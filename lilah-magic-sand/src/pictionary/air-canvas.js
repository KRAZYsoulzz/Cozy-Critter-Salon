// Floating Pictionary Air vector canvas: Neon Glow Wand, Rainbow Ribbon, Head-Pinned Props, and Sand-ify Explosion.
import { MAT } from '../state.js';
import { hexToRgb, hslToRgb, packAbgr, rgbToHex } from '../color/palettes.js';

export class AirCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.strokes = [];
    this.activeStrokes = new Map(); // pointerId -> stroke
    this.sparkles = [];
    this.hueClock = 0;
  }

  clear() {
    this.strokes = [];
    this.activeStrokes.clear();
    this.sparkles = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  undoLastStroke() {
    if (this.strokes.length > 0) this.strokes.pop();
  }

  startOrExtendStroke(pointerId, nx, ny, opts) {
    const { brush, colorHex, widthPx, pinned, headAnchor } = opts;
    let stroke = this.activeStrokes.get(pointerId);
    const point = this.toStoredPoint(nx, ny, pinned, headAnchor);
    if (!stroke) {
      stroke = { brush, colorHex, widthPx, pinned: Boolean(pinned && headAnchor), pts: [point] };
      this.activeStrokes.set(pointerId, stroke);
      this.strokes.push(stroke);
      return;
    }
    const last = stroke.pts[stroke.pts.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.004) return;
    stroke.pts.push(point);
    this.spawnSparkle(nx, ny, colorHex);
  }

  endStroke(pointerId) {
    this.activeStrokes.delete(pointerId);
  }

  toStoredPoint(nx, ny, pinned, headAnchor) {
    if (pinned && headAnchor) {
      const s = Math.max(0.06, headAnchor.scale);
      return { x: (nx - headAnchor.x) / s, y: (ny - headAnchor.y) / s };
    }
    return { x: nx, y: ny };
  }

  resolveScreenPoint(pt, stroke, headAnchor, w, h) {
    if (stroke.pinned && headAnchor) {
      const s = Math.max(0.06, headAnchor.scale);
      return { x: (headAnchor.x + pt.x * s) * w, y: (headAnchor.y + pt.y * s) * h };
    }
    return { x: pt.x * w, y: pt.y * h };
  }

  spawnSparkle(nx, ny, colorHex) {
    if (this.sparkles.length > 90) return;
    this.sparkles.push({
      x: nx,
      y: ny,
      vx: (Math.random() - 0.5) * 0.002,
      vy: (Math.random() - 0.5) * 0.002,
      life: 1.0,
      colorHex
    });
  }

  spawnCelebrateBurst() {
    const colors = ['#ffd166', '#ff85c0', '#4cc9f0', '#06d6a0', '#ff595e'];
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const spd = 0.003 + Math.random() * 0.006;
      this.sparkles.push({
        x: 0.5 + (Math.random() - 0.5) * 0.16,
        y: 0.42 + (Math.random() - 0.5) * 0.12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.002,
        life: 1.3,
        colorHex: colors[i % colors.length]
      });
    }
  }

  drawStroke(ctx, stroke, headAnchor, w, h) {
    if (stroke.pts.length === 0) return;
    const pts = stroke.pts.map((p) => this.resolveScreenPoint(p, stroke, headAnchor, w, h));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.brush === 'ribbon') {
      this.drawRainbowRibbon(ctx, pts, stroke.widthPx);
      ctx.restore();
      return;
    }
    ctx.shadowColor = stroke.colorHex;
    ctx.shadowBlur = stroke.widthPx * 1.9;
    ctx.strokeStyle = stroke.colorHex;
    ctx.lineWidth = stroke.widthPx * 1.5;
    this.traceSmoothPath(ctx, pts);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, stroke.widthPx * 0.55);
    this.traceSmoothPath(ctx, pts);
    ctx.stroke();
    ctx.restore();
  }

  drawRainbowRibbon(ctx, pts, widthPx) {
    for (let i = 1; i < pts.length; i++) {
      const hue = (i * 14 + this.hueClock) % 360;
      const col = rgbToHex(...hslToRgb(hue, 0.95, 0.6));
      ctx.shadowColor = col;
      ctx.shadowBlur = widthPx * 1.5;
      ctx.strokeStyle = col;
      ctx.lineWidth = widthPx * 1.45;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
  }

  traceSmoothPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  render(dt, headAnchor, hiddenForBlind) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.hueClock = (this.hueClock + dt * 90) % 360;
    this.ctx.clearRect(0, 0, w, h);
    if (hiddenForBlind) {
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      this.ctx.font = '700 18px Fredoka, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('🙈 Blind Picturist Active — Guessers Watch the Magic!', w * 0.5, h - 96);
      return;
    }
    for (const stroke of this.strokes) {
      this.drawStroke(this.ctx, stroke, headAnchor, w, h);
    }
    this.renderSparkles(dt, w, h);
  }

  renderSparkles(dt, w, h) {
    const next = [];
    for (const sp of this.sparkles) {
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= dt * 2.2;
      if (sp.life <= 0) continue;
      this.ctx.fillStyle = sp.colorHex;
      this.ctx.globalAlpha = Math.max(0, sp.life);
      this.ctx.beginPath();
      this.ctx.arc(sp.x * w, sp.y * h, 4 * sp.life, 0, Math.PI * 2);
      this.ctx.fill();
      next.push(sp);
    }
    this.ctx.globalAlpha = 1;
    this.sparkles = next;
  }

  sandifyIntoGrid(grid, headAnchor) {
    let spawned = 0;
    for (const stroke of this.strokes) {
      const pts = stroke.pts;
      for (let i = 0; i < pts.length; i++) {
        const sp = this.resolveScreenPoint(pts[i], stroke, headAnchor, grid.w, grid.h);
        const col = stroke.brush === 'ribbon'
          ? packAbgr(...hslToRgb((i * 18) % 360, 0.95, 0.6), 255)
          : packAbgr(...hexToRgb(stroke.colorHex), 255);
        spawned += burstGrainCluster(grid, sp.x, sp.y, col);
      }
    }
    this.clear();
    grid.recomputeSurfaceY();
    return spawned;
  }
}

function burstGrainCluster(grid, cx, cy, col) {
  let count = 0;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 10) continue;
      const gx = (cx + dx) | 0;
      const gy = (cy + dy) | 0;
      if (grid.isEmptyCell(gx, gy)) {
        const mat = ((gx + gy) & 3) === 0 ? MAT.GLOW : MAT.GLITTER;
        if (grid.setCell(gx, gy, mat, col, 1)) count++;
      }
    }
  }
  return count;
}
