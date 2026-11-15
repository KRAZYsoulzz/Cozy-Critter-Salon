// ============================================================================
// 3D ARCADE MACHINES, SKILL COURSE RINGS, PUZZLES & PHYSICAL SPA TOYS
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TAU, clamp, lerp, dist2, rand,
  ARCADE_SPOTS, GACHA_ITEMS, SPA_TOY_DEFS
} from './config.js';

export const SPA_WATER_Y = 0.42;
export const SPA_RADIUS = 10.3;

const WHEEL_COLORS = [
  '#ffd166', '#ff70a6', '#ff9ebb', '#9bf6ff', '#c77dff',
  '#80ffdb', '#ffe066', '#ffb3c6', '#70d6ff', '#ff4d88'
];
const CHOIR_COLORS = ['#ff70a6', '#ffd166', '#80ffdb', '#70d6ff', '#c77dff'];
const DEW_ORB_DEFS = [
  { id: 'pink', label: 'Pink Dew', color: '#ff70a6', emissive: '#ff4d88' },
  { id: 'mint', label: 'Mint Dew', color: '#80ffdb', emissive: '#38d9a9' },
  { id: 'gold', label: 'Gold Dew', color: '#ffd166', emissive: '#ffaa22' }
];
const CAPSULE_COLORS = ['#ff70a6', '#70d6ff', '#ffd166', '#c77dff', '#80ffdb', '#ff9ebb'];

const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpCol = new THREE.Color();
const _dummy = new THREE.Object3D();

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
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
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
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    }
    prepared.push(g);
  }
  const merged = BufferGeometryUtils.mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  return merged;
}

function disposeParts(parts) {
  for (const p of parts) p.geo.dispose();
}

function makeTwoToneCapsuleMat() {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.24,
    metalness: 0.08
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCapY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCapY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCapY;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb = vCapY >= 0.0 ? diffuseColor.rgb : vec3(0.98, 0.96, 0.93);'
      );
  };
  return mat;
}

function buildGachaponMachine(spot, app) {
  const group = new THREE.Group();
  const y = app.surfaceY(spot.x, spot.z);
  const yaw = spot.biome === 'hub' ? Math.atan2(-spot.x, -spot.z) : -Math.PI * 0.65;
  const parts = [
    { geo: new THREE.BoxGeometry(1.9, 0.36, 1.7), pos: [0, 0.08, 0], color: '#f3d8c7' },
    { geo: new THREE.BoxGeometry(1.55, 1.65, 1.4), pos: [0, 1.05, 0], color: '#ff9ebb' },
    { geo: new THREE.BoxGeometry(1.62, 0.22, 1.48), pos: [0, 1.88, 0], color: '#fff3e6' },
    { geo: new THREE.BoxGeometry(0.9, 0.52, 0.14), pos: [0, 0.68, 0.72], color: '#4a2c40' },
    { geo: new THREE.CylinderGeometry(0.94, 1.02, 0.26, 18), pos: [0, 2.02, 0], color: '#ffd166' },
    { geo: new THREE.ConeGeometry(0.96, 0.42, 18), pos: [0, 3.72, 0], color: '#ff70a6' },
    { geo: new THREE.OctahedronGeometry(0.26, 0), pos: [0, 4.08, 0], color: '#ffd166' }
  ];
  const bodyMesh = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 })
  );
  bodyMesh.castShadow = bodyMesh.receiveShadow = true;
  disposeParts(parts);

  const domeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 12),
    new THREE.MeshPhysicalMaterial({
      color: '#f8fdff',
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      depthWrite: false
    })
  );
  domeMesh.position.y = 2.86;

  const crankParts = [
    { geo: new THREE.CylinderGeometry(0.18, 0.20, 0.14, 12), rot: [Math.PI / 2, 0, 0], color: '#ffd166' },
    { geo: new THREE.BoxGeometry(0.56, 0.11, 0.09), pos: [0.22, 0, 0.09], color: '#ffaa22' },
    { geo: new THREE.SphereGeometry(0.12, 8, 6), pos: [0.48, 0, 0.12], color: '#ff4d88' }
  ];
  const crankPivot = new THREE.Mesh(
    mergeParts(crankParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.5 })
  );
  crankPivot.position.set(0, 1.38, 0.74);
  disposeParts(crankParts);

  const prizeMat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#ff85a1',
    emissiveIntensity: 0.55,
    roughness: 0.22
  });
  const prizeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), prizeMat);
  prizeMesh.position.set(0, 0.7, 0.85);
  prizeMesh.visible = false;

  group.add(bodyMesh, domeMesh, crankPivot, prizeMesh);
  group.position.set(spot.x, y, spot.z);
  group.rotation.y = yaw;
  return {
    id: spot.id, biome: spot.biome, x: spot.x, z: spot.z, y, yaw,
    group, bodyMesh, domeMesh, crankPivot, prizeMesh, prizeMat,
    crankT: 0, popT: 0
  };
}

function buildCollectorShelf(app) {
  const x = 26.0, z = 11.4;
  const y = app.surfaceY(x, z);
  const yaw = -Math.PI * 0.65;
  const group = new THREE.Group();
  const parts = [
    { geo: new THREE.BoxGeometry(4.4, 0.28, 1.2), pos: [0, 0.14, 0], color: '#c99363' },
    { geo: new THREE.BoxGeometry(4.2, 2.75, 0.22), pos: [0, 1.6, -0.45], color: '#e5b789' },
    { geo: new THREE.BoxGeometry(0.22, 2.75, 1.0), pos: [-2.0, 1.6, 0], color: '#c99363' },
    { geo: new THREE.BoxGeometry(0.22, 2.75, 1.0), pos: [2.0, 1.6, 0], color: '#c99363' },
    { geo: new THREE.BoxGeometry(4.6, 0.32, 1.3), pos: [0, 3.05, 0.05], color: '#ff9ebb' },
    { geo: new THREE.BoxGeometry(4.0, 0.12, 0.92), pos: [0, 0.95, 0], color: '#fff3e6' },
    { geo: new THREE.BoxGeometry(4.0, 0.12, 0.92), pos: [0, 1.75, 0], color: '#fff3e6' },
    { geo: new THREE.BoxGeometry(4.0, 0.12, 0.92), pos: [0, 2.52, 0], color: '#fff3e6' }
  ];
  const cabinet = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })
  );
  cabinet.castShadow = false;
  cabinet.receiveShadow = true;
  disposeParts(parts);
  group.add(cabinet);
  group.position.set(x, y, z);
  group.rotation.y = yaw;

  const figParts = [
    { geo: new THREE.CylinderGeometry(0.11, 0.13, 0.06, 8), pos: [0, 0.03, 0], color: '#fff8ee' },
    { geo: new THREE.SphereGeometry(0.105, 9, 7), pos: [0, 0.15, 0], color: '#ffffff' },
    { geo: new THREE.OctahedronGeometry(0.055, 0), pos: [0, 0.28, 0], color: '#fff3b0' }
  ];
  const figGeo = mergeParts(figParts);
  disposeParts(figParts);
  const shelfInst = new THREE.InstancedMesh(
    figGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.1 }),
    GACHA_ITEMS.length
  );
  shelfInst.castShadow = false;
  shelfInst.frustumCulled = false;
  GACHA_ITEMS.forEach((it, i) => {
    shelfInst.setColorAt(i, _tmpCol.set(it.color));
  });
  if (shelfInst.instanceColor) shelfInst.instanceColor.needsUpdate = true;

  return { x, z, y, yaw, group, cabinet, shelfInst };
}

