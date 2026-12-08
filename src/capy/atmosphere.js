// ============================================================================
// SKY DOME, HEIGHT FOG, RIM CLOUDS, LIGHT SHAFTS, REFLECTIVE WATER & SPA
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y, WORLD_W, WORLD_D, TAU, clamp, rand, seeded, WORLD_LAYOUT } from './config.js';
import { ALPINE_POOLS } from './world-zones.js';
import { mountHeroLandmark, mountInstancedWorldProp, loadWorldAsset } from './world-glb.js';

const _sunDir = new THREE.Vector3(55, 85, 45).normalize();

function buildFogChunks(sunDir) {
  const sx = sunDir.x.toFixed(5);
  const sy = sunDir.y.toFixed(5);
  const sz = sunDir.z.toFixed(5);

  THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorldPos;
#endif
`;

  THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorldPos = ( inverse( viewMatrix ) * mvPosition ).xyz;
#endif
`;

  THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorldPos;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`;

  THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float distFog = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float distFog = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float heightBand = 1.0 - smoothstep( 0.0, 2.4, vFogWorldPos.y );
  float valleyDist = smoothstep( 125.0, 280.0, vFogDepth );
  float mistVar = 0.85 + 0.15 * sin( vFogWorldPos.x * 0.055 + vFogWorldPos.z * 0.04 ) * cos( vFogWorldPos.z * 0.065 - vFogWorldPos.x * 0.03 );
  float heightFog = heightBand * valleyDist * 0.045 * mistVar;
  float fogFactor = min( 1.0 - ( 1.0 - distFog ) * ( 1.0 - heightFog ), 0.56 );
  vec3 fogRay = vFogWorldPos - cameraPosition;
  float fogRayLen = length( fogRay );
  vec3 fogViewDir = fogRayLen > 0.001 ? fogRay / fogRayLen : vec3( 0.0, 0.0, 1.0 );
  float fogSunAmt = max( dot( fogViewDir, vec3(${sx}, ${sy}, ${sz}) ), 0.0 );
  float fogLuma = dot( fogColor, vec3( 0.2126, 0.7152, 0.0722 ) );
  float sunScatter = pow( fogSunAmt, 5.0 ) * 0.24 * smoothstep( 0.08, 0.45, fogLuma );
  vec3 sunScatterCol = mix( fogColor, vec3( 0.96, 0.84, 0.62 ) * clamp( fogLuma * 1.1, 0.2, 0.9 ), sunScatter );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, sunScatterCol, fogFactor );
#endif
`;
}

export function installHeightFog() {
  buildFogChunks(_sunDir);
}

