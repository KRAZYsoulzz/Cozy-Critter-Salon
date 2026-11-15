// ============================================================================
// 12 DISTINCT SCULPTED 4-PART ANIMATED 3D SQUISHY RIGS + PLAYABLE CONTROLLER
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, lerpColor, dist2, TAU, WATER_Y, SQUISHIES, CHAR_SPECS, COSMETICS } from './config.js';
import { mergeVertexParts, makeHeartShapeGeo, makeTubeArc } from './npcs3d.js';
import { applyCelRimShader, squircle, makeColoredLoftGeo, makeAnimeEyeParts } from './capybara3d-v2.js';
import { makeFurBumpTex } from './capybara3d-parts.js';
import { buildRigHats } from './capybara3d-hats.js';

const _geoCache = new Map();
let _sharedBodyMat = null;
let _sharedEyeMat = null;
let _sharedHatMat = null;

function getSharedMaterials() {
  if (!_sharedBodyMat) {
    _sharedBodyMat = applyCelRimShader(new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.44, metalness: 0.0,
      clearcoat: 0.24, clearcoatRoughness: 0.22,
      sheen: 0.82, sheenRoughness: 0.42, sheenColor: new THREE.Color('#fff5e6'),
      bumpMap: makeFurBumpTex(), bumpScale: 0.024
    }), { rimStrength: 0.28, celCrisp: 0.30 });
  }
  if (!_sharedEyeMat) {
    _sharedEyeMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.06, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04
    });
  }
  if (!_sharedHatMat) {
    _sharedHatMat = applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 }), { rimStrength: 0.24, celCrisp: 0.28 });
  }
  return { bodyMat: _sharedBodyMat, eyeMat: _sharedEyeMat, hatMat: _sharedHatMat };
}

function makeTwistedHornGeo(h = 0.44, rBase = 0.095) {
  const g = new THREE.ConeGeometry(rBase, h, 14, 10);
  g.translate(0, h * 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = y / h, a = Math.atan2(z, x) + k * Math.PI * 5;
    const fl = 1 + 0.14 * Math.sin(a * 3) * (1 - k * 0.7);
    p.setXYZ(i, x * fl, y, z * fl);
  }
  g.computeVertexNormals();
  return g;
}

function getFaceMetrics(sq) {
  if (sq.sp === 'frog') return { eyeY: 1.02, eyeZ: 0.28, eyeX: 0.23, cheekX: 0.34, cheekY: 0.62, cheekZ: 0.44, mouthY: 0.64, mouthZ: 0.52, mouthW: 0.18, skipMouth: false };
  if (sq.sp === 'duck') return { eyeY: 0.68, eyeZ: 0.49, eyeX: 0.20, cheekX: 0.33, cheekY: 0.57, cheekZ: 0.43, mouthY: 0.53, mouthZ: 0.64, mouthW: 0.075, skipMouth: true };
  if (sq.sp === 'octo') return { eyeY: 0.64, eyeZ: 0.46, eyeX: 0.20, cheekX: 0.33, cheekY: 0.53, cheekZ: 0.40, mouthY: 0.51, mouthZ: 0.53, mouthW: 0.075, skipMouth: true };
  if (sq.sp === 'seal' || sq.sp === 'narwhal') return { eyeY: 0.60, eyeZ: 0.54, eyeX: 0.20, cheekX: 0.33, cheekY: 0.49, cheekZ: 0.48, mouthY: 0.52, mouthZ: 0.57, mouthW: 0.075, skipMouth: false };
  return { eyeY: 0.62, eyeZ: 0.49, eyeX: 0.20, cheekX: 0.33, cheekY: 0.51, cheekZ: 0.43, mouthY: 0.54, mouthZ: 0.515, mouthW: 0.075, skipMouth: false };
}

function makeSquishyTorsoGeo(sq, { rx = 0.53, rz = 0.49, yMin = 0.14, yMax = 1.04, p = 2.75, bellyCol, backCol, stripeCol } = {}) {
  const rings = [];
  const N = 20;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const cap = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const pear = 1 + 0.12 * Math.exp(-(((t - 0.36) / 0.24) ** 2));
    rings.push({ y: lerp(yMin, yMax, t), rx: Math.max(0.002, rx * cap * pear), rz: Math.max(0.002, rz * cap * pear), t });
  }
  return makeColoredLoftGeo(rings, 28, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const [sx, sz] = squircle(ca, sa, p);
    let hex = sq.col;
    if (sq.sp === 'panda') {
      if (t > 0.34 && t < 0.54) hex = sq.acc; // crisp panda shoulder belt
      else if (sa < -0.55 && t > 0.60) hex = sq.acc;
    } else {
      if (bellyCol && sa > 0.38 && t > 0.10 && t < 0.72) hex = bellyCol;
      else if (backCol && sa < -0.45 && t > 0.20 && t < 0.85) hex = backCol;
      else if (stripeCol && sa < -0.35 && ((t > 0.38 && t < 0.46) || (t > 0.56 && t < 0.64))) hex = stripeCol;
    }
    return [sx * ring.rx, ring.y, sz * ring.rz, hex];
  });
}

function addCheeksAndMouth(parts, o) {
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.SphereGeometry(0.078, 12, 10), pos: [s * o.cheekX, o.cheekY, o.cheekZ], rot: [0, s * 0.48, 0], scale: [1.15, 0.70, 0.26], color: '#ff7096', disposeGeo: true });
  }
  if (!o.skipMouth) {
    parts.push(...makeTubeArc([[-o.mouthW, o.mouthY + 0.02, o.mouthZ - 0.01], [0, o.mouthY - 0.015, o.mouthZ + 0.01], [o.mouthW, o.mouthY + 0.02, o.mouthZ - 0.01]], 0.016, '#59183a'));
  }
}

