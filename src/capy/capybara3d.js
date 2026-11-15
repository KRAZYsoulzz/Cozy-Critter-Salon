// ============================================================================
// SCULPTED 3D VINYL-PLUSH PLAYER CAPYBARA RIG & COSMETIC COORDINATOR
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, COSMETICS, WATER_Y } from './config.js';
import { makeFurBumpTex } from './capybara3d-parts.js';
import {
  NECK_POS, BODY_Y, HAT_POS, makeCapyV2PaletteManager as makePlushPaletteManager,
  makeFaceGlamManager, buildFaceGlamGeometry, buildTorsoGeometry, buildLegGeometry,
  buildHeadGeometry, buildEarGeometry, buildSingleEyesOpenGeo, resolveEyeVariantSpec,
  buildEyesClosedGeometry, buildSingMouthGeometry, applyCelRimShader
} from './capybara3d-v2.js';
import { buildRigHats } from './capybara3d-hats.js';

function makeContactShadow() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(24,10,42,0.52)');
  g.addColorStop(0.65, 'rgba(24,10,42,0.20)');
  g.addColorStop(1, 'rgba(24,10,42,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
  );
  shadow.renderOrder = 1;
  return shadow;
}

function registerReflectionSkips(App, skipList) {
  if (!App.World) return;
  if (!Array.isArray(App.World.reflectionSkipMeshes)) App.World.reflectionSkipMeshes = [];
  for (const m of skipList) {
    if (m && !App.World.reflectionSkipMeshes.includes(m)) {
      App.World.reflectionSkipMeshes.push(m);
    }
  }
}

function makeRigMaterials(paletteMgr, glamMgr) {
  return {
    plushMat: applyCelRimShader(new THREE.MeshPhysicalMaterial({
      map: paletteMgr.tex,
      bumpMap: makeFurBumpTex(),
      bumpScale: 0.012,
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.24,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color('#fff5e6')
    }), { rimStrength: 0.34, celCrisp: 0.48 }),
    eyeMat: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
    }),
    hatMat: applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 }), { rimStrength: 0.24, celCrisp: 0.28 }),
    glamMat: new THREE.MeshStandardMaterial({
      map: glamMgr.tex,
      transparent: true,
      depthWrite: false,
      alphaTest: 0.02,
      roughness: 0.68,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    })
  };
}

function buildHeadAssembly(bodyPivot, mats) {
  const headGroup = new THREE.Group();
  headGroup.position.set(...NECK_POS);
  bodyPivot.add(headGroup);
  const headMesh = new THREE.Mesh(buildHeadGeometry(), mats.plushMat);
  headMesh.castShadow = headMesh.receiveShadow = true;
  const earL = new THREE.Mesh(buildEarGeometry(-1), mats.plushMat);
  earL.position.set(-0.24, 0.39, -0.14);
  earL.rotation.set(-0.18, 0.25, 0.36);
  const earR = new THREE.Mesh(buildEarGeometry(1), mats.plushMat);
  earR.position.set(0.24, 0.39, -0.14);
  earR.rotation.set(-0.18, -0.25, -0.36);
  const eyeGeos = {};
  const getEyeGeo = (specOrMk) => {
    const sp = resolveEyeVariantSpec(specOrMk);
    const key = `${sp.catchlight}|${sp.lashes}|${sp.wing ? 1 : 0}`;
    if (!eyeGeos[key]) eyeGeos[key] = buildSingleEyesOpenGeo(sp);
    return { key, geo: eyeGeos[key] };
  };
  for (const mk of COSMETICS.makeup) getEyeGeo(mk);
  eyeGeos.default = eyeGeos.default || getEyeGeo('default').geo;
  eyeGeos.star = eyeGeos.star || getEyeGeo('star').geo;
  eyeGeos.heart = eyeGeos.heart || getEyeGeo('rainbow').geo;
  const initEye = getEyeGeo(COSMETICS.makeup[0]);
  const eyesOpenMesh = new THREE.Mesh(initEye.geo, mats.eyeMat);
  const eyesClosedMesh = new THREE.Mesh(buildEyesClosedGeometry(), mats.eyeMat);
  eyesClosedMesh.visible = false;
  const singMouthMesh = new THREE.Mesh(buildSingMouthGeometry(), mats.hatMat);
  singMouthMesh.position.set(0, 0.045, 0.548);
  singMouthMesh.visible = false;
  const faceGlamMesh = new THREE.Mesh(buildFaceGlamGeometry(), mats.glamMat);
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(...HAT_POS);
  headGroup.add(headMesh, earL, earR, eyesOpenMesh, eyesClosedMesh, singMouthMesh, faceGlamMesh, hatAnchor);
  return { headGroup, headMesh, earL, earR, eyeGeos, getEyeGeo, initEyeKey: initEye.key, eyesOpenMesh, eyesClosedMesh, singMouthMesh, faceGlamMesh, hatAnchor };
}

