// ============================================================================
// GLB CHARACTER MODEL LOADER, PIXAR SHADING, 1024px FUR RECOLORER &
// STUDIO 3D CONFORMAL COSMETICS RIG (EYESHADOW, 3D LASHES, BLUSH, CHARMS, EYEWEAR)
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { COSMETICS, TAU } from './config.js';
import { starShapeGeo, heartShapeGeo } from './critter-kit.js';

const _loader = new GLTFLoader();
const _cache = new Map();
const _recolorCache = new Map();
const _triCache = new Map();
const _patchCache = new Map();
const _mkTexCache = new Map();
const _blTexCache = new Map();
const _cPat = new THREE.Color();

// ============================================================================
// PER-SPECIES CALIBRATED COSMETIC ANCHORS (MEASURED FROM ALL 13 .GLB MESHES)
// ============================================================================
export const SPECIES_COSMETIC_RIGS = {
  capybara_base: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.148, 0.305], hatScale: 0.78, hatRotX: 0.05,
    eyeL: [-0.200, 0.962, 0.445], eyeR: [0.200, 0.962, 0.445],
    eyeNrmL: [-0.74, 0.08, 0.67], eyeNrmR: [0.74, 0.08, 0.67],
    eyeSize: [0.175, 0.165], eyeCutout: [0.21, 0.19], lashArc: [0.056, 0.044],
    cheekL: [-0.232, 0.858, 0.468], cheekR: [0.232, 0.858, 0.468],
    cheekNrmL: [-0.76, -0.05, 0.65], cheekNrmR: [0.76, -0.05, 0.65],
    cheekSize: [0.180, 0.130], charmScale: 1.0,
    snoutBridge: [0, 1.032, 0.568], glassesWrap: true, glassesLensScale: 1.04,
    templeBack: [0.238, 0.995, 0.275],
    mustache: [0, 0.785, 0.658], mustacheScale: 1.0
  },
  sq_0_mochi: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.116, 0.085], hatScale: 0.66, hatRotX: 0.04,
    eyeL: [-0.148, 0.735, 0.325], eyeR: [0.142, 0.735, 0.325],
    eyeNrmL: [-0.26, 0.02, 0.96], eyeNrmR: [0.26, 0.02, 0.96],
    eyeSize: [0.165, 0.145], eyeCutout: [0.26, 0.25], lashArc: [0.062, 0.052],
    cheekL: [-0.215, 0.640, 0.305], cheekR: [0.210, 0.640, 0.305],
    cheekNrmL: [-0.45, -0.05, 0.89], cheekNrmR: [0.45, -0.05, 0.89],
    cheekSize: [0.145, 0.105], charmScale: 0.80,
    snoutBridge: [0, 0.735, 0.365], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.335, 0.755, 0.140],
    mustache: [0, 0.615, 0.382], mustacheScale: 0.60
  },
  sq_1_peaches: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.114, 0.115], hatScale: 0.58, hatRotX: 0.04,
    eyeL: [-0.146, 0.708, 0.308], eyeR: [0.146, 0.708, 0.310],
    eyeNrmL: [-0.40, 0.02, 0.91], eyeNrmR: [0.40, 0.02, 0.91],
    eyeSize: [0.155, 0.150], eyeCutout: [0.24, 0.23], lashArc: [0.056, 0.048],
    cheekL: [-0.205, 0.605, 0.295], cheekR: [0.205, 0.605, 0.295],
    cheekNrmL: [-0.52, -0.06, 0.85], cheekNrmR: [0.52, -0.06, 0.85],
    cheekSize: [0.138, 0.100], charmScale: 0.76,
    snoutBridge: [0, 0.708, 0.365], glassesWrap: false, glassesLensScale: 0.88,
    templeBack: [0.295, 0.725, 0.130],
    mustache: [0, 0.590, 0.395], mustacheScale: 0.56
  },
  sq_2_puddles: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.072, 0.075], hatScale: 0.64, hatRotX: 0.02,
    eyeL: [-0.135, 0.718, 0.275], eyeR: [0.135, 0.718, 0.275],
    eyeNrmL: [-0.32, 0.06, 0.94], eyeNrmR: [0.32, 0.06, 0.94],
    eyeSize: [0.150, 0.145], eyeCutout: [0.24, 0.23], lashArc: [0.055, 0.046],
    cheekL: [-0.215, 0.635, 0.270], cheekR: [0.215, 0.635, 0.270],
    cheekNrmL: [-0.55, -0.05, 0.83], cheekNrmR: [0.55, -0.05, 0.83],
    cheekSize: [0.135, 0.095], charmScale: 0.76,
    snoutBridge: [0, 0.718, 0.335], glassesWrap: false, glassesLensScale: 0.82,
    templeBack: [0.305, 0.730, 0.105],
    mustache: [0, 0.640, 0.375], mustacheScale: 0.58
  },
  sq_3_gummy: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.102, 0.075], hatScale: 0.64, hatRotX: 0.02,
    eyeL: [-0.145, 0.730, 0.224], eyeR: [0.145, 0.730, 0.224],
    eyeNrmL: [-0.36, 0.04, 0.93], eyeNrmR: [0.36, 0.04, 0.93],
    eyeSize: [0.145, 0.135], eyeCutout: [0.25, 0.24], lashArc: [0.054, 0.046],
    cheekL: [-0.215, 0.645, 0.215], cheekR: [0.215, 0.645, 0.215],
    cheekNrmL: [-0.52, -0.05, 0.85], cheekNrmR: [0.52, -0.05, 0.85],
    cheekSize: [0.135, 0.098], charmScale: 0.76,
    snoutBridge: [0, 0.730, 0.305], glassesWrap: false, glassesLensScale: 0.82,
    templeBack: [0.295, 0.745, 0.060],
    mustache: [0, 0.645, 0.308], mustacheScale: 0.58
  },
  sq_4_boba: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0.01, 1.122, 0.080], hatScale: 0.62, hatRotX: 0.02,
    eyeL: [-0.135, 0.718, 0.228], eyeR: [0.185, 0.722, 0.228],
    eyeNrmL: [-0.28, 0.05, 0.96], eyeNrmR: [0.28, 0.05, 0.96],
    eyeSize: [0.155, 0.145], eyeCutout: [0.26, 0.25], lashArc: [0.058, 0.050],
    cheekL: [-0.215, 0.625, 0.220], cheekR: [0.245, 0.625, 0.220],
    cheekNrmL: [-0.46, -0.05, 0.88], cheekNrmR: [0.46, -0.05, 0.88],
    cheekSize: [0.145, 0.105], charmScale: 0.78,
    snoutBridge: [0.025, 0.720, 0.320], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.350, 0.740, 0.060],
    mustache: [0.02, 0.625, 0.322], mustacheScale: 0.60
  },
  sq_5_jiggly: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0.005, 1.052, 0.020], hatScale: 0.58, hatRotX: 0.02,
    eyeL: [-0.105, 0.828, 0.178], eyeR: [0.125, 0.828, 0.174],
    eyeNrmL: [-0.54, 0.08, 0.83], eyeNrmR: [0.54, 0.08, 0.83],
    eyeSize: [0.125, 0.115], eyeCutout: [0.24, 0.23], lashArc: [0.046, 0.040],
    cheekL: [-0.162, 0.752, 0.168], cheekR: [0.172, 0.752, 0.168],
    cheekNrmL: [-0.66, -0.04, 0.75], cheekNrmR: [0.66, -0.04, 0.75],
    cheekSize: [0.115, 0.085], charmScale: 0.68,
    snoutBridge: [0.01, 0.825, 0.240], glassesWrap: false, glassesLensScale: 0.70,
    templeBack: [0.220, 0.840, 0.040],
    mustache: [0.0, 0.715, 0.328], mustacheScale: 0.50
  },
  sq_6_fizz: {
    boneFace: 'Body', boneHat: 'Top',
    hatPos: [0, 1.085, -0.025], hatScale: 0.70, hatRotX: 0.02,
    eyeL: [-0.160, 0.655, 0.308], eyeR: [0.160, 0.655, 0.308],
    eyeNrmL: [-0.36, -0.03, 0.93], eyeNrmR: [0.36, -0.03, 0.93],
    eyeSize: [0.155, 0.142], eyeCutout: [0.26, 0.25], lashArc: [0.058, 0.048],
    cheekL: [-0.235, 0.580, 0.285], cheekR: [0.235, 0.580, 0.285],
    cheekNrmL: [-0.55, -0.06, 0.83], cheekNrmR: [0.55, -0.06, 0.83],
    cheekSize: [0.140, 0.100], charmScale: 0.78,
    snoutBridge: [0, 0.655, 0.355], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.330, 0.675, 0.110],
    mustache: [0, 0.585, 0.378], mustacheScale: 0.56
  },
  sq_7_sunnybun: {
    boneFace: 'Body', boneHat: 'Top',
    hatPos: [0.01, 1.040, 0.095], hatScale: 0.62, hatRotX: 0.03,
    eyeL: [-0.140, 0.562, 0.242], eyeR: [0.180, 0.562, 0.240],
    eyeNrmL: [-0.22, -0.08, 0.97], eyeNrmR: [0.24, -0.08, 0.97],
    eyeSize: [0.155, 0.142], eyeCutout: [0.26, 0.25], lashArc: [0.058, 0.048],
    cheekL: [-0.235, 0.485, 0.225], cheekR: [0.255, 0.485, 0.225],
    cheekNrmL: [-0.45, -0.10, 0.88], cheekNrmR: [0.45, -0.10, 0.88],
    cheekSize: [0.145, 0.100], charmScale: 0.78,
    snoutBridge: [0.02, 0.562, 0.345], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.365, 0.585, 0.070],
    mustache: [0.02, 0.490, 0.372], mustacheScale: 0.60
  },
  sq_8_starla: {
    boneFace: 'Body', boneHat: 'Top',
    hatPos: [-0.02, 0.930, -0.045], hatScale: 0.64, hatRotX: -0.14,
    eyeL: [-0.265, 0.570, 0.340], eyeR: [0.185, 0.578, 0.342],
    eyeNrmL: [-0.46, 0.08, 0.88], eyeNrmR: [0.52, 0.12, 0.84],
    eyeSize: [0.160, 0.148], eyeCutout: [0.26, 0.25], lashArc: [0.060, 0.050],
    cheekL: [-0.295, 0.485, 0.315], cheekR: [0.245, 0.490, 0.315],
    cheekNrmL: [-0.58, -0.05, 0.81], cheekNrmR: [0.58, -0.05, 0.81],
    cheekSize: [0.145, 0.102], charmScale: 0.80,
    snoutBridge: [-0.04, 0.575, 0.440], glassesWrap: false, glassesLensScale: 0.94,
    templeBack: [0.380, 0.600, 0.130],
    mustache: [-0.04, 0.500, 0.465], mustacheScale: 0.64
  },
  sq_9_twinkle: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0.02, 1.128, -0.025], hatScale: 0.60, hatRotX: -0.12,
    eyeL: [-0.145, 0.725, 0.266], eyeR: [0.185, 0.730, 0.270],
    eyeNrmL: [-0.50, -0.01, 0.86], eyeNrmR: [0.50, -0.01, 0.86],
    eyeSize: [0.155, 0.148], eyeCutout: [0.26, 0.26], lashArc: [0.058, 0.050],
    cheekL: [-0.210, 0.620, 0.260], cheekR: [0.230, 0.620, 0.260],
    cheekNrmL: [-0.58, -0.06, 0.81], cheekNrmR: [0.58, -0.06, 0.81],
    cheekSize: [0.140, 0.098], charmScale: 0.76,
    snoutBridge: [0.02, 0.730, 0.340], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.300, 0.750, 0.090],
    mustache: [0.02, 0.570, 0.425], mustacheScale: 0.58
  },
  sq_10_glimmer: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0.025, 0.996, 0.260], hatScale: 0.56, hatRotX: 0.06,
    eyeL: [-0.125, 0.730, 0.388], eyeR: [0.175, 0.740, 0.405],
    eyeNrmL: [-0.28, -0.08, 0.95], eyeNrmR: [0.22, -0.08, 0.97],
    eyeSize: [0.155, 0.148], eyeCutout: [0.26, 0.26], lashArc: [0.058, 0.050],
    cheekL: [-0.205, 0.640, 0.370], cheekR: [0.245, 0.645, 0.380],
    cheekNrmL: [-0.46, -0.08, 0.88], cheekNrmR: [0.46, -0.08, 0.88],
    cheekSize: [0.138, 0.098], charmScale: 0.76,
    snoutBridge: [0.025, 0.735, 0.455], glassesWrap: false, glassesLensScale: 0.86,
    templeBack: [0.340, 0.755, 0.240],
    mustache: [0.025, 0.605, 0.508], mustacheScale: 0.56
  },
  sq_11_lumi: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0, 1.182, 0.095], hatScale: 0.62, hatRotX: 0.02,
    eyeL: [-0.190, 0.720, 0.308], eyeR: [0.180, 0.716, 0.314],
    eyeNrmL: [-0.44, -0.01, 0.89], eyeNrmR: [0.42, -0.01, 0.90],
    eyeSize: [0.152, 0.142], eyeCutout: [0.25, 0.25], lashArc: [0.058, 0.048],
    cheekL: [-0.245, 0.625, 0.295], cheekR: [0.245, 0.625, 0.295],
    cheekNrmL: [-0.55, -0.06, 0.83], cheekNrmR: [0.55, -0.06, 0.83],
    cheekSize: [0.145, 0.100], charmScale: 0.78,
    snoutBridge: [0, 0.718, 0.400], glassesWrap: false, glassesLensScale: 0.88,
    templeBack: [0.355, 0.735, 0.135],
    mustache: [0, 0.605, 0.466], mustacheScale: 0.60
  },
  sq_12_ellie: {
    boneFace: 'Head', boneHat: 'Head',
    hatPos: [0.0, 1.075, 0.275], hatScale: 0.56, hatRotX: 0.04,
    eyeL: [-0.156, 0.888, 0.432], eyeR: [0.156, 0.888, 0.432],
    eyeNrmL: [-0.46, 0.04, 0.88], eyeNrmR: [0.46, 0.04, 0.88],
    eyeSize: [0.132, 0.126], eyeCutout: [0.24, 0.23], lashArc: [0.048, 0.042],
    cheekL: [-0.168, 0.815, 0.425], cheekR: [0.168, 0.815, 0.425],
    cheekNrmL: [-0.54, -0.05, 0.84], cheekNrmR: [0.54, -0.05, 0.84],
    cheekSize: [0.118, 0.086], charmScale: 0.72,
    snoutBridge: [0.0, 0.875, 0.495], glassesWrap: false, glassesLensScale: 0.78,
    templeBack: [0.205, 0.895, 0.270],
    mustache: [0.0, 0.780, 0.565], mustacheScale: 0.48
  }
};

