import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';

/**
 * Smooth 2D RPG camera with strict indoor/outdoor zone isolation:
 * - When inside Guild Hall (x < 960), camera clamps strictly inside [0, 960].
 * - When outside in Courtyard Park (x >= 960), camera clamps strictly inside [960, 1760].
 * - Exponential damping toward player / seated spot + look-ahead + trauma^2 shake.
 */
export class Camera {
  constructor() {
    this.x = 560;
    this.y = 316;
    this.zoom = 1.28;
    this.targetZoom = 1.28;
    this.zone = 'hall';
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.panTime = 0;
    this.initialized = false;
  }

  reset(x = 760, y = 316, zoom = 1.38) {
    const hallW = Config.WORLD.hallWidth || 960;
    this.x = x;
    this.y = y;
    this.zoom = zoom;
    this.targetZoom = zoom;
    this.zone = x >= hallW ? 'park' : 'hall';
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.initialized = true;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  zoneBounds(zone = this.zone) {
    const hallW = Config.WORLD.hallWidth || 960;
    if (zone === 'park') {
      return { minX: hallW, maxX: Config.WORLD.width };
    }
    return { minX: 0, maxX: hallW };
  }

  /**
   * Computes view transform clamped strictly inside the active zone bounds
   * so inside never sees outside and outside never sees inside.
   */
  computeTransform(canvasW, canvasH) {
    const H = Config.WORLD.height;
    const refW = Config.WORLD.hallWidth || 960;
    const { minX, maxX } = this.zoneBounds(this.zone);
    const zoneW = maxX - minX;

    const coverScale = Math.max(canvasW / refW, canvasH / H);
    const containScale = Math.min(canvasW / refW, canvasH / H);
    const baseScale = containScale + (coverScale - containScale) * 0.25;
    const minZoneScale = Math.max(canvasW / zoneW, canvasH / H);
    const scale = Math.max(0.5, minZoneScale, baseScale * this.zoom);

    const viewW = canvasW / scale;
    const viewH = canvasH / scale;

    let cx = this.x;
    let cy = this.y;

    if (viewW >= zoneW) {
      cx = minX + zoneW / 2;
    } else {
      cx = Util.clamp(cx, minX + viewW / 2, maxX - viewW / 2);
    }
    if (viewH >= H) {
      cy = H / 2;
    } else {
      cy = Util.clamp(cy, viewH / 2, H - viewH / 2);
    }

    const offX = canvasW / 2 - (cx + this.shakeX) * scale;
    const offY = canvasH / 2 - (cy + this.shakeY) * scale;

    return { scale, offX, offY, cx, cy, viewW, viewH, zone: this.zone, minX, maxX };
  }

  update(dt, world, { reducedMotion = false } = {}) {
    this.panTime += dt;
    const hallW = Config.WORLD.hallWidth || 960;

    if (!world.active) {
      this.zone = 'hall';
      const H = Config.WORLD.height;
      const tx = reducedMotion ? 560 : 540 + Math.sin(this.panTime * 0.24) * 145;
      const ty = reducedMotion ? H * 0.48 : H * 0.48 + Math.cos(this.panTime * 0.16) * 26;
      if (!this.initialized) {
        this.reset(tx, ty, 1.14);
      } else {
        const k = 1 - Math.exp(-2.6 * dt);
        this.x += (tx - this.x) * k;
        this.y += (ty - this.y) * k;
        this.targetZoom = 1.14;
        this.zoom += (this.targetZoom - this.zoom) * k;
      }
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      return;
    }

    const nextZone = world.me.x >= hallW ? 'park' : 'hall';
    const zoneChanged = nextZone !== this.zone;
    this.zone = nextZone;

    let tx = world.me.x;
    let ty = world.me.y;

    const defaultZoom = this.zone === 'park' ? 1.10 : 1.38;

    if (world.mySeat) {
      const cfg = Config.TABLE_BY_ID[world.mySeat.tableId];
      tx = cfg.x * 0.6 + world.me.x * 0.4;
      ty = cfg.y * 0.6 + world.me.y * 0.4;
      this.targetZoom = 1.52;
    } else if (world.myLounge) {
      tx = world.me.x;
      ty = world.me.y - 12;
      this.targetZoom = this.zone === 'park' ? 1.24 : 1.52;
    } else {
      tx += (world.vx || 0) * 0.16;
      ty += (world.vy || 0) * 0.16;
      this.targetZoom = defaultZoom;
    }

    if (!this.initialized || zoneChanged) {
      this.x = tx;
      this.y = ty;
      this.zoom = this.targetZoom;
      this.initialized = true;
    } else {
      const followRate = reducedMotion ? 18 : 6.4;
      const k = 1 - Math.exp(-followRate * dt);
      const zk = 1 - Math.exp(-4.2 * dt);
      this.x += (tx - this.x) * k;
      this.y += (ty - this.y) * k;
      this.zoom += (this.targetZoom - this.zoom) * zk;
    }

    if (this.trauma > 0 && !reducedMotion) {
      this.trauma = Math.max(0, this.trauma - dt * 2.6);
      const mag = this.trauma * this.trauma * 5.5;
      this.shakeX = Math.sin(this.panTime * 53.7) * mag;
      this.shakeY = Math.cos(this.panTime * 61.3) * mag;
    } else {
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  screenToWorld(clientX, clientY, rect, canvasW, canvasH, dpr) {
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;
    const { scale, offX, offY } = this.computeTransform(canvasW, canvasH);
    return {
      x: (px - offX) / scale,
      y: (py - offY) / scale,
    };
  }
}
