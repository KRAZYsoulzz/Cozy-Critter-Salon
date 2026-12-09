// ============================================================================
// 12 HAND-SCULPTED SQUISHY CHARACTERS (rebuilt from scratch on critter-kit.js)
//   Each species has its own silhouette, color pattern, ears/tails/fins, anime
//   face decals & native topper. Rigs expose limbs (2–8), tail wag, blink, sing.
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, dist2, TAU, WATER_Y, SQUISHIES, CHAR_SPECS, COSMETICS, WORLD_LAYOUT } from './config.js';
import { buildRigHats, updateRigHats, makePixarHatMat } from './capybara3d-hats.js';
import { loadGlbCharacter, SPECIES_COSMETIC_RIGS } from './glb-models.js';
import { createCritterAI, stepCritterAI, SPA_HANGOUT_SPOTS } from './critter-ai.js';

const SQUISHY_GLB_IDS = [
  'sq_0_mochi', 'sq_1_peaches', 'sq_2_puddles', 'sq_3_gummy',
  'sq_4_boba', 'sq_5_jiggly', 'sq_6_fizz', 'sq_7_sunnybun',
  'sq_8_starla', 'sq_9_twinkle', 'sq_10_glimmer', 'sq_11_lumi',
  'sq_12_ellie'
];
import {
  makeBlob, blobGeo, tubeGeo, mergeParts, bakeShade, prim, starShapeGeo, heartShapeGeo,
  tone, mixHex, mixC, dir, yawPitch, patch, smooth, markTile, blushTile, layers, edge, spotW,
  critterMats, addOutline, onSurf, offset, eulerFacing, fibDirs, nearAny, patchRot,
  pointyEar, buildFaceGeos, bowGeo, featheryGills
} from './critter-kit.js';

const _geoCache = new Map();
let _hatMat = null;
const EMPTY_GEO = new THREE.BufferGeometry();
EMPTY_GEO.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
EMPTY_GEO.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));

function getHatMat() {
  return makePixarHatMat();
}

// ---------------------------------------------------------------------------
// PALETTE — re-tuned for AgX tone mapping (pastels get deeper/saturated bases)
// ---------------------------------------------------------------------------
function palette(sq) {
  const main = tone(sq.col, { s: 1.28, l: 0.86 });
  return {
    main,
    light: mixHex(main, '#fff8f0', 0.68),
    cream: '#fff3e2',
    dark: tone(main, { l: 0.76, s: 1.06 }),
    acc: tone(sq.acc, { s: 1.05 }),
    accLight: mixHex(sq.acc, '#ffffff', 0.5),
    accDark: tone(sq.acc, { l: 0.7 })
  };
}

// ---------------------------------------------------------------------------
// SHARED CHIBI ANATOMY
// ---------------------------------------------------------------------------
const HEAD_C = [0, 0.78, 0.03];
const stdHead = (r, bumps = [], o = {}) => makeBlob({ c: o.c || HEAD_C, r, bumps, e: o.e ?? 0.97, warp: o.warp });

function stdTorso(pal, o = {}) {
  const r = o.r || [0.28, 0.24, 0.25];
  const bl = makeBlob({
    c: o.c || [0, 0.32, 0], r,
    bumps: [{ d: [0, -0.2, 1], a: 0.06, w: 40 }],
    warp: (p) => { const k = 1 + 0.12 * smooth(0.3, -1, p.y / r[1]); p.x *= k; p.z *= k; }
  });
  const paint = o.paint || ((d) => layers(o.col || pal.main, [o.bellyCol || pal.light, o.belly === false ? 0 : edge(patch(d, 0, -10, o.bw || 46, o.bh || 54))]));
  return { bl, part: { geo: blobGeo(bl, paint, [44, 32]) } };
}

function stdLegs(pal, o = {}) {
  const hipY = o.hipY ?? 0.2, x = o.x ?? 0.14, fz = o.fz ?? 0.05;
  const fr = o.footR || [0.115, 0.075, 0.15];
  return [-1, 1].map(s => {
    const footBl = makeBlob({
      c: [0, 0.062 - hipY, fz], r: fr,
      bumps: o.toes ? [-30, 0, 30].map(a => ({ d: dir(a, 4), a: 0.17, w: 13 })) : [{ d: [0, 0, 1], a: 0.06, w: 40 }],
      warp: (p) => { if (p.y < 0) p.y *= 0.55; }
    });
    const footPaint = o.footPaint || ((d) => layers(o.footCol || pal.main, [o.toeCol || pal.main, o.toeCol ? smooth(0.5, 0.66, d.z) * smooth(-0.5, -0.3, d.y) : 0]));
    const parts = [
      { geo: blobGeo(footBl, footPaint, [28, 18]) },
      { geo: tubeGeo({ pts: [[0, 0.04, 0], [0, (0.062 - hipY) * 0.5, 0.01], [0, 0.062 - hipY + 0.03, fz * 0.6]], r: o.legR || 0.07, col: o.legCol || o.footCol || pal.main, segs: 6, radial: 12, capEnd: false }) }
    ];
    return { parts, pivot: [s * x, hipY, o.z ?? 0.02], phase: s, kind: 'leg' };
  });
}

function stdArms(pal, o = {}) {
  const y = o.y ?? 0.44, x = o.x ?? 0.24, len = o.len ?? 0.19;
  return [-1, 1].map(s => {
    const tip = [s * (o.tx ?? 0.08), -len, o.tz ?? 0.07];
    const hand = (t, from) => layers(o.col || pal.main, [o.handCol || pal.main, o.handCol ? smooth(from - 0.05, from + 0.05, t) : 0]);
    const geo = o.flat
      ? tubeGeo({ pts: [[0, 0, 0], [s * 0.06, -len * 0.5, 0.0], tip], r: t => lerp(o.r0 ?? 0.085, o.r1 ?? 0.04, t), sx: 0.42, up: [s, 0, 0], segs: 10, radial: 14, paint: (t) => hand(t, 0.7) })
      : tubeGeo({ pts: [[0, 0, 0], [s * 0.05, -len * 0.5, 0.03], tip], r: t => lerp(o.r0 ?? 0.068, o.r1 ?? 0.064, t), segs: 10, radial: 14, paint: (t) => hand(t, 0.8) });
    return { parts: [{ geo }], pivot: [s * x, y, o.z ?? 0.03], phase: -s, kind: 'arm', amp: 0.7 };
  });
}

function quadLegs(pal, o) {
  const legs = [];
  for (const fz of [o.front, o.back]) {
    for (const s of [-1, 1]) {
      const len = o.top - 0.065;
      const parts = [
        { geo: tubeGeo({ pts: [[0, 0.02, 0], [0, -len * 0.5, 0.005], [0, -len + 0.03, 0.012]], r: t => lerp(o.r0 ?? 0.075, o.r1 ?? 0.066, t), segs: 10, radial: 14, capEnd: false, paint: (t) => layers(pal.main, [o.sockCol || pal.main, o.sockCol ? smooth((o.sockFrom ?? 0.62) - 0.05, (o.sockFrom ?? 0.62) + 0.05, t) : 0]) }) },
        { geo: blobGeo(makeBlob({ c: [0, -len + 0.005, 0.02], r: o.pawR || [0.08, 0.06, 0.095], warp: (p) => { if (p.y < 0) p.y *= 0.5; } }), () => o.pawCol || o.sockCol || pal.main, [20, 14]), gloss: o.pawGloss || 0 }
      ];
      // Diagonal trot pairing: front-left + back-right share a phase
      const phase = (fz === o.front ? s : -s);
      legs.push({ parts, pivot: [s * o.x, o.top, fz], phase, kind: 'leg' });
    }
  }
  return legs;
}

// ---------------------------------------------------------------------------
// NATIVE TOPPERS
// ---------------------------------------------------------------------------
function strawberryGeo(s = 1) {
  const seeds = fibDirs(34, 0.7);
  const bl = makeBlob({
    r: [0.12 * s, 0.14 * s, 0.12 * s], bumps: [{ d: [0, -1, 0], a: 0.12, w: 30 }],
    warp: (p) => { const k = 0.56 + 0.44 * smooth(-1, 0.7, p.y / (0.14 * s)); p.x *= k; p.z *= k; }
  });
  const parts = [{ geo: blobGeo(bl, (d) => (nearAny(d, seeds, 6.5) && d.y < 0.78 ? '#ffe58a' : (d.y > 0.8 ? '#e3204b' : '#ff2e5c')), [36, 24]), gloss: 0.35 }];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    parts.push({ geo: tubeGeo({ pts: [[0, 0.125 * s, 0], [Math.cos(a) * 0.07 * s, 0.145 * s, Math.sin(a) * 0.07 * s], [Math.cos(a) * 0.14 * s, 0.11 * s, Math.sin(a) * 0.14 * s]], r: t => 0.036 * s * Math.sin(Math.PI * Math.min(1, 0.06 + t)), sx: 0.3, up: [0, 1, 0], segs: 8, radial: 10, col: '#3fa34d', capStart: false, capEnd: false }) });
  }
  parts.push({ geo: tubeGeo({ pts: [[0, 0.12 * s, 0], [0.01 * s, 0.19 * s, 0], [0.035 * s, 0.22 * s, 0]], r: 0.014 * s, col: '#2d7a3a', segs: 6, radial: 8 }) });
  return mergeParts(parts);
}

function blossomGeo(petal = '#ff8fb8', center = '#ffd166', s = 1) {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const bl = makeBlob({ c: [Math.cos(a) * 0.055 * s, Math.sin(a) * 0.055 * s, 0], r: [0.058 * s, 0.04 * s, 0.016 * s], rot: [0, 0, a], bumps: [{ d: [1, 0, 0], a: 0.12, w: 30 }] });
    parts.push({ geo: blobGeo(bl, (d) => (d.x < -0.3 ? tone(petal, { l: 1.12, s: 0.8 }) : petal), [16, 10]) });
  }
  parts.push(prim.sphere(0.028 * s, [0, 0, 0.012 * s], center, { scale: [1, 1, 0.6] }));
  return mergeParts(parts);
}

