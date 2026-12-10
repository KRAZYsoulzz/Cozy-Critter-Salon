// Reactive application state, constants, material metadata, and Undo/Redo history.
export const MODES = {
  SANDBOX: 'sandbox',
  BOTTLES: 'bottles',
  BODY: 'body',
  PICTIONARY: 'pictionary'
};

export const MAT = {
  EMPTY: 0,
  SAND: 1,
  GLITTER: 2,
  GLOW: 3,
  WATER: 4,
  SEED: 5,
  PLANT: 6,
  SNOW: 7,
  FIZZ: 8,
  GLASS: 9,
  BOTTLE_WALL: 10,
  STAMP: 11
};

export const MAT_TOOLS = [
  { id: MAT.SAND, key: '1', name: 'Classic Sand', icon: '🏜️', desc: 'Smooth falling sand' },
  { id: MAT.GLITTER, key: '2', name: 'Glitter Sand', icon: '✨', desc: 'Sparkly twinkling grains' },
  { id: MAT.GLOW, key: '3', name: 'Neon Glow', icon: '💡', desc: 'Glowing neon grains' },
  { id: MAT.WATER, key: '4', name: 'Sparkle Water', icon: '💧', desc: 'Flows & waters seeds' },
  { id: MAT.SEED, key: '5', name: 'Magic Seeds', icon: '🌱', desc: 'Sprouts colorful flowers' },
  { id: MAT.SNOW, key: '6', name: 'Fluffy Snow', icon: '❄️', desc: 'Drifts gently in air' },
  { id: MAT.FIZZ, key: '7', name: 'Pop Fizz', icon: '🫧', desc: 'Bubbly fizz eraser' },
  { id: MAT.GLASS, key: '8', name: 'Glass Shelf', icon: '🧊', desc: 'Draw solid walls & funnels' }
];

export const BG_THEMES = [
  { id: 'cream', name: 'Warm Cream', hex: '#f6f1e7', dark: false },
  { id: 'midnight', name: 'Midnight Stars', hex: '#141126', dark: true },
  { id: 'pastel', name: 'Pastel Sky', hex: '#e6f4fd', dark: false },
  { id: 'sunset', name: 'Sunset Dusk', hex: '#2a1830', dark: true },
  { id: 'camera', name: 'Mirror Camera', hex: '#11101d', dark: true }
];

export const GESTURE_MODES = [
  { id: 'point', label: '☝️ Index Tip Only' }
];

const STARS_KEY = 'lilah_magic_sand_stars_v1';
const CUSTOM_CLUES_KEY = 'lilah_magic_sand_custom_clues_v1';

function readNumber(key, fallback) {
  try {
    const val = Number(localStorage.getItem(key));
    return Number.isFinite(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const state = {
  screen: 'title', // 'title' | 'play'
  mode: MODES.SANDBOX,
  material: MAT.SAND,
  streamRadius: 5,
  cellScale: 2,
  autoFlow: false,
  paletteOpen: false,
  paletteTab: 'palette', // 'palette' | 'shifter' | 'photo'
  colorMode: 'stack', // 'stack' | 'shifter' | 'photo'
  colorStack: ['#ff7a59', '#ffb703', '#ffd166', '#4cc9f0'],
  stackAddMode: false,
  cycleRate: 0.35,
  smoothBlend: true,
  shifterBase: '#ff6b9d',
  shifterSpeed: 0.45,
  photoPreset: 'capybara',
  photoSampleMode: 'reveal', // 'reveal' | 'cursor'
  bgTheme: 'cream',
  windX: 0, // -2..+2
  gravityTilt: 0, // -1..+1
  soundMuted: false,
  cameraEnabled: false,
  cameraDemo: false,
  cameraDim: 0.82,
  gestureMode: 'point',
  handStatus: 'idle', // 'idle' | 'resting' | 'pointing'
  bodyCollidersOn: false,
  skyWaterfallOn: false,
  debugHudOn: false,
  starsTotal: readNumber(STARS_KEY, 0),
  customClues: readJson(CUSTOM_CLUES_KEY, []),
  bottleId: 'heart',
  bottleOrderActive: true,
  bottleCorked: false,
  pictionaryBrush: 'neon', // 'neon' | 'ribbon' | 'sand'
  pictionaryPinToHead: false,
  pictionaryBlindMode: false,
  undoStack: [],
  redoStack: [],
  timelapseFrames: [],
  grainCount: 0,
  fps: 60
};

const listeners = new Set();

export function onStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitState(key = '*') {
  for (const fn of listeners) fn(key, state);
}

export function addStars(count) {
  state.starsTotal = Math.max(0, state.starsTotal + count);
  try { localStorage.setItem(STARS_KEY, String(state.starsTotal)); } catch {}
  emitState('starsTotal');
}

export function saveCustomClues(list) {
  state.customClues = list.slice(0, 40);
  try { localStorage.setItem(CUSTOM_CLUES_KEY, JSON.stringify(state.customClues)); } catch {}
  emitState('customClues');
}

export function pushUndoSnapshot(snapshot) {
  if (!snapshot) return;
  state.undoStack.push(snapshot);
  if (state.undoStack.length > 15) state.undoStack.shift();
  state.redoStack.length = 0;
  emitState('history');
}
