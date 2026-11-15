// ============================================================================
// MULTI-LAYERED PROCEDURAL MUSIC & SFX ENGINE
// ============================================================================
import { rand } from './config.js';

const CHOIR_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5, D5, E5, G5, A5

const BIOME_TEMPOS = {
  hub: 0.48,
  meadow: 0.46,
  lagoon: 0.44,
  marsh: 0.52,
  cavern: 0.56,
  boss: 0.36,
  party: 0.40,
  forest: 0.52,
  hills: 0.46,
  grotto: 0.58,
  peaks: 0.50,
  boardwalk: 0.42,
  canyon: 0.54,
  arcade: 0.40
};

const BIOME_SCALES = {
  hub:       [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3],
  meadow:    [293.7, 329.6, 370.0, 440.0, 493.9, 587.3, 659.3, 740.0],
  marsh:     [311.1, 349.2, 392.0, 466.2, 523.3, 622.3, 698.5, 784.0],
  lagoon:    [349.2, 392.0, 440.0, 523.3, 587.3, 698.5, 784.0, 880.0],
  cavern:    [261.6, 311.1, 392.0, 466.2, 523.3, 622.3, 784.0, 932.3],
  boss:      [293.7, 370.0, 440.0, 523.3, 587.3, 740.0, 880.0, 1046.5],
  party:     [329.6, 392.0, 440.0, 523.3, 659.3, 784.0, 880.0, 1046.5],
  forest:    [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3],
  hills:     [349.2, 392.0, 440.0, 493.9, 523.3, 659.3, 698.5, 784.0],
  grotto:    [311.1, 392.0, 466.2, 523.3, 622.3, 784.0, 932.3, 1046.5],
  peaks:     [293.7, 329.6, 370.0, 440.0, 493.9, 587.3, 659.3, 880.0],
  boardwalk: [261.6, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0],
  canyon:    [293.7, 349.2, 392.0, 440.0, 523.3, 587.3, 698.5, 784.0],
  arcade:    [349.2, 440.0, 466.2, 523.3, 659.3, 698.5, 784.0, 880.0]
};

const BIOME_PHRASES = {
  forest: [
    [0, -1, 4, 5, 3, -1, 2, 0, 1, -1, 4, 2, 0, -1, 2, -1],
    [5, -1, 4, 2, 3, 4, 5, -1, 7, 5, 4, 2, 0, -1, 1, -1]
  ],
  hills: [
    [0, 2, 4, 5, 4, 2, 3, 5, 6, 4, 2, 1, 0, -1, 4, -1],
    [2, 4, 6, 7, 5, 4, 3, -1, 5, 6, 4, 2, 1, 2, 0, -1]
  ],
  grotto: [
    [0, -1, 4, -1, 7, -1, 5, 4, 3, -1, 6, -1, 4, -1, 2, -1],
    [7, -1, 5, -1, 4, 6, 5, -1, 2, -1, 4, 3, 0, -1, -1, -1]
  ],
  peaks: [
    [0, 4, 5, -1, 7, 5, 4, -1, 2, 5, 6, 4, 2, 0, -1, -1],
    [7, 5, 4, 2, 3, 5, 6, -1, 4, 5, 7, 6, 4, 2, 0, -1]
  ],
  boardwalk: [
    [0, 2, 4, 5, 7, 5, 4, 2, 3, 5, 6, 4, 5, 4, 2, 0],
    [4, 5, 6, 7, 5, 4, 2, 4, 3, 2, 1, 2, 4, 5, 7, -1]
  ],
  canyon: [
    [0, -1, 3, 4, 5, -1, 4, 2, 1, -1, 3, 5, 4, -1, 2, 0],
    [4, 5, 3, -1, 2, 4, 5, -1, 6, 4, 3, 1, 0, -1, 2, -1]
  ],
  arcade: [
    [0, 4, 2, 5, 4, 7, 5, 6, 3, 5, 4, 2, 0, 2, 4, 5],
    [7, 5, 6, 4, 5, 3, 4, 2, 0, 2, 4, 5, 7, 6, 4, -1]
  ]
};