function addArms(parts, col, pawCol = col) {
  const armRings = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const cap = (t < 0.18 ? Math.sin((t / 0.18) * Math.PI * 0.5) : 1) * (t > 0.82 ? Math.cos(((t - 0.82) / 0.18) * Math.PI * 0.5) : 1);
    armRings.push({ y: lerp(0.14, -0.14, t), r: Math.max(0.002, lerp(0.105, 0.075, t) * cap), col: t > 0.65 ? pawCol : col });
  }
  const armGeo = makeColoredLoftGeo(armRings, 12, (ring, _t, a) => [Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r * 0.88, ring.col]);
  for (const s of [-1, 1]) {
    parts.push({ geo: armGeo.clone(), pos: [s * 0.48, 0.46, 0.06], rot: [0.2, 0, s * -0.4], disposeGeo: true });
  }
  armGeo.dispose();
}

function addCatBunnyFrogBody(parts, sq) {
  const belly = lerpColor(sq.col, '#ffffff', 0.68);
  const darkCol = lerpColor(sq.col, sq.acc, 0.35);
  parts.push({
    geo: makeSquishyTorsoGeo(sq, {
      rx: sq.sp === 'frog' ? 0.58 : 0.53,
      rz: sq.sp === 'frog' ? 0.52 : 0.49,
      bellyCol: belly,
      stripeCol: sq.sp === 'cat' ? darkCol : null
    }),
    disposeGeo: true
  });
  addArms(parts, sq.col, sq.sp === 'cat' ? belly : sq.col);
  if (sq.sp === 'cat') {
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.ConeGeometry(0.16, 0.32, 4), pos: [s * 0.30, 1.03, 0.02], rot: [0, 0.78, s * -0.35], color: sq.col, disposeGeo: true });
      parts.push({ geo: new THREE.ConeGeometry(0.095, 0.20, 4), pos: [s * 0.29, 1.02, 0.06], rot: [0, 0.78, s * -0.35], color: sq.acc, disposeGeo: true });
    }
    parts.push(...makeTubeArc([[0, 0.28, -0.44], [0.15, 0.42, -0.72], [0.22, 0.62, -0.68]], 0.072, darkCol));
  } else if (sq.sp === 'bunny') {
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.CapsuleGeometry(0.115, 0.38, 6, 10), pos: [s * 0.22, 1.23, 0], rot: [0.1, 0, s * -0.18], scale: [1, 1, 0.58], color: sq.col, disposeGeo: true });
      parts.push({ geo: new THREE.CapsuleGeometry(0.062, 0.26, 4, 8), pos: [s * 0.22, 1.23, 0.042], rot: [0.1, 0, s * -0.18], scale: [1, 1, 0.38], color: sq.acc, disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.15, 10, 8), pos: [0, 0.30, -0.52], color: '#ffffff', disposeGeo: true });
  } else {
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.SphereGeometry(0.155, 12, 10), pos: [s * 0.23, 0.99, 0.16], color: sq.col, disposeGeo: true });
    }
  }
}

function addBearPandaDuckBody(parts, sq) {
  const belly = lerpColor(sq.col, '#ffffff', 0.68);
  parts.push({
    geo: makeSquishyTorsoGeo(sq, {
      rx: sq.sp === 'duck' ? 0.51 : 0.54,
      rz: 0.49,
      bellyCol: sq.sp === 'panda' ? null : belly,
      backCol: sq.sp === 'duck' ? lerpColor(sq.col, '#ffd166', 0.3) : null
    }),
    disposeGeo: true
  });
  if (sq.sp === 'bear' || sq.sp === 'panda') {
    const earCol = sq.sp === 'panda' ? sq.acc : sq.col;
    const earIn = sq.sp === 'panda' ? sq.acc : belly;
    addArms(parts, sq.sp === 'panda' ? sq.acc : sq.col, earCol);
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.SphereGeometry(0.165, 12, 10), pos: [s * 0.36, 0.98, -0.02], scale: [1, 1, 0.56], color: earCol, disposeGeo: true });
      parts.push({ geo: new THREE.SphereGeometry(0.095, 10, 8), pos: [s * 0.36, 0.98, 0.032], scale: [1, 1, 0.48], color: earIn, disposeGeo: true });
      if (sq.sp === 'panda') parts.push({ geo: new THREE.SphereGeometry(0.135, 12, 10), pos: [s * 0.21, 0.62, 0.44], rot: [0, s * 0.22, s * -0.25], scale: [1.05, 1.25, 0.36], color: sq.acc, disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.135, 12, 10), pos: [0, 0.53, 0.46], scale: [1.2, 0.85, 0.55], color: belly, disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.048, 10, 8), pos: [0, 0.57, 0.535], scale: [1.2, 0.8, 0.7], color: '#24142c', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.13, 10, 8), pos: [0, 0.28, -0.50], color: earCol, disposeGeo: true });
  } else {
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.SphereGeometry(0.175, 12, 10), pos: [s * 0.52, 0.54, -0.02], rot: [0, 0, s * -0.45], scale: [0.42, 1.0, 0.82], color: sq.col, disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.155, 14, 10), pos: [0, 0.53, 0.52], scale: [1.35, 0.58, 1.05], color: '#ff9f1c', disposeGeo: true });
  }
}

