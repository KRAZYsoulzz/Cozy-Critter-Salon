// ============================================================================
// CINEMATIC SPLINE TITLE FLY-OVER, SMART FOLLOW, SHOWCASE & OVERRIDE CAMERA
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, dist2 } from './config.js';
import { App } from './state.js';
import { Input } from './input.js';

const TITLE_PERIOD = 36.0;
const SPLINE_KNOTS_U = [0.0, 0.26, 0.52, 0.78, 1.0];
const SPLINE_KNOTS_S = [0.0, 0.25, 0.50, 0.75, 1.0];
const RAY_SAMPLES = [0.25, 0.45, 0.65, 0.85, 1.0];

const st = {
  init: false,
  prevState: '',
  prevPx: 0,
  prevPz: 0,
  prevGTime: NaN,
  prevTitleT: NaN,
  beatT: 0,
  beatDur: 1.2,
  lookAheadX: 0,
  lookAheadZ: 0,
  showcaseYaw: 0.24,
  showcasePitch: 0.14,
  showcaseDist: 4.9,
  showcaseZoomOff: 0,
  lastFaceZoom: false,
  camRoll: 0,
  prevYaw: 0,
  baseFov: NaN,
  wasShowcase: false,
  manualOrbitT: 0,
  recenterT: 0,
  recenterTargetYaw: 0,
  smoothLookY: NaN,
  curPos: new THREE.Vector3(),
  curLook: new THREE.Vector3(),
  tmpPos: new THREE.Vector3(),
  tmpLook: new THREE.Vector3(),
  splines: null
};

function shortestAngleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function assignVec3(target, src) {
  if (!src) return false;
  if (Array.isArray(src)) {
    target.set(Number(src[0]) || 0, Number(src[1]) || 0, Number(src[2]) || 0);
    return true;
  }
  if (typeof src === 'object') {
    target.set(Number(src.x) || 0, Number(src.y) || 0, Number(src.z) || 0);
    return true;
  }
  return false;
}

function buildTitleSplines() {
  const posPts = [
    new THREE.Vector3(14.5, 8.2, 29.0),
    new THREE.Vector3(-19.0, 9.8, 22.5),
    new THREE.Vector3(-48.0, 12.0, -4.0),
    new THREE.Vector3(-34.0, 15.8, -52.0),
    new THREE.Vector3(24.0, 15.2, -50.0),
    new THREE.Vector3(56.0, 11.8, -6.0),
    new THREE.Vector3(96.0, 12.4, 24.0),
    new THREE.Vector3(38.0, 9.6, 30.0)
  ];
  const lookPts = [
    new THREE.Vector3(0.0, 3.2, -16.0),
    new THREE.Vector3(-12.0, 2.6, -18.0),
    new THREE.Vector3(-28.0, 2.2, -10.0),
    new THREE.Vector3(0.0, 5.4, -36.0),
    new THREE.Vector3(0.0, 4.4, -22.0),
    new THREE.Vector3(22.0, 2.2, 6.0),
    new THREE.Vector3(138.0, 1.4, 6.0),
    new THREE.Vector3(8.0, 2.4, -4.0)
  ];
  return {
    pos: new THREE.CatmullRomCurve3(posPts, true, 'centripetal'),
    look: new THREE.CatmullRomCurve3(lookPts, true, 'centripetal')
  };
}

function remapTitleU(u) {
  for (let i = 0; i < SPLINE_KNOTS_U.length - 1; i++) {
    const u0 = SPLINE_KNOTS_U[i], u1 = SPLINE_KNOTS_U[i + 1];
    if (u <= u1) {
      const f = (u - u0) / Math.max(0.0001, u1 - u0);
      return lerp(SPLINE_KNOTS_S[i], SPLINE_KNOTS_S[i + 1], f);
    }
  }
  return 0;
}

