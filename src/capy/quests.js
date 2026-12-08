// ============================================================================
// CAT-QUEST RPG, CRITTERS, TELEGRAPHS, 6 CAVE ARENAS, BOARDS, CHESTS & STORIES
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TAU, clamp, lerp, dist2, WATER_Y, SQUISHIES, BIOME_DEFS, BIOME_MAP,
  CAVE_DEFS, GOLDEN_CHEST_SPOTS, QUEST_BOARDS, SPA_TOY_DEFS, WORLD_LAYOUT
} from './config.js';
import { App as DefaultApp } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { mergeVertexParts, makeStarShapeGeo } from './npcs3d.js';
import { applyCelRimShader, makeAnimeEyeParts } from './capybara3d-v2.js';
import { rescueSquishy } from './gameplay.js';
import { loadWorldAsset } from './world-glb.js';
import {
  LORE_STONES, SPRITE_STORIES, CHRONICLER_FINALE,
  ensureLoreFound, getLoreCount, getStoryAct, getLoreProgressSummary, getNoticeBoardStoryHook
} from './story-lore.js';

export const SQ_MAX_STAGE = [2, 2, 2, 2, 3, 3, 2, 3, 3, 3, 3, 3];
const KEY_ALTAR_POS = WORLD_LAYOUT.KEY_ALTAR;
const MAX_CRITTERS = 76;
const MAX_TELEGRAPHS = 32;

const _SS = WORLD_LAYOUT.STORY_SPOTS;
const STORY_DEFS = SPRITE_STORIES.map(st => ({
  ...st,
  x: _SS[st.sqIndex][0],
  z: _SS[st.sqIndex][1]
}));

const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

export function xpNeeded(lv = 1) {
  return 40 + clamp(Math.floor(lv), 1, 20) * 35;
}

function playSfx(key, fallback) {
  if (typeof SFX[key] === 'function') SFX[key]();
  else if (typeof SFX.play === 'function') SFX.play(key);
  else if (fallback) fallback();
}

function pushToast(appRef, text, sub = '', col = '#ffd166', ttl = 3.2) {
  if (!Array.isArray(appRef.ToastQueue)) appRef.ToastQueue = [];
  appRef.ToastQueue.push({ text, sub, col, ttl, id: Date.now() + Math.random() });
  if (appRef.ToastQueue.length > 4) appRef.ToastQueue.shift();
  if (appRef.Quests) appRef.Quests.lastToast = { text, sub, col };
}

function buildEnemyGeos() {
  const slimeParts = [
    { geo: new THREE.SphereGeometry(0.68, 18, 14), pos: [0, 0.50, 0], scale: [1.1, 0.85, 1.1], color: '#ff5c8a', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.46, 0.62, 0.24, 14), pos: [0, 0.12, 0], color: '#ff85a1', disposeGeo: true },
    { geo: new THREE.ConeGeometry(0.16, 0.28, 8), pos: [0, 1.08, 0], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.TorusGeometry(0.14, 0.035, 6, 12), pos: [0, 0.96, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', disposeGeo: true },
    ...makeAnimeEyeParts({ side: -1, pos: [-0.23, 0.56, 0.64], rot: [0, -0.24, 0], size: 0.105, irisCol: '#ff2a6d' }),
    ...makeAnimeEyeParts({ side: 1, pos: [0.23, 0.56, 0.64], rot: [0, 0.24, 0], size: 0.105, irisCol: '#ff2a6d' })
  ];
  const pufferParts = [
    { geo: new THREE.SphereGeometry(0.66, 18, 14), pos: [0, 0.72, 0], scale: [1.05, 0.95, 1.05], color: '#c77dff', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.46, 14, 10), pos: [0, 0.60, 0.34], scale: [0.9, 0.8, 0.52], color: '#ffe5ec', disposeGeo: true },
    ...makeAnimeEyeParts({ side: -1, pos: [-0.23, 0.82, 0.59], rot: [0, -0.26, 0], size: 0.10, irisCol: '#9d4edd' }),
    ...makeAnimeEyeParts({ side: 1, pos: [0.23, 0.82, 0.59], rot: [0, 0.26, 0], size: 0.10, irisCol: '#9d4edd' })
  ];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    pufferParts.push({ geo: new THREE.ConeGeometry(0.11, 0.32, 6), pos: [Math.cos(a) * 0.64, 0.72, Math.sin(a) * 0.64], rot: [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4], color: '#ff70a6', disposeGeo: true });
  }
  const crabParts = [
    { geo: new THREE.SphereGeometry(0.64, 18, 12), pos: [0, 0.44, 0], scale: [1.24, 0.62, 0.96], color: '#7b2cbf', disposeGeo: true },
    { geo: new THREE.ConeGeometry(0.20, 0.62, 6), pos: [0, 0.88, -0.06], color: '#72efdd', disposeGeo: true },
    { geo: new THREE.ConeGeometry(0.14, 0.44, 6), pos: [-0.24, 0.78, -0.10], rot: [0, 0, 0.4], color: '#c77dff', disposeGeo: true },
    { geo: new THREE.ConeGeometry(0.14, 0.44, 6), pos: [0.24, 0.78, -0.10], rot: [0, 0, -0.4], color: '#c77dff', disposeGeo: true },
    ...makeAnimeEyeParts({ side: -1, pos: [-0.21, 0.56, 0.54], rot: [0, -0.24, 0], size: 0.095, irisCol: '#72efdd' }),
    ...makeAnimeEyeParts({ side: 1, pos: [0.21, 0.56, 0.54], rot: [0, 0.24, 0], size: 0.095, irisCol: '#72efdd' })
  ];
  for (const s of [-1, 1]) crabParts.push({ geo: new THREE.SphereGeometry(0.21, 10, 8), pos: [s * 0.68, 0.45, 0.42], scale: [1, 0.75, 1.3], color: '#ff5c8a', disposeGeo: true });
  return { slime: mergeVertexParts(slimeParts), puffer: mergeVertexParts(pufferParts), crab: mergeVertexParts(crabParts) };
}

function buildQuestWorldGeos() {
  const boardGeo = mergeVertexParts([
    // Stone base footings
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 0.30, 8), pos: [-0.95, 0.15, 0], color: '#c6bed6', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 0.30, 8), pos: [0.95, 0.15, 0], color: '#c6bed6', disposeGeo: true },
    // Carved timber posts + crossbeam
    { geo: new THREE.CylinderGeometry(0.13, 0.16, 2.55, 10), pos: [-0.95, 1.40, 0], color: '#9c6644', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.13, 0.16, 2.55, 10), pos: [0.95, 1.40, 0], color: '#9c6644', disposeGeo: true },
    // Framed notice board + warm parchment
    { geo: new THREE.BoxGeometry(2.45, 1.52, 0.18), pos: [0, 1.86, 0], color: '#b07d4f', disposeGeo: true },
    { geo: new THREE.BoxGeometry(2.10, 1.18, 0.22), pos: [0, 1.86, 0], color: '#fff8ec', disposeGeo: true },
    // Pinned colorful quest flyers + gold thumbtacks
    { geo: new THREE.BoxGeometry(0.54, 0.68, 0.24), pos: [-0.58, 1.92, 0.02], rot: [0, 0, 0.06], color: '#ffe5ec', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.54, 0.62, 0.24), pos: [0.04, 1.84, 0.02], rot: [0, 0, -0.05], color: '#e0fbfc', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.50, 0.64, 0.24), pos: [0.62, 1.94, 0.02], rot: [0, 0, 0.04], color: '#fff3b0', disposeGeo: true },
    // Pitched shingled gable roof + ridge beam
    { geo: new THREE.BoxGeometry(2.80, 0.14, 0.56), pos: [0, 2.74, 0.22], rot: [0.42, 0, 0], color: '#8a5a44', disposeGeo: true },
    { geo: new THREE.BoxGeometry(2.80, 0.14, 0.56), pos: [0, 2.74, -0.22], rot: [-0.42, 0, 0], color: '#8a5a44', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.10, 0.10, 2.86, 8), pos: [0, 2.88, 0], rot: [0, 0, Math.PI / 2], color: '#ffd166', disposeGeo: true }
  ]);
  const bangGeo = mergeVertexParts([
    { geo: new THREE.ConeGeometry(0.18, 0.55, 8), pos: [0, 0.35, 0], rot: [Math.PI, 0, 0], color: '#ff4d88', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.13, 8, 8), pos: [0, -0.05, 0], color: '#ffd166', disposeGeo: true }
  ]);
  const chestBaseGeo = mergeVertexParts([
    // Stepped walnut & brass plinth + 4 turned bun feet
    { geo: new THREE.BoxGeometry(1.78, 0.14, 1.28), pos: [0, 0.12, 0], color: '#7f5539', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.12, 10, 8), pos: [-0.76, 0.06, -0.52], scale: [1.1, 0.7, 1.1], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.12, 10, 8), pos: [0.76, 0.06, -0.52], scale: [1.1, 0.7, 1.1], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.12, 10, 8), pos: [-0.76, 0.06, 0.52], scale: [1.1, 0.7, 1.1], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.SphereGeometry(0.12, 10, 8), pos: [0.76, 0.06, 0.52], scale: [1.1, 0.7, 1.1], color: '#ffd166', disposeGeo: true },
    // Carved mahogany/amber vault body + flared gold rim
    { geo: new THREE.BoxGeometry(1.60, 0.66, 1.10), pos: [0, 0.48, 0], color: '#d4891c', disposeGeo: true },
    { geo: new THREE.BoxGeometry(1.70, 0.13, 1.20), pos: [0, 0.78, 0], color: '#ffd166', disposeGeo: true },
    // Ornate corner & center gold straps + rivets
    { geo: new THREE.BoxGeometry(0.14, 0.68, 1.16), pos: [-0.68, 0.48, 0], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.14, 0.68, 1.16), pos: [0.68, 0.48, 0], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.12, 0.68, 1.16), pos: [0, 0.48, 0], color: '#ffbe0b', disposeGeo: true },
    // Side brass ring handles
    { geo: new THREE.TorusGeometry(0.14, 0.035, 8, 14), pos: [-0.84, 0.48, 0], rot: [0, Math.PI / 2, 0], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.TorusGeometry(0.14, 0.035, 8, 14), pos: [0.84, 0.48, 0], rot: [0, Math.PI / 2, 0], color: '#ffd166', disposeGeo: true },
    // Front lock escutcheon plate
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), pos: [0, 0.62, 0.56], rot: [Math.PI / 2, 0, 0], color: '#ffd166', disposeGeo: true }
  ]);
  const chestLidGeo = mergeVertexParts([
    { geo: new THREE.CylinderGeometry(0.56, 0.56, 1.58, 16, 1, false, 0, Math.PI), pos: [0, 0, 0.55], rot: [0, 0, Math.PI / 2], color: '#f4a261', disposeGeo: true },
    // Three vaulted gold ribs
    { geo: new THREE.CylinderGeometry(0.59, 0.59, 0.14, 16, 1, false, 0, Math.PI), pos: [-0.68, 0, 0.55], rot: [0, 0, Math.PI / 2], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.59, 0.59, 0.12, 16, 1, false, 0, Math.PI), pos: [0, 0, 0.55], rot: [0, 0, Math.PI / 2], color: '#ffbe0b', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.59, 0.59, 0.14, 16, 1, false, 0, Math.PI), pos: [0.68, 0, 0.55], rot: [0, 0, Math.PI / 2], color: '#ffd166', disposeGeo: true },
    // Molded lid rim + front ruby gem clasp + crown finial
    { geo: new THREE.BoxGeometry(1.68, 0.14, 1.18), pos: [0, 0.04, 0.55], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.16, 0), pos: [0, 0.02, 1.14], color: '#ff4d88', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.15, 0), pos: [0, 0.64, 0.55], color: '#ffd166', disposeGeo: true }
  ]);
  const portalGeo = mergeVertexParts([
    // Stepped stone pillar bases + fluted stone columns + carved capitals
    { geo: new THREE.CylinderGeometry(1.25, 1.45, 0.48, 8), pos: [-2.6, 0.24, 0], color: '#5b4b6e', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(1.25, 1.45, 0.48, 8), pos: [2.6, 0.24, 0], color: '#5b4b6e', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.76, 0.96, 4.1, 12), pos: [-2.6, 2.4, 0], color: '#78688c', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.76, 0.96, 4.1, 12), pos: [2.6, 2.4, 0], color: '#78688c', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(1.06, 0.82, 0.42, 8), pos: [-2.6, 4.4, 0], color: '#9d8cb5', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(1.06, 0.82, 0.42, 8), pos: [2.6, 4.4, 0], color: '#9d8cb5', disposeGeo: true },
    // Carved archway + keystone + glowing crystal sconces
    { geo: new THREE.TorusGeometry(2.6, 0.62, 10, 22, Math.PI), pos: [0, 4.3, 0], color: '#8b79a3', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.95, 1.15, 1.35), pos: [0, 6.85, 0], color: '#b4a5cc', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.56, 0), pos: [0, 7.85, 0], color: '#72efdd', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.32, 0), pos: [-2.6, 4.92, 0], color: '#ffd166', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.32, 0), pos: [2.6, 4.92, 0], color: '#ffd166', disposeGeo: true }
  ]);
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.75); arrowShape.lineTo(0.65, -0.35); arrowShape.lineTo(0.22, -0.18);
  arrowShape.lineTo(0, -0.55); arrowShape.lineTo(-0.22, -0.18); arrowShape.lineTo(-0.65, -0.35); arrowShape.closePath();
  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  arrowGeo.rotateX(Math.PI / 2);

  // Carved Ancient "Spring Memory" Monolith Stele with moss collar, amethyst crystals & temple lantern eaves (1 batched draw call!)
  const loreBaseGeo = mergeVertexParts([
    // Stepped octagonal carved granite plinth + soft moss cushion ring
    { geo: new THREE.CylinderGeometry(1.06, 1.24, 0.24, 8), pos: [0, 0.12, 0], color: '#9c95a6', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.86, 0.98, 0.16, 8), pos: [0, 0.30, 0], color: '#b6aebc', disposeGeo: true },
    { geo: new THREE.TorusGeometry(0.94, 0.09, 7, 16), pos: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0], color: '#6ea46d', disposeGeo: true },
    // 4 faceted amethyst & quartz crystal spires sprouting around the moss base
    { geo: new THREE.CylinderGeometry(0.02, 0.14, 0.62, 5), pos: [-0.74, 0.50, 0.34], rot: [0.22, 0.4, 0.34], color: '#c48df2', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.015, 0.10, 0.42, 5), pos: [-0.56, 0.42, 0.52], rot: [0.35, 0.2, 0.16], color: '#e2c4ff', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.02, 0.13, 0.56, 5), pos: [0.76, 0.48, -0.26], rot: [-0.18, 0.6, -0.32], color: '#b07ee8', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.015, 0.09, 0.38, 5), pos: [0.64, 0.40, 0.42], rot: [0.28, -0.3, -0.26], color: '#90e0ef', disposeGeo: true },
    // Carved stone monolith tablet shaft + side pilasters + gilded bronze frieze bands
    { geo: new THREE.BoxGeometry(1.04, 1.54, 0.54), pos: [0, 1.10, 0], color: '#dbd4ca', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.16, 1.50, 0.60), pos: [-0.52, 1.10, 0], color: '#c5beb4', disposeGeo: true },
    { geo: new THREE.BoxGeometry(0.16, 1.50, 0.60), pos: [0.52, 1.10, 0], color: '#c5beb4', disposeGeo: true },
    { geo: new THREE.BoxGeometry(1.24, 0.11, 0.68), pos: [0, 0.42, 0], color: '#e0b95d', disposeGeo: true },
    { geo: new THREE.BoxGeometry(1.24, 0.11, 0.68), pos: [0, 1.84, 0], color: '#e0b95d', disposeGeo: true },
    // Lantern gallery cornice, 4 corner stone pillars, tiered pagoda temple roof & golden lotus finial
    { geo: new THREE.BoxGeometry(1.36, 0.16, 0.84), pos: [0, 1.96, 0], color: '#a89fb4', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.06, 0.072, 0.62, 6), pos: [-0.46, 2.34, -0.28], color: '#d0c8be', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.06, 0.072, 0.62, 6), pos: [0.46, 2.34, -0.28], color: '#d0c8be', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.06, 0.072, 0.62, 6), pos: [-0.46, 2.34, 0.28], color: '#d0c8be', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.06, 0.072, 0.62, 6), pos: [0.46, 2.34, 0.28], color: '#d0c8be', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.84, 1.22, 0.18, 6), pos: [0, 2.68, 0], color: '#787189', disposeGeo: true },
    { geo: new THREE.CylinderGeometry(0.18, 0.94, 0.42, 6), pos: [0, 2.94, 0], color: '#686079', disposeGeo: true },
    { geo: new THREE.OctahedronGeometry(0.20, 0), pos: [0, 3.26, 0], color: '#ffd166', disposeGeo: true }
  ]);
  return { boardGeo, bangGeo, chestBaseGeo, chestLidGeo, portalGeo, arrowGeo, loreBaseGeo };
}