function addOctoSealNarwhalBody(parts, sq) {
  const belly = lerpColor(sq.col, '#ffffff', 0.68);
  if (sq.sp === 'octo') {
    parts.push({
      geo: makeSquishyTorsoGeo(sq, { rx: 0.52, rz: 0.52, yMin: 0.20, yMax: 1.06, p: 2.45, bellyCol: lerpColor(sq.col, '#ffffff', 0.35) }),
      disposeGeo: true
    });
    for (let i = 0; i < 8; i++) {
      if (i === 1 || i === 3) continue;
      const a = (i / 8) * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
      parts.push(...makeTubeArc([[ca * 0.28, 0.26, sa * 0.28], [ca * 0.52, 0.10, sa * 0.52], [ca * 0.70, 0.14, sa * 0.70]], 0.10, sq.col));
      parts.push({ geo: new THREE.SphereGeometry(0.10, 10, 8), pos: [ca * 0.71, 0.145, sa * 0.71], color: sq.acc, disposeGeo: true });
    }
    parts.push({ geo: new THREE.TorusGeometry(0.048, 0.018, 6, 12), pos: [0, 0.51, 0.50], color: sq.acc, disposeGeo: true });
  } else {
    // Sleek lofted marine torpedo body with crisp underbelly
    const rings = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const z = lerp(-0.68, 0.60, t);
      const cap = Math.sin(Math.pow(t, 0.72) * Math.PI);
      rings.push({ z, rx: Math.max(0.002, 0.52 * cap), ry: Math.max(0.002, 0.45 * cap), yCtr: lerp(0.36, 0.52, t) });
    }
    parts.push({
      geo: makeColoredLoftGeo(rings, 24, (ring, t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const [sx, sy] = squircle(ca, sa, 2.6);
        return [sx * ring.rx, ring.yCtr + sy * ring.ry, ring.z, sy < -0.18 && t > 0.15 ? belly : sq.col];
      }),
      disposeGeo: true
    });
    for (const s of [-1, 1]) {
      const tailRot = sq.sp === 'seal' ? [0, s * 0.45, 0] : [0.3, s * 0.45, 0];
      const tailPos = sq.sp === 'seal' ? [s * 0.16, 0.14, -0.68] : [s * 0.15, 0.42, -0.72];
      const tailScale = sq.sp === 'seal' ? [0.8, 0.35, 1.3] : [1.05, 0.28, 1.2];
      parts.push({ geo: new THREE.SphereGeometry(sq.sp === 'seal' ? 0.14 : 0.18, 10, 8), pos: tailPos, rot: tailRot, scale: tailScale, color: sq.acc, disposeGeo: true });
    }
    if (sq.sp === 'seal') parts.push({ geo: new THREE.SphereGeometry(0.042, 8, 8), pos: [0, 0.52, 0.59], color: '#4a2c1d', disposeGeo: true });
  }
}

function addUnicornFoxAxolotlBody(parts, sq) {
  const belly = lerpColor(sq.col, '#ffffff', 0.68);
  const darkCol = lerpColor(sq.col, sq.acc, 0.35);
  parts.push({
    geo: makeSquishyTorsoGeo(sq, {
      rx: 0.53,
      rz: 0.49,
      bellyCol: belly,
      backCol: sq.sp === 'fox' ? darkCol : null
    }),
    disposeGeo: true
  });
  addArms(parts, sq.col, sq.sp === 'fox' ? '#24142c' : belly);
  if (sq.sp === 'unicorn') {
    for (const s of [-1, 1]) parts.push({ geo: new THREE.ConeGeometry(0.12, 0.26, 6), pos: [s * 0.28, 1.04, 0.04], rot: [0.1, 0, s * -0.3], color: sq.col, disposeGeo: true });
    ['#ff85a1', '#ffd166', '#72efdd', '#c77dff'].forEach((c, idx) => {
      parts.push({ geo: new THREE.SphereGeometry(0.125 - idx * 0.01, 10, 8), pos: [0, 1.04 - idx * 0.16, -0.14 - idx * 0.14], color: c, disposeGeo: true });
    });
  } else if (sq.sp === 'fox') {
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.ConeGeometry(0.19, 0.42, 4), pos: [s * 0.30, 1.08, 0], rot: [0, 0.78, s * -0.32], color: sq.col, disposeGeo: true });
      parts.push({ geo: new THREE.ConeGeometry(0.11, 0.26, 4), pos: [s * 0.29, 1.06, 0.05], rot: [0, 0.78, s * -0.32], color: '#72efdd', disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.145, 12, 10), pos: [0, 0.52, 0.46], scale: [1.15, 0.78, 0.9], color: belly, disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.045, 8, 8), pos: [0, 0.56, 0.57], color: '#24142c', disposeGeo: true });
    parts.push(...makeTubeArc([[0, 0.28, -0.44], [0.22, 0.48, -0.76], [0.30, 0.76, -0.68]], 0.16, sq.col));
    parts.push({ geo: new THREE.SphereGeometry(0.17, 12, 10), pos: [0.30, 0.78, -0.66], color: '#72efdd', disposeGeo: true });
  } else {
    for (const s of [-1, 1]) {
      for (let g = -1; g <= 1; g++) parts.push(...makeTubeArc([[s * 0.48, 0.62 + g * 0.10, 0], [s * 0.76, 0.67 + g * 0.16, -0.06]], 0.038, '#ff4d88'));
    }
    parts.push(...makeTubeArc([[0, 0.26, -0.44], [0.12, 0.40, -0.80]], 0.10, sq.col));
  }
}