function nudgeClearOfObstacles(pos, tx, tz, appRef, minFrac = 0.45) {
  const obstacles = appRef.World?.cameraObstacles;
  if (!obstacles?.length) return;
  for (const obs of obstacles) {
    if (dist2(tx, tz, obs.x, obs.z) < obs.r + 0.5) continue;
    for (const f of RAY_SAMPLES) {
      if (f < minFrac) continue;
      const sx = lerp(tx, pos.x, f), sz = lerp(tz, pos.z, f);
      const dx = sx - obs.x, dz = sz - obs.z;
      const d = Math.hypot(dx, dz), safeR = obs.r + 0.65;
      if (d < safeR) {
        const push = (safeR - d) / f;
        const nx = d > 0.001 ? dx / d : 1, nz = d > 0.001 ? dz / d : 0;
        pos.x += nx * push;
        pos.z += nz * push;
      }
    }
  }
}

function applyPlayTerrainClearance(tx, ty, tz, pos, appRef) {
  for (const f of RAY_SAMPLES) {
    const sx = lerp(tx, pos.x, f), sy = lerp(ty, pos.y, f), sz = lerp(tz, pos.z, f);
    const minY = appRef.surfaceY(sx, sz) + lerp(0.8, 1.9, f);
    if (sy < minY) pos.y = Math.max(pos.y, ty + (minY - ty) / f);
  }
  pos.y = Math.max(pos.y, appRef.surfaceY(pos.x, pos.z) + 1.9);
  nudgeClearOfObstacles(pos, tx, tz, appRef, 0.45);
  pos.y = Math.max(pos.y, appRef.surfaceY(pos.x, pos.z) + 1.9);
}

function syncViewOffset(appRef) {
  const { camera, engine, state } = appRef;
  if (!camera) return;
  const isShowcase = state === 'glam' || state === 'name';
  if (isShowcase && engine?.getSize) {
    const { W, H } = engine.getSize();
    if (W > 0 && H > 0) {
      const offX = W > 720 ? Math.round(W * 0.22) : 0;
      const offY = W <= 720 ? Math.round(H * 0.16) : 0;
      const v = camera.view;
      if (!v || !v.enabled || v.fullWidth !== W || v.fullHeight !== H || v.offsetX !== offX || v.offsetY !== offY) {
        camera.setViewOffset(W, H, offX, offY, W, H);
      }
      st.wasShowcase = true;
      return;
    }
  }
  if (camera.view?.enabled || st.wasShowcase) {
    camera.clearViewOffset();
    st.wasShowcase = false;
  }
}

function syncCameraFov(dt, appRef) {
  const { camera, CameraOverride, P, state, Dialog } = appRef;
  if (!camera) return;
  if (!Number.isFinite(st.baseFov)) st.baseFov = camera.fov;
  const inPlay = state === 'play' && !CameraOverride && !Dialog;
  const speedFov = inPlay
    ? ((P?.slideT > 0 || (P?.speedBoostT || 0) > 0) ? 5.0 : clamp(((P?.spd || 0) - 16) * 0.28, 0, 3.8))
    : 0;
  const targetFov = st.baseFov + (Number(CameraOverride?.fovOffset) || 0) + speedFov;
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 10));
    if (Math.abs(camera.fov - targetFov) <= 0.02) camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }
}

function updateTitleCamera(dt, snap, appRef) {
  if (!st.splines) st.splines = buildTitleSplines();
  const t = appRef.gTime || 0;
  const u = (((t - 4.0) / TITLE_PERIOD) % 1 + 1) % 1;
  const s = remapTitleU(u);
  const titleSnap = snap || !Number.isFinite(st.prevTitleT) || Math.abs(t - st.prevTitleT) > 0.4;
  st.prevTitleT = t;

  st.splines.pos.getPoint(s, st.tmpPos);
  st.splines.look.getPoint(s, st.tmpLook);
  st.tmpPos.y = Math.max(st.tmpPos.y, appRef.surfaceY(st.tmpPos.x, st.tmpPos.z) + 3.8);
  nudgeClearOfObstacles(st.tmpPos, st.tmpLook.x, st.tmpLook.z, appRef, 0.85);
  st.tmpPos.y = Math.max(st.tmpPos.y, appRef.surfaceY(st.tmpPos.x, st.tmpPos.z) + 3.8);

  const alpha = titleSnap ? 1 : 1 - Math.exp(-dt * 10);
  st.curPos.lerp(st.tmpPos, alpha);
  st.curLook.lerp(st.tmpLook, alpha);
  st.curPos.y = Math.max(st.curPos.y, appRef.surfaceY(st.curPos.x, st.curPos.z) + 3.8);

  appRef.camera.position.copy(st.curPos);
  appRef.camera.lookAt(st.curLook);
  if (!appRef.titleFocusPos) appRef.titleFocusPos = new THREE.Vector3();
  appRef.titleFocusPos.copy(st.curLook);
  appRef.titleFocusDist = appRef.camera.position.distanceTo(appRef.titleFocusPos);
}