function makeSoftPuffTex() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,250,255,0.45)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSparkleTex() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 1, 32, 32, 28);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.25, 'rgba(255,245,215,0.75)');
  g.addColorStop(0.65, 'rgba(255,220,245,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);
  // Subtle 4-point star flare
  cx.fillStyle = 'rgba(255,255,255,0.85)';
  cx.beginPath();
  cx.ellipse(32, 32, 24, 2.2, 0, 0, TAU);
  cx.ellipse(32, 32, 2.2, 24, 0, 0, TAU);
  cx.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeStoneGrainTex() {
  const rng = seeded(77201);
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#808080';
  cx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) {
    const v = Math.floor(92 + rng() * 76);
    cx.fillStyle = `rgb(${v},${v},${v})`;
    const sz = rng() < 0.2 ? 3 : 1 + (rng() < 0.35 ? 1 : 0);
    cx.fillRect(Math.floor(rng() * 128), Math.floor(rng() * 128), sz, sz);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function makeRiverStoneGeo() {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const r = 0.88
      + 0.11 * Math.sin(nx * 2.7 + nz * 1.9) * Math.cos(ny * 2.3 - nx * 1.4)
      + 0.06 * Math.sin(ny * 4.1 + nz * 3.5 + 0.8);
    let sy = ny * r;
    if (sy < -0.18) sy = -0.18 + (sy + 0.18) * 0.25;
    pos.setXYZ(i, nx * r, sy, nz * r);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function mergeStaticParts(parts) {
  let totalVerts = 0;
  const baked = parts.map(({ geo, pos, rot, scale, color }) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(pos || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
      new THREE.Vector3(...(scale || [1, 1, 1]))
    );
    g.applyMatrix4(m);
    const cnt = g.attributes.position.count;
    totalVerts += cnt;
    const col = new THREE.Color(color || '#ffffff');
    return { g, cnt, col };
  });
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const { g, cnt, col } of baked) {
    positions.set(g.attributes.position.array, off * 3);
    normals.set(g.attributes.normal.array, off * 3);
    if (g.attributes.uv) uvs.set(g.attributes.uv.array, off * 2);
    for (let i = 0; i < cnt; i++) {
      colors[(off + i) * 3] = col.r;
      colors[(off + i) * 3 + 1] = col.g;
      colors[(off + i) * 3 + 2] = col.b;
    }
    off += cnt;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

const BIOME_PALETTES = {
  hub: {
    zenith: '#217cc2', horizon: '#cdeaf4', glow: '#ffe2b0', fog: '#c2e2ec',
    cloudLit: '#ffffff', cloudShade: '#9ab9d4', beam: '#ffe8b8',
    hemiSky: '#cbe8ff', hemiGround: '#546e3c',
    fogDensity: 0.00055, cavern: 0.0
  },
  meadow: {
    zenith: '#2886ca', horizon: '#f0dfd4', glow: '#ffe2c2', fog: '#d4eae0',
    cloudLit: '#ffffff', cloudShade: '#a4bcd4', beam: '#fff0c8',
    hemiSky: '#d4f0ff', hemiGround: '#5c7840',
    fogDensity: 0.00055, cavern: 0.0
  },
  lagoon: {
    zenith: '#1686bd', horizon: '#ffd4a8', glow: '#ffc28c', fog: '#e6dcc4',
    cloudLit: '#fff9f0', cloudShade: '#9db4cc', beam: '#ffdca8',
    hemiSky: '#d8f0ff', hemiGround: '#757c52',
    fogDensity: 0.00052, cavern: 0.0
  },
  marsh: {
    zenith: '#4c3899', horizon: '#d6b6ec', glow: '#e8b6ff', fog: '#c4b2e4',
    cloudLit: '#f7eaff', cloudShade: '#8b6ec2', beam: '#ebc4ff',
    hemiSky: '#dfd0ff', hemiGround: '#5e507c',
    fogDensity: 0.00072, cavern: 0.0
  },
  cavern: {
    zenith: '#100826', horizon: '#2a1654', glow: '#5a3696', fog: '#231542',
    cloudLit: '#9a7fd1', cloudShade: '#3e296e', beam: '#9cd8ff',
    hemiSky: '#886ce0', hemiGround: '#36245e',
    fogDensity: 0.0046, cavern: 1.0
  },
  forest: {
    zenith: '#1e6e64', horizon: '#b8dfc6', glow: '#d8f5ba', fog: '#a6d2ba',
    cloudLit: '#f5fff8', cloudShade: '#74a698', beam: '#d9ffb3',
    hemiSky: '#c4f0d6', hemiGround: '#3f6445',
    fogDensity: 0.00064, cavern: 0.12
  },
  hills: {
    zenith: '#4866c2', horizon: '#f4d0de', glow: '#ffe0ed', fog: '#dfd4e8',
    cloudLit: '#fff7fb', cloudShade: '#a89dc7', beam: '#ffd6ec',
    hemiSky: '#e8e2ff', hemiGround: '#646858',
    fogDensity: 0.00054, cavern: 0.0
  },
  grotto: {
    zenith: '#0d0724', horizon: '#2e1760', glow: '#683cc4', fog: '#211342',
    cloudLit: '#a88de8', cloudShade: '#3d286e', beam: '#a3e8ff',
    hemiSky: '#987ef0', hemiGround: '#34245a',
    fogDensity: 0.0042, cavern: 1.0
  },
  peaks: {
    zenith: '#1866c2', horizon: '#d4eefc', glow: '#e6fbff', fog: '#c8e4f5',
    cloudLit: '#ffffff', cloudShade: '#92b3d6', beam: '#e6f7ff',
    hemiSky: '#d8f0ff', hemiGround: '#6b7d8a',
    fogDensity: 0.00048, cavern: 0.0
  },
  boardwalk: {
    zenith: '#1d7cc9', horizon: '#ffd1a8', glow: '#ffe0a3', fog: '#e8d8c4',
    cloudLit: '#fff7eb', cloudShade: '#a4aec7', beam: '#ffe099',
    hemiSky: '#ffe8cc', hemiGround: '#75755c',
    fogDensity: 0.00052, cavern: 0.0
  },
  canyon: {
    zenith: '#386a82', horizon: '#c5e6d4', glow: '#e0f2cf', fog: '#b8dcd0',
    cloudLit: '#f2fcf8', cloudShade: '#88aab0', beam: '#c8f7df',
    hemiSky: '#d2eee2', hemiGround: '#728878',
    fogDensity: 0.00068, cavern: 0.08
  }
};

export function createAtmosphere(scene, engine, App, heightTex) {
  const { renderer, camera, sunDirVec } = engine;
  _sunDir.copy(sunDirVec).normalize();
  buildFogChunks(_sunDir);

  if (scene.fog) scene.fog.density = BIOME_PALETTES.hub.fogDensity;

  // ============================================================================
  // 1. RAYLEIGH + MIE ATMOSPHERIC SKY DOME (DAY / GOLDEN HOUR / FIREFLY NIGHT)
  // ============================================================================
  const TIME_ORDER = ['day', 'sunset', 'night'];
  const TIME_PRESETS = {
    day: {
      label: 'Sunlit Morning',
      sub: 'Crisp valley skies & warm spring sun',
      toastCol: '#ffd166',
      sunDir: _sunDir.clone().normalize(),
      sunCol: new THREE.Color('#fff5de'),
      sunInt: 2.15,
      hemiInt: 0.92,
      envMul: 1.0,
      fogDensityMul: 1.0,
      starOpacity: 0.0,
      sunsetMix: 0.0,
      nightMix: 0.0,
      lanternGlow: 1.0,
      lotusGlow: 1.25,
      beamMul: 1.0,
      spaLight: 0.0,
      ryokanLight: 0.0,
      fireflyVis: 0.0,
      sparkleBoost: 1.0
    },
    sunset: {
      label: 'Golden Hour Sunset',
      sub: 'Warm amber skies & glowing lanterns',
      toastCol: '#ff9e72',
      sunDir: new THREE.Vector3(-76, 22, -52).normalize(),
      sunCol: new THREE.Color('#ffb26b'),
      sunInt: 2.25,
      hemiInt: 0.84,
      envMul: 0.76,
      fogDensityMul: 1.12,
      starOpacity: 0.22,
      sunsetMix: 1.0,
      nightMix: 0.0,
      lanternGlow: 1.65,
      lotusGlow: 2.15,
      beamMul: 1.15,
      spaLight: 1.5,
      ryokanLight: 2.6,
      fireflyVis: 0.42,
      sparkleBoost: 1.35,
      zenith: new THREE.Color('#3b5294'),
      horizon: new THREE.Color('#ff9b6e'),
      glow: new THREE.Color('#ffc46e'),
      fog: new THREE.Color('#e8a78c'),
      cloudLit: new THREE.Color('#ffdfb8'),
      cloudShade: new THREE.Color('#8e5f87'),
      beam: new THREE.Color('#ffc87c'),
      hemiSky: new THREE.Color('#ffc6a2'),
      hemiGround: new THREE.Color('#6a4c4b')
    },
    night: {
      label: 'Firefly Lantern Night',
      sub: 'Starlight skies, warm moonlight & glowing lanterns',
      toastCol: '#9fb8ff',
      sunDir: new THREE.Vector3(-38, 58, -68).normalize(),
      sunCol: new THREE.Color('#ffdca6'),
      sunInt: 0.96,
      hemiInt: 0.58,
      envMul: 0.34,
      fogDensityMul: 1.24,
      starOpacity: 1.0,
      sunsetMix: 0.0,
      nightMix: 1.0,
      lanternGlow: 2.85,
      lotusGlow: 3.4,
      beamMul: 0.42,
      spaLight: 4.4,
      ryokanLight: 7.8,
      fireflyVis: 1.0,
      sparkleBoost: 2.25,
      zenith: new THREE.Color('#080d29'),
      horizon: new THREE.Color('#1b2659'),
      glow: new THREE.Color('#f7da8c'),
      fog: new THREE.Color('#131c42'),
      cloudLit: new THREE.Color('#475888'),
      cloudShade: new THREE.Color('#161e3d'),
      beam: new THREE.Color('#ffd98a'),
      hemiSky: new THREE.Color('#5872b8'),
      hemiGround: new THREE.Color('#231e3f')
    }
  };

  // Current smoothly blended Time-of-Day state (starts locked on crisp 'day', 1.55s ease transition)
  const todState = {
    mode: 'day',
    autoDrift: false,
    driftT: 0,
    transT: 1,
    transDur: 1.55,
    settleT: 0,
    from: { sunsetMix: 0, nightMix: 0, starOpacity: 0, lanternGlow: 1.0, lotusGlow: 1.25, sunInt: 2.15, hemiInt: 0.92, envMul: 1.0, fogDensityMul: 1.0, beamMul: 1.0, spaLight: 0.0, ryokanLight: 0.0, fireflyVis: 0.0, sparkleBoost: 1.0, sunDir: _sunDir.clone(), sunCol: new THREE.Color('#fff5de') },
    cur:  { sunsetMix: 0, nightMix: 0, starOpacity: 0, lanternGlow: 1.0, lotusGlow: 1.25, sunInt: 2.15, hemiInt: 0.92, envMul: 1.0, fogDensityMul: 1.0, beamMul: 1.0, spaLight: 0.0, ryokanLight: 0.0, fireflyVis: 0.0, sparkleBoost: 1.0, sunDir: _sunDir.clone(), sunCol: new THREE.Color('#fff5de') }
  };

  function pushTimeToast(appRef, title, sub, col) {
    if (appRef?.Quests?.pushToast) {
      appRef.Quests.pushToast(title, sub, col, 2.8);
      return;
    }
    if (!appRef) return;
    if (!Array.isArray(appRef.ToastQueue)) appRef.ToastQueue = [];
    appRef.ToastQueue.push({ title, subtitle: sub, color: col, ttl: 2.8, t: 0 });
  }

  function applyPresetToTod(dst, src) {
    dst.sunsetMix = src.sunsetMix; dst.nightMix = src.nightMix; dst.starOpacity = src.starOpacity;
    dst.lanternGlow = src.lanternGlow; dst.lotusGlow = src.lotusGlow; dst.sunInt = src.sunInt;
    dst.hemiInt = src.hemiInt; dst.envMul = src.envMul; dst.fogDensityMul = src.fogDensityMul;
    dst.beamMul = src.beamMul; dst.spaLight = src.spaLight; dst.ryokanLight = src.ryokanLight;
    dst.fireflyVis = src.fireflyVis; dst.sparkleBoost = src.sparkleBoost;
    dst.sunDir.copy(src.sunDir); dst.sunCol.copy(src.sunCol);
  }

  function snapshotTodFrom() {
    applyPresetToTod(todState.from, todState.cur);
  }

  let glowScanDirty = true;
  function setTimeOfDay(mode, opts = {}) {
    if (mode === 'auto') {
      todState.autoDrift = true;
      App.timeOfDay = todState.mode;
      if (!opts.silent) pushTimeToast(App, 'Dynamic Sky Flow', 'Time gently drifts from sunrise to lantern night', '#ffe082');
      return todState.mode;
    }
    const targetMode = TIME_PRESETS[mode] ? mode : 'day';
    const p = TIME_PRESETS[targetMode];
    todState.autoDrift = false;
    snapshotTodFrom();
    todState.mode = targetMode;
    if (opts.instant) {
      applyPresetToTod(todState.cur, p);
      todState.transDur = 0.001;
      todState.transT = 1;
      todState.settleT = 0;
      todState.snapPalette = true;
    } else {
      todState.transDur = opts.duration ?? 1.55;
      todState.transT = 0;
      todState.settleT = 0.65;
      todState.snapPalette = false;
    }
    glowScanDirty = true;
    App.timeOfDay = targetMode;
    if (!opts.silent) pushTimeToast(App, p.label, p.sub, p.toastCol);
    return targetMode;
  }

  function cycleTimeOfDay(explicitMode) {
    if (typeof explicitMode === 'string' && (TIME_PRESETS[explicitMode] || explicitMode === 'auto')) {
      return setTimeOfDay(explicitMode);
    }
    const idx = TIME_ORDER.indexOf(todState.mode);
    const next = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    return setTimeOfDay(next);
  }

  App.timeOfDay = 'day';
  App.setTimeOfDay = setTimeOfDay;
  App.cycleTimeOfDay = cycleTimeOfDay;

  const skyUniforms = {
    uZenith: { value: new THREE.Color(BIOME_PALETTES.hub.zenith) },
    uHorizon: { value: new THREE.Color(BIOME_PALETTES.hub.horizon) },
    uGlow: { value: new THREE.Color(BIOME_PALETTES.hub.glow) },
    uFogColor: { value: new THREE.Color(BIOME_PALETTES.hub.fog) },
    uSunDir: { value: _sunDir },
    uTime: { value: 0 },
    uCavern: { value: 0 },
    uNight: { value: 0 },
    uSunset: { value: 0 },
    uStarOpacity: { value: 0 }
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        if (clipPos.w > 0.0 && clipPos.z > clipPos.w * 0.9998) {
          clipPos.z = clipPos.w * 0.9998;
        }
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uFogColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uCavern;
      uniform float uNight;
      uniform float uSunset;
      uniform float uStarOpacity;
      varying vec3 vPos;
      float skyHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float skyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), f.x),
          mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float skyFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * skyNoise(p);
          p = p * 2.07 + vec2(17.1, 31.4);
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec3 dir = normalize(vPos);
        float up = clamp(dir.y, 0.0, 1.0);
        // Frame rich zenith blue within visible third-person sky
        float skyT = smoothstep(0.005, 0.24, up);
        vec3 midSky = mix(uHorizon, uZenith, 0.68);
        vec3 sky = mix(uHorizon, mix(midSky, uZenith, pow(skyT, 0.72)), pow(skyT, 0.64));
        float horBand = exp(-max(dir.y, 0.0) * 26.0);
        sky = mix(sky, uFogColor, horBand * 0.44);
        if (dir.y < 0.0) {
          sky = mix(uFogColor, uFogColor * 0.82, clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float mieWide = pow(sunAmt, 6.0) * mix(0.24, 0.36, uSunset) * (1.0 - uCavern * 0.7) * (1.0 - uNight * 0.45);
        float mieInner = pow(sunAmt, 42.0) * mix(0.30, 0.42, uSunset) * (1.0 - uCavern * 0.7) * (1.0 - uNight * 0.35);
        sky += uGlow * (mieWide + mieInner);

        // Keep base sky crisp & saturated while capping excess luminance below selective bloom
        float baseLum = dot(sky, vec3(0.2126, 0.7152, 0.0722));
        float maxC = max(sky.r, max(sky.g, sky.b));
        if (baseLum > 0.83) sky *= 0.83 / baseLum;
        else if (maxC > 0.96) sky *= 0.96 / maxC;

        // Painterly cumulus cloud deck & distant layered mountain ridges (adapts cleanly to sunset & moonlit night!)
        float dayMask = 1.0 - smoothstep(0.15, 0.75, uCavern);
        if (dayMask > 0.01 && dir.y > 0.005) {
          vec2 clUv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.007, uTime * 0.003);
          float n1 = skyFbm(clUv);
          float n2 = skyFbm(clUv * 2.3 + vec2(4.2, -1.7));
          float cloudShape = smoothstep(0.47, 0.72, n1 * 0.72 + n2 * 0.28);
          float cloudFade = smoothstep(0.02, 0.16, dir.y) * (1.0 - smoothstep(0.62, 0.96, dir.y));
          float cloudAlpha = cloudShape * cloudFade * dayMask * mix(0.92, 0.36, uNight);
          float cloudLitBand = smoothstep(0.32, 0.78, n2 + sunAmt * 0.22);
          vec3 clShade = mix(uZenith * 0.88, uFogColor, 0.42);
          vec3 clLitTarget = mix(vec3(1.0, 0.99, 0.96), vec3(1.0, 0.84, 0.68), uSunset);
          clLitTarget = mix(clLitTarget, vec3(0.34, 0.42, 0.62), uNight);
          vec3 clCol = mix(clShade, clLitTarget, cloudLitBand);
          sky = mix(sky, clCol, cloudAlpha);

          // Two-tier atmospheric mountain silhouettes framing the horizon
          float az = atan(dir.z, dir.x);
          float farRidge = 0.032 + 0.048 * skyNoise(vec2(az * 3.8 + 2.1, 1.3))
                         + 0.022 * skyNoise(vec2(az * 9.5 + 5.7, 3.1));
          float nearRidge = 0.016 + 0.036 * skyNoise(vec2(az * 5.2 - 1.4, 7.9))
                          + 0.015 * skyNoise(vec2(az * 13.0 + 0.9, 2.4));
          float farMask = (1.0 - smoothstep(farRidge - 0.004, farRidge + 0.004, dir.y)) * dayMask;
          float nearMask = (1.0 - smoothstep(nearRidge - 0.003, nearRidge + 0.003, dir.y)) * dayMask;
          vec3 farMtnCol = mix(uFogColor, uZenith * vec3(0.55, 0.72, 0.74), 0.42);
          vec3 nearMtnCol = mix(uFogColor, mix(vec3(0.34, 0.50, 0.44), vec3(0.11, 0.14, 0.28), uNight), 0.54);
          sky = mix(sky, farMtnCol, farMask * 0.68);
          sky = mix(sky, nearMtnCol, nearMask * 0.85);
        }

        // Twinkling multi-layer Starfield (Cavern/Grotto + Golden Hour zenith + full Firefly Lantern Night!)
        float starAmt = clamp(max(uCavern, uStarOpacity), 0.0, 1.0);
        if (starAmt > 0.005 && dir.y > 0.02) {
          vec2 starUv = dir.xz / (dir.y + 0.35) * 28.0;
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float h1 = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float h2 = fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453);
          if (h1 > 0.76) {
            vec2 off = vec2(h1 - 0.88, h2 - 0.5) * 0.65;
            float d = length(f - off);
            float twinkle = 0.58 + 0.42 * sin(uTime * (2.2 + h2 * 4.4) + h1 * 40.0);
            float star = smoothstep(0.115, 0.01, d) * twinkle * smoothstep(0.02, 0.22, dir.y);
            vec3 starCol = mix(vec3(0.86, 0.94, 1.0), mix(vec3(1.0, 0.88, 0.68), vec3(1.0, 0.82, 0.96), uCavern), h2);
            sky += starCol * star * starAmt * (1.15 + uNight * 0.45);
          }
          // Fine sparkling star dust layer for rich Ghibli night skies
          if (uStarOpacity > 0.08) {
            vec2 fineUv = dir.xz / (dir.y + 0.32) * 56.0 + vec2(13.7, 9.2);
            vec2 fCell = floor(fineUv);
            vec2 ff = fract(fineUv) - 0.5;
            float fh1 = fract(sin(dot(fCell, vec2(113.5, 271.9))) * 43758.5453);
            float fh2 = fract(sin(dot(fCell, vec2(309.1, 149.7))) * 43758.5453);
            if (fh1 > 0.80) {
              vec2 fOff = vec2(fh1 - 0.90, fh2 - 0.5) * 0.62;
              float fd = length(ff - fOff);
              float fTw = 0.55 + 0.45 * sin(uTime * (3.0 + fh2 * 3.8) + fh1 * 55.0);
              float fStar = smoothstep(0.10, 0.015, fd) * fTw * smoothstep(0.05, 0.28, dir.y);
              sky += vec3(0.92, 0.96, 1.0) * fStar * uStarOpacity * 0.85;
            }
          }
          if (uCavern > 0.01) {
            float aurCoord = dir.x * 2.8 + sin(dir.z * 3.5 + uTime * 0.25) * 0.6;
            float rib1 = exp(-pow((dir.y - 0.34 - sin(aurCoord * 2.1 + uTime * 0.3) * 0.07) * 9.5, 2.0));
            float rib2 = exp(-pow((dir.y - 0.44 + cos(aurCoord * 1.7 - uTime * 0.22) * 0.06) * 11.0, 2.0));
            float curtain = 0.65 + 0.35 * sin(aurCoord * 7.0 + uTime * 0.6);
            vec3 aurCol = rib1 * vec3(0.30, 0.78, 0.72) + rib2 * vec3(0.68, 0.42, 0.85);
            sky += aurCol * curtain * 0.36 * uCavern * smoothstep(0.05, 0.25, dir.y);
          }
        }

        // Bright HDR solar disc (shifts smoothly into a warm luminous Harvest Moon at Night!)
        float discEdge = mix(0.9985, 0.9974, uNight);
        float sunDisc = smoothstep(discEdge, 0.9996, sunAmt);
        float sunCoreHalo = smoothstep(0.990, 0.9988, sunAmt) * mix(0.34, 0.44, uNight);
        vec3 discCol = mix(vec3(2.2, 2.0, 1.6), vec3(2.4, 1.55, 0.85), uSunset);
        discCol = mix(discCol, vec3(1.85, 1.68, 1.24), uNight);
        vec3 haloCol = mix(vec3(1.05, 0.92, 0.70), vec3(1.25, 0.74, 0.42), uSunset);
        haloCol = mix(haloCol, vec3(0.88, 0.78, 0.56), uNight);
        sky += discCol * sunDisc * (1.0 - uCavern * 0.65);
        sky += haloCol * sunCoreHalo * (1.0 - uCavern * 0.65);

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1480, 32, 20), skyMat);
  skyDome.renderOrder = -100;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // ============================================================================
  // 2. STYLIZED RIM-LIT LAYERED CLOUDS (2 INSTANCED DRAW CALLS TOTAL)
  // ============================================================================
  const cloudRng = seeded(442026);
  const cloudUniforms = {
    uSunDir: { value: _sunDir },
    uLitCol: { value: new THREE.Color(BIOME_PALETTES.hub.cloudLit) },
    uShadeCol: { value: new THREE.Color(BIOME_PALETTES.hub.cloudShade) },
    uFogColor: { value: new THREE.Color(BIOME_PALETTES.hub.fog) }
  };

  function makeCloudMat(isWispy) {
    return new THREE.ShaderMaterial({
      transparent: isWispy,
      depthWrite: !isWispy,
      fog: false,
      uniforms: cloudUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 lp = vec4(position, 1.0);
          vec3 ln = normal;
          #ifdef USE_INSTANCING
            lp = instanceMatrix * lp;
            ln = normalize(ln * inverse(mat3(instanceMatrix)));
          #endif
          vec4 wp = modelMatrix * lp;
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * ln);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uLitCol;
        uniform vec3 uShadeCol;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          float ndl = dot(N, L);
          float wrap = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
          float upMask = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          float shadeMix = smoothstep(0.15, 0.85, wrap * 0.65 + upMask * 0.45);
          vec3 col = mix(uShadeCol, uLitCol, shadeMix);

          // Golden sunlit rim & silver lining
          float viewDot = max(dot(N, V), 0.0);
          float rim = pow(1.0 - viewDot, 2.4);
          float backSun = pow(max(dot(-V, L), 0.0), 4.0);
          col += vec3(0.45, 0.36, 0.22) * rim * (0.35 + backSun * 0.85);

          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          if (lum > 0.85) col *= 0.85 / lum;

          float distXZ = length(vWorldPos.xz - cameraPosition.xz);
          float fogFade = smoothstep(130.0, 290.0, distXZ);
          col = mix(col, uFogColor, fogFade * 0.88);
          // Soft feathery edge transparency so clouds look painterly & Pixar-fluffy, never like hard spheres!
          float softEdge = smoothstep(0.06, 0.58, viewDot);
          float alpha = ${isWispy ? 'pow(viewDot, 1.55) * 0.42 * (1.0 - fogFade * 0.7)' : 'pow(softEdge, 1.25) * 0.86 * (1.0 - fogFade * 0.65)'};
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  const dummy = new THREE.Object3D();
  const puffyGroups = 24;
  const puffsPerGroup = 1;
  const puffyCount = puffyGroups * puffsPerGroup;
  const puffyMat = makeCloudMat(false);
  puffyMat.transparent = true;
  puffyMat.depthWrite = false;
  const puffyInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), puffyMat, puffyCount);
  puffyInst.frustumCulled = false;
  puffyInst.renderOrder = -4;
  const puffyMeta = [];

  for (let g = 0; g < puffyGroups; g++) {
    const gx = (cloudRng() * 2 - 1) * 195;
    const gz = (cloudRng() * 2 - 1) * 185;
    const distHor = Math.hypot(gx, gz);
    const gy = (distHor > 75 ? 26 : 36) + cloudRng() * 14;
    const spd = 0.75 + cloudRng() * 1.15;
    const sc = 3.6 + cloudRng() * 2.8;
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0, cloudRng() * TAU, 0);
    dummy.scale.set(sc * (0.95 + cloudRng() * 0.35), sc * (0.82 + cloudRng() * 0.25), sc * (0.85 + cloudRng() * 0.30));
    dummy.updateMatrix();
    puffyInst.setMatrixAt(g, dummy.matrix);
    puffyMeta.push({ gx, gz, ox: 0, oz: 0, spd });
  }
  puffyInst.instanceMatrix.needsUpdate = true;
  // Swap sky cloud geometry to Blender-sculpted billowing Pixar/Ghibli cumulus cloud mesh!
  loadWorldAsset('prop_cloud_cluster').then(({ parts }) => {
    if (parts[0]?.geo) {
      puffyInst.geometry.dispose();
      puffyInst.geometry = parts[0].geo;
      puffyInst.computeBoundingSphere();
    }
  }).catch(() => {});

  const cirrusCount = 28;
  const cirrusInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), makeCloudMat(true), cirrusCount);
  cirrusInst.frustumCulled = false;
  cirrusInst.renderOrder = -5;
  const cirrusMeta = [];
  for (let i = 0; i < cirrusCount; i++) {
    const cx = (cloudRng() * 2 - 1) * 230;
    const cz = (cloudRng() * 2 - 1) * 220;
    const cy = (Math.hypot(cx, cz) > 90 ? 28 : 40) + cloudRng() * 16;
    const spd = 0.45 + cloudRng() * 0.65;
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(0, cloudRng() * Math.PI, 0);
    dummy.scale.set(14 + cloudRng() * 10, 1.1 + cloudRng() * 0.7, 4.5 + cloudRng() * 3.5);
    dummy.updateMatrix();
    cirrusInst.setMatrixAt(i, dummy.matrix);
    cirrusMeta.push({ baseX: cx, baseZ: cz, spd });
  }
  cirrusInst.instanceMatrix.needsUpdate = true;
  scene.add(puffyInst, cirrusInst);

  // ============================================================================
  // 3. VOLUMETRIC-LOOKING LIGHT SHAFTS (1 INSTANCED DRAW CALL)
  // ============================================================================
  const shaftSpots = [
    [-22, -24, 1.15], [22, -24, 1.15], [-46, 16, 1.05], [38, 12, 1.05],
    [-290, -20, 1.25], [-360, -110, 1.15], [320, 20, 1.25],
    [-18, 255, 1.15], [-78, -264, 1.20], [-730, -180, 1.30], [10, 770, 1.35]
  ];
  const sunbeamUniforms = {
    uTime: { value: 0 },
    uBeamCol: { value: new THREE.Color(BIOME_PALETTES.hub.beam) },
    uBeamMul: { value: 1.0 }
  };
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: sunbeamUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vPhase;
      void main() {
        vUv = uv;
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = normalize(ln * inverse(mat3(instanceMatrix)));
          vPhase = dot(instanceMatrix[3].xz, vec2(0.17, 0.31));
        #else
          vPhase = 0.0;
        #endif
        vec4 wp = modelMatrix * lp;
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * ln);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBeamCol;
      uniform float uBeamMul;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      varying float vPhase;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edgeFade = pow(abs(dot(N, V)), 1.65);
        float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
        float ang = vUv.x * 6.2831853;
        float s1 = sin(ang * 5.0 + vPhase + uTime * 0.45 + vUv.y * 2.2) * 0.5 + 0.5;
        float s2 = cos(ang * 9.0 - vPhase * 1.7 - uTime * 0.32 + vUv.y * 3.8) * 0.5 + 0.5;
        float streaks = mix(0.42, 1.0, s1 * 0.6 + s2 * 0.4);
        float distCam = length(cameraPosition - vWorldPos);
        float proxFade = smoothstep(4.5, 15.0, distCam);
        float farFade = 1.0 - smoothstep(115.0, 215.0, distCam);
        float alpha = 0.135 * uBeamMul * edgeFade * vFade * streaks * proxFade * farFade;
        gl_FragColor = vec4(uBeamCol * alpha, 1.0);
      }
    `
  });
  const sunbeamInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.1, 4.4, 38, 16, 1, true),
    sunbeamMat,
    shaftSpots.length
  );
  sunbeamInst.renderOrder = 4;
  sunbeamInst.frustumCulled = false;

  const beamQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), _sunDir);
  shaftSpots.forEach(([rx, rz, sc], i) => {
    const gy = App.terrainY(rx, rz);
    dummy.position.set(rx + _sunDir.x * 14, gy + _sunDir.y * 14, rz + _sunDir.z * 14);
    dummy.quaternion.copy(beamQuat);
    dummy.scale.set(sc, 1.0, sc);
    dummy.updateMatrix();
    sunbeamInst.setMatrixAt(i, dummy.matrix);
  });
  sunbeamInst.instanceMatrix.needsUpdate = true;
  scene.add(sunbeamInst);

  // ============================================================================
  // 4. PLANAR REFLECTION CAMERA + WATER SHADER + CENTRAL HOT SPRING
  // ============================================================================
  let currentTier = 'high';
  const WATER_NOISE_GLSL = `
    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise2D(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2(vec2 p) {
      return noise2D(p) * 0.65 + noise2D(p * 2.17 + 7.4) * 0.35;
    }
    float voronoiEdge(vec2 x, float t) {
      vec2 n = floor(x);
      vec2 f = fract(x);
      float d1 = 8.0;
      float d2 = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = vec2(hash21(n + g), hash21(n + g + 17.3));
          o = 0.5 + 0.42 * sin(t * 1.15 + 6.2831 * o);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; }
          else if (d < d2) { d2 = d; }
        }
      }
      float edge = sqrt(d2) - sqrt(d1);
      return pow(1.0 - smoothstep(0.0, 0.42, edge), 2.5);
    }
  `;
  const reflectRT = new THREE.WebGLRenderTarget(384, 384, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
    depthBuffer: true
  });
  const reflectCam = new THREE.PerspectiveCamera(camera.fov, camera.aspect, camera.near, 1450);
  const reflectMatrix = new THREE.Matrix4();
  const _camDir = new THREE.Vector3();
  const _lookTgt = new THREE.Vector3();
  const _clipPlane = new THREE.Plane();
  const _clipNormalMat = new THREE.Matrix3();
  const _clipVec = new THREE.Vector4();
  const _clipQ = new THREE.Vector4();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _frustum = new THREE.Frustum();
  const _projScreenMat = new THREE.Matrix4();

  const waterUniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uWaterY: { value: WATER_Y },
      uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_D) },
      uSunDir: { value: _sunDir },
      uHeightMap: { value: heightTex },
      uReflectTex: { value: null },
      uReflectMat: { value: reflectMatrix },
      uHasReflect: { value: 1 },
      uSkyTop: { value: new THREE.Color(BIOME_PALETTES.hub.zenith) },
      uSkyBot: { value: new THREE.Color(BIOME_PALETTES.hub.fog) },
      uDeep: { value: new THREE.Color('#004a87') },
      uMid: { value: new THREE.Color('#00a6d6') },
      uShallow: { value: new THREE.Color('#2ce6cb') },
      uCavern: { value: 0 },
      uCausticsTex: { value: null },
      uHasCaustics: { value: 0 }
    }
  ]);
  waterUniforms.uReflectTex.value = reflectRT.texture;
  const causPlaceholderCv = document.createElement('canvas');
  causPlaceholderCv.width = 2; causPlaceholderCv.height = 2;
  const causPlaceholderCtx = causPlaceholderCv.getContext('2d');
  causPlaceholderCtx.fillStyle = '#4090a0';
  causPlaceholderCtx.fillRect(0, 0, 2, 2);
  const causPlaceholderTex = new THREE.CanvasTexture(causPlaceholderCv);
  causPlaceholderTex.wrapS = causPlaceholderTex.wrapT = THREE.RepeatWrapping;
  waterUniforms.uCausticsTex.value = causPlaceholderTex;

  // Non-overlapping localized water basins across the vast 2400x2200 continent (merged into 1 draw call!)
  const waterBasinDefs = [
    [-420, 80,   -340, 420,  58, 74],   // Heart Lake, Cavern Moat & Full Marsh Basins
    [100,  1200, -320, 1100, 84, 96],   // East Sparkle River, Sunset Lagoon Bay & East/SE Coral Sea Archipelago
    [-720, -540, -500, 150,  28, 56],   // Whispering Emerald Forest Winding River
    [-210, 175,  -810, -670, 40, 22],   // Starlight Geode Grotto Twin Star Pools
    [-125, 125,  705,  930,  32, 34]    // Misty Mushroom Canyon Grand Waterfall Lagoon
  ];
  const waterBasinBoxes = [];
  const basinGeos = [];
  for (const [minX, maxX, minZ, maxZ, segX, segZ] of waterBasinDefs) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const g = new THREE.PlaneGeometry(w, d, segX, segZ);
    g.rotateX(-Math.PI / 2);
    g.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
    const cnt = g.attributes.position.count;
    const baseArr = new Float32Array(cnt);
    baseArr.fill(WATER_Y);
    g.setAttribute('aBaseY', new THREE.BufferAttribute(baseArr, 1));
    basinGeos.push(g);
    waterBasinBoxes.push(new THREE.Box3(
      new THREE.Vector3(minX, WATER_Y - 1.5, minZ),
      new THREE.Vector3(maxX, WATER_Y + 1.5, maxZ)
    ));
  }
  for (const pool of ALPINE_POOLS) {
    const pg = new THREE.CircleGeometry(pool.r + 0.45, 32);
    pg.rotateX(-Math.PI / 2);
    pg.translate(pool.x, pool.waterY - WATER_Y, pool.z);
    const cnt = pg.attributes.position.count;
    const baseArr = new Float32Array(cnt);
    baseArr.fill(pool.waterY);
    pg.setAttribute('aBaseY', new THREE.BufferAttribute(baseArr, 1));
    basinGeos.push(pg);
  }
  const mergedWaterGeo = BufferGeometryUtils.mergeGeometries(basinGeos, false);
  basinGeos.forEach(g => g.dispose());
  mergedWaterGeo.computeBoundingBox();
  mergedWaterGeo.computeBoundingSphere();

  const SPA_R = WORLD_LAYOUT.SPA_RADIUS || 14.5;
  const spaBox = new THREE.Box3(
    new THREE.Vector3(-(SPA_R + 2), -0.5, -(SPA_R + 2)),
    new THREE.Vector3(SPA_R + 2, 2.0, SPA_R + 2)
  );

  const waterMesh = new THREE.Mesh(
    mergedWaterGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: waterUniforms,
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform mat4 uReflectMat;
        attribute float aBaseY;
        varying vec3 vWorldPos;
        varying vec4 vReflectCoord;
        varying float vWave;
        varying float vBaseY;
        void main() {
          vBaseY = aBaseY;
          vec3 p = position;
          float w = sin(p.x * 0.46 + uTime * 2.1) * 0.055
                  + cos(p.z * 0.52 - uTime * 1.8) * 0.055
                  + sin((p.x + p.z) * 0.85 + uTime * 2.7) * 0.025;
          p.y += w;
          vWave = w;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vReflectCoord = uReflectMat * wp;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform float uWaterY;
        uniform vec2 uWorldSize;
        uniform vec3 uSunDir;
        uniform sampler2D uHeightMap;
        uniform sampler2D uReflectTex;
        uniform float uHasReflect;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyBot;
        uniform vec3 uDeep;
        uniform vec3 uMid;
        uniform vec3 uShallow;
        uniform float uCavern;
        uniform sampler2D uCausticsTex;
        uniform float uHasCaustics;
        varying vec3 vWorldPos;
        varying vec4 vReflectCoord;
        varying float vWave;
        varying float vBaseY;
        ${WATER_NOISE_GLSL}

        void main() {
          vec2 hUv = clamp(vWorldPos.xz / uWorldSize + 0.5, 0.0, 1.0);
          float groundY = texture2D(uHeightMap, hUv).r;
          float rawDepth = vBaseY - groundY;
          if (rawDepth <= -0.06) discard;
          float depth = clamp(rawDepth, 0.0, 4.0);
          float isElevated = step(uWaterY + 0.5, vBaseY);

          // Dual-octave wave normals
          vec2 wp = vWorldPos.xz;
          float nx = cos(wp.x * 1.15 + uTime * 2.3 + wp.y * 0.35) * 0.075
                   + cos(wp.x * 2.7 - wp.y * 1.9 - uTime * 3.1) * 0.045;
          float nz = sin(wp.y * 1.25 - uTime * 2.0 + wp.x * 0.4) * 0.075
                   + sin(wp.y * 2.5 + wp.x * 2.1 + uTime * 2.9) * 0.045;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Depth-based turquoise gradient (darkens organically into sapphire in Cavern; milky cyan in alpine baths)
          vec3 bodyCol = mix(uShallow, uMid, smoothstep(0.05, 0.65, depth));
          bodyCol = mix(bodyCol, uDeep, smoothstep(0.65, 2.3, depth));
          bodyCol = mix(bodyCol, bodyCol * vec3(0.40, 0.50, 0.85), uCavern * 0.76);
          bodyCol = mix(bodyCol, vec3(0.46, 0.90, 0.96), isElevated * 0.34);

          // Refracted painted Ghibli water caustics + subtle Voronoi sparkle on shallow sand
          vec2 cWarp = vec2(fbm2(wp * 0.35 + uTime * 0.08), fbm2(wp * 0.35 - uTime * 0.07)) * 0.45;
          float causA = voronoiEdge(wp * 0.42 + cWarp + N.xz * 1.8, uTime);
          float causB = voronoiEdge(wp * 0.76 - cWarp * 0.7 + vec2(uTime * 0.14, -uTime * 0.11), -uTime * 0.85);
          float procCaus = clamp(causA * 0.72 + causB * 0.50, 0.0, 1.0);
          vec2 cUvA = wp * 0.092 + N.xz * 0.42 + vec2(uTime * 0.030, uTime * 0.020);
          vec2 cUvB = wp * 0.142 - N.xz * 0.30 + vec2(-uTime * 0.024, uTime * 0.032);
          float tCausA = dot(texture2D(uCausticsTex, cUvA).rgb, vec3(0.28, 0.56, 0.16));
          float tCausB = dot(texture2D(uCausticsTex, cUvB).rgb, vec3(0.28, 0.56, 0.16));
          float texCaus = smoothstep(0.45, 0.92, tCausA * 0.62 + tCausB * 0.52);
          float caus = mix(procCaus, clamp(texCaus * 0.80 + causA * 0.34, 0.0, 1.0), uHasCaustics);
          float causMask = smoothstep(0.03, 0.22, depth) * (1.0 - smoothstep(1.25, 2.5, depth));
          vec3 causCol = mix(vec3(0.36, 0.95, 0.90), vec3(0.40, 0.58, 0.96), uCavern);
          bodyCol += causCol * caus * causMask * 0.56;

          // Schlick Fresnel + Planar Reflection (kept jewel-toned)
          float fresnel = 0.02 + 0.52 * pow(1.0 - max(dot(N, V), 0.0), 4.4);
          vec3 R = reflect(-V, N);
          vec3 coolReflBot = mix(uSkyBot, vec3(0.24, 0.62, 0.85), 0.45 * (1.0 - uCavern));
          vec3 skyRefl = mix(coolReflBot, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.65));
          skyRefl += vec3(0.45, 0.34, 0.18) * pow(max(dot(R, L), 0.0), 16.0) * (1.0 - uCavern * 0.65);

          vec3 reflCol = skyRefl;
          if (isElevated < 0.5 && uHasReflect > 0.5 && vReflectCoord.w > 0.01) {
            vec2 rUv = (vReflectCoord.xy / vReflectCoord.w) * 0.5 + 0.5 + N.xz * 0.045;
            float inBounds = step(0.002, rUv.x) * step(rUv.x, 0.998) * step(0.002, rUv.y) * step(rUv.y, 0.998);
            vec3 planar = texture2D(uReflectTex, clamp(rUv, 0.002, 0.998)).rgb;
            reflCol = mix(skyRefl, planar, inBounds * 0.85);
          }

          vec3 col = mix(bodyCol, reflCol, clamp(fresnel, 0.03, 0.52));

          // Organic frothy shoreline foam + gentle lapping wave ridge
          float foamFbm = fbm2(wp * 1.45 + vec2(uTime * 0.32, -uTime * 0.24));
          float foamLace = smoothstep(0.36, 0.72, foamFbm + caus * 0.24);
          float shoreBand = smoothstep(0.26, 0.015, depth) * smoothstep(0.0, 0.035, depth);
          float lapPhase = uTime * 2.2 - depth * 12.0 + foamFbm * 2.6;
          float lapRing = smoothstep(0.55, 0.08, depth) * smoothstep(0.68, 0.95, sin(lapPhase)) * smoothstep(0.32, 0.65, foamFbm);
          float foam = clamp(shoreBand * (0.38 + 0.62 * foamLace) + lapRing * 0.55, 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.84, 0.92, 0.94), mix(uSkyBot, vec3(0.55, 0.58, 0.80), 0.5), uCavern * 0.68);
          col = mix(col, foamCol, foam * 0.86);

          // Sparkling HDR sun glints (triggers subtle selective bloom)
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0);
          float specSoft = pow(ndh, 120.0) * 0.20;
          float glint = pow(ndh, 380.0) * 0.65 * (0.55 + 0.45 * foamFbm) * (1.0 - uCavern * 0.5);
          col += vec3(1.0, 0.92, 0.74) * (specSoft + glint);

          float alpha = clamp(smoothstep(0.0, 0.24, depth) * mix(0.84, 0.97, smoothstep(0.12, 1.15, depth)) + foam * 0.18, 0.0, 0.98);
          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }
      `
    })
  );
  waterMesh.position.y = WATER_Y;
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);

  // ============================================================================
  // 5. CENTRAL RAINBOW HOT SPRING (RAISED ABOVE SAND + MARBLE BASIN + STEAM)
  // ============================================================================
  const spaUniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uSunDir: { value: _sunDir },
      uSkyTop: { value: new THREE.Color(BIOME_PALETTES.hub.zenith) },
      uSkyBot: { value: new THREE.Color(BIOME_PALETTES.hub.fog) },
      uCausticsTex: { value: causPlaceholderTex },
      uHasCaustics: { value: 0 }
    }
  ]);

  const spaMesh = new THREE.Mesh(
    new THREE.CircleGeometry(SPA_R + 0.15, 72).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: spaUniforms,
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          float d = length(p.xz);
          p.y += sin(d * 1.4 - uTime * 2.6) * 0.015;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyBot;
        uniform sampler2D uCausticsTex;
        uniform float uHasCaustics;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        ${WATER_NOISE_GLSL}
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);

          // Pixar jewel mineral pool depth: crystal-aqua shallow rim -> luminous turquoise mid -> deep sapphire-teal center
          float depth = 1.0 - smoothstep(0.62, 1.0, r);
          vec3 rimCol = vec3(0.54, 0.90, 0.92);
          vec3 midCol = vec3(0.08, 0.70, 0.78);
          vec3 centerCol = vec3(0.03, 0.42, 0.70);
          vec3 baseCol = mix(rimCol, midCol, smoothstep(0.0, 0.44, depth));
          baseCol = mix(baseCol, centerCol, smoothstep(0.44, 1.0, depth));

          // Swirling painted Ghibli mineral caustics + subtle sunlit shimmer inside the spa
          vec2 warp = vec2(fbm2(vWorldPos.xz * 0.36 + uTime * 0.10), fbm2(vWorldPos.xz * 0.36 - uTime * 0.08)) * 0.85;
          vec2 swirl = vec2(sin(ang + uTime * 0.45), cos(ang - uTime * 0.42)) * 0.55 + warp;
          float cFine = voronoiEdge(vWorldPos.xz * 0.48 + swirl, uTime * 0.90);
          float cSub = voronoiEdge(vWorldPos.xz * 0.86 - swirl * 0.65, -uTime * 0.72);
          float swirlRibbon = 0.5 + 0.5 * sin(r * 6.5 - ang * 2.0 + warp.x * 2.4 - uTime * 1.4);
          float procSpaCaus = clamp(cFine * 0.48 + cSub * 0.32 + swirlRibbon * 0.24, 0.0, 1.0);
          vec2 sUvA = vWorldPos.xz * 0.112 + swirl * 0.055 + vec2(uTime * 0.026, -uTime * 0.020);
          vec2 sUvB = vWorldPos.xz * 0.165 - swirl * 0.045 + vec2(-uTime * 0.022, uTime * 0.028);
          float sTexA = dot(texture2D(uCausticsTex, sUvA).rgb, vec3(0.28, 0.56, 0.16));
          float sTexB = dot(texture2D(uCausticsTex, sUvB).rgb, vec3(0.28, 0.56, 0.16));
          float sTexCaus = smoothstep(0.44, 0.90, sTexA * 0.60 + sTexB * 0.52);
          float caus = mix(procSpaCaus, clamp(sTexCaus * 0.76 + swirlRibbon * 0.24 + cFine * 0.22, 0.0, 1.0), uHasCaustics);
          vec3 causticCol = mix(vec3(0.76, 0.98, 1.0), vec3(1.0, 0.92, 0.72), 0.35 + 0.25 * sin(ang * 2.0 + uTime));
          baseCol += causticCol * caus * (0.28 + 0.15 * depth);

          // Wave normal + Fresnel sky/sun glints
          float nx = cos(vWorldPos.x * 2.1 + uTime * 2.5) * 0.06 + cos(r * 14.0 - uTime * 3.0) * p.x * 0.04;
          float nz = sin(vWorldPos.z * 2.1 - uTime * 2.2) * 0.06 + cos(r * 14.0 - uTime * 3.0) * p.y * 0.04;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          float fresnel = 0.04 + 0.72 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
          vec3 R = reflect(-V, N);
          vec3 skyRefl = mix(uSkyBot, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.65));
          vec3 col = mix(baseCol, skyRefl, clamp(fresnel * 0.58, 0.04, 0.5));

          // Organic frothy mineral bubbles along outer stone rim (creamy pearl white foam)
          float rimBub = fbm2(vWorldPos.xz * 2.2 + vec2(uTime * 0.24, -uTime * 0.20));
          float rimBand = smoothstep(0.84, 0.985, r);
          float rimFoam = rimBand * smoothstep(0.32, 0.70, rimBub + caus * 0.28);
          col = mix(col, vec3(0.97, 0.99, 1.0), rimFoam * 0.84);

          // Warm HDR golden diamond sun sparkles
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0);
          float glint = pow(ndh, 200.0) * 0.75 + pow(ndh, 42.0) * 0.12;
          col += vec3(1.0, 0.96, 0.84) * glint;

          float alpha = mix(0.86, 0.94, depth);
          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }
      `
    })
  );
  spaMesh.position.set(0, 0.42, 0);
  spaMesh.renderOrder = 2;
  scene.add(spaMesh);

  // Async swap painted water caustics texture into both ocean/lagoon and hot spring shaders (zero WebGL warnings)
  const causticsImg = new Image();
  causticsImg.onload = () => {
    const loaded = new THREE.Texture(causticsImg);
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
    loaded.needsUpdate = true;
    waterMesh.material.uniforms.uCausticsTex.value = loaded;
    waterMesh.material.uniforms.uHasCaustics.value = 1.0;
    spaMesh.material.uniforms.uCausticsTex.value = loaded;
    spaMesh.material.uniforms.uHasCaustics.value = 1.0;
    causPlaceholderTex.dispose();
  };
  causticsImg.src = './assets/capy/textures/water_caustics.jpg';

  // Sculpted wet river stones & stepping stones + NW stone lantern & bamboo spout
  const stoneGrainTex = makeStoneGrainTex();
  const stoneMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.48,
    metalness: 0.03,
    clearcoat: 0.22,
    clearcoatRoughness: 0.36,
    bumpMap: stoneGrainTex,
    bumpScale: 0.025
  });
  stoneMat.customProgramCacheKey = () => 'wet_river_stone_v1';
  stoneMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStoneWorldPos;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvStoneWorldPos = ( inverse( viewMatrix ) * mvPosition ).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStoneWorldPos;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat stoneWet = 1.0 - smoothstep( 0.22, 0.44, vStoneWorldPos.y );\ndiffuseColor.rgb *= mix( 1.0, 0.52, stoneWet );'
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= mix( 1.0, 0.68, stoneWet );'
      );
  };

  const stoneRng = seeded(61803);
  const boulderCount = 48;
  const stepCount = 16;
  const stoneCount = boulderCount + stepCount;
  const stoneInst = new THREE.InstancedMesh(makeRiverStoneGeo(), stoneMat, stoneCount);
  stoneInst.castShadow = true;
  stoneInst.receiveShadow = true;
  const stoneTints = ['#d9c5b2', '#c7b8c9', '#e6d5c3', '#b9c2c8'].map(c => new THREE.Color(c));
  const lanternAng = 2.35;
  const lanternX = Math.cos(lanternAng) * (SPA_R + 0.45);
  const lanternZ = -Math.sin(lanternAng) * (SPA_R + 0.45);

  const spaStonePlacements = [];
  for (let i = 0; i < boulderCount; i++) {
    const ang = (i / boulderCount) * TAU + (stoneRng() - 0.5) * 0.08;
    const southDiff = Math.abs(Math.atan2(Math.sin(ang - Math.PI / 2), Math.cos(ang - Math.PI / 2)));
    const northDiff = Math.abs(Math.atan2(Math.sin(ang + Math.PI / 2), Math.cos(ang + Math.PI / 2)));
    const isEntry = southDiff < 0.30 || northDiff < 0.24;
    let r = (isEntry ? SPA_R + 0.52 : SPA_R + 0.18) + (stoneRng() - 0.5) * 0.55;
    let x = Math.cos(ang) * r;
    let z = Math.sin(ang) * r;
    if (Math.hypot(x - lanternX, z - lanternZ) < 1.35) {
      r += 0.72;
      x = Math.cos(ang) * r;
      z = Math.sin(ang) * r;
    }
    const sx = 0.88 + stoneRng() * 0.58;
    const sz = 0.82 + stoneRng() * 0.54;
    const sy = isEntry ? (0.18 + stoneRng() * 0.09) : (0.36 + stoneRng() * 0.26);
    const y = 0.24 + stoneRng() * 0.08;
    const rx = (stoneRng() - 0.5) * 0.14;
    const ry = ang + (stoneRng() - 0.5) * 0.9;
    const rz = (stoneRng() - 0.5) * 0.14;
    const glbSy = isEntry ? 0.52 : (0.96 + stoneRng() * 0.44);
    spaStonePlacements.push({ x, y: isEntry ? 0.18 : 0.12, z, rotX: rx, yaw: ry, rotZ: rz, sx: sx * 0.96, sy: glbSy, sz: sz * 0.92 });
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(i, dummy.matrix);
    stoneInst.setColorAt(i, stoneTints[i % stoneTints.length]);
    App.Collision?.registerStatic?.({
      kind: 'circle', x, z, r: Math.max(sx, sz) * 0.86,
      baseY: y - 0.5, topY: y + sy * 1.15,
      jumpable: true, camBlock: false, tag: 'spa_boulder'
    });
  }

  for (let j = 0; j < stepCount; j++) {
    const idx = boulderCount + j;
    const ang = (j / stepCount) * TAU + 0.18 + (stoneRng() - 0.5) * 0.16;
    const r = SPA_R - 0.35 + stoneRng() * 0.88;
    const sx = 0.62 + stoneRng() * 0.38;
    const sz = 0.56 + stoneRng() * 0.34;
    const sy = 0.16 + stoneRng() * 0.08;
    const sxp = Math.cos(ang) * r, syp = 0.26 + stoneRng() * 0.06, szp = Math.sin(ang) * r;
    const ry = stoneRng() * TAU;
    spaStonePlacements.push({ x: sxp, y: syp - 0.08, z: szp, yaw: ry, sx: sx * 1.08, sy: sy * 1.4, sz: sz * 1.08 });
    dummy.position.set(sxp, syp, szp);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(idx, dummy.matrix);
    stoneInst.setColorAt(idx, stoneTints[(idx + 1) % stoneTints.length]);
  }
  stoneInst.instanceMatrix.needsUpdate = true;
  if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  stoneInst.computeBoundingSphere();
  scene.add(stoneInst);
  mountInstancedWorldProp(scene, 'prop_spa_stone', spaStonePlacements, {
    fallbackMeshes: [stoneInst]
  });

  // ============================================================================
  // 5B. ALIVE & MAGICAL HOT SPRING LIFE: SWIMMING KOI, LOTUS LANTERNS & TWIN RYOKAN WATERFALLS!
  // ============================================================================
  const koiMeta = [
    { r: 5.2, spd: 0.34, ph: 0.0, sc: 0.85, fig8: 0.35 },
    { r: 7.4, spd: -0.28, ph: 1.4, sc: 0.96, fig8: 0.20 },
    { r: 9.8, spd: 0.24, ph: 2.7, sc: 0.92, fig8: 0.45 },
    { r: 6.2, spd: -0.32, ph: 4.1, sc: 0.78, fig8: 0.28 },
    { r: 11.2, spd: 0.21, ph: 5.2, sc: 1.02, fig8: 0.18 },
    { r: 8.5, spd: 0.29, ph: 0.8, sc: 0.84, fig8: 0.40 },
    { r: 4.0, spd: -0.36, ph: 3.3, sc: 0.74, fig8: 0.15 }
  ].map(k => ({
    ...k,
    x: Math.cos(k.ph) * k.r,
    z: Math.sin(k.ph) * k.r,
    yaw: k.ph + Math.PI * 0.5,
    dartT: 0, dartVx: 0, dartVz: 0,
    hopT: 0, hopDur: 0.52, hopH: 0.75,
    coolT: 0, tailPhase: k.ph
  }));
  const koiNodes = [];
  loadWorldAsset('prop_koi_fish').then(({ parts }) => {
    for (let i = 0; i < koiMeta.length; i++) {
      const grp = new THREE.Group();
      for (const p of parts) {
        const m = new THREE.Mesh(p.geo, p.mat.clone());
        m.castShadow = false;
        m.receiveShadow = false;
        grp.add(m);
      }
      grp.scale.setScalar(koiMeta[i].sc);
      scene.add(grp);
      koiNodes.push(grp);
    }
  }).catch(() => {});

  const lotusMeta = Array.from({ length: 10 }, (_, i) => ({
    r: 4.6 + (i % 4) * 2.4 + (i * 0.23),
    ang0: (i / 10) * TAU + 0.35,
    spd: (i % 2 === 0 ? 1 : -1) * (0.045 + (i % 3) * 0.014),
    ph: i * 1.7,
    sc: 0.72 + (i % 3) * 0.14
  }));
  const lotusNodes = [];
  const lotusMats = [];
  loadWorldAsset('prop_lotus_lantern').then(({ parts }) => {
    for (let i = 0; i < lotusMeta.length; i++) {
      const grp = new THREE.Group();
      for (const p of parts) {
        const mat = p.mat.clone();
        mat.emissiveIntensity = 1.25;
        lotusMats.push(mat);
        const m = new THREE.Mesh(p.geo, mat);
        m.castShadow = false;
        grp.add(m);
      }
      grp.scale.setScalar(lotusMeta[i].sc);
      scene.add(grp);
      lotusNodes.push(grp);
    }
    glowScanDirty = true;
  }).catch(() => {});

  // Warm Ghibli Lantern PointLights for Golden Hour Sunset & Firefly Lantern Night (0 shadow cost!)
  const spaLanternLight = new THREE.PointLight('#ffbe66', 0, 34, 1.45);
  spaLanternLight.position.set(0, 2.8, 0);
  scene.add(spaLanternLight);

  const ryokanLanternLight = new THREE.PointLight('#ffb152', 0, 56, 1.35);
  const ryoL = WORLD_LAYOUT.RYOKAN;
  ryokanLanternLight.position.set(ryoL.x, App.terrainY(ryoL.x, ryoL.z) + 5.8, ryoL.z + 9.5);
  scene.add(ryokanLanternLight);

  // Twin Cascading Animated Ryokan Waterfalls pouring down mossy cliff terraces into the Hot Spring!
  const wfFoamCv = document.createElement('canvas'); wfFoamCv.width = wfFoamCv.height = 2;
  const wfFoamCx = wfFoamCv.getContext('2d'); wfFoamCx.fillStyle = '#52d2df'; wfFoamCx.fillRect(0, 0, 2, 2);
  const wfPlaceholderTex = new THREE.CanvasTexture(wfFoamCv);
  wfPlaceholderTex.colorSpace = THREE.SRGBColorSpace;
  wfPlaceholderTex.wrapS = wfPlaceholderTex.wrapT = THREE.RepeatWrapping;
  const hubWfUniforms = { uTime: { value: 0 }, uWfTex: { value: wfPlaceholderTex } };
  const hubWfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, hubWfUniforms]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform sampler2D uWfTex;
      varying vec2 vUv;
      void main() {
        vec2 uvA = vec2(vUv.x * 1.15 + sin(vUv.y * 7.0 + uTime * 2.6) * 0.025, vUv.y * 1.25 + uTime * 0.62);
        vec2 uvB = vec2(vUv.x * 1.72 + 0.37 - sin(vUv.y * 10.0 + uTime * 3.4) * 0.02, vUv.y * 1.95 + uTime * 0.94);
        vec3 texA = texture2D(uWfTex, uvA).rgb;
        vec3 texB = texture2D(uWfTex, uvB).rgb;
        vec3 painted = mix(texA, texB, 0.36);
        float foamLum = smoothstep(0.62, 0.92, dot(painted, vec3(0.30, 0.50, 0.20)));
        float crest = smoothstep(0.84, 1.0, vUv.y) * 0.52;
        float splash = smoothstep(0.24, 0.0, vUv.y) * 0.65;
        vec3 col = mix(painted, vec3(0.96, 0.995, 1.0), clamp(crest + splash, 0.0, 0.85));
        float waveEdge = sin(vUv.y * 16.0 + uTime * 4.5) * 0.035;
        float edgeX = smoothstep(0.02 + waveEdge, 0.20, vUv.x) * smoothstep(0.98 - waveEdge, 0.80, vUv.x);
        float edgeY = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(col, (0.76 + 0.22 * foamLum) * edgeX * edgeY);
        #include <fog_fragment>
      }
    `
  });
  const wfFoamImg = new Image();
  wfFoamImg.onload = () => {
    const loaded = new THREE.Texture(wfFoamImg);
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
    loaded.needsUpdate = true;
    hubWfMat.uniforms.uWfTex.value = loaded;
    wfPlaceholderTex.dispose();
  };
  wfFoamImg.src = './assets/capy/textures/waterfall_foam.jpg';
  const hubSplashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: hubWfUniforms.uTime }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ripple = sin(r * 16.0 - uTime * 5.2 + sin(ang * 5.0) * 0.6) * 0.5 + 0.5;
        float core = smoothstep(0.75, 0.05, r);
        float ring = smoothstep(0.98, 0.45, r) * smoothstep(0.35, 0.85, ripple);
        float alpha = clamp(core * 0.58 + ring * 0.42, 0.0, 0.85) * smoothstep(1.0, 0.72, r);
        vec3 col = mix(vec3(0.68, 0.94, 0.98), vec3(0.98, 0.995, 1.0), clamp(core + ring * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
  for (const wf of WORLD_LAYOUT.HUB_WATERFALLS) {
    // Drape an animated stepped hillside cascade right over the actual sculpted cliff terrain
    // from the Ryokan upper terrace (z = -37) down into a foaming plunge pool by the courtyard (z = -21)!
    const runLen = 15.5;
    const segsX = 8, segsZ = 20;
    const g = new THREE.PlaneGeometry(wf.w, runLen, segsX, segsZ);
    const pos = g.attributes.position;
    const sY = Math.sin(wf.yaw), cY = Math.cos(wf.yaw);
    const topX = wf.x - sY * 7.5;
    const topZ = wf.z - cY * 7.5;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const t = (runLen * 0.5 - ly) / runLen; // 0 at top terrace -> 1 at lower plunge pool
      const wx = topX + cY * lx + sY * (t * runLen);
      const wz = topZ - sY * lx + cY * (t * runLen);
      const baseH = App.terrainY(wx, wz);
      const archLift = 0.68 + Math.sin(t * Math.PI) * 0.64;
      pos.setXYZ(i, wx, baseH + archLift, wz);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, hubWfMat);
    m.renderOrder = 3;
    scene.add(m);
    const botX = topX + sY * runLen;
    const botZ = topZ + cY * runLen;
    const botY = App.terrainY(botX, botZ);
    const splash = new THREE.Mesh(
      new THREE.PlaneGeometry(wf.w * 1.75, wf.w * 1.55).rotateX(-Math.PI / 2),
      hubSplashMat
    );
    splash.position.set(botX, botY + 0.18, botZ);
    splash.renderOrder = 3;
    scene.add(splash);
  }

  // NW rim stone lantern + bamboo pour spout accent (2 small meshes)
  const spaAccentGroup = new THREE.Group();
  spaAccentGroup.position.set(lanternX, 0.24, lanternZ);
  spaAccentGroup.rotation.y = Math.atan2(-lanternX, -lanternZ);

  const lanternStoneGeo = mergeStaticParts([
    { geo: new THREE.CylinderGeometry(0.46, 0.58, 0.34, 8), pos: [0, 0.17, 0], color: '#cbbcae' },
    { geo: new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), pos: [0, 0.62, 0], color: '#d8cabd' },
    { geo: new THREE.CylinderGeometry(0.35, 0.28, 0.10, 6), pos: [0, 0.94, 0], color: '#cbbcae' },
    { geo: new THREE.ConeGeometry(0.58, 0.34, 6), pos: [0, 1.42, 0], color: '#b5c0b6' },
    { geo: new THREE.SphereGeometry(0.11, 8, 6), pos: [0, 1.62, 0], color: '#d8cabd' },
    { geo: new THREE.CylinderGeometry(0.08, 0.10, 0.72, 8), pos: [0.64, 0.36, 0.14], color: '#6b985e' },
    { geo: new THREE.CylinderGeometry(0.065, 0.08, 0.92, 8), pos: [0.64, 0.64, 0.36], rot: [1.12, 0, 0], color: '#82b372' },
    { geo: new THREE.CylinderGeometry(0.028, 0.045, 0.42, 6), pos: [0.64, 0.32, 0.74], rot: [0.16, 0, 0], color: '#bfefff' }
  ]);
  const lanternStoneMesh = new THREE.Mesh(
    lanternStoneGeo,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.03,
      clearcoat: 0.18,
      clearcoatRoughness: 0.36,
      bumpMap: stoneGrainTex,
      bumpScale: 0.022
    })
  );
  lanternStoneMesh.castShadow = true;
  lanternStoneMesh.receiveShadow = true;
  spaAccentGroup.add(lanternStoneMesh);

  const lanternGlowGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.30, 6);
  lanternGlowGeo.translate(0, 1.13, 0);
  const lanternGlowMesh = new THREE.Mesh(
    lanternGlowGeo,
    new THREE.MeshStandardMaterial({
      color: '#ffe6b3',
      emissive: '#ffaa4c',
      emissiveIntensity: 0.45,
      roughness: 0.38
    })
  );
  spaAccentGroup.add(lanternGlowMesh);
  scene.add(spaAccentGroup);
  mountHeroLandmark(spaAccentGroup, 'prop_stone_lantern', [0, 0, 0], {
    scale: 0.92, emissive: '#ffaa44', emissiveIntensity: 0.16,
    fallbackMeshes: [lanternStoneMesh, lanternGlowMesh]
  });
  App.Collision?.registerStatic?.({
    kind: 'circle', x: lanternX, z: lanternZ, r: 0.68,
    baseY: 0.0, topY: 2.0,
    jumpable: false, camBlock: true, tag: 'spa_lantern'
  });

  // ============================================================================
  // 6. RISING HOT SPRING STEAM & FLOATING SPARKLE MOTES (QUALITY SCALED)
  // ============================================================================
  const ptRng = seeded(99103);
  const steamBaseCount = 48;
  const steamMaxCount = Math.round(steamBaseCount * 1.4);
  const steamGeo = new THREE.BufferGeometry();
  const steamPos = new Float32Array(steamMaxCount * 3);
  const steamSeed = new Float32Array(steamMaxCount * 3); // [phase, speed, size]
  for (let i = 0; i < steamMaxCount; i++) {
    const isWfMist = i >= Math.floor(steamMaxCount * 0.72);
    if (isWfMist) {
      const wf = WORLD_LAYOUT.HUB_WATERFALLS[i % WORLD_LAYOUT.HUB_WATERFALLS.length];
      steamPos[i * 3] = wf.x + Math.sin(wf.yaw) * 3.0 + (ptRng() - 0.5) * wf.w;
      steamPos[i * 3 + 1] = wf.botY + 0.4;
      steamPos[i * 3 + 2] = wf.z + Math.cos(wf.yaw) * 3.0 + (ptRng() - 0.5) * 2.5;
      steamSeed[i * 3] = ptRng() * 10.0;
      steamSeed[i * 3 + 1] = 0.28 + ptRng() * 0.22;
      steamSeed[i * 3 + 2] = 2.6 + ptRng() * 2.4;
    } else {
      const a = ptRng() * TAU;
      const rad = Math.sqrt(ptRng()) * (SPA_R - 1.4);
      steamPos[i * 3] = Math.cos(a) * rad;
      steamPos[i * 3 + 1] = 0.48;
      steamPos[i * 3 + 2] = Math.sin(a) * rad;
      steamSeed[i * 3] = ptRng() * 10.0;
      steamSeed[i * 3 + 1] = 0.22 + ptRng() * 0.22;
      steamSeed[i * 3 + 2] = 1.9 + ptRng() * 2.1;
    }
  }
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  steamGeo.setAttribute('aSeed', new THREE.BufferAttribute(steamSeed, 3));

  const steamTex = makeSoftPuffTex();
  const steamUniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { uTime: { value: 0 }, uMap: { value: steamTex } }
  ]);
  const steamPoints = new THREE.Points(
    steamGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: steamUniforms,
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float uTime;
        attribute vec3 aSeed;
        varying float vLifeAlpha;
        void main() {
          float life = fract(aSeed.x + uTime * aSeed.y);
          vec3 p = position;
          p.y += life * 4.2;
          p.x += sin(uTime * 0.9 + aSeed.x * 6.0 + life * 3.0) * 0.65 * life;
          p.z += cos(uTime * 0.8 - aSeed.x * 5.0 + life * 2.5) * 0.65 * life;
          vLifeAlpha = sin(life * 3.14159265) * 0.16;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSeed.z * (220.0 / max(-mvPosition.z, 1.0)) * (0.75 + life * 0.85);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform sampler2D uMap;
        varying float vLifeAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vLifeAlpha;
          if (a < 0.005) discard;
          gl_FragColor = vec4(vec3(0.95, 0.92, 0.96), a);
          #include <fog_fragment>
        }
      `
    })
  );
  steamPoints.frustumCulled = false;
  steamPoints.renderOrder = 4;
  scene.add(steamPoints);

  const sparkleBaseCount = 120;
  const sparkleMaxCount = Math.round(sparkleBaseCount * 1.4);
  const sparkleGeo = new THREE.BufferGeometry();
  const spPos = new Float32Array(sparkleMaxCount * 3);
  const spCol = new Float32Array(sparkleMaxCount * 3);
  const spSeed = new Float32Array(sparkleMaxCount * 3);
  const spInSpa = new Float32Array(sparkleMaxCount);
  const spPalette = ['#ffe6a7', '#ffb3d9', '#9bf6ff', '#e0b3ff'].map(c => new THREE.Color(c));
  for (let i = 0; i < sparkleMaxCount; i++) {
    const inSpa = (i % 4) === 0;
    spInSpa[i] = inSpa ? 1 : 0;
    if (inSpa) {
      const sx = (ptRng() * 2 - 1) * 16;
      const sz = (ptRng() * 2 - 1) * 16;
      spPos[i * 3] = sx;
      spPos[i * 3 + 1] = Math.max(App.terrainY(sx, sz), WATER_Y) + 0.8 + ptRng() * 3.8;
      spPos[i * 3 + 2] = sz;
    } else {
      spPos[i * 3] = (ptRng() * 2 - 1) * 55;
      spPos[i * 3 + 1] = 0.8 + ptRng() * 3.8;
      spPos[i * 3 + 2] = (ptRng() * 2 - 1) * 55;
    }
    const c = spPalette[i % spPalette.length];
    spCol[i * 3] = c.r;
    spCol[i * 3 + 1] = c.g;
    spCol[i * 3 + 2] = c.b;
    spSeed[i * 3] = ptRng() * 10.0;
    spSeed[i * 3 + 1] = 1.5 + ptRng() * 2.5;
    spSeed[i * 3 + 2] = 0.8 + ptRng() * 0.9;
  }
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  sparkleGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  sparkleGeo.setAttribute('aSeed', new THREE.BufferAttribute(spSeed, 3));
  sparkleGeo.setAttribute('aInSpa', new THREE.BufferAttribute(spInSpa, 1));

  const sparkleTex = makeSparkleTex();
  const sparkleUniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uHeightMap: { value: heightTex },
    uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_D) },
    uMap: { value: sparkleTex },
    uBoost: { value: 1.0 },
    uNight: { value: 0.0 }
  };
  const sparkleMotes = new THREE.Points(
    sparkleGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexColors: true,
      uniforms: sparkleUniforms,
      vertexShader: `
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform sampler2D uHeightMap;
        uniform vec2 uWorldSize;
        uniform float uBoost;
        uniform float uNight;
        attribute vec3 aSeed;
        attribute float aInSpa;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vDistFade;
        void main() {
          vColor = mix(color, vec3(1.0, 0.90, 0.45), uNight * 0.68);
          vec3 p = position;
          if (aInSpa < 0.5) {
            float span = 110.0;
            vec2 wxz = mod(position.xz - uCamPos.xz + span * 0.5, span) - span * 0.5 + uCamPos.xz;
            vec2 hUv = clamp(wxz / uWorldSize + 0.5, 0.0, 1.0);
            float groundY = texture2D(uHeightMap, hUv).r;
            p = vec3(wxz.x, max(groundY, ${WATER_Y.toFixed(2)}) + position.y, wxz.y);
          }
          p.y += sin(uTime * 0.9 + aSeed.x * 4.0) * 0.45;
          p.x += cos(uTime * 0.55 + aSeed.x * 7.0) * 0.5;
          p.z += sin(uTime * 0.6 + aSeed.x * 5.0) * 0.5;
          float tw = 0.45 + 0.55 * sin(uTime * aSeed.y + aSeed.x * 12.0);
          vTwinkle = tw * tw;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vDistFade = 1.0 - smoothstep(42.0, 56.0, length(p.xz - (aInSpa > 0.5 ? vec2(0.0) : uCamPos.xz)));
          if (aInSpa > 0.5) vDistFade = 1.0 - smoothstep(45.0, 125.0, -mvPosition.z);
          gl_PointSize = aSeed.z * (48.0 / max(-mvPosition.z, 1.0)) * (0.65 + 0.5 * vTwinkle) * mix(1.0, 1.48, uNight);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uBoost;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vDistFade;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * (0.25 + 0.75 * vTwinkle) * vDistFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * (0.85 + 0.55 * vTwinkle) * a * uBoost, 1.0);
        }
      `
    })
  );
  sparkleMotes.frustumCulled = false;
  sparkleMotes.renderOrder = 4;
  scene.add(sparkleMotes);

  // Dedicated Warm Golden Firefly Swirl emerging during Golden Hour Sunset & Firefly Lantern Night!
  const nightFfCount = 110;
  const nightFfGeo = new THREE.BufferGeometry();
  const nffPos = new Float32Array(nightFfCount * 3);
  const nffSeed = new Float32Array(nightFfCount * 3);
  const nffCol = new Float32Array(nightFfCount * 3);
  const nffPal = ['#ffe27a', '#d8ff72', '#ffc966', '#fff2a8'].map(c => new THREE.Color(c));
  for (let i = 0; i < nightFfCount; i++) {
    const nearHub = i < 36;
    if (nearHub) {
      const a = ptRng() * TAU, rad = 4 + ptRng() * 44;
      nffPos[i * 3] = Math.cos(a) * rad;
      nffPos[i * 3 + 1] = 0.8 + ptRng() * 5.2;
      nffPos[i * 3 + 2] = Math.sin(a) * rad - 8;
    } else {
      nffPos[i * 3] = (ptRng() * 2 - 1) * 44;
      nffPos[i * 3 + 1] = 0.7 + ptRng() * 4.4;
      nffPos[i * 3 + 2] = (ptRng() * 2 - 1) * 44;
    }
    nffSeed[i * 3] = ptRng() * 12.0;
    nffSeed[i * 3 + 1] = 1.8 + ptRng() * 2.6;
    nffSeed[i * 3 + 2] = (nearHub ? -1 : 1) * (1.1 + ptRng() * 1.1);
    const c = nffPal[i % nffPal.length];
    nffCol[i * 3] = c.r; nffCol[i * 3 + 1] = c.g; nffCol[i * 3 + 2] = c.b;
  }
  nightFfGeo.setAttribute('position', new THREE.BufferAttribute(nffPos, 3));
  nightFfGeo.setAttribute('aSeed', new THREE.BufferAttribute(nffSeed, 3));
  nightFfGeo.setAttribute('color', new THREE.BufferAttribute(nffCol, 3));
  const nightFfUniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uHeightMap: { value: heightTex },
    uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_D) },
    uMap: { value: sparkleTex },
    uVis: { value: 0 }
  };
  const nightFireflies = new THREE.Points(
    nightFfGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexColors: true,
      uniforms: nightFfUniforms,
      vertexShader: `
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform sampler2D uHeightMap;
        uniform vec2 uWorldSize;
        uniform float uVis;
        attribute vec3 aSeed;
        varying vec3 vColor;
        varying float vGlow;
        void main() {
          vColor = color;
          vec3 p = position;
          float sz = abs(aSeed.z);
          if (aSeed.z > 0.0) {
            float span = 88.0;
            vec2 wxz = mod(position.xz - uCamPos.xz + span * 0.5, span) - span * 0.5 + uCamPos.xz;
            vec2 hUv = clamp(wxz / uWorldSize + 0.5, 0.0, 1.0);
            float gy = texture2D(uHeightMap, hUv).r;
            p = vec3(wxz.x, max(gy, ${WATER_Y.toFixed(2)}) + position.y, wxz.y);
          } else {
            vec2 hUv = clamp(p.xz / uWorldSize + 0.5, 0.0, 1.0);
            p.y += max(texture2D(uHeightMap, hUv).r, ${WATER_Y.toFixed(2)});
          }
          p.x += sin(uTime * 0.72 + aSeed.x * 5.0) * 1.45;
          p.y += sin(uTime * 1.18 + aSeed.x * 6.5) * 0.65;
          p.z += cos(uTime * 0.65 + aSeed.x * 4.2) * 1.45;
          float pulse = 0.5 + 0.5 * sin(uTime * aSeed.y + aSeed.x * 8.0);
          pulse *= pulse;
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          float distFade = 1.0 - smoothstep(38.0, 62.0, length(p.xz - uCamPos.xz));
          vGlow = (0.35 + 0.65 * pulse) * distFade * uVis;
          gl_PointSize = sz * (76.0 / max(-mvPosition.z, 1.0)) * (0.72 + 0.55 * pulse) * step(0.01, uVis);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vGlow;
        void main() {
          if (vGlow < 0.01) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vGlow;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * 1.65 * a, 1.0);
        }
      `
    })
  );
  nightFireflies.frustumCulled = false;
  nightFireflies.renderOrder = 4;
  nightFireflies.visible = false;
  scene.add(nightFireflies);

  // ============================================================================
  // 6B. LIVING BIOME WEATHER PARTICLES (FALLING SNOW, SAKURA PETALS, FOREST MOTES, CAVE STARDUST, SPORES!)
  // ============================================================================
  const weatherCount = 920;
  const weatherGeo = new THREE.BufferGeometry();
  const wPos = new Float32Array(weatherCount * 3);
  const wSeed = new Float32Array(weatherCount * 4);
  for (let i = 0; i < weatherCount; i++) {
    wPos[i * 3] = (ptRng() * 2 - 1) * 24;
    wPos[i * 3 + 1] = ptRng() * 18;
    wPos[i * 3 + 2] = (ptRng() * 2 - 1) * 24;
    wSeed[i * 4] = ptRng() * 16.0;          // phase
    wSeed[i * 4 + 1] = 0.72 + ptRng() * 1.0; // speed mul
    wSeed[i * 4 + 2] = 0.75 + ptRng() * 1.1; // size mul
    wSeed[i * 4 + 3] = ptRng();              // color variant
  }
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  weatherGeo.setAttribute('aSeed', new THREE.BufferAttribute(wSeed, 4));
  const weatherUniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uSnow: { value: 0 },
    uPetal: { value: 0 },
    uForest: { value: 0 },
    uCave: { value: 0 },
    uSpore: { value: 0 }
  };
  const biomeWeather = new THREE.Points(
    weatherGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: weatherUniforms,
      vertexShader: `
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform float uSnow;
        uniform float uPetal;
        uniform float uForest;
        uniform float uCave;
        uniform float uSpore;
        attribute vec4 aSeed;
        varying vec3 vCol;
        varying float vAlpha;
        varying float vSnowMix;
        varying float vSpin;
        void main() {
          float wActive = max(max(uSnow, uPetal), max(uForest, max(uCave, uSpore)));
          vSnowMix = uSnow;
          vSpin = uTime * (1.8 + aSeed.y) + aSeed.x;
          float spanXZ = 48.0;
          float spanY = 18.0;
          // Snow falls briskly, petals drift diagonally, forest/cave/spores float dreamily!
          float fallSpd = uSnow * 3.4 + uPetal * 1.65 - uSpore * 0.65 + uForest * 0.35 + uCave * 0.25;
          float windX = uSnow * 1.8 + uPetal * 2.4 + uForest * 0.55;
          float windZ = uSnow * 1.0 + uPetal * 1.3 + uSpore * 0.4;
          vec3 p = position;
          p.x += uTime * windX * aSeed.y + sin(uTime * (1.3 + aSeed.y * 0.5) + aSeed.x) * (1.4 + uPetal * 1.2);
          p.z += uTime * windZ * aSeed.y + cos(uTime * (1.1 + aSeed.y * 0.4) + aSeed.x * 1.3) * (1.4 + uPetal * 1.1);
          p.y -= uTime * fallSpd * aSeed.y;
          p.x = mod(p.x - uCamPos.x + spanXZ * 0.5, spanXZ) - spanXZ * 0.5 + uCamPos.x;
          p.z = mod(p.z - uCamPos.z + spanXZ * 0.5, spanXZ) - spanXZ * 0.5 + uCamPos.z;
          p.y = mod(p.y - (uCamPos.y - 5.0), spanY) + (uCamPos.y - 5.0);

          vec3 colSnow = mix(vec3(0.95, 0.985, 1.0), vec3(1.0, 1.0, 1.0), aSeed.w);
          vec3 colPetal = mix(vec3(1.0, 0.72, 0.85), vec3(1.0, 0.93, 0.96), aSeed.w);
          vec3 colForest = mix(vec3(0.84, 1.0, 0.62), vec3(1.0, 0.96, 0.65), aSeed.w);
          vec3 colCave = mix(vec3(0.76, 0.58, 1.0), vec3(0.45, 0.96, 0.95), aSeed.w);
          vec3 colSpore = mix(vec3(0.50, 1.0, 0.86), vec3(1.0, 0.72, 0.92), aSeed.w);
          vec3 blended = colSnow * uSnow + colPetal * uPetal + colForest * uForest + colCave * uCave + colSpore * uSpore;
          vCol = blended / max(uSnow + uPetal + uForest + uCave + uSpore, 0.001);

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          float dist = length(p.xz - uCamPos.xz);
          float fade = (1.0 - smoothstep(16.0, 23.5, dist)) * smoothstep(0.6, 2.0, -mvPosition.z);
          float twinkle = 0.68 + 0.32 * sin(uTime * 3.2 + aSeed.x * 2.0);
          vAlpha = wActive * fade * mix(twinkle, 0.98, uSnow);
          float basePx = mix(84.0, 152.0, uSnow + uPetal * 0.65);
          gl_PointSize = clamp(aSeed.z * (basePx / max(-mvPosition.z, 1.0)) * step(0.01, wActive), 0.0, 24.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vAlpha;
        varying float vSnowMix;
        varying float vSpin;
        void main() {
          if (vAlpha < 0.015) discard;
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float cs = cos(vSpin), sn = sin(vSpin);
          vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
          // Soft snowflake disc + subtle 6-spoke frost glimmer when snowing; oval petal/glow orb otherwise
          float r = length(p);
          float softOrb = smoothstep(1.0, 0.15, r);
          float petalShape = smoothstep(0.95, 0.25, length(vec2(rp.x * 1.0, rp.y * 1.55)));
          float flake = softOrb * (0.78 + 0.22 * cos(atan(rp.y, rp.x) * 6.0));
          float shape = mix(petalShape, flake, vSnowMix);
          float a = shape * vAlpha;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vCol, a * 0.92);
        }
      `
    })
  );
  biomeWeather.frustumCulled = false;
  biomeWeather.renderOrder = 5;
  biomeWeather.visible = false;
  scene.add(biomeWeather);

  // ============================================================================
  // 7. UPDATE & QUALITY SCALING
  // ============================================================================
  const cZenith = new THREE.Color();
  const cHorizon = new THREE.Color();
  const cGlow = new THREE.Color();
  const cFog = new THREE.Color();
  const cCloudLit = new THREE.Color();
  const cCloudShade = new THREE.Color();
  const cBeam = new THREE.Color();
  const cHemiSky = new THREE.Color();
  const cHemiGround = new THREE.Color();

  let prevX = NaN;
  let prevZ = NaN;
  let prevAtmT = NaN;
  let lastGlowScanT = -10;
  let lastAppliedGlowMul = -1;
  const glowMaterialCache = [];
  const glowMaterialSeen = new WeakSet();
  const GLOW_NAME_RE = /ryokan|alpine_lodge|mushroom_cottage|sakura_shrine|beach_cabana|stone_lantern|lotus_lantern|lighthouse|windmill|waystone|pavilion|tea_stall/i;

  function scanWarmGlowMaterials() {
    scene.traverse((obj) => {
      if (!obj.isMesh && !obj.isInstancedMesh) return;
      const mat = obj.material;
      if (!mat || Array.isArray(mat) || glowMaterialSeen.has(mat)) return;
      if (mat.emissiveIntensity === undefined) return;
      let isWarmLantern = Boolean(mat.emissiveMap);
      if (!isWarmLantern && mat.emissive && mat.emissive.getHex() > 0) {
        let p = obj;
        for (let d = 0; d < 3 && p; d++, p = p.parent) {
          if (p.name && GLOW_NAME_RE.test(p.name)) { isWarmLantern = true; break; }
        }
      }
      if (!isWarmLantern) return;
      glowMaterialSeen.add(mat);
      if (mat.userData._baseEmissiveIntensity === undefined) {
        mat.userData._baseEmissiveIntensity = Number.isFinite(mat.emissiveIntensity) ? mat.emissiveIntensity : 1.0;
      }
      glowMaterialCache.push(mat);
    });
  }

  function applyWarmGlowBoost(glowMul, t) {
    const flicker = glowMul > 1.15 ? (1.0 + Math.sin(t * 4.2) * 0.045) : 1.0;
    const effMul = glowMul * flicker;
    for (let i = 0; i < glowMaterialCache.length; i++) {
      const mat = glowMaterialCache[i];
      const base = mat.userData._baseEmissiveIntensity ?? 1.0;
      mat.emissiveIntensity = Math.max(0.08, base) * effMul;
    }
    const lotusInt = todState.cur.lotusGlow * (1.0 + Math.sin(t * 5.0) * 0.06);
    for (let i = 0; i < lotusMats.length; i++) {
      lotusMats[i].emissiveIntensity = lotusInt;
    }
    lastAppliedGlowMul = glowMul;
  }

  function wrapToroidal(v, center, span) {
    return (((v - center + span * 0.5) % span) + span) % span - span * 0.5 + center;
  }

  function renderPlanarReflection(appRef) {
    const tierOk = currentTier === 'high' || currentTier === 'ultra';
    const shadowsReady = !engine.sunLight?.castShadow || !!engine.sunLight.shadow.map;
    if (!tierOk || camera.position.y <= WATER_Y + 0.15 || !shadowsReady) {
      waterUniforms.uHasReflect.value = 0;
      return;
    }

    camera.updateMatrixWorld();
    _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMat);

    const isMenuOrGlam = appRef.state === 'name' || appRef.state === 'diff' || appRef.state === 'glam';
    const nearSpa = Math.hypot(camera.position.x, camera.position.z) < 60 && _frustum.intersectsBox(spaBox);
    if (isMenuOrGlam && !nearSpa) {
      waterUniforms.uHasReflect.value = 0;
      return;
    }

    let anyWaterVisible = nearSpa;
    if (!anyWaterVisible) {
      for (let i = 0; i < waterBasinBoxes.length; i++) {
        if (_frustum.intersectsBox(waterBasinBoxes[i])) {
          anyWaterVisible = true;
          break;
        }
      }
    }
    if (!anyWaterVisible) {
      waterUniforms.uHasReflect.value = 0;
      return;
    }

    reflectCam.fov = camera.fov;
    reflectCam.aspect = camera.aspect;
    reflectCam.near = camera.near;
    reflectCam.far = 1450;
    reflectCam.position.set(camera.position.x, 2 * WATER_Y - camera.position.y, camera.position.z);
    _camDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _lookTgt.copy(camera.position).add(_camDir);
    _lookTgt.y = 2 * WATER_Y - _lookTgt.y;
    reflectCam.up.copy(_worldUp);
    reflectCam.lookAt(_lookTgt);
    reflectCam.updateMatrixWorld();
    reflectCam.updateProjectionMatrix();

    // Oblique near-plane clipping along y = WATER_Y so underwater terrain never occludes sky/trees
    _clipPlane.set(_worldUp, -WATER_Y);
    _clipNormalMat.getNormalMatrix(reflectCam.matrixWorldInverse);
    _clipPlane.applyMatrix4(reflectCam.matrixWorldInverse, _clipNormalMat);
    _clipVec.set(_clipPlane.normal.x, _clipPlane.normal.y, _clipPlane.normal.z, _clipPlane.constant);
    const proj = reflectCam.projectionMatrix;
    _clipQ.set(
      (Math.sign(_clipVec.x) + proj.elements[8]) / proj.elements[0],
      (Math.sign(_clipVec.y) + proj.elements[9]) / proj.elements[5],
      -1.0,
      (1.0 + proj.elements[10]) / proj.elements[14]
    );
    const denom = _clipVec.dot(_clipQ);
    if (Math.abs(denom) > 1e-5) {
      _clipVec.multiplyScalar(2.0 / denom);
      proj.elements[2] = _clipVec.x;
      proj.elements[6] = _clipVec.y;
      proj.elements[10] = _clipVec.z + 1.0;
      proj.elements[14] = _clipVec.w;
    }

    reflectMatrix.multiplyMatrices(reflectCam.projectionMatrix, reflectCam.matrixWorldInverse);

    const grassMesh = appRef.World?.grassMesh;
    const singRing = appRef.World?.singRingMesh;
    const particles = appRef.World?.particles || [];
    const skipMeshes = appRef.World?.reflectionSkipMeshes || [];
    const zoneSkips = appRef.WorldZones?.reflectionSkipMeshes || [];

    const vis = {
      water: waterMesh.visible,
      spa: spaMesh.visible,
      beam: sunbeamInst.visible,
      steam: steamPoints.visible,
      sparkles: sparkleMotes.visible,
      fireflies: nightFireflies.visible,
      grass: grassMesh ? grassMesh.visible : false,
      sing: singRing ? singRing.visible : false,
      parts: particles.map(pt => pt.m.visible),
      skips: skipMeshes.map(m => (m ? m.visible : false)),
      zoneSkips: zoneSkips.map(m => (m ? m.visible : false))
    };

    waterMesh.visible = false;
    spaMesh.visible = false;
    sunbeamInst.visible = false;
    steamPoints.visible = false;
    sparkleMotes.visible = false;
    nightFireflies.visible = false;
    if (grassMesh) grassMesh.visible = false;
    if (singRing) singRing.visible = false;
    for (let i = 0; i < particles.length; i++) particles[i].m.visible = false;
    for (let i = 0; i < skipMeshes.length; i++) if (skipMeshes[i]) skipMeshes[i].visible = false;
    for (let i = 0; i < zoneSkips.length; i++) if (zoneSkips[i]) zoneSkips[i].visible = false;

    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.xr.enabled = false;
      renderer.setRenderTarget(reflectRT);
      renderer.clear();
      renderer.render(scene, reflectCam);
      waterUniforms.uHasReflect.value = 1;
    } finally {
      waterMesh.visible = vis.water;
      spaMesh.visible = vis.spa;
      sunbeamInst.visible = vis.beam;
      steamPoints.visible = vis.steam;
      sparkleMotes.visible = vis.sparkles;
      nightFireflies.visible = vis.fireflies;
      if (grassMesh) grassMesh.visible = vis.grass;
      if (singRing) singRing.visible = vis.sing;
      for (let i = 0; i < particles.length; i++) particles[i].m.visible = vis.parts[i];
      for (let i = 0; i < skipMeshes.length; i++) if (skipMeshes[i]) skipMeshes[i].visible = vis.skips[i];
      for (let i = 0; i < zoneSkips.length; i++) if (zoneSkips[i]) zoneSkips[i].visible = vis.zoneSkips[i];
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.xr.enabled = prevXr;
      renderer.setRenderTarget(prevTarget);
    }
  }

  function updateAtmosphere(t, appRef = App) {
    const dt = Number.isNaN(prevAtmT) ? 0.016 : clamp(t - prevAtmT, 0.001, 0.05);
    prevAtmT = t;

    skyUniforms.uTime.value = t;
    sunbeamUniforms.uTime.value = t;
    waterUniforms.uTime.value = t;
    spaUniforms.uTime.value = t;
    steamUniforms.uTime.value = t;
    sparkleUniforms.uTime.value = t;
    nightFfUniforms.uTime.value = t;
    weatherUniforms.uTime.value = t;
    hubWfUniforms.uTime.value = t;

    // Smooth Time-of-Day Transition (or optional slow natural sky drift)
    if (todState.autoDrift) {
      todState.driftT = (todState.driftT + dt / 240.0) % 3.0;
      const segIdx = Math.floor(todState.driftT);
      const frac = todState.driftT - segIdx;
      const smoothF = frac * frac * (3 - 2 * frac);
      const pA = TIME_PRESETS[TIME_ORDER[segIdx % 3]];
      const pB = TIME_PRESETS[TIME_ORDER[(segIdx + 1) % 3]];
      const c = todState.cur;
      c.sunsetMix = pA.sunsetMix + (pB.sunsetMix - pA.sunsetMix) * smoothF;
      c.nightMix = pA.nightMix + (pB.nightMix - pA.nightMix) * smoothF;
      c.starOpacity = pA.starOpacity + (pB.starOpacity - pA.starOpacity) * smoothF;
      c.lanternGlow = pA.lanternGlow + (pB.lanternGlow - pA.lanternGlow) * smoothF;
      c.lotusGlow = pA.lotusGlow + (pB.lotusGlow - pA.lotusGlow) * smoothF;
      c.sunInt = pA.sunInt + (pB.sunInt - pA.sunInt) * smoothF;
      c.hemiInt = pA.hemiInt + (pB.hemiInt - pA.hemiInt) * smoothF;
      c.envMul = pA.envMul + (pB.envMul - pA.envMul) * smoothF;
      c.fogDensityMul = pA.fogDensityMul + (pB.fogDensityMul - pA.fogDensityMul) * smoothF;
      c.beamMul = pA.beamMul + (pB.beamMul - pA.beamMul) * smoothF;
      c.spaLight = pA.spaLight + (pB.spaLight - pA.spaLight) * smoothF;
      c.ryokanLight = pA.ryokanLight + (pB.ryokanLight - pA.ryokanLight) * smoothF;
      c.fireflyVis = pA.fireflyVis + (pB.fireflyVis - pA.fireflyVis) * smoothF;
      c.sparkleBoost = pA.sparkleBoost + (pB.sparkleBoost - pA.sparkleBoost) * smoothF;
      c.sunDir.lerpVectors(pA.sunDir, pB.sunDir, smoothF).normalize();
      c.sunCol.lerpColors(pA.sunCol, pB.sunCol, smoothF);
      todState.mode = TIME_ORDER[Math.round(todState.driftT) % 3];
      App.timeOfDay = todState.mode;
    } else if (todState.transT < 1) {
      todState.transT = Math.min(1, todState.transT + dt / Math.max(0.001, todState.transDur));
      const u = todState.transT;
      const ease = 1 - Math.pow(1 - u, 3);
      const f = todState.from, tgt = TIME_PRESETS[todState.mode], c = todState.cur;
      c.sunsetMix = f.sunsetMix + (tgt.sunsetMix - f.sunsetMix) * ease;
      c.nightMix = f.nightMix + (tgt.nightMix - f.nightMix) * ease;
      c.starOpacity = f.starOpacity + (tgt.starOpacity - f.starOpacity) * ease;
      c.lanternGlow = f.lanternGlow + (tgt.lanternGlow - f.lanternGlow) * ease;
      c.lotusGlow = f.lotusGlow + (tgt.lotusGlow - f.lotusGlow) * ease;
      c.sunInt = f.sunInt + (tgt.sunInt - f.sunInt) * ease;
      c.hemiInt = f.hemiInt + (tgt.hemiInt - f.hemiInt) * ease;
      c.envMul = f.envMul + (tgt.envMul - f.envMul) * ease;
      c.fogDensityMul = f.fogDensityMul + (tgt.fogDensityMul - f.fogDensityMul) * ease;
      c.beamMul = f.beamMul + (tgt.beamMul - f.beamMul) * ease;
      c.spaLight = f.spaLight + (tgt.spaLight - f.spaLight) * ease;
      c.ryokanLight = f.ryokanLight + (tgt.ryokanLight - f.ryokanLight) * ease;
      c.fireflyVis = f.fireflyVis + (tgt.fireflyVis - f.fireflyVis) * ease;
      c.sparkleBoost = f.sparkleBoost + (tgt.sparkleBoost - f.sparkleBoost) * ease;
      c.sunDir.lerpVectors(f.sunDir, tgt.sunDir, ease).normalize();
      c.sunCol.lerpColors(f.sunCol, tgt.sunCol, ease);
    }

    const curTod = todState.cur;
    _sunDir.copy(curTod.sunDir);
    if (engine.sunDirVec) engine.sunDirVec.copy(curTod.sunDir);
    skyUniforms.uNight.value = curTod.nightMix;
    skyUniforms.uSunset.value = curTod.sunsetMix;
    skyUniforms.uStarOpacity.value = curTod.starOpacity;
    sunbeamUniforms.uBeamMul.value = curTod.beamMul;
    sparkleUniforms.uBoost.value = curTod.sparkleBoost;
    sparkleUniforms.uNight.value = curTod.nightMix;
    nightFfUniforms.uVis.value = curTod.fireflyVis;
    nightFireflies.visible = curTod.fireflyVis > 0.015;

    // Periodically pick up async GLB lanterns/buildings & update warm night emissive glow
    if (glowScanDirty || (t - lastGlowScanT > 2.2 && (curTod.lanternGlow > 1.05 || glowMaterialCache.length < 4))) {
      scanWarmGlowMaterials();
      lastGlowScanT = t;
      glowScanDirty = false;
      applyWarmGlowBoost(curTod.lanternGlow, t);
    } else if (curTod.lanternGlow > 1.15 || Math.abs(curTod.lanternGlow - lastAppliedGlowMul) > 0.004) {
      applyWarmGlowBoost(curTod.lanternGlow, t);
    }

    // Warm Golden Hour / Night Lantern PointLights with cozy gentle candle breathe
    const candleBreath = 0.94 + 0.06 * Math.sin(t * 3.8);
    spaLanternLight.intensity = curTod.spaLight * candleBreath;
    ryokanLanternLight.intensity = curTod.ryokanLight * (0.95 + 0.05 * Math.sin(t * 3.1 + 1.1));

    // Animate 7 Playful Swimming Calico Koi Fish (dart away with quick tail flick & cute splash/hop when player splashes in Spa!)
    const P = appRef.P;
    const playerInSpa = Boolean(P && (P.inSpa || (Math.hypot(P.x, P.z) < SPA_R - 0.5 && P.y < 1.35)));
    const playerSpd = P ? Math.hypot(P.vx || 0, P.vz || 0) : 0;
    const maxKoiR = SPA_R - 1.65;
    for (let i = 0; i < koiNodes.length; i++) {
      const km = koiMeta[i];
      if (km.coolT > 0) km.coolT = Math.max(0, km.coolT - dt);
      const ang = t * km.spd + km.ph;
      const rad = km.r + Math.sin(ang * 2.0 + km.ph) * km.fig8 * 2.2;
      const orbX = Math.cos(ang) * rad;
      const orbZ = Math.sin(ang) * rad;

      if (playerInSpa && km.coolT <= 0) {
        const dx = km.x - P.x;
        const dz = km.z - P.z;
        const d = Math.hypot(dx, dz);
        if (d < 5.2) {
          const inv = d > 0.05 ? 1 / d : 1;
          // Escape away from player with playful curved swirl keeping inside the Hot Spring rim
          let ex = d > 0.05 ? dx * inv : Math.cos(km.ph);
          let ez = d > 0.05 ? dz * inv : Math.sin(km.ph);
          const curR = Math.hypot(km.x, km.z);
          if (curR > maxKoiR - 2.5) {
            // Curve tangentially inward around the pool rim
            const sign = km.spd >= 0 ? 1 : -1;
            const tx = (-km.z / (curR || 1)) * sign;
            const tz = (km.x / (curR || 1)) * sign;
            ex = ex * 0.35 + tx * 0.85 - (km.x / (curR || 1)) * 0.35;
            ez = ez * 0.35 + tz * 0.85 - (km.z / (curR || 1)) * 0.35;
            const el = Math.hypot(ex, ez) || 1;
            ex /= el; ez /= el;
          }
          const burstSpd = 7.8 + (i % 3) * 1.4;
          km.dartVx = ex * burstSpd;
          km.dartVz = ez * burstSpd;
          km.dartT = 0.85 + (i % 3) * 0.16;
          km.coolT = 1.65 + (i % 4) * 0.40;
          if ((d < 4.1 || playerSpd > 2.6) && ((i + Math.floor(t)) % 2 === 0)) {
            km.hopDur = 0.48 + (i % 3) * 0.06;
            km.hopT = km.hopDur;
            km.hopH = 0.68 + (i % 3) * 0.18;
            appRef.Juice?.burst?.(km.x, 0.48, km.z, '#d8f8ff', 6);
          }
        }
      }

      let velX = 0, velZ = 0;
      if (km.dartT > 0) {
        km.dartT = Math.max(0, km.dartT - dt);
        const damp = Math.exp(-dt * 2.4);
        km.dartVx *= damp;
        km.dartVz *= damp;
        km.x += km.dartVx * dt;
        km.z += km.dartVz * dt;
        const kr = Math.hypot(km.x, km.z);
        if (kr > maxKoiR) {
          km.x = (km.x / kr) * maxKoiR;
          km.z = (km.z / kr) * maxKoiR;
        }
        velX = km.dartVx;
        velZ = km.dartVz;
        km.tailPhase += dt * 24.0;
      } else {
        const pull = 1 - Math.exp(-dt * 2.2);
        const nx = km.x + (orbX - km.x) * pull;
        const nz = km.z + (orbZ - km.z) * pull;
        velX = (nx - km.x) / dt;
        velZ = (nz - km.z) / dt;
        km.x = nx;
        km.z = nz;
        km.tailPhase += dt * 6.5;
      }

      let ky = 0.16 + Math.sin(t * 2.1 + km.ph) * 0.03;
      let pitch = 0;
      if (km.hopT > 0) {
        km.hopT = Math.max(0, km.hopT - dt);
        const u = 1 - (km.hopT / km.hopDur);
        ky = 0.24 + Math.sin(u * Math.PI) * km.hopH;
        pitch = -Math.cos(u * Math.PI) * 0.55;
        if (km.hopT === 0) {
          appRef.Juice?.burst?.(km.x, 0.46, km.z, '#caf0f8', 5);
        }
      }

      const koi = koiNodes[i];
      koi.position.set(km.x, ky, km.z);
      if (Math.hypot(velX, velZ) > 0.08) {
        const targetYaw = Math.atan2(velX, velZ);
        const diff = Math.atan2(Math.sin(targetYaw - km.yaw), Math.cos(targetYaw - km.yaw));
        km.yaw += diff * clamp(dt * (km.dartT > 0 ? 14 : 6), 0, 1);
      }
      const wagAmp = km.dartT > 0 ? 0.26 : 0.08;
      koi.rotation.set(pitch, km.yaw + Math.sin(km.tailPhase) * wagAmp, 0);
    }

    // Animate 10 Floating Glowing Paper Lotus Lanterns drifting gently across the Hot Spring!
    for (let i = 0; i < lotusNodes.length; i++) {
      const lm = lotusMeta[i];
      const ang = lm.ang0 + t * lm.spd;
      const r = lm.r + Math.sin(t * 0.45 + lm.ph) * 0.45;
      const lt = lotusNodes[i];
      lt.position.set(Math.cos(ang) * r, 0.43 + Math.sin(t * 1.9 + lm.ph) * 0.025, Math.sin(ang) * r);
      lt.rotation.y = t * 0.25 + lm.ph;
    }

    // Lock skyDome centered on camera XZ & wrap clouds/sparkles toroidally around camera
    const camX = camera.position.x;
    const camZ = camera.position.z;
    skyDome.position.set(camX, 0, camZ);
    sparkleUniforms.uCamPos.value.copy(camera.position);
    nightFfUniforms.uCamPos.value.copy(camera.position);
    weatherUniforms.uCamPos.value.copy(camera.position);

    const pArr = puffyInst.instanceMatrix.array;
    for (let i = 0; i < puffyCount; i++) {
      const m = puffyMeta[i];
      pArr[i * 16 + 12] = wrapToroidal(m.gx + t * m.spd, camX, 380) + m.ox;
      pArr[i * 16 + 14] = wrapToroidal(m.gz, camZ, 360) + m.oz;
    }
    puffyInst.instanceMatrix.needsUpdate = true;

    const cArr = cirrusInst.instanceMatrix.array;
    for (let i = 0; i < cirrusCount; i++) {
      const m = cirrusMeta[i];
      cArr[i * 16 + 12] = wrapToroidal(m.baseX + t * m.spd, camX, 460);
      cArr[i * 16 + 14] = wrapToroidal(m.baseZ, camZ, 440);
    }
    cirrusInst.instanceMatrix.needsUpdate = true;

    // Smooth per-biome atmosphere palette blended with Time-of-Day preset (snaps on >25m teleport or first frame)
    const b = appRef.biomeAt(appRef.P.x, appRef.P.z);
    const pal = BIOME_PALETTES[b] || BIOME_PALETTES.hub;
    const jumped = Number.isNaN(prevX) || Math.hypot(appRef.P.x - prevX, appRef.P.z - prevZ) > 25;
    prevX = appRef.P.x;
    prevZ = appRef.P.z;
    if (todState.transT >= 1 && todState.settleT > 0) {
      todState.settleT = Math.max(0, todState.settleT - dt);
    }
    const snapNow = jumped || Boolean(todState.snapPalette);
    todState.snapPalette = false;
    const k = snapNow ? 1.0 : ((todState.transT < 1 || todState.settleT > 0) ? (1 - Math.exp(-dt * 10.0)) : 0.055);

    cZenith.set(pal.zenith);
    cHorizon.set(pal.horizon);
    cGlow.set(pal.glow);
    cFog.set(pal.fog);
    cCloudLit.set(pal.cloudLit);
    cCloudShade.set(pal.cloudShade);
    cBeam.set(pal.beam);
    cHemiSky.set(pal.hemiSky || '#dff4ff');
    cHemiGround.set(pal.hemiGround || '#b6a8d6');

    // Apply Golden Hour Sunset & Firefly Lantern Night tinting gracefully over non-cavern outdoor palettes
    const outdoor = 1.0 - pal.cavern * 0.72;
    const sMix = curTod.sunsetMix * outdoor;
    const nMix = curTod.nightMix * outdoor;
    if (sMix > 0.002) {
      const sp = TIME_PRESETS.sunset;
      cZenith.lerp(sp.zenith, sMix * 0.85);
      cHorizon.lerp(sp.horizon, sMix * 0.90);
      cGlow.lerp(sp.glow, sMix * 0.92);
      cFog.lerp(sp.fog, sMix * 0.86);
      cCloudLit.lerp(sp.cloudLit, sMix * 0.88);
      cCloudShade.lerp(sp.cloudShade, sMix * 0.85);
      cBeam.lerp(sp.beam, sMix * 0.90);
      cHemiSky.lerp(sp.hemiSky, sMix * 0.82);
      cHemiGround.lerp(sp.hemiGround, sMix * 0.72);
    }
    if (nMix > 0.002) {
      const np = TIME_PRESETS.night;
      cZenith.lerp(np.zenith, nMix * 0.95);
      cHorizon.lerp(np.horizon, nMix * 0.94);
      cGlow.lerp(np.glow, nMix * 0.92);
      cFog.lerp(np.fog, nMix * 0.94);
      cCloudLit.lerp(np.cloudLit, nMix * 0.92);
      cCloudShade.lerp(np.cloudShade, nMix * 0.92);
      cBeam.lerp(np.beam, nMix * 0.88);
      cHemiSky.lerp(np.hemiSky, nMix * 0.90);
      cHemiGround.lerp(np.hemiGround, nMix * 0.88);
    }

    skyUniforms.uZenith.value.lerp(cZenith, k);
    skyUniforms.uHorizon.value.lerp(cHorizon, k);
    skyUniforms.uGlow.value.lerp(cGlow, k);
    skyUniforms.uFogColor.value.lerp(cFog, k);
    skyUniforms.uCavern.value += (pal.cavern - skyUniforms.uCavern.value) * k;

    // Hide daytime outdoor sky clouds when inside underground Cavern / Geode Grotto!
    const hideCloudsInCave = skyUniforms.uCavern.value > 0.45;
    puffyInst.visible = !hideCloudsInCave;
    cirrusInst.visible = !hideCloudsInCave;

    // Smoothly blend Live Biome Weather (Snow in Peaks, Petals in Meadow/Hills, Motes in Forest, Stardust in Caves, Spores in Marsh/Canyon!)
    const wk = snapNow ? 1.0 : Math.min(1.0, dt * 2.8);
    weatherUniforms.uSnow.value   += ((b === 'peaks' ? 1.0 : 0.0) - weatherUniforms.uSnow.value) * wk;
    weatherUniforms.uPetal.value  += (((b === 'meadow' || b === 'hills') ? 1.0 : 0.0) - weatherUniforms.uPetal.value) * wk;
    weatherUniforms.uForest.value += ((b === 'forest' ? 1.0 : 0.0) - weatherUniforms.uForest.value) * wk;
    weatherUniforms.uCave.value   += (((b === 'cavern' || b === 'grotto') ? 1.0 : 0.0) - weatherUniforms.uCave.value) * wk;
    weatherUniforms.uSpore.value  += (((b === 'marsh' || b === 'canyon') ? 1.0 : 0.0) - weatherUniforms.uSpore.value) * wk;
    biomeWeather.visible = (
      weatherUniforms.uSnow.value + weatherUniforms.uPetal.value +
      weatherUniforms.uForest.value + weatherUniforms.uCave.value + weatherUniforms.uSpore.value
    ) > 0.02;

    cloudUniforms.uLitCol.value.lerp(cCloudLit, k);
    cloudUniforms.uShadeCol.value.lerp(cCloudShade, k);
    cloudUniforms.uFogColor.value.lerp(cFog, k);

    sunbeamUniforms.uBeamCol.value.lerp(cBeam, k);
    waterUniforms.uSkyTop.value.copy(skyUniforms.uZenith.value);
    waterUniforms.uSkyBot.value.copy(skyUniforms.uFogColor.value);
    waterUniforms.uCavern.value = Math.max(skyUniforms.uCavern.value, curTod.nightMix * 0.65);
    spaUniforms.uSkyTop.value.copy(skyUniforms.uZenith.value);
    spaUniforms.uSkyBot.value.copy(skyUniforms.uFogColor.value);

    // Keep Glam Closet studio bright & crisp regardless of night/sunset outside!
    const inGlam = appRef.state === 'glam';
    const baseEnv = b === 'cavern' ? 0.58 : (b === 'grotto' ? 0.64 : (b === 'marsh' ? 0.78 : (b === 'forest' ? 0.82 : (b === 'canyon' ? 0.88 : 0.94))));
    if (engine.hemiLight) {
      if (inGlam) {
        engine.hemiLight.color.set('#e8f4ff');
        engine.hemiLight.groundColor.set('#9ab08a');
        engine.hemiLight.intensity = 1.05;
      } else {
        engine.hemiLight.color.lerp(cHemiSky, k);
        engine.hemiLight.groundColor.lerp(cHemiGround, k);
        engine.hemiLight.intensity = curTod.hemiInt;
      }
    }
    if (engine.sunLight) {
      if (inGlam) {
        engine.sunLight.color.set('#fff6e5');
        engine.sunLight.intensity = 2.15;
      } else {
        engine.sunLight.color.copy(curTod.sunCol);
        engine.sunLight.intensity = curTod.sunInt;
      }
    }
    if (scene.environmentIntensity !== undefined) {
      scene.environmentIntensity = inGlam ? 0.96 : (baseEnv * curTod.envMul);
    }

    if (scene.fog) {
      scene.fog.color.lerp(cFog, k);
      if (scene.fog.density !== undefined) {
        const targetDens = pal.fogDensity * curTod.fogDensityMul;
        scene.fog.density += (targetDens - scene.fog.density) * k;
      }
    }
    if (scene.background && scene.background.isColor && scene.fog) {
      scene.background.copy(scene.fog.color);
    }

    renderPlanarReflection(appRef);
  }

  function setAtmosphereQuality(tier) {
    const tNorm = String(tier || 'high').toLowerCase();
    currentTier = tNorm;
    sunbeamInst.visible = tNorm !== 'low';

    const scale = { low: 0.4, medium: 0.7, high: 1.0, ultra: 1.4 }[tNorm] ?? 1.0;
    steamGeo.setDrawRange(0, Math.max(4, Math.round(steamBaseCount * scale)));
    sparkleGeo.setDrawRange(0, Math.max(8, Math.round(sparkleBaseCount * scale)));
    nightFfGeo.setDrawRange(0, Math.max(24, Math.round(nightFfCount * Math.min(1.0, scale))));

    const rtSize = tNorm === 'ultra' ? 512 : 384;
    if (reflectRT.width !== rtSize || reflectRT.height !== rtSize) {
      reflectRT.setSize(rtSize, rtSize);
    }
  }

  const atmosphere = { updateAtmosphere, setAtmosphereQuality, setTimeOfDay, cycleTimeOfDay };
  App.atmosphere = atmosphere;
  return atmosphere;
}
