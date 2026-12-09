// ============================================================================
// 3D TERRAIN, BIOME PROPS, WRAPPING GRASS CARPET, WORLD OBJECTS & PARTICLES
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TAU, clamp, dist2, rand, seeded, WATER_Y, SQUISHIES,
  WORLD_W, WORLD_D, BIOME_MAP, BIOME_DEFS, ARCADE_SPOTS, GOLDEN_CHEST_SPOTS, WORLD_LAYOUT, isNearTravelRing
} from './config.js';
import { App, terrainY, surfaceY, biomeAt } from './state.js';
import { samplePathMask, sampleGrassMask, getContinentTextures } from './continent.js';
import { createNpcs3D } from './npcs3d.js';
import { createSquishies3D } from './squishies3d.js';
import { createBoss3D } from './boss3d.js';
import { applyCelRimShader } from './capybara3d-v2.js';
import { mountInstancedWorldProp, mountHeroLandmark, mountPaintedHydrangeaBushes, attachGlbToHost, loadWorldAsset, updateWorldGlbTime } from './world-glb.js';

const texLoader = new THREE.TextureLoader();

function loadPBRTex(file, isColor) {
  const tex = texLoader.load(`./assets/capy/textures/${file}`);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function makeNoiseTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#ffffff';
  cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    cx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    cx.beginPath();
    cx.arc(rand(0, 256), rand(0, 256), rand(1, 4), 0, TAU);
    cx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(36, 36);
  return t;
}

// High-Res 512x512 Alpha-Cutout Multi-Blossom Sakura Cluster Texture
export function makeLeafClusterTex() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const cx = cv.getContext('2d');
  const r = seeded(7711);

  const drawBlossom = (bx, by, rad, rot, tint) => {
    cx.save();
    cx.translate(bx, by);
    cx.rotate(rot);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      cx.save();
      cx.rotate(a);
      cx.fillStyle = tint;
      cx.beginPath();
      cx.moveTo(0, 0);
      cx.bezierCurveTo(-rad * 0.48, -rad * 0.45, -rad * 0.42, -rad * 1.05, 0, -rad * 0.96);
      cx.bezierCurveTo(rad * 0.42, -rad * 1.05, rad * 0.48, -rad * 0.45, 0, 0);
      cx.fill();
      cx.restore();
    }
    cx.fillStyle = '#fff3b0';
    cx.beginPath();
    cx.arc(0, 0, rad * 0.22, 0, TAU);
    cx.fill();
    cx.restore();
  };

  // Organic multi-lobe silhouette cluster (avoids hard square/circular edges)
  const lobes = [];
  for (let l = 0; l < 7; l++) {
    const la = (l / 7) * TAU + r() * 0.4;
    const ld = l === 0 ? 0 : 75 + r() * 55;
    lobes.push([256 + Math.cos(la) * ld, 256 + Math.sin(la) * ld, 95 + r() * 35]);
  }
  const tints = ['#ffffff', '#fff2f6', '#ffe3ec', '#ffd3e2', '#f8d8ea'];
  for (let i = 0; i < 190; i++) {
    const lobe = lobes[i % lobes.length];
    const a = r() * TAU;
    const d = Math.pow(r(), 0.65) * lobe[2];
    const bx = lobe[0] + Math.cos(a) * d;
    const by = lobe[1] + Math.sin(a) * d;
    if (bx < 28 || bx > 484 || by < 28 || by > 484) continue;
    drawBlossom(bx, by, 14 + r() * 14, r() * TAU, tints[Math.floor(r() * tints.length)]);
  }

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 256x256 Serrated Feather-Frond Leaflet Alpha Texture
function makePalmFrondTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const cx = cv.getContext('2d');

  // Central rachis spine
  cx.fillStyle = '#8ad17a';
  cx.fillRect(123, 8, 10, 240);

  // 26 pairs of slender pointed serrated leaflets
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const y = 16 + t * 224;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const len = 24 + env * 94;
    const droop = 10 + t * 14;
    for (const s of [-1, 1]) {
      cx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e6f7df';
      cx.beginPath();
      cx.moveTo(128, y - 3);
      cx.quadraticCurveTo(128 + s * len * 0.55, y - 8, 128 + s * len, y + droop);
      cx.quadraticCurveTo(128 + s * len * 0.45, y + 5, 128, y + 4);
      cx.closePath();
      cx.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bindSafeImageUniform(uniformObj, url) {
  const cv = document.createElement('canvas');
  cv.width = 2; cv.height = 2;
  const cx = cv.getContext('2d');
  cx.clearRect(0, 0, 2, 2);
  const ph = new THREE.CanvasTexture(cv);
  ph.colorSpace = THREE.SRGBColorSpace;
  uniformObj.value = ph;
  const img = new Image();
  img.onload = () => {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    uniformObj.value = t;
    ph.dispose();
  };
  img.src = url;
}

function makePetalParticleTex() {
  const u = { value: null };
  bindSafeImageUniform(u, './assets/capy/textures/vfx_petal.png');
  return u;
}

function makeButterflyWingTex() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const cx = cv.getContext('2d');
  // Draw right-wing silhouette spanning left edge (hinge u=0) to right (tip u=1)
  cx.fillStyle = '#ffffff';
  cx.beginPath();
  cx.moveTo(4, 58);
  cx.bezierCurveTo(32, 6, 118, 6, 122, 42);
  cx.bezierCurveTo(124, 62, 74, 70, 36, 70);
  cx.bezierCurveTo(88, 76, 108, 110, 62, 120);
  cx.bezierCurveTo(28, 124, 8, 98, 4, 74);
  cx.closePath();
  cx.fill();

  // Subtle dark border & cream wing dots
  cx.strokeStyle = 'rgba(40,20,55,0.42)';
  cx.lineWidth = 4;
  cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [dx, dy, dr] of [[78, 36, 9], [96, 48, 6], [62, 98, 7]]) {
    cx.beginPath();
    cx.arc(dx, dy, dr, 0, TAU);
    cx.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFireflyTex() {
  const u = { value: null };
  bindSafeImageUniform(u, './assets/capy/textures/vfx_firefly.png');
  return u;
}

function checkHalfFloatLinear(appRef) {
  const r = appRef?.renderer || appRef?.engine?.renderer;
  if (!r || typeof r.getContext !== 'function') return true;
  const gl = r.getContext();
  if (!gl) return true;
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) return true;
  return !!(gl.getExtension('OES_texture_half_float') && gl.getExtension('OES_texture_half_float_linear'));
}

const BIOME_CODE_BY_ID = Object.fromEntries(BIOME_DEFS.map((b, idx) => [b.id, b.code ?? idx]));

// Heightmap DataTexture (1024x1024 HalfFloat over 2400x2200) for GPU Grass Grounding, Terrain & Water
// Encodes [height, biomeCode / 10, grassMask, pathMask]
export function makeHeightmapTex(appRef = App) {
  const existing = getContinentTextures()?.heightTex;
  if (existing) return existing;
  const sz = 1024;
  const useHalfFloat = checkHalfFloatLinear(appRef) && typeof THREE.DataUtils?.toHalfFloat === 'function';
  const data = useHalfFloat ? new Uint16Array(sz * sz * 4) : new Float32Array(sz * sz * 4);
  const toHF = THREE.DataUtils?.toHalfFloat;

  for (let iz = 0; iz < sz; iz++) {
    const wz = ((iz + 0.5) / sz - 0.5) * WORLD_D;
    for (let ix = 0; ix < sz; ix++) {
      const wx = ((ix + 0.5) / sz - 0.5) * WORLD_W;
      const idx = (iz * sz + ix) * 4;
      const h = appRef.terrainY(wx, wz);
      const b = appRef.biomeAt(wx, wz);
      const bCode = BIOME_CODE_BY_ID[b] ?? 0;
      const pathM = samplePathMask(wx, wz);
      const grassM = sampleGrassMask(wx, wz);

      if (useHalfFloat) {
        data[idx] = toHF(h);
        data[idx + 1] = toHF(bCode / 10);
        data[idx + 2] = toHF(grassM);
        data[idx + 3] = toHF(pathM);
      } else {
        data[idx] = h;
        data[idx + 1] = bCode / 10;
        data[idx + 2] = grassM;
        data[idx + 3] = pathM;
      }
    }
  }
  const tex = new THREE.DataTexture(
    data,
    sz,
    sz,
    THREE.RGBAFormat,
    useHalfFloat ? THREE.HalfFloatType : THREE.FloatType
  );
  tex.minFilter = useHalfFloat ? THREE.LinearFilter : THREE.NearestFilter;
  tex.magFilter = useHalfFloat ? THREE.LinearFilter : THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// PROCEDURAL GEOMETRY HELPERS (BufferGeometryUtils.mergeGeometries)
// ============================================================================
const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpCol = new THREE.Color();

function mergeParts(parts) {
  const prepared = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.pos || part.rot || part.scale) {
      _tmpPos.set(...(part.pos || [0, 0, 0]));
      _tmpEuler.set(...(part.rot || [0, 0, 0]));
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(...(part.scale || [1, 1, 1]));
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      g.applyMatrix4(_tmpMat);
    }
    const count = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));

    if (part.color !== undefined) {
      _tmpCol.set(part.color);
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = _tmpCol.r;
        cols[i * 3 + 1] = _tmpCol.g;
        cols[i * 3 + 2] = _tmpCol.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    } else if (!g.attributes.color) {
      const cols = new Float32Array(count * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }

    if (part.scalars) {
      for (const [attrName, val] of Object.entries(part.scalars)) {
        g.setAttribute(attrName, new THREE.BufferAttribute(new Float32Array(count).fill(val), 1));
      }
    }
    prepared.push(g);
  }
  const merged = BufferGeometryUtils.mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  return merged;
}

function makeCurvedTube(pts, rStart, rEnd, radialSegs = 8, tubularSegs = 10, flareRoot = false, ringFreq = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const pos = [];
  const uv = [];
  const idx = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let r = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
    if (flareRoot && t < 0.22) {
      const ft = 1.0 - t / 0.22;
      r *= 1.0 + 0.52 * ft * ft;
    }
    if (ringFreq > 0) {
      r *= 1.0 + 0.08 * Math.sin(t * ringFreq * Math.PI);
    }
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const rootFlute = (flareRoot && t < 0.22) ? (1.0 + 0.16 * (1.0 - t / 0.22) * Math.cos(theta * 5)) : 1.0;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      n.set(
        cosT * N.x + sinT * B.x,
        cosT * N.y + sinT * B.y,
        cosT * N.z + sinT * B.z
      );
      const rr = r * rootFlute;
      pos.push(p.x + rr * n.x, p.y + rr * n.y, p.z + rr * n.z);
      uv.push((j / radialSegs) * 2.0, t * 3.0);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeSakuraTrunkGeo() {
  const parts = [];
  const mainTrunk = makeCurvedTube([[0, -0.25, 0], [0.08, 0.9, 0.04], [0.22, 2.0, -0.05], [0.16, 2.85, 0.06]], 0.56, 0.26, 9, 10, true, 0);
  parts.push({ geo: mainTrunk });
  const branchConfigs = [
    [[0.15, 2.25, 0.0], [0.65, 2.95, 0.35], [1.28, 3.65, 0.62]],
    [[0.14, 2.40, 0.02], [-0.55, 3.15, 0.45], [-1.15, 3.85, 0.72]],
    [[0.16, 2.35, -0.02], [-0.15, 3.05, -0.68], [-0.35, 3.78, -1.25]]
  ];
  for (const pts of branchConfigs) {
    parts.push({ geo: makeCurvedTube(pts, 0.23, 0.09, 7, 6, false, 0) });
  }
  const merged = mergeParts(parts);
  parts.forEach(p => p.geo.dispose());
  return merged;
}

function makeSakuraCardGeo() {
  const makeCuppedPlane = (rotY, rotX) => {
    const g = new THREE.PlaneGeometry(2.55, 2.55, 3, 3);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const r2 = (x * x + y * y) / 3.2;
      pos.setZ(i, (1.0 - Math.min(1.2, r2)) * 0.34);
    }
    g.rotateX(rotX);
    g.rotateY(rotY);
    g.computeVertexNormals();
    return g;
  };
  const a = makeCuppedPlane(0, 0.22);
  const b = makeCuppedPlane(Math.PI * 0.5, -0.18);
  const merged = mergeParts([{ geo: a }, { geo: b }]);
  a.dispose();
  b.dispose();
  return merged;
}

function makePalmFrondGeo() {
  const g = new THREE.PlaneGeometry(1.48, 3.65, 4, 10);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 1.825);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = clamp(z / 3.65, 0, 1);
    const arch = Math.sin(t * 2.05) * 0.62 - t * t * 1.18;
    const vFold = -Math.abs(x) * (0.24 - t * 0.08);
    pos.setY(i, arch + vFold);
    // Taper tip slightly
    pos.setX(i, x * (1.0 - Math.pow(t, 3.0) * 0.35));
  }
  g.computeVertexNormals();
  // Bend normals gently outward & upward for plush tropical shading
  const norm = g.attributes.normal;
  for (let i = 0; i < norm.count; i++) {
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
    const px = pos.getX(i);
    const v = new THREE.Vector3(nx * 0.5 + px * 0.25, ny * 0.55 + 0.58, nz * 0.5 + 0.15).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

function makeCrystalClusterGeo() {
  const specs = [
    { r: 0.52, h: 4.1, tiltX: 0.06, tiltZ: -0.05, ox: 0.0, oz: 0.0, yaw: 0.2 },
    { r: 0.38, h: 2.9, tiltX: 0.34, tiltZ: 0.24, ox: 0.36, oz: 0.24, yaw: 1.1 },
    { r: 0.35, h: 2.6, tiltX: -0.32, tiltZ: 0.30, ox: -0.32, oz: 0.26, yaw: 2.3 },
    { r: 0.32, h: 2.3, tiltX: 0.26, tiltZ: -0.38, ox: 0.28, oz: -0.34, yaw: 3.4 },
    { r: 0.28, h: 1.9, tiltX: -0.28, tiltZ: -0.30, ox: -0.30, oz: -0.26, yaw: 4.5 },
    { r: 0.22, h: 1.45, tiltX: 0.48, tiltZ: -0.10, ox: 0.44, oz: -0.06, yaw: 5.2 }
  ];
  const parts = [];
  for (const sp of specs) {
    const shaftH = sp.h * 0.72;
    const tipH = sp.h * 0.34;
    const body = new THREE.CylinderGeometry(sp.r * 0.88, sp.r * 1.06, shaftH, 6);
    body.translate(0, shaftH * 0.5, 0);
    const tip = new THREE.ConeGeometry(sp.r * 0.88, tipH, 6);
    tip.translate(0, shaftH + tipH * 0.5, 0);
    const spire = mergeParts([{ geo: body }, { geo: tip }]);
    body.dispose();
    tip.dispose();
    parts.push({ geo: spire, pos: [sp.ox, -0.15, sp.oz], rot: [sp.tiltX, sp.yaw, sp.tiltZ] });
  }
  const cluster = mergeParts(parts);
  parts.forEach(p => p.geo.dispose());
  return cluster;
}

function makeMushroomGeo() {
  const parts = [];
  // Curved bulbous stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.15, 0),
    new THREE.Vector3(0.08, 0.75, 0.04),
    new THREE.Vector3(-0.04, 1.75, -0.02),
    new THREE.Vector3(0, 2.55, 0)
  ]);
  const frames = stemCurve.computeFrenetFrames(10, false);
  const segR = 10, segT = 10;
  const sPos = [], sUv = [], sIdx = [];
  const cp = new THREE.Vector3();
  for (let i = 0; i <= segT; i++) {
    const t = i / segT;
    stemCurve.getPointAt(t, cp);
    const bulb = Math.exp(-Math.pow((t - 0.16) / 0.18, 2)) * 0.22;
    const r = 0.44 - t * 0.14 + bulb;
    for (let j = 0; j <= segR; j++) {
      const a = (j / segR) * TAU;
      const N = frames.normals[i], B = frames.binormals[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      sPos.push(cp.x + r * (ca * N.x + sa * B.x), cp.y + r * (ca * N.y + sa * B.y), cp.z + r * (ca * N.z + sa * B.z));
      sUv.push(j / segR, t);
    }
  }
  for (let i = 0; i < segT; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * (segR + 1) + j, b = (i + 1) * (segR + 1) + j, c = b + 1, d = a + 1;
      sIdx.push(a, b, d, b, c, d);
    }
  }
  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  stemGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  stemGeo.setIndex(sIdx);
  stemGeo.computeVertexNormals();
  parts.push({ geo: stemGeo, color: '#f6ebff', scalars: { aGillMask: 0 } });

  // Frilly skirt ring
  const skirtGeo = new THREE.ConeGeometry(0.62, 0.34, 14, 1, true);
  skirtGeo.translate(0, 1.75, 0);
  parts.push({ geo: skirtGeo, color: '#ecd6ff', scalars: { aGillMask: 0 } });

  // Wavy pastel toadstool cap top
  const capGeo = new THREE.SphereGeometry(2.05, 24, 10, 0, TAU, 0, Math.PI * 0.52);
  const cPos = capGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i), y = cPos.getY(i), z = cPos.getZ(i);
    const rad = Math.hypot(x, z) / 2.05;
    const ang = Math.atan2(z, x);
    const wave = Math.sin(ang * 7) * 0.14 * rad * rad;
    cPos.setY(i, y * 0.62 + wave);
  }
  capGeo.computeVertexNormals();
  parts.push({ geo: capGeo, pos: [0, 2.42, 0], color: '#cf8cff', scalars: { aGillMask: 0 } });

  // Recessed glowing radial underside gills
  const gillGeo = new THREE.ConeGeometry(1.94, 0.42, 36, 2, false);
  const gPos = gillGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i), y = gPos.getY(i), z = gPos.getZ(i);
    const ang = Math.atan2(z, x);
    const rad = Math.hypot(x, z);
    const rib = Math.sin(ang * 24) * 0.045 * clamp(rad / 1.9, 0.1, 1.0);
    gPos.setY(i, y + rib);
  }
  gillGeo.computeVertexNormals();
  parts.push({ geo: gillGeo, pos: [0, 2.36, 0], color: '#a8f9ff', scalars: { aGillMask: 1 } });

  const merged = mergeParts(parts);
  parts.forEach(p => p.geo.dispose());
  return merged;
}

function makeDisplacedBoulderGeo(seedVal) {
  const geo = new THREE.IcosahedronGeometry(1.15, 3);
  const pos = geo.attributes.position;
  const fbm = (x, y, z) => {
    const s1 = Math.sin(x * 1.9 + seedVal) * Math.cos(y * 2.1 - z * 1.7);
    const s2 = Math.sin(z * 3.7 - x * 2.9 + seedVal * 1.7) * Math.cos(y * 3.3 + seedVal);
    const s3 = Math.sin((x + y + z) * 5.8 + seedVal * 0.6);
    return s1 * 0.16 + s2 * 0.08 + s3 * 0.035;
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;
    const r = 1.0 + fbm(nx, ny, nz);
    let vy = ny * r * 0.85;
    if (vy < -0.28) vy = -0.28 + (vy + 0.28) * 0.2;
    pos.setXYZ(i, nx * r, vy, nz * r);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeCloverGeo() {
  const parts = [];
  for (let l = 0; l < 3; l++) {
    const leaf = new THREE.CircleGeometry(0.24, 7);
    leaf.rotateX(-Math.PI / 2);
    const lp = leaf.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const lx = lp.getX(i), lz = lp.getZ(i);
      const heartPinch = lz < -0.1 ? 0.58 : 1.0;
      const cup = Math.hypot(lx, lz) * 0.18;
      lp.setXYZ(i, lx * heartPinch, cup + 0.03, lz * 0.92 - 0.18);
    }
    leaf.rotateX(0.18);
    leaf.rotateY((l / 3) * TAU);
    leaf.computeVertexNormals();
    parts.push({ geo: leaf });
  }
  const merged = mergeParts(parts);
  parts.forEach(p => p.geo.dispose());
  return merged;
}

function makeWildflowerGeo() {
  const parts = [];
  const stem = makeCurvedTube([[0, 0, 0], [0.03, 0.24, 0.02], [-0.01, 0.48, 0.01]], 0.028, 0.018, 5, 4, false, 0);
  parts.push({ geo: stem, color: '#45b864', scalars: { aPetalMask: 0 } });

  for (const s of [-1, 1]) {
    const leaf = new THREE.PlaneGeometry(0.12, 0.22, 1, 2);
    leaf.rotateX(-Math.PI / 2);
    leaf.translate(0, 0, 0.11);
    const lp = leaf.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const z = lp.getZ(i);
      lp.setX(i, lp.getX(i) * Math.sin(clamp(z / 0.22, 0.1, 0.9) * Math.PI));
      lp.setY(i, z * 0.35);
    }
    leaf.computeVertexNormals();
    parts.push({ geo: leaf, pos: [0, 0.12, 0], rot: [0.1, s * 1.25, 0], color: '#55cc74', scalars: { aPetalMask: 0 } });
  }

  for (let p = 0; p < 5; p++) {
    const petal = new THREE.CircleGeometry(0.115, 6);
    petal.rotateX(-Math.PI / 2);
    const pp = petal.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const px = pp.getX(i), pz = pp.getZ(i);
      pp.setXYZ(i, px * 0.78, Math.hypot(px, pz) * 0.25, pz * 1.15 - 0.13);
    }
    petal.rotateX(0.32);
    petal.computeVertexNormals();
    parts.push({ geo: petal, pos: [-0.01, 0.48, 0.01], rot: [0, (p / 5) * TAU, 0], color: '#ffffff', scalars: { aPetalMask: 1 } });
  }

  const center = new THREE.SphereGeometry(0.075, 7, 5);
  parts.push({ geo: center, pos: [-0.01, 0.50, 0.01], scale: [1, 0.55, 1], color: '#ffd166', scalars: { aPetalMask: 0 } });

  const merged = mergeParts(parts);
  parts.forEach(p => p.geo.dispose());
  return merged;
}

