/**
 * Color helpers and curated 16-bit warm guild hall & sunlit courtyard palettes.
 */
export const PALETTE = Object.freeze({
  ink: '#24160e',
  inkSoft: '#3b2416',
  outline: '#321e13',
  cream: '#f5e8c8',
  creamLight: '#fff7e2',
  creamDim: '#d8c394',
  woodDark: '#472c1a',
  woodMid: '#6e472b',
  woodLight: '#94633e',
  woodHi: '#b88356',
  gold: '#f2c14e',
  goldLight: '#ffe796',
  goldDark: '#b88424',
  crimson: '#b54537',
  crimsonHi: '#d4604f',
  crimsonDark: '#7b281f',
  sage: '#5d9b47',
  sageHi: '#85c46a',
  sageDark: '#3c6b2d',
  grassDeep: '#4d8436',
  grassMid: '#5f9c42',
  grassLight: '#72b350',
  grassTip: '#8dcf64',
  waterDeep: '#2e6b87',
  waterMid: '#438dab',
  waterLight: '#6cc0d9',
  waterFoam: '#e4fbff',
  stoneDark: '#5b5652',
  stoneMid: '#8a8277',
  stoneLight: '#b8ae9f',
  stoneHi: '#ded4c3',
  blossomDark: '#c95f7b',
  blossomMid: '#eb88a3',
  blossomHi: '#ffc2d2',
  skinBase: '#ffd9b3',
  skinShadow: '#e2a67a',
  skinHi: '#ffedd8',
  blush: '#f5928c',
  eyeDark: '#261a2e',
  hairBoyDark: '#4d2b19',
  hairBoyBase: '#724227',
  hairBoyHi: '#9e5f3a',
  hairGirlDark: '#5b281c',
  hairGirlBase: '#873f2c',
  hairGirlHi: '#ba6144',
  bootBase: '#422719',
  bootHi: '#6b412a',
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
    38 + (r - 38) * t,
    22 + (g - 22) * t,
    14 + (b - 14) * t,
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
