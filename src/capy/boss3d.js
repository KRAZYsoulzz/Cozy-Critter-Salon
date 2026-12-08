// ============================================================================
// 3D KING WOBBLE BOSS (3-PHASE ENCOUNTER + CORAL GROUND TELEGRAPH SHOCKWAVES)
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, lerpColor, dist2, TAU, WORLD_LAYOUT } from './config.js';
import { smoothStep, mergeVertexParts, addEmissiveGlowShader, makeHeartShapeGeo, makeStarShapeGeo, makeTubeArc } from './npcs3d.js';
import { loadGlbCharacter } from './glb-models.js';

function buildBossJellyGeo() {
  const pts = [
    [0.01, 0.0], [2.42, 0.0], [2.62, 0.16], [2.56, 0.48],
    [2.42, 0.96], [2.28, 1.50], [2.08, 2.05], [1.78, 2.65],
    [1.36, 3.28], [0.82, 3.78], [0.32, 3.98], [0.0, 4.02]
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const g = new THREE.LatheGeometry(pts, 44);
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const skirtMask = smoothStep(1 - y / 0.72);
    const ripple = r > 0.35 ? 1 + 0.065 * Math.cos(a * 10) * skirtMask : 1;
    pos.setXYZ(i, x * ripple, y + Math.max(0, 0.045 * Math.sin(a * 10)) * skirtMask * (r > 0.35 ? 1 : 0), z * ripple);
    const k = clamp(y / 4.02, 0, 1);
    const hex = k < 0.48 ? lerpColor('#9b73ff', '#ff85c0', k / 0.48) : lerpColor('#ff85c0', '#ffe6f5', (k - 0.48) / 0.52);
    c.set(hex);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  pos.needsUpdate = true;
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

function addBossCrownAndCharms(parts) {
  parts.push({ geo: new THREE.TorusGeometry(0.96, 0.135, 10, 28), pos: [0, 3.84, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', disposeGeo: true });
  parts.push({ geo: new THREE.SphereGeometry(0.86, 16, 12), pos: [0, 3.88, 0], scale: [1, 0.42, 1], color: '#c77dff', disposeGeo: true });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU - Math.PI / 2, isFront = k === 0, pkH = isFront ? 0.88 : 0.62;
    const px = Math.cos(a) * 0.94, pz = Math.sin(a) * 0.94;
    parts.push({ geo: new THREE.ConeGeometry(0.24, pkH, 6), pos: [px, 3.88 + pkH * 0.5, pz], color: '#ffd166', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(isFront ? 0.125 : 0.095, 10, 8), pos: [px, 3.92 + pkH, pz], color: '#ffffff', disposeGeo: true });
    if (!isFront) parts.push({ geo: new THREE.OctahedronGeometry(0.11, 0), pos: [Math.cos(a) * 1.07, 3.88, Math.sin(a) * 1.07], color: k % 2 === 0 ? '#72efdd' : '#c77dff', disposeGeo: true });
  }
  parts.push({ geo: makeHeartShapeGeo(0.20, 0.06), pos: [0, 4.02, 1.06], color: '#ff2a6d', disposeGeo: true });
  parts.push({ geo: makeStarShapeGeo(0.42, 0.19, 5, 0.14), pos: [-0.82, 2.02, 0.22], rot: [0.15, 0.35, -0.25], color: '#fff3b0', glow: 0.26, disposeGeo: true });
  parts.push({ geo: makeHeartShapeGeo(0.38, 0.14), pos: [0.86, 1.45, -0.08], rot: [-0.1, -0.3, 0.2], color: '#80ffdb', glow: 0.20, disposeGeo: true });
  for (const [bx, by, bz, br, bcol] of [[-0.28, 2.85, -0.35, 0.22, '#ffd6ff'], [0.45, 0.92, 0.55, 0.18, '#9bf6ff'], [-1.12, 1.02, -0.32, 0.15, '#ffffff'], [0.22, 2.55, -0.68, 0.16, '#fff3b0']]) {
    parts.push({ geo: new THREE.SphereGeometry(br, 10, 8), pos: [bx, by, bz], color: bcol, glow: 0.16, disposeGeo: true });
  }
}

function buildCrownAndCharmsGeo() {
  const parts = [];
  addBossCrownAndCharms(parts);
  for (const s of [-1, 1]) {
    const yaw = s * 0.32;
    parts.push({ geo: new THREE.SphereGeometry(0.28, 16, 12), pos: [s * 0.68, 2.22, 1.88], rot: [0, yaw, 0], scale: [0.92, 1.08, 0.56], color: '#1d0a29', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.21, 14, 10), pos: [s * 0.70, 2.15, 1.92], rot: [0, yaw, 0], scale: [0.88, 0.72, 0.48], color: '#9d4edd', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.095, 10, 8), pos: [s * 0.64, 2.31, 2.02], scale: [1, 1, 0.5], color: '#ffffff', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.046, 8, 6), pos: [s * 0.75, 2.13, 2.02], scale: [1, 1, 0.5], color: '#ffffff', disposeGeo: true });
    parts.push({ geo: new THREE.SphereGeometry(0.28, 12, 10), pos: [s * 1.15, 1.65, 1.82], rot: [0, s * 0.48, 0], scale: [1.22, 0.72, 0.45], color: '#ff4d88', disposeGeo: true });
  }
  return mergeVertexParts(parts, { withGlow: true });
}

function buildBossMouthGeo(cured) {
  if (!cured) {
    return mergeVertexParts([
      { geo: new THREE.SphereGeometry(0.32, 16, 12), pos: [0, 1.48, 2.20], scale: [0.96, 1.18, 0.42], color: '#59183a', disposeGeo: true },
      { geo: new THREE.SphereGeometry(0.19, 12, 10), pos: [0, 1.32, 2.26], scale: [1.05, 0.72, 0.62], color: '#ff8fab', disposeGeo: true }
    ]);
  }
  const smilePts = [[-0.48, 1.56, 2.08], [-0.24, 1.36, 2.22], [0, 1.29, 2.26], [0.24, 1.36, 2.22], [0.48, 1.56, 2.08]];
  return mergeVertexParts([
    ...makeTubeArc(smilePts, 0.068, '#59183a'),
    { geo: new THREE.SphereGeometry(0.14, 10, 8), pos: [0, 1.22, 2.22], scale: [1.1, 0.75, 0.55], color: '#ff8fab', disposeGeo: true }
  ]);
}

function makeBossTelegraphs(parentGroup, App) {
  const ringGeo = new THREE.RingGeometry(0.90, 1.0, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const fillGeo = new THREE.CircleGeometry(0.90, 32);
  fillGeo.rotateX(-Math.PI / 2);
  const shockGeo = new THREE.RingGeometry(0.76, 1.0, 36);
  shockGeo.rotateX(-Math.PI / 2);
  const waveGeo = new THREE.RingGeometry(0.93, 1.0, 48);
  waveGeo.rotateX(-Math.PI / 2);

  const teleRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ff5c8a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  const teleFill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: '#ff5c8a', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }));
  const shockMesh = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: '#ff70a6', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const waveMesh = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  teleRing.visible = teleFill.visible = shockMesh.visible = waveMesh.visible = false;
  teleRing.renderOrder = teleFill.renderOrder = shockMesh.renderOrder = waveMesh.renderOrder = 3;
  parentGroup.add(teleRing, teleFill, shockMesh, waveMesh);

  if (App.World && Array.isArray(App.World.reflectionSkipMeshes)) {
    App.World.reflectionSkipMeshes.push(teleRing, teleFill, shockMesh, waveMesh);
  }
  return { teleRing, teleFill, shockMesh, waveMesh };
}

