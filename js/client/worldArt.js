import { Config } from '../shared/config.js';
import { Assets } from './assets.js';
import { PALETTE } from './palette.js';

export const WINDOWS = Object.freeze([200, 626]);
export const SCONCES = Object.freeze([128, 330, 548, 765]);
export const CLOCK_POS = Object.freeze({ x: 382, y: 16 });

const { ink, cream, woodDark, woodMid, woodLight, gold, crimson, crimsonHi } = PALETTE;

/**
 * Bakes the static 960x640 guild hall background once onto an offscreen canvas:
 * - Warm oak floorboards with staggered seams, grain, bevels, and nails
 * - Ornate woven carpets with diamond medallions, corner tassels, and fringes
 * - Timber wainscoting, arched sunlit windows, framed art, chalkboard, and wall sconces
 */
export function buildHallCanvas() {
  const { width, height, topWall, wallMargin } = Config.WORLD;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;

  const tile = 32;
  const tileImg = Assets.get('floor_tile');
  if (tileImg) {
    for (let y = 0; y < height; y += tile) {
      for (let x = 0; x < width; x += tile) {
        g.drawImage(tileImg, x, y, tile, tile);
      }
    }
  } else {
    drawOakFloorboards(g, width, height);
  }

  // Ornate zoned rugs for 1v1 and 2v2 areas
  drawOrnateRug(g, 76, 80, 168, 442, '#43643a', '#e3c774', '#587f4c', 'tb', 3);
  drawOrnateRug(g, 372, 74, 176, 496, '#354d66', '#e3c774', '#476687', 'tb', 3);

  // Spawn Lounge rug
  const rug = Assets.get('rug');
  if (rug) {
    g.drawImage(rug, 704, 224);
  } else {
    drawOrnateRug(g, 704, 224, 192, 192, '#96382f', '#e7c668', '#b0483b', 'lr', 1);
  }

  drawRoomWalls(g, width, height, topWall, wallMargin);
  drawLoungeLampBase(g, 868, 586);

  // Subtle baked corner vignette so room edges feel grounded at zero per-frame cost
  const vig = g.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.36,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(20, 11, 6, 0)');
  vig.addColorStop(0.75, 'rgba(20, 11, 6, 0.08)');
  vig.addColorStop(1, 'rgba(20, 11, 6, 0.30)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);
  return c;
}

function drawOakFloorboards(g, width, height) {
  g.fillStyle = '#bc9662';
  g.fillRect(0, 0, width, height);

  const plankH = 16;
  const plankW = 64;
  const tones = ['#c59f6c', '#bd9662', '#c9a471', '#b68e5a', '#c09a67'];

  for (let row = 0; row * plankH < height; row++) {
    const y = row * plankH;
    const offset = (row % 2) * (plankW / 2);
    for (let x = -offset; x < width; x += plankW) {
      const hash = ((row * 17 + Math.floor((x + offset) / plankW) * 31) >>> 0) % tones.length;
      g.fillStyle = tones[hash];
      g.fillRect(x, y, plankW - 1, plankH - 1);

      // Top plank highlight bevel
      g.fillStyle = 'rgba(255, 245, 214, 0.16)';
      g.fillRect(x + 1, y + 1, plankW - 3, 2);

      // Organic wood grain streaks & occasional knot
      g.fillStyle = 'rgba(92, 56, 28, 0.15)';
      g.fillRect(x + 8 + ((row * 11) & 15), y + 5, 18, 1);
      g.fillRect(x + 32 + ((row * 7) & 11), y + 10, 14, 1);
      if ((row + hash) % 5 === 0) {
        g.fillStyle = 'rgba(78, 46, 22, 0.22)';
        g.fillRect(x + 24, y + 7, 4, 3);
      }

      // Plank nails
      g.fillStyle = 'rgba(58, 34, 16, 0.34)';
      g.fillRect(x + 3, y + 4, 1, 1);
      g.fillRect(x + 3, y + plankH - 5, 1, 1);
      g.fillRect(x + plankW - 5, y + 4, 1, 1);
      g.fillRect(x + plankW - 5, y + plankH - 5, 1, 1);

      // Dark plank seam
      g.fillStyle = 'rgba(66, 40, 20, 0.28)';
      g.fillRect(x, y + plankH - 1, plankW, 1);
      g.fillRect(x + plankW - 1, y, 1, plankH);
    }
  }
}

function drawOrnateRug(g, x, y, w, h, border, trim, fill, fringeSide, medallions = 1) {
  // Soft floor contact shadow
  g.fillStyle = 'rgba(36, 22, 14, 0.28)';
  g.fillRect(x + 4, y + 4, w, h);

  // Outer dark piping
  g.fillStyle = ink;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);

  // Outer woven border
  g.fillStyle = border;
  g.fillRect(x, y, w, h);

  // Gold filigree frame
  g.fillStyle = trim;
  g.fillRect(x + 6, y + 6, w - 12, h - 12);
  g.fillStyle = border;
  g.fillRect(x + 8, y + 8, w - 16, h - 16);

  // Main carpet pile
  g.fillStyle = fill;
  g.fillRect(x + 11, y + 11, w - 22, h - 22);

  // Subtle woven checker texture across pile
  g.fillStyle = 'rgba(255, 248, 224, 0.045)';
  for (let py = y + 12; py < y + h - 14; py += 4) {
    for (let px = x + 12 + ((py & 4) >> 1); px < x + w - 14; px += 4) {
      g.fillRect(px, py, 2, 2);
    }
  }

  // Inner stitched border
  g.fillStyle = 'rgba(245, 232, 200, 0.26)';
  const inset = 22;
  if (w > inset * 2 + 8 && h > inset * 2 + 8) {
    g.fillRect(x + inset, y + inset, w - inset * 2, 2);
    g.fillRect(x + inset, y + h - inset - 2, w - inset * 2, 2);
    g.fillRect(x + inset, y + inset, 2, h - inset * 2);
    g.fillRect(x + w - inset - 2, y + inset, 2, h - inset * 2);
  }

  // Corner floral diamond accents
  g.fillStyle = trim;
  for (const [cx, cy] of [
    [x + 15, y + 15],
    [x + w - 19, y + 15],
    [x + 15, y + h - 19],
    [x + w - 19, y + h - 19],
  ]) {
    g.fillRect(cx + 1, cy, 2, 4);
    g.fillRect(cx, cy + 1, 4, 2);
  }

  // Center diamond medallions with dark center jewel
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

  // Woven cream fringes
  g.fillStyle = '#ead9b1';
  if (fringeSide === 'lr') {
    for (let fy = y + 6; fy < y + h - 4; fy += 5) {
      g.fillRect(x - 5, fy, 4, 2);
      g.fillRect(x + w + 1, fy, 4, 2);
    }
  } else if (fringeSide === 'tb') {
    for (let fx = x + 6; fx < x + w - 4; fx += 5) {
      g.fillRect(fx, y - 5, 2, 4);
      g.fillRect(fx, y + h + 1, 2, 4);
    }
  }
}

