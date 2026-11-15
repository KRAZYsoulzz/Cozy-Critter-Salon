// ============================================================================
// BRAND-NEW FROM-SCRATCH SCULPTED CAPYBARA 3D MODEL (SWITCH / LEGENDS STYLE)
// Zero sphere/cylinder primitives for body, legs, ears, or skull — pure lofted
// squircle anatomy with crisp color-blocked UV markings and flush anime eyes.
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, lerpColor, COSMETICS } from './config.js';
import { resolveEyeVariantSpec, makeFaceGlamManager, applyCelRimShader } from './capybara3d-parts.js';

export const NECK_POS = [0, 0.36, 0.44];
export const BODY_Y = 0.78;
export const HAT_POS = [0, 0.495, -0.02];

function smooth(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

// Superellipse ("squircle") helper for chiseled Switch-style organic forms
export function squircle(ca, sa, p = 2.6) {
  const ax = Math.abs(ca), ay = Math.abs(sa);
  const d = Math.pow(Math.pow(ax, p) + Math.pow(ay, p), 1 / p) || 1;
  return [ca / d, sa / d];
}

export function makeLoftedGeo(rings, radSegs, evalRingPt) {
  const cols = radSegs + 1;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const t = r / (rings.length - 1);
    for (let s = 0; s <= radSegs; s++) {
      const a = (s / radSegs) * Math.PI * 2;
      const [vx, vy, vz, u, v] = evalRingPt(ring, t, a, s / radSegs);
      pos.push(vx, vy, vz);
      uv.push(u, v);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radSegs; s++) {
      const a = r * cols + s;
      const b = a + 1;
      const c = (r + 1) * cols + s;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Lofted squircle geometry with per-vertex color-blocked Switch/Legends styling
export function makeColoredLoftGeo(rings, radSegs, evalRingPt) {
  const cols = radSegs + 1;
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const t = r / (rings.length - 1);
    for (let s = 0; s <= radSegs; s++) {
      const a = (s / radSegs) * Math.PI * 2;
      const [vx, vy, vz, hex] = evalRingPt(ring, t, a, s / radSegs);
      pos.push(vx, vy, vz);
      c.set(hex);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radSegs; s++) {
      const a = r * cols + s, b = a + 1, c0 = (r + 1) * cols + s, d = c0 + 1;
      idx.push(a, b, c0, b, d, c0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Reusable flush Switch-style anime eye parts (sclera + colored iris + pupil + twin catchlights)
export function makeAnimeEyeParts({ side = 1, pos, rot = [0, 0, 0], size = 0.082, irisCol = '#3b1e42', lashes = 0 }) {
  const parts = [
    { geo: new THREE.SphereGeometry(size, 18, 12), pos, rot, scale: [0.88, 1.04, 0.24], color: '#fff9fb', disposeGeo: true },
    { geo: new THREE.SphereGeometry(size * 0.78, 16, 10), pos: [pos[0] + side * size * 0.06, pos[1] - size * 0.02, pos[2] + size * 0.09], rot, scale: [0.84, 1.00, 0.26], color: irisCol, disposeGeo: true },
    { geo: new THREE.SphereGeometry(size * 0.50, 14, 8), pos: [pos[0] + side * size * 0.08, pos[1] + size * 0.02, pos[2] + size * 0.14], rot, scale: [0.82, 0.96, 0.28], color: '#14081c', disposeGeo: true },
    { geo: new THREE.SphereGeometry(size * 0.24, 10, 8), pos: [pos[0] - side * size * 0.14, pos[1] + size * 0.28, pos[2] + size * 0.20], rot, scale: [0.95, 1.0, 0.35], color: '#ffffff', disposeGeo: true },
    { geo: new THREE.SphereGeometry(size * 0.11, 8, 6), pos: [pos[0] + side * size * 0.18, pos[1] - size * 0.24, pos[2] + size * 0.19], rot, scale: [1.0, 1.0, 0.35], color: '#ffffff', disposeGeo: true }
  ];
  for (let l = 0; l < Math.min(3, lashes); l++) {
    parts.push({
      geo: new THREE.CapsuleGeometry(size * 0.08, size * 0.32, 4, 6),
      pos: [pos[0] + side * size * (0.28 + l * 0.20), pos[1] + size * (0.82 - l * 0.16), pos[2] + size * 0.06],
      rot: [0, rot[1] || 0, side * (-0.75 - l * 0.22)],
      color: '#1d0a29',
      disposeGeo: true
    });
  }
  return parts;
}

// ============================================================================
// 512x512 CRISP COLOR-BLOCKED FUR ATLAS
// Quadrants:
//   [0..256, 0..256]     -> Head (u: 0..0.5, v: 0.5..1.0)
//   [256..512, 0..256]   -> Torso (u: 0.5..1.0, v: 0.5..1.0)
//   [0..256, 256..512]   -> Legs + Paw Socks (u: 0..0.5, v: 0..0.5)
//   [256..512, 256..512] -> Solid swatches: Ears, Nose, Inner Ear, Whiskers
// ============================================================================
export function makeCapyV2PaletteManager() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastKey = '';

  function paintAtlas(fur, t) {
    let { main, dark } = fur;
    if (fur.rainbow) {
      const h = ((t * 48) % 360 + 360) % 360;
      const c = new THREE.Color();
      main = '#' + c.setHSL(h / 360, 0.78, 0.76, THREE.SRGBColorSpace).getHexString();
      dark = '#' + c.setHSL(((h + 34) % 360) / 360, 0.65, 0.56, THREE.SRGBColorSpace).getHexString();
    }
    const belly = lerpColor(main, '#fff9ee', 0.72);
    const nose = lerpColor(dark, '#4a1c2e', 0.45);
    const earPink = lerpColor(main, '#ff9ebb', 0.55);

    // 1. HEAD QUADRANT (top-left: x 0..256, y 0..256)
    // u_loc = 0..1 maps back(-z)..front(+z), v_loc = 0..1 maps bottom(-y)..top(+y) (Canvas y inverted)
    cx.save();
    cx.beginPath(); cx.rect(0, 0, 256, 256); cx.clip();
    cx.fillStyle = main;
    cx.fillRect(0, 0, 256, 256);
    // Clean upper-bridge/crown tint across top ridge (y: 0..64)
    cx.fillStyle = dark;
    cx.beginPath();
    cx.moveTo(64, 0);
    cx.lineTo(256, 0);
    cx.lineTo(256, 56);
    cx.quadraticCurveTo(165, 68, 64, 44);
    cx.closePath();
    cx.fill();
    // Clean cream chin & lower jaw mask (y: 196..256)
    cx.fillStyle = belly;
    cx.beginPath();
    cx.moveTo(72, 256);
    cx.quadraticCurveTo(164, 198, 256, 194);
    cx.lineTo(256, 256);
    cx.closePath();
    cx.fill();
    cx.restore();

    // 2. TORSO QUADRANT (top-right: x 256..512, y 0..256)
    // u_loc = 0..1 maps rump(-z)..neck(+z), v_loc = 0..1 maps belly(-y)..spine(+y)
    cx.save();
    cx.beginPath(); cx.rect(256, 0, 256, 256); cx.clip();
    cx.fillStyle = main;
    cx.fillRect(256, 0, 256, 256);
    // Crisp dorsal saddle band along spine
    cx.fillStyle = dark;
    cx.beginPath();
    cx.moveTo(256, 0);
    cx.lineTo(445, 0);
    cx.quadraticCurveTo(404, 78, 326, 94);
    cx.quadraticCurveTo(280, 118, 256, 148);
    cx.closePath();
    cx.fill();
    // Crisp scalloped cream chest & belly apron
    cx.fillStyle = belly;
    cx.beginPath();
    cx.moveTo(290, 256);
    cx.quadraticCurveTo(372, 178, 434, 160);
    cx.quadraticCurveTo(476, 134, 512, 128);
    cx.lineTo(512, 256);
    cx.closePath();
    cx.fill();
    cx.restore();

    // 3. LEGS QUADRANT (bottom-left: x 0..256, y 256..512)
    cx.save();
    cx.beginPath(); cx.rect(0, 256, 256, 256); cx.clip();
    cx.fillStyle = main;
    cx.fillRect(0, 256, 256, 256);
    // Crisp darker paw-tip socks at bottom (v_loc < 0.28 -> y > 440)
    cx.fillStyle = dark;
    cx.beginPath();
    cx.moveTo(0, 446);
    cx.quadraticCurveTo(128, 428, 256, 446);
    cx.lineTo(256, 512);
    cx.lineTo(0, 512);
    cx.closePath();
    cx.fill();
    cx.restore();

    // 4. SOLID SWATCHES (bottom-right: x 256..512, y 256..512)
    cx.fillStyle = dark;     cx.fillRect(256, 256, 128, 128); // dark
    cx.fillStyle = nose;     cx.fillRect(384, 256, 128, 128); // nose
    cx.fillStyle = earPink;  cx.fillRect(256, 384, 128, 128); // earPink
    cx.fillStyle = belly;    cx.fillRect(384, 384, 128, 128); // belly

    tex.needsUpdate = true;
  }

  return {
    tex,
    update(furId, t = 0) {
      const fur = COSMETICS.fur.find(f => f.id === furId) || COSMETICS.fur[0];
      const animKey = fur.rainbow ? `${fur.id}|${Math.floor(t * 10)}` : fur.id;
      if (animKey === lastKey) return;
      lastKey = animKey;
      paintAtlas(fur, t);
    }
  };
}

function tagSolidQuad(geo, quadName) {
  const bounds = {
    dark:    [0.52, 0.73, 0.27, 0.48],
    nose:    [0.77, 0.98, 0.27, 0.48],
    earPink: [0.52, 0.73, 0.02, 0.23],
    belly:   [0.77, 0.98, 0.02, 0.23]
  }[quadName] || [0.52, 0.73, 0.27, 0.48];
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, lerp(bounds[0], bounds[1], clamp(uv.getX(i), 0, 1)), lerp(bounds[2], bounds[3], clamp(uv.getY(i), 0, 1)));
  }
  uv.needsUpdate = true;
  return geo;
}

// ============================================================================
// 1. SCULPTED CAPYBARA TORSO (SLAB-SIDED BARREL + DEEP CHEST-TO-NECK FLOW)
// ============================================================================
export function buildTorsoGeometry() {
  // Matches the wireframe: steep rounded rump, gentle withers rise, deep slab-sided chest & thick neck
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.10, -0.96),
    new THREE.Vector3(0,  0.04, -0.58),
    new THREE.Vector3(0,  0.06, -0.04),
    new THREE.Vector3(0,  0.14,  0.34),
    new THREE.Vector3(0,  0.29,  0.48),
    new THREE.Vector3(0,  0.42,  0.48)
  ]);
  const rings = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = spine.getPoint(t);
    const tang = spine.getTangent(t);
    const endCap = Math.sin(Math.pow(clamp(t, 0, 1), 0.70) * Math.PI);
    const haunch = 1 + 0.12 * Math.exp(-(((t - 0.24) / 0.16) ** 2));
    const chest = 1 + 0.10 * Math.exp(-(((t - 0.68) / 0.18) ** 2));
    const neckTaper = lerp(1.0, 0.72, smooth((t - 0.76) / 0.22));
    // Slab-sided proportions: narrower rx (0.43), deeper ry (0.47)
    const rx = Math.max(0.002, 0.43 * endCap * haunch * chest * neckTaper);
    const ry = Math.max(0.002, 0.47 * endCap * haunch * chest * neckTaper);
    rings.push({ p, tang, rx, ry });
  }
  return makeLoftedGeo(rings, 36, (ring, t, a) => {
    const [sx, sy] = squircle(Math.cos(a), Math.sin(a), 2.75);
    const backFlat = sy > 0.3 ? 1 - 0.08 * smooth((sy - 0.3) / 0.7) : 1;
    const lx = sx * ring.rx;
    const ly = sy * ring.ry * backFlat;
    const ny = ring.tang.z, nz = -ring.tang.y;
    const vx = ring.p.x + lx;
    const vy = ring.p.y + ly * ny;
    const vz = ring.p.z + ly * nz;
    const u = lerp(0.51, 0.99, clamp(t, 0.02, 0.98));
    const v = lerp(0.51, 0.99, clamp(0.5 + 0.48 * sy, 0.02, 0.98));
    return [vx, vy, vz, u, v];
  });
}