export function createBoss3D(parentGroup, App) {
  const { Boss } = App;
  const jellyMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.36, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.30,
    iridescence: 0.25, envMapIntensity: 0.55, emissive: new THREE.Color('#ff70a6'), emissiveIntensity: 0.08,
    transparent: true, opacity: 0.88, depthWrite: false
  });
  const detailMat = addEmissiveGlowShader(new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.40, metalness: 0.10, clearcoat: 0.20, clearcoatRoughness: 0.30
  }));

  const group = new THREE.Group();
  const squashPivot = new THREE.Group();
  group.add(squashPivot);
  group.position.set(Boss.x, App.terrainY(Boss.x, Boss.z), Boss.z);

  const jellyBodyMesh = new THREE.Mesh(buildBossJellyGeo(), jellyMat);
  jellyBodyMesh.castShadow = jellyBodyMesh.receiveShadow = true;
  jellyBodyMesh.renderOrder = 2;
  const crownAndCharmsMesh = new THREE.Mesh(buildCrownAndCharmsGeo(), detailMat);
  crownAndCharmsMesh.castShadow = false;
  crownAndCharmsMesh.renderOrder = 1;
  const mouthGeos = { hiccup: buildBossMouthGeo(false), smile: buildBossMouthGeo(true) };
  const mouthMesh = new THREE.Mesh(Boss.cured ? mouthGeos.smile : mouthGeos.hiccup, detailMat);
  mouthMesh.castShadow = false;
  mouthMesh.renderOrder = 1;

  const dizzyHalo = new THREE.Group();
  dizzyHalo.position.y = 3.85;
  dizzyHalo.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.24, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffd166', toneMapped: false });
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * TAU;
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35);
    dizzyHalo.add(star);
  }

  squashPivot.add(crownAndCharmsMesh, mouthMesh, jellyBodyMesh, dizzyHalo);
  parentGroup.add(group);
  const tele = makeBossTelegraphs(parentGroup, App);
  if (App.World && Array.isArray(App.World.reflectionSkipMeshes)) {
    App.World.reflectionSkipMeshes.push(crownAndCharmsMesh, mouthMesh, dizzyHalo);
  }

  const rig = {
    group, squashPivot, jellyBodyMesh, crownAndCharmsMesh, mouthMesh, mouthGeos, dizzyHalo,
    ...tele, meshes: [jellyBodyMesh, crownAndCharmsMesh, mouthMesh],
    _cured: Boolean(Boss.cured), _hits: Boss.hits || 0, _scale: Boss.cured ? 0.62 : 1,
    _wobbleAmp: 0, _yaw: 0, _prevT: NaN, _glb: null,
    _ai: {
      mode: 'patrol', timer: 1.4, tx: WORLD_LAYOUT.BOSS.x, tz: WORLD_LAYOUT.BOSS.z, sx: WORLD_LAYOUT.BOSS.x, teleR: 6.5, shockT: 0, shockMax: 0.42, shockR: 6.5, shockHit: false,
      dizzyT: 0, waveActive: false, waveR: 0, waveHit: false, wx: WORLD_LAYOUT.BOSS.x, wz: WORLD_LAYOUT.BOSS.z
    }
  };
  Boss.group = Boss.sprite = group;
  Boss.texObj = null;
  Boss.phase = Boss.cured ? 0 : 1;
  App.Boss3D = rig;
  loadGlbCharacter('boss_king_wobble', { castShadow: true }).then(ctrl => {
    rig._glb = ctrl;
    squashPivot.add(ctrl.root);
    jellyBodyMesh.visible = false;
    crownAndCharmsMesh.visible = false;
    mouthMesh.visible = false;
  }).catch(() => {});
  return rig;
}

