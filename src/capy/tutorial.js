// ============================================================================
// INTERACTIVE "FIRST STEPS IN SPA TOWN" HANDS-ON TUTORIAL
//  • Teaches Move -> Jump & Leaf Glider -> Dash -> Lottie -> Mimi's Closet ->
//    Sakura Bounce Flower -> First Squishy Rescue (zero text walls!)
//  • Adapts prompts automatically to Touch / Keyboard / Xbox Controller
//  • Shows a glowing 3D guide ring on target NPCs/objects + rewards +2 pearls/step
// ============================================================================
import * as THREE from 'three';
import { clamp, dist2, SQUISHIES, WORLD_LAYOUT } from './config.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { burst3D } from './world.js';

function isTouch(app) {
  if (app?.touchModePref === 'on') return true;
  if (app?.touchModePref === 'off') return false;
  return Boolean(Input.touchMode);
}

function getStepDefs(app) {
  const touch = isTouch(app);
  const gp = Boolean(Input.usingGP && !touch);
  const moveKey = touch ? 'Left Thumbstick' : (gp ? 'Left Stick' : 'W A S D / Arrows');
  const jumpKey = touch ? 'Jump Button' : (gp ? 'A Button' : 'Space');
  const dashKey = touch ? 'Dash Button' : (gp ? 'B Button' : 'Shift');
  const talkKey = touch ? 'Talk Button' : (gp ? 'A Button' : 'F Key');
  const closetKey = touch ? 'Closet Icon' : (gp ? 'Y Button' : 'Q Key');
  const slime0 = app.World?.slimes?.[0] || { x: -38, z: 12 };

  return [
    {
      id: 'move',
      title: 'Step 1 · Take a Stroll',
      hint: `Move around Spa Town with ${moveKey}!`,
      badge: moveKey,
      target: null
    },
    {
      id: 'glide',
      title: 'Step 2 · Hop & Leaf Glider',
      hint: `Tap ${jumpKey} to hop — hold it in mid-air to float with your Leaf Glider!`,
      badge: `Hold ${jumpKey}`,
      target: null
    },
    {
      id: 'dash',
      title: 'Step 3 · Sparkle Dash',
      hint: `Press ${dashKey} to do a fast cozy slide-dash!`,
      badge: dashKey,
      target: null
    },
    {
      id: 'lottie',
      title: 'Step 4 · Meet Lottie',
      hint: `Walk to the glowing ring by the Hot Spring and tap ${talkKey}!`,
      badge: talkKey,
      target: { x: WORLD_LAYOUT.NPCS.lottie.x, z: WORLD_LAYOUT.NPCS.lottie.z, r: 2.2, col: '#ff9ebb' }
    },
    {
      id: 'closet',
      title: 'Step 5 · Dress-Up Closet',
      hint: `Visit Mimi's Rose Pavilion or tap ${closetKey} to try on hats & looks!`,
      badge: closetKey,
      target: { x: WORLD_LAYOUT.NPCS.mimi.x, z: WORLD_LAYOUT.NPCS.mimi.z, r: 2.4, col: '#ffd166' }
    },
    {
      id: 'bounce',
      title: 'Step 6 · Sakura Bounce Flower',
      hint: 'Jump onto the giant Pink Bounce Flower west of the Spa to fly high!',
      badge: 'Bounce!',
      target: { x: slime0.x, z: slime0.z, r: 3.1, col: '#ff70a6' }
    },
    {
      id: 'rescue',
      title: 'Step 7 · First Friend Rescue!',
      hint: 'Head past the Bounce Flower to catch Mochi with your Sparkle Bubble!',
      badge: 'Catch!',
      target: { x: SQUISHIES[0].x, z: SQUISHIES[0].z, r: 2.8, col: '#80ffdb' }
    }
  ];
}