function updateShowcaseCamera(dt, snap, appRef) {
  const { P, G, cam, camera, state } = appRef;
  const isGlam = state === 'glam';
  const zoomed = Boolean(cam.faceZoom);
  if (state !== st.prevState) {
    const frontYaw = isGlam ? 0 : (Math.PI / 2 - (P.ang || 0));
    st.showcaseYaw = frontYaw + 0.24;
    st.showcasePitch = 0.14;
    st.showcaseDist = zoomed ? 2.65 : 4.9;
    st.showcaseZoomOff = 0;
    cam.glamSpinT = 0;
  }
  if (zoomed !== st.lastFaceZoom) {
    st.lastFaceZoom = zoomed;
    st.showcaseZoomOff = 0;
  }

  if (isGlam && cam.glamSpinT > 0) {
    const dur = 0.85;
    const prevT = cam.glamSpinT;
    cam.glamSpinT = Math.max(0, prevT - dt);
    const p0 = 1 - prevT / dur;
    const p1 = 1 - cam.glamSpinT / dur;
    const ease0 = 0.5 - 0.5 * Math.cos(Math.PI * p0);
    const ease1 = 0.5 - 0.5 * Math.cos(Math.PI * p1);
    st.showcaseYaw += (ease1 - ease0) * Math.PI * 2;
  }

  st.showcaseYaw -= (Input.camX * 2.2 * dt) + (Input.pointer.dragX * 0.007);
  st.showcasePitch = clamp(st.showcasePitch + (Input.camY * 1.1 * dt) + (Input.pointer.dragY * 0.005), 0.02, 0.56);
  if (Input.wheelDelta) st.showcaseZoomOff = clamp(st.showcaseZoomOff + Input.wheelDelta * 0.45, -1.8, 1.8);

  const targetDist = clamp((zoomed ? 2.65 : 4.9) + st.showcaseZoomOff, 2.15, 6.2);
  st.showcaseDist = snap ? targetDist : lerp(st.showcaseDist, targetDist, 1 - Math.exp(-dt * 12));

  const isCapy = !G?.activeChar || G.activeChar === 'capy';
  const baseY = isGlam ? 180.34 : Math.max(P.y, appRef.surfaceY(P.x, P.z));
  const lookY = baseY + (zoomed ? (isCapy ? 1.24 : 0.88) : (isCapy ? 0.96 : 0.72));
  st.tmpLook.set(isGlam ? 0 : P.x, lookY, isGlam ? 0 : P.z);

  const pitch = zoomed ? clamp(st.showcasePitch * 0.55, 0.01, 0.28) : st.showcasePitch;
  st.tmpPos.set(
    st.tmpLook.x + Math.sin(st.showcaseYaw) * Math.cos(pitch) * st.showcaseDist,
    st.tmpLook.y + Math.sin(pitch) * st.showcaseDist + (zoomed ? 0.08 : 0.25),
    st.tmpLook.z + Math.cos(st.showcaseYaw) * Math.cos(pitch) * st.showcaseDist
  );
  if (!isGlam) {
    st.tmpPos.y = Math.max(st.tmpPos.y, appRef.surfaceY(st.tmpPos.x, st.tmpPos.z) + 0.55);
    nudgeClearOfObstacles(st.tmpPos, st.tmpLook.x, st.tmpLook.z, appRef, 0.6);
  }

  const alpha = snap ? 1 : 1 - Math.exp(-dt * 12);
  st.curPos.lerp(st.tmpPos, alpha);
  st.curLook.lerp(st.tmpLook, alpha);
  camera.position.copy(st.curPos);
  camera.lookAt(st.curLook);
}

