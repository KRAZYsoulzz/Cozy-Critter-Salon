// Watertight morphological-dilation bottle masks, BFS connectivity check, and 1-3 star layer scoring.
import { MAT } from '../state.js';
import { COLOR_PRESETS, colorDistanceSq, hexToRgb, unpackAbgr } from '../color/palettes.js';
import { BOTTLE_SHAPES, computeBottleGeom, drawBottleInterior } from './bottle-shapes.js';

export { BOTTLE_SHAPES };

const CUSTOMERS = ['Barnaby Capybara', 'Pippa Bunny', 'Sparkle Unicorn', 'Captain Otter', 'Luna Owl'];
let maskCanvas = null;
let maskCtx = null;

function ensureMaskCanvas(w, h) {
  if (!maskCanvas) {
    maskCanvas = document.createElement('canvas');
    maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  }
  maskCanvas.width = w;
  maskCanvas.height = h;
  maskCtx.clearRect(0, 0, w, h);
}

function findMouthSeed(mask, w, h, cx, startY) {
  const sx = Math.max(0, Math.min(w - 1, cx | 0));
  for (let y = Math.max(0, startY | 0); y < h; y++) {
    if (mask[y * w + sx]) return y * w + sx;
  }
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) return i;
  }
  return -1;
}

function filterLargestConnected(mask, w, h, cx, lipGridY) {
  const seed = findMouthSeed(mask, w, h, cx, lipGridY + 2);
  if (seed < 0) return { visited: mask, componentCount: 0, total: 0 };
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  visited[seed] = 1;
  queue[tail++] = seed;
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0 && mask[idx - 1] && !visited[idx - 1]) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
    if (x + 1 < w && mask[idx + 1] && !visited[idx + 1]) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
    if (y > 0 && mask[idx - w] && !visited[idx - w]) { visited[idx - w] = 1; queue[tail++] = idx - w; }
    if (y + 1 < h && mask[idx + w] && !visited[idx + w]) { visited[idx + w] = 1; queue[tail++] = idx + w; }
  }
  let extraIsland = false;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && !visited[i]) { extraIsland = true; break; }
  }
  return { visited, componentCount: extraIsland ? 2 : 1, total: tail };
}

function buildDilationOffsets(radius) {
  const offs = [];
  const rSq = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if ((dx !== 0 || dy !== 0) && dx * dx + dy * dy <= rSq) offs.push([dx, dy]);
    }
  }
  return offs;
}

const WALL_OFFSETS = buildDilationOffsets(4);

function stampDilatedWalls(grid, interior, lipGridY) {
  const { w, h } = grid;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (!interior[row + x]) continue;
      for (let k = 0; k < WALL_OFFSETS.length; k++) {
        const nx = x + WALL_OFFSETS[k][0];
        const ny = y + WALL_OFFSETS[k][1];
        if (nx < 0 || nx >= w || ny < lipGridY || ny >= h) continue;
        const ni = ny * w + nx;
        if (!interior[ni]) {
          grid.type[ni] = MAT.BOTTLE_WALL;
          grid.color[ni] = 0;
        }
      }
    }
  }
}

export function applyBottleMask(grid, bottleId) {
  grid.clearAll();
  const { w, h } = grid;
  ensureMaskCanvas(w, h);
  const g = computeBottleGeom(w, h);
  maskCtx.fillStyle = '#ffffff';
  drawBottleInterior(maskCtx, bottleId, g);
  const img = maskCtx.getImageData(0, 0, w, h).data;
  const rawInside = new Uint8Array(grid.size);
  const lipGridY = Math.max(0, Math.floor(g.lipY));
  for (let i = lipGridY * w; i < grid.size; i++) {
    if (img[i * 4 + 3] > 96) rawInside[i] = 1;
  }
  const conn = filterLargestConnected(rawInside, w, h, g.cx, lipGridY);
  stampDilatedWalls(grid, conn.visited, lipGridY);
  grid.bottleInteriorMask = conn.visited;
  grid.bottleInteriorCount = Math.max(1, conn.total);
  grid.recomputeSurfaceY();
  return {
    bottleId,
    componentCount: conn.componentCount,
    cx: g.cx / w,
    lipY: g.lipY / h,
    baseY: g.baseY / h,
    neckHalfW: g.neckHalfW / w
  };
}

export function getBottleProgress(grid) {
  const mask = grid.bottleInteriorMask;
  if (!mask || !grid.bottleInteriorCount) return { fillRatio: 0, escaped: 0 };
  let insideFilled = 0;
  let escaped = 0;
  for (let i = 0; i < grid.size; i++) {
    const t = grid.type[i];
    if (t === MAT.EMPTY || t === MAT.BOTTLE_WALL) continue;
    if (mask[i]) insideFilled++;
    else if (((i / grid.w) | 0) > grid.h * 0.28) escaped++;
  }
  return { fillRatio: Math.min(1, insideFilled / grid.bottleInteriorCount), escaped };
}

export function createCustomerOrder(bottleId) {
  const preset = COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)];
  const customer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const c = preset.colors;
  return {
    customer,
    presetName: preset.name,
    bottleId,
    bands: [c[0], c[Math.floor(c.length / 2)], c[c.length - 1]]
  };
}

function findBottleSpan(grid, mask) {
  let minY = grid.h;
  let maxY = 0;
  let filled = 0;
  for (let i = 0; i < grid.size; i++) {
    if (!mask[i]) continue;
    const y = (i / grid.w) | 0;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (grid.type[i] !== MAT.EMPTY && grid.type[i] !== MAT.BOTTLE_WALL) filled++;
  }
  return { minY, maxY, filled };
}

function measureBandMatch(grid, mask, spanInfo, targetRgbs) {
  const span = Math.max(1, spanInfo.maxY - spanInfo.minY);
  let scoreSum = 0;
  let samples = 0;
  for (let y = spanInfo.minY; y <= spanInfo.maxY; y += 2) {
    const bandIdx = Math.min(2, Math.max(0, 2 - Math.floor(((y - spanInfo.minY) / span) * 3)));
    for (let x = 0; x < grid.w; x += 3) {
      const i = y * grid.w + x;
      if (!mask[i] || grid.type[i] === MAT.EMPTY || grid.type[i] === MAT.BOTTLE_WALL) continue;
      const dist = Math.sqrt(colorDistanceSq(unpackAbgr(grid.color[i]), targetRgbs[bandIdx]));
      scoreSum += Math.max(0, 1 - dist / 260);
      samples++;
    }
  }
  return samples > 0 ? Math.round((scoreSum / samples) * 100) : 0;
}

export function scoreBottleOrder(grid, order) {
  const mask = grid.bottleInteriorMask;
  if (!mask) return { stars: 1, fillPct: 0, matchPct: 50 };
  const spanInfo = findBottleSpan(grid, mask);
  const fillPct = Math.round((spanInfo.filled / Math.max(1, grid.bottleInteriorCount)) * 100);
  if (!order) return { stars: fillPct >= 75 ? 3 : fillPct >= 45 ? 2 : 1, fillPct, matchPct: 100 };
  const matchPct = measureBandMatch(grid, mask, spanInfo, order.bands.map(hexToRgb));
  const combined = fillPct * 0.55 + matchPct * 0.45;
  const stars = combined >= 68 ? 3 : combined >= 40 ? 2 : 1;
  return { stars, fillPct, matchPct };
}
