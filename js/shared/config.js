// Seat positions relative to the table centre. Seat index -> team is in teamOfSeat().
const SEAT_OFFSETS = {
  '1v1': [{ x: -50, y: 0 }, { x: 50, y: 0 }],
  '2v2': [{ x: -50, y: -18 }, { x: -50, y: 18 }, { x: 50, y: -18 }, { x: 50, y: 18 }],
};

const TABLE_SIZE = { '1v1': { w: 60, h: 44 }, '2v2': { w: 60, h: 76 } };

// Tables only define capacity. Topics and question count are chosen by the host.
const TABLE_DEFS = [
  { id: 't1', type: '1v1', x: 160, y: 130 },
  { id: 't2', type: '1v1', x: 160, y: 300 },
  { id: 't3', type: '1v1', x: 160, y: 470 },
  { id: 't4', type: '2v2', x: 460, y: 140 },
  { id: 't5', type: '2v2', x: 460, y: 320 },
  { id: 't6', type: '2v2', x: 460, y: 500 },
];

const TABLES = Object.freeze(TABLE_DEFS.map((def) => Object.freeze({
  ...def,
  ...TABLE_SIZE[def.type],
  seats: Object.freeze(SEAT_OFFSETS[def.type].map((o) => Object.freeze({ x: def.x + o.x, y: def.y + o.y }))),
})));

const PROPS = Object.freeze([
  Object.freeze({ id: 'p_book1', type: 'bookshelf', x: 76, y: 48, w: 68, h: 20 }),
  Object.freeze({ id: 'p_book2', type: 'bookshelf', x: 836, y: 48, w: 72, h: 20 }),
  Object.freeze({ id: 'p_sofa1', type: 'sofa', x: 800, y: 598, w: 96, h: 28 }),
  Object.freeze({ id: 'p_bench1', type: 'bench', x: 160, y: 600, w: 80, h: 24 }),
  Object.freeze({ id: 'p_plant1', type: 'plant', x: 24, y: 56, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant2', type: 'plant', x: 936, y: 56, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant3', type: 'plant', x: 24, y: 614, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant4', type: 'plant', x: 936, y: 614, w: 20, h: 20 }),
]);

export const Config = {
  STORAGE_KEY: 'quizbattle.accounts.v1',
  WORLD: Object.freeze({ width: 960, height: 640, topWall: 42, wallMargin: 10 }),
  PLAYER: Object.freeze({ speed: 170, radius: 10 }),
  INTERACT_RANGE: 36,
  COLORS: Object.freeze(['#d9534f', '#e8923a', '#e3b82f', '#6aa84f', '#2fa59a', '#4a86c8', '#8e6bbf', '#d96a9a']),
  BOT_COUNT: 6,
  PROPS,
  // Canvas text look (names, table labels).
  LOOK: Object.freeze({
    fontFamily: '"Pixelify Sans", system-ui, sans-serif',
    label: Object.freeze({
      size: 14,
      weight: 400,
      spacing: 0.2,
      padX: 6,
      padY: 3,
      plateAlpha: 0.86,
      textAlpha: 1,
    }),
  }),
  // Optional sprites. Missing files fall back to flat shapes in Renderer.
  ASSETS: Object.freeze({
    floor_tile: 'assets/floor_tile.png',
    rug: 'assets/rug.png',
    table_1v1: 'assets/table_1v1.png',
    table_2v2: 'assets/table_2v2.png',
    chair: 'assets/chair.png',
    player: 'assets/player.png',
  }),
  NET: Object.freeze({ latencyMs: 40, tickHz: 20, snapshotEvery: 2, moveSendHz: 15 }),
  // Mutable on purpose so tests can shorten timers.
  MATCH: {
    countdownMs: 3000,
    questionMs: 15000,
    resultMs: 3500,
    defaultRounds: 10,
    roundOptions: [5, 10, 15],
    xpWin: 50,
    xpDraw: 25,
    xpLoss: 15,
    xpPerCorrect: 5,
  },
  TABLES,
  TABLE_BY_ID: Object.freeze(Object.fromEntries(TABLES.map((t) => [t.id, t]))),
  teamOfSeat: (type, seat) => (type === '1v1' ? (seat === 0 ? 'A' : 'B') : seat < 2 ? 'A' : 'B'),
};