import { Physics } from '../shared/physics.js';

/**
 * Zero-GC fixed ring buffer for persistent grass footstep trails in the park.
 * When any player or bot walks on meadow grass, alternating bent-grass footprints
 * and sprig indentations linger behind them and smoothly spring back over ~4.5s.
 */
export class GrassTrails {
  constructor(capacity = 260) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.side = new Int8Array(capacity);
    this.horiz = new Uint8Array(capacity);
    this.cursor = 0;
    this.lastPos = new Map();
    this.stepToggle = new Map();
  }

  clear() {
    this.active.fill(0);
    this.lastPos.clear();
    this.stepToggle.clear();
  }

  recordActor(id, x, y, walking) {
    if (!walking || !Physics.isOnGrass(x, y)) {
      if (!walking) this.lastPos.delete(id);
      return;
    }
    const prev = this.lastPos.get(id);
    if (!prev) {
      this.lastPos.set(id, { x, y });
      return;
    }
    const dx = x - prev.x;
    const dy = y - prev.y;
    if (Math.hypot(dx, dy) < 9.5) return;

    this.lastPos.set(id, { x, y });
    const toggle = !this.stepToggle.get(id);
    this.stepToggle.set(id, toggle);

    const horiz = Math.abs(dx) >= Math.abs(dy);
    const side = toggle ? -1 : 1;
    const px = horiz ? x : x + side * 3;
    const py = horiz ? y + 7 + side * 2 : y + 7;

    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.active[i] = 1;
    this.x[i] = px;
    this.y[i] = py;
    this.life[i] = 5.6;
    this.maxLife[i] = 5.6;
    this.side[i] = side;
    this.horiz[i] = horiz ? 1 : 0;
  }

  update(dt) {
    for (let i = 0; i < this.capacity; i++) {
      if (!this.active[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) this.active[i] = 0;
    }
  }

  draw(ctx) {
    for (let i = 0; i < this.capacity; i++) {
      if (!this.active[i]) continue;
      const ratio = Math.max(0, this.life[i] / this.maxLife[i]);
      const alpha = Math.min(0.72, ratio * 1.15);
      const tx = Math.round(this.x[i]);
      const ty = Math.round(this.y[i]);

      ctx.globalAlpha = alpha;
      // Soft splayed bent-grass tuft & light sunlit blade tips
      ctx.fillStyle = '#477c2d';
      ctx.fillRect(tx - 1, ty, 3, 1);
      ctx.fillStyle = '#8fd462';
      if (this.horiz[i]) {
        ctx.fillRect(tx - 2, ty - 1, 2, 1);
        ctx.fillRect(tx + 2, ty - 1, 1, 1);
      } else {
        const s = this.side[i] > 0 ? 1 : -1;
        ctx.fillRect(tx + s * 2, ty - 1, 1, 2);
        ctx.fillRect(tx - s * 2, ty, 2, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
