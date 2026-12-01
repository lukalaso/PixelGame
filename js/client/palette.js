/**
 * Color helpers and curated 16-bit warm tavern / scholar's hall color ramps.
 * Used by procedural pixel-art sprite baking so every player hue has crisp
 * highlights, midtones, shadows, and cohesive warm-dark outlines.
 */
export const PALETTE = Object.freeze({
  ink: '#24160e',
  inkSoft: '#3a2417',
  cream: '#f5e8c8',
  creamLight: '#fff7e2',
  creamDim: '#d8c394',
  woodDark: '#472c1a',
  woodMid: '#6e472b',
  woodLight: '#94633e',
  woodHi: '#b68156',
  gold: '#f2c14e',
  goldLight: '#ffe796',
  goldDark: '#b88424',
  crimson: '#b54537',
  crimsonHi: '#d4604f',
  crimsonDark: '#7b281f',
  sage: '#5d9b47',
  sageHi: '#85c46a',
  sageDark: '#3c6b2d',
  skinBase: '#f4c79c',
  skinShadow: '#d89b6c',
  skinHi: '#ffe0bd',
  hairBase: '#4b2f1f',
  hairHi: '#6f4830',
  bootBase: '#332015',
  bootHi: '#543726',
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
  // Pull shadows slightly toward warm mahogany (#24160e) rather than pure black.
  return rgbToHex(
    36 + (r - 36) * t,
    22 + (g - 22) * t,
    14 + (b - 14) * t,
  );
}

export function buildColorRamp(baseHex) {
  return {
    hi: shadeColor(baseHex, 0.34),
    base: baseHex,
    mid: shadeColor(baseHex, -0.18),
    dark: shadeColor(baseHex, -0.42),
  };
}
