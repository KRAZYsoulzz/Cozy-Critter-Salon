// ============================================================================
// CRITTER SCULPT KIT — shared toolkit for all Squishy & NPC character models
//  • sculpted blobs  : superellipsoids + gaussian bumps + custom warps, per-vertex paint
//  • spline tubes    : limbs, ears, tails, gills, horns (parallel-transport frames, round caps)
//  • conformal decals: anime eyes / mouths / blush that hug the head surface exactly
//  • face atlas      : one shared 2048² canvas of crisp hand-drawn face tiles
//  • materials       : matte toon body (with per-vertex gloss/glow), face, ink outline
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { applyCelRimShader } from './capybara3d-parts.js';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

const clamp01 = v => Math.max(0, Math.min(1, v));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------
// COLOR HELPERS (perceptual sRGB HSL adjustments; vertex colors stored linear)
// ---------------------------------------------------------------------------
export function tone(hex, { h = 0, s = 1, l = 1 } = {}) {
  _c1.set(hex).getHSL(_hsl, THREE.SRGBColorSpace);
  _c1.setHSL((_hsl.h + h + 1) % 1, clamp01(_hsl.s * s), clamp01(_hsl.l * l), THREE.SRGBColorSpace);
  return '#' + _c1.getHexString();
}
export function mixHex(a, b, t) {
  _c1.set(a); _c2.set(b);
  return '#' + _c1.lerp(_c2, clamp01(t)).getHexString();
}
const _linCache = new Map();
function lin(hex) {
  if (hex && hex.isColor) return hex;
  let c = _linCache.get(hex);
  if (!c) { c = new THREE.Color(hex); _linCache.set(hex, c); }
  return c;
}
// Returns a scratch linear Color blended between two hex colors (consumed immediately)
const _mixScratch = new THREE.Color();
export function mixC(a, b, t) { return _mixScratch.copy(lin(a)).lerp(lin(b), clamp01(t)); }
function resolveColor(v) { return v && v.isColor ? v : lin(v || '#ffffff'); }

// Anti-aliased layering: start from base, lerp toward each [hex, weight] in order
const _layer = new THREE.Color();
export function layers(base, ...pairs) {
  _layer.copy(base && base.isColor ? base : lin(base));
  for (const [c, w] of pairs) if (w > 0) _layer.lerp(lin(c), clamp01(w));
  return _layer;
}
// Soft coverage for a patch value (1 = boundary)
export const edge = (v, w = 0.16) => smooth(1 + w, 1 - w, v);
// Soft coverage for the nearest of several spot directions
export function spotW(d, dirs, deg, soft = 2.6) {
  let best = 1e9;
  for (const c of dirs) { const a = d.angleTo(c) * (180 / Math.PI); if (a < best) best = a; }
  return smooth(deg + soft, deg - soft, best);
}

// ---------------------------------------------------------------------------
// DIRECTION HELPERS  (yaw 0 = +Z face-forward, +yaw toward +X; pitch + = up)
// ---------------------------------------------------------------------------
export function dir(yawDeg, pitchDeg) {
  const y = yawDeg * D2R, p = pitchDeg * D2R;
  return new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
}
export function yawPitch(d) {
  return [Math.atan2(d.x, d.z) / D2R, Math.asin(Math.max(-1, Math.min(1, d.y))) / D2R];
}
// Normalized elliptical angular distance from a (yaw, pitch) center: < 1 means inside the patch
export function patch(d, yaw0, pitch0, wy, wp) {
  const [y, p] = yawPitch(d);
  const dy = ((y - yaw0 + 540) % 360) - 180;
  return Math.hypot(dy / wy, (p - pitch0) / wp);
}
export function angDeg(d, c) { return d.angleTo(c) / D2R; }

// ---------------------------------------------------------------------------
// SCULPTED BLOB
//   o = { c, r:[rx,ry,rz], e (1 = ellipsoid, <1 = boxier), rot, bumps:[{d, a, w(deg)}], warp(p,d) }
// ---------------------------------------------------------------------------
function spow(v, e) { return Math.sign(v) * Math.pow(Math.abs(v), e); }

export function makeBlob(o) {
  const c = new THREE.Vector3(...(o.c || [0, 0, 0]));
  const r = o.r || [1, 1, 1];
  const e = o.e ?? 1;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0])));
  const bumps = (o.bumps || []).map(b => ({
    d: (b.d.isVector3 ? b.d.clone() : new THREE.Vector3(...b.d)).normalize(),
    a: b.a, w: (b.w || 30) * D2R
  }));
  function surf(d, out = new THREE.Vector3()) {
    out.set(spow(d.x, e) * r[0], spow(d.y, e) * r[1], spow(d.z, e) * r[2]);
    let k = 1;
    for (const b of bumps) { const ang = d.angleTo(b.d); k += b.a * Math.exp(-((ang / b.w) ** 2)); }
    out.multiplyScalar(k);
    if (o.warp) o.warp(out, d);
    return out.applyQuaternion(q).add(c);
  }
  return { surf, o, c, q, r };
}

function weld(g) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
  const m = BufferGeometryUtils.mergeVertices(g, 1e-5);
  g.dispose();
  m.computeVertexNormals();
  return m;
}

// Builds a welded, painted mesh from a blob. paint(d, p) -> hex | THREE.Color
export function blobGeo(bl, paint, seg = [44, 30]) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const d = new THREE.Vector3(), p = new THREE.Vector3();
  const fallback = bl.o.col || '#ffffff';
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    bl.surf(d, p);
    pos.setXYZ(i, p.x, p.y, p.z);
    const c = resolveColor(paint ? paint(d, p) : fallback);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return weld(g);
}

