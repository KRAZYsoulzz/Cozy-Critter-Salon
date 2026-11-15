// ============================================================================
// ARTICULATED 3D AXOLOTL NPCS (LOTTIE, MIMI, PIP, SUNNY) + SHARED MESH HELPERS
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, lerpColor, dist2, TAU } from './config.js';
import { makeFurBumpTex } from './capybara3d-parts.js';
import {
  NECK_POS, BODY_Y, HAT_POS, makeCapyV2PaletteManager as makePlushPaletteManager,
  makeFaceGlamManager, buildFaceGlamGeometry, buildTorsoGeometry, buildHeadGeometry, buildEarGeometry,
  buildEyesClosedGeometry, applyCelRimShader, squircle, makeColoredLoftGeo, makeAnimeEyeParts
} from './capybara3d-v2.js';
import { buildRigHats } from './capybara3d-hats.js';

export const NPC_DEFS = [
  { id: 'lottie',  name: 'Lottie',  role: 'Spa Guardian Axolotl',      species: 'axolotl', x: 0,    z: 10,   col: '#ffafcc', gill: '#ff5d8f', wand: true,   pitch: 540 },
  { id: 'mimi',    name: 'Mimi',    role: 'Glam Makeover Stylist',     species: 'axolotl', x: -18,  z: -4,   col: '#e0aaff', gill: '#9d4edd', bow: true,    pitch: 610 },
  { id: 'pip',     name: 'Pip',     role: 'Slime Marsh Baby Wolf',     species: 'wolf',    x: -12,  z: 60,   col: '#95f2d9', gill: '#2ec4b6', pitch: 630 },
  { id: 'sunny',   name: 'Sunny',   role: 'Lagoon Lifeguard Walrus',   species: 'walrus',  x: 62,   z: -4,   col: '#e8a87c', gill: '#ff9f1c', shades: true, pitch: 420 },
  { id: 'kiki',    name: 'Kiki',    role: 'Waystone Explorer Baby Wolf', species: 'wolf',  x: -7.5, z: 17.5, col: '#bde0fe', gill: '#48cae4', pitch: 650 },
  { id: 'barnaby', name: 'Barnaby', role: 'Alpine Hot-Cocoa Walrus',   species: 'walrus',  x: 280,  z: -270, col: '#b08968', gill: '#f4a261', beanie: true, pitch: 390 },
  { id: 'luna',    name: 'Luna',    role: 'Emerald Forest Baby Wolf',  species: 'wolf',    x: -290, z: -30,  col: '#cdb4db', gill: '#9d4edd', pitch: 660 }
];

const _m4 = new THREE.Matrix4();
const _v3 = new THREE.Vector3();
const _q4 = new THREE.Quaternion();
const _e3 = new THREE.Euler();
const _s3 = new THREE.Vector3();
const _col = new THREE.Color();

export function smoothStep(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function prepMergedPart(part, withGlow) {
  const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
  if (part.pos || part.rot || part.scale) {
    _v3.set(...(part.pos || [0, 0, 0]));
    _e3.set(...(part.rot || [0, 0, 0]));
    _q4.setFromEuler(_e3);
    _s3.set(...(part.scale || [1, 1, 1]));
    _m4.compose(_v3, _q4, _s3);
    g.applyMatrix4(_m4);
  }
  const cnt = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  if (part.color !== undefined) {
    _col.set(part.color);
    const cols = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      cols[i * 3] = _col.r; cols[i * 3 + 1] = _col.g; cols[i * 3 + 2] = _col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  if (withGlow) {
    const glow = new Float32Array(cnt);
    if (part.glow) glow.fill(part.glow);
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  }
  return g;
}

export function mergeVertexParts(parts, opts = {}) {
  const withGlow = Boolean(opts.withGlow);
  const prepped = parts.map(p => prepMergedPart(p, withGlow));
  const merged = BufferGeometryUtils.mergeGeometries(prepped, false);
  for (const g of prepped) g.dispose();
  for (const p of parts) {
    if (p.disposeGeo) p.geo.dispose();
  }
  return merged;
}

export function addEmissiveGlowShader(mat) {
  mat.customProgramCacheKey = () => 'vertex_emissive_mult_v1';
  mat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * vGlow;\n#else\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;\n#endif');
  };
  return mat;
}

export function makeHeartShapeGeo(size = 0.08, depth = 0.03) {
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.7);
  s.bezierCurveTo(-size * 1.25, size * 0.15, -size * 0.65, size * 1.15, 0, size * 0.42);
  s.bezierCurveTo(size * 0.65, size * 1.15, size * 1.25, size * 0.15, 0, -size * 0.7);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: size * 0.12, bevelThickness: size * 0.12, bevelSegments: 2 });
}

export function makeStarShapeGeo(rOut = 0.08, rIn = 0.036, pts = 5, depth = 0.025) {
  const s = new THREE.Shape();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: rOut * 0.08, bevelThickness: rOut * 0.08, bevelSegments: 2 });
}