function makePebbleGeo() {
  const geo = new THREE.IcosahedronGeometry(0.24, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const w = 1.0 + 0.12 * Math.sin(x * 8.0 + z * 6.0);
    pos.setXYZ(i, x * w * 1.15, Math.max(-0.08, y * 0.46), z * w * 0.92);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeButterflyGeo() {
  const wL = new THREE.PlaneGeometry(0.42, 0.44, 2, 2);
  wL.rotateX(-Math.PI / 2);
  wL.translate(-0.21, 0, 0);
  // Mirror UV horizontally so wing hinge is at u=0 on x=0 for both wings
  const uvL = wL.attributes.uv;
  for (let i = 0; i < uvL.count; i++) uvL.setX(i, 1.0 - uvL.getX(i));

  const wR = new THREE.PlaneGeometry(0.42, 0.44, 2, 2);
  wR.rotateX(-Math.PI / 2);
  wR.translate(0.21, 0, 0);

  const body = new THREE.CapsuleGeometry(0.03, 0.22, 3, 5);
  body.rotateX(Math.PI / 2);

  const merged = mergeParts([
    { geo: wL, scalars: { aWingSide: -1 } },
    { geo: wR, scalars: { aWingSide: 1 } },
    { geo: body, scalars: { aWingSide: 0 } }
  ]);
  wL.dispose(); wR.dispose(); body.dispose();
  return merged;
}

function makeBirdGeo() {
  const body = new THREE.ConeGeometry(0.14, 0.85, 6);
  body.rotateX(Math.PI / 2);
  const wL = new THREE.PlaneGeometry(0.95, 0.34, 3, 1);
  wL.rotateX(-Math.PI / 2);
  wL.translate(-0.475, 0, 0.05);
  const pL = wL.attributes.position;
  for (let i = 0; i < pL.count; i++) {
    const x = pL.getX(i);
    pL.setZ(i, pL.getZ(i) + Math.abs(x) * 0.25);
  }
  const wR = new THREE.PlaneGeometry(0.95, 0.34, 3, 1);
  wR.rotateX(-Math.PI / 2);
  wR.translate(0.475, 0, 0.05);
  const pR = wR.attributes.position;
  for (let i = 0; i < pR.count; i++) {
    const x = pR.getX(i);
    pR.setZ(i, pR.getZ(i) + Math.abs(x) * 0.25);
  }
  const merged = mergeParts([
    { geo: body },
    { geo: wL },
    { geo: wR }
  ]);
  body.dispose(); wL.dispose(); wR.dispose();
  return merged;
}

// ============================================================================
// MODULE STATE
// ============================================================================
const windUniforms = {
  uTime: { value: 0 },
  uPlayerPos: { value: new THREE.Vector3() },
  uCamPos: { value: new THREE.Vector3() },
  uSingWave: { value: new THREE.Vector4(0, 0, -1, 16) },
  uSlideBoost: { value: 0 }
};
const partGeo = new THREE.SphereGeometry(0.24, 6, 6);

let worldBuilt = false;
let _scene = null;
let _app = App;
let _heightTex = null;
let dynamicGroup = null;
let beaconGroup = null;
let beaconRing = null;
let singRingMesh = null;
let singEchoMesh = null;
let slamRingMesh = null;
let airTargetMesh = null;
let airTargetMat = null;
let waterRippleMesh = null;

let pbrTex = null;
let pearlGeoShared = null;
let pearlMatShared = null;
let pearlInstMesh = null;
let pearlGlbGemInst = null;
let pearlGlbCradleInst = null;
let pearlHaloGeoShared = null;
let pearlHaloMatShared = null;
let pearlHaloInstMesh = null;

let bfInst = null;
const bfMeta = [];
let birdInst = null;
const birdMeta = [];
let shroomInst = null;
let cloverInst = null;
let cloverMax = 0;
let flowerInst = null;
let flowerMax = 0;
let petalPoints = null;
let petalGeo = null;
let petalMax = 0;
let fireflyPoints = null;
let fireflyGeo = null;
let fireflyMax = 0;
let crystalInst = null;
let crystalMat = null;
let lastWorldTier = null;
let staticReflectionSkips = [];
const worldObstacles = [];
const extraInnerLandmarks = [];

function ensurePBRTextures() {
  if (pbrTex) return pbrTex;
  pbrTex = {
    grassDiff: loadPBRTex('grass_diff.jpg', true),
    grassNor: loadPBRTex('grass_nor.jpg', false),
    sandDiff: loadPBRTex('sand_diff.jpg', true),
    sandNor: loadPBRTex('sand_nor.jpg', false),
    pathDiff: loadPBRTex('path_diff.jpg', true),
    pathNor: loadPBRTex('path_nor.jpg', false),
    rockDiff: loadPBRTex('rock_diff.jpg', true),
    rockNor: loadPBRTex('rock_nor.jpg', false),
    barkDiff: loadPBRTex('bark_diff.jpg', true),
    barkNor: loadPBRTex('bark_nor.jpg', false)
  };
  return pbrTex;
}

// ============================================================================
// STATIC LANDMARKS: BLENDED PBR TERRAIN, WOODEN BRIDGE & MIMI'S GLAM PAVILION
// ============================================================================
function buildWoodenBridge(scene, tex) {
  const dockGroup = new THREE.Group();
  const woodParts = [];
  const trimParts = [];
  const glowParts = [];

  // 22 Beveled deck planks: top walking surface sits at y = 0.615 (matches surfaceY = 0.62)
  const plankShape = new THREE.Shape();
  plankShape.moveTo(-0.48, 0);
  plankShape.lineTo(0.48, 0);
  plankShape.lineTo(0.52, 0.16);
  plankShape.lineTo(0.44, 0.24);
  plankShape.lineTo(-0.44, 0.24);
  plankShape.lineTo(-0.52, 0.16);
  plankShape.closePath();
  const plankBaseGeo = new THREE.ExtrudeGeometry(plankShape, { depth: 4.8, bevelEnabled: false });
  plankBaseGeo.translate(0, 0, -2.4);

  for (let i = 0; i < 22; i++) {
    const px = -12.6 + (i / 21) * 25.2;
    const col = i % 2 === 0 ? '#d89b68' : '#cb8d5b';
    woodParts.push({ geo: plankBaseGeo, pos: [px, 0.375, 3], color: col });
  }

  // Curved side stringers along z = 0.55 and z = 5.45
  for (const sz of [0.55, 5.45]) {
    const strPts = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const sx = -13.2 + t * 26.4;
      const sy = 0.34 + Math.sin(t * Math.PI) * 0.12;
      strPts.push([sx, sy, sz]);
    }
    const strGeo = makeCurvedTube(strPts, 0.20, 0.20, 6, 14, false, 0);
    woodParts.push({ geo: strGeo, color: '#9c6644' });
  }

  // River support pilings into riverbed (y = -2.4 .. 1.65) + corner/mid posts + finials + lanterns
  const postXs = [-12.6, -4.2, 4.2, 12.6];
  const pilingGeo = new THREE.CylinderGeometry(0.24, 0.28, 4.15, 8);
  const collarGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 8);
  const finialGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const lanternFrameGeo = new THREE.CylinderGeometry(0.26, 0.20, 0.36, 6);
  const lanternCapGeo = new THREE.ConeGeometry(0.32, 0.24, 6);
  const lanternGlowGeo = new THREE.CylinderGeometry(0.19, 0.16, 0.28, 6);

  for (const px of postXs) {
    const isEnd = Math.abs(px) > 10;
    for (const pz of [0.45, 5.55]) {
      woodParts.push({ geo: pilingGeo, pos: [px, -0.35, pz], color: '#8a5638' });
      trimParts.push({ geo: collarGeo, pos: [px, 1.58, pz], color: '#e9c46a' });
      if (isEnd) {
        trimParts.push({ geo: lanternFrameGeo, pos: [px, 1.94, pz], color: '#7f5539' });
        trimParts.push({ geo: lanternCapGeo, pos: [px, 2.22, pz], color: '#e9c46a' });
        glowParts.push({ geo: lanternGlowGeo, pos: [px, 1.94, pz], color: '#ffcf70' });
      } else {
        trimParts.push({ geo: finialGeo, pos: [px, 1.82, pz], color: '#f4d35e' });
      }
    }
  }

  // Top & mid side rails + balusters along z = 0.45 and z = 5.55 (keeping z = 0.8..5.2 walkable)
  const railGeo = new THREE.BoxGeometry(25.4, 0.14, 0.18);
  const midRailGeo = new THREE.BoxGeometry(25.4, 0.10, 0.12);
  const balusterGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.88, 6);
  for (const pz of [0.45, 5.55]) {
    woodParts.push({ geo: railGeo, pos: [0, 1.48, pz], color: '#c88c58' });
    woodParts.push({ geo: midRailGeo, pos: [0, 1.04, pz], color: '#b57848' });
    for (let bx = -11.4; bx <= 11.4; bx += 1.9) {
      if (Math.abs(Math.abs(bx) - 4.2) < 0.6) continue;
      woodParts.push({ geo: balusterGeo, pos: [bx, 1.04, pz], color: '#d89b68' });
    }
  }

  const woodMesh = new THREE.Mesh(
    mergeParts(woodParts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex.barkDiff,
      normalMap: tex.barkNor,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.78
    })
  );
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;

  const trimMesh = new THREE.Mesh(
    mergeParts(trimParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.35 })
  );
  trimMesh.castShadow = false;

  const glowMesh = new THREE.Mesh(
    mergeParts(glowParts),
    new THREE.MeshStandardMaterial({
      color: '#ffe3a3',
      emissive: '#ffaa3b',
      emissiveIntensity: 0.45,
      roughness: 0.40
    })
  );
  staticReflectionSkips.push(trimMesh, glowMesh);

  woodParts.forEach(p => p.geo.dispose());
  trimParts.forEach(p => p.geo.dispose());
  glowParts.forEach(p => p.geo.dispose());

  dockGroup.add(woodMesh, trimMesh, glowMesh);
  const eb = WORLD_LAYOUT.EAST_BRIDGE;
  dockGroup.position.set(eb.x, 0, eb.z - 3);
  scene.add(dockGroup);
  // Mount Cycles-baked Arched Cedar Onsen Bridge spanning East Sparkle River!
  mountHeroLandmark(dockGroup, 'landmark_wooden_bridge', [0, 0, 3], {
    scale: 1.04,
    fallbackMeshes: [woodMesh, trimMesh, glowMesh]
  });
}

function buildMimiPavilion(scene) {
  const tentGroup = new THREE.Group();
  const baseParts = [];
  const structParts = [];
  const fabricParts = [];
  const lanternParts = [];

  // Octagonal stepped terrace (rotated PI/8 so front face is flat along +Z facing Mimi at (-18, -4))
  const step1 = new THREE.CylinderGeometry(4.75, 4.95, 0.24, 8);
  baseParts.push({ geo: step1, pos: [0, 0.12, 0], rot: [0, Math.PI / 8, 0], color: '#f3d8c7' });
  const step2 = new THREE.CylinderGeometry(4.30, 4.45, 0.22, 8);
  baseParts.push({ geo: step2, pos: [0, 0.34, 0], rot: [0, Math.PI / 8, 0], color: '#fff3e6' });
  const frontStep = new THREE.BoxGeometry(3.1, 0.20, 0.85);
  baseParts.push({ geo: frontStep, pos: [0, 0.10, 4.65], color: '#f5dccb' });

  // Heart welcome rug inside pavilion
  const rugShape = new THREE.Shape();
  rugShape.moveTo(0, -1.1);
  rugShape.bezierCurveTo(1.3, -0.3, 1.5, 1.1, 0.65, 1.25);
  rugShape.bezierCurveTo(0.22, 1.32, 0, 0.9, 0, 0.65);
  rugShape.bezierCurveTo(0, 0.9, -0.22, 1.32, -0.65, 1.25);
  rugShape.bezierCurveTo(-1.5, 1.1, -1.3, -0.3, 0, -1.1);
  const rugGeo = new THREE.ExtrudeGeometry(rugShape, { depth: 0.05, bevelEnabled: false });
  rugGeo.rotateX(Math.PI / 2);
  baseParts.push({ geo: rugGeo, pos: [0, 0.48, 0.6], color: '#ff85a1' });

  // 8 Turned ivory & gold corner posts + octagonal eave ring + front arch header
  const postGeo = new THREE.CylinderGeometry(0.15, 0.19, 3.35, 10);
  const ringGeo = new THREE.TorusGeometry(0.21, 0.055, 6, 12);
  const postRadius = 3.92;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const px = Math.sin(a) * postRadius;
    const pz = Math.cos(a) * postRadius;
    structParts.push({ geo: postGeo, pos: [px, 2.08, pz], color: '#fff8f2' });
    structParts.push({ geo: ringGeo, pos: [px, 0.56, pz], rot: [Math.PI / 2, 0, 0], color: '#ffd166' });
    structParts.push({ geo: ringGeo, pos: [px, 3.55, pz], rot: [Math.PI / 2, 0, 0], color: '#ffd166' });
  }
  const eaveRing = new THREE.TorusGeometry(3.92, 0.14, 8, 8);
  eaveRing.rotateX(Math.PI / 2);
  structParts.push({ geo: eaveRing, pos: [0, 3.68, 0], rot: [0, Math.PI / 8, 0], color: '#ffd166' });

  // Ornate arch over wide open front bay (+Z), seated cleanly on front posts below eave
  const frontArch = new THREE.TorusGeometry(1.36, 0.10, 8, 16, Math.PI);
  structParts.push({ geo: frontArch, pos: [0, 2.28, 3.38], color: '#ffd166' });

  // Scalloped rose & cream striped pagoda roof (16 alternating wedges + lower flared eaves + valances)
  const wedgeGeo = new THREE.ConeGeometry(5.15, 3.15, 16, 4, false, 0, TAU / 16);
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * TAU;
    const col = s % 2 === 0 ? '#ff85a1' : '#fff0f6';
    fabricParts.push({ geo: wedgeGeo, pos: [0, 5.15, 0], rot: [0, a, 0], color: col });
  }
  const topCrown = new THREE.ConeGeometry(2.4, 1.5, 8);
  fabricParts.push({ geo: topCrown, pos: [0, 6.25, 0], rot: [0, Math.PI / 8, 0], color: '#ff9ebb' });

  // Scalloped eave valance + tied-back pastel silk drapes on side & front columns
  const scallopGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.38, 10, 1, false, 0, Math.PI);
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * TAU + TAU / 32;
    fabricParts.push({
      geo: scallopGeo,
      pos: [Math.sin(a) * 4.42, 3.56, Math.cos(a) * 4.42],
      rot: [0, a, 0],
      color: s % 2 === 0 ? '#fff0f6' : '#ffb3c6'
    });
  }
  const drapeGeo = new THREE.CylinderGeometry(0.24, 0.42, 2.75, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const dx = Math.sin(a) * 3.65;
    const dz = Math.cos(a) * 3.65;
    fabricParts.push({ geo: drapeGeo, pos: [dx, 2.15, dz], color: i % 2 === 0 ? '#ffc8dd' : '#e0aaff' });
  }

  // 8 Warm eave fairy lanterns
  const lanternGeo = new THREE.SphereGeometry(0.22, 8, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    lanternParts.push({ geo: lanternGeo, pos: [Math.sin(a) * 4.18, 3.22, Math.cos(a) * 4.18], color: '#ffe5a3' });
  }

  const pavilionParts = [...baseParts, ...structParts, ...fabricParts];
  const pavilionMesh = new THREE.Mesh(
    mergeParts(pavilionParts),
    applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.08, side: THREE.DoubleSide }), { rimStrength: 0.22, celCrisp: 0.24 })
  );
  pavilionMesh.castShadow = true;
  pavilionMesh.receiveShadow = true;

  const lanternMesh = new THREE.Mesh(
    mergeParts(lanternParts),
    new THREE.MeshStandardMaterial({ color: '#ffdf9e', emissive: '#ffaa4c', emissiveIntensity: 0.42, roughness: 0.38 })
  );
  lanternMesh.castShadow = false;

  const gemMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshPhysicalMaterial({
      color: '#ffd166',
      emissive: '#ff4d88',
      emissiveIntensity: 0.24,
      roughness: 0.32,
      clearcoat: 0.28,
      iridescence: 0.35,
      iridescenceIOR: 1.35
    })
  );
  gemMesh.position.y = 7.45;
  gemMesh.castShadow = false;
  staticReflectionSkips.push(lanternMesh, gemMesh);

  baseParts.forEach(p => p.geo.dispose());
  structParts.forEach(p => p.geo.dispose());
  fabricParts.forEach(p => p.geo.dispose());
  lanternParts.forEach(p => p.geo.dispose());

  const mp = WORLD_LAYOUT.MIMI_PAVILION;
  tentGroup.add(pavilionMesh, lanternMesh, gemMesh);
  tentGroup.position.set(mp.x, terrainY(mp.x, mp.z), mp.z);
  tentGroup.rotation.y = mp.yaw || 0;
  scene.add(tentGroup);
  mountHeroLandmark(tentGroup, 'landmark_mimi_pavilion', [0, 0, 0], {
    scale: 1.12,
    fallbackMeshes: [pavilionMesh, lanternMesh, gemMesh]
  });
}

function buildBossCitadelRuins(scene, tex, appRef) {
  const parts = [];
  const pillarGeo = new THREE.CylinderGeometry(0.95, 1.25, 5.2, 16);
  const shortGeo = new THREE.CylinderGeometry(1.05, 1.32, 2.0, 16);
  const capGeo = new THREE.CylinderGeometry(1.42, 1.12, 0.55, 8);
  const baseGeo = new THREE.CylinderGeometry(1.48, 1.72, 0.52, 8);
  const collarGeo = new THREE.TorusGeometry(1.08, 0.10, 6, 16).rotateX(Math.PI / 2);

  const pillars = [
    { ang: -2.65, r: 21.5, tall: true },
    { ang: -2.12, r: 21.8, tall: false },
    { ang: -1.57, r: 22.4, tall: true },
    { ang: -1.02, r: 21.8, tall: false },
    { ang: -0.49, r: 21.5, tall: true },
    { ang: 0.14,  r: 22.0, tall: true }
  ];

  const bossCfg = WORLD_LAYOUT.BOSS;
  const bAx = bossCfg.arenaX, bAz = bossCfg.arenaZ;
  const colApi = appRef.Collision;
  for (const p of pillars) {
    const px = bAx + Math.cos(p.ang) * p.r;
    const pz = bAz + Math.sin(p.ang) * p.r;
    const py = terrainY(px, pz);
    parts.push({ geo: baseGeo, pos: [px, py + 0.24, pz], color: '#8f7eb8' });
    if (p.tall) {
      parts.push({ geo: pillarGeo, pos: [px, py + 2.8, pz], color: '#a896d4' });
      parts.push({ geo: collarGeo, pos: [px, py + 4.95, pz], color: '#ffd166' });
      parts.push({ geo: capGeo, pos: [px, py + 5.45, pz], color: '#c4b5ea' });
      colApi?.registerStatic?.({
        kind: 'circle', x: px, z: pz, r: 1.32,
        baseY: py - 0.5, topY: py + 5.8,
        jumpable: false, camBlock: true, tag: 'citadel_pillar'
      });
      worldObstacles.push({ x: px, z: pz, r: 1.45 });
    } else {
      parts.push({ geo: shortGeo, pos: [px, py + 1.15, pz], color: '#a896d4' });
      parts.push({ geo: capGeo, pos: [px, py + 2.15, pz], color: '#d4c8f2' });
      colApi?.registerStatic?.({
        kind: 'circle', x: px, z: pz, r: 1.38,
        baseY: py - 0.5, topY: py + 2.42,
        jumpable: true, camBlock: false, tag: 'citadel_ruin_pad'
      });
    }
  }

  // Two broken lintel entry plinths framing Boss Citadel entrance
  for (const sx of [-13.5, 13.5]) {
    const px = bAx + sx;
    const pz = bAz + 18.5;
    const py = terrainY(px, pz);
    parts.push({ geo: baseGeo, pos: [px, py + 0.24, pz], color: '#8f7eb8' });
    parts.push({ geo: shortGeo, pos: [px, py + 1.15, pz], color: '#a896d4' });
    parts.push({ geo: capGeo, pos: [px, py + 2.15, pz], color: '#d4c8f2' });
    colApi?.registerStatic?.({
      kind: 'circle', x: px, z: pz, r: 1.38,
      baseY: py - 0.5, topY: py + 2.42,
      jumpable: true, camBlock: false, tag: 'citadel_ruin_pad'
    });
  }

  const ruinMesh = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex.rockDiff,
      normalMap: tex.rockNor,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84
    })
  );
  ruinMesh.castShadow = true;
  ruinMesh.receiveShadow = true;
  pillarGeo.dispose();
  shortGeo.dispose();
  capGeo.dispose();
  baseGeo.dispose();
  collarGeo.dispose();
  scene.add(ruinMesh);

  // Sculpted Pixar ancient crystal temple pillars ringing King Wobble's Citadel!
  const citadelPlacements = [];
  for (const p of pillars) {
    const px = bAx + Math.cos(p.ang) * p.r;
    const pz = bAz + Math.sin(p.ang) * p.r;
    const py = terrainY(px, pz);
    citadelPlacements.push({
      x: px, y: py, z: pz,
      yaw: p.ang + Math.PI * 0.5,
      sx: 1.12, sy: p.tall ? 1.10 : 0.48, sz: 1.12
    });
  }
  for (const sx of [-13.5, 13.5]) {
    const px = bAx + sx, pz = bAz + 18.5;
    const py = terrainY(px, pz);
    citadelPlacements.push({ x: px, y: py, z: pz, yaw: 0, sx: 1.15, sy: 0.48, sz: 1.15 });
  }
  mountInstancedWorldProp(scene, 'prop_citadel_pillar', citadelPlacements, {
    fallbackMeshes: [ruinMesh]
  });
}

