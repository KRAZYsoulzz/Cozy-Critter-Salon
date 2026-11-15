// ============================================================================
// O(1) SPATIAL-HASH PROP & PLATFORM COLLISION ENGINE (960x840, 8m x 8m CELLS)
// ============================================================================
import { WORLD_W, WORLD_D, clamp } from './config.js';

const CELL_SIZE = 8;
const HALF_W = WORLD_W * 0.5;
const HALF_D = WORLD_D * 0.5;
const COLS = Math.ceil(WORLD_W / CELL_SIZE);
const ROWS = Math.ceil(WORLD_D / CELL_SIZE);
const TOTAL_CELLS = COLS * ROWS;

function toCellX(x) {
  return clamp(Math.floor((x + HALF_W) / CELL_SIZE), 0, COLS - 1);
}

function toCellZ(z) {
  return clamp(Math.floor((z + HALF_D) / CELL_SIZE), 0, ROWS - 1);
}

function normalizeCollider(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind || raw.type || (raw.hx !== undefined ? 'obb' : 'circle');
  const baseY = Number.isFinite(raw.baseY) ? raw.baseY : -99;
  const topY = Number.isFinite(raw.topY) ? raw.topY : 99;
  const jumpable = Boolean(raw.jumpable);
  const bounceVy = Number.isFinite(raw.bounceVy) ? raw.bounceVy : 0;
  const tag = raw.tag || '';
  const camBlock = raw.camBlock !== undefined ? Boolean(raw.camBlock) : (!jumpable || (topY - baseY) > 1.4);

  if (kind === 'obb' || kind === 'aabb') {
    const hx = Math.max(0.05, Number(raw.hx) || 0.5);
    const hz = Math.max(0.05, Number(raw.hz) || 0.5);
    const yaw = kind === 'aabb' ? 0 : (Number(raw.yaw) || 0);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const extX = Math.abs(hx * cos) + Math.abs(hz * sin);
    const extZ = Math.abs(hx * sin) + Math.abs(hz * cos);
    return {
      kind: 'obb',
      x: Number(raw.x) || 0,
      z: Number(raw.z) || 0,
      hx, hz, yaw, cos, sin, extX, extZ,
      baseY, topY, jumpable, bounceVy, tag, camBlock,
      _stamp: 0
    };
  }

  const r = Math.max(0.05, Number(raw.r) || 0.5);
  return {
    kind: 'circle',
    x: Number(raw.x) || 0,
    z: Number(raw.z) || 0,
    r,
    extX: r,
    extZ: r,
    baseY, topY, jumpable, bounceVy, tag, camBlock,
    _stamp: 0
  };
}

function testOverlap(col, px, pz, pr) {
  if (col.kind === 'circle') {
    const dx = px - col.x;
    const dz = pz - col.z;
    const minD = col.r + pr;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minD * minD) return null;
    const d = Math.sqrt(d2);
    if (d > 1e-5) {
      return { nx: dx / d, nz: dz / d, pen: minD - d };
    }
    return { nx: 1, nz: 0, pen: minD };
  }

  const dx = px - col.x;
  const dz = pz - col.z;
  const lx = dx * col.cos - dz * col.sin;
  const lz = dx * col.sin + dz * col.cos;
  const clx = clamp(lx, -col.hx, col.hx);
  const clz = clamp(lz, -col.hz, col.hz);
  const dlx = lx - clx;
  const dlz = lz - clz;
  const d2 = dlx * dlx + dlz * dlz;
  if (d2 >= pr * pr) return null;

  let lnx = 0, lnz = 0, pen = 0;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    lnx = dlx / d;
    lnz = dlz / d;
    pen = pr - d;
  } else {
    const penX = col.hx - Math.abs(lx);
    const penZ = col.hz - Math.abs(lz);
    if (penX < penZ) {
      lnx = lx >= 0 ? 1 : -1;
      pen = penX + pr;
    } else {
      lnz = lz >= 0 ? 1 : -1;
      pen = penZ + pr;
    }
  }
  return {
    nx: lnx * col.cos + lnz * col.sin,
    nz: -lnx * col.sin + lnz * col.cos,
    pen
  };
}

