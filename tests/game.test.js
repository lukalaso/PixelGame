import test from 'node:test';
import assert from 'node:assert/strict';

import { Config } from '../quizbattle/js/shared/config.js';
import { Physics } from '../quizbattle/js/shared/physics.js';
import { AccountStore } from '../quizbattle/js/server/accounts.js';
import { Match } from '../quizbattle/js/server/match.js';
import { GameServer } from '../quizbattle/js/server/server.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test('AccountStore register, whitespace displayName fallback, login, profile update, and XP recording', () => {
  const store = new AccountStore(createMemoryStorage());

  const badUser = store.register({ username: 'a', password: 'password123' });
  assert.equal(badUser.ok, false);

  const reg = store.register({ username: 'Alice_01', password: 'secret123', displayName: '   ' });
  assert.equal(reg.ok, true);
  assert.equal(reg.profile.username, 'alice_01');
  assert.equal(reg.profile.displayName, 'alice_01');
  assert.equal(reg.profile.level, 1);

  const dup = store.register({ username: 'alice_01', password: 'secret123' });
  assert.equal(dup.ok, false);

  const loginOk = store.login({ username: 'alice_01', password: 'secret123' });
  assert.equal(loginOk.ok, true);

  const loginBad = store.login({ username: 'alice_01', password: 'wrong' });
  assert.equal(loginBad.ok, false);

  const updBad = store.updateProfile('alice_01', { displayName: ' ', color: Config.COLORS[0] });
  assert.equal(updBad.ok, false);

  const updOk = store.updateProfile('alice_01', { displayName: 'Wizard', color: Config.COLORS[2] });
  assert.equal(updOk.ok, true);
  assert.equal(updOk.profile.displayName, 'Wizard');
  assert.equal(updOk.profile.color, Config.COLORS[2]);

  const afterWin = store.recordResult('alice_01', { outcome: 'win', xp: 120 });
  assert.equal(afterWin.wins, 1);
  assert.equal(afterWin.xp, 120);
  assert.equal(afterWin.level, 2);

  const afterNoContest = store.recordResult('alice_01', { outcome: 'noContest', xp: 15 });
  assert.equal(afterNoContest.wins, 1);
  assert.equal(afterNoContest.losses, 0);
  assert.equal(afterNoContest.xp, 135);
});

test('Physics blocks movement through tables and allows sliding along edges', () => {
  const t1 = Config.TABLE_BY_ID.t1;
  assert.ok(Physics.collidesWithTables(t1.x, t1.y, Config.PLAYER.radius));

  const clamped = Physics.clampToWorld(-50, -50, Config.PLAYER.radius);
  assert.equal(clamped.x, Config.PLAYER.radius);
  assert.equal(clamped.y, Config.WORLD.topWall + Config.PLAYER.radius);

  const startX = t1.x - t1.w / 2 - Config.PLAYER.radius - 1;
  const startY = t1.y;
  const moved = Physics.moveWithCollision(startX, startY, 10, 8, Config.PLAYER.radius);
  assert.equal(moved.x, startX); // X blocked by table
  assert.equal(moved.y, startY + 8); // Y slides freely
});

test('Match resolves tie-breaks by faster correct answer time', () => {
  const events = [];
  let capturedQ = null;
  let endResults = null;
  const players = [
    { id: 'p1', displayName: 'Fast', color: Config.COLORS[0] },
    { id: 'p2', displayName: 'Slow', color: Config.COLORS[1] },
  ];

  const t0 = 10000;
  const match = new Match({
    id: 'm1',
    table: { id: 't1', type: '1v1' },
    players,
    settings: { topics: ['web'], rounds: 1 },
    emit: (msg) => events.push(msg),
    onQuestion: (_m, q) => { capturedQ = q; },
    onEnd: (_m, res) => { endResults = res; },
    now: t0,
  });

  match.update(t0 + Config.MATCH.countdownMs);
  assert.ok(capturedQ);

  match.submitAnswer('p1', capturedQ.correctIndex, t0 + Config.MATCH.countdownMs + 500);
  match.submitAnswer('p2', capturedQ.correctIndex, t0 + Config.MATCH.countdownMs + 2500);
  assert.equal(match.phase, 'result');

  match.update(t0 + Config.MATCH.countdownMs + 2500 + Config.MATCH.resultMs);
  assert.equal(match.ended, true);
  assert.equal(endResults.find((r) => r.playerId === 'p1').outcome, 'win');
  assert.equal(endResults.find((r) => r.playerId === 'p2').outcome, 'loss');
  const endMsg = events.find((e) => e.type === 'matchEnd');
  assert.equal(endMsg.data.tiebreak, true);
});

test('GameServer handles auth, sitting, configuring, bots joining, and server-side collision', () => {
  const server = new GameServer(createMemoryStorage(), { startLoop: false });
  const inbox = [];
  server.connect('c1', (msg) => inbox.push(msg));
  server.handle('c1', { type: 'register', data: { username: 'hero', password: 'password1' } });

  const authOk = inbox.find((m) => m.type === 'authOk');
  assert.ok(authOk);
  const player = server.players.get(authOk.data.playerId);
  assert.ok(player);

  // Move to seat 0 of table t1 and sit
  const seatPos = Config.TABLE_BY_ID.t1.seats[0];
  player.x = seatPos.x;
  player.y = seatPos.y;
  server.handle('c1', { type: 'sit', data: { tableId: 't1', seat: 0 } });
  assert.equal(player.tableId, 't1');

  // Host configures 1v1 game
  server.handle('c1', { type: 'configureTable', data: { topics: ['web'], rounds: 5 } });
  const t1 = server.tablesById.get('t1');
  assert.deepEqual(t1.settings, { topics: ['web'], rounds: 5 });

  // Advance server ticks so a bot navigates to t1 seat 1 and triggers matchStart
  let simNow = Date.now();
  for (let i = 0; i < 400 && !t1.matchId; i++) {
    simNow += 50;
    server.tick(simNow);
  }
  assert.ok(t1.matchId, 'Expected a bot to fill the 1v1 table and start the match');

  // Clean up
  server.destroy();
});
