// High-speed ImageData pixel renderer + vector fingertip tracking reticle, pose aura, and rain clouds.
import { BG_THEMES, MAT } from '../state.js';
import { hexToRgb, packAbgr } from '../color/palettes.js';

export class SandRenderer {
  constructor(sandCanvas, hudCanvas) {
    this.sandCanvas = sandCanvas;
    this.hudCanvas = hudCanvas;
    this.sandCtx = sandCanvas.getContext('2d', { alpha: true });
    this.hudCtx = hudCanvas.getContext('2d');
    this.offCanvas = document.createElement('canvas');
    this.offCtx = this.offCanvas.getContext('2d');
    this.glowCanvas = document.createElement('canvas');
    this.glowCtx = this.glowCanvas.getContext('2d');
    this.imageData = null;
    this.img32 = null;
    this.glowData = null;
    this.glow32 = null;
  }

  syncGridSize(grid) {
    if (this.offCanvas.width === grid.w && this.offCanvas.height === grid.h) return;
    this.offCanvas.width = grid.w;
    this.offCanvas.height = grid.h;
    this.glowCanvas.width = grid.w;
    this.glowCanvas.height = grid.h;
    this.imageData = this.offCtx.createImageData(grid.w, grid.h);
    this.img32 = new Uint32Array(this.imageData.data.buffer);
    this.glowData = this.glowCtx.createImageData(grid.w, grid.h);
    this.glow32 = new Uint32Array(this.glowData.data.buffer);
  }

  getBgPacked(_state) {
    return 0x00000000;
  }

  blitGridPixels(grid, state, tick) {
    this.syncGridSize(grid);
    const { type, color, bodyMask, size } = grid;
    const img32 = this.img32;
    const glow32 = this.glow32;
    const showAura = state.bodyCollidersOn;
    const bodyAura = (state.cameraEnabled || state.bgTheme === 'camera')
      ? packAbgr(110, 235, 255, 65)
      : packAbgr(255, 214, 130, 145);
    const sparkleWhite = packAbgr(255, 252, 235, 255);
    let hasGlow = false;

    for (let i = 0; i < size; i++) {
      const t = type[i];
      if (t === MAT.EMPTY || t === MAT.BOTTLE_WALL) {
        img32[i] = (t === MAT.EMPTY && showAura && bodyMask[i]) ? bodyAura : 0;
        glow32[i] = 0;
        continue;
      }
      let px = color[i];
      if (t === MAT.GLITTER && (((i * 2654435761 + (tick >> 2)) >>> 27) === 0)) px = sparkleWhite;
      else if (t === MAT.WATER && (((i + tick) & 31) === 0)) px = packAbgr(180, 240, 255, 255);
      img32[i] = px;
      if (t === MAT.GLOW) { glow32[i] = px; hasGlow = true; }
      else glow32[i] = 0;
    }
    return hasGlow;
  }

  renderSand(grid, state, tick) {
    const hasGlow = this.blitGridPixels(grid, state, tick);
    this.offCtx.putImageData(this.imageData, 0, 0);
    const cw = this.sandCanvas.width;
    const ch = this.sandCanvas.height;
    this.sandCtx.clearRect(0, 0, cw, ch);
    this.sandCtx.imageSmoothingEnabled = false;
    this.sandCtx.drawImage(this.offCanvas, 0, 0, cw, ch);
    if (hasGlow) {
      this.glowCtx.putImageData(this.glowData, 0, 0);
      this.sandCtx.save();
      this.sandCtx.globalCompositeOperation = 'lighter';
      this.sandCtx.filter = 'blur(8px)';
      this.sandCtx.drawImage(this.glowCanvas, 0, 0, cw, ch);
      this.sandCtx.restore();
    }
  }

  renderOverlay(ctx, vm) {
    const { w, h, state, pointers, airButtons, poses, activeHex, tick } = vm;
    ctx.clearRect(0, 0, w, h);
    if (state.bgTheme === 'midnight' && !state.cameraEnabled) this.drawTwinkleStars(ctx, w, h, tick);
    if (state.bodyCollidersOn) this.drawBodyAuraOutline(ctx, w, h, poses, state.skyWaterfallOn, tick);
    this.drawAirButtons(ctx, w, h, airButtons);
    this.drawPointers(ctx, w, h, pointers, state, activeHex);
  }