function makeClamshellGeo(isTop) {
  const geo = new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const flute = Math.sin(Math.atan2(z, x) * 10) * 0.035;
    pos.setXYZ(i, x * 1.12, (y + flute) * (isTop ? 0.55 : 0.42), z * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildHermitCrab() {
  const parts = [
    { geo: new THREE.ConeGeometry(0.32, 0.58, 10), pos: [0, 0.34, -0.1], rot: [-0.65, 0, 0], color: '#ffafcc' },
    { geo: new THREE.SphereGeometry(0.24, 10, 8), pos: [0, 0.16, 0.12], scale: [1.15, 0.78, 1.0], color: '#ff70a6' },
    { geo: new THREE.SphereGeometry(0.11, 8, 6), pos: [-0.28, 0.22, 0.28], color: '#ff4d88' },
    { geo: new THREE.SphereGeometry(0.11, 8, 6), pos: [0.28, 0.22, 0.28], color: '#ff4d88' },
    { geo: new THREE.SphereGeometry(0.055, 6, 6), pos: [-0.09, 0.34, 0.22], color: '#24142c' },
    { geo: new THREE.SphereGeometry(0.055, 6, 6), pos: [0.09, 0.34, 0.22], color: '#24142c' }
  ];
  const crab = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })
  );
  disposeParts(parts);
  crab.castShadow = false;
  crab.visible = false;
  return crab;
}

function buildClamshellStage(spot, app) {
  const y = app.surfaceY(spot.x, spot.z);
  const yaw = spot.biome === 'lagoon' ? -0.45 : -Math.PI * 0.6;
  const group = new THREE.Group();
  const tableParts = [
    { geo: new THREE.BoxGeometry(4.8, 0.26, 2.3), pos: [0, 1.08, 0], color: '#e5b789' },
    { geo: new THREE.BoxGeometry(4.95, 0.14, 2.45), pos: [0, 1.22, 0], color: '#ff9ebb' },
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 1.85, 8), pos: [-2.05, 0.2, -0.8], color: '#9c6644' },
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 1.85, 8), pos: [2.05, 0.2, -0.8], color: '#9c6644' },
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 1.85, 8), pos: [-2.05, 0.2, 0.8], color: '#9c6644' },
    { geo: new THREE.CylinderGeometry(0.18, 0.22, 1.85, 8), pos: [2.05, 0.2, 0.8], color: '#9c6644' },
    { geo: new THREE.BoxGeometry(2.8, 0.56, 0.14), pos: [0, 2.45, -1.0], color: '#fff3e6' },
    { geo: new THREE.CylinderGeometry(0.08, 0.08, 1.5, 6), pos: [-1.2, 1.85, -1.0], color: '#c99363' },
    { geo: new THREE.CylinderGeometry(0.08, 0.08, 1.5, 6), pos: [1.2, 1.85, -1.0], color: '#c99363' }
  ];
  const table = new THREE.Mesh(
    mergeParts(tableParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
  );
  table.castShadow = false;
  table.receiveShadow = true;
  disposeParts(tableParts);
  group.add(table);

  const shellCols = ['#ffb3c6', '#c8b6ff', '#9bf6ff'];
  const botGeo = makeClamshellGeo(false);
  const topGeo = makeClamshellGeo(true);
  botGeo.rotateX(Math.PI);

  const shellMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.35,
    metalness: 0.08,
    side: THREE.DoubleSide
  });
  const botInst = new THREE.InstancedMesh(botGeo, shellMat, 3);
  const topInst = new THREE.InstancedMesh(topGeo, shellMat, 3);
  botInst.castShadow = topInst.castShadow = false;
  botInst.frustumCulled = topInst.frustumCulled = false;

  const shells = [0, 1, 2].map((idx) => {
    botInst.setColorAt(idx, _tmpCol.set(shellCols[idx]));
    topInst.setColorAt(idx, _tmpCol);
    const sg = new THREE.Group();
    const topPivot = new THREE.Group();
    sg.position.set((idx - 1) * 1.45, 1.30, 0.08);
    return { group: sg, topPivot, openAmt: 0 };
  });
  if (botInst.instanceColor) botInst.instanceColor.needsUpdate = true;
  if (topInst.instanceColor) topInst.instanceColor.needsUpdate = true;
  group.add(botInst, topInst);

  const pearlMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 14, 10),
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ff9ebb',
      emissiveIntensity: 1.65,
      roughness: 0.1
    })
  );
  pearlMesh.castShadow = false;
  pearlMesh.position.set(0, 1.48, 0.08);
  const crabGroup = buildHermitCrab();
  crabGroup.position.set(0, 1.30, 0.08);
  group.add(pearlMesh, crabGroup);

  function syncShells() {
    for (let i = 0; i < 3; i++) {
      const sh = shells[i];
      const ang = sh.topPivot.rotation.x;
      _dummy.position.set(sh.group.position.x, sh.group.position.y + 0.06, sh.group.position.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      botInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        sh.group.position.x,
        sh.group.position.y + 0.08 - Math.sin(ang) * 0.52,
        sh.group.position.z - 0.52 + Math.cos(ang) * 0.52
      );
      _dummy.rotation.set(ang, 0, 0);
      _dummy.updateMatrix();
      topInst.setMatrixAt(i, _dummy.matrix);
    }
    botInst.instanceMatrix.needsUpdate = true;
    topInst.instanceMatrix.needsUpdate = true;
  }
  syncShells();

  group.position.set(spot.x, y, spot.z);
  group.rotation.y = yaw;
  return { id: spot.id, biome: spot.biome, x: spot.x, z: spot.z, y, yaw, group, table, botInst, topInst, shells, pearlMesh, crabGroup, syncShells };
}

