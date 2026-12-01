import { PALETTE } from './palette.js';

const propCache = new Map();
const chairCache = new Map();
const tableCache = new Map();
const flameCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/**
 * Authors crisp pixel art on an art-grid (w x h) and upscales cleanly 2x
 * so every sprite shares the unified 2px world-pixel density.
 */
function makePixelSprite2x(artW, artH, drawFn) {
  const { c: raw, ctx: rctx } = makeCanvas(artW, artH);
  const px = (x, y, w, h, color) => {
    rctx.fillStyle = color;
    rctx.fillRect(x, y, w, h);
  };
  const grid = (rows, map, ox = 0, oy = 0) => {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = map[ch];
        if (!col) continue;
        rctx.fillStyle = col;
        rctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  };
  drawFn(rctx, px, grid);
  const { c, ctx } = makeCanvas(artW * 2, artH * 2);
  ctx.drawImage(raw, 0, 0, artW * 2, artH * 2);
  return c;
}

/**
 * Baked 3-frame 2x pixel candle flame sprite (8x12 world px) for sconces & tables.
 */
export function getFlameSprite(tone = 'gold', frame = 0) {
  const key = `${tone}|${frame}`;
  const cached = flameCache.get(key);
  if (cached) return cached;

  const palettes = {
    gold: { outer: '#e87e24', mid: '#ffd35c', core: '#fff9db' },
    green: { outer: '#4b9e44', mid: '#97e36b', core: '#f2ffe0' },
    red: { outer: '#cf4236', mid: '#ff8a63', core: '#fff0cf' },
    slate: { outer: '#614a39', mid: '#8c7058', core: '#c2a78d' },
  };
  const pal = palettes[tone] || palettes.gold;

  const c = makePixelSprite2x(4, 6, (_ctx, px) => {
    const tipX = frame === 1 ? 1 : frame === 2 ? 2 : 1;
    px(1, 3, 2, 2, pal.outer);
    px(tipX, 1, 1, 2, pal.outer);
    px(1, 2, 2, 2, pal.mid);
    px(1, 3, 1, 1, pal.core);
  });

  flameCache.set(key, c);
  return c;
}

/**
 * Baked 4-frame crackling hearth fire sprite (16x12 world px) for the woodstove fireplace.
 */
export function getHearthFireSprite(frame = 0) {
  const key = `hearth|${frame}`;
  const cached = flameCache.get(key);
  if (cached) return cached;

  const frames = [
    [
      '...o....',
      '..oMo.o.',
      '.oMMMoMo',
      'oMMCccMo',
      'oMccccCo',
      '.oooooo.',
    ],
    [
      '....o...',
      '.o.oMo..',
      'oMoMMMo.',
      'oMCcCCMo',
      'occcccMo',
      '.oooooo.',
    ],
    [
      '..o..o..',
      '.oMoMMo.',
      '.oMMMMo.',
      'oMCccCMo',
      'oMccccCo',
      '.oooooo.',
    ],
    [
      '.o......',
      'oMo.oMo.',
      '.oMMMoMo',
      'oMCcCCMo',
      'occcccMo',
      '.oooooo.',
    ],
  ];
  const rows = frames[frame % frames.length];
  const map = {
    o: '#b8381d',
    M: '#ef7626',
    C: '#ffc947',
    c: '#fff7c4',
  };
  const c = makePixelSprite2x(8, 6, (_ctx, _px, grid) => {
    grid(rows, map, 0, 0);
  });
  flameCache.set(key, c);
  return c;
}

/**
 * Richly shaded 16-bit oak ladder-back study chair (28x28 world px, 14x14 art-px @ 2x)
 * with slatted backrest, cushion overhang shadow, 4 distinct legs & olive/cream/gold seat.
 */
