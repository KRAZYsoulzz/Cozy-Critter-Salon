// ============================================================================
// HAND-CRAFTED 2400x2200 CONTINENT LOADER & O(1) BILINEAR SAMPLER
// Loads baked 16-bit elevation, organic winding path mask, grass mask &
// seamlessly blended multi-biome albedo from ./assets/capy/world/*.png
// ============================================================================
import * as THREE from 'three';
import { WORLD_LAYOUT } from './world-layout.js';

const { WORLD_W, WORLD_D, H_MIN, H_MAX, HEIGHTMAP_RES: SZ, BIOMES } = WORLD_LAYOUT;
const BIOME_ID_BY_CODE = BIOMES.map(b => b.id);

let _ready = false;
let _heights = new Float32Array(SZ * SZ);
let _paths = new Float32Array(SZ * SZ);
let _grass = new Float32Array(SZ * SZ);
let _codes = new Uint8Array(SZ * SZ);
let _heightDataTex = null;
let _biomeColorTex = null;

function loadImagePixels(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0);
      const idata = cx.getImageData(0, 0, img.width, img.height);
      resolve({ width: img.width, height: img.height, data: idata.data, image: img });
    };
    img.onerror = (err) => reject(new Error(`Failed to load ${url}: ${err?.message || err}`));
    img.src = url;
  });
}

function checkHalfFloatLinear(appRef) {
  const r = appRef?.renderer || appRef?.engine?.renderer;
  if (!r || typeof r.getContext !== 'function') return true;
  const gl = r.getContext();
  if (!gl) return true;
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) return true;
  return !!(gl.getExtension('OES_texture_half_float') && gl.getExtension('OES_texture_half_float_linear'));
}

export async function loadContinentMaps(appRef = null) {
  if (_ready) return { heightTex: _heightDataTex, biomeColorTex: _biomeColorTex };
  const [hImg, bImg, mImg] = await Promise.all([
    loadImagePixels('./assets/capy/world/continent_height.png'),
    loadImagePixels('./assets/capy/world/continent_biome.png'),
    loadImagePixels('./assets/capy/world/continent_masks.png')
  ]);

  const n = SZ * SZ;
  const hRaw = hImg.data;
  const bRaw = bImg.data;
  const mRaw = mImg.data;
  const span = H_MAX - H_MIN;

  const useHF = checkHalfFloatLinear(appRef) && typeof THREE.DataUtils?.toHalfFloat === 'function';
  const toHF = THREE.DataUtils?.toHalfFloat;
  const gpuData = useHF ? new Uint16Array(n * 4) : new Float32Array(n * 4);
  const colData = new Uint8Array(n * 4);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const u16 = (hRaw[p] << 8) | hRaw[p + 1];
    const h = H_MIN + (u16 / 65535.0) * span;
    const pathM = hRaw[p + 2] / 255.0;
    const grassM = mRaw[p] / 255.0;
    const code = Math.min(10, Math.max(0, Math.round(mRaw[p + 1] / 20)));

    _heights[i] = h;
    _paths[i] = pathM;
    _grass[i] = grassM;
    _codes[i] = code;

    if (useHF) {
      gpuData[p]     = toHF(h);
      gpuData[p + 1] = toHF(code / 10.0);
      gpuData[p + 2] = toHF(grassM);
      gpuData[p + 3] = toHF(pathM);
    } else {
      gpuData[p]     = h;
      gpuData[p + 1] = code / 10.0;
      gpuData[p + 2] = grassM;
      gpuData[p + 3] = pathM;
    }

    colData[p]     = bRaw[p];
    colData[p + 1] = bRaw[p + 1];
    colData[p + 2] = bRaw[p + 2];
    colData[p + 3] = 255;
  }

  _heightDataTex = new THREE.DataTexture(
    gpuData, SZ, SZ, THREE.RGBAFormat,
    useHF ? THREE.HalfFloatType : THREE.FloatType
  );
  _heightDataTex.minFilter = useHF ? THREE.LinearFilter : THREE.NearestFilter;
  _heightDataTex.magFilter = useHF ? THREE.LinearFilter : THREE.NearestFilter;
  _heightDataTex.wrapS = THREE.ClampToEdgeWrapping;
  _heightDataTex.wrapT = THREE.ClampToEdgeWrapping;
  _heightDataTex.needsUpdate = true;

  _biomeColorTex = new THREE.DataTexture(colData, SZ, SZ, THREE.RGBAFormat, THREE.UnsignedByteType);
  _biomeColorTex.colorSpace = THREE.SRGBColorSpace;
  _biomeColorTex.minFilter = THREE.LinearFilter;
  _biomeColorTex.magFilter = THREE.LinearFilter;
  _biomeColorTex.wrapS = THREE.ClampToEdgeWrapping;
  _biomeColorTex.wrapT = THREE.ClampToEdgeWrapping;
  _biomeColorTex.needsUpdate = true;

  _ready = true;
  return { heightTex: _heightDataTex, biomeColorTex: _biomeColorTex };
}

export function getContinentTextures() {
  return { heightTex: _heightDataTex, biomeColorTex: _biomeColorTex };
}

function sampleBilinear(arr, x, z) {
  const fx = (x / WORLD_W + 0.5) * (SZ - 1);
  const fz = (z / WORLD_D + 0.5) * (SZ - 1);
  const cx = fx < 0 ? 0 : (fx > SZ - 1.001 ? SZ - 1.001 : fx);
  const cz = fz < 0 ? 0 : (fz > SZ - 1.001 ? SZ - 1.001 : fz);
  const ix = cx | 0;
  const iz = cz | 0;
  const tx = cx - ix;
  const tz = cz - iz;
  const r0 = iz * SZ + ix;
  const r1 = r0 + SZ;
  const v0 = arr[r0] + (arr[r0 + 1] - arr[r0]) * tx;
  const v1 = arr[r1] + (arr[r1 + 1] - arr[r1]) * tx;
  return v0 + (v1 - v0) * tz;
}

export function sampleTerrainY(x, z) {
  if (!_ready) return 0.45;
  return sampleBilinear(_heights, x, z);
}

export function samplePathMask(x, z) {
  if (!_ready) return 0;
  return sampleBilinear(_paths, x, z);
}

export function sampleGrassMask(x, z) {
  if (!_ready) return 1;
  return sampleBilinear(_grass, x, z);
}

export function sampleBiomeCode(x, z) {
  if (!_ready) return 0;
  const ix = Math.max(0, Math.min(SZ - 1, Math.round((x / WORLD_W + 0.5) * (SZ - 1))));
  const iz = Math.max(0, Math.min(SZ - 1, Math.round((z / WORLD_D + 0.5) * (SZ - 1))));
  return _codes[iz * SZ + ix];
}

export function sampleBiomeId(x, z) {
  return BIOME_ID_BY_CODE[sampleBiomeCode(x, z)] || 'hub';
}
