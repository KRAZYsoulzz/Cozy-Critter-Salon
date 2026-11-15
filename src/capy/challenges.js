// ============================================================================
// SKILLFUL MISSION CHALLENGES, STORY TRIALS & 6 BIOME GUARDIAN TOTEMS
//  • Upgrades flat campaign errands into real jump/slide/rhythm 3D gameplay
//  • Adds Runaway Star-Wisp trials for Story Memories + 6 Guardian Totems
// ============================================================================
import * as THREE from 'three';
import { TAU, clamp, lerp, dist2, COSMETICS, WATER_Y } from './config.js';
import { SFX } from './audio.js';
import { burst3D } from './world.js';
import { rescueSquishy } from './gameplay.js';

export const TOTEM_DEFS = [
  { id: 'totem_hub',       idx: 0, biome: 'hub',       x: 16,   z: 22,   name: 'Jump-Rope Blitz',      mode: 'rings',     goal: 8,  time: 28, pearls: 30, tokens: 3, xp: 75,  cos: { cat: 'hat', id: 'jacuzzi' }, col: '#56cfe1' },
  { id: 'totem_meadow',    idx: 1, biome: 'meadow',    x: -96,  z: -16,  name: 'Turbo Sprite Tag',     mode: 'chase',     goal: 4,  time: 30, pearls: 35, tokens: 3, xp: 85,  cos: { cat: 'hat', id: 'sundae' },  col: '#ff8fab' },
  { id: 'totem_forest',    idx: 2, biome: 'forest',    x: -288, z: -62,  name: 'Over-Under Shrine',    mode: 'overunder', goal: 9,  time: 30, pearls: 45, tokens: 4, xp: 105, cos: { cat: 'hat', id: 'wizard' },  col: '#80ed99' },
  { id: 'totem_hills',     idx: 3, biome: 'hills',     x: -272, z: 248,  name: 'Gale-Force Scramble',  mode: 'gusts',     goal: 9,  time: 30, pearls: 50, tokens: 4, xp: 115, cos: { cat: 'hat', id: 'ramen' },   col: '#cdb4db' },
  { id: 'totem_peaks',     idx: 4, biome: 'peaks',     x: 268,  z: -232, name: 'Frost-Boulder Dodge',  mode: 'boulders',  goal: 10, time: 30, pearls: 60, tokens: 5, xp: 135, cos: { cat: 'hat', id: 'ufo' },     col: '#72efdd' },
  { id: 'totem_boardwalk', idx: 5, biome: 'boardwalk', x: 304,  z: 162,  name: 'Disco Spotlight Groove', mode: 'spotlight', goal: 10, time: 28, pearls: 70, tokens: 6, xp: 150, cos: { cat: 'hat', id: 'disco' },   col: '#ffd166' }
];

function makeTotemMesh(colHex) {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#efe6dd', roughness: 0.72 });
  const gemMat = new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.30, roughness: 0.36 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.30, metalness: 0.45 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.75, 8), baseMat);
  ped.position.y = 0.38;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.85, 8), baseMat);
  col.position.y = 1.62;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.10, 8, 16), goldMat);
  trim.rotation.x = Math.PI / 2; trim.position.y = 2.48;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), gemMat);
  gem.scale.set(0.85, 1.35, 0.85); gem.position.y = 3.25;
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 8, 24), goldMat);
  halo.position.y = 3.25;
  g.add(ped, col, trim, gem, halo);
  g.userData = { gem, halo, gemMat };
  return g;
}

function createArenaVisuals(root) {
  const ringGeo = new THREE.TorusGeometry(1, 0.024, 8, 36);
  ringGeo.rotateX(Math.PI / 2);
  const makeRing = (col) => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }));
    m.visible = false; root.add(m); return m;
  };
  const targetBeacon = makeRing('#ffd166');
  const meadowWave = makeRing('#ff4d88');
  const chimeWave = makeRing('#c77dff');
  const trialWaveA = makeRing('#ff4d88');
  const trialWaveB = makeRing('#00f5d4');
  const spotlightRing = makeRing('#ffe66d');

  // Sweeping laser bar (used on Lagoon Hoops & Forest Over-Under Totem)
  const sweepBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 9.5, 10).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#00f5d4' })
  );
  sweepBar.visible = false; root.add(sweepBar);

  // Hoop Sweeper Bars (2 bars for Lagoon hoops #2 and #4)
  const hoopBars = [0, 1].map(() => {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 5.2, 8).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff4d88' })
    );
    b.visible = false; root.add(b); return b;
  });

  // 3 Lagoon Reef Urchin Mines + 3 Marsh Slime Geysers
  const mines = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.72, 0),
      new THREE.MeshStandardMaterial({ color: '#7209b7', emissive: '#f72585', emissiveIntensity: 0.28, roughness: 0.44 })
    );
    m.visible = false; root.add(m); return m;
  });
  const geysers = [
    { x: -22, z: 68 }, { x: -16, z: 74 }, { x: -6, z: 69 }
  ].map(pos => {
    const ring = makeRing('#80ffdb');
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 1.15, 4.2, 10),
      new THREE.MeshStandardMaterial({ color: '#80ffdb', emissive: '#00f5d4', emissiveIntensity: 0.28, roughness: 0.40, transparent: true, opacity: 0.76 })
    );
    col.visible = false; root.add(col);
    return { ...pos, ring, col, phase: Math.random() * TAU };
  });

  // Shared Trial Orbs / Boulders / Runaway Sprite
  const orbs = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshBasicMaterial({ color: '#ffe66d' })
    );
    m.visible = false; root.add(m);
    return { x: 0, z: 0, vx: 0, vz: 0, active: false, mesh: m };
  });
  const boulders = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({ color: '#caf0f8', emissive: '#48bfe3', emissiveIntensity: 0.18, roughness: 0.46 })
    );
    m.visible = false; root.add(m);
    return { x: 0, z: 0, vx: 0, vz: 0, active: false, mesh: m };
  });
  const wisp = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.72, 1),
    new THREE.MeshBasicMaterial({ color: '#ffd166' })
  );
  wisp.visible = false; root.add(wisp);

  // Puddles (#2) Aerial Dew-Hoops + Jiggly (#5) Spore-Bounce Chain
  const puddlesHoopGeo = new THREE.TorusGeometry(2.15, 0.16, 10, 28);
  const puddlesHoops = [
    { x: -89, z: 8, h: 4.3 }, { x: -96.5, z: 12, h: 5.1 }, { x: -104, z: 16, h: 4.3 }
  ].map(def => {
    const mesh = new THREE.Mesh(
      puddlesHoopGeo,
      new THREE.MeshStandardMaterial({ color: '#72efdd', emissive: '#00b4d8', emissiveIntensity: 0.28, roughness: 0.38 })
    );
    mesh.visible = false; root.add(mesh);
    return { ...def, lit: false, mesh };
  });

  const jigglyRingGeo = new THREE.TorusGeometry(2.6, 0.12, 8, 28);
  jigglyRingGeo.rotateX(Math.PI / 2);
  const jigglyPads = [
    { x: 8, z: 64 }, { x: 15, z: 70, spore: true }, { x: 20, z: 76 }, { x: 29, z: 82 }
  ].map(def => {
    const ring = new THREE.Mesh(jigglyRingGeo, new THREE.MeshBasicMaterial({ color: '#c77dff' }));
    ring.visible = false; root.add(ring);
    let capMesh = null;
    if (def.spore) {
      capMesh = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.9, 0.9, 12), new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.55 }));
      stem.position.y = 0.25;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.5, 0.55, 16), new THREE.MeshStandardMaterial({ color: '#ff9f1c', emissive: '#ffd166', emissiveIntensity: 0.26, roughness: 0.36 }));
      cap.position.y = 0.75;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.12, 8, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffe97f', emissive: '#ff9f1c', emissiveIntensity: 0.28, roughness: 0.36 }));
      rim.position.y = 0.88;
      capMesh.add(stem, cap, rim);
      root.add(capMesh);
    }
    return { ...def, lit: false, ring, capMesh };
  });
  const jigglyWave = makeRing('#ff9f1c');

  // Gummy (#3) Heart Lake Lily Rings + Whirlpool Spinners; Fizz (#6) Echo Bubbles
  const gummyRingGeo = new THREE.TorusGeometry(2.1, 0.16, 10, 28).rotateX(Math.PI / 2);
  const gummyRings = [
    { x: -80.5, z: -42 }, { x: -92, z: -30.5 }, { x: -103.5, z: -42 }, { x: -92, z: -53.5 }
  ].map(def => {
    const mesh = new THREE.Mesh(
      gummyRingGeo,
      new THREE.MeshStandardMaterial({ color: '#c77dff', emissive: '#7b2cbf', emissiveIntensity: 0.28, roughness: 0.38 })
    );
    mesh.visible = false; root.add(mesh);
    return { ...def, lit: false, mesh };
  });
  const gummySpinners = [0, 1].map(() => {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({ color: '#48bfe3', emissive: '#00f5d4', emissiveIntensity: 0.30, roughness: 0.40 })
    );
    mesh.visible = false; root.add(mesh);
    return mesh;
  });
  const fizzOrbs = [0, 1, 2].map(idx => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#72efdd', emissive: '#ff70a6', emissiveIntensity: 0.22, roughness: 0.36, transparent: true, opacity: 0.74 })
    );
    mesh.visible = false; root.add(mesh);
    return { idx, pop: false, x: -46, z: 94, mesh };
  });
  const fizzWave = makeRing('#ff70a6');

  return {
    targetBeacon, meadowWave, chimeWave, trialWaveA, trialWaveB, spotlightRing,
    sweepBar, hoopBars, mines, geysers, orbs, boulders, wisp,
    puddlesHoops, jigglyPads, jigglyWave, gummyRings, gummySpinners, fizzOrbs, fizzWave
  };
}