// ============================================================================
// SETUP STATIC WORLD (BLENDED PBR TERRAIN + BRIDGE + PAVILION + BEACON)
// ============================================================================
export function setupStaticWorld(scene, appRef, heightTex) {
  _scene = scene;
  _app = appRef;
  _heightTex = heightTex;
  const tex = ensurePBRTextures();

  const { biomeColorTex } = getContinentTextures();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.90,
    metalness: 0.01
  });
  terrainMat.customProgramCacheKey = () => 'handcrafted_pixar_terrain_v4';
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassDiff = { value: tex.grassDiff };
    shader.uniforms.uGrassNor = { value: tex.grassNor };
    shader.uniforms.uSandDiff = { value: tex.sandDiff };
    shader.uniforms.uSandNor = { value: tex.sandNor };
    shader.uniforms.uPathDiff = { value: tex.pathDiff };
    shader.uniforms.uPathNor = { value: tex.pathNor };
    shader.uniforms.uRockDiff = { value: tex.rockDiff };
    shader.uniforms.uRockNor = { value: tex.rockNor };
    shader.uniforms.uHeightMap = { value: heightTex };
    shader.uniforms.uBiomeColorMap = { value: biomeColorTex };
    shader.uniforms.uWorldSize = { value: new THREE.Vector2(WORLD_W, WORLD_D) };
    shader.uniforms.uColPath = { value: new THREE.Color('#f8f1e6') };
    shader.uniforms.uColSand = { value: new THREE.Color('#faecc8') };

    shader.vertexShader = `
      varying vec3 vTerrainWPos;
      varying vec3 vTerrainWNorm;
    ` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vTerrainWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
       vec3 twn = mat3(modelMatrix) * objectNormal;
       float twnLen = length(twn);
       vTerrainWNorm = twnLen > 0.0001 ? twn / twnLen : vec3(0.0, 1.0, 0.0);`
    );

    shader.fragmentShader = `
      uniform sampler2D uGrassDiff;
      uniform sampler2D uGrassNor;
      uniform sampler2D uSandDiff;
      uniform sampler2D uSandNor;
      uniform sampler2D uPathDiff;
      uniform sampler2D uPathNor;
      uniform sampler2D uRockDiff;
      uniform sampler2D uRockNor;
      uniform sampler2D uHeightMap;
      uniform sampler2D uBiomeColorMap;
      uniform vec2 uWorldSize;
      uniform vec3 uColPath;
      uniform vec3 uColSand;
      varying vec3 vTerrainWPos;
      varying vec3 vTerrainWNorm;

      vec3 richTex(vec3 texLin) {
        // Preserve painterly contrast & natural saturation without milky wash-out!
        return clamp(texLin * 1.16, vec3(0.18), vec3(1.18));
      }

      vec3 sampleAntiTile(sampler2D s, vec2 uv) {
        vec2 uvFar = mat2(0.80, -0.60, 0.60, 0.80) * (uv * 0.29) + vec2(0.37, 0.61);
        return mix(texture2D(s, uv).rgb, texture2D(s, uvFar).rgb, 0.34);
      }

      vec3 safeNorm(vec3 v) {
        float l = length(v);
        return l > 0.0001 ? v / l : vec3(0.0, 1.0, 0.0);
      }
    ` + shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec3 tNormW = safeNorm(vTerrainWNorm);
         float wRock = smoothstep(0.84, 0.56, clamp(tNormW.y, 0.0, 1.0));

         vec2 tHuv = clamp(vTerrainWPos.xz / uWorldSize + 0.5, 0.0, 1.0);
         vec4 hmVal = texture2D(uHeightMap, tHuv);
         // Smooth hardware-blended organic multi-biome albedo (ZERO rectangular borders!)
         vec3 biomeGrassCol = texture2D(uBiomeColorMap, tHuv).rgb;
         vec3 rockTint = mix(vec3(0.52, 0.50, 0.48), biomeGrassCol * 0.82 + vec3(0.16), 0.38);

         float rHub = length(vTerrainWPos.xz);
         float wPathRaw = clamp(hmVal.a, 0.0, 1.0);
         // Soft painterly path edge breakup using world noise so stones blend naturally into grass!
         float edgeBreak = 0.5 + 0.5 * sin(vTerrainWPos.x * 0.45 + sin(vTerrainWPos.z * 0.38)) * cos(vTerrainWPos.z * 0.42);
         wPathRaw = smoothstep(0.14, 0.84, wPathRaw + (edgeBreak - 0.5) * 0.16);
         wPathRaw *= smoothstep(${(WATER_Y + 0.12).toFixed(2)}, ${(WATER_Y + 0.50).toFixed(2)}, vTerrainWPos.y);

         float wWaterSand = 1.0 - smoothstep(${(WATER_Y + 0.18).toFixed(2)}, ${(WATER_Y + 1.05).toFixed(2)}, vTerrainWPos.y);
         // Smooth sandy shoreline + lagoon beach transition
         float bCode = floor(hmVal.g * 10.0 + 0.5);
         float isCoast = (step(abs(bCode - 2.0), 0.4) + step(abs(bCode - 9.0), 0.4)) * (1.0 - smoothstep(1.0, 3.2, vTerrainWPos.y));

         float wPath = wPathRaw * (1.0 - wRock * 0.85) * (1.0 - wWaterSand);
         float wSand = clamp(max(wWaterSand, isCoast * (1.0 - wPath)), 0.0, 1.0) * (1.0 - wRock);
         float wSum = wRock + wPath + wSand;
         if (wSum > 1.0) {
           float invSum = 1.0 / wSum;
           wRock *= invSum;
           wPath *= invSum;
           wSand *= invSum;
         }
         float wGrass = max(0.0, 1.0 - wRock - wPath - wSand);

         vec2 uvGrass = vTerrainWPos.xz * 0.11;
         vec2 uvSand  = vTerrainWPos.xz * 0.13;
         vec2 uvPath  = vTerrainWPos.xz * 0.16;
         float rockScale = 0.095;
         vec2 uvRockX = vTerrainWPos.zy * rockScale;
         vec2 uvRockY = vTerrainWPos.xz * rockScale;
         vec2 uvRockZ = vTerrainWPos.xy * rockScale;

         vec3 triPow = pow(abs(tNormW), vec3(4.0));
         float triSum = dot(triPow, vec3(1.0));
         vec3 triW = triSum > 0.0001 ? triPow / triSum : vec3(0.0, 1.0, 0.0);

         vec3 grassDiff = sampleAntiTile(uGrassDiff, uvGrass);
         vec3 sandDiff  = sampleAntiTile(uSandDiff, uvSand);
         // Sample painted flagstones crisply without rotated double-grout ghosting
         float pathMacro = 0.94 + 0.09 * sin(vTerrainWPos.x * 0.13 + sin(vTerrainWPos.z * 0.11)) * cos(vTerrainWPos.z * 0.12);
         vec3 pathDiff  = texture2D(uPathDiff, uvPath).rgb * pathMacro;
         vec3 rockDiff  = texture2D(uRockDiff, uvRockX).rgb * triW.x
                        + texture2D(uRockDiff, uvRockY).rgb * triW.y
                        + texture2D(uRockDiff, uvRockZ).rgb * triW.z;

         float macroVar = 0.91 + 0.14 * sin(vTerrainWPos.x * 0.035 + 0.5) * cos(vTerrainWPos.z * 0.032 - 0.3);
         float elevLift = clamp((vTerrainWPos.y - 1.0) * 0.014, -0.06, 0.12);

         vec3 colGrass = biomeGrassCol * richTex(grassDiff) * (macroVar + elevLift);
         vec3 colSand  = uColSand * richTex(sandDiff);
         vec3 colPath  = uColPath * richTex(pathDiff);
         vec3 colRock  = rockTint * richTex(rockDiff);

         // Make Caves rocky underground slate, Alpine Peaks crisp bright snow & Forest lush deep mossy floor!
         float isCaveFloor = clamp(step(abs(bCode - 4.0), 0.4) + step(abs(bCode - 7.0), 0.4), 0.0, 1.0);
         float isSnowPeak  = step(abs(bCode - 8.0), 0.4) * smoothstep(1.2, 4.2, vTerrainWPos.y);
         float isForestFl  = step(abs(bCode - 5.0), 0.4);
         vec3 caveSlateCol = vec3(0.28, 0.22, 0.40) * richTex(rockDiff) * (0.86 + 0.16 * macroVar);
         vec3 alpineSnowCol = vec3(0.93, 0.965, 1.0) * (0.94 + 0.07 * macroVar + (sandDiff.r - 0.5) * 0.08);
         colGrass = mix(colGrass, caveSlateCol, isCaveFloor * 0.90);
         colGrass = mix(colGrass, alpineSnowCol, isSnowPeak * 0.94);
         colGrass = mix(colGrass, colGrass * vec3(0.76, 0.90, 0.74), isForestFl * 0.65);

         // Lush velvety moss shoulders draping across upper rock ledges & waterfall cliffs (snow caps on peaks!)
         float mossCap = smoothstep(0.40, 0.78, tNormW.y) * (0.48 + 0.52 * sin(vTerrainWPos.x * 0.14 + vTerrainWPos.z * 0.11));
         vec3 capCol = mix(biomeGrassCol * 0.78, vec3(0.94, 0.97, 1.0), isSnowPeak);
         colRock = mix(colRock, capCol, mossCap * mix(0.58, 0.78, isSnowPeak) * (1.0 - isCaveFloor * 0.75));

         // Wet sand & wet onsen stone darkening along waterlines
         float wetSandMask = wSand * (1.0 - smoothstep(${(WATER_Y + 0.02).toFixed(2)}, ${(WATER_Y + 0.38).toFixed(2)}, vTerrainWPos.y))
                           * smoothstep(${(WATER_Y - 0.55).toFixed(2)}, ${(WATER_Y - 0.02).toFixed(2)}, vTerrainWPos.y);
         colSand *= mix(1.0, 0.70, wetSandMask);

         float wetStoneMask = wPath * (1.0 - smoothstep(14.2, 17.5, rHub));
         colPath *= mix(1.0, 0.80, wetStoneMask);

         diffuseColor.rgb = colGrass * wGrass + colSand * wSand + colPath * wPath + colRock * wRock;

         float terrainRoughness = 0.92 * wGrass
                                + mix(0.88, 0.46, wetSandMask) * wSand
                                + mix(0.86, 0.54, wetStoneMask) * wPath
                                + 0.90 * wRock;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = terrainRoughness;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec3 nGrass = texture2D(uGrassNor, uvGrass).xyz * 2.0 - 1.0;
         vec3 nSand = texture2D(uSandNor, uvSand).xyz * 2.0 - 1.0;
         vec3 nPath = texture2D(uPathNor, uvPath).xyz * 2.0 - 1.0;
         vec3 nRX = texture2D(uRockNor, uvRockX).xyz * 2.0 - 1.0;
         vec3 nRY = texture2D(uRockNor, uvRockY).xyz * 2.0 - 1.0;
         vec3 nRZ = texture2D(uRockNor, uvRockZ).xyz * 2.0 - 1.0;

         vec3 gGrass = vec3(nGrass.x, 0.0, -nGrass.y) * 0.42;
         vec3 gSand = vec3(nSand.x, 0.0, -nSand.y) * 0.34;
         vec3 gPath = vec3(nPath.x, 0.0, -nPath.y) * 0.68;
         vec3 gRock = (vec3(0.0, nRX.y, nRX.x) * triW.x + vec3(nRY.x, 0.0, -nRY.y) * triW.y + vec3(nRZ.x, nRZ.y, 0.0) * triW.z) * 0.78;

         vec3 gDetail = gGrass * wGrass + gSand * wSand + gPath * wPath + gRock * wRock;
         vec3 gTangent = gDetail - tNormW * dot(gDetail, tNormW);
         vec3 perturbedW = safeNorm(tNormW + gTangent);
         vec3 perturbedV = safeNorm((viewMatrix * vec4(perturbedW, 0.0)).xyz);
         normal = perturbedV;`
      );
  };

  // 8x8 = 64 Frustum-Culled Terrain Chunks spanning 2400x2200m (crack-free shared edges & 60 FPS!)
  const CHUNK_COLS = 8;
  const CHUNK_ROWS = 8;
  const chunkW = WORLD_W / CHUNK_COLS;
  const chunkD = WORLD_D / CHUNK_ROWS;
  const eps = 1.6;
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'terrain_chunks';
  for (let cz = 0; cz < CHUNK_ROWS; cz++) {
    const czWorld = -WORLD_D * 0.5 + (cz + 0.5) * chunkD;
    for (let cx = 0; cx < CHUNK_COLS; cx++) {
      const cxWorld = -WORLD_W * 0.5 + (cx + 0.5) * chunkW;
      const chunkGeo = new THREE.PlaneGeometry(chunkW, chunkD, 72, 66);
      chunkGeo.rotateX(-Math.PI / 2);
      const posAttr = chunkGeo.attributes.position;
      const normAttr = chunkGeo.attributes.normal;
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i);
        const lz = posAttr.getZ(i);
        const wx = lx + cxWorld;
        const wz = lz + czWorld;
        posAttr.setY(i, terrainY(wx, wz));
        const nx = terrainY(wx - eps, wz) - terrainY(wx + eps, wz);
        const ny = eps * 2.0;
        const nz = terrainY(wx, wz - eps) - terrainY(wx, wz + eps);
        const invLen = 1.0 / Math.hypot(nx, ny, nz);
        normAttr.setXYZ(i, nx * invLen, ny * invLen, nz * invLen);
      }
      chunkGeo.computeBoundingBox();
      chunkGeo.computeBoundingSphere();
      const chunkMesh = new THREE.Mesh(chunkGeo, terrainMat);
      chunkMesh.position.set(cxWorld, 0, czWorld);
      chunkMesh.castShadow = false;
      chunkMesh.receiveShadow = true;
      chunkMesh.frustumCulled = true;
      terrainGroup.add(chunkMesh);
    }
  }
  scene.add(terrainGroup);

  worldObstacles.length = 0;
  extraInnerLandmarks.length = 0;
  buildWoodenBridge(scene, tex);
  buildMimiPavilion(scene);
  buildBossCitadelRuins(scene, tex, appRef);

  // ============================================================================
  // HAND-CRAFTED SPA TOWN VILLAGE ARCHITECTURE (CYCLES-BAKED PBR HERO LANDMARKS!)
  // ============================================================================
  // 1. Grand 2-Story Japanese Onsen Ryokan Bathhouse crowning the North Terrace!
  const ryo = WORLD_LAYOUT.RYOKAN;
  const ryoY = terrainY(ryo.x, ryo.z);
  mountHeroLandmark(scene, 'landmark_ryokan_bathhouse', [ryo.x, ryoY - 0.25, ryo.z], {
    yaw: ryo.yaw, scale: 1.18
  });
  appRef.Collision?.registerStatic?.({
    kind: 'obb', x: ryo.x, z: ryo.z, hx: 11.5, hz: 7.4, yaw: ryo.yaw,
    baseY: ryoY - 1, topY: ryoY + 14.5, jumpable: false, camBlock: true, tag: 'ryokan_bathhouse'
  });
  worldObstacles.push({ x: ryo.x, z: ryo.z, r: 9.5 });

  // 2. Hand-Chiseled Mossy Granite Staircases linking Spa Courtyard -> Ryokan Terrace & Mimi's Terrace!
  // Calibrated directly against state.js surfaceY() ramps so treads stay flush within +-0.13m (zero ankle-sinking!)
  const rSt = WORLD_LAYOUT.RYOKAN_STAIRS;
  const rStY = terrainY(rSt.x, rSt.z);
  const rStZ = rSt.z - 0.82;
  mountHeroLandmark(scene, 'prop_stone_stairs', [rSt.x, rStY - 1.40, rStZ], {
    yaw: rSt.yaw, scale: [1.35, 1.24, 1.92]
  });
  {
    const rStYaw = rSt.yaw || 0;
    const rCos = Math.cos(rStYaw), rSin = Math.sin(rStYaw);
    const rBotY = Math.min(terrainY(rSt.x, rSt.z + 8.2), rStY);
    const rTopY = Math.max(terrainY(rSt.x, rSt.z - 8.2), rStY);
    for (const side of [-1, 1]) {
      appRef.Collision?.registerStatic?.({
        kind: 'obb',
        x: rSt.x + side * 4.08 * rCos,
        z: rStZ - side * 4.08 * rSin,
        hx: 0.68, hz: 5.80, yaw: rStYaw,
        baseY: rBotY - 1.5, topY: rTopY + 2.2,
        jumpable: false, camBlock: true, tag: 'stair_wall'
      });
    }
  }
  const mSt = WORLD_LAYOUT.MIMI_STAIRS;
  const mStYaw = Math.abs(mSt.yaw);
  const mCos = Math.cos(mStYaw), mSin = Math.sin(mStYaw);
  // Dedicated rose-marble & gilded balustrade garden stairs matched to Mimi's Rose Pavilion!
  // Spans the actual 0.44m slope from courtyard (lz=+4.5, y=2.26) onto Mimi's terrace (lz=+0.4, y=2.69)
  const mStCx = mSt.x + mSin * 2.45;
  const mStCz = mSt.z + mCos * 2.45;
  const mStBotY = terrainY(mSt.x + mSin * 4.5, mSt.z + mCos * 4.5);
  mountHeroLandmark(scene, 'prop_mimi_stairs', [mStCx, mStBotY + 0.08, mStCz], {
    yaw: mStYaw, scale: 1.0
  });
  for (const side of [-1, 1]) {
    appRef.Collision?.registerStatic?.({
      kind: 'obb',
      x: mStCx + side * 2.60 * mCos,
      z: mStCz - side * 2.60 * mSin,
      hx: 0.34, hz: 2.15, yaw: mStYaw,
      baseY: mStBotY - 1.0, topY: mStBotY + 1.8,
      jumpable: false, camBlock: false, tag: 'stair_wall'
    });
  }

  // 3. Handcrafted Village Matcha & Yuzu Tea Stand (rebuilt sculpted Blender GLB with cloth awning, stools & tea service!)
  const ts = WORLD_LAYOUT.TEA_STALL;
  const tsY = terrainY(ts.x, ts.z);
  mountHeroLandmark(scene, 'prop_tea_stall', [ts.x, tsY, ts.z], { yaw: ts.yaw, scale: 1.15 });
  appRef.Collision?.registerStatic?.({
    kind: 'obb', x: ts.x, z: ts.z, hx: 2.5, hz: 1.2, yaw: ts.yaw,
    baseY: tsY - 0.5, topY: tsY + 3.6, jumpable: false, camBlock: true, tag: 'tea_stall'
  });

  // 4. 4 Grand Weathered Vermilion Torii Archways framing the 4 Scenic Valley Passes!
  for (const ar of WORLD_LAYOUT.TORII_ARCHES) {
    const ay = terrainY(ar.x, ar.z);
    mountHeroLandmark(scene, 'landmark_onsen_arch', [ar.x, ay - 0.15, ar.z], {
      yaw: ar.yaw, scale: ar.scale
    });
    const cosA = Math.cos(ar.yaw), sinA = Math.sin(ar.yaw);
    for (const side of [-1, 1]) {
      const px = ar.x + side * 3.75 * ar.scale * cosA;
      const pz = ar.z - side * 3.75 * ar.scale * sinA;
      appRef.Collision?.registerStatic?.({
        kind: 'circle', x: px, z: pz, r: 0.68 * ar.scale,
        baseY: ay - 0.5, topY: ay + 7.5 * ar.scale,
        jumpable: false, camBlock: true, tag: 'torii_pillar'
      });
      worldObstacles.push({ x: px, z: pz, r: 0.78 * ar.scale });
    }
  }

  // 5. Hand-Carved Village Wayfinder Signposts at major crossroads!
  const signSpots = WORLD_LAYOUT.SIGNPOSTS.map(sp => ({
    x: sp.x, y: terrainY(sp.x, sp.z), z: sp.z, yaw: sp.yaw, s: 1.08
  }));
  mountInstancedWorldProp(scene, 'prop_signpost', signSpots, {});
  for (const sp of signSpots) {
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: sp.x, z: sp.z, r: 0.46 * sp.s,
      baseY: sp.y - 0.4, topY: sp.y + 2.3 * sp.s,
      jumpable: false, camBlock: false, tag: 'signpost'
    });
  }

  // 5B. HAND-CRAFTED INNER BIOME ARCHITECTURE (SHRINES, CABANAS, COTTAGES, CRYSTAL ARCHES, PICNICS & FENCES!)
  // Bubblegum Meadow Sakura Shrines (front = local -Z; yaw = atan2(-(tx-x), -(tz-z)))
  const sakuraShrines = [
    { x: -318, z: -82, tx: -355, tz: -115, s: 1.08 }, // Overlooking Heart Island Lake
    { x: -245, z: 42,  tx: -245, tz: 14,   s: 1.02 }  // Garden Shrine by Meadow Waystone
  ];
  for (const sh of sakuraShrines) {
    const sy = terrainY(sh.x, sh.z);
    const yaw = Math.atan2(-(sh.tx - sh.x), -(sh.tz - sh.z));
    mountHeroLandmark(scene, 'landmark_sakura_shrine', [sh.x, sy - 0.18, sh.z], { yaw, scale: sh.s });
    appRef.Collision?.registerStatic?.({
      kind: 'obb', x: sh.x, z: sh.z, hx: 3.45 * sh.s, hz: 3.15 * sh.s, yaw,
      baseY: sy - 1.0, topY: sy + 6.5 * sh.s,
      jumpable: false, camBlock: true, tag: 'sakura_shrine'
    });
    worldObstacles.push({ x: sh.x, z: sh.z, r: 4.5 * sh.s });
    extraInnerLandmarks.push({ x: sh.x, z: sh.z, r: 8.5 });
  }

  // Sunset Sparkle Lagoon Beach Cabanas facing the Golden Crescent Bay
  const beachCabanas = [
    { x: 248, z: -32, tx: 342, tz: 18, s: 1.04 },
    { x: 292, z: 72,  tx: 342, tz: 18, s: 1.04 },
    { x: 208, z: 22,  tx: 342, tz: 18, s: 1.04 }
  ];
  for (const cb of beachCabanas) {
    const cy = terrainY(cb.x, cb.z);
    const yaw = Math.atan2(-(cb.tx - cb.x), -(cb.tz - cb.z));
    mountHeroLandmark(scene, 'landmark_beach_cabana', [cb.x, cy - 0.14, cb.z], { yaw, scale: cb.s });
    appRef.Collision?.registerStatic?.({
      kind: 'obb', x: cb.x, z: cb.z, hx: 3.15 * cb.s, hz: 2.45 * cb.s, yaw,
      baseY: cy - 1.0, topY: cy + 5.6 * cb.s,
      jumpable: false, camBlock: true, tag: 'beach_cabana'
    });
    worldObstacles.push({ x: cb.x, z: cb.z, r: 4.2 * cb.s });
    extraInnerLandmarks.push({ x: cb.x, z: cb.z, r: 8.0 });
  }

  // Neon Slime Marsh Mushroom Cottages perched on dry marsh mounds
  const marshCottages = [
    { x: -62, z: 245, tx: -24, tz: 245, s: 1.04 },
    { x: 48,  z: 265, tx: 0,   tz: 300, s: 1.04 },
    { x: 28,  z: 358, tx: 0,   tz: 310, s: 1.04 }
  ];
  for (const mc of marshCottages) {
    const my = terrainY(mc.x, mc.z);
    const yaw = Math.atan2(-(mc.tx - mc.x), -(mc.tz - mc.z));
    mountHeroLandmark(scene, 'landmark_mushroom_cottage', [mc.x, my - 0.16, mc.z], { yaw, scale: mc.s });
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: mc.x, z: mc.z, r: 2.7 * mc.s,
      baseY: my - 1.0, topY: my + 7.2 * mc.s,
      jumpable: false, camBlock: true, tag: 'mushroom_cottage'
    });
    worldObstacles.push({ x: mc.x, z: mc.z, r: 3.2 * mc.s });
    extraInnerLandmarks.push({ x: mc.x, z: mc.z, r: 7.2 });
  }

  // Crystal Glow Cavern: REAL Underground Vaulted Cave Roof Canopy + Stalactites + Crystal Arches!
  const crystalArches = [
    { x: 22.0, z: -257.5, yaw: Math.atan2(-16, -70), s: 1.05 },
    { x: 15.0, z: -290.0, yaw: Math.atan2(-16, -70), s: 1.08 },
    { x: 5.0,  z: -339.0, yaw: Math.atan2(-10, -58), s: 1.12 }
  ];
  for (const ca of crystalArches) {
    const ay = terrainY(ca.x, ca.z);
    mountHeroLandmark(scene, 'landmark_crystal_arch', [ca.x, ay - 0.22, ca.z], { yaw: ca.yaw, scale: ca.s });
    const cosA = Math.cos(ca.yaw), sinA = Math.sin(ca.yaw);
    for (const side of [-1, 1]) {
      const px = ca.x + side * 4.8 * ca.s * cosA;
      const pz = ca.z - side * 4.8 * ca.s * sinA;
      appRef.Collision?.registerStatic?.({
        kind: 'circle', x: px, z: pz, r: 1.55 * ca.s,
        baseY: ay - 1.0, topY: ay + 9.5 * ca.s,
        jumpable: false, camBlock: true, tag: 'crystal_arch_pillar'
      });
      worldObstacles.push({ x: px, z: pz, r: 1.65 * ca.s });
      extraInnerLandmarks.push({ x: px, z: pz, r: 4.5 });
    }
  }
  // Interlocking Sculpted Underground Cavern Vault Ceilings fully enclosing Crystal Glow Cavern!
  const cavernVaults = [
    { x: 24,   z: -210, yaw: -0.18, sx: 1.48, sy: 1.24, sz: 1.28 },
    { x: 23,   z: -245, yaw: -0.22, sx: 1.56, sy: 1.28, sz: 1.32 },
    { x: 16,   z: -282, yaw: -0.22, sx: 1.68, sy: 1.36, sz: 1.38 },
    { x: 7,    z: -322, yaw: -0.18, sx: 1.78, sy: 1.42, sz: 1.42 },
    { x: 0,    z: -362, yaw: -0.05, sx: 1.92, sy: 1.50, sz: 1.55 },
    { x: -2,   z: -400, yaw:  0.04, sx: 1.88, sy: 1.48, sz: 1.50 },
    // Flanking west/east alcove ceilings enclosing Chimes Shore, side crystals & geodes!
    { x: -38,  z: -242, yaw:  0.35, sx: 1.68, sy: 1.34, sz: 1.38 },
    { x: -78,  z: -268, yaw:  0.65, sx: 1.82, sy: 1.42, sz: 1.48 },
    { x: -64,  z: -324, yaw:  0.32, sx: 1.72, sy: 1.38, sz: 1.44 },
    { x: -58,  z: -372, yaw:  0.18, sx: 1.68, sy: 1.38, sz: 1.40 },
    { x: 72,   z: -248, yaw: -0.45, sx: 1.62, sy: 1.32, sz: 1.36 },
    { x: 64,   z: -308, yaw: -0.35, sx: 1.68, sy: 1.36, sz: 1.40 },
    { x: 58,   z: -366, yaw: -0.22, sx: 1.65, sy: 1.36, sz: 1.38 }
  ];
  for (const cv of cavernVaults) {
    const cy = terrainY(cv.x, cv.z);
    mountHeroLandmark(scene, 'landmark_cavern_vault', [cv.x, cy - 2.2, cv.z], {
      yaw: cv.yaw, scale: [cv.sx, cv.sy, cv.sz], castShadow: false, receiveShadow: true
    });
  }
  // Sculpted Rock-Embedded Crystal Geode Boulders nestled along Crystal Glow Cavern walls (sunk deep into stone!)
  const cavGeodes = [];
  for (const [gx, gz, gs] of [
    [-16, -228, 1.25], [56, -234, 1.35], [-24, -268, 1.42], [48, -276, 1.32],
    [-32, -314, 1.48], [40, -322, 1.38], [-44, -358, 1.52], [44, -360, 1.46],
    [-98, -252, 1.45], [-96, -296, 1.42], [-58, -236, 1.28], [78, -274, 1.36],
    [-36, -396, 1.40], [34, -398, 1.38]
  ]) {
    if (isNearTravelRing(gx, gz, 2)) continue;
    const gy = terrainY(gx, gz);
    // Angle geode cavity inward toward the central cavern corridor!
    const yaw = Math.atan2(8 - gx, -300 - gz);
    cavGeodes.push({ x: gx, y: gy - 0.52, z: gz, yaw, s: gs });
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: gx, z: gz, r: 2.05 * gs,
      baseY: gy - 0.8, topY: gy + 2.6 * gs,
      jumpable: false, camBlock: true, tag: 'cavern_geode'
    });
    extraInnerLandmarks.push({ x: gx, z: gz, r: 5.5 });
  }
  mountInstancedWorldProp(scene, 'prop_crystal_geode', cavGeodes, { castShadow: false, receiveShadow: true });
  // Framing Sculpted Crystal Cluster formations bordering the underground cavern edges
  const cavWallSpots = [];
  for (const [wx, wz, s] of [
    [-22, -245, 2.4], [58, -248, 2.5], [-28, -285, 2.6], [52, -292, 2.6],
    [-36, -330, 2.7], [44, -336, 2.7], [-48, -372, 2.8], [48, -376, 2.7],
    [-112, -255, 2.6], [-108, -298, 2.7], [-34, -220, 2.3], [62, -215, 2.4]
  ]) {
    if (isNearTravelRing(wx, wz, 2)) continue;
    const wy = terrainY(wx, wz);
    cavWallSpots.push({ x: wx, y: wy - 0.65, z: wz, yaw: (wx * 0.13 + wz * 0.07) % TAU, s });
  }
  mountInstancedWorldProp(scene, 'prop_crystal_cluster', cavWallSpots, { castShadow: false });

  // Cozy Picnic Blanket Spots (Hub Park + Bubblegum Meadow Clearings + Sunset Lagoon Sand!)
  const picnicSpots = [
    // Hub Park (2)
    { x: 10,   z: 35,  yaw: 0.42,  s: 1.06 },
    { x: -35,  z: 30,  yaw: -0.65, s: 1.06 },
    // Bubblegum Meadow Blossom Clearings (3)
    { x: -272, z: 34,  yaw: 0.30,  s: 1.08 },
    { x: -328, z: -56, yaw: 0.92,  s: 1.08 },
    { x: -368, z: -22, yaw: -0.48, s: 1.06 },
    // Sunset Sparkle Lagoon Sandy Cove (3)
    { x: 238,  z: -22, yaw: -1.10, s: 1.06 },
    { x: 276,  z: 62,  yaw: -0.35, s: 1.08 },
    { x: 222,  z: 28,  yaw: 0.78,  s: 1.06 }
  ].map(p => ({ ...p, y: terrainY(p.x, p.z) - 0.02 }));
  mountInstancedWorldProp(scene, 'prop_picnic_blanket', picnicSpots, { castShadow: false });
  for (const p of picnicSpots) {
    extraInnerLandmarks.push({ x: p.x, z: p.z, r: 4.5 });
  }

  // Curved Split-Rail Wood Fence Lines framing Bubblegum Meadow Pasture Roads (~38 segments with OBB colliders!)
  const meadowFenceSpots = [];
  {
    const mRoadPts = WORLD_LAYOUT.ROADS[0].pts;
    const isFenceClear = (fx, fz) => {
      if (samplePathMask(fx, fz) > 0.22) return false;
      const fy = terrainY(fx, fz);
      if (fy < WATER_Y + 0.55 || biomeAt(fx, fz) !== 'meadow') return false;
      for (const b of BIOME_DEFS) {
        if (b.waystone && dist2(fx, fz, b.waystone[0], b.waystone[1]) < 10.5) return false;
        if (b.questBoard && dist2(fx, fz, b.questBoard[0], b.questBoard[1]) < 10.5) return false;
      }
      if (SQUISHIES.some(s => dist2(fx, fz, s.x, s.z) < 12.0)) return false;
      for (const h of WORLD_LAYOUT.HIGHWAYS || []) {
        if (dist2(fx, fz, h.out[0], h.out[1]) < 10.0) return false;
      }
      for (const s of WORLD_LAYOUT.SLIMES || []) {
        if (dist2(fx, fz, s.x, s.z) < 9.0) return false;
      }
      for (const lm of extraInnerLandmarks) {
        if (dist2(fx, fz, lm.x, lm.z) < lm.r + 2.2) return false;
      }
      return true;
    };
    for (let seg = 2; seg < mRoadPts.length - 1; seg++) {
      const [x0, z0] = mRoadPts[seg];
      const [x1, z1] = mRoadPts[seg + 1];
      const dx = x1 - x0, dz = z1 - z0;
      const segLen = Math.hypot(dx, dz) || 1;
      const tx = dx / segLen, tz = dz / segLen;
      const nx = -tz, nz = tx;
      const steps = Math.max(1, Math.floor(segLen / 4.35));
      for (const side of [-1, 1]) {
        // Alternate pasture runs with scenic open meadow clearings so we land ~36-40 curved segments!
        for (let k = 0; k < steps; k++) {
          if ((k + (side > 0 ? 0 : 2)) % 5 >= 3) continue;
          const t = (k + 0.5) / steps;
          const curveBow = Math.sin(t * Math.PI) * 1.45 * side;
          const dCurve = (Math.cos(t * Math.PI) * Math.PI * 1.45 * side) / segLen;
          const fx = x0 + dx * t + nx * (side * 8.4 + curveBow);
          const fz = z0 + dz * t + nz * (side * 8.4 + curveBow);
          if (!isFenceClear(fx, fz)) continue;
          // Tangent along gently bowed pasture curve (local +X aligns along (ftx, ftz))
          const rtx = tx + nx * dCurve, rtz = tz + nz * dCurve;
          const yaw = Math.atan2(-rtz, rtx);
          const fy = terrainY(fx, fz);
          meadowFenceSpots.push({ x: fx, y: fy - 0.06, z: fz, yaw, s: 1.0 });
        }
      }
    }
    if (meadowFenceSpots.length) {
      mountInstancedWorldProp(scene, 'prop_wood_fence', meadowFenceSpots, {});
      for (const f of meadowFenceSpots) {
        appRef.Collision?.registerStatic?.({
          kind: 'obb', x: f.x, z: f.z, hx: 2.15 * f.s, hz: 0.30 * f.s, yaw: f.yaw,
          baseY: f.y - 0.5, topY: f.y + 1.45 * f.s,
          jumpable: true, camBlock: false, tag: 'wood_fence'
        });
        extraInnerLandmarks.push({ x: f.x, z: f.z, r: 2.8 });
      }
    }
  }

  // 6. Intentional Warm Glowing Stone Toro Lanterns lining village terraces, bridge, winding avenues & inner biomes!
  const lanternSpots = [];
  const addLantern = (lx, lz, s = 1.0, checkRoad = false) => {
    const ly = terrainY(lx, lz);
    if (ly < WATER_Y + 0.35) return;
    if (checkRoad && samplePathMask(lx, lz) > 0.25) return;
    lanternSpots.push({ x: lx, y: ly, z: lz, yaw: Math.atan2(-lx, -lz), s });
  };
  // Framing Ryokan Staircase & Terrace
  for (const [lx, lz] of [
    [-5.8, -19.5], [5.8, -19.5], [-6.8, -36.5], [6.8, -36.5], [-14.2, -44.0], [14.2, -44.0],
    // Framing Mimi's Boutique Terrace & East Market Plaza
    [-25.5, -13.5], [-25.5, -2.5], [-38.5, -14.5], [22.0, 7.5], [22.0, 21.0], [41.5, 10.5],
    // Framing East Arched Bridge approaches
    [122.5, 2.0], [122.5, 10.0], [153.5, 2.0], [153.5, 10.0],
    // Scenic pairs flanking each of the 4 Grand Torii Passes
    [-106, -1.5], [-106, 13.5], [104, -1.5], [104, 13.5], [-7.5, 102], [7.5, 102], [-7.5, -102], [7.5, -102]
  ]) addLantern(lx, lz, 1.05, false);
  // Framing Meadow Waystone, Sakura Shrines, Lagoon Sunny/Waystone/Cabanas, Marsh Pip/Waystone/Cottages & Cavern Waystone/Arches
  for (const [lx, lz] of [
    // Bubblegum Meadow
    [-253, 2], [-241, 26], [-222, 29],
    [-324, -85], [-314, -76], [-332, -96], [-251, 35], [-239, 35],
    // Sunset Sparkle Lagoon
    [178, -16], [184, 3], [231, -22], [246, -15],
    [255, -28], [244, -24], [298, 66], [284, 68], [214, 18], [214, 27],
    // Neon Slime Marsh
    [-33, 243], [-15, 251], [-23, 224], [-2, 230],
    [-55, 242], [-55, 249], [42, 269], [46, 273], [24, 351], [31, 351],
    // Crystal Glow Cavern
    [16, -238], [38, -244], [13, -256], [31, -260], [6, -288], [24, -292], [-4, -337], [14, -341]
  ]) addLantern(lx, lz, 1.02, true);
  // Intentional roadside lantern pairs spacing smoothly along the 4 inner avenues!
  for (let rIdx = 0; rIdx < 4; rIdx++) {
    const pts = WORLD_LAYOUT.ROADS[rIdx].pts;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i - 1], [x1, z1] = pts[i];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const px = -dz / len, pz = dx / len;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      if (dist2(mx, mz, 0, 0) < 26 || Math.abs(mx - 138) < 18) continue;
      const side = (i % 2 === 0) ? 1 : -1;
      addLantern(mx + px * 6.8 * side, mz + pz * 6.8 * side, 0.96, true);
    }
  }
  mountInstancedWorldProp(scene, 'prop_stone_lantern', lanternSpots, {});
  for (const l of lanternSpots) {
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: l.x, z: l.z, r: 0.56 * l.s,
      baseY: l.y - 0.4, topY: l.y + 2.5 * l.s,
      jumpable: false, camBlock: false, tag: 'lantern'
    });
  }

  // 7. Lush Painted Pixar Hydrangea & Azalea Bushes framing terraces, plazas, shrines, cottages & sakura gardens!
  const bushRng = seeded(442026);
  const bushSpots = [];
  const canPlaceBush = (bx, bz) => {
    if (dist2(bx, bz, 0, 0) < 22 || dist2(bx, bz, -32, -10) < 10 || dist2(bx, bz, 0, -50) < 18) return false;
    if (dist2(bx, bz, WORLD_LAYOUT.BOSS.arenaX, WORLD_LAYOUT.BOSS.arenaZ) < 28) return false;
    if (isNearTravelRing(bx, bz, 1.5)) return false;
    if (samplePathMask(bx, bz) > 0.22) return false;
    const by = terrainY(bx, bz);
    if (by < WATER_Y + 0.55) return false;
    const b = biomeAt(bx, bz);
    if (b === 'cavern' || b === 'lagoon' || b === 'grotto' || b === 'boardwalk') return false;
    if (SQUISHIES.some(s => dist2(bx, bz, s.x, s.z) < 6.5)) return false;
    for (const lm of extraInnerLandmarks) {
      if (dist2(bx, bz, lm.x, lm.z) < Math.max(4.5, lm.r - 1.5)) return false;
    }
    for (const bd of BIOME_DEFS) {
      if (bd.waystone && dist2(bx, bz, bd.waystone[0], bd.waystone[1]) < 6.0) return false;
      if (bd.questBoard && dist2(bx, bz, bd.questBoard[0], bd.questBoard[1]) < 6.0) return false;
    }
    for (const npc of Object.values(WORLD_LAYOUT.NPCS || {})) {
      if (dist2(bx, bz, npc.x, npc.z) < 5.5) return false;
    }
    if (lanternSpots.some(l => dist2(bx, bz, l.x, l.z) < 2.6)) return false;
    return true;
  };
  for (const [bx, bz, bs] of [
    // Hub Spa Town terraces & plazas
    [-16.5, 11.5, 1.25], [16.8, 11.2, 1.25], [-18.5, -1.5, 1.2], [18.5, -2.5, 1.2],
    [-26.5, -16.5, 1.35], [-38.5, -15.0, 1.35], [-39.0, -4.5, 1.30], [-23.5, -14.5, 1.15],
    [-12.5, -22.5, 1.35], [12.5, -22.5, 1.35], [-15.5, -39.5, 1.40], [15.5, -39.5, 1.40],
    [28.5, 5.5, 1.25], [40.5, 6.5, 1.30], [38.5, 25.5, 1.25], [-19.5, 23.5, 1.25],
    [16.5, 25.5, 1.20], [-28.5, 14.5, 1.25], [26.5, -14.5, 1.30],
    // Meadow Sakura Shrines & Blossom Garden beds
    [-310, -84, 1.35], [-312, -74, 1.28], [-324, -76, 1.32], [-328, -88, 1.22],
    [-253, 45, 1.35], [-237, 45, 1.35], [-253, 39, 1.22], [-237, 39, 1.22],
    [-266, 31, 1.18], [-278, 37, 1.25], [-322, -52, 1.28], [-334, -60, 1.22],
    [-236, 26, 1.22], [-254, 19, 1.26], [-218, 30, 1.20],
    // Marsh Mushroom Cottages & Pip's Clearing
    [-68, 240, 1.35], [-68, 251, 1.28], [-58, 252, 1.24],
    [54, 261, 1.32], [53, 271, 1.26], [42, 260, 1.22],
    [34, 362, 1.30], [22, 362, 1.26], [34, 354, 1.22],
    [-40, 252, 1.24], [-18, 255, 1.20]
  ]) {
    const by = terrainY(bx, bz);
    if (by >= WATER_Y + 0.45 && samplePathMask(bx, bz) <= 0.25) {
      bushSpots.push({ x: bx, y: by, z: bz, yaw: bushRng() * TAU, s: bs });
    }
  }
  // Clustered hydrangea beds along Hub/Meadow/Marsh roadsides & valley hills (up to 320 total!)
  const bushHubAnchors = [
    [-160, 18], [-200, -4], [-265, -24], [-310, 20], [-365, -4], [-395, -52], [-450, 10], [-290, 68],
    [-50, 165], [35, 185], [-75, 290], [65, 315], [-25, 395], [15, 325],
    [-70, 58], [66, 54], [-72, -56], [70, -52]
  ];
  for (const [ax, az] of bushHubAnchors) {
    for (let k = 0; k < 5 && bushSpots.length < 320; k++) {
      const a = bushRng() * TAU, rad = 2.5 + bushRng() * 14.0;
      const bx = ax + Math.cos(a) * rad, bz = az + Math.sin(a) * rad;
      if (!canPlaceBush(bx, bz)) continue;
      if (bushSpots.some(o => dist2(bx, bz, o.x, o.z) < 2.8)) continue;
      bushSpots.push({ x: bx, y: terrainY(bx, bz), z: bz, yaw: bushRng() * TAU, s: 0.95 + bushRng() * 0.62 });
    }
  }
  for (let i = 0; i < 1600 && bushSpots.length < 320; i++) {
    const inner = i < 720;
    const bx = inner ? (bushRng() * 1160 - 580) : (bushRng() * 2120 - 1060);
    const bz = inner ? (bushRng() * 940 - 470) : (bushRng() * 1920 - 960);
    if (!canPlaceBush(bx, bz)) continue;
    if (bushSpots.some(o => dist2(bx, bz, o.x, o.z) < 3.2)) continue;
    bushSpots.push({ x: bx, y: terrainY(bx, bz), z: bz, yaw: bushRng() * TAU, s: 0.95 + bushRng() * 0.65 });
  }
  mountPaintedHydrangeaBushes(scene, bushSpots);
  for (const b of bushSpots) {
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: b.x, z: b.z, r: 1.05 * b.s,
      baseY: b.y - 0.3, topY: b.y + 1.05 * b.s,
      jumpable: true, camBlock: false, tag: 'bush'
    });
  }

  // Register East River Arched Bridge side-curb rails
  const ebCfg = WORLD_LAYOUT.EAST_BRIDGE;
  for (const rz of [ebCfg.z - ebCfg.halfW, ebCfg.z + ebCfg.halfW]) {
    appRef.Collision?.registerStatic?.({
      kind: 'obb', x: ebCfg.x, z: rz, hx: ebCfg.halfLen, hz: 0.25, yaw: 0,
      baseY: -0.4, topY: 1.56, jumpable: true, camBlock: false, tag: 'bridge_rail'
    });
  }

  // Register Mimi's 8 gazebo perimeter posts at WORLD_LAYOUT.MIMI_PAVILION
  const mpCfg = WORLD_LAYOUT.MIMI_PAVILION;
  const mimiBaseY = terrainY(mpCfg.x, mpCfg.z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8 + (mpCfg.yaw || 0);
    const px = mpCfg.x + Math.sin(a) * 4.15;
    const pz = mpCfg.z + Math.cos(a) * 4.15;
    appRef.Collision?.registerStatic?.({
      kind: 'circle', x: px, z: pz, r: 0.30,
      baseY: mimiBaseY - 0.5, topY: mimiBaseY + 3.8,
      jumpable: false, camBlock: true, tag: 'mimi_post'
    });
    worldObstacles.push({ x: px, z: pz, r: 0.45 });
  }

  // Golden Sky-Beam Beacon & Sing Wave Ring
  beaconGroup = new THREE.Group();
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.72, 30, 24, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uTime: windUniforms.uTime },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float edge = pow(abs(dot(N, V)), 1.55);
          float vFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 25.1327 + vUv.y * 8.0 - uTime * 3.0);
          float core = edge * vFade * shimmer;
          vec3 col = mix(vec3(1.35, 0.82, 0.16), vec3(0.95, 0.72, 0.28), vUv.y);
          gl_FragColor = vec4(col * core * 0.22, 1.0);
        }
      `
    })
  );
  beaconBeam.position.y = 15;
  beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.036, 10, 40),
    new THREE.MeshBasicMaterial({ color: '#ffe082', transparent: true, opacity: 0.62, depthWrite: false })
  );
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.18;
  beaconGroup.add(beaconBeam, beaconRing);
  scene.add(beaconGroup);

  singRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.0, 48),
    new THREE.MeshBasicMaterial({ color: '#ff70a6', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  );
  singRingMesh.rotation.x = -Math.PI / 2;
  singRingMesh.renderOrder = 4;
  scene.add(singRingMesh);

  singEchoMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.64, 48),
    new THREE.MeshBasicMaterial({ color: '#72efdd', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  );
  singEchoMesh.rotation.x = -Math.PI / 2;
  singEchoMesh.renderOrder = 4;
  scene.add(singEchoMesh);

  slamRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.0, 40),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  );
  slamRingMesh.rotation.x = -Math.PI / 2;
  slamRingMesh.renderOrder = 4;
  scene.add(slamRingMesh);

  airTargetMat = new THREE.MeshBasicMaterial({ color: '#72efdd', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  airTargetMesh = new THREE.Group();
  const airOuter = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.80, 32), airTargetMat);
  airOuter.rotation.x = -Math.PI / 2;
  const airInner = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), airTargetMat);
  airInner.rotation.x = -Math.PI / 2;
  airOuter.renderOrder = airInner.renderOrder = 3;
  airTargetMesh.add(airOuter, airInner);
  airTargetMesh.visible = false;
  scene.add(airTargetMesh);

  waterRippleMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.08, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#caf0f8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })
  );
  waterRippleMesh.renderOrder = 3;
  waterRippleMesh.visible = false;
  scene.add(waterRippleMesh);

  dynamicGroup = new THREE.Group();
  scene.add(dynamicGroup);

  staticReflectionSkips.push(beaconBeam, beaconRing, singRingMesh, singEchoMesh, slamRingMesh, airTargetMesh, waterRippleMesh);

  appRef.World.beaconGroup = beaconGroup;
  appRef.World.beaconRing = beaconRing;
  appRef.World.singRingMesh = singRingMesh;
  appRef.World.singEchoMesh = singEchoMesh;
  appRef.World.slamRingMesh = slamRingMesh;
  appRef.World.airTargetMesh = airTargetMesh;
  appRef.World.airTargetMat = airTargetMat;
  appRef.World.waterRippleMesh = waterRippleMesh;
  appRef.World.dynamicGroup = dynamicGroup;
  appRef.World.cameraObstacles = worldObstacles;
  appRef.initWorld = initWorld;
}

function isNearInnerLandmark(x, z, pad = 7.5) {
  if (dist2(x, z, 0, 0) < 28) return true;
  if (dist2(x, z, WORLD_LAYOUT.RYOKAN.x, WORLD_LAYOUT.RYOKAN.z) < 20) return true;
  if (dist2(x, z, WORLD_LAYOUT.MIMI_PAVILION.x, WORLD_LAYOUT.MIMI_PAVILION.z) < 12) return true;
  if (dist2(x, z, WORLD_LAYOUT.TEA_STALL.x, WORLD_LAYOUT.TEA_STALL.z) < 8) return true;
  if (dist2(x, z, WORLD_LAYOUT.BOSS.arenaX, WORLD_LAYOUT.BOSS.arenaZ) < 30) return true;
  for (const ar of WORLD_LAYOUT.TORII_ARCHES) if (dist2(x, z, ar.x, ar.z) < 11) return true;
  for (let i = 0; i < BIOME_DEFS.length; i++) {
    const b = BIOME_DEFS[i];
    if (b.waystone && dist2(x, z, b.waystone[0], b.waystone[1]) < pad) return true;
    if (b.questBoard && dist2(x, z, b.questBoard[0], b.questBoard[1]) < pad) return true;
  }
  for (let i = 0; i < GOLDEN_CHEST_SPOTS.length; i++) {
    const ch = GOLDEN_CHEST_SPOTS[i];
    if (dist2(x, z, ch.x, ch.z) < 7.0) return true;
  }
  for (const val of Object.values(ARCADE_SPOTS || {})) {
    if (!val) continue;
    if (typeof val.x === 'number' && typeof val.z === 'number') {
      if (dist2(x, z, val.x, val.z) < 7.0) return true;
    } else if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i++) {
        const it = val[i];
        if (it && typeof it.x === 'number' && dist2(x, z, it.x, it.z) < 7.0) return true;
      }
    }
  }
  for (const bp of ARCADE_SPOTS?.puzzles?.buried || []) {
    if (dist2(x, z, bp.x, bp.z) < 5.5) return true;
  }
  for (const npc of Object.values(WORLD_LAYOUT.NPCS || {})) {
    if (dist2(x, z, npc.x, npc.z) < 7.0) return true;
  }
  for (const tt of WORLD_LAYOUT.TOTEMS || []) {
    if (dist2(x, z, tt.x, tt.z) < 7.5) return true;
  }
  for (const hw of WORLD_LAYOUT.HIGHWAYS || []) {
    if (dist2(x, z, hw.hub[0], hw.hub[1]) < 6.5 || dist2(x, z, hw.out[0], hw.out[1]) < 6.5) return true;
  }
  for (const sl of WORLD_LAYOUT.SLIMES || []) {
    if (dist2(x, z, sl.x, sl.z) < 6.2) return true;
  }
  for (let i = 0; i < extraInnerLandmarks.length; i++) {
    const lm = extraInnerLandmarks[i];
    if (dist2(x, z, lm.x, lm.z) < lm.r) return true;
  }
  return false;
}

// ============================================================================
// BIOME TREES, CRYSTALS, MUSHROOMS, GRASS, FLOWERS, CLOVER, PEBBLES & WILDLIFE
// ============================================================================
export function buildLivingWorld(scene = _scene, appRef = _app, heightTex = _heightTex) {
  const rng = seeded(202611);
  const tex = ensurePBRTextures();
  const colApi = appRef.Collision;
  const sakuraPos = [], palmPos = [], shroomPos = [], crystalPos = [], hubPinePos = [];
  const dummy = new THREE.Object3D();

  // A. Intentional Hub Spa Village & Sheltering Caldera Rim Botanical Composition!
  // Curated sakura trees framing the Hot Spring Valley, Ryokan flanks & Mimi's Garden Terrace
  for (const [sx, sz, ss] of [
    [-25, 10, 1.25], [-42, -2, 1.32], [-38, -22, 1.28], [-22, -26, 1.18],
    [24, -22, 1.26], [38, -12, 1.32], [44, 6, 1.22], [32, 32, 1.20],
    [-26, 34, 1.28], [-16, 44, 1.22], [18, 44, 1.18], [-58, -16, 1.38],
    [56, -18, 1.35], [-52, 38, 1.30], [52, 34, 1.28], [-26, -54, 1.40], [26, -54, 1.40]
  ]) {
    sakuraPos.push({ x: sx, z: sz, s: ss });
  }
  // Lush pine & sakura crown along the Hub Caldera Rim hills (creates rich Spirited-Away skyline!)
  for (let i = 0; i < 160; i++) {
    const ang = (i / 160) * TAU + (rng() - 0.5) * 0.04;
    const rad = 84 + rng() * 76;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (samplePathMask(x, z) > 0.12) continue;
    if (isNearInnerLandmark(x, z, 9.5)) continue;
    if (isNearTravelRing(x, z, 2.5)) continue;
    if (SQUISHIES.some(s => dist2(x, z, s.x, s.z) < 10)) continue;
    const gy = terrainY(x, z);
    if (gy < WATER_Y + 0.8) continue;
    const s = 1.05 + rng() * 0.72;
    if (i % 3 === 0) sakuraPos.push({ x, z, s });
    else hubPinePos.push({ x, z, y: gy, s: s * 1.18, yaw: rng() * TAU });
  }
  // Intentional Blossom Avenue sakura tunnels lining Meadow Road (ROADS[0])!
  const canPlaceProp = (x, z, minWater = 0.55, maxPath = 0.16, lmPad = 8.5, sqPad = 9.5) => {
    if (dist2(x, z, 0, 0) < 80) return false;
    if (samplePathMask(x, z) > maxPath) return false;
    if (terrainY(x, z) < WATER_Y + minWater) return false;
    if (isNearInnerLandmark(x, z, lmPad)) return false;
    if (isNearTravelRing(x, z, 2.0)) return false;
    if (SQUISHIES.some(s => dist2(x, z, s.x, s.z) < sqPad)) return false;
    return true;
  };
  const tooClose = (list, x, z, minD) => {
    for (let i = 0; i < list.length; i++) {
      if (dist2(x, z, list[i].x, list[i].z) < minD) return true;
    }
    return false;
  };
  {
    const mPts = WORLD_LAYOUT.ROADS[0].pts;
    for (let seg = 2; seg < mPts.length - 1; seg++) {
      const [x0, z0] = mPts[seg], [x1, z1] = mPts[seg + 1];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len;
      const count = Math.max(2, Math.floor(len / 15));
      for (let k = 0; k < count; k++) {
        const f = (k + 0.5) / count;
        for (const side of [-1, 1]) {
          const off = 11.8 + rng() * 5.2;
          const x = x0 + dx * f + nx * side * off;
          const z = z0 + dz * f + nz * side * off;
          if (!canPlaceProp(x, z, 0.55, 0.18, 8.0, 9.5)) continue;
          if (biomeAt(x, z) !== 'meadow' || tooClose(sakuraPos, x, z, 6.2)) continue;
          sakuraPos.push({ x, z, s: 1.05 + rng() * 0.52 });
        }
      }
    }
    // Curated Sakura Rings framing Heart Island Lake & both Meadow Sakura Shrines!
    for (const [cx, cz, rMin, rMax, n] of [
      [-355, -115, 30, 46, 22], // Heart Island Lake blossom rim
      [-318, -82,  11, 22, 10], // Lake Shrine blossom backdrop
      [-245, 42,   11, 24, 10]  // Waystone Garden Shrine grove
    ]) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + (rng() - 0.5) * 0.25;
        const rad = rMin + rng() * (rMax - rMin);
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if (!canPlaceProp(x, z, 0.55, 0.18, 8.0, 9.0)) continue;
        if (biomeAt(x, z) !== 'meadow' || tooClose(sakuraPos, x, z, 5.8)) continue;
        sakuraPos.push({ x, z, s: 1.02 + rng() * 0.58 });
      }
    }
  }

  // B. Curated Coastal, Marsh & Canyon Landmark Framing Groves!
  // Sunset Sparkle Lagoon: lush palm clusters framing the 3 Beach Cabanas, Sunny's Cove & Golden Crescent Bay
  for (const [cx, cz, rMin, rMax, n] of [
    [248, -32, 10, 22, 10], // Cabana 1 oasis
    [292, 72,  10, 22, 10], // Cabana 2 oasis
    [208, 22,  10, 22, 10], // Cabana 3 oasis
    [185, -8,  10, 24, 10], // Sunny's camp & East Bridge landing
    [342, 18,  52, 72, 26], // Golden Crescent Bay shoreline palms
    [388, 28,  10, 18, 6]   // Sunset Island palms
  ]) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + (rng() - 0.5) * 0.28;
      const rad = rMin + rng() * (rMax - rMin);
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      if (!canPlaceProp(x, z, 0.42, 0.18, 7.5, 8.5)) continue;
      if (biomeAt(x, z) !== 'lagoon' || tooClose(palmPos, x, z, 5.2)) continue;
      palmPos.push({ x, z, s: 0.96 + rng() * 0.62 });
    }
  }
  // Neon Slime Marsh: fairytale bioluminescent mushroom rings around all 3 Mushroom Cottages & Pip's Clearing
  for (const [cx, cz, rMin, rMax, n] of [
    [-62, 245, 9, 22, 14], // Cottage 1 fairytale ring
    [48,  265, 9, 22, 14], // Cottage 2 fairytale ring
    [28,  358, 9, 22, 14], // Cottage 3 fairytale ring
    [-24, 245, 11, 24, 10] // Pip's luminous marsh clearing
  ]) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + (rng() - 0.5) * 0.25;
      const rad = rMin + rng() * (rMax - rMin);
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      if (!canPlaceProp(x, z, 0.42, 0.18, 7.0, 8.5)) continue;
      if (biomeAt(x, z) !== 'marsh' || tooClose(shroomPos, x, z, 4.6)) continue;
      shroomPos.push({ x, z, s: 0.78 + rng() * 0.44 });
    }
  }
  // Crystal Glow Cavern: crystalline outcrops flanking the 3 Crystal Arches, Cavern Waystone & Chimes Shore
  for (const [cx, cz, rMin, rMax, n] of [
    [22.0, -257.5, 10, 22, 12], // Crystal Arch 1 outcrops
    [15.0, -290.0, 10, 22, 12], // Crystal Arch 2 outcrops
    [5.0,  -339.0, 10, 22, 12], // Crystal Arch 3 outcrops
    [26.0, -240.0, 11, 24, 10], // Cavern Waystone prism garden
    [-74.0, -264.0, 28, 42, 16] // Chimes Island lagoon rim
  ]) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + (rng() - 0.5) * 0.25;
      const rad = rMin + rng() * (rMax - rMin);
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      if (!canPlaceProp(x, z, 0.45, 0.18, 7.5, 9.0)) continue;
      if (biomeAt(x, z) !== 'cavern' || tooClose(crystalPos, x, z, 5.2)) continue;
      crystalPos.push({ x, z, s: 0.95 + rng() * 0.68 });
    }
  }

  // C. Organic Clustered Inner-Biome Groves (Meadow ~360 Sakura, Lagoon ~220 Palms, Marsh ~220 Shrooms, Cavern ~200 Crystals!)
  const populateBiomeGrove = (targetBiome, list, targetCount, bounds, groveCount, minSpace, scaleFn) => {
    const [xMin, xMax, zMin, zMax] = bounds;
    // First create lush multi-tree organic grove clusters so biomes have rich groves & sunny clearings!
    for (let g = 0; g < groveCount && list.length < targetCount; g++) {
      let gx = 0, gz = 0, found = false;
      for (let t = 0; t < 24; t++) {
        const cx = xMin + rng() * (xMax - xMin);
        const cz = zMin + rng() * (zMax - zMin);
        if (biomeAt(cx, cz) === targetBiome && terrainY(cx, cz) > WATER_Y + 0.5 && samplePathMask(cx, cz) < 0.15) {
          gx = cx; gz = cz; found = true; break;
        }
      }
      if (!found) continue;
      const perGrove = Math.min(14, targetCount - list.length);
      for (let k = 0; k < perGrove * 3 && list.length < targetCount; k++) {
        const a = rng() * TAU, rad = 4.0 + Math.pow(rng(), 0.72) * 38.0;
        const x = gx + Math.cos(a) * rad, z = gz + Math.sin(a) * rad;
        if (biomeAt(x, z) !== targetBiome) continue;
        if (!canPlaceProp(x, z, 0.45, 0.16, 8.2, 9.2)) continue;
        if (tooClose(list, x, z, minSpace)) continue;
        list.push({ x, z, s: scaleFn() });
      }
    }
    // Fill any remaining budget cleanly across the biome's dry terrain
    for (let i = 0; i < 1800 && list.length < targetCount; i++) {
      const x = xMin + rng() * (xMax - xMin);
      const z = zMin + rng() * (zMax - zMin);
      if (biomeAt(x, z) !== targetBiome) continue;
      if (!canPlaceProp(x, z, 0.45, 0.16, 8.2, 9.2)) continue;
      if (tooClose(list, x, z, minSpace)) continue;
      list.push({ x, z, s: scaleFn() });
    }
  };
  populateBiomeGrove('meadow', sakuraPos, 360, [-610, -165, -335, 315], 18, 5.6, () => 0.92 + rng() * 0.66);
  populateBiomeGrove('lagoon', palmPos,   220, [130, 650, -340, 330],   14, 5.0, () => 0.92 + rng() * 0.66);
  populateBiomeGrove('marsh',  shroomPos, 220, [-300, 290, 115, 465],   14, 4.6, () => 0.76 + rng() * 0.42);
  populateBiomeGrove('cavern', crystalPos, 200, [-320, 330, -485, -150], 14, 5.2, () => 0.92 + rng() * 0.68);
  if (hubPinePos.length) {
    mountInstancedWorldProp(scene, 'prop_pine_tree', hubPinePos, { yOffset: -0.26, windSway: 0.10 });
    hubPinePos.forEach(p => {
      colApi?.registerStatic?.({
        kind: 'circle', x: p.x, z: p.z, r: 0.72 * p.s,
        baseY: p.y - 0.5, topY: p.y + 6.5 * p.s, jumpable: false, camBlock: true, tag: 'caldera_pine'
      });
    });
  }
  sakuraPos.forEach(p => {
    const gy = terrainY(p.x, p.z);
    worldObstacles.push({ x: p.x, z: p.z, r: 0.9 * p.s });
    colApi?.registerStatic?.({
      kind: 'circle', x: p.x, z: p.z, r: 0.72 * p.s,
      baseY: gy - 0.5, topY: gy + 5.2 * p.s,
      jumpable: false, camBlock: true, tag: 'sakura_trunk'
    });
  });
  palmPos.forEach(p => {
    const gy = terrainY(p.x, p.z);
    worldObstacles.push({ x: p.x, z: p.z, r: 0.65 * p.s });
    colApi?.registerStatic?.({
      kind: 'circle', x: p.x, z: p.z, r: 0.48 * p.s,
      baseY: gy - 0.5, topY: gy + 5.4 * p.s,
      jumpable: false, camBlock: true, tag: 'palm_trunk'
    });
  });
  shroomPos.forEach(p => {
    const gy = terrainY(p.x, p.z);
    worldObstacles.push({ x: p.x, z: p.z, r: 0.62 * p.s });
    colApi?.registerStatic?.({
      kind: 'circle', x: p.x, z: p.z, r: 0.48 * p.s,
      baseY: gy - 0.5, topY: gy + 2.35 * p.s,
      jumpable: false, camBlock: true, tag: 'marsh_stem'
    });
    colApi?.registerStatic?.({
      kind: 'circle', x: p.x, z: p.z, r: 1.98 * p.s,
      baseY: gy + 2.25 * p.s, topY: gy + 3.05 * p.s,
      jumpable: true, bounceVy: 12, camBlock: false, tag: 'marsh_cap'
    });
  });
  crystalPos.forEach(p => {
    const gy = terrainY(p.x, p.z);
    worldObstacles.push({ x: p.x, z: p.z, r: 1.1 * p.s });
    colApi?.registerStatic?.({
      kind: 'circle', x: p.x, z: p.z, r: 1.05 * p.s,
      baseY: gy - 0.5, topY: gy + 3.8 * p.s,
      jumpable: false, camBlock: true, tag: 'cavern_crystal'
    });
  });

  // 1. SAKURA TREES (Curved/Tapered Root-Flared Bark + Normal-Bent SSS Blossom Cards + Petals)
  if (sakuraPos.length) {
    const trkMat = new THREE.MeshStandardMaterial({
      map: tex.barkDiff,
      normalMap: tex.barkNor,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: '#dfb8a8',
      roughness: 0.90
    });
    const trk = new THREE.InstancedMesh(makeSakuraTrunkGeo(), trkMat, sakuraPos.length);
    trk.castShadow = true;
    trk.receiveShadow = true;

    const cardsPerTree = 18;
    const totalCards = sakuraPos.length * cardsPerTree;
    const cardGeo = makeSakuraCardGeo();
    const canopyCenters = new Float32Array(totalCards * 3);
    cardGeo.setAttribute('aCanopyCenter', new THREE.InstancedBufferAttribute(canopyCenters, 3));

    const leafMat = new THREE.MeshStandardMaterial({
      map: makeLeafClusterTex(),
      color: '#ffd0de',
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62
    });
    leafMat.customProgramCacheKey = () => 'sakura_blossom_sss_v1';
    leafMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.vertexShader = `
        uniform float uTime;
        attribute vec3 aCanopyCenter;
        varying vec3 vCanopyOutV;
        varying vec3 vSunDirV;
      ` + shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wpCardPre = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
           transformed.x += sin(uTime * 1.7 + wpCardPre.x * 0.35 + wpCardPre.z * 0.25) * 0.14;
           transformed.z += cos(uTime * 1.45 + wpCardPre.z * 0.35) * 0.10;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
           vec3 wpCard = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
           vec3 outVec = wpCard - aCanopyCenter;
           float outLen = length(outVec);
           vec3 outWorld = outLen > 0.0001 ? outVec / outLen : vec3(0.0, 1.0, 0.0);
           outWorld = normalize(mix(outWorld, vec3(0.0, 1.0, 0.0), 0.24));
           vCanopyOutV = normalize((viewMatrix * vec4(outWorld, 0.0)).xyz);
           vSunDirV = normalize((viewMatrix * vec4(normalize(vec3(55.0, 85.0, 45.0)), 0.0)).xyz);`
        );
      shader.fragmentShader = `
        varying vec3 vCanopyOutV;
        varying vec3 vSunDirV;
      ` + shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           float cLen = length(vCanopyOutV);
           if (cLen > 0.0001) {
             normal = normalize(mix(normal, vCanopyOutV / cLen, 0.78));
           }`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 blView = normalize(vViewPosition);
           float backSSS = pow(max(dot(blView, -vSunDirV), 0.0), 3.0) * 0.44 + max(dot(-normal, vSunDirV), 0.0) * 0.22;
           totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.86) * backSSS * 0.22;`
        );
    };

    const leafCards = new THREE.InstancedMesh(cardGeo, leafMat, totalCards);
    leafCards.castShadow = true;
    leafCards.receiveShadow = true;

    const canopyTints = ['#ffb3c6', '#ffc8dd', '#ffd6e5', '#ff9ebb'];
    const sakuraGlbPlacements = [];
    sakuraPos.forEach((p, i) => {
      const y = terrainY(p.x, p.z);
      const yaw = rng() * TAU;
      sakuraGlbPlacements.push({ x: p.x, y, z: p.z, yaw, s: p.s * 1.06 });
      dummy.position.set(p.x, y, p.z);
      dummy.scale.setScalar(p.s);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      trk.setMatrixAt(i, dummy.matrix);

      const cx = p.x + Math.cos(yaw) * 0.16 * p.s;
      const cy = y + 3.9 * p.s;
      const cz = p.z - Math.sin(yaw) * 0.16 * p.s;

      for (let c = 0; c < cardsPerTree; c++) {
        const idx = i * cardsPerTree + c;
        const ring = c < 6 ? 0.55 : (c < 14 ? 1.55 : 2.1);
        const a = (c / cardsPerTree) * TAU * 2.1 + rng() * 0.45;
        const elev = c < 6 ? (0.85 + rng() * 0.6) : (c < 14 ? (0.1 + rng() * 0.85) : (-0.35 + rng() * 0.6));
        dummy.position.set(
          cx + Math.cos(a) * ring * p.s,
          cy + elev * p.s,
          cz + Math.sin(a) * ring * p.s
        );
        dummy.rotation.set(rand(-0.45, 0.45), a + rng() * 0.8, rand(-0.35, 0.35));
        dummy.scale.setScalar(p.s * (0.78 + rng() * 0.42));
        dummy.updateMatrix();
        leafCards.setMatrixAt(idx, dummy.matrix);
        canopyCenters[idx * 3] = cx;
        canopyCenters[idx * 3 + 1] = cy - 0.35 * p.s;
        canopyCenters[idx * 3 + 2] = cz;
        leafCards.setColorAt(idx, _tmpCol.set(canopyTints[c % canopyTints.length]).offsetHSL(rand(-0.015, 0.015), 0, rand(-0.04, 0.05)));
      }
    });
    trk.instanceMatrix.needsUpdate = true;
    trk.computeBoundingSphere();
    leafCards.instanceMatrix.needsUpdate = true;
    if (leafCards.instanceColor) leafCards.instanceColor.needsUpdate = true;
    leafCards.computeBoundingSphere();
    scene.add(trk, leafCards);
    mountInstancedWorldProp(scene, 'prop_sakura_tree', sakuraGlbPlacements, {
      yOffset: -0.26,
      windSway: 0.14,
      fallbackMeshes: [trk, leafCards]
    });

    // Falling Sakura Petals (THREE.Points, 1 call, 420 petals)
    petalMax = 420;
    petalGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(petalMax * 3);
    const pSeed = new Float32Array(petalMax * 4);
    const pCol = new Float32Array(petalMax * 3);
    const petalPalette = ['#ffb3c6', '#ffc8dd', '#ffd6e5', '#ffe5ec'].map(c => new THREE.Color(c));
    for (let i = 0; i < petalMax; i++) {
      const tr = sakuraPos[i % sakuraPos.length];
      const ty = terrainY(tr.x, tr.z);
      const a = rng() * TAU, rad = 0.6 + rng() * 3.4 * tr.s;
      pPos[i * 3] = tr.x + Math.cos(a) * rad;
      pPos[i * 3 + 1] = ty + 0.3;
      pPos[i * 3 + 2] = tr.z + Math.sin(a) * rad;
      pSeed[i * 4] = rng();
      pSeed[i * 4 + 1] = 0.09 + rng() * 0.08;
      pSeed[i * 4 + 2] = (3.8 + rng() * 1.4) * tr.s;
      pSeed[i * 4 + 3] = 0.65 + rng() * 0.65;
      const pc = petalPalette[i % petalPalette.length];
      pCol[i * 3] = pc.r; pCol[i * 3 + 1] = pc.g; pCol[i * 3 + 2] = pc.b;
    }
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    petalGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
    petalGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

    const petalMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: true,
        vertexColors: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          { uTime: windUniforms.uTime, uMap: { value: null } }
        ]),
        vertexShader: `
          #include <fog_pars_vertex>
          uniform float uTime;
          attribute vec4 aSeed;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vRot;
          void main() {
            vColor = color;
            float life = fract(aSeed.x + uTime * aSeed.y);
            vec3 p = position;
            p.y += (1.0 - life) * aSeed.z;
            float spiral = life * 6.2831853 + aSeed.x * 18.0;
            p.x += sin(uTime * 1.4 + spiral) * 0.85 * life + life * 1.2;
            p.z += cos(uTime * 1.2 - spiral) * 0.75 * life;
            vAlpha = smoothstep(0.0, 0.14, life) * smoothstep(1.0, 0.78, life) * 0.92;
            vRot = uTime * 2.4 + aSeed.x * 12.0;
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = aSeed.w * (135.0 / max(-mvPosition.z, 1.0));
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: `
          #include <fog_pars_fragment>
          uniform sampler2D uMap;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vRot;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float c = cos(vRot), s = sin(vRot);
            uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
            vec4 tex = texture2D(uMap, clamp(uv, 0.0, 1.0));
            float a = tex.a * vAlpha;
            if (a < 0.04) discard;
            gl_FragColor = vec4(tex.rgb * vColor, a);
            #include <fog_fragment>
          }
        `
      });
    bindSafeImageUniform(petalMat.uniforms.uMap, './assets/capy/textures/vfx_petal.png');
    petalPoints = new THREE.Points(petalGeo, petalMat);
    petalPoints.frustumCulled = false;
    petalPoints.renderOrder = 3;
    scene.add(petalPoints);
  }

  // 2. PALM TREES (Curved Ring-Segmented Bark Trunk + Coconuts + 9 Arched V-Folded Fronds)
  if (palmPos.length) {
    const palmTrunkGeo = makeCurvedTube(
      [[0, -0.25, 0], [0.22, 1.4, 0.08], [0.62, 3.2, 0.22], [0.92, 5.15, 0.34]],
      0.42, 0.20, 8, 12, true, 26
    );
    const palmBarkMat = new THREE.MeshStandardMaterial({
      map: tex.barkDiff,
      normalMap: tex.barkNor,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: '#d9b18e',
      roughness: 0.88
    });
    const palmTrk = new THREE.InstancedMesh(palmTrunkGeo, palmBarkMat, palmPos.length);
    palmTrk.castShadow = true;
    palmTrk.receiveShadow = true;

    const cocoGeo = new THREE.SphereGeometry(0.24, 8, 6);
    cocoGeo.scale(1.0, 1.15, 1.0);
    const cocoInst = new THREE.InstancedMesh(
      cocoGeo,
      new THREE.MeshStandardMaterial({ color: '#7f4f24', roughness: 0.68 }),
      palmPos.length * 3
    );
    cocoInst.castShadow = true;

    const frondGeo = makePalmFrondGeo();
    const frondMat = new THREE.MeshStandardMaterial({
      map: makePalmFrondTex(),
      color: '#5ec98c',
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62
    });
    frondMat.customProgramCacheKey = () => 'palm_frond_wind_v1';
    frondMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.vertexShader = `
        uniform float uTime;
        varying vec3 vFrondNormV;
      ` + shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wpFrond = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
           float ft = clamp(position.z / 3.65, 0.0, 1.0);
           float fSway = sin(uTime * 1.95 + wpFrond.x * 0.28 + wpFrond.z * 0.24) * 0.24 * ft * ft;
           transformed.y += fSway;
           transformed.x += cos(uTime * 1.6 + wpFrond.z * 0.3) * 0.10 * ft * ft;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
           vec3 fNormW = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
           float fnL = length(fNormW);
           fNormW = fnL > 0.0001 ? fNormW / fnL : vec3(0.0, 1.0, 0.0);
           fNormW = normalize(mix(fNormW, vec3(0.0, 1.0, 0.0), 0.38));
           vFrondNormV = normalize((viewMatrix * vec4(fNormW, 0.0)).xyz);`
        );
      shader.fragmentShader = `varying vec3 vFrondNormV;\n` + shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         float fnLen = length(vFrondNormV);
         if (fnLen > 0.0001) normal = vFrondNormV / fnLen;`
      );
    };

    const frondsPerPalm = 9;
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmPos.length * frondsPerPalm);
    fronds.castShadow = true;
    fronds.receiveShadow = true;

    const frondTints = ['#5fd18e', '#76dc85', '#4ec492'];
    const palmGlbPlacements = [];
    palmPos.forEach((p, i) => {
      const y = terrainY(p.x, p.z);
      const yaw = rng() * TAU;
      palmGlbPlacements.push({ x: p.x, y, z: p.z, yaw, s: p.s * 1.05 });
      dummy.position.set(p.x, y, p.z);
      dummy.scale.setScalar(p.s);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      palmTrk.setMatrixAt(i, dummy.matrix);

      // Crown position in world space (rotated trunk tip [0.92, 5.15, 0.34])
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const crX = p.x + (0.92 * cosY + 0.34 * sinY) * p.s;
      const crY = y + 5.10 * p.s;
      const crZ = p.z + (-0.92 * sinY + 0.34 * cosY) * p.s;

      for (let c = 0; c < 3; c++) {
        const ca = (c / 3) * TAU + yaw;
        dummy.position.set(crX + Math.cos(ca) * 0.24 * p.s, crY - 0.22 * p.s, crZ + Math.sin(ca) * 0.24 * p.s);
        dummy.rotation.set(0.2, ca, 0.2);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        cocoInst.setMatrixAt(i * 3 + c, dummy.matrix);
      }
      for (let f = 0; f < frondsPerPalm; f++) {
        const idx = i * frondsPerPalm + f;
        const fa = (f / frondsPerPalm) * TAU + yaw + (f % 2) * 0.14;
        const pitch = f % 3 === 0 ? -0.28 : 0.08;
        dummy.position.set(crX, crY, crZ);
        dummy.rotation.set(pitch, fa, 0);
        dummy.scale.setScalar(p.s * (f % 3 === 0 ? 0.85 : 1.02));
        dummy.updateMatrix();
        fronds.setMatrixAt(idx, dummy.matrix);
        fronds.setColorAt(idx, _tmpCol.set(frondTints[f % frondTints.length]));
      }
    });
    palmTrk.instanceMatrix.needsUpdate = true;
    palmTrk.computeBoundingSphere();
    cocoInst.instanceMatrix.needsUpdate = true;
    cocoInst.computeBoundingSphere();
    fronds.instanceMatrix.needsUpdate = true;
    if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
    fronds.computeBoundingSphere();
    scene.add(palmTrk, cocoInst, fronds);
    staticReflectionSkips.push(cocoInst);
    mountInstancedWorldProp(scene, 'prop_palm_tree', palmGlbPlacements, {
      yOffset: -0.24,
      windSway: 0.16,
      fallbackMeshes: [palmTrk, cocoInst, fronds]
    });
  }

  // 3. BIOLUMINESCENT MARSH MUSHROOMS (1 InstancedMesh, glowing underside gills + satin pastel cap)
  if (shroomPos.length) {
    const shroomGeo = makeMushroomGeo();
    const shroomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.02
    });
    shroomMat.customProgramCacheKey = () => 'marsh_shroom_gills_v1';
    shroomMat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        attribute float aGillMask;
        varying float vGillMask;
      ` + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vGillMask = aGillMask;`
      );
      shader.fragmentShader = `varying float vGillMask;\n` + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance = vColor.rgb * (vGillMask > 0.5 ? 0.38 : 0.02);`
      );
    };
    shroomInst = new THREE.InstancedMesh(shroomGeo, shroomMat, shroomPos.length);
    shroomInst.castShadow = true;
    shroomInst.receiveShadow = true;
    const shroomGlbPlacements = [];
    shroomPos.forEach((p, i) => {
      const sy = terrainY(p.x, p.z);
      const yaw = rng() * TAU;
      const rx = rand(-0.08, 0.08), rz = rand(-0.08, 0.08);
      shroomGlbPlacements.push({ x: p.x, y: sy, z: p.z, yaw, rotX: rx, rotZ: rz, s: p.s * 1.06 });
      dummy.position.set(p.x, sy, p.z);
      dummy.scale.setScalar(p.s);
      dummy.rotation.set(rx, yaw, rz);
      dummy.updateMatrix();
      shroomInst.setMatrixAt(i, dummy.matrix);
    });
    shroomInst.instanceMatrix.needsUpdate = true;
    shroomInst.computeBoundingSphere();
    scene.add(shroomInst);
    mountInstancedWorldProp(scene, 'prop_mushroom', shroomGlbPlacements, {
      emissive: '#ff9ebb', emissiveIntensity: 0.08,
      fallbackMeshes: [shroomInst]
    });
  }

  // 4. CAVERN CRYSTALS (Iridescent Fresnel Quartz — transmission=0 avoids hidden 2nd opaque pass!)
  if (crystalPos.length) {
    const crystalGeo = makeCrystalClusterGeo();
    crystalMat = new THREE.MeshPhysicalMaterial({
      color: '#72efdd',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.20,
      roughness: 0.34,
      metalness: 0.04,
      transmission: 0,
      envMapIntensity: 0.65,
      iridescence: 0.45,
      iridescenceIOR: 1.35,
      clearcoat: 0.28
    });
    crystalMat.customProgramCacheKey = () => 'cavern_crystal_fresnel_v2';
    crystalMat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        varying vec3 vCryNormalV;
      ` + shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vCryNormalV = normalize(normalMatrix * objectNormal);`
      );
      shader.fragmentShader = `
        varying vec3 vCryNormalV;
      ` + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 cView = normalize(vViewPosition);
         float cFresnel = pow(1.0 - max(dot(normalize(vCryNormalV), cView), 0.0), 2.4);
         totalEmissiveRadiance += vec3(0.35, 0.82, 0.95) * cFresnel * 0.20;`
      );
    };
    crystalInst = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalPos.length);
    crystalInst.castShadow = true;
    crystalInst.receiveShadow = true;
    const crystalGlbPlacements = [];
    crystalPos.forEach((p, i) => {
      const cy = terrainY(p.x, p.z);
      const yaw = rng() * TAU;
      const rx = rand(-0.14, 0.14), rz = rand(-0.14, 0.14);
      crystalGlbPlacements.push({ x: p.x, y: cy, z: p.z, yaw, rotX: rx, rotZ: rz, s: p.s * 1.08 });
      dummy.position.set(p.x, cy, p.z);
      dummy.scale.setScalar(p.s);
      dummy.rotation.set(rx, yaw, rz);
      dummy.updateMatrix();
      crystalInst.setMatrixAt(i, dummy.matrix);
    });
    crystalInst.instanceMatrix.needsUpdate = true;
    crystalInst.computeBoundingSphere();
    scene.add(crystalInst);
    mountInstancedWorldProp(scene, 'prop_crystal_cluster', crystalGlbPlacements, {
      roughness: 0.28, metalness: 0.06,
      emissive: '#48bfe3', emissiveIntensity: 0.24,
      fallbackMeshes: [crystalInst]
    });
  }

  // 5. SCULPTED MOSSY BOULDERS (2 Instanced Variations ~80 total, Triplanar Rock + Biome Moss)
  {
    const boulderMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    boulderMat.customProgramCacheKey = () => 'mossy_boulder_triplanar_v1';
    boulderMat.onBeforeCompile = (shader) => {
      shader.uniforms.uRockDiff = { value: tex.rockDiff };
      shader.uniforms.uRockNor = { value: tex.rockNor };
      shader.uniforms.uColRock = { value: new THREE.Color('#d2cae6') };
      shader.uniforms.uColMossGreen = { value: new THREE.Color('#80e08e') };
      shader.uniforms.uColMossLavender = { value: new THREE.Color('#c39eff') };
      shader.uniforms.uColMossCavern = { value: new THREE.Color('#6dc7d9') };
      shader.vertexShader = `
        varying vec3 vBldWPos;
        varying vec3 vBldWNorm;
      ` + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 bWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           bWp = instanceMatrix * bWp;
         #endif
         bWp = modelMatrix * bWp;
         vBldWPos = bWp.xyz;
         vec3 bWn = objectNormal;
         #ifdef USE_INSTANCING
           mat3 bim = mat3(instanceMatrix);
           bWn /= vec3(max(dot(bim[0], bim[0]), 0.0001), max(dot(bim[1], bim[1]), 0.0001), max(dot(bim[2], bim[2]), 0.0001));
           bWn = bim * bWn;
         #endif
         bWn = mat3(modelMatrix) * bWn;
         float bLen = length(bWn);
         vBldWNorm = bLen > 0.0001 ? bWn / bLen : vec3(0.0, 1.0, 0.0);`
      );
      shader.fragmentShader = `
        uniform sampler2D uRockDiff;
        uniform sampler2D uRockNor;
        uniform vec3 uColRock;
        uniform vec3 uColMossGreen;
        uniform vec3 uColMossLavender;
        uniform vec3 uColMossCavern;
        varying vec3 vBldWPos;
        varying vec3 vBldWNorm;
        vec3 bldSafeNorm(vec3 v) {
          float l = length(v);
          return l > 0.0001 ? v / l : vec3(0.0, 1.0, 0.0);
        }
      ` + shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec3 bN = bldSafeNorm(vBldWNorm);
           vec3 bTriP = pow(abs(bN), vec3(4.0));
           float bTriS = dot(bTriP, vec3(1.0));
           vec3 bTriW = bTriS > 0.0001 ? bTriP / bTriS : vec3(0.0, 1.0, 0.0);
           float bScale = 0.25;
           vec3 rCol = texture2D(uRockDiff, vBldWPos.zy * bScale).rgb * bTriW.x
                     + texture2D(uRockDiff, vBldWPos.xz * bScale).rgb * bTriW.y
                     + texture2D(uRockDiff, vBldWPos.xy * bScale).rgb * bTriW.z;
           float rLum = dot(rCol, vec3(0.2126, 0.7152, 0.0722));
           vec3 rClean = mix(vec3(1.0), clamp(mix(vec3(rLum), rCol, 0.35) * 1.8 + vec3(0.22), 0.0, 1.25), 0.42);
           vec3 stoneCol = uColRock * rClean;

           float isMarsh = smoothstep(35.0, 41.0, vBldWPos.z);
           float isCavern = 1.0 - smoothstep(-41.0, -35.0, vBldWPos.z);
           float isLagoon = smoothstep(39.0, 45.0, vBldWPos.x) * (1.0 - isMarsh) * (1.0 - isCavern);
           vec3 mossCol = mix(uColMossGreen, uColMossLavender, isMarsh);
           mossCol = mix(mossCol, uColMossCavern, isCavern);
           float mossMask = smoothstep(0.45, 0.76, bN.y) * (1.0 - isLagoon * 0.85);
           diffuseColor.rgb = mix(stoneCol, mossCol * mix(vec3(1.0), rClean, 0.5), mossMask);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           vec3 nrX = texture2D(uRockNor, vBldWPos.zy * bScale).xyz * 2.0 - 1.0;
           vec3 nrY = texture2D(uRockNor, vBldWPos.xz * bScale).xyz * 2.0 - 1.0;
           vec3 nrZ = texture2D(uRockNor, vBldWPos.xy * bScale).xyz * 2.0 - 1.0;
           vec3 gR = (vec3(0.0, nrX.y, nrX.x) * bTriW.x + vec3(nrY.x, 0.0, -nrY.y) * bTriW.y + vec3(nrZ.x, nrZ.y, 0.0) * bTriW.z) * 0.55;
           vec3 gTan = gR - bN * dot(gR, bN);
           normal = bldSafeNorm((viewMatrix * vec4(bldSafeNorm(bN + gTan), 0.0)).xyz);`
        );
    };

    const rockPlacements = [];
    // Intentional mossy cliff boulders flanking the Twin Ryokan Waterfalls!
    for (const [rx, rz, sx, sy, sz] of [
      [-12.2, -25.0, 1.5, 1.3, 1.4], [12.2, -25.0, 1.5, 1.3, 1.4],
      [-24.2, -26.5, 2.0, 1.9, 1.8], [24.2, -26.5, 2.0, 1.9, 1.8],
      [-14.2, -35.5, 2.2, 2.0, 1.9], [14.2, -35.5, 2.2, 2.0, 1.9],
      [-26.5, -34.5, 2.3, 2.2, 2.0], [26.5, -34.5, 2.3, 2.2, 2.0]
    ]) {
      rockPlacements.push({ x: rx, y: terrainY(rx, rz) - 0.18, z: rz, yaw: rng() * TAU, sx, sy, sz });
    }
    for (let i = 0; i < 1400 && rockPlacements.length < 340; i++) {
      const inner = i < 550;
      const rx = inner ? (rng() * 960 - 480) : (rng() * 2140 - 1070);
      const rz = inner ? (rng() * 860 - 430) : (rng() * 1940 - 970);
      if (dist2(rx, rz, 0, 0) < 26 || samplePathMask(rx, rz) > 0.18) continue;
      if (SQUISHIES.some(s => dist2(rx, rz, s.x, s.z) < 7.0)) continue;
      if (isNearInnerLandmark(rx, rz, 7.0)) continue;
      const ry = terrainY(rx, rz);
      if (ry < WATER_Y - 0.1) continue;
      rockPlacements.push({
        x: rx,
        y: ry + 0.05,
        z: rz,
        yaw: rng() * TAU,
        sx: 0.85 + rng() * 1.45,
        sy: 0.62 + rng() * 0.82,
        sz: 0.85 + rng() * 1.40
      });
    }
    const half = Math.ceil(rockPlacements.length / 2);
    const makeRockMesh = (geo, slice) => {
      const inst = new THREE.InstancedMesh(geo, boulderMat, slice.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      slice.forEach((r, idx) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.yaw, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      return inst;
    };
    const rockMeshA = makeRockMesh(makeDisplacedBoulderGeo(1.7), rockPlacements.slice(0, half));
    const rockMeshB = makeRockMesh(makeDisplacedBoulderGeo(9.3), rockPlacements.slice(half));
    scene.add(rockMeshA, rockMeshB);
    mountInstancedWorldProp(scene, 'prop_mossy_boulder_a', rockPlacements.slice(0, half), {
      scaleMul: 1.05, yOffset: -0.20, fallbackMeshes: [rockMeshA]
    });
    mountInstancedWorldProp(scene, 'prop_mossy_boulder_b', rockPlacements.slice(half), {
      scaleMul: 1.05, yOffset: -0.20, fallbackMeshes: [rockMeshB]
    });
    rockPlacements.forEach(r => {
      const rr = Math.max(r.sx, r.sz) * 1.02;
      const gy = r.y - 0.05;
      appRef.Collision?.registerStatic?.({
        kind: 'circle', x: r.x, z: r.z, r: rr,
        baseY: gy - 0.5, topY: gy + r.sy * 1.08,
        jumpable: true, camBlock: Math.max(r.sx, r.sz) > 1.25, tag: 'boulder'
      });
      if (Math.max(r.sx, r.sz) > 1.25) worldObstacles.push({ x: r.x, z: r.z, r: Math.max(r.sx, r.sz) * 1.15 });
    });
  }

  // 6. VELVETY PIXAR CLOVER-MEADOW GRASS CARPET (12,000 Lush Curved 5-Blade Tufts, Clean Around Stone Paths!)
  const tuftCount = 12000;
  const blades = [];
  for (let b = 0; b < 5; b++) {
    const bg = new THREE.PlaneGeometry(0.22, 0.64, 1, 3);
    bg.translate(0, 0.32, 0);
    const bp = bg.attributes.position;
    for (let k = 0; k < bp.count; k++) {
      const h = bp.getY(k) / 0.64;
      bp.setX(k, bp.getX(k) * (1.0 - Math.pow(h, 1.35) * 0.90));
      bp.setZ(k, h * h * 0.28);
    }
    bg.rotateY((b / 5) * TAU + (b % 2) * 0.24);
    bg.translate(Math.cos(b * 1.256) * 0.11, 0, Math.sin(b * 1.256) * 0.11);
    bg.computeVertexNormals();
    blades.push({ geo: bg });
  }
  const mergedGrassGeo = mergeParts(blades);
  blades.forEach(b => b.geo.dispose());

  const seedArr = new Float32Array(tuftCount * 3);
  for (let i = 0; i < tuftCount; i++) {
    seedArr[i * 3] = rng() * 2.0 - 1.0;        // hue shift
    seedArr[i * 3 + 1] = 0.76 + rng() * 0.58;  // height scale
    seedArr[i * 3 + 2] = 0.72 + rng() * 0.56;  // stiffness
  }
  mergedGrassGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArr, 3));

  const { biomeColorTex: grassBiomeColTex } = getContinentTextures();
  const gMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  gMat.customProgramCacheKey = () => 'pbr_sss_grass_v4';
  gMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uPlayerPos = windUniforms.uPlayerPos;
    shader.uniforms.uSingWave = windUniforms.uSingWave;
    shader.uniforms.uSlideBoost = windUniforms.uSlideBoost;
    shader.uniforms.uHeightMap = { value: heightTex };
    shader.uniforms.uBiomeColorMap = { value: grassBiomeColTex };
    shader.uniforms.uWorldSize = { value: new THREE.Vector2(WORLD_W, WORLD_D) };
    shader.uniforms.uMarshCode = { value: BIOME_CODE_BY_ID.marsh ?? 3 };
    shader.vertexShader = `
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform vec4 uSingWave;
      uniform float uSlideBoost;
      uniform sampler2D uHeightMap;
      uniform sampler2D uBiomeColorMap;
      uniform vec2 uWorldSize;
      attribute vec3 aSeed;
      varying float vBladeH;
      varying float vBiomeCode;
      varying float vHueShift;
      varying vec3 vGroundTint;
      varying vec3 vGrassNormV;
      varying vec3 vGrassSunV;
    ` + shader.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         float tuftHashN = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
         float tuftRotN = tuftHashN * 6.2831853;
         float cRotN = cos(tuftRotN);
         float sRotN = sin(tuftRotN);
         objectNormal.xz = vec2(objectNormal.x * cRotN - objectNormal.z * sRotN, objectNormal.x * sRotN + objectNormal.z * cRotN);
         objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), 0.55));`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec2 baseXZ = instanceMatrix[3].xz;
         float tuftHash = fract(sin(dot(baseXZ, vec2(12.9898, 78.233))) * 43758.5453);
         float tuftRot = tuftHash * 6.2831853;
         float cRot = cos(tuftRot);
         float sRot = sin(tuftRot);
         float tuftScaleXZ = 0.88 + fract(tuftHash * 17.31) * 0.52;
         transformed.xz *= tuftScaleXZ;
         transformed.xz = vec2(transformed.x * cRot - transformed.z * sRot, transformed.x * sRot + transformed.z * cRot);
         float tile = 128.0;
         vec2 worldXZ = mod(baseXZ - uPlayerPos.xz + tile * 0.5, tile) - tile * 0.5 + uPlayerPos.xz;
         vec2 hUv = clamp(worldXZ / uWorldSize + 0.5, 0.0, 1.0);
         vec4 hSample = texture2D(uHeightMap, hUv);
         vGroundTint = texture2D(uBiomeColorMap, hUv).rgb;
         vec2 hSnapUv = clamp((floor(hUv * 1024.0) + 0.5) / 1024.0, 0.0, 1.0);
         vBiomeCode = floor(texture2D(uHeightMap, hSnapUv).g * 10.0 + 0.5);
         float groundY = hSample.r;
         float grassMask = hSample.b;
         float pathMask = hSample.a;
         vHueShift = aSeed.x;
         float edgeDist = length(worldXZ - uPlayerPos.xz) + (fract(tuftHash * 19.7) - 0.5) * 14.0;
         float edgeTaper = 1.0 - smoothstep(38.0, 60.0, edgeDist);
         float inPavilion = length(worldXZ - vec2(${WORLD_LAYOUT.MIMI_PAVILION.x.toFixed(1)}, ${WORLD_LAYOUT.MIMI_PAVILION.z.toFixed(1)})) < 6.4 ? 1.0 : 0.0;
         float inRyokan = (abs(worldXZ.x) < 13.0 && abs(worldXZ.y - (${WORLD_LAYOUT.RYOKAN.z.toFixed(1)})) < 9.5) ? 1.0 : 0.0;
         float inPicnic = (length(worldXZ - vec2(10.0, 35.0)) < 2.4 || length(worldXZ - vec2(-35.0, 30.0)) < 2.4) ? 1.0 : 0.0;
         float inNoGrassBiome = (abs(vBiomeCode - 8.0) < 0.35 || abs(vBiomeCode - 4.0) < 0.35 || abs(vBiomeCode - 7.0) < 0.35 || abs(vBiomeCode - 9.0) < 0.35) ? 1.0 : 0.0;
         float hide = (groundY < ${WATER_Y.toFixed(2)} + 0.35 || grassMask < 0.36 || pathMask > 0.24 || length(worldXZ) < 17.5 || inPavilion > 0.5 || inRyokan > 0.5 || inPicnic > 0.5 || inNoGrassBiome > 0.5 || edgeTaper <= 0.02) ? 0.0 : 1.0;
         float h = clamp(position.y / 0.64, 0.0, 1.0);
         vBladeH = h;
         transformed.y *= aSeed.y * (0.9 + 0.25 * fract(tuftHash * 7.13)) * edgeTaper;
         float gust = sin(uTime * 2.2 + worldXZ.x * 0.18 + worldXZ.y * 0.15) * 0.26
                    + cos(uTime * 3.8 + worldXZ.x * 0.44 - worldXZ.y * 0.32) * 0.11
                    + sin(uTime * 0.9 + worldXZ.x * 0.07) * 0.10;
         float sway = gust / max(aSeed.z, 0.4);
         vec2 toG = worldXZ - uPlayerPos.xz;
         float pDist = length(toG);
         float trample = smoothstep(2.6 + uSlideBoost * 1.65, 0.45, pDist) * h;
         vec2 pushDir = pDist > 0.01 ? normalize(toG) : vec2(1.0, 0.0);
         vec2 toSing = worldXZ - uSingWave.xy;
         float sDist = length(toSing);
         float singActive = step(0.0, uSingWave.z);
         float sDiff = (sDist - uSingWave.z) / 2.2;
         float singBand = exp(-(sDiff * sDiff)) * singActive * (1.0 - smoothstep(0.5 * uSingWave.w, uSingWave.w, uSingWave.z)) * h;
         vec2 singDir = sDist > 0.01 ? normalize(toSing) : vec2(1.0, 0.0);
         transformed.x += sway * h * h + pushDir.x * trample * (0.92 + uSlideBoost * 0.48) + singDir.x * singBand * 1.25;
         transformed.z += sway * 0.55 * h * h + pushDir.y * trample * (0.92 + uSlideBoost * 0.48) + singDir.y * singBand * 1.25;
         transformed.y = transformed.y * hide - (1.0 - hide) * 5.0 - trample * 0.28 - singBand * 0.16 + (groundY - instanceMatrix[3].y);
         transformed.x += (worldXZ.x - baseXZ.x);
         transformed.z += (worldXZ.y - baseXZ.y);`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec3 gUpW = normalize(mix(mat3(instanceMatrix) * objectNormal, vec3(0.0, 1.0, 0.0), 0.55));
         vGrassNormV = normalize((viewMatrix * vec4(gUpW, 0.0)).xyz);
         vGrassSunV = normalize((viewMatrix * vec4(normalize(vec3(55.0, 85.0, 45.0)), 0.0)).xyz);`
      );
    shader.fragmentShader = `
      uniform float uMarshCode;
      varying float vBladeH;
      varying float vBiomeCode;
      varying float vHueShift;
      varying vec3 vGroundTint;
      varying vec3 vGrassNormV;
      varying vec3 vGrassSunV;
    ` + shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Seamlessly derive lush grass root & sunlit tip colors directly from the blended continent ground albedo!
         vec3 rootCol = vGroundTint * 0.52;
         vec3 tipCol  = clamp(vGroundTint * 1.38 + vec3(0.06, 0.08, -0.02), vec3(0.0), vec3(1.12));
         tipCol += vec3(vHueShift * 0.04, vHueShift * 0.03, -vHueShift * 0.02);
         diffuseColor.rgb *= mix(rootCol, tipCol, pow(max(vBladeH, 0.0001), 0.72));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         float gnLen = length(vGrassNormV);
         if (gnLen > 0.0001) normal = vGrassNormV / gnLen;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 gViewDir = normalize(vViewPosition);
         float gSss = pow(max(dot(gViewDir, -vGrassSunV), 0.0), 3.0) * vBladeH * 0.22
                    + max(dot(-normal, vGrassSunV), 0.0) * vBladeH * 0.12;
         vec3 gSssCol = mix(vec3(0.58, 0.72, 0.24), vec3(0.76, 0.52, 0.85), step(abs(vBiomeCode - uMarshCode), 0.25));
         totalEmissiveRadiance += gSssCol * gSss * 0.55;`
      );
  };

  const grass = new THREE.InstancedMesh(mergedGrassGeo, gMat, tuftCount);
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  for (let i = 0; i < tuftCount; i++) {
    dummy.position.set(rng() * 128 - 64, 0, rng() * 128 - 64);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  scene.add(grass);
  appRef.World.grassMesh = grass;
  appRef.World.grassMaxCount = tuftCount;

  // 7. STATIC GROUND DRESSING: ~1400 CLOVER ROSETTES, ~3600 3D WILDFLOWERS, ~780 RIVER PEBBLES
  cloverMax = 1400;
  const cloverMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68, side: THREE.DoubleSide });
  cloverInst = new THREE.InstancedMesh(makeCloverGeo(), cloverMat, cloverMax);
  cloverInst.receiveShadow = true;
  let clPlaced = 0;
  for (let i = 0; i < 12000 && clPlaced < cloverMax; i++) {
    const inner = i < 4200;
    const x = inner ? (rng() * 940 - 470) : (rng() * 2120 - 1060);
    const z = inner ? (rng() * 820 - 410) : (rng() * 1920 - 960);
    const y = terrainY(x, z);
    if (y < WATER_Y + 0.45 || dist2(x, z, 0, 0) < 18.0 || samplePathMask(x, z) > 0.22) continue;
    if (isNearInnerLandmark(x, z, 5.5)) continue;
    const b = biomeAt(x, z);
    if (b === 'cavern' || b === 'lagoon' || b === 'grotto' || b === 'boardwalk') continue;
    dummy.position.set(x, y + 0.02, z);
    dummy.rotation.set(0, rng() * TAU, 0);
    dummy.scale.setScalar(0.45 + rng() * 0.45);
    dummy.updateMatrix();
    cloverInst.setMatrixAt(clPlaced, dummy.matrix);
    cloverInst.setColorAt(clPlaced, _tmpCol.set(b === 'marsh' ? '#b388ff' : (clPlaced % 2 === 0 ? '#5cd675' : '#7ae582')));
    clPlaced++;
  }
  cloverMax = clPlaced;
  cloverInst.count = cloverMax;
  cloverInst.instanceMatrix.needsUpdate = true;
  if (cloverInst.instanceColor) cloverInst.instanceColor.needsUpdate = true;
  cloverInst.computeBoundingSphere();
  scene.add(cloverInst);

  flowerMax = 3600;
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.46,
    side: THREE.DoubleSide
  });
  flowerMat.customProgramCacheKey = () => 'wildflower_petal_wind_v1';
  flowerMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = `
      uniform float uTime;
      attribute float aPetalMask;
    ` + shader.vertexShader
      .replace(
        '#include <color_vertex>',
        `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
           vColor = vec4( 1.0 );
         #endif
         #ifdef USE_COLOR_ALPHA
           vColor *= color;
         #elif defined( USE_COLOR )
           vColor.rgb *= color;
         #endif
         #ifdef USE_INSTANCING_COLOR
           vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aPetalMask );
         #endif`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wpFl = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
         float flBend = smoothstep(0.0, 0.52, position.y);
         transformed.x += sin(uTime * 2.1 + wpFl.x * 0.25 + wpFl.z * 0.22) * 0.09 * flBend;
         transformed.z += cos(uTime * 1.8 + wpFl.z * 0.25) * 0.06 * flBend;`
      );
  };
  flowerInst = new THREE.InstancedMesh(makeWildflowerGeo(), flowerMat, flowerMax);
  flowerInst.receiveShadow = true;
  const flColors = ['#e8669b', '#ff85b3', '#fff7f9', '#f7d165', '#f272a8'];
  const flowerGlbPlacements = [];
  let flPlaced = 0;
  for (let i = 0; i < 28000 && flPlaced < flowerMax; i++) {
    const inner = i < 10500;
    const x = inner ? (rng() * 960 - 480) : (rng() * 2120 - 1060);
    const z = inner ? (rng() * 840 - 420) : (rng() * 1920 - 960);
    const y = terrainY(x, z);
    if (y < WATER_Y + 0.40 || dist2(x, z, 0, 0) < 18.5 || samplePathMask(x, z) > 0.22) continue;
    if (isNearInnerLandmark(x, z, 5.5)) continue;
    const b = biomeAt(x, z);
    if (b === 'cavern' || b === 'lagoon' || b === 'grotto' || b === 'boardwalk') continue;
    const patchWave = Math.sin(x * 0.065 + 0.4) * Math.cos(z * 0.065 - 0.3);
    if (patchWave < -0.15 && rng() < 0.70) continue;
    const yaw = rng() * TAU;
    const sc = 0.90 + rng() * 0.78;
    if (flowerGlbPlacements.length < 1900 && flPlaced % 2 === 0) {
      flowerGlbPlacements.push({ x, y, z, yaw, s: sc * 1.20 });
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(rand(-0.08, 0.08), yaw, rand(-0.08, 0.08));
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(flPlaced, dummy.matrix);
    const patchColIdx = patchWave > 0.22 ? (flPlaced % 3 === 0 ? 2 : flPlaced % 2) : (flPlaced % flColors.length);
    flowerInst.setColorAt(flPlaced, _tmpCol.set(flColors[patchColIdx]));
    flPlaced++;
  }
  flowerMax = flPlaced;
  flowerInst.count = flowerMax;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  scene.add(flowerInst);
  mountInstancedWorldProp(scene, 'prop_wildflower_cluster', flowerGlbPlacements, {
    castShadow: false, windSway: 0.06, fallbackMeshes: [flowerInst]
  });

  const pebbleCount = 780;
  const pebbleInst = new THREE.InstancedMesh(
    makePebbleGeo(),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.02 }),
    pebbleCount
  );
  pebbleInst.receiveShadow = true;
  const pbCols = ['#e6dcd2', '#cfc7d9', '#dcd3c7', '#bcc8cf', '#eed9c6'];
  let pbPlaced = 0;
  for (let i = 0; i < 15000 && pbPlaced < pebbleCount; i++) {
    const inner = i < 6500;
    const x = inner ? (rng() * 920 - 460) : (rng() * 2120 - 1060);
    const z = inner ? (rng() * 820 - 410) : (rng() * 1920 - 960);
    const y = terrainY(x, z);
    const pm = samplePathMask(x, z);
    const nearRoadEdge = pm > 0.08 && pm < 0.45;
    const nearSpa = dist2(x, z, 0, 0) >= 15.0 && dist2(x, z, 0, 0) <= 23.0;
    const nearShore = y >= WATER_Y - 0.08 && y <= WATER_Y + 0.62;
    if (!(nearRoadEdge || nearSpa || nearShore)) continue;
    if (Math.abs(x - WORLD_LAYOUT.EAST_BRIDGE.x) < 15 && Math.abs(z - WORLD_LAYOUT.EAST_BRIDGE.z) < 5) continue;
    dummy.position.set(x, y + 0.01, z);
    dummy.rotation.set(rand(-0.15, 0.15), rng() * TAU, rand(-0.15, 0.15));
    dummy.scale.setScalar(0.55 + rng() * 0.9);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(pbPlaced, dummy.matrix);
    pebbleInst.setColorAt(pbPlaced, _tmpCol.set(pbCols[pbPlaced % pbCols.length]));
    pbPlaced++;
  }
  pebbleInst.count = pbPlaced;
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  scene.add(pebbleInst);
  staticReflectionSkips.push(pebbleInst);

  // 8. INSTANCED AMBIENT WILDLIFE: 72 BUTTERFLIES, 220 FIREFLIES, 28 SOARING VALLEY BIRDS
  const bfCount = 72;
  const bfGeo = makeButterflyGeo();
  const bfPhases = new Float32Array(bfCount);
  const bfMat = new THREE.MeshBasicMaterial({
    map: makeButterflyWingTex(),
    color: '#ffffff',
    alphaTest: 0.35,
    side: THREE.DoubleSide
  });
  bfMat.customProgramCacheKey = () => 'butterfly_flap_v1';
  bfMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = `
      uniform float uTime;
      attribute float aBfPhase;
      attribute float aWingSide;
    ` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float flap = sin(uTime * 16.0 + aBfPhase) * 0.88 * aWingSide;
       float cF = cos(flap), sF = sin(flap);
       float nx = transformed.x * cF - transformed.y * sF;
       float ny = transformed.x * sF + transformed.y * cF;
       transformed.x = nx;
       transformed.y = ny;`
    );
  };
  bfInst = new THREE.InstancedMesh(bfGeo, bfMat, bfCount);
  bfInst.frustumCulled = false;
  const bfPalette = ['#ff85a1', '#ffd166', '#72efdd', '#c77dff', '#ffafcc', '#a0c4ff'];
  bfMeta.length = 0;
  for (let i = 0; i < bfCount; i++) {
    const bx = i < 24 ? rand(-95, 95) : rand(-960, 960);
    const bz = i < 24 ? rand(-90, 90) : rand(-860, 860);
    const by = Math.max(terrainY(bx, bz), WATER_Y) + rand(1.4, 3.8);
    const ph = rand(0, TAU);
    bfPhases[i] = ph;
    bfMeta.push({ bx, by, bz, ph, r: rand(2.2, 6.2), spd: rand(0.55, 1.05) });
    bfInst.setColorAt(i, _tmpCol.set(bfPalette[i % bfPalette.length]));
  }
  bfGeo.setAttribute('aBfPhase', new THREE.InstancedBufferAttribute(bfPhases, 1));
  if (bfInst.instanceColor) bfInst.instanceColor.needsUpdate = true;
  scene.add(bfInst);

  // Fireflies (220 additive twinkling motes wrapping toroidally across all 11 biomes)
  fireflyMax = 220;
  fireflyGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(fireflyMax * 3);
  const ffSeed = new Float32Array(fireflyMax * 3);
  const ffCol = new Float32Array(fireflyMax * 3);
  const ffPalette = ['#d9ff70', '#72efdd', '#e0aaff', '#ffe680'].map(c => new THREE.Color(c));
  for (let i = 0; i < fireflyMax; i++) {
    ffPos[i * 3] = rand(-48, 48);
    ffPos[i * 3 + 1] = rand(0.75, 3.2);
    ffPos[i * 3 + 2] = rand(-48, 48);
    ffSeed[i * 3] = rand(0, 10);
    ffSeed[i * 3 + 1] = rand(1.6, 3.4);
    ffSeed[i * 3 + 2] = rand(1.1, 2.0);
    const fc = ffPalette[i % ffPalette.length];
    ffCol[i * 3] = fc.r; ffCol[i * 3 + 1] = fc.g; ffCol[i * 3 + 2] = fc.b;
  }
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  fireflyGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 3));
  fireflyGeo.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
  fireflyPoints = new THREE.Points(
    fireflyGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexColors: true,
      uniforms: {
        uTime: windUniforms.uTime,
        uCamPos: windUniforms.uCamPos,
        uHeightMap: { value: heightTex },
        uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_D) },
        uBoardwalkCode: { value: BIOME_CODE_BY_ID.boardwalk ?? 9 },
        uLagoonCode: { value: BIOME_CODE_BY_ID.lagoon ?? 3 },
        uMap: makeFireflyTex()
      },
      vertexShader: `
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform sampler2D uHeightMap;
        uniform vec2 uWorldSize;
        uniform float uBoardwalkCode;
        uniform float uLagoonCode;
        attribute vec3 aSeed;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vFade;
        void main() {
          vColor = color;
          float span = 96.0;
          vec2 wxz = mod(position.xz - uCamPos.xz + span * 0.5, span) - span * 0.5 + uCamPos.xz;
          vec2 hUv = clamp(wxz / uWorldSize + 0.5, 0.0, 1.0);
          vec4 hs = texture2D(uHeightMap, hUv);
          vec2 hSnapUv = clamp((floor(hUv * 1024.0) + 0.5) / 1024.0, 0.0, 1.0);
          float bCode = floor(texture2D(uHeightMap, hSnapUv).g * 10.0 + 0.5);
          float overSea = step(abs(bCode - uBoardwalkCode), 0.25) * (1.0 - smoothstep(0.0, 0.9, hs.r));
          float overLagoon = step(abs(bCode - uLagoonCode), 0.25) * 0.65;
          float biomeVis = clamp(1.0 - max(overSea, overLagoon), 0.0, 1.0);

          vec3 p = vec3(wxz.x, max(hs.r, ${WATER_Y.toFixed(2)}) + position.y, wxz.y);
          p.x += sin(uTime * 0.75 + aSeed.x * 5.0) * 1.1;
          p.y += sin(uTime * 1.15 + aSeed.x * 7.0) * 0.55;
          p.z += cos(uTime * 0.68 + aSeed.x * 4.0) * 1.1;
          float tw = 0.5 + 0.5 * sin(uTime * aSeed.y + aSeed.x * 9.0);
          vTwinkle = tw * tw;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vFade = (1.0 - smoothstep(34.0, 48.0, length(wxz - uCamPos.xz))) * biomeVis;
          gl_PointSize = aSeed.z * (68.0 / max(-mvPosition.z, 1.0)) * (0.65 + 0.55 * vTwinkle);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vFade;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * (0.22 + 0.78 * vTwinkle) * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * (0.9 + 0.55 * vTwinkle) * a, 1.0);
        }
      `
    })
  );
  fireflyPoints.frustumCulled = false;
  fireflyPoints.renderOrder = 4;
  scene.add(fireflyPoints);

  // Distant Birds (1 InstancedMesh of 28 circling birds soaring over the mountain valley)
  const birdCount = 28;
  const birdGeo = makeBirdGeo();
  const birdPhases = new Float32Array(birdCount);
  const birdMat = new THREE.MeshStandardMaterial({ color: '#fff8fb', roughness: 0.7, side: THREE.DoubleSide });
  birdMat.customProgramCacheKey = () => 'bird_wingbeat_v1';
  birdMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = `
      uniform float uTime;
      attribute float aBirdPhase;
    ` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float span = smoothstep(0.14, 0.95, abs(position.x));
       float flap = sin(uTime * 5.2 + aBirdPhase) * 0.42 * span;
       transformed.y += flap;`
    );
  };
  birdInst = new THREE.InstancedMesh(birdGeo, birdMat, birdCount);
  birdInst.frustumCulled = false;
  birdMeta.length = 0;
  for (let i = 0; i < birdCount; i++) {
    const cx = i < 10 ? rand(-110, 110) : rand(-960, 960);
    const cz = i < 10 ? rand(-110, 110) : rand(-860, 860);
    const cy = rand(38, 66);
    const r = rand(30, 82);
    const spd = rand(0.14, 0.28) * (i % 2 === 0 ? 1 : -1);
    const ph = rand(0, TAU);
    birdPhases[i] = ph;
    birdMeta.push({ cx, cy, cz, r, spd, ph, sc: rand(0.9, 1.35) });
    birdInst.setColorAt(i, _tmpCol.set(i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe8f0' : '#e6f8ff')));
  }
  birdGeo.setAttribute('aBirdPhase', new THREE.InstancedBufferAttribute(birdPhases, 1));
  if (birdInst.instanceColor) birdInst.instanceColor.needsUpdate = true;
  scene.add(birdInst);

  staticReflectionSkips.push(...[
    cloverInst, flowerInst, petalPoints, fireflyPoints,
    crystalInst, shroomInst, birdInst, bfInst
  ].filter(Boolean));
  appRef.World.reflectionSkipMeshes = [...staticReflectionSkips];
  appRef.World.cameraObstacles = worldObstacles;
  appRef.Collision?.syncCameraObstacles?.(0, 0, appRef, 60);
}

let dynamicReflectionSkips = [];

function pushUniqueItems(target, items) {
  if (!items) return;
  for (const item of items) {
    if (item && !target.includes(item)) target.push(item);
  }
}

function pushMeshTree(target, obj) {
  if (!obj) return;
  if (typeof obj.traverse === 'function') {
    obj.traverse((node) => {
      if ((node.isMesh || node.isInstancedMesh || node.isPoints) && !target.includes(node)) {
        target.push(node);
      }
    });
  } else if (!target.includes(obj)) {
    target.push(obj);
  }
}

function rebuildReflectionSkips(appRef) {
  const { World, Player3D, Juice, Boss3D, WorldZones, Quests, Arcade } = appRef;
  const skips = [...staticReflectionSkips, ...dynamicReflectionSkips];
  pushUniqueItems(skips, Player3D?._internal?.skipMeshes);
  pushUniqueItems(skips, Juice?._meshes);
  pushUniqueItems(skips, [Juice?.sparkleInst, Juice?.puffInst, Juice?.rippleInst]);
  if (World.npcSquishyShadowInst) skips.push(World.npcSquishyShadowInst);
  if (pearlInstMesh) skips.push(pearlInstMesh);
  if (pearlGlbGemInst) skips.push(pearlGlbGemInst);
  if (pearlGlbCradleInst) skips.push(pearlGlbCradleInst);
  pushUniqueItems(skips, Boss3D?.meshes);
  pushUniqueItems(skips, WorldZones?.reflectionSkipMeshes);
  pushUniqueItems(skips, Quests?.reflectionSkipMeshes);
  pushUniqueItems(skips, Arcade?.reflectionSkipMeshes);
  (World.npcs || []).forEach(n => pushUniqueItems(skips, [n.headMesh, n.eyesMesh]));
  (World.squishes3D || []).forEach(s => pushMeshTree(skips, s.mesh));
  for (const group of [World.slimes, World.ring, World.tads, World.clams, World.rings, World.hoops, World.chimes, World.buds, World.barriers]) {
    (group || []).forEach(o => pushMeshTree(skips, o?.mesh));
  }
  (World.statues || []).forEach(s => {
    pushMeshTree(skips, s?.mesh);
    pushMeshTree(skips, s?.pedMesh);
  });
  World.reflectionSkipMeshes = skips;
  World.cameraObstacles = worldObstacles;
}

let initStaticCollidersDone = false;

// ============================================================================
// DYNAMIC COLLECTIBLES, MODELED INTERACTIVE PROPS & INSTANCED PEARLS
// ============================================================================
export function initWorld() {
  if (!worldBuilt) {
    buildLivingWorld(_scene, _app, _heightTex);
    worldBuilt = true;
  }
  while (dynamicGroup.children.length) dynamicGroup.remove(dynamicGroup.children[0]);
  dynamicReflectionSkips = [];

  const { G, World, Boss } = _app;
  World.particles = [];

  // 1. Sculpted Bounce Launch Blossoms (9) synced to WORLD_LAYOUT
  World.slimes = WORLD_LAYOUT.SLIMES.map(s => {
    // Sculpted Multi-Tiered Layered Sakura Waterlily Launch Blossom (replaces flat bathmat cushion!)
    const parts = [];
    const uniqueGeos = [];
    const trackGeo = (g) => { uniqueGeos.push(g); return g; };
    // Broad scalloped emerald lily-pad collar resting gently on ground
    parts.push({ geo: trackGeo(new THREE.CylinderGeometry(s.r * 1.14, s.r * 1.18, 0.14, 24)), pos: [0, 0.07, 0], color: '#4c9a5e' });
    parts.push({ geo: trackGeo(new THREE.TorusGeometry(s.r * 1.08, 0.08, 7, 24)), pos: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0], color: '#3b7d4c' });

    // Sculpted plump curved cupped waterlily petal geometry (smooth spoon-rounded tip)
    const makePetalGeo = (len, wid, thick) => {
      const g = new THREE.SphereGeometry(1, 14, 10);
      const pAttr = g.attributes.position;
      for (let vi = 0; vi < pAttr.count; vi++) {
        const px = pAttr.getX(vi), py = pAttr.getY(vi), pz = pAttr.getZ(vi);
        const u = (pz + 1) * 0.5;
        const taper = Math.sin(Math.pow(u, 0.58) * Math.PI);
        const cup = (px * px) * 0.22 * taper + u * u * 0.44;
        pAttr.setXYZ(vi, px * wid * taper, py * thick * (1 - u * 0.35) + cup, u * len);
      }
      g.computeVertexNormals();
      return trackGeo(g);
    };
    const outerPetalGeo = makePetalGeo(s.r * 0.90, s.r * 0.46, 0.16);
    const innerPetalGeo = makePetalGeo(s.r * 0.70, s.r * 0.36, 0.15);
    for (let p = 0; p < 10; p++) {
      const a = (p / 10) * TAU;
      parts.push({
        geo: outerPetalGeo,
        pos: [Math.cos(a) * s.r * 0.24, 0.18, Math.sin(a) * s.r * 0.24],
        rot: [0.14, -a + Math.PI / 2, 0],
        color: p % 2 === 0 ? '#f7a4be' : '#f089ac'
      });
    }
    for (let p = 0; p < 8; p++) {
      const a = ((p + 0.5) / 8) * TAU;
      parts.push({
        geo: innerPetalGeo,
        pos: [Math.cos(a) * s.r * 0.22, 0.28, Math.sin(a) * s.r * 0.22],
        rot: [-0.28, -a + Math.PI / 2, 0],
        color: '#ffc6d8'
      });
    }
    // Plump golden-yellow bouncy pollen dome + miniature raised cream-gold stamen beads
    parts.push({ geo: trackGeo(new THREE.SphereGeometry(s.r * 0.50, 18, 12)), pos: [0, 0.34, 0], scale: [1.0, 0.68, 1.0], color: '#ffd166' });
    const budGeo = trackGeo(new THREE.SphereGeometry(s.r * 0.088, 8, 6));
    for (let b = 0; b < 9; b++) {
      const a = (b / 9) * TAU;
      const rad = b === 0 ? 0 : s.r * 0.29;
      parts.push({ geo: budGeo, pos: [Math.cos(a) * rad, 0.72 - (b === 0 ? -0.04 : 0.06), Math.sin(a) * rad], color: '#fff3b0' });
    }
    const mergedGeo = mergeParts(parts);
    uniqueGeos.forEach(g => g.dispose());
    const m = new THREE.Mesh(
      mergedGeo,
      applyCelRimShader(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          vertexColors: true,
          emissive: '#ff9ebb',
          emissiveIntensity: 0.10,
          roughness: 0.56,
          metalness: 0.02
        }),
        { rimStrength: 0.20 }
      )
    );
    const padGroup = new THREE.Group();
    padGroup.position.set(s.x, terrainY(s.x, s.z) - 0.04, s.z);
    m.castShadow = true;
    m.receiveShadow = true;
    padGroup.add(m);
    attachGlbToHost(padGroup, 'prop_bounce_flower', {
      scale: s.r / 2.6,
      hideHostMaterial: false,
      fallbackMeshes: [m]
    });
    dynamicGroup.add(padGroup);
    return { ...s, w: 0, mesh: padGroup };
  });

  // 2. Sculpted Magic Gate Barriers (2) synced to WORLD_LAYOUT
  World.barriers = WORLD_LAYOUT.BARRIERS.map(b => ({ ...b, open: G.barriers[b.id] })).map(b => {
    const gy = terrainY(b.x, b.z);
    // Permanent crystal/coral gateway arch pillars flanking the barrier
    const archParts = [];
    const pillarGeo = new THREE.CylinderGeometry(0.65, 0.92, 4.8, 7);
    const capCryGeo = new THREE.ConeGeometry(0.75, 1.4, 6);
    for (const side of [-1, 1]) {
      archParts.push({ geo: pillarGeo, pos: [side * (b.r * 0.88), 2.3, 0], color: '#e2d9f3' });
      archParts.push({ geo: capCryGeo, pos: [side * (b.r * 0.88), 5.3, 0], color: b.col });
    }
    const archBeam = new THREE.TorusGeometry(b.r * 0.88, 0.34, 7, 16, Math.PI);
    archParts.push({ geo: archBeam, pos: [0, 4.5, 0], scale: [1, 0.38, 1], color: b.col });
    const archMesh = new THREE.Mesh(
      mergeParts(archParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, emissive: b.col, emissiveIntensity: 0.14 })
    );
    archMesh.position.set(b.x, gy, b.z);
    archMesh.castShadow = true;
    archParts.forEach(p => p.geo.dispose());
    dynamicGroup.add(archMesh);
    // Swap cyan torus gateway to Blender-crafted Enchanted Stone & Crystal Archway!
    mountHeroLandmark(dynamicGroup, 'prop_gate_arch', [b.x, gy, b.z], {
      scale: [b.r * 0.88, b.r * 0.46, b.r * 0.48],
      fallbackMeshes: [archMesh]
    });

    const curtain = new THREE.Mesh(
      new THREE.CylinderGeometry(b.r * 0.94, b.r * 0.96, 4.6, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: b.col,
        emissive: b.col,
        emissiveIntensity: 0.24,
        roughness: 0.45,
        transparent: true,
        opacity: 0.30,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    curtain.position.set(b.x, gy + 2.3, b.z);
    curtain.visible = !b.open;
    dynamicGroup.add(curtain);
    if (!initStaticCollidersDone) {
      for (const side of [-1, 1]) {
        const px = b.x + side * (b.r * 0.88);
        _app.Collision?.registerStatic?.({
          kind: 'circle', x: px, z: b.z, r: 0.92,
          baseY: gy - 0.5, topY: gy + 5.9,
          jumpable: false, camBlock: true, tag: 'gateway_pillar'
        });
        worldObstacles.push({ x: px, z: b.z, r: 1.0 });
      }
    }
    return { ...b, mesh: curtain };
  });

  // 3. Articulated 3D Axolotl NPCs
  World.npcs = createNpcs3D(dynamicGroup, _app);

  // 4. Musical Blossom Pads (5) — pad.mesh MUST be THREE.Mesh with .material.color & .emissiveIntensity
  const ringRimParts = [];
  const ringRimGeo = new THREE.TorusGeometry(2.15, 0.20, 6, 16);
  const ringCenter = SQUISHIES[1];
  World.ring = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU - Math.PI / 2;
    const x = ringCenter.x + Math.cos(a) * 9.5, z = ringCenter.z + Math.sin(a) * 8.5;
    const col = ['#ff85a1', '#fbb1bd', '#ffd166', '#95f2d9', '#c8b6ff'][i];
    const lotusParts = [{ geo: new THREE.CylinderGeometry(1.15, 1.35, 0.34, 12) }];
    const petalGeo = new THREE.SphereGeometry(0.75, 8, 6);
    petalGeo.scale(0.85, 0.25, 1.35);
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * TAU;
      lotusParts.push({ geo: petalGeo, pos: [Math.cos(pa) * 1.35, 0.08, Math.sin(pa) * 1.35], rot: [0, -pa + Math.PI / 2, 0] });
    }
    const lotusGeo = mergeParts(lotusParts);
    lotusParts.forEach(p => p.geo.dispose());
    const m = new THREE.Mesh(
      lotusGeo,
      new THREE.MeshStandardMaterial({
        color: G.squishies[1] ? col : '#f4ecf7',
        emissive: col,
        emissiveIntensity: G.squishies[1] ? 0.30 : 0.06,
        roughness: 0.48
      })
    );
    const py = terrainY(x, z) + 0.16;
    ringRimParts.push({ geo: ringRimGeo, pos: [x, py - 0.05, z], rot: [Math.PI / 2, 0, 0] });
    m.position.set(x, py, z);
    m.castShadow = false;
    m.receiveShadow = true;
    attachGlbToHost(m, 'prop_melody_pad', { scale: 1.0, castShadow: false, receiveShadow: true, emissive: col, emissiveIntensity: 0.12 });
    dynamicGroup.add(m);
    return { x, z, lit: G.squishies[1], col, i, mesh: m };
  });
  const ringRimsMesh = new THREE.Mesh(
    mergeParts(ringRimParts),
    new THREE.MeshStandardMaterial({ color: '#e5ddd5', roughness: 0.78 })
  );
  ringRimsMesh.castShadow = false;
  ringRimsMesh.receiveShadow = true;
  ringRimGeo.dispose();
  dynamicGroup.add(ringRimsMesh);
  dynamicReflectionSkips.push(ringRimsMesh);

  // 5. Glow-Tadpoles (3) — td.mesh supports .position.set(...)
  const tadEyeMat = new THREE.MeshStandardMaterial({ color: '#24142c', roughness: 0.28 });
  const tadEyeBase = new THREE.SphereGeometry(0.13, 6, 6);
  const tadEyesGeo = mergeParts([
    { geo: tadEyeBase, pos: [-0.26, 0.20, 0.56] },
    { geo: tadEyeBase, pos: [0.26, 0.20, 0.56] }
  ]);
  tadEyeBase.dispose();
  World.tads = WORLD_LAYOUT.TADPOLES.map(td => ({
    ...td, follow: false, home: G.squishies[4]
  })).map(td => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshStandardMaterial({ color: td.col, emissive: td.col, emissiveIntensity: 0.28, roughness: 0.40 })
    );
    body.scale.set(0.95, 0.85, 1.25);
    body.castShadow = false;
    const tailGeo = new THREE.PlaneGeometry(0.14, 1.05, 1, 5);
    tailGeo.rotateX(Math.PI / 2);
    tailGeo.rotateZ(Math.PI / 2);
    tailGeo.translate(0, 0, -0.95);
    const tp = tailGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const z = tp.getZ(i);
      tp.setX(i, tp.getX(i) + Math.sin(z * 4.5) * 0.16);
    }
    tailGeo.computeVertexNormals();
    const tail = new THREE.Mesh(
      tailGeo,
      new THREE.MeshStandardMaterial({ color: td.col, emissive: td.col, emissiveIntensity: 0.24, roughness: 0.45, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    tail.castShadow = false;
    const eyes = new THREE.Mesh(tadEyesGeo, tadEyeMat);
    eyes.castShadow = false;
    grp.add(body, tail, eyes);
    grp.position.set(td.x, terrainY(td.x, td.z) + 0.7, td.z);
    dynamicGroup.add(grp);
    return { ...td, mesh: grp, tail };
  });

  // 6. Giant Clamshells (3) — c.mesh MUST be THREE.Mesh with .material.emissive
  const innerPearlGeo = new THREE.SphereGeometry(0.55, 14, 12);
  const innerPearlMat = new THREE.MeshPhysicalMaterial({ color: '#ffeef6', emissive: '#ffd166', emissiveIntensity: 0.22, clearcoat: 0.28, iridescence: 0.35, roughness: 0.28 });
  World.clams = WORLD_LAYOUT.CLAMS.map(([x, z]) => ({ x, z })).map(c => {
    const open = G.squishies[7];
    const makeValve = () => {
      const v = new THREE.SphereGeometry(1.75, 20, 10, 0, TAU, 0, Math.PI * 0.48);
      const vp = v.attributes.position;
      for (let i = 0; i < vp.count; i++) {
        const x = vp.getX(i), y = vp.getY(i), z = vp.getZ(i);
        const ang = Math.atan2(z, x);
        const flute = Math.sin(ang * 14) * 0.10 * (Math.hypot(x, z) / 1.75);
        vp.setY(i, y * 0.42 + flute);
      }
      v.computeVertexNormals();
      return v;
    };
    const vBot = makeValve();
    vBot.rotateX(Math.PI);
    const vTop = makeValve();
    const clamGeo = mergeParts([
      { geo: vBot, pos: [0, -0.05, 0] },
      { geo: vTop, pos: [0, 0.25, -0.35], rot: [-0.45, 0, 0] }
    ]);
    vBot.dispose(); vTop.dispose();
    const m = new THREE.Mesh(
      clamGeo,
      new THREE.MeshStandardMaterial({
        color: '#ffafcc',
        emissive: open ? '#fff3b0' : '#120814',
        emissiveIntensity: 0.22,
        roughness: 0.48
      })
    );
    const innerPearl = new THREE.Mesh(innerPearlGeo, innerPearlMat);
    innerPearl.position.set(0, 0.34, 0.25);
    innerPearl.castShadow = false;
    m.add(innerPearl);
    m.position.set(c.x, terrainY(c.x, c.z) + 0.55, c.z);
    m.castShadow = false;
    attachGlbToHost(m, 'prop_giant_clam', {
      pos: [0, -0.34, 0],
      scale: 1.05,
      castShadow: true,
      fallbackMeshes: [innerPearl]
    });
    dynamicGroup.add(m);
    if (!initStaticCollidersDone) {
      const cy = terrainY(c.x, c.z);
      _app.Collision?.registerStatic?.({
        kind: 'circle', x: c.x, z: c.z, r: 1.65,
        baseY: cy - 0.4, topY: cy + 1.10,
        jumpable: true, camBlock: false, tag: 'clamshell'
      });
    }
    return { ...c, open, mesh: m };
  });

  // 7. Water Boost Rings (3) & Beach Hoops (5)
  World.rings = WORLD_LAYOUT.SPEED_RINGS.map(([x, z]) => ({ x, z })).map(r => {
    const rParts = [{ geo: new THREE.TorusGeometry(2.2, 0.22, 10, 26), color: '#ffd166' }];
    const starGeo = new THREE.OctahedronGeometry(0.32, 0);
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * TAU;
      rParts.push({ geo: starGeo, pos: [Math.cos(ka) * 2.2, Math.sin(ka) * 2.2, 0], color: k % 2 === 0 ? '#ff9ebb' : '#fff3b0' });
    }
    const m = new THREE.Mesh(
      mergeParts(rParts),
      new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, emissive: '#ff9f1c', emissiveIntensity: 0.22, roughness: 0.40 })
    );
    rParts.forEach(p => p.geo.dispose());
    m.position.set(r.x, WATER_Y + 1.4, r.z);
    m.rotation.y = 0.8;
    attachGlbToHost(m, 'prop_magic_ring', { scale: 1.0, castShadow: false });
    dynamicGroup.add(m);
    return { ...r, mesh: m };
  });

  World.hoops = WORLD_LAYOUT.BEACH_HOOPS.map(h => ({ ...h })).map(h => {
    const hParts = [{ geo: new THREE.TorusGeometry(2.4, 0.22, 10, 26) }];
    const flGeo = new THREE.SphereGeometry(0.30, 6, 5);
    flGeo.scale(1.1, 1.1, 0.5);
    for (let k = 0; k < 6; k++) {
      const ka = (k / 6) * TAU;
      hParts.push({ geo: flGeo, pos: [Math.cos(ka) * 2.4, Math.sin(ka) * 2.4, 0] });
    }
    const baseCol = h.start ? '#ff4d88' : '#ffd166';
    const m = new THREE.Mesh(
      mergeParts(hParts),
      new THREE.MeshStandardMaterial({ color: baseCol, emissive: baseCol, emissiveIntensity: 0.22, roughness: 0.42 })
    );
    hParts.forEach(p => p.geo.dispose());
    m.position.set(h.x, terrainY(h.x, h.z) + 1.6, h.z);
    m.visible = !G.squishies[9];
    attachGlbToHost(m, 'prop_magic_ring', { scale: 1.06, castShadow: false });
    dynamicGroup.add(m);
    return { ...h, lit: false, mesh: m };
  });

  // 8. Crystal Chimes (3) & Yuzu Buds (3)
  World.chimes = WORLD_LAYOUT.CHIMES.map(ch => ({ ...ch })).map(ch => {
    const lit = G.squishies[10];
    const shaft = new THREE.CylinderGeometry(0.85, 0.55, 2.2, 6);
    const tipTop = new THREE.ConeGeometry(0.85, 0.75, 6); tipTop.translate(0, 1.47, 0);
    const tipBot = new THREE.ConeGeometry(0.55, 0.65, 6); tipBot.rotateX(Math.PI); tipBot.translate(0, -1.42, 0);
    const chimeGeo = mergeParts([{ geo: shaft }, { geo: tipTop }, { geo: tipBot }]);
    shaft.dispose(); tipTop.dispose(); tipBot.dispose();
    const m = new THREE.Mesh(
      chimeGeo,
      new THREE.MeshPhysicalMaterial({
        color: lit ? ch.col : '#5e548e',
        emissive: lit ? ch.col : '#18102e',
        emissiveIntensity: 0.28,
        roughness: 0.34,
        clearcoat: 0.28,
        iridescence: 0.40
      })
    );
    const cap = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.10, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#ffd166', metalness: 0.65, roughness: 0.25 })
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 1.65;
    m.add(cap);
    m.position.set(ch.x, terrainY(ch.x, ch.z) + 2.2, ch.z);
    attachGlbToHost(m, 'prop_crystal_chime', { scale: 1.05, castShadow: false, fallbackMeshes: [cap] });
    dynamicGroup.add(m);
    return { ...ch, lit, baseY: terrainY(ch.x, ch.z) + 2.2, mesh: m };
  });

  World.buds = WORLD_LAYOUT.BOSS_BUDS.map(([x, z]) => ({ x, z })).map(b => {
    const budParts = [];
    const fruit = new THREE.SphereGeometry(1.18, 14, 12);
    fruit.scale(1.05, 0.92, 1.05);
    budParts.push({ geo: fruit, pos: [0, 0.25, 0], color: '#ffd166' });
    const stem = new THREE.CylinderGeometry(0.08, 0.12, 0.45, 6);
    budParts.push({ geo: stem, pos: [0, 1.38, 0], color: '#38b000' });
    const calyxGeo = new THREE.ConeGeometry(0.45, 1.15, 5);
    for (let k = 0; k < 5; k++) {
      const ka = (k / 5) * TAU;
      budParts.push({ geo: calyxGeo, pos: [Math.cos(ka) * 0.78, -0.35, Math.sin(ka) * 0.78], rot: [Math.sin(ka) * 0.95, ka, -Math.cos(ka) * 0.95], color: '#52b788' });
    }
    const m = new THREE.Mesh(
      mergeParts(budParts),
      new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, emissive: '#ff9f1c', emissiveIntensity: 0.18, roughness: 0.46 })
    );
    budParts.forEach(p => p.geo.dispose());
    m.position.set(b.x, terrainY(b.x, b.z) + 1.05, b.z);
    m.visible = !G.squishies[11];
    attachGlbToHost(m, 'prop_yuzu_bud', { scale: 1.0, castShadow: true });
    dynamicGroup.add(m);
    return { ...b, mesh: m };
  });
  World.yuzus = [];

  // 9. 3D King Wobble Boss & 12 Sculpted 3D Squishies
  Boss.cured = G.squishies[11];
  Boss.hits = Boss.cured ? 3 : 0;
  createBoss3D(dynamicGroup, _app);
  World.squishes3D = createSquishies3D(dynamicGroup, _app);

  // 10. Secret Golden Yuzus (5) — 1 merged shrine pedestals mesh + rotating Golden Yuzus
  const pedBaseGeo = new THREE.CylinderGeometry(1.15, 1.35, 0.45, 8);
  const pedTopGeo = new THREE.CylinderGeometry(0.75, 0.95, 0.55, 8);
  const allPedParts = [];
  const statuePositions = WORLD_LAYOUT.YUZU_STATUES;
  for (const [x, z] of statuePositions) {
    const gy = terrainY(x, z);
    allPedParts.push({ geo: pedBaseGeo, pos: [x, gy + 0.22, z], color: '#d8cfe0' });
    allPedParts.push({ geo: pedTopGeo, pos: [x, gy + 0.72, z], color: '#efe6f5' });
  }
  const statuePedsMesh = new THREE.Mesh(
    mergeParts(allPedParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })
  );
  pedBaseGeo.dispose();
  pedTopGeo.dispose();
  statuePedsMesh.castShadow = true;
  statuePedsMesh.receiveShadow = true;
  dynamicGroup.add(statuePedsMesh);

  World.statues = statuePositions.map(([x, z], i) => {
    const gy = terrainY(x, z);
    const yuzuParts = [
      { geo: new THREE.SphereGeometry(0.86, 14, 12), scale: [1.06, 0.92, 1.06], color: '#ffd166' },
      { geo: new THREE.CylinderGeometry(0.07, 0.10, 0.35, 6), pos: [0, 0.92, 0], color: '#38b000' },
      { geo: new THREE.SphereGeometry(0.32, 8, 6), pos: [0.28, 0.96, 0], rot: [0, 0, -0.5], scale: [1.3, 0.35, 0.7], color: '#52b788' },
      { geo: new THREE.TorusGeometry(1.22, 0.08, 6, 20), rot: [0.35, 0, 0], color: '#fff3b0' }
    ];
    const m = new THREE.Mesh(
      mergeParts(yuzuParts),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        emissive: '#ff9f1c',
        emissiveIntensity: 0.22,
        metalness: 0.22,
        roughness: 0.38
      })
    );
    yuzuParts.forEach(p => p.geo.dispose());
    m.position.set(x, gy + 1.85, z);
    m.castShadow = false;
    m.visible = !G.yuzuStatues[i];
    attachGlbToHost(m, 'prop_golden_yuzu', { scale: 1.0, castShadow: true });
    dynamicGroup.add(m);
    if (!initStaticCollidersDone) {
      _app.Collision?.registerStatic?.({
        kind: 'circle', x, z, r: 1.32,
        baseY: gy - 0.4, topY: gy + 1.02,
        jumpable: true, camBlock: false, tag: 'yuzu_pedestal'
      });
    }
    return { x, z, i, mesh: m, pedMesh: i === 0 ? statuePedsMesh : null };
  });
  initStaticCollidersDone = true;

  // 11. Dewdrop Pearls (240) — breadcrumb trails along winding roads + scenic exploration clusters!
  World.pearls = [];
  const rng = seeded(884422);
  const pearlData = [];
  const pushPearl = (x, z, i) => {
    if (dist2(x, z, 0, 0) < 16) return;
    const col = ['#ff75a8', '#3fd4f5', '#c58cff', '#ffca4b'][i % 4];
    const y0 = Math.max(surfaceY(x, z), WATER_Y) + 0.85;
    const proxy = { visible: true, position: new THREE.Vector3(x, y0, z) };
    const bob = rng() * TAU;
    pearlData.push({ x, z, col, bob, proxy });
    World.pearls.push({ x, z, got: false, resp: 0, bob, col, mesh: proxy });
  };
  let pIdx = 0;
  // Guide trails along our handcrafted winding roads!
  for (const rd of WORLD_LAYOUT.ROADS) {
    const pts = rd.pts;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
      const steps = Math.max(1, Math.min(4, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 36)));
      for (let s = 0; s < steps; s++) {
        const f = (s + 0.5) / steps;
        pushPearl(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, pIdx++);
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * 980 - 490, z = rng() * 860 - 430;
    pushPearl(x, z, pIdx++);
  }

  if (!pearlGeoShared) {
    pearlGeoShared = new THREE.SphereGeometry(0.32, 18, 14);
    pearlGeoShared.scale(1.0, 1.06, 1.0);
  }
  if (!pearlMatShared) {
    pearlMatShared = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
      iridescence: 0.52,
      roughness: 0.26,
      envMapIntensity: 0.62,
      emissive: '#ffffff',
      emissiveIntensity: 0.18
    });
    pearlMatShared.customProgramCacheKey = () => 'pearl_inst_emissive_v1';
    pearlMatShared.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         #ifdef USE_INSTANCING_COLOR
           totalEmissiveRadiance *= vColor.rgb;
         #endif`
      );
    };
  }
  // Delicate orbiting brushed-gold celestial star-filigree ring around every Dewdrop Pearl!
  if (!pearlHaloGeoShared) {
    const hParts = [
      { geo: new THREE.TorusGeometry(0.47, 0.022, 8, 28), rot: [Math.PI / 2, 0, 0], color: '#f6c867' },
      { geo: new THREE.OctahedronGeometry(0.082, 0), pos: [0.47, 0, 0], scale: [1.0, 1.35, 0.55], color: '#fff3b0' },
      { geo: new THREE.OctahedronGeometry(0.066, 0), pos: [-0.47, 0, 0], scale: [1.0, 1.25, 0.55], color: '#ffd166' }
    ];
    pearlHaloGeoShared = mergeParts(hParts);
    hParts.forEach(p => p.geo.dispose());
    pearlHaloMatShared = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: '#ffffff',
      emissive: '#ffd166',
      emissiveIntensity: 0.24,
      roughness: 0.30,
      metalness: 0.55
    });
  }
  const dummy = new THREE.Object3D();
  pearlInstMesh = new THREE.InstancedMesh(pearlGeoShared, pearlMatShared, pearlData.length);
  pearlInstMesh.frustumCulled = false;
  pearlHaloInstMesh = new THREE.InstancedMesh(pearlHaloGeoShared, pearlHaloMatShared, pearlData.length);
  pearlHaloInstMesh.frustumCulled = false;
  pearlData.forEach((pd, i) => {
    dummy.position.copy(pd.proxy.position);
    dummy.rotation.set(0, pd.bob, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    pearlInstMesh.setMatrixAt(i, dummy.matrix);
    pearlInstMesh.setColorAt(i, _tmpCol.set(pd.col));
    dummy.rotation.set(0.32, pd.bob, -0.22);
    dummy.updateMatrix();
    pearlHaloInstMesh.setMatrixAt(i, dummy.matrix);
  });
  pearlInstMesh.instanceMatrix.needsUpdate = true;
  if (pearlInstMesh.instanceColor) pearlInstMesh.instanceColor.needsUpdate = true;
  pearlHaloInstMesh.instanceMatrix.needsUpdate = true;
  dynamicGroup.add(pearlInstMesh, pearlHaloInstMesh);

  // Upgrade all 240+ collectible Sparkle Pearls to sculpted faceted Blender Crystal-Opal Gems + Gold Filigree Cradles!
  pearlGlbGemInst = null;
  pearlGlbCradleInst = null;
  const activeDynGroup = dynamicGroup;
  const activeFallback = pearlInstMesh;
  loadWorldAsset('prop_sparkle_gem').then(({ parts }) => {
    if (dynamicGroup !== activeDynGroup || !parts?.length) return;
    if (activeFallback && !activeDynGroup.children.includes(activeFallback)) return;
    const gemPart = parts[0];
    const gemMat = gemPart.mat.clone();
    gemMat.color = new THREE.Color('#ffffff');
    gemMat.roughness = 0.20;
    gemMat.metalness = 0.08;
    gemMat.emissive = new THREE.Color('#ffffff');
    gemMat.emissiveIntensity = 0.36;
    gemMat.envMapIntensity = 1.05;
    gemMat.customProgramCacheKey = () => 'pearl_glb_gem_v2';
    gemMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         #ifdef USE_INSTANCING_COLOR
           totalEmissiveRadiance *= vColor.rgb;
         #endif`
      );
    };
    const gInst = new THREE.InstancedMesh(gemPart.geo, gemMat, pearlData.length);
    gInst.frustumCulled = false;
    gInst.castShadow = false;
    let cInst = null;
    if (parts[1]) {
      const cMat = parts[1].mat.clone();
      cMat.envMapIntensity = 1.12;
      cInst = new THREE.InstancedMesh(parts[1].geo, cMat, pearlData.length);
      cInst.frustumCulled = false;
      cInst.castShadow = false;
    }
    const d0 = new THREE.Object3D();
    pearlData.forEach((pd, i) => {
      d0.position.copy(pd.proxy.position);
      d0.rotation.set(0, pd.bob, 0);
      d0.scale.setScalar(1.28);
      d0.updateMatrix();
      gInst.setMatrixAt(i, d0.matrix);
      gInst.setColorAt(i, _tmpCol.set(pd.col));
      if (cInst) cInst.setMatrixAt(i, d0.matrix);
    });
    gInst.instanceMatrix.needsUpdate = true;
    if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
    activeDynGroup.add(gInst);
    if (cInst) {
      cInst.instanceMatrix.needsUpdate = true;
      activeDynGroup.add(cInst);
    }
    pearlGlbGemInst = gInst;
    pearlGlbCradleInst = cInst;
    World.pearlGlbGemInst = gInst;
    World.pearlGlbCradleInst = cInst;
    if (activeFallback) activeFallback.visible = false;
    rebuildReflectionSkips(_app);
  }).catch(() => {});

  rebuildReflectionSkips(_app);
}

