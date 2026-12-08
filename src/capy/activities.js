// ============================================================================
// CONTINENT WORLD ACTIVITIES — 4 GENUINELY DISTINCT, NON-REPETITIVE SYSTEMS
//  A. Cozy Photo Safari / Scenic Viewfinders (8 Iconic Vistas)
//  B. Relaxing Interactive Fishing Docks (3 Waterside Spots, 12 Species)
//  C. Hide-and-Seek Baby Yuzu Ducklings (11 Hidden Ducklings -> Spa Parade)
//  D. Musical Shrine Bell Echo Puzzles (4 Biome Melodies + Updraft Fountain)
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, clamp, lerp, dist2, rand, WATER_Y, WORLD_LAYOUT, COSMETICS } from './config.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { burst3D } from './world.js';
import { applyCelRimShader } from './capybara3d-v2.js';

const _actTexLoader = new THREE.TextureLoader();
function loadActivityTex(file, isColor = true, repeat = null) {
  const t = _actTexLoader.load(`./assets/capy/textures/${file}`);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 4;
  return t;
}
const _dockWoodDiff = loadActivityTex('wood_planks_diff.jpg', true, [1.5, 1.8]);
const _dockWoodNor = loadActivityTex('wood_planks_nor.jpg', false, [1.5, 1.8]);
const _fishingSignTex = loadActivityTex('fishing_sign.jpg', true);

// ---------------------------------------------------------------------------
// 1. DATA DEFINITIONS (VERIFIED AGAINST 2400x2200 CONTINENT HEIGHTMAP)
// ---------------------------------------------------------------------------
export const PHOTO_SPOTS = [
  {
    id: 'photo_ryokan', biome: 'hub', name: 'Ryokan & Koi Overlook',
    subtitle: 'Steaming onsen waters framing the Grand Ryokan Bathhouse',
    x: 15, z: 20, camPos: [16, 5.4, 22.5], look: [0, 4.4, -40], col: '#ffd166'
  },
  {
    id: 'photo_sakura_shrine', biome: 'meadow', name: 'Heart Lake Sakura Shrine',
    subtitle: 'Blossom shrine overlooking sparkling Heart Island Lake',
    x: -304, z: -88, camPos: [-300, 8.8, -84], look: [-345, 2.2, -110], col: '#ff8fab'
  },
  {
    id: 'photo_lagoon_cabana', biome: 'lagoon', name: 'Sunset Lagoon Cabana Cove',
    subtitle: 'Golden crescent beaches, palm cabanas & turquoise surf',
    x: 274, z: 52, camPos: [270, 6.4, 56], look: [332, 1.4, 18], col: '#48bfe3'
  },
  {
    id: 'photo_forest_bridge', biome: 'forest', name: 'Whispering Forest Bridge',
    subtitle: 'Mossy hollow-log bridge spanning the Emerald River',
    x: -636, z: -166, camPos: [-631, 10.6, -162], look: [-664, 2.2, -174], col: '#52b788'
  },
  {
    id: 'photo_windmill_crest', biome: 'hills', name: 'Windmill Hills Crest',
    subtitle: 'Storybook cotton-candy windmills turning in the breeze',
    x: -734, z: 496, camPos: [-728, 17.6, 491], look: [-785, 13.5, 560], col: '#ffc8dd'
  },
  {
    id: 'photo_grotto_pools', biome: 'grotto', name: 'Starlight Grotto Twin Pools',
    subtitle: 'Amethyst crystal vaults reflecting twin starlight pools',
    x: -24, z: -695, camPos: [-24, 7.8, -688], look: [-30, 1.4, -760], col: '#c77dff'
  },
  {
    id: 'photo_alpine_lodge', biome: 'peaks', name: 'Cloudberry Alpine Lodge Peak',
    subtitle: 'Warm timber ski chalet beside steaming alpine hot springs',
    x: 728, z: -636, camPos: [734, 22.0, -629], look: [692, 14.5, -654], col: '#9bf6ff'
  },
  {
    id: 'photo_canyon_waterfall', biome: 'canyon', name: '22m Mushroom Canyon Waterfall',
    subtitle: 'Colossal misty cascade plunging into the glowing lagoon',
    x: -56, z: 855, camPos: [-61, 7.6, 849], look: [0, 11.0, 910], col: '#80ffdb'
  }
];

export const FISHING_SPOTS = [
  {
    id: 'fish_lagoon', biome: 'lagoon', name: 'Sunset Lagoon Pier',
    x: 284, z: 40, castX: 297, castZ: 36, waterY: WATER_Y, col: '#48bfe3'
  },
  {
    id: 'fish_forest', biome: 'forest', name: 'Emerald Forest Riverbank',
    x: -700, z: -146, castX: -688, castZ: -146, waterY: WATER_Y, col: '#52b788'
  },
  {
    id: 'fish_heartlake', biome: 'meadow', name: 'Heart Island Lake',
    x: -329, z: -115, castX: -341, castZ: -115, waterY: WATER_Y, col: '#ff8fab'
  }
];

export const FISH_CATALOG = [
  // Sunset Lagoon Pier (4)
  { id: 'bubblegum_jelly',    spot: 'fish_lagoon',    name: 'Bubblegum Jellyfish',    rarity: 'common', col: '#ff9ebb', fin: '#ffe5ec', pearls: 12, xp: 25, w: 36 },
  { id: 'rainbow_seahorse',   spot: 'fish_lagoon',    name: 'Rainbow Seahorse',       rarity: 'common', col: '#72efdd', fin: '#ffd166', pearls: 14, xp: 28, w: 32 },
  { id: 'starlight_angelfish',spot: 'fish_lagoon',    name: 'Starlight Angelfish',    rarity: 'rare',   col: '#a0c4ff', fin: '#c77dff', pearls: 20, xp: 38, w: 20 },
  { id: 'sunken_pearl_crown', spot: 'fish_lagoon',    name: 'Sunken Pearl Crown',     rarity: 'mythic', col: '#ffd166', fin: '#ff4d88', pearls: 30, xp: 55, w: 12 },
  // Emerald Forest Riverbank (4)
  { id: 'golden_yuzu_trout',  spot: 'fish_forest',    name: 'Golden Yuzu Trout',      rarity: 'common', col: '#ffd166', fin: '#ff9f1c', pearls: 12, xp: 25, w: 36 },
  { id: 'mossy_river_turtle', spot: 'fish_forest',    name: 'Mossy River Turtle',     rarity: 'common', col: '#52b788', fin: '#b7e4c7', pearls: 14, xp: 28, w: 32 },
  { id: 'dewdrop_minnow',     spot: 'fish_forest',    name: 'Dewdrop Axolotl Minnow', rarity: 'rare',   col: '#ffafcc', fin: '#72efdd', pearls: 20, xp: 38, w: 20 },
  { id: 'emerald_dragonet',   spot: 'fish_forest',    name: 'Emerald Koi Dragonet',   rarity: 'mythic', col: '#80ffdb', fin: '#ffd166', pearls: 30, xp: 55, w: 12 },
  // Heart Island Lake (4)
  { id: 'heart_fin_goldfish', spot: 'fish_heartlake', name: 'Heart-Fin Goldfish',     rarity: 'common', col: '#ff70a6', fin: '#ffd166', pearls: 12, xp: 25, w: 36 },
  { id: 'sakura_petal_loach', spot: 'fish_heartlake', name: 'Sakura Petal Loach',     rarity: 'common', col: '#ffc8dd', fin: '#ff8fab', pearls: 14, xp: 28, w: 32 },
  { id: 'calico_royal_koi',   spot: 'fish_heartlake', name: 'Calico Royal Koi',       rarity: 'rare',   col: '#ff9f1c', fin: '#fff8ee', pearls: 22, xp: 42, w: 20 },
  { id: 'moonglow_clam',      spot: 'fish_heartlake', name: 'Moonglow Pearl Clam',    rarity: 'mythic', col: '#c77dff', fin: '#9bf6ff', pearls: 30, xp: 55, w: 12 }
];

export const DUCKLING_SPOTS = [
  { id: 'duck_hub',       biome: 'hub',       name: 'Pipsqueak',   x: 24,   z: -46,  accent: '#ffd166' },
  { id: 'duck_meadow',    biome: 'meadow',    name: 'Blossom',     x: -325, z: -75,  accent: '#ff9ebb' },
  { id: 'duck_lagoon',    biome: 'lagoon',    name: 'Sunny',       x: 240,  z: -39,  accent: '#48bfe3' },
  { id: 'duck_marsh',     biome: 'marsh',     name: 'Puddle',      x: -68,  z: 252,  accent: '#80ffdb' },
  { id: 'duck_cavern',    biome: 'cavern',    name: 'Spark',       x: -28,  z: -296, accent: '#c77dff' },
  { id: 'duck_forest',    biome: 'forest',    name: 'Sprout',      x: -640, z: -184, accent: '#52b788' },
  { id: 'duck_hills',     biome: 'hills',     name: 'Breezy',      x: -712, z: 447,  accent: '#ffc8dd' },
  { id: 'duck_grotto',    biome: 'grotto',    name: 'Twinkle',     x: 52,   z: -756, accent: '#b388ff' },
  { id: 'duck_peaks',     biome: 'peaks',     name: 'Flurry',      x: 694,  z: -662, accent: '#9bf6ff' },
  { id: 'duck_boardwalk', biome: 'boardwalk', name: 'Capt. Quack', x: 935,  z: 314,  accent: '#ffd166' },
  { id: 'duck_canyon',    biome: 'canyon',    name: 'Toadstool',   x: -92,  z: 784,  accent: '#ff70a6' }
];

export const SHRINE_BELL_PUZZLES = [
  {
    id: 'bells_meadow', biome: 'meadow', name: 'Sakura Wind-Chime Shrine',
    cx: -266, cz: 52, yaw: 0.2, melody: [0, 2, 1],
    colors: ['#ff8fab', '#ffd166', '#80ffdb'],
    noteIdx: [0, 2, 3], pearls: 30, tokens: 2, xp: 65
  },
  {
    id: 'bells_forest', biome: 'forest', name: 'Emerald Canopy Bell Grove',
    cx: -738, cz: -268, yaw: 0.5, melody: [2, 0, 1, 2],
    colors: ['#52b788', '#ffd166', '#9bf6ff'],
    noteIdx: [0, 2, 4], pearls: 35, tokens: 3, xp: 75
  },
  {
    id: 'bells_hills', biome: 'hills', name: 'Cotton-Candy Breeze Bells',
    cx: -684, cz: 588, yaw: -0.4, melody: [0, 1, 3, 2],
    colors: ['#ffc8dd', '#ffd166', '#9bf6ff', '#c77dff'],
    noteIdx: [0, 1, 2, 4], pearls: 40, tokens: 3, xp: 85
  },
  {
    id: 'bells_canyon', biome: 'canyon', name: 'Misty Waterfall Echo Bells',
    cx: 68, cz: 825, yaw: 2.8, melody: [3, 1, 2, 0],
    colors: ['#ff70a6', '#ffd166', '#80ffdb', '#c77dff'],
    noteIdx: [0, 1, 3, 4], pearls: 45, tokens: 4, xp: 100
  }
];

