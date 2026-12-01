import { Config } from '../shared/config.js';
import { PALETTE } from './palette.js';

const { outline, woodDark, woodMid, woodLight, woodHi, gold, blossomMid, blossomHi } = PALETTE;

const canopyCache = new Map();
let cachedPondBase = null;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function upscale2x(raw) {
  const { c, ctx } = makeCanvas(raw.width * 2, raw.height * 2);
  ctx.drawImage(raw, 0, 0, c.width, c.height);
  return c;
}

function px2(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(w / 2) * 2 || 2, Math.round(h / 2) * 2 || 2);
}

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

const BAYER2 = [
  [0.0, 0.5],
  [0.75, 0.25],
];

/**
 * Bakes the sunlit Courtyard Park grounds (x = hallWidth .. width) onto the unified 2x pixel grid:
 * - Warm golden morning sky horizon with sculpted clouds, distant village & hills, stone/cedar balustrade
 * - Bayer-dithered sunlit spring meadow with rich clovers & wildflower species
 * - Tudor cottage east wall with mossy stone chimney, ivy tendrils, flowerbox & terracotta eave
 * - Crushed-earth garden trail with 2x pixel limestone flagstones, moss tufts & courtyard plaza
 */
export function drawParkGround(g) {
  const { width, height, hallWidth, parkHorizon } = Config.WORLD;
  const pxStart = hallWidth;
  const horizon = parkHorizon || 92;

  // 1. Warm morning sky horizon, distant village hills & split-rail overlook
  drawSkyHorizon(g, pxStart, width, horizon);

  // 2. Smooth 2x2 Bayer-dithered sunlit meadow
  g.fillStyle = PALETTE.grassMid;
  g.fillRect(pxStart, horizon, width - pxStart, height - horizon);

  for (let py = horizon; py < height; py += 2) {
    const by = (py >> 1) & 1;
    for (let pxX = pxStart; pxX < width; pxX += 2) {
      const bx = (pxX >> 1) & 1;
      const n =
        smoothNoise(pxX * 0.013, py * 0.018) * 0.68 +
        smoothNoise(pxX * 0.036 + 23, py * 0.036 + 11) * 0.32;
      const dither = (BAYER2[by][bx] - 0.375) * 0.09;
      const v = n + dither;
      if (v > 0.66) {
        g.fillStyle = PALETTE.grassLight;
        g.fillRect(pxX, py, 2, 2);
      } else if (v > 0.57) {
        g.fillStyle = '#6ca947';
        g.fillRect(pxX, py, 2, 2);
      } else if (v < 0.35) {
        g.fillStyle = '#538a35';
        g.fillRect(pxX, py, 2, 2);
      }
    }
  }

  // Soft depth shadow tucked cleanly below the meadow overlook
  g.fillStyle = 'rgba(45, 23, 13, 0.16)';
  g.fillRect(pxStart, horizon, width - pxStart, 4);

  // 3. Soft pixel tree canopy ground shadows
  for (const p of Config.PROPS) {
    if (p.type !== 'tree') continue;
    drawPixelOval(g, p.x + 2, p.y + 4, 38, 14, 'rgba(32, 54, 18, 0.18)');
    drawPixelOval(g, p.x, p.y + 3, 24, 9, 'rgba(32, 54, 18, 0.14)');
  }

  // 4. Crushed-sand garden trail & 2x pixel limestone flagstones
  drawFlagstonePathAndPlaza(g, pxStart);

  // 5. Crisp 2x pixel grass tufts, clovers & wildflower clusters
  drawMeadowFoliage(g, pxStart, width, height, horizon);

  // Fallen cherry petals scattered softly around blossom trees (2px crisp petals)
  for (const p of Config.PROPS) {
    if (p.type !== 'tree' || p.variant !== 'blossom') continue;
    for (let i = 0; i < 18; i++) {
      const a = hash2(i + p.x, 41) * Math.PI * 2;
      const rad = 14 + hash2(i, p.y + 77) * 34;
      const pxP = Math.round((p.x + Math.cos(a) * rad) / 2) * 2;
      const pyP = Math.round((p.y + 2 + Math.sin(a) * rad * 0.55) / 2) * 2;
      g.fillStyle = i % 2 === 0 ? blossomMid : '#ffdbe5';
      g.fillRect(pxP, pyP, i % 3 === 0 ? 4 : 2, 2);
    }
  }

  // 6. Tudor cottage east exterior wall, chimney, terracotta eave, ivy & doorway pots
  drawBuildingEastExterior(g, pxStart, height, horizon);
}

function drawPixelOval(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let dy = -ry; dy <= ry; dy += 2) {
    const t = dy / ry;
    if (Math.abs(t) > 1) continue;
    const hw = Math.round((Math.sqrt(1 - t * t) * rx) / 2) * 2;
    if (hw > 0) g.fillRect(Math.round((cx - hw) / 2) * 2, Math.round((cy + dy) / 2) * 2, hw * 2, 2);
  }
}

