// ============================================================================
// GAME STATE, MISSIONS, TERRAIN HEIGHT & PERSISTENCE SINGLETON
// ============================================================================
import { clamp, lerp, dist2, SAVE_KEY, SQUISHIES, WORLD_LAYOUT } from './config.js';
import { sampleTerrainY, sampleBiomeId } from './continent.js';
import { outerSurfaceY } from './world-zones.js';

export function baseInnerTerrainY(x, z) {
  return sampleTerrainY(x, z);
}

export function terrainY(x, z) {
  return sampleTerrainY(x, z);
}

// Solid walkable surface height (includes Arched Cedar Bridge, walkable Ryokan & Mimi Stone Stairs + outer bridges/piers)
const _EB = WORLD_LAYOUT.EAST_BRIDGE;
const _RS = WORLD_LAYOUT.RYOKAN_STAIRS;
const _MS = WORLD_LAYOUT.MIMI_STAIRS;
const _MS_YAW = Math.abs(_MS.yaw);
const _MS_COS = Math.cos(_MS_YAW);
const _MS_SIN = Math.sin(_MS_YAW);
export function surfaceY(x, z) {
  let y = sampleTerrainY(x, z);
  // East Arched Cedar Bridge deck
  if (Math.abs(x - _EB.x) <= _EB.halfLen && Math.abs(z - _EB.z) <= _EB.halfW) {
    const t = (x - _EB.x) / _EB.halfLen;
    y = Math.max(y, _EB.topY + (1 - t * t) * 0.08);
  }
  // Walkable Grand Ryokan Stone Staircase ramp (climbs smoothly from +Z courtyard up to -Z Ryokan terrace)
  if (Math.abs(x - _RS.x) <= 4.35 && z >= _RS.z - 8.2 && z <= _RS.z + 8.2) {
    const u = clamp((_RS.z + 8.2 - z) / 16.4, 0, 1);
    const botY = sampleTerrainY(_RS.x, _RS.z + 8.2);
    const topY = sampleTerrainY(_RS.x, _RS.z - 8.2);
    y = Math.max(y, lerp(botY, topY, u) + 0.14);
  }
  // Walkable Mimi Rose-Marble Boutique Terrace Steps (exact match to prop_mimi_stairs.glb)
  {
    const dx = x - _MS.x, dz = z - _MS.z;
    const lx = dx * _MS_COS - dz * _MS_SIN;
    const lz = dx * _MS_SIN + dz * _MS_COS;
    if (Math.abs(lx) <= 2.45 && lz >= 0.25 && lz <= 4.65) {
      const u = clamp((4.55 - lz) / 4.2, 0, 1);
      const botY = sampleTerrainY(_MS.x + _MS_SIN * 4.5, _MS.z + _MS_COS * 4.5) + 0.08;
      const topY = botY + 0.56;
      y = Math.max(y, lerp(botY, topY, u));
    }
  }
  return outerSurfaceY(x, z, y);
}

export function biomeAt(x, z) {
  return sampleBiomeId(x, z);
}

function padBoolArray(arr, len, firstDefault = false) {
  const out = Array(len).fill(false);
  if (firstDefault) out[0] = true;
  if (Array.isArray(arr)) {
    for (let i = 0; i < Math.min(len, arr.length); i++) out[i] = Boolean(arr[i]);
  }
  return out;
}

function padNumArray(arr, len, defVal = 0) {
  const out = Array(len).fill(defVal);
  if (Array.isArray(arr)) {
    for (let i = 0; i < Math.min(len, arr.length); i++) {
      const n = Number(arr[i]);
      out[i] = Number.isFinite(n) ? n : defVal;
    }
  }
  return out;
}

export function baseInnerTerrainY_LEGACY_REMOVED() { return 0; }

