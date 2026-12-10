// High-DPI 3D Crystal Blown-Glass Bottle renderer (back depth wash, wall shell, specular streaks, cork & guides).
import { BG_THEMES } from '../state.js';
import { computeBottleGeom, drawBottleEtchings, drawBottleInterior } from './bottle-shapes.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildShellCanvas(silCanvas, w, h, lipY, radius) {
  const shell = makeCanvas(w, h);
  const ctx = shell.getContext('2d');
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctx.drawImage(silCanvas, Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(silCanvas, 0, 0);
  ctx.clearRect(0, 0, w, Math.floor(lipY));
  ctx.globalCompositeOperation = 'source-over';
  return shell;
}

export class BottleRenderer {
  constructor(backCanvas, frontCanvas) {
    this.backCanvas = backCanvas;
    this.frontCanvas = frontCanvas;
    this.backCtx = backCanvas.getContext('2d');
    this.frontCtx = frontCanvas.getContext('2d');
    this.cacheKey = '';
    this.backCache = null;
    this.frontCache = null;
    this.corkAnim = 0;
  }

  ensureStaticCache(bottleId, w, h, darkBg) {
    const key = `${bottleId}|${w}|${h}|${darkBg ? 1 : 0}`;
    if (this.cacheKey === key && this.backCache && this.frontCache) return;
    this.cacheKey = key;
    const g = computeBottleGeom(w, h);
    const sil = makeCanvas(w, h);
    const sCtx = sil.getContext('2d');
    sCtx.fillStyle = '#ffffff';
    drawBottleInterior(sCtx, bottleId, g);
    this.backCache = this.renderBackLayer(sil, bottleId, g, w, h, darkBg);
    this.frontCache = this.renderFrontLayer(sil, bottleId, g, w, h, darkBg);
  }

  renderBackLayer(sil, _bottleId, g, w, h, darkBg) {
    const out = makeCanvas(w, h);
    const ctx = out.getContext('2d');
    this.drawCoaster(ctx, g, darkBg);
    const wash = makeCanvas(w, h);
    const wCtx = wash.getContext('2d');
    wCtx.drawImage(sil, 0, 0);
    wCtx.globalCompositeOperation = 'source-in';
    const grad = wCtx.createLinearGradient(g.cx - g.s, g.lipY, g.cx + g.s, g.baseY);
    grad.addColorStop(0, darkBg ? 'rgba(175, 228, 255, 0.16)' : 'rgba(120, 190, 235, 0.22)');
    grad.addColorStop(0.5, darkBg ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, darkBg ? 'rgba(130, 195, 245, 0.18)' : 'rgba(95, 165, 220, 0.24)');
    wCtx.fillStyle = grad;
    wCtx.fillRect(0, Math.floor(g.lipY), w, h - Math.floor(g.lipY));
    ctx.drawImage(wash, 0, 0);
    return out;
  }