export function makeTubeArc(pts, r, color, glow = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : new THREE.Vector3(...p))));
  return [
    { geo: new THREE.TubeGeometry(curve, Math.max(8, pts.length * 3), r, 8, false), color, glow, disposeGeo: true },
    { geo: new THREE.SphereGeometry(r, 8, 6), pos: pts[0].isVector3 ? pts[0].toArray() : pts[0], color, glow, disposeGeo: true },
    { geo: new THREE.SphereGeometry(r, 8, 6), pos: pts[pts.length - 1].isVector3 ? pts[pts.length - 1].toArray() : pts[pts.length - 1], color, glow, disposeGeo: true }
  ];
}

function addWandParts(parts, colMain) {
  parts.push({ geo: new THREE.CapsuleGeometry(0.115, 0.28, 6, 10), pos: [0.43, 0.85, 0.18], rot: [-0.65, 0, -0.58], color: colMain, disposeGeo: true });
  parts.push({ geo: new THREE.CylinderGeometry(0.018, 0.025, 0.72, 8), pos: [0.55, 1.12, 0.25], rot: [0.22, 0, -0.22], color: '#ffd166', disposeGeo: true });
  parts.push({ geo: new THREE.TorusGeometry(0.06, 0.018, 6, 14), pos: [0.62, 1.44, 0.32], rot: [Math.PI / 2, 0, 0], color: '#ff9ebb', disposeGeo: true });
  parts.push({ geo: makeStarShapeGeo(0.155, 0.072, 5, 0.04), pos: [0.62, 1.49, 0.30], rot: [0, 0, -0.22], color: '#fff3b0', glow: 1.65, disposeGeo: true });
}

function makeNpcLimbGeo(rTop, rBot, h, bodyCol, sockCol, pawFwd = 0.06) {
  const rings = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const cap = (t < 0.14 ? Math.sin((t / 0.14) * Math.PI * 0.5) : 1) * (t > 0.88 ? Math.cos(((t - 0.88) / 0.12) * Math.PI * 0.5) : 1);
    const paw = smoothStep((t - 0.68) / 0.28);
    rings.push({
      y: lerp(h, 0.01, t),
      z: paw * pawFwd,
      rx: Math.max(0.002, lerp(rTop, rBot, t) * (1 + 0.16 * paw) * cap),
      rz: Math.max(0.002, lerp(rTop, rBot, t) * (1 + 0.42 * paw) * cap),
      col: t > 0.72 ? sockCol : bodyCol
    });
  }
  return makeColoredLoftGeo(rings, 14, (ring, _t, a) => {
    const [sx, sz] = squircle(Math.cos(a), Math.sin(a), 2.5);
    return [sx * ring.rx, ring.y, ring.z + sz * ring.rz, ring.col];
  });
}

function makeLoftedTorso(rings, mainCol, bellyCol, backCol, bellyAngle = 1.05, backAngle = 0.95) {
  return makeColoredLoftGeo(rings, 24, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const [sx, sz] = squircle(ca, sa, ring.p || 2.65);
    // Crisp Z-A color-blocking: front belly bib (+z: sa > 0) & optional dorsal saddle (-z: sa < 0)
    let hex = mainCol;
    if (bellyCol && sa > Math.cos(bellyAngle) && t > 0.14 && t < 0.88) hex = bellyCol;
    else if (backCol && sa < -Math.cos(backAngle) && t > 0.16 && t < 0.84) hex = backCol;
    return [sx * ring.rx, ring.y, ring.z + sz * ring.rz, hex];
  });
}

function buildAxolotlBodyGeo(n) {
  const belly = lerpColor(n.col, '#ffffff', 0.72);
  const footCol = lerpColor(n.col, n.gill, 0.28);
  const tailCol = lerpColor(n.gill, '#ffffff', 0.25);
  const torsoRings = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const cap = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const pear = 1 + 0.18 * Math.exp(-(((t - 0.34) / 0.22) ** 2));
    torsoRings.push({ y: lerp(0.14, 1.08, t), z: 0, rx: Math.max(0.002, 0.40 * cap * pear), rz: Math.max(0.002, 0.36 * cap * pear), p: 2.65 });
  }
  const parts = [
    { geo: makeLoftedTorso(torsoRings, n.col, belly, lerpColor(n.col, n.gill, 0.14), 0.88, 0.85), disposeGeo: true }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: makeNpcLimbGeo(0.115, 0.105, 0.32, n.col, footCol, 0.08), pos: [s * 0.20, 0.0, 0.03], disposeGeo: true });
    if (!(n.wand && s > 0)) {
      parts.push({ geo: makeNpcLimbGeo(0.105, 0.082, 0.36, n.col, footCol, 0.02), pos: [s * 0.38, 0.76, 0.08], rot: [0.32, 0, s * -0.58], disposeGeo: true });
    }
  }
  if (n.wand) addWandParts(parts, n.col);
  // Sculpted tapered axolotl tail with dorsal fin ridge
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.30, -0.24),
    new THREE.Vector3(0, 0.34, -0.58),
    new THREE.Vector3(0.08, 0.44, -0.86),
    new THREE.Vector3(0.14, 0.56, -1.08)
  ]);
  const tailRings = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const pt = tailCurve.getPoint(t);
    const r = lerp(0.17, 0.03, Math.pow(t, 0.85));
    tailRings.push({ pt, rx: r * 0.78, ry: r * 1.15, fin: Math.sin(t * Math.PI) * 0.14 });
  }
  parts.push({
    geo: makeColoredLoftGeo(tailRings, 14, (ring, _t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const finLift = sa > 0.35 ? ring.fin * Math.pow((sa - 0.35) / 0.65, 1.4) : 0;
      return [ring.pt.x + ca * ring.rx, ring.pt.y + sa * ring.ry + finLift, ring.pt.z, sa > 0.45 ? tailCol : n.col];
    }),
    disposeGeo: true
  });
  return mergeVertexParts(parts, { withGlow: true });
}

