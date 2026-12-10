// Cellular automata physics for 8 interactive materials, wind, gravity tilt, and live body colliders.
import { MAT } from '../state.js';
import { clampByte, packAbgr, unpackAbgr } from '../color/palettes.js';

let rng = 0x13579bdf;
function nextRand() {
  rng ^= rng << 13;
  rng ^= rng >>> 17;
  rng ^= rng << 5;
  return rng >>> 0;
}

const BLOSSOM_COLORS = [
  [255, 110, 175], [255, 210, 75], [190, 130, 255], [90, 210, 255], [255, 135, 95]
];

function isDynamicMat(t) {
  return t !== MAT.EMPTY && t !== MAT.GLASS && t !== MAT.BOTTLE_WALL && t !== MAT.PLANT;
}

function isRemovableMat(t) {
  return t !== MAT.EMPTY && t !== MAT.BOTTLE_WALL;
}

function swapCells(grid, a, b, parity) {
  const t = grid.type[a];
  const c = grid.color[a];
  const m = grid.meta[a];
  grid.type[a] = grid.type[b];
  grid.color[a] = grid.color[b];
  grid.meta[a] = grid.meta[b];
  grid.type[b] = t;
  grid.color[b] = c;
  grid.meta[b] = m;
  grid.updated[a] = parity;
  grid.updated[b] = parity;
}

function canFallInto(grid, idx, mat) {
  if (grid.bodyMask[idx] === 1) return false;
  const target = grid.type[idx];
  if (target === MAT.EMPTY) return true;
  if (mat !== MAT.WATER && target === MAT.WATER && (nextRand() & 3) === 0) return true;
  return false;
}

function resolveBodyOverlap(grid, x, y, idx, parity) {
  if (grid.bodyMask[idx] === 0 || !isDynamicMat(grid.type[idx])) return false;
  const dir = (nextRand() & 1) ? 1 : -1;
  const candidates = [
    [0, -2], [dir, -2], [-dir, -2], [dir * 2, -1], [-dir * 2, -1], [0, -4], [dir * 3, 0], [-dir * 3, 0]
  ];
  for (const [ox, oy] of candidates) {
    const nx = x + ox;
    const ny = y + oy;
    if (nx < 0 || nx >= grid.w || ny < 0 || ny >= grid.h) continue;
    const nIdx = ny * grid.w + nx;
    if (grid.bodyMask[nIdx] === 0 && grid.type[nIdx] === MAT.EMPTY) {
      swapCells(grid, idx, nIdx, parity);
      return true;
    }
  }
  return false;
}

function tryAdvanceDown(grid, x, y, mat, gx, stats, parity) {
  const idx = y * grid.w + x;
  const speed = Math.min(4, (grid.meta[idx] || 1) + 1);
  let curX = x;
  let curY = y;
  let curIdx = idx;
  for (let step = 0; step < speed; step++) {
    const nx = curX + gx;
    const ny = curY + 1;
    if (nx < 0 || nx >= grid.w || ny >= grid.h) break;
    const nIdx = ny * grid.w + nx;
    if (!canFallInto(grid, nIdx, mat)) break;
    swapCells(grid, curIdx, nIdx, parity);
    curX = nx;
    curY = ny;
    curIdx = nIdx;
    stats.falling++;
  }
  if (curY !== y) {
    grid.meta[curIdx] = speed;
    return true;
  }
  return false;
}

function trySlopeSlide(grid, x, y, mat, windX, stats, parity) {
  const idx = y * grid.w + x;
  const speed = grid.meta[idx] || 1;
  const firstDir = windX !== 0 ? Math.sign(windX) : ((nextRand() & 1) ? 1 : -1);
  const dirs = [firstDir, -firstDir];
  for (const dx of dirs) {
    const nx = x + dx;
    const ny = y + 1;
    if (nx < 0 || nx >= grid.w || ny >= grid.h) continue;
    const nIdx = ny * grid.w + nx;
    if (canFallInto(grid, nIdx, mat)) {
      if (speed <= 1 && (nextRand() & 7) === 0) { // ~12% friction builds natural ~34° slopes
        grid.meta[idx] = 0;
        return false;
      }
      swapCells(grid, idx, nIdx, parity);
      grid.meta[nIdx] = Math.max(1, speed - 1);
      stats.sliding++;
      return true;
    }
  }
  grid.meta[idx] = 0;
  return false;
}