function lilyPadGeo() {
  const parts = [
    prim.cyl(0.24, 0.235, 0.03, [0, 0, 0], '#3fae5a', { seg: 28, t0: 0.35, tl: TAU - 0.7 }),
    prim.cyl(0.18, 0.18, 0.032, [0, 0.001, 0], '#52c46e', { seg: 28, t0: 0.35, tl: TAU - 0.7 })
  ];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const bl = makeBlob({ c: [Math.cos(a) * 0.05, 0.05, Math.sin(a) * 0.05], r: [0.028, 0.07, 0.018], rot: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55] });
    parts.push({ geo: blobGeo(bl, (d) => (d.y > 0.4 ? '#ffd0e4' : '#ff7fb0'), [14, 10]) });
  }
  parts.push(prim.sphere(0.03, [0, 0.04, 0], '#ffd166'));
  return mergeParts(parts);
}

function grapesGeo() {
  const parts = [];
  const rows = [[3, 0.06, 0], [3, 0.045, -0.065], [2, 0.03, -0.125], [1, 0, -0.175]];
  let n = 0;
  for (const [cnt, rad, y] of rows) {
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * TAU + y * 6;
      parts.push(prim.sphere(0.052, [Math.cos(a) * rad, y, Math.sin(a) * rad], n++ % 2 ? '#8e3fc9' : '#a861e0', { gloss: 0.6 }));
    }
  }
  parts.push({ geo: tubeGeo({ pts: [[0, 0.04, 0], [0.02, 0.09, 0], [0.05, 0.11, 0]], r: 0.013, col: '#6b4226', segs: 6, radial: 8 }) });
  parts.push({ geo: tubeGeo({ pts: [[0.01, 0.06, 0], [0.08, 0.09, 0.02], [0.15, 0.06, 0.03]], r: t => 0.04 * Math.sin(Math.PI * Math.min(1, 0.05 + t)), sx: 0.3, up: [0, 1, 0], segs: 8, radial: 10, col: '#4caf50', capStart: false, capEnd: false }) });
  return mergeParts(parts);
}

function lemonGeo() {
  const bl = makeBlob({ r: [0.1, 0.08, 0.08], bumps: [{ d: [1, 0, 0], a: 0.28, w: 16 }, { d: [-1, 0, 0], a: 0.22, w: 16 }] });
  return mergeParts([
    { geo: blobGeo(bl, (d) => (d.y > 0.5 ? '#fff08a' : '#ffe14d'), [26, 18]), gloss: 0.3 },
    { geo: tubeGeo({ pts: [[0.02, 0.07, 0], [0.07, 0.12, 0.02], [0.14, 0.1, 0.03]], r: t => 0.038 * Math.sin(Math.PI * Math.min(1, 0.06 + t)), sx: 0.3, up: [0, 1, 0], segs: 8, radial: 10, col: '#4caf50', capStart: false, capEnd: false }) }
  ]);
}

function cottonCandyGeo(pink, blue) {
  const parts = [];
  const pts = [[0, 0, 0, 0.09, pink], [0.07, 0.04, 0.02, 0.07, blue], [-0.06, 0.05, 0.03, 0.07, pink], [0.01, 0.1, -0.02, 0.065, blue], [-0.02, 0.03, -0.07, 0.06, pink]];
  for (const [x, y, z, r, c] of pts) {
    const bl = makeBlob({ c: [x, y, z], r: [r, r * 0.9, r], bumps: fibDirs(7, x * 10).map(d => ({ d, a: 0.14, w: 26 })) });
    parts.push({ geo: blobGeo(bl, () => c, [18, 12]) });
  }
  parts.push(prim.cyl(0.012, 0.012, 0.14, [0, -0.1, 0], '#fff3e6'));
  return mergeParts(parts);
}

function pineappleGeo() {
  const bl = makeBlob({ r: [0.095, 0.12, 0.095] });
  const parts = [{
    geo: blobGeo(bl, (d) => {
      const [y, p] = yawPitch(d);
      const a = Math.sin((y * 0.18 + p * 0.22) * Math.PI / 4.5), b = Math.sin((y * 0.18 - p * 0.22) * Math.PI / 4.5);
      return (Math.abs(a) < 0.18 || Math.abs(b) < 0.18) ? '#d98e1c' : '#ffc23d';
    }, [32, 22])
  }];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU, h = k % 2 ? 0.13 : 0.18;
    parts.push({ geo: tubeGeo({ pts: [[0, 0.1, 0], [Math.cos(a) * 0.03, 0.1 + h * 0.6, Math.sin(a) * 0.03], [Math.cos(a) * 0.07, 0.1 + h, Math.sin(a) * 0.07]], r: t => 0.032 * (1 - t), sx: 0.35, up: [Math.cos(a), 0, Math.sin(a)], segs: 8, radial: 10, capStart: false, capEnd: false, col: k % 2 ? '#3a9d4a' : '#2f8a3e' }) });
  }
  return mergeParts(parts);
}

function crystalClusterGeo(col, tip) {
  const parts = [];
  for (const [x, z, h, r, tilt] of [[0, 0, 0.22, 0.05, 0], [0.06, 0.02, 0.15, 0.036, 0.4], [-0.055, 0.01, 0.13, 0.034, -0.45]]) {
    parts.push({ geo: tubeGeo({ pts: [[x, 0, z], [x + tilt * h * 0.5, h * 0.7, z], [x + tilt * h * 0.6, h, z]], r: t => (t < 0.7 ? r : r * (1 - (t - 0.7) / 0.3)), radial: 6, segs: 6, capStart: false, capEnd: false, paint: (t) => mixC(col, tip, t) }), gloss: 0.8, glow: 0.15 });
  }
  return mergeParts(parts);
}

function crownGeo() {
  const parts = [prim.cyl(0.17, 0.15, 0.07, [0, 0.035, 0], '#ffcf3f', { seg: 28, gloss: 0.9 })];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + Math.PI / 2;
    const x = Math.cos(a) * 0.155, z = Math.sin(a) * 0.155;
    parts.push({ geo: tubeGeo({ pts: [[x, 0.05, z], [x * 1.04, 0.11, z * 1.04], [x * 1.08, 0.16, z * 1.08]], r: t => 0.035 * (1 - t) + 0.004, radial: 8, segs: 6, capStart: false, capEnd: false, col: '#ffcf3f' }), gloss: 0.9 });
    parts.push(prim.sphere(0.022, [x * 1.09, 0.17, z * 1.09], k % 2 ? '#7ae7ff' : '#ff6fa8', { gloss: 0.9 }));
  }
  parts.push({ geo: heartShapeGeo(0.045, 0.02), pos: [0, 0.04, 0.165], color: '#ff3d7f', gloss: 0.9 });
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// 12 SPECIES BUILDERS  → { head, body[], limbs[], tail, topper[], face, hat? }
// ---------------------------------------------------------------------------
const BUILD = {};

BUILD.cat = (sq, pal) => {
  const stripe = tone(pal.main, { l: 0.8, s: 1.12 });
  const head = stdHead([0.45, 0.35, 0.40], [
    { d: dir(64, -26), a: 0.11, w: 24 }, { d: dir(-64, -26), a: 0.11, w: 24 }, { d: dir(0, -20), a: 0.05, w: 24 }
  ]);
  const headGeo = blobGeo(head, (d) => layers(mixC(pal.main, stripe, smooth(0.62, 0.98, d.y) * 0.6), [pal.light, edge(patch(d, 0, -27, 36, 22))]), [72, 48]);
  const torso = stdTorso(pal);
  const earOpts = { yaw: 36, pitch: 44, len: 0.25, out: 0.08, r: 0.14, col: pal.main, inner: mixHex(pal.acc, '#ffffff', 0.55), tip: stripe, tipFrom: 0.7 };
  return {
    head,
    body: [{ geo: headGeo }, torso.part, pointyEar(head, -1, earOpts), pointyEar(head, 1, earOpts)],
    limbs: [...stdLegs(pal, { toeCol: pal.light }), ...stdArms(pal, { handCol: pal.light })],
    tail: {
      parts: [{ geo: tubeGeo({ pts: [[0, 0, 0], [0, 0.02, -0.15], [0.02, 0.17, -0.27], [0.06, 0.36, -0.24], [0.1, 0.44, -0.12]], r: t => 0.05 + 0.014 * t, segs: 28, paint: (t) => layers(pal.main, [stripe, Math.max(smooth(0.7, 0.76, t), smooth(0.33, 0.35, t) * smooth(0.43, 0.41, t), smooth(0.51, 0.53, t) * smooth(0.61, 0.59, t))]) }) }],
      pivot: [0, 0.2, -0.2], amp: 0.5
    },
    topper: [{ geo: strawberryGeo(1), pos: offset(onSurf(head, dir(24, 62)), 0, 0.09, 0).toArray(), rot: [0.15, 0, -0.38] }],
    face: {
      eyes: { d: [25, -3], size: [13, 16], style: 'lash', iris: '#16a874', roll: 4 },
      mouth: { d: [0, -23], size: [7, 4], kind: 'cat' },
      nose: { d: [0, -13.5], size: [3.4, 2.6], col: '#d6336c' },
      blush: { d: [47, -15], size: [12, 8], kind: 'whiskers', col: '#ff5c8a' },
      extra: [{ d: [0, 40], size: [15, 12], tile: markTile('tabby', stripe, stripe) }]
    }
  };
};