// ---------------------------------------------------------------------------
// SPLINE TUBE
//   o = { pts, r: number | t=>r, sx, sy (cross-section scale along N / B, number | t=>n),
//         up (hint for N), segs, radial, capStart, capEnd, paint(t, nd, ang) }
// ---------------------------------------------------------------------------
export function tubeGeo(o) {
  const pts = o.pts.map(v => (v.isVector3 ? v.clone() : new THREE.Vector3(...v)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const segs = o.segs || 18, radial = o.radial || 14;
  const rf = typeof o.r === 'function' ? o.r : () => (o.r ?? 0.1);
  const sxf = typeof o.sx === 'function' ? o.sx : () => (o.sx ?? 1);
  const syf = typeof o.sy === 'function' ? o.sy : () => (o.sy ?? 1);
  const paint = o.paint || (() => o.col || '#ffffff');
  const capStart = o.capStart !== false, capEnd = o.capEnd !== false;

  // Parallel-transport frames
  const P = [], T = [], N = [], B = [];
  for (let i = 0; i <= segs; i++) {
    P.push(curve.getPointAt(i / segs));
    T.push(curve.getTangentAt(i / segs).normalize());
  }
  const up = new THREE.Vector3(...(o.up || [0, 1, 0]));
  let n = up.clone().sub(T[0].clone().multiplyScalar(up.dot(T[0])));
  if (n.lengthSq() < 1e-6) n = new THREE.Vector3(1, 0, 0).sub(T[0].clone().multiplyScalar(T[0].x));
  n.normalize();
  for (let i = 0; i <= segs; i++) {
    if (i > 0) {
      const axis = new THREE.Vector3().crossVectors(T[i - 1], T[i]);
      const len = axis.length();
      if (len > 1e-6) n.applyAxisAngle(axis.divideScalar(len), Math.asin(Math.min(1, len)));
      n.sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize();
    }
    N.push(n.clone());
    B.push(new THREE.Vector3().crossVectors(T[i], n).normalize());
  }

  // Ring list (with hemispherical caps)
  const rings = [];
  const K = 4;
  const pushRing = (c, nn, bb, rad, sx, sy, t, tip, tipDir) => rings.push({ c, n: nn, b: bb, rad, sx, sy, t, tip, tipDir });
  const r0 = rf(0), r1 = rf(1);
  if (capStart && r0 > 1e-4) {
    for (let k = K; k >= 1; k--) {
      const th = (k / K) * Math.PI / 2;
      const c = P[0].clone().addScaledVector(T[0], -Math.sin(th) * r0 * Math.min(sxf(0), syf(0)));
      pushRing(c, N[0], B[0], r0 * Math.cos(th), sxf(0), syf(0), 0, k === K, T[0].clone().negate());
    }
  }
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, rad = rf(t);
    pushRing(P[i], N[i], B[i], rad, sxf(t), syf(t), t, rad < 1e-4, T[i]);
  }
  if (capEnd && r1 > 1e-4) {
    for (let k = 1; k <= K; k++) {
      const th = (k / K) * Math.PI / 2;
      const c = P[segs].clone().addScaledVector(T[segs], Math.sin(th) * r1 * Math.min(sxf(1), syf(1)));
      pushRing(c, N[segs], B[segs], r1 * Math.cos(th), sxf(1), syf(1), 1, k === K, T[segs]);
    }
  }

  const pos = [], col = [], idx = [];
  const nd = new THREE.Vector3();
  const cols = radial + 1;
  for (const R of rings) {
    for (let s = 0; s <= radial; s++) {
      const ang = (s % radial) / radial * TAU;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rad = R.tip ? 0 : R.rad;
      pos.push(
        R.c.x + (R.n.x * ca * R.sx + R.b.x * sa * R.sy) * rad,
        R.c.y + (R.n.y * ca * R.sx + R.b.y * sa * R.sy) * rad,
        R.c.z + (R.n.z * ca * R.sx + R.b.z * sa * R.sy) * rad
      );
      if (R.tip) nd.copy(R.tipDir);
      else nd.set(0, 0, 0).addScaledVector(R.n, ca / Math.max(0.05, R.sx)).addScaledVector(R.b, sa / Math.max(0.05, R.sy)).normalize();
      const c = resolveColor(paint(R.t, nd, R.tip ? 0 : ang));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let s = 0; s < radial; s++) {
      const a = j * cols + s, b = a + 1, c = (j + 1) * cols + s, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return weld(g);
}

// ---------------------------------------------------------------------------
// CONFORMAL DECAL  — a patch that hugs a blob surface (gnomonic grid projection)
//   { d (center dir, blob-local), size:[halfYawDeg, halfPitchDeg], roll(deg), tile, lift, res }
// ---------------------------------------------------------------------------
export function decalGeo(bl, { d, size, roll = 0, tile, lift = 0.005, res = 10, up = [0, 1, 0] }) {
  const d0 = (d.isVector3 ? d.clone() : new THREE.Vector3(...d)).normalize();
  const t1 = new THREE.Vector3(...up).cross(d0);
  if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0);
  t1.normalize();
  const t2 = d0.clone().cross(t1).normalize();
  if (roll) { t1.applyAxisAngle(d0, roll * D2R); t2.applyAxisAngle(d0, roll * D2R); }
  const tw = Math.tan(size[0] * D2R), th = Math.tan(size[1] * D2R);
  const pos = [], uv = [], idx = [];
  const dd = new THREE.Vector3(), p = new THREE.Vector3();
  for (let j = 0; j <= res; j++) {
    for (let i = 0; i <= res; i++) {
      const s = -1 + (2 * i) / res, t = -1 + (2 * j) / res;
      dd.copy(d0).addScaledVector(t1, s * tw).addScaledVector(t2, t * th).normalize();
      bl.surf(dd, p);
      pos.push(p.x, p.y, p.z);
      uv.push(tile.u0 + ((s + 1) / 2) * (tile.u1 - tile.u0), tile.v0 + ((t + 1) / 2) * (tile.v1 - tile.v0));
    }
  }
  const row = res + 1;
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const a = j * row + i, b = a + 1, c = a + row, e = c + 1;
      idx.push(a, b, e, a, e, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const pa = g.attributes.position, na = g.attributes.normal;
  for (let i = 0; i < pa.count; i++) {
    pa.setXYZ(i, pa.getX(i) + na.getX(i) * lift, pa.getY(i) + na.getY(i) * lift, pa.getZ(i) + na.getZ(i) * lift);
  }
  return g;
}

export function mergeDecals(list) {
  if (!list.length) return new THREE.BufferGeometry();
  const m = BufferGeometryUtils.mergeGeometries(list, false);
  list.forEach(g => g.dispose());
  return m;
}

// ---------------------------------------------------------------------------
// PART MERGING  (adds per-vertex aFx = [gloss, glow, fur])
//   part = { geo, color?, gloss?, glow?, fur?, pos?, rot?, scale?, keep? }
// ---------------------------------------------------------------------------
export function mergeParts(parts, defaultFur = 0.88) {
  const geos = [];
  for (const p of parts) {
    if (!p || !p.geo) continue;
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (p.pos || p.rot || p.scale) {
      _p.set(...(p.pos || [0, 0, 0]));
      _q.setFromEuler(_e.set(...(p.rot || [0, 0, 0])));
      _s.set(...(p.scale || [1, 1, 1]));
      g.applyMatrix4(_m4.compose(_p, _q, _s));
    }
    const n = g.attributes.position.count;
    if (!g.attributes.color || p.color) {
      const c = resolveColor(p.color || '#ffffff');
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    const gloss = p.gloss || 0;
    const glow = p.glow || 0;
    const fur = p.fur !== undefined ? p.fur : (gloss > 0.2 ? 0.0 : defaultFur);
    const fx = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      fx[i * 3] = gloss;
      fx[i * 3 + 1] = glow;
      fx[i * 3 + 2] = fur;
    }
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 3));
    geos.push(g);
  }
  for (const p of parts) if (p && p.geo && !p.keep) p.geo.dispose();
  if (!geos.length) {
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(0), 3));
    return g;
  }
  const m = BufferGeometryUtils.mergeGeometries(geos, false);
  geos.forEach(g => g.dispose());
  return m;
}

