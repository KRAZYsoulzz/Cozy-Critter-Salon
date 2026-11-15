// ============================================================================
// TACTILE ACNH / KIRBY / CAT-QUEST DOM UI, WORLD MAP, CLOSET & TOUCH OVERLAY
// ============================================================================
import * as THREE from 'three';
import {
  clamp, dist2, WATER_Y, SAVE_KEY, QUALITY_TIERS, COSMETICS, SQUISHIES,
  BIOME_LIST, BIOME_MAP, CHAR_SPECS, CAVE_DEFS, GOLDEN_CHEST_SPOTS,
  ARCADE_SPOTS, GACHA_ITEMS, SPA_TOY_DEFS, QUEST_BOARDS
} from './config.js';
import { App } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { iconSvg, speciesIconName } from './icons.js';
import { checkPostRescueMilestones, eatSnack, drinkBeverage, toggleCameraLock } from './gameplay.js';
import { TOTEM_DEFS } from './challenges.js';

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
const PAUSE_TABS = ['map', 'quests', 'collection', 'settings'];
const PAUSE_TAB_META = {
  map:        { label: 'Storybook Map',    icon: 'map' },
  quests:     { label: 'Quests & Stories', icon: 'questBang' },
  collection: { label: 'Collection',       icon: 'trophy' },
  settings:   { label: 'Settings',         icon: 'settings' }
};
const QUALITY_MODES = ['auto', ...QUALITY_TIERS];
const CHAR_IDS = ['capy', ...SQUISHIES.map((_, i) => `sq_${i}`)];
const HAT_ICONS = {
  yuzu: 'yuzu', bow: 'hat', cupcake: 'sparkles', frog: 'frog', straw: 'hat',
  axolotl: 'axolotl', tiara: 'trophy', bunny: 'sparkles', halo: 'star', unicorn: 'unicorn',
  pancakes: 'yuzu', shark: 'narwhal', sundae: 'sparkles', jacuzzi: 'pearl', ramen: 'yuzu',
  pirate: 'hat', octopusChef: 'octo', teapot: 'pearl', wizard: 'star', disco: 'sparkles',
  cake: 'sparkles', ufo: 'star', solar: 'dust', chandelier: 'trophy'
};
const TRAIL_ICONS = {
  bubbles: 'pearl', petals: 'sparkles', hearts: 'heart', donuts: 'yuzu', stars: 'star',
  boba: 'pearl', butterflies: 'sparkles', notes: 'sparkles', slime: 'trail', duckies: 'duck',
  snowflakes: 'sparkles', coins: 'token', confetti: 'sparkles', rainbows: 'star', galaxy: 'dust', crowns: 'trophy'
};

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
  return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="${esc(act)}" class="btn-3d ${cls}" ${extra}>${innerHtml}</button>`;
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
    dialog: mk('modal-backdrop'),
    board: mk('modal-backdrop'),
    arcade: mk('modal-backdrop')
  };
  els.hud.innerHTML = [
    '<div class="world-labels-layer"></div>',
    '<div class="hud-top">',
    '  <div class="hud-left-col"></div>',
    '  <div class="hud-center-col"><div class="biome-ribbon"></div><div class="hud-minigame nook-card is-hidden"></div><div class="toast-stack"></div></div>',
    '  <div class="hud-right-col"><div class="quick-btn-row"></div><div class="quest-postcard nook-card nook-stitch"></div></div>',
    '</div>',
    '<div class="hud-interact is-hidden"></div>',
    '<div class="hud-controls"></div>',
    '<div class="hud-touch is-hidden"></div>'
  ].join('');
  els.labelLayer = els.hud.querySelector('.world-labels-layer');
  els.hudLeft = els.hud.querySelector('.hud-left-col');
  els.biomeRibbon = els.hud.querySelector('.biome-ribbon');
  els.toastStack = els.hud.querySelector('.toast-stack');
  els.quickBtns = els.hud.querySelector('.quick-btn-row');
  els.questCard = els.hud.querySelector('.quest-postcard');
  els.mgHud = els.hud.querySelector('.hud-minigame');
  els.interact = els.hud.querySelector('.hud-interact');
  els.controls = els.hud.querySelector('.hud-controls');
  els.touch = els.hud.querySelector('.hud-touch');
  els.labelPool = Array.from({ length: 12 }, () => {
    const d = document.createElement('div');
    d.className = 'world-label is-hidden';
    els.labelLayer.appendChild(d);
    return d;
  });
  return els;
}

function bindTouchStick(ui) {
  const stick = ui.els.touch.querySelector('.touch-stick');
  const knob = ui.els.touch.querySelector('.touch-knob');
  let stickId = null;
  const moveStick = (cx, cy) => {
    const r = stick.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    const maxR = Math.max(24, r.width * 0.38);
    const mag = Math.hypot(dx, dy);
    const s = mag > maxR ? maxR / mag : 1;
    const kx = dx * s, ky = dy * s;
    knob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
    Input.setVirtualMove(clamp(kx / maxR, -1, 1), clamp(ky / maxR, -1, 1));
  };
  const resetStick = () => {
    stickId = null;
    knob.style.transform = 'translate(0px, 0px)';
    Input.setVirtualMove(0, 0);
  };
  stick.addEventListener('pointerdown', e => {
    SFX.init();
    stickId = e.pointerId;
    stick.setPointerCapture?.(e.pointerId);
    moveStick(e.clientX, e.clientY);
  });
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e.clientX, e.clientY); });
  stick.addEventListener('pointerup', e => { if (e.pointerId === stickId) resetStick(); });
  stick.addEventListener('pointercancel', resetStick);
}

function buildTouchDom(ui) {
  ui.els.touch.innerHTML = [
    '<div class="touch-stick" data-ui-interactive="1"><div class="touch-knob"></div></div>',
    '<div class="touch-pad">',
    `  ${btn('vbtn', 'A', 'touch-btn primary', 'data-vbtn="A"')}`,
    `  ${btn('vbtn', 'B', 'touch-btn sky', 'data-vbtn="B"')}`,
    `  ${btn('vbtn', 'X', 'touch-btn gold', 'data-vbtn="X"')}`,
    `  ${btn('vbtn', 'Y', 'touch-btn mint', 'data-vbtn="Y"')}`,
    `  ${btn('vbtn', iconSvg('map', { size: 18 }), 'touch-btn wood', 'data-vbtn="Map"')}`,
    `  ${btn('vbtn', 'Pause', 'touch-btn', 'data-vbtn="Start"')}`,
    '</div>'
  ].join('');
  bindTouchStick(ui);
  ui.els.touch.querySelectorAll('[data-vbtn]').forEach(el => {
    const code = el.dataset.vbtn;
    const set = down => Input.setVirtualButton(code, down);
    el.addEventListener('pointerdown', e => { e.preventDefault(); set(true); });
    el.addEventListener('pointerup', () => set(false));
    el.addEventListener('pointercancel', () => set(false));
    el.addEventListener('pointerleave', () => set(false));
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
    app.P.x = 0;
    app.P.z = 5;
    app.P.y = app.surfaceY(0, 5);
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
  P.x = 0;
  P.z = 5;
  P.y = app.surfaceY(0, 5);
  P.lastSafePos = { x: P.x, y: P.y, z: P.z };
  SFX.fanfare();
  Input.rumble(0.3, 0.5, 220);
  app.saveGame();
  app.state = 'play';
  app.say(
    'Lottie',
    'Spa Guardian Axolotl',
    '#ffafcc',
    '#ff5d8f',
    `Hi ${G.name}! Welcome to Sparkle Springs 3D! Follow the Golden Sky-Beam & Compass to explore 11 biomes, or visit Mimi's Pink Tent to the West for a Makeover!`,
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
  const curCat = GLAM_TABS[ui.glamTab];
  app.glamTab = curCat;
  if (app.UI) app.UI.glamTab = curCat;
  revertGlamPreview(ui, app);
  SFX.ui(false);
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
      pushToast(ui, { title: 'Locked Friend', sub: `Rescue ${spec.name} to play as them!`, icon: 'lock', tone: 'berry' });
      return;
    }
    G.activeChar = id;
    SFX.glam();
    app.saveGame();
    return;
  }
  const it = COSMETICS[cat]?.[itemIdx];
  if (!it) return;
  if (G.owned[cat].includes(it.id)) {
    P.eq[cat] = it.id;
    SFX.glam();
    app.saveGame();
  } else if (G.pearls >= it.cost) {
    G.pearls -= it.cost;
    G.owned[cat].push(it.id);
    P.eq[cat] = it.id;
    SFX.fanfare();
    app.saveGame();
  } else {
    SFX.bump();
    pushToast(ui, { title: 'Need More Pearls', sub: `${it.name} costs ${it.cost} Pearls`, icon: 'pearl', tone: 'berry' });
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

function syncTitle(ui, app) {
  const saved = app.hasSave();
  const savedName = getSavedName(app);
  const opts = saved ? [`Continue ${savedName}'s Adventure`, 'New Adventure'] : ['Start Adventure'];
  if (Input.mdy) { ui.titleIdx = (ui.titleIdx + opts.length + Input.mdy) % opts.length; SFX.ui(false); }
  if (Input.A()) { chooseTitle(ui.titleIdx, app); return; }

  const qLabel = app.quality.mode === 'auto' ? `Auto (${app.quality.tier})` : app.quality.mode;
  const key = `${saved}|${savedName}|${ui.titleIdx}|${qLabel}|${SFX.muted}|${Input.gpConnected}`;
  if (ui.keys.title === key) return;
  ui.keys.title = key;

  const hint = Input.gpConnected ? 'Gamepad Connected - D-Pad & A' : 'Drag Scene to Orbit - Space or Click';
  const buttonsHtml = opts.map((label, i) =>
    btn('titleChoose', `${iconSvg('sparkles', { size: 18 })}<span>${clean(label)}</span>`, `${i === 0 ? 'primary' : 'wood'} ${i === ui.titleIdx ? 'is-focused' : ''}`, `data-idx="${i}"`)
  ).join('');

  ui.els.title.innerHTML = [
    '<div class="nook-card nook-stitch title-crest" data-ui-interactive="1">',
    '  <div class="title-kicker">Capybara &amp; The</div>',
    '  <h1 class="title-main">Sparkle Springs 3D</h1>',
    `  <span class="sticker-pill mint">${iconSvg('map', { size: 14 })}<span>11-Biome Cat-Quest Edition</span></span>`,
    '</div>',
    '<div class="nook-card nook-stitch title-dock" data-ui-interactive="1">',
    `  ${buttonsHtml}`,
    '  <div class="title-meta-row">',
    `    ${btn('cycleQuality', `${iconSvg('settings', { size: 16 })}<span>Quality: ${clean(qLabel)}</span>`, 'sm')}`,
    `    ${btn('toggleSound', iconSvg(SFX.muted ? 'soundOff' : 'soundOn', { size: 18 }), 'sm icon-sq')}`,
    `    <span class="sticker-pill sky">${iconSvg('gamepadA', { size: 14 })}<span>${clean(hint)}</span></span>`,
    '  </div>',
    '</div>'
  ].join('');
}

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

  const presetsHtml = PRESETS.map(nm => btn('namePreset', clean(nm), `sm preset-btn ${G.name === nm ? 'primary' : ''}`, `data-preset="${esc(nm)}"`)).join('');
  const stampsHtml = STAMP_KEYS.map((k, i) => btn('nameStamp', clean(k), `stamp-btn ${k === 'OK' ? 'mint' : (k === 'DEL' ? 'wood' : '')} ${i === ui.kbIdx ? 'is-focused' : ''}`, `data-stamp="${esc(k)}"`)).join('');

  ui.els.name.innerHTML = [
    '<div class="nook-card nook-stitch name-drawer" data-ui-interactive="1">',
    `  <div class="hinoki-bar"><span>${iconSvg('capy', { size: 22 })} Name Your Capybara</span><span class="sticker-pill">Max 10</span></div>`,
    '  <div class="name-input-row">',
    `    <input class="name-input" type="text" maxlength="10" value="${clean(G.name || 'Mochi')}" placeholder="Mochi" data-ui-interactive="1" aria-label="Capybara Name">`,
    `    ${btn('finishName', `<span>Next</span>${iconSvg('arrowRight', { size: 17, color: '#FFFDF8' })}`, 'mint')}`,
    '  </div>',
    `  <div class="preset-row">${presetsHtml}</div>`,
    `  <div class="stamp-grid">${stampsHtml}</div>`,
    `  <div class="title-meta-row"><span class="sticker-pill sky">Drag Left Viewport to Orbit</span>${btn('nameBack', 'Title', 'sm wood')}</div>`,
    '</div>'
  ].join('');

  const nextInp = ui.els.name.querySelector('.name-input');
  nextInp.addEventListener('input', () => {
    app.G.name = stripEmoji(nextInp.value).slice(0, 10);
    ui.keys.name = `${app.G.name}|${ui.kbIdx}`;
  });
  nextInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finishName(ui, app); } });
}

