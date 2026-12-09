// ============================================================================
// MASTER ENTRYPOINT - WIRES ENGINE, WORLD, ATMOSPHERE, CHARACTERS, GAMEPLAY & HUD
// ============================================================================
import { dist2, WORLD_LAYOUT } from './config.js';
import { loadContinentMaps } from './continent.js';
import { App } from './state.js';
import { SFX } from './audio.js';
import { Input } from './input.js';
import { createEngine } from './engine.js';
import { installHeightFog, createAtmosphere } from './atmosphere.js';
import { makeHeightmapTex, setupStaticWorld, initWorld, updateWorld } from './world.js';
import { initCharacters, updateCharacters } from './characters.js';
import { createJuice, updateJuice } from './juice.js';
import { updatePlay, updateCamera } from './gameplay.js';
import { createCollision } from './collision.js';
import { initWorldZones } from './world-zones.js';
import { initQuests } from './quests.js';
import { initArcade } from './arcade.js';
import { initChallenges } from './challenges.js';
import { initCapture } from './capture.js';
import { initCozyInteractions } from './cozy-interactions.js';
import { initWorldLife } from './world-life.js';
import { initTutorial } from './tutorial.js';
import { initUI } from './ui-dom.js';
import {
  drawHUD,
  updateAndDrawTitle,
  updateAndDrawName,
  updateAndDrawDiff,
  updateAndDrawGlam,
  updateAndDrawRescue,
  updateAndDrawPause
} from './hud.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');

// Exact initialization order:
// installHeightFog() -> createEngine -> createCollision -> makeHeightmapTex -> terrain/world static setup
// -> createAtmosphere -> initWorldZones -> initCharacters -> createJuice -> initWorld -> initQuests -> initArcade -> initUI -> loadQualityPref
installHeightFog();
const engine = createEngine(glCanvas, hudCanvas, App);
App.Collision = createCollision(App);
const { heightTex, biomeColorTex } = await loadContinentMaps(App);
App.heightTex = heightTex;
App.biomeColorTex = biomeColorTex;
App.P.y = App.surfaceY(App.P.x, App.P.z);
setupStaticWorld(engine.scene, App, heightTex);
const atmosphere = createAtmosphere(engine.scene, engine, App, heightTex);
initWorldZones(engine.scene, App, heightTex);
initCharacters(engine.scene, App);
createJuice(engine.scene, App);
initWorld();
initQuests(engine.scene, App);
initArcade(engine.scene, App);
initChallenges(engine.scene, App);
initCapture(engine.scene, App);
initCozyInteractions(engine.scene, App);
initWorldLife(engine.scene, App);
initTutorial(engine.scene, App);
initUI(App);
App.engine.loadQualityPref();

function wrappedInitWorld() {
  App.Collision?.clearDynamic?.();
  App.Capture?.cancel?.();
  App.Cozy?.reset?.();
  App.Tutorial?.reset?.(App);
  initWorld();
  App.Quests?.onWorldRebuild?.(App);
  App.Arcade?.onWorldRebuild?.(App);
}

// Ensure QA bridge surface properties are explicitly present
App.say = App.say;
App.initWorld = wrappedInitWorld;
App.terrainY = App.terrainY;
App.surfaceY = App.surfaceY;
App.setQuality = engine.setQuality;

let frameDt = 0.016;

function update3DScene(t, dt = frameDt) {
  atmosphere.updateAtmosphere(t, App);
  updateWorld(t, App);
  App.WorldZones?.update?.(t, dt, App);
  App.Quests?.update?.(dt, App);
  App.Arcade?.update?.(dt, App);
  App.Challenges?.update?.(dt, t, App);
  updateCharacters(t, App);
  updateCamera(dt, App);
  App.Capture?.update?.(dt, t, App);
  App.Cozy?.update?.(dt, t, App);
  App.WorldLife?.update?.(dt, t, App);
  App.Tutorial?.update?.(dt, t, App);
  updateJuice(dt, t, App);
  engine.renderFrame();
}

let lastT = performance.now();

function loop(now) {
  const rawMs = Math.max(0.01, now - lastT);
  const dt = Math.min(0.05, rawMs / 1000);
  frameDt = dt;
  lastT = now;
  App.gTime += dt;

  Input.update(dt);
  engine.updateEngine(dt, App, rawMs);

  const { G, P, Boss } = App;
  const musicMode = (!Boss.cured && App.state === 'play' && dist2(P.x, P.z, WORLD_LAYOUT.BOSS.arenaX, WORLD_LAYOUT.BOSS.arenaZ) < 38)
    ? 'boss'
    : (G.party && App.biomeAt(P.x, P.z) === 'hub' ? 'party' : App.biomeAt(P.x, P.z));
  SFX.update(dt, musicMode);

  const { W, H } = engine.getSize();
  engine.hudCtx.clearRect(0, 0, W, H);

  if (App.state === 'title') updateAndDrawTitle(App.gTime, update3DScene, App);
  else if (App.state === 'name') { update3DScene(App.gTime); updateAndDrawName(App.gTime, App); }
  else if (App.state === 'diff') { update3DScene(App.gTime); updateAndDrawDiff(App); }
  else if (App.state === 'play') { updatePlay(dt, App); update3DScene(App.gTime); drawHUD(App.gTime, App); }
  else if (App.state === 'glam') { update3DScene(App.gTime); updateAndDrawGlam(App.gTime, App); }
  else if (App.state === 'rescue') updateAndDrawRescue(App.gTime, update3DScene, App);
  else if (App.state === 'pause') updateAndDrawPause(App.gTime, update3DScene, App);
  else if (App.state === 'arcade') update3DScene(App.gTime);

  App.UI?.sync?.(App.gTime, dt, App);
  Input.end();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