function buildLegAssembly(bodyPivot, plushMat) {
  const geoF = buildLegGeometry(false), geoB = buildLegGeometry(true);
  const makeLeg = (geo, x, z) => {
    const m = new THREE.Mesh(geo, plushMat);
    m.position.set(x, 0.44 - BODY_Y, z);
    m.receiveShadow = true;
    bodyPivot.add(m);
    return m;
  };
  return [
    makeLeg(geoF, -0.21, 0.36), makeLeg(geoF, 0.21, 0.36),
    makeLeg(geoB, -0.23, -0.46), makeLeg(geoB, 0.23, -0.46)
  ];
}

function cosmeticKey(eq) {
  return `${eq.fur || ''}|${eq.makeup || ''}|${eq.blush || ''}|${eq.hat || ''}|${eq.trail || ''}`;
}

function makeCosmeticApplier(App, paletteMgr, glamMgr, hd, hatMeshes, axolotlGills) {
  let activeEyeKey = hd.initEyeKey || '';
  return (eq, t = App.gTime || 0) => {
    const sEq = eq || App.P.eq;
    paletteMgr.update(sEq.fur, t);
    glamMgr.update(sEq.makeup, sEq.blush, t);
    const mk = COSMETICS.makeup.find(m => m.id === sEq.makeup) || COSMETICS.makeup[0];
    const nextEye = hd.getEyeGeo(mk);
    if (nextEye.key !== activeEyeKey) {
      activeEyeKey = nextEye.key;
      hd.eyesOpenMesh.geometry = nextEye.geo;
    }
    const activeHat = COSMETICS.hat.some(h => h.id === sEq.hat) ? sEq.hat : 'yuzu';
    for (const [id, mesh] of Object.entries(hatMeshes)) mesh.visible = id === activeHat;
    for (const gill of axolotlGills) gill.visible = activeHat === 'axolotl';
  };
}

