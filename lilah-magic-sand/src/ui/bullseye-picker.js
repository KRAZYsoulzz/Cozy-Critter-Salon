// Thisissand Palette Drawer: 144-swatch hold/drag stack, Concentric Bullseye widget, Color Shifter, and Photo Sand.
import { COLOR_PRESETS, SPECTRUM_144, generateHarmoniousStack } from '../color/palettes.js';
import {
  PHOTO_PRESETS,
  getPhotoPreviewUrl,
  loadPhotoFromFile,
  loadPhotoFromImage,
  selectPhotoPreset
} from '../color/photo-sand.js';
import { emitState } from '../state.js';

export class BullseyePicker {
  constructor(state, colorEngine, soundEngine, getVideoFn) {
    this.state = state;
    this.colorEngine = colorEngine;
    this.sound = soundEngine;
    this.getVideo = getVideoFn;
    this.isDraggingPalette = false;
    this.lastPickedSwatch = null;
    this.swatches = [];
    this.bindElements();
    this.buildSpectrumGrid();
    this.buildPresetChips();
    this.buildPhotoPresets();
    this.bindEvents();
    this.renderBullseye();
  }

  bindElements() {
    this.bullseyeBtn = document.getElementById('btn-bullseye');
    this.bullseyeCanvas = document.getElementById('bullseye-canvas');
    this.bullseyeCtx = this.bullseyeCanvas.getContext('2d');
    this.drawer = document.getElementById('palette-drawer');
    this.gridEl = document.getElementById('spectrum-grid');
    this.presetsEl = document.getElementById('preset-chips');
    this.photoPresetsEl = document.getElementById('photo-presets');
    this.photoPreviewImg = document.getElementById('photo-preview-img');
    this.stackToggleBtn = document.getElementById('btn-stack-toggle');
    this.cycleRateInput = document.getElementById('input-cycle-rate');
    this.smoothToggleBtn = document.getElementById('btn-smooth-blend');
    this.shifterSpeedInput = document.getElementById('input-shifter-speed');
    this.shifterBaseInput = document.getElementById('input-shifter-base');
    this.customColorInput = document.getElementById('input-custom-color');
  }

  buildSpectrumGrid() {
    this.gridEl.innerHTML = '';
    this.swatches = SPECTRUM_144.map((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-cell';
      btn.style.backgroundColor = hex;
      btn.dataset.hex = hex;
      btn.setAttribute('aria-label', `Color ${hex}`);
      this.gridEl.appendChild(btn);
      return btn;
    });
  }

  buildPresetChips() {
    this.presetsEl.innerHTML = '';
    for (const preset of COLOR_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-chip';
      const dots = preset.colors.slice(0, 4).map((c) => `<i style="background:${c}"></i>`).join('');
      btn.innerHTML = `<span class="preset-dots">${dots}</span><span>${preset.name}</span>`;
      btn.addEventListener('click', () => {
        this.state.colorMode = 'stack';
        this.state.colorStack = [...preset.colors];
        this.sound.playSparkle();
        this.syncUi();
        emitState('colorStack');
      });
      this.presetsEl.appendChild(btn);
    }
  }

  buildPhotoPresets() {
    this.photoPresetsEl.innerHTML = '';
    for (const preset of PHOTO_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn photo-preset-btn';
      btn.dataset.photoId = preset.id;
      btn.textContent = `${preset.icon} ${preset.name}`;
      btn.addEventListener('click', () => {
        this.state.photoPreset = preset.id;
        this.state.colorMode = 'photo';
        this.photoPreviewImg.src = selectPhotoPreset(preset.id);
        this.sound.playSparkle();
        this.syncUi();
        emitState('colorMode');
      });
      this.photoPresetsEl.appendChild(btn);
    }
    this.photoPreviewImg.src = getPhotoPreviewUrl();
  }

