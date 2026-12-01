import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';
import { Physics } from '../shared/physics.js';

const { randInt } = Util;
const BOT_ROSTER = [
  { name: 'Pixel', avatar: 'boy' },
  { name: 'Nova', avatar: 'girl' },
  { name: 'Byte', avatar: 'boy' },
  { name: 'Kiwi', avatar: 'girl' },
  { name: 'Mochi', avatar: 'girl' },
  { name: 'Echo', avatar: 'boy' },
  { name: 'Sprout', avatar: 'boy' },
  { name: 'Clover', avatar: 'girl' },
];
const WANDER_ZONES = [
  { x1: 600, x2: 885, y1: 92, y2: 390 },
  { x1: 270, x2: 345, y1: 92, y2: 530 },
  { x1: 560, x2: 650, y1: 95, y2: 525 },
  { x1: 1040, x2: 1330, y1: 275, y2: 470 },
  { x1: 1580, x2: 1790, y1: 245, y2: 440 },
  { x1: 1270, x2: 1590, y1: 155, y2: 235 },
];

function pickWanderPoint(sameSideX = null) {
  const hall = Config.WORLD.hallWidth || 960;
  for (let i = 0; i < 12; i++) {
    const z = WANDER_ZONES[randInt(0, WANDER_ZONES.length - 1)];
    if (sameSideX !== null && ((sameSideX < hall) !== (z.x1 < hall))) continue;
    const pt = { x: randInt(z.x1, z.x2), y: randInt(z.y1, z.y2) };
    if (!Physics.collidesWithTables(pt.x, pt.y, Config.PLAYER.radius)) return pt;
  }
  return sameSideX !== null && sameSideX >= hall
    ? { x: 1140, y: 316 }
    : { x: 760, y: 316 };
}

/**
 * Server-side bots: they wander both the Guild Hall and the sunlit Courtyard Park,
 * use the east door cleanly between indoor & outdoor zones, avoid getting stuck via
 * progress tracking + consistent detour steering, join waiting tables, and answer via timers.
 */
export class BotController {
  constructor(server, count) {
    this.server = server;
    this.bots = [];
    this.byId = new Map();
    this.pendingAnswers = [];

    const now = Date.now();
    for (let i = 0; i < count; i++) {
      const spec = BOT_ROSTER[i % BOT_ROSTER.length];
      const player = server.addBot(
        spec.name,
        Config.COLORS[(i + 3) % Config.COLORS.length],
        spec.avatar,
      );
      const bot = {
        player,
        target: null,
        via: null,
        doorCrossing: null,
        claim: null,
        idleUntil: now + randInt(500, 2600),
        wasSeated: false,
        detourSign: 0,
        checkAt: now + 700,
        checkX: player.x,
        checkY: player.y,
        stallCount: 0,
        accuracy: 0.45 + Math.random() * 0.4,
      };
      this.bots.push(bot);
      this.byId.set(player.id, bot);
    }
  }

  update(dt, now) {
    this._processAnswers(now);
    for (const bot of this.bots) this._updateBot(bot, dt, now);
  }

  onQuestion(match, q, now = Date.now()) {
    const round = match.round;
    for (const p of match.players) {
      const bot = this.byId.get(p.id);
      if (!bot) continue;
      const maxDelay = Math.max(1800, Math.min(Config.MATCH.questionMs - 1500, 9000));
      const minDelay = Math.min(1500, maxDelay);
      this.pendingAnswers.push({
        match,
        round,
        playerId: p.id,
        q,
        accuracy: bot.accuracy,
        answerAt: now + randInt(minDelay, maxDelay),
      });
    }
  }

  _processAnswers(now) {
    for (let i = this.pendingAnswers.length - 1; i >= 0; i--) {
      const task = this.pendingAnswers[i];
      if (task.match.ended || task.match.round !== task.round) {
        this.pendingAnswers.splice(i, 1);
        continue;
      }
      if (now < task.answerAt) continue;

      this.pendingAnswers.splice(i, 1);
      let choice = task.q.correctIndex;
      if (Math.random() > task.accuracy) {
        const wrong = [];
        for (let idx = 0; idx < task.q.options.length; idx++) {
          if (idx !== task.q.correctIndex) wrong.push(idx);
        }
        choice = wrong[randInt(0, wrong.length - 1)];
      }
      task.match.submitAnswer(task.playerId, choice, now);
    }
  }

  _setRoute(bot, target, now) {
    const p = bot.player;
    const hall = Config.WORLD.hallWidth || 960;
    const D = Config.DOOR;
    bot.target = target;
    bot.detourSign = 0;
    bot.stallCount = 0;
    bot.checkAt = now + 700;
    bot.checkX = p.x;
    bot.checkY = p.y;

    const inHall = p.x < hall;
    const targetInHall = target.x < hall;
    if (inHall !== targetInHall) {
      bot.doorCrossing = inHall ? 'outside' : 'inside';
      bot.via = { x: inHall ? D.inX : D.outX, y: inHall ? D.inY : D.outY };
    } else {
      bot.doorCrossing = null;
      bot.via = null;
    }
  }

