// ============================================================================
// OUTER 6 FRONTIER BIOMES, TERRAIN RELIEF, 11 WAYSTONES & LAUNCH HIGHWAYS
// ============================================================================
import * as THREE from 'three';
import {
  TAU, clamp, lerp, dist2, seeded,
  WORLD_W, WORLD_D, PLAY_LIMIT_X, PLAY_LIMIT_Z, WATER_Y,
  BIOME_DEFS, CAVE_DEFS, GOLDEN_CHEST_SPOTS, ARCADE_SPOTS, WORLD_LAYOUT, isNearTravelRing
} from './config.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { applyCelRimShader } from './capybara3d-v2.js';
import { mountInstancedWorldProp, mountHeroLandmark, mountPaintedHydrangeaBushes } from './world-glb.js';
import { samplePathMask, sampleGrassMask } from './continent.js';

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function flattenPad(h, x, z, px, pz, rFlat, rBlend, targetH) {
  const dx = x - px, dz = z - pz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= rBlend * rBlend) return h;
  const d = Math.sqrt(d2);
  if (d <= rFlat) return targetH;
  const t = smoothstep(rFlat, rBlend, d);
  return lerp(targetH, h, t);
}

function flattenEllipticalPad(h, x, z, px, pz, rxFlat, rzFlat, rxBlend, rzBlend, targetH) {
  const dx = x - px, dz = z - pz;
  const eB = Math.hypot(dx / rxBlend, dz / rzBlend);
  if (eB >= 1) return h;
  const eF = Math.hypot(dx / rxFlat, dz / rzFlat);
  if (eF <= 1) return targetH;
  const span = Math.max(0.01, (rxBlend / rxFlat) - 1);
  const t = smoothstep(0, span, eF - 1);
  return lerp(targetH, h, t);
}

// ============================================================================
// SHARED OUTER TOPOLOGY CONSTANTS (READ BY WATER, HEIGHTMAP & PROPS)
// ============================================================================
export function forestStreamX(z) {
  return -635 + Math.sin(z * 0.011) * 52;
}

export const ALPINE_POOLS = WORLD_LAYOUT.ALPINE_POOLS;

// Walk-on timber boardwalk pier segments & Carnival Plaza deck
export const PIER_SEGMENTS = WORLD_LAYOUT.PIER_SEGMENTS;
export const CARNIVAL_PLAZA = WORLD_LAYOUT.CARNIVAL_PLAZA;

// Walkable Forest Hollow Log Bridge & Alpine Timber Sky-Bridge
export const FOREST_LOG_BRIDGE = WORLD_LAYOUT.FOREST_LOG_BRIDGE;
export const ALPINE_SKY_BRIDGE = WORLD_LAYOUT.ALPINE_SKY_BRIDGE;

function pointInSegment(x, z, seg, pad = 0) {
  const vx = seg.x2 - seg.x1;
  const vz = seg.z2 - seg.z1;
  const len2 = vx * vx + vz * vz;
  if (len2 < 1e-4) return false;
  const len = Math.sqrt(len2);
  const ux = vx / len, uz = vz / len;
  const dx = x - seg.x1, dz = z - seg.z1;
  const along = dx * ux + dz * uz;
  if (along < -pad || along > len + pad) return false;
  const perp = Math.abs(-dx * uz + dz * ux);
  return perp <= seg.halfW + pad;
}

function pointInOBB(x, z, obb) {
  const dx = x - obb.x, dz = z - obb.z;
  const cos = Math.cos(obb.yaw), sin = Math.sin(obb.yaw);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= obb.hx && Math.abs(lz) <= obb.hz;
}

// ============================================================================
// PER-BIOME DETERMINISTIC RELIEF
// ============================================================================
function hForest(x, z) {
  let h = 2.5 + Math.sin(x * 0.024) * Math.cos(z * 0.026) * 2.5 + Math.sin(x * 0.052 - z * 0.044) * 1.1;
  const rim = Math.max(0, -370 - x, -195 - z);
  if (rim > 0) h += Math.min(3.5, rim * 0.045);

  if (z > -180 && z < 55) {
    const sx = forestStreamX(z);
    const dS = Math.abs(x - sx);
    const endFade = smoothstep(-180, -150, z) * (1 - smoothstep(25, 55, z));
    if (dS < 11.5 && endFade > 0.001) {
      const bank = 1 - smoothstep(4.2, 11.5, dS);
      h = lerp(h, -1.55, bank * endFade);
    }
  }

  h = flattenPad(h, x, z, -267, -46, 15, 24, 2.0);   // Waystone & Quest Board glade
  h = flattenPad(h, x, z, -305, -30, 12, 20, 2.4);   // Song Choir glade
  h = flattenPad(h, x, z, -355, -125, 14, 24, 2.8);  // Mossy Hollow Den cave
  h = flattenPad(h, x, z, -230, -130, 8, 15, 3.0);   // Emerald Canopy Chest
  h = flattenPad(h, x, z, -295, -95, 6, 12, 2.4);    // Buried treasure spot
  return h;
}

function hHills(x, z) {
  let h = 7.6 + Math.sin(x * 0.022 + 0.5) * Math.cos(z * 0.022) * 4.4 + Math.sin((x + z) * 0.036) * 2.2;
  const edgeFade = smoothstep(130, 195, z) * (1 - smoothstep(-195, -135, x));
  h = lerp(2.2, h, edgeFade);

  h = flattenPad(h, x, z, -275, 200, 7.5, 16, 8.5);  // Windmill 1
  h = flattenPad(h, x, z, -345, 235, 7.5, 16, 11.5); // Windmill 2
  h = flattenPad(h, x, z, -255, 295, 7.5, 16, 10.5); // Windmill 3
  h = flattenPad(h, x, z, -320, 330, 7.5, 16, 13.5); // Windmill 4
  h = flattenPad(h, x, z, -255, 226, 13, 22, 6.8);   // Waystone & Quest Board
  h = flattenPad(h, x, z, -350, 310, 13, 23, 11.0);  // Sugarplum Windmill Vault
  h = flattenPad(h, x, z, -340, 295, 8, 16, 11.0);   // Glide finish terrace
  h = flattenPad(h, x, z, -225, 310, 8, 16, 9.0);    // Pinwheel Ridge Chest
  h = flattenPad(h, x, z, -210, 190, 8, 15, 5.5);    // Glide start
  h = flattenPad(h, x, z, -285, 285, 6, 12, 8.5);    // Buried treasure spot
  return h;
}

function hGrotto(x, z) {
  const dC = Math.hypot((x + 20) * 0.85, z + 280);
  let h = 1.1 + Math.sin(x * 0.04) * Math.cos(z * 0.04) * 0.55;
  const rimT = smoothstep(70, 108, dC);
  const southPass = (1 - smoothstep(16, 44, Math.abs(x))) * smoothstep(-235, -155, z);
  h += rimT * (1 - southPass) * 5.8;

  // Star pools
  const dPoolW = Math.hypot(x + 68, z + 268);
  if (dPoolW < 24) h = lerp(-1.65, h, smoothstep(13, 24, dPoolW));
  const dPoolE = Math.hypot(x - 42, z + 268);
  if (dPoolE < 24) h = lerp(-1.65, h, smoothstep(13, 24, dPoolE));

  h = flattenPad(h, x, z, -2, -225, 16, 24, 0.9);   // Waystone & Quest Board
  h = flattenPad(h, x, z, 10, -255, 8, 14, 1.05);   // Golden Key Trial Altar
  h = flattenPad(h, x, z, -55, -335, 14, 24, 2.0);  // Amethyst Prism Sanctum
  h = flattenPad(h, x, z, 85, -310, 8, 16, 4.6);    // Geode Altar Chest
  return h;
}

function hPeaks(x, z) {
  const u = clamp((x - 165) / 280, 0, 1.15);
  const v = clamp((-120 - z) / 280, 0, 1.15);
  let h = 1.8 + (u + v) * 11.2 + Math.sin(x * 0.036) * Math.cos(z * 0.038) * 2.4;

  const dSpire1 = Math.hypot(x - 405, z + 350);
  if (dSpire1 < 80) h += 10.8 * (1 - smoothstep(0, 80, dSpire1));
  const dSpire2 = Math.hypot(x - 295, z + 372);
  if (dSpire2 < 70) h += 8.6 * (1 - smoothstep(0, 70, dSpire2));
  const dSpire3 = Math.hypot(x - 422, z + 240);
  if (dSpire3 < 65) h += 7.4 * (1 - smoothstep(0, 65, dSpire3));

  // Smooth toboggan slalom chute from (350, -290) down toward (225, -185)
  const dx = x - 225, dz = z + 185;
  const tChute = clamp((dx * 125 + dz * -105) / 26650, 0, 1);
  const cx = 225 + 125 * tChute, cz = -185 - 105 * tChute;
  const dChute = Math.hypot(x - cx, z - cz);
  if (dChute < 19) {
    const chuteH = 4.6 + tChute * 16.4 + Math.max(0, dChute - 5.5) * 0.14;
    h = lerp(chuteH, h, smoothstep(8, 19, dChute));
  }

  // Terraced thermal bath shelves
  for (const pool of ALPINE_POOLS) {
    const dp = Math.hypot(x - pool.x, z - pool.z);
    if (dp < 22) {
      let target = pool.rimH;
      if (dp < pool.r - 1.0) target = pool.floorH;
      else if (dp < pool.r + 0.5) target = lerp(pool.floorH, pool.rimH, smoothstep(pool.r - 1.0, pool.r + 0.5, dp));
      h = lerp(target, h, smoothstep(pool.r + 3.5, 22, dp));
    }
  }

  h = flattenPad(h, x, z, 252, -210, 13, 22, 6.2);  // Waystone & Quest Board
  h = flattenPad(h, x, z, 365, -315, 13, 22, 22.0); // Frostberry Yeti Cavern
  h = flattenPad(h, x, z, 280, -325, 8, 16, 24.5);  // Cloudberry Summit Chest
  return h;
}

function hBoardwalk(x, z) {
  let h = -1.95 + Math.sin(x * 0.05) * Math.cos(z * 0.05) * 0.16;
  if (x < 198) {
    const shore = 1 - smoothstep(148, 198, x);
    h = lerp(h, 0.55, shore);
  }
  h = flattenPad(h, x, z, 262, 134, 18, 34, 0.65);               // Waystone & Board Sandbar
  h = flattenEllipticalPad(h, x, z, 320, 152, 34, 32, 48, 46, 0.58); // Carnival Plaza Island
  h = flattenPad(h, x, z, 345, 75, 10, 20, 0.85);                // Chest Sandbar Isle
  h = flattenPad(h, x, z, 375, 215, 16, 28, 1.05);               // Kraken Grotto Island
  h = flattenPad(h, x, z, 415, 115, 14, 26, 1.35);               // Lighthouse Isle
  return h;
}

function hCanyon(x, z) {
  const d = Math.hypot(x + 10, z - 275);
  let h = 2.2 + Math.sin(x * 0.032) * Math.cos(z * 0.032) * 0.8;
  if (d < 34) {
    h = lerp(-1.25, 2.2, smoothstep(20, 34, d));
  } else {
    const t2 = smoothstep(64, 82, d);
    const t3 = smoothstep(100, 125, d);
    h = 2.2 + t2 * 4.4 + t3 * 7.4;
  }
  if (z > 346 && Math.abs(x + 10) < 95) {
    const wall = smoothstep(346, 372, z) * (1 - smoothstep(65, 95, Math.abs(x + 10)));
    h = Math.max(h, lerp(h, 14.2, wall));
  }

  h = flattenPad(h, x, z, -20, 260, 7, 13, 0.90);   // Dew Orbs Shrine dais
  h = flattenPad(h, x, z, -18, 225, 10, 18, 1.85);  // Waystone
  h = flattenPad(h, x, z, 18, 232, 10, 18, 1.85);   // Quest Board
  h = flattenPad(h, x, z, 35, 295, 6, 12, 3.0);     // Buried spot
  h = flattenPad(h, x, z, -60, 310, 8, 15, 6.2);    // Toadstool Vault Chest
  h = flattenPad(h, x, z, 45, 335, 14, 24, 6.8);    // Sporecrown Elder Temple
  return h;
}

// ============================================================================
// PUBLIC TERRAIN & SURFACE FUNCTIONS (IMPORTED BY state.js)
// ============================================================================
export function outerTerrainY(x, z, baseH = 0) {
  const wWest = 1 - smoothstep(-168, -132, x);
  const wEast = smoothstep(142, 178, x);
  const wMid = clamp(1 - wWest - wEast, 0, 1);
  const sHills = smoothstep(105, 145, z);
  const sPeak = smoothstep(-132, -88, z);

  const wForest = wWest * (1 - sHills);
  const wHills = wWest * sHills;
  const wGrotto = wMid * (1 - smoothstep(-160, -110, z));
  const wCanyon = wMid * smoothstep(110, 160, z);
  const wPeaks = wEast * (1 - sPeak);
  const wBoardwalk = wEast * sPeak;

  const wSum = wForest + wHills + wGrotto + wCanyon + wPeaks + wBoardwalk;
  let acc = 0;
  if (wForest > 0.0001) acc += wForest * hForest(x, z);
  if (wHills > 0.0001) acc += wHills * hHills(x, z);
  if (wGrotto > 0.0001) acc += wGrotto * hGrotto(x, z);
  if (wCanyon > 0.0001) acc += wCanyon * hCanyon(x, z);
  if (wPeaks > 0.0001) acc += wPeaks * hPeaks(x, z);
  if (wBoardwalk > 0.0001) acc += wBoardwalk * hBoardwalk(x, z);

  if (wSum < 0.9999) acc += (1 - wSum) * baseH;
  return acc;
}

export function outerSurfaceY(x, z, y = 0) {
  let out = y;
  if (x >= CARNIVAL_PLAZA.minX && x <= CARNIVAL_PLAZA.maxX && z >= CARNIVAL_PLAZA.minZ && z <= CARNIVAL_PLAZA.maxZ) {
    out = Math.max(out, CARNIVAL_PLAZA.topY);
  }
  if (x > 450 && z > 200 && z < 520) {
    for (let i = 0; i < PIER_SEGMENTS.length; i++) {
      if (pointInSegment(x, z, PIER_SEGMENTS[i])) {
        out = Math.max(out, PIER_SEGMENTS[i].topY);
      }
    }
  }
  if (Math.abs(x - FOREST_LOG_BRIDGE.x) < 26 && Math.abs(z - FOREST_LOG_BRIDGE.z) < 26 && pointInOBB(x, z, FOREST_LOG_BRIDGE)) {
    out = Math.max(out, FOREST_LOG_BRIDGE.topY);
  }
  if (Math.abs(x - ALPINE_SKY_BRIDGE.x) < 34 && Math.abs(z - ALPINE_SKY_BRIDGE.z) < 34 && pointInOBB(x, z, ALPINE_SKY_BRIDGE)) {
    out = Math.max(out, ALPINE_SKY_BRIDGE.topY);
  }
  return out;
}

export function outerPathMask(x, z) {
  return samplePathMask(x, z);
}

export function outerGrassMask(x, z) {
  return sampleGrassMask(x, z);
}

// ============================================================================
// LAUNCH HIGHWAY DEFINITIONS (10 BIDIRECTIONAL HUB <-> OUTER & INNER FRONTIERS)
// ============================================================================
const HIGHWAY_PAIRS = WORLD_LAYOUT.HIGHWAYS;

