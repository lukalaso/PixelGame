import { Config } from '../shared/config.js';
import { PALETTE } from './palette.js';

const { outline, woodDark, woodMid, woodLight, woodHi, gold } = PALETTE;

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

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Simple deterministic pseudo-random [0..1) hash for organic pixel foliage & meadow scatter. */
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
 * Bakes the sunlit Courtyard Park grounds (x = hallWidth .. width):
 * - Crisp daytime sky horizon with sculpted cumulus clouds, hazy hills & oak split-rail overlook
 * - Smooth 2x2 Bayer-dithered meadow grass (zero 4px blocks or polka-dots)
 * - Sculpted Tudor cottage east wall with angled terracotta eave, flower window & porch pots
 * - Crushed-earth garden path with asymmetric flat-top limestone flagstones & courtyard plaza
 */
export function drawParkGround(g) {
  const { width, height, hallWidth, parkHorizon } = Config.WORLD;
  const pxStart = hallWidth;
  const horizon = parkHorizon || 92;

  // 1. Clear sunny sky horizon & distant hills (y = 0 .. horizon)
  drawSkyHorizon(g, pxStart, width, horizon);

  // 2. Smooth 2x2 Bayer-dithered sunlit meadow (zero harsh 4px square stepping)
  g.fillStyle = '#63a342';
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
        g.fillStyle = '#78ba50';
        g.fillRect(pxX, py, 2, 2);
      } else if (v > 0.57) {
        g.fillStyle = '#6dae49';
        g.fillRect(pxX, py, 2, 2);
      } else if (v < 0.35) {
        g.fillStyle = '#569138';
        g.fillRect(pxX, py, 2, 2);
      }
    }
  }

  // Soft depth shadow tucked cleanly below the split-rail meadow overlook
  g.fillStyle = 'rgba(34, 66, 22, 0.16)';
  g.fillRect(pxStart, horizon, width - pxStart, 4);

  // 3. Soft dappled tree canopy shadows on meadow
  for (const p of Config.PROPS) {
    if (p.type !== 'tree') continue;
    g.fillStyle = 'rgba(26, 52, 18, 0.18)';
    g.beginPath();
    g.ellipse(p.x + 2, p.y + 4, 38, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(26, 52, 18, 0.14)';
    g.beginPath();
    g.ellipse(p.x, p.y + 3, 25, 10, 0, 0, Math.PI * 2);
    g.fill();
  }

  // 4. Crushed-sand garden trail & fitted irregular limestone flagstones
  drawFlagstonePathAndPlaza(g, pxStart);

  // 5. Lush grass blades, clover tufts & natural wildflower clusters
  drawMeadowFoliage(g, pxStart, width, height, horizon);

  // Fallen cherry petals scattered softly around blossom tree (x=1692, y=194)
  for (let i = 0; i < 18; i++) {
    const a = hash2(i, 41) * Math.PI * 2;
    const rad = 14 + hash2(i, 77) * 34;
    const pxP = Math.round(1692 + Math.cos(a) * rad);
    const pyP = Math.round(196 + Math.sin(a) * rad * 0.55);
    g.fillStyle = i % 2 === 0 ? '#f6a2ba' : '#ffdbe5';
    g.fillRect(pxP, pyP, i % 3 === 0 ? 2 : 1, 1);
  }

  // 6. Tudor cottage east exterior wall, terracotta roof eave, flower window & doorway pots
  drawBuildingEastExterior(g, pxStart, height, horizon);
}

