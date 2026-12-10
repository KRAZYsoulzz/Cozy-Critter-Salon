// Main orchestrator for Lilah's Magic Sand & Air Studio.
import { BG_THEMES, MAT, MAT_TOOLS, MODES, addStars, emitState, onStateChange, pushUndoSnapshot, state } from './state.js';
import { rgbToHex } from './color/palettes.js';
import { ColorEngine } from './color/color-engine.js';
import { SandGrid } from './engine/sand-grid.js';
import { stepSimulation } from './engine/sand-physics.js';
import { SandRenderer } from './engine/sand-renderer.js';
import { BottleRenderer } from './engine/bottle-renderer.js';
import { applyBottleMask, createCustomerOrder, getBottleProgress, scoreBottleOrder } from './engine/bottle-masks.js';
import { VisionTracker } from './tracking/vision-tracker.js';
import { GestureTracker } from './tracking/gestures.js';
import { extractHeadAnchors, updateBodyColliders } from './tracking/body-colliders.js';
import { AirCanvas } from './pictionary/air-canvas.js';
import { PartyGame } from './pictionary/party-game.js';
import { SoundEngine } from './audio/sound-engine.js';
import { saveArtwork, saveBottle, triggerPngDownload } from './storage/gallery-db.js';
import { BullseyePicker } from './ui/bullseye-picker.js';
import { HudControls } from './ui/hud-controls.js';
import { ModalManager } from './ui/modals.js';

const stageEl = document.getElementById('stage-stack');
const videoEl = document.getElementById('webcam-video');
const bottleBackCanvas = document.getElementById('bottle-back-canvas');
const sandCanvas = document.getElementById('sand-canvas');
const bottleFrontCanvas = document.getElementById('bottle-front-canvas');
const airCanvasEl = document.getElementById('air-canvas');
const hudCanvas = document.getElementById('hud-canvas');

const grid = new SandGrid();
const colorEngine = new ColorEngine();
const renderer = new SandRenderer(sandCanvas, hudCanvas);
const bottleRenderer = new BottleRenderer(bottleBackCanvas, bottleFrontCanvas);
const airCanvas = new AirCanvas(airCanvasEl);
const visionTracker = new VisionTracker(videoEl);
const gestureTracker = new GestureTracker();
const partyGame = new PartyGame();
const soundEngine = new SoundEngine();

const mouseState = { down: false, nx: 0.5, ny: 0.25, prevGx: null, prevGy: null, active: false };
const prevHandGrid = new Map();
let bottleMeta = null;
let currentOrder = null;
let tick = 0;
let lastFrameMs = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;
let lastUndoPushMs = 0;
let toastTimer = null;

function showToast(msg, actionLabel, onAction) {
  const box = document.getElementById('toast-banner');
  const textEl = document.getElementById('toast-text');
  const btnEl = document.getElementById('toast-action');
  textEl.textContent = msg;
  btnEl.classList.toggle('hidden', !actionLabel);
  btnEl.textContent = actionLabel || '';
  btnEl.onclick = () => {
    box.classList.add('hidden');
    if (onAction) onAction();
  };
  box.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add('hidden'), 4500);
}

function syncCanvasSize() {
  const rect = stageEl.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect.width || window.innerWidth));
  const h = Math.max(240, Math.round(rect.height || (window.innerHeight - 52)));
  [bottleBackCanvas, sandCanvas, bottleFrontCanvas, airCanvasEl, hudCanvas].forEach((c) => {
    c.width = w;
    c.height = h;
  });
  let gw = Math.max(180, Math.floor(w / state.cellScale));
  let gh = Math.max(135, Math.floor(h / state.cellScale));
  if (gw * gh > 320_000) {
    const ratio = Math.sqrt(320_000 / (gw * gh));
    gw = Math.floor(gw * ratio);
    gh = Math.floor(gh * ratio);
  }
  if (grid.w !== gw || grid.h !== gh) {
    grid.resize(gw, gh);
    if (state.mode === MODES.BOTTLES) bottleMeta = applyBottleMask(grid, state.bottleId);
  }
}

