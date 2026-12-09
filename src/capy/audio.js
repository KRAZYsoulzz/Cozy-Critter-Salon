// ============================================================================
// MULTI-LAYERED PROCEDURAL MUSIC & SFX ENGINE
// ============================================================================
import { clamp, rand } from './config.js';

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
  ambNoiseBuf: null,
  ambGain: null,
  ambWaterFilter: null,
  ambWaterGain: null,
  ambWindFilter: null,
  ambWindGain: null,
  ambTime: 0,
  ambEventTimer: 2.2,
  _lastStepAt: 0,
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

    // Seamless 2.5s warm pink-filtered noise buffer for gentle living biome ambience (waterfall/surf/wind)
    const ambLen = Math.floor(this.ctx.sampleRate * 2.5);
    this.ambNoiseBuf = this.ctx.createBuffer(1, ambLen, this.ctx.sampleRate);
    const ad = this.ambNoiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < ambLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      ad[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055;
      b6 = w * 0.115926;
    }
    // Gentle crossfade at loop seam so looping is 100% click-free
    const seam = Math.min(2048, Math.floor(ambLen * 0.05));
    for (let i = 0; i < seam; i++) {
      const f = i / seam;
      ad[ambLen - seam + i] = ad[ambLen - seam + i] * (1 - f) + ad[i] * f;
    }

    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = this.muted ? 0 : 0.22;
    this.ambGain.connect(this.master);

    // Channel A: Waterfall / Ocean Surf bed
    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = this.ambNoiseBuf;
    waterSrc.loop = true;
    this.ambWaterFilter = this.ctx.createBiquadFilter();
    this.ambWaterFilter.type = 'bandpass';
    this.ambWaterFilter.frequency.value = 540;
    this.ambWaterFilter.Q.value = 0.65;
    this.ambWaterGain = this.ctx.createGain();
    this.ambWaterGain.gain.value = 0;
    waterSrc.connect(this.ambWaterFilter);
    this.ambWaterFilter.connect(this.ambWaterGain);
    this.ambWaterGain.connect(this.ambGain);
    waterSrc.start();

    // Channel B: Pine / Meadow / Alpine Breeze bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.ambNoiseBuf;
    windSrc.loop = true;
    this.ambWindFilter = this.ctx.createBiquadFilter();
    this.ambWindFilter.type = 'bandpass';
    this.ambWindFilter.frequency.value = 740;
    this.ambWindFilter.Q.value = 1.5;
    this.ambWindGain = this.ctx.createGain();
    this.ambWindGain.gain.value = 0;
    windSrc.connect(this.ambWindFilter);
    this.ambWindFilter.connect(this.ambWindGain);
    this.ambWindGain.connect(this.ambGain);
    windSrc.start();

    // Channel C: Light, Airy Bamboo Drone Flute Bed (open-fifth soft drone + slow breath swell)
    this.fluteBus = this.ctx.createGain();
    this.fluteBus.gain.value = (this.muted || this.musicMuted) ? 0 : 0.42;
    this.fluteBus.connect(this.mGain);
    this.fluteBus.connect(this.delay);

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 680;
    this.droneFilter.Q.value = 0.7;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.022;
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.fluteBus);

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sine';
    this.droneOsc1.frequency.value = 261.63; // C4 soft root
    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 392.00; // G4 airy open fifth
    const d2Gain = this.ctx.createGain();
    d2Gain.gain.value = 0.34;
    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(d2Gain);
    d2Gain.connect(this.droneFilter);

    // Subtle organic breath swell LFO modulating the drone flute bed
    const breathLfo = this.ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.14;
    const breathDepth = this.ctx.createGain();
    breathDepth.gain.value = 0.008;
    breathLfo.connect(breathDepth);
    breathDepth.connect(this.droneGain.gain);

    // Whisper-soft wooden flute air shimmer
    const droneAir = this.ctx.createBufferSource();
    droneAir.buffer = this.ambNoiseBuf;
    droneAir.loop = true;
    this.droneAirFilter = this.ctx.createBiquadFilter();
    this.droneAirFilter.type = 'bandpass';
    this.droneAirFilter.frequency.value = 1046;
    this.droneAirFilter.Q.value = 3.6;
    const droneAirGain = this.ctx.createGain();
    droneAirGain.gain.value = 0.011;
    droneAir.connect(this.droneAirFilter);
    this.droneAirFilter.connect(droneAirGain);
    droneAirGain.connect(this.fluteBus);

    this.droneOsc1.start();
    this.droneOsc2.start();
    breathLfo.start();
    droneAir.start();
    this.fluteTimer = 1.6;
    this.flutePhraseIdx = 0;

    this.ready = true;
  },

  toggle() {
    this.init();
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    if (this.ambGain) this.ambGain.gain.setTargetAtTime(this.muted ? 0 : 0.22, this.ctx.currentTime, 0.06);
    if (this.fluteBus) this.fluteBus.gain.setTargetAtTime((this.muted || this.musicMuted) ? 0 : 0.42, this.ctx.currentTime, 0.12);
  },

  toggleMusic() {
    this.init();
    this.musicMuted = !this.musicMuted;
    try { localStorage.setItem('capy_music_muted', this.musicMuted ? '1' : '0'); } catch {}
    if (this.mGain) this.mGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.09, this.ctx.currentTime, 0.08);
    if (this.fluteBus) this.fluteBus.gain.setTargetAtTime((this.muted || this.musicMuted) ? 0 : 0.42, this.ctx.currentTime, 0.12);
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

  // Surface-aware cozy footsteps ('grass' | 'stone' | 'wood' | 'water')
  footstep(surface = 'grass') {
    this.lastSfx = `footstep:${surface}`;
    if (!this.ready || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this._lastStepAt < 0.14) return;
    this._lastStepAt = now;
    const pitchVar = rand(0.92, 1.09);

    if (surface === 'water') {
      if (this.noiseBuf) {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.value = 1380 * pitchVar;
        flt.Q.value = 1.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.085, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        s.connect(flt); flt.connect(g); g.connect(this.sGain);
        s.onended = () => { try { s.disconnect(); flt.disconnect(); g.disconnect(); } catch {} };
        s.start(now); s.stop(now + 0.085);
      }
      this.tone(480 * pitchVar, 0.055, 'sine', 0.045, 760 * pitchVar, false, 0.01);
      return;
    }

    if (surface === 'wood') {
      this.tone(195 * pitchVar, 0.06, 'triangle', 0.08, 118 * pitchVar);
      this.tone(410 * pitchVar, 0.032, 'sine', 0.032, 260 * pitchVar);
      return;
    }

    if (surface === 'stone') {
      this.tone(360 * pitchVar, 0.04, 'triangle', 0.062, 175 * pitchVar);
      if (this.noiseBuf) {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.value = 1900 * pitchVar;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.038, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        s.connect(flt); flt.connect(g); g.connect(this.sGain);
        s.onended = () => { try { s.disconnect(); flt.disconnect(); g.disconnect(); } catch {} };
        s.start(now); s.stop(now + 0.035);
      }
      return;
    }

    // Default 'grass': gentle soft brush puff
    if (this.noiseBuf) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 920 * pitchVar;
      flt.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.052, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      s.connect(flt); flt.connect(g); g.connect(this.sGain);
      s.onended = () => { try { s.disconnect(); flt.disconnect(); g.disconnect(); } catch {} };
      s.start(now); s.stop(now + 0.055);
    }
  },

  // Signature 3D Sparkle Bubble Lasso & Harmony Catch chimes
  captureCast() {
    this.lastSfx = 'captureCast';
    [440, 587.3, 784, 1174.7].forEach((f, i) => {
      this.tone(f, 0.22, 'sine', 0.16, f * 1.12, true, i * 0.042);
    });
    this.tone(330, 0.18, 'triangle', 0.11, 660, true, 0.02);
  },

  captureBeat(step = 1) {
    this.lastSfx = `captureBeat:${step}`;
    const chords = [
      [523.25, 783.99, 1046.5],
      [659.25, 987.77, 1318.5],
      [783.99, 1174.66, 1567.98]
    ];
    const idx = Math.max(0, Math.min(chords.length - 1, Math.floor(step) - 1));
    const notes = chords[idx];
    notes.forEach((f, i) => {
      this.tone(f, 0.34 + idx * 0.06, i === 0 ? 'triangle' : 'sine', 0.19 - i * 0.035, 0, true, i * 0.035);
    });
  },

  captureSuccess() {
    this.lastSfx = 'captureSuccess';
    // Bubbly rainbow pop + rising celebratory celesta arpeggio
    this.tone(290, 0.09, 'sine', 0.24, 720);
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.tone(f, i === 6 ? 0.72 : 0.24, i % 2 === 0 ? 'sine' : 'triangle', 0.20, 0, true, 0.04 + i * 0.055);
    });
  },

  _updateAmbient(dt, mode) {
    if (!this.ready || !this.ambWaterGain || !this.ambWindGain) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.ambWaterGain.gain.setTargetAtTime(0, now, 0.12);
      this.ambWindGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    this.ambTime += dt;
    const t = this.ambTime;

    // 1. Continuous gentle procedural nature beds (smooth biome crossfades)
    let waterVol = 0, waterFreq = 540, waterQ = 0.7;
    let windVol = 0, windFreq = 720, windQ = 1.4;

    if (mode === 'hub' || mode === 'party') {
      // Soft warm Ryokan waterfall & spring mist
      waterVol = 0.19 + Math.sin(t * 0.42) * 0.025;
      waterFreq = 520 + Math.sin(t * 0.31) * 45;
      waterQ = 0.65;
    } else if (mode === 'canyon') {
      // Colossal misty canyon waterfall rush
      waterVol = 0.27 + Math.sin(t * 0.38) * 0.035;
      waterFreq = 460 + Math.sin(t * 0.28) * 50;
      waterQ = 0.55;
    } else if (mode === 'lagoon' || mode === 'boardwalk') {
      // Gentle rhythmic ocean surf swell (~9.5s wave crest)
      const swell = 0.5 + 0.5 * Math.sin(t * 0.66);
      const crest = swell * swell;
      waterVol = 0.10 + crest * 0.24;
      waterFreq = 340 + crest * 460;
      waterQ = 0.55;
    }

    if (mode === 'forest' || mode === 'meadow') {
      // Soft breezy pine & blossom wind
      const gust = 0.5 + 0.5 * Math.sin(t * 0.48 + Math.sin(t * 0.19));
      windVol = 0.09 + gust * 0.12;
      windFreq = (mode === 'forest' ? 620 : 760) + gust * 180;
      windQ = 1.4;
    } else if (mode === 'peaks') {
      // Crisp frosty alpine ridge breeze
      const gust = 0.5 + 0.5 * Math.sin(t * 0.55 + 1.1);
      windVol = 0.12 + gust * 0.18;
      windFreq = 1080 + gust * 380;
      windQ = 2.1;
    } else if (mode === 'hills') {
      // Breezy pastel windmill hillside air
      const gust = 0.5 + 0.5 * Math.sin(t * 0.52);
      windVol = 0.08 + gust * 0.11;
      windFreq = 820 + gust * 210;
      windQ = 1.5;
    }

    this.ambWaterFilter.frequency.setTargetAtTime(waterFreq, now, 0.35);
    this.ambWaterFilter.Q.setTargetAtTime(waterQ, now, 0.35);
    this.ambWaterGain.gain.setTargetAtTime(waterVol, now, 0.35);

    this.ambWindFilter.frequency.setTargetAtTime(windFreq, now, 0.35);
    this.ambWindFilter.Q.setTargetAtTime(windQ, now, 0.35);
    this.ambWindGain.gain.setTargetAtTime(windVol, now, 0.35);

    // 2. Delicate periodic biome accents (bird chirps, wind chimes, crystal shimmers)
    this.ambEventTimer -= dt;
    if (this.ambEventTimer > 0) return;
    this.ambEventTimer = rand(2.6, 5.4);

    if (mode === 'forest' || mode === 'meadow') {
      // Delicate high woodwind bird chirp (2-3 airy syllables)
      const base = rand(1780, 2380);
      this.tone(base, 0.075, 'sine', 0.032, base * rand(1.12, 1.24), true, 0);
      this.tone(base * 1.18, 0.09, 'sine', 0.028, base * 0.96, true, 0.095);
      if (Math.random() < 0.45) {
        this.tone(base * 1.28, 0.11, 'sine', 0.024, base * 1.08, true, 0.21);
      }
    } else if (mode === 'hills') {
      // Gentle warm pentatonic wind-chime pings
      const chimes = [880, 1046.5, 1174.7, 1318.5, 1568, 1760];
      const n = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const f = chimes[Math.floor(Math.random() * chimes.length)];
        this.tone(f, 0.65, 'sine', 0.026, 0, true, i * rand(0.11, 0.22));
      }
    } else if (mode === 'cavern' || mode === 'grotto' || mode === 'boss') {
      // Ethereal crystalline bell shimmer
      const crystals = [1046.5, 1244.5, 1568, 1864.7, 2093, 2349.3];
      const f = crystals[Math.floor(Math.random() * crystals.length)];
      this.tone(f, 0.85, 'sine', 0.028, 0, true, 0);
      this.tone(f * 1.5, 0.68, 'sine', 0.015, 0, true, 0.09);
    } else if (mode === 'marsh') {
      // Cozy nocturnal glow-marsh droplet chime
      const f = rand(520, 740);
      this.tone(f, 0.14, 'sine', 0.026, f * 1.32, true, 0);
    }
  },

  play(key, ...args) {
    const blocked = key === 'init' || key === 'toggle' || key === 'update' || key === 'play' || key === 'tone' || key === 'note' || key === 'shaker';
    if (!blocked && typeof this[key] === 'function') {
      return this[key](...args);
    }
    this.lastSfx = String(key || '');
    return undefined;
  },

  playDroneFluteNote(freq, dur = 1.9, vol = 0.068, wait = 0, graceFrom = 0) {
    if (!this.ready || this.muted || this.musicMuted || !this.fluteBus) return;
    if (!Number.isFinite(freq) || freq <= 0) return;
    const now = this.ctx.currentTime;
    const t = now + Math.max(0, wait);
    const f = Math.max(196, Math.min(1480, freq));

    // Warm hollow bamboo flute fundamental + delicate 2nd-harmonic overtone
    const o1 = this.ctx.createOscillator();
    o1.type = 'sine';
    const o2 = this.ctx.createOscillator();
    o2.type = 'triangle';
    if (graceFrom > 0) {
      o1.frequency.setValueAtTime(graceFrom, t);
      o1.frequency.exponentialRampToValueAtTime(f, t + 0.14);
      o2.frequency.setValueAtTime(graceFrom * 2, t);
      o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.14);
    } else {
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 2, t);
    }

    // Gentle human flute vibrato fading in during sustained hold
    const vib = this.ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 4.6 + Math.random() * 0.7;
    const vibGain = this.ctx.createGain();
    vibGain.gain.setValueAtTime(0.0001, t);
    vibGain.gain.linearRampToValueAtTime(f * 0.0055, t + Math.min(0.65, dur * 0.45));
    vib.connect(vibGain);
    vibGain.connect(o1.frequency);

    const o2Gain = this.ctx.createGain();
    o2Gain.gain.value = 0.16;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = f * 2.3;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0004, t);
    env.gain.linearRampToValueAtTime(vol, t + Math.min(0.32, dur * 0.28));
    env.gain.setTargetAtTime(vol * 0.62, t + Math.min(0.55, dur * 0.45), dur * 0.32);
    env.gain.exponentialRampToValueAtTime(0.0004, t + dur);

    o1.connect(lp);
    o2.connect(o2Gain);
    o2Gain.connect(lp);
    lp.connect(env);
    env.connect(this.fluteBus);

    // Subtle airy breath-chiff onset for authentic wooden flute warmth
    if (this.ambNoiseBuf) {
      const br = this.ctx.createBufferSource();
      br.buffer = this.ambNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = Math.min(3400, f * 2.1);
      bp.Q.value = 5.5;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.0004, t);
      bg.gain.linearRampToValueAtTime(vol * 0.34, t + 0.09);
      bg.gain.exponentialRampToValueAtTime(0.0003, t + Math.min(0.45, dur * 0.45));
      br.connect(bp);
      bp.connect(bg);
      bg.connect(this.fluteBus);
      br.start(t, Math.random() * 1.5, Math.min(0.5, dur));
    }

    o1.onended = () => { try { o1.disconnect(); o2.disconnect(); vib.disconnect(); lp.disconnect(); env.disconnect(); } catch {} };
    o1.start(t); o2.start(t); vib.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  },

  _updateDroneFlute(dt, mode) {
    if (!this.ready || !this.droneOsc1 || !this.droneOsc2) return;
    const now = this.ctx.currentTime;
    const sc = BIOME_SCALES[mode] || BIOME_SCALES.hub;
    // Tune continuous airy drone to the biome's peaceful open-fifth root
    const rootHz = clamp(sc[0] * 0.5, 196, 330);
    this.droneOsc1.frequency.setTargetAtTime(rootHz, now, 1.4);
    this.droneOsc2.frequency.setTargetAtTime(rootHz * 1.5, now, 1.4);
    if (this.droneAirFilter) this.droneAirFilter.frequency.setTargetAtTime(rootHz * 4.0, now, 1.4);

    if (this.muted || this.musicMuted) return;
    this.fluteTimer = (this.fluteTimer ?? 1.8) - dt;
    if (this.fluteTimer > 0) return;

    // Sparse, light, meditative 2-3 note pentatonic flute phrase with generous breathing pauses!
    const patterns = [
      [[0, 1.85], [2, 1.55], [4, 2.35]],
      [[4, 1.65], [2, 1.45], [0, 2.55]],
      [[2, 1.75], [3, 1.35], [5, 2.40]],
      [[5, 1.80], [4, 1.50], [2, 2.30]]
    ];
    const pat = patterns[(this.flutePhraseIdx++) % patterns.length];
    let offset = 0;
    for (let i = 0; i < pat.length; i++) {
      const [deg, noteDur] = pat[i];
      const f = sc[deg % sc.length];
      const grace = (i === 0 && Math.random() < 0.65) ? f * 0.89 : 0;
      this.playDroneFluteNote(f, noteDur, i === pat.length - 1 ? 0.062 : 0.052, offset, grace);
      offset += noteDur * 0.68;
    }
    this.fluteTimer = offset + rand(3.0, 5.8);
  },

  update(dt, biome) {
    const mode = biome === 'arcade'
      ? 'arcade'
      : (this.arcadeTheme || ((biome === 'hub' || biome === 'party') && this.jukeboxMode ? this.jukeboxMode : biome));
    this.currentTheme = mode || 'hub';
    if (!this.ready) return;
    this._updateAmbient(dt, biome || this.currentTheme);
    this._updateDroneFlute(dt, this.currentTheme);
    if (this.muted || this.musicMuted) return;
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
