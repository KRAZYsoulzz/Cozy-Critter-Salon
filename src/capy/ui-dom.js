// ============================================================================
// STUDIO COZY NINTENDO / GHIBLI DOM UI, WORLD MAP, CLOSET & TOUCH OVERLAY
// ============================================================================
import * as THREE from 'three';
import {
  clamp, dist2, WATER_Y, WORLD_W, WORLD_D, WORLD_LAYOUT, SAVE_KEY, QUALITY_TIERS, COSMETICS, SQUISHIES,
  BIOME_LIST, BIOME_MAP, CHAR_SPECS, CAVE_DEFS, GOLDEN_CHEST_SPOTS,
  ARCADE_SPOTS, GACHA_ITEMS, SPA_TOY_DEFS, QUEST_BOARDS
} from './config.js';
import { samplePathMask } from './continent.js';
import { burst3D } from './world.js';
import { App } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { iconSvg, speciesIconName } from './icons.js';
import { checkPostRescueMilestones, eatSnack, drinkBeverage, toggleCameraLock, interactOrJump } from './gameplay.js';
import { TOTEM_DEFS } from './challenges.js';
import { MapCube } from './map-cube.js';

const PRESETS = ['Mochi', 'Bella', 'Starla', 'Daisy', 'Peaches', 'Bubbles'];
const STAMP_KEYS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'W', 'X', 'Y', 'Z', '-', '★', 'DEL', 'OK'
];
const GLAM_TABS = ['friends', 'fur', 'makeup', 'blush', 'hat', 'trail'];
const GLAM_TAB_META = {
  friends: { label: 'Friends', icon: 'squishy' },
  fur:     { label: 'Fur',     icon: 'fur' },
  makeup:  { label: 'Makeup',  icon: 'makeup' },
  blush:   { label: 'Blush',   icon: 'blush' },
  hat:     { label: 'Hats',    icon: 'hat' },
  trail:   { label: 'Trails',  icon: 'trail' }
};
const PAUSE_TABS = ['map', 'passport', 'quests', 'collection', 'settings'];
const PAUSE_TAB_META = {
  map:        { label: 'World Map',           icon: 'map' },
  passport:   { label: 'Explorer Passport',   icon: 'star' },
  quests:     { label: 'Quests & Stories',    icon: 'questBang' },
  collection: { label: 'Collection',          icon: 'trophy' },
  settings:   { label: 'Settings & Controls', icon: 'settings' }
};
const CONTROLS_LIST = [
  { key: 'WASD / Arrows', action: 'Move' },
  { key: 'Space (Hold Air)', action: 'Jump & Yuzu Leaf Glider' },
  { key: 'F',             action: 'Talk / Interact' },
  { key: 'Shift',         action: 'Sprint / Dash / Snow Sled' },
  { key: 'E',             action: 'Sparkle Sing & Radar' },
  { key: 'Drag (L / R)',  action: 'Orbit Camera' },
  { key: 'R',             action: 'Center Camera' },
  { key: 'M',             action: 'World Map & Passport' },
  { key: 'Q',             action: 'Makeover Closet' },
  { key: 'T',             action: 'Sky Time of Day' },
  { key: 'G',             action: 'Yuzu Swim Floatie' },
  { key: 'Esc',           action: 'Pause & Menu' }
];
const QUALITY_MODES = ['auto', ...QUALITY_TIERS];
const TOUCH_PREF_KEY = 'capy_touch_pref';
const TOUCH_PREFS = ['auto', 'on', 'off'];
const CHAR_IDS = ['capy', ...SQUISHIES.map((_, i) => `sq_${i}`)];
const HAT_ICONS = {
  yuzu: 'yuzu', bow: 'hat', cupcake: 'sparkles', frog: 'frog', straw: 'hat',
  axolotl: 'axolotl', tiara: 'trophy', bunny: 'sparkles', halo: 'star', unicorn: 'unicorn',
  pancakes: 'yuzu', shark: 'narwhal', sundae: 'sparkles', jacuzzi: 'pearl', ramen: 'yuzu',
  pirate: 'hat', octopusChef: 'octo', teapot: 'pearl', wizard: 'star', disco: 'sparkles',
  cake: 'sparkles', ufo: 'star', solar: 'dust', chandelier: 'trophy',
  beanie: 'hat', knitBeanie: 'hat', sakura: 'sparkles', hairpin: 'sparkles', blossomCrown: 'sparkles',
  headphones: 'cat', catHeadphones: 'cat', bucket: 'frog', froggyBucket: 'frog',
  beret: 'hat', mushroomBeret: 'hat', crown: 'trophy', royalCrown: 'trophy',
  bento: 'yuzu', yuzuBento: 'yuzu', butterflyTiara: 'sparkles', fairyTiara: 'sparkles'
};
const TRAIL_ICONS = {
  bubbles: 'pearl', petals: 'sparkles', hearts: 'heart', donuts: 'yuzu', stars: 'star',
  boba: 'pearl', butterflies: 'sparkles', notes: 'sparkles', slime: 'trail', duckies: 'duck',
  snowflakes: 'sparkles', coins: 'token', confetti: 'sparkles', rainbows: 'star', galaxy: 'dust', crowns: 'trophy',
  sakura: 'sparkles', pearls: 'pearl', fireflies: 'star'
};
const UNEQUIPPABLE_CATS = new Set(['hat', 'makeup', 'blush', 'trail']);

const _proj = new THREE.Vector3();
let _staticPois = null;

function stripEmoji(val) {
  return String(val ?? '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s{2,}/g, ' ').trim();
}

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clean(val) {
  return esc(stripEmoji(val));
}

function btn(act, innerHtml, cls = '', extra = '') {
  return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="${esc(act)}" class="btn-ui ${cls}" ${extra}>${innerHtml}</button>`;
}

// Hand-painted faceted ruby heart badge for the translucent glass overworld HUD
function svgRubyHeart(filled = true, size = 15) {
  const px = Math.round(size * 1.14);
  if (filled) {
    return `<img class="ui-icon-img hud-heart-img" src="./assets/capy/ui/icons/heart.png" width="${px}" height="${px}" alt="" aria-hidden="true" draggable="false">`;
  }
  return `<img class="ui-icon-img hud-heart-img is-empty" src="./assets/capy/ui/icons/heart.png" width="${px}" height="${px}" alt="" aria-hidden="true" draggable="false">`;
}

function svgCompassPointer(size = 15) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">` +
    `<path d="M12 3.2L18.4 19.6L12 16L5.6 19.6L12 3.2Z" fill="#F6C867" stroke="rgba(34,22,8,0.55)" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
}

function svgPauseGlyph(size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">` +
    `<rect x="6" y="5" width="4.2" height="14" rx="2.1" fill="#FFF9F0"/>` +
    `<rect x="13.8" y="5" width="4.2" height="14" rx="2.1" fill="#FFF9F0"/></svg>`;
}

function svgQuestionGlyph(size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M9.2 9.1a3.1 3.1 0 0 1 5.9 1c0 1.9-2.2 2.4-2.8 3.4-.2.4-.3.8-.3 1.3" stroke="#FFF9F0" stroke-width="2.2" stroke-linecap="round"/>` +
    `<circle cx="12" cy="18.2" r="1.35" fill="#F6C867"/></svg>`;
}

function svgNoneGlyph(size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<circle cx="12" cy="12" r="7.5" stroke="#8E7A82" stroke-width="1.8"/>` +
    `<path d="M6.9 17.1L17.1 6.9" stroke="#8E7A82" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

function svgSoundGlyph(muted = false, size = 16) {
  if (muted) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M4.5 9.6h3.8l4.7-3.9v12.6l-4.7-3.9H4.5V9.6z" fill="rgba(255,249,240,0.68)"/>` +
      `<path d="M16.2 9.4l4.4 5.2M20.6 9.4l-4.4 5.2" stroke="#FF7FA8" stroke-width="2.1" stroke-linecap="round"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M4.5 9.6h3.8l4.7-3.9v12.6l-4.7-3.9H4.5V9.6z" fill="#FFF9F0"/>` +
    `<path d="M16.2 8.8c1.4 1.6 1.4 4.8 0 6.4M18.8 6.5c2.4 2.8 2.4 8.2 0 11" stroke="#F6C867" stroke-width="1.9" stroke-linecap="round"/></svg>`;
}

function svgSkyTimeGlyph(tod = 'day', size = 17) {
  if (tod === 'night') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M19.2 14.5A7.6 7.6 0 0 1 9.5 4.8a7.8 7.8 0 1 0 9.7 9.7z" fill="#F6C867"/>` +
      `<circle cx="17.2" cy="6.2" r="1.2" fill="#FFF9F0"/><circle cx="19.6" cy="9.4" r="0.9" fill="#FFF9F0"/></svg>`;
  }
  if (tod === 'sunset') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M4 16.5h16" stroke="#FFF9F0" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M7 16.5a5 5 0 0 1 10 0" fill="#FF8E72"/>` +
      `<path d="M12 6.2v2.2M6.2 9.6l1.6 1.5M17.8 9.6l-1.6 1.5" stroke="#F6C867" stroke-width="1.9" stroke-linecap="round"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<circle cx="12" cy="12" r="4.5" fill="#F6C867"/>` +
    `<path d="M12 3.8v2.2M12 18v2.2M3.8 12H6M18 12h2.2M6.2 6.2l1.6 1.6M16.2 16.2l1.6 1.6M17.8 6.2l-1.6 1.6M7.8 16.2l-1.6 1.6" stroke="#FFF9F0" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

function svgJumpGlyph(size = 26) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M12 18.5V6.5M6.8 11.4L12 6.2l5.2 5.2" stroke="#FFFDFB" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M8.5 19.8c2.2-1 4.8-1 7 0" stroke="rgba(255,253,251,0.65)" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

function svgCatchGlyph(size = 26) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<circle cx="12" cy="12" r="7.4" stroke="#311F05" stroke-width="2.2" stroke-dasharray="4 3"/>` +
    `<path d="M12 6.6l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4L12 6.6z" fill="#311F05"/></svg>`;
}

function svgDashGlyph(size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M4.5 9.2h9.5l-2.6-2.8M6.5 14.5h12.2l-3.2 3.2M4.5 14.5h.5" stroke="#FFF9F0" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="18.6" cy="8.2" r="1.5" fill="#F6C867"/></svg>`;
}

function svgSlamGlyph(size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M12 4.8v11.5M7.5 12l4.5 4.5 4.5-4.5" stroke="#F6C867" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M5.5 19.5h13" stroke="#FFF9F0" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function svgSingGlyph(size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M9.5 17.5V7.8l9-2v9.4" stroke="#FFF9F0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="7.4" cy="17.8" r="2.4" fill="#7ED8F6"/><circle cx="16.4" cy="15.6" r="2.4" fill="#F6C867"/>` +
    `<path d="M5.2 6.2l.8 1.6 1.6.8-1.6.8-.8 1.6-.8-1.6-1.6-.8 1.6-.8.8-1.6z" fill="#F6C867"/></svg>`;
}

function svgFloatieGlyph(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<circle cx="12" cy="12.5" r="7" stroke="#F6C867" stroke-width="4.2"/>` +
    `<path d="M12 4.4c1.4-1.4 3.4-1.6 4.4-.6-.6 1.5-2.1 2.2-4.4 1.8" fill="#6EE0A8"/>` +
    `<circle cx="9.2" cy="9.4" r="1.2" fill="#FFFDF8"/></svg>`;
}

function svgInteractGlyph(kind = 'open', size = 23) {
  if (kind === 'talk') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M5 6.8C5 5.3 6.3 4.2 7.8 4.2h8.4c1.5 0 2.8 1.1 2.8 2.6v6.4c0 1.5-1.3 2.6-2.8 2.6H11l-4.2 3.2v-3.2H7.8C6.3 15.8 5 14.7 5 13.2V6.8z" fill="#FFF9F0"/>` +
      `<circle cx="9.4" cy="10" r="1.15" fill="#D44778"/><circle cx="12" cy="10" r="1.15" fill="#D44778"/><circle cx="14.6" cy="10" r="1.15" fill="#D44778"/></svg>`;
  }
  if (kind === 'photo') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<rect x="4" y="7.2" width="16" height="11.6" rx="3" stroke="#FFF9F0" stroke-width="2" fill="rgba(255,249,240,0.14)"/>` +
      `<path d="M8.8 7.2l1.4-2.2h3.6l1.4 2.2" stroke="#FFF9F0" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<circle cx="12" cy="13" r="3.1" fill="#F6C867"/></svg>`;
  }
  if (kind === 'fish') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M5.5 12c2.5-3.6 7-4.5 11.2-1.8L20 7.8v8.4l-3.3-2.4C12.5 16.5 8 15.6 5.5 12z" fill="#7ED8F6"/>` +
      `<circle cx="9.5" cy="11.3" r="1.1" fill="#1A1420"/></svg>`;
  }
  if (kind === 'sit' || kind === 'pet') {
    return svgRubyHeart(true, size);
  }
  if (kind === 'catch') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<circle cx="12" cy="12" r="7.5" stroke="#F6C867" stroke-width="2.2" stroke-dasharray="4 3"/>` +
      `<path d="M12 6.8l1.3 3.4 3.4 1.3-3.4 1.3L12 16.2l-1.3-3.4-3.4-1.3 3.4-1.3L12 6.8z" fill="#FFF9F0"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M12 3.8l2 5.4 5.4 2-5.4 2-2 5.4-2-5.4-5.4-2 5.4-2 2-5.4z" fill="#F6C867"/>` +
    `<circle cx="18.2" cy="6.2" r="1.4" fill="#FF7FA8"/></svg>`;
}

function classifyInteractPrompt(promptTxt = '') {
  const s = String(promptTxt || '').toLowerCase();
  if (s.includes('catch') || s.includes('lasso') || s.includes('bubble') || s.includes('harmony')) return { label: 'Catch', kind: 'catch' };
  if (s.includes('talk') || s.includes('chat')) return { label: 'Talk', kind: 'talk' };
  if (s.includes('fish') || s.includes('cast') || s.includes('reel')) return { label: 'Fish', kind: 'fish' };
  if (s.includes('photo') || s.includes('snap') || s.includes('vista') || s.includes('camera')) return { label: 'Photo', kind: 'photo' };
  if (s.includes('relax') || s.includes('sit') || s.includes('picnic') || s.includes('lounge')) return { label: 'Sit', kind: 'sit' };
  if (s.includes('high-five') || s.includes('pet')) return { label: 'Pet', kind: 'pet' };
  if (s.includes('lore') || s.includes('read') || s.includes('memory') || s.includes('stele')) return { label: 'Read', kind: 'open' };
  if (s.includes('bell') || s.includes('chime') || s.includes('ring')) return { label: 'Ring', kind: 'open' };
  if (s.includes('closet') || s.includes('makeover')) return { label: 'Closet', kind: 'open' };
  if (s.includes('enter')) return { label: 'Enter', kind: 'open' };
  if (s.includes('play') || s.includes('spin') || s.includes('start')) return { label: 'Play', kind: 'open' };
  return { label: 'Open', kind: 'open' };
}

function loadTouchPref() {
  try {
    const v = localStorage.getItem(TOUCH_PREF_KEY);
    return TOUCH_PREFS.includes(v) ? v : 'auto';
  } catch (_) {
    return 'auto';
  }
}

function isTouchHudActive(app) {
  const pref = app.touchModePref || 'auto';
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return Boolean(
    Input.touchMode ||
    app.forceTouchUI ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints > 0)
  );
}

function cycleTouchPref(app) {
  const cur = app.touchModePref || 'auto';
  const nxt = TOUCH_PREFS[(TOUCH_PREFS.indexOf(cur) + 1) % TOUCH_PREFS.length];
  app.touchModePref = nxt;
  try { localStorage.setItem(TOUCH_PREF_KEY, nxt); } catch (_) {}
  SFX.ui(false);
}

function getFocusButtons(el, skipTabButtons = false) {
  return Array.from(el.querySelectorAll('button[data-act]')).filter(b => {
    if (b.disabled || b.offsetParent === null) return false;
    if (skipTabButtons && b.dataset.act === 'pauseTab') return false;
    return true;
  });
}

function paintDomFocus(el, ui, slotKey, skipTabButtons = false) {
  const btns = getFocusButtons(el, skipTabButtons);
  if (!btns.length) return btns;
  ui.focusIdx ??= {};
  const idx = clamp(ui.focusIdx[slotKey] || 0, 0, btns.length - 1);
  ui.focusIdx[slotKey] = idx;
  btns.forEach((b, i) => b.classList.toggle('is-gp-focus', i === idx));
  return btns;
}

function driveDomFocus(el, ui, slotKey, skipTabButtons = false) {
  const btns = paintDomFocus(el, ui, slotKey, skipTabButtons);
  if (!btns.length) return;
  const step = Input.mdx || Input.mdy;
  if (step) {
    ui.focusIdx[slotKey] = (ui.focusIdx[slotKey] + step + btns.length) % btns.length;
    SFX.ui(false);
    const nextBtn = btns[ui.focusIdx[slotKey]];
    btns.forEach((b, i) => b.classList.toggle('is-gp-focus', i === ui.focusIdx[slotKey]));
    nextBtn?.scrollIntoView?.({ block: 'nearest' });
  }
  if (Input.A()) {
    btns[ui.focusIdx[slotKey]]?.click();
  }
}

function xpNeeded(lv) {
  return 40 + (Number(lv) || 1) * 35;
}

function getAllBoardQuests() {
  const out = [];
  for (const b of QUEST_BOARDS) {
    for (const q of (b.boardQuests || [])) out.push({ ...q, boardName: b.name, biome: b.biome });
  }
  return out;
}

function getStaticPois() {
  if (_staticPois) return _staticPois;
  const list = [];
  BIOME_LIST.forEach((b, i) => list.push({ kind: 'waystone', idx: i, x: b.waystone[0], z: b.waystone[1], name: `${b.name} Waystone`, yOff: 3.1 }));
  CAVE_DEFS.forEach((c, i) => list.push({ kind: 'cave', idx: i, x: c.x, z: c.z, name: c.name, recLevel: c.recLevel, yOff: 3.8 }));
  QUEST_BOARDS.forEach(b => list.push({ kind: 'board', id: b.id, x: b.x, z: b.z, name: 'Quest Board', yOff: 3.2 }));
  GOLDEN_CHEST_SPOTS.forEach((c, i) => list.push({ kind: 'chest', idx: i, x: c.x, z: c.z, name: c.label, yOff: 2.1 }));
  ARCADE_SPOTS.gachapon.forEach(a => list.push({ kind: 'gacha', x: a.x, z: a.z, name: 'Gachapon', yOff: 3.4 }));
  ARCADE_SPOTS.clamshell.forEach(a => list.push({ kind: 'clam', x: a.x, z: a.z, name: 'Clam Shuffle', yOff: 2.8 }));
  ARCADE_SPOTS.wheel.forEach(a => list.push({ kind: 'wheel', x: a.x, z: a.z, name: 'Prize Wheel', yOff: 4.0 }));
  ARCADE_SPOTS.minigames.forEach(m => list.push({ kind: 'minigame', id: m.id, x: m.x, z: m.z, name: m.name, yOff: 3.0 }));
  list.push({ kind: 'choir', x: ARCADE_SPOTS.puzzles.choir.x, z: ARCADE_SPOTS.puzzles.choir.z, name: 'Song Choir', yOff: 3.0 });
  list.push({ kind: 'dew', x: ARCADE_SPOTS.puzzles.dewOrbs.x, z: ARCADE_SPOTS.puzzles.dewOrbs.z, name: 'Dew Orbs', yOff: 2.8 });
  list.push({ kind: 'toy', x: ARCADE_SPOTS.toyBox.x, z: ARCADE_SPOTS.toyBox.z, name: 'Spa Toy Box', yOff: 2.4 });
  TOTEM_DEFS.forEach(t => list.push({ kind: 'totem', idx: t.idx, x: t.x, z: t.z, name: `${t.name} Totem`, yOff: 3.6 }));
  SQUISHIES.forEach((sq, i) => list.push({ kind: 'squishy', idx: i, x: sq.x, z: sq.z, name: sq.name, yOff: 2.3 }));
  _staticPois = list;
  return list;
}

