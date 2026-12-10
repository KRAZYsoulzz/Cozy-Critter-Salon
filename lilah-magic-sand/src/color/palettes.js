// Complete 144-swatch Thisissand spectrum, curated presets, color math, and harmonious randomizer.

export function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export function packAbgr(r, g, b, a = 255) {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

export function unpackAbgr(u32) {
  return [u32 & 255, (u32 >>> 8) & 255, (u32 >>> 16) & 255];
}

export function hexToRgb(hex) {
  const clean = String(hex || '#ff88aa').replace('#', '');
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  const toHex = (c) => clampByte(c).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hslToRgb(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  const sextant = Math.floor(hue / 60);
  const map = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
  const [r, g, b] = map[sextant] || [0, 0, 0];
  return [clampByte((r + m) * 255), clampByte((g + m) * 255), clampByte((b + m) * 255)];
}

export function lerpRgb(a, b, t) {
  const u = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * u),
    clampByte(a[1] + (b[1] - a[1]) * u),
    clampByte(a[2] + (b[2] - a[2]) * u)
  ];
}

export function colorDistanceSq(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

// 18 columns x 8 rows = 144 swatches covering full spectrum + warm sand earths + cool neutrals
function buildSpectrum144() {
  const swatches = [];
  const hues = [0, 16, 30, 44, 58, 86, 128, 160, 184, 204, 224, 250, 278, 306, 334];
  const rows = [
    [0.88, 0.90], [0.76, 0.92], [0.64, 0.92], [0.54, 0.88],
    [0.45, 0.84], [0.36, 0.78], [0.27, 0.70], [0.18, 0.62]
  ];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 18; c++) {
      if (c < 15) {
        const [lig, sat] = rows[r];
        const [rr, gg, bb] = hslToRgb(hues[c], sat, lig);
        swatches.push(rgbToHex(rr, gg, bb));
      } else if (c === 15) { // Warm desert sand earths
        const [rr, gg, bb] = hslToRgb(34 - r * 1.2, 0.48 - r * 0.02, 0.90 - r * 0.095);
        swatches.push(rgbToHex(rr, gg, bb));
      } else if (c === 16) { // Terracotta / Cocoa
        const [rr, gg, bb] = hslToRgb(22, 0.56 - r * 0.03, 0.84 - r * 0.092);
        swatches.push(rgbToHex(rr, gg, bb));
      } else { // Crisp cream -> slate -> charcoal
        const lum = Math.round(250 - r * 31);
        swatches.push(rgbToHex(lum, lum, Math.min(255, lum + (r > 3 ? 6 : 0))));
      }
    }
  }
  return swatches;
}

export const SPECTRUM_144 = buildSpectrum144();

export const COLOR_PRESETS = [
  { name: 'Tropical Sunset', colors: ['#ff595e', '#ff924c', '#ffca3a', '#ffd6a5'] },
  { name: 'Cotton Candy', colors: ['#ff85c0', '#ffc6ff', '#bdb2ff', '#a0c4ff'] },
  { name: 'Ocean Lagoon', colors: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8'] },
  { name: 'Desert Canyon', colors: ['#7f4f24', '#b08968', '#dda15e', '#e9c46a', '#f4e3c1'] },
  { name: 'Unicorn Dreams', colors: ['#ff70a6', '#ff9770', '#ffd670', '#e9ff70', '#70d6ff'] },
  { name: 'Northern Lights', colors: ['#0b1354', '#165baa', '#00f5d4', '#9b5de5', '#f15bb5'] },
  { name: 'Capybara Citrus', colors: ['#9c6644', '#dda15e', '#ff9f1c', '#ffbf69', '#8ac926'] },
  { name: 'Volcano Lava', colors: ['#2b0b12', '#9d0208', '#dc2f02', '#f48c06', '#ffba08'] },
  { name: 'Mint Berry', colors: ['#2ec4b6', '#80ed99', '#c7f9cc', '#ff5d8f', '#ffacc5'] },
  { name: 'Starry Galaxy', colors: ['#10002b', '#3c096c', '#7b2cbf', '#e0aaff', '#ff9ebb'] },
  { name: 'Bubblegum Pop', colors: ['#ff0a54', '#ff477e', '#ff85a1', '#fbb1bd', '#72efdd'] },
  { name: 'Rainbow Sorbet', colors: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'] }
];

export function generateHarmoniousStack() {
  const baseHue = Math.random() * 360;
  const count = 3 + Math.floor(Math.random() * 4);
  const pattern = Math.floor(Math.random() * 3);
  const step = pattern === 0 ? 24 : pattern === 1 ? 45 : 120 / count;
  const out = [];
  for (let i = 0; i < count; i++) {
    const h = (baseHue + i * step) % 360;
    const s = 0.72 + (i % 2) * 0.16;
    const l = 0.48 + (i / count) * 0.24;
    out.push(rgbToHex(...hslToRgb(h, s, l)));
  }
  return out;
}