function drawSkyHorizon(g, pxStart, width, horizon) {
  const skyBands = ['#5caee0', '#73c0ea', '#8fd1f3', '#b0e2fa', '#d1effb', '#ebf7e4'];
  const bandH = Math.ceil((horizon - 16) / skyBands.length);
  for (let i = 0; i < skyBands.length; i++) {
    g.fillStyle = skyBands[i];
    g.fillRect(pxStart, i * bandH, width - pxStart, bandH + 2);
  }

  // Crisp 2x pixel cumulus clouds with warm cream highlights
  for (const [cx, cy, w] of [
    [1068, 46, 66],
    [1260, 20, 86],
    [1392, 48, 72],
    [1642, 44, 70],
    [1766, 18, 64],
  ]) {
    g.fillStyle = '#bcdff2';
    g.fillRect(cx + 2, cy + 8, w - 4, 4);
    g.fillStyle = '#e5f5fd';
    g.fillRect(cx + 6, cy + 4, w - 12, 6);
    g.fillStyle = '#ffffff';
    g.fillRect(cx + 12, cy, Math.round((w * 0.44) / 2) * 2, 6);
    g.fillRect(cx + Math.round((w * 0.46) / 2) * 2, cy + 2, Math.round((w * 0.34) / 2) * 2, 4);
  }

  // Distant rolling meadow hills snapped to 2x grid
  for (let hx = pxStart; hx < width; hx += 2) {
    const farH = 22 + Math.round((Math.sin(hx * 0.007 + 0.9) * 5 + Math.cos(hx * 0.015) * 3) / 2) * 2;
    g.fillStyle = '#89bf98';
    g.fillRect(hx, horizon - farH - 4, 2, farH + 4);

    const nearH = 12 + Math.round((Math.sin(hx * 0.012 + 0.4) * 4 + Math.cos(hx * 0.024) * 2) / 2) * 2;
    g.fillStyle = '#6ca854';
    g.fillRect(hx, horizon - nearH - 2, 2, nearH + 2);
    g.fillStyle = '#568d3e';
    g.fillRect(hx, horizon - Math.round((nearH * 0.5) / 2) * 2, 2, Math.round((nearH * 0.5) / 2) * 2);
  }

  // Charming distant valley cottage & tiny windmill silhouette on horizon
  const vx = 1564;
  const vy = horizon - 20;
  g.fillStyle = '#f0dec0';
  g.fillRect(vx, vy + 4, 16, 8);
  g.fillStyle = '#b34b39';
  g.fillRect(vx - 2, vy, 20, 4);
  g.fillRect(vx + 2, vy - 2, 12, 2);
  g.fillStyle = '#5c3b28';
  g.fillRect(vx + 6, vy + 8, 4, 4);
  g.fillStyle = '#d9b589';
  g.fillRect(vx + 22, vy - 4, 6, 16);
  g.fillStyle = '#8c5b3a';
  g.fillRect(vx + 20, vy - 6, 10, 4);
  g.fillStyle = '#f5ebd6';
  g.fillRect(vx + 18, vy - 6, 4, 2);
  g.fillRect(vx + 28, vy - 6, 4, 2);
  g.fillRect(vx + 24, vy - 10, 2, 4);
  g.fillRect(vx + 24, vy, 2, 4);

  // Rounded distant tree clusters along rolling hill crest
  for (const [tx, tw, th] of [
    [1040, 16, 10], [1128, 20, 12], [1262, 18, 10],
    [1418, 22, 12], [1518, 16, 10], [1648, 20, 12], [1812, 18, 10],
  ]) {
    const crestY = horizon - (12 + Math.round((Math.sin(tx * 0.012 + 0.4) * 4 + Math.cos(tx * 0.024) * 2) / 2) * 2);
    const hw = Math.floor(tw / 2);
    g.fillStyle = '#477834';
    g.fillRect(tx - hw, crestY - th + 4, tw, th - 2);
    g.fillRect(tx - hw + 2, crestY - th + 2, tw - 4, th - 2);
    g.fillStyle = '#659e4a';
    g.fillRect(tx - hw + 4, crestY - th + 2, tw - 8, th - 4);
    g.fillRect(tx - hw + 6, crestY - th, tw - 12, 4);
  }

  // Warm cedar split-rail overlook fence with mossy stone piers
  g.fillStyle = '#477b31';
  g.fillRect(pxStart, horizon - 4, width - pxStart, 4);
  g.fillStyle = outline;
  g.fillRect(pxStart, horizon - 10, width - pxStart, 4);
  g.fillStyle = woodHi;
  g.fillRect(pxStart, horizon - 10, width - pxStart, 2);
  g.fillStyle = woodDark;
  g.fillRect(pxStart, horizon - 8, width - pxStart, 2);

  for (let fx = pxStart + 32; fx < width - 16; fx += 52) {
    const isStonePier = ((fx - pxStart - 32) % 156) === 0;
    if (isStonePier) {
      g.fillStyle = outline;
      g.fillRect(fx - 4, horizon - 16, 10, 16);
      g.fillStyle = '#9e9283';
      g.fillRect(fx - 2, horizon - 14, 6, 14);
      g.fillStyle = '#d1c7b6';
      g.fillRect(fx - 2, horizon - 14, 6, 2);
      g.fillStyle = '#5d963e';
      g.fillRect(fx - 2, horizon - 6, 4, 4);
    } else {
      g.fillStyle = outline;
      g.fillRect(fx - 2, horizon - 14, 6, 14);
      g.fillStyle = woodMid;
      g.fillRect(fx, horizon - 12, 2, 12);
      g.fillStyle = woodHi;
      g.fillRect(fx, horizon - 12, 2, 2);
    }

    if ((fx % 104) > 40) {
      g.fillStyle = '#477830';
      g.fillRect(fx - 6, horizon - 2, 12, 2);
      g.fillStyle = '#85c956';
      g.fillRect(fx - 4, horizon - 4, 2, 2);
      g.fillRect(fx + 4, horizon - 4, 2, 2);
    }
  }
}