function checkRingHit(P, cx, cz, groundY, r, prevR) {
  if ((P.iFrames || 0) > 0) return false;
  const d = dist2(P.x, P.z, cx, cz);
  const crossed = (d >= Math.min(prevR, r) - 0.55 && d <= Math.max(prevR, r) + 0.55);
  return crossed && P.y < groundY + 0.95;
}

function bumpPlayer(app, srcX, srcZ, msg = null) {
  const { P } = app;
  if ((P.iFrames || 0) > 0) return;
  P.iFrames = 1.05;
  const a = Math.atan2(P.z - srcZ, P.x - srcX);
  P.vx = Math.cos(a) * 14; P.vz = Math.sin(a) * 14; P.vy = 6.8; P.grounded = false;
  SFX.bump();
  if (msg) app.Quests?.pushToast?.(msg.title, msg.sub, '#ff5c8a', 2.0);
}

// ---------------------------------------------------------------------------
// UPGRADED CAMPAIGN MISSION MECHANICS
// ---------------------------------------------------------------------------
function stepMeadowRingChallenge(st, vis, dt, t, app) {
  const { G, P, World } = app;
  if (G.squishies[1] || !World.ring?.length) {
    vis.meadowWave.visible = false;
    if (st.beaconOwner === 'meadow') vis.targetBeacon.visible = false;
    return;
  }
  const near = dist2(P.x, P.z, -72, -12) < 28;
  if (!near) { vis.meadowWave.visible = false; return; }
  const nextIdx = World.ring.findIndex(p => !p.lit);
  if (nextIdx >= 0) {
    const pad = World.ring[nextIdx];
    st.beaconOwner = 'meadow';
    vis.targetBeacon.visible = true;
    vis.targetBeacon.position.set(pad.x, app.terrainY(pad.x, pad.z) + 0.45 + Math.sin(t * 6) * 0.15, pad.z);
    vis.targetBeacon.scale.setScalar(1.9 + Math.sin(t * 8) * 0.22);
    vis.targetBeacon.material.color.set(pad.col);
    if (dist2(P.x, P.z, pad.x, pad.z) < 2.85) {
      pad.lit = true; pad.mesh.material.color.set(pad.col); pad.mesh.material.emissiveIntensity = 0.32;
      st.meadowDecay = G.cozy ? 9.5 : 6.8;
      SFX.pearl(nextIdx); burst3D(pad.x, app.terrainY(pad.x, pad.z) + 0.7, pad.z, pad.col, 14);
      if (World.ring.every(p => p.lit)) { vis.meadowWave.visible = vis.targetBeacon.visible = false; rescueSquishy(1, app); return; }
    }
  }
  // Decay timer if mid-combo so you keep moving!
  const litCount = World.ring.filter(p => p.lit).length;
  if (litCount > 0 && litCount < 5) {
    st.meadowDecay -= dt;
    if (st.meadowDecay <= 0) {
      World.ring.forEach(p => { p.lit = false; p.mesh.material.color.set('#f4ecf7'); p.mesh.material.emissiveIntensity = 0.06; });
      SFX.bump();
      app.Quests?.pushToast?.('Petal Combo Faded!', 'Step on each glowing Target Petal before the rhythm fades!', '#ff9ebb', 2.4);
    }
  }
  // Expanding Jump-Over Shockwave Ring from (-72, -12)
  const spd = G.cozy ? 4.4 : 6.0;
  const prevR = st.meadowWaveR;
  st.meadowWaveR = (st.meadowWaveR + spd * dt) % 12.5;
  const gy = app.terrainY(-72, -12);
  vis.meadowWave.visible = true;
  vis.meadowWave.position.set(-72, gy + 0.42, -12);
  vis.meadowWave.scale.setScalar(Math.max(0.4, st.meadowWaveR));
  vis.meadowWave.material.opacity = clamp(1 - st.meadowWaveR / 12.5, 0.15, 0.92);
  if (st.meadowWaveR > prevR && checkRingHit(P, -72, -12, gy, st.meadowWaveR, prevR)) {
    bumpPlayer(app, -72, -12, { title: 'Jump the Shockwave!', sub: 'Press [Space] to hop over the Blossom Pulse!' });
  }
}