export function createCapybara3D(scene, App) {
  const paletteMgr = makePlushPaletteManager(), glamMgr = makeFaceGlamManager();
  const mats = makeRigMaterials(paletteMgr, glamMgr);
  const playerGroup = new THREE.Group(), squashGroup = new THREE.Group(), bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, BODY_Y, 0);
  playerGroup.add(squashGroup);
  squashGroup.add(bodyPivot);

  const torsoMesh = new THREE.Mesh(buildTorsoGeometry(), mats.plushMat);
  torsoMesh.castShadow = torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  const [legFL, legFR, legBL, legBR] = buildLegAssembly(bodyPivot, mats.plushMat);
  const hd = buildHeadAssembly(bodyPivot, mats);
  const { hatMeshes, axolotlGills } = buildRigHats(hd.hatAnchor, mats.hatMat);
  const playerShadow = makeContactShadow();
  scene.add(playerGroup, playerShadow);

  const skipMeshes = [
    playerShadow, legFL, legFR, legBL, legBR, hd.earL, hd.earR,
    hd.eyesOpenMesh, hd.eyesClosedMesh, hd.singMouthMesh, hd.faceGlamMesh, ...axolotlGills
  ];
  registerReflectionSkips(App, skipMeshes);

  const applyCosmetics = makeCosmeticApplier(App, paletteMgr, glamMgr, hd, hatMeshes, axolotlGills);
  applyCosmetics(App.P.eq, 0);

  const rig = {
    group: playerGroup, bodyPivot, squashGroup, headGroup: hd.headGroup, hatAnchor: hd.hatAnchor,
    hatMeshes, eyesOpenMesh: hd.eyesOpenMesh, eyesClosedMesh: hd.eyesClosedMesh,
    singMouthMesh: hd.singMouthMesh, faceGlamMesh: hd.faceGlamMesh, shadow: playerShadow,
    setCosmetics: (eq, t) => {
      const st = rig._internal;
      const nextEq = (eq && eq !== App.P.eq) ? { ...App.P.eq, ...eq } : null;
      st.eqOverride = nextEq;
      const eff = nextEq || App.P.eq;
      const k = cosmeticKey(eff);
      if (k !== st.lastCosmeticKey) {
        st.lastCosmeticKey = k;
        st.reactT = 0.45;
      }
      applyCosmetics(eff, t);
    },
    dispose: () => {
      const disposed = new Set();
      const dropGeo = (g) => { if (g && !disposed.has(g)) { disposed.add(g); g.dispose(); } };
      [torsoMesh, legFL, legFR, legBL, legBR, hd.headMesh, hd.earL, hd.earR, hd.eyesClosedMesh, hd.singMouthMesh, hd.faceGlamMesh, playerShadow, ...Object.values(hatMeshes)].forEach(m => dropGeo(m?.geometry));
      Object.values(hd.eyeGeos).forEach(dropGeo);
      paletteMgr.tex.dispose();
      glamMgr.tex.dispose();
      mats.plushMat.bumpMap?.dispose();
      playerShadow.material.map?.dispose();
      playerShadow.material.dispose();
      Object.values(mats).forEach(m => m.dispose());
    },
    meshes: [torsoMesh, legFL, legFR, legBL, legBR, hd.headMesh, hd.earL, hd.earR, hd.eyesOpenMesh, hd.eyesClosedMesh, hd.singMouthMesh, hd.faceGlamMesh],
    _internal: {
      torsoMesh, legFL, legFR, legBL, legBR, earL: hd.earL, earR: hd.earR, axolotlGills,
      eyeGeos: hd.eyeGeos, skipMeshes, applyCosmetics, lastPEq: { ...App.P.eq },
      lastCosmeticKey: cosmeticKey(App.P.eq), reactT: 0, eqOverride: null, prevT: NaN,
      yaw: Math.PI / 2 - (App.P.ang || 0), yawVel: 0, headGlance: 0
    }
  };
  App.Player3D = rig;
  return rig;
}

function updateTurningAndGlance(rig, P, camera, dt, snapPose, showcase, reactSquash) {
  const st = rig._internal;
  const isGlam = rig._internal?.isGlam;
  const targetYaw = isGlam ? 0 : (Math.PI / 2 - (P.ang || 0));
  const yawDiff = Math.atan2(Math.sin(targetYaw - st.yaw), Math.cos(targetYaw - st.yaw));
  if (snapPose) {
    st.yaw = targetYaw;
    st.yawVel = 0;
  } else {
    const prevYaw = st.yaw;
    st.yaw += yawDiff * clamp(dt * 12, 0, 1);
    st.yawVel = lerp(st.yawVel, Math.atan2(Math.sin(st.yaw - prevYaw), Math.cos(st.yaw - prevYaw)) / dt, clamp(dt * 10, 0, 1));
  }
  rig.group.rotation.y = st.yaw;
  rig.bodyPivot.rotation.z = showcase ? 0 : clamp(-st.yawVel * 0.06, -0.16, 0.16);
  const rx = 1 + reactSquash;
  const ry = 1 - reactSquash * 0.85;
  rig.squashGroup.scale.set((P.sx || 1) * rx, (P.sy || 1) * ry, (P.sx || 1) * rx);

  let targetGlance = 0;
  if ((showcase || P.spd < 0.8) && camera) {
    const gx = isGlam ? 0 : P.x;
    const gz = isGlam ? 0 : P.z;
    const camWorldYaw = Math.atan2(camera.position.x - gx, camera.position.z - gz);
    const rel = Math.atan2(Math.sin(camWorldYaw - st.yaw), Math.cos(camWorldYaw - st.yaw));
    targetGlance = clamp(rel * 0.45, -0.46, 0.46);
  }
  st.headGlance = snapPose ? targetGlance : lerp(st.headGlance, targetGlance, clamp(dt * 7, 0, 1));
  rig.headGroup.rotation.y = st.headGlance;
}