export function getChairSprite(dir, state = 'open') {
  const key = `${dir}|${state}`;
  const cached = chairCache.get(key);
  if (cached) return cached;

  const { outline, woodDark, woodMid, woodLight, woodHi, oliveDark, oliveMid, oliveLight, oliveHi, gold, goldLight, goldDark, cream, creamLight, creamDim } = PALETTE;
  const rim = state === 'picked' ? gold : outline;

  const cushion = state === 'picked'
    ? { hi: goldLight, mid: gold, edge: goldDark }
    : state === 'taken'
      ? { hi: '#a38262', mid: '#806044', edge: '#5c422c' }
      : { hi: oliveHi, mid: oliveLight, edge: oliveDark };

  const rawRows = [
    '.ooo..........',
    '.oHo..........',
    '.oMo..oooooo..',
    '.oLoo.oHHHHo..',
    '.oMooomMMMMMoo',
    '.oLooMcCCCCcMo',
    '.oMooMccmmmcMo',
    '.oMooMceeeeemo',
    '.oDooDDDDDDDDo',
    '.oDoooooooooDo',
    '.oDo..oDo..oDo',
    '.oo...oDo..ooo',
    '......ooo.....',
    '..............',
  ];

  const rows = dir === 'right'
    ? rawRows.map((r) => r.split('').reverse().join(''))
    : rawRows;

  const map = {
    o: rim,
    D: woodDark,
    M: woodMid,
    L: woodLight,
    H: woodHi,
    C: state === 'open' ? creamLight : cushion.hi,
    c: state === 'open' ? cream : cushion.hi,
    m: state === 'open' ? creamDim : cushion.mid,
    e: cushion.edge,
  };

  const c = makePixelSprite2x(14, 14, (_ctx, px, grid) => {
    px(2, 10, 10, 2, 'rgba(45, 23, 13, 0.24)');
    px(3, 12, 8, 1, 'rgba(45, 23, 13, 0.14)');
    grid(rows, map, 0, 0);
  });

  chairCache.set(key, c);
  return c;
}

/**
 * Hand-pixeled 2.5D library quiz table with beveled walnut rim, chamfered corners,
 * olive/slate/crimson woven runner, open illustrated trivia books with ink text lines,
 * brass inkwell & quill, and center brass candelabrum.
 */
