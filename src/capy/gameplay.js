import * as THREE from 'three';
import {
  TAU, clamp, lerp, dist2, rand, WATER_Y, PLAY_LIMIT_X, PLAY_LIMIT_Z,
  SQUISHIES, CHAR_SPECS, GOLDEN_CHEST_SPOTS, WORLD_LAYOUT
} from './config.js';
import { App } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { spawnParticle3D, burst3D } from './world.js';
import { getNpcDialogue } from './npcs3d.js';
import { triggerCameraBeat, toggleCameraLock, updateCamera } from './camera.js';
import { samplePathMask } from './continent.js';

export { updateCamera, toggleCameraLock };

const TRAIL_COLS = {
  bubbles: '#caf0f8', petals: '#ffb3c6', hearts: '#ff4d88', donuts: '#ff70a6',
  stars: '#ffd166', boba: '#ddb892', butterflies: '#bdb2ff', notes: '#00bbf9',
  slime: '#80ffdb', duckies: '#ffd60a', snowflakes: '#caf0f8', coins: '#ffd700',
  confetti: '#ff4d88', rainbows: '#00f5d4', galaxy: '#c77dff', crowns: '#ffd166'
};
let wakeCd = 0;
let slideCd = 0;
let sprintVfxCd = 0;
let stepSoundCd = 0;
let lastStepTick = 0;
let harmonyCd = 0;
let waterRescueCd = 0;
let needHealTimer = 0;

const _EB = WORLD_LAYOUT.EAST_BRIDGE;
const _RS = WORLD_LAYOUT.RYOKAN_STAIRS;
const _MS = WORLD_LAYOUT.MIMI_STAIRS;
const _FLB = WORLD_LAYOUT.FOREST_LOG_BRIDGE;
const _ASB = WORLD_LAYOUT.ALPINE_SKY_BRIDGE;
const _CP = WORLD_LAYOUT.CARNIVAL_PLAZA;
const _PIERS = WORLD_LAYOUT.PIER_SEGMENTS || [];

function inOBB2D(x, z, box) {
  if (!box) return false;
  const dx = x - box.x, dz = z - box.z;
  const c = Math.cos(box.yaw || 0), s = Math.sin(box.yaw || 0);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) <= box.hx && Math.abs(lz) <= box.hz;
}

function onWoodSurface(x, z) {
  if (_EB && Math.abs(x - _EB.x) <= _EB.halfLen && Math.abs(z - _EB.z) <= _EB.halfW) return true;
  if (_CP && x >= _CP.minX && x <= _CP.maxX && z >= _CP.minZ && z <= _CP.maxZ) return true;
  if (inOBB2D(x, z, _FLB) || inOBB2D(x, z, _ASB)) return true;
  for (let i = 0; i < _PIERS.length; i++) {
    const seg = _PIERS[i];
    const vx = seg.x2 - seg.x1, vz = seg.z2 - seg.z1;
    const len2 = vx * vx + vz * vz;
    if (len2 < 1e-4) continue;
    const len = Math.sqrt(len2);
    const ux = vx / len, uz = vz / len;
    const dx = x - seg.x1, dz = z - seg.z1;
    const along = dx * ux + dz * uz;
    if (along >= 0 && along <= len && Math.abs(-dx * uz + dz * ux) <= seg.halfW) return true;
  }
  return false;
}

function detectFootstepSurface(P) {
  if (P.inWater || P.inSpa) return 'water';
  if (onWoodSurface(P.x, P.z)) return 'wood';
  if (_RS && Math.abs(P.x - _RS.x) <= 4.5 && Math.abs(P.z - _RS.z) <= 8.5) return 'stone';
  if (_MS && dist2(P.x, P.z, _MS.x, _MS.z) <= 5.2) return 'stone';
  if (Math.hypot(P.x, P.z) < WORLD_LAYOUT.SPA_RADIUS + 6.5) return 'stone';
  if (samplePathMask(P.x, P.z) > 0.35) return 'stone';
  return 'grass';
}

export function eatSnack(appRef) {
  const { G, P } = appRef;
  if (!G) return;
  let msg = 'Yummy Yuzu Snack!';
  if ((G.snacks || 0) > 0) {
    G.snacks--;
  } else if ((G.pearls || 0) >= 2) {
    G.pearls -= 2;
    msg = 'Bought a Yuzu Snack (-2 Pearls)!';
  } else {
    msg = 'Found a Cozy Spa Berry!';
  }
  G.hunger = clamp((Number(G.hunger) || 0) + 40, 0, 100);
  const maxH = Math.max(1, Number(G.maxHearts) || 5);
  G.hearts = Math.min(maxH, (Number(G.hearts) || 0) + 1);
  P.sy = 1.20; P.sx = 0.88;
  SFX.pearl(4);
  burst3D(P.x, P.y + 1.0, P.z, '#ffb3c6', 10);
  appRef.Quests?.pushToast?.(msg, `Tummy ${Math.round(G.hunger)}% - Feeling cozy & healthy!`, '#ff9ebb', 2.2);
  appRef.saveGame?.();
}

export function drinkBeverage(appRef) {
  const { G, P } = appRef;
  if (!G) return;
  let msg = 'Refreshing Yuzu Fizz!';
  if (P.inWater || P.inSpa) {
    msg = 'Sipped Sparkle Spring Water!';
  } else if ((G.drinks || 0) > 0) {
    G.drinks--;
  } else if ((G.pearls || 0) >= 2) {
    G.pearls -= 2;
    msg = 'Bought a Yuzu Fizz (-2 Pearls)!';
  } else {
    msg = 'Sipped a Morning Dewdrop!';
  }
  G.thirst = clamp((Number(G.thirst) || 0) + 42, 0, 100);
  const maxH = Math.max(1, Number(G.maxHearts) || 5);
  G.hearts = Math.min(maxH, (Number(G.hearts) || 0) + 1);
  P.sy = 1.18; P.sx = 0.90;
  SFX.splash();
  burst3D(P.x, P.y + 1.0, P.z, '#9bf6ff', 10);
  appRef.Quests?.pushToast?.(msg, `Hydration ${Math.round(G.thirst)}% - Feeling refreshed!`, '#72efdd', 2.2);
  appRef.saveGame?.();
}

function updateNeeds(dt, appRef) {
  const { G } = appRef;
  if (!G || appRef.Dialog || appRef.Arcade?.isModalOpen?.()) return;
  if (Input.kj('Digit1') || Input.LT()) eatSnack(appRef);
  if (Input.kj('Digit2') || Input.gj(7) || Input.vj('RT')) drinkBeverage(appRef);

  // Keep hunger & thirst gently topped up for cozy exploration — never drain hearts or spam warning toasts
  G.hunger = clamp(Math.max(85, Number(G.hunger ?? 100)) + 2.5 * dt, 85, 100);
  G.thirst = clamp(Math.max(85, Number(G.thirst ?? 100)) + 2.5 * dt, 85, 100);

  const maxH = Math.max(1, Number(G.maxHearts) || 5);
  if ((G.hearts ?? maxH) < maxH) {
    needHealTimer += dt;
    if (needHealTimer >= 12.0) {
      needHealTimer = 0;
      G.hearts = Math.min(maxH, (G.hearts ?? maxH) + 1);
    }
  } else needHealTimer = 0;
}

function activeSpec(appRef) {
  return CHAR_SPECS[appRef.G.activeChar] || CHAR_SPECS.capy;
}

function levelBoost(G) {
  return 1 + Math.max(0, (Number(G.level) || 1) - 1) * 0.03;
}

