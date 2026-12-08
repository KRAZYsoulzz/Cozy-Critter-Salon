// ============================================================================
// POOLED GPU INSTANCED-MESH JUICE SYSTEM (MAX 3 DRAW CALLS TOTAL)
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, clamp, dist2, rand, WATER_Y } from './config.js';
import { App as DefaultApp } from './state.js';

const MAX_SPARKLES = 160;
const MAX_PUFFS = 80;
const MAX_RIPPLES = 36;
const MAX_TRAIL = 56;
export const TRAIL_IDS = Object.freeze([
  'bubbles', 'petals', 'hearts', 'donuts', 'stars', 'boba', 'butterflies', 'notes',
  'slime', 'duckies', 'snowflakes', 'coins', 'confetti', 'rainbows', 'galaxy', 'crowns'
]);
const TITLE_COLS = ['#fff3b0', '#ffd166', '#ffb3c6', '#9bf6ff', '#e0aaff'];
const PARTY_COLS = ['#ff9ebb', '#ffd166', '#9bf6ff', '#c77dff', '#80ffdb', '#fff3b0'];

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();
const _white = new THREE.Color('#ffffff');
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function isLowTier(appRef) {
  return appRef?.quality?.tier === 'Low';
}

function makeInstancedPool(scene, geo, mat, maxCount, visible = true) {
  const inst = new THREE.InstancedMesh(geo, mat, maxCount);
  inst.castShadow = false;
  inst.receiveShadow = false;
  inst.frustumCulled = false;
  inst.visible = visible;
  inst.setColorAt(0, _white);
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.count = 0;
  scene.add(inst);
  return inst;
}

function ensureReflectionSkips(appRef, meshes) {
  if (!appRef?.World) return;
  if (!Array.isArray(appRef.World.reflectionSkipMeshes)) appRef.World.reflectionSkipMeshes = [];
  const list = appRef.World.reflectionSkipMeshes;
  for (const m of meshes) {
    if (m && !list.includes(m)) list.push(m);
  }
}

function pushSlot(pool, maxCap, item) {
  while (pool.length >= maxCap) pool.shift();
  pool.push(item);
}

function stepSparkles(pool, inst, dt) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.life) {
      pool[i] = pool[pool.length - 1];
      pool.pop();
      continue;
    }
    const u = p.age / p.life;
    if (!p.ambient) p.vy -= 5.4 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rot += p.spin * dt;
    const env = u < 0.16 ? u / 0.16 : Math.max(0, 1 - (u - 0.16) / 0.84);
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(p.rot * 0.4, p.rot, 0);
    _dummy.scale.setScalar(p.size * env);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    _col.set(p.col).multiplyScalar(1.38);
    inst.setColorAt(i, _col);
  }
  inst.count = pool.length;
  if (pool.length > 0) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }
}

function stepPuffs(pool, inst, dt) {
  const damp = Math.exp(-dt * 4.5);
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.life) {
      pool[i] = pool[pool.length - 1];
      pool.pop();
      continue;
    }
    const u = p.age / p.life;
    p.vx *= damp;
    p.vz *= damp;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const grow = u < 0.25 ? 0.55 + (u / 0.25) * 0.65 : 1.2 * (1 - (u - 0.25) / 0.75);
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, p.rot, 0);
    _dummy.scale.setScalar(Math.max(0.001, p.size * grow));
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    _col.set(p.col);
    inst.setColorAt(i, _col);
  }
  inst.count = pool.length;
  if (pool.length > 0) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }
}

function stepRipples(pool, inst, dt) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.life) {
      pool[i] = pool[pool.length - 1];
      pool.pop();
      continue;
    }
    const u = p.age / p.life;
    const sc = p.startScale + (p.endScale - p.startScale) * (1 - Math.pow(1 - u, 2));
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    _col.set(p.col).multiplyScalar((1 - u) * 0.72);
    inst.setColorAt(i, _col);
  }
  inst.count = pool.length;
  if (pool.length > 0) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }
}

