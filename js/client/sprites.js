import { PALETTE, buildColorRamp } from './palette.js';

const playerCache = new Map();
const propCache = new Map();
const chairCache = new Map();
const tableCache = new Map();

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
 * Generates and caches a 22x28 16-bit RPG-style pixel character sprite.
 * Feet rest at y = 26 (2px margin at bottom for clean alignment).
 */
export function getPlayerSprite(color, facing = 'down', stepFrame = 0, blinking = false, seated = false) {
  const frame = seated ? 0 : stepFrame;
  const key = `${color}|${facing}|${frame}|${blinking ? 1 : 0}|${seated ? 1 : 0}`;
  const cached = playerCache.get(key);
  if (cached) return cached;

  const { c, ctx } = makeCanvas(22, 28);
  const ramp = buildColorRamp(color);
  const { ink, skinBase, skinShadow, skinHi, hairBase, hairHi, bootBase, bootHi, gold } = PALETTE;

  // Vertical offset when seated (tucked slightly lower)
  const sy = seated ? 2 : 0;

  // --- Head outline & silhouette (width 12 centered at x=11 -> x=5..16) ---
  px(ctx, 6, 1 + sy, 10, 1, ink);
  px(ctx, 5, 2 + sy, 12, 11, ink);
  px(ctx, 4, 4 + sy, 14, 7, ink);

  // Hair / Hood crown
  px(ctx, 6, 2 + sy, 10, 4, hairBase);
  px(ctx, 5, 4 + sy, 12, 4, hairBase);
  px(ctx, 7, 2 + sy, 7, 2, hairHi);
  px(ctx, 6, 3 + sy, 2, 1, hairHi);

  // Colored headband / guild ribbon matching player color
  px(ctx, 5, 6 + sy, 12, 1, ramp.mid);
  px(ctx, 6, 6 + sy, 10, 1, ramp.base);
  px(ctx, 10, 6 + sy, 2, 1, gold);

  if (facing === 'up') {
    // Full back of hair
    px(ctx, 5, 7 + sy, 12, 5, hairBase);
    px(ctx, 6, 7 + sy, 10, 2, ramp.dark);
    px(ctx, 7, 8 + sy, 8, 3, hairBase);
    px(ctx, 6, 11 + sy, 10, 1, PALETTE.inkSoft);
  } else if (facing === 'left') {
    // Face on left side
    px(ctx, 5, 7 + sy, 7, 5, skinBase);
    px(ctx, 5, 7 + sy, 3, 2, skinHi);
    px(ctx, 11, 7 + sy, 6, 5, hairBase);
    px(ctx, 10, 8 + sy, 2, 3, hairBase);
    px(ctx, 5, 11 + sy, 6, 1, skinShadow);
    // Eye
    if (blinking) {
      px(ctx, 6, 9 + sy, 3, 1, ink);
    } else {
      px(ctx, 7, 8 + sy, 2, 3, ink);
      px(ctx, 7, 8 + sy, 1, 1, '#ffffff');
    }
  } else if (facing === 'right') {
    // Face on right side
    px(ctx, 10, 7 + sy, 7, 5, skinBase);
    px(ctx, 14, 7 + sy, 3, 2, skinHi);
    px(ctx, 5, 7 + sy, 6, 5, hairBase);
    px(ctx, 10, 8 + sy, 2, 3, hairBase);
    px(ctx, 11, 11 + sy, 6, 1, skinShadow);
    // Eye
    if (blinking) {
      px(ctx, 13, 9 + sy, 3, 1, ink);
    } else {
      px(ctx, 13, 8 + sy, 2, 3, ink);
      px(ctx, 14, 8 + sy, 1, 1, '#ffffff');
    }
  } else {
    // Front face ('down')
    px(ctx, 6, 7 + sy, 10, 5, skinBase);
    px(ctx, 7, 7 + sy, 8, 2, skinHi);
    px(ctx, 6, 11 + sy, 10, 1, skinShadow);
    // Hair sideburns
    px(ctx, 5, 7 + sy, 1, 4, hairBase);
    px(ctx, 16, 7 + sy, 1, 4, hairBase);
    // Subtle cheek blush
    px(ctx, 6, 10 + sy, 1, 1, '#e89d86');
    px(ctx, 15, 10 + sy, 1, 1, '#e89d86');
    // Expressive eyes
    if (blinking) {
      px(ctx, 7, 9 + sy, 2, 1, ink);
      px(ctx, 13, 9 + sy, 2, 1, ink);
    } else {
      px(ctx, 7, 8 + sy, 2, 3, ink);
      px(ctx, 13, 8 + sy, 2, 3, ink);
      px(ctx, 7, 8 + sy, 1, 1, '#ffffff');
      px(ctx, 13, 8 + sy, 1, 1, '#ffffff');
    }
  }

  // --- Torso / Tunic + Cloak (y = 13..21) ---
  px(ctx, 5, 13 + sy, 12, 9, ink);
  px(ctx, 4, 14 + sy, 14, 7, ink);

  // Tunic body with directional shading
  px(ctx, 6, 13 + sy, 10, 8, ramp.base);
  px(ctx, 6, 13 + sy, 10, 2, ramp.hi);
  px(ctx, 6, 19 + sy, 10, 2, ramp.mid);

  if (facing !== 'up') {
    // Cream tunic collar V
    px(ctx, 9, 13 + sy, 4, 2, PALETTE.cream);
    px(ctx, 10, 14 + sy, 2, 2, PALETTE.creamDim);
  } else {
    // Back cape fold
    px(ctx, 7, 14 + sy, 8, 6, ramp.mid);
    px(ctx, 8, 14 + sy, 6, 2, ramp.base);
  }

  // Belt & brass buckle
  px(ctx, 6, 18 + sy, 10, 2, PALETTE.woodDark);
  if (facing !== 'up') {
    px(ctx, 10, 18 + sy, 2, 2, gold);
  }

  // --- Arms (swing opposite legs) ---
  const leftArmY = frame === 1 ? 15 : frame === 2 ? 13 : 14;
  const rightArmY = frame === 1 ? 13 : frame === 2 ? 15 : 14;
  if (facing === 'left') {
    const armShift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    px(ctx, 8 + armShift, 14 + sy, 4, 5, ink);
    px(ctx, 9 + armShift, 14 + sy, 2, 4, ramp.hi);
    px(ctx, 9 + armShift, 18 + sy, 2, 1, skinBase);
  } else if (facing === 'right') {
    const armShift = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    px(ctx, 10 + armShift, 14 + sy, 4, 5, ink);
    px(ctx, 11 + armShift, 14 + sy, 2, 4, ramp.hi);
    px(ctx, 11 + armShift, 18 + sy, 2, 1, skinBase);
  } else {
    // Left arm
    px(ctx, 4, leftArmY + sy, 2, 5, ramp.mid);
    px(ctx, 4, leftArmY + sy, 2, 2, ramp.hi);
    px(ctx, 4, leftArmY + 4 + sy, 2, 2, skinBase);
    // Right arm
    px(ctx, 16, rightArmY + sy, 2, 5, ramp.dark);
    px(ctx, 16, rightArmY + sy, 2, 2, ramp.base);
    px(ctx, 16, rightArmY + 4 + sy, 2, 2, skinShadow);
  }

  // --- Boots / Legs (y = 21..26) ---
  if (seated) {
    // Tucked seated boots
    px(ctx, 6, 21 + sy, 4, 3, ink);
    px(ctx, 12, 21 + sy, 4, 3, ink);
    px(ctx, 7, 21 + sy, 2, 2, bootHi);
    px(ctx, 13, 21 + sy, 2, 2, bootBase);
  } else {
    const lFootY = frame === 1 ? 21 : 22;
    const rFootY = frame === 2 ? 21 : 22;
    // Left boot
    px(ctx, 6, 21, 4, lFootY - 17, ink);
    px(ctx, 7, 21, 2, lFootY - 19, ramp.dark);
    px(ctx, 7, lFootY, 2, 3, bootBase);
    px(ctx, 7, lFootY, 2, 1, bootHi);
    // Right boot
    px(ctx, 12, 21, 4, rFootY - 17, ink);
    px(ctx, 13, 21, 2, rFootY - 19, ramp.dark);
    px(ctx, 13, rFootY, 2, 3, bootBase);
    px(ctx, 13, rFootY, 2, 1, bootHi);
  }

  playerCache.set(key, c);
  return c;
}

