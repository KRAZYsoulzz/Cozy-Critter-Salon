// Rasterizes PoseLandmarker body skeletons (head + shoulders + arms) into sand grid bodyMask colliders.

function stampCircle(grid, cx, cy, r) {
  const rad = Math.max(2, r | 0);
  const rSq = rad * rad;
  const minX = Math.max(0, (cx - rad) | 0);
  const maxX = Math.min(grid.w - 1, (cx + rad) | 0);
  const minY = Math.max(0, (cy - rad) | 0);
  const maxY = Math.min(grid.h - 1, (cy + rad) | 0);
  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    const row = y * grid.w;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= rSq) grid.bodyMask[row + x] = 1;
    }
  }
}

function stampCapsule(grid, ax, ay, bx, by, r) {
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, r * 0.55)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    stampCircle(grid, ax + (bx - ax) * t, ay + (by - ay) * t, r);
  }
}

function pt(lm, idx, grid, mirror) {
  const p = lm[idx];
  if (!p || (p.visibility !== undefined && p.visibility < 0.35)) return null;
  const nx = mirror ? 1 - p.x : p.x;
  return { x: nx * grid.w, y: p.y * grid.h };
}

function rasterizeSinglePose(grid, lm, mirror) {
  const nose = pt(lm, 0, grid, mirror);
  const lEar = pt(lm, 7, grid, mirror);
  const rEar = pt(lm, 8, grid, mirror);
  const lSh = pt(lm, 11, grid, mirror);
  const rSh = pt(lm, 12, grid, mirror);
  const lEl = pt(lm, 13, grid, mirror);
  const rEl = pt(lm, 14, grid, mirror);
  const lWr = pt(lm, 15, grid, mirror);
  const rWr = pt(lm, 16, grid, mirror);
  const limbRadius = Math.max(5, grid.h * 0.022);

  if (nose) {
    const earDist = (lEar && rEar) ? Math.hypot(lEar.x - rEar.x, lEar.y - rEar.y) : grid.h * 0.08;
    stampCircle(grid, nose.x, nose.y, Math.max(8, earDist * 0.65));
  }
  if (lSh && rSh) stampCapsule(grid, lSh.x, lSh.y, rSh.x, rSh.y, limbRadius * 1.15);
  if (lSh && lEl) stampCapsule(grid, lSh.x, lSh.y, lEl.x, lEl.y, limbRadius);
  if (lEl && lWr) stampCapsule(grid, lEl.x, lEl.y, lWr.x, lWr.y, limbRadius * 0.9);
  if (rSh && rEl) stampCapsule(grid, rSh.x, rSh.y, rEl.x, rEl.y, limbRadius);
  if (rEl && rWr) stampCapsule(grid, rEl.x, rEl.y, rWr.x, rWr.y, limbRadius * 0.9);
}

export function updateBodyColliders(grid, poseFrames) {
  grid.clearBodyMask();
  if (!poseFrames || poseFrames.length === 0) return;
  for (const frame of poseFrames) {
    if (!frame.landmarks || frame.landmarks.length < 17) continue;
    rasterizeSinglePose(grid, frame.landmarks, frame.mirror !== false);
  }
}

export function extractHeadAnchors(poseFrames) {
  const anchors = [];
  if (!poseFrames) return anchors;
  for (const frame of poseFrames) {
    const lm = frame.landmarks;
    if (!lm || !lm[0]) continue;
    const mirror = frame.mirror !== false;
    const nx = mirror ? 1 - lm[0].x : lm[0].x;
    const ny = lm[0].y;
    const earSpan = (lm[7] && lm[8]) ? Math.hypot(lm[7].x - lm[8].x, lm[7].y - lm[8].y) : 0.12;
    anchors.push({ x: nx, y: ny, scale: Math.max(0.06, earSpan) });
  }
  return anchors;
}
