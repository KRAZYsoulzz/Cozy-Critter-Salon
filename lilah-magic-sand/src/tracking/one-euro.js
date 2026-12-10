// 1-Euro Filter (1D & 2D) for silky-smooth yet snappy hand and body tracking coordinates.

function smoothingAlpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / Math.max(0.001, dt));
}

export class OneEuroFilter {
  constructor(minCutoff = 1.3, beta = 0.02, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.hasLast = false;
    this.xPrev = 0;
    this.dxPrev = 0;
  }

  reset() {
    this.hasLast = false;
  }

  filter(x, dt) {
    if (!this.hasLast) {
      this.hasLast = true;
      this.xPrev = x;
      this.dxPrev = 0;
      return x;
    }
    const safeDt = Math.max(0.004, Math.min(0.2, dt));
    const dx = (x - this.xPrev) / safeDt;
    const ed = this.dxPrev + smoothingAlpha(this.dCutoff, safeDt) * (dx - this.dxPrev);
    const cutoff = this.minCutoff + this.beta * Math.abs(ed);
    const filtered = this.xPrev + smoothingAlpha(cutoff, safeDt) * (x - this.xPrev);
    this.xPrev = filtered;
    this.dxPrev = ed;
    return filtered;
  }
}

export class PointFilter2D {
  constructor(minCutoff = 1.3, beta = 0.02) {
    this.fx = new OneEuroFilter(minCutoff, beta);
    this.fy = new OneEuroFilter(minCutoff, beta);
  }

  filter(x, y, dt) {
    return { x: this.fx.filter(x, dt), y: this.fy.filter(y, dt) };
  }

  reset() {
    this.fx.reset();
    this.fy.reset();
  }
}