function emitTitleAmbient(juice, dt, appRef) {
  const cam = appRef.camera;
  if (!cam) return;
  const rate = isLowTier(appRef) ? 6 : 13;
  juice._ambientAcc += dt * rate;
  cam.getWorldDirection(_fwd);
  _right.crossVectors(_fwd, _up).normalize();
  while (juice._ambientAcc >= 1) {
    juice._ambientAcc -= 1;
    const depth = rand(5.5, 22.0);
    const side = rand(-10.5, 10.5);
    const upOff = rand(-2.5, 4.5);
    const sx = cam.position.x + _fwd.x * depth + _right.x * side;
    const sz = cam.position.z + _fwd.z * depth + _right.z * side;
    const sy = Math.max(cam.position.y + _fwd.y * depth + upOff, appRef.surfaceY(sx, sz) + 0.65);
    const col = TITLE_COLS[Math.floor(rand(0, TITLE_COLS.length))];
    juice.spawnSparkle(sx, sy, sz, rand(-0.22, 0.22), rand(0.22, 0.55), rand(-0.22, 0.22), col, rand(1.9, 3.0), 0.75, true);
  }
}

function makeBurstHelpers(base, countScale, rippleHeight) {
  return {
    burst(x, y, z, col = '#ffd166', count = 14) {
      const n = countScale(count);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), s = rand(1.8, 6.8);
        base.spawnSparkle(x, y + 0.4, z, Math.cos(a) * s, rand(2.5, 7.2), Math.sin(a) * s, col, rand(0.4, 0.85), rand(0.75, 1.25));
      }
    },
    collectibleBurst(x, y, z, col = '#ffd166') {
      const n = countScale(14);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, s = rand(1.5, 4.2);
        const c = i % 3 === 0 ? '#fff3b0' : col;
        base.spawnSparkle(x, y + 0.25, z, Math.cos(a) * s, rand(3.2, 6.4), Math.sin(a) * s, c, rand(0.45, 0.85), rand(0.9, 1.35));
      }
      base.spawnPuff(x, y + 0.15, z, 0, 0.8, 0, '#fff8fc', 0.36, 1.15);
    },
    celebrationShower(x, y, z, col = '#ff9ebb') {
      const n = countScale(34);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), s = rand(2.2, 7.8);
        const c = i % 3 === 0 ? col : PARTY_COLS[i % PARTY_COLS.length];
        base.spawnSparkle(x, y + 0.5, z, Math.cos(a) * s, rand(5.0, 10.5), Math.sin(a) * s, c, rand(0.65, 1.25), rand(0.9, 1.5));
      }
      for (let i = 0; i < countScale(8); i++) {
        const a = (i / 8) * TAU;
        base.spawnPuff(x + Math.cos(a) * 0.7, y + 0.2, z + Math.sin(a) * 0.7, Math.cos(a) * 2.4, rand(0.8, 2.0), Math.sin(a) * 2.4, '#fff0f6', 0.52, 1.15);
      }
    },
    waterSplash(x, y, z) {
      const ry = rippleHeight(x, z);
      base.spawnRipple(x, z, '#e8fbff', 0.5, 2.6, 0.72);
      base.spawnRipple(x, z, '#9bf6ff', 0.35, 1.85, 0.52);
      for (let i = 0; i < countScale(8); i++) {
        const a = rand(0, TAU), s = rand(1.5, 4.2);
        base.spawnSparkle(x, ry + 0.15, z, Math.cos(a) * s, rand(3.2, 6.0), Math.sin(a) * s, '#caf0f8', 0.55, 0.85);
      }
      for (let i = 0; i < countScale(4); i++) {
        const a = (i / 4) * TAU;
        base.spawnPuff(x + Math.cos(a) * 0.4, ry + 0.1, z + Math.sin(a) * 0.4, Math.cos(a) * 1.5, 1.2, Math.sin(a) * 1.5, '#e8fbff', 0.4, 0.85);
      }
    }
  };
}