function stepStarlaSpeedRings(st, dt, app) {
  const { G, P, World } = app;
  if (G.squishies[8] || !World.rings?.length) { st.starlaTimer = 0; return; }
  if ((G.sqStage[8] || 0) >= 2) {
    st.starlaTimer = 0;
    World.rings.forEach(r => { r.lit = true; r.mesh.material.emissive.set('#00f5d4'); r.mesh.material.emissiveIntensity = 0.34; });
    return;
  }
  if ((G.sqStage[8] || 0) === 0 && st.starlaTimer <= 0 && World.rings.some(r => r.lit)) {
    World.rings.forEach(r => { r.lit = false; });
  }
  if (st.starlaTimer > 0) {
    st.starlaTimer -= dt;
    if (st.starlaTimer <= 0) {
      World.rings.forEach(r => { r.lit = false; r.mesh.material.emissive.set('#ff9f1c'); r.mesh.material.emissiveIntensity = 0.20; });
      G.sqStage[8] = 0;
      SFX.bump();
      app.Quests?.pushToast?.('Speed Chain Cooled!', 'Boost through all 3 Ocean Speed Rings in one run!', '#9bf6ff', 2.6);
      return;
    }
  }
  World.rings.forEach((r, i) => {
    r.mesh.material.emissive.set(r.lit ? '#00f5d4' : '#ff9f1c');
    r.mesh.material.emissiveIntensity = r.lit ? 0.34 : 0.20;
    if (r.lit || dist2(P.x, P.z, r.x, r.z) >= 3.6) return;
    r.lit = true;
    if (st.starlaTimer <= 0) st.starlaTimer = G.cozy ? 22 : 16;
    SFX.pearl(i);
    burst3D(r.x, WATER_Y + 1.4, r.z, '#00f5d4', 14);
    const litN = World.rings.filter(x => x.lit).length;
    if (litN === 1 && (G.sqStage[8] || 0) < 1) app.Quests?.advanceRescueStage?.(8, app, 1);
    if (litN >= World.rings.length) {
      st.starlaTimer = 0;
      app.Quests?.advanceRescueStage?.(8, app, 2);
      SFX.fanfare();
      app.Quests?.pushToast?.('Lagoon Rings Charged!', 'Swim up to Starla (#8) at (126, 18) to rescue her!', '#a0c4ff', 3.4);
    }
  });
}

function stepLagoonChallenges(st, vis, dt, t, app) {
  const { G, P, World } = app;
  // 1. Reef Urchin Mines patrolling the Speed Ring channel (until Starla #8 rescued)
  const showMines = !G.squishies[8] && dist2(P.x, P.z, 105, 10) < 38;
  const mineAnchors = [[99, 7], [109, 12], [119, 17]];
  vis.mines.forEach((m, i) => {
    m.visible = showMines;
    if (!showMines) return;
    const [ax, az] = mineAnchors[i];
    const off = Math.sin(t * (1.8 + i * 0.35) + i * 2.1) * 4.2;
    const mx = ax - off * 0.38, mz = az + off * 0.92;
    m.position.set(mx, WATER_Y + 0.55 + Math.sin(t * 4 + i) * 0.18, mz);
    m.rotation.y = t * 2.4;
    if (P.slideT <= 0 && dist2(P.x, P.z, mx, mz) < 1.65) {
      bumpPlayer(app, mx, mz, { title: 'Fizzy Reef Urchin!', sub: 'Steer around or Aqua-Dash [Shift] through!' });
    }
  });
  stepStarlaSpeedRings(st, dt, app);

  // 2. Elevated / Moving Hoops + Sweeping Slide-Under Bars (Twinkle #9)
  if (G.squishies[9] || !World.hoops?.length) {
    vis.hoopBars.forEach(b => { b.visible = false; });
    return;
  }
  const nearHoops = dist2(P.x, P.z, 96, 42) < 42;
  World.hoops.forEach((h, i) => {
    if (h.ox === undefined) { h.ox = h.x; h.oz = h.z; }
    if (!nearHoops) return;
    // Hoops 1 & 3 bob higher & sway sideways -> Jump through!
    const sway = (i === 1 || i === 3) ? Math.sin(t * 2.1 + i) * 2.4 : 0;
    const lift = (i === 1 || i === 3) ? 2.75 + Math.sin(t * 2.8 + i) * 0.55 : 1.65;
    h.x = h.ox + sway * 0.6;
    h.z = h.oz - sway * 0.6;
    const hy = app.terrainY(h.x, h.z) + lift;
    h.mesh.position.set(h.x, hy, h.z);
    if (!h.lit && dist2(P.x, P.z, h.x, h.z) < 3.2 && Math.abs((P.y + 0.9) - hy) < 2.25 && (h.start || app.hoopTimer > 0)) {
      if (h.start) app.hoopTimer = G.cozy ? 28 : 22;
      h.lit = true; h.mesh.material.color.set('#72efdd'); SFX.pearl(i);
      burst3D(h.x, hy, h.z, '#ffd166', 14);
      if (World.hoops.every(hp => hp.lit)) {
        World.hoops.forEach(hp => { hp.mesh.visible = false; });
        vis.hoopBars.forEach(b => { b.visible = false; });
        rescueSquishy(9, app);
      }
    }
  });
  // Sweeper bars in front of hoops #2 and #4 — Slide [Shift] under or Jump over!
  const barPairs = [[1, World.hoops[2]], [0, World.hoops[4]]];
  barPairs.forEach(([bi, h], idx) => {
    const bar = vis.hoopBars[bi];
    bar.visible = nearHoops && Boolean(h && !h.lit);
    if (!bar.visible) return;
    const by = app.terrainY(h.ox, h.oz) + 1.35;
    const sweep = Math.sin(t * 2.8 + idx * 1.9) * 2.2;
    const bx = h.ox + sweep * 0.5, bz = h.oz - sweep * 0.5;
    bar.position.set(bx, by, bz);
    bar.rotation.y = 0.78;
    const crouching = P.slideT > 0;
    const jumpedOver = P.y > app.terrainY(bx, bz) + 1.75;
    if (!crouching && !jumpedOver && dist2(P.x, P.z, bx, bz) < 2.3) {
      bumpPlayer(app, bx, bz, { title: 'Sweeper Beam!', sub: 'Glitter-Slide [Shift] under or Jump [Space] over!' });
    }
  });
}

function stepMarshTadpolesChallenge(st, vis, dt, t, app) {
  const { G, P, World } = app;
  const active = !G.squishies[4] && World.tads?.length > 0 && dist2(P.x, P.z, -14, 72) < 42;
  vis.geysers.forEach((gy, i) => {
    if (!active) { gy.ring.visible = gy.col.visible = false; return; }
    const cyc = (t * 0.75 + i * 0.33) % 1;
    const groundY = Math.max(app.terrainY(gy.x, gy.z), WATER_Y);
    const erupting = cyc > 0.62;
    gy.ring.visible = true;
    gy.ring.position.set(gy.x, groundY + 0.18, gy.z);
    gy.ring.scale.setScalar(erupting ? 1.85 : 0.8 + (cyc / 0.62) * 1.05);
    gy.ring.material.color.set(erupting ? '#ff4d88' : '#80ffdb');
    gy.col.visible = erupting;
    if (erupting) {
      gy.col.position.set(gy.x, groundY + 1.9, gy.z);
      if (dist2(P.x, P.z, gy.x, gy.z) < 2.05 && P.y < groundY + 3.6) {
        P.vy = 18; P.grounded = false; SFX.boing(0.85);
        // Scatter one following tadpole back to its pond spot!
        const follower = World.tads.find(td => td.follow && !td.home);
        if (follower && !G.cozy) {
          follower.follow = false;
          follower.x = follower.ox ?? follower.x; follower.z = follower.oz ?? follower.z;
          app.Quests?.pushToast?.('Slime Geyser Splash!', 'A Glow-Tadpole hopped back! Weave around erupting geysers!', '#80ffdb', 2.4);
        }
      }
    }
  });
  if (!active) return;
  let followIdx = 0;
  World.tads.forEach(td => {
    if (td.ox === undefined) { td.ox = td.x; td.oz = td.z; }
    if (td.home) return;
    if (!td.follow) {
      const d = dist2(P.x, P.z, td.x, td.z);
      const lunging = P.slideT > 0 || P.singT > 0 || !P.grounded;
      if (d < 4.0 && lunging) {
        td.follow = true; SFX.boing(1.35); burst3D(td.x, P.y + 0.5, td.z, td.col, 12);
        app.Quests?.pushToast?.('Glow-Tadpole Charmed!', 'Lead it past the Slime Geysers to Pip (-12, 60)!', td.col, 2.2);
      } else if (d < 5.6 && !lunging) {
        // Skittish dart away if player just walks slowly at it!
        const away = Math.atan2(td.z - P.z, td.x - P.x);
        td.x = lerp(td.x, clamp(td.x + Math.cos(away) * 5.5, -42, 24), dt * 3.8);
        td.z = lerp(td.z, clamp(td.z + Math.sin(away) * 5.5, 52, 96), dt * 3.8);
        const ty = Math.max(app.terrainY(td.x, td.z), WATER_Y) + 0.7 + Math.abs(Math.sin(t * 9)) * 0.35;
        td.mesh.position.set(td.x, ty, td.z);
        td.mesh.rotation.y = Math.PI / 2 - away;
        if ((st.tadHintCd || 0) <= 0) {
          st.tadHintCd = 4.5;
          app.Quests?.pushToast?.('Skittish Glow-Tadpole!', 'Use Glitter-Slide [Shift], Jump-Pounce, or Sing [E] to catch it!', '#80ffdb', 2.6);
        }
      }
      return;
    }
    followIdx++;
    td.x = lerp(td.x, P.x - Math.cos(P.ang) * (2.5 * followIdx), dt * 5.2);
    td.z = lerp(td.z, P.z - Math.sin(P.ang) * (2.5 * followIdx), dt * 5.2);
    td.mesh.position.set(td.x, Math.max(app.terrainY(td.x, td.z), WATER_Y) + 0.7, td.z);
    if (dist2(td.x, td.z, -12, 60) < 6.5) {
      td.home = true; td.follow = false; burst3D(td.x, P.y + 0.8, td.z, '#95f2d9', 14); SFX.pearl(followIdx + 2);
    }
  });
  if (st.tadHintCd > 0) st.tadHintCd -= dt;
  if (World.tads.every(td => td.home)) rescueSquishy(4, app);
}

