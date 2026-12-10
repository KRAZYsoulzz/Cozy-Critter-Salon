// Color cycling engine: Bullseye stack, Color Shifter drift, Photo Sand sampler, and natural grain speckle.
import { clampByte, hexToRgb, hslToRgb, lerpRgb, packAbgr } from './palettes.js';
import { samplePhotoColor } from './photo-sand.js';

export class ColorEngine {
  constructor() {
    this.phase = 0;
    this.shifterHue = 330;
    this.lastPreviewRgb = [255, 122, 89];
    this.randState = 0x9e3779b9;
  }

  nextSpeckle() {
    let x = this.randState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.randState = x >>> 0;
    return ((this.randState & 31) - 15) * 0.65; // ~[-10, +10] organic grain warmth
  }

  advance(dt, state) {
    if (state.colorMode === 'shifter') {
      const rate = 20 + state.shifterSpeed * 140;
      this.shifterHue = (this.shifterHue + dt * rate) % 360;
      const wave = 0.56 + Math.sin(this.shifterHue * 0.05) * 0.12;
      this.lastPreviewRgb = hslToRgb(this.shifterHue, 0.88, wave);
      return;
    }
    const stack = state.colorStack;
    if (!stack || stack.length === 0) return;
    if (stack.length === 1) {
      this.lastPreviewRgb = hexToRgb(stack[0]);
      return;
    }
    const speed = 0.18 + state.cycleRate * 2.4;
    this.phase = (this.phase + dt * speed) % stack.length;
    this.lastPreviewRgb = this.sampleStackRgb(state);
  }

  sampleStackRgb(state) {
    const stack = state.colorStack;
    if (!stack || stack.length === 0) return [255, 130, 160];
    if (stack.length === 1) return hexToRgb(stack[0]);
    const idx = Math.floor(this.phase) % stack.length;
    if (!state.smoothBlend) return hexToRgb(stack[idx]);
    const nextIdx = (idx + 1) % stack.length;
    const frac = this.phase - Math.floor(this.phase);
    return lerpRgb(hexToRgb(stack[idx]), hexToRgb(stack[nextIdx]), frac);
  }

  setShifterFromHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    const d = max - min;
    if (d < 0.001) return;
    let h = 0;
    if (max === r / 255) h = ((g - b) / 255 / d) % 6;
    else if (max === g / 255) h = (b - r) / 255 / d + 2;
    else h = (r - g) / 255 / d + 4;
    this.shifterHue = ((h * 60) + 360) % 360;
  }

  sampleGrainColor(state, grid, gx, gy) {
    let rgb;
    if (state.colorMode === 'photo') {
      const nx = Math.max(0, Math.min(0.999, gx / grid.w));
      const sy = state.photoSampleMode === 'reveal' ? grid.getSurfaceY(gx) : gy;
      const ny = Math.max(0, Math.min(0.999, sy / grid.h));
      rgb = samplePhotoColor(nx, ny);
    } else if (state.colorMode === 'shifter') {
      rgb = this.lastPreviewRgb;
    } else {
      rgb = this.sampleStackRgb(state);
    }
    const speck = this.nextSpeckle();
    return packAbgr(
      clampByte(rgb[0] + speck),
      clampByte(rgb[1] + speck),
      clampByte(rgb[2] + speck),
      255
    );
  }
}