function buildWalrusBodyGeo(n) {
  const belly = lerpColor(n.col, '#fff5eb', 0.68);
  const darkCol = lerpColor(n.col, '#3d2418', 0.36);
  const torsoRings = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const cap = Math.sin(Math.pow(t, 0.68) * Math.PI);
    const chonk = 1 + 0.24 * Math.exp(-(((t - 0.28) / 0.22) ** 2));
    torsoRings.push({ y: lerp(0.08, 1.10, t), z: lerp(-0.04, 0.03, t), rx: Math.max(0.002, 0.50 * cap * chonk), rz: Math.max(0.002, 0.46 * cap * chonk), p: 2.55 });
  }
  const parts = [
    { geo: makeLoftedTorso(torsoRings, n.col, belly, darkCol, 0.92, 0.72), disposeGeo: true }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: makeNpcLimbGeo(0.15, 0.10, 0.48, n.col, darkCol, 0.04), pos: [s * 0.48, 0.80, 0.10], rot: [0.25, s * -0.25, s * -0.68], disposeGeo: true });
    parts.push({ geo: makeNpcLimbGeo(0.14, 0.15, 0.20, darkCol, darkCol, 0.16), pos: [s * 0.25, 0.0, 0.16], rot: [0, s * 0.26, 0], disposeGeo: true });
    parts.push({ geo: makeNpcLimbGeo(0.13, 0.14, 0.34, darkCol, darkCol, 0.04), pos: [s * 0.15, 0.14, -0.48], rot: [-1.32, s * -0.38, 0], disposeGeo: true });
  }
  if (n.beanie) {
    parts.push({ geo: new THREE.TorusGeometry(0.34, 0.065, 8, 20), pos: [0, 1.07, 0.05], rot: [Math.PI / 2, 0, 0], color: '#e63946', disposeGeo: true });
    parts.push({ geo: new THREE.BoxGeometry(0.15, 0.32, 0.06), pos: [0.22, 0.88, 0.24], rot: [-0.25, 0.3, -0.22], color: '#e63946', disposeGeo: true });
  }
  return mergeVertexParts(parts, { withGlow: true });
}

function buildWolfBodyGeo(n) {
  const belly = lerpColor(n.col, '#ffffff', 0.74);
  const sockCol = lerpColor(n.col, '#ffffff', 0.62);
  const darkCol = lerpColor(n.col, '#241b35', 0.30);
  const torsoRings = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const cap = Math.sin(Math.pow(t, 0.74) * Math.PI);
    const chest = 1 + 0.14 * Math.exp(-(((t - 0.68) / 0.22) ** 2));
    torsoRings.push({ y: lerp(0.14, 1.06, t), z: 0, rx: Math.max(0.002, 0.37 * cap * chest), rz: Math.max(0.002, 0.36 * cap * chest), p: 2.75 });
  }
  const parts = [
    { geo: makeLoftedTorso(torsoRings, n.col, belly, darkCol, 0.90, 0.80), disposeGeo: true }
  ];
  for (let i = -2; i <= 2; i++) {
    parts.push({ geo: new THREE.ConeGeometry(0.085, 0.19, 8), pos: [i * 0.11, 0.96 - Math.abs(i) * 0.02, 0.24 - Math.abs(i) * 0.04], rot: [2.45, i * -0.18, i * -0.22], color: belly, disposeGeo: true });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: makeNpcLimbGeo(0.11, 0.10, 0.32, n.col, sockCol, 0.07), pos: [s * 0.18, 0.0, 0.03], disposeGeo: true });
    parts.push({ geo: makeNpcLimbGeo(0.095, 0.08, 0.34, n.col, sockCol, 0.02), pos: [s * 0.36, 0.78, 0.08], rot: [0.34, 0, s * -0.48], disposeGeo: true });
  }
  // Lush lofted curved baby-wolf tail with cream tip
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.32, -0.26),
    new THREE.Vector3(0, 0.44, -0.58),
    new THREE.Vector3(0.06, 0.68, -0.82),
    new THREE.Vector3(0.10, 0.92, -0.88)
  ]);
  const tailRings = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const pt = tailCurve.getPoint(t);
    const bulge = Math.sin(Math.pow(t, 0.75) * Math.PI);
    tailRings.push({ pt, r: Math.max(0.005, 0.21 * bulge), col: t > 0.68 ? belly : (t < 0.25 ? darkCol : n.col) });
  }
  parts.push({
    geo: makeColoredLoftGeo(tailRings, 14, (ring, _t, a) => {
      const [sx, sy] = squircle(Math.cos(a), Math.sin(a), 2.4);
      return [ring.pt.x + sx * ring.r, ring.pt.y + sy * ring.r, ring.pt.z, ring.col];
    }),
    disposeGeo: true
  });
  return mergeVertexParts(parts, { withGlow: true });
}