function updateBossShockwave(rig, dt, App) {
  const ai = rig._ai;
  if (ai.shockT <= 0) { rig.shockMesh.visible = false; return; }
  ai.shockT = Math.max(0, ai.shockT - dt);
  const u = 1 - ai.shockT / ai.shockMax;
  rig.shockMesh.visible = true;
  const r = lerp(1.2, ai.shockR * 1.15, u);
  rig.shockMesh.position.set(ai.tx, App.terrainY(ai.tx, ai.tz) + 0.12, ai.tz);
  rig.shockMesh.scale.setScalar(r);
  rig.shockMesh.material.opacity = (1 - u) * 0.88;

  const { P } = App;
  if (!ai.shockHit && App.state === 'play' && (P.iFrames || 0) <= 0) {
    const d = dist2(P.x, P.z, ai.tx, ai.tz);
    const groundY = App.terrainY(P.x, P.z);
    if (d <= ai.shockR && P.y <= groundY + 1.45) {
      ai.shockHit = true;
      App.Quests?.damagePlayer?.(ai.tx, ai.tz, 1, App);
    }
  }
}

function updateBossArenaWave(rig, dt, App) {
  const { Boss, G, P } = App;
  const ai = rig._ai;
  if (Boss.cured || !ai.waveActive) { rig.waveMesh.visible = false; return; }
  const spd = G.cozy ? 8.5 : 10.5 + (Boss.phase || 1) * 1.3;
  ai.waveR += spd * dt;
  if (ai.waveR > 28) {
    ai.waveActive = false;
    rig.waveMesh.visible = false;
    return;
  }
  rig.waveMesh.visible = true;
  rig.waveMesh.position.set(ai.wx, App.terrainY(ai.wx, ai.wz) + 0.16, ai.wz);
  rig.waveMesh.scale.setScalar(ai.waveR);
  rig.waveMesh.material.opacity = (1 - ai.waveR / 28) * 0.92;
  if (!ai.waveHit && App.state === 'play' && (P.iFrames || 0) <= 0) {
    const d = dist2(P.x, P.z, ai.wx, ai.wz);
    if (Math.abs(d - ai.waveR) < 0.85 && P.y <= App.terrainY(P.x, P.z) + 0.95) {
      ai.waveHit = true;
      App.Quests?.damagePlayer?.(ai.wx, ai.wz, 1, App);
    }
  }
}