function makeMoveHelpers(base, bursts, countScale, rippleHeight) {
  return {
    hopPuff(x, y, z) {
      for (let i = 0; i < countScale(5); i++) {
        const a = (i / 5) * TAU + rand(-0.3, 0.3);
        base.spawnPuff(x + Math.cos(a) * 0.35, y + 0.12, z + Math.sin(a) * 0.35, Math.cos(a) * 1.4, rand(0.4, 1.0), Math.sin(a) * 1.4, '#fff8f2', 0.34, rand(0.65, 0.9));
      }
    },
    landPuff(x, y, z) {
      for (let i = 0; i < countScale(8); i++) {
        const a = (i / 8) * TAU;
        base.spawnPuff(x + Math.cos(a) * 0.45, y + 0.1, z + Math.sin(a) * 0.45, Math.cos(a) * 2.8, rand(0.5, 1.4), Math.sin(a) * 2.8, '#fff5ee', 0.42, rand(0.8, 1.15));
      }
    },
    slidePuff(x, y, z) {
      base.spawnPuff(x + rand(-0.35, 0.35), y + 0.14, z + rand(-0.35, 0.35), rand(-0.9, 0.9), rand(0.6, 1.4), rand(-0.9, 0.9), '#ffe5f4', 0.36, rand(0.7, 1.0));
      base.spawnSparkle(x + rand(-0.4, 0.4), y + 0.25, z + rand(-0.4, 0.4), rand(-0.8, 0.8), rand(1.0, 2.2), rand(-0.8, 0.8), '#ffd166', 0.4, 0.7);
    },
    boingPuff(x, y, z, col = '#ff70a6') {
      for (let i = 0; i < countScale(8); i++) {
        const a = (i / 8) * TAU;
        base.spawnPuff(x + Math.cos(a) * 0.8, y + 0.2, z + Math.sin(a) * 0.8, Math.cos(a) * 3.2, rand(1.0, 2.5), Math.sin(a) * 3.2, col, 0.48, 1.1);
      }
      bursts.burst(x, y + 0.4, z, col, 10);
    },
    swimWake(x, y, z) {
      base.spawnRipple(x, z, '#d8f8ff', 0.4, 1.6, 0.55);
      if (Math.random() < 0.55) {
        base.spawnSparkle(x + rand(-0.4, 0.4), rippleHeight(x, z) + 0.12, z + rand(-0.4, 0.4), rand(-0.6, 0.6), rand(1.0, 2.1), rand(-0.6, 0.6), '#caf0f8', 0.42, 0.65);
      }
    }
  };
}

function makePetalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.14);
  s.bezierCurveTo(-0.11, -0.07, -0.13, 0.06, -0.045, 0.13);
  s.quadraticCurveTo(0, 0.09, 0, 0.082);
  s.quadraticCurveTo(0, 0.09, 0.045, 0.13);
  s.bezierCurveTo(0.13, 0.06, 0.11, -0.07, 0, -0.14);
  const geo = new THREE.ShapeGeometry(s, 4);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, 0.04 * (1 - (x * x) / 0.02) - 0.8 * y * y + 0.015);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeHeartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.12);
  s.bezierCurveTo(-0.04, -0.085, -0.135, -0.005, -0.135, 0.055);
  s.bezierCurveTo(-0.135, 0.125, -0.045, 0.135, 0, 0.065);
  s.bezierCurveTo(0.045, 0.135, 0.135, 0.125, 0.135, 0.055);
  s.bezierCurveTo(0.135, -0.005, 0.04, -0.085, 0, -0.12);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 2, curveSegments: 8 });
  geo.center();
  return geo;
}

function makeStarGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.145 : 0.064;
    const a = Math.PI * 0.5 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 1 });
  geo.center();
  return geo;
}

function makeSlimeGeometry() {
  const geo = new THREE.SphereGeometry(0.125, 10, 8);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = clamp((y + 0.125) / 0.25, 0, 1);
    const pinch = 1.18 - 0.52 * t * t;
    pos.setXYZ(i, x * pinch, y > 0 ? y * 1.2 : y * 0.72, z * pinch);
  }
  geo.computeVertexNormals();
  return geo;
}