function drawSkyHorizon(g, pxStart, width, horizon) {
  // Crisp stepped 16-bit morning sky gradient
  const skyBands = ['#5baee0', '#73bee9', '#8ed0f3', '#ace1fa', '#cceffc'];
  const bandH = Math.ceil((horizon - 18) / skyBands.length);
  for (let i = 0; i < skyBands.length; i++) {
    g.fillStyle = skyBands[i];
    g.fillRect(pxStart, i * bandH, width - pxStart, bandH + 1);
  }

  // Sculpted fluffy pixel cumulus clouds (upper sky + horizon band visible from central walkway)
  for (const [cx, cy, w] of [
    [1068, 49, 64],
    [1260, 22, 84],
    [1392, 50, 72],
    [1642, 47, 68],
    [1766, 20, 62],
  ]) {
    g.fillStyle = '#c4e6f7';
    g.fillRect(cx + 2, cy + 7, w - 4, 5);
    g.fillStyle = '#eaf7fe';
    g.fillRect(cx + 5, cy + 3, w - 10, 6);
    g.fillStyle = '#ffffff';
    g.fillRect(cx + 12, cy, Math.round(w * 0.44), 5);
    g.fillRect(cx + Math.round(w * 0.46), cy + 2, Math.round(w * 0.34), 4);
  }

  // Distant misty valley ridge + closer sunlit meadow hills
  for (let hx = pxStart; hx < width; hx += 2) {
    const farH = 20 + Math.round(Math.sin(hx * 0.007 + 0.9) * 5 + Math.cos(hx * 0.015) * 3);
    g.fillStyle = '#89bf98';
    g.fillRect(hx, horizon - farH - 4, 2, farH + 4);

    const nearH = 12 + Math.round(Math.sin(hx * 0.012 + 0.4) * 4 + Math.cos(hx * 0.024) * 2);
    g.fillStyle = '#6ca854';
    g.fillRect(hx, horizon - nearH - 2, 2, nearH + 2);
    g.fillStyle = '#568d3e';
    g.fillRect(hx, horizon - Math.round(nearH * 0.52), 2, Math.round(nearH * 0.52));
  }

  // Rounded distant tree clusters along rolling hill crest (zero boxy squares!)
  for (const [tx, tw, th] of [
    [1040, 16, 9], [1128, 20, 11], [1262, 18, 10],
    [1418, 22, 11], [1518, 16, 9], [1648, 20, 11], [1812, 18, 10],
  ]) {
    const crestY = horizon - (12 + Math.round(Math.sin(tx * 0.012 + 0.4) * 4 + Math.cos(tx * 0.024) * 2));
    const hw = Math.floor(tw / 2);
    g.fillStyle = '#4a7b36';
    g.fillRect(tx - hw, crestY - th + 4, tw, th - 2);
    g.fillRect(tx - hw + 2, crestY - th + 1, tw - 4, th);
    g.fillStyle = '#66a14b';
    g.fillRect(tx - hw + 3, crestY - th + 2, tw - 7, th - 4);
    g.fillRect(tx - hw + 5, crestY - th, tw - 10, 3);
  }

  // Warm sunlit wooden split-rail fence overlooking the valley
  g.fillStyle = '#477b31';
  g.fillRect(pxStart, horizon - 3, width - pxStart, 3);
  g.fillStyle = woodDark;
  g.fillRect(pxStart, horizon - 9, width - pxStart, 3);
  g.fillStyle = woodLight;
  g.fillRect(pxStart, horizon - 9, width - pxStart, 1);

  for (let fx = pxStart + 32; fx < width - 16; fx += 52) {
    g.fillStyle = outline;
    g.fillRect(fx - 2, horizon - 14, 6, 15);
    g.fillStyle = woodMid;
    g.fillRect(fx - 1, horizon - 13, 4, 13);
    g.fillStyle = woodHi;
    g.fillRect(fx - 1, horizon - 13, 4, 2);

    // Small meadow grass tuft hugging every other fence post
    if ((fx % 104) > 40) {
      g.fillStyle = '#497d31';
      g.fillRect(fx - 5, horizon - 2, 12, 3);
      g.fillStyle = '#87cc58';
      g.fillRect(fx - 4, horizon - 3, 2, 2);
      g.fillRect(fx + 5, horizon - 4, 2, 3);
    }
  }
}

