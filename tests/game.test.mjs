import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Config } from '../js/shared/config.js';
import { Physics } from '../js/shared/physics.js';
import { QuestionBank, Topics, poolFor } from '../js/shared/questions.js';
import { Match } from '../js/server/match.js';
import { AccountStore } from '../js/server/accounts.js';
import { GameServer } from '../js/server/server.js';
import { Camera } from '../js/client/camera.js';
import { ParticlePool } from '../js/client/particles.js';
import { World } from '../js/client/world.js';

const { MATCH } = Config;

/** Minimal in-memory stand-in for window.localStorage, shareable between "tabs". */
function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

function makePlayers(ids) {
  return ids.map((id) => ({ id, displayName: id.toUpperCase(), color: Config.COLORS[0] }));
}

function makeMatch({ tableId = 't1', ids = ['a', 'b'], rounds = 3, topics = ['web'] } = {}) {
  const events = [];
  const ended = { results: null };
  const match = new Match({
    id: 'm1',
    table: Config.TABLE_BY_ID[tableId],
    players: makePlayers(ids),
    settings: { topics, rounds },
    emit: (e) => events.push(e),
    onQuestion: () => {},
    onEnd: (_m, results) => { ended.results = results; },
    now: 0,
  });
  const endEvent = () => events.find((e) => e.type === 'matchEnd')?.data;
  return { match, events, ended, endEvent };
}

/**
 * Plays a whole match with a virtual clock. plan(round) returns, per player id,
 * either null (no answer) or { correct: boolean, delay: ms after the question started }.
 */
function runMatch(match, plan) {
  let now = 0;
  let lastRound = -1;
  for (let i = 0; i < 1000 && !match.ended; i++) {
    if (match.phase === 'question' && match.round !== lastRound) {
      lastRound = match.round;
      const q = match.questions[match.round];
      for (const [id, spec] of Object.entries(plan(match.round))) {
        if (!spec) continue;
        const choice = spec.correct ? q.correctIndex : (q.correctIndex + 1) % q.options.length;
        match.submitAnswer(id, choice, now + spec.delay);
      }
    }
    now += 20000;
    match.update(now);
  }
  assert.ok(match.ended, 'match should finish');
}

// ---- question bank -----------------------------------------------------

test('question bank is well formed', () => {
  const ids = new Set();
  for (const q of QuestionBank) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.ok(Topics[q.topic], `${q.id} has unknown topic ${q.topic}`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `${q.id} answer index out of range`);
    assert.equal(new Set(q.options).size, q.options.length, `${q.id} has duplicate options`);
    assert.ok(q.options.length >= 2, `${q.id} needs at least two options`);
    assert.ok(q.text.trim().length > 0, `${q.id} has empty text`);
  }
});

test('every topic has enough questions for the longest game on its own', () => {
  const longest = Math.max(...MATCH.roundOptions);
  for (const topic of Object.keys(Topics)) {
    assert.ok(poolFor([topic]).length >= longest, `${topic} has fewer than ${longest} questions`);
  }
});

// ---- match rules -------------------------------------------------------

test('1v1: the player with more correct answers wins and earns XP', () => {
  const { match, endEvent } = makeMatch();
  runMatch(match, () => ({ a: { correct: true, delay: 500 }, b: { correct: false, delay: 500 } }));
  const end = endEvent();
  assert.equal(end.winner, 'A');
  assert.deepEqual(end.score, { A: 3, B: 0 });
  const a = end.results.find((r) => r.playerId === 'a');
  const b = end.results.find((r) => r.playerId === 'b');
  assert.equal(a.outcome, 'win');
  assert.equal(a.xp, MATCH.xpWin + 3 * MATCH.xpPerCorrect);
  assert.equal(b.outcome, 'loss');
  assert.equal(b.xp, MATCH.xpLoss);
});

test('1v1: equal scores are decided by faster correct answers', () => {
  const { match, endEvent } = makeMatch();
  runMatch(match, () => ({ a: { correct: true, delay: 100 }, b: { correct: true, delay: 600 } }));
  const end = endEvent();
  assert.equal(end.winner, 'A');
  assert.equal(end.tiebreak, true);
});

