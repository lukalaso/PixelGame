import { Config } from '../shared/config.js';
import { Topics } from '../shared/questions.js';
import { Assets } from './assets.js';

const INK = '#2a1d15';
const CREAM = '#f3e6c4';
const MAX_WIDTH_CACHE = 256;
const WINDOWS = [216, 576];
const SCONCES = [140, 325, 526];

/**
 * High-DPI Canvas Renderer:
 * - Static room architecture (floorboards, walls, windows, zoned carpets) is baked once.
 * - Props and players are Y-sorted for 2.5D depth.
 * - World labels are drawn in native physical device pixels (1:1 DPR) so text stays crisp.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.widths = new Map();
    this._renderBuffer = [];
    this._labelQueue = [];
    this._seatBelow = new Set();
    this._dust = this._createDust(26);
    this.scale = 1;
    this.offX = 0;
    this.offY = 0;
    this.dpr = 1;
    this.rebuildFloor();
    this._resize();
    new ResizeObserver(() => this._resize()).observe(canvas);
    window.addEventListener('resize', () => this._resize());
    if (document.fonts) {
      document.fonts.ready.then(() => this.widths.clear());
    }
  }

  _resize() {
    const { canvas } = this;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const bh = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    this.dpr = dpr;
    this.scale = Math.min(bw / Config.WORLD.width, bh / Config.WORLD.height);
    this.offX = Math.round((bw - Config.WORLD.width * this.scale) / 2);
    this.offY = Math.round((bh - Config.WORLD.height * this.scale) / 2);
  }

  /** Call again after assets finish loading. */
  rebuildFloor() {
    this.floor = this._buildFloor();
  }

  draw(world, view) {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2b1d14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.setTransform(this.scale, 0, 0, this.scale, this.offX, this.offY);
    ctx.drawImage(this.floor, 0, 0);

    const now = view.time || 0;
    this._labelQueue.length = 0;

    for (const t of Config.TABLES) {
      this._table(ctx, t, world.tables.get(t.id), world.active ? view.hint : null, now, world.active);
    }

    if (!world.active) {
      for (const p of Config.PROPS) this._prop(ctx, p);
      this._drawAtmosphere(ctx, now);
      return;
    }

    this._seatBelow.clear();
    for (const t of Config.TABLES) {
      if (t.type !== '2v2') continue;
      const st = world.tables.get(t.id);
      if (st?.seats[1]) this._seatBelow.add(st.seats[1]);
      if (st?.seats[3]) this._seatBelow.add(st.seats[3]);
    }

    // Y-sort players and furniture props together for authentic 2.5D depth.
    const items = this._renderBuffer;
    items.length = 0;
    for (const p of Config.PROPS) {
      items.push({ kind: 'prop', y: p.y + p.h / 2, ref: p });
    }
    for (const [id, r] of world.remotes.entries()) {
      items.push({ kind: 'player', id, y: r.y, ref: r, isSelf: false });
    }
    items.push({ kind: 'player', id: world.playerId, y: world.me.y, ref: world.me, isSelf: true });
    items.sort((a, b) => a.y - b.y);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'prop') this._prop(ctx, item.ref);
      else this._player(ctx, item.ref, item.isSelf, this._seatBelow.has(item.id), now);
    }

    // Soft afternoon window light, gentle sconce glow, and sparse drifting dust motes.
    this._drawAtmosphere(ctx, now);

    // Draw all labels in native physical pixels on top of world geometry.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < this._labelQueue.length; i++) {
      const item = this._labelQueue[i];
      this._drawLabelNative(ctx, item.text, item.wx, item.wy, item.accent, item.anchor);
    }
  }

  _createDust(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      const inWindow = i < 14;
      const winX = WINDOWS[i % WINDOWS.length];
      const u = ((i * 0.6180339887) % 1);
      const v = (((i * 0.3819660113) + 0.17) % 1);
      motes.push({
        x: inWindow ? Math.round(winX - 18 + u * 82) : Math.round(48 + u * (Config.WORLD.width - 96)),
        y: inWindow ? Math.round(44 + v * 124) : Math.round(70 + v * (Config.WORLD.height - 140)),
        vx: (i % 3 === 0 ? -0.5 : 1) * (3.2 + (i % 4) * 0.9),
        vy: -1.6 - (i % 3) * 0.7,
        size: i % 3 === 0 ? 2 : 1,
        phase: i * 1.43,
        speed: 0.65 + (i % 4) * 0.18,
        inWindow,
        winX,
      });
    }
    return motes;
  }

  _drawAtmosphere(ctx, now) {
    const t = now * 0.001;
    const { topWall } = Config.WORLD;
    const beamTop = topWall;
    const beamBottom = topWall + 124;
    const beamShift = 44;

    // 1. Gentle sunlit floor shafts from the two windows (natural blending, no glare)
    for (const wx of WINDOWS) {
      const softGrad = ctx.createLinearGradient(wx, beamTop, wx + beamShift * 0.6, beamBottom);
      softGrad.addColorStop(0, 'rgba(255, 240, 186, 0.11)');
      softGrad.addColorStop(0.55, 'rgba(255, 238, 178, 0.05)');
      softGrad.addColorStop(1, 'rgba(255, 238, 178, 0)');
      ctx.fillStyle = softGrad;
      ctx.beginPath();
      ctx.moveTo(wx - 21, beamTop);
      ctx.lineTo(wx + 25, beamTop);
      ctx.lineTo(wx + 25 + beamShift + 10, beamBottom);
      ctx.lineTo(wx - 21 + beamShift - 6, beamBottom);
      ctx.closePath();
      ctx.fill();

      // Split left and right window-pane projections with a subtle center mullion shadow
      const paneGrad = ctx.createLinearGradient(wx, beamTop, wx + beamShift * 0.5, beamBottom - 16);
      paneGrad.addColorStop(0, 'rgba(255, 246, 206, 0.13)');
      paneGrad.addColorStop(0.65, 'rgba(255, 242, 192, 0.05)');
      paneGrad.addColorStop(1, 'rgba(255, 242, 192, 0)');
      ctx.fillStyle = paneGrad;

      ctx.beginPath();
      ctx.moveTo(wx - 18, beamTop);
      ctx.lineTo(wx, beamTop);
      ctx.lineTo(wx + beamShift * 0.78, beamBottom - 16);
      ctx.lineTo(wx - 18 + beamShift * 0.65, beamBottom - 16);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(wx + 4, beamTop);
      ctx.lineTo(wx + 22, beamTop);
      ctx.lineTo(wx + 22 + beamShift * 0.92, beamBottom - 16);
      ctx.lineTo(wx + 4 + beamShift * 0.78, beamBottom - 16);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Subtle warm candle flicker & wall glow on the 4 wall sconces
    for (let i = 0; i < SCONCES.length; i++) {
      const lx = SCONCES[i];
      const flicker = 0.85 + 0.15 * Math.sin(t * 5.2 + i * 2.1);
      ctx.fillStyle = `rgba(255, 212, 102, ${(0.09 * flicker).toFixed(3)})`;
      ctx.fillRect(lx - 14, topWall, 28, 16);
      ctx.fillStyle = `rgba(255, 244, 198, ${(0.85 * flicker).toFixed(3)})`;
      ctx.fillRect(lx - 1, 14 + (Math.sin(t * 7 + i) > 0.3 ? 0 : 1), 2, 3);
    }

    // 3. Delicate drifting pixel dust specks (soft fade in/out, brighter in sunlight)
    const spanW = Config.WORLD.width - 96;
    const spanH = Config.WORLD.height - 140;
    for (let i = 0; i < this._dust.length; i++) {
      const m = this._dust[i];
      const fade = 0.5 + 0.5 * Math.sin(t * 1.15 + m.phase);
      if (fade < 0.22) continue;

      let mx;
      let my;
      if (m.inWindow) {
        const bw = 96;
        const bh = 128;
        mx = Math.round(
          ((((m.x - (m.winX - 20) + t * m.vx + Math.sin(t * m.speed + m.phase) * 5) % bw) + bw) % bw) + (m.winX - 20),
        );
        my = Math.round(
          ((((m.y - topWall + t * m.vy + Math.cos(t * m.speed * 0.8 + m.phase) * 3) % bh) + bh) % bh) + topWall,
        );
      } else {
        mx = Math.round(
          ((((m.x - 48 + t * m.vx + Math.sin(t * m.speed + m.phase) * 7) % spanW) + spanW) % spanW) + 48,
        );
        my = Math.round(
          ((((m.y - 70 + t * m.vy + Math.cos(t * m.speed * 0.8 + m.phase) * 4) % spanH) + spanH) % spanH) + 70,
        );
      }

      const depth = Math.max(0, (my - beamTop) / (beamBottom - beamTop));
      const inBeam =
        my >= beamTop &&
        my <= beamBottom &&
        WINDOWS.some((wx) => mx >= wx - 20 + depth * beamShift * 0.65 && mx <= wx + 25 + depth * beamShift);

      const alpha = (inBeam ? 0.62 : 0.34) * fade;
      ctx.fillStyle = inBeam
        ? `rgba(255, 249, 214, ${alpha.toFixed(3)})`
        : `rgba(252, 240, 206, ${alpha.toFixed(3)})`;
      ctx.fillRect(mx, my, m.size, m.size);
    }
  }

  _buildFloor() {
    const { width, height, topWall, wallMargin } = Config.WORLD;
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    const tile = 32;
    const tileImg = Assets.get('floor_tile');
    if (tileImg) {
      for (let y = 0; y < height; y += tile) {
        for (let x = 0; x < width; x += tile) {
          g.drawImage(tileImg, x, y, tile, tile);
        }
      }
    } else {
      // Staggered warm oak floorboards
      g.fillStyle = '#bf9966';
      g.fillRect(0, 0, width, height);
      const plankH = 16;
      const plankW = 64;
      for (let row = 0; row * plankH < height; row++) {
        const y = row * plankH;
        const offset = (row % 2) * (plankW / 2);
        for (let x = -offset; x < width; x += plankW) {
          const shade = ((row * 7 + Math.floor((x + offset) / plankW) * 13) & 3);
          g.fillStyle = shade === 0 ? '#c49f6c' : shade === 1 ? '#bc9662' : shade === 2 ? '#c8a472' : '#b7905d';
          g.fillRect(x, y, plankW - 1, plankH - 1);
          g.fillStyle = 'rgba(255, 244, 214, 0.14)';
          g.fillRect(x + 1, y + 1, plankW - 3, 2);
          // Subtle oak grain & plank nail pins
          g.fillStyle = 'rgba(92, 58, 30, 0.14)';
          g.fillRect(x + 10 + ((row * 11) & 15), y + 6, 16, 1);
          g.fillRect(x + 34 + ((row * 5) & 7), y + 10, 12, 1);
          g.fillStyle = 'rgba(66, 40, 20, 0.28)';
          g.fillRect(x + 3, y + 4, 1, 1);
          g.fillRect(x + 3, y + plankH - 5, 1, 1);
          g.fillStyle = 'rgba(72, 45, 24, 0.26)';
          g.fillRect(x, y + plankH - 1, plankW, 1);
          g.fillRect(x + plankW - 1, y, 1, plankH);
        }
      }
    }

    // Ornate zoned rugs for 1v1 and 2v2 areas (no middle runner)
    this._drawOrnateRug(g, 78, 82, 164, 438, '#4c6e42', '#e2c878', '#618753', 'tb', 3);
    this._drawOrnateRug(g, 374, 76, 172, 492, '#3b536b', '#e2c878', '#4d6d8c', 'tb', 3);

    // Spawn Lounge rug
    const rug = Assets.get('rug');
    if (rug) {
      g.drawImage(rug, 704, 224);
    } else {
      this._drawOrnateRug(g, 704, 224, 192, 192, '#9e3e34', '#e8c76a', '#b44b3f', 'lr', 1);
    }

    // Perimeter room walls & wainscoting
    this._drawRoomWalls(g, width, height, topWall, wallMargin);
    return c;
  }

  _drawOrnateRug(g, x, y, w, h, border, trim, fill, fringeSide, medallions = 1) {
    // Drop shadow
    g.fillStyle = 'rgba(42, 29, 21, 0.25)';
    g.fillRect(x + 4, y + 4, w, h);
    // Outer woven border
    g.fillStyle = border;
    g.fillRect(x, y, w, h);
    // Gold/cream accent frame
    g.fillStyle = trim;
    g.fillRect(x + 6, y + 6, w - 12, h - 12);
    // Main woven carpet field
    g.fillStyle = fill;
    g.fillRect(x + 10, y + 10, w - 20, h - 20);

    // Subtle inner stitched rectangle
    g.fillStyle = 'rgba(243, 230, 196, 0.22)';
    const inset = 24;
    if (w > inset * 2 + 8 && h > inset * 2 + 8) {
      g.fillRect(x + inset, y + inset, w - inset * 2, 3);
      g.fillRect(x + inset, y + h - inset - 3, w - inset * 2, 3);
      g.fillRect(x + inset, y + inset, 3, h - inset * 2);
      g.fillRect(x + w - inset - 3, y + inset, 3, h - inset * 2);
    }

    // Corner pixel motifs inside inner frame
    g.fillStyle = 'rgba(243, 230, 196, 0.28)';
    g.fillRect(x + 14, y + 14, 6, 6);
    g.fillRect(x + w - 20, y + 14, 6, 6);
    g.fillRect(x + 14, y + h - 20, 6, 6);
    g.fillRect(x + w - 20, y + h - 20, 6, 6);

    // Woven diamond medallions along the carpet center
    g.fillStyle = trim;
    const cx = Math.round(x + w / 2);
    for (let m = 0; m < medallions; m++) {
      const cy = Math.round(y + ((m + 1) / (medallions + 1)) * h);
      for (let d = -12; d <= 12; d += 3) {
        const span = 12 - Math.abs(d);
        g.fillRect(cx - span, cy + d, span * 2, 2);
      }
    }

    // Woven cream fringes
    g.fillStyle = '#e8d7ae';
    if (fringeSide === 'lr') {
      for (let fy = y + 6; fy < y + h - 4; fy += 6) {
        g.fillRect(x - 4, fy, 4, 3);
        g.fillRect(x + w, fy, 4, 3);
      }
    } else if (fringeSide === 'tb') {
      for (let fx = x + 6; fx < x + w - 4; fx += 6) {
        g.fillRect(fx, y - 4, 3, 4);
        g.fillRect(fx, y + h, 3, 4);
      }
    }
  }

  _drawRoomWalls(g, width, height, topWall, wallMargin) {
    // Top plaster wall
    g.fillStyle = '#4e3525';
    g.fillRect(0, 0, width, topWall);
    // Subtle plaster panel shading
    g.fillStyle = '#5b3f2d';
    for (let px = 24; px < width - 24; px += 48) {
      g.fillRect(px, 4, 42, 18);
    }
    // Lower wooden wainscoting
    g.fillStyle = '#6f482c';
    g.fillRect(0, 24, width, topWall - 24);
    g.fillStyle = '#8b5e3c';
    g.fillRect(0, 24, width, 3);
    g.fillStyle = '#5a3820';
    for (let px = 16; px < width - 16; px += 32) {
      g.fillRect(px, 29, 24, 10);
    }
    g.fillStyle = INK;
    g.fillRect(0, topWall - 2, width, 2);
    // Soft wall shadow on floor
    g.fillStyle = 'rgba(42, 29, 21, 0.22)';
    g.fillRect(0, topWall, width, 6);

    // Two sunlit windows with crimson drapes & soft floor light (animated sunlight in _drawAtmosphere)
    for (const wx of WINDOWS) {
      // Window frame
      g.fillStyle = INK;
      g.fillRect(wx - 24, 4, 52, 28);
      g.fillStyle = '#8c613e';
      g.fillRect(wx - 22, 6, 48, 24);
      g.fillStyle = '#f5d98e';
      g.fillRect(wx - 19, 9, 20, 18);
      g.fillRect(wx + 3, 9, 20, 18);
      // Windowpane highlight & sill
      g.fillStyle = '#fff5cf';
      g.fillRect(wx - 17, 11, 5, 10);
      g.fillRect(wx + 5, 11, 5, 10);
      // Side drapes + gold tiebacks
      g.fillStyle = '#8f362c';
      g.fillRect(wx - 27, 4, 8, 27);
      g.fillRect(wx + 23, 4, 8, 27);
      g.fillStyle = '#b5493b';
      g.fillRect(wx - 25, 6, 3, 22);
      g.fillRect(wx + 26, 6, 3, 22);
      g.fillStyle = '#e2c878';
      g.fillRect(wx - 27, 20, 8, 2);
      g.fillRect(wx + 23, 20, 8, 2);
      // Sill ledge
      g.fillStyle = '#6e4a2e';
      g.fillRect(wx - 26, 30, 56, 4);
    }

    // Framed landscape painting between left window & sconce
    const px = 282;
    g.fillStyle = INK;
    g.fillRect(px - 15, 5, 30, 22);
    g.fillStyle = '#a87648';
    g.fillRect(px - 13, 7, 26, 18);
    g.fillStyle = '#7db0cf';
    g.fillRect(px - 10, 9, 20, 8);
    g.fillStyle = '#f2c14e';
    g.fillRect(px + 3, 11, 4, 4);
    g.fillStyle = '#5c8a47';
    g.fillRect(px - 10, 16, 20, 6);
    g.fillStyle = '#487038';
    g.fillRect(px - 4, 15, 10, 5);

    // Classic brass wall clock positioned clear of the top-right HUD
    const clx = 370;
    g.fillStyle = INK;
    g.fillRect(clx - 10, 6, 20, 20);
    g.fillStyle = '#d4a64a';
    g.fillRect(clx - 8, 8, 16, 16);
    g.fillStyle = CREAM;
    g.fillRect(clx - 6, 10, 12, 12);
    g.fillStyle = INK;
    g.fillRect(clx - 1, 11, 2, 6);
    g.fillRect(clx - 1, 15, 5, 2);

    // Center framed chalkboard / scoreboard banner on top wall
    const bx = 460;
    g.fillStyle = INK;
    g.fillRect(bx - 58, 4, 116, 28);
    g.fillStyle = '#9a683f';
    g.fillRect(bx - 56, 6, 112, 24);
    g.fillStyle = '#2d4b37';
    g.fillRect(bx - 52, 9, 104, 18);
    // Chalkboard pixel marks + trophy emblem + chalk tray
    g.fillStyle = '#f2c14e';
    g.fillRect(bx - 44, 14, 8, 8);
    g.fillRect(bx - 42, 22, 4, 2);
    g.fillStyle = 'rgba(243, 230, 196, 0.72)';
    g.fillRect(bx - 28, 13, 44, 3);
    g.fillRect(bx - 28, 19, 64, 3);
    g.fillRect(bx + 22, 13, 22, 3);
    g.fillStyle = '#6e4a2e';
    g.fillRect(bx - 44, 29, 88, 3);
    g.fillStyle = CREAM;
    g.fillRect(bx - 22, 28, 7, 2);
    g.fillStyle = '#e8923a';
    g.fillRect(bx + 14, 28, 8, 2);

    // Wall sconces (subtle animated glow & flicker in _drawAtmosphere)
    for (const lx of SCONCES) {
      g.fillStyle = INK;
      g.fillRect(lx - 4, 12, 8, 10);
      g.fillStyle = '#f2c14e';
      g.fillRect(lx - 2, 14, 4, 6);
    }

    // Soft perimeter shadow along left/right/bottom walls
    g.fillStyle = 'rgba(42, 29, 21, 0.14)';
    g.fillRect(wallMargin, topWall, 8, height - topWall - wallMargin);
    g.fillRect(width - wallMargin - 8, topWall, 8, height - topWall - wallMargin);
    g.fillRect(wallMargin, height - wallMargin - 8, width - wallMargin * 2, 8);

    // Left, right, and bottom perimeter timber walls
    g.fillStyle = '#472c1a';
    g.fillRect(0, topWall, wallMargin, height - topWall);
    g.fillRect(width - wallMargin, topWall, wallMargin, height - topWall);
    g.fillRect(0, height - wallMargin, width, wallMargin);

    g.fillStyle = '#70492d';
    g.fillRect(wallMargin - 3, topWall, 3, height - topWall - wallMargin + 3);
    g.fillRect(width - wallMargin, topWall, 3, height - topWall - wallMargin + 3);
    g.fillRect(wallMargin - 3, height - wallMargin, width - (wallMargin - 3) * 2, 3);

    g.fillStyle = INK;
    g.fillRect(wallMargin - 1, topWall, 1, height - topWall - wallMargin + 1);
    g.fillRect(width - wallMargin, topWall, 1, height - topWall - wallMargin + 1);
    g.fillRect(wallMargin - 1, height - wallMargin, width - (wallMargin - 1) * 2, 1);
  }

  _prop(ctx, p) {
    const x = Math.round(p.x - p.w / 2);
    const y = Math.round(p.y - p.h / 2);

    if (p.type === 'bookshelf') {
      ctx.fillStyle = 'rgba(42, 29, 21, 0.25)';
      ctx.fillRect(x, y + 3, p.w, p.h);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y - 6, p.w + 4, p.h + 8);
      ctx.fillStyle = '#6e4a2e';
      ctx.fillRect(x, y - 4, p.w, p.h + 4);
      ctx.fillStyle = '#4a2f1b';
      ctx.fillRect(x + 3, y - 1, p.w - 6, 8);
      ctx.fillRect(x + 3, y + 10, p.w - 6, 8);
      // Colorful book spines
      const colors = ['#d9534f', '#f2c14e', '#6aa84f', '#4a86c8', '#e8923a', '#8e6bbf'];
      for (let bx = x + 5, idx = 0; bx < x + p.w - 8; bx += 6, idx++) {
        ctx.fillStyle = colors[idx % colors.length];
        ctx.fillRect(bx, y, 4, 7);
        ctx.fillStyle = colors[(idx + 2) % colors.length];
        ctx.fillRect(bx, y + 11, 4, 7);
      }
      // Small top-shelf decor (stacked books & brass ornament)
      ctx.fillStyle = '#4a86c8';
      ctx.fillRect(x + 8, y - 8, 12, 4);
      ctx.fillStyle = '#e8c76a';
      ctx.fillRect(x + p.w - 16, y - 9, 6, 5);
      return;
    }

    if (p.type === 'sofa') {
      ctx.fillStyle = 'rgba(42, 29, 21, 0.28)';
      ctx.fillRect(x - 1, y + 4, p.w + 2, p.h);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y - 2, p.w + 4, p.h + 4);
      // Sofa wooden base & armrests
      ctx.fillStyle = '#6e4a2e';
      ctx.fillRect(x, y, p.w, p.h);
      // Plush crimson cushions
      ctx.fillStyle = '#a84236';
      ctx.fillRect(x + 6, y + 3, p.w - 12, p.h - 7);
      ctx.fillStyle = '#c4503a';
      ctx.fillRect(x + 8, y + 5, (p.w - 20) / 2, p.h - 14);
      ctx.fillRect(x + p.w / 2 + 2, y + 5, (p.w - 20) / 2, p.h - 14);
      // Backrest bolster
      ctx.fillStyle = '#8b3227';
      ctx.fillRect(x + 6, y + p.h - 8, p.w - 12, 5);
      // Cozy accent pillows
      ctx.fillStyle = '#e2c878';
      ctx.fillRect(x + 9, y + 7, 10, 8);
      ctx.fillStyle = CREAM;
      ctx.fillRect(x + p.w - 20, y + 8, 10, 7);
      return;
    }

    if (p.type === 'bench') {
      ctx.fillStyle = 'rgba(42, 29, 21, 0.26)';
      ctx.fillRect(x, y + 4, p.w, p.h);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y - 2, p.w + 4, p.h + 4);
      ctx.fillStyle = '#7c5132';
      ctx.fillRect(x, y, p.w, p.h);
      ctx.fillStyle = '#9c6b45';
      ctx.fillRect(x + 3, y + 2, p.w - 6, p.h - 8);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.22)';
      ctx.fillRect(x + 4, y + 3, p.w - 8, 2);
      ctx.fillStyle = '#56361f';
      ctx.fillRect(x + 4, y + p.h - 6, p.w - 8, 4);
      return;
    }

    if (p.type === 'plant') {
      const cx = Math.round(p.x);
      const cy = Math.round(p.y);
      ctx.fillStyle = 'rgba(42, 29, 21, 0.28)';
      ctx.fillRect(cx - 7, cy + 5, 14, 5);
      // Terracotta pot
      ctx.fillStyle = INK;
      ctx.fillRect(cx - 7, cy - 2, 14, 11);
      ctx.fillStyle = '#b5523b';
      ctx.fillRect(cx - 5, cy, 10, 7);
      ctx.fillStyle = '#cf6a50';
      ctx.fillRect(cx - 6, cy - 1, 12, 3);
      // Leaf canopy
      ctx.fillStyle = INK;
      ctx.fillRect(cx - 9, cy - 11, 18, 12);
      ctx.fillStyle = '#4e8538';
      ctx.fillRect(cx - 7, cy - 9, 14, 8);
      ctx.fillStyle = '#6aa84f';
      ctx.fillRect(cx - 6, cy - 10, 12, 6);
      ctx.fillStyle = '#8cc66c';
      ctx.fillRect(cx - 3, cy - 9, 6, 3);
      // Warm little pixel blooms
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(cx - 5, cy - 7, 2, 2);
      ctx.fillStyle = '#f3e6c4';
      ctx.fillRect(cx + 3, cy - 6, 2, 2);
    }
  }

  _table(ctx, t, st, hint, now = 0, showLabels = true) {
    const x = Math.round(t.x - t.w / 2);
    const y = Math.round(t.y - t.h / 2);

    // Chairs first so table edge overlaps cleanly
    const chair = Assets.get('chair');
    const pulse = hint ? 0.5 + 0.5 * Math.sin(now * 0.008) : 0;
    t.seats.forEach((pos, i) => {
      const taken = st.seats[i] !== null;
      const picked = hint && hint.tableId === t.id && hint.seat === i;
      const sx = Math.round(pos.x);
      const sy = Math.round(pos.y);
      if (chair) {
        ctx.drawImage(chair, Math.round(sx - chair.width / 2), Math.round(sy - chair.height / 2));
        if (picked) {
          ctx.strokeStyle = `rgba(242, 193, 78, ${(0.65 + 0.35 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 10, sy - 10, 20, 20);
        }
      } else {
        ctx.fillStyle = 'rgba(42, 29, 21, 0.25)';
        ctx.fillRect(sx - 7, sy + 7, 14, 3);
        ctx.fillStyle = picked ? '#f2c14e' : INK;
        ctx.fillRect(sx - 9, sy - 9, 18, 18);
        ctx.fillStyle = picked ? (pulse > 0.5 ? '#ffe79e' : '#f8d36f') : taken ? '#7b6856' : '#dfcfa7';
        ctx.fillRect(sx - 7, sy - 7, 14, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(sx - 6, sy - 6, 12, 3);
        ctx.fillStyle = '#5a3a22';
        if (pos.x < t.x) ctx.fillRect(sx - 7, sy - 7, 3, 14);
        else ctx.fillRect(sx + 4, sy - 7, 3, 14);
      }
    });

    const sprite = Assets.get('table_' + t.type);
    if (sprite) {
      ctx.drawImage(sprite, x, y, t.w, t.h);
      if (st.inMatch) {
        ctx.fillStyle = 'rgba(196,80,58,0.35)';
        ctx.fillRect(x, y, t.w, t.h);
      }
    } else {
      ctx.fillStyle = 'rgba(42, 29, 21, 0.30)';
      ctx.fillRect(x - 1, y + 4, t.w + 4, t.h + 2);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 3, y - 3, t.w + 6, t.h + 6);
      ctx.fillStyle = '#5e3b20';
      ctx.fillRect(x, y + t.h - 6, t.w, 6);
      ctx.fillStyle = st.inMatch ? '#a84b36' : '#8d5d36';
      ctx.fillRect(x, y, t.w, t.h - 5);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.24)';
      ctx.fillRect(x + 2, y + 2, t.w - 4, 3);
      ctx.fillStyle = INK;
      ctx.fillRect(t.x - 11, t.y - 7, 22, 12);
      ctx.fillStyle = st.inMatch ? '#e05a42' : st.settings ? '#6aa84f' : st.seats.some(Boolean) ? '#f2c14e' : '#3a281c';
      ctx.fillRect(t.x - 9, t.y - 5, 18, 8);
    }

    if (showLabels) {
      const accent = st.inMatch ? '#e88b79' : st.settings ? '#a9dc8b' : st.seats.some(Boolean) ? '#f2c14e' : null;
      const labelY = t.type === '2v2' ? y - 20 : y - 10;
      this._queueLabel(this._tableLabel(t, st), t.x, labelY, accent, 'bottom');
    }
  }

  _tableLabel(t, st) {
    if (st.inMatch) return `${t.type} · playing`;
    if (st.settings) {
      const allTopics = Object.keys(Topics);
      const isAll = allTopics.every((id) => st.settings.topics.includes(id));
      const summary = isAll
        ? 'All topics'
        : st.settings.topics.length === 1
          ? Topics[st.settings.topics[0]]
          : `${st.settings.topics.length} topics`;
      return `${t.type} · ${summary}`;
    }
    if (st.seats.some((id) => id !== null)) return `${t.type} · setting up…`;
    return `${t.type} · open`;
  }

  _player(ctx, p, isSelf, labelBelow = false, now = 0) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const stepBob = p.walkPhase ? Math.round(Math.abs(Math.sin(p.walkPhase)) * -2) : 0;

    if (isSelf) {
      ctx.fillStyle = 'rgba(242, 193, 78, 0.34)';
      ctx.fillRect(x - 10, y + 6, 20, 6);
    }
    ctx.fillStyle = 'rgba(42, 29, 21, 0.32)';
    ctx.fillRect(x - 8, y + 7, 16, 4);

    const sprite = Assets.get('player');
    if (sprite) {
      ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y + 12 - sprite.height + stepBob));
      ctx.fillStyle = p.color;
      ctx.fillRect(x - 8, y + 12, 16, 3);
    } else {
      const py = y + stepBob;
      ctx.fillStyle = INK;
      ctx.fillRect(x - 9, py - 11, 18, 21);
      ctx.fillStyle = p.color;
      ctx.fillRect(x - 7, py - 9, 14, 17);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(x - 7, py - 9, 14, 3);
      ctx.fillRect(x - 7, py - 9, 2, 15);
      ctx.fillStyle = 'rgba(42, 29, 21, 0.22)';
      ctx.fillRect(x - 7, py + 4, 14, 4);

      const blinkSeed = (p.name ? p.name.charCodeAt(0) : 0) * 317;
      const blinking = !p.walkPhase && ((now + blinkSeed) % 3400) < 120;
      const eyeH = blinking ? 1 : 4;
      const eyeY = blinking ? py - 1 : py - 3;

      ctx.fillStyle = INK;
      if (p.facing === 'left') {
        ctx.fillRect(x - 6, eyeY, 2, eyeH);
        ctx.fillRect(x - 1, eyeY, 2, eyeH);
      } else if (p.facing === 'right') {
        ctx.fillRect(x - 1, eyeY, 2, eyeH);
        ctx.fillRect(x + 4, eyeY, 2, eyeH);
      } else if (p.facing !== 'up') {
        ctx.fillRect(x - 5, eyeY, 3, eyeH);
        ctx.fillRect(x + 2, eyeY, 3, eyeH);
      }
    }

    if (labelBelow) {
      this._queueLabel(p.name, x, y + 14, isSelf ? '#f2c14e' : null, 'top');
    } else {
      this._queueLabel(p.name, x, y - 16, isSelf ? '#f2c14e' : null, 'bottom');
    }
  }

  _queueLabel(text, wx, wy, accent = null, anchor = 'bottom') {
    this._labelQueue.push({ text, wx, wy, accent, anchor });
  }

  /** Draws text directly in native device pixels so labels never blur at any scale/DPI. */
  _drawLabelNative(ctx, text, wx, wy, accent, anchor = 'bottom') {
    const { fontFamily, label: L } = Config.LOOK;
    const fontSize = Math.max(11, Math.round(L.size * this.scale));
    const padX = Math.max(4, Math.round(L.padX * this.scale));
    const padY = Math.max(2, Math.round(L.padY * this.scale));

    ctx.font = `${L.weight} ${fontSize}px ${fontFamily}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (L.spacing * this.scale).toFixed(1) + 'px';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const key = `${text}|${fontSize}`;
    let w = this.widths.get(key);
    if (w === undefined) {
      if (this.widths.size >= MAX_WIDTH_CACHE) this.widths.clear();
      w = Math.ceil(ctx.measureText(text).width);
      this.widths.set(key, w);
    }

    const sx = Math.round(this.offX + wx * this.scale);
    const sy = Math.round(this.offY + wy * this.scale);
    const boxW = w + padX * 2;
    const boxH = fontSize + padY * 2;
    const bx = Math.round(sx - boxW / 2);
    const by = anchor === 'top' ? Math.round(sy) : Math.round(sy - boxH);

    if (L.plateAlpha > 0) {
      ctx.fillStyle = `rgba(26, 18, 12, ${L.plateAlpha})`;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = 'rgba(243, 230, 196, 0.22)';
      ctx.lineWidth = Math.max(1, Math.round(this.dpr));
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
    }

    const tx = bx + padX;
    const ty = by + padY + Math.round(fontSize * 0.84);
    ctx.globalAlpha = L.textAlpha;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText(text, tx + 1, ty + 1);
    ctx.fillStyle = accent || CREAM;
    ctx.fillText(text, tx, ty);
    ctx.globalAlpha = 1;
  }
}