export function completeRescue(id, appRef = App) {
  const { G, P, Boss, World } = appRef;
  if (!G || G.squishies[id]) return;
  G.squishies[id] = true;
  G.pearls += 12;
  appRef.Quests?.awardXp?.(40, 'rescue');
  SFX.fanfare();
  Input.rumble(0.4, 0.75, 320);
  if (appRef.Juice?.celebrationShower) appRef.Juice.celebrationShower(P.x, P.y + 1, P.z, SQUISHIES[id].col);
  else burst3D(P.x, P.y + 1, P.z, SQUISHIES[id].col, 22);
  appRef.engine?.pulseBloom?.(0.20, 0.50);
  triggerCameraBeat(appRef);
  appRef.RescueSq = SQUISHIES[id];
  if (id === 11) { G.party = true; Boss.cured = true; }
  const sqObj = World.squishes3D[id];
  if (sqObj) {
    const spaRingR = WORLD_LAYOUT.SPA_RADIUS + 3.0;
    const a = (id / 12) * TAU, hx = Math.cos(a) * spaRingR, hz = Math.sin(a) * spaRingR;
    sqObj.sp.visible = G.activeChar !== `sq_${id}`;
    sqObj.sp.position.set(hx, appRef.surfaceY(hx, hz), hz);
  }
  appRef.saveGame();
  appRef.state = 'rescue';
}

export function rescueSquishy(id, appRef = App) {
  const { G } = appRef;
  if (!G || G.squishies[id]) return;
  if (appRef._forceInstantRescue || !appRef.Capture) {
    completeRescue(id, appRef);
    return;
  }
  if (appRef.Capture.isActive?.()) return;
  appRef.Capture.startCatch(id, appRef);
}

export function checkPostRescueMilestones(appRef = App) {
  const { G } = appRef;
  const n = appRef.sqCount();
  if (n === 3) {
    appRef.say('Lottie', 'Magical Pearl Call', '#ffafcc', '#ff5d8f', `Amazing job, ${G.name}! Rescuing 3 Squishies unlocked GLITTER SLIDE & AQUA-SWIM (B / Shift) plus your POCKET GLAM MIRROR & FRIENDS CLOSET (Y / Q)!`, 550);
  } else if (n === 6) {
    appRef.say('Lottie', 'Magical Pearl Call', '#ffafcc', '#ff5d8f', `Woohoo, ${G.name}! 6 Squishies rescued! You learned SPARKLE SING (X / E)! Sing to melt Jelly Walls, cure Fizzy Critters, and open the North Crystal Gate!`, 550);
  } else if (appRef.RescueSq?.id === 11 || n === 12) {
    appRef.say('Lottie', 'Grand Spa Celebration!', '#ffafcc', '#ff5d8f', n === 12 ? `YOU DID IT, ${G.name.toUpperCase()}!! All 12 Squishy Sprites are home!` : `Hooray, ${G.name}! Princess Lumi is safe!`, 550);
  }
}

function singOnBarriersAndClams(appRef, singR) {
  const { G, P, World } = appRef;
  World.barriers.forEach(b => {
    if (b.open || dist2(P.x, P.z, b.x, b.z) >= singR) return;
    b.open = true; b.mesh.visible = false; G.barriers[b.id] = true;
    burst3D(b.x, P.y + 1, b.z, b.col, 20);
    appRef.engine?.pulseBloom?.(0.14, 0.28);
    Input.rumble(0.15, 0.28, 100); SFX.glam(); appRef.saveGame();
  });
  if (!G.squishies[6] && G.barriers.marsh && (!appRef.Challenges || appRef.Challenges.isFizzReady?.()) && dist2(P.x, P.z, SQUISHIES[6].x, SQUISHIES[6].z) < singR) {
    rescueSquishy(6, appRef);
  }
  World.clams.forEach(c => {
    if (c.open || dist2(P.x, P.z, c.x, c.z) >= singR) return;
    if (appRef.Challenges && !appRef.Challenges.onClamSing(c, appRef)) return;
    c.open = true; c.mesh.material.emissive.set('#fff3b0'); G.pearls += 5;
    burst3D(c.x, P.y + 1, c.z, '#fff3b0', 16);
    appRef.engine?.pulseBloom?.(0.14, 0.28); Input.rumble(0.15, 0.28, 100); SFX.glam();
    if (World.clams.every(cl => cl.open) && !G.squishies[7]) rescueSquishy(7, appRef);
  });
}

function singOnChimesAndBuds(appRef, singR) {
  const { G, P, World } = appRef;
  let sangChime = false;
  World.chimes.forEach((ch, idx) => {
    if (sangChime || ch.lit || dist2(P.x, P.z, ch.x, ch.z) >= singR) return;
    sangChime = true;
    if (appRef.Challenges && !appRef.Challenges.onChimeSing(idx, appRef)) return;
    ch.lit = true; ch.mesh.material.color.set(ch.col); ch.mesh.material.emissive.set(ch.col);
    burst3D(ch.x, P.y + 2, ch.z, ch.col, 16);
    appRef.engine?.pulseBloom?.(0.14, 0.28); Input.rumble(0.15, 0.28, 100); SFX.pearl(idx * 2);
    if (World.chimes.every(c => c.lit) && !G.squishies[10]) rescueSquishy(10, appRef);
  });
  let spawnedYuzu = false;
  World.buds.forEach(b => {
    if (G.squishies[11] || spawnedYuzu || (b.readyAt || 0) > appRef.gTime || dist2(P.x, P.z, b.x, b.z) >= singR || World.yuzus.length >= 3) return;
    spawnedYuzu = true;
    b.readyAt = appRef.gTime + 7.5;
    b.mesh?.scale.setScalar(0.68);
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#ff9f1c', emissive: '#ffd166', emissiveIntensity: 0.24, roughness: 0.40 })
    );
    const by = appRef.terrainY(b.x, b.z);
    m.position.set(b.x, by + 1.2, b.z);
    World.dynamicGroup.add(m);
    World.yuzus.push({ x: b.x, z: b.z, homing: false, mesh: m });
    burst3D(b.x, by + 1, b.z, '#ffd166', 12);
  });
}

function pingNearestGoldenChest(appRef) {
  const { G, P } = appRef;
  let best = null, bestD = 9999;
  for (let i = 0; i < GOLDEN_CHEST_SPOTS.length; i++) {
    if (G.goldenChests[i]) continue;
    const ch = GOLDEN_CHEST_SPOTS[i], d = dist2(P.x, P.z, ch.x, ch.z);
    if (d < bestD) { bestD = d; best = ch; }
  }
  if (!best) return;
  const a = Math.atan2(best.z - P.z, best.x - P.x);
  for (let k = 1; k <= 4; k++) {
    spawnParticle3D(P.x + Math.cos(a) * k * 1.4, P.y + 1.2, P.z + Math.sin(a) * k * 1.4, Math.cos(a) * 4, 2, Math.sin(a) * 4, '#ffd166', 0.85);
  }
  appRef.Quests?.pushToast?.('Glimmer Chest Ping!', `${Math.round(bestD)}m to ${best.label}`, '#ff99c8', 2.8);
}

export function triggerSing(appRef = App) {
  const { G, P, World } = appRef;
  if (!appRef.hasSing() || P.singT > 0) return;
  const singR = (activeSpec(appRef).singR || 16) * levelBoost(G);
  P.singT = 0.6; P.sx = 1.25; P.sy = 0.8;
  SFX.sing();
  Input.rumble(0.25, 0.35, 200);
  if (World.singRingMesh) {
    World.singRingMesh.position.set(P.x, P.y + 0.45, P.z);
    World.singRingMesh.scale.setScalar(1.6);
    World.singRingMesh.material.opacity = 0.92;
  }
  if (World.singEchoMesh) {
    World.singEchoMesh.position.set(P.x, P.y + 0.55, P.z);
    World.singEchoMesh.scale.setScalar(0.95);
    World.singEchoMesh.material.opacity = 0.88;
  }
  if (appRef.Juice?.emitTrail) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      appRef.Juice.emitTrail('notes', P.x + Math.cos(a) * 0.9, P.y + 0.4, P.z + Math.sin(a) * 0.9, Math.cos(a) * -6, Math.sin(a) * -6, 0.16, false);
    }
  }
  appRef.engine?.pulseBloom?.(0.14, 0.28);
  singOnBarriersAndClams(appRef, singR);
  singOnChimesAndBuds(appRef, singR);
  appRef.Quests?.onPlayerSing?.(P.x, P.y, P.z, singR, appRef);
  if (G.activeChar === 'sq_10' || G.activeChar === 'sq_11') pingNearestGoldenChest(appRef);
}