function drawMeadowFoliage(g, pxStart, width, height, horizon) {
  // Keep path/plaza/pond zone quieter so flowers frame edges rather than cluttering paths
  for (let gy = horizon + 12; gy < height - 10; gy += 16) {
    for (let gx = pxStart + 26; gx < width - 14; gx += 22) {
      const h = hash2(gx, gy);
      const jx = gx + Math.floor(hash2(gx + 7, gy) * 14);
      const jy = gy + Math.floor(hash2(gx, gy + 13) * 10);

      // Avoid planting wildflowers right through the flagstone path / plaza / pond
      const onPath = jx < 1580 && jy > 245 && jy < 365;
      const inPond = Math.hypot((jx - 1468) / 86, (jy - 438) / 54) < 1.05;
      if (onPath || inPond) continue;

      if (h < 0.28) {
        // Fine 2-3 blade grass tuft
        g.fillStyle = '#4b8230';
        g.fillRect(jx, jy + 1, 4, 1);
        g.fillStyle = '#8bd15b';
        g.fillRect(jx, jy - 1, 1, 2);
        g.fillRect(jx + 2, jy - 2, 1, 3);
      } else if (h > 0.87) {
        // Clover + wildflower cluster (golden buttercup, daisy, or sky bluebell)
        g.fillStyle = '#43752b';
        g.fillRect(jx - 1, jy + 1, 5, 2);
        const col = h > 0.95 ? '#fff7dc' : h > 0.91 ? '#ffd857' : '#a4dfff';
        g.fillStyle = col;
        g.fillRect(jx, jy - 1, 3, 2);
        if (h > 0.93) g.fillRect(jx + 4, jy, 2, 2);
        g.fillStyle = h > 0.95 ? '#e8a825' : '#fff9e6';
        g.fillRect(jx + 1, jy, 1, 1);
      }
    }
  }
}

/**
 * Draws a flat-top chiseled irregular polygonal flagstone with gentle bevel highlight
 * and recessed mortar shadow (no dark outline ovals or meatball shapes).
 */
function drawFlatFlagstone(g, cx, cy, pts, baseCol, hiCol, edgeCol) {
  const trace = (ox, oy) => {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = Math.round(cx + pts[i][0] + ox);
      const y = Math.round(cy + pts[i][1] + oy);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  };

  // Subtle recessed earth shadow beneath lower lip
  g.fillStyle = edgeCol;
  trace(0, 1.5);
  g.fill();

  // Flat weathered stone face
  g.fillStyle = baseCol;
  trace(0, 0);
  g.fill();

  // Sunlit top-left chamfer edge highlight
  g.strokeStyle = hiCol;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(Math.round(cx + pts[0][0]), Math.round(cy + pts[0][1]));
  g.lineTo(Math.round(cx + pts[1][0]), Math.round(cy + pts[1][1]));
  if (pts.length > 2) g.lineTo(Math.round(cx + pts[2][0]), Math.round(cy + pts[2][1]));
  g.stroke();
}