// ============================================================================
// 2. SCULPTED CAPYBARA LEGS (STURDY FRONT + BENT-HOCK HIND LEG & 3-TOED PAW)
// ============================================================================
export function buildLegGeometry(isBack) {
  const ws = isBack ? 1.06 : 0.94;
  const ls = isBack ? 1.12 : 1.00;
  const rings = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 = upper hip/shoulder socket, 1 = flat paw sole
    const y = lerp(0.26, -0.445, t);
    // Hind leg has the signature capybara bent hock: thigh forward (+z), hock back (-z), splayed foot forward (+z)
    const bendZ = isBack
      ? 0.06 * Math.sin(t * Math.PI * 1.15) - 0.13 * Math.exp(-(((t - 0.64) / 0.18) ** 2)) + 0.16 * smooth((t - 0.74) / 0.24)
      : 0.02 * Math.sin(t * Math.PI) + 0.12 * smooth((t - 0.76) / 0.22);
    const topCap = t < 0.18 ? Math.sin((t / 0.18) * (Math.PI * 0.5)) : 1;
    const botCap = t > 0.94 ? Math.cos(((t - 0.94) / 0.06) * (Math.PI * 0.5)) : 1;
    const thighFlare = isBack ? 1 + 0.32 * smooth(1 - t / 0.50) : 1 + 0.14 * smooth(1 - t / 0.45);
    const taper = lerp(0.125, 0.095, smooth(clamp(t / 0.72, 0, 1))) * thighFlare;
    const pawX = 1 + 0.32 * smooth((t - 0.76) / 0.20);
    const pawZ = 1 + 0.72 * smooth((t - 0.76) / 0.20);
    rings.push({
      y, z: bendZ,
      rx: Math.max(0.002, taper * ws * pawX * topCap * botCap),
      rz: Math.max(0.002, taper * ls * pawZ * topCap * botCap)
    });
  }
  return makeLoftedGeo(rings, 22, (ring, t, a) => {
    const [sx, sz] = squircle(Math.cos(a), Math.sin(a), 2.4);
    const toeMask = smooth((t - 0.78) / 0.16) * smooth(sz);
    const toeWave = 1 + 0.14 * toeMask * Math.max(0, Math.cos(sx * 3.0 * Math.PI * 0.5));
    const vx = sx * ring.rx * toeWave;
    const vy = ring.y;
    const vz = ring.z + sz * ring.rz * toeWave;
    const u = lerp(0.02, 0.48, 0.5 + 0.45 * sx);
    const v = lerp(0.48, 0.02, clamp(t, 0.02, 0.98));
    return [vx, vy, vz, u, v];
  });
}