function makeInst(scene, geo, mat, cap, skipList) {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = false;
  m.visible = false;
  m.count = 0;
  scene.add(m);
  if (skipList) skipList.push(m);
  return m;
}

function createVisualRig(scene, app) {
  const questMeshes = [];
  const eGeos = buildEnemyGeos();
  const qGeos = buildQuestWorldGeos();
  const eMat = applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.04 }), { rimStrength: 0.26, celCrisp: 0.30 });
  const teleRingGeo = new THREE.RingGeometry(0.90, 1.0, 24); teleRingGeo.rotateX(-Math.PI / 2);
  const teleFillGeo = new THREE.CircleGeometry(0.90, 22); teleFillGeo.rotateX(-Math.PI / 2);

  const slimeInst = makeInst(scene, eGeos.slime, eMat, MAX_CRITTERS, questMeshes);
  const pufferInst = makeInst(scene, eGeos.puffer, eMat, MAX_CRITTERS, questMeshes);
  const crabInst = makeInst(scene, eGeos.crab, eMat, MAX_CRITTERS, questMeshes);
  const teleRingInst = makeInst(scene, teleRingGeo, new THREE.MeshBasicMaterial({ color: '#ff5c8a', transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }), MAX_TELEGRAPHS, questMeshes);
  const teleFillInst = makeInst(scene, teleFillGeo, new THREE.MeshBasicMaterial({ color: '#ff5c8a', transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }), MAX_TELEGRAPHS, questMeshes);

  const boardInst = makeInst(scene, qGeos.boardGeo, eMat, QUEST_BOARDS.length, questMeshes);
  const bangInst = makeInst(
    scene,
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: '#ffe082', emissive: '#ffaa22', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.3 }),
    QUEST_BOARDS.length,
    questMeshes
  );
  const chestBaseInst = makeInst(scene, qGeos.chestBaseGeo, eMat, GOLDEN_CHEST_SPOTS.length + CAVE_DEFS.length, questMeshes);
  const chestLidInst = makeInst(scene, qGeos.chestLidGeo, eMat, GOLDEN_CHEST_SPOTS.length + CAVE_DEFS.length, questMeshes);
  const portalInst = makeInst(scene, qGeos.portalGeo, eMat, CAVE_DEFS.length, questMeshes);

  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: '#e0f7ff', emissive: '#9d4edd', emissiveIntensity: 0.06, transparent: true, opacity: 0.16, roughness: 0.32, clearcoat: 0.20, iridescence: 0.35, envMapIntensity: 0.35, depthWrite: false });
  const bubbleInst = makeInst(scene, new THREE.IcosahedronGeometry(1.18, 1), bubbleMat, 12, questMeshes);
  const bubbleHaloInst = makeInst(scene, new THREE.TorusGeometry(1.52, 0.045, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.72 }), 12, questMeshes);
  const pipInst = makeInst(scene, new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 36, questMeshes);
  const guideWispInst = makeInst(
    scene,
    makeStarShapeGeo(0.22, 0.085, 4, 0.055),
    new THREE.MeshStandardMaterial({ color: '#fff8dc', emissive: '#ffd166', emissiveIntensity: 0.42, roughness: 0.32, metalness: 0.25 }),
    5,
    questMeshes
  );

  // Hand-painted Quest Corkboard Flyers overlay mounted flush on both faces of prop_notice_board.glb
  const boardPosterTex = new THREE.TextureLoader().load('./assets/capy/textures/notice_board_flyers.jpg');
  boardPosterTex.colorSpace = THREE.SRGBColorSpace;
  boardPosterTex.anisotropy = 4;
  const posterFront = new THREE.PlaneGeometry(1.78, 1.16);
  posterFront.translate(0, 1.88, 0.222);
  const posterBack = new THREE.PlaneGeometry(1.78, 1.16);
  posterBack.rotateY(Math.PI);
  posterBack.translate(0, 1.88, 0.098);
  const boardPosterGeo = BufferGeometryUtils.mergeGeometries([posterFront, posterBack], false);
  posterFront.dispose();
  posterBack.dispose();
  const boardPosterInst = makeInst(
    scene,
    boardPosterGeo,
    new THREE.MeshStandardMaterial({
      map: boardPosterTex,
      emissiveMap: boardPosterTex,
      emissive: '#ffffff',
      emissiveIntensity: 0.16,
      roughness: 0.88,
      metalness: 0.02
    }),
    QUEST_BOARDS.length,
    questMeshes
  );

  const guideArrow = new THREE.Mesh(
    qGeos.arrowGeo,
    new THREE.MeshStandardMaterial({ color: '#f6c867', emissive: '#ffaa22', emissiveIntensity: 0.28, roughness: 0.32, metalness: 0.35, transparent: true, opacity: 0.86 })
  );
  guideArrow.scale.setScalar(0.54);
  guideArrow.visible = guideArrow.castShadow = false;
  scene.add(guideArrow); questMeshes.push(guideArrow);

  const keyAltar = new THREE.Mesh(
    mergeVertexParts([
      { geo: new THREE.CylinderGeometry(1.1, 1.4, 0.8, 8), pos: [0, 0.4, 0], color: '#5e548e', disposeGeo: true },
      { geo: new THREE.TorusGeometry(0.32, 0.09, 8, 16), pos: [0, 1.8, 0], color: '#ffd166', disposeGeo: true },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.75, 6), pos: [0, 1.25, 0], color: '#ffd166', disposeGeo: true }
    ]),
    new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffd166', emissiveIntensity: 0.20, roughness: 0.42 })
  );
  keyAltar.castShadow = false;
  scene.add(keyAltar); questMeshes.push(keyAltar);

  const storyStarInst = makeInst(
    scene, makeStarShapeGeo(0.55, 0.24, 5, 0.16),
    new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ff9f1c', emissiveIntensity: 0.35, roughness: 0.36 }),
    12, questMeshes
  );

  // 11 Ancient "Spring Memory" Carved Monolith Steles + Glowing Golden Rune Medallions
  const loreTexLoader = new THREE.TextureLoader();
  const loreRockDiff = loreTexLoader.load('./assets/capy/textures/rock_diff.jpg');
  loreRockDiff.colorSpace = THREE.SRGBColorSpace;
  loreRockDiff.wrapS = loreRockDiff.wrapT = THREE.RepeatWrapping;
  loreRockDiff.repeat.set(1.5, 1.5);
  const loreRockNor = loreTexLoader.load('./assets/capy/textures/rock_nor.jpg');
  loreRockNor.colorSpace = THREE.NoColorSpace;
  loreRockNor.wrapS = loreRockNor.wrapT = THREE.RepeatWrapping;
  loreRockNor.repeat.set(1.5, 1.5);
  const loreRuneTex = loreTexLoader.load('./assets/capy/textures/lore_rune_medallion.png');
  loreRuneTex.colorSpace = THREE.SRGBColorSpace;
  loreRuneTex.anisotropy = 4;

  const loreStoneMat = applyCelRimShader(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: loreRockDiff,
      normalMap: loreRockNor,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.86,
      metalness: 0.04
    }),
    { rimStrength: 0.18, celCrisp: 0.22 }
  );
  const loreBaseInst = makeInst(scene, qGeos.loreBaseGeo, loreStoneMat, LORE_STONES.length, questMeshes);
  loreBaseInst.receiveShadow = true;

  // Front & back glowing carved golden spiral-wave rune crests flush on every Lore Stone tablet
  const runeFront = new THREE.PlaneGeometry(0.92, 0.92);
  runeFront.translate(0, 1.12, 0.285);
  const runeBack = new THREE.PlaneGeometry(0.92, 0.92);
  runeBack.rotateY(Math.PI);
  runeBack.translate(0, 1.12, -0.285);
  const loreRuneGeo = BufferGeometryUtils.mergeGeometries([runeFront, runeBack], false);
  runeFront.dispose();
  runeBack.dispose();
  const loreRuneInst = makeInst(
    scene,
    loreRuneGeo,
    new THREE.MeshStandardMaterial({
      map: loreRuneTex,
      emissiveMap: loreRuneTex,
      emissive: '#ffd166',
      emissiveIntensity: 0.85,
      transparent: true,
      alphaTest: 0.05,
      roughness: 0.34,
      metalness: 0.20,
      depthWrite: false
    }),
    LORE_STONES.length,
    questMeshes
  );

  const loreCoreGeo = new THREE.OctahedronGeometry(0.28, 0);
  loreCoreGeo.scale(0.85, 1.25, 0.85);
  const loreCoreInst = makeInst(
    scene, loreCoreGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffe4a0', emissiveIntensity: 0.50, roughness: 0.30, metalness: 0.06 }),
    LORE_STONES.length, questMeshes
  );
  const loreRingGeo = new THREE.TorusGeometry(0.88, 0.042, 6, 24);
  loreRingGeo.rotateX(Math.PI / 2);
  const loreRingInst = makeInst(
    scene, loreRingGeo,
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.72, depthWrite: false }),
    LORE_STONES.length, questMeshes
  );

  if (app.World) app.World.guideArrow = guideArrow;
  const visObj = {
    slimeInst, pufferInst, crabInst, teleRingInst, teleFillInst,
    boardInst, boardPosterInst, bangInst, chestBaseInst, chestLidInst, chestGlbInst: null,
    boardGlb: null, slimeGlb: null, pufferGlb: null, crabGlb: null,
    portalInst, bubbleInst, bubbleHaloInst, pipInst, guideWispInst, guideArrow, keyAltar, storyStarInst,
    loreBaseInst, loreRuneInst, loreCoreInst, loreRingInst, questMeshes
  };
  const mountMultiGlb = (id, maxCount, fallbackInst, assignKey, castSh = true) => {
    loadWorldAsset(id).then(({ parts }) => {
      const meshes = parts.map(p => {
        const mat = p.mat.clone();
        mat.envMapIntensity = 1.02;
        const m = makeInst(scene, p.geo, mat, maxCount, questMeshes);
        m.castShadow = castSh;
        m.receiveShadow = true;
        return m;
      });
      visObj[assignKey] = {
        setMatrixAt(i, mat4) { for (const m of meshes) m.setMatrixAt(i, mat4); },
        sync(cnt) {
          for (const m of meshes) {
            m.count = cnt;
            m.visible = cnt > 0;
            if (cnt > 0) m.instanceMatrix.needsUpdate = true;
          }
          if (fallbackInst) fallbackInst.visible = false;
        }
      };
      if (fallbackInst) fallbackInst.visible = false;
    }).catch(() => {});
  };
  mountMultiGlb('prop_notice_board', QUEST_BOARDS.length, boardInst, 'boardGlb', true);
  mountMultiGlb('critter_slime', MAX_CRITTERS, slimeInst, 'slimeGlb', true);
  mountMultiGlb('critter_puffer', MAX_CRITTERS, pufferInst, 'pufferGlb', true);
  mountMultiGlb('critter_crab', MAX_CRITTERS, crabInst, 'crabGlb', true);
  loadWorldAsset('prop_treasure_chest').then(({ parts }) => {
    const p = parts[0];
    const mat = p.mat.clone();
    mat.metalness = 0.22; mat.roughness = 0.56; mat.envMapIntensity = 0.72;
    const inst = makeInst(scene, p.geo, mat, GOLDEN_CHEST_SPOTS.length + CAVE_DEFS.length, questMeshes);
    inst.castShadow = true; inst.receiveShadow = true;
    visObj.chestGlbInst = inst;
    chestBaseInst.visible = false;
    chestLidInst.visible = false;
  }).catch(() => {});
  return visObj;
}