/**
 * Baked pixel-art chair sprite (22x22).
 * dir: 'left' (backrest on left, facing right toward table) | 'right' (backrest on right).
 */
export function getChairSprite(dir, state = 'open') {
  const key = `${dir}|${state}`;
  const cached = chairCache.get(key);
  if (cached) return cached;

  const { c, ctx } = makeCanvas(22, 22);
  const { ink, woodDark, woodMid, woodLight, gold, goldLight } = PALETTE;

  // Drop shadow
  px(ctx, 4, 18, 14, 3, 'rgba(36, 22, 14, 0.28)');

  // Outer frame
  const outline = state === 'picked' ? gold : ink;
  px(ctx, 3, 2, 16, 17, outline);

  // Wooden legs
  px(ctx, 4, 15, 3, 3, woodDark);
  px(ctx, 15, 15, 3, 3, woodDark);

  // Seat base
  px(ctx, 4, 4, 14, 12, woodMid);
  // Cushion palette
  const cushionBase = state === 'picked' ? gold : state === 'taken' ? '#8b745d' : '#dfcfa7';
  const cushionHi = state === 'picked' ? goldLight : state === 'taken' ? '#a68d74' : '#f4e7c4';
  const cushionEdge = state === 'picked' ? PALETTE.goldDark : state === 'taken' ? '#635140' : '#b7a175';

  px(ctx, 5, 5, 12, 10, cushionBase);
  px(ctx, 6, 5, 10, 2, cushionHi);
  px(ctx, 5, 13, 12, 2, cushionEdge);

  // Backrest post on outer side
  const bx = dir === 'left' ? 3 : 15;
  px(ctx, bx, 2, 4, 15, outline);
  px(ctx, bx + 1, 3, 2, 13, woodLight);
  px(ctx, bx + 1, 3, 2, 3, PALETTE.woodHi);

  chairCache.set(key, c);
  return c;
}