function drawMeadowFoliage(g, pxStart, width, height, horizon) {
  for (let gy = horizon + 12; gy < height - 10; gy += 16) {
    for (let gx = pxStart + 26; gx < width - 14; gx += 22) {
      const h = hash2(gx, gy);
      const jx = Math.round((gx + hash2(gx + 7, gy) * 14) / 2) * 2;
      const jy = Math.round((gy + hash2(gx, gy + 13) * 10) / 2) * 2;

      const onPath = jx < 1580 && jy > 245 && jy < 365;
      const inPond = Math.hypot((jx - 1468) / 86, (jy - 438) / 54) < 1.08;
      if (onPath || inPond) continue;

      if (h < 0.28) {
        // Lush 2px grass tuft
        g.fillStyle = '#4b8030';
        g.fillRect(jx, jy + 2, 6, 2);
        g.fillStyle = '#89cd59';
        g.fillRect(jx, jy, 2, 2);
        g.fillRect(jx + 4, jy - 2, 2, 4);
      } else if (h >= 0.28 && h < 0.34) {
        // Soft clover patch
        g.fillStyle = '#467a2c';
        g.fillRect(jx, jy, 4, 4);
        g.fillStyle = '#7ac24e';
        g.fillRect(jx + 2, jy, 2, 2);
      } else if (h > 0.85) {
        // Wildflowers: daisies, buttercups, lavender & poppies
        g.fillStyle = '#41702a';
        g.fillRect(jx - 2, jy + 2, 6, 2);
        const col =
          h > 0.96 ? '#fff7dc' :
          h > 0.92 ? '#ffd857' :
          h > 0.88 ? '#e36459' :
          '#b09cff';
        g.fillStyle = col;
        g.fillRect(jx, jy, 4, 2);
        if (h > 0.92) g.fillRect(jx + 4, jy + 2, 2, 2);
        g.fillStyle = h > 0.96 ? '#e8a825' : '#fff9e6';
        g.fillRect(jx + 2, jy, 2, 2);
      }
    }
  }
}

function drawPixelFlagstone(g, cx, cy, halfW, halfH, baseCol, hiCol, edgeCol) {
  const sx = Math.round(cx / 2) * 2;
  const sy = Math.round(cy / 2) * 2;
  const hw = Math.round(halfW / 2) * 2;
  const hh = Math.round(halfH / 2) * 2;

  g.fillStyle = edgeCol;
  g.fillRect(sx - hw + 2, sy - hh + 4, hw * 2 - 4, hh * 2);
  g.fillRect(sx - hw, sy - hh + 4, hw * 2, hh * 2 - 2);

  g.fillStyle = baseCol;
  g.fillRect(sx - hw + 2, sy - hh, hw * 2 - 4, hh * 2);
  g.fillRect(sx - hw, sy - hh + 2, hw * 2, hh * 2 - 4);

  g.fillStyle = hiCol;
  g.fillRect(sx - hw + 2, sy - hh, hw * 2 - 6, 2);
  g.fillRect(sx - hw, sy - hh + 2, 2, hh * 2 - 6);
}

