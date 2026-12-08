// ============================================================================
// PIXAR 3D WORLD GLB INSTANCER & HERO LANDMARK LOADER
// Loads sculpted, WebP-textured .glb props from ./assets/capy/models/world/
// and mounts them as GPU-instanced meshes (1 draw call per prop type) or hero
// landmarks, seamlessly hiding old procedural blob fallbacks!
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const _loader = new GLTFLoader();
const _assetCache = new Map();
const _dummy = new THREE.Object3D();
const _tmpCol = new THREE.Color();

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
