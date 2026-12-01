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

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Baked 3-frame pixel candle flame sprite (8x12) for smooth cozy flicker on sconces, lanterns & tables.
 */
export function getFlameSprite(tone = 'gold', frame = 0) {
  const key = `${tone}|${frame}`;
  const cached = flameCache.get(key);
  if (cached) return cached;

  const palettes = {
    gold: { outer: '#f28c28', mid: '#ffd35c', core: '#fff9d6' },
    green: { outer: '#4b9e44', mid: '#97e36b', core: '#f2ffe0' },
    red: { outer: '#d64538', mid: '#ff8a63', core: '#fff0cf' },
    slate: { outer: '#614a39', mid: '#8c7058', core: '#c2a78d' },
  };
  const pal = palettes[tone] || palettes.gold;
  const { c, ctx } = makeCanvas(8, 12);

  const shift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  px(ctx, 2, 6, 4, 4, pal.outer);
  px(ctx, 3 + shift, 3, 2, 4, pal.outer);
  px(ctx, 3, 5, 2, 4, pal.mid);
  px(ctx, 3 + Math.max(0, shift), 4, 1, 2, pal.mid);
  px(ctx, 3, 6, 2, 2, pal.core);

  flameCache.set(key, c);
  return c;
}

/**
 * Carved cozy wooden armchair (26x26) with curved backrest, padded cushion & floor shadow.
 */
export function getChairSprite(dir, state = 'open') {
  const key = `${dir}|${state}`;
  const cached = chairCache.get(key);
  if (cached) return cached;

  const { c, ctx } = makeCanvas(26, 26);
  const { outline, woodDark, woodMid, woodLight, woodHi, gold, goldLight, goldDark } = PALETTE;

  // Soft pixel shadow ellipse
  px(ctx, 5, 20, 16, 3, 'rgba(32, 18, 10, 0.28)');
  px(ctx, 7, 23, 12, 1, 'rgba(32, 18, 10, 0.16)');

  const rim = state === 'picked' ? gold : outline;

  // Turned legs
  px(ctx, 6, 17, 3, 4, outline);
  px(ctx, 17, 17, 3, 4, outline);
  px(ctx, 7, 17, 1, 3, woodDark);
  px(ctx, 18, 17, 1, 3, woodDark);

  // Rounded oak frame
  px(ctx, 5, 6, 16, 12, rim);
  px(ctx, 6, 5, 14, 14, rim);
  px(ctx, 6, 7, 14, 11, woodMid);
  px(ctx, 7, 16, 12, 2, woodDark);

  // Velvet cushion
  const cushionBase = state === 'picked' ? gold : state === 'taken' ? '#8c694b' : '#e0cca0';
  const cushionHi = state === 'picked' ? goldLight : state === 'taken' ? '#a88160' : '#f9eed0';
  const cushionEdge = state === 'picked' ? goldDark : state === 'taken' ? '#634730' : '#b89e6d';

  px(ctx, 7, 7, 12, 9, cushionBase);
  px(ctx, 8, 7, 10, 2, cushionHi);
  px(ctx, 7, 14, 12, 2, cushionEdge);
  px(ctx, 12, 11, 2, 1, cushionEdge);

  // Carved spindle backrest & top finial
  const bx = dir === 'left' ? 3 : 19;
  px(ctx, bx, 2, 4, 17, rim);
  px(ctx, bx + 1, 3, 2, 15, woodLight);
  px(ctx, bx + 1, 3, 2, 5, woodHi);
  px(ctx, bx + 1, 14, 2, 3, woodDark);
  px(ctx, bx + 1, 2, 2, 1, gold);

  chairCache.set(key, c);
  return c;
}

/**
 * Baked 2.5D library quiz table with inlaid baize cloth, open trivia tomes,
 * brass inkwells, and center brass candle stand.
 */