function drawFlagstonePathAndPlaza(g, pxStart) {
  const pathSamples = [];
  for (let x = 1018; x <= 1378; x += 10) {
    pathSamples.push([x, 316 - Math.sin(((x - 1018) / 360) * Math.PI) * 14]);
  }

  // Pixelated mossy verge + warm crushed gravel path
  drawPixelOval(g, pxStart + 42, 316, 44, 36, '#4f8233');
  for (const [x, cy] of pathSamples) drawPixelOval(g, x, cy, 24, 22, '#4f8233');
  drawPixelOval(g, 1468, 304, 114, 52, '#4f8233');

  drawPixelOval(g, pxStart + 42, 316, 40, 32, '#b0956a');
  for (const [x, cy] of pathSamples) drawPixelOval(g, x, cy, 20, 18, '#b0956a');
  drawPixelOval(g, 1468, 304, 108, 46, '#b0956a');

  drawPixelOval(g, pxStart + 42, 316, 32, 24, '#c4ab7d');
  for (const [x, cy] of pathSamples) drawPixelOval(g, x, cy, 14, 12, '#c4ab7d');
  drawPixelOval(g, 1468, 304, 100, 40, '#c4ab7d');

  // Subtle 2px gravel pebbles
  for (let i = 0; i < 64; i++) {
    const t = i / 64;
    const gx = Math.round((986 + t * 570 + (hash2(i, 9) - 0.5) * 18) / 2) * 2;
    const baseY = gx < 1380 ? 316 - Math.sin(((Math.max(1018, gx) - 1018) / 360) * Math.PI) * 14 : 304;
    const gy = Math.round((baseY + (hash2(i, 21) - 0.5) * 32) / 2) * 2;
    g.fillStyle = i % 2 === 0 ? '#a1865a' : '#dbc497';
    g.fillRect(gx, gy, 2, 2);
  }

  const tones = [
    ['#cfc2a9', '#ebe2cf', '#8c7d66'],
    ['#c4b69d', '#e4dac6', '#857761'],
    ['#d5c8b0', '#f0e7d4', '#94846b'],
  ];

  // Porch apron & winding stepping flagstones
  const stones = [
    [994, 302, 12, 8], [1016, 304, 10, 6], [996, 326, 12, 8], [1018, 330, 10, 6],
    [1046, 314, 12, 8], [1072, 322, 10, 6], [1096, 306, 12, 8], [1124, 316, 12, 6],
    [1152, 300, 10, 8], [1178, 312, 12, 6], [1206, 298, 12, 8], [1234, 310, 10, 6],
    [1262, 298, 12, 8], [1292, 310, 12, 8], [1322, 302, 10, 6], [1350, 312, 12, 8],
  ];
  for (let i = 0; i < stones.length; i++) {
    const [sx, sy, hw, hh] = stones[i];
    const [b, h, e] = tones[i % tones.length];
    drawPixelFlagstone(g, sx, sy, hw, hh, b, h, e);
  }

  // Sunlit fitted stone courtyard plaza beneath park bench
  for (let ty = 270; ty <= 336; ty += 16) {
    const row = Math.round((ty - 270) / 16);
    for (let tx = 1380 + (row % 2) * 14; tx <= 1556; tx += 28) {
      const dx = (tx - 1468) / 94;
      const dy = (ty - 304) / 36;
      if (dx * dx + dy * dy > 1.0) continue;
      const jx = Math.round(((hash2(tx, ty) - 0.5) * 4) / 2) * 2;
      const jy = Math.round(((hash2(ty, tx) - 0.5) * 4) / 2) * 2;
      const [b, h, e] = tones[(row + tx) % tones.length];
      drawPixelFlagstone(g, tx + jx, ty + jy, 12, 6, b, h, e);
      // Tiny moss tuft tucked beside occasional flagstones
      if (hash2(tx + 3, ty + 7) > 0.72) {
        g.fillStyle = '#5c993b';
        g.fillRect(tx + jx + 10, ty + jy + 4, 4, 2);
      }
    }
  }
}