function paintGeo(rawGeo, hex) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');
  const count = geo.getAttribute('position').count;
  const cols = new Float32Array(count * 3);
  _col.set(hex);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = _col.r;
    cols[i * 3 + 1] = _col.g;
    cols[i * 3 + 2] = _col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function makeGalaxyGeometry() {
  const rawDiamond = new THREE.OctahedronGeometry(0.08, 0);
  rawDiamond.scale(0.95, 1.38, 0.95);
  const rawRing = new THREE.TorusGeometry(0.165, 0.014, 6, 20);
  rawRing.rotateX(Math.PI * 0.37);
  rawRing.rotateZ(0.28);
  const rawMoonA = new THREE.SphereGeometry(0.024, 6, 5);
  rawMoonA.translate(0.17, 0.045, 0.05);
  const rawMoonB = new THREE.SphereGeometry(0.02, 6, 5);
  rawMoonB.translate(-0.155, -0.05, -0.055);
  const parts = [paintGeo(rawDiamond, '#ffffff'), paintGeo(rawRing, '#d6f6ff'), paintGeo(rawMoonA, '#ffe8a3'), paintGeo(rawMoonB, '#ffc8ff')];
  rawDiamond.dispose(); rawRing.dispose(); rawMoonA.dispose(); rawMoonB.dispose();
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function mergePaintedParts(defs) {
  const parts = defs.map(([g, hex]) => { const p = paintGeo(g, hex); g.dispose(); return p; });
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeDonutGeometry() {
  const cake = new THREE.TorusGeometry(0.11, 0.048, 8, 16);
  const icing = new THREE.TorusGeometry(0.11, 0.042, 8, 16);
  icing.translate(0, 0, 0.018);
  return mergePaintedParts([[cake, '#f3c078'], [icing, '#ffffff']]);
}

function makeNoteGeometry() {
  const head = new THREE.SphereGeometry(0.068, 8, 6);
  head.scale(1.2, 0.9, 0.7);
  head.translate(-0.03, -0.08, 0);
  const stem = new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6);
  stem.translate(0.025, 0.02, 0);
  const flag = new THREE.BoxGeometry(0.085, 0.042, 0.022);
  flag.rotateZ(-0.42);
  flag.translate(0.062, 0.10, 0);
  return mergePaintedParts([[head, '#ffffff'], [stem, '#ffffff'], [flag, '#ffffff']]);
}

function makeDuckyGeometry() {
  const body = new THREE.SphereGeometry(0.095, 10, 8);
  body.scale(1.0, 0.82, 1.22);
  const head = new THREE.SphereGeometry(0.065, 8, 8);
  head.translate(0, 0.085, 0.06);
  const bill = new THREE.ConeGeometry(0.032, 0.055, 6);
  bill.rotateX(Math.PI * 0.5);
  bill.translate(0, 0.08, 0.13);
  return mergePaintedParts([[body, '#ffffff'], [head, '#ffffff'], [bill, '#ff8800']]);
}

function makeCoinGeometry() {
  const rim = new THREE.CylinderGeometry(0.125, 0.125, 0.032, 16);
  rim.rotateX(Math.PI * 0.5);
  const star = new THREE.OctahedronGeometry(0.058, 0);
  star.scale(1, 1, 0.45);
  return mergePaintedParts([[rim, '#ffd60a'], [star, '#fff8cc']]);
}

function makeCrownGeometry() {
  const band = new THREE.CylinderGeometry(0.11, 0.095, 0.065, 10);
  const defs = [[band, '#ffd166']];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const sp = new THREE.ConeGeometry(0.036, 0.085, 5);
    sp.translate(Math.cos(a) * 0.085, 0.068, Math.sin(a) * 0.085);
    defs.push([sp, i % 2 ? '#ff4d88' : '#ffe66d']);
  }
  return mergePaintedParts(defs);
}

