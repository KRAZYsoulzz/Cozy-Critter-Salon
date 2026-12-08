// ============================================================================
// PIXAR 3D WORLD GLB INSTANCER & HERO LANDMARK LOADER
// Loads sculpted, WebP-textured .glb props from ./assets/capy/models/world/
// and mounts them as GPU-instanced meshes (1 draw call per prop type) or hero
// landmarks, seamlessly hiding old procedural blob fallbacks!
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

const _loader = new GLTFLoader();
const _texLoader = new THREE.TextureLoader();
const _assetCache = new Map();
const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();
let _hydrangeaBushAsset = null;
let _picnicQuiltAsset = null;

function getPicnicQuiltAsset() {
  if (_picnicQuiltAsset) return _picnicQuiltAsset;
  const tex = _texLoader.load('./assets/capy/textures/picnic_quilt.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.25);
  tex.anisotropy = 4;
  const geo = new THREE.BoxGeometry(3.26, 0.052, 2.66);
  geo.translate(0, 0.084, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.55
  });
  _picnicQuiltAsset = { geo, mat };
  return _picnicQuiltAsset;
}

export const worldWindUniform = { value: 0 };

export function updateWorldGlbTime(t) {
  worldWindUniform.value = t;
}

function tuneWorldMaterial(origMat, opts = {}) {
  const mat = origMat.clone();
  if (mat.roughnessMap) {
    // Respect Cycles-baked PBR roughness map cleanly (multiply by 1.0 so matte textures stay matte!)
    mat.roughness = opts.roughness ?? 1.0;
    mat.metalness = opts.metalness ?? (mat.metalness ?? 0.04);
  } else if (mat.map) {
    mat.metalness = opts.metalness ?? 0.03;
    mat.roughness = opts.roughness ?? 0.82;
  } else {
    if (opts.metalness !== undefined) mat.metalness = opts.metalness;
    if (opts.roughness !== undefined) mat.roughness = opts.roughness;
  }
  // Kill any accidental plastic clearcoat shine on world props
  if ('clearcoat' in mat) mat.clearcoat = 0;
  mat.envMapIntensity = opts.envMapIntensity ?? 0.72;
  if (opts.emissive && (!mat.emissiveMap) && (!mat.emissive || mat.emissive.getHex() === 0)) {
    mat.emissive = new THREE.Color(opts.emissive);
    mat.emissiveIntensity = opts.emissiveIntensity ?? 0.14;
  }
  const sway = opts.windSway || 0;
  const rimStr = opts.rimStrength ?? 0.14;
  const key = `pixar_world_v1_s${sway}_r${rimStr}`;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWorldWindT = worldWindUniform;
    if (sway > 0) {
      shader.vertexShader = `uniform float uWorldWindT;\n` + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wpSway = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           wpSway = instanceMatrix * wpSway;
         #endif
         wpSway = modelMatrix * wpSway;
         float hFac = smoothstep(0.6, 5.2, position.y);
         transformed.x += sin(uWorldWindT * 1.45 + wpSway.x * 0.19 + wpSway.z * 0.15) * ${(sway).toFixed(4)} * hFac;
         transformed.z += cos(uWorldWindT * 1.25 + wpSway.z * 0.17 - wpSway.x * 0.11) * ${(sway * 0.7).toFixed(4)} * hFac;`
      );
    }
    if (rimStr > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 vRimW = normalize( vViewPosition );
         float fRimW = pow( 1.0 - max( dot( normalize( normal ), vRimW ), 0.0 ), 3.0 );
         gl_FragColor.rgb += diffuseColor.rgb * vec3( 1.06, 0.96, 0.86 ) * fRimW * ${rimStr.toFixed(3)};
         #include <dithering_fragment>`
      );
    }
  };
  return mat;
}

export function loadWorldAsset(id) {
  if (_assetCache.has(id)) return _assetCache.get(id);
  const url = `./assets/capy/models/world/${id}.glb`;
  const p = new Promise((resolve, reject) => {
    _loader.load(url, (gltf) => {
      const parts = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const geo = obj.geometry.clone();
        geo.applyMatrix4(obj.matrixWorld);
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        parts.push({ geo, mat });
      });
      if (!parts.length) reject(new Error(`No mesh in ${url}`));
      else resolve({ scene: gltf.scene, parts });
    }, undefined, reject);
  });
  _assetCache.set(id, p);
  return p;
}

