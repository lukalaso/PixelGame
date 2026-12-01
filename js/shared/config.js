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

// Solid east dividing wall separating Indoor Guild Hall (0..960) and Outdoor Park (960..1760).
// Players & bots cross cleanly through the arched door via E / useDoor.
const WALLS = Object.freeze([
  Object.freeze({ id: 'wall_east', x: 960, y: 320, w: 18, h: 640 }),
]);

const DOOR = Object.freeze({
  x: 960,
  y: 316,
  inX: 926,
  inY: 316,
  outX: 1002,
  outY: 316,
  range: 48,
});

const PROPS = Object.freeze([
  // Indoor Guild Hall library furnishings & cozy reading lounge nook (x = 0..950)
  Object.freeze({ id: 'p_book4', type: 'bookshelf', x: 96, y: 50, w: 72, h: 22 }),
  Object.freeze({ id: 'p_book1', type: 'bookshelf', x: 278, y: 50, w: 72, h: 22 }),
  Object.freeze({ id: 'p_book2', type: 'bookshelf', x: 706, y: 50, w: 72, h: 22 }),
  Object.freeze({ id: 'p_book3', type: 'bookshelf', x: 862, y: 50, w: 72, h: 22 }),
  Object.freeze({ id: 'p_globe', type: 'globe', x: 636, y: 244, w: 22, h: 18 }),
  Object.freeze({ id: 'p_coatrack', type: 'coatrack', x: 916, y: 392, w: 18, h: 18 }),
  Object.freeze({ id: 'p_armchair', type: 'armchair', x: 684, y: 458, w: 28, h: 24 }),
  Object.freeze({ id: 'p_coffee', type: 'coffeeTable', x: 760, y: 454, w: 46, h: 22 }),
  Object.freeze({ id: 'p_stove', type: 'woodstove', x: 914, y: 468, w: 32, h: 24 }),
  Object.freeze({ id: 'p_sofa1', type: 'sofa', x: 760, y: 524, w: 106, h: 28 }),
  Object.freeze({ id: 'p_lamp1', type: 'lamp', x: 834, y: 518, w: 18, h: 18 }),
  Object.freeze({ id: 'p_bench1', type: 'bench', x: 160, y: 588, w: 86, h: 24 }),
  Object.freeze({ id: 'p_stack1', type: 'bookstack', x: 238, y: 590, w: 22, h: 18 }),
  Object.freeze({ id: 'p_plant1', type: 'plant', x: 26, y: 56, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant2', type: 'plant', x: 924, y: 56, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant3', type: 'plant', x: 26, y: 612, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant4', type: 'plant', x: 924, y: 612, w: 20, h: 20 }),
  Object.freeze({ id: 'p_plant5', type: 'plant', x: 924, y: 234, w: 20, h: 20 }),

  // Outdoor Courtyard Park props (x = 978..1900)
  Object.freeze({ id: 'p_pond', type: 'pond', x: 1468, y: 438, w: 144, h: 82 }),
  Object.freeze({ id: 'p_parkbench', type: 'parkBench', x: 1468, y: 274, w: 92, h: 24 }),
  Object.freeze({ id: 'p_lantern1', type: 'lantern', x: 1404, y: 272, w: 14, h: 14 }),
  Object.freeze({ id: 'p_lantern3', type: 'lantern', x: 1532, y: 272, w: 14, h: 14 }),
  Object.freeze({ id: 'p_lantern2', type: 'lantern', x: 1068, y: 268, w: 14, h: 14 }),
  Object.freeze({ id: 'p_signpost', type: 'signpost', x: 1326, y: 254, w: 14, h: 12 }),
  Object.freeze({ id: 'p_birdbath', type: 'birdbath', x: 1656, y: 344, w: 20, h: 16 }),
  Object.freeze({ id: 'p_well', type: 'well', x: 1296, y: 468, w: 34, h: 24 }),
  Object.freeze({ id: 'p_flower1', type: 'flowerbed', x: 1098, y: 382, w: 46, h: 16 }),
  Object.freeze({ id: 'p_flower2', type: 'flowerbed', x: 1608, y: 240, w: 46, h: 16 }),
  Object.freeze({ id: 'p_flower3', type: 'flowerbed', x: 1334, y: 374, w: 46, h: 16 }),
  Object.freeze({ id: 'p_tree1', type: 'tree', variant: 'oak', x: 1188, y: 186, w: 24, h: 18 }),
  Object.freeze({ id: 'p_tree2', type: 'tree', variant: 'blossom', x: 1692, y: 194, w: 24, h: 18 }),
  Object.freeze({ id: 'p_tree3', type: 'tree', variant: 'oak', x: 1756, y: 492, w: 24, h: 18 }),
  Object.freeze({ id: 'p_tree4', type: 'tree', variant: 'birch', x: 1154, y: 534, w: 22, h: 16 }),
  Object.freeze({ id: 'p_tree5', type: 'tree', variant: 'blossom', x: 1044, y: 498, w: 24, h: 18 }),
  Object.freeze({ id: 'p_bush1', type: 'bush', x: 1054, y: 194, w: 28, h: 16 }),
  Object.freeze({ id: 'p_bush2', type: 'bush', x: 1824, y: 332, w: 28, h: 16 }),
  Object.freeze({ id: 'p_bush3', type: 'bush', x: 1304, y: 576, w: 28, h: 16 }),
  Object.freeze({ id: 'p_bush4', type: 'bush', x: 1624, y: 562, w: 28, h: 16 }),
  Object.freeze({ id: 'p_bush5', type: 'bush', x: 1356, y: 160, w: 28, h: 16 }),
]);

// Sittable lounge & park seating spots
const LOUNGE_SEATS = Object.freeze([
  Object.freeze({ id: 'sofa_0', label: 'sofa', x: 740, y: 522, facing: 'up', standX: 740, standY: 492 }),
  Object.freeze({ id: 'sofa_1', label: 'sofa', x: 780, y: 522, facing: 'up', standX: 780, standY: 492 }),
  Object.freeze({ id: 'bench_0', label: 'bench', x: 138, y: 586, facing: 'up', standX: 138, standY: 556 }),
  Object.freeze({ id: 'bench_1', label: 'bench', x: 182, y: 586, facing: 'up', standX: 182, standY: 556 }),
  Object.freeze({ id: 'park_0', label: 'park bench', x: 1448, y: 276, facing: 'down', standX: 1448, standY: 310 }),
  Object.freeze({ id: 'park_1', label: 'park bench', x: 1488, y: 276, facing: 'down', standX: 1488, standY: 310 }),
]);

export const Config = {
  STORAGE_KEY: 'quizbattle.accounts.v1',
  WORLD: Object.freeze({ width: 1920, height: 640, hallWidth: 960, topWall: 42, parkHorizon: 92, wallMargin: 10 }),
  PLAYER: Object.freeze({ speed: 170, radius: 10 }),
  INTERACT_RANGE: 38,
  DOOR,
  AVATARS: Object.freeze(['boy', 'girl']),
  COLORS: Object.freeze(['#d9534f', '#e8923a', '#e3b82f', '#6aa84f', '#2fa59a', '#4a86c8', '#8e6bbf', '#d96a9a']),
  BOT_COUNT: 6,
  WALLS,
  PROPS,
  LOUNGE_SEATS,
  LOUNGE_SEAT_BY_ID: Object.freeze(Object.fromEntries(LOUNGE_SEATS.map((s) => [s.id, s]))),
  // Canvas text look (names, table labels).
  LOOK: Object.freeze({
    fontFamily: '"Pixelify Sans", system-ui, sans-serif',
    label: Object.freeze({
      size: 13,
      weight: 400,
      spacing: 0.2,
      padX: 6,
      padY: 3,
      plateAlpha: 0.90,
      textAlpha: 1,
    }),
  }),
  // Optional sprites. Missing files fall back to procedural pixel art in Renderer.
  ASSETS: Object.freeze({
    floor_tile: 'assets/floor_tile.png',
    rug: 'assets/rug.png',
    table_1v1: 'assets/table_1v1.png',
    table_2v2: 'assets/table_2v2.png',
    chair: 'assets/chair.png',
    player: 'assets/player.png',
    character_base: 'assets/aistudio/character_base_16x16_f1a87789.png',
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