function buildFootGeo(sq, side) {
  const parts = [];
  if (sq.sp === 'duck') {
    parts.push({ geo: new THREE.SphereGeometry(0.17, 12, 8), pos: [0, -0.06, 0.10], scale: [1.1, 0.34, 1.4], color: '#ff9f1c', disposeGeo: true });
  } else if (sq.sp === 'octo') {
    const a = (side < 0 ? 3 / 8 : 1 / 8) * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
    const ox = -side * 0.22, oz = -0.14;
    parts.push(...makeTubeArc([[ox + ca * 0.28, 0.14, oz + sa * 0.28], [ox + ca * 0.52, -0.02, oz + sa * 0.52], [ox + ca * 0.70, 0.02, oz + sa * 0.70]], 0.105, sq.col));
    parts.push({ geo: new THREE.SphereGeometry(0.105, 10, 8), pos: [ox + ca * 0.71, 0.025, oz + sa * 0.71], color: sq.acc, disposeGeo: true });
  } else if (sq.sp === 'seal' || sq.sp === 'narwhal') {
    parts.push({ geo: new THREE.SphereGeometry(0.19, 12, 8), pos: [side * 0.14, 0.0, 0.08], rot: [0, side * -0.35, side * -0.16], scale: [1.18, 0.36, 0.75], color: sq.acc, disposeGeo: true });
  } else {
    const footCol = sq.sp === 'axolotl' ? '#ff8fab' : (sq.sp === 'bear' || sq.sp === 'panda' ? sq.acc : lerpColor(sq.col, sq.acc, 0.35));
    const pawRings = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const cap = Math.sin(Math.pow(t, 0.7) * Math.PI);
      pawRings.push({ y: lerp(-0.10, 0.02, t), rx: Math.max(0.002, 0.145 * cap), rz: Math.max(0.002, 0.18 * cap) });
    }
    parts.push({
      geo: makeColoredLoftGeo(pawRings, 12, (ring, _t, a) => {
        const [sx, sz] = squircle(Math.cos(a), Math.sin(a), 2.4);
        return [sx * ring.rx, ring.y, 0.08 + sz * ring.rz, footCol];
      }),
      disposeGeo: true
    });
  }
  return mergeVertexParts(parts);
}

function buildFaceExprGeos(sq) {
  const o = getFaceMetrics(sq);
  const openParts = [], closedParts = [];
  for (const s of [-1, 1]) {
    const x = s * o.eyeX;
    openParts.push(...makeAnimeEyeParts({
      side: s,
      pos: [x, o.eyeY, o.eyeZ],
      rot: [0, s * 0.24, 0],
      size: 0.082,
      irisCol: sq.acc || '#4a2c6a',
      lashes: (sq.sp === 'cat' || sq.sp === 'bunny' || sq.sp === 'unicorn') ? 2 : 0
    }));
    closedParts.push(...makeTubeArc([[x - 0.065, o.eyeY - 0.01, o.eyeZ + 0.025], [x, o.eyeY + 0.032, o.eyeZ + 0.042], [x + 0.065, o.eyeY - 0.01, o.eyeZ + 0.025]], 0.017, '#24142c'));
  }
  const singParts = [
    { geo: new THREE.SphereGeometry(0.055, 10, 8), pos: [0, o.mouthY - 0.01, o.mouthZ], scale: [0.95, 1.18, 0.55], color: '#6d1d44', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.036, 8, 6), pos: [0, o.mouthY - 0.03, o.mouthZ + 0.016], scale: [0.9, 0.65, 0.5], color: '#ff70a6', disposeGeo: true }
  ];
  return {
    eyesOpenGeo: mergeVertexParts(openParts),
    eyesClosedGeo: mergeVertexParts(closedParts),
    singMouthGeo: mergeVertexParts(singParts)
  };
}

function addTopperCatBunnyFrogBear(parts, sq) {
  if (sq.sp === 'cat') {
    parts.push({ geo: new THREE.SphereGeometry(0.18, 14, 12), pos: [0, 1.13, 0.04], scale: [1.0, 1.18, 1.0], color: '#ff3366', disposeGeo: true });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      parts.push({ geo: new THREE.ConeGeometry(0.055, 0.15, 4), pos: [Math.cos(a) * 0.08, 1.31, 0.04 + Math.sin(a) * 0.08], rot: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1], color: '#38b000', disposeGeo: true });
      parts.push({ geo: new THREE.SphereGeometry(0.018, 6, 6), pos: [Math.cos(a + 0.3) * 0.165, 1.12 + (k % 2) * 0.06, 0.04 + Math.sin(a + 0.3) * 0.165], color: '#fff3b0', disposeGeo: true });
    }
  } else if (sq.sp === 'bunny') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      parts.push({ geo: new THREE.SphereGeometry(0.072, 8, 6), pos: [-0.08 + Math.cos(a) * 0.085, 1.06 + Math.sin(a) * 0.03, 0.12 + Math.sin(a) * 0.07], scale: [1, 0.6, 1], color: '#ff8fab', disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.052, 8, 8), pos: [-0.08, 1.08, 0.14], color: '#ffd166', disposeGeo: true });
  } else if (sq.sp === 'frog') {
    parts.push({ geo: new THREE.CylinderGeometry(0.24, 0.23, 0.04, 16), pos: [0, 1.08, -0.02], rot: [0.12, 0, -0.1], color: '#38b000', disposeGeo: true });
  } else {
    for (const [ox, oy, oz] of [[-0.07, 1.07, 0.06], [0.07, 1.07, 0.06], [0, 1.14, 0.06]]) {
      parts.push({ geo: new THREE.SphereGeometry(0.075, 10, 8), pos: [ox, oy, oz], color: '#9d4edd', disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.055, 8, 6), pos: [0.08, 1.17, 0.08], scale: [1.3, 0.35, 0.7], color: '#52b788', disposeGeo: true });
  }
}

