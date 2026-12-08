// ============================================================================
// SIGNATURE 3D CAPTURE MECHANIC — SPARKLE BUBBLE LASSO & HARMONY CATCH
//  • Phase 1: Playful species-personality chase + 3D iridescent Bubble Lasso
//  • Phase 2: 3-Beat 3D Harmony Rhythm Catch (shrinking golden ring -> pearl band)
//  • Phase 3: Rainbow confetti pop + joyful arc into player's arms -> completeRescue
// ============================================================================
import * as THREE from 'three';
import { TAU, clamp, lerp, dist2, rand, WATER_Y, PLAY_LIMIT_X, PLAY_LIMIT_Z, SQUISHIES } from './config.js';
import { App as DefaultApp } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { spawnParticle3D, burst3D } from './world.js';
import { completeRescue } from './gameplay.js';

const CHASE_RADIUS = 13.0;
const LASSO_RANGE = 14.2;
const LASSO_DUR = 0.34;
const CELEBRATE_DUR = 0.80;
const BUBBLE_LIFT_Y = 2.4;
const RING_BASE_R = 1.52;
const RING_START_RATIO = 2.15;
const RING_MIN_RATIO = 0.42;
const LASSO_SEGS = 24;

const RAINBOW_COLS = ['#ff5c8a', '#ffd166', '#80ffdb', '#c77dff', '#72efdd'];

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vP = new THREE.Vector3();
const _vT = new THREE.Vector3();
const _vSide = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();