function resetBottleScene(withOrder) {
  state.bottleCorked = false;
  bottleRenderer.corkAnim = 0;
  bottleMeta = applyBottleMask(grid, state.bottleId);
  currentOrder = withOrder ? createCustomerOrder(state.bottleId) : null;
  const labelEl = document.getElementById('bottle-order-label');
  const bandsEl = document.getElementById('bottle-order-bands');
  if (currentOrder) {
    labelEl.textContent = `${currentOrder.customer}: ${currentOrder.presetName}`;
    bandsEl.innerHTML = currentOrder.bands.map((c) => `<i style="background:${c}"></i>`).join('');
  } else {
    labelEl.textContent = 'Free Bottle Mode';
    bandsEl.innerHTML = '';
  }
  document.getElementById('bottle-fill-pct').textContent = '0%';
  hud.sync();
}

const actions = {
  openTitle() {
    state.screen = 'title';
    modals.closeAll();
    modals.showTitle(true);
    hud.sync();
  },
  async enterMode(mode) {
    state.screen = 'play';
    state.mode = mode;
    state.material = MAT.SAND;
    state.autoFlow = false;
    modals.showTitle(false);
    modals.closeAll();
    airCanvas.clear();
    state.bodyCollidersOn = mode === MODES.BODY;
    state.skyWaterfallOn = mode === MODES.BODY;
    if (mode === MODES.BOTTLES) resetBottleScene(true);
    else grid.clearAll();
    if (mode === MODES.BODY || mode === MODES.PICTIONARY) {
      await ensureCameraOrDemo(true);
    } else if (state.cameraEnabled || state.cameraDemo || state.bgTheme === 'camera') {
      state.cameraEnabled = false;
      state.cameraDemo = false;
      state.handStatus = 'idle';
      visionTracker.stopCamera();
      videoEl.classList.remove('live');
      if (state.bgTheme === 'camera') state.bgTheme = 'cream';
    }
    if (mode === MODES.PICTIONARY) modals.showOverlay('modal-pic-setup');
    hud.sync();
  },
  selectBottle(id) {
    state.bottleId = id;
    resetBottleScene(Boolean(currentOrder));
  },
  toggleBottleOrder() {
    resetBottleScene(true);
    soundEngine.playSparkle();
  },
  nextBottleOrder() { resetBottleScene(true); },
  async corkBottle() {
    if (state.mode !== MODES.BOTTLES) return;
    state.bottleCorked = true;
    bottleRenderer.corkAnim = 1;
    soundEngine.playCorkPop();
    const res = scoreBottleOrder(grid, currentOrder);
    addStars(res.stars);
    renderer.renderSand(grid, state, tick);
    bottleRenderer.render(state, currentOrder, res.fillPct / 100, tick);
    const snapUrl = compositeCanvasPng(false);
    await saveBottle({
      bottleId: state.bottleId,
      customer: currentOrder?.customer || 'Free Design',
      stars: res.stars,
      pngUrl: snapUrl
    });
    modals.showBottleWin(res, currentOrder);
    hud.sync();
  },
  async toggleCamera() {
    if (state.cameraEnabled) {
      state.cameraEnabled = false;
      state.cameraDemo = false;
      state.handStatus = 'idle';
      visionTracker.stopCamera();
      videoEl.classList.remove('live');
      if (state.bgTheme === 'camera') state.bgTheme = 'cream';
      hud.sync();
      return;
    }
    state.autoFlow = false;
    await ensureCameraOrDemo(false);
  },
  toggleDemoHands() {
    state.cameraDemo = !state.cameraDemo;
    state.autoFlow = false;
    if (state.cameraDemo && state.mode === MODES.BODY) state.bodyCollidersOn = true;
    hud.sync();
  },
  undo() {
    const snap = state.undoStack.pop();
    if (!snap) return;
    state.redoStack.push(grid.captureSnapshot());
    grid.restoreSnapshot(snap);
    hud.sync();
  },
  redo() {
    const snap = state.redoStack.pop();
    if (!snap) return;
    state.undoStack.push(grid.captureSnapshot());
    grid.restoreSnapshot(snap);
    hud.sync();
  },
  clearCanvas() {
    pushUndoSnapshot(grid.captureSnapshot());
    if (state.mode === MODES.BOTTLES) grid.clearDynamic();
    else grid.clearAll();
    airCanvas.clear();
    state.timelapseFrames = [];
    hud.sync();
  },
  async saveArt() {
    const pngUrl = compositeCanvasPng(state.cameraEnabled);
    await saveArtwork({
      title: state.mode === MODES.BOTTLES ? `${state.bottleId} Bottle` : 'Magic Sand Art',
      artist: 'Lilah',
      pngUrl,
      timelapse: state.timelapseFrames,
      gridData: { w: grid.w, h: grid.h, type: new Uint8Array(grid.type), color: new Uint32Array(grid.color) }
    });
    soundEngine.playCelebrate();
    showToast('Saved to Lilah\'s Art Museum! 🖼️');
  },
  loadSavedArtwork(item) {
    if (item.gridData && item.gridData.w === grid.w && item.gridData.h === grid.h) {
      grid.restoreSnapshot(item.gridData);
      showToast(`Loaded "${item.title}"!`);
    } else {
      showToast('Canvas size changed — saved PNG opened in Gallery.');
    }
  },
  openGallery() { modals.openGallery(); },
  cycleResolution() {
    const order = [2, 3, 4];
    state.cellScale = order[(order.indexOf(state.cellScale) + 1) % order.length];
    syncCanvasSize();
    hud.sync();
  },
  openPicSetup() { modals.showOverlay('modal-pic-setup'); },
  startPictionaryMatch(cfg) {
    partyGame.startMatch(cfg, state.customClues);
    airCanvas.clear();
    grid.clearAll();
    modals.showPicReady(partyGame);
    syncPictionaryHud();
  },
  revealClue() {
    partyGame.revealAndSpeak(state.soundMuted);
    modals.showPicReady(partyGame);
  },
  swapClue() {
    partyGame.nextClueFromDeck(state.customClues);
    partyGame.revealAndSpeak(state.soundMuted);
    modals.showPicReady(partyGame);
  },
  speakClue() { partyGame.revealAndSpeak(state.soundMuted); },
  beginPictionaryTurn() {
    modals.closeAll();
    airCanvas.clear();
    partyGame.beginDrawing();
    syncPictionaryHud();
  },
  peekBlind() { partyGame.peekTimer = 2.0; },
  picUndoStroke() { airCanvas.undoLastStroke(); },
  setPicHintVisible(vis) {
    const el = document.getElementById('pic-hint-pill');
    const c = partyGame.currentClue;
    if (!vis || !c || partyGame.phase !== 'drawing') {
      el.classList.add('hidden');
      return;
    }
    el.textContent = `🤫 ${c.emoji} ${c.word}`;
    el.classList.remove('hidden');
  },
  picGotIt() {
    const snap = partyGame.capturePolaroid(videoEl, sandCanvas, airCanvasEl, state.cameraEnabled);
    const res = partyGame.markGotIt(snap);
    if (res.points <= 0) return;
    const heads = extractHeadAnchors(visionTracker.lastResult.poses);
    const spawned = airCanvas.sandifyIntoGrid(grid, heads[0] || null);
    airCanvas.spawnCelebrateBurst();
    addStars(res.points);
    soundEngine.playCelebrate();
    showToast(`GOT IT! +${res.points} ⭐ (${spawned} sparkle grains!)`);
    syncPictionaryHud();
    hud.sync();
  },
  picPass() {
    const next = partyGame.passClue();
    if (next) showToast(`Next Clue: ${next.emoji} ${next.word}`);
    syncPictionaryHud();
  },
  picSandify() {
    const heads = extractHeadAnchors(visionTracker.lastResult.poses);
    const n = airCanvas.sandifyIntoGrid(grid, heads[0] || null);
    soundEngine.playSparkle();
    showToast(`💥 Sand-ified ${n} grains!`);
  },
  async downloadPolaroidStrip() {
    const url = await partyGame.exportPolaroidStrip();
    if (url) triggerPngDownload(url, `lilah-pictionary-strip-${Date.now()}.png`);
  }
};