const DEFAULT_PHRASES = [
  [0, -1, 2, 4, 5, -1, 4, 2, 3, -1, 5, 6, 4, -1, 2, 1],
  [4, 5, 6, -1, 7, 5, 4, -1, 2, 4, 5, 3, 2, -1, 0, -1],
  [0, 2, 4, 7, 6, -1, 5, 4, 3, 5, 6, -1, 4, 2, 1, 0],
  [7, -1, 5, 6, 4, 2, 3, -1, 5, 4, 2, 1, 0, -1, 4, -1]
];

const JUKEBOX_MODES = [
  'hub', 'party', 'arcade', 'meadow', 'lagoon', 'forest', 'hills', 'grotto', 'peaks', 'boardwalk', 'canyon'
];

export const SFX = {
  ctx: null,
  muted: false,
  musicMuted: (() => { try { return localStorage.getItem('capy_music_muted') === '1'; } catch { return false; } })(),
  ready: false,
  timer: 0,
  step: 0,
  bar: 0,
  noiseBuf: null,
  jukeboxMode: null,
  arcadeTheme: null,
  currentTheme: 'hub',
  lastSfx: '',
  MUSIC_MODES: JUKEBOX_MODES,

  init() {
    if (this.ready) {
      if (this.ctx?.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.65;
    this.master.connect(this.ctx.destination);
    this.delay = this.ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.36;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.22;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    this.delay.connect(lp);
    lp.connect(fb);
    fb.connect(this.delay);
    lp.connect(this.master);
    this.mGain = this.ctx.createGain();
    this.mGain.gain.value = this.musicMuted ? 0 : 0.09;
    this.mGain.connect(this.master);
    this.mGain.connect(this.delay);
    this.sGain = this.ctx.createGain();
    this.sGain.gain.value = 0.55;
    this.sGain.connect(this.master);
    const n = Math.floor(this.ctx.sampleRate * 0.15);
    this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.3));
    this.ready = true;
  },

  toggle() {
    this.init();
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
  },

  toggleMusic() {
    this.init();
    this.musicMuted = !this.musicMuted;
    try { localStorage.setItem('capy_music_muted', this.musicMuted ? '1' : '0'); } catch {}
    if (this.mGain) this.mGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.09, this.ctx.currentTime, 0.08);
  },

  cycleJukeboxMode() {
    const idx = this.jukeboxMode ? JUKEBOX_MODES.indexOf(this.jukeboxMode) : -1;
    const next = (idx + 1) % (JUKEBOX_MODES.length + 1);
    this.jukeboxMode = next < JUKEBOX_MODES.length ? JUKEBOX_MODES[next] : null;
    this.glam();
    return this.jukeboxMode || 'auto';
  },

  tone(f, d, type = 'sine', vol = 0.25, slide = 0, echo = false, wait = 0) {
    if (!this.ready || this.muted) return;
    if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(d) || d <= 0) return;
    const freq = Math.max(40, Math.min(4400, f));
    const dur = Math.max(0.025, Math.min(2.5, d));
    const peak = Math.max(0.002, Math.min(0.45, vol));
    const now = this.ctx.currentTime;
    const t = now + Math.max(0, wait);
    // Rate-limit identical rapid triggers (prevents continuous buzz/beep if triggered repeatedly)
    this._lastToneAt ??= 0;
    if (wait === 0 && now - this._lastToneAt < 0.018 && Math.abs(freq - (this._lastToneFreq || 0)) < 2) return;
    if (wait === 0) { this._lastToneAt = now; this._lastToneFreq = freq; }
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide && Number.isFinite(slide)) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(this.sGain);
    if (echo) g.connect(this.delay);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch {} };
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  shaker(vol = 0.035) {
    if (!this.ready || this.muted || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 5200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    s.connect(f);
    f.connect(g);
    g.connect(this.mGain);
    s.start(t);
    s.stop(t + 0.06);
  },

  note(freq, dur, type, vol, toDelay = true, attack = 0.08) {
    if (!this.ready || this.muted || this.musicMuted) return;
    if (!Number.isFinite(freq) || freq <= 0 || !Number.isFinite(dur) || dur <= 0) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.linearRampToValueAtTime(Math.min(0.25, vol), t + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g);
    g.connect(toDelay ? this.mGain : this.master);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch {} };
    o.start(t);
    o.stop(t + dur + 0.04);
  },

  jump()    { this.lastSfx = 'jump'; this.tone(270, 0.15, 'sine', 0.26, 510); },
  boing(p = 1) {
    this.lastSfx = 'boing';
    this.tone(185 * p, 0.34, 'sine', 0.4, 580 * p, true);
    this.tone(280 * p, 0.24, 'triangle', 0.2, 720 * p, true, 0.04);
  },
  slide()   { this.lastSfx = 'slide'; this.tone(380, 0.22, 'sine', 0.22, 680, true); },
  splash() {
    this.lastSfx = 'splash';
    if (!this.ready || this.muted || !this.noiseBuf) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 950;
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    s.connect(f);
    f.connect(g);
    g.connect(this.sGain);
    s.start();
    this.tone(440, 0.12, 'sine', 0.14, 720, false, 0.03);
  },
  pearl(c = 0) {
    this.lastSfx = 'pearl';
    const s = [523, 587, 659, 784, 880, 1046];
    const f = s[Math.abs(c) % 6];
    this.tone(f, 0.22, 'sine', 0.22, 0, true);
    this.tone(f * 2, 0.24, 'triangle', 0.1, 0, true, 0.04);
  },
  sing() {
    this.lastSfx = 'sing';
    [523, 659, 784, 988, 1175].forEach((n, i) => {
      this.tone(n, 0.52, 'sine', 0.19, n * 1.01, true, i * 0.055);
      this.tone(n / 2, 0.4, 'triangle', 0.09, 0, true, i * 0.055);
    });
  },
  fanfare() {
    this.lastSfx = 'fanfare';
    [523, 659, 784, 1046, 988, 1046, 1318].forEach((f, i) => {
      this.tone(f, i === 6 ? 0.75 : 0.22, 'triangle', 0.26, 0, true, [0, 0.1, 0.2, 0.32, 0.48, 0.58, 0.72][i]);
    });
  },
  glam() {
    this.lastSfx = 'glam';
    [659, 880, 1109, 1318, 1760].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.16, 0, true, i * 0.045));
  },
  ui(ok) {
    this.lastSfx = 'ui';
    if (ok) {
      this.tone(523, 0.1, 'sine', 0.2);
      this.tone(784, 0.18, 'triangle', 0.2, 0, true, 0.06);
    } else {
      this.tone(440, 0.07, 'sine', 0.13, 490);
    }
  },
  blip(p = 520) {
    this.lastSfx = 'blip';
    const f = p * rand(0.92, 1.1);
    this.tone(f, 0.06, 'sine', 0.12, f * 1.16);
  },
  bump() {
    this.lastSfx = 'bump';
    this.tone(240, 0.22, 'sine', 0.28, 125);
  },

  // V2 Arcade, Puzzle, RPG & Spa Toy SFX
  crank() {
    this.lastSfx = 'crank';
    for (let i = 0; i < 4; i++) {
      this.tone(360 + i * 75, 0.055, 'triangle', 0.16, 440 + i * 80, false, i * 0.075);
    }
  },
  gachaPop() {
    this.lastSfx = 'gachaPop';
    this.tone(240, 0.09, 'sine', 0.3, 660);
    this.tone(784, 0.20, 'triangle', 0.24, 0, true, 0.06);
    this.tone(1175, 0.26, 'sine', 0.18, 0, true, 0.11);
  },
  wheelTick() {
    this.lastSfx = 'wheelTick';
    this.tone(980, 0.036, 'triangle', 0.18, 430);
  },
  shuffle() {
    this.lastSfx = 'shuffle';
    this.tone(320, 0.09, 'sine', 0.14, 520);
    this.tone(660, 0.05, 'triangle', 0.11, 490, false, 0.04);
  },
  levelUp() {
    this.lastSfx = 'levelUp';
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, i === 5 ? 0.65 : 0.18, 'triangle', 0.22, 0, true, i * 0.07);
    });
  },
  telegraph() {
    this.lastSfx = 'telegraph';
    this.tone(392, 0.10, 'triangle', 0.17, 466);
    this.tone(523.25, 0.12, 'sine', 0.14, 587, true, 0.075);
  },
  boopCure() {
    this.lastSfx = 'boopCure';
    this.tone(440, 0.12, 'sine', 0.24, 880);
    this.tone(1046.5, 0.22, 'triangle', 0.18, 0, true, 0.05);
  },
  chestOpen() {
    this.lastSfx = 'chestOpen';
    this.tone(320, 0.06, 'square', 0.10, 480);
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, i === 4 ? 0.55 : 0.18, 'triangle', 0.21, 0, true, 0.06 + i * 0.065);
    });
  },
  toySqueak() {
    this.lastSfx = 'toySqueak';
    this.tone(760, 0.07, 'triangle', 0.24, 1080);
    this.tone(860, 0.09, 'triangle', 0.22, 620, false, 0.085);
  },
  waystone() {
    this.lastSfx = 'waystone';
    [440, 659.25, 880, 1318.5].forEach((f, i) => {
      this.tone(f, 0.48, 'sine', 0.18, 0, true, i * 0.07);
    });
  },
  medalStar() {
    this.lastSfx = 'medalStar';
    this.tone(880, 0.14, 'triangle', 0.22, 0, true);
    this.tone(1318.5, 0.30, 'sine', 0.20, 0, true, 0.07);
  },
  choirNote(idx = 0) {
    this.lastSfx = `choirNote:${idx}`;
    const f = CHOIR_FREQS[Math.abs(Math.floor(idx)) % CHOIR_FREQS.length];
    this.tone(f, 0.42, 'sine', 0.24, 0, true);
    this.tone(f * 2, 0.34, 'triangle', 0.09, 0, true, 0.02);
  },

  play(key, ...args) {
    const blocked = key === 'init' || key === 'toggle' || key === 'update' || key === 'play' || key === 'tone' || key === 'note' || key === 'shaker';
    if (!blocked && typeof this[key] === 'function') {
      return this[key](...args);
    }
    this.lastSfx = String(key || '');
    return undefined;
  },

  update(dt, biome) {
    const mode = biome === 'arcade'
      ? 'arcade'
      : (this.arcadeTheme || ((biome === 'hub' || biome === 'party') && this.jukeboxMode ? this.jukeboxMode : biome));
    this.currentTheme = mode || 'hub';
    if (!this.ready || this.muted || this.musicMuted) return;
    this.timer -= dt;
    if (this.timer > 0) return;

    this.timer = BIOME_TEMPOS[mode] || 0.48;
    const sc = BIOME_SCALES[mode] || BIOME_SCALES.hub;
    const phrases = BIOME_PHRASES[mode] || DEFAULT_PHRASES;
    const chords = mode === 'canyon' || mode === 'cavern' ? [0, 3, 5, 4] : [0, 4, 5, 3];
    const s = this.step % 16;
    if (s === 0) this.bar = (this.bar + 1) % 8;
    const phrase = phrases[(this.bar >> 1) % phrases.length];
    const chordRoot = chords[this.bar % 4];

    // Warm, gentle ambient pad on bar start & half-bar (no harsh bass/shakers)
    if (s === 0 || s === 8) {
      const bFreq = sc[chordRoot % sc.length] * 0.25;
      this.note(s === 8 ? bFreq * 1.5 : bFreq, 1.4, 'sine', 0.07, true, 0.22);
    }
    if (s === 0) {
      [0, 2, 4].forEach((off, i) => {
        this.note(sc[(chordRoot + off) % sc.length] * 0.5, 2.8, 'sine', 0.048 - i * 0.008, true, 0.35);
      });
    }
    // Sparse, soft felt-tone melody notes (on even steps only so it breathes)
    const deg = phrase[s];
    if (deg >= 0 && s % 2 === 0) {
      this.note(sc[deg % sc.length] * 0.5, 0.95, 'sine', 0.085, true, 0.09);
    }
    this.step++;
  }
};