function addTopperOther(parts, sq) {
  if (sq.sp === 'panda') {
    for (const s of [-1, 1]) parts.push({ geo: new THREE.SphereGeometry(0.085, 10, 8), pos: [s * 0.10, 1.06, 0.06], scale: [1.1, 0.85, 0.65], color: '#ff70a6', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.055, 8, 8), pos: [0, 1.06, 0.08], color: '#ffd166', disposeGeo: true });
  } else if (sq.sp === 'duck') {
    for (let i = -1; i <= 1; i++) parts.push({ geo: new THREE.SphereGeometry(0.075, 10, 8), pos: [i * 0.05, 1.08 + (1 - Math.abs(i)) * 0.05, 0], scale: [0.7, 1.4, 0.7], color: '#fff3b0', disposeGeo: true });
  } else if (sq.sp === 'octo') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      parts.push({ geo: new THREE.ConeGeometry(0.045, 0.12, 4), pos: [Math.cos(a) * 0.05, 1.12, 0.06 + Math.sin(a) * 0.05], rot: [Math.PI / 2, a, 0], color: '#ff70a6', disposeGeo: true });
    }
  } else if (sq.sp === 'seal') {
    parts.push({ geo: new THREE.SphereGeometry(0.13, 14, 12), pos: [0, 1.03, 0.04], scale: [0.95, 1.25, 0.95], color: '#ffd166', disposeGeo: true });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      parts.push({ geo: new THREE.ConeGeometry(0.055, 0.24, 4), pos: [Math.cos(a) * 0.05, 1.24, 0.04 + Math.sin(a) * 0.05], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], color: '#38b000', disposeGeo: true });
    }
  } else if (sq.sp === 'narwhal' || sq.sp === 'unicorn') {
    parts.push({ geo: makeTwistedHornGeo(sq.sp === 'narwhal' ? 0.42 : 0.38, 0.082), pos: [0, sq.sp === 'narwhal' ? 0.90 : 1.02, sq.sp === 'narwhal' ? 0.24 : 0.16], rot: [sq.sp === 'narwhal' ? 0.42 : 0.22, 0, 0], color: '#ffd166', disposeGeo: true });
  } else if (sq.sp === 'fox') {
    parts.push({ geo: new THREE.OctahedronGeometry(0.11, 0), pos: [0, 1.10, 0.10], scale: [1, 1.2, 0.65], color: '#72efdd', disposeGeo: true });
  } else {
    parts.push({ geo: new THREE.TorusGeometry(0.22, 0.032, 8, 18), pos: [0, 1.03, 0.02], rot: [Math.PI / 2, 0, 0], color: '#ffd166', disposeGeo: true });
    for (let p = 0; p < 5; p++) {
      const pa = ((p - 2) / 5) * Math.PI * 1.1, pkH = p === 2 ? 0.18 : 0.11;
      parts.push({ geo: new THREE.ConeGeometry(0.045, pkH, 5), pos: [Math.sin(pa) * 0.21, 1.05 + pkH * 0.5, Math.cos(pa) * 0.21 + 0.02], color: '#ffd166', disposeGeo: true });
    }
    parts.push({ geo: makeHeartShapeGeo(0.05, 0.02), pos: [0, 1.11, 0.23], color: '#ff3366', disposeGeo: true });
  }
}

function buildNativeTopperGeo(sq) {
  const parts = [];
  if (['cat', 'bunny', 'frog', 'bear'].includes(sq.sp)) addTopperCatBunnyFrogBear(parts, sq);
  else addTopperOther(parts, sq);
  return mergeVertexParts(parts);
}

function getSquishyRigGeos(sqIndex) {
  if (_geoCache.has(sqIndex)) return _geoCache.get(sqIndex);
  const sq = SQUISHIES[sqIndex] || SQUISHIES[0];
  const bodyParts = [];
  if (sq.sp === 'cat' || sq.sp === 'bunny' || sq.sp === 'frog') addCatBunnyFrogBody(bodyParts, sq);
  else if (sq.sp === 'bear' || sq.sp === 'panda' || sq.sp === 'duck') addBearPandaDuckBody(bodyParts, sq);
  else if (sq.sp === 'octo' || sq.sp === 'seal' || sq.sp === 'narwhal') addOctoSealNarwhalBody(bodyParts, sq);
  else addUnicornFoxAxolotlBody(bodyParts, sq);
  addCheeksAndMouth(bodyParts, getFaceMetrics(sq));

  const bodyGeo = mergeVertexParts(bodyParts);
  const footLGeo = buildFootGeo(sq, -1);
  const footRGeo = buildFootGeo(sq, 1);
  const topperGeo = buildNativeTopperGeo(sq);
  const footX = sq.sp === 'seal' || sq.sp === 'narwhal' ? 0.34 : 0.22;
  const npcBodyGeo = mergeVertexParts([{ geo: bodyGeo }, { geo: topperGeo }]);
  const feetPairGeo = mergeVertexParts([{ geo: footLGeo, pos: [-footX, 0, 0.06] }, { geo: footRGeo, pos: [footX, 0, 0.06] }]);

  const geos = {
    bodyGeo, footLGeo, footRGeo, topperGeo, npcBodyGeo, feetPairGeo,
    ...buildFaceExprGeos(sq)
  };
  _geoCache.set(sqIndex, geos);
  return geos;
}