// Soft ground-occlusion gradient baked into vertex colors (darker near feet / underside)
export function bakeShade(geo, y0, y1, minMul = 0.8) {
  const pa = geo.attributes.position, ca = geo.attributes.color;
  if (!pa || !ca) return geo;
  for (let i = 0; i < pa.count; i++) {
    const k = minMul + (1 - minMul) * smooth(y0, y1, pa.getY(i));
    ca.setXYZ(i, ca.getX(i) * k, ca.getY(i) * k, ca.getZ(i) * k);
  }
  return geo;
}

// Convenience primitive parts
export const prim = {
  sphere: (r, pos, color, o = {}) => ({ geo: new THREE.SphereGeometry(r, o.ws || 16, o.hs || 12), pos, color, scale: o.scale, rot: o.rot, gloss: o.gloss, glow: o.glow }),
  cyl: (rt, rb, h, pos, color, o = {}) => ({ geo: new THREE.CylinderGeometry(rt, rb, h, o.seg || 16, 1, false, o.t0 || 0, o.tl || TAU), pos, color, rot: o.rot, scale: o.scale, gloss: o.gloss, glow: o.glow }),
  torus: (R, r, pos, color, o = {}) => ({ geo: new THREE.TorusGeometry(R, r, o.rs || 10, o.ts || 28, o.arc || TAU), pos, color, rot: o.rot, scale: o.scale, gloss: o.gloss, glow: o.glow }),
  cone: (r, h, pos, color, o = {}) => ({ geo: new THREE.ConeGeometry(r, h, o.seg || 14), pos, color, rot: o.rot, scale: o.scale, gloss: o.gloss, glow: o.glow }),
  oct: (r, pos, color, o = {}) => ({ geo: new THREE.OctahedronGeometry(r, o.detail || 0), pos, color, rot: o.rot, scale: o.scale, gloss: o.gloss, glow: o.glow })
};

export function starShapeGeo(rOut = 0.1, rIn = 0.045, pts = 5, depth = 0.03) {
  const s = new THREE.Shape();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts + Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: rOut * 0.12, bevelThickness: rOut * 0.12, bevelSegments: 3 });
  g.translate(0, 0, -depth / 2);
  return g;
}
export function heartShapeGeo(size = 0.1, depth = 0.04) {
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.75);
  s.bezierCurveTo(-size * 1.3, size * 0.1, -size * 0.7, size * 1.15, 0, size * 0.45);
  s.bezierCurveTo(size * 0.7, size * 1.15, size * 1.3, size * 0.1, 0, -size * 0.75);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: size * 0.14, bevelThickness: size * 0.14, bevelSegments: 3 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---------------------------------------------------------------------------
// FACE ATLAS — 4096² canvas, 256px tiles (256 slots), lazily painted & cached
// ---------------------------------------------------------------------------
const ATLAS = 4096, TILE = 256, PER_ROW = ATLAS / TILE;
let _atlas = null;
function getAtlas() {
  if (_atlas) return _atlas;
  const cv = document.createElement('canvas');
  cv.width = cv.height = ATLAS;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _atlas = { cv, ctx, tex, map: new Map(), next: 0 };
  return _atlas;
}

