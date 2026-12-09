// ============================================================================
// LIVING CRITTER & NPC AI: SPA TOWN HANGOUT WANDERING, SOCIAL CHATTING &
// NATURAL GAZE (NEVER ROBOTICALLY LOCKED TO CAMERA / PLAYER!)
// ============================================================================
import { clamp, dist2, TAU, WATER_Y, WORLD_LAYOUT } from './config.js';

// Curated cozy Spa Town Hangout waypoints (Hot Spring plaza, Tea Garden, Rose Garden, Picnic Lawns)
export const SPA_HANGOUT_SPOTS = [
  { x:  16.5, z:  14.5, label: 'East Spring Terrace' },
  { x: -16.8, z:  15.2, label: 'West Blossom Path' },
  { x:   6.5, z:  21.5, label: 'Spa Plaza Center' },
  { x:  -7.5, z:  22.5, label: 'Lantern Courtyard' },
  { x:  21.0, z:   3.5, label: 'Tea Stall Lawn' },
  { x: -20.5, z:   5.5, label: 'Mimi Garden Edge' },
  { x:  17.8, z: -13.5, label: 'Ryokan East Walk' },
  { x: -17.5, z: -14.2, label: 'Ryokan West Walk' },
  { x:  11.0, z:  32.5, label: 'Sunny Picnic Blanket' },
  { x: -29.0, z:  27.5, label: 'West Picnic Meadow' },
  { x:  26.5, z:  16.5, label: 'Clover Garden' },
  { x: -25.5, z:  17.0, label: 'Sakura Archway' },
  { x:   0.5, z:  18.0, label: 'Hot Spring Overlook' },
  { x:  22.5, z:  -5.5, label: 'Koi Pond Edge' }
];