test('1v1: identical score and speed is a draw', () => {
  const { match, endEvent } = makeMatch();
  runMatch(match, () => ({ a: { correct: true, delay: 300 }, b: { correct: true, delay: 300 } }));
  const end = endEvent();
  assert.equal(end.winner, 'draw');
  for (const r of end.results) {
    assert.equal(r.outcome, 'draw');
    assert.equal(r.xp, MATCH.xpDraw + 3 * MATCH.xpPerCorrect);
  }
});

test('unanswered questions count as wrong and the round still resolves', () => {
  const { match, endEvent } = makeMatch();
  runMatch(match, () => ({ a: { correct: true, delay: 200 }, b: null }));
  const end = endEvent();
  assert.deepEqual(end.score, { A: 3, B: 0 });
  assert.equal(end.winner, 'A');
});

test('invalid and duplicate answers are rejected', () => {
  const { match } = makeMatch();
  match.update(MATCH.countdownMs); // countdown -> first question
  assert.equal(match.phase, 'question');
  assert.equal(match.submitAnswer('a', 99, 10), false, 'out-of-range choice');
  assert.equal(match.submitAnswer('a', -1, 10), false, 'negative choice');
  assert.equal(match.submitAnswer('nobody', 0, 10), false, 'unknown player');
  assert.equal(match.submitAnswer('a', 0, 10), true);
  assert.equal(match.submitAnswer('a', 1, 20), false, 'second answer from the same player');
});

test('1v1: leaving mid-match is a loss for the leaver and a win for the opponent', () => {
  const { match, endEvent } = makeMatch();
  match.update(MATCH.countdownMs);
  match.leave('b');
  const end = endEvent();
  assert.equal(end.reason, 'left');
  assert.equal(end.winner, 'A');
  assert.equal(end.results.find((r) => r.playerId === 'b').outcome, 'loss');
  assert.equal(end.results.find((r) => r.playerId === 'b').xp, 0);
  assert.equal(end.results.find((r) => r.playerId === 'a').outcome, 'win');
});

test('leaving before the first question costs nothing', () => {
  const { match, endEvent } = makeMatch();
  match.leave('a');
  const end = endEvent();
  assert.equal(end.winner, 'none');
  for (const r of end.results) assert.equal(r.outcome, 'noContest');
});

test('2v2: a leaver loses, everyone else gets no contest', () => {
  const { match, endEvent } = makeMatch({ tableId: 't4', ids: ['p0', 'p1', 'p2', 'p3'] });
  match.update(MATCH.countdownMs);
  match.leave('p0');
  const end = endEvent();
  assert.equal(end.winner, 'none');
  assert.equal(end.results.find((r) => r.playerId === 'p0').outcome, 'loss');
  for (const id of ['p1', 'p2', 'p3']) {
    assert.equal(end.results.find((r) => r.playerId === id).outcome, 'noContest');
  }
});

test('2v2: team score is the sum of its members’ correct answers', () => {
  const { match, endEvent } = makeMatch({ tableId: 't4', ids: ['p0', 'p1', 'p2', 'p3'], rounds: 4 });
  runMatch(match, () => ({
    p0: { correct: true, delay: 200 },
    p1: { correct: true, delay: 200 },
    p2: { correct: false, delay: 200 },
    p3: { correct: true, delay: 200 },
  }));
  const end = endEvent();
  assert.deepEqual(end.score, { A: 8, B: 4 });
  assert.equal(end.winner, 'A');
});

// ---- accounts ----------------------------------------------------------

test('two tabs sharing storage do not overwrite each other’s progress', () => {
  const storage = makeStorage();
  const tabA = new AccountStore(storage);
  const tabB = new AccountStore(storage); // loaded before alice exists

  assert.ok(tabA.register({ username: 'alice', password: 'secret1' }).ok);
  assert.ok(tabB.register({ username: 'bob', password: 'secret2' }).ok);
  tabA.recordResult('alice', { outcome: 'win', xp: 50 });
  tabB.recordResult('bob', { outcome: 'loss', xp: 15 });

  const fresh = new AccountStore(storage);
  const alice = fresh.login({ username: 'alice', password: 'secret1' });
  const bob = fresh.login({ username: 'bob', password: 'secret2' });
  assert.ok(alice.ok, 'alice must still exist');
  assert.equal(alice.profile.xp, 50);
  assert.equal(alice.profile.wins, 1);
  assert.ok(bob.ok);
  assert.equal(bob.profile.xp, 15);
  assert.equal(bob.profile.losses, 1);
});