function stepBossPhaseAI(rig, dt, t, App) {
  const { Boss, G, P } = App;
  const ai = rig._ai;
  const bx0 = WORLD_LAYOUT.BOSS.x, bz0 = WORLD_LAYOUT.BOSS.z;
  const near = !Boss.cured && App.state === 'play' && dist2(P.x, P.z, bx0, bz0) < 38;
  if (!near) {
    ai.mode = 'patrol'; ai.timer = 1.2;
    ai.waveActive = false; rig.waveMesh.visible = false;
    rig.teleRing.visible = rig.teleFill.visible = false;
    Boss.phase = Boss.cured ? 0 : clamp((Boss.hits || 0) + 1, 1, 3);
    if (Boss.cured) Boss.x = lerp(Boss.x, bx0, clamp(dt * 4, 0, 1));
    return 0;
  }
  const phase = clamp((Boss.hits || 0) + 1, 1, 3);
  Boss.phase = phase;
  const windup = G.cozy ? 1.55 : 1.15;
  ai.timer -= dt;
  if (ai.mode === 'patrol') {
    rig.teleRing.visible = rig.teleFill.visible = false;
    Boss.x = bx0 + Math.sin(t * (0.95 + phase * 0.35)) * (7.5 + phase * 1.4);
    if (ai.timer <= 0) {
      ai.mode = 'telegraph'; ai.timer = windup; ai.sx = Boss.x;
      ai.tx = clamp(P.x * 0.45 + Boss.x * 0.55, bx0 - 13, bx0 + 13);
      ai.tz = clamp(bz0 + Math.sin(t) * 2.5, bz0 - 4, bz0 + 5);
      ai.teleR = 5.4 + phase * 1.45;
      App.Quests?.playSfx?.('telegraph');
    }
    return 0;
  }
  if (ai.mode === 'telegraph') {
    const u = clamp(1 - ai.timer / windup, 0, 1);
    const ty = App.terrainY(ai.tx, ai.tz) + 0.08;
    rig.teleRing.visible = rig.teleFill.visible = true;
    rig.teleRing.position.set(ai.tx, ty, ai.tz);
    rig.teleFill.position.set(ai.tx, ty + 0.01, ai.tz);
    rig.teleRing.scale.setScalar(ai.teleR);
    rig.teleFill.scale.setScalar(Math.max(0.05, ai.teleR * u));
    if (ai.timer <= 0) { ai.mode = 'hop'; ai.timer = 0.68; rig.teleRing.visible = rig.teleFill.visible = false; }
    return 0;
  }
  const u = clamp(1 - ai.timer / 0.68, 0, 1);
  Boss.x = lerp(ai.sx, ai.tx, u);
  if (ai.timer <= 0) {
    ai.mode = 'patrol';
    ai.timer = Math.max(0.85, (2.3 - phase * 0.35) * (G.cozy ? 1.35 : 1.0));
    ai.shockT = ai.shockMax; ai.shockR = ai.teleR; ai.shockHit = false;
    ai.waveActive = true; ai.waveR = 2.0; ai.waveHit = false; ai.wx = ai.tx; ai.wz = ai.tz;
    rig._wobbleAmp = Math.max(rig._wobbleAmp, 0.22);
    App.Juice?.boingPuff?.(ai.tx, App.terrainY(ai.tx, ai.tz) + 0.2, ai.tz, '#ff70a6');
  }
  return Math.sin(u * Math.PI) * (2.6 + phase * 0.75);
}