function drawBuildingEastExterior(g, hallX, height, horizon) {
  // Terracotta shingle cottage roof eave snapped to 2x grid
  g.fillStyle = '#4e1f18';
  g.fillRect(hallX, 0, 22, horizon + 4);

  for (let ry = 0; ry < horizon + 2; ry += 6) {
    const t = ry / (horizon + 2);
    const eaveW = Math.round((16 + t * 14) / 2) * 2;
    g.fillStyle = '#6b271e';
    g.fillRect(hallX, ry, eaveW, 6);
    g.fillStyle = '#a34435';
    g.fillRect(hallX, ry + 2, eaveW - 2, 4);
    g.fillStyle = '#bd5848';
    g.fillRect(hallX + 2, ry + 2, Math.max(4, eaveW - 6), 2);
    g.fillStyle = '#571f17';
    g.fillRect(hallX + eaveW - 4, ry + 4, 4, 2);
  }

  // Mossy stone cottage chimney & terracotta pot (smoke puffs animate above in renderer.js!)
  g.fillStyle = outline;
  g.fillRect(hallX + 2, 12, 16, 30);
  g.fillStyle = '#8d8173';
  g.fillRect(hallX + 4, 14, 12, 26);
  g.fillStyle = '#aba090';
  g.fillRect(hallX + 4, 14, 6, 20);
  g.fillStyle = '#665b50';
  g.fillRect(hallX + 4, 26, 12, 2);
  g.fillStyle = '#5c943c';
  g.fillRect(hallX + 10, 32, 6, 6);
  // Chimney rim & terracotta flue pot
  g.fillStyle = outline;
  g.fillRect(hallX, 10, 20, 6);
  g.fillStyle = '#bab0a0';
  g.fillRect(hallX + 2, 12, 16, 2);
  g.fillStyle = outline;
  g.fillRect(hallX + 6, 2, 8, 10);
  g.fillStyle = '#b85639';
  g.fillRect(hallX + 8, 4, 4, 6);

  g.fillStyle = woodDark;
  g.fillRect(hallX, horizon - 2, 30, 6);
  g.fillStyle = woodLight;
  g.fillRect(hallX, horizon - 2, 28, 2);
  g.fillStyle = 'rgba(45, 23, 13, 0.24)';
  g.fillRect(hallX, horizon + 4, 24, 4);

  // Tudor warm cream plaster & oak timber wall
  g.fillStyle = outline;
  g.fillRect(hallX, horizon + 4, 20, height - horizon - 4);
  g.fillStyle = '#ead9b8';
  g.fillRect(hallX + 2, horizon + 4, 16, height - horizon - 4);
  g.fillStyle = '#998b79';
  g.fillRect(hallX + 2, height - 26, 16, 26);
  g.fillStyle = '#75685a';
  g.fillRect(hallX + 2, height - 28, 16, 2);

  g.fillStyle = woodMid;
  g.fillRect(hallX + 2, horizon + 4, 4, height - horizon - 4);
  g.fillRect(hallX + 14, horizon + 4, 4, height - horizon - 4);
  for (let wy = horizon + 44; wy < height - 32; wy += 94) {
    if (wy > 246 && wy < 388) continue;
    g.fillStyle = woodMid;
    g.fillRect(hallX + 2, wy, 16, 6);
    g.fillStyle = woodLight;
    g.fillRect(hallX + 2, wy, 16, 2);
  }

  // Creeping cottage ivy tendrils along Tudor plaster
  for (const [ix, iy] of [
    [hallX + 14, 110], [hallX + 16, 118], [hallX + 12, 124],
    [hallX + 14, 434], [hallX + 16, 444], [hallX + 12, 452], [hallX + 14, 520],
  ]) {
    g.fillStyle = '#366122';
    g.fillRect(ix, iy, 6, 8);
    g.fillStyle = '#68ad44';
    g.fillRect(ix + 2, iy, 4, 4);
  }

  // Shuttered cottage side window + warm indoor glow + flower planter box
  g.fillStyle = outline;
  g.fillRect(hallX + 10, 152, 12, 46);
  g.fillStyle = '#f2c15a';
  g.fillRect(hallX + 12, 154, 8, 42);
  g.fillStyle = '#fff5cf';
  g.fillRect(hallX + 14, 158, 4, 12);
  g.fillRect(hallX + 14, 178, 4, 10);
  g.fillStyle = woodMid;
  g.fillRect(hallX + 12, 172, 8, 4);

  g.fillStyle = woodDark;
  g.fillRect(hallX + 12, 198, 12, 8);
  g.fillStyle = '#4c8231';
  g.fillRect(hallX + 12, 194, 12, 4);
  g.fillStyle = '#d94c45';
  g.fillRect(hallX + 14, 190, 4, 4);
  g.fillRect(hallX + 20, 192, 4, 4);
  g.fillStyle = '#ffd65c';
  g.fillRect(hallX + 18, 190, 2, 2);

  // Cozy timber doorway threshold (doors animate on top)
  g.fillStyle = outline;
  g.fillRect(hallX, 262, 18, 108);
  g.fillStyle = woodDark;
  g.fillRect(hallX + 2, 264, 14, 104);
  g.fillStyle = woodLight;
  g.fillRect(hallX + 4, 266, 10, 4);
  g.fillRect(hallX + 4, 362, 10, 4);
  g.fillStyle = '#a38d67';
  g.fillRect(hallX + 2, 270, 14, 92);

  // Twin terracotta flower pots flanking cottage entrance
  for (const py of [246, 376]) {
    g.fillStyle = 'rgba(45, 23, 13, 0.24)';
    g.fillRect(hallX + 16, py + 12, 10, 4);
    g.fillStyle = '#63291b';
    g.fillRect(hallX + 14, py + 4, 10, 10);
    g.fillStyle = '#b85639';
    g.fillRect(hallX + 16, py + 6, 6, 6);
    g.fillStyle = '#d46e4c';
    g.fillRect(hallX + 14, py + 2, 10, 4);
    g.fillStyle = '#3d7028';
    g.fillRect(hallX + 14, py - 2, 10, 6);
    g.fillStyle = '#6ab344';
    g.fillRect(hallX + 16, py - 4, 6, 4);
    g.fillStyle = py < 300 ? blossomMid : '#ffd857';
    g.fillRect(hallX + 18, py - 2, 2, 2);
  }
}

function drawMossBoulder(ctx, cx, cy, rx, ry, mossy = true) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      const n = smoothNoise((cx + x) * 0.35, (cy + y) * 0.35) * 0.22;
      const d = Math.hypot(x / rx, y / ry) + n - 0.11;
      if (d > 1.0) continue;
      if (d > 0.80) ctx.fillStyle = '#4c4239';
      else if (mossy && y < -ry * 0.15 && x < rx * 0.45 && d < 0.78) {
        ctx.fillStyle = y < -ry * 0.45 ? '#7ec456' : '#539436';
      } else if (y < -ry * 0.2) {
        ctx.fillStyle = '#d4c9b8';
      } else if (y > ry * 0.35) {
        ctx.fillStyle = '#756b5e';
      } else {
        ctx.fillStyle = '#a39788';
      }
      ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