export function initTutorial(scene, app) {
  // Glowing 3D ground beacon ring + floating chevron diamond for current tutorial target!
  const marker = new THREE.Group();
  marker.name = 'tutorial_beacon_marker';
  marker.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffd166', transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.82, 36).rotateX(-Math.PI / 2), ringMat);
  ringMesh.position.y = 0.14;

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.10, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide })
  );
  innerRing.position.y = 0.16;

  const arrowMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.92, 6),
    new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffaa22', emissiveIntensity: 0.75, roughness: 0.25 })
  );
  arrowMesh.rotation.x = Math.PI;
  arrowMesh.position.y = 3.4;

  marker.add(ringMesh, innerRing, arrowMesh);
  scene.add(marker);

  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(marker);
  }

  const st = {
    walkDist: 0,
    prevX: app.P?.x || 0,
    prevZ: app.P?.z || 0,
    jumps: 0,
    wasGrounded: true,
    visitedCloset: false,
    stepDelay: 0,
    celebrating: false,
    lastStep: -1
  };

  function isActive(appRef = app) {
    const G = appRef.G;
    if (!G || G.tutorialDone) return false;
    return (Number(G.tutorialStep) || 0) < 7;
  }

  function advanceStep(appRef) {
    const { G, P } = appRef;
    const cur = Number(G.tutorialStep) || 0;
    G.tutorialStep = cur + 1;
    G.pearls = (G.pearls || 0) + 2;
    st.stepDelay = 0.45;
    SFX.pearl(Math.min(7, cur + 2));
    burst3D(P.x, P.y + 1.1, P.z, '#ffd166', 12);

    if (G.tutorialStep >= 7) {
      G.tutorialDone = true;
      G.pearls += 15;
      // Free graduation cosmetic gift (Flower Crown if not owned!)
      if (G.owned?.hat && !G.owned.hat.includes('flower')) {
        G.owned.hat.push('flower');
      }
      SFX.fanfare();
      burst3D(P.x, P.y + 1.4, P.z, '#ff8fab', 22);
      appRef.Quests?.pushToast?.(
        'Spa Town Explorer Ready!',
        '+15 Pearls & Free Flower Crown unlocked in Closet!',
        '#ffd166',
        4.6
      );
      appRef.saveGame?.();
    } else {
      appRef.saveGame?.();
    }
  }

  function reset(appRef = app) {
    st.walkDist = 0;
    st.prevX = appRef.P?.x || 0;
    st.prevZ = appRef.P?.z || 0;
    st.jumps = 0;
    st.wasGrounded = true;
    st.visitedCloset = false;
    st.stepDelay = 0.4;
    st.lastStep = -1;
  }

  function start(appRef = app) {
    if (!appRef.G) return;
    appRef.G.tutorialDone = false;
    appRef.G.tutorialStep = 0;
    reset(appRef);
    appRef.saveGame?.();
  }

  function skip(appRef = app) {
    if (!appRef.G) return;
    appRef.G.tutorialDone = true;
    appRef.G.tutorialStep = 7;
    marker.visible = false;
    SFX.ui(true);
    appRef.Quests?.pushToast?.('Tutorial Skipped', 'Replay anytime from Pause -> Settings!', '#9bf6ff', 2.6);
    appRef.saveGame?.();
  }

  function getCard(appRef = app) {
    if (!isActive(appRef)) return null;
    const defs = getStepDefs(appRef);
    const idx = clamp(Number(appRef.G.tutorialStep) || 0, 0, defs.length - 1);
    return {
      idx,
      total: defs.length,
      ...defs[idx]
    };
  }

  function update(dt, t, appRef = app) {
    const { G, P } = appRef;
    if (!isActive(appRef)) {
      marker.visible = false;
      return;
    }

    const step = Number(G.tutorialStep) || 0;
    if (step !== st.lastStep) {
      st.lastStep = step;
      st.walkDist = 0;
      st.jumps = 0;
      st.prevX = P.x;
      st.prevZ = P.z;
    }

    // Track closet visit even while state === 'glam'
    if (appRef.state === 'glam') {
      st.visitedCloset = true;
    }

    // Position 3D guide marker cleanly if current step has a world target
    const defs = getStepDefs(appRef);
    const curDef = defs[step];
    if (curDef?.target && appRef.state === 'play') {
      const tx = curDef.target.x, tz = curDef.target.z;
      const ty = appRef.surfaceY(tx, tz);
      marker.visible = true;
      marker.position.set(tx, ty, tz);
      const pulse = 1.0 + Math.sin(t * 4.5) * 0.08;
      ringMesh.scale.setScalar((curDef.target.r / 1.65) * pulse);
      innerRing.scale.setScalar((curDef.target.r / 1.65) * (1.0 - Math.sin(t * 4.5) * 0.06));
      ringMat.color.set(curDef.target.col || '#ffd166');
      arrowMesh.position.y = 3.2 + Math.sin(t * 5.2) * 0.35;
      arrowMesh.rotation.y = t * 2.4;
    } else {
      marker.visible = false;
    }

    if (appRef.state !== 'play') return;
    if (st.stepDelay > 0) {
      st.stepDelay = Math.max(0, st.stepDelay - dt);
      st.prevX = P.x;
      st.prevZ = P.z;
      return;
    }

    // Detect completion for each step!
    if (step === 0) {
      const moved = Math.hypot(P.x - st.prevX, P.z - st.prevZ);
      if (moved < 8) st.walkDist += moved;
      st.prevX = P.x;
      st.prevZ = P.z;
      if (st.walkDist >= 6.5) advanceStep(appRef);
    } else if (step === 1) {
      if (st.wasGrounded && !P.grounded && P.vy > 3.0) st.jumps++;
      st.wasGrounded = Boolean(P.grounded);
      if (P.gliding || st.jumps >= 2) advanceStep(appRef);
    } else if (step === 2) {
      if ((P.slideT || 0) > 0.05) advanceStep(appRef);
    } else if (step === 3) {
      if (G.talkedLottie || appRef.Dialog?.speaker === 'Lottie') advanceStep(appRef);
    } else if (step === 4) {
      if (st.visitedCloset) advanceStep(appRef);
    } else if (step === 5) {
      const sl = appRef.World?.slimes?.[0];
      const bouncedHigh = !P.grounded && P.vy > 16.5;
      const nearPad = sl && dist2(P.x, P.z, sl.x, sl.z) < 5.5 && !P.grounded && P.vy > 9.0;
      if (bouncedHigh || nearPad || G.squishies?.[0]) advanceStep(appRef);
    } else if (step === 6) {
      if (G.squishies?.[0]) advanceStep(appRef);
    }
  }

  const api = { update, start, skip, reset, isActive, getCard };
  app.Tutorial = api;
  return api;
}