BUILD.bunny = (sq, pal) => {
  const head = stdHead([0.44, 0.36, 0.40], [
    { d: dir(52, -30), a: 0.09, w: 26 }, { d: dir(-52, -30), a: 0.09, w: 26 }, { d: dir(0, -22), a: 0.05, w: 22 }
  ]);
  const inner = mixHex(pal.acc, '#ffffff', 0.35);
  const headGeo = blobGeo(head, (d) => layers(pal.main, [pal.cream, edge(patch(d, 0, -30, 40, 24))]), [72, 48]);
  const ear = (pts) => ({ geo: tubeGeo({ pts, r: t => 0.066 + 0.042 * Math.sin(Math.PI * Math.min(1, t * 1.15)), sx: 0.4, sy: 1, up: [0, 0, 1], segs: 22, radial: 16, capStart: false, paint: (t, nd) => layers(pal.main, [pal.acc, smooth(0.86, 0.94, t)], [inner, smooth(0.18, 0.4, nd.z) * smooth(0.04, 0.1, t) * smooth(0.94, 0.86, t)]) }) });
  const bl = onSurf(head, dir(-17, 62), 0.12), br = onSurf(head, dir(17, 62), 0.12);
  const torso = stdTorso(pal, { bellyCol: pal.cream });
  const pom = makeBlob({ c: [0, 0.22, -0.25], r: [0.11, 0.1, 0.1], bumps: fibDirs(9).map(d => ({ d, a: 0.13, w: 24 })) });
  return {
    head,
    body: [
      { geo: headGeo }, torso.part,
      ear([bl, offset(bl, -0.03, 0.2, -0.04), offset(bl, -0.06, 0.4, -0.04), offset(bl, -0.06, 0.5, 0.0)]),
      ear([br, offset(br, 0.03, 0.2, -0.05), offset(br, 0.14, 0.33, -0.04), offset(br, 0.27, 0.3, 0.02), offset(br, 0.35, 0.2, 0.06)]),
      { geo: blobGeo(pom, () => '#fffaf5', [22, 16]) }
    ],
    limbs: [...stdLegs(pal, { footR: [0.115, 0.075, 0.19], toeCol: pal.cream }), ...stdArms(pal, { handCol: pal.cream })],
    tail: null,
    topper: [{ geo: blossomGeo('#ff7fae', '#ffd166', 1.15), pos: offset(onSurf(head, dir(-40, 40)), -0.02, 0.01, 0.02).toArray(), rot: eulerFacing(dir(-40, 40), 0.3) }],
    face: {
      eyes: { d: [25, -2], size: [13, 16.5], style: 'lash', iris: '#e0457b', roll: 5 },
      mouth: { d: [0, -25], size: [7, 5], kind: 'bunny' },
      nose: { d: [0, -15], size: [3.2, 2.4], col: '#e05285' },
      blush: { d: [46, -16], size: [11, 8], kind: 'lines', col: '#ff6f9c' }
    }
  };
};

BUILD.frog = (sq, pal) => {
  const spotCol = tone(sq.acc, { l: 1.05 });
  const belly = '#fff1ad';
  const head = makeBlob({
    c: [0, 0.7, 0.04], r: [0.5, 0.3, 0.42], e: 0.95,
    bumps: [{ d: dir(30, 40), a: 0.32, w: 20 }, { d: dir(-30, 40), a: 0.32, w: 20 }, { d: dir(70, -20), a: 0.06, w: 30 }, { d: dir(-70, -20), a: 0.06, w: 30 }]
  });
  const spots = [dir(150, 35), dir(-150, 35), dir(180, 8), dir(122, 4), dir(-122, 4), dir(180, 62), dir(95, 38), dir(-95, 38)];
  const headGeo = blobGeo(head, (d) => {
    const [y, p] = yawPitch(d);
    return layers(pal.main, [spotCol, spotW(d, spots, 11)], [belly, smooth(-12, -19, p) * smooth(84, 74, Math.abs(y))]);
  }, [76, 50]);
  const bodySpots = [dir(160, 20), dir(-160, 20), dir(180, 45), dir(130, -10), dir(-130, -10)];
  const torso = stdTorso(pal, { r: [0.3, 0.22, 0.26], c: [0, 0.29, 0], paint: (d) => layers(pal.main, [spotCol, spotW(d, bodySpots, 13)], [belly, edge(patch(d, 0, -8, 50, 56))]) });
  const footCol = tone(pal.main, { l: 0.9 });
  return {
    head,
    body: [{ geo: headGeo }, torso.part],
    limbs: [...stdLegs(pal, { toes: true, footR: [0.15, 0.06, 0.16], footCol, hipY: 0.18, x: 0.15 }), ...stdArms(pal, { y: 0.4, len: 0.16, handCol: footCol })],
    tail: null,
    topper: [{ geo: lilyPadGeo(), pos: [0.02, 0.985, -0.06], rot: [0.12, 0, -0.1] }],
    face: {
      eyes: { d: [30, 43], size: [13, 14], style: 'round', iris: '#f2a900' },
      mouth: { d: [0, -14], size: [30, 6], kind: 'wide' },
      blush: { d: [54, -6], size: [10, 7], kind: 'soft', col: '#ff7a9c' },
      sing: { d: [0, -18], size: [10, 8] }
    },
    hat: [0, 0.92, 0]
  };
};

BUILD.bear = (sq, pal) => {
  const head = stdHead([0.45, 0.35, 0.40], [
    { d: dir(0, -24), a: 0.17, w: 24 }, { d: dir(60, -24), a: 0.05, w: 30 }, { d: dir(-60, -24), a: 0.05, w: 30 }
  ]);
  const muzzle = mixHex(pal.light, '#fff3e6', 0.4);
  const headGeo = blobGeo(head, (d) => layers(pal.main, [muzzle, edge(patch(d, 0, -25, 28, 21))]), [72, 48]);
  const innerEar = mixHex(pal.light, pal.acc, 0.3);
  const ears = [-1, 1].map(s => {
    const bl = makeBlob({ c: onSurf(head, dir(s * 44, 50), 0.12).toArray(), r: [0.125, 0.12, 0.075], rot: [-0.15, s * 0.4, 0] });
    return { geo: blobGeo(bl, (d) => layers(pal.main, [innerEar, smooth(0.36, 0.52, d.z) * smooth(0.8, 0.68, d.y)]), [28, 20]) };
  });
  const torso = stdTorso(pal, { r: [0.3, 0.25, 0.27] });
  return {
    head,
    body: [{ geo: headGeo }, torso.part, ...ears, prim.sphere(0.07, [0, 0.24, -0.26], pal.main)],
    limbs: [...stdLegs(pal, { toeCol: muzzle, x: 0.15 }), ...stdArms(pal, { handCol: muzzle, x: 0.26, r0: 0.075, r1: 0.07 })],
    tail: null,
    topper: [{ geo: grapesGeo(), pos: offset(onSurf(head, dir(-32, 58)), 0, 0.12, 0).toArray(), rot: [0.1, 0, 0.4] }],
    face: {
      eyes: { d: [27, 2], size: [12.5, 15], style: 'round', iris: '#f4a124', roll: 3 },
      mouth: { d: [0, -31], size: [6, 3.4], kind: 'cat' },
      nose: { d: [0, -16], size: [5.5, 4], col: '#3b1747' },
      blush: { d: [48, -14], size: [11, 8], kind: 'soft', col: '#ff6f9c' },
      sing: { d: [0, -32], size: [7, 6] },
      extra: [{ on: torso.bl, d: [0, -4], size: [17, 17], tile: markTile('heart', tone(pal.acc, { l: 1.15 }), '#ffffff') }]
    }
  };
};

BUILD.panda = (sq, pal) => {
  const dark = tone(sq.acc, { l: 0.92 });
  const white = mixHex(pal.main, '#ffffff', 0.55);
  const head = stdHead([0.46, 0.36, 0.40], [
    { d: dir(58, -28), a: 0.08, w: 26 }, { d: dir(-58, -28), a: 0.08, w: 26 }, { d: dir(0, -22), a: 0.06, w: 22 }
  ]);
  const headGeo = blobGeo(head, (d) => layers(white,
    ['#ffffff', edge(patch(d, 0, -26, 30, 20))],
    [dark, Math.max(edge(patchRot(d, 24, -6, 12, 17, 30), 0.12), edge(patchRot(d, -24, -6, 12, 17, -30), 0.12))]
  ), [76, 50]);
  const ears = [-1, 1].map(s => {
    const bl = makeBlob({ c: onSurf(head, dir(s * 46, 48), 0.12).toArray(), r: [0.12, 0.115, 0.075], rot: [-0.15, s * 0.4, 0] });
    return { geo: blobGeo(bl, () => dark, [22, 14]) };
  });
  const torso = stdTorso(pal, { paint: (d) => { const p = yawPitch(d)[1]; return layers(white, ['#ffffff', edge(patch(d, 0, -12, 44, 40))], [dark, smooth(9, 17, p)]); } });
  return {
    head,
    body: [{ geo: headGeo }, torso.part, ...ears, prim.sphere(0.06, [0, 0.24, -0.25], white)],
    limbs: [...stdLegs(pal, { footCol: dark }), ...stdArms(pal, { col: dark })],
    tail: null,
    topper: [{ geo: bowGeo('#ff6fae', 1.25), pos: offset(onSurf(head, dir(-30, 58)), 0, 0.02, 0).toArray(), rot: [-0.35, -0.45, 0.35] }],
    face: {
      eyes: { d: [24, -4], size: [11.5, 14.5], style: 'sparkle', iris: '#ff5fa2', roll: -6 },
      mouth: { d: [0, -27], size: [6, 3.6], kind: 'cat' },
      nose: { d: [0, -17], size: [4.2, 3], col: '#2a1030' },
      blush: { d: [50, -18], size: [10, 7], kind: 'soft', col: '#ff7fb0' }
    }
  };
};