export function faceTile(key, draw) {
  const A = getAtlas();
  if (A.map.has(key)) return A.map.get(key);
  const i = A.next++;
  if (i >= PER_ROW * PER_ROW) {
    console.warn('critter-kit faceTile capacity exceeded:', key);
    return A.map.values().next().value;
  }
  const x = (i % PER_ROW) * TILE, y = Math.floor(i / PER_ROW) * TILE;
  const ctx = A.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.rect(0, 0, TILE, TILE); ctx.clip();
  ctx.clearRect(0, 0, TILE, TILE);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  draw(ctx, TILE);
  ctx.restore();
  A.tex.needsUpdate = true;
  const pad = 4 / ATLAS;
  const tile = { u0: x / ATLAS + pad, u1: (x + TILE) / ATLAS - pad, v0: 1 - (y + TILE) / ATLAS + pad, v1: 1 - y / ATLAS - pad };
  A.map.set(key, tile);
  return tile;
}

const INK = '#2a1328';

function mirrorIf(ctx, S, flip) { if (flip) { ctx.translate(S, 0); ctx.scale(-1, 1); } }

// Big glossy anime eye. style: 'round' | 'lash' | 'sharp' | 'bean' | 'sparkle'
export function eyeTile(iris, style = 'round', flip = false) {
  return faceTile(`eye_${style}_${iris}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorIf(ctx, S, flip);
    const cx = S / 2, cy = S * 0.53;
    if (style === 'bean') {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(cx, cy, S * 0.27, S * 0.38, 0, 0, TAU); ctx.fill();
      const g = ctx.createLinearGradient(0, cy - S * 0.3, 0, cy + S * 0.38);
      g.addColorStop(0, INK); g.addColorStop(1, tone(iris, { l: 0.85 }));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.05, S * 0.2, S * 0.28, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx - S * 0.07, cy - S * 0.15, S * 0.10, S * 0.12, -0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + S * 0.09, cy + S * 0.14, S * 0.04, 0, TAU); ctx.fill();
      return;
    }
    const sharp = style === 'sharp';
    const rx = sharp ? S * 0.37 : S * 0.34, ry = sharp ? S * 0.37 : S * 0.42;
    // Sclera rim + dark outline
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffafc';
    ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.01, rx * 0.9, ry * 0.9, 0, 0, TAU); ctx.fill();
    // Iris w/ vertical gradient
    const irx = rx * 0.78, iry = ry * 0.82, icy = cy + S * 0.035;
    const g = ctx.createLinearGradient(0, icy - iry, 0, icy + iry);
    g.addColorStop(0, tone(iris, { l: 0.45, s: 1.1 }));
    g.addColorStop(0.45, iris);
    g.addColorStop(1, tone(iris, { l: 1.45, s: 0.95 }));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, icy, irx, iry, 0, 0, TAU); ctx.fill();
    // Iris ring + pupil
    ctx.strokeStyle = tone(iris, { l: 0.38 }); ctx.lineWidth = S * 0.025;
    ctx.beginPath(); ctx.ellipse(cx, icy, irx, iry, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(cx, icy - S * 0.01, sharp ? irx * 0.26 : irx * 0.5, iry * (sharp ? 0.7 : 0.55), 0, 0, TAU); ctx.fill();
    // Lower bounce-light crescent
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, icy + iry * 0.55, irx * 0.62, iry * 0.26, 0, 0, Math.PI); ctx.fill();
    // Upper lid
    ctx.strokeStyle = INK; ctx.lineWidth = S * 0.07;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    if (style === 'lash') {
      ctx.lineWidth = S * 0.05;
      ctx.beginPath(); ctx.moveTo(cx + rx * 0.82, cy - ry * 0.55); ctx.quadraticCurveTo(cx + rx * 1.05, cy - ry * 0.8, cx + rx * 1.22, cy - ry * 0.78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + rx * 0.62, cy - ry * 0.82); ctx.quadraticCurveTo(cx + rx * 0.82, cy - ry * 1.04, cx + rx * 1.0, cy - ry * 1.06); ctx.stroke();
    }
    // Catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx - rx * 0.3, cy - ry * 0.32, rx * 0.3, ry * 0.24, -0.35, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + rx * 0.3, cy + ry * 0.3, rx * 0.12, 0, TAU); ctx.fill();
    if (style === 'sparkle') {
      ctx.save(); ctx.translate(cx + rx * 0.24, cy - ry * 0.42); ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? S * 0.025 : S * 0.075; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  });
}

export function closedEyeTile(flip = false, lash = false) {
  return faceTile(`eyeClosed_${lash ? 1 : 0}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorIf(ctx, S, flip);
    ctx.strokeStyle = INK; ctx.lineWidth = S * 0.085;
    ctx.beginPath(); ctx.moveTo(S * 0.18, S * 0.5); ctx.quadraticCurveTo(S * 0.5, S * 0.74, S * 0.82, S * 0.5); ctx.stroke();
    if (lash) {
      ctx.lineWidth = S * 0.05;
      ctx.beginPath(); ctx.moveTo(S * 0.78, S * 0.54); ctx.lineTo(S * 0.9, S * 0.66); ctx.stroke();
    }
  });
}