const BELL_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0];

// ---------------------------------------------------------------------------
// 2. SAVE-SAFE STATE HELPERS (PRESERVES PROGRESS ACROSS SAVE/LOAD MIGRATIONS)
// ---------------------------------------------------------------------------
function ensureActivitySave(G) {
  if (!G) return null;
  const mirror = G.puzzlesSolved && typeof G.puzzlesSolved === 'object' ? G.puzzlesSolved.__activities : null;
  if (!Array.isArray(G.photosFound)) {
    G.photosFound = Array.isArray(mirror?.photosFound) ? [...mirror.photosFound] : [];
  }
  if (!Array.isArray(G.fishCaught)) {
    G.fishCaught = Array.isArray(mirror?.fishCaught) ? [...mirror.fishCaught] : [];
  }
  if (!Array.isArray(G.ducklingsFound)) {
    G.ducklingsFound = Array.isArray(mirror?.ducklingsFound) ? [...mirror.ducklingsFound] : [];
  }
  if (!Array.isArray(G.shrineBells)) {
    G.shrineBells = Array.isArray(mirror?.shrineBells) ? [...mirror.shrineBells] : [];
  }
  return G;
}

function saveActivityProgress(app) {
  const G = ensureActivitySave(app?.G);
  if (!G) return;
  if (!G.puzzlesSolved || typeof G.puzzlesSolved !== 'object') G.puzzlesSolved = {};
  G.puzzlesSolved.__activities = {
    photosFound: [...G.photosFound],
    fishCaught: [...G.fishCaught],
    ducklingsFound: [...G.ducklingsFound],
    shrineBells: [...G.shrineBells]
  };
  app.saveGame?.();
}

function pushActivityToast(app, title, sub, col = '#ffd166', dur = 3.4) {
  if (app.Quests?.pushToast) {
    app.Quests.pushToast(title, sub, col, dur);
    return;
  }
  if (!Array.isArray(app.ToastQueue)) app.ToastQueue = [];
  app.ToastQueue.push({
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title, sub, subtitle: sub, text: sub ? `${title}: ${sub}` : title,
    color: col, col, ttl: dur
  });
}

// ---------------------------------------------------------------------------
// 3. SHARED PROCEDURAL GEOMETRY MERGE UTILITY
// ---------------------------------------------------------------------------
const _mPos = new THREE.Vector3();
const _mQuat = new THREE.Quaternion();
const _mEuler = new THREE.Euler();
const _mScale = new THREE.Vector3();
const _mMat = new THREE.Matrix4();
const _mCol = new THREE.Color();

function mergeColoredParts(parts) {
  const list = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.pos || part.rot || part.scale) {
      _mPos.set(...(part.pos || [0, 0, 0]));
      _mEuler.set(...(part.rot || [0, 0, 0]));
      _mQuat.setFromEuler(_mEuler);
      _mScale.set(...(part.scale || [1, 1, 1]));
      _mMat.compose(_mPos, _mQuat, _mScale);
      g.applyMatrix4(_mMat);
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
    }
    const count = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    _mCol.set(part.color || '#ffffff');
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = _mCol.r;
      cols[i * 3 + 1] = _mCol.g;
      cols[i * 3 + 2] = _mCol.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    list.push(g);
  }
  const merged = BufferGeometryUtils.mergeGeometries(list, false);
  for (const g of list) g.dispose();
  for (const p of parts) p.geo.dispose();
  return merged;
}

// ---------------------------------------------------------------------------
// 4. 3D PROP BUILDERS (STUDIO MATTE PIXAR STYLE)
// ---------------------------------------------------------------------------
function makeSharedMaterials() {
  const matteVCol = applyCelRimShader(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.05 }),
    { rimStrength: 0.22 }
  );
  const bronzeMat = applyCelRimShader(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.42 }),
    { rimStrength: 0.24 }
  );
  return { matteVCol, bronzeMat };
}

function buildPhotoTripodMesh(spot, mats) {
  const g = new THREE.Group();
  const parts = [
    // Carved walnut tripod legs + brushed brass leg collars, ferrules & center cross-brace
    { geo: new THREE.CylinderGeometry(0.052, 0.036, 1.78, 9), pos: [0, 0.86, 0.44], rot: [-0.26, 0, 0], color: '#7a492c' },
    { geo: new THREE.CylinderGeometry(0.052, 0.036, 1.78, 9), pos: [-0.38, 0.86, -0.22], rot: [0.14, 0, -0.22], color: '#7a492c' },
    { geo: new THREE.CylinderGeometry(0.052, 0.036, 1.78, 9), pos: [0.38, 0.86, -0.22], rot: [0.14, 0, 0.22], color: '#7a492c' },
    // Brass feet ferrules
    { geo: new THREE.CylinderGeometry(0.044, 0.032, 0.16, 8), pos: [0, 0.08, 0.66], rot: [-0.26, 0, 0], color: '#d4a24c' },
    { geo: new THREE.CylinderGeometry(0.044, 0.032, 0.16, 8), pos: [-0.56, 0.08, -0.33], rot: [0.14, 0, -0.22], color: '#d4a24c' },
    { geo: new THREE.CylinderGeometry(0.044, 0.032, 0.16, 8), pos: [0.56, 0.08, -0.33], rot: [0.14, 0, 0.22], color: '#d4a24c' },
    // Central tripod spreader ring + carved walnut crown plate + brass collar
    { geo: new THREE.TorusGeometry(0.28, 0.032, 7, 16), pos: [0, 0.92, 0], rot: [Math.PI / 2, 0, 0], color: '#9c6644' },
    { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.52, 8), pos: [0, 1.38, 0], color: '#6b3e26' },
    { geo: new THREE.CylinderGeometry(0.30, 0.34, 0.11, 14), pos: [0, 1.66, 0], color: '#8d5538' },
    { geo: new THREE.CylinderGeometry(0.22, 0.25, 0.10, 14), pos: [0, 1.75, 0], color: '#e0b354' },
    // Vintage walnut & cream-leather bellows field camera housing
    { geo: new THREE.BoxGeometry(0.84, 0.56, 0.44), pos: [0, 2.04, -0.10], color: '#a86b3c' },
    { geo: new THREE.BoxGeometry(0.88, 0.10, 0.48), pos: [0, 1.80, -0.10], color: '#d4a24c' },
    { geo: new THREE.BoxGeometry(0.88, 0.11, 0.48), pos: [0, 2.33, -0.10], color: '#e0b354' },
    { geo: new THREE.BoxGeometry(0.76, 0.34, 0.46), pos: [0, 2.06, -0.10], color: '#c4864f' },
    // Top viewfinder prism + brass shutter dial & film advance knob
    { geo: new THREE.BoxGeometry(0.32, 0.16, 0.26), pos: [0, 2.45, -0.08], color: '#e0b354' },
    { geo: new THREE.BoxGeometry(0.22, 0.09, 0.28), pos: [0, 2.45, -0.06], color: '#2b2233' },
    { geo: new THREE.CylinderGeometry(0.075, 0.085, 0.11, 12), pos: [0.27, 2.42, -0.06], color: '#d4a24c' },
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 0.09, 10), pos: [-0.27, 2.41, -0.06], color: '#fff3e0' },
    // Pleated dark-leather accordion bellows (3 stepped tapered ribs)
    { geo: new THREE.BoxGeometry(0.56, 0.42, 0.08), pos: [0, 2.04, 0.15], color: '#46322b' },
    { geo: new THREE.BoxGeometry(0.50, 0.38, 0.08), pos: [0, 2.04, 0.22], color: '#372621' },
    { geo: new THREE.BoxGeometry(0.45, 0.34, 0.08), pos: [0, 2.04, 0.29], color: '#46322b' },
    // Multi-ring brushed brass lens barrel + dark optic glass + warm highlight glint
    { geo: new THREE.CylinderGeometry(0.23, 0.25, 0.12, 16), pos: [0, 2.04, 0.36], rot: [Math.PI / 2, 0, 0], color: '#d4a24c' },
    { geo: new THREE.CylinderGeometry(0.19, 0.21, 0.18, 16), pos: [0, 2.04, 0.46], rot: [Math.PI / 2, 0, 0], color: '#2c2230' },
    { geo: new THREE.TorusGeometry(0.19, 0.028, 8, 18), pos: [0, 2.04, 0.54], color: '#f2c96b' },
    { geo: new THREE.SphereGeometry(0.16, 12, 10), pos: [0, 2.04, 0.51], scale: [1, 1, 0.35], color: '#1b2638' },
    { geo: new THREE.SphereGeometry(0.042, 8, 6), pos: [-0.06, 2.10, 0.57], color: '#d8f3ff' },
    // Charming pastel bow ribbon tied on left tripod collar
    { geo: new THREE.SphereGeometry(0.09, 8, 6), pos: [-0.36, 1.56, 0.10], scale: [1.5, 0.9, 0.55], rot: [0, 0.3, 0.45], color: '#ff9ebb' },
    { geo: new THREE.SphereGeometry(0.09, 8, 6), pos: [-0.18, 1.52, 0.16], scale: [1.5, 0.9, 0.55], rot: [0, 0.3, -0.35], color: '#9bf6ff' },
    { geo: new THREE.BoxGeometry(0.06, 0.26, 0.03), pos: [-0.30, 1.38, 0.14], rot: [0.1, 0.2, 0.18], color: '#ff9ebb' },
    // Hanging miniature golden Yuzu fruit charm & green leaf on right side
    { geo: new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), pos: [0.44, 1.76, 0.04], color: '#c48f48' },
    { geo: new THREE.SphereGeometry(0.115, 10, 8), pos: [0.44, 1.58, 0.04], scale: [1.05, 0.94, 1.05], color: '#ffa62b' },
    { geo: new THREE.SphereGeometry(0.058, 7, 6), pos: [0.49, 1.69, 0.04], scale: [1.3, 0.35, 0.7], rot: [0, 0, 0.35], color: '#52b788' },
    // Framed cozy wooden scenic postcard plaque beside tripod
    { geo: new THREE.CylinderGeometry(0.048, 0.058, 1.24, 8), pos: [-0.82, 0.62, -0.05], color: '#8d5538' },
    { geo: new THREE.BoxGeometry(0.70, 0.48, 0.07), pos: [-0.82, 1.18, -0.05], rot: [0, 0.24, 0.03], color: '#8d5538' },
    { geo: new THREE.BoxGeometry(0.60, 0.38, 0.085), pos: [-0.82, 1.18, -0.05], rot: [0, 0.24, 0.03], color: '#fff8ec' },
    { geo: new THREE.BoxGeometry(0.50, 0.26, 0.095), pos: [-0.82, 1.19, -0.05], rot: [0, 0.24, 0.03], color: spot.col }
  ];
  const body = new THREE.Mesh(mergeColoredParts(parts), mats.matteVCol);
  body.castShadow = true;
  body.receiveShadow = true;

  const haloMat = new THREE.MeshBasicMaterial({ color: '#f6c867', transparent: true, opacity: 0.64 });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 8, 28).rotateX(Math.PI / 2), haloMat);
  halo.position.y = 2.74;

  const flashMat = new THREE.MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.0, depthWrite: false });
  const flashSphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), flashMat);
  flashSphere.position.set(0, 2.06, 0.60);

  g.add(body, halo, flashSphere);
  g.rotation.y = Math.atan2(spot.look[0] - spot.x, spot.look[2] - spot.z);
  return { group: g, halo, haloMat, flashSphere, flashMat, flashT: 0 };
}