function getSavedName(app) {
  if (!app.hasSave()) return 'Mochi';
  try { return stripEmoji(JSON.parse(localStorage.getItem(SAVE_KEY))?.G?.name || 'Mochi') || 'Mochi'; }
  catch (_) { return 'Mochi'; }
}

function createContainers(root) {
  const mk = (cls) => {
    const el = document.createElement('div');
    el.className = `${cls} is-hidden`;
    root.appendChild(el);
    return el;
  };
  const els = {
    root,
    title: mk('screen-title'),
    name: mk('screen-name'),
    diff: mk('screen-diff'),
    hud: mk('hud-layer'),
    glam: mk('screen-glam'),
    pause: mk('screen-pause'),
    rescue: mk('modal-backdrop'),
    dialog: mk('modal-backdrop is-dialog-backdrop'),
    board: mk('modal-backdrop'),
    arcade: mk('modal-backdrop')
  };
  els.hud.innerHTML = [
    '<div class="world-labels-layer"></div>',
    '<div class="hud-top">',
    '  <div class="hud-left-col"></div>',
    '  <div class="hud-center-col">',
    '    <div class="biome-banner" aria-hidden="true"></div>',
    '    <div class="tutorial-coach glass-surface is-hidden" data-ui-interactive="1"></div>',
    '    <div class="hud-minigame glass-surface is-hidden"></div>',
    '    <div class="toast-stack"></div>',
    '  </div>',
    '  <div class="hud-right-col">',
    '    <div class="quick-btn-row"></div>',
    '    <button type="button" tabindex="-1" class="objective-whisper glass-surface" data-ui-interactive="1" data-act="openQuests" title="View Active Quest"></button>',
    '    <div class="hud-quick-controls glass-surface is-hidden" data-ui-interactive="1"></div>',
    '  </div>',
    '</div>',
    '<button type="button" tabindex="-1" class="hud-interact is-hidden" data-ui-interactive="1" data-act="interactNow"></button>',
    '<div class="hud-touch is-hidden"></div>'
  ].join('');
  els.labelLayer = els.hud.querySelector('.world-labels-layer');
  els.hudLeft = els.hud.querySelector('.hud-left-col');
  els.biomeBanner = els.hud.querySelector('.biome-banner');
  els.tutorialCoach = els.hud.querySelector('.tutorial-coach');
  els.toastStack = els.hud.querySelector('.toast-stack');
  els.quickBtns = els.hud.querySelector('.quick-btn-row');
  els.objectiveWhisper = els.hud.querySelector('.objective-whisper');
  els.quickControls = els.hud.querySelector('.hud-quick-controls');
  els.mgHud = els.hud.querySelector('.hud-minigame');
  els.interact = els.hud.querySelector('.hud-interact');
  els.touch = els.hud.querySelector('.hud-touch');
  els.labelPool = Array.from({ length: 6 }, () => {
    const d = document.createElement('div');
    d.className = 'world-label is-hidden';
    els.labelLayer.appendChild(d);
    return d;
  });
  return els;
}

function bindTouchStick(ui) {
  const zone = ui.els.touch.querySelector('.touch-stick-zone');
  const base = ui.els.touch.querySelector('.touch-stick-base');
  const knob = ui.els.touch.querySelector('.touch-knob');
  let stickId = null;
  let originX = 0;
  let originY = 0;

  const updateStick = (cx, cy) => {
    const dx = cx - originX;
    const dy = cy - originY;
    const maxR = Math.max(38, base.offsetWidth * 0.39);
    const mag = Math.hypot(dx, dy);
    const s = mag > maxR ? maxR / mag : 1;
    const kx = dx * s, ky = dy * s;
    const nx = clamp(kx / maxR, -1, 1);
    const ny = clamp(ky / maxR, -1, 1);
    knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    base.classList.toggle('is-sprinting', Math.hypot(nx, ny) >= 0.90);
    Input.setVirtualMove(nx, ny);
  };

  const resetStick = () => {
    stickId = null;
    base.classList.remove('is-active', 'is-sprinting');
    base.style.left = '';
    base.style.top = '';
    base.style.bottom = '';
    knob.style.transform = 'translate3d(0px, 0px, 0)';
    Input.setVirtualMove(0, 0);
  };

  zone.addEventListener('pointerdown', e => {
    if (stickId !== null) return;
    e.preventDefault();
    e.stopPropagation();
    SFX.init();
    stickId = e.pointerId;
    zone.setPointerCapture?.(e.pointerId);
    const zr = zone.getBoundingClientRect();
    const half = (base.offsetWidth || 124) * 0.5;
    const lx = clamp(e.clientX - zr.left, half + 8, Math.max(half + 8, zr.width - half - 8));
    const ly = clamp(e.clientY - zr.top, half + 8, Math.max(half + 8, zr.height - half - 8));
    base.style.left = `${(lx - half).toFixed(1)}px`;
    base.style.top = `${(ly - half).toFixed(1)}px`;
    base.style.bottom = 'auto';
    base.classList.add('is-active');
    originX = zr.left + lx;
    originY = zr.top + ly;
    updateStick(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== stickId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  });
  zone.addEventListener('pointerup', e => { if (e.pointerId === stickId) resetStick(); });
  zone.addEventListener('pointercancel', e => { if (e.pointerId === stickId) resetStick(); });
}

function buildTouchDom(ui, app) {
  ui.els.touch.innerHTML = [
    '<div class="touch-stick-zone" data-ui-interactive="1">',
    '  <div class="touch-stick-base">',
    '    <div class="touch-stick-ring"></div>',
    '    <span class="touch-stick-dot n"></span><span class="touch-stick-dot s"></span>',
    '    <span class="touch-stick-dot w"></span><span class="touch-stick-dot e"></span>',
    '    <div class="touch-knob"></div>',
    '  </div>',
    '</div>',
    '<div class="touch-arc">',
    `  <button type="button" tabindex="-1" class="touch-arc-btn arc-floatie is-hidden" data-ui-interactive="1" data-tact="floatie" aria-label="Yuzu Floatie">${svgFloatieGlyph(20)}<span class="touch-arc-lbl">Float</span></button>`,
    `  <button type="button" tabindex="-1" class="touch-arc-btn arc-sing" data-ui-interactive="1" data-vbtn="X" aria-label="Sparkle Sing">${svgSingGlyph(21)}<span class="touch-arc-lbl">Sing</span></button>`,
    `  <button type="button" tabindex="-1" class="touch-arc-btn arc-interact is-hidden" data-ui-interactive="1" data-tact="interact" aria-label="Interact">${svgInteractGlyph('open', 23)}<span class="touch-arc-lbl">Open</span></button>`,
    `  <button type="button" tabindex="-1" class="touch-arc-btn arc-dash" data-ui-interactive="1" data-vbtn="B" aria-label="Dash">${svgDashGlyph(21)}<span class="touch-arc-lbl">Dash</span></button>`,
    `  <button type="button" tabindex="-1" class="touch-arc-btn arc-jump" data-ui-interactive="1" data-vbtn="A" aria-label="Jump">${svgJumpGlyph(26)}<span class="touch-arc-lbl">Jump</span></button>`,
    '</div>'
  ].join('');
  ui.els.touchJump = ui.els.touch.querySelector('.arc-jump');
  ui.els.touchDash = ui.els.touch.querySelector('.arc-dash');
  ui.els.touchSing = ui.els.touch.querySelector('.arc-sing');
  ui.els.touchInteract = ui.els.touch.querySelector('.arc-interact');
  ui.els.touchFloatie = ui.els.touch.querySelector('.arc-floatie');

  bindTouchStick(ui);

  ui.els.touch.querySelectorAll('[data-vbtn]').forEach(el => {
    const code = el.dataset.vbtn;
    let activePid = null;
    const release = () => {
      if (activePid === null) return;
      activePid = null;
      el.classList.remove('is-pressed');
      Input.setVirtualButton(code, false);
    };
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      SFX.init();
      activePid = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('is-pressed');
      Input.setVirtualButton(code, true);
    });
    el.addEventListener('pointerup', e => { if (e.pointerId === activePid) release(); });
    el.addEventListener('pointercancel', release);
  });

  const bindInstantTap = (el, fn) => {
    if (!el) return;
    let activePid = null;
    const clear = () => { activePid = null; el.classList.remove('is-pressed'); };
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      SFX.init();
      activePid = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('is-pressed');
      fn();
    });
    el.addEventListener('pointerup', e => { if (e.pointerId === activePid) clear(); });
    el.addEventListener('pointercancel', clear);
  };

  bindInstantTap(ui.els.touchInteract, () => {
    if (typeof app.tryInteract === 'function') app.tryInteract();
    else interactOrJump(app);
  });

  bindInstantTap(ui.els.touchFloatie, () => {
    if (typeof app.toggleFloatie === 'function') app.toggleFloatie();
    else {
      Input.setVirtualButton('Floatie', true);
      setTimeout(() => Input.setVirtualButton('Floatie', false), 80);
    }
  });
}

function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
}

function cycleQuality(app) {
  const nxt = QUALITY_MODES[(QUALITY_MODES.indexOf(app.quality.mode) + 1) % QUALITY_MODES.length];
  app.setQuality?.(nxt);
  SFX.ui(false);
}

function chooseTitle(idx, app) {
  const saved = app.hasSave();
  SFX.ui(true);
  app.P.zen = false;
  app.P.inSpa = false;
  app.cam.yaw = 0;
  if (saved && idx === 0) {
    app.loadSave();
    const [sx, sz] = WORLD_LAYOUT.PLAYER_SPAWN;
    app.P.x = sx;
    app.P.z = sz;
    app.P.y = app.surfaceY(sx, sz);
    app.state = 'play';
  } else {
    app.resetNewGame();
    app.G.name = 'Mochi';
    app.state = 'name';
  }
}

function finishName(ui, app) {
  const cleanName = stripEmoji(app.G.name).slice(0, 10).trim();
  app.G.name = cleanName || 'Mochi';
  const inp = ui.els.name.querySelector('.name-input');
  if (inp) inp.blur();
  SFX.glam();
  app.state = 'diff';
}

function pressStamp(ui, app, key) {
  SFX.ui(true);
  if (key === 'DEL') app.G.name = (app.G.name || '').slice(0, -1);
  else if (key === 'OK') finishName(ui, app);
  else if ((app.G.name || '').length < 10) {
    app.G.name = (app.G.name || '') + ((app.G.name || '').length === 0 ? key : key.toLowerCase());
  }
  const inp = ui.els.name.querySelector('.name-input');
  if (inp) inp.value = app.G.name;
}

function startAdventure(ui, app) {
  const { G, P } = app;
  G.cozy = ui.diffIdx === 0;
  G.guide = true;
  const [sx, sz] = WORLD_LAYOUT.PLAYER_SPAWN;
  P.x = sx;
  P.z = sz;
  P.y = app.surfaceY(sx, sz);
  P.lastSafePos = { x: P.x, y: P.y, z: P.z };
  SFX.fanfare();
  Input.rumble(0.3, 0.5, 220);
  app.Tutorial?.start?.(app);
  app.saveGame();
  app.state = 'play';
  app.say(
    'Lottie',
    'Spa Guardian Axolotl',
    '#ffafcc',
    '#ff5d8f',
    `Hi ${G.name}! Welcome to Sparkle Springs 3D! Let's try a few quick moves right here in Spa Town — follow the golden guide at the top, or visit Mimi's Rose Pavilion to the West for a Makeover!`,
    540
  );
}

function applyPreviewCosmetics(app, eq) {
  const targetEq = eq || app.P.eq;
  if (app.UI) app.UI.previewEq = eq;
  try { app.Player3D?.setCosmetics?.(targetEq, app.gTime); } catch (_) {}
  try { app.PlayableSquishy3D?.setCosmetics?.(targetEq, app.gTime); } catch (_) {}
}

function setGlamTab(ui, app, tabIdx) {
  ui.glamTab = ((Number(tabIdx) || 0) % GLAM_TABS.length + GLAM_TABS.length) % GLAM_TABS.length;
  ui.glamIdx = 0;
  if (GLAM_TABS[ui.glamTab] === 'friends') ui.glamFilter = 'all';
  const curCat = GLAM_TABS[ui.glamTab];
  app.glamTab = curCat;
  if (app.UI) app.UI.glamTab = curCat;
  revertGlamPreview(ui, app);
  SFX.ui(false);
}

function setGlamFilter(ui, app, filter) {
  const next = (filter === 'owned' || filter === 'shop') ? filter : 'all';
  if (ui.glamFilter === next) return;
  ui.glamFilter = next;
  revertGlamPreview(ui, app);
  SFX.ui(false);
}

function spawnGlamSparkles(col = '#ffd166', count = 16) {
  try {
    burst3D(0, 181.25, 0, col, count);
    burst3D(0, 181.0, 0.35, '#ff9ebb', Math.max(6, Math.round(count * 0.55)));
  } catch (_) {}
}

function randomizeGlamLook(ui, app) {
  const { G, P } = app;
  const pickOwned = (cat, allowNone = false) => {
    const list = COSMETICS[cat] || [];
    const owned = list.filter(it => it.id !== 'none' && (Boolean(G.owned[cat]?.includes(it.id)) || (Number(it.cost) || 0) <= 0));
    if (!owned.length) return allowNone ? 'none' : (P.eq[cat] || list[0]?.id || 'classic');
    if (allowNone && Math.random() < 0.16) return 'none';
    const others = owned.filter(it => it.id !== P.eq[cat]);
    const pool = others.length ? others : owned;
    return pool[Math.floor(Math.random() * pool.length)].id;
  };
  P.eq.fur = pickOwned('fur', false);
  P.eq.makeup = pickOwned('makeup', true);
  P.eq.blush = pickOwned('blush', true);
  P.eq.hat = pickOwned('hat', false);
  P.eq.trail = pickOwned('trail', true);
  revertGlamPreview(ui, app);
  app.cam.glamSpinT = 0.85;
  spawnGlamSparkles('#ffd166', 22);
  SFX.fanfare();
  app.saveGame();
  pushToast(ui, { title: 'Surprise Look!', sub: 'Fresh boutique makeover styled just for you', icon: 'wand', tone: 'gold' });
}

function resetGlamLook(ui, app) {
  const { P } = app;
  P.eq.hat = 'none';
  P.eq.makeup = 'none';
  P.eq.blush = 'none';
  P.eq.trail = 'none';
  revertGlamPreview(ui, app);
  spawnGlamSparkles('#9bf6ff', 12);
  SFX.ui(false);
  app.saveGame();
}

function unequipGlamSlot(ui, app, slot) {
  if (!UNEQUIPPABLE_CATS.has(slot)) return;
  app.P.eq[slot] = 'none';
  revertGlamPreview(ui, app);
  spawnGlamSparkles('#ffafcc', 10);
  SFX.ui(false);
  app.saveGame();
}

function revertGlamPreview(ui, app) {
  ui.previewEq = null;
  applyPreviewCosmetics(app, null);
}

function previewGlamSelection(ui, app) {
  const cat = GLAM_TABS[ui.glamTab];
  if (cat === 'friends') {
    revertGlamPreview(ui, app);
    return;
  }
  const item = COSMETICS[cat]?.[ui.glamIdx];
  if (!item) return;
  const nextEq = { ...app.P.eq, [cat]: item.id };
  ui.previewEq = nextEq;
  applyPreviewCosmetics(app, nextEq);
}

function closeGlam(ui, app) {
  revertGlamPreview(ui, app);
  app.cam.faceZoom = false;
  SFX.ui(true);
  app.saveGame();
  app.state = 'play';
}

function applyGlamItem(ui, app, tabIdx, itemIdx) {
  const cat = GLAM_TABS[tabIdx];
  const { G, P } = app;
  if (cat === 'friends') {
    const id = CHAR_IDS[itemIdx];
    const spec = CHAR_SPECS[id];
    if (!spec) return;
    if (id !== 'capy' && !G.squishies[spec.sqIndex]) {
      SFX.bump();
      const hint = spec.sqIndex === 12
        ? 'Help Ellie find 3 Sweet Clovers west of Spa Town!'
        : `Rescue ${spec.name} to play as them!`;
      pushToast(ui, { title: 'Locked Friend', sub: hint, icon: 'lock', tone: 'berry' });
      return;
    }
    G.activeChar = id;
    SFX.glam();
    spawnGlamSparkles(spec.accent || '#ffafcc', 18);
    app.cam.glamSpinT = 0.72;
    app.saveGame();
    return;
  }
  const it = COSMETICS[cat]?.[itemIdx];
  if (!it) return;
  const canUnequip = UNEQUIPPABLE_CATS.has(cat);
  if (it.id === 'none' && canUnequip) {
    P.eq[cat] = 'none';
    SFX.ui(false);
    app.saveGame();
    revertGlamPreview(ui, app);
    return;
  }
  const owned = Boolean(G.owned[cat]?.includes(it.id)) || (Number(it.cost) || 0) <= 0;
  if (owned) {
    if (canUnequip && P.eq[cat] === it.id && it.id !== 'none') {
      P.eq[cat] = 'none';
      SFX.ui(false);
    } else {
      P.eq[cat] = it.id;
      SFX.glam();
      spawnGlamSparkles(it.color || it.main || it.accent || '#ffd166', 14);
    }
    app.saveGame();
  } else if (G.pearls >= it.cost) {
    G.pearls -= it.cost;
    G.owned[cat].push(it.id);
    P.eq[cat] = it.id;
    SFX.fanfare();
    spawnGlamSparkles('#ffd166', 24);
    app.cam.glamSpinT = 0.85;
    app.saveGame();
    pushToast(ui, { title: 'New Look Unlocked!', sub: it.name, icon: 'sparkles', tone: 'gold' });
  } else {
    SFX.bump();
    pushToast(ui, { title: 'Need More Sparkle Gems', sub: `${it.name} costs ${it.cost} Gems`, icon: 'pearl', tone: 'berry' });
  }
  revertGlamPreview(ui, app);
}

function triggerFastTravel(ui, app, idx) {
  const b = BIOME_LIST[idx];
  if (!b || !app.G.waystones?.[idx]) {
    SFX.bump();
    return;
  }
  const handled = app.Quests?.fastTravelWaystone?.(idx, app);
  if (!handled) {
    const [wx, wz] = b.waystone;
    app.P.x = wx;
    app.P.z = wz + 2.5;
    app.P.y = app.surfaceY(app.P.x, app.P.z);
    app.P.vx = 0;
    app.P.vy = 0;
    app.P.vz = 0;
    app.P.lastSafePos = { x: app.P.x, y: app.P.y, z: app.P.z };
    app.cam._snapped = true;
  }
  if (typeof SFX.play === 'function') SFX.play('waystone');
  else SFX.glam();
  app.state = 'play';
  pushToast(ui, { title: 'Waystone Travel', sub: b.name, icon: 'waystone', tone: 'mint' });
}

function advanceDialogClick(app) {
  const dlg = app.Dialog;
  if (!dlg) return;
  if (dlg.shown < dlg.text.length) {
    dlg.shown = dlg.text.length;
    return;
  }
  const cb = dlg.onDone;
  app.Dialog = null;
  SFX.ui(true);
  if (cb) cb();
}

function toastToneFromItem(item) {
  if (item.tone) return item.tone;
  const col = String(item.col || '').toLowerCase();
  if (col.includes('72ef') || col.includes('80ff') || col.includes('95f2') || col.includes('9bf6')) return 'mint';
  if (col.includes('ff5c') || col.includes('ff9e') || col.includes('ff4d')) return 'berry';
  return 'gold';
}

function toastDedupeKey(title, sub) {
  const up = `${title} ${sub}`.toUpperCase();
  if (title.includes('Waystone')) return 'waystone';
  if (up.includes('LEVEL UP')) return 'levelup';
  if (up.includes('GOLDEN KEY')) return 'goldenkey';
  if (up.includes('CAVE CLEARED') || up.includes('WAVE ')) return 'cavewave';
  if (title.includes('Prism Cracked')) return 'prismcrack';
  if (title.includes('Glimmer Chest')) return 'glimmerchest';
  if (title.includes('Tummy') || title.includes('Yuzu Snack') || title.includes('Spa Berry')) return 'need_food';
  if (title.includes('Hydration') || title.includes('Yuzu Fizz') || title.includes('Spring Water')) return 'need_drink';
  return title.toLowerCase();
}

