// ============================================================================
// COZY WORLD INTERACTIONS — PICNIC LOUNGING, SPA HIGH-FIVES & YUZU FLOATIE
//  • Lounge on Picnic Blankets across Hub, Meadow, Lagoon & Windmill Hills
//  • High-Five / Pet rescued Squishy friends at the Central Hot Spring
//  • Inflatable 3D Golden Yuzu Swim Ring ([G] or [F] in water) -> 1.38x cruise
// ============================================================================
import * as THREE from 'three';
import { TAU, clamp, lerp, dist2, rand, WATER_Y, SQUISHIES, WORLD_LAYOUT } from './config.js';
import { App as DefaultApp } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { spawnParticle3D, burst3D } from './world.js';

const KNOWN_PICNIC_SPOTS = [
  // Hub Park (2)
  { x: 10,   z: 35,  yaw: 0.42 },
  { x: -35,  z: 30,  yaw: -0.65 },
  // Bubblegum Meadow Blossom Clearings (3)
  { x: -272, z: 34,  yaw: 0.30 },
  { x: -328, z: -56, yaw: 0.92 },
  { x: -368, z: -22, yaw: -0.48 },
  // Sunset Sparkle Lagoon Sandy Cove (3)
  { x: 238,  z: -22, yaw: -1.10 },
  { x: 276,  z: 62,  yaw: -0.35 },
  { x: 222,  z: 28,  yaw: 0.78 },
  // Cotton-Candy Windmill Hills Overlooks (5)
  { x: -652, z: 514, yaw: 0.40 },
  { x: -724, z: 472, yaw: 1.10 },
  { x: -822, z: 512, yaw: -0.60 },
  { x: -686, z: 616, yaw: 0.80 },
  { x: -780, z: 686, yaw: -0.30 }
];

const SPA_RING_R = WORLD_LAYOUT.SPA_RADIUS + 3.0;
const PICNIC_RANGE = 3.5;
const HIGHFIVE_RANGE = 4.2;
const HIGHFIVE_REWARD_CD = 60.0;
const HIGHFIVE_HOP_DUR = 0.72;

function buildYuzuFloatieMesh() {
  const g = new THREE.Group();
  g.name = 'golden_yuzu_floatie';

  // Sculpted inflatable golden-tangerine yuzu tube
  const tubeMat = new THREE.MeshStandardMaterial({
    color: '#ffae19',
    emissive: '#ff9500',
    emissiveIntensity: 0.14,
    roughness: 0.28,
    metalness: 0.04
  });
  const tube = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.24, 16, 36).rotateX(Math.PI / 2), tubeMat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  g.add(tube);

  // Soft glossy highlight crest stripe around top rim
  const sheenMat = new THREE.MeshStandardMaterial({
    color: '#fff2b2',
    emissive: '#ffe066',
    emissiveIntensity: 0.18,
    roughness: 0.20,
    transparent: true,
    opacity: 0.80
  });
  const sheen = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.048, 8, 36).rotateX(Math.PI / 2), sheenMat);
  sheen.position.y = 0.205;
  g.add(sheen);

  // 4 cute citrus-segment dimple accent ribs
  const ribMat = new THREE.MeshStandardMaterial({ color: '#f48c06', roughness: 0.34 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.018, 6, 16), ribMat);
    rib.position.set(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78);
    rib.rotation.y = -a + Math.PI / 2;
    g.add(rib);
  }

  // Sculpted green citrus leaf & stem perched on front rim
  const leafGroup = new THREE.Group();
  leafGroup.position.set(0.32, 0.23, 0.72);
  leafGroup.rotation.set(-0.22, 0.35, -0.18);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.65 })
  );
  stem.position.y = 0.05;
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#45c458', emissive: '#2d9c40', emissiveIntensity: 0.10, roughness: 0.42 })
  );
  leaf.scale.set(1.45, 0.28, 0.72);
  leaf.position.set(0.18, 0.08, 0.02);
  leaf.rotation.z = 0.22;
  const leaf2 = leaf.clone();
  leaf2.scale.set(1.0, 0.24, 0.56);
  leaf2.position.set(-0.13, 0.06, -0.04);
  leaf2.rotation.set(0.1, 0.4, -0.28);
  leafGroup.add(stem, leaf, leaf2);
  g.add(leafGroup);

  g.visible = false;
  return g;
}

function buildPicnicGlowRing() {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.045, 8, 40).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffafcc', transparent: true, opacity: 0.55, depthWrite: false })
  );
  ring.visible = false;
  ring.renderOrder = 3;
  return ring;
}

