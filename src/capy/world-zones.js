// ============================================================================
// OUTER 6 FRONTIER BIOMES, TERRAIN RELIEF, 11 WAYSTONES & LAUNCH HIGHWAYS
// ============================================================================
import * as THREE from 'three';
import {
  TAU, clamp, lerp, dist2, seeded,
  WORLD_W, WORLD_D, WATER_Y, BIOME_DEFS, CAVE_DEFS, GOLDEN_CHEST_SPOTS, ARCADE_SPOTS
} from './config.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { applyCelRimShader } from './capybara3d-v2.js';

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
  return -215 + Math.sin(z * 0.026) * 22;
}

export const ALPINE_POOLS = [
  { x: 275, z: -265, r: 10.5, rimH: 9.6, floorH: 7.9, waterY: 8.65 },
  { x: 330, z: -225, r: 9.5, rimH: 15.6, floorH: 13.9, waterY: 14.65 }
];

// Walk-on timber boardwalk pier segments & Carnival Plaza deck
export const PIER_SEGMENTS = [
  { x1: 150, z1: 72,  x2: 255, z2: 130, halfW: 3.9, topY: 0.85 }, // Mainland East -> Waystone Isle
  { x1: 255, z1: 130, x2: 294, z2: 145, halfW: 4.5, topY: 0.85 }, // Waystone Isle -> Carnival Plaza
  { x1: 340, z1: 175, x2: 372, z2: 207, halfW: 3.4, topY: 0.85 }, // Carnival Plaza -> Kraken Isle
  { x1: 346, z1: 138, x2: 408, z2: 118, halfW: 3.2, topY: 0.85 }, // Carnival Plaza -> Lighthouse Isle
  { x1: 334, z1: 120, x2: 345, z2: 81,  halfW: 3.0, topY: 0.85 }  // Carnival Plaza -> Chest Isle
];
export const CARNIVAL_PLAZA = { minX: 288, maxX: 349, minZ: 118, maxZ: 184, topY: 0.85 };

// Walkable Forest Hollow Log Bridge & Alpine Timber Sky-Bridge
export const FOREST_LOG_BRIDGE = { x: -233.5, z: -40, hx: 15.0, hz: 2.35, yaw: 0.34, topY: 1.75 };
export const ALPINE_SKY_BRIDGE = { x: 304, z: -246, hx: 20.0, hz: 2.4, yaw: 0.62, topY: 14.2 };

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
  if (x > 140 && z > 60 && z < 230) {
    for (let i = 0; i < PIER_SEGMENTS.length; i++) {
      if (pointInSegment(x, z, PIER_SEGMENTS[i])) {
        out = Math.max(out, PIER_SEGMENTS[i].topY);
      }
    }
  }
  if (x < -210 && x > -255 && z < -20 && z > -60 && pointInOBB(x, z, FOREST_LOG_BRIDGE)) {
    out = Math.max(out, FOREST_LOG_BRIDGE.topY);
  }
  if (x > 280 && x < 330 && z < -220 && z > -275 && pointInOBB(x, z, ALPINE_SKY_BRIDGE)) {
    out = Math.max(out, ALPINE_SKY_BRIDGE.topY);
  }
  return out;
}

export function outerPathMask(x, z, y) {
  if (y < WATER_Y + 0.1) return 0;
  // Inner roads & plaza
  const rHub = Math.hypot(x, z);
  if (rHub < 16.5) return 1;
  if (Math.abs(z - 3) < 3.6 && x > -78 && x < 68) return 1;
  if (Math.abs(x) < 3.6 && z > -96 && z < 72) return 1;

  // Outer frontier walkways / glade trails
  if (x < -150 && z < 110 && dist2(x, z, -267, -46) < 11) return 0.7;
  if (x < -150 && z > 135 && dist2(x, z, -255, 226) < 10) return 0.7;
  if (Math.abs(x) < 120 && z < -135 && dist2(x, z, -2, -225) < 12) return 0.85;
  if (x > 160 && z < -110 && dist2(x, z, 252, -210) < 10) return 0.75;
  if (Math.abs(x) < 130 && z > 135 && dist2(x, z, 45, 335) < 11) return 0.85;
  return 0;
}

