import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';

/**
 * Smooth 2D gameplay camera with:
 * - Exponential damping toward player / seated table / ambient title pan
 * - Gentle look-ahead along player movement velocity
 * - Viewport-fitted zoom clamped cleanly to room bounds (never exposes outer void)
 * - Decaying trauma^2 screen shake
 */
export class Camera {
  constructor() {
    this.x = Config.WORLD.width / 2;
    this.y = Config.WORLD.height / 2;
    this.zoom = 1.16;
    this.targetZoom = 1.16;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.panTime = 0;
    this.initialized = false;
  }

  reset(x = Config.WORLD.width / 2, y = Config.WORLD.height / 2, zoom = 1.18) {
    this.x = x;
    this.y = y;
    this.zoom = zoom;
    this.targetZoom = zoom;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.initialized = true;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /**
   * Computes pixel-consistent view transform for the given physical canvas size.
   * Ensures the world never leaves empty letterbox bars when zoomed in, while
   * gracefully fitting smaller viewports without cropping critical HUD margins.
   */
  computeTransform(canvasW, canvasH) {
    const W = Config.WORLD.width;
    const H = Config.WORLD.height;
    // Cover-fit base scale at zoom=1 fits the entire world cleanly inside the canvas.
    const coverScale = Math.max(canvasW / W, canvasH / H);
    const containScale = Math.min(canvasW / W, canvasH / H);
    // Blend toward coverScale so desktop viewports feel lush & full-bleed while
    // narrow viewports still see a generous view around the player.
    const baseScale = containScale + (coverScale - containScale) * 0.65;
    const scale = Math.max(0.5, baseScale * this.zoom);

    const viewW = canvasW / scale;
    const viewH = canvasH / scale;

    let cx = this.x;
    let cy = this.y;

    if (viewW >= W) {
      cx = W / 2;
    } else {
      cx = Util.clamp(cx, viewW / 2, W - viewW / 2);
    }
    if (viewH >= H) {
      cy = H / 2;
    } else {
      cy = Util.clamp(cy, viewH / 2, H - viewH / 2);
    }

    const offX = canvasW / 2 - (cx + this.shakeX) * scale;
    const offY = canvasH / 2 - (cy + this.shakeY) * scale;

    return { scale, offX, offY, cx, cy, viewW, viewH };
  }

  update(dt, world, { reducedMotion = false } = {}) {
    this.panTime += dt;

    if (!world.active) {
      // Slow cinematic guild-hall pan while on the title/auth screen, keeping top windows visible.
      const W = Config.WORLD.width;
      const H = Config.WORLD.height;
      const tx = reducedMotion ? W * 0.5 : W * 0.5 + Math.sin(this.panTime * 0.16) * 85;
      const ty = reducedMotion ? H * 0.48 : H * 0.47 + Math.cos(this.panTime * 0.12) * 18;
      if (!this.initialized) {
        this.reset(tx, ty, 1.02);
      } else {
        const k = 1 - Math.exp(-3 * dt);
        this.x += (tx - this.x) * k;
        this.y += (ty - this.y) * k;
        this.targetZoom = 1.02;
        this.zoom += (this.targetZoom - this.zoom) * k;
      }
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      return;
    }

    let tx = world.me.x;
    let ty = world.me.y;

    if (world.mySeat) {
      const cfg = Config.TABLE_BY_ID[world.mySeat.tableId];
      tx = cfg.x * 0.65 + world.me.x * 0.35;
      ty = cfg.y * 0.65 + world.me.y * 0.35;
      this.targetZoom = 1.16;
    } else {
      // Gentle look-ahead along movement vector
      tx += (world.vx || 0) * 0.16;
      ty += (world.vy || 0) * 0.16;
      this.targetZoom = 1.04;
    }

    if (!this.initialized) {
      this.reset(tx, ty, this.targetZoom);
    } else {
      const followRate = reducedMotion ? 18 : 7.5;
      const k = 1 - Math.exp(-followRate * dt);
      const zk = 1 - Math.exp(-4.5 * dt);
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
