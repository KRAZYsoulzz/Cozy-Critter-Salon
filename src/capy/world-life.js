// ============================================================================
// OPEN-WORLD LIFE: GROUND DRESSING, WIND-RIBBON SLIPSTREAMS, SPARKLE SURPRISES,
// ROAMING AMBIENT WILDLIFE, HORIZON TREELINES & COZY YUZU LEAF GLIDER
// ============================================================================
import * as THREE from 'three';
import {
  TAU, clamp, lerp, dist2, seeded, WATER_Y, BIOME_DEFS, WORLD_LAYOUT, isNearTravelRing
} from './config.js';
import { samplePathMask } from './continent.js';
import { SFX } from './audio.js';
import { burst3D, spawnParticle3D } from './world.js';
import { mountInstancedWorldProp, loadWorldAsset } from './world-glb.js';

const _texLoader = new THREE.TextureLoader();
const _dummy = new THREE.Object3D();
const _col = new THREE.Color();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();

// 7 Scenic Wind-Ribbon Slipstreams connecting biomes across wide open spaces!
const WIND_RIBBON_ROUTES = [
  {
    id: 'hub_meadow',
    col: '#80ffdb',
    pts: [[-66, 8], [-115, 16], [-168, 18], [-218, 15]]
  },
  {
    id: 'hub_lagoon',
    col: '#ffd166',
    pts: [[68, 6], [122, 4], [174, -2], [216, -8]]
  },
  {
    id: 'hub_marsh',
    col: '#c77dff',
    pts: [[2, 74], [-4, 128], [-10, 178], [-14, 214]]
  },
  {
    id: 'meadow_forest',
    col: '#95f2d9',
    pts: [[-395, -52], [-485, -96], [-578, -138], [-662, -168]]
  },
  {
    id: 'meadow_hills',
    col: '#ffb3c6',
    pts: [[-388, 138], [-486, 255], [-592, 376], [-692, 478]]
  },
  {
    id: 'marsh_canyon',
    col: '#ffd6a5',
    pts: [[-18, 392], [-24, 495], [-34, 595], [-44, 686]]
  },
  {
    id: 'peaks_slalom',
    col: '#a8e6ff',
    pts: [[772, -742], [734, -674], [696, -610], [664, -548]]
  }
];

function isClearSpot(x, z, app) {
  const y = app.terrainY(x, z);
  if (y < WATER_Y + 0.55) return false;
  if (Math.hypot(x, z) < 38) return false; // keep central Hub Onsen plaza crisp
  if (isNearTravelRing(x, z, 2.5)) return false; // never block or clip any travel ring or launch pad
  const cp = WORLD_LAYOUT.CARNIVAL_PLAZA;
  if (cp && x >= cp.minX - 6 && x <= cp.maxX + 6 && z >= cp.minZ - 6 && z <= cp.maxZ + 6) return false;
  if (samplePathMask(x, z) > 0.24) return false;
  for (const b of BIOME_DEFS) {
    if (b.waystone && dist2(x, z, b.waystone[0], b.waystone[1]) < 9.5) return false;
    if (b.questBoard && dist2(x, z, b.questBoard[0], b.questBoard[1]) < 9.5) return false;
  }
  return true;
}