function pushToast(ui, item) {
  if (!item) return;
  const title = stripEmoji(item.title || item.text || 'Sparkle Update');
  const sub = stripEmoji(item.sub || item.subtitle || '');
  const tone = toastToneFromItem(item);
  const ttl = clamp(Number(item.duration ?? item.ttl) || 2.7, 1.5, 3.6);
  const dKey = toastDedupeKey(title, sub);
  const existing = ui.toasts.find(t => t.dKey === dKey);
  if (existing) {
    existing.id = ++ui.toastSeq;
    existing.title = title;
    existing.sub = sub;
    existing.icon = item.icon || existing.icon || 'sparkles';
    existing.tone = tone;
    existing.ttl = ttl;
    return;
  }
  ui.toasts.push({ id: ++ui.toastSeq, dKey, title, sub, icon: item.icon || 'sparkles', tone, ttl });
  while (ui.toasts.length > 2) ui.toasts.shift();
}

/* ================= TITLE SCREEN ================= */
function syncTitle(ui, app) {
  const saved = app.hasSave();
  const savedName = getSavedName(app);
  const opts = saved ? [`Continue ${savedName}`, 'New Adventure'] : ['Start Adventure'];
  if (Input.mdy) { ui.titleIdx = (ui.titleIdx + opts.length + Input.mdy) % opts.length; SFX.ui(false); }
  if (Input.A()) { chooseTitle(ui.titleIdx, app); return; }

  const qShort = app.quality.mode === 'auto' ? `Auto (${app.quality.tier})` : app.quality.mode;
  const touch = isTouchHudActive(app);
  const key = `${saved}|${savedName}|${ui.titleIdx}|${qShort}|${SFX.muted}|${Input.gpConnected}|${touch}`;
  if (ui.keys.title === key) return;
  ui.keys.title = key;

  const hint = touch
    ? 'Drag sky to look around · Tap to begin'
    : (Input.gpConnected ? 'Gamepad Ready · Press A' : 'Drag scene to orbit · Space or Click');
  const primaryBtn = btn(
    'titleChoose',
    `${iconSvg('sparkles', { size: 17 })}<span>${clean(opts[0])}</span>`,
    `primary title-cta ${ui.titleIdx === 0 ? 'is-focused' : ''}`,
    'data-idx="0"'
  );
  const secondaryBtn = saved
    ? btn('titleChoose', `<span>${clean(opts[1])}</span>`, `glass title-secondary ${ui.titleIdx === 1 ? 'is-focused' : ''}`, 'data-idx="1"')
    : '';

  ui.els.title.innerHTML = [
    '<div class="title-top-utils">',
    `  ${btn('cycleQuality', `${iconSvg('settings', { size: 15 })}<span>${clean(qShort)}</span>`, 'glass pill title-quality-btn', 'title="Cycle Graphics Quality"')}`,
    `  ${btn('toggleSound', svgSoundGlyph(SFX.muted, 17), 'glass icon-circle', `title="${SFX.muted ? 'Unmute Sound' : 'Mute Sound'}"`)}`,
    '</div>',
    '<div class="title-emblem">',
    '  <img class="title-crest-img" src="./assets/capy/ui/title_crest.png" alt="" aria-hidden="true" draggable="false">',
    '  <div class="title-kicker">Capybara &amp; The</div>',
    '  <h1 class="title-main">Sparkle Springs</h1>',
    '  <div class="title-divider"><span class="title-divider-line"></span><span class="title-divider-gem"></span><span class="title-divider-line"></span></div>',
    '  <div class="title-sub">11-Biome 3D Adventure</div>',
    '</div>',
    '<div class="title-actions">',
    `  <div class="title-btn-row">${primaryBtn}${secondaryBtn}</div>`,
    `  <div class="title-hint">${clean(hint)}</div>`,
    '</div>'
  ].join('');
}

/* ================= NAME SCREEN ================= */
function syncName(ui, app) {
  const { G } = app;
  const inp = ui.els.name.querySelector('.name-input');
  const inpFocused = inp && document.activeElement === inp;

  if (!inpFocused) {
    let confirmed = false;
    Input.typed.forEach(ch => {
      if (ch === 'DEL') G.name = (G.name || '').slice(0, -1);
      else if (ch === 'OK') confirmed = true;
      else if ((G.name || '').length < 10) G.name = (G.name || '') + ch;
    });
    if (confirmed) { finishName(ui, app); return; }
    if (Input.mdx) { ui.kbIdx = (ui.kbIdx + STAMP_KEYS.length + Input.mdx) % STAMP_KEYS.length; SFX.ui(false); }
    if (Input.mdy) { ui.kbIdx = (ui.kbIdx + STAMP_KEYS.length + Input.mdy * 10) % STAMP_KEYS.length; SFX.ui(false); }
    if (Input.Y()) { G.name = PRESETS[(PRESETS.indexOf(G.name) + 1) % PRESETS.length]; SFX.glam(); }
    if (Input.B()) { G.name = (G.name || '').slice(0, -1); SFX.ui(false); }
    if (Input.A()) { pressStamp(ui, app, STAMP_KEYS[ui.kbIdx]); return; }
  }
  if (Input.Start()) { finishName(ui, app); return; }

  const key = `${G.name}|${ui.kbIdx}`;
  if (ui.keys.name === key) return;
  ui.keys.name = key;

  if (inp && !inpFocused) {
    inp.value = stripEmoji(G.name || '');
    ui.els.name.querySelectorAll('.stamp-btn').forEach((b, i) => b.classList.toggle('is-focused', i === ui.kbIdx));
    ui.els.name.querySelectorAll('.preset-btn').forEach(b => b.classList.toggle('primary', b.dataset.preset === G.name));
    return;
  }

  const presetsHtml = PRESETS.map(nm => btn('namePreset', clean(nm), `sm pill preset-btn ${G.name === nm ? 'primary' : ''}`, `data-preset="${esc(nm)}"`)).join('');
  const stampsHtml = STAMP_KEYS.map((k, i) => btn('nameStamp', clean(k), `stamp-btn ${k === 'OK' ? 'mint' : (k === 'DEL' ? 'ghost' : '')} ${i === ui.kbIdx ? 'is-focused' : ''}`, `data-stamp="${esc(k)}"`)).join('');

  ui.els.name.innerHTML = [
    '<div class="vellum-panel name-drawer" data-ui-interactive="1">',
    `  <div class="panel-header"><span class="panel-title">${iconSvg('capy', { size: 22 })}<span>Name Your Capybara</span></span><span class="ui-badge">Max 10 letters</span></div>`,
    '  <div class="name-input-row">',
    `    <input class="name-input" type="text" maxlength="10" value="${clean(G.name || 'Mochi')}" placeholder="Mochi" data-ui-interactive="1" aria-label="Capybara Name">`,
    `    ${btn('finishName', `<span>Next</span>${iconSvg('arrowRight', { size: 16, color: '#FFFDFB' })}`, 'mint')}`,
    '  </div>',
    `  <div class="preset-row">${presetsHtml}</div>`,
    `  <div class="stamp-grid">${stampsHtml}</div>`,
    `  <div class="meta-footer-row"><span>Drag the left scene to preview</span>${btn('nameBack', 'Back to Title', 'sm ghost')}</div>`,
    '</div>'
  ].join('');

  const nextInp = ui.els.name.querySelector('.name-input');
  nextInp.addEventListener('input', () => {
    app.G.name = stripEmoji(nextInp.value).slice(0, 10);
    ui.keys.name = `${app.G.name}|${ui.kbIdx}`;
  });
  nextInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finishName(ui, app); } });
}

/* ================= DIFFICULTY / MODE SCREEN ================= */
function syncDiff(ui, app) {
  if (Input.mdx) { ui.diffIdx = 1 - ui.diffIdx; SFX.ui(false); }
  if (Input.A()) { startAdventure(ui, app); return; }

  const key = `${app.G.name}|${ui.diffIdx}|${isTouchHudActive(app)}`;
  if (ui.keys.diff === key) return;
  ui.keys.diff = key;

  const modes = [
    {
      idx: 0, title: 'Cozy Mode', badge: 'Relaxed', badgeCls: 'mint', icon: 'heart',
      desc: 'Relaxed pace, soft hazard cushion, and stress-free exploration.',
      bullets: ['Gentler critter telegraphs (1.55s)', 'Wider mini-game hoops & extra time', 'Soft bubble rescue on deep water', 'Golden Sky-Beam & Compass guide']
    },
    {
      idx: 1, title: 'Adventure Mode', badge: 'Action', badgeCls: 'berry', icon: 'trophy',
      desc: 'Crisp timing, lively caves, and full arcade challenge.',
      bullets: ['Snappy 1.15s danger telegraphs', 'Full-speed clamshell & slalom pars', 'Rewarding dodge & counter timing', 'Full 11-biome explorer challenge']
    }
  ];

  const cardsHtml = modes.map(m => {
    const bullets = m.bullets.map(b => `<li>${iconSvg('check', { size: 14 })}<span>${clean(b)}</span></li>`).join('');
    return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="diffPick" data-idx="${m.idx}" class="diff-card ${ui.diffIdx === m.idx ? 'is-selected' : ''}">` +
      `<div class="row-between"><strong class="panel-title" style="font-size:16px">${iconSvg(m.icon, { size: 19 })}<span>${clean(m.title)}</span></strong><span class="ui-badge ${m.badgeCls}">${m.badge}</span></div>` +
      `<p>${clean(m.desc)}</p><ul class="diff-list">${bullets}</ul></button>`;
  }).join('');

  ui.els.diff.innerHTML = [
    '<div class="vellum-panel diff-wrap" data-ui-interactive="1">',
    `  <div class="panel-header"><span class="panel-title">Choose ${clean(app.G.name)}'s Journey</span><span class="ui-badge gold">Select Style</span></div>`,
    `  <div class="diff-grid">${cardsHtml}</div>`,
    `  <div class="meta-footer-row"><span>${isTouchHudActive(app) ? 'Tap a style to begin your adventure' : 'Left / Right to choose · Space or Click to begin'}</span>${btn('diffStart', `${iconSvg('sparkles', { size: 16 })}<span>Begin Adventure</span>`, 'mint pill')}</div>`,
    '</div>'
  ].join('');
}

/* ================= ULTRA-CLEAN PLAY HUD ================= */
function buildVitalsPillHtml(app, touch) {
  const { G, P } = app;
  const spec = CHAR_SPECS[G.activeChar] || CHAR_SPECS.capy;
  const lv = Number(G.level) || 1;
  const xp = Number(G.xp) || 0;
  const need = xpNeeded(lv);
  const xpPct = clamp(lv >= 20 ? 100 : (xp / Math.max(1, need)) * 100, 0, 100);
  const maxH = Math.max(1, Number(G.maxHearts) || 5);
  const hp = clamp(Number(G.hearts ?? maxH), 0, maxH);
  let heartsHtml = '';
  for (let i = 0; i < maxH; i++) heartsHtml += svgRubyHeart(i < hp, 14);

  const keyHtml = G.goldenKey
    ? `<span class="hud-vsep"></span><span class="hud-counter is-gold" title="Golden Key">${iconSvg('key', { size: 15 })}<span>Key</span></span>`
    : '';
  const onsenHtml = (P.spaBuffT || 0) > 0
    ? `<span class="hud-extra-chip glass-surface onsen tnum">${iconSvg('sparkles', { size: 14 })}<span>Onsen ${Math.ceil(P.spaBuffT)}s</span></span>`
    : '';
  const healHtml = hp < maxH
    ? btn('eatSnack', `${iconSvg('yuzu', { size: 14 })}<span>${touch ? 'Heal' : 'Heal [1]'}</span>`, 'hud-heal-chip')
    : '';

  return [
    '<div class="hud-vitals-row">',
    '  <div class="hud-vitals-pill glass-surface">',
    `    <div class="hud-portrait" style="border-color:${esc(spec.accent || 'rgba(255,244,226,0.45)')}">${iconSvg(speciesIconName(spec.species), { size: 22 })}<span class="hud-lv-dot tnum">${lv}</span></div>`,
    '    <div class="hud-hearts-stack">',
    `      <div class="hud-hearts-icons">${heartsHtml}</div>`,
    `      <div class="hud-xp-hairline"><div class="hud-xp-fill" style="width:${xpPct.toFixed(1)}%"></div></div>`,
    '    </div>',
    '    <span class="hud-vsep"></span>',
    `    <span class="hud-counter tnum" title="Pearls">${iconSvg('pearl', { size: 15 })}<span>${Number(G.pearls) || 0}</span></span>`,
    '    <span class="hud-vsep"></span>',
    `    <span class="hud-counter is-squishy tnum" title="Rescued Friends">${iconSvg('squishy', { size: 15 })}<span>${app.sqCount()}/${SQUISHIES.length}</span></span>`,
    keyHtml,
    '  </div>',
    onsenHtml,
    healHtml,
    '</div>'
  ].join('');
}

function getFallbackInteractPrompt(app) {
  const { P, World } = app;
  const npc = World.npcs?.find(n => dist2(P.x, P.z, n.x, n.z) < 6.5);
  if (npc) return npc.id === 'mimi' ? 'Open Makeover Closet' : `Talk to ${npc.name}`;
  for (const b of QUEST_BOARDS) if (dist2(P.x, P.z, b.x, b.z) < 5.5) return 'Read Quest Notice Board';
  for (let i = 0; i < GOLDEN_CHEST_SPOTS.length; i++) {
    const c = GOLDEN_CHEST_SPOTS[i];
    if (!app.G.goldenChests?.[i] && dist2(P.x, P.z, c.x, c.z) < 5) return app.G.goldenKey ? `Open ${c.label}` : `${c.label} (Locked)`;
  }
  for (const a of ARCADE_SPOTS.gachapon) if (dist2(P.x, P.z, a.x, a.z) < 5.5) return 'Play Capsule Gachapon';
  for (const a of ARCADE_SPOTS.clamshell) if (dist2(P.x, P.z, a.x, a.z) < 5.5) return 'Play Clamshell Shuffle';
  for (const a of ARCADE_SPOTS.wheel) if (dist2(P.x, P.z, a.x, a.z) < 5.5) return 'Spin Rainbow Prize Wheel';
  if (dist2(P.x, P.z, ARCADE_SPOTS.toyBox.x, ARCADE_SPOTS.toyBox.z) < 5.5) return 'Open Spa Toy Box';
  for (const m of ARCADE_SPOTS.minigames) if (dist2(P.x, P.z, m.x, m.z) < 5.5) return `Start ${m.name}`;
  if (!app.Quests?.activeCave) {
    for (const c of CAVE_DEFS) if (dist2(P.x, P.z, c.x, c.z) < 6) return `Enter ${c.name}`;
  }
  return '';
}

function formatInteractKeyHtml(promptObj) {
  if (Input.usingGP) return iconSvg('gamepadA', { size: 18 });
  const raw = String(promptObj?.key || '').trim();
  const key = raw === 'E' ? 'E' : 'F';
  return `<span class="interact-keycap">${key}</span>`;
}

function syncHudHeroAndMission(ui, dt, app) {
  const { G, P, cam } = app;
  const touch = isTouchHudActive(app);
  const heroKey = `${touch}|${G.activeChar}|${G.level}|${G.xp}|${G.hearts}|${G.maxHearts}|${G.pearls}|${app.sqCount()}|${Boolean(G.goldenKey)}|${P.spaBuffT > 0 ? Math.ceil(P.spaBuffT) : 0}`;
  if (ui.keys.hero !== heroKey) {
    ui.keys.hero = heroKey;
    ui.els.hudLeft.innerHTML = buildVitalsPillHtml(app, touch);
  }

  const canCloset = app.hasSwim() || dist2(P.x, P.z, WORLD_LAYOUT.NPCS.mimi.x, WORLD_LAYOUT.NPCS.mimi.z) < 14;
  const todRaw = String(app.timeOfDay || app.Atmosphere?.timeOfDay || 'day').toLowerCase();
  const quickKey = `${touch}|${canCloset}|${todRaw}|${ui.showControlsCard}`;
  if (ui.keys.quick !== quickKey) {
    ui.keys.quick = quickKey;
    const icSz = touch ? 20 : 17;
    ui.els.quickBtns.innerHTML = [
      btn('openMap', `${iconSvg('map', { size: icSz })}${touch ? '' : '<span class="btn-key-hint">M</span>'}`, 'glass icon-circle', `title="${touch ? 'World Map' : 'World Map [M]'}" aria-label="World Map"`),
      canCloset ? btn('openGlam', `${iconSvg('closet', { size: icSz })}${touch ? '' : '<span class="btn-key-hint">Q</span>'}`, 'glass icon-circle', `title="${touch ? 'Makeover Closet' : 'Makeover Closet [Q]'}" aria-label="Makeover Closet"`) : '',
      btn('cycleTime', `${svgSkyTimeGlyph(todRaw, icSz)}${touch ? '' : '<span class="btn-key-hint">T</span>'}`, 'glass icon-circle', `title="${touch ? 'Sky Time of Day' : 'Sky Time [T]'}" aria-label="Sky Time of Day"`),
      touch ? '' : btn('toggleControls', svgQuestionGlyph(16), `glass icon-circle${ui.showControlsCard ? ' is-active' : ''}`, 'title="Controls Guide" aria-label="Controls Guide"'),
      btn('openPause', svgPauseGlyph(touch ? 17 : 15), 'glass icon-circle', `title="${touch ? 'Pause & Menu' : 'Pause & Menu [Esc]'}" aria-label="Pause Menu"`)
    ].join('');
  }

  // Optional Quick Controls Popover (desktop only, hidden unless user clicks ?)
  const showQuickControls = !touch && ui.showControlsCard;
  ui.els.quickControls.classList.toggle('is-hidden', !showQuickControls);
  if (showQuickControls && !ui.els.quickControls.innerHTML) {
    const rows = CONTROLS_LIST.map(c =>
      `<div class="hud-qc-row"><span>${clean(c.action)}</span><span class="hud-qc-key">${clean(c.key)}</span></div>`
    ).join('');
    ui.els.quickControls.innerHTML = [
      `<div class="hud-qc-head"><span>Controls</span>${btn('toggleControls', iconSvg('close', { size: 12, color: '#FFF9F0' }), 'glass icon-circle', 'style="width:22px;height:22px" title="Close"')}</div>`,
      rows
    ].join('');
  }

  // Cinematic fading biome location banner (invisible during normal roaming)
  const bId = app.biomeAt(P.x, P.z);
  if (bId !== ui.lastBiome) {
    ui.lastBiome = bId;
    ui.biomeBannerT = 3.2;
  } else if (ui.biomeBannerT > 0) {
    ui.biomeBannerT = Math.max(0, ui.biomeBannerT - dt);
  }
  const bInfo = BIOME_MAP[bId] || BIOME_LIST[0];
  const showBanner = ui.biomeBannerT > 0.35;
  const biomeKey = `${bId}|${showBanner}`;
  if (ui.keys.biome !== biomeKey) {
    ui.keys.biome = biomeKey;
    ui.els.biomeBanner.classList.toggle('is-visible', showBanner);
    ui.els.biomeBanner.setAttribute('aria-hidden', showBanner ? 'false' : 'true');
    if (showBanner) {
      ui.els.biomeBanner.innerHTML = [
        `<div class="biome-banner-title">${clean(bInfo.name)}</div>`,
        '<div class="biome-banner-rule"></div>',
        `<div class="biome-banner-sub">${clean(bInfo.subtitle)}</div>`
      ].join('');
    }
  }

  // Compact Interactive Tutorial Coach Pill (only visible while hands-on tutorial is active!)
  const tut = app.state === 'play' && !app.Dialog ? app.Tutorial?.getCard?.(app) : null;
  const tutKey = tut ? `${tut.idx}|${tut.title}|${tut.hint}|${tut.badge}` : 'off';
  if (ui.keys.tutorial !== tutKey) {
    ui.keys.tutorial = tutKey;
    ui.els.tutorialCoach.classList.toggle('is-hidden', !tut);
    if (tut) {
      const dots = Array.from({ length: tut.total }, (_, i) =>
        `<span class="tut-dot${i < tut.idx ? ' is-done' : (i === tut.idx ? ' is-now' : '')}"></span>`
      ).join('');
      ui.els.tutorialCoach.innerHTML = [
        `<div class="tut-top"><span class="tut-title">${clean(tut.title)}</span><span class="tut-dots">${dots}</span><button type="button" tabindex="-1" class="tut-skip" data-ui-interactive="1" data-act="skipTutorial">Skip</button></div>`,
        `<div class="tut-body"><span class="tut-hint">${clean(tut.hint)}</span><span class="tut-badge">${clean(tut.badge)}</span></div>`
      ].join('');
    } else {
      ui.els.tutorialCoach.innerHTML = '';
    }
  }

  // Compact single-line Objective Whisper (compass needle + 1 concise line + distance)
  const miss = app.getCurrentMission();
  const dMiss = Math.round(dist2(P.x, P.z, miss.x, miss.z));
  const relAngDeg = ((Math.atan2(miss.z - P.z, miss.x - P.x) + cam.yaw + Math.PI / 2) * 180 / Math.PI).toFixed(0);
  const shortTitle = stripEmoji(miss.title).replace(/^(Chapter \d+|Finale|Post-Game):\s*/i, '').trim() || stripEmoji(miss.title);
  const missKey = `${shortTitle}|${dMiss}`;
  if (ui.keys.miss !== missKey) {
    ui.keys.miss = missKey;
    ui.els.objectiveWhisper.innerHTML = [
      `<span class="compass-needle" style="transform:rotate(${relAngDeg}deg)">${svgCompassPointer(14)}</span>`,
      `<span class="objective-text">${esc(shortTitle)}</span>`,
      `<span class="objective-dist tnum">${dMiss}m</span>`
    ].join('');
  } else {
    const needle = ui.els.objectiveWhisper.querySelector('.compass-needle');
    if (needle) needle.style.transform = `rotate(${relAngDeg}deg)`;
  }
}

function syncTouchArc(ui, app, showPrompt, promptTxt) {
  const { P } = app;
  const capActive = Boolean(app.Capture?.isActive?.() || app.Capture?.activeHud);
  const fishActive = Boolean(
    app.Challenges?.activeHud &&
    (app.Challenges.activeHud.id === 'fishing' || String(app.Challenges.activeHud.name || '').toLowerCase().includes('fish'))
  );
  const isCatchMode = capActive || fishActive;
  const airborne = !P.grounded && !P.inWater && !P.inSpa;
  const hasSing = Boolean(app.hasSing?.());
  const inWater = Boolean(P.inWater || P.inSpa);
  const floatieOn = Boolean(P.floatieOn || P.floatie || P.hasFloatie || app.Cozy?.floatieOn);
  const actInfo = showPrompt ? classifyInteractPrompt(promptTxt) : null;

  const jKey = `${isCatchMode}`;
  if (ui.keys.tJump !== jKey && ui.els.touchJump) {
    ui.keys.tJump = jKey;
    ui.els.touchJump.classList.toggle('is-catch', isCatchMode);
    ui.els.touchJump.innerHTML = isCatchMode
      ? `${svgCatchGlyph(26)}<span class="touch-arc-lbl">Catch!</span>`
      : `${svgJumpGlyph(26)}<span class="touch-arc-lbl">Jump</span>`;
  }

  const dKey = `${airborne}`;
  if (ui.keys.tDash !== dKey && ui.els.touchDash) {
    ui.keys.tDash = dKey;
    ui.els.touchDash.innerHTML = airborne
      ? `${svgSlamGlyph(21)}<span class="touch-arc-lbl">Slam</span>`
      : `${svgDashGlyph(21)}<span class="touch-arc-lbl">Dash</span>`;
  }

  if (ui.els.touchSing) {
    ui.els.touchSing.classList.toggle('is-lit', hasSing);
    ui.els.touchSing.classList.toggle('is-locked', !hasSing);
  }

  if (ui.els.touchInteract) {
    ui.els.touchInteract.classList.toggle('is-hidden', !showPrompt);
    if (showPrompt && actInfo) {
      const iKey = `${actInfo.kind}|${actInfo.label}`;
      if (ui.keys.tInteract !== iKey) {
        ui.keys.tInteract = iKey;
        ui.els.touchInteract.innerHTML = `${svgInteractGlyph(actInfo.kind, 23)}<span class="touch-arc-lbl">${clean(actInfo.label)}</span>`;
      }
      ui.els.touchInteract.setAttribute('aria-label', stripEmoji(promptTxt) || actInfo.label);
    }
  }

  if (ui.els.touchFloatie) {
    ui.els.touchFloatie.classList.toggle('is-hidden', !inWater);
    ui.els.touchFloatie.classList.toggle('is-active', floatieOn);
  }
}

function syncHudControlsAndMg(ui, app) {
  const touch = isTouchHudActive(app);
  const modalOpen = Boolean(app.Dialog || app.Quests?.boardModal || app.Arcade?.overlay);
  const showTouch = touch && !modalOpen;
  const promptObj = app.InteractPrompt;
  const promptTxt = stripEmoji(promptObj?.text || promptObj?.label || '') || (!app.Dialog ? getFallbackInteractPrompt(app) : '');
  const showPrompt = Boolean(promptTxt && !modalOpen);

  // On touch/tablet mode, hide the bottom-center prompt pill since the right-thumb Interact arc button IS the prompt
  const showDesktopPrompt = showPrompt && !showTouch;
  ui.els.interact.classList.toggle('is-hidden', !showDesktopPrompt);
  if (showDesktopPrompt) {
    const pk = `${Input.usingGP}|${promptObj?.key || 'F'}|${promptTxt}`;
    if (ui.keys.interact !== pk) {
      ui.keys.interact = pk;
      ui.els.interact.innerHTML = `${formatInteractKeyHtml(promptObj)}<span>${clean(promptTxt)}</span>`;
    }
  }

  const capHud = app.Capture?.activeHud || null;
  const mg = !capHud ? app.Arcade?.minigameHud : null;
  const chHud = (!capHud && !mg) ? app.Challenges?.activeHud : null;
  const caveBanner = (!capHud && !mg && !chHud) ? app.Quests?.activeCaveHud : null;
  const hoopBanner = (!capHud && !mg && !chHud && !caveBanner && app.hoopTimer > 0 && !app.G.squishies[9])
    ? { id: 'hoop_gauntlet', name: 'Tidal Hoop Gauntlet', remTime: app.hoopTimer, checkpoints: app.World.hoops.filter(h => h.lit).length, total: 5, noQuit: true }
    : null;
  const bossBanner = (!capHud && !mg && !chHud && !caveBanner && !hoopBanner && !app.Boss.cured && dist2(app.P.x, app.P.z, WORLD_LAYOUT.BOSS.arenaX, WORLD_LAYOUT.BOSS.arenaZ) < 40)
    ? { id: 'king_wobble', name: `King Wobble · Phase ${app.Boss.phase || 1}`, sub: touch ? 'Jump Jelly Ripples & Sing at Yuzu Buds!' : 'Jump Jelly Ripples & Sing [E] at Yuzu Buds!', checkpoints: app.Boss.hits || 0, total: 3, noQuit: true }
    : null;
  const activeBanner = capHud || mg || chHud || caveBanner || hoopBanner || bossBanner;
  ui.els.mgHud.classList.toggle('is-hidden', !activeBanner);
  if (activeBanner) {
    const cd = Math.ceil(activeBanner.countdown || 0);
    const stars = Number(activeBanner.starsEarned) || 0;
    const hasTimer = activeBanner.remTime !== undefined || activeBanner.elapsed !== undefined;
    const tVal = activeBanner.remTime !== undefined ? activeBanner.remTime : (activeBanner.elapsed || 0);
    const tLbl = !hasTimer
      ? (activeBanner.sub || '')
      : (activeBanner.remTime !== undefined ? `${Math.max(0, tVal).toFixed(1)}s left` : `${tVal.toFixed(1)}s`);
    const cleanSub = touch ? String(tLbl).replace(/\s*\[[^\]]+\]/g, '') : tLbl;
    const subProg = `${cleanSub} · ${activeBanner.checkpoints || 0}/${activeBanner.total || 0}`;
    const mgKey = `${touch}|${activeBanner.id}|${activeBanner.name || ''}|${cleanSub}|${cd}|${hasTimer ? tVal.toFixed(1) : 'nt'}|${activeBanner.checkpoints}|${activeBanner.total}|${stars}`;
    if (ui.keys.mg !== mgKey) {
      ui.keys.mg = mgKey;
      const starHtml = stars > 0 ? `<span class="hud-counter is-gold tnum">${iconSvg('star', { size: 14 })}<span>${stars}/3</span></span>` : '';
      ui.els.mgHud.innerHTML = [
        cd > 0 ? `<span class="mg-countdown tnum">${cd}</span>` : iconSvg('trophy', { size: 19 }),
        `<div><div class="hud-mg-title">${clean(activeBanner.name || 'Skill Trial')}</div><div class="hud-mg-sub tnum">${clean(subProg)}</div></div>`,
        starHtml,
        activeBanner.noQuit ? '' : btn('mgQuit', 'Quit', 'sm glass pill')
      ].join('');
    }
  }

  ui.els.touch.classList.toggle('is-hidden', !showTouch);
  if (showTouch) syncTouchArc(ui, app, showPrompt, promptTxt);
}