export function preloadGlb(id) {
  if (_cache.has(id)) return _cache.get(id);
  const url = `./assets/capy/models/${id}.glb`;
  const p = new Promise((resolve, reject) => {
    _loader.load(url, gltf => resolve(gltf), undefined, err => reject(err));
  });
  _cache.set(id, p);
  return p;
}

// ============================================================================
// COLOR & SMOOTH PATTERN HELPERS + 1024px FUR RECOLORER
// ============================================================================
function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

function hexToSrgb(hex) {
  const h = (hex || '#b57c52').replace('#', '');
  if (h.length !== 6) return [0.71, 0.49, 0.32];
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255
  ];
}

function hslToSrgb(h, s, l) {
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

function smooth01(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function mix3(aR, aG, aB, bR, bG, bB, w) {
  const k = clamp01(w);
  return [aR + (bR - aR) * k, aG + (bG - aG) * k, aB + (bB - aB) * k];
}

function measureMedianCoatLum(d, totalPx) {
  const bins = new Uint32Array(64);
  let count = 0;
  for (let i = 0; i < totalPx; i += 7) {
    const idx = i * 4;
    const r = d[idx] / 255, g = d[idx + 1] / 255, b = d[idx + 2] / 255;
    const [, s, l] = rgbToHsl(r, g, b);
    if (l < 0.21 || (s < 0.10 && l > 0.86)) continue;
    bins[Math.min(63, Math.floor(l * 64))]++;
    count++;
  }
  if (!count) return 0.435;
  let acc = 0;
  const half = count * 0.5;
  for (let b = 0; b < 64; b++) {
    acc += bins[b];
    if (acc >= half) return Math.max(0.28, Math.min(0.82, (b + 0.5) / 64));
  }
  return 0.435;
}

const CONFETTI_PAL = [
  [1.0, 0.30, 0.53], [0.0, 0.73, 0.98], [1.0, 0.89, 0.25],
  [0.61, 0.36, 0.90], [0.0, 0.96, 0.83], [1.0, 0.62, 0.11]
];

function applyUvFurPattern(pat, nx, ny, baseR, baseG, baseB, dkR, dkG, dkB, bR, bG, bB, wBelly) {
  if (pat === 'cow') {
    const n = Math.sin(nx * 24 + 0.6) * Math.cos(ny * 22 - 0.5) + 0.48 * Math.sin((nx + ny) * 16);
    return mix3(baseR, baseG, baseB, dkR, dkG, dkB, smooth01(0.28, 0.42, n));
  }
  if (pat === 'tuxedo') {
    return mix3(baseR, baseG, baseB, bR, bG, bB, smooth01(0.18, 0.42, wBelly));
  }
  if (pat === 'cookies') {
    const sChip = Math.sin(nx * 62) * Math.cos(ny * 62) * Math.sin((nx - ny) * 44);
    return mix3(baseR, baseG, baseB, dkR, dkG, dkB, smooth01(0.36, 0.52, sChip));
  }
  if (pat === 'tiger') {
    const stripe = Math.sin(ny * 54 + Math.sin(nx * 16) * 1.9);
    return mix3(baseR, baseG, baseB, dkR, dkG, dkB, smooth01(0.38, 0.58, stripe));
  }
  if (pat === 'calico') {
    const a = Math.sin(nx * 19 + ny * 15);
    const b2 = Math.cos(ny * 21 - nx * 16);
    let out = mix3(baseR, baseG, baseB, 0.94, 0.50, 0.18, smooth01(0.34, 0.50, a));
    return mix3(out[0], out[1], out[2], 0.18, 0.13, 0.15, smooth01(0.42, 0.58, b2));
  }
  if (pat === 'calicoKoi') {
    const k1 = Math.sin(nx * 17 + Math.cos(ny * 11) * 1.4) * Math.cos(ny * 16 - 0.4);
    const k2 = Math.sin(ny * 23 - nx * 18 + 1.2) * Math.cos(nx * 15 + ny * 9);
    let out = mix3(baseR, baseG, baseB, 0.95, 0.34, 0.15, smooth01(0.24, 0.42, k1));
    return mix3(out[0], out[1], out[2], 0.13, 0.11, 0.15, smooth01(0.44, 0.62, k2));
  }
  if (pat === 'matchaLatte') {
    const sw = 0.5 + 0.5 * Math.sin(nx * 18 + ny * 14 + Math.sin(ny * 16 - nx * 12) * 1.5);
    const creamW = smooth01(0.42, 0.78, sw);
    const deepW = smooth01(0.24, 0.04, sw) * 0.45;
    let out = mix3(baseR, baseG, baseB, bR, bG, bB, creamW * 0.85);
    return mix3(out[0], out[1], out[2], dkR, dkG, dkB, deepW);
  }
  if (pat === 'cottonSwirl') {
    const rib = 0.5 + 0.5 * Math.sin((nx * 16 - ny * 13) + Math.sin(nx * 11 + ny * 9) * 1.6);
    const wSky = smooth01(0.30, 0.72, rib);
    const wCloud = smooth01(0.84, 0.96, Math.abs(Math.sin(nx * 24 + ny * 20))) * 0.35;
    let out = mix3(baseR, baseG, baseB, dkR, dkG, dkB, wSky);
    return mix3(out[0], out[1], out[2], 1.0, 0.96, 0.99, wCloud);
  }
  if (pat === 'starryMidnight') {
    const neb = 0.5 + 0.5 * Math.sin(nx * 12 + ny * 10 + Math.cos(nx * 8) * 1.3);
    let out = mix3(baseR, baseG, baseB, 0.34, 0.24, 0.64, smooth01(0.55, 0.95, neb) * 0.55);
    const gx = Math.floor(nx * 44), gy = Math.floor(ny * 44);
    const fx = nx * 44 - gx - 0.5, fy = ny * 44 - gy - 0.5;
    const hash = Math.abs((gx * 73856093) ^ (gy * 19349663)) % 23;
    if (hash < 3) {
      const starD = Math.min(Math.hypot(fx * 2.4, fy * 0.7), Math.hypot(fx * 0.7, fy * 2.4));
      const sw = smooth01(0.30, 0.08, starD);
      const sCol = hash === 0 ? [1.0, 0.90, 0.45] : (hash === 1 ? [0.95, 0.96, 1.0] : [0.68, 0.93, 1.0]);
      out = mix3(out[0], out[1], out[2], sCol[0], sCol[1], sCol[2], sw);
    }
    return out;
  }
  if (pat === 'creamBoba') {
    const swirl = 0.5 + 0.5 * Math.sin(ny * 14 + Math.sin(nx * 16) * 1.2);
    let out = mix3(baseR, baseG, baseB, 0.76, 0.54, 0.36, smooth01(0.72, 0.95, swirl) * 0.45);
    const gx = Math.floor(nx * 26), gy = Math.floor(ny * 26);
    const fx = nx * 26 - gx - 0.5, fy = ny * 26 - gy - 0.5;
    const hash = Math.abs((gx * 83492791) ^ (gy * 19349663)) % 11;
    if (hash < 3) {
      const dist = Math.hypot(fx, fy);
      const bobaW = smooth01(0.32, 0.21, dist);
      const shineW = smooth01(0.11, 0.04, Math.hypot(fx + 0.09, fy + 0.09));
      out = mix3(out[0], out[1], out[2], dkR, dkG, dkB, bobaW);
      out = mix3(out[0], out[1], out[2], 0.98, 0.90, 0.80, shineW * bobaW * 0.65);
    }
    return out;
  }
  if (pat === 'leopard') {
    const spot = Math.abs(Math.sin(nx * 40) * Math.cos(ny * 40));
    const ring = smooth01(0.34, 0.43, spot) * (1 - smooth01(0.62, 0.72, spot));
    return mix3(baseR, baseG, baseB, dkR, dkG, dkB, ring * 0.92);
  }
  if (pat === 'confetti') {
    const gx = Math.floor(nx * 36), gy = Math.floor(ny * 36);
    const fx = nx * 36 - gx - 0.5, fy = ny * 36 - gy - 0.5;
    const hash = Math.abs((gx * 73856093) ^ (gy * 19349663)) % 19;
    if (hash < 6) {
      const c = CONFETTI_PAL[hash];
      const dot = smooth01(0.34, 0.20, Math.hypot(fx, fy * 1.4));
      return mix3(baseR, baseG, baseB, c[0], c[1], c[2], dot);
    }
    return [baseR, baseG, baseB];
  }
  if (pat === 'magma') {
    const vein = 1 - Math.abs(Math.sin(nx * 32 + Math.cos(ny * 20) * 1.6) * Math.cos(ny * 30));
    const hot = smooth01(0.66, 0.86, vein);
    const core = smooth01(0.84, 0.94, vein);
    let out = mix3(baseR, baseG, baseB, 1.0, 0.40, 0.04, hot);
    return mix3(out[0], out[1], out[2], 1.0, 0.94, 0.58, core);
  }
  if (pat === 'aurora') {
    const rib = 0.5 + 0.5 * Math.sin(nx * 18 + ny * 15 + Math.sin(nx * 11));
    const [r, g, b] = hslToSrgb(0.45 + rib * 0.34, 0.84, 0.70);
    return mix3(baseR, baseG, baseB, r, g, b, 0.82);
  }
  if (pat === 'gold24k') {
    const sheen = 0.5 + 0.5 * Math.sin(nx * 24 + ny * 18);
    return [baseR * (0.94 + 0.10 * sheen), baseG * (0.92 + 0.12 * sheen), baseB * (0.88 + 0.16 * sheen)];
  }
  return [baseR, baseG, baseB];
}

// 1024px luminance-preserving recolored sRGB CanvasTexture for ALL 25 furs!
function buildRecoloredFurTexture(origTex, fur) {
  if (!origTex?.image) return origTex;
  const cacheKey = `${origTex.uuid}_${fur.id}_v2`;
  if (_recolorCache.has(cacheKey)) return _recolorCache.get(cacheKey);

  const img = origTex.image;
  const W = Math.min(1024, img.width || 1024);
  const H = Math.min(1024, img.height || 1024);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, W, H);
  const imgData = cx.getImageData(0, 0, W, H);
  const d = imgData.data;

  const medL = measureMedianCoatLum(d, W * H);
  const [mR, mG, mB] = hexToSrgb(fur.main || '#b57c52');
  const [dkR, dkG, dkB] = hexToSrgb(fur.dark || '#875433');
  const [bR, bG, bB] = hexToSrgb(fur.belly || '#e3b891');
  const pat = fur.pattern || '';
  const isRainbow = Boolean(fur.rainbow);

  for (let py = 0; py < H; py++) {
    const ny = py / H;
    for (let px = 0; px < W; px++) {
      const nx = px / W;
      const idx = (py * W + px) * 4;
      const r = d[idx] / 255, g = d[idx + 1] / 255, b = d[idx + 2] / 255;
      const [, s, l] = rgbToHsl(r, g, b);

      // Preserve crisp dark glossy eyes, pupils, lashes & nostrils + bright white eye catchlights!
      if (l < 0.21 || (s < 0.10 && l > 0.86)) continue;

      const wBelly = smooth01(medL + 0.04, medL + 0.14, l) * (1 - smooth01(0.30, 0.48, s));
      const wDark = 1 - smooth01(0.24, Math.max(0.32, medL - 0.07), l);

      // Normalize baked Pixar fur AO around this character's true median coat luminance!
      const shade = Math.max(0.46, Math.min(1.14, 0.42 + (l / medL) * 0.56));
      const hiBoost = l > medL + 0.07 ? 1 + (l - (medL + 0.07)) * 0.24 : 1;

      let baseR = mR, baseG = mG, baseB = mB;
      if (isRainbow) {
        const hue = ((nx * 1.35 + ny * 0.85) % 1 + 1) % 1;
        const hUse = fur.id === 'starlight' ? (0.60 + 0.22 * Math.sin(hue * TAU)) : hue;
        [baseR, baseG, baseB] = hslToSrgb(hUse, 0.76, 0.78);
      }
      if (pat) {
        [baseR, baseG, baseB] = applyUvFurPattern(pat, nx, ny, baseR, baseG, baseB, dkR, dkG, dkB, bR, bG, bB, wBelly);
      }

      let tr = baseR * (1 - wDark * 0.44) + dkR * (wDark * 0.44);
      let tg = baseG * (1 - wDark * 0.44) + dkG * (wDark * 0.44);
      let tb = baseB * (1 - wDark * 0.44) + dkB * (wDark * 0.44);

      // Keep crisp pattern markings (koi patches, boba pearls, starry sky) clean instead of washing to grey on the belly
      const bellyMix = (pat === 'starryMidnight') ? 0
        : ((pat === 'calicoKoi' || pat === 'calico' || pat === 'cow' || pat === 'creamBoba') ? wBelly * 0.36 : wBelly * 0.66);
      tr = tr * (1 - bellyMix) + bR * bellyMix;
      tg = tg * (1 - bellyMix) + bG * bellyMix;
      tb = tb * (1 - bellyMix) + bB * bellyMix;

      const f = shade * hiBoost;
      const eyeKeep = smooth01(0.21, 0.27, l);
      d[idx]     = Math.round((r * (1 - eyeKeep) + clamp01(tr * f) * eyeKeep) * 255);
      d[idx + 1] = Math.round((g * (1 - eyeKeep) + clamp01(tg * f) * eyeKeep) * 255);
      d[idx + 2] = Math.round((b * (1 - eyeKeep) + clamp01(tb * f) * eyeKeep) * 255);
    }
  }
  cx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.flipY = origTex.flipY;
  tex.wrapS = origTex.wrapS;
  tex.wrapT = origTex.wrapT;
  tex.needsUpdate = true;
  _recolorCache.set(cacheKey, tex);
  return tex;
}

// Soft warm Pixar Fresnel velvet rim highlight on character MeshStandardMaterials
function applyPixarRim(mat) {
  mat.customProgramCacheKey = () => 'pixar_velvet_rim_v2';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 vDirRim = normalize( vViewPosition );
      float rimFres = pow( 1.0 - max( dot( normalize( normal ), vDirRim ), 0.0 ), 2.9 );
      gl_FragColor.rgb += diffuseColor.rgb * vec3( 1.04, 0.96, 0.90 ) * rimFres * 0.22;
      #include <dithering_fragment>
      `
    );
  };
}

// ============================================================================
// REST-POSE TRIANGLE EXTRACTION & FAST MÖLLER–TRUMBORE CONFORMAL RAYCASTER
// ============================================================================
function getRestTriangles(speciesId, clonedScene) {
  if (_triCache.has(speciesId)) return _triCache.get(speciesId);
  let targetMesh = null;
  clonedScene.traverse(o => { if (!targetMesh && o.isMesh && o.geometry) targetMesh = o; });
  if (!targetMesh) return null;
  const geo = targetMesh.geometry;
  const pos = geo.attributes.position;
  let nrm = geo.attributes.normal;
  if (!nrm) { geo.computeVertexNormals(); nrm = geo.attributes.normal; }
  const idx = geo.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  // Transform vertices into clonedScene local space (in case mesh node has any local transform)
  clonedScene.updateMatrixWorld(true);
  const mat = clonedScene.matrixWorld.clone().invert().multiply(targetMesh.matrixWorld);
  const nMat = new THREE.Matrix3().getNormalMatrix(mat);
  const vCount = pos.count;
  const V = new Float32Array(vCount * 3);
  const N = new Float32Array(vCount * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < vCount; i++) {
    tmp.fromBufferAttribute(pos, i).applyMatrix4(mat);
    V[i * 3] = tmp.x; V[i * 3 + 1] = tmp.y; V[i * 3 + 2] = tmp.z;
    tmp.fromBufferAttribute(nrm, i).applyMatrix3(nMat).normalize();
    N[i * 3] = tmp.x; N[i * 3 + 1] = tmp.y; N[i * 3 + 2] = tmp.z;
  }
  const I = new Uint32Array(triCount * 3);
  for (let i = 0; i < triCount * 3; i++) I[i] = idx ? idx.getX(i) : i;
  const data = { V, N, I, triCount };
  _triCache.set(speciesId, data);
  return data;
}

function filterLocalTris(triData, cx, cy, cz, rad) {
  const { V, I, triCount } = triData;
  const out = [];
  const x0 = cx - rad, x1 = cx + rad, y0 = cy - rad, y1 = cy + rad, z0 = cz - rad, z1 = cz + rad;
  for (let t = 0; t < triCount; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const mx = (V[a] + V[b] + V[c]) * 0.333333;
    const my = (V[a + 1] + V[b + 1] + V[c + 1]) * 0.333333;
    const mz = (V[a + 2] + V[b + 2] + V[c + 2]) * 0.333333;
    if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1 && mz >= z0 && mz <= z1) out.push(t);
  }
  return out;
}

function raycastTris(triData, subset, ox, oy, oz, dx, dy, dz) {
  const { V, N, I } = triData;
  let bestT = 1e9;
  let hit = null;
  for (let k = 0; k < subset.length; k++) {
    const t = subset[k];
    const ia = I[t * 3] * 3, ib = I[t * 3 + 1] * 3, ic = I[t * 3 + 2] * 3;
    const ax = V[ia], ay = V[ia + 1], az = V[ia + 2];
    const e1x = V[ib] - ax, e1y = V[ib + 1] - ay, e1z = V[ib + 2] - az;
    const e2x = V[ic] - ax, e2y = V[ic + 1] - ay, e2z = V[ic + 2] - az;
    const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (det > -1e-7 && det < 1e-7) continue;
    const invD = 1 / det;
    const sx = ox - ax, sy = oy - ay, sz = oz - az;
    const u = (sx * hx + sy * hy + sz * hz) * invD;
    if (u < -1e-4 || u > 1.0001) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * invD;
    if (v < -1e-4 || u + v > 1.0001) continue;
    const dist = (e2x * qx + e2y * qy + e2z * qz) * invD;
    if (dist > 0.005 && dist < bestT) {
      const w = 1 - u - v;
      let nx = N[ia] * w + N[ib] * u + N[ic] * v;
      let ny = N[ia + 1] * w + N[ib + 1] * u + N[ic + 1] * v;
      let nz = N[ia + 2] * w + N[ib + 2] * u + N[ic + 2] * v;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (nx * dx + ny * dy + nz * dz < -0.08) {
        bestT = dist;
        hit = { x: ox + dx * dist, y: oy + dy * dist, z: oz + dz * dist, nx, ny, nz };
      }
    }
  }
  return hit;
}

function makeBasis(nrmArr) {
  const fwd = new THREE.Vector3(...nrmArr).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, fwd);
  if (right.lengthSq() < 1e-5) right.set(1, 0, 0);
  right.normalize();
  const trueUp = new THREE.Vector3().crossVectors(fwd, right).normalize();
  return { fwd, right, trueUp };
}

function sampleGlbSurface(triData, posArr, nrmArr, lift = 0.006) {
  const fwd = new THREE.Vector3(...nrmArr).normalize();
  const p = new THREE.Vector3(...posArr);
  if (!triData) return { p: p.addScaledVector(fwd, lift), n: fwd };
  const subset = filterLocalTris(triData, p.x, p.y, p.z, 0.18);
  const orig = p.clone().addScaledVector(fwd, 0.26);
  const hit = raycastTris(triData, subset, orig.x, orig.y, orig.z, -fwd.x, -fwd.y, -fwd.z);
  if (!hit) return { p: p.addScaledVector(fwd, lift), n: fwd };
  return {
    p: new THREE.Vector3(hit.x + hit.nx * lift, hit.y + hit.ny * lift, hit.z + hit.nz * lift),
    n: new THREE.Vector3(hit.nx, hit.ny, hit.nz)
  };
}

// Builds a silky-smooth curved surface-conforming UV patch projected onto the real .glb triangles!
function buildConformalGlbPatch(cacheKey, triData, centerArr, nrmArr, width, height, lift = 0.0065, segs = 10) {
  if (_patchCache.has(cacheKey)) return _patchCache.get(cacheKey);
  const { fwd, right, trueUp } = makeBasis(nrmArr);
  const ctr = new THREE.Vector3(...centerArr);
  const subset = triData ? filterLocalTris(triData, ctr.x, ctr.y, ctr.z, Math.max(width, height) * 1.1 + 0.16) : [];
  const cols = segs + 1;
  const pts = new Array(cols * cols);
  const nrms = new Array(cols * cols);
  const hitFlags = new Uint8Array(cols * cols);

  const orig = new THREE.Vector3();
  const rdir = new THREE.Vector3();
  for (let j = 0; j <= segs; j++) {
    const v = j / segs;
    const sv = (v - 0.5) * height;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const su = (u - 0.5) * width;
      orig.copy(ctr).addScaledVector(fwd, 0.28).addScaledVector(right, su).addScaledVector(trueUp, sv);
      // Slight inward convergence helps curved cheeks/brows wrap cleanly without edge misses
      rdir.copy(fwd).negate().addScaledVector(right, -su * 0.45).addScaledVector(trueUp, -sv * 0.45).normalize();
      const h = subset.length ? raycastTris(triData, subset, orig.x, orig.y, orig.z, rdir.x, rdir.y, rdir.z) : null;
      const k = j * cols + i;
      if (h) {
        pts[k] = new THREE.Vector3(h.x + h.nx * lift, h.y + h.ny * lift, h.z + h.nz * lift);
        nrms[k] = new THREE.Vector3(h.nx, h.ny, h.nz);
        hitFlags[k] = 1;
      } else {
        // Fallback gently curved dome point (repaired from hit neighbors below)
        const curveBack = (su * su + sv * sv) * 1.2;
        pts[k] = ctr.clone().addScaledVector(right, su).addScaledVector(trueUp, sv).addScaledVector(fwd, lift - curveBack);
        nrms[k] = fwd.clone();
      }
    }
  }

  // Smooth any rare miss vertices from their nearest valid neighbors
  for (let pass = 0; pass < 3; pass++) {
    for (let j = 0; j <= segs; j++) {
      for (let i = 0; i <= segs; i++) {
        const k = j * cols + i;
        if (hitFlags[k]) continue;
        let cnt = 0;
        const avg = new THREE.Vector3();
        for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const ni = i + di, nj = j + dj;
          if (ni >= 0 && ni <= segs && nj >= 0 && nj <= segs && hitFlags[nj * cols + ni]) {
            avg.add(pts[nj * cols + ni]); cnt++;
          }
        }
        if (cnt > 0) {
          avg.divideScalar(cnt);
          pts[k].lerp(avg, 0.55);
          hitFlags[k] = 1;
        }
      }
    }
  }

  // 1 pass of gentle Laplacian smoothing while maintaining minimum clearance outside surface
  const smoothPts = pts.map(p => p.clone());
  for (let j = 1; j < segs; j++) {
    for (let i = 1; i < segs; i++) {
      const k = j * cols + i;
      const nb = pts[k - 1].clone().add(pts[k + 1]).add(pts[k - cols]).add(pts[k + cols]).multiplyScalar(0.25);
      smoothPts[k].lerp(nb, 0.30);
      // Never dip closer to the mesh than lift
      const delta = smoothPts[k].clone().sub(pts[k]).dot(nrms[k]);
      if (delta < 0) smoothPts[k].addScaledVector(nrms[k], -delta);
    }
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= segs; j++) {
    for (let i = 0; i <= segs; i++) {
      const p = smoothPts[j * cols + i];
      positions.push(p.x, p.y, p.z);
      uvs.push(i / segs, j / segs);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  _patchCache.set(cacheKey, g);
  return g;
}

// ============================================================================
// 512x512 LUXURY STUDIO EYESHADOW & AIRBRUSH BLUSH CANVAS PAINTERS
// ============================================================================
function drawStar2D(ctx, x, y, r, col, pts = 5, inner = 0.44) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / pts;
    const rr = i % 2 ? r * inner : r;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSparkle4(ctx, x, y, r, col) {
  drawStar2D(ctx, x, y, r, col, 4, 0.24);
}

function paintEyeshadowArt(ctx, S, mk, cutRx, cutRy) {
  const cx = S * 0.50, cy = S * 0.54;
  const shCol = mk.shadow && mk.shadow !== 'rainbow' ? mk.shadow : '#ff7eb9';
  const shimCol = mk.shimmer || '#fff5fa';

  if (mk.id === 'natural') {
    // Whisper-soft warm crease contour framing the upper lid cleanly
    const g = ctx.createRadialGradient(cx + S * 0.04, cy - S * 0.16, S * 0.04, cx + S * 0.04, cy - S * 0.14, S * 0.30);
    g.addColorStop(0, 'rgba(180,120,130,0.34)');
    g.addColorStop(0.55, 'rgba(210,150,160,0.16)');
    g.addColorStop(1, 'rgba(210,150,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx + S * 0.04, cy - S * 0.15, S * 0.31, S * 0.19, -0.14, 0, TAU);
    ctx.fill();
  } else if (mk.shadow) {
    ctx.save();
    // 1. Lush multi-stop blended eyeshadow crease + outer-corner sweep (richer & lifted cleanly above upper lid!)
    const shX = cx + S * 0.065, shY = cy - S * 0.185;
    if (mk.shadow === 'rainbow') {
      const g = ctx.createLinearGradient(cx - S * 0.30, cy - S * 0.26, cx + S * 0.38, cy - S * 0.02);
      g.addColorStop(0, 'rgba(255,112,178,0.92)');
      g.addColorStop(0.28, 'rgba(255,198,108,0.88)');
      g.addColorStop(0.56, 'rgba(128,242,216,0.88)');
      g.addColorStop(0.84, 'rgba(155,135,255,0.90)');
      g.addColorStop(1, 'rgba(155,135,255,0)');
      ctx.fillStyle = g;
    } else if (mk.id === 'butterflyGlam') {
      const g = ctx.createLinearGradient(cx - S * 0.24, cy - S * 0.08, cx + S * 0.42, cy - S * 0.28);
      g.addColorStop(0, 'rgba(128,255,219,0.88)');
      g.addColorStop(0.45, 'rgba(199,125,255,0.90)');
      g.addColorStop(0.82, 'rgba(255,126,185,0.72)');
      g.addColorStop(1, 'rgba(255,126,185,0)');
      ctx.fillStyle = g;
    } else if (mk.id === 'peachSunset') {
      const g = ctx.createLinearGradient(cx - S * 0.24, cy - S * 0.06, cx + S * 0.38, cy - S * 0.26);
      g.addColorStop(0, 'rgba(255,216,155,0.88)');
      g.addColorStop(0.48, 'rgba(255,152,102,0.90)');
      g.addColorStop(0.84, 'rgba(232,93,117,0.68)');
      g.addColorStop(1, 'rgba(232,93,117,0)');
      ctx.fillStyle = g;
    } else if (mk.id === 'mermaid' || mk.id === 'celestial') {
      const g = ctx.createLinearGradient(cx - S * 0.26, cy - S * 0.08, cx + S * 0.40, cy - S * 0.28);
      g.addColorStop(0, 'rgba(158,240,240,0.90)');
      g.addColorStop(0.46, 'rgba(72,191,227,0.88)');
      g.addColorStop(0.82, 'rgba(155,114,255,0.72)');
      g.addColorStop(1, 'rgba(155,114,255,0)');
      ctx.fillStyle = g;
    } else {
      const c = new THREE.Color(shCol);
      const r = Math.round(c.r * 255), gv = Math.round(c.g * 255), b = Math.round(c.b * 255);
      const g = ctx.createRadialGradient(shX, shY, S * 0.04, shX, shY, S * 0.37);
      g.addColorStop(0, `rgba(${r},${gv},${b},0.92)`);
      g.addColorStop(0.48, `rgba(${r},${gv},${b},0.68)`);
      g.addColorStop(0.78, `rgba(${r},${gv},${b},0.24)`);
      g.addColorStop(1, `rgba(${r},${gv},${b},0)`);
      ctx.fillStyle = g;
    }

    // Main arched upper-lid dome
    ctx.beginPath();
    ctx.ellipse(shX, shY, S * 0.36, S * 0.24, -0.18, 0, TAU);
    ctx.fill();

    // Sculpted outer cat-wing shadow fade (feathered softly toward temple)
    ctx.globalAlpha = mk.wing ? 0.78 : 0.46;
    ctx.beginPath();
    ctx.ellipse(cx + S * 0.18, cy - S * 0.16, S * 0.24, S * 0.15, -0.34, 0, TAU);
    ctx.fill();

    // Soft perimeter feather mask so eyeshadow NEVER touches canvas border!
    ctx.globalCompositeOperation = 'destination-in';
    const edgeMask = ctx.createRadialGradient(cx + S * 0.04, cy - S * 0.08, S * 0.22, cx + S * 0.04, cy - S * 0.08, S * 0.47);
    edgeMask.addColorStop(0, 'rgba(0,0,0,1)');
    edgeMask.addColorStop(0.75, 'rgba(0,0,0,0.92)');
    edgeMask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = edgeMask;
    ctx.fillRect(0, 0, S, S);
    ctx.restore();

    // 2. Luminous satin inner-corner & brow-bone highlight
    ctx.save();
    const hiC = new THREE.Color(shimCol);
    const hr = Math.round(hiC.r * 255), hg = Math.round(hiC.g * 255), hb = Math.round(hiC.b * 255);
    const innerG = ctx.createRadialGradient(cx - S * 0.20, cy - S * 0.03, S * 0.01, cx - S * 0.20, cy - S * 0.03, S * 0.12);
    innerG.addColorStop(0, `rgba(${hr},${hg},${hb},0.85)`);
    innerG.addColorStop(0.55, `rgba(${hr},${hg},${hb},0.35)`);
    innerG.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
    ctx.fillStyle = innerG;
    ctx.beginPath(); ctx.arc(cx - S * 0.20, cy - S * 0.03, S * 0.12, 0, TAU); ctx.fill();

    // Fine glitter shimmer micro-flecks along the upper lid arch
    const specks = [
      [-0.10, -0.25, 0.016], [0.02, -0.28, 0.020], [0.14, -0.25, 0.018],
      [0.24, -0.20, 0.022], [0.30, -0.14, 0.015], [0.09, -0.19, 0.014]
    ];
    for (let i = 0; i < specks.length; i++) {
      const [dx, dy, r] = specks[i];
      drawSparkle4(ctx, cx + S * dx, cy + S * dy, S * r * (mk.shimmer ? 1.35 : 0.85), i % 2 ? '#ffffff' : shimCol);
    }
    ctx.restore();
  }

  // 3. Soft feathered cutout over the REAL glossy 3D eyeball so the sculpted pupil/iris stays 100% crisp!
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const rOut = Math.max(cutRx, cutRy) * S * 1.12;
  const cutG = ctx.createRadialGradient(cx, cy + S * 0.01, rOut * 0.45, cx, cy + S * 0.01, rOut);
  cutG.addColorStop(0, 'rgba(0,0,0,1)');
  cutG.addColorStop(0.72, 'rgba(0,0,0,0.96)');
  cutG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cutG;
  ctx.beginPath();
  ctx.ellipse(cx, cy + S * 0.01, S * cutRx * 1.06, S * cutRy * 1.06, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 4. Crisp upper lash-line eyeliner & sleek tapered wing painted right along the lid curve
  if (mk.lashes > 0 || mk.wing) {
    ctx.save();
    ctx.strokeStyle = mk.id === 'starLiner' ? '#241448' : '#231029';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineCap = 'round';
    ctx.lineWidth = S * (mk.wing ? 0.036 : 0.026);
    ctx.beginPath();
    ctx.ellipse(cx, cy + S * 0.01, S * cutRx * 1.04, S * cutRy * 1.05, 0, Math.PI * 1.08, Math.PI * 1.94);
    ctx.stroke();

    if (mk.wing) {
      ctx.beginPath();
      ctx.moveTo(cx + S * cutRx * 0.96, cy - S * cutRy * 0.24);
      ctx.quadraticCurveTo(cx + S * (cutRx + 0.10), cy - S * (cutRy * 0.45), cx + S * (cutRx + 0.18), cy - S * (cutRy * 0.92));
      ctx.quadraticCurveTo(cx + S * (cutRx + 0.08), cy - S * (cutRy * 0.16), cx + S * cutRx * 0.90, cy - S * cutRy * 0.02);
      ctx.closePath();
      ctx.fill();
    }
    if (mk.id === 'starLiner' || mk.special === 'cleopatra') {
      // Metallic gold graphic accent line tracing gracefully above the wing!
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = S * 0.017;
      ctx.beginPath();
      ctx.moveTo(cx - S * cutRx * 0.55, cy - S * cutRy * 1.18);
      ctx.quadraticCurveTo(cx + S * cutRx * 0.45, cy - S * cutRy * 1.38, cx + S * (cutRx + 0.17), cy - S * (cutRy * 1.06));
      ctx.stroke();
      if (mk.special === 'cleopatra') {
        ctx.beginPath();
        ctx.moveTo(cx + S * cutRx * 0.72, cy + S * cutRy * 0.72);
        ctx.quadraticCurveTo(cx + S * (cutRx + 0.09), cy + S * cutRy * 0.54, cx + S * (cutRx + 0.16), cy + S * cutRy * 0.24);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function getLuxuryMakeupTex(mk, flip, cutRx = 0.24, cutRy = 0.22) {
  const key = `${mk.id}_${flip ? 1 : 0}_${cutRx.toFixed(2)}_${cutRy.toFixed(2)}`;
  if (_mkTexCache.has(key)) return _mkTexCache.get(key);
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.save();
  if (flip) { ctx.translate(S, 0); ctx.scale(-1, 1); }
  paintEyeshadowArt(ctx, S, mk, cutRx, cutRy);
  ctx.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _mkTexCache.set(key, tex);
  return tex;
}

function getAirbrushBlushTex(bl, flip) {
  const key = `${bl.id}_${flip ? 1 : 0}`;
  if (_blTexCache.has(key)) return _blTexCache.get(key);
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.save();
  if (flip) { ctx.translate(S, 0); ctx.scale(-1, 1); }

  const alpha = bl.alpha !== undefined ? bl.alpha : 0.70;
  if (alpha > 0.01) {
    // Ultra-smooth 5-stop Gaussian airbrush flush (zero hard circle edges!)
    ctx.save();
    ctx.translate(S * 0.5, S * 0.5);
    ctx.scale(1.0, 0.74);
    const rg = ctx.createRadialGradient(0, 0, S * 0.02, 0, 0, S * 0.46);
    if (bl.id === 'rainbow') {
      rg.addColorStop(0.00, `rgba(255,120,188,${(alpha * 0.95).toFixed(2)})`);
      rg.addColorStop(0.32, `rgba(255,196,120,${(alpha * 0.72).toFixed(2)})`);
      rg.addColorStop(0.62, `rgba(128,236,255,${(alpha * 0.42).toFixed(2)})`);
      rg.addColorStop(0.84, `rgba(196,158,255,${(alpha * 0.14).toFixed(2)})`);
      rg.addColorStop(1.00, 'rgba(196,158,255,0)');
    } else {
      const c = new THREE.Color(bl.color || '#ff7aa2');
      const r = Math.round(c.r * 255), g = Math.round(c.g * 255), b = Math.round(c.b * 255);
      rg.addColorStop(0.00, `rgba(${r},${g},${b},${(alpha * 0.92).toFixed(2)})`);
      rg.addColorStop(0.28, `rgba(${r},${g},${b},${(alpha * 0.74).toFixed(2)})`);
      rg.addColorStop(0.55, `rgba(${r},${g},${b},${(alpha * 0.40).toFixed(2)})`);
      rg.addColorStop(0.78, `rgba(${r},${g},${b},${(alpha * 0.12).toFixed(2)})`);
      rg.addColorStop(1.00, `rgba(${r},${g},${b},0)`);
    }
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, S * 0.46, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Soft painterly cheek details that naturally belong directly in the airbrush layer
  if (bl.sticker === 'freckles') {
    const spots = [
      [0.34, 0.46, 0.018], [0.43, 0.42, 0.015], [0.52, 0.48, 0.020],
      [0.60, 0.43, 0.016], [0.68, 0.49, 0.014], [0.40, 0.56, 0.016],
      [0.50, 0.58, 0.013], [0.59, 0.55, 0.018], [0.46, 0.49, 0.012]
    ];
    for (const [fx, fy, fr] of spots) {
      const fg = ctx.createRadialGradient(S * fx, S * fy, 0, S * fx, S * fy, S * fr);
      fg.addColorStop(0, 'rgba(122,68,46,0.78)');
      fg.addColorStop(0.65, 'rgba(122,68,46,0.42)');
      fg.addColorStop(1, 'rgba(122,68,46,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(S * fx, S * fy, S * fr, 0, TAU); ctx.fill();
    }
  } else if (bl.sticker === 'rainbowst') {
    const cols = ['#ff5c8a', '#ffd166', '#80ed99', '#56cfe1', '#b388ff'];
    ctx.lineCap = 'round';
    cols.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = S * 0.026;
      ctx.beginPath();
      ctx.arc(S * 0.50, S * 0.60, S * (0.24 - i * 0.028), Math.PI * 1.06, -0.06);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (const cx2 of [0.27, 0.73]) {
      ctx.beginPath(); ctx.arc(S * cx2, S * 0.60, S * 0.048, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(S * (cx2 - 0.036), S * 0.615, S * 0.034, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(S * (cx2 + 0.036), S * 0.615, S * 0.034, 0, TAU); ctx.fill();
    }
  } else if (bl.sticker === 'kiss') {
    ctx.save();
    ctx.translate(S * 0.50, S * 0.50);
    ctx.rotate(-0.14);
    const lg = ctx.createLinearGradient(0, -S * 0.14, 0, S * 0.14);
    lg.addColorStop(0, '#ff2a5f'); lg.addColorStop(0.5, '#d90429'); lg.addColorStop(1, '#ff4d79');
    ctx.fillStyle = lg;
    // Upper lip cupid's bow
    ctx.beginPath();
    ctx.moveTo(-S * 0.18, 0);
    ctx.bezierCurveTo(-S * 0.11, -S * 0.11, -S * 0.03, -S * 0.08, 0, -S * 0.035);
    ctx.bezierCurveTo(S * 0.03, -S * 0.08, S * 0.11, -S * 0.11, S * 0.18, 0);
    ctx.quadraticCurveTo(0, -S * 0.015, -S * 0.18, 0);
    ctx.fill();
    // Plump lower lip
    ctx.beginPath();
    ctx.moveTo(-S * 0.16, S * 0.018);
    ctx.quadraticCurveTo(0, S * 0.15, S * 0.16, S * 0.018);
    ctx.quadraticCurveTo(0, S * 0.045, -S * 0.16, S * 0.018);
    ctx.fill();
    // Gloss highlight on lower lip
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-S * 0.04, S * 0.068, S * 0.038, S * 0.014, -0.15, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _blTexCache.set(key, tex);
  return tex;
}

// ============================================================================
// SCULPTED 3D EYELASHES, WINGED LINER, 3D CHEEK CHARMS & LUXURY 3D EYEWEAR
// ============================================================================
function makeTaperedCurveGeo(points, r0, r1, segs = 10, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, segs, r0, radial, false);
  const pos = g.attributes.position;
  const cPts = curve.getSpacedPoints(segs);
  const v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const sc = 1 + (r1 / r0 - 1) * Math.pow(t, 0.85);
    const c = cPts[i];
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      if (idx >= pos.count) continue;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(sc).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeJewelMat(color, { roughness = 0.22, metalness = 0.28, emissive = null, emissiveIntensity = 0.14 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness,
    emissive: emissive || color,
    emissiveIntensity
  });
}

function buildMiniSakura3D(scale = 1, petalCol = '#ffacc7', centerCol = '#ffd166') {
  const g = new THREE.Group();
  const pMat = new THREE.MeshStandardMaterial({ color: petalCol, roughness: 0.42, metalness: 0.04, emissive: '#ff85b3', emissiveIntensity: 0.08 });
  const cMat = makeJewelMat(centerCol, { roughness: 0.30, metalness: 0.20, emissiveIntensity: 0.16 });
  const pGeo = new THREE.SphereGeometry(0.011 * scale, 10, 8);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const p = new THREE.Mesh(pGeo, pMat);
    p.position.set(Math.cos(a) * 0.011 * scale, Math.sin(a) * 0.011 * scale, 0.002 * scale);
    p.rotation.z = a;
    p.scale.set(1.25, 0.82, 0.36);
    g.add(p);
  }
  const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.0055 * scale, 8, 6), cMat);
  ctr.position.z = 0.005 * scale;
  ctr.scale.set(1, 1, 0.55);
  g.add(ctr);
  return g;
}

function buildMiniButterfly3D(scale = 1, colA = '#c77dff', colB = '#80ffdb') {
  const g = new THREE.Group();
  const mA = makeJewelMat(colA, { roughness: 0.28, metalness: 0.18, emissiveIntensity: 0.16 });
  const mB = makeJewelMat(colB, { roughness: 0.28, metalness: 0.18, emissiveIntensity: 0.16 });
  const mBody = new THREE.MeshStandardMaterial({ color: '#3b1e4d', roughness: 0.5, metalness: 0.1 });
  const wGeo = new THREE.SphereGeometry(0.012 * scale, 10, 8);
  for (const s of [-1, 1]) {
    const top = new THREE.Mesh(wGeo, mA);
    top.position.set(s * 0.011 * scale, 0.006 * scale, 0.004 * scale);
    top.rotation.set(0, -s * 0.32, s * 0.35);
    top.scale.set(1.15, 0.85, 0.22);
    const bot = new THREE.Mesh(wGeo, mB);
    bot.position.set(s * 0.008 * scale, -0.007 * scale, 0.003 * scale);
    bot.rotation.set(0, -s * 0.28, -s * 0.35);
    bot.scale.set(0.82, 0.68, 0.22);
    g.add(top, bot);
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028 * scale, 0.014 * scale, 4, 6), mBody);
  body.position.z = 0.002 * scale;
  g.add(body);
  return g;
}

// Builds sculpted 3D curled eyelashes, 3D winged cat-eye flick & 3D micro-gems per eye!
function build3DLashesForSide(triData, eyePos, eyeNrm, lashArc, side, mk) {
  const grp = new THREE.Group();
  const { fwd, right, trueUp } = makeBasis(eyeNrm);
  // Outward vector along temple (+1 on Right eye, -1 on Left eye in X space)
  const outDir = right.clone().multiplyScalar(side);
  const [rx, ry] = lashArc || [0.056, 0.044];
  const lashMat = new THREE.MeshStandardMaterial({
    color: mk.id === 'starLiner' ? '#241448' : '#1f0c24',
    roughness: 0.36, metalness: 0.08
  });

  const lidSample = (ang, lift = 0.007) => {
    const target = new THREE.Vector3(...eyePos)
      .addScaledVector(outDir, Math.cos(ang) * rx)
      .addScaledVector(trueUp, Math.sin(ang) * ry);
    return sampleGlbSurface(triData, [target.x, target.y, target.z], eyeNrm, lift);
  };

  // 1. Sleek curved 3D upper lash-line rim hugging the upper eyelid contour
  const rimPts = [];
  for (let i = 0; i <= 6; i++) {
    const ang = 0.08 + (i / 6) * (Math.PI * 0.82);
    rimPts.push(lidSample(ang, 0.0075).p);
  }
  const rimR = mk.wing ? 0.0052 : (mk.lashes >= 3 ? 0.0044 : 0.0032);
  grp.add(new THREE.Mesh(makeTaperedCurveGeo(rimPts, rimR * 1.15, rimR * 0.55, 10, 6), lashMat));

  // 2. Individually curled, tapered 3D doll eyelashes fanning gracefully up & outward (NEVER into eyeball!)
  const nLash = Math.min(5, Math.max(0, mk.lashes || 0));
  for (let i = 0; i < nLash; i++) {
    const frac = nLash === 1 ? 0.25 : i / (nLash - 1);
    const ang = 0.18 + frac * (nLash >= 4 ? 1.18 : 0.96);
    const sPt = lidSample(ang, 0.008);
    const len = (nLash >= 4 ? 0.036 : 0.028) * (1.12 - frac * 0.28);
    const fanAng = 0.28 + frac * 0.85;
    const curlMid = sPt.p.clone()
      .addScaledVector(outDir, Math.cos(fanAng) * len * 0.52)
      .addScaledVector(trueUp, Math.sin(fanAng) * len * 0.42)
      .addScaledVector(sPt.n, len * 0.44);
    const curlTip = sPt.p.clone()
      .addScaledVector(outDir, Math.cos(fanAng + 0.10) * len * 0.96)
      .addScaledVector(trueUp, Math.sin(fanAng + 0.24) * len * 1.05)
      .addScaledVector(sPt.n, len * 0.58);
    const thick = nLash >= 4 ? 0.0038 : 0.0031;
    grp.add(new THREE.Mesh(makeTaperedCurveGeo([sPt.p, curlMid, curlTip], thick, 0.0007, 8, 5), lashMat));
  }

  // 3. Sculpted 3D winged cat-eye liner flick sweeping cleanly along the outer temple
  if (mk.wing) {
    const p0 = lidSample(0.06, 0.0075);
    const tMid = new THREE.Vector3(...eyePos).addScaledVector(outDir, rx * 1.32).addScaledVector(trueUp, ry * 0.32);
    const tTip = new THREE.Vector3(...eyePos).addScaledVector(outDir, rx * 1.68).addScaledVector(trueUp, ry * 0.72);
    const p1 = sampleGlbSurface(triData, [tMid.x, tMid.y, tMid.z], eyeNrm, 0.0085);
    const p2 = sampleGlbSurface(triData, [tTip.x, tTip.y, tTip.z], eyeNrm, 0.0095);
    grp.add(new THREE.Mesh(makeTaperedCurveGeo([p0.p, p1.p, p2.p], 0.0056, 0.0012, 8, 6), lashMat));
  }

  // 4. Sculpted 3D micro-gems perched flush along the outer brow/temple!
  const gemKind = mk.gem || (mk.heartEye ? 'heart' : (mk.starEye ? 'star' : null));
  if (gemKind) {
    const gemTarget = new THREE.Vector3(...eyePos)
      .addScaledVector(outDir, rx * 1.46)
      .addScaledVector(trueUp, ry * 0.92);
    const gPt = sampleGlbSurface(triData, [gemTarget.x, gemTarget.y, gemTarget.z], eyeNrm, 0.009);
    const gemAnchor = new THREE.Group();
    gemAnchor.position.copy(gPt.p);
    gemAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), gPt.n);

    if (gemKind === 'star') {
      const sMat = makeJewelMat('#ffe066', { roughness: 0.18, metalness: 0.52, emissive: '#ffd166', emissiveIntensity: 0.28 });
      const big = new THREE.Mesh(starShapeGeo(0.017, 0.0075, 5, 0.006), sMat);
      const mini = new THREE.Mesh(starShapeGeo(0.010, 0.0045, 4, 0.005), makeJewelMat('#ffffff', { roughness: 0.15, metalness: 0.35, emissiveIntensity: 0.32 }));
      mini.position.set(side * 0.016, -0.014, 0.001);
      gemAnchor.add(big, mini);
    } else if (gemKind === 'heart') {
      const hMat = makeJewelMat('#ff3b7f', { roughness: 0.16, metalness: 0.15, emissive: '#ff4d88', emissiveIntensity: 0.22 });
      const h = new THREE.Mesh(heartShapeGeo(0.016, 0.006), hMat);
      h.rotation.z = side * -0.18;
      gemAnchor.add(h);
    } else if (gemKind === 'pearl') {
      const pMat = makeJewelMat('#fff4fb', { roughness: 0.14, metalness: 0.22, emissive: '#f4c8ff', emissiveIntensity: 0.18 });
      for (const [dx, dy, r] of [[-0.014, 0.010, 0.0072], [0, 0, 0.0092], [0.013, -0.011, 0.0065]]) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), pMat);
        m.position.set(side * dx, dy, 0.002);
        m.scale.set(1, 1, 0.72);
        gemAnchor.add(m);
      }
    } else if (gemKind === 'sakura') {
      gemAnchor.add(buildMiniSakura3D(1.05, '#ffb3cf', '#ffe066'));
    } else if (gemKind === 'butterfly') {
      const bf = buildMiniButterfly3D(1.10, '#c77dff', '#72efdd');
      bf.rotation.z = side * -0.24;
      gemAnchor.add(bf);
    } else if (gemKind === 'sparkle') {
      const dMat = makeJewelMat('#ffe5a3', { roughness: 0.12, metalness: 0.45, emissive: '#fff3b0', emissiveIntensity: 0.30 });
      for (const [dx, dy, r] of [[0, 0, 0.012], [-0.015, 0.012, 0.0075], [0.012, -0.013, 0.008]]) {
        const oct = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), dMat);
        oct.position.set(side * dx, dy, 0.002);
        oct.scale.set(0.85, 1.25, 0.55);
        gemAnchor.add(oct);
      }
    }
    grp.add(gemAnchor);
  }

  return grp;
}

// Builds sculpted 3D dimensional cheek charms flush along the exact raycasted cheek normal!
function build3DCheekCharmForSide(triData, cheekPos, cheekNrm, side, bl, scale = 1.0) {
  const st = bl.sticker;
  if (!st || st === 'mustache' || st === 'freckles' || st === 'rainbowst' || st === 'kiss') return null;

  const sPt = sampleGlbSurface(triData, cheekPos, cheekNrm, 0.008);
  const anchor = new THREE.Group();
  anchor.position.copy(sPt.p);
  anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), sPt.n);

  if (st === 'heart') {
    const col1 = bl.id === 'sugar' ? '#b5179e' : '#ff2a6d';
    const col2 = bl.id === 'sugar' ? '#e0aaff' : '#ff85b3';
    const h1 = new THREE.Mesh(heartShapeGeo(0.021 * scale, 0.008 * scale), makeJewelMat(col1, { roughness: 0.18, metalness: 0.12, emissiveIntensity: 0.16 }));
    h1.position.set(0, 0, 0.002);
    h1.rotation.z = side * -0.14;
    const h2 = new THREE.Mesh(heartShapeGeo(0.012 * scale, 0.006 * scale), makeJewelMat(col2, { roughness: 0.20, metalness: 0.12, emissiveIntensity: 0.18 }));
    h2.position.set(side * 0.022 * scale, 0.014 * scale, 0.001);
    h2.rotation.z = side * -0.32;
    anchor.add(h1, h2);
  } else if (st === 'stars' || st === 'crystalStars') {
    const isCrys = st === 'crystalStars';
    const m1 = makeJewelMat(isCrys ? '#e0c3ff' : '#ffd166', { roughness: 0.14, metalness: isCrys ? 0.35 : 0.50, emissive: isCrys ? '#9bf6ff' : '#ffbe0b', emissiveIntensity: 0.28 });
    const m2 = makeJewelMat(isCrys ? '#80ffdb' : '#fff8e8', { roughness: 0.14, metalness: 0.35, emissiveIntensity: 0.30 });
    const s1 = new THREE.Mesh(starShapeGeo(0.022 * scale, 0.0095 * scale, isCrys ? 4 : 5, 0.008 * scale), m1);
    s1.rotation.z = side * -0.15;
    const s2 = new THREE.Mesh(starShapeGeo(0.013 * scale, 0.0055 * scale, 4, 0.006 * scale), m2);
    s2.position.set(side * 0.022 * scale, 0.014 * scale, 0.001);
    const s3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.0065 * scale, 0), makeJewelMat('#ffffff', { roughness: 0.1, metalness: 0.4, emissiveIntensity: 0.35 }));
    s3.position.set(-side * 0.018 * scale, -0.010 * scale, 0.001);
    anchor.add(s1, s2, s3);
  } else if (st === 'pearls' || st === 'pearlDrops') {
    const pMat = makeJewelMat(st === 'pearlDrops' ? '#f5e8ff' : '#fff2fa', { roughness: 0.12, metalness: 0.26, emissive: st === 'pearlDrops' ? '#c8e7ff' : '#ffd6ee', emissiveIntensity: 0.22 });
    const coords = st === 'pearlDrops'
      ? [[-0.022, -0.008, 0.0072], [-0.006, 0.004, 0.0112], [0.013, 0.006, 0.0086], [0.026, -0.004, 0.0060]]
      : [[-0.019, -0.004, 0.0085], [0, 0.007, 0.0110], [0.019, -0.004, 0.0085]];
    for (const [dx, dy, r] of coords) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 14, 10), pMat);
      m.position.set(side * dx * scale, dy * scale, 0.002);
      m.scale.set(1, 1, 0.72);
      anchor.add(m);
    }
  } else if (st === 'sakura') {
    const main = buildMiniSakura3D(1.55 * scale, '#ffacc7', '#ffd166');
    main.rotation.z = side * -0.18;
    const pet = new THREE.Mesh(new THREE.SphereGeometry(0.009 * scale, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffd6e6', roughness: 0.4, metalness: 0.05 }));
    pet.position.set(side * 0.025 * scale, 0.013 * scale, 0.001);
    pet.scale.set(1.3, 0.75, 0.35);
    pet.rotation.z = side * 0.4;
    anchor.add(main, pet);
  } else if (st === 'berry') {
    const bMat = makeJewelMat('#ff2a5f', { roughness: 0.26, metalness: 0.08, emissiveIntensity: 0.12 });
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.018 * scale, 14, 12), bMat);
    berry.scale.set(0.92, 1.15, 0.52);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#38b000', roughness: 0.55 });
    for (let k = -1; k <= 1; k++) {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * scale, 8, 6), leafMat);
      lf.position.set(k * 0.008 * scale, 0.017 * scale, 0.003 * scale);
      lf.scale.set(1.2, 0.45, 0.4);
      lf.rotation.z = -k * 0.35;
      anchor.add(lf);
    }
    const seedMat = new THREE.MeshStandardMaterial({ color: '#fff3a8', roughness: 0.4 });
    for (const [sx, sy] of [[-0.006, 0.002], [0.006, 0.002], [0, -0.006], [-0.005, -0.010], [0.005, -0.010]]) {
      const sd = new THREE.Mesh(new THREE.SphereGeometry(0.0022 * scale, 6, 6), seedMat);
      sd.position.set(sx * scale, sy * scale, 0.0095 * scale);
      anchor.add(sd);
    }
    anchor.add(berry);
  } else if (st === 'cherries') {
    const cMat = makeJewelMat('#e61c5d', { roughness: 0.16, metalness: 0.14, emissiveIntensity: 0.14 });
    const sMat = new THREE.MeshStandardMaterial({ color: '#2b9348', roughness: 0.5 });
    for (const sx of [-1, 1]) {
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.0125 * scale, 12, 10), cMat);
      ch.position.set(sx * 0.012 * scale, -0.009 * scale, 0.004 * scale);
      ch.scale.set(1, 0.96, 0.72);
      const stCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.011 * scale, 0.001 * scale, 0.004 * scale),
        new THREE.Vector3(sx * 0.005 * scale, 0.015 * scale, 0.005 * scale),
        new THREE.Vector3(0, 0.024 * scale, 0.004 * scale)
      ]);
      anchor.add(ch, new THREE.Mesh(new THREE.TubeGeometry(stCurve, 8, 0.0022 * scale, 6, false), sMat));
    }
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.009 * scale, 8, 6), sMat);
    lf.position.set(side * 0.009 * scale, 0.024 * scale, 0.005 * scale);
    lf.scale.set(1.3, 0.52, 0.3);
    lf.rotation.z = side * 0.35;
    anchor.add(lf);
  } else if (st === 'butterfly') {
    const bf = buildMiniButterfly3D(1.55 * scale, '#c77dff', '#72efdd');
    bf.rotation.z = side * -0.22;
    anchor.add(bf);
  } else if (st === 'sparkle') {
    const cols = ['#ffffff', '#72efdd', '#ffe066'];
    const posList = [[-0.015, 0.003, 0.014], [0.012, -0.007, 0.012], [0.008, 0.015, 0.0095]];
    posList.forEach(([dx, dy, r], i) => {
      const m = new THREE.Mesh(starShapeGeo(r * scale, r * 0.32 * scale, 4, 0.005 * scale), makeJewelMat(cols[i], { roughness: 0.12, metalness: 0.38, emissiveIntensity: 0.34 }));
      m.position.set(side * dx * scale, dy * scale, 0.002);
      anchor.add(m);
    });
  } else if (st === 'lightning') {
    const s = new THREE.Shape();
    const k = 0.028 * scale;
    s.moveTo(0.22 * k, 1.0 * k); s.lineTo(-0.55 * k, 0.05 * k); s.lineTo(-0.02 * k, 0.05 * k);
    s.lineTo(-0.28 * k, -1.0 * k); s.lineTo(0.58 * k, -0.08 * k); s.lineTo(0.04 * k, -0.08 * k);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006 * scale, bevelEnabled: true, bevelThickness: 0.002 * scale, bevelSize: 0.002 * scale, bevelSegments: 2 });
    const m = new THREE.Mesh(geo, makeJewelMat('#ffd60a', { roughness: 0.18, metalness: 0.55, emissive: '#ffbe0b', emissiveIntensity: 0.24 }));
    m.rotation.z = side * -0.15;
    anchor.add(m);
  } else if (st === 'bandaid') {
    const strip = new THREE.Mesh(new THREE.CapsuleGeometry(0.012 * scale, 0.036 * scale, 6, 10), new THREE.MeshStandardMaterial({ color: '#f7b29c', roughness: 0.68, metalness: 0.02 }));
    strip.rotation.z = Math.PI / 2 - side * 0.24;
    strip.scale.set(1, 1, 0.32);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.020 * scale, 0.018 * scale, 0.006 * scale), new THREE.MeshStandardMaterial({ color: '#ffe5d4', roughness: 0.78 }));
    pad.rotation.z = -side * 0.24;
    pad.position.z = 0.002 * scale;
    anchor.add(strip, pad);
  } else if (st === 'whiskers') {
    const wMat = new THREE.MeshStandardMaterial({ color: '#2b1528', roughness: 0.45 });
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.018 * scale, i * 0.011 * scale, 0.001),
        new THREE.Vector3(side * 0.010 * scale, i * 0.013 * scale + 0.003 * scale, 0.007 * scale),
        new THREE.Vector3(side * 0.042 * scale, i * 0.018 * scale - 0.002 * scale, 0.004 * scale)
      ]);
      anchor.add(new THREE.Mesh(makeTaperedCurveGeo(c.getPoints(5), 0.0024 * scale, 0.0009 * scale, 8, 5), wMat));
    }
  }

  return anchor;
}

function build3DMustache(rig) {
  const grp = new THREE.Group();
  const s = rig.mustacheScale || 1.0;
  const mat = new THREE.MeshStandardMaterial({ color: '#3b2114', roughness: 0.52, metalness: 0.05 });
  for (const side of [-1, 1]) {
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.058 * s, -0.014 * s, -0.006 * s),
      new THREE.Vector3(side * 0.118 * s, 0.010 * s, -0.032 * s),
      new THREE.Vector3(side * 0.146 * s, 0.040 * s, -0.052 * s)
    ];
    grp.add(new THREE.Mesh(makeTaperedCurveGeo(pts, 0.020 * s, 0.005 * s, 12, 8), mat));
  }
  grp.position.set(...rig.mustache);
  return grp;
}

// Hollow beveled frame + tinted reflective lens helper for Heart & Star eyewear!
function makeHollowShapeFrame(shape, scale, frameWidth, depth, frameMat, lensMat) {
  const grp = new THREE.Group();
  // Outer thick frame rim via slightly scaled outer + inner hole
  const outer = new THREE.Shape();
  const pts = shape.getPoints(32);
  pts.forEach((p, i) => {
    const x = p.x * scale * (1 + frameWidth), y = p.y * scale * (1 + frameWidth);
    if (i === 0) outer.moveTo(x, y); else outer.lineTo(x, y);
  });
  outer.closePath();
  const hole = new THREE.Path();
  pts.forEach((p, i) => {
    const x = p.x * scale * (1 - frameWidth * 0.45), y = p.y * scale * (1 - frameWidth * 0.45);
    if (i === 0) hole.moveTo(x, y); else hole.lineTo(x, y);
  });
  hole.closePath();
  outer.holes.push(hole);

  const rimGeo = new THREE.ExtrudeGeometry(outer, {
    depth, bevelEnabled: true, bevelThickness: depth * 0.28, bevelSize: depth * 0.24, bevelSegments: 2
  });
  rimGeo.translate(0, 0, -depth * 0.5);
  grp.add(new THREE.Mesh(rimGeo, frameMat));

  const lensShape = new THREE.Shape();
  pts.forEach((p, i) => {
    const x = p.x * scale * (1 - frameWidth * 0.25), y = p.y * scale * (1 - frameWidth * 0.25);
    if (i === 0) lensShape.moveTo(x, y); else lensShape.lineTo(x, y);
  });
  lensShape.closePath();
  const lensGeo = new THREE.ShapeGeometry(lensShape, 24);
  const lens = new THREE.Mesh(lensGeo, lensMat);
  lens.renderOrder = 8;
  grp.add(lens);
  return grp;
}

function makeUnitHeartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.78);
  s.bezierCurveTo(-1.26, 0.08, -0.72, 1.12, 0, 0.44);
  s.bezierCurveTo(0.72, 1.12, 1.26, 0.08, 0, -0.78);
  return s;
}

function makeUnitStarShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? 1.0 : 0.47;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

// Builds REAL sculpted 3D Eyewear fitted precisely to each species' eyes, snout bridge & temples!
function build3DEyewear(triData, rig, sp) {
  const grp = new THREE.Group();
  const sc = rig.glassesLensScale || 1.0;
  const sL = sampleGlbSurface(triData, rig.eyeL, rig.eyeNrmL, 0.024 * sc);
  const sR = sampleGlbSurface(triData, rig.eyeR, rig.eyeNrmR, 0.024 * sc);

  // Compute refined lens orientations:
  // On Capybara (wide side-set eyes), wrap lenses gracefully ~36° outward right over the real eyes
  // On Squishies (front-facing eyes), angle gently ~12-18° matching the head curve!
  const makeLensQuat = (side, nrm) => {
    const target = rig.glassesWrap
      ? new THREE.Vector3(side * 0.62, 0.05, 0.78).normalize()
      : new THREE.Vector3(nrm.x * 0.45, nrm.y * 0.25, Math.max(0.78, nrm.z)).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), target);
  };
  const qL = makeLensQuat(-1, sL.n);
  const qR = makeLensQuat(1, sR.n);

  // Push lens centers slightly further along lens normal so beveled rims NEVER touch the fur or eyeball!
  const lensPush = rig.glassesWrap ? 0.016 : 0.026 * sc;
  const pL = sL.p.clone().add(new THREE.Vector3(0, 0, 1).applyQuaternion(qL).multiplyScalar(lensPush));
  const pR = sR.p.clone().add(new THREE.Vector3(0, 0, 1).applyQuaternion(qR).multiplyScalar(lensPush));

  // Compute nose bridge clearance point above/in front of snoutBridge
  const brPos = new THREE.Vector3(...rig.snoutBridge);
  if (rig.glassesWrap) {
    // Arch gracefully over the capybara's snout bridge without touching the snout!
    brPos.y += 0.016;
    brPos.z += 0.020;
  } else {
    brPos.z = Math.max(brPos.z + 0.024, (pL.z + pR.z) * 0.5 + 0.018);
    brPos.y = (pL.y + pR.y) * 0.5 + 0.008;
  }

  const addBridgeAndTemples = (metalMat, lensR) => {
    const innerL = pL.clone().add(new THREE.Vector3(lensR * 0.88, 0.010, 0).applyQuaternion(qL));
    const innerR = pR.clone().add(new THREE.Vector3(-lensR * 0.88, 0.010, 0).applyQuaternion(qR));
    const midL = innerL.clone().lerp(brPos, 0.5).add(new THREE.Vector3(0, 0.008, 0.012));
    const midR = innerR.clone().lerp(brPos, 0.5).add(new THREE.Vector3(0, 0.008, 0.012));
    const bCurve = new THREE.CatmullRomCurve3([innerL, midL, brPos, midR, innerR]);
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 18, 0.0075 * sc, 8, false), metalMat));

    // Curved side temples resting cleanly along the temples toward the ears
    const tb = rig.templeBack || [0.30, (pL.y + pR.y) * 0.5 + 0.015, Math.min(pL.z, pR.z) - 0.16];
    for (const [side, pE, qE] of [[-1, pL, qL], [1, pR, qR]]) {
      const hinge = pE.clone().add(new THREE.Vector3(side * lensR * 0.94, 0.012, -0.004).applyQuaternion(qE));
      const back = new THREE.Vector3(side * tb[0], tb[1], tb[2]);
      const mid = hinge.clone().lerp(back, 0.52);
      mid.x = side * Math.max(Math.abs(mid.x), Math.abs(tb[0]) * 1.04);
      const tCurve = new THREE.CatmullRomCurve3([hinge, mid, back]);
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.0068 * sc, 8, false), metalMat));
    }
  };

  if (sp === 'heartglasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#fff4f8', roughness: 0.24, metalness: 0.10 });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#f7b2c4', roughness: 0.22, metalness: 0.62 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#ff477e', roughness: 0.08, metalness: 0.22, transparent: true, opacity: 0.58,
      emissive: '#ff85a1', emissiveIntensity: 0.16, side: THREE.DoubleSide, depthWrite: false
    });
    const heart = makeUnitHeartShape();
    const r = 0.072 * sc;
    for (const [pE, qE] of [[pL, qL], [pR, qR]]) {
      const f = makeHollowShapeFrame(heart, r, 0.20, 0.014 * sc, frameMat, lensMat);
      f.position.copy(pE); f.quaternion.copy(qE);
      grp.add(f);
    }
    addBridgeAndTemples(metalMat, r * 1.05);
  } else if (sp === 'starshades') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.24, metalness: 0.68 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#7209b7', roughness: 0.08, metalness: 0.28, transparent: true, opacity: 0.68,
      emissive: '#b5179e', emissiveIntensity: 0.20, side: THREE.DoubleSide, depthWrite: false
    });
    const star = makeUnitStarShape();
    const r = 0.086 * sc;
    for (const [pE, qE] of [[pL, qL], [pR, qR]]) {
      const f = makeHollowShapeFrame(star, r, 0.19, 0.014 * sc, goldMat, lensMat);
      f.position.copy(pE); f.quaternion.copy(qE);
      grp.add(f);
    }
    addBridgeAndTemples(goldMat, r * 0.85);
  } else if (sp === 'cybervisor') {
    const outerL = pL.clone().add(new THREE.Vector3(-0.088 * sc, 0, -0.012).applyQuaternion(qL));
    const outerR = pR.clone().add(new THREE.Vector3(0.088 * sc, 0, -0.012).applyQuaternion(qR));
    const midL = pL.clone().lerp(brPos, 0.45).add(new THREE.Vector3(0, 0.004, 0.018));
    const midR = pR.clone().lerp(brPos, 0.45).add(new THREE.Vector3(0, 0.004, 0.018));
    const vCurve = new THREE.CatmullRomCurve3([outerL, pL, midL, brPos, midR, pR, outerR]);
    const segs = 28;
    const pts = vCurve.getSpacedPoints(segs);
    const halfH = 0.056 * sc;
    const vPos = [], vUv = [], vIdx = [];
    for (let i = 0; i <= segs; i++) {
      const p = pts[i], u = i / segs;
      const bow = Math.sin(u * Math.PI) * 0.012 * sc;
      vPos.push(p.x, p.y - halfH + bow * 0.4, p.z);
      vPos.push(p.x, p.y + halfH + bow * 0.4, p.z);
      vUv.push(u, 0, u, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      vIdx.push(a, c, d, a, d, b);
    }
    const visorGeo = new THREE.BufferGeometry();
    visorGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
    visorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vUv, 2));
    visorGeo.setIndex(vIdx);
    visorGeo.computeVertexNormals();

    // Holographic cyan-to-magenta gradient canvas for the translucent visor shield
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const cx = cv.getContext('2d');
    const g = cx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#00f5d4'); g.addColorStop(0.5, '#00bbf9'); g.addColorStop(1, '#f15bb5');
    cx.fillStyle = g; cx.fillRect(0, 0, 256, 64);
    cx.fillStyle = 'rgba(255,255,255,0.42)';
    cx.fillRect(0, 8, 256, 7);
    const vTex = new THREE.CanvasTexture(cv);
    vTex.colorSpace = THREE.SRGBColorSpace;
    const visorMat = new THREE.MeshStandardMaterial({
      map: vTex, roughness: 0.08, metalness: 0.32, transparent: true, opacity: 0.72,
      emissive: '#38bdf8', emissiveIntensity: 0.35, side: THREE.DoubleSide, depthWrite: false
    });
    visorMat.userData.disposeMap = true;
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.renderOrder = 8;
    grp.add(visorMesh);

    // Sleek matte obsidian top frame + glowing neon rim
    const topPts = pts.map(p => new THREE.Vector3(p.x, p.y + halfH, p.z));
    const botPts = pts.map(p => new THREE.Vector3(p.x, p.y - halfH, p.z));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 24, 0.011 * sc, 8, false), new THREE.MeshStandardMaterial({ color: '#141933', roughness: 0.30, metalness: 0.65 })));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botPts), 24, 0.005 * sc, 6, false), new THREE.MeshStandardMaterial({ color: '#00f5d4', roughness: 0.2, metalness: 0.4, emissive: '#00f5d4', emissiveIntensity: 0.6 })));
    addBridgeAndTemples(new THREE.MeshStandardMaterial({ color: '#1b2347', roughness: 0.32, metalness: 0.6 }), 0.082 * sc);
  } else if (sp === 'monocle') {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.22, metalness: 0.72 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#caf0f8', roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.34,
      emissive: '#e0fbfc', emissiveIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false
    });
    const r = 0.066 * sc;
    const mon = new THREE.Group();
    mon.position.copy(pR); mon.quaternion.copy(qR);
    mon.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.009 * sc, 10, 28), goldMat));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.94, 24), lensMat);
    disc.renderOrder = 8;
    mon.add(disc);
    // Delicate hanging golden chain draping gracefully down toward the cheek
    const chainPts = [
      new THREE.Vector3(r * 0.95, -r * 0.25, 0),
      new THREE.Vector3(r * 1.18, -r * 0.95, -0.012),
      new THREE.Vector3(r * 1.05, -r * 1.72, -0.032)
    ];
    mon.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 12, 0.0038 * sc, 6, false), goldMat));
    grp.add(mon);
  } else if (sp === 'masquerade') {
    const velvetMat = new THREE.MeshStandardMaterial({ color: '#9d174d', roughness: 0.44, metalness: 0.16, emissive: '#590d22', emissiveIntensity: 0.12 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.24, metalness: 0.70 });
    const r = 0.070 * sc;
    // Sculpted arched Venetian twin-wing mask frames around BOTH eyes (leaving real eyes open!)
    for (const [side, pE, qE] of [[-1, pL, qL], [1, pR, qR]]) {
      const m = new THREE.Group();
      m.position.copy(pE); m.quaternion.copy(qE);
      const outer = new THREE.Shape();
      outer.moveTo(-side * r * 1.05, -r * 0.25);
      outer.bezierCurveTo(-side * r * 0.4, r * 1.15, side * r * 0.85, r * 1.35, side * r * 1.48, r * 0.75);
      outer.bezierCurveTo(side * r * 1.25, -r * 0.65, side * r * 0.2, -r * 0.95, -side * r * 1.05, -r * 0.25);
      const eyeHole = new THREE.Path();
      eyeHole.absellipse(0, 0, r * 0.68, r * 0.48, 0, TAU, false, side * 0.12);
      outer.holes.push(eyeHole);
      const geo = new THREE.ExtrudeGeometry(outer, { depth: 0.010 * sc, bevelEnabled: true, bevelThickness: 0.003 * sc, bevelSize: 0.003 * sc, bevelSegments: 2 });
      geo.translate(0, 0, -0.005 * sc);
      m.add(new THREE.Mesh(geo, velvetMat));
      // Raised gold filigree rim circling the eye cutout
      const gRim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.0055 * sc, 8, 22), goldMat);
      gRim.scale.set(1.04, 0.74, 0.8);
      gRim.position.z = 0.006 * sc;
      gRim.rotation.z = side * 0.12;
      m.add(gRim);
      grp.add(m);
    }
    addBridgeAndTemples(goldMat, r * 0.95);
    // Ornamental gold crest gem at the nose bridge + graceful plume on right temple
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018 * sc, 0), makeJewelMat('#72efdd', { roughness: 0.14, metalness: 0.35, emissiveIntensity: 0.25 }));
    gem.position.copy(brPos).add(new THREE.Vector3(0, 0.022 * sc, 0.010));
    gem.scale.set(0.8, 1.3, 0.6);
    grp.add(gem);
  } else if (sp === 'cucumber') {
    const rindMat = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.42 });
    const fleshMat = new THREE.MeshStandardMaterial({ color: '#b7e4c7', roughness: 0.34 });
    const coreMat = new THREE.MeshStandardMaterial({ color: '#e9f8ee', roughness: 0.28 });
    const seedMat = new THREE.MeshStandardMaterial({ color: '#74c69d', roughness: 0.36 });
    const r = 0.068 * sc;
    for (const [pE, qE] of [[pL, qL], [pR, qR]]) {
      const sl = new THREE.Group();
      sl.position.copy(pE); sl.quaternion.copy(qE);
      const rind = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.018 * sc, 24), rindMat);
      rind.rotation.x = Math.PI / 2;
      const flesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.020 * sc, 22), fleshMat);
      flesh.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.021 * sc, 18), coreMat);
      core.rotation.x = Math.PI / 2;
      sl.add(rind, flesh, core);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const sd = new THREE.Mesh(new THREE.SphereGeometry(r * 0.12, 8, 6), seedMat);
        sd.position.set(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, 0.010 * sc);
        sd.rotation.z = a;
        sd.scale.set(1.35, 0.65, 0.45);
        sl.add(sd);
      }
      grp.add(sl);
    }
  }
  return grp;
}

function disposeGroupMeshes(group) {
  const toRemove = [...group.children];
  for (const child of toRemove) {
    group.remove(child);
    child.traverse(o => {
      if (o.isMesh) {
        if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m.map && !_mkTexCache.has(m.map) && !_blTexCache.has(m.map)) {
              // Keep cached canvases; dispose tiny one-off visor textures safely
              if (m.userData?.disposeMap) m.map.dispose();
            }
            m.dispose();
          }
        }
      }
    });
  }
}

// ============================================================================
// UNIFIED STUDIO GLB COSMETIC CONTROLLER (CAPYBARA + ALL 12 SQUISHIES!)
// ============================================================================
function createBoneMount(clonedScene, boneName) {
  clonedScene.updateMatrixWorld(true);
  let bone = null;
  clonedScene.traverse(o => {
    if (!bone && o.name === boneName) bone = o;
  });
  if (!bone) {
    // Fallback to Head / Top / Root
    for (const fallback of ['Head', 'Top', 'Body', 'Root']) {
      clonedScene.traverse(o => { if (!bone && o.name === fallback) bone = o; });
      if (bone) break;
    }
  }
  const mount = new THREE.Group();
  mount.name = `mount_${boneName}`;
  if (bone) {
    const boneInScene = clonedScene.matrixWorld.clone().invert().multiply(bone.matrixWorld);
    const invBind = boneInScene.clone().invert();
    invBind.decompose(mount.position, mount.quaternion, mount.scale);
    bone.add(mount);
  } else {
    clonedScene.add(mount);
  }
  return mount;
}

function createGlbCosmeticController(speciesId, clonedScene, faceMount) {
  const rig = SPECIES_COSMETIC_RIGS[speciesId];
  if (!rig) return null;
  const triData = getRestTriangles(speciesId, clonedScene);

  const cosmeticsRoot = new THREE.Group();
  cosmeticsRoot.name = `cosmetics_${speciesId}`;
  faceMount.add(cosmeticsRoot);

  // Conformal curved meshes molded directly to the real .glb head triangles!
  const eyePatchL = buildConformalGlbPatch(`${speciesId}_eyeL`, triData, rig.eyeL, rig.eyeNrmL, rig.eyeSize[0], rig.eyeSize[1], 0.0065, 10);
  const eyePatchR = buildConformalGlbPatch(`${speciesId}_eyeR`, triData, rig.eyeR, rig.eyeNrmR, rig.eyeSize[0], rig.eyeSize[1], 0.0065, 10);
  const cheekPatchL = buildConformalGlbPatch(`${speciesId}_cheekL`, triData, rig.cheekL, rig.cheekNrmL, rig.cheekSize[0], rig.cheekSize[1], 0.0055, 8);
  const cheekPatchR = buildConformalGlbPatch(`${speciesId}_cheekR`, triData, rig.cheekR, rig.cheekNrmR, rig.cheekSize[0], rig.cheekSize[1], 0.0055, 8);

  const makeDecalMat = (isEye = false) => new THREE.MeshStandardMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, alphaTest: 0.006,
    roughness: isEye ? 0.36 : 0.68, metalness: isEye ? 0.14 : 0.0,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });

  const eyeMeshL = new THREE.Mesh(eyePatchL, makeDecalMat(true));
  const eyeMeshR = new THREE.Mesh(eyePatchR, makeDecalMat(true));
  const cheekMeshL = new THREE.Mesh(cheekPatchL, makeDecalMat(false));
  const cheekMeshR = new THREE.Mesh(cheekPatchR, makeDecalMat(false));
  for (const m of [eyeMeshL, eyeMeshR]) { m.renderOrder = 6; m.visible = false; }
  for (const m of [cheekMeshL, cheekMeshR]) { m.renderOrder = 5; m.visible = false; }

  const lashGroup = new THREE.Group();
  const eyewearGroup = new THREE.Group();
  const charmGroup = new THREE.Group();
  cosmeticsRoot.add(cheekMeshL, cheekMeshR, eyeMeshL, eyeMeshR, lashGroup, charmGroup, eyewearGroup);

  const EYEWEAR_SPECIALS = new Set(['cucumber', 'starshades', 'heartglasses', 'cybervisor', 'monocle', 'masquerade']);
  let lastMkId = null;
  let lastBlId = null;

  return {
    rig,
    root: cosmeticsRoot,
    apply(eq = {}) {
      const mkId = eq.makeup || 'none';
      const blId = eq.blush || 'none';

      if (mkId !== lastMkId) {
        lastMkId = mkId;
        disposeGroupMeshes(lashGroup);
        disposeGroupMeshes(eyewearGroup);
        const mk = COSMETICS.makeup.find(m => m.id === mkId);
        if (!mk || mk.id === 'none') {
          eyeMeshL.visible = eyeMeshR.visible = false;
        } else {
          const isEyewearOnly = mk.special && ['cucumber', 'starshades', 'heartglasses', 'cybervisor'].includes(mk.special);
          const showShadow = !isEyewearOnly;
          eyeMeshL.visible = showShadow;
          eyeMeshR.visible = showShadow;
          if (showShadow) {
            const [cutRx, cutRy] = rig.eyeCutout || [0.24, 0.22];
            eyeMeshL.material.map = getLuxuryMakeupTex(mk, true, cutRx, cutRy);
            eyeMeshR.material.map = getLuxuryMakeupTex(mk, false, cutRx, cutRy);
            const hasShim = Boolean(mk.shimmer || mk.shadow === 'rainbow' || mk.id === 'mermaid' || mk.id === 'rosegold');
            for (const em of [eyeMeshL.material, eyeMeshR.material]) {
              em.roughness = hasShim ? 0.24 : 0.44;
              em.metalness = hasShim ? 0.34 : 0.08;
              em.emissive.set(mk.shimmer || (mk.shadow === 'rainbow' ? '#ffe0f5' : '#000000'));
              em.emissiveIntensity = hasShim ? 0.16 : 0.0;
              em.needsUpdate = true;
            }
          }
          if (!isEyewearOnly && (mk.lashes > 0 || mk.wing || mk.gem || mk.starEye || mk.heartEye)) {
            lashGroup.add(
              build3DLashesForSide(triData, rig.eyeL, rig.eyeNrmL, rig.lashArc, -1, mk),
              build3DLashesForSide(triData, rig.eyeR, rig.eyeNrmR, rig.lashArc, 1, mk)
            );
          }
          if (mk.special && EYEWEAR_SPECIALS.has(mk.special)) {
            eyewearGroup.add(build3DEyewear(triData, rig, mk.special));
          }
        }
      }

      if (blId !== lastBlId) {
        lastBlId = blId;
        disposeGroupMeshes(charmGroup);
        const bl = COSMETICS.blush.find(b => b.id === blId);
        if (!bl || bl.id === 'none') {
          cheekMeshL.visible = cheekMeshR.visible = false;
        } else {
          const isMustache = bl.sticker === 'mustache';
          const showAirbrush = !isMustache || (bl.alpha || 0) > 0.05;
          cheekMeshL.visible = showAirbrush;
          cheekMeshR.visible = showAirbrush;
          if (showAirbrush) {
            cheekMeshL.material.map = getAirbrushBlushTex(bl, true);
            cheekMeshR.material.map = getAirbrushBlushTex(bl, false);
            cheekMeshL.material.needsUpdate = true;
            cheekMeshR.material.needsUpdate = true;
          }
          if (isMustache) {
            charmGroup.add(build3DMustache(rig));
          } else if (bl.sticker) {
            const cL = build3DCheekCharmForSide(triData, rig.cheekL, rig.cheekNrmL, -1, bl, rig.charmScale || 1);
            const cR = build3DCheekCharmForSide(triData, rig.cheekR, rig.cheekNrmR, 1, bl, rig.charmScale || 1);
            if (cL) charmGroup.add(cL);
            if (cR) charmGroup.add(cR);
          }
        }
      }
    }
  };
}

// ============================================================================
// MAIN GLB CHARACTER LOADER
// ============================================================================
export async function loadGlbCharacter(id, opts = {}) {
  const { castShadow = true, receiveShadow = true, scale = 1, pixarRim = true, withCosmetics = false } = opts;
  const gltf = await preloadGlb(id);
  const cloned = SkeletonUtils.clone(gltf.scene);

  const root = new THREE.Group();
  root.name = `glb_${id}`;
  root.scale.setScalar(scale);
  root.add(cloned);

  const materials = [];
  const origMaps = [];
  cloned.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;
    obj.frustumCulled = false;
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const clonedMats = mats.map(m => {
        const cm = m.clone();
        cm.metalness = 0.02;
        cm.roughness = 0.56;
        cm.envMapIntensity = 1.05;
        if (pixarRim) applyPixarRim(cm);
        materials.push(cm);
        origMaps.push(cm.map || null);
        return cm;
      });
      obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
    }
  });

  // Create inverse-bind bone mounts BEFORE mixer starts animating so rest-pose coords match 1:1!
  const rigSpec = SPECIES_COSMETIC_RIGS[id] || null;
  const hatMount = rigSpec ? createBoneMount(cloned, rigSpec.boneHat) : null;
  const faceMount = rigSpec
    ? (rigSpec.boneFace === rigSpec.boneHat ? hatMount : createBoneMount(cloned, rigSpec.boneFace))
    : null;
  const cosmetics = (withCosmetics && rigSpec && faceMount)
    ? createGlbCosmeticController(id, cloned, faceMount)
    : null;

  const mixer = new THREE.AnimationMixer(cloned);
  const actions = {};
  for (const clip of (gltf.animations || [])) {
    const key = clip.name.toLowerCase();
    actions[key] = mixer.clipAction(clip);
  }

  let currentName = null;
  let currentAction = null;
  let lastFurId = null;

  function play(name, fade = 0.16) {
    const target = actions[name] || actions.idle || Object.values(actions)[0];
    if (!target || currentName === name) return;
    target.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (currentAction && currentAction !== target) {
      currentAction.crossFadeTo(target, fade, false);
    }
    currentName = name;
    currentAction = target;
  }

  if (actions.idle) play('idle', 0);

  return {
    root,
    mixer,
    actions,
    materials,
    rigSpec,
    hatMount,
    faceMount,
    cosmetics,
    play,
    update(dt) {
      mixer.update(dt);
    },
    applyFur(fur, t = 0) {
      if (!fur) return;
      const isGold = fur.id === 'gold24k';
      const isMagma = fur.id === 'magma';
      const isStarry = fur.id === 'starryMidnight';
      const isRainbow = Boolean(fur.rainbow);

      if (fur.id !== lastFurId) {
        lastFurId = fur.id;
        for (let i = 0; i < materials.length; i++) {
          const m = materials[i];
          const om = origMaps[i];
          if (fur.id === 'cocoa') {
            m.map = om;
            m.color.setHex(0xffffff);
            m.metalness = 0.02;
            m.roughness = 0.56;
            if (m.emissive) { m.emissive.setHex(0x000000); m.emissiveIntensity = 0; }
          } else {
            m.map = om ? buildRecoloredFurTexture(om, fur) : null;
            m.color.setHex(0xffffff);
            m.metalness = isGold ? 0.62 : (isStarry ? 0.12 : 0.03);
            m.roughness = isGold ? 0.30 : (isStarry ? 0.48 : 0.56);
            if (m.emissive) {
              if (isMagma) { m.emissive.set('#ff4500'); m.emissiveIntensity = 0.18; }
              else if (isGold) { m.emissive.set('#ffd166'); m.emissiveIntensity = 0.08; }
              else if (isStarry) { m.emissive.set('#3a2e7a'); m.emissiveIntensity = 0.10; }
              else { m.emissive.setHex(0x000000); m.emissiveIntensity = 0; }
            }
          }
          m.needsUpdate = true;
        }
      }
      if (isRainbow) {
        const hue = (((t * 0.18) % 1) + 1) % 1;
        _cPat.setHSL(hue, 0.32, 0.94, THREE.SRGBColorSpace);
        for (const m of materials) m.color.copy(_cPat);
      }
    }
  };
}