function updateLegsPose(rig, P, t, wAmp, sliding, inSpaFloat, inWaterFloat, showcase) {
  const st = rig._internal;
  const hideSpaLegs = !showcase && inSpaFloat;
  const pairs = [
    [st.legFL, P.wPh, true], [st.legFR, P.wPh + Math.PI, true],
    [st.legBL, P.wPh + Math.PI, false], [st.legBR, P.wPh, false]
  ];
  for (const [leg, ph, isFront] of pairs) {
    leg.visible = !hideSpaLegs;
    if (hideSpaLegs) continue;
    if (showcase) {
      leg.rotation.x = 0;
      leg.position.y = 0.44 - BODY_Y;
    } else if (sliding) {
      leg.rotation.x = isFront ? -0.75 : 0.95;
      leg.position.y = 0.44 - BODY_Y;
    } else if (inWaterFloat) {
      leg.rotation.x = Math.sin(t * 8.5 + ph) * 0.55;
      leg.position.y = 0.44 - BODY_Y;
    } else if (!P.grounded) {
      leg.rotation.x = isFront ? -0.35 : 0.45;
      leg.position.y = 0.44 - BODY_Y;
    } else {
      leg.rotation.x = Math.sin(ph) * 0.52 * wAmp;
      leg.position.y = 0.44 - BODY_Y + Math.max(0, Math.cos(ph)) * 0.07 * wAmp;
    }
  }
}

function updateEyesHatAndShadow(rig, App, visualY, t, singing, showcase, reactHop) {
  const { P } = App;
  const st = rig._internal;
  const blinkMod = (((t + 1.3) % 3.8) + 3.8) % 3.8;
  // Closet & Name showcase forces normal blinking eyes (never closed spa zen eyes)
  const eyesClosed = showcase ? (blinkMod > 3.67) : Boolean(P.zen || singing || blinkMod > 3.67);
  rig.eyesOpenMesh.visible = !eyesClosed;
  rig.eyesClosedMesh.visible = eyesClosed;
  rig.singMouthMesh.visible = !showcase && singing;
  if (!showcase && singing) rig.singMouthMesh.scale.setScalar(1 + Math.sin(t * 24) * 0.14);

  const bobVal = showcase ? reactHop * 0.35 : clamp((P.hatBob || 0) * 0.028, -0.02, 0.16) + reactHop * 0.25;
  rig.hatAnchor.position.y = HAT_POS[1] + Math.max(-0.02, bobVal);
  rig.hatAnchor.rotation.z = showcase ? 0 : clamp((P.hatTilt || 0) * 0.8 + st.yawVel * 0.04, -0.25, 0.25);
  rig.hatAnchor.rotation.x = showcase ? 0 : clamp(-(P.vy || 0) * 0.012, -0.18, 0.18);
  const gw = Math.sin(t * 7) * 0.16;
  st.axolotlGills[0].rotation.y = gw;
  st.axolotlGills[1].rotation.y = -gw;

  const floorY = st.isGlam ? 180.34 : (P.supportY ?? App.surfaceY(P.x, P.z));
  const shY = st.isGlam ? 180.365 : (Math.max(floorY, P.inSpa ? 0.42 : WATER_Y) + 0.025);
  rig.shadow.position.set(st.isGlam ? 0 : P.x, shY, st.isGlam ? 0 : P.z);
  const heightAbove = Math.max(0, visualY - shY);
  rig.shadow.scale.setScalar(clamp(1 - heightAbove * 0.08, 0.4, 1));
  rig.shadow.material.opacity = (!showcase && (P.inWater || P.inSpa)) ? 0.35 : clamp(0.88 - heightAbove * 0.06, 0.32, 0.88);
}