function drawFlagstonePathAndPlaza(g, pxStart) {
  const fillSoftOval = (cx, cy, rx, ry, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };

  const pathSamples = [];
  for (let x = 1018; x <= 1378; x += 10) {
    pathSamples.push([x, 316 - Math.sin(((x - 1018) / 360) * Math.PI) * 14]);
  }

  // Soft mossy verge + warm crushed gravel bed from cottage doorstep to bench terrace
  fillSoftOval(pxStart + 42, 316, 44, 36, '#518733');
  for (const [x, cy] of pathSamples) fillSoftOval(x, cy, 24, 22, '#518733');
  fillSoftOval(1468, 304, 114, 52, '#518733');

  fillSoftOval(pxStart + 42, 316, 40, 32, '#b3986c');
  for (const [x, cy] of pathSamples) fillSoftOval(x, cy, 20, 18, '#b3986c');
  fillSoftOval(1468, 304, 108, 47, '#b3986c');

  fillSoftOval(pxStart + 42, 316, 33, 25, '#c7ae80');
  for (const [x, cy] of pathSamples) fillSoftOval(x, cy, 15, 13, '#c7ae80');
  fillSoftOval(1468, 304, 100, 40, '#c7ae80');

  // Subtle gravel speckles on earth bed
  for (let i = 0; i < 65; i++) {
    const t = i / 65;
    const gx = Math.round(986 + t * 570 + (hash2(i, 9) - 0.5) * 18);
    const baseY = gx < 1380 ? 316 - Math.sin(((Math.max(1018, gx) - 1018) / 360) * Math.PI) * 14 : 304;
    const gy = Math.round(baseY + (hash2(i, 21) - 0.5) * 34);
    g.fillStyle = i % 2 === 0 ? '#a3875b' : '#dec89b';
    g.fillRect(gx, gy, 2, 1);
  }

  const slabShapes = [
    [[-12, -5], [-4, -8], [10, -7], [13, 0], [8, 7], [-9, 6]],
    [[-13, -6], [2, -8], [12, -4], [11, 6], [-3, 8], [-12, 3]],
    [[-11, -7], [5, -7], [14, -1], [9, 7], [-7, 7], [-13, 1]],
    [[-10, -6], [4, -8], [12, -3], [12, 5], [0, 8], [-11, 4]],
  ];
  const tones = [
    ['#cfc2a9', '#ebe2cf', '#8c7d66'],
    ['#c4b69d', '#e4dac6', '#857761'],
    ['#d5c8b0', '#f0e7d4', '#94846b'],
  ];

  // Weathered porch apron & winding garden stepping flagstones
  const stones = [
    [994, 302], [1016, 304], [996, 326], [1018, 330],
    [1046, 314], [1072, 322], [1096, 306], [1124, 316],
    [1152, 300], [1178, 312], [1206, 298], [1234, 310],
    [1262, 298], [1292, 310], [1322, 302], [1350, 312],
  ];
  for (let i = 0; i < stones.length; i++) {
    const [sx, sy] = stones[i];
    const shape = slabShapes[(i * 3) % slabShapes.length];
    const [b, h, e] = tones[i % tones.length];
    drawFlatFlagstone(g, sx, sy, shape, b, h, e);
  }

  // Sunlit fitted stone courtyard plaza beneath park bench
  for (let ty = 270; ty <= 336; ty += 16) {
    const row = Math.round((ty - 270) / 16);
    for (let tx = 1380 + (row % 2) * 14; tx <= 1556; tx += 27) {
      const dx = (tx - 1468) / 94;
      const dy = (ty - 304) / 37;
      if (dx * dx + dy * dy > 1.0) continue;
      const jx = Math.round((hash2(tx, ty) - 0.5) * 4);
      const jy = Math.round((hash2(ty, tx) - 0.5) * 3);
      const shape = slabShapes[(tx + ty) % slabShapes.length];
      const [b, h, e] = tones[(row + tx) % tones.length];
      drawFlatFlagstone(g, tx + jx, ty + jy, shape, b, h, e);
    }
  }
}