// ============================================================================
// 3. BRAND-NEW CAPYBARA SKULL (FLAT SLOPED BRIDGE, BOXY MUZZLE & JAW OVERHANG)
// ============================================================================
function evalSkullRingAtZ(t) {
  // t = 0: back-of-head (z = -0.32) -> t = 1: rounded blunt snout front (z = +0.56)
  const z = lerp(-0.32, 0.56, t);
  const backCap = t < 0.18 ? Math.sin((t / 0.18) * (Math.PI * 0.5)) : 1;
  // Smooth superellipse front dome (no sharp kink at t=0.90)
  const ft = clamp((t - 0.72) / 0.28, 0, 1);
  const frontCap = Math.sqrt(Math.max(0.0001, 1 - Math.pow(ft, 2.4)));
  const cap = backCap * frontCap;
  const mu = smooth((t - 0.15) / 0.72);
  const rx = Math.max(0.002, cap * lerp(0.34, 0.22, mu));
  const ry = Math.max(0.002, cap * lerp(0.34, 0.23, mu));
  const yCtr = lerp(0.15, 0.085, smooth((t - 0.10) / 0.80));
  const p = lerp(2.4, 3.2, smooth((t - 0.20) / 0.55)) * (1 - 0.32 * ft * ft);
  return { z, rx, ry, yCtr, p: Math.max(2.0, p) };
}