function updateOverrideCamera(dt, snap, appRef) {
  const { camera, CameraOverride } = appRef;
  if (!assignVec3(st.tmpPos, CameraOverride.pos) || !assignVec3(st.tmpLook, CameraOverride.look)) {
    return false;
  }
  const alpha = (snap || CameraOverride.snap) ? 1 : 1 - Math.exp(-dt * 9);
  st.curPos.lerp(st.tmpPos, alpha);
  st.curLook.lerp(st.tmpLook, alpha);
  camera.position.copy(st.curPos);
  camera.lookAt(st.curLook);
  return true;
}

function updateDialogCamera(dt, snap, appRef) {
  const { P, Dialog, World, cam, camera } = appRef;
  const npc = World.npcs?.find(n => n.name === Dialog.speaker && dist2(P.x, P.z, n.x, n.z) < 14);
  let yaw = cam.yaw, pitch = 0.25, dist = 8.4;

  if (npc) {
    const dx = npc.x - P.x, dz = npc.z - P.z, pairDist = Math.hypot(dx, dz);
    P.ang = Math.atan2(dz, dx);
    const axisYaw = pairDist > 0.05 ? Math.atan2(dx, dz) : cam.yaw;
    const yawA = axisYaw + 1.2217, yawB = axisYaw - 1.2217;
    yaw = Math.abs(shortestAngleDiff(yawA, cam.yaw)) <= Math.abs(shortestAngleDiff(yawB, cam.yaw)) ? yawA : yawB;
    dist = clamp(pairDist * 1.35 + 5.4, 7.0, 9.6);
    pitch = 0.22;
    const npcY = appRef.surfaceY(npc.x, npc.z);
    st.tmpLook.set((P.x + npc.x) * 0.5, (P.y + npcY) * 0.5 + 1.01, (P.z + npc.z) * 0.5);
  } else {
    const frontYaw = Math.PI / 2 - (P.ang || 0);
    const yawA = frontYaw + 0.55, yawB = frontYaw - 0.55;
    yaw = Math.abs(shortestAngleDiff(yawA, cam.yaw)) <= Math.abs(shortestAngleDiff(yawB, cam.yaw)) ? yawA : yawB;
    st.tmpLook.set(P.x, P.y + 1.1, P.z);
  }

  st.tmpPos.set(
    st.tmpLook.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    st.tmpLook.y + Math.sin(pitch) * dist,
    st.tmpLook.z + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  st.tmpPos.y = Math.max(st.tmpPos.y, appRef.surfaceY(st.tmpPos.x, st.tmpPos.z) + 1.4);
  nudgeClearOfObstacles(st.tmpPos, st.tmpLook.x, st.tmpLook.z, appRef, 0.55);

  const alpha = snap ? 1 : 1 - Math.exp(-dt * 10);
  st.curPos.lerp(st.tmpPos, alpha);
  st.curLook.lerp(st.tmpLook, alpha);
  st.curPos.y = Math.max(st.curPos.y, appRef.surfaceY(st.curPos.x, st.curPos.z) + 1.2);
  camera.position.copy(st.curPos);
  camera.lookAt(st.curLook);
  appRef.dialogFocusDist = camera.position.distanceTo(st.curLook);
}

function updatePlayCamera(dt, snap, appRef) {
  const { P, cam, camera } = appRef;
  const modalOpen = Boolean(appRef.Quests?.boardModal || appRef.Arcade?.overlay);
  if (Input.wheelDelta && !modalOpen) {
    cam.dist = clamp((cam.dist || 11) + Input.wheelDelta * 0.95, 6.5, 16.5);
  }
  const fwdLock = Boolean(cam.forwardLock);
  const spd = Math.hypot(P.vx || 0, P.vz || 0);

  // Track manual orbit so gentle auto-follow never fights player input
  const manualOrbiting = !modalOpen && (
    Math.abs(Input.camX) > 0.05 || Math.abs(Input.camY) > 0.05 ||
    Math.abs(Input.pointer.dragX) > 0.5 || Math.abs(Input.pointer.dragY) > 0.5
  );
  if (manualOrbiting) {
    st.manualOrbitT = 1.8;
    st.recenterT = 0;
  } else {
    st.manualOrbitT = Math.max(0, st.manualOrbitT - dt);
  }

  // Smooth snap-recenter behind character on R / R3
  if (!modalOpen && Input.CamReset()) {
    st.recenterT = 0.35;
    st.recenterTargetYaw = -(P.ang || 0) - Math.PI / 2;
    st.manualOrbitT = 0;
  }

  if (snap) {
    st.recenterT = 0;
  } else if (st.recenterT > 0) {
    st.recenterT = Math.max(0, st.recenterT - dt);
    const rAlpha = 1 - Math.exp(-dt * 14);
    cam.yaw += shortestAngleDiff(st.recenterTargetYaw, cam.yaw) * rAlpha;
    cam.pitch = lerp(cam.pitch, 0.28, rAlpha);
    if (st.recenterT <= 0 && Math.abs(shortestAngleDiff(st.recenterTargetYaw, cam.yaw)) < 0.02) {
      cam.yaw = st.recenterTargetYaw;
    }
  } else if (!fwdLock && !modalOpen && st.manualOrbitT <= 0 && spd > 4.2 && Input.my <= 0.35) {
    // Helpful gentle 1-thumb camera auto-follow (stronger in Kid Cozy mode so kids always see straight ahead!)
    const isKidCozy = appRef.G?.controlFeel !== 'explorer';
    const steering = Math.abs(Input.mx) > 0.16;
    if (steering || (isKidCozy && spd > 6.5)) {
      const targetYaw = -(P.ang || 0) - Math.PI / 2;
      const followRate = Input.touchMode ? (isKidCozy ? 1.20 : 0.88) : (isKidCozy ? 0.78 : 0.55);
      cam.yaw += shortestAngleDiff(targetYaw, cam.yaw) * clamp(followRate * dt, 0, 1);
    }
  }

  const aheadMag = spd > 0.35 ? clamp(spd / 16, 0, 1) * 1.25 : 0;
  const targetAX = fwdLock ? -Math.sin(cam.yaw) * 2.2 : (spd > 0.35 ? (P.vx / spd) * aheadMag : 0);
  const targetAZ = fwdLock ? -Math.cos(cam.yaw) * 2.2 : (spd > 0.35 ? (P.vz / spd) * aheadMag : 0);
  const aheadAlpha = snap ? 1 : 1 - Math.exp(-dt * (fwdLock ? 9.5 : 4.2));
  st.lookAheadX = lerp(st.lookAheadX, targetAX, aheadAlpha);
  st.lookAheadZ = lerp(st.lookAheadZ, targetAZ, aheadAlpha);

  const rawLookY = P.y + (P.stepSmoothY || 0) + (fwdLock ? 1.55 : 1.35);
  if (snap || !Number.isFinite(st.smoothLookY)) {
    st.smoothLookY = rawLookY;
  } else {
    st.smoothLookY = lerp(st.smoothLookY, rawLookY, 1 - Math.exp(-dt * 8.5));
  }

  const tx = P.x + st.lookAheadX, ty = st.smoothLookY, tz = P.z + st.lookAheadZ;
  st.tmpLook.set(tx, ty, tz);

  let beatEnv = 0;
  if (st.beatT > 0) {
    st.beatT = Math.max(0, st.beatT - dt);
    const p = 1 - st.beatT / st.beatDur;
    beatEnv = Math.sin(Math.PI * p) * (1 - 0.15 * p);
  }
  const baseDist = fwdLock ? (cam.dist || 11) * 0.80 : (cam.dist || 11);
  const effDist = Math.max(4.6, baseDist - 2.8 * beatEnv);
  const effYaw = cam.yaw + (fwdLock ? 0 : 0.16 * beatEnv);

  st.tmpPos.set(
    tx + Math.sin(effYaw) * Math.cos(cam.pitch) * effDist,
    ty + Math.sin(cam.pitch) * effDist + (fwdLock ? 1.2 : 1.6),
    tz + Math.cos(effYaw) * Math.cos(cam.pitch) * effDist
  );
  applyPlayTerrainClearance(tx, ty, tz, st.tmpPos, appRef);

  const alpha = snap ? 1 : 1 - Math.exp(-dt * (fwdLock ? 11.5 : 7.5));
  st.curPos.lerp(st.tmpPos, alpha);
  st.curLook.lerp(st.tmpLook, alpha);
  st.curPos.y = Math.max(st.curPos.y, appRef.surfaceY(st.curPos.x, st.curPos.z) + 1.2);
  camera.position.copy(st.curPos);
  camera.lookAt(st.curLook);
  const yawDelta = snap ? 0 : shortestAngleDiff(effYaw, st.prevYaw) / Math.max(dt, 0.008);
  st.prevYaw = effYaw;
  const targetRoll = clamp(-yawDelta * (spd / 16) * 0.011, -0.022, 0.022);
  st.camRoll = snap ? 0 : lerp(st.camRoll, targetRoll, 1 - Math.exp(-dt * 6.5));
  if (Math.abs(st.camRoll) > 0.0005) camera.rotateZ(st.camRoll);
}

export function toggleCameraLock(appRef = App) {
  const { cam, G, P } = appRef;
  cam.forwardLock = !cam.forwardLock;
  if (G) G.camLock = cam.forwardLock;
  if (cam.forwardLock) {
    cam.yaw = -(P.ang || 0) - Math.PI / 2;
    cam.pitch = clamp(cam.pitch, 0.22, 0.46);
  }
  appRef.Quests?.pushToast?.(
    cam.forwardLock ? 'Forward-Lock Camera: ON' : 'Free Orbit Camera: ON',
    cam.forwardLock ? 'Camera stays locked straight forward with your view! [V]' : 'Free 360° orbit camera restored! [V]',
    cam.forwardLock ? '#80ffdb' : '#9bf6ff',
    2.4
  );
  appRef.saveGame?.();
  return cam.forwardLock;
}

export function triggerCameraBeat() {
  st.beatDur = 1.2;
  st.beatT = 1.2;
}

export function updateCamera(dtOrApp = 0.016, maybeApp = App) {
  let dt = 0.016;
  let appRef = App;
  if (typeof dtOrApp === 'number') {
    dt = clamp(dtOrApp, 0.001, 0.05);
    appRef = maybeApp || App;
  } else if (dtOrApp && typeof dtOrApp === 'object') {
    appRef = dtOrApp;
    const rawDt = (appRef.gTime || 0) - st.prevGTime;
    if (Number.isFinite(rawDt) && rawDt > 0 && rawDt < 0.2) dt = clamp(rawDt, 0.001, 0.05);
  }
  st.prevGTime = appRef.gTime || 0;

  const { P, state, cam } = appRef;
  const jumpDist = Math.hypot(P.x - st.prevPx, P.z - st.prevPz);
  const snap = !st.init || state !== st.prevState || jumpDist > 6.0 || Boolean(cam._snapped);
  if (snap) {
    st.beatT = 0;
    cam._snapped = false;
  }

  syncViewOffset(appRef);
  syncCameraFov(dt, appRef);

  if (appRef.CameraOverride && updateOverrideCamera(dt, snap, appRef)) {
    // Handled by active CameraOverride
  } else if (state === 'glam' || state === 'name') {
    updateShowcaseCamera(dt, snap, appRef);
  } else if (state === 'title') {
    updateTitleCamera(dt, snap, appRef);
  } else if (appRef.Dialog !== null) {
    updateDialogCamera(dt, snap, appRef);
  } else {
    updatePlayCamera(dt, snap, appRef);
  }

  st.init = true;
  st.prevState = state;
  st.prevPx = P.x;
  st.prevPz = P.z;
}
