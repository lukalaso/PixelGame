(function (QB) {
  'use strict';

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

  const TABLES = TABLE_DEFS.map((def) => ({
    ...def,
    ...TABLE_SIZE[def.type],
    seats: SEAT_OFFSETS[def.type].map((o) => ({ x: def.x + o.x, y: def.y + o.y })),
  }));

  QB.Config = Object.freeze({
    STORAGE_KEY: 'quizbattle.accounts.v1',
    WORLD: Object.freeze({ width: 960, height: 640 }),
    PLAYER: Object.freeze({ speed: 170, radius: 10 }),
    INTERACT_RANGE: 36,
    COLORS: ['#d9534f', '#e8923a', '#e3b82f', '#6aa84f', '#2fa59a', '#4a86c8', '#8e6bbf', '#d96a9a'],
    BOT_COUNT: 6,
    // Canvas text look (names, table labels). Tweak freely.
    LOOK: {
      // Press Start 2P is drawn on a true 8px grid, so it is razor sharp at 8, 16, 24...
      // (vector-style pixel fonts such as Pixelify Sans always blur a little on canvas).
      fontFamily: '"Press Start 2P", monospace', // swap for any @font-face family from style.css
      label: {
        size: 8,           // keep to multiples of 8 for this font
        weight: 400,
        spacing: 0,        // extra px between letters
        padX: 4, padY: 3,  // padding of the backing plate
        plateAlpha: 0.35,  // 0 = no plate, 1 = solid
        textAlpha: 0.95,
      },
    },
    // Optional sprites. Any file that is missing is skipped and a flat shape is drawn instead.
    ASSETS: {
      floor_tile: 'assets/floor_tile.png',  // 32x32, tiled over the whole lobby
      rug: 'assets/rug.png',                // 192x192, drawn at the spawn area
      table_1v1: 'assets/table_1v1.png',    // 60x44 (matches the table size)
      table_2v2: 'assets/table_2v2.png',    // 60x76
      chair: 'assets/chair.png',            // ~18x18, drawn on each seat
      player: 'assets/player.png',          // ~20x24, feet near the bottom edge
    },
    NET: { latencyMs: 40, tickHz: 20, snapshotEvery: 2, moveSendHz: 15 },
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
  });
})(window.QB = window.QB || {});