function buildPrizeWheel(spot, app) {
  const y = app.surfaceY(spot.x, spot.z);
  const yaw = spot.biome === 'hub' ? Math.atan2(-spot.x, -spot.z) : -Math.PI * 0.72;
  const group = new THREE.Group();
  const standParts = [
    { geo: new THREE.BoxGeometry(2.6, 0.28, 1.6), pos: [0, 0.14, 0], color: '#d89b68' },
    { geo: new THREE.BoxGeometry(0.28, 3.6, 0.34), pos: [-1.05, 1.85, -0.25], rot: [0, 0, -0.22], color: '#9c6644' },
    { geo: new THREE.BoxGeometry(0.28, 3.6, 0.34), pos: [1.05, 1.85, -0.25], rot: [0, 0, 0.22], color: '#9c6644' },
    { geo: new THREE.BoxGeometry(0.28, 2.75, 0.28), pos: [0, 1.45, -0.35], color: '#7f5539' },
    { geo: new THREE.OctahedronGeometry(0.26, 0), pos: [0, 4.75, 0], color: '#ffd166' }
  ];
  const standMesh = new THREE.Mesh(
    mergeParts(standParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })
  );
  standMesh.castShadow = standMesh.receiveShadow = true;
  disposeParts(standParts);

  const discParts = [];
  const segAngle = TAU / 10;
  const pegGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6);
  for (let i = 0; i < 10; i++) {
    const wedge = new THREE.CylinderGeometry(1.62, 1.62, 0.18, 4, 1, false, Math.PI + i * segAngle, segAngle);
    wedge.rotateX(Math.PI / 2);
    discParts.push({ geo: wedge, color: WHEEL_COLORS[i] });
    const a = i * segAngle;
    discParts.push({
      geo: pegGeo,
      pos: [-Math.sin(a) * 1.54, Math.cos(a) * 1.54, 0.16],
      rot: [Math.PI / 2, 0, 0],
      color: '#ffd166'
    });
  }
  const hubGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.26, 12);
  hubGeo.rotateX(Math.PI / 2);
  discParts.push({ geo: hubGeo, pos: [0, 0, 0.06], color: '#fff8ee' });

  const wheelDisc = new THREE.Mesh(
    mergeParts(discParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.12 })
  );
  wheelDisc.castShadow = false;
  wheelDisc.position.set(0, 2.72, 0.04);
  disposeParts(discParts);

  const clapperPivot = new THREE.Group();
  clapperPivot.position.set(0, 4.46, 0.22);
  const clapper = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.44, 6),
    new THREE.MeshStandardMaterial({ color: '#ff2a5f', emissive: '#ff4d88', emissiveIntensity: 0.35, roughness: 0.3 })
  );
  clapper.castShadow = false;
  clapper.rotation.z = Math.PI;
  clapper.position.y = -0.18;
  clapperPivot.add(clapper);

  group.add(standMesh, wheelDisc, clapperPivot);
  group.position.set(spot.x, y, spot.z);
  group.rotation.y = yaw;
  return {
    id: spot.id, biome: spot.biome, x: spot.x, z: spot.z, y, yaw,
    group, standMesh, wheelDisc, clapperPivot, clapper, clapperAng: 0, clapperVel: 0
  };
}

function buildMinigameBells(scene, app) {
  const bells = ARCADE_SPOTS.minigames.map((mg) => {
    const y = Math.max(app.surfaceY(mg.x, mg.z), -0.35);
    const group = new THREE.Group();
    const parts = [
      { geo: new THREE.CylinderGeometry(0.45, 0.58, 0.32, 10), pos: [0, 0.16, 0], color: '#f3d8c7' },
      { geo: new THREE.CylinderGeometry(0.13, 0.16, 2.8, 8), pos: [-0.45, 1.5, 0], color: '#c99363' },
      { geo: new THREE.BoxGeometry(1.3, 0.16, 0.18), pos: [0, 2.82, 0], color: '#c99363' },
      { geo: new THREE.BoxGeometry(0.75, 0.32, 0.08), pos: [-0.45, 2.4, 0], color: '#ff70a6' }
    ];
    const post = new THREE.Mesh(
      mergeParts(parts),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
    );
    post.castShadow = false;
    disposeParts(parts);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(0.32, 2.75, 0);
    const bellMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.48, 12),
      new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffaa22', emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.25 })
    );
    bellMesh.castShadow = false;
    bellMesh.position.y = -0.3;
    bellPivot.add(bellMesh);
    group.add(post, bellPivot);
    group.position.set(mg.x, y, mg.z);
    group.rotation.y = Math.atan2(mg.targetX - mg.x, mg.targetZ - mg.z);
    scene.add(group);
    return { ...mg, y, group, post, bellMesh, bellPivot, ringT: 0 };
  });

  const hoopInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(2.2, 0.22, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd166', emissiveIntensity: 1.25, roughness: 0.2 }),
    16
  );
  hoopInst.castShadow = false;
  hoopInst.count = 0;
  hoopInst.frustumCulled = false;
  scene.add(hoopInst);

  const finishParts = [
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 4.4, 8), pos: [-3.2, 2.2, 0], color: '#fff8ee' },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 4.4, 8), pos: [3.2, 2.2, 0], color: '#fff8ee' },
    { geo: new THREE.BoxGeometry(6.8, 0.72, 0.28), pos: [0, 4.2, 0], color: '#ff70a6' },
    { geo: new THREE.OctahedronGeometry(0.45, 0), pos: [0, 4.9, 0], color: '#ffd166' }
  ];
  const finishArch = new THREE.Mesh(
    mergeParts(finishParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ff9ebb', emissiveIntensity: 0.45, roughness: 0.35 })
  );
  finishArch.castShadow = false;
  finishArch.visible = false;
  disposeParts(finishParts);
  scene.add(finishArch);

  return { bells, hoopInst, finishArch };
}