const picker = new BullseyePicker(state, colorEngine, soundEngine, () => videoEl);
const hud = new HudControls(state, actions);
const modals = new ModalManager(state, actions);

async function ensureCameraOrDemo(quiet) {
  const res = await visionTracker.startCamera();
  if (res.ok) {
    state.cameraEnabled = true;
    state.cameraDemo = false;
    state.autoFlow = false;
    videoEl.classList.add('live');
    if (state.bgTheme !== 'camera') state.bgTheme = 'camera';
    hud.sync();
    return true;
  }
  if (!quiet) {
    showToast('Camera unavailable — try Demo Magic Hands!', '🤖 Try Demo', () => {
      state.cameraDemo = true;
      hud.sync();
    });
  }
  return false;
}

function compositeCanvasPng(includeVideo) {
  const c = document.createElement('canvas');
  c.width = sandCanvas.width;
  c.height = sandCanvas.height;
  const ctx = c.getContext('2d');
  const theme = BG_THEMES.find((t) => t.id === state.bgTheme) || BG_THEMES[0];
  ctx.fillStyle = theme.id === 'camera' ? '#141126' : theme.hex;
  ctx.fillRect(0, 0, c.width, c.height);
  if (includeVideo && videoEl.readyState >= 2) {
    ctx.save();
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoEl, 0, 0, c.width, c.height);
    ctx.restore();
  }
  if (state.mode === MODES.BOTTLES) ctx.drawImage(bottleBackCanvas, 0, 0);
  ctx.drawImage(sandCanvas, 0, 0);
  if (state.mode === MODES.BOTTLES) ctx.drawImage(bottleFrontCanvas, 0, 0);
  ctx.drawImage(airCanvasEl, 0, 0);
  return c.toDataURL('image/png');
}

