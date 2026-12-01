/**
 * Color helpers and curated 16-bit warm library & sunlit courtyard palettes
 * harmonized to a cohesive cozy cedar, espresso-outline, olive-moss & cream aesthetic.
 */
export const PALETTE = Object.freeze({
  ink: '#2d170d',
  inkSoft: '#452414',
  outline: '#2d170d',
  cream: '#f3e4c3',
  creamLight: '#fff7e0',
  creamDim: '#d2bd90',
  woodDark: '#5b3922',
  woodMid: '#7d4d2c',
  woodLight: '#9e6239',
  woodHi: '#be7d4c',
  woodPale: '#d69966',
  floorBase: '#b57042',
  floorHi: '#c47c4b',
  floorLow: '#9f5d34',
  floorSeam: '#844926',
  oliveDark: '#525c1d',
  oliveMid: '#6f7b29',
  oliveLight: '#889635',
  oliveHi: '#a4b347',
  slateDark: '#34475c',
  slateMid: '#48627d',
  slateLight: '#6080a1',
  gold: '#e8b948',
  goldLight: '#ffe796',
  goldDark: '#b38024',
  crimson: '#a6382f',
  crimsonHi: '#c44d42',
  crimsonDark: '#73231c',
  sage: '#58943c',
  sageHi: '#7fc258',
  sageDark: '#396926',
  grassDeep: '#4c8032',
  grassMid: '#619b3f',
  grassLight: '#73b04d',
  grassTip: '#95d165',
  waterDeep: '#32748f',
  waterMid: '#4590ad',
  waterLight: '#6ab8d1',
  waterFoam: '#e4fbff',
  stoneDark: '#695c49',
  stoneMid: '#9c8d73',
  stoneLight: '#c8ba9f',
  stoneHi: '#e8dec9',
  blossomDark: '#ba5572',
  blossomMid: '#e37e9c',
  blossomHi: '#ffc7d7',
  skinBase: '#f6bb94',
  skinShadow: '#d48d66',
  skinHi: '#ffe0c7',
  blush: '#f0867e',
  eyeDark: '#261a2e',
  hairBoyDark: '#4f2c18',
  hairBoyBase: '#7a4526',
  hairBoyHi: '#ab6a3e',
  hairGirlDark: '#63281b',
  hairGirlBase: '#99432d',
  hairGirlHi: '#cf6c4c',
  bootBase: '#4a2b1b',
  bootHi: '#73472e',
});

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex(r, g, b) {
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Shifts a hex color toward warm light (> 0) or deep warm shadow (< 0). */
export function shadeColor(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  if (amount >= 0) {
    return rgbToHex(
      r + (255 - r) * amount,
      g + (246 - g) * amount,
      b + (220 - b) * amount,
    );
  }
  const t = 1 + amount;
  return rgbToHex(
    45 + (r - 45) * t,
    23 + (g - 23) * t,
    13 + (b - 13) * t,
  );
}

export function buildColorRamp(baseHex) {
  return {
    hi: shadeColor(baseHex, 0.36),
    base: baseHex,
    mid: shadeColor(baseHex, -0.18),
    dark: shadeColor(baseHex, -0.42),
  };
}