function buildNpcBodyGeo(n) {
  if (n.species === 'walrus') return buildWalrusBodyGeo(n);
  if (n.species === 'wolf') return buildWolfBodyGeo(n);
  return buildAxolotlBodyGeo(n);
}

function addNpcGillsAndHeadAccessory(parts, n) {
  const tipCol = lerpColor(n.gill, '#ffffff', 0.28);
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const a = i * 0.34;
      const p0 = [s * 0.50, 0.40 + i * 0.12, 0.02];
      const p1 = [s * 0.72, 0.46 + i * 0.18, -0.04];
      const p2 = [s * 0.90, 0.49 + i * 0.24, -0.10];
      parts.push(...makeTubeArc([p0, p1, p2], 0.036, n.gill));
      parts.push({ geo: new THREE.SphereGeometry(0.056, 10, 8), pos: p2, color: tipCol, disposeGeo: true });
      parts.push({ geo: new THREE.CapsuleGeometry(0.018, 0.07, 4, 6), pos: [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5 + 0.04, p1[2]], rot: [0, 0, s * (a - 0.5)], color: tipCol, disposeGeo: true });
    }
  }
  if (n.wand) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      parts.push({ geo: new THREE.SphereGeometry(0.068, 10, 8), pos: [0.28 + Math.cos(a) * 0.08, 0.86 + Math.sin(a) * 0.04, 0.16 + Math.sin(a) * 0.06], scale: [1.1, 0.55, 1.1], color: '#ff8fab', disposeGeo: true });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.052, 10, 8), pos: [0.28, 0.88, 0.17], color: '#ffd166', disposeGeo: true });
  } else if (n.bow) {
    parts.push({ geo: new THREE.TorusGeometry(0.075, 0.036, 8, 16), pos: [0, 0.92, 0.06], rot: [0, Math.PI / 2, 0], color: '#ff8fab', disposeGeo: true });
    parts.push({ geo: makeHeartShapeGeo(0.055, 0.02), pos: [0, 0.92, 0.14], color: '#ffe5ec', disposeGeo: true });
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.SphereGeometry(0.18, 14, 12), pos: [s * 0.19, 0.95, 0.05], rot: [0, 0, s * 0.25], scale: [1.18, 0.72, 0.52], color: '#ff4d88', disposeGeo: true });
      parts.push({ geo: new THREE.BoxGeometry(0.09, 0.18, 0.03), pos: [s * 0.09, 0.86, 0.02], rot: [-0.35, 0, s * 0.35], color: '#ff4d88', disposeGeo: true });
    }
  } else if (n.id === 'pip') {
    const pad = new THREE.CylinderGeometry(0.36, 0.35, 0.055, 22);
    const pPos = pad.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i), pz = pPos.getZ(i);
      const a = Math.atan2(pz, px);
      const notch = a > 1.0 && a < 1.55 ? 0.52 : 1 + 0.05 * Math.sin(a * 8);
      pPos.setX(i, px * notch); pPos.setZ(i, pz * notch);
    }
    pad.computeVertexNormals();
    parts.push({ geo: pad, pos: [0.02, 0.90, 0.04], rot: [0.12, 0.2, -0.16], color: '#52b788', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.085, 12, 10), pos: [0.12, 0.95, 0.10], scale: [1.1, 0.85, 1.1], color: '#e0fbfc', disposeGeo: true });
  }
}

function makeSquircleHeadGeo(rx, ry, rz, mainCol, colorFn, p = 2.65) {
  const rings = [];
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const cap = Math.sin(Math.pow(t, 0.78) * Math.PI);
    rings.push({ y: 0.42 + lerp(-ry, ry, t), rx: Math.max(0.002, rx * cap), rz: Math.max(0.002, rz * cap), t });
  }
  return makeColoredLoftGeo(rings, 24, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const [sx, sz] = squircle(ca, sa, p);
    const vx = sx * ring.rx, vy = ring.y, vz = sz * ring.rz;
    return [vx, vy, vz, colorFn ? colorFn(sx, t, sz) : mainCol];
  });
}