function drawBuildingEastExterior(g, hallX, height, horizon) {
  // Sloped terracotta shingle cottage roof eave spanning cleanly above horizon (zero floating red block!)
  g.fillStyle = '#4e1f18';
  g.fillRect(hallX, 0, 22, horizon + 4);

  for (let ry = 0; ry < horizon + 2; ry += 6) {
    const t = ry / (horizon + 2);
    const eaveW = Math.round(16 + t * 14); // Pitched flare toward lower eave gutter
    g.fillStyle = '#6b271e';
    g.fillRect(hallX, ry, eaveW, 6);
    g.fillStyle = '#a34435';
    g.fillRect(hallX, ry + 1, eaveW - 2, 4);
    g.fillStyle = '#bd5848';
    g.fillRect(hallX + 2, ry + 1, Math.max(4, eaveW - 6), 2);
    // Scalloped shingle notches along right roof edge
    g.fillStyle = '#571f17';
    g.fillRect(hallX + eaveW - 3, ry + 4, 3, 2);
  }
  // Wooden bargeboard fascia & shadow cast onto Tudor plaster wall
  g.fillStyle = woodDark;
  g.fillRect(hallX, horizon - 2, 30, 5);
  g.fillStyle = woodLight;
  g.fillRect(hallX, horizon - 2, 29, 2);
  g.fillStyle = 'rgba(34, 20, 12, 0.25)';
  g.fillRect(hallX, horizon + 3, 24, 5);

  // Tudor warm cream plaster & oak timber wall (x = 960..978)
  g.fillStyle = outline;
  g.fillRect(hallX, horizon + 3, 20, height - horizon - 3);
  g.fillStyle = '#ead9b8';
  g.fillRect(hallX + 2, horizon + 3, 15, height - horizon - 3);
  // Subtle plaster stone base plinth
  g.fillStyle = '#998b79';
  g.fillRect(hallX + 2, height - 26, 15, 26);
  g.fillStyle = '#75685a';
  g.fillRect(hallX + 2, height - 28, 15, 2);

  // Vertical & horizontal oak timbers
  g.fillStyle = woodMid;
  g.fillRect(hallX + 2, horizon + 3, 4, height - horizon - 3);
  g.fillRect(hallX + 14, horizon + 3, 3, height - horizon - 3);
  for (let wy = horizon + 44; wy < height - 32; wy += 94) {
    if (wy > 246 && wy < 388) continue;
    g.fillStyle = woodMid;
    g.fillRect(hallX + 2, wy, 15, 5);
    g.fillStyle = woodLight;
    g.fillRect(hallX + 2, wy, 15, 1);
  }

  // Charming shuttered cottage side window + flower planter box (y = 152..210)
  g.fillStyle = outline;
  g.fillRect(hallX + 10, 152, 12, 46);
  g.fillStyle = '#78b8db';
  g.fillRect(hallX + 12, 155, 8, 40);
  g.fillStyle = '#d4f1ff';
  g.fillRect(hallX + 13, 158, 3, 12);
  g.fillRect(hallX + 13, 177, 3, 10);
  g.fillStyle = woodMid;
  g.fillRect(hallX + 12, 173, 8, 3);
  // Window sill flower box with lush red & yellow blossoms
  g.fillStyle = woodDark;
  g.fillRect(hallX + 11, 197, 13, 9);
  g.fillStyle = '#4c8231';
  g.fillRect(hallX + 12, 193, 12, 5);
  g.fillStyle = '#d94c45';
  g.fillRect(hallX + 14, 191, 3, 3);
  g.fillRect(hallX + 20, 193, 3, 3);
  g.fillStyle = '#ffd65c';
  g.fillRect(hallX + 17, 190, 3, 3);

  // Cozy arched timber doorway frame at y = 264..368 (doors animate dynamically on top)
  g.fillStyle = outline;
  g.fillRect(hallX, 262, 19, 108);
  g.fillStyle = woodDark;
  g.fillRect(hallX + 2, 264, 15, 104);
  g.fillStyle = woodLight;
  g.fillRect(hallX + 4, 266, 11, 4);
  g.fillRect(hallX + 4, 362, 11, 4);
  g.fillStyle = '#a38d67';
  g.fillRect(hallX + 2, 270, 15, 92);

  // Twin terracotta flower pots flanking cottage entrance
  for (const py of [246, 376]) {
    g.fillStyle = 'rgba(28, 16, 10, 0.25)';
    g.fillRect(hallX + 15, py + 11, 12, 4);
    g.fillStyle = '#63291b';
    g.fillRect(hallX + 14, py + 4, 10, 9);
    g.fillStyle = '#b85639';
    g.fillRect(hallX + 15, py + 5, 8, 7);
    g.fillStyle = '#d46e4c';
    g.fillRect(hallX + 14, py + 3, 10, 3);
    // Green bush & warm bloom in pot
    g.fillStyle = '#3d7028';
    g.fillRect(hallX + 14, py - 2, 10, 6);
    g.fillStyle = '#6ab344';
    g.fillRect(hallX + 15, py - 3, 8, 5);
    g.fillStyle = py < 300 ? '#f6a2ba' : '#ffd857';
    g.fillRect(hallX + 17, py - 2, 3, 3);
  }
}

function drawMossBoulder(ctx, cx, cy, rx, ry, mossy = true) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      const n = smoothNoise((cx + x) * 0.22, (cy + y) * 0.22) * 0.22;
      const d = Math.hypot(x / rx, y / ry) + n - 0.11;
      if (d > 1.0) continue;
      if (d > 0.84) ctx.fillStyle = '#4c463f';
      else if (mossy && y < -ry * 0.15 && x < rx * 0.45 && d < 0.78) {
        ctx.fillStyle = y < -ry * 0.45 ? '#7ec456' : '#539436';
      } else if (y < -ry * 0.2) {
        ctx.fillStyle = '#cdc3b4';
      } else if (y > ry * 0.35) {
        ctx.fillStyle = '#756d63';
      } else {
        ctx.fillStyle = '#9e9588';
      }
      ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