function buildChoirPuzzle(scene, app) {
  const spot = ARCADE_SPOTS.puzzles.choir;
  const cy = app.surfaceY(spot.x, spot.z);
  const group = new THREE.Group();
  scene.add(group);
  const daisParts = [
    { geo: new THREE.CylinderGeometry(2.1, 2.4, 0.4, 14), pos: [0, 0.16, 0], color: '#b7e4c7' },
    { geo: new THREE.CylinderGeometry(1.3, 1.45, 0.55, 10), pos: [0, 0.48, 0], color: '#d8f3dc' },
    { geo: new THREE.OctahedronGeometry(0.42, 0), pos: [0, 1.2, 0], color: '#ffd166' }
  ];
  const dais = new THREE.Mesh(
    mergeParts(daisParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
  );
  dais.position.set(spot.x, cy, spot.z);
  dais.castShadow = false;
  dais.receiveShadow = true;
  disposeParts(daisParts);
  group.add(dais);

  const pillars = CHOIR_COLORS.map((col, idx) => {
    const ang = -Math.PI * 0.82 + (idx / 4) * (Math.PI * 0.64);
    const px = spot.x + Math.cos(ang) * 6.2;
    const pz = spot.z + Math.sin(ang) * 6.2;
    const py = app.surfaceY(px, pz);
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.12
    });
    const cryGeo = mergeParts([
      { geo: new THREE.CylinderGeometry(0.68, 0.85, 0.5, 8), pos: [0, 0.25, 0], color: '#ffffff' },
      { geo: new THREE.CylinderGeometry(0.42, 0.54, 2.3, 6), pos: [0, 1.65, 0], color: '#ffffff' },
      { geo: new THREE.ConeGeometry(0.44, 0.95, 6), pos: [0, 3.25, 0], color: '#ffffff' }
    ]);
    const mesh = new THREE.Mesh(cryGeo, mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = false;
    group.add(mesh);
    return { idx, x: px, z: pz, y: py, col, mesh, mat, glow: 0 };
  });

  return { center: spot, y: cy, group, dais, pillars };
}

function buildDewOrbsPuzzle(scene, app) {
  const spot = ARCADE_SPOTS.puzzles.dewOrbs;
  const cy = app.surfaceY(spot.x, spot.z);
  const group = new THREE.Group();
  scene.add(group);
  const shrine = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.0, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: '#d8f3dc', roughness: 0.65 })
  );
  shrine.castShadow = false;
  shrine.position.set(spot.x, cy + 0.15, spot.z);
  group.add(shrine);

  const pedestals = [];
  const orbs = [];
  DEW_ORB_DEFS.forEach((def, idx) => {
    const pAng = (idx / 3) * TAU;
    const px = spot.x + Math.cos(pAng) * 5.6;
    const pz = spot.z + Math.sin(pAng) * 5.6;
    const py = app.surfaceY(px, pz);
    const pedParts = [
      { geo: new THREE.CylinderGeometry(1.1, 1.32, 0.48, 10), pos: [0, 0.24, 0], color: '#fff3e6' },
      { geo: new THREE.TorusGeometry(0.92, 0.14, 8, 18), pos: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0], color: def.color }
    ];
    const pedMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: def.emissive,
      emissiveIntensity: 0.22,
      roughness: 0.35
    });
    const pedMesh = new THREE.Mesh(mergeParts(pedParts), pedMat);
    pedMesh.position.set(px, py, pz);
    pedMesh.castShadow = false;
    pedMesh.receiveShadow = true;
    disposeParts(pedParts);
    group.add(pedMesh);
    pedestals.push({ idx, x: px, z: pz, y: py, mesh: pedMesh, mat: pedMat });

    const oAng = pAng + 0.65;
    const ox = spot.x + Math.cos(oAng) * 10.5;
    const oz = spot.z + Math.sin(oAng) * 10.5;
    const oy = app.surfaceY(ox, oz) + 0.92;
    const orbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 16, 12),
      new THREE.MeshPhysicalMaterial({
        color: def.color,
        emissive: def.emissive,
        emissiveIntensity: 0.62,
        roughness: 0.12,
        clearcoat: 1.0
      })
    );
    orbMesh.position.set(ox, oy, oz);
    orbMesh.castShadow = false;
    group.add(orbMesh);
    orbs.push({
      idx, id: def.id, r: 0.92,
      startX: ox, startZ: oz,
      x: ox, y: oy, z: oz, vx: 0, vz: 0,
      matched: false, mesh: orbMesh
    });
  });

  return { center: spot, group, shrine, pedestals, orbs };
}

function buildBuriedMounds(scene) {
  const n = ARCADE_SPOTS.puzzles.buried.length;
  const moundGeo = new THREE.SphereGeometry(1.15, 10, 6);
  moundGeo.scale(1.1, 0.36, 1.1);
  const moundInst = new THREE.InstancedMesh(
    moundGeo,
    new THREE.MeshStandardMaterial({ color: '#e6be8a', roughness: 0.85 }),
    n
  );
  moundInst.castShadow = false;
  moundInst.frustumCulled = false;

  const moundStarInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd166', emissiveIntensity: 1.65, roughness: 0.2 }),
    n * 3
  );
  moundStarInst.castShadow = false;
  moundStarInst.frustumCulled = false;

  const chestParts = [
    { geo: new THREE.BoxGeometry(1.2, 0.65, 0.82), pos: [0, 0.32, 0], color: '#ff85a1' },
    { geo: new THREE.BoxGeometry(1.26, 0.14, 0.88), pos: [0, 0.68, 0], color: '#ffd166' },
    { geo: new THREE.BoxGeometry(1.2, 0.32, 0.78), pos: [0, 0.85, -0.35], rot: [-0.65, 0, 0], color: '#ff9ebb' }
  ];
  const chestGeo = mergeParts(chestParts);
  disposeParts(chestParts);
  const moundChestInst = new THREE.InstancedMesh(
    chestGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffd166', emissiveIntensity: 0.3, roughness: 0.32 }),
    n
  );
  moundChestInst.castShadow = false;
  moundChestInst.frustumCulled = false;

  scene.add(moundInst, moundStarInst, moundChestInst);
  return { moundInst, moundStarInst, moundChestInst, positions: [] };
}

