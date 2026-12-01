import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';
import { Physics } from '../shared/physics.js';

const { randInt } = Util;
const NAMES = ['Pixel', 'Nova', 'Byte', 'Kiwi', 'Mochi', 'Echo', 'Sprout', 'Comet'];
const WANDER_ZONES = [
  { x1: 600, x2: 905, y1: 82, y2: 545 },
  { x1: 270, x2: 345, y1: 85, y2: 545 },
  { x1: 560, x2: 680, y1: 95, y2: 530 },
];

function pickWanderPoint() {
  const z = WANDER_ZONES[randInt(0, WANDER_ZONES.length - 1)];
  return { x: randInt(z.x1, z.x2), y: randInt(z.y1, z.y2) };
}

/**
 * Server-side bots: they wander the lobby, steer around tables, join configured
 * tables where a human is already waiting, and answer via tick-scheduled timers
 * (no dangling setTimeouts).
 */
export class BotController {
  constructor(server, count) {
    this.server = server;
    this.bots = [];
    this.byId = new Map();
    this.pendingAnswers = [];

    const now = Date.now();
    for (let i = 0; i < count; i++) {
      const player = server.addBot(NAMES[i % NAMES.length], Config.COLORS[(i + 3) % Config.COLORS.length]);
      const bot = {
        player,
        target: null,
        via: null,
        claim: null,
        idleUntil: now + randInt(500, 3000),
        wasSeated: false,
        stuckTicks: 0,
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
      // Bots answer within a believable window instead of sometimes using the whole timer,
      // so a human is never left staring at a stalled round.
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

  _updateBot(bot, dt, now) {
    const p = bot.player;
    if (p.tableId !== null) {
      bot.wasSeated = true;
      return;
    }

    // Brief pause after standing up from a table/match so bots don't snap immediately.
    if (bot.wasSeated) {
      bot.wasSeated = false;
      bot.target = null;
      bot.via = null;
      bot.claim = null;
      bot.stuckTicks = 0;
      bot.idleUntil = now + randInt(700, 1800);
      return;
    }

    if (bot.target) {
      if (bot.claim && !this._validClaim(bot.claim)) {
        this._giveUp(bot, now);
        return;
      }

      const goal = bot.via || bot.target;
      const step = Config.PLAYER.speed * 0.7 * dt;
      const res = Physics.steerToward(p.x, p.y, goal.x, goal.y, step, Config.PLAYER.radius);

      if (res.x !== p.x || res.y !== p.y) {
        p.x = res.x;
        p.y = res.y;
        p.dirty = true;
      }

      if (res.arrived) {
        bot.stuckTicks = 0;
        if (bot.via) {
          bot.via = null;
        } else {
          this._arrive(bot, now);
        }
        return;
      }

      if (res.blocked) {
        bot.stuckTicks++;
        // Nudge toward the middle corridor if stuck on a table/prop corner before giving up.
        if (bot.stuckTicks === 10 || bot.stuckTicks === 20) {
          const nudgeY = p.y < 320 ? -24 : 24;
          const alt = Physics.moveWithCollision(p.x, p.y, 0, Math.sign(nudgeY) * step, Config.PLAYER.radius);
          if (alt.y !== p.y) {
            p.y = alt.y;
            p.dirty = true;
          }
        }
        if (bot.stuckTicks > 28) {
          this._giveUp(bot, now);
        }
      } else {
        bot.stuckTicks = 0;
      }
      return;
    }

    // Wake up quickly if a human opened a table and is waiting for players.
    const seat = this._findSeat();
    if (seat) {
      const cfg = Config.TABLE_BY_ID[seat.tableId];
      bot.claim = seat;
      bot.target = { x: seat.x, y: seat.y };
      bot.via = (p.x - cfg.x) * (seat.x - cfg.x) < 0
        ? { x: cfg.x, y: p.y <= cfg.y ? cfg.y - cfg.h / 2 - 22 : cfg.y + cfg.h / 2 + 22 }
        : null;
      bot.stuckTicks = 0;
      return;
    }

    if (now < bot.idleUntil) return;
    bot.target = pickWanderPoint();
    bot.via = null;
    bot.stuckTicks = 0;
  }

  _arrive(bot, now) {
    const claim = bot.claim;
    bot.claim = null;
    bot.target = null;
    bot.via = null;
    bot.idleUntil = now + randInt(1200, 3200);
    if (claim && this.server.seatPlayer(bot.player, claim.tableId, claim.seat) !== null) {
      this._giveUp(bot, now);
    }
  }

  _giveUp(bot, now) {
    bot.claim = null;
    bot.via = null;
    bot.stuckTicks = 0;
    bot.idleUntil = now + 250;
    bot.target = pickWanderPoint();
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