function getPondBase(w, h) {
  if (cachedPondBase) return cachedPondBase;
  const rx = Math.round(w / 4);
  const ry = Math.round(h / 4);
  const padX = rx + 11;
  const padY = ry + 11;
  const { c, ctx } = makeCanvas(padX * 2, padY * 2);

  for (let py = 2; py < padY * 2 - 2; py++) {
    for (let pxX = 2; pxX < padX * 2 - 2; pxX++) {
      const nx = (pxX - padX) / (rx - 2);
      const ny = (py - padY) / (ry - 2);
      const lobe = Math.sin(Math.atan2(ny, nx) * 2.0 + 0.4) * 0.08 + Math.cos(Math.atan2(ny, nx) * 3.0) * 0.05;
      const d = Math.hypot(nx, ny) + lobe;

      if (d > 1.13) continue;
      if (d > 1.02) {
        ctx.fillStyle = ny < 0 ? '#4d8732' : '#59943b';
      } else if (d > 0.94) {
        ctx.fillStyle = ny < 0.2 ? '#4d412f' : '#857050';
      } else if (d > 0.84) {
        ctx.fillStyle = ny < -0.25 ? '#2d687d' : '#58a8bd';
      } else if (d > 0.58) {
        ctx.fillStyle = '#479bb5';
      } else {
        ctx.fillStyle = '#367e99';
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }

  ctx.fillStyle = 'rgba(205, 243, 255, 0.24)';
  ctx.fillRect(padX - 16, padY - 7, 22, 5);
  ctx.fillRect(padX - 13, padY - 9, 16, 9);

  drawMossBoulder(ctx, padX - rx + 6, padY - 4, 6, 4, true);
  drawMossBoulder(ctx, padX - rx + 12, padY - 7, 4, 3, true);
  drawMossBoulder(ctx, padX + rx - 9, padY - 9, 6, 4, true);
  drawMossBoulder(ctx, padX + rx - 4, padY - 5, 4, 3, false);
  drawMossBoulder(ctx, padX - 5, padY + ry - 2, 5, 3, false);
  drawMossBoulder(ctx, padX + 2, padY + ry - 2, 3, 2, true);

  cachedPondBase = { canvas: upscale2x(c), padX: padX * 2, padY: padY * 2 };
  return cachedPondBase;
}

export function drawPond(ctx, p, now, reducedMotion) {
  const cx = Math.round(p.x / 2) * 2;
  const cy = Math.round(p.y / 2) * 2;
  const rx = Math.round(p.w / 2);
  const t = reducedMotion ? 0 : now * 0.001;

  const base = getPondBase(p.w, p.h);
  ctx.drawImage(base.canvas, cx - base.padX, cy - base.padY);

  const r1 = Math.round(Math.sin(t * 1.6) * 2) * 2;
  const r2 = Math.round(Math.cos(t * 1.3) * 2) * 2;
  px2(ctx, cx - 22 + r1, cy - 12, 14, 2, PALETTE.waterFoam);
  px2(ctx, cx + 6 - r2, cy + 8, 16, 2, PALETTE.waterFoam);
  px2(ctx, cx - 8 + r2, cy + 16, 10, 2, '#c9f8ff');

  const drawKoi = (phase, rxOrb, ryOrb, colBody, colSpot) => {
    const a = t * 0.72 + phase;
    const fx = Math.round((cx + Math.cos(a) * rxOrb) / 2) * 2;
    const fy = Math.round((cy + Math.sin(a * 2) * ryOrb * 0.55) / 2) * 2;
    const dir = -Math.sin(a) >= 0 ? 1 : -1;
    const wiggle = Math.round(Math.sin(t * 5.2 + phase)) * 2;
    px2(ctx, fx - dir * 4, fy + wiggle, 2, 2, colBody);
    px2(ctx, fx - dir * 2, fy, 4, 2, colBody);
    px2(ctx, fx + dir * 2, fy, 2, 2, colSpot);
  };
  drawKoi(0.4, 24, 15, '#e86a2c', '#f5e8c8');
  drawKoi(3.5, 19, 12, '#f08b33', '#ffffff');

  const bob = Math.round(Math.sin(t * 1.9)) * 2;
  px2(ctx, cx - 28, cy + 4 + bob, 12, 8, PALETTE.sageDark);
  px2(ctx, cx - 26, cy + 6 + bob, 8, 4, PALETTE.sage);
  px2(ctx, cx - 22, cy + 6 + bob, 4, 2, '#479bb5');
  px2(ctx, cx - 24, cy + 4 + bob, 6, 4, blossomMid);
  px2(ctx, cx - 22, cy + 2 + bob, 2, 2, blossomHi);

  px2(ctx, cx + 18, cy - 12 - bob, 10, 6, PALETTE.sageDark);
  px2(ctx, cx + 20, cy - 10 - bob, 6, 4, PALETTE.sage);
  px2(ctx, cx + 22, cy - 10 - bob, 4, 2, '#479bb5');

  const reedSway = Math.round(Math.sin(t * 2.1)) * 2;
  px2(ctx, cx + rx - 12, cy + 8, 2, 12, '#3a6627');
  px2(ctx, cx + rx - 12 + reedSway, cy, 2, 8, '#558f36');
  px2(ctx, cx + rx - 14 + reedSway, cy, 4, 4, '#6e3d23');
  px2(ctx, cx + rx - 6, cy + 10, 2, 10, '#3a6627');
  px2(ctx, cx + rx - 6 + reedSway, cy + 4, 2, 6, '#6cb046');
}

function getSculptedTreeCrown(variant) {
  const key = `crown|${variant}`;
  const cached = canopyCache.get(key);
  if (cached) return cached;

  const w = 49;
  const h = 39;
  const { c, ctx } = makeCanvas(w, h);

  const palettes = {
    oak: { edge: '#1e3817', shadow: '#2d5721', dark: '#3c732b', mid: '#56993b', light: '#76bd51', hi: '#a3e06e' },
    birch: { edge: '#23421a', shadow: '#356625', dark: '#488531', mid: '#68ad44', light: '#8ed15d', hi: '#c0ed88' },
    blossom: { edge: '#591e32', shadow: '#873150', dark: '#b0486a', mid: '#de7394', light: '#f5a4bd', hi: '#ffdee8' },
  };
  const pal = palettes[variant] || palettes.oak;

  const clusters = [
    [24.5, 24, 15, 11, 0.10],
    [12.5, 24, 10.5, 9, 0.06],
    [36.5, 23.5, 10.5, 9, 0.16],
    [17, 14, 11.5, 10, -0.06],
    [32, 14.5, 11, 9.5, 0.04],
    [24.5, 10, 10, 8, -0.08],
  ];

  for (let py = 0; py < h; py++) {
    for (let pxX = 0; pxX < w; pxX++) {
      let bestDist = 99;
      let secondDist = 99;
      let bestBias = 0;
      let bestTopness = 0;

      for (let i = 0; i < clusters.length; i++) {
        const [cx, cy, rx, ry, bias] = clusters[i];
        const dx = (pxX + 0.5 - cx) / rx;
        const dy = (py + 0.5 - cy) / ry;
        const d = Math.hypot(dx, dy);
        if (d < bestDist) {
          secondDist = bestDist;
          bestDist = d;
          bestBias = bias;
          bestTopness = dy;
        } else if (d < secondDist) {
          secondDist = d;
        }
      }

      const leafTex = smoothNoise(pxX * 0.45 + 3, py * 0.45 + 7) * 0.22 + (hash2(pxX, py) - 0.5) * 0.08;
      const edgeVal = bestDist + leafTex * 0.80;
      if (edgeVal > 1.03) continue;

      if (edgeVal > 0.89) {
        ctx.fillStyle = pal.edge;
      } else {
        const crevice = bestDist > 0.72 && py > 14 && secondDist > 0.84 ? 0.16 : 0;
        const shade =
          (py / h) * 0.45 +
          (pxX / w) * 0.22 +
          bestTopness * 0.26 +
          bestBias +
          crevice +
          (leafTex - 0.11) * 0.85;

        if (shade < 0.26) ctx.fillStyle = pal.hi;
        else if (shade < 0.44) ctx.fillStyle = pal.light;
        else if (shade < 0.62) ctx.fillStyle = pal.mid;
        else if (shade < 0.79) ctx.fillStyle = pal.dark;
        else ctx.fillStyle = pal.shadow;
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }

  const out = upscale2x(c);
  canopyCache.set(key, out);
  return out;
}

function getSculptedTreeTrunk(variant) {
  const key = `trunk|${variant}`;
  const cached = canopyCache.get(key);
  if (cached) return cached;

  const w = 24;
  const h = 25;
  const { c, ctx } = makeCanvas(w, h);
  const cx = 12;
  const isBirch = variant === 'birch';
  const isBlossom = variant === 'blossom';

  const pal = isBirch
    ? { edge: '#332820', dark: '#a3957f', mid: '#dcd2be', hi: '#fff9ed', groove: '#594e43' }
    : isBlossom
      ? { edge: outline, dark: '#4a2621', mid: '#6e3d35', hi: '#96594d', groove: '#361a16' }
      : { edge: outline, dark: woodDark, mid: woodMid, hi: woodLight, groove: '#3b2112' };

  ctx.fillStyle = 'rgba(32, 54, 18, 0.22)';
  ctx.fillRect(cx - 8, 21, 16, 2);

  const rootBaseY = 21.5;
  const slim = isBirch ? 0.6 : 0;

  const segDist = (pxX, py, x1, y1, x2, y2, r1, r2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((pxX - x1) * dx + (py - y1) * dy) / lenSq));
    const sx = x1 + dx * t;
    const sy = y1 + dy * t;
    const r = r1 + (r2 - r1) * t;
    return Math.hypot(pxX - sx, py - sy) / Math.max(0.4, r);
  };

  for (let py = 2; py < h - 1; py++) {
    for (let pxX = 2; pxX < w - 2; pxX++) {
      const curve = Math.sin((py / h) * Math.PI * 1.15) * (isBirch ? 0.9 : -0.7);
      const bx = cx + curve;

      const tBole = Math.max(0, Math.min(1, (py - 7) / 13));
      const boleR = 2.3 - slim + Math.pow(tBole, 2.2) * 1.7;
      let d = segDist(pxX, py, bx, 7, cx, 20, 2.2 - slim, 3.8 - slim);
      const waistDx = Math.abs(pxX - bx) / boleR;
      if (py >= 7 && py <= 20) d = Math.min(d, waistDx);

      d = Math.min(d, segDist(pxX, py, bx - 0.5, 9, cx - 6, 3, 1.8 - slim * 0.4, 1.1));
      d = Math.min(d, segDist(pxX, py, bx + 0.5, 8.5, cx + 5.5, 3.5, 1.7 - slim * 0.4, 1.0));
      d = Math.min(d, segDist(pxX, py, bx, 7.5, cx + 0.5, 2.5, 1.4, 0.9));

      d = Math.min(d, segDist(pxX, py, cx - 1.5, 18.5, cx - 6.5, rootBaseY, 1.9, 0.9));
      d = Math.min(d, segDist(pxX, py, cx + 1.5, 18.5, cx + 6.5, rootBaseY, 1.9, 0.9));
      d = Math.min(d, segDist(pxX, py, cx, 19.5, cx - 0.5, rootBaseY + 0.8, 2.0, 1.1));

      const tex = (hash2(pxX * 2, py) - 0.5) * 0.08;
      if (d + tex > 1.02) continue;

      if (d > 0.78) {
        ctx.fillStyle = pal.edge;
      } else {
        const topShadow = py < 11 ? (11 - py) * 0.08 : 0;
        const side = (pxX - bx) / 3.8;
        const val = 0.45 + side * 0.42 + topShadow;
        if (val < 0.25) ctx.fillStyle = pal.hi;
        else if (val < 0.56) ctx.fillStyle = pal.mid;
        else ctx.fillStyle = pal.dark;
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }

  if (isBirch) {
    for (const [lx, ly, lw] of [[cx - 2, 10, 2], [cx, 13, 3], [cx - 2, 16, 2], [cx, 18, 2]]) {
      ctx.fillStyle = pal.groove;
      ctx.fillRect(lx, ly, lw, 1);
    }
  } else if (!isBlossom) {
    ctx.fillStyle = '#1f1008';
    ctx.fillRect(cx - 1, 12, 1, 2);
  } else {
    ctx.fillStyle = blossomHi;
    ctx.fillRect(cx - 5, 21, 1, 1);
    ctx.fillStyle = blossomMid;
    ctx.fillRect(cx + 4, 22, 1, 1);
  }

  for (const [gx, gy] of [[cx - 6, 21], [cx + 5, 21]]) {
    ctx.fillStyle = '#417329';
    ctx.fillRect(gx, gy, 2, 1);
    ctx.fillStyle = '#7ec454';
    ctx.fillRect(gx, gy - 1, 1, 1);
  }

  const out = upscale2x(c);
  canopyCache.set(key, out);
  return out;
}

function getSculptedBush() {
  const key = 'bush|hydrangea';
  const cached = canopyCache.get(key);
  if (cached) return cached;

  const w = 18;
  const h = 12;
  const { c, ctx } = makeCanvas(w, h);
  const clusters = [
    [9, 6.5, 6, 4.5],
    [4.5, 7, 4, 3.5],
    [13.5, 7, 4, 3.5],
    [9, 4, 4.5, 3.5],
  ];
  for (let py = 0; py < h; py++) {
    for (let pxX = 0; pxX < w; pxX++) {
      let best = 99;
      for (const [cx, cy, rx, ry] of clusters) {
        const d = Math.hypot((pxX + 0.5 - cx) / rx, (py + 0.5 - cy) / ry);
        if (d < best) best = d;
      }
      const n = hash2(pxX * 3, py * 3) * 0.16;
      const val = best + n;
      if (val > 1.04) continue;
      if (val > 0.87) ctx.fillStyle = '#1e3c19';
      else {
        const s = (py / h) * 0.65 + (pxX / w) * 0.35 + n;
        ctx.fillStyle = s < 0.44 ? '#8ed460' : s < 0.62 ? '#65b044' : s < 0.80 ? '#44822e' : '#2d5c22';
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }
  const out = upscale2x(c);
  canopyCache.set(key, out);
  return out;
}

export function drawSwayingTree(ctx, p, now, reducedMotion) {
  const x = Math.round(p.x / 2) * 2;
  const y = Math.round(p.y / 2) * 2;
  const variant = p.variant || 'oak';
  const t = reducedMotion ? 0 : now * 0.001;
  const seed = p.x * 0.029 + p.y * 0.017;

  const trunk = getSculptedTreeTrunk(variant);
  ctx.drawImage(trunk, x - 24, y - 41);

  const swayX = Math.round((Math.sin(t * 1.3 + seed) * 2.0 + Math.sin(t * 2.4 + seed * 1.3) * 0.6) / 2) * 2;
  const swayY = Math.round((Math.cos(t * 1.7 + seed) * 0.7) / 2) * 2;

  const crown = getSculptedTreeCrown(variant);
  ctx.drawImage(crown, x - 49 + swayX, y - 90 + swayY);
}

export function drawSwayingBush(ctx, p, now, reducedMotion) {
  const x = Math.round(p.x / 2) * 2;
  const y = Math.round(p.y / 2) * 2;
  const t = reducedMotion ? 0 : now * 0.001;
  const sw = Math.round(Math.sin(t * 1.55 + p.x * 0.05)) * 2;

  ctx.fillStyle = 'rgba(24, 48, 18, 0.20)';
  ctx.fillRect(x - 14, y + 2, 28, 4);

  const bushSprite = getSculptedBush();
  ctx.drawImage(bushSprite, x - 18 + sw, y - 16);

  px2(ctx, x - 10 + sw, y - 8, 4, 4, blossomMid);
  px2(ctx, x - 8 + sw, y - 8, 2, 2, blossomHi);
  px2(ctx, x + 4 + sw, y - 10, 4, 4, '#fff6d4');
  px2(ctx, x + 6 + sw, y - 10, 2, 2, gold);
  px2(ctx, x + sw, y - 4, 4, 4, blossomHi);
}