function buildToyBoxProp(scene, app) {
  const spot = ARCADE_SPOTS.toyBox;
  const y = app.surfaceY(spot.x, spot.z);
  const group = new THREE.Group();
  const baseParts = [
    { geo: new THREE.BoxGeometry(1.75, 0.92, 1.2), pos: [0, 0.46, 0], color: '#70d6ff' },
    { geo: new THREE.BoxGeometry(1.82, 0.16, 1.26), pos: [0, 0.88, 0], color: '#ffd166' },
    { geo: new THREE.BoxGeometry(0.28, 0.24, 0.12), pos: [0, 0.68, 0.62], color: '#ffd166' }
  ];
  const lidParts = [
    { geo: new THREE.BoxGeometry(1.82, 0.24, 1.26), pos: [0, 0.12, 0.6], color: '#ff9ebb' },
    { geo: new THREE.OctahedronGeometry(0.2, 0), pos: [0, 0.36, 0.6], color: '#ffd166' }
  ];
  const closedParts = [
    ...baseParts,
    { geo: new THREE.BoxGeometry(1.82, 0.24, 1.26), pos: [0, 1.06, 0], color: '#ff9ebb' },
    { geo: new THREE.OctahedronGeometry(0.2, 0), pos: [0, 1.30, 0], color: '#ffd166' }
  ];
  const toyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 });
  const closedMesh = new THREE.Mesh(mergeParts(closedParts), toyMat);
  closedMesh.castShadow = false;
  closedMesh.receiveShadow = true;

  const openGroup = new THREE.Group();
  openGroup.visible = false;
  const base = new THREE.Mesh(mergeParts(baseParts), toyMat);
  base.castShadow = false;
  base.receiveShadow = true;

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.94, -0.6);
  const lid = new THREE.Mesh(mergeParts(lidParts), toyMat);
  lid.castShadow = false;
  lidPivot.add(lid);
  openGroup.add(base, lidPivot);
  disposeParts(closedParts);
  disposeParts(lidParts);

  group.add(closedMesh, openGroup);
  group.position.set(spot.x, y, spot.z);
  group.rotation.y = -Math.PI * 0.65;
  scene.add(group);
  return { x: spot.x, z: spot.z, y, group, closedMesh, openGroup, base, lid, lidPivot, openT: 0 };
}

function buildSpaToys(scene, app) {
  const spaGroup = new THREE.Group();
  scene.add(spaGroup);

  // 1. Giant Squeaky Ducky
  const duckParts = [
    { geo: new THREE.SphereGeometry(0.72, 12, 10), pos: [0, 0.35, 0], scale: [0.95, 0.78, 1.22], color: '#ffd166' },
    { geo: new THREE.SphereGeometry(0.45, 12, 10), pos: [0, 0.95, 0.45], color: '#ffe066' },
    { geo: new THREE.ConeGeometry(0.24, 0.38, 8), pos: [0, 0.88, 0.96], rot: [Math.PI / 2, 0, 0], scale: [1.2, 1, 0.6], color: '#ff9f1c' },
    { geo: new THREE.ConeGeometry(0.24, 0.42, 6), pos: [0, 0.65, -0.82], rot: [-0.8, 0, 0], color: '#ffd166' },
    { geo: new THREE.SphereGeometry(0.06, 6, 6), pos: [-0.22, 1.06, 0.78], color: '#24142c' },
    { geo: new THREE.SphereGeometry(0.06, 6, 6), pos: [0.22, 1.06, 0.78], color: '#24142c' }
  ];
  const duckMesh = new THREE.Mesh(mergeParts(duckParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }));
  duckMesh.castShadow = false;
  disposeParts(duckParts);
  spaGroup.add(duckMesh);

  // 2. Pink Flamingo Pool Ring
  const flamParts = [
    { geo: new THREE.TorusGeometry(0.85, 0.32, 10, 20), pos: [0, 0.22, 0], rot: [Math.PI / 2, 0, 0], color: '#ff70a6' },
    { geo: new THREE.CylinderGeometry(0.16, 0.22, 0.95, 8), pos: [0, 0.72, 0.72], rot: [0.25, 0, 0], color: '#ff85a1' },
    { geo: new THREE.SphereGeometry(0.22, 10, 8), pos: [0, 1.18, 0.82], color: '#ff85a1' },
    { geo: new THREE.ConeGeometry(0.11, 0.32, 8), pos: [0, 1.12, 1.04], rot: [Math.PI / 2 + 0.35, 0, 0], color: '#24142c' },
    { geo: new THREE.ConeGeometry(0.22, 0.42, 6), pos: [0, 0.42, -0.95], rot: [-0.9, 0, 0], color: '#ff4d88' }
  ];
  const flamMesh = new THREE.Mesh(mergeParts(flamParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 }));
  flamMesh.castShadow = false;
  disposeParts(flamParts);
  spaGroup.add(flamMesh);

  // 3. Rainbow Beach Ball
  const ballGeo = new THREE.SphereGeometry(0.62, 16, 12);
  const bPos = ballGeo.attributes.position;
  const bCols = new Float32Array(bPos.count * 3);
  const stripeCols = ['#ff4d88', '#ffd166', '#80ffdb', '#70d6ff', '#c77dff', '#ffffff'];
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
    const colHex = Math.abs(y) > 0.54 ? '#ffffff' : stripeCols[Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 6) % 6];
    _tmpCol.set(colHex);
    bCols[i * 3] = _tmpCol.r;
    bCols[i * 3 + 1] = _tmpCol.g;
    bCols[i * 3 + 2] = _tmpCol.b;
  }
  ballGeo.setAttribute('color', new THREE.BufferAttribute(bCols, 3));
  const ballMesh = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }));
  ballMesh.castShadow = true;
  spaGroup.add(ballMesh);

  // 4. Brass & Pastel Bubble Cannon + Bubble InstancedMesh
  const canParts = [
    { geo: new THREE.CylinderGeometry(0.85, 0.95, 0.2, 12), pos: [0, 0.08, 0], color: '#9bf6ff' },
    { geo: new THREE.CylinderGeometry(0.22, 0.28, 0.5, 8), pos: [0, 0.35, 0], color: '#ffd166' },
    { geo: new THREE.CylinderGeometry(0.28, 0.20, 0.92, 10), pos: [0, 0.72, 0.15], rot: [Math.PI / 3, 0, 0], color: '#ff9ebb' },
    { geo: new THREE.TorusGeometry(0.3, 0.06, 8, 16), pos: [0, 0.96, 0.55], rot: [-Math.PI / 6, 0, 0], color: '#ffd166' }
  ];
  const cannonMesh = new THREE.Mesh(mergeParts(canParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25 }));
  cannonMesh.position.set(7.8, SPA_WATER_Y - 0.05, 4.8);
  cannonMesh.rotation.y = Math.atan2(-7.8, -4.8);
  cannonMesh.castShadow = false;
  disposeParts(canParts);
  spaGroup.add(cannonMesh);

  const bubbleInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: '#e8fbff', emissive: '#9bf6ff', emissiveIntensity: 0.45, transparent: true, opacity: 0.55, roughness: 0.06 }),
    40
  );
  bubbleInst.castShadow = false;
  bubbleInst.count = 0;
  bubbleInst.frustumCulled = false;
  spaGroup.add(bubbleInst);

  // 5. Cozy Starlight Jukebox on Stone Rim
  const jx = -8.0, jz = 7.5;
  const jy = app.surfaceY(jx, jz);
  const jukeTop = new THREE.CylinderGeometry(0.55, 0.55, 0.8, 12, 1, false, Math.PI * 0.5, Math.PI);
  jukeTop.rotateX(Math.PI / 2);
  const jukeParts = [
    { geo: new THREE.BoxGeometry(1.1, 1.35, 0.8), pos: [0, 0.68, 0], color: '#fff3e6' },
    { geo: jukeTop, pos: [0, 1.35, 0], color: '#ff70a6' },
    { geo: new THREE.BoxGeometry(0.75, 0.62, 0.1), pos: [0, 0.55, 0.38], color: '#ffd166' },
    { geo: new THREE.TorusGeometry(0.45, 0.07, 8, 16, Math.PI), pos: [0, 1.32, 0.4], color: '#9bf6ff' }
  ];
  const jukeMesh = new THREE.Mesh(mergeParts(jukeParts), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#c77dff', emissiveIntensity: 0.25, roughness: 0.32 }));
  jukeMesh.position.set(jx, jy, jz);
  jukeMesh.rotation.y = Math.atan2(-jx, -jz);
  jukeMesh.castShadow = false;
  disposeParts(jukeParts);
  spaGroup.add(jukeMesh);

  // 6. Floating Lotus Lanterns (5 instances)
  const lanParts = [
    { geo: new THREE.CylinderGeometry(0.52, 0.24, 0.14, 10), pos: [0, 0.06, 0], color: '#ffafcc' },
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 0.36, 8), pos: [0, 0.26, 0], color: '#fff3b0' }
  ];
  const lanternInst = new THREE.InstancedMesh(
    mergeParts(lanParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffaa3b', emissiveIntensity: 0.95, roughness: 0.25 }),
    5
  );
  lanternInst.castShadow = false;
  lanternInst.count = 0;
  lanternInst.frustumCulled = false;
  disposeParts(lanParts);
  spaGroup.add(lanternInst);

  return {
    group: spaGroup,
    ducky: { x: 3.0, y: SPA_WATER_Y, z: -2.6, vx: 0, vz: 0, yaw: 0.4, sqT: 0, mesh: duckMesh },
    flamingoFloat: { x: -3.5, y: SPA_WATER_Y, z: -3.0, vx: 0, vz: 0, yaw: 0, angVel: 0, mesh: flamMesh },
    beachBall: { x: 3.4, y: SPA_WATER_Y + 0.62, z: 3.2, vx: 0, vy: 0, vz: 0, r: 0.62, mesh: ballMesh },
    bubbleCannon: { x: 7.8, y: SPA_WATER_Y, z: 4.8, cannonMesh, mesh: cannonMesh, bubbleInst, bubbles: [], timer: 0 },
    jukebox: { x: jx, y: jy, z: jz, pulseT: 0, mesh: jukeMesh },
    lotusLantern: { lanternInst, active: false, phase: 0 }
  };
}

