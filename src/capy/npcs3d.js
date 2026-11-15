// ============================================================================
// NPC CHARACTERS (AXOLOTL · BABY WOLF · WALRUS) + SHARED MESH HELPERS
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
import {
  makeBlob, blobGeo, tubeGeo, mergeParts, bakeShade, prim, starShapeGeo, heartShapeGeo,
  tone, mixHex, mixC, dir, yawPitch, patch, smooth, layers, edge, spotW, markTile, blushTile,
  critterMats, addOutline, onSurf, offset, eulerFacing, fibDirs, pointyEar, buildFaceGeos, bowGeo, featheryGills
} from './critter-kit.js';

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

// ============================================================================
// NPC CHARACTER MODELS (rebuilt from scratch on critter-kit.js)
//   Axolotl (Lottie, Mimi) · Baby Wolf (Pip, Kiki, Luna) · Walrus (Sunny, Barnaby)
//   Body mesh (torso/limbs/tail/outfit) + head group (head/ears/gills/hats + face decals)
// ============================================================================
const NPC_HEAD_Y = 1.16;
const _npcCache = new Map();

function npcPalette(n) {
  const main = tone(n.col, { s: 1.25, l: 0.86 });
  return {
    main,
    acc: tone(n.gill, { s: 1.05 }),
    light: mixHex(main, '#fff8f0', 0.66),
    cream: '#fff3e2',
    dark: tone(main, { l: 0.72, s: 1.08 })
  };
}

function npcTorso(pal, o = {}) {
  const r = o.r || [0.37, 0.42, 0.32];
  const bl = makeBlob({
    c: o.c || [0, 0.8, 0], r,
    bumps: [{ d: [0, -0.25, 1], a: 0.05, w: 40 }],
    warp: (p) => { const k = 1 + (o.pear ?? 0.14) * smooth(0.3, -1, p.y / r[1]); p.x *= k; p.z *= k; }
  });
  const paint = o.paint || ((d) => layers(pal.main, [o.belly || pal.light, edge(patch(d, 0, -8, o.bw || 44, o.bh || 50))]));
  return { bl, part: { geo: blobGeo(bl, paint, [56, 40]) } };
}

function npcLegs(pal, o = {}) {
  const parts = [];
  const x = o.x ?? 0.17;
  for (const s of [-1, 1]) {
    parts.push({ geo: tubeGeo({ pts: [[s * x, o.top ?? 0.52, 0], [s * (x + 0.01), 0.3, 0.01], [s * (x + 0.015), 0.12, 0.03]], r: o.r ?? 0.105, segs: 8, radial: 16, capEnd: false, col: o.legCol || pal.main }) });
    const foot = makeBlob({ c: [s * (x + 0.015), 0.07, 0.08], r: o.footR || [0.13, 0.08, 0.17], bumps: [{ d: [0, 0, 1], a: 0.06, w: 40 }], warp: (p) => { if (p.y < 0) p.y *= 0.55; } });
    parts.push({ geo: blobGeo(foot, (d) => layers(o.footCol || pal.main, [o.toeCol || pal.main, o.toeCol ? smooth(0.5, 0.66, d.z) : 0]), [30, 20]) });
  }
  return parts;
}

// Arm from shoulder through elbow to hand; pose overrides per side
function npcArm(pal, s, o = {}) {
  const sh = o.shoulder || [s * 0.31, 1.0, 0.02];
  const el = o.elbow || [s * 0.42, 0.84, 0.07];
  const hd = o.hand || [s * 0.45, 0.68, 0.11];
  return {
    geo: tubeGeo({
      pts: [sh, el, hd], r: t => lerp(o.r0 ?? 0.092, o.r1 ?? 0.084, t), segs: 12, radial: 16,
      sx: o.flat ? 0.4 : 1, up: o.flat ? [0, 0, 1] : [0, 1, 0],
      paint: (t) => layers(o.col || pal.main, [o.handCol || pal.main, o.handCol ? smooth(0.78, 0.88, t) : 0])
    })
  };
}