function buildFishingDockMesh(spot, mats) {
  const g = new THREE.Group();
  const yaw = Math.atan2(spot.castX - spot.x, spot.castZ - spot.z);
  const parts = [
    // Heavy cedar sub-frame stringers & side fascia beams
    { geo: new THREE.BoxGeometry(3.16, 0.20, 3.74), pos: [0, 0.22, 0.80], color: '#8d5d3c' },
    { geo: new THREE.BoxGeometry(0.14, 0.26, 3.92), pos: [-1.62, 0.30, 0.80], color: '#7a4e32' },
    { geo: new THREE.BoxGeometry(0.14, 0.26, 3.92), pos: [1.62, 0.30, 0.80], color: '#7a4e32' },
    // 4 heavy cedar pilings + brass post caps + coiled hemp mooring ropes
    ...[-1.44, 1.44].flatMap((px) => [-0.84, 2.44].flatMap((pz) => [
      { geo: new THREE.CylinderGeometry(0.17, 0.21, 2.55, 10), pos: [px, -0.32, pz], color: '#6e472f' },
      { geo: new THREE.CylinderGeometry(0.20, 0.19, 0.08, 10), pos: [px, 0.96, pz], color: '#e2b55a' },
      { geo: new THREE.TorusGeometry(0.20, 0.036, 6, 14), pos: [px, 0.72, pz], rot: [Math.PI / 2, 0, 0], color: '#dcc090' },
      { geo: new THREE.TorusGeometry(0.205, 0.036, 6, 14), pos: [px, 0.65, pz], rot: [Math.PI / 2, 0, 0], color: '#cfa972' },
      { geo: new THREE.TorusGeometry(0.20, 0.036, 6, 14), pos: [px, 0.58, pz], rot: [Math.PI / 2, 0, 0], color: '#dcc090' }
    ])),
    // Curved timber lantern post + wrought-iron bracket + painted pagoda lantern hood
    { geo: new THREE.CylinderGeometry(0.085, 0.115, 2.65, 8), pos: [-1.42, 1.62, 2.38], color: '#7a4e32' },
    { geo: new THREE.BoxGeometry(0.76, 0.11, 0.11), pos: [-1.08, 2.86, 2.38], color: '#7a4e32' },
    { geo: new THREE.BoxGeometry(0.32, 0.07, 0.08), pos: [-1.26, 2.66, 2.38], rot: [0, 0, 0.72], color: '#6e472f' },
    { geo: new THREE.ConeGeometry(0.30, 0.20, 8), pos: [-0.76, 2.74, 2.38], color: spot.col },
    { geo: new THREE.SphereGeometry(0.07, 8, 6), pos: [-0.76, 2.86, 2.38], color: '#e2b55a' },
    // Woven wicker tackle basket + lid + bamboo fishing rod with brass reel
    { geo: new THREE.CylinderGeometry(0.36, 0.28, 0.56, 12), pos: [1.14, 0.69, 1.56], color: '#d8a962' },
    { geo: new THREE.TorusGeometry(0.35, 0.045, 6, 16), pos: [1.14, 0.94, 1.56], rot: [Math.PI / 2, 0, 0], color: '#9c6838' },
    { geo: new THREE.CylinderGeometry(0.37, 0.37, 0.06, 12), pos: [1.14, 0.98, 1.56], color: '#c48f4d' },
    { geo: new THREE.CylinderGeometry(0.028, 0.058, 2.75, 7), pos: [1.26, 1.66, 1.84], rot: [0.24, 0, -0.14], color: '#d8ad78' },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8), pos: [1.18, 0.94, 1.64], rot: [0, 0, Math.PI / 2], color: '#e8b954' }
  ];
  const dockMesh = new THREE.Mesh(mergeColoredParts(parts), mats.matteVCol);
  dockMesh.castShadow = true;
  dockMesh.receiveShadow = true;

  // Hand-painted weathered honey-cedar plank boardwalk deck (diffuse + normal map!)
  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.14, 3.88),
    new THREE.MeshStandardMaterial({
      map: _dockWoodDiff,
      normalMap: _dockWoodNor,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: '#f4dfca',
      roughness: 0.80,
      metalness: 0.02
    })
  );
  deckMesh.position.set(0, 0.36, 0.80);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;

  // Warm glowing hanging dock lantern glass
  const lanternGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.15, 0.36, 10),
    new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: '#ffbd4a',
      emissiveIntensity: 0.68,
      roughness: 0.35
    })
  );
  lanternGlow.position.set(-0.76, 2.48, 2.38);

  // Rustic twin-post cedar signboard with pitched eaves & hand-painted Calico Koi artwork on sunny beachside
  const signGroup = new THREE.Group();
  const signFrameParts = [
    { geo: new THREE.CylinderGeometry(0.065, 0.078, 2.15, 8), pos: [-0.64, 1.18, 0], color: '#6e472f' },
    { geo: new THREE.CylinderGeometry(0.065, 0.078, 2.15, 8), pos: [0.64, 1.18, 0], color: '#6e472f' },
    { geo: new THREE.BoxGeometry(1.46, 1.10, 0.14), pos: [0, 1.66, 0], color: '#7a4e32' },
    { geo: new THREE.BoxGeometry(1.66, 0.08, 0.32), pos: [0, 2.24, -0.08], rot: [-0.32, 0, 0], color: '#5b3924' },
    { geo: new THREE.BoxGeometry(1.66, 0.08, 0.32), pos: [0, 2.24, 0.08], rot: [0.32, 0, 0], color: '#5b3924' }
  ];
  const signFrame = new THREE.Mesh(mergeColoredParts(signFrameParts), mats.matteVCol);
  signFrame.castShadow = true;
  signFrame.receiveShadow = true;
  const signMat = new THREE.MeshStandardMaterial({
    map: _fishingSignTex,
    roughness: 0.72,
    metalness: 0.04
  });
  const signGeo = new THREE.PlaneGeometry(1.34, 1.00);
  const signFront = new THREE.Mesh(signGeo, signMat);
  signFront.position.set(0, 1.66, 0.075);
  const signBack = new THREE.Mesh(signGeo, signMat);
  signBack.position.set(0, 1.66, -0.075);
  signBack.rotation.y = Math.PI;
  signGroup.add(signFrame, signFront, signBack);
  signGroup.position.set(-1.76, 0.05, -0.56);
  signGroup.rotation.y = -Math.PI * 0.56;

  g.add(dockMesh, deckMesh, lanternGlow, signGroup);
  g.rotation.y = yaw;

  // Idle floating bobber marker on the water so the fishing spot is unmistakable
  const idleBobber = buildBobberMesh(0.28);
  return { group: g, yaw, idleBobber };
}

function buildBobberMesh(r = 0.24) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(r, 12, 8, 0, TAU, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: '#ff4d6d', emissive: '#ff4d6d', emissiveIntensity: 0.22, roughness: 0.32 })
  );
  const bot = new THREE.Mesh(
    new THREE.SphereGeometry(r, 12, 8, 0, TAU, Math.PI * 0.48, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: '#fff8ee', roughness: 0.38 })
  );
  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.14, r * 0.14, r * 1.4, 6),
    new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.35 })
  );
  pin.position.y = r * 0.9;
  g.add(top, bot, pin);
  return g;
}

function buildActiveFishingRig(scene) {
  const group = new THREE.Group();
  group.visible = false;

  // Tapered bamboo rod held out from player
  const rodGroup = new THREE.Group();
  const rodMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.062, 3.6, 8),
    new THREE.MeshStandardMaterial({ color: '#ddb892', roughness: 0.46 })
  );
  rodMesh.position.y = 1.8;
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.076, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: '#7f5539', roughness: 0.65 })
  );
  handle.position.y = 0.28;
  const reel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.10, 10).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.3, metalness: 0.45 })
  );
  reel.position.set(0.08, 0.58, 0.06);
  rodGroup.add(rodMesh, handle, reel);
  group.add(rodGroup);

  // Curved catenary fishing line (12 vertices updated in real time)
  const linePts = new Float32Array(12 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePts, 3));
  const line = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color: '#fff8ee', transparent: true, opacity: 0.85 })
  );
  line.frustumCulled = false;
  group.add(line);

  // Active bobber + golden bite alert beacon
  const bobber = buildBobberMesh(0.28);
  const biteRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.08, 8, 24).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.92 })
  );
  biteRing.visible = false;
  const biteBang = new THREE.Group();
  const bangStem = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.44, 4, 8),
    new THREE.MeshBasicMaterial({ color: '#ffe66d' })
  );
  bangStem.position.y = 0.52;
  const bangDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ff4d88' })
  );
  bangDot.position.y = 0.08;
  biteBang.add(bangStem, bangDot);
  biteBang.visible = false;

  // Celebratory leaping 3D fish mesh (recolored per species!)
  const fishGroup = new THREE.Group();
  const fishBodyMat = new THREE.MeshStandardMaterial({ color: '#ff9ebb', emissive: '#ffd166', emissiveIntensity: 0.18, roughness: 0.32 });
  const fishFinMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.35 });
  const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), fishBodyMat);
  fBody.scale.set(0.68, 0.82, 1.38);
  const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.44, 6), fishFinMat);
  fTail.rotation.x = Math.PI / 2;
  fTail.position.z = -0.62;
  const fDorsal = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 5), fishFinMat);
  fDorsal.position.set(0, 0.34, -0.05);
  fDorsal.rotation.x = -0.35;
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1024' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
  eyeL.position.set(-0.22, 0.10, 0.28);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;
  fishGroup.add(fBody, fTail, fDorsal, eyeL, eyeR);
  fishGroup.visible = false;

  group.add(bobber, biteRing, biteBang, fishGroup);
  scene.add(group);

  return { group, rodGroup, line, lineGeo, bobber, biteRing, biteBang, fishGroup, fishBodyMat, fishFinMat };
}