/**
 * Baked pixel-art table sprite (with beveled walnut top, wood grain, corner brass,
 * parchment/inkwells, and front legs). Center indicator lantern is drawn dynamically.
 */
export function getTableSprite(type, inMatch = false) {
  const key = `${type}|${inMatch ? 1 : 0}`;
  const cached = tableCache.get(key);
  if (cached) return cached;

  const w = 60;
  const h = type === '1v1' ? 44 : 76;
  const pad = 6;
  const { c, ctx } = makeCanvas(w + pad * 2, h + pad * 2 + 6);
  const x = pad;
  const y = pad;
  const { ink, woodDark, woodMid, woodLight, gold, cream, creamDim } = PALETTE;

  // Soft floor shadow
  px(ctx, x - 1, y + 6, w + 4, h + 2, 'rgba(36, 22, 14, 0.34)');

  // Outer silhouette
  px(ctx, x - 2, y - 2, w + 4, h + 6, ink);

  // Front legs & apron
  px(ctx, x + 2, y + h - 2, 7, 5, woodDark);
  px(ctx, x + w - 9, y + h - 2, 7, 5, woodDark);
  px(ctx, x, y + h - 7, w, 7, '#52321d');
  px(ctx, x + 2, y + h - 5, w - 4, 2, '#3d2414');

  // Main tabletop surface
  const topBase = inMatch ? '#8c3f31' : '#8d5d38';
  const topHi = inMatch ? '#ae5443' : '#ad774b';
  const topMid = inMatch ? '#733226' : '#744929';
  px(ctx, x, y, w, h - 6, topBase);
  px(ctx, x + 2, y + 1, w - 4, 3, topHi);
  px(ctx, x, y + h - 9, w, 3, topMid);

  // Beveled inner trim border
  px(ctx, x + 3, y + 4, w - 6, 1, topMid);
  px(ctx, x + 3, y + h - 10, w - 6, 1, topHi);
  px(ctx, x + 3, y + 4, 1, h - 14, topMid);
  px(ctx, x + w - 4, y + 4, 1, h - 14, topMid);

  // Subtle woodgrain streaks
  ctx.fillStyle = 'rgba(54, 30, 14, 0.22)';
  for (let gy = y + 8; gy < y + h - 12; gy += 6) {
    ctx.fillRect(x + 7 + ((gy * 3) % 11), gy, 16, 1);
    ctx.fillRect(x + 30 + ((gy * 5) % 9), gy + 2, 14, 1);
  }

  // Brass corner brackets
  for (const [cx, cy] of [[x + 1, y + 1], [x + w - 5, y + 1], [x + 1, y + h - 11], [x + w - 5, y + h - 11]]) {
    px(ctx, cx, cy, 4, 4, gold);
    px(ctx, cx + 1, cy + 1, 2, 2, PALETTE.goldDark);
  }

  // Miniature quiz parchment cards & inkwells near seat positions
  const seatYs = type === '1v1' ? [y + h / 2 - 4] : [y + 13, y + h - 22];
  for (const sy of seatYs) {
    // Left seat parchment
    px(ctx, x + 6, sy - 4, 9, 7, ink);
    px(ctx, x + 7, sy - 3, 7, 5, cream);
    px(ctx, x + 8, sy - 2, 4, 1, creamDim);
    px(ctx, x + 8, sy, 5, 1, creamDim);
    // Right seat parchment
    px(ctx, x + w - 15, sy - 4, 9, 7, ink);
    px(ctx, x + w - 14, sy - 3, 7, 5, cream);
    px(ctx, x + w - 13, sy - 2, 4, 1, creamDim);
    px(ctx, x + w - 13, sy, 5, 1, creamDim);
  }

  // Center brass pedestal plate for status lantern
  const midX = x + Math.round(w / 2);
  const midY = y + Math.round((h - 6) / 2);
  px(ctx, midX - 9, midY - 7, 18, 14, ink);
  px(ctx, midX - 8, midY - 6, 16, 12, woodDark);
  px(ctx, midX - 7, midY - 5, 14, 10, '#302016');

  tableCache.set(key, { canvas: c, pad });
  return tableCache.get(key);
}