BUILD.duck = (sq, pal) => {
  const orange = '#ff9a1f';
  const head = stdHead([0.43, 0.36, 0.40]);
  const headGeo = blobGeo(head, () => pal.main, [52, 36]);
  const billC = onSurf(head, dir(0, -14), 0.06).add(new THREE.Vector3(0, -0.01, 0.07));
  const bill = makeBlob({ c: billC.toArray(), r: [0.18, 0.06, 0.15], e: 0.9, rot: [0.12, 0, 0] });
  const billGeo = blobGeo(bill, (d) => (d.y > -0.05 ? orange : '#ea7a10'), [36, 22]);
  const tuftBase = onSurf(head, dir(0, 86), 0.1);
  const tufts = [-1, 0, 1].map(k => ({ geo: tubeGeo({ pts: [tuftBase, offset(tuftBase, k * 0.04, 0.1, -0.01), offset(tuftBase, k * 0.07, 0.17, -0.07)], r: t => 0.034 * (1 - t) + 0.004, segs: 8, radial: 10, capStart: false, capEnd: false, col: tone(pal.main, { l: 0.95 }) }) }));
  const torso = stdTorso(pal, { bellyCol: mixHex(pal.main, '#fffbe8', 0.55) });
  const tailF = { geo: tubeGeo({ pts: [[0, 0.3, -0.22], [0, 0.34, -0.32], [0, 0.44, -0.36]], r: t => 0.08 * (1 - t) + 0.01, sx: 0.4, up: [1, 0, 0], segs: 8, radial: 12, capEnd: false, col: pal.main }) };
  return {
    head,
    body: [{ geo: headGeo }, { geo: billGeo, gloss: 0.3 }, ...tufts, torso.part, tailF],
    limbs: [
      ...stdLegs(pal, { toes: true, footR: [0.14, 0.05, 0.17], footCol: orange, legCol: orange, legR: 0.05 }),
      ...stdArms(pal, { flat: true, x: 0.26, y: 0.44, len: 0.2, tx: 0.12, tz: -0.06, handCol: tone(pal.main, { l: 0.92 }) })
    ],
    tail: null,
    topper: [{ geo: lemonGeo(), pos: offset(onSurf(head, dir(34, 58)), 0, 0.07, 0).toArray(), rot: [0.2, 0.3, -0.5] }],
    face: {
      eyes: { d: [27, 8], size: [12, 15], style: 'round', iris: '#1d5fa8', roll: 2 },
      blush: { d: [50, -10], size: [11, 8], kind: 'soft', col: '#ff8a7a' },
      sing: { on: bill, d: [0, -40], size: [26, 18] }
    }
  };
};

BUILD.octo = (sq, pal) => {
  const pink = mixHex(sq.acc, '#ffffff', 0.25);
  const head = makeBlob({
    c: [0, 0.68, 0], r: [0.44, 0.47, 0.42],
    bumps: [{ d: dir(0, -15), a: 0.04, w: 30 }],
    warp: (p) => { if (p.y < 0) { const k = 1 + 0.14 * smooth(0, -1, p.y / 0.47); p.x *= k; p.z *= k; } }
  });
  const spots = [dir(140, 40), dir(-140, 40), dir(180, 62), dir(100, 58), dir(-100, 58), dir(160, 12), dir(-160, 12)];
  const spotC = tone(sq.acc, { l: 0.95 });
  const headGeo = blobGeo(head, (d) => layers(mixC(pal.main, pink, smooth(0.15, 0.95, d.y)), [spotC, spotW(d, spots, 9)]), [72, 50]);
  const sucker = mixHex(sq.acc, '#ffffff', 0.45);
  const tentacle = (k) => {
    const a = (k / 8) * TAU + TAU / 16;
    const ca = Math.sin(a), sa = Math.cos(a);
    const P = (rad, y) => [ca * rad, y, sa * rad];
    return { geo: tubeGeo({ pts: [P(0.24, 0.36), P(0.36, 0.16), P(0.52, 0.06), P(0.64, 0.08), P(0.7, 0.17)], r: t => 0.105 * (1 - t) + 0.03, segs: 22, radial: 14, paint: (t, nd) => layers(mixC(pal.main, pink, t * 0.5), [sucker, smooth(-0.1, -0.3, nd.y) * smooth(0.1, 0.2, t)]) }) };
  };
  const evens = [0, 2, 4, 6].map(tentacle), odds = [1, 3, 5, 7].map(tentacle);
  return {
    head,
    body: [{ geo: headGeo }],
    limbs: [
      { parts: evens, pivot: [0, 0, 0], phase: 1, axis: 'y', amp: 0.28, kind: 'tentacle' },
      { parts: odds, pivot: [0, 0, 0], phase: -1, axis: 'y', amp: 0.28, kind: 'tentacle' }
    ],
    tail: null,
    topper: [{ geo: cottonCandyGeo('#ffa3cf', '#9fe8ff'), pos: offset(onSurf(head, dir(-22, 66)), 0, 0.1, 0).toArray(), rot: [0, 0, 0.35] }],
    face: {
      eyes: { d: [24, -8], size: [13.5, 17], style: 'sparkle', iris: '#7b2cbf', roll: 3 },
      mouth: { d: [0, -27], size: [4.5, 4.5], kind: 'o' },
      blush: { d: [46, -20], size: [11, 8], kind: 'lines', col: '#ff6fa8' }
    },
    hat: [0, 1.06, 0]
  };
};

function marineBody(pal, o) {
  const body = makeBlob({ c: [0, 0.34, -0.04], r: [0.33, 0.3, 0.34], warp: (p) => { const k = 1 + 0.08 * smooth(0.2, -1, p.y / 0.3); p.x *= k; p.z *= k; } });
  const head = makeBlob({
    c: [0, 0.76, 0.05], r: [0.42, 0.35, 0.38],
    bumps: [{ d: dir(0, -20), a: 0.12, w: 22 }, { d: dir(14, -24), a: 0.06, w: 12 }, { d: dir(-14, -24), a: 0.06, w: 12 }]
  });
  const parts = [
    { geo: blobGeo(head, o.headPaint, [72, 48]) },
    { geo: blobGeo(body, o.bodyPaint, [48, 34]) },
    { geo: tubeGeo({ pts: [[0, 0.24, -0.26], [0, 0.16, -0.44], [0, 0.13, -0.6]], r: t => lerp(0.15, 0.055, t), segs: 12, radial: 16, capEnd: false, paint: o.tailPaint }) }
  ];
  for (const s of [-1, 1]) {
    const fl = makeBlob({ c: [s * 0.11, 0.12, -0.67], r: [0.13, 0.035, 0.085], rot: [0, s * 0.6, s * -0.1], bumps: [{ d: [s, 0, 0], a: 0.2, w: 30 }] });
    parts.push({ geo: blobGeo(fl, (d) => mixC(o.flukeA, o.flukeB, smooth(-0.6, 0.9, d.x * s)), [22, 14]) });
  }
  const flippers = [-1, 1].map(s => ({
    parts: [{ geo: tubeGeo({ pts: [[0, 0, 0], [s * 0.12, -0.08, 0.05], [s * 0.21, -0.17, 0.06]], r: t => 0.085 * (1 - t * 0.55) + 0.012, sx: 0.36, up: [0, 0, 1], segs: 12, radial: 14, paint: (t) => layers(o.flipCol, [o.flipTip, smooth(0.62, 0.78, t)]) }) }],
    pivot: [s * 0.27, 0.42, 0.05], phase: -s, kind: 'arm', amp: 0.8
  }));
  return { head, body, parts, flippers };
}

BUILD.seal = (sq, pal) => {
  const top = mixHex(pal.main, sq.acc, 0.35);
  const m = marineBody(pal, {
    headPaint: (d) => layers(mixC(pal.main, top, smooth(0.2, 0.95, d.y)), [pal.cream, edge(patch(d, 0, -24, 34, 22))]),
    bodyPaint: (d) => layers(pal.main, [pal.cream, edge(patch(d, 0, -5, 52, 60))]),
    tailPaint: () => pal.main,
    flukeA: pal.main, flukeB: top, flipCol: pal.main, flipTip: top
  });
  return {
    head: m.head,
    body: m.parts,
    limbs: m.flippers,
    tail: null,
    topper: [{ geo: pineappleGeo(), pos: offset(onSurf(m.head, dir(0, 80)), 0, 0.1, -0.02).toArray(), rot: [0, 0, -0.15] }],
    face: {
      eyes: { d: [27, 2], size: [13, 16], style: 'sparkle', iris: '#1f7a8c', roll: 2 },
      mouth: { d: [0, -31], size: [6, 3.6], kind: 'cat' },
      nose: { d: [0, -14], size: [5, 3.4], col: '#3a1c24' },
      blush: { d: [17, -24], size: [8, 6], kind: 'dots' },
      sing: { d: [0, -32], size: [7, 6] }
    },
    hat: [0, 1.02, 0.04]
  };
};