function getPondBase(w, h) {
  if (cachedPondBase) return cachedPondBase;
  const rx = Math.round(w / 2);
  const ry = Math.round(h / 2);
  const padX = rx + 22;
  const padY = ry + 22;
  const { c, ctx } = makeCanvas(padX * 2, padY * 2);

  // Evaluate natural double-lobed organic basin shape pixel-by-pixel (baked once!)
  for (let py = 4; py < padY * 2 - 4; py++) {
    for (let pxX = 4; pxX < padX * 2 - 4; pxX++) {
      const nx = (pxX - padX) / (rx - 4);
      const ny = (py - padY) / (ry - 4);
      const lobe = Math.sin(Math.atan2(ny, nx) * 2.0 + 0.4) * 0.08 + Math.cos(Math.atan2(ny, nx) * 3.0) * 0.05;
      const d = Math.hypot(nx, ny) + lobe;

      if (d > 1.13) continue;
      if (d > 1.03) {
        // Soft overhanging meadow turf lip
        ctx.fillStyle = ny < 0 ? '#4d8732' : '#59943b';
      } else if (d > 0.96) {
        // Sunken bank shadow under overhanging grass
        ctx.fillStyle = ny < 0.2 ? '#4d412f' : '#857050';
      } else if (d > 0.86) {
        // Shallow sunlit sandy-teal water margin
        ctx.fillStyle = ny < -0.25 ? '#2c657a' : '#58a8bd';
      } else if (d > 0.60) {
        // Clear mid turquoise basin
        ctx.fillStyle = '#479bb5';
      } else {
        // Deep calm pond center
        ctx.fillStyle = '#367e99';
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }

  // Soft sky reflection band across calm pond water
  ctx.fillStyle = 'rgba(205, 243, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(padX - 10, padY - 8, rx * 0.42, ry * 0.24, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Three natural asymmetric mossy boulder clusters (instead of 22 bead-necklace ovals!)
  drawMossBoulder(ctx, padX - rx + 12, padY - 8, 12, 8, true);
  drawMossBoulder(ctx, padX - rx + 24, padY - 14, 7, 5, true);

  drawMossBoulder(ctx, padX + rx - 18, padY - 18, 11, 7, true);
  drawMossBoulder(ctx, padX + rx - 8, padY - 11, 7, 5, false);

  drawMossBoulder(ctx, padX - 10, padY + ry - 5, 10, 6, false);
  drawMossBoulder(ctx, padX + 3, padY + ry - 4, 6, 4, true);

  cachedPondBase = { canvas: c, padX, padY };
  return cachedPondBase;
}

/**
 * Draws a sunken organic courtyard pond with natural mossy boulder clusters,
 * sky sheen, V-notched lilypads, pink lotus blossom, water ripples & swaying reeds.
 */
export function drawPond(ctx, p, now, reducedMotion) {
  const cx = Math.round(p.x);
  const cy = Math.round(p.y);
  const rx = Math.round(p.w / 2);
  const t = reducedMotion ? 0 : now * 0.001;

  const base = getPondBase(p.w, p.h);
  ctx.drawImage(base.canvas, cx - base.padX, cy - base.padY);

  // Subtle animated sunlit water glints
  const r1 = Math.round(Math.sin(t * 1.6) * 3);
  const r2 = Math.round(Math.cos(t * 1.3) * 3);
  px(ctx, cx - 22 + r1, cy - 11, 15, 2, PALETTE.waterFoam);
  px(ctx, cx + 6 - r2, cy + 9, 17, 2, PALETTE.waterFoam);
  px(ctx, cx - 7 + r2, cy + 17, 11, 1, '#c9f8ff');

  // V-notched lilypads + pink lotus flower
  const bob = Math.round(Math.sin(t * 1.9) * 1);
  px(ctx, cx - 28, cy + 4 + bob, 12, 8, PALETTE.sageDark);
  px(ctx, cx - 27, cy + 5 + bob, 10, 6, PALETTE.sage);
  px(ctx, cx - 21, cy + 5 + bob, 4, 2, '#479bb5'); // notch
  px(ctx, cx - 25, cy + 7 + bob, 5, 2, PALETTE.sageHi);
  px(ctx, cx - 25, cy + 4 + bob, 5, 4, PALETTE.blossomMid);
  px(ctx, cx - 24, cy + 3 + bob, 3, 3, PALETTE.blossomHi);

  px(ctx, cx + 18, cy - 12 - bob, 11, 7, PALETTE.sageDark);
  px(ctx, cx + 19, cy - 11 - bob, 9, 5, PALETTE.sage);
  px(ctx, cx + 23, cy - 11 - bob, 3, 2, '#479bb5');

  // Swaying shoreline cattail reeds on east bank
  const reedSway = Math.round(Math.sin(t * 2.1) * 1);
  px(ctx, cx + rx - 12, cy + 9, 2, 11, '#3a6627');
  px(ctx, cx + rx - 12 + reedSway, cy + 1, 2, 8, '#558f36');
  px(ctx, cx + rx - 13 + reedSway, cy, 3, 4, '#6e3d23');
  px(ctx, cx + rx - 7, cy + 11, 2, 9, '#3a6627');
  px(ctx, cx + rx - 7 + reedSway, cy + 5, 2, 6, '#6cb046');
}

/**
 * Generates ONE rich, wide, multi-lobe RPG tree crown (98x78) with scalloped leaf fringes,
 * deep shaded interior canopy pockets between foliage clusters, and zero horizontal seam lines!
 */
function getSculptedTreeCrown(variant) {
  const key = `crown|${variant}`;
  const cached = canopyCache.get(key);
  if (cached) return cached;

  const w = 98;
  const h = 78;
  const { c, ctx } = makeCanvas(w, h);

  const palettes = {
    oak: { edge: '#1e3e19', shadow: '#2b5822', dark: '#39732b', mid: '#53993a', light: '#75bf50', hi: '#a7e673' },
    birch: { edge: '#264d1d', shadow: '#356b26', dark: '#478731', mid: '#68b245', light: '#8ed65d', hi: '#c2f28a' },
    blossom: { edge: '#6d253f', shadow: '#8c3353', dark: '#b34b6d', mid: '#e37798', light: '#f8a8c0', hi: '#ffe0ea' },
  };
  const pal = palettes[variant] || palettes.oak;

  // Overlapping asymmetrical leaf sub-clusters [cx, cy, rx, ry, sunBias]
  const clusters = [
    [49, 48, 30, 22, 0.10], // main center mass
    [25, 48, 21, 18, 0.06], // left lower bough
    [73, 47, 21, 18, 0.16], // right lower bough (deeper shade)
    [34, 28, 23, 20, -0.06], // sunlit upper-left lobe
    [64, 29, 22, 19, 0.04], // upper-right lobe
    [49, 20, 20, 16, -0.08], // top crown crest
  ];

  // Outer silhouette mask & internal sub-cluster depth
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

      // Organic scalloped pixel leaf edge texture
      const leafTex = smoothNoise(pxX * 0.28 + 3, py * 0.28 + 7) * 0.22 + (hash2(pxX, py) - 0.5) * 0.08;
      const edgeVal = bestDist + leafTex * 0.85;
      if (edgeVal > 1.03) continue;

      if (edgeVal > 0.90) {
        ctx.fillStyle = pal.edge;
      } else {
        // Compute rich volumetric sub-cluster leaf shading + pocket shadow between overlapping lobes
        const crevice = bestDist > 0.72 && py > 28 && secondDist > 0.84 ? 0.16 : 0;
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

  canopyCache.set(key, c);
  return c;
}

function getSculptedBush() {
  const key = 'bush|hydrangea';
  const cached = canopyCache.get(key);
  if (cached) return cached;

  const w = 36;
  const h = 24;
  const { c, ctx } = makeCanvas(w, h);
  const clusters = [
    [18, 13, 12, 9],
    [9, 14, 8, 7],
    [27, 14, 8, 7],
    [18, 8, 9, 7],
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
      if (val > 0.89) ctx.fillStyle = '#20421b';
      else {
        const s = (py / h) * 0.65 + (pxX / w) * 0.35 + n;
        ctx.fillStyle = s < 0.44 ? '#92d964' : s < 0.62 ? '#68b546' : s < 0.80 ? '#458730' : '#2d5c22';
      }
      ctx.fillRect(pxX, py, 1, 1);
    }
  }
  canopyCache.set(key, c);
  return c;
}

/**
 * Draws a broad, lush 16-bit RPG tree (oak, cherry blossom, or silver birch)
 * with flared roots, shaded bark, and one cohesive multi-lobe swaying canopy.
 */
export function drawSwayingTree(ctx, p, now, reducedMotion) {
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const variant = p.variant || 'oak';
  const t = reducedMotion ? 0 : now * 0.001;
  const seed = p.x * 0.029 + p.y * 0.017;

  const isBirch = variant === 'birch';
  const barkEdge = '#2d1c12';
  const barkDark = isBirch ? '#b5a692' : '#4a2b18';
  const barkMid = isBirch ? '#e6dccb' : '#73482c';
  const barkHi = isBirch ? '#fff8ea' : '#96623d';

  // Flared roots anchored naturally into grass
  px(ctx, x - 12, y + 1, 24, 5, barkEdge);
  px(ctx, x - 10, y + 2, 20, 3, barkDark);
  px(ctx, x - 7, y + 2, 6, 3, barkMid);

  // Tapered trunk with deep shadow directly under canopy overhang
  px(ctx, x - 8, y - 26, 16, 28, barkEdge);
  px(ctx, x - 6, y - 25, 12, 26, barkMid);
  px(ctx, x - 5, y - 24, 4, 24, barkHi);
  px(ctx, x + 2, y - 24, 4, 25, barkDark);
  px(ctx, x - 6, y - 25, 12, 5, barkDark);

  // Branch forks disappearing naturally behind foliage
  px(ctx, x - 12, y - 34, 8, 10, barkEdge);
  px(ctx, x - 10, y - 32, 6, 7, barkMid);
  px(ctx, x + 4, y - 33, 8, 10, barkEdge);
  px(ctx, x + 5, y - 31, 6, 7, barkDark);

  if (isBirch) {
    px(ctx, x - 4, y - 18, 6, 2, '#574c41');
    px(ctx, x, y - 11, 5, 2, '#574c41');
    px(ctx, x - 5, y - 4, 4, 2, '#574c41');
  } else {
    px(ctx, x - 2, y - 16, 2, 10, barkDark);
    px(ctx, x + 1, y - 9, 2, 7, barkEdge);
  }

  // Smooth natural breeze sway on unified sculpted canopy (no snowman stacking!)
  const swayX = Math.sin(t * 1.3 + seed) * 2.0 + Math.sin(t * 2.4 + seed * 1.3) * 0.6;
  const swayY = Math.cos(t * 1.7 + seed) * 0.7;

  const crown = getSculptedTreeCrown(variant);
  ctx.drawImage(crown, Math.round(x - 49 + swayX), Math.round(y - 90 + swayY));
}

/**
 * Draws a lush wind-swaying flowering hydrangea park shrub.
 */
export function drawSwayingBush(ctx, p, now, reducedMotion) {
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const t = reducedMotion ? 0 : now * 0.001;
  const sw = Math.round(Math.sin(t * 1.55 + p.x * 0.05) * 1.0);

  ctx.fillStyle = 'rgba(24, 48, 18, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const bushSprite = getSculptedBush();
  ctx.drawImage(bushSprite, x - 18 + sw, y - 16);

  // Delicate hydrangea blooms
  px(ctx, x - 9 + sw, y - 8, 3, 3, PALETTE.blossomMid);
  px(ctx, x - 8 + sw, y - 8, 2, 2, PALETTE.blossomHi);
  px(ctx, x + 5 + sw, y - 10, 3, 3, '#fff6d4');
  px(ctx, x + 6 + sw, y - 9, 1, 1, gold);
  px(ctx, x + 1 + sw, y - 4, 3, 3, PALETTE.blossomHi);
}
