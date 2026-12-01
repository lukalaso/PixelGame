import { Config } from '../shared/config.js';
import { getFlameSprite } from './sprites.js';

/**
 * Zone-aware pre-baked additive lighting system:
 * - Zero per-frame gradient allocations
 * - Indoor: angled north window sunbeams, flickering wall sconces, lounge floor lamp & door transom glow
 * - Outdoor: warm wrought-iron garden lantern glows & cozy cottage door spill
 * - Table status ground glows & targeted seat/lounge/door highlight halos
 */
export class Lighting {
  constructor(windows, sconces) {
    this.windows = windows;
    this.sconces = sconces;
    this.glows = new Map();
    this.sunbeamStamp = this._buildSunbeamStamp();
  }

  _getGlow(color, radius) {
    const key = `${color}|${radius}`;
    const cached = this.glows.get(key);
    if (cached) return cached;

    const size = radius * 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(radius, radius, 2, radius, radius, radius);
    g.addColorStop(0, color);
    g.addColorStop(0.45, color.replace(/[\d.]+\)$/, '0.26)'));
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    this.glows.set(key, c);
    return c;
  }

  _buildSunbeamStamp() {
    const w = 164;
    const h = 168;
    const ox = 28;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    const beamBottom = 152;
    const beamShift = 54;

    const softGrad = ctx.createLinearGradient(ox, 0, ox + beamShift * 0.65, beamBottom);
    softGrad.addColorStop(0, 'rgba(255, 238, 178, 0.20)');
    softGrad.addColorStop(0.55, 'rgba(255, 228, 156, 0.08)');
    softGrad.addColorStop(1, 'rgba(255, 228, 156, 0)');
    ctx.fillStyle = softGrad;
    ctx.beginPath();
    ctx.moveTo(ox - 22, 0);
    ctx.lineTo(ox + 24, 0);
    ctx.lineTo(ox + 24 + beamShift + 12, beamBottom);
    ctx.lineTo(ox - 22 + beamShift - 8, beamBottom);
    ctx.closePath();
    ctx.fill();

    const paneGrad = ctx.createLinearGradient(ox, 0, ox + beamShift * 0.55, beamBottom - 16);
    paneGrad.addColorStop(0, 'rgba(255, 248, 210, 0.18)');
    paneGrad.addColorStop(0.65, 'rgba(255, 238, 180, 0.06)');
    paneGrad.addColorStop(1, 'rgba(255, 238, 180, 0)');
    ctx.fillStyle = paneGrad;

    ctx.beginPath();
    ctx.moveTo(ox - 18, 0);
    ctx.lineTo(ox - 1, 0);
    ctx.lineTo(ox + beamShift * 0.76, beamBottom - 16);
    ctx.lineTo(ox - 18 + beamShift * 0.64, beamBottom - 16);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox + 3, 0);
    ctx.lineTo(ox + 20, 0);
    ctx.lineTo(ox + 20 + beamShift * 0.92, beamBottom - 16);
    ctx.lineTo(ox + 3 + beamShift * 0.78, beamBottom - 16);
    ctx.closePath();
    ctx.fill();

    const pool = this._getGlow('rgba(255, 232, 158, 0.18)', 72);
    ctx.drawImage(pool, Math.round(ox + beamShift * 0.45 - 72), 14);

    return { canvas: c, ox };
  }

  drawTableGroundAuras(ctx, world, hint, now, isOutside = false) {
    const t = now * 0.001;
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';

    if (!isOutside) {
      for (const table of Config.TABLES) {
        const st = world.tables.get(table.id);
        if (!st) continue;

        let aura = null;
        if (st.inMatch) aura = 'rgba(224, 92, 68, 0.18)';
        else if (st.settings) aura = 'rgba(110, 176, 82, 0.17)';
        else if (st.seats.some(Boolean)) aura = 'rgba(242, 193, 78, 0.18)';

        if (aura) {
          const pulse = 0.88 + 0.12 * Math.sin(t * 2.2 + table.y * 0.02);
          const radius = table.type === '2v2' ? 66 : 52;
          const stamp = this._getGlow(aura, radius);
          ctx.globalAlpha = pulse;
          ctx.drawImage(stamp, Math.round(table.x - radius), Math.round(table.y - radius));
        }
      }
    }

    if (hint) {
      let pos = null;
      if (hint.kind === 'lounge') pos = Config.LOUNGE_SEAT_BY_ID[hint.loungeId];
      else if (hint.kind === 'door') pos = { x: Config.DOOR.x, y: Config.DOOR.y };
      else pos = Config.TABLE_BY_ID[hint.tableId]?.seats[hint.seat];
      if (pos) {
        const pulse = 0.74 + 0.26 * Math.sin(t * 4.5);
        const stamp = this._getGlow('rgba(255, 224, 120, 0.36)', 26);
        ctx.globalAlpha = pulse;
        ctx.drawImage(stamp, Math.round(pos.x - 26), Math.round(pos.y - 26));
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prevOp;
  }

  drawAtmosphere(ctx, now, reducedMotion = false, isOutside = false) {
    const t = reducedMotion ? 0 : now * 0.001;
    const { topWall, hallWidth } = Config.WORLD;
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';

    if (!isOutside) {
      // 1. North window sunbeams
      ctx.globalAlpha = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(t * 0.45);
      for (let i = 0; i < this.windows.length; i++) {
        ctx.drawImage(this.sunbeamStamp.canvas, this.windows[i] - this.sunbeamStamp.ox, topWall);
      }

      // 2. Soft daylight spill from upper glass transom on the east door
      const doorGlow = this._getGlow('rgba(255, 240, 175, 0.18)', 64);
      ctx.globalAlpha = reducedMotion ? 0.85 : 0.82 + 0.12 * Math.sin(t * 0.6);
      ctx.drawImage(doorGlow, hallWidth - 78, 316 - 64);

      // 3. Flickering warm brass wall sconce halos
      const sconceStamp = this._getGlow('rgba(255, 198, 92, 0.34)', 48);
      for (let i = 0; i < this.sconces.length; i++) {
        const lx = this.sconces[i];
        const flicker = reducedMotion ? 0.95 : 0.86 + 0.14 * Math.sin(t * 4.2 + i * 2.17) + 0.05 * Math.sin(t * 9.5 + i);
        ctx.globalAlpha = Math.max(0.68, Math.min(1, flicker));
        ctx.drawImage(sconceStamp, lx - 48, 16 - 48);
      }

      // 4. Cozy lounge floor lamp & crackling woodstove hearth firelight
      const loungeGlow = this._getGlow('rgba(255, 205, 108, 0.30)', 72);
      ctx.globalAlpha = reducedMotion ? 0.92 : 0.9 + 0.1 * Math.sin(t * 2.6);
      ctx.drawImage(loungeGlow, 834 - 72, 502 - 72);

      const hearthGlow = this._getGlow('rgba(255, 146, 62, 0.34)', 88);
      const hearthFlicker = reducedMotion ? 0.88 : 0.80 + 0.14 * Math.sin(t * 6.4) + 0.06 * Math.cos(t * 13.1);
      ctx.globalAlpha = Math.max(0.66, Math.min(1, hearthFlicker));
      ctx.drawImage(hearthGlow, 914 - 88, 468 - 88);

      const stackCandleGlow = this._getGlow('rgba(255, 208, 104, 0.22)', 42);
      ctx.globalAlpha = reducedMotion ? 0.85 : 0.82 + 0.12 * Math.sin(t * 4.8 + 1.1);
      ctx.drawImage(stackCandleGlow, 240 - 42, 578 - 42);
    } else {
      // Subtle warm glass highlights inside daytime wrought-iron park lanterns & cottage window
      const lanternGlow = this._getGlow('rgba(255, 232, 168, 0.16)', 24);
      ctx.globalAlpha = reducedMotion ? 0.8 : 0.76 + 0.1 * Math.sin(t * 2.8);
      ctx.drawImage(lanternGlow, 1068 - 24, 248 - 24);
      ctx.drawImage(lanternGlow, 1404 - 24, 252 - 24);
      ctx.drawImage(lanternGlow, 1532 - 24, 252 - 24);

      const cottageWindowGlow = this._getGlow('rgba(255, 214, 128, 0.15)', 36);
      ctx.globalAlpha = 0.82;
      ctx.drawImage(cottageWindowGlow, 974 - 36, 174 - 36);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prevOp;

    if (!isOutside) {
      for (let i = 0; i < this.sconces.length; i++) {
        const lx = this.sconces[i];
        const frame = reducedMotion ? 0 : Math.floor((t * 5 + i * 1.3)) % 3;
        const flame = getFlameSprite('gold', frame);
        ctx.drawImage(flame, lx - 4, 6);
      }
    }
  }
}