BUILD.narwhal = (sq, pal) => {
  const deep = tone(pal.main, { l: 0.72, s: 1.1 });
  const speck = fibDirs(40, 1.3).filter(d => d.y > -0.1);
  const pinkA = tone(sq.acc, { l: 1.0 }), pinkB = mixHex(sq.acc, '#ffffff', 0.4);
  const belly = mixHex(pal.main, '#ffffff', 0.6), fleck = mixHex(pal.main, '#ffffff', 0.45);
  const m = marineBody(pal, {
    headPaint: (d) => layers(mixC(pal.main, deep, smooth(0.0, 0.9, d.y)), [fleck, d.y > 0.2 ? spotW(d, speck, 4.5, 1.5) : 0], [belly, edge(patch(d, 0, -26, 40, 22))]),
    bodyPaint: (d) => layers(mixC(pal.main, deep, smooth(-0.2, 0.9, d.y)), [fleck, d.y > 0 ? spotW(d, speck, 6, 1.8) : 0], [belly, edge(patch(d, 0, -5, 52, 60))]),
    tailPaint: (t) => mixC(pal.main, pinkA, smooth(0.3, 1, t)),
    flukeA: pinkA, flukeB: pinkB, flipCol: pal.main, flipTip: pinkA
  });
  const hb = onSurf(m.head, dir(0, 34), 0.04);
  const horn = { geo: tubeGeo({ pts: [hb, offset(hb, 0, 0.17, 0.07), offset(hb, 0, 0.34, 0.13)], r: t => 0.058 * (1 - t) + 0.002, segs: 22, radial: 12, capStart: false, capEnd: false, paint: (t, nd, ang) => (Math.sin(ang + t * 32) > 0 ? '#ffe39a' : '#ffb3dd') }), gloss: 0.7 };
  return {
    head: m.head,
    body: [...m.parts, horn],
    limbs: m.flippers,
    tail: null,
    topper: [{ geo: starShapeGeo(0.09, 0.04, 5, 0.03), pos: offset(onSurf(m.head, dir(-40, 46)), 0, 0.02, 0).toArray(), rot: eulerFacing(dir(-40, 46), 0.3), color: '#ff7fbf', gloss: 0.5 }],
    face: {
      eyes: { d: [27, 2], size: [13, 16], style: 'sparkle', iris: '#e83e8c', roll: 3 },
      mouth: { d: [0, -31], size: [6, 3.6], kind: 'smile' },
      nose: { d: [0, -15], size: [3.2, 2.4], col: '#2b2a5a' },
      blush: { d: [44, -16], size: [11, 8], kind: 'soft', col: '#ff8ad0' },
      sing: { d: [0, -32], size: [7, 6] }
    },
    hat: [0, 1.03, -0.08]
  };
};

function quadHead(c, r, bumps) { return makeBlob({ c, r, bumps, e: 0.97 }); }

BUILD.unicorn = (sq, pal) => {
  const body = makeBlob({ c: [0, 0.48, -0.02], r: [0.26, 0.24, 0.36], warp: (p) => { p.y += 0.04 * (p.z / 0.36) ** 2; } });
  const head = quadHead([0, 0.9, 0.24], [0.34, 0.32, 0.33], [{ d: dir(0, -25), a: 0.2, w: 28 }]);
  const snout = mixHex(pal.main, '#ffffff', 0.55);
  const headGeo = blobGeo(head, (d) => layers(pal.main, [snout, edge(patch(d, 0, -30, 30, 22))]), [72, 48]);
  const bodyGeo = blobGeo(body, (d) => layers(pal.main, [pal.light, smooth(-0.45, -0.65, d.y)]), [48, 34]);
  const neck = { geo: tubeGeo({ pts: [[0, 0.56, 0.16], [0, 0.7, 0.2], [0, 0.82, 0.22]], r: 0.13, segs: 6, radial: 16, col: pal.main }) };
  const mane = ['#ff8fc7', '#c79bff', '#8fd3ff', '#8ff0c8', '#ffe08a', '#ffb38a'];
  // Flowing rainbow crest: slim ribbon locks along the head-top & neck, alternating sides
  const crest = [
    onSurf(head, dir(0, 72), 0.06), onSurf(head, dir(180, 84), 0.06), onSurf(head, dir(180, 60), 0.06),
    onSurf(head, dir(180, 36), 0.06), new THREE.Vector3(0, 0.72, 0.1), new THREE.Vector3(0, 0.62, 0.06)
  ];
  const ribbon = (b, side, len, col, droop = 1) => ({
    geo: tubeGeo({
      pts: [b, offset(b, side * 0.03, 0.06, -0.04), offset(b, side * 0.09, 0.02 * droop, -0.12 * len), offset(b, side * 0.11, -0.12 * droop, -0.16 * len), offset(b, side * 0.08, -0.22 * droop, -0.14 * len)],
      r: t => 0.062 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.85)) + 0.006, sx: 0.42, up: [1, 0, 0], segs: 18, radial: 12, capStart: false,
      paint: (t) => mixC(col, '#ffffff', smooth(0.55, 1, t) * 0.45)
    })
  });
  const locks = crest.map((b, i) => ribbon(b, i % 2 ? 1 : -1, 1 + i * 0.08, mane[i]));
  locks.push(...crest.slice(1, 5).map((b, i) => ribbon(b, i % 2 ? -1 : 1, 0.85, mane[(i + 3) % mane.length], 0.8)));
  const fore = onSurf(head, dir(-6, 66), 0.06);
  locks.push({ geo: tubeGeo({ pts: [fore, offset(fore, -0.04, 0.07, 0.05), offset(fore, -0.09, 0.04, 0.10), offset(fore, -0.12, -0.02, 0.09)], r: t => 0.052 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.85)) + 0.006, sx: 0.45, up: [1, 0, 0], segs: 14, radial: 12, capStart: false, paint: (t) => mixC(mane[0], '#ffffff', smooth(0.5, 1, t) * 0.45) }) });
  const hb = onSurf(head, dir(0, 46), 0.04);
  const horn = { geo: tubeGeo({ pts: [hb, offset(hb, 0, 0.15, 0.06), offset(hb, 0, 0.29, 0.1)], r: t => 0.052 * (1 - t) + 0.002, segs: 24, radial: 12, capStart: false, capEnd: false, paint: (t, nd, ang) => mixC('#ffd45c', '#fff6d0', smooth(-0.3, 0.3, Math.sin(ang + t * 30))) }), gloss: 0.9 };
  const earOpts = { yaw: 34, pitch: 52, len: 0.14, out: 0.05, r: 0.075, col: pal.main, inner: mixHex(pal.acc, '#ff9ecf', 0.6), back: -0.04 };
  const tailLocks = ['#ff8fc7', '#c79bff', '#8fd3ff', '#8ff0c8'].map((c, i) => ({ geo: tubeGeo({ pts: [[0, 0, 0], [(i - 1.5) * 0.03, 0.05, -0.1], [(i - 1.5) * 0.06, 0.0, -0.22], [(i - 1.5) * 0.07, -0.16, -0.27], [(i - 1.5) * 0.05, -0.3, -0.22]], r: t => 0.05 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.88)) + 0.006, sx: 0.5, up: [1, 0, 0], segs: 18, radial: 10, paint: (t) => mixC(c, '#ffffff', smooth(0.55, 1, t) * 0.4) }) }));
  return {
    head,
    body: [{ geo: headGeo }, { geo: bodyGeo }, neck, ...locks, horn, pointyEar(head, -1, earOpts), pointyEar(head, 1, earOpts)],
    limbs: quadLegs(pal, { x: 0.14, top: 0.36, front: 0.2, back: -0.22, sockCol: null, pawCol: '#ffd45c', pawGloss: 0.7, pawR: [0.07, 0.055, 0.075] }),
    tail: { parts: tailLocks, pivot: [0, 0.6, -0.36], amp: 0.45 },
    topper: [{ geo: blossomGeo('#ffb3e0', '#ffd166', 1), pos: offset(onSurf(head, dir(-38, 50)), 0, 0.02, 0).toArray(), rot: eulerFacing(dir(-38, 50), 0.4) }],
    face: {
      eyes: { d: [26, 4], size: [12.5, 16], style: 'lash', iris: '#9b5de5', roll: 5 },
      mouth: { d: [0, -36], size: [7, 4], kind: 'smile' },
      blush: { d: [46, -12], size: [10, 7], kind: 'soft', col: '#ff8ac6' },
      sing: { d: [0, -36], size: [8, 7] },
      extra: [-1, 1].map(s => ({ on: body, d: [s * 88, 8], size: [13, 13], tile: markTile('star', '#ffd45c', '#ffffff') }))
    },
    hat: [0, 1.12, 0.10]
  };
};