const TRAIL_SPECS = {
  bubbles: {
    geo: () => new THREE.SphereGeometry(0.135, 12, 10),
    mat: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, metalness: 0.04, clearcoat: 0.25, iridescence: 0.45, transparent: true, opacity: 0.56, depthWrite: false }),
    colors: ['#d8f3ff', '#ffd6ff', '#c8fff4', '#fff0c2', '#e2d4ff'],
    life: [0.75, 1.2], size: [0.65, 1.25], vy: [0.7, 1.35], gravity: -0.25, yOff: [0.16, 0.48], orbitSpd: 1.3
  },
  petals: {
    geo: makePetalGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0.04, side: THREE.DoubleSide }),
    colors: ['#ffb3c6', '#ffc8dd', '#ffcad4', '#ffe5ec', '#ff9ebb'],
    life: [0.85, 1.35], size: [0.8, 1.25], vy: [0.45, 0.95], gravity: 0.72, yOff: [0.22, 0.65], orbitSpd: 1.45
  },
  hearts: {
    geo: makeHeartGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.05, emissive: '#ff4d88', emissiveIntensity: 0.25 }),
    colors: ['#ff5c8a', '#ff85a1', '#ffacc5', '#ff477e', '#ff99c8'],
    life: [0.72, 1.12], size: [0.72, 1.15], vy: [0.8, 1.45], gravity: -0.1, yOff: [0.22, 0.55], orbitSpd: 1.55
  },
  stars: {
    geo: makeStarGeometry,
    mat: () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    colors: ['#ffd166', '#fff3b0', '#9bf6ff', '#ff9ebb', '#caffbf', '#e0aaff'],
    life: [0.62, 1.0], size: [0.7, 1.2], vy: [0.6, 1.25], gravity: 0.25, yOff: [0.2, 0.6], orbitSpd: 1.9
  },
  slime: {
    geo: makeSlimeGeometry,
    mat: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, metalness: 0.02, clearcoat: 0.25, transparent: true, opacity: 0.88 }),
    colors: ['#6ee7b7', '#5eead4', '#a7f3d0', '#38bdf8', '#c084fc'],
    life: [0.7, 1.05], size: [0.7, 1.15], vy: [1.3, 2.2], gravity: 5.4, yOff: [0.12, 0.28], orbitSpd: 1.75
  },
  galaxy: {
    geo: makeGalaxyGeometry,
    mat: () => new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, toneMapped: false }),
    colors: ['#e0aaff', '#9bf6ff', '#ffd6ff', '#c77dff', '#fff3b0'],
    life: [0.85, 1.3], size: [0.78, 1.28], vy: [0.35, 0.85], gravity: 0.0, yOff: [0.28, 0.8], orbitSpd: 2.05
  },
  butterflies: {
    geo: makePetalGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide }),
    colors: ['#ff9ebb', '#bdb2ff', '#9bf6ff', '#ffd6a5', '#fdffb6'],
    life: [0.95, 1.45], size: [0.92, 1.38], vy: [0.75, 1.45], gravity: -0.22, yOff: [0.28, 0.85], orbitSpd: 1.85
  },
  snowflakes: {
    geo: makeStarGeometry,
    mat: () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    colors: ['#e0fbfc', '#caf0f8', '#ffffff', '#ade8f4'],
    life: [0.9, 1.4], size: [0.65, 1.15], vy: [0.2, 0.6], gravity: 0.55, yOff: [0.35, 0.95], orbitSpd: 1.25
  },
  confetti: {
    geo: () => new THREE.BoxGeometry(0.14, 0.025, 0.09),
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.1 }),
    colors: ['#ff4d88', '#ffd166', '#72efdd', '#c77dff', '#4cc9f0', '#80ed99'],
    life: [0.75, 1.25], size: [0.8, 1.3], vy: [1.1, 1.9], gravity: 2.8, yOff: [0.25, 0.7], orbitSpd: 1.95
  },
  donuts: {
    geo: makeDonutGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.32, metalness: 0.05 }),
    colors: ['#ff70a6', '#70d6ff', '#ffd670', '#c77dff', '#95f2d9'],
    life: [0.8, 1.25], size: [0.82, 1.22], vy: [0.9, 1.6], gravity: 2.2, yOff: [0.2, 0.55], orbitSpd: 1.65
  },
  boba: {
    geo: () => new THREE.SphereGeometry(0.095, 10, 8),
    mat: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, clearcoat: 0.25 }),
    colors: ['#3b1f14', '#5c3317', '#ff8fab', '#e0aaff', '#ffd166'],
    life: [0.75, 1.15], size: [0.75, 1.2], vy: [1.2, 2.0], gravity: 4.5, yOff: [0.16, 0.42], orbitSpd: 1.7
  },
  notes: {
    geo: makeNoteGeometry,
    mat: () => new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, toneMapped: false }),
    colors: ['#ff4d88', '#00bbf9', '#fee440', '#9b5de5', '#00f5d4'],
    life: [0.85, 1.3], size: [0.8, 1.25], vy: [0.85, 1.45], gravity: -0.25, yOff: [0.28, 0.68], orbitSpd: 1.75
  },
  duckies: {
    geo: makeDuckyGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.35 }),
    colors: ['#ffd60a', '#ff9ebb', '#9bf6ff', '#ffd166'],
    life: [0.9, 1.35], size: [0.85, 1.25], vy: [1.1, 1.8], gravity: 3.6, yOff: [0.15, 0.38], orbitSpd: 1.5
  },
  coins: {
    geo: makeCoinGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.2, metalness: 0.55 }),
    colors: ['#ffd700', '#ffe66d', '#ffb703'],
    life: [0.75, 1.2], size: [0.8, 1.22], vy: [1.3, 2.2], gravity: 3.8, yOff: [0.22, 0.55], orbitSpd: 2.2
  },
  rainbows: {
    geo: () => { const g = new THREE.OctahedronGeometry(0.11, 0); g.scale(0.68, 1.45, 0.68); return g; },
    mat: () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    colors: ['#ff4d88', '#ff9f1c', '#fee440', '#00f5d4', '#00bbf9', '#9b5de5'],
    life: [0.7, 1.15], size: [0.75, 1.25], vy: [0.75, 1.4], gravity: 0.15, yOff: [0.24, 0.72], orbitSpd: 2.1
  },
  crowns: {
    geo: makeCrownGeometry,
    mat: () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.24, metalness: 0.45 }),
    colors: ['#ffd166', '#ffe66d', '#ffafcc'],
    life: [0.85, 1.3], size: [0.82, 1.25], vy: [0.8, 1.4], gravity: 0.4, yOff: [0.26, 0.68], orbitSpd: 1.8
  }
};