  bindEvents() {
    this.bullseyeBtn.addEventListener('click', () => this.toggleDrawer());
    document.getElementById('btn-close-palette').addEventListener('click', () => this.setOpen(false));
    document.querySelectorAll('.palette-tab').forEach((tab) => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });
    this.bindSpectrumDragEvents();
    this.bindToolControlEvents();
  }

  bindSpectrumDragEvents() {
    this.gridEl.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.swatch-cell');
      if (!cell) return;
      this.sound.unlock();
      this.isDraggingPalette = true;
      this.lastPickedSwatch = null;
      this.gridEl.setPointerCapture?.(e.pointerId);
      const hex = cell.dataset.hex;
      this.state.colorMode = 'stack';
      if (this.state.stackAddMode) {
        this.appendColor(hex);
      } else {
        this.state.colorStack = [hex];
        this.lastPickedSwatch = hex;
        this.syncUi();
        emitState('colorStack');
      }
    });

    this.gridEl.addEventListener('pointermove', (e) => {
      if (!this.isDraggingPalette) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest?.('.swatch-cell');
      if (cell) this.appendColor(cell.dataset.hex);
    });

    const stopDrag = () => {
      this.isDraggingPalette = false;
      this.lastPickedSwatch = null;
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
  }

  bindToolControlEvents() {
    document.getElementById('btn-randomize-color').addEventListener('click', () => this.randomizeColors());
    this.stackToggleBtn.addEventListener('click', () => {
      this.state.stackAddMode = !this.state.stackAddMode;
      this.syncUi();
    });
    document.getElementById('btn-clear-stack').addEventListener('click', () => {
      this.state.colorStack = [this.state.colorStack[0] || '#ff7a59'];
      this.syncUi();
      emitState('colorStack');
    });
    this.customColorInput.addEventListener('input', (e) => {
      this.state.colorMode = 'stack';
      if (this.state.stackAddMode) this.appendColor(e.target.value);
      else {
        this.state.colorStack = [e.target.value];
        this.syncUi();
      }
    });
    this.cycleRateInput.addEventListener('input', (e) => {
      this.state.cycleRate = Number(e.target.value);
    });
    this.smoothToggleBtn.addEventListener('click', () => {
      this.state.smoothBlend = !this.state.smoothBlend;
      this.syncUi();
    });
    this.shifterBaseInput.addEventListener('input', (e) => {
      this.state.shifterBase = e.target.value;
      this.state.colorMode = 'shifter';
      this.colorEngine.setShifterFromHex(e.target.value);
      this.syncUi();
    });
    this.shifterSpeedInput.addEventListener('input', (e) => {
      this.state.shifterSpeed = Number(e.target.value);
      this.state.colorMode = 'shifter';
    });
    this.bindPhotoEvents();
  }

  bindPhotoEvents() {
    document.getElementById('input-photo-upload').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      this.photoPreviewImg.src = await loadPhotoFromFile(file);
      this.state.colorMode = 'photo';
      this.syncUi();
    });
    document.getElementById('btn-snap-selfie').addEventListener('click', () => {
      const video = this.getVideo();
      if (!video || video.readyState < 2) return;
      this.photoPreviewImg.src = loadPhotoFromImage(video, true);
      this.state.colorMode = 'photo';
      this.sound.playSparkle();
      this.syncUi();
    });
    document.querySelectorAll('.photo-sample-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.photoSampleMode = btn.dataset.sampleMode;
        this.state.colorMode = 'photo';
        this.syncUi();
      });
    });
  }

  appendColor(hex) {
    if (!hex || hex === this.lastPickedSwatch) return;
    if (this.state.colorStack[this.state.colorStack.length - 1] === hex) return;
    if (this.state.colorStack.length >= 16) this.state.colorStack.shift();
    this.state.colorStack.push(hex);
    this.lastPickedSwatch = hex;
    this.sound.playTone(460 + this.state.colorStack.length * 42, 0.06, 'sine', 0.06);
    this.syncUi();
    emitState('colorStack');
  }

  randomizeColors() {
    this.state.colorMode = 'stack';
    this.state.colorStack = generateHarmoniousStack();
    this.sound.playSparkle();
    this.syncUi();
    emitState('colorStack');
  }

  toggleDrawer() {
    this.setOpen(!this.state.paletteOpen);
  }

  setOpen(open) {
    this.state.paletteOpen = open;
    this.drawer.classList.toggle('open', open);
    this.syncUi();
  }

  switchTab(tabId) {
    this.state.paletteTab = tabId;
    if (tabId === 'palette') this.state.colorMode = 'stack';
    else if (tabId === 'shifter') this.state.colorMode = 'shifter';
    else if (tabId === 'photo') this.state.colorMode = 'photo';
    this.syncUi();
    emitState('colorMode');
  }

  syncUi() {
    const activeSet = new Set(this.state.colorStack);
    for (const sw of this.swatches) {
      sw.classList.toggle('selected', activeSet.has(sw.dataset.hex));
    }
    document.querySelectorAll('.palette-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === this.state.paletteTab);
    });
    document.querySelectorAll('.palette-panel').forEach((p) => {
      p.classList.toggle('active', p.dataset.panel === this.state.paletteTab);
    });
    this.stackToggleBtn.classList.toggle('active', this.state.stackAddMode);
    this.stackToggleBtn.textContent = this.state.stackAddMode ? '🎯 Stack: ON' : '🎯 Stack Colors';
    this.smoothToggleBtn.textContent = this.state.smoothBlend ? '🌊 Smooth Gradient' : '🪜 Crisp Strata';
    document.querySelectorAll('.photo-sample-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.sampleMode === this.state.photoSampleMode);
    });
    this.renderBullseye();
  }

  renderBullseye() {
    const c = this.bullseyeCanvas;
    const ctx = this.bullseyeCtx;
    const r = c.width * 0.5;
    ctx.clearRect(0, 0, c.width, c.height);

    if (this.state.colorMode === 'shifter') {
      const [rr, gg, bb] = this.colorEngine.lastPreviewRgb;
      const grad = ctx.createConicGradient(0, r, r);
      ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5', '#ff595e'].forEach((col, i) => grad.addColorStop(i / 5, col));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(r, r, r - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.beginPath();
      ctx.arc(r, r, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (this.state.colorMode === 'photo') {
      ctx.drawImage(this.photoPreviewImg, 2, 2, c.width - 4, c.height - 4);
      return;
    }

    const stack = this.state.colorStack.length ? this.state.colorStack : ['#ff7a59'];
    const n = stack.length;
    for (let i = 0; i < n; i++) {
      const ringR = ((n - i) / n) * (r - 2);
      ctx.fillStyle = stack[i];
      ctx.beginPath();
      ctx.arc(r, r, Math.max(4, ringR), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}