function buildWalrusHeadGeo(n) {
  const padCol = lerpColor(n.col, '#fff3e6', 0.52);
  const cheekCol = lerpColor(n.gill, '#ff85b3', 0.42);
  const darkCol = lerpColor(n.col, '#3d2418', 0.28);
  const noseCol = '#3b1f1a';
  const parts = [
    { geo: makeSquircleHeadGeo(0.55, 0.46, 0.48, n.col, (_sx, t, sz) => (t > 0.72 ? darkCol : (sz > 0.45 && t < 0.48 ? padCol : n.col)), 2.6), disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.095, 14, 10), pos: [0, 0.43, 0.47], scale: [1.35, 0.82, 0.65], color: noseCol, disposeGeo: true }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.SphereGeometry(0.165, 16, 12), pos: [s * 0.145, 0.30, 0.42], scale: [1.05, 0.88, 0.80], color: padCol, disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.095, 12, 10), pos: [s * 0.35, 0.36, 0.35], scale: [1.1, 0.72, 0.40], color: cheekCol, disposeGeo: true });
    const tuskPts = [[s * 0.13, 0.21, 0.43], [s * 0.145, 0.05, 0.45], [s * 0.135, -0.10, 0.40]];
    parts.push(...makeTubeArc(tuskPts, 0.044, '#fffdf5'));
    parts.push({ geo: new THREE.ConeGeometry(0.044, 0.11, 10), pos: [s * 0.132, -0.15, 0.38], rot: [2.85, 0, s * -0.1], color: '#fffdf5', disposeGeo: true });
    for (let wi = 0; wi < 4; wi++) {
      const wy = 0.34 - wi * 0.036, wz = 0.48 - wi * 0.015;
      parts.push(...makeTubeArc([[s * 0.16, wy, wz], [s * (0.31 + wi * 0.02), wy - 0.02, wz - 0.04]], 0.010, '#f7ede2'));
    }
    parts.push({ geo: new THREE.SphereGeometry(0.072, 10, 8), pos: [s * 0.48, 0.52, -0.06], scale: [0.55, 0.85, 0.85], color: darkCol, disposeGeo: true });
  }
  if (n.beanie) {
    parts.push({ geo: new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), pos: [0, 0.64, -0.02], rot: [-0.14, 0, 0], color: '#e63946', disposeGeo: true });
    parts.push({ geo: new THREE.TorusGeometry(0.39, 0.075, 8, 22), pos: [0, 0.68, -0.02], rot: [Math.PI / 2 - 0.14, 0, 0], color: '#ffd166', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.11, 12, 10), pos: [0, 1.05, -0.08], color: '#fff8f0', disposeGeo: true });
  }
  return mergeVertexParts(parts);
}

function buildWolfHeadGeo(n) {
  const creamCol = lerpColor(n.col, '#ffffff', 0.74);
  const darkCol = lerpColor(n.col, '#241b35', 0.34);
  const earInner = '#ffafcc';
  const cheekCol = lerpColor(n.gill, '#ff9ebb', 0.45);
  // Lofted canine skull flowing smoothly into a blunt tapered puppy muzzle
  const rings = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22; // -z back of skull -> +z snout tip
    const z = lerp(-0.42, 0.62, t);
    const backCap = t < 0.18 ? Math.sin((t / 0.18) * Math.PI * 0.5) : 1;
    const frontCap = t > 0.86 ? Math.cos(((t - 0.86) / 0.14) * Math.PI * 0.5) : 1;
    const cap = backCap * frontCap;
    const snout = smoothStep((t - 0.46) / 0.42);
    rings.push({
      z,
      rx: Math.max(0.002, cap * lerp(0.50, 0.21, snout)),
      ry: Math.max(0.002, cap * lerp(0.45, 0.19, snout)),
      yCtr: lerp(0.44, 0.31, snout),
      p: lerp(2.5, 3.0, snout),
      snout
    });
  }
  const skullGeo = makeColoredLoftGeo(rings, 24, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const [sx, sy] = squircle(ca, sa, ring.p);
    let hex = n.col;
    if (sy < -0.12 && t > 0.42) hex = creamCol;
    else if (sy > 0.45 && Math.abs(sx) < 0.45 && t > 0.18 && t < 0.72) hex = darkCol;
    return [sx * ring.rx, ring.yCtr + sy * ring.ry, ring.z, hex];
  });
  const smilePts = [[-0.10, 0.26, 0.56], [-0.04, 0.235, 0.585], [0, 0.24, 0.59], [0.04, 0.235, 0.585], [0.10, 0.26, 0.56]];
  const parts = [
    { geo: skullGeo, disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.065, 12, 10), pos: [0, 0.35, 0.605], scale: [1.2, 0.85, 0.8], color: '#241032', disposeGeo: true },
    ...makeTubeArc(smilePts, 0.014, '#3d1c4a')
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.ConeGeometry(0.16, 0.38, 12), pos: [s * 0.31, 0.90, -0.04], rot: [0.08, 0, s * -0.34], color: darkCol, disposeGeo: true });
    parts.push({ geo: new THREE.ConeGeometry(0.10, 0.26, 10), pos: [s * 0.30, 0.88, 0.02], rot: [0.12, 0, s * -0.34], color: earInner, disposeGeo: true });
    parts.push({ geo: new THREE.ConeGeometry(0.10, 0.20, 8), pos: [s * 0.46, 0.34, 0.10], rot: [0, 0, s * -1.35], color: creamCol, disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.085, 12, 10), pos: [s * 0.31, 0.31, 0.33], rot: [0, s * 0.55, 0], scale: [1.1, 0.7, 0.30], color: cheekCol, disposeGeo: true });
    parts.push({ geo: new THREE.CapsuleGeometry(0.022, 0.075, 5, 8), pos: [s * 0.21, 0.56, 0.36], rot: [0, s * 0.35, s * 1.25], color: darkCol, disposeGeo: true });
  }
  if (n.id === 'pip') {
    const pad = new THREE.CylinderGeometry(0.32, 0.31, 0.05, 20);
    parts.push({ geo: pad, pos: [0.02, 0.86, 0.02], rot: [0.12, 0.2, -0.16], color: '#52b788', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.075, 10, 8), pos: [0.10, 0.91, 0.08], color: '#e0fbfc', disposeGeo: true });
  }
  return mergeVertexParts(parts);
}