export function createCollision(app) {
  const staticBuckets = new Array(TOTAL_CELLS);
  const dynamicBuckets = new Array(TOTAL_CELLS);
  const dirtyDynamicCells = [];
  const nearScratch = [];
  const camObstaclesScratch = [];
  let queryStamp = 0;
  let lastCamSyncX = NaN;
  let lastCamSyncZ = NaN;

  function insertIntoBuckets(buckets, col, trackDirty) {
    const minCx = toCellX(col.x - col.extX - 0.5);
    const maxCx = toCellX(col.x + col.extX + 0.5);
    const minCz = toCellZ(col.z - col.extZ - 0.5);
    const maxCz = toCellZ(col.z + col.extZ + 0.5);
    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowOff = cz * COLS;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const idx = rowOff + cx;
        let bucket = buckets[idx];
        if (!bucket) {
          bucket = [];
          buckets[idx] = bucket;
        }
        if (trackDirty && bucket.length === 0) dirtyDynamicCells.push(idx);
        bucket.push(col);
      }
    }
  }

  function queryNear(x, z, r = 10) {
    nearScratch.length = 0;
    const stamp = ++queryStamp;
    const minCx = toCellX(x - r);
    const maxCx = toCellX(x + r);
    const minCz = toCellZ(z - r);
    const maxCz = toCellZ(z + r);
    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowOff = cz * COLS;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const idx = rowOff + cx;
        const sb = staticBuckets[idx];
        if (sb) {
          for (let i = 0; i < sb.length; i++) {
            const c = sb[i];
            if (c._stamp !== stamp) {
              c._stamp = stamp;
              nearScratch.push(c);
            }
          }
        }
        const db = dynamicBuckets[idx];
        if (db) {
          for (let i = 0; i < db.length; i++) {
            const c = db[i];
            if (c._stamp !== stamp) {
              c._stamp = stamp;
              nearScratch.push(c);
            }
          }
        }
      }
    }
    return nearScratch;
  }

  function syncCameraObstacles(x, z, appRef = app, radius = 60) {
    if (!appRef?.World) return [];
    const candidates = queryNear(x, z, radius);
    camObstaclesScratch.length = 0;
    const r2 = radius * radius;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c.camBlock) continue;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz > r2) continue;
      camObstaclesScratch.push({
        x: c.x,
        z: c.z,
        r: c.kind === 'obb' ? Math.hypot(c.hx, c.hz) : c.r
      });
    }
    appRef.World.cameraObstacles = camObstaclesScratch;
    lastCamSyncX = x;
    lastCamSyncZ = z;
    return camObstaclesScratch;
  }

  function registerStatic(raw) {
    const col = normalizeCollider(raw);
    if (!col) return null;
    insertIntoBuckets(staticBuckets, col, false);
    lastCamSyncX = NaN;
    return col;
  }

  function registerDynamic(raw) {
    const col = normalizeCollider(raw);
    if (!col) return null;
    insertIntoBuckets(dynamicBuckets, col, true);
    lastCamSyncX = NaN;
    return col;
  }

  function clearDynamic() {
    for (let i = 0; i < dirtyDynamicCells.length; i++) {
      const b = dynamicBuckets[dirtyDynamicCells[i]];
      if (b) b.length = 0;
    }
    dirtyDynamicCells.length = 0;
    lastCamSyncX = NaN;
  }

  // Supports BOTH:
  //   resolvePlayer(P, prevY, groundY, playerR = 0.68)
  //   resolvePlayer(x, y, z, r = 0.68, h = 1.6, prevY = y)
  function resolvePlayer(a, b, c, d, e, f) {
    const isObj = typeof a === 'object' && a !== null;
    let x, y, z, vx, vz, vy, r, h, prevY;

    if (isObj) {
      x = Number(a.x) || 0;
      y = Number(a.y) || 0;
      z = Number(a.z) || 0;
      vx = Number(a.vx) || 0;
      vz = Number(a.vz) || 0;
      vy = Number(a.vy) || 0;
      r = Number.isFinite(d) ? d : 0.68;
      h = 1.5;
      prevY = Number.isFinite(b) ? b : y;
    } else {
      x = Number(a) || 0;
      y = Number(b) || 0;
      z = Number(c) || 0;
      vx = 0;
      vz = 0;
      vy = 0;
      r = Number.isFinite(d) ? d : 0.68;
      h = Number.isFinite(e) ? e : 1.6;
      prevY = Number.isFinite(f) ? f : y;
    }

    const candidates = queryNear(x, z, r + 2.5);
    const mantleAllowance = (isObj && vy > 0.5 && !a.grounded) ? 0.85 : 0.55;
    let collided = false;
    let hitTag = null;

    // 3 iterations of horizontal push-out + tangential slide projection
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (let i = 0; i < candidates.length; i++) {
        const col = candidates[i];
        const canPlatform = col.jumpable && prevY >= col.topY - mantleAllowance && (prevY <= col.topY + 3.2 || y <= col.topY);
        if (canPlatform) continue;
        if (!(y < col.topY - 0.15 && y + h > col.baseY)) continue;

        const hit = testOverlap(col, x, z, r);
        if (!hit) continue;

        x += hit.nx * hit.pen;
        z += hit.nz * hit.pen;
        const vn = vx * hit.nx + vz * hit.nz;
        if (vn < 0) {
          vx -= vn * hit.nx;
          vz -= vn * hit.nz;
        }
        collided = true;
        moved = true;
        if (!hitTag && col.tag) hitTag = col.tag;
      }
      if (!moved) break;
    }

    // Height-gated jumpable platform landing & bounce caps
    let supportY = null;
    let bounceVy = 0;
    const isDescending = isObj ? (vy <= 1.5) : (y <= prevY + 0.01);

    for (let i = 0; i < candidates.length; i++) {
      const col = candidates[i];
      if (!col.jumpable) continue;
      if (prevY < col.topY - mantleAllowance || (mantleAllowance > 0.55 && y < col.topY - 0.55)) continue;
      if (prevY > col.topY + 3.2 && y > col.topY) continue;

      const hit = testOverlap(col, x, z, r);
      if (!hit) continue;

      if (supportY === null || col.topY > supportY) supportY = col.topY;
      if (col.bounceVy > 0 && y <= col.topY + 0.28 && isDescending) {
        if (col.bounceVy > bounceVy) bounceVy = col.bounceVy;
        if (!hitTag && col.tag) hitTag = col.tag;
      }
    }

    if (isObj) {
      a.x = x;
      a.z = z;
      a.vx = vx;
      a.vz = vz;
      if (app?.World && (Number.isNaN(lastCamSyncX) || Math.hypot(x - lastCamSyncX, z - lastCamSyncZ) > 3.5)) {
        syncCameraObstacles(x, z, app, 60);
      }
    }

    return { x, y, z, vx, vz, supportY, bounceVy, collided, hitTag };
  }

  return {
    registerStatic,
    registerDynamic,
    clearDynamic,
    queryNear,
    resolvePlayer,
    syncCameraObstacles
  };
}