const DEFAULT_EQ = () => ({ fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', trail: 'bubbles' });

export function createDefaultG() {
  return {
    version: 4,
    name: 'Mochi',
    cozy: true,
    controlFeel: 'cozy',
    guide: true,
    camLock: false,
    tutorialStep: 0,
    tutorialDone: false,
    claimedStamps: [],
    joyPoints: 0,
    totemsCleared: Array(6).fill(false),
    pearls: 6,
    squishies: Array(SQUISHIES.length).fill(false),
    ellieQuest: { started: false, clovers: [false, false, false] },
    yuzuStatues: Array(10).fill(false),
    owned: {
      fur: ['cocoa', 'pink'],
      makeup: ['none', 'natural', 'pinkglam'],
      blush: ['none', 'rosy', 'hearts'],
      hat: ['none', 'yuzu', 'bow'],
      trail: ['none', 'bubbles', 'petals']
    },
    barriers: { north: false, marsh: false },
    lotus: false,
    party: false,
    talkedLottie: false,
    swimUnlocked: false,
    singUnlocked: false,
    level: 1,
    xp: 0,
    hearts: 5,
    maxHearts: 5,
    hunger: 100,
    thirst: 100,
    snacks: 3,
    drinks: 3,
    tokens: 1,
    goldenKey: false,
    goldenChests: Array(10).fill(false),
    waystones: [true, ...Array(10).fill(false)],
    activeChar: 'capy',
    itemStars: {},
    sqStage: Array(SQUISHIES.length).fill(0),
    storyStep: Array(SQUISHIES.length).fill(0),
    storyDone: Array(SQUISHIES.length).fill(false),
    boardQuests: {},
    cavesCleared: Array(6).fill(false),
    minigameStars: {},
    puzzlesSolved: {},
    gachaOwned: [],
    wishDust: 0,
    toysUnlocked: [],
    pinnedQuest: null,
    xpStats: { crittersCured: 0, chestsOpened: 0 }
  };
}

export function migrateSave(raw) {
  const def = createDefaultG();
  if (!raw || typeof raw !== 'object') return def;
  const rawG = (raw.G && typeof raw.G === 'object') ? raw.G : raw;
  const srcVersion = Number(rawG.version ?? raw.version ?? 0);

  const merged = { ...def };
  const scalarKeys = [
    'name', 'cozy', 'controlFeel', 'guide', 'camLock', 'tutorialStep', 'tutorialDone', 'joyPoints',
    'pearls', 'lotus', 'party', 'talkedLottie',
    'swimUnlocked', 'singUnlocked', 'level', 'xp', 'hearts', 'maxHearts',
    'hunger', 'thirst', 'snacks', 'drinks',
    'tokens', 'goldenKey', 'activeChar', 'wishDust', 'pinnedQuest'
  ];
  for (const k of scalarKeys) {
    if (rawG[k] !== undefined) merged[k] = rawG[k];
  }
  if (Array.isArray(rawG.claimedStamps)) merged.claimedStamps = [...rawG.claimedStamps];
  if (rawG.tutorialDone === undefined && (merged.talkedLottie || (Array.isArray(rawG.squishies) && rawG.squishies.some(Boolean)))) {
    merged.tutorialDone = true;
    merged.tutorialStep = 7;
  }

  merged.squishies = padBoolArray(rawG.squishies, SQUISHIES.length, false);
  merged.ellieQuest = {
    started: Boolean(rawG.ellieQuest?.started),
    clovers: padBoolArray(rawG.ellieQuest?.clovers, 3, false)
  };
  merged.totemsCleared = padBoolArray(rawG.totemsCleared, 6, false);
  merged.yuzuStatues = padBoolArray(rawG.yuzuStatues, 10, false);
  merged.goldenChests = padBoolArray(rawG.goldenChests, 10, false);
  merged.waystones = padBoolArray(rawG.waystones, 11, true);
  merged.waystones[0] = true;
  merged.sqStage = padNumArray(rawG.sqStage, SQUISHIES.length, 0);
  merged.storyStep = padNumArray(rawG.storyStep, SQUISHIES.length, 0);
  merged.storyDone = padBoolArray(rawG.storyDone, SQUISHIES.length, false);
  merged.cavesCleared = padBoolArray(rawG.cavesCleared, 6, false);

  merged.owned = { ...def.owned };
  for (const cat of ['fur', 'makeup', 'blush', 'hat', 'trail']) {
    const extra = Array.isArray(rawG.owned?.[cat]) ? rawG.owned[cat] : [];
    merged.owned[cat] = [...new Set([...def.owned[cat], ...extra])];
  }

  merged.barriers = {
    ...def.barriers,
    ...(rawG.barriers && typeof rawG.barriers === 'object' ? rawG.barriers : {})
  };
  merged.itemStars = rawG.itemStars && typeof rawG.itemStars === 'object' ? { ...rawG.itemStars } : {};
  merged.boardQuests = rawG.boardQuests && typeof rawG.boardQuests === 'object' ? { ...rawG.boardQuests } : {};
  merged.minigameStars = rawG.minigameStars && typeof rawG.minigameStars === 'object' ? { ...rawG.minigameStars } : {};
  merged.puzzlesSolved = rawG.puzzlesSolved && typeof rawG.puzzlesSolved === 'object' ? { ...rawG.puzzlesSolved } : {};
  merged.gachaOwned = Array.isArray(rawG.gachaOwned) ? [...rawG.gachaOwned] : [];
  merged.toysUnlocked = Array.isArray(rawG.toysUnlocked) ? [...rawG.toysUnlocked] : [];
  merged.xpStats = {
    ...def.xpStats,
    ...(rawG.xpStats && typeof rawG.xpStats === 'object' ? rawG.xpStats : {})
  };

  if (!(srcVersion >= 4)) {
    const legacyRescued = merged.squishies.filter(Boolean).length;
    if (legacyRescued >= 2) merged.swimUnlocked = true;
    if (legacyRescued >= 5) merged.singUnlocked = true;
  }
  merged.version = 4;
  return merged;
}

function replaceObjectContents(target, next) {
  for (const k of Object.keys(target)) delete target[k];
  Object.assign(target, next);
}

export const App = {
  state: 'title',
  gTime: 0,
  pearlCombo: 0,
  pearlComboT: 0,
  Dialog: null,
  RescueSq: null,
  hoopTimer: 0,
  cam: {
    yaw: 0,
    pitch: 0.42,
    dist: 20,
    forwardLock: false,
    _snapped: false,
    set(y, p, d) {
      this.yaw = y;
      this.pitch = p;
      if (d !== undefined) this.dist = d;
      this._snapped = true;
    }
  },
  titleFocusPos: null,
  titleFocusDist: 17,
  dialogFocusDist: 11.5,
  G: createDefaultG(),
  P: {
    x: WORLD_LAYOUT.PLAYER_SPAWN[0], y: 0, z: WORLD_LAYOUT.PLAYER_SPAWN[1],
    vx: 0, vy: 0, vz: 0,
    spd: 0, ang: 0, wPh: 0,
    sx: 1, sy: 1,
    hatBob: 0, hatV: 0, hatTilt: 0,
    slideT: 0, singT: 0, idleT: 0,
    slamming: false, slamHangT: 0, slamSpin: 0, spaBuffT: 0,
    inWater: false, inSpa: false, zen: false, grounded: true,
    supportY: null, lastSafePos: null, iFrames: 0,
    eq: DEFAULT_EQ()
  },
  Boss: { x: WORLD_LAYOUT.BOSS.x, z: WORLD_LAYOUT.BOSS.z, hits: 0, cured: false, sprite: null, texObj: null },
  World: {
    slimes: [], barriers: [], npcs: [], ring: [], tads: [], clams: [],
    rings: [], hoops: [], chimes: [], buds: [], yuzus: [], pearls: [],
    statues: [], squishes3D: [], particles: [],
    grassMesh: null, grassMaxCount: 0, dynamicGroup: null,
    beaconGroup: null, beaconRing: null, singRingMesh: null,
    singEchoMesh: null, slamRingMesh: null, airTargetMesh: null, airTargetMat: null, waterRippleMesh: null
  },
  quality: { mode: 'auto', tier: 'High', overBudgetSec: 0 },
  debug: {
    open: false, fps: 60, avgMs: 16.7, p95Ms: 16.7,
    calls: 0, tris: 0, geos: 0, tex: 0, gpu: '', warnings: 0, errors: 0
  },
  engine: null,
  atmosphere: null,
  renderer: null,
  scene: null,
  camera: null,
  heightTex: null,
  initWorld: null,
  setQuality: null,
  Collision: null,
  Quests: null,
  Arcade: null,
  UI: null,
  WorldZones: null,
  PlayableSquishy3D: null,
  CameraOverride: null,
  onBiomeEnter: null,
  terrainY,
  surfaceY,
  biomeAt,

  hasSwim() { return App.sqCount() >= 3 || !!App.G?.swimUnlocked; },
  hasSing() { return App.sqCount() >= 6 || !!App.G?.singUnlocked; },
  sqCount() { return App.G.squishies.filter(Boolean).length; },
  yzCount() { return App.G.yuzuStatues.filter(Boolean).length; },

  getCurrentMission() {
    const tracked = App.Quests?.getTrackedMission?.(App);
    if (tracked) return tracked;
    const { G, World, Boss } = App;
    if (!G.talkedLottie && App.sqCount() === 0) return { title: 'Chapter 1: Welcome to Sparkle Springs', desc: 'Walk over and say hi to Lottie by the Central Hot Spring.', x: WORLD_LAYOUT.NPCS.lottie.x, z: WORLD_LAYOUT.NPCS.lottie.z, prog: '0 / 1' };
    if (!G.squishies[0]) return { title: 'Chapter 1: First Squishy Rescue!', desc: 'Hop onto the giant Pink Bounce Flower west of the Spa to reach Mochi!', x: SQUISHIES[0].x, z: SQUISHIES[0].z, prog: '0 / 1' };
    if (!App.hasSwim()) {
      const lit = World.ring.filter(p => p.lit).length;
      if (!G.squishies[1]) return { title: 'Chapter 2: Blossom Rhythm Ring', desc: `Step on each glowing Target Petal in order (${lit}/5) & hop the shockwaves!`, x: SQUISHIES[1].x, z: SQUISHIES[1].z, prog: `${lit} / 5` };
      return { title: 'Chapter 2: Meadow Cliff Jumper', desc: 'Bounce up the Meadow Lotus Pads to rescue Puddles & unlock Aqua-Swim!', x: SQUISHIES[2].x, z: SQUISHIES[2].z, prog: `${App.sqCount()} / 3` };
    }
    if (!App.hasSing()) {
      if (!G.squishies[8]) return { title: 'Chapter 3: Lagoon Reef Run', desc: 'Chain all 3 Golden Speed Rings in one run & dodge Fizzy Urchins to unseal Starla!', x: SQUISHIES[8].x, z: SQUISHIES[8].z, prog: `${App.sqCount()} / 6` };
      if (!G.squishies[9]) {
        const hp = World.hoops.filter(h => h.lit).length;
        return { title: 'Chapter 3: Tidal Hoop Gauntlet', desc: `Jump through bobbing Hoops & Slide under Sweepers in SE Lagoon (${hp}/5)!`, x: SQUISHIES[9].x, z: SQUISHIES[9].z, prog: `${hp} / 5` };
      }
      if (!G.squishies[3]) return { title: 'Chapter 3: Heart Island Swim', desc: 'Swim through all 4 glowing Lily Rings & dodge Spinners around Heart Island to rescue Gummy!', x: SQUISHIES[3].x, z: SQUISHIES[3].z, prog: `${App.sqCount()} / 6` };
      const tads = World.tads.filter(t => t.home).length;
      return { title: 'Chapter 4: Skittish Glow-Tadpoles', desc: `Catch 3 skittish Tadpoles with Dash & guide them back to Pip (${tads}/3)!`, x: WORLD_LAYOUT.NPCS.pip.x, z: WORLD_LAYOUT.NPCS.pip.z, prog: `${tads} / 3` };
    }
    if (!G.barriers.north) return { title: 'Chapter 5: The Crystal Gate', desc: 'Head North behind the Ryokan & use Sparkle Sing to bloom the Crystal Gate!', x: WORLD_LAYOUT.BARRIERS[0].x, z: WORLD_LAYOUT.BARRIERS[0].z, prog: 'Sing!' };
    if (!G.squishies[10]) {
      const ch = World.chimes.filter(c => c.lit).length;
      return { title: 'Chapter 5: Harmonic Chime Sequence', desc: `Use Sparkle Sing at the glowing Target Chime in 1-2-3 order (${ch}/3)!`, x: SQUISHIES[10].x, z: SQUISHIES[10].z, prog: `${ch} / 3` };
    }
    if (!Boss.cured) return { title: 'Finale: Cure King Wobble!', desc: `Sing at Yuzu Buds & bump 3 Golden Yuzus into King Wobble (${Boss.hits}/3)!`, x: WORLD_LAYOUT.BOSS.arenaX, z: WORLD_LAYOUT.BOSS.arenaZ, prog: `${Boss.hits} / 3` };
    if (App.sqCount() < 12) {
      const next = SQUISHIES.find((_s, i) => !G.squishies[i]);
      return { title: 'Post-Game: Find Every Squishy!', desc: `Rescue ${next.name} (${next.title})!`, x: next.x, z: next.z, prog: `${App.sqCount()} / 12` };
    }
    return { title: 'Grand Spa Rainbow Party!', desc: 'All 12 Squishies rescued! Celebrate & collect Pearls!', x: 0, z: 0, prog: '12 / 12 ★' };
  },

  say(speaker, role, col, gill, text, pitch = 540, onDone = null) {
    App.Dialog = { speaker, role, col, gill, text, shown: 0, t: 0, pitch, onDone };
  },

  saveGame() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ G: App.G, eq: App.P.eq }));
    } catch (_) {}
  },

  hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch (_) {
      return false;
    }
  },

  loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!d) return false;
      replaceObjectContents(App.G, migrateSave(d));
      App.cam.forwardLock = Boolean(App.G.camLock);
      replaceObjectContents(App.P.eq, {
        ...DEFAULT_EQ(),
        ...(d.eq && typeof d.eq === 'object' ? d.eq : {})
      });
      if (App.initWorld) App.initWorld();
      return true;
    } catch (_) {
      return false;
    }
  },

  resetNewGame() {
    const { G, P, Boss } = App;
    replaceObjectContents(G, createDefaultG());
    App.cam.forwardLock = false;
    replaceObjectContents(P.eq, DEFAULT_EQ());
    P.x = WORLD_LAYOUT.PLAYER_SPAWN[0];
    P.z = WORLD_LAYOUT.PLAYER_SPAWN[1];
    P.y = surfaceY(P.x, P.z);
    P.vx = 0;
    P.vy = 0;
    P.vz = 0;
    P.spd = 0;
    P.grounded = true;
    P.inWater = false;
    P.inSpa = false;
    P.zen = false;
    P.slideT = 0;
    P.singT = 0;
    P.idleT = 0;
    P.slamming = false;
    P.slamHangT = 0;
    P.slamSpin = 0;
    P.spaBuffT = 0;
    P._spaSoakT = 0;
    P.supportY = null;
    P.lastSafePos = null;
    P.iFrames = 0;
    Boss.hits = 0;
    Boss.cured = false;
    App.hoopTimer = 0;
    App.Dialog = null;
    App.CameraOverride = null;
    App.RescueSq = null;
    App.pearlCombo = 0;
    App.pearlComboT = 0;
    if (App.initWorld) App.initWorld();
  }
};

export const hasSwim = () => App.hasSwim();
export const hasSing = () => App.hasSing();
export const sqCount = () => App.sqCount();
export const yzCount = () => App.yzCount();
export const getCurrentMission = () => App.getCurrentMission();
export const say = (...args) => App.say(...args);
export const saveGame = () => App.saveGame();
export const hasSave = () => App.hasSave();
export const loadSave = () => App.loadSave();
export const resetNewGame = () => App.resetNewGame();

if (typeof window !== 'undefined') {
  window.__capy = App;
}
