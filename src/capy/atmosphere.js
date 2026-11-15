// ============================================================================
// SKY DOME, HEIGHT FOG, RIM CLOUDS, LIGHT SHAFTS, REFLECTIVE WATER & SPA
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y, WORLD_W, WORLD_D, TAU, clamp, rand, seeded } from './config.js';
import { ALPINE_POOLS } from './world-zones.js';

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
    zenith: '#257ec4', horizon: '#cfeaf2', glow: '#ffe4b8', fog: '#c6e4ea',
    cloudLit: '#ffffff', cloudShade: '#9dbbd4', beam: '#ffe8b8',
    hemiSky: '#cbe8ff', hemiGround: '#5c7344',
    fogDensity: 0.0010, cavern: 0.0
  },
  meadow: {
    zenith: '#2d88cc', horizon: '#f0e0d4', glow: '#ffe2c2', fog: '#d7ebe2',
    cloudLit: '#ffffff', cloudShade: '#a6bdd4', beam: '#fff0c8',
    hemiSky: '#d4f0ff', hemiGround: '#637a47',
    fogDensity: 0.0010, cavern: 0.0
  },
  lagoon: {
    zenith: '#1888bd', horizon: '#ffd6ad', glow: '#ffc28c', fog: '#e6dec8',
    cloudLit: '#fff9f0', cloudShade: '#9db4cc', beam: '#ffdca8',
    hemiSky: '#d8f0ff', hemiGround: '#757c52',
    fogDensity: 0.0010, cavern: 0.0
  },
  marsh: {
    zenith: '#4c3899', horizon: '#d6b6ec', glow: '#e8b6ff', fog: '#c8b6e6',
    cloudLit: '#f7eaff', cloudShade: '#8b6ec2', beam: '#ebc4ff',
    hemiSky: '#dfd0ff', hemiGround: '#625680',
    fogDensity: 0.0012, cavern: 0.0
  },
  cavern: {
    zenith: '#140b2e', horizon: '#3a206b', glow: '#6d45a8', fog: '#2c1d4d',
    cloudLit: '#9a7fd1', cloudShade: '#3e296e', beam: '#9cd8ff',
    hemiSky: '#8a6fe0', hemiGround: '#3e2b6b',
    fogDensity: 0.0018, cavern: 1.0
  },
  forest: {
    zenith: '#227268', horizon: '#bfe3cb', glow: '#d8f5ba', fog: '#add6c0',
    cloudLit: '#f5fff8', cloudShade: '#76a89a', beam: '#d9ffb3',
    hemiSky: '#c4f0d6', hemiGround: '#45694b',
    fogDensity: 0.0011, cavern: 0.12
  },
  hills: {
    zenith: '#4b68c4', horizon: '#f5d2df', glow: '#ffe0ed', fog: '#e2d7e8',
    cloudLit: '#fff7fb', cloudShade: '#a89dc7', beam: '#ffd6ec',
    hemiSky: '#e8e2ff', hemiGround: '#686b5c',
    fogDensity: 0.0010, cavern: 0.0
  },
  grotto: {
    zenith: '#10092a', horizon: '#3e2178', glow: '#7b4cd9', fog: '#291a4d',
    cloudLit: '#a88de8', cloudShade: '#3d286e', beam: '#a3e8ff',
    hemiSky: '#9f85f2', hemiGround: '#3d2c66',
    fogDensity: 0.0017, cavern: 1.0
  },
  peaks: {
    zenith: '#1a68c4', horizon: '#d6eefc', glow: '#e6fbff', fog: '#cde6f5',
    cloudLit: '#ffffff', cloudShade: '#92b3d6', beam: '#e6f7ff',
    hemiSky: '#d8f0ff', hemiGround: '#6b7d8a',
    fogDensity: 0.0009, cavern: 0.0
  },
  boardwalk: {
    zenith: '#1f7ec9', horizon: '#ffd1a8', glow: '#ffe0a3', fog: '#ebdcc8',
    cloudLit: '#fff7eb', cloudShade: '#a4aec7', beam: '#ffe099',
    hemiSky: '#ffe8cc', hemiGround: '#75755c',
    fogDensity: 0.0010, cavern: 0.0
  },
  canyon: {
    zenith: '#3c6e85', horizon: '#c9e8d8', glow: '#e0f2cf', fog: '#bde0d4',
    cloudLit: '#f2fcf8', cloudShade: '#88aab0', beam: '#c8f7df',
    hemiSky: '#d2eee2', hemiGround: '#758c7e',
    fogDensity: 0.0012, cavern: 0.08
  }
};