function ringTube(y, rx, rz, r, paint, z0 = 0, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    pts.push([Math.sin(a) * rx, y + Math.cos(a * 2) * 0.004, z0 + Math.cos(a) * rz]);
  }
  return { geo: tubeGeo({ pts, r, segs: n * 3, radial: 12, capStart: false, capEnd: false, paint }) };
}

// ---------------------------------------------------------------------------
// AXOLOTL (Lottie, Mimi)
// ---------------------------------------------------------------------------
function buildAxolotlNpc(n, pal) {
  const gill = tone(n.gill, { s: 1.1 });
  const fin = mixHex(n.gill, '#ffffff', 0.5);
  const head = makeBlob({ c: [0, 0.42, 0.03], r: [0.6, 0.4, 0.48], e: 0.95, bumps: [{ d: dir(55, -18), a: 0.05, w: 30 }, { d: dir(-55, -18), a: 0.05, w: 30 }] });
  const headGeo = blobGeo(head, (d) => {
    const [y, p] = yawPitch(d);
    return layers(mixC(pal.main, pal.dark, smooth(0.55, 1, d.y) * 0.35), [pal.light, smooth(-16, -26, p) * smooth(100, 80, Math.abs(y))]);
  }, [84, 56]);
  const headParts = [{ geo: headGeo }, ...featheryGills(head, pal.main, gill, 1.5, { yaw: 84, fil: 8 })];
  const torso = npcTorso(pal);
  const handCol = mixHex(pal.main, gill, 0.3);
  const body = [
    torso.part,
    ...npcLegs(pal, { footCol: handCol }),
    { geo: tubeGeo({
      pts: [[0, 1.02, -0.2], [0, 0.78, -0.3], [0, 0.52, -0.36], [0, 0.36, -0.56], [0, 0.34, -0.8], [0, 0.42, -0.98]],
      r: t => (0.045 + 0.1 * smooth(0, 0.45, t)) * (1 - smooth(0.45, 1, t) * 0.86),
      sx: t => 1.0 + 0.9 * smooth(0.1, 0.6, t), sy: 0.5, up: [0, 0, -1], segs: 30, radial: 18,
      paint: (t, nd, ang) => layers(pal.main, [fin, smooth(0.72, 0.9, Math.abs(Math.cos(ang))) * smooth(0.05, 0.2, t)])
    }) }
  ];
  const extraFace = [];
  if (n.wand) {
    // Right arm raised forward holding the Spa Guardian star wand
    body.push(npcArm(pal, -1, { handCol }));
    body.push(npcArm(pal, 1, { elbow: [0.44, 0.86, 0.16], hand: [0.44, 0.88, 0.34], handCol }));
    body.push({ geo: tubeGeo({ pts: [[0.44, 0.78, 0.37], [0.46, 1.04, 0.4], [0.48, 1.3, 0.42]], r: 0.02, segs: 6, radial: 10, col: '#ffd45c' }), gloss: 0.9 });
    body.push(prim.torus(0.07, 0.02, [0.48, 1.32, 0.42], '#ff9ecf', { rot: [Math.PI / 2, 0, 0], gloss: 0.6 }));
    body.push({ geo: starShapeGeo(0.13, 0.06, 5, 0.045), pos: [0.48, 1.42, 0.43], color: '#fff3b0', glow: 1.4, gloss: 0.6 });
    // Fluffy spa towel draped around the neck
    body.push(ringTube(1.14, 0.27, 0.24, 0.06, (t) => (Math.sin(t * TAU * 5) > 0.5 ? '#ff9ecf' : '#ffffff'), 0.0));
    body.push({ geo: heartShapeGeo(0.05, 0.025), pos: [0, 1.0, 0.33], color: '#ff4d88', gloss: 0.8 });
    extraFace.push(...[-1, 1].map(s => ({ d: [s * 52, -6], size: [8, 6], tile: blushTile('freckles', '#ffd166', s < 0), lift: 0.0052 })));
  } else {
    body.push(npcArm(pal, -1, { handCol }), npcArm(pal, 1, { handCol }));
  }
  if (n.bow) {
    headParts.push({ geo: bowGeo(gill, 2.3), pos: onSurf(head, dir(-34, 52), 0.02).toArray(), rot: [-0.4, -0.5, 0.35] });
    for (let i = 0; i < 13; i++) {
      const a = ((i / 12) - 0.5) * Math.PI * 1.15;
      body.push(prim.sphere(0.03, [Math.sin(a) * 0.29, 1.1 - Math.cos(a) * 0.05, Math.cos(a) * 0.26], '#fff6fb', { gloss: 0.9 }));
    }
  }
  return {
    head, headParts, body,
    face: {
      eyes: { d: [36, 6], size: [12, 15], style: n.bow ? 'lash' : 'round', iris: tone(n.gill, { l: 0.75 }), roll: n.bow ? 6 : 2 },
      mouth: { d: [0, -12], size: [22, 5], kind: 'wide' },
      blush: { d: [52, -6], size: [9, 6], kind: 'soft', col: '#ff6f9c' },
      sing: { d: [0, -14], size: [9, 8] },
      extra: extraFace
    }
  };
}