export function evalHeadFrame(theta, phi, offset = 0) {
  // Approximate head surface frame for flush eyes, nose pad, mouth & glam patch
  const nx = Math.sin(theta) * Math.cos(phi);
  const ny = Math.sin(phi);
  const nz = Math.cos(theta) * Math.cos(phi);
  const t = clamp((nz + 1) * 0.5, 0.04, 0.96);
  const ring = evalSkullRingAtZ(t);
  const [sx, sy] = squircle(nx, ny, ring.p);
  const p = new THREE.Vector3(sx * ring.rx, ring.yCtr + sy * ring.ry, ring.z);
  const n = new THREE.Vector3(nx, ny, nz).normalize();
  if (offset !== 0) p.addScaledVector(n, offset);
  return { p, n };
}

function makeWhiskerGeo(points, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 8, radSegs = 6;
  const g = new THREE.TubeGeometry(curve, segs, r0, radSegs, false);
  const pos = g.attributes.position;
  const cPts = curve.getSpacedPoints(segs);
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const scale = lerp(1, r1 / r0, i / segs);
    const center = cPts[i];
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      if (idx < pos.count) {
        c.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(scale).add(center);
        pos.setXYZ(idx, c.x, c.y, c.z);
      }
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

export function buildHeadGeometry() {
  const rings = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    rings.push(evalSkullRingAtZ(i / N));
  }
  const skull = makeLoftedGeo(rings, 36, (ring, t, a) => {
    const [sx, sy] = squircle(Math.cos(a), Math.sin(a), ring.p);
    // Flatten top forehead-to-nose bridge
    const bridgeFlat = sy > 0.25 && t > 0.25 ? 1 - 0.14 * smooth((sy - 0.25) / 0.75) * smooth((t - 0.25) / 0.6) : 1;
    // Slight inward pinch on upper cheeks for eye socket contour
    const sockMask = Math.exp(-(((Math.abs(sx) - 0.68) / 0.22) ** 2 + ((sy - 0.28) / 0.22) ** 2 + ((t - 0.64) / 0.18) ** 2));
    const vx = sx * ring.rx * (1 - 0.06 * sockMask);
    const vy = ring.yCtr + sy * ring.ry * bridgeFlat;
    const vz = ring.z;
    // Map to Top-Left Head Quadrant: u in [0.02..0.48], v in [0.52..0.98]
    const u = lerp(0.02, 0.48, clamp(t, 0.02, 0.98));
    const v = lerp(0.52, 0.98, clamp(0.5 + 0.48 * sy, 0.02, 0.98));
    return [vx, vy, vz, u, v];
  });

  // Flush velvety nose pad + clean :3 mouth + delicate whiskers
  const parts = [skull];
  const noseGeo = tagSolidQuad(new THREE.BoxGeometry(0.16, 0.085, 0.045, 4, 3, 2), 'nose');
  // Round the box corners smoothly into a soft Switch-style snout shield
  const nPos = noseGeo.attributes.position;
  for (let i = 0; i < nPos.count; i++) {
    const x = nPos.getX(i), y = nPos.getY(i), z = nPos.getZ(i);
    const r = Math.hypot(x / 0.08, y / 0.0425);
    if (r > 0.7) {
      const pull = 1 - 0.18 * (r - 0.7);
      nPos.setXY(i, x * pull, y * pull);
    }
    nPos.setZ(i, z - 0.015 * (x * x * 40));
  }
  nPos.needsUpdate = true;
  noseGeo.computeVertexNormals();
  noseGeo.translate(0, 0.175, 0.532);
  parts.push(noseGeo);

  // Clean dark :3 smile flush against blunt front muzzle
  for (const s of [-1, 1]) {
    const smilePts = [
      new THREE.Vector3(0, 0.058, 0.554),
      new THREE.Vector3(s * 0.042, 0.042, 0.546),
      new THREE.Vector3(s * 0.082, 0.062, 0.532)
    ];
    parts.push(tagSolidQuad(makeWhiskerGeo(smilePts, 0.008, 0.006), 'nose'));

    for (let wi = 0; wi < 3; wi++) {
      const root = new THREE.Vector3(s * 0.195, 0.075 - wi * 0.024, 0.42 - wi * 0.02);
      const mid = new THREE.Vector3(s * 0.275, 0.080 - wi * 0.030, 0.38 - wi * 0.02);
      const tip = new THREE.Vector3(s * 0.345, 0.064 - wi * 0.038, 0.32 - wi * 0.03);
      parts.push(tagSolidQuad(makeWhiskerGeo([root, mid, tip], 0.0040, 0.0014), 'belly'));
    }
  }
  const philtrum = tagSolidQuad(makeWhiskerGeo([
    new THREE.Vector3(0, 0.130, 0.548),
    new THREE.Vector3(0, 0.058, 0.554)
  ], 0.0075, 0.0075), 'nose');
  parts.push(philtrum);

  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return merged;
}