export function getTableSprite(type, inMatch = false) {
  const key = `${type}|${inMatch ? 1 : 0}`;
  const cached = tableCache.get(key);
  if (cached) return cached;

  const w = 60;
  const h = type === '1v1' ? 44 : 76;
  const pad = 8;
  const { c, ctx } = makeCanvas(w + pad * 2, h + pad * 2 + 8);
  const x = pad;
  const y = pad;
  const { outline, woodDark, woodMid, woodLight, woodHi, gold, goldDark, cream, creamDim, crimson } = PALETTE;

  // Soft floor contact shadow
  px(ctx, x - 1, y + 7, w + 4, h + 2, 'rgba(32, 18, 10, 0.34)');
  px(ctx, x + 2, y + h + 8, w - 2, 2, 'rgba(32, 18, 10, 0.16)');

  // Outer stepped oak outline
  px(ctx, x, y - 2, w, h + 6, outline);
  px(ctx, x - 2, y, w + 4, h + 2, outline);

  // Turned legs & front apron
  px(ctx, x + 2, y + h - 2, 7, 6, outline);
  px(ctx, x + 3, y + h - 2, 5, 5, woodDark);
  px(ctx, x + w - 9, y + h - 2, 7, 6, outline);
  px(ctx, x + w - 8, y + h - 2, 5, 5, woodDark);
  px(ctx, x, y + h - 7, w, 7, '#54331e');
  px(ctx, x + 2, y + h - 5, w - 4, 2, '#3d2414');
  px(ctx, x + 6, y + h - 4, 2, 2, gold);
  px(ctx, x + w - 8, y + h - 4, 2, 2, gold);

  // Beveled walnut rim
  px(ctx, x, y, w, h - 6, '#7e5232');
  px(ctx, x + 2, y, w - 4, 2, woodHi);
  px(ctx, x, y + h - 9, w, 3, woodDark);
  px(ctx, x + 2, y + 2, w - 4, h - 11, woodMid);

  // Inlaid baize felt
  const feltBase = inMatch ? '#7b2c27' : type === '1v1' ? '#365f3d' : '#2d4969';
  const feltHi = inMatch ? '#933932' : type === '1v1' ? '#487a50' : '#3d628a';
  const feltEdge = inMatch ? '#591e1a' : type === '1v1' ? '#26472c' : '#20354d';

  px(ctx, x + 5, y + 5, w - 10, h - 16, goldDark);
  px(ctx, x + 6, y + 6, w - 12, h - 18, feltBase);
  px(ctx, x + 7, y + 7, w - 14, 2, feltHi);
  px(ctx, x + 7, y + h - 14, w - 14, 2, feltEdge);

  // Brass corner brackets
  for (const [cx, cy] of [
    [x + 1, y + 1],
    [x + w - 5, y + 1],
    [x + 1, y + h - 11],
    [x + w - 5, y + h - 11],
  ]) {
    px(ctx, cx, cy, 4, 4, gold);
    px(ctx, cx + 1, cy + 1, 2, 2, goldDark);
  }

  // Open illustrated trivia books at each seat
  const seatYs = type === '1v1' ? [y + Math.round((h - 6) / 2)] : [y + 13, y + h - 22];
  for (const sy of seatYs) {
    px(ctx, x + 7, sy - 4, 11, 8, outline);
    px(ctx, x + 8, sy - 3, 4, 6, cream);
    px(ctx, x + 13, sy - 3, 4, 6, cream);
    px(ctx, x + 12, sy - 3, 1, 6, creamDim);
    px(ctx, x + 9, sy - 1, 2, 1, woodMid);
    px(ctx, x + 9, sy + 1, 2, 1, woodMid);
    px(ctx, x + 14, sy - 1, 2, 1, woodMid);
    px(ctx, x + 15, sy + 2, 1, 3, crimson);

    px(ctx, x + w - 18, sy - 4, 11, 8, outline);
    px(ctx, x + w - 17, sy - 3, 4, 6, cream);
    px(ctx, x + w - 12, sy - 3, 4, 6, cream);
    px(ctx, x + w - 13, sy - 3, 1, 6, creamDim);
    px(ctx, x + w - 16, sy - 1, 2, 1, woodMid);
    px(ctx, x + w - 11, sy - 1, 2, 1, woodMid);
    px(ctx, x + w - 11, sy + 1, 2, 1, woodMid);
  }

  // Center brass candle stand
  const midX = x + Math.round(w / 2);
  const midY = y + Math.round((h - 6) / 2);
  px(ctx, midX - 5, midY - 3, 10, 7, outline);
  px(ctx, midX - 4, midY - 2, 8, 5, goldDark);
  px(ctx, midX - 3, midY - 2, 6, 3, gold);
  px(ctx, midX - 2, midY - 6, 4, 5, outline);
  px(ctx, midX - 1, midY - 5, 2, 4, cream);

  tableCache.set(key, { canvas: c, pad });
  return tableCache.get(key);
}

/**
 * Handcrafted indoor & courtyard furniture props.
 */