function scatterBiomeDressing(scene, app, skipMeshes) {
  const rng = seeded(20261208);

  const wildflowers = [];
  const fallenLogs = [];
  const beachDrift = [];
  const caveShrooms = [];
  const snowdrifts = [];
  const ridgePines = [];
  const ridgeSakuras = [];
  const ridgeCanyons = [];
  const surpriseSpots = [];
  const extraBounceCaps = [];

  // Scatter rich biome-specific ground cover across all 11 biomes so open spaces feel storybook-lush!
  const scatter = (cx, cz, rx, rz, count, target, minS, maxS, opts = {}) => {
    let added = 0, tries = 0;
    while (added < count && tries < count * 8) {
      tries++;
      const a = rng() * TAU;
      const rad = Math.sqrt(rng());
      const x = cx + Math.cos(a) * rx * rad;
      const z = cz + Math.sin(a) * rz * rad;
      if (!opts.allowRoad && !isClearSpot(x, z, app)) continue;
      if (opts.allowRoad) {
        const y0 = app.terrainY(x, z);
        if (y0 < WATER_Y + 0.45) continue;
      }
      if (opts.biomeMatch) {
        const bm = app.biomeAt ? app.biomeAt(x, z) : '';
        if (Array.isArray(opts.biomeMatch) ? !opts.biomeMatch.includes(bm) : bm !== opts.biomeMatch) continue;
      }
      const y = app.terrainY(x, z);
      target.push({
        x, y: y - (opts.sink ?? 0.08), z,
        yaw: rng() * TAU,
        s: minS + rng() * (maxS - minS)
      });
      added++;
    }
  };

  // 1. Wildflower & Clover Beds (kills bare grass lawns across Hub outskirts, Meadow, Hills, Forest, Canyon!)
  scatter(0, 0, 140, 140, 26, wildflowers, 0.9, 1.55, { biomeMatch: 'hub' });
  scatter(-340, -10, 195, 165, 68, wildflowers, 0.95, 1.7, { biomeMatch: 'meadow' });
  scatter(-760, 560, 235, 215, 76, wildflowers, 1.0, 1.85, { biomeMatch: 'hills' });
  scatter(-780, -240, 230, 190, 52, wildflowers, 0.9, 1.5, { biomeMatch: 'forest' });
  scatter(-10, 760, 210, 170, 58, wildflowers, 0.95, 1.65, { biomeMatch: 'canyon' });

  // 2. Mossy Fallen Logs (natural sculptural anchors in Forest, Canyon, Meadow & Hills)
  scatter(-780, -240, 220, 185, 32, fallenLogs, 0.92, 1.38, { biomeMatch: 'forest', sink: 0.14 });
  scatter(-10, 760, 195, 155, 18, fallenLogs, 0.88, 1.25, { biomeMatch: 'canyon', sink: 0.14 });
  scatter(-340, -10, 180, 150, 14, fallenLogs, 0.82, 1.15, { biomeMatch: 'meadow', sink: 0.14 });
  scatter(-760, 560, 215, 195, 14, fallenLogs, 0.85, 1.18, { biomeMatch: 'hills', sink: 0.14 });

  // 3. Coastal Driftwood, Starfish & Scallop Shells (Lagoon & Carnival Pier islands!)
  scatter(340, 20, 195, 165, 58, beachDrift, 0.85, 1.45, { biomeMatch: 'lagoon', sink: 0.06 });
  scatter(780, 380, 220, 185, 28, beachDrift, 0.85, 1.35, { biomeMatch: 'boardwalk', sink: 0.06 });

  // 4. Bioluminescent Cavern Mushroom & Crystal Clusters (Cavern, Grotto, Marsh!)
  scatter(0, -320, 145, 130, 42, caveShrooms, 0.88, 1.48, { biomeMatch: 'cavern', sink: 0.10 });
  scatter(-16, -740, 175, 155, 52, caveShrooms, 0.95, 1.65, { biomeMatch: 'grotto', sink: 0.10 });
  scatter(0, 310, 165, 145, 34, caveShrooms, 0.82, 1.32, { biomeMatch: 'marsh', sink: 0.10 });

  // 5. Wind-Carved Alpine Snowdrifts & Frost Rocks (Cloudberry Alpine Peaks!)
  scatter(740, -640, 240, 215, 88, snowdrifts, 0.95, 1.75, { biomeMatch: 'peaks', sink: 0.18 });

  // 6. Horizon Ridge Treelines (kills bald smooth green hills on Windmill Hills, Canyon & Meadow skylines!)
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const x = lerp(-1020, -470, t) + (rng() - 0.5) * 35;
    const z = 740 + Math.sin(t * Math.PI) * 145 + (rng() - 0.5) * 45;
    const y = app.terrainY(x, z);
    if (y > WATER_Y + 2.0) {
      ridgeSakuras.push({ x, y: y - 0.25, z, yaw: rng() * TAU, s: 1.35 + rng() * 0.75 });
    }
  }
  for (let i = 0; i < 36; i++) {
    const t = i / 35;
    const x = lerp(-240, 220, t) + (rng() - 0.5) * 26;
    const z = 885 + Math.sin(t * Math.PI) * 65 + (rng() - 0.5) * 35;
    const y = app.terrainY(x, z);
    if (y > WATER_Y + 1.5) {
      ridgeCanyons.push({ x, y: y - 0.2, z, yaw: rng() * TAU, s: 1.4 + rng() * 0.8 });
    }
  }
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const x = 560 + t * 440 + (rng() - 0.5) * 30;
    const z = -885 + (rng() - 0.5) * 55;
    const y = app.terrainY(x, z);
    if (y > WATER_Y + 2.0) {
      ridgePines.push({ x, y: y - 0.3, z, yaw: rng() * TAU, s: 1.65 + rng() * 0.85 });
    }
  }

  // Mount all dressing props as ultra-fast instanced meshes (1 draw call each!)
  mountInstancedWorldProp(scene, 'prop_wildflower_patch', wildflowers, {
    castShadow: false, receiveShadow: true, windSway: 0.03, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_fallen_log', fallenLogs, {
    castShadow: true, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_beach_driftwood', beachDrift, {
    castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_cave_shroom_cluster', caveShrooms, {
    castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_alpine_snowdrift', snowdrifts, {
    castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_sakura_tree', ridgeSakuras, {
    castShadow: false, receiveShadow: true, windSway: 0.04, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_mushroom', ridgeCanyons, {
    castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });
  mountInstancedWorldProp(scene, 'prop_snow_pine', ridgePines, {
    castShadow: false, receiveShadow: true, windSway: 0.03, skipBucket: skipMeshes, skipReflection: true
  });

  // 6B. Soft Road-Edge Moss, Cobbles & Fallen Blossoms blending flagstone paths naturally into grass!
  const pathEdges = [];
  const roadZones = [
    [0, 0, 130], [-250, 10, 190], [-740, -190, 180], [-740, 520, 195], [-20, 740, 170]
  ];
  for (const [rcx, rcz, rrad] of roadZones) {
    let peAdded = 0, peTries = 0;
    while (peAdded < 36 && peTries < 450) {
      peTries++;
      const a = rng() * TAU;
      const rr = (rcx === 0 && rcz === 0 ? 28 : 12) + rng() * rrad;
      const x = rcx + Math.cos(a) * rr;
      const z = rcz + Math.sin(a) * rr;
      const pm = samplePathMask(x, z);
      if (pm < 0.10 || pm > 0.34) continue; // exact stone-road border!
      const y = app.terrainY(x, z);
      if (y < WATER_Y + 0.55) continue;
      pathEdges.push({ x, y: y - 0.02, z, yaw: rng() * TAU, s: 0.85 + rng() * 0.55 });
      peAdded++;
    }
  }
  mountInstancedWorldProp(scene, 'prop_path_edge', pathEdges, {
    castShadow: false, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });

  // 7. Playful Extra Bounce-Mushroom Stepping Courses across open meadows/hills/canyon (18!)
  const bounceCoords = [
    [-168, -42], [-186, -54], [-204, -64],
    [-642, 468], [-664, 488], [-686, 512],
    [-812, 565], [-834, 588], [-856, 612],
    [-64, 668], [-48, 692], [-32, 718],
    [-695, -245], [-718, -264], [-742, -282],
    [168, 52], [188, 66], [208, 78]
  ];
  for (const [bx, bz] of bounceCoords) {
    const by = app.terrainY(bx, bz);
    if (by < WATER_Y + 0.35) continue;
    extraBounceCaps.push({ x: bx, y: by - 0.06, z: bz, yaw: rng() * TAU, s: 0.88 });
    app.Collision?.registerStatic?.({
      kind: 'circle', x: bx, z: bz, r: 1.85,
      baseY: by - 0.3, topY: by + 1.55,
      jumpable: true, bounceVy: 19.5, camBlock: false, tag: 'open_bounce_cap'
    });
  }
  mountInstancedWorldProp(scene, 'prop_bounce_mushroom', extraBounceCaps, {
    castShadow: true, receiveShadow: true, skipBucket: skipMeshes, skipReflection: true
  });

  // 8. Pop-Up "Sparkle Surprises" (44 interactive shimmering treasure/clover mounds across open fields!)
  for (const b of BIOME_DEFS) {
    const [cx, cz] = b.center;
    const spread = b.id === 'hub' ? 115 : 190;
    const perBiome = b.id === 'hub' ? 3 : 4;
    let added = 0, tries = 0;
    while (added < perBiome && tries < 60) {
      tries++;
      const a = rng() * TAU;
      const r = 38 + rng() * spread;
      const sx = cx + Math.cos(a) * r;
      const sz = cz + Math.sin(a) * r;
      if (!isClearSpot(sx, sz, app)) continue;
      if (surpriseSpots.some(s => dist2(s.x, s.z, sx, sz) < 34)) continue;
      surpriseSpots.push({
        x: sx, y: app.terrainY(sx, sz), z: sz,
        biome: b.id, col: b.accent || '#ffd166',
        phase: rng() * TAU, cooldown: 0, bounceT: 0
      });
      added++;
    }
  }

  return { surpriseSpots };
}