/**
 * Baked detailed pixel-art props (bookshelf, sofa, bench, plant frame 0/1).
 */
export function getPropSprite(type, swayFrame = 0) {
  const key = type === 'plant' ? `${type}|${swayFrame}` : type;
  const cached = propCache.get(key);
  if (cached) return cached;

  if (type === 'bookshelf') {
    const w = 72;
    const h = 36;
    const { c, ctx } = makeCanvas(w, h);
    const { ink, woodDark, woodMid, woodLight, gold, cream } = PALETTE;
    // Drop shadow
    px(ctx, 2, 31, w - 4, 4, 'rgba(36, 22, 14, 0.3)');
    // Frame
    px(ctx, 0, 6, w, 28, ink);
    px(ctx, 2, 7, w - 4, 25, woodMid);
    px(ctx, 2, 7, w - 4, 2, woodLight); // crown molding
    // Two shelf alcoves
    px(ctx, 5, 11, w - 10, 9, '#372113');
    px(ctx, 5, 22, w - 10, 9, '#372113');

    // Diverse colorful books + leaning books + scroll
    const spines = ['#c94c44', '#e8923a', '#e3b82f', '#5d9b47', '#4a86c8', '#8e6bbf', '#38998f'];
    for (let bx = 6, idx = 0; bx < w - 12; bx += 5, idx++) {
      const h1 = 6 + ((idx * 3) % 3);
      px(ctx, bx, 11 + (9 - h1), 4, h1, spines[idx % spines.length]);
      px(ctx, bx, 11 + (9 - h1), 1, h1, 'rgba(255,255,255,0.2)');
      px(ctx, bx + 1, 14, 2, 1, gold);

      if (idx === 5) {
        // Rolled scroll on lower shelf
        px(ctx, bx, 27, 8, 3, cream);
        px(ctx, bx + 3, 27, 2, 3, '#c4503a');
        bx += 4;
      } else {
        const h2 = 6 + ((idx * 5 + 1) % 3);
        px(ctx, bx, 22 + (9 - h2), 4, h2, spines[(idx + 3) % spines.length]);
        px(ctx, bx + 1, 26, 2, 1, 'rgba(255,255,255,0.25)');
      }
    }

    // Top shelf props: stack of books, brass globe, tiny candle
    px(ctx, 8, 2, 13, 5, ink);
    px(ctx, 9, 3, 11, 2, '#4a86c8');
    px(ctx, 10, 5, 10, 2, '#c94c44');

    // Brass globe on right
    px(ctx, w - 20, 0, 9, 8, ink);
    px(ctx, w - 19, 1, 7, 5, '#4a86c8');
    px(ctx, w - 18, 2, 3, 3, '#6aa84f');
    px(ctx, w - 17, 6, 3, 2, gold);

    // Small candlestick
    px(ctx, 34, 2, 4, 5, ink);
    px(ctx, 35, 4, 2, 3, gold);
    px(ctx, 35, 2, 2, 2, '#ffe994');

    propCache.set(key, { canvas: c, ox: w / 2, oy: 24 });
    return propCache.get(key);
  }

  if (type === 'sofa') {
    const w = 102;
    const h = 38;
    const { c, ctx } = makeCanvas(w, h);
    const { ink, woodDark, woodMid, woodLight, crimson, crimsonHi, crimsonDark, gold, cream } = PALETTE;

    // Shadow
    px(ctx, 1, 31, w - 2, 6, 'rgba(36, 22, 14, 0.34)');
    // Main outline
    px(ctx, 1, 3, w - 2, 30, ink);
    // Mahogany armrests & feet
    px(ctx, 3, 5, w - 6, 26, woodMid);
    px(ctx, 3, 5, 7, 25, woodLight);
    px(ctx, w - 10, 5, 7, 25, woodLight);
    px(ctx, 5, 31, 6, 3, woodDark);
    px(ctx, w - 11, 31, 6, 3, woodDark);

    // Seat cushions
    px(ctx, 10, 7, w - 20, 22, crimsonDark);
    const cw = Math.floor((w - 24) / 2);
    px(ctx, 11, 8, cw, 13, crimson);
    px(ctx, 11, 8, cw, 3, crimsonHi);
    px(ctx, 13 + cw, 8, cw, 13, crimson);
    px(ctx, 13 + cw, 8, cw, 3, crimsonHi);

    // Tufted backrest along bottom (since lounge faces up toward room)
    px(ctx, 10, 21, w - 20, 7, crimsonDark);
    px(ctx, 12, 22, w - 24, 3, crimson);
    // Tuft buttons
    for (let tx = 20; tx < w - 20; tx += 14) {
      px(ctx, tx, 23, 2, 2, ink);
    }

    // Gold & cream throw pillows
    px(ctx, 12, 10, 11, 9, ink);
    px(ctx, 13, 11, 9, 7, gold);
    px(ctx, 14, 11, 7, 2, PALETTE.goldLight);

    px(ctx, w - 24, 11, 11, 8, ink);
    px(ctx, w - 23, 12, 9, 6, cream);
    px(ctx, w - 22, 12, 7, 2, PALETTE.creamLight);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 18 });
    return propCache.get(key);
  }

  if (type === 'bench') {
    const w = 86;
    const h = 32;
    const { c, ctx } = makeCanvas(w, h);
    const { ink, woodDark, woodMid, woodLight, woodHi } = PALETTE;

    px(ctx, 2, 25, w - 4, 5, 'rgba(36, 22, 14, 0.3)');
    px(ctx, 1, 2, w - 2, 25, ink);
    px(ctx, 3, 4, w - 6, 21, woodMid);
    // Slatted plank seat
    px(ctx, 5, 5, w - 10, 6, woodLight);
    px(ctx, 6, 5, w - 12, 2, woodHi);
    px(ctx, 5, 12, w - 10, 6, woodLight);
    px(ctx, 6, 12, w - 12, 2, woodHi);
    // Woven center runner
    px(ctx, 25, 5, 36, 13, '#5c7c4e');
    px(ctx, 27, 6, 32, 11, '#719660');
    px(ctx, 28, 7, 30, 1, PALETTE.gold);
    px(ctx, 28, 15, 30, 1, PALETTE.gold);
    // Lower apron & legs
    px(ctx, 5, 19, w - 10, 5, woodDark);
    px(ctx, 6, 24, 6, 3, woodDark);
    px(ctx, w - 12, 24, 6, 3, woodDark);

    propCache.set(key, { canvas: c, ox: w / 2, oy: 15 });
    return propCache.get(key);
  }

  // Potted plant (26x30) with gentle 1px sway on frame 1
  const w = 26;
  const h = 30;
  const { c, ctx } = makeCanvas(w, h);
  const { ink, sage, sageHi, sageDark, gold, creamLight } = PALETTE;
  const sw = swayFrame === 1 ? 1 : 0;

  // Shadow
  px(ctx, 5, 23, 16, 5, 'rgba(36, 22, 14, 0.3)');
  // Terracotta pot
  px(ctx, 6, 15, 14, 11, ink);
  px(ctx, 7, 17, 12, 8, '#a84b36');
  px(ctx, 8, 18, 4, 6, '#c45f46');
  px(ctx, 6, 15, 14, 3, '#cf6a50');
  px(ctx, 7, 15, 12, 1, '#e68b73');

  // Rich layered foliage
  px(ctx, 3 + sw, 4, 20, 13, ink);
  px(ctx, 5 + sw, 2, 16, 13, ink);
  px(ctx, 4 + sw, 6, 18, 9, sageDark);
  px(ctx, 6 + sw, 4, 14, 10, sage);
  px(ctx, 7 + sw, 3, 11, 6, sageHi);
  px(ctx, 9 + sw, 3, 5, 3, '#a7de88');

  // Tiny blossoms
  px(ctx, 7 + sw, 8, 2, 2, gold);
  px(ctx, 16 + sw, 7, 2, 2, creamLight);
  px(ctx, 12 + sw, 11, 2, 2, gold);

  propCache.set(key, { canvas: c, ox: w / 2, oy: 18 });
  return propCache.get(key);
}