function stepClamsAndChimes(st, vis, dt, t, app) {
  const { G, P, World } = app;
  // Rhythmic Clamshells (Sunny-Bun #7): pulse open (golden) vs snapped shut (crimson)
  if (!G.squishies[7] && World.clams?.length) {
    World.clams.forEach((c, idx) => {
      if (c.open) { c.vulnerable = true; c.mesh.scale.setScalar(1); return; }
      const phase = ((t * 0.52 + idx * 0.37) % 1);
      c.vulnerable = phase < 0.62;
      c.mesh.material.emissive.set(c.vulnerable ? '#ffd166' : '#ff2e63');
      c.mesh.material.emissiveIntensity = c.vulnerable ? 0.32 : 0.16;
      c.mesh.scale.set(1, c.vulnerable ? 1.14 : 0.82, 1);
    });
  }
  // Cavern Chime Echo Sequence + Shockwave Ring (Glimmer #10)
  if (G.squishies[10] || !World.chimes?.length) {
    vis.chimeWave.visible = false;
    if (st.beaconOwner === 'chimes') vis.targetBeacon.visible = false;
    return;
  }
  const near = dist2(P.x, P.z, -40, -71) < 28;
  if (!near) { vis.chimeWave.visible = false; return; }
  const nextChime = World.chimes.findIndex(c => !c.lit);
  if (nextChime >= 0) {
    const ch = World.chimes[nextChime];
    st.beaconOwner = 'chimes';
    vis.targetBeacon.visible = true;
    vis.targetBeacon.position.set(ch.x, ch.baseY - 1.5 + Math.sin(t * 6) * 0.18, ch.z);
    vis.targetBeacon.scale.setScalar(1.85 + Math.sin(t * 7) * 0.2);
    vis.targetBeacon.material.color.set(ch.col);
  }
  const prevR = st.chimeWaveR;
  st.chimeWaveR = (st.chimeWaveR + (G.cozy ? 4.2 : 5.6) * dt) % 13.0;
  const gy = app.terrainY(-40, -71);
  vis.chimeWave.visible = true;
  vis.chimeWave.position.set(-40, gy + 0.45, -71);
  vis.chimeWave.scale.setScalar(Math.max(0.4, st.chimeWaveR));
  vis.chimeWave.material.opacity = clamp(1 - st.chimeWaveR / 13.0, 0.15, 0.9);
  if (st.chimeWaveR > prevR && checkRingHit(P, -40, -71, gy, st.chimeWaveR, prevR)) {
    bumpPlayer(app, -40, -71, { title: 'Prism Resonance Wave!', sub: 'Jump [Space] over the crystal pulse!' });
  }
}

// ---------------------------------------------------------------------------
// ACTIVE STORY WISP TRIALS & 6 BIOME GUARDIAN TOTEM TRIALS
// ---------------------------------------------------------------------------
function spawnTrialOrbs(trial, vis, app) {
  vis.orbs.forEach((o, i) => {
    o.active = true;
    const a = (i / vis.orbs.length) * TAU + Math.random() * 0.5;
    const r = 4.0 + Math.random() * 5.2;
    o.x = trial.cx + Math.cos(a) * r;
    o.z = trial.cz + Math.sin(a) * r;
    o.mesh.visible = true;
    o.mesh.position.set(o.x, app.surfaceY(o.x, o.z) + 1.1, o.z);
  });
}

function hideTrialProps(vis) {
  vis.trialWaveA.visible = vis.trialWaveB.visible = vis.spotlightRing.visible = false;
  vis.sweepBar.visible = vis.wisp.visible = false;
  vis.orbs.forEach(o => { o.active = false; o.mesh.visible = false; });
  vis.boulders.forEach(b => { b.active = false; b.mesh.visible = false; });
}

function finishActiveTrial(st, vis, app, won) {
  const tr = st.trial;
  st.trial = null;
  hideTrialProps(vis);
  if (!won) {
    SFX.bump();
    app.Quests?.pushToast?.(`${tr.name} Time Up!`, 'Walk up and press [Space / A] to try again!', '#ff5c8a', 3.0);
    return;
  }
  SFX.fanfare();
  app.Juice?.celebrationShower?.(app.P.x, app.P.y + 1.2, app.P.z, '#ffd166');
  if (tr.kind === 'story') {
    app.G.storyStep[tr.sqIndex] = 2;
    app.Quests?.pushToast?.('Story Memory Captured!', `Return to ${tr.sqName} in Spa Town!`, '#ffd166', 3.6);
    app.saveGame();
    return;
  }
  const def = tr.def;
  const firstClear = !app.G.totemsCleared?.[def.idx];
  if (app.G.totemsCleared) app.G.totemsCleared[def.idx] = true;
  const pGain = firstClear ? def.pearls : Math.round(def.pearls * 0.4);
  const tGain = firstClear ? def.tokens : 1;
  app.G.pearls += pGain;
  app.G.tokens = (app.G.tokens || 0) + tGain;
  app.Quests?.awardXp?.(firstClear ? def.xp : 35, 'totem');
  let unlockTxt = `+${pGain} Pearls, +${tGain} Tokens!`;
  if (firstClear && def.cos && !app.G.owned[def.cos.cat].includes(def.cos.id)) {
    app.G.owned[def.cos.cat].push(def.cos.id);
    const item = COSMETICS[def.cos.cat]?.find(x => x.id === def.cos.id);
    unlockTxt = `Unlocked ${item?.name || def.cos.id} + ${pGain} Pearls!`;
  }
  app.Quests?.pushToast?.(`TOTEM CONQUERED: ${def.name}!`, unlockTxt, '#80ffdb', 4.4);
  app.saveGame();
}