  drawTwinkleStars(ctx, w, h, tick) {
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const sx = (((i * 197 + 41) % 997) / 997) * w;
      const sy = (((i * 313 + 73) % 991) / 991) * (h * 0.65);
      const alpha = 0.25 + 0.55 * Math.abs(Math.sin(tick * 0.03 + i));
      ctx.fillStyle = `rgba(255, 248, 210, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 2) + 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBodyAuraOutline(ctx, w, h, poses, waterfallOn, tick) {
    ctx.save();
    if (waterfallOn) {
      const cy = Math.round(h * 0.21);
      for (let k = 0; k < 4; k++) {
        const rx = ((k + 0.5) / 4 + Math.sin(tick * 0.03 + k) * 0.08) * w;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.strokeStyle = 'rgba(130, 195, 240, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx - 14, cy + 5, 12, 0, Math.PI * 2);
        ctx.arc(rx, cy, 16, 0, Math.PI * 2);
        ctx.arc(rx + 14, cy + 5, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (!poses || poses.length === 0) { ctx.restore(); return; }
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.65)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    for (const f of poses) {
      const lm = f.landmarks;
      if (!lm || lm.length < 17) continue;
      const px = (idx) => (f.mirror !== false ? 1 - lm[idx].x : lm[idx].x) * w;
      const py = (idx) => lm[idx].y * h;
      ctx.beginPath();
      ctx.moveTo(px(15), py(15));
      ctx.lineTo(px(13), py(13));
      ctx.lineTo(px(11), py(11));
      ctx.lineTo(px(12), py(12));
      ctx.lineTo(px(14), py(14));
      ctx.lineTo(px(16), py(16));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAirButtons(ctx, w, h, buttons) {
    if (!buttons || buttons.length === 0) return;
    ctx.save();
    for (const btn of buttons) {
      const bx = btn.nx * w;
      const by = btn.ny * h;
      const r = btn.radiusPx || 34;
      ctx.fillStyle = 'rgba(24, 18, 44, 0.74)';
      ctx.strokeStyle = btn.progress > 0 ? '#ffd166' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (btn.progress > 0) {
        ctx.strokeStyle = '#06d6a0';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(bx, by, r + 5, -Math.PI / 2, -Math.PI / 2 + btn.progress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 17px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.icon, bx, by - 5);
      ctx.font = '600 11px Fredoka, sans-serif';
      ctx.fillText(btn.label, bx, by + 14);
    }
    ctx.restore();
  }

  drawPointers(ctx, w, h, pointers, state, activeHex) {
    if (!pointers || pointers.length === 0) return;
    const hasCameraHand = pointers.some((p) => p.landmarks);
    ctx.save();
    for (const p of pointers) {
      if (p.id === 'mouse' && hasCameraHand && !p.pouring && !state.autoFlow) continue;
      if (p.landmarks) this.drawHandSkeleton(ctx, p.landmarks, w, h, p.pouring);
      this.drawCursorReticle(ctx, p, w, h, state, activeHex);
    }
    ctx.restore();
  }

  drawHandSkeleton(ctx, lm, w, h, active) {
    ctx.strokeStyle = active ? 'rgba(255, 209, 102, 0.72)' : 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = active ? 3 : 2;
    ctx.beginPath();
    [5, 6, 7, 8].forEach((idx, i) => {
      const sx = lm[idx].x * w;
      const sy = lm[idx].y * h;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
    ctx.fillStyle = active ? '#ffd166' : 'rgba(255, 255, 255, 0.55)';
    for (const idx of [5, 6, 7, 12, 16, 20]) {
      ctx.beginPath();
      ctx.arc(lm[idx].x * w, lm[idx].y * h, idx < 8 ? 3.2 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCursorReticle(ctx, p, w, h, state, activeHex) {
    const x = p.x * w;
    const y = p.y * h;
    const pouring = p.landmarks ? p.pouring : (p.pouring || state.autoFlow);
    if (pouring) {
      ctx.strokeStyle = '#ffd166';
      ctx.fillStyle = activeHex || '#ff85c0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (p.landmarks && !p.hoveringAirBtn) {
        ctx.fillStyle = 'rgba(20, 14, 38, 0.78)';
        ctx.beginPath();
        ctx.roundRect(x - 32, y + 16, 64, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#e5dcff';
        ctx.font = '600 10px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Point ☝️', x, y + 25);
      }
    }
    if (p.peaceProgress > 0.05) {
      ctx.strokeStyle = '#ff85c0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 21, -Math.PI / 2, -Math.PI / 2 + p.peaceProgress * Math.PI * 2);
      ctx.stroke();
    }
  }
}
