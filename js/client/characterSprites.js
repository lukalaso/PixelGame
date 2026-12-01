import { Assets } from './assets.js';
import { PALETTE, buildColorRamp, shadeColor } from './palette.js';

const spriteCache = new Map();

export function clearCharacterSpriteCache() {
  spriteCache.clear();
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function paintGrid(ctx, rows, map, ox = 0, oy = 0) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = map[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function mirrorRows(rows) {
  return rows.map((r) => r.split('').reverse().join(''));
}

// Exact 16x16 per-cell base frames from /assets/aistudio/character_base_16x16_f1a87789.png
// (used synchronously until the PNG sheet finishes loading, producing identical pixels).
const BASE_DOWN_STEP1 = [
  '................',
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...ossossosso...',
  '...ossossosso...',
  '...osssssssso...',
  '....ossssssoso..',
  '...osooooooosso.',
  '..osssssssssosso',
  '..ossssssssooo..',
  '..ossossssso....',
  '...oosssssso....',
  '.....oooosso....',
  '.........oo.....',
];

const BASE_UP_STEP1 = [
  '................',
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssssso...',
  '..ososssssso....',
  '..osoooooooso...',
  '..oosssssssso...',
  '....osssssosso..',
  '....ossssssoo...',
  '....osssooo.....',
  '....osso........',
  '.....oo.........',
];

const BASE_RIGHT_IDLE = [
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssosso...',
  '...osssssosso...',
  '...osssssssso...',
  '....osssssso....',
  '.....oooooo.....',
  '....ossssso.....',
  '....ossosso.....',
  '....ossosso.....',
  '.....oosso......',
  '......osso......',
  '......oooo......',
  '................',
];

const BASE_RIGHT_STEP1 = [
  '................',
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssosso...',
  '...osssssosso...',
  '...osssssssso...',
  '....osssssso....',
  '.....ooooooo....',
  '....ossssssso...',
  '....ossssssso...',
  '....osssssoo....',
  '...osssssssso...',
  '....ossoosso....',
  '.....oo..oo.....',
];

const BASE_RIGHT_STEP2 = [
  '................',
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssosso...',
  '...osssssosso...',
  '...osssssssso...',
  '....osssssso....',
  '....ooooooo.....',
  '...ossssssso....',
  '...ossssssso....',
  '....oossssso....',
  '...osssssssso...',
  '....ossoosso....',
  '.....oo..oo.....',
];

const BASE = {
  down: [
    [
      '.....oooooo.....',
      '....osssssso....',
      '...osssssssso...',
      '...osssssssso...',
      '...ossossosso...',
      '...ossossosso...',
      '...osssssssso...',
      '....osssssso....',
      '...osooooooso...',
      '..osssssssssso..',
      '..ossossssosso..',
      '...oossssssoo...',
      '....osssssso....',
      '....ossoosso....',
      '.....oo..oo.....',
      '................',
    ],
    BASE_DOWN_STEP1,
    mirrorRows(BASE_DOWN_STEP1),
  ],
  up: [
    [
      '.....oooooo.....',
      '....osssssso....',
      '...osssssssso...',
      '...osssssssso...',
      '...osssssssso...',
      '...osssssssso...',
      '...osssssssso...',
      '....osssssso....',
      '...osooooooso...',
      '..osssssssssso..',
      '..osssssssssso..',
      '...oossssssoo...',
      '....osssssso....',
      '....ossoosso....',
      '.....oo..oo.....',
      '................',
    ],
    BASE_UP_STEP1,
    mirrorRows(BASE_UP_STEP1),
  ],
  right: [BASE_RIGHT_IDLE, BASE_RIGHT_STEP1, BASE_RIGHT_STEP2],
  left: [
    mirrorRows(BASE_RIGHT_IDLE),
    mirrorRows(BASE_RIGHT_STEP2),
    mirrorRows(BASE_RIGHT_STEP1),
  ],
};

// Sheet layout in character_base_16x16_f1a87789.png: rows = down, up, right, left; cols = 0(idle), 1(step1), 3(step2)
const SHEET_ROW = { down: 0, up: 1, right: 2, left: 3 };
const SHEET_COL = [0, 1, 3];

function paintBaseCell(ctx, facing, frame, seated, basePalette) {
  const dy = seated ? 1 : 0;
  const sheet = Assets.get('character_base');
  if (sheet && sheet.width >= 64 && sheet.height >= 64) {
    const col = SHEET_COL[frame] ?? 0;
    const row = SHEET_ROW[facing] ?? 0;
    ctx.drawImage(sheet, col * 16, row * 16, 16, 16, 0, dy, 16, 16 - dy);
    return;
  }
  const grid = BASE[facing]?.[frame] || BASE.down[0];
  paintGrid(ctx, dy ? grid.slice(0, 16 - dy) : grid, basePalette, 0, dy);
}

/**
 * Crisp 16x16 character sprites ('boy' | 'girl') built directly onto the
 * /assets/aistudio/character_base_16x16_f1a87789.png base with hair, blush,
 * outfit colors, pants/skirt, and boots. Upscaled 2x (32x32) in world view.
 */
export function getCharacterSprite(
  avatar = 'boy',
  color = '#d9534f',
  facing = 'down',
  stepFrame = 0,
  blinking = false,
  seated = false,
) {
  const kind = avatar === 'girl' ? 'girl' : 'boy';
  const frame = seated ? 0 : stepFrame;
  const key = `${kind}|${color}|${facing}|${frame}|${blinking ? 1 : 0}|${seated ? 1 : 0}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const { c, ctx } = makeCanvas(16, 16);
  const ramp = buildColorRamp(color);
  const trimHi = shadeColor(color, 0.45);

  const P = {
    o: '#000000',
    s: '#f6bb94',
    d: '#d48d66',
    r: '#f0867e',
    g: PALETTE.gold,
    c: '#fff7e8',
    l: '#5c3722',
    P: '#4a5a75',
    p: '#354157',
    b: '#4a2b1b',
    B: '#73472e',
    1: ramp.dark,
    2: ramp.mid,
    3: ramp.base,
    4: ramp.hi,
    5: trimHi,
    m: kind === 'girl' ? '#63281b' : '#4f2c18',
    h: kind === 'girl' ? '#99432d' : '#7a4526',
    H: kind === 'girl' ? '#cf6c4c' : '#ab6a3e',
  };

  paintBaseCell(ctx, facing, frame, seated, P);

  const dy = seated ? 1 : 0;
  if (kind === 'girl') {
    drawGirlOverlay(ctx, P, facing, frame, blinking, seated, dy);
  } else {
    drawBoyOverlay(ctx, P, facing, frame, blinking, seated, dy);
  }

  spriteCache.set(key, c);
  return c;
}

const BOY_HEAD_DOWN = [
  '....oooooooo....',
  '...ooHHHHHHoo...',
  '..oHHhhhhhhHHo..',
  '..ohhhsshhssho..',
  '..oh........ho..',
  '................',
  '.....r....r.....',
];

const GIRL_HEAD_DOWN = [
  '....ooooooooo...',
  '...ooHHHHH4g4o..',
  '..oHHhhhhhH44o..',
  '..ohhhsshhssho..',
  '..oh........ho..',
  '..oh........ho..',
  '..oh.r....r.ho..',
  '..oho......oho..',
];

const BOY_HEAD_RIGHT = [
  '....oooooooo....',
  '...ooHHHHHHoo...',
  '..oHHhhhhhhHHo..',
  '..ohhhhhhhssho..',
  '..ohhhhhs.......',
  '..ohhhhhs.......',
  '..ommmhsr.......',
  '...oomm.........',
];

const GIRL_HEAD_RIGHT = [
  '...ooooooooo....',
  '..o4g4HHHHHoo...',
  '..o44hhhhhhHHo..',
  '..ohhhhhhhssho..',
  '..ohhhhhs.......',
  '..ohhhhhs.......',
  '..ohhhhssr......',
  '..ohmmh.........',
];

function drawBlink(ctx, P, facing, yOff) {
  if (facing === 'up') return;
  const rows = facing === 'down'
    ? ['......s..s......', '......d..d......']
    : facing === 'right'
      ? ['.........s......', '.........d......']
      : ['......s.........', '......d.........'];
  paintGrid(ctx, rows, P, 0, 4 + yOff);
}

function drawBoyOverlay(ctx, P, facing, frame, blinking, seated, dy) {
  const hy = (frame === 0 ? 0 : 1) + dy;

  if (facing === 'up') {
    paintGrid(ctx, [
      '....oooooooo....',
      '...ooHHHHHHoo...',
      '..oHHhhhhhhHHo..',
      '..ohhhhhhhhhho..',
      '..ohhhmmhhmmho..',
      '..ohmmmmmmmmho..',
      '..oommmmmmmmoo..',
      '...oooooooooo...',
    ], P, 0, hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '....4......4....',
        '...4433333344...',
        '...2233333322...',
        '.....1llll1.....',
        '.....PPPPPP.....',
        '.....BB..BB.....',
      ], P, 0, 8 + dy);
    } else {
      const step1 = [
        '...4.......4....',
        '...443333334....',
        '.....333333.....',
        '.....1llll1.....',
        '.....PPPPP......',
        '.....BB.PP......',
        '.....BB.........',
      ];
      paintGrid(ctx, frame === 2 ? mirrorRows(step1) : step1, P, 0, 9);
    }
  } else if (facing === 'left' || facing === 'right') {
    paintGrid(ctx, facing === 'left' ? mirrorRows(BOY_HEAD_RIGHT) : BOY_HEAD_RIGHT, P, 0, hy);
    if (blinking) drawBlink(ctx, P, facing, hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '.....44333......',
        '.....34.33......',
        '.....2s.12......',
        '.......PP.......',
        '.......BB.......',
      ], P, 0, 9 + dy);
    } else {
      const rows = frame === 1 ? [
        '.....443333.....',
        '.....34s122.....',
        '.....PPPP.......',
        '....PPPPPPPP....',
        '.....BB..BB.....',
      ] : [
        '....443333......',
        '....34s122......',
        '.....PPPP.......',
        '....PPPPPPPP....',
        '.....BB..BB.....',
      ];
      paintGrid(ctx, facing === 'left' ? mirrorRows(rows) : rows, P, 0, 10);
    }
  } else {
    paintGrid(ctx, BOY_HEAD_DOWN, P, 0, hy);
    if (blinking) drawBlink(ctx, P, 'down', hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '....4......4....',
        '...4433cc3344...',
        '.....333333.....',
        '.....1llll1.....',
        '.....PPPPPP.....',
        '.....BB..BB.....',
      ], P, 0, 8 + dy);
    } else {
      const step1 = [
        '....4.......4...',
        '...4433cc334....',
        '....2333333.....',
        '......1lll1.....',
        '.....BB.PPP.....',
        '.........BB.....',
      ];
      paintGrid(ctx, frame === 2 ? mirrorRows(step1) : step1, P, 0, 9);
    }
  }

  if (seated) {
    ctx.clearRect(0, 13, 16, 3);
    paintGrid(ctx, [
      '....oBBooBBo....',
      '.....oo..oo.....',
    ], P, 0, 13);
  }
}

function drawGirlOverlay(ctx, P, facing, frame, blinking, seated, dy) {
  const hy = (frame === 0 ? 0 : 1) + dy;

  if (facing === 'up') {
    paintGrid(ctx, [
      '....ooooooooo...',
      '...ooHHHHH4g4o..',
      '..oHHhhhhhH44o..',
      '..ohhhhhhhhhhho.',
      '..ohhhmmhhmmhho.',
      '..ohhhhhhhhhhho.',
      '..ohhhhhhhhhhho.',
      '..oohmmmmmmhhoo.',
    ], P, 0, hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '..oohmmmmmmhhoo.',
        '..occ333333cco..',
        '...2233333322...',
        '.....122221.....',
        '...o34333343o...',
        '....oBBooBBo....',
      ], P, 0, 8 + dy);
    } else {
      const step1 = [
        '..oohmmmmmmhhoo.',
        '...cc333333c....',
        '.....333333.....',
        '.....122221.....',
        '....o34333o.....',
        '.....BB.55......',
        '.....BB.........',
      ];
      paintGrid(ctx, frame === 2 ? mirrorRows(step1) : step1, P, 0, 8);
    }
  } else if (facing === 'left' || facing === 'right') {
    paintGrid(ctx, facing === 'left' ? mirrorRows(GIRL_HEAD_RIGHT) : GIRL_HEAD_RIGHT, P, 0, hy);
    if (blinking) drawBlink(ctx, P, facing, hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '..ohmo..........',
        '..ooho33c.......',
        '.....2c.33......',
        '....o3s.13o.....',
        '....o35553o.....',
        '.......BB.......',
      ], P, 0, 8 + dy);
    } else {
      const rows = [
        '..ohmo..........',
        '..ooh...........',
        '.....cc3333.....',
        '.....2s1222.....',
        '....o35333o.....',
        '....o555555o....',
        '.....BB..BB.....',
      ];
      paintGrid(ctx, facing === 'left' ? mirrorRows(rows) : rows, P, 0, 8);
    }
  } else {
    paintGrid(ctx, GIRL_HEAD_DOWN, P, 0, hy);
    if (blinking) drawBlink(ctx, P, 'down', hy);

    if (frame === 0) {
      paintGrid(ctx, [
        '..ooho....ohoo..',
        '...cc33cc33cc...',
        '.....33gg33.....',
        '.....122221.....',
        '...o35333353o...',
        '....oBBooBBo....',
      ], P, 0, 8 + dy);
    } else {
      const step1 = [
        '..oho.......o...',
        '..ooc.......c...',
        '...cc33gg33c....',
        '....1222221.....',
        '......35333.....',
        '.....BB.555.....',
        '.........BB.....',
      ];
      paintGrid(ctx, frame === 2 ? mirrorRows(step1) : step1, P, 0, 8);
    }
  }

  if (seated) {
    ctx.clearRect(0, 13, 16, 3);
    paintGrid(ctx, [
      '....oBBooBBo....',
      '.....oo..oo.....',
    ], P, 0, 13);
  }
}

/**
 * Draws an upscaled pixel-crisp live preview of a Boy or Girl character onto a DOM preview canvas.
 */
export function drawCharacterPreview(canvas, avatar, color, frame = 0, blinking = false) {
  if (!canvas) return;
  const sprite = getCharacterSprite(avatar, color, 'down', frame, blinking, false);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const scale = Math.max(1, Math.floor(Math.min(canvas.width / sprite.width, canvas.height / sprite.height)));
  const dw = sprite.width * scale;
  const dh = sprite.height * scale;
  const dx = Math.round((canvas.width - dw) / 2);
  const dy = Math.round((canvas.height - dh) / 2);
  ctx.fillStyle = 'rgba(36, 22, 14, 0.18)';
  ctx.fillRect(dx + Math.round(dw * 0.25), dy + dh - scale * 2, Math.round(dw * 0.5), scale * 2);
  ctx.drawImage(sprite, dx, dy, dw, dh);
}
