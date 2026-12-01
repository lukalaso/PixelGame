import { PALETTE, buildColorRamp, shadeColor } from './palette.js';

const spriteCache = new Map();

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

/**
 * Handcrafted 30x38 16-bit SNES/GBA RPG chibi character sprites ('boy' | 'girl').
 * Uses clean outer-only silhouette outlining with soft internal color shading
 * (no boxy interior grid lines) for warm, appealing proportions and expressive faces.
 */
export function getCharacterSprite(
  avatar = 'boy',
  color = '#d9534f',
  facing = 'down',
  stepFrame = 0,
  blinking = false,
  seated = false,
  idleFrame = 0,
) {
  const kind = avatar === 'girl' ? 'girl' : 'boy';
  const frame = seated ? 0 : stepFrame;
  const breath = seated || frame !== 0 ? 0 : idleFrame;
  const key = `${kind}|${color}|${facing}|${frame}|${blinking ? 1 : 0}|${seated ? 1 : 0}|${breath}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const { c, ctx } = makeCanvas(30, 38);
  const ramp = buildColorRamp(color);
  const trimHi = shadeColor(color, 0.45);

  const P = {
    o: '#2f1b12',           // Soft dark umber outer silhouette only
    s: '#ffd7b0',           // Warm peach skin
    S: '#ffebd4',           // Forehead & cheek highlight
    d: '#e0a378',           // Warm jaw / brow shadow (replaces harsh interior lines!)
    r: '#f48f88',           // Soft rosy cheek blush
    e: '#251730',           // Deep eye pupil
    i: '#4e396b',           // Lower iris tint
    w: '#fff9f2',           // Crisp 1px eye sparkle catchlight
    g: PALETTE.gold,        // Brass buckle / brooch / ribbon clip
    G: PALETTE.goldLight,
    c: '#fff7e8',           // Soft cream collar / socks / blouse
    C: '#ded0b4',           // Cream shadow
    l: '#593622',           // Leather belt / strap shadow
    L: '#8a5738',           // Leather highlight
    p: '#394354',           // Tailored slate-navy trousers
    P: '#515e75',           // Trouser highlight
    b: '#472a1b',           // Boot dark
    B: '#73472e',           // Boot highlight
    k: '#291811',           // Boot sole
    1: ramp.dark,           // Outfit deep shade
    2: ramp.mid,            // Outfit mid shade
    3: ramp.base,           // Outfit base
    4: ramp.hi,             // Outfit sunlit top
    5: trimHi,              // Skirt / cuff trim
    // Warm natural hair ramps
    m: kind === 'girl' ? '#63281b' : '#4f2c18',
    h: kind === 'girl' ? '#96422c' : '#784426',
    H: kind === 'girl' ? '#c96848' : '#a8673e',
    u: kind === 'girl' ? '#e58e69' : '#c48356',
  };

  const sy = seated ? 3 : 0;
  const by = breath ? 1 : 0;
  const bob = frame === 1 || frame === 2 ? -1 : 0;

  if (kind === 'girl') {
    drawGirl(ctx, P, facing, frame, blinking, seated, sy, by, bob);
  } else {
    drawBoy(ctx, P, facing, frame, blinking, seated, sy, by, bob);
  }

  spriteCache.set(key, c);
  return c;
}

function drawBoy(ctx, P, facing, frame, blinking, seated, sy, by, bob) {
  const hy = 2 + sy + by + bob;
  const ty = 15 + sy + by;
  const armL = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const armR = frame === 1 ? -1 : frame === 2 ? 1 : 0;

  // ---- HEAD (clean outer outline, soft interior shading) ----
  if (facing === 'up') {
    paintGrid(ctx, [
      '..........oooooooooo..........',
      '........ooHHHHHHHHHHoo........',
      '.......oHHuuuuuuuuuuHHo.......',
      '......oHHhhhHHHHHHhhhHHo......',
      '.....oHHhhhhhhhhhhhhhhHHo.....',
      '.....oHhhhhhhhhhhhhhhhhHo.....',
      '.....oHhhmhhhhhhhhhhmhhHo.....',
      '.....ohhhmhmhhhhhhmhmhhho.....',
      '.....ohmhmhhmmmmmmhhmhmho.....',
      '......ohhhhhhhhhhhhhhhho......',
      '......oommhhhhhhhhhhmmoo......',
      '.......oooommmmmmmmoooo.......',
      '.........oooooooooo...........',
    ], P, 0, hy);
  } else if (facing === 'left') {
    const rEye1 = blinking ? '......oSSSddSSSShhhmhho.......' : '......oSSSweSSSShhhmhho.......';
    const rEye2 = blinking ? '......oSSSooSSSShhhmhho.......' : '......oSSSeeSSSShhhmhho.......';
    const rEye3 = blinking ? '.....oSSrrddSSdSShhmhoo.......' : '.....oSSrrieSSdSShhmhoo.......';
    paintGrid(ctx, [
      '.........ooooooooooo..........',
      '.......ooHHHHHHHHHHHoo........',
      '......oHHuuuuuuuuuhhHHo.......',
      '.....oHHhhhhhhhhhhhhhHHo......',
      '....oHHhhhhmmmmmmhhhhhHo......',
      '....oHmSSddhhhhhhmmhhhHo......',
      '.....oSSSSSShhhhhhmhmhHo......',
      rEye1,
      rEye2,
      rEye3,
      '......oSSSSdddSShhmmoo........',
      '.......ooSSSSSSddooo..........',
      '.........oooooooo.............',
    ], P, 0, hy);
  } else if (facing === 'right') {
    const rEye1 = blinking ? '.......ohhmhhhSSSSddSSSo......' : '.......ohhmhhhSSSSweSSSo......';
    const rEye2 = blinking ? '.......ohhmhhhSSSSooSSSo......' : '.......ohhmhhhSSSSeeSSSo......';
    const rEye3 = blinking ? '.......oohmhhSSdSSddrrSSo.....' : '.......oohmhhSSdSSeirrSSo.....';
    paintGrid(ctx, [
      '..........ooooooooooo.........',
      '........ooHHHHHHHHHHHoo.......',
      '.......oHHhuuuuuuuuuHHo.......',
      '......oHHhhhhhhhhhhhhhHHo.....',
      '......oHhhhhhmmmmmmhhhhHHo....',
      '......oHhhhmmhhhhhhddSSmHo....',
      '......oHhmhmhhhhhhSSSSSSo.....',
      rEye1,
      rEye2,
      rEye3,
      '........oommhhSSdddSSSSo......',
      '..........oooddSSSSSSoo.......',
      '.............oooooooo.........',
    ], P, 0, hy);
  } else {
    const rEye1 = blinking ? '......oSSddSSSSSSddSSo........' : '......oSSweSSSSSSweSSo........';
    const rEye2 = blinking ? '......oSSooSSSSSSooSSo........' : '......oSSeeSSSSSSeeSSo........';
    const rEye3 = blinking ? '......oSrrSSssssSSrrSo........' : '......oSrieSSSSSSeirSo........';
    paintGrid(ctx, [
      '..........oooooooooo..........',
      '........ooHHHHHHHHHHoo........',
      '.......oHHuuuuuuuuuuHHo.......',
      '......oHHhhhHHHHHHhhhHHo......',
      '.....oHHhhhhhhhhhhhhhhHHo.....',
      '.....oHhhmmhhhhhhhhmmhhHo.....',
      '.....oHhmSSmmhhhhmmSSmhHo.....',
      '......oHmSSSSSSSSSSmHo........',
      rEye1,
      rEye2,
      rEye3,
      '.......oSSsssddddsssSSo.......',
      '........ooSSSSSSSSSSoo........',
    ], P, 0, hy);
  }

  // ---- COHESIVE TORSO + INTEGRATED SLEEVES ----
  if (facing === 'up') {
    paintGrid(ctx, [
      '........oooooooooooooo........',
      '.......o44444444444444o.......',
      '......o433llllllllll334o......',
      '.....o3333lLLLLLLLLl3333o.....',
      '.....o3333lLLgGGLLLl3333o.....',
      '.....o2223lLLLLLLLLl3222o.....',
      '.....oSS22llllllllll22SSo.....',
      '.....oSSo222222222222oSSo.....',
      '......oo.o1111111111o.oo......',
      '.........oooooooooooo.........',
    ], P, 0, ty + Math.round((armL + armR) * 0.25));
  } else if (facing === 'left') {
    const shift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    paintGrid(ctx, [
      '.........ooooooooooo..........',
      '........oSScc4444444o.........',
      '.......o444cC33333333o........',
      '.......o3444333333332o........',
      '.......o3443333333322o........',
      '.......o3233333333222o........',
      '.......ollllgllLLLLl1o........',
      '.......o2222222222211o........',
      '........ooooooooooooo.........',
    ], P, 0, ty);
    paintGrid(ctx, ['443', '343', '323', 'SSd', '.oo'], P, 13 + shift, ty + 2);
  } else if (facing === 'right') {
    const shift = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    paintGrid(ctx, [
      '..........ooooooooooo.........',
      '.........o4444444ccSSo........',
      '........o33333333Cc444o.......',
      '........o2333333334443o.......',
      '........o2233333333443o.......',
      '........o2223333333323o.......',
      '........o1lLLLLllgllllo.......',
      '........o1122222222222o.......',
      '.........ooooooooooooo........',
    ], P, 0, ty);
    paintGrid(ctx, ['344', '343', '323', 'dSS', 'oo.'], P, 14 + shift, ty + 2);
  } else {
    paintGrid(ctx, [
      '.......ooooooddddoooooo.......',
      '......o4444ccCSSScc4444o......',
      '.....o444333cCgCc3333443o.....',
      '.....o3433lL444443333323o.....',
      '.....o33333lL33333333222o.....',
      '.....o222333lL3333322222o.....',
      '.....oSSd2llllgggllll2dSSo....',
      '.....oSSo222222222222oSSo.....',
      '......oo.o1111111111o.oo......',
      '.........oooooooooooo.........',
    ], P, 0, ty);
    if (armL !== 0) paintGrid(ctx, ['oSSo', '.oo.'], P, 5, ty + 6 + armL);
    if (armR !== 0) paintGrid(ctx, ['oSSo', '.oo.'], P, 21, ty + 6 + armR);
  }

  drawChibiLegs(ctx, P, facing, frame, seated, sy, false);
}

function drawGirl(ctx, P, facing, frame, blinking, seated, sy, by, bob) {
  const hy = 2 + sy + by + bob;
  const ty = 15 + sy + by;
  const hairSway = frame === 1 ? -1 : frame === 2 ? 1 : 0;

  // ---- HEAD + SOFT FLOWING HAIR & RIBBONS ----
  if (facing === 'up') {
    paintGrid(ctx, [
      '.........oooooooooooo.........',
      '.......ooHHHHHHHHHHHHoo.......',
      '......oHHuuuuuuuuuuuuHHo......',
      '.....oHHhhhHHHHHHHHhhhHHo.....',
      '....oHHhhhhhhhhhhhhhhhhHHo....',
      '....o43hhhhhhhhhhhhhhhh34o....',
      '...o43ghhhmmmmmmmmmmhhhg34o...',
      '...o33hhhhhhhhhhhhhhhhhh33o...',
      '...oHhhhhhhhhhhhhhhhhhhhhHo...',
      '...ohhhmhhhhhhhhhhhhhhmhhho...',
      '....omhhhhhhhhhhhhhhhhhhmo....',
      '.....oohhhhhhhhhhhhhhhhoo.....',
      '......oo.ooooooooooo.oo.......',
    ], P, 0, hy);
  } else if (facing === 'left') {
    const rEye1 = blinking ? '......oSSSddSSSShhm43ho.......' : '......oSSSweSSSShhm43ho.......';
    const rEye2 = blinking ? '......oSSSooSSSShhmg4ho.......' : '......oSSSeeSSSShhmg4ho.......';
    const rEye3 = blinking ? '.....oSSrrddSSdSShhHHho.......' : '.....oSSrrieSSdSShhHHho.......';
    paintGrid(ctx, [
      '........ooooooooooooo.........',
      '......ooHHHHHHHHHHHHHoo.......',
      '.....oHHuuuuuuuuuuuuhhHHo.....',
      '....oHHhhhhhhhhhhhhhhhHHo.....',
      '....oHHhhhhmmmmmmhhhhhhHo.....',
      '....oHmSSddhhhhhhmm43hhHo.....',
      '.....oSSSSSShhhhhhm3ghhHo.....',
      rEye1,
      rEye2,
      rEye3,
      '......oSSSSdddSShhmHHho.......',
      '.......ooSSSSSSddoomhho.......',
      '.........oooooooo..ooo........',
    ], P, 0, hy);
  } else if (facing === 'right') {
    const rEye1 = blinking ? '.......oh34mhhSSSSddSSSo......' : '.......oh34mhhSSSSweSSSo......';
    const rEye2 = blinking ? '.......oh4gmhhSSSSooSSSo......' : '.......oh4gmhhSSSSeeSSSo......';
    const rEye3 = blinking ? '.......ohHHhhSSdSSddrrSSo.....' : '.......ohHHhhSSdSSeirrSSo.....';
    paintGrid(ctx, [
      '.........ooooooooooooo........',
      '.......ooHHHHHHHHHHHHHoo......',
      '.....oHHhhuuuuuuuuuuuuHHo.....',
      '.....oHHhhhhhhhhhhhhhhhHHo....',
      '.....oHhhhhhhmmmmmmhhhhHHo....',
      '.....oHhh34mmhhhhhhddSSmHo....',
      '.....oHhhg3mhhhhhhSSSSSSo.....',
      rEye1,
      rEye2,
      rEye3,
      '.......ohHHmhhSSdddSSSSo......',
      '.......ohhmooddSSSSSSoo.......',
      '........ooo..oooooooo.........',
    ], P, 0, hy);
  } else {
    const rEye1 = blinking ? '....oHhoSSddSSSSSSddSSohHo....' : '....oHhoSSweSSSSSSweSSohHo....';
    const rEye2 = blinking ? '....ohhoSSooSSSSSSooSSohho....' : '....ohhoSSeeSSSSSSeeSSohho....';
    const rEye3 = blinking ? '....oHhoSrrSSssssSSrrSohHo....' : '....oHhoSrieSSSSSSeirSohHo....';
    paintGrid(ctx, [
      '.........oooooooooooo.........',
      '.......ooHHHHHHHHHHHHoo.......',
      '......oHHuuuuuuuuuuuuHHo......',
      '.....oHHhhhHHHHHHHHhhhHHo.....',
      '....oHHhhhhhhhhhhhhhhhhHHo....',
      '....o43hSSmmhhhhhhmmSSh34o....',
      '....og4mSSddmmmmmmddSSm4go....',
      rEye1,
      rEye2,
      rEye3,
      '.....omhSSsssddddsssSShmo.....',
      '......ohhoSSSSSSSSSSohho......',
      '.......ooo.oooooooo.ooo.......',
    ], P, 0, hy);
  }

  // Soft tucked hair locks behind cheeks
  if (facing === 'down' || facing === 'up') {
    paintGrid(ctx, ['oHo', 'oho', 'omo'], P, 4, ty - 1 + hairSway);
    paintGrid(ctx, ['oHo', 'oho', 'omo'], P, 23, ty - 1 - hairSway);
  }

  // ---- BLOUSE + FLARED PINAFORE DRESS ----
  const armL = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  const armR = frame === 1 ? -1 : frame === 2 ? 1 : 0;
  const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;

  if (facing === 'up') {
    paintGrid(ctx, [
      '........oooooooooooooo........',
      '.......occcccccccccccco.......',
      '......oc433333gg333333co......',
      '.....oSS33333gggg33333SSo.....',
      '.....oSS22222222222222SSo.....',
      '......oo33323333332333oo......',
      '......o3332333333332333o......',
      '.....o331233313313332133o.....',
      '.....o555555555555555555o.....',
      '......oooooooooooooooooo......',
    ], P, 0, ty);
  } else if (facing === 'left') {
    const shift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    paintGrid(ctx, [
      '.........ooooooooooo..........',
      '........occc4444444o..........',
      '.......o4cCc33333333o.........',
      '.......o333333333322o.........',
      '.......o222g22222222o.........',
      '......o33323332333233o........',
      '......o33323332333233o........',
      '.....o3312333123331233o.......',
      '.....o5555555555555555o.......',
      '......oooooooooooooooo........',
    ], P, 0, ty);
    paintGrid(ctx, ['cc', 'Cc', 'SS'], P, 13 + shift, ty + 2);
  } else if (facing === 'right') {
    const shift = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    paintGrid(ctx, [
      '..........ooooooooooo.........',
      '..........o4444444ccco........',
      '.........o33333333cCc4o.......',
      '.........o223333333333o.......',
      '.........o22222222g222o.......',
      '........o33233323332333o......',
      '........o33233323332333o......',
      '.......o3321333213332133o.....',
      '.......o5555555555555555o.....',
      '........oooooooooooooooo......',
    ], P, 0, ty);
    paintGrid(ctx, ['cc', 'cC', 'SS'], P, 15 + shift, ty + 2);
  } else {
    paintGrid(ctx, [
      '.......oooooddddddooooo.......',
      '......occc44cCCCCc44ccco......',
      '.....ocCc3344cggc4433cCco.....',
      '.....oSS33334433443333SSo.....',
      '.....oSS111111gg111111SSo.....',
      '......oo33233323323332oo......',
      '......o3332333233233323o......',
      '.....o331233313313332133o.....',
      '.....o555555555555555555o.....',
      '......oooooooooooooooooo......',
    ], P, Math.round(sway * 0.5), ty);
    if (armL !== 0) paintGrid(ctx, ['oSSo', '.oo.'], P, 5, ty + 4 + armL);
    if (armR !== 0) paintGrid(ctx, ['oSSo', '.oo.'], P, 21, ty + 4 + armR);
  }

  drawChibiLegs(ctx, P, facing, frame, seated, sy, true);
}

function drawChibiLegs(ctx, P, facing, frame, seated, sy, isGirl) {
  if (seated) {
    paintGrid(ctx, [
      'oooooooooooo',
      'oBBBo..oBBBo',
      'obbbo..obbbo',
      'okkk....kkko',
    ], P, 9, 26 + sy);
    return;
  }

  const ly = 25;
  if (facing === 'left' || facing === 'right') {
    if (frame === 0) {
      paintGrid(ctx, isGirl ? [
        '.....oooo..oooo.....',
        '.....occo..occo.....',
        '.....oBBo..oBBo.....',
        '....oBBbo..oBBbo....',
        '....okkk....kkko....',
      ] : [
        '.....oooo..oooo.....',
        '.....oPPo..oPPo.....',
        '.....oppo..oppo.....',
        '.....oBBo..oBBo.....',
        '....okkk....kkko....',
      ], P, 5, ly);
    } else {
      const f = frame === 1 ? 1 : -1;
      paintGrid(ctx, isGirl ? [
        '....oooo....oooo....',
        '....occo....occo....',
        '....oBBo....oBBo....',
        '...oBBbo....oBBbo...',
        '...okkk......kkko...',
      ] : [
        '....oooo....oooo....',
        '....oPPo....oPPo....',
        '....oppo....oppo....',
        '....oBBo....oBBo....',
        '...okkk......kkko...',
      ], P, 5 + f, ly);
    }
    return;
  }

  const lLift = frame === 1 ? -2 : frame === 2 ? 1 : 0;
  const rLift = frame === 2 ? -2 : frame === 1 ? 1 : 0;
  const sock = isGirl ? 'c' : 'P';
  const sock2 = isGirl ? 'C' : 'p';

  paintGrid(ctx, [
    '.oooo.',
    `.o${sock}${sock}o.`,
    `.o${sock2}${sock2}o.`,
    '.oBBo.',
    'oBBbbo',
    '.kkkk.',
  ], P, 8, ly + Math.min(0, lLift));

  paintGrid(ctx, [
    '.oooo.',
    `.o${sock}${sock}o.`,
    `.o${sock2}${sock2}o.`,
    '.oBBo.',
    'obbBBo',
    '.kkkk.',
  ], P, 16, ly + Math.min(0, rLift));
}

/**
 * Draws an upscaled pixel-crisp live preview of a Boy or Girl character onto a DOM preview canvas.
 */
export function drawCharacterPreview(canvas, avatar, color, frame = 0, blinking = false) {
  if (!canvas) return;
  const sprite = getCharacterSprite(avatar, color, 'down', frame, blinking, false, frame === 0 ? 0 : 1);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const scale = Math.max(1, Math.floor(Math.min(canvas.width / sprite.width, canvas.height / sprite.height)));
  const dw = sprite.width * scale;
  const dh = sprite.height * scale;
  const dx = Math.round((canvas.width - dw) / 2);
  const dy = Math.round((canvas.height - dh) / 2);
  ctx.fillStyle = 'rgba(36, 22, 14, 0.16)';
  ctx.fillRect(dx + Math.round(dw * 0.24), dy + dh - scale * 4, Math.round(dw * 0.52), scale * 2);
  ctx.drawImage(sprite, dx, dy, dw, dh);
}
