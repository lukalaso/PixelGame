import { Config } from '../shared/config.js';
import { Topics } from '../shared/questions.js';
import { Assets } from './assets.js';
import { PALETTE } from './palette.js';
import { getCharacterSprite } from './characterSprites.js';
import { getChairSprite, getTableSprite, getPropSprite, getFlameSprite, getHearthFireSprite } from './sprites.js';
import { drawPond, drawSwayingTree, drawSwayingBush } from './parkArt.js';
import { buildHallCanvas, WINDOWS, SCONCES, CLOCK_POS } from './worldArt.js';
import { Lighting } from './lighting.js';

const { ink, cream, gold } = PALETTE;
const MAX_WIDTH_CACHE = 256;

/**
 * High-DPI 2.5D Pixel Art Canvas Renderer:
 * - Static hall + courtyard park ground baked once onto offscreen canvas
 * - Pooled outdoor grass footstep trails
 * - Animated stone pond, breeze-swaying multi-layer trees & drifting cherry petals
 * - Cute 28x38 Boy & Girl RPG pixel characters with calm ~7.7 FPS stride & idle breath
 * - Pre-baked sunbeams, flickering sconces, outdoor lanterns & table/seat highlights
 * - Crisp physical-pixel guild nameplates & table plaques
 */
export class Renderer {
  constructor(canvas, camera, particles, trails = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = camera;
    this.particles = particles;
    this.trails = trails;
    this.lighting = new Lighting(WINDOWS, SCONCES);
    this.widths = new Map();
    this._renderBuffer = [];
    this._labelQueue = [];
    this._seatBelow = new Set();
    this._dust = this._createDust(34);
    this._petals = this._createPetals(16);
    this._butterflies = [
      { cx: 1106, cy: 368, rx: 22, ry: 12, speed: 1.15, phase: 0.4, wing: '#ffd857', accent: '#fff6cc' },
      { cx: 1608, cy: 232, rx: 24, ry: 13, speed: 0.95, phase: 2.3, wing: '#8cd4ff', accent: '#e8f7ff' },
      { cx: 1474, cy: 422, rx: 32, ry: 16, speed: 0.85, phase: 4.1, wing: '#ffb3c9', accent: '#ffeaf0' },
    ];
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

    const hallW = Config.WORLD.hallWidth || 960;
    const isOutside = tx.zone === 'park';
    const zoneW = tx.maxX - tx.minX;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = isOutside ? '#8ac7ea' : '#24160e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.setTransform(tx.scale, 0, 0, tx.scale, tx.offX, tx.offY);
    ctx.beginPath();
    ctx.rect(tx.minX, 0, zoneW, Config.WORLD.height);
    ctx.clip();

    // Draw only the active zone floor slice so indoor and outdoor never bleed together
    ctx.drawImage(this.floor, tx.minX, 0, zoneW, Config.WORLD.height, tx.minX, 0, zoneW, Config.WORLD.height);

    if (!isOutside) {
      this._drawLiveWallClock(ctx, now);
    } else {
      const pond = Config.PROPS.find((p) => p.type === 'pond');
      if (pond) drawPond(ctx, pond, now, this.reducedMotion);
      if (this.trails) this.trails.draw(ctx);
    }

    this._labelQueue.length = 0;
    const hint = world.active ? view.hint : null;

    // Ground glow halos under active tables & targeted seat/lounge/door spot
    this.lighting.drawTableGroundAuras(ctx, world, hint, now, isOutside);

    // Animated double oak door between Guild Hall & Courtyard Park
    this._drawDoor(ctx, isOutside, view.doorOpen || 0, hint, now);

    // Draw indoor table chairs first so seated characters & tabletops overlap cleanly
    if (!isOutside) {
      for (const t of Config.TABLES) {
        this._drawChairs(ctx, t, world.tables.get(t.id), hint, now);
      }
    }

    // Y-sort zone-filtered tables, furniture props, swaying park trees/bushes, and players
    const items = this._renderBuffer;
    items.length = 0;

    if (!isOutside) {
      for (const t of Config.TABLES) {
        items.push({ kind: 'table', y: t.y + t.h / 2 - 4, ref: t });
      }
    }
    for (const p of Config.PROPS) {
      if (p.type === 'pond') continue;
      if ((p.x >= hallW) !== isOutside) continue;
      let sortY = p.y + p.h / 2;
      if (p.type === 'sofa' || p.type === 'bench' || p.type === 'parkBench') {
        // Keep seated players cleanly in front of cushion & backrest while standing players behind sort behind
        sortY = p.y - 4;
      } else if (p.type === 'tree' || p.type === 'bush') {
        sortY = p.y + 4;
      }
      items.push({ kind: 'prop', y: sortY, ref: p });
    }

    if (world.active) {
      this._seatBelow.clear();
      if (!isOutside) {
        for (const t of Config.TABLES) {
          if (t.type !== '2v2') continue;
          const st = world.tables.get(t.id);
          if (st?.seats[1]) this._seatBelow.add(st.seats[1]);
          if (st?.seats[3]) this._seatBelow.add(st.seats[3]);
        }
      }

      for (const [id, r] of world.remotes.entries()) {
        if ((r.x >= hallW) !== isOutside) continue;
        items.push({ kind: 'player', id, y: r.y, ref: r, isSelf: false });
      }
      items.push({ kind: 'player', id: world.playerId, y: world.me.y, ref: world.me, isSelf: true });
    } else {
      for (const [id, r] of world.remotes.entries()) {
        if ((r.x >= hallW) !== isOutside) continue;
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

    // Pooled gameplay particles
    if (this.particles) this.particles.draw(ctx);

    // Floating [E] keycap hint above targeted table seat, lounge seat, or east door
    if (hint && world.active) {
      this._drawSeatKeycap(ctx, hint, now, isOutside);
    }

    // Zone-specific lighting & atmospheric motes/petals
    this.lighting.drawAtmosphere(ctx, now, this.reducedMotion, isOutside);
    if (!isOutside) {
      this._drawFloatingDust(ctx, now);
    } else {
      this._drawChimneySmoke(ctx, now);
      this._drawParkPetals(ctx, now);
      this._drawParkButterflies(ctx, now);
      this._drawPondDragonflies(ctx, now);
    }

    ctx.restore();

    // World labels rendered in native physical device pixels so typography is razor sharp
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (world.active) {
      this._flushLabelsNative(ctx);
    }

    // Smooth crossfade veil during interactive door passage
    const doorFade = view.doorFade || 0;
    if (doorFade > 0.004) {
      ctx.fillStyle = `rgba(22, 13, 7, ${doorFade.toFixed(3)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  _drawDoor(ctx, isOutside, open, hint, now) {
    const hallW = Config.WORLD.hallWidth || 960;
    const picked = hint && hint.kind === 'door';
    const yTop = 270;
    const yBot = 362;
    const dirX = isOutside ? 1 : -1;
    const hingeX = isOutside ? hallW + 4 : hallW - 6;

    // Dark recessed doorway passage revealed as the double oak doors swing open
    if (open > 0.02) {
      ctx.fillStyle = '#211109';
      ctx.fillRect(isOutside ? hallW + 2 : hallW - 10, yTop, 10, yBot - yTop);
      ctx.fillStyle = `rgba(255, 214, 132, ${(open * 0.28).toFixed(3)})`;
      ctx.fillRect(isOutside ? hallW + 2 : hallW - 8, yTop + 4, 6, yBot - yTop - 8);
    }

    if (open < 0.04) {
      // Closed double paneled oak cottage doors with glass upper panes & brass handles
      const dx = hingeX;
      const leaves = [
        { y: yTop, h: 44, handleY: yTop + 34 },
        { y: 318, h: 44, handleY: 322 },
      ];
      for (const lf of leaves) {
        ctx.fillStyle = ink;
        ctx.fillRect(dx - 2, lf.y, 8, lf.h);
        ctx.fillStyle = '#8c5733';
        ctx.fillRect(dx, lf.y + 2, 4, lf.h - 4);
        ctx.fillStyle = '#be7d4c';
        ctx.fillRect(dx + (isOutside ? 2 : 0), lf.y + 2, 2, lf.h - 4);
        // Sunlit glass transom pane + warm oak lower panel
        ctx.fillStyle = '#8ecae8';
        ctx.fillRect(dx, lf.y + 6, 4, 14);
        ctx.fillStyle = '#d4f0fc';
        ctx.fillRect(dx, lf.y + 8, 2, 6);
        ctx.fillStyle = '#5b3922';
        ctx.fillRect(dx, lf.y + 24, 4, 14);
        // Brass door handle
        ctx.fillStyle = gold;
        ctx.fillRect(dx + (isOutside ? 2 : -2), lf.handleY, 4, 4);
      }
      if (picked) {
        const pulse = 0.55 + 0.35 * Math.sin(now * 0.005);
        ctx.strokeStyle = `rgba(232, 185, 72, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(dx - 3, yTop - 1, 10, yBot - yTop + 2);
      }
      return;
    }

    // Upright 2.5D crisp 2x pixel-art swinging oak double doors:
    // Both leaves stay anchored to their jambs (yTop & yBot), stay upright (never inverting),
    // and smoothly widen along X as they fold open to reveal the warm passage.
    const t = Math.min(1, open);
    const ease = t * t * (3 - 2 * t);
    const angle = ease * 1.42;
    const cols = Math.max(3, Math.round((6 + Math.sin(angle) * 22) / 2));
    const bladeH = Math.max(18, Math.round((44 - ease * 26) / 2) * 2);
    const tipSlant = Math.round((Math.sin(angle * 2) * 2) / 2) * 2;
    const hingeStart = isOutside ? hallW + 4 : hallW - 4;

    const drawLeaf = (anchorY, isTop) => {
      for (let c = 0; c < cols; c++) {
        const u = cols > 1 ? c / (cols - 1) : 0;
        const cx = hingeStart + dirX * c * 2 - (dirX < 0 ? 2 : 0);
        const shiftY = Math.round((u * tipSlant) / 2) * 2;
        const cy = isTop ? anchorY + shiftY : anchorY - shiftY - bladeH;

        const isEdgeCol = c === 0 || c === cols - 1;
        if (isEdgeCol) {
          ctx.fillStyle = ink;
          ctx.fillRect(cx, cy, 2, bladeH);
          continue;
        }

        // Oak leaf fill + crisp espresso top/bottom rails
        ctx.fillStyle = ink;
        ctx.fillRect(cx, cy, 2, 2);
        ctx.fillRect(cx, cy + bladeH - 2, 2, 2);

        ctx.fillStyle = '#8c5733';
        ctx.fillRect(cx, cy + 2, 2, bladeH - 4);
        ctx.fillStyle = '#be7d4c';
        ctx.fillRect(cx, cy + 2, 2, 2);
        ctx.fillStyle = '#6e4427';
        ctx.fillRect(cx, cy + bladeH - 4, 2, 2);

        // Centered sunlit glass upper window & lower oak panel
        if (u >= 0.20 && u <= 0.78 && bladeH >= 18) {
          const glassTop = cy + 4;
          const glassH = Math.max(4, Math.round((bladeH * 0.28) / 2) * 2);
          ctx.fillStyle = u <= 0.44 ? '#d4f0fc' : '#8ecae8';
          ctx.fillRect(cx, glassTop, 2, glassH);

          const panTop = glassTop + glassH + 2;
          const panH = Math.max(2, cy + bladeH - 4 - panTop);
          if (panH >= 2) {
            ctx.fillStyle = '#5b3922';
            ctx.fillRect(cx, panTop, 2, panH);
          }
        }

        // Brass handle near latch end
        if (c === cols - 2) {
          const hy = cy + Math.round((bladeH * 0.52) / 2) * 2;
          ctx.fillStyle = gold;
          ctx.fillRect(cx, hy, 2, 2);
        }
      }
    };

    drawLeaf(yTop, true);
    drawLeaf(yBot, false);
  }

  _drawLiveWallClock(ctx, now) {
    const d = new Date();
    const minAngle = (d.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAngle = (((d.getHours() % 12) + d.getMinutes() / 60) / 12) * Math.PI * 2 - Math.PI / 2;

    const cx = CLOCK_POS.x;
    const cy = CLOCK_POS.y - 1;
    ctx.fillStyle = ink;
    ctx.fillRect(cx - 1, cy - 1, 2, 2);

    const mx = Math.round((cx + Math.cos(minAngle) * 4) / 2) * 2;
    const my = Math.round((cy + Math.sin(minAngle) * 4) / 2) * 2;
    const hx = Math.round((cx + Math.cos(hrAngle) * 2.5) / 2) * 2;
    const hy = Math.round((cy + Math.sin(hrAngle) * 2.5) / 2) * 2;

    ctx.fillStyle = ink;
    ctx.fillRect(Math.round((cx + mx) / 2) - 1, Math.round((cy + my) / 2) - 1, 2, 2);
    ctx.fillRect(mx - 1, my - 1, 2, 2);
    ctx.fillRect(hx - 1, hy - 1, 2, 2);

    // Swinging brass grandfather clock pendulum inside lower glass case
    const swing = this.reducedMotion ? 0 : Math.round(Math.sin(now * 0.00314)) * 2;
    ctx.fillStyle = '#b38024';
    ctx.fillRect(cx + Math.round(swing * 0.5), cy + 10, 2, 6);
    ctx.fillStyle = gold;
    ctx.fillRect(cx + swing - 1, cy + 14, 2, 4);
  }

  _drawChairs(ctx, t, st, hint, now) {
    const chairImg = Assets.get('chair');
    const pulse = hint ? 0.5 + 0.5 * Math.sin(now * 0.005) : 0;

    t.seats.forEach((pos, i) => {
      const taken = st.seats[i] !== null;
      const picked = hint && hint.kind === 'seat' && hint.tableId === t.id && hint.seat === i;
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
        ctx.drawImage(sprite, sx - 13, sy - 13);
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

      const midX = Math.round(t.x);
      const midY = Math.round(t.y - 3);
      let tone = 'slate';
      if (st.inMatch) tone = 'red';
      else if (st.settings) tone = 'green';
      else if (st.seats.some(Boolean)) tone = 'gold';

      if (tone !== 'slate') {
        const flameIdx = this.reducedMotion ? 0 : Math.floor(now * 0.005 + t.y * 0.03) % 3;
        const flame = getFlameSprite(tone, flameIdx);
        ctx.drawImage(flame, midX - 4, midY - 15);
      } else {
        ctx.fillStyle = '#3a2417';
        ctx.fillRect(midX, midY - 7, 1, 2);
      }
    }

    if (showLabels) {
      const statusDot = st.inMatch
        ? '#e06954'
        : st.settings
          ? '#7ec961'
          : st.seats.some(Boolean)
            ? '#f2c14e'
            : '#8c745a';
      const accent = st.inMatch ? '#f5a596' : st.settings ? '#bce8a0' : st.seats.some(Boolean) ? '#f7d274' : null;
      const labelY = t.type === '2v2' ? y - 20 : y - 12;
      this._queueLabel(this._tableLabel(t, st), t.x, labelY, accent, statusDot, 'bottom', 1, true);
    }
  }

  _drawProp(ctx, p, now) {
    if (p.type === 'tree') {
      drawSwayingTree(ctx, p, now, this.reducedMotion);
      return;
    }
    if (p.type === 'bush') {
      drawSwayingBush(ctx, p, now, this.reducedMotion);
      return;
    }

    // Indoor potted plants & furnishings stay completely still (no indoor breeze)
    const { canvas: sprite, ox, oy } = getPropSprite(p.type, 0);
    ctx.drawImage(sprite, Math.round(p.x - ox), Math.round(p.y - oy));
    if (p.type === 'woodstove') {
      const fireFrame = this.reducedMotion ? 0 : Math.floor((now * 0.008) % 4);
      const fire = getHearthFireSprite(fireFrame);
      ctx.drawImage(fire, Math.round(p.x - 8), Math.round(p.y - 8));
    }
  }

  _drawPlayer(ctx, p, isSelf, labelBelow, now) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const walking = !!p.walking;

    const stepCycle = walking ? Math.floor((p.walkPhase / 22) % 4) : 0;
    const stepFrame = stepCycle === 1 ? 1 : stepCycle === 3 ? 2 : 0;
    const stepBob = walking && (stepCycle === 1 || stepCycle === 3) ? -1 : 0;
    const seed = p.name ? p.name.charCodeAt(0) : 0;

    if (isSelf) {
      const ringPulse = this.reducedMotion ? 0.5 : 0.42 + 0.14 * Math.sin(now * 0.003);
      ctx.fillStyle = `rgba(232, 185, 72, ${ringPulse.toFixed(2)})`;
      ctx.fillRect(x - 10, y + 6, 20, 4);
      ctx.fillRect(x - 8, y + 4, 16, 8);
      ctx.fillStyle = 'rgba(255, 244, 192, 0.58)';
      ctx.fillRect(x - 8, y + 6, 16, 4);
    }
    ctx.fillStyle = 'rgba(45, 23, 13, 0.28)';
    ctx.fillRect(x - 8, y + 8, 16, 2);
    ctx.fillRect(x - 6, y + 6, 12, 6);

    const spriteImg = Assets.get('player');
    if (spriteImg) {
      ctx.drawImage(spriteImg, Math.round(x - spriteImg.width / 2), Math.round(y + 12 - spriteImg.height + stepBob));
      ctx.fillStyle = p.color;
      ctx.fillRect(x - 8, y + 12, 16, 3);
    } else {
      const blinkSeed = seed * 317;
      const blinking = !walking && ((now + blinkSeed) % 4200) < 140;
      const sprite = getCharacterSprite(
        p.avatar || Config.AVATARS[0],
        p.color,
        p.facing || 'down',
        stepFrame,
        blinking,
        !!p.seated,
      );
      ctx.drawImage(sprite, x - 16, y - 22, sprite.width * 2, sprite.height * 2);
    }

    if (labelBelow) {
      this._queueLabel(p.name, x, y + 14, isSelf ? gold : null, p.color, 'top', isSelf ? 3 : 2);
    } else {
      this._queueLabel(p.name, x, y - 24, isSelf ? gold : null, p.color, 'bottom', isSelf ? 3 : 2);
    }
  }

  _drawSeatKeycap(ctx, hint, now, isOutside = false) {
    let pos = null;
    if (hint.kind === 'lounge') {
      pos = Config.LOUNGE_SEAT_BY_ID[hint.loungeId];
    } else if (hint.kind === 'door') {
      pos = { x: isOutside ? Config.DOOR.x + 14 : Config.DOOR.x - 14, y: Config.DOOR.y - 44 };
    } else {
      pos = Config.TABLE_BY_ID[hint.tableId]?.seats[hint.seat];
    }
    if (!pos) return;
    const bob = this.reducedMotion ? 0 : Math.round(Math.sin(now * 0.004)) * 2;
    const kx = Math.round(pos.x / 2) * 2;
    const ky = Math.round((pos.y - 26) / 2) * 2 + bob;

    ctx.fillStyle = ink;
    ctx.fillRect(kx - 8, ky - 8, 16, 16);
    ctx.fillStyle = '#b38024';
    ctx.fillRect(kx - 6, ky + 4, 12, 2);
    ctx.fillStyle = gold;
    ctx.fillRect(kx - 6, ky - 6, 12, 10);
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(kx - 6, ky - 6, 12, 2);
    ctx.fillStyle = ink;
    ctx.fillRect(kx - 4, ky - 4, 2, 8);
    ctx.fillRect(kx - 2, ky - 4, 4, 2);
    ctx.fillRect(kx - 2, ky - 1, 4, 2);
    ctx.fillRect(kx - 2, ky + 2, 4, 2);
  }

  _createDust(count) {
    const motes = [];
    const hallW = Config.WORLD.hallWidth || 960;
    for (let i = 0; i < count; i++) {
      const inWindow = i < 16;
      const winX = WINDOWS[i % WINDOWS.length];
      const u = (i * 0.6180339887) % 1;
      const v = ((i * 0.3819660113) + 0.17) % 1;
      motes.push({
        x: inWindow ? Math.round(winX - 20 + u * 86) : Math.round(48 + u * (hallW - 96)),
        y: inWindow ? Math.round(44 + v * 140) : Math.round(70 + v * (Config.WORLD.height - 140)),
        vx: (i % 3 === 0 ? -0.45 : 0.85) * (2.0 + (i % 4) * 0.55),
        vy: -0.9 - (i % 3) * 0.45,
        size: i % 4 === 0 ? 2 : 1,
        phase: i * 1.43,
        speed: 0.42 + (i % 4) * 0.12,
        inWindow,
        winX,
      });
    }
    return motes;
  }

  _drawFloatingDust(ctx, now) {
    if (this.reducedMotion) return;
    const t = now * 0.001;
    const { topWall, height } = Config.WORLD;
    const hallW = Config.WORLD.hallWidth || 960;
    const beamTop = topWall;
    const beamBottom = topWall + 148;
    const beamShift = 52;
    const spanW = hallW - 96;
    const spanH = height - 140;

    for (let i = 0; i < this._dust.length; i++) {
      const m = this._dust[i];
      const fade = 0.5 + 0.5 * Math.sin(t * 0.9 + m.phase);
      if (fade < 0.25) continue;

      let mx;
      let my;
      if (m.inWindow) {
        const bw = 98;
        const bh = 148;
        mx = Math.round(
          ((((m.x - (m.winX - 20) + t * m.vx + Math.sin(t * m.speed + m.phase) * 4) % bw) + bw) % bw) + (m.winX - 20),
        );
        my = Math.round(
          ((((m.y - topWall + t * m.vy + Math.cos(t * m.speed * 0.8 + m.phase) * 3) % bh) + bh) % bh) + topWall,
        );
      } else {
        mx = Math.round(
          ((((m.x - 48 + t * m.vx + Math.sin(t * m.speed + m.phase) * 5) % spanW) + spanW) % spanW) + 48,
        );
        my = Math.round(
          ((((m.y - 70 + t * m.vy + Math.cos(t * m.speed * 0.8 + m.phase) * 3) % spanH) + spanH) % spanH) + 70,
        );
      }

      const depth = Math.max(0, (my - beamTop) / (beamBottom - beamTop));
      const inBeam =
        my >= beamTop &&
        my <= beamBottom &&
        WINDOWS.some((wx) => mx >= wx - 22 + depth * beamShift * 0.65 && mx <= wx + 25 + depth * beamShift);

      const alpha = (inBeam ? 0.64 : 0.24) * fade;
      ctx.fillStyle = inBeam
        ? `rgba(255, 249, 214, ${alpha.toFixed(3)})`
        : `rgba(252, 240, 206, ${alpha.toFixed(3)})`;
      ctx.fillRect(Math.round(mx / 2) * 2, Math.round(my / 2) * 2, 2, 2);
    }
  }

  _createPetals(count) {
    const items = [];
    for (let i = 0; i < count; i++) {
      items.push({
        x: 990 + ((i * 97) % 440),
        y: 65 + ((i * 73) % 520),
        vx: -11 - (i % 4) * 3.5,
        vy: 5 + (i % 3) * 2.5,
        phase: i * 1.1,
        color: i % 3 === 0 ? '#ffc2d2' : i % 3 === 1 ? '#ffe796' : '#a9e378',
      });
    }
    return items;
  }

  /** Lazy cherry blossoms & breeze leaves drifting across the sunny Courtyard Park. */
  _drawParkPetals(ctx, now) {
    if (this.reducedMotion) return;
    const t = now * 0.001;
    const startX = (Config.WORLD.hallWidth || 960) + 20;
    const spanW = Config.WORLD.width - startX - 24;
    const spanH = Config.WORLD.height - 96;

    for (let i = 0; i < this._petals.length; i++) {
      const p = this._petals[i];
      const pxX = Math.round(
        (((((p.x - startX + t * p.vx + Math.sin(t * 1.3 + p.phase) * 9) % spanW) + spanW) % spanW) + startX) / 2,
      ) * 2;
      const pyY = Math.round(
        (((((p.y - 54 + t * p.vy + Math.cos(t * 1.7 + p.phase) * 5) % spanH) + spanH) % spanH) + 54) / 2,
      ) * 2;
      ctx.fillStyle = p.color;
      ctx.fillRect(pxX, pyY, 2, 2);
    }
  }

  /** Tiny fluttering meadow butterflies hovering around flowers and pond. */
  _drawParkButterflies(ctx, now) {
    if (this.reducedMotion) return;
    const t = now * 0.001;
    for (let i = 0; i < this._butterflies.length; i++) {
      const b = this._butterflies[i];
      const a = t * b.speed + b.phase;
      const bx = Math.round((b.cx + Math.cos(a) * b.rx + Math.sin(a * 2.1) * 5) / 2) * 2;
      const by = Math.round((b.cy + Math.sin(a * 1.4) * b.ry + Math.cos(t * 4.5 + b.phase) * 2) / 2) * 2;
      const open = Math.sin(t * 14 + b.phase) > -0.15;
      if (open) {
        ctx.fillStyle = b.wing;
        ctx.fillRect(bx - 4, by - 2, 4, 2);
        ctx.fillRect(bx + 2, by - 2, 4, 2);
        ctx.fillStyle = b.accent;
        ctx.fillRect(bx - 4, by - 2, 2, 2);
        ctx.fillRect(bx + 4, by - 2, 2, 2);
      } else {
        ctx.fillStyle = b.wing;
        ctx.fillRect(bx, by - 4, 2, 4);
      }
      ctx.fillStyle = ink;
      ctx.fillRect(bx, by, 2, 2);
    }
  }

  /** Cozy rising chimney smoke puffs above the Tudor library cottage flue. */
  _drawChimneySmoke(ctx, now) {
    if (this.reducedMotion) return;
    const baseX = (Config.WORLD.hallWidth || 960) + 10;
    const baseY = 2;
    const t = now * 0.001;
    for (let i = 0; i < 4; i++) {
      const life = ((t * 0.34 + i * 0.25) % 1);
      const sx = Math.round((baseX + Math.sin(t * 1.4 + i * 1.7) * 4 + life * 10) / 2) * 2;
      const sy = Math.round((baseY - life * 20) / 2) * 2;
      if (sy < -4) continue;
      const alpha = (1 - life) * 0.55;
      const sz = life > 0.45 ? 6 : 4;
      ctx.fillStyle = `rgba(246, 240, 228, ${alpha.toFixed(3)})`;
      ctx.fillRect(sx - sz / 2, Math.max(0, sy), sz, Math.max(2, sz - 2));
    }
  }

  /** Shimmering 2px dragonflies skimming softly above the courtyard koi pond. */
  _drawPondDragonflies(ctx, now) {
    if (this.reducedMotion) return;
    const t = now * 0.001;
    const flies = [
      { cx: 1456, cy: 432, rx: 28, ry: 12, speed: 1.55, phase: 0.7, body: '#3ca3b8' },
      { cx: 1484, cy: 446, rx: 24, ry: 10, speed: -1.35, phase: 2.9, body: '#63bf54' },
    ];
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      const a = t * f.speed + f.phase;
      const fx = Math.round((f.cx + Math.cos(a) * f.rx) / 2) * 2;
      const fy = Math.round((f.cy + Math.sin(a * 1.8) * f.ry) / 2) * 2;
      ctx.fillStyle = f.body;
      ctx.fillRect(fx - 2, fy, 4, 2);
      if (Math.floor(t * 18 + i) % 2 === 0) {
        ctx.fillStyle = 'rgba(224, 248, 255, 0.82)';
        ctx.fillRect(fx - 2, fy - 2, 2, 2);
        ctx.fillRect(fx + 2, fy - 2, 2, 2);
      }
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

  _queueLabel(text, wx, wy, accent = null, dotColor = null, anchor = 'bottom', priority = 1, isTable = false) {
    this._labelQueue.push({ text, wx, wy, accent, dotColor, anchor, priority, isTable });
  }

  _flushLabelsNative(ctx) {
    const { fontFamily, label: L } = Config.LOOK;
    const scaleFactor = Math.min(this.scale, 1.35 * this.dpr);
    const baseSize = Math.max(12, Math.round(L.size * scaleFactor));
    const tableSize = Math.max(9, Math.round(9.5 * scaleFactor));
    const padX = Math.max(6, Math.round(L.padX * scaleFactor));
    const padY = Math.max(3, Math.round(L.padY * scaleFactor));

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    this._labelQueue.sort((a, b) => b.priority - a.priority);
    const placed = [];
    const margin = Math.round(6 * this.dpr);
    const borderW = Math.max(1, Math.round(this.dpr));

    for (let i = 0; i < this._labelQueue.length; i++) {
      const item = this._labelQueue[i];
      const fontSize = item.isTable ? tableSize : baseSize;
      const fontFace = item.isTable ? '"Press Start 2P", monospace' : fontFamily;
      const pipSize = Math.max(6, Math.round((item.isTable ? baseSize : fontSize) * 0.44));
      const pipGap = Math.max(5, Math.round(baseSize * 0.34));
      ctx.font = `${L.weight} ${fontSize}px ${fontFace}`;

      const key = `${item.text}|${fontSize}|${item.isTable ? 1 : 0}`;
      let w = this.widths.get(key);
      if (w === undefined) {
        if (this.widths.size >= MAX_WIDTH_CACHE) this.widths.clear();
        w = Math.ceil(ctx.measureText(item.text).width);
        this.widths.set(key, w);
      }

      const hasPip = !!item.dotColor;
      const contentW = w + (hasPip ? pipSize + pipGap : 0);
      const sx = Math.round(this.offX + item.wx * this.scale);
      const sy = Math.round(this.offY + item.wy * this.scale);
      const boxW = contentW + padX * 2;
      const boxH = Math.max(fontSize, pipSize) + padY * 2 + (item.isTable ? Math.round(3 * scaleFactor) : 0);

      if (sx < -28 || sx > this.canvas.width + 28 || sy < -24 || sy > this.canvas.height + 24) {
        continue;
      }

      let bx = Math.round(sx - boxW / 2);
      let by = item.anchor === 'top' ? Math.round(sy) : Math.round(sy - boxH);

      bx = Math.max(margin, Math.min(this.canvas.width - boxW - margin, bx));
      by = Math.max(margin, Math.min(this.canvas.height - boxH - margin, by));

      for (let p = 0; p < placed.length; p++) {
        const o = placed[p];
        if (bx < o.x + o.w + 4 && bx + boxW + 4 > o.x && by < o.y + o.h + 2 && by + boxH + 2 > o.y) {
          by = item.anchor === 'top' ? o.y + o.h + 3 : o.y - boxH - 3;
          by = Math.max(margin, Math.min(this.canvas.height - boxH - margin, by));
        }
      }
      placed.push({ x: bx, y: by, w: boxW, h: boxH });

      if (L.plateAlpha > 0) {
        ctx.fillStyle = 'rgba(18, 10, 5, 0.62)';
        ctx.fillRect(bx + borderW, by + borderW, boxW, boxH);
        ctx.fillStyle = `rgba(34, 21, 13, ${L.plateAlpha})`;
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.fillStyle = item.accent === gold ? 'rgba(242, 193, 78, 0.24)' : 'rgba(255, 238, 198, 0.14)';
        ctx.fillRect(bx + borderW, by + borderW, boxW - borderW * 2, borderW);
        ctx.strokeStyle = item.accent === gold ? 'rgba(242, 193, 78, 0.78)' : 'rgba(243, 230, 196, 0.34)';
        ctx.lineWidth = borderW;
        ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      }

      let tx = bx + padX;
      if (hasPip) {
        const py = by + Math.round((boxH - pipSize) / 2);
        ctx.fillStyle = ink;
        ctx.fillRect(tx - 1, py - 1, pipSize + 2, pipSize + 2);
        ctx.fillStyle = item.dotColor;
        ctx.fillRect(tx, py, pipSize, pipSize);
        tx += pipSize + pipGap;
      }

      const ty = by + Math.round((boxH + fontSize * 0.76) / 2);
      ctx.globalAlpha = L.textAlpha;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fillText(item.text, tx + 1, ty + 1);
      ctx.fillStyle = item.accent || cream;
      ctx.fillText(item.text, tx, ty);
      ctx.globalAlpha = 1;
    }
  }
}