// Mouths: 'smile' | 'cat' | 'wide' | 'bunny' | 'o' | 'open' | 'beak' | 'grin'
export function mouthTile(kind = 'smile') {
  return faceTile(`mouth_${kind}`, (ctx, S) => {
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = S * 0.075;
    if (kind === 'cat' || kind === 'bunny') {
      ctx.beginPath();
      ctx.moveTo(S * 0.14, S * 0.42); ctx.quadraticCurveTo(S * 0.32, S * 0.72, S * 0.5, S * 0.44);
      ctx.quadraticCurveTo(S * 0.68, S * 0.72, S * 0.86, S * 0.42); ctx.stroke();
      if (kind === 'bunny') {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = S * 0.035;
        ctx.beginPath(); ctx.roundRect(S * 0.42, S * 0.5, S * 0.16, S * 0.2, S * 0.04); ctx.fill(); ctx.stroke();
      }
    } else if (kind === 'wide' || kind === 'grin') {
      ctx.beginPath(); ctx.moveTo(S * 0.06, S * 0.36); ctx.quadraticCurveTo(S * 0.5, S * 0.86, S * 0.94, S * 0.36);
      if (kind === 'grin') { ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7aa2'; ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.56, S * 0.18, S * 0.08, 0, 0, TAU); ctx.fill(); }
      else ctx.stroke();
    } else if (kind === 'o') {
      ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.5, S * 0.16, S * 0.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff7aa2'; ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.58, S * 0.1, S * 0.08, 0, 0, TAU); ctx.fill();
    } else if (kind === 'open') {
      ctx.beginPath(); ctx.moveTo(S * 0.2, S * 0.3); ctx.quadraticCurveTo(S * 0.5, S * 0.38, S * 0.8, S * 0.3);
      ctx.quadraticCurveTo(S * 0.78, S * 0.9, S * 0.5, S * 0.9); ctx.quadraticCurveTo(S * 0.22, S * 0.9, S * 0.2, S * 0.3); ctx.fill();
      ctx.fillStyle = '#ff6f9c'; ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.74, S * 0.2, S * 0.13, 0, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(S * 0.22, S * 0.42); ctx.quadraticCurveTo(S * 0.5, S * 0.76, S * 0.78, S * 0.42); ctx.stroke();
    }
  });
}

// Blush: 'soft' | 'lines' | 'whiskers' | 'dots' | 'freckles'
export function blushTile(kind = 'soft', col = '#ff6f9c', flip = false) {
  return faceTile(`blush_${kind}_${col}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorIf(ctx, S, flip);
    if (kind !== 'dots') {
      const g = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.05, S * 0.5, S * 0.5, S * 0.42);
      const s = '#' + new THREE.Color(col).getHexString();
      g.addColorStop(0, s + 'dd'); g.addColorStop(0.6, s + '88'); g.addColorStop(1, s + '00');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.5, S * 0.44, S * 0.32, 0, 0, TAU); ctx.fill();
    }
    if (kind === 'lines') {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = S * 0.04;
      for (let i = 0; i < 3; i++) { const x = S * (0.34 + i * 0.14); ctx.beginPath(); ctx.moveTo(x, S * 0.6); ctx.lineTo(x + S * 0.07, S * 0.4); ctx.stroke(); }
    }
    if (kind === 'whiskers') {
      ctx.strokeStyle = INK; ctx.lineWidth = S * 0.03;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(S * 0.42, S * (0.5 + i * 0.1)); ctx.quadraticCurveTo(S * 0.68, S * (0.48 + i * 0.13), S * 0.95, S * (0.5 + i * 0.2)); ctx.stroke(); }
    }
    if (kind === 'dots') {
      ctx.fillStyle = 'rgba(70,35,45,0.75)';
      for (const [x, y] of [[0.3, 0.38], [0.5, 0.32], [0.7, 0.38], [0.38, 0.6], [0.6, 0.6]]) { ctx.beginPath(); ctx.arc(S * x, S * y, S * 0.04, 0, TAU); ctx.fill(); }
    }
    if (kind === 'freckles') {
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      for (const [x, y, r] of [[0.32, 0.42, 0.045], [0.5, 0.36, 0.05], [0.66, 0.46, 0.04], [0.44, 0.6, 0.035]]) {
        ctx.save(); ctx.translate(S * x, S * y); ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? S * r * 0.4 : S * r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
  });
}

export function noseTile(col = '#4a2333') {
  return faceTile(`nose_${col}`, (ctx, S) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(S * 0.18, S * 0.34); ctx.quadraticCurveTo(S * 0.5, S * 0.18, S * 0.82, S * 0.34);
    ctx.quadraticCurveTo(S * 0.62, S * 0.84, S * 0.5, S * 0.84); ctx.quadraticCurveTo(S * 0.38, S * 0.84, S * 0.18, S * 0.34); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(S * 0.42, S * 0.36, S * 0.12, S * 0.06, -0.2, 0, TAU); ctx.fill();
  });
}

// Marks: 'heart' | 'star' | 'moon' | 'gem' | 'diamond'
export function markTile(kind, col, edge = '#ffffff') {
  return faceTile(`mark_${kind}_${col}_${edge}`, (ctx, S) => {
    ctx.fillStyle = col; ctx.strokeStyle = edge; ctx.lineWidth = S * 0.05;
    if (kind === 'tabby') {
      // Three tapered forehead stripes (center longest)
      for (const [x, len, w] of [[0.5, 0.62, 0.13], [0.26, 0.44, 0.1], [0.74, 0.44, 0.1]]) {
        ctx.beginPath();
        ctx.moveTo(S * (x - w / 2), S * 0.08);
        ctx.quadraticCurveTo(S * x, S * 0.02, S * (x + w / 2), S * 0.08);
        ctx.lineTo(S * x, S * (0.08 + len));
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    ctx.beginPath();
    if (kind === 'heart') {
      ctx.moveTo(S * 0.5, S * 0.82);
      ctx.bezierCurveTo(S * 0.06, S * 0.5, S * 0.22, S * 0.1, S * 0.5, S * 0.32);
      ctx.bezierCurveTo(S * 0.78, S * 0.1, S * 0.94, S * 0.5, S * 0.5, S * 0.82);
    } else if (kind === 'star') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? S * 0.18 : S * 0.4; ctx.lineTo(S * 0.5 + Math.cos(a) * r, S * 0.53 + Math.sin(a) * r); }
      ctx.closePath();
    } else if (kind === 'moon') {
      ctx.arc(S * 0.5, S * 0.5, S * 0.36, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(S * 0.66, S * 0.4, S * 0.3, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      return;
    } else {
      ctx.moveTo(S * 0.5, S * 0.1); ctx.lineTo(S * 0.82, S * 0.5); ctx.lineTo(S * 0.5, S * 0.9); ctx.lineTo(S * 0.18, S * 0.5); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
  });
}

// ---------------------------------------------------------------------------
// SEAMLESS MULTI-SCALE PLUSH / BRUSHED FUR TEXTURE & MATERIALS
// ---------------------------------------------------------------------------
let _furTex = null;
export function getPlushFurTex() {
  if (_furTex) return _furTex;
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#808080';
  cx.fillRect(0, 0, S, S);

  let seed = 918273;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const drawWrapped = (fn, margin = 96) => {
    const oxs = [0, -S, S], oys = [0, -S, S];
    for (const ox of oxs) {
      for (const oy of oys) fn(ox, oy, margin);
    }
  };

  // Layer 1: Macro plush fur tufts (survive mipmapping at gameplay camera distance)
  cx.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const x = rnd() * S, y = rnd() * S;
    const w = 15 + rnd() * 13, len = 46 + rnd() * 42;
    const tilt = (rnd() - 0.5) * 18;
    const bright = rnd() < 0.52;
    const v = bright ? Math.round(156 + rnd() * 44) : Math.round(62 + rnd() * 38);
    const alpha = 0.22 + rnd() * 0.16;
    drawWrapped((ox, oy) => {
      const gx = x + ox, gy = y + oy;
      if (gx < -96 || gx > S + 96 || gy < -96 || gy > S + 96) return;
      cx.strokeStyle = `rgba(${v},${v},${v},${alpha.toFixed(3)})`;
      cx.lineWidth = w;
      cx.beginPath();
      cx.moveTo(gx, gy);
      cx.quadraticCurveTo(gx + tilt * 0.6, gy + len * 0.5, gx + tilt, gy + len);
      cx.stroke();
    });
  }

  // Layer 2: Medium brushed coat locks (tapered directional hair bundles)
  for (let i = 0; i < 360; i++) {
    const x = rnd() * S, y = rnd() * S;
    const w = 5.0 + rnd() * 5.8, len = 24 + rnd() * 30;
    const tilt = (rnd() - 0.5) * 12;
    const wave = (rnd() - 0.5) * 7;
    const v = rnd() < 0.54 ? Math.round(168 + rnd() * 56) : Math.round(48 + rnd() * 44);
    const alpha = 0.26 + rnd() * 0.18;
    drawWrapped((ox, oy) => {
      const gx = x + ox, gy = y + oy;
      if (gx < -64 || gx > S + 64 || gy < -64 || gy > S + 64) return;
      cx.strokeStyle = `rgba(${v},${v},${v},${alpha.toFixed(3)})`;
      cx.lineWidth = w;
      cx.beginPath();
      cx.moveTo(gx, gy);
      cx.quadraticCurveTo(gx + tilt * 0.4 + wave, gy + len * 0.52, gx + tilt, gy + len);
      cx.stroke();
    });
  }

  // Layer 3: Crisp guard hairs & plush velvet micro-fibers (visible in Closet & close-ups)
  for (let i = 0; i < 950; i++) {
    const x = rnd() * S, y = rnd() * S;
    const w = 1.8 + rnd() * 2.4, len = 12 + rnd() * 18;
    const tilt = (rnd() - 0.5) * 6.5;
    const v = rnd() < 0.55 ? Math.round(186 + rnd() * 62) : Math.round(36 + rnd() * 46);
    const alpha = 0.28 + rnd() * 0.22;
    drawWrapped((ox, oy) => {
      const gx = x + ox, gy = y + oy;
      if (gx < -32 || gx > S + 32 || gy < -32 || gy > S + 32) return;
      cx.strokeStyle = `rgba(${v},${v},${v},${alpha.toFixed(3)})`;
      cx.lineWidth = w;
      cx.beginPath();
      cx.moveTo(gx, gy);
      cx.lineTo(gx + tilt, gy + len);
      cx.stroke();
    });
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  _furTex = tex;
  return tex;
}

export function addFxShader(mat) {
  const furTex = getPlushFurTex();
  mat.customProgramCacheKey = () => 'critter_fx_fur_v2';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFurTex = { value: furTex };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aFx;\nvarying vec3 vFx;\nvarying vec3 vFurPos;\nvarying vec3 vFurNrm;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFx = aFx;\nvFurPos = position;\nvFurNrm = normalize(normal);'
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uFurTex;
         varying vec3 vFx;
         varying vec3 vFurPos;
         varying vec3 vFurNrm;
         float sampleTriplanarFur(vec3 p, vec3 n) {
           vec3 w = pow(abs(normalize(n)), vec3(4.0));
           w /= max(w.x + w.y + w.z, 1e-4);
           float s1 = 2.15;
           float cX = texture2D(uFurTex, vec2(p.z, p.y * 0.92 + p.z * 0.22) * s1).r;
           float cY = texture2D(uFurTex, vec2(p.x, p.z * 0.92) * s1).r;
           float cZ = texture2D(uFurTex, vec2(p.x, p.y * 0.92) * s1).r;
           float macro = cX * w.x + cY * w.y + cZ * w.z;
           float s2 = 4.75;
           float fX = texture2D(uFurTex, vec2(p.z + 0.37, p.y * 0.95 + 0.19) * s2).r;
           float fY = texture2D(uFurTex, vec2(p.x + 0.37, p.z * 0.95 + 0.19) * s2).r;
           float fZ = texture2D(uFurTex, vec2(p.x + 0.37, p.y * 0.95 + 0.19) * s2).r;
           float micro = fX * w.x + fY * w.y + fZ * w.z;
           return mix(macro, micro, 0.42);
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float furAmt = clamp(vFx.z, 0.0, 1.45);
         float furSample = furAmt > 0.01 ? sampleTriplanarFur(vFurPos, vFurNrm) : 0.5;
         float furShade = 1.0 + (furSample - 0.5) * 0.34 * furAmt;
         diffuseColor.rgb *= furShade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         float plushRough = clamp(0.91 + (0.5 - furSample) * 0.10 * furAmt, 0.78, 0.99);
         roughnessFactor = mix(plushRough, 0.34, clamp(vFx.x, 0.0, 1.0));`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.22, clamp(vFx.x, 0.0, 1.0));'
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         if (furAmt > 0.05) {
           vec3 dPosDx = dFdx(vViewPosition);
           vec3 dPosDy = dFdy(vViewPosition);
           vec3 r1 = cross(dPosDy, normal);
           vec3 r2 = cross(normal, dPosDx);
           float det = dot(dPosDx, r1);
           if (abs(det) > 1e-8) {
             float hScale = 0.0115 * furAmt;
             float dHx = dFdx(furSample) * hScale;
             float dHy = dFdy(furSample) * hScale;
             vec3 vGrad = (det < 0.0 ? -1.0 : 1.0) * (dHx * r1 + dHy * r2);
             normal = normalize(abs(det) * normal - vGrad);
           }
         }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vFx.y * 0.34);'
      );
  };
  return mat;
}