function buildBabyDucklingMesh(spot, mats) {
  const g = new THREE.Group();
  const bodyParts = [
    // Plump golden baby duckling body + round head + rosy cheeks + orange bill
    { geo: new THREE.SphereGeometry(0.42, 12, 10), pos: [0, 0.38, 0], scale: [0.96, 0.84, 1.18], color: '#ffd644' },
    { geo: new THREE.SphereGeometry(0.30, 12, 10), pos: [0, 0.78, 0.22], color: '#ffe169' },
    { geo: new THREE.ConeGeometry(0.14, 0.26, 8), pos: [0, 0.72, 0.54], rot: [Math.PI / 2, 0, 0], scale: [1.25, 1.0, 0.62], color: '#ff8c24' },
    { geo: new THREE.ConeGeometry(0.15, 0.26, 6), pos: [0, 0.52, -0.46], rot: [-0.85, 0, 0], color: '#ffd644' },
    // Bright dark eyes + rosy blush cheeks
    { geo: new THREE.SphereGeometry(0.048, 7, 6), pos: [-0.15, 0.84, 0.44], color: '#1e1026' },
    { geo: new THREE.SphereGeometry(0.048, 7, 6), pos: [0.15, 0.84, 0.44], color: '#1e1026' },
    { geo: new THREE.SphereGeometry(0.052, 6, 6), pos: [-0.21, 0.75, 0.36], scale: [1.1, 0.7, 0.6], color: '#ff8fab' },
    { geo: new THREE.SphereGeometry(0.052, 6, 6), pos: [0.21, 0.75, 0.36], scale: [1.1, 0.7, 0.6], color: '#ff8fab' },
    // Cute tiny webbed orange feet
    { geo: new THREE.BoxGeometry(0.16, 0.06, 0.24), pos: [-0.15, 0.04, 0.08], color: '#ff8c24' },
    { geo: new THREE.BoxGeometry(0.16, 0.06, 0.24), pos: [0.15, 0.04, 0.08], color: '#ff8c24' },
    // Signature little green Yuzu Leaf + tiny neck bow ribbon in biome accent!
    { geo: new THREE.CylinderGeometry(0.02, 0.025, 0.14, 5), pos: [0, 1.09, 0.22], color: '#5c3c24' },
    { geo: new THREE.SphereGeometry(0.11, 8, 6), pos: [0.09, 1.14, 0.22], scale: [1.35, 0.32, 0.72], rot: [0, 0, 0.28], color: '#52b788' },
    { geo: new THREE.TorusGeometry(0.22, 0.045, 6, 14), pos: [0, 0.56, 0.12], rot: [Math.PI / 2, 0, 0], color: spot.accent }
  ];
  const body = new THREE.Mesh(mergeColoredParts(bodyParts), mats.matteVCol);
  body.castShadow = true;

  // Separate flapping stubby wings!
  const wingGeo = new THREE.SphereGeometry(0.16, 8, 6);
  wingGeo.scale(0.45, 0.72, 1.25);
  const wingMat = new THREE.MeshStandardMaterial({ color: '#ffca28', roughness: 0.45 });
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.38, 0.42, -0.02);
  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.38, 0.42, -0.02);

  g.add(body, wingL, wingR);
  return { group: g, wingL, wingR };
}

function buildShrineBellSet(def, app, mats) {
  const root = new THREE.Group();
  const cy = app.surfaceY(def.cx, def.cz);

  // Central Starter Chime Post + Updraft Wind Spiral Ring
  const postParts = [
    { geo: new THREE.CylinderGeometry(0.72, 0.92, 0.34, 10), pos: [0, 0.17, 0], color: '#efe6dd' },
    { geo: new THREE.CylinderGeometry(0.14, 0.17, 2.65, 8), pos: [-0.45, 1.48, 0], color: '#9c6644' },
    { geo: new THREE.BoxGeometry(1.38, 0.18, 0.22), pos: [0, 2.75, 0], color: '#c94a59' },
    { geo: new THREE.CylinderGeometry(0.24, 0.34, 0.44, 12), pos: [0.34, 2.38, 0], color: '#ffd166' }
  ];
  const starterMesh = new THREE.Mesh(mergeColoredParts(postParts), mats.matteVCol);
  starterMesh.position.set(def.cx, cy, def.cz);
  starterMesh.rotation.y = def.yaw;
  starterMesh.castShadow = true;
  root.add(starterMesh);

  app.Collision?.registerStatic?.({
    kind: 'circle', x: def.cx, z: def.cz, r: 0.78,
    baseY: cy - 0.3, topY: cy + 2.8, jumpable: false, camBlock: false, tag: 'shrine_bell_starter'
  });

  // Celebratory / reusable Updraft Ring around center (hidden until puzzle solved)
  const updraftGroup = new THREE.Group();
  updraftGroup.position.set(def.cx, cy + 0.35, def.cz);
  updraftGroup.visible = false;
  const updraftRings = [0, 1, 2].map(k => {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(2.1 + k * 0.25, 0.10, 8, 24).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: def.colors[k % def.colors.length], transparent: true, opacity: 0.62, depthWrite: false })
    );
    updraftGroup.add(r);
    return r;
  });
  root.add(updraftGroup);

  // 3 or 4 Giant Hanging Bronze & Pastel Shrine Bells in a readable semicircle
  const n = def.colors.length;
  const bells = def.colors.map((colHex, idx) => {
    const a = def.yaw + (-0.95 + (idx / Math.max(1, n - 1)) * 1.9);
    const bx = def.cx + Math.sin(a) * 5.6;
    const bz = def.cz + Math.cos(a) * 5.6;
    const by = app.surfaceY(bx, bz);

    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = a + Math.PI;

    // Ornate curved Vermilion-Lacquer Torii Shrine Bell Pavilion with shingled teal roof eaves & shimenawa rope
    const frameParts = [
      // Stepped carved stone pedestal plinths + dark bronze pillar collars
      { geo: new THREE.CylinderGeometry(0.34, 0.44, 0.26, 8), pos: [-1.22, 0.13, 0], color: '#bfb8ae' },
      { geo: new THREE.CylinderGeometry(0.34, 0.44, 0.26, 8), pos: [1.22, 0.13, 0], color: '#bfb8ae' },
      { geo: new THREE.CylinderGeometry(0.24, 0.28, 0.34, 10), pos: [-1.22, 0.38, 0], color: '#453b42' },
      { geo: new THREE.CylinderGeometry(0.24, 0.28, 0.34, 10), pos: [1.22, 0.38, 0], color: '#453b42' },
      // Tapered vermilion-lacquer columns
      { geo: new THREE.CylinderGeometry(0.16, 0.21, 3.28, 12), pos: [-1.22, 2.12, 0], color: '#c84b3e' },
      { geo: new THREE.CylinderGeometry(0.16, 0.21, 3.28, 12), pos: [1.22, 2.12, 0], color: '#c84b3e' },
      // Lower nuki tie-beam with protruding end wedges + central decorative plaque
      { geo: new THREE.BoxGeometry(3.26, 0.22, 0.24), pos: [0, 3.12, 0], color: '#b53f34' },
      { geo: new THREE.BoxGeometry(0.56, 0.44, 0.16), pos: [0, 3.44, 0], color: '#3b2420' },
      { geo: new THREE.BoxGeometry(0.46, 0.34, 0.19), pos: [0, 3.44, 0], color: colHex },
      // Curved upper kasagi lintel + flared shingled teal roof eaves + gold ridge endcaps
      { geo: new THREE.BoxGeometry(3.52, 0.24, 0.38), pos: [0, 3.74, 0], color: '#c84b3e' },
      { geo: new THREE.BoxGeometry(3.74, 0.14, 0.94), pos: [0, 3.94, 0.22], rot: [0.34, 0, 0], color: '#368a87' },
      { geo: new THREE.BoxGeometry(3.74, 0.14, 0.94), pos: [0, 3.94, -0.22], rot: [-0.34, 0, 0], color: '#368a87' },
      // Upturned gable wing tips left & right
      { geo: new THREE.BoxGeometry(0.68, 0.14, 0.96), pos: [-1.96, 4.02, 0], rot: [0, 0, -0.28], color: '#2b706e' },
      { geo: new THREE.BoxGeometry(0.68, 0.14, 0.96), pos: [1.96, 4.02, 0], rot: [0, 0, 0.28], color: '#2b706e' },
      { geo: new THREE.CylinderGeometry(0.11, 0.11, 3.86, 10), pos: [0, 4.14, 0], rot: [0, 0, Math.PI / 2], color: '#47a39e' },
      { geo: new THREE.SphereGeometry(0.16, 10, 8), pos: [-2.02, 4.18, 0], color: '#e6b85c' },
      { geo: new THREE.SphereGeometry(0.16, 10, 8), pos: [2.02, 4.18, 0], color: '#e6b85c' },
      // Braided hemp shimenawa rope draped between columns + white folded paper shide zigzags
      { geo: new THREE.TorusGeometry(1.18, 0.085, 8, 20, Math.PI * 0.56), pos: [0, 3.95, 0.12], rot: [0, 0, Math.PI * 1.22], scale: [1.05, 0.85, 1.0], color: '#d8b47c' },
      { geo: new THREE.BoxGeometry(0.15, 0.34, 0.05), pos: [-0.68, 2.74, 0.16], rot: [0, 0, 0.18], color: '#fffaf2' },
      { geo: new THREE.BoxGeometry(0.15, 0.34, 0.05), pos: [0.68, 2.74, 0.16], rot: [0, 0, -0.18], color: '#fffaf2' },
      // Hanging sakura blossom charm & crimson tassel on right eave
      { geo: new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), pos: [1.56, 2.86, 0.14], color: '#e6b85c' },
      { geo: new THREE.SphereGeometry(0.14, 8, 6), pos: [1.56, 2.58, 0.14], scale: [1.1, 1.1, 0.4], color: '#ff9ebb' },
      { geo: new THREE.ConeGeometry(0.09, 0.32, 8), pos: [1.56, 2.28, 0.14], color: '#e05a68' }
    ];
    const frame = new THREE.Mesh(mergeColoredParts(frameParts), mats.matteVCol);
    frame.castShadow = true;
    frame.receiveShadow = true;

    // Swinging lathe-turned embossed bronze temple bell pivot
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 3.04, 0);
    const bellMat = new THREE.MeshStandardMaterial({
      color: '#cfa052', emissive: colHex, emissiveIntensity: 0.14, roughness: 0.36, metalness: 0.44
    });
    const bellProfile = [
      new THREE.Vector2(0.72, -1.36),
      new THREE.Vector2(0.84, -1.36),
      new THREE.Vector2(0.76, -1.24),
      new THREE.Vector2(0.60, -0.92),
      new THREE.Vector2(0.52, -0.55),
      new THREE.Vector2(0.44, -0.22),
      new THREE.Vector2(0.26, -0.05),
      new THREE.Vector2(0.01, 0.0)
    ];
    const bellBody = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 24), bellMat);
    bellBody.castShadow = true;
    const bellCrown = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 7, 14), bellMat);
    bellCrown.position.y = 0.04;
    const bandMat = new THREE.MeshStandardMaterial({
      color: colHex, emissive: colHex, emissiveIntensity: 0.22, roughness: 0.38
    });
    const bellBand = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.065, 8, 24).rotateX(Math.PI / 2), bandMat);
    bellBand.position.y = -1.24;
    const bellMidRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.036, 7, 20).rotateX(Math.PI / 2), bellMat);
    bellMidRing.position.y = -0.68;
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.26, 7),
      new THREE.MeshStandardMaterial({ color: '#d8b47c', roughness: 0.65 })
    );
    rope.position.y = 0.14;
    const clapper = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.32, metalness: 0.48 })
    );
    clapper.position.y = -1.42;
    bellPivot.add(rope, bellCrown, bellBody, bellMidRing, bellBand, clapper);

    // Ground halo indicator ring
    const ringMat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.45 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 26).rotateX(Math.PI / 2), ringMat);
    ring.position.y = 0.16;

    bg.add(frame, bellPivot, ring);
    root.add(bg);

    // Side pillar colliders (leaving center under the bell open for jump-bonking!)
    const cosA = Math.cos(a + Math.PI), sinA = Math.sin(a + Math.PI);
    for (const side of [-1, 1]) {
      const px = bx + side * 1.18 * cosA;
      const pz = bz - side * 1.18 * sinA;
      app.Collision?.registerStatic?.({
        kind: 'circle', x: px, z: pz, r: 0.32,
        baseY: by - 0.3, topY: by + 3.8, jumpable: false, camBlock: false, tag: 'shrine_bell_post'
      });
    }

    return {
      idx, x: bx, y: by, z: bz, col: colHex,
      noteIdx: def.noteIdx[idx % def.noteIdx.length],
      group: bg, bellPivot, bellMat, bandMat, ring, ringMat,
      swingT: 0, glow: 0, bonkCd: 0
    };
  });

  return { def, root, cy, starterMesh, updraftGroup, updraftRings, bells };
}