function buildNpcHeadGeo(n) {
  if (n.species === 'walrus') return buildWalrusHeadGeo(n);
  if (n.species === 'wolf') return buildWolfHeadGeo(n);
  const cheekCol = lerpColor(n.gill, '#ff85b3', 0.45);
  const noseCol = lerpColor(n.col, '#59183a', 0.45);
  const crownCol = lerpColor(n.col, n.gill, 0.22);
  const chinCol = lerpColor(n.col, '#ffffff', 0.58);
  const smilePts = [[-0.14, 0.33, 0.43], [-0.07, 0.295, 0.46], [0, 0.285, 0.465], [0.07, 0.295, 0.46], [0.14, 0.33, 0.43]];
  const parts = [
    { geo: makeSquircleHeadGeo(0.58, 0.45, 0.46, n.col, (_sx, t, sz) => (t > 0.72 ? crownCol : (t < 0.26 && sz > 0.2 ? chinCol : n.col)), 2.75), disposeGeo: true },
    ...makeTubeArc(smilePts, 0.017, '#59183a')
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.SphereGeometry(0.11, 12, 10), pos: [s * 0.34, 0.30, 0.37], rot: [0, s * 0.48, 0], scale: [1.15, 0.72, 0.32], color: cheekCol, disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.018, 8, 6), pos: [s * 0.055, 0.385, 0.465], scale: [1, 1, 0.5], color: noseCol, disposeGeo: true });
  }
  addNpcGillsAndHeadAccessory(parts, n);
  return mergeVertexParts(parts);
}

function buildNpcEyesGeo(n) {
  const parts = [];
  if (n.shades) {
    const zOff = n.species === 'walrus' ? 0.03 : 0;
    const yOff = n.species === 'walrus' ? 0.05 : 0;
    for (const s of [-1, 1]) {
      parts.push({ geo: makeStarShapeGeo(0.165, 0.088, 5, 0.036), pos: [s * 0.215, 0.01 + yOff, 0.475 + zOff], rot: [0, s * 0.22, s * -0.10], color: '#ff2a6d', disposeGeo: true });
      parts.push({ geo: new THREE.BoxGeometry(0.095, 0.022, 0.018), pos: [s * 0.20, 0.05 + yOff, 0.515 + zOff], rot: [0, s * 0.22, 0.52], color: '#fff0f6', disposeGeo: true });
      parts.push({ geo: new THREE.CylinderGeometry(0.014, 0.014, 0.46, 6), pos: [s * 0.39, 0.03 + yOff, 0.24 + zOff], rot: [Math.PI / 2, 0, s * -0.18], color: '#ffd166', disposeGeo: true });
    }
    parts.push({ geo: new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), pos: [0, 0.025 + yOff, 0.50 + zOff], rot: [0, 0, Math.PI / 2], color: '#ffd166', disposeGeo: true });
    return mergeVertexParts(parts);
  }
  const ez = n.species === 'walrus' ? 0.455 : (n.species === 'wolf' ? 0.355 : 0.435);
  const ey = n.species === 'walrus' ? 0.055 : (n.species === 'wolf' ? 0.045 : 0.0);
  const ex = n.species === 'wolf' ? 0.215 : 0.220;
  for (const s of [-1, 1]) {
    parts.push(...makeAnimeEyeParts({
      side: s,
      pos: [s * ex, ey, ez],
      rot: [0, s * (n.species === 'wolf' ? 0.38 : 0.28), 0],
      size: 0.086,
      irisCol: n.gill,
      lashes: n.bow ? 3 : 0
    }));
  }
  return mergeVertexParts(parts);
}