// ============================================================================
// 4. LOFTED CUPPED CAPYBARA EARS
// ============================================================================
export function buildEarGeometry(side) {
  const rings = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const arch = Math.sin(Math.pow(t, 0.72) * Math.PI);
    rings.push({
      y: t * 0.145,
      z: -0.02 * t * t,
      rx: Math.max(0.002, 0.075 * arch),
      rz: Math.max(0.002, 0.052 * arch)
    });
  }
  const outer = tagSolidQuad(makeLoftedGeo(rings, 14, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    // Cupped front hollow
    const cup = sa > 0 ? sa * 0.38 : sa;
    return [ca * ring.rx, ring.y, ring.z + cup * ring.rz, 0.5 + 0.4 * ca, 1 - t];
  }), 'dark');
  const inner = tagSolidQuad(makeLoftedGeo(rings, 12, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    return [ca * ring.rx * 0.62, ring.y * 0.85 + 0.015, ring.z + sa * ring.rz * 0.45 + 0.018, 0.5 + 0.4 * ca, 1 - t];
  }), 'earPink');
  const merged = BufferGeometryUtils.mergeGeometries([outer, inner], false);
  outer.dispose(); inner.dispose();
  void side;
  return merged;
}

// ============================================================================
// 5. FLUSH SWITCH-STYLE ANIME EYES & EXPRESSIONS
// ============================================================================
function prepColoredPart(geo, hex, pos, rot, scale) {
  const g = geo.clone();
  if (scale) g.scale(...scale);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  if (pos) g.translate(...pos);
  const c = new THREE.Color(hex);
  const count = g.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.dispose();
  return g;
}