function buildLassoRibbon() {
  const vertCount = (LASSO_SEGS + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const indices = [];
  for (let i = 0; i < LASSO_SEGS; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    color: '#9bf6ff',
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

function updateLassoRibbon(mesh, ax, ay, az, bx, by, bz, t, progress = 1) {
  const posAttr = mesh.geometry.attributes.position;
  const arr = posAttr.array;
  _vA.set(ax, ay, az);
  _vB.set(bx, by, bz);
  const fullDist = Math.max(0.2, _vA.distanceTo(_vB));
  _vT.subVectors(_vB, _vA).normalize();
  _vSide.crossVectors(_vT, _vUp);
  if (_vSide.lengthSq() < 0.001) _vSide.set(1, 0, 0);
  else _vSide.normalize();

  const sag = clamp(fullDist * 0.09, 0.15, 1.15);
  for (let i = 0; i <= LASSO_SEGS; i++) {
    const f = (i / LASSO_SEGS) * clamp(progress, 0.02, 1);
    const px = lerp(ax, bx, f);
    const py = lerp(ay, by, f) - Math.sin(f * Math.PI) * sag * 0.45 + Math.sin(f * Math.PI * 3 - t * 9) * 0.12;
    const pz = lerp(az, bz, f);
    const wave = Math.sin(f * Math.PI * 2.5 - t * 10) * 0.14 * Math.sin(f * Math.PI);
    const halfW = 0.065 + Math.sin(f * Math.PI) * 0.055;
    const cx = px + _vSide.x * wave;
    const cy = py;
    const cz = pz + _vSide.z * wave;
    const o = i * 6;
    arr[o]     = cx - _vSide.x * halfW;
    arr[o + 1] = cy + halfW * 0.5;
    arr[o + 2] = cz - _vSide.z * halfW;
    arr[o + 3] = cx + _vSide.x * halfW;
    arr[o + 4] = cy - halfW * 0.5;
    arr[o + 5] = cz + _vSide.z * halfW;
  }
  posAttr.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
  _col.setHSL((t * 0.45) % 1, 0.85, 0.74, THREE.SRGBColorSpace);
  mesh.material.color.copy(_col);
}

function createCaptureVisuals(scene, app) {
  const root = new THREE.Group();
  root.name = 'capture_vfx_root';
  root.visible = false;
  scene.add(root);

  const chaseHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.06, 8, 36).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.86, depthWrite: false })
  );
  chaseHalo.renderOrder = 4;
  root.add(chaseHalo);

  const lassoRibbon = buildLassoRibbon();
  root.add(lassoRibbon);

  const lassoBeads = Array.from({ length: 7 }, (_, i) => {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: RAINBOW_COLS[i % RAINBOW_COLS.length], transparent: true, opacity: 0.95 })
    );
    m.renderOrder = 7;
    root.add(m);
    return m;
  });

  const bubbleGroup = new THREE.Group();
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: '#e6fcff',
    emissive: '#ff8fab',
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    iridescence: 1.0,
    depthWrite: false
  });
  const bubbleSphere = new THREE.Mesh(new THREE.SphereGeometry(1.18, 28, 20), bubbleMat);
  bubbleSphere.renderOrder = 5;
  const bubbleEquat = new THREE.Mesh(
    new THREE.TorusGeometry(1.20, 0.035, 8, 40),
    new THREE.MeshBasicMaterial({ color: '#fff8ec', transparent: true, opacity: 0.65, depthWrite: false })
  );
  bubbleEquat.renderOrder = 6;
  bubbleGroup.add(bubbleSphere, bubbleEquat);
  root.add(bubbleGroup);

  // Billboarded 3D Harmony Rhythm Target Rig
  const ringRig = new THREE.Group();
  const sweetBandMat = new THREE.MeshBasicMaterial({
    color: '#80ffdb', transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false
  });
  const sweetBand = new THREE.Mesh(new THREE.RingGeometry(RING_BASE_R * 0.78, RING_BASE_R * 1.28, 48), sweetBandMat);
  sweetBand.renderOrder = 6;

  const targetRingMat = new THREE.MeshBasicMaterial({
    color: '#fff8ec', transparent: true, opacity: 0.94, depthWrite: false
  });
  const targetRing = new THREE.Mesh(new THREE.TorusGeometry(RING_BASE_R, 0.058, 10, 48), targetRingMat);
  targetRing.renderOrder = 7;

  const shrinkRingMat = new THREE.MeshBasicMaterial({
    color: '#ffd166', transparent: true, opacity: 0.98, depthWrite: false
  });
  const shrinkRing = new THREE.Mesh(new THREE.TorusGeometry(RING_BASE_R, 0.086, 12, 48), shrinkRingMat);
  shrinkRing.renderOrder = 8;

  const beatPips = [0, 1, 2].map(idx => {
    const pipMat = new THREE.MeshBasicMaterial({ color: '#c77dff' });
    const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), pipMat);
    pip.position.set((idx - 1) * 0.56, RING_BASE_R + 0.52, 0.05);
    pip.renderOrder = 9;
    ringRig.add(pip);
    return pip;
  });

  ringRig.add(sweetBand, targetRing, shrinkRing);
  root.add(ringRig);

  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(root);
  }

  return {
    root, chaseHalo, lassoRibbon, lassoBeads,
    bubbleGroup, bubbleSphere, bubbleMat, bubbleEquat,
    ringRig, sweetBand, sweetBandMat, targetRing, targetRingMat,
    shrinkRing, shrinkRingMat, beatPips
  };
}

function speciesMode(sp) {
  if (sp === 'bunny' || sp === 'frog') return 'hop';
  if (sp === 'cat' || sp === 'fox' || sp === 'unicorn') return 'zigzag';
  if (sp === 'octo' || sp === 'seal' || sp === 'narwhal' || sp === 'axolotl') return 'glide';
  return 'waddle';
}

function sweetRange(appRef) {
  return appRef.G?.cozy ? [0.72, 1.34] : [0.78, 1.28];
}