export function createAtmosphere(scene, engine, App, heightTex) {
  const { renderer, camera, sunDirVec } = engine;
  _sunDir.copy(sunDirVec).normalize();
  buildFogChunks(_sunDir);

  if (scene.fog) scene.fog.density = BIOME_PALETTES.hub.fogDensity;

  // ============================================================================
  // 1. RAYLEIGH + MIE ATMOSPHERIC SKY DOME (HDR SOLAR DISC + CAVERN AURORA)
  // ============================================================================
  const skyUniforms = {
    uZenith: { value: new THREE.Color(BIOME_PALETTES.hub.zenith) },
    uHorizon: { value: new THREE.Color(BIOME_PALETTES.hub.horizon) },
    uGlow: { value: new THREE.Color(BIOME_PALETTES.hub.glow) },
    uFogColor: { value: new THREE.Color(BIOME_PALETTES.hub.fog) },
    uSunDir: { value: _sunDir },
    uTime: { value: 0 },
    uCavern: { value: 0 }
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
        float mieWide = pow(sunAmt, 6.0) * 0.24 * (1.0 - uCavern * 0.7);
        float mieInner = pow(sunAmt, 42.0) * 0.30 * (1.0 - uCavern * 0.7);
        sky += uGlow * (mieWide + mieInner);

        // Keep base sky crisp & saturated while capping excess luminance below selective bloom
        float baseLum = dot(sky, vec3(0.2126, 0.7152, 0.0722));
        float maxC = max(sky.r, max(sky.g, sky.b));
        if (baseLum > 0.83) sky *= 0.83 / baseLum;
        else if (maxC > 0.96) sky *= 0.96 / maxC;

        // Painterly cumulus cloud deck & distant layered mountain ridges (daytime)
        float dayMask = 1.0 - smoothstep(0.15, 0.75, uCavern);
        if (dayMask > 0.01 && dir.y > 0.005) {
          vec2 clUv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.007, uTime * 0.003);
          float n1 = skyFbm(clUv);
          float n2 = skyFbm(clUv * 2.3 + vec2(4.2, -1.7));
          float cloudShape = smoothstep(0.47, 0.72, n1 * 0.72 + n2 * 0.28);
          float cloudFade = smoothstep(0.02, 0.16, dir.y) * (1.0 - smoothstep(0.62, 0.96, dir.y));
          float cloudAlpha = cloudShape * cloudFade * dayMask * 0.92;
          float cloudLitBand = smoothstep(0.32, 0.78, n2 + sunAmt * 0.22);
          vec3 clShade = mix(uZenith * 0.88, uFogColor, 0.42);
          vec3 clCol = mix(clShade, vec3(1.0, 0.99, 0.96), cloudLitBand);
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
          vec3 nearMtnCol = mix(uFogColor, vec3(0.34, 0.50, 0.44), 0.52);
          sky = mix(sky, farMtnCol, farMask * 0.68);
          sky = mix(sky, nearMtnCol, nearMask * 0.85);
        }

        if (uCavern > 0.005 && dir.y > 0.02) {
          vec2 starUv = dir.xz / (dir.y + 0.35) * 28.0;
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float h1 = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float h2 = fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453);
          if (h1 > 0.78) {
            vec2 off = vec2(h1 - 0.89, h2 - 0.5) * 0.65;
            float d = length(f - off);
            float twinkle = 0.6 + 0.4 * sin(uTime * (2.4 + h2 * 4.2) + h1 * 40.0);
            float star = smoothstep(0.11, 0.01, d) * twinkle * smoothstep(0.02, 0.25, dir.y);
            sky += mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.82, 0.96), h2) * star * uCavern * 1.1;
          }
          float aurCoord = dir.x * 2.8 + sin(dir.z * 3.5 + uTime * 0.25) * 0.6;
          float rib1 = exp(-pow((dir.y - 0.34 - sin(aurCoord * 2.1 + uTime * 0.3) * 0.07) * 9.5, 2.0));
          float rib2 = exp(-pow((dir.y - 0.44 + cos(aurCoord * 1.7 - uTime * 0.22) * 0.06) * 11.0, 2.0));
          float curtain = 0.65 + 0.35 * sin(aurCoord * 7.0 + uTime * 0.6);
          vec3 aurCol = rib1 * vec3(0.30, 0.78, 0.72) + rib2 * vec3(0.68, 0.42, 0.85);
          sky += aurCol * curtain * 0.36 * uCavern * smoothstep(0.05, 0.25, dir.y);
        }

        // Bright HDR solar disc for selective bloom halo
        float sunDisc = smoothstep(0.9985, 0.9996, sunAmt);
        float sunCoreHalo = smoothstep(0.993, 0.9990, sunAmt) * 0.34;
        sky += vec3(2.2, 2.0, 1.6) * sunDisc * (1.0 - uCavern * 0.65);
        sky += vec3(1.05, 0.92, 0.70) * sunCoreHalo * (1.0 - uCavern * 0.65);

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(650, 32, 20), skyMat);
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
          float alpha = ${isWispy ? 'pow(viewDot, 1.35) * 0.48 * (1.0 - fogFade * 0.7)' : '1.0'};
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  const dummy = new THREE.Object3D();
  const puffyGroups = 22;
  const puffsPerGroup = 4;
  const puffyCount = puffyGroups * puffsPerGroup;
  const puffyInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), makeCloudMat(false), puffyCount);
  puffyInst.frustumCulled = false;
  const puffyMeta = [];

  for (let g = 0; g < puffyGroups; g++) {
    const gx = (cloudRng() * 2 - 1) * 190;
    const gz = (cloudRng() * 2 - 1) * 180;
    const distHor = Math.hypot(gx, gz);
    const gy = (distHor > 75 ? 15 : 26) + cloudRng() * 11;
    const spd = 0.9 + cloudRng() * 1.4;
    for (let p = 0; p < puffsPerGroup; p++) {
      const idx = g * puffsPerGroup + p;
      const ox = (p - 1.5) * (3.6 + cloudRng() * 1.6);
      const oy = (p === 1 || p === 2 ? 1.2 : -0.4) + (cloudRng() - 0.5) * 0.9;
      const oz = (cloudRng() - 0.5) * 3.2;
      const sx = (p === 1 || p === 2 ? 6.4 : 4.8) + cloudRng() * 2.4;
      const sy = sx * (0.50 + cloudRng() * 0.16);
      const sz = sx * (0.68 + cloudRng() * 0.22);
      dummy.position.set(gx + ox, gy + oy, gz + oz);
      dummy.rotation.set(0, cloudRng() * 0.4, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      puffyInst.setMatrixAt(idx, dummy.matrix);
      puffyMeta.push({ gx, gz, ox, oz, spd });
    }
  }
  puffyInst.instanceMatrix.needsUpdate = true;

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
    [-68, -18, 1.05], [-96, 12, 0.95], [-52, 46, 0.95],
    [-28, 18, 0.85], [26, -18, 0.9],
    [72, 22, 1.0], [94, -14, 0.95],
    [-22, 68, 0.9], [24, 72, 0.9],
    [-36, -64, 1.0], [26, -78, 1.0]
  ];
  const sunbeamUniforms = {
    uTime: { value: 0 },
    uBeamCol: { value: new THREE.Color(BIOME_PALETTES.hub.beam) }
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
        float alpha = 0.135 * edgeFade * vFade * streaks * proxFade * farFade;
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
  const reflectCam = new THREE.PerspectiveCamera(camera.fov, camera.aspect, camera.near, 880);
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
      uCavern: { value: 0 }
    }
  ]);
  waterUniforms.uReflectTex.value = reflectRT.texture;

  // Non-overlapping localized water basins across 960x840 merged into 1 draw call
  const waterBasinDefs = [
    [-155, 24, -145, 150, 46, 68],  // Inner West ponds, cavern moat & full marsh pools
    [24, 480, -145, 418, 76, 88],   // East River, Sunset Lagoon & East/SE Coral Sea
    [-260, -172, -185, 60, 24, 48], // Emerald Forest Winding River
    [-96, 70, -296, -240, 38, 20],  // Starlight Geode Grotto Star Pools
    [-52, 24, 236, 344, 26, 30]     // Misty Mushroom Canyon Waterfall Basin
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

  const spaBox = new THREE.Box3(
    new THREE.Vector3(-12.5, -0.5, -12.5),
    new THREE.Vector3(12.5, 1.5, 12.5)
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

          // Refracted organic Voronoi caustics on shallow sand
          vec2 cWarp = vec2(fbm2(wp * 0.35 + uTime * 0.08), fbm2(wp * 0.35 - uTime * 0.07)) * 0.45;
          float causA = voronoiEdge(wp * 0.42 + cWarp + N.xz * 1.8, uTime);
          float causB = voronoiEdge(wp * 0.76 - cWarp * 0.7 + vec2(uTime * 0.14, -uTime * 0.11), -uTime * 0.85);
          float caus = clamp(causA * 0.72 + causB * 0.50, 0.0, 1.0);
          float causMask = smoothstep(0.03, 0.22, depth) * (1.0 - smoothstep(1.25, 2.5, depth));
          vec3 causCol = mix(vec3(0.32, 0.92, 0.86), vec3(0.38, 0.55, 0.95), uCavern);
          bodyCol += causCol * caus * causMask * 0.52;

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
      uSkyBot: { value: new THREE.Color(BIOME_PALETTES.hub.fog) }
    }
  ]);

  const spaMesh = new THREE.Mesh(
    new THREE.CircleGeometry(11.05, 64).rotateX(-Math.PI / 2),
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
        varying vec2 vUv;
        varying vec3 vWorldPos;
        ${WATER_NOISE_GLSL}
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);

          // Bowl depth: shallow warm rose-pearl rim -> vibrant aquamarine mineral center
          float depth = 1.0 - smoothstep(0.65, 1.0, r);
          vec3 rimCol = vec3(0.78, 0.28, 0.56);
          vec3 midCol = vec3(0.06, 0.58, 0.66);
          vec3 centerCol = vec3(0.03, 0.36, 0.62);
          vec3 baseCol = mix(rimCol, midCol, smoothstep(0.0, 0.45, depth));
          baseCol = mix(baseCol, centerCol, smoothstep(0.45, 1.0, depth));

          // Swirling organic Voronoi rainbow caustics inside the spa
          vec2 warp = vec2(fbm2(vWorldPos.xz * 0.36 + uTime * 0.10), fbm2(vWorldPos.xz * 0.36 - uTime * 0.08)) * 0.85;
          vec2 swirl = vec2(sin(ang + uTime * 0.45), cos(ang - uTime * 0.42)) * 0.55 + warp;
          float cFine = voronoiEdge(vWorldPos.xz * 0.44 + swirl, uTime * 0.85);
          float cSub = voronoiEdge(vWorldPos.xz * 0.78 - swirl * 0.65, -uTime * 0.7);
          float swirlRibbon = 0.5 + 0.5 * sin(r * 6.5 - ang * 2.0 + warp.x * 2.4 - uTime * 1.4);
          float caus = clamp(cFine * 0.42 + cSub * 0.28 + swirlRibbon * 0.28, 0.0, 1.0);
          vec3 rainbow = 0.48 + 0.45 * cos(ang * 2.0 + r * 5.0 - uTime * 1.6 + vec3(0.0, 2.094, 4.188));
          baseCol += rainbow * caus * (0.16 + 0.12 * depth);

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

          // Organic frothy mineral bubbles along outer stone rim (no radial stripes)
          float rimBub = fbm2(vWorldPos.xz * 2.1 + vec2(uTime * 0.24, -uTime * 0.20));
          float rimBand = smoothstep(0.84, 0.985, r);
          float rimFoam = rimBand * smoothstep(0.34, 0.72, rimBub + caus * 0.28);
          col = mix(col, vec3(0.92, 0.86, 0.94), rimFoam * 0.78);

          // Warm HDR golden/rainbow sparkles
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0);
          float glint = pow(ndh, 240.0) * 0.55 + pow(ndh, 48.0) * 0.08;
          col += mix(vec3(1.0, 0.94, 0.78), rainbow, 0.35) * glint;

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
  const boulderCount = 38;
  const stepCount = 14;
  const stoneCount = boulderCount + stepCount;
  const stoneInst = new THREE.InstancedMesh(makeRiverStoneGeo(), stoneMat, stoneCount);
  stoneInst.castShadow = true;
  stoneInst.receiveShadow = true;
  const stoneTints = ['#d9c5b2', '#c7b8c9', '#e6d5c3', '#b9c2c8'].map(c => new THREE.Color(c));
  const lanternAng = 2.35;
  const lanternX = Math.cos(lanternAng) * 11.4;
  const lanternZ = -Math.sin(lanternAng) * 11.4;

  for (let i = 0; i < boulderCount; i++) {
    const ang = (i / boulderCount) * TAU + (stoneRng() - 0.5) * 0.08;
    const southDiff = Math.abs(Math.atan2(Math.sin(ang - Math.PI / 2), Math.cos(ang - Math.PI / 2)));
    const isEntry = southDiff < 0.34;
    let r = (isEntry ? 11.48 : 11.24) + (stoneRng() - 0.5) * 0.48;
    let x = Math.cos(ang) * r;
    let z = Math.sin(ang) * r;
    if (Math.hypot(x - lanternX, z - lanternZ) < 1.25) {
      r += 0.65;
      x = Math.cos(ang) * r;
      z = Math.sin(ang) * r;
    }
    const sx = 0.78 + stoneRng() * 0.48;
    const sz = 0.74 + stoneRng() * 0.46;
    const sy = isEntry ? (0.16 + stoneRng() * 0.08) : (0.30 + stoneRng() * 0.20);
    const y = 0.25 + stoneRng() * 0.07;
    dummy.position.set(x, y, z);
    dummy.rotation.set((stoneRng() - 0.5) * 0.14, ang + (stoneRng() - 0.5) * 0.9, (stoneRng() - 0.5) * 0.14);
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
    const r = 10.95 + stoneRng() * 0.72;
    const sx = 0.56 + stoneRng() * 0.34;
    const sz = 0.52 + stoneRng() * 0.30;
    const sy = 0.14 + stoneRng() * 0.07;
    dummy.position.set(Math.cos(ang) * r, 0.26 + stoneRng() * 0.06, Math.sin(ang) * r);
    dummy.rotation.set(0, stoneRng() * TAU, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(idx, dummy.matrix);
    stoneInst.setColorAt(idx, stoneTints[(idx + 1) % stoneTints.length]);
  }
  stoneInst.instanceMatrix.needsUpdate = true;
  if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  stoneInst.computeBoundingSphere();
  scene.add(stoneInst);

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
    const a = ptRng() * TAU;
    const rad = Math.sqrt(ptRng()) * 9.8;
    steamPos[i * 3] = Math.cos(a) * rad;
    steamPos[i * 3 + 1] = 0.45;
    steamPos[i * 3 + 2] = Math.sin(a) * rad;
    steamSeed[i * 3] = ptRng() * 10.0;
    steamSeed[i * 3 + 1] = 0.22 + ptRng() * 0.22;
    steamSeed[i * 3 + 2] = 1.6 + ptRng() * 1.8;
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
    uMap: { value: sparkleTex }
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
        attribute vec3 aSeed;
        attribute float aInSpa;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vDistFade;
        void main() {
          vColor = color;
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
          gl_PointSize = aSeed.z * (48.0 / max(-mvPosition.z, 1.0)) * (0.65 + 0.5 * vTwinkle);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vDistFade;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * (0.25 + 0.75 * vTwinkle) * vDistFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * (0.85 + 0.55 * vTwinkle) * a, 1.0);
        }
      `
    })
  );
  sparkleMotes.frustumCulled = false;
  sparkleMotes.renderOrder = 4;
  scene.add(sparkleMotes);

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
    reflectCam.far = 880;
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
    skyUniforms.uTime.value = t;
    sunbeamUniforms.uTime.value = t;
    waterUniforms.uTime.value = t;
    spaUniforms.uTime.value = t;
    steamUniforms.uTime.value = t;
    sparkleUniforms.uTime.value = t;

    // Lock skyDome centered on camera XZ & wrap clouds/sparkles toroidally around camera
    const camX = camera.position.x;
    const camZ = camera.position.z;
    skyDome.position.set(camX, 0, camZ);
    sparkleUniforms.uCamPos.value.copy(camera.position);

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

    // Smooth per-biome atmosphere palette (snaps immediately on >25m teleport or first frame)
    const b = appRef.biomeAt(appRef.P.x, appRef.P.z);
    const pal = BIOME_PALETTES[b] || BIOME_PALETTES.hub;
    const jumped = Number.isNaN(prevX) || Math.hypot(appRef.P.x - prevX, appRef.P.z - prevZ) > 25;
    prevX = appRef.P.x;
    prevZ = appRef.P.z;
    const k = jumped ? 1.0 : 0.055;

    cZenith.set(pal.zenith);
    cHorizon.set(pal.horizon);
    cGlow.set(pal.glow);
    cFog.set(pal.fog);
    cCloudLit.set(pal.cloudLit);
    cCloudShade.set(pal.cloudShade);
    cBeam.set(pal.beam);

    skyUniforms.uZenith.value.lerp(cZenith, k);
    skyUniforms.uHorizon.value.lerp(cHorizon, k);
    skyUniforms.uGlow.value.lerp(cGlow, k);
    skyUniforms.uFogColor.value.lerp(cFog, k);
    skyUniforms.uCavern.value += (pal.cavern - skyUniforms.uCavern.value) * k;

    cloudUniforms.uLitCol.value.lerp(cCloudLit, k);
    cloudUniforms.uShadeCol.value.lerp(cCloudShade, k);
    cloudUniforms.uFogColor.value.lerp(cFog, k);

    sunbeamUniforms.uBeamCol.value.lerp(cBeam, k);
    waterUniforms.uSkyTop.value.copy(skyUniforms.uZenith.value);
    waterUniforms.uSkyBot.value.copy(skyUniforms.uFogColor.value);
    waterUniforms.uCavern.value = skyUniforms.uCavern.value;
    spaUniforms.uSkyTop.value.copy(skyUniforms.uZenith.value);
    spaUniforms.uSkyBot.value.copy(skyUniforms.uFogColor.value);

    if (engine.hemiLight) {
      cHemiSky.set(pal.hemiSky || '#dff4ff');
      cHemiGround.set(pal.hemiGround || '#b6a8d6');
      engine.hemiLight.color.lerp(cHemiSky, k);
      engine.hemiLight.groundColor.lerp(cHemiGround, k);
    }

    if (scene.fog) {
      scene.fog.color.lerp(cFog, k);
      if (scene.fog.density !== undefined) {
        scene.fog.density += (pal.fogDensity - scene.fog.density) * k;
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

    const rtSize = tNorm === 'ultra' ? 512 : 384;
    if (reflectRT.width !== rtSize || reflectRT.height !== rtSize) {
      reflectRT.setSize(rtSize, rtSize);
    }
  }

  const atmosphere = { updateAtmosphere, setAtmosphereQuality };
  App.atmosphere = atmosphere;
  return atmosphere;
}