export function getTableSprite(type, inMatch = false) {
  const key = `${type}|${inMatch ? 1 : 0}`;
  const cached = tableCache.get(key);
  if (cached) return cached;

  const artW = 30;
  const artH = type === '1v1' ? 22 : 38;
  const artPad = 4;
  const {
    outline, woodDark, woodMid, woodLight, woodHi, woodPale,
    oliveDark, oliveMid, oliveLight, oliveHi,
    slateDark, slateMid, slateLight,
    crimsonDark, crimson, crimsonHi,
    gold, goldLight, goldDark, cream, creamLight, creamDim,
  } = PALETTE;

  const c = makePixelSprite2x(artW + artPad * 2, artH + artPad * 2 + 4, (_ctx, px) => {
    const x = artPad;
    const y = artPad;

    // Layered espresso drop shadow
    px(x + 1, y + 4, artW, artH - 1, 'rgba(45, 23, 13, 0.28)');
    px(x + 2, y + artH + 2, artW - 2, 2, 'rgba(45, 23, 13, 0.16)');

    // Turned dark oak legs with subtle highlight edge
    for (const lx of [x + 1, x + artW - 5]) {
      px(lx, y + artH - 2, 4, 4, outline);
      px(lx + 1, y + artH - 2, 2, 3, woodDark);
      px(lx + 1, y + artH - 2, 1, 2, woodMid);
    }

    // Outer chamfered pixel silhouette
    px(x + 2, y, artW - 4, artH, outline);
    px(x, y + 2, artW, artH - 4, outline);
    px(x + 1, y + 1, artW - 2, artH - 2, outline);

    // Front oak apron & mortise shadow + brass corner rivets
    px(x + 1, y + artH - 5, artW - 2, 4, woodDark);
    px(x + 2, y + artH - 4, artW - 4, 2, '#432616');
    px(x + 4, y + artH - 3, 1, 1, goldDark);
    px(x + artW - 5, y + artH - 3, 1, 1, goldDark);

    // Multi-tone beveled cedar/oak tabletop frame
    px(x + 1, y + 1, artW - 2, artH - 6, woodMid);
    px(x + 2, y + 1, artW - 4, 1, woodPale);
    px(x + 2, y + 2, artW - 4, artH - 8, woodLight);
    px(x + 3, y + 2, artW - 6, 1, woodHi);
    px(x + 2, y + artH - 6, artW - 4, 1, woodDark);
    // Subtle corner miter accents
    px(x + 2, y + 2, 1, 1, woodPale);
    px(x + artW - 3, y + 2, 1, 1, woodHi);

    // Woven runner cloth (olive-moss for 1v1, slate-blue for 2v2, rich crimson during match)
    const cloth = inMatch
      ? { edge: crimsonDark, mid: crimson, hi: crimsonHi }
      : type === '1v1'
        ? { edge: oliveDark, mid: oliveMid, hi: oliveHi }
        : { edge: slateDark, mid: slateMid, hi: slateLight };

    px(x + 3, y + 3, artW - 6, artH - 10, cloth.edge);
    px(x + 4, y + 4, artW - 8, artH - 12, cloth.mid);
    px(x + 5, y + 4, artW - 10, 1, cloth.hi);
    // Cream woven stitching & subtle center runner medallion
    px(x + 4, y + 4, artW - 8, 1, creamDim);
    px(x + 4, y + artH - 9, artW - 8, 1, creamDim);
    px(x + 5, y + 5, 1, 1, gold);
    px(x + artW - 6, y + 5, 1, 1, gold);
    px(x + 5, y + artH - 10, 1, 1, gold);
    px(x + artW - 6, y + artH - 10, 1, 1, gold);

    // Open illustrated trivia books & inkwells at each seat
    const seatYs = type === '1v1' ? [y + Math.round((artH - 4) / 2)] : [y + 8, y + artH - 13];
    for (const sy of seatYs) {
      for (const [bx, isLeft] of [[x + 4, true], [x + artW - 10, false]]) {
        px(bx, sy - 2, 6, 5, outline);
        px(bx + 1, sy - 1, 2, 3, creamLight);
        px(bx + 3, sy - 1, 2, 3, cream);
        px(bx + 2, sy - 1, 1, 3, creamDim);
        // Tiny ink line & crimson bookmark ribbon
        px(bx + 1, sy, 1, 1, woodMid);
        px(bx + 4, sy, 1, 1, woodMid);
        px(bx + 3, sy + 2, 1, 1, crimson);
        // Tiny brass inkwell & feather quill next to book
        const qx = isLeft ? bx + 7 : bx - 2;
        px(qx, sy - 2, 1, 1, creamLight);
        px(qx, sy - 1, 1, 1, goldDark);
      }
    }

    // Center ornate brass candelabrum
    const mx = x + Math.round(artW / 2);
    const my = y + Math.round((artH - 4) / 2);
    px(mx - 3, my - 2, 6, 4, outline);
    px(mx - 2, my - 1, 4, 2, goldDark);
    px(mx - 1, my - 1, 2, 1, gold);
    px(mx - 1, my - 3, 2, 3, outline);
    px(mx, my - 2, 1, 2, creamLight);
    px(mx, my - 3, 1, 1, goldLight);
  });

  tableCache.set(key, { canvas: c, pad: artPad * 2 });
  return tableCache.get(key);
}

/**
 * Museum-grade Stardew & Library Pixel Art props at unified 2x scale.
 */