function syncPictionaryHud() {
  const t = partyGame.currentTeam();
  document.getElementById('pic-team-pill').textContent = `${t.icon} ${t.name}: ${t.score}`;
  document.getElementById('pic-timer-pill').textContent = `⏱️ ${Math.ceil(partyGame.timeLeft)}s`;
  document.getElementById('pic-wild-badge').classList.toggle('hidden', !partyGame.wildStreak);
}

function getAirButtons() {
  if (!state.cameraEnabled && !state.cameraDemo && !visionTracker.syntheticQueue) return [];
  if (state.mode === MODES.PICTIONARY && partyGame.phase === 'drawing') {
    return [
      { id: 'air-gotit', nx: 0.91, ny: 0.28, icon: '✅', label: 'GOT IT', onTrigger: actions.picGotIt },
      { id: 'air-pass', nx: 0.09, ny: 0.28, icon: '⏭️', label: 'PASS', onTrigger: actions.picPass },
      { id: 'air-sandify', nx: 0.91, ny: 0.72, icon: '💥', label: 'SAND-IFY', onTrigger: actions.picSandify }
    ];
  }
  return [
    { id: 'air-color', nx: 0.16, ny: 0.28, icon: '🎲', label: 'COLOR', onTrigger: () => picker.randomizeColors() },
    { id: 'air-clear', nx: 0.91, ny: 0.28, icon: '🧹', label: 'CLEAR', onTrigger: actions.clearCanvas }
  ];
}

