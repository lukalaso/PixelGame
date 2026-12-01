import { Config } from '../shared/config.js';
import { Assets } from './assets.js';
import { PALETTE } from './palette.js';
import { drawParkGround } from './parkArt.js';

export const WINDOWS = Object.freeze([196, 616]);
export const SCONCES = Object.freeze([122, 256, 560, 818]);
export const CLOCK_POS = Object.freeze({ x: 396, y: 15 });

const {
  ink, cream, creamLight, creamDim,
  woodDark, woodMid, woodLight, woodHi,
  oliveDark, oliveMid, oliveLight,
  slateDark, slateMid,
  gold, goldDark,
  crimson, crimsonHi, crimsonDark,
  floorBase,
} = PALETTE;

/**
 * Bakes the static 1920x640 world environment onto an offscreen canvas on a unified 2x pixel grid:
 * - Left (0..960): Warm honey-cedar library hall with soft-contrast floorboards,
 *   Stardew-style fringed rugs, carved study-rail trim, grand grandfather clock,
 *   sunlit leaded windows, brass sconces, hearth stone surround & oak east doorway.
 * - Right (960..1920): Crisp 2x pixel Courtyard Park with golden morning sky, valley horizon,
 *   meadow, limestone flagstones & Tudor cottage exterior wall.
 */