function spawnTrailItem(juice, trailId, x, y, z, vx, vz, isPreview, capCount) {
  const spec = TRAIL_SPECS[trailId];
  const pool = juice._trailPools?.[trailId];
  if (!spec || !pool) return;
  const cols = spec.colors;
  const col = cols[Math.floor(rand(0, cols.length))];
  const ang = rand(0, TAU);
  const rad = isPreview ? rand(0.62, 1.05) : rand(0.08, 0.34);
  const sx = x + Math.cos(ang) * rad;
  const sz = z + Math.sin(ang) * rad;
  const baseY = y + rand(spec.yOff[0], spec.yOff[1]);
  pushSlot(pool, capCount, {
    x: sx, y: baseY, z: sz, floorY: y + 0.1, cx: x, cy: y, cz: z,
    vx: isPreview ? 0 : (-vx * 0.18 + rand(-0.55, 0.55)),
    vy: rand(spec.vy[0], spec.vy[1]),
    vz: isPreview ? 0 : (-vz * 0.18 + rand(-0.55, 0.55)),
    col, life: rand(spec.life[0], spec.life[1]), age: 0,
    size: rand(spec.size[0], spec.size[1]),
    rx: rand(0, TAU), ry: rand(0, TAU), rz: rand(0, TAU),
    srx: rand(-3.2, 3.2), sry: rand(-4.2, 4.2), srz: rand(-2.8, 2.8),
    phase: rand(0, TAU), orbitAng: ang, orbitR: rad,
    orbitSpd: spec.orbitSpd * rand(0.85, 1.2), preview: !!isPreview
  });
}

function setTrailDummy(id, p, k) {
  const grow = clamp(k * 5.5, 0, 1);
  const fade = k > 0.72 ? clamp((1 - k) / 0.28, 0, 1) : 1;
  let sx = p.size * grow * fade, sy = sx, sz = sx;
  if (id === 'bubbles') {
    const pop = k < 0.88 ? (0.75 + 0.42 * k) : clamp((1 - k) / 0.12, 0, 1) * 1.45;
    sx = sy = sz = p.size * grow * pop;
    _dummy.rotation.set(0, p.ry, 0);
  } else if (id === 'hearts') {
    sx = sy = sz = sx * (1 + 0.12 * Math.sin(p.age * 11 + p.phase));
    _dummy.rotation.set(Math.sin(p.age * 3.5 + p.phase) * 0.22, p.ry * 0.65, Math.cos(p.age * 3 + p.phase) * 0.15);
  } else if (id === 'slime') {
    const stretch = clamp(1 + p.vy * 0.18 + Math.sin(p.age * 14 + p.phase) * 0.14, 0.58, 1.45);
    sy = sx * stretch;
    sx = sz = sx / Math.sqrt(stretch);
    _dummy.rotation.set(0, p.ry * 0.5, 0);
  } else if (id === 'stars') {
    sx = sy = sz = sx * (0.85 + 0.25 * Math.sin(p.age * 14 + p.phase));
    _dummy.rotation.set(p.rx * 0.4, p.ry * 1.4, p.rz * 0.9);
  } else if (id === 'galaxy') {
    _dummy.rotation.set(0.35 + p.rx * 0.45, p.ry * 1.2, p.rz * 0.35);
  } else if (id === 'duckies' || id === 'crowns' || id === 'notes') {
    _dummy.rotation.set(Math.sin(p.age * 8 + p.phase) * 0.18, p.ry * 0.8, Math.cos(p.age * 7 + p.phase) * 0.18);
  } else if (id === 'coins') {
    _dummy.rotation.set(0, p.age * 9.5 + p.phase, 0.18);
  } else {
    _dummy.rotation.set(p.rx, p.ry, p.rz);
  }
  _dummy.position.set(p.x, p.y, p.z);
  _dummy.scale.set(sx, sy, sz);
  _dummy.updateMatrix();
}