test('accounts keep working without any storage', () => {
  const store = new AccountStore(null);
  assert.ok(store.register({ username: 'solo', password: 'secret1' }).ok);
  assert.ok(store.login({ username: 'solo', password: 'secret1' }).ok);
  assert.equal(store.login({ username: 'solo', password: 'wrong!!' }).ok, false);
});

// ---- bots --------------------------------------------------------------

test('bots schedule answers in a believable time window', () => {
  const server = new GameServer(null, { startLoop: false });
  try {
    const bot = server.bots.bots[0].player;
    const fakeMatch = { players: [{ id: bot.id }], round: 0, ended: false };
    const q = { options: ['a', 'b', 'c', 'd'], correctIndex: 0 };
    for (let i = 0; i < 200; i++) server.bots.onQuestion(fakeMatch, q, 0);
    const times = server.bots.pendingAnswers.map((t) => t.answerAt);
    assert.equal(times.length, 200);
    assert.ok(Math.min(...times) >= 1500);
    assert.ok(Math.max(...times) <= 9000);
  } finally {
    server.destroy();
  }
});

// ---- server end to end ---------------------------------------------------

test('two players can sit, play a full match and have the result saved', () => {
  const storage = makeStorage();
  const server = new GameServer(storage, { startLoop: false });
  try {
    const inbox = { c1: [], c2: [] };
    server.connect('c1', (m) => inbox.c1.push(m));
    server.connect('c2', (m) => inbox.c2.push(m));
    server.handle('c1', { type: 'register', data: { username: 'p_one', password: 'secret1' } });
    server.handle('c2', { type: 'register', data: { username: 'p_two', password: 'secret2' } });

    const p1 = server.players.get('u:p_one');
    const p2 = server.players.get('u:p_two');
    assert.ok(p1 && p2, 'both players logged in');

    const seats = Config.TABLE_BY_ID.t1.seats;
    [p1.x, p1.y] = [seats[0].x, seats[0].y];
    [p2.x, p2.y] = [seats[1].x, seats[1].y];

    server.handle('c1', { type: 'sit', data: { tableId: 't1', seat: 0 } });
    server.handle('c1', { type: 'configureTable', data: { topics: ['web'], rounds: 5 } });
    server.handle('c2', { type: 'sit', data: { tableId: 't1', seat: 1 } });

    const table = server.tablesById.get('t1');
    assert.ok(table.matchId, 'a full, configured table starts a match');
    const match = server.matches.get(table.matchId);
    assert.equal(match.questions.length, 5);

    let now = Date.now();
    let lastRound = -1;
    for (let i = 0; i < 200 && server.matches.size > 0; i++) {
      if (match.phase === 'question' && match.round !== lastRound) {
        lastRound = match.round;
        const q = match.questions[match.round];
        server.handle('c1', { type: 'answer', data: { choice: q.correctIndex } });
        server.handle('c2', { type: 'answer', data: { choice: (q.correctIndex + 1) % q.options.length } });
      }
      now += 20000;
      server.tick(now);
    }

    assert.equal(server.matches.size, 0, 'match finished and was cleaned up');
    assert.equal(table.matchId, null);
    assert.ok(table.seats.every((s) => s === null), 'seats are free again');
    assert.equal(p1.tableId, null);
    assert.equal(p2.tableId, null);

    const lastProfile = (box) => [...box].reverse().find((m) => m.type === 'profileUpdated').data.profile;
    const one = lastProfile(inbox.c1);
    const two = lastProfile(inbox.c2);
    assert.equal(one.wins, 1);
    assert.equal(one.xp, MATCH.xpWin + 5 * MATCH.xpPerCorrect);
    assert.equal(two.losses, 1);
    assert.equal(two.xp, MATCH.xpLoss);
  } finally {
    server.destroy();
  }
});

