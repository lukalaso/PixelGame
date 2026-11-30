(function (QB) {
  'use strict';

  const { Config } = QB;
  const { clamp } = QB.Util;

  /** Client-side model of the lobby. No drawing, no DOM. */
  class World {
    constructor() { this.clear(); }

    clear() {
      this.active = false;
      this.playerId = null;
      this.me = { x: 0, y: 0, name: '', color: Config.COLORS[0] };
      this.remotes = new Map();
      this.tables = new Map(Config.TABLES.map((t) => [t.id, { seats: t.seats.map(() => null), inMatch: false, hostId: null, settings: null }]));
      this.mySeat = null;   // {tableId, seat} | null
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
          this.remotes.set(p.id, { ...p, tx: p.x, ty: p.y });
        } else {
          Object.assign(r, { name: p.name, color: p.color, seated: p.seated, tx: p.x, ty: p.y });
          if (p.seated) { r.x = p.x; r.y = p.y; }
        }
      }
      for (const id of removed) this.remotes.delete(id);
      if (full) for (const id of this.remotes.keys()) if (!seen.has(id)) this.remotes.delete(id);
    }

    applyTables(list) {
      this.mySeat = null;
      for (const t of list) {
        const st = this.tables.get(t.id);
        if (!st) continue;
        Object.assign(st, { seats: t.seats, inMatch: t.inMatch, hostId: t.hostId, settings: t.settings });
        const seat = t.seats.indexOf(this.playerId);
        if (seat !== -1) this.mySeat = { tableId: t.id, seat };
      }
    }

    /** State of the table the local player is sitting at, or null. */
    mySeatState() {
      return this.mySeat ? this.tables.get(this.mySeat.tableId) : null;
    }

    update(dt, axis) {
      if (this.mySeat === null && (axis.x || axis.y)) {
        const step = Config.PLAYER.speed * dt;
        this._tryMove(axis.x * step, 0);
        this._tryMove(0, axis.y * step);
        this.moved = true;
      }
      const k = Math.min(1, dt * 12); // smooth remote players between snapshots
      for (const r of this.remotes.values()) {
        r.x += (r.tx - r.x) * k;
        r.y += (r.ty - r.y) * k;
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
          if (d <= Config.INTERACT_RANGE && (!best || d < best.dist)) best = { tableId: t.id, seat: i, dist: d };
        });
      }
      return best;
    }

    _tryMove(dx, dy) {
      const r = Config.PLAYER.radius;
      const nx = clamp(this.me.x + dx, r, Config.WORLD.width - r);
      const ny = clamp(this.me.y + dy, r, Config.WORLD.height - r);
      if (!this._blocked(nx, ny)) { this.me.x = nx; this.me.y = ny; }
    }

    _blocked(x, y) {
      const r = Config.PLAYER.radius;
      return Config.TABLES.some((t) => Math.abs(x - t.x) < t.w / 2 + r && Math.abs(y - t.y) < t.h / 2 + r);
    }
  }

  QB.World = World;
})(window.QB = window.QB || {});