export function getPropSprite(type, swayFrame = 0) {
  const key = type === 'plant' ? `${type}|${swayFrame}` : type;
  const cached = propCache.get(key);
  if (cached) return cached;

  const {
    outline, woodDark, woodMid, woodLight, woodHi, woodPale,
    oliveDark, oliveMid, oliveLight, oliveHi,
    crimson, crimsonHi, crimsonDark,
    gold, goldLight, goldDark,
    cream, creamLight, creamDim,
    sageDark, sage, sageHi,
    stoneDark, stoneMid, stoneLight, stoneHi,
    waterDeep, waterMid, waterLight, waterFoam,
    blossomMid, blossomHi,
  } = PALETTE;

  if (type === 'bookshelf') {
    const artW = 40;
    const artH = 26;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 23, artW - 4, 2, 'rgba(45, 23, 13, 0.28)');
      // Rounded cabinet frame + crown cornice
      px(2, 3, artW - 4, 21, outline);
      px(1, 4, artW - 2, 19, outline);
      px(2, 4, artW - 4, 18, woodMid);
      px(2, 4, artW - 4, 2, woodLight);
      px(3, 4, artW - 6, 1, woodPale);
      px(3, 6, 1, 15, woodLight);
      px(artW - 4, 6, 1, 15, woodLight);

      // Two deep shadowed book alcoves with upper cast shadow
      for (const sy of [7, 13]) {
        px(4, sy, artW - 8, 5, '#30190d');
        px(4, sy, artW - 8, 1, '#241208');
      }
      px(4, 12, artW - 8, 1, woodHi);
      px(4, 18, artW - 8, 1, woodHi);

      const spines = ['#b84239', '#d98838', '#deb43c', '#5d9139', '#487ab5', '#8763ab', '#3f8a7c'];
      // Upper shelf packed with varied books + face-out open books
      for (let bx = 5, idx = 0; bx < artW - 6; bx += 2, idx++) {
        if (idx === 4 || idx === 11) {
          px(bx, 8, 4, 4, creamDim);
          px(bx + 1, 8, 2, 3, creamLight);
          px(bx + 2, 10, 1, 2, crimson);
          bx += 2;
        } else {
          const h1 = 3 + ((idx * 3) % 2);
          px(bx, 12 - h1, 2, h1, spines[idx % spines.length]);
          px(bx, 12 - h1, 1, h1, 'rgba(255,248,220,0.24)');
          if (idx % 3 === 0) px(bx, 10, 2, 1, gold);
        }
      }
      // Second shelf with leaning book & varied spines
      for (let bx = 5, idx = 0; bx < artW - 6; bx += 2, idx++) {
        if (idx === 6) {
          px(bx, 15, 4, 3, cream);
          px(bx + 1, 15, 2, 2, creamLight);
          px(bx + 2, 16, 1, 2, crimson);
          bx += 2;
        } else {
          const h2 = 3 + ((idx * 5 + 1) % 2);
          px(bx, 18 - h2, 2, h2, spines[(idx + 3) % spines.length]);
          px(bx, 18 - h2, 1, 1, 'rgba(255,248,220,0.26)');
        }
      }

      // Three cozy recessed oak drawers with brass knobs (Stardew reference!)
      px(4, 19, artW - 8, 3, woodDark);
      for (let dx = 5; dx <= artW - 14; dx += 11) {
        px(dx, 19, 9, 3, woodMid);
        px(dx + 1, 19, 7, 1, woodLight);
        px(dx + 4, 20, 1, 1, gold);
      }

      // Top shelf collectibles: stacked leather tomes, brass globe & glowing candle + trailing ivy
      px(5, 1, 7, 3, outline);
      px(6, 2, 5, 1, '#487ab5');
      px(6, 3, 5, 1, crimson);
      px(artW - 12, 0, 6, 4, outline);
      px(artW - 11, 1, 4, 2, '#5c94cf');
      px(artW - 10, 1, 2, 1, '#7fc258');
      px(artW - 10, 3, 2, 1, gold);
      px(19, 0, 2, 4, outline);
      px(19, 2, 1, 2, creamLight);
      px(19, 1, 1, 1, goldLight);
      // Trailing ivy sprig on corner
      px(artW - 6, 3, 3, 3, sageDark);
      px(artW - 5, 4, 2, 3, sageHi);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 30 });
    return propCache.get(key);
  }

  if (type === 'woodstove') {
    // Cozy cast-iron hearth stove with chimney pipe & warm mantel (inspired by _hBN6J_2048af77.png row 4 col 6)
    const artW = 18;
    const artH = 24;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 20, 14, 3, 'rgba(45, 23, 13, 0.30)');
      // Tall stovepipe rising behind mantel
      px(7, 0, 4, 7, outline);
      px(8, 0, 2, 7, '#434147');
      px(8, 1, 1, 5, '#68656e');
      // Stone hearth slab & cast-iron legs
      px(1, 19, 16, 4, outline);
      px(2, 20, 14, 2, stoneMid);
      px(3, 20, 12, 1, stoneHi);
      // Warm oak mantel shelf on top of stove
      px(2, 6, 14, 3, outline);
      px(3, 7, 12, 1, woodHi);
      px(4, 7, 10, 1, woodPale);
      // Cast-iron firebox housing
      px(2, 9, 14, 11, outline);
      px(3, 10, 12, 9, '#4c484e');
      px(4, 10, 10, 1, '#736d75');
      // Arched firebox opening (live crackling fire rendered dynamically on top!)
      px(5, 12, 8, 7, '#1f100a');
      px(6, 13, 6, 5, '#3b190d');
      // Tiny brass latch & ash lip
      px(4, 18, 10, 1, '#8c838e');
      px(13, 14, 1, 2, gold);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 32 });
    return propCache.get(key);
  }

  if (type === 'globe') {
    // Ornate antique library terrestrial globe on turned walnut tripod stand (images_1de83d17.jpg)
    const artW = 14;
    const artH = 20;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(3, 17, 8, 2, 'rgba(45, 23, 13, 0.26)');
      // Tripod oak legs + center finial
      px(3, 14, 2, 4, outline);
      px(9, 14, 2, 4, outline);
      px(6, 11, 2, 7, outline);
      px(4, 15, 1, 2, woodMid);
      px(9, 15, 1, 2, woodMid);
      px(6, 12, 2, 5, woodLight);
      px(4, 13, 6, 2, outline);
      px(5, 13, 4, 1, woodHi);
      // Brass meridian cradle ring
      px(2, 3, 10, 9, outline);
      px(3, 2, 8, 10, outline);
      px(3, 4, 8, 7, goldDark);
      // Shaded cerulean ocean & emerald continents
      px(4, 3, 6, 7, '#3f7fb5');
      px(3, 4, 8, 5, '#4b92cc');
      px(4, 4, 3, 2, '#73c0eb');
      px(5, 5, 3, 2, sage);
      px(7, 4, 2, 2, sageHi);
      px(6, 7, 3, 2, sageDark);
      px(4, 4, 1, 1, creamLight); // crisp ocean glint
      // Top brass finial
      px(6, 1, 2, 2, gold);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 28 });
    return propCache.get(key);
  }

  if (type === 'armchair') {
    // Plush olive-moss reading armchair facing EAST toward coffee table (_hBN6J_2048af77.png row 4 col 7)
    const artW = 16;
    const artH = 18;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 14, 12, 3, 'rgba(45, 23, 13, 0.28)');
      // Wooden feet
      px(3, 14, 2, 2, outline);
      px(11, 14, 2, 2, outline);
      // Scrolled armchair silhouette
      px(2, 2, 12, 13, outline);
      px(1, 4, 14, 10, outline);
      // High cushioned backrest on west side (left)
      px(2, 3, 5, 11, oliveDark);
      px(3, 3, 3, 10, oliveMid);
      px(3, 4, 2, 7, oliveHi);
      // Plush seat cushion
      px(6, 5, 7, 7, oliveMid);
      px(7, 5, 5, 2, oliveHi);
      px(7, 7, 5, 4, oliveLight);
      // Rounded south & north armrests
      px(5, 3, 8, 3, oliveMid);
      px(6, 3, 6, 1, oliveHi);
      px(5, 11, 8, 4, oliveDark);
      px(6, 11, 6, 2, oliveMid);
      // Accent cream pillow
      px(6, 6, 3, 4, outline);
      px(7, 7, 1, 2, creamLight);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 22 });
    return propCache.get(key);
  }

  if (type === 'coatrack') {
    // Standing turned cedar coat & scarf rack (_hBN6J_2048af77.png row 4 col 2)
    const artW = 12;
    const artH = 22;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(3, 19, 6, 2, 'rgba(45, 23, 13, 0.25)');
      // Crossed tripod feet
      px(2, 18, 8, 2, outline);
      px(5, 17, 2, 4, outline);
      px(3, 18, 6, 1, woodLight);
      // Central pole + hooks
      px(5, 3, 2, 15, outline);
      px(5, 4, 1, 13, woodHi);
      px(3, 5, 6, 2, outline);
      px(4, 5, 4, 1, woodPale);
      // Cozy crimson scholar scarf & olive hat
      px(3, 1, 5, 3, outline);
      px(4, 2, 3, 1, oliveLight);
      px(2, 6, 3, 7, outline);
      px(3, 7, 1, 5, crimson);
      px(7, 6, 3, 6, outline);
      px(8, 7, 1, 4, crimsonHi);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 34 });
    return propCache.get(key);
  }

  if (type === 'bookstack') {
    // Stacked leatherbound tomes + parchment scroll + brass candle
    const artW = 13;
    const artH = 14;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 11, 9, 2, 'rgba(45, 23, 13, 0.26)');
      // Bottom large olive folio
      px(1, 7, 11, 5, outline);
      px(2, 8, 9, 3, oliveMid);
      px(3, 8, 7, 1, oliveHi);
      px(2, 10, 9, 1, creamDim);
      // Middle crimson tome
      px(2, 4, 9, 4, outline);
      px(3, 5, 7, 2, crimson);
      px(4, 5, 5, 1, crimsonHi);
      px(6, 5, 1, 2, gold);
      // Top cream scroll & candle
      px(3, 2, 6, 3, outline);
      px(4, 3, 4, 1, creamLight);
      px(8, 0, 2, 4, outline);
      px(8, 2, 1, 2, cream);
      px(8, 1, 1, 1, goldLight);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 18 });
    return propCache.get(key);
  }

  if (type === 'coffeeTable') {
    const artW = 26;
    const artH = 16;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 12, artW - 4, 3, 'rgba(45, 23, 13, 0.26)');
      px(2, 13, 3, 2, woodDark);
      px(artW - 5, 13, 3, 2, woodDark);
      px(2, 1, artW - 4, 12, outline);
      px(1, 2, artW - 2, 10, outline);
      px(2, 2, artW - 4, 9, woodLight);
      px(3, 2, artW - 6, 1, woodPale);
      px(3, 3, artW - 6, 1, woodHi);
      px(2, 11, artW - 4, 1, woodDark);
      // Draped cream linen tablecloth
      px(7, 3, 12, 8, creamDim);
      px(8, 3, 10, 7, cream);
      px(9, 4, 8, 5, creamLight);
      px(9, 11, 8, 1, creamDim);
      // Tiny open journal & steaming teacups
      px(10, 5, 6, 4, outline);
      px(11, 6, 2, 2, creamLight);
      px(13, 6, 2, 2, cream);
      px(13, 8, 1, 1, crimson);
      px(4, 4, 3, 3, outline);
      px(5, 5, 1, 1, '#8c4b27');
      px(19, 5, 3, 3, outline);
      px(20, 6, 1, 1, '#8c4b27');
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 16 });
    return propCache.get(key);
  }

  if (type === 'sofa') {
    const artW = 54;
    const artH = 24;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 20, artW - 4, 3, 'rgba(45, 23, 13, 0.28)');
      px(4, 20, 3, 2, outline);
      px(artW - 7, 20, 3, 2, outline);
      px(2, 2, artW - 4, 18, outline);
      px(1, 4, artW - 2, 15, outline);
      // Wood plinth rail & sculpted arms
      px(2, 4, artW - 4, 15, oliveDark);
      px(2, 4, 5, 13, oliveMid);
      px(3, 4, 3, 2, oliveHi);
      px(artW - 7, 4, 5, 13, oliveMid);
      px(artW - 6, 4, 3, 2, oliveHi);
      // 5-shade lush seat cushions facing north
      const cw = 19;
      px(7, 3, cw, 10, oliveMid);
      px(8, 3, cw - 2, 3, oliveHi);
      px(8, 6, cw - 2, 6, oliveLight);
      px(7 + cw + 2, 3, cw, 10, oliveMid);
      px(8 + cw + 2, 3, cw - 2, 3, oliveHi);
      px(8 + cw + 2, 6, cw - 2, 6, oliveLight);
      px(7 + cw, 3, 2, 10, oliveDark);
      // Tufted south backrest with piped welt highlight
      px(7, 13, artW - 14, 6, oliveDark);
      px(8, 13, artW - 16, 4, oliveMid);
      px(9, 13, artW - 18, 1, oliveHi);
      for (let tx = 13; tx < artW - 12; tx += 7) {
        px(tx, 15, 1, 1, outline);
      }
      // Cream & crimson throw pillows
      px(9, 5, 6, 5, outline);
      px(10, 6, 4, 3, cream);
      px(10, 6, 4, 1, creamLight);
      px(artW - 15, 5, 6, 5, outline);
      px(artW - 14, 6, 4, 3, crimson);
      px(artW - 14, 6, 4, 1, crimsonHi);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 24 });
    return propCache.get(key);
  }

  if (type === 'lamp') {
    const artW = 12;
    const artH = 21;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 17, 8, 2, 'rgba(45, 23, 13, 0.25)');
      px(3, 16, 6, 3, outline);
      px(4, 17, 4, 1, goldDark);
      px(5, 7, 2, 10, outline);
      px(5, 7, 1, 10, gold);
      // Pleated cream shade with soft sunlit pleat ribs
      px(2, 1, 8, 6, outline);
      px(1, 2, 10, 5, outline);
      px(2, 2, 8, 4, cream);
      px(3, 2, 5, 3, creamLight);
      px(4, 3, 1, 3, creamDim);
      px(7, 3, 1, 3, creamDim);
      px(2, 6, 8, 1, goldDark);
      px(3, 7, 1, 3, goldDark);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 33 });
    return propCache.get(key);
  }

  if (type === 'lantern') {
    const artW = 10;
    const artH = 19;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 16, 6, 2, 'rgba(30, 48, 22, 0.26)');
      px(3, 15, 4, 3, outline);
      px(4, 16, 2, 1, '#4d5259');
      px(4, 7, 2, 8, outline);
      px(4, 7, 1, 8, '#5f6773');
      px(2, 2, 6, 5, outline);
      px(3, 1, 4, 1, outline);
      px(3, 3, 4, 3, '#ffe182');
      px(4, 3, 2, 2, '#fff9db');
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 30 });
    return propCache.get(key);
  }

  if (type === 'well') {
    // Mossy stone & cedar-shingle Wishing Well for Courtyard Park
    const artW = 20;
    const artH = 24;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 20, 16, 3, 'rgba(26, 48, 18, 0.26)');
      // Circular stone well rim & shaded masonry
      px(2, 12, 16, 10, outline);
      px(1, 14, 18, 7, outline);
      px(2, 14, 16, 6, stoneMid);
      px(3, 13, 14, 3, stoneHi);
      px(4, 14, 12, 2, waterDeep);
      px(5, 14, 8, 1, waterMid);
      px(7, 14, 3, 1, waterLight);
      // Individual stone courses & moss accent
      px(3, 17, 4, 2, stoneDark);
      px(9, 17, 5, 2, stoneLight);
      px(14, 18, 3, 2, sage);
      px(6, 19, 3, 2, sageDark);
      // Oak roof posts & suspended bucket
      px(3, 6, 2, 8, outline);
      px(3, 7, 1, 6, woodLight);
      px(15, 6, 2, 8, outline);
      px(15, 7, 1, 6, woodLight);
      px(9, 7, 2, 6, woodDark);
      px(8, 11, 4, 3, outline);
      px(9, 12, 2, 1, woodHi);
      // Pitched cedar shingle canopy roof
      px(3, 1, 14, 2, outline);
      px(2, 2, 16, 3, outline);
      px(1, 4, 18, 3, outline);
      px(3, 2, 14, 2, '#9e4434');
      px(2, 4, 16, 2, '#b85340');
      px(4, 2, 12, 1, '#cf6b57');
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 34 });
    return propCache.get(key);
  }

  if (type === 'parkBench') {
    const artW = 46;
    const artH = 18;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 14, artW - 4, 3, 'rgba(28, 48, 20, 0.26)');
      px(1, 1, artW - 2, 6, outline);
      px(2, 2, artW - 4, 2, woodLight);
      px(3, 2, artW - 6, 1, woodPale);
      px(2, 5, artW - 4, 1, woodMid);
      px(1, 6, 3, 9, outline);
      px(2, 7, 1, 7, '#4e545c');
      px(artW - 4, 6, 3, 9, outline);
      px(artW - 3, 7, 1, 7, '#4e545c');
      px(4, 7, artW - 8, 7, outline);
      px(5, 8, artW - 10, 2, woodLight);
      px(6, 8, artW - 12, 1, woodHi);
      px(5, 11, artW - 10, 2, woodMid);
      px(9, 9, 1, 1, blossomHi);
      px(11, 11, 1, 1, blossomMid);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 19 });
    return propCache.get(key);
  }

  if (type === 'bench') {
    const artW = 46;
    const artH = 18;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(2, 14, artW - 4, 3, 'rgba(45, 23, 13, 0.26)');
      px(3, 14, 3, 2, outline);
      px(artW - 6, 14, 3, 2, outline);
      px(1, 1, artW - 2, 14, outline);
      px(2, 2, artW - 4, 11, woodLight);
      px(3, 2, artW - 6, 2, woodPale);
      px(2, 12, artW - 4, 2, woodDark);
      px(13, 3, 20, 8, oliveDark);
      px(14, 3, 18, 7, oliveMid);
      px(15, 4, 16, 1, oliveHi);
      px(15, 9, 16, 1, creamDim);
      px(5, 4, 6, 5, outline);
      px(6, 5, 2, 3, creamLight);
      px(8, 5, 2, 3, cream);
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 18 });
    return propCache.get(key);
  }

  if (type === 'signpost') {
    const artW = 14;
    const artH = 18;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(4, 14, 6, 2, 'rgba(28, 48, 20, 0.25)');
      px(6, 2, 2, 13, outline);
      px(6, 3, 1, 11, woodMid);
      px(2, 3, 10, 4, outline);
      px(11, 4, 2, 2, outline);
      px(3, 4, 9, 2, woodLight);
      px(4, 4, 4, 1, cream);
      px(1, 8, 9, 4, outline);
      px(2, 9, 7, 2, woodMid);
      px(4, 9, 4, 1, gold);
      px(4, 13, 2, 2, sageDark);
      px(5, 13, 1, 1, sageHi);
      px(8, 13, 2, 2, sageDark);
      px(9, 13, 1, 1, '#ffd857');
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 28 });
    return propCache.get(key);
  }

  if (type === 'birdbath') {
    const artW = 14;
    const artH = 17;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(3, 14, 8, 2, 'rgba(28, 48, 20, 0.25)');
      px(4, 12, 6, 3, outline);
      px(5, 13, 4, 1, stoneMid);
      px(5, 7, 4, 6, outline);
      px(6, 8, 2, 4, stoneLight);
      px(2, 3, 10, 5, outline);
      px(3, 4, 8, 3, stoneLight);
      px(4, 4, 6, 2, waterMid);
      px(5, 4, 3, 1, waterLight);
      px(7, 4, 1, 1, waterFoam);
      px(3, 1, 3, 2, outline);
      px(4, 2, 1, 1, '#58a3db');
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 25 });
    return propCache.get(key);
  }

  if (type === 'flowerbed') {
    const artW = 26;
    const artH = 14;
    const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
      px(1, 10, artW - 2, 3, 'rgba(28, 48, 20, 0.22)');
      px(1, 4, artW - 2, 8, outline);
      px(2, 5, artW - 4, 6, woodMid);
      px(3, 5, artW - 6, 1, woodPale);
      px(3, 9, artW - 6, 2, woodDark);
      px(3, 6, artW - 6, 3, '#3b2213');
      px(2, 2, artW - 4, 5, sageDark);
      px(3, 2, artW - 6, 4, sage);
      px(4, 2, artW - 8, 2, sageHi);
      for (const [bx, by, col] of [
        [4, 3, '#e35656'], [8, 4, '#ffd147'], [12, 2, '#b67be6'],
        [16, 4, '#ff8cb3'], [20, 3, '#ffd147'], [22, 4, '#62b8f5'],
      ]) {
        px(bx, by, 2, 2, col);
      }
    });
    propCache.set(key, { canvas: c, ox: artW, oy: 18 });
    return propCache.get(key);
  }

  // Potted library rose & foliage ceramic urn (images_1de83d17.jpg & _hBN6J_2048af77.png)
  const artW = 16;
  const artH = 20;
  const c = makePixelSprite2x(artW, artH, (_ctx, px) => {
    const sw = swayFrame === 1 ? 1 : swayFrame === 2 ? -1 : 0;
    px(4, 16, 8, 2, 'rgba(45, 23, 13, 0.25)');
    px(4, 10, 8, 7, outline);
    px(5, 11, 6, 5, cream);
    px(5, 11, 2, 5, creamLight);
    px(9, 11, 2, 5, creamDim);
    px(3, 9, 10, 2, outline);
    px(4, 9, 8, 1, creamLight);
    px(2 + sw, 3, 12, 7, outline);
    px(4 + sw, 1, 8, 8, outline);
    px(3 + sw, 4, 10, 5, sageDark);
    px(4 + sw, 2, 8, 6, sage);
    px(5 + sw, 2, 4, 3, sageHi);
    px(4 + sw, 3, 2, 2, crimson);
    px(4 + sw, 3, 1, 1, crimsonHi);
    px(9 + sw, 4, 2, 2, blossomMid);
    px(9 + sw, 4, 1, 1, blossomHi);
    px(7 + sw, 6, 2, 2, gold);
    px(7 + sw, 6, 1, 1, goldLight);
  });

  propCache.set(key, { canvas: c, ox: artW, oy: 24 });
  return propCache.get(key);
}