// Mounts a sculpted Pixar .glb prop as GPU-instanced mesh(es) across all placements,
// and cleanly hides procedural fallback meshes once ready!
export function mountInstancedWorldProp(parent, id, placements, opts = {}) {
  if (!parent || !placements || !placements.length) return Promise.resolve([]);
  const {
    castShadow = true,
    receiveShadow = true,
    scaleMul = 1.0,
    yOffset = 0,
    fallbackMeshes = [],
    skipBucket = null,
    skipReflection = false
  } = opts;

  return loadWorldAsset(id).then(({ parts }) => {
    const created = [];
    for (const part of parts) {
      const mat = tuneWorldMaterial(part.mat, opts);
      const inst = new THREE.InstancedMesh(part.geo, mat, placements.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      inst.name = `world_glb_${id}`;
      let hasTint = false;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const sx = (p.sx ?? p.s ?? 1) * scaleMul;
        const sy = (p.sy ?? p.s ?? 1) * scaleMul;
        const sz = (p.sz ?? p.s ?? 1) * scaleMul;
        _dummy.position.set(p.x, (p.y ?? 0) + yOffset, p.z);
        _dummy.rotation.set(p.rotX ?? 0, p.yaw ?? p.rotY ?? 0, p.rotZ ?? 0);
        _dummy.scale.set(sx, sy, sz);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
        if (p.tint) {
          hasTint = true;
          _tmpCol.set(p.tint);
          inst.setColorAt(i, _tmpCol);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (hasTint && inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      parent.add(inst);
      created.push(inst);
      if (skipReflection && Array.isArray(skipBucket)) skipBucket.push(inst);
    }
    // Automatically drape hand-painted Sakura Gingham Quilt cloth on all picnic blankets!
    if (id === 'prop_picnic_blanket') {
      const { geo: qGeo, mat: qMat } = getPicnicQuiltAsset();
      const qInst = new THREE.InstancedMesh(qGeo, qMat, placements.length);
      qInst.castShadow = false;
      qInst.receiveShadow = true;
      qInst.name = 'picnic_quilt_overlay';
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const sx = (p.sx ?? p.s ?? 1) * scaleMul;
        const sy = (p.sy ?? p.s ?? 1) * scaleMul;
        const sz = (p.sz ?? p.s ?? 1) * scaleMul;
        _dummy.position.set(p.x, (p.y ?? 0) + yOffset, p.z);
        _dummy.rotation.set(p.rotX ?? 0, p.yaw ?? p.rotY ?? 0, p.rotZ ?? 0);
        _dummy.scale.set(sx, sy, sz);
        _dummy.updateMatrix();
        qInst.setMatrixAt(i, _dummy.matrix);
      }
      qInst.instanceMatrix.needsUpdate = true;
      qInst.computeBoundingSphere();
      parent.add(qInst);
      created.push(qInst);
      if (skipReflection && Array.isArray(skipBucket)) skipBucket.push(qInst);
    }
    for (const fb of fallbackMeshes) {
      if (fb) fb.visible = false;
    }
    return created;
  }).catch((err) => { console.warn('[WorldGLB] Failed to mount prop:', id, err); return []; });
}

// Mounts a hero landmark .glb (Mimi's Pavilion, Onsen Arch, etc.) and hides old primitives
export function mountHeroLandmark(parent, id, pos = [0, 0, 0], opts = {}) {
  if (!parent) return Promise.resolve(null);
  const {
    yaw = 0,
    scale = 1.0,
    castShadow = true,
    receiveShadow = true,
    fallbackMeshes = []
  } = opts;

  return loadWorldAsset(id).then(({ parts }) => {
    const group = new THREE.Group();
    group.name = `landmark_glb_${id}`;
    for (const part of parts) {
      const m = new THREE.Mesh(part.geo, tuneWorldMaterial(part.mat, opts));
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
      group.add(m);
    }
    group.position.set(pos[0], pos[1], pos[2]);
    group.rotation.y = yaw;
    if (Array.isArray(scale)) group.scale.set(scale[0], scale[1], scale[2]);
    else group.scale.setScalar(scale);
    parent.add(group);
    for (const fb of fallbackMeshes) {
      if (fb) fb.visible = false;
    }
    return group;
  }).catch((err) => { console.warn('[WorldGLB] Failed to mount landmark:', id, err); return null; });
}

function getHydrangeaBushAsset() {
  if (_hydrangeaBushAsset) return _hydrangeaBushAsset;
  const tex = _texLoader.load('./assets/capy/textures/hydrangea_cluster.png');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Build lush multi-card botanical dome (6 outward-splayed dome cards + inner core + top crown)
  // with smooth upward-biased spherical normals (non-flipped on backfaces!) so foliage shades seamlessly!
  const cards = [];
  const addCard = (w, h, yCenter, rotX, rotY, pushZ = 0) => {
    const g = new THREE.PlaneGeometry(w, h);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0, 'YXZ'));
    const off = new THREE.Vector3(0, 0, pushZ).applyQuaternion(q);
    m.compose(new THREE.Vector3(off.x, yCenter + off.y, off.z), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx !== g) g.dispose();
    const pos = nonIdx.attributes.position;
    const nrm = nonIdx.attributes.normal;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i) * 0.35, Math.max(0.45, pos.getY(i) * 0.55 + 0.65), pos.getZ(i) * 0.35).normalize();
      nrm.setXYZ(i, v.x, v.y, v.z);
    }
    cards.push(nonIdx);
  };
  // 5 outward-facing petal cards arranged around a soft mound (zero sharp X-bisector line!)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    addCard(2.25, 2.05, 0.90, -0.34, a, 0.34);
  }
  // 2 soft inner crossed cards for dense silhouette fill + 1 gently angled crown bouquet on top
  addCard(2.15, 1.92, 0.88, -0.14, 0.4, 0);
  addCard(2.15, 1.92, 0.88, -0.14, 1.97, 0);
  addCard(1.85, 1.80, 1.24, -1.24, 0.35, 0);

  const geo = BufferGeometryUtils.mergeGeometries(cards, false);
  for (const c of cards) c.dispose();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.55
  });
  mat.customProgramCacheKey = () => 'painted_hydrangea_bush_v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWorldWindT = worldWindUniform;
    shader.vertexShader = `uniform float uWorldWindT;\n` + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wpBush = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         wpBush = instanceMatrix * wpBush;
       #endif
       wpBush = modelMatrix * wpBush;
       float bFac = smoothstep(0.18, 1.95, position.y);
       transformed.x += sin(uWorldWindT * 1.65 + wpBush.x * 0.27 + wpBush.z * 0.21) * 0.065 * bFac;
       transformed.z += cos(uWorldWindT * 1.40 + wpBush.z * 0.24 - wpBush.x * 0.17) * 0.048 * bFac;`
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
         normal = normalize( vNormal );`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 vRimH = normalize( vViewPosition );
         float fRimH = pow( 1.0 - max( dot( normalize( normal ), vRimH ), 0.0 ), 3.0 );
         gl_FragColor.rgb += diffuseColor.rgb * vec3( 1.06, 0.98, 0.92 ) * fRimH * 0.14;
         #include <dithering_fragment>`
      );
  };
  _hydrangeaBushAsset = { geo, mat };
  return _hydrangeaBushAsset;
}

// Mounts lush GPU-instanced hand-painted botanical hydrangea shrubs (1 draw call per zone!)
export function mountPaintedHydrangeaBushes(parent, placements, opts = {}) {
  if (!parent || !placements || !placements.length) return null;
  const { geo, mat } = getHydrangeaBushAsset();
  const inst = new THREE.InstancedMesh(geo, mat, placements.length);
  inst.castShadow = false;
  inst.receiveShadow = true;
  inst.name = 'painted_hydrangea_bushes';
  const tints = ['#ffffff', '#fff4fa', '#f3f7ff', '#f8f2ff', '#fff9f2'];
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const s = (p.s ?? 1.0) * (opts.scaleMul ?? 1.0);
    _dummy.position.set(p.x, (p.y ?? 0) - 0.12, p.z);
    _dummy.rotation.set(0, p.yaw ?? 0, 0);
    _dummy.scale.set(s * 1.06, s * 0.96, s * 1.06);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    _tmpCol.set(p.tint || tints[i % tints.length]);
    inst.setColorAt(i, _tmpCol);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
  if (opts.skipReflection && Array.isArray(opts.skipBucket)) opts.skipBucket.push(inst);
  return inst;
}