function assembleSquishyRig(sqIndex, includeHats = false) {
  const { bodyMat, eyeMat, hatMat } = getSharedMaterials();
  const g = getSquishyRigGeos(sqIndex);
  const sq = SQUISHIES[sqIndex] || SQUISHIES[0];
  const spec = CHAR_SPECS[`sq_${sqIndex}`] || CHAR_SPECS.sq_0;
  const group = new THREE.Group();
  const squashPivot = new THREE.Group();
  const footY = sq.sp === 'seal' || sq.sp === 'narwhal' ? 0.16 : 0.12;
  const footX = sq.sp === 'seal' || sq.sp === 'narwhal' ? 0.34 : 0.22;

  const bodyMesh = new THREE.Mesh(includeHats ? g.bodyGeo : g.npcBodyGeo, bodyMat);
  bodyMesh.castShadow = includeHats;
  bodyMesh.receiveShadow = true;

  const feetL = new THREE.Mesh(includeHats ? g.footLGeo : g.feetPairGeo, bodyMat);
  feetL.position.set(includeHats ? -footX : 0, footY, includeHats ? 0.06 : 0);
  feetL.castShadow = false;
  let feetR = null, nativeTopper = null;
  if (includeHats) {
    feetR = new THREE.Mesh(g.footRGeo, bodyMat);
    feetR.position.set(footX, footY, 0.06);
    feetR.castShadow = false;
    nativeTopper = new THREE.Mesh(g.topperGeo, bodyMat);
    nativeTopper.castShadow = false;
  }

  const eyesOpen = new THREE.Mesh(g.eyesOpenGeo, eyeMat);
  const eyesClosed = new THREE.Mesh(g.eyesClosedGeo, eyeMat);
  const singMouth = new THREE.Mesh(g.singMouthGeo, eyeMat);
  eyesClosed.visible = singMouth.visible = false;
  eyesOpen.castShadow = eyesClosed.castShadow = singMouth.castShadow = false;

  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(...(spec.hatOffset || [0, 1.05, 0]));
  let hatMeshes = {}, axolotlGills = [];
  if (includeHats) {
    const built = buildRigHats(hatAnchor, hatMat);
    hatMeshes = built.hatMeshes; axolotlGills = built.axolotlGills;
    for (const m of Object.values(hatMeshes)) { m.visible = false; m.castShadow = false; }
  }

  squashPivot.add(bodyMesh, feetL, eyesOpen, eyesClosed, singMouth, hatAnchor);
  if (feetR) squashPivot.add(feetR);
  if (nativeTopper) squashPivot.add(nativeTopper);
  group.add(squashPivot);
  return {
    sq, group, sp: group, squashPivot,
    bodyMesh, mesh: bodyMesh, feetL, feetR,
    eyesOpen, eyesClosed, singMouth, nativeTopper,
    hatAnchor, hatMeshes, axolotlGills,
    _skipMeshes: [feetL, feetR, eyesOpen, eyesClosed, singMouth, nativeTopper, ...axolotlGills].filter(Boolean)
  };
}

function makeContactShadow() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(24,10,42,0.48)');
  g.addColorStop(0.65, 'rgba(24,10,42,0.18)');
  g.addColorStop(1, 'rgba(24,10,42,0)');
  cx.fillStyle = g; cx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
  );
  m.renderOrder = 1;
  return m;
}

function applyHatToRig(rig, hatId) {
  const showUniversal = Boolean(hatId && COSMETICS.hat.some(h => h.id === hatId));
  rig.nativeTopper.visible = !showUniversal;
  for (const [id, mesh] of Object.entries(rig.hatMeshes)) mesh.visible = showUniversal && (id === hatId);
  for (const g of rig.axolotlGills) g.visible = showUniversal && (hatId === 'axolotl');
}

function applyGaitPose(rig, spec, P, t, inWater) {
  const wAmp = P.slideT > 0 ? 0 : clamp((P.spd || 0) / 10, 0, 1);
  const ph = P.wPh || 0;
  let bobY = 0, rollZ = 0, pitchX = 0, footL = 0, footR = 0;

  if (P.slideT > 0) {
    pitchX = 0.28;
    footL = 0.55;
    footR = 0.55;
  } else if (inWater) {
    bobY = Math.sin(t * 3.4) * 0.04;
    pitchX = spec.gait === 'slide' ? 0.16 : -0.06;
    footL = Math.sin(t * 9) * 0.48;
    footR = -footL;
  } else if (!P.grounded) {
    pitchX = clamp(-(P.vy || 0) * 0.025, -0.30, 0.26);
    footL = -0.35;
    footR = 0.35;
  } else if (spec.gait === 'hop') {
    bobY = Math.abs(Math.sin(ph)) * 0.24 * wAmp;
    footL = footR = Math.sin(ph) * 0.45 * wAmp;
    pitchX = Math.cos(ph) * 0.12 * wAmp;
  } else if (spec.gait === 'waddle') {
    bobY = Math.abs(Math.sin(ph)) * 0.08 * wAmp;
    rollZ = Math.sin(ph) * 0.17 * wAmp;
    footL = Math.sin(ph) * 0.55 * wAmp;
    footR = -footL;
  } else if (spec.gait === 'float') {
    bobY = 0.12 + Math.sin(t * 3.6) * 0.07;
    pitchX = wAmp * 0.18;
    footL = Math.sin(t * 5.2) * 0.28;
    footR = -footL;
  } else if (spec.gait === 'gallop' || spec.gait === 'pounce') {
    bobY = Math.abs(Math.sin(ph * 1.15)) * 0.16 * wAmp;
    pitchX = Math.sin(ph) * 0.14 * wAmp + 0.08 * wAmp;
    footL = Math.sin(ph) * 0.65 * wAmp;
    footR = Math.sin(ph + 0.6) * 0.65 * wAmp;
  } else {
    bobY = Math.abs(Math.sin(ph)) * 0.10 * wAmp;
    rollZ = Math.sin(ph) * 0.07 * wAmp;
    footL = Math.sin(ph) * 0.55 * wAmp;
    footR = -footL;
  }

  const idleBreath = Math.sin(t * 2.8) * 0.02;
  rig.squashPivot.position.y = bobY;
  rig.squashPivot.rotation.set(pitchX, 0, rollZ);
  rig.squashPivot.scale.set((P.sx || 1) + idleBreath * 0.5, (P.sy || 1) - idleBreath * 0.4, (P.sx || 1) + idleBreath * 0.5);
  rig.feetL.rotation.x = footL;
  rig.feetR.rotation.x = footR;
}