export function getPropSprite(type, swayFrame = 0) {
  const key = type === 'plant' ? `${type}|${swayFrame}` : type;
  const cached = propCache.get(key);
  if (cached) return cached;

  const { outline, woodDark, woodMid, woodLight, woodHi, crimson, crimsonHi, crimsonDark, gold, goldLight, cream, creamLight } = PALETTE;

  if (type === 'bookshelf') {
    const w = 78;
    const h = 42;
    const { c, ctx } = makeCanvas(w, h);
    px(ctx, 3, 37, w - 6, 4, 'rgba(32, 18, 10, 0.32)');
    px(ctx, 1, 6, w - 2, 32, outline);
    px(ctx, 2, 7, w - 4, 30, woodMid);
    px(ctx, 2, 7, w - 4, 3, woodLight);
    px(ctx, 3, 7, w - 6, 1, woodHi);
    px(ctx, 3, 10, 3, 25, woodLight);
    px(ctx, w - 6, 10, 3, 25, woodLight);

    px(ctx, 6, 12, w - 12, 10, '#331d11');
    px(ctx, 6, 25, w - 12, 10, '#331d11');

    const spines = ['#c94c44', '#e8923a', '#e3b82f', '#5d9b47', '#4a86c8', '#8e6bbf', '#38998f'];
    for (let bx = 7, idx = 0; bx < w - 12; bx += 5, idx++) {
      const h1 = 6 + ((idx * 3) % 4);
      px(ctx, bx, 12 + (10 - h1), 4, h1, spines[idx % spines.length]);
      px(ctx, bx, 12 + (10 - h1), 1, h1, 'rgba(255,255,255,0.22)');
      px(ctx, bx + 1, 15, 2, 1, gold);

      if (idx === 4) {
        px(ctx, bx, 31, 9, 3, cream);
        px(ctx, bx + 4, 31, 2, 3, crimson);
        px(ctx, bx + 1, 27, 7, 3, cream);
        px(ctx, bx + 4, 27, 2, 3, gold);
        bx += 5;
      } else {
        const h2 = 6 + ((idx * 5 + 1) % 4);
        px(ctx, bx, 25 + (10 - h2), 4, h2, spines[(idx + 3) % spines.length]);
        px(ctx, bx + 1, 29, 2, 1, 'rgba(255,255,255,0.25)');
      }
    }

    // Top shelf collectibles: stacked tomes, glowing candle, brass globe & trailing ivy
    px(ctx, 8, 2, 15, 5, outline);
    px(ctx, 9, 3, 13, 2, '#4a86c8');
    px(ctx, 10, 5, 11, 2, '#c94c44');

    px(ctx, w - 22, 0, 11, 8, outline);
    px(ctx, w - 21, 1, 9, 5, '#4a86c8');
    px(ctx, w - 20, 2, 4, 3, '#6aa84f');
    px(ctx, w - 18, 6, 3, 2, gold);

    // Trailing green ivy vine on right top corner
    px(ctx, w - 10, 4, 6, 5, PALETTE.sageDark);
    px(ctx, w - 9, 5, 4, 4, PALETTE.sage);
    px(ctx, w - 8, 9, 3, 5, PALETTE.sageHi);

    px(ctx, 37, 1, 4, 6, outline);
    px(ctx, 38, 4, 2, 3, gold);
    px(ctx, 38, 2, 2, 2, '#ffe994');

    propCache.set(key, { canvas: c, ox: w / 2, oy: 26 });
    return propCache.get(key);
  }

  if (type === 'coffeeTable') {
    const w = 50;
    const h = 28;
    const { c, ctx } = makeCanvas(w, h);
    // Floor shadow
    px(ctx, 4, 20, w - 8, 6, 'rgba(32, 18, 10, 0.30)');
    // Oak frame
    px(ctx, 2, 2, w - 4, 20, outline);
    px(ctx, 1, 4, w - 2, 16, outline);
    px(ctx, 3, 4, w - 6, 15, woodMid);
    px(ctx, 4, 4, w - 8, 2, woodHi);
    px(ctx, 4, 17, w - 8, 3, woodDark);
    // Cream lace runner & tray
    px(ctx, 16, 6, 18, 11, cream);
    px(ctx, 17, 7, 16, 9, creamLight);
    // Two cozy porcelain teacups & cookie plate
    px(ctx, 8, 8, 6, 6, outline);
    px(ctx, 9, 9, 4, 4, creamLight);
    px(ctx, 10, 10, 2, 2, '#9e5c34');
    px(ctx, 36, 8, 6, 6, outline);
    px(ctx, 37, 9, 4, 4, creamLight);
    px(ctx, 38, 10, 2, 2, '#9e5c34');
    // Tiny open storybook on runner
    px(ctx, 19, 8, 12, 7, outline);
    px(ctx, 20, 9, 4, 5, creamLight);
    px(ctx, 26, 9, 4, 5, creamLight);
    px(ctx, 24, 9, 2, 5, PALETTE.creamDim);
    // Legs
    px(ctx, 5, 21, 5, 4, woodDark);
    px(ctx, w - 10, 21, 5, 4, woodDark);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 14 });
    return propCache.get(key);
  }

  if (type === 'sofa') {
    const w = 110;
    const h = 44;
    const { c, ctx } = makeCanvas(w, h);
    // Soft shadow
    px(ctx, 2, 33, w - 4, 7, 'rgba(32, 18, 10, 0.32)');
    // Silhouette
    px(ctx, 2, 3, w - 4, 33, outline);
    px(ctx, 1, 5, w - 2, 29, outline);
    // Scrolled mahogany frame & armrests
    px(ctx, 3, 5, w - 6, 29, woodMid);
    px(ctx, 3, 5, 8, 27, woodLight);
    px(ctx, 4, 6, 6, 2, woodHi);
    px(ctx, w - 11, 5, 8, 27, woodLight);
    px(ctx, w - 10, 6, 6, 2, woodHi);
    px(ctx, 6, 34, 6, 4, woodDark);
    px(ctx, w - 12, 34, 6, 4, woodDark);

    // Cushions (north-facing plush velvet Chesterfield)
    px(ctx, 11, 7, w - 22, 24, crimsonDark);
    const cw = Math.floor((w - 26) / 2);
    px(ctx, 12, 8, cw, 14, crimson);
    px(ctx, 12, 8, cw, 3, crimsonHi);
    px(ctx, 14 + cw, 8, cw, 14, crimson);
    px(ctx, 14 + cw, 8, cw, 3, crimsonHi);

    // Tufted lower backrest along south edge
    px(ctx, 11, 22, w - 22, 9, crimsonDark);
    px(ctx, 13, 23, w - 26, 5, crimson);
    px(ctx, 13, 23, w - 26, 1, crimsonHi);
    for (let tx = 21; tx < w - 21; tx += 14) {
      px(ctx, tx, 25, 2, 2, outline);
    }

    // Gold & cream throw pillows
    px(ctx, 14, 10, 12, 10, outline);
    px(ctx, 15, 11, 10, 8, gold);
    px(ctx, 16, 11, 8, 2, goldLight);
    px(ctx, 19, 14, 2, 2, crimson);

    px(ctx, w - 26, 11, 12, 9, outline);
    px(ctx, w - 25, 12, 10, 7, cream);
    px(ctx, w - 24, 12, 8, 2, creamLight);
    px(ctx, w - 21, 15, 2, 2, gold);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 20 });
    return propCache.get(key);
  }

  if (type === 'lamp') {
    const w = 22;
    const h = 38;
    const { c, ctx } = makeCanvas(w, h);
    px(ctx, 5, 31, 12, 4, 'rgba(32, 18, 10, 0.30)');
    px(ctx, 6, 28, 10, 5, outline);
    px(ctx, 7, 29, 8, 3, PALETTE.goldDark);
    px(ctx, 9, 12, 4, 17, outline);
    px(ctx, 10, 13, 2, 15, gold);
    // Warm pleated fabric shade
    px(ctx, 3, 2, 16, 11, outline);
    px(ctx, 4, 3, 14, 9, '#ffe394');
    px(ctx, 6, 4, 10, 5, '#fff9df');
    px(ctx, 4, 11, 14, 1, PALETTE.goldDark);
    propCache.set(key, { canvas: c, ox: w / 2, oy: 29 });
    return propCache.get(key);
  }

  if (type === 'lantern') {
    const w = 20;
    const h = 38;
    const { c, ctx } = makeCanvas(w, h);
    px(ctx, 5, 32, 10, 4, 'rgba(24, 36, 18, 0.30)');
    // Wrought-iron post
    px(ctx, 6, 29, 8, 5, outline);
    px(ctx, 7, 30, 6, 3, '#3c4047');
    px(ctx, 8, 13, 4, 17, outline);
    px(ctx, 9, 14, 2, 15, '#59606b');
    // Lantern cap & glass
    px(ctx, 4, 3, 12, 11, outline);
    px(ctx, 6, 1, 8, 3, outline);
    px(ctx, 7, 2, 6, 2, '#59606b');
    px(ctx, 5, 5, 10, 8, '#ffd976');
    px(ctx, 7, 6, 6, 5, '#fff9d8');
    propCache.set(key, { canvas: c, ox: w / 2, oy: 30 });
    return propCache.get(key);
  }

  if (type === 'parkBench') {
    const w = 92;
    const h = 36;
    const { c, ctx } = makeCanvas(w, h);
    px(ctx, 3, 28, w - 6, 5, 'rgba(24, 40, 18, 0.28)');
    // Backrest along north edge (south-facing bench overlooking pond!)
    px(ctx, 2, 2, w - 4, 12, outline);
    px(ctx, 4, 4, w - 8, 4, woodLight);
    px(ctx, 5, 4, w - 10, 1, woodHi);
    px(ctx, 4, 9, w - 8, 4, woodMid);
    // Wrought iron armrests & scroll legs
    px(ctx, 2, 11, 6, 18, outline);
    px(ctx, 3, 12, 4, 15, '#4c5259');
    px(ctx, w - 8, 11, 6, 18, outline);
    px(ctx, w - 7, 12, 4, 15, '#4c5259');
    // Slatted seat planks
    px(ctx, 7, 14, w - 14, 13, outline);
    px(ctx, 8, 15, w - 16, 5, woodLight);
    px(ctx, 9, 15, w - 18, 2, woodHi);
    px(ctx, 8, 21, w - 16, 4, woodMid);
    // Tiny fallen pink cherry blossom petals on bench corner
    px(ctx, 16, 17, 2, 2, PALETTE.blossomHi);
    px(ctx, 20, 22, 2, 1, PALETTE.blossomMid);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 19 });
    return propCache.get(key);
  }

  if (type === 'bench') {
    const w = 90;
    const h = 34;
    const { c, ctx } = makeCanvas(w, h);
    px(ctx, 2, 26, w - 4, 5, 'rgba(32, 18, 10, 0.30)');
    px(ctx, 1, 2, w - 2, 26, outline);
    px(ctx, 3, 4, w - 6, 22, woodMid);
    px(ctx, 5, 5, w - 10, 7, woodLight);
    px(ctx, 6, 5, w - 12, 2, woodHi);
    px(ctx, 5, 13, w - 10, 6, woodLight);
    px(ctx, 6, 13, w - 12, 2, woodHi);
    // Woven emerald tapestry cushion
    px(ctx, 26, 5, 38, 14, '#4c7042');
    px(ctx, 28, 6, 34, 12, '#628a54');
    px(ctx, 29, 7, 32, 1, gold);
    px(ctx, 29, 16, 32, 1, gold);
    // Open study book on left end
    px(ctx, 10, 7, 11, 8, outline);
    px(ctx, 11, 8, 4, 6, cream);
    px(ctx, 16, 8, 4, 6, cream);
    px(ctx, 5, 20, w - 10, 5, woodDark);
    px(ctx, 6, 25, 6, 4, woodDark);
    px(ctx, w - 12, 25, 6, 4, woodDark);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 16 });
    return propCache.get(key);
  }

  // Potted indoor fern / plant with gentle 3-frame sway
  const w = 28;
  const h = 34;
  const { c, ctx } = makeCanvas(w, h);
  const { sage, sageHi, sageDark } = PALETTE;
  const sw = swayFrame === 1 ? 1 : swayFrame === 2 ? -1 : 0;

  px(ctx, 6, 27, 16, 4, 'rgba(32, 18, 10, 0.28)');
  px(ctx, 7, 18, 14, 12, outline);
  px(ctx, 8, 20, 12, 9, '#a64a35');
  px(ctx, 9, 21, 4, 7, '#c76148');
  px(ctx, 6, 17, 16, 4, outline);
  px(ctx, 7, 18, 14, 2, '#d87055');
  px(ctx, 8, 18, 12, 1, '#ee947c');

  px(ctx, 3 + sw, 6, 22, 12, outline);
  px(ctx, 6 + sw, 2, 16, 14, outline);
  px(ctx, 4 + sw, 7, 20, 9, sageDark);
  px(ctx, 6 + sw, 4, 16, 11, sage);
  px(ctx, 8 + sw, 3, 11, 6, sageHi);
  px(ctx, 10 + sw, 3, 5, 3, '#b5e895');

  px(ctx, 7 + sw, 10, 2, 2, gold);
  px(ctx, 18 + sw, 8, 2, 2, creamLight);
  px(ctx, 13 + sw, 12, 2, 2, gold);

  propCache.set(key, { canvas: c, ox: w / 2, oy: 20 });
  return propCache.get(key);
}