function syncMilestonesAndToasts(ui, dt, app) {
  const { G } = app;
  if (Array.isArray(app.ToastQueue) && app.ToastQueue.length) {
    while (app.ToastQueue.length) pushToast(ui, app.ToastQueue.shift());
  }
  const snap = ui.snap;
  if (snap.init) {
    if ((G.level || 1) > snap.level) pushToast(ui, { title: `Level Up! Lv. ${G.level}`, sub: 'Speed, Sing & Hearts boosted!', icon: 'star', tone: 'gold' });
    if (G.goldenKey && !snap.goldenKey) pushToast(ui, { title: 'Golden Key Found!', sub: 'Unlock all 10 Golden Chests!', icon: 'key', tone: 'gold' });
    (G.waystones || []).forEach((v, i) => {
      if (v && !snap.waystones[i]) pushToast(ui, { title: 'Waystone Discovered!', sub: BIOME_LIST[i]?.name || 'Fast Travel Ready', icon: 'waystone', tone: 'mint' });
    });
    (G.cavesCleared || []).forEach((v, i) => {
      if (v && !snap.caves[i]) pushToast(ui, { title: 'Cave Cleared!', sub: CAVE_DEFS[i]?.name || 'Reward Chest Unlocked', icon: 'cave', tone: 'berry' });
    });
  }
  snap.init = true;
  snap.level = G.level || 1;
  snap.goldenKey = Boolean(G.goldenKey);
  snap.waystones = [...(G.waystones || [])];
  snap.caves = [...(G.cavesCleared || [])];

  for (let i = ui.toasts.length - 1; i >= 0; i--) {
    ui.toasts[i].ttl -= dt;
    if (ui.toasts[i].ttl <= 0) ui.toasts.splice(i, 1);
  }
  const touch = isTouchHudActive(app);
  const tKey = `${touch}|` + ui.toasts.map(t => `${t.id}:${t.title}`).join('|');
  if (ui.keys.toasts !== tKey) {
    ui.keys.toasts = tKey;
    ui.els.toastStack.innerHTML = ui.toasts.map(t => {
      const subTxt = touch ? String(t.sub || '').replace(/\s*·?\s*Press\s*\[[^\]]+\][^·]*/gi, '').replace(/\s*\[[^\]]+\]/g, '').trim() : t.sub;
      return `<div class="toast-card glass-surface tone-${esc(t.tone)}">${iconSvg(t.icon, { size: 16 })}<div><strong>${clean(t.title)}</strong>${subTxt ? `<span class="toast-sub">${clean(subTxt)}</span>` : ''}</div></div>`;
    }).join('');
  }
}

function formatPoiLabel(poi, app) {
  const { G } = app;
  const map = {
    waystone: () => ({ icon: 'waystone', text: poi.name, tag: G.waystones?.[poi.idx] ? 'Lit' : 'New' }),
    cave:     () => ({ icon: 'cave', text: poi.name, tag: G.cavesCleared?.[poi.idx] ? 'Cleared' : `Lv.${poi.recLevel}` }),
    board:    () => ({ icon: 'questBang', text: poi.name, tag: '!' }),
    chest:    () => ({ icon: G.goldenKey ? 'chest' : 'lock', text: poi.name, tag: G.goldenKey ? 'Open' : 'Key' }),
    gacha:    () => ({ icon: 'gacha', text: poi.name, tag: '' }),
    clam:     () => ({ icon: 'clam', text: poi.name, tag: '' }),
    wheel:    () => ({ icon: 'wheel', text: poi.name, tag: '' }),
    minigame: () => ({ icon: 'trophy', text: poi.name, tag: 'Race' }),
    choir:    () => ({ icon: 'sparkles', text: poi.name, tag: '' }),
    dew:      () => ({ icon: 'sparkles', text: poi.name, tag: '' }),
    toy:      () => ({ icon: 'toy', text: poi.name, tag: '' }),
    totem:    () => ({ icon: 'trophy', text: poi.name, tag: G.totemsCleared?.[poi.idx] ? 'Cleared' : 'Trial' }),
    squishy:  () => ({ icon: 'squishy', text: poi.name, tag: 'Rescue' })
  };
  return (map[poi.kind] ? map[poi.kind]() : { icon: 'sparkles', text: poi.name, tag: '' });
}

function syncWorldLabels(ui, app) {
  const pool = ui.els.labelPool;
  const hideAll = () => pool.forEach(el => el.classList.add('is-hidden'));
  if (app.state !== 'play' || !app.camera || !app.engine || app.Dialog || app.Quests?.boardModal || app.Arcade?.overlay) {
    hideAll();
    return;
  }
  const { P, G, World, camera } = app;
  const { W, H } = app.engine.getSize();
  const cands = [];
  const MAX_DIST = 32;
  for (const poi of getStaticPois()) {
    if (poi.kind === 'chest' && G.goldenChests?.[poi.idx]) continue;
    if (poi.kind === 'squishy' && G.squishies?.[poi.idx]) continue;
    const d = dist2(P.x, P.z, poi.x, poi.z);
    if (d <= MAX_DIST) cands.push({ poi, d });
  }
  for (const npc of (World.npcs || [])) {
    const d = dist2(P.x, P.z, npc.x, npc.z);
    if (d <= MAX_DIST) cands.push({ poi: { kind: 'npc', x: npc.x, z: npc.z, name: npc.name, yOff: 2.8 }, d });
  }
  cands.sort((a, b) => a.d - b.d);

  let used = 0;
  const placed = [];
  const MAX_TAGS = Math.min(pool.length, 5);
  const overlapsPlaced = (cx, by, hw, h) => placed.some(p =>
    Math.abs(cx - p.cx) < (hw + p.hw + 8) && !(by <= p.by - p.h - 6 || (by - h) >= p.by + 6)
  );
  for (let i = 0; i < cands.length && used < MAX_TAGS; i++) {
    const { poi, d } = cands[i];
    _proj.set(poi.x, app.surfaceY(poi.x, poi.z) + poi.yOff, poi.z).project(camera);
    if (_proj.z < -1 || _proj.z > 1 || _proj.x < -0.98 || _proj.x > 0.98 || _proj.y < -0.98 || _proj.y > 0.98) continue;
    const sx = (_proj.x * 0.5 + 0.5) * W;
    let sy = (-_proj.y * 0.5 + 0.5) * H;
    const info = formatPoiLabel(poi, app);
    const estHw = clamp(22 + info.text.length * 3.8 + (info.tag ? info.tag.length * 3.6 + 16 : 0), 48, 136);
    const estH = 26;
    let fits = !overlapsPlaced(sx, sy, estHw, estH);
    if (!fits) {
      for (const step of [30, 60]) {
        if (sy - step > 74 && !overlapsPlaced(sx, sy - step, estHw, estH)) {
          sy -= step;
          fits = true;
          break;
        }
      }
    }
    if (!fits) continue;
    placed.push({ cx: sx, by: sy, hw: estHw, h: estH });

    const el = pool[used++];
    const lKey = `${info.icon}|${info.text}|${info.tag}`;
    if (el._lKey !== lKey) {
      el._lKey = lKey;
      el.innerHTML = `${iconSvg(info.icon, { size: 13 })}<span>${clean(info.text)}</span>${info.tag ? `<span class="wl-tag">${clean(info.tag)}</span>` : ''}`;
    }
    el.classList.remove('is-hidden');
    el.style.opacity = clamp(1 - Math.max(0, d - 22) / 10, 0.2, 0.95).toFixed(2);
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
  for (let i = used; i < pool.length; i++) pool[i].classList.add('is-hidden');
}

/* ================= MAKEOVER CLOSET ================= */
function guessIconByKeyword(id = '', name = '', fallback = 'sparkles') {
  const s = `${id} ${name}`.toLowerCase();
  if (s.includes('crown') || s.includes('tiara')) return 'trophy';
  if (s.includes('frog')) return 'frog';
  if (s.includes('cat') || s.includes('kitty') || s.includes('headphone')) return 'cat';
  if (s.includes('yuzu') || s.includes('bento') || s.includes('berry') || s.includes('cherry')) return 'yuzu';
  if (s.includes('pearl') || s.includes('boba') || s.includes('bubble')) return 'pearl';
  if (s.includes('heart') || s.includes('rose') || s.includes('love')) return 'heart';
  if (s.includes('star') || s.includes('celest') || s.includes('halo') || s.includes('moon')) return 'star';
  if (s.includes('galaxy') || s.includes('cosmic') || s.includes('fairy') || s.includes('dust')) return 'dust';
  if (s.includes('duck')) return 'duck';
  if (s.includes('unicorn')) return 'unicorn';
  if (s.includes('sakura') || s.includes('blossom') || s.includes('petal') || s.includes('butterfly')) return 'sparkles';
  return fallback;
}

function buildCosmeticSwatch(cat, it) {
  if (!it || it.id === 'none') {
    return `<div class="swatch-preview" style="background:rgba(235,222,203,0.45)">${svgNoneGlyph(24)}</div>`;
  }
  if (cat === 'fur') {
    const belly = it.belly || it.light || '#FFF3E4';
    const main = it.main || it.color || '#D49B6A';
    const dark = it.dark || it.accent || main;
    let bg = `radial-gradient(circle at 35% 35%, ${belly}, ${main} 60%, ${dark})`;
    if (it.rainbow) bg = 'linear-gradient(135deg,#ff9ebb,#ffd166,#9bf6ff,#c8a8f9)';
    else if (it.pattern === 'cow') bg = 'radial-gradient(circle at 30% 35%,#ff6b9d 26%,transparent 28%),radial-gradient(circle at 72% 68%,#ff6b9d 22%,#fff5f8 24%)';
    else if (it.pattern === 'tiger') bg = 'repeating-linear-gradient(125deg,#ff922b 0 7px,#220d06 7px 11px)';
    else if (it.pattern === 'tuxedo') bg = 'linear-gradient(90deg,#1f1b24 34%,#ffffff 34% 66%,#1f1b24 66%)';
    else if (it.pattern === 'confetti') bg = 'radial-gradient(circle at 28% 32%,#ff4d88 14%,transparent 16%),radial-gradient(circle at 68% 36%,#00bbf9 14%,transparent 16%),radial-gradient(circle at 48% 72%,#fee440 15%,#fff8f0 17%)';
    else if (it.pattern === 'magma') bg = 'linear-gradient(135deg,#2b090c,#ff5400 55%,#ffd166)';
    else if (it.pattern === 'aurora') bg = 'linear-gradient(135deg,#1b1f4a,#00f5d4 50%,#c77dff)';
    else if (it.pattern === 'gold') bg = 'linear-gradient(135deg,#fff6cc,#ffd700 52%,#b8860b)';
    else if (it.pattern === 'calico' || it.pattern === 'koi') bg = `radial-gradient(circle at 28% 30%,${it.spot1 || '#FF7A45'} 26%,transparent 28%),radial-gradient(circle at 72% 66%,${it.spot2 || '#2D222B'} 22%,${main} 24%)`;
    else if (it.pattern === 'swirl' || it.pattern === 'cotton') bg = `linear-gradient(135deg,${it.belly || '#FFB3D9'} 0%,${main} 50%,${it.accent || '#9BF6FF'} 100%)`;
    else if (it.pattern === 'starry' || it.pattern === 'midnight') bg = `radial-gradient(circle at 30% 30%,#FFE599 7%,transparent 9%),radial-gradient(circle at 70% 42%,#FFFDF8 6%,transparent 8%),linear-gradient(135deg,${main},${dark})`;
    else if (it.pattern === 'boba') bg = `radial-gradient(circle at 34% 72%,#3D261C 13%,transparent 15%),radial-gradient(circle at 64% 68%,#3D261C 13%,transparent 15%),linear-gradient(180deg,${belly},${main})`;
    return `<div class="swatch-preview" style="background:${bg}"><span style="width:100%;height:100%;display:block;background:radial-gradient(circle at 28% 22%,rgba(255,255,255,0.45),transparent 55%)"></span></div>`;
  }
  if (cat === 'makeup') {
    const isRainbow = it.shadow === 'rainbow' || it.rainbow;
    const col = isRainbow ? '#ff7eb9' : (it.shadow || it.color || it.accent || it.liner || '#e8a5be');
    const bg = isRainbow
      ? 'linear-gradient(135deg,rgba(255,158,187,0.34),rgba(255,209,102,0.3),rgba(155,246,255,0.34),rgba(200,168,249,0.34))'
      : `radial-gradient(circle at 50% 45%, ${col}44, ${col}14 75%)`;
    const ic = (it.special === 'starshades' || it.special === 'shoujo')
      ? 'star'
      : (it.special === 'heartglasses' ? 'heart' : guessIconByKeyword(it.id, it.name, 'makeup'));
    return `<div class="swatch-preview" style="background:${bg}">${iconSvg(ic, { size: 28, color: col })}</div>`;
  }
  if (cat === 'blush') {
    const col = it.color || it.accent || it.main || '#FF8FAB';
    const ic = (it.sticker === 'heart' || it.sticker === 'kiss')
      ? 'heart'
      : ((it.sticker === 'stars' || it.sticker === 'lightning')
        ? 'star'
        : (it.sticker === 'pearls'
          ? 'pearl'
          : ((it.sticker === 'berry' || it.sticker === 'cherries') ? 'yuzu' : guessIconByKeyword(it.id, it.name, 'blush'))));
    return `<div class="swatch-preview" style="background:radial-gradient(circle,${col}45 0%,${col}15 74%)">${iconSvg(ic, { size: 26, color: col })}</div>`;
  }
  if (cat === 'hat') {
    const col = it.color || it.main || it.accent || '';
    const bg = col ? `${col}26` : '#FFF4E6';
    const ic = HAT_ICONS[it.id] || guessIconByKeyword(it.id, it.name, 'hat');
    return `<div class="swatch-preview" style="background:${bg}">${iconSvg(ic, { size: 28, color: col || undefined })}</div>`;
  }
  const tCol = it.color || it.main || it.accent || '';
  const tBg = tCol ? `${tCol}24` : '#ECF8FF';
  const tIc = TRAIL_ICONS[it.id] || guessIconByKeyword(it.id, it.name, 'trail');
  return `<div class="swatch-preview" style="background:${tBg}">${iconSvg(tIc, { size: 26, color: tCol || undefined })}</div>`;
}

function buildStarPips(count) {
  let out = '';
  for (let i = 0; i < Math.min(5, Math.max(1, count)); i++) out += iconSvg('star', { size: 11 });
  return `<span class="swatch-stars">${out}</span>`;
}

function getGlamCategoryCounts(app, cat) {
  const { G } = app;
  if (cat === 'friends') {
    return { owned: app.sqCount() + 1, total: CHAR_IDS.length };
  }
  const list = (COSMETICS[cat] || []).filter(it => it.id !== 'none');
  let owned = 0;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (Boolean(G.owned[cat]?.includes(it.id)) || (Number(it.cost) || 0) <= 0) owned++;
  }
  return { owned, total: list.length };
}