// ============================================================================
// QUADRANT GEOMETRY & SHARED HELPERS
// ============================================================================
function mergeParts(parts) {
  let totalVerts = 0;
  const mat4 = new THREE.Matrix4();
  const posV = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const scl = new THREE.Vector3();
  const colC = new THREE.Color();

  const baked = parts.map(({ geo, pos, rot, scale, color }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    posV.set(...(pos || [0, 0, 0]));
    eul.set(...(rot || [0, 0, 0]));
    quat.setFromEuler(eul);
    scl.set(...(scale || [1, 1, 1]));
    mat4.compose(posV, quat, scl);
    g.applyMatrix4(mat4);
    if (!g.attributes.normal) g.computeVertexNormals();
    const cnt = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    totalVerts += cnt;
    colC.set(color || '#ffffff');
    return { g, cnt, r: colC.r, gg: colC.g, b: colC.b };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const item of baked) {
    positions.set(item.g.attributes.position.array, off * 3);
    normals.set(item.g.attributes.normal.array, off * 3);
    uvs.set(item.g.attributes.uv.array, off * 2);
    for (let i = 0; i < item.cnt; i++) {
      colors[(off + i) * 3] = item.r;
      colors[(off + i) * 3 + 1] = item.gg;
      colors[(off + i) * 3 + 2] = item.b;
    }
    off += item.cnt;
    item.g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

function makeZoneMaterials() {
  const matVCol = applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.04 }), { rimStrength: 0.22, celCrisp: 0.24 });
  const matLeaf = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68, metalness: 0.02 });
  const matCrystal = new THREE.MeshPhysicalMaterial({
    color: '#c77dff', emissive: '#7b2cbf', emissiveIntensity: 0.20,
    roughness: 0.36, clearcoat: 0.25, iridescence: 0.40, envMapIntensity: 0.65
  });
  return { matVCol, matLeaf, matCrystal };
}

function keepClearOfLandmarks(x, z, extraPts) {
  if (samplePathMask(x, z) > 0.16) return false;
  for (const b of BIOME_DEFS) {
    if (b.waystone && dist2(x, z, b.waystone[0], b.waystone[1]) < 11) return false;
    if (b.questBoard && dist2(x, z, b.questBoard[0], b.questBoard[1]) < 11) return false;
  }
  for (const c of CAVE_DEFS) if (dist2(x, z, c.x, c.z) < 16) return false;
  for (const ch of GOLDEN_CHEST_SPOTS) if (dist2(x, z, ch.x, ch.z) < 9.5) return false;
  for (const mg of ARCADE_SPOTS.minigames) {
    if (dist2(x, z, mg.x, mg.z) < 10 || dist2(x, z, mg.targetX, mg.targetZ) < 10) return false;
  }
  for (const bp of ARCADE_SPOTS.puzzles.buried) if (dist2(x, z, bp.x, bp.z) < 7) return false;
  for (const tt of (WORLD_LAYOUT.TOTEMS || [])) if (dist2(x, z, tt.x, tt.z) < 12) return false;
  for (const sq of (WORLD_LAYOUT.SQUISHIES || [])) if (dist2(x, z, sq.x, sq.z) < 8) return false;
  for (const sp of (WORLD_LAYOUT.SIGNPOSTS || [])) if (dist2(x, z, sp.x, sp.z) < 5.5) return false;
  for (const npc of Object.values(WORLD_LAYOUT.NPCS || {})) if (dist2(x, z, npc.x, npc.z) < 10) return false;
  if (dist2(x, z, ARCADE_SPOTS.puzzles.choir.x, ARCADE_SPOTS.puzzles.choir.z) < 16) return false;
  if (dist2(x, z, ARCADE_SPOTS.puzzles.dewOrbs.x, ARCADE_SPOTS.puzzles.dewOrbs.z) < 14) return false;
  if (dist2(x, z, WORLD_LAYOUT.KEY_ALTAR.x, WORLD_LAYOUT.KEY_ALTAR.z) < 12) return false;
  for (const pt of extraPts) {
    const minR = pt[2] ?? 12;
    if (dist2(x, z, pt[0], pt[1]) < minR) return false;
  }
  return true;
}