// ============================================================================
// PER-FRAME UPDATES & QUALITY TIER SCALING
// ============================================================================
const _uDummy = new THREE.Object3D();

export function updateWorld(t, appRef = _app) {
  const { P, World } = appRef;
  if (World && !World.windUniforms) World.windUniforms = windUniforms;
  windUniforms.uTime.value = t;
  updateWorldGlbTime(t);
  windUniforms.uPlayerPos.value.set(P.x, P.y, P.z);
  const sw = windUniforms.uSingWave.value;
  if ((P.singT || 0) > 0) {
    if (sw.z < 0) sw.set(P.x, P.z, 0.25, 16);
    else sw.z = clamp((1 - P.singT / 0.6) * sw.w, 0.25, sw.w);
  } else {
    sw.z = -1;
  }
  windUniforms.uSlideBoost.value = P.slideT > 0 ? 1.0 : Math.max(0, windUniforms.uSlideBoost.value - 0.08);
  if (appRef.camera?.position) {
    windUniforms.uCamPos.value.copy(appRef.camera.position);
  } else {
    windUniforms.uCamPos.value.set(P.x, P.y, P.z);
  }

  // Sync Faceted Crystal-Opal Sparkle Gems + Gold Filigree Cradles + Celestial Halos
  if ((pearlGlbGemInst || pearlInstMesh) && World.pearls.length) {
    const pearls = World.pearls;
    const useGlb = Boolean(pearlGlbGemInst);
    for (let i = 0; i < pearls.length; i++) {
      const pr = pearls[i];
      _uDummy.position.copy(pr.mesh.position);
      _uDummy.rotation.set(Math.sin(t * 1.9 + pr.bob) * 0.08, (pr.magSpin ? t * 11.0 : t * 2.2) + pr.bob, 0);
      _uDummy.scale.setScalar(pr.mesh.visible ? (useGlb ? 1.22 : 1) : 0);
      _uDummy.updateMatrix();
      if (useGlb) {
        pearlGlbGemInst.setMatrixAt(i, _uDummy.matrix);
        if (pearlGlbCradleInst) pearlGlbCradleInst.setMatrixAt(i, _uDummy.matrix);
      } else {
        pearlInstMesh.setMatrixAt(i, _uDummy.matrix);
      }
      if (pearlHaloInstMesh) {
        _uDummy.scale.setScalar(pr.mesh.visible ? 1.15 : 0);
        _uDummy.rotation.set(0.34 + Math.sin(t * 1.8 + pr.bob) * 0.16, -(t * 1.6 + pr.bob), -0.22);
        _uDummy.updateMatrix();
        pearlHaloInstMesh.setMatrixAt(i, _uDummy.matrix);
      }
    }
    if (useGlb) {
      pearlGlbGemInst.instanceMatrix.needsUpdate = true;
      if (pearlGlbCradleInst) pearlGlbCradleInst.instanceMatrix.needsUpdate = true;
    } else {
      pearlInstMesh.instanceMatrix.needsUpdate = true;
    }
    if (pearlHaloInstMesh) pearlHaloInstMesh.instanceMatrix.needsUpdate = true;
  }

  // Animate 36 Instanced Butterflies
  if (bfInst && bfMeta.length) {
    for (let i = 0; i < bfMeta.length; i++) {
      const b = bfMeta[i];
      const ang = t * b.spd + b.ph;
      const x = b.bx + Math.cos(ang) * b.r;
      const z = b.bz + Math.sin(ang) * b.r;
      const y = b.by + Math.sin(t * 2.6 + b.ph) * 0.45;
      _uDummy.position.set(x, y, z);
      _uDummy.rotation.set(0.18, -ang, 0);
      _uDummy.scale.setScalar(1);
      _uDummy.updateMatrix();
      bfInst.setMatrixAt(i, _uDummy.matrix);
    }
    bfInst.instanceMatrix.needsUpdate = true;
  }

  // Animate 16 Distant Circling Birds
  if (birdInst && birdMeta.length) {
    for (let i = 0; i < birdMeta.length; i++) {
      const bd = birdMeta[i];
      const ang = t * bd.spd + bd.ph;
      const x = bd.cx + Math.cos(ang) * bd.r;
      const z = bd.cz + Math.sin(ang) * bd.r;
      const y = bd.cy + Math.sin(t * 0.65 + bd.ph) * 2.2;
      const dirSign = bd.spd >= 0 ? 1 : -1;
      _uDummy.position.set(x, y, z);
      _uDummy.rotation.set(0, -ang + (dirSign > 0 ? 0 : Math.PI), 0.16 * dirSign);
      _uDummy.scale.setScalar(bd.sc);
      _uDummy.updateMatrix();
      birdInst.setMatrixAt(i, _uDummy.matrix);
    }
    birdInst.instanceMatrix.needsUpdate = true;
  }

  // Gentle chime float & glow-tadpole tail wiggle
  if (World.chimes) {
    for (let i = 0; i < World.chimes.length; i++) {
      const ch = World.chimes[i];
      ch.mesh.rotation.y = t * 0.9 + i;
      ch.mesh.position.y = ch.baseY + Math.sin(t * 2.0 + i * 1.4) * 0.18;
    }
  }
  if (World.tads) {
    for (let i = 0; i < World.tads.length; i++) {
      const td = World.tads[i];
      if (td.tail) td.tail.rotation.y = Math.sin(t * (td.follow ? 12 : 6) + i * 2) * 0.35;
    }
  }

  // Tier-based scaling (Low halves clover/flowers/petals/fireflies; syncCrystalLod disables transmission on Low)
  const tier = appRef.quality?.tier || 'High';
  if (tier !== lastWorldTier) {
    lastWorldTier = tier;
    const isLow = tier === 'Low';
    const foliageScale = isLow ? 0.5 : (tier === 'Medium' ? 0.75 : 1.0);
    if (cloverInst && cloverMax > 0) cloverInst.count = Math.max(1, Math.round(cloverMax * foliageScale));
    if (flowerInst && flowerMax > 0) flowerInst.count = Math.max(1, Math.round(flowerMax * foliageScale));
    if (petalGeo && petalMax > 0) petalGeo.setDrawRange(0, Math.max(1, Math.round(petalMax * (isLow ? 0.5 : 1.0))));
    if (fireflyGeo && fireflyMax > 0) fireflyGeo.setDrawRange(0, Math.max(1, Math.round(fireflyMax * (isLow ? 0.5 : 1.0))));
  }

  if (beaconGroup && beaconRing) {
    beaconGroup.visible = Boolean(appRef.G?.guide);
    const miss = appRef.getCurrentMission();
    beaconGroup.position.set(miss.x, terrainY(miss.x, miss.z), miss.z);
    beaconRing.scale.setScalar(1 + Math.sin(t * 4) * 0.15);
  }
}

export function spawnParticle3D(x, y, z, vx, vy, vz, col, life = 0.8) {
  if (_app.Juice) {
    _app.Juice.spawnSparkle(x, y, z, vx, vy, vz, col, life);
    return;
  }
  const { World } = _app;
  if (!dynamicGroup || World.particles.length > 75) return;
  const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false }));
  m.position.set(x, y, z);
  dynamicGroup.add(m);
  World.particles.push({ m, vx, vy, vz, life, max: life });
}

export function burst3D(x, y, z, col, count = 14) {
  if (_app.Juice) {
    _app.Juice.burst(x, y, z, col, count);
    return;
  }
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU), s = rand(2, 7);
    spawnParticle3D(x, y + 0.5, z, Math.cos(a) * s, rand(3, 8), Math.sin(a) * s, col, rand(0.4, 0.9));
  }
}
