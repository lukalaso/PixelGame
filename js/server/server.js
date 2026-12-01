import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';
import { Physics } from '../shared/physics.js';
import { Topics, poolFor } from '../shared/questions.js';
import { Match } from './match.js';
import { AccountStore } from './accounts.js';
import { BotController } from './bots.js';

/**
 * Authoritative game server. It only talks through messages:
 *   handle(clientId, {type, data})  <- client
 *   client.send({type, data})       -> client
 *
 * Table lifecycle: empty -> first sitter becomes host and "sets up" the game
 * (topics + question count) -> others may join -> full table starts the match
 * -> match ends -> table resets to empty.
 */
export class GameServer {
  constructor(storage, { startLoop = true } = {}) {
    this.accounts = new AccountStore(storage);
    this.clients = new Map();      // clientId -> {id, send, playerId}
    this.byUsername = new Map();   // username -> playerId (one session per account)
    this.players = new Map();      // playerId -> player
    this.matches = new Map();
    this.tables = Config.TABLES.map((t) => ({
      id: t.id,
      type: t.type,
      seats: t.seats.map(() => null),
      matchId: null,
      hostId: null,
      settings: null,
    }));
    this.tablesById = new Map(this.tables.map((t) => [t.id, t]));
    this.tablesDirty = true;
    this.removedIds = [];          // players that left since the last snapshot delta
    this.tickCount = 0;
    this.botSeq = 0;
    this.lastTick = Date.now();
    this.bots = new BotController(this, Config.BOT_COUNT);
    this.timer = startLoop ? setInterval(() => this.tick(), 1000 / Config.NET.tickHz) : null;
  }

  destroy() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // ---- transport API -------------------------------------------------

  connect(clientId, send) {
    this.clients.set(clientId, { id: clientId, send, playerId: null });
    send({ type: 'tables', data: this._tablesPayload() });
    send({ type: 'snapshot', data: { full: true, removed: [], players: this._playerList(true) } });
  }

  disconnect(clientId) {
    const client = this.clients.get(clientId);
    if (!client) return;
    const player = client.playerId && this.players.get(client.playerId);
    if (player) this._removePlayer(player);
    this.clients.delete(clientId);
  }

  handle(clientId, msg) {
    const client = this.clients.get(clientId);
    if (!client || !msg || typeof msg.type !== 'string') return;
    const data = msg.data || {};
    const player = client.playerId ? this.players.get(client.playerId) : null;

    if (!player) {
      if (msg.type === 'register' || msg.type === 'login') this._onAuth(client, msg.type, data);
      else if (msg.type === 'quickLogin') this._onQuickLogin(client, data);
      return;
    }

    switch (msg.type) {
      case 'move': return this._onMove(player, data);
      case 'sit': {
        const error = this.seatPlayer(player, data.tableId, data.seat);
        if (error) this._error(player, error);
        return;
      }
      case 'sitLounge': {
        const error = this.seatLounge(player, data.loungeId);
        if (error) this._error(player, error);
        return;
      }
      case 'leaveLounge': return this.leaveLounge(player);
      case 'useDoor': return this._onUseDoor(player, data);
      case 'configureTable': return this._onConfigure(player, data);
      case 'leaveSeat': return this._leaveSeat(player);
      case 'answer': {
        const match = this.matches.get(player.matchId);
        if (match) match.submitAnswer(player.id, data.choice);
        return;
      }
      case 'updateProfile': return this._onUpdateProfile(player, data);
      case 'logout': return this._onLogout(client, player);
      default: return undefined;
    }
  }

  // ---- bots ----------------------------------------------------------

  _findSafeSpot(x1, x2, y1, y2) {
    for (let i = 0; i < 24; i++) {
      const pt = Physics.clampToWorld(Util.randInt(x1, x2), Util.randInt(y1, y2), Config.PLAYER.radius);
      if (!Physics.collidesWithTables(pt.x, pt.y, Config.PLAYER.radius)) return pt;
    }
    return { x: 760, y: 316 };
  }

  addBot(name, color, avatar = Config.AVATARS[0]) {
    const pos = this._findSafeSpot(610, 890, 90, 410);
    const player = {
      id: 'bot:' + ++this.botSeq,
      username: null,
      clientId: null,
      displayName: name,
      color,
      avatar,
      x: pos.x,
      y: pos.y,
      tableId: null,
      seat: null,
      loungeId: null,
      matchId: null,
      isBot: true,
      lastMoveAt: 0,
      dirty: true,
    };
    this.players.set(player.id, player);
    return player;
  }

  // ---- auth / profile -----------------------------------------------