export function buildSingleEyesOpenGeo(variantOrSpec) {
  const spec = resolveEyeVariantSpec(variantOrSpec);
  const parts = [];
  for (const side of [-1, 1]) {
    // Positioned high & back on the flat-sided capybara temple (surface x ≈ 0.250 at z=0.20, y=0.245)
    const pos = [side * 0.253, 0.245, 0.20];
    const rot = [-0.04, side * 1.18, side * 0.04];
    // Flush crisp white sclera + warm dark plum/brown iris + pupil + bold upper lash + twin catchlights
    parts.push(prepColoredPart(new THREE.SphereGeometry(0.080, 20, 14), '#fff9fb', pos, rot, [0.80, 0.96, 0.14]));
    parts.push(prepColoredPart(new THREE.SphereGeometry(0.062, 18, 12), '#3b1e42', [pos[0] + side * 0.005, pos[1], pos[2] + 0.003], rot, [0.74, 0.92, 0.15]));
    parts.push(prepColoredPart(new THREE.SphereGeometry(0.040, 14, 10), '#14081c', [pos[0] + side * 0.008, pos[1], pos[2] + 0.005], rot, [0.70, 0.88, 0.16]));
    // Twin crisp anime catchlights
    parts.push(prepColoredPart(new THREE.SphereGeometry(0.018, 10, 8), '#ffffff', [pos[0] + side * 0.010, pos[1] + 0.023, pos[2] + 0.014], rot, [0.9, 1.0, 0.24]));
    parts.push(prepColoredPart(new THREE.SphereGeometry(0.008, 8, 6), '#ffffff', [pos[0] + side * 0.010, pos[1] - 0.020, pos[2] - 0.008], rot, [1.0, 1.0, 0.24]));
    if (spec.lashes > 0) {
      for (let l = 0; l < Math.min(3, spec.lashes); l++) {
        const lx = pos[0] + side * (0.02 + l * 0.018);
        const ly = pos[1] + 0.068 - l * 0.012;
        parts.push(prepColoredPart(new THREE.CapsuleGeometry(0.006, 0.028, 4, 6), '#1d0a29', [lx, ly, pos[2] + 0.004], [0, rot[1], side * (-0.75 - l * 0.22)]));
      }
    }
  }
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return merged;
}