// Gentle per-NPC home wander radius so each NPC stays near their signature area while feeling truly alive
const NPC_HOME_RADII = {
  lottie:  8.5,
  mimi:    3.6, // stays comfortably on/near Mimi's Rose Pavilion terrace
  pip:     8.5,
  sunny:   9.0,
  kiki:    8.0,
  barnaby: 7.5,
  luna:    9.5
};

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function hash01(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function isSafeWalkPoint(x, z, app, allowSpaRim = true) {
  const y = app.surfaceY ? app.surfaceY(x, z) : 0.4;
  if (y < WATER_Y + 0.35) return false;
  // Don't walk straight into the middle of the Hot Spring pool
  const dSpa = Math.hypot(x, z);
  if (dSpa < (allowSpaRim ? WORLD_LAYOUT.SPA_RADIUS + 1.4 : WORLD_LAYOUT.SPA_RADIUS + 2.5)) return false;
  // Stay clear of Mimi's pavilion inner dais & Ryokan building footprint
  if (Math.abs(x) < 16 && z < -36 && z > -64) return false;
  return true;
}

export function createCritterAI(id, homeX, homeZ, opts = {}) {
  const seed = (typeof id === 'number' ? id : [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0)) + 1.37;
  const startYaw = hash01(seed * 3.1) * TAU;
  return {
    id,
    kind: opts.kind || 'hangout', // 'npc' | 'hangout' | 'wild'
    homeX,
    homeZ,
    x: homeX,
    z: homeZ,
    tx: homeX,
    tz: homeZ,
    yaw: startYaw,
    gazeYaw: startYaw,
    state: 'admire', // 'stroll' | 'admire' | 'chat' | 'greet'
    timer: 1.5 + hash01(seed * 7.3) * 3.5,
    speed: opts.speed || (opts.kind === 'npc' ? 1.55 : 1.85),
    radius: opts.radius || (opts.kind === 'npc' ? (NPC_HOME_RADII[id] ?? 7.5) : 14.0),
    spotIdx: Math.floor(hash01(seed * 11.7) * SPA_HANGOUT_SPOTS.length),
    chatPartner: null,
    moving: false,
    seed,
    stepSeq: 1
  };
}

function pickNextWaypoint(ai, app) {
  ai.stepSeq++;
  const s = ai.seed * 17.3 + ai.stepSeq * 5.91;

  if (ai.kind === 'hangout') {
    // Pick a cozy Spa Town Hangout spot + small organic jitter so everyone mingles naturally!
    const nextIdx = (ai.spotIdx + 1 + Math.floor(hash01(s) * (SPA_HANGOUT_SPOTS.length - 1))) % SPA_HANGOUT_SPOTS.length;
    const spot = SPA_HANGOUT_SPOTS[nextIdx];
    for (let tries = 0; tries < 6; tries++) {
      const ang = hash01(s + tries * 3.7) * TAU;
      const r = 0.8 + hash01(s + tries * 9.1) * 3.4;
      const cx = spot.x + Math.cos(ang) * r;
      const cz = spot.z + Math.sin(ang) * r;
      if (isSafeWalkPoint(cx, cz, app, true)) {
        ai.spotIdx = nextIdx;
        ai.tx = cx;
        ai.tz = cz;
        return true;
      }
    }
    ai.tx = spot.x;
    ai.tz = spot.z;
    return true;
  }

  // NPC or Wild friend: gentle stroll within home radius
  const maxR = ai.radius;
  for (let tries = 0; tries < 8; tries++) {
    const ang = hash01(s + tries * 4.3) * TAU;
    const r = (0.28 + hash01(s + tries * 8.9) * 0.72) * maxR;
    const cx = ai.homeX + Math.cos(ang) * r;
    const cz = ai.homeZ + Math.sin(ang) * r;
    if (isSafeWalkPoint(cx, cz, app, true)) {
      ai.tx = cx;
      ai.tz = cz;
      return true;
    }
  }
  ai.tx = ai.homeX;
  ai.tz = ai.homeZ;
  return false;
}

// Gather live coordinates of nearby roaming critters so they can socially chat & avoid bumping!
function findNearestPeer(ai, peers, maxDist) {
  if (!peers?.length) return null;
  let best = null;
  let bestD = maxDist;
  for (let i = 0; i < peers.length; i++) {
    const o = peers[i];
    if (!o || o.id === ai.id) continue;
    const d = dist2(ai.x, ai.z, o.x, o.z);
    if (d > 0.4 && d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

export function stepCritterAI(ai, dt, t, app, opts = {}) {
  const { P, Dialog } = app;
  const peers = opts.peers || null;
  const isTalking = Boolean(opts.talking || (opts.name && Dialog?.speaker === opts.name));
  const dPlayer = P ? dist2(P.x, P.z, ai.x, ai.z) : 999;

  // 1. Talking in Dialog always pauses politely and faces the player smoothly
  if (isTalking) {
    ai.moving = false;
    ai.state = 'greet';
    const wantYaw = Math.atan2(P.x - ai.x, P.z - ai.z);
    ai.yaw += wrapAngle(wantYaw - ai.yaw) * clamp(dt * 7.5, 0, 1);
    return { x: ai.x, z: ai.z, yaw: ai.yaw, anim: 'happy', moving: false, state: 'greet' };
  }

  // 2. Natural proximity greeting ONLY when player walks right up close (< 4.6m)
  //    Never lock gaze from across the plaza or toward the camera!
  if (ai.state === 'greet') {
    if (dPlayer > 6.2) {
      ai.state = 'admire';
      ai.timer = 1.6;
    } else {
      ai.moving = false;
      const wantYaw = Math.atan2(P.x - ai.x, P.z - ai.z);
      ai.yaw += wrapAngle(wantYaw - ai.yaw) * clamp(dt * 5.2, 0, 1);
      return { x: ai.x, z: ai.z, yaw: ai.yaw, anim: 'idle', moving: false, state: 'greet' };
    }
  } else if (dPlayer < 4.2 && !ai.moving) {
    ai.state = 'greet';
    ai.timer = 2.4;
  }

  ai.timer -= dt;

  // 3. State transitions
  if (ai.state === 'stroll') {
    const dx = ai.tx - ai.x;
    const dz = ai.tz - ai.z;
    const d = Math.hypot(dx, dz);

    // Gentle separation push from nearby peers & player so nobody overlaps awkwardly
    let pushX = 0, pushZ = 0;
    if (peers?.length) {
      for (let i = 0; i < peers.length; i++) {
        const o = peers[i];
        if (!o || o.id === ai.id) continue;
        const ox = ai.x - o.x, oz = ai.z - o.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 2.2) {
          const w = (2.2 - od) / 2.2;
          pushX += (ox / od) * w * 1.4;
          pushZ += (oz / od) * w * 1.4;
        }
      }
    }
    if (dPlayer < 2.2 && dPlayer > 0.05) {
      const px = (ai.x - P.x) / dPlayer, pz = (ai.z - P.z) / dPlayer;
      pushX += px * 1.1;
      pushZ += pz * 1.1;
    }

    if (d < 0.65 || ai.timer <= 0) {
      ai.moving = false;
      const peer = findNearestPeer(ai, peers, 5.2);
      if (peer && hash01(ai.seed + t * 0.37) > 0.35) {
        ai.state = 'chat';
        ai.chatPartner = peer;
        ai.timer = 3.2 + hash01(ai.seed * 5.1 + ai.stepSeq) * 3.8;
      } else {
        ai.state = 'admire';
        ai.gazeYaw = ai.yaw + (hash01(ai.seed * 9.3 + ai.stepSeq) - 0.5) * 2.2;
        ai.timer = 2.6 + hash01(ai.seed * 2.7 + ai.stepSeq) * 4.2;
      }
    } else {
      const vx = (dx / d) * ai.speed + pushX;
      const vz = (dz / d) * ai.speed + pushZ;
      const nx = ai.x + vx * dt;
      const nz = ai.z + vz * dt;
      if (isSafeWalkPoint(nx, nz, app, true)) {
        ai.x = nx;
        ai.z = nz;
        const moveYaw = Math.atan2(vx, vz);
        ai.yaw += wrapAngle(moveYaw - ai.yaw) * clamp(dt * 5.8, 0, 1);
        ai.moving = true;
      } else {
        ai.moving = false;
        ai.state = 'admire';
        ai.timer = 1.5;
      }
    }
  } else if (ai.state === 'chat') {
    ai.moving = false;
    const peer = ai.chatPartner && dist2(ai.x, ai.z, ai.chatPartner.x, ai.chatPartner.z) < 6.5
      ? ai.chatPartner
      : findNearestPeer(ai, peers, 5.5);
    if (peer) {
      const lookYaw = Math.atan2(peer.x - ai.x, peer.z - ai.z);
      ai.yaw += wrapAngle(lookYaw - ai.yaw) * clamp(dt * 4.5, 0, 1);
    }
    if (ai.timer <= 0) {
      ai.chatPartner = null;
      pickNextWaypoint(ai, app);
      ai.state = 'stroll';
      ai.timer = 6.5 + hash01(ai.seed * 4.1 + ai.stepSeq) * 6.0;
    }
  } else {
    // 'admire' — natural glancing around the environment, never staring robotically!
    ai.moving = false;
    const swayYaw = ai.gazeYaw + Math.sin(t * 0.65 + ai.seed) * 0.42;
    ai.yaw += wrapAngle(swayYaw - ai.yaw) * clamp(dt * 2.6, 0, 1);
    if (ai.timer <= 0) {
      if (hash01(ai.seed * 13.1 + ai.stepSeq) < 0.25) {
        // Occasionally pick a fresh scenic direction to gaze toward before walking again
        ai.stepSeq++;
        ai.gazeYaw = hash01(ai.seed + ai.stepSeq * 3.3) * TAU;
        ai.timer = 2.4 + hash01(ai.seed * 6.7 + ai.stepSeq) * 3.0;
      } else {
        pickNextWaypoint(ai, app);
        ai.state = 'stroll';
        ai.timer = 6.5 + hash01(ai.seed * 3.9 + ai.stepSeq) * 6.5;
      }
    }
  }

  const anim = ai.moving ? 'walk' : (ai.state === 'chat' ? 'happy' : 'idle');
  return { x: ai.x, z: ai.z, yaw: ai.yaw, anim, moving: ai.moving, state: ai.state };
}