// ---------------------------------------------------------------------------
// BABY WOLF (Pip, Kiki, Luna)
// ---------------------------------------------------------------------------
function buildWolfNpc(n, pal) {
  const cream = '#fff6ec';
  const head = makeBlob({
    c: [0, 0.42, 0.02], r: [0.5, 0.42, 0.44], e: 0.97,
    bumps: [{ d: dir(0, -14), a: 0.26, w: 20 }, { d: dir(0, -20), a: 0.12, w: 14 }, { d: dir(62, -22), a: 0.1, w: 22 }, { d: dir(-62, -22), a: 0.1, w: 22 }]
  });
  const brows = [dir(21, 27), dir(-21, 27)];
  const headGeo = blobGeo(head, (d) => {
    const [y, p] = yawPitch(d);
    const lower = Math.max(smooth(-2, -12, p) * smooth(88, 74, Math.abs(y)), edge(patch(d, 0, -15, 20, 15)));
    return layers(mixC(pal.main, pal.dark, smooth(0.3, 0.75, d.y)), [cream, Math.max(lower, spotW(d, brows, 6, 2))]);
  }, [84, 56]);
  const earOpts = { yaw: 34, pitch: 46, len: 0.38, out: 0.11, r: 0.19, col: pal.main, inner: cream, tip: pal.dark, tipFrom: 0.7, innerTo: 0.66 };
  const headParts = [{ geo: headGeo }, pointyEar(head, -1, earOpts), pointyEar(head, 1, earOpts)];
  for (const s of [-1, 1]) {
    for (const [pitch, dy, len] of [[-6, -0.15, 0.11], [-18, -0.45, 0.12], [-30, -0.8, 0.09]]) {
      const b = onSurf(head, dir(s * 78, pitch), 0.08);
      const dd = new THREE.Vector3(s, dy, -0.15).normalize();
      headParts.push({ geo: tubeGeo({ pts: [b, b.clone().addScaledVector(dd, len * 0.6), b.clone().addScaledVector(dd, len)], r: t => 0.05 * (1 - t), segs: 8, radial: 10, capStart: false, capEnd: false, paint: (t) => mixC(pal.main, cream, smooth(0.3, 1, t)) }) });
    }
  }
  const torso = npcTorso(pal, { belly: cream });
  const ruff = makeBlob({ c: [0, 1.06, 0.18], r: [0.26, 0.17, 0.14], bumps: [-50, -25, 0, 25, 50].map(a => ({ d: dir(a, -55), a: 0.3, w: 12 })) });
  const body = [
    torso.part,
    { geo: blobGeo(ruff, () => cream, [36, 24]) },
    ...npcLegs(pal, { toeCol: cream }),
    npcArm(pal, -1, { handCol: cream }), npcArm(pal, 1, { handCol: cream }),
    { geo: tubeGeo({ pts: [[0, 0.6, -0.26], [0, 0.62, -0.46], [0, 0.82, -0.6], [0.04, 1.02, -0.54], [0.08, 1.1, -0.42]], r: t => 0.08 + 0.13 * Math.sin(Math.PI * Math.pow(t, 0.8)), segs: 28, radial: 18, paint: (t) => layers(pal.main, [cream, smooth(0.7, 0.8, t)]) }) }
  ];
  const extra = [];
  if (n.id === 'pip') {
    // Neckerchief bandana
    const band = makeBlob({ c: [0, 1.06, 0.27], r: [0.17, 0.15, 0.04], rot: [0.35, 0, 0], warp: (p) => { if (p.y < 0) { p.x *= 1 + p.y * 3.5; } } });
    body.push({ geo: blobGeo(band, (d) => layers(pal.acc, ['#ffffff', spotW(d, fibDirs(10, 2), 9, 2)]), [24, 18]) });
    body.push(ringTube(1.15, 0.25, 0.22, 0.045, () => pal.acc, 0.02));
  } else if (n.id === 'kiki') {
    // Explorer scarf with flowing tails + satchel
    body.push(ringTube(1.15, 0.27, 0.24, 0.07, (t) => (Math.sin(t * TAU * 6) > 0.4 ? '#ffffff' : pal.acc), 0.02));
    body.push({ geo: tubeGeo({ pts: [[0.12, 1.12, -0.2], [0.18, 1.0, -0.34], [0.22, 0.84, -0.4]], r: 0.055, sx: 0.4, up: [1, 0, 0], segs: 10, radial: 12, col: pal.acc }) });
    const strapPts = [dir(-38, 62), dir(-20, 36), dir(0, 14), dir(24, -8), dir(52, -26), dir(80, -36)].map(d => onSurf(torso.bl, d, -0.05));
    body.push({ geo: tubeGeo({ pts: strapPts, r: 0.024, segs: 24, radial: 8, col: '#8a5a44' }) });
    const bag = makeBlob({ c: offset(onSurf(torso.bl, dir(88, -34), -0.12), 0, 0, 0).toArray(), r: [0.07, 0.12, 0.11], e: 0.85 });
    body.push({ geo: blobGeo(bag, (d) => layers('#c98a5a', ['#8a5a44', smooth(0.45, 0.65, d.y)]), [20, 14]) });
  } else if (n.id === 'luna') {
    extra.push({ d: [0, 30], size: [9, 9], tile: markTile('moon', '#ffd45c', '#ffffff') });
    headParts.push({ geo: blossomGeoNpc('#c77dff', '#ffd166', 1.6), pos: onSurf(head, dir(-46, 34), 0.0).toArray(), rot: eulerFacing(dir(-46, 34), 0.4) });
  }
  return {
    head, headParts, body,
    face: {
      eyes: { d: [26, 7], size: [13, 16], style: 'round', iris: tone(n.gill, { l: 0.85 }), roll: 4 },
      mouth: { d: [0, -27], size: [7, 4], kind: 'cat' },
      nose: { d: [0, -11], size: [5.5, 4], col: '#2a1328' },
      blush: { d: [46, -14], size: [9, 6], kind: 'soft', col: '#ff7fb0' },
      sing: { d: [0, -28], size: [8, 7] },
      extra
    }
  };
}

