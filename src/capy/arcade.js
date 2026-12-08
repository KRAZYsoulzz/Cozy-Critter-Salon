// ============================================================================
// LUCK CARNIVAL, SKILL MINI-GAMES, PUZZLES & INTERACTIVE SPA TOYS
// ============================================================================
import * as THREE from 'three';
import {
  TAU, clamp, lerp, dist2, rand, WATER_Y,
  ARCADE_SPOTS, GACHA_ITEMS, SPA_TOY_DEFS
} from './config.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { initArcade3D, SPA_WATER_Y, SPA_RADIUS } from './arcade3d.js';

const WHEEL_SLICES = [
  { label: '25 Pearls',            color: '#ffd166', kind: 'pearls',      val: 25 },
  { label: '2 Star Tokens',        color: '#ff70a6', kind: 'tokens',      val: 2 },
  { label: 'Giant Chonky (60s)',   color: '#ff9ebb', kind: 'giant',       val: 60 },
  { label: '10 Pearls',            color: '#9bf6ff', kind: 'pearls',      val: 10 },
  { label: 'Free Gacha Pull',      color: '#c77dff', kind: 'freeGacha',   val: 1 },
  { label: 'Super-Bounce (60s)',   color: '#80ffdb', kind: 'superBounce', val: 60 },
  { label: '3 Star Tokens',        color: '#ffe066', kind: 'tokens',      val: 3 },
  { label: 'Spa Sparkle Shower',   color: '#ffb3c6', kind: 'shower',      val: 12 },
  { label: '15 Pearls',            color: '#70d6ff', kind: 'pearls',      val: 15 },
  { label: 'Rainbow Jackpot!',     color: '#ff4d88', kind: 'jackpot',     val: 40 }
];

const CLAM_SPEEDS = [1.4, 2.4, 3.4];
const _dummy = new THREE.Object3D();