export function createPlayableSquishy3D(scene, app) {
  const rig = assembleSquishyRig(0, true);
  const shadow = makeContactShadow();
  rig.group.visible = false;
  shadow.visible = false;
  scene.add(rig.group, shadow);

  const playable = {
    ...rig, shadow, activeIndex: 0, _yaw: 0, _prevT: NaN, _lastHat: null, _popT: 0,
    setSpecies(idx) {
      const i = clamp(Math.floor(idx), 0, SQUISHIES.length - 1);
      if (i === playable.activeIndex) return;
      playable.activeIndex = i;
      const g = getSquishyRigGeos(i);
      const sq = SQUISHIES[i];
      const spec = CHAR_SPECS[`sq_${i}`] || CHAR_SPECS.sq_0;
      playable.bodyMesh.geometry = g.bodyGeo;
      playable.feetL.geometry = g.footLGeo;
      playable.feetR.geometry = g.footRGeo;
      playable.eyesOpen.geometry = g.eyesOpenGeo;
      playable.eyesClosed.geometry = g.eyesClosedGeo;
      playable.singMouth.geometry = g.singMouthGeo;
      playable.nativeTopper.geometry = g.topperGeo;
      const fx = sq.sp === 'seal' || sq.sp === 'narwhal' ? 0.34 : 0.22;
      const fy = sq.sp === 'seal' || sq.sp === 'narwhal' ? 0.16 : 0.12;
      playable.feetL.position.set(-fx, fy, 0.06);
      playable.feetR.position.set(fx, fy, 0.06);
      playable.hatAnchor.position.set(...(spec.hatOffset || [0, 1.05, 0]));
    },
    setCosmetics(eq) {
      const hatId = eq?.hat || app.P?.eq?.hat || 'yuzu';
      if (hatId !== playable._lastHat) {
        playable._lastHat = hatId;
        playable._popT = 0.24;
      }
      applyHatToRig(playable, hatId);
    },
    meshes: [rig.bodyMesh, rig.feetL, rig.feetR, rig.eyesOpen, rig.eyesClosed, rig.singMouth, rig.nativeTopper]
  };

  const skipMeshes = [
    shadow, rig.eyesOpen, rig.eyesClosed, rig.singMouth, rig.feetL, rig.feetR,
    rig.nativeTopper, ...Object.values(rig.hatMeshes || {}), ...rig.axolotlGills
  ].filter(Boolean);
  playable.skipMeshes = skipMeshes;
  if (app.World) {
    if (!Array.isArray(app.World.reflectionSkipMeshes)) app.World.reflectionSkipMeshes = [];
    app.World.reflectionSkipMeshes.push(...skipMeshes);
  }
  app.PlayableSquishy3D = playable;
  return playable;
}

function updatePlayableFaceAndShadow(rig, spec, P, app, t, showcase, inFloat, visualY, chonky, baseFloor) {
  const singing = !showcase && P.singT > 0;
  const blink = (((t + 1.1) % 3.9) + 3.9) % 3.9 > 3.76;
  const closed = (!showcase && Boolean(P.zen)) || singing || blink;
  rig.eyesOpen.visible = !closed;
  rig.eyesClosed.visible = closed;
  rig.singMouth.visible = singing;
  if (singing) rig.singMouth.scale.setScalar(1 + Math.sin(t * 24) * 0.16);

  const hatOff = spec.hatOffset || [0, 1.05, 0];
  rig.hatAnchor.position.y = hatOff[1] + clamp((P.hatBob || 0) * 0.02, -0.02, 0.12);
  rig.hatAnchor.rotation.z = clamp((P.hatTilt || 0) * 0.6, -0.22, 0.22);

  const isGlam = app.state === 'glam';
  const shY = isGlam ? 180.365 : (Math.max(baseFloor, P.inSpa ? 0.42 : WATER_Y) + 0.025);
  rig.shadow.position.set(isGlam ? 0 : P.x, shY, isGlam ? 0 : P.z);
  const hAbove = Math.max(0, visualY - shY);
  rig.shadow.scale.setScalar(clamp((1 - hAbove * 0.08) * chonky, 0.4, 1.8));
  rig.shadow.material.opacity = inFloat ? 0.35 : clamp(0.86 - hAbove * 0.06, 0.3, 0.86);
}