BUILD.fox = (sq, pal) => {
  const cream = '#fff1fb';
  const sock = tone(pal.main, { l: 0.68 });
  const body = makeBlob({ c: [0, 0.42, -0.04], r: [0.25, 0.23, 0.34] });
  const head = quadHead([0, 0.84, 0.2], [0.4, 0.34, 0.36], [
    { d: dir(0, -18), a: 0.22, w: 22 }, { d: dir(72, -26), a: 0.16, w: 16 }, { d: dir(-72, -26), a: 0.16, w: 16 }
  ]);
  const headGeo = blobGeo(head, (d) => {
    const [y, p] = yawPitch(d);
    return layers(pal.main, [cream, Math.max(smooth(-6, -14, p) * smooth(100, 88, Math.abs(y)), edge(patch(d, 0, -22, 22, 14)))]);
  }, [72, 48]);
  const bodyGeo = blobGeo(body, (d) => layers(pal.main, [cream, smooth(-0.4, -0.6, d.y)]), [48, 34]);
  const ruff = makeBlob({ c: [0, 0.58, 0.18], r: [0.19, 0.17, 0.13], bumps: [-50, -25, 0, 25, 50].map(a => ({ d: dir(a, -55), a: 0.28, w: 12 })) });
  const neck = { geo: tubeGeo({ pts: [[0, 0.5, 0.12], [0, 0.64, 0.17], [0, 0.74, 0.19]], r: 0.12, segs: 6, radial: 16, col: pal.main }) };
  const earOpts = { yaw: 34, pitch: 50, len: 0.3, out: 0.08, r: 0.15, col: pal.main, inner: cream, tip: sock, tipFrom: 0.72, innerTo: 0.7 };
  const gem = prim.oct(0.05, onSurf(head, dir(0, 26), 0.02).toArray(), sq.acc, { scale: [0.9, 1.25, 0.6], gloss: 1, glow: 0.25 });
  return {
    head,
    body: [{ geo: headGeo }, { geo: bodyGeo }, neck, { geo: blobGeo(ruff, () => cream, [30, 20]) }, pointyEar(head, -1, earOpts), pointyEar(head, 1, earOpts), gem],
    limbs: quadLegs(pal, { x: 0.13, top: 0.32, front: 0.18, back: -0.22, sockCol: sock, sockFrom: 0.55, pawR: [0.075, 0.055, 0.09] }),
    tail: {
      parts: [{ geo: tubeGeo({ pts: [[0, 0, 0], [0, 0.1, -0.16], [0, 0.32, -0.27], [0.04, 0.52, -0.2], [0.09, 0.6, -0.05]], r: t => 0.07 + 0.11 * Math.sin(Math.PI * Math.pow(t, 0.8)), segs: 28, radial: 18, paint: (t) => layers(pal.main, [mixC(sq.acc, '#ffffff', smooth(0.72, 1, t) * 0.5), smooth(0.66, 0.76, t)]) }) }],
      pivot: [0, 0.5, -0.34], amp: 0.55
    },
    topper: [{ geo: crystalClusterGeo('#b46bff', sq.acc), pos: offset(onSurf(head, dir(-30, 56)), 0, 0.02, 0).toArray(), rot: [0.1, 0, 0.4] }],
    face: {
      eyes: { d: [28, 2], size: [12.5, 15.5], style: 'lash', iris: '#1fb5a5', roll: 8 },
      mouth: { d: [0, -30], size: [6, 3.5], kind: 'cat' },
      nose: { d: [0, -16], size: [4, 3], col: '#2a1030' },
      blush: { d: [46, -14], size: [9, 6], kind: 'soft', col: '#ff7fd0' },
      sing: { d: [0, -31], size: [7, 6] }
    },
    hat: [0, 1.08, 0.21]
  };
};

BUILD.axolotl = (sq, pal) => {
  const gillCol = '#ff4f8f';
  const finCol = mixHex(pal.main, '#ffffff', 0.45);
  const head = makeBlob({ c: [0, 0.74, 0.04], r: [0.5, 0.32, 0.4], e: 0.95, bumps: [{ d: dir(0, -12), a: 0.04, w: 30 }] });
  const headGeo = blobGeo(head, (d) => {
    const [y, p] = yawPitch(d);
    return layers(pal.main, [pal.light, smooth(-17, -25, p) * smooth(100, 78, Math.abs(y))]);
  }, [76, 50]);
  const gills = featheryGills(head, pal.main, gillCol, 1);
  const torso = stdTorso(pal);
  return {
    head,
    body: [{ geo: headGeo }, torso.part, ...gills],
    limbs: [...stdLegs(pal, { footR: [0.1, 0.07, 0.13], footCol: mixHex(pal.main, gillCol, 0.25) }), ...stdArms(pal, { handCol: mixHex(pal.main, gillCol, 0.25) })],
    tail: {
      parts: [{ geo: tubeGeo({ pts: [[0, 0, 0], [0, 0.0, -0.2], [0, 0.06, -0.38], [0, 0.14, -0.5]], r: t => 0.1 * (1 - t) + 0.02, sx: t => 1.0 + 0.7 * smooth(0.1, 0.6, t), sy: 0.55, up: [0, 1, 0], segs: 20, radial: 16, paint: (t, nd, ang) => layers(pal.main, [finCol, smooth(0.72, 0.88, Math.abs(Math.cos(ang))) * smooth(0.1, 0.2, t)]) }) }],
      pivot: [0, 0.22, -0.22], amp: 0.45
    },
    topper: [{ geo: crownGeo(), pos: [0, 1.04, 0.02], rot: [-0.08, 0, 0] }],
    face: {
      eyes: { d: [33, 4], size: [9.5, 11.5], style: 'bean', iris: '#7a2550' },
      mouth: { d: [0, -14], size: [22, 5], kind: 'wide' },
      blush: { d: [50, -8], size: [10, 7], kind: 'soft', col: '#ff6f9c' },
      sing: { d: [0, -16], size: [9, 8] },
      extra: [-1, 1].map(s => ({ d: [s * 50, -8], size: [8, 6], tile: blushTile('freckles', '#ffd166', s < 0), lift: 0.0052 }))
    },
    hat: [0, 0.98, 0.04]
  };
};

// ---------------------------------------------------------------------------
// GEOMETRY CACHE
// ---------------------------------------------------------------------------
function offsetArr(pos, pivot) {
  const p = pos || [0, 0, 0];
  return [p[0] + pivot[0], p[1] + pivot[1], p[2] + pivot[2]];
}

const SMOOTH_AQUATIC_SPECIES = new Set(['frog', 'octo', 'narwhal', 'axolotl']);

function getSquishyRigGeos(sqIndex) {
  if (_geoCache.has(sqIndex)) return _geoCache.get(sqIndex);
  const sq = SQUISHIES[sqIndex] || SQUISHIES[0];
  const pal = palette(sq);
  const spec = (BUILD[sq.sp] || BUILD.cat)(sq, pal);
  const furAmt = SMOOTH_AQUATIC_SPECIES.has(sq.sp) ? 0.15 : 0.96;
  const keep = (list) => list.map(p => ({ ...p, keep: true }));
  const bodyGeo = bakeShade(mergeParts(keep(spec.body), furAmt), 0.0, 0.75, 0.8);
  const limbs = spec.limbs.map(l => ({ ...l, geo: bakeShade(mergeParts(keep(l.parts), furAmt), -0.25, 0.1, 0.84) }));
  const tail = spec.tail ? { ...spec.tail, geo: mergeParts(keep(spec.tail.parts), furAmt) } : null;
  const topperGeo = spec.topper?.length ? mergeParts(keep(spec.topper), furAmt * 0.5) : null;
  // Static all-in-one body for world Squishies (one draw call + outline)
  const staticParts = [...spec.body, ...(spec.topper || [])];
  for (const l of spec.limbs) for (const p of l.parts) staticParts.push({ ...p, pos: offsetArr(p.pos, l.pivot) });
  if (spec.tail) for (const p of spec.tail.parts) staticParts.push({ ...p, pos: offsetArr(p.pos, spec.tail.pivot) });
  const npcBodyGeo = bakeShade(mergeParts(staticParts, furAmt), 0.0, 0.75, 0.8);
  const face = buildFaceGeos(spec.head, spec.face);
  const geos = { sq, bodyGeo, limbs, tail, topperGeo, npcBodyGeo, ...face, hat: spec.hat || null };
  _geoCache.set(sqIndex, geos);
  return geos;
}

// ---------------------------------------------------------------------------
// RIG ASSEMBLY
// ---------------------------------------------------------------------------
const MAX_LIMBS = 4;

function makeSlot(mat, outline = false, thin = false) {
  const m = new THREE.Mesh(EMPTY_GEO, mat);
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  if (outline) m.userData.outline = addOutline(m, thin);
  m.visible = false;
  return m;
}
function setSlot(m, geo) {
  m.geometry = geo || EMPTY_GEO;
  m.visible = Boolean(geo);
  if (m.userData.outline) m.userData.outline.geometry = m.geometry;
}

function hatOffsetFor(sqIndex) {
  return getSquishyRigGeos(sqIndex).hat || [0, 1.03, 0.03];
}

function assembleSquishyRig(sqIndex, playable = false) {
  const { body, face } = critterMats();
  const group = new THREE.Group();
  const squashPivot = new THREE.Group();
  group.add(squashPivot);

  const bodyMesh = makeSlot(body, true);
  const faceMesh = makeSlot(face);
  const eyesOpen = makeSlot(face);
  const eyesClosed = makeSlot(face);
  const singMouth = makeSlot(face);
  for (const m of [faceMesh, eyesOpen, eyesClosed, singMouth]) m.receiveShadow = false;
  const hatAnchor = new THREE.Group();
  squashPivot.add(bodyMesh, faceMesh, eyesOpen, eyesClosed, singMouth, hatAnchor);

  const limbSlots = [];
  let tailSlot = null, nativeTopper = null, hatMeshes = {}, axolotlGills = [];
  if (playable) {
    for (let i = 0; i < MAX_LIMBS; i++) { const m = makeSlot(body, true, true); limbSlots.push(m); squashPivot.add(m); }
    tailSlot = makeSlot(body, true, true);
    nativeTopper = makeSlot(body, true, true);
    squashPivot.add(tailSlot, nativeTopper);
    const built = buildRigHats(hatAnchor, getHatMat());
    hatMeshes = built.hatMeshes; axolotlGills = built.axolotlGills;
    for (const m of Object.values(hatMeshes)) { m.visible = false; m.castShadow = false; }
  }

  const glbSlot = new THREE.Group();
  squashPivot.add(glbSlot);
  const rig = {
    group, sp: group, squashPivot, glbSlot, bodyMesh, mesh: bodyMesh, faceMesh,
    eyesOpen, eyesClosed, singMouth, nativeTopper, hatAnchor, hatMeshes, axolotlGills,
    limbSlots, tailSlot, limbs: [], tail: null, sq: null, playable, activeIndex: -1,
    feetL: null, feetR: null, _glb: null, _glbReqId: 0, _lastEq: null, _lastFurId: null
  };
  populateRig(rig, sqIndex);
  const outlines = [bodyMesh, tailSlot, nativeTopper, ...limbSlots].filter(Boolean).map(m => m.userData.outline);
  rig._skipMeshes = [faceMesh, eyesOpen, eyesClosed, singMouth, nativeTopper, tailSlot, ...limbSlots, ...axolotlGills, ...outlines].filter(Boolean);
  return rig;
}