function buildWindRibbons(scene, app, skipMeshes) {
  const tex = _texLoader.load('./assets/capy/textures/wind_ribbon.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;

  const ribbonTimeUniform = { value: 0 };
  const ribbons = [];

  for (const route of WIND_RIBBON_ROUTES) {
    const ctrlPts = route.pts.map(([x, z]) => {
      const y = Math.max(app.terrainY(x, z), WATER_Y) + 1.45;
      return new THREE.Vector3(x, y, z);
    });
    const curve = new THREE.CatmullRomCurve3(ctrlPts, false, 'catmullrom', 0.45);
    const totalLen = curve.getLength();
    const segs = Math.max(36, Math.round(totalLen / 3.8));
    const halfW = 2.65;

    // Dual-strip crossed luminous wind ribbon (broad horizontal surf stream + upright waving breeze crest!)
    const positions = new Float32Array((segs + 1) * 4 * 3);
    const uvs = new Float32Array((segs + 1) * 4 * 2);
    const indices = [];
    const samples = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = curve.getPoint(u);
      const t = curve.getTangent(u).normalize();
      const gy = Math.max(app.terrainY(p.x, p.z), WATER_Y) + 1.55 + Math.sin(u * Math.PI) * 0.52;
      p.y = gy;
      const rx = -t.z, rz = t.x;
      const rLen = Math.hypot(rx, rz) || 1;
      const nx = rx / rLen, nz = rz / rLen;

      const vi = i * 4;
      // Strip 1: broad horizontal flowing wind stream
      positions[vi * 3] = p.x - nx * halfW;
      positions[vi * 3 + 1] = p.y - 0.14;
      positions[vi * 3 + 2] = p.z - nz * halfW;

      positions[(vi + 1) * 3] = p.x + nx * halfW;
      positions[(vi + 1) * 3 + 1] = p.y + 0.14;
      positions[(vi + 1) * 3 + 2] = p.z + nz * halfW;

      // Strip 2: upright billowing translucent wind veil so ribbon reads boldly from low ground camera!
      positions[(vi + 2) * 3] = p.x;
      positions[(vi + 2) * 3 + 1] = p.y - 0.95;
      positions[(vi + 2) * 3 + 2] = p.z;

      positions[(vi + 3) * 3] = p.x;
      positions[(vi + 3) * 3 + 1] = p.y + 1.55;
      positions[(vi + 3) * 3 + 2] = p.z;

      const uTile = u * (totalLen / 20.0);
      uvs[vi * 2] = uTile; uvs[vi * 2 + 1] = 0;
      uvs[(vi + 1) * 2] = uTile; uvs[(vi + 1) * 2 + 1] = 1;
      uvs[(vi + 2) * 2] = uTile + 0.35; uvs[(vi + 2) * 2 + 1] = 0;
      uvs[(vi + 3) * 2] = uTile + 0.35; uvs[(vi + 3) * 2 + 1] = 1;

      if (i % 2 === 0) {
        samples.push({ x: p.x, y: p.y, z: p.z, tx: t.x, tz: t.z });
      }
      if (i < segs) {
        indices.push(vi, vi + 1, vi + 4, vi + 1, vi + 5, vi + 4);
        indices.push(vi + 2, vi + 3, vi + 6, vi + 3, vi + 7, vi + 6);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const tint = new THREE.Color(route.col);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uTime: ribbonTimeUniform,
        uTint: { value: tint },
        uTotalU: { value: totalLen / 20.0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(uv.x * 2.4 - uTime * 2.8) * 0.28;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uTint;
        uniform float uTotalU;
        varying vec2 vUv;
        void main() {
          float endFade = smoothstep(0.0, 0.35, vUv.x) * smoothstep(uTotalU, uTotalU - 0.35, vUv.x);
          vec2 sUv = vec2(fract(vUv.x - uTime * 0.62), vUv.y);
          vec3 texCol = texture2D(uMap, sUv).rgb;
          float lum = max(texCol.r, max(texCol.g, texCol.b));
          vec3 outCol = mix(texCol * 1.35, texCol * uTint * 1.85, 0.52);
          float alpha = clamp(lum * 1.55, 0.0, 0.94) * endFade;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(outCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    skipMeshes.push(mesh);
    ribbons.push({ ...route, mesh, samples });
  }

  return { ribbons, ribbonTimeUniform };
}

function buildSparkleSurprisesVisuals(scene, surpriseSpots, skipMeshes) {
  const count = surpriseSpots.length;
  // Painted clover-moss mound + shimmering floating 4-point star crystal above each surprise!
  const mossTex = _texLoader.load('./assets/capy/textures/moss_wildflower_diff.jpg');
  mossTex.colorSpace = THREE.SRGBColorSpace;
  const moundGeo = new THREE.SphereGeometry(0.95, 12, 8, 0, TAU, 0, Math.PI * 0.58);
  moundGeo.scale(1.18, 0.52, 1.18);
  const moundMat = new THREE.MeshStandardMaterial({
    map: mossTex,
    roughness: 0.82,
    metalness: 0.02
  });
  const moundInst = new THREE.InstancedMesh(moundGeo, moundMat, count);
  moundInst.receiveShadow = true;
  moundInst.frustumCulled = false;

  const gemGeo = new THREE.OctahedronGeometry(0.32, 0);
  gemGeo.scale(0.85, 1.35, 0.85);
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ffd166',
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.25
  });
  const gemInst = new THREE.InstancedMesh(gemGeo, gemMat, count);
  gemInst.frustumCulled = false;

  const ringGeo = new THREE.RingGeometry(0.85, 1.12, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffe66d', transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide
  });
  const ringInst = new THREE.InstancedMesh(ringGeo, ringMat, count);
  ringInst.frustumCulled = false;

  surpriseSpots.forEach((s, i) => {
    _col.set(s.col);
    gemInst.setColorAt(i, _col);
  });
  if (gemInst.instanceColor) gemInst.instanceColor.needsUpdate = true;

  scene.add(moundInst, gemInst, ringInst);
  skipMeshes.push(moundInst, gemInst, ringInst);
  return { moundInst, gemInst, ringInst };
}

function buildAmbientWildlife(scene, app, skipMeshes) {
  const rng = seeded(774199);
  const butterflyCount = 68;
  const wispCount = 56;

  // Sculpted double-wing butterfly card geometry (flaps in custom vertex shader, 1 draw call!)
  const leftW = new THREE.PlaneGeometry(0.32, 0.28);
  leftW.translate(-0.17, 0, 0);
  const rightW = new THREE.PlaneGeometry(0.32, 0.28);
  rightW.translate(0.17, 0, 0);
  // Combine into single BufferGeometry with wing sign in position.x
  const bPos = new Float32Array(12 * 3);
  const bUv = new Float32Array(12 * 2);
  const bIdx = [0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6];
  const copyP = (g, off) => {
    const p = g.attributes.position.array;
    const u = g.attributes.uv.array;
    bPos.set(p, off * 3);
    bUv.set(u, off * 2);
  };
  copyP(leftW, 0);
  copyP(rightW, 4);
  leftW.dispose(); rightW.dispose();
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos.subarray(0, 24), 3));
  bGeo.setAttribute('uv', new THREE.BufferAttribute(bUv.subarray(0, 16), 2));
  bGeo.setIndex(bIdx);
  bGeo.computeVertexNormals();

  const bTime = { value: 0 };
  const petalTex = _texLoader.load('./assets/capy/textures/lotus_petal_diff.jpg');
  petalTex.colorSpace = THREE.SRGBColorSpace;
  const bMat = new THREE.MeshBasicMaterial({
    map: petalTex,
    color: '#ffffff',
    side: THREE.DoubleSide
  });
  bMat.customProgramCacheKey = () => 'butterfly_flap_v1';
  bMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlyT = bTime;
    shader.vertexShader = `uniform float uFlyT;\n` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float side = sign(transformed.x);
       float flap = sin(uFlyT * 14.0 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5) * 0.85;
       float cF = cos(flap * side), sF = sin(flap * side);
       float rx = transformed.x * cF - transformed.y * 0.0;
       float ry = transformed.y + abs(transformed.x) * sin(flap) * 0.92;
       transformed.x = rx;
       transformed.y = ry;`
    );
  };

  const bInst = new THREE.InstancedMesh(bGeo, bMat, butterflyCount);
  bInst.frustumCulled = false;

  const bZones = [
    [0, 0, 110], [-340, -10, 165], [-760, 560, 200],
    [-780, -240, 190], [340, 20, 160], [-10, 760, 165]
  ];
  const bCols = ['#ffb3c6', '#ffd166', '#9bf6ff', '#e0aaff', '#fff3b0', '#80ffdb'];
  const butterflies = [];
  for (let i = 0; i < butterflyCount; i++) {
    const [zx, zz, zr] = bZones[i % bZones.length];
    const a = rng() * TAU;
    const rad = 14 + rng() * zr;
    const hx = zx + Math.cos(a) * rad;
    const hz = zz + Math.sin(a) * rad;
    const hy = Math.max(app.terrainY(hx, hz), WATER_Y) + 1.15 + rng() * 1.4;
    butterflies.push({
      hx, hy, hz, x: hx, y: hy, z: hz,
      orbitR: 2.2 + rng() * 4.5,
      spd: 0.7 + rng() * 0.9,
      phase: rng() * TAU,
      sc: 0.85 + rng() * 0.55,
      excitedT: 0
    });
    bInst.setColorAt(i, _col.set(bCols[i % bCols.length]));
  }
  if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;

  // Ambient Glowing Sprites / Snow-Wisps in Caves, Grotto, Marsh, Forest & Peaks (1 draw call!)
  const wGeo = new THREE.OctahedronGeometry(0.16, 0);
  const wMat = new THREE.MeshBasicMaterial({
    color: '#ffffff', transparent: true, opacity: 0.86
  });
  const wInst = new THREE.InstancedMesh(wGeo, wMat, wispCount);
  wInst.frustumCulled = false;
  const wZones = [
    [0, -320, 130, '#80ffdb'],
    [-16, -740, 160, '#d48cff'],
    [0, 310, 150, '#95f2d9'],
    [-780, -240, 190, '#ffe66d'],
    [740, -640, 210, '#caf0f8']
  ];
  const wisps = [];
  for (let i = 0; i < wispCount; i++) {
    const [zx, zz, zr, wcol] = wZones[i % wZones.length];
    const a = rng() * TAU;
    const rad = 16 + rng() * zr;
    const hx = zx + Math.cos(a) * rad;
    const hz = zz + Math.sin(a) * rad;
    const hy = Math.max(app.terrainY(hx, hz), WATER_Y) + 1.4 + rng() * 2.2;
    wisps.push({ hx, hy, hz, phase: rng() * TAU, spd: 0.6 + rng() * 0.8, orbitR: 2.5 + rng() * 4.0 });
    wInst.setColorAt(i, _col.set(wcol));
  }
  if (wInst.instanceColor) wInst.instanceColor.needsUpdate = true;

  scene.add(bInst, wInst);
  skipMeshes.push(bInst, wInst);
  return { bInst, butterflies, bTime, wInst, wisps };
}

function buildYuzuGliderMount(scene, skipMeshes) {
  const holder = new THREE.Group();
  holder.name = 'cozy_yuzu_glider';
  holder.visible = false;
  scene.add(holder);
  skipMeshes.push(holder);

  loadWorldAsset('prop_yuzu_glider').then(({ parts }) => {
    for (const part of parts) {
      const mat = part.mat.clone();
      mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(part.geo, mat);
      m.castShadow = true;
      holder.add(m);
    }
  }).catch(() => {});

  return { holder, openAmt: 0, wasGliding: false };
}

export function initWorldLife(scene, app) {
  const skipMeshes = [];
  const { surpriseSpots } = scatterBiomeDressing(scene, app, skipMeshes);
  const { ribbons, ribbonTimeUniform } = buildWindRibbons(scene, app, skipMeshes);
  const surprisesVis = buildSparkleSurprisesVisuals(scene, surpriseSpots, skipMeshes);
  const wildlife = buildAmbientWildlife(scene, app, skipMeshes);
  const glider = buildYuzuGliderMount(scene, skipMeshes);

  // Ellie the Dik-Dik's Unlock Quest ("Ellie's Sweet Clover Search") right west of Spa Town!
  const ELLIE_POS = { x: -116, z: -18 };
  const CLOVER_SPOTS = [
    { x: -102, z: -10 },
    { x: -128, z: -8 },
    { x: -120, z: -34 }
  ];
  const ellieGroup = new THREE.Group();
  const ellieRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.09, 8, 32).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.78, depthWrite: false })
  );
  ellieRing.position.set(ELLIE_POS.x, app.surfaceY(ELLIE_POS.x, ELLIE_POS.z) + 0.16, ELLIE_POS.z);
  ellieGroup.add(ellieRing);

  const cloverLeafGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const cloverLeafMat = new THREE.MeshStandardMaterial({ color: '#6ee090', emissive: '#38b000', emissiveIntensity: 0.34, roughness: 0.38 });
  const cloverCoreMat = new THREE.MeshStandardMaterial({ color: '#ffe57f', emissive: '#ffd166', emissiveIntensity: 0.55, roughness: 0.25 });
  const cloverMeshes = CLOVER_SPOTS.map((sp, ci) => {
    const cg = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      const lf = new THREE.Mesh(cloverLeafGeo, cloverLeafMat);
      lf.scale.set(1.0, 0.32, 1.0);
      lf.position.set(Math.cos(a) * 0.28, 0.42, Math.sin(a) * 0.28);
      cg.add(lf);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), cloverCoreMat);
    core.position.y = 0.72;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.045, 6, 20).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.75, depthWrite: false })
    );
    halo.position.y = 0.22;
    cg.add(core, halo);
    const cy = app.surfaceY(sp.x, sp.z);
    cg.position.set(sp.x, cy, sp.z);
    ellieGroup.add(cg);
    return { group: cg, baseY: cy, x: sp.x, z: sp.z, idx: ci };
  });
  scene.add(ellieGroup);
  skipMeshes.push(ellieGroup);

  function getElliePrompt(appRef) {
    const { G, P } = appRef;
    if (!G || G.squishies?.[12]) return null;
    const d = dist2(P.x, P.z, ELLIE_POS.x, ELLIE_POS.z);
    if (d > 5.8) return null;
    G.ellieQuest ??= { started: false, clovers: [false, false, false] };
    const got = (G.ellieQuest.clovers || []).filter(Boolean).length;
    const label = got >= 3 ? 'Give Sweet Clovers to Ellie!' : (G.ellieQuest.started ? `Talk to Ellie (${got}/3 Clovers)` : 'Meet Ellie the Dik-Dik');
    return { text: label, x: ELLIE_POS.x, y: appRef.surfaceY(ELLIE_POS.x, ELLIE_POS.z) + 2.0, z: ELLIE_POS.z, dist: d, _owner: 'ellie' };
  }

  function interactEllieQuest(appRef) {
    const { G, P } = appRef;
    if (!G || G.squishies?.[12]) return false;
    if (dist2(P.x, P.z, ELLIE_POS.x, ELLIE_POS.z) > 5.8) return false;
    G.ellieQuest ??= { started: false, clovers: [false, false, false] };
    const got = (G.ellieQuest.clovers || []).filter(Boolean).length;
    SFX.ui(true);
    if (got >= 3) {
      G.pearls = (G.pearls || 0) + 25;
      addJoy(appRef, 40);
      burst3D(ELLIE_POS.x, appRef.surfaceY(ELLIE_POS.x, ELLIE_POS.z) + 1.1, ELLIE_POS.z, '#ffd166', 24);
      burst3D(ELLIE_POS.x, appRef.surfaceY(ELLIE_POS.x, ELLIE_POS.z) + 1.3, ELLIE_POS.z, '#ff9ebb', 16);
      if (typeof appRef.rescueSquishy === 'function') {
        const prevForce = appRef._forceInstantRescue;
        appRef._forceInstantRescue = true;
        appRef.rescueSquishy(12, appRef);
        appRef._forceInstantRescue = prevForce;
      } else {
        G.squishies[12] = true;
        SFX.fanfare();
        appRef.saveGame?.();
      }
      appRef.Quests?.pushToast?.('Ellie the Dik-Dik Joined!', 'Play as Ellie in Mimi\'s Pocket Mirror & visit her in Spa Town! (+25 Gems)', '#ffd166', 4.5);
      return true;
    }
    G.ellieQuest.started = true;
    appRef.saveGame?.();
    const rem = 3 - got;
    const line = got === 0
      ? `Oh, hi there! I'm Ellie the Dik-Dik! I dropped my 3 glowing Sweet Clover Blossoms right around this meadow clearing. Could you help me gather them so I can come play in Spa Town with you?`
      : `Eep! You already found ${got} of my Sweet Clover Blossoms! Only ${rem} glowing clover${rem === 1 ? '' : 's'} left right around this clearing!`;
    appRef.say('Ellie', 'Velvet Meadow Dik-Dik', '#d8a47f', '#f4a261', line, 640);
    return true;
  }

  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(...skipMeshes);
  }

  let ribbonChimeCd = 0;
  let ribbonVfxCd = 0;
  let airCombo = 0;
  let airComboCd = 0;
  let radarCd = 0;
  let wasOnRibbon = false;
  let showerT = 0;

  function addJoy(appRef, pts = 15) {
    const G = appRef.G;
    if (!G) return;
    G.joyPoints = (Number(G.joyPoints) || 0) + pts;
    if (G.joyPoints >= 100) {
      G.joyPoints -= 100;
      G.pearls = (G.pearls || 0) + 8;
      showerT = 4.2;
      SFX.fanfare();
      const P = appRef.P;
      if (P) {
        burst3D(P.x, P.y + 1.6, P.z, '#ff8fab', 16);
        burst3D(P.x, P.y + 1.8, P.z, '#ffd166', 14);
        burst3D(P.x, P.y + 2.0, P.z, '#80ffdb', 12);
      }
      appRef.Quests?.pushToast?.('Rainbow Petal Shower!', 'Full Cozy Joy! +8 Bonus Sparkle Pearls!', '#ffd166', 3.6);
      appRef.saveGame?.();
    }
  }

  function addAirCombo(appRef, label = 'Sky Hop') {
    if (airComboCd > 0) return;
    airComboCd = 0.42;
    airCombo = Math.min(9, airCombo + 1);
    SFX.pearl(Math.min(7, airCombo));
    if (airCombo >= 2) {
      const P = appRef.P;
      if (P) burst3D(P.x, P.y + 1.0, P.z, '#80ffdb', 10);
      appRef.Quests?.pushToast?.(`${label} Combo x${airCombo}!`, 'Keep chaining bounces, ribbons & rings!', '#80ffdb', 1.8);
    }
  }

  function onPlayerLand(appRef) {
    if (airCombo >= 2) {
      const bonus = Math.min(12, airCombo * 2);
      appRef.G.pearls = (appRef.G.pearls || 0) + bonus;
      addJoy(appRef, airCombo * 8);
      const P = appRef.P;
      if (P) burst3D(P.x, P.y + 0.8, P.z, '#ffd166', 14);
      SFX.glam();
      appRef.Quests?.pushToast?.(`Sky Combo x${airCombo} Landed!`, `+${bonus} Bonus Sparkle Pearls!`, '#ffd166', 2.4);
    }
    airCombo = 0;
  }

  function triggerSurprise(s, appRef) {
    if (s.cooldown > 0) return false;
    s.cooldown = 85.0;
    s.bounceT = 0.65;
    appRef.G.pearls += 3;
    appRef.Quests?.awardXp?.(12, 'surprise');
    addJoy(appRef, 22);
    SFX.pearl(4);
    SFX.glam();
    burst3D(s.x, s.y + 0.9, s.z, s.col, 16);
    burst3D(s.x, s.y + 1.2, s.z, '#ffd166', 10);
    appRef.engine?.pulseBloom?.(0.14, 0.28);
    appRef.Quests?.pushToast?.('Sparkle Surprise!', '+3 Pearls & +12 XP discovered in the wild!', s.col, 2.4);
    return true;
  }

  function popSurprisesNear(x, z, radius, appRef) {
    let popped = false;
    for (const s of surpriseSpots) {
      if (s.cooldown <= 0 && dist2(x, z, s.x, s.z) <= radius) {
        if (triggerSurprise(s, appRef)) popped = true;
      }
    }
    return popped;
  }

  function update(dt, t, appRef) {
    const { P } = appRef;
    ribbonTimeUniform.value = t;
    wildlife.bTime.value = t;
    ribbonChimeCd = Math.max(0, ribbonChimeCd - dt);
    ribbonVfxCd = Math.max(0, ribbonVfxCd - dt);
    airComboCd = Math.max(0, airComboCd - dt);
    radarCd = Math.max(0, radarCd - dt);

    // Rainbow Petal Shower particle celebration when Cozy Joy hits 100!
    if (showerT > 0 && P) {
      showerT = Math.max(0, showerT - dt);
      if (Math.random() < dt * 24) {
        const cols = ['#ff8fab', '#ffd166', '#80ffdb', '#c77dff', '#9bf6ff'];
        spawnParticle3D(
          P.x + (Math.random() - 0.5) * 9, P.y + 5.5 + Math.random() * 2.5, P.z + (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 1.4, -1.6 - Math.random() * 1.2, (Math.random() - 0.5) * 1.4,
          cols[Math.floor(Math.random() * cols.length)], 1.2
        );
      }
    }

    // 1. Wind-Ribbon Slipstream Boost Check (glides Capy smoothly along open-world breeze currents!)
    let onRibbon = false;
    if (appRef.state === 'play' && P && !appRef.Dialog && !appRef.Capture?.isActive?.()) {
      for (const rb of ribbons) {
        for (let i = 0; i < rb.samples.length; i++) {
          const sp = rb.samples[i];
          const d = dist2(P.x, P.z, sp.x, sp.z);
          if (d < 3.4 && Math.abs(P.y - sp.y) < 3.2) {
            onRibbon = true;
            // Align glide direction with whichever way Capy is heading along the ribbon (bidirectional!)
            const curDir = P.spd > 1.0 ? (P.vx * sp.tx + P.vz * sp.tz) : (Math.cos(P.ang) * sp.tx + Math.sin(P.ang) * sp.tz);
            const sgn = curDir >= -0.05 ? 1 : -1;
            const targetSpd = 24.5;
            P.vx = lerp(P.vx, sp.tx * sgn * targetSpd, clamp(dt * 4.8, 0, 1));
            P.vz = lerp(P.vz, sp.tz * sgn * targetSpd, clamp(dt * 4.8, 0, 1));
            P.speedBoostT = Math.max(P.speedBoostT || 0, 0.35);
            if (ribbonChimeCd <= 0) {
              ribbonChimeCd = 1.65;
              SFX.tone(660, 0.14, 'sine', 0.12, 880);
            }
            if (ribbonVfxCd <= 0) {
              ribbonVfxCd = 0.08;
              spawnParticle3D(P.x, P.y + 0.65, P.z, -sp.tx * sgn * 2.5, 1.1, -sp.tz * sgn * 2.5, rb.col, 0.45);
            }
            break;
          }
        }
        if (onRibbon) break;
      }
    }
    if (onRibbon && !wasOnRibbon) addAirCombo(appRef, 'Wind Surf');
    wasOnRibbon = onRibbon;
    P.onWindRibbon = onRibbon;

    // Sparkle Radar Ping when Capy Sings: hints nearest hidden Sparkle Surprise within 135m!
    if ((P.singT || 0) > 0.35 && radarCd <= 0 && appRef.state === 'play') {
      radarCd = 5.5;
      let near = null, nearD = 135;
      for (const s of surpriseSpots) {
        if (s.cooldown > 0) continue;
        const d = dist2(P.x, P.z, s.x, s.z);
        if (d > 6 && d < nearD) { nearD = d; near = s; }
      }
      if (near) {
        const ang = Math.atan2(near.x - P.x, -(near.z - P.z));
        const dirs = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
        const dir = dirs[Math.round(((ang + TAU) % TAU) / (TAU / 8)) % 8];
        appRef.Quests?.pushToast?.('Sparkle Radar Chime!', `Hidden Sparkle Surprise ~${Math.round(nearD)}m ${dir}!`, '#ffd166', 2.8);
      }
    }

    // 2. Pop-Up Sparkle Surprises animation & auto-pop on dash/sing/touch!
    const singing = (P.singT || 0) > 0.05;
    const dashing = (P.slideT || 0) > 0.05 || Boolean(P.slamming);
    for (let i = 0; i < surpriseSpots.length; i++) {
      const s = surpriseSpots[i];
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
      if (s.bounceT > 0) s.bounceT = Math.max(0, s.bounceT - dt);

      const ready = s.cooldown <= 0;
      if (ready && appRef.state === 'play') {
        const d = dist2(P.x, P.z, s.x, s.z);
        if (d < 2.25 || (d < 3.6 && dashing) || (d < 8.5 && singing)) {
          triggerSurprise(s, appRef);
        }
      }

      // Wiggle gently when ready so Lilah spots the shaking clover surprise from afar!
      const wiggle = ready ? Math.sin(t * 7.5 + s.phase) * (Math.sin(t * 1.4 + s.phase) > 0.55 ? 0.12 : 0.02) : 0;
      const scM = ready ? 1.0 + wiggle * 0.5 : 0.42;
      _dummy.position.set(s.x, s.y - 0.04, s.z);
      _dummy.rotation.set(0, s.phase + wiggle, wiggle * 0.7);
      _dummy.scale.set(scM, ready ? 1.0 - wiggle * 0.4 : 0.25, scM);
      _dummy.updateMatrix();
      surprisesVis.moundInst.setMatrixAt(i, _dummy.matrix);

      if (ready) {
        _dummy.position.set(s.x, s.y + 1.05 + Math.sin(t * 3.4 + s.phase) * 0.22, s.z);
        _dummy.rotation.set(0, t * 2.2 + s.phase, 0);
        _dummy.scale.setScalar(1.0);
      } else {
        _dummy.position.set(s.x, -999, s.z);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      surprisesVis.gemInst.setMatrixAt(i, _dummy.matrix);

      if (ready) {
        const pulse = 0.92 + Math.sin(t * 3.8 + s.phase) * 0.14;
        _dummy.position.set(s.x, s.y + 0.09, s.z);
        _dummy.rotation.set(0, t * 0.9, 0);
        _dummy.scale.setScalar(pulse);
      } else {
        _dummy.position.set(s.x, -999, s.z);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      surprisesVis.ringInst.setMatrixAt(i, _dummy.matrix);
    }
    surprisesVis.moundInst.instanceMatrix.needsUpdate = true;
    surprisesVis.gemInst.instanceMatrix.needsUpdate = true;
    surprisesVis.ringInst.instanceMatrix.needsUpdate = true;

    // 3. Ambient Butterflies & Glowing Sprites (react joyfully when Capy approaches or Sings!)
    for (let i = 0; i < wildlife.butterflies.length; i++) {
      const bf = wildlife.butterflies[i];
      if (singing && dist2(P.x, P.z, bf.x, bf.z) < 16) bf.excitedT = 3.2;
      if (bf.excitedT > 0) bf.excitedT = Math.max(0, bf.excitedT - dt);
      const ang = t * bf.spd * (bf.excitedT > 0 ? 2.2 : 1.0) + bf.phase;
      const cx = bf.excitedT > 0 ? lerp(bf.hx, P.x, 0.55) : bf.hx;
      const cz = bf.excitedT > 0 ? lerp(bf.hz, P.z, 0.55) : bf.hz;
      const rad = bf.excitedT > 0 ? 2.4 : bf.orbitR;
      const nx = cx + Math.cos(ang) * rad;
      const nz = cz + Math.sin(ang * 1.3) * rad;
      const ny = bf.hy + Math.sin(t * 2.6 + bf.phase) * 0.55 + (bf.excitedT > 0 ? 0.65 : 0);
      const yaw = Math.atan2(nx - bf.x, nz - bf.z);
      bf.x = lerp(bf.x, nx, clamp(dt * 3.5, 0, 1));
      bf.y = lerp(bf.y, ny, clamp(dt * 3.5, 0, 1));
      bf.z = lerp(bf.z, nz, clamp(dt * 3.5, 0, 1));
      _dummy.position.set(bf.x, bf.y, bf.z);
      _dummy.rotation.set(0.28, yaw, 0);
      _dummy.scale.setScalar(bf.sc);
      _dummy.updateMatrix();
      wildlife.bInst.setMatrixAt(i, _dummy.matrix);
    }
    wildlife.bInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wildlife.wisps.length; i++) {
      const w = wildlife.wisps[i];
      const a = t * w.spd + w.phase;
      const wx = w.hx + Math.cos(a) * w.orbitR;
      const wz = w.hz + Math.sin(a * 0.85) * w.orbitR;
      const wy = w.hy + Math.sin(t * 2.2 + w.phase) * 0.65;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(t * 1.4, t * 1.9 + w.phase, 0);
      _dummy.scale.setScalar(0.85 + Math.sin(t * 4.5 + w.phase) * 0.25);
      _dummy.updateMatrix();
      wildlife.wInst.setMatrixAt(i, _dummy.matrix);
    }
    wildlife.wInst.instanceMatrix.needsUpdate = true;

    // 4. Cozy Yuzu Leaf Glider visual animation (smoothly unfolds over Capy when gliding!)
    const activeGlide = Boolean(P.gliding && appRef.state === 'play');
    if (activeGlide && !glider.wasGliding) {
      SFX.tone(520, 0.14, 'triangle', 0.14, 780);
      burst3D(P.x, P.y + 1.8, P.z, '#80ed99', 8);
    }
    glider.wasGliding = activeGlide;
    glider.openAmt = lerp(glider.openAmt, activeGlide ? 1 : 0, clamp(dt * 18, 0, 1));
    if (glider.openAmt > 0.03) {
      glider.holder.visible = true;
      glider.holder.position.set(P.x, P.y + 1.54 + (P.stepSmoothY || 0), P.z);
      // Capy faces +X at P.ang = 0; glider flies toward glTF +Z so rotate by PI/2 - P.ang!
      glider.holder.rotation.set(
        -0.10 + Math.sin(t * 5.0) * 0.04,
        Math.PI / 2 - (P.ang || 0),
        clamp(-(P.turnRate || 0) * 0.09, -0.26, 0.26)
      );
      const s = 0.25 + glider.openAmt * 0.78;
      glider.holder.scale.set(s, s, s);
    } else {
      glider.holder.visible = false;
    }

    // 5. Ellie the Dik-Dik's Sweet Clover Unlock Quest
    const G = appRef.G;
    const ellieUnlocked = Boolean(G?.squishies?.[12]);
    ellieGroup.visible = !ellieUnlocked && dist2(P.x, P.z, ELLIE_POS.x, ELLIE_POS.z) < 160;
    if (ellieGroup.visible) {
      G.ellieQuest ??= { started: false, clovers: [false, false, false] };
      const pulse = 1 + Math.sin(t * 3.4) * 0.10;
      ellieRing.scale.set(pulse, pulse, 1);
      ellieRing.rotation.z = t * 0.9;
      for (let i = 0; i < cloverMeshes.length; i++) {
        const cm = cloverMeshes[i];
        const collected = Boolean(G.ellieQuest.clovers?.[i]);
        cm.group.visible = !collected;
        if (!collected) {
          cm.group.position.y = cm.baseY + Math.sin(t * 2.8 + i * 1.4) * 0.14;
          cm.group.rotation.y = t * 1.5 + i;
          if (appRef.state === 'play' && dist2(P.x, P.z, cm.x, cm.z) < 2.6) {
            G.ellieQuest.clovers[i] = true;
            G.ellieQuest.started = true;
            G.pearls = (G.pearls || 0) + 5;
            addJoy(appRef, 12);
            const gotNow = G.ellieQuest.clovers.filter(Boolean).length;
            SFX.pearl(gotNow + 2);
            burst3D(cm.x, cm.baseY + 0.8, cm.z, '#80ed99', 14);
            burst3D(cm.x, cm.baseY + 0.9, cm.z, '#ffd166', 10);
            appRef.saveGame?.();
            appRef.Quests?.pushToast?.(
              `Sweet Clover ${gotNow}/3 Found!`,
              gotNow >= 3 ? 'Bring them back to Ellie the Dik-Dik!' : 'Look around Ellie\'s meadow clearing for more!',
              '#80ed99', 3.0
            );
          }
        }
      }
    }
  }

  const api = { update, popSurprisesNear, addAirCombo, onPlayerLand, addJoy, getElliePrompt, interactEllieQuest, surpriseSpots, ribbons };
  app.WorldLife = api;
  return api;
}