export function updatePlayableSquishy3D(t, app) {
  const rig = app.PlayableSquishy3D;
  if (!rig) return;
  const { G, P, state } = app;
  const active = G?.activeChar || 'capy';
  const idx = active.startsWith('sq_') ? parseInt(active.slice(3), 10) : -1;
  if (idx < 0 || idx >= SQUISHIES.length) {
    rig.group.visible = false;
    rig.shadow.visible = false;
    return;
  }
  rig.setSpecies(idx);
  rig.setCosmetics(app.UI?.previewEq || P.eq);
  rig.group.visible = rig.shadow.visible = true;

  const spec = CHAR_SPECS[active] || CHAR_SPECS.sq_0;
  const rawDt = Number.isFinite(rig._prevT) ? t - rig._prevT : 1;
  const snap = !Number.isFinite(rig._prevT) || Math.abs(rawDt) > 0.4;
  const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
  rig._prevT = t;

  const isGlam = state === 'glam';
  const showcase = isGlam || state === 'name';
  const inSpaFloat = !showcase && Boolean(P.inSpa && P.vy <= 0.2 && P.y <= 0.46);
  const inWaterFloat = !showcase && Boolean(!inSpaFloat && P.inWater && P.vy <= 0.2 && P.y <= WATER_Y + 0.16);
  const baseFloor = isGlam ? 180.34 : (P.supportY ?? app.surfaceY(P.x, P.z));
  const visualY = showcase ? baseFloor : (inSpaFloat ? 0.42 + (spec.submergeY ?? -0.28) : (inWaterFloat ? WATER_Y + (spec.submergeY ?? -0.28) : P.y));

  rig.group.position.set(isGlam ? 0 : P.x, visualY, isGlam ? 0 : P.z);
  const targetYaw = isGlam ? 0 : (Math.PI / 2 - (P.ang || 0));
  const diff = Math.atan2(Math.sin(targetYaw - rig._yaw), Math.cos(targetYaw - rig._yaw));
  rig._yaw = snap ? targetYaw : rig._yaw + diff * clamp(dt * 12, 0, 1);
  rig.group.rotation.y = rig._yaw;

  const chonkyOn = P.chonkyT > 0 || G?.chonkyT > 0 || app.Arcade?.buffs?.chonkyT > 0;
  const chonky = chonkyOn ? 1.55 : (app.Player3D?.group?.scale?.x || 1);
  rig.group.scale.setScalar(chonky);
  applyGaitPose(rig, spec, P, t, inSpaFloat || inWaterFloat);
  if (rig._popT > 0) {
    rig._popT = Math.max(0, rig._popT - dt);
    rig.squashPivot.scale.multiplyScalar(1 + Math.sin((rig._popT / 0.24) * Math.PI) * 0.14);
  }
  updatePlayableFaceAndShadow(rig, spec, P, app, t, showcase, inSpaFloat || inWaterFloat, visualY, chonky, baseFloor);
}

export function createSquishies3D(parentGroup, App) {
  const { G, P } = App;
  const skipBucket = [];
  const res = SQUISHIES.map((sq, i) => {
    const rig = assembleSquishyRig(i, false);
    const rescued = Boolean(G.squishies[i]);
    const isPlayingThis = G.activeChar === `sq_${i}`;
    let gx, gz;
    if (rescued) {
      const a = (i / 12) * TAU; gx = Math.cos(a) * 14; gz = Math.sin(a) * 14;
      rig.group.position.set(gx, App.surfaceY(gx, gz), gz);
      rig.group.rotation.y = Math.atan2(-gx, -gz);
    } else {
      gx = sq.x; gz = i === 11 ? -113 : sq.z;
      rig.group.position.set(gx, Math.max(App.surfaceY(gx, gz), WATER_Y - 0.12), gz);
    }
    rig.group.visible = !isPlayingThis && dist2(P.x, P.z, gx, gz) <= 165;
    parentGroup.add(rig.group);
    skipBucket.push(...rig._skipMeshes);
    return { ...rig, _yaw: rig.group.rotation.y, _prevT: NaN };
  });
  if (App.World) {
    if (!Array.isArray(App.World.reflectionSkipMeshes)) App.World.reflectionSkipMeshes = [];
    App.World.reflectionSkipMeshes.push(...skipBucket);
    App.World.squishySkipMeshes = skipBucket;
  }
  return res;
}

export function updateSquishies3D(t, App) {
  const list = App.World?.squishes3D;
  if (!list?.length) return;
  const { G, P } = App;
  for (let i = 0; i < list.length; i++) {
    const sqObj = list[i], sq = sqObj.sq;
    if (G.activeChar === `sq_${i}`) { sqObj.group.visible = false; continue; }

    let gx, gz, gy;
    if (G.squishies[i]) {
      const a = (i / 12) * TAU; gx = Math.cos(a) * 14; gz = Math.sin(a) * 14;
      gy = App.surfaceY(gx, gz);
    } else {
      gx = sq.x; gz = i === 11 ? -113 : sq.z;
      gy = Math.max(App.surfaceY(gx, gz), WATER_Y - 0.12);
    }
    if (dist2(P.x, P.z, gx, gz) > 165) { sqObj.group.visible = false; continue; }
    sqObj.group.visible = true;
    sqObj.group.position.set(gx, gy, gz);

    const rawDt = Number.isFinite(sqObj._prevT) ? t - sqObj._prevT : 1;
    const snap = !Number.isFinite(sqObj._prevT) || Math.abs(rawDt) > 0.4;
    const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
    sqObj._prevT = t;

    const targetYaw = dist2(P.x, P.z, gx, gz) < 16 ? Math.atan2(P.x - gx, P.z - gz) : (G.squishies[i] ? Math.atan2(-gx, -gz) : 0);
    const diff = Math.atan2(Math.sin(targetYaw - sqObj._yaw), Math.cos(targetYaw - sqObj._yaw));
    sqObj._yaw = snap ? targetYaw : sqObj._yaw + diff * clamp(dt * 7, 0, 1);
    sqObj.group.rotation.y = sqObj._yaw;

    const hop = G.squishies[i] ? Math.abs(Math.sin(t * 3.8 + i)) * 0.24 : Math.sin(t * 2.4 + i) * 0.08 + 0.12;
    const sqW = Math.sin(t * 7.6 + i * 2) * (G.squishies[i] ? 0.085 : 0.04);
    sqObj.squashPivot.position.y = hop;
    sqObj.squashPivot.scale.set(1 + sqW, 1 - sqW * 0.85, 1 + sqW);
    const ft = Math.sin(t * 3.8 + i) * 0.25;
    sqObj.feetL.rotation.x = ft;
    if (sqObj.feetR) sqObj.feetR.rotation.x = -ft;

    const blink = (((t + 0.9 + i * 0.77) % 4.2) + 4.2) % 4.2 > 4.06;
    const sleepy = !G.squishies[i] && Math.sin(t * 1.4 + i) > 0.35;
    sqObj.eyesOpen.visible = !(blink || sleepy);
    sqObj.eyesClosed.visible = blink || sleepy;
  }
}