function stepChaseMode(tr, vis, dt, t, app) {
  const { P } = app;
  vis.wisp.visible = true;
  const d = dist2(P.x, P.z, tr.wx, tr.wz);
  if (d < 7.5) {
    const flee = Math.atan2(tr.wz - P.z, tr.wx - P.x) + Math.sin(t * 4.5) * 0.85;
    tr.wx += Math.cos(flee) * 14.5 * dt;
    tr.wz += Math.sin(flee) * 14.5 * dt;
  } else {
    const orbit = t * 1.8;
    tr.wx = lerp(tr.wx, tr.cx + Math.cos(orbit) * 6.5, dt * 2.2);
    tr.wz = lerp(tr.wz, tr.cz + Math.sin(orbit) * 6.5, dt * 2.2);
  }
  const distC = dist2(tr.wx, tr.wz, tr.cx, tr.cz);
  if (distC > 11.0) {
    const a = Math.atan2(tr.wz - tr.cz, tr.wx - tr.cx);
    tr.wx = tr.cx + Math.cos(a) * 10.5; tr.wz = tr.cz + Math.sin(a) * 10.5;
  }
  const wy = Math.max(app.surfaceY(tr.wx, tr.wz), WATER_Y) + 1.15 + Math.abs(Math.sin(t * 7)) * 0.55;
  vis.wisp.position.set(tr.wx, wy, tr.wz);
  vis.wisp.rotation.y = t * 4.5;
  if ((tr.hitCd || 0) > 0) tr.hitCd -= dt;
  if ((tr.hitCd || 0) <= 0 && dist2(P.x, P.z, tr.wx, tr.wz) < 2.55) {
    tr.score++; tr.hitCd = 0.85;
    SFX.pearl(tr.score * 2); burst3D(tr.wx, wy, tr.wz, '#ffd166', 16);
    const jumpAng = Math.random() * TAU;
    tr.wx = tr.cx + Math.cos(jumpAng) * 8.5; tr.wz = tr.cz + Math.sin(jumpAng) * 8.5;
  }
}