// ---- physics, camera & particles ---------------------------------------

test('circle-vs-AABB collision allows smooth corner clearance', () => {
  const t = Config.TABLE_BY_ID.t1; // x:160, y:130, w:60, h:44 -> corner at (190, 152)
  // At diagonal distance > r (10) from corner (e.g. +8, +8 -> dist = 11.31), circle clears the corner
  assert.equal(Physics.collidesWithTables(t.x + t.w / 2 + 8, t.y + t.h / 2 + 8, 10), null);
  // Inside radius (< 10) from edge collides
  assert.equal(Physics.collidesWithTables(t.x + t.w / 2 + 5, t.y, 10), t);
});

test('camera clamps cleanly within room bounds and round-trips screenToWorld', () => {
  const cam = new Camera();
  cam.reset(10, 10, 1.25);
  const tx = cam.computeTransform(1440, 900);
  assert.ok(tx.cx >= tx.viewW / 2 - 0.01, 'camera center clamped inside left room bound');
  assert.ok(tx.cy >= tx.viewH / 2 - 0.01, 'camera center clamped inside top room bound');

  const pt = cam.screenToWorld(720, 450, { left: 0, top: 0 }, 1440, 900, 1);
  assert.ok(Math.abs(pt.x - tx.cx) < 0.01 && Math.abs(pt.y - tx.cy) < 0.01);
});

test('particle pool wraps ring buffer without exceeding capacity', () => {
  const pool = new ParticlePool(8);
  for (let i = 0; i < 20; i++) {
    pool.spawn({ x: i, y: i, life: 1 });
  }
  assert.equal(pool.count, 8);
  pool.update(1.5);
  assert.equal(pool.count, 0);
});

test('world walkPhase tracks pixels traveled at calm stride cadence and emits footsteps', () => {
  const world = new World();
  let steps = 0;
  world.onStep = () => { steps++; };
  world.start('u:test', { x: 800, y: 320 });

  // Simulate 0.55s of walking left (93.5px at 170 px/s -> ~4.25 gait frames, 2 footsteps at 44px intervals)
  for (let i = 0; i < 11; i++) {
    world.update(0.05, { x: -1, y: 0 });
  }
  assert.equal(world.me.walking, true);
  assert.ok(Math.abs(world.me.walkPhase - 93.5) < 0.1, `expected ~93.5px walkPhase, got ${world.me.walkPhase}`);
  assert.equal(steps, 2, 'should emit two footsteps over 93.5px');

  world.update(0.05, { x: 0, y: 0 });
  assert.equal(world.me.walking, false);
  assert.equal(world.me.walkPhase, 0);
});

// ---- east doorway, courtyard grass, boy/girl avatars & lounge seats ----

test('solid east wall separates Guild Hall and Courtyard Park and Physics.minYFor switches horizon', () => {
  assert.ok(Physics.collidesWithTables(960, 316, 10), 'solid east wall separates zones');
  assert.ok(Physics.collidesWithTables(960, 120, 10));
  assert.ok(Physics.collidesWithTables(960, 520, 10));
  assert.equal(Physics.minYFor(900), Config.WORLD.topWall);
  assert.equal(Physics.minYFor(1100), Config.WORLD.parkHorizon);
});

test('isOnGrass distinguishes indoor hall, stone walkways, pond, and courtyard meadow', () => {
  assert.equal(Physics.isOnGrass(760, 316), false, 'indoor hall floor is not grass');
  assert.equal(Physics.isOnGrass(1140, 308), false, 'doorway stepping-stone walkway is not grass');
  assert.equal(Physics.isOnGrass(1468, 438), false, 'courtyard oval pond is not grass');
  assert.equal(Physics.isOnGrass(1468, 304), false, 'park bench stone terrace is not grass');
  assert.equal(Physics.isOnGrass(1240, 500), true, 'open park meadow is grass');
  assert.equal(Physics.isOnGrass(1340, 175), true, 'north park meadow is grass');
});