function pushToast(app, title, subtitle = '', color = '#ff9ebb') {
  if (!Array.isArray(app.ToastQueue)) app.ToastQueue = [];
  app.ToastQueue.push({
    id: `arc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    sub: subtitle,
    subtitle,
    text: subtitle ? `${title}: ${subtitle}` : title,
    color,
    ttl: 3.5
  });
}

function setArcadeCamera(app, pos, look, fovOffset = -6) {
  const safeY = Math.max(pos[1], app.surfaceY(pos[0], pos[2]) + 1.5);
  app.CameraOverride = { pos: [pos[0], safeY, pos[2]], look, fovOffset };
}

function setPrompt(app, text, key, x, y, z, dist) {
  const cur = app.InteractPrompt;
  if (!cur || cur._owner === 'arcade' || dist < (cur.dist ?? 999)) {
    app.InteractPrompt = { text, key, x, y, z, dist, _owner: 'arcade' };
  }
}

function clearArcadePrompt(app) {
  if (app.InteractPrompt?._owner === 'arcade') app.InteractPrompt = null;
}

const COURSE_PROFILES = {
  mg_meadow_dash: {
    rings: 9, sway: 7.5, freq: 1.0, accent: '#ff8fab',
    boostSpd: 31, boostDur: 0.55, aerialOdd: false, liftY: 1.6
  },
  mg_lagoon_surf: {
    rings: 9, sway: 11.5, freq: 1.5, accent: '#48bfe3',
    boostSpd: 32, boostDur: 0.65, aerialOdd: false, liftY: 1.65
  },
  mg_hills_glide: {
    rings: 11, sway: 8.5, freq: 1.25, accent: '#cdb4db',
    boostSpd: 30, boostDur: 0.65, aerialOdd: true, liftY: 1.6, aerialLiftY: 3.0, hopVy: 14.5
  },
  mg_peaks_slide: {
    rings: 11, sway: 9.5, freq: 1.5, accent: '#72efdd',
    boostSpd: 34, boostDur: 0.85, aerialOdd: false, liftY: 1.65
  }
};

function getEffectiveParTimes(mg, courseLen, cozy) {
  const base = Array.isArray(mg.parTimes) && mg.parTimes.length >= 3 ? mg.parTimes : [22, 32, 44];
  const p0 = Math.max(base[0], Math.round(courseLen / 13.0));
  const p1 = Math.max(base[1], Math.round(courseLen / 9.5), p0 + 8);
  const p2 = Math.max(base[2], Math.round(courseLen / 7.0), p1 + 10);
  const mul = cozy ? 1.35 : 1.0;
  return [Math.round(p0 * mul), Math.round(p1 * mul), Math.round(p2 * mul)];
}

function buildCourseCheckpoints(mg, app) {
  const prof = COURSE_PROFILES[mg.id] || { rings: 9, sway: 6.5, freq: 1.0, accent: '#ff70a6', boostSpd: 30, boostDur: 0.55, aerialOdd: false, liftY: 1.5 };
  const dx = mg.targetX - mg.x, dz = mg.targetZ - mg.z;
  const len = Math.hypot(dx, dz) || 1;
  const count = clamp(Math.round(len / 26), 8, prof.rings || 11);
  const nx = -dz / len, nz = dx / len;
  const yaw = Math.atan2(dx, dz);
  const list = [];
  for (let i = 1; i <= count; i++) {
    const u = i / (count + 1);
    const sway = Math.sin(u * TAU * prof.freq) * prof.sway;
    const cx = lerp(mg.x, mg.targetX, u) + nx * sway;
    const cz = lerp(mg.z, mg.targetZ, u) + nz * sway;
    const base = Math.max(app.surfaceY(cx, cz), WATER_Y);
    const aerial = Boolean(prof.aerialOdd && i % 2 === 1);
    const lift = aerial ? (prof.aerialLiftY || 2.9) : (prof.liftY || 1.55);
    list.push({ x: cx, y: base + lift, z: cz, yaw, aerial, isFinish: false });
  }
  const ty = Math.max(app.surfaceY(mg.targetX, mg.targetZ), WATER_Y);
  const target = { x: mg.targetX, y: ty, z: mg.targetZ, yaw };
  list.push({ x: mg.targetX, y: ty + 1.85, z: mg.targetZ, yaw, aerial: false, isFinish: true });
  return { list, target, len, prof };
}

function pickGachaItem(G, forceUnowned) {
  const unowned = GACHA_ITEMS.filter(it => !G.gachaOwned.includes(it.id));
  if (forceUnowned && unowned.length) {
    const epics = unowned.filter(it => it.rarity === 'legendary' || it.rarity === 'epic');
    const pool = epics.length ? epics : unowned;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const roll = Math.random();
  const tier = roll < 0.06 ? 'legendary' : (roll < 0.20 ? 'epic' : (roll < 0.48 ? 'rare' : 'common'));
  const pool = GACHA_ITEMS.filter(it => it.rarity === tier);
  return pool[Math.floor(Math.random() * pool.length)] || GACHA_ITEMS[0];
}

function applyCosmeticReward(G, reward) {
  if (!reward) return '';
  const { cat, id } = reward;
  if (!G.owned[cat]) G.owned[cat] = [];
  if (!G.owned[cat].includes(id)) {
    G.owned[cat].push(id);
    return `Unlocked ${cat}: ${id}!`;
  }
  const key = `${cat}:${id}`;
  G.itemStars[key] = (G.itemStars[key] || 1) + 1;
  return `Star Upgrade! ${cat} ${id} is now ${G.itemStars[key]} Stars!`;
}

export function initArcade(_scene, app) {
  const view3d = initArcade3D(_scene, app);
  const activeToys = new Set();
  const buffs = { giant: 0, chonkyT: 0, superBounce: 0 };

  let openLockT = 0;
  let detectTimer = 0;
  let prevGrounded = true;
  let raceDoneTimer = 0;

  let gachaResult = null;
  let gachaMachineIdx = 0;

  let clam = null;
  let wheel = null;
  let choirState = null;
  let toyCursor = 0;
  let race = null;

  function syncActiveToysFromSave() {
    activeToys.clear();
    for (const id of app.G?.toysUnlocked || []) activeToys.add(id);
    applyToyVisibility();
  }

  function applyToyVisibility() {
    const st = view3d.spaToys;
    st.ducky.mesh.visible = activeToys.has('ducky');
    st.flamingoFloat.mesh.visible = activeToys.has('flamingoFloat');
    st.beachBall.mesh.visible = activeToys.has('beachBall');
    st.bubbleCannon.mesh.visible = activeToys.has('bubbleCannon');
    st.jukebox.mesh.visible = activeToys.has('jukebox');
    st.lotusLantern.active = activeToys.has('lotusLantern');
    if (!st.bubbleCannon.mesh.visible) {
      st.bubbleCannon.bubbles.length = 0;
      st.bubbleCannon.bubbleInst.count = 0;
    }
    if (!st.lotusLantern.active) st.lotusLantern.lanternInst.count = 0;
  }

  function closeOverlay() {
    if (wheel) wheel.charging = false;
    arcade.overlay = null;
    app.CameraOverride = null;
    SFX.arcadeTheme = null;
    if (app.state === 'arcade') app.state = 'play';
  }

  function refreshGachaOverlay() {
    const { G } = app;
    const opts = [];
    if (arcade.freePulls > 0) {
      opts.push({
        id: 'pull_free',
        label: `Use Free Pull (${arcade.freePulls})`,
        sublabel: 'Prize Wheel Bonus!',
        disabled: false,
        onClick: () => arcade.spinGacha('free')
      });
    }
    opts.push(
      {
        id: 'pull_token',
        label: 'Pull (1 Star Token)',
        sublabel: `Tokens: ${G.tokens}`,
        disabled: G.tokens < 1,
        onClick: () => arcade.spinGacha('token')
      },
      {
        id: 'pull_pearl',
        label: 'Pull (12 Pearls)',
        sublabel: `Pearls: ${G.pearls}`,
        disabled: G.pearls < 12,
        onClick: () => arcade.spinGacha('pearl')
      }
    );
    arcade.overlay = {
      type: 'gacha',
      phase: gachaResult ? 'reveal' : 'ready',
      title: "Mimi's Capsule Gachapon",
      prompt: arcade.freePulls > 0
        ? `Free Wheel Capsule Ready (${arcade.freePulls})! Pull (1 Token) uses it free!`
        : (G.wishDust >= 3
          ? 'Golden Wish Ready! Next pull guarantees a NEW collectible!'
          : `Collect all 36 toys & Star Upgrades! Wish Dust: ${G.wishDust || 0}/3`),
      tokens: G.tokens,
      pearls: G.pearls,
      freePulls: arcade.freePulls,
      wishDust: G.wishDust || 0,
      wishMax: 3,
      goldenReady: (G.wishDust || 0) >= 3,
      ownedCount: G.gachaOwned.length,
      totalCount: GACHA_ITEMS.length,
      canPullToken: G.tokens >= 1 || arcade.freePulls > 0,
      canPullPearl: G.pearls >= 12,
      result: gachaResult,
      options: opts,
      pullToken: () => arcade.spinGacha(arcade.freePulls > 0 && G.tokens < 1 ? 'free' : 'token'),
      pullPearl: () => arcade.spinGacha('pearl'),
      pullFree: () => arcade.spinGacha('free'),
      close: closeOverlay
    };
  }

  function openGachapon(idx = 0) {
    gachaMachineIdx = idx;
    const m = view3d.gachapons[idx];
    const f = [Math.sin(m.yaw), Math.cos(m.yaw)];
    setArcadeCamera(app, [m.x + f[0] * 6.5, m.y + 3.0, m.z + f[1] * 6.5], [m.x, m.y + 2.0, m.z], -8);
    app.state = 'arcade';
    SFX.arcadeTheme = 'arcade';
    openLockT = 0.22;
    refreshGachaOverlay();
  }

  function spinGacha(currency = 'token') {
    const { G } = app;
    if (currency === 'free' || (currency === 'token' && arcade.freePulls > 0)) {
      if (arcade.freePulls < 1) { SFX.bump(); return { ok: false, reason: 'freePulls' }; }
      arcade.freePulls--;
    } else if (currency === 'pearl' || currency === 'pearls') {
      if (G.pearls < 12) { SFX.bump(); return { ok: false, reason: 'pearls' }; }
      G.pearls -= 12;
    } else {
      if (G.tokens < 1) { SFX.bump(); return { ok: false, reason: 'tokens' }; }
      G.tokens -= 1;
    }

    const goldenWish = (G.wishDust || 0) >= 3;
    const item = pickGachaItem(G, goldenWish);
    const isNew = !G.gachaOwned.includes(item.id);
    let cosRewardText = '';

    if (goldenWish) G.wishDust = 0;
    if (isNew) {
      G.gachaOwned.push(item.id);
      cosRewardText = applyCosmeticReward(G, item.cosReward);
    } else {
      G.wishDust = Math.min(3, (G.wishDust || 0) + 1);
    }

    const m = view3d.gachapons[gachaMachineIdx] || view3d.gachapons[0];
    m.crankT = 0.75;
    m.popT = 1.2;
    m.prizeMat.color.set(goldenWish ? '#ffd166' : item.color);
    m.prizeMat.emissive.set(item.color);
    SFX.play('crank');
    SFX.play('gachaPop');
    Input.rumble(0.25, 0.45, 160);
    app.Juice?.collectibleBurst?.(m.x, m.y + 1.5, m.z, item.color);
    app.Quests?.notifyBoardProgress?.('arcade', 1);
    app.Quests?.awardXp?.(isNew ? 22 : 10, 'gacha');
    app.saveGame();

    gachaResult = {
      itemId: item.id,
      title: item.name,
      subtitle: `Series ${item.series} - ${item.rarity.toUpperCase()}`,
      sub: isNew
        ? (cosRewardText || `Series ${item.series} - Added to Hub Shelf!`)
        : `Duplicate -> Wish Dust (${G.wishDust}/3)`,
      badge: isNew ? (goldenWish ? 'Golden Wish' : 'NEW!') : `${G.wishDust}/3 Dust`,
      rarity: item.rarity,
      color: item.color,
      isNew,
      goldenWish,
      cosRewardName: cosRewardText,
      wishDust: G.wishDust,
      rewardsText: isNew
        ? (cosRewardText || 'Added to Hub Collector Shelf!')
        : (G.wishDust >= 3 ? 'Wish Dust Full (3/3) - Next Pull Guaranteed New!' : `Duplicate -> +1 Wish Dust (${G.wishDust}/3)`)
    };
    if (arcade.overlay?.type === 'gacha') refreshGachaOverlay();
    return { ok: true, item, isNew, goldenWish, wishDust: G.wishDust, cosRewardText };
  }

  function startClamRound(roundNum) {
    const speedBase = CLAM_SPEEDS[clamp(roundNum - 1, 0, 2)];
    const swapsPerSec = app.G.cozy ? speedBase * 0.7 : speedBase;
    const swapCount = 4 + roundNum * 2;
    const swaps = [];
    for (let i = 0; i < swapCount; i++) {
      const a = Math.floor(Math.random() * 3);
      const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      swaps.push({ a, b, prog: 0, speed: swapsPerSec });
    }
    clam.round = roundNum;
    clam.phase = 'intro';
    clam.timer = 0.75;
    clam.pearlSlot = Math.floor(Math.random() * 3);
    clam.swaps = swaps;
    clam.selectedIdx = 1;
    clam.result = null;
    syncClamVisuals();
    refreshClamOverlay();
  }

  function refreshClamOverlay() {
    if (!clam || (app.state !== 'arcade' && arcade.overlay?.type !== 'clamshell')) return;
    const phasePrompts = {
      intro: 'Watch the Rainbow Jackpot Pearl carefully!',
      shuffling: `Round ${clam.round}/3: Shuffling shells...`,
      pick: `Round ${clam.round}/3: Which Clamshell holds the Rainbow Pearl?`,
      reveal: clam.result?.title || 'Shell opened!',
      done: clam.result?.title || 'Shuffle complete!'
    };
    arcade.overlay = {
      type: 'clamshell',
      phase: clam.phase,
      title: "Sunny's Dancing Clamshell Shuffle",
      prompt: phasePrompts[clam.phase] || '',
      round: clam.round,
      maxRounds: 3,
      selectedIdx: clam.selectedIdx,
      canPick: clam.phase === 'pick',
      totalPearlsWon: clam.totalWon,
      result: clam.result,
      options: [0, 1, 2].map(idx => ({
        id: `shell_${idx}`,
        label: ['Left Shell [1]', 'Middle Shell [2]', 'Right Shell [3]'][idx],
        active: clam.selectedIdx === idx,
        disabled: clam.phase !== 'pick',
        onClick: () => arcade.playClamshell(idx)
      })),
      pick: (idx) => arcade.playClamshell(idx),
      nextRound: () => {
        if (clam.phase === 'reveal' && clam.round < 3) startClamRound(clam.round + 1);
        else startClamRound(1);
      },
      close: closeOverlay
    };
  }

  function syncClamVisuals() {
    if (!clam) return;
    const st = view3d.clamshells[clam.stageIdx];
    const showAll = clam.phase === 'reveal' || clam.phase === 'done';
    st.shells.forEach((sh, slot) => {
      sh.group.position.set((slot - 1) * 1.45, 1.30, 0.08);
      const open = showAll || (clam.phase === 'intro' && slot === clam.pearlSlot);
      sh.topPivot.rotation.x = open ? -1.05 : 0;
    });
    st.pearlMesh.visible = clam.phase === 'intro' || showAll;
    st.pearlMesh.position.set((clam.pearlSlot - 1) * 1.45, 1.54, 0.08);
    st.crabGroup.visible = clam.crabT > 0;
    if (st.crabGroup.visible) {
      st.crabGroup.position.set((clam.selectedIdx - 1) * 1.45, 1.38 + Math.abs(Math.sin(app.gTime * 12)) * 0.25, 0.16);
      st.crabGroup.rotation.z = Math.sin(app.gTime * 15) * 0.25;
    }
    st.syncShells?.();
  }

  function openClamshell(idx = 0) {
    const st = view3d.clamshells[idx];
    const yaw = st.yaw;
    setArcadeCamera(app, [st.x + Math.sin(yaw) * 6.4, st.y + 3.6, st.z + Math.cos(yaw) * 6.4], [st.x, st.y + 1.5, st.z], -8);
    app.state = 'arcade';
    SFX.arcadeTheme = 'arcade';
    openLockT = 0.22;
    clam = { stageIdx: idx, round: 1, phase: 'intro', timer: 0.75, pearlSlot: 1, swaps: [], selectedIdx: 1, totalWon: 0, crabT: 0, result: null };
    startClamRound(1);
  }

  function playClamshell(choiceIdx) {
    if (!clam) {
      clam = { stageIdx: 0, round: 1, phase: 'pick', timer: 0, pearlSlot: 1, swaps: [], selectedIdx: 1, totalWon: 0, crabT: 0, result: null };
    } else if (clam.phase === 'reveal' || clam.phase === 'done') {
      startClamRound(clam.phase === 'reveal' && clam.round < 3 ? clam.round + 1 : 1);
    }
    if (clam.phase === 'intro' || clam.phase === 'shuffling') {
      while (clam.swaps.length) {
        const sw = clam.swaps.shift();
        if (clam.pearlSlot === sw.a) clam.pearlSlot = sw.b;
        else if (clam.pearlSlot === sw.b) clam.pearlSlot = sw.a;
      }
      clam.phase = 'pick';
    }
    if (clam.phase !== 'pick') return { ok: false };

    const pick = clamp(Math.floor(Number(choiceIdx) || 0), 0, 2);
    clam.selectedIdx = pick;
    const won = pick === clam.pearlSlot;
    const st = view3d.clamshells[clam.stageIdx];

    if (won) {
      const rewardP = clam.round === 3 ? 22 : (clam.round === 2 ? 14 : 8);
      const rewardT = clam.round === 3 ? 1 : 0;
      app.G.pearls += rewardP;
      app.G.tokens += rewardT;
      clam.totalWon += rewardP;
      clam.crabT = 0;
      if (clam.round === 3) SFX.fanfare();
      else SFX.pearl(clam.round * 2);
      app.Juice?.collectibleBurst?.(st.x, st.y + 1.8, st.z, '#ffd166');
      app.Quests?.awardXp?.(15 * clam.round, 'clamshell');
      clam.result = {
        won: true,
        title: clam.round === 3 ? 'Grand Jackpot Pearl!' : `Round ${clam.round} Cleared!`,
        subtitle: rewardT ? `+${rewardP} Pearls & +${rewardT} Star Token!` : `+${rewardP} Pearls!`,
        sub: rewardT ? `+${rewardP} Pearls & +${rewardT} Star Token!` : `+${rewardP} Pearls!`,
        badge: `Round ${clam.round}/3`,
        color: '#ffd166',
        rewardsText: clam.round < 3 ? 'Ready for next faster round!' : 'All 3 rounds conquered!'
      };
      clam.timer = 1.6;
      clam.phase = clam.round < 3 ? 'reveal' : 'done';
    } else {
      app.G.pearls += 3;
      clam.totalWon += 3;
      clam.crabT = 2.2;
      SFX.bump();
      clam.result = {
        won: false,
        title: 'Dancing Baby Hermit Crab!',
        subtitle: 'Wrong shell — +3 Consolation Pearls!',
        sub: `Pearl was under Shell ${clam.pearlSlot + 1} (+3 Pearls)`,
        badge: 'Oops!',
        color: '#ff9ebb',
        rewardsText: `Pearl was under shell ${clam.pearlSlot + 1}.`
      };
      clam.timer = 1.8;
      clam.phase = clam.round < 3 ? 'reveal' : 'done';
    }
    app.Quests?.notifyBoardProgress?.('arcade', 1);
    app.saveGame();
    syncClamVisuals();
    refreshClamOverlay();
    return { ok: true, won, round: clam.round, pearlSlot: clam.pearlSlot, choice: pick };
  }

  function openWheel(idx = 0) {
    const w = view3d.wheels[idx];
    setArcadeCamera(app, [w.x + Math.sin(w.yaw) * 7.0, w.y + 3.2, w.z + Math.cos(w.yaw) * 7.0], [w.x, w.y + 2.7, w.z], -8);
    app.state = 'arcade';
    SFX.arcadeTheme = 'arcade';
    openLockT = 0.22;
    wheel = {
      idx,
      angle: w.wheelDisc.rotation.z ? -w.wheelDisc.rotation.z : 0,
      vel: 0,
      lastPeg: 0,
      spinning: false,
      charging: false,
      chargeT: 0,
      power: 0.6,
      chargeDir: 1,
      result: null
    };
    refreshWheelOverlay();
  }

  function refreshWheelOverlay() {
    if (!wheel || (app.state !== 'arcade' && arcade.overlay?.type !== 'wheel')) return;
    arcade.overlay = {
      type: 'wheel',
      phase: wheel.spinning ? 'spinning' : (wheel.charging ? 'charging' : (wheel.result ? 'reveal' : 'ready')),
      title: 'Grand Rainbow Prize Wheel',
      prompt: wheel.spinning
        ? 'Spinning... hear those pegs fly!'
        : (wheel.charging ? `Charging Power: ${Math.round(wheel.power * 100)}% — Release to Spin!` : 'Hold & release [A / Space] or Spin button!'),
      power: wheel.power,
      charging: wheel.charging,
      spinning: wheel.spinning,
      slices: WHEEL_SLICES,
      result: wheel.result,
      options: [
        {
          id: 'wheel_spin',
          label: wheel.spinning ? 'Spinning...' : 'Spin Prize Wheel',
          sublabel: `Power ${Math.round(wheel.power * 100)}%`,
          disabled: wheel.spinning,
          onClick: () => arcade.spinWheel(wheel.power)
        }
      ],
      chargeStart: () => { if (wheel && !wheel.spinning) { wheel.charging = true; wheel.keyHeld = false; wheel.chargeT = 0; wheel.power = 0.25; wheel.chargeDir = 1; } refreshWheelOverlay(); },
      chargeRelease: () => { if (wheel?.charging) { wheel.charging = false; wheel.keyHeld = false; spinWheel(wheel.chargeT < 0.15 ? 0.65 : wheel.power); } },
      spin: (p) => spinWheel(p),
      close: closeOverlay
    };
  }

  function settleWheelSlice() {
    if (!wheel) return null;
    const seg = TAU / 10;
    const norm = ((wheel.angle % TAU) + TAU) % TAU;
    const idx = Math.floor(norm / seg) % 10;
    const slice = WHEEL_SLICES[idx];
    const { G, P } = app;

    if (slice.kind === 'pearls') G.pearls += slice.val;
    else if (slice.kind === 'tokens') G.tokens += slice.val;
    else if (slice.kind === 'giant') { buffs.giant = slice.val; buffs.chonkyT = slice.val; G.chonkyT = slice.val; }
    else if (slice.kind === 'superBounce') buffs.superBounce = slice.val;
    else if (slice.kind === 'freeGacha') arcade.freePulls += slice.val;
    else if (slice.kind === 'shower') {
      G.pearls += slice.val;
      app.Juice?.celebrationShower?.(P.x, P.y + 1.5, P.z, '#ff9ebb');
    } else if (slice.kind === 'jackpot') {
      G.pearls += slice.val;
      G.tokens += 2;
      app.Juice?.celebrationShower?.(P.x, P.y + 1.5, P.z, '#ffd166');
    }

    SFX.fanfare();
    Input.rumble(0.35, 0.65, 220);
    app.Quests?.notifyBoardProgress?.('arcade', 1);
    app.Quests?.awardXp?.(20, 'wheel');
    app.saveGame();
    pushToast(app, `Wheel Prize: ${slice.label}`, slice.kind === 'giant' ? 'You are super chonky for 60s!' : '', slice.color);

    wheel.spinning = false;
    wheel.result = {
      sliceIdx: idx,
      title: slice.label,
      subtitle: 'Congratulations!',
      sub: slice.kind === 'giant' ? '60s Giant Chonky Mode!' : (slice.kind === 'superBounce' ? '60s Super-Bounce Buff!' : 'Prize added!'),
      badge: 'Winner!',
      color: slice.color,
      rewardsText: slice.label
    };
    refreshWheelOverlay();
    return wheel.result;
  }

  function spinWheel(power = 0.72) {
    if ((openLockT > 0.14 && Input.A()) || wheel?.spinning) return false;
    if (!wheel) wheel = { idx: 0, angle: 0, vel: 0, lastPeg: 0, spinning: false, charging: false, power: 0.72, chargeDir: 1, result: null };
    const p = clamp(Number(power) || 0.72, 0.2, 1.0);
    wheel.power = p;
    wheel.charging = false;
    wheel.spinning = true;
    wheel.result = null;
    wheel.vel = lerp(9.5, 22.0, p);
    wheel.lastPeg = Math.floor(wheel.angle / (TAU / 10));
    SFX.play('crank');
    refreshWheelOverlay();
    return true;
  }

  function startMinigame(id) {
    const mg = ARCADE_SPOTS.minigames.find(m => m.id === id) || ARCADE_SPOTS.minigames[0];
    if (!mg) return false;
    closeOverlay();
    const { P } = app;
    const { list, target, len, prof } = buildCourseCheckpoints(mg, app);
    P.x = mg.x;
    P.z = mg.z;
    P.y = Math.max(app.surfaceY(mg.x, mg.z), WATER_Y);
    P.vx = 0;
    P.vz = 0;
    P.vy = 0;
    P.ang = Math.atan2(list[0].z - mg.z, list[0].x - mg.x);
    app.cam._snapped = true;

    const bell = view3d.bells.find(b => b.id === mg.id);
    if (bell) bell.ringT = 1.2;
    SFX.play('medalStar');
    if (mg.id === 'mg_lagoon_surf' && !app.hasSwim?.()) {
      pushToast(app, 'Wave Slalom Tip', 'Rescue 3 Squishies to unlock Aqua-Swim for full ocean speed!', '#48bfe3');
    }

    raceDoneTimer = 0;
    race = {
      mg,
      prof,
      courseLen: len,
      checkpoints: list,
      target,
      idx: 0,
      countdown: 3.0,
      lastTick: 3,
      elapsed: 0,
      finished: false,
      starsEarned: 0
    };
    view3d.setCourseHoops(list, 0, target, prof.accent);
    syncMinigameHud();
    return true;
  }

  function quitMinigame() {
    race = null;
    raceDoneTimer = 0;
    arcade.minigameHud = null;
    view3d.clearCourseHoops();
  }

  function syncMinigameHud() {
    if (!race) { arcade.minigameHud = null; return; }
    arcade.minigameHud = {
      id: race.mg.id,
      name: race.mg.name,
      countdown: Math.max(0, Math.ceil(race.countdown)),
      elapsed: Number(race.elapsed.toFixed(2)),
      checkpoints: race.idx,
      total: race.checkpoints.length,
      starsEarned: race.starsEarned,
      finished: race.finished,
      parTimes: getEffectiveParTimes(race.mg, race.courseLen || 240, app.G.cozy),
      quit: quitMinigame
    };
  }

  function openChoir() {
    const ch = view3d.choir;
    setArcadeCamera(app, [ch.center.x, ch.y + 4.8, ch.center.z + 7.5], [ch.center.x, ch.y + 1.8, ch.center.z - 4.2], -6);
    app.state = 'arcade';
    SFX.arcadeTheme = 'arcade';
    openLockT = 0.22;
    if (!choirState || choirState.done) initChoirRound(1);
    refreshChoirOverlay();
  }

  function initChoirRound(round) {
    const len = 2 + round; // 3, 4, 5
    const seq = Array.from({ length: len }, () => Math.floor(Math.random() * 5));
    choirState = { round, seq, phase: 'listen', playIdx: 0, playTimer: 0.45, inputIdx: 0, litPad: -1, hintPad: -1, misses: 0, done: false };
    refreshChoirOverlay();
  }

  function refreshChoirOverlay() {
    if (!choirState || (app.state !== 'arcade' && arcade.overlay?.type !== 'choir')) return;
    const prompts = {
      listen: `Round ${choirState.round}/3: Listen to the Crystal Choir...`,
      input: `Round ${choirState.round}/3: Echo ${choirState.inputIdx}/${choirState.seq.length} notes!`,
      done: 'Crystal Choir Harmonized! Reward Earned!'
    };
    arcade.overlay = {
      type: 'choir',
      phase: choirState.phase,
      title: '5-Crystal Simon-Says Choir',
      prompt: prompts[choirState.phase] || '',
      round: choirState.round,
      maxRounds: 3,
      sequenceLength: choirState.seq.length,
      inputProgress: choirState.inputIdx,
      litPad: choirState.litPad,
      hintPad: choirState.hintPad,
      misses: choirState.misses,
      result: choirState.done ? { title: 'Crystal Choir Harmonized!', sub: '+30 Pearls & +4 Star Tokens!', badge: '3/3 Solved' } : null,
      options: [0, 1, 2, 3, 4].map(idx => ({
        id: `pad_${idx}`,
        label: ['C5 Rose', 'D5 Gold', 'E5 Mint', 'G5 Aqua', 'A5 Violet'][idx],
        active: choirState.litPad === idx || choirState.hintPad === idx,
        onClick: () => submitSimonNote(idx)
      })),
      pressPad: (idx) => submitSimonNote(idx),
      replayMelody: () => {
        if (!choirState || choirState.done) return;
        choirState.phase = 'listen';
        choirState.playIdx = 0;
        choirState.playTimer = 0.3;
        refreshChoirOverlay();
      },
      close: closeOverlay
    };
  }

  function submitSimonNote(idx) {
    const pad = clamp(Math.floor(Number(idx) || 0), 0, 4);
    if (!choirState || choirState.done) initChoirRound(1);
    if (choirState.phase === 'listen') choirState.phase = 'input';

    SFX.choirNote(pad);
    view3d.pulseChoirPillar(pad, 2.5);
    const pil = view3d.choir.pillars[pad];
    app.Juice?.collectibleBurst?.(pil.x, pil.y + 2.2, pil.z, pil.col);
    choirState.litPad = pad;

    const expected = choirState.seq[choirState.inputIdx];
    if (pad === expected) {
      choirState.hintPad = -1;
      choirState.inputIdx++;
      if (choirState.inputIdx >= choirState.seq.length) {
        if (choirState.round < 3) {
          SFX.pearl(choirState.round * 2);
          initChoirRound(choirState.round + 1);
          return { ok: true, roundComplete: true, solved: false };
        }
        choirState.done = true;
        choirState.phase = 'done';
        if (!app.G.puzzlesSolved.choir) {
          app.G.puzzlesSolved.choir = true;
          app.G.pearls += 30;
          app.G.tokens += 4;
          app.Quests?.awardXp?.(90, 'choir');
          app.Quests?.notifyBoardProgress?.('puzzle', 1);
          app.saveGame();
        }
        SFX.fanfare();
        app.Juice?.celebrationShower?.(view3d.choir.center.x, view3d.choir.y + 2, view3d.choir.center.z, '#80ffdb');
        pushToast(app, 'Crystal Choir Solved!', '+30 Pearls & +4 Star Tokens!', '#80ffdb');
        refreshChoirOverlay();
        return { ok: true, roundComplete: true, solved: true };
      }
      refreshChoirOverlay();
      return { ok: true, roundComplete: false, solved: false };
    }

    SFX.bump();
    choirState.misses++;
    choirState.inputIdx = 0;
    choirState.phase = 'listen';
    choirState.playIdx = 0;
    choirState.playTimer = 0.55;
    if (app.G.cozy && choirState.misses >= 2) {
      choirState.hintPad = choirState.seq[0];
      view3d.pulseChoirPillar(choirState.hintPad, 3.0);
    }
    refreshChoirOverlay();
    return { ok: false, expected, hintPad: choirState.hintPad };
  }

  function refreshToyBoxOverlay() {
    const { G } = app;
    arcade.overlay = {
      type: 'toybox',
      phase: 'browse',
      title: 'Hot Spring Spa Toy Box',
      prompt: `Unlock & toggle floating toys for the Central Hot Spring! (${G.pearls} Pearls)`,
      pearls: G.pearls,
      activeToys: Array.from(activeToys),
      cursor: toyCursor,
      toys: SPA_TOY_DEFS.map((d, i) => {
        const unlocked = G.toysUnlocked.includes(d.id);
        const active = activeToys.has(d.id);
        return {
          ...d,
          unlocked,
          active,
          selected: i === toyCursor,
          unlock: () => unlockSpaToy(d.id),
          toggle: () => toggleSpaToy(d.id)
        };
      }),
      options: SPA_TOY_DEFS.map((d, i) => {
        const unlocked = G.toysUnlocked.includes(d.id);
        const active = activeToys.has(d.id);
        return {
          id: d.id,
          label: unlocked ? `${d.name} (${active ? 'In Pool' : 'Stored'})` : `${d.name} (${d.costPearls} Pearls)`,
          sublabel: d.desc,
          active,
          disabled: !unlocked && G.pearls < d.costPearls,
          onClick: () => (unlocked ? toggleSpaToy(d.id) : unlockSpaToy(d.id))
        };
      }),
      close: closeOverlay
    };
  }

  function openToyBox() {
    const tb = view3d.toyBox;
    setArcadeCamera(app, [tb.x + 3.2, tb.y + 3.4, tb.z - 4.0], [5.5, 0.9, -2.5], -4);
    app.state = 'arcade';
    SFX.arcadeTheme = 'arcade';
    openLockT = 0.22;
    tb.openT = 1.0;
    SFX.play('chestOpen');
    refreshToyBoxOverlay();
  }

  function unlockSpaToy(id) {
    const def = SPA_TOY_DEFS.find(d => d.id === id);
    if (!def) return false;
    const { G } = app;
    if (G.toysUnlocked.includes(id)) {
      activeToys.add(id);
      applyToyVisibility();
      if (arcade.overlay?.type === 'toybox') refreshToyBoxOverlay();
      return true;
    }
    if (G.pearls < def.costPearls) {
      SFX.bump();
      return false;
    }
    G.pearls -= def.costPearls;
    G.toysUnlocked.push(id);
    activeToys.add(id);
    applyToyVisibility();
    SFX.play('chestOpen');
    app.Juice?.waterSplash?.(0, SPA_WATER_Y, 0);
    app.Quests?.notifyBoardProgress?.('toys', 1);
    app.Quests?.awardXp?.(25, 'toybox');
    app.saveGame();
    pushToast(app, `Spa Toy Unlocked: ${def.name}`, def.desc, def.color);
    if (arcade.overlay?.type === 'toybox') refreshToyBoxOverlay();
    return true;
  }

  function toggleSpaToy(id) {
    if (!app.G.toysUnlocked.includes(id)) return false;
    if (activeToys.has(id)) activeToys.delete(id);
    else activeToys.add(id);
    applyToyVisibility();
    SFX.ui(true);
    app.Quests?.notifyBoardProgress?.('toys', 1);
    if (arcade.overlay?.type === 'toybox') refreshToyBoxOverlay();
    return activeToys.has(id);
  }

  function triggerBuriedDig() {
    const { G, P } = app;
    const spot = ARCADE_SPOTS.puzzles.buried.find(b => !G.puzzlesSolved[b.id] && dist2(P.x, P.z, b.x, b.z) < 4.5);
    if (!spot) return false;
    G.puzzlesSolved[spot.id] = true;
    G.pearls += 12;
    G.tokens += 2;
    const y = Math.max(app.surfaceY(spot.x, spot.z), WATER_Y);
    SFX.play('chestOpen');
    Input.rumble(0.28, 0.55, 180);
    app.Juice?.collectibleBurst?.(spot.x, y + 0.8, spot.z, '#ffd166');
    app.Quests?.awardXp?.(30, 'buried');
    app.Quests?.notifyBoardProgress?.('puzzle', 1);
    app.saveGame();
    view3d.syncBuried(app, app.gTime || 0);
    pushToast(app, 'Buried Starry Chest!', '+12 Pearls & +2 Star Tokens!', '#ffd166');
    return spot.id;
  }

  function stepWheelPhysics(dt) {
    if (!wheel) return;
    if (wheel.charging) {
      wheel.chargeT = (wheel.chargeT || 0) + dt;
      wheel.power += wheel.chargeDir * dt * 0.85;
      if (wheel.power >= 1.0) { wheel.power = 1.0; wheel.chargeDir = -1; }
      else if (wheel.power <= 0.2) { wheel.power = 0.2; wheel.chargeDir = 1; }
      refreshWheelOverlay();
    }
    const w3d = view3d.wheels[wheel.idx];
    if (wheel.spinning) {
      wheel.angle += wheel.vel * dt;
      wheel.vel *= Math.exp(-dt * 1.85);
      const peg = Math.floor(wheel.angle / (TAU / 10));
      if (peg !== wheel.lastPeg) {
        wheel.lastPeg = peg;
        w3d.clapperAng = -0.58;
        SFX.play('wheelTick');
        Input.rumble(0.08, 0.14, 30);
      }
      if (wheel.vel < 0.35) {
        wheel.vel = 0;
        settleWheelSlice();
      }
    }
    w3d.wheelDisc.rotation.z = -wheel.angle;
    w3d.clapperAng = lerp(w3d.clapperAng, 0, clamp(dt * 18, 0, 1));
    w3d.clapperPivot.rotation.z = w3d.clapperAng;
  }

  function stepClamshellAnim(dt) {
    if (!clam) return;
    clam.crabT = Math.max(0, clam.crabT - dt);
    if (clam.phase === 'intro') {
      clam.timer -= dt;
      if (clam.timer <= 0) clam.phase = 'shuffling';
      syncClamVisuals();
      refreshClamOverlay();
    } else if (clam.phase === 'shuffling') {
      const sw = clam.swaps[0];
      if (!sw) {
        clam.phase = 'pick';
        syncClamVisuals();
        refreshClamOverlay();
        return;
      }
      const prevProg = sw.prog;
      sw.prog = Math.min(1, sw.prog + dt * sw.speed);
      if (prevProg === 0) SFX.play('shuffle');
      const st = view3d.clamshells[clam.stageIdx];
      const xa = (sw.a - 1) * 1.45, xb = (sw.b - 1) * 1.45;
      const th = sw.prog * Math.PI;
      const xm = (xa + xb) * 0.5, rad = (xb - xa) * 0.5;
      st.shells[sw.a].group.position.set(xm - Math.cos(th) * rad, 1.30, 0.08 + Math.sin(th) * 0.55);
      st.shells[sw.b].group.position.set(xm + Math.cos(th) * rad, 1.30, 0.08 - Math.sin(th) * 0.55);
      if (sw.prog >= 1) {
        if (clam.pearlSlot === sw.a) clam.pearlSlot = sw.b;
        else if (clam.pearlSlot === sw.b) clam.pearlSlot = sw.a;
        clam.swaps.shift();
        syncClamVisuals();
      } else {
        st.syncShells?.();
      }
    } else if (clam.phase === 'reveal') {
      clam.timer -= dt;
      if (clam.timer <= 0) startClamRound(clam.round + 1);
      else syncClamVisuals();
    } else {
      syncClamVisuals();
    }
  }

  function stepChoirPlayback(dt) {
    if (!choirState || choirState.phase !== 'listen') return;
    choirState.playTimer -= dt;
    if (choirState.playTimer > 0) return;
    if (choirState.playIdx < choirState.seq.length) {
      const pad = choirState.seq[choirState.playIdx++];
      choirState.litPad = pad;
      SFX.choirNote(pad);
      view3d.pulseChoirPillar(pad, 2.6);
      choirState.playTimer = 0.52;
      refreshChoirOverlay();
    } else {
      choirState.litPad = -1;
      choirState.phase = 'input';
      choirState.inputIdx = 0;
      refreshChoirOverlay();
    }
  }

  function stepDewOrbs(dt) {
    const { G, P } = app;
    const { center, pedestals, orbs } = view3d.dewOrbs;
    if (G.puzzlesSolved.dewOrbs) {
      orbs.forEach((orb, i) => {
        const ped = pedestals[i];
        orb.matched = true;
        orb.x = ped.x; orb.z = ped.z; orb.y = ped.y + 1.05;
        orb.mesh.position.set(orb.x, orb.y, orb.z);
        ped.mat.emissiveIntensity = 0.42;
      });
      return;
    }
    if (dist2(P.x, P.z, center.x, center.z) > 48) return;
    const snapDist = G.cozy ? 2.8 : 2.15;
    let newlySolved = true;

    for (const orb of orbs) {
      const ped = pedestals[orb.idx];
      if (orb.matched) {
        orb.x = lerp(orb.x, ped.x, clamp(dt * 8, 0, 1));
        orb.z = lerp(orb.z, ped.z, clamp(dt * 8, 0, 1));
        orb.y = lerp(orb.y, ped.y + 1.05, clamp(dt * 8, 0, 1));
        orb.mesh.position.set(orb.x, orb.y, orb.z);
        ped.mat.emissiveIntensity = 0.42;
        continue;
      }
      newlySolved = false;
      const dp = dist2(P.x, P.z, orb.x, orb.z);
      if (dp < orb.r + 0.85 && Math.abs(P.y - orb.y) < 2.2) {
        const dx = (orb.x - P.x) / Math.max(0.05, dp);
        const dz = (orb.z - P.z) / Math.max(0.05, dp);
        orb.vx += dx * (16 + P.spd * 0.45) * dt * 8;
        orb.vz += dz * (16 + P.spd * 0.45) * dt * 8;
        if (Math.hypot(orb.vx, orb.vz) > 2.2) SFX.blip(500 + orb.idx * 80);
      }
      orb.vx *= Math.exp(-dt * 2.6);
      orb.vz *= Math.exp(-dt * 2.6);
      orb.x += orb.vx * dt;
      orb.z += orb.vz * dt;
      const dc = dist2(orb.x, orb.z, center.x, center.z);
      if (dc > 22) {
        const pull = (dc - 22) / dc;
        orb.x -= (orb.x - center.x) * pull;
        orb.z -= (orb.z - center.z) * pull;
        orb.vx *= -0.5;
        orb.vz *= -0.5;
      }
      orb.y = app.surfaceY(orb.x, orb.z) + orb.r;
      orb.mesh.position.set(orb.x, orb.y, orb.z);
      orb.mesh.rotation.x += orb.vz * dt * 1.1;
      orb.mesh.rotation.z -= orb.vx * dt * 1.1;

      if (dist2(orb.x, orb.z, ped.x, ped.z) < snapDist) {
        orb.matched = true;
        orb.vx = orb.vz = 0;
        SFX.pearl(orb.idx * 2);
        app.Juice?.collectibleBurst?.(ped.x, ped.y + 1.2, ped.z, '#ffd166');
      }
    }

    if (newlySolved === false && orbs.every(o => o.matched)) {
      G.puzzlesSolved.dewOrbs = true;
      G.pearls += 35;
      G.tokens += 4;
      SFX.fanfare();
      app.Juice?.celebrationShower?.(center.x, app.surfaceY(center.x, center.z) + 2, center.z, '#80ffdb');
      app.Quests?.awardXp?.(100, 'dewOrbs');
      app.Quests?.notifyBoardProgress?.('puzzle', 1);
      app.saveGame();
      pushToast(app, 'Dew-Orb Shrine Harmonized!', '+35 Pearls & +4 Star Tokens!', '#80ffdb');
    }
  }

  function stepSpaToys(dt) {
    const { P } = app;
    const t = app.gTime || 0;
    const st = view3d.spaToys;
    const inPoolArea = dist2(P.x, P.z, 0, 0) < 16;

    if (activeToys.has('ducky')) {
      const d = st.ducky;
      if (inPoolArea && dist2(P.x, P.z, d.x, d.z) < 1.85 && P.y < 1.8) {
        const a = Math.atan2(d.z - P.z, d.x - P.x);
        d.vx += Math.cos(a) * 10 * dt;
        d.vz += Math.sin(a) * 10 * dt;
        if (d.sqT <= 0) {
          d.sqT = 0.45;
          SFX.play('toySqueak');
          app.Juice?.spawnRipple?.(d.x, d.z, '#ffd166', 0.5, 2.2, 0.6);
          app.Quests?.notifyBoardProgress?.('toys', 1);
        }
      }
      d.vx *= Math.exp(-dt * 2.4);
      d.vz *= Math.exp(-dt * 2.4);
      d.x += d.vx * dt; d.z += d.vz * dt;
      const r = Math.hypot(d.x, d.z);
      if (r > SPA_RADIUS - 1.2) { const s = (SPA_RADIUS - 1.2) / r; d.x *= s; d.z *= s; d.vx *= -0.5; d.vz *= -0.5; }
      if (Math.hypot(d.vx, d.vz) > 0.25) d.yaw = Math.atan2(d.vx, d.vz);
      d.sqT = Math.max(0, d.sqT - dt);
      const bob = Math.sin(t * 2.8) * 0.06;
      const sq = d.sqT > 0 ? Math.sin((d.sqT / 0.45) * Math.PI) * 0.24 : 0;
      d.mesh.position.set(d.x, SPA_WATER_Y + bob, d.z);
      d.mesh.rotation.set(Math.sin(t * 2.1) * 0.06, d.yaw, Math.cos(t * 1.9) * 0.06);
      d.mesh.scale.set(1 + sq, 1 - sq, 1 + sq);
    }

    if (activeToys.has('flamingoFloat')) {
      const f = st.flamingoFloat;
      if (inPoolArea && dist2(P.x, P.z, f.x, f.z) < 1.95 && P.y < 1.8) {
        const a = Math.atan2(f.z - P.z, f.x - P.x);
        f.vx += Math.cos(a) * 12 * dt;
        f.vz += Math.sin(a) * 12 * dt;
        f.angVel += 4.5 * dt;
      }
      f.vx *= Math.exp(-dt * 2.2); f.vz *= Math.exp(-dt * 2.2); f.angVel *= Math.exp(-dt * 1.8);
      f.x += f.vx * dt; f.z += f.vz * dt; f.yaw += (0.25 + f.angVel) * dt;
      const r = Math.hypot(f.x, f.z);
      if (r > SPA_RADIUS - 1.3) { const s = (SPA_RADIUS - 1.3) / r; f.x *= s; f.z *= s; f.vx *= -0.6; f.vz *= -0.6; }
      f.mesh.position.set(f.x, SPA_WATER_Y + Math.sin(t * 2.4 + 1) * 0.05, f.z);
      f.mesh.rotation.y = f.yaw;
    }

    if (activeToys.has('beachBall')) {
      const b = st.beachBall;
      const dp = Math.hypot(P.x - b.x, P.y + 0.7 - b.y, P.z - b.z);
      if (inPoolArea && dp < b.r + 0.95) {
        const dx = b.x - P.x, dz = b.z - P.z;
        const hd = Math.hypot(dx, dz) || 1;
        b.vx = (dx / hd) * (7.5 + P.spd * 0.45);
        b.vz = (dz / hd) * (7.5 + P.spd * 0.45);
        b.vy = Math.max(b.vy, 7.8 + Math.abs(P.vy) * 0.35);
        SFX.boing(1.32);
        app.Juice?.waterSplash?.(b.x, SPA_WATER_Y, b.z);
        app.Quests?.notifyBoardProgress?.('toys', 1);
      }
      b.vy -= 22 * dt;
      b.vx *= Math.exp(-dt * 0.9);
      b.vz *= Math.exp(-dt * 0.9);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const floor = SPA_WATER_Y + b.r * 0.82;
      if (b.y < floor) {
        b.y = floor;
        if (b.vy < -2.2) {
          b.vy = -b.vy * 0.76;
          app.Juice?.spawnRipple?.(b.x, b.z, '#9bf6ff', 0.4, 1.9, 0.5);
        } else b.vy = 0;
      }
      const r = Math.hypot(b.x, b.z);
      if (r > SPA_RADIUS - b.r) {
        const nx = b.x / r, nz = b.z / r;
        b.x = nx * (SPA_RADIUS - b.r);
        b.z = nz * (SPA_RADIUS - b.r);
        const dot = b.vx * nx + b.vz * nz;
        if (dot > 0) { b.vx -= 1.8 * dot * nx; b.vz -= 1.8 * dot * nz; }
      }
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += b.vz * dt * 1.4;
      b.mesh.rotation.z -= b.vx * dt * 1.4;
    }

    if (activeToys.has('bubbleCannon')) {
      const bc = st.bubbleCannon;
      bc.timer -= dt;
      const bumped = inPoolArea && dist2(P.x, P.z, bc.x, bc.z) < 1.85;
      if (bc.timer <= 0 || bumped) {
        bc.timer = bumped ? 0.55 : 0.45;
        const n = bumped ? 8 : 1;
        if (bumped) SFX.play('gachaPop');
        for (let k = 0; k < n && bc.bubbles.length < 40; k++) {
          bc.bubbles.push({
            x: bc.x - 0.5, y: bc.y + 1.05, z: bc.z - 0.3,
            vx: rand(-3.6, -1.2), vy: rand(1.4, 3.2), vz: rand(-2.8, -0.4),
            age: 0, life: rand(2.0, 3.4), sc: rand(0.6, 1.35)
          });
        }
      }
      for (let i = bc.bubbles.length - 1; i >= 0; i--) {
        const bb = bc.bubbles[i];
        bb.age += dt;
        if (bb.age >= bb.life) { bc.bubbles.splice(i, 1); continue; }
        bb.x += (bb.vx + Math.sin(t * 3 + i) * 0.5) * dt;
        bb.y += bb.vy * dt;
        bb.z += (bb.vz + Math.cos(t * 2.5 + i) * 0.5) * dt;
        _dummy.position.set(bb.x, bb.y, bb.z);
        _dummy.scale.setScalar(bb.sc * Math.sin((bb.age / bb.life) * Math.PI));
        _dummy.updateMatrix();
        bc.bubbleInst.setMatrixAt(i, _dummy.matrix);
      }
      bc.bubbleInst.count = bc.bubbles.length;
      if (bc.bubbles.length) bc.bubbleInst.instanceMatrix.needsUpdate = true;
    }

    if (activeToys.has('jukebox')) {
      const jb = st.jukebox;
      jb.pulseT = Math.max(0, jb.pulseT - dt);
      const beat = 1 + Math.sin(t * 8) * 0.03 + jb.pulseT * 0.14;
      jb.mesh.scale.set(beat, 2 - beat, beat);
    }

    if (activeToys.has('lotusLantern')) {
      const ll = st.lotusLantern;
      ll.lanternInst.count = 5;
      for (let i = 0; i < 5; i++) {
        const a = t * 0.24 + (i / 5) * TAU;
        const rad = 4.2 + Math.sin(t * 0.4 + i) * 2.4;
        _dummy.position.set(Math.cos(a) * rad, SPA_WATER_Y + Math.sin(t * 2 + i) * 0.03, Math.sin(a) * rad);
        _dummy.rotation.set(0, t * 0.4 + i, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        ll.lanternInst.setMatrixAt(i, _dummy.matrix);
      }
      ll.lanternInst.instanceMatrix.needsUpdate = true;
    }
  }

  function stepMinigameRace(dt) {
    if (!race) return;
    if (raceDoneTimer > 0) {
      raceDoneTimer -= dt;
      if (raceDoneTimer <= 0) quitMinigame();
      return;
    }
    const { P, G } = app;
    const cp = race.checkpoints[race.idx];
    const baseR = cp?.isFinish ? 5.2 : 4.25;
    const pickupR = G.cozy ? baseR * 1.4 : baseR;
    const vTol = cp?.aerial ? 5.6 : 5.2;
    if (race.countdown > 0) {
      if (cp && dist2(P.x, P.z, cp.x, cp.z) < pickupR && Math.abs(P.y - cp.y) < vTol) {
        race.countdown = 0;
        SFX.play('medalStar');
      } else {
        race.countdown -= dt;
        const tick = Math.max(0, Math.ceil(race.countdown));
        if (tick !== race.lastTick) {
          race.lastTick = tick;
          if (tick > 0) SFX.blip(520 + (3 - tick) * 90);
          else SFX.play('medalStar');
        }
        syncMinigameHud();
        return;
      }
    }
    race.elapsed += dt;
    if (cp && dist2(P.x, P.z, cp.x, cp.z) < pickupR && Math.abs(P.y - cp.y) < vTol) {
      race.idx++;
      const prof = race.prof || {};
      const nextCp = race.checkpoints[race.idx];
      // Course-distinct ring impulse so every race has its own rhythm & feel!
      if (!cp.isFinish && nextCp) {
        const dirA = Math.atan2(nextCp.z - cp.z, nextCp.x - cp.x);
        const boost = prof.boostSpd || 30;
        P.vx = Math.cos(dirA) * boost;
        P.vz = Math.sin(dirA) * boost;
        P.speedBoostT = Math.max(P.speedBoostT || 0, prof.boostDur || 0.55);
        if (cp.aerial && prof.hopVy) {
          P.vy = Math.max(P.vy, prof.hopVy);
          P.grounded = false;
          SFX.boing(1.22);
        } else if (race.mg.id === 'mg_lagoon_surf') {
          app.Juice?.waterSplash?.(cp.x, WATER_Y, cp.z);
        }
      }
      SFX.pearl(race.idx);
      Input.rumble(0.12, 0.22, 80);
      app.Juice?.collectibleBurst?.(cp.x, cp.y, cp.z, prof.accent || '#ffd166');
      if (race.idx >= race.checkpoints.length) {
        const par = getEffectiveParTimes(race.mg, race.courseLen || 240, G.cozy);
        const stars = race.elapsed <= par[0] ? 3 : (race.elapsed <= par[1] ? 2 : 1);
        race.finished = true;
        race.starsEarned = stars;
        G.minigameStars[race.mg.id] = Math.max(G.minigameStars[race.mg.id] || 0, stars);
        G.pearls += stars * 8;
        G.tokens += stars;
        SFX.play('medalStar');
        SFX.fanfare();
        app.Juice?.celebrationShower?.(P.x, P.y + 1.5, P.z, '#ffd166');
        app.Quests?.awardXp?.(stars * 25, 'minigame');
        app.Quests?.notifyBoardProgress?.('minigame', 1);
        app.saveGame();
        pushToast(app, `${race.mg.name} - ${stars} Star${stars > 1 ? 's' : ''}!`, `${race.elapsed.toFixed(1)}s · +${stars * 8} Pearls & +${stars} Tokens`, '#ffd166');
        raceDoneTimer = 4.5;
      }
      view3d.setCourseHoops(race.checkpoints, race.idx, race.target, prof.accent);
    }
    syncMinigameHud();
  }

  function stepBuffs(dt) {
    const extChonky = Math.max(buffs.chonkyT || 0, app.G?.chonkyT || 0);
    if (extChonky > buffs.giant) buffs.giant = extChonky;
    if (buffs.giant > 0) buffs.giant = Math.max(0, buffs.giant - dt);
    buffs.chonkyT = buffs.giant;
    if (app.G) app.G.chonkyT = buffs.giant;
    if (buffs.superBounce > 0) buffs.superBounce = Math.max(0, buffs.superBounce - dt);
    const inShowcase = app.state === 'glam' || app.state === 'name';
    const targetScale = !inShowcase && buffs.giant > 0 ? 1.48 : 1.0;
    if (app.Player3D?.group) {
      const s = lerp(app.Player3D.group.scale.x, targetScale, clamp(dt * 8, 0, 1));
      app.Player3D.group.scale.setScalar(s);
    }
    if (app.PlayableSquishy3D?.group) {
      const s = lerp(app.PlayableSquishy3D.group.scale.x, targetScale, clamp(dt * 8, 0, 1));
      app.PlayableSquishy3D.group.scale.setScalar(s);
    }
    const { P } = app;
    if (buffs.superBounce > 0 && app.state === 'play' && prevGrounded && !P.grounded && P.vy > 8) {
      P.vy *= 1.35;
      app.Juice?.boingPuff?.(P.x, P.y, P.z, '#80ffdb');
    }
    prevGrounded = P.grounded;
  }

  function handleOverlayInput() {
    if (openLockT > 0) return;
    if (Input.B() || Input.Start()) { SFX.ui(true); closeOverlay(); return; }
    const ov = arcade.overlay;
    if (!ov) return;
    if (ov.type === 'gacha') {
      if (Input.A()) ov.pullToken();
      else if (Input.X()) ov.pullPearl();
    } else if (ov.type === 'clamshell') {
      if (Input.mdx) { clam.selectedIdx = (clam.selectedIdx + 3 + Input.mdx) % 3; SFX.ui(false); refreshClamOverlay(); }
      else if (Input.A()) {
        if (clam.phase === 'pick') playClamshell(clam.selectedIdx);
        else if (clam.phase === 'reveal' || clam.phase === 'done') ov.nextRound();
      }
    } else if (ov.type === 'wheel') {
      const holdA = Input.keys.Space || Input.keys.Enter || Input.gp[0] || Input.vBtns?.A;
      if (Input.A() && !wheel.spinning) {
        wheel.charging = true;
        wheel.keyHeld = true;
        wheel.chargeT = 0;
        wheel.power = 0.25;
        wheel.chargeDir = 1;
        refreshWheelOverlay();
      } else if (wheel.charging && wheel.keyHeld && !holdA) {
        wheel.charging = false;
        wheel.keyHeld = false;
        spinWheel(wheel.chargeT < 0.15 ? 0.65 : wheel.power);
      }
    } else if (ov.type === 'toybox') {
      if (Input.mdy) { toyCursor = (toyCursor + SPA_TOY_DEFS.length + Input.mdy) % SPA_TOY_DEFS.length; SFX.ui(false); refreshToyBoxOverlay(); }
      else if (Input.A()) ov.options[toyCursor]?.onClick();
    }
  }

  function updatePromptAndDetector(dt) {
    const { P, G } = app;
    clearArcadePrompt(app);
    if (app.state !== 'play' || app.Dialog) return;

    const nearestBuried = ARCADE_SPOTS.puzzles.buried
      .filter(b => !G.puzzlesSolved[b.id])
      .map(b => ({ b, d: dist2(P.x, P.z, b.x, b.z) }))
      .sort((a, b) => a.d - b.d)[0];

    if (nearestBuried && nearestBuried.d < 14) {
      detectTimer -= dt;
      if (detectTimer <= 0) {
        const u = clamp((14 - nearestBuried.d) / 10, 0, 1);
        detectTimer = lerp(1.1, 0.25, u);
        SFX.blip(lerp(540, 960, u));
      }
      if (nearestBuried.d < 4.2) {
        const y = Math.max(app.surfaceY(nearestBuried.b.x, nearestBuried.b.z), WATER_Y);
        setPrompt(app, 'Dig Starry Mound', Input.usingGP ? 'A / X' : 'F / E', nearestBuried.b.x, y + 1.5, nearestBuried.b.z, nearestBuried.d);
      }
    }

    const spots = [
      ...view3d.gachapons.map((m, i) => ({ x: m.x, y: m.y + 2.5, z: m.z, r: 4.5, text: 'Capsule Gachapon', fn: () => openGachapon(i) })),
      ...view3d.clamshells.map((c, i) => ({ x: c.x, y: c.y + 2.2, z: c.z, r: 4.8, text: 'Clamshell Shuffle', fn: () => openClamshell(i) })),
      ...view3d.wheels.map((w, i) => ({ x: w.x, y: w.y + 3.0, z: w.z, r: 4.8, text: 'Rainbow Prize Wheel', fn: () => openWheel(i) })),
      ...view3d.bells.map(b => ({ x: b.x, y: b.y + 2.2, z: b.z, r: 4.4, text: `Start ${b.name}`, fn: () => startMinigame(b.id) })),
      { x: view3d.choir.center.x, y: view3d.choir.y + 2.0, z: view3d.choir.center.z, r: 5.5, text: 'Crystal Choir', fn: openChoir },
      { x: view3d.toyBox.x, y: view3d.toyBox.y + 1.6, z: view3d.toyBox.z, r: 4.2, text: 'Spa Toy Box', fn: openToyBox },
      ...(activeToys.has('jukebox') ? [{ x: view3d.spaToys.jukebox.x, y: view3d.spaToys.jukebox.y + 2.0, z: view3d.spaToys.jukebox.z, r: 3.6, text: 'Cycle Jukebox Music', fn: null }] : [])
    ];

    let best = null;
    for (const s of spots) {
      const d = dist2(P.x, P.z, s.x, s.z);
      if (d < s.r && (!best || d < best.d)) best = { ...s, d };
    }
    if (best) setPrompt(app, best.text, Input.usingGP ? 'A' : 'F', best.x, best.y, best.z, best.d);

    if (Input.X()) {
      if (triggerBuriedDig()) return;
      for (const pil of view3d.choir.pillars) {
        if (dist2(P.x, P.z, pil.x, pil.z) < 4.5) { submitSimonNote(pil.idx); return; }
      }
      if (dist2(P.x, P.z, view3d.choir.center.x, view3d.choir.center.z) < 4.5) { openChoir(); return; }
    }
  }

  function isNearXInteract(appRef = app) {
    const { P, G } = appRef;
    if (appRef.state !== 'play' || appRef.Dialog || !P) return false;
    if (dist2(P.x, P.z, ARCADE_SPOTS.puzzles.choir.x, ARCADE_SPOTS.puzzles.choir.z) < 4.5) return true;
    if (view3d.choir.pillars.some(pil => dist2(P.x, P.z, pil.x, pil.z) < 4.5)) return true;
    return ARCADE_SPOTS.puzzles.buried.some(b => !G?.puzzlesSolved?.[b.id] && dist2(P.x, P.z, b.x, b.z) < 4.5);
  }

  function interactNearby(appRef = app) {
    const { P } = appRef;
    for (let i = 0; i < view3d.gachapons.length; i++) {
      if (dist2(P.x, P.z, view3d.gachapons[i].x, view3d.gachapons[i].z) < 4.5) { openGachapon(i); return true; }
    }
    for (let i = 0; i < view3d.clamshells.length; i++) {
      if (dist2(P.x, P.z, view3d.clamshells[i].x, view3d.clamshells[i].z) < 4.8) { openClamshell(i); return true; }
    }
    for (let i = 0; i < view3d.wheels.length; i++) {
      if (dist2(P.x, P.z, view3d.wheels[i].x, view3d.wheels[i].z) < 4.8) { openWheel(i); return true; }
    }
    for (const b of view3d.bells) {
      if (dist2(P.x, P.z, b.x, b.z) < 4.4) { startMinigame(b.id); return true; }
    }
    if (dist2(P.x, P.z, view3d.choir.center.x, view3d.choir.center.z) < 5.5) { openChoir(); return true; }
    if (dist2(P.x, P.z, view3d.toyBox.x, view3d.toyBox.z) < 4.2) { openToyBox(); return true; }
    if (activeToys.has('jukebox') && dist2(P.x, P.z, view3d.spaToys.jukebox.x, view3d.spaToys.jukebox.z) < 3.6) {
      view3d.spaToys.jukebox.pulseT = 0.6;
      const next = SFX.cycleJukeboxMode();
      app.Juice?.collectibleBurst?.(view3d.spaToys.jukebox.x, view3d.spaToys.jukebox.y + 1.5, view3d.spaToys.jukebox.z, '#c77dff');
      pushToast(app, `Jukebox Theme: ${next.toUpperCase()}`, '', '#c77dff');
      return true;
    }
    if (triggerBuriedDig()) return true;
    return false;
  }

  const arcade = {
    view3d,
    reflectionSkipMeshes: view3d.reflectionSkipMeshes,
    overlay: null,
    minigameHud: null,
    buffs,
    freePulls: 0,
    update(dt, appRef = app) {
      const safeDt = clamp(dt || 0.016, 0.001, 0.05);
      openLockT = Math.max(0, openLockT - safeDt);
      view3d.update(safeDt, appRef);
      stepWheelPhysics(safeDt);
      stepClamshellAnim(safeDt);
      stepChoirPlayback(safeDt);
      stepDewOrbs(safeDt);
      stepSpaToys(safeDt);
      stepMinigameRace(safeDt);
      stepBuffs(safeDt);
      if (appRef.state === 'arcade') handleOverlayInput();
      else updatePromptAndDetector(safeDt);
    },
    onWorldRebuild(appRef = app) {
      closeOverlay();
      quitMinigame();
      buffs.giant = 0;
      buffs.chonkyT = 0;
      buffs.superBounce = 0;
      if (appRef.G) appRef.G.chonkyT = 0;
      choirState = null;
      syncActiveToysFromSave();
      view3d.onWorldRebuild(appRef);
      if (view3d.dewOrbs && !appRef.G?.puzzlesSolved?.dewOrbs) {
        view3d.dewOrbs.pedestals.forEach(p => { p.mat.emissiveIntensity = 0.22; });
        view3d.dewOrbs.orbs.forEach(orb => {
          orb.matched = false;
          orb.vx = 0;
          orb.vz = 0;
          orb.x = orb.startX;
          orb.z = orb.startZ;
          orb.y = appRef.surfaceY(orb.x, orb.z) + orb.r;
          orb.mesh.position.set(orb.x, orb.y, orb.z);
          orb.mesh.rotation.set(0, 0, 0);
        });
      }
    },
    interactNearby,
    isNearXInteract,
    spinGacha,
    playClamshell,
    spinWheel,
    startMinigame,
    quitMinigame,
    submitSimonNote,
    unlockSpaToy,
    toggleSpaToy,
    triggerBuriedDig,
    closeOverlay
  };

  syncActiveToysFromSave();
  app.Arcade = arcade;
  return arcade;
}