function applyPourOrAirBrush(id, nx, ny, prevPos, headAnchor) {
  const gx = Math.max(0, Math.min(grid.w - 1, (nx * grid.w) | 0));
  const gy = Math.max(0, Math.min(grid.h - 1, (ny * grid.h) | 0));
  if (state.mode === MODES.PICTIONARY && state.pictionaryBrush !== 'sand') {
    if (partyGame.phase !== 'drawing' && state.screen === 'play') return;
    const hex = rgbToHex(...colorEngine.lastPreviewRgb);
    airCanvas.startOrExtendStroke(id, nx, ny, {
      brush: state.pictionaryBrush,
      colorHex: hex,
      widthPx: state.streamRadius * 1.6,
      pinned: state.pictionaryPinToHead,
      headAnchor
    });
    return;
  }
  const px = prevPos ? prevPos.x : gx;
  const py = prevPos ? prevPos.y : gy;
  grid.pourSegment(px, py, gx, gy, state.streamRadius, state.material, state, colorEngine);
  return { x: gx, y: gy };
}

function bindInputEvents() {
  const toNorm = (e) => {
    const r = hudCanvas.getBoundingClientRect();
    return {
      nx: Math.max(0, Math.min(0.999, (e.clientX - r.left) / Math.max(1, r.width))),
      ny: Math.max(0, Math.min(0.999, (e.clientY - r.top) / Math.max(1, r.height)))
    };
  };
  hudCanvas.addEventListener('pointerdown', (e) => {
    soundEngine.unlock();
    if (state.paletteOpen) picker.setOpen(false);
    const { nx, ny } = toNorm(e);
    mouseState.down = true;
    mouseState.active = true;
    mouseState.nx = nx;
    mouseState.ny = ny;
    mouseState.prevGx = (nx * grid.w) | 0;
    mouseState.prevGy = (ny * grid.h) | 0;
    const now = performance.now();
    if (!state.autoFlow && now - lastUndoPushMs > 400) {
      pushUndoSnapshot(grid.captureSnapshot());
      lastUndoPushMs = now;
    }
    hud.sync();
  });

  hudCanvas.addEventListener('pointermove', (e) => {
    const { nx, ny } = toNorm(e);
    mouseState.active = true;
    mouseState.nx = nx;
    mouseState.ny = ny;
  });

  const endMouse = () => {
    mouseState.down = false;
    mouseState.prevGx = null;
    mouseState.prevGy = null;
    airCanvas.endStroke('mouse');
  };
  hudCanvas.addEventListener('pointerleave', () => {
    mouseState.active = false;
    if (!mouseState.down) endMouse();
  });
  window.addEventListener('pointerup', endMouse);
  window.addEventListener('pointercancel', endMouse);
  hudCanvas.addEventListener('dblclick', () => {
    if (state.mode === MODES.PICTIONARY) return;
    state.autoFlow = !state.autoFlow;
    hud.sync();
  });
  window.addEventListener('keydown', handleKeyDown);
}

function handleKeyDown(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Backquote') {
    state.debugHudOn = !state.debugHudOn;
    document.getElementById('debug-hud').classList.toggle('hidden', !state.debugHudOn);
  } else if (e.key === 'c' || e.key === 'C') picker.toggleDrawer();
  else if (e.key === 'r' || e.key === 'R') picker.randomizeColors();
  else if (e.code === 'Space') {
    e.preventDefault();
    if (state.mode === MODES.PICTIONARY && partyGame.phase === 'drawing') actions.picGotIt();
    else { state.autoFlow = !state.autoFlow; hud.sync(); }
  } else if (e.key === 'z' || e.key === 'Z') actions.undo();
  else if (e.key === 'y' || e.key === 'Y') actions.redo();
  else if (e.key >= '1' && e.key <= '8') {
    const tool = MAT_TOOLS[Number(e.key) - 1];
    if (tool) { state.material = tool.id; hud.sync(); }
  }
}

