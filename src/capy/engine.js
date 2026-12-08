// ============================================================================
// THREE.JS ENGINE, IBL LIGHTING, SOFT SHADOWS, POST-PROCESSING & QUALITY TIERS
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { QUALITY_KEY, QUALITY_TIERS } from './config.js';

const TIER_SETTINGS = {
  Low:    { maxDpr: 0.85, shadowSize: 512,  grassScale: 0.50, ao: false, aoScale: 0.50, aoSamples: 8,  pdSamples: 8,  dof: false, aa: 'none', bloomStrength: 0.10 },
  Medium: { maxDpr: 1.05, shadowSize: 1024, grassScale: 0.75, ao: false, aoScale: 0.50, aoSamples: 8,  pdSamples: 8,  dof: false, aa: 'fxaa', bloomStrength: 0.12 },
  High:   { maxDpr: 1.50, shadowSize: 2048, grassScale: 1.00, ao: true,  aoScale: 0.55, aoSamples: 12, pdSamples: 12, dof: true,  aa: 'smaa', bloomStrength: 0.14 },
  Ultra:  { maxDpr: 2.00, shadowSize: 4096, grassScale: 1.00, ao: true,  aoScale: 0.85, aoSamples: 16, pdSamples: 16, dof: true,  aa: 'smaa', bloomStrength: 0.14 }
};

const BIOME_ENV_INTENSITY = {
  hub: 0.92,
  meadow: 0.94,
  lagoon: 0.98,
  marsh: 0.78,
  cavern: 0.58,
  forest: 0.82,
  hills: 0.94,
  grotto: 0.64,
  peaks: 0.96,
  boardwalk: 0.96,
  canyon: 0.88
};