export function initArcade3D(scene, app) {
  const gachapons = ARCADE_SPOTS.gachapon.map(s => {
    const g = buildGachaponMachine(s, app);
    scene.add(g.group);
    return g;
  });
  const capsuleInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.19, 10, 8),
    makeTwoToneCapsuleMat(),
    gachapons.length * 24
  );
  capsuleInst.frustumCulled = false;
  let cIdx = 0;
  const capsuleMeta = [];
  gachapons.forEach((g) => {
    for (let k = 0; k < 24; k++) {
      const layer = Math.floor(k / 8);
      const a = (k / 8) * TAU + layer * 0.5;
      const rad = 0.22 + (k % 3) * 0.2;
      const lx = Math.cos(a) * rad;
      const lz = Math.sin(a) * rad;
      const ly = 2.42 + layer * 0.34;
      capsuleInst.setColorAt(cIdx, _tmpCol.set(CAPSULE_COLORS[(k + cIdx) % CAPSULE_COLORS.length]));
      capsuleMeta.push({ g, lx, ly, lz, ph: k * 0.7 });
      cIdx++;
    }
  });
  if (capsuleInst.instanceColor) capsuleInst.instanceColor.needsUpdate = true;
  scene.add(capsuleInst);

  const collectorShelf = buildCollectorShelf(app);
  scene.add(collectorShelf.group, collectorShelf.shelfInst);

  const clamshells = ARCADE_SPOTS.clamshell.map(s => {
    const c = buildClamshellStage(s, app);
    scene.add(c.group);
    return c;
  });
  const wheels = ARCADE_SPOTS.wheel.map(s => {
    const w = buildPrizeWheel(s, app);
    scene.add(w.group);
    return w;
  });

  const minigameData = buildMinigameBells(scene, app);
  const choir = buildChoirPuzzle(scene, app);
  const dewOrbs = buildDewOrbsPuzzle(scene, app);
  const buried = buildBuriedMounds(scene);
  const toyBox = buildToyBoxProp(scene, app);
  const spaToys = buildSpaToys(scene, app);

  const skipMeshes = [
    ...gachapons.flatMap(g => [g.bodyMesh, g.domeMesh, g.crankPivot, g.prizeMesh]),
    capsuleInst,
    collectorShelf.cabinet,
    collectorShelf.shelfInst,
    ...clamshells.flatMap(c => [c.table, c.botInst, c.topInst, c.pearlMesh, c.crabGroup]),
    ...wheels.flatMap(w => [w.standMesh, w.wheelDisc, w.clapper]),
    ...minigameData.bells.flatMap(b => [b.post, b.bellMesh]),
    minigameData.hoopInst,
    minigameData.finishArch,
    choir.dais,
    ...choir.pillars.map(p => p.mesh),
    dewOrbs.shrine,
    ...dewOrbs.pedestals.map(p => p.mesh),
    ...dewOrbs.orbs.map(o => o.mesh),
    buried.moundInst,
    buried.moundStarInst,
    buried.moundChestInst,
    toyBox.closedMesh,
    toyBox.base,
    toyBox.lid,
    spaToys.bubbleCannon.cannonMesh,
    spaToys.bubbleCannon.bubbleInst,
    spaToys.lotusLantern.lanternInst
  ];

  const view3d = {
    gachapons, capsuleInst, capsuleMeta, collectorShelf,
    clamshells, wheels, ...minigameData, choir, dewOrbs, buried, toyBox, spaToys,
    skipMeshes, reflectionSkipMeshes: skipMeshes,
    syncCapsules(t) {
      capsuleMeta.forEach((m, i) => {
        const shake = m.g.crankT > 0 ? Math.sin(t * 28 + m.ph) * 0.08 : 0;
        const wx = m.g.x + m.lx * Math.cos(m.g.yaw) + m.lz * Math.sin(m.g.yaw);
        const wz = m.g.z - m.lx * Math.sin(m.g.yaw) + m.lz * Math.cos(m.g.yaw);
        _dummy.position.set(wx, m.g.y + m.ly + shake, wz);
        _dummy.rotation.set(m.ph + shake * 4, m.ph, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        capsuleInst.setMatrixAt(i, _dummy.matrix);
      });
      capsuleInst.instanceMatrix.needsUpdate = true;
    },
    syncShelf(appRef, t) {
      const owned = appRef.G?.gachaOwned || [];
      GACHA_ITEMS.forEach((it, i) => {
        if (!owned.includes(it.id)) {
          _dummy.position.set(0, -80, 0);
          _dummy.scale.setScalar(0);
        } else {
          const row = Math.floor(i / 12);
          const col = i % 12;
          const lx = -1.72 + (col / 11) * 3.44;
          const ly = 1.03 + (2 - row) * 0.78 + Math.sin(t * 2.2 + i) * 0.025;
          const lz = 0.14;
          const c = Math.cos(collectorShelf.yaw), s = Math.sin(collectorShelf.yaw);
          _dummy.position.set(
            collectorShelf.x + lx * c + lz * s,
            collectorShelf.y + ly,
            collectorShelf.z - lx * s + lz * c
          );
          _dummy.rotation.set(0, t * 0.9 + i * 0.4, 0);
          _dummy.scale.setScalar(1);
        }
        _dummy.updateMatrix();
        collectorShelf.shelfInst.setMatrixAt(i, _dummy.matrix);
      });
      collectorShelf.shelfInst.instanceMatrix.needsUpdate = true;
    },
    syncBuried(appRef, t) {
      const solved = appRef.G?.puzzlesSolved || {};
      let starIdx = 0;
      ARCADE_SPOTS.puzzles.buried.forEach((b, i) => {
        const y = Math.max(appRef.surfaceY(b.x, b.z), -0.2);
        const isDug = !!solved[b.id];
        _dummy.position.set(b.x, y, b.z);
        _dummy.rotation.set(0, i * 0.8, 0);
        _dummy.scale.setScalar(isDug ? 0.55 : 1);
        _dummy.updateMatrix();
        buried.moundInst.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(b.x, isDug ? y + 0.05 : -80, b.z);
        _dummy.scale.setScalar(isDug ? 1 : 0);
        _dummy.updateMatrix();
        buried.moundChestInst.setMatrixAt(i, _dummy.matrix);

        for (let s = 0; s < 3; s++) {
          if (isDug) {
            _dummy.position.set(0, -80, 0);
            _dummy.scale.setScalar(0);
          } else {
            const a = t * 2.2 + s * (TAU / 3) + i;
            _dummy.position.set(b.x + Math.cos(a) * 0.75, y + 0.65 + Math.sin(t * 4 + s) * 0.25, b.z + Math.sin(a) * 0.75);
            _dummy.rotation.set(t * 2, a, 0);
            _dummy.scale.setScalar(1 + Math.sin(t * 5 + s) * 0.25);
          }
          _dummy.updateMatrix();
          buried.moundStarInst.setMatrixAt(starIdx++, _dummy.matrix);
        }
      });
      buried.moundInst.instanceMatrix.needsUpdate = true;
      buried.moundChestInst.instanceMatrix.needsUpdate = true;
      buried.moundStarInst.instanceMatrix.needsUpdate = true;
    },
    setCourseHoops(checkpoints, activeIdx, targetPos) {
      if (!checkpoints || !checkpoints.length) {
        minigameData.hoopInst.count = 0;
        minigameData.finishArch.visible = false;
        return;
      }
      const n = Math.min(16, checkpoints.length);
      minigameData.hoopInst.count = n;
      for (let i = 0; i < n; i++) {
        const cp = checkpoints[i];
        _dummy.position.set(cp.x, cp.y, cp.z);
        _dummy.rotation.set(0, cp.yaw || 0, 0);
        const sc = i === activeIdx ? 1.16 : (i < activeIdx ? 0.001 : 0.85);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        minigameData.hoopInst.setMatrixAt(i, _dummy.matrix);
        minigameData.hoopInst.setColorAt(i, _tmpCol.set(i === activeIdx ? '#ff70a6' : '#ffd166'));
      }
      minigameData.hoopInst.instanceMatrix.needsUpdate = true;
      if (minigameData.hoopInst.instanceColor) minigameData.hoopInst.instanceColor.needsUpdate = true;
      if (targetPos) {
        minigameData.finishArch.visible = true;
        minigameData.finishArch.position.set(targetPos.x, targetPos.y, targetPos.z);
        minigameData.finishArch.rotation.y = targetPos.yaw || 0;
      }
    },
    clearCourseHoops() {
      minigameData.hoopInst.count = 0;
      minigameData.finishArch.visible = false;
    },
    pulseChoirPillar(idx, strength = 2.4) {
      const p = choir.pillars[idx];
      if (p) p.glow = Math.max(p.glow, strength);
    },
    registerColliders(appRef) {
      const col = appRef.Collision;
      if (!col?.registerDynamic) return;
      gachapons.forEach(g => col.registerDynamic({ kind: 'circle', x: g.x, z: g.z, r: 1.5, baseY: g.y, topY: g.y + 4.1, jumpable: false, tag: 'gachapon' }));
      col.registerDynamic({ kind: 'circle', x: collectorShelf.x, z: collectorShelf.z, r: 1.6, baseY: collectorShelf.y, topY: collectorShelf.y + 3.2, jumpable: false, tag: 'collector_shelf' });
      clamshells.forEach(c => col.registerDynamic({ kind: 'circle', x: c.x, z: c.z, r: 2.3, baseY: c.y, topY: c.y + 1.35, jumpable: true, tag: 'clamshell_table' }));
      wheels.forEach(w => col.registerDynamic({ kind: 'circle', x: w.x, z: w.z, r: 1.8, baseY: w.y, topY: w.y + 4.8, jumpable: false, tag: 'prize_wheel' }));
      minigameData.bells.forEach(b => col.registerDynamic({ kind: 'circle', x: b.x, z: b.z, r: 0.72, baseY: b.y, topY: b.y + 3.0, jumpable: false, tag: 'minigame_bell' }));
      choir.pillars.forEach(p => col.registerDynamic({ kind: 'circle', x: p.x, z: p.z, r: 0.88, baseY: p.y, topY: p.y + 3.6, jumpable: false, tag: 'choir_pillar' }));
      dewOrbs.pedestals.forEach(p => col.registerDynamic({ kind: 'circle', x: p.x, z: p.z, r: 1.15, baseY: p.y, topY: p.y + 0.6, jumpable: true, tag: 'dew_pedestal' }));
      col.registerDynamic({ kind: 'circle', x: toyBox.x, z: toyBox.z, r: 1.1, baseY: toyBox.y, topY: toyBox.y + 1.15, jumpable: true, tag: 'toybox' });
      col.registerDynamic({ kind: 'circle', x: spaToys.jukebox.x, z: spaToys.jukebox.z, r: 0.95, baseY: spaToys.jukebox.y, topY: spaToys.jukebox.y + 2.2, jumpable: false, tag: 'jukebox' });
      col.registerDynamic({ kind: 'circle', x: spaToys.bubbleCannon.x, z: spaToys.bubbleCannon.z, r: 0.85, baseY: spaToys.bubbleCannon.y, topY: spaToys.bubbleCannon.y + 1.4, jumpable: false, tag: 'bubble_cannon' });
    },
    onWorldRebuild(appRef) {
      gachapons.forEach(g => { g.y = appRef.surfaceY(g.x, g.z); g.group.position.y = g.y; });
      collectorShelf.y = appRef.surfaceY(collectorShelf.x, collectorShelf.z);
      collectorShelf.group.position.y = collectorShelf.y;
      clamshells.forEach(c => { c.y = appRef.surfaceY(c.x, c.z); c.group.position.y = c.y; });
      wheels.forEach(w => { w.y = appRef.surfaceY(w.x, w.z); w.group.position.y = w.y; });
      minigameData.bells.forEach(b => { b.y = Math.max(appRef.surfaceY(b.x, b.z), -0.35); b.group.position.y = b.y; });
      choir.y = appRef.surfaceY(choir.center.x, choir.center.z);
      choir.dais.position.y = choir.y;
      choir.pillars.forEach(p => { p.y = appRef.surfaceY(p.x, p.z); p.mesh.position.y = p.y; });
      dewOrbs.shrine.position.y = appRef.surfaceY(dewOrbs.center.x, dewOrbs.center.z) + 0.15;
      dewOrbs.pedestals.forEach(p => { p.y = appRef.surfaceY(p.x, p.z); p.mesh.position.y = p.y; });
      toyBox.y = appRef.surfaceY(toyBox.x, toyBox.z);
      toyBox.group.position.y = toyBox.y;
      spaToys.jukebox.y = appRef.surfaceY(spaToys.jukebox.x, spaToys.jukebox.z);
      spaToys.jukebox.mesh.position.y = spaToys.jukebox.y;
      if (appRef.World) {
        if (!Array.isArray(appRef.World.reflectionSkipMeshes)) appRef.World.reflectionSkipMeshes = [];
        for (const m of skipMeshes) {
          if (m && !appRef.World.reflectionSkipMeshes.includes(m)) appRef.World.reflectionSkipMeshes.push(m);
        }
      }
      this.registerColliders(appRef);
      this.syncShelf(appRef, appRef.gTime || 0);
      this.syncBuried(appRef, appRef.gTime || 0);
    },
    update(dt, appRef) {
      const t = appRef.gTime || 0;
      const px = appRef.P?.x || 0, pz = appRef.P?.z || 0;
      const visDist = 175;
      let anyVisibleGacha = false;
      gachapons.forEach(g => {
        const vis = dist2(px, pz, g.x, g.z) <= visDist;
        g.group.visible = vis;
        if (vis) anyVisibleGacha = true;
        if (g.crankT > 0) {
          g.crankT = Math.max(0, g.crankT - dt);
          g.crankPivot.rotation.z -= dt * 14;
        }
        if (g.popT > 0) {
          g.popT = Math.max(0, g.popT - dt);
          g.prizeMesh.visible = true;
          const u = 1 - g.popT / 1.2;
          g.prizeMesh.position.y = 0.72 + Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.9;
          g.prizeMesh.scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.45);
        } else {
          g.prizeMesh.visible = false;
        }
      });
      capsuleInst.visible = anyVisibleGacha;
      if (anyVisibleGacha) this.syncCapsules(t);

      const shelfVis = dist2(px, pz, collectorShelf.x, collectorShelf.z) <= visDist;
      collectorShelf.group.visible = shelfVis;
      collectorShelf.shelfInst.visible = shelfVis;
      if (shelfVis) this.syncShelf(appRef, t);

      this.syncBuried(appRef, t);

      minigameData.bells.forEach(b => {
        const vis = dist2(px, pz, b.x, b.z) <= visDist;
        b.group.visible = vis;
        if (!vis) return;
        if (b.ringT > 0) {
          b.ringT = Math.max(0, b.ringT - dt);
          b.bellPivot.rotation.z = Math.sin(t * 26) * 0.45 * (b.ringT / 1.2);
        } else {
          b.bellPivot.rotation.z = Math.sin(t * 1.8 + b.x) * 0.05;
        }
      });

      const choirVis = dist2(px, pz, choir.center.x, choir.center.z) <= visDist;
      choir.group.visible = choirVis;
      if (choirVis) {
        choir.pillars.forEach(p => {
          p.glow = Math.max(0, p.glow - dt * 2.2);
          p.mat.emissiveIntensity = 0.35 + p.glow;
        });
      }

      dewOrbs.group.visible = dist2(px, pz, dewOrbs.center.x, dewOrbs.center.z) <= visDist;

      const tbVis = dist2(px, pz, toyBox.x, toyBox.z) <= visDist;
      toyBox.group.visible = tbVis;
      toyBox.openT = Math.max(0, toyBox.openT - dt * 1.4);
      const tbOpen = toyBox.openT > 0.01;
      toyBox.closedMesh.visible = !tbOpen;
      toyBox.openGroup.visible = tbOpen;
      if (tbOpen) toyBox.lidPivot.rotation.x = -toyBox.openT * 0.85;

      wheels.forEach(w => { w.group.visible = dist2(px, pz, w.x, w.z) <= visDist; });

      clamshells.forEach(c => {
        const vis = dist2(px, pz, c.x, c.z) <= visDist;
        c.group.visible = vis;
        if (vis) {
          c.syncShells();
          c.pearlMesh.material.emissive.setHSL((t * 0.35) % 1, 0.85, 0.65);
        }
      });

      spaToys.group.visible = dist2(px, pz, 0, 0) <= visDist;
    },
    dispose() {}
  };

  view3d.onWorldRebuild(app);
  return view3d;
}
