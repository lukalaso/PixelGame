import { Config } from '../shared/config.js';
import { Physics } from '../shared/physics.js';

function directionFromDelta(dx, dy, fallback) {
  if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/** Client-side model of the lobby. No drawing, no DOM. */
export class World {
  constructor() {
    this.clear();
  }

  clear() {
    this.active = false;
    this.playerId = null;
    this.me = { x: 0, y: 0, name: '', color: Config.COLORS[0], facing: 'down', walkPhase: 0 };
    this.remotes = new Map();
    this.tables = new Map(
      Config.TABLES.map((t) => [t.id, { seats: t.seats.map(() => null), inMatch: false, hostId: null, settings: null }])
    );
    this.mySeat = null; // {tableId, seat} | null
    this.moved = false;
  }

  start(playerId, spawn) {
    this.clear();
    this.active = true;
    this.playerId = playerId;
    this.me.x = spawn.x;
    this.me.y = spawn.y;
  }

  setSelf({ displayName, color }) {
    this.me.name = displayName;
    this.me.color = color;
  }

  setPosition(x, y) {
    this.me.x = x;
    this.me.y = y;
  }

  /** Snapshots are deltas (only changed players + removed ids) except the first one (full). */
  applySnapshot({ players, removed, full }) {
    const seen = new Set();
    for (const p of players) {
      if (p.id === this.playerId) continue;
      seen.add(p.id);
      const r = this.remotes.get(p.id);
      if (!r) {
        this.remotes.set(p.id, { ...p, tx: p.x, ty: p.y, facing: 'down', walkPhase: 0 });
      } else {
        const facing = directionFromDelta(p.x - r.tx, p.y - r.ty, r.facing);
        Object.assign(r, { name: p.name, color: p.color, seated: p.seated, tx: p.x, ty: p.y, facing });
        if (p.seated) {
          r.x = p.x;
          r.y = p.y;
          r.walkPhase = 0;
        }
      }
    }
    for (const id of removed) this.remotes.delete(id);
    if (full) {
      for (const id of this.remotes.keys()) {
        if (!seen.has(id)) this.remotes.delete(id);
      }
    }
  }

  applyTables(list) {
    this.mySeat = null;
    for (const t of list) {
      const st = this.tables.get(t.id);
      if (!st) continue;
      Object.assign(st, { seats: t.seats, inMatch: t.inMatch, hostId: t.hostId, settings: t.settings });
      const cfg = Config.TABLE_BY_ID[t.id];
      t.seats.forEach((pid, seatIdx) => {
        if (!pid) return;
        const faceTowardTable = cfg.seats[seatIdx].x < cfg.x ? 'right' : 'left';
        if (pid === this.playerId) {
          this.mySeat = { tableId: t.id, seat: seatIdx };
          this.me.facing = faceTowardTable;
        } else {
          const r = this.remotes.get(pid);
          if (r) r.facing = faceTowardTable;
        }
      });
    }
  }

  /** State of the table the local player is sitting at, or null. */
  mySeatState() {
    return this.mySeat ? this.tables.get(this.mySeat.tableId) : null;
  }

  update(dt, axis) {
    if (this.mySeat === null && (axis.x || axis.y)) {
      const step = Config.PLAYER.speed * dt;
      const prevX = this.me.x;
      const prevY = this.me.y;
      const next = Physics.moveWithCollision(prevX, prevY, axis.x * step, axis.y * step, Config.PLAYER.radius);
      this.me.facing = directionFromDelta(axis.x, axis.y, this.me.facing);
      if (next.x !== prevX || next.y !== prevY) {
        this.me.x = next.x;
        this.me.y = next.y;
        this.me.walkPhase += Math.hypot(next.x - prevX, next.y - prevY) * 0.14;
        this.moved = true;
      } else {
        this.me.walkPhase = 0;
      }
    } else {
      this.me.walkPhase = 0;
    }

    const k = 1 - Math.exp(-14 * dt); // frame-rate-independent smoothing
    for (const r of this.remotes.values()) {
      const dx = r.tx - r.x;
      const dy = r.ty - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.25) {
        r.x = r.tx;
        r.y = r.ty;
        r.walkPhase = 0;
      } else {
        r.x += dx * k;
        r.y += dy * k;
        if (!r.seated) r.walkPhase += dist * k * 0.14;
      }
    }
  }

  /** Seat the local player could take right now, nearest first. */
  nearestSeat() {
    let best = null;
    for (const t of Config.TABLES) {
      const st = this.tables.get(t.id);
      const occupied = st.seats.some((id) => id !== null);
      if (st.inMatch || (occupied && st.settings === null)) continue; // running, or host still setting up
      t.seats.forEach((pos, i) => {
        if (st.seats[i] !== null) return;
        const d = Math.hypot(this.me.x - pos.x, this.me.y - pos.y);
        if (d <= Config.INTERACT_RANGE && (!best || d < best.dist)) {
          best = { tableId: t.id, seat: i, dist: d };
        }
      });
    }
    return best;
  }
}
