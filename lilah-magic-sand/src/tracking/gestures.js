// Strict single-index-fingertip pointing classifier, Peace-Sign color cycle, and Air-Hover corner buttons.

function dist2D(a, b) {
  return Math.hypot((a?.x || 0) - (b?.x || 0), (a?.y || 0) - (b?.y || 0));
}

function jointCos(a, b, c) {
  const v1x = (b?.x || 0) - (a?.x || 0);
  const v1y = (b?.y || 0) - (a?.y || 0);
  const v2x = (c?.x || 0) - (b?.x || 0);
  const v2y = (c?.y || 0) - (b?.y || 0);
  const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (len < 1e-6) return 0;
  return (v1x * v2x + v1y * v2y) / len;
}

function isIndexStraight(lm, palmLen, wasPouring) {
  const cos = jointCos(lm[5], lm[6], lm[8]);
  const tipFromWrist = dist2D(lm[0], lm[8]);
  const pipFromWrist = dist2D(lm[0], lm[6]);
  const reach = dist2D(lm[5], lm[8]);
  const minCos = wasPouring ? 0.70 : 0.82;
  const minRatio = wasPouring ? 1.15 : 1.22;
  const minReach = palmLen * (wasPouring ? 0.52 : 0.60);
  return cos >= minCos && tipFromWrist > pipFromWrist * minRatio && reach > minReach;
}

function isOtherFingerFolded(lm, mcp, pip, tip, palmLen, indexReach, wasPouring) {
  const wristTip = dist2D(lm[0], lm[tip]);
  const wristPip = dist2D(lm[0], lm[pip]);
  const mcpTip = dist2D(lm[mcp], lm[tip]);
  const foldedGeom = wristTip <= wristPip * (wasPouring ? 1.09 : 1.03)
    || (jointCos(lm[mcp], lm[pip], lm[tip]) < (wasPouring ? 0.52 : 0.38)
      && mcpTip < indexReach * (wasPouring ? 0.72 : 0.62));
  if (!foldedGeom) return false;
  const tipSpread = dist2D(lm[8], lm[tip]) > palmLen * (wasPouring ? 0.35 : 0.44);
  const indexDominates = dist2D(lm[0], lm[8]) > wristTip * (wasPouring ? 1.12 : 1.20);
  return tipSpread && indexDominates;
}

export function isClearlyPointing(lm, wasPouring = false) {
  if (!lm || lm.length < 21) return false;
  const palmLen = dist2D(lm[0], lm[9]);
  if (palmLen < 0.035) return false;
  if (!isIndexStraight(lm, palmLen, wasPouring)) return false;
  const indexReach = dist2D(lm[5], lm[8]);
  return isOtherFingerFolded(lm, 9, 10, 12, palmLen, indexReach, wasPouring)
    && isOtherFingerFolded(lm, 13, 14, 16, palmLen, indexReach, wasPouring)
    && isOtherFingerFolded(lm, 17, 18, 20, palmLen, indexReach, wasPouring);
}

function isPeaceGesture(lm, palmLen) {
  if (!lm || lm.length < 21 || palmLen < 0.035) return false;
  const idxExt = jointCos(lm[5], lm[6], lm[8]) > 0.76 && dist2D(lm[0], lm[8]) > dist2D(lm[0], lm[6]) * 1.16;
  const midExt = jointCos(lm[9], lm[10], lm[12]) > 0.76 && dist2D(lm[0], lm[12]) > dist2D(lm[0], lm[10]) * 1.16;
  const ringCurled = dist2D(lm[0], lm[16]) <= dist2D(lm[0], lm[14]) * 1.08;
  const pinkyCurled = dist2D(lm[0], lm[20]) <= dist2D(lm[0], lm[18]) * 1.08;
  return idxExt && midExt && ringCurled && pinkyCurled;
}

export function classifyHandGesture(lm, _mode, prevPouring) {
  if (!lm || lm.length < 21) return { pointing: false, pouring: false, isPeace: false };
  const palmLen = dist2D(lm[0], lm[9]);
  const isPeace = isPeaceGesture(lm, palmLen);
  const pointing = !isPeace && isClearlyPointing(lm, prevPouring);
  return { pointing, pouring: pointing, isPeace };
}

function curledFinger(baseX, baseY, spreadX) {
  return [
    { x: baseX, y: baseY },
    { x: baseX + spreadX * 0.15, y: baseY - 0.015 },
    { x: baseX, y: baseY + 0.012 },
    { x: baseX - spreadX * 0.15, y: baseY + 0.032 }
  ];
}

function extendedFinger(tipX, tipY, spreadX, len) {
  return [
    { x: tipX, y: tipY + len },
    { x: tipX + spreadX * 0.1, y: tipY + len * 0.58 },
    { x: tipX + spreadX * 0.05, y: tipY + len * 0.28 },
    { x: tipX, y: tipY }
  ];
}