function updateHandStatus(pointers) {
  const next = pointers.some((p) => p.pouring)
    ? 'pointing'
    : pointers.length > 0 ? 'resting' : 'idle';
  if (next !== state.handStatus) {
    state.handStatus = next;
    hud.syncCameraStatus();
  }
}

function stepFrame(dtMs, nowMs) {
  tick++;
  const dtSec = Math.min(0.05, dtMs * 0.001);
  colorEngine.advance(dtSec, state);
  if (state.colorMode === 'shifter' || state.colorStack.length > 1) picker.renderBullseye();

  const trackingNeeded = state.cameraEnabled || state.cameraDemo || Boolean(visionTracker.syntheticQueue);
  const needPoses = state.bodyCollidersOn || (state.mode === MODES.PICTIONARY && state.pictionaryPinToHead);
  const rawTrack = trackingNeeded ? visionTracker.detectFrame(nowMs, state.cameraDemo, needPoses, dtMs) : { pointers: [], poses: [] };
  const pointers = gestureTracker.evaluatePointers(rawTrack.pointers, state.gestureMode, dtMs, () => picker.randomizeColors());
  updateHandStatus(pointers);
  const airButtons = getAirButtons();
  gestureTracker.updateAirButtons(airButtons, pointers, hudCanvas.width, hudCanvas.height, dtMs);

  if (state.bodyCollidersOn) updateBodyColliders(grid, rawTrack.poses);
  else grid.clearBodyMask();

  const headAnchor = extractHeadAnchors(rawTrack.poses)[0] || null;
  driveFramePouring(pointers, headAnchor);
  const stats = stepSimulation(grid, state, tick);
  const fillRatio = updateModeTick(dtSec, stats);
  renderAll(dtSec, pointers, airButtons, headAnchor, rawTrack.poses, fillRatio);
  updateTelemetry(dtMs, rawTrack, pointers);
}

function driveFramePouring(pointers, headAnchor) {
  if (state.screen === 'title') {
    const tx = 0.5 + Math.sin(tick * 0.025) * 0.34;
    grid.pourDisc((tx * grid.w) | 0, 8, 5, MAT.SAND, state, colorEngine);
    return;
  }
  if (state.mode === MODES.BODY && state.skyWaterfallOn) {
    const skyY = Math.round(grid.h * 0.22);
    for (let k = 0; k < 4; k++) {
      const rx = Math.floor(((k + 0.5) / 4 + Math.sin(tick * 0.03 + k) * 0.08) * grid.w);
      grid.pourDisc(rx, skyY, 3, MAT.SAND, state, colorEngine);
    }
  }
  if (mouseState.down || (state.autoFlow && mouseState.active)) {
    const prev = mouseState.prevGx !== null ? { x: mouseState.prevGx, y: mouseState.prevGy } : null;
    const next = applyPourOrAirBrush('mouse', mouseState.nx, mouseState.ny, prev, headAnchor);
    if (next) { mouseState.prevGx = next.x; mouseState.prevGy = next.y; }
  }
  for (const p of pointers) {
    if (p.pouring && !p.hoveringAirBtn) {
      const next = applyPourOrAirBrush(p.id, p.x, p.y, prevHandGrid.get(p.id), headAnchor);
      if (next) prevHandGrid.set(p.id, next);
    } else {
      prevHandGrid.delete(p.id);
      airCanvas.endStroke(p.id);
    }
  }
}

function updateModeTick(dtSec, stats) {
  const activeX = mouseState.down ? mouseState.nx : 0.5;
  soundEngine.updateSandSound(stats, state.material, activeX, state.soundMuted);
  let fillRatio = 0;
  if (state.mode === MODES.BOTTLES) {
    const prog = getBottleProgress(grid);
    fillRatio = prog.fillRatio;
    if (tick % 8 === 0) {
      document.getElementById('bottle-fill-pct').textContent = `${Math.round(fillRatio * 100)}%`;
    }
  }
  if (state.mode === MODES.PICTIONARY && partyGame.phase === 'drawing') {
    const ended = partyGame.tick(dtSec);
    syncPictionaryHud();
    if (ended) {
      if (partyGame.phase === 'summary') modals.showPicSummary(partyGame);
      else modals.showPicReady(partyGame);
    }
  }
  if ((stats.falling > 25) && tick % 45 === 0 && state.timelapseFrames.length < 24) {
    state.timelapseFrames.push(sandCanvas.toDataURL('image/png'));
  }
  return fillRatio;
}