export function initCapture(scene, app = DefaultApp) {
  const vis = createCaptureVisuals(scene, app);
  let st = null;

  function hideAll() {
    vis.root.visible = false;
    vis.chaseHalo.visible = false;
    vis.lassoRibbon.visible = false;
    vis.bubbleGroup.visible = false;
    vis.ringRig.visible = false;
    for (const b of vis.lassoBeads) b.visible = false;
  }

  function clearPrompt(appRef) {
    if (appRef?.InteractPrompt?._owner === 'capture') appRef.InteractPrompt = null;
  }

  function popFreeToChase(appRef, msgTitle, msgSub) {
    const { P } = appRef;
    const away = Math.atan2(st.z - P.z, st.x - P.x) + rand(-0.65, 0.65);
    const nx = clamp(st.x + Math.cos(away) * 4.5, -PLAY_LIMIT_X + 12, PLAY_LIMIT_X - 12);
    const nz = clamp(st.z + Math.sin(away) * 4.5, -PLAY_LIMIT_Z + 12, PLAY_LIMIT_Z - 12);
    // Keep within gentle tether of chase center
    const dc = dist2(nx, nz, st.cx, st.cz);
    if (dc > CHASE_RADIUS) {
      const a = Math.atan2(nz - st.cz, nx - st.cx);
      st.x = st.cx + Math.cos(a) * (CHASE_RADIUS - 1.5);
      st.z = st.cz + Math.sin(a) * (CHASE_RADIUS - 1.5);
    } else {
      st.x = nx;
      st.z = nz;
    }
    st.groundY = Math.max(appRef.surfaceY(st.x, st.z), WATER_Y - 0.1);
    st.y = st.groundY + 0.5;
    st.phase = 'chase';
    st.phaseT = 0;
    st.beats = 0;
    st.ringRatio = RING_START_RATIO;
    st.lockT = 0.25;
    st.moveAngle = away;
    st.pauseT = 0.2;
    SFX.boing(1.35);
    burst3D(st.x, st.y + 0.8, st.z, '#caf0f8', 14);
    appRef.Quests?.pushToast?.(msgTitle, msgSub, '#9bf6ff', 2.4);
  }

  function stepChaseMovement(dt, t, appRef) {
    const { P } = appRef;
    const mode = speciesMode(st.sq.sp);
    st.turnTimer -= dt;
    st.chirpCd -= dt;
    st.trailCd -= dt;

    if (st.pauseT > 0) {
      st.pauseT -= dt;
      // Look playfully back toward player with happy wiggle
      const toPlayer = Math.atan2(P.x - st.x, P.z - st.z);
      const diff = Math.atan2(Math.sin(toPlayer - st.yaw), Math.cos(toPlayer - st.yaw));
      st.yaw += diff * clamp(dt * 9, 0, 1);
      st.groundY = Math.max(appRef.surfaceY(st.x, st.z), WATER_Y - 0.1);
      st.y = st.groundY + Math.abs(Math.sin(t * 9)) * 0.28;
      return;
    }

    const dPlayer = dist2(P.x, P.z, st.x, st.z);
    if (st.turnTimer <= 0) {
      st.turnTimer = mode === 'zigzag' ? rand(0.55, 1.05) : rand(0.9, 1.6);
      if (Math.random() < 0.26) {
        st.pauseT = 0.45;
        SFX.blip(660 + st.id * 18);
        return;
      }
      if (dPlayer < 7.5) {
        const flee = Math.atan2(st.z - P.z, st.x - P.x);
        st.moveAngle = flee + rand(-0.95, 0.95);
      } else {
        st.moveAngle += rand(-1.35, 1.35);
      }
    }

    // Gently steer back inside CHASE_RADIUS
    const fromCenter = dist2(st.x, st.z, st.cx, st.cz);
    if (fromCenter > CHASE_RADIUS - 2.2) {
      const back = Math.atan2(st.cz - st.z, st.cx - st.x) + rand(-0.4, 0.4);
      const diff = Math.atan2(Math.sin(back - st.moveAngle), Math.cos(back - st.moveAngle));
      st.moveAngle += diff * clamp(dt * 5.5, 0, 1);
    }

    let speed = 6.2;
    let steer = 0;
    if (mode === 'hop') { speed = 6.5; steer = Math.sin(t * 2.2) * 0.9; }
    else if (mode === 'zigzag') { speed = 7.1; steer = Math.sin(t * 4.4) * 1.9; }
    else if (mode === 'glide') { speed = 6.4; steer = Math.sin(t * 1.8) * 1.25; }
    else { speed = 5.8; steer = Math.sin(t * 2.8) * 1.1; }

    st.moveAngle += steer * dt;
    const nx = clamp(st.x + Math.cos(st.moveAngle) * speed * dt, -PLAY_LIMIT_X + 12, PLAY_LIMIT_X - 12);
    const nz = clamp(st.z + Math.sin(st.moveAngle) * speed * dt, -PLAY_LIMIT_Z + 12, PLAY_LIMIT_Z - 12);

    // Keep land critters from wandering into deep water unless aquatic
    const surf = appRef.surfaceY(nx, nz);
    if (mode !== 'glide' && surf < WATER_Y + 0.05) {
      st.moveAngle += Math.PI * 0.72;
    } else {
      st.x = nx;
      st.z = nz;
    }

    st.groundY = Math.max(appRef.surfaceY(st.x, st.z), WATER_Y - 0.1);
    const hop = mode === 'hop'
      ? Math.abs(Math.sin(st.phaseT * 5.2)) * 1.15
      : (mode === 'glide' ? 0.35 + Math.sin(t * 4.2) * 0.22 : Math.abs(Math.sin(st.phaseT * 7.2)) * 0.42);
    st.y = st.groundY + hop;

    const targetYaw = Math.atan2(Math.cos(st.moveAngle), Math.sin(st.moveAngle));
    const yDiff = Math.atan2(Math.sin(targetYaw - st.yaw), Math.cos(targetYaw - st.yaw));
    st.yaw += yDiff * clamp(dt * 10, 0, 1);

    if (st.chirpCd <= 0) {
      st.chirpCd = rand(1.4, 2.4);
      SFX.blip(620 + st.id * 22);
    }
    if (st.trailCd <= 0) {
      st.trailCd = 0.085;
      const c = RAINBOW_COLS[Math.floor(t * 6) % RAINBOW_COLS.length];
      spawnParticle3D(st.x + rand(-0.35, 0.35), st.y + 0.55, st.z + rand(-0.35, 0.35), rand(-0.6, 0.6), rand(0.9, 2.0), rand(-0.6, 0.6), c, 0.55);
    }
  }

  function syncSquishyRigVisual(t, appRef) {
    const sqObj = appRef.World?.squishes3D?.[st.id];
    if (!sqObj) return;
    sqObj.group.visible = true;
    sqObj.group.position.set(st.x, st.y, st.z);
    sqObj.group.rotation.y = st.yaw;
    if (st.phase === 'rhythm') {
      sqObj.squashPivot.position.y = 0;
      const wob = Math.sin(t * 6.5) * 0.08;
      sqObj.squashPivot.scale.set(1 + wob, 1 - wob * 0.7, 1 + wob);
      sqObj.squashPivot.rotation.set(Math.sin(t * 3.1) * 0.14, 0, Math.cos(t * 2.7) * 0.14);
      sqObj._glb?.play?.('happy');
    } else if (st.phase === 'celebrate') {
      sqObj.squashPivot.scale.setScalar(1.08 + Math.sin(t * 18) * 0.10);
      sqObj.squashPivot.rotation.set(0, t * 8, 0);
      sqObj._glb?.play?.('happy');
    } else {
      sqObj.squashPivot.position.y = 0;
      sqObj.squashPivot.rotation.set(0, 0, 0);
      sqObj.squashPivot.scale.set(1, 1, 1);
      sqObj._glb?.play?.(st.pauseT > 0 ? 'happy' : 'walk');
    }
  }

  function syncVisuals(dt, t, appRef) {
    const { P, camera } = appRef;
    vis.root.visible = true;

    const showChase = st.phase === 'chase';
    vis.chaseHalo.visible = showChase;
    if (showChase) {
      vis.chaseHalo.position.set(st.x, st.groundY + 0.14, st.z);
      vis.chaseHalo.scale.setScalar(1.0 + Math.sin(t * 6.5) * 0.12);
      vis.chaseHalo.material.color.set(dist2(P.x, P.z, st.x, st.z) <= LASSO_RANGE ? '#80ffdb' : '#ffd166');
    }

    const showLasso = st.phase === 'lasso' || st.phase === 'rhythm';
    vis.lassoRibbon.visible = showLasso;
    if (showLasso) {
      const prog = st.phase === 'lasso' ? clamp(st.phaseT / LASSO_DUR, 0.05, 1) : 1;
      const px = P.x, py = P.y + 0.95, pz = P.z;
      const bx = st.x, by = st.y + 0.55, bz = st.z;
      updateLassoRibbon(vis.lassoRibbon, px, py, pz, bx, by, bz, t, prog);
      for (let i = 0; i < vis.lassoBeads.length; i++) {
        const bead = vis.lassoBeads[i];
        bead.visible = true;
        const frac = (((i / vis.lassoBeads.length) + t * 0.85) % 1) * prog;
        bead.position.set(
          lerp(px, bx, frac),
          lerp(py, by, frac) + Math.sin(frac * Math.PI * 3 - t * 9) * 0.14,
          lerp(pz, bz, frac)
        );
        bead.rotation.set(t * 4 + i, t * 3 + i, 0);
      }
    } else {
      for (const b of vis.lassoBeads) b.visible = false;
    }

    const showBubble = st.phase === 'lasso' || st.phase === 'rhythm';
    vis.bubbleGroup.visible = showBubble;
    if (showBubble) {
      const grow = st.phase === 'lasso' ? clamp((st.phaseT / LASSO_DUR) * 1.15, 0.2, 1) : 1;
      if (st.bubblePopT > 0) st.bubblePopT = Math.max(0, st.bubblePopT - dt);
      const popBoost = st.bubblePopT > 0 ? Math.sin((st.bubblePopT / 0.28) * Math.PI) * 0.26 : 0;
      const beatScale = 1 + st.beats * 0.06 + popBoost;
      vis.bubbleGroup.position.set(st.x, st.y + 0.52, st.z);
      vis.bubbleGroup.scale.setScalar(grow * beatScale);
      vis.bubbleEquat.rotation.set(Math.sin(t * 2.2) * 0.7, t * 1.9, Math.cos(t * 1.7) * 0.5);
      _col.setHSL(((t * 0.25) + st.beats * 0.18) % 1, 0.75, 0.72, THREE.SRGBColorSpace);
      vis.bubbleMat.emissive.copy(_col);
      vis.bubbleMat.emissiveIntensity = 0.22 + st.beats * 0.10 + popBoost * 0.6;
    }

    const showRings = st.phase === 'rhythm';
    vis.ringRig.visible = showRings;
    if (showRings) {
      vis.ringRig.position.set(st.x, st.y + 0.52, st.z);
      if (camera) vis.ringRig.quaternion.copy(camera.quaternion);
      const [minR, maxR] = sweetRange(appRef);
      const inSweet = st.ringRatio >= minR && st.ringRatio <= maxR;
      vis.shrinkRing.scale.setScalar(clamp(st.ringRatio, 0.35, 2.3));
      vis.shrinkRingMat.color.set(inSweet ? '#80ffdb' : '#ffd166');
      vis.targetRingMat.color.set(inSweet ? '#80ffdb' : '#fff8ec');
      vis.sweetBandMat.opacity = inSweet ? 0.34 : 0.13;
      vis.sweetBandMat.color.set(inSweet ? '#80ffdb' : '#ffd166');
      vis.beatPips.forEach((pip, idx) => {
        const lit = idx < st.beats;
        pip.material.color.set(lit ? '#ffd166' : '#8d6eb8');
        pip.scale.setScalar(lit ? 1.32 + Math.sin(t * 10 + idx) * 0.12 : 0.78);
        pip.rotation.y = t * 3 + idx;
      });
    }
  }

  const api = {
    get activeHud() {
      if (!st) return null;
      const gp = Input.usingGP;
      let sub = '';
      if (st.phase === 'chase') {
        const d = dist2(app.P.x, app.P.z, st.x, st.z);
        sub = d <= LASSO_RANGE
          ? `Press [${gp ? 'A / X' : 'F / Click'}] to Cast Sparkle Bubble Lasso!`
          : `Chase ${st.sq.name} (${Math.round(d)}m) & cast Bubble Lasso!`;
      } else if (st.phase === 'lasso') {
        sub = `Sparkle Bubble Lasso! Catching ${st.sq.name}...`;
      } else if (st.phase === 'rhythm') {
        sub = `Press [${gp ? 'A' : 'Space / F / Click'}] on the Pearl Ring! (${st.beats}/3)`;
      } else {
        sub = `HARMONY CATCH!! ${st.sq.name} is joining your team!`;
      }
      return {
        id: 'capture',
        name: `Harmony Catch: ${st.sq.name}`,
        sub,
        checkpoints: st.beats,
        total: 3,
        noQuit: false
      };
    },

    isActive() {
      return Boolean(st);
    },

    getPhase() {
      return st ? st.phase : null;
    },

    startCatch(id, appRef = app) {
      const idx = clamp(Math.floor(Number(id) || 0), 0, SQUISHIES.length - 1);
      const { G, P } = appRef;
      if (!G || G.squishies[idx]) return false;
      const sq = SQUISHIES[idx];
      const baseX = sq.x;
      const baseZ = idx === 11 ? sq.z - 12 : sq.z;
      // Use real Squishy spot in gameplay; if invoked synthetically from far away, bring nearby so it's live & visible
      const farAway = dist2(P.x, P.z, baseX, baseZ) > 50;
      const cx = farAway ? clamp(P.x + Math.cos(P.ang || 0) * 8.5, -PLAY_LIMIT_X + 16, PLAY_LIMIT_X - 16) : baseX;
      const cz = farAway ? clamp(P.z + Math.sin(P.ang || 0) * 8.5, -PLAY_LIMIT_Z + 16, PLAY_LIMIT_Z - 16) : baseZ;
      const popA = Math.atan2(cz - P.z, cx - P.x) + rand(-0.6, 0.6);
      const sx = clamp(cx + Math.cos(popA) * 3.8, -PLAY_LIMIT_X + 12, PLAY_LIMIT_X - 12);
      const sz = clamp(cz + Math.sin(popA) * 3.8, -PLAY_LIMIT_Z + 12, PLAY_LIMIT_Z - 12);
      const gy = Math.max(appRef.surfaceY(sx, sz), WATER_Y - 0.1);

      st = {
        id: idx,
        sq,
        phase: 'chase',
        phaseT: 0,
        lockT: 0.22,
        cx, cz,
        x: sx, y: gy + 0.4, z: sz,
        groundY: gy,
        yaw: Math.atan2(P.x - sx, P.z - sz),
        moveAngle: popA,
        turnTimer: 0.85,
        pauseT: 0.35,
        chirpCd: 0.6,
        trailCd: 0,
        beats: 0,
        ringRatio: RING_START_RATIO,
        bubblePopT: 0,
        celStartX: sx, celStartY: gy, celStartZ: sz
      };

      SFX.boing(1.25);
      Input.rumble(0.20, 0.32, 110);
      burst3D(sx, gy + 1.0, sz, sq.col || '#ffd166', 18);
      appRef.Quests?.pushToast?.(
        `${sq.name} Popped Free!`,
        `Get within 14m & press [F / Click] to cast your Sparkle Bubble Lasso!`,
        sq.col || '#ff9ebb',
        3.4
      );
      return true;
    },

    cancel() {
      st = null;
      hideAll();
      clearPrompt(app);
    },

    getNearbyPrompt(appRef = app) {
      if (!st) return null;
      const gp = Input.usingGP;
      if (st.phase === 'chase') {
        const d = dist2(appRef.P.x, appRef.P.z, st.x, st.z);
        if (d <= LASSO_RANGE) {
          return {
            text: `Cast Bubble Lasso at ${st.sq.name}`,
            key: gp ? 'A' : 'F',
            x: st.x, y: st.y + 1.9, z: st.z, dist: d, _owner: 'capture'
          };
        }
        return null;
      }
      if (st.phase === 'rhythm') {
        const [minR, maxR] = sweetRange(appRef);
        const ready = st.ringRatio >= minR && st.ringRatio <= maxR;
        return {
          text: ready ? `NOW! Harmony Catch ${st.sq.name}! (${st.beats}/3)` : `Harmony Catch ${st.sq.name} (${st.beats}/3)`,
          key: gp ? 'A' : 'Space',
          x: st.x, y: st.y + 2.2, z: st.z, dist: 0.5, _owner: 'capture'
        };
      }
      return null;
    },

    handleInteract(appRef = app) {
      if (!st || st.lockT > 0) return Boolean(st);
      const { P } = appRef;

      if (st.phase === 'chase') {
        const d = dist2(P.x, P.z, st.x, st.z);
        if (d > LASSO_RANGE) {
          appRef.Quests?.pushToast?.('Almost in Reach!', `Move closer to ${st.sq.name} (${Math.round(d)}m) to cast your Bubble Lasso!`, '#ffd166', 1.8);
          return true;
        }
        st.phase = 'lasso';
        st.phaseT = 0;
        st.lockT = LASSO_DUR + 0.12;
        st.beats = 0;
        st.ringRatio = RING_START_RATIO;
        st.groundY = Math.max(appRef.surfaceY(st.x, st.z), WATER_Y - 0.1);
        if (typeof SFX.captureCast === 'function') SFX.captureCast();
        else SFX.glam();
        Input.rumble(0.18, 0.30, 110);
        burst3D(st.x, st.y + 0.8, st.z, '#9bf6ff', 14);
        return true;
      }

      if (st.phase === 'rhythm') {
        const [minR, maxR] = sweetRange(appRef);
        if (st.ringRatio >= minR && st.ringRatio <= maxR) {
          st.beats++;
          st.bubblePopT = 0.28;
          st.lockT = 0.18;
          if (typeof SFX.captureBeat === 'function') SFX.captureBeat(st.beats);
          else SFX.pearl(st.beats * 2);
          Input.rumble(0.24, 0.44, 120);
          const col = st.beats === 1 ? '#ff9ebb' : (st.beats === 2 ? '#ffd166' : '#80ffdb');
          burst3D(st.x, st.y + 0.6, st.z, col, 16);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU;
            spawnParticle3D(st.x + Math.cos(a) * 0.7, st.y + 0.7, st.z + Math.sin(a) * 0.7, Math.cos(a) * 2.2, rand(1.8, 3.4), Math.sin(a) * 2.2, '#ff5c8a', 0.75);
          }

          if (st.beats >= 3) {
            st.phase = 'celebrate';
            st.phaseT = 0;
            st.celStartX = st.x;
            st.celStartY = st.y;
            st.celStartZ = st.z;
            if (typeof SFX.captureSuccess === 'function') SFX.captureSuccess();
            else SFX.fanfare();
            Input.rumble(0.4, 0.75, 280);
            appRef.engine?.pulseBloom?.(0.26, 0.55);
            for (const c of RAINBOW_COLS) burst3D(st.x, st.y + 0.7, st.z, c, 9);
            appRef.Juice?.celebrationShower?.(st.x, st.y + 0.8, st.z, st.sq.col || '#ffd166');
          } else {
            st.ringRatio = RING_START_RATIO;
          }
        } else {
          popFreeToChase(appRef, `${st.sq.name} Giggled Free!`, 'Time your press when the golden ring hits the pearl ring!');
        }
        return true;
      }

      return true;
    },

    update(dt, t, appRef = app) {
      if (!st) {
        hideAll();
        return;
      }
      if (appRef.G?.squishies?.[st.id]) {
        api.cancel();
        return;
      }
      if (appRef.state !== 'play') {
        if (appRef.state === 'title') api.cancel();
        else vis.root.visible = false;
        return;
      }
      // If player fast-traveled far away, cleanly cancel capture
      if (dist2(appRef.P.x, appRef.P.z, st.cx, st.cz) > 130) {
        api.cancel();
        return;
      }

      const safeDt = clamp(dt || 0.016, 0.001, 0.05);
      st.phaseT += safeDt;
      if (st.lockT > 0) st.lockT = Math.max(0, st.lockT - safeDt);

      if (st.phase === 'chase') {
        stepChaseMovement(safeDt, t, appRef);
      } else if (st.phase === 'lasso') {
        const u = clamp(st.phaseT / LASSO_DUR, 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        st.y = lerp(st.groundY + 0.35, st.groundY + BUBBLE_LIFT_Y, ease);
        st.yaw += safeDt * 5.0;
        if (st.phaseT >= LASSO_DUR) {
          st.phase = 'rhythm';
          st.phaseT = 0;
          st.ringRatio = RING_START_RATIO;
          st.lockT = 0.16;
        }
      } else if (st.phase === 'rhythm') {
        st.y = st.groundY + BUBBLE_LIFT_Y + Math.sin(t * 3.4) * 0.18;
        st.yaw = Math.atan2(appRef.P.x - st.x, appRef.P.z - st.z) + Math.sin(t * 4.2) * 0.38;
        const baseDur = appRef.G?.cozy ? 1.85 : 1.45;
        const cycleDur = Math.max(0.95, baseDur - st.beats * 0.10);
        st.ringRatio -= ((RING_START_RATIO - RING_MIN_RATIO) / cycleDur) * safeDt;
        if (st.ringRatio <= RING_MIN_RATIO) {
          popFreeToChase(appRef, `${st.sq.name} Popped Out!`, 'Scoop them back up with your Sparkle Bubble Lasso!');
        }
      } else if (st.phase === 'celebrate') {
        const u = clamp(st.phaseT / CELEBRATE_DUR, 0, 1);
        const ease = 1 - Math.pow(1 - u, 2);
        const { P } = appRef;
        st.x = lerp(st.celStartX, P.x, ease);
        st.z = lerp(st.celStartZ, P.z, ease);
        st.y = lerp(st.celStartY, P.y + 1.0, ease) + Math.sin(u * Math.PI) * 2.3;
        st.yaw += safeDt * 12;
        if (Math.random() < safeDt * 24) {
          spawnParticle3D(st.x, st.y + 0.4, st.z, rand(-1.5, 1.5), rand(1, 3), rand(-1.5, 1.5), RAINBOW_COLS[Math.floor(Math.random() * RAINBOW_COLS.length)], 0.55);
        }
        if (st.phaseT >= CELEBRATE_DUR) {
          const finishedId = st.id;
          st = null;
          hideAll();
          clearPrompt(appRef);
          completeRescue(finishedId, appRef);
          return;
        }
      }

      syncSquishyRigVisual(t, appRef);
      syncVisuals(safeDt, t, appRef);

      const pr = api.getNearbyPrompt(appRef);
      if (pr) appRef.InteractPrompt = pr;
      else if (appRef.InteractPrompt?._owner === 'capture') appRef.InteractPrompt = null;
    }
  };

  app.Capture = api;
  return api;
}