function buildInitialCritters(app) {
  const ka = WORLD_LAYOUT.KEY_ALTAR;
  const specs = [
    ['slime', 'meadow', -42, 18, 0], ['slime', 'meadow', -268, -6, -1], ['slime', 'meadow', -325, -45, -1],
    ['slime', 'meadow', -378, 30, 2], ['slime', 'meadow', -290, 56, -1], ['slime', 'meadow', -425, -24, -1],
    ['crab', 'lagoon', 240, 22, -1], ['crab', 'lagoon', 298, -28, -1], ['crab', 'lagoon', 355, 62, -1], ['crab', 'lagoon', 268, 82, -1],
    ['puffer', 'marsh', -62, 275, -1], ['puffer', 'marsh', 35, 315, -1], ['puffer', 'marsh', -78, 345, -1], ['puffer', 'marsh', 72, 270, -1],
    ['crab', 'cavern', -48, -245, -1], ['crab', 'cavern', 54, -275, -1], ['crab', 'cavern', -42, -325, -1],
    ['slime', 'forest', -730, -210, -1], ['puffer', 'forest', -820, -265, -1], ['slime', 'forest', -695, -285, -1],
    ['slime', 'forest', -845, -195, -1], ['puffer', 'forest', -760, -325, -1], ['slime', 'forest', -705, -155, -1],
    ['slime', 'hills', -710, 495, -1], ['puffer', 'hills', -805, 555, -1], ['slime', 'hills', -745, 615, -1],
    ['puffer', 'hills', -845, 515, -1], ['slime', 'hills', -675, 585, -1], ['puffer', 'hills', -785, 665, -1],
    ['crab', 'grotto', ka.x - 9, ka.z + 8, -1, true], ['crab', 'grotto', ka.x + 9, ka.z + 8, -1, true], ['crab', 'grotto', ka.x, ka.z - 10, -1, true],
    ['crab', 'grotto', -85, -755, -1], ['crab', 'grotto', 95, -780, -1],
    ['puffer', 'peaks', 675, -570, -1], ['crab', 'peaks', 755, -635, -1], ['puffer', 'peaks', 725, -735, -1], ['crab', 'peaks', 825, -665, -1],
    ['crab', 'boardwalk', 748, 358, -1], ['crab', 'boardwalk', 798, 378, -1], ['crab', 'boardwalk', 762, 404, -1],
    ['slime', 'canyon', -42, 710, -1], ['crab', 'canyon', 58, 755, -1], ['slime', 'canyon', -78, 785, -1], ['crab', 'canyon', 42, 825, -1]
  ];
  return specs.map(([type, biome, hx, hz, sqGuardIdx, isKeyGuard], idx) => ({
    id: `cr_${idx}`, type, biome, hx, hz, x: hx, z: hz,
    sqGuardIdx: sqGuardIdx >= 0 ? sqGuardIdx : -1, isKeyGuard: Boolean(isKeyGuard),
    isCave: false, caveIdx: -1, cured: false, respawnT: 0,
    ai: 'patrol', timer: (idx % 5) * 0.35, tx: hx, tz: hz, teleR: 2.8, phase: idx * 0.9, hopY: 0,
    y: app.surfaceY(hx, hz)
  }));
}

function getAllBoardQuestsData(appRef) {
  const { G } = appRef;
  const out = [];
  for (const b of QUEST_BOARDS) {
    for (const q of b.boardQuests) {
      const st = G.boardQuests?.[q.id] || {};
      const progress = Math.min(q.targetCount, st.progress || 0);
      const completed = progress >= q.targetCount;
      if (completed && G.boardQuests?.[q.id] && !G.boardQuests[q.id].completed) {
        G.boardQuests[q.id].completed = true;
      }
      out.push({
        ...q,
        desc: getNoticeBoardStoryHook(q.id, q.desc),
        boardId: b.id, biome: b.biome,
        accepted: Boolean(st.accepted), claimed: Boolean(st.claimed),
        progress, completed,
        pinned: G.pinnedQuest === q.id
      });
    }
  }
  return out;
}

function getStoryListData(appRef) {
  const { G } = appRef;
  return STORY_DEFS.map(st => {
    const sq = SQUISHIES[st.sqIndex];
    const step = G.storyStep?.[st.sqIndex] || 0;
    const done = Boolean(G.storyDone?.[st.sqIndex]);
    const actIdx = clamp(step, 0, 2);
    const spaRingR = WORLD_LAYOUT.SPA_RADIUS + 3.0;
    const dest = step === 1 ? { x: st.x, z: st.z } : { x: Math.cos((st.sqIndex / 12) * TAU) * spaRingR, z: Math.sin((st.sqIndex / 12) * TAU) * spaRingR };
    return {
      id: `story_${st.sqIndex}`, sqIndex: st.sqIndex, name: sq.name, sp: sq.sp,
      title: st.title, biome: st.biome, unlocked: Boolean(G.squishies?.[st.sqIndex]),
      step, done, desc: st.acts[actIdx], x: dest.x, z: dest.z,
      pinned: G.pinnedQuest === `story_${st.sqIndex}`, rewardStar: st.rewardStar
    };
  });
}

const QUEST_CULL_DIST = 165;