function buildEquippedLookChips(app) {
  const { P } = app;
  const slots = [
    { key: 'hat', label: 'Hat' },
    { key: 'makeup', label: 'Makeup' },
    { key: 'blush', label: 'Blush' },
    { key: 'trail', label: 'Trail' }
  ];
  const chips = [];
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const eqId = P.eq?.[s.key];
    if (!eqId || eqId === 'none') continue;
    const item = COSMETICS[s.key]?.find(x => x.id === eqId);
    if (!item) continue;
    chips.push(
      `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamUnequipSlot" data-slot="${s.key}" class="glam-look-chip" title="Tap to remove ${clean(item.name)}">` +
      `${iconSvg(GLAM_TAB_META[s.key].icon, { size: 12 })}<span>${clean(item.name)}</span><span class="glam-chip-x" aria-hidden="true">&times;</span></button>`
    );
  }
  return chips.join('');
}

function buildGlamGridHtml(ui, app, curCat) {
  const { G, P } = app;
  if (curCat === 'friends') {
    const selSpec = CHAR_SPECS[CHAR_IDS[ui.glamIdx]] || CHAR_SPECS[G.activeChar] || CHAR_SPECS.capy;
    const banner = `<div class="glam-perk-banner"><span><strong>${clean(selSpec.name)}</strong> &middot; ${clean(selSpec.perkName)}: ${clean(selSpec.perkDesc)}</span><span class="ui-badge mint">${app.sqCount() + 1}/${CHAR_IDS.length}</span></div>`;
    const cards = CHAR_IDS.map((id, i) => {
      const sp = CHAR_SPECS[id];
      const unlocked = id === 'capy' || Boolean(G.squishies[sp.sqIndex]);
      const eq = G.activeChar === id;
      const st = eq ? 'Playing' : (unlocked ? 'Select' : 'Rescue');
      return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamPick" data-idx="${i}" class="swatch-card ${eq ? 'is-equipped' : ''} ${unlocked ? '' : 'is-locked'} ${ui.glamIdx === i ? 'is-focused' : ''}">` +
        `<div class="swatch-preview" style="background:radial-gradient(circle at 35% 30%, #fffdf8, ${esc(sp.accent || '#FFAFCC')}44)">${iconSvg(unlocked ? speciesIconName(sp.species) : 'lock', { size: 30 })}</div>` +
        `<span class="swatch-name">${clean(sp.name)}</span>` +
        `<span class="swatch-status">${eq ? iconSvg('check', { size: 11 }) : ''}<span>${st}</span></span></button>`;
    }).join('');
    return { banner, cards };
  }
  const list = COSMETICS[curCat] || [];
  const canUnequip = UNEQUIPPABLE_CATS.has(curCat);
  const filter = ui.glamFilter || 'all';
  let ownedCount = 0;
  let shopCount = 0;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.id === 'none') continue;
    const isOwned = Boolean(G.owned[curCat]?.includes(it.id)) || (Number(it.cost) || 0) <= 0;
    if (isOwned) ownedCount++; else shopCount++;
  }
  const hasAnyAccessory = ['hat', 'makeup', 'blush', 'trail'].some(k => P.eq?.[k] && P.eq[k] !== 'none');
  const fBtn = (id, label) => `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamFilter" data-filter="${id}" class="glam-filter-pill${filter === id ? ' is-active' : ''}">${label}</button>`;
  const banner = [
    '<div class="glam-toolbar">',
    '  <div class="glam-filter-pills">',
    `    ${fBtn('all', `All <span class="tnum">${ownedCount + shopCount}</span>`)}`,
    `    ${fBtn('owned', `Wardrobe <span class="tnum">${ownedCount}</span>`)}`,
    `    ${fBtn('shop', `Shop <span class="tnum">${shopCount}</span>`)}`,
    '  </div>',
    hasAnyAccessory
      ? '<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamResetLook" class="glam-clear-btn">Clear Look</button>'
      : `<span class="glam-hint-mini">${canUnequip ? 'Tap equipped to remove' : 'Hover to preview'}</span>`,
    '</div>'
  ].join('');

  const cardsArr = [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const isNone = it.id === 'none';
    const owned = isNone || Boolean(G.owned[curCat]?.includes(it.id)) || (Number(it.cost) || 0) <= 0;
    if (filter === 'owned' && !owned) continue;
    if (filter === 'shop' && (owned || isNone)) continue;
    const eq = isNone ? (!P.eq[curCat] || P.eq[curCat] === 'none') : (P.eq[curCat] === it.id);
    const stars = (G.itemStars && G.itemStars[`${curCat}:${it.id}`]) || 1;
    const cost = Number(it.cost) || 0;
    const canAfford = (G.pearls || 0) >= cost;
    const status = isNone
      ? (eq ? `${iconSvg('check', { size: 11 })}<span>Bare</span>` : '<span>None</span>')
      : (eq
        ? `${iconSvg('check', { size: 11 })}<span>Wearing</span>`
        : (owned
          ? '<span>Wear</span>'
          : `${iconSvg('pearl', { size: 13 })}<span>${cost}</span>`));
    const tip = (eq && canUnequip && !isNone) ? ' title="Click again to remove"' : '';
    const priceCls = (!owned && !isNone) ? (canAfford ? ' is-shop is-affordable' : ' is-shop is-pricier') : '';
    cardsArr.push(
      `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamPick" data-idx="${i}"${tip} class="swatch-card ${eq ? 'is-equipped' : ''} ${owned ? '' : 'is-locked'}${priceCls} ${ui.glamIdx === i ? 'is-focused' : ''}">` +
      buildCosmeticSwatch(curCat, it) + `<span class="swatch-name">${clean(it.name)}</span>` + (isNone ? '' : buildStarPips(stars)) +
      `<span class="swatch-status${priceCls}">${status}</span></button>`
    );
  }
  const cards = cardsArr.length
    ? cardsArr.join('')
    : `<div class="glam-empty-card">${iconSvg('sparkles', { size: 24 })}<span>${filter === 'shop' ? `You own every ${GLAM_TAB_META[curCat].label.toLowerCase()} style!` : 'No styles match this filter yet.'}</span></div>`;
  return { banner, cards };
}

function syncGlam(ui, app) {
  const { G, P } = app;
  const cat = GLAM_TABS[ui.glamTab];
  const itemCount = cat === 'friends' ? CHAR_IDS.length : (COSMETICS[cat]?.length || 0);

  if (Input.LB()) setGlamTab(ui, app, ui.glamTab - 1);
  if (Input.RB()) setGlamTab(ui, app, ui.glamTab + 1);
  if (Input.RT()) { app.cam.faceZoom = !app.cam.faceZoom; SFX.ui(false); }
  if (Input.mdx) { ui.glamIdx = (ui.glamIdx + itemCount + Input.mdx) % itemCount; previewGlamSelection(ui, app); SFX.ui(false); }
  if (Input.mdy) { ui.glamIdx = (ui.glamIdx + itemCount + Input.mdy * 3) % itemCount; previewGlamSelection(ui, app); SFX.ui(false); }
  if (Input.B() || Input.Y() || Input.Start()) { closeGlam(ui, app); return; }
  if (Input.MapKey()) { revertGlamPreview(ui, app); app.cam.faceZoom = false; ui.pauseTab = 0; SFX.ui(true); app.saveGame(); app.state = 'pause'; return; }
  if (Input.A()) { applyGlamItem(ui, app, ui.glamTab, ui.glamIdx); }

  const curCat = GLAM_TABS[ui.glamTab];
  app.glamTab = curCat;
  app.UI.glamTab = curCat;
  const sqMask = G.squishies.map(v => (v ? 1 : 0)).join('');
  const touch = isTouchHudActive(app);
  const key = `${touch}|${ui.glamTab}|${ui.glamIdx}|${ui.glamFilter}|${G.pearls}|${G.tokens}|${G.activeChar}|${G.name}|${JSON.stringify(P.eq)}|${JSON.stringify(G.owned)}|${JSON.stringify(G.itemStars)}|${sqMask}|${Boolean(app.cam.faceZoom)}`;
  if (ui.keys.glam === key) return;
  ui.keys.glam = key;

  const tabsHtml = GLAM_TABS.map((tId, i) => {
    const cnt = getGlamCategoryCounts(app, tId);
    const active = i === ui.glamTab;
    return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamTab" data-tab="${i}" class="vanity-tab${active ? ' is-active' : ''}">` +
      `${iconSvg(GLAM_TAB_META[tId].icon, { size: 17 })}` +
      `<span class="vanity-tab-lbl">${GLAM_TAB_META[tId].label}</span>` +
      `<span class="vanity-tab-cnt tnum">${cnt.owned}/${cnt.total}</span></button>`;
  }).join('');
  const { banner, cards } = buildGlamGridHtml(ui, app, curCat);
  const activeSpec = CHAR_SPECS[G.activeChar] || CHAR_SPECS.capy;
  const heroName = G.activeChar === 'capy' ? (G.name || 'Mochi') : activeSpec.name;
  const heroRole = G.activeChar === 'capy' ? 'Cozy Capybara' : (activeSpec.perkName || 'Squishy Friend');
  const lookChips = buildEquippedLookChips(app);

  ui.els.glam.innerHTML = [
    '<div class="glam-mirror-frame" aria-hidden="true"><span class="glam-corner tl"></span><span class="glam-corner tr"></span><span class="glam-corner bl"></span><span class="glam-corner br"></span></div>',
    '<div class="glam-mirror-top">',
    '  <div class="glam-hero-badge glass-surface">',
    `    <span class="glam-hero-ico">${iconSvg(speciesIconName(activeSpec.species), { size: 20 })}</span>`,
    `    <span class="glam-hero-meta"><strong>${clean(heroName)}</strong><em>${clean(heroRole)}</em></span>`,
    '  </div>',
    lookChips ? `  <div class="glam-look-chips">${lookChips}</div>` : '',
    '</div>',
    '<div class="glam-stage-bar" data-ui-interactive="1">',
    `  <span class="glam-stage-pill glam-gem-purse tnum">${iconSvg('pearl', { size: 17 })}<span>${G.pearls}</span><small>Gems</small></span>`,
    (G.tokens || 0) > 0 ? `  <span class="glam-stage-pill glass-surface tnum">${iconSvg('token', { size: 15 })}<span>${G.tokens}</span></span>` : '',
    `  ${btn('glamZoom', `${iconSvg('zoom', { size: 15 })}<span>${app.cam.faceZoom ? 'Full View' : 'Face Zoom'}</span>`, `glass pill sm${app.cam.faceZoom ? ' is-active' : ''}`)}`,
    `  ${btn('glamTwirl', `${iconSvg('twirl', { size: 15 })}<span>Twirl</span>`, 'glass pill sm')}`,
    `  ${btn('glamRandom', `${iconSvg('wand', { size: 15 })}<span>Surprise Me!</span>`, 'primary pill sm glam-surprise-btn')}`,
    '</div>',
    '<div class="vellum-panel glam-drawer vanity-boutique" data-ui-interactive="1">',
    '  <div class="vanity-crest-wrap" aria-hidden="true"><img class="vanity-crest-img" src="./assets/capy/textures/vanity_crest.png" alt="" draggable="false"></div>',
    '  <div class="vanity-header">',
    `    <div class="vanity-title-group"><span class="vanity-title">${iconSvg('closet', { size: 20 })}<span>Mimi's Pocket Mirror</span></span><span class="vanity-subtitle">Royal Rose Boutique &middot; Drag mirror to spin</span></div>`,
    `    ${btn('glamClose', `${iconSvg('close', { size: 13 })}<span>${touch ? 'Done' : 'Done [Esc]'}</span>`, 'ghost sm pill vanity-done-btn')}`,
    '  </div>',
    `  <div class="glam-tabs">${tabsHtml}</div>`,
    `  ${banner}`,
    `  <div class="glam-grid">${cards}</div>`,
    '</div>'
  ].join('');
}

/* ================= 2400x2200 STORYBOOK WORLD MAP ================= */
const MAP_SHORT_NAMES = {
  hub: 'Spa Town',
  meadow: 'Bubblegum Meadow',
  lagoon: 'Sunset Lagoon',
  marsh: 'Neon Marsh',
  cavern: 'Crystal Cavern',
  forest: 'Whispering Forest',
  hills: 'Windmill Hills',
  grotto: 'Starlight Grotto',
  peaks: 'Alpine Peaks',
  boardwalk: 'Carnival Pier',
  canyon: 'Mushroom Canyon'
};
const MAP_BANNERS = Object.fromEntries(
  BIOME_LIST.map(b => [
    b.id,
    {
      x: b.banner?.[0] ?? b.center[0],
      y: b.id === 'canyon' ? 905 : (b.banner?.[1] ?? b.center[1]),
      label: MAP_SHORT_NAMES[b.id] || b.name
    }
  ])
);