function applyWindDrift(grid, x, y, windX, parity) {
  if (windX === 0 || (nextRand() & 3) !== 0) return false;
  const nx = x + Math.sign(windX);
  if (nx < 0 || nx >= grid.w || y + 1 >= grid.h) return false;
  const idx = y * grid.w + x;
  if (grid.type[(y + 1) * grid.w + x] !== MAT.EMPTY) return false;
  const nIdx = y * grid.w + nx;
  if (grid.type[nIdx] === MAT.EMPTY && grid.bodyMask[nIdx] === 0) {
    swapCells(grid, idx, nIdx, parity);
    return true;
  }
  return false;
}

function stepGranular(grid, x, y, idx, env, stats, parity) {
  const mat = grid.type[idx];
  applyWindDrift(grid, x, y, env.windX, parity);
  if (tryAdvanceDown(grid, x, y, mat, env.gravityX, stats, parity)) return;
  trySlopeSlide(grid, x, y, mat, env.windX, stats, parity);
}

function stepSnow(grid, x, y, idx, env, stats, parity) {
  if ((nextRand() & 1) === 0 && y + 1 < grid.h) {
    const randShift = (nextRand() & 3) === 0 ? -1 : (nextRand() & 3) === 1 ? 1 : 0;
    const drift = env.windX !== 0 ? Math.sign(env.windX) : randShift;
    const nx = x + drift;
    const nIdx = (y + 1) * grid.w + nx;
    if (nx >= 0 && nx < grid.w && grid.type[nIdx] === MAT.EMPTY && grid.bodyMask[nIdx] === 0) {
      swapCells(grid, idx, nIdx, parity);
      stats.falling++;
      return;
    }
  }
  trySlopeSlide(grid, x, y, MAT.SNOW, env.windX, stats, parity);
}

function wetNeighborSand(grid, x, y) {
  const nIdx = (y + 1) * grid.w + x;
  if (y + 1 >= grid.h || grid.type[nIdx] !== MAT.SAND || grid.meta[nIdx] === 9) return;
  const [r, g, b] = unpackAbgr(grid.color[nIdx]);
  grid.color[nIdx] = packAbgr(clampByte(r * 0.78), clampByte(g * 0.78), clampByte(b * 0.84), 255);
  grid.meta[nIdx] = 9;
}

function stepWater(grid, x, y, idx, env, stats, parity) {
  if (tryAdvanceDown(grid, x, y, MAT.WATER, env.gravityX, stats, parity)) return;
  wetNeighborSand(grid, x, y);
  if (trySlopeSlide(grid, x, y, MAT.WATER, env.windX, stats, parity)) return;
  const dir = grid.meta[idx] === 2 ? -1 : 1;
  for (let step = 1; step <= 4; step++) {
    const nx = x + dir * step;
    if (nx < 0 || nx >= grid.w) break;
    const nIdx = y * grid.w + nx;
    if (grid.bodyMask[nIdx] === 1 || grid.type[nIdx] !== MAT.EMPTY) break;
    if (step === 4 || (y + 1 < grid.h && grid.type[(y + 1) * grid.w + nx] === MAT.EMPTY)) {
      swapCells(grid, idx, nIdx, parity);
      stats.sliding++;
      return;
    }
  }
  grid.meta[idx] = dir === 1 ? 2 : 1;
}

function bloomFlower(grid, cx, cy, parity) {
  const petal = BLOSSOM_COLORS[nextRand() % BLOSSOM_COLORS.length];
  const pCol = packAbgr(petal[0], petal[1], petal[2], 255);
  const cCol = packAbgr(255, 224, 90, 255);
  const offsets = [[0, -1], [-1, 0], [1, 0], [0, -2], [-1, -1], [1, -1]];
  for (const [ox, oy] of offsets) {
    const nx = cx + ox;
    const ny = cy + oy;
    if (nx < 0 || nx >= grid.w || ny < 0 || ny >= grid.h) continue;
    const nIdx = ny * grid.w + nx;
    if (grid.type[nIdx] === MAT.EMPTY && grid.bodyMask[nIdx] === 0) {
      grid.type[nIdx] = MAT.PLANT;
      grid.color[nIdx] = (ox === 0 && oy === -1) ? cCol : pCol;
      grid.updated[nIdx] = parity;
    }
  }
}