function blossomGeoNpc(petal, center, s = 1) {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const bl = makeBlob({ c: [Math.cos(a) * 0.055 * s, Math.sin(a) * 0.055 * s, 0], r: [0.058 * s, 0.04 * s, 0.016 * s], rot: [0, 0, a] });
    parts.push({ geo: blobGeo(bl, (d) => mixC(petal, '#ffffff', smooth(0.3, -0.6, d.x) * 0.4), [16, 10]) });
  }
  parts.push(prim.sphere(0.028 * s, [0, 0, 0.012 * s], center, { scale: [1, 1, 0.6] }));
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// WALRUS (Sunny, Barnaby)
// ---------------------------------------------------------------------------
function buildWalrusNpc(n, pal) {
  const pad = mixHex(pal.main, '#fff4e6', 0.62);
  const flip = tone(pal.main, { l: 0.74 });
  const head = makeBlob({ c: [0, 0.38, 0.05], r: [0.54, 0.44, 0.48], e: 0.97, bumps: [{ d: dir(0, -16), a: 0.08, w: 30 }] });
  const headGeo = blobGeo(head, (d) => mixC(pal.main, pal.dark, smooth(0.5, 1, d.y) * 0.3), [84, 56]);
  const headParts = [{ geo: headGeo }];
  const pads = [-1, 1].map(s => {
    const c = onSurf(head, dir(s * 15, -22), 0.16).add(new THREE.Vector3(0, 0, 0.03));
    return makeBlob({ c: c.toArray(), r: [0.17, 0.14, 0.13], rot: [0, s * 0.25, 0] });
  });
  for (const p of pads) headParts.push({ geo: blobGeo(p, () => pad, [32, 24]) });
  for (const s of [-1, 1]) {
    const b = new THREE.Vector3(s * 0.11, 0.12, 0.44);
    headParts.push({ geo: tubeGeo({ pts: [b, offset(b, s * 0.015, -0.13, 0.03), offset(b, s * 0.01, -0.27, 0.0)], r: t => 0.042 * (1 - t) + 0.004, segs: 12, radial: 12, capStart: false, capEnd: false, col: '#fff6e0' }), gloss: 0.35 });
  }
  const torso = npcTorso(pal, { r: [0.48, 0.5, 0.42], c: [0, 0.76, 0], pear: 0.1, belly: mixHex(pal.main, '#fff4e6', 0.45), bw: 50, bh: 56 });
  const body = [torso.part];
  for (const s of [-1, 1]) {
    body.push({ geo: tubeGeo({ pts: [[s * 0.18, 0.4, 0], [s * 0.2, 0.2, 0.04], [s * 0.21, 0.08, 0.08]], r: 0.12, segs: 6, radial: 14, capEnd: false, col: pal.main }) });
    const foot = makeBlob({ c: [s * 0.22, 0.045, 0.16], r: [0.16, 0.05, 0.2], rot: [0, s * -0.3, 0], bumps: [{ d: [0, 0, 1], a: 0.15, w: 30 }] });
    body.push({ geo: blobGeo(foot, () => flip, [26, 16]) });
  }
  const flipper = (s, o = {}) => ({ geo: tubeGeo({ pts: [[s * 0.42, 1.0, 0.02], o.el || [s * 0.56, 0.84, 0.08], o.hand || [s * 0.62, 0.66, 0.12]], r: t => 0.12 * (1 - t * 0.55) + 0.01, sx: 0.4, up: [0, 0, 1], segs: 12, radial: 16, paint: (t) => mixC(pal.main, flip, smooth(0.5, 0.9, t)) }) });
  const extra = [];
  if (n.shades) {
    body.push(flipper(-1), flipper(1));
    // Star sunglasses: lenses centered on each eye, facing along the eye normal
    const lens = [];
    for (const s of [-1, 1]) {
      const d = dir(s * 30, 14);
      const c = onSurf(head, d, -0.07);
      lens.push(c);
      headParts.push({ geo: starShapeGeo(0.15, 0.075, 5, 0.035), pos: c.toArray(), rot: eulerFacing(d, 0), color: '#ff3f8e', gloss: 0.9 });
      headParts.push({ geo: tubeGeo({ pts: [offset(c, s * 0.1, 0.02, -0.03), offset(c, s * 0.2, 0.03, -0.18), offset(c, s * 0.24, 0.02, -0.34)], r: 0.014, segs: 6, radial: 8, col: '#ffd45c' }), gloss: 0.9 });
    }
    headParts.push({ geo: tubeGeo({ pts: [offset(lens[0], 0.08, 0.01, 0), offset(lens[0].clone().lerp(lens[1], 0.5), 0, 0.03, 0.04), offset(lens[1], -0.08, 0.01, 0)], r: 0.016, segs: 8, radial: 8, col: '#ffd45c' }), gloss: 0.9 });
    // Aloha lei
    const lei = ['#ff6fa8', '#ffd166', '#ff9f43', '#c77dff', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const p = [Math.sin(a) * 0.4, 1.17 + Math.cos(a * 2) * 0.01 - Math.max(0, Math.cos(a)) * 0.06, Math.cos(a) * 0.36 + 0.02];
      body.push({ geo: blossomGeoNpc(lei[i % lei.length], '#fff3b0', 0.85), pos: p, rot: eulerFacing(new THREE.Vector3(Math.sin(a), 0.35, Math.cos(a)), a) });
    }
  } else {
    // Barnaby: hot cocoa mug held forward in right flipper
    body.push(flipper(-1));
    body.push(flipper(1, { el: [0.58, 0.9, 0.18], hand: [0.5, 0.86, 0.36] }));
    body.push(prim.cyl(0.085, 0.075, 0.16, [0.46, 0.94, 0.44], '#ff5d5d', { seg: 20 }));
    body.push(prim.cyl(0.074, 0.074, 0.02, [0.46, 1.015, 0.44], '#7a4a32', { seg: 20 }));
    body.push(prim.torus(0.045, 0.014, [0.55, 0.94, 0.44], '#ff5d5d', { rot: [0, 0, 0] }));
    body.push(prim.sphere(0.03, [0.44, 1.035, 0.43], '#ffffff', { scale: [1, 0.7, 1] }));
    body.push(prim.sphere(0.026, [0.49, 1.03, 0.46], '#ffd6e8', { scale: [1, 0.7, 1] }));
    // Knit scarf + tail
    body.push(ringTube(1.16, 0.4, 0.36, 0.075, (t) => (Math.sin(t * TAU * 7) > 0.2 ? '#e63946' : '#ffffff'), 0.02, 16));
    body.push({ geo: tubeGeo({ pts: [[0.16, 1.12, 0.34], [0.2, 0.96, 0.42], [0.18, 0.78, 0.43]], r: 0.06, sx: 0.4, up: [0, 0, 1], segs: 10, radial: 12, paint: (t) => (Math.sin(t * 20) > 0 ? '#e63946' : '#ffffff') }) });
    // Ribbed beanie + cuff + pom-pom
    const cap = makeBlob({ c: [0, 0.4, 0.04], r: [0.57, 0.47, 0.51], warp: (p) => { const k = lerp(0.8, 1, smooth(0.05, 0.22, p.y)); p.x *= k; p.z *= k; } });
    headParts.push({ geo: blobGeo(cap, (d) => mixC('#3fbfae', '#2a9d8f', smooth(-0.3, 0.3, Math.sin(yawPitch(d)[0] * 0.21))), [64, 44]) });
    headParts.push(prim.torus(0.52, 0.065, [0, 0.6, 0.04], '#ffd166', { rot: [Math.PI / 2, 0, 0], ts: 48 }));
    const pom = makeBlob({ c: [0, 0.9, 0.02], r: [0.12, 0.11, 0.12], bumps: fibDirs(10).map(d => ({ d, a: 0.14, w: 24 })) });
    headParts.push({ geo: blobGeo(pom, () => '#ffffff', [22, 16]) });
  }
  return {
    head, headParts, body,
    face: {
      eyes: { d: [30, 14], size: [9.5, 12.5], style: 'bean', iris: '#3d2b1f' },
      nose: { d: [0, -7], size: [6, 4.2], col: '#2a1328' },
      blush: { on: pads[1], d: [0, 10], size: [26, 20], kind: 'dots' },
      sing: { d: [0, -36], size: [10, 8] },
      extra: [{ on: pads[0], d: [0, 10], size: [26, 20], tile: blushTile('dots', '#ff6f9c', true) }, ...extra]
    }
  };
}