  _updateBot(bot, dt, now) {
    const p = bot.player;
    if (p.tableId !== null) {
      bot.wasSeated = true;
      return;
    }

    if (bot.wasSeated) {
      bot.wasSeated = false;
      bot.target = null;
      bot.via = null;
      bot.doorCrossing = null;
      bot.claim = null;
      bot.detourSign = 0;
      bot.stallCount = 0;
      bot.idleUntil = now + randInt(700, 1800);
      return;
    }

    if (now < bot.idleUntil) return;

    if (bot.target) {
      if (bot.claim && !this._validClaim(bot.claim)) {
        this._giveUp(bot, now);
        return;
      }

      const goal = bot.via || bot.target;
      const step = Config.PLAYER.speed * 0.72 * dt;
      const res = Physics.steerToward(p.x, p.y, goal.x, goal.y, step, Config.PLAYER.radius, bot.detourSign);
      bot.detourSign = res.detourSign || 0;

      if (res.x !== p.x || res.y !== p.y) {
        p.x = res.x;
        p.y = res.y;
        p.dirty = true;
      }

      if (res.arrived) {
        bot.stallCount = 0;
        bot.detourSign = 0;
        if (bot.via) {
          if (bot.doorCrossing) {
            const to = bot.doorCrossing;
            const D = Config.DOOR;
            p.x = to === 'outside' ? D.outX : D.inX;
            p.y = to === 'outside' ? D.outY : D.inY;
            p.dirty = true;
            bot.doorCrossing = null;
            this.server._broadcast({ type: 'doorUsed', data: { playerId: p.id, to } });
            bot.idleUntil = now + 260;
          }
          bot.via = null;
          bot.checkAt = now + 900;
          bot.checkX = p.x;
          bot.checkY = p.y;
        } else {
          this._arrive(bot, now);
        }
        return;
      }

      // True progress-based anti-stuck check (catches oscillation as well as hard blocks)
      if (now >= bot.checkAt) {
        const progressed = Math.hypot(p.x - bot.checkX, p.y - bot.checkY);
        bot.checkX = p.x;
        bot.checkY = p.y;
        bot.checkAt = now + 650;
        if (progressed < 8 || res.blocked) {
          bot.stallCount++;
          if (bot.stallCount >= 2) {
            this._giveUp(bot, now, true);
          }
        } else {
          bot.stallCount = 0;
        }
      }
      return;
    }

    // Wake up quickly if a human opened a table and is waiting for players.
    const seat = this._findSeat();
    if (seat) {
      const cfg = Config.TABLE_BY_ID[seat.tableId];
      bot.claim = seat;
      this._setRoute(bot, { x: seat.x, y: seat.y }, now);
      if (!bot.via && (p.x - cfg.x) * (seat.x - cfg.x) < 0) {
        bot.via = { x: cfg.x, y: p.y <= cfg.y ? cfg.y - cfg.h / 2 - 22 : cfg.y + cfg.h / 2 + 22 };
      }
      return;
    }

    this._setRoute(bot, pickWanderPoint(), now);
  }

  _arrive(bot, now) {
    const claim = bot.claim;
    bot.claim = null;
    bot.target = null;
    bot.via = null;
    bot.doorCrossing = null;
    bot.idleUntil = now + randInt(1200, 3200);
    if (claim && this.server.seatPlayer(bot.player, claim.tableId, claim.seat) !== null) {
      this._giveUp(bot, now, true);
    }
  }

  _giveUp(bot, now, preferLocal = false) {
    bot.claim = null;
    bot.idleUntil = now + 220;
    const pt = pickWanderPoint(preferLocal ? bot.player.x : null);
    this._setRoute(bot, pt, now);
  }

  _hasHuman(table) {
    return table.seats.some((id) => id && !this.server.players.get(id)?.isBot);
  }

  /** A table bots may join: game created, not running, someone human waiting. */
  _joinable(table) {
    return !table.matchId && table.settings !== null && this._hasHuman(table);
  }

  _validClaim(c) {
    const table = this.server.tablesById.get(c.tableId);
    return !!table && this._joinable(table) && table.seats[c.seat] === null;
  }

  _findSeat() {
    for (const table of this.server.tables) {
      if (!this._joinable(table)) continue;
      const cfg = Config.TABLE_BY_ID[table.id];
      for (let i = 0; i < table.seats.length; i++) {
        if (table.seats[i] !== null || this._isClaimed(table.id, i)) continue;
        return { tableId: table.id, seat: i, x: cfg.seats[i].x, y: cfg.seats[i].y };
      }
    }
    return null;
  }

  _isClaimed(tableId, seat) {
    return this.bots.some((b) => b.claim && b.claim.tableId === tableId && b.claim.seat === seat);
  }
}