// ---------------------------------------------------------------------------
// 5. SOUND EFFECTS HELPERS (USING EXISTING SFX.tone / SFX METHODS)
// ---------------------------------------------------------------------------
function playShutterSfx() {
  SFX.tone(1750, 0.032, 'square', 0.12, 920);
  SFX.tone(1180, 0.045, 'triangle', 0.15, 620, false, 0.042);
  SFX.glam();
}

function playShrineBellNote(noteIdx) {
  SFX.choirNote(noteIdx);
  const f = BELL_FREQS[Math.abs(noteIdx) % BELL_FREQS.length];
  SFX.tone(f * 0.5, 0.62, 'triangle', 0.16, f * 0.495, true);
  SFX.tone(f * 1.5, 0.28, 'sine', 0.08, 0, true, 0.02);
}

// ---------------------------------------------------------------------------
// 6. MAIN INITIALIZER & RUNTIME ENGINE
// ---------------------------------------------------------------------------
export function initActivities(scene, app) {
  ensureActivitySave(app.G);
  const root = new THREE.Group();
  root.name = 'continent_activities_root';
  scene.add(root);

  const mats = makeSharedMaterials();

  // --- A. 8 Photo Safari Viewfinder Tripods ---
  const photoObjs = PHOTO_SPOTS.map(spot => {
    const y = app.surfaceY(spot.x, spot.z);
    const built = buildPhotoTripodMesh(spot, mats);
    built.group.position.set(spot.x, y, spot.z);
    root.add(built.group);
    app.Collision?.registerStatic?.({
      kind: 'circle', x: spot.x, z: spot.z, r: 0.65,
      baseY: y - 0.3, topY: y + 2.4, jumpable: true, camBlock: false, tag: 'photo_tripod'
    });
    return { spot, y, ...built };
  });

  // --- B. 3 Interactive Fishing Docks + Shared Live Fishing Rig ---
  const dockObjs = FISHING_SPOTS.map(spot => {
    const y = Math.max(app.surfaceY(spot.x, spot.z), WATER_Y + 0.15);
    const built = buildFishingDockMesh(spot, mats);
    built.group.position.set(spot.x, y, spot.z);
    built.idleBobber.position.set(lerp(spot.x, spot.castX, 0.52), spot.waterY + 0.06, lerp(spot.z, spot.castZ, 0.52));
    root.add(built.group, built.idleBobber);
    return { spot, y, ...built };
  });
  const fishRig = buildActiveFishingRig(root);

  // --- C. 11 Hide-and-Seek Baby Yuzu Ducklings ---
  const duckObjs = DUCKLING_SPOTS.map((spot, idx) => {
    const y = app.surfaceY(spot.x, spot.z);
    const built = buildBabyDucklingMesh(spot, mats);
    built.group.position.set(spot.x, y, spot.z);
    root.add(built.group);
    return {
      spot, idx, y, ...built,
      chirpCd: 0.8 + idx * 0.12,
      cheerT: 0,
      paradeSqueakCd: 0
    };
  });

  // --- D. 4 Musical Shrine Bell Echo Puzzles ---
  const bellSets = SHRINE_BELL_PUZZLES.map(def => {
    const built = buildShrineBellSet(def, app, mats);
    root.add(built.root);
    return built;
  });

  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(root);
  }

  // Runtime states
  let photoCinematic = null; // { obj, t, dur }
  let fishing = null;        // { dockObj, phase, timer, nibbleT, catchFish, arcT, moveAwayT, castPos }
  let bellActive = null;     // { set, phase, demoIdx, demoTimer, step, replayT }
  let prevSingT = 0;

  // --- Helper: Release camera override only if activities owns it ---
  function clearActivityCamera(appRef) {
    if (appRef.CameraOverride?._activityOwner) {
      appRef.CameraOverride = null;
    }
  }

  // --- A. Trigger Photo Safari Snap ---
  function snapPhotoSpot(obj, appRef) {
    const G = ensureActivitySave(appRef.G);
    const { spot } = obj;
    const isNew = !G.photosFound.includes(spot.id);
    if (isNew) {
      G.photosFound.push(spot.id);
      G.pearls = (G.pearls || 0) + 20;
      appRef.Quests?.awardXp?.(40, 'photo');
    }

    const cx = spot.camPos[0], cz = spot.camPos[2];
    const safeCy = Math.max(spot.camPos[1], appRef.surfaceY(cx, cz) + 2.0);
    appRef.CameraOverride = {
      pos: [cx, safeCy, cz],
      look: [...spot.look],
      fovOffset: -10,
      _activityOwner: 'photo'
    };
    photoCinematic = { obj, t: 0, dur: 1.8 };
    obj.flashT = 0.55;

    playShutterSfx();
    Input.rumble(0.18, 0.32, 120);
    appRef.engine?.pulseBloom?.(0.28, 0.36);
    appRef.Juice?.collectibleBurst?.(spot.x, obj.y + 2.1, spot.z, '#fff3b0');
    burst3D(spot.x, obj.y + 2.1, spot.z, spot.col, 16);

    const count = G.photosFound.length;
    if (isNew) {
      pushActivityToast(
        appRef,
        `Postcard Snapped: ${spot.name} (${count}/${PHOTO_SPOTS.length})!`,
        `+20 Pearls, +40 XP — ${spot.subtitle}`,
        spot.col,
        3.8
      );
      if (count >= PHOTO_SPOTS.length) {
        G.pearls += 50;
        G.tokens = (G.tokens || 0) + 3;
        G.itemStars ??= {};
        if (G.owned?.hat && !G.owned.hat.includes('straw')) G.owned.hat.push('straw');
        G.itemStars['hat:straw'] = (G.itemStars['hat:straw'] || 1) + 1;
        const hatName = COSMETICS.hat?.find(h => h.id === 'straw')?.name || 'Sunny Straw Hat';
        SFX.fanfare();
        appRef.Juice?.celebrationShower?.(appRef.P.x, appRef.P.y + 1.5, appRef.P.z, '#ffd166');
        pushActivityToast(
          appRef,
          `Photo Safari Complete (${PHOTO_SPOTS.length}/${PHOTO_SPOTS.length})!`,
          `${hatName} ★${G.itemStars['hat:straw']} Star Upgrade + 50 Pearls & 3 Tokens!`,
          '#ffd166',
          4.5
        );
      }
      saveActivityProgress(appRef);
    } else {
      pushActivityToast(
        appRef,
        `Postcard Re-Snapped: ${spot.name}!`,
        `Album Progress: ${count}/${PHOTO_SPOTS.length} Vistas`,
        spot.col,
        2.6
      );
    }
    return true;
  }

  // --- B. Interactive 3D Fishing Mini-Activity ---
  function pickBiomeFish(spotId, G) {
    const pool = FISH_CATALOG.filter(f => f.spot === spotId);
    const caught = G?.fishCaught || [];
    const weighted = pool.map(f => ({ f, wt: caught.includes(f.id) ? f.w : f.w * 2.6 }));
    const sum = weighted.reduce((acc, it) => acc + it.wt, 0);
    let r = Math.random() * sum;
    for (const it of weighted) {
      r -= it.wt;
      if (r <= 0) return it.f;
    }
    return pool[0];
  }

  function stopFishing(appRef) {
    if (!fishing) return;
    fishing.dockObj.idleBobber.visible = true;
    fishing = null;
    fishRig.group.visible = false;
    fishRig.biteRing.visible = false;
    fishRig.biteBang.visible = false;
    fishRig.fishGroup.visible = false;
    clearActivityCamera(appRef);
  }

  function startFishing(dockObj, appRef) {
    if (bellActive) stopBellPuzzle();
    if (photoCinematic) { photoCinematic = null; clearActivityCamera(appRef); }
    const { P } = appRef;
    const { spot } = dockObj;

    // Face the water cleanly
    P.ang = Math.atan2(spot.castZ - P.z, spot.castX - P.x);
    P.vx = 0; P.vz = 0;

    // Gentle side-angle framing showing both player & floating bobber!
    const dx = spot.castX - spot.x, dz = spot.castZ - spot.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const sx = -uz, sz = ux;
    const camX = spot.x - ux * 4.5 + sx * 6.2;
    const camZ = spot.z - uz * 4.5 + sz * 6.2;
    const camY = Math.max(dockObj.y + 4.4, appRef.surfaceY(camX, camZ) + 2.4);
    appRef.CameraOverride = {
      pos: [camX, camY, camZ],
      look: [lerp(spot.x, spot.castX, 0.56), spot.waterY + 0.65, lerp(spot.z, spot.castZ, 0.56)],
      fovOffset: -5,
      _activityOwner: 'fishing'
    };

    dockObj.idleBobber.visible = false;
    fishRig.group.visible = true;
    fishRig.bobber.visible = true;
    fishRig.biteRing.visible = false;
    fishRig.biteBang.visible = false;
    fishRig.fishGroup.visible = false;

    fishing = {
      dockObj,
      phase: 'cast',
      timer: 0.48,
      waitDur: rand(1.7, 3.3),
      nibbleT: rand(0.75, 1.35),
      catchFish: null,
      arcT: 0,
      moveAwayT: 0,
      castX: spot.castX + rand(-1.1, 1.1),
      castZ: spot.castZ + rand(-1.1, 1.1)
    };
    SFX.slide();
    return true;
  }

  function attemptFishingReel(appRef) {
    if (!fishing) return false;
    const { dockObj } = fishing;
    const { spot } = dockObj;
    const G = ensureActivitySave(appRef.G);

    if (fishing.phase === 'bite') {
      const fish = pickBiomeFish(spot.id, G);
      const isNew = !G.fishCaught.includes(fish.id);
      if (isNew) G.fishCaught.push(fish.id);

      const bonusP = isNew ? 6 : 0;
      const totalP = fish.pearls + bonusP;
      const totalXp = isNew ? fish.xp + 15 : fish.xp;
      G.pearls = (G.pearls || 0) + totalP;
      appRef.Quests?.awardXp?.(totalXp, 'fishing');

      fishing.phase = 'reeling';
      fishing.timer = 1.45;
      fishing.arcT = 0;
      fishing.catchFish = fish;

      fishRig.bobber.visible = false;
      fishRig.biteRing.visible = false;
      fishRig.biteBang.visible = false;
      fishRig.fishGroup.visible = true;
      fishRig.fishBodyMat.color.set(fish.col);
      fishRig.fishBodyMat.emissive.set(fish.col);
      fishRig.fishFinMat.color.set(fish.fin);

      appRef.Juice?.waterSplash?.(fishing.castX, spot.waterY, fishing.castZ);
      appRef.Juice?.collectibleBurst?.(fishing.castX, spot.waterY + 1.2, fishing.castZ, fish.col);
      burst3D(fishing.castX, spot.waterY + 1.1, fishing.castZ, fish.col, 16);
      if (isNew || fish.rarity === 'mythic') SFX.fanfare();
      else SFX.pearl(4);
      Input.rumble(0.26, 0.52, 180);

      const speciesN = G.fishCaught.length;
      const tag = isNew ? 'NEW SPECIES!' : fish.rarity.toUpperCase();
      pushActivityToast(
        appRef,
        `Caught: ${fish.name}! (${speciesN}/${FISH_CATALOG.length} Species)`,
        `${tag} · +${totalP} Pearls, +${totalXp} XP`,
        fish.col,
        3.8
      );
      if (isNew && speciesN >= FISH_CATALOG.length) {
        G.pearls += 60;
        G.tokens = (G.tokens || 0) + 4;
        appRef.Juice?.celebrationShower?.(appRef.P.x, appRef.P.y + 1.4, appRef.P.z, '#72efdd');
        pushActivityToast(
          appRef,
          `Master Angler (${FISH_CATALOG.length}/${FISH_CATALOG.length} Species)!`,
          'Every whimsical fish discovered! +60 Pearls & +4 Star Tokens!',
          '#ffd166',
          4.5
        );
      }
      saveActivityProgress(appRef);
      return true;
    }

    if (fishing.phase === 'waiting') {
      // Pulled too early -> playful splash & reset cast
      SFX.splash();
      appRef.Juice?.waterSplash?.(fishing.castX, spot.waterY, fishing.castZ);
      pushActivityToast(appRef, 'Too Early!', 'Wait for the big splash & golden "!" chime before reeling!', '#9bf6ff', 2.4);
      stopFishing(appRef);
      return true;
    }

    return true;
  }

  function updateFishingLine(tipX, tipY, tipZ, endX, endY, endZ, sag) {
    const pos = fishRig.lineGeo.attributes.position.array;
    const segs = 11;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      pos[i * 3]     = lerp(tipX, endX, u);
      pos[i * 3 + 1] = lerp(tipY, endY, u) - Math.sin(u * Math.PI) * sag;
      pos[i * 3 + 2] = lerp(tipZ, endZ, u);
    }
    fishRig.lineGeo.attributes.position.needsUpdate = true;
  }

  // --- C. Baby Yuzu Duckling Discovery ---
  function discoverDuckling(duck, appRef) {
    const G = ensureActivitySave(appRef.G);
    if (G.ducklingsFound.includes(duck.spot.id)) return false;

    G.ducklingsFound.push(duck.spot.id);
    G.pearls = (G.pearls || 0) + 15;
    appRef.Quests?.awardXp?.(35, 'duckling');
    duck.cheerT = 1.25;

    SFX.play('toySqueak');
    SFX.pearl(G.ducklingsFound.length);
    Input.rumble(0.20, 0.36, 140);
    appRef.Juice?.collectibleBurst?.(duck.spot.x, duck.y + 0.9, duck.spot.z, '#ffd166');
    burst3D(duck.spot.x, duck.y + 0.9, duck.spot.z, duck.spot.accent, 16);

    const foundN = G.ducklingsFound.length;
    pushActivityToast(
      appRef,
      `Found Baby Duckling: ${duck.spot.name}! (${foundN}/${DUCKLING_SPOTS.length} Home!)`,
      '+15 Pearls, +35 XP — Waddling home to the Hot Spring Parade!',
      '#ffd166',
      3.8
    );

    if (foundN >= DUCKLING_SPOTS.length) {
      G.pearls += 55;
      G.tokens = (G.tokens || 0) + 4;
      SFX.fanfare();
      appRef.Juice?.celebrationShower?.(appRef.P.x, appRef.P.y + 1.5, appRef.P.z, '#ffd166');
      pushActivityToast(
        appRef,
        `All ${DUCKLING_SPOTS.length} Yuzu Ducklings Home!`,
        'Visit the Central Hot Spring to watch their full parade! +55 Pearls & +4 Tokens!',
        '#ffd166',
        4.6
      );
    }
    saveActivityProgress(appRef);
    return true;
  }

  // --- D. Musical Shrine Bell Echo Puzzles ---
  function stopBellPuzzle() {
    bellActive = null;
  }

  function startBellPuzzle(set, appRef) {
    if (fishing) stopFishing(appRef);
    bellActive = {
      set,
      phase: 'demo',
      demoIdx: 0,
      demoTimer: 0.35,
      step: 0,
      replayT: 0
    };
    pushActivityToast(
      appRef,
      `${set.def.name}`,
      'Listen to the Shrine Bells, then Jump-Bonk, [F], or Sing [E] in order!',
      set.def.colors[0],
      3.2
    );
    return true;
  }

  function strikeBell(set, bell, appRef) {
    bell.swingT = 1.15;
    bell.glow = 1.0;
    bell.bonkCd = 0.55;
    playShrineBellNote(bell.noteIdx);
    appRef.Juice?.collectibleBurst?.(bell.x, bell.y + 2.3, bell.z, bell.col);
    appRef.Juice?.emitTrail?.('notes', bell.x, bell.y + 2.4, bell.z, 0, 0, 0.14, false);

    if (!bellActive || bellActive.set !== set || bellActive.phase !== 'echo') return;

    const expected = set.def.melody[bellActive.step];
    if (bell.idx === expected) {
      bellActive.step++;
      Input.rumble(0.14, 0.24, 90);
      if (bellActive.step >= set.def.melody.length) {
        // Melody Echoed!
        const G = ensureActivitySave(appRef.G);
        const firstClear = !G.shrineBells.includes(set.def.id);
        if (firstClear) {
          G.shrineBells.push(set.def.id);
          G.pearls = (G.pearls || 0) + set.def.pearls;
          G.tokens = (G.tokens || 0) + set.def.tokens;
          appRef.Quests?.awardXp?.(set.def.xp, 'shrine_bells');
        } else {
          G.pearls = (G.pearls || 0) + 8;
        }
        // Ring all bells harmoniously!
        set.bells.forEach((b, k) => {
          b.swingT = 1.6;
          b.glow = 1.2;
          setTimeout(() => playShrineBellNote(b.noteIdx), k * 85);
        });
        SFX.fanfare();
        appRef.Juice?.celebrationShower?.(set.def.cx, set.cy + 2.2, set.def.cz, set.def.colors[0]);
        burst3D(set.def.cx, set.cy + 1.8, set.def.cz, '#ffd166', 22);

        // Joyful Updraft Launch Boost!
        const { P } = appRef;
        P.vy = 24.5;
        P.grounded = false;
        P._varJump = false;
        SFX.boing(1.22);

        const solvedN = G.shrineBells.length;
        pushActivityToast(
          appRef,
          firstClear ? `Shrine Melody Echoed! (${solvedN}/${SHRINE_BELL_PUZZLES.length})` : `Encore at ${set.def.name}!`,
          firstClear
            ? `+${set.def.pearls} Pearls, +${set.def.tokens} Tokens & Updraft Boost Unlocked!`
            : '+8 Bonus Pearls & Updraft Launch Boost!',
          '#80ffdb',
          4.0
        );
        if (firstClear && solvedN >= SHRINE_BELL_PUZZLES.length) {
          G.pearls += 50;
          G.tokens = (G.tokens || 0) + 3;
          pushActivityToast(
            appRef,
            `Grand Bell-Keeper (${SHRINE_BELL_PUZZLES.length}/${SHRINE_BELL_PUZZLES.length})!`,
            'All 4 Continent Shrine Melodies harmonized! +50 Pearls & +3 Tokens!',
            '#ffd166',
            4.5
          );
        }
        saveActivityProgress(appRef);
        bellActive = null;
      }
    } else {
      SFX.bump();
      bellActive.step = 0;
      bellActive.phase = 'replay_wait';
      bellActive.replayT = 0.72;
      pushActivityToast(
        appRef,
        'Almost! Out of Tune',
        'Listen once more — echo the glowing bells in order!',
        '#ff9ebb',
        2.4
      );
    }
  }

  // -------------------------------------------------------------------------
  // 7. PUBLIC API (WIRED INTO CHALLENGES.JS)
  // -------------------------------------------------------------------------
  const api = {
    photos: PHOTO_SPOTS,
    fishingSpots: FISHING_SPOTS,
    fishCatalog: FISH_CATALOG,
    ducklings: DUCKLING_SPOTS,
    shrineBells: SHRINE_BELL_PUZZLES,

    get activeHud() {
      const G = ensureActivitySave(app.G);
      if (photoCinematic) {
        return {
          id: 'photo_safari',
          name: `Postcard: ${photoCinematic.obj.spot.name}`,
          sub: 'Framing scenic vista...',
          checkpoints: G?.photosFound?.length || 0,
          total: PHOTO_SPOTS.length,
          noQuit: true
        };
      }
      if (fishing) {
        const spName = fishing.dockObj.spot.name;
        const speciesN = G?.fishCaught?.length || 0;
        const subMap = {
          cast: 'Casting line into shimmering water...',
          waiting: 'Watch the bobber... wait for the big splash!',
          bite: 'BITE!! Press [F] or [Space] NOW to reel in!',
          reeling: `Reeling in ${fishing.catchFish?.name || 'a catch'}!`
        };
        return {
          id: 'fishing',
          name: `Fishing · ${spName}`,
          sub: subMap[fishing.phase] || 'Fishing...',
          remTime: fishing.phase === 'bite' ? fishing.timer : undefined,
          checkpoints: speciesN,
          total: FISH_CATALOG.length,
          noQuit: false
        };
      }
      if (bellActive) {
        const nm = bellActive.set.def.name;
        const sub = bellActive.phase === 'demo'
          ? 'Listen to the glowing Shrine Bell melody...'
          : (bellActive.phase === 'replay_wait'
            ? 'Replaying melody...'
            : 'Jump-bonk, [F], or Sing [E] by the bells in order!');
        return {
          id: bellActive.set.def.id,
          name: nm,
          sub,
          checkpoints: bellActive.step,
          total: bellActive.set.def.melody.length,
          noQuit: false
        };
      }
      return null;
    },

    cancelActive(appRef = app) {
      if (fishing) stopFishing(appRef);
      if (bellActive) stopBellPuzzle();
      if (photoCinematic) {
        photoCinematic = null;
        clearActivityCamera(appRef);
      }
    },

    getNearbyPrompt(appRef = app) {
      if (photoCinematic) return null;
      const { P } = appRef;
      const G = ensureActivitySave(appRef.G);
      const key = Input.usingGP ? 'A' : 'F';

      if (fishing) {
        const { spot } = fishing.dockObj;
        if (fishing.phase === 'bite') {
          return { text: 'REEL IN CATCH!', key, x: fishing.castX, y: spot.waterY + 1.6, z: fishing.castZ, dist: 0.5, _owner: 'totem' };
        }
        return null;
      }

      let best = null;
      const consider = (d, text, x, y, z) => {
        if (!best || d < best.dist) best = { text, key, x, y, z, dist: d, _owner: 'totem' };
      };

      // Photo Safari Tripods
      for (const obj of photoObjs) {
        const d = dist2(P.x, P.z, obj.spot.x, obj.spot.z);
        if (d < 4.6) {
          const done = G.photosFound.includes(obj.spot.id);
          consider(d, `${done ? 'Re-Snap' : 'Snap Photo'}: ${obj.spot.name}`, obj.spot.x, obj.y + 2.6, obj.spot.z);
        }
      }

      // Fishing Docks
      for (const dk of dockObjs) {
        const d = dist2(P.x, P.z, dk.spot.x, dk.spot.z);
        if (d < 4.6) {
          consider(d, `Fish at ${dk.spot.name} (${G.fishCaught.length}/${FISH_CATALOG.length})`, dk.spot.x, dk.y + 2.2, dk.spot.z);
        }
      }

      // Undiscovered Hidden Ducklings (close interact prompt if not yet touched)
      for (const dk of duckObjs) {
        if (G.ducklingsFound.includes(dk.spot.id)) continue;
        const d = dist2(P.x, P.z, dk.spot.x, dk.spot.z);
        if (d < 4.8) {
          consider(d, `Greet Hidden Duckling (${dk.spot.name})`, dk.spot.x, dk.y + 1.5, dk.spot.z);
        }
      }

      // Shrine Bell Starter Posts & Individual Bells
      for (const set of bellSets) {
        const dc = dist2(P.x, P.z, set.def.cx, set.def.cz);
        if (dc < 4.4) {
          const done = G.shrineBells.includes(set.def.id);
          const lbl = bellActive?.set === set ? `Replay ${set.def.name} Melody` : `${done ? 'Replay' : 'Ring'} ${set.def.name}`;
          consider(dc, lbl, set.def.cx, set.cy + 2.8, set.def.cz);
        }
        if (bellActive?.set === set && bellActive.phase === 'echo') {
          for (const b of set.bells) {
            const db = dist2(P.x, P.z, b.x, b.z);
            if (db < 3.4) {
              consider(db, `Ring Shrine Bell #${b.idx + 1}`, b.x, b.y + 2.5, b.z);
            }
          }
        }
      }

      return best;
    },

    interactNearby(appRef = app) {
      if (photoCinematic) return true;
      const { P } = appRef;
      const G = ensureActivitySave(appRef.G);

      if (fishing) return attemptFishingReel(appRef);

      // 1. Photo Safari
      for (const obj of photoObjs) {
        if (dist2(P.x, P.z, obj.spot.x, obj.spot.z) < 4.6) {
          return snapPhotoSpot(obj, appRef);
        }
      }

      // 2. Fishing Docks
      for (const dk of dockObjs) {
        if (dist2(P.x, P.z, dk.spot.x, dk.spot.z) < 4.6) {
          return startFishing(dk, appRef);
        }
      }

      // 3. Undiscovered Ducklings
      for (const dk of duckObjs) {
        if (!G.ducklingsFound.includes(dk.spot.id) && dist2(P.x, P.z, dk.spot.x, dk.spot.z) < 4.8) {
          return discoverDuckling(dk, appRef);
        }
      }

      // 4. Shrine Bell Echo Puzzles
      for (const set of bellSets) {
        if (bellActive?.set === set && bellActive.phase === 'echo') {
          for (const b of set.bells) {
            if (dist2(P.x, P.z, b.x, b.z) < 3.4 && b.bonkCd <= 0) {
              strikeBell(set, b, appRef);
              return true;
            }
          }
        }
        if (dist2(P.x, P.z, set.def.cx, set.def.cz) < 4.4) {
          return startBellPuzzle(set, appRef);
        }
      }

      return false;
    },

    update(dt, t, appRef = app) {
      const safeDt = clamp(dt || 0.016, 0.001, 0.05);
      const { P } = appRef;
      const G = ensureActivitySave(appRef.G);

      if (appRef.state !== 'play' || appRef.Dialog) {
        if (photoCinematic) { photoCinematic = null; clearActivityCamera(appRef); }
        if (fishing) stopFishing(appRef);
        return;
      }

      // --- A. Photo Safari Tripods & 1.8s Cinematic Shutter ---
      for (const obj of photoObjs) {
        const done = G.photosFound.includes(obj.spot.id);
        obj.halo.rotation.z = t * 1.4;
        obj.halo.position.y = 2.72 + Math.sin(t * 3.2 + obj.spot.x) * 0.08;
        obj.haloMat.color.set(done ? '#80ffdb' : '#ffd166');
        obj.haloMat.opacity = done ? 0.36 : 0.82;
        if (obj.flashT > 0) {
          obj.flashT = Math.max(0, obj.flashT - safeDt);
          const u = obj.flashT / 0.55;
          obj.flashMat.opacity = u * 0.95;
          obj.flashSphere.scale.setScalar(0.5 + (1 - u) * 2.4);
        } else {
          obj.flashMat.opacity = 0;
        }
      }
      if (photoCinematic) {
        photoCinematic.t += safeDt;
        if (photoCinematic.t >= photoCinematic.dur) {
          photoCinematic = null;
          clearActivityCamera(appRef);
        }
      }

      // --- B. Fishing Docks & Live Bobber-Bite Simulation ---
      for (const dk of dockObjs) {
        if (dk.idleBobber.visible) {
          dk.idleBobber.position.y = dk.spot.waterY + 0.05 + Math.sin(t * 3.0 + dk.spot.x) * 0.06;
          dk.idleBobber.rotation.z = Math.sin(t * 2.1 + dk.spot.z) * 0.14;
        }
      }
      if (fishing) {
        const { dockObj } = fishing;
        const { spot } = dockObj;
        const moveMag = Math.hypot(Input.mx || 0, Input.my || 0);
        if (moveMag > 0.65 && fishing.phase !== 'reeling') {
          fishing.moveAwayT += safeDt;
        } else {
          fishing.moveAwayT = 0;
        }
        if (Input.Start() || dist2(P.x, P.z, spot.x, spot.z) > 5.2 || fishing.moveAwayT > 0.35) {
          stopFishing(appRef);
        } else {
          // Position rod right beside player angled toward cast target
          const castYaw = Math.atan2(fishing.castX - P.x, fishing.castZ - P.z);
          const rodBaseX = P.x + Math.cos(castYaw) * 0.45;
          const rodBaseZ = P.z - Math.sin(castYaw) * 0.45;
          const rodBaseY = P.y + 0.88;
          const flex = fishing.phase === 'bite' ? 0.32 + Math.sin(t * 24) * 0.12 : (fishing.phase === 'reeling' ? -0.25 : 0.0);
          fishRig.rodGroup.position.set(rodBaseX, rodBaseY, rodBaseZ);
          fishRig.rodGroup.rotation.set(0, castYaw, 0);
          fishRig.rodGroup.rotateX(0.68 + flex);

          const tipPitch = 0.68 + flex;
          const tipLen = 3.55;
          const tipH = Math.sin(tipPitch) * tipLen;
          const tipV = Math.cos(tipPitch) * tipLen;
          const tipX = rodBaseX + Math.sin(castYaw) * tipH;
          const tipY = rodBaseY + tipV;
          const tipZ = rodBaseZ + Math.cos(castYaw) * tipH;

          // Space / A / Tablet canvas tap also reels in cleanly during active bite!
          const spaceReel = fishing.phase === 'bite' && (Input.Jump() || Input.A() || Input.pointer.clicked);
          if (spaceReel) {
            P.vy = Math.min(P.vy, 4.5);
            attemptFishingReel(appRef);
          }

          if (fishing && fishing.phase === 'cast') {
            fishing.timer -= safeDt;
            const u = clamp(1 - fishing.timer / 0.48, 0, 1);
            const bx = lerp(tipX, fishing.castX, u);
            const bz = lerp(tipZ, fishing.castZ, u);
            const by = lerp(tipY, spot.waterY + 0.06, u) + Math.sin(u * Math.PI) * 2.2;
            fishRig.bobber.position.set(bx, by, bz);
            updateFishingLine(tipX, tipY, tipZ, bx, by + 0.12, bz, 0.35);
            if (fishing.timer <= 0) {
              fishing.phase = 'waiting';
              fishing.timer = fishing.waitDur;
              SFX.splash();
              appRef.Juice?.waterSplash?.(fishing.castX, spot.waterY, fishing.castZ);
            }
          } else if (fishing && fishing.phase === 'waiting') {
            fishing.timer -= safeDt;
            fishing.nibbleT -= safeDt;
            let dip = Math.sin(t * 3.6) * 0.06;
            if (fishing.nibbleT <= 0 && fishing.timer > 0.5) {
              fishing.nibbleT = rand(0.95, 1.55);
              dip = -0.14;
              SFX.blip(680);
              appRef.Juice?.spawnRipple?.(fishing.castX, fishing.castZ, '#d8f8ff', 0.35, 1.9, 0.65);
            }
            const by = spot.waterY + 0.06 + dip;
            fishRig.bobber.position.set(fishing.castX, by, fishing.castZ);
            fishRig.bobber.rotation.z = Math.sin(t * 3.2) * 0.18;
            updateFishingLine(tipX, tipY, tipZ, fishing.castX, by + 0.16, fishing.castZ, 0.55);

            if (fishing.timer <= 0) {
              fishing.phase = 'bite';
              fishing.timer = G.cozy ? 3.2 : 2.4;
              SFX.splash();
              SFX.play('medalStar');
              Input.rumble(0.28, 0.55, 190);
              appRef.Juice?.waterSplash?.(fishing.castX, spot.waterY, fishing.castZ);
              fishRig.biteRing.visible = true;
              fishRig.biteBang.visible = true;
            }
          } else if (fishing && fishing.phase === 'bite') {
            fishing.timer -= safeDt;
            const plunkY = spot.waterY - 0.24 + Math.sin(t * 28) * 0.09;
            fishRig.bobber.position.set(fishing.castX, plunkY, fishing.castZ);
            fishRig.biteRing.position.set(fishing.castX, spot.waterY + 0.10, fishing.castZ);
            fishRig.biteRing.scale.setScalar(1.0 + ((t * 2.2) % 1) * 1.45);
            fishRig.biteBang.position.set(fishing.castX, spot.waterY + 1.35 + Math.sin(t * 14) * 0.18, fishing.castZ);
            fishRig.biteBang.rotation.y = t * 5.0;
            updateFishingLine(tipX, tipY, tipZ, fishing.castX, plunkY + 0.16, fishing.castZ, 0.12);
            if (Math.random() < safeDt * 7) {
              appRef.Juice?.spawnRipple?.(fishing.castX, fishing.castZ, '#ffd166', 0.4, 2.2, 0.55);
            }
            if (fishing.timer <= 0) {
              SFX.bump();
              pushActivityToast(appRef, 'Oh! The Fish Slipped Free!', 'Press [F] on the dock to cast again!', '#9bf6ff', 2.4);
              stopFishing(appRef);
            }
          } else if (fishing && fishing.phase === 'reeling') {
            fishing.timer -= safeDt;
            fishing.arcT = clamp(1 - fishing.timer / 1.45, 0, 1);
            const u = Math.min(1, fishing.arcT * 1.35);
            const fx = lerp(fishing.castX, P.x, u);
            const fz = lerp(fishing.castZ, P.z, u);
            const fy = lerp(spot.waterY + 0.2, P.y + 1.75, u) + Math.sin(u * Math.PI) * 3.4;
            fishRig.fishGroup.position.set(fx, fy, fz);
            fishRig.fishGroup.rotation.set(Math.sin(t * 12) * 0.35, castYaw + Math.PI + t * 5, 0);
            updateFishingLine(tipX, tipY, tipZ, fx, fy, fz, 0.08);
            if (fishing.timer <= 0) {
              stopFishing(appRef);
            }
          }
        }
      }

      // --- C. 11 Hide-and-Seek Baby Yuzu Ducklings + Live Hot Spring Parade! ---
      const foundIds = G.ducklingsFound;
      const spaR = WORLD_LAYOUT.SPA_RADIUS + 1.15;
      for (const dk of duckObjs) {
        const paradeSlot = foundIds.indexOf(dk.spot.id);
        if (dk.cheerT > 0) dk.cheerT = Math.max(0, dk.cheerT - safeDt);

        if (paradeSlot >= 0 && dk.cheerT <= 0) {
          // Join the live waddling mini-duckling parade around the Central Hot Spring!
          const nearHub = dist2(P.x, P.z, 0, 0) < 160;
          dk.group.visible = nearHub;
          if (!nearHub) continue;
          const ang = t * 0.24 - paradeSlot * 0.24;
          const px = Math.cos(ang) * spaR;
          const pz = Math.sin(ang) * spaR;
          const py = appRef.surfaceY(px, pz);
          const hop = Math.abs(Math.sin(t * 7.5 + paradeSlot * 0.9)) * 0.14;
          dk.group.position.set(px, py + hop, pz);
          // Face tangent direction along the parade ring
          dk.group.rotation.set(0, Math.atan2(-Math.sin(ang), Math.cos(ang)), Math.sin(t * 7.5 + paradeSlot) * 0.16);
          const flap = Math.sin(t * 11 + paradeSlot) * 0.26;
          dk.wingL.rotation.z = 0.25 + flap;
          dk.wingR.rotation.z = -0.25 - flap;

          if (dk.paradeSqueakCd > 0) dk.paradeSqueakCd -= safeDt;
          if (dk.paradeSqueakCd <= 0 && dist2(P.x, P.z, px, pz) < 2.15) {
            dk.paradeSqueakCd = 2.8;
            SFX.play('toySqueak');
            appRef.Juice?.spawnSparkle?.(px, py + 1.2, pz, 0, 2.2, 0, '#ffd166', 0.65, 0.95);
          }
        } else {
          // Hidden in biome nook (or cheering right after discovery!)
          const d = dist2(P.x, P.z, dk.spot.x, dk.spot.z);
          dk.group.visible = d < 165;
          if (!dk.group.visible) continue;

          if (dk.cheerT > 0) {
            const cu = 1 - dk.cheerT / 1.25;
            dk.group.position.set(dk.spot.x, dk.y + Math.sin(cu * Math.PI) * 2.4, dk.spot.z);
            dk.group.rotation.set(0, cu * TAU * 3, 0);
            dk.wingL.rotation.z = 0.85;
            dk.wingR.rotation.z = -0.85;
            continue;
          }

          const bounce = Math.abs(Math.sin(t * 4.4 + dk.idx * 1.1)) * 0.24;
          dk.group.position.set(dk.spot.x, dk.y + bounce, dk.spot.z);
          const faceYaw = d < 14 ? Math.atan2(P.x - dk.spot.x, P.z - dk.spot.z) : (t * 0.55 + dk.idx);
          dk.group.rotation.set(0, faceYaw, Math.sin(t * 5.2 + dk.idx) * 0.12);
          const flap = Math.sin(t * 9 + dk.idx) * 0.22;
          dk.wingL.rotation.z = 0.18 + flap;
          dk.wingR.rotation.z = -0.18 - flap;

          // Hot/Cold squeak chirps + golden note sparkles within 26m!
          if (d < 26) {
            dk.chirpCd -= safeDt;
            if (dk.chirpCd <= 0) {
              const hot = clamp((26 - d) / 21, 0, 1);
              dk.chirpCd = lerp(2.15, 0.55, hot);
              SFX.blip(lerp(660, 1140, hot));
              appRef.Juice?.emitTrail?.('notes', dk.spot.x, dk.y + 1.1, dk.spot.z, 0, 0, 0.12, false);
              appRef.Juice?.spawnSparkle?.(dk.spot.x, dk.y + 1.15, dk.spot.z, rand(-0.6, 0.6), 2.4, rand(-0.6, 0.6), '#ffd166', 0.85, 0.95);
            }
          }
          // Touch discovery!
          if (d < 2.95 && Math.abs(P.y - dk.y) < 3.0) {
            discoverDuckling(dk, appRef);
          }
        }
      }

      // --- D. 4 Musical Shrine Bell Echo Puzzles ---
      const singEdge = (P.singT || 0) > 0.35 && prevSingT <= 0.35;
      prevSingT = P.singT || 0;

      for (const set of bellSets) {
        const dCenter = dist2(P.x, P.z, set.def.cx, set.def.cz);
        set.root.visible = dCenter < 190;
        if (!set.root.visible) continue;

        const solved = G.shrineBells.includes(set.def.id);
        set.updraftGroup.visible = solved;
        if (solved) {
          set.updraftRings.forEach((r, k) => {
            const ph = (t * 0.8 + k / 3) % 1;
            r.position.y = ph * 5.8;
            r.scale.setScalar(0.85 + ph * 0.38);
            r.rotation.z = t * 1.6 + k;
          });
          if (dCenter < 3.2 && P.y >= set.cy - 0.5 && P.y <= set.cy + 7.5 && P.vy < 18) {
            P.vy = Math.max(P.vy, 21.0);
            P.grounded = false;
            SFX.boing(1.18);
          }
        }

        // Animate individual bells
        const isSetActive = bellActive?.set === set;
        for (const b of set.bells) {
          if (b.bonkCd > 0) b.bonkCd = Math.max(0, b.bonkCd - safeDt);
          if (b.swingT > 0) {
            b.swingT = Math.max(0, b.swingT - safeDt);
            b.bellPivot.rotation.z = Math.sin(t * 16) * 0.42 * (b.swingT / 1.15);
          } else {
            b.bellPivot.rotation.z = Math.sin(t * 1.6 + b.idx) * 0.04;
          }
          b.glow = Math.max(0, b.glow - safeDt * 1.45);
          b.bellMat.emissiveIntensity = 0.14 + b.glow * 0.65;
          b.bandMat.emissiveIntensity = 0.24 + b.glow * 0.72;
          b.ringMat.opacity = isSetActive ? (0.45 + b.glow * 0.52) : (solved ? 0.35 : 0.25);
          b.ring.scale.setScalar(1.0 + b.glow * 0.18);

          // Jump-bonk detection (works both during echo & playfully anytime!)
          if (b.bonkCd <= 0) {
            const db = dist2(P.x, P.z, b.x, b.z);
            const jumpBonk = db < 2.95 && (!P.grounded || P.y > b.y + 0.55);
            if (jumpBonk) {
              strikeBell(set, b, appRef);
            }
          }
        }

        // Sparkle Sing [E] echoes the nearest bell within 5.4m!
        if (singEdge && dCenter < 16) {
          let nearBell = null, nearD = 5.4;
          for (const b of set.bells) {
            const db = dist2(P.x, P.z, b.x, b.z);
            if (db < nearD && b.bonkCd <= 0) { nearD = db; nearBell = b; }
          }
          if (nearBell) strikeBell(set, nearBell, appRef);
        }
      }

      // Advance active Shrine Bell demo playback
      if (bellActive) {
        const { set } = bellActive;
        if (dist2(P.x, P.z, set.def.cx, set.def.cz) > 26) {
          stopBellPuzzle();
        } else if (bellActive.phase === 'demo') {
          bellActive.demoTimer -= safeDt;
          if (bellActive.demoTimer <= 0) {
            if (bellActive.demoIdx < set.def.melody.length) {
              const bIdx = set.def.melody[bellActive.demoIdx++];
              const b = set.bells[bIdx];
              if (b) {
                b.swingT = 1.1;
                b.glow = 1.25;
                playShrineBellNote(b.noteIdx);
                appRef.Juice?.collectibleBurst?.(b.x, b.y + 2.3, b.z, b.col);
              }
              bellActive.demoTimer = 0.58;
            } else {
              bellActive.phase = 'echo';
              bellActive.step = 0;
            }
          }
        } else if (bellActive.phase === 'replay_wait') {
          bellActive.replayT -= safeDt;
          if (bellActive.replayT <= 0) {
            bellActive.phase = 'demo';
            bellActive.demoIdx = 0;
            bellActive.demoTimer = 0.25;
          }
        }
      }
    }
  };

  app.Activities = api;
  return api;
}
