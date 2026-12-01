import { Config } from '../shared/config.js';
import { Topics } from '../shared/questions.js';
import { Assets } from './assets.js';
import { PALETTE } from './palette.js';
import { getPlayerSprite, getChairSprite, getTableSprite, getPropSprite } from './sprites.js';
import { buildHallCanvas, WINDOWS, SCONCES, CLOCK_POS } from './worldArt.js';
import { Lighting } from './lighting.js';

const { ink, cream, gold } = PALETTE;
const MAX_WIDTH_CACHE = 256;

/**
 * High-DPI 2.5D Pixel Art Canvas Renderer:
 * - Static hall architecture baked once onto an offscreen canvas
 * - Smooth damped camera framing with room-bound clamping
 * - 16-bit procedural pixel sprites for players, tables, chairs & props
 * - Pre-baked additive lighting halos, sunbeams, pooled particles & vignette
 * - Native physical pixel labels with smart viewport clamping & overlap avoidance
 */
export class Renderer {
  constructor(canvas, camera, particles) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = camera;
    this.particles = particles;
    this.lighting = new Lighting(WINDOWS, SCONCES);
    this.widths = new Map();
    this._renderBuffer = [];
    this._labelQueue = [];
    this._seatBelow = new Set();
    this._dust = this._createDust(32);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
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
    const dpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
    const bw = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const bh = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    this.dpr = dpr;
  }

  /** Call again after optional PNG assets finish loading. */
  rebuildFloor() {
    this.floor = buildHallCanvas();
  }

  draw(world, view) {
    const { ctx, canvas } = this;
    const now = view.time || 0;
    const tx = this.camera.computeTransform(canvas.width, canvas.height);
    this.scale = tx.scale;
    this.offX = tx.offX;
    this.offY = tx.offY;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (tx.viewW > Config.WORLD.width || tx.viewH > Config.WORLD.height) {
      ctx.fillStyle = '#24160e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.setTransform(tx.scale, 0, 0, tx.scale, tx.offX, tx.offY);
    ctx.drawImage(this.floor, 0, 0);
    this._drawLiveWallClock(ctx);

    this._labelQueue.length = 0;
    const hint = world.active ? view.hint : null;

    // Ground glow halos under active tables & targeted seat
    this.lighting.drawTableGroundAuras(ctx, world, hint, now);

    // Draw chairs first so seated characters & tabletops overlap cleanly
    for (const t of Config.TABLES) {
      this._drawChairs(ctx, t, world.tables.get(t.id), hint, now);
    }

    // Y-sort tables, furniture props, and players for crisp 2.5D depth
    const items = this._renderBuffer;
    items.length = 0;

    for (const t of Config.TABLES) {
      items.push({ kind: 'table', y: t.y + t.h / 2 - 4, ref: t });
    }
    for (const p of Config.PROPS) {
      items.push({ kind: 'prop', y: p.y + p.h / 2, ref: p });
    }

    if (world.active) {
      this._seatBelow.clear();
      for (const t of Config.TABLES) {
        if (t.type !== '2v2') continue;
        const st = world.tables.get(t.id);
        if (st?.seats[1]) this._seatBelow.add(st.seats[1]);
        if (st?.seats[3]) this._seatBelow.add(st.seats[3]);
      }

      for (const [id, r] of world.remotes.entries()) {
        items.push({ kind: 'player', id, y: r.y, ref: r, isSelf: false });
      }
      items.push({ kind: 'player', id: world.playerId, y: world.me.y, ref: world.me, isSelf: true });
    } else {
      // Title screen tour: render ambient roaming bots if present in snapshot
      for (const [id, r] of world.remotes.entries()) {
        items.push({ kind: 'player', id, y: r.y, ref: r, isSelf: false });
      }
    }

    items.sort((a, b) => a.y - b.y);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'prop') this._drawProp(ctx, item.ref, now);
      else if (item.kind === 'table') this._drawTable(ctx, item.ref, world.tables.get(item.ref.id), now, world.active);
      else this._drawPlayer(ctx, item.ref, item.isSelf, this._seatBelow.has(item.id), now);
    }

    // Pooled gameplay particles (footstep dust, sit sparkles)
    if (this.particles) this.particles.draw(ctx);

    // Floating [E] keycap hint above targeted seat
    if (hint && world.active) {
      this._drawSeatKeycap(ctx, hint, now);
    }

    // Sunbeams, flickering sconce halos, drifting dust specks & room vignette
    this.lighting.drawAtmosphere(ctx, now, this.reducedMotion);
    this._drawFloatingDust(ctx, now);

    // World labels rendered in native physical device pixels so typography is razor sharp
    if (world.active) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this._flushLabelsNative(ctx);
    }
  }

  _drawLiveWallClock(ctx) {
    const d = new Date();
    const minAngle = (d.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAngle = (((d.getHours() % 12) + d.getMinutes() / 60) / 12) * Math.PI * 2 - Math.PI / 2;

    ctx.fillStyle = ink;
    ctx.fillRect(CLOCK_POS.x - 1, CLOCK_POS.y - 1, 2, 2);

    const mx = Math.round(CLOCK_POS.x + Math.cos(minAngle) * 5);
    const my = Math.round(CLOCK_POS.y + Math.sin(minAngle) * 5);
    const hx = Math.round(CLOCK_POS.x + Math.cos(hrAngle) * 3.5);
    const hy = Math.round(CLOCK_POS.y + Math.sin(hrAngle) * 3.5);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CLOCK_POS.x, CLOCK_POS.y);
    ctx.lineTo(mx, my);
    ctx.moveTo(CLOCK_POS.x, CLOCK_POS.y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
  }

  _drawChairs(ctx, t, st, hint, now) {
    const chairImg = Assets.get('chair');
    const pulse = hint ? 0.5 + 0.5 * Math.sin(now * 0.008) : 0;

    t.seats.forEach((pos, i) => {
      const taken = st.seats[i] !== null;
      const picked = hint && hint.tableId === t.id && hint.seat === i;
      const sx = Math.round(pos.x);
      const sy = Math.round(pos.y);

      if (chairImg) {
        ctx.drawImage(chairImg, Math.round(sx - chairImg.width / 2), Math.round(sy - chairImg.height / 2));
        if (picked) {
          ctx.strokeStyle = `rgba(242, 193, 78, ${(0.65 + 0.35 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 10, sy - 10, 20, 20);
        }
      } else {
        const dir = pos.x < t.x ? 'left' : 'right';
        const state = picked ? 'picked' : taken ? 'taken' : 'open';
        const sprite = getChairSprite(dir, state);
        ctx.drawImage(sprite, sx - 11, sy - 11);
      }
    });
  }

  _drawTable(ctx, t, st, now, showLabels) {
    const x = Math.round(t.x - t.w / 2);
    const y = Math.round(t.y - t.h / 2);

    const spriteImg = Assets.get('table_' + t.type);
    if (spriteImg) {
      ctx.drawImage(spriteImg, x, y, t.w, t.h);
      if (st.inMatch) {
        ctx.fillStyle = 'rgba(196, 80, 58, 0.32)';
        ctx.fillRect(x, y, t.w, t.h);
      }
    } else {
      const { canvas: tc, pad } = getTableSprite(t.type, st.inMatch);
      ctx.drawImage(tc, x - pad, y - pad);

      // Animated center lantern crystal showing table status
      const midX = Math.round(t.x);
      const midY = Math.round(t.y - 3);
      const pulse = this.reducedMotion ? 0.85 : 0.65 + 0.35 * Math.sin(now * 0.005 + t.y * 0.03);
      let orbColor = '#4a3525';
      let hiColor = '#735741';
      if (st.inMatch) {
        orbColor = '#d9534f';
        hiColor = '#ffab9e';
      } else if (st.settings) {
        orbColor = '#6aa84f';
        hiColor = '#b4ee99';
      } else if (st.seats.some(Boolean)) {
        orbColor = '#e6b13c';
        hiColor = '#fff0a8';
      }

      ctx.fillStyle = orbColor;
      ctx.fillRect(midX - 5, midY - 3, 10, 6);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = hiColor;
      ctx.fillRect(midX - 3, midY - 2, 6, 3);
      ctx.globalAlpha = 1;
    }

    if (showLabels) {
      const accent = st.inMatch ? '#f09482' : st.settings ? '#a9dc8b' : st.seats.some(Boolean) ? '#f2c14e' : null;
      const labelY = t.type === '2v2' ? y - 22 : y - 12;
      this._queueLabel(this._tableLabel(t, st), t.x, labelY, accent, 'bottom', 1);
    }
  }

  _drawProp(ctx, p, now) {
    const swayFrame = !this.reducedMotion && p.type === 'plant' && Math.sin(now * 0.002 + p.x) > 0.3 ? 1 : 0;
    const { canvas: sprite, ox, oy } = getPropSprite(p.type, swayFrame);
    ctx.drawImage(sprite, Math.round(p.x - ox), Math.round(p.y - oy));
  }

  _drawPlayer(ctx, p, isSelf, labelBelow, now) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const walking = p.walkPhase > 0;
    const stepCycle = walking ? Math.floor((p.walkPhase * 1.4) % 4) : 0;
    const stepFrame = stepCycle === 1 ? 1 : stepCycle === 3 ? 2 : 0;
    const stepBob = walking ? (stepCycle % 2 === 1 ? -1 : 0) : 0;
    const idleBob = !walking && !p.seated && !this.reducedMotion ? (Math.sin(now * 0.003 + x * 0.07) > 0.6 ? -1 : 0) : 0;

    // Ground selection ring for local player + soft shadow ellipse
    if (isSelf) {
      const ringPulse = this.reducedMotion ? 0.45 : 0.35 + 0.15 * Math.sin(now * 0.004);
      ctx.fillStyle = `rgba(242, 193, 78, ${ringPulse.toFixed(2)})`;
      ctx.fillRect(x - 10, y + 7, 20, 5);
      ctx.fillStyle = 'rgba(255, 240, 178, 0.55)';
      ctx.fillRect(x - 8, y + 8, 16, 3);
    }
    ctx.fillStyle = 'rgba(36, 22, 14, 0.34)';
    ctx.fillRect(x - 7, y + 8, 14, 3);

    const spriteImg = Assets.get('player');
    if (spriteImg) {
      ctx.drawImage(spriteImg, Math.round(x - spriteImg.width / 2), Math.round(y + 12 - spriteImg.height + stepBob));
      ctx.fillStyle = p.color;
      ctx.fillRect(x - 8, y + 12, 16, 3);
    } else {
      const blinkSeed = (p.name ? p.name.charCodeAt(0) : 0) * 317;
      const blinking = !walking && ((now + blinkSeed) % 3600) < 130;
      const sprite = getPlayerSprite(p.color, p.facing || 'down', stepFrame, blinking, !!p.seated);
      ctx.drawImage(sprite, x - 11, y - 16 + stepBob + idleBob);
    }

    if (labelBelow) {
      this._queueLabel(p.name, x, y + 15, isSelf ? gold : null, 'top', isSelf ? 3 : 2);
    } else {
      this._queueLabel(p.name, x, y - 18, isSelf ? gold : null, 'bottom', isSelf ? 3 : 2);
    }
  }

  _drawSeatKeycap(ctx, hint, now) {
    const cfg = Config.TABLE_BY_ID[hint.tableId];
    const seat = cfg.seats[hint.seat];
    const bob = this.reducedMotion ? 0 : Math.round(Math.sin(now * 0.007) * 2);
    const kx = Math.round(seat.x);
    const ky = Math.round(seat.y - 20 + bob);

    // Pixel keycap [E]
    ctx.fillStyle = ink;
    ctx.fillRect(kx - 7, ky - 7, 14, 14);
    ctx.fillStyle = gold;
    ctx.fillRect(kx - 6, ky - 6, 12, 11);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(kx - 5, ky - 5, 10, 2);
    ctx.fillStyle = ink;
    // Pixel "E" glyph
    ctx.fillRect(kx - 3, ky - 3, 2, 7);
    ctx.fillRect(kx - 1, ky - 3, 4, 1);
    ctx.fillRect(kx - 1, ky, 3, 1);
    ctx.fillRect(kx - 1, ky + 3, 4, 1);
  }

  _createDust(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      const inWindow = i < 16;
      const winX = WINDOWS[i % WINDOWS.length];
      const u = (i * 0.6180339887) % 1;
      const v = ((i * 0.3819660113) + 0.17) % 1;
      motes.push({
        x: inWindow ? Math.round(winX - 20 + u * 86) : Math.round(48 + u * (Config.WORLD.width - 96)),
        y: inWindow ? Math.round(44 + v * 140) : Math.round(70 + v * (Config.WORLD.height - 140)),
        vx: (i % 3 === 0 ? -0.5 : 1) * (3.2 + (i % 4) * 0.9),
        vy: -1.4 - (i % 3) * 0.7,
        size: i % 3 === 0 ? 2 : 1,
        phase: i * 1.43,
        speed: 0.65 + (i % 4) * 0.18,
        inWindow,
        winX,
      });
    }
    return motes;
  }

  _drawFloatingDust(ctx, now) {
    if (this.reducedMotion) return;
    const t = now * 0.001;
    const { topWall, width, height } = Config.WORLD;
    const beamTop = topWall;
    const beamBottom = topWall + 148;
    const beamShift = 52;
    const spanW = width - 96;
    const spanH = height - 140;

    for (let i = 0; i < this._dust.length; i++) {
      const m = this._dust[i];
      const fade = 0.5 + 0.5 * Math.sin(t * 1.15 + m.phase);
      if (fade < 0.22) continue;

      let mx;
      let my;
      if (m.inWindow) {
        const bw = 98;
        const bh = 148;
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
        WINDOWS.some((wx) => mx >= wx - 22 + depth * beamShift * 0.65 && mx <= wx + 25 + depth * beamShift);

      const alpha = (inBeam ? 0.68 : 0.30) * fade;
      ctx.fillStyle = inBeam
        ? `rgba(255, 249, 214, ${alpha.toFixed(3)})`
        : `rgba(252, 240, 206, ${alpha.toFixed(3)})`;
      ctx.fillRect(mx, my, m.size, m.size);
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

  _queueLabel(text, wx, wy, accent = null, anchor = 'bottom', priority = 1) {
    this._labelQueue.push({ text, wx, wy, accent, anchor, priority });
  }

  /**
   * Draws all labels in native physical pixels with viewport clamping and
   * gentle vertical de-overlapping so nameplates never collide with table labels.
   */
  _flushLabelsNative(ctx) {
    const { fontFamily, label: L } = Config.LOOK;
    const fontSize = Math.max(11, Math.round(L.size * Math.min(this.scale, 1.4 * this.dpr)));
    const padX = Math.max(5, Math.round(L.padX * Math.min(this.scale, 1.4 * this.dpr)));
    const padY = Math.max(2, Math.round(L.padY * Math.min(this.scale, 1.4 * this.dpr)));

    ctx.font = `${L.weight} ${fontSize}px ${fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Sort by priority descending so self & nearby players claim optimal spots first
    this._labelQueue.sort((a, b) => b.priority - a.priority);
    const placed = [];
    const margin = Math.round(6 * this.dpr);

    for (let i = 0; i < this._labelQueue.length; i++) {
      const item = this._labelQueue[i];
      const key = `${item.text}|${fontSize}`;
      let w = this.widths.get(key);
      if (w === undefined) {
        if (this.widths.size >= MAX_WIDTH_CACHE) this.widths.clear();
        w = Math.ceil(ctx.measureText(item.text).width);
        this.widths.set(key, w);
      }

      const sx = Math.round(this.offX + item.wx * this.scale);
      const sy = Math.round(this.offY + item.wy * this.scale);
      const boxW = w + padX * 2;
      const boxH = fontSize + padY * 2;

      let bx = Math.round(sx - boxW / 2);
      let by = item.anchor === 'top' ? Math.round(sy) : Math.round(sy - boxH);

      bx = Math.max(margin, Math.min(this.canvas.width - boxW - margin, bx));
      by = Math.max(margin, Math.min(this.canvas.height - boxH - margin, by));

      // Gentle vertical nudge if overlapping an already-placed higher-priority label
      for (let p = 0; p < placed.length; p++) {
        const o = placed[p];
        if (bx < o.x + o.w + 4 && bx + boxW + 4 > o.x && by < o.y + o.h + 2 && by + boxH + 2 > o.y) {
          by = item.anchor === 'top' ? o.y + o.h + 3 : o.y - boxH - 3;
          by = Math.max(margin, Math.min(this.canvas.height - boxH - margin, by));
        }
      }
      placed.push({ x: bx, y: by, w: boxW, h: boxH });

      if (L.plateAlpha > 0) {
        ctx.fillStyle = `rgba(24, 15, 10, ${L.plateAlpha})`;
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = item.accent === gold ? 'rgba(242, 193, 78, 0.55)' : 'rgba(243, 230, 196, 0.24)';
        ctx.lineWidth = Math.max(1, Math.round(this.dpr));
        ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      }

      const tx = bx + padX;
      const ty = by + padY + Math.round(fontSize * 0.84);
      ctx.globalAlpha = L.textAlpha;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fillText(item.text, tx + 1, ty + 1);
      ctx.fillStyle = item.accent || cream;
      ctx.fillText(item.text, tx, ty);
      ctx.globalAlpha = 1;
    }
  }
}