// Fast 12-tap Vogel-disk depth-aware bokeh shader (active only on Title / Dialog)
const CozyBokehShader = {
  name: 'CozyBokehShader',
  uniforms: {
    tDiffuse:     { value: null },
    uDepth:       { value: null },
    uNear:        { value: 0.3 },
    uFar:         { value: 1650.0 },
    uFocusDist:   { value: 24.0 },
    uFocusRange:  { value: 36.0 },
    uBlurFalloff: { value: 120.0 },
    uAperture:    { value: 0.0 },
    uInvAspect:   { value: 9 / 16 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D uDepth;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDist;
    uniform float uFocusRange;
    uniform float uBlurFalloff;
    uniform float uAperture;
    uniform float uInvAspect;
    varying vec2 vUv;

    float readViewDist(vec2 uv) {
      float d = texture2DLodEXT(uDepth, uv, 0.0).x;
      return -perspectiveDepthToViewZ(d, uNear, uFar);
    }

    float computeCoc(float dist) {
      float diff = dist - uFocusDist;
      float excess = max(0.0, abs(diff) - uFocusRange);
      float coc = clamp(excess / max(0.001, uBlurFalloff), 0.0, 1.0);
      if (diff < 0.0) coc *= 0.42;
      return coc;
    }

    void main() {
      vec4 center = texture2DLodEXT(tDiffuse, vUv, 0.0);
      if (uAperture <= 0.005) {
        gl_FragColor = center;
        return;
      }
      float cDist = readViewDist(vUv);
      float cCoc = computeCoc(cDist);

      vec2 maxRadius = vec2(uInvAspect, 1.0) * (0.0072 * uAperture);
      vec3 acc = center.rgb;
      float wSum = 1.0;

      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float r = sqrt((fi + 0.5) / 12.0);
        float a = fi * 2.39996323;
        vec2 offset = vec2(cos(a), sin(a)) * (r * cCoc) * maxRadius;
        vec2 tapUv = clamp(vUv + offset, vec2(0.001), vec2(0.999));
        vec3 tapCol = texture2DLodEXT(tDiffuse, tapUv, 0.0).rgb;
        float tapDist = readViewDist(tapUv);
        float tapCoc = computeCoc(tapDist);
        float w = (tapDist + 1.2 >= cDist) ? 1.0 : smoothstep(0.0, 0.35, tapCoc);
        acc += tapCol * w;
        wSum += w;
      }
      vec3 blurred = acc / wSum;
      gl_FragColor = vec4(mix(center.rgb, blurred, smoothstep(0.01, 0.06, cCoc)), center.a);
    }
  `
};

// Linear golden-hour color grade, subtle vibrance, vignette & anti-banding grain
const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime:    { value: 0.0 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Warm Pixar storybook shadow lift (soft violet-sky bounce instead of muddy darks)
      vec3 shadowTint = vec3(0.010, 0.012, 0.022) * (1.0 - smoothstep(0.0, 0.30, lum));
      vec3 hiWarm = vec3(0.012, 0.007, -0.004) * smoothstep(0.55, 1.35, lum);
      col = col * vec3(1.015, 1.002, 0.988) + shadowTint + hiWarm;

      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = clamp(maxC - minC, 0.0, 1.0);
      float avg = (col.r + col.g + col.b) * (1.0 / 3.0);
      col = mix(vec3(avg), col, 1.0 + 0.22 * (1.0 - sat * 0.45));
      // Preserve HDR headroom (> 1.0) so AgX tone mapping rolls highlights off like a Pixar film!
      col = max((col - 0.42) * 1.03 + 0.42, vec3(0.0));

      vec2 d = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.22, 0.78, dot(d, d)) * 0.075;
      col *= vig;

      float noise = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 41.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (noise - 0.5) * 0.004;

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `
};

function normalizeHdrTexture(tex, shoulderKnee = 1.6, maxLum = 4.2, energyScale = 0.50) {
  const data = tex?.image?.data;
  if (!data) return;
  const isHalf = data instanceof Uint16Array;
  const fromHalf = THREE.DataUtils.fromHalfFloat;
  const toHalf = THREE.DataUtils.toHalfFloat;
  const span = Math.max(0.001, maxLum - shoulderKnee);

  for (let i = 0; i < data.length; i += 4) {
    let r = isHalf ? fromHalf(data[i]) : data[i];
    let g = isHalf ? fromHalf(data[i + 1]) : data[i + 1];
    let b = isHalf ? fromHalf(data[i + 2]) : data[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    let s = energyScale;
    if (lum > shoulderKnee) {
      const compressed = shoulderKnee + span * (1.0 - Math.exp(-(lum - shoulderKnee) / 4.0));
      s *= compressed / lum;
    }
    r *= s; g *= s; b *= s;
    if (isHalf) {
      data[i] = toHalf(r);
      data[i + 1] = toHalf(g);
      data[i + 2] = toHalf(b);
    } else {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
  tex.needsUpdate = true;
}

function bakePmremQuiet(renderer, fn) {
  // Three.js r186 internal PMREMGGXConvolution triggers a benign FXC X4122 constant-fold
  // info warning on Windows ANGLE (cos(PI/2)); restore strict checking immediately after.
  const prev = renderer.debug.checkShaderErrors;
  renderer.debug.checkShaderErrors = false;
  try {
    return fn();
  } finally {
    renderer.debug.checkShaderErrors = prev;
  }
}

function createDepthTexture(width, height) {
  const tex = new THREE.DepthTexture(Math.max(1, width), Math.max(1, height));
  tex.format = THREE.DepthStencilFormat;
  tex.type = THREE.UnsignedInt248Type;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Creates the upgraded WebGL renderer, IBL lighting, soft shadow rig,
 * EffectComposer post-processing pipeline, and quality tier controller.
 */
export function createEngine(glCanvas, hudCanvas, App) {
  const hudCtx = hudCanvas.getContext('2d');
  let W = innerWidth || 1280;
  let H = innerHeight || 720;
  let DPR = 1;
  let currentMaxDpr = TIER_SETTINGS.High.maxDpr;
  let currentAoScale = TIER_SETTINGS.High.aoScale;
  let dofTierEnabled = TIER_SETTINGS.High.dof;
  let bokehAperture = App.state === 'title' ? 0.22 : 0.0;
  let baseBloomStrength = TIER_SETTINGS.High.bloomStrength;
  let bloomPulsePeak = 0;
  let bloomPulseT = 0;
  let bloomPulseDur = 0.26;
  let currentDepthTex = null;
  let bokehScratchRT = null;

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: false,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, currentMaxDpr));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9be7ff');
  scene.fog = new THREE.FogExp2('#c8e8f5', 0.00062);
  scene.environmentIntensity = BIOME_ENV_INTENSITY.hub;

  const camera = new THREE.PerspectiveCamera(52, W / H, 0.3, 1650);

  // Instant synchronous RoomEnvironment IBL -> swap to local CC0 pastel sky HDRI async
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  let currentEnvRT = bakePmremQuiet(renderer, () => pmrem.fromScene(roomEnv, 0.04));
  roomEnv.dispose();
  scene.environment = currentEnvRT.texture;

  new HDRLoader().load(
    './assets/capy/env/pastel_sky_1k.hdr',
    (hdrTex) => {
      normalizeHdrTexture(hdrTex);
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const hdrEnvRT = bakePmremQuiet(renderer, () => pmrem.fromEquirectangular(hdrTex));
      const prevEnvRT = currentEnvRT;
      currentEnvRT = hdrEnvRT;
      scene.environment = hdrEnvRT.texture;
      hdrTex.dispose();
      if (prevEnvRT) prevEnvRT.dispose();
      pmrem.dispose();
    },
    undefined,
    () => {
      pmrem.dispose();
    }
  );

  // Golden-hour sun key + sky/lavender hemisphere + cool-aqua opposite rim light
  const sunOffset = new THREE.Vector3(55, 85, 45);
  const sunDirVec = sunOffset.clone().normalize();
  const sunZ = sunDirVec.clone();
  const sunX = new THREE.Vector3(0, 1, 0).cross(sunZ).normalize();
  const sunY = sunZ.clone().cross(sunX).normalize();
  const tmpTarget = new THREE.Vector3();
  const tmpSnapped = new THREE.Vector3();

  const hemiLight = new THREE.HemisphereLight('#d4f1ff', '#8db86c', 0.92);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff5de', 2.15);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.radius = 2.6;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 200;
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.bias = -0.00022;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight, sunLight.target);

  const rimLight = new THREE.DirectionalLight('#ffe8cc', 0.72);
  rimLight.castShadow = false;
  rimLight.position.set(-50, 38, -42);
  scene.add(rimLight, rimLight.target);

  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    App.debug.gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch (_) {}

  // Post-processing composer with HalfFloat + DepthStencil textures on both RTs
  const composerRT = new THREE.WebGLRenderTarget(W, H, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: true,
    depthTexture: createDepthTexture(W, H)
  });
  composerRT.texture.name = 'EffectComposer.rt1';

  const composer = new EffectComposer(renderer, composerRT);
  const renderPass = new RenderPass(scene, camera);
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (ren, wr, rd, ...rest) => {
    origRenderPassRender(ren, wr, rd, ...rest);
    currentDepthTex = rd?.depthTexture || null;
  };
  composer.addPass(renderPass);

  // GTAOPass constructed without depthTexture option to avoid r186 normalRenderTarget null deref
  const aoInitW = Math.max(1, Math.round(W * currentAoScale));
  const aoInitH = Math.max(1, Math.round(H * currentAoScale));
  const gtaoPass = new GTAOPass(scene, camera, aoInitW, aoInitH);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.26;
  gtaoPass.updateGtaoMaterial({
    radius: 0.48,
    distanceFallOff: 1.0,
    samples: TIER_SETTINGS.High.aoSamples
  });
  gtaoPass.updatePdMaterial({
    samples: TIER_SETTINGS.High.pdSamples
  });

  const origGtaoSetSize = gtaoPass.setSize.bind(gtaoPass);
  gtaoPass.setSize = (w, h) => {
    origGtaoSetSize(
      Math.max(1, Math.round(w * currentAoScale)),
      Math.max(1, Math.round(h * currentAoScale))
    );
  };
  const origGtaoRender = gtaoPass.render.bind(gtaoPass);
  gtaoPass.render = (ren, wr, rd, ...rest) => {
    if (currentDepthTex && gtaoPass.depthTexture !== currentDepthTex) {
      gtaoPass.setGBuffer(currentDepthTex);
    }
    return origGtaoRender(ren, wr, rd, ...rest);
  };
  composer.addPass(gtaoPass);

  // Selective bloom for HDR emissives & water glints (> 1.32 keeps sand/sky/props washout-free)
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.14, 0.36, 1.32);
  composer.addPass(bloomPass);

  // Custom Vogel-disk bokeh DOF pass (Title & Dialog only)
  const bokehPass = new ShaderPass(CozyBokehShader);
  const bokehCopyQuad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending
    })
  );
  const origBokehRender = bokehPass.render.bind(bokehPass);
  bokehPass.render = (ren, wr, rd, ...rest) => {
    if (currentDepthTex) bokehPass.uniforms.uDepth.value = currentDepthTex;
    // Guard against WebGL feedback loop when wr owns currentDepthTex
    if (!bokehPass.renderToScreen && wr && wr.depthTexture === currentDepthTex) {
      if (!bokehScratchRT) {
        bokehScratchRT = new THREE.WebGLRenderTarget(wr.width, wr.height, {
          type: THREE.HalfFloatType,
          depthBuffer: false
        });
        bokehScratchRT.texture.name = 'CozyBokeh.scratch';
      } else if (bokehScratchRT.width !== wr.width || bokehScratchRT.height !== wr.height) {
        bokehScratchRT.setSize(wr.width, wr.height);
      }
      origBokehRender(ren, bokehScratchRT, rd, ...rest);
      bokehCopyQuad.material.uniforms.tDiffuse.value = bokehScratchRT.texture;
      ren.setRenderTarget(wr);
      bokehCopyQuad.render(ren);
      return;
    }
    return origBokehRender(ren, wr, rd, ...rest);
  };
  bokehPass.setSize = (w, h) => {
    if (bokehScratchRT) bokehScratchRT.setSize(Math.max(1, w), Math.max(1, h));
  };
  bokehPass.enabled = false;
  composer.addPass(bokehPass);

  // Linear color grading pass before tone mapping
  const gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);

  // Tone mapping + linear-to-sRGB OutputPass
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Anti-aliasing after OutputPass (FXAA on Medium, SMAA on High/Ultra)
  const fxaaPass = new ShaderPass(FXAAShader);
  fxaaPass.setSize = (w, h) => {
    fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  };
  fxaaPass.enabled = false;
  composer.addPass(fxaaPass);

  const smaaPass = new SMAAPass();
  smaaPass.clear = true;
  const origSmaaRender = smaaPass.render.bind(smaaPass);
  const savedClearCol = new THREE.Color();
  smaaPass.render = (ren, wr, rd, ...rest) => {
    ren.getClearColor(savedClearCol);
    const savedAlpha = ren.getClearAlpha();
    ren.setClearColor(0x000000, 0);
    origSmaaRender(ren, wr, rd, ...rest);
    ren.setClearColor(savedClearCol, savedAlpha);
  };
  smaaPass.enabled = true;
  composer.addPass(smaaPass);

  function resize() {
    W = innerWidth || 1280;
    H = innerHeight || 720;
    DPR = Math.min(devicePixelRatio || 1, 2);
    hudCanvas.width = W * DPR;
    hudCanvas.height = H * DPR;
    hudCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

    camera.aspect = W / H;
    camera.updateProjectionMatrix();

    const glDpr = Math.min(devicePixelRatio || 1, currentMaxDpr);
    renderer.setPixelRatio(glDpr);
    renderer.setSize(W, H);
    composer.setPixelRatio(glDpr);
    composer.setSize(W, H);
  }
  addEventListener('resize', resize);
  resize();

  function applyTier(tier) {
    const cfg = TIER_SETTINGS[tier] || TIER_SETTINGS.High;
    App.quality.tier = tier;
    currentMaxDpr = cfg.maxDpr;
    currentAoScale = cfg.aoScale;
    dofTierEnabled = cfg.dof;

    const glDpr = Math.min(devicePixelRatio || 1, currentMaxDpr);
    renderer.setPixelRatio(glDpr);
    renderer.setSize(W, H);
    composer.setPixelRatio(glDpr);
    composer.setSize(W, H);

    if (sunLight.shadow.mapSize.x !== cfg.shadowSize) {
      sunLight.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }

    gtaoPass.enabled = cfg.ao;
    if (cfg.ao) {
      gtaoPass.updateGtaoMaterial({ samples: cfg.aoSamples });
      gtaoPass.updatePdMaterial({ samples: cfg.pdSamples });
    }

    bloomPass.enabled = true;
    baseBloomStrength = cfg.bloomStrength;
    bloomPass.strength = baseBloomStrength;
    fxaaPass.enabled = cfg.aa === 'fxaa';
    smaaPass.enabled = cfg.aa === 'smaa';

    if (App.World?.grassMesh && App.World.grassMaxCount > 0) {
      App.World.grassMesh.count = Math.max(1, Math.round(App.World.grassMaxCount * cfg.grassScale));
    }

    App.atmosphere?.setAtmosphereQuality?.(tier);
  }

  function setQuality(mode = 'auto') {
    const valid = mode === 'auto' || QUALITY_TIERS.includes(mode);
    const nextMode = valid ? mode : 'auto';
    App.quality.mode = nextMode;
    App.quality.overBudgetSec = 0;
    try { localStorage.setItem(QUALITY_KEY, nextMode); } catch (_) {}
    const targetTier = nextMode === 'auto' ? 'High' : nextMode;
    applyTier(targetTier);
  }

  function loadQualityPref() {
    let saved = 'auto';
    try { saved = localStorage.getItem(QUALITY_KEY) || 'auto'; } catch (_) {}
    setQuality(saved);
  }

  function syncLightingAndShadows(appRef = App) {
    const { P, state } = appRef;
    const shadowCam = sunLight.shadow.camera;
    if (state === 'glam') {
      // Dedicated Pixar studio turntable lighting & crisp shadow on the Makeover Closet pedestal (Y=180.34)!
      if (shadowCam.right !== 6) {
        shadowCam.left = -6; shadowCam.right = 6;
        shadowCam.top = 6; shadowCam.bottom = -6;
        shadowCam.near = 2; shadowCam.far = 36;
        shadowCam.updateProjectionMatrix();
      }
      sunLight.target.position.set(0, 180.8, 0);
      sunLight.position.set(6.5, 189.2, 9.5);
      sunLight.target.updateMatrixWorld();
      sunLight.updateMatrixWorld();
      rimLight.target.position.set(0, 180.8, 0);
      rimLight.position.set(-7.5, 185.5, -7.5);
      rimLight.target.updateMatrixWorld();
      rimLight.updateMatrixWorld();
      return;
    }

    const focus = (state === 'title' && appRef.titleFocusPos) ? appRef.titleFocusPos : P;
    const halfExtent = state === 'title' ? 78 : 42;
    if (shadowCam.right !== halfExtent || shadowCam.far !== 280) {
      shadowCam.left = -halfExtent;
      shadowCam.right = halfExtent;
      shadowCam.top = halfExtent;
      shadowCam.bottom = -halfExtent;
      shadowCam.near = 10;
      shadowCam.far = 280;
      shadowCam.updateProjectionMatrix();
    }

    // World-space texel snapping eliminates shadow edge crawl during movement
    const mapW = Math.max(1, sunLight.shadow.mapSize.x);
    const texelSize = (halfExtent * 2) / mapW;
    tmpTarget.set(focus.x, 0, focus.z);
    const tx = Math.round(tmpTarget.dot(sunX) / texelSize) * texelSize;
    const ty = Math.round(tmpTarget.dot(sunY) / texelSize) * texelSize;
    const tz = tmpTarget.dot(sunZ);
    tmpSnapped.set(0, 0, 0)
      .addScaledVector(sunX, tx)
      .addScaledVector(sunY, ty)
      .addScaledVector(sunZ, tz);

    sunLight.target.position.copy(tmpSnapped);
    sunLight.position.copy(tmpSnapped).add(sunOffset);
    sunLight.target.updateMatrixWorld();
    sunLight.updateMatrixWorld();

    rimLight.target.position.set(focus.x, 0, focus.z);
    rimLight.position.set(focus.x - 55, 36, focus.z - 45);
    rimLight.target.updateMatrixWorld();
    rimLight.updateMatrixWorld();
  }

  function pulseBloom(amount = 0.12, duration = 0.26) {
    const curRem = bloomPulseT > 0 ? bloomPulsePeak * (bloomPulseT / bloomPulseDur) : 0;
    bloomPulsePeak = Math.min(0.08, Math.max(curRem, Math.max(0, amount * 0.45)));
    bloomPulseDur = Math.max(0.05, duration);
    bloomPulseT = bloomPulseDur;
  }

  const frameTimes = [];
  let warmupSec = 0;

  function updateEngine(dt, appRef = App, rawMs = dt * 1000) {
    warmupSec += dt;
    if (rawMs > 0 && rawMs < 250) {
      frameTimes.push(rawMs);
      if (frameTimes.length > 60) frameTimes.shift();
      let sum = 0;
      for (let i = 0; i < frameTimes.length; i++) sum += frameTimes[i];
      const avgMs = sum / frameTimes.length;
      const sorted = [...frameTimes].sort((a, b) => a - b);
      const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
      appRef.debug.avgMs = avgMs;
      appRef.debug.p95Ms = p95Ms;
      appRef.debug.fps = avgMs > 0 ? 1000 / avgMs : 60;
    }

    if (appRef.quality.mode === 'auto' && warmupSec > 1.5) {
      if (rawMs > 20) {
        appRef.quality.overBudgetSec += dt;
        if (appRef.quality.overBudgetSec >= 3.0) {
          const idx = QUALITY_TIERS.indexOf(appRef.quality.tier);
          if (idx > 0) applyTier(QUALITY_TIERS[idx - 1]);
          appRef.quality.overBudgetSec = 0;
        }
      } else {
        appRef.quality.overBudgetSec = Math.max(0, appRef.quality.overBudgetSec - dt * 0.5);
      }
    }

    const biome = appRef.biomeAt ? appRef.biomeAt(appRef.P.x, appRef.P.z) : 'hub';
    const targetEnv = BIOME_ENV_INTENSITY[biome] ?? BIOME_ENV_INTENSITY.hub;
    scene.environmentIntensity += (targetEnv - scene.environmentIntensity) * (1 - Math.exp(-dt * 4.0));

    const targetAperture = dofTierEnabled
      ? (appRef.state === 'title' ? 0.20 : (appRef.Dialog !== null ? 0.16 : 0.0))
      : 0.0;
    bokehAperture += (targetAperture - bokehAperture) * (1 - Math.exp(-dt * 12.0));

    if (bloomPulseT > 0) bloomPulseT = Math.max(0, bloomPulseT - dt);
    const pulseAdded = bloomPulseT > 0
      ? Math.min(0.08, bloomPulsePeak * Math.pow(bloomPulseT / bloomPulseDur, 1.35))
      : 0;
    bloomPass.strength = baseBloomStrength + pulseAdded;

    gradePass.uniforms.uTime.value = appRef.gTime;
    syncLightingAndShadows(appRef);
  }

  function renderFrame() {
    syncLightingAndShadows(App);

    const dofWanted = dofTierEnabled && (App.state === 'title' || App.Dialog !== null);
    if (dofWanted && bokehAperture < 0.05) bokehAperture = App.state === 'title' ? 0.20 : 0.16;
    bokehPass.enabled = dofWanted && bokehAperture > 0.005;
    if (bokehPass.enabled) {
      const u = bokehPass.uniforms;
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uInvAspect.value = H / Math.max(1, W);
      u.uAperture.value = bokehAperture;
      if (App.state === 'title') {
        u.uFocusDist.value = App.titleFocusDist || 17.0;
        u.uFocusRange.value = 7.5;
        u.uBlurFalloff.value = 30.0;
      } else {
        u.uFocusDist.value = App.dialogFocusDist || 11.5;
        u.uFocusRange.value = 4.2;
        u.uBlurFalloff.value = 22.0;
      }
    }

    composer.render();

    const info = renderer.info;
    App.debug.calls = info.render.calls;
    App.debug.tris = info.render.triangles;
    App.debug.geos = info.memory.geometries;
    App.debug.tex = info.memory.textures;
    renderer.info.reset();
  }

  function getSize() {
    return { W, H, DPR };
  }

  const engine = {
    renderer, scene, camera, hudCtx, getSize,
    sunDirVec, sunLight, hemiLight,
    setQuality, loadQualityPref, pulseBloom, updateEngine, renderFrame
  };

  App.engine = engine;
  App.renderer = renderer;
  App.scene = scene;
  App.camera = camera;
  App.setQuality = setQuality;

  return engine;
}