function createSpaCapyProxy(parentGroup, App) {
  const paletteMgr = makePlushPaletteManager();
  const glamMgr = makeFaceGlamManager();
  const plushMat = applyCelRimShader(new THREE.MeshPhysicalMaterial({
    map: paletteMgr.tex, bumpMap: makeFurBumpTex(), bumpScale: 0.04,
    roughness: 0.64, sheen: 0.82, sheenRoughness: 0.42, sheenColor: new THREE.Color('#fff5e6')
  }), { rimStrength: 0.30, celCrisp: 0.32 });
  const eyeMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, clearcoat: 1.0 });
  const hatMat = applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 }), { rimStrength: 0.24, celCrisp: 0.28 });
  const glamMat = new THREE.MeshStandardMaterial({
    map: glamMgr.tex, transparent: true, depthWrite: false, alphaTest: 0.02, roughness: 0.68,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });

  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, BODY_Y, 0);
  const torso = new THREE.Mesh(buildTorsoGeometry(), plushMat);
  const headGroup = new THREE.Group();
  headGroup.position.set(...NECK_POS);
  const head = new THREE.Mesh(buildHeadGeometry(), plushMat);
  const earL = new THREE.Mesh(buildEarGeometry(-1), plushMat);
  earL.position.set(-0.24, 0.39, -0.14); earL.rotation.set(-0.18, 0.25, 0.36);
  const earR = new THREE.Mesh(buildEarGeometry(1), plushMat);
  earR.position.set(0.24, 0.39, -0.14); earR.rotation.set(-0.18, -0.25, -0.36);
  const eyesClosed = new THREE.Mesh(buildEyesClosedGeometry(), eyeMat);
  const faceGlam = new THREE.Mesh(buildFaceGlamGeometry(), glamMat);
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(...HAT_POS);
  const { hatMeshes, axolotlGills } = buildRigHats(hatAnchor, hatMat);

  headGroup.add(head, earL, earR, eyesClosed, faceGlam, hatAnchor);
  bodyPivot.add(torso, headGroup);
  group.add(bodyPivot);
  group.position.set(2.2, 0.42 - 0.86, -2.4);
  group.rotation.y = Math.atan2(-2.2, 2.4);
  group.visible = App.G?.activeChar !== 'capy';
  parentGroup.add(group);

  const skipMeshes = [earL, earR, eyesClosed, faceGlam, ...Object.values(hatMeshes), ...axolotlGills];
  for (const m of [torso, head, ...skipMeshes]) if (m) m.castShadow = false;
  if (App.World && Array.isArray(App.World.reflectionSkipMeshes)) {
    for (const m of skipMeshes) if (!App.World.reflectionSkipMeshes.includes(m)) App.World.reflectionSkipMeshes.push(m);
  }

  return {
    group, headGroup, hatMeshes, axolotlGills, paletteMgr, glamMgr, skipMeshes,
    get visible() { return group.visible; },
    position: group.position,
    x: 2.2, z: -2.4, name: App.G?.name || 'Mochi', role: 'Relaxing Spa Guardian',
    col: '#ffafcc', gill: '#ff5d8f', pitch: 540,
    syncEq(eq, t) {
      const sEq = eq || App.P?.eq || {};
      paletteMgr.update(sEq.fur || 'pink', t);
      glamMgr.update(sEq.makeup || 'pinkglam', sEq.blush || 'hearts', t);
      const hatId = sEq.hat || 'yuzu';
      for (const [id, m] of Object.entries(hatMeshes)) m.visible = id === hatId;
      for (const g of axolotlGills) g.visible = hatId === 'axolotl';
    }
  };
}

export function getNpcDialogue(n, App) {
  const { G } = App;
  const c = App.sqCount();
  if (n.id === 'lottie') {
    G.talkedLottie = true;
    App.saveGame();
    if (c === 0) return `Welcome to Sparkle Springs, ${G.name}! Check Mochi's Prism Bubble West of here, or pick up quests on the Notice Board!`;
    if (c < 3) return `Great job! Rescue ${3 - c} more Squishy in Bubblegum Meadow (West) to unlock Aqua-Swim & Glitter Slide!`;
    if (c < 6) return `You have Aqua-Swim (B)! Explore Sunset Lagoon, Slime Marsh, or swap characters in the Friends Closet (Y)!`;
    if (!G.squishies[11]) return `Use Sparkle Sing (X) to bloom the Crystal Gate North and cure King Wobble's 3-phase hiccups!`;
    return `Sparkle Springs is glowing because of you, ${G.name}! (${c}/12 Squishies rescued!)`;
  }
  if (n.id === 'pip') {
    return G.squishies[4] ? `The 3 little Glow-Tadpoles love swimming with you, ${G.name}!` : `Oh ${G.name}! My 3 Glow-Tadpoles wandered into Slime Marsh! Lead them home to crack Boba's Prism Bubble!`;
  }
  if (n.id === 'kiki') {
    const ws = (G.waystones || []).filter(Boolean).length;
    return `Waystones link all 11 biomes (${ws}/11 attuned)! Press [M] anytime to open the World Map and Fast-Travel to any glowing Waystone, or visit Starlight Geode Grotto (10, -255) for the Golden Key Trial!`;
  }
  if (n.id === 'sunny') {
    return G.squishies[7] ? `Surf's up, ${G.name}! Try Clamshell Shuffle here or visit Carnival Pier to the Southeast!` : `Aloha, ${G.name}! 3 Giant Clamshells North of the beach fell asleep! Use Sparkle Sing (X) near them!`;
  }
  if (n.id === 'barnaby') {
    return `Brrr-avo, ${G.name}! Nothing beats warm cocoa on Cloudberry Alpine Peaks — watch out for those frosty wind gusts up high!`;
  }
  if (n.id === 'luna') {
    return `*Awooo~!* Welcome to Whispering Emerald Forest, ${G.name}! Follow the lantern paths and ring challenges tucked between the giant ancient trees!`;
  }
  return `Mmm~ the Sparkle Springs hot water is extra cozy today! Have fun exploring as ${App.G?.activeChar || 'a Squishy'}!`;
}

