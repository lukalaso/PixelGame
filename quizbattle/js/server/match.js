(function (QB) {
  'use strict';

  const { MATCH, teamOfSeat } = QB.Config;
  const { shuffle } = QB.Util;

  function buildQuestions(topics, count) {
    return shuffle(QB.poolFor(topics)).slice(0, count).map((q) => {
      const order = shuffle(q.options.map((text, i) => ({ text, i })));
      return {
        id: q.id,
        text: q.text,
        options: order.map((o) => o.text),
        correctIndex: order.findIndex((o) => o.i === q.answer),
      };
    });
  }

  /**
   * Authoritative quiz battle. Phases: countdown -> (question -> result)* -> ended.
   *
   * Scoring: a team's score is the number of correct answers its members gave.
   * Most correct answers wins. Exact tie -> lower total answer time wins; still tied -> draw.
   *
   * Leaving: in 1v1 the leaver loses and the opponent wins. In 2v2 the match is a
   * "no contest" for everyone else (no win/loss recorded) so a teammate is never
   * punished for someone else leaving. Leaving before the first question costs nothing.
   */
  class Match {
    /**
     * @param {object} o
     * @param {string} o.id
     * @param {object} o.table      runtime table {id,type}
     * @param {object[]} o.players  player objects, index = seat
     * @param {{topics:string[], rounds:number}} o.settings
     * @param {(msg:object)=>void} o.emit   send to all human participants
     * @param {(m:Match,q:object)=>void} o.onQuestion
     * @param {(m:Match,results:object[])=>void} o.onEnd
     */
    constructor({ id, table, players, settings, emit, onQuestion, onEnd }) {
      this.id = id;
      this.table = table;
      this.players = players;
      this.emit = emit;
      this.onQuestion = onQuestion;
      this.onEnd = onEnd;

      this.teamOf = new Map(players.map((p, seat) => [p.id, teamOfSeat(table.type, seat)]));
      this.questions = buildQuestions(settings.topics, settings.rounds);
      this.score = { A: 0, B: 0 };
      this.timeMs = { A: 0, B: 0 }; // total answer time of correct answers (tie-break)
      this.correctCount = new Map(players.map((p) => [p.id, 0]));
      this.answers = new Map();
      this.round = -1;
      this.questionStartedAt = 0;
      this.ended = false;
      this.phase = 'countdown';
      this.phaseEndsAt = Date.now() + MATCH.countdownMs;

      this.emit({
        type: 'matchStart',
        data: {
          matchId: id,
          tableId: table.id,
          type: table.type,
          topics: settings.topics,
          totalRounds: this.questions.length,
          countdownMs: MATCH.countdownMs,
          players: players.map((p) => ({ id: p.id, name: p.displayName, color: p.color, team: this.teamOf.get(p.id) })),
        },
      });
    }

    update(now) {
      if (this.ended || now < this.phaseEndsAt) return;
      if (this.phase === 'question') this._resolveRound(now);
      else if (this.phase === 'result') this._afterResult(now);
      else this._startQuestion(now); // countdown finished
    }

    submitAnswer(playerId, choice) {
      if (this.ended || this.phase !== 'question') return false;
      if (!this.teamOf.has(playerId) || this.answers.has(playerId)) return false;
      const q = this.questions[this.round];
      if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return false;

      this.answers.set(playerId, { choice, at: Date.now() });
      this.emit({ type: 'matchAnswered', data: { matchId: this.id, playerId } });
      if (this.answers.size === this.players.length) this._resolveRound(Date.now());
      return true;
    }

    leave(playerId) {
      if (this.ended || !this.teamOf.has(playerId)) return;
      this._end('left', playerId);
    }

    _startQuestion(now) {
      this.round++;
      this.answers.clear();
      const q = this.questions[this.round];
      this.phase = 'question';
      this.questionStartedAt = now;
      this.phaseEndsAt = now + MATCH.questionMs;
      this.emit({
        type: 'matchQuestion',
        data: {
          matchId: this.id,
          round: this.round + 1,
          total: this.questions.length,
          durationMs: MATCH.questionMs,
          question: { id: q.id, text: q.text, options: q.options },
        },
      });
      this.onQuestion(this, q);
    }

    _resolveRound(now) {
      const q = this.questions[this.round];
      const results = this.players.map((p) => {
        const a = this.answers.get(p.id);
        const correct = !!a && a.choice === q.correctIndex;
        if (correct) {
          const team = this.teamOf.get(p.id);
          this.score[team]++;
          this.timeMs[team] += a.at - this.questionStartedAt;
          this.correctCount.set(p.id, this.correctCount.get(p.id) + 1);
        }
        return { playerId: p.id, choice: a ? a.choice : null, correct };
      });

      this.phase = 'result';
      this.phaseEndsAt = now + MATCH.resultMs;
      this.emit({
        type: 'matchRoundResult',
        data: { matchId: this.id, correctIndex: q.correctIndex, results, score: { ...this.score }, resultMs: MATCH.resultMs },
      });
    }

    _afterResult(now) {
      if (this.round >= this.questions.length - 1) this._end('finished');
      else this._startQuestion(now);
    }

    _end(reason, leaverId = null) {
      if (this.ended) return;
      this.ended = true;
      const notStarted = this.round < 0;
      this.phase = 'ended';

      let winner;
      let tiebreak = false;
      if (reason === 'left') {
        if (notStarted || this.table.type === '2v2') winner = 'none';
        else winner = this.teamOf.get(leaverId) === 'A' ? 'B' : 'A';
      } else if (this.score.A !== this.score.B) {
        winner = this.score.A > this.score.B ? 'A' : 'B';
      } else if (this.timeMs.A !== this.timeMs.B) {
        winner = this.timeMs.A < this.timeMs.B ? 'A' : 'B';
        tiebreak = true;
      } else {
        winner = 'draw';
      }

      const baseXp = { win: MATCH.xpWin, draw: MATCH.xpDraw, loss: MATCH.xpLoss, noContest: 0 };
      const results = this.players.map((p) => {
        const team = this.teamOf.get(p.id);
        const isLeaver = p.id === leaverId;
        let outcome;
        if (winner === 'none') outcome = isLeaver && !notStarted ? 'loss' : 'noContest';
        else if (isLeaver) outcome = 'loss';
        else if (winner === 'draw') outcome = 'draw';
        else outcome = team === winner ? 'win' : 'loss';

        const correct = this.correctCount.get(p.id);
        const xp = isLeaver ? 0 : baseXp[outcome] + correct * MATCH.xpPerCorrect;
        return { playerId: p.id, name: p.displayName, team, outcome, xp, correct };
      });

      this.emit({
        type: 'matchEnd',
        data: { matchId: this.id, winner, reason, tiebreak, score: { ...this.score }, leaverId, results },
      });
      this.onEnd(this, results);
    }
  }

  QB.Match = Match;
})(window.QB = window.QB || {});
