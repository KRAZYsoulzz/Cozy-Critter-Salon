// Flat typed-array falling-sand grid, pour nozzle, snapshot serialization, and surface cache.
import { MAT } from '../state.js';
import { clampByte, packAbgr } from '../color/palettes.js';

export class SandGrid {
  constructor(width = 480, height = 270) {
    this.resize(width, height);
  }

  resize(width, height) {
    const w = Math.max(160, width | 0);
    const h = Math.max(120, height | 0);
    this.w = w;
    this.h = h;
    this.size = w * h;
    this.type = new Uint8Array(this.size);
    this.color = new Uint32Array(this.size);
    this.meta = new Uint8Array(this.size);
    this.updated = new Uint8Array(this.size);
    this.bodyMask = new Uint8Array(this.size);
    this.surfaceY = new Int16Array(w);
    this.surfaceY.fill(h - 1);
    this.frameParity = 1;
    this.grainCount = 0;
    this.bottleInteriorCount = 0;
  }

  clearDynamic() {
    let kept = 0;
    for (let i = 0; i < this.size; i++) {
      if (this.type[i] === MAT.BOTTLE_WALL) {
        kept++;
        continue;
      }
      this.type[i] = MAT.EMPTY;
      this.color[i] = 0;
      this.meta[i] = 0;
    }
    this.grainCount = 0;
    this.recomputeSurfaceY();
    return kept;
  }

  clearAll() {
    this.type.fill(MAT.EMPTY);
    this.color.fill(0);
    this.meta.fill(0);
    this.bodyMask.fill(0);
    this.grainCount = 0;
    this.bottleInteriorCount = 0;
    this.surfaceY.fill(this.h - 1);
  }

  clearBodyMask() {
    this.bodyMask.fill(0);
  }

  getSurfaceY(gx) {
    const x = gx < 0 ? 0 : gx >= this.w ? this.w - 1 : gx | 0;
    return this.surfaceY[x];
  }

  recomputeSurfaceY() {
    let count = 0;
    for (let x = 0; x < this.w; x++) {
      let top = this.h - 1;
      for (let y = 0; y < this.h; y++) {
        const t = this.type[y * this.w + x];
        if (t !== MAT.EMPTY) {
          if (t !== MAT.BOTTLE_WALL) count++;
          if (top === this.h - 1 && t !== MAT.BOTTLE_WALL) top = y;
        }
      }
      this.surfaceY[x] = top;
    }
    this.grainCount = count;
  }

  isEmptyCell(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return false;
    const idx = y * this.w + x;
    return this.type[idx] === MAT.EMPTY && this.bodyMask[idx] === 0;
  }

  setCell(x, y, mat, col, metaVal = 0) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return false;
    const idx = y * this.w + x;
    if (this.type[idx] === MAT.BOTTLE_WALL && mat !== MAT.BOTTLE_WALL) return false;
    if (mat !== MAT.EMPTY && this.bodyMask[idx] === 1) return false;
    this.type[idx] = mat;
    this.color[idx] = col;
    this.meta[idx] = metaVal;
    this.updated[idx] = this.frameParity;
    if (mat !== MAT.EMPTY && mat !== MAT.BOTTLE_WALL && y < this.surfaceY[x]) {
      this.surfaceY[x] = y;
    }
    return true;
  }

  pourDisc(cx, cy, radius, mat, state, colorEngine) {
    const r = Math.max(1, radius | 0);
    const solid = mat === MAT.GLASS;
    const density = mat === MAT.FIZZ ? 0.48 : mat === MAT.SEED ? 0.14 : mat === MAT.SNOW ? 0.42 : 0.78;
    const organicJitter = (mat === MAT.SAND || mat === MAT.GLITTER || mat === MAT.SNOW) ? (Math.random() - 0.5) * 1.8 : 0;
    const metaVal = mat === MAT.FIZZ ? 18 : (mat === MAT.SEED || mat === MAT.GLASS) ? 1 : 2;
    const rSq = r * r;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > rSq) continue;
        if (!solid && Math.random() > density) continue;
        const gx = (cx + dx + organicJitter) | 0;
        const gy = (cy + dy) | 0;
        if (!this.isEmptyCell(gx, gy)) continue;
        const col = this.pickMaterialColor(mat, gx, gy, state, colorEngine);
        this.setCell(gx, gy, mat, col, metaVal);
      }
    }
  }

  pickMaterialColor(mat, gx, gy, state, colorEngine) {
    if (mat === MAT.GLASS) {
      const shade = 210 + ((gx + gy) & 15);
      return packAbgr(shade, clampByte(shade + 25), 255, 255);
    }
    if (mat === MAT.WATER) {
      const blue = 195 + (Math.random() * 50) | 0;
      return packAbgr(70, clampByte(blue - 25), 255, 255);
    }
    if (mat === MAT.SNOW) {
      const v = 238 + (Math.random() * 17) | 0;
      return packAbgr(v, v, 255, 255);
    }
    if (mat === MAT.SEED) return packAbgr(110, 195, 78, 255);
    if (mat === MAT.FIZZ) return colorEngine.sampleGrainColor(state, this, gx, gy);
    return colorEngine.sampleGrainColor(state, this, gx, gy);
  }

  pourSegment(x0, y0, x1, y1, radius, mat, state, colorEngine) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1, radius * 0.45);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.pourDisc(x0 + dx * t, y0 + dy * t, radius, mat, state, colorEngine);
    }
  }

  captureSnapshot() {
    return {
      w: this.w,
      h: this.h,
      type: new Uint8Array(this.type),
      color: new Uint32Array(this.color),
      meta: new Uint8Array(this.meta)
    };
  }

  restoreSnapshot(snap) {
    if (!snap || snap.w !== this.w || snap.h !== this.h) return false;
    this.type.set(snap.type);
    this.color.set(snap.color);
    this.meta.set(snap.meta);
    this.recomputeSurfaceY();
    return true;
  }
}