function collectPicnicSpots(app) {
  const spots = KNOWN_PICNIC_SPOTS.map(s => ({ ...s }));
  // Also absorb any collider tagged 'picnic_blanket' if world-zones adds more
  const statics = app.Collision?.statics || app.Collision?._statics;
  if (Array.isArray(statics)) {
    for (const c of statics) {
      if (c?.tag !== 'picnic_blanket') continue;
      if (!spots.some(s => dist2(s.x, s.z, c.x, c.z) < 2.5)) {
        spots.push({ x: c.x, z: c.z, yaw: c.yaw || 0 });
      }
    }
  }
  return spots;
}

export function initCozyInteractions(scene, app = DefaultApp) {
  const picnicSpots = collectPicnicSpots(app);
  const floatieGroup = buildYuzuFloatieMesh();
  const picnicGlow = buildPicnicGlowRing();
  scene.add(floatieGroup, picnicGlow);

  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(floatieGroup, picnicGlow);
  }

  const st = {
    lounging: null,      // { x, y, z, yaw }
    loungeT: 0,
    loungeHeartCd: 0,
    loungeLockT: 0,
    wakeCd: 0,
    floatiePopT: 0,
    hopTimers: new Float32Array(12),
    lastHighFiveAt: new Float32Array(12).fill(-999)
  };

  function findNearestPicnic(appRef) {
    const { P } = appRef;
    let best = null, bestD = PICNIC_RANGE;
    for (const b of picnicSpots) {
      const d = dist2(P.x, P.z, b.x, b.z);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best ? { b: best, d: bestD } : null;
  }

  function findNearestRescuedSpaFriend(appRef) {
    const { G, P } = appRef;
    if (!G?.squishies) return null;
    // Quick outer check — rescued friends hang around Central Hot Spring ring
    if (Math.hypot(P.x, P.z) > SPA_RING_R + HIGHFIVE_RANGE + 3) return null;
    let best = null, bestD = HIGHFIVE_RANGE;
    for (let i = 0; i < 12; i++) {
      if (!G.squishies[i] || G.activeChar === `sq_${i}`) continue;
      const a = (i / 12) * TAU;
      const hx = Math.cos(a) * SPA_RING_R;
      const hz = Math.sin(a) * SPA_RING_R;
      const d = dist2(P.x, P.z, hx, hz);
      if (d < bestD) { bestD = d; best = { i, sq: SQUISHIES[i], x: hx, z: hz, d }; }
    }
    return best;
  }

  // Smart priority so BOTH High-Five AND 3-Act Squishy Stories work seamlessly:
  // - If Story turn-in (step === 2 && !storyDone) is ready -> let Quests finish the story first!
  // - If High-Five Pearl bonus is ready (60s cooldown clear) -> High-Five first!
  // - Else if Story hasn't started yet (step === 0 && !storyDone) -> let Quests start the story!
  // - Else (story active elsewhere or already finished) -> High-Five anytime!
  function shouldPrioritizeHighFive(friend, appRef) {
    if (!friend) return false;
    const { G, gTime } = appRef;
    const i = friend.i;
    const done = Boolean(G.storyDone?.[i]);
    const step = G.storyStep?.[i] || 0;
    if (!done && step === 2) return false;
    const rewardReady = (gTime - st.lastHighFiveAt[i]) >= HIGHFIVE_REWARD_CD;
    if (rewardReady) return true;
    if (!done && step === 0) return false;
    return true;
  }

  function standUp(appRef, tinyHop = true) {
    if (!st.lounging) return false;
    const { P } = appRef;
    st.lounging = null;
    st.loungeT = 0;
    P.lounging = false;
    P.zen = false;
    if (tinyHop) {
      P.sx = 0.90;
      P.sy = 1.16;
    }
    picnicGlow.visible = false;
    return true;
  }

  function startLounging(blanket, appRef) {
    const { G, P } = appRef;
    const gy = appRef.surfaceY(blanket.x, blanket.z);
    st.lounging = { x: blanket.x, y: gy, z: blanket.z, yaw: blanket.yaw || 0 };
    st.loungeT = 0;
    st.loungeHeartCd = 0.15;
    st.loungeLockT = 0.25;
    P.x = blanket.x;
    P.z = blanket.z;
    P.y = gy;
    P.vx = 0;
    P.vy = 0;
    P.vz = 0;
    P.spd = 0;
    P.grounded = true;
    P.lounging = true;
    P.zen = true;
    P.sx = 1.16;
    P.sy = 0.84;
    const maxH = Math.max(1, Number(G.maxHearts) || 5);
    G.hearts = maxH;
    G.hunger = 100;
    G.thirst = 100;
    SFX.glam();
    Input.rumble(0.10, 0.16, 70);
    burst3D(blanket.x, gy + 0.9, blanket.z, '#ffafcc', 14);
    appRef.Quests?.pushToast?.('Cozy Picnic Break!', 'Full hearts restored — move anytime to stand right back up!', '#ffafcc', 2.8);
    appRef.saveGame?.();
    return true;
  }

  function triggerHighFive(friend, appRef) {
    const { G, P, gTime } = appRef;
    const i = friend.i;
    st.hopTimers[i] = HIGHFIVE_HOP_DUR;
    // Synchronized joyful player hop facing friend
    P.ang = Math.atan2(friend.z - P.z, friend.x - P.x);
    P.vy = 8.4;
    P.grounded = false;
    P._varJump = false;
    P.coyoteT = 0;
    P.sx = 0.84;
    P.sy = 1.24;
    SFX.glam();
    Input.rumble(0.14, 0.24, 90);

    const mx = (P.x + friend.x) * 0.5;
    const mz = (P.z + friend.z) * 0.5;
    const my = Math.max(P.y, appRef.surfaceY(friend.x, friend.z)) + 1.1;
    burst3D(mx, my, mz, '#ff5c8a', 14);
    for (let k = 0; k < 5; k++) {
      spawnParticle3D(mx + rand(-0.6, 0.6), my + rand(-0.2, 0.4), mz + rand(-0.6, 0.6), rand(-0.8, 0.8), rand(1.6, 3.0), rand(-0.8, 0.8), k % 2 ? '#ffafcc' : '#ffd166', 0.85);
    }

    const canReward = (gTime - st.lastHighFiveAt[i]) >= HIGHFIVE_REWARD_CD;
    if (canReward) {
      st.lastHighFiveAt[i] = gTime;
      G.pearls = (G.pearls || 0) + 2;
      appRef.Quests?.pushToast?.(`High-Five ${friend.sq.name}!`, '+2 Sparkle Pearls · Cozy Spa Besties!', '#ff9ebb', 2.6);
      appRef.saveGame?.();
    } else {
      appRef.Quests?.pushToast?.(`High-Five ${friend.sq.name}!`, 'Joyful double-hop! So glad to hang out at the springs!', '#ffafcc', 2.0);
    }
    return true;
  }

  function toggleFloatie(appRef = app) {
    const { P } = appRef;
    if (!P) return false;
    if (!P.inWater && !P.inSpa) {
      if (P.floatieOn) {
        P.floatieOn = false;
        return true;
      }
      appRef.Quests?.pushToast?.('Golden Yuzu Floatie', 'Hop into water or the Hot Spring and press [G] to float!', '#ffd166', 2.2);
      return false;
    }
    P.floatieOn = !P.floatieOn;
    st.floatiePopT = 0.26;
    if (P.floatieOn) {
      SFX.boing(1.25);
      Input.rumble(0.14, 0.22, 85);
      burst3D(P.x, (P.inSpa ? WORLD_LAYOUT.SPA_WATER_Y : WATER_Y) + 0.35, P.z, '#ffd166', 14);
      appRef.Quests?.pushToast?.('Golden Yuzu Floatie!', '1.38x breezy swim cruise · Press [G] to stow', '#ffd166', 2.4);
    } else {
      SFX.splash();
      burst3D(P.x, (P.inSpa ? WORLD_LAYOUT.SPA_WATER_Y : WATER_Y) + 0.25, P.z, '#caf0f8', 10);
    }
    return true;
  }

  const api = {
    picnicSpots,

    isLounging() {
      return Boolean(st.lounging);
    },

    standUp(appRef = app) {
      return standUp(appRef, true);
    },

    toggleFloatie(appRef = app) {
      return toggleFloatie(appRef);
    },

    reset() {
      st.lounging = null;
      st.loungeT = 0;
      st.hopTimers.fill(0);
      st.lastHighFiveAt.fill(-999);
      floatieGroup.visible = false;
      picnicGlow.visible = false;
      if (app.P) {
        app.P.lounging = false;
        app.P.floatieOn = false;
      }
    },

    getNearbyPrompt(appRef = app) {
      const { P } = appRef;
      if (appRef.state !== 'play' || appRef.Dialog || appRef.Capture?.isActive?.()) return null;
      const gp = Input.usingGP;

      if (st.lounging) {
        return {
          text: 'Stand Up from Picnic',
          key: gp ? 'A' : 'F',
          x: P.x, y: P.y + 1.8, z: P.z, dist: 0.4, _owner: 'cozy'
        };
      }

      const friend = findNearestRescuedSpaFriend(appRef);
      if (friend && shouldPrioritizeHighFive(friend, appRef)) {
        return {
          text: `High-Five ${friend.sq.name}!`,
          key: gp ? 'A' : 'F',
          x: friend.x, y: appRef.surfaceY(friend.x, friend.z) + 1.9, z: friend.z,
          dist: friend.d, _owner: 'cozy'
        };
      }

      if (!P.inWater && !P.inSpa) {
        const pic = findNearestPicnic(appRef);
        if (pic) {
          return {
            text: 'Relax on Picnic Blanket',
            key: gp ? 'A' : 'F',
            x: pic.b.x, y: appRef.surfaceY(pic.b.x, pic.b.z) + 1.2, z: pic.b.z,
            dist: pic.d, _owner: 'cozy'
          };
        }
      }

      if (P.inWater && !P.inSpa && !P.floatieOn) {
        return {
          text: 'Inflate Golden Yuzu Floatie',
          key: 'G',
          x: P.x, y: WATER_Y + 1.35, z: P.z,
          dist: 3.8, _owner: 'cozy'
        };
      }
      return null;
    },

    handlePriorityInteract(appRef = app) {
      if (appRef.state !== 'play' || appRef.Dialog || appRef.Capture?.isActive?.()) return false;
      if (st.lounging) {
        if (st.loungeLockT > 0) return true;
        return standUp(appRef, true);
      }
      const friend = findNearestRescuedSpaFriend(appRef);
      if (friend && shouldPrioritizeHighFive(friend, appRef)) {
        return triggerHighFive(friend, appRef);
      }
      if (!appRef.P.inWater && !appRef.P.inSpa) {
        const pic = findNearestPicnic(appRef);
        if (pic) return startLounging(pic.b, appRef);
      }
      return false;
    },

    handleFallbackInteract(appRef = app) {
      const { P } = appRef;
      if (appRef.state !== 'play' || appRef.Dialog || appRef.Capture?.isActive?.()) return false;
      if (P.inWater && !P.inSpa) return toggleFloatie(appRef);
      return false;
    },

    update(dt, t, appRef = app) {
      const { P } = appRef;
      const safeDt = clamp(dt || 0.016, 0.001, 0.05);

      // 1. Lounging on Picnic Blanket
      if (st.lounging) {
        if (appRef.state !== 'play' || appRef.Capture?.isActive?.() || dist2(P.x, P.z, st.lounging.x, st.lounging.z) > 4.5) {
          standUp(appRef, false);
        } else {
          st.loungeT += safeDt;
          if (st.loungeLockT > 0) st.loungeLockT = Math.max(0, st.loungeLockT - safeDt);
          P.x = lerp(P.x, st.lounging.x, clamp(safeDt * 12, 0, 1));
          P.z = lerp(P.z, st.lounging.z, clamp(safeDt * 12, 0, 1));
          P.y = appRef.surfaceY(P.x, P.z);
          P.vx = 0; P.vz = 0; P.spd = 0;
          P.zen = true;
          P.lounging = true;

          // Cozy nestled squash pose on active player rig (uses squashGroup/squashPivot so giant/chonky buffs never conflict)
          const breathe = Math.sin(t * 2.4) * 0.03;
          const isCapy = !appRef.G?.activeChar || appRef.G.activeChar === 'capy';
          if (isCapy && appRef.Player3D?.group) {
            appRef.Player3D.group.position.y -= 0.14;
            if (appRef.Player3D.squashGroup) {
              appRef.Player3D.squashGroup.scale.set(1.08 + breathe, 0.86 - breathe * 0.6, 1.08 + breathe);
            }
          } else if (!isCapy && appRef.PlayableSquishy3D?.squashPivot) {
            appRef.PlayableSquishy3D.squashPivot.scale.set(1.10 + breathe, 0.84 - breathe * 0.6, 1.10 + breathe);
          }

          picnicGlow.visible = true;
          picnicGlow.position.set(st.lounging.x, st.lounging.y + 0.08, st.lounging.z);
          picnicGlow.scale.setScalar(1 + Math.sin(t * 2.6) * 0.05);
          picnicGlow.material.opacity = 0.42 + Math.sin(t * 2.6) * 0.14;

          st.loungeHeartCd -= safeDt;
          if (st.loungeHeartCd <= 0) {
            st.loungeHeartCd = 0.48;
            const col = Math.random() < 0.65 ? '#ff70a6' : '#ffd166';
            spawnParticle3D(
              P.x + rand(-0.9, 0.9), P.y + 0.9, P.z + rand(-0.9, 0.9),
              rand(-0.35, 0.35), rand(1.1, 2.0), rand(-0.35, 0.35),
              col, 1.15
            );
          }
        }
      } else {
        picnicGlow.visible = false;
        if (P.lounging) P.lounging = false;
      }

      // 2. Rescued Squishies High-Five Double-Hop animations (post-updateSquishies3D!)
      const sqList = appRef.World?.squishes3D;
      if (sqList?.length) {
        for (let i = 0; i < 12; i++) {
          if (st.hopTimers[i] <= 0) continue;
          st.hopTimers[i] = Math.max(0, st.hopTimers[i] - safeDt);
          const sqObj = sqList[i];
          if (!sqObj || !sqObj.group?.visible) continue;
          const u = 1 - st.hopTimers[i] / HIGHFIVE_HOP_DUR;
          const dblHop = Math.abs(Math.sin(u * Math.PI * 2)) * 0.88;
          sqObj.group.position.y += dblHop;
          sqObj.group.rotation.y = Math.atan2(P.x - sqObj.group.position.x, P.z - sqObj.group.position.z);
          const stretch = Math.sin(u * Math.PI * 4) * 0.14;
          sqObj.squashPivot.scale.set(1 - stretch * 0.6, 1 + stretch, 1 - stretch * 0.6);
          sqObj._glb?.play?.('happy');
        }
      }

      // 3. Inflatable 3D Golden Yuzu Floatie
      const inFluid = Boolean(P.inWater || P.inSpa);
      if (P.floatieOn && !inFluid && P.grounded) {
        // Auto-stow cleanly when stepping onto dry land
        P.floatieOn = false;
      }
      const showFloatie = Boolean(appRef.state === 'play' && P.floatieOn && inFluid);
      floatieGroup.visible = showFloatie;
      if (showFloatie) {
        const surfY = P.inSpa ? WORLD_LAYOUT.SPA_WATER_Y : WATER_Y;
        const bob = Math.sin(t * 3.2) * 0.045;
        floatieGroup.position.set(P.x, surfY + 0.04 + bob, P.z);
        const yaw = Math.PI / 2 - (P.ang || 0);
        floatieGroup.rotation.set(
          Math.sin(t * 2.5) * 0.05 - clamp(P.spd * 0.004, 0, 0.10),
          yaw,
          Math.cos(t * 2.2) * 0.05
        );
        if (st.floatiePopT > 0) st.floatiePopT = Math.max(0, st.floatiePopT - safeDt);
        const pop = st.floatiePopT > 0 ? Math.sin((st.floatiePopT / 0.26) * Math.PI) * 0.28 : 0;
        const chonkyOn = P.chonkyT > 0 || appRef.G?.chonkyT > 0 || appRef.Arcade?.buffs?.chonkyT > 0;
        floatieGroup.scale.setScalar((chonkyOn ? 1.48 : 1.05) + pop);

        st.wakeCd = Math.max(0, st.wakeCd - safeDt);
        if (P.spd > 2.2 && st.wakeCd <= 0) {
          st.wakeCd = 0.09;
          const bx = P.x - Math.cos(P.ang || 0) * 0.85;
          const bz = P.z - Math.sin(P.ang || 0) * 0.85;
          spawnParticle3D(bx + rand(-0.35, 0.35), surfY + 0.18, bz + rand(-0.35, 0.35), rand(-0.8, 0.8), rand(0.9, 1.9), rand(-0.8, 0.8), Math.random() < 0.55 ? '#caf0f8' : '#ffd166', 0.48);
        }
      }

      // 4. Sync Cozy InteractPrompt cleanly without stomping Capture or closer prompts
      if (appRef.state === 'play' && !appRef.Capture?.isActive?.()) {
        const pr = api.getNearbyPrompt(appRef);
        const cur = appRef.InteractPrompt;
        if (pr) {
          const forceCozy = Boolean(st.lounging || (pr.text.startsWith('High-Five') && cur?._owner === 'quests'));
          if (!cur || cur._owner === 'cozy' || forceCozy || (pr.dist ?? 999) < (cur.dist ?? 999)) {
            appRef.InteractPrompt = pr;
          }
        } else if (cur?._owner === 'cozy') {
          appRef.InteractPrompt = null;
        }
      }
    }
  };

  app.Cozy = api;
  app.toggleFloatie = () => toggleFloatie(app);
  return api;
}