export function buildEyesClosedGeometry() {
  const parts = [];
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.245, 0.21, 0.27),
      new THREE.Vector3(side * 0.258, 0.235, 0.20),
      new THREE.Vector3(side * 0.268, 0.20, 0.13)
    ]);
    parts.push(prepColoredPart(new THREE.TubeGeometry(curve, 10, 0.013, 6, false), '#1d0a29'));
  }
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return merged;
}

export function buildSingMouthGeometry() {
  const parts = [
    prepColoredPart(new THREE.SphereGeometry(0.056, 14, 10), '#7a1c42', [0, 0, 0], [0, 0, 0], [1.0, 1.18, 0.45]),
    prepColoredPart(new THREE.SphereGeometry(0.036, 10, 8), '#ff70a6', [0, -0.024, 0.012], [0, 0, 0], [0.9, 0.6, 0.4])
  ];
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return merged;
}

export function buildFaceGlamGeometry() {
  const parts = [];
  for (const [side, uMin, uMax] of [[-1, 0.02, 0.48], [1, 0.52, 0.98]]) {
    const segZ = 10, segY = 8;
    const pos = [], uv = [], idx = [];
    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ;
      const t = lerp(0.50, 0.84, tz);
      const ring = evalSkullRingAtZ(t);
      for (let iy = 0; iy <= segY; iy++) {
        const ty = iy / segY;
        // Cheek patch below eye: ang from -0.22 (lower cheek) to +0.28 (just under eye)
        const ang = lerp(-0.22, 0.28, ty);
        const ca = side * Math.cos(ang), sa = Math.sin(ang);
        const [sx, sy] = squircle(ca, sa, ring.p);
        const vx = sx * (ring.rx + 0.004);
        const vy = ring.yCtr + sy * (ring.ry + 0.003);
        const vz = ring.z;
        pos.push(vx, vy, vz);
        const u = side < 0 ? lerp(uMax, uMin, tz) : lerp(uMin, uMax, tz);
        uv.push(u, lerp(0.04, 0.96, ty));
      }
    }
    const cols = segY + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let iy = 0; iy < segY; iy++) {
        const a = iz * cols + iy, b = a + 1, c = a + cols, d = c + 1;
        if (side > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = BufferGeometryUtils.mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  return merged;
}

export { makeFaceGlamManager, applyCelRimShader, resolveEyeVariantSpec };