function hideProceduralSquishy(rig) {
  const list = [rig.bodyMesh, rig.faceMesh, rig.eyesOpen, rig.eyesClosed, rig.singMouth, rig.nativeTopper, rig.tailSlot, ...rig.limbSlots];
  for (const m of list) {
    if (!m) continue;
    m.visible = false;
    if (m.userData?.outline) m.userData.outline.visible = false;
  }
}

function applySquishyGlbCosmetics(rig, eq, t = 0) {
  if (!rig._glb || !rig.playable || !eq) return;
  const fur = COSMETICS.fur.find(f => f.id === eq.fur) || COSMETICS.fur[0];
  // Preserve each Squishy's iconic native coat on 'cocoa'; apply any custom fur smoothly!
  rig._glb.applyFur(fur, t);
  rig._glb.cosmetics?.apply(eq);
}

function attachSquishyGlb(rig, sqIndex) {
  const glbId = SQUISHY_GLB_IDS[sqIndex];
  if (!glbId) return;
  const reqId = ++rig._glbReqId;
  rig._glb = null;
  if (rig.hatAnchor.parent !== rig.squashPivot) {
    rig.squashPivot.add(rig.hatAnchor);
    rig.hatAnchor.scale.setScalar(1);
    rig.hatAnchor.rotation.set(0, 0, 0);
  }
  while (rig.glbSlot.children.length) rig.glbSlot.remove(rig.glbSlot.children[0]);
  loadGlbCharacter(glbId, { castShadow: rig.playable, withCosmetics: rig.playable }).then(ctrl => {
    if (rig._glbReqId !== reqId) return;
    rig._glb = ctrl;
    rig.glbSlot.add(ctrl.root);
    hideProceduralSquishy(rig);
    if (rig.playable && ctrl.rigSpec) {
      // Mount hatAnchor directly on the animated Head/Top bone mount with per-species calibrated crown fit!
      (ctrl.hatMount || ctrl.root).add(rig.hatAnchor);
      rig.hatAnchor.position.set(...ctrl.rigSpec.hatPos);
      rig.hatAnchor.scale.setScalar(ctrl.rigSpec.hatScale);
      rig.hatAnchor.rotation.set(ctrl.rigSpec.hatRotX || 0, 0, 0);
      if (rig._lastEq) applySquishyGlbCosmetics(rig, rig._lastEq, 0);
    }
  }).catch(() => {});
}

function populateRig(rig, sqIndex) {
  const g = getSquishyRigGeos(sqIndex);
  rig.sq = g.sq;
  rig.activeIndex = sqIndex;
  setSlot(rig.bodyMesh, rig.playable ? g.bodyGeo : g.npcBodyGeo);
  rig.bodyMesh.castShadow = rig.playable;
  setSlot(rig.faceMesh, g.faceGeo);
  setSlot(rig.eyesOpen, g.eyesOpenGeo);
  setSlot(rig.eyesClosed, g.eyesClosedGeo);
  setSlot(rig.singMouth, g.singMouthGeo);
  rig.eyesClosed.visible = false;
  rig.singMouth.visible = false;
  rig.limbs = [];
  if (rig.playable) {
    rig.limbSlots.forEach((m, i) => {
      const l = g.limbs[i];
      setSlot(m, l ? l.geo : null);
      m.rotation.set(0, 0, 0);
      if (l) {
        m.position.set(...l.pivot);
        rig.limbs.push({ obj: m, phase: l.phase, axis: l.axis || 'x', amp: l.amp ?? 1, kind: l.kind });
      }
    });
    setSlot(rig.tailSlot, g.tail ? g.tail.geo : null);
    rig.tail = g.tail ? { obj: rig.tailSlot, amp: g.tail.amp ?? 0.4 } : null;
    if (g.tail) { rig.tailSlot.position.set(...g.tail.pivot); rig.tailSlot.rotation.set(0, 0, 0); }
    setSlot(rig.nativeTopper, g.topperGeo);
    rig.feetL = rig.limbs[0]?.obj || null;
    rig.feetR = rig.limbs[1]?.obj || null;
  }
  rig.hatAnchor.position.set(...hatOffsetFor(sqIndex));
  attachSquishyGlb(rig, sqIndex);
}

function makeContactShadow() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(24,10,42,0.62)');
  gr.addColorStop(0.65, 'rgba(24,10,42,0.24)');
  gr.addColorStop(1, 'rgba(24,10,42,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
  );
  m.renderOrder = 2;
  return m;
}

function applyHatToRig(rig, hatId) {
  const isNone = hatId === 'none';
  const showUniversal = !isNone && Boolean(hatId && COSMETICS.hat.some(h => h.id === hatId));
  if (rig.nativeTopper) rig.nativeTopper.visible = !rig._glb && !showUniversal && !isNone && rig.nativeTopper.geometry !== EMPTY_GEO;
  for (const [id, mesh] of Object.entries(rig.hatMeshes)) mesh.visible = showUniversal && (id === hatId);
  for (const gm of rig.axolotlGills) gm.visible = showUniversal && (hatId === 'axolotl');
}

function applyGaitPose(rig, spec, P, t, inWater) {
  const wAmp = P.slideT > 0 ? 0 : clamp((P.spd || 0) / 10, 0, 1);
  const ph = P.wPh || 0;
  let bobY = 0, rollZ = 0, pitchX = 0, footL = 0, footR = 0;

  if (P.slideT > 0) {
    pitchX = 0.28; footL = 0.55; footR = 0.55;
  } else if (inWater) {
    bobY = Math.sin(t * 3.4) * 0.04;
    pitchX = spec.gait === 'slide' ? 0.16 : -0.06;
    footL = Math.sin(t * 9) * 0.48; footR = -footL;
  } else if (!P.grounded) {
    pitchX = clamp(-(P.vy || 0) * 0.025, -0.30, 0.26);
    footL = -0.35; footR = 0.35;
  } else if (spec.gait === 'hop') {
    bobY = Math.abs(Math.sin(ph)) * 0.24 * wAmp;
    footL = footR = Math.sin(ph) * 0.45 * wAmp;
    pitchX = Math.cos(ph) * 0.12 * wAmp;
  } else if (spec.gait === 'waddle') {
    bobY = Math.abs(Math.sin(ph)) * 0.08 * wAmp;
    rollZ = Math.sin(ph) * 0.17 * wAmp;
    footL = Math.sin(ph) * 0.55 * wAmp; footR = -footL;
  } else if (spec.gait === 'float') {
    bobY = 0.12 + Math.sin(t * 3.6) * 0.07;
    pitchX = wAmp * 0.18;
    footL = Math.sin(t * 5.2) * 0.4; footR = -footL;
  } else if (spec.gait === 'gallop' || spec.gait === 'pounce' || spec.gait === 'trot') {
    bobY = Math.abs(Math.sin(ph * 1.15)) * 0.14 * wAmp;
    pitchX = Math.sin(ph) * 0.1 * wAmp + 0.04 * wAmp;
    footL = Math.sin(ph) * 0.7 * wAmp; footR = -footL;
  } else {
    bobY = Math.abs(Math.sin(ph)) * 0.10 * wAmp;
    rollZ = Math.sin(ph) * 0.07 * wAmp;
    footL = Math.sin(ph) * 0.55 * wAmp; footR = -footL;
  }
  const idle = (1 - wAmp) * Math.sin(t * 2.2) * 0.08;
  const idleBreath = Math.sin(t * 2.8) * 0.02;
  rig.squashPivot.position.y = bobY;
  rig.squashPivot.rotation.set(pitchX, 0, rollZ);
  rig.squashPivot.scale.set((P.sx || 1) + idleBreath * 0.5, (P.sy || 1) - idleBreath * 0.4, (P.sx || 1) + idleBreath * 0.5);
  for (const l of rig.limbs) {
    const v = ((l.phase < 0 ? footL : footR) + (l.kind === 'arm' ? idle : 0)) * l.amp;
    if (l.axis === 'y') l.obj.rotation.y = v + Math.sin(t * 3 + l.phase) * 0.1;
    else l.obj.rotation.x = v;
  }
  if (rig.tail) rig.tail.obj.rotation.y = Math.sin(t * (4 + wAmp * 6)) * rig.tail.amp * (0.5 + wAmp * 0.5);
}