function renderAll(dtSec, pointers, airButtons, headAnchor, poses, fillRatio) {
  const theme = BG_THEMES.find((t) => t.id === state.bgTheme) || BG_THEMES[0];
  stageEl.style.backgroundColor = (state.cameraEnabled || state.bgTheme === 'camera') ? '#141126' : theme.hex;
  renderer.renderSand(grid, state, tick);
  bottleRenderer.render(state, currentOrder, fillRatio, tick);
  const blindHide = state.mode === MODES.PICTIONARY && state.pictionaryBlindMode && partyGame.phase === 'drawing' && partyGame.peekTimer <= 0;
  airCanvas.render(dtSec, headAnchor, blindHide);
  const allCursors = mouseState.active
    ? [...pointers, { id: 'mouse', x: mouseState.nx, y: mouseState.ny, pouring: mouseState.down, peaceProgress: 0 }]
    : pointers;
  renderer.renderOverlay(renderer.hudCtx, {
    w: hudCanvas.width,
    h: hudCanvas.height,
    state,
    pointers: allCursors,
    airButtons,
    poses,
    activeHex: rgbToHex(...colorEngine.lastPreviewRgb),
    tick
  });
}

function updateTelemetry(dtMs, rawTrack, pointers) {
  fpsAcc += dtMs;
  fpsFrames++;
  if (fpsAcc >= 400) {
    state.fps = Math.round((fpsFrames * 1000) / fpsAcc);
    state.grainCount = grid.grainCount;
    fpsAcc = 0;
    fpsFrames = 0;
  }
  if (!state.debugHudOn) return;
  document.getElementById('debug-hud').textContent =
    `FPS: ${state.fps} | Grid: ${grid.w}x${grid.h} | Grains: ${grid.grainCount}\n` +
    `Track: ${rawTrack.status || 'idle'} | Hand: ${state.handStatus} | Hands: ${pointers.length}`;
}

function mainLoop(now) {
  const dt = now - lastFrameMs;
  lastFrameMs = now;
  stepFrame(dt, now);
  requestAnimationFrame(mainLoop);
}

onStateChange(() => hud.sync());
window.addEventListener('resize', syncCanvasSize);
syncCanvasSize();
bindInputEvents();
modals.showTitle(true);
hud.sync();
requestAnimationFrame(mainLoop);

// Expose deterministic QA bridge for automated testing
window.__magicSand = {
  state,
  grid,
  colorEngine,
  visionTracker,
  gestureTracker,
  airCanvas,
  partyGame,
  actions,
  getBottleMeta: () => bottleMeta,
  getBottleProgress: () => getBottleProgress(grid),
  injectSyntheticTracking: (payload) => visionTracker.injectSyntheticTracking(payload),
  stepFrames: (n = 1) => {
    for (let i = 0; i < n; i++) stepFrame(16.6, performance.now());
  },
  getMetrics: () => {
    grid.recomputeSurfaceY();
    let bodyMaskCells = 0;
    for (let i = 0; i < grid.size; i++) bodyMaskCells += grid.bodyMask[i];
    return {
      fps: state.fps,
      grainCount: grid.grainCount,
      gridW: grid.w,
      gridH: grid.h,
      bodyMaskCells,
      handStatus: state.handStatus,
      starsTotal: state.starsTotal,
      airStrokes: airCanvas.strokes.length,
      polaroids: partyGame.polaroids.length
    };
  }
};