function stepSeed(grid, x, y, idx, env, stats, parity) {
  if (y + 1 < grid.h && grid.type[(y + 1) * grid.w + x] === MAT.EMPTY) {
    tryAdvanceDown(grid, x, y, MAT.SEED, env.gravityX, stats, parity);
    return;
  }
  const stemHeight = grid.meta[idx] || 1;
  if (stemHeight === 1) { // Initialize sprout height 8..18
    grid.meta[idx] = 8 + (nextRand() % 11);
    return;
  }
  if ((nextRand() & 3) !== 0) return;
  const sway = (nextRand() % 3) - 1;
  const nx = Math.max(0, Math.min(grid.w - 1, x + sway));
  const ny = y - 1;
  if (ny < 0) return;
  const nIdx = ny * grid.w + nx;
  if (grid.type[nIdx] !== MAT.EMPTY || grid.bodyMask[nIdx] === 1) return;
  const remaining = stemHeight - 1;
  grid.type[idx] = MAT.PLANT;
  grid.color[idx] = packAbgr(78, 178, 86, 255);
  if (remaining <= 2) {
    grid.type[nIdx] = MAT.PLANT;
    grid.color[nIdx] = packAbgr(92, 200, 96, 255);
    bloomFlower(grid, nx, ny, parity);
    return;
  }
  grid.type[nIdx] = MAT.SEED;
  grid.color[nIdx] = packAbgr(96, 198, 92, 255);
  grid.meta[nIdx] = remaining;
  grid.updated[nIdx] = parity;
  stats.falling++;
}

function stepFizz(grid, x, y, idx, stats, parity) {
  const ttl = grid.meta[idx] || 0;
  if (ttl <= 1) {
    grid.type[idx] = MAT.EMPTY;
    grid.color[idx] = 0;
    return;
  }
  grid.meta[idx] = ttl - 1;
  let dissolved = 0;
  for (let k = 0; k < 4 && dissolved < 2; k++) {
    const nx = x + ((nextRand() % 5) - 2);
    const ny = y + ((nextRand() % 5) - 2);
    if (nx < 0 || nx >= grid.w || ny < 0 || ny >= grid.h) continue;
    const nIdx = ny * grid.w + nx;
    if (isRemovableMat(grid.type[nIdx]) && grid.type[nIdx] !== MAT.FIZZ) {
      grid.type[nIdx] = MAT.EMPTY;
      grid.color[nIdx] = 0;
      dissolved++;
    }
  }
  const dy = (nextRand() & 3) === 0 ? -1 : 1;
  const dx = (nextRand() % 3) - 1;
  const tx = Math.max(0, Math.min(grid.w - 1, x + dx));
  const ty = Math.max(0, Math.min(grid.h - 1, y + dy));
  const tIdx = ty * grid.w + tx;
  if (grid.type[tIdx] === MAT.EMPTY && grid.bodyMask[tIdx] === 0) {
    swapCells(grid, idx, tIdx, parity);
  }
  stats.sliding++;
}

function stepCell(grid, x, y, idx, env, stats, parity) {
  const mat = grid.type[idx];
  if (mat === MAT.EMPTY || mat === MAT.GLASS || mat === MAT.BOTTLE_WALL || mat === MAT.PLANT) return;
  if (grid.updated[idx] === parity) return;
  if (resolveBodyOverlap(grid, x, y, idx, parity)) return;
  if (mat === MAT.SAND || mat === MAT.GLITTER || mat === MAT.GLOW) {
    stepGranular(grid, x, y, idx, env, stats, parity);
  } else if (mat === MAT.WATER) {
    stepWater(grid, x, y, idx, env, stats, parity);
  } else if (mat === MAT.SEED) {
    stepSeed(grid, x, y, idx, env, stats, parity);
  } else if (mat === MAT.SNOW) {
    stepSnow(grid, x, y, idx, env, stats, parity);
  } else if (mat === MAT.FIZZ) {
    stepFizz(grid, x, y, idx, stats, parity);
  }
}

export function stepSimulation(grid, state, tick) {
  grid.frameParity = grid.frameParity === 1 ? 2 : 1;
  const parity = grid.frameParity;
  const env = { windX: state.windX | 0, gravityX: state.gravityTilt | 0 };
  const stats = { falling: 0, sliding: 0 };
  const leftToRight = (tick & 1) === 0;
  for (let y = grid.h - 1; y >= 0; y--) {
    const row = y * grid.w;
    if (leftToRight) {
      for (let x = 0; x < grid.w; x++) stepCell(grid, x, y, row + x, env, stats, parity);
    } else {
      for (let x = grid.w - 1; x >= 0; x--) stepCell(grid, x, y, row + x, env, stats, parity);
    }
  }
  if ((tick & 3) === 0) grid.recomputeSurfaceY();
  return stats;
}
