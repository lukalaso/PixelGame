import { Config } from '../shared/config.js';
import { Physics } from '../shared/physics.js';

function directionFromDelta(dx, dy, fallback) {
  if (Math.hypot(dx, dy) < 0.8) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/** Client-side model of the lobby & courtyard park. No drawing, no DOM. */
export class World {
  constructor() {
    this.onStep = null;
    this.clear();
  }

  clear() {
    this.active = false;
    this.playerId = null;
    this.me = {
      x: 0,
      y: 0,
      name: '',
      color: Config.COLORS[0],
      avatar: Config.AVATARS[0],
      facing: 'down',
      walkPhase: 0,
      seated: false,
      loungeId: null,
      walking: false,
    };
    this.vx = 0;
    this.vy = 0;
    this._stepDist = 0;
    this.remotes = new Map();
    this.tables = new Map(
      Config.TABLES.map((t) => [t.id, { seats: t.seats.map(() => null), inMatch: false, hostId: null, settings: null }]),
    );
    this.mySeat = null;   // {tableId, seat} | null
    this.myLounge = null; // string loungeId | null
    this.moved = false;
  }

  start(playerId, spawn) {
    const existingRemotes = this.remotes;
    const existingTables = this.tables;
    this.clear();
    this.remotes = existingRemotes;
    this.tables = existingTables;
    this.active = true;
    this.playerId = playerId;
    this.me.x = spawn.x;
    this.me.y = spawn.y;
  }

  setSelf({ displayName, color, avatar }) {
    this.me.name = displayName;
    this.me.color = color;
    if (avatar) this.me.avatar = avatar;
  }

  setPosition(x, y) {
    this.me.x = x;
    this.me.y = y;
  }

  applyLounge(loungeId) {
    this.myLounge = loungeId || null;
    this.me.loungeId = this.myLounge;
    const seat = this.myLounge ? Config.LOUNGE_SEAT_BY_ID[this.myLounge] : null;
    if (seat) {
      this.me.x = seat.x;
      this.me.y = seat.y;
      this.me.facing = seat.facing;
      this.me.seated = true;
      this.me.walking = false;
      this.me.walkPhase = 0;
    } else if (!this.mySeat) {
      this.me.seated = false;
    }
  }

  /** Snapshots are deltas (only changed players + removed ids) except the first one (full). */
  applySnapshot({ players, removed, full }) {
    const seen = new Set();
    for (const p of players) {
      if (p.id === this.playerId) continue;
      seen.add(p.id);
      const loungeSeat = p.loungeId ? Config.LOUNGE_SEAT_BY_ID[p.loungeId] : null;
      const r = this.remotes.get(p.id);
      if (!r) {
        this.remotes.set(p.id, {
          ...p,
          avatar: p.avatar || Config.AVATARS[0],
          tx: p.x,
          ty: p.y,
          facing: loungeSeat ? loungeSeat.facing : 'down',
          seatFacing: null,
          walkPhase: 0,
          walking: false,
          moveHold: 0,
        });
      } else {
        const jumped = Math.hypot(p.x - r.tx, p.y - r.ty) > 48;
        const moved = Math.hypot(p.x - r.tx, p.y - r.ty) > 0.6;
        const facing = loungeSeat
          ? loungeSeat.facing
          : p.seated && r.seatFacing
            ? r.seatFacing
            : moved
              ? directionFromDelta(p.x - r.tx, p.y - r.ty, r.facing)
              : r.facing;
        Object.assign(r, {
          name: p.name,
          color: p.color,
          avatar: p.avatar || r.avatar || Config.AVATARS[0],
          seated: p.seated,
          loungeId: p.loungeId || null,
          tx: p.x,
          ty: p.y,
          facing,
        });
        if (p.seated || jumped) {
          r.x = p.x;
          r.y = p.y;
          r.walkPhase = 0;
          r.walking = false;
          r.moveHold = 0;
        } else if (moved) {
          r.moveHold = 0.16;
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
    this.me.seated = !!this.myLounge;
    for (const r of this.remotes.values()) r.seatFacing = null;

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
          this.myLounge = null;
          this.me.loungeId = null;
          this.me.facing = faceTowardTable;
          this.me.seated = true;
          this.me.walking = false;
          this.me.walkPhase = 0;
        } else {
          const r = this.remotes.get(pid);
          if (r) {
            r.seatFacing = faceTowardTable;
            r.facing = faceTowardTable;
            r.seated = true;
            r.walking = false;
            r.walkPhase = 0;
            r.moveHold = 0;
          }
        }
      });
    }
  }

  /** State of the table the local player is sitting at, or null. */
  mySeatState() {
    return this.mySeat ? this.tables.get(this.mySeat.tableId) : null;
  }

  update(dt, axis, lockPlayer = false) {
    if (!lockPlayer && this.active && this.mySeat === null && this.myLounge === null && (axis.x || axis.y)) {
      const step = Config.PLAYER.speed * dt;
      const prevX = this.me.x;
      const prevY = this.me.y;
      const next = Physics.moveWithCollision(prevX, prevY, axis.x * step, axis.y * step, Config.PLAYER.radius);
      this.me.facing = directionFromDelta(axis.x, axis.y, this.me.facing);
      const dx = next.x - prevX;
      const dy = next.y - prevY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        this.me.x = next.x;
        this.me.y = next.y;
        this.vx = dx / Math.max(dt, 0.001);
        this.vy = dy / Math.max(dt, 0.001);
        this.me.walking = true;
        this.me.walkPhase += dist;
        this._stepDist += dist;
        if (this._stepDist >= 44) {
          this._stepDist -= 44;
          if (this.onStep) this.onStep(next.x, next.y, axis.x, axis.y);
        }
        this.moved = true;
      } else {
        this.vx = 0;
        this.vy = 0;
        this.me.walking = false;
        this.me.walkPhase = 0;
      }
    } else if (!lockPlayer) {
      this.vx = 0;
      this.vy = 0;
      this.me.walking = false;
      this.me.walkPhase = 0;
      this._stepDist = 0;
    }

    const k = 1 - Math.exp(-12 * dt);
    for (const r of this.remotes.values()) {
      if (r.seated && r.seatFacing) r.facing = r.seatFacing;
      if (r.moveHold > 0) r.moveHold = Math.max(0, r.moveHold - dt);
      const dx = r.tx - r.x;
      const dy = r.ty - r.y;
      const dist = Math.hypot(dx, dy);
      if (r.seated) {
        r.x = r.tx;
        r.y = r.ty;
        r.walking = false;
        r.walkPhase = 0;
      } else if (dist < 0.25 && r.moveHold <= 0) {
        r.x = r.tx;
        r.y = r.ty;
        r.walking = false;
        r.walkPhase = 0;
      } else {
        const moveX = dx * k;
        const moveY = dy * k;
        const moveDist = Math.hypot(moveX, moveY);
        r.x += moveX;
        r.y += moveY;
        r.walking = true;
        r.walkPhase += Math.max(moveDist, r.moveHold > 0 ? Config.PLAYER.speed * 0.55 * dt : 0);
      }
    }
  }

  /** Seat the local player could take right now, nearest first. */
  nearestSeat() {
    let best = null;
    for (const t of Config.TABLES) {
      const st = this.tables.get(t.id);
      const occupied = st.seats.some((id) => id !== null);
      if (st.inMatch || (occupied && st.settings === null)) continue;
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

  /** Unoccupied sofa or bench spot within reach. */
  nearestLoungeSeat() {
    let best = null;
    for (const seat of Config.LOUNGE_SEATS) {
      let taken = this.myLounge === seat.id;
      if (!taken) {
        for (const r of this.remotes.values()) {
          if (r.loungeId === seat.id) {
            taken = true;
            break;
          }
        }
      }
      if (taken) continue;
      const d = Math.hypot(this.me.x - seat.standX, this.me.y - seat.standY);
      const dDirect = Math.hypot(this.me.x - seat.x, this.me.y - seat.y);
      const minD = Math.min(d, dDirect);
      if (minD <= Config.INTERACT_RANGE && (!best || minD < best.dist)) {
        best = { kind: 'lounge', loungeId: seat.id, label: seat.label, dist: minD };
      }
    }
    return best;
  }

  /** Door trigger when standing near the Hall/Park threshold. */
  nearestDoor() {
    const D = Config.DOOR;
    if (!D) return null;
    const hall = Config.WORLD.hallWidth || 960;
    const isInside = this.me.x < hall;
    const tx = isInside ? D.inX : D.outX;
    const ty = isInside ? D.inY : D.outY;
    const d = Math.hypot(this.me.x - tx, this.me.y - ty);
    if (d <= D.range) {
      return { kind: 'door', to: isInside ? 'outside' : 'inside', dist: d };
    }
    return null;
  }

  /** Nearest interactable table chair, sittable sofa/bench, or courtyard door. */
  nearestInteractable() {
    const candidates = [];
    const tableSeat = this.nearestSeat();
    if (tableSeat) candidates.push({ kind: 'seat', ...tableSeat });
    const loungeSeat = this.nearestLoungeSeat();
    if (loungeSeat) candidates.push(loungeSeat);
    const door = this.nearestDoor();
    if (door) candidates.push(door);

    if (!candidates.length) return null;
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0];
  }
}