export function createNpcs3D(parentGroup, App) {
  const furBump = makeFurBumpTex();
  const bodyMat = applyCelRimShader(addEmissiveGlowShader(new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.48, metalness: 0.0, sheen: 0.80, sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#fff5e6'), clearcoat: 0.18, bumpMap: furBump, bumpScale: 0.028
  })), { rimStrength: 0.28, celCrisp: 0.30 });
  const headMat = applyCelRimShader(new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.48, metalness: 0.0, sheen: 0.80, sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#fff5e6'), clearcoat: 0.18, bumpMap: furBump, bumpScale: 0.028
  }), { rimStrength: 0.28, celCrisp: 0.30 });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.05, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04
  });

  if (App.World) App.World.spaCapyProxy = createSpaCapyProxy(parentGroup, App);
  const npcSkipMeshes = [...(App.World?.spaCapyProxy?.skipMeshes || [])];

  const list = NPC_DEFS.map((def, idx) => {
    const group = new THREE.Group();
    const gy = App.surfaceY ? App.surfaceY(def.x, def.z) : 0.4;
    group.position.set(def.x, gy, def.z);
    const bodyMesh = new THREE.Mesh(buildNpcBodyGeo(def), bodyMat);
    bodyMesh.castShadow = Math.hypot(def.x, def.z) < 40;
    bodyMesh.receiveShadow = true;
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.16, 0.03);
    const headMesh = new THREE.Mesh(buildNpcHeadGeo(def), headMat);
    headMesh.castShadow = false;
    headMesh.receiveShadow = true;
    const eyesMesh = new THREE.Mesh(buildNpcEyesGeo(def), eyeMat);
    eyesMesh.castShadow = false;
    eyesMesh.position.set(0, 0.43, 0);
    headGroup.add(headMesh, eyesMesh);
    group.add(bodyMesh, headGroup);
    parentGroup.add(group);
    npcSkipMeshes.push(headMesh, eyesMesh);
    const baseYaw = idx === 0 ? 0 : Math.atan2(-def.x, -def.z);
    group.rotation.y = baseYaw;
    return { ...def, group, sp: group, bodyMesh, headGroup, headMesh, eyesMesh, _yaw: baseYaw, _baseYaw: baseYaw, _prevT: NaN };
  });
  if (App.World) {
    App.World.npcSkipMeshes = npcSkipMeshes;
    if (Array.isArray(App.World.reflectionSkipMeshes)) App.World.reflectionSkipMeshes.push(...npcSkipMeshes);
  }
  return list;
}

export function updateNpcs3D(t, App) {
  const { P, G, Dialog, camera, World, state } = App;
  const proxy = World?.spaCapyProxy;
  if (proxy) {
    const showProxy = Boolean(G?.activeChar && G.activeChar !== 'capy' && state !== 'glam' && state !== 'name');
    proxy.group.visible = showProxy;
    if (showProxy) {
      proxy.syncEq(P.eq, t);
      proxy.group.position.y = 0.42 - 0.86 + Math.sin(t * 2.1) * 0.035;
      proxy.headGroup.rotation.x = 0.06 + Math.sin(t * 1.4) * 0.03;
    }
  }
  const npcs = World?.npcs;
  if (!npcs?.length) return;
  for (let i = 0; i < npcs.length; i++) {
    const n = npcs[i];
    if (!n.group) continue;
    if (dist2(P.x, P.z, n.x, n.z) > 165) { n.group.visible = false; continue; }
    n.group.visible = true;
    const rawDt = Number.isFinite(n._prevT) ? t - n._prevT : 1;
    const snap = !Number.isFinite(n._prevT) || Math.abs(rawDt) > 0.4;
    const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
    n._prevT = t;
    n.group.position.set(n.x, App.surfaceY(n.x, n.z), n.z);

    let targetYaw = n._baseYaw;
    const talking = Dialog?.speaker === n.name;
    if (dist2(P.x, P.z, n.x, n.z) < 14 || talking) {
      targetYaw = Math.atan2(P.x - n.x, P.z - n.z);
      if (talking && camera) {
        const camYaw = Math.atan2(camera.position.x - n.x, camera.position.z - n.z);
        const rel = Math.atan2(Math.sin(camYaw - targetYaw), Math.cos(camYaw - targetYaw));
        targetYaw += clamp(rel * 0.25, -0.26, 0.26);
      }
    }
    const diff = Math.atan2(Math.sin(targetYaw - n._yaw), Math.cos(targetYaw - n._yaw));
    n._yaw = snap ? targetYaw : n._yaw + diff * clamp(dt * 8, 0, 1);
    n.group.rotation.y = n._yaw;

    const bob = talking ? Math.abs(Math.sin(t * 7.2)) * 0.11 : Math.sin(t * 2.8 + i * 1.4) * 0.035;
    n.bodyMesh.position.y = bob * 0.45;
    n.headGroup.position.y = 1.16 + bob;
    n.headGroup.rotation.x = talking ? Math.sin(t * 8.5) * 0.09 : Math.sin(t * 2.1 + i) * 0.03;
    n.headGroup.rotation.z = Math.sin(t * 1.9 + i * 2.1) * (talking ? 0.09 : 0.04);
    const blinkMod = (((t + 0.7 + i * 1.13) % 4.1) + 4.1) % 4.1;
    n.eyesMesh.scale.y = (!n.shades && blinkMod > 3.96) ? 0.08 : 1.0;
  }
}