function makeOutlineMat(hex, thick) {
  const m = new THREE.MeshBasicMaterial({ color: hex, side: THREE.BackSide });
  m.customProgramCacheKey = () => `critter_outline_${thick}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOT = { value: thick };
    sh.vertexShader = 'uniform float uOT;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normalize(normal) * uOT;'
    );
  };
  return m;
}

let _mats = null;
export function critterMats() {
  if (_mats) return _mats;
  const A = getAtlas();
  const body = applyCelRimShader(addFxShader(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.16
  })), { rimHex: '#fff3e8', rimStrength: 0.09, celCrisp: 0.34 });
  const face = new THREE.MeshStandardMaterial({
    map: A.tex, transparent: true, depthWrite: false, roughness: 0.3, metalness: 0,
    emissive: '#ffffff', emissiveMap: A.tex, emissiveIntensity: 0.16,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
  });
  const outline = makeOutlineMat('#3a1f35', 0.012);
  const outlineThin = makeOutlineMat('#3a1f35', 0.008);
  _mats = { body, face, outline, outlineThin };
  return _mats;
}

// Attaches an inverted-hull ink outline as a child of mesh; returns the outline mesh
export function addOutline(mesh, thin = false) {
  const { outline, outlineThin } = critterMats();
  const o = new THREE.Mesh(mesh.geometry, thin ? outlineThin : outline);
  o.castShadow = false;
  o.receiveShadow = false;
  o.userData.isOutline = true;
  mesh.add(o);
  return o;
}

export const KIT_D2R = D2R;

// ---------------------------------------------------------------------------
// PLACEMENT HELPERS
// ---------------------------------------------------------------------------
export const v3 = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
export const offset = (p, x, y, z) => p.clone().add(new THREE.Vector3(x, y, z));
// Point on a blob surface in direction d, optionally pulled inward (0..1) so parts embed cleanly
export function onSurf(bl, d, inset = 0) {
  const p = bl.surf(d.isVector3 ? d : new THREE.Vector3(...d).normalize());
  return inset ? p.lerp(bl.c, inset) : p;
}
// Euler that rotates +Z onto n, then spins around n
export function eulerFacing(n, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(n).normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}
export function fibDirs(n, seed = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963 + seed;
    out.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return out;
}
export function nearAny(d, dirs, deg) {
  const lim = deg * D2R;
  for (const c of dirs) if (d.angleTo(c) < lim) return true;
  return false;
}
// Rotated elliptical patch (rotDeg tilts the ellipse in yaw/pitch space)
export function patchRot(d, yaw0, pitch0, wy, wp, rotDeg) {
  const [y, p] = yawPitch(d);
  const dy = ((y - yaw0 + 540) % 360) - 180, dp = p - pitch0;
  const a = rotDeg * D2R, ca = Math.cos(a), sa = Math.sin(a);
  return Math.hypot((dy * ca + dp * sa) / wy, (-dy * sa + dp * ca) / wp);
}

// Flattened pointed ear (cat / fox / wolf / unicorn)
export function pointyEar(head, s, o) {
  const base = onSurf(head, dir(s * o.yaw, o.pitch), o.inset ?? 0.14);
  const tip = offset(base, s * o.out, o.len, o.back ?? -0.03);
  const mid = base.clone().lerp(tip, 0.5).add(new THREE.Vector3(s * (o.bow ?? 0.015), 0, o.midZ ?? 0));
  const inner = o.inner, tipFrom = o.tipFrom ?? 2, innerTo = o.innerTo ?? 0.8;
  return {
    geo: tubeGeo({
      pts: [base, mid, tip],
      r: t => o.r * Math.pow(1 - t, o.pow ?? 0.8) + 0.01 * (1 - t),
      sx: o.thin ?? 0.42, sy: 1, up: [0, 0, 1], segs: 12, radial: 16, capStart: false, capEnd: false,
      paint: (t, nd, ang) => {
        // Inner ear: front face only, leaving a visible outer rim along the edges & tip
        const ca = Math.cos(ang), sa = Math.abs(Math.sin(ang));
        const w = inner ? smooth(0.35, 0.6, ca) * smooth(0.9, 0.72, sa) * smooth(0.04, 0.12, t) * smooth(innerTo, innerTo - 0.1, t) : 0;
        return layers(t > tipFrom ? o.tip : o.col, [inner || o.col, w]);
      }
    })
  };
}

// Assembles mirrored eyes (open + closed), mouth, nose, blush, sing mouth & extra marks
//   face = { eyes:{d:[yaw,pitch], size, style, iris, roll}, mouth, nose, blush, sing, extra:[{on,d,size,tile,roll}] }
export function buildFaceGeos(head, face) {
  const open = [], closed = [], marks = [], sing = [];
  const e = face.eyes;
  for (const s of [-1, 1]) {
    const flip = s < 0;
    const d = dir(s * e.d[0], e.d[1]);
    const on = e.on || head;
    open.push(decalGeo(on, { d, size: e.size, roll: s * (e.roll || 0), tile: eyeTile(e.iris, e.style || 'round', flip), lift: 0.005 }));
    closed.push(decalGeo(on, { d, size: [e.size[0], e.size[1] * 0.7], roll: s * (e.roll || 0), tile: closedEyeTile(flip, e.style === 'lash'), lift: 0.005 }));
    if (face.blush) {
      const b = face.blush;
      marks.push(decalGeo(b.on || head, { d: dir(s * b.d[0], b.d[1]), size: b.size, tile: blushTile(b.kind || 'soft', b.col || '#ff6f9c', flip), lift: 0.0042 }));
    }
  }
  if (face.mouth) {
    const m = face.mouth;
    marks.push(decalGeo(m.on || head, { d: dir(m.d[0], m.d[1]), size: m.size, tile: mouthTile(m.kind || 'smile'), lift: 0.0046 }));
  }
  if (face.nose) {
    const n = face.nose;
    marks.push(decalGeo(n.on || head, { d: dir(n.d[0], n.d[1]), size: n.size, tile: noseTile(n.col || '#4a2333'), lift: 0.0048 }));
  }
  for (const x of face.extra || []) {
    marks.push(decalGeo(x.on || head, { d: x.d.isVector3 ? x.d : dir(x.d[0], x.d[1]), size: x.size, roll: x.roll || 0, tile: x.tile, lift: x.lift || 0.005 }));
  }
  const sg = face.sing || { d: face.mouth ? face.mouth.d : [0, -22], size: [8, 7] };
  sing.push(decalGeo(sg.on || head, { d: dir(sg.d[0], sg.d[1]), size: sg.size, tile: mouthTile('open'), lift: 0.0075 }));
  return {
    eyesOpenGeo: mergeDecals(open),
    eyesClosedGeo: mergeDecals(closed),
    faceGeo: mergeDecals(marks),
    singMouthGeo: mergeDecals(sing)
  };
}

// Ribbon bow (two puffy loops + knot + tails), built facing +Z
export function bowGeo(col, s = 1) {
  const parts = [];
  for (const k of [-1, 1]) {
    const lobe = makeBlob({ c: [k * 0.09 * s, 0, 0], r: [0.095 * s, 0.068 * s, 0.038 * s], rot: [0, 0, k * 0.22], bumps: [{ d: [k, 0, 0], a: 0.28, w: 34 }] });
    parts.push({ geo: blobGeo(lobe, (d) => (d.z > 0.55 ? tone(col, { l: 1.1 }) : (Math.abs(d.x) < 0.25 ? tone(col, { l: 0.86 }) : col)), [22, 16]) });
    parts.push({ geo: tubeGeo({ pts: [[k * 0.02 * s, -0.02 * s, 0], [k * 0.05 * s, -0.09 * s, 0.005], [k * 0.075 * s, -0.16 * s, -0.01]], r: () => 0.024 * s, sx: 0.38, up: [0, 0, 1], segs: 6, radial: 10, col: tone(col, { l: 0.92 }) }) });
  }
  parts.push({ geo: blobGeo(makeBlob({ c: [0, 0, 0.012 * s], r: [0.038 * s, 0.045 * s, 0.036 * s] }), () => tone(col, { l: 0.82 }), [14, 10]) });
  return mergeParts(parts);
}

// Axolotl external gills: 3 arched stalks per side, each with a fan of feathery filaments
export function featheryGills(head, baseCol, gillCol, k = 1, o = {}) {
  const parts = [];
  const tipCol = mixHex(gillCol, '#ffffff', 0.3);
  const defs = o.defs || [[30, [0.8, 0.58, -0.22], 0.3], [8, [0.97, 0.12, -0.22], 0.29], [-14, [0.86, -0.34, -0.22], 0.24]];
  const yaw = o.yaw ?? 82;
  const Z = new THREE.Vector3(0, 0, 1);
  for (const s of [-1, 1]) {
    for (const [pitch, dv, len] of defs) {
      const b = onSurf(head, dir(s * yaw, pitch), 0.12);
      const sd = new THREE.Vector3(s * dv[0], dv[1], dv[2]).normalize();
      const L = len * k;
      const mid = b.clone().addScaledVector(sd, L * 0.5).add(new THREE.Vector3(0, 0.025 * k, 0));
      const tip = b.clone().addScaledVector(sd, L).add(new THREE.Vector3(0, 0.02 * k, 0));
      parts.push({ geo: tubeGeo({ pts: [b, mid, tip], r: t => (0.036 - 0.018 * t) * k, segs: 12, radial: 10, capStart: false, paint: t => mixC(baseCol, gillCol, smooth(0.0, 0.35, t)) }) });
      const perp = new THREE.Vector3().crossVectors(sd, Z).normalize();
      const curve = new THREE.CatmullRomCurve3([b, mid, tip]);
      const nF = o.fil || 7;
      for (let f = 0; f < nF; f++) {
        const t = 0.3 + 0.68 * (f / (nF - 1));
        const base = curve.getPoint(t);
        for (const side of [-1, 1]) {
          const fd = perp.clone().multiplyScalar(side).addScaledVector(sd, 0.9).normalize();
          const fl = (0.07 + 0.035 * Math.sin(Math.PI * t)) * k;
          const e = base.clone().addScaledVector(fd, fl);
          parts.push({ geo: tubeGeo({ pts: [base, base.clone().lerp(e, 0.5).addScaledVector(sd, 0.01 * k), e], r: tt => 0.018 * k * (1 - tt * 0.65), segs: 5, radial: 7, capStart: false, paint: tt => mixC(gillCol, tipCol, tt) }) });
        }
      }
    }
  }
  return parts;
}