export function outerGrassMask(x, z, y, biome) {
  if (y < WATER_Y + 0.35) return 0;
  if (Math.hypot(x, z) < 12.5) return 0;
  if (Math.hypot(x + 18, z + 8) < 5.3) return 0;
  if (outerPathMask(x, z, y) > 0.5) return 0;
  if (biome === 'cavern' || biome === 'grotto' || biome === 'lagoon' || biome === 'boardwalk') return 0;
  if (biome === 'peaks' && y > 10.5) return 0;
  if (biome === 'canyon' && y > 8.2) return 0;
  return 1;
}

// ============================================================================
// LAUNCH HIGHWAY DEFINITIONS (6 BIDIRECTIONAL HUB <-> OUTER FRONTIERS)
// ============================================================================
const HIGHWAY_PAIRS = [
  { id: 'forest',    hub: [-38, -20], out: [-242, -46], col: '#52b788', dur: 1.65 },
  { id: 'hills',     hub: [-36, 26],  out: [-235, 206], col: '#ff85a1', dur: 1.75 },
  { id: 'grotto',    hub: [22, -32],  out: [12, -206],  col: '#c77dff', dur: 1.55 },
  { id: 'peaks',     hub: [34, -24],  out: [234, -196], col: '#70d6ff', dur: 1.70 },
  { id: 'boardwalk', hub: [34, 24],   out: [244, 126],  col: '#ffd166', dur: 1.70 },
  { id: 'canyon',    hub: [24, 34],   out: [-6, 212],   col: '#72efdd', dur: 1.60 }
];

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
  if (Math.abs(x) < 168 && Math.abs(z) < 148) return false;
  for (const b of BIOME_DEFS) {
    if (b.waystone && dist2(x, z, b.waystone[0], b.waystone[1]) < 8.5) return false;
    if (b.questBoard && dist2(x, z, b.questBoard[0], b.questBoard[1]) < 8.5) return false;
  }
  for (const c of CAVE_DEFS) if (dist2(x, z, c.x, c.z) < 13) return false;
  for (const ch of GOLDEN_CHEST_SPOTS) if (dist2(x, z, ch.x, ch.z) < 7.5) return false;
  for (const mg of ARCADE_SPOTS.minigames) {
    if (dist2(x, z, mg.x, mg.z) < 8 || dist2(x, z, mg.targetX, mg.targetZ) < 8) return false;
  }
  for (const bp of ARCADE_SPOTS.puzzles.buried) if (dist2(x, z, bp.x, bp.z) < 6) return false;
  if (dist2(x, z, ARCADE_SPOTS.puzzles.choir.x, ARCADE_SPOTS.puzzles.choir.z) < 12) return false;
  if (dist2(x, z, ARCADE_SPOTS.puzzles.dewOrbs.x, ARCADE_SPOTS.puzzles.dewOrbs.z) < 12) return false;
  if (dist2(x, z, 10, -255) < 10) return false;
  for (const pt of extraPts) if (dist2(x, z, pt[0], pt[1]) < 9) return false;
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
    [-275, 200], [-345, 235], [-255, 295], [-320, 330],
    [275, -265], [330, -225], [415, 115], [-233.5, -40], [304, -246]
  ];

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

  const redwoodItems = [];
  const forestBoulders = [];
  for (let i = 0; i < 420 && redwoodItems.length < 44; i++) {
    const x = -450 + rng() * 275;
    const z = -220 + rng() * 320;
    const y = app.terrainY(x, z);
    if (y < WATER_Y + 0.6 || Math.abs(x - forestStreamX(z)) < 13) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (redwoodItems.some(t => dist2(t.x, t.z, x, z) < 11)) continue;
    const s = 0.9 + rng() * 0.65;
    redwoodItems.push({ x, y, z, s, yaw: rng() * TAU });
    regStatic({ kind: 'circle', x, z, r: 0.95 * s, baseY: y - 0.5, topY: y + 8.0 * s, jumpable: false, camBlock: true, tag: 'redwood_trunk' });
  }
  for (let i = 0; i < 180 && forestBoulders.length < 22; i++) {
    const x = -435 + rng() * 260;
    const z = -210 + rng() * 305;
    const y = app.terrainY(x, z);
    if (y < WATER_Y + 0.45) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (redwoodItems.some(t => dist2(t.x, t.z, x, z) < 5)) continue;
    const s = 1.0 + rng() * 0.8;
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

  // Starlight Geode Grotto Overhead Stone Ribs, Hanging Stalactites & Split Amethyst Geodes
  {
    const ribSpots = [
      [-55, -240, 0.3], [-48, -305, -0.35], [-15, -345, 0.1], [35, -330, -0.25], [60, -265, 0.55]
    ];
    const ribGeo = mergeParts([
      { geo: new THREE.TorusGeometry(24, 2.2, 6, 16, Math.PI), pos: [0, 0, 0], color: '#4a326e' },
      { geo: new THREE.ConeGeometry(1.2, 4.8, 6), pos: [-7, 20.5, 0], rot: [Math.PI, 0, 0], color: '#9d4edd' },
      { geo: new THREE.ConeGeometry(0.9, 3.8, 6), pos: [6, 21.0, 0.8], rot: [Math.PI, 0, 0], color: '#72efdd' },
      { geo: new THREE.ConeGeometry(1.1, 4.4, 6), pos: [0, 22.0, -0.5], rot: [Math.PI, 0, 0], color: '#c77dff' }
    ]);
    const ribInst = new THREE.InstancedMesh(ribGeo, mats.matVCol, ribSpots.length);
    ribInst.castShadow = ribInst.receiveShadow = true;
    setInstFromList(ribInst, ribSpots, (d, [rx, rz, yaw]) => {
      d.position.set(rx, app.terrainY(rx, rz) - 1.5, rz);
      d.rotation.set(0, yaw, 0);
      d.scale.setScalar(1);
    });
    grottoGroup.add(ribInst);
    skipMeshes.push(ribInst);

    const geodeSpots = [
      [-92, -235], [-85, -310], [-20, -350], [28, -320], [68, -230], [72, -290], [-42, -295], [15, -285]
    ];
    const geodeShellGeo = mergeParts([
      { geo: new THREE.SphereGeometry(2.1, 10, 8, 0, Math.PI), rot: [0, 0.2, 0], color: '#3b2c54' },
      { geo: new THREE.TorusGeometry(1.9, 0.28, 6, 14), color: '#6b4d91' }
    ]);
    const geodeCoreGeo = mergeParts([
      { geo: new THREE.ConeGeometry(0.5, 1.5, 5), pos: [0, 0.4, 0.4], rot: [0.3, 0, 0] },
      { geo: new THREE.ConeGeometry(0.42, 1.3, 5), pos: [-0.6, -0.1, 0.3], rot: [0.2, 0, 0.4] },
      { geo: new THREE.ConeGeometry(0.42, 1.3, 5), pos: [0.6, -0.1, 0.3], rot: [0.2, 0, -0.4] }
    ]);
    const gShellInst = new THREE.InstancedMesh(geodeShellGeo, mats.matVCol, geodeSpots.length);
    const gCoreInst = new THREE.InstancedMesh(geodeCoreGeo, mats.matCrystal, geodeSpots.length);
    gShellInst.castShadow = true;
    gCoreInst.castShadow = false;
    setInstFromList(gShellInst, geodeSpots, (d, [gx, gz], i) => {
      const gy = app.terrainY(gx, gz);
      const yaw = (i * 1.1) % TAU;
      d.position.set(gx, gy + 1.6, gz); d.rotation.set(0, yaw, 0); d.scale.setScalar(1.1);
      regStatic({ kind: 'circle', x: gx, z: gz, r: 2.1, baseY: gy - 0.5, topY: gy + 3.8, jumpable: false, camBlock: true, tag: 'geode' });
    });
    setInstFromList(gCoreInst, geodeSpots, (d, [gx, gz], i) => {
      const gy = app.terrainY(gx, gz);
      d.position.set(gx, gy + 1.6, gz); d.rotation.set(0, (i * 1.1) % TAU, 0); d.scale.setScalar(1.1);
    });
    grottoGroup.add(gShellInst, gCoreInst);
    skipMeshes.push(gShellInst, gCoreInst);
  }

  // ==========================================================================
  // QUADRANT NE: CLOUDBERRY ALPINE PEAKS
  // ==========================================================================
  const neGroup = new THREE.Group();
  neGroup.name = 'zone_quadrant_NE';
  scene.add(neGroup);

  const alpineTrees = [];
  for (let i = 0; i < 360 && alpineTrees.length < 44; i++) {
    const x = 185 + rng() * 255;
    const z = -390 + rng() * 245;
    const y = app.terrainY(x, z);
    if (y < 1.5 || ALPINE_POOLS.some(p => dist2(x, z, p.x, p.z) < p.r + 3.5)) continue;
    // Keep slalom chute clear
    const tC = clamp(((x - 225) * 125 + (z + 185) * -105) / 26650, 0, 1);
    if (Math.hypot(x - (225 + 125 * tC), z - (-185 - 105 * tC)) < 11) continue;
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (alpineTrees.some(t => dist2(t.x, t.z, x, z) < 9.5)) continue;
    const s = 0.85 + rng() * 0.55;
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
  }

  // Steaming Alpine Thermal Bath Tubs + Stone Rims + Timber Sky-Bridge
  {
    const tubGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(3.2, 3.5, 1.1, 12, 1, true), pos: [0, 0.55, 0], color: '#b57848' },
      { geo: new THREE.TorusGeometry(3.2, 0.24, 6, 16), pos: [0, 1.08, 0], rot: [Math.PI / 2, 0, 0], color: '#d89b68' },
      { geo: new THREE.CircleGeometry(3.0, 14), pos: [0, 0.85, 0], rot: [-Math.PI / 2, 0, 0], color: '#72efdd' }
    ]);
    const tubSpots = [[262, -220], [318, -280]];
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

  const windmillDefs = [
    { x: -275, z: 200, yaw: 0.4 },
    { x: -345, z: 235, yaw: 0.9 },
    { x: -255, z: 295, yaw: -0.3 },
    { x: -320, z: 330, yaw: 0.6 }
  ];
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
    regStatic({ kind: 'circle', x: wm.x, z: wm.z, r: 2.8, baseY: y - 0.5, topY: y + 11.0, jumpable: false, camBlock: true, tag: 'windmill_tower' });
  });
  hillsGroup.add(wmTowers);
  skipMeshes.push(wmTowers);

  const bladeParts = [{ geo: new THREE.CylinderGeometry(0.45, 0.45, 0.5, 10), rot: [Math.PI / 2, 0, 0], color: '#ffd166' }];
  const petalBladeGeo = new THREE.BoxGeometry(1.3, 4.8, 0.14);
  const bladeCols = ['#ff85a1', '#a0c4ff', '#ffd166', '#cdb4db'];
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * TAU;
    bladeParts.push({
      geo: petalBladeGeo,
      pos: [Math.sin(ba) * 2.9, Math.cos(ba) * 2.9, 0.15],
      rot: [0, 0, -ba],
      color: bladeCols[b]
    });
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
    { x: -242, z: 210, y: app.terrainY(-242, 210) },
    { x: -308, z: 220, y: app.terrainY(-308, 220) },
    { x: -288, z: 272, y: app.terrainY(-288, 272) },
    { x: -332, z: 305, y: app.terrainY(-332, 305) }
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

  // Pastel Hill Lollipop Trees (NW/SW of Hills)
  const hillTrees = [];
  for (let i = 0; i < 200 && hillTrees.length < 28; i++) {
    const x = -435 + rng() * 255;
    const z = 160 + rng() * 225;
    const y = app.terrainY(x, z);
    if (!keepClearOfLandmarks(x, z, extraClear)) continue;
    if (hillTrees.some(t => dist2(t.x, t.z, x, z) < 11)) continue;
    const s = 0.9 + rng() * 0.5;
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
  }

  // Multi-Story Climbable Glowing Shelf Mushrooms (Canyon tiers, jumpable: true, bounceVy: 15.5)
  const shelfShrooms = [
    { x: -38, z: 288, topOffset: 2.2, s: 1.0 },
    { x: -46, z: 298, topOffset: 2.6, s: 1.05 },
    { x: -53, z: 305, topOffset: 2.6, s: 1.1 },
    { x: -25, z: 315, topOffset: 2.4, s: 1.05 },
    { x: -12, z: 325, topOffset: 2.5, s: 1.1 },
    { x: 18,  z: 318, topOffset: 2.5, s: 1.05 },
    { x: 30,  z: 326, topOffset: 2.6, s: 1.1 },
    { x: 56,  z: 304, topOffset: 2.4, s: 1.0 }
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
  }

  // Canyon Sandstone Cliff Pillars (SW/SE rim)
  const cliffSpots = [
    [-88, 255, 1.2], [-96, 310, 1.4], [-72, 355, 1.5], [-38, 365, 1.6],
    [20, 368, 1.6], [68, 355, 1.4], [92, 315, 1.3], [96, 260, 1.1]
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

  // Misty Mushroom Canyon Animated Scrolling UV Waterfall Ribbon + Splash Foam
  const waterfallUniforms = { uTime: { value: 0 } };
  {
    const wfGeo = new THREE.PlaneGeometry(24, 16.5, 6, 10);
    const pos = wfGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (8.25 - y) / 16.5;
      pos.setZ(i, Math.sin(t * Math.PI * 0.5) * 4.5);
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
        varying vec2 vUv;
        void main() {
          float flow = fract(vUv.y * 2.5 + uTime * 1.35);
          float streakA = sin(vUv.x * 28.0 + sin(vUv.y * 12.0 + uTime * 3.0)) * 0.5 + 0.5;
          float streakB = sin(vUv.x * 46.0 - uTime * 2.0 + vUv.y * 18.0) * 0.5 + 0.5;
          float foam = smoothstep(0.62, 0.95, streakA * 0.6 + streakB * 0.4 + smoothstep(0.18, 0.0, vUv.y) * 0.55);
          vec3 waterCol = mix(vec3(0.30, 0.86, 0.92), vec3(0.92, 0.98, 1.0), foam);
          float edgeX = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          float alpha = (0.68 + 0.25 * foam) * edgeX;
          gl_FragColor = vec4(waterCol, alpha);
        }
      `
    });
    const wfMesh = new THREE.Mesh(wfGeo, wfMat);
    wfMesh.position.set(-10, 6.2, 344);
    wfMesh.rotation.y = Math.PI;
    canyonGroup.add(wfMesh);
    skipMeshes.push(wfMesh);

    const splashMesh = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 11.5, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#dffbff', transparent: true, opacity: 0.45, depthWrite: false })
    );
    splashMesh.position.set(-10, WATER_Y + 0.08, 337);
    canyonGroup.add(splashMesh);
    skipMeshes.push(splashMesh);
  }

  // ==========================================================================
  // QUADRANT SE: STARLIGHT CARNIVAL PIER, LIGHTHOUSE & CANYON WATERFALL
  // ==========================================================================
  const seGroup = new THREE.Group();
  seGroup.name = 'zone_quadrant_SE';
  scene.add(seGroup);

  // Merged Walk-on Timber Boardwalk Pier Decks + Pilings + Rope Rail Posts
  {
    const pierParts = [];
    const plankBox = new THREE.BoxGeometry(1, 0.28, 1);
    const pilingGeo = new THREE.CylinderGeometry(0.28, 0.34, 3.6, 7);
    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.1, 6);
    const bulbGeo = new THREE.SphereGeometry(0.18, 6, 5);

    // Carnival Plaza Deck
    const pw = CARNIVAL_PLAZA.maxX - CARNIVAL_PLAZA.minX;
    const pd = CARNIVAL_PLAZA.maxZ - CARNIVAL_PLAZA.minZ;
    pierParts.push({
      geo: plankBox,
      pos: [(CARNIVAL_PLAZA.minX + CARNIVAL_PLAZA.maxX) * 0.5, CARNIVAL_PLAZA.topY - 0.14, (CARNIVAL_PLAZA.minZ + CARNIVAL_PLAZA.maxZ) * 0.5],
      scale: [pw, 1, pd],
      color: '#d49a6a'
    });

    for (const seg of PIER_SEGMENTS) {
      const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const mx = (seg.x1 + seg.x2) * 0.5, mz = (seg.z1 + seg.z2) * 0.5;
      pierParts.push({
        geo: plankBox,
        pos: [mx, seg.topY - 0.14, mz],
        rot: [0, yaw, 0],
        scale: [seg.halfW * 2, 1, len],
        color: '#c98a5b'
      });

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
          pierParts.push({ geo: postGeo, pos: [rx, seg.topY + 0.52, rz], color: '#e5b789' });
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
      [304, 174, Math.PI], [340, 128, -Math.PI * 0.5], [298, 128, 0], [342, 160, -Math.PI * 0.5]
    ];
    const stallInst = new THREE.InstancedMesh(stallGeo, mats.matVCol, stallSpots.length);
    stallInst.castShadow = false;
    stallInst.receiveShadow = true;
    setInstFromList(stallInst, stallSpots, (d, [sx, sz, yaw]) => {
      d.position.set(sx, 0.85, sz); d.rotation.set(0, yaw, 0); d.scale.setScalar(1);
      regStatic({ kind: 'obb', x: sx, z: sz, hx: 2.3, hz: 1.4, yaw, baseY: 0.5, topY: 4.4, jumpable: false, camBlock: true, tag: 'pier_stall' });
    });
    seGroup.add(stallInst);
    skipMeshes.push(stallInst);
  }

  // Striped Lighthouse Tower + Rotating Beam on Lighthouse Isle (415, 115)
  let lighthouseBeam = null;
  {
    const lhX = 415, lhZ = 115, lhY = app.terrainY(lhX, lhZ);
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
    regStatic({ kind: 'circle', x: lhX, z: lhZ, r: 3.1, baseY: lhY - 0.5, topY: lhY + 15.0, jumpable: false, camBlock: true, tag: 'lighthouse' });

    const beamGeo = new THREE.ConeGeometry(6.5, 42, 16, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 21);
    lighthouseBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffe89c', transparent: true, opacity: 0.22,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    lighthouseBeam.position.set(lhX, lhY + 12.8, lhZ);
    seGroup.add(lighthouseBeam);
    skipMeshes.push(lighthouseBeam);
  }

  // Coral Arches on SE Archipelago Sandbars
  {
    const coralSpots = [[276, 162, 0.3], [362, 92, 1.1], [392, 185, -0.5], [220, 80, 0.7]];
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
    regStatic({ kind: 'circle', x: wx, z: wz, r: 0.78, baseY: wy - 0.3, topY: wy + 3.6, jumpable: false, camBlock: false, tag: `waystone_${b.id}` });
    return { wx, wy, wz, idx: i };
  });
  setInstFromList(waystoneBaseInst, waystoneMeta, (d, m) => {
    d.position.set(m.wx, m.wy, m.wz); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
  });
  scene.add(waystoneBaseInst, waystoneCrystalInst, waystoneAuraInst);
  skipMeshes.push(waystoneBaseInst, waystoneCrystalInst);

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
    launchNodes.push({
      id: `${hp.id}_out`, x: hp.hub[0], y: hyHub, z: hp.hub[1],
      toX: hp.out[0], toY: hyOut, toZ: hp.out[1], dur: hp.dur, col: hp.col
    });
    launchNodes.push({
      id: `${hp.id}_in`, x: hp.out[0], y: hyOut, z: hp.out[1],
      toX: hp.hub[0], toY: hyHub, toZ: hp.hub[1], dur: hp.dur, col: hp.col
    });

    // 7 Guide rings arcing along the launch trajectory
    const arcCount = 7;
    const dx = hp.out[0] - hp.hub[0], dz = hp.out[1] - hp.hub[1], dy = hyOut - hyHub;
    const yaw = Math.atan2(dx, dz);
    for (let k = 1; k <= arcCount; k++) {
      const f = k / (arcCount + 1);
      const rx = lerp(hp.hub[0], hp.out[0], f);
      const rz = lerp(hp.hub[1], hp.out[1], f);
      const ry = hyHub + dy * f + 0.5 * 36 * hp.dur * hp.dur * f * (1 - f);
      tmpDummy.position.set(rx, ry, rz);
      tmpDummy.rotation.set(0, yaw, 0);
      tmpDummy.scale.setScalar(1.0);
      tmpDummy.updateMatrix();
      arcRingMats.push({ mat: tmpDummy.matrix.clone(), col: hp.col });
    }
  }

  const padGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(2.5, 2.8, 0.35, 16), pos: [0, 0.17, 0], color: '#fff5f8' },
    { geo: new THREE.SphereGeometry(2.2, 16, 10, 0, TAU, 0, Math.PI * 0.45), pos: [0, 0.15, 0], scale: [1, 0.45, 1] },
    { geo: new THREE.TorusGeometry(2.55, 0.16, 8, 24), pos: [0, 0.38, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166' }
  ]);
  const launchPadInst = new THREE.InstancedMesh(padGeo, mats.matVCol, launchNodes.length);
  launchPadInst.castShadow = false;
  launchPadInst.receiveShadow = true;
  setInstFromList(launchPadInst, launchNodes, (d, ln) => {
    d.position.set(ln.x, ln.y, ln.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
    return ln.col;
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

  // ==========================================================================
  // STATE & PER-FRAME UPDATE
  // ==========================================================================
  const ZONE_VIS_DIST = 148;
  function aabbDistXZ(px, pz, minX, maxX, minZ, maxZ) {
    const dx = px < minX ? minX - px : (px > maxX ? px - maxX : 0);
    const dz = pz < minZ ? minZ - pz : (pz > maxZ ? pz - maxZ : 0);
    return Math.hypot(dx, dz);
  }
  function syncZoneClusterVisibility(px, pz) {
    forestGroup.visible = aabbDistXZ(px, pz, -455, -172, -225, 108) <= ZONE_VIS_DIST;
    grottoGroup.visible = aabbDistXZ(px, pz, -120, 96, -372, -215) <= ZONE_VIS_DIST;
    neGroup.visible = aabbDistXZ(px, pz, 180, 445, -395, -140) <= ZONE_VIS_DIST;
    hillsGroup.visible = aabbDistXZ(px, pz, -445, -172, 155, 390) <= ZONE_VIS_DIST;
    canyonGroup.visible = aabbDistXZ(px, pz, -108, 108, 250, 380) <= ZONE_VIS_DIST;
    seGroup.visible = aabbDistXZ(px, pz, 148, 448, 68, 235) <= ZONE_VIS_DIST;
  }
  syncZoneClusterVisibility(app.P?.x ?? 0, app.P?.z ?? 5);

  const launchState = { active: false, vx: 0, vz: 0, t: 0, dur: 0, cooldown: 0 };
  const uDummy = new THREE.Object3D();
  const uCol = new THREE.Color();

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

    // 4. Rainbow Slime Launch Highways
    if (launchState.cooldown > 0) launchState.cooldown -= stepDt;
    if (launchState.active) {
      launchState.t += stepDt;
      P.vx = launchState.vx;
      P.vz = launchState.vz;
      P.iFrames = Math.max(P.iFrames || 0, 0.25);
      if (launchState.t >= launchState.dur || (launchState.t > 0.25 && P.grounded)) {
        launchState.active = false;
        P.vx *= 0.35;
        P.vz *= 0.35;
      }
    } else if (appRef.state === 'play' && launchState.cooldown <= 0 && !appRef.Dialog) {
      for (let i = 0; i < launchNodes.length; i++) {
        const ln = launchNodes[i];
        if (dist2(P.x, P.z, ln.x, ln.z) < 3.1 && Math.abs(P.y - ln.y) < 2.2) {
          const dx = ln.toX - ln.x, dz = ln.toZ - ln.z, dy = ln.toY - ln.y;
          launchState.vx = dx / ln.dur;
          launchState.vz = dz / ln.dur;
          launchState.dur = ln.dur;
          launchState.t = 0;
          launchState.active = true;
          launchState.cooldown = 0.9;
          P.vx = launchState.vx;
          P.vz = launchState.vz;
          P.vy = dy / ln.dur + 0.5 * 36 * ln.dur;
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

  const api = {
    update,
    reflectionSkipMeshes: skipMeshes,
    waystoneMeta,
    launchNodes
  };
  zoneState = { api };
  app.WorldZones = api;
  app.Collision?.syncCameraObstacles?.(0, 0, app, 85);
  return api;
}

export function updateWorldZones(t, dt, appRef) {
  zoneState?.api?.update?.(t, dt, appRef);
}
