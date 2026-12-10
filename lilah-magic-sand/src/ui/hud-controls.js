// Top & bottom HUD controls, left material rail, camera finger-tip status badge, and mode ribbons.
import { BG_THEMES, MAT, MAT_TOOLS, MODES, emitState } from '../state.js';
import { BOTTLE_SHAPES } from '../engine/bottle-masks.js';

const SHORT_BOTTLE_NAMES = {
  heart: 'Heart',
  star: 'Star',
  unicorn: 'Unicorn',
  capybara: 'Capybara',
  butterfly: 'Butterfly',
  rocket: 'Rocket',
  potion: 'Potion',
  castle: 'Castle',
  hourglass: 'Hourglass',
  globe: 'Snow Globe'
};

const SHORT_MAT_NAMES = {
  [MAT.SAND]: 'Sand',
  [MAT.GLITTER]: 'Glitter',
  [MAT.GLOW]: 'Glow',
  [MAT.WATER]: 'Water',
  [MAT.SEED]: 'Seeds',
  [MAT.SNOW]: 'Snow',
  [MAT.FIZZ]: 'Fizz',
  [MAT.GLASS]: 'Glass'
};

export class HudControls {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;
    this.buildMaterialBar();
    this.buildBottleBar();
    this.bindTopActions();
    this.bindModeBars();
    this.sync();
  }

  buildMaterialBar() {
    const bar = document.getElementById('material-bar');
    bar.innerHTML = '';
    for (const tool of MAT_TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mat-btn';
      btn.dataset.matId = String(tool.id);
      btn.title = `${tool.name} (${tool.key}) — ${tool.desc}`;
      const shortName = SHORT_MAT_NAMES[tool.id] || tool.name;
      btn.innerHTML = `<span class="mat-ico">${tool.icon}</span><span class="mat-lbl">${shortName}</span>`;
      btn.addEventListener('click', () => {
        this.state.material = tool.id;
        this.sync();
        emitState('material');
      });
      bar.appendChild(btn);
    }
  }

  buildBottleBar() {
    const list = document.getElementById('bottle-shape-list');
    list.innerHTML = '';
    for (const shape of BOTTLE_SHAPES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bottle-shape-btn';
      btn.dataset.bottleId = shape.id;
      btn.title = shape.name;
      btn.innerHTML = `<span>${shape.icon}</span><small>${SHORT_BOTTLE_NAMES[shape.id] || shape.name}</small>`;
      btn.addEventListener('click', () => this.actions.selectBottle(shape.id));
      list.appendChild(btn);
    }
  }

  bindTopActions() {
    document.getElementById('btn-home').addEventListener('click', () => this.actions.openTitle());
    document.querySelectorAll('.mode-pill').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.enterMode(btn.dataset.mode));
    });
    document.getElementById('btn-autoflow').addEventListener('click', () => {
      this.state.autoFlow = !this.state.autoFlow;
      this.sync();
    });
    document.getElementById('btn-camera-toggle').addEventListener('click', () => this.actions.toggleCamera());
    document.getElementById('btn-undo').addEventListener('click', () => this.actions.undo());
    document.getElementById('btn-redo').addEventListener('click', () => this.actions.redo());
    document.getElementById('btn-clear').addEventListener('click', () => this.actions.clearCanvas());
    document.getElementById('btn-save').addEventListener('click', () => this.actions.saveArt());
    document.getElementById('btn-gallery').addEventListener('click', () => this.actions.openGallery());
    document.getElementById('btn-mute').addEventListener('click', () => {
      this.state.soundMuted = !this.state.soundMuted;
      this.sync();
    });
    document.getElementById('input-stream-size').addEventListener('input', (e) => {
      this.state.streamRadius = Number(e.target.value);
    });
    document.getElementById('btn-bg-cycle').addEventListener('click', () => {
      const idx = BG_THEMES.findIndex((b) => b.id === this.state.bgTheme);
      this.state.bgTheme = BG_THEMES[(idx + 1) % BG_THEMES.length].id;
      this.sync();
    });
    document.getElementById('btn-wind-cycle').addEventListener('click', () => {
      const order = [0, 1, 2, -2, -1];
      this.state.windX = order[(order.indexOf(this.state.windX) + 1) % order.length];
      this.sync();
    });
    document.getElementById('btn-tilt-cycle').addEventListener('click', () => {
      const order = [0, 1, -1];
      this.state.gravityTilt = order[(order.indexOf(this.state.gravityTilt) + 1) % order.length];
      this.sync();
    });
    document.getElementById('btn-res-cycle').addEventListener('click', () => this.actions.cycleResolution());
  }

  bindModeBars() {
    document.getElementById('btn-bottle-order-toggle').addEventListener('click', () => this.actions.toggleBottleOrder());
    document.getElementById('btn-cork-bottle').addEventListener('click', () => this.actions.corkBottle());
    document.getElementById('btn-body-waterfall').addEventListener('click', () => {
      this.state.skyWaterfallOn = !this.state.skyWaterfallOn;
      this.sync();
    });
    document.getElementById('btn-body-demo').addEventListener('click', () => this.actions.toggleDemoHands());
    document.querySelectorAll('.pic-brush-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.pictionaryBrush = btn.dataset.brush;
        this.sync();
      });
    });
    document.getElementById('btn-pic-pin').addEventListener('click', () => {
      this.state.pictionaryPinToHead = !this.state.pictionaryPinToHead;
      this.sync();
    });
    document.getElementById('btn-pic-blind').addEventListener('click', () => {
      this.state.pictionaryBlindMode = !this.state.pictionaryBlindMode;
      this.sync();
    });
    document.getElementById('btn-pic-peek').addEventListener('click', () => this.actions.peekBlind());
    document.getElementById('btn-pic-undo').addEventListener('click', () => this.actions.picUndoStroke());
    const hintBtn = document.getElementById('btn-pic-hint');
    hintBtn.addEventListener('pointerdown', () => this.actions.setPicHintVisible(true));
    window.addEventListener('pointerup', () => this.actions.setPicHintVisible(false));
    window.addEventListener('pointercancel', () => this.actions.setPicHintVisible(false));
    document.getElementById('btn-pic-gotit').addEventListener('click', () => this.actions.picGotIt());
    document.getElementById('btn-pic-pass').addEventListener('click', () => this.actions.picPass());
    document.getElementById('btn-pic-sandify').addEventListener('click', () => this.actions.picSandify());
    document.getElementById('btn-pic-setup').addEventListener('click', () => this.actions.openPicSetup());
  }

  syncCameraStatus() {
    const pill = document.getElementById('camera-status-pill');
    const active = this.state.cameraEnabled || this.state.cameraDemo || this.state.handStatus !== 'idle';
    pill.classList.toggle('hidden', !active);
    pill.classList.remove('resting', 'pointing');
    if (this.state.handStatus === 'pointing') {
      pill.textContent = '☝️ Pouring from Tip!';
      pill.classList.add('pointing');
    } else if (this.state.handStatus === 'resting') {
      pill.textContent = '✋ Paused (Point 1 Finger)';
      pill.classList.add('resting');
    } else {
      pill.textContent = '👀 Point 1 Finger';
    }
  }

  sync() {
    const s = this.state;
    const onTitle = s.screen === 'title';
    ['top-hud', 'mode-ribbon', 'material-bar', 'studio-footer'].forEach((id) => {
      document.getElementById(id).classList.toggle('ui-hidden', onTitle);
    });
    document.querySelectorAll('.mode-pill').forEach((b) => b.classList.toggle('active', b.dataset.mode === s.mode));
    document.querySelectorAll('.mat-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.matId) === s.material));
    document.querySelectorAll('.bottle-shape-btn').forEach((b) => b.classList.toggle('active', b.dataset.bottleId === s.bottleId));
    document.querySelectorAll('.pic-brush-btn').forEach((b) => b.classList.toggle('active', b.dataset.brush === s.pictionaryBrush));

    document.getElementById('btn-autoflow').classList.toggle('active', s.autoFlow);
    document.getElementById('btn-camera-toggle').classList.toggle('active', s.cameraEnabled || s.cameraDemo);
    this.syncCameraStatus();
    document.getElementById('btn-mute').textContent = s.soundMuted ? '🔇' : '🔊';
    document.getElementById('btn-undo').disabled = s.undoStack.length === 0;
    document.getElementById('btn-redo').disabled = s.redoStack.length === 0;

    const bg = BG_THEMES.find((b) => b.id === s.bgTheme) || BG_THEMES[0];
    document.getElementById('btn-bg-cycle').textContent = `🎨 ${bg.name}`;
    document.getElementById('btn-wind-cycle').textContent = s.windX === 0 ? '💨 Still' : s.windX > 0 ? `💨 Wind →${s.windX}` : `💨 ←${Math.abs(s.windX)} Wind`;
    document.getElementById('btn-tilt-cycle').textContent = s.gravityTilt === 0 ? '⚖️ Level' : s.gravityTilt > 0 ? '↘️ Tilt' : '↙️ Tilt';
    document.getElementById('btn-res-cycle').textContent = s.cellScale === 2 ? '🔬 Fine' : s.cellScale === 3 ? '⌛ Classic' : '🧱 Chunky';

    document.getElementById('bottle-bar').classList.toggle('hidden', s.mode !== MODES.BOTTLES);
    document.getElementById('body-bar').classList.toggle('hidden', s.mode !== MODES.BODY);
    document.getElementById('pictionary-bar').classList.toggle('hidden', s.mode !== MODES.PICTIONARY);
    document.getElementById('material-bar').classList.toggle('hidden', s.mode === MODES.PICTIONARY || onTitle);
    document.getElementById('btn-body-waterfall').classList.toggle('active', s.skyWaterfallOn);
    document.getElementById('btn-body-demo').classList.toggle('active', s.cameraDemo);
    document.getElementById('btn-pic-pin').classList.toggle('active', s.pictionaryPinToHead);
    document.getElementById('btn-pic-blind').classList.toggle('active', s.pictionaryBlindMode);
    document.getElementById('hud-stars').textContent = `⭐ ${s.starsTotal}`;
  }
}