function syncStaticVisuals(vis, appRef) {
  const { G, P } = appRef;
  const allBoardQ = getAllBoardQuestsData(appRef);
  let bCount = 0, bangCount = 0;
  QUEST_BOARDS.forEach((b, i) => {
    if (dist2(P.x, P.z, b.x, b.z) > QUEST_CULL_DIST) return;
    const gy = appRef.surfaceY(b.x, b.z);
    _dummy.position.set(b.x, gy, b.z);
    _dummy.rotation.set(0, Math.atan2(-b.x, -b.z), 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    if (vis.boardGlb) vis.boardGlb.setMatrixAt(bCount, _dummy.matrix);
    if (vis.boardPosterInst) vis.boardPosterInst.setMatrixAt(bCount, _dummy.matrix);
    vis.boardInst.setMatrixAt(bCount++, _dummy.matrix);
    if (allBoardQ.some(q => q.boardId === b.id && !q.claimed)) {
      _dummy.position.set(b.x, gy + 3.25 + Math.sin(appRef.gTime * 3.8 + i) * 0.14, b.z);
      _dummy.rotation.set(0, appRef.gTime * 2.1 + i, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      vis.bangInst.setMatrixAt(bangCount++, _dummy.matrix);
    }
  });
  if (vis.boardGlb) {
    vis.boardGlb.sync(bCount);
    if (vis.boardPosterInst) {
      vis.boardPosterInst.count = bCount;
      vis.boardPosterInst.visible = bCount > 0;
      if (bCount > 0) vis.boardPosterInst.instanceMatrix.needsUpdate = true;
    }
  } else {
    vis.boardInst.count = bCount; vis.boardInst.visible = bCount > 0;
    if (bCount > 0) vis.boardInst.instanceMatrix.needsUpdate = true;
    if (vis.boardPosterInst) vis.boardPosterInst.visible = false;
  }
  vis.bangInst.count = bangCount; vis.bangInst.visible = bangCount > 0;
  if (bangCount > 0) vis.bangInst.instanceMatrix.needsUpdate = true;

  let cCount = 0, pCount = 0;
  GOLDEN_CHEST_SPOTS.forEach((ch, i) => {
    if (dist2(P.x, P.z, ch.x, ch.z) > QUEST_CULL_DIST) return;
    const gy = appRef.surfaceY(ch.x, ch.z);
    const yaw = Math.atan2(-ch.x, -ch.z);
    const opened = Boolean(G.goldenChests?.[i]);
    _dummy.position.set(ch.x, gy, ch.z); _dummy.rotation.set(0, yaw, 0); _dummy.scale.setScalar(opened ? 0.86 : 1.02); _dummy.updateMatrix();
    if (vis.chestGlbInst) vis.chestGlbInst.setMatrixAt(cCount, _dummy.matrix);
    vis.chestBaseInst.setMatrixAt(cCount, _dummy.matrix);
    _dummy.position.set(ch.x - Math.sin(yaw) * 0.56, gy + 0.72, ch.z - Math.cos(yaw) * 0.56);
    _dummy.rotation.set(opened ? -1.65 : 0, yaw, 0);
    _dummy.updateMatrix();
    vis.chestLidInst.setMatrixAt(cCount++, _dummy.matrix);
  });
  CAVE_DEFS.forEach((cv, i) => {
    if (dist2(P.x, P.z, cv.x, cv.z) > QUEST_CULL_DIST) return;
    const gy = appRef.surfaceY(cv.x, cv.z);
    _dummy.position.set(cv.x, gy, cv.z);
    _dummy.rotation.set(0, Math.atan2(-cv.x, -cv.z), 0);
    _dummy.scale.setScalar(1); _dummy.updateMatrix();
    vis.portalInst.setMatrixAt(pCount++, _dummy.matrix);
    if (G.cavesCleared?.[i]) {
      const rx = cv.x + 2.8, rz = cv.z + 2.8, ry = appRef.surfaceY(rx, rz);
      _dummy.position.set(rx, ry, rz); _dummy.rotation.set(0, 0, 0); _dummy.scale.setScalar(0.92); _dummy.updateMatrix();
      if (vis.chestGlbInst) vis.chestGlbInst.setMatrixAt(cCount, _dummy.matrix);
      vis.chestBaseInst.setMatrixAt(cCount, _dummy.matrix);
      _dummy.position.set(rx, ry + 0.68, rz - 0.52); _dummy.rotation.set(-1.6, 0, 0); _dummy.updateMatrix();
      vis.chestLidInst.setMatrixAt(cCount++, _dummy.matrix);
    }
  });
  vis.portalInst.count = pCount; vis.portalInst.visible = pCount > 0;
  if (vis.chestGlbInst) {
    vis.chestGlbInst.count = cCount;
    vis.chestGlbInst.visible = cCount > 0;
    vis.chestBaseInst.visible = vis.chestLidInst.visible = false;
    if (cCount > 0) vis.chestGlbInst.instanceMatrix.needsUpdate = true;
  } else {
    vis.chestBaseInst.count = vis.chestLidInst.count = cCount;
    vis.chestBaseInst.visible = vis.chestLidInst.visible = cCount > 0;
    if (cCount > 0) vis.chestBaseInst.instanceMatrix.needsUpdate = vis.chestLidInst.instanceMatrix.needsUpdate = true;
  }
  if (pCount > 0) vis.portalInst.instanceMatrix.needsUpdate = true;

  // 11 Ancient "Spring Memory" Lore Stones / Lanterns
  const loreFound = ensureLoreFound(G);
  let lCount = 0;
  for (let i = 0; i < LORE_STONES.length; i++) {
    const st = LORE_STONES[i];
    if (dist2(P.x, P.z, st.x, st.z) > QUEST_CULL_DIST) continue;
    const gy = appRef.surfaceY(st.x, st.z);
    const found = Boolean(loreFound[i]);
    _dummy.position.set(st.x, gy, st.z);
    _dummy.rotation.set(0, Math.atan2(-st.x, -st.z), 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    vis.loreBaseInst.setMatrixAt(lCount, _dummy.matrix);
    vis.loreRuneInst.setMatrixAt(lCount, _dummy.matrix);
    vis.loreRuneInst.setColorAt(lCount, _col.set(found ? '#fff4c2' : '#ffd878'));

    const bob = Math.sin(appRef.gTime * 2.6 + i * 0.9) * 0.06;
    _dummy.position.set(st.x, gy + 2.34 + bob, st.z);
    _dummy.rotation.set(0, appRef.gTime * (found ? 0.9 : 1.7) + i, 0);
    _dummy.scale.setScalar(found ? 0.95 : (1.06 + Math.sin(appRef.gTime * 3.4 + i) * 0.08));
    _dummy.updateMatrix();
    vis.loreCoreInst.setMatrixAt(lCount, _dummy.matrix);
    vis.loreCoreInst.setColorAt(lCount, _col.set(found ? '#ffe89c' : st.col));

    const ringY = found ? gy + 3.20 : gy + 2.42 + Math.sin(appRef.gTime * 2.2 + i) * 0.14;
    _dummy.position.set(st.x, ringY, st.z);
    _dummy.rotation.set(found ? 0 : Math.sin(appRef.gTime * 1.5 + i) * 0.24, appRef.gTime * 1.15 + i, found ? 0 : Math.cos(appRef.gTime * 1.3 + i) * 0.20);
    _dummy.scale.setScalar(found ? 0.66 : (1.02 + Math.sin(appRef.gTime * 3.0 + i) * 0.08));
    _dummy.updateMatrix();
    vis.loreRingInst.setMatrixAt(lCount, _dummy.matrix);
    lCount++;
  }
  vis.loreBaseInst.count = vis.loreRuneInst.count = vis.loreCoreInst.count = vis.loreRingInst.count = lCount;
  vis.loreBaseInst.visible = vis.loreRuneInst.visible = vis.loreCoreInst.visible = vis.loreRingInst.visible = lCount > 0;
  if (lCount > 0) {
    vis.loreBaseInst.instanceMatrix.needsUpdate = true;
    vis.loreRuneInst.instanceMatrix.needsUpdate = true;
    if (vis.loreRuneInst.instanceColor) vis.loreRuneInst.instanceColor.needsUpdate = true;
    vis.loreCoreInst.instanceMatrix.needsUpdate = true;
    vis.loreRingInst.instanceMatrix.needsUpdate = true;
    if (vis.loreCoreInst.instanceColor) vis.loreCoreInst.instanceColor.needsUpdate = true;
  }
}

function syncBubblesAndGuide(vis, appRef) {
  const { G, P, gTime } = appRef;
  let bIdx = 0, pIdx = 0;
  for (let i = 0; i < 12; i++) {
    if (G.squishies?.[i]) continue;
    const sq = SQUISHIES[i], wx = sq.x, wz = i === 11 ? -113 : sq.z;
    if (dist2(P.x, P.z, wx, wz) > QUEST_CULL_DIST) continue;
    const wy = Math.max(appRef.surfaceY(wx, wz), WATER_Y - 0.12) + 0.65;
    _dummy.position.set(wx, wy, wz); _dummy.rotation.set(0, gTime * 0.6 + i, 0); _dummy.scale.setScalar(1 + Math.sin(gTime * 3 + i) * 0.04);
    _dummy.updateMatrix();
    vis.bubbleInst.setMatrixAt(bIdx, _dummy.matrix);
    _dummy.rotation.set(Math.sin(gTime * 1.7 + i) * 0.65, gTime * 1.3 + i, Math.cos(gTime * 1.4 + i) * 0.65);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    vis.bubbleHaloInst.setMatrixAt(bIdx++, _dummy.matrix);
    const maxS = SQ_MAX_STAGE[i], doneS = G.sqStage?.[i] || 0;
    for (let k = 0; k < maxS; k++) {
      const a = gTime * 2.2 + (k / maxS) * TAU;
      _dummy.position.set(wx + Math.cos(a) * 1.45, wy + 0.45, wz + Math.sin(a) * 1.45);
      _dummy.rotation.set(gTime * 2, a, 0); _dummy.scale.setScalar(1); _dummy.updateMatrix();
      vis.pipInst.setMatrixAt(pIdx, _dummy.matrix);
      vis.pipInst.setColorAt(pIdx, _col.set(k < doneS ? '#ffd166' : '#c77dff'));
      pIdx++;
    }
  }
  vis.bubbleInst.count = bIdx; vis.bubbleInst.visible = bIdx > 0;
  vis.bubbleHaloInst.count = bIdx; vis.bubbleHaloInst.visible = bIdx > 0;
  vis.pipInst.count = pIdx; vis.pipInst.visible = pIdx > 0;
  if (bIdx > 0) {
    vis.bubbleInst.instanceMatrix.needsUpdate = true;
    vis.bubbleHaloInst.instanceMatrix.needsUpdate = true;
  }
  if (pIdx > 0) {
    vis.pipInst.instanceMatrix.needsUpdate = true;
    if (vis.pipInst.instanceColor) vis.pipInst.instanceColor.needsUpdate = true;
  }

  const miss = appRef.getCurrentMission();
  const missDist = miss ? dist2(P.x, P.z, miss.x, miss.z) : 0;
  const showArrow = Boolean(G.guide && appRef.state === 'play' && miss && missDist > 4.5);
  vis.guideArrow.visible = showArrow;
  if (showArrow) {
    const a = Math.atan2(miss.x - P.x, miss.z - P.z);
    const ax = P.x + Math.sin(a) * 1.8, az = P.z + Math.cos(a) * 1.8;
    vis.guideArrow.position.set(ax, Math.max(appRef.surfaceY(ax, az), P.y, WATER_Y) + 0.38 + Math.sin(gTime * 4) * 0.08, az);
    vis.guideArrow.rotation.set(0, a, 0);
  }
  if (showArrow && missDist > 9.0) {
    const span = Math.min(12.0, missDist - 1.5);
    const a = Math.atan2(miss.x - P.x, miss.z - P.z);
    for (let w = 0; w < 5; w++) {
      const frac = ((w / 5) + gTime * 0.55) % 1;
      const r = 2.6 + frac * Math.max(1.0, span - 2.6);
      const gx = P.x + Math.sin(a) * r, gz = P.z + Math.cos(a) * r;
      const gy = Math.max(appRef.surfaceY(gx, gz), WATER_Y) + 0.55 + Math.sin(frac * Math.PI) * 1.35 + Math.sin(gTime * 4.5 + w) * 0.14;
      _dummy.position.set(gx, gy, gz);
      _dummy.rotation.set(gTime * 2.2 + w, gTime * 3.0 + w, 0);
      _dummy.scale.setScalar(0.85 + Math.sin(frac * Math.PI) * 0.45);
      _dummy.updateMatrix();
      vis.guideWispInst.setMatrixAt(w, _dummy.matrix);
      vis.guideWispInst.setColorAt(w, _col.set(w % 2 === 0 ? '#ffd166' : '#80ffdb'));
    }
    vis.guideWispInst.count = 5;
    vis.guideWispInst.visible = true;
    vis.guideWispInst.instanceMatrix.needsUpdate = true;
    if (vis.guideWispInst.instanceColor) vis.guideWispInst.instanceColor.needsUpdate = true;
  } else {
    vis.guideWispInst.count = 0;
    vis.guideWispInst.visible = false;
  }
  vis.keyAltar.position.set(KEY_ALTAR_POS.x, appRef.surfaceY(KEY_ALTAR_POS.x, KEY_ALTAR_POS.z), KEY_ALTAR_POS.z);
  vis.keyAltar.visible = !G.goldenKey && dist2(P.x, P.z, KEY_ALTAR_POS.x, KEY_ALTAR_POS.z) <= QUEST_CULL_DIST;

  let starCount = 0;
  for (const st of getStoryListData(appRef)) {
    if (!st.unlocked || st.step !== 1 || st.done || dist2(P.x, P.z, st.x, st.z) > QUEST_CULL_DIST) continue;
    _dummy.position.set(st.x, appRef.surfaceY(st.x, st.z) + 1.4 + Math.sin(gTime * 3 + st.sqIndex) * 0.18, st.z);
    _dummy.rotation.set(0, gTime * 2.2 + st.sqIndex, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    vis.storyStarInst.setMatrixAt(starCount++, _dummy.matrix);
  }
  vis.storyStarInst.count = starCount;
  vis.storyStarInst.visible = starCount > 0;
  if (starCount > 0) vis.storyStarInst.instanceMatrix.needsUpdate = true;
}

function collectQuestReflectionSkips(vis, appRef) {
  const pool = [
    ...vis.questMeshes,
    appRef.World?.npcSquishyShadowInst,
    appRef.Boss3D?.teleRing,
    appRef.Boss3D?.teleFill,
    appRef.Boss3D?.shockMesh,
    ...(appRef.World?.squishySkipMeshes || []),
    ...(appRef.World?.npcSkipMeshes || []),
    ...(appRef.PlayableSquishy3D?.skipMeshes || [])
  ];
  return Array.from(new Set(pool.filter(Boolean)));
}

function registerReflectionSkips(questsObj, vis, appRef) {
  const all = collectQuestReflectionSkips(vis, appRef);
  questsObj.reflectionSkipMeshes = all;
  if (appRef.World) {
    if (!Array.isArray(appRef.World.reflectionSkipMeshes)) appRef.World.reflectionSkipMeshes = [];
    for (const m of all) if (!appRef.World.reflectionSkipMeshes.includes(m)) appRef.World.reflectionSkipMeshes.push(m);
  }
}

export function initQuests(scene, app = DefaultApp) {
  ensureLoreFound(app.G);
  const vis = createVisualRig(scene, app);
  let critters = buildInitialCritters(app);
  let activeCave = null;

  const quests = {
    boardModal: null,
    lastToast: null,
    reflectionSkipMeshes: [],
    get vis() { return vis; },
    get critters() { return critters; },
    get activeCave() { return activeCave; },
    get activeCaveHud() {
      return activeCave ? {
        id: activeCave.id,
        name: activeCave.name,
        sub: `Wave ${activeCave.wave}/${activeCave.totalWaves} · ${activeCave.remaining} Fizzy left`,
        checkpoints: activeCave.wave - 1,
        total: activeCave.totalWaves,
        noQuit: true
      } : null;
    },
    xpNeeded,
    playSfx,

    awardXp(amount, _source = '') {
      const { G, P } = app;
      if (!amount || amount <= 0 || G.level >= 20) return;
      G.xp = (G.xp || 0) + amount;
      let leveled = false;
      while (G.level < 20 && G.xp >= xpNeeded(G.level)) {
        G.xp -= xpNeeded(G.level);
        G.level++;
        leveled = true;
        if (G.level % 4 === 0) G.maxHearts = Math.min(8, (G.maxHearts || 5) + 1);
        G.hearts = G.maxHearts || 5;
      }
      if (leveled) {
        playSfx('levelUp', () => SFX.fanfare());
        app.Juice?.celebrationShower?.(P.x, P.y + 1.2, P.z, '#ffd166');
        app.engine?.pulseBloom?.(0.24, 0.5);
        pushToast(app, `LEVEL UP! Lv. ${G.level}`, `Max Hearts: ${G.maxHearts} | +3% Speed & Sing`, '#ffd166', 4.0);
        app.saveGame();
      }
    },

    damagePlayer(srcX, srcZ, dmg = 1, appRef = app) {
      const { G, P } = appRef;
      if ((P.iFrames || 0) > 0 || appRef.state !== 'play') return;
      G.hearts = Math.max(0, (G.hearts ?? G.maxHearts ?? 5) - dmg);
      P.iFrames = 1.25;
      const a = Math.atan2(P.z - srcZ, P.x - srcX);
      P.vx = Math.cos(a) * 12; P.vz = Math.sin(a) * 12; P.vy = 6.5; P.grounded = false;
      SFX.bump();
      if (G.hearts <= 0) {
        let bestIdx = 0, bestD = Infinity;
        for (let i = 0; i < BIOME_DEFS.length; i++) {
          if (!G.waystones?.[i]) continue;
          const [wx, wz] = BIOME_DEFS[i].waystone;
          const d = dist2(P.x, P.z, wx, wz);
          if (d < bestD) { bestD = d; bestIdx = i; }
        }
        const [rx, rz] = BIOME_DEFS[bestIdx].waystone;
        P.x = rx; P.z = rz; P.y = appRef.surfaceY(rx, rz) + 0.8;
        P.vx = P.vz = 0; P.vy = 4; P.lastSafePos = { x: rx, y: P.y, z: rz };
        G.hearts = G.maxHearts || 5;
        appRef.cam._snapped = true;
        pushToast(appRef, 'Cozy Rescue!', `Returned safely to ${BIOME_DEFS[bestIdx].name} Waystone`, '#ff9ebb', 3.5);
      }
    },

    notifyProgress(goalType, amount = 1, biome = null) {
      const { G } = app;
      if (!G.boardQuests) G.boardQuests = {};
      for (const b of QUEST_BOARDS) {
        for (const q of b.boardQuests) {
          const st = G.boardQuests[q.id];
          if (!st?.accepted || st.claimed || q.goalType !== goalType) continue;
          if (biome && q.goalType === 'critters' && b.biome !== biome) continue;
          st.progress = Math.min(q.targetCount, (st.progress || 0) + amount);
          if (st.progress >= q.targetCount) {
            st.completed = true;
            if (!st._notified) {
              st._notified = true;
              pushToast(app, 'Notice Board Quest Ready!', `${q.title} — Return to Notice Board to Claim`, '#72efdd', 3.4);
            }
          }
        }
      }
      if (quests.boardModal) quests.refreshBoardModal();
    },

    notifyBoardProgress(goalType, amount = 1, biome = null) {
      quests.notifyProgress(goalType, amount, biome);
    },

    refreshBoardModal() {
      if (!quests.boardModal) return;
      const b = QUEST_BOARDS.find(x => x.id === quests.boardModal.boardId);
      if (!b) return;
      const list = getAllBoardQuestsData(app).filter(q => q.boardId === b.id);
      quests.boardModal = { ...quests.boardModal, quests: list };
    },

    openBoardModal(board) {
      const list = getAllBoardQuestsData(app).filter(q => q.boardId === board.id);
      quests.boardModal = {
        boardId: board.id, title: board.name, biome: board.biome, recLevel: board.recLevel,
        quests: list, close: () => quests.closeBoardModal()
      };
      SFX.ui(true);
    },

    closeBoardModal() {
      quests.boardModal = null;
    },

    acceptBoardQuest(questId) {
      const { G } = app;
      if (!G.boardQuests[questId]) G.boardQuests[questId] = { accepted: true, progress: 0, claimed: false };
      else G.boardQuests[questId].accepted = true;
      if (!G.pinnedQuest) G.pinnedQuest = questId;
      SFX.ui(true);
      quests.refreshBoardModal();
      app.saveGame();
    },

    claimBoardQuest(questId) {
      const { G } = app;
      const all = getAllBoardQuestsData(app);
      const q = all.find(x => x.id === questId);
      const st = G.boardQuests?.[questId];
      if (!q || !st || st.claimed || (st.progress || 0) < q.targetCount) return false;
      st.claimed = true;
      G.pearls += q.rewardPearls;
      G.tokens = (G.tokens || 0) + q.rewardTokens;
      if (G.pinnedQuest === questId) G.pinnedQuest = null;
      quests.awardXp(q.rewardXp, 'board');
      SFX.fanfare();
      pushToast(app, `Quest Claimed: ${q.title}`, `+${q.rewardPearls} Pearls, +${q.rewardTokens} Tokens, +${q.rewardXp} XP`, '#80ffdb', 3.6);
      quests.refreshBoardModal();
      app.saveGame();
      return true;
    },

    pinQuest(questId) {
      app.G.pinnedQuest = app.G.pinnedQuest === questId ? null : questId;
      quests.refreshBoardModal();
      app.saveGame();
    },

    getAllBoardQuests(appRef = app) { return getAllBoardQuestsData(appRef); },
    getStoryList(appRef = app) { return getStoryListData(appRef); },
    getLoreList(appRef = app) { return getLoreProgressSummary(appRef.G); },
    getStoryAct(appRef = app) { return getStoryAct(appRef); },
    discoverLoreForQA(idx, appRef = app) {
      const i = clamp(Math.floor(idx), 0, LORE_STONES.length - 1);
      return openLoreStone(i, appRef, true);
    },

    getTrackedMission(appRef = app) {
      const pin = appRef.G?.pinnedQuest;
      if (!pin) return null;
      if (pin.startsWith('story_')) {
        const st = getStoryListData(appRef).find(s => s.id === pin);
        if (st && !st.done) return { title: st.title, desc: st.desc, x: st.x, z: st.z, prog: `Act ${st.step + 1}/3` };
      }
      const q = getAllBoardQuestsData(appRef).find(x => x.id === pin && !x.claimed);
      if (q) {
        const b = BIOME_MAP[q.biome] || BIOME_DEFS[0];
        const [bx, bz] = q.completed && b.questBoard ? b.questBoard : b.center;
        return { title: q.title, desc: q.desc, x: bx, z: bz, prog: `${q.progress}/${q.targetCount}` };
      }
      return null;
    },

    fastTravelWaystone(idx) {
      const { G, P } = app;
      if (idx < 0 || idx >= BIOME_DEFS.length || !G.waystones?.[idx]) return false;
      const b = BIOME_DEFS[idx];
      const [wx, wz] = b.waystone;
      P.x = wx; P.z = wz; P.y = app.surfaceY(wx, wz) + 0.35;
      P.vx = P.vy = P.vz = 0; P.grounded = true;
      P.lastSafePos = { x: wx, y: P.y, z: wz };
      app.state = 'play';
      app.Dialog = null;
      quests.boardModal = null;
      app.cam._snapped = true;
      playSfx('waystone', () => SFX.glam());
      app.Juice?.celebrationShower?.(wx, P.y + 0.8, wz, '#72efdd');
      pushToast(app, `Arrived: ${b.name}`, 'Waystone Fast-Travel', '#72efdd', 3.0);
      return true;
    },

    completeRescueStageForQA(sqIdx, appRef = app) {
      const i = clamp(Math.floor(sqIdx), 0, 11);
      const { G, World } = appRef;
      if (G.squishies[i]) return true;
      const maxS = SQ_MAX_STAGE[i];
      G.sqStage[i] = Math.min(maxS, (G.sqStage[i] || 0) + 1);
      if (i === 1 && G.sqStage[i] >= maxS) World.ring?.forEach(p => { p.lit = true; });
      if (i === 4) World.tads?.forEach((t, k) => { if (k < G.sqStage[4]) t.home = true; });
      if (i === 7) World.clams?.forEach((c, k) => { if (k < G.sqStage[7]) c.open = true; });
      if (i === 8 && G.sqStage[i] >= 2) World.rings?.forEach(r => { r.lit = true; });
      if (i === 9 && G.sqStage[i] >= maxS) World.hoops?.forEach(h => { h.lit = true; });
      if (i === 10) World.chimes?.forEach((c, k) => { if (k < G.sqStage[10]) c.lit = true; });
      if (i === 11) appRef.Boss.hits = G.sqStage[11];
      if (G.sqStage[i] >= maxS) rescueSquishy(i, appRef);
      return true;
    },

    advanceStoryForQA(sqIdx, appRef = app) {
      const i = clamp(Math.floor(sqIdx), 0, 11);
      const { G } = appRef;
      if (!G.squishies[i]) rescueSquishy(i, appRef);
      G.storyStep[i] = Math.min(3, (G.storyStep[i] || 0) + 1);
      if (G.storyStep[i] >= 3 && !G.storyDone[i]) {
        G.storyDone[i] = true;
        G.pearls += 25; G.tokens = (G.tokens || 0) + 3;
        const st = STORY_DEFS[i];
        G.itemStars[st.rewardStar] = (G.itemStars[st.rewardStar] || 1) + 1;
        quests.awardXp(90, 'story');
      }
      return G.storyDone[i];
    },

    onPlayerSing(px, py, pz, singR, appRef = app) {
      const r = Math.max(11, singR * 0.78);
      for (const c of [...critters]) {
        if (!c.cured && dist2(px, pz, c.x, c.z) < r) cureCritter(c, appRef);
      }
      if (!appRef.G.squishies[0] && dist2(px, pz, SQUISHIES[0].x, SQUISHIES[0].z) < 8) {
        quests.advanceRescueStage(0, appRef);
      }
    },

    onPlayerSlam(px, py, pz, slamR = 5.2, appRef = app) {
      for (const c of [...critters]) {
        if (!c.cured && dist2(px, pz, c.x, c.z) < slamR) cureCritter(c, appRef);
      }
    },

    advanceRescueStage(sqIdx, appRef = app, targetStage = null) {
      const { G } = appRef;
      if (G.squishies[sqIdx]) return;
      const prev = G.sqStage[sqIdx] || 0;
      const next = Math.min(SQ_MAX_STAGE[sqIdx], targetStage !== null ? Math.max(prev, targetStage) : prev + 1);
      if (next <= prev) return;
      G.sqStage[sqIdx] = next;
      if (next >= SQ_MAX_STAGE[sqIdx]) rescueSquishy(sqIdx, appRef);
      else {
        playSfx('boopCure', () => SFX.pearl(next));
        pushToast(appRef, `${SQUISHIES[sqIdx].name}'s Prism Cracked!`, `Stage ${next} / ${SQ_MAX_STAGE[sqIdx]}`, '#ff9ebb', 2.4);
      }
    },

    pushToast: (text, sub, col, ttl) => pushToast(app, text, sub, col, ttl),

    getNearbyPrompt(appRef = app) { return computeNearbyPrompt(appRef, activeCave); },

    interactNearby(appRef = app) { return handleNearbyInteraction(appRef); },

    onWorldRebuild(appRef = app) {
      ensureLoreFound(appRef.G);
      critters = buildInitialCritters(appRef);
      activeCave = null;
      quests.boardModal = null;
      registerReflectionSkips(quests, vis, appRef);
    },

    update(dt, appRef = app) {
      syncStaticVisuals(vis, appRef);
      syncBubblesAndGuide(vis, appRef);
      if (appRef.state !== 'play') {
        if (appRef.InteractPrompt?._owner === 'quests') appRef.InteractPrompt = null;
        syncCritterInsts(vis, critters, appRef);
        return;
      }
      checkWaystoneDiscovery(appRef);
      updateMultiStageTriggers(appRef, critters);
      updateCritters(dt, critters, appRef);
      syncCritterInsts(vis, critters, appRef);
      const p = computeNearbyPrompt(appRef, activeCave);
      const cur = appRef.InteractPrompt;
      if (p) {
        if (!cur || cur._owner === 'quests' || (p.dist ?? 999) < (cur.dist ?? 999)) appRef.InteractPrompt = p;
      } else if (cur?._owner === 'quests') {
        appRef.InteractPrompt = null;
      }
    }
  };

  function cureCritter(c, appRef) {
    const { G, P } = appRef;
    if ((c.hp || 1) > 1) {
      c.hp -= 1;
      c.hopY = 0.9; c.ai = 'patrol'; c.timer = 0.7;
      P.iFrames = Math.max(P.iFrames || 0, 0.35);
      playSfx('boopCure', () => SFX.boing());
      appRef.Juice?.boingPuff?.(c.x, c.y + 0.9, c.z, '#ff9f1c');
      pushToast(appRef, 'Alpha Armor Cracked!', 'Boop or Sing 1 more time to cure the Cave Alpha!', '#ffd166', 2.4);
      return;
    }
    c.cured = true;
    c.respawnT = c.isCave || c.isKeyGuard ? 99999 : 35;
    G.xpStats.crittersCured = (G.xpStats.crittersCured || 0) + 1;
    G.pearls += 2;
    quests.awardXp(15, 'critter');
    quests.notifyProgress('critters', 1, c.biome);
    playSfx('boopCure', () => SFX.pearl(2));
    appRef.Juice?.collectibleBurst?.(c.x, c.y + 0.8, c.z, '#ffd166');
    if (c.sqGuardIdx >= 0 && !G.squishies[c.sqGuardIdx]) quests.advanceRescueStage(c.sqGuardIdx, appRef);
    if (c.isKeyGuard && critters.filter(x => x.isKeyGuard && !x.cured).length === 0) {
      pushToast(appRef, 'Crystal Guardians Cured!', 'Touch the Golden Key Altar to claim the Golden Key!', '#ffd166', 4.0);
    }
    if (activeCave && c.isCave) {
      const rem = critters.filter(x => x.isCave && x.caveIdx === activeCave.idx && !x.cured).length;
      activeCave.remaining = rem;
      if (rem === 0) advanceCaveWave(appRef);
    }
    if (P.iFrames < 0.2) P.iFrames = 0.2;
  }

  function spawnCaveWave(caveIdx, waveNum, appRef) {
    const cv = CAVE_DEFS[caveIdx];
    const count = 2 + waveNum;
    const types = ['slime', 'puffer', 'crab'];
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TAU;
      const cx = cv.x + Math.cos(a) * 8.5, cz = cv.z + Math.sin(a) * 8.5;
      const isAlpha = waveNum === cv.waves && k === 0;
      critters.push({
        id: `cv_${caveIdx}_${waveNum}_${k}`, type: types[(k + caveIdx) % 3], biome: cv.biome,
        hx: cv.x, hz: cv.z, x: cx, z: cz, sqGuardIdx: -1, isKeyGuard: false,
        isCave: true, caveIdx, isAlpha, hp: isAlpha ? 2 : 1, scale: isAlpha ? 1.55 : 1, cured: false, respawnT: 99999,
        ai: 'patrol', timer: 0.6 + k * 0.25, tx: cx, tz: cz, teleR: isAlpha ? 4.1 : 3.1, phase: k, hopY: 0,
        y: appRef.surfaceY(cx, cz)
      });
    }
    activeCave = { idx: caveIdx, id: cv.id, name: cv.name, recLevel: cv.recLevel, wave: waveNum, totalWaves: cv.waves, remaining: count };
    pushToast(appRef, `${cv.name}`, `Wave ${waveNum} / ${cv.waves} — Cure all Fizzy Critters!`, '#72efdd', 3.0);
  }

  function advanceCaveWave(appRef) {
    const cv = CAVE_DEFS[activeCave.idx];
    if (activeCave.wave < cv.waves) {
      spawnCaveWave(activeCave.idx, activeCave.wave + 1, appRef);
      return;
    }
    const idx = activeCave.idx;
    activeCave = null;
    critters = critters.filter(c => !c.isCave || c.caveIdx !== idx);
    appRef.G.cavesCleared[idx] = true;
    appRef.G.pearls += cv.rewardPearls;
    appRef.G.tokens = (appRef.G.tokens || 0) + cv.rewardTokens;
    quests.awardXp(110 + idx * 25, 'cave');
    quests.notifyProgress('cave', 1, cv.biome);
    playSfx('chestOpen', () => SFX.fanfare());
    appRef.Juice?.celebrationShower?.(cv.x, appRef.surfaceY(cv.x, cv.z) + 1.5, cv.z, '#ffd166');
    pushToast(appRef, 'CAVE CLEARED!', `${cv.name}: +${cv.rewardPearls} Pearls, +${cv.rewardTokens} Tokens!`, '#ffd166', 4.2);
    appRef.saveGame();
  }

  function makeQuestPrompt(text, x, yOff, z, d, appRef) {
    return { text, key: Input.usingGP ? 'A' : 'F', x, y: appRef.surfaceY(x, z) + yOff, z, dist: d, _owner: 'quests' };
  }

  function openLoreStone(idx, appRef, silentDialog = false) {
    const { G } = appRef;
    const st = LORE_STONES[idx];
    if (!st) return false;
    const loreFound = ensureLoreFound(G);
    const isNew = !loreFound[idx];
    let justCompletedAll = false;
    if (isNew) {
      loreFound[idx] = true;
      G.puzzlesSolved[`lore_${idx}`] = true;
      G.pearls = (G.pearls || 0) + 15;
      quests.awardXp(35, 'lore');
      const count = getLoreCount(G);
      playSfx('waystone', () => SFX.glam());
      const ly = appRef.surfaceY(st.x, st.z) + 2.2;
      appRef.Juice?.collectibleBurst?.(st.x, ly, st.z, st.col);
      appRef.engine?.pulseBloom?.(0.18, 0.36);
      pushToast(appRef, `Lore Stone Uncovered (${count}/${LORE_STONES.length})!`, `${st.title} · +15 Pearls, +35 XP`, '#ffd166', 3.8);
      if (count >= LORE_STONES.length && !G.puzzlesSolved.lore_chronicler_reward) {
        G.puzzlesSolved.lore_chronicler_reward = true;
        justCompletedAll = true;
        G.pearls += 60;
        G.tokens = (G.tokens || 0) + 5;
        G.itemStars['trail:stars'] = (G.itemStars['trail:stars'] || 1) + 1;
        quests.awardXp(180, 'lore_complete');
        SFX.fanfare();
        appRef.Juice?.celebrationShower?.(st.x, ly + 0.5, st.z, '#80ffdb');
        pushToast(appRef, 'Chronicler of the First Spring!', 'All 11 Lore Stones decoded! +60 Pearls, +5 Tokens, Star Upgrade!', '#80ffdb', 4.8);
      }
      appRef.saveGame();
    } else if (!silentDialog) {
      SFX.ui(true);
    }

    if (!silentDialog) {
      const count = getLoreCount(G);
      const role1 = `${st.subtitle} (${count}/${LORE_STONES.length} Lore Stones)`;
      const role2 = isNew ? `${st.subtitle} · Memory Uncovered (+15 Pearls)` : `${st.subtitle} · Carved Footnote`;
      const finalCb = justCompletedAll
        ? () => appRef.say(CHRONICLER_FINALE.speaker, CHRONICLER_FINALE.role, CHRONICLER_FINALE.col, CHRONICLER_FINALE.gill, CHRONICLER_FINALE.text, 560)
        : null;
      appRef.say(st.title, role1, st.col, '#ffd166', st.pages[0], 510, () => {
        appRef.say(st.title, role2, st.col, '#ffd166', st.pages[1], 530, finalCb);
      });
    }
    return true;
  }

  function tryInteractLoreStone(appRef) {
    const { P } = appRef;
    for (let i = 0; i < LORE_STONES.length; i++) {
      const st = LORE_STONES[i];
      if (dist2(P.x, P.z, st.x, st.z) < 5.0) {
        return openLoreStone(i, appRef, false);
      }
    }
    return false;
  }

  function computeNearbyPrompt(appRef, caveState) {
    const { G, P } = appRef;
    const loreFound = ensureLoreFound(G);
    for (let i = 0; i < LORE_STONES.length; i++) {
      const st = LORE_STONES[i], d = dist2(P.x, P.z, st.x, st.z);
      if (d < 5.0) {
        const label = loreFound[i] ? `Re-read ${st.title} (${st.numeral}/11)` : `Read Ancient Lore Stone · ${st.title}`;
        return makeQuestPrompt(label, st.x, 3.2, st.z, d, appRef);
      }
    }
    for (const b of QUEST_BOARDS) {
      const d = dist2(P.x, P.z, b.x, b.z);
      if (d < 5.2) return makeQuestPrompt(`Open ${b.name}`, b.x, 3.2, b.z, d, appRef);
    }
    for (let i = 0; i < GOLDEN_CHEST_SPOTS.length; i++) {
      const ch = GOLDEN_CHEST_SPOTS[i], d = dist2(P.x, P.z, ch.x, ch.z);
      if (!G.goldenChests[i] && d < 4.8) {
        return makeQuestPrompt(G.goldenKey ? `Open ${ch.label}` : 'Locked Chest (Need Golden Key)', ch.x, 1.8, ch.z, d, appRef);
      }
    }
    for (let i = 0; i < CAVE_DEFS.length; i++) {
      const cv = CAVE_DEFS[i], d = dist2(P.x, P.z, cv.x, cv.z);
      if (!caveState && d < 6.0) {
        const verb = G.cavesCleared[i] ? 'Replay' : 'Enter';
        return makeQuestPrompt(`${verb} ${cv.name} (Lv.${cv.recLevel})`, cv.x, 3.6, cv.z, d, appRef);
      }
    }
    const dk = dist2(P.x, P.z, KEY_ALTAR_POS.x, KEY_ALTAR_POS.z);
    if (!G.goldenKey && dk < 5.5) return makeQuestPrompt('Golden Key Altar', KEY_ALTAR_POS.x, 2.4, KEY_ALTAR_POS.z, dk, appRef);
    for (let i = 0; i < BIOME_DEFS.length; i++) {
      const [wx, wz] = BIOME_DEFS[i].waystone, dw = dist2(P.x, P.z, wx, wz);
      if (dw < 5.5) return makeQuestPrompt(`Fast-Travel · ${BIOME_DEFS[i].name} Waystone`, wx, 2.8, wz, dw, appRef);
    }
    const spaRingR = WORLD_LAYOUT.SPA_RADIUS + 3.0;
    for (let i = 0; i < 12; i++) {
      if (!G.squishies[i] || G.activeChar === `sq_${i}` || G.storyDone[i]) continue;
      const a = (i / 12) * TAU, hx = Math.cos(a) * spaRingR, hz = Math.sin(a) * spaRingR, ds = dist2(P.x, P.z, hx, hz);
      if (ds < 4.2) {
        const step = G.storyStep?.[i] || 0;
        const lbl = step === 0 ? `Hear ${SQUISHIES[i].name}'s Story (Act 1/3)` : (step === 2 ? `Complete ${SQUISHIES[i].name}'s Story (Act 3/3)` : `Ask ${SQUISHIES[i].name} About Their Memory`);
        return makeQuestPrompt(lbl, hx, 1.9, hz, ds, appRef);
      }
    }
    for (const actSt of getStoryListData(appRef)) {
      if (!actSt.unlocked || actSt.step !== 1 || actSt.done) continue;
      const dm = dist2(P.x, P.z, actSt.x, actSt.z);
      if (dm < 5.5) return makeQuestPrompt(`Start ${actSt.name}'s Memory Trial`, actSt.x, 2.0, actSt.z, dm, appRef);
    }
    return null;
  }

  function tryOpenGoldenChest(ch, i, appRef) {
    const { G } = appRef;
    if (!G.goldenKey) {
      SFX.bump();
      appRef.say('Locked Golden Chest', 'Royal Bathhouse Keepsake', '#ffd166', '#ff4d88', `Lord Wobble locked this ${ch.label} with his Royal Bathhouse Master Key before the frost closed in! Visit the Golden Key Altar far north in Starlight Geode Grotto once you unlock Aqua-Swim.`, 520);
      return;
    }
    G.goldenChests[i] = true; G.pearls += ch.pearls; G.tokens = (G.tokens || 0) + ch.tokens;
    G.itemStars[ch.starUpgradeId] = (G.itemStars[ch.starUpgradeId] || 1) + 1;
    G.xpStats.chestsOpened = (G.xpStats.chestsOpened || 0) + 1;
    quests.awardXp(80, 'chest'); quests.notifyProgress('chest', 1, ch.biome);
    playSfx('chestOpen', () => SFX.fanfare());
    appRef.Juice?.celebrationShower?.(ch.x, appRef.surfaceY(ch.x, ch.z) + 1, ch.z, '#ffd166');
    pushToast(appRef, `${ch.label} Opened!`, `+${ch.pearls} Pearls, +${ch.tokens} Tokens, Star Upgrade!`, '#ffd166', 3.6);
    appRef.saveGame();
  }

  function tryInteractBoardChestOrCave(appRef) {
    const { G, P } = appRef;
    for (const b of QUEST_BOARDS) {
      if (dist2(P.x, P.z, b.x, b.z) < 5.2) { quests.openBoardModal(b); return true; }
    }
    for (let i = 0; i < GOLDEN_CHEST_SPOTS.length; i++) {
      const ch = GOLDEN_CHEST_SPOTS[i];
      if (!G.goldenChests[i] && dist2(P.x, P.z, ch.x, ch.z) < 4.8) { tryOpenGoldenChest(ch, i, appRef); return true; }
    }
    for (let i = 0; i < CAVE_DEFS.length; i++) {
      const cv = CAVE_DEFS[i];
      if (!activeCave && dist2(P.x, P.z, cv.x, cv.z) < 6.0) {
        critters = critters.filter(c => !c.isCave);
        spawnCaveWave(i, 1, appRef);
        SFX.ui(true);
        return true;
      }
    }
    return false;
  }

  function tryInteractKeyOrWaystone(appRef) {
    const { G, P } = appRef;
    if (!G.goldenKey && dist2(P.x, P.z, KEY_ALTAR_POS.x, KEY_ALTAR_POS.z) < 5.5) {
      const remGuards = critters.filter(c => c.isKeyGuard && !c.cured).length;
      if (!appRef.hasSwim()) { appRef.say('Golden Key Trial', 'Aqua-Swim Required', '#72efdd', '#c77dff', 'Rescue 3 Squishies to unlock Aqua-Swim before challenging the Golden Key Trial!', 540); return true; }
      if (remGuards > 0) { appRef.say('Golden Key Trial', `${remGuards} Guards Remain`, '#ff5c8a', '#c77dff', `Cure the ${remGuards} Crystal Crabs guarding this altar using Jump-Boop or Sparkle Sing!`, 540); return true; }
      G.goldenKey = true; quests.awardXp(100, 'key'); SFX.fanfare();
      appRef.Juice?.celebrationShower?.(KEY_ALTAR_POS.x, appRef.surfaceY(KEY_ALTAR_POS.x, KEY_ALTAR_POS.z) + 1.5, KEY_ALTAR_POS.z, '#ffd166');
      pushToast(appRef, 'GOLDEN KEY OBTAINED!', 'Lord Wobble\'s Master Key unlocks all 10 Golden Chests!', '#ffd166', 4.2);
      appRef.say('Royal Bathhouse Master Key', 'Starlight Geode Altar', '#ffd166', '#c77dff', 'Engraved along the golden handle in shaky letters: "To whichever gentle guardian finds this—unlock the ten festival chests, share the sparkles, and please remind me how to laugh. —Wobble"', 560);
      appRef.saveGame();
      return true;
    }
    for (let i = 0; i < BIOME_DEFS.length; i++) {
      const [wx, wz] = BIOME_DEFS[i].waystone;
      if (dist2(P.x, P.z, wx, wz) < 5.5) {
        G.waystones[i] = true;
        if (appRef.UI?.openPauseTab) appRef.UI.openPauseTab(0);
        else appRef.state = 'pause';
        return true;
      }
    }
    return false;
  }

  function tryInteractStoryOrBubble(appRef) {
    const { G, P } = appRef;
    const spaRingR = WORLD_LAYOUT.SPA_RADIUS + 3.0;
    for (let i = 0; i < 12; i++) {
      if (!G.squishies[i] || G.activeChar === `sq_${i}` || G.storyDone[i]) continue;
      const a = (i / 12) * TAU, hx = Math.cos(a) * spaRingR, hz = Math.sin(a) * spaRingR;
      if (dist2(P.x, P.z, hx, hz) >= 4.2) continue;
      const st = STORY_DEFS[i], step = G.storyStep[i] || 0;
      let epilogueCb = null;
      if (step === 0) { G.storyStep[i] = 1; G.pinnedQuest = `story_${i}`; }
      else if (step === 2) {
        G.storyStep[i] = 3; G.storyDone[i] = true; G.pearls += 25; G.tokens = (G.tokens || 0) + 3;
        G.itemStars[st.rewardStar] = (G.itemStars[st.rewardStar] || 1) + 1;
        if (G.pinnedQuest === `story_${i}`) G.pinnedQuest = null;
        quests.awardXp(90, 'story'); SFX.fanfare();
        pushToast(appRef, `${SQUISHIES[i].name}'s Story Complete!`, `Verse ${st.verseNum}/12 Restored · +25 Pearls, +3 Tokens, Star Upgrade!`, '#ff9ebb', 4.2);
        if (st.epilogue) {
          epilogueCb = () => appRef.say(
            SQUISHIES[i].name,
            `Heartspring Lullaby · Verse ${st.verseNum}/12`,
            SQUISHIES[i].col,
            SQUISHIES[i].acc,
            st.epilogue,
            620
          );
        }
      }
      appRef.say(SQUISHIES[i].name, st.title, SQUISHIES[i].col, SQUISHIES[i].acc, st.acts[clamp(step, 0, 2)], 600, epilogueCb);
      appRef.saveGame();
      return true;
    }
    for (const actSt of getStoryListData(appRef)) {
      if (!actSt.unlocked || actSt.step !== 1 || actSt.done) continue;
      if (dist2(P.x, P.z, actSt.x, actSt.z) >= 5.5) continue;
      if (appRef.Challenges?.startStoryTrial) return appRef.Challenges.startStoryTrial(actSt, appRef);
      G.storyStep[actSt.sqIndex] = 2;
      playSfx('waystone', () => SFX.glam());
      appRef.Juice?.celebrationShower?.(actSt.x, appRef.surfaceY(actSt.x, actSt.z) + 1, actSt.z, '#ffd166');
      pushToast(appRef, 'Story Memory Found!', `Return to ${actSt.name} in Spa Town!`, '#ffd166', 3.5);
      appRef.saveGame();
      return true;
    }
    for (let i = 0; i < 12; i++) {
      if (G.squishies[i]) continue;
      const sq = SQUISHIES[i];
      if (dist2(P.x, P.z, sq.x, sq.z) >= 4.8) continue;
      if ((G.sqStage[i] || 0) >= SQ_MAX_STAGE[i] - 1) quests.advanceRescueStage(i, appRef, SQ_MAX_STAGE[i]);
      else appRef.say(sq.name, 'Sleepy Prism Bubble', sq.col, sq.acc, `Help crack my Prism Bubble (${G.sqStage[i] || 0}/${SQ_MAX_STAGE[i]}) by completing this zone's challenge or clearing nearby guards!`, 580);
      return true;
    }
    return false;
  }

  function handleNearbyInteraction(appRef) {
    return tryInteractLoreStone(appRef) || tryInteractBoardChestOrCave(appRef) || tryInteractKeyOrWaystone(appRef) || tryInteractStoryOrBubble(appRef);
  }

  function updateCritters(dt, list, appRef) {
    const { P, G } = appRef;
    const windup = G.cozy ? 1.55 : 1.15;
    for (const c of list) {
      if (c.cured) {
        c.respawnT -= dt;
        if (c.respawnT <= 0) { c.cured = false; c.x = c.hx; c.z = c.hz; c.ai = 'patrol'; c.timer = 1.0; }
        continue;
      }
      c.y = appRef.surfaceY(c.x, c.z);
      const d = dist2(P.x, P.z, c.x, c.z);
      if (d < 1.95 && P.y > c.y + 0.35 && P.y < c.y + 2.35 && P.vy <= 2.0) {
        P.vy = 13.8; P.grounded = false; P._varJump = false; P.coyoteT = 0; P.sx = 0.78; P.sy = 1.26;
        cureCritter(c, appRef);
        continue;
      }
      if (c.ai === 'patrol') {
        const a = appRef.gTime * 1.1 + c.phase;
        c.x = c.hx + Math.cos(a) * 2.6; c.z = c.hz + Math.sin(a) * 2.6;
        c.hopY = Math.abs(Math.sin(appRef.gTime * 4 + c.phase)) * 0.25;
        c.timer -= dt;
        if (d < (c.isCave ? 16 : 10.5) && c.timer <= 0) {
          c.ai = 'telegraph'; c.timer = 0; c.tx = lerp(c.x, P.x, 0.75); c.tz = lerp(c.z, P.z, 0.75);
          c.teleR = c.type === 'puffer' ? 3.2 : 2.6;
          playSfx('telegraph');
        }
      } else if (c.ai === 'telegraph') {
        c.timer += dt;
        c.hopY = Math.sin((c.timer / windup) * Math.PI * 3) * 0.14;
        if (c.timer >= windup) {
          c.x = c.tx; c.z = c.tz; c.y = appRef.surfaceY(c.x, c.z); c.hopY = 0;
          if (dist2(P.x, P.z, c.tx, c.tz) < c.teleR && Math.abs(P.y - c.y) < 1.8) quests.damagePlayer(c.tx, c.tz, 1, appRef);
          c.ai = 'patrol'; c.timer = G.cozy ? 2.1 : 1.5;
        }
      }
    }
  }

  function checkWaystoneDiscovery(appRef) {
    const { G, P } = appRef;
    for (let i = 0; i < BIOME_DEFS.length; i++) {
      if (G.waystones?.[i]) continue;
      const [wx, wz] = BIOME_DEFS[i].waystone;
      if (dist2(P.x, P.z, wx, wz) < 6.0) {
        G.waystones[i] = true;
        playSfx('waystone', () => SFX.glam());
        quests.awardXp(25, 'waystone');
        appRef.Juice?.celebrationShower?.(wx, appRef.surfaceY(wx, wz) + 1.4, wz, '#72efdd');
        pushToast(appRef, 'Waystone Discovered!', `${BIOME_DEFS[i].name} Fast-Travel Unlocked!`, '#72efdd', 3.4);
        appRef.saveGame();
      }
    }
  }

  function updateMultiStageTriggers(appRef, crList) {
    const { G, P, World } = appRef;
    if (!G.squishies[0] && dist2(P.x, P.z, SQUISHIES[0].x, SQUISHIES[0].z) < 3.4 && Math.abs(P.y - appRef.surfaceY(SQUISHIES[0].x, SQUISHIES[0].z)) < 2.5) {
      if ((G.sqStage[0] || 0) >= 1) rescueSquishy(0, appRef);
    }
    if (!G.squishies[1] && World.ring?.filter(p => p.lit).length >= 3) quests.advanceRescueStage(1, appRef, 1);
    if (!G.squishies[2]) {
      const ph0 = WORLD_LAYOUT.PUDDLES_HOOPS[0], ph2 = WORLD_LAYOUT.PUDDLES_HOOPS[2];
      if (!appRef.Challenges && (dist2(P.x, P.z, ph0.x, ph0.z) < 3.6 || dist2(P.x, P.z, ph2.x, ph2.z) < 3.6)) quests.advanceRescueStage(2, appRef, 1);
      if ((G.sqStage[2] || 0) >= 1 && dist2(P.x, P.z, SQUISHIES[2].x, SQUISHIES[2].z) < 3.5 && Math.abs(P.y - appRef.surfaceY(SQUISHIES[2].x, SQUISHIES[2].z)) < 2.5) rescueSquishy(2, appRef);
    }
    if (!G.squishies[3]) {
      if (!appRef.Challenges && P.inWater && dist2(P.x, P.z, SQUISHIES[3].x, SQUISHIES[3].z) < 20) quests.advanceRescueStage(3, appRef, 1);
      if (dist2(P.x, P.z, SQUISHIES[3].x, SQUISHIES[3].z) < 3.5) {
        if ((G.sqStage[3] || 0) >= 1) rescueSquishy(3, appRef);
        else if (appRef.Challenges && (P._gummyHintT || 0) <= appRef.gTime) {
          P._gummyHintT = appRef.gTime + 3.5;
          quests.pushToast("Gummy's Bubble Sealed!", 'Swim through all 4 glowing Lily Rings around Heart Island first!', '#d0a9f5', 3.0);
        }
      }
    }
    if (!G.squishies[4] && World.tads) {
      const hm = World.tads.filter(t => t.home).length;
      if (hm > (G.sqStage[4] || 0)) quests.advanceRescueStage(4, appRef, hm);
    }
    if (!G.squishies[5]) {
      const jp0 = WORLD_LAYOUT.JIGGLY_PADS[0], jp2 = WORLD_LAYOUT.JIGGLY_PADS[2];
      if (!appRef.Challenges) {
        if (dist2(P.x, P.z, jp0.x, jp0.z) < 3.6) quests.advanceRescueStage(5, appRef, 1);
        if (dist2(P.x, P.z, jp2.x, jp2.z) < 3.6) quests.advanceRescueStage(5, appRef, 2);
      }
      if ((G.sqStage[5] || 0) >= 2 && dist2(P.x, P.z, SQUISHIES[5].x, SQUISHIES[5].z) < 3.6 && Math.abs(P.y - appRef.surfaceY(SQUISHIES[5].x, SQUISHIES[5].z)) < 2.5) rescueSquishy(5, appRef);
    }
    if (!G.squishies[6] && G.barriers?.marsh) {
      quests.advanceRescueStage(6, appRef, 1);
      if (appRef.Challenges?.isFizzReady?.() && dist2(P.x, P.z, SQUISHIES[6].x, SQUISHIES[6].z) < 3.5) rescueSquishy(6, appRef);
    }
    if (!G.squishies[7] && World.clams) {
      const op = World.clams.filter(c => c.open).length;
      if (op > (G.sqStage[7] || 0)) quests.advanceRescueStage(7, appRef, op);
    }
    if (!G.squishies[8]) {
      if (!appRef.Challenges && World.rings?.some(r => dist2(P.x, P.z, r.x, r.z) < 3.8)) quests.advanceRescueStage(8, appRef, Math.min(2, (G.sqStage[8] || 0) + 1));
      if (dist2(P.x, P.z, SQUISHIES[8].x, SQUISHIES[8].z) < 3.6) {
        if ((G.sqStage[8] || 0) >= 2) rescueSquishy(8, appRef);
        else if (!appRef.Challenges) quests.advanceRescueStage(8, appRef, 2);
        else if ((P._starlaHintT || 0) <= appRef.gTime) {
          P._starlaHintT = appRef.gTime + 3.5;
          quests.pushToast("Starla's Prism Sealed!", 'Chain all 3 Lagoon Speed Rings in one run to unseal Starla!', '#9bf6ff', 3.0);
        }
      }
    }
    if (!G.squishies[9] && World.hoops) {
      const lit = World.hoops.filter(h => h.lit).length;
      if (lit >= 2) quests.advanceRescueStage(9, appRef, lit >= 4 ? 2 : 1);
    }
    if (!G.squishies[10] && World.chimes) {
      const lit = World.chimes.filter(c => c.lit).length;
      if (lit > (G.sqStage[10] || 0)) quests.advanceRescueStage(10, appRef, lit);
    }
    if (!G.squishies[11] && appRef.Boss) G.sqStage[11] = Math.max(G.sqStage[11] || 0, appRef.Boss.hits || 0);
    void crList;
  }

  function syncCritterInsts(visRef, list, appRef) {
    let sN = 0, pN = 0, cN = 0, tN = 0;
    const { G, P } = appRef;
    const windup = G?.cozy ? 1.55 : 1.15;
    for (const c of list) {
      if (c.cured || dist2(P.x, P.z, c.x, c.z) > QUEST_CULL_DIST) continue;
      _dummy.position.set(c.x, c.y + c.hopY, c.z);
      _dummy.rotation.set(0, Math.atan2(P.x - c.x, P.z - c.z), 0);
      _dummy.scale.setScalar(c.scale || 1);
      _dummy.updateMatrix();
      if (c.type === 'slime' && sN < MAX_CRITTERS) {
        if (visRef.slimeGlb) visRef.slimeGlb.setMatrixAt(sN, _dummy.matrix);
        visRef.slimeInst.setMatrixAt(sN++, _dummy.matrix);
      } else if (c.type === 'puffer' && pN < MAX_CRITTERS) {
        if (visRef.pufferGlb) visRef.pufferGlb.setMatrixAt(pN, _dummy.matrix);
        visRef.pufferInst.setMatrixAt(pN++, _dummy.matrix);
      } else if (cN < MAX_CRITTERS) {
        if (visRef.crabGlb) visRef.crabGlb.setMatrixAt(cN, _dummy.matrix);
        visRef.crabInst.setMatrixAt(cN++, _dummy.matrix);
      }

      if (c.ai === 'telegraph' && tN < MAX_TELEGRAPHS) {
        const ty = appRef.surfaceY(c.tx, c.tz) + 0.08;
        const u = clamp(c.timer / windup, 0.04, 1);
        _dummy.position.set(c.tx, ty, c.tz); _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(c.teleR); _dummy.updateMatrix();
        visRef.teleRingInst.setMatrixAt(tN, _dummy.matrix);
        _dummy.position.set(c.tx, ty + 0.01, c.tz);
        _dummy.scale.setScalar(c.teleR * u); _dummy.updateMatrix();
        visRef.teleFillInst.setMatrixAt(tN, _dummy.matrix);
        tN++;
      }
    }
    if (visRef.slimeGlb) visRef.slimeGlb.sync(sN);
    else { visRef.slimeInst.count = sN; visRef.slimeInst.visible = sN > 0; if (sN > 0) visRef.slimeInst.instanceMatrix.needsUpdate = true; }
    if (visRef.pufferGlb) visRef.pufferGlb.sync(pN);
    else { visRef.pufferInst.count = pN; visRef.pufferInst.visible = pN > 0; if (pN > 0) visRef.pufferInst.instanceMatrix.needsUpdate = true; }
    if (visRef.crabGlb) visRef.crabGlb.sync(cN);
    else { visRef.crabInst.count = cN; visRef.crabInst.visible = cN > 0; if (cN > 0) visRef.crabInst.instanceMatrix.needsUpdate = true; }
    visRef.teleRingInst.count = visRef.teleFillInst.count = tN;
    visRef.teleRingInst.visible = visRef.teleFillInst.visible = tN > 0;
    if (tN > 0) visRef.teleRingInst.instanceMatrix.needsUpdate = visRef.teleFillInst.instanceMatrix.needsUpdate = true;
  }

  registerReflectionSkips(quests, vis, app);
  app.Quests = quests;
  return quests;
}
