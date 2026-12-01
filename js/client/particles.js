/**
 * Zero-GC fixed-capacity ring-buffer particle pool.
 * Handles indoor footstep dust, outdoor grass clippings, sit/ready sparkles, and breeze petals.
 */
export class ParticlePool {
  constructor(capacity = 180) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.gravity = new Float32Array(capacity);
    this.color = new Array(capacity).fill('#f5e8c8');
    this.cursor = 0;
    this.count = 0;
  }

  clear() {
    this.active.fill(0);
    this.count = 0;
  }

  spawn({ x, y, vx = 0, vy = 0, life = 0.45, size = 2, gravity = 0, color = '#f5e8c8' }) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (!this.active[i]) this.count++;
    this.active[i] = 1;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
    this.gravity[i] = gravity;
    this.color[i] = color;
  }

  emitDust(x, y, dirX = 0, dirY = 0) {
    for (let k = 0; k < 3; k++) {
      const jitterX = (Math.random() - 0.5) * 10 - dirX * 8;
      const jitterY = (Math.random() - 0.5) * 6 - dirY * 5;
      this.spawn({
        x: x + (Math.random() - 0.5) * 5,
        y: y + 8 + (Math.random() - 0.5) * 2,
        vx: jitterX,
        vy: jitterY - 6 - Math.random() * 5,
        life: 0.24 + Math.random() * 0.12,
        size: k === 0 ? 2 : 1.5,
        gravity: 12,
        color: k === 0 ? '#e8d4ad' : '#d5bc8f',
      });
    }
  }

  emitGrass(x, y, dirX = 0, dirY = 0) {
    for (let k = 0; k < 4; k++) {
      const jitterX = (Math.random() - 0.5) * 16 - dirX * 10;
      const jitterY = (Math.random() - 0.5) * 8 - dirY * 6;
      this.spawn({
        x: x + (Math.random() - 0.5) * 6,
        y: y + 8 + (Math.random() - 0.5) * 2,
        vx: jitterX,
        vy: jitterY - 12 - Math.random() * 8,
        life: 0.28 + Math.random() * 0.14,
        size: k % 2 === 0 ? 2 : 1.5,
        gravity: 44,
        color: k === 0 ? '#97e36b' : k === 1 ? '#5d9b47' : '#f5e8c8',
      });
    }
  }

  emitSparkle(x, y, color = '#f2c14e', amount = 10) {
    for (let k = 0; k < amount; k++) {
      const a = (Math.PI * 2 * k) / amount + (Math.random() - 0.5) * 0.4;
      const spd = 22 + Math.random() * 30;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 14,
        life: 0.35 + Math.random() * 0.25,
        size: k % 2 === 0 ? 3 : 2,
        gravity: 34,
        color: k % 3 === 0 ? '#fff7e2' : color,
      });
    }
  }

  update(dt) {
    let alive = 0;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.active[i]) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.active[i] = 0;
        continue;
      }
      alive++;
      this.vy[i] += this.gravity[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      const drag = Math.exp(-3.2 * dt);
      this.vx[i] *= drag;
    }
    this.count = alive;
  }

  draw(ctx) {
    for (let i = 0; i < this.capacity; i++) {
      if (!this.active[i]) continue;
      const ratio = Math.max(0, this.life[i] / this.maxLife[i]);
      ctx.globalAlpha = Math.min(1, ratio * 1.25);
      ctx.fillStyle = this.color[i];
      const s = this.size[i] * (0.4 + 0.6 * ratio) > 2.2 ? 4 : 2;
      const px = Math.round((this.x[i] - s / 2) / 2) * 2;
      const py = Math.round((this.y[i] - s / 2) / 2) * 2;
      ctx.fillRect(px, py, s, s);
    }
    ctx.globalAlpha = 1;
  }
}