export function buildSyntheticHandLandmarks(tipX, tipY, pose = 'point') {
  const lm = Array.from({ length: 21 }, () => ({ x: tipX, y: tipY + 0.12, z: 0 }));
  const isFist = pose === 'fist';
  const wristY = isFist ? tipY + 0.08 : tipY + 0.22;
  lm[0] = { x: tipX, y: wristY, z: 0 };
  lm[1] = { x: tipX - 0.025, y: wristY - 0.03 };
  lm[2] = { x: tipX - 0.04, y: wristY - 0.07 };
  lm[3] = { x: tipX - 0.045, y: wristY - 0.095 };
  lm[4] = { x: tipX - (pose === 'open' ? 0.085 : 0.032), y: wristY - (pose === 'open' ? 0.09 : 0.08) };
  const idx = isFist
    ? curledFinger(tipX - 0.006, tipY - 0.025, -0.01)
    : pose === 'relaxed'
      ? [{ x: tipX - 0.01, y: tipY + 0.11 }, { x: tipX - 0.015, y: tipY + 0.05 }, { x: tipX + 0.01, y: tipY + 0.02 }, { x: tipX + 0.04, y: tipY + 0.015 }]
      : extendedFinger(tipX, tipY, 0, 0.11);
  const mid = (pose === 'open' || pose === 'peace')
    ? extendedFinger(tipX + 0.024, tipY - 0.008, 0.01, 0.12)
    : pose === 'relaxed'
      ? [{ x: tipX + 0.016, y: tipY + 0.11 }, { x: tipX + 0.02, y: tipY + 0.055 }, { x: tipX + 0.035, y: tipY + 0.038 }, { x: tipX + 0.048, y: tipY + 0.045 }]
      : curledFinger(tipX + 0.018, tipY + 0.11, 0.01);
  const ring = pose === 'open'
    ? extendedFinger(tipX + 0.046, tipY + 0.006, 0.02, 0.11)
    : curledFinger(tipX + 0.036, isFist ? tipY - 0.02 : tipY + 0.115, 0.015);
  const pinky = pose === 'open'
    ? extendedFinger(tipX + 0.068, tipY + 0.024, 0.025, 0.098)
    : curledFinger(tipX + 0.054, isFist ? tipY - 0.014 : tipY + 0.122, 0.02);
  lm.splice(5, 4, ...idx);
  lm.splice(9, 4, ...mid);
  lm.splice(13, 4, ...ring);
  lm.splice(17, 4, ...pinky);
  return lm;
}

export class GestureTracker {
  constructor() {
    this.prevPouring = new Map();
    this.pointStreak = new Map();
    this.peaceHold = new Map();
    this.peaceCooldown = 0;
    this.airDwell = new Map();
    this.airCooldown = new Map();
  }

  pruneMissing(activeIds) {
    for (const id of this.prevPouring.keys()) {
      if (!activeIds.has(id)) {
        this.prevPouring.delete(id);
        this.pointStreak.delete(id);
        this.peaceHold.delete(id);
      }
    }
  }

  evaluatePointers(rawPointers, gestureMode, dtMs, onPeaceCycle) {
    this.peaceCooldown = Math.max(0, this.peaceCooldown - dtMs);
    const activeIds = new Set(rawPointers.map((r) => r.id));
    this.pruneMissing(activeIds);
    return rawPointers.map((raw) => this.evaluateSingle(raw, gestureMode, dtMs, onPeaceCycle));
  }

  evaluateSingle(raw, gestureMode, dtMs, onPeaceCycle) {
    const prev = Boolean(this.prevPouring.get(raw.id));
    const res = classifyHandGesture(raw.landmarks, gestureMode, prev);
    let pouring = false;
    if (res.pointing) {
      const nextStreak = prev ? 3 : (this.pointStreak.get(raw.id) || 0) + 1;
      this.pointStreak.set(raw.id, nextStreak);
      pouring = nextStreak >= 3;
    } else {
      this.pointStreak.set(raw.id, 0);
    }
    this.prevPouring.set(raw.id, pouring);
    const peaceProgress = this.updatePeaceHold(raw, res.isPeace, dtMs, onPeaceCycle);
    return { ...raw, pouring, peaceProgress };
  }

  updatePeaceHold(raw, isPeace, dtMs, onPeaceCycle) {
    if (!isPeace || this.peaceCooldown > 0) {
      this.peaceHold.set(raw.id, 0);
      return 0;
    }
    const held = (this.peaceHold.get(raw.id) || 0) + dtMs;
    this.peaceHold.set(raw.id, held);
    if (held >= 900) {
      this.peaceHold.set(raw.id, 0);
      this.peaceCooldown = 1600;
      if (onPeaceCycle) onPeaceCycle(raw);
      return 0;
    }
    return Math.min(1, held / 900);
  }

  updateAirButtons(buttons, pointers, canvasW, canvasH, dtMs) {
    for (const p of pointers) p.hoveringAirBtn = false;
    if (!buttons || buttons.length === 0) return;
    for (const btn of buttons) {
      this.stepSingleAirButton(btn, pointers, canvasW, canvasH, dtMs);
    }
  }

  stepSingleAirButton(btn, pointers, canvasW, canvasH, dtMs) {
    const bx = btn.nx * canvasW;
    const by = btn.ny * canvasH;
    const hitRadius = (btn.radiusPx || 36) + 14;
    let hovered = false;
    for (const p of pointers) {
      if (Math.hypot(p.x * canvasW - bx, p.y * canvasH - by) <= hitRadius) {
        p.hoveringAirBtn = true;
        hovered = true;
      }
    }
    const cd = Math.max(0, (this.airCooldown.get(btn.id) || 0) - dtMs);
    this.airCooldown.set(btn.id, cd);
    if (cd > 0 || !hovered) {
      if (!hovered) this.airDwell.set(btn.id, 0);
      btn.progress = 0;
      return;
    }
    const dwell = (this.airDwell.get(btn.id) || 0) + dtMs;
    this.airDwell.set(btn.id, dwell);
    btn.progress = Math.min(1, dwell / 800);
    if (dwell >= 800) {
      this.airDwell.set(btn.id, 0);
      this.airCooldown.set(btn.id, 1300);
      btn.progress = 0;
      if (btn.onTrigger) btn.onTrigger();
    }
  }
}