  _onAuth(client, type, data) {
    const res = type === 'register' ? this.accounts.register(data) : this.accounts.login(data);
    if (!res.ok) return client.send({ type: 'authError', data: { message: res.error } });
    this._loginPlayer(client, res.profile);
  }

  _onQuickLogin(client, data) {
    const res = this.accounts.quickLogin(data);
    if (!res.ok) return client.send({ type: 'authError', data: { message: res.error } });
    this._loginPlayer(client, res.profile);
  }

  _loginPlayer(client, profile) {
    if (this.byUsername.has(profile.username)) {
      return client.send({ type: 'authError', data: { message: 'This account is already logged in.' } });
    }

    const spawn = this._findSafeSpot(720, 830, 265, 355);
    const player = {
      id: 'u:' + profile.username,
      username: profile.username,
      clientId: client.id,
      displayName: profile.displayName,
      color: profile.color,
      avatar: profile.avatar,
      x: spawn.x,
      y: spawn.y,
      tableId: null,
      seat: null,
      loungeId: null,
      matchId: null,
      isBot: false,
      lastMoveAt: Date.now(),
      dirty: true,
    };
    this.players.set(player.id, player);
    this.byUsername.set(profile.username, player.id);
    client.playerId = player.id;

    client.send({ type: 'authOk', data: { profile, playerId: player.id, spawn } });
    client.send({ type: 'tables', data: this._tablesPayload() });
    client.send({ type: 'snapshot', data: { full: true, removed: [], players: this._playerList(true) } });
  }

  _onLogout(client, player) {
    this._removePlayer(player);
    client.playerId = null;
    client.send({ type: 'loggedOut', data: {} });
  }

  _onUpdateProfile(player, data) {
    const res = this.accounts.updateProfile(player.username, data);
    if (!res.ok) return this._error(player, res.error);
    player.displayName = res.profile.displayName;
    player.color = res.profile.color;
    player.avatar = res.profile.avatar;
    player.dirty = true;
    this._send(player, { type: 'profileUpdated', data: { profile: res.profile } });
  }

  _removePlayer(player) {
    this._leaveSeat(player); // may end a running match
    player.loungeId = null;
    this.players.delete(player.id);
    this.removedIds.push(player.id);
    if (player.username) this.byUsername.delete(player.username);
  }

  // ---- movement ------------------------------------------------------