export function createPlayableSquishy3D(scene, app) {
  const rig = assembleSquishyRig(0, true);
  const shadow = makeContactShadow();
  rig.group.visible = false;
  shadow.visible = false;
  scene.add(rig.group, shadow);

  const playable = Object.assign(rig, {
    shadow, _yaw: 0, _prevT: NaN, _lastHat: null, _popT: 0,
    setSpecies(idx) {
      const i = clamp(Math.floor(idx), 0, SQUISHIES.length - 1);
      if (i === playable.activeIndex) return;
      populateRig(playable, i);
    },
    setCosmetics(eq, t = 0) {
      const eff = eq || app.P?.eq || { fur: 'cocoa', makeup: 'none', blush: 'none', hat: 'yuzu' };
      const hatId = eff.hat !== undefined ? eff.hat : 'yuzu';
      const cosKey = `${eff.fur || ''}|${eff.makeup || ''}|${eff.blush || ''}|${hatId}`;
      if (cosKey !== playable._lastCosKey) {
        playable._lastCosKey = cosKey;
        if (hatId !== playable._lastHat) { playable._lastHat = hatId; playable._popT = 0.24; }
      }
      playable._lastEq = eff;
      applyHatToRig(playable, hatId);
      applySquishyGlbCosmetics(playable, eff, t);
    }
  });
  playable.meshes = [rig.bodyMesh, rig.faceMesh, rig.eyesOpen, rig.eyesClosed, rig.singMouth, rig.nativeTopper, rig.tailSlot, ...rig.limbSlots];
  const skipMeshes = [shadow, ...rig._skipMeshes, ...Object.values(rig.hatMeshes || {})].filter(Boolean);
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
  if (rig._glb) {
    rig.eyesOpen.visible = false;
    rig.eyesClosed.visible = false;
    rig.singMouth.visible = false;
  } else {
    rig.eyesOpen.visible = !closed;
    rig.eyesClosed.visible = closed;
    rig.singMouth.visible = singing;
    if (singing) rig.singMouth.scale.setScalar(1 + Math.sin(t * 24) * 0.04);
  }

  const glbSpec = rig._glb?.rigSpec;
  const hatOff = glbSpec ? glbSpec.hatPos : hatOffsetFor(rig.activeIndex);
  const baseRotX = glbSpec ? (glbSpec.hatRotX || 0) : 0;
  rig.hatAnchor.position.set(hatOff[0], hatOff[1] + (showcase ? 0 : clamp((P.hatBob || 0) * 0.018, -0.015, 0.10)), hatOff[2]);
  rig.hatAnchor.rotation.set(baseRotX, 0, showcase ? 0 : clamp((P.hatTilt || 0) * 0.55, -0.20, 0.20));

  const isGlam = app.state === 'glam';
  const shY = isGlam ? 180.365 : (Math.max(baseFloor, P.inSpa ? 0.42 : WATER_Y) + 0.036);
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
  rig.setCosmetics(app.UI?.previewEq || P.eq, t);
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
  const visualY = showcase ? baseFloor : (inSpaFloat ? 0.42 + (spec.submergeY ?? -0.28) : (inWaterFloat ? WATER_Y + (spec.submergeY ?? -0.28) : P.y + (P.stepSmoothY || 0)));

  rig.group.position.set(isGlam ? 0 : P.x, visualY, isGlam ? 0 : P.z);
  const targetYaw = isGlam ? 0 : (Math.PI / 2 - (P.ang || 0));
  const diff = Math.atan2(Math.sin(targetYaw - rig._yaw), Math.cos(targetYaw - rig._yaw));
  rig._yaw = snap ? targetYaw : rig._yaw + diff * clamp(dt * 12, 0, 1);
  rig.group.rotation.y = rig._yaw + (showcase ? 0 : (P.slamSpin || 0));

  const chonkyOn = P.chonkyT > 0 || G?.chonkyT > 0 || app.Arcade?.buffs?.chonkyT > 0;
  const chonky = chonkyOn ? 1.55 : (app.Player3D?.group?.scale?.x || 1);
  rig.group.scale.setScalar(chonky);
  if (rig._glb) {
    // Let Blender-authored skeletal animation drive locomotion & idle cleanly (no code-gen double-wobble!)
    rig.squashPivot.position.y = 0;
    rig.squashPivot.rotation.set(P.slideT > 0 ? 0.14 : 0, 0, 0);
    rig.squashPivot.scale.set(P.sx || 1, P.sy || 1, P.sx || 1);
  } else {
    applyGaitPose(rig, spec, P, t, inSpaFloat || inWaterFloat);
  }
  if (rig._popT > 0) {
    rig._popT = Math.max(0, rig._popT - dt);
    rig.squashPivot.scale.multiplyScalar(1 + Math.sin((rig._popT / 0.24) * Math.PI) * 0.12);
  }
  updatePlayableFaceAndShadow(rig, spec, P, app, t, showcase, inSpaFloat || inWaterFloat, visualY, chonky, baseFloor);
  updateRigHats(rig.hatMeshes, rig._lastHat, t);
  if (rig._glb) {
    const wAmp = P.slideT > 0 ? 0 : clamp((P.spd || 0) / 10, 0, 1);
    const anim = (!showcase && !P.grounded && !(inSpaFloat || inWaterFloat))
      ? 'jump'
      : (P.singT > 0 ? 'happy' : (wAmp > 0.12 ? 'walk' : 'idle'));
    rig._glb.play(anim);
    rig._glb.update(dt);
  }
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
      const spot = SPA_HANGOUT_SPOTS[i % SPA_HANGOUT_SPOTS.length];
      gx = spot.x; gz = spot.z;
      rig.group.position.set(gx, App.surfaceY(gx, gz), gz);
    } else {
      gx = sq.x; gz = i === 11 ? sq.z - 12 : sq.z;
      rig.group.position.set(gx, Math.max(App.surfaceY(gx, gz), WATER_Y - 0.12), gz);
    }
    const ai = createCritterAI(`sq_${i}`, gx, gz, {
      kind: rescued ? 'hangout' : 'wild',
      speed: rescued ? (1.65 + (i % 4) * 0.16) : 1.15,
      radius: rescued ? 16 : 3.2
    });
    rig.group.rotation.y = ai.yaw;
    rig.group.visible = !isPlayingThis && dist2(P.x, P.z, gx, gz) <= 165;
    parentGroup.add(rig.group);
    skipBucket.push(...rig._skipMeshes);
    return Object.assign(rig, { x: gx, z: gz, _yaw: ai.yaw, _prevT: NaN, _ai: ai, _wasRescued: rescued });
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
  const { G, P, World, state } = App;

  // Build peer list of Spa Town friends & NPCs so hangout critters mingle naturally!
  const peers = [];
  for (let i = 0; i < (World?.npcs?.length || 0); i++) {
    const n = World.npcs[i];
    if (n) peers.push({ id: n.id, x: n.x, z: n.z });
  }
  if (World?.spaCapyProxy?.group?.visible) {
    peers.push({ id: 'mochi_hangout', x: World.spaCapyProxy.x, z: World.spaCapyProxy.z });
  }
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s && G.activeChar !== `sq_${i}` && G.squishies[i]) {
      peers.push({ id: `sq_${i}`, x: s.x ?? s.group.position.x, z: s.z ?? s.group.position.z });
    }
  }

  for (let i = 0; i < list.length; i++) {
    const sqObj = list[i], sq = sqObj.sq;
    if (G.activeChar === `sq_${i}`) { sqObj.group.visible = false; continue; }

    const rescued = Boolean(G.squishies[i]);
    const rawDt = Number.isFinite(sqObj._prevT) ? t - sqObj._prevT : 0.016;
    const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
    sqObj._prevT = t;

    // Newly rescued friend teleports smoothly into the Spa Town Critter Hangout!
    if (rescued && !sqObj._wasRescued) {
      sqObj._wasRescued = true;
      const spot = SPA_HANGOUT_SPOTS[i % SPA_HANGOUT_SPOTS.length];
      sqObj._ai = createCritterAI(`sq_${i}`, spot.x, spot.z, {
        kind: 'hangout',
        speed: 1.65 + (i % 4) * 0.16,
        radius: 16
      });
    } else if (!rescued && sqObj._wasRescued) {
      sqObj._wasRescued = false;
      const wx = sq.x, wz = i === 11 ? sq.z - 12 : sq.z;
      sqObj._ai = createCritterAI(`sq_${i}`, wx, wz, { kind: 'wild', speed: 1.15, radius: 3.2 });
    }

    let gx = sqObj.x ?? sq.x;
    let gz = sqObj.z ?? sq.z;
    let anim = rescued ? 'idle' : 'idle';
    if (sqObj._ai && state !== 'glam' && state !== 'name') {
      const step = stepCritterAI(sqObj._ai, dt, t, App, {
        peers: rescued ? peers : null,
        name: sq.name
      });
      gx = step.x;
      gz = step.z;
      sqObj._yaw = step.yaw;
      anim = step.anim;
    }
    sqObj.x = gx;
    sqObj.z = gz;

    const gy = rescued
      ? App.surfaceY(gx, gz)
      : Math.max(App.surfaceY(gx, gz), WATER_Y - 0.12);
    if (dist2(P.x, P.z, gx, gz) > 165) { sqObj.group.visible = false; continue; }
    sqObj.group.visible = true;
    sqObj.group.position.set(gx, gy, gz);
    sqObj.group.rotation.y = sqObj._yaw;

    if (sqObj._glb) {
      sqObj.squashPivot.position.y = 0;
      sqObj.squashPivot.scale.set(1, 1, 1);
      sqObj.squashPivot.rotation.set(0, 0, 0);
      sqObj.eyesOpen.visible = false;
      sqObj.eyesClosed.visible = false;
      sqObj._glb.play(anim);
      sqObj._glb.update(dt);
    } else {
      const hop = anim === 'walk' ? Math.abs(Math.sin(t * 7.2 + i)) * 0.12 : (anim === 'happy' ? Math.abs(Math.sin(t * 4.2 + i)) * 0.18 : Math.sin(t * 2.2 + i) * 0.05 + 0.06);
      const sqW = Math.sin(t * 6.4 + i * 2) * (anim === 'happy' ? 0.06 : 0.03);
      sqObj.squashPivot.position.y = hop;
      sqObj.squashPivot.scale.set(1 + sqW, 1 - sqW * 0.85, 1 + sqW);
      sqObj.squashPivot.rotation.z = Math.sin(t * 1.9 + i) * 0.04;
      const blink = (((t + 0.9 + i * 0.77) % 4.2) + 4.2) % 4.2 > 4.06;
      const sleepy = !rescued && Math.sin(t * 1.4 + i) > 0.35;
      sqObj.eyesOpen.visible = !(blink || sleepy);
      sqObj.eyesClosed.visible = blink || sleepy;
    }
  }
}

// Debug / preview hook (used by the character lineup harness)
export function buildSquishyPreview(sqIndex, playable = true, hatId = null) {
  const rig = assembleSquishyRig(sqIndex, playable);
  if (playable) applyHatToRig(rig, hatId);
  return rig;
}