export function updateBoss3D(t, App) {
  const rig = App.Boss3D;
  if (!rig) return;
  const { Boss, P } = App;
  if (dist2(P.x, P.z, Boss.x, Boss.z) > 165) {
    rig.group.visible = rig.teleRing.visible = rig.teleFill.visible = rig.shockMesh.visible = rig.waveMesh.visible = false;
    return;
  }
  rig.group.visible = true;
  const rawDt = Number.isFinite(rig._prevT) ? t - rig._prevT : 1;
  const snap = !Number.isFinite(rig._prevT) || Math.abs(rawDt) > 0.4;
  const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
  rig._prevT = t;

  const hopY = stepBossPhaseAI(rig, dt, t, App);
  updateBossShockwave(rig, dt, App);
  updateBossArenaWave(rig, dt, App);
  Boss.group.position.set(Boss.x, App.terrainY(Boss.x, Boss.z), Boss.z);

  if ((Boss.hits || 0) > rig._hits) {
    rig._wobbleAmp = 0.28;
    rig._ai.dizzyT = 2.2;
  }
  rig._hits = Boss.hits || 0;
  rig._wobbleAmp = snap ? 0 : rig._wobbleAmp * Math.exp(-dt * 4.5);
  rig._ai.dizzyT = snap ? 0 : Math.max(0, rig._ai.dizzyT - dt);
  rig.dizzyHalo.visible = !Boss.cured && rig._ai.dizzyT > 0;
  if (rig.dizzyHalo.visible) rig.dizzyHalo.rotation.y = t * 5.2;

  const targetScale = Boss.cured ? 0.62 : Math.max(0.55, 1 - rig._hits * 0.10);
  rig._scale = snap ? targetScale : lerp(rig._scale, targetScale, clamp(dt * 8, 0, 1));
  const hiccup = !Boss.cured && Math.sin(t * 2.2) > 0.65 ? Math.sin((t * 2.2 - 0.65) * 6) * 0.06 : 0;
  const wx = Math.sin(t * 3.8) * 0.055 + Math.sin(t * 18) * rig._wobbleAmp + hiccup;
  rig.squashPivot.position.y = hopY;
  rig.squashPivot.scale.set(rig._scale * (1 + wx), rig._scale * (1 - wx * 0.85), rig._scale * (1 + wx));

  const targetYaw = dist2(P.x, P.z, Boss.x, Boss.z) < 42 ? clamp(Math.atan2(P.x - Boss.x, P.z - Boss.z) * 0.45, -0.55, 0.55) : 0;
  rig._yaw = snap ? targetYaw : lerp(rig._yaw, targetYaw, clamp(dt * 5, 0, 1));
  rig.group.rotation.y = rig._yaw;

  if (Boolean(Boss.cured) !== rig._cured) {
    rig._cured = Boolean(Boss.cured);
    rig.mouthMesh.geometry = rig._cured ? rig.mouthGeos.smile : rig.mouthGeos.hiccup;
  }
  if (rig._glb) {
    rig._glb.play(Boss.cured ? 'happy' : 'idle');
    rig._glb.update(dt);
  }
}