function findNearestNpc(appRef) {
  const { P, World } = appRef;
  let best = null, bestD = 6.5;
  for (const n of World.npcs) {
    const d = dist2(P.x, P.z, n.x, n.z);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best ? { n: best, d: bestD } : null;
}

function syncNpcInteractPrompt(appRef) {
  if (appRef.Capture?.isActive?.()) return;
  const { P, World } = appRef;
  const hit = findNearestNpc(appRef);
  const spaProxy = World.spaCapyProxy;
  const spaVis = Boolean(spaProxy?.group?.visible ?? spaProxy?.visible);
  const spPos = spaProxy?.group?.position || spaProxy?.position;
  const dSpa = spaVis && spPos ? dist2(P.x, P.z, spPos.x, spPos.z) : 999;
  const elliePrompt = appRef.WorldLife?.getElliePrompt?.(appRef) || null;
  const cur = appRef.InteractPrompt;
  if (elliePrompt && (!hit || elliePrompt.dist <= hit.d)) {
    appRef.InteractPrompt = { ...elliePrompt, key: Input.usingGP ? 'A' : 'F' };
  } else if (hit && hit.d <= dSpa) {
    const { n, d } = hit;
    if (!cur || cur._owner === 'npc' || cur._owner === 'ellie' || d < (cur.dist ?? 999)) {
      const label = n.id === 'mimi' ? 'Open Glam & Friends Closet' : `Talk to ${n.name}`;
      appRef.InteractPrompt = { text: label, key: Input.usingGP ? 'A' : 'F', x: n.x, y: appRef.surfaceY(n.x, n.z) + 2.2, z: n.z, dist: d, _owner: 'npc' };
    }
  } else if (dSpa < 5.5 && spPos) {
    if (!cur || cur._owner === 'npc' || cur._owner === 'ellie' || dSpa < (cur.dist ?? 999)) {
      appRef.InteractPrompt = { text: 'Chat with Relaxing Mochi', key: Input.usingGP ? 'A' : 'F', x: spPos.x, y: 2.0, z: spPos.z, dist: dSpa, _owner: 'npc' };
    }
  } else if (cur?._owner === 'npc' || cur?._owner === 'totem' || cur?._owner === 'ellie') {
    appRef.InteractPrompt = appRef.Challenges?.getNearbyPrompt?.(appRef) || null;
  } else if (!cur) {
    appRef.InteractPrompt = appRef.Challenges?.getNearbyPrompt?.(appRef) || null;
  }
}

function performCometDash(appRef) {
  const { P } = appRef;
  P._airDashUsed = true;
  P.slideT = 0.28;
  P.iFrames = Math.max(P.iFrames || 0, 0.38);
  P.vy = Math.max(P.vy, 5.5);
  const spd = 30 * levelBoost(appRef.G);
  const hasDir = Math.hypot(Input.mx, Input.my) > 0.2;
  if (!hasDir) { P.vx = Math.cos(P.ang) * spd; P.vz = Math.sin(P.ang) * spd; }
  else {
    const yaw = appRef.cam.yaw;
    const dx = Input.mx * Math.cos(yaw) + Input.my * Math.sin(yaw);
    const dz = -Input.mx * Math.sin(yaw) + Input.my * Math.cos(yaw);
    const len = Math.hypot(dx, dz) || 1;
    P.vx = (dx / len) * spd; P.vz = (dz / len) * spd;
  }
  SFX.slide();
  burst3D(P.x, P.y + 0.6, P.z, '#ff9ebb', 16);
}

function performJump(appRef) {
  const { P } = appRef;
  P.vy = activeSpec(appRef).jumpVel || 14.5;
  P.grounded = false; P.coyoteT = 0; P.jumpBufT = 0; P._varJump = true;
  P.stepSmoothY = 0; P.sx = 0.82; P.sy = 1.24;
  SFX.jump(); appRef.Juice?.hopPuff?.(P.x, P.y, P.z); Input.rumble(0.1, 0.15, 60);
}

function performJumpOrBuffer(appRef) {
  const { G, P } = appRef;
  if (!P.grounded && (P.coyoteT || 0) <= 0) {
    if (G.activeChar === 'sq_9' && !P._airDashUsed) performCometDash(appRef);
    else P.jumpBufT = 0.16;
    return;
  }
  performJump(appRef);
}

export function tryInteract(appRef = App) {
  const { G, P, World } = appRef;
  if (!appRef || appRef.state !== 'play' || appRef.Dialog || appRef.Quests?.boardModal || appRef.Arcade?.overlay) return false;
  if (appRef.Capture?.isActive?.()) return Boolean(appRef.Capture.handleInteract(appRef));
  if (appRef.WorldLife?.interactEllieQuest?.(appRef)) return true;
  if (appRef.Cozy?.handlePriorityInteract?.(appRef)) return true;
  if (appRef.Challenges?.interactNearby?.(appRef)) return true;
  if (appRef.Quests?.interactNearby?.(appRef)) {
    if (appRef.Quests?.boardModal || appRef.state !== 'play') Input.end();
    return true;
  }
  if (appRef.Arcade?.interactNearby?.(appRef)) {
    if (appRef.Arcade?.overlay || appRef.state !== 'play') Input.end();
    return true;
  }
  const hit = findNearestNpc(appRef);
  if (hit) {
    SFX.ui(true);
    if (hit.n.id === 'mimi') { Input.end(); appRef.state = 'glam'; return true; }
    appRef.say(hit.n.name, hit.n.role, hit.n.col, hit.n.gill, getNpcDialogue(hit.n, appRef), hit.n.pitch);
    return true;
  }
  const spa = World.spaCapyProxy;
  const spaVis = Boolean(spa?.group?.visible ?? spa?.visible);
  const spPos = spa?.group?.position || spa?.position;
  if (spaVis && spPos && dist2(P.x, P.z, spPos.x, spPos.z) < 5.5) {
    SFX.ui(true);
    appRef.say(G.name, 'Hot Spring Lounger', '#ffd166', '#ff9ebb', `These warm yuzu bubbles are pure bliss! Enjoy exploring Sparkle Springs, ${activeSpec(appRef).name}!`, 520);
    return true;
  }
  if (appRef.Cozy?.handleFallbackInteract?.(appRef)) return true;
  return false;
}
App.tryInteract = (appRef = App) => tryInteract(appRef);
App.rescueSquishy = (id, appRef = App) => rescueSquishy(id, appRef);
App.toggleFloatie = () => App.Cozy?.toggleFloatie?.(App);

export function interactOrJump(appRef = App) {
  if (tryInteract(appRef)) return;
  performJumpOrBuffer(appRef);
}

function advanceDialog(dt, appRef) {
  const dlg = appRef.Dialog;
  dlg.t += dt;
  const prev = Math.floor(dlg.shown);
  dlg.shown = Math.min(dlg.text.length, dlg.shown + dt * 42);
  if (Math.floor(dlg.shown) > prev && Math.floor(dlg.shown) % 3 === 0) SFX.blip(dlg.pitch);
  if (!Input.A() && !Input.B() && !Input.Interact() && !Input.pointer.clicked) return;
  if (dlg.shown < dlg.text.length) { dlg.shown = dlg.text.length; return; }
  const cb = dlg.onDone;
  appRef.Dialog = null; SFX.ui(true);
  if (cb) cb();
}

function emitSpeciesAndTrailVfx(dt, appRef) {
  const { G, P } = appRef;
  const moving = P.spd > 1.2 || P.slideT > 0;
  if (moving) {
    if (appRef.Juice?.emitTrail) appRef.Juice.emitTrail(P.eq.trail, P.x, P.y, P.z, P.vx, P.vz, dt, false);
    else if (Math.random() < dt * (P.slideT > 0 ? 20 : 8)) {
      spawnParticle3D(P.x + rand(-0.5, 0.5), P.y + 0.3, P.z + rand(-0.5, 0.5), rand(-1, 1), rand(1, 3), rand(-1, 1), TRAIL_COLS[P.eq.trail] || '#fff', 0.55);
    }
    if (G.activeChar === 'sq_11' && Math.random() < dt * 16) {
      const cols = ['#ffd166', '#ff9ebb', '#9bf6ff', '#c77dff'];
      spawnParticle3D(P.x + rand(-0.6, 0.6), P.y + 0.35, P.z + rand(-0.6, 0.6), rand(-0.8, 0.8), rand(0.8, 2.2), rand(-0.8, 0.8), cols[Math.floor(Math.random() * 4)], 0.65);
    }
  }
  if (G.activeChar === 'capy' && (P.inWater || P.inSpa)) {
    harmonyCd += dt;
    if (harmonyCd >= 15.0) {
      harmonyCd = 0; G.pearls++;
      spawnParticle3D(P.x, P.y + 1.0, P.z, 0, 2.5, 0, '#9bf6ff', 0.7);
    }
  } else harmonyCd = 0;
}

function updatePlayerVelocity(dt, appRef) {
  const { G, P, cam } = appRef;
  const spec = activeSpec(appRef), boost = levelBoost(G);
  const fwdLock = Boolean(cam.forwardLock);
  if (fwdLock && Math.abs(Input.mx) > 0.04) {
    cam.yaw -= Input.mx * 2.15 * dt;
  }
  const fwdX = -Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
  const rgtX = Math.cos(cam.yaw), rgtZ = -Math.sin(cam.yaw);
  const strafeMul = fwdLock ? 0.42 : 1.0;
  const backMul = (fwdLock && Input.my > 0.1) ? 0.76 : 1.0;
  const moveX = Input.mx * strafeMul * rgtX - Input.my * backMul * fwdX;
  const moveZ = Input.mx * strafeMul * rgtZ - Input.my * backMul * fwdZ;
  const spaMul = (P.spaBuffT || 0) > 0 ? 1.14 : 1.0;
  const moveInputMag = Math.hypot(Input.mx, Input.my);
  const touchStickMag = Math.hypot(Input.touchMoveX || 0, Input.touchMoveY || 0);
  const isExplorer = G?.controlFeel === 'explorer';
  const heldSprint = Boolean(Input.SprintHeld() && P.slideT <= 0 && moveInputMag > 0.12);
  const touchAutoSprint = Boolean(!heldSprint && Input.touchMode && P.slideT <= 0 && touchStickMag > 0.90);
  const sprinting = heldSprint || touchAutoSprint;
  P.sprinting = sprinting;
  const sprintMul = heldSprint ? 1.38 : (touchAutoSprint ? 1.32 : 1.0);
  const floatieMul = (P.floatieOn && (P.inWater || P.inSpa)) ? 1.38 : 1.0;
  const waterMul = floatieMul > 1 ? floatieMul * (heldSprint ? 1.06 : 1.0) : sprintMul;
  const lvGliderBonus = 1 + Math.min(8, Math.max(0, (Number(G.level) || 1) - 1)) * 0.025;
  const glideMul = P.gliding ? (1.16 * lvGliderBonus) : 1.0;
  const baseWalk = isExplorer ? 18.2 : 15.0;
  const slideSpd = (spec.slideSpd || 26) * (isExplorer ? 1.12 : 1.04) * boost;
  const swimSpd = (isExplorer ? 17.4 : 15.2) * (spec.swimSpdMul || 1) * boost * spaMul * waterMul;
  const walkSpd = baseWalk * (spec.speedMul || 1) * boost * spaMul * sprintMul * glideMul;
  const maxSpd = P.slideT > 0 ? slideSpd : (P.inWater ? swimSpd : walkSpd);
  let tx = moveX * maxSpd, tz = moveZ * maxSpd;
  if (P.slideT > 0 && moveInputMag < 0.2) {
    const dashAng = fwdLock ? (-cam.yaw - Math.PI / 2) : P.ang;
    tx = Math.cos(dashAng) * maxSpd; tz = Math.sin(dashAng) * maxSpd;
  }
  const tMag = Math.hypot(tx, tz);
  if (P.grounded && !P.inWater && tMag > 0.5) {
    const dh = appRef.terrainY(P.x + (tx / tMag) * 1.2, P.z + (tz / tMag) * 1.2) - appRef.terrainY(P.x, P.z);
    const slopeMul = clamp(1 - dh * 0.16, 0.82, P.slideT > 0 ? 1.24 : 1.14);
    tx *= slopeMul; tz *= slopeMul;
    // Cozy automatic Alpine Snow-Sled extension when sliding downhill on Cloudberry Peaks!
    const curBiome = appRef.biomeAt ? appRef.biomeAt(P.x, P.z) : '';
    if (curBiome === 'peaks' && P.slideT > 0 && dh < -0.05) {
      P.slideT = Math.max(P.slideT, 0.22);
      if (Math.random() < dt * 16) spawnParticle3D(P.x, P.y + 0.15, P.z, -P.vx * 0.08, 1.3, -P.vz * 0.08, '#eaf6ff', 0.48);
    }
  }
  if (P.grounded && !P.inWater && P.slideT <= 0 && P.spd > 10.5 && tMag > 4.0 && (P.skidCd || 0) <= 0) {
    if ((P.vx * tx + P.vz * tz) < -0.62 * P.spd * tMag) {
      P.skidCd = 0.42; P.sx = 1.14; P.sy = 0.88;
      appRef.Juice?.slidePuff?.(P.x, P.y, P.z); Input.rumble(0.06, 0.10, 40);
    }
  }
  // Natural cozy inertia: smooth ramp-up & gentle coast-to-stop (adapts to Kid Cozy vs Explorer feel!)
  const gAccel = isExplorer ? (tMag > 0.4 ? 12.2 : 14.2) : (tMag > 0.4 ? 8.2 : 10.5);
  const accel = P.onWindRibbon ? 5.2 : (P.grounded ? gAccel : (P.gliding ? 5.0 : 6.0));
  P.vx = lerp(P.vx, tx, clamp(dt * accel, 0, 1));
  P.vz = lerp(P.vz, tz, clamp(dt * accel, 0, 1));
  P.spd = Math.hypot(P.vx, P.vz);
  if (fwdLock) {
    P.ang = -cam.yaw - Math.PI / 2;
    P.turnRate = 0;
    if (P.spd > 0.8) { P.wPh += dt * (P.spd * 0.92) * (Input.my > 0.2 ? -1 : 1); P.idleT = 0; }
    else P.idleT += dt;
  } else if (P.spd > 0.85) {
    const targetAng = Math.atan2(P.vz, P.vx);
    const diff = Math.atan2(Math.sin(targetAng - P.ang), Math.cos(targetAng - P.ang));
    const turnK = P.gliding ? 5.5 : (isExplorer ? 11.5 : 8.5);
    const stepAng = diff * clamp(dt * turnK, 0, 1);
    P.ang += stepAng;
    P.turnRate = stepAng / Math.max(dt, 0.008);
    P.wPh += dt * (P.spd * 0.92);
    P.idleT = 0;
  } else {
    P.turnRate = lerp(P.turnRate || 0, 0, clamp(dt * 8, 0, 1));
    P.idleT += dt;
  }
  sprintVfxCd = Math.max(0, sprintVfxCd - dt);
  if (sprinting && P.spd > 10 && sprintVfxCd <= 0) {
    sprintVfxCd = 0.10;
    const col = P.inWater ? '#9bf6ff' : (Math.random() < 0.5 ? '#ffd166' : '#ffafcc');
    spawnParticle3D(
      P.x + rand(-0.42, 0.42), P.y + 0.22, P.z + rand(-0.42, 0.42),
      -P.vx * 0.06 + rand(-0.7, 0.7), rand(0.9, 2.2), -P.vz * 0.06 + rand(-0.7, 0.7),
      col, 0.42
    );
  }
  stepSoundCd = Math.max(0, stepSoundCd - dt);
  const stepTick = Math.floor(P.wPh / Math.PI);
  if (stepTick !== lastStepTick) {
    lastStepTick = stepTick;
    if (stepSoundCd <= 0 && P.slideT <= 0 && (P.grounded || P.inWater || P.inSpa) && P.spd > 2.0) {
      stepSoundCd = 0.17;
      SFX.footstep?.(detectFootstepSurface(P));
    }
  }
  emitSpeciesAndTrailVfx(dt, appRef);
}

function applyPreSwimWaterRescue(appRef, rawSurface) {
  const { P } = appRef;
  const biome = appRef.biomeAt ? appRef.biomeAt(P.x, P.z) : 'hub';
  if (appRef.hasSwim() || P.y > WATER_Y + 0.05 || biome === 'hub' || rawSurface >= WATER_Y - 0.05) return false;
  SFX.splash();
  burst3D(P.x, WATER_Y + 0.3, P.z, '#9bf6ff', 14);
  const [sx, sz] = WORLD_LAYOUT.PLAYER_SPAWN;
  const safe = P.lastSafePos || { x: sx, y: appRef.surfaceY(sx, sz), z: sz };
  P.x = safe.x; P.y = safe.y + 0.45; P.z = safe.z;
  P.vx = 0; P.vz = 0; P.vy = 8.5; P.grounded = false;
  if (waterRescueCd <= 0) {
    waterRescueCd = 2.0;
    appRef.Quests?.pushToast?.('Deep Shimmering Water!', 'Rescued back to dry ground — rescue 3 Squishies to swim!', '#9bf6ff', 3.2);
  }
  return true;
}

function performBellySlam(appRef) {
  const { P } = appRef;
  if (P.slamming) return false;
  P.slamming = true;
  P.slamHangT = 0.11;
  P.slamSpin = TAU;
  P.slideT = 0;
  P._varJump = false;
  P.vx *= 0.35;
  P.vz *= 0.35;
  P.vy = 2.0;
  P.sx = 1.16;
  P.sy = 0.84;
  P.iFrames = Math.max(P.iFrames || 0, 0.55);
  SFX.tone(540, 0.09, 'triangle', 0.22, 320);
  burst3D(P.x, P.y + 0.5, P.z, '#ffd166', 8);
  return true;
}

function finishBellySlamImpact(appRef, landY) {
  const { P, World } = appRef;
  P.slamming = false;
  P.slamHangT = 0;
  P.slamSpin = 0;
  P.sx = 1.42;
  P.sy = 0.60;
  Input.rumble(0.32, 0.55, 140);
  SFX.boing(0.72);
  if (World.slamRingMesh) {
    World.slamRingMesh.position.set(P.x, Math.max(landY, WATER_Y) + 0.08, P.z);
    World.slamRingMesh.scale.setScalar(0.7);
    World.slamRingMesh.material.opacity = 0.95;
  }
  if (appRef.Juice?.boingPuff) appRef.Juice.boingPuff(P.x, landY + 0.2, P.z, '#ffd166');
  else burst3D(P.x, landY + 0.3, P.z, '#ffd166', 14);
  appRef.engine?.pulseBloom?.(0.16, 0.30);
  appRef.Quests?.onPlayerSlam?.(P.x, landY, P.z, 5.2, appRef);
  appRef.WorldLife?.popSurprisesNear?.(P.x, P.z, 5.5, appRef);
}

function updatePlayerPhysics(dt, appRef) {
  const { G, P, World } = appRef;
  if (waterRescueCd > 0) waterRescueCd = Math.max(0, waterRescueCd - dt);
  const prevY = P.y;
  const wasGrounded = P.grounded;
  updatePlayerVelocity(dt, appRef);
  P.x = clamp(P.x + P.vx * dt, -PLAY_LIMIT_X, PLAY_LIMIT_X);
  P.z = clamp(P.z + P.vz * dt, -PLAY_LIMIT_Z, PLAY_LIMIT_Z);
  World.barriers.forEach(b => {
    if (!b.open && dist2(P.x, P.z, b.x, b.z) < b.r + 1.2) {
      const a = Math.atan2(P.z - b.z, P.x - b.x);
      P.x = b.x + Math.cos(a) * (b.r + 1.2); P.z = b.z + Math.sin(a) * (b.r + 1.2);
    }
  });
  const rawSurface = appRef.surfaceY(P.x, P.z);
  const floorY = Math.max(rawSurface, appRef.hasSwim() ? WATER_Y - 0.1 : -99);
  const res = appRef.Collision?.resolvePlayer?.(P, prevY, floorY, 0.68);
  const supY = (res && res.supportY !== null && res.supportY !== undefined) ? res.supportY : floorY;
  P.supportY = supY;
  const bounced = (res?.bounceVy || 0) > 0;
  if (bounced) {
    const superBounce = Boolean(P.slamming);
    P.y = Math.max(P.y, supY);
    P.vy = res.bounceVy * (superBounce ? 1.30 : 1.0);
    P.grounded = false; P._varJump = false; P.coyoteT = 0;
    P.slamming = false; P.slamHangT = 0; P.slamSpin = 0;
    P.sx = 0.72; P.sy = superBounce ? 1.42 : 1.30; SFX.boing(superBounce ? 1.32 : 1.1);
    if (superBounce) appRef.engine?.pulseBloom?.(0.16, 0.30);
    appRef.Quests?.notifyBoardProgress?.('bounce', 1);
    appRef.WorldLife?.addAirCombo?.(appRef, 'Bounce');
  }
  const jumpHeld = Boolean(Input.keys.Space || Input.gp[0] || Input.vBtns.A);
  if (P._varJump && !P.grounded && P.vy > 3.0 && !jumpHeld) {
    P.vy *= 0.56; P._varJump = false;
  }
  if (P.slamming) {
    P.gliding = false;
    P.slamSpin = Math.max(0, (P.slamSpin || 0) - dt * 28);
    if (P.slamHangT > 0) { P.slamHangT -= dt; P.vy = 1.6; }
    else {
      P.vy = -34;
      if (Math.random() < dt * 28) spawnParticle3D(P.x, P.y + 0.5, P.z, 0, 2, 0, '#ffd166', 0.45);
    }
  } else {
    // Universal Cozy Yuzu Leaf Glider: hold Jump while descending above ground for gentle floating!
    const airHeight = P.y - Math.max(floorY, supY);
    const gliding = !P.grounded && P.vy < -0.5 && jumpHeld && airHeight > 0.95;
    P.gliding = gliding;
    const isPuff = G.activeChar === 'sq_6';
    P.vy -= (gliding ? (isPuff ? 9.5 : 11.5) : 34) * dt;
    if (gliding) {
      P.vy = Math.max(P.vy, isPuff ? -3.1 : -3.85);
      if (Math.random() < dt * 9) spawnParticle3D(P.x, P.y + 1.5, P.z, 0, 0.8, 0, isPuff ? '#e0aaff' : '#95f2d9', 0.46);
    }
  }
  P.y += P.vy * dt;
  const landY = Math.max(floorY, supY);
  if (!bounced && P.y <= landY) {
    P.gliding = false;
    if (wasGrounded && landY - prevY > 0.06 && landY - prevY <= 0.65 && P.vy <= 0.05) {
      P.stepSmoothY = clamp((P.stepSmoothY || 0) - (landY - prevY), -0.55, 0);
    }
    if (P.slamming) finishBellySlamImpact(appRef, landY);
    else if (P.vy < -8) { P.sx = 1.2; P.sy = 0.82; appRef.Juice?.landPuff?.(P.x, landY, P.z); Input.rumble(0.08, 0.14, 55); }
    P.y = landY; P.vy = 0; P.grounded = true; P._airDashUsed = false; P._varJump = false;
    P.coyoteT = G?.controlFeel === 'explorer' ? 0.18 : 0.24;
    appRef.WorldLife?.onPlayerLand?.(appRef);
    if ((P.jumpBufT || 0) > 0) performJump(appRef);
  } else {
    P.grounded = false;
    P.coyoteT = Math.max(0, (P.coyoteT || 0) - dt);
    P.stepSmoothY = 0;
  }
  P.stepSmoothY = lerp(P.stepSmoothY || 0, 0, clamp(dt * 20, 0, 1));
  if (Math.abs(P.stepSmoothY) < 0.002) P.stepSmoothY = 0;
  updateWaterAndBodySpring(dt, appRef);
  if (P.grounded && !P.inWater && !P.inSpa && rawSurface > WATER_Y + 0.08) {
    P.lastSafePos = { x: P.x, y: P.y, z: P.z };
  }
  applyPreSwimWaterRescue(appRef, rawSurface);
}

function updateWaterAndBodySpring(dt, appRef) {
  const { P } = appRef;
  const wasWater = P.inWater, wasSpa = P.inSpa;
  P.inWater = appRef.surfaceY(P.x, P.z) < WATER_Y - 0.05 && P.y <= WATER_Y + 0.15;
  P.inSpa = dist2(P.x, P.z, 0, 0) < (WORLD_LAYOUT.SPA_RADIUS - 0.5) && P.y <= WORLD_LAYOUT.SPA_WATER_Y + 0.18;
  if (P.inWater && !wasWater) SFX.splash();
  if ((P.inWater && !wasWater) || (P.inSpa && !wasSpa)) {
    if (appRef.Juice?.waterSplash) appRef.Juice.waterSplash(P.x, P.inSpa ? 0.44 : WATER_Y, P.z);
    else burst3D(P.x, WATER_Y, P.z, '#caf0f8', 10);
    Input.rumble(0.14, 0.22, 95);
  }
  wakeCd = Math.max(0, wakeCd - dt);
  if ((P.inWater || P.inSpa) && P.spd > 1.5 && wakeCd <= 0) { appRef.Juice?.swimWake?.(P.x, P.y, P.z); wakeCd = 0.16; }
  const ripple = appRef.World?.waterRippleMesh;
  if (ripple) {
    if (appRef.state === 'play' && (P.inWater || P.inSpa)) {
      const ph = (appRef.gTime * (P.spd > 1.2 ? 1.8 : 0.85)) % 1;
      ripple.visible = true;
      ripple.position.set(P.x, P.inSpa ? 0.44 : WATER_Y + 0.04, P.z);
      ripple.scale.setScalar(0.85 + ph * (P.spd > 1.2 ? 2.4 : 1.35));
      ripple.material.opacity = (1 - ph) * (P.spd > 1.2 ? 0.62 : 0.36);
    } else {
      ripple.visible = false;
    }
  }
  if (P.inSpa && appRef.state === 'play') {
    P._spaSoakT = (P._spaSoakT || 0) + dt;
    if (P._spaSoakT >= 1.8) {
      const fresh = (P.spaBuffT || 0) <= 0.5;
      P.spaBuffT = 45.0;
      appRef.G.hearts = appRef.G.maxHearts || 5;
      appRef.G.thirst = 100;
      if (fresh) {
        SFX.glam(); burst3D(P.x, 0.75, P.z, '#ffd166', 14);
        appRef.Quests?.pushToast?.('Cozy Onsen Glow!', '+12% Speed & Warm Regen for 45s!', '#ffd166', 3.0);
      }
    }
  } else {
    P._spaSoakT = 0;
  }
  slideCd = Math.max(0, slideCd - dt);
  if (P.slideT > 0 && P.grounded && slideCd <= 0) { appRef.Juice?.slidePuff?.(P.x, P.y, P.z); slideCd = 0.06; }
  P.zen = P.inSpa && P.idleT > 1.2;
  P.sx = lerp(P.sx, 1, clamp(dt * 10, 0, 1));
  P.sy = lerp(P.sy, 1, clamp(dt * 10, 0, 1));
  const hatTarget = clamp(P.vy * 0.2, -4, 6) + Math.abs(Math.sin(P.wPh)) * 1.8 * (P.spd / 18);
  P.hatV += (hatTarget - P.hatBob) * 140 * dt;
  P.hatV *= Math.pow(0.08, dt);
  P.hatBob += P.hatV * dt;
}

function updateSlimesAndPickups(dt, appRef) {
  const { G, P, World } = appRef;
  const lvBonusMag = Math.min(3.6, Math.max(0, (Number(G.level) || 1) - 1) * 0.30);
  const magR = (activeSpec(appRef).magnetR || 3.2) + lvBonusMag;
  World.slimes.forEach(s => {
    if (s.w > 0) s.w = Math.max(0, s.w - dt * 3);
    s.mesh.scale.set(1 + Math.sin(s.w * 18) * s.w * 0.25, 1 - Math.sin(s.w * 18) * s.w * 0.25, 1 + Math.sin(s.w * 18) * s.w * 0.25);
    if (dist2(P.x, P.z, s.x, s.z) < s.r + 0.8 && P.y <= appRef.terrainY(s.x, s.z) + 1.8 && P.vy <= 1) {
      const superB = Boolean(P.slamming);
      P.vy = superB ? 29.5 : 23;
      P.grounded = false; P._varJump = false; P.coyoteT = 0;
      P.slamming = false; P.slamHangT = 0; P.slamSpin = 0;
      s.w = 1; P.sx = 0.72; P.sy = superB ? 1.44 : 1.32;
      SFX.boing(superB ? 1.28 : 1); Input.rumble(0.35, 0.6, 150);
      if (superB) appRef.engine?.pulseBloom?.(0.16, 0.30);
      appRef.Quests?.notifyBoardProgress?.('bounce', 1);
      appRef.WorldLife?.addAirCombo?.(appRef, 'Lotus Hop');
      if (appRef.Juice?.boingPuff) appRef.Juice.boingPuff(s.x, appRef.terrainY(s.x, s.z) + 0.5, s.z, s.col);
      else burst3D(s.x, appRef.terrainY(s.x, s.z) + 0.8, s.z, s.col, 14);
    }
  });
  World.pearls.forEach(pr => {
    if (pr.got) {
      pr.resp -= dt;
      if (pr.resp <= 0) { pr.got = false; pr.magSpin = false; pr.x = pr.ox ?? pr.x; pr.z = pr.oz ?? pr.z; pr.mesh.position.set(pr.x, appRef.surfaceY(pr.x, pr.z) + 0.85, pr.z); pr.mesh.visible = true; }
      return;
    }
    if (pr.ox === undefined) { pr.ox = pr.x; pr.oz = pr.z; }
    const py = Math.max(appRef.surfaceY(pr.x, pr.z), WATER_Y) + 0.85 + Math.sin(appRef.gTime * 3.5 + pr.bob) * 0.22;
    const d = dist2(P.x, P.z, pr.x, pr.z);
    if (d < magR && d > 0.4 && Math.abs(P.y - py) < 4) {
      pr.magSpin = true;
      pr.x = lerp(pr.x, P.x, clamp(dt * 9.5, 0, 1));
      pr.z = lerp(pr.z, P.z, clamp(dt * 9.5, 0, 1));
      pr.mesh.position.x = pr.x; pr.mesh.position.z = pr.z;
      if (Math.random() < dt * 10) appRef.Juice?.emitTrail?.('bubbles', pr.x, py, pr.z);
    } else {
      pr.magSpin = false;
    }
    pr.mesh.position.y = py;
    if (dist2(P.x, P.z, pr.x, pr.z) < 2.4 && Math.abs(P.y - py) < 3) {
      pr.got = true; pr.magSpin = false; pr.resp = 70; pr.mesh.visible = false;
      G.pearls++; const combo = ++appRef.pearlCombo; appRef.pearlComboT = 2.0; SFX.pearl(combo - 1);
      if (combo > 0 && combo % 5 === 0) {
        G.pearls++; appRef.engine?.pulseBloom?.(0.18, 0.32);
        appRef.Quests?.pushToast?.(`Pearl Combo x${combo}!`, '+1 Bonus Sparkle Pearl!', '#ffd166', 2.2);
      }
      appRef.Quests?.notifyBoardProgress?.('pearls', 1, appRef.biomeAt?.(pr.x, pr.z));
      appRef.Quests?.awardXp?.(2, 'pearl');
      if (appRef.Juice?.collectibleBurst) appRef.Juice.collectibleBurst(pr.x, py, pr.z, pr.col);
      else burst3D(pr.x, py, pr.z, pr.col, 8);
      appRef.engine?.pulseBloom?.(0.12, 0.22); Input.rumble(0.06, 0.10, 40);
    }
  });
  World.statues.forEach(st => {
    if (G.yuzuStatues[st.i]) return;
    st.mesh.rotation.y += dt * 1.6;
    if (dist2(P.x, P.z, st.x, st.z) >= 2.8) return;
    G.yuzuStatues[st.i] = true; st.mesh.visible = false; G.pearls += 15; SFX.fanfare();
    appRef.Quests?.awardXp?.(50, 'yuzu');
    if (appRef.Juice?.collectibleBurst) { appRef.Juice.collectibleBurst(st.x, st.mesh.position.y, st.z, '#ffd166'); appRef.Juice.celebrationShower(st.x, st.mesh.position.y, st.z, '#ffd166'); }
    else burst3D(st.x, st.mesh.position.y, st.z, '#ffd166', 20);
    appRef.engine?.pulseBloom?.(0.20, 0.45); triggerCameraBeat(appRef); Input.rumble(0.30, 0.55, 240); appRef.saveGame();
    appRef.say('Golden Yuzu Found!', `Secret Statue ${appRef.yzCount()}/5`, '#ffd166', '#ff9f1c', 'You discovered a hidden Golden Yuzu Statue! +15 Sparkle Pearls & +50 XP!', 620);
  });
}

function updateMeadowAndMarshQuests(dt, appRef) {
  if (appRef.Challenges) return;
  const { G, P, World } = appRef;
  if (!G.squishies[1]) {
    World.ring.forEach(pad => {
      if (pad.lit || dist2(P.x, P.z, pad.x, pad.z) >= 2.8) return;
      pad.lit = true; pad.mesh.material.color.set(pad.col); pad.mesh.material.emissiveIntensity = 0.32;
      SFX.pearl(pad.i); burst3D(pad.x, appRef.terrainY(pad.x, pad.z) + 0.6, pad.z, pad.col, 12);
      appRef.engine?.pulseBloom?.(0.14, 0.28); Input.rumble(0.15, 0.28, 100);
      if (World.ring.every(p => p.lit)) rescueSquishy(1, appRef);
    });
  }
  if (!G.squishies[4]) {
    let idx = 0;
    World.tads.forEach(td => {
      if (td.home) return;
      if (!td.follow && dist2(P.x, P.z, td.x, td.z) < 3.8) { td.follow = true; SFX.boing(1.35); burst3D(td.x, P.y + 0.5, td.z, td.col, 10); }
      if (!td.follow) return;
      idx++;
      td.x = lerp(td.x, P.x - Math.cos(P.ang) * (2.5 * idx), dt * 5);
      td.z = lerp(td.z, P.z - Math.sin(P.ang) * (2.5 * idx), dt * 5);
      td.mesh.position.set(td.x, appRef.terrainY(td.x, td.z) + 0.7, td.z);
      const pip = WORLD_LAYOUT.NPCS.pip;
      if (dist2(td.x, td.z, pip.x, pip.z) < 7.0) { td.home = true; td.follow = false; burst3D(td.x, P.y + 0.8, td.z, '#95f2d9', 14); }
    });
    if (World.tads.every(t => t.home)) rescueSquishy(4, appRef);
  }
}

function updateLagoonQuests(dt, appRef) {
  const { G, P, World } = appRef;
  World.rings.forEach(r => {
    r.mesh.rotation.z += dt * 1.5;
    if (r.cd > 0) r.cd = Math.max(0, r.cd - dt);
    if (dist2(P.x, P.z, r.x, r.z) < 3.4) {
      const spd = 36 * levelBoost(G);
      const hasV = P.spd > 2.2;
      const hx = hasV ? P.vx / P.spd : Math.cos(P.ang), hz = hasV ? P.vz / P.spd : Math.sin(P.ang);
      P.vx = hx * spd; P.vz = hz * spd; P.speedBoostT = 0.65;
      if (!r.cd) { r.cd = 1.4; SFX.slide(); burst3D(r.x, WATER_Y + 1, r.z, '#9bf6ff', 10); appRef.Quests?.notifyBoardProgress?.('rings', 1, 'lagoon'); appRef.WorldLife?.addAirCombo?.(appRef, 'Speed Ring'); }
    }
  });
  if (G.squishies[9]) return;
  if (appRef.hoopTimer > 0) {
    appRef.hoopTimer -= dt;
    if (appRef.hoopTimer <= 0) World.hoops.forEach(h => { h.lit = false; h.mesh.material.color.set(h.start ? '#ff4d88' : '#ffd166'); });
  }
  if (appRef.Challenges) return;
  World.hoops.forEach((h, i) => {
    if (h.lit || dist2(P.x, P.z, h.x, h.z) >= 3.4 || (!h.start && appRef.hoopTimer <= 0)) return;
    if (h.start) appRef.hoopTimer = 24;
    h.lit = true; h.mesh.material.color.set('#72efdd'); SFX.pearl(i);
    burst3D(h.x, P.y + 1, h.z, '#ffd166', 12);
    appRef.engine?.pulseBloom?.(0.14, 0.28); Input.rumble(0.15, 0.28, 100);
    if (World.hoops.every(hp => hp.lit)) {
      World.hoops.forEach(hp => { hp.mesh.visible = false; });
      rescueSquishy(9, appRef);
    }
  });
}

function updateBossEncounter(dt, appRef) {
  const { P, Boss, World } = appRef;
  if (Boss.cured || dist2(P.x, P.z, WORLD_LAYOUT.BOSS.arenaX, WORLD_LAYOUT.BOSS.arenaZ) >= 40) return;
  World.buds?.forEach(b => {
    if (b.mesh) b.mesh.scale.setScalar((b.readyAt || 0) > appRef.gTime ? 0.68 : 1);
  });
  World.yuzus.forEach(yz => {
    if (!yz.homing && dist2(P.x, P.z, yz.x, yz.z) < 3.5) { yz.homing = true; SFX.boing(1.25); }
    if (!yz.homing) return;
    const a = Math.atan2(Boss.z - yz.z, Boss.x - yz.x);
    yz.x += Math.cos(a) * 28 * dt;
    yz.z += Math.sin(a) * 28 * dt;
    yz.mesh.position.set(yz.x, appRef.terrainY(yz.x, yz.z) + 2.2, yz.z);
    if (dist2(yz.x, yz.z, Boss.x, Boss.z) < 4.5) {
      yz.done = true; World.dynamicGroup.remove(yz.mesh);
      Boss.hits++; SFX.boing(0.8 + Boss.hits * 0.25); Input.rumble(0.5, 0.8, 240);
      burst3D(Boss.x, 4, Boss.z, '#ffd166', 20);
      if (Boss.hits >= 3) {
        World.buds.forEach(b => { b.mesh.visible = false; });
        appRef.Quests?.awardXp?.(120, 'boss');
        rescueSquishy(11, appRef);
      }
    }
  });
  World.yuzus = World.yuzus.filter(y => !y.done);
}

function updateSingRingAndParticles(dt, appRef) {
  const { P, World } = appRef;
  if (World.singRingMesh && World.singRingMesh.material.opacity > 0) {
    World.singRingMesh.scale.addScalar(24 * dt);
    World.singRingMesh.material.opacity = Math.max(0, World.singRingMesh.material.opacity - dt * 1.45);
  }
  if (World.singEchoMesh && World.singEchoMesh.material.opacity > 0) {
    World.singEchoMesh.scale.addScalar(18 * dt);
    World.singEchoMesh.material.opacity = Math.max(0, World.singEchoMesh.material.opacity - dt * 1.6);
  }
  if (World.slamRingMesh && World.slamRingMesh.material.opacity > 0) {
    World.slamRingMesh.scale.addScalar(22 * dt);
    World.slamRingMesh.material.opacity = Math.max(0, World.slamRingMesh.material.opacity - dt * 2.4);
  }
  if (World.airTargetMesh) {
    const targetFloor = Math.max(P.supportY ?? appRef.surfaceY(P.x, P.z), P.inSpa ? 0.42 : (appRef.hasSwim() ? WATER_Y : -99));
    const airH = P.y - targetFloor;
    const showReticle = appRef.state === 'play' && !P.grounded && airH > 0.22;
    World.airTargetMesh.visible = showReticle;
    if (showReticle) {
      World.airTargetMesh.position.set(P.x, targetFloor + 0.045, P.z);
      World.airTargetMat?.color?.set(P.slamming ? '#ffd166' : '#72efdd');
      const sc = clamp(1.15 - airH * 0.06, 0.55, 1.15) * (1 + Math.sin(appRef.gTime * 10) * 0.05);
      World.airTargetMesh.scale.setScalar(sc);
    }
  }
  for (let i = World.particles.length - 1; i >= 0; i--) {
    const pt = World.particles[i];
    pt.m.position.x += pt.vx * dt; pt.m.position.y += pt.vy * dt; pt.m.position.z += pt.vz * dt;
    pt.life -= dt;
    pt.m.material.opacity = clamp(pt.life / pt.max, 0, 1);
    if (pt.life <= 0) { World.dynamicGroup.remove(pt.m); World.particles.splice(i, 1); }
  }
}

function handleDodgeSlideOrDash(appRef) {
  const { G, P } = appRef;
  if (!P.grounded && G.activeChar === 'sq_9' && !P._airDashUsed) { performCometDash(appRef); return; }
  if (!P.grounded && (P.coyoteT || 0) <= 0 && !P.slamming) {
    const floorEst = Math.max(appRef.surfaceY(P.x, P.z), appRef.hasSwim() ? WATER_Y - 0.1 : -99);
    if (P.y - floorEst > 0.65) { performBellySlam(appRef); return; }
  }
  if (P.slideT > 0) return;
  P.slideT = 0.34;
  P.iFrames = Math.max(P.iFrames || 0, 0.45);
  P.sx = 1.28; P.sy = 0.76;
  SFX.slide(); Input.rumble(0.15, 0.25, 90);
  if (G.activeChar === 'sq_8' && (P.inWater || P.inSpa)) {
    const spd = 34 * levelBoost(G);
    P.vx = Math.cos(P.ang) * spd; P.vz = Math.sin(P.ang) * spd;
    burst3D(P.x, WATER_Y + 0.5, P.z, '#9bf6ff', 12);
  }
}

export function updatePlay(dt, appRef = App) {
  const { P, cam } = appRef;
  if (appRef.pearlComboT > 0) appRef.pearlComboT -= dt;
  else appRef.pearlCombo = 0;

  if (appRef.Quests?.boardModal || appRef.Arcade?.overlay) return;
  if (!appRef.Dialog) {
    const isExp = appRef.G?.controlFeel === 'explorer';
    const dxDrag = clamp(Input.pointer.dragX, -42, 42);
    const dyDrag = clamp(Input.pointer.dragY, -36, 36);
    cam.yaw -= (Input.camX * (isExp ? 2.15 : 1.72) * dt) + (dxDrag * (isExp ? 0.0056 : 0.0040));
    cam.pitch = clamp(cam.pitch + (Input.camY * (isExp ? 1.35 : 1.12) * dt) + (dyDrag * (isExp ? 0.0042 : 0.0032)), 0.14, 0.88);
  }
  updateNeeds(dt, appRef);
  if (appRef.Dialog) { advanceDialog(dt, appRef); return; }

  if (Input.Start()) { Input.end(); SFX.ui(true); appRef.state = 'pause'; return; }
  if (Input.Y()) { Input.end(); SFX.glam(); appRef.state = 'glam'; return; }
  if (Input.CamToggle()) { SFX.ui(true); toggleCameraLock(appRef); }
  if (Input.SkyTime()) appRef.cycleTimeOfDay?.();
  if (Input.Floatie()) appRef.Cozy?.toggleFloatie?.(appRef);

  if (appRef.Cozy?.isLounging?.() && (Math.hypot(Input.mx, Input.my) > 0.15 || Input.Jump() || Input.B())) {
    appRef.Cozy.standUp(appRef);
  }

  let interacted = false;
  const capActive = Boolean(appRef.Capture?.isActive?.());
  const capPhase = capActive ? appRef.Capture.getPhase?.() : null;

  if (capPhase === 'rhythm') {
    if (Input.Jump() || Input.Interact() || Input.X() || Input.pointer.clicked) {
      interacted = Boolean(appRef.Capture.handleInteract(appRef));
    }
  } else if (capPhase === 'chase') {
    if (Input.Interact() || Input.X() || (Input.pointer.clicked && appRef.Capture.getNearbyPrompt?.(appRef))) {
      interacted = Boolean(appRef.Capture.handleInteract(appRef));
    }
  } else if (Input.Interact()) {
    interacted = tryInteract(appRef);
  }

  if (!interacted && appRef.state === 'play' && !appRef.Dialog && !appRef.Quests?.boardModal && !appRef.Arcade?.overlay) {
    if (Input.Jump() && capPhase !== 'rhythm') {
      if (Input.usingGP && Input.gj(0) && P.grounded && appRef.InteractPrompt && tryInteract(appRef)) {
        interacted = true;
      } else {
        performJumpOrBuffer(appRef);
      }
    }
    if (!interacted && Input.Slam() && !P.grounded && (P.coyoteT || 0) <= 0 && !P.slamming) {
      const floorEst = Math.max(appRef.surfaceY(P.x, P.z), appRef.hasSwim() ? WATER_Y - 0.1 : -99);
      if (P.y - floorEst > 0.65) performBellySlam(appRef);
    }
    if (!interacted && Input.B()) handleDodgeSlideOrDash(appRef);
    if (!interacted && !capActive && Input.X() && !appRef.Arcade?.isNearXInteract?.(appRef)) {
      const nearPrompt = Boolean(appRef.InteractPrompt);
      if ((!appRef.hasSing() || nearPrompt) && tryInteract(appRef)) {
        interacted = true;
      } else {
        triggerSing(appRef);
      }
    }
  }
  if (P.slideT > 0) P.slideT = Math.max(0, P.slideT - dt);
  if (P.singT > 0) P.singT = Math.max(0, P.singT - dt);
  if (P.iFrames > 0) P.iFrames = Math.max(0, P.iFrames - dt);
  if (P.jumpBufT > 0) P.jumpBufT = Math.max(0, P.jumpBufT - dt);
  if (P.skidCd > 0) P.skidCd = Math.max(0, P.skidCd - dt);
  if (P.speedBoostT > 0) P.speedBoostT = Math.max(0, P.speedBoostT - dt);
  if (P.spaBuffT > 0) {
    P.spaBuffT = Math.max(0, P.spaBuffT - dt);
    if (P.spd > 1.5 && Math.random() < dt * 8) appRef.Juice?.emitTrail?.('stars', P.x, P.y + 0.5, P.z);
  }

  updatePlayerPhysics(dt, appRef);
  updateSlimesAndPickups(dt, appRef);
  updateMeadowAndMarshQuests(dt, appRef);
  updateLagoonQuests(dt, appRef);
  updateBossEncounter(dt, appRef);
  updateSingRingAndParticles(dt, appRef);
  syncNpcInteractPrompt(appRef);
}
