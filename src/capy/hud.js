// ============================================================================
// SLIM CANVAS2D HUD BRIDGE & DEBUG TELEMETRY OVERLAY
// All player HUD, menus, maps, & closets now render via tactile DOM (#ui-root).
// ============================================================================
import { rrect } from './config.js';
import { App } from './state.js';

export function drawDebugOverlay(ctxOrApp = App, maybeW, maybeApp) {
  const isAppFirst = ctxOrApp && typeof ctxOrApp === 'object' && ('debug' in ctxOrApp || 'engine' in ctxOrApp);
  const appRef = isAppFirst ? ctxOrApp : (maybeApp || App);
  if (!appRef?.debug?.open || !appRef.engine) return;
  const ctx = isAppFirst ? appRef.engine.hudCtx : (ctxOrApp || appRef.engine.hudCtx);
  const W = isAppFirst ? appRef.engine.getSize().W : (Number(maybeW) || appRef.engine.getSize().W);
  if (!ctx) return;

  const d = appRef.debug;
  const q = appRef.quality;
  const dpr = appRef.renderer ? appRef.renderer.getPixelRatio() : 1;
  const dw = 240, dh = 166, dx = W - dw - 15, dy = 70;

  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 34, 0.88)';
  rrect(ctx, dx, dy, dw, dh, 14);
  ctx.fill();
  ctx.strokeStyle = '#72efdd';
  ctx.lineWidth = 2;
  rrect(ctx, dx, dy, dw, dh, 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#72efdd';
  ctx.font = '700 13px Fredoka, monospace';
  ctx.fillText('DEBUG TELEMETRY [`]', dx + 12, dy + 10);

  ctx.fillStyle = '#fff';
  ctx.font = '600 12px monospace';
  const lines = [
    `FPS:     ${Math.round(d.fps)} (${d.avgMs.toFixed(1)} ms)`,
    `p95:     ${d.p95Ms.toFixed(1)} ms`,
    `Quality: ${q.mode} / ${q.tier}`,
    `DPR:     ${dpr.toFixed(2)}`,
    `Calls:   ${d.calls}`,
    `Tris:    ${d.tris.toLocaleString()}`,
    `Geos/Tx: ${d.geos} / ${d.tex}`
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, dx + 12, dy + 32 + i * 18));
  ctx.restore();
}

export function drawHUD(_t, appRef = App) {
  drawDebugOverlay(appRef);
}

export function updateAndDrawTitle(t, renderScene, appRef = App) {
  const { P } = appRef;
  P.x = 0;
  P.z = 1.2;
  P.y = 0.2;
  P.inSpa = true;
  P.zen = true;
  if (renderScene) renderScene(t);
  drawDebugOverlay(appRef);
}

export function updateAndDrawName(_t, appRef = App) {
  drawDebugOverlay(appRef);
}

export function updateAndDrawDiff(appRef = App) {
  drawDebugOverlay(appRef);
}

export function updateAndDrawGlam(_t, appRef = App) {
  drawDebugOverlay(appRef);
}

export function updateAndDrawRescue(t, renderScene, appRef = App) {
  if (renderScene) renderScene(t);
  drawDebugOverlay(appRef);
}

export function updateAndDrawPause(t, renderScene, appRef = App) {
  if (renderScene) renderScene(t);
  drawDebugOverlay(appRef);
}