  drawCoaster(ctx, g, darkBg) {
    const cw = g.s * 1.12;
    const cy = g.baseY + 12;
    ctx.save();
    ctx.fillStyle = darkBg ? 'rgba(0, 0, 0, 0.42)' : 'rgba(70, 50, 30, 0.16)';
    ctx.beginPath();
    ctx.ellipse(g.cx, cy + 8, cw * 1.05, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    const wood = ctx.createLinearGradient(g.cx - cw, cy, g.cx + cw, cy);
    wood.addColorStop(0, '#6e4a32');
    wood.addColorStop(0.5, '#b68558');
    wood.addColorStop(1, '#5d3d28');
    ctx.fillStyle = wood;
    ctx.strokeStyle = 'rgba(255, 226, 165, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(g.cx - cw, cy - 6, cw * 2, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  renderFrontLayer(sil, bottleId, g, w, h, darkBg) {
    const out = makeCanvas(w, h);
    const ctx = out.getContext('2d');
    this.paintInteriorGlint(ctx, sil, g, w, h);
    drawBottleEtchings(ctx, bottleId, g, darkBg);
    this.paintGlassShell(ctx, sil, g, w, h, darkBg);
    this.drawFlaredLip(ctx, g, darkBg);
    return out;
  }

  paintInteriorGlint(ctx, sil, g, w, h) {
    const glint = makeCanvas(w, h);
    const gCtx = glint.getContext('2d');
    gCtx.drawImage(sil, 0, 0);
    gCtx.globalCompositeOperation = 'source-in';
    const shine = gCtx.createLinearGradient(g.cx - g.s * 0.9, g.bodyTop, g.cx + g.s * 0.85, g.baseY);
    shine.addColorStop(0.06, 'rgba(255, 255, 255, 0.0)');
    shine.addColorStop(0.16, 'rgba(255, 255, 255, 0.34)');
    shine.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
    shine.addColorStop(0.84, 'rgba(200, 240, 255, 0.02)');
    shine.addColorStop(0.95, 'rgba(215, 245, 255, 0.22)');
    gCtx.fillStyle = shine;
    gCtx.fillRect(0, Math.floor(g.lipY), w, h - Math.floor(g.lipY));
    ctx.drawImage(glint, 0, 0);
  }

  paintGlassShell(ctx, sil, g, w, h, darkBg) {
    const outerRim = buildShellCanvas(sil, w, h, g.lipY, 9);
    const rCtx = outerRim.getContext('2d');
    rCtx.globalCompositeOperation = 'source-in';
    rCtx.fillStyle = darkBg ? 'rgba(130, 198, 246, 0.42)' : 'rgba(65, 118, 168, 0.42)';
    rCtx.fillRect(0, 0, w, h);
    ctx.drawImage(outerRim, 0, 0);

    const glassBody = buildShellCanvas(sil, w, h, g.lipY, 7);
    const bCtx = glassBody.getContext('2d');
    bCtx.globalCompositeOperation = 'source-in';
    const gGrad = bCtx.createLinearGradient(g.cx - g.s, g.lipY, g.cx + g.s, g.baseY);
    gGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    gGrad.addColorStop(0.25, 'rgba(175, 228, 255, 0.78)');
    gGrad.addColorStop(0.55, 'rgba(235, 250, 255, 0.88)');
    gGrad.addColorStop(0.82, 'rgba(135, 200, 245, 0.75)');
    gGrad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
    bCtx.fillStyle = gGrad;
    bCtx.fillRect(0, 0, w, h);
    ctx.drawImage(glassBody, 0, 0);

    const innerRim = buildShellCanvas(sil, w, h, g.lipY, 2.2);
    const iCtx = innerRim.getContext('2d');
    iCtx.globalCompositeOperation = 'source-in';
    iCtx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    iCtx.fillRect(0, 0, w, h);
    ctx.drawImage(innerRim, 0, 0);
  }

  drawFlaredLip(ctx, g, darkBg) {
    const lipW = (g.neckHalfW + 8) * 2;
    const lipH = 14;
    const lx = g.cx - lipW * 0.5;
    const ly = g.lipY - 5;
    ctx.save();
    const grad = ctx.createLinearGradient(lx, ly, lx + lipW, ly + lipH);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#bae6fd');
    grad.addColorStop(0.7, '#e0f2fe');
    grad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = grad;
    ctx.strokeStyle = darkBg ? 'rgba(255,255,255,0.65)' : 'rgba(65, 118, 168, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(lx, ly, lipW, lipH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  render(state, order, fillRatio, tick) {
    const w = this.backCanvas.width;
    const h = this.backCanvas.height;
    this.backCtx.clearRect(0, 0, w, h);
    this.frontCtx.clearRect(0, 0, w, h);
    if (state.mode !== 'bottles') {
      this.corkAnim = 0;
      return;
    }
    const theme = BG_THEMES.find((t) => t.id === state.bgTheme) || BG_THEMES[0];
    const darkBg = Boolean(theme.dark || state.cameraEnabled);
    this.ensureStaticCache(state.bottleId, w, h, darkBg);
    this.backCtx.drawImage(this.backCache, 0, 0);
    this.frontCtx.drawImage(this.frontCache, 0, 0);
    const g = computeBottleGeom(w, h);
    if (order) this.drawOrderGuides(this.frontCtx, g, order, darkBg);
    this.drawCorkOrHint(this.frontCtx, g, state.bottleCorked, fillRatio, tick);
  }

  drawOrderGuides(ctx, g, order, darkBg) {
    const gx = g.cx + g.s * 1.14;
    const span = g.baseY - g.bodyTop;
    const labels = ['Base', 'Mid', 'Top'];
    ctx.save();
    ctx.font = '700 11px Fredoka, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    order.bands.forEach((hex, idx) => {
      const y = g.baseY - span * (0.20 + idx * 0.30);
      ctx.strokeStyle = darkBg ? 'rgba(255,255,255,0.52)' : 'rgba(65, 90, 125, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx - 34, y);
      ctx.lineTo(gx - 12, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = hex;
      ctx.strokeStyle = darkBg ? '#ffffff' : '#2b2048';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gx, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkBg ? 'rgba(240,235,255,0.85)' : 'rgba(42,30,68,0.8)';
      ctx.fillText(labels[idx], gx + 16, y);
    });
    ctx.restore();
  }

  drawCorkOrHint(ctx, g, corked, fillRatio, tick) {
    ctx.save();
    if (corked) {
      this.corkAnim = Math.min(1, this.corkAnim + 0.08);
      const drop = (1 - this.corkAnim) * 44;
      const topW = g.neckHalfW * 1.95;
      const botW = g.neckHalfW * 1.55;
      const topY = g.lipY - 26 - drop;
      const botY = g.lipY + 12 - drop;
      const corkGrad = ctx.createLinearGradient(g.cx - topW * 0.5, topY, g.cx + topW * 0.5, botY);
      corkGrad.addColorStop(0, '#e3ad7a');
      corkGrad.addColorStop(0.55, '#c68b59');
      corkGrad.addColorStop(1, '#8c5a32');
      ctx.fillStyle = corkGrad;
      ctx.strokeStyle = '#5c381b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(g.cx - topW * 0.5, topY);
      ctx.lineTo(g.cx + topW * 0.5, topY);
      ctx.lineTo(g.cx + botW * 0.5, botY);
      ctx.lineTo(g.cx - botW * 0.5, botY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    this.corkAnim = 0;
    if (fillRatio < 0.05) {
      const py = g.lipY - 28 + Math.sin(tick * 0.1) * 3;
      ctx.fillStyle = 'rgba(26, 18, 48, 0.84)';
      ctx.beginPath();
      ctx.roundRect(g.cx - 56, py - 13, 112, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = '700 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⬇️ Pour Here!', g.cx, py);
    }
    ctx.restore();
  }
}