function stepOrbCollectAndHazards(tr, vis, dt, t, app) {
  const { G, P } = app;
  const gy = app.surfaceY(tr.cx, tr.cz);
  // Collect orbs (except spotlight mode which scores by staying in the spotlight!)
  if (tr.mode !== 'spotlight') {
    vis.orbs.forEach(o => {
      if (!o.active) return;
      const oy = Math.max(app.surfaceY(o.x, o.z), WATER_Y) + 1.1 + Math.sin(t * 5 + o.x) * 0.22;
      o.mesh.position.set(o.x, oy, o.z);
      o.mesh.rotation.y = t * 3.2;
      if (dist2(P.x, P.z, o.x, o.z) < 2.35 && Math.abs((P.y + 0.8) - oy) < 2.4) {
        o.active = false; o.mesh.visible = false;
        tr.score++; SFX.pearl(tr.score); burst3D(o.x, oy, o.z, '#ffe66d', 12);
      }
    });
    if (vis.orbs.every(o => !o.active) && tr.score < tr.goal) spawnTrialOrbs(tr, vis, app);
  }

  // Mode-specific 3D hazards!
  if (tr.mode === 'rings' || tr.mode === 'overunder' || tr.mode === 'spotlight') {
    const spd = (G.cozy ? 5.2 : 7.0) + tr.score * 0.22;
    const prevA = tr.rA;
    tr.rA = (tr.rA + spd * dt) % 12.0;
    vis.trialWaveA.visible = true;
    vis.trialWaveA.position.set(tr.cx, gy + 0.42, tr.cz);
    vis.trialWaveA.scale.setScalar(Math.max(0.4, tr.rA));
    if (tr.rA > prevA && checkRingHit(P, tr.cx, tr.cz, gy, tr.rA, prevA)) {
      bumpPlayer(app, tr.cx, tr.cz, { title: 'Jump-Rope Ring!', sub: 'Jump [Space] cleanly over the ring!' });
    }
    if (tr.mode === 'rings') {
      const prevB = tr.rB;
      tr.rB = (tr.rB + spd * dt) % 12.0;
      vis.trialWaveB.visible = true;
      vis.trialWaveB.position.set(tr.cx, gy + 0.42, tr.cz);
      vis.trialWaveB.scale.setScalar(Math.max(0.4, tr.rB));
      if (tr.rB > prevB && checkRingHit(P, tr.cx, tr.cz, gy, tr.rB, prevB)) bumpPlayer(app, tr.cx, tr.cz);
    }
  }
  if (tr.mode === 'overunder') {
    vis.sweepBar.visible = true;
    const ang = t * (G.cozy ? 1.55 : 2.15);
    vis.sweepBar.position.set(tr.cx, gy + 1.38, tr.cz);
    vis.sweepBar.rotation.y = ang;
    // Distance from player to rotating 9.5m line segment
    const dx = P.x - tr.cx, dz = P.z - tr.cz;
    const along = dx * Math.cos(ang) - dz * Math.sin(ang);
    const perp = Math.abs(dx * Math.sin(ang) + dz * Math.cos(ang));
    if (Math.abs(along) < 4.8 && perp < 0.85 && P.slideT <= 0 && P.y < gy + 1.75) {
      bumpPlayer(app, tr.cx, tr.cz, { title: 'Sweeper Beam!', sub: 'Slide [Shift] underneath the cyan beam!' });
    }
  }
  if (tr.mode === 'gusts') {
    const gust = Math.sin(t * 1.9);
    if (Math.abs(gust) > 0.55 && P.slideT <= 0) {
      const push = (G.cozy ? 6.5 : 9.8) * Math.sign(gust);
      P.x += push * dt; P.z += push * 0.45 * dt;
    }
  }
  if (tr.mode === 'boulders') {
    vis.boulders.forEach((b, i) => {
      if (!b.active) {
        const a = (i / 4) * TAU + t * 0.7;
        b.x = tr.cx + Math.cos(a) * 11.5; b.z = tr.cz + Math.sin(a) * 11.5;
        const ta = Math.atan2(P.z - b.z, P.x - b.x);
        const sp = G.cozy ? 7.5 : 10.5;
        b.vx = Math.cos(ta) * sp; b.vz = Math.sin(ta) * sp;
        b.active = true; b.mesh.visible = true;
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      const by = app.surfaceY(b.x, b.z) + 0.95;
      b.mesh.position.set(b.x, by, b.z);
      b.mesh.rotation.x += dt * 5; b.mesh.rotation.z += dt * 4;
      if (dist2(P.x, P.z, b.x, b.z) < 1.75 && P.y < by + 0.9 && P.slideT <= 0) {
        bumpPlayer(app, b.x, b.z, { title: 'Frost Boulder!', sub: 'Dodge or Jump over rolling boulders!' });
      }
      if (dist2(b.x, b.z, tr.cx, tr.cz) > 13.5) b.active = false;
    });
  }
  if (tr.mode === 'spotlight') {
    const sx = tr.cx + Math.cos(t * 1.15) * 5.2 + Math.sin(t * 2.1) * 1.8;
    const sz = tr.cz + Math.sin(t * 1.35) * 5.2;
    vis.spotlightRing.visible = true;
    vis.spotlightRing.position.set(sx, app.surfaceY(sx, sz) + 0.25, sz);
    vis.spotlightRing.scale.setScalar(2.65);
    if (dist2(P.x, P.z, sx, sz) < 2.85) {
      tr.spotAcc = (tr.spotAcc || 0) + dt * 1.15;
      if (tr.spotAcc >= 1.0) {
        tr.spotAcc -= 1.0; tr.score++;
        SFX.pearl(tr.score); burst3D(sx, P.y + 0.8, sz, '#ffd166', 10);
      }
    }
  }
}

function stepPuddlesBounceChallenge(st, vis, dt, t, app) {
  const { G, P } = app;
  const hide = G.squishies[2] || (G.sqStage[2] || 0) >= 1 || dist2(P.x, P.z, -96.5, 12) > 58;
  if (hide) {
    vis.puddlesHoops.forEach(h => { h.mesh.visible = false; if ((G.sqStage[2] || 0) < 1) h.lit = false; });
    st.puddlesTimer = 0;
    return;
  }
  if (st.puddlesTimer > 0) {
    st.puddlesTimer -= dt;
    if (st.puddlesTimer <= 0) {
      vis.puddlesHoops.forEach(h => { h.lit = false; });
      SFX.bump();
      app.Quests?.pushToast?.('Dew-Hoops Faded!', 'Bounce & thread all 3 Aerial Dew-Hoops before the timer ends!', '#72efdd', 2.6);
      return;
    }
  }
  const yaw = Math.atan2(-15, 8);
  vis.puddlesHoops.forEach((h, i) => {
    const hy = app.terrainY(h.x, h.z) + h.h + Math.sin(t * 2.6 + i) * 0.25;
    h.mesh.visible = true;
    h.mesh.position.set(h.x, hy, h.z);
    h.mesh.rotation.set(0, yaw, 0);
    h.mesh.material.color.set(h.lit ? '#ffd166' : '#72efdd');
    h.mesh.material.emissive.set(h.lit ? '#ff9f1c' : '#00b4d8');
    if (!h.lit && dist2(P.x, P.z, h.x, h.z) < 2.8 && Math.abs((P.y + 0.6) - hy) < 2.5) {
      h.lit = true;
      if (st.puddlesTimer <= 0) st.puddlesTimer = G.cozy ? 24 : 18;
      SFX.pearl(i); burst3D(h.x, hy, h.z, '#ffd166', 14);
      if (vis.puddlesHoops.every(hp => hp.lit)) {
        st.puddlesTimer = 0;
        vis.puddlesHoops.forEach(hp => { hp.mesh.visible = false; });
        app.Quests?.advanceRescueStage?.(2, app, 1);
        SFX.fanfare();
        app.Quests?.pushToast?.('Dew-Hoops Cleared!', 'Leap over to Puddles (#2) at the cliff top!', '#95f2d9', 3.4);
      }
    }
  });
}

function stepJigglyPadsChallenge(st, vis, dt, t, app) {
  const { G, P } = app;
  const hide = G.squishies[5] || (G.sqStage[5] || 0) >= 2 || dist2(P.x, P.z, 19, 74) > 58;
  if (hide) {
    vis.jigglyWave.visible = false;
    vis.jigglyPads.forEach(p => { p.ring.visible = false; if ((G.sqStage[5] || 0) < 1) p.lit = false; });
    st.jigglyTimer = 0;
    return;
  }
  const cy = app.surfaceY(19, 74);
  const spd = G.cozy ? 4.8 : 6.4;
  const prevR = st.jigglyWaveR;
  st.jigglyWaveR = (st.jigglyWaveR + spd * dt) % 22;
  vis.jigglyWave.visible = true;
  vis.jigglyWave.position.set(19, cy + 0.4, 74);
  vis.jigglyWave.scale.setScalar(Math.max(0.5, st.jigglyWaveR));
  vis.jigglyWave.material.opacity = clamp(1 - st.jigglyWaveR / 22, 0.14, 0.9);
  if (st.jigglyWaveR > prevR && checkRingHit(P, 19, 74, cy, st.jigglyWaveR, prevR)) {
    bumpPlayer(app, 19, 74, { title: 'Marsh Spore Pulse!', sub: 'Jump [Space] or bounce between pads over orange waves!' });
  }
  if (st.jigglyTimer > 0) {
    st.jigglyTimer -= dt;
    if (st.jigglyTimer <= 0) {
      vis.jigglyPads.forEach(p => { p.lit = false; });
      SFX.bump();
      app.Quests?.pushToast?.('Spore Chain Reset!', 'Bounce pad-to-pad in gold target order!', '#ffe97f', 2.6);
      return;
    }
  }
  const nextIdx = vis.jigglyPads.findIndex(p => !p.lit);
  vis.jigglyPads.forEach((pad, i) => {
    const py = app.surfaceY(pad.x, pad.z);
    pad.ring.visible = true;
    pad.ring.position.set(pad.x, py + 0.35, pad.z);
    pad.ring.scale.setScalar(i === nextIdx ? 1.06 + Math.sin(t * 7) * 0.08 : 1.0);
    pad.ring.material.color.set(i === nextIdx ? '#ffd166' : (pad.lit ? '#80ffdb' : '#c77dff'));
  });
  if (nextIdx >= 0) {
    const pad = vis.jigglyPads[nextIdx];
    const py = app.surfaceY(pad.x, pad.z);
    if (dist2(P.x, P.z, pad.x, pad.z) < 3.4 && P.y <= py + 2.4) {
      if (st.jigglyTimer <= 0) st.jigglyTimer = G.cozy ? 26 : 20;
      pad.lit = true; SFX.pearl(nextIdx); burst3D(pad.x, py + 0.7, pad.z, '#ffd166', 14);
      const litCount = vis.jigglyPads.filter(p => p.lit).length;
      if (litCount === 2 && (G.sqStage[5] || 0) < 1) app.Quests?.advanceRescueStage?.(5, app, 1);
      if (litCount >= vis.jigglyPads.length) {
        st.jigglyTimer = 0;
        app.Quests?.advanceRescueStage?.(5, app, 2);
        SFX.fanfare();
        app.Quests?.pushToast?.('Spore Chain Complete!', 'Hop over to Jiggly (#5) at (34, 88) to rescue her!', '#ffe97f', 3.4);
        vis.jigglyWave.visible = false;
        vis.jigglyPads.forEach(p => { p.ring.visible = false; });
      }
    }
  }
}

function stepGummyIslandChallenge(st, vis, dt, t, app) {
  const { G, P } = app;
  if (G.squishies[3] || (G.sqStage[3] || 0) >= 1 || dist2(P.x, P.z, -92, -42) > 40) {
    vis.gummyRings.forEach(r => { r.mesh.visible = false; if ((G.sqStage[3] || 0) < 1) r.lit = false; });
    vis.gummySpinners.forEach(s => { s.visible = false; });
    st.gummyTimer = 0;
    return;
  }
  const spinSpd = G.cozy ? 0.95 : 1.35;
  vis.gummySpinners.forEach((s, i) => {
    const a = t * spinSpd + i * Math.PI;
    const sx = -92 + Math.cos(a) * 11.5, sz = -42 + Math.sin(a) * 11.5;
    s.visible = true;
    s.position.set(sx, WATER_Y + 0.55 + Math.sin(t * 4 + i) * 0.16, sz);
    s.rotation.y = t * 2.8;
    if (P.slideT <= 0 && dist2(P.x, P.z, sx, sz) < 1.7 && P.y < WATER_Y + 1.5) {
      bumpPlayer(app, sx, sz, { title: 'Whirlpool Spinner!', sub: 'Aqua-Dash [Shift] or Jump [Space] past the spinners!' });
    }
  });
  if (st.gummyTimer > 0) {
    st.gummyTimer -= dt;
    if (st.gummyTimer <= 0) {
      vis.gummyRings.forEach(r => { r.lit = false; });
      SFX.bump();
      app.Quests?.pushToast?.('Lily Rings Faded!', 'Swim through all 4 glowing Lily Rings before time runs out!', '#d0a9f5', 2.6);
      return;
    }
  }
  vis.gummyRings.forEach((r, i) => {
    const ry = WATER_Y + 0.32 + Math.sin(t * 2.8 + i) * 0.08;
    r.mesh.visible = true;
    r.mesh.position.set(r.x, ry, r.z);
    r.mesh.material.color.set(r.lit ? '#80ffdb' : '#d0a9f5');
    r.mesh.material.emissive.set(r.lit ? '#00f5d4' : '#9d4edd');
    if (r.lit || dist2(P.x, P.z, r.x, r.z) >= 3.0 || Math.abs(P.y - WATER_Y) >= 2.6) return;
    r.lit = true;
    if (st.gummyTimer <= 0) st.gummyTimer = G.cozy ? 26 : 20;
    SFX.pearl(i); burst3D(r.x, ry + 0.3, r.z, '#80ffdb', 14);
    if (vis.gummyRings.every(gr => gr.lit)) {
      st.gummyTimer = 0;
      vis.gummyRings.forEach(gr => { gr.mesh.visible = false; });
      vis.gummySpinners.forEach(s => { s.visible = false; });
      app.Quests?.advanceRescueStage?.(3, app, 1);
      SFX.fanfare();
      app.Quests?.pushToast?.('Heart Lake Cleared!', 'Swim onto Heart Island (-92, -42) to rescue Gummy (#3)!', '#d0a9f5', 3.4);
    }
  });
}

function stepFizzEchoChallenge(st, vis, dt, t, app) {
  const { G, P } = app;
  if (!G.barriers?.marsh) st.fizzCleared = false;
  if (G.squishies[6] || !G.barriers?.marsh || st.fizzCleared || dist2(P.x, P.z, -46, 94) > 38) {
    vis.fizzWave.visible = false;
    vis.fizzOrbs.forEach(o => { o.mesh.visible = false; if (!st.fizzCleared) o.pop = false; });
    st.fizzTimer = 0;
    return;
  }
  const cy = Math.max(app.terrainY(-46, 94), WATER_Y);
  const prevR = st.fizzWaveR;
  st.fizzWaveR = (st.fizzWaveR + (G.cozy ? 4.5 : 6.0) * dt) % 18;
  vis.fizzWave.visible = true;
  vis.fizzWave.position.set(-46, cy + 0.38, 94);
  vis.fizzWave.scale.setScalar(Math.max(0.5, st.fizzWaveR));
  vis.fizzWave.material.opacity = clamp(1 - st.fizzWaveR / 18, 0.15, 0.9);
  if (st.fizzWaveR > prevR && checkRingHit(P, -46, 94, cy, st.fizzWaveR, prevR)) {
    bumpPlayer(app, -46, 94, { title: 'Harmonic Bubble Pulse!', sub: 'Jump [Space] over pink waves while popping Echo Bubbles!' });
  }
  if (st.fizzTimer > 0) {
    st.fizzTimer -= dt;
    if (st.fizzTimer <= 0) {
      vis.fizzOrbs.forEach(o => { o.pop = false; });
      SFX.bump();
      app.Quests?.pushToast?.('Echo Bubbles Reformed!', 'Pop all 3 orbiting Harmonic Echo Bubbles around Fizz!', '#ff70a6', 2.6);
      return;
    }
  }
  vis.fizzOrbs.forEach((orb, i) => {
    if (orb.pop) { orb.mesh.visible = false; return; }
    const a = t * 1.15 + (i * TAU) / 3;
    const ox = -46 + Math.cos(a) * 6.8, oz = 94 + Math.sin(a) * 6.8;
    const oy = cy + 1.15 + Math.sin(t * 3 + i * 2) * 0.25;
    orb.x = ox; orb.z = oz;
    orb.mesh.visible = true; orb.mesh.position.set(ox, oy, oz);
    orb.mesh.scale.setScalar(1 + Math.sin(t * 5 + i) * 0.1);
    const touch = dist2(P.x, P.z, ox, oz) < 2.35 && Math.abs((P.y + 0.6) - oy) < 2.2;
    const waveHit = ((P.singT || 0) > 0.35 && dist2(P.x, P.z, ox, oz) < 7.5) || (P.slamming && dist2(P.x, P.z, ox, oz) < 4.8);
    if (!touch && !waveHit) return;
    orb.pop = true; orb.mesh.visible = false;
    if (st.fizzTimer <= 0) st.fizzTimer = G.cozy ? 26 : 20;
    SFX.pearl(i); burst3D(ox, oy, oz, '#ff70a6', 14);
    if (vis.fizzOrbs.every(o => o.pop)) {
      st.fizzCleared = true; st.fizzTimer = 0; vis.fizzWave.visible = false;
      SFX.fanfare();
      app.Quests?.pushToast?.('Echo Bubbles Popped!', 'Sing [E] or hop to Fizz (#6) at (-46, 94) to rescue him!', '#9bf6ff', 3.4);
    }
  });
}

export function initChallenges(scene, app) {
  const root = new THREE.Group();
  scene.add(root);
  const vis = createArenaVisuals(root);
  const sporePad = vis.jigglyPads.find(p => p.spore);
  if (sporePad?.capMesh) {
    const gy = Math.max(app.terrainY(sporePad.x, sporePad.z), WATER_Y);
    sporePad.capMesh.position.set(sporePad.x, gy, sporePad.z);
    app.Collision?.registerStatic?.({
      kind: 'circle', x: sporePad.x, z: sporePad.z, r: 2.35,
      baseY: gy - 0.2, topY: gy + 0.85,
      jumpable: true, bounceVy: 17.5, camBlock: false, tag: 'spore_pad'
    });
  }
  const totemObjs = TOTEM_DEFS.map(def => {
    const mesh = makeTotemMesh(def.col);
    mesh.position.set(def.x, app.surfaceY(def.x, def.z), def.z);
    root.add(mesh);
    app.Collision?.registerStatic?.({
      kind: 'circle', x: def.x, z: def.z, r: 1.15,
      baseY: mesh.position.y - 0.3, topY: mesh.position.y + 3.2,
      jumpable: true, camBlock: false, tag: 'totem'
    });
    return { def, mesh };
  });
  if (app.World) {
    app.World.reflectionSkipMeshes ??= [];
    app.World.reflectionSkipMeshes.push(root);
  }

  const st = {
    meadowWaveR: 0, meadowDecay: 8, chimeWaveR: 0, beaconOwner: '', tadHintCd: 0, trial: null,
    puddlesTimer: 0, jigglyTimer: 0, jigglyWaveR: 0,
    gummyTimer: 0, starlaTimer: 0, fizzTimer: 0, fizzWaveR: 0, fizzCleared: false
  };

  const api = {
    totems: TOTEM_DEFS,
    get activeHud() {
      const tr = st.trial;
      if (tr) return {
        id: tr.id, name: tr.name, sub: tr.sub,
        remTime: tr.timeLeft, checkpoints: tr.score, total: tr.goal
      };
      if (st.puddlesTimer > 0 && !app.G.squishies[2] && (app.G.sqStage[2] || 0) < 1) {
        return {
          id: 'puddles_hoops', name: 'Meadow Cliff Dew-Hoops', sub: 'Bounce & jump through 3 aerial hoops!',
          remTime: st.puddlesTimer, checkpoints: vis.puddlesHoops.filter(h => h.lit).length, total: 3, noQuit: true
        };
      }
      if (st.jigglyTimer > 0 && !app.G.squishies[5] && (app.G.sqStage[5] || 0) < 2) {
        return {
          id: 'jiggly_pads', name: 'Marsh Spore-Bounce Chain', sub: 'Bounce pad-to-pad & jump orange waves!',
          remTime: st.jigglyTimer, checkpoints: vis.jigglyPads.filter(p => p.lit).length, total: 4, noQuit: true
        };
      }
      if (st.gummyTimer > 0 && !app.G.squishies[3] && (app.G.sqStage[3] || 0) < 1) {
        return {
          id: 'gummy_rings', name: 'Heart Lake Lily Rings', sub: 'Swim through all 4 Lily Rings & dodge spinners!',
          remTime: st.gummyTimer, checkpoints: vis.gummyRings.filter(r => r.lit).length, total: 4, noQuit: true
        };
      }
      if (st.starlaTimer > 0 && !app.G.squishies[8] && (app.G.sqStage[8] || 0) < 2) {
        return {
          id: 'starla_rings', name: 'Lagoon Speed Ring Chain', sub: 'Chain all 3 Ocean Speed Rings in one run!',
          remTime: st.starlaTimer, checkpoints: app.World.rings?.filter(r => r.lit).length || 0, total: 3, noQuit: true
        };
      }
      if (st.fizzTimer > 0 && !app.G.squishies[6] && !st.fizzCleared) {
        return {
          id: 'fizz_echo', name: 'Harmonic Echo Bubbles', sub: 'Pop 3 orbiting Echo Bubbles & jump pink waves!',
          remTime: st.fizzTimer, checkpoints: vis.fizzOrbs.filter(o => o.pop).length, total: 3, noQuit: true
        };
      }
      return null;
    },
    isFizzReady: () => Boolean(st.fizzCleared),
    quitTrial() {
      if (!st.trial) return;
      st.trial = null;
      hideTrialProps(vis);
      SFX.ui(false);
    },
    startStoryTrial(actSt, appRef = app) {
      if (st.trial) return true;
      st.trial = {
        id: `story_${actSt.sqIndex}`, kind: 'story', sqIndex: actSt.sqIndex, sqName: actSt.name,
        name: `${actSt.name}'s Runaway Memory Wisp!`,
        sub: 'Tag the hopping Star-Wisp 3 times!',
        mode: 'chase', cx: actSt.x, cz: actSt.z, wx: actSt.x + 4, wz: actSt.z,
        score: 0, goal: 3, timeLeft: appRef.G.cozy ? 34 : 26, rA: 0, rB: 6
      };
      SFX.glam();
      appRef.Quests?.pushToast?.('Memory Wisp Escaped!', 'Chase & tag the bouncing Star-Wisp 3 times!', '#ffd166', 3.2);
      return true;
    },
    startTotemTrial(def, appRef = app) {
      st.trial = {
        id: def.id, kind: 'totem', def,
        name: `Guardian Trial: ${def.name}`,
        sub: def.mode === 'chase' ? 'Tag the Turbo Sprite!' : (def.mode === 'spotlight' ? 'Stay in the moving Spotlight & jump rings!' : 'Grab Star Orbs & dodge hazards!'),
        mode: def.mode, cx: def.x, cz: def.z, wx: def.x + 5, wz: def.z,
        score: 0, goal: def.goal, timeLeft: appRef.G.cozy ? def.time + 8 : def.time, rA: 0, rB: 6
      };
      hideTrialProps(vis);
      if (def.mode !== 'chase' && def.mode !== 'spotlight') spawnTrialOrbs(st.trial, vis, appRef);
      SFX.fanfare();
      appRef.Quests?.pushToast?.(st.trial.name, st.trial.sub, def.col, 3.2);
      return true;
    },
    getNearbyPrompt(appRef = app) {
      if (st.trial) return null;
      const { P, G } = appRef;
      for (const { def } of totemObjs) {
        const d = dist2(P.x, P.z, def.x, def.z);
        if (d < 5.0) {
          const done = G.totemsCleared?.[def.idx];
          return { text: `${done ? 'Replay' : 'Challenge'} ${def.name} Totem`, key: 'A', x: def.x, y: appRef.surfaceY(def.x, def.z) + 3.6, z: def.z, dist: d, _owner: 'totem' };
        }
      }
      return null;
    },
    interactNearby(appRef = app) {
      if (st.trial) return false;
      const { P } = appRef;
      for (const { def } of totemObjs) {
        if (dist2(P.x, P.z, def.x, def.z) < 5.0) return api.startTotemTrial(def, appRef);
      }
      return false;
    },
    onClamSing(clam, appRef = app) {
      if (clam.vulnerable === false) {
        bumpPlayer(appRef, clam.x, clam.z, { title: 'Clamshell Snapped Shut!', sub: 'Wait for the golden glow when it opens, then Sing [E]!' });
        return false;
      }
      return true;
    },
    onChimeSing(chimeIdx, appRef = app) {
      const nextIdx = appRef.World.chimes.findIndex(c => !c.lit);
      if (chimeIdx !== nextIdx) {
        appRef.World.chimes.forEach(c => { c.lit = false; c.mesh.material.color.set('#5e548e'); c.mesh.material.emissive.set('#18102e'); });
        SFX.bump();
        appRef.Quests?.pushToast?.('Out of Tune!', 'Sing at the Chime with the glowing Target Ring in order (1 → 2 → 3)!', '#c77dff', 2.8);
        return false;
      }
      return true;
    },
    update(dt, t, appRef = app) {
      // Spin totem crystals & color cleared totems mint-gold
      totemObjs.forEach(({ def, mesh }) => {
        const { gem, halo } = mesh.userData;
        gem.rotation.y = t * 1.8 + def.idx;
        gem.position.y = 3.25 + Math.sin(t * 3 + def.idx) * 0.14;
        halo.rotation.x = Math.sin(t * 1.4 + def.idx) * 0.6;
        halo.rotation.y = t * 1.2;
      });
      if (appRef.state !== 'play' || appRef.Dialog) return;
      if (!appRef.G.barriers?.marsh) st.fizzCleared = false;
      stepMeadowRingChallenge(st, vis, dt, t, appRef);
      stepPuddlesBounceChallenge(st, vis, dt, t, appRef);
      stepGummyIslandChallenge(st, vis, dt, t, appRef);
      stepJigglyPadsChallenge(st, vis, dt, t, appRef);
      stepFizzEchoChallenge(st, vis, dt, t, appRef);
      stepLagoonChallenges(st, vis, dt, t, appRef);
      stepMarshTadpolesChallenge(st, vis, dt, t, appRef);
      stepClamsAndChimes(st, vis, dt, t, appRef);

      const tr = st.trial;
      if (!tr) return;
      tr.timeLeft -= dt;
      if (tr.mode === 'chase') stepChaseMode(tr, vis, dt, t, appRef);
      else stepOrbCollectAndHazards(tr, vis, dt, t, appRef);

      if (tr.score >= tr.goal) finishActiveTrial(st, vis, appRef, true);
      else if (tr.timeLeft <= 0) finishActiveTrial(st, vis, appRef, false);
    }
  };

  app.Challenges = api;
  return api;
}