export function updateCapybara3D(t, App) {
  const rig = App.Player3D;
  if (!rig) return;
  const { P, Dialog, state, camera } = App;
  const st = rig._internal;
  registerReflectionSkips(App, st.skipMeshes);

  const isGlam = state === 'glam';
  const showcase = isGlam || state === 'name';
  st.isGlam = isGlam;
  if (P.eq.fur !== st.lastPEq.fur || P.eq.makeup !== st.lastPEq.makeup || P.eq.blush !== st.lastPEq.blush || P.eq.hat !== st.lastPEq.hat || P.eq.trail !== st.lastPEq.trail) {
    st.lastPEq = { ...P.eq };
    st.eqOverride = null;
    const k = cosmeticKey(P.eq);
    if (k !== st.lastCosmeticKey) {
      st.lastCosmeticKey = k;
      st.reactT = 0.45;
    }
  }
  st.applyCosmetics(st.eqOverride || P.eq, t);

  const rawDt = Number.isFinite(st.prevT) ? t - st.prevT : 1;
  const snapPose = !Number.isFinite(st.prevT) || Math.abs(rawDt) > 0.4;
  const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
  st.prevT = t;

  let reactHop = 0, reactSquash = 0, reactEar = 0, reactHead = 0;
  if (st.reactT > 0) {
    st.reactT = Math.max(0, st.reactT - dt);
    const u = 1 - st.reactT / 0.45;
    reactHop = Math.sin(u * Math.PI) * 0.18;
    reactSquash = Math.sin(u * Math.PI * 2) * 0.075 * (1 - u * 0.3);
    reactEar = Math.sin(u * Math.PI * 4) * 0.34 * (1 - u);
    reactHead = Math.sin(u * Math.PI * 2) * 0.08 * (1 - u * 0.4);
  }

  const floorY = P.supportY ?? App.surfaceY(P.x, P.z);
  const inSpaFloat = !showcase && Boolean(P.inSpa && P.vy <= 0.2 && P.y <= 0.46);
  const inWaterFloat = !showcase && Boolean(!inSpaFloat && P.inWater && P.vy <= 0.2 && P.y <= WATER_Y + 0.16);
  const showcaseY = isGlam ? 180.34 : Math.max(floorY, P.inSpa ? 0.42 : (P.inWater ? WATER_Y : -99));
  const visualY = showcase
    ? showcaseY
    : (inSpaFloat ? 0.42 - 0.86 + Math.sin(t * 2.1) * 0.035 : (inWaterFloat ? WATER_Y - 0.82 + Math.sin(t * 3.0) * 0.04 : P.y));

  rig.group.position.set(isGlam ? 0 : P.x, visualY, isGlam ? 0 : P.z);
  updateTurningAndGlance(rig, P, camera, dt, snapPose, showcase, reactSquash);

  const sliding = !showcase && P.slideT > 0;
  const singing = !showcase && P.singT > 0;
  const rescuing = state === 'rescue';
  const wAmp = (showcase || sliding) ? 0 : clamp(P.spd / 12, 0, 1);
  const breathe = Math.sin(t * 2.6) * 0.018;
  const bounce = reactHop + (showcase ? 0 : Math.abs(Math.sin(P.wPh)) * 0.07 * wAmp + (rescuing ? Math.abs(Math.sin(t * 6.5)) * 0.35 : 0));

  rig.bodyPivot.position.y = BODY_Y + bounce - (sliding ? 0.16 : 0);
  rig.bodyPivot.rotation.x = showcase
    ? 0
    : (sliding ? 0.22 : (!P.grounded && !inSpaFloat && !inWaterFloat ? clamp(-P.vy * 0.025, -0.32, 0.28) : (inWaterFloat ? -0.08 : 0)));
  st.torsoMesh.scale.set(1 + breathe * 0.4, 1 - breathe * 0.25, 1 + breathe * 0.4);

  const nod = (!showcase && Dialog) ? Math.sin(t * 7.5) * 0.07 : 0;
  const earFlop = reactEar + (showcase ? 0 : Math.sin(P.wPh * 2) * 0.12 * wAmp + (rescuing ? Math.sin(t * 11) * 0.22 : 0) + (Dialog ? Math.sin(t * 5.2) * 0.06 : 0));
  rig.headGroup.position.y = NECK_POS[1] + breathe * 1.1;
  rig.headGroup.rotation.x = showcase
    ? Math.sin(t * 2.6) * 0.02 - reactHead
    : (singing ? -0.34 - Math.sin(t * 16) * 0.05 : (P.zen ? 0.06 + Math.sin(t * 1.4) * 0.03 : nod + Math.sin(t * 2.6) * 0.02 - reactHead));
  rig.headGroup.rotation.z = (!showcase && rescuing) ? Math.sin(t * 6.5) * 0.09 : 0;
  st.earL.rotation.set(-0.18 - (sliding ? 0.28 : 0) + earFlop, 0.22, 0.34 + Math.sin(t * 2.1) * 0.04 + reactEar * 0.4);
  st.earR.rotation.set(-0.18 - (sliding ? 0.28 : 0) - earFlop, -0.22, -0.34 - Math.sin(t * 2.1) * 0.04 - reactEar * 0.4);
  updateLegsPose(rig, P, t, wAmp, sliding, inSpaFloat, inWaterFloat, showcase);
  updateEyesHatAndShadow(rig, App, visualY, t, singing, showcase, reactHop);
}