function getNpcGeos(n) {
  if (_npcCache.has(n.id)) return _npcCache.get(n.id);
  const pal = npcPalette(n);
  const spec = n.species === 'wolf' ? buildWolfNpc(n, pal) : (n.species === 'walrus' ? buildWalrusNpc(n, pal) : buildAxolotlNpc(n, pal));
  // Face blush defaults mirror both sides; walrus uses explicit per-pad decals instead
  const faceSpec = { ...spec.face };
  if (n.species === 'walrus') {
    const padBlush = faceSpec.blush; delete faceSpec.blush;
    faceSpec.extra = [...(faceSpec.extra || []), { on: padBlush.on, d: padBlush.d, size: padBlush.size, tile: blushTile('dots', '#ff6f9c', false) }];
  }
  const geos = {
    bodyGeo: bakeShade(mergeParts(spec.body), 0.0, 1.0, 0.8),
    headGeo: mergeParts(spec.headParts),
    ...buildFaceGeos(spec.head, faceSpec)
  };
  _npcCache.set(n.id, geos);
  return geos;
}

function buildNpcRig(def) {
  const { body, face } = critterMats();
  const g = getNpcGeos(def);
  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(g.bodyGeo, body);
  bodyMesh.receiveShadow = true;
  addOutline(bodyMesh);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, NPC_HEAD_Y, 0.03);
  const headMesh = new THREE.Mesh(g.headGeo, body);
  headMesh.castShadow = false;
  headMesh.receiveShadow = true;
  addOutline(headMesh);
  const faceMesh = new THREE.Mesh(g.faceGeo, face);
  const eyesOpen = new THREE.Mesh(g.eyesOpenGeo, face);
  const eyesClosed = new THREE.Mesh(g.eyesClosedGeo, face);
  const singMouth = new THREE.Mesh(g.singMouthGeo, face);
  eyesClosed.visible = singMouth.visible = false;
  for (const m of [faceMesh, eyesOpen, eyesClosed, singMouth]) { m.castShadow = false; m.receiveShadow = false; }
  headGroup.add(headMesh, faceMesh, eyesOpen, eyesClosed, singMouth);
  group.add(bodyMesh, headGroup);
  return { group, bodyMesh, headGroup, headMesh, faceMesh, eyesOpen, eyesClosed, singMouth };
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
  if (App.World) App.World.spaCapyProxy = createSpaCapyProxy(parentGroup, App);
  const npcSkipMeshes = [...(App.World?.spaCapyProxy?.skipMeshes || [])];

  const list = NPC_DEFS.map((def, idx) => {
    const rig = buildNpcRig(def);
    const gy = App.surfaceY ? App.surfaceY(def.x, def.z) : 0.4;
    rig.group.position.set(def.x, gy, def.z);
    rig.bodyMesh.castShadow = Math.hypot(def.x, def.z) < 40;
    parentGroup.add(rig.group);
    npcSkipMeshes.push(rig.headMesh, rig.faceMesh, rig.eyesOpen, rig.eyesClosed, rig.singMouth,
      ...rig.bodyMesh.children, ...rig.headMesh.children);
    const baseYaw = idx === 0 ? 0 : Math.atan2(-def.x, -def.z);
    rig.group.rotation.y = baseYaw;
    return { ...def, ...rig, sp: rig.group, eyesMesh: rig.eyesOpen, _yaw: baseYaw, _baseYaw: baseYaw, _prevT: NaN };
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

    const bob = talking ? Math.abs(Math.sin(t * 7.2)) * 0.08 : Math.sin(t * 2.8 + i * 1.4) * 0.03;
    const breath = Math.sin(t * 2.2 + i) * 0.012;
    n.bodyMesh.position.y = bob * 0.4;
    n.bodyMesh.scale.set(1 + breath, 1 - breath * 0.6, 1 + breath);
    n.headGroup.position.y = NPC_HEAD_Y + bob;
    n.headGroup.rotation.x = talking ? Math.sin(t * 8.5) * 0.07 : Math.sin(t * 2.1 + i) * 0.03;
    n.headGroup.rotation.z = Math.sin(t * 1.9 + i * 2.1) * (talking ? 0.08 : 0.04);
    const blinkMod = (((t + 0.7 + i * 1.13) % 4.1) + 4.1) % 4.1;
    const blink = blinkMod > 3.96;
    n.eyesOpen.visible = !blink;
    n.eyesClosed.visible = blink;
    n.singMouth.visible = talking && Math.sin(t * 9 + i) > 0.2;
  }
}

// Debug / preview hook (character lineup harness)
export function buildNpcPreview(def) {
  return buildNpcRig(def).group;
}