function syncDiff(ui, app) {
  if (Input.mdx) { ui.diffIdx = 1 - ui.diffIdx; SFX.ui(false); }
  if (Input.A()) { startAdventure(ui, app); return; }

  const key = `${app.G.name}|${ui.diffIdx}`;
  if (ui.keys.diff === key) return;
  ui.keys.diff = key;

  const modes = [
    {
      idx: 0, title: 'Cozy Mode', badge: 'RELAXED', badgeCls: 'mint', icon: 'heart',
      desc: 'Relaxed pace, soft hazard cushion, and stress-free exploration.',
      bullets: ['Gentler critter telegraphs (1.55s)', 'Wider mini-game hoops & extra time', 'Soft bubble rescue on deep water', 'Golden Sky-Beam & Compass guide']
    },
    {
      idx: 1, title: 'Adventure Mode', badge: 'ACTION', badgeCls: 'berry', icon: 'trophy',
      desc: 'Crisp Cat-Quest timing, lively caves, and full arcade challenge.',
      bullets: ['Snappy 1.15s danger telegraphs', 'Full-speed clamshell & slalom pars', 'Rewarding dodge & counter timing', 'Full 11-biome explorer challenge']
    }
  ];

  const cardsHtml = modes.map(m => {
    const bullets = m.bullets.map(b => `<li>${iconSvg('check', { size: 14 })} ${clean(b)}</li>`).join('');
    return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="diffPick" data-idx="${m.idx}" class="diff-card ${ui.diffIdx === m.idx ? 'is-selected' : ''}">` +
      `<div class="hero-title-row"><strong>${iconSvg(m.icon, { size: 20 })} ${clean(m.title)}</strong><span class="sticker-pill ${m.badgeCls}">${m.badge}</span></div>` +
      `<p>${clean(m.desc)}</p><ul class="diff-list">${bullets}</ul></button>`;
  }).join('');

  ui.els.diff.innerHTML = [
    '<div class="nook-card nook-stitch diff-wrap" data-ui-interactive="1">',
    `  <div class="hinoki-bar"><span>How should ${clean(app.G.name)}'s adventure feel?</span><span class="sticker-pill">Select Mode</span></div>`,
    `  <div class="diff-grid">${cardsHtml}</div>`,
    `  <div class="title-meta-row"><span>Left/Right to choose - Space or Click to begin</span>${btn('diffStart', `${iconSvg('sparkles', { size: 18 })}<span>Begin Adventure</span>`, 'mint')}</div>`,
    '</div>'
  ].join('');
}

function buildHeroAndStatsHtml(app) {
  const { G } = app;
  const spec = CHAR_SPECS[G.activeChar] || CHAR_SPECS.capy;
  const lv = Number(G.level) || 1;
  const xp = Number(G.xp) || 0;
  const need = xpNeeded(lv);
  const xpPct = clamp(lv >= 20 ? 100 : (xp / Math.max(1, need)) * 100, 0, 100);
  const maxH = Math.max(1, Number(G.maxHearts) || 5);
  const hp = clamp(Number(G.hearts ?? maxH), 0, maxH);
  let heartsHtml = '';
  for (let i = 0; i < maxH; i++) heartsHtml += iconSvg(i < hp ? 'heart' : 'heartEmpty', { size: 16 });
  const charLabel = G.activeChar === 'capy' ? clean(G.name) : `${clean(G.name)} (${clean(spec.name)})`;

  const hunger = Math.round(clamp(Number(G.hunger ?? 100), 0, 100));
  const thirst = Math.round(clamp(Number(G.thirst ?? 100), 0, 100));
  const snacks = Number(G.snacks) || 0;
  const drinks = Number(G.drinks) || 0;

  return [
    '<div class="nook-card hero-chip">',
    `  <div class="hero-avatar" style="border-color:${esc(spec.accent || '#3B2034')}">${iconSvg(speciesIconName(spec.species), { size: 30 })}</div>`,
    '  <div class="hero-meta">',
    `    <div class="hero-title-row"><span class="hero-name">${charLabel}</span><span class="lv-pill tnum">Lv. ${lv}</span></div>`,
    `    <div class="xp-track"><div class="xp-fill" style="width:${xpPct.toFixed(1)}%"></div></div>`,
    `    <div class="xp-label"><span class="hearts-row">${heartsHtml} <span class="tnum">${hp}/${maxH}</span></span><span class="tnum">${lv >= 20 ? 'MAX' : `${xp}/${need} XP`}</span></div>`,
    '  </div>',
    '</div>',
    '<div class="stat-pills-row">',
    `  <span class="mini-stat tnum">${iconSvg('pearl', { size: 16 })}<span>${Number(G.pearls) || 0}</span></span>`,
    `  <span class="mini-stat tnum">${iconSvg('token', { size: 16 })}<span>${Number(G.tokens) || 0}</span></span>`,
    `  <span class="mini-stat tnum">${iconSvg('squishy', { size: 16 })}<span>${app.sqCount()}/12</span></span>`,
    `  <span class="mini-stat ${G.goldenKey ? 'key-lit' : 'key-dim'}">${iconSvg('key', { size: 16 })}<span>${G.goldenKey ? 'Golden Key' : 'No Key'}</span></span>`,
    (app.P.spaBuffT || 0) > 0 ? `  <span class="mini-stat key-lit tnum">${iconSvg('sparkles', { size: 15 })}<span>Onsen ${Math.ceil(app.P.spaBuffT)}s</span></span>` : '',
    '</div>',
    '<div class="stat-pills-row">',
    `  ${btn('eatSnack', `Eat [1] ${hunger}% (${snacks})`, hunger <= 25 ? 'gold sm' : 'mint sm')}`,
    `  ${btn('drinkBeverage', `Drink [2] ${thirst}% (${drinks})`, thirst <= 25 ? 'gold sm' : 'sky sm')}`,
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

function syncHudHeroAndMission(ui, dt, app) {
  const { G, P, cam } = app;
  const heroKey = `${G.activeChar}|${G.name}|${G.level}|${G.xp}|${G.hearts}|${G.maxHearts}|${Math.round(G.hunger ?? 100)}|${Math.round(G.thirst ?? 100)}|${G.snacks}|${G.drinks}|${G.pearls}|${G.tokens}|${app.sqCount()}|${G.goldenKey}|${P.spaBuffT > 0 ? Math.ceil(P.spaBuffT) : 0}`;
  if (ui.keys.hero !== heroKey) {
    ui.keys.hero = heroKey;
    ui.els.hudLeft.innerHTML = buildHeroAndStatsHtml(app);
  }
  const canCloset = app.hasSwim() || dist2(P.x, P.z, -18, -4) < 12;
  const fwdLock = Boolean(cam.forwardLock);
  const quickKey = `${SFX.muted}|${canCloset}|${fwdLock}`;
  if (ui.keys.quick !== quickKey) {
    ui.keys.quick = quickKey;
    ui.els.quickBtns.innerHTML = [
      btn('toggleCamLock', `${iconSvg('compass', { size: 16 })}<span>${fwdLock ? 'Fwd Lock [V]' : 'Orbit Cam [V]'}</span>`, fwdLock ? 'sm mint' : 'sm sky'),
      btn('toggleSound', iconSvg(SFX.muted ? 'soundOff' : 'soundOn', { size: 18 }), 'sm icon-sq'),
      btn('toggleFull', iconSvg('fullscreen', { size: 18 }), 'sm icon-sq'),
      canCloset ? btn('openGlam', iconSvg('closet', { size: 18 }), 'sm icon-sq berry') : '',
      btn('openPause', iconSvg('map', { size: 18 }), 'sm icon-sq gold')
    ].join('');
  }
  const bId = app.biomeAt(P.x, P.z);
  if (bId !== ui.lastBiome) { ui.lastBiome = bId; ui.biomeBannerT = 3.8; }
  else if (ui.biomeBannerT > 0) ui.biomeBannerT = Math.max(0, ui.biomeBannerT - dt);
  const bInfo = BIOME_MAP[bId] || BIOME_LIST[0];
  const isBanner = ui.biomeBannerT > 0;
  const biomeKey = `${bId}|${isBanner}`;
  if (ui.keys.biome !== biomeKey) {
    ui.keys.biome = biomeKey;
    ui.els.biomeRibbon.className = `biome-ribbon${isBanner ? ' is-banner' : ''}`;
    ui.els.biomeRibbon.innerHTML = `${iconSvg('pin', { size: 16, color: bInfo.accent })}<span><strong>${clean(bInfo.name)}</strong>${isBanner ? ` <span class="biome-sub">- ${clean(bInfo.subtitle)}</span>` : ''}</span><span class="sticker-pill tnum">Rec Lv. ${bInfo.recLevel}</span>`;
  }
  const miss = app.getCurrentMission();
  const dMiss = Math.round(dist2(P.x, P.z, miss.x, miss.z));
  const relAngDeg = ((Math.atan2(miss.z - P.z, miss.x - P.x) + cam.yaw + Math.PI / 2) * 180 / Math.PI).toFixed(0);
  const missKey = `${miss.title}|${miss.desc}|${miss.prog}|${dMiss}`;
  if (ui.keys.miss !== missKey) {
    ui.keys.miss = missKey;
    ui.els.questCard.innerHTML = [
      `<div class="quest-head"><span class="quest-title">${clean(miss.title)}</span><span class="sticker-pill tnum">${clean(miss.prog)}</span></div>`,
      `<div class="quest-desc">${clean(miss.desc)}</div>`,
      `<div class="quest-foot"><span>${G.pinnedQuest ? 'Pinned Quest' : 'Main Chapter'}</span><span class="compass-chip tnum"><span class="compass-needle" style="transform:rotate(${relAngDeg}deg)">${iconSvg('compass', { size: 15 })}</span><span>${dMiss}m</span></span></div>`
    ].join('');
  } else {
    const needle = ui.els.questCard.querySelector('.compass-needle');
    if (needle) needle.style.transform = `rotate(${relAngDeg}deg)`;
  }
}

function syncHudControlsAndMg(ui, app) {
  const { P } = app;
  const canCloset = app.hasSwim() || dist2(P.x, P.z, -18, -4) < 12;
  const modalOpen = Boolean(app.Dialog || app.Quests?.boardModal || app.Arcade?.overlay);
  const promptObj = app.InteractPrompt;
  const promptTxt = stripEmoji(promptObj?.text || promptObj?.label || '') || (!app.Dialog ? getFallbackInteractPrompt(app) : '');
  const showPrompt = Boolean(promptTxt && !modalOpen);
  ui.els.interact.classList.toggle('is-hidden', !showPrompt);
  if (showPrompt) {
    const pk = `${promptObj?.key || 'A / Space'}|${promptTxt}`;
    if (ui.keys.interact !== pk) {
      ui.keys.interact = pk;
      ui.els.interact.innerHTML = `${iconSvg('gamepadA', { size: 18 })}<span>[${clean(promptObj?.key || 'A / Space')}] ${clean(promptTxt)}</span>`;
    }
  }
  const gp = Input.usingGP || Input.gpConnected;
  const ctrlKey = `${gp}|${app.hasSwim()}|${app.hasSing()}|${canCloset}|${Boolean(app.cam.forwardLock)}`;
  if (ui.keys.ctrl !== ctrlKey) {
    ui.keys.ctrl = ctrlKey;
    const chip = (keySvg, kLabel, txt, on = true) =>
      `<span class="ctrl-chip${on ? '' : ' is-dim'}">${gp ? iconSvg(keySvg, { size: 16 }) : `<span class="keycap">${kLabel}</span>`}<span>${txt}</span></span>`;
    ui.els.controls.innerHTML = [
      chip('gamepadA', 'Space', 'Jump / Talk', true),
      chip('gamepadB', 'Shift', 'Slide / Slam', app.hasSwim()),
      chip('gamepadX', 'E', 'Sing / Cure', app.hasSing()),
      canCloset ? chip('gamepadY', 'Q', 'Closet', true) : '',
      `<span class="ctrl-chip"><span class="keycap">V</span><span>${app.cam.forwardLock ? 'Fwd Cam: ON' : 'Fwd Cam'}</span></span>`,
      `<span class="ctrl-chip"><span class="keycap">M</span><span>Map</span></span>`,
      `<span class="ctrl-chip"><span class="keycap">Esc</span><span>Pause</span></span>`
    ].join('');
  }
  const mg = app.Arcade?.minigameHud;
  const chHud = !mg ? app.Challenges?.activeHud : null;
  const caveBanner = (!mg && !chHud) ? app.Quests?.activeCaveHud : null;
  const hoopBanner = (!mg && !chHud && !caveBanner && app.hoopTimer > 0 && !app.G.squishies[9])
    ? { id: 'hoop_gauntlet', name: 'Tidal Hoop Gauntlet', remTime: app.hoopTimer, checkpoints: app.World.hoops.filter(h => h.lit).length, total: 5, noQuit: true }
    : null;
  const bossBanner = (!mg && !chHud && !caveBanner && !hoopBanner && !app.Boss.cured && dist2(app.P.x, app.P.z, 0, -106) < 34)
    ? { id: 'king_wobble', name: `King Wobble · Phase ${app.Boss.phase || 1}`, sub: 'Jump Jelly Ripples & Sing [E] at Yuzu Buds!', checkpoints: app.Boss.hits || 0, total: 3, noQuit: true }
    : null;
  const activeBanner = mg || chHud || caveBanner || hoopBanner || bossBanner;
  ui.els.mgHud.classList.toggle('is-hidden', !activeBanner);
  if (activeBanner) {
    const cd = Math.ceil(activeBanner.countdown || 0);
    const stars = Number(activeBanner.starsEarned) || 0;
    const hasTimer = activeBanner.remTime !== undefined || activeBanner.elapsed !== undefined;
    const tVal = activeBanner.remTime !== undefined ? activeBanner.remTime : (activeBanner.elapsed || 0);
    const tLbl = !hasTimer
      ? (activeBanner.sub || '')
      : (activeBanner.remTime !== undefined ? `${Math.max(0, tVal).toFixed(1)}s left` : `${tVal.toFixed(1)}s`);
    const subProg = hasTimer ? `${tLbl} · ${activeBanner.checkpoints || 0}/${activeBanner.total || 0}` : `${tLbl} · ${activeBanner.checkpoints || 0}/${activeBanner.total || 0}`;
    const mgKey = `${activeBanner.id}|${activeBanner.name || ''}|${activeBanner.sub || ''}|${cd}|${hasTimer ? tVal.toFixed(1) : 'nt'}|${activeBanner.checkpoints}|${activeBanner.total}|${stars}`;
    if (ui.keys.mg !== mgKey) {
      ui.keys.mg = mgKey;
      const starHtml = stars > 0 ? `<span class="sticker-pill">${iconSvg('star', { size: 14 })}<span>${stars}/3 Stars</span></span>` : '';
      ui.els.mgHud.innerHTML = [
        cd > 0 ? `<span class="mg-countdown tnum">${cd}</span>` : iconSvg('trophy', { size: 22 }),
        `<div><div><strong>${clean(activeBanner.name || 'Skill Trial')}</strong></div><div class="tnum">${clean(subProg)}</div></div>`,
        starHtml,
        activeBanner.noQuit ? '' : btn('mgQuit', 'Quit', 'sm wood')
      ].join('');
    }
  }
  const showTouch = Boolean(app.forceTouchUI || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
  ui.els.touch.classList.toggle('is-hidden', !showTouch || modalOpen);
}

function syncMilestonesAndToasts(ui, dt, app) {
  const { G } = app;
  if (Array.isArray(app.ToastQueue) && app.ToastQueue.length) {
    while (app.ToastQueue.length) pushToast(ui, app.ToastQueue.shift());
  }
  const snap = ui.snap;
  if (snap.init) {
    if ((G.level || 1) > snap.level) pushToast(ui, { title: `LEVEL UP! Lv. ${G.level}`, sub: 'Speed, Sing & Hearts boosted!', icon: 'star', tone: 'gold' });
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
  const tKey = ui.toasts.map(t => `${t.id}:${t.title}`).join('|');
  if (ui.keys.toasts !== tKey) {
    ui.keys.toasts = tKey;
    ui.els.toastStack.innerHTML = ui.toasts.map(t =>
      `<div class="toast-card tone-${esc(t.tone)}">${iconSvg(t.icon, { size: 18 })}<div><strong>${clean(t.title)}</strong>${t.sub ? ` <span class="biome-sub">${clean(t.sub)}</span>` : ''}</div></div>`
    ).join('');
  }
}

function formatPoiLabel(poi, app) {
  const { G } = app;
  const map = {
    waystone: () => ({ icon: 'waystone', text: poi.name, tag: G.waystones?.[poi.idx] ? 'Lit' : 'New' }),
    cave:     () => ({ icon: 'cave', text: poi.name, tag: G.cavesCleared?.[poi.idx] ? 'Cleared' : `Rec Lv.${poi.recLevel}` }),
    board:    () => ({ icon: 'questBang', text: poi.name, tag: '!' }),
    chest:    () => ({ icon: G.goldenKey ? 'chest' : 'lock', text: poi.name, tag: G.goldenKey ? 'Open' : 'Key' }),
    gacha:    () => ({ icon: 'gacha', text: poi.name, tag: 'Luck' }),
    clam:     () => ({ icon: 'clam', text: poi.name, tag: 'Game' }),
    wheel:    () => ({ icon: 'wheel', text: poi.name, tag: 'Spin' }),
    minigame: () => ({ icon: 'trophy', text: poi.name, tag: 'Race' }),
    choir:    () => ({ icon: 'sparkles', text: poi.name, tag: 'Puzzle' }),
    dew:      () => ({ icon: 'sparkles', text: poi.name, tag: 'Puzzle' }),
    toy:      () => ({ icon: 'toy', text: poi.name, tag: 'Spa' }),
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
  for (const poi of getStaticPois()) {
    if (poi.kind === 'chest' && G.goldenChests?.[poi.idx]) continue;
    if (poi.kind === 'squishy' && G.squishies?.[poi.idx]) continue;
    const d = dist2(P.x, P.z, poi.x, poi.z);
    if (d <= 48) cands.push({ poi, d });
  }
  for (const npc of (World.npcs || [])) {
    const d = dist2(P.x, P.z, npc.x, npc.z);
    if (d <= 48) cands.push({ poi: { kind: 'npc', x: npc.x, z: npc.z, name: npc.name, yOff: 2.8 }, d });
  }
  cands.sort((a, b) => a.d - b.d);

  let used = 0;
  const placed = [];
  const MAX_TAGS = Math.min(pool.length, 8);
  const overlapsPlaced = (cx, by, hw, h) => placed.some(p =>
    Math.abs(cx - p.cx) < (hw + p.hw + 8) && !(by <= p.by - p.h - 6 || (by - h) >= p.by + 6)
  );
  for (let i = 0; i < cands.length && used < MAX_TAGS; i++) {
    const { poi, d } = cands[i];
    _proj.set(poi.x, app.surfaceY(poi.x, poi.z) + poi.yOff, poi.z).project(camera);
    if (_proj.z < -1 || _proj.z > 1 || _proj.x < -1.04 || _proj.x > 1.04 || _proj.y < -1.04 || _proj.y > 1.04) continue;
    const sx = (_proj.x * 0.5 + 0.5) * W;
    let sy = (-_proj.y * 0.5 + 0.5) * H;
    const info = formatPoiLabel(poi, app);
    const estHw = clamp(24 + info.text.length * 4.2 + (info.tag ? info.tag.length * 4.0 + 18 : 0), 54, 150);
    const estH = 30;
    let fits = !overlapsPlaced(sx, sy, estHw, estH);
    if (!fits) {
      for (const step of [36, 72]) {
        if (sy - step > 76 && !overlapsPlaced(sx, sy - step, estHw, estH)) {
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
      el.innerHTML = `${iconSvg(info.icon, { size: 14 })}<span>${clean(info.text)}</span>${info.tag ? `<span class="wl-tag">${clean(info.tag)}</span>` : ''}`;
    }
    el.classList.remove('is-hidden');
    el.style.opacity = clamp(1 - Math.max(0, d - 36) / 12, 0.25, 1).toFixed(2);
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
  for (let i = used; i < pool.length; i++) pool[i].classList.add('is-hidden');
}

function buildCosmeticSwatch(cat, it) {
  if (cat === 'fur') {
    let bg = `radial-gradient(circle at 35% 35%, ${it.belly}, ${it.main} 60%, ${it.dark})`;
    if (it.rainbow) bg = 'linear-gradient(135deg,#ff9ebb,#ffd166,#9bf6ff,#c8a8f9)';
    else if (it.pattern === 'cow') bg = 'radial-gradient(circle at 30% 35%,#ff6b9d 26%,transparent 28%),radial-gradient(circle at 72% 68%,#ff6b9d 22%,#fff5f8 24%)';
    else if (it.pattern === 'tiger') bg = 'repeating-linear-gradient(125deg,#ff922b 0 7px,#220d06 7px 11px)';
    else if (it.pattern === 'tuxedo') bg = 'linear-gradient(90deg,#1f1b24 34%,#ffffff 34% 66%,#1f1b24 66%)';
    else if (it.pattern === 'confetti') bg = 'radial-gradient(circle at 28% 32%,#ff4d88 14%,transparent 16%),radial-gradient(circle at 68% 36%,#00bbf9 14%,transparent 16%),radial-gradient(circle at 48% 72%,#fee440 15%,#fff8f0 17%)';
    else if (it.pattern === 'magma') bg = 'linear-gradient(135deg,#2b090c,#ff5400 55%,#ffd166)';
    else if (it.pattern === 'aurora') bg = 'linear-gradient(135deg,#1b1f4a,#00f5d4 50%,#c77dff)';
    else if (it.pattern === 'gold') bg = 'linear-gradient(135deg,#fff6cc,#ffd700 52%,#b8860b)';
    return `<div class="swatch-preview" style="background:${bg}"></div>`;
  }
  if (cat === 'makeup') {
    const col = it.shadow === 'rainbow' ? '#ff7eb9' : (it.shadow || '#e5d4ce');
    const ic = it.special === 'starshades' || it.special === 'shoujo' ? 'star' : (it.special === 'heartglasses' ? 'heart' : 'makeup');
    return `<div class="swatch-preview" style="background:${col}28">${iconSvg(ic, { size: 30, color: col })}</div>`;
  }
  if (cat === 'blush') {
    const ic = it.sticker === 'heart' || it.sticker === 'kiss' ? 'heart' : (it.sticker === 'stars' || it.sticker === 'lightning' ? 'star' : (it.sticker === 'pearls' ? 'pearl' : (it.sticker === 'berry' || it.sticker === 'cherries' ? 'yuzu' : 'blush')));
    return `<div class="swatch-preview" style="background:${it.color}33">${iconSvg(ic, { size: 28, color: it.color })}</div>`;
  }
  if (cat === 'hat') return `<div class="swatch-preview" style="background:#FFF3E2">${iconSvg(HAT_ICONS[it.id] || 'hat', { size: 30 })}</div>`;
  return `<div class="swatch-preview" style="background:#E8F7FF">${iconSvg(TRAIL_ICONS[it.id] || 'trail', { size: 28 })}</div>`;
}

function buildStarPips(count) {
  let out = '';
  for (let i = 0; i < Math.min(5, Math.max(1, count)); i++) out += iconSvg('star', { size: 12 });
  return `<span class="swatch-stars">${out}</span>`;
}

function buildGlamGridHtml(ui, app, curCat) {
  const { G, P } = app;
  if (curCat === 'friends') {
    const selSpec = CHAR_SPECS[CHAR_IDS[ui.glamIdx]] || CHAR_SPECS[G.activeChar] || CHAR_SPECS.capy;
    const banner = `<div class="glam-perk-banner"><span><strong>${clean(selSpec.name)}</strong> - ${clean(selSpec.perkName)}: ${clean(selSpec.perkDesc)}</span><span class="sticker-pill mint">${app.sqCount() + 1}/13</span></div>`;
    const cards = CHAR_IDS.map((id, i) => {
      const sp = CHAR_SPECS[id];
      const unlocked = id === 'capy' || Boolean(G.squishies[sp.sqIndex]);
      const eq = G.activeChar === id;
      const st = eq ? 'Playing' : (unlocked ? 'Select' : 'Locked');
      return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamPick" data-idx="${i}" class="swatch-card ${eq ? 'is-equipped' : ''} ${unlocked ? '' : 'is-locked'} ${ui.glamIdx === i ? 'is-focused' : ''}">` +
        `<div class="swatch-preview" style="background:${esc(sp.accent || '#FFAFCC')}33">${iconSvg(unlocked ? speciesIconName(sp.species) : 'lock', { size: 30 })}</div>` +
        `<span class="swatch-name">${clean(sp.name)}</span>` +
        `<span class="swatch-status">${eq ? iconSvg('check', { size: 12 }) : ''}<span>${st}</span></span></button>`;
    }).join('');
    return { banner, cards };
  }
  const list = COSMETICS[curCat] || [];
  const banner = `<div class="glam-perk-banner"><span>Hover or D-Pad to preview live in 3D - Upgrade stars via Gachapon &amp; Golden Chests!</span><span class="sticker-pill">${list.length} Styles</span></div>`;
  const cards = list.map((it, i) => {
    const owned = G.owned[curCat].includes(it.id);
    const eq = P.eq[curCat] === it.id;
    const stars = (G.itemStars && G.itemStars[`${curCat}:${it.id}`]) || 1;
    const status = eq ? `${iconSvg('check', { size: 12 })}<span>Equipped</span>` : (owned ? '<span>Wear</span>' : `${iconSvg('pearl', { size: 12 })}<span>${it.cost}</span>`);
    return `<button type="button" tabindex="-1" data-ui-interactive="1" data-act="glamPick" data-idx="${i}" class="swatch-card ${eq ? 'is-equipped' : ''} ${owned ? '' : 'is-locked'} ${ui.glamIdx === i ? 'is-focused' : ''}">` +
      buildCosmeticSwatch(curCat, it) + `<span class="swatch-name">${clean(it.name)}</span>` + buildStarPips(stars) +
      `<span class="swatch-status">${status}</span></button>`;
  }).join('');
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
  const key = `${ui.glamTab}|${ui.glamIdx}|${G.pearls}|${G.tokens}|${G.activeChar}|${JSON.stringify(P.eq)}|${JSON.stringify(G.owned)}|${JSON.stringify(G.itemStars)}|${sqMask}|${Boolean(app.cam.faceZoom)}`;
  if (ui.keys.glam === key) return;
  ui.keys.glam = key;

  const tabsHtml = GLAM_TABS.map((tId, i) => btn('glamTab', `${iconSvg(GLAM_TAB_META[tId].icon, { size: 17 })}<span>${GLAM_TAB_META[tId].label}</span>`, i === ui.glamTab ? 'primary sm' : 'sm', `data-tab="${i}"`)).join('');
  const { banner, cards } = buildGlamGridHtml(ui, app, curCat);

  ui.els.glam.innerHTML = [
    '<div class="glam-stage-bar" data-ui-interactive="1">',
    `  <span class="mini-stat tnum">${iconSvg('pearl', { size: 16 })}<span>${G.pearls} Pearls</span></span>`,
    `  <span class="mini-stat tnum">${iconSvg('token', { size: 16 })}<span>${G.tokens || 0} Tokens</span></span>`,
    `  ${btn('glamZoom', `${iconSvg('zoom', { size: 16 })}<span>${app.cam.faceZoom ? 'Full View [R]' : 'Face Zoom [R]'}</span>`, app.cam.faceZoom ? 'sky sm' : 'sm')}`,
    `  <span class="sticker-pill sky">${iconSvg('rotate', { size: 13 })}<span>Drag to Spin</span></span>`,
    '</div>',
    '<div class="nook-card nook-stitch glam-drawer" data-ui-interactive="1">',
    `  <div class="hinoki-bar"><span>${iconSvg('closet', { size: 20 })} Mimi's Makeover Closet</span>${btn('glamClose', `${iconSvg('close', { size: 15 })}<span>Done [B]</span>`, 'wood sm')}</div>`,
    `  <div class="glam-tabs">${tabsHtml}</div>${banner}<div class="glam-grid">${cards}</div>`,
    '</div>'
  ].join('');
}

const INNER_MAP_LABELS = {
  hub:    { lx: -96,  ly: -116, anchor: 'end',   label: 'Spa Hub' },
  cavern: { lx: 96,   ly: -130, anchor: 'start', label: 'Crystal Cavern' },
  meadow: { lx: -110, ly: 96,   anchor: 'end',   label: 'Bubblegum Meadow' },
  lagoon: { lx: 168,  ly: -18,  anchor: 'start', label: 'Sunset Lagoon' },
  marsh:  { lx: 84,   ly: 146,  anchor: 'start', label: 'Neon Marsh' }
};

const MAP_BANNERS = {
  hub:       { x: 0,    y: -34,  label: 'Spa Town' },
  meadow:    { x: -134, y: 18,   label: 'Bubblegum Meadow' },
  lagoon:    { x: 138,  y: 18,   label: 'Sunset Lagoon' },
  marsh:     { x: 0,    y: 114,  label: 'Neon Marsh' },
  cavern:    { x: 0,    y: -118, label: 'Crystal Cavern' },
  forest:    { x: -305, y: -158, label: 'Whispering Forest' },
  hills:     { x: -290, y: 356,  label: 'Windmill Hills' },
  grotto:    { x: -20,  y: -358, label: 'Starlight Grotto' },
  peaks:     { x: 318,  y: -348, label: 'Alpine Peaks' },
  boardwalk: { x: 318,  y: 256,  label: 'Carnival Pier' },
  canyon:    { x: 0,    y: 358,  label: 'Mushroom Canyon' }
};

let _terrainMapUrl = null;
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function getTerrainMapUrl(app) {
  if (_terrainMapUrl) return _terrainMapUrl;
  if (typeof app.terrainY !== 'function' || typeof app.biomeAt !== 'function') return '';
  const W = 480, H = 420;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  const img = cx.createImageData(W, H);
  const d = img.data;
  const heights = new Float32Array(W * H);
  for (let py = 0; py < H; py++) {
    const z = -420 + (py + 0.5) * 2;
    for (let px = 0; px < W; px++) {
      const x = -480 + (px + 0.5) * 2;
      heights[py * W + px] = app.terrainY(x, z);
    }
  }
  const biomeRgb = new Map();
  for (const b of BIOME_LIST) biomeRgb.set(b.id, hexToRgb(b.color));
  const cDeep = [42, 138, 198], cMidSea = [74, 178, 224], cShallow = [138, 230, 244], cFoam = [246, 253, 255], cSand = [248, 224, 172];
  const sampleBiomeColor = (wx, wz) => {
    const b = app.biomeAt(wx, wz);
    const bId = typeof b === 'string' ? b : b?.id;
    return biomeRgb.get(bId) || [185, 232, 175];
  };
  for (let py = 0; py < H; py++) {
    const z = -420 + (py + 0.5) * 2;
    for (let px = 0; px < W; px++) {
      const x = -480 + (px + 0.5) * 2;
      const i = py * W + px, p = i * 4;
      const h = heights[i];
      if (h < WATER_Y) {
        const depth = clamp((WATER_Y - h) / 4.8, 0, 1);
        const wv = Math.sin(px * 0.12 + py * 0.09) * 3.5;
        // Layered storybook bathymetry bands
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
      if (h < WATER_Y + 0.52) {
        d[p] = cFoam[0]; d[p + 1] = cFoam[1]; d[p + 2] = cFoam[2]; d[p + 3] = 255;
        continue;
      }
      // Organic domain-warped 5-tap watercolor biome blend (eliminates harsh rectangular seams)
      const wx = x + Math.sin(z * 0.021) * 30 + Math.cos(z * 0.049 + x * 0.015) * 14;
      const wz = z + Math.cos(x * 0.021) * 30 + Math.sin(x * 0.049 - z * 0.015) * 14;
      const c0 = sampleBiomeColor(wx, wz);
      const c1 = sampleBiomeColor(wx + 18, wz);
      const c2 = sampleBiomeColor(wx - 18, wz);
      const c3 = sampleBiomeColor(wx, wz + 18);
      const c4 = sampleBiomeColor(wx, wz - 18);
      const blended = [
        c0[0] * 0.36 + (c1[0] + c2[0] + c3[0] + c4[0]) * 0.16,
        c0[1] * 0.36 + (c1[1] + c2[1] + c3[1] + c4[1]) * 0.16,
        c0[2] * 0.36 + (c1[2] + c2[2] + c3[2] + c4[2]) * 0.16
      ];
      // Warm parchment tint + beach rim
      const beachMix = clamp((h - (WATER_Y + 0.52)) / 1.4, 0, 1);
      const base = [
        cSand[0] + (blended[0] * 0.88 + 252 * 0.12 - cSand[0]) * beachMix,
        cSand[1] + (blended[1] * 0.88 + 244 * 0.12 - cSand[1]) * beachMix,
        cSand[2] + (blended[2] * 0.88 + 226 * 0.12 - cSand[2]) * beachMix
      ];
      const hx = heights[py * W + Math.min(W - 1, px + 1)] - heights[py * W + Math.max(0, px - 1)];
      const hz = heights[Math.min(H - 1, py + 1) * W + px] - heights[Math.max(0, py - 1) * W + px];
      const shade = clamp(1.0 + (-hx * 0.075 - hz * 0.075), 0.72, 1.18);
      const hR = heights[py * W + Math.min(W - 1, px + 1)];
      const hD = heights[Math.min(H - 1, py + 1) * W + px];
      const isShoreEdge = (hR < WATER_Y + 0.52 || hD < WATER_Y + 0.52);
      const contour = isShoreEdge ? 0.68 : ((Math.floor(h / 3.0) !== Math.floor(hR / 3.0) || Math.floor(h / 3.0) !== Math.floor(hD / 3.0)) ? 0.87 : 1.0);
      // Subtle paper grain
      const grain = 1.0 + (((px * 73 + py * 139) % 17) - 8) * 0.0025;
      const mul = shade * contour * grain;
      d[p]     = clamp(base[0] * mul, 0, 255);
      d[p + 1] = clamp(base[1] * mul, 0, 255);
      d[p + 2] = clamp(base[2] * mul, 0, 255);
      d[p + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  _terrainMapUrl = cv.toDataURL('image/png');
  return _terrainMapUrl;
}

function buildMapLandmarksSvg() {
  const tree = (x, y, c1 = '#4ea86d', c2 = '#2d6a4f') =>
    `<g transform="translate(${x},${y})"><circle cx="0" cy="-6" r="8" fill="${c1}" stroke="${c2}" stroke-width="1.5"/><circle cx="-5" cy="-1" r="6" fill="${c1}" stroke="${c2}" stroke-width="1.4"/><circle cx="5" cy="-1" r="6" fill="${c1}" stroke="${c2}" stroke-width="1.4"/></g>`;
  const peak = (x, y, s = 1) =>
    `<g transform="translate(${x},${y}) scale(${s})"><polygon points="0,-20 16,6 -16,6" fill="#d8e9f5" stroke="#5a7694" stroke-width="1.6"/><polygon points="0,-20 6,-8 0,-11 -6,-8" fill="#ffffff"/></g>`;
  const shroom = (x, y, col = '#ff70a6') =>
    `<g transform="translate(${x},${y})"><rect x="-3" y="-2" width="6" height="9" rx="2" fill="#fff3e0" stroke="#5a382c" stroke-width="1.2"/><path d="M -11 -2 C -11 -13 11 -13 11 -2 Z" fill="${col}" stroke="#5a382c" stroke-width="1.4"/><circle cx="-4" cy="-7" r="2" fill="#fff"/><circle cx="4" cy="-6" r="1.6" fill="#fff"/></g>`;
  const crystal = (x, y, col = '#c77dff') =>
    `<g transform="translate(${x},${y})"><polygon points="0,-16 6,-2 2,6 -2,6 -6,-2" fill="${col}" stroke="#4a1d75" stroke-width="1.4"/><polygon points="-7,-9 -2,4 -9,6 -12,-1" fill="#e0aaff" stroke="#4a1d75" stroke-width="1.2"/></g>`;
  return [
    // Whispering Forest trees + stream
    tree(-265, -80), tree(-335, -45), tree(-360, -105), tree(-240, -135), tree(-355, 20), tree(-280, 65),
    // Bubblegum Meadow sakura blossoms
    tree(-118, -32, '#ffb3c6', '#c94c7c'), tree(-148, 42, '#ffc2d1', '#c94c7c'), tree(-82, -46, '#ffb3c6', '#c94c7c'),
    // Sunset Lagoon palms
    `<g transform="translate(145,-35)"><path d="M 0 6 Q 3 -6 0 -14" stroke="#8a5a44" stroke-width="2.4" fill="none"/><path d="M 0 -14 Q -10 -18 -13 -10 M 0 -14 Q 10 -18 13 -10 M 0 -14 Q 0 -23 -6 -22" stroke="#38b000" stroke-width="2.2" fill="none"/></g>`,
    // Crystal Cavern & Starlight Grotto crystals
    crystal(-40, -110), crystal(38, -105), crystal(-75, -310, '#9d4edd'), crystal(75, -305, '#72efdd'),
    // Alpine Peaks
    peak(255, -245, 1.05), peak(315, -285, 1.25), peak(365, -225, 0.95), peak(225, -320, 0.9),
    // Windmill Hills windmill
    `<g transform="translate(-310,275)"><polygon points="-8,12 8,12 5,-8 -5,-8" fill="#fff8ee" stroke="#9c6644" stroke-width="1.6"/><line x1="-14" y1="-16" x2="14" y2="6" stroke="#ff70a6" stroke-width="2.4"/><line x1="14" y1="-16" x2="-14" y2="6" stroke="#ff70a6" stroke-width="2.4"/><circle cx="0" cy="-5" r="3" fill="#ffd166"/></g>`,
    // Mushroom Canyon giant toadstools
    shroom(-55, 255, '#ff70a6'), shroom(55, 275, '#72efdd'), shroom(-10, 315, '#c77dff'),
    // Carnival Pier Ferris wheel + boardwalk
    `<g transform="translate(335,165)"><rect x="-42" y="-4" width="60" height="8" rx="3" fill="#d89b68" stroke="#7f5539" stroke-width="1.4"/><circle cx="10" cy="-16" r="14" fill="none" stroke="#ff5d8f" stroke-width="2.2"/><circle cx="10" cy="-16" r="3" fill="#ffd166"/></g>`,
    // Spa Town centerpiece hot spring
    `<g transform="translate(0,0)"><ellipse cx="0" cy="0" rx="22" ry="15" fill="#9bf6ff" fill-opacity="0.7" stroke="#c99363" stroke-width="2.2"/></g>`
  ].join('');
}

function buildWorldSvg(ui, app) {
  const { G, P } = app;
  const terrainUrl = getTerrainMapUrl(app);
  const selBiome = ui.selectedBiome ?? 0;

  const roads = BIOME_LIST.slice(1).map(b => {
    const isOuter = Math.abs(b.center[0]) > 150 || Math.abs(b.center[1]) > 150;
    return `<path d="M 0 0 Q ${Math.round(b.center[0] * 0.45)} ${Math.round(b.center[1] * 0.6)} ${b.center[0]} ${b.center[1]}" fill="none" stroke="${isOuter ? '#FFF4E2' : '#F6DFB8'}" stroke-width="${isOuter ? 3.2 : 5.5}" stroke-linecap="round" stroke-dasharray="${isOuter ? '8 7' : 'none'}" opacity="0.65"/>`;
  }).join('');

  const landmarks = buildMapLandmarksSvg();

  const caves = CAVE_DEFS.map((c, i) =>
    `<g><rect x="${c.x - 11}" y="${c.z - 11}" width="22" height="22" rx="6" fill="${G.cavesCleared?.[i] ? '#38B000' : '#7B2CBF'}" stroke="#FFFDF8" stroke-width="2.2"/>` +
    `<text x="${c.x}" y="${c.z + 4}" text-anchor="middle" font-size="11" font-weight="900" fill="#FFF">${G.cavesCleared?.[i] ? '✓' : c.recLevel}</text></g>`
  ).join('');
  const chests = GOLDEN_CHEST_SPOTS.map((c, i) =>
    `<g opacity="${G.goldenChests?.[i] ? 0.45 : 1}"><rect x="${c.x - 6.5}" y="${c.z - 5.5}" width="13" height="11" rx="3" fill="${G.goldenChests?.[i] ? '#C4B39B' : '#FFD166'}" stroke="#3B2034" stroke-width="1.8"/><line x1="${c.x - 6.5}" y1="${c.z - 1}" x2="${c.x + 6.5}" y2="${c.z - 1}" stroke="#3B2034" stroke-width="1.4"/></g>`
  ).join('');
  const sqPins = SQUISHIES.map((sq, i) =>
    `<g><circle cx="${sq.x}" cy="${sq.z}" r="7.5" fill="${G.squishies[i] ? '#58C97E' : '#FF5D8F'}" stroke="#FFFDF8" stroke-width="2"/>` +
    `<circle cx="${sq.x}" cy="${sq.z}" r="2.6" fill="#FFFDF8"/></g>`
  ).join('');

  const ways = BIOME_LIST.map((b, i) => {
    const lit = Boolean(G.waystones?.[i]);
    const [wx, wz] = b.waystone;
    return `<g class="waystone-pin" data-ui-interactive="1" data-act="${lit ? 'waystone' : 'selectBiome'}" data-idx="${i}">` +
      `<polygon points="${wx},${wz - 14} ${wx + 10},${wz} ${wx},${wz + 12} ${wx - 10},${wz}" fill="${lit ? '#5CEAD6' : '#B8A8B2'}" stroke="#3B2034" stroke-width="2.2"/>` +
      `<circle cx="${wx}" cy="${wz - 2}" r="3" fill="#FFFDF8"/></g>`;
  }).join('');

  const zoneLabels = BIOME_LIST.map((b, i) => {
    const info = MAP_BANNERS[b.id] || { x: b.center[0], y: b.center[1], label: b.name };
    const isSel = i === selBiome;
    const text = `${clean(info.label)} · Lv.${b.recLevel}`;
    const w = Math.max(88, text.length * 6.5 + 22);
    return `<g class="waystone-pin" data-ui-interactive="1" data-act="selectBiome" data-idx="${i}" transform="translate(${info.x},${info.y})">` +
      `<rect x="${(-w / 2).toFixed(1)}" y="-10.5" width="${w.toFixed(1)}" height="21" rx="10.5" fill="${isSel ? '#3B2034' : '#FFFDF8'}" fill-opacity="0.94" stroke="${esc(b.accent)}" stroke-width="${isSel ? 2.8 : 1.8}"/>` +
      `<circle cx="${(-w / 2 + 10).toFixed(1)}" cy="0" r="3.6" fill="${esc(b.accent)}"/>` +
      `<text x="5" y="3.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="${isSel ? '#FFFDF8' : '#3B2034'}">${text}</text></g>`;
  }).join('');

  // Custom player waypoint pin + dashed guide line
  const pin = G.mapPin;
  const customPinHtml = pin
    ? `<line x1="${P.x.toFixed(1)}" y1="${P.z.toFixed(1)}" x2="${pin.x.toFixed(1)}" y2="${pin.z.toFixed(1)}" stroke="#FF4D88" stroke-width="2.5" stroke-dasharray="6 5" opacity="0.85"/>` +
      `<g transform="translate(${pin.x.toFixed(1)},${pin.z.toFixed(1)})" pointer-events="none"><circle r="13" fill="#FF4D88" fill-opacity="0.22"/><path d="M 0 -16 C 7 -16 11 -10 11 -5 C 11 3 0 13 0 13 C 0 13 -11 3 -11 -5 C -11 -10 -7 -16 0 -16 Z" fill="#FF4D88" stroke="#FFFDF8" stroke-width="2.2"/><circle cy="-6" r="3.5" fill="#FFFDF8"/></g>`
    : '';

  // Active Mission Objective pulsing beacon
  const miss = app.getCurrentMission?.();
  const mTarget = miss?.target || (miss?.x != null ? miss : null);
  const missionPinHtml = mTarget && Number.isFinite(mTarget.x) && Number.isFinite(mTarget.z)
    ? `<g transform="translate(${mTarget.x.toFixed(1)},${mTarget.z.toFixed(1)})" pointer-events="none"><circle r="18" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="5 4"/><circle r="9" fill="#FFD166" stroke="#3B2034" stroke-width="2"/><text y="4" text-anchor="middle" font-size="12" font-weight="900" fill="#3B2034">!</text></g>`
    : '';

  const deg = ((P.ang || 0) * 180 / Math.PI).toFixed(1);
  const playerPin = `<g transform="translate(${P.x.toFixed(1)},${P.z.toFixed(1)}) rotate(${deg})" pointer-events="none">` +
    `<circle r="15" fill="#FF4D88" fill-opacity="0.24" stroke="#FFFDF8" stroke-width="1.5"/>` +
    `<polygon points="0,-13 9,9 0,4 -9,9" fill="#FF4D88" stroke="#FFFDF8" stroke-width="2.4"/></g>`;

  const compass = '<g transform="translate(425,355)" pointer-events="none"><circle r="27" fill="#FFFDF8" fill-opacity="0.94" stroke="#C99363" stroke-width="2.4"/><circle r="21" fill="none" stroke="#E5B789" stroke-width="1"/><polygon points="0,-20 5,-4 -5,-4" fill="#FF5D8F"/><polygon points="0,20 5,4 -5,4" fill="#8A6E5A"/><text x="0" y="-22" text-anchor="middle" font-size="10" font-weight="900" fill="#3B2034">N</text></g>';
  const legend = '<g transform="translate(-455,368)" pointer-events="none"><rect x="0" y="0" width="435" height="30" rx="15" fill="#FFFDF8" fill-opacity="0.94" stroke="#C99363" stroke-width="2"/><polygon points="20,6 27,15 20,24 13,15" fill="#5CEAD6" stroke="#3B2034" stroke-width="1.5"/><text x="33" y="19" font-size="10.5" font-weight="800" fill="#3B2034">Waystone</text><circle cx="102" cy="15" r="5" fill="#FF5D8F" stroke="#3B2034" stroke-width="1.5"/><text x="112" y="19" font-size="10.5" font-weight="800" fill="#3B2034">Friend</text><rect x="158" y="9" width="12" height="12" rx="3" fill="#7B2CBF" stroke="#3B2034" stroke-width="1.5"/><text x="175" y="19" font-size="10.5" font-weight="800" fill="#3B2034">Cave</text><rect x="214" y="10" width="11" height="10" rx="2" fill="#FFD166" stroke="#3B2034" stroke-width="1.5"/><text x="230" y="19" font-size="10.5" font-weight="800" fill="#3B2034">Chest</text><text x="275" y="19" font-size="10.5" font-weight="800" fill="#8A5A44">· Click map to place Pin</text></g>';

  return `<svg class="world-svg" viewBox="-480 -420 960 840" role="img" aria-label="11-Biome Storybook World Map" data-act="setMapPin">` +
    (terrainUrl ? `<image href="${terrainUrl}" x="-480" y="-420" width="960" height="840" preserveAspectRatio="none"/>` : '<rect x="-480" y="-420" width="960" height="840" fill="#82D9F5"/>') +
    `<g opacity="0.22" stroke="#8A6E5A" stroke-width="1" stroke-dasharray="4 6" pointer-events="none"><line x1="-240" y1="-420" x2="-240" y2="420"/><line x1="0" y1="-420" x2="0" y2="420"/><line x1="240" y1="-420" x2="240" y2="420"/><line x1="-480" y1="-210" x2="480" y2="-210"/><line x1="-480" y1="0" x2="480" y2="0"/><line x1="-480" y1="210" x2="480" y2="210"/></g>` +
    `<rect x="-470" y="-410" width="940" height="820" rx="24" fill="none" stroke="#FFFDF8" stroke-width="3" opacity="0.85" pointer-events="none"/>` +
    `<rect x="-462" y="-402" width="924" height="804" rx="18" fill="none" stroke="#C99363" stroke-width="1.8" stroke-dasharray="10 6" opacity="0.65" pointer-events="none"/>` +
    `<g pointer-events="none">${roads}${landmarks}${chests}${caves}${sqPins}</g>` +
    `${ways}${zoneLabels}${customPinHtml}${missionPinHtml}${playerPin}${compass}${legend}</svg>`;
}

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
      .filter(x => x.d < 68)
      .map(x => `<span class="sticker-pill ${G.squishies[x.i] ? 'mint' : ''}">${clean(x.sq.name)}${G.squishies[x.i] ? ' ✓' : ''}</span>`)
      .join('') || '<span class="mini-stat">Explore &amp; Collect!</span>';
    const nearChests = GOLDEN_CHEST_SPOTS.filter(c => Math.hypot(c.x - b.center[0], c.z - b.center[1]) < 150);
    const openChests = nearChests.filter(c => G.goldenChests?.[GOLDEN_CHEST_SPOTS.indexOf(c)]).length;
    const pinDist = G.mapPin ? Math.round(Math.hypot(G.mapPin.x - P.x, G.mapPin.z - P.z)) : 0;

    const inspector = `<div class="info-tile" style="border-color:${esc(b.accent)}">` +
      `<div class="hero-title-row"><strong>${clean(b.name)}</strong><span class="sticker-pill">Lv.${b.recLevel} · ${distM}m</span></div>` +
      `<div>${clean(b.subtitle)}</div>` +
      `<div class="stat-pills-row">${nearFriends}</div>` +
      `<div class="hero-title-row"><span class="tnum">Chests Nearby: ${openChests}/${nearChests.length}</span>` +
      `${lit ? btn('waystone', `${iconSvg('waystone', { size: 15 })}<span>Fast Travel</span>`, 'mint sm', `data-idx="${selIdx}"`) : btn('pinBiome', 'Set Waypoint', 'sky sm', `data-idx="${selIdx}"`)}</div>` +
      (G.mapPin ? `<div class="hero-title-row"><span class="tnum">Waypoint Pin: ${pinDist}m</span>${btn('clearMapPin', 'Clear Pin', 'wood sm')}</div>` : '') +
      `</div>`;

    const wsButtons = BIOME_LIST.map((bm, i) => {
      const bmLit = Boolean(G.waystones?.[i]);
      const isSel = i === selIdx;
      return btn('selectBiome', `${iconSvg(bmLit ? 'waystone' : 'lock', { size: 14 })}<span>${clean(bm.name)} · Lv.${bm.recLevel}</span>`, isSel ? 'primary sm' : (bmLit ? 'mint sm' : 'sm'), `data-idx="${i}"`);
    }).join('');
    return `<div class="map-layout"><div class="map-canvas-wrap">${buildWorldSvg(ui, app)}</div><div class="waystone-list">${inspector}<strong>11-Biome Atlas (${(G.waystones || []).filter(Boolean).length}/11 Lit)</strong>${wsButtons}</div></div>`;
  }
  if (tab === 'quests') {
    const miss = app.getCurrentMission();
    const bQuests = getAllBoardQuests().map(q => {
      const st = G.boardQuests?.[q.id];
      const status = st ? (st.claimed ? 'Claimed' : (st.completed ? 'Ready to Claim' : `Active ${st.progress || 0}/${q.targetCount}`)) : 'Visit Board';
      const pinBtn = st && !st.claimed ? btn('pinQuest', G.pinnedQuest === q.id ? 'Unpin' : 'Pin', G.pinnedQuest === q.id ? 'primary sm' : 'sm', `data-qid="${esc(q.id)}"`) : '';
      return `<div class="info-tile"><div class="hero-title-row"><strong>${clean(q.title)}</strong><span class="sticker-pill">${clean(status)}</span></div><div>${clean(q.desc)}</div><div class="hero-title-row"><span class="tnum">${q.rewardPearls} Pearls / ${q.rewardTokens} Tokens</span>${pinBtn}</div></div>`;
    }).join('');
    const stories = SQUISHIES.map((sq, i) => {
      const st = !G.squishies[i] ? `Stage ${G.sqStage?.[i] || 0}` : (G.storyDone?.[i] ? 'Story Complete' : `Act ${(G.storyStep?.[i] || 0) + 1}/3`);
      return `<div class="info-tile"><div class="hero-title-row"><strong>${clean(sq.name)}</strong><span class="sticker-pill ${G.storyDone?.[i] ? 'mint' : ''}">${clean(st)}</span></div><div>${clean(sq.title)}</div></div>`;
    }).join('');
    return `<div class="info-tile"><strong>Active Mission: ${clean(miss.title)} (${clean(miss.prog)})</strong><span>${clean(miss.desc)}</span></div><strong>Notice Board Quests</strong><div class="list-card-grid">${bQuests}</div><strong>12 Sprite Stories</strong><div class="list-card-grid">${stories}</div>`;
  }
  if (tab === 'collection') {
    const ownedSet = new Set(G.gachaOwned || []);
    const gachaCards = GACHA_ITEMS.map(it =>
      `<div class="info-tile" style="opacity:${ownedSet.has(it.id) ? 1 : 0.62}"><div class="hero-title-row"><strong>${ownedSet.has(it.id) ? clean(it.name) : 'Mystery Figure'}</strong><span class="sticker-pill">${clean(it.rarity)}</span></div><div>Series ${it.series} ${it.cosReward ? `- Unlocks ${it.cosReward.cat}` : ''}</div></div>`
    ).join('');
    return `<div class="stat-pills-row"><span class="mini-stat tnum">${iconSvg('gacha', { size: 16 })}<span>Album ${ownedSet.size}/${GACHA_ITEMS.length}</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('dust', { size: 16 })}<span>Wish Dust ${G.wishDust || 0}/3</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('chest', { size: 16 })}<span>Chests ${(G.goldenChests || []).filter(Boolean).length}/10</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('cave', { size: 16 })}<span>Caves ${(G.cavesCleared || []).filter(Boolean).length}/6</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('trophy', { size: 16 })}<span>Totems ${(G.totemsCleared || []).filter(Boolean).length}/6</span></span></div>` +
      `<div class="list-card-grid">${gachaCards}</div>`;
  }
  const qLabel = app.quality.mode === 'auto' ? `Auto (${app.quality.tier})` : app.quality.mode;
  return '<div class="list-card-grid">' +
    `<div class="info-tile"><strong>Camera View Mode [V]</strong>${btn('toggleCamLock', app.cam.forwardLock ? 'Forward-Lock View: ON' : 'Free Orbit View: ON', app.cam.forwardLock ? 'mint' : 'sky')}</div>` +
    `<div class="info-tile"><strong>Graphics Quality</strong>${btn('cycleQuality', `Quality: ${clean(qLabel)}`, 'sky')}</div>` +
    `<div class="info-tile"><strong>All Audio (SFX + Music)</strong>${btn('toggleSound', SFX.muted ? 'Unmute Audio' : 'Mute Audio', SFX.muted ? 'wood' : 'mint')}</div>` +
    `<div class="info-tile"><strong>Background Music</strong>${btn('toggleMusic', SFX.musicMuted ? 'Music: OFF' : 'Music: ON', SFX.musicMuted ? 'wood' : 'mint')}</div>` +
    `<div class="info-tile"><strong>Guide Arrow &amp; Beam</strong>${btn('toggleGuide', G.guide ? 'Guide: ON' : 'Guide: OFF', G.guide ? 'mint' : 'wood')}</div>` +
    `<div class="info-tile"><strong>Adventure Feel</strong>${btn('toggleCozy', G.cozy ? 'Cozy Mode' : 'Adventure Mode', G.cozy ? 'mint' : 'primary')}</div>` +
    `<div class="info-tile"><strong>Controller</strong><span class="sticker-pill ${Input.gpConnected ? 'mint' : 'sky'}">${Input.gpConnected ? clean(Input.gpName || 'Connected') : 'Press any button on pad'}</span></div>` +
    `<div class="info-tile"><strong>Right Stick Camera Y</strong>${btn('toggleInvertCamY', Input.invertCamY ? 'Invert Y: ON' : 'Invert Y: OFF', Input.invertCamY ? 'mint' : 'wood')}</div>` +
    `<div class="info-tile"><strong>Right Stick Camera X</strong>${btn('toggleInvertCamX', Input.invertCamX ? 'Invert X: ON' : 'Invert X: OFF', Input.invertCamX ? 'mint' : 'wood')}</div>` +
    `<div class="info-tile"><strong>Save Progress</strong>${btn('saveGame', `${iconSvg('save', { size: 16 })}<span>Save Game</span>`, 'gold')}</div>` +
    `<div class="info-tile"><strong>Title Screen</strong>${btn('quitTitle', 'Save & Title Screen', 'primary')}</div></div>`;
}

function syncPause(ui, app) {
  if (Input.LB()) { ui.pauseTab = (ui.pauseTab + PAUSE_TABS.length - 1) % PAUSE_TABS.length; if (ui.focusIdx) ui.focusIdx.pause = 0; SFX.ui(false); }
  if (Input.RB()) { ui.pauseTab = (ui.pauseTab + 1) % PAUSE_TABS.length; if (ui.focusIdx) ui.focusIdx.pause = 0; SFX.ui(false); }
  if (Input.B() || Input.Start() || Input.MapKey()) { SFX.ui(true); app.state = 'play'; return; }

  const { G, P } = app;
  const pinKey = G.mapPin ? `${Math.round(G.mapPin.x)},${Math.round(G.mapPin.z)}` : '';
  const key = `${ui.pauseTab}|${ui.selectedBiome ?? 0}|${pinKey}|${Math.round(P.x)}|${Math.round(P.z)}|${Math.round((P.ang || 0) * 10)}|${G.waystones?.join('')}|${G.cavesCleared?.join('')}|${G.totemsCleared?.join('')}|${G.goldenChests?.join('')}|${G.squishies?.join('')}|${G.pinnedQuest}|${G.gachaOwned?.length}|${G.wishDust}|${app.quality.mode}|${app.quality.tier}|${SFX.muted}|${SFX.musicMuted}|${Input.gpConnected}|${Input.invertCamY}|${Input.invertCamX}|${G.guide}|${G.cozy}|${Boolean(app.cam.forwardLock)}`;
  if (ui.keys.pause !== key) {
    ui.keys.pause = key;
    const tabsHtml = PAUSE_TABS.map((tId, i) => btn('pauseTab', `${iconSvg(PAUSE_TAB_META[tId].icon, { size: 16 })}<span>${PAUSE_TAB_META[tId].label}</span>`, i === ui.pauseTab ? 'primary sm' : 'sm', `data-tab="${i}"`)).join('');
    ui.els.pause.innerHTML = [
      '<div class="nook-card nook-stitch pause-shell" data-ui-interactive="1">',
      `  <div class="hinoki-bar"><span>${iconSvg('map', { size: 20 })} Explorer Atlas &amp; Menu</span>${btn('resumePlay', 'Resume [Esc]', 'mint sm')}</div>`,
      `  <div class="pause-tabs">${tabsHtml}</div><div class="pause-body">${buildPauseBodyHtml(ui, app)}</div>`,
      '</div>'
    ].join('');
  }
  driveDomFocus(ui.els.pause, ui, 'pause', true);
}

function syncRescue(ui, app) {
  if (Input.A()) {
    SFX.ui(true);
    app.state = 'play';
    checkPostRescueMilestones(app);
    return;
  }
  const sq = app.RescueSq;
  if (!sq) return;
  const key = `${sq.id}`;
  if (ui.keys.rescue === key) return;
  ui.keys.rescue = key;
  const spec = CHAR_SPECS[`sq_${sq.id}`];
  ui.els.rescue.innerHTML = [
    '<div class="nook-card nook-stitch modal-card" data-ui-interactive="1">',
    `  <div class="hinoki-bar"><span>${iconSvg('sparkles', { size: 20 })} Squishy Sprite Rescued!</span><span class="sticker-pill mint">+12 Pearls</span></div>`,
    `  <div style="display:flex;align-items:center;gap:14px"><div class="hero-avatar" style="width:68px;height:68px">${iconSvg(speciesIconName(sq.sp), { size: 46 })}</div><div><h2>${clean(sq.name)}</h2><div><strong>${clean(sq.title)}</strong></div></div></div>`,
    `  <p>"${clean(sq.q)}"</p>`,
    spec ? `<div class="glam-perk-banner"><span><strong>Playable Friend Unlocked!</strong> ${clean(spec.perkName)}: ${clean(spec.perkDesc)}</span></div>` : '',
    `  ${btn('rescueOk', `${iconSvg('gamepadA', { size: 18 })}<span>Hooray! [Space / A]</span>`, 'mint')}`,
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
    '<div class="nook-card nook-stitch dialog-dock" data-ui-interactive="1" data-act="dialogNext">',
    `  <div class="dialog-plaque">${iconSvg('paw', { size: 16 })}<span>${clean(dlg.speaker)} - ${clean(dlg.role)}</span></div>`,
    `  <div class="dialog-text">${clean(dlg.text.slice(0, shownCount))}</div>`,
    `  <div class="dialog-foot">${btn('dialogNext', `${iconSvg('gamepadA', { size: 16 })}<span>${shownCount >= dlg.text.length ? 'Next' : 'Reveal'}</span>`, 'mint sm')}</div>`,
    '</div>'
  ].join('');
}

function syncBoardModal(ui, app) {
  const modal = app.Quests?.boardModal;
  ui.els.board.classList.toggle('is-hidden', !modal);
  if (!modal) return;
  if (Input.B() || Input.Start()) { modal.close?.() || app.Quests?.closeBoardModal?.(app); return; }
  const key = `${modal.boardId}|${JSON.stringify(modal.quests || [])}|${app.G.pinnedQuest}`;
  if (ui.keys.board !== key) {
    ui.keys.board = key;
    const cards = (modal.quests || []).map(q => {
      const st = app.G.boardQuests?.[q.id];
      const ready = Boolean(st?.completed && !st?.claimed);
      const claimed = Boolean(st?.claimed);
      const active = Boolean(st && !claimed);
      let actBtn = '<span class="sticker-pill mint">Completed</span>';
      if (!st) actBtn = btn('boardAccept', 'Accept Quest', 'primary sm', `data-qid="${esc(q.id)}"`);
      else if (ready) actBtn = btn('boardClaim', 'Claim Reward', 'mint sm', `data-qid="${esc(q.id)}"`);
      else if (active) actBtn = btn('pinQuest', app.G.pinnedQuest === q.id ? 'Unpin' : 'Pin Quest', app.G.pinnedQuest === q.id ? 'gold sm' : 'sm', `data-qid="${esc(q.id)}"`);
      const progTxt = active ? `${st.progress || 0}/${q.targetCount}` : (claimed ? 'Done' : `0/${q.targetCount}`);
      return `<div class="info-tile"><div class="hero-title-row"><strong>${clean(q.title)}</strong><span class="sticker-pill tnum">${progTxt}</span></div><div>${clean(q.desc)}</div><div class="hero-title-row"><span class="tnum">${q.rewardPearls} Pearls / ${q.rewardTokens} Tokens / ${q.rewardXp} XP</span>${actBtn}</div></div>`;
    }).join('');

    ui.els.board.innerHTML = [
      '<div class="nook-card nook-stitch modal-card" data-ui-interactive="1">',
      `  <div class="hinoki-bar"><span>${iconSvg('questBang', { size: 20 })} ${clean(modal.title || 'Quest Notice Board')}</span>${btn('boardClose', 'Close [Esc]', 'wood sm')}</div>`,
      `  <div class="list-card-grid">${cards}</div>`,
      '</div>'
    ].join('');
  }
  driveDomFocus(ui.els.board, ui, 'board', false);
}

function buildArcadeBody(ui, ov, app) {
  if (ov.type === 'gacha') {
    const dust = Number(app.G.wishDust) || 0;
    return `<div class="stat-pills-row"><span class="mini-stat tnum">${iconSvg('token', { size: 16 })}<span>${app.G.tokens || 0} Tokens</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('pearl', { size: 16 })}<span>${app.G.pearls} Pearls</span></span>` +
      `<span class="mini-stat tnum">${iconSvg('dust', { size: 16 })}<span>Wish Dust ${dust}/3</span></span></div>` +
      (dust >= 3 ? '<span class="sticker-pill">Golden Wish Capsule Guaranteed Next Pull!</span>' : '') +
      `<div class="preset-row">${btn('gachaSpin', 'Pull (1 Token)', 'gold', 'data-cur="token"')}${btn('gachaSpin', 'Pull (12 Pearls)', 'primary', 'data-cur="pearls"')}</div>`;
  }
  if (ov.type === 'clamshell') {
    return `<div class="preset-row">${[0, 1, 2].map(i => btn('clamPick', `${iconSvg('clam', { size: 22 })}<span>Shell ${i + 1}</span>`, 'sky', `data-idx="${i}"`)).join('')}</div>`;
  }
  if (ov.type === 'wheel') {
    const pwr = clamp(Number(ov.power ?? ui.wheelPower) || 0.25, 0, 1);
    return `<div class="power-meter"><div class="power-fill" style="width:${Math.round(pwr * 100)}%"></div></div>` +
      `<div class="preset-row">${btn('wheelHold', `${iconSvg('wheel', { size: 18 })}<span>Hold &amp; Release to Spin!</span>`, 'primary')}</div>`;
  }
  if (ov.type === 'choir') {
    return `<div class="preset-row">${['C5', 'D5', 'E5', 'G5', 'A5'].map((n, i) => btn('choirNote', `${iconSvg('sparkles', { size: 16 })}<span>${n}</span>`, 'sky', `data-idx="${i}"`)).join('')}</div>`;
  }
  if (ov.type === 'toybox') {
    const unlocked = new Set(app.G.toysUnlocked || []);
    const activeSet = new Set(ov.activeToys || []);
    return `<div class="list-card-grid">${SPA_TOY_DEFS.map(t => {
      const actBtn = unlocked.has(t.id)
        ? btn('toyToggle', activeSet.has(t.id) ? 'Put Away' : 'Deploy in Spa', activeSet.has(t.id) ? 'wood sm' : 'mint sm', `data-tid="${esc(t.id)}"`)
        : btn('toyUnlock', `Unlock (${t.costPearls} Pearls)`, 'gold sm', `data-tid="${esc(t.id)}"`);
      return `<div class="info-tile"><strong>${iconSvg('toy', { size: 16 })} ${clean(t.name)}</strong><span>${clean(t.desc)}</span>${actBtn}</div>`;
    }).join('')}</div>`;
  }
  if (Array.isArray(ov.options)) {
    return `<div class="preset-row">${ov.options.map((o, i) => btn('arcadeOpt', clean(o.label || o.name || `Option ${i + 1}`), 'primary sm', `data-idx="${i}"`)).join('')}</div>`;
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

  const key = `${ov.type}|${ov.phase || ov.state || ''}|${ov.title || ''}|${ov.prompt || ''}|${JSON.stringify(ov.result || null)}|${JSON.stringify(ov.options || [])}|${app.G.pearls}|${app.G.tokens}|${app.G.wishDust}|${JSON.stringify(app.G.toysUnlocked)}`;
  if (ui.keys.arcade !== key) {
    ui.keys.arcade = key;

    const res = ov.result;
    const resHtml = res ? `<div class="glam-perk-banner"><span><strong>${clean(res.title || res.name || 'Prize!')}</strong>${(res.sub || res.desc || res.rewardText) ? ` - ${clean(res.sub || res.desc || res.rewardText)}` : ''}</span><span class="sticker-pill mint">${clean(res.badge || 'Reward')}</span></div>` : '';
    ui.els.arcade.innerHTML = [
      '<div class="nook-card nook-stitch modal-card" data-ui-interactive="1">',
      `  <div class="hinoki-bar"><span>${clean(ov.title || 'Sparkle Arcade')}</span>${btn('arcadeClose', 'Close [Esc]', 'wood sm')}</div>`,
      ov.prompt ? `<p>${clean(ov.prompt)}</p>` : '',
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
    if (!el || el.classList?.contains('is-hidden')) return;
    if (el.nodeType === 3) {
      const s = stripEmoji(el.nodeValue);
      if (s) texts.push(s);
      return;
    }
    if (el.nodeType !== 1) return;
    for (const child of el.childNodes) walk(child);
  };
  for (const child of ui.els.root.children) walk(child);
  window.__hudTexts = texts;
}

function bindActions(ui, app) {
  const actions = {
    titleChoose: (d) => chooseTitle(Number(d.idx) || 0, app),
    cycleQuality: () => cycleQuality(app),
    toggleSound: () => { SFX.toggle(); },
    toggleMusic: () => { SFX.toggleMusic(); },
    toggleInvertCamY: () => { Input.toggleInvertCamY(); SFX.ui(true); },
    toggleInvertCamX: () => { Input.toggleInvertCamX(); SFX.ui(true); },
    toggleCamLock: () => { SFX.ui(true); toggleCameraLock(app); },
    eatSnack: () => { eatSnack(app); },
    drinkBeverage: () => { drinkBeverage(app); },
    toggleFull: () => toggleFullscreen(),
    namePreset: (d) => { app.G.name = d.preset || 'Mochi'; SFX.ui(false); const inp = ui.els.name.querySelector('.name-input'); if (inp) inp.value = app.G.name; },
    nameStamp: (d) => pressStamp(ui, app, d.stamp || ''),
    finishName: () => finishName(ui, app),
    nameBack: () => { SFX.ui(true); app.state = 'title'; },
    diffPick: (d) => { ui.diffIdx = Number(d.idx) || 0; startAdventure(ui, app); },
    diffStart: () => startAdventure(ui, app),
    openGlam: () => { SFX.glam(); app.state = 'glam'; },
    openPause: () => { SFX.ui(true); app.state = 'pause'; },
    glamTab: (d) => setGlamTab(ui, app, Number(d.tab) || 0),
    glamPick: (d) => { ui.glamIdx = Number(d.idx) || 0; applyGlamItem(ui, app, ui.glamTab, ui.glamIdx); },
    glamZoom: () => { app.cam.faceZoom = !app.cam.faceZoom; SFX.ui(false); },
    glamClose: () => closeGlam(ui, app),
    pauseTab: (d) => { ui.pauseTab = Number(d.tab) || 0; SFX.ui(false); },
    resumePlay: () => { SFX.ui(true); app.state = 'play'; },
    waystone: (d) => triggerFastTravel(ui, app, Number(d.idx) || 0),
    selectBiome: (d) => { ui.selectedBiome = Number(d.idx) || 0; SFX.ui(false); },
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
      const wx = clamp(-480 + ((e.clientX - r.left) / r.width) * 960, -460, 460);
      const wz = clamp(-420 + ((e.clientY - r.top) / r.height) * 840, -400, 400);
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
    mgQuit: () => { app.Arcade?.quitMinigame?.(); app.Challenges?.quitTrial?.(); SFX.ui(true); }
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
  clearHiddenPanels(_ui, st, app);

  if (st === 'title') syncTitle(_ui, app);
  else if (st === 'name') syncName(_ui, app);
  else if (st === 'diff') syncDiff(_ui, app);
  else if (st === 'glam') syncGlam(_ui, app);
  else if (st === 'pause') syncPause(_ui, app);
  else if (st === 'rescue') syncRescue(_ui, app);

  if (st === 'play' || st === 'arcade') {
    syncHudHeroAndMission(_ui, dt, app);
    syncHudControlsAndMg(_ui, app);
    syncMilestonesAndToasts(_ui, dt, app);
    syncWorldLabels(_ui, app);
    if (st === 'play' && !app.Dialog && !app.Quests?.boardModal && !app.Arcade?.overlay && Input.MapKey()) {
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
    hoverIdx: -1,
    pauseTab: 0,
    lastBiome: '',
    biomeBannerT: 0,
    toasts: [],
    toastSeq: 0,
    wheelCharging: false,
    wheelPower: 0.5,
    wheelDownT: 0,
    previewEq: null,
    snap: { init: false, level: 1, goldenKey: false, waystones: [], caves: [] }
  };
  buildTouchDom(ui);
  bindActions(ui, app);
  _ui = ui;
  app.UI = {
    sync: syncUI,
    toast: (item) => pushToast(ui, item),
    openPauseTab: (idx = 0) => { ui.pauseTab = idx; Input.end(); SFX.ui(true); app.state = 'pause'; },
    glamTab: 'friends',
    previewEq: null
  };
  return app.UI;
}