export function buildHallCanvas() {
  const { width, height, hallWidth, topWall, wallMargin } = Config.WORLD;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;

  const tile = 32;
  const tileImg = Assets.get('floor_tile');
  if (tileImg) {
    for (let y = 0; y < height; y += tile) {
      for (let x = 0; x < hallWidth; x += tile) {
        g.drawImage(tileImg, x, y, tile, tile);
      }
    }
  } else {
    drawCedarFloorboards(g, hallWidth, height);
  }

  // Soft sunlit floor bounce pools beneath north windows
  for (const wx of WINDOWS) {
    const pool = g.createRadialGradient(wx + 32, topWall + 82, 8, wx + 32, topWall + 86, 102);
    pool.addColorStop(0, 'rgba(255, 240, 178, 0.24)');
    pool.addColorStop(0.55, 'rgba(255, 224, 146, 0.10)');
    pool.addColorStop(1, 'rgba(255, 224, 146, 0)');
    g.fillStyle = pool;
    g.fillRect(wx - 74, topWall, 210, 190);
  }

  // Subtle warm transom light spill near the indoor east doorway (x=950, y=316)
  const doorPool = g.createRadialGradient(hallWidth - 18, 316, 8, hallWidth - 36, 316, 88);
  doorPool.addColorStop(0, 'rgba(255, 243, 184, 0.22)');
  doorPool.addColorStop(1, 'rgba(255, 228, 156, 0)');
  g.fillStyle = doorPool;
  g.fillRect(hallWidth - 134, 220, 128, 194);

  // Cozy Olive-Moss 1v1 runner & Slate-Blue 2v2 study carpet
  drawOrnateRug(g, 76, 80, 168, 442, oliveDark, creamDim, oliveMid, 'tb', 3);
  drawOrnateRug(g, 372, 74, 176, 496, slateDark, creamDim, slateMid, 'tb', 3);

  // Carved oak border rails framing the grand central crimson library carpet (images_1de83d17.jpg)
  drawStudyFloorTrim(g, 678, 242, 180, 148);

  // Grand Spawn Crimson & Gold Library Carpet leading toward the courtyard door
  const rug = Assets.get('rug');
  if (rug) {
    g.drawImage(rug, 684, 242);
  } else {
    drawOrnateRug(g, 678, 242, 180, 148, crimsonDark, gold, crimson, 'lr', 0);
    drawGuildCarpetEmblem(g, 768, 316);
  }

  // Cozy woven striped kilim rug under Reading Lounge sofa, armchair & coffee table
  drawWovenStripedRug(g, 656, 426, 214, 142);

  // Flagstone hearth apron under the cast-iron woodstove (x=914, y=468)
  drawHearthStonePad(g, 892, 446, 56, 48);

  // Rich crimson-and-gold fringed welcome mat right inside the east courtyard door
  drawOrnateRug(g, hallWidth - 40, 276, 28, 80, crimsonDark, gold, crimson, 'lr', 1);

  drawRoomWalls(g, hallWidth, height, topWall, wallMargin);

  // Subtle cozy indoor corner vignette inside Guild Hall
  const vig = g.createRadialGradient(
    hallWidth * 0.5,
    height * 0.48,
    Math.min(hallWidth, height) * 0.38,
    hallWidth * 0.5,
    height * 0.5,
    Math.max(hallWidth, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(32, 16, 8, 0)');
  vig.addColorStop(0.76, 'rgba(32, 16, 8, 0.05)');
  vig.addColorStop(1, 'rgba(32, 16, 8, 0.20)');
  g.fillStyle = vig;
  g.fillRect(0, 0, hallWidth, height);

  // Outdoor Sunlit Courtyard Park (x = 960 .. 1920)
  drawParkGround(g);

  return c;
}

/**
 * Warm honey-cedar floorboards with soft ~15% seam contrast (matching _hBN6J_2048af77.png)
 * so rugs, furniture, and characters stand out cleanly.
 */
function drawCedarFloorboards(g, width, height) {
  g.fillStyle = floorBase;
  g.fillRect(0, 0, width, height);

  const plankH = 16;
  const widths = [56, 72, 64, 80];
  const tones = ['#b87344', '#bf7949', '#b26c3d', '#ba7545', '#c37e4d'];

  for (let row = 0; row * plankH < height; row++) {
    const y = row * plankH;
    let x = -((row * 28) % 56);
    let colIdx = 0;
    while (x < width) {
      const pw = widths[(row * 3 + colIdx * 5) % widths.length];
      const hash = ((row * 17 + colIdx * 31) >>> 0) % tones.length;
      g.fillStyle = tones[hash];
      g.fillRect(x, y, pw - 2, plankH - 2);

      // Gentle warm sunlit top highlight bevel
      g.fillStyle = 'rgba(255, 232, 192, 0.14)';
      g.fillRect(x, y, pw - 2, 2);

      // Subtle 2x pixel wood-grain streaks & tiny plank peg
      g.fillStyle = 'rgba(132, 72, 36, 0.15)';
      const g1 = x + 6 + (((row * 11 + colIdx * 7) % Math.max(4, Math.floor((pw - 24) / 2))) * 2);
      const g2 = x + 12 + (((row * 5 + colIdx * 9) % Math.max(4, Math.floor((pw - 26) / 2))) * 2);
      g.fillRect(g1, y + 6, 12, 2);
      g.fillRect(g2, y + 10, 8, 2);
      g.fillStyle = 'rgba(112, 58, 28, 0.20)';
      g.fillRect(x + 4, y + 4, 2, 2);
      g.fillRect(x + pw - 8, y + 10, 2, 2);

      // Soft warm brown plank seams (gentle contrast so furniture pops!)
      g.fillStyle = '#9e5e36';
      g.fillRect(x, y + plankH - 2, pw, 2);
      g.fillRect(x + pw - 2, y, 2, plankH);

      x += pw;
      colIdx++;
    }
  }
}

function drawStudyFloorTrim(g, rx, ry, rw, rh) {
  // Subtle carved inlaid oak border strips flanking the central library carpet
  g.fillStyle = 'rgba(45, 23, 13, 0.16)';
  g.fillRect(rx - 10, ry - 10, rw + 20, rh + 20);
  g.fillStyle = '#8b542f';
  g.fillRect(rx - 8, ry - 8, rw + 16, rh + 16);
  g.fillStyle = '#a8693e';
  g.fillRect(rx - 6, ry - 6, rw + 12, 2);
  g.fillRect(rx - 6, ry - 6, 2, rh + 12);
}

function drawHearthStonePad(g, x, y, w, h) {
  g.fillStyle = 'rgba(45, 23, 13, 0.24)';
  g.fillRect(x + 2, y + 2, w, h);
  g.fillStyle = ink;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = '#6f655c';
  g.fillRect(x, y, w, h);

  // Fitted limestone hearth pavers
  for (let py = y + 2; py < y + h - 4; py += 14) {
    const row = Math.round((py - y) / 14);
    for (let px = x + 2; px < x + w - 4; px += 18) {
      const sw = Math.min(16, x + w - 2 - px);
      const sh = Math.min(12, y + h - 2 - py);
      g.fillStyle = (row + Math.round(px / 18)) % 2 === 0 ? '#9e9283' : '#8d8173';
      g.fillRect(px, py, sw, sh);
      g.fillStyle = '#bab0a0';
      g.fillRect(px, py, sw, 2);
      g.fillStyle = '#5c534b';
      g.fillRect(px, py + sh - 2, sw, 2);
    }
  }
}

function drawOrnateRug(g, x, y, w, h, border, trim, fill, fringeSide, medallions = 1) {
  g.fillStyle = 'rgba(45, 23, 13, 0.26)';
  g.fillRect(x + 4, y + 4, w, h);

  // Espresso pixel border
  g.fillStyle = ink;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);

  g.fillStyle = border;
  g.fillRect(x, y, w, h);

  // Outer woven trim & highlight band
  g.fillStyle = trim;
  g.fillRect(x + 6, y + 6, w - 12, h - 12);
  g.fillStyle = border;
  g.fillRect(x + 8, y + 8, w - 16, h - 16);

  g.fillStyle = fill;
  g.fillRect(x + 12, y + 12, w - 24, h - 24);

  // Subtle 2px woven fabric texture
  g.fillStyle = 'rgba(255, 246, 218, 0.06)';
  for (let py = y + 14; py < y + h - 14; py += 4) {
    for (let px = x + 14 + ((py & 4) >> 1); px < x + w - 14; px += 4) {
      g.fillRect(px, py, 2, 2);
    }
  }

  // Inner filigree border & corner floral rosettes
  const inset = 20;
  if (w > inset * 2 + 12 && h > inset * 2 + 12) {
    g.fillStyle = 'rgba(243, 228, 195, 0.34)';
    g.fillRect(x + inset, y + inset, w - inset * 2, 2);
    g.fillRect(x + inset, y + h - inset - 2, w - inset * 2, 2);
    g.fillRect(x + inset, y + inset, 2, h - inset * 2);
    g.fillRect(x + w - inset - 2, y + inset, 2, h - inset * 2);

    // Corner rosettes
    for (const [rx, ry] of [
      [x + inset + 2, y + inset + 2],
      [x + w - inset - 6, y + inset + 2],
      [x + inset + 2, y + h - inset - 6],
      [x + w - inset - 6, y + h - inset - 6],
    ]) {
      g.fillStyle = trim;
      g.fillRect(rx, ry, 4, 4);
      g.fillStyle = border;
      g.fillRect(rx + 1, ry + 1, 2, 2);
    }
  }

  const cx = Math.round((x + w / 2) / 2) * 2;
  for (let m = 0; m < medallions; m++) {
    const cy = Math.round((y + ((m + 1) / (medallions + 1)) * h) / 2) * 2;
    g.fillStyle = trim;
    for (let d = -12; d <= 12; d += 2) {
      const span = 12 - Math.abs(d);
      g.fillRect(cx - span, cy + d, span * 2, 2);
    }
    g.fillStyle = border;
    for (let d = -8; d <= 8; d += 2) {
      const span = 8 - Math.abs(d);
      g.fillRect(cx - span, cy + d, span * 2, 2);
    }
    g.fillStyle = trim;
    g.fillRect(cx - 4, cy - 2, 8, 4);
    g.fillRect(cx - 2, cy - 4, 4, 8);
    g.fillStyle = creamLight;
    g.fillRect(cx - 2, cy - 2, 4, 4);
  }

  drawRugFringe(g, x, y, w, h, fringeSide);
}

/**
 * Cozy striped woven rag rug inspired by _hBN6J_2048af77.png.
 */
function drawWovenStripedRug(g, x, y, w, h) {
  g.fillStyle = 'rgba(45, 23, 13, 0.24)';
  g.fillRect(x + 4, y + 4, w, h);

  g.fillStyle = ink;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);

  g.fillStyle = '#734427';
  g.fillRect(x, y, w, h);

  const bands = [
    [16, '#9c5a34'],
    [14, '#c4834d'],
    [10, '#6f7b29'],
    [8, '#e3cfa1'],
    [14, '#a64d3a'],
    [12, '#c4834d'],
    [10, '#889635'],
    [18, '#b56c3e'],
  ];

  let bx = x + 6;
  let bi = 0;
  while (bx < x + w - 6) {
    const [bw, col] = bands[bi % bands.length];
    const drawW = Math.min(bw, x + w - 6 - bx);
    g.fillStyle = col;
    g.fillRect(bx, y + 6, drawW, h - 12);
    g.fillStyle = 'rgba(255, 245, 218, 0.16)';
    g.fillRect(bx, y + 8, drawW, 2);
    g.fillStyle = 'rgba(45, 23, 13, 0.10)';
    g.fillRect(bx, y + h - 10, drawW, 2);
    bx += drawW;
    bi++;
  }

  // Stitched top & bottom cream binding
  g.fillStyle = creamDim;
  g.fillRect(x + 6, y + 4, w - 12, 2);
  g.fillRect(x + 6, y + h - 6, w - 12, 2);

  drawRugFringe(g, x, y, w, h, 'lr');
}

