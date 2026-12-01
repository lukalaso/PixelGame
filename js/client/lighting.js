import { Config } from '../shared/config.js';

/**
 * Pre-baked radial light stamps & tight window sunbeam stamp:
 * - Zero per-frame gradient allocations
 * - Tight 160x168 sunbeam stamp (avoids full-screen 960x640 overdraw)
 * - Flickering warm amber halos around wall sconces & lounge lamp
 * - Subtle status glow rings on tables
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
    const w = 160;
    const h = 164;
    const ox = 26; // window center X inside stamp
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    const beamBottom = 148;
    const beamShift = 52;

    const softGrad = ctx.createLinearGradient(ox, 0, ox + beamShift * 0.65, beamBottom);
    softGrad.addColorStop(0, 'rgba(255, 236, 174, 0.16)');
    softGrad.addColorStop(0.55, 'rgba(255, 226, 152, 0.06)');
    softGrad.addColorStop(1, 'rgba(255, 226, 152, 0)');
    ctx.fillStyle = softGrad;
    ctx.beginPath();
    ctx.moveTo(ox - 22, 0);
    ctx.lineTo(ox + 24, 0);
    ctx.lineTo(ox + 24 + beamShift + 12, beamBottom);
    ctx.lineTo(ox - 22 + beamShift - 8, beamBottom);
    ctx.closePath();
    ctx.fill();

    const paneGrad = ctx.createLinearGradient(ox, 0, ox + beamShift * 0.55, beamBottom - 18);
    paneGrad.addColorStop(0, 'rgba(255, 246, 204, 0.16)');
    paneGrad.addColorStop(0.65, 'rgba(255, 236, 176, 0.05)');
    paneGrad.addColorStop(1, 'rgba(255, 236, 176, 0)');
    ctx.fillStyle = paneGrad;

    ctx.beginPath();
    ctx.moveTo(ox - 18, 0);
    ctx.lineTo(ox - 1, 0);
    ctx.lineTo(ox + beamShift * 0.76, beamBottom - 18);
    ctx.lineTo(ox - 18 + beamShift * 0.64, beamBottom - 18);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox + 3, 0);
    ctx.lineTo(ox + 20, 0);
    ctx.lineTo(ox + 20 + beamShift * 0.92, beamBottom - 18);
    ctx.lineTo(ox + 3 + beamShift * 0.78, beamBottom - 18);
    ctx.closePath();
    ctx.fill();

    const pool = this._getGlow('rgba(255, 228, 150, 0.14)', 70);
    ctx.drawImage(pool, Math.round(ox + beamShift * 0.45 - 70), 12);

    return { canvas: c, ox };
  }

  drawTableGroundAuras(ctx, world, hint, now) {
    const t = now * 0.001;
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';

    for (const table of Config.TABLES) {
      const st = world.tables.get(table.id);
      if (!st) continue;

      let aura = null;
      if (st.inMatch) {
        aura = 'rgba(224, 90, 66, 0.16)';
      } else if (st.settings) {
        aura = 'rgba(106, 168, 79, 0.15)';
      } else if (st.seats.some(Boolean)) {
        aura = 'rgba(242, 193, 78, 0.16)';
      }

      if (aura) {
        const pulse = 0.88 + 0.12 * Math.sin(t * 2.4 + table.y * 0.02);
        const radius = table.type === '2v2' ? 62 : 50;
        const stamp = this._getGlow(aura, radius);
        ctx.globalAlpha = pulse;
        ctx.drawImage(stamp, Math.round(table.x - radius), Math.round(table.y - radius));
      }
    }

    if (hint) {
      const cfg = Config.TABLE_BY_ID[hint.tableId];
      const seat = cfg.seats[hint.seat];
      const pulse = 0.7 + 0.3 * Math.sin(t * 6.5);
      const stamp = this._getGlow('rgba(255, 224, 120, 0.32)', 26);
      ctx.globalAlpha = pulse;
      ctx.drawImage(stamp, Math.round(seat.x - 26), Math.round(seat.y - 26));
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prevOp;
  }

  drawAtmosphere(ctx, now, reducedMotion = false) {
    const t = reducedMotion ? 0 : now * 0.001;
    const { topWall } = Config.WORLD;
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';

    // 1. Tight pre-baked window sunbeam stamps
    ctx.globalAlpha = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(t * 0.45);
    for (let i = 0; i < this.windows.length; i++) {
      ctx.drawImage(this.sunbeamStamp.canvas, this.windows[i] - this.sunbeamStamp.ox, topWall);
    }

    // 2. Flickering warm brass wall sconce halos
    const sconceStamp = this._getGlow('rgba(255, 198, 92, 0.30)', 46);
    for (let i = 0; i < this.sconces.length; i++) {
      const lx = this.sconces[i];
      const flicker = reducedMotion ? 0.95 : 0.84 + 0.16 * Math.sin(t * 5.8 + i * 2.17) + 0.06 * Math.sin(t * 13.1 + i);
      ctx.globalAlpha = Math.max(0.65, Math.min(1, flicker));
      ctx.drawImage(sconceStamp, lx - 46, 18 - 46);

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff3be';
      const fy = 13 + (!reducedMotion && Math.sin(t * 8 + i * 1.7) > 0.25 ? 0 : 1);
      ctx.fillRect(lx - 1, fy, 2, 3);
      ctx.fillStyle = '#ffbf4d';
      ctx.fillRect(lx - 2, fy + 2, 4, 2);
    }

    // 3. Cozy lounge floor lamp warm pool beside the sofa
    const loungeGlow = this._getGlow('rgba(255, 205, 108, 0.24)', 64);
    ctx.globalAlpha = reducedMotion ? 0.9 : 0.88 + 0.12 * Math.sin(t * 3.1);
    ctx.drawImage(loungeGlow, 868 - 64, 586 - 64);

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prevOp;
  }
}