  /** Movement is client-driven but speed- and collision-checked authoritatively. */
  _onMove(player, { x, y }) {
    if (player.tableId !== null || player.loungeId !== null || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const now = Date.now();
    const dt = Math.min((now - player.lastMoveAt) / 1000, 1);
    player.lastMoveAt = now;

    const r = Config.PLAYER.radius;
    const clamped = Physics.clampToWorld(x, y, r);
    const maxDist = Config.PLAYER.speed * (dt + 0.1) * 1.25;
    const dx = clamped.x - player.x;
    const dy = clamped.y - player.y;
    const d = Math.hypot(dx, dy);

    let stepX = dx;
    let stepY = dy;
    let corrected = clamped.x !== x || clamped.y !== y;
    if (d > maxDist) {
      stepX = (dx / d) * maxDist;
      stepY = (dy / d) * maxDist;
      corrected = true;
    }

    const resolved = Physics.moveWithCollision(player.x, player.y, stepX, stepY, r);
    if (Math.hypot(resolved.x - (player.x + stepX), resolved.y - (player.y + stepY)) > 0.5) {
      corrected = true;
    }

    if (resolved.x !== player.x || resolved.y !== player.y) {
      player.x = resolved.x;
      player.y = resolved.y;
      player.dirty = true;
    }
    if (corrected) this._send(player, { type: 'position', data: { x: player.x, y: player.y } });
  }

  _setPosition(player, x, y) {
    player.x = x;
    player.y = y;
    player.dirty = true;
    this._send(player, { type: 'position', data: { x, y } });
  }

  _onUseDoor(player, { to }) {
    if (player.tableId !== null || player.loungeId !== null) return;
    const hall = Config.WORLD.hallWidth || 960;
    const D = Config.DOOR;
    const goingOut = to === 'outside';
    const goingIn = to === 'inside';
    if (!goingOut && !goingIn) return;
    if (goingOut && player.x >= hall) return;
    if (goingIn && player.x < hall) return;

    const srcX = goingOut ? D.inX : D.outX;
    const srcY = goingOut ? D.inY : D.outY;
    if (Util.dist(player.x, player.y, srcX, srcY) > D.range * 1.8) {
      return this._error(player, 'Move closer to the door.');
    }

    player.x = goingOut ? D.outX : D.inX;
    player.y = goingOut ? D.outY : D.inY;
    player.lastMoveAt = Date.now();
    player.dirty = true;
    this._send(player, { type: 'position', data: { x: player.x, y: player.y } });
    this._broadcast({ type: 'doorUsed', data: { playerId: player.id, to: goingOut ? 'outside' : 'inside' } });
  }

  // ---- lounge seating (sofa & benches) -------------------------------

  seatLounge(player, loungeId) {
    const seat = Config.LOUNGE_SEAT_BY_ID[loungeId];
    if (!seat || player.tableId !== null || player.loungeId !== null) return 'You cannot sit there.';
    for (const other of this.players.values()) {
      if (other.loungeId === loungeId) return 'That spot is taken.';
    }
    if (Util.dist(player.x, player.y, seat.standX, seat.standY) > Config.INTERACT_RANGE * 1.8 &&
        Util.dist(player.x, player.y, seat.x, seat.y) > Config.INTERACT_RANGE * 1.8) {
      return 'Move closer to sit.';
    }
    player.loungeId = loungeId;
    this._setPosition(player, seat.x, seat.y);
    this._send(player, { type: 'lounge', data: { loungeId } });
    return null;
  }

  leaveLounge(player) {
    if (!player.loungeId) return;
    const seat = Config.LOUNGE_SEAT_BY_ID[player.loungeId];
    player.loungeId = null;
    player.lastMoveAt = Date.now();
    this._send(player, { type: 'lounge', data: { loungeId: null } });
    if (seat) {
      const stand = Physics.clampToWorld(seat.standX, seat.standY, Config.PLAYER.radius);
      if (!Physics.collidesWithTables(stand.x, stand.y, Config.PLAYER.radius)) {
        this._setPosition(player, stand.x, stand.y);
        return;
      }
    }
    player.dirty = true;
  }

  // ---- tables --------------------------------------------------------

  /** Returns null on success or a message explaining why the player cannot sit. */
  seatPlayer(player, tableId, seat) {
    if (player.loungeId !== null) this.leaveLounge(player);
    const table = this.tablesById.get(tableId);
    if (!table || player.tableId !== null) return 'You cannot sit there.';
    if (table.matchId) return 'That game is already running.';
    if (!Number.isInteger(seat) || seat < 0 || seat >= table.seats.length) return 'You cannot sit there.';
    if (table.seats[seat] !== null) return 'That seat is taken.';
    const empty = table.seats.every((id) => id === null);
    if (!empty && table.settings === null) return 'The host is still setting up the game.';
    const pos = Config.TABLE_BY_ID[tableId].seats[seat];
    if (Util.dist(player.x, player.y, pos.x, pos.y) > Config.INTERACT_RANGE * 1.5) return 'Move closer to the seat.';

    table.seats[seat] = player.id;
    player.tableId = tableId;
    player.seat = seat;
    if (empty) {
      table.hostId = player.id;
      table.settings = null;
    }
    this._setPosition(player, pos.x, pos.y);
    this.tablesDirty = true;
    if (table.settings !== null && table.seats.every(Boolean)) this._startMatch(table);
    return null;
  }

  _onConfigure(player, { topics, rounds }) {
    const table = player.tableId !== null ? this.tablesById.get(player.tableId) : null;
    if (!table || table.matchId || table.hostId !== player.id) {
      return this._error(player, 'Only the host can change the game.');
    }
    const settings = this._validateSettings(topics, rounds);
    if (!settings) return this._error(player, 'Pick at least one topic.');
    table.settings = settings;
    this.tablesDirty = true;
  }

  _validateSettings(topics, rounds) {
    const known = Object.keys(Topics);
    const picked = [...new Set(Array.isArray(topics) ? topics : [])].filter((t) => known.includes(t));
    if (!picked.length) return null;
    const pool = poolFor(picked).length;
    const wanted = Config.MATCH.roundOptions.includes(rounds) ? rounds : Config.MATCH.defaultRounds;
    return { topics: picked, rounds: Math.min(wanted, pool) };
  }

  _leaveSeat(player) {
    if (player.tableId === null) return;
    const table = this.tablesById.get(player.tableId);
    if (table.matchId) {
      const match = this.matches.get(table.matchId);
      if (match) match.leave(player.id); // onEnd unseats everyone
      return;
    }
    table.seats[player.seat] = null;
    this._unseat(player);
    this._afterSeatChange(table, player);
    this.tablesDirty = true;
  }

  /** Hand the host role on, or reset the table (and send bots home) when no human is left. */
  _afterSeatChange(table, leaver) {
    const humans = table.seats.filter((id) => id && !this.players.get(id)?.isBot);
    if (humans.length === 0) {
      table.seats.forEach((id, i) => {
        const p = id && this.players.get(id);
        if (p) {
          table.seats[i] = null;
          this._unseat(p);
        }
      });
      table.hostId = null;
      table.settings = null;
    } else if (table.hostId === leaver.id) {
      table.hostId = humans[0];
    }
  }

  /** Put a player back on their feet, just outside their seat, collision-free. */
  _unseat(player) {
    const cfg = Config.TABLE_BY_ID[player.tableId];
    const seat = cfg.seats[player.seat];
    const dx = seat.x - cfg.x;
    const dy = seat.y - cfg.y;
    const len = Math.hypot(dx, dy) || 1;
    player.tableId = null;
    player.seat = null;
    player.lastMoveAt = Date.now();
    const stand = Physics.clampToWorld(seat.x + (dx / len) * 36, seat.y + (dy / len) * 36, Config.PLAYER.radius);
    if (!Physics.collidesWithTables(stand.x, stand.y, Config.PLAYER.radius)) {
      this._setPosition(player, stand.x, stand.y);
      return;
    }
    const fallback = Physics.clampToWorld(seat.x, seat.y, Config.PLAYER.radius);
    this._setPosition(player, fallback.x, fallback.y);
  }

  // ---- matches -------------------------------------------------------

  _startMatch(table) {
    const players = table.seats.map((id) => this.players.get(id));
    const id = Util.uid('m');
    table.matchId = id;
    players.forEach((p) => { p.matchId = id; });
    const match = new Match({
      id,
      table,
      players,
      settings: table.settings,
      emit: (msg) => players.forEach((p) => this._send(p, msg)),
      onQuestion: (m, q, now) => this.bots.onQuestion(m, q, now),
      onEnd: (m, results) => this._onMatchEnd(m, results),
    });
    this.matches.set(id, match);
    this.tablesDirty = true;
  }

  _onMatchEnd(match, results) {
    for (const r of results) {
      const p = this.players.get(r.playerId);
      if (!p || p.isBot) continue;
      const profile = this.accounts.recordResult(p.username, r);
      if (profile) this._send(p, { type: 'profileUpdated', data: { profile } });
    }
    const table = this.tablesById.get(match.table.id);
    table.matchId = null;
    table.hostId = null;
    table.settings = null;
    for (const p of match.players) {
      p.matchId = null;
      if (this.players.has(p.id) && p.tableId !== null) {
        table.seats[p.seat] = null;
        this._unseat(p);
      }
    }
    this.matches.delete(match.id);
    this.tablesDirty = true;
  }

  // ---- loop & broadcast ---------------------------------------------

  tick(now = Date.now()) {
    const dt = Math.min((now - this.lastTick) / 1000, 0.25);
    this.lastTick = now;
    this.tickCount++;

    this.bots.update(dt, now);
    for (const match of this.matches.values()) match.update(now);

    if (this.tablesDirty) {
      this.tablesDirty = false;
      this._broadcast({ type: 'tables', data: this._tablesPayload() });
    }
    if (this.tickCount % Config.NET.snapshotEvery === 0) {
      const players = this._playerList(false);
      const removed = this.removedIds;
      if (players.length || removed.length) {
        this.removedIds = [];
        this._broadcast({ type: 'snapshot', data: { full: false, removed, players } });
      }
    }
  }

  _tablesPayload() {
    return this.tables.map((t) => ({
      id: t.id,
      seats: t.seats.slice(),
      inMatch: t.matchId !== null,
      hostId: t.hostId,
      settings: t.settings,
    }));
  }

  /** Players to describe in a snapshot. Deltas only include players that changed. */
  _playerList(full) {
    const list = [];
    for (const p of this.players.values()) {
      if (!full && !p.dirty) continue;
      if (!full) p.dirty = false;
      list.push({
        id: p.id,
        name: p.displayName,
        color: p.color,
        avatar: p.avatar || Config.AVATARS[0],
        x: Math.round(p.x),
        y: Math.round(p.y),
        seated: p.tableId !== null || p.loungeId !== null,
        loungeId: p.loungeId || null,
      });
    }
    return list;
  }

  _broadcast(msg) {
    for (const client of this.clients.values()) {
      client.send(msg);
    }
  }

  _send(player, msg) {
    if (player.isBot) return;
    const client = this.clients.get(player.clientId);
    if (client) client.send(msg);
  }

  _error(player, message) {
    this._send(player, { type: 'error', data: { message } });
  }
}