function stepTrailPool(id, pool, inst, spec, dt) {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.age += dt;
    if (p.age >= p.life) {
      pool.splice(i, 1);
      continue;
    }
    const k = p.age / p.life;
    p.vy -= spec.gravity * dt;
    p.y += p.vy * dt;
    if (p.preview) {
      p.orbitAng += p.orbitSpd * dt;
      const r = p.orbitR * (1 + 0.15 * Math.sin(k * Math.PI));
      p.x = p.cx + Math.cos(p.orbitAng) * r;
      p.z = p.cz + Math.sin(p.orbitAng) * r;
    } else {
      const drag = Math.exp(-2.4 * dt);
      p.vx *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.z += p.vz * dt;
    }
    if (id === 'bubbles') {
      p.x += Math.sin(p.age * 7 + p.phase) * 0.25 * dt;
      p.z += Math.cos(p.age * 6 + p.phase) * 0.25 * dt;
    } else if (id === 'petals') {
      p.x += Math.sin(p.age * 5.2 + p.phase) * 0.42 * dt;
      p.vy *= Math.exp(-1.5 * dt);
    } else if ((id === 'slime' || id === 'boba' || id === 'duckies') && p.y < p.floorY) {
      p.y = p.floorY;
      p.vy = Math.abs(p.vy) * 0.56;
    }
    p.rx += p.srx * dt; p.ry += p.sry * dt; p.rz += p.srz * dt;
    setTrailDummy(id, p, k);
    inst.setMatrixAt(i, _dummy.matrix);
    _col.set(p.col);
    inst.setColorAt(i, _col);
  }
  inst.count = pool.length;
  inst.visible = pool.length > 0;
  if (pool.length > 0) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }
}

export function updateTrailPreview(t = 0, dt = 0.016, app = DefaultApp) {
  const juice = app?.Juice;
  if (!juice) return;
  if (app.state !== 'glam') {
    juice._lastGlamActive = false;
    juice._previewBoost = 0;
    return;
  }
  const trailId = app.UI?.previewEq?.trail || app.Player3D?._internal?.eqOverride?.trail || app.P?.eq?.trail || 'none';
  const previewPos = { x: 0, y: 180.34, z: 0 };
  if (!juice._lastGlamActive || trailId !== juice._lastPreviewTrail) {
    juice._lastGlamActive = true;
    juice._lastPreviewTrail = trailId;
    juice._previewBoost = 1.6;
    if (TRAIL_SPECS[trailId]) {
      for (let i = 0; i < 8; i++) juice.emitTrail(trailId, previewPos.x, previewPos.y, previewPos.z, 0, 0, 0.08, true);
    }
  }
  juice._previewBoost = Math.max(0, (juice._previewBoost || 0) - dt);
  if (!TRAIL_SPECS[trailId]) return;
  const boost = juice._previewBoost > 0 || app.glamTab === 'trail' || app.UI?.glamTab === 'trail' ? 1.55 : 1.0;
  juice.emitTrail(trailId, previewPos.x, previewPos.y, previewPos.z, Math.cos(t * 2.2) * boost, Math.sin(t * 2.2) * boost, dt * boost, true);
}

