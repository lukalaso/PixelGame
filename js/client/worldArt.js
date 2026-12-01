import { Config } from '../shared/config.js';
import { Assets } from './assets.js';
import { PALETTE } from './palette.js';
import { drawParkGround } from './parkArt.js';

export const WINDOWS = Object.freeze([196, 616]);
export const SCONCES = Object.freeze([122, 256, 560, 818]);
export const CLOCK_POS = Object.freeze({ x: 396, y: 15 });

const { ink, cream, woodDark, woodMid, woodLight, woodHi, gold, goldDark, crimson, crimsonHi } = PALETTE;

/**
 * Bakes the static 1760x640 world environment onto an offscreen canvas:
 * - Left (0..960): Cozy 16-bit Guild Hall with oak floorboards, zoned runners,
 *   central welcome heraldry rug, southeast reading lounge rug, arched sunlit windows,
 *   grandfather clock, chalkboard & east courtyard doorway frame.
 * - Right (960..1760): Isolated sunlit Courtyard Park with sky horizon, meadow,
 *   stepping-stone paths & Tudor exterior wall.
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
    drawOakFloorboards(g, hallWidth, height);
  }

  // Soft sunlit floor bounce pools beneath north windows
  for (const wx of WINDOWS) {
    const pool = g.createRadialGradient(wx + 32, topWall + 78, 8, wx + 32, topWall + 82, 92);
    pool.addColorStop(0, 'rgba(255, 240, 178, 0.22)');
    pool.addColorStop(0.6, 'rgba(255, 224, 146, 0.08)');
    pool.addColorStop(1, 'rgba(255, 224, 146, 0)');
    g.fillStyle = pool;
    g.fillRect(wx - 70, topWall, 200, 180);
  }

  // Subtle warm transom light spill near the indoor east doorway (x=950, y=316)
  const doorPool = g.createRadialGradient(hallWidth - 18, 316, 8, hallWidth - 36, 316, 86);
  doorPool.addColorStop(0, 'rgba(255, 243, 184, 0.20)');
  doorPool.addColorStop(1, 'rgba(255, 228, 156, 0)');
  g.fillStyle = doorPool;
  g.fillRect(hallWidth - 130, 220, 125, 190);

  // Ornate zoned runners for 1v1 and 2v2 areas
  drawOrnateRug(g, 76, 80, 168, 442, '#3d5e35', '#e4c772', '#4f7645', 'tb', 3);
  drawOrnateRug(g, 372, 74, 176, 496, '#2f4761', '#e4c772', '#406080', 'tb', 3);

  // Grand Spawn Welcome Carpet leading from 2v2 tables toward the courtyard door
  const rug = Assets.get('rug');
  if (rug) {
    g.drawImage(rug, 684, 242);
  } else {
    drawOrnateRug(g, 678, 242, 180, 148, '#8a322a', '#e8c86a', '#a54035', 'lr', 0);
    drawGuildCarpetEmblem(g, 768, 316);
  }

  // Cozy Reading Lounge Nook Carpet beneath coffee table, plush Chesterfield sofa & lamp
  drawOrnateRug(g, 660, 428, 206, 138, '#5b3928', '#d9b566', '#784e37', 'lr', 0);

  // Rich crimson-and-gold fringed welcome mat right inside the east courtyard door
  drawOrnateRug(g, hallWidth - 40, 276, 28, 80, '#782620', '#e8c86a', '#9c362e', 'lr', 1);

  drawRoomWalls(g, hallWidth, height, topWall, wallMargin);

  // Subtle baked indoor shadow vignette inside Guild Hall
  const vig = g.createRadialGradient(
    hallWidth * 0.5,
    height * 0.48,
    Math.min(hallWidth, height) * 0.38,
    hallWidth * 0.5,
    height * 0.5,
    Math.max(hallWidth, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(20, 11, 6, 0)');
  vig.addColorStop(0.75, 'rgba(20, 11, 6, 0.06)');
  vig.addColorStop(1, 'rgba(20, 11, 6, 0.24)');
  g.fillStyle = vig;
  g.fillRect(0, 0, hallWidth, height);

  // Outdoor Sunlit Courtyard Park (x = 960 .. 1760)
  drawParkGround(g);

  return c;
}

function drawOakFloorboards(g, width, height) {
  g.fillStyle = '#9e7748';
  g.fillRect(0, 0, width, height);

  const plankH = 16;
  const widths = [48, 64, 80, 56];
  const tones = ['#a77f4f', '#9f7849', '#ab8353', '#977041', '#a27b4b'];

  for (let row = 0; row * plankH < height; row++) {
    const y = row * plankH;
    let x = -((row * 29) % 48);
    let colIdx = 0;
    while (x < width) {
      const pw = widths[(row * 3 + colIdx * 7) % widths.length];
      const hash = ((row * 17 + colIdx * 31) >>> 0) % tones.length;
      g.fillStyle = tones[hash];
      g.fillRect(x, y, pw - 1, plankH - 1);

      g.fillStyle = 'rgba(255, 246, 218, 0.14)';
      g.fillRect(x + 1, y + 1, pw - 3, 1);

      g.fillStyle = 'rgba(86, 52, 24, 0.14)';
      g.fillRect(x + 6 + ((row * 11 + colIdx * 5) % Math.max(8, pw - 24)), y + 5, 16, 1);
      g.fillRect(x + 12 + ((row * 7 + colIdx * 9) % Math.max(8, pw - 22)), y + 10, 12, 1);
      if ((row + colIdx * 2) % 6 === 0 && pw >= 56) {
        g.fillStyle = 'rgba(72, 42, 20, 0.22)';
        g.fillRect(x + Math.floor(pw * 0.45), y + 7, 4, 3);
      }

      g.fillStyle = 'rgba(54, 32, 16, 0.34)';
      g.fillRect(x + 3, y + 4, 1, 1);
      g.fillRect(x + 3, y + plankH - 5, 1, 1);
      g.fillRect(x + pw - 5, y + 4, 1, 1);
      g.fillRect(x + pw - 5, y + plankH - 5, 1, 1);

      g.fillStyle = 'rgba(60, 36, 18, 0.28)';
      g.fillRect(x, y + plankH - 1, pw, 1);
      g.fillRect(x + pw - 1, y, 1, plankH);

      x += pw;
      colIdx++;
    }
  }
}

function drawOrnateRug(g, x, y, w, h, border, trim, fill, fringeSide, medallions = 1) {
  g.fillStyle = 'rgba(32, 18, 10, 0.28)';
  g.fillRect(x + 4, y + 4, w, h);

  g.fillStyle = ink;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);

  g.fillStyle = border;
  g.fillRect(x, y, w, h);

  g.fillStyle = trim;
  g.fillRect(x + 5, y + 5, w - 10, h - 10);
  g.fillStyle = border;
  g.fillRect(x + 7, y + 7, w - 14, h - 14);

  g.fillStyle = fill;
  g.fillRect(x + 11, y + 11, w - 22, h - 22);

  g.fillStyle = 'rgba(255, 248, 224, 0.045)';
  for (let py = y + 12; py < y + h - 14; py += 4) {
    for (let px = x + 12 + ((py & 4) >> 1); px < x + w - 14; px += 4) {
      g.fillRect(px, py, 2, 2);
    }
  }

  g.fillStyle = 'rgba(245, 232, 200, 0.28)';
  const inset = 20;
  if (w > inset * 2 + 8 && h > inset * 2 + 8) {
    g.fillRect(x + inset, y + inset, w - inset * 2, 2);
    g.fillRect(x + inset, y + h - inset - 2, w - inset * 2, 2);
    g.fillRect(x + inset, y + inset, 2, h - inset * 2);
    g.fillRect(x + w - inset - 2, y + inset, 2, h - inset * 2);
  }

  if (w > 60 && h > 44) {
    g.fillStyle = trim;
    for (const [cx, cy] of [
      [x + 14, y + 14],
      [x + w - 18, y + 14],
      [x + 14, y + h - 18],
      [x + w - 18, y + h - 18],
    ]) {
      g.fillRect(cx + 1, cy, 2, 4);
      g.fillRect(cx, cy + 1, 4, 2);
    }
  }

  const cx = Math.round(x + w / 2);
  for (let m = 0; m < medallions; m++) {
    const cy = Math.round(y + ((m + 1) / (medallions + 1)) * h);
    g.fillStyle = trim;
    for (let d = -14; d <= 14; d += 2) {
      const span = 14 - Math.abs(d);
      g.fillRect(cx - span, cy + d, span * 2, 2);
    }
    g.fillStyle = border;
    for (let d = -8; d <= 8; d += 2) {
      const span = 8 - Math.abs(d);
      g.fillRect(cx - span, cy + d, span * 2, 2);
    }
    g.fillStyle = trim;
    g.fillRect(cx - 2, cy - 2, 4, 4);
  }

  g.fillStyle = '#ead9b1';
  if (fringeSide === 'lr') {
    for (let fy = y + 6; fy < y + h - 4; fy += 5) {
      const len = fy % 10 === 1 ? 5 : 4;
      g.fillRect(x - len, fy, len - 1, 2);
      g.fillRect(x + w + 1, fy, len - 1, 2);
    }
  } else if (fringeSide === 'tb') {
    for (let fx = x + 6; fx < x + w - 4; fx += 5) {
      const len = fx % 10 === 1 ? 5 : 4;
      g.fillRect(fx, y - len, 2, len - 1);
      g.fillRect(fx, y + h + 1, 2, len - 1);
    }
  }
}

function drawGuildCarpetEmblem(g, cx, cy) {
  g.fillStyle = '#8a322a';
  for (let d = -26; d <= 26; d += 2) {
    const span = 26 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  g.fillStyle = '#e8c86a';
  for (let d = -22; d <= 22; d += 2) {
    const span = 22 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  g.fillStyle = '#73261f';
  for (let d = -16; d <= 16; d += 2) {
    const span = 16 - Math.abs(d);
    g.fillRect(cx - span, cy + d, span * 2, 2);
  }
  g.fillStyle = '#e8c86a';
  g.fillRect(cx - 12, cy - 1, 24, 2);
  g.fillRect(cx - 1, cy - 12, 2, 24);
  g.fillRect(cx - 6, cy - 6, 12, 12);
  g.fillStyle = '#a54035';
  g.fillRect(cx - 4, cy - 4, 8, 8);
  g.fillStyle = '#fff3c4';
  g.fillRect(cx - 2, cy - 2, 4, 4);
}

function drawRoomWalls(g, width, height, topWall, wallMargin) {
  g.fillStyle = '#472f20';
  g.fillRect(0, 0, width, topWall);
  g.fillStyle = '#5a3d2b';
  for (let px = 18; px < width - 18; px += 48) {
    g.fillRect(px, 3, 42, 19);
    g.fillStyle = '#6b4934';
    g.fillRect(px + 2, 4, 38, 2);
    g.fillStyle = '#5a3d2b';
  }

  g.fillStyle = woodMid;
  g.fillRect(0, 23, width, topWall - 23);
  g.fillStyle = woodLight;
  g.fillRect(0, 23, width, 3);
  g.fillStyle = woodHi;
  g.fillRect(0, 23, width, 1);
  g.fillStyle = '#4d2e1b';
  for (let px = 14; px < width - 14; px += 32) {
    g.fillRect(px, 28, 24, 11);
    g.fillStyle = '#7e5334';
    g.fillRect(px + 2, 29, 20, 1);
    g.fillStyle = '#4d2e1b';
  }
  g.fillStyle = ink;
  g.fillRect(0, topWall - 2, width, 2);

  g.fillStyle = 'rgba(28, 16, 10, 0.28)';
  g.fillRect(0, topWall, width, 7);
  g.fillStyle = 'rgba(28, 16, 10, 0.12)';
  g.fillRect(0, topWall + 7, width, 5);

  // Sunlit arched leaded windows looking out at bright sky & green park treetops!
  for (const wx of WINDOWS) {
    g.fillStyle = ink;
    g.fillRect(wx - 26, 2, 56, 30);
    g.fillStyle = woodLight;
    g.fillRect(wx - 24, 4, 52, 26);
    g.fillStyle = woodHi;
    g.fillRect(wx - 22, 4, 48, 2);

    g.fillStyle = '#9fdbf2';
    g.fillRect(wx - 20, 7, 20, 20);
    g.fillRect(wx + 4, 7, 20, 20);
    g.fillStyle = '#fff5cf';
    g.fillRect(wx - 17, 9, 9, 4);
    g.fillRect(wx + 8, 10, 10, 4);
    g.fillStyle = '#5d9b47';
    g.fillRect(wx - 20, 21, 20, 6);
    g.fillRect(wx + 4, 20, 20, 7);
    g.fillStyle = '#85c46a';
    g.fillRect(wx - 17, 21, 10, 2);
    g.fillRect(wx + 8, 20, 11, 3);
    g.fillStyle = woodMid;
    g.fillRect(wx - 20, 16, 44, 2);

    g.fillStyle = '#78251d';
    g.fillRect(wx - 29, 3, 9, 28);
    g.fillRect(wx + 24, 3, 9, 28);
    g.fillStyle = crimson;
    g.fillRect(wx - 27, 5, 5, 23);
    g.fillRect(wx + 26, 5, 5, 23);
    g.fillStyle = crimsonHi;
    g.fillRect(wx - 26, 5, 2, 20);
    g.fillRect(wx + 27, 5, 2, 20);
    g.fillStyle = gold;
    g.fillRect(wx - 29, 20, 9, 2);
    g.fillRect(wx + 24, 20, 9, 2);

    g.fillStyle = woodDark;
    g.fillRect(wx - 28, 30, 60, 4);
    g.fillStyle = woodLight;
    g.fillRect(wx - 27, 30, 58, 1);
  }

  // Framed landscape painting (x=334)
  const px = 334;
  g.fillStyle = ink;
  g.fillRect(px - 17, 4, 34, 24);
  g.fillStyle = goldDark;
  g.fillRect(px - 15, 6, 30, 20);
  g.fillStyle = '#84b7d6';
  g.fillRect(px - 12, 9, 24, 8);
  g.fillStyle = gold;
  g.fillRect(px + 4, 11, 4, 4);
  g.fillStyle = '#5c8a47';
  g.fillRect(px - 12, 17, 24, 6);
  g.fillStyle = '#476e36';
  g.fillRect(px - 4, 15, 12, 6);

  // Brass grandfather wall clock frame
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 11, 4, 22, 33);
  g.fillStyle = woodDark;
  g.fillRect(CLOCK_POS.x - 9, 6, 18, 29);
  g.fillStyle = '#d4a64a';
  g.fillRect(CLOCK_POS.x - 9, 6, 18, 18);
  g.fillStyle = cream;
  g.fillRect(CLOCK_POS.x - 7, 8, 14, 14);
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 1, 8, 2, 2);
  g.fillRect(CLOCK_POS.x - 1, 20, 2, 2);
  g.fillRect(CLOCK_POS.x - 7, 14, 2, 2);
  g.fillRect(CLOCK_POS.x + 5, 14, 2, 2);
  g.fillStyle = '#24160e';
  g.fillRect(CLOCK_POS.x - 6, 25, 12, 9);

  // Ornate guild chalkboard (x=482)
  const bx = 482;
  g.fillStyle = ink;
  g.fillRect(bx - 56, 4, 112, 29);
  g.fillStyle = '#9a683f';
  g.fillRect(bx - 54, 6, 108, 25);
  g.fillStyle = '#274632';
  g.fillRect(bx - 50, 9, 100, 19);
  g.fillStyle = gold;
  g.fillRect(bx - 43, 14, 8, 8);
  g.fillRect(bx - 41, 22, 4, 2);
  g.fillStyle = 'rgba(245, 232, 200, 0.78)';
  g.fillRect(bx - 29, 13, 42, 2);
  g.fillRect(bx - 29, 19, 62, 2);
  g.fillRect(bx + 19, 13, 22, 2);
  g.fillStyle = woodMid;
  g.fillRect(bx - 42, 30, 84, 3);
  g.fillStyle = cream;
  g.fillRect(bx - 20, 29, 7, 2);
  g.fillStyle = '#e8923a';
  g.fillRect(bx + 14, 29, 8, 2);

  drawBanner(g, 766, 4, '#2f4761', gold);

  for (const lx of SCONCES) {
    g.fillStyle = ink;
    g.fillRect(lx - 4, 12, 8, 13);
    g.fillStyle = '#7e5233';
    g.fillRect(lx - 3, 18, 6, 4);
    g.fillStyle = gold;
    g.fillRect(lx - 2, 15, 4, 5);
  }

  for (const cx of [0, width - 14]) {
    g.fillStyle = woodDark;
    g.fillRect(cx, 0, 14, topWall + 6);
    g.fillStyle = woodMid;
    g.fillRect(cx + 2, 2, 10, topWall + 2);
    g.fillStyle = goldDark;
    g.fillRect(cx + 2, topWall - 3, 10, 3);
  }

  // Perimeter AO along left, bottom, and solid east indoor wall
  g.fillStyle = 'rgba(28, 16, 10, 0.20)';
  g.fillRect(wallMargin, topWall, 9, height - topWall - wallMargin);
  g.fillRect(wallMargin, height - wallMargin - 9, width - wallMargin * 2, 9);
  g.fillRect(width - wallMargin - 9, topWall, 9, height - topWall - wallMargin);

  // Left, Bottom, and East indoor timber walls (x = 0..960)
  g.fillStyle = woodDark;
  g.fillRect(0, topWall, wallMargin, height - topWall);
  g.fillRect(0, height - wallMargin, width, wallMargin);
  g.fillRect(width - wallMargin, topWall, wallMargin, height - topWall);

  g.fillStyle = woodMid;
  g.fillRect(wallMargin - 3, topWall, 3, height - topWall - wallMargin + 3);
  g.fillRect(wallMargin - 3, height - wallMargin, width - (wallMargin - 3) * 2, 3);
  g.fillRect(width - wallMargin, topWall, 3, height - topWall - wallMargin + 3);

  g.fillStyle = ink;
  g.fillRect(wallMargin - 1, topWall, 1, height - topWall - wallMargin + 1);
  g.fillRect(wallMargin - 1, height - wallMargin, width - (wallMargin - 1) * 2, 1);
  g.fillRect(width - wallMargin, topWall, 1, height - topWall - wallMargin + 1);

  // Indoor oak door casing at east wall (y = 264..368)
  g.fillStyle = ink;
  g.fillRect(width - 14, 262, 14, 108);
  g.fillStyle = woodMid;
  g.fillRect(width - 12, 264, 12, 104);
  g.fillStyle = woodLight;
  g.fillRect(width - 11, 266, 3, 100);
}

function drawBanner(g, gx, y, cloth, trim) {
  g.fillStyle = ink;
  g.fillRect(gx - 12, y, 24, 27);
  g.fillStyle = woodLight;
  g.fillRect(gx - 14, y - 1, 28, 3);
  g.fillStyle = cloth;
  g.fillRect(gx - 10, y + 3, 20, 21);
  g.fillStyle = trim;
  g.fillRect(gx - 8, y + 5, 16, 1);
  g.fillRect(gx - 4, y + 9, 8, 8);
  g.fillRect(gx - 2, y + 17, 4, 2);
}