function drawRoomWalls(g, width, height, topWall, wallMargin) {
  // Upper warm plaster wall with vertical pilasters
  g.fillStyle = '#4e3525';
  g.fillRect(0, 0, width, topWall);
  g.fillStyle = '#5c3f2c';
  for (let px = 22; px < width - 22; px += 48) {
    g.fillRect(px, 3, 42, 19);
    g.fillStyle = '#684833';
    g.fillRect(px + 2, 4, 38, 2);
    g.fillStyle = '#5c3f2c';
  }

  // Carved oak wainscoting
  g.fillStyle = woodMid;
  g.fillRect(0, 23, width, topWall - 23);
  g.fillStyle = woodLight;
  g.fillRect(0, 23, width, 3);
  g.fillStyle = '#52321d';
  for (let px = 14; px < width - 14; px += 32) {
    g.fillRect(px, 28, 24, 11);
    g.fillStyle = '#7e5334';
    g.fillRect(px + 2, 29, 20, 1);
    g.fillStyle = '#52321d';
  }
  g.fillStyle = ink;
  g.fillRect(0, topWall - 2, width, 2);

  // Ambient occlusion shadow cast onto floor by north wall
  g.fillStyle = 'rgba(36, 22, 14, 0.24)';
  g.fillRect(0, topWall, width, 7);
  g.fillStyle = 'rgba(36, 22, 14, 0.10)';
  g.fillRect(0, topWall + 7, width, 5);

  // Sunlit arched windows with sky, distant hills, crimson drapes & gold tiebacks
  for (const wx of WINDOWS) {
    g.fillStyle = ink;
    g.fillRect(wx - 25, 3, 54, 29);
    g.fillStyle = woodLight;
    g.fillRect(wx - 23, 5, 50, 25);

    // Window glass (sky gradient + tiny cloud + sunlit sill)
    g.fillStyle = '#fce8a6';
    g.fillRect(wx - 20, 8, 20, 19);
    g.fillRect(wx + 4, 8, 20, 19);
    g.fillStyle = '#fff6d4';
    g.fillRect(wx - 18, 9, 8, 8);
    g.fillRect(wx + 6, 9, 8, 8);
    // Horizontal muntin bar
    g.fillStyle = woodMid;
    g.fillRect(wx - 20, 17, 44, 2);

    // Crimson velvet curtains
    g.fillStyle = '#822c23';
    g.fillRect(wx - 28, 3, 9, 28);
    g.fillRect(wx + 23, 3, 9, 28);
    g.fillStyle = crimson;
    g.fillRect(wx - 26, 5, 4, 23);
    g.fillRect(wx + 26, 5, 4, 23);
    g.fillStyle = crimsonHi;
    g.fillRect(wx - 25, 5, 1, 20);
    g.fillRect(wx + 27, 5, 1, 20);
    // Gold tiebacks
    g.fillStyle = gold;
    g.fillRect(wx - 28, 20, 9, 2);
    g.fillRect(wx + 23, 20, 9, 2);

    // Window sill
    g.fillStyle = woodDark;
    g.fillRect(wx - 27, 30, 58, 4);
    g.fillStyle = woodLight;
    g.fillRect(wx - 26, 30, 56, 1);
  }

  // Framed landscape painting
  const px = 278;
  g.fillStyle = ink;
  g.fillRect(px - 16, 4, 32, 23);
  g.fillStyle = '#b4804c';
  g.fillRect(px - 14, 6, 28, 19);
  g.fillStyle = '#7eb2d1';
  g.fillRect(px - 11, 8, 22, 8);
  g.fillStyle = gold;
  g.fillRect(px + 3, 10, 4, 4);
  g.fillStyle = '#5c8a47';
  g.fillRect(px - 11, 16, 22, 6);
  g.fillStyle = '#476e36';
  g.fillRect(px - 4, 14, 11, 6);

  // Brass wall clock frame (hands drawn live in Renderer)
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 11, 5, 22, 22);
  g.fillStyle = '#d4a64a';
  g.fillRect(CLOCK_POS.x - 9, 7, 18, 18);
  g.fillStyle = cream;
  g.fillRect(CLOCK_POS.x - 7, 9, 14, 14);
  // Hour ticks
  g.fillStyle = ink;
  g.fillRect(CLOCK_POS.x - 1, 9, 2, 2);
  g.fillRect(CLOCK_POS.x - 1, 21, 2, 2);
  g.fillRect(CLOCK_POS.x - 7, 15, 2, 2);
  g.fillRect(CLOCK_POS.x + 5, 15, 2, 2);

  // Ornate guild chalkboard
  const bx = 465;
  g.fillStyle = ink;
  g.fillRect(bx - 58, 4, 116, 28);
  g.fillStyle = '#9a683f';
  g.fillRect(bx - 56, 6, 112, 24);
  g.fillStyle = '#294834';
  g.fillRect(bx - 52, 9, 104, 18);
  g.fillStyle = gold;
  g.fillRect(bx - 45, 14, 8, 8);
  g.fillRect(bx - 43, 22, 4, 2);
  g.fillStyle = 'rgba(245, 232, 200, 0.78)';
  g.fillRect(bx - 30, 13, 44, 2);
  g.fillRect(bx - 30, 19, 64, 2);
  g.fillRect(bx + 20, 13, 24, 2);
  g.fillStyle = woodMid;
  g.fillRect(bx - 44, 29, 88, 3);
  g.fillStyle = cream;
  g.fillRect(bx - 22, 28, 7, 2);
  g.fillStyle = '#e8923a';
  g.fillRect(bx + 14, 28, 8, 2);

  // Small guild crest tapestry between right window & sconce
  const gx = 708;
  g.fillStyle = ink;
  g.fillRect(gx - 12, 4, 24, 24);
  g.fillStyle = woodLight;
  g.fillRect(gx - 13, 3, 26, 3);
  g.fillStyle = '#38516b';
  g.fillRect(gx - 10, 7, 20, 18);
  g.fillStyle = gold;
  g.fillRect(gx - 4, 11, 8, 8);
  g.fillRect(gx - 2, 19, 4, 2);

  // Brass wall sconces
  for (const lx of SCONCES) {
    g.fillStyle = ink;
    g.fillRect(lx - 4, 11, 8, 12);
    g.fillStyle = '#8b5e3c';
    g.fillRect(lx - 3, 17, 6, 4);
    g.fillStyle = gold;
    g.fillRect(lx - 2, 13, 4, 6);
  }

  // Soft perimeter AO along left, right, and bottom walls
  g.fillStyle = 'rgba(36, 22, 14, 0.16)';
  g.fillRect(wallMargin, topWall, 8, height - topWall - wallMargin);
  g.fillRect(width - wallMargin - 8, topWall, 8, height - topWall - wallMargin);
  g.fillRect(wallMargin, height - wallMargin - 8, width - wallMargin * 2, 8);

  // Perimeter timber walls
  g.fillStyle = woodDark;
  g.fillRect(0, topWall, wallMargin, height - topWall);
  g.fillRect(width - wallMargin, topWall, wallMargin, height - topWall);
  g.fillRect(0, height - wallMargin, width, wallMargin);

  g.fillStyle = woodMid;
  g.fillRect(wallMargin - 3, topWall, 3, height - topWall - wallMargin + 3);
  g.fillRect(width - wallMargin, topWall, 3, height - topWall - wallMargin + 3);
  g.fillRect(wallMargin - 3, height - wallMargin, width - (wallMargin - 3) * 2, 3);

  g.fillStyle = ink;
  g.fillRect(wallMargin - 1, topWall, 1, height - topWall - wallMargin + 1);
  g.fillRect(width - wallMargin, topWall, 1, height - topWall - wallMargin + 1);
  g.fillRect(wallMargin - 1, height - wallMargin, width - (wallMargin - 1) * 2, 1);
}

function drawLoungeLampBase(g, x, y) {
  // Subtle cozy corner lamp beside the sofa (visual ornament outside collision box)
  g.fillStyle = 'rgba(36, 22, 14, 0.25)';
  g.fillRect(x - 6, y + 6, 12, 4);
  g.fillStyle = ink;
  g.fillRect(x - 5, y + 3, 10, 5);
  g.fillRect(x - 2, y - 10, 4, 15);
  g.fillRect(x - 6, y - 17, 12, 8);
  g.fillStyle = gold;
  g.fillRect(x - 1, y - 9, 2, 13);
  g.fillStyle = '#ffe596';
  g.fillRect(x - 5, y - 16, 10, 6);
  g.fillStyle = '#fff8de';
  g.fillRect(x - 3, y - 15, 6, 3);
}
