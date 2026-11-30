(function (QB) {
  'use strict';

  const { Config } = QB;
  const { randInt } = QB.Util;
  const NAMES = ['Pixel', 'Nova', 'Byte', 'Kiwi', 'Mochi', 'Echo', 'Sprout', 'Comet'];
  const WANDER = { x1: 620, x2: 920, y1: 60, y2: 580 };

  /**
   * Server-side bots: they wander the lobby, join configured tables where a human is
   * already waiting, and answer with a per-bot accuracy and human-ish delay.
   * A bot re-checks its seat claim every tick, so if the table fills, the host leaves
   * or the game starts while it is walking, it gives up instead of crowding a seat.
   * (Bots ignore table collision for now.)
   */
  class BotController {
    constructor(server, count) {
      this.server = server;
      this.bots = [];
      this.byId = new Map();
      for (let i = 0; i < count; i++) {
        const player = server.addBot(NAMES[i % NAMES.length], Config.COLORS[(i + 3) % Config.COLORS.length]);
        const bot = { player, target: null, claim: null, idleUntil: Date.now() + randInt(500, 3000), accuracy: 0.45 + Math.random() * 0.4 };
        this.bots.push(bot);
        this.byId.set(player.id, bot);
      }
    }

    update(dt, now) {
      for (const bot of this.bots) this._updateBot(bot, dt, now);
    }

    onQuestion(match, q) {
      const round = match.round;
      for (const p of match.players) {
        const bot = this.byId.get(p.id);
        if (!bot) continue;
        setTimeout(() => {
          if (match.ended || match.round !== round) return; // stale timer
          let choice = q.correctIndex;
          if (Math.random() > bot.accuracy) {
            const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correctIndex);
            choice = wrong[randInt(0, wrong.length - 1)];
          }
          match.submitAnswer(p.id, choice);
        }, randInt(1500, 9000));
      }
    }

    _updateBot(bot, dt, now) {
      const p = bot.player;
      if (p.tableId !== null) return; // seated or in a match

      if (bot.target) {
        if (bot.claim && !this._validClaim(bot.claim)) {
          this._giveUp(bot, now);
          return;
        }
        const dx = bot.target.x - p.x;
        const dy = bot.target.y - p.y;
        const d = Math.hypot(dx, dy);
        const step = Config.PLAYER.speed * 0.7 * dt;
        if (d <= step) {
          p.x = bot.target.x;
          p.y = bot.target.y;
          p.dirty = true;
          this._arrive(bot, now);
        } else {
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
          p.dirty = true;
        }
        return;
      }

      if (now < bot.idleUntil) return;
      const seat = this._findSeat();
      if (seat) {
        bot.claim = seat;
        bot.target = { x: seat.x, y: seat.y };
      } else {
        bot.target = { x: randInt(WANDER.x1, WANDER.x2), y: randInt(WANDER.y1, WANDER.y2) };
      }
    }

    _arrive(bot, now) {
      const claim = bot.claim;
      bot.claim = null;
      bot.target = null;
      bot.idleUntil = now + randInt(1500, 4000);
      if (claim && this.server.seatPlayer(bot.player, claim.tableId, claim.seat) !== null) this._giveUp(bot, now);
    }

    _giveUp(bot, now) {
      bot.claim = null;
      bot.idleUntil = now;
      bot.target = { x: randInt(WANDER.x1, WANDER.x2), y: randInt(WANDER.y1, WANDER.y2) };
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

  QB.BotController = BotController;
})(window.QB = window.QB || {});