function setInstFromList(mesh, items, buildFn) {
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  items.forEach((it, i) => {
    const cHex = buildFn(dummy, it, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (cHex && mesh.instanceColor) {
      col.set(cHex);
      mesh.setColorAt(i, col);
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
}

// ============================================================================
// ZONE INITIALIZATION & UPDATE STATE
// ============================================================================
let zoneState = null;

export function initWorldZones(scene, app, _heightTex) {
  if (zoneState) {
    app.WorldZones = zoneState.api;
    return zoneState.api;
  }

  const rng = seeded(9092026);
  const mats = makeZoneMaterials();
  const skipMeshes = [];
  const colApi = app.Collision;
  const regStatic = (c) => colApi?.registerStatic?.(c);

  const extraClear = [
    ...WORLD_LAYOUT.WINDMILLS.map(w => [w.x, w.z, 13]),
    ...ALPINE_POOLS.map(p => [p.x, p.z, p.r + 6]),
    [WORLD_LAYOUT.LIGHTHOUSE.x, WORLD_LAYOUT.LIGHTHOUSE.z, 14],
    [FOREST_LOG_BRIDGE.x, FOREST_LOG_BRIDGE.z, 20],
    [ALPINE_SKY_BRIDGE.x, ALPINE_SKY_BRIDGE.z, 24]
  ];
  for (const hp of HIGHWAY_PAIRS) {
    extraClear.push([hp.hub[0], hp.hub[1], 13], [hp.out[0], hp.out[1], 13]);
    const dx = hp.out[0] - hp.hub[0], dz = hp.out[1] - hp.hub[1];
    const len = Math.hypot(dx, dz) || 1;
    extraClear.push(
      [hp.out[0] + (dx / len) * 6.5, hp.out[1] + (dz / len) * 6.5, 10],
      [hp.hub[0] - (dx / len) * 6.5, hp.hub[1] - (dz / len) * 6.5, 10]
    );
    // Clear every aerial travel ring along the flight corridor so ZERO trees/boulders clip through rings!
    for (let k = 1; k <= 7; k++) {
      const f = k / 8;
      extraClear.push([hp.hub[0] + dx * f, hp.hub[1] + dz * f, 13.5]);
    }
  }

  const registerArchPillars = (x, y, z, yaw, offset, r, height, tag) => {
    const cx = Math.cos(yaw) * offset;
    const sz = Math.sin(yaw) * offset;
    for (const side of [-1, 1]) {
      const px = x + cx * side;
      const pz = z - sz * side;
      regStatic({
        kind: 'circle', x: px, z: pz, r,
        baseY: y - 0.5, topY: y + height,
        jumpable: false, camBlock: true, tag
      });
    }
  };

  const mountLanterns = (group, spots) => {
    if (!spots.length) return;
    for (const l of spots) {
      const s = l.s ?? 1.0;
      regStatic({
        kind: 'circle', x: l.x, z: l.z, r: 0.65 * s,
        baseY: l.y - 0.3, topY: l.y + 3.4 * s,
        jumpable: true, camBlock: false, tag: 'lantern'
      });
    }
    mountInstancedWorldProp(group, 'prop_stone_lantern', spots, {
      skipBucket: skipMeshes, skipReflection: true
    });
  };

  const mountBushes = (group, spots) => {
    if (!spots.length) return;
    for (const b of spots) {
      const s = b.s ?? 1.0;
      regStatic({
        kind: 'circle', x: b.x, z: b.z, r: 1.15 * s,
        baseY: b.y - 0.3, topY: b.y + 1.45 * s,
        jumpable: true, camBlock: false, tag: 'bush'
      });
    }
    mountPaintedHydrangeaBushes(group, spots, {
      skipBucket: skipMeshes, skipReflection: true
    });
  };

  const mountPicnics = (group, spots) => {
    if (!spots.length) return;
    for (const p of spots) {
      const s = p.s ?? 1.0;
      regStatic({
        kind: 'obb', x: p.x, z: p.z, hx: 1.55 * s, hz: 1.25 * s, yaw: p.yaw || 0,
        baseY: p.y - 0.2, topY: p.y + 0.12,
        jumpable: true, camBlock: false, tag: 'picnic_blanket'
      });
    }
    mountInstancedWorldProp(group, 'prop_picnic_blanket', spots, {
      yOffset: 0.02, castShadow: false, skipBucket: skipMeshes, skipReflection: true
    });
  };

  const mountBoulderPair = (group, spots, fallbackMeshes = []) => {
    if (!spots.length) return;
    const half = Math.ceil(spots.length * 0.5);
    mountInstancedWorldProp(group, 'prop_mossy_boulder_a', spots.slice(0, half), {
      scaleMul: 1.08, yOffset: -0.16, fallbackMeshes, skipBucket: skipMeshes, skipReflection: true
    });
    if (spots.length > half) {
      mountInstancedWorldProp(group, 'prop_mossy_boulder_b', spots.slice(half), {
        scaleMul: 1.08, yOffset: -0.16, skipBucket: skipMeshes, skipReflection: true
      });
    }
  };

  // ==========================================================================
  // QUADRANT NW: WHISPERING EMERALD FOREST + NORTH GEODE GROTTO
  // ==========================================================================
  const nwGroup = new THREE.Group();
  nwGroup.name = 'zone_quadrant_NW';
  scene.add(nwGroup);

  const forestGroup = new THREE.Group();
  forestGroup.name = 'zone_forest';
  nwGroup.add(forestGroup);

  const grottoGroup = new THREE.Group();
  grottoGroup.name = 'zone_grotto';
  nwGroup.add(grottoGroup);

  // 3 Sculpted Woodland Gateways framing the Emerald River Log Bridge & Luna's Clearing
  const forestArches = [
    { x: -625, z: -154, yaw: Math.atan2(-68, -37), s: 1.05 }, // East Log Bridge entry
    { x: -704, z: -183, yaw: Math.atan2(-57, -13), s: 1.05 }, // West Log Bridge / Waystone glade entry
    { x: -774, z: -160, yaw: Math.atan2(-35, 10),  s: 1.05 }  // Luna's clearing -> Song Choir gateway
  ];
  for (const fa of forestArches) {
    const fy = app.terrainY(fa.x, fa.z);
    mountHeroLandmark(forestGroup, 'landmark_forest_arch', [fa.x, fy - 0.32, fa.z], {
      yaw: fa.yaw, scale: fa.s
    });
    registerArchPillars(fa.x, fy, fa.z, fa.yaw, 3.8, 0.95, 6.8, 'forest_arch_pillar');
    extraClear.push([fa.x, fa.z, 11]);
  }

  const redwoodItems = [];
  const forestBoulders = [];
  for (let i = 0; i < 2600 && redwoodItems.length < 240; i++) {
    const x = -1110 + rng() * 620;
    const z = -540 + rng() * 740;
    const y = app.terrainY(x, z);
    if (y < WATER_Y + 0.65 || Math.abs(x - forestStreamX(z)) < 18) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (redwoodItems.some(t => dist2(t.x, t.z, x, z) < 10.2)) continue;
    const s = 1.05 + rng() * 0.80;
    redwoodItems.push({ x, y, z, s, yaw: rng() * TAU });
    regStatic({ kind: 'circle', x, z, r: 0.95 * s, baseY: y - 0.5, topY: y + 8.0 * s, jumpable: false, camBlock: true, tag: 'redwood_trunk' });
  }
  for (let i = 0; i < 480 && forestBoulders.length < 54; i++) {
    const x = -1090 + rng() * 590;
    const z = -510 + rng() * 700;
    const y = app.terrainY(x, z);
    if (y < WATER_Y + 0.45) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (redwoodItems.some(t => dist2(t.x, t.z, x, z) < 5.5)) continue;
    if (forestBoulders.some(b => dist2(b.x, b.z, x, z) < 7.5)) continue;
    const s = 1.15 + rng() * 0.95;
    forestBoulders.push({ x, y, z, s, yaw: rng() * TAU });
    regStatic({ kind: 'circle', x, z, r: 1.15 * s, baseY: y - 0.4, topY: y + 1.15 * s, jumpable: true, camBlock: true, tag: 'moss_boulder' });
  }

  if (redwoodItems.length) {
    const trunkGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.75, 1.25, 7.6, 8), pos: [0, 3.7, 0], color: '#7a4f38' },
      { geo: new THREE.ConeGeometry(1.55, 1.4, 7), pos: [0, 0.55, 0], color: '#5c3c29' }
    ]);
    const rwTrunks = new THREE.InstancedMesh(trunkGeo, mats.matVCol, redwoodItems.length);
    rwTrunks.castShadow = rwTrunks.receiveShadow = true;
    setInstFromList(rwTrunks, redwoodItems, (d, it) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
    });

    const canopyGeo = mergeParts([
      { geo: new THREE.ConeGeometry(3.4, 3.8, 9), pos: [0, 7.2, 0] },
      { geo: new THREE.ConeGeometry(2.7, 3.4, 9), pos: [0, 9.6, 0] },
      { geo: new THREE.ConeGeometry(1.8, 2.8, 8), pos: [0, 11.7, 0] }
    ]);
    const rwCanopies = new THREE.InstancedMesh(canopyGeo, mats.matLeaf, redwoodItems.length);
    rwCanopies.castShadow = rwCanopies.receiveShadow = true;
    const leafCols = ['#2d6a4f', '#40916c', '#52b788', '#3a8660'];
    setInstFromList(rwCanopies, redwoodItems, (d, it, i) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
      return leafCols[i % leafCols.length];
    });
    forestGroup.add(rwTrunks, rwCanopies);
    skipMeshes.push(rwTrunks, rwCanopies);
    // Split Whispering Emerald Forest into TOWERING 21m Giant Cathedral Canopy Trees + dense pine groves!
    const canopyTrees = [];
    // Curated Giant Cathedral Canopy Trees arching RIGHT OVER the forest road, Emerald River & glades!
    const curatedCanopy = [
      [-618, -142, 1.18], [-642, -145, 1.12], [-662, -148, 1.24], [-675, -172, 1.16],
      [-652, -182, 1.22], [-692, -166, 1.20], [-702, -198, 1.18], [-728, -166, 1.25],
      [-742, -198, 1.22], [-768, -142, 1.26], [-788, -178, 1.20], [-812, -146, 1.24],
      [-636, -186, 1.15], [-604, -166, 1.18], [-680, -142, 1.22], [-724, -144, 1.20],
      [-756, -210, 1.26], [-795, -206, 1.22], [-658, -122, 1.25], [-700, -126, 1.22],
      [-622, -118, 1.18], [-668, -205, 1.24], [-718, -218, 1.20], [-610, -196, 1.16]
    ];
    for (const [cx, cz, cs] of curatedCanopy) {
      const cy = app.terrainY(cx, cz);
      if (cy > WATER_Y + 0.35 && samplePathMask(cx, cz) < 0.32) {
        canopyTrees.push({ x: cx, y: cy, z: cz, s: cs, yaw: rng() * TAU });
        regStatic({ kind: 'circle', x: cx, z: cz, r: 1.25 * cs, baseY: cy - 0.5, topY: cy + 9.0 * cs, jumpable: false, camBlock: true, tag: 'canopy_trunk' });
      }
    }
    const regularPines = [];
    for (let i = 0; i < redwoodItems.length; i++) {
      const it = redwoodItems[i];
      if (i % 2 === 0 && canopyTrees.length < 130) {
        canopyTrees.push({ ...it, s: it.s * 0.86 });
      } else {
        regularPines.push(it);
      }
    }
    mountInstancedWorldProp(forestGroup, 'prop_giant_canopy_tree', canopyTrees, {
      scaleMul: 1.05, yOffset: -0.35, windSway: 0.08, fallbackMeshes: [rwTrunks, rwCanopies],
      skipBucket: skipMeshes, skipReflection: true
    });
    if (regularPines.length) {
      mountInstancedWorldProp(forestGroup, 'prop_pine_tree', regularPines, {
        scaleMul: 1.75, yOffset: -0.32, windSway: 0.12,
        skipBucket: skipMeshes, skipReflection: true
      });
    }

    // Lush Woodland Fern Undergrowth Carpet (160 radial fern clusters under the giant canopy trees!)
    const forestFerns = [];
    for (const ct of canopyTrees) {
      if (forestFerns.length >= 165) break;
      for (let fk = 0; fk < 2 && forestFerns.length < 165; fk++) {
        const fa = rng() * TAU, fr = 2.6 + rng() * 5.2;
        const fx = ct.x + Math.cos(fa) * fr, fz = ct.z + Math.sin(fa) * fr;
        const fy = app.terrainY(fx, fz);
        if (fy < WATER_Y + 0.45 || samplePathMask(fx, fz) > 0.22) continue;
        forestFerns.push({ x: fx, y: fy, z: fz, s: 0.85 + rng() * 0.65, yaw: rng() * TAU });
      }
    }
    mountInstancedWorldProp(forestGroup, 'prop_forest_fern', forestFerns, {
      castShadow: false, windSway: 0.04, skipBucket: skipMeshes, skipReflection: true
    });

    // Soft Fresnel-faded Dappled Golden-Green Sunbeam Shafts streaming gently through the Giant Forest Canopy (ZERO hard polygon edges!)
    const beamGeo = new THREE.CylinderGeometry(1.1, 3.4, 22, 14, 1, true);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalV = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          #ifdef USE_INSTANCING
            mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalV = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          #endif
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 2.2);
          float vFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
          float a = edge * vFade * 0.16;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vec3(0.86, 1.0, 0.68), a);
        }
      `
    });
    const fBeamSpots = [
      [-634, -158], [-658, -162], [-684, -172], [-712, -182], [-746, -168],
      [-776, -162], [-648, -138], [-696, -152], [-732, -196], [-620, -176]
    ];
    const fBeamInst = new THREE.InstancedMesh(beamGeo, beamMat, fBeamSpots.length);
    setInstFromList(fBeamInst, fBeamSpots, (d, [bx, bz], i) => {
      const by = app.terrainY(bx, bz);
      d.position.set(bx, by + 11.2, bz);
      d.rotation.set(0.24, i * 0.6, -0.22);
      d.scale.setScalar(1.0 + (i % 3) * 0.15);
    });
    forestGroup.add(fBeamInst);
    skipMeshes.push(fBeamInst);
  }

  if (forestBoulders.length) {
    const bGeo = mergeParts([
      { geo: new THREE.DodecahedronGeometry(1.15, 1), pos: [0, 0.52, 0], scale: [1.1, 0.85, 1.05], color: '#8d99ae' },
      { geo: new THREE.SphereGeometry(0.95, 8, 6), pos: [0, 0.92, 0], scale: [1.05, 0.35, 1.0], color: '#52b788' }
    ]);
    const bInst = new THREE.InstancedMesh(bGeo, mats.matVCol, forestBoulders.length);
    bInst.castShadow = bInst.receiveShadow = true;
    setInstFromList(bInst, forestBoulders, (d, it) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
    });
    forestGroup.add(bInst);
    skipMeshes.push(bInst);
    mountBoulderPair(forestGroup, forestBoulders, [bInst]);
  }

  // Lush Hydrangea Bushes & Glowing Stone Lanterns lining Emerald River Trail & Luna's Outpost
  {
    const forestBushes = [];
    const curatedForestBushes = [
      [-748, -155, 1.25], [-763, -156, 1.2], [-752, -176, 1.15], [-766, -174, 1.25],
      [-710, -174, 1.15], [-724, -193, 1.2], [-742, -182, 1.2], [-706, -196, 1.25],
      [-636, -165, 1.25], [-634, -148, 1.2], [-782, -144, 1.3], [-802, -148, 1.25],
      [-785, -172, 1.2], [-805, -168, 1.25], [-758, -222, 1.2]
    ];
    for (const [bx, bz, bs] of curatedForestBushes) {
      const by = app.terrainY(bx, bz);
      if (by > WATER_Y + 0.45 && samplePathMask(bx, bz) <= 0.22) {
        forestBushes.push({ x: bx, y: by, z: bz, s: bs, yaw: rng() * TAU });
      }
    }
    for (let i = 0; i < 420 && forestBushes.length < 46; i++) {
      const bx = -960 + rng() * 440;
      const bz = -420 + rng() * 460;
      const by = app.terrainY(bx, bz);
      if (by < WATER_Y + 0.55 || Math.abs(bx - forestStreamX(bz)) < 14) continue;
      if (!keepClearOfLandmarks(bx, bz, extraClear)) continue;
      if (redwoodItems.some(t => dist2(t.x, t.z, bx, bz) < 4.5)) continue;
      if (forestBushes.some(b => dist2(b.x, b.z, bx, bz) < 8)) continue;
      forestBushes.push({ x: bx, y: by, z: bz, s: 1.0 + rng() * 0.52, yaw: rng() * TAU });
    }
    mountBushes(forestGroup, forestBushes);

    const forestLanterns = [];
    const addForestLantern = (lx, lz, yaw = 0, s = 1.0) => {
      const ly = app.terrainY(lx, lz);
      if (ly < WATER_Y + 0.45 || samplePathMask(lx, lz) > 0.26) return;
      if (forestLanterns.some(l => dist2(l.x, l.z, lx, lz) < 6.5)) return;
      forestLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    const fRoad = WORLD_LAYOUT.ROADS[6]?.pts || [];
    for (let i = 1; i < fRoad.length; i++) {
      const [x0, z0] = fRoad[i - 1], [x1, z1] = fRoad[i];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const px = -dz / len, pz = dx / len;
      const steps = Math.max(1, Math.floor(len / 34));
      for (let k = 1; k <= steps; k++) {
        const f = k / (steps + 1);
        const mx = lerp(x0, x1, f), mz = lerp(z0, z1, f);
        if (Math.abs(mx - FOREST_LOG_BRIDGE.x) < 22 && Math.abs(mz - FOREST_LOG_BRIDGE.z) < 16) continue;
        const side = (i + k) % 2 === 0 ? 1 : -1;
        addForestLantern(mx + px * 7.2 * side, mz + pz * 7.2 * side, Math.atan2(-px * side, -pz * side), 1.02);
      }
    }
    for (const [lx, lz] of [
      [-636, -166], [-634, -152], [-706, -174], [-718, -195],
      [-748, -160], [-762, -172], [-782, -148], [-798, -164],
      [-762, -225], [-778, -242], [-864, -322], [-870, -346]
    ]) addForestLantern(lx, lz, rng() * TAU, 1.05);
    mountLanterns(forestGroup, forestLanterns);
  }

  // Walkable Hollow Log Bridge over Forest Stream
  {
    const logParts = [
      { geo: new THREE.CylinderGeometry(2.15, 2.35, FOREST_LOG_BRIDGE.hx * 2, 10), rot: [0, 0, Math.PI / 2], color: '#6b4228' },
      { geo: new THREE.BoxGeometry(FOREST_LOG_BRIDGE.hx * 1.95, 0.35, 3.8), pos: [0, 1.55, 0], color: '#8c5a3c' },
      { geo: new THREE.SphereGeometry(0.85, 7, 5), pos: [-8, 1.85, 1.9], scale: [1.4, 0.45, 0.8], color: '#52b788' },
      { geo: new THREE.SphereGeometry(0.85, 7, 5), pos: [7, 1.85, -1.9], scale: [1.4, 0.45, 0.8], color: '#40916c' }
    ];
    const logMesh = new THREE.Mesh(mergeParts(logParts), mats.matVCol);
    logMesh.position.set(FOREST_LOG_BRIDGE.x, 0.0, FOREST_LOG_BRIDGE.z);
    logMesh.rotation.y = FOREST_LOG_BRIDGE.yaw;
    logMesh.castShadow = logMesh.receiveShadow = true;
    forestGroup.add(logMesh);
    regStatic({
      kind: 'obb', x: FOREST_LOG_BRIDGE.x, z: FOREST_LOG_BRIDGE.z,
      hx: FOREST_LOG_BRIDGE.hx, hz: FOREST_LOG_BRIDGE.hz, yaw: FOREST_LOG_BRIDGE.yaw,
      baseY: -1.5, topY: FOREST_LOG_BRIDGE.topY, jumpable: true, camBlock: false, tag: 'hollow_log_bridge'
    });
  }

  // Starlight Geode Grotto: 4 Towering Crystal Arches, Overhead Stone Ribs, Doubled Geodes & Crystal Clusters + Canyon Lanterns
  {
    const crystalArches = [
      { x: 24,   z: -568, yaw: Math.atan2(-10, -105), s: 1.02 }, // South Crater Entrance
      { x: 18,   z: -674, yaw: 0,                     s: 1.02 }, // Golden Key Altar Gateway
      { x: -102, z: -740, yaw: Math.PI * 0.5,         s: 1.02 }, // West Star Pool Overlook
      { x: 56,   z: -740, yaw: -Math.PI * 0.5,        s: 1.02 }  // East Star Pool Overlook
    ];
    for (const ca of crystalArches) {
      const cy = app.terrainY(ca.x, ca.z);
      mountHeroLandmark(grottoGroup, 'landmark_crystal_arch', [ca.x, cy - 0.35, ca.z], {
        yaw: ca.yaw, scale: ca.s
      });
      registerArchPillars(ca.x, cy, ca.z, ca.yaw, 4.8, 1.45, 9.8, 'crystal_arch_pillar');
      extraClear.push([ca.x, ca.z, 13]);
    }

    // COLOSSAL Sculpted Underground Geode Grotto Cavern Roof Vaults enclosing the entire geode crater!
    const grottoVaults = [
      { x: 20,   z: -582, yaw: -0.08, sx: 1.50, sy: 1.32, sz: 1.40 },
      { x: 14,   z: -650, yaw:  0.04, sx: 1.72, sy: 1.42, sz: 1.55 },
      { x: -16,  z: -718, yaw:  0.15, sx: 2.25, sy: 1.62, sz: 1.78 },
      { x: -96,  z: -746, yaw:  1.45, sx: 2.15, sy: 1.58, sz: 1.70 },
      { x: 64,   z: -746, yaw: -1.45, sx: 2.15, sy: 1.58, sz: 1.70 },
      { x: -24,  z: -792, yaw:  0.05, sx: 2.40, sy: 1.68, sz: 1.95 },
      { x: -28,  z: -862, yaw:  0.02, sx: 2.65, sy: 1.82, sz: 2.05 },
      { x: -120, z: -835, yaw:  0.72, sx: 2.25, sy: 1.62, sz: 1.80 },
      { x: 78,   z: -835, yaw: -0.72, sx: 2.25, sy: 1.62, sz: 1.80 },
      // Outer alcove vaults enclosing all perimeter crystal geodes cleanly under stone ceilings!
      { x: -182, z: -690, yaw:  0.48, sx: 2.05, sy: 1.52, sz: 1.75 },
      { x: -180, z: -810, yaw:  0.85, sx: 2.10, sy: 1.56, sz: 1.78 },
      { x: 158,  z: -690, yaw: -0.48, sx: 2.05, sy: 1.52, sz: 1.75 },
      { x: 156,  z: -805, yaw: -0.85, sx: 2.10, sy: 1.56, sz: 1.78 },
      { x: -35,  z: -918, yaw:  0.00, sx: 2.45, sy: 1.70, sz: 1.85 }
    ];
    for (const gv of grottoVaults) {
      const gy = app.terrainY(gv.x, gv.z);
      mountHeroLandmark(grottoGroup, 'landmark_cavern_vault', [gv.x, gy - 2.6, gv.z], {
        yaw: gv.yaw, scale: [gv.sx, gv.sy, gv.sz], castShadow: false, receiveShadow: true
      });
    }
    // Sculpted back-wall crystal cavern arch framing the far north geode vault!
    for (const [ax, az, ayaw, as] of [[-26, -826, 0.04, 2.2], [-94, -812, 0.42, 1.85], [46, -810, -0.38, 1.85]]) {
      const ay = app.terrainY(ax, az);
      mountHeroLandmark(grottoGroup, 'landmark_crystal_arch', [ax, ay - 1.2, az], {
        yaw: ayaw, scale: as, castShadow: false, receiveShadow: true
      });
    }

    // Sculpted Nano Banana 3 + Blender Rock-Embedded Geode Boulders (sunk deeply into stone — zero floating spheres!)
    const geodeSpots = [
      [-172, -695], [-162, -818], [-45, -905], [75, -838], [148, -672], [156, -778], [-98, -790], [45, -765],
      [-156, -650], [-136, -882], [15, -888], [124, -868], [168, -718], [-75, -680], [92, -675], [-25, -818]
    ];
    const geodePlacements = [];
    for (let i = 0; i < geodeSpots.length; i++) {
      const [gx, gz] = geodeSpots[i];
      if (isNearTravelRing(gx, gz, 2)) continue;
      const gy = app.terrainY(gx, gz);
      const yaw = Math.atan2(-30 - gx, -760 - gz);
      const gs = 1.25 + (i % 3) * 0.18;
      geodePlacements.push({ x: gx, y: gy - 0.58, z: gz, yaw, s: gs });
      regStatic({ kind: 'circle', x: gx, z: gz, r: 2.15 * gs, baseY: gy - 0.8, topY: gy + 2.8 * gs, jumpable: false, camBlock: true, tag: 'geode' });
    }
    mountInstancedWorldProp(grottoGroup, 'prop_crystal_geode', geodePlacements, {
      castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
    });

    // Dense Glowing Amethyst & Aqua Crystal Clusters ringing the crater & Twin Star Pools
    const grottoCrystals = [];
    for (let i = 0; i < 650 && grottoCrystals.length < 64; i++) {
      const cx = -235 + rng() * 445;
      const cz = -945 + rng() * 385;
      const cy = app.terrainY(cx, cz);
      if (cy < WATER_Y + 0.45) continue;
      if (!keepClearOfLandmarks(cx, cz, extraClear)) continue;
      if (geodeSpots.some(([gx, gz]) => dist2(gx, gz, cx, cz) < 8.5)) continue;
      if (grottoCrystals.some(c => dist2(c.x, c.z, cx, cz) < 10.5)) continue;
      const s = 1.05 + rng() * 0.95;
      grottoCrystals.push({ x: cx, y: cy, z: cz, s, yaw: rng() * TAU });
      regStatic({
        kind: 'circle', x: cx, z: cz, r: 1.35 * s,
        baseY: cy - 0.4, topY: cy + 3.6 * s,
        jumpable: false, camBlock: true, tag: 'crystal_cluster'
      });
    }
    mountInstancedWorldProp(grottoGroup, 'prop_crystal_cluster', grottoCrystals, {
      roughness: 0.28, metalness: 0.06, emissive: '#9d4edd', emissiveIntensity: 0.24,
      yOffset: -0.18, skipBucket: skipMeshes, skipReflection: true
    });

    // Glowing Canyon Stone Lanterns lining the Crater Entrance, Altar & Twin Star Pools
    const grottoLanterns = [];
    const addGrottoLantern = (lx, lz, yaw = 0, s = 1.04) => {
      const ly = app.terrainY(lx, lz);
      if (ly < WATER_Y + 0.35 || samplePathMask(lx, lz) > 0.25) return;
      if (grottoLanterns.some(l => dist2(l.x, l.z, lx, lz) < 6.5)) return;
      grottoLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    for (const [lx, lz] of [
      [14, -552], [34, -552], [12, -592], [32, -592],
      [6, -636], [30, -642], [-28, -644], [-8, -658],
      [6, -690], [30, -690], [6, -714], [30, -714],
      [-55, -730], [-88, -722], [-96, -764], [-148, -704],
      [48, -722], [72, -708], [104, -702], [138, -738],
      [-65, -792], [-100, -836], [148, -796], [-24, -782]
    ]) addGrottoLantern(lx, lz, Math.atan2(-lx, -740 - lz), 1.05);
    mountLanterns(grottoGroup, grottoLanterns);
  }

  // ==========================================================================
  // QUADRANT NE: CLOUDBERRY ALPINE PEAKS
  // ==========================================================================
  const neGroup = new THREE.Group();
  neGroup.name = 'zone_quadrant_NE';
  scene.add(neGroup);

  // 2 Warm-Lit Alpine Ski Chalet Lodges overlooking Lower & Upper Thermal Pools + Barnaby (local -Z faces front)
  const alpineLodges = [
    { x: 686, z: -656, yaw: Math.atan2(-(705 - 686), -(-648 - (-656))), s: 1.02 }, // Lower Thermal Pool & Barnaby chalet
    { x: 838, z: -564, yaw: Math.atan2(-(820 - 838), -(-575 - (-564))), s: 1.02 }  // Upper Thermal Pool & Sky-Bridge chalet
  ];
  for (const al of alpineLodges) {
    const ay = app.terrainY(al.x, al.z);
    mountHeroLandmark(neGroup, 'landmark_alpine_lodge', [al.x, ay - 0.38, al.z], {
      yaw: al.yaw, scale: al.s
    });
    regStatic({
      kind: 'obb', x: al.x, z: al.z, hx: 3.6, hz: 3.9, yaw: al.yaw,
      baseY: ay - 0.5, topY: ay + 8.5,
      jumpable: false, camBlock: true, tag: 'alpine_lodge'
    });
    extraClear.push([al.x, al.z, 14]);
  }

  const alpineTrees = [];
  for (let i = 0; i < 2200 && alpineTrees.length < 220; i++) {
    const x = 480 + rng() * 620;
    const z = -980 + rng() * 590;
    const y = app.terrainY(x, z);
    if (y < 2.0 || ALPINE_POOLS.some(p => dist2(x, z, p.x, p.z) < p.r + 5.5)) continue;
    // Keep toboggan slalom chute clear (590,-495 -> 845,-725)
    const tC = clamp(((x - 590) * 255 + (z + 495) * -230) / (255 * 255 + 230 * 230), 0, 1);
    if (Math.hypot(x - (590 + 255 * tC), z - (-495 - 230 * tC)) < 18) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (alpineTrees.some(t => dist2(t.x, t.z, x, z) < 9.5)) continue;
    const s = 1.0 + rng() * 0.68;
    const isSnowSakura = i % 3 === 0;
    alpineTrees.push({ x, y, z, s, yaw: rng() * TAU, isSnowSakura });
    regStatic({ kind: 'circle', x, z, r: 0.65 * s, baseY: y - 0.5, topY: y + 5.5 * s, jumpable: false, camBlock: true, tag: 'alpine_tree' });
  }
  if (alpineTrees.length) {
    const pineTrkGeo = new THREE.CylinderGeometry(0.32, 0.58, 4.2, 7);
    pineTrkGeo.translate(0, 2.0, 0);
    const pineTrkInst = new THREE.InstancedMesh(pineTrkGeo, new THREE.MeshStandardMaterial({ color: '#6b4c3b', roughness: 0.85 }), alpineTrees.length);
    pineTrkInst.castShadow = pineTrkInst.receiveShadow = true;
    setInstFromList(pineTrkInst, alpineTrees, (d, it) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
    });

    const snowPineGeo = mergeParts([
      { geo: new THREE.ConeGeometry(2.3, 2.8, 8), pos: [0, 3.6, 0] },
      { geo: new THREE.ConeGeometry(1.75, 2.5, 8), pos: [0, 5.2, 0] },
      { geo: new THREE.ConeGeometry(1.15, 2.0, 8), pos: [0, 6.6, 0], color: '#f4f9ff' }
    ]);
    const alpineCanopyInst = new THREE.InstancedMesh(snowPineGeo, mats.matLeaf, alpineTrees.length);
    alpineCanopyInst.castShadow = alpineCanopyInst.receiveShadow = true;
    setInstFromList(alpineCanopyInst, alpineTrees, (d, it) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
      return it.isSnowSakura ? '#ffc8dd' : '#589c8a';
    });
    neGroup.add(pineTrkInst, alpineCanopyInst);
    skipMeshes.push(pineTrkInst, alpineCanopyInst);
    // Replace ALL Cloudberry Alpine Peaks trees with sculpted Snow-Laden Alpine Evergreen Firs!
    mountInstancedWorldProp(neGroup, 'prop_snow_pine', alpineTrees, {
      scaleMul: 1.15, yOffset: -0.30, windSway: 0.08, fallbackMeshes: [pineTrkInst, alpineCanopyInst],
      skipBucket: skipMeshes, skipReflection: true
    });
  }

  // Warm Glowing Lanterns lining Alpine Slalom Run, Sky-Bridge Approaches & Chalet Courtyards + Alpine Boulders & Shrubs
  {
    const alpineLanterns = [];
    const addAlpineLantern = (lx, lz, yaw = 0, s = 1.02) => {
      const ly = app.terrainY(lx, lz);
      if (ly < 1.5 || ALPINE_POOLS.some(p => dist2(lx, lz, p.x, p.z) < p.r + 1.5)) return;
      if (alpineLanterns.some(l => dist2(l.x, l.z, lx, lz) < 6.0)) return;
      alpineLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    // Both edges of the Cloudberry Alpine Slalom chute (590,-495 -> 845,-725)
    const slDx = 845 - 590, slDz = -725 - (-495), slLen = Math.hypot(slDx, slDz);
    const slPx = -slDz / slLen, slPz = slDx / slLen;
    for (let k = 0; k <= 6; k++) {
      const f = k / 6;
      const cx = lerp(590, 845, f), cz = lerp(-495, -725, f);
      for (const side of [-1, 1]) {
        addAlpineLantern(cx + slPx * 13.5 * side, cz + slPz * 13.5 * side, Math.atan2(-slPx * side, -slPz * side), 1.0);
      }
    }
    // Flanking both ends of the Alpine Timber Sky-Bridge
    const sbCos = Math.cos(ALPINE_SKY_BRIDGE.yaw), sbSin = Math.sin(ALPINE_SKY_BRIDGE.yaw);
    for (const endSign of [-1, 1]) {
      for (const sideSign of [-1, 1]) {
        const lx = ALPINE_SKY_BRIDGE.x + (endSign * (ALPINE_SKY_BRIDGE.hx + 2.2)) * sbCos + (sideSign * 3.8) * sbSin;
        const lz = ALPINE_SKY_BRIDGE.z - (endSign * (ALPINE_SKY_BRIDGE.hx + 2.2)) * sbSin + (sideSign * 3.8) * sbCos;
        addAlpineLantern(lx, lz, ALPINE_SKY_BRIDGE.yaw, 1.04);
      }
    }
    // Framing both Alpine Lodges, Barnaby, Waystone & Quest Board
    for (const [lx, lz] of [
      [693, -649], [692, -663], [716, -658], [728, -668],
      [831, -571], [833, -557], [642, -536], [628, -554],
      [656, -574], [670, -554]
    ]) addAlpineLantern(lx, lz, rng() * TAU, 1.05);
    mountLanterns(neGroup, alpineLanterns);

    const alpineBoulders = [];
    for (let i = 0; i < 240 && alpineBoulders.length < 24; i++) {
      const bx = 540 + rng() * 480;
      const bz = -900 + rng() * 430;
      const by = app.terrainY(bx, bz);
      if (by < 3.5 || ALPINE_POOLS.some(p => dist2(bx, bz, p.x, p.z) < p.r + 5)) continue;
      const tC = clamp(((bx - 590) * 255 + (bz + 495) * -230) / (255 * 255 + 230 * 230), 0, 1);
      if (Math.hypot(bx - (590 + 255 * tC), bz - (-495 - 230 * tC)) < 19) continue;
      if (!keepClearOfLandmarks(bx, bz, extraClear)) continue;
      if (alpineTrees.some(t => dist2(t.x, t.z, bx, bz) < 5.5)) continue;
      if (alpineBoulders.some(b => dist2(b.x, b.z, bx, bz) < 9)) continue;
      const s = 1.05 + rng() * 0.8;
      alpineBoulders.push({ x: bx, y: by, z: bz, s, yaw: rng() * TAU, tint: '#e4f0fb' });
      regStatic({ kind: 'circle', x: bx, z: bz, r: 1.15 * s, baseY: by - 0.4, topY: by + 1.2 * s, jumpable: true, camBlock: true, tag: 'moss_boulder' });
    }
    mountBoulderPair(neGroup, alpineBoulders);

    // Replace summer hydrangeas in snowy peaks with frosty ice-blue crystal clusters framing the Alpine chalets!
    const alpineIceCrystals = [
      [680, -648, 0.72], [680, -664, 0.78], [716, -668, 0.70], [728, -654, 0.74],
      [844, -572, 0.75], [844, -556, 0.72], [662, -556, 0.68], [674, -570, 0.72]
    ].map(([bx, bz, bs]) => ({ x: bx, y: app.terrainY(bx, bz), z: bz, s: bs, yaw: rng() * TAU, tint: '#bfefff' }));
    mountInstancedWorldProp(neGroup, 'prop_crystal_cluster', alpineIceCrystals, {
      roughness: 0.24, emissive: '#88ddff', emissiveIntensity: 0.22,
      yOffset: -0.14, skipBucket: skipMeshes, skipReflection: true
    });
  }

  // Steaming Alpine Thermal Bath Tubs + Stone Rims + Timber Sky-Bridge
  {
    const tubGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(3.2, 3.5, 1.1, 12, 1, true), pos: [0, 0.55, 0], color: '#b57848' },
      { geo: new THREE.TorusGeometry(3.2, 0.24, 6, 16), pos: [0, 1.08, 0], rot: [Math.PI / 2, 0, 0], color: '#d89b68' },
      { geo: new THREE.CircleGeometry(3.0, 14), pos: [0, 0.85, 0], rot: [-Math.PI / 2, 0, 0], color: '#72efdd' }
    ]);
    const tubSpots = [[668, -565], [785, -695]];
    const tubInst = new THREE.InstancedMesh(tubGeo, mats.matVCol, tubSpots.length);
    tubInst.castShadow = tubInst.receiveShadow = true;
    setInstFromList(tubInst, tubSpots, (d, [tx, tz]) => {
      const ty = app.terrainY(tx, tz);
      d.position.set(tx, ty, tz); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
      regStatic({ kind: 'circle', x: tx, z: tz, r: 3.3, baseY: ty - 0.5, topY: ty + 1.1, jumpable: true, camBlock: false, tag: 'alpine_tub' });
    });
    neGroup.add(tubInst);
    skipMeshes.push(tubInst);

    const skyParts = [
      { geo: new THREE.BoxGeometry(ALPINE_SKY_BRIDGE.hx * 2, 0.36, 4.6), pos: [0, -0.18, 0], color: '#c88c58' },
      { geo: new THREE.BoxGeometry(ALPINE_SKY_BRIDGE.hx * 2, 0.16, 0.2), pos: [0, 0.85, 2.15], color: '#e9c46a' },
      { geo: new THREE.BoxGeometry(ALPINE_SKY_BRIDGE.hx * 2, 0.16, 0.2), pos: [0, 0.85, -2.15], color: '#e9c46a' }
    ];
    for (let p = -18; p <= 18; p += 6) {
      skyParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 1.2, 6), pos: [p, 0.45, 2.15], color: '#9c6644' });
      skyParts.push({ geo: new THREE.CylinderGeometry(0.16, 0.18, 1.2, 6), pos: [p, 0.45, -2.15], color: '#9c6644' });
    }
    const skyBridge = new THREE.Mesh(mergeParts(skyParts), mats.matVCol);
    skyBridge.position.set(ALPINE_SKY_BRIDGE.x, ALPINE_SKY_BRIDGE.topY, ALPINE_SKY_BRIDGE.z);
    skyBridge.rotation.y = ALPINE_SKY_BRIDGE.yaw;
    skyBridge.castShadow = skyBridge.receiveShadow = true;
    neGroup.add(skyBridge);
    regStatic({
      kind: 'obb', x: ALPINE_SKY_BRIDGE.x, z: ALPINE_SKY_BRIDGE.z,
      hx: ALPINE_SKY_BRIDGE.hx, hz: ALPINE_SKY_BRIDGE.hz, yaw: ALPINE_SKY_BRIDGE.yaw,
      baseY: ALPINE_SKY_BRIDGE.topY - 0.8, topY: ALPINE_SKY_BRIDGE.topY, jumpable: true, camBlock: false, tag: 'alpine_sky_bridge'
    });
  }

  // ==========================================================================
  // QUADRANT SW: COTTON-CANDY WINDMILL HILLS + MISTY MUSHROOM CANYON
  // ==========================================================================
  const swGroup = new THREE.Group();
  swGroup.name = 'zone_quadrant_SW';
  scene.add(swGroup);

  const hillsGroup = new THREE.Group();
  hillsGroup.name = 'zone_hills';
  swGroup.add(hillsGroup);

  const canyonGroup = new THREE.Group();
  canyonGroup.name = 'zone_canyon';
  swGroup.add(canyonGroup);

  const windmillDefs = WORLD_LAYOUT.WINDMILLS.map(w => ({ ...w }));
  const wmTowerGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(1.9, 2.7, 8.2, 8), pos: [0, 4.1, 0], color: '#fff0f6' },
    { geo: new THREE.ConeGeometry(2.3, 2.8, 8), pos: [0, 9.6, 0], color: '#ff85a1' },
    { geo: new THREE.CylinderGeometry(0.38, 0.45, 1.2, 8), pos: [0, 7.6, 2.1], rot: [Math.PI / 2, 0, 0], color: '#ffd166' }
  ]);
  const wmTowers = new THREE.InstancedMesh(wmTowerGeo, mats.matVCol, windmillDefs.length);
  wmTowers.castShadow = wmTowers.receiveShadow = true;
  setInstFromList(wmTowers, windmillDefs, (d, wm) => {
    const y = app.terrainY(wm.x, wm.z);
    wm.y = y;
    d.position.set(wm.x, y, wm.z); d.rotation.set(0, wm.yaw, 0); d.scale.setScalar(1);
    regStatic({ kind: 'circle', x: wm.x, z: wm.z, r: 3.4, baseY: y - 0.5, topY: y + 12.0, jumpable: false, camBlock: true, tag: 'windmill' });
  });
  hillsGroup.add(wmTowers);
  skipMeshes.push(wmTowers);
  // Mount Cycles-baked Storybook Timber & Plaster Windmill Cottages!
  mountInstancedWorldProp(hillsGroup, 'landmark_windmill', windmillDefs.map(wm => ({
    x: wm.x, y: wm.y, z: wm.z, yaw: wm.yaw, s: 1.05
  })), { fallbackMeshes: [wmTowers], skipBucket: skipMeshes, skipReflection: true });

  // Sculpted Cedar Lattice Windmill Sails with Pastel Linen Cloth Panels + Brushed Brass Hub!
  const bladeParts = [
    { geo: new THREE.CylinderGeometry(0.46, 0.52, 0.58, 14), rot: [Math.PI / 2, 0, 0], color: '#e3b668' },
    { geo: new THREE.SphereGeometry(0.36, 12, 8), pos: [0, 0, 0.30], color: '#f4d07a' }
  ];
  const sparGeo = new THREE.BoxGeometry(0.18, 5.4, 0.16);
  const rungGeo = new THREE.BoxGeometry(1.38, 0.09, 0.10);
  const railGeo = new THREE.BoxGeometry(0.10, 4.35, 0.09);
  const sailGeo = new THREE.BoxGeometry(1.14, 4.18, 0.045);
  const bladeCols = ['#fff4e6', '#ffd1e0', '#d8f0ff', '#fff0b8'];
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * TAU;
    const cB = Math.cos(ba), sB = Math.sin(ba);
    const placeLocal = (geo, lx, ly, lz, col) => {
      bladeParts.push({
        geo,
        pos: [lx * cB + ly * sB, -lx * sB + ly * cB, lz],
        rot: [0, 0, -ba],
        color: col
      });
    };
    placeLocal(sparGeo, 0, 2.75, 0.14, '#7a4d2f');
    placeLocal(railGeo, 0.68, 3.25, 0.14, '#9c6640');
    placeLocal(railGeo, -0.68, 3.25, 0.14, '#9c6640');
    for (let r = 0; r < 6; r++) placeLocal(rungGeo, 0, 1.35 + r * 0.76, 0.14, '#9c6640');
    placeLocal(sailGeo, 0.04, 3.25, 0.19, bladeCols[b]);
  }
  const sharedRotorGeo = mergeParts(bladeParts);
  const windmillRotors = windmillDefs.map((wm, idx) => {
    const m = new THREE.Mesh(sharedRotorGeo, mats.matVCol);
    const fwdX = Math.sin(wm.yaw) * 2.4;
    const fwdZ = Math.cos(wm.yaw) * 2.4;
    m.position.set(wm.x + fwdX, wm.y + 7.6, wm.z + fwdZ);
    m.rotation.y = wm.yaw;
    m.castShadow = true;
    hillsGroup.add(m);
    skipMeshes.push(m);
    return { mesh: m, phase: idx * 1.1 };
  });

  // Animated Updraft Rings in Windmill Hills (4 updraft columns)
  const updraftDefs = [
    { x: -640, z: 465, y: app.terrainY(-640, 465) },
    { x: -760, z: 495, y: app.terrainY(-760, 495) },
    { x: -725, z: 585, y: app.terrainY(-725, 585) },
    { x: -815, z: 655, y: app.terrainY(-815, 655) }
  ];
  const updraftRingCount = updraftDefs.length * 3;
  const updraftInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(3.2, 0.16, 6, 20),
    new THREE.MeshBasicMaterial({ color: '#9bf6ff', transparent: true, opacity: 0.45, depthWrite: false }),
    updraftRingCount
  );
  updraftInst.frustumCulled = false;
  hillsGroup.add(updraftInst);
  skipMeshes.push(updraftInst);

  // Cotton-Candy Windmill Village: 2 Cozy Bakery Tea Stalls, 5 Picnic Overlooks, ~44 Curved Wood Fences, 180 Pastel Sakuras, 55 Bushes & 26 Crest Lanterns!
  {
    // 2 Cozy Bakery Tea Stalls framing the Waystone Plaza (-665, 480)
    const hillStalls = [
      { x: -662, z: 462, yaw: 0.15, s: 1.12 },
      { x: -682, z: 468, yaw: 0.72, s: 1.12 }
    ].map(st => ({ ...st, y: app.terrainY(st.x, st.z) }));
    for (const st of hillStalls) {
      regStatic({
        kind: 'obb', x: st.x, z: st.z, hx: 2.3, hz: 1.2, yaw: st.yaw,
        baseY: st.y - 0.3, topY: st.y + 3.6, jumpable: false, camBlock: true, tag: 'tea_stall'
      });
      extraClear.push([st.x, st.z, 9]);
    }
    mountInstancedWorldProp(hillsGroup, 'prop_tea_stall', hillStalls, {
      skipBucket: skipMeshes, skipReflection: true
    });

    // 5 Scenic Pastel Picnic Blanket Overlooks
    const hillPicnics = [
      { x: -652, z: 514, yaw: 0.4,  s: 1.08 },
      { x: -724, z: 472, yaw: 1.1,  s: 1.05 },
      { x: -822, z: 512, yaw: -0.6, s: 1.05 },
      { x: -686, z: 616, yaw: 0.8,  s: 1.08 },
      { x: -780, z: 686, yaw: -0.3, s: 1.05 }
    ].map(p => ({ ...p, y: app.terrainY(p.x, p.z) }));
    for (const p of hillPicnics) extraClear.push([p.x, p.z, 6.5]);
    mountPicnics(hillsGroup, hillPicnics);

    // Curved Wood Pasture Fence Runs wrapping the 4 Windmills & Village Hillsides (~44 segments with OBB colliders)
    const hillFences = [];
    const addFenceSeg = (fx, fz, yaw) => {
      const fy = app.terrainY(fx, fz);
      if (fy < WATER_Y + 0.5 || samplePathMask(fx, fz) > 0.18) return;
      if (updraftDefs.some(u => dist2(u.x, u.z, fx, fz) < 7.5)) return;
      if (BIOME_DEFS.some(b => (b.waystone && dist2(fx, fz, b.waystone[0], b.waystone[1]) < 9) || (b.questBoard && dist2(fx, fz, b.questBoard[0], b.questBoard[1]) < 9))) return;
      if (hillFences.some(f => dist2(f.x, f.z, fx, fz) < 3.6)) return;
      hillFences.push({ x: fx, y: fy, z: fz, yaw, s: 1.0 });
      regStatic({
        kind: 'obb', x: fx, z: fz, hx: 2.18, hz: 0.30, yaw,
        baseY: fy - 0.4, topY: fy + 1.55, jumpable: true, camBlock: false, tag: 'fence'
      });
      extraClear.push([fx, fz, 4.5]);
    };
    const addCurvedArcFence = (cx, cz, radius, startAng, segCount, stepAng) => {
      for (let k = 0; k < segCount; k++) {
        const a0 = startAng + k * stepAng;
        const a1 = a0 + stepAng;
        const x0 = cx + Math.cos(a0) * radius, z0 = cz + Math.sin(a0) * radius;
        const x1 = cx + Math.cos(a1) * radius, z1 = cz + Math.sin(a1) * radius;
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const yaw = Math.atan2(-(z1 - z0), x1 - x0);
        addFenceSeg(mx, mz, yaw);
      }
    };
    // 7-segment curved pasture fence arc wrapping behind each of the 4 Windmills (28 segments)
    for (const wm of windmillDefs) {
      const backAng = Math.atan2(-Math.cos(wm.yaw), -Math.sin(wm.yaw));
      const rad = 13.5;
      const stepA = 4.25 / rad;
      addCurvedArcFence(wm.x, wm.z, rad, backAng - stepA * 3.5, 7, stepA);
    }
    // 2 charming curved hillside pasture runs flanking the Waystone Village plaza & overlook (~16 segments)
    addCurvedArcFence(-686, 488, 38, -0.52, 8, 4.35 / 38);
    addCurvedArcFence(-710, 560, 42, -2.55, 8, 4.35 / 42);

    mountInstancedWorldProp(hillsGroup, 'prop_wood_fence', hillFences, {
      yOffset: -0.12, skipBucket: skipMeshes, skipReflection: true
    });
  }

  // Pastel Hill Sakura Groves (SW Hills — 180 lush cotton-candy cherry blossoms!)
  const hillTrees = [];
  for (let i = 0; i < 1900 && hillTrees.length < 180; i++) {
    const x = -1080 + rng() * 600;
    const z = 340 + rng() * 580;
    const y = app.terrainY(x, z);
    if (y < WATER_Y + 0.5) continue;
    if (updraftDefs.some(u => dist2(u.x, u.z, x, z) < 9.5)) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (hillTrees.some(t => dist2(t.x, t.z, x, z) < 9.8)) continue;
    const s = 1.0 + rng() * 0.65;
    hillTrees.push({ x, y, z, s, yaw: rng() * TAU });
    regStatic({ kind: 'circle', x, z, r: 0.55 * s, baseY: y - 0.5, topY: y + 4.8 * s, jumpable: false, camBlock: true, tag: 'pastel_tree' });
  }
  if (hillTrees.length) {
    const lollipopGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.32, 0.48, 3.6, 7), pos: [0, 1.8, 0], color: '#d4a373' },
      { geo: new THREE.SphereGeometry(2.1, 10, 8), pos: [0, 4.4, 0] },
      { geo: new THREE.SphereGeometry(1.4, 8, 7), pos: [1.1, 3.8, 0.6] },
      { geo: new THREE.SphereGeometry(1.3, 8, 7), pos: [-1.0, 4.0, -0.7] }
    ]);
    const hTreeInst = new THREE.InstancedMesh(lollipopGeo, mats.matLeaf, hillTrees.length);
    hTreeInst.castShadow = hTreeInst.receiveShadow = true;
    const hillCols = ['#ffc8dd', '#cdb4db', '#bde0fe', '#ffafcc'];
    setInstFromList(hTreeInst, hillTrees, (d, it, i) => {
      d.position.set(it.x, it.y, it.z); d.rotation.set(0, it.yaw, 0); d.scale.setScalar(it.s);
      return hillCols[i % hillCols.length];
    });
    hillsGroup.add(hTreeInst);
    skipMeshes.push(hTreeInst);
    mountInstancedWorldProp(hillsGroup, 'prop_sakura_tree', hillTrees, {
      scaleMul: 0.95, yOffset: -0.26, windSway: 0.15, fallbackMeshes: [hTreeInst], skipBucket: skipMeshes, skipReflection: true
    });
  }

  // 55 Pastel Hydrangea Bushes & 26 Warm Hill-Crest Lanterns across Windmill Hills
  {
    const hillBushes = [];
    for (const wm of windmillDefs) {
      for (const aOff of [0.9, 2.3, 3.9, 5.2]) {
        const bx = wm.x + Math.cos(wm.yaw + aOff) * 6.8;
        const bz = wm.z + Math.sin(wm.yaw + aOff) * 6.8;
        const by = app.terrainY(bx, bz);
        if (by > WATER_Y + 0.5 && samplePathMask(bx, bz) <= 0.2) {
          hillBushes.push({ x: bx, y: by, z: bz, s: 1.05 + rng() * 0.4, yaw: rng() * TAU });
        }
      }
    }
    for (const [bx, bz, bs] of [
      [-656, 464, 1.2], [-669, 460, 1.15], [-688, 465, 1.2], [-677, 474, 1.15],
      [-655, 488, 1.2], [-676, 492, 1.2], [-648, 510, 1.15], [-658, 518, 1.15]
    ]) {
      const by = app.terrainY(bx, bz);
      if (by > WATER_Y + 0.5 && samplePathMask(bx, bz) <= 0.22) {
        hillBushes.push({ x: bx, y: by, z: bz, s: bs, yaw: rng() * TAU });
      }
    }
    for (let i = 0; i < 450 && hillBushes.length < 56; i++) {
      const bx = -960 + rng() * 440;
      const bz = 380 + rng() * 440;
      const by = app.terrainY(bx, bz);
      if (by < WATER_Y + 0.55) continue;
      if (updraftDefs.some(u => dist2(u.x, u.z, bx, bz) < 8)) continue;
      if (!keepClearOfLandmarks(bx, bz, extraClear)) continue;
      if (hillTrees.some(t => dist2(t.x, t.z, bx, bz) < 4.5)) continue;
      if (hillBushes.some(b => dist2(b.x, b.z, bx, bz) < 8)) continue;
      hillBushes.push({ x: bx, y: by, z: bz, s: 1.0 + rng() * 0.55, yaw: rng() * TAU });
    }
    mountBushes(hillsGroup, hillBushes);

    const hillLanterns = [];
    const addHillLantern = (lx, lz, yaw = 0, s = 1.02) => {
      const ly = app.terrainY(lx, lz);
      if (ly < WATER_Y + 0.5 || samplePathMask(lx, lz) > 0.26) return;
      if (hillLanterns.some(l => dist2(l.x, l.z, lx, lz) < 6.5)) return;
      hillLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    const hRoad = WORLD_LAYOUT.ROADS[7]?.pts || [];
    for (let i = 1; i < hRoad.length; i++) {
      const [x0, z0] = hRoad[i - 1], [x1, z1] = hRoad[i];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const px = -dz / len, pz = dx / len;
      const steps = Math.max(1, Math.floor(len / 42));
      for (let k = 1; k <= steps; k++) {
        const f = k / (steps + 1);
        const mx = lerp(x0, x1, f), mz = lerp(z0, z1, f);
        if (mx > -480) continue;
        const side = (i + k) % 2 === 0 ? 1 : -1;
        addHillLantern(mx + px * 7.2 * side, mz + pz * 7.2 * side, Math.atan2(-px * side, -pz * side), 1.04);
      }
    }
    for (const wm of windmillDefs) {
      const fx = Math.sin(wm.yaw), fz = Math.cos(wm.yaw);
      const rx = fz, rz = -fx;
      addHillLantern(wm.x + fx * 6.5 + rx * 4.5, wm.z + fz * 6.5 + rz * 4.5, wm.yaw, 1.04);
      addHillLantern(wm.x + fx * 6.5 - rx * 4.5, wm.z + fz * 6.5 - rz * 4.5, wm.yaw, 1.04);
    }
    for (const [lx, lz] of [
      [-655, 470], [-675, 476], [-660, 492], [-692, 494], [-642, 466], [-710, 524]
    ]) addHillLantern(lx, lz, rng() * TAU, 1.05);
    mountLanterns(hillsGroup, hillLanterns);
  }

  // 4 Fairy-Tale Mushroom Cottages perched around the Terraced Canyon Amphitheater overlooking the 22m Waterfall Lagoon (local -Z faces front)
  const canyonCottages = [
    { x: -96,  z: 745, yaw: Math.atan2(-96, -95),   s: 1.05 }, // West Amphitheater Terrace
    { x: -116, z: 868, yaw: Math.atan2(-116, 28),   s: 1.05 }, // High SW Waterfall Overlook
    { x: 102,  z: 708, yaw: Math.atan2(102, -132),  s: 1.05 }, // NE Amphitheater Terrace
    { x: 126,  z: 762, yaw: Math.atan2(126, -78),   s: 1.05 }  // East Amphitheater Terrace
  ];
  for (const mc of canyonCottages) {
    const my = app.terrainY(mc.x, mc.z);
    mountHeroLandmark(canyonGroup, 'landmark_mushroom_cottage', [mc.x, my - 0.32, mc.z], {
      yaw: mc.yaw, scale: mc.s
    });
    regStatic({
      kind: 'circle', x: mc.x, z: mc.z, r: 2.7,
      baseY: my - 0.5, topY: my + 7.2,
      jumpable: false, camBlock: true, tag: 'mushroom_cottage'
    });
    extraClear.push([mc.x, mc.z, 12]);
  }

  // Multi-Story Climbable Glowing Shelf Mushrooms (Canyon tiers, jumpable: true, bounceVy: 16.5)
  const shelfShrooms = [
    { x: -85, z: 775, topOffset: 2.2, s: 1.15 },
    { x: -108, z: 805, topOffset: 2.6, s: 1.2 },
    { x: -128, z: 822, topOffset: 2.6, s: 1.25 },
    { x: -58, z: 845, topOffset: 2.4, s: 1.18 },
    { x: -24, z: 868, topOffset: 2.5, s: 1.22 },
    { x: 48,  z: 845, topOffset: 2.5, s: 1.18 },
    { x: 82,  z: 862, topOffset: 2.6, s: 1.22 },
    { x: 132, z: 810, topOffset: 2.4, s: 1.15 }
  ];
  {
    const shelfGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.42, 0.56, 2.2, 8), pos: [0, 1.0, 0], color: '#efe3ff' },
      { geo: new THREE.CylinderGeometry(2.15, 1.85, 0.55, 14), pos: [0, 2.25, 0], color: '#ff70a6' },
      { geo: new THREE.CylinderGeometry(1.9, 1.7, 0.22, 14), pos: [0, 1.98, 0], color: '#80ffdb' }
    ]);
    const shelfInst = new THREE.InstancedMesh(shelfGeo, mats.matVCol, shelfShrooms.length);
    shelfInst.castShadow = false;
    shelfInst.receiveShadow = true;
    setInstFromList(shelfInst, shelfShrooms, (d, sh) => {
      const gy = app.terrainY(sh.x, sh.z);
      d.position.set(sh.x, gy, sh.z); d.rotation.set(0, 0, 0); d.scale.setScalar(sh.s);
      const topY = gy + 2.55 * sh.s;
      regStatic({ kind: 'circle', x: sh.x, z: sh.z, r: 0.52 * sh.s, baseY: gy - 0.5, topY: gy + 1.95 * sh.s, jumpable: false, camBlock: true, tag: 'shelf_shroom_stem' });
      regStatic({ kind: 'circle', x: sh.x, z: sh.z, r: 2.15 * sh.s, baseY: topY - 0.45, topY, jumpable: true, bounceVy: 15.5, camBlock: false, tag: 'shelf_shroom_cap' });
    });
    canyonGroup.add(shelfInst);
    skipMeshes.push(shelfInst);
    mountInstancedWorldProp(canyonGroup, 'prop_mushroom', shelfShrooms.map(sh => ({
      x: sh.x, y: app.terrainY(sh.x, sh.z), z: sh.z, s: sh.s * 0.92, yaw: (sh.x * 0.7) % TAU
    })), {
      emissive: '#ff9ebb', emissiveIntensity: 0.10, fallbackMeshes: [shelfInst], skipBucket: skipMeshes, skipReflection: true
    });
  }

  // Canyon Sandstone Cliff Pillars (SW/SE rim)
  const cliffSpots = [
    [-210, 725, 1.8], [-225, 835, 2.0], [-165, 925, 2.1], [-85, 945, 2.2],
    [75, 945, 2.2], [165, 925, 2.0], [215, 835, 1.9], [220, 725, 1.7]
  ];
  {
    const cliffGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(4.2, 5.6, 10.5, 7), pos: [0, 5.2, 0], color: '#d89b78' },
      { geo: new THREE.CylinderGeometry(4.4, 4.3, 1.2, 7), pos: [0, 10.5, 0], color: '#6b9e78' }
    ]);
    const cliffInst = new THREE.InstancedMesh(cliffGeo, mats.matVCol, cliffSpots.length);
    cliffInst.castShadow = cliffInst.receiveShadow = true;
    setInstFromList(cliffInst, cliffSpots, (d, [cx, cz, s], i) => {
      const cy = app.terrainY(cx, cz) - 2.0;
      d.position.set(cx, cy, cz); d.rotation.set(0, i * 0.9, 0); d.scale.set(s, s * 1.1, s);
      regStatic({ kind: 'circle', x: cx, z: cz, r: 4.8 * s, baseY: cy, topY: cy + 11.2 * s, jumpable: false, camBlock: true, tag: 'canyon_cliff' });
    });
    canyonGroup.add(cliffInst);
    skipMeshes.push(cliffInst);
  }

  // Misty Mushroom Canyon Colossal 22m Animated Waterfall Ribbon + Splash Foam
  const canyonWfCv = document.createElement('canvas'); canyonWfCv.width = canyonWfCv.height = 2;
  const canyonWfCx = canyonWfCv.getContext('2d'); canyonWfCx.fillStyle = '#52d2df'; canyonWfCx.fillRect(0, 0, 2, 2);
  const canyonWfPh = new THREE.CanvasTexture(canyonWfCv);
  canyonWfPh.colorSpace = THREE.SRGBColorSpace;
  canyonWfPh.wrapS = canyonWfPh.wrapT = THREE.RepeatWrapping;
  const waterfallUniforms = { uTime: { value: 0 }, uWfTex: { value: canyonWfPh } };
  const canyonWfImg = new Image();
  canyonWfImg.onload = () => {
    const loaded = new THREE.Texture(canyonWfImg);
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
    loaded.needsUpdate = true;
    waterfallUniforms.uWfTex.value = loaded;
    canyonWfPh.dispose();
  };
  canyonWfImg.src = './assets/capy/textures/waterfall_foam.jpg';
  {
    const cwf = WORLD_LAYOUT.CANYON_WATERFALL;
    const wfH = cwf.topY - cwf.botY;
    const wfGeo = new THREE.PlaneGeometry(cwf.w, wfH, 8, 14);
    const pos = wfGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (wfH * 0.5 - y) / wfH;
      pos.setZ(i, Math.sin(t * Math.PI * 0.52) * 7.2);
    }
    wfGeo.computeVertexNormals();
    const wfMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: waterfallUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uWfTex;
        varying vec2 vUv;
        void main() {
          vec2 uvA = vec2(vUv.x * 1.4, vUv.y * 1.8 + uTime * 0.72);
          vec2 uvB = vec2(vUv.x * 2.1 + 0.41, vUv.y * 2.6 + uTime * 1.08);
          vec3 painted = mix(texture2D(uWfTex, uvA).rgb, texture2D(uWfTex, uvB).rgb, 0.35);
          float foam = smoothstep(0.62, 0.94, dot(painted, vec3(0.30, 0.50, 0.20)));
          vec3 waterCol = mix(painted, vec3(0.95, 0.995, 1.0), smoothstep(0.22, 0.0, vUv.y) * 0.62);
          float edgeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float edgeY = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          gl_FragColor = vec4(waterCol, (0.76 + 0.22 * foam) * edgeX * edgeY);
        }
      `
    });
    const wfMesh = new THREE.Mesh(wfGeo, wfMat);
    wfMesh.position.set(cwf.x, cwf.botY + wfH * 0.5, cwf.z);
    wfMesh.rotation.y = cwf.yaw;
    canyonGroup.add(wfMesh);
    skipMeshes.push(wfMesh);

    const splashMesh = new THREE.Mesh(
      new THREE.RingGeometry(6.5, 16.5, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#dffbff', transparent: true, opacity: 0.48, depthWrite: false })
    );
    splashMesh.position.set(cwf.x, WATER_Y + 0.10, cwf.z - 8.5);
    canyonGroup.add(splashMesh);
    skipMeshes.push(splashMesh);
  }

  // Dense Giant Bioluminescent Canyon Mushrooms, Mossy Boulders, Hydrangeas & Amphitheater Lanterns
  {
    const canyonShrooms = [];
    for (let i = 0; i < 640 && canyonShrooms.length < 62; i++) {
      const mx = -215 + rng() * 430;
      const mz = 605 + rng() * 340;
      const my = app.terrainY(mx, mz);
      if (my < WATER_Y + 0.55) continue;
      if (!keepClearOfLandmarks(mx, mz, extraClear)) continue;
      if (shelfShrooms.some(sh => dist2(sh.x, sh.z, mx, mz) < 9.5)) continue;
      if (cliffSpots.some(([cx, cz]) => dist2(cx, cz, mx, mz) < 12.5)) continue;
      if (canyonShrooms.some(sh => dist2(sh.x, sh.z, mx, mz) < 10.5)) continue;
      const s = 1.25 + rng() * 1.05;
      canyonShrooms.push({ x: mx, y: my, z: mz, s, yaw: rng() * TAU });
      regStatic({
        kind: 'circle', x: mx, z: mz, r: 0.48 * s,
        baseY: my - 0.4, topY: my + 2.55 * s,
        jumpable: false, camBlock: true, tag: 'canyon_shroom'
      });
      regStatic({
        kind: 'circle', x: mx, z: mz, r: 0.92 * s,
        baseY: my + 2.35 * s, topY: my + 2.95 * s,
        jumpable: true, camBlock: false, tag: 'canyon_shroom_cap'
      });
    }
    mountInstancedWorldProp(canyonGroup, 'prop_mushroom', canyonShrooms, {
      emissive: '#ff9ebb', emissiveIntensity: 0.16, yOffset: -0.14,
      skipBucket: skipMeshes, skipReflection: true
    });

    const canyonBoulders = [];
    for (let i = 0; i < 360 && canyonBoulders.length < 38; i++) {
      const bx = -205 + rng() * 410;
      const bz = 610 + rng() * 320;
      const by = app.terrainY(bx, bz);
      if (by < WATER_Y + 0.45) continue;
      if (!keepClearOfLandmarks(bx, bz, extraClear)) continue;
      if (shelfShrooms.some(sh => dist2(sh.x, sh.z, bx, bz) < 7.5)) continue;
      if (canyonShrooms.some(sh => dist2(sh.x, sh.z, bx, bz) < 6.0)) continue;
      if (canyonBoulders.some(b => dist2(b.x, b.z, bx, bz) < 8.5)) continue;
      const s = 1.1 + rng() * 0.9;
      canyonBoulders.push({ x: bx, y: by, z: bz, s, yaw: rng() * TAU });
      regStatic({
        kind: 'circle', x: bx, z: bz, r: 1.15 * s,
        baseY: by - 0.4, topY: by + 1.2 * s,
        jumpable: true, camBlock: true, tag: 'moss_boulder'
      });
    }
    mountBoulderPair(canyonGroup, canyonBoulders);

    const canyonLanterns = [];
    const addCanyonLantern = (lx, lz, yaw = 0, s = 1.04) => {
      const ly = app.terrainY(lx, lz);
      if (ly < WATER_Y + 0.45 || samplePathMask(lx, lz) > 0.25) return;
      if (canyonLanterns.some(l => dist2(l.x, l.z, lx, lz) < 6.5)) return;
      canyonLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    for (const mc of canyonCottages) {
      const fx = -Math.sin(mc.yaw), fz = -Math.cos(mc.yaw);
      const rx = fz, rz = -fx;
      addCanyonLantern(mc.x + fx * 6.2 + rx * 3.8, mc.z + fz * 6.2 + rz * 3.8, mc.yaw, 1.05);
      addCanyonLantern(mc.x + fx * 6.2 - rx * 3.8, mc.z + fz * 6.2 - rz * 3.8, mc.yaw, 1.05);
    }
    for (const [lx, lz] of [
      [-24, 608], [0, 608], [-44, 636], [-24, 654], [28, 646], [48, 664],
      [-48, 712], [-22, 714], [-68, 738], [58, 718], [76, 742],
      [-74, 804], [88, 810], [104, 858], [126, 862], [-132, 824], [-104, 852], [0, 682]
    ]) addCanyonLantern(lx, lz, Math.atan2(-lx, 840 - lz), 1.04);
    mountLanterns(canyonGroup, canyonLanterns);

    const canyonBushes = [];
    for (const mc of canyonCottages) {
      for (const aOff of [1.1, 2.4, 3.8, 5.1]) {
        const bx = mc.x + Math.cos(mc.yaw + aOff) * 6.2;
        const bz = mc.z + Math.sin(mc.yaw + aOff) * 6.2;
        const by = app.terrainY(bx, bz);
        if (by > WATER_Y + 0.5 && samplePathMask(bx, bz) <= 0.22) {
          canyonBushes.push({ x: bx, y: by, z: bz, s: 1.05 + rng() * 0.4, yaw: rng() * TAU });
        }
      }
    }
    for (const [bx, bz, bs] of [
      [-46, 652, 1.2], [-22, 640, 1.15], [30, 666, 1.2], [48, 646, 1.15],
      [-54, 728, 1.2], [52, 734, 1.2], [-80, 690, 1.25], [80, 694, 1.2]
    ]) {
      const by = app.terrainY(bx, bz);
      if (by > WATER_Y + 0.5 && samplePathMask(bx, bz) <= 0.22) {
        canyonBushes.push({ x: bx, y: by, z: bz, s: bs, yaw: rng() * TAU });
      }
    }
    mountBushes(canyonGroup, canyonBushes);
  }

  // ==========================================================================
  // QUADRANT SE: STARLIGHT CARNIVAL PIER, LIGHTHOUSE & CANYON WATERFALL
  // ==========================================================================
  const seGroup = new THREE.Group();
  seGroup.name = 'zone_quadrant_SE';
  scene.add(seGroup);

  // Walk-on Hand-Painted Weathered Cedar Plank Boardwalk Pier Decks + Pilings + Rope Rail Posts!
  {
    const bwLoader = new THREE.TextureLoader();
    const bwDiff = bwLoader.load('./assets/capy/textures/wood_planks_diff.jpg');
    bwDiff.colorSpace = THREE.SRGBColorSpace;
    bwDiff.wrapS = bwDiff.wrapT = THREE.RepeatWrapping;
    bwDiff.anisotropy = 4;
    const bwNor = bwLoader.load('./assets/capy/textures/wood_planks_nor.jpg');
    bwNor.colorSpace = THREE.NoColorSpace;
    bwNor.wrapS = bwNor.wrapT = THREE.RepeatWrapping;
    const makeBoardwalkDeckMat = (rx, rz) => {
      const dT = bwDiff.clone(); dT.needsUpdate = true; dT.repeat.set(rx, rz);
      const nT = bwNor.clone(); nT.needsUpdate = true; nT.repeat.set(rx, rz);
      return new THREE.MeshStandardMaterial({
        map: dT, normalMap: nT, normalScale: new THREE.Vector2(0.65, 0.65),
        color: '#f2dcc2', roughness: 0.80, metalness: 0.02
      });
    };

    const pierParts = [];
    const pilingGeo = new THREE.CylinderGeometry(0.28, 0.34, 3.6, 7);
    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.1, 6);
    const bulbGeo = new THREE.SphereGeometry(0.18, 6, 5);

    // Textured Carnival Plaza Boardwalk Deck
    const pw = CARNIVAL_PLAZA.maxX - CARNIVAL_PLAZA.minX;
    const pd = CARNIVAL_PLAZA.maxZ - CARNIVAL_PLAZA.minZ;
    const plazaDeck = new THREE.Mesh(
      new THREE.BoxGeometry(pw, 0.30, pd),
      makeBoardwalkDeckMat(pw * 0.22, pd * 0.22)
    );
    plazaDeck.position.set(
      (CARNIVAL_PLAZA.minX + CARNIVAL_PLAZA.maxX) * 0.5,
      CARNIVAL_PLAZA.topY - 0.15,
      (CARNIVAL_PLAZA.minZ + CARNIVAL_PLAZA.maxZ) * 0.5
    );
    plazaDeck.receiveShadow = true;
    seGroup.add(plazaDeck);

    for (const seg of PIER_SEGMENTS) {
      const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const mx = (seg.x1 + seg.x2) * 0.5, mz = (seg.z1 + seg.z2) * 0.5;
      const segDeck = new THREE.Mesh(
        new THREE.BoxGeometry(seg.halfW * 2, 0.30, len),
        makeBoardwalkDeckMat(seg.halfW * 0.44, len * 0.22)
      );
      segDeck.position.set(mx, seg.topY - 0.15, mz);
      segDeck.rotation.y = yaw;
      segDeck.receiveShadow = true;
      seGroup.add(segDeck);

      const ux = dx / len, uz = dz / len;
      const px = -uz, pz = ux;
      const steps = Math.max(2, Math.floor(len / 10));
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const bx = seg.x1 + dx * f, bz = seg.z1 + dz * f;
        for (const side of [-1, 1]) {
          const rx = bx + px * (seg.halfW - 0.35) * side;
          const rz = bz + pz * (seg.halfW - 0.35) * side;
          pierParts.push({ geo: pilingGeo, pos: [rx, -0.95, rz], color: '#7a4f38' });
          pierParts.push({ geo: postGeo, pos: [rx, seg.topY + 0.52, rz], color: '#c89262' });
          if (s % 2 === 0) pierParts.push({ geo: bulbGeo, pos: [rx, seg.topY + 1.15, rz], color: '#ffd166' });
        }
      }
    }
    const pierMesh = new THREE.Mesh(mergeParts(pierParts), mats.matVCol);
    pierMesh.castShadow = pierMesh.receiveShadow = true;
    seGroup.add(pierMesh);
  }

  // Colorful Carnival Pier Stalls (4 instanced booths around Carnival Plaza perimeter)
  {
    const stallGeo = mergeParts([
      { geo: new THREE.BoxGeometry(4.4, 1.3, 2.6), pos: [0, 0.65, 0], color: '#fff3e6' },
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 3.2, 6), pos: [-1.9, 1.6, 1.0], color: '#ffd166' },
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 3.2, 6), pos: [1.9, 1.6, 1.0], color: '#ffd166' },
      { geo: new THREE.BoxGeometry(4.8, 0.85, 3.1), pos: [0, 3.3, 0], color: '#ff70a6' }
    ]);
    const stallSpots = [
      [748, 404, Math.PI], [804, 346, -Math.PI * 0.5], [744, 346, 0], [806, 386, -Math.PI * 0.5]
    ];
    const stallInst = new THREE.InstancedMesh(stallGeo, mats.matVCol, stallSpots.length);
    stallInst.castShadow = false;
    stallInst.receiveShadow = true;
    setInstFromList(stallInst, stallSpots, (d, [sx, sz, yaw]) => {
      d.position.set(sx, 0.85, sz); d.rotation.set(0, yaw, 0); d.scale.setScalar(1);
      regStatic({ kind: 'obb', x: sx, z: sz, hx: 2.3, hz: 1.2, yaw, baseY: 0.55, topY: 0.85 + 3.6, jumpable: false, camBlock: true, tag: 'tea_stall' });
    });
    seGroup.add(stallInst);
    skipMeshes.push(stallInst);
    mountInstancedWorldProp(seGroup, 'prop_tea_stall', stallSpots.map(([sx, sz, yaw]) => ({
      x: sx, y: 0.85, z: sz, yaw, s: 1.15
    })), { fallbackMeshes: [stallInst], skipBucket: skipMeshes, skipReflection: true });
  }

  // Cycles-Baked Coastal Painted-Stone Harbor Lighthouse + Rotating Beam on Lighthouse Isle!
  let lighthouseBeam = null;
  {
    const lhX = WORLD_LAYOUT.LIGHTHOUSE.x, lhZ = WORLD_LAYOUT.LIGHTHOUSE.z, lhY = app.terrainY(lhX, lhZ);
    const lhParts = [
      { geo: new THREE.CylinderGeometry(2.6, 3.2, 2.4, 12), pos: [0, 1.2, 0], color: '#f3d8c7' },
      { geo: new THREE.CylinderGeometry(2.2, 2.55, 3.2, 12), pos: [0, 4.0, 0], color: '#ff70a6' },
      { geo: new THREE.CylinderGeometry(1.9, 2.2, 3.2, 12), pos: [0, 7.2, 0], color: '#fff8f2' },
      { geo: new THREE.CylinderGeometry(1.6, 1.9, 3.2, 12), pos: [0, 10.4, 0], color: '#ff70a6' },
      { geo: new THREE.CylinderGeometry(1.75, 1.75, 1.4, 12), pos: [0, 12.7, 0], color: '#ffd166' },
      { geo: new THREE.ConeGeometry(2.15, 2.4, 12), pos: [0, 14.6, 0], color: '#ff4d88' }
    ];
    const lhMesh = new THREE.Mesh(mergeParts(lhParts), mats.matVCol);
    lhMesh.position.set(lhX, lhY, lhZ);
    lhMesh.castShadow = lhMesh.receiveShadow = true;
    seGroup.add(lhMesh);
    mountHeroLandmark(seGroup, 'landmark_lighthouse', [lhX, lhY, lhZ], {
      scale: 1.05, fallbackMeshes: [lhMesh]
    });
    regStatic({ kind: 'circle', x: lhX, z: lhZ, r: 3.6, baseY: lhY - 0.5, topY: lhY + 16.0, jumpable: false, camBlock: true, tag: 'lighthouse' });

    const beamGeo = new THREE.ConeGeometry(7.5, 58, 16, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 29);
    lighthouseBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffe89c', transparent: true, opacity: 0.22,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    lighthouseBeam.position.set(lhX, lhY + 15.6, lhZ);
    seGroup.add(lighthouseBeam);
    skipMeshes.push(lighthouseBeam);
  }

  // Coral Arches on SE Archipelago Sandbars
  {
    const coralSpots = [[695, 385, 0.3], [848, 255, 1.1], [920, 445, -0.5], [565, 255, 0.7]];
    const coralGeo = mergeParts([
      { geo: new THREE.TorusGeometry(3.4, 0.65, 7, 14, Math.PI), pos: [0, 0, 0], color: '#ff8fab' },
      { geo: new THREE.SphereGeometry(0.9, 8, 6), pos: [-3.4, 0.4, 0], color: '#72efdd' },
      { geo: new THREE.SphereGeometry(0.9, 8, 6), pos: [3.4, 0.4, 0], color: '#ffd166' }
    ]);
    const coralInst = new THREE.InstancedMesh(coralGeo, mats.matVCol, coralSpots.length);
    coralInst.castShadow = false;
    coralInst.receiveShadow = true;
    setInstFromList(coralInst, coralSpots, (d, [cx, cz, yaw]) => {
      const cy = Math.max(WATER_Y - 0.4, app.terrainY(cx, cz));
      d.position.set(cx, cy, cz); d.rotation.set(0, yaw, 0); d.scale.setScalar(1);
    });
    seGroup.add(coralInst);
    skipMeshes.push(coralInst);
  }

  // Festive Carnival Pier & Outer Sandy Islands: 2 Beach Cabanas, Full Pier & Plaza Lanterns, Picnic Mats & Hydrangea Planters!
  {
    const pierCabanas = [
      { x: 656, z: 308, yaw: Math.atan2(-(774 - 656), -(376 - 308)), s: 1.0 }, // Waystone Sandy Island Cabana facing Carnival Plaza & Pier
      { x: 898, z: 520, yaw: Math.atan2(-(808 - 898), -(410 - 520)), s: 1.0 }  // Outer Kraken Sandy Island Cabana facing Kraken Pier & Plaza
    ];
    for (const cb of pierCabanas) {
      const cy = app.terrainY(cb.x, cb.z);
      mountHeroLandmark(seGroup, 'landmark_beach_cabana', [cb.x, cy - 0.25, cb.z], {
        yaw: cb.yaw, scale: cb.s
      });
      regStatic({
        kind: 'obb', x: cb.x, z: cb.z, hx: 4.3, hz: 3.6, yaw: cb.yaw,
        baseY: cy - 0.5, topY: cy + 5.8, jumpable: false, camBlock: true, tag: 'beach_cabana'
      });
    }

    // Warm Glowing Stone Lanterns spaced along EVERY pier segment + framing CARNIVAL_PLAZA & islands
    const pierLanterns = [];
    const addPierLantern = (lx, ly, lz, yaw = 0, s = 0.82) => {
      if (pierLanterns.some(l => dist2(l.x, l.z, lx, lz) < 5.2)) return;
      pierLanterns.push({ x: lx, y: ly, z: lz, yaw, s });
    };
    for (const seg of PIER_SEGMENTS) {
      const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz) || 1;
      const px = -dz / len, pz = dx / len;
      const steps = Math.max(2, Math.floor(len / 28));
      for (let k = 1; k < steps; k++) {
        const f = k / steps;
        const bx = seg.x1 + dx * f, bz = seg.z1 + dz * f;
        const side = k % 2 === 0 ? 1 : -1;
        const edgeOff = Math.max(1.2, seg.halfW - 0.65);
        addPierLantern(bx + px * edgeOff * side, seg.topY, bz + pz * edgeOff * side, Math.atan2(-px * side, -pz * side), 0.78);
      }
    }
    const cp = CARNIVAL_PLAZA;
    for (const [lx, lz] of [
      [cp.minX + 3, cp.minZ + 3], [cp.maxX - 3, cp.minZ + 3], [cp.minX + 3, cp.maxZ - 3], [cp.maxX - 3, cp.maxZ - 3],
      [cp.minX + 3, 360], [cp.minX + 3, 386], [cp.maxX - 3, 360], [cp.maxX - 3, 398],
      [764, cp.minZ + 3], [790, cp.minZ + 3], [768, cp.maxZ - 3], [796, cp.maxZ - 3]
    ]) addPierLantern(lx, cp.topY, lz, Math.atan2(774 - lx, 376 - lz), 0.88);
    for (const [lx, lz] of [
      [636, 316], [654, 326], [882, 496], [904, 502], [936, 298], [954, 300]
    ]) {
      const ly = app.terrainY(lx, lz);
      if (ly > WATER_Y + 0.3) addPierLantern(lx, ly, lz, rng() * TAU, 0.95);
    }
    mountLanterns(seGroup, pierLanterns);

    // 4 Festive Picnic Blanket Mats on the Sandy Islands & Plaza Sunset Corner
    const pierPicnics = [
      { x: 636, z: 332, y: app.terrainY(636, 332), yaw: 0.3, s: 1.05 },
      { x: 878, z: 520, y: app.terrainY(878, 520), yaw: -0.5, s: 1.05 },
      { x: 954, z: 314, y: app.terrainY(954, 314), yaw: 0.9, s: 1.0 },
      { x: 740, z: 384, y: cp.topY,                yaw: 0.0, s: 1.05 }
    ];
    mountPicnics(seGroup, pierPicnics);

    // Colorful Hydrangea Planters framing Carnival Plaza Corners, Stalls & Sandy Islands
    const pierBushes = [];
    for (const [bx, bz, onDeck, bs] of [
      [cp.minX + 5, cp.minZ + 7, true, 1.1], [cp.minX + 8, cp.minZ + 4, true, 1.05],
      [cp.maxX - 5, cp.minZ + 7, true, 1.1], [cp.maxX - 8, cp.minZ + 4, true, 1.05],
      [cp.minX + 5, cp.maxZ - 7, true, 1.1], [cp.minX + 8, cp.maxZ - 4, true, 1.05],
      [cp.maxX - 5, cp.maxZ - 7, true, 1.1], [cp.maxX - 8, cp.maxZ - 4, true, 1.05],
      [755, 405, true, 1.0], [740, 404, true, 1.0], [738, 346, true, 1.0], [808, 355, true, 1.0],
      [808, 377, true, 1.0], [762, 338, true, 1.05], [782, 414, true, 1.05], [736, 372, true, 1.0],
      [646, 304, false, 1.15], [666, 318, false, 1.15], [662, 338, false, 1.1], [630, 326, false, 1.1],
      [874, 502, false, 1.15], [886, 522, false, 1.15], [906, 512, false, 1.15], [902, 492, false, 1.1],
      [938, 294, false, 1.1], [956, 306, false, 1.1]
    ]) {
      const by = onDeck ? cp.topY : app.terrainY(bx, bz);
      if (by > WATER_Y + 0.25) pierBushes.push({ x: bx, y: by, z: bz, s: bs, yaw: rng() * TAU });
    }
    mountBushes(seGroup, pierBushes);
  }

  // ==========================================================================
  // 11 3D WAYSTONE SHRINES (3 BATCHED INSTANCED MESHES = 3 DRAW CALLS TOTAL)
  // ==========================================================================
  const waystoneBaseGeo = mergeParts([
    // Two-tier carved octagonal shrine plinth + mossy stone trim
    { geo: new THREE.CylinderGeometry(1.58, 1.82, 0.34, 8), pos: [0, 0.17, 0], color: '#b8aec9' },
    { geo: new THREE.CylinderGeometry(1.18, 1.38, 0.28, 8), pos: [0, 0.48, 0], color: '#dcd4eb' },
    // Chamfered 8-sided obelisk shaft + golden rune collars + flared capital crown
    { geo: new THREE.CylinderGeometry(0.46, 0.72, 2.25, 8), pos: [0, 1.72, 0], color: '#efe8f8' },
    { geo: new THREE.TorusGeometry(0.68, 0.075, 6, 8).rotateX(Math.PI / 2), pos: [0, 0.76, 0], color: '#ffd166' },
    { geo: new THREE.TorusGeometry(0.50, 0.065, 6, 8).rotateX(Math.PI / 2), pos: [0, 2.68, 0], color: '#ffd166' },
    { geo: new THREE.CylinderGeometry(0.68, 0.46, 0.30, 8), pos: [0, 2.92, 0], color: '#cfc4e3' },
    // 4 Carved stone buttress fins around base
    ...[0, 1, 2, 3].map(k => {
      const a = (k / 4) * TAU;
      return { geo: new THREE.BoxGeometry(0.24, 1.15, 0.42), pos: [Math.sin(a) * 0.78, 1.05, Math.cos(a) * 0.78], rot: [0, a, 0], color: '#c4b8db' };
    }),
    // Twin golden crescent cradle arms framing the floating crystal
    { geo: new THREE.TorusGeometry(0.86, 0.055, 6, 18, Math.PI * 1.15), pos: [0, 3.45, 0], rot: [0, 0, -Math.PI * 0.575], color: '#ffd166' }
  ]);
  const waystoneBaseInst = new THREE.InstancedMesh(waystoneBaseGeo, mats.matVCol, BIOME_DEFS.length);
  waystoneBaseInst.castShadow = waystoneBaseInst.receiveShadow = true;

  const waystoneCrystalGeo = new THREE.OctahedronGeometry(0.64, 0);
  waystoneCrystalGeo.scale(0.82, 1.42, 0.82);
  const waystoneCrystalMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.24, roughness: 0.32, metalness: 0.10, clearcoat: 0.25, clearcoatRoughness: 0.28, envMapIntensity: 0.60
  });
  waystoneCrystalMat.customProgramCacheKey = () => 'waystone_crystal_inst_v1';
  waystoneCrystalMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       #ifdef USE_INSTANCING_COLOR
         totalEmissiveRadiance *= vColor.rgb;
       #endif`
    );
  };
  const waystoneCrystalInst = new THREE.InstancedMesh(waystoneCrystalGeo, waystoneCrystalMat, BIOME_DEFS.length);
  waystoneCrystalInst.frustumCulled = false;

  const waystoneAuraInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(1.45, 0.08, 6, 24).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.72, depthWrite: false }),
    BIOME_DEFS.length
  );
  waystoneAuraInst.frustumCulled = false;
  skipMeshes.push(waystoneAuraInst);

  const waystoneMeta = BIOME_DEFS.map((b, i) => {
    const [wx, wz] = b.waystone;
    const wy = app.surfaceY(wx, wz);
    regStatic({ kind: 'circle', x: wx, z: wz, r: 1.15, baseY: wy - 0.3, topY: wy + 3.4, jumpable: true, camBlock: false, tag: 'waystone' });
    return { wx, wy, wz, idx: i };
  });
  setInstFromList(waystoneBaseInst, waystoneMeta, (d, m) => {
    d.position.set(m.wx, m.wy, m.wz); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
  });
  scene.add(waystoneBaseInst, waystoneCrystalInst, waystoneAuraInst);
  skipMeshes.push(waystoneBaseInst, waystoneCrystalInst);
  mountInstancedWorldProp(scene, 'prop_waystone', waystoneMeta.map(m => ({
    x: m.wx, y: m.wy, z: m.wz, s: 0.85, yaw: 0
  })), {
    emissive: '#72efdd', emissiveIntensity: 0.12, fallbackMeshes: [waystoneBaseInst],
    skipBucket: skipMeshes, skipReflection: true
  });

  // ==========================================================================
  // 6 BIDIRECTIONAL RAINBOW SLIME LAUNCH HIGHWAYS (2 INSTANCED MESHES TOTAL)
  // ==========================================================================
  const launchNodes = [];
  const arcRingMats = [];
  const tmpDummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  for (const hp of HIGHWAY_PAIRS) {
    const hyHub = app.surfaceY(hp.hub[0], hp.hub[1]);
    const hyOut = app.surfaceY(hp.out[0], hp.out[1]);
    const dx = hp.out[0] - hp.hub[0], dz = hp.out[1] - hp.hub[1], dy = hyOut - hyHub;
    // Sample intermediate terrain along the flight corridor so EVERY guide ring & player arc clears
    // hills, cliffs, arches, and tall tree canopies by >= 8m with ZERO clipping!
    const baseArcH = 0.5 * 36 * hp.dur * hp.dur;
    let arcGrav = 36;
    for (let s = 1; s <= 11; s++) {
      const f = s / 12;
      const sx = lerp(hp.hub[0], hp.out[0], f);
      const sz = lerp(hp.hub[1], hp.out[1], f);
      const groundH = app.surfaceY(sx, sz) + 8.5;
      const baseY = hyHub + dy * f;
      const denom = 0.5 * hp.dur * hp.dur * f * (1 - f);
      if (denom > 0.05 && baseY + baseArcH * f * (1 - f) < groundH) {
        arcGrav = Math.max(arcGrav, (groundH - baseY) / denom);
      }
    }
    arcGrav = Math.min(arcGrav, 118);

    launchNodes.push({
      id: `${hp.id}_out`, x: hp.hub[0], y: hyHub, z: hp.hub[1],
      toX: hp.out[0], toY: hyOut, toZ: hp.out[1], dur: hp.dur, col: hp.col, arcGrav
    });
    launchNodes.push({
      id: `${hp.id}_in`, x: hp.out[0], y: hyOut, z: hp.out[1],
      toX: hp.hub[0], toY: hyHub, toZ: hp.hub[1], dur: hp.dur, col: hp.col, arcGrav
    });

    // 7 Guide rings arcing cleanly in open sky along the exact obstacle-free launch trajectory
    const arcCount = 7;
    const yaw = Math.atan2(dx, dz);
    for (let k = 1; k <= arcCount; k++) {
      const f = k / (arcCount + 1);
      const rx = lerp(hp.hub[0], hp.out[0], f);
      const rz = lerp(hp.hub[1], hp.out[1], f);
      const parabolaY = hyHub + dy * f + 0.5 * arcGrav * hp.dur * hp.dur * f * (1 - f);
      const ry = Math.max(parabolaY, app.surfaceY(rx, rz) + 6.8);
      tmpDummy.position.set(rx, ry, rz);
      tmpDummy.rotation.set(0, yaw, 0);
      tmpDummy.scale.setScalar(1.0);
      tmpDummy.updateMatrix();
      arcRingMats.push({ mat: tmpDummy.matrix.clone(), x: rx, y: ry, z: rz, yaw, col: hp.col });
    }
  }

  // Sculpted Multi-Tiered Layered Sakura Waterlily Launch Blossom (replaces flat prop_launch_pad bathmat!)
  const makeLotusPetal = (len, wid, thick) => {
    const g = new THREE.SphereGeometry(1, 14, 10);
    const pAttr = g.attributes.position;
    for (let vi = 0; vi < pAttr.count; vi++) {
      const px = pAttr.getX(vi), py = pAttr.getY(vi), pz = pAttr.getZ(vi);
      const u = (pz + 1) * 0.5;
      const taper = Math.sin(Math.pow(u, 0.58) * Math.PI);
      const cup = (px * px) * 0.22 * taper + u * u * 0.48;
      pAttr.setXYZ(vi, px * wid * taper, py * thick * (1 - u * 0.35) + cup, u * len);
    }
    g.computeVertexNormals();
    return g;
  };
  const lotusParts = [
    { geo: new THREE.CylinderGeometry(2.85, 2.95, 0.18, 24), pos: [0, 0.09, 0], color: '#4c9a5e' },
    { geo: new THREE.TorusGeometry(2.72, 0.11, 7, 24), pos: [0, 0.18, 0], rot: [Math.PI / 2, 0, 0], color: '#3b7d4c' }
  ];
  const outerLotusPetal = makeLotusPetal(2.38, 1.18, 0.24);
  const innerLotusPetal = makeLotusPetal(1.82, 0.92, 0.22);
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * TAU;
    lotusParts.push({
      geo: outerLotusPetal,
      pos: [Math.cos(a) * 0.62, 0.22, Math.sin(a) * 0.62],
      rot: [0.14, -a + Math.PI / 2, 0],
      color: p % 2 === 0 ? '#f7a4be' : '#f089ac'
    });
  }
  for (let p = 0; p < 8; p++) {
    const a = ((p + 0.5) / 8) * TAU;
    lotusParts.push({
      geo: innerLotusPetal,
      pos: [Math.cos(a) * 0.54, 0.36, Math.sin(a) * 0.54],
      rot: [-0.28, -a + Math.PI / 2, 0],
      color: '#ffc6d8'
    });
  }
  lotusParts.push({ geo: new THREE.SphereGeometry(1.26, 18, 12), pos: [0, 0.46, 0], scale: [1.0, 0.68, 1.0], color: '#ffd166' });
  const lotusBudGeo = new THREE.SphereGeometry(0.22, 8, 6);
  for (let b = 0; b < 9; b++) {
    const a = (b / 9) * TAU;
    const rad = b === 0 ? 0 : 0.72;
    lotusParts.push({ geo: lotusBudGeo, pos: [Math.cos(a) * rad, 1.12 - (b === 0 ? -0.06 : 0.10), Math.sin(a) * rad], color: '#fff3b0' });
  }
  const padGeo = mergeParts(lotusParts);
  const launchPadInst = new THREE.InstancedMesh(padGeo, mats.matVCol, launchNodes.length);
  launchPadInst.castShadow = true;
  launchPadInst.receiveShadow = true;
  setInstFromList(launchPadInst, launchNodes, (d, ln) => {
    d.position.set(ln.x, ln.y - 0.04, ln.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
    return '#ffffff';
  });

  const arcRingInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(2.3, 0.16, 6, 18),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.48, depthWrite: false }),
    arcRingMats.length
  );
  arcRingInst.frustumCulled = false;
  arcRingMats.forEach((ar, i) => {
    arcRingInst.setMatrixAt(i, ar.mat);
    tmpCol.set(ar.col);
    arcRingInst.setColorAt(i, tmpCol);
  });
  arcRingInst.instanceMatrix.needsUpdate = true;
  if (arcRingInst.instanceColor) arcRingInst.instanceColor.needsUpdate = true;
  scene.add(launchPadInst, arcRingInst);
  skipMeshes.push(launchPadInst, arcRingInst);
  // Upgrade all 20 Launch Highway Pads & 70 Aerial Guide Rings to sculpted Nano Banana 3 Blender GLBs!
  mountInstancedWorldProp(scene, 'prop_bounce_flower', launchNodes.map(ln => ({
    x: ln.x, y: ln.y - 0.04, z: ln.z, s: 1.06, yaw: Math.atan2(ln.toX - ln.x, ln.toZ - ln.z)
  })), {
    fallbackMeshes: [launchPadInst], skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_magic_ring', arcRingMats.map(ar => ({
    x: ar.x, y: ar.y, z: ar.z, s: 0.96, yaw: ar.yaw, tint: ar.col
  })), {
    castShadow: false, receiveShadow: false, fallbackMeshes: [arcRingInst], skipBucket: skipMeshes, skipReflection: true
  });

  // ==========================================================================
  // STATE & PER-FRAME UPDATE
  // ==========================================================================
  const ZONE_VIS_DIST = 520;
  function aabbDistXZ(px, pz, minX, maxX, minZ, maxZ) {
    const dx = px < minX ? minX - px : (px > maxX ? px - maxX : 0);
    const dz = pz < minZ ? minZ - pz : (pz > maxZ ? pz - maxZ : 0);
    return Math.hypot(dx, dz);
  }
  function syncZoneClusterVisibility(px, pz) {
    forestGroup.visible = aabbDistXZ(px, pz, -1140, -460, -560, 220) <= ZONE_VIS_DIST;
    grottoGroup.visible = aabbDistXZ(px, pz, -280, 240, -1000, -540) <= ZONE_VIS_DIST;
    neGroup.visible = aabbDistXZ(px, pz, 460, 1140, -1040, -340) <= ZONE_VIS_DIST;
    hillsGroup.visible = aabbDistXZ(px, pz, -1120, -450, 320, 980) <= ZONE_VIS_DIST;
    canyonGroup.visible = aabbDistXZ(px, pz, -260, 260, 560, 1020) <= ZONE_VIS_DIST;
    seGroup.visible = aabbDistXZ(px, pz, 440, 1080, 180, 620) <= ZONE_VIS_DIST;
  }
  syncZoneClusterVisibility(app.P?.x ?? 0, app.P?.z ?? 5);

  const launchState = {
    active: false,
    startX: 0, startY: 0, startZ: 0,
    landX: 0, landY: 0, landZ: 0,
    vx: 0, vy0: 0, vz: 0, arcGrav: 36,
    t: 0, dur: 0,
    cooldown: 0,
    destPadIdx: -1,
    lockedPadIdx: -1
  };
  const uDummy = new THREE.Object3D();
  const uCol = new THREE.Color();

  function computeLaunchLanding(ln, appRef) {
    const rawDx = ln.toX - ln.x;
    const rawDz = ln.toZ - ln.z;
    const rawLen = Math.hypot(rawDx, rawDz) || 1;
    const ux = rawDx / rawLen;
    const uz = rawDz / rawLen;
    const maxX = PLAY_LIMIT_X - 8;
    const maxZ = PLAY_LIMIT_Z - 8;

    const tryCandidate = (cx, cz) => {
      const lx = clamp(cx, -maxX, maxX);
      const lz = clamp(cz, -maxZ, maxZ);
      const ly = appRef.surfaceY(lx, lz);
      return ly >= WATER_Y ? { x: lx, y: ly, z: lz } : null;
    };

    let best = tryCandidate(ln.toX + ux * 6.5, ln.toZ + uz * 6.5);
    if (best) return best;

    const baseAng = Math.atan2(uz, ux);
    for (const dAng of [0.55, -0.55, 1.1, -1.1, 1.65, -1.65, 2.2, -2.2]) {
      best = tryCandidate(ln.toX + Math.cos(baseAng + dAng) * 6.5, ln.toZ + Math.sin(baseAng + dAng) * 6.5);
      if (best) return best;
    }

    let nearBiome = null, nearD = Infinity;
    for (const b of BIOME_DEFS) {
      const pt = b.waystone || b.center;
      const d = dist2(ln.toX, ln.toZ, pt[0], pt[1]);
      if (d < nearD) { nearD = d; nearBiome = b; }
    }
    if (nearBiome) {
      const tgt = nearBiome.waystone || nearBiome.center;
      const bx = tgt[0] - ln.toX, bz = tgt[1] - ln.toZ;
      const bLen = Math.hypot(bx, bz) || 1;
      best = tryCandidate(ln.toX + (bx / bLen) * 5.5, ln.toZ + (bz / bLen) * 5.5);
      if (best) return best;
    }

    const fx = clamp(ln.toX + ux * 5.5, -maxX, maxX);
    const fz = clamp(ln.toZ + uz * 5.5, -maxZ, maxZ);
    return { x: fx, y: appRef.surfaceY(fx, fz), z: fz };
  }

  function update(t, dt, appRef) {
    const { P, G } = appRef;
    const stepDt = clamp(dt || 0.016, 0.001, 0.05);
    syncZoneClusterVisibility(P.x, P.z);
    if (canyonGroup.visible) waterfallUniforms.uTime.value = t;

    // 1. Rotate 4 Cotton-Candy Windmills + Animate Updraft Rings + Lift Player
    if (hillsGroup.visible) {
      for (let i = 0; i < windmillRotors.length; i++) {
        const r = windmillRotors[i];
        r.mesh.rotation.z = t * 1.35 + r.phase;
      }
      for (let i = 0; i < updraftDefs.length; i++) {
        const ud = updraftDefs[i];
        for (let k = 0; k < 3; k++) {
          const idx = i * 3 + k;
          const phase = (t * 0.65 + k / 3) % 1;
          const sc = 0.75 + phase * 0.45;
          uDummy.position.set(ud.x, ud.y + 0.8 + phase * 11.5, ud.z);
          uDummy.rotation.set(Math.PI / 2, 0, t * 1.4 + k);
          uDummy.scale.setScalar(sc);
          uDummy.updateMatrix();
          updraftInst.setMatrixAt(idx, uDummy.matrix);
        }
        if (appRef.state === 'play' && dist2(P.x, P.z, ud.x, ud.z) < 5.2 && P.y >= ud.y - 0.6 && P.y <= ud.y + 14.5) {
          P.vy = Math.max(P.vy, 16.8);
          P.grounded = false;
        }
      }
      updraftInst.instanceMatrix.needsUpdate = true;
    }

    // 2. Rotate Lighthouse Beam
    if (seGroup.visible && lighthouseBeam) {
      lighthouseBeam.rotation.y = t * 0.85;
    }

    // 3. Sync 11 Waystone Shrines (dull indigo vs golden glow once discovered)
    for (let i = 0; i < waystoneMeta.length; i++) {
      const m = waystoneMeta[i];
      const unlocked = Boolean(G?.waystones?.[i]);
      const bob = unlocked ? Math.sin(t * 2.6 + i) * 0.22 : 0;
      uDummy.position.set(m.wx, m.wy + 3.55 + bob, m.wz);
      uDummy.rotation.set(0, unlocked ? t * 1.4 + i : 0.3, 0);
      uDummy.scale.setScalar(unlocked ? 1.05 : 0.85);
      uDummy.updateMatrix();
      waystoneCrystalInst.setMatrixAt(i, uDummy.matrix);
      uCol.set(unlocked ? '#ffd166' : '#53437a');
      waystoneCrystalInst.setColorAt(i, uCol);

      uDummy.position.set(m.wx, m.wy + 0.18, m.wz);
      uDummy.rotation.set(0, t * 1.1 + i, 0);
      uDummy.scale.setScalar(unlocked ? 1 + Math.sin(t * 3 + i) * 0.12 : 0);
      uDummy.updateMatrix();
      waystoneAuraInst.setMatrixAt(i, uDummy.matrix);
    }
    waystoneCrystalInst.instanceMatrix.needsUpdate = true;
    if (waystoneCrystalInst.instanceColor) waystoneCrystalInst.instanceColor.needsUpdate = true;
    waystoneAuraInst.instanceMatrix.needsUpdate = true;

    // 4. Rainbow Slime Launch Highways (6.5m dry overshoot + post-landing cooldown + destination pad lock)
    if (launchState.active) {
      launchState.t += stepDt;
      const u = clamp(launchState.t / launchState.dur, 0, 1);
      const tx = lerp(launchState.startX, launchState.landX, u);
      const tz = lerp(launchState.startZ, launchState.landZ, u);
      const arcY = lerp(launchState.startY, launchState.landY, u)
        + 0.5 * (launchState.arcGrav || 36) * launchState.dur * launchState.dur * u * (1 - u);
      const surfY = appRef.surfaceY(tx, tz);
      P.x = clamp(tx, -PLAY_LIMIT_X, PLAY_LIMIT_X);
      P.z = clamp(tz, -PLAY_LIMIT_Z, PLAY_LIMIT_Z);
      P.y = Math.max(arcY, surfY);
      P.vx = launchState.vx;
      P.vz = launchState.vz;
      P.vy = launchState.vy0 - (launchState.arcGrav || 36) * launchState.t;
      P.ang = Math.atan2(launchState.vz, launchState.vx);
      P.grounded = false;
      P.iFrames = Math.max(P.iFrames || 0, 0.25);

      if (launchState.t >= launchState.dur || (u > 0.84 && arcY <= surfY + 0.14)) {
        launchState.active = false;
        launchState.cooldown = 2.4;
        let lockIdx = launchState.destPadIdx;
        let bestPadD = Infinity;
        for (let k = 0; k < launchNodes.length; k++) {
          const d = dist2(P.x, P.z, launchNodes[k].x, launchNodes[k].z);
          if (d < bestPadD) { bestPadD = d; lockIdx = k; }
        }
        launchState.lockedPadIdx = bestPadD < 14 ? lockIdx : launchState.destPadIdx;
        P.y = Math.max(P.y, surfY);
        P.grounded = true;
        P.vy = 0;
        P.vx *= 0.25;
        P.vz *= 0.25;
        P.sx = 1.2;
        P.sy = 0.82;
        appRef.Juice?.landPuff?.(P.x, P.y, P.z);
      }
    } else {
      if (launchState.cooldown > 0) launchState.cooldown = Math.max(0, launchState.cooldown - stepDt);
      if (launchState.lockedPadIdx >= 0) {
        const lp = launchNodes[launchState.lockedPadIdx];
        if (!lp || (launchState.cooldown <= 0 && dist2(P.x, P.z, lp.x, lp.z) > 5.8)) {
          launchState.lockedPadIdx = -1;
        }
      }
      if (appRef.state === 'play' && launchState.cooldown <= 0 && !appRef.Dialog) {
        for (let i = 0; i < launchNodes.length; i++) {
          if (i === launchState.lockedPadIdx) continue;
          const ln = launchNodes[i];
          if (dist2(P.x, P.z, ln.x, ln.z) < 3.1 && Math.abs(P.y - ln.y) < 2.2) {
            const land = computeLaunchLanding(ln, appRef);
            const dx = land.x - P.x;
            const dz = land.z - P.z;
            const dy = land.y - P.y;
            let destIdx = i ^ 1;
            let bestDestD = Infinity;
            for (let k = 0; k < launchNodes.length; k++) {
              const d = dist2(ln.toX, ln.toZ, launchNodes[k].x, launchNodes[k].z);
              if (d < bestDestD) { bestDestD = d; destIdx = k; }
            }
            launchState.startX = P.x;
            launchState.startY = P.y;
            launchState.startZ = P.z;
            launchState.landX = land.x;
            launchState.landY = land.y;
            launchState.landZ = land.z;
            const gArc = ln.arcGrav || 36;
            launchState.arcGrav = gArc;
            launchState.vx = dx / ln.dur;
            launchState.vz = dz / ln.dur;
            launchState.vy0 = dy / ln.dur + 0.5 * gArc * ln.dur;
            launchState.dur = ln.dur;
            launchState.t = 0;
            launchState.destPadIdx = destIdx;
            launchState.active = true;
            P.vx = launchState.vx;
            P.vz = launchState.vz;
            P.vy = launchState.vy0;
            P.grounded = false;
            P.ang = Math.atan2(P.vz, P.vx);
            P.sx = 0.72;
            P.sy = 1.35;
            SFX.boing(1.3);
            Input.rumble(0.3, 0.55, 180);
            appRef.Juice?.boingPuff?.(ln.x, ln.y + 0.5, ln.z, ln.col);
            break;
          }
        }
      }
    }
  }

  const api = {
    update,
    reflectionSkipMeshes: skipMeshes,
    waystoneMeta,
    launchNodes,
    launchState
  };
  zoneState = { api };
  app.WorldZones = api;
  app.Collision?.syncCameraObstacles?.(0, 0, app, 85);
  return api;
}

export function updateWorldZones(t, dt, appRef) {
  zoneState?.api?.update?.(t, dt, appRef);
}
