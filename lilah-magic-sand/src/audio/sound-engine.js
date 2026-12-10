// Procedural Web Audio API sound engine: stereo ASMR falling-sand synth + UI/Party SFX.
import { MAT } from '../state.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sandGain = null;
    this.filter = null;
    this.panner = null;
    this.muted = false;
    this.started = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.started) this.setupSandLoop();
  }

  setupSandLoop() {
    if (!this.ctx) return;
    this.started = true;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = (white * 0.45 + last * 1.6) * 0.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'bandpass';
    this.filter.frequency.value = 2100;
    this.filter.Q.value = 0.85;

    this.panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    this.sandGain = this.ctx.createGain();
    this.sandGain.gain.value = 0;

    if (this.panner) {
      src.connect(this.filter).connect(this.panner).connect(this.sandGain).connect(this.ctx.destination);
    } else {
      src.connect(this.filter).connect(this.sandGain).connect(this.ctx.destination);
    }
    src.start();
  }

  updateSandSound(stats, material, panNormX, muted) {
    this.muted = muted;
    if (!this.ctx || !this.sandGain) return;
    const now = this.ctx.currentTime;
    if (muted) {
      this.sandGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const energy = stats.falling * 0.00055 + stats.sliding * 0.00035;
    const targetGain = Math.min(0.22, energy);
    this.sandGain.gain.setTargetAtTime(targetGain, now, 0.06);

    const freq = material === MAT.WATER ? 680 : material === MAT.GLITTER ? 3200 : material === MAT.FIZZ ? 4100 : 2100;
    this.filter.frequency.setTargetAtTime(freq, now, 0.08);
    if (this.panner) {
      const pan = Math.max(-0.85, Math.min(0.85, (panNormX - 0.5) * 1.6));
      this.panner.pan.setTargetAtTime(pan, now, 0.06);
    }
  }

  playTone(freq, duration = 0.14, type = 'sine', vol = 0.12) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playSparkle() {
    this.playTone(784, 0.12, 'triangle', 0.1);
    setTimeout(() => this.playTone(1046, 0.16, 'triangle', 0.09), 55);
  }

  playCorkPop() {
    this.playTone(180, 0.08, 'sine', 0.18);
    setTimeout(() => this.playTone(520, 0.14, 'triangle', 0.14), 50);
  }

  playCelebrate() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.22, 'triangle', 0.13), idx * 75);
    });
  }
}