function drawRugFringe(g, x, y, w, h, fringeSide) {
  if (fringeSide === 'lr') {
    for (let fy = y + 4; fy < y + h - 4; fy += 6) {
      g.fillStyle = '#d4bf92';
      g.fillRect(x - 6, fy, 4, 2);
      g.fillRect(x + w + 2, fy, 4, 2);
      g.fillStyle = '#efe0bc';
      g.fillRect(x - 4, fy, 2, 2);
      g.fillRect(x + w + 2, fy, 2, 2);
    }
  } else if (fringeSide === 'tb') {
    for (let fx = x + 4; fx < x + w - 4; fx += 6) {
      g.fillStyle = '#d4bf92';
      g.fillRect(fx, y - 6, 2, 4);
      g.fillRect(fx, y + h + 2, 2, 4);
      g.fillStyle = '#efe0bc';
      g.fillRect(fx, y - 4, 2, 2);
      g.fillRect(fx, y + h + 2, 2, 2);
    }
  }
}

function drawGuildCarpetEmblem(g, cx, cy) {
  g.fillStyle = crimsonDark;
  for (let d = -26; d <= 26; d += 2) {
    const span = 26 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  g.fillStyle = gold;
  for (let d = -22; d <= 22; d += 2) {
    const span = 22 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  g.fillStyle = crimsonDark;
  for (let d = -16; d <= 16; d += 2) {
    const span = 16 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  // Golden compass star crest in center of spawn rug
  g.fillStyle = gold;
  g.fillRect(cx - 12, cy - 2, 24, 4);
  g.fillRect(cx - 2, cy - 12, 4, 24);
  g.fillRect(cx - 6, cy - 6, 12, 12);
  g.fillStyle = crimsonHi;
  g.fillRect(cx - 4, cy - 4, 8, 8);
  g.fillStyle = creamLight;
  g.fillRect(cx - 2, cy - 2, 4, 4);
}

function drawRoomWalls(g, width, height, topWall, wallMargin) {
  // Crown cornice + upper paneled library wall
  g.fillStyle = '#3d2416';
  g.fillRect(0, 0, width, 4);
  g.fillStyle = '#4e3120';
  g.fillRect(0, 4, width, topWall - 4);
  g.fillStyle = '#633f28';
  for (let px = 16; px < width - 16; px += 48) {
    g.fillRect(px, 6, 40, 16);
    g.fillStyle = '#784e32';
    g.fillRect(px + 2, 6, 36, 2);
    g.fillStyle = '#3d2416';
    g.fillRect(px + 2, 20, 36, 2);
    g.fillStyle = '#633f28';
  }

  // Lower carved oak wainscot chair rail & paneled baseboard
  g.fillStyle = woodMid;
  g.fillRect(0, 22, width, topWall - 22);
  g.fillStyle = woodLight;
  g.fillRect(0, 22, width, 4);
  g.fillStyle = woodHi;
  g.fillRect(0, 22, width, 2);
  g.fillStyle = '#52301b';
  for (let px = 14; px < width - 14; px += 32) {
    g.fillRect(px, 28, 24, 10);
    g.fillStyle = '#875635';
    g.fillRect(px + 2, 28, 20, 2);
    g.fillStyle = '#52301b';
  }
  g.fillStyle = ink;
  g.fillRect(0, topWall - 2, width, 2);

  g.fillStyle = 'rgba(45, 23, 13, 0.24)';
  g.fillRect(0, topWall, width, 6);
  g.fillStyle = 'rgba(45, 23, 13, 0.10)';
  g.fillRect(0, topWall + 6, width, 4);

  // Sunlit leaded cottage windows with crimson velvet curtains & potted sill blooms
  for (const wx of WINDOWS) {
    g.fillStyle = ink;
    g.fillRect(wx - 26, 2, 56, 30);
    g.fillStyle = woodLight;
    g.fillRect(wx - 24, 4, 52, 26);
    g.fillStyle = woodHi;
    g.fillRect(wx - 22, 4, 48, 2);

    g.fillStyle = '#9dd9f2';
    g.fillRect(wx - 20, 6, 20, 22);
    g.fillRect(wx + 4, 6, 20, 22);
    g.fillStyle = '#fff5cf';
    g.fillRect(wx - 16, 8, 8, 4);
    g.fillRect(wx + 8, 10, 10, 4);
    g.fillStyle = '#5d9b47';
    g.fillRect(wx - 20, 20, 20, 8);
    g.fillRect(wx + 4, 20, 20, 8);
    g.fillStyle = '#85c46a';
    g.fillRect(wx - 16, 20, 10, 2);
    g.fillRect(wx + 8, 20, 10, 2);
    g.fillStyle = woodMid;
    g.fillRect(wx - 20, 16, 44, 2);

    // Velvet curtains & golden brass tiebacks
    g.fillStyle = crimsonDark;
    g.fillRect(wx - 30, 4, 10, 28);
    g.fillRect(wx + 24, 4, 10, 28);
    g.fillStyle = crimson;
    g.fillRect(wx - 28, 6, 6, 22);
    g.fillRect(wx + 26, 6, 6, 22);
    g.fillStyle = crimsonHi;
    g.fillRect(wx - 26, 6, 2, 18);
    g.fillRect(wx + 28, 6, 2, 18);
    g.fillStyle = gold;
    g.fillRect(wx - 30, 20, 10, 2);
    g.fillRect(wx + 24, 20, 10, 2);

    g.fillStyle = woodDark;
    g.fillRect(wx - 28, 30, 60, 4);
    g.fillStyle = woodLight;
    g.fillRect(wx - 26, 30, 56, 2);

    // Tiny golden-glazed book & leaf on windowsill
    g.fillStyle = ink;
    g.fillRect(wx - 10, 26, 8, 4);
    g.fillStyle = oliveLight;
    g.fillRect(wx - 8, 26, 4, 2);
  }

  // Framed pastoral landscape painting (x=334)
  const px = 334;
  g.fillStyle = ink;
  g.fillRect(px - 18, 4, 36, 24);
  g.fillStyle = goldDark;
  g.fillRect(px - 16, 6, 32, 20);
  g.fillStyle = gold;
  g.fillRect(px - 14, 6, 28, 2);
  g.fillStyle = '#84b7d6';
  g.fillRect(px - 12, 8, 24, 8);
  g.fillStyle = gold;
  g.fillRect(px + 4, 10, 4, 4);
  g.fillStyle = '#5c8a47';
  g.fillRect(px - 12, 16, 24, 6);
  g.fillStyle = '#476e36';
  g.fillRect(px - 4, 14, 12, 6);

  // Ornate Grandfather Clock with stepped pediment crown & brass details
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 10, 2, 20, 38);
  g.fillRect(CLOCK_POS.x - 12, 34, 24, 6);
  g.fillRect(CLOCK_POS.x - 6, 0, 12, 4);
  g.fillStyle = woodMid;
  g.fillRect(CLOCK_POS.x - 8, 4, 16, 34);
  g.fillStyle = woodHi;
  g.fillRect(CLOCK_POS.x - 6, 4, 12, 2);
  g.fillStyle = gold;
  g.fillRect(CLOCK_POS.x - 2, 2, 4, 2);
  // Round cream clock dial
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 6, 8, 12, 12);
  g.fillStyle = cream;
  g.fillRect(CLOCK_POS.x - 6, 10, 12, 8);
  g.fillRect(CLOCK_POS.x - 4, 8, 8, 12);
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x, 8, 2, 2);
  g.fillRect(CLOCK_POS.x, 18, 2, 2);
  // Pendulum glass window
  g.fillStyle = '#24130a';
  g.fillRect(CLOCK_POS.x - 4, 22, 8, 12);
  g.fillStyle = woodLight;
  g.fillRect(CLOCK_POS.x - 10, 36, 20, 2);

  // Ornate guild chalkboard (x=482) with chalk trophy icon & ruled lines
  const bx = 482;
  g.fillStyle = ink;
  g.fillRect(bx - 56, 4, 112, 30);
  g.fillStyle = woodLight;
  g.fillRect(bx - 54, 6, 108, 26);
  g.fillStyle = woodHi;
  g.fillRect(bx - 52, 6, 104, 2);
  g.fillStyle = '#2b4a36';
  g.fillRect(bx - 50, 8, 100, 20);
  g.fillStyle = gold;
  g.fillRect(bx - 42, 12, 8, 8);
  g.fillRect(bx - 40, 20, 4, 2);
  g.fillRect(bx - 42, 22, 8, 2);
  g.fillStyle = 'rgba(243, 228, 195, 0.84)';
  g.fillRect(bx - 28, 12, 42, 2);
  g.fillRect(bx - 28, 18, 62, 2);
  g.fillRect(bx - 28, 24, 34, 2);
  g.fillRect(bx + 20, 12, 22, 2);
  g.fillStyle = woodMid;
  g.fillRect(bx - 42, 30, 84, 2);
  g.fillStyle = cream;
  g.fillRect(bx - 20, 28, 6, 2);
  g.fillStyle = '#e8923a';
  g.fillRect(bx + 14, 28, 8, 2);

  drawBanner(g, 766, 4, slateMid, gold);

  for (const lx of SCONCES) {
    g.fillStyle = ink;
    g.fillRect(lx - 4, 12, 8, 14);
    g.fillStyle = woodMid;
    g.fillRect(lx - 2, 18, 4, 4);
    g.fillStyle = gold;
    g.fillRect(lx - 2, 14, 4, 6);
  }

  for (const cx of [0, width - 14]) {
    g.fillStyle = woodDark;
    g.fillRect(cx, 0, 14, topWall + 6);
    g.fillStyle = woodMid;
    g.fillRect(cx + 2, 2, 10, topWall + 2);
    g.fillStyle = goldDark;
    g.fillRect(cx + 2, topWall - 2, 10, 2);
  }

  // Perimeter AO along left, bottom, and solid east indoor wall
  g.fillStyle = 'rgba(45, 23, 13, 0.18)';
  g.fillRect(wallMargin, topWall, 8, height - topWall - wallMargin);
  g.fillRect(wallMargin, height - wallMargin - 8, width - wallMargin * 2, 8);
  g.fillRect(width - wallMargin - 8, topWall, 8, height - topWall - wallMargin);

  // Left, Bottom, and East indoor timber walls (x = 0..960)
  g.fillStyle = woodDark;
  g.fillRect(0, topWall, wallMargin, height - topWall);
  g.fillRect(0, height - wallMargin, width, wallMargin);
  g.fillRect(width - wallMargin, topWall, wallMargin, height - topWall);

  g.fillStyle = woodMid;
  g.fillRect(wallMargin - 4, topWall, 2, height - topWall - wallMargin + 2);
  g.fillRect(wallMargin - 4, height - wallMargin, width - (wallMargin - 4) * 2, 2);
  g.fillRect(width - wallMargin + 2, topWall, 2, height - topWall - wallMargin + 2);

  g.fillStyle = ink;
  g.fillRect(wallMargin - 2, topWall, 2, height - topWall - wallMargin + 2);
  g.fillRect(wallMargin - 2, height - wallMargin, width - (wallMargin - 2) * 2, 2);
  g.fillRect(width - wallMargin, topWall, 2, height - topWall - wallMargin + 2);

  // Indoor oak door casing at east wall (y = 264..368)
  g.fillStyle = ink;
  g.fillRect(width - 14, 262, 14, 108);
  g.fillStyle = woodMid;
  g.fillRect(width - 12, 264, 12, 104);
  g.fillStyle = woodLight;
  g.fillRect(width - 10, 266, 2, 100);
}

function drawBanner(g, gx, y, cloth, trim) {
  g.fillStyle = ink;
  g.fillRect(gx - 12, y, 24, 28);
  g.fillStyle = woodLight;
  g.fillRect(gx - 14, y, 28, 2);
  g.fillStyle = cloth;
  g.fillRect(gx - 10, y + 4, 20, 20);
  g.fillStyle = trim;
  g.fillRect(gx - 8, y + 6, 16, 2);
  g.fillRect(gx - 4, y + 10, 8, 8);
  g.fillRect(gx - 2, y + 18, 4, 2);
}