let _terrainMapUrl = null;
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function getTerrainMapUrl(app) {
  if (_terrainMapUrl) return _terrainMapUrl;
  if (typeof app.terrainY !== 'function' || typeof app.biomeAt !== 'function') return '';
  const W = 600, H = 550;
  const hw = WORLD_W * 0.5, hd = WORLD_D * 0.5;
  const stepX = WORLD_W / W, stepZ = WORLD_D / H;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  const img = cx.createImageData(W, H);
  const d = img.data;
  const heights = new Float32Array(W * H);
  for (let py = 0; py < H; py++) {
    const z = -hd + (py + 0.5) * stepZ;
    for (let px = 0; px < W; px++) {
      const x = -hw + (px + 0.5) * stepX;
      heights[py * W + px] = app.terrainY(x, z);
    }
  }
  const biomeRgb = new Map();
  for (const b of BIOME_LIST) biomeRgb.set(b.id, hexToRgb(b.color));
  const cDeep = [42, 138, 198], cMidSea = [74, 178, 224], cShallow = [138, 230, 244], cFoam = [246, 253, 255], cSand = [248, 224, 172], cPath = [246, 232, 202];
  const sampleBiomeColor = (wx, wz) => {
    const b = app.biomeAt(wx, wz);
    const bId = typeof b === 'string' ? b : b?.id;
    return biomeRgb.get(bId) || [185, 232, 175];
  };
  for (let py = 0; py < H; py++) {
    const z = -hd + (py + 0.5) * stepZ;
    for (let px = 0; px < W; px++) {
      const x = -hw + (px + 0.5) * stepX;
      const i = py * W + px, p = i * 4;
      const h = heights[i];
      if (h < WATER_Y) {
        const depth = clamp((WATER_Y - h) / 6.5, 0, 1);
        const wv = Math.sin(px * 0.12 + py * 0.09) * 3.5;
        const band = depth < 0.35 ? depth / 0.35 : (depth - 0.35) / 0.65;
        const cA = depth < 0.35 ? cShallow : cMidSea;
        const cB = depth < 0.35 ? cMidSea : cDeep;
        const ripple = Math.sin(depth * 22.0 + Math.sin(px * 0.05) * 1.5) > 0.88 ? 10 : 0;
        d[p]     = clamp(cA[0] + (cB[0] - cA[0]) * band + wv + ripple, 0, 255);
        d[p + 1] = clamp(cA[1] + (cB[1] - cA[1]) * band + wv + ripple, 0, 255);
        d[p + 2] = clamp(cA[2] + (cB[2] - cA[2]) * band + wv + ripple, 0, 255);
        d[p + 3] = 255;
        continue;
      }
      if (h < WATER_Y + 0.55) {
        d[p] = cFoam[0]; d[p + 1] = cFoam[1]; d[p + 2] = cFoam[2]; d[p + 3] = 255;
        continue;
      }
      // Organic domain-warped 5-tap watercolor biome blend across 2400x2200 continent
      const wx = x + Math.sin(z * 0.009) * 48 + Math.cos(z * 0.021 + x * 0.007) * 22;
      const wz = z + Math.cos(x * 0.009) * 48 + Math.sin(x * 0.021 - z * 0.007) * 22;
      const c0 = sampleBiomeColor(wx, wz);
      const c1 = sampleBiomeColor(wx + 38, wz);
      const c2 = sampleBiomeColor(wx - 38, wz);
      const c3 = sampleBiomeColor(wx, wz + 38);
      const c4 = sampleBiomeColor(wx, wz - 38);
      const blended = [
        c0[0] * 0.36 + (c1[0] + c2[0] + c3[0] + c4[0]) * 0.16,
        c0[1] * 0.36 + (c1[1] + c2[1] + c3[1] + c4[1]) * 0.16,
        c0[2] * 0.36 + (c1[2] + c2[2] + c3[2] + c4[2]) * 0.16
      ];
      const beachMix = clamp((h - (WATER_Y + 0.55)) / 1.6, 0, 1);
      const pm = clamp(samplePathMask(x, z), 0, 1);
      let rC = cSand[0] + (blended[0] * 0.88 + 252 * 0.12 - cSand[0]) * beachMix;
      let gC = cSand[1] + (blended[1] * 0.88 + 244 * 0.12 - cSand[1]) * beachMix;
      let bC = cSand[2] + (blended[2] * 0.88 + 226 * 0.12 - cSand[2]) * beachMix;
      if (pm > 0.25) {
        const k = (pm - 0.25) * 0.72;
        rC += (cPath[0] - rC) * k;
        gC += (cPath[1] - gC) * k;
        bC += (cPath[2] - bC) * k;
      }
      const hx = heights[py * W + Math.min(W - 1, px + 1)] - heights[py * W + Math.max(0, px - 1)];
      const hz = heights[Math.min(H - 1, py + 1) * W + px] - heights[Math.max(0, py - 1) * W + px];
      const shade = clamp(1.0 + (-hx * 0.065 - hz * 0.065), 0.72, 1.18);
      const hR = heights[py * W + Math.min(W - 1, px + 1)];
      const hD = heights[Math.min(H - 1, py + 1) * W + px];
      const isShoreEdge = (hR < WATER_Y + 0.55 || hD < WATER_Y + 0.55);
      const contour = isShoreEdge ? 0.68 : ((Math.floor(h / 4.5) !== Math.floor(hR / 4.5) || Math.floor(h / 4.5) !== Math.floor(hD / 4.5)) ? 0.88 : 1.0);
      const grain = 1.0 + (((px * 73 + py * 139) % 17) - 8) * 0.0025;
      const mul = shade * contour * grain;
      d[p]     = clamp(rC * mul, 0, 255);
      d[p + 1] = clamp(gC * mul, 0, 255);
      d[p + 2] = clamp(bC * mul, 0, 255);
      d[p + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  _terrainMapUrl = cv.toDataURL('image/png');
  return _terrainMapUrl;
}

function buildMapLandmarksSvg() {
  const stamp = (file, x, y, sz = 118) => {
    const h = sz * 0.5;
    return `<image href="./assets/capy/ui/map/${file}.png" x="${(x - h).toFixed(1)}" y="${(y - h).toFixed(1)}" width="${sz}" height="${sz}" filter="url(#mapIconShadow)"/>`;
  };
  const wm = WORLD_LAYOUT.WINDMILLS[0];
  const lh = WORLD_LAYOUT.LIGHTHOUSE;
  return [
    // Whispering Emerald Forest pine clusters
    stamp('pine', -710, -320, 120), stamp('pine', -865, -245, 130), stamp('pine', -925, -375, 114),
    stamp('pine', -685, -108, 116), stamp('pine', -895, -78, 122), stamp('pine', -790, -405, 118),
    // Bubblegum Meadow blooming sakura trees
    stamp('sakura', -265, -95, 126), stamp('sakura', -432, 12, 132), stamp('sakura', -310, 96, 122),
    // Sunset Sparkle Lagoon coconut palms
    stamp('palm', 364, -88, 124), stamp('palm', 298, 122, 116),
    // Crystal Cavern & Starlight Grotto amethyst spires
    stamp('crystal', -118, -312, 122), stamp('crystal', 118, -320, 122),
    stamp('crystal', -188, -782, 132), stamp('crystal', 166, -756, 128),
    // Cloudberry Alpine Peaks snowcaps
    stamp('peak', 686, -660, 152), stamp('peak', 824, -768, 182),
    stamp('peak', 932, -612, 148), stamp('peak', 616, -808, 138),
    // Cotton-Candy Windmill Hills
    stamp('windmill', wm.x, wm.z, 142), stamp('windmill', -842, 592, 118),
    // Misty Mushroom Canyon fairy cottages
    stamp('mushroom', -138, 742, 116), stamp('mushroom', 142, 774, 116), stamp('mushroom', 8, 848, 124),
    // Starlight Carnival Pier & Coastal Lighthouse
    stamp('ferris', 778, 372, 168),
    stamp('lighthouse', lh.x, lh.z, 134),
    // Sparkle Springs Spa Town central hot spring & Grand Ryokan Bathhouse
    stamp('onsen', 0, 10, 118),
    stamp('ryokan', 0, -68, 138),
    // Storybook cartography ocean & border ornaments (sailboat, curling waves, drifting clouds)
    stamp('sailboat', 985, 168, 165),
    stamp('waves', 592, 650, 155),
    stamp('waves', 960, 720, 132),
    stamp('cloud', -990, -920, 195),
    stamp('cloud', 975, -955, 185),
    stamp('cloud', -985, 840, 175)
  ].join('');
}

function buildWorldSvg(ui, app) {
  const { G, P } = app;
  const terrainUrl = getTerrainMapUrl(app);
  const selBiome = ui.selectedBiome ?? 0;

  const roads = WORLD_LAYOUT.ROADS.map((rd, idx) => {
    const pts = rd.pts.map(([x, z]) => `${x},${z}`).join(' ');
    const isInner = idx < 6;
    return `<polyline points="${pts}" fill="none" stroke="${isInner ? '#FFF4DC' : '#F8E7C8'}" stroke-width="${isInner ? 11 : 8}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${isInner ? 'none' : '16 14'}" opacity="0.72"/>`;
  }).join('');

  const landmarks = buildMapLandmarksSvg();

  const caves = CAVE_DEFS.map((c, i) =>
    `<g><rect x="${c.x - 24}" y="${c.z - 24}" width="48" height="48" rx="13" fill="${G.cavesCleared?.[i] ? '#3CA670' : '#7B2CBF'}" stroke="#FFFDF8" stroke-width="4.5"/>` +
    `<text x="${c.x}" y="${c.z + 9}" text-anchor="middle" font-size="25" font-weight="800" fill="#FFF">${G.cavesCleared?.[i] ? '✓' : c.recLevel}</text></g>`
  ).join('');
  const chests = GOLDEN_CHEST_SPOTS.map((c, i) =>
    `<g opacity="${G.goldenChests?.[i] ? 0.42 : 1}"><rect x="${c.x - 15}" y="${c.z - 12.5}" width="30" height="25" rx="6" fill="${G.goldenChests?.[i] ? '#C4B39B' : '#F6C867'}" stroke="#2D222B" stroke-width="3.5"/><line x1="${c.x - 15}" y1="${c.z - 2}" x2="${c.x + 15}" y2="${c.z - 2}" stroke="#2D222B" stroke-width="2.8"/></g>`
  ).join('');
  const sqPins = SQUISHIES.map((sq, i) =>
    `<g><circle cx="${sq.x}" cy="${sq.z}" r="17" fill="${G.squishies[i] ? '#55C48B' : '#FF5D8F'}" stroke="#FFFDF8" stroke-width="4.2"/>` +
    `<circle cx="${sq.x}" cy="${sq.z}" r="6" fill="#FFFDF8"/></g>`
  ).join('');

  const ways = BIOME_LIST.map((b, i) => {
    const lit = Boolean(G.waystones?.[i]);
    const [wx, wz] = b.waystone;
    return `<g class="waystone-pin" data-ui-interactive="1" data-act="${lit ? 'waystone' : 'selectBiome'}" data-idx="${i}">` +
      `<polygon points="${wx},${wz - 32} ${wx + 23},${wz} ${wx},${wz + 28} ${wx - 23},${wz}" fill="${lit ? '#5CEAD6' : '#B8A8B2'}" stroke="#2D222B" stroke-width="4"/>` +
      `<circle cx="${wx}" cy="${wz - 4}" r="7" fill="#FFFDF8"/></g>`;
  }).join('');

  const zoneLabels = BIOME_LIST.map((b, i) => {
    const info = MAP_BANNERS[b.id] || { x: b.center[0], y: b.center[1], label: b.name };
    const isSel = i === selBiome;
    const text = `${clean(info.label)} · Lv.${b.recLevel}`;
    const w = Math.max(220, text.length * 15.5 + 54);
    return `<g class="waystone-pin" data-ui-interactive="1" data-act="selectBiome" data-idx="${i}" transform="translate(${info.x},${info.y})">` +
      `<rect x="${(-w / 2).toFixed(1)}" y="-25" width="${w.toFixed(1)}" height="50" rx="25" fill="${isSel ? '#2D222B' : '#FFFDF8'}" fill-opacity="0.95" stroke="${esc(b.accent)}" stroke-width="${isSel ? 6 : 3.8}"/>` +
      `<circle cx="${(-w / 2 + 24).toFixed(1)}" cy="0" r="8.5" fill="${esc(b.accent)}"/>` +
      `<text x="12" y="8.5" text-anchor="middle" font-size="25" font-weight="700" fill="${isSel ? '#FFFDF8' : '#2D222B'}">${text}</text></g>`;
  }).join('');

  const pin = G.mapPin;
  const customPinHtml = pin
    ? `<line x1="${P.x.toFixed(1)}" y1="${P.z.toFixed(1)}" x2="${pin.x.toFixed(1)}" y2="${pin.z.toFixed(1)}" stroke="#FF4D88" stroke-width="6" stroke-dasharray="14 12" opacity="0.88"/>` +
      `<g transform="translate(${pin.x.toFixed(1)},${pin.z.toFixed(1)})" pointer-events="none"><circle r="30" fill="#FF4D88" fill-opacity="0.22"/><path d="M 0 -38 C 16 -38 26 -24 26 -12 C 26 7 0 30 0 30 C 0 30 -26 7 -26 -12 C -26 -24 -16 -38 0 -38 Z" fill="#FF4D88" stroke="#FFFDF8" stroke-width="5"/><circle cy="-14" r="8" fill="#FFFDF8"/></g>`
    : '';

  const miss = app.getCurrentMission?.();
  const mTarget = miss?.target || (miss?.x != null ? miss : null);
  const missionPinHtml = mTarget && Number.isFinite(mTarget.x) && Number.isFinite(mTarget.z)
    ? `<g transform="translate(${mTarget.x.toFixed(1)},${mTarget.z.toFixed(1)})" pointer-events="none"><circle r="42" fill="none" stroke="#F6C867" stroke-width="7" stroke-dasharray="12 10"/><circle r="21" fill="#F6C867" stroke="#2D222B" stroke-width="4"/><text y="9" text-anchor="middle" font-size="28" font-weight="800" fill="#2D222B">!</text></g>`
    : '';

  const deg = ((P.ang || 0) * 180 / Math.PI).toFixed(1);
  const playerPin = `<g transform="translate(${P.x.toFixed(1)},${P.z.toFixed(1)}) rotate(${deg})" pointer-events="none">` +
    `<circle r="36" fill="#FF4D88" fill-opacity="0.24" stroke="#FFFDF8" stroke-width="3.6"/>` +
    `<polygon points="0,-31 22,22 0,9 -22,22" fill="#FF4D88" stroke="#FFFDF8" stroke-width="5.2"/></g>`;

  const compass = '<g transform="translate(1055,922)" pointer-events="none"><image href="./assets/capy/ui/map/compass.png" x="-92" y="-92" width="184" height="184" filter="url(#mapIconShadow)"/></g>';
  const legend = '<g transform="translate(-1140,985)" pointer-events="none"><rect x="0" y="0" width="1090" height="68" rx="34" fill="#FFFDF8" fill-opacity="0.92" stroke="#9E7754" stroke-width="3.5"/><polygon points="46,13 63,34 46,55 29,34" fill="#5CEAD6" stroke="#2D222B" stroke-width="3"/><text x="78" y="43" font-size="24" font-weight="700" fill="#2D222B">Waystone</text><circle cx="246" cy="34" r="11" fill="#FF5D8F" stroke="#2D222B" stroke-width="3"/><text x="268" y="43" font-size="24" font-weight="700" fill="#2D222B">Friend</text><rect x="382" y="21" width="26" height="26" rx="7" fill="#7B2CBF" stroke="#2D222B" stroke-width="3"/><text x="422" y="43" font-size="24" font-weight="700" fill="#2D222B">Cave</text><rect x="515" y="23" width="24" height="22" rx="5" fill="#F6C867" stroke="#2D222B" stroke-width="3"/><text x="554" y="43" font-size="24" font-weight="700" fill="#2D222B">Chest</text><text x="662" y="43" font-size="24" font-weight="600" fill="#6B5862">· Click map to place Pin</text></g>';

  return `<svg class="world-svg" viewBox="-1200 -1100 2400 2200" role="img" aria-label="11-Biome Storybook World Map" data-act="setMapPin">` +
    '<defs><filter id="mapIconShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#2b1b14" flood-opacity="0.28"/></filter></defs>' +
    (terrainUrl ? `<image href="${terrainUrl}" x="-1200" y="-1100" width="2400" height="2200" preserveAspectRatio="none"/>` : '<rect x="-1200" y="-1100" width="2400" height="2200" fill="#82D9F5"/>') +
    `<g opacity="0.18" stroke="#8A6E5A" stroke-width="2.2" stroke-dasharray="10 14" pointer-events="none"><line x1="-600" y1="-1100" x2="-600" y2="1100"/><line x1="0" y1="-1100" x2="0" y2="1100"/><line x1="600" y1="-1100" x2="600" y2="1100"/><line x1="-1200" y1="-550" x2="1200" y2="-550"/><line x1="-1200" y1="0" x2="1200" y2="0"/><line x1="-1200" y1="550" x2="1200" y2="550"/></g>` +
    `<rect x="-1170" y="-1070" width="2340" height="2140" rx="52" fill="none" stroke="rgba(255,253,248,0.72)" stroke-width="6" pointer-events="none"/>` +
    `<g pointer-events="none">${roads}${landmarks}${chests}${caves}${sqPins}</g>` +
    `${ways}${zoneLabels}${customPinHtml}${missionPinHtml}${playerPin}${compass}${legend}</svg>`;
}

/* ================= PAUSE MENU & ATLAS ================= */
function buildPauseBodyHtml(ui, app) {
  const { G, P } = app;
  const tab = PAUSE_TABS[ui.pauseTab];
  if (tab === 'map') {
    const selIdx = ui.selectedBiome ?? 0;
    const b = BIOME_LIST[selIdx] || BIOME_LIST[0];
    const lit = Boolean(G.waystones?.[selIdx]);
    const distM = Math.round(Math.hypot(b.center[0] - P.x, b.center[1] - P.z));
    const nearFriends = SQUISHIES
      .map((sq, i) => ({ sq, i, d: Math.hypot(sq.x - b.center[0], sq.z - b.center[1]) }))
      .filter(x => x.d < 210)
      .map(x => `<span class="ui-badge ${G.squishies[x.i] ? 'mint' : ''}">${clean(x.sq.name)}${G.squishies[x.i] ? ' ✓' : ''}</span>`)
      .join('') || '<span class="ui-badge">Explore &amp; Collect</span>';
    const nearChests = GOLDEN_CHEST_SPOTS.filter(c => Math.hypot(c.x - b.center[0], c.z - b.center[1]) < 340);
    const openChests = nearChests.filter(c => G.goldenChests?.[GOLDEN_CHEST_SPOTS.indexOf(c)]).length;
    const pinDist = G.mapPin ? Math.round(Math.hypot(G.mapPin.x - P.x, G.mapPin.z - P.z)) : 0;

    const inspector = `<div class="info-tile" style="border-left:3px solid ${esc(b.accent)}">` +
      `<div class="row-between"><strong>${clean(b.name)}</strong><span class="ui-badge gold tnum">Lv.${b.recLevel} · ${distM}m</span></div>` +
      `<div>${clean(b.subtitle)}</div>` +
      `<div class="stat-strip">${nearFriends}</div>` +
      `<div class="row-between"><span class="tnum">Chests: ${openChests}/${nearChests.length}</span>` +
      `${lit ? btn('waystone', `${iconSvg('waystone', { size: 14 })}<span>Fast Travel</span>`, 'mint sm pill', `data-idx="${selIdx}"`) : btn('pinBiome', 'Set Waypoint', 'sky sm pill', `data-idx="${selIdx}"`)}</div>` +
      (G.mapPin ? `<div class="row-between"><span class="tnum">Map Pin: ${pinDist}m</span>${btn('clearMapPin', 'Clear Pin', 'ghost sm pill')}</div>` : '') +
      `</div>`;

    const wsButtons = BIOME_LIST.map((bm, i) => {
      const bmLit = Boolean(G.waystones?.[i]);
      const isSel = i === selIdx;
      return btn('selectBiome', `${iconSvg(bmLit ? 'waystone' : 'lock', { size: 14 })}<span>${clean(bm.name)} · Lv.${bm.recLevel}</span>`, isSel ? 'primary sm' : (bmLit ? 'mint sm' : 'ghost sm'), `data-idx="${i}"`);
    }).join('');
    return `<div class="map-layout"><div class="map-canvas-wrap map-cube-wrap" data-ui-interactive="1"></div><div class="waystone-list">${btn('warpHome', `${iconSvg('waystone', { size: 14 })}<span>Warp Home · Spa Town</span>`, 'gold sm pill')}${inspector}<div class="section-heading">11-Biome Atlas (${(G.waystones || []).filter(Boolean).length}/11 Lit)</div>${wsButtons}</div></div>`;
  }
  if (tab === 'passport') {
    const claimed = new Set(G.claimedStamps || []);
    const stampCards = BIOME_LIST.map((bm, i) => {
      const wsLit = Boolean(G.waystones?.[i]);
      const nearSq = SQUISHIES.map((sq, idx) => ({ sq, idx })).filter(x => Math.hypot(x.sq.x - bm.center[0], x.sq.z - bm.center[1]) < 215);
      const gotSq = nearSq.filter(x => G.squishies?.[x.idx]).length;
      const gotDuck = Boolean(G.ducklingsFound?.[i]);
      const gotLore = Boolean(G.loreFound?.[i]);
      const totalPts = 1 + nearSq.length + 1 + 1;
      const earnedPts = (wsLit ? 1 : 0) + gotSq + (gotDuck ? 1 : 0) + (gotLore ? 1 : 0);
      const pct = Math.round((earnedPts / Math.max(1, totalPts)) * 100);
      const canClaim = pct >= 50 && !claimed.has(bm.id);
      const isClaimed = claimed.has(bm.id);
      return `<div class="info-tile passport-card${isClaimed ? ' is-stamped' : ''}" style="border-top:3px solid ${esc(bm.accent)}">` +
        `<div class="passport-head"><div><strong>${clean(bm.name)}</strong><div class="passport-sub">${clean(bm.subtitle)}</div></div>` +
        `<img class="passport-seal${isClaimed || pct >= 50 ? ' is-lit' : ''}" src="./assets/capy/textures/passport_stamp.jpg" alt="Biome Stamp" /></div>` +
        `<div class="passport-bar"><div class="passport-fill" style="width:${pct}%;background:${esc(bm.accent)}"></div></div>` +
        `<div class="row-between"><span class="tnum" style="font-size:12px">Waystone ${wsLit ? '✓' : '·'} · Friends ${gotSq}/${nearSq.length} · Duck ${gotDuck ? '✓' : '·'} · Lore ${gotLore ? '✓' : '·'}</span>` +
        `${canClaim ? btn('claimStamp', '+20 Pearls', 'gold sm pill', `data-bid="${esc(bm.id)}"`) : `<span class="ui-badge ${isClaimed ? 'mint' : ''}">${isClaimed ? 'Stamped ✓' : `${pct}%`}</span>`}</div>` +
        `</div>`;
    }).join('');
    const joyPct = clamp(Math.round(Number(G.joyPoints) || 0), 0, 100);
    return `<div class="info-tile"><div class="row-between"><strong>Explorer Passport · ${claimed.size}/${BIOME_LIST.length} Biome Stamps</strong><span class="ui-badge gold tnum">Cozy Joy ${joyPct}% · Next Rainbow Shower</span></div>` +
      `<span>Explore all 11 biomes! Hit 50%+ in any biome to stamp your Passport for +20 Pearls &amp; +1 Arcade Token!</span></div>` +
      `<div class="passport-grid">${stampCards}</div>`;
  }
  if (tab === 'quests') {
    const miss = app.getCurrentMission();
    const bQuests = getAllBoardQuests().map(q => {
      const st = G.boardQuests?.[q.id];
      const status = st ? (st.claimed ? 'Claimed' : (st.completed ? 'Ready' : `${st.progress || 0}/${q.targetCount}`)) : 'Visit Board';
      const badgeCls = st?.claimed ? 'mint' : (st?.completed ? 'gold' : '');
      const pinBtn = st && !st.claimed ? btn('pinQuest', G.pinnedQuest === q.id ? 'Unpin' : 'Pin', G.pinnedQuest === q.id ? 'primary sm pill' : 'ghost sm pill', `data-qid="${esc(q.id)}"`) : '';
      return `<div class="info-tile"><div class="row-between"><strong>${clean(q.title)}</strong><span class="ui-badge ${badgeCls} tnum">${clean(status)}</span></div><div>${clean(q.desc)}</div><div class="row-between"><span class="tnum">${q.rewardPearls} Pearls · ${q.rewardTokens} Tokens</span>${pinBtn}</div></div>`;
    }).join('');
    const stories = SQUISHIES.map((sq, i) => {
      const st = !G.squishies[i] ? `Stage ${G.sqStage?.[i] || 0}` : (G.storyDone?.[i] ? 'Complete' : `Act ${(G.storyStep?.[i] || 0) + 1}/3`);
      return `<div class="info-tile"><div class="row-between"><strong>${clean(sq.name)}</strong><span class="ui-badge ${G.storyDone?.[i] ? 'mint' : ''}">${clean(st)}</span></div><div>${clean(sq.title)}</div></div>`;
    }).join('');
    return `<div class="info-tile"><div class="row-between"><strong>Active Objective · ${clean(miss.title)}</strong><span class="ui-badge gold tnum">${clean(miss.prog)}</span></div><span>${clean(miss.desc)}</span></div><div class="section-heading">Notice Board Quests</div><div class="list-card-grid">${bQuests}</div><div class="section-heading">12 Sprite Stories</div><div class="list-card-grid">${stories}</div>`;
  }
  if (tab === 'collection') {
    const ownedSet = new Set(G.gachaOwned || []);
    const gachaCards = GACHA_ITEMS.map(it =>
      `<div class="info-tile" style="opacity:${ownedSet.has(it.id) ? 1 : 0.56}"><div class="row-between"><strong>${ownedSet.has(it.id) ? clean(it.name) : 'Mystery Figure'}</strong><span class="ui-badge">${clean(it.rarity)}</span></div><div>Series ${it.series}${it.cosReward ? ` · Unlocks ${it.cosReward.cat}` : ''}</div></div>`
    ).join('');
    const loreCount = (G.loreFound || []).filter(Boolean).length;
    const photoCount = (G.photosFound || []).filter(Boolean).length;
    const fishCount = (G.fishCaught || []).filter(Boolean).length;
    const duckCount = (G.ducklingsFound || []).filter(Boolean).length;
    return `<div class="stat-strip"><span class="vellum-stat tnum">${iconSvg('gacha', { size: 15 })}<span>Album ${ownedSet.size}/${GACHA_ITEMS.length}</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('dust', { size: 15 })}<span>Wish Dust ${G.wishDust || 0}/3</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('chest', { size: 15 })}<span>Chests ${(G.goldenChests || []).filter(Boolean).length}/10</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('cave', { size: 15 })}<span>Caves ${(G.cavesCleared || []).filter(Boolean).length}/6</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('trophy', { size: 15 })}<span>Totems ${(G.totemsCleared || []).filter(Boolean).length}/6</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('sparkles', { size: 15 })}<span>Lore ${loreCount}/11</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('star', { size: 15 })}<span>Postcards ${photoCount}/8</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('pearl', { size: 15 })}<span>Catches ${fishCount}/12</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('duck', { size: 15 })}<span>Ducklings ${duckCount}/11</span></span></div>` +
      `<div class="list-card-grid">${gachaCards}</div>`;
  }
  const qLabel = app.quality.mode === 'auto' ? `Auto (${app.quality.tier})` : app.quality.mode;
  const touch = isTouchHudActive(app);
  const tPref = app.touchModePref || 'auto';
  const tPrefLabel = tPref === 'on' ? 'On' : (tPref === 'off' ? 'Off' : 'Auto');
  const todRaw = String(app.timeOfDay || app.Atmosphere?.timeOfDay || 'day').toLowerCase();
  const todLabel = todRaw === 'sunset' ? 'Golden Hour Sunset' : (todRaw === 'night' ? 'Firefly Lantern Night' : 'Sunlit Morning');
  const controlsRows = touch
    ? [
      { key: 'Left Thumb', action: 'Move (Push Far to Sprint)' },
      { key: 'Right Swipe', action: 'Orbit Camera' },
      { key: '2-Finger Pinch', action: 'Zoom Camera' },
      { key: 'Jump (Hold Air)', action: 'Hop & Yuzu Leaf Glider' },
      { key: 'Glowing Action', action: 'Talk / Fish / Photo / Sit' },
      { key: 'Dash / Slam', action: 'Dash / Snow Sled / Slam' },
      { key: 'Sing', action: 'Sparkle Sing & Radar' },
      { key: 'Float', action: 'Yuzu Swim Ring (Water)' },
      { key: 'Sun / Moon', action: 'Switch Sky Time' }
    ].map(c => `<div class="ctrl-guide-item"><span>${clean(c.action)}</span><span class="ctrl-guide-key">${clean(c.key)}</span></div>`).join('')
    : CONTROLS_LIST.map(c => `<div class="ctrl-guide-item"><span>${clean(c.action)}</span><span class="ctrl-guide-key">${clean(c.key)}</span></div>`).join('');
  return [
    '<div class="controls-guide-card">',
    `  <div class="row-between"><strong class="panel-title" style="font-size:15px">${iconSvg('gamepadA', { size: 17 })}<span>${touch ? 'Touch &amp; Tablet Controls' : 'Controls Guide'}</span></strong><span class="ui-badge ${touch ? 'gold' : (Input.gpConnected ? 'mint' : 'sky')}">${touch ? 'Tablet Multi-Touch Active' : (Input.gpConnected ? `Gamepad: ${clean(Input.gpName || 'Connected')}` : 'Keyboard + Mouse · Gamepad Ready')}</span></div>`,
    `  <div class="controls-guide-grid">${controlsRows}</div>`,
    '</div>',
    '<div class="section-heading">Preferences &amp; Save</div>',
    '<div class="list-card-grid">',
    `  <div class="info-tile"><strong>Touch Controls</strong>${btn('cycleTouchPref', `Touch Controls: ${tPrefLabel}`, tPref === 'on' ? 'mint sm' : (tPref === 'off' ? 'ghost sm' : 'sky sm'))}</div>`,
    `  <div class="info-tile"><strong>${touch ? 'Sky / Time of Day' : 'Sky / Time of Day [T]'}</strong>${btn('cycleTime', `${svgSkyTimeGlyph(todRaw, 15)}<span>${clean(todLabel)}</span>`, todRaw === 'night' ? 'primary sm' : (todRaw === 'sunset' ? 'gold sm' : 'sky sm'))}</div>`,
    `  <div class="info-tile"><strong>${touch ? 'Camera View Mode' : 'Camera View Mode [V]'}</strong>${btn('toggleCamLock', app.cam.forwardLock ? 'Forward-Lock View: ON' : 'Free Orbit View: ON', app.cam.forwardLock ? 'mint sm' : 'sky sm')}</div>`,
    `  <div class="info-tile"><strong>Graphics Quality</strong>${btn('cycleQuality', `Quality: ${clean(qLabel)}`, 'sky sm')}</div>`,
    `  <div class="info-tile"><strong>All Audio (SFX + Music)</strong>${btn('toggleSound', SFX.muted ? 'Sound: Muted' : 'Sound: On', SFX.muted ? 'ghost sm' : 'mint sm')}</div>`,
    `  <div class="info-tile"><strong>Background Music</strong>${btn('toggleMusic', SFX.musicMuted ? 'Music: Off' : 'Music: On', SFX.musicMuted ? 'ghost sm' : 'mint sm')}</div>`,
    `  <div class="info-tile"><strong>Guide Arrow &amp; Beam</strong>${btn('toggleGuide', G.guide ? 'Guide: On' : 'Guide: Off', G.guide ? 'mint sm' : 'ghost sm')}</div>`,
    `  <div class="info-tile"><strong>Movement Feel</strong>${btn('toggleControlFeel', G.controlFeel === 'explorer' ? 'Feel: Brisk Explorer' : 'Feel: Kid Cozy', G.controlFeel === 'explorer' ? 'sky sm' : 'mint sm')}</div>`,
    `  <div class="info-tile"><strong>First-Steps Tutorial</strong>${btn('replayTutorial', 'Replay Spa Town Tutorial', 'gold sm')}</div>`,
    `  <div class="info-tile"><strong>Adventure Feel</strong>${btn('toggleCozy', G.cozy ? 'Cozy Mode' : 'Adventure Mode', G.cozy ? 'mint sm' : 'primary sm')}</div>`,
    `  <div class="info-tile"><strong>Camera Stick Invert Y</strong>${btn('toggleInvertCamY', Input.invertCamY ? 'Invert Y: On' : 'Invert Y: Off', Input.invertCamY ? 'mint sm' : 'ghost sm')}</div>`,
    `  <div class="info-tile"><strong>Camera Stick Invert X</strong>${btn('toggleInvertCamX', Input.invertCamX ? 'Invert X: On' : 'Invert X: Off', Input.invertCamX ? 'mint sm' : 'ghost sm')}</div>`,
    `  <div class="info-tile"><strong>Save Progress</strong>${btn('saveGame', `${iconSvg('save', { size: 15 })}<span>Save Game</span>`, 'gold sm')}</div>`,
    `  <div class="info-tile"><strong>Return to Title</strong>${btn('quitTitle', 'Save &amp; Title Screen', 'primary sm')}</div>`,
    '</div>'
  ].join('');
}

function syncPause(ui, app, t = 0, dt = 0.016) {
  if (Input.LB()) { ui.pauseTab = (ui.pauseTab + PAUSE_TABS.length - 1) % PAUSE_TABS.length; if (ui.focusIdx) ui.focusIdx.pause = 0; SFX.ui(false); }
  if (Input.RB()) { ui.pauseTab = (ui.pauseTab + 1) % PAUSE_TABS.length; if (ui.focusIdx) ui.focusIdx.pause = 0; SFX.ui(false); }
  if (Input.B() || Input.Start() || Input.MapKey()) { SFX.ui(true); app.state = 'play'; return; }

  const { G, P } = app;
  const touch = isTouchHudActive(app);
  const pinKey = G.mapPin ? `${Math.round(G.mapPin.x)},${Math.round(G.mapPin.z)}` : '';
  const key = `${touch}|${app.touchModePref || 'auto'}|${ui.pauseTab}|${ui.selectedBiome ?? 0}|${pinKey}|${Math.round(P.x / 10)}|${Math.round(P.z / 10)}|${G.waystones?.join('')}|${G.cavesCleared?.join('')}|${G.totemsCleared?.join('')}|${G.goldenChests?.join('')}|${G.squishies?.join('')}|${G.pinnedQuest}|${G.gachaOwned?.length}|${G.wishDust}|${G.loreFound?.filter(Boolean).length || 0}|${G.photosFound?.filter(Boolean).length || 0}|${G.fishCaught?.filter(Boolean).length || 0}|${G.ducklingsFound?.filter(Boolean).length || 0}|${G.claimedStamps?.length || 0}|${Math.floor(G.joyPoints || 0)}|${G.controlFeel || 'cozy'}|${app.timeOfDay || app.Atmosphere?.timeOfDay || ''}|${app.quality.mode}|${app.quality.tier}|${SFX.muted}|${SFX.musicMuted}|${Input.gpConnected}|${Input.invertCamY}|${Input.invertCamX}|${G.guide}|${G.cozy}|${Boolean(app.cam.forwardLock)}`;
  if (ui.keys.pause !== key) {
    ui.keys.pause = key;
    const tabsHtml = PAUSE_TABS.map((tId, i) => btn('pauseTab', `${iconSvg(PAUSE_TAB_META[tId].icon, { size: 15 })}<span>${PAUSE_TAB_META[tId].label}</span>`, i === ui.pauseTab ? 'primary sm pill' : 'ghost sm pill', `data-tab="${i}"`)).join('');
    ui.els.pause.innerHTML = [
      '<div class="vellum-panel pause-shell" data-ui-interactive="1">',
      `  <div class="panel-header"><span class="panel-title">${iconSvg('map', { size: 20 })}<span>Explorer Atlas &middot; 3D Topo Cube</span></span>${btn('resumePlay', touch ? 'Resume' : 'Resume [Esc]', 'mint sm pill')}</div>`,
      `  <div class="pause-tabs">${tabsHtml}</div><div class="pause-body">${buildPauseBodyHtml(ui, app)}</div>`,
      '</div>'
    ].join('');
  }
  if (PAUSE_TABS[ui.pauseTab] === 'map') {
    const wrap = ui.els.pause.querySelector('.map-cube-wrap');
    if (wrap) {
      MapCube.mount(wrap, app, ui, {
        onSelectBiome: (idx) => { ui.selectedBiome = idx; SFX.ui(false); },
        onFastTravel: (idx) => triggerFastTravel(ui, app, idx)
      });
      MapCube.update(t, dt, app);
    }
  }
  driveDomFocus(ui.els.pause, ui, 'pause', true);
}

/* ================= RESCUE, DIALOG, NOTICE BOARD & ARCADE ================= */
function syncRescue(ui, app) {
  if (Input.A()) {
    SFX.ui(true);
    app.state = 'play';
    checkPostRescueMilestones(app);
    return;
  }
  const sq = app.RescueSq;
  if (!sq) return;
  const touch = isTouchHudActive(app);
  const key = `${touch}|${sq.id}`;
  if (ui.keys.rescue === key) return;
  ui.keys.rescue = key;
  const spec = CHAR_SPECS[`sq_${sq.id}`];
  ui.els.rescue.innerHTML = [
    '<div class="vellum-panel modal-card" data-ui-interactive="1">',
    `  <div class="panel-header"><span class="panel-title">${iconSvg('sparkles', { size: 20 })}<span>Squishy Friend Rescued!</span></span><span class="ui-badge mint">+12 Pearls</span></div>`,
    `  <div class="rescue-hero"><div class="rescue-avatar">${iconSvg(speciesIconName(sq.sp), { size: 42 })}</div><div><h2 style="font-size:22px;margin-bottom:2px">${clean(sq.name)}</h2><div style="color:var(--ink-soft);font-size:14px">${clean(sq.title)}</div></div></div>`,
    `  <p class="rescue-quote">"${clean(sq.q)}"</p>`,
    spec ? `<div class="glam-perk-banner"><span><strong>Playable Friend Unlocked</strong> · ${clean(spec.perkName)}: ${clean(spec.perkDesc)}</span></div>` : '',
    `  ${btn('rescueOk', `${iconSvg('sparkles', { size: 16 })}<span>${touch ? 'Hooray!' : 'Hooray! [Space / A]'}</span>`, 'mint pill')}`,
    '</div>'
  ].join('');
}

function syncDialog(ui, app) {
  const dlg = app.Dialog;
  ui.els.dialog.classList.toggle('is-hidden', !dlg);
  if (!dlg) return;
  const shownCount = Math.floor(dlg.shown || 0);
  const key = `${dlg.speaker}|${dlg.role}|${shownCount}|${dlg.text.length}`;
  if (ui.keys.dialog === key) return;
  ui.keys.dialog = key;
  ui.els.dialog.innerHTML = [
    '<div class="vellum-panel dialog-dock" data-ui-interactive="1" data-act="dialogNext">',
    `  <div class="dialog-plaque">${iconSvg('paw', { size: 14 })}<span>${clean(dlg.speaker)}</span>${dlg.role ? `<span class="dialog-role">· ${clean(dlg.role)}</span>` : ''}</div>`,
    `  <div class="dialog-text">${clean(dlg.text.slice(0, shownCount))}</div>`,
    `  <div class="dialog-foot">${btn('dialogNext', `<span>${shownCount >= dlg.text.length ? 'Continue' : 'Reveal'}</span>${iconSvg('arrowRight', { size: 14, color: '#FFFDFB' })}`, 'mint sm pill')}</div>`,
    '</div>'
  ].join('');
}

function syncBoardModal(ui, app) {
  const modal = app.Quests?.boardModal;
  ui.els.board.classList.toggle('is-hidden', !modal);
  if (!modal) return;
  if (Input.B() || Input.Start()) { modal.close?.() || app.Quests?.closeBoardModal?.(app); return; }
  const touch = isTouchHudActive(app);
  const key = `${touch}|${modal.boardId}|${JSON.stringify(modal.quests || [])}|${app.G.pinnedQuest}`;
  if (ui.keys.board !== key) {
    ui.keys.board = key;
    const cards = (modal.quests || []).map(q => {
      const st = app.G.boardQuests?.[q.id];
      const ready = Boolean(st?.completed && !st?.claimed);
      const claimed = Boolean(st?.claimed);
      const active = Boolean(st && !claimed);
      let actBtn = '<span class="ui-badge mint">Completed</span>';
      if (!st) actBtn = btn('boardAccept', 'Accept Quest', 'primary sm pill', `data-qid="${esc(q.id)}"`);
      else if (ready) actBtn = btn('boardClaim', 'Claim Reward', 'mint sm pill', `data-qid="${esc(q.id)}"`);
      else if (active) actBtn = btn('pinQuest', app.G.pinnedQuest === q.id ? 'Unpin' : 'Pin Quest', app.G.pinnedQuest === q.id ? 'gold sm pill' : 'ghost sm pill', `data-qid="${esc(q.id)}"`);
      const progTxt = active ? `${st.progress || 0}/${q.targetCount}` : (claimed ? 'Done' : `0/${q.targetCount}`);
      return `<div class="info-tile"><div class="row-between"><strong>${clean(q.title)}</strong><span class="ui-badge tnum">${progTxt}</span></div><div>${clean(q.desc)}</div><div class="row-between"><span class="tnum">${q.rewardPearls} Pearls · ${q.rewardTokens} Tokens · ${q.rewardXp} XP</span>${actBtn}</div></div>`;
    }).join('');

    ui.els.board.innerHTML = [
      '<div class="vellum-panel modal-card" data-ui-interactive="1">',
      `  <div class="panel-header"><span class="panel-title">${iconSvg('questBang', { size: 19 })}<span>${clean(modal.title || 'Quest Notice Board')}</span></span>${btn('boardClose', touch ? 'Close' : 'Close [Esc]', 'ghost sm pill')}</div>`,
      `  <div class="list-card-grid">${cards}</div>`,
      '</div>'
    ].join('');
  }
  driveDomFocus(ui.els.board, ui, 'board', false);
}

function buildArcadeBody(ui, ov, app) {
  if (ov.type === 'gacha') {
    const dust = Number(app.G.wishDust) || 0;
    return `<div class="stat-strip"><span class="vellum-stat tnum">${iconSvg('token', { size: 15 })}<span>${app.G.tokens || 0} Tokens</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('pearl', { size: 15 })}<span>${app.G.pearls} Pearls</span></span>` +
      `<span class="vellum-stat tnum">${iconSvg('dust', { size: 15 })}<span>Wish Dust ${dust}/3</span></span></div>` +
      (dust >= 3 ? '<span class="ui-badge gold">Golden Wish Capsule Guaranteed Next Pull!</span>' : '') +
      `<div class="preset-row">${btn('gachaSpin', 'Pull (1 Token)', 'gold pill', 'data-cur="token"')}${btn('gachaSpin', 'Pull (12 Pearls)', 'primary pill', 'data-cur="pearls"')}</div>`;
  }
  if (ov.type === 'clamshell') {
    return `<div class="preset-row">${[0, 1, 2].map(i => btn('clamPick', `${iconSvg('clam', { size: 20 })}<span>Shell ${i + 1}</span>`, 'sky', `data-idx="${i}"`)).join('')}</div>`;
  }
  if (ov.type === 'wheel') {
    const pwr = clamp(Number(ov.power ?? ui.wheelPower) || 0.25, 0, 1);
    return `<div class="power-meter"><div class="power-fill" style="width:${Math.round(pwr * 100)}%"></div></div>` +
      `<div class="preset-row">${btn('wheelHold', `${iconSvg('wheel', { size: 17 })}<span>Hold &amp; Release to Spin!</span>`, 'primary pill')}</div>`;
  }
  if (ov.type === 'choir') {
    return `<div class="preset-row">${['C5', 'D5', 'E5', 'G5', 'A5'].map((n, i) => btn('choirNote', `${iconSvg('sparkles', { size: 15 })}<span>${n}</span>`, 'sky', `data-idx="${i}"`)).join('')}</div>`;
  }
  if (ov.type === 'toybox') {
    const unlocked = new Set(app.G.toysUnlocked || []);
    const activeSet = new Set(ov.activeToys || []);
    return `<div class="list-card-grid">${SPA_TOY_DEFS.map(t => {
      const actBtn = unlocked.has(t.id)
        ? btn('toyToggle', activeSet.has(t.id) ? 'Put Away' : 'Deploy in Spa', activeSet.has(t.id) ? 'ghost sm pill' : 'mint sm pill', `data-tid="${esc(t.id)}"`)
        : btn('toyUnlock', `Unlock (${t.costPearls} Pearls)`, 'gold sm pill', `data-tid="${esc(t.id)}"`);
      return `<div class="info-tile"><strong>${iconSvg('toy', { size: 15 })} ${clean(t.name)}</strong><span>${clean(t.desc)}</span>${actBtn}</div>`;
    }).join('')}</div>`;
  }
  if (Array.isArray(ov.options)) {
    return `<div class="preset-row">${ov.options.map((o, i) => btn('arcadeOpt', clean(o.label || o.name || `Option ${i + 1}`), 'primary sm pill', `data-idx="${i}"`)).join('')}</div>`;
  }
  return '';
}

function handleArcadeHotkeys(ov, app) {
  if (ov.type === 'clamshell') {
    if (Input.kj('Digit1')) app.Arcade?.playClamshell?.(0);
    if (Input.kj('Digit2')) app.Arcade?.playClamshell?.(1);
    if (Input.kj('Digit3')) app.Arcade?.playClamshell?.(2);
  } else if (ov.type === 'choir') {
    for (let i = 0; i < 5; i++) if (Input.kj(`Digit${i + 1}`)) app.Arcade?.submitSimonNote?.(i);
  }
}

function syncArcadeOverlay(ui, dt, app) {
  const ov = app.Arcade?.overlay;
  ui.els.arcade.classList.toggle('is-hidden', !ov);
  if (!ov) { ui.wheelCharging = false; return; }
  if (ui.wheelCharging && !ov.chargeStart) ui.wheelPower = clamp(ui.wheelPower + dt * 0.85, 0.2, 1.0);
  if (ov.type === 'wheel' && (ui.wheelCharging || ov.charging)) {
    const pwr = ov.charging ? clamp(Number(ov.power) || 0.25, 0, 1) : ui.wheelPower;
    const fill = ui.els.arcade.querySelector('.power-fill');
    if (fill) fill.style.width = `${Math.round(pwr * 100)}%`;
  }
  if (Input.B() || Input.Start()) { ov.close?.(); return; }
  handleArcadeHotkeys(ov, app);

  const touch = isTouchHudActive(app);
  const key = `${touch}|${ov.type}|${ov.phase || ov.state || ''}|${ov.title || ''}|${ov.prompt || ''}|${JSON.stringify(ov.result || null)}|${JSON.stringify(ov.options || [])}|${app.G.pearls}|${app.G.tokens}|${app.G.wishDust}|${JSON.stringify(app.G.toysUnlocked)}`;
  if (ui.keys.arcade !== key) {
    ui.keys.arcade = key;

    const res = ov.result;
    const resHtml = res ? `<div class="glam-perk-banner"><span><strong>${clean(res.title || res.name || 'Prize!')}</strong>${(res.sub || res.desc || res.rewardText) ? ` · ${clean(res.sub || res.desc || res.rewardText)}` : ''}</span><span class="ui-badge mint">${clean(res.badge || 'Reward')}</span></div>` : '';
    ui.els.arcade.innerHTML = [
      '<div class="vellum-panel modal-card" data-ui-interactive="1">',
      `  <div class="panel-header"><span class="panel-title">${clean(ov.title || 'Sparkle Arcade')}</span>${btn('arcadeClose', touch ? 'Close' : 'Close [Esc]', 'ghost sm pill')}</div>`,
      ov.prompt ? `<p style="font-size:14px;color:var(--ink-soft)">${clean(ov.prompt)}</p>` : '',
      buildArcadeBody(ui, ov, app),
      resHtml,
      '</div>'
    ].join('');

    const holdBtn = ui.els.arcade.querySelector('[data-act="wheelHold"]');
    if (holdBtn) {
      holdBtn.addEventListener('pointerdown', e => {
        e.preventDefault();
        ui.wheelCharging = true;
        ui.wheelDownT = performance.now();
        ui.wheelPower = 0.25;
        app.Arcade?.overlay?.chargeStart?.();
      });
      const release = () => {
        if (!ui.wheelCharging) return;
        ui.wheelCharging = false;
        const cur = app.Arcade?.overlay;
        if (cur?.chargeRelease) cur.chargeRelease();
        else app.Arcade?.spinWheel?.(performance.now() - (ui.wheelDownT || 0) < 160 ? 0.65 : ui.wheelPower);
      };
      holdBtn.addEventListener('pointerup', release);
      holdBtn.addEventListener('pointercancel', release);
    }
  }
  if (ov.type === 'wheel' && Input.A() && !ov.charging) {
    app.Arcade?.spinWheel?.(0.75);
    return;
  }
  driveDomFocus(ui.els.arcade, ui, 'arcade', false);
}

function mirrorHudTexts(ui) {
  const texts = [];
  const walk = (el) => {
    if (!el) return;
    if (el.nodeType === 1) {
      if (el.classList?.contains('is-hidden')) return;
      if (el.classList?.contains('biome-banner') && !el.classList?.contains('is-visible')) return;
      for (const child of el.childNodes) walk(child);
      return;
    }
    if (el.nodeType === 3) {
      const s = stripEmoji(el.nodeValue);
      if (s) texts.push(s);
    }
  };
  for (const child of ui.els.root.children) walk(child);
  window.__hudTexts = texts;
}

function bindActions(ui, app) {
  const actions = {
    titleChoose: (d) => chooseTitle(Number(d.idx) || 0, app),
    cycleQuality: () => cycleQuality(app),
    cycleTouchPref: () => cycleTouchPref(app),
    toggleSound: () => { SFX.toggle(); },
    toggleMusic: () => { SFX.toggleMusic(); },
    toggleInvertCamY: () => { Input.toggleInvertCamY(); SFX.ui(true); },
    toggleInvertCamX: () => { Input.toggleInvertCamX(); SFX.ui(true); },
    toggleCamLock: () => { SFX.ui(true); toggleCameraLock(app); },
    cycleTime: () => { SFX.ui(true); app.cycleTimeOfDay?.(); },
    toggleControls: () => { ui.showControlsCard = !ui.showControlsCard; SFX.ui(false); },
    eatSnack: () => { eatSnack(app); },
    drinkBeverage: () => { drinkBeverage(app); },
    interactNow: () => {
      if (typeof app.tryInteract === 'function') app.tryInteract();
      else interactOrJump(app);
    },
    toggleFull: () => toggleFullscreen(),
    namePreset: (d) => { app.G.name = d.preset || 'Mochi'; SFX.ui(false); const inp = ui.els.name.querySelector('.name-input'); if (inp) inp.value = app.G.name; },
    nameStamp: (d) => pressStamp(ui, app, d.stamp || ''),
    finishName: () => finishName(ui, app),
    nameBack: () => { SFX.ui(true); app.state = 'title'; },
    diffPick: (d) => { ui.diffIdx = Number(d.idx) || 0; startAdventure(ui, app); },
    diffStart: () => startAdventure(ui, app),
    openGlam: () => { ui.showControlsCard = false; SFX.glam(); app.state = 'glam'; },
    openMap: () => { ui.showControlsCard = false; ui.pauseTab = 0; SFX.ui(true); app.state = 'pause'; },
    openPassport: () => { ui.showControlsCard = false; ui.pauseTab = 1; SFX.ui(true); app.state = 'pause'; },
    openQuests: () => { ui.showControlsCard = false; ui.pauseTab = 2; SFX.ui(true); app.state = 'pause'; },
    openSettings: () => { ui.showControlsCard = false; ui.pauseTab = 4; SFX.ui(true); app.state = 'pause'; },
    openPause: () => { ui.showControlsCard = false; SFX.ui(true); app.state = 'pause'; },
    skipTutorial: () => { app.Tutorial?.skip?.(app); },
    replayTutorial: () => {
      app.Tutorial?.start?.(app);
      triggerFastTravel(ui, app, 0);
      SFX.glam();
    },
    warpHome: () => { triggerFastTravel(ui, app, 0); },
    toggleControlFeel: () => {
      app.G.controlFeel = app.G.controlFeel === 'explorer' ? 'cozy' : 'explorer';
      SFX.ui(true);
      app.saveGame();
      pushToast(ui, { title: app.G.controlFeel === 'explorer' ? 'Brisk Explorer Feel' : 'Kid Cozy Feel Active', sub: app.G.controlFeel === 'explorer' ? 'Faster running & snappier turns' : 'Smooth gentle pace & 1-thumb camera assist', icon: 'star', tone: 'mint' });
    },
    claimStamp: (d) => {
      const bid = d.bid;
      if (!bid) return;
      app.G.claimedStamps ??= [];
      if (app.G.claimedStamps.includes(bid)) return;
      app.G.claimedStamps.push(bid);
      app.G.pearls = (app.G.pearls || 0) + 20;
      app.G.tokens = (app.G.tokens || 0) + 1;
      app.WorldLife?.addJoy?.(app, 35);
      SFX.fanfare();
      app.saveGame();
      pushToast(ui, { title: 'Biome Passport Stamped!', sub: '+20 Pearls & +1 Arcade Token!', icon: 'star', tone: 'gold' });
    },
    glamTab: (d) => setGlamTab(ui, app, Number(d.tab) || 0),
    glamFilter: (d) => setGlamFilter(ui, app, d.filter),
    glamPick: (d) => { ui.glamIdx = Number(d.idx) || 0; applyGlamItem(ui, app, ui.glamTab, ui.glamIdx); },
    glamZoom: () => { app.cam.faceZoom = !app.cam.faceZoom; SFX.ui(false); },
    glamTwirl: () => { app.cam.glamSpinT = 0.85; spawnGlamSparkles('#ffd166', 14); SFX.glam(); },
    glamRandom: () => randomizeGlamLook(ui, app),
    glamResetLook: () => resetGlamLook(ui, app),
    glamUnequipSlot: (d) => unequipGlamSlot(ui, app, d.slot),
    glamClose: () => closeGlam(ui, app),
    pauseTab: (d) => { ui.pauseTab = Number(d.tab) || 0; SFX.ui(false); },
    resumePlay: () => { SFX.ui(true); app.state = 'play'; },
    waystone: (d) => triggerFastTravel(ui, app, Number(d.idx) || 0),
    selectBiome: (d) => { ui.selectedBiome = Number(d.idx) || 0; MapCube.focusBiome(ui.selectedBiome, app); SFX.ui(false); },
    pinBiome: (d) => {
      const b = BIOME_LIST[Number(d.idx) || 0];
      if (b) { app.G.mapPin = { x: b.waystone[0], z: b.waystone[1] }; SFX.ui(true); }
    },
    clearMapPin: () => { app.G.mapPin = null; SFX.ui(false); },
    setMapPin: (_d, appRef, e) => {
      const svg = e?.currentTarget || e?.target?.closest?.('.world-svg');
      if (!svg) return;
      const r = svg.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const wx = clamp(-WORLD_W * 0.5 + ((e.clientX - r.left) / r.width) * WORLD_W, -WORLD_LAYOUT.PLAY_LIMIT_X, WORLD_LAYOUT.PLAY_LIMIT_X);
      const wz = clamp(-WORLD_D * 0.5 + ((e.clientY - r.top) / r.height) * WORLD_D, -WORLD_LAYOUT.PLAY_LIMIT_Z, WORLD_LAYOUT.PLAY_LIMIT_Z);
      appRef.G.mapPin = { x: Math.round(wx), z: Math.round(wz) };
      SFX.ui(true);
    },
    pinQuest: (d) => { app.G.pinnedQuest = app.G.pinnedQuest === d.qid ? null : d.qid; SFX.ui(true); app.saveGame(); },
    toggleGuide: () => { app.G.guide = !app.G.guide; SFX.ui(true); app.saveGame(); },
    toggleCozy: () => { app.G.cozy = !app.G.cozy; SFX.ui(true); app.saveGame(); },
    saveGame: () => { app.saveGame(); SFX.glam(); pushToast(ui, { title: 'Game Saved!', icon: 'save', tone: 'mint' }); },
    quitTitle: () => { app.saveGame(); SFX.ui(true); app.state = 'title'; },
    rescueOk: () => { SFX.ui(true); app.state = 'play'; checkPostRescueMilestones(app); },
    dialogNext: () => advanceDialogClick(app),
    boardAccept: (d) => { app.Quests?.acceptBoardQuest?.(d.qid, app); SFX.ui(true); },
    boardClaim: (d) => { app.Quests?.claimBoardQuest?.(d.qid, app); SFX.fanfare(); },
    boardClose: () => { app.Quests?.boardModal?.close?.() || app.Quests?.closeBoardModal?.(app); if (app.Quests) app.Quests.boardModal = null; SFX.ui(true); },
    gachaSpin: (d) => { app.Arcade?.spinGacha?.(d.cur || 'token'); },
    clamPick: (d) => { app.Arcade?.playClamshell?.(Number(d.idx) || 0); },
    choirNote: (d) => { app.Arcade?.submitSimonNote?.(Number(d.idx) || 0); },
    toyUnlock: (d) => { app.Arcade?.unlockSpaToy?.(d.tid); },
    toyToggle: (d) => { app.Arcade?.toggleSpaToy?.(d.tid); },
    arcadeOpt: (d) => { app.Arcade?.overlay?.options?.[Number(d.idx)]?.onClick?.(); },
    arcadeClose: () => { app.Arcade?.overlay?.close?.(); SFX.ui(true); },
    mgQuit: () => { app.Capture?.cancel?.(); app.Arcade?.quitMinigame?.(); app.Challenges?.quitTrial?.(); SFX.ui(true); }
  };

  ui.els.root.addEventListener('click', e => {
    const target = e.target.closest('[data-act]');
    if (!target) return;
    target.blur?.();
    SFX.init();
    actions[target.dataset.act]?.(target.dataset, app, e);
  });

  ui.els.glam.addEventListener('pointerover', e => {
    const card = e.target.closest('.swatch-card');
    if (!card || ui.els.glam.classList.contains('is-hidden')) return;
    const idx = Number(card.dataset.idx);
    if (Number.isFinite(idx) && idx !== ui.hoverIdx) {
      ui.hoverIdx = idx;
      ui.glamIdx = idx;
      previewGlamSelection(ui, app);
    }
  });
  ui.els.glam.addEventListener('pointerout', e => {
    const grid = ui.els.glam.querySelector('.glam-grid');
    if (grid && !grid.contains(e.relatedTarget)) {
      ui.hoverIdx = -1;
      revertGlamPreview(ui, app);
    }
  });
}

let _ui = null;

function clearHiddenPanels(ui, st, app) {
  const clear = (key, el) => {
    if (ui.keys[key]) { ui.keys[key] = ''; el.innerHTML = ''; }
  };
  if (st !== 'title') clear('title', ui.els.title);
  if (st !== 'name') clear('name', ui.els.name);
  if (st !== 'diff') clear('diff', ui.els.diff);
  if (st !== 'glam') clear('glam', ui.els.glam);
  if (st !== 'pause') clear('pause', ui.els.pause);
  if (st !== 'rescue') clear('rescue', ui.els.rescue);
  if (!app.Dialog) clear('dialog', ui.els.dialog);
  if (!app.Quests?.boardModal) clear('board', ui.els.board);
  if (!app.Arcade?.overlay) clear('arcade', ui.els.arcade);
}

export function syncUI(t, dt = 0.016, app = App) {
  if (!_ui) return;
  const st = app.state;
  const { els } = _ui;
  els.root.classList.toggle('is-touch-ui', isTouchHudActive(app));
  els.title.classList.toggle('is-hidden', st !== 'title');
  els.name.classList.toggle('is-hidden', st !== 'name');
  els.diff.classList.toggle('is-hidden', st !== 'diff');
  els.hud.classList.toggle('is-hidden', st !== 'play' && st !== 'arcade');
  els.glam.classList.toggle('is-hidden', st !== 'glam');
  els.pause.classList.toggle('is-hidden', st !== 'pause');
  els.rescue.classList.toggle('is-hidden', st !== 'rescue');

  if (st !== 'glam') {
    if (_ui.previewEq) revertGlamPreview(_ui, app);
    app.glamTab = 'friends';
    if (app.UI) app.UI.glamTab = 'friends';
  }
  if (st === 'title') {
    _ui.lastBiome = '';
    _ui.biomeBannerT = 0;
    _ui.showControlsCard = false;
  }
  clearHiddenPanels(_ui, st, app);

  if (st === 'title') syncTitle(_ui, app);
  else if (st === 'name') syncName(_ui, app);
  else if (st === 'diff') syncDiff(_ui, app);
  else if (st === 'glam') syncGlam(_ui, app);
  else if (st === 'pause') syncPause(_ui, app, t, dt);
  else if (st === 'rescue') syncRescue(_ui, app);

  if (st === 'play' || st === 'arcade') {
    syncHudHeroAndMission(_ui, dt, app);
    syncHudControlsAndMg(_ui, app);
    syncMilestonesAndToasts(_ui, dt, app);
    syncWorldLabels(_ui, app);
    if (st === 'play' && !app.Dialog && !app.Quests?.boardModal && !app.Arcade?.overlay && Input.MapKey()) {
      _ui.showControlsCard = false;
      _ui.pauseTab = 0;
      SFX.ui(true);
      app.state = 'pause';
    }
  } else {
    _ui.els.labelPool.forEach(el => el.classList.add('is-hidden'));
  }

  syncDialog(_ui, app);
  syncBoardModal(_ui, app);
  syncArcadeOverlay(_ui, dt, app);
  mirrorHudTexts(_ui);
}

export function initUI(app = App) {
  const root = document.getElementById('ui-root');
  if (!root) {
    app.UI = { sync: () => {}, toast: () => {} };
    return app.UI;
  }
  root.innerHTML = '';
  const ui = {
    els: createContainers(root),
    keys: {},
    titleIdx: 0,
    kbIdx: 0,
    diffIdx: 0,
    glamTab: 0,
    glamIdx: 0,
    glamFilter: 'all',
    hoverIdx: -1,
    pauseTab: 0,
    lastBiome: '',
    biomeBannerT: 0,
    showControlsCard: false,
    toasts: [],
    toastSeq: 0,
    wheelCharging: false,
    wheelPower: 0.5,
    wheelDownT: 0,
    previewEq: null,
    snap: { init: false, level: 1, goldenKey: false, waystones: [], caves: [] }
  };
  app.touchModePref ??= loadTouchPref();
  buildTouchDom(ui, app);
  bindActions(ui, app);
  _ui = ui;
  app.MapCube = MapCube;
  app.UI = {
    sync: syncUI,
    toast: (item) => pushToast(ui, item),
    openPauseTab: (idx = 0) => { ui.showControlsCard = false; ui.pauseTab = idx; Input.end(); SFX.ui(true); app.state = 'pause'; },
    glamTab: 'friends',
    previewEq: null
  };
  return app.UI;
}