export function createJuice(scene, appRef = DefaultApp) {
  // Hand-painted glowing starburst sprite sparkle (3 intersecting cards -> crisp from every angle, 1 draw call!)
  const spTex = new THREE.TextureLoader().load('./assets/capy/textures/vfx_sparkle.png');
  spTex.colorSpace = THREE.SRGBColorSpace;
  const spA = new THREE.PlaneGeometry(0.54, 0.54);
  const spB = new THREE.PlaneGeometry(0.54, 0.54);
  spB.rotateY(Math.PI / 2);
  const spC = new THREE.PlaneGeometry(0.46, 0.46);
  spC.rotateX(Math.PI / 2);
  const sparkleGeo = BufferGeometryUtils.mergeGeometries([spA, spB, spC], false);
  spA.dispose(); spB.dispose(); spC.dispose();
  const sparkleInst = makeInstancedPool(
    scene,
    sparkleGeo,
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      map: spTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false
    }),
    MAX_SPARKLES
  );
  const puffInst = makeInstancedPool(scene, new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.78 }), MAX_PUFFS);
  const rippleGeo = new THREE.RingGeometry(0.55, 0.78, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleInst = makeInstancedPool(scene, rippleGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), MAX_RIPPLES);

  const trailInsts = {};
  const trailPools = {};
  for (const id of TRAIL_IDS) {
    const spec = TRAIL_SPECS[id];
    trailInsts[id] = makeInstancedPool(scene, spec.geo(), spec.mat(), MAX_TRAIL, false);
    trailPools[id] = [];
  }

  const sparkles = [], puffs = [], ripples = [];
  const cap = (max) => (isLowTier(appRef) ? Math.max(1, Math.floor(max * 0.5)) : max);
  const countScale = (n) => (isLowTier(appRef) ? Math.max(1, Math.ceil(n * 0.5)) : n);
  const rippleHeight = (x, z) => (dist2(x, z, 0, 0) < 11.2 ? 0.44 : WATER_Y + 0.03);
  const base = {
    spawnSparkle(x, y, z, vx = 0, vy = 2, vz = 0, col = '#ffd166', life = 0.7, size = 1.0, ambient = false) {
      pushSlot(sparkles, cap(MAX_SPARKLES), { x, y, z, vx, vy, vz, col, life: Math.max(0.1, life), age: 0, size, rot: rand(0, TAU), spin: rand(-5, 5), ambient });
    },
    spawnPuff(x, y, z, vx = 0, vy = 0.9, vz = 0, col = '#fff6fb', life = 0.45, size = 1.0) {
      pushSlot(puffs, cap(MAX_PUFFS), { x, y, z, vx, vy, vz, col, life: Math.max(0.1, life), age: 0, size, rot: rand(0, TAU) });
    },
    spawnRipple(x, z, col = '#d8f8ff', startScale = 0.45, endScale = 2.1, life = 0.65) {
      pushSlot(ripples, cap(MAX_RIPPLES), { x, y: rippleHeight(x, z), z, col, startScale, endScale, life, age: 0 });
    }
  };
  const bursts = makeBurstHelpers(base, countScale, rippleHeight);
  const moves = makeMoveHelpers(base, bursts, countScale, rippleHeight);
  const juice = {
    sparkleInst, puffInst, rippleInst, trailInsts,
    _meshes: [sparkleInst, puffInst, rippleInst, ...Object.values(trailInsts)],
    _pools: { sparkles, puffs, ripples },
    _trailPools: trailPools,
    _ambientAcc: 0,
    _trailAcc: 0.9,
    _lastGlamActive: false,
    _lastPreviewTrail: null,
    _previewBoost: 0,
    emitTrail(trailId, x, y, z, vx = 0, vz = 0, dt = 0.016, isPreview = false) {
      if (!trailId || trailId === 'none' || !TRAIL_SPECS[trailId]) return;
      const spd = Math.hypot(vx, vz);
      if (!isPreview && spd < 0.22) {
        juice._trailAcc = Math.min(juice._trailAcc, 0.85);
        return;
      }
      const rate = isPreview ? 13 : clamp(6.5 + spd * 2.2, 8, 26);
      juice._trailAcc += rate * Math.max(0.001, dt);
      const tCap = cap(MAX_TRAIL);
      let emitted = 0;
      while (juice._trailAcc >= 1 && emitted < 4) {
        juice._trailAcc -= 1;
        spawnTrailItem(juice, trailId, x, y, z, vx, vz, isPreview, tCap);
        emitted++;
      }
      if (juice._trailAcc > 2) juice._trailAcc = 1;
    },
    updateTrailPreview(t = 0, dt = 0.016, app = appRef) {
      updateTrailPreview(t, dt, app);
    },
    ...base, ...bursts, ...moves
  };
  ensureReflectionSkips(appRef, juice._meshes);
  appRef.Juice = juice;
  return juice;
}

export function updateJuice(dt = 0.016, t = 0, appRef = DefaultApp) {
  const juice = appRef?.Juice;
  if (!juice) return;
  const safeDt = clamp(dt || 0.016, 0.001, 0.05);
  ensureReflectionSkips(appRef, juice._meshes);
  if (appRef.state === 'title') emitTitleAmbient(juice, safeDt, appRef);
  updateTrailPreview(t, safeDt, appRef);
  const { sparkles, puffs, ripples } = juice._pools;
  const low = isLowTier(appRef);
  if (low) {
    const ms = Math.floor(MAX_SPARKLES * 0.5), mp = Math.floor(MAX_PUFFS * 0.5), mr = Math.floor(MAX_RIPPLES * 0.5), mt = Math.floor(MAX_TRAIL * 0.5);
    if (sparkles.length > ms) sparkles.length = ms;
    if (puffs.length > mp) puffs.length = mp;
    if (ripples.length > mr) ripples.length = mr;
    for (const id of TRAIL_IDS) {
      const tp = juice._trailPools[id];
      if (tp.length > mt) tp.length = mt;
    }
  }
  stepSparkles(sparkles, juice.sparkleInst, safeDt);
  stepPuffs(puffs, juice.puffInst, safeDt);
  stepRipples(ripples, juice.rippleInst, safeDt);
  for (const id of TRAIL_IDS) {
    stepTrailPool(id, juice._trailPools[id], juice.trailInsts[id], TRAIL_SPECS[id], safeDt);
  }
}