test('players can use east door between Guild Hall and Courtyard Park only when near doorway', () => {
  const server = new GameServer(null, { startLoop: false });
  const events = [];
  try {
    server.connect('c1', (msg) => events.push(msg));
    server.handle('c1', { type: 'register', data: { username: 'door_p', password: 'secret1', avatar: 'boy' } });
    const p = server.players.get('u:door_p');

    // Too far away from door
    [p.x, p.y] = [700, 316];
    server.handle('c1', { type: 'useDoor', data: { to: 'outside' } });
    assert.ok(p.x < 960, 'cannot warp through door from across the hall');

    // Move next to inside doorway and step outside
    [p.x, p.y] = [Config.DOOR.inX, Config.DOOR.inY];
    server.handle('c1', { type: 'useDoor', data: { to: 'outside' } });
    assert.equal(p.x, Config.DOOR.outX);
    assert.equal(p.y, Config.DOOR.outY);
    assert.ok(events.some((e) => e.type === 'doorUsed' && e.data.to === 'outside'));

    // Step back inside from outside doorway
    server.handle('c1', { type: 'useDoor', data: { to: 'inside' } });
    assert.equal(p.x, Config.DOOR.inX);
    assert.equal(p.y, Config.DOOR.inY);
    assert.ok(events.some((e) => e.type === 'doorUsed' && e.data.to === 'inside'));
  } finally {
    server.destroy();
  }
});

test('bots route cleanly through the east door when crossing between hall and park', () => {
  const server = new GameServer(null, { startLoop: false });
  try {
    const bot = server.bots.bots[0];
    bot.player.x = Config.DOOR.inX;
    bot.player.y = Config.DOOR.inY;
    bot.idleUntil = 0;
    server.bots._setRoute(bot, { x: 1180, y: 316 }, 1000);
    assert.equal(bot.doorCrossing, 'outside');
    assert.equal(bot.via.x, Config.DOOR.inX);

    server.bots._updateBot(bot, 0.1, 1000);
    assert.equal(bot.player.x, Config.DOOR.outX, 'bot steps onto outside doorway threshold');
    assert.equal(bot.doorCrossing, null);
  } finally {
    server.destroy();
  }
});

test('accounts persist and validate boy and girl avatar choices', () => {
  const storage = makeStorage();
  const store = new AccountStore(storage);
  const reg = store.register({ username: 'hana', password: 'secret1', avatar: 'girl' });
  assert.ok(reg.ok);
  assert.equal(reg.profile.avatar, 'girl');

  const quick = store.quickLogin({ avatar: 'boy' });
  assert.ok(quick.ok);
  assert.equal(quick.profile.avatar, 'boy');

  const upd = store.updateProfile('hana', { displayName: 'Hana', color: Config.COLORS[1], avatar: 'invalid_style' });
  assert.equal(upd.ok, false, 'invalid avatar is rejected');

  const updBoy = store.updateProfile('hana', { displayName: 'Hana', color: Config.COLORS[1], avatar: 'boy' });
  assert.ok(updBoy.ok);
  assert.equal(updBoy.profile.avatar, 'boy');
});

test('players can sit on and stand up from lounge sofa and park bench seats', () => {
  const server = new GameServer(null, { startLoop: false });
  try {
    server.connect('c1', () => {});
    server.handle('c1', { type: 'register', data: { username: 'lounge_p', password: 'secret1', avatar: 'girl' } });
    const p = server.players.get('u:lounge_p');
    const sofa = Config.LOUNGE_SEAT_BY_ID.sofa_0;
    [p.x, p.y] = [sofa.standX, sofa.standY];

    server.handle('c1', { type: 'sitLounge', data: { loungeId: 'sofa_0' } });
    assert.equal(p.loungeId, 'sofa_0');
    assert.equal(p.x, sofa.x);
    assert.equal(p.y, sofa.y);

    server.handle('c1', { type: 'leaveLounge' });
    assert.equal(p.loungeId, null);
    assert.equal(p.y, sofa.standY);

    const park = Config.LOUNGE_SEAT_BY_ID.park_0;
    [p.x, p.y] = [park.standX, park.standY];
    server.handle('c1', { type: 'sitLounge', data: { loungeId: 'park_0' } });
    assert.equal(p.loungeId, 'park_0');
    assert.equal(p.x, park.x);
    assert.equal(p.y, park.y);
  } finally {
    server.destroy();
  }
});


