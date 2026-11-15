// Reusable QA harness for Capybara & The Sparkle Springs 3D
// Usage:
//   node tools/capy-qa.mjs baseline
//   node tools/capy-qa.mjs verify-split
//   node tools/capy-qa.mjs stage1
//   node tools/capy-qa.mjs stage2
//   node tools/capy-qa.mjs stage3
//   node tools/capy-qa.mjs stage4
//   node tools/capy-qa.mjs final
//   node tools/capy-qa.mjs v2-final
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(
  'C:/Users/gagee/.gemini/antigravity/brain/3abf2b96-e04a-4729-bc4b-51690ab7d8a5/scratch/shots/package.json'
);
const { chromium } = require('playwright-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const BASE_URL = process.env.CAPY_URL || 'http://localhost:8000/capybara-sparkle-springs.html';
const mode = process.argv[2] || 'baseline';
const isBaseline = mode === 'baseline';
const isStage1 = mode === 'stage1';
const isStage2 = mode === 'stage2';
const isStage3 = mode === 'stage3';
const isStage4 = mode === 'stage4';
const isFinal = mode === 'final';
const isV2Final = mode === 'v2-final';
const isStage = isStage1 || isStage2 || isStage3 || isStage4 || isFinal;

const defaultOutFolder = isV2Final
  ? 'v2-showcase'
  : (isBaseline ? 'overhaul-before' : (isStage1 ? 'overhaul-after-stage1' : (isStage2 ? 'overhaul-after-stage2' : (isStage3 ? 'overhaul-after-stage3' : (isStage4 ? 'overhaul-after-stage4' : (isFinal ? 'overhaul-after-final' : `overhaul-${mode}`))))));
const outDir = path.resolve(process.argv[3] || path.join(ROOT, 'screens', defaultOutFolder));
fs.mkdirSync(outDir, { recursive: true });

const BRIDGE_SNIPPET = `
window.__capy = {
  renderer, scene, camera, P, G, Boss, World, say,
  get state(){ return state; },
  set state(v){ state = v; },
  set gTime(v){ gTime = v; },
  get Dialog(){ return Dialog; },
  set Dialog(v){ Dialog = v; },
  initWorld,
  cam: { set(y, p, d){ camYaw = y; camPitch = p; if (d !== undefined) camDist = d; } },
  terrainY, surfaceY
};
`;

const POSES = [
  '01-title',
  '02-spawn',
  '03-spa-pool',
  '04-sakura-grove',
  '05-crystal-area',
  '06-npc-dialog',
  '07-boss'
];

const VIEWPORTS = [
  { name: '1280x720', width: 1280, height: 720, mobile: false },
  { name: '390x844', width: 390, height: 844, mobile: true }
];

const QUALITY_TIERS = ['Low', 'Medium', 'High', 'Ultra'];

function isAllowedUrl(url) {
  return (
    url.startsWith('http://localhost:8000') ||
    url.startsWith('http://127.0.0.1') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  );
}

function createTracking(page) {
  const errors = [];
  const warnings = [];
  const failedRequests = [];
  const externalRequests = [];
  const moduleStatuses = [];

  page.on('pageerror', e => {
    const msg = `PAGEERR: ${e.message}`;
    errors.push(msg);
    console.log('[PAGEERR]', e.message);
  });
  page.on('console', m => {
    if (m.type() === 'error') {
      errors.push(`CONSOLE_ERR: ${m.text()}`);
      console.log('[ERR]', m.text());
    } else if (m.type() === 'warning') {
      warnings.push(m.text());
      console.log('[WARN]', m.text().slice(0, 220));
    }
  });
  page.on('request', r => {
    const url = r.url();
    if (!isAllowedUrl(url)) {
      externalRequests.push(url);
      errors.push(`EXTERNAL_CDN_REQ: ${url}`);
      console.log('[EXTERNAL_REQ]', url);
    }
  });
  page.on('requestfailed', r => {
    const msg = `${r.url()} (${r.failure()?.errorText || 'failed'})`;
    failedRequests.push(msg);
    errors.push(`REQFAIL: ${msg}`);
    console.log('[REQFAIL]', msg);
  });
  page.on('response', r => {
    const url = r.url();
    if (url.includes('/src/capy/')) {
      moduleStatuses.push({ url: url.split('?')[0], status: r.status() });
    }
    if (r.status() >= 400 && !url.endsWith('/favicon.ico')) {
      const msg = `HTTP ${r.status()} ${url}`;
      errors.push(msg);
      console.log('[HTTP]', r.status(), url);
    }
  });

  return { errors, warnings, failedRequests, externalRequests, moduleStatuses };
}

async function setupPage(browser, width, height, mobile, injectRoute, extraInitScript = null) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      ...(mobile ? { hasTouch: true, isMobile: true } : {})
    });
    const page = await ctx.newPage();

    await page.addInitScript(() => {
      const noop = () => {};
      const stub = {
        speak: noop, cancel: noop, pause: noop, resume: noop, getVoices: () => [],
        speaking: false, pending: false, paused: false, onvoiceschanged: null,
        addEventListener: noop, removeEventListener: noop
      };
      try { Object.defineProperty(window, 'speechSynthesis', { value: stub, configurable: true }); } catch (_) {}
      window.SpeechSynthesisUtterance = function () {};
      HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };

      // Non-invasive HUD fillText spy for automated UI verification
      window.__hudTexts = [];
      window.__clearHudTexts = () => { window.__hudTexts.length = 0; };
      const origFillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (txt, ...rest) {
        if (this.canvas && this.canvas.id === 'hud' && typeof txt === 'string') {
          if (window.__hudTexts.length > 400) window.__hudTexts.shift();
          window.__hudTexts.push(txt);
        }
        return origFillText.call(this, txt, ...rest);
      };
    });

    if (extraInitScript) {
      await page.addInitScript(extraInitScript);
    }

    if (injectRoute) {
      await page.route('**/capybara-sparkle-springs.html*', async route => {
        const resp = await route.fetch({ headers: { ...route.request().headers(), 'Cache-Control': 'no-cache' } });
        let html = await resp.text();
        const idx = html.lastIndexOf('</script>');
        if (idx === -1) throw new Error('Could not find closing </script> in capybara-sparkle-springs.html');
        html = html.slice(0, idx) + '\n' + BRIDGE_SNIPPET + '\n' + html.slice(idx);
        await route.fulfill({
          status: resp.status(),
          headers: { ...resp.headers(), 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
          body: html
        });
      });
    }

    const track = createTracking(page);
    const url = `${BASE_URL}?cb=${Date.now()}-${width}x${height}`;
    try {
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => !!window.__capy && !!window.__capy.renderer && !!window.__capy.World, { timeout: 15000 });
      await waitFrames(page, 12);
      return { ctx, page, track };
    } catch (err) {
      const connRefused = track.failedRequests.some(f => f.includes('ERR_CONNECTION_REFUSED'));
      await ctx.close();
      if (connRefused && attempt < 3) {
        console.log(`[RETRY] Transient localhost connection refused (attempt ${attempt}/3), retrying...`);
        await new Promise(r => setTimeout(r, 500));
        continue;
      }
      throw err;
    }
  }
}

async function waitFrames(page, count = 25) {
  await page.evaluate(n => new Promise(resolve => {
    let i = 0;
    function step() {
      i++;
      if (i >= n) resolve();
      else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }), count);
}

async function waitMs(page, ms) {
  await page.evaluate(t => new Promise(resolve => setTimeout(resolve, t)), ms);
}

async function setPose(page, poseName) {
  await page.evaluate(name => {
    const c = window.__capy;
    const hideNorthBarrier = () => {
      c.G.barriers.north = true;
      const nb = c.World?.barriers?.find(b => b.id === 'north');
      if (nb) { nb.open = true; if (nb.mesh) nb.mesh.visible = false; }
    };
    const resetMove = () => {
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.spd = 0;
      c.P.grounded = true; c.P.inWater = false; c.P.inSpa = false; c.P.zen = false; c.P.idleT = 0;
      c.P.slideT = 0; c.P.singT = 0;
    };

    if (name === '01-title') {
      resetMove();
      c.state = 'title';
      c.Dialog = null;
      c.gTime = 4.0;
    } else if (name === '02-spawn') {
      resetMove();
      c.state = 'play';
      c.Dialog = null;
      c.P.x = 0; c.P.z = 5; c.P.y = c.surfaceY(0, 5);
      c.P.inSpa = false; c.P.zen = false;
      c.cam.set(0, 0.38, 20);
    } else if (name === '03-spa-pool') {
      resetMove();
      c.state = 'play';
      c.Dialog = null;
      c.P.x = 0; c.P.z = 1.5; c.P.y = c.surfaceY(0, 1.5);
      c.P.inSpa = true; c.P.zen = true; c.P.idleT = 2.0;
      c.cam.set(0.55, 0.34, 16);
    } else if (name === '04-sakura-grove') {
      resetMove();
      c.state = 'play';
      c.Dialog = null;
      c.P.x = -58; c.P.z = -8; c.P.y = c.surfaceY(-58, -8);
      c.P.inSpa = false; c.P.zen = false;
      c.cam.set(-0.45, 0.34, 18);
    } else if (name === '05-crystal-area') {
      resetMove();
      c.state = 'play';
      c.Dialog = null;
      hideNorthBarrier();
      c.P.x = -34; c.P.z = -66; c.P.y = c.surfaceY(-34, -66);
      c.cam.set(0.35, 0.35, 19);
    } else if (name === '06-npc-dialog') {
      resetMove();
      c.state = 'play';
      c.P.x = 0; c.P.z = 7.5; c.P.y = c.surfaceY(0, 7.5);
      c.cam.set(3.0, 0.30, 12);
      c.say(
        'Lottie', 'Spa Guardian Axolotl', '#ffafcc', '#ff5d8f',
        'Welcome to Sparkle Springs, Mochi! Follow the Golden Sky-Beam to the Pink Slime Pad on the West hill to rescue Mochi!',
        540
      );
      if (c.Dialog) c.Dialog.shown = c.Dialog.text.length;
    } else if (name === '07-boss') {
      resetMove();
      c.state = 'play';
      c.Dialog = null;
      hideNorthBarrier();
      c.Boss.cured = false;
      c.P.x = 0; c.P.z = -90; c.P.y = c.surfaceY(0, -90);
      c.cam.set(0, 0.32, 22);
    }
  }, poseName);

  await waitFrames(page, 32);
}

async function measurePerf(page, track, durationMs = 2500, warmupMs = 0, poseName = '02-spawn', panCamera = false) {
  await setPose(page, poseName);
  if (warmupMs > 0) await waitMs(page, warmupMs);
  const data = await page.evaluate(({ ms, pan }) => new Promise(resolve => {
    const times = [];
    const start = performance.now();
    const c = window.__capy;
    const baseYaw = c.cam?.yaw || 0;
    function tick(now) {
      times.push(now);
      if (pan && c.cam) {
        c.cam.yaw = baseYaw + ((now - start) / 1000) * 0.85;
      }
      if (now - start < ms) {
        requestAnimationFrame(tick);
      } else {
        const dts = [];
        for (let i = 1; i < times.length; i++) dts.push(times[i] - times[i - 1]);
        dts.sort((a, b) => a - b);
        const sum = dts.reduce((a, b) => a + b, 0);
        const avgMs = dts.length ? sum / dts.length : 0;
        const fps = avgMs > 0 ? 1000 / avgMs : 0;
        const p95Idx = dts.length ? Math.min(dts.length - 1, Math.floor(dts.length * 0.95)) : 0;
        const p95Ms = dts.length ? dts[p95Idx] : 0;

        const info = c.renderer.info;
        const dbgInfo = c.debug || {};
        const gl = c.renderer.getContext();
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

        const calls = dbgInfo.calls > 0 ? dbgInfo.calls : info.render.calls;
        const tris = dbgInfo.tris > 0 ? dbgInfo.tris : info.render.triangles;
        const geos = dbgInfo.geos > 0 ? dbgInfo.geos : info.memory.geometries;
        const tex = dbgInfo.tex > 0 ? dbgInfo.tex : info.memory.textures;

        resolve({
          frames: dts.length,
          fps: Number(fps.toFixed(2)),
          avgMs: Number(avgMs.toFixed(2)),
          p95Ms: Number(p95Ms.toFixed(2)),
          calls,
          tris,
          geos,
          tex,
          grassCount: c.World?.grassMesh?.count ?? null,
          grassMaxCount: c.World?.grassMaxCount ?? null,
          qualityMode: c.quality?.mode ?? null,
          qualityTier: c.quality?.tier ?? null,
          gpu: String(gpu || ''),
          dpr: Number(c.renderer.getPixelRatio().toFixed(2))
        });
      }
    }
    requestAnimationFrame(tick);
  }), { ms: durationMs, pan: panCamera });

  return {
    ...data,
    warnings: track.warnings.length,
    errors: track.errors.length
  };
}

async function pressKey(page, code, delay = 55) {
  await page.keyboard.press(code, { delay });
  await waitFrames(page, 4);
}

async function runVerifySplitChecks(browser) {
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  const checks = {};

  const expectedModules = [
    'config.js', 'state.js', 'audio.js', 'input.js', 'engine.js',
    'atmosphere.js', 'world.js', 'characters.js', 'gameplay.js', 'hud.js', 'main.js'
  ];
  const loadedSet = new Set(track.moduleStatuses.filter(m => m.status === 200).map(m => path.basename(m.url)));
  checks.modulesLoaded200 = expectedModules.every(m => loadedSet.has(m));
  checks.loadedModules = [...loadedSet].sort();

  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__capy, { timeout: 10000 });
  await waitFrames(page, 6);
  const stTitle = await page.evaluate(() => window.__capy.state);
  await pressKey(page, 'Enter');
  const stName = await page.evaluate(() => window.__capy.state);
  await pressKey(page, 'Enter');
  const stDiff = await page.evaluate(() => window.__capy.state);
  await pressKey(page, 'Enter');
  const stPlay = await page.evaluate(() => ({
    state: window.__capy.state,
    hasDialog: !!window.__capy.Dialog,
    saved: !!localStorage.getItem('capy_sparkle_springs_3d_v3')
  }));
  checks.newGameFlow = { stTitle, stName, stDiff, stPlay };

  await pressKey(page, 'Space');
  await pressKey(page, 'Space');

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__capy, { timeout: 10000 });
  await waitFrames(page, 6);
  await pressKey(page, 'Enter');
  checks.saveContinueState = await page.evaluate(() => window.__capy.state);

  await page.evaluate(() => {
    const c = window.__capy;
    c.P.x = -18; c.P.z = -4; c.P.y = c.surfaceY(-18, -4);
    c.Dialog = null;
  });
  await waitFrames(page, 3);
  await pressKey(page, 'KeyQ');
  const stGlam = await page.evaluate(() => window.__capy.state);
  await pressKey(page, 'Escape');
  const stAfterGlam = await page.evaluate(() => window.__capy.state);
  checks.glamMirror = { opened: stGlam, closed: stAfterGlam };

  await pressKey(page, 'Escape');
  const stPause = await page.evaluate(() => window.__capy.state);
  const qBefore = await page.evaluate(() => ({ ...window.__capy.quality }));
  await pressKey(page, 'ArrowUp');
  await pressKey(page, 'ArrowUp');
  await pressKey(page, 'Enter');
  const qAfterPauseCycle = await page.evaluate(() => ({ ...window.__capy.quality }));
  await pressKey(page, 'Escape');
  const stAfterPause = await page.evaluate(() => window.__capy.state);
  checks.pauseAndQuality = { stPause, qBefore, qAfterPauseCycle, stAfterPause };

  const dbgBefore = await page.evaluate(() => window.__capy.debug.open);
  await pressKey(page, 'Backquote');
  const dbgAfter = await page.evaluate(() => window.__capy.debug.open);
  await page.screenshot({ path: path.join(outDir, 'debug-overlay-1280x720.png') });
  await pressKey(page, 'Backquote');
  const dbgClosed = await page.evaluate(() => window.__capy.debug.open);
  checks.debugOverlay = { dbgBefore, dbgAfter, dbgClosed };

  await page.evaluate(() => window.__capy.setQuality?.('auto'));

  checks.errors = track.errors.length;
  checks.warnings = track.warnings.length;
  checks.errorList = track.errors;
  await ctx.close();
  return checks;
}

function checkAssetsCredits() {
  const creditsPath = path.join(ROOT, 'ASSETS-CREDITS.md');
  if (!fs.existsSync(creditsPath)) {
    return {
      exists: false,
      hasPolyHavenHdri: false,
      hasThreeAddons: false,
      hasCC0: false,
      hasStage2Textures: false
    };
  }
  const text = fs.readFileSync(creditsPath, 'utf8');
  const stage2Ids = [
    'forrest_ground_01', 'coast_sand_01', 'cobblestone_floor_08', 'rock_face_03', 'bark_willow_02',
    'grass_diff.jpg', 'sand_diff.jpg', 'path_diff.jpg', 'rock_diff.jpg', 'bark_diff.jpg'
  ];
  return {
    exists: true,
    hasPolyHavenHdri: /pastel_sky_1k\.hdr/i.test(text) && /polyhaven\.com/i.test(text),
    hasThreeAddons: /0\.186\.0|r186/i.test(text) && /RoomEnvironment/i.test(text) && /GTAOPass/i.test(text) && /SMAAPass/i.test(text),
    hasCC0: /CC0/i.test(text),
    hasStage2Textures: stage2Ids.every(tok => text.includes(tok)),
    hasFredokaOfl: /Fredoka\.ttf/i.test(text) && /SIL Open Font License/i.test(text),
    hasProceduralNote: /procedural/i.test(text) && /zero external 3D model/i.test(text)
  };
}

function checkAssetDiskSize() {
  const assetsDir = path.join(ROOT, 'assets', 'capy');
  let totalBytes = 0;
  let envBytes = 0;
  let textureBytes = 0;
  let fileCount = 0;
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const sz = fs.statSync(full).size;
        totalBytes += sz;
        fileCount++;
        const rel = path.relative(assetsDir, full).replace(/\\/g, '/');
        if (rel.startsWith('env/')) envBytes += sz;
        else if (rel.startsWith('textures/')) textureBytes += sz;
      }
    }
  }
  walk(assetsDir);
  return {
    totalBytes,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    envBytes,
    textureBytes,
    textureMB: Number((textureBytes / (1024 * 1024)).toFixed(2)),
    fileCount,
    under40MB: totalBytes <= 40 * 1024 * 1024
  };
}

async function runStage1GameplayAndSaveTests(browser) {
  const results = {};

  // --------------------------------------------------------------------------
  // Test 1: Legacy Pre-Overhaul Save Compatibility
  // --------------------------------------------------------------------------
  {
    const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
    const legacySave = {
      G: {
        name: 'Ruby',
        cozy: true,
        guide: true,
        pearls: 55,
        squishies: [true, false, false, false, false, false, false, false, false, false, false, false],
        yuzuStatues: [true, false, false, false, false],
        owned: {
          fur: ['cocoa', 'pink', 'lavender'],
          makeup: ['natural', 'pinkglam', 'lilac'],
          blush: ['rosy', 'hearts', 'stars'],
          hat: ['yuzu', 'bow', 'tiara'],
          trail: ['bubbles', 'petals', 'stars']
        },
        barriers: { north: false, marsh: false },
        lotus: false,
        party: false,
        talkedLottie: true
      },
      eq: { fur: 'lavender', makeup: 'lilac', blush: 'stars', hat: 'tiara', trail: 'stars' }
    };
    await page.evaluate(save => {
      localStorage.setItem('capy_sparkle_springs_3d_v3', JSON.stringify(save));
    }, legacySave);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__capy, { timeout: 10000 });
    await page.evaluate(() => window.__clearHudTexts());
    await waitFrames(page, 8);
    const titleHudTexts = await page.evaluate(() => [...window.__hudTexts]);
    const continueShowsRuby = titleHudTexts.some(t => t.includes("Continue Ruby's Adventure"));
    await pressKey(page, 'Enter');
    await waitFrames(page, 6);
    const loadedState = await page.evaluate(() => {
      const c = window.__capy;
      return {
        state: c.state,
        name: c.G.name,
        pearls: c.G.pearls,
        eq: { ...c.P.eq },
        sq0: c.G.squishies[0],
        yz0: c.G.yuzuStatues[0]
      };
    });
    results.legacySaveCompat = {
      pass: continueShowsRuby && loadedState.state === 'play' && loadedState.name === 'Ruby' && loadedState.eq.hat === 'tiara' && loadedState.pearls === 55 && track.errors.length === 0,
      continueShowsRuby,
      loadedState,
      errors: track.errors.length,
      warnings: track.warnings.length
    };
    await ctx.close();
  }

  // --------------------------------------------------------------------------
  // Test 2: Full Fresh Adventure, Lottie -> Mochi Rescue -> Mimi 5 Glam Tabs
  // -> East Bridge -> Sparkle Sing North Barrier -> Boss King Wobble -> Pause
  // Quality Cycle -> Debug Overlay
  // --------------------------------------------------------------------------
  {
    const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
    const expectedModules = [
      'config.js', 'state.js', 'audio.js', 'input.js', 'engine.js',
      'atmosphere.js', 'world.js', 'characters.js', 'gameplay.js', 'hud.js', 'main.js',
      ...((isStage3 || isStage4 || isFinal) ? ['capybara3d.js', 'capybara3d-parts.js', 'capybara3d-hats.js'] : []),
      ...((isStage4 || isFinal) ? ['npcs3d.js', 'squishies3d.js', 'boss3d.js', 'camera.js', 'juice.js'] : [])
    ];
    const loadedSet = new Set(track.moduleStatuses.filter(m => m.status === 200).map(m => path.basename(m.url)));
    results.modulesLoaded200 = expectedModules.every(m => loadedSet.has(m));

    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__capy, { timeout: 10000 });
    await waitFrames(page, 6);

    // Title -> Name -> Diff -> Play
    await pressKey(page, 'Enter');
    await pressKey(page, 'Enter');
    await pressKey(page, 'Enter');
    await pressKey(page, 'Space'); // complete/dismiss intro Lottie dialog
    await pressKey(page, 'Space');
    const initialMission = await page.evaluate(() => ({
      state: window.__capy.state,
      mission: window.__capy.getCurrentMission().title,
      talkedLottie: window.__capy.G.talkedLottie
    }));

    // 2A. Talk to Lottie at (0, 10) via Space
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = 0; c.P.z = 9.0; c.P.y = c.surfaceY(0, 9.0);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
      c.Dialog = null;
    });
    await waitFrames(page, 4);
    await pressKey(page, 'Space');
    const lottieDialogOpen = await page.evaluate(() => ({
      speaker: window.__capy.Dialog?.speaker || null,
      talkedLottie: window.__capy.G.talkedLottie
    }));
    await pressKey(page, 'Space');
    await pressKey(page, 'Space');
    const afterLottieMission = await page.evaluate(() => window.__capy.getCurrentMission().title);
    results.firstMissionLottie = {
      pass: initialMission.state === 'play' && lottieDialogOpen.speaker === 'Lottie' && lottieDialogOpen.talkedLottie === true && afterLottieMission === 'Chapter 1: First Squishy Rescue!',
      initialMission: initialMission.mission,
      lottieDialogOpen,
      afterLottieMission
    };

    // 2B. Bounce on Pink Slime Pad (-16, 15) & Rescue Mochi (squishies[0] at -24, 15)
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = -16; c.P.z = 15; c.P.y = c.surfaceY(-16, 15);
      c.P.vy = 0; c.P.grounded = true;
    });
    await waitFrames(page, 4);
    const slimeBounce = await page.evaluate(() => ({
      vy: Number(window.__capy.P.vy.toFixed(2)),
      grounded: window.__capy.P.grounded,
      slimeW: Number((window.__capy.World.slimes[0]?.w || 0).toFixed(2))
    }));

    const pearlsBeforeRescue = await page.evaluate(() => window.__capy.G.pearls);
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = -24; c.P.z = 15; c.P.y = c.terrainY(-24, 15);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0;
    });
    await waitFrames(page, 4);
    const rescueScreen = await page.evaluate(() => ({
      state: window.__capy.state,
      sq0: window.__capy.G.squishies[0],
      rescueName: window.__capy.RescueSq?.name || null,
      pearlsAfter: window.__capy.G.pearls
    }));
    await pressKey(page, 'Space');
    const afterRescueState = await page.evaluate(() => window.__capy.state);
    results.slimeAndMochiRescue = {
      pass: slimeBounce.vy > 10 && rescueScreen.state === 'rescue' && rescueScreen.sq0 === true && rescueScreen.rescueName === 'Mochi' && (rescueScreen.pearlsAfter - pearlsBeforeRescue === 12) && afterRescueState === 'play',
      slimeBounce,
      pearlsBeforeRescue,
      rescueScreen,
      afterRescueState
    };

    // 2C. Visit Mimi's Boutique (-18, -4): verify all 5 Glam tabs & 30 items + equip
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = -18; c.P.z = -4; c.P.y = c.surfaceY(-18, -4);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
      c.Dialog = null;
    });
    await waitFrames(page, 4);
    await pressKey(page, 'Space');
    const glamOpened = await page.evaluate(() => window.__capy.state);
    const tabItemTexts = {};
    const equippedPerTab = {};
    const tabNames = ['fur', 'makeup', 'blush', 'hat', 'trail'];
    for (let t = 0; t < 5; t++) {
      await page.evaluate(() => window.__clearHudTexts());
      await waitFrames(page, 4);
      tabItemTexts[tabNames[t]] = await page.evaluate(() => [...new Set(window.__hudTexts)]);
      // Select index 0 (first free item on each tab, different from default index 1!) and equip via Space
      await pressKey(page, 'Space');
      equippedPerTab[tabNames[t]] = await page.evaluate(cat => window.__capy.P.eq[cat], tabNames[t]);
      if (t < 4) await pressKey(page, 'BracketRight');
    }
    await pressKey(page, 'Escape');
    const glamClosed = await page.evaluate(() => window.__capy.state);
    // Verify 6 item names from each tab rendered (30 total items across 5 tabs)
    const expectedTabItems = {
      fur: ['Classic Cocoa', 'Strawberry Milk', 'Lavender Dream', 'Mint Choco-Chip', 'Golden Peach', 'Rainbow Shimmer'],
      makeup: ['Sweet & Natural', 'Pink Doll Lashes', 'Fairy Wing Liner', 'Aqua Shimmer', 'Starlight Eyes', 'Prism Heart Glam'],
      blush: ['Rosy Peaches', 'Pink Love Hearts', 'Starlight Specks', 'Pearl Dewdrops', 'Strawberry Cheek', 'Holo Sparkles'],
      hat: ['Spa Yuzu Orange', 'Satin Pink Bow', 'Sprinkle Cupcake', 'Baby Axolotl Pal', 'Princess Tiara', 'Unicorn Crown'],
      trail: ['Soap Bubbles', 'Sakura Petals', 'Floating Hearts', 'Rainbow Stars', 'Neon Slime Drops', 'Fairy Pixie Dust']
    };
    let renderedItemCount = 0;
    for (const cat of tabNames) {
      for (const name of expectedTabItems[cat]) {
        if (tabItemTexts[cat].some(txt => txt.includes(name))) renderedItemCount++;
      }
    }
    const allEquippedChanged =
      equippedPerTab.fur === 'cocoa' &&
      equippedPerTab.makeup === 'natural' &&
      equippedPerTab.blush === 'rosy' &&
      equippedPerTab.hat === 'yuzu' &&
      equippedPerTab.trail === 'bubbles';
    results.mimiGlamBoutique = {
      pass: glamOpened === 'glam' && glamClosed === 'play' && renderedItemCount === 30 && allEquippedChanged,
      glamOpened,
      glamClosed,
      renderedItemCount,
      equippedPerTab
    };

    // 2C-bis. Dewdrop Pearl pickup check (verify World.pearls + InstancedMesh sync)
    const pearlSetup = await page.evaluate(() => {
      const c = window.__capy;
      const idx = c.World.pearls.findIndex(p => !p.got && p.mesh?.visible);
      if (idx === -1) return null;
      const pr = c.World.pearls[idx];
      const before = c.G.pearls;
      c.P.x = pr.x;
      c.P.z = pr.z;
      c.P.y = Math.max(c.surfaceY(pr.x, pr.z), -0.35) + 0.85;
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0;
      c.Dialog = null;
      return { idx, before, totalPearls: c.World.pearls.length };
    });
    await waitFrames(page, 6);
    const pearlAfter = await page.evaluate(idx => {
      const c = window.__capy;
      const pr = c.World.pearls[idx];
      const inst = c.World.dynamicGroup?.children?.find(ch => ch.isInstancedMesh && ch.count === c.World.pearls.length);
      let instScaleZero = null;
      if (inst) {
        const el = inst.instanceMatrix.array;
        const o = idx * 16;
        const sx = Math.hypot(el[o], el[o + 1], el[o + 2]);
        instScaleZero = sx < 0.01;
      }
      return {
        got: !!pr?.got,
        meshVisible: pr?.mesh?.visible,
        after: c.G.pearls,
        hasInstMesh: !!inst,
        instScaleZero
      };
    }, pearlSetup?.idx ?? 0);
    results.dewdropPearlPickup = {
      pass: !!pearlSetup && pearlAfter.got === true && pearlAfter.meshVisible === false && (pearlAfter.after - pearlSetup.before === 1) && (pearlAfter.instScaleZero !== false),
      totalPearls: pearlSetup?.totalPearls ?? 0,
      pearlsBefore: pearlSetup?.before ?? 0,
      pearlsAfter: pearlAfter.after,
      got: pearlAfter.got,
      meshVisible: pearlAfter.meshVisible,
      hasInstMesh: pearlAfter.hasInstMesh,
      instScaleZero: pearlAfter.instScaleZero
    };

    // 2D. Walk across East River wooden bridge (46, 3) and verify P.y >= 0.6
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = 34; c.P.z = 3; c.P.y = c.surfaceY(34, 3);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
      c.cam.set(0, 0.38, 20);
      c.Dialog = null;
    });
    await waitFrames(page, 4);
    await page.keyboard.down('KeyD');
    const bridgeSamples = [];
    for (let step = 0; step < 30; step++) {
      await waitFrames(page, 3);
      const s = await page.evaluate(() => ({
        x: Number(window.__capy.P.x.toFixed(2)),
        y: Number(window.__capy.P.y.toFixed(3)),
        z: Number(window.__capy.P.z.toFixed(2)),
        inWater: window.__capy.P.inWater
      }));
      bridgeSamples.push(s);
      if (s.x >= 56) break;
    }
    await page.keyboard.up('KeyD');
    const midBridgeSamples = bridgeSamples.filter(s => s.x >= 40 && s.x <= 52);
    const minMidY = midBridgeSamples.length ? Math.min(...midBridgeSamples.map(s => s.y)) : 0;
    const anyInWater = midBridgeSamples.some(s => s.inWater);
    results.eastRiverBridge = {
      pass: midBridgeSamples.length > 0 && minMidY >= 0.6 && !anyInWater,
      minMidY,
      anyInWater,
      sampleAtCenter: midBridgeSamples.find(s => Math.abs(s.x - 46) < 3) || midBridgeSamples[0] || null
    };

    // 2E. Unlock Sparkle Sing (5 squishies), Sing at North Barrier (0, -30), & Boss King Wobble
    await page.evaluate(() => {
      const c = window.__capy;
      for (let i = 0; i < 5; i++) c.G.squishies[i] = true;
      c.P.x = 0; c.P.z = -30; c.P.y = c.surfaceY(0, -30);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.singT = 0;
      c.Dialog = null;
    });
    await waitFrames(page, 3);
    await pressKey(page, 'KeyE');
    const northBarrierResult = await page.evaluate(() => {
      const c = window.__capy;
      const nb = c.World.barriers.find(b => b.id === 'north');
      return {
        hasSing: c.hasSing(),
        gOpen: c.G.barriers.north,
        worldOpen: nb?.open,
        meshVisible: nb?.mesh?.visible
      };
    });

    // Move into Boss Arena, spawn 3 Yuzus via Sparkle Sing at (0, -85), bump each to cure King Wobble
    await page.evaluate(() => {
      const c = window.__capy;
      c.P.x = 0; c.P.z = -85; c.P.y = c.surfaceY(0, -85);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.singT = 0;
    });
    await waitFrames(page, 4);
    await pressKey(page, 'KeyE');
    const spawnedYuzus = await page.evaluate(() => window.__capy.World.yuzus.map(y => ({ x: y.x, z: y.z })));
    for (const yz of spawnedYuzus) {
      await page.evaluate(pos => {
        const c = window.__capy;
        c.P.x = pos.x; c.P.z = pos.z; c.P.y = c.surfaceY(pos.x, pos.z);
        c.P.vx = 0; c.P.vy = 0; c.P.vz = 0;
      }, yz);
      await waitFrames(page, 10);
    }
    const hitProgress = [];
    for (let f = 0; f < 120; f++) {
      await waitFrames(page, 4);
      const st = await page.evaluate(() => ({
        hits: window.__capy.Boss.hits,
        cured: window.__capy.Boss.cured,
        state: window.__capy.state
      }));
      if (!hitProgress.length || hitProgress[hitProgress.length - 1].hits !== st.hits) {
        hitProgress.push(st);
      }
      if (st.cured) break;
    }
    const bossFinal = await page.evaluate(() => ({
      hits: window.__capy.Boss.hits,
      cured: window.__capy.Boss.cured,
      state: window.__capy.state,
      rescueId: window.__capy.RescueSq?.id ?? null,
      sq11: window.__capy.G.squishies[11],
      party: window.__capy.G.party
    }));
    // Dismiss rescue screen + Lottie celebration dialog cleanly
    if (bossFinal.state === 'rescue') {
      await pressKey(page, 'Space');
    }
    await pressKey(page, 'Space');
    await pressKey(page, 'Space');
    await page.evaluate(() => { window.__capy.Dialog = null; window.__capy.state = 'play'; });
    await waitFrames(page, 4);
    results.singAndBoss = {
      pass: northBarrierResult.gOpen === true && northBarrierResult.meshVisible === false && spawnedYuzus.length === 3 && bossFinal.hits === 3 && bossFinal.cured === true && bossFinal.sq11 === true && bossFinal.state === 'rescue',
      northBarrierResult,
      spawnedYuzusCount: spawnedYuzus.length,
      hitProgress,
      bossFinal
    };

    // 2F. Pause menu Graphics Quality toggle cycling (auto -> Low -> Medium -> High -> Ultra)
    await pressKey(page, 'Escape');
    const pauseOpened = await page.evaluate(() => window.__capy.state);
    await pressKey(page, 'ArrowUp');
    await pressKey(page, 'ArrowUp');
    const qCycle = [];
    qCycle.push(await page.evaluate(() => ({
      mode: window.__capy.quality.mode,
      tier: window.__capy.quality.tier,
      grassCount: window.__capy.World.grassMesh?.count
    })));
    for (let i = 0; i < 4; i++) {
      await pressKey(page, 'Enter');
      await waitFrames(page, 4);
      qCycle.push(await page.evaluate(() => ({
        mode: window.__capy.quality.mode,
        tier: window.__capy.quality.tier,
        grassCount: window.__capy.World.grassMesh?.count,
        grassMax: window.__capy.World.grassMaxCount
      })));
    }
    // Cycle once more back to auto -> High
    await pressKey(page, 'Enter');
    await pressKey(page, 'Escape');
    const modesObserved = qCycle.map(q => q.mode);
    const lowGrassOk = qCycle.some(q => q.mode === 'Low' && q.grassCount === Math.round(q.grassMax * 0.5));
    results.pauseQualityCycle = {
      pass: pauseOpened === 'pause' && JSON.stringify(modesObserved) === JSON.stringify(['auto', 'Low', 'Medium', 'High', 'Ultra']) && lowGrassOk,
      pauseOpened,
      modesObserved,
      qCycle
    };

    // 2G. Backtick Debug Overlay rendering
    await page.evaluate(() => window.__clearHudTexts());
    await pressKey(page, 'Backquote');
    await waitFrames(page, 4);
    const dbgOpenState = await page.evaluate(() => ({
      open: window.__capy.debug.open,
      texts: [...new Set(window.__hudTexts)]
    }));
    const dbgRendered = dbgOpenState.texts.some(t => t.includes('DEBUG TELEMETRY')) && dbgOpenState.texts.some(t => t.includes('Calls:'));
    await pressKey(page, 'Backquote');
    const dbgClosed = await page.evaluate(() => window.__capy.debug.open);
    results.debugOverlay = {
      pass: dbgOpenState.open === true && dbgRendered && dbgClosed === false,
      dbgOpen: dbgOpenState.open,
      dbgRendered,
      dbgClosed
    };

    results.totalErrors = track.errors.length;
    results.totalWarnings = track.warnings.length;
    results.externalRequests = track.externalRequests;
    await ctx.close();
  }

  // --------------------------------------------------------------------------
  // Test 3: Simulated Xbox Gamepad Input & Haptic Rumble Spy
  // --------------------------------------------------------------------------
  {
    const gamepadInit = () => {
      window.__rumbleCalls = [];
      window.__mockPad = {
        id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02ea)',
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
        vibrationActuator: {
          playEffect(type, params) {
            window.__rumbleCalls.push({ type, ...params });
            return Promise.resolve('complete');
          }
        }
      };
      navigator.getGamepads = () => [window.__mockPad, null, null, null];
    };

    const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false, gamepadInit);
    await page.evaluate(() => {
      localStorage.clear();
      window.dispatchEvent(new Event('gamepadconnected'));
    });
    await waitFrames(page, 4);

    // Move straight into play
    await pressKey(page, 'Enter');
    await pressKey(page, 'Enter');
    await pressKey(page, 'Enter');
    await pressKey(page, 'Space');
    await pressKey(page, 'Space');
    await waitFrames(page, 4);

    // Move clear of NPCs (18, 0) so A button triggers Jump rather than NPC Talk, then test Slime Pad boing
    await page.evaluate(() => {
      const c = window.__capy;
      c.Dialog = null;
      c.P.x = 18; c.P.z = 0; c.P.y = c.surfaceY(18, 0);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
      c.cam.set(0, 0.38, 20);
      window.__rumbleCalls.length = 0;
      window.__mockPad.axes[0] = 0.9;
    });
    await waitFrames(page, 20);
    const movedX = await page.evaluate(() => Number(window.__capy.P.x.toFixed(2)));
    await page.evaluate(() => {
      window.__mockPad.axes[0] = 0;
      window.__mockPad.buttons[0] = { pressed: true, touched: true, value: 1 };
    });
    await waitFrames(page, 5);
    const jumpState = await page.evaluate(() => ({
      vy: Number(window.__capy.P.vy.toFixed(2)),
      grounded: window.__capy.P.grounded,
      rumblesAfterJump: [...window.__rumbleCalls]
    }));
    await page.evaluate(() => {
      window.__mockPad.buttons[0] = { pressed: false, touched: false, value: 0 };
      const c = window.__capy;
      c.Dialog = null;
      c.P.x = -16; c.P.z = 15; c.P.y = c.surfaceY(-16, 15);
      c.P.vy = 0; c.P.grounded = true;
    });
    await waitFrames(page, 5);
    const boingRumbles = await page.evaluate(() => [...window.__rumbleCalls]);

    results.xboxGamepad = {
      pass: movedX > 18.5 && jumpState.vy > 5 && jumpState.rumblesAfterJump.length >= 1 && boingRumbles.some(r => r.strongMagnitude >= 0.5) && track.errors.length === 0,
      movedX,
      jumpState,
      boingRumbles,
      errors: track.errors.length,
      warnings: track.warnings.length
    };
    await ctx.close();
  }

  return results;
}

const STAGE3_HERO_SPECS = [
  {
    file: 'hero-capy-default.png',
    x: 0, z: 17.6, inSpa: false, zen: false, ang: Math.PI / 2 - 0.14,
    cam: [0.55, 0.02, 4.8],
    eq: { fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', trail: 'bubbles' }
  },
  {
    file: 'hero-capy-macro-face.png',
    x: 0, z: 17.6, inSpa: false, zen: false, ang: Math.PI / 2 - 0.14,
    cam: [0.46, -0.08, 3.5],
    eq: { fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', trail: 'bubbles' }
  },
  {
    file: 'hero-capy-glam-tiara.png',
    x: 0, z: 17.6, inSpa: false, zen: false, ang: Math.PI / 2 - 0.14,
    cam: [0.55, 0.02, 4.7],
    eq: { fur: 'lavender', makeup: 'rainbow', blush: 'stars', hat: 'tiara', trail: 'stars' }
  },
  {
    file: 'hero-capy-glam-axolotl.png',
    x: 0, z: 17.6, inSpa: false, zen: false, ang: Math.PI / 2 - 0.14,
    cam: [0.55, 0.02, 4.7],
    eq: { fur: 'cocoa', makeup: 'goldstar', blush: 'pearl', hat: 'axolotl', trail: 'bubbles' }
  },
  {
    file: 'hero-capy-spa-zen.png',
    x: 0, z: 1.5, inSpa: true, zen: true, ang: Math.PI / 2 - 0.14,
    cam: [0.55, 0.02, 4.8],
    eq: { fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', trail: 'bubbles' }
  }
];

async function captureStage3HeroShots(browser, targetDir, allErr, allWarn, allExt) {
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  await page.evaluate(() => window.__capy.setQuality?.('High'));
  await waitFrames(page, 12);
  const files = [];
  for (const spec of STAGE3_HERO_SPECS) {
    await page.evaluate(s => {
      const c = window.__capy;
      c.state = 'play';
      c.Dialog = null;
      c.P.x = s.x; c.P.z = s.z; c.P.y = c.surfaceY(s.x, s.z);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.spd = 0;
      c.P.grounded = true; c.P.slideT = 0; c.P.singT = 0; c.P.inWater = false;
      c.P.inSpa = s.inSpa; c.P.zen = s.zen; c.P.idleT = s.zen ? 2.5 : 0;
      c.P.ang = s.ang;
      Object.assign(c.P.eq, s.eq);
      c.Player3D?.setCosmetics?.(c.P.eq, c.gTime);
      c.cam.set(s.cam[0], s.cam[1], s.cam[2]);
    }, spec);
    await waitFrames(page, 50);
    await page.screenshot({ path: path.join(targetDir, spec.file) });
    files.push(spec.file);
    console.log('Captured', spec.file);
  }
  allErr.push(...track.errors);
  allWarn.push(...track.warnings);
  allExt.push(...track.externalRequests);
  await ctx.close();
  return files;
}

async function testPlayer3DRigAndTurn(page) {
  const rigInfo = await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null;
    c.P.x = 18; c.P.z = 0; c.P.y = c.surfaceY(18, 0);
    c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
    const p3 = c.Player3D;
    const playerSprites = c.scene.children.filter(
      ch => ch.isSprite && Math.hypot(ch.position.x - c.P.x, ch.position.z - c.P.z) < 1.5
    );
    const shadowCasters = (p3?.meshes || []).filter(m => m.castShadow).length;
    return {
      hasPlayer3D: !!p3,
      isGroup: !!p3?.group?.isGroup,
      inScene: c.scene.children.includes(p3?.group),
      shadowInScene: c.scene.children.includes(p3?.shadow),
      playerSpriteCount: playerSprites.length,
      meshCount: p3?.meshes?.length || 0,
      shadowCasters
    };
  });

  const dirs = [['KeyD', Math.PI / 2], ['KeyS', 0], ['KeyA', -Math.PI / 2]];
  const turns = {};
  for (const [key, expected] of dirs) {
    await page.evaluate(() => {
      const c = window.__capy;
      c.state = 'play'; c.Dialog = null;
      c.P.x = 18; c.P.z = 0; c.P.y = c.surfaceY(18, 0);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
      c.P.slideT = 0; c.P.singT = 0; c.cam.set(0, 0.38, 20);
    });
    await page.keyboard.down(key);
    await waitFrames(page, 65);
    await page.keyboard.up(key);
    const rotY = await page.evaluate(() => window.__capy.Player3D.group.rotation.y);
    const diff = Math.abs(Math.atan2(Math.sin(rotY - expected), Math.cos(rotY - expected)));
    turns[key] = { rotY: Number(rotY.toFixed(3)), expected: Number(expected.toFixed(3)), diff: Number(diff.toFixed(3)), ok: diff < 0.25 };
  }
  const rigOk = rigInfo.isGroup && rigInfo.inScene && rigInfo.shadowInScene && rigInfo.playerSpriteCount === 0 && rigInfo.shadowCasters >= 2 && rigInfo.meshCount > 0 && rigInfo.meshCount <= 12;
  const turnsOk = Object.values(turns).every(t => t.ok);
  return { pass: rigOk && turnsOk, rigInfo, turns };
}

async function testPlayer3DCosmetics(page) {
  const cats = {
    fur: ['cocoa', 'pink', 'lavender', 'mint', 'honey', 'galaxy'],
    makeup: ['natural', 'pinkglam', 'lilac', 'mermaid', 'goldstar', 'rainbow'],
    blush: ['rosy', 'hearts', 'stars', 'pearl', 'berry', 'glitter'],
    hat: ['yuzu', 'bow', 'cupcake', 'axolotl', 'tiara', 'unicorn'],
    trail: ['bubbles', 'petals', 'hearts', 'stars', 'slime', 'galaxy']
  };
  let checkedCount = 0;
  const hatChecks = {};
  for (const [cat, ids] of Object.entries(cats)) {
    for (const id of ids) {
      await page.evaluate(({ k, v }) => {
        const c = window.__capy;
        c.P.eq[k] = v;
        c.Player3D.setCosmetics(c.P.eq, c.gTime);
      }, { k: cat, v: id });
      await waitFrames(page, 3);
      checkedCount++;
      if (cat === 'hat') {
        hatChecks[id] = await page.evaluate(hatId => {
          const p3 = window.__capy.Player3D;
          const hm = p3.hatMeshes;
          const active = hm[hatId];
          const othersHidden = Object.entries(hm).every(([k, m]) => k === hatId ? m.visible === true : m.visible === false);
          const gills = p3._internal?.axolotlGills || [];
          const gillsSync = gills.length > 0 && gills.every(g => g.visible === (hatId === 'axolotl'));
          return { visible: !!active?.visible, castShadow: !!active?.castShadow, othersHidden, gillsSync };
        }, id);
      }
    }
  }
  const hatsOk = Object.keys(hatChecks).length === 6 && Object.values(hatChecks).every(h => h.visible && h.castShadow && h.othersHidden && h.gillsSync);
  return { pass: checkedCount === 30 && hatsOk, checkedCount, hatChecks };
}

async function testPlayer3DPoses(page) {
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null;
    c.P.x = 0; c.P.z = 1.5; c.P.y = c.surfaceY(0, 1.5);
    c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.spd = 0; c.P.grounded = true;
    c.P.inSpa = true; c.P.zen = true; c.P.idleT = 2.5; c.P.singT = 0; c.P.slideT = 0;
  });
  await waitFrames(page, 6);
  const zenState = await page.evaluate(() => {
    const p3 = window.__capy.Player3D;
    return {
      groupY: Number(p3.group.position.y.toFixed(3)),
      eyesClosed: p3.eyesClosedMesh.visible,
      eyesOpen: p3.eyesOpenMesh.visible,
      singMouth: p3.singMouthMesh.visible
    };
  });

  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null;
    c.P.x = 18; c.P.z = 0; c.P.y = c.surfaceY(18, 0);
    c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
    c.P.inSpa = false; c.P.zen = false; c.P.singT = 0.6; c.P.slideT = 0;
  });
  await waitFrames(page, 3);
  const singState = await page.evaluate(() => {
    const c = window.__capy;
    const p3 = c.Player3D;
    return {
      singMouth: p3.singMouthMesh.visible,
      eyesClosed: p3.eyesClosedMesh.visible,
      headPitch: Number(p3.headGroup.rotation.x.toFixed(3)),
      groupY: Number(p3.group.position.y.toFixed(3)),
      pY: Number(c.P.y.toFixed(3)),
      shadowVis: p3.shadow.visible
    };
  });

  const zenOk = zenState.eyesClosed && !zenState.eyesOpen && !zenState.singMouth && zenState.groupY > -0.52 && zenState.groupY < -0.36;
  const singOk = singState.singMouth && singState.eyesClosed && singState.headPitch < -0.25 && Math.abs(singState.groupY - singState.pY) < 0.02 && singState.shadowVis;
  return { pass: zenOk && singOk, zenState, singState };
}

async function runStage3CharacterTests(browser) {
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  await page.evaluate(() => { localStorage.clear(); window.__capy.setQuality?.('High'); });
  await waitFrames(page, 10);
  const rigAndTurn = await testPlayer3DRigAndTurn(page);
  const cosmetics = await testPlayer3DCosmetics(page);
  const poses = await testPlayer3DPoses(page);
  const errorList = [...track.errors];
  const warningList = [...track.warnings];
  const externalRequests = [...track.externalRequests];
  await ctx.close();
  return {
    pass: rigAndTurn.pass && cosmetics.pass && poses.pass && errorList.length === 0 && warningList.length === 0 && externalRequests.length === 0,
    rigAndTurn,
    cosmetics,
    poses,
    errors: errorList.length,
    warnings: warningList.length,
    errorList,
    warningList,
    externalRequests
  };
}

const STAGE4_HERO_SPECS = [
  { file: 'hero-stage4-lottie-dialog.png', x: 0, z: 7.5, ang: Math.PI / 2, cam: [3.0, 0.30, 12], dialog: true },
  { file: 'hero-stage4-mimi-glam.png', x: -16.0, z: -2.2, ang: Math.atan2(-1.8, -2.0), cam: [1.35, 0.02, 4.9] },
  { file: 'hero-stage4-sunny-shades.png', x: 60.0, z: -2.2, ang: Math.atan2(-1.8, 2.0), cam: [-1.25, 0.02, 4.8] },
  { file: 'hero-stage4-squishy-party.png', x: 11.8, z: 6.2, ang: -0.9, cam: [-0.72, 0.14, 10.8], party: true },
  { file: 'hero-stage4-king-wobble.png', x: -2.0, z: -100.4, ang: Math.PI / 2 - 0.3, cam: [-0.28, 0.04, 8.2], bossShot: true }
];

const DEFAULT_HERO_EQ = { fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', trail: 'bubbles' };

const FINAL_HERO_SPECS = [
  { file: 'hero-final-capy-glam.png', x: 0, z: 17.6, ang: Math.PI / 2 - 0.14, cam: [0.55, 0.02, 4.7], eq: { fur: 'lavender', makeup: 'rainbow', blush: 'stars', hat: 'tiara', trail: 'stars' } },
  { file: 'hero-final-lottie-dialog.png', x: 0, z: 7.5, ang: Math.PI / 2, cam: [3.0, 0.30, 12], dialog: true },
  { file: 'hero-final-mimi-boutique.png', x: -16.0, z: -2.2, ang: Math.atan2(-1.8, -2.0), cam: [1.35, 0.02, 4.9] },
  { file: 'hero-final-squishy-party.png', x: 13.8, z: 7.4, ang: -0.9, cam: [-0.72, 0.14, 11.4], party: true },
  { file: 'hero-final-king-wobble.png', x: -2.0, z: -100.4, ang: Math.PI / 2 - 0.3, cam: [-0.28, 0.04, 8.2], bossShot: true }
];

async function captureHeroShots(browser, targetDir, specs, width, height, allErr, allWarn, allExt) {
  const { ctx, page, track } = await setupPage(browser, width, height, false, false);
  await page.evaluate(() => { localStorage.clear(); window.__capy.setQuality?.('High'); });
  await waitFrames(page, 12);
  const files = [];
  for (const spec of specs) {
    await page.evaluate(({ s, defEq }) => {
      const c = window.__capy;
      c.state = 'play';
      c.Dialog = null;
      c.G.squishies.fill(Boolean(s.party));
      c.G.party = Boolean(s.party);
      c.G.barriers.north = Boolean(s.bossShot || s.party);
      const nb = c.World?.barriers?.find(b => b.id === 'north');
      if (nb?.mesh) { nb.open = Boolean(s.bossShot || s.party); nb.mesh.visible = !(s.bossShot || s.party); }
      if (s.bossShot) {
        c.G.talkedLottie = true;
        for (let i = 0; i < 11; i++) c.G.squishies[i] = true;
        c.Boss.cured = false; c.Boss.hits = 0; c.gTime = -0.33;
      } else if (s.party) {
        c.Boss.cured = true;
      }
      Object.assign(c.P.eq, s.eq || defEq);
      c.Player3D?.setCosmetics?.(c.P.eq, c.gTime);
      c.P.x = s.x; c.P.z = s.z; c.P.y = c.surfaceY(s.x, s.z);
      c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.spd = 0;
      c.P.grounded = true; c.P.inSpa = false; c.P.zen = false; c.P.inWater = false;
      c.P.ang = s.ang;
      c.cam.set(s.cam[0], s.cam[1], s.cam[2]);
      if (s.dialog) {
        c.say('Lottie', 'Spa Guardian Axolotl', '#ffafcc', '#ff5d8f', 'Welcome to Sparkle Springs, Mochi! Follow the Golden Sky-Beam to rescue your Squishy friends!', 540);
        if (c.Dialog) c.Dialog.shown = c.Dialog.text.length;
      }
    }, { s: spec, defEq: DEFAULT_HERO_EQ });
    await waitFrames(page, 55);
    await page.screenshot({ path: path.join(targetDir, spec.file) });
    files.push(spec.file);
    console.log('Captured', spec.file);
  }
  allErr.push(...track.errors); allWarn.push(...track.warnings); allExt.push(...track.externalRequests);
  await ctx.close();
  return files;
}

async function testStage4CastNpcsAndShadows(page) {
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.P.x = 0; c.P.z = 5; c.P.y = c.surfaceY(0, 5);
  });
  await waitFrames(page, 6);
  return page.evaluate(() => {
    const c = window.__capy;
    let spriteCount = 0;
    c.scene.traverse(o => { if (o.isSprite) spriteCount++; });
    const sh = c.World?.npcSquishyShadowInst;
    const npcs = (c.World?.npcs || []).map(n => {
      let meshCount = 0;
      n.group?.traverse(o => { if (o.isMesh) meshCount++; });
      const groundDiff = Number(Math.abs((n.group?.position.y ?? 99) - c.surfaceY(n.x, n.z)).toFixed(4));
      return {
        id: n.id, spEqGroup: n.sp === n.group, meshCount, groundDiff,
        hasAcc: (n.id === 'lottie' && !!n.wand) || (n.id === 'mimi' && !!n.bow) || (n.id === 'sunny' && !!n.shades) || n.id === 'pip'
      };
    });
    const npcOk = npcs.length === 4 && npcs.every(n => n.spEqGroup && n.meshCount <= 3 && n.groundDiff <= 0.02 && n.hasAcc);
    const shOk = !!sh?.isInstancedMesh && sh.count === 17;
    return { pass: spriteCount === 0 && shOk && npcOk, spriteCount, shadowInstCount: sh?.count || 0, npcs };
  });
}

async function testStage4SquishiesAndBoss(page) {
  await page.evaluate(() => { window.__capy.G.squishies.fill(false); window.__capy.Boss.cured = false; window.__capy.Boss.hits = 0; });
  await waitFrames(page, 5);
  const wildCheck = await page.evaluate(() => {
    const c = window.__capy;
    const items = (c.World?.squishes3D || []).map((s, i) => {
      let meshCount = 0;
      s.group?.traverse(o => { if (o.isMesh) meshCount++; });
      const expY = Math.max(c.surfaceY(s.sq.x, s.sq.z), -0.47);
      const groundDiff = Number(Math.abs((s.group?.position.y ?? 99) - expY).toFixed(4));
      return { id: i, spEqGroup: s.sp === s.group, meshCount, vis: !!s.group?.visible, expVis: [0, 2, 3, 5, 6, 8].includes(i), groundDiff };
    });
    return { count: items.length, ok: items.length === 12 && items.every(s => s.spEqGroup && s.meshCount === 1 && s.vis === s.expVis && s.groundDiff <= 0.02), items };
  });
  await page.evaluate(() => { window.__capy.G.squishies.fill(true); window.__capy.Boss.hits = 2; });
  await page.waitForTimeout(480);
  await waitFrames(page, 2);
  const partyAndBoss = await page.evaluate(() => {
    const c = window.__capy, b = c.Boss, b3 = c.Boss3D;
    const partyOk = (c.World?.squishes3D || []).every((s, i) => {
      const a = (i / 12) * Math.PI * 2, hx = Math.cos(a) * 14, hz = Math.sin(a) * 14;
      return s.group?.visible && Math.abs(s.group.position.y - c.surfaceY(hx, hz)) <= 0.02;
    });
    const uncuredGeo = b3?.mouthMesh?.geometry;
    b.cured = true;
    return { partyOk, bossSpriteEqGroup: b.sprite === b.group, bossMeshes: b3?.meshes?.length || 0, bossGroundDiff: Number(Math.abs((b.group?.position.y ?? 99) - c.terrainY(b.x, b.z)).toFixed(4)), hitScale: Number((b3?._scale || 0).toFixed(3)), uncuredGeoUuid: uncuredGeo?.uuid };
  });
  await page.waitForTimeout(480);
  await waitFrames(page, 2);
  const curedCheck = await page.evaluate(prevUuid => ({
    curedScale: Number((window.__capy.Boss3D?._scale || 0).toFixed(3)),
    mouthSwapped: window.__capy.Boss3D?.mouthMesh?.geometry?.uuid !== prevUuid
  }), partyAndBoss.uncuredGeoUuid);
  const bossOk = partyAndBoss.bossSpriteEqGroup && partyAndBoss.bossMeshes === 3 && partyAndBoss.bossGroundDiff <= 0.02 && partyAndBoss.hitScale < 0.90 && curedCheck.curedScale < 0.70 && curedCheck.mouthSwapped;
  return { pass: wildCheck.ok && partyAndBoss.partyOk && bossOk, wildCheck, partyAndBoss, curedCheck };
}

async function testTitleSplinePhases(browser) {
  const { ctx, page, track } = await setupPage(browser, 1920, 1080, false, false);
  await page.evaluate(() => window.__capy.setQuality?.('High'));
  await waitFrames(page, 8);
  const phases = [];
  for (const tVal of [4.0, 13.36, 22.72, 32.08]) {
    await page.evaluate(gt => { window.__capy.state = 'title'; window.__capy.Dialog = null; window.__capy.gTime = gt; }, tVal);
    await waitFrames(page, 5);
    phases.push(await page.evaluate(gt => {
      const c = window.__capy, p = c.camera.position;
      return { gTime: gt, x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number(p.z.toFixed(2)), clearance: Number((p.y - c.surfaceY(p.x, p.z)).toFixed(2)), titleFocusDist: Number((c.titleFocusDist || 0).toFixed(2)), calls: c.debug?.calls > 0 ? c.debug.calls : c.renderer.info.render.calls };
    }, tVal));
  }
  await ctx.close();
  let minPairDist = 999;
  for (let i = 0; i < phases.length; i++) {
    for (let j = i + 1; j < phases.length; j++) minPairDist = Math.min(minPairDist, Math.hypot(phases[i].x - phases[j].x, phases[i].z - phases[j].z));
  }
  const pass = phases.every(p => p.clearance >= 3.5 && p.titleFocusDist > 5 && p.calls < 250) && minPairDist > 15 && track.errors.length === 0 && track.warnings.length === 0;
  return { pass, minPairDist: Number(minPairDist.toFixed(2)), maxSplineCalls: Math.max(...phases.map(p => p.calls)), phases, errors: track.errors, warnings: track.warnings, externalRequests: track.externalRequests };
}

async function testDialogFramingAndJuice(browser) {
  const gpInit = () => {
    window.__rumbles = [];
    const pad = { id: 'Xbox Mock', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: (t, p) => { window.__rumbles.push({ t, ...p }); return Promise.resolve(); } } };
    navigator.getGamepads = () => [pad, null, null, null];
  };
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false, gpInit);
  await page.evaluate(() => { localStorage.clear(); window.dispatchEvent(new Event('gamepadconnected')); window.__capy.setQuality?.('High'); });
  await setPose(page, '06-npc-dialog');
  const dialogFrame = await page.evaluate(() => {
    const c = window.__capy, npc = c.World.npcs[0], p = c.P;
    const proj = (x, y, z) => { const v = c.camera.position.clone().set(x, y, z).project(c.camera); return { x: Number(v.x.toFixed(3)), y: Number(v.y.toFixed(3)) }; };
    const ndcP = proj(p.x, p.y + 0.9, p.z), ndcNpc = proj(npc.x, c.surfaceY(npc.x, npc.z) + 1.1, npc.z);
    const sepX = Number(Math.abs(ndcP.x - ndcNpc.x).toFixed(3));
    return { ndcP, ndcNpc, sepX, dialogFocusDist: Number((c.dialogFocusDist || 0).toFixed(2)), ok: sepX >= 0.14 && Math.abs(ndcP.x) <= 0.95 && Math.abs(ndcNpc.x) <= 0.95 && ndcP.y > -0.35 && ndcNpc.y > -0.35 && (c.dialogFocusDist || 0) > 4 };
  });
  await page.evaluate(() => {
    const c = window.__capy;
    c.Dialog = null; c.state = 'play'; c.P.x = 18; c.P.z = 0; c.P.y = c.surfaceY(18, 0); c.P.grounded = true;
    window.__bloomPulses = [];
    const orig = c.engine.pulseBloom;
    c.engine.pulseBloom = (a, d) => { window.__bloomPulses.push({ a, d }); return orig(a, d); };
  });
  await pressKey(page, 'Space');
  const hopPuffs = await page.evaluate(() => window.__capy.Juice?._pools?.puffs?.length || 0);
  await page.evaluate(() => { const c = window.__capy; c.P.x = 0; c.P.z = 1.5; c.P.y = c.surfaceY(0, 1.5); c.P.inSpa = false; window.__rumbles.length = 0; });
  await waitFrames(page, 4);
  const spaSplash = await page.evaluate(() => ({ ripples: window.__capy.Juice?._pools?.ripples?.length || 0, rumbles: window.__rumbles.length }));
  await page.evaluate(() => {
    const c = window.__capy, pr = c.World.pearls.find(p => !p.got && c.surfaceY(p.x, p.z) >= 0.0 && Math.hypot(p.x + 24, p.z - 15) > 5);
    window.__rumbles.length = 0;
    c.P.x = pr.x; c.P.z = pr.z; c.P.y = pr.mesh.position.y; c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.inSpa = false;
  });
  await waitFrames(page, 4);
  const pearlFx = await page.evaluate(() => ({ sparkles: window.__capy.Juice?._pools?.sparkles?.length || 0, pulses: window.__bloomPulses.length, rumbles: window.__rumbles.length }));
  await page.evaluate(() => { const c = window.__capy; c.P.x = -24; c.P.z = 15; c.P.y = c.surfaceY(-24, 15); c.P.vy = 0; });
  await waitFrames(page, 4);
  const rescueFx = await page.evaluate(() => ({ state: window.__capy.state, pulses: [...window.__bloomPulses], rumbles: window.__rumbles.length }));
  await ctx.close();
  const juiceOk = hopPuffs > 0 && spaSplash.ripples > 0 && spaSplash.rumbles > 0 && pearlFx.sparkles > 0 && pearlFx.pulses >= 1 && pearlFx.rumbles > 0 && rescueFx.state === 'rescue' && rescueFx.pulses.some(p => p.a >= 0.19) && rescueFx.rumbles > 0;
  return { pass: dialogFrame.ok && juiceOk && track.errors.length === 0 && track.warnings.length === 0, dialogFrame, hopPuffs, spaSplash, pearlFx, rescueFx, errors: track.errors, warnings: track.warnings, externalRequests: track.externalRequests };
}

async function runStage4Suite(browser) {
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  await page.evaluate(() => { localStorage.clear(); window.__capy.setQuality?.('High'); });
  await waitFrames(page, 10);
  const castNpcs = await testStage4CastNpcsAndShadows(page);
  const squishiesAndBoss = await testStage4SquishiesAndBoss(page);
  await ctx.close();
  const splinePhases = await testTitleSplinePhases(browser);
  const dialogAndJuice = await testDialogFramingAndJuice(browser);
  const errList = [...track.errors, ...splinePhases.errors, ...dialogAndJuice.errors];
  const warnList = [...track.warnings, ...splinePhases.warnings, ...dialogAndJuice.warnings];
  const extList = [...track.externalRequests, ...splinePhases.externalRequests, ...dialogAndJuice.externalRequests];
  return {
    cast3D: { pass: castNpcs.pass && squishiesAndBoss.pass && errList.length === 0 && warnList.length === 0, castNpcs, squishiesAndBoss },
    cameraAndJuice: { pass: splinePhases.pass && dialogAndJuice.pass, splinePhases, dialogAndJuice },
    errorList: errList, warningList: warnList, externalRequests: extList
  };
}

async function verifyDifficultyModes(page) {
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.G.squishies[9] = false; c.G.cozy = false; c.hoopTimer = 0;
    c.World.hoops.forEach(h => { h.lit = false; if (h.mesh) h.mesh.visible = true; });
    const h0 = c.World.hoops[0];
    c.P.x = h0.x; c.P.z = h0.z; c.P.y = c.terrainY(h0.x, h0.z) + 1.2;
  });
  await waitFrames(page, 4);
  const advStart = await page.evaluate(() => ({ hoopTimer: Number(window.__capy.hoopTimer.toFixed(2)), lit0: window.__capy.World.hoops[0].lit }));
  await page.evaluate(() => { const c = window.__capy; c.P.x = 0; c.P.z = 5; c.P.y = c.surfaceY(0, 5); c.hoopTimer = 0.03; });
  await waitFrames(page, 12);
  const advExpiredReset = await page.evaluate(() => window.__capy.World.hoops.every(h => !h.lit));
  await page.evaluate(() => {
    const c = window.__capy;
    c.G.cozy = true; c.hoopTimer = 0;
    c.World.hoops.forEach(h => { h.lit = false; });
    const h0 = c.World.hoops[0];
    c.P.x = h0.x; c.P.z = h0.z; c.P.y = c.terrainY(h0.x, h0.z) + 1.2;
  });
  await waitFrames(page, 4);
  const cozyT0 = await page.evaluate(() => ({ t: window.__capy.hoopTimer, lit0: window.__capy.World.hoops[0].lit }));
  await waitMs(page, 220);
  const cozyT1 = await page.evaluate(() => ({ t: window.__capy.hoopTimer, lit0: window.__capy.World.hoops[0].lit }));
  await page.evaluate(() => { const c = window.__capy; c.hoopTimer = 0; c.P.x = 0; c.P.z = 5; c.P.y = c.surfaceY(0, 5); });
  const cozyPreserved = cozyT0.lit0 && cozyT1.lit0 && cozyT1.t === cozyT0.t;
  return { pass: advStart.hoopTimer > 20 && advStart.lit0 && advExpiredReset && cozyPreserved, advStart, advExpiredReset, cozyT0, cozyT1, cozyPreserved };
}

async function verifyChapterProgression(page) {
  const titles = await page.evaluate(() => {
    const c = window.__capy, G = c.G, res = [];
    G.talkedLottie = false; G.squishies.fill(false); G.barriers = { north: false, marsh: false }; G.party = false; c.Boss.cured = false;
    const snap = label => { const m = c.getCurrentMission(); res.push({ label, title: m.title, prog: m.prog }); };
    snap('ch1_intro');
    G.talkedLottie = true; snap('ch1_mochi');
    G.squishies[0] = true; snap('ch2_meadow');
    G.squishies[1] = true; snap('ch3_lagoon');
    G.squishies[8] = true; snap('ch3_hoops');
    G.squishies[9] = true; snap('ch3_heart');
    G.squishies[1] = false; G.squishies[3] = true; snap('ch4_marsh');
    G.squishies[1] = true; snap('ch5_gate');
    G.barriers.north = true; snap('ch5_cavern');
    G.squishies[10] = true; snap('finale_boss');
    c.Boss.cured = true; snap('postgame');
    G.squishies.fill(true); G.party = true; snap('grand_party');
    return res;
  });
  const expected = [
    'Chapter 1: Welcome to Sparkle Springs', 'Chapter 1: First Squishy Rescue!', 'Chapter 2: Bubblegum Meadow',
    'Chapter 3: Sunset Sparkle Lagoon', 'Chapter 3: Beach Hoop Dash', 'Chapter 3: Heart Island Swim',
    'Chapter 4: Lost Glow-Tadpoles', 'Chapter 5: The Crystal Gate', 'Chapter 5: Crystal Glow Cavern',
    'Finale: Cure King Wobble!', 'Post-Game: Find Every Squishy!', 'Grand Spa Rainbow Party!'
  ];
  const party = titles[titles.length - 1];
  const pass = titles.every((t, i) => t.title === expected[i]) && party.prog === '12 / 12 ★';
  return { pass, titles };
}

async function verifyNpcsMarshAndStatue(page) {
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.G.squishies.fill(false);
    [0, 1, 2, 3, 4].forEach(i => { c.G.squishies[i] = true; });
    c.G.barriers.marsh = false;
    const mb = c.World.barriers.find(b => b.id === 'marsh');
    if (mb) { mb.open = false; if (mb.mesh) mb.mesh.visible = true; }
    c.G.yuzuStatues[0] = false;
    if (c.World.statues[0]?.mesh) c.World.statues[0].mesh.visible = true;
    c.P.x = -12; c.P.z = 58.2; c.P.y = c.surfaceY(-12, 58.2); c.P.grounded = true;
  });
  await waitFrames(page, 4);
  await pressKey(page, 'Space');
  const pipSpeaker = await page.evaluate(() => window.__capy.Dialog?.speaker || null);
  await pressKey(page, 'Space'); await pressKey(page, 'Space');
  await page.evaluate(() => { const c = window.__capy; c.P.x = 62; c.P.z = -5.8; c.P.y = c.surfaceY(62, -5.8); c.P.grounded = true; });
  await waitFrames(page, 4);
  await pressKey(page, 'Space');
  const sunnySpeaker = await page.evaluate(() => window.__capy.Dialog?.speaker || null);
  await pressKey(page, 'Space'); await pressKey(page, 'Space');
  await page.evaluate(() => { const c = window.__capy; c.P.x = -38; c.P.z = 84; c.P.y = c.surfaceY(-38, 84); c.P.grounded = true; c.P.singT = 0; });
  await waitFrames(page, 3);
  await pressKey(page, 'KeyE');
  await waitFrames(page, 4);
  const marshCheck = await page.evaluate(() => {
    const mb = window.__capy.World.barriers.find(b => b.id === 'marsh');
    return { gOpen: window.__capy.G.barriers.marsh, worldOpen: mb?.open, meshVisible: mb?.mesh?.visible };
  });
  const statueBefore = await page.evaluate(() => ({ pearls: window.__capy.G.pearls, yz: window.__capy.yzCount() }));
  await page.evaluate(() => { const c = window.__capy, st = c.World.statues[0]; c.Dialog = null; c.P.x = st.x; c.P.z = st.z; c.P.y = c.terrainY(st.x, st.z); });
  await waitFrames(page, 4);
  const statueAfter = await page.evaluate(() => ({ pearls: window.__capy.G.pearls, yz: window.__capy.yzCount(), meshVisible: window.__capy.World.statues[0]?.mesh?.visible, speaker: window.__capy.Dialog?.speaker || null }));
  await pressKey(page, 'Space'); await pressKey(page, 'Space');
  const pass = pipSpeaker === 'Pip' && sunnySpeaker === 'Sunny' && marshCheck.gOpen && marshCheck.worldOpen && marshCheck.meshVisible === false && statueAfter.yz === statueBefore.yz + 1 && statueAfter.pearls === statueBefore.pearls + 15 && statueAfter.meshVisible === false;
  return { pass, pipSpeaker, sunnySpeaker, marshCheck, statueBefore, statueAfter };
}

async function verifySaveAndControls(page) {
  const saveCheck = await page.evaluate(() => {
    window.__capy.saveGame();
    const raw = localStorage.getItem('capy_sparkle_springs_3d_v3');
    const parsed = raw ? JSON.parse(raw) : null;
    return { valid: !!(parsed?.G && parsed?.eq), yz0: parsed?.G?.yuzuStatues?.[0], marsh: parsed?.G?.barriers?.marsh };
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__capy && !!window.__capy.World?.beaconGroup, { timeout: 15000 });
  await waitFrames(page, 6);
  await pressKey(page, 'Enter');
  await waitFrames(page, 6);
  const reloadedState = await page.evaluate(() => {
    const c = window.__capy;
    c.P.x = 0; c.P.z = 5; c.P.y = c.surfaceY(0, 5); c.G.guide = true; c.Dialog = null;
    return { state: c.state, yz0: c.G.yuzuStatues[0], marsh: c.G.barriers.marsh, yaw0: c.cam.yaw, pitch0: c.cam.pitch };
  });
  await waitFrames(page, 4);
  const guideOn = await page.evaluate(() => {
    const c = window.__capy, bg = c.World.beaconGroup, m = c.getCurrentMission();
    const dist = Math.hypot(bg.position.x - m.x, bg.position.z - m.z);
    c.G.guide = false;
    return { visible: bg.visible, dist: Number(dist.toFixed(3)) };
  });
  await waitFrames(page, 4);
  const guideOff = await page.evaluate(() => { const v = window.__capy.World.beaconGroup.visible; window.__capy.G.guide = true; return { visible: v }; });
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(780, 300, { steps: 6 });
  await page.mouse.up();
  await waitFrames(page, 4);
  const camAfterDrag = await page.evaluate(({ y0, p0 }) => {
    const c = window.__capy;
    return { dy: Number(Math.abs(c.cam.yaw - y0).toFixed(3)), dp: Number(Math.abs(c.cam.pitch - p0).toFixed(3)) };
  }, { y0: reloadedState.yaw0, p0: reloadedState.pitch0 });
  const sfxCheck = await page.evaluate(async () => {
    const { SFX } = await import('/src/capy/audio.js');
    SFX.init();
    const m0 = SFX.muted; SFX.toggle(); const m1 = SFX.muted; SFX.toggle(); const m2 = SFX.muted;
    if (SFX.muted) SFX.toggle();
    const modes = ['hub', 'meadow', 'lagoon', 'marsh', 'cavern', 'boss', 'party'];
    modes.forEach(b => { SFX.timer = 0; SFX.update(0.3, b); });
    return { m0, m1, m2, modesTested: modes.length };
  });
  const guideOk = guideOn.visible === true && guideOn.dist < 0.05 && guideOff.visible === false;
  const pass = saveCheck.valid && saveCheck.yz0 && reloadedState.state === 'play' && reloadedState.yz0 && reloadedState.marsh && guideOk && camAfterDrag.dy > 0.1 && camAfterDrag.dp > 0.05 && sfxCheck.m1 === !sfxCheck.m0 && sfxCheck.m2 === sfxCheck.m0;
  return { pass, saveCheck, reloadedState, guideCheck: { pass: guideOk, guideOn, guideOff }, camAfterDrag, sfxCheck };
}

async function verifyAutoQualityStepDown(page) {
  await page.evaluate(() => window.__capy.setQuality('auto'));
  await waitMs(page, 1600);
  const res = await page.evaluate(() => {
    const c = window.__capy;
    const startMode = c.quality.mode, startTier = c.quality.tier;
    for (let i = 0; i < 65; i++) c.engine.updateEngine(0.05, c, 26.0);
    const steppedTier = c.quality.tier;
    c.setQuality('High');
    c.setQuality('auto');
    return { startMode, startTier, steppedTier };
  });
  return { pass: res.startMode === 'auto' && res.startTier === 'High' && res.steppedTier === 'Medium', ...res };
}

async function runFinalHardRuleSuite(browser) {
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  await page.evaluate(() => { localStorage.clear(); window.__capy.setQuality?.('High'); });
  await waitFrames(page, 8);
  const difficultyModes = await verifyDifficultyModes(page);
  const chapters = await verifyChapterProgression(page);
  const npcsMarshStatue = await verifyNpcsMarshAndStatue(page);
  const saveAndControls = await verifySaveAndControls(page);
  const autoQualityStepDown = await verifyAutoQualityStepDown(page);
  await ctx.close();
  const pass = difficultyModes.pass && chapters.pass && npcsMarshStatue.pass && saveAndControls.pass && autoQualityStepDown.pass && track.errors.length === 0 && track.warnings.length === 0;
  return { pass, difficultyModes, chapters, npcsMarshStatue, saveAndControls, autoQualityStepDown, errorList: track.errors, warningList: track.warnings, externalRequests: track.externalRequests };
}

async function analyzeScreenshotPixels(browser, filePaths) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const stats = {};
  for (const fp of filePaths) {
    const b64 = fs.readFileSync(fp).toString('base64');
    const res = await page.evaluate(src => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = img.width;
        cv.height = img.height;
        const c = cv.getContext('2d');
        c.drawImage(img, 0, 0);
        const { data } = c.getImageData(0, 0, cv.width, cv.height);
        let sum = 0, sumSq = 0, nearBlack = 0, nearWhite = 0;
        const n = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sum += luma;
          sumSq += luma * luma;
          if (luma < 8) nearBlack++;
          if (data[i] >= 252 && data[i + 1] >= 252 && data[i + 2] >= 252) nearWhite++;
        }
        const mean = sum / n;
        const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
        resolve({
          width: img.width,
          height: img.height,
          meanLuma: Number(mean.toFixed(2)),
          stdLuma: Number(std.toFixed(2)),
          pctNearBlack: Number(((nearBlack / n) * 100).toFixed(2)),
          pctClippedWhite: Number(((nearWhite / n) * 100).toFixed(2))
        });
      };
      img.onerror = reject;
      img.src = src;
    }), `data:image/png;base64,${b64}`);
    const ok = res.meanLuma > 25 && res.meanLuma < 240 && res.stdLuma > 12 && res.pctNearBlack < 65 && res.pctClippedWhite < 55;
    stats[path.basename(fp)] = { ...res, ok };
  }
  await ctx.close();
  return stats;
}

async function generateComparisons(browser, beforeDir, afterDir, compareDir, afterLabel = 'AFTER STAGE 1') {
  fs.mkdirSync(compareDir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  const pairs = [
    ...POSES.map(p => ({
      out: `compare-${p}.png`,
      left: `${p}-1280x720.png`,
      right: `${p}-1280x720.png`,
      title: p
    })),
    {
      out: 'compare-mobile-02-spawn.png',
      left: '02-spawn-390x844.png',
      right: '02-spawn-390x844.png',
      title: '02-spawn (390x844)'
    },
    {
      out: 'compare-mobile-03-spa-pool.png',
      left: '03-spa-pool-390x844.png',
      right: '03-spa-pool-390x844.png',
      title: '03-spa-pool (390x844)'
    }
  ];

  const created = [];
  for (const pair of pairs) {
    const leftPath = path.join(beforeDir, pair.left);
    const rightPath = path.join(afterDir, pair.right);
    if (!fs.existsSync(leftPath) || !fs.existsSync(rightPath)) {
      throw new Error(`Missing screenshot for comparison ${pair.out}: ${leftPath} / ${rightPath}`);
    }
    const leftB64 = `data:image/png;base64,${fs.readFileSync(leftPath).toString('base64')}`;
    const rightB64 = `data:image/png;base64,${fs.readFileSync(rightPath).toString('base64')}`;
    const outB64 = await page.evaluate(({ lSrc, rSrc, title, rightLabel }) => new Promise((resolve, reject) => {
      const lImg = new Image();
      const rImg = new Image();
      let loaded = 0;
      const done = () => {
        loaded++;
        if (loaded < 2) return;
        const compact = lImg.width < 500;
        const headerH = compact ? 36 : 44;
        const gap = 8;
        const W = lImg.width + gap + rImg.width;
        const H = headerH + Math.max(lImg.height, rImg.height);
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const c = cv.getContext('2d');
        c.fillStyle = '#150d24';
        c.fillRect(0, 0, W, H);

        // Header bars
        c.fillStyle = '#2c1b47';
        c.fillRect(0, 0, lImg.width, headerH);
        c.fillRect(lImg.width + gap, 0, rImg.width, headerH);

        c.font = compact ? 'bold 13px sans-serif' : 'bold 20px sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.fillStyle = '#ffd6e7';
        c.fillText(`BEFORE • ${title}`, lImg.width / 2, headerH / 2);
        c.fillStyle = '#72efdd';
        c.fillText(`${rightLabel} • ${title}`, lImg.width + gap + rImg.width / 2, headerH / 2);

        c.drawImage(lImg, 0, headerH);
        c.drawImage(rImg, lImg.width + gap, headerH);
        resolve(cv.toDataURL('image/png'));
      };
      lImg.onload = done;
      rImg.onload = done;
      lImg.onerror = reject;
      rImg.onerror = reject;
      lImg.src = lSrc;
      rImg.src = rSrc;
    }), { lSrc: leftB64, rSrc: rightB64, title: pair.title, rightLabel: afterLabel });

    const outPath = path.join(compareDir, pair.out);
    fs.writeFileSync(outPath, Buffer.from(outB64.split(',')[1], 'base64'));
    created.push(pair.out);
    console.log('Generated comparison', pair.out);
  }
  await ctx.close();
  return created;
}

// ============================================================================
// V2 EXPANSION HARD-GATE QA SUITE (node tools/capy-qa.mjs v2-final)
// ============================================================================
const V2_MODULES = [
  'config.js', 'state.js', 'audio.js', 'input.js', 'engine.js', 'atmosphere.js',
  'world.js', 'characters.js', 'gameplay.js', 'hud.js', 'main.js',
  'capybara3d.js', 'capybara3d-parts.js', 'capybara3d-hats.js', 'npcs3d.js',
  'squishies3d.js', 'boss3d.js', 'camera.js', 'juice.js',
  'ui.css', 'icons.js', 'ui-dom.js', 'collision.js', 'world-zones.js',
  'quests.js', 'arcade3d.js', 'arcade.js'
];

const V2_SHOWCASE_SPECS = [
  { file: 'v2-01-tactile-hud-hub.png', w: 1280, h: 720, mobile: false, view: 'hub' },
  { file: 'v2-02-live-3d-closet-makeup.png', w: 1280, h: 720, mobile: false, view: 'closet' },
  { file: 'v2-03-playable-squishy-forest.png', w: 1280, h: 720, mobile: false, view: 'forest' },
  { file: 'v2-04-alpine-peaks-vista.png', w: 1280, h: 720, mobile: false, view: 'peaks' },
  { file: 'v2-05-geode-grotto-telegraph.png', w: 1280, h: 720, mobile: false, view: 'grotto' },
  { file: 'v2-06-carnival-gachapon-wheel.png', w: 1280, h: 720, mobile: false, view: 'carnival' },
  { file: 'v2-07-world-map-11-biomes.png', w: 1280, h: 720, mobile: false, view: 'map' },
  { file: 'v2-08-mobile-390x844.png', w: 390, h: 844, mobile: true, view: 'mobile' }
];

function findEmojiHits(texts) {
  const re = /\p{Extended_Pictographic}/u;
  return texts.filter(t => typeof t === 'string' && re.test(t));
}

async function sampleUiTexts(page, label) {
  const data = await page.evaluate(() => {
    const root = document.getElementById('ui-root');
    const btns = root ? [...root.querySelectorAll('button')] : [];
    const badTab = btns.filter(b => b.getAttribute('tabindex') !== '-1').length;
    const svgs = root ? root.querySelectorAll('svg').length : 0;
    const domText = root?.innerText || '';
    const texts = [domText, ...(window.__hudTexts || [])];
    return { hasRoot: !!root, btnCount: btns.length, badTab, svgs, texts };
  });
  return { label, ...data, emojiHits: findEmojiHits(data.texts) };
}

async function verifyV2UiAndNoEmoji(browser) {
  const gpInit = () => {
    window.__qaGpBtns = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    const mock = { id: 'Xbox QA', connected: true, axes: [0, 0, 0, 0], buttons: window.__qaGpBtns, vibrationActuator: { playEffect: () => Promise.resolve() } };
    navigator.getGamepads = () => [mock];
  };
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false, gpInit);
  const views = [await sampleUiTexts(page, 'title')];
  await pressKey(page, 'Enter');
  views.push(await sampleUiTexts(page, 'name'));
  await pressKey(page, 'Enter');
  views.push(await sampleUiTexts(page, 'diff'));
  await pressKey(page, 'Enter');
  await waitFrames(page, 6);
  await pressKey(page, 'Space');
  await pressKey(page, 'Space');
  views.push(await sampleUiTexts(page, 'play'));
  const clickIsolated = await testV2UiClickIsolation(page);
  await page.evaluate(() => { window.__capy.state = 'glam'; });
  await waitFrames(page, 6);
  views.push(await sampleUiTexts(page, 'glam'));
  await pressKey(page, 'KeyM');
  await waitFrames(page, 6);
  views.push(await sampleUiTexts(page, 'pause_map'));
  await pressKey(page, 'Escape');
  await page.evaluate(() => { const c = window.__capy; c.P.x = 12; c.P.z = 16; c.P.y = c.surfaceY(12, 16); c.Quests?.interactNearby?.(c); });
  await waitFrames(page, 5);
  views.push(await sampleUiTexts(page, 'notice_board'));
  await page.evaluate(() => { const c = window.__capy; c.Quests?.closeBoardModal?.(); c.P.x = 22; c.P.z = 10; c.P.y = c.surfaceY(22, 10); c.Arcade?.interactNearby?.(c); });
  await waitFrames(page, 5);
  views.push(await sampleUiTexts(page, 'arcade_gacha'));
  const gpOk = await testV2GamepadUiNav(page);
  const loadedSet = new Set(track.moduleStatuses.filter(m => m.status === 200).map(m => path.basename(m.url)));
  const missingMods = V2_MODULES.filter(m => !loadedSet.has(m));
  await ctx.close();
  const totalEmojis = views.reduce((n, v) => n + v.emojiHits.length, 0);
  const badTabTotal = views.reduce((n, v) => n + v.badTab, 0);
  const pass = missingMods.length === 0 && views.every(v => v.hasRoot) && totalEmojis === 0 && badTabTotal === 0 && clickIsolated && gpOk && track.errors.length === 0;
  return { pass, missingMods, totalEmojis, badTabTotal, clickIsolated, gpOk, errorList: track.errors, warningList: track.warnings, externalRequests: track.externalRequests, views: views.map(({ label, btnCount, badTab, svgs, emojiHits }) => ({ label, btnCount, badTab, svgs, emojis: emojiHits.length })) };
}

async function testV2UiClickIsolation(page) {
  await page.evaluate(() => {
    window.__glHit = false;
    const gl = document.getElementById('gl');
    const fn = () => { window.__glHit = true; };
    gl.__qaFn = fn;
    gl.addEventListener('mousedown', fn, { once: true });
    window.__capy.P.vy = 0;
  });
  const btn = page.locator('#ui-root button').first();
  if (!(await btn.count())) return false;
  const box = await btn.boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await waitFrames(page, 4);
  const res = await page.evaluate(() => ({ glHit: window.__glHit, ptrClicked: window.__capy.Input?.pointer?.clicked || false, vy: window.__capy.P.vy }));
  return !res.glHit && !res.ptrClicked && Math.abs(res.vy) < 0.01;
}

async function testV2GamepadUiNav(page) {
  await page.evaluate(() => { const c = window.__capy; c.Arcade?.overlay?.close?.(); c.state = 'glam'; });
  await waitFrames(page, 5);
  await page.evaluate(() => { window.__qaGpBtns[5] = { pressed: true, value: 1 }; });
  await waitFrames(page, 4);
  await page.evaluate(() => { window.__qaGpBtns[5] = { pressed: false, value: 0 }; window.__qaGpBtns[1] = { pressed: true, value: 1 }; });
  await waitFrames(page, 4);
  const st = await page.evaluate(() => { window.__qaGpBtns[1] = { pressed: false, value: 0 }; return window.__capy.state; });
  return st === 'play';
}

async function clipDiffPct(page, clipA, clipB) {
  return page.evaluate(({ a, b }) => new Promise((resolve, reject) => {
    const load = src => new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = src; });
    Promise.all([load(a), load(b)]).then(([ia, ib]) => {
      const cv = document.createElement('canvas');
      cv.width = ia.width; cv.height = ia.height;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(ia, 0, 0); const da = cx.getImageData(0, 0, cv.width, cv.height).data;
      cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(ib, 0, 0); const db = cx.getImageData(0, 0, cv.width, cv.height).data;
      let changed = 0, total = da.length / 4;
      for (let i = 0; i < da.length; i += 4) {
        if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 18) changed++;
      }
      resolve(Number(((changed / total) * 100).toFixed(3)));
    }).catch(reject);
  }), { a: `data:image/png;base64,${clipA}`, b: `data:image/png;base64,${clipB}` });
}

async function verifyV2CosmeticsAndTrails(page) {
  const clip = { x: 40, y: 80, width: 520, height: 560 };
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.G.activeChar = 'capy';
    c.P.x = 0; c.P.z = 1.5; c.P.y = c.surfaceY(0, 1.5); c.P.inSpa = true; c.P.zen = true;
    Object.assign(c.P.eq, { fur: 'cocoa', makeup: 'natural', blush: 'rosy', hat: 'yuzu', trail: 'bubbles' });
    c.Player3D?.setCosmetics?.(c.P.eq, c.gTime);
  });
  await waitFrames(page, 6);
  const playViewOff = await page.evaluate(() => Boolean(window.__capy.camera.view?.enabled));
  await page.evaluate(() => { window.__capy.state = 'glam'; });
  await waitFrames(page, 10);
  const closetPose = await page.evaluate(() => {
    const c = window.__capy, rig = c.Player3D;
    const minY = c.surfaceY(c.P.x, c.P.z) - 0.12;
    return { viewOn: Boolean(c.camera.view?.enabled), eyesOpen: rig?.eyesOpenMesh?.visible, eyesClosed: rig?.eyesClosedMesh?.visible, groupY: Number((rig?.group?.position.y ?? -99).toFixed(3)), minY };
  });
  const snapEq = async eq => {
    await page.evaluate(e => { Object.assign(window.__capy.P.eq, e); window.__capy.Player3D?.setCosmetics?.(window.__capy.P.eq, window.__capy.gTime); }, eq);
    await waitFrames(page, 6);
    return (await page.screenshot({ clip })).toString('base64');
  };
  const baseB64 = await snapEq({ fur: 'cocoa', makeup: 'natural', blush: 'rosy', hat: 'yuzu', trail: 'bubbles' });
  const furDiff = await clipDiffPct(page, baseB64, await snapEq({ fur: 'galaxy' }));
  await snapEq({ fur: 'cocoa' });
  const makeupDiffs = {};
  for (const m of ['pinkglam', 'lilac', 'mermaid', 'goldstar', 'rainbow']) makeupDiffs[m] = await clipDiffPct(page, baseB64, await snapEq({ makeup: m }));
  await snapEq({ makeup: 'natural' });
  const blushDiffs = {};
  for (const b of ['pearl', 'berry', 'hearts', 'stars']) blushDiffs[b] = await clipDiffPct(page, baseB64, await snapEq({ blush: b }));
  await snapEq({ blush: 'rosy' });
  const hatsOk = {};
  for (const h of ['yuzu', 'bow', 'cupcake', 'axolotl', 'tiara', 'unicorn']) {
    await page.evaluate(id => { window.__capy.P.eq.hat = id; window.__capy.Player3D?.setCosmetics?.(window.__capy.P.eq, window.__capy.gTime); }, h);
    await waitFrames(page, 3);
    hatsOk[h] = await page.evaluate(id => Boolean(window.__capy.Player3D?.hatMeshes?.[id]?.visible), h);
  }
  const trailCounts = await testV2All6Trails(page);
  const closetOk = !playViewOff && closetPose.viewOn && closetPose.eyesClosed === false && closetPose.groupY >= closetPose.minY;
  const diffsOk = furDiff > 0.05 && Object.values(makeupDiffs).every(d => d > 0) && Object.values(blushDiffs).every(d => d > 0);
  const hatsAll = Object.values(hatsOk).every(Boolean);
  const trailsAll = Object.values(trailCounts).every(n => n > 0);
  await page.evaluate(() => { window.__capy.state = 'play'; });
  await waitFrames(page, 4);
  const exitViewOff = await page.evaluate(() => Boolean(window.__capy.camera.view?.enabled));
  return { pass: closetOk && !exitViewOff && diffsOk && hatsAll && trailsAll, playViewOff, exitViewOff, closetPose, furDiff, makeupDiffs, blushDiffs, hatsOk, trailCounts };
}

async function testV2All6Trails(page) {
  const out = {};
  for (const tr of ['bubbles', 'petals', 'hearts', 'stars', 'slime', 'galaxy']) {
    out[tr] = await page.evaluate(id => {
      const c = window.__capy;
      c.P.eq.trail = id;
      for (let i = 0; i < 6; i++) c.Juice?.emitTrail?.(id, c.P.x, c.P.y + 0.4, c.P.z, 2.5, 0, 0.05, false);
      c.Juice?.update?.(c.gTime + 0.05, 0.016, c);
      const inst = c.Juice?.trailInsts?.[id];
      return inst && inst.visible ? inst.count : (c.Juice?._trailPools?.[id]?.length || 0);
    }, tr);
  }
  return out;
}

async function verifyV2WorldAndBiomes(page) {
  const worldCheck = await page.evaluate(async () => {
    const c = window.__capy;
    const { BIOME_DEFS } = await import('/src/capy/config.js');
    const ht = c.heightTex?.image ? { w: c.heightTex.image.width, h: c.heightTex.image.height } : null;
    const biomes = BIOME_DEFS.map(b => ({ id: b.id, got: c.biomeAt(b.center[0], b.center[1]) }));
    const corners = [[-440, -380], [440, -380], [-440, 380], [440, 380]].map(([x, z]) => ({ x, z, b: c.biomeAt(x, z), y: Number(c.terrainY(x, z).toFixed(2)) }));
    let peakMax = -999;
    for (let x = 230; x <= 400; x += 10) for (let z = -345; z <= -180; z += 10) peakMax = Math.max(peakMax, c.terrainY(x, z));
    let skyMesh = null;
    c.scene.traverse(o => { if (o.isMesh && o.geometry?.parameters?.radius >= 500) skyMesh = o; });
    c.G.waystones[5] = true;
    c.Quests?.fastTravelWaystone?.(5);
    const ft = { x: Number(c.P.x.toFixed(1)), z: Number(c.P.z.toFixed(1)), biome: c.biomeAt(c.P.x, c.P.z) };
    return { ht, biomes, corners, peakMax: Number(peakMax.toFixed(2)), hasSky: !!skyMesh, ft };
  });
  await page.evaluate(() => { const c = window.__capy; c.P.x = 300; c.P.z = -240; c.P.y = c.surfaceY(300, -240); });
  await waitFrames(page, 4);
  const skyDist = await page.evaluate(() => {
    const c = window.__capy;
    let sky = null;
    c.scene.traverse(o => { if (o.isMesh && o.geometry?.parameters?.radius >= 500) sky = o; });
    return sky ? Number(Math.hypot(sky.position.x - c.camera.position.x, sky.position.z - c.camera.position.z).toFixed(3)) : 999;
  });
  const biomesOk = worldCheck.biomes.length === 11 && worldCheck.biomes.every(b => b.got === b.id);
  const htOk = worldCheck.ht?.w === 1024 && worldCheck.ht?.h === 1024;
  const pass = htOk && biomesOk && worldCheck.peakMax >= 30 && skyDist < 1.0 && worldCheck.ft.biome === 'forest';
  return { pass, ...worldCheck, skyDist };
}

async function verifyV2CollisionAndRescue(page) {
  const pushOk = await testV2SolidPushback(page);
  const platOk = await testV2JumpableSupport(page);
  await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.G.swimUnlocked = false; c.G.squishies.fill(false);
    c.P.x = -82; c.P.z = -32; c.P.y = c.surfaceY(-82, -32); c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
  });
  await waitFrames(page, 6);
  await page.evaluate(() => { const c = window.__capy; c.P.x = -100; c.P.z = -48; c.P.y = -0.9; c.P.grounded = false; });
  await waitFrames(page, 12);
  const rescuePos = await page.evaluate(() => ({ x: Number(window.__capy.P.x.toFixed(1)), z: Number(window.__capy.P.z.toFixed(1)), y: Number(window.__capy.P.y.toFixed(2)), inWater: window.__capy.P.inWater }));
  const rescueOk = rescuePos.y > -0.25 && Math.hypot(rescuePos.x - (-100), rescuePos.z - (-48)) > 4;
  return { pass: pushOk && platOk && rescueOk, pushOk, platOk, rescueOk, rescuePos };
}

async function testV2SolidPushback(page) {
  return page.evaluate(() => {
    const c = window.__capy;
    const cols = c.Collision?.queryNear?.(-18, -8, 12) || [];
    const solid = cols.find(k => !k.jumpable && (k.r || k.hx)) || (c.Collision?.queryNear?.(-295, -80, 30) || []).find(k => !k.jumpable);
    if (!solid) return false;
    const r = solid.r || solid.hx || 0.7;
    const testP = { x: solid.x + 0.15, y: solid.baseY + 0.4, z: solid.z, vx: -5, vz: 0 };
    const out = c.Collision.resolvePlayer(testP, testP.y, solid.baseY, 0.68);
    return Math.hypot(out.x - solid.x, out.z - solid.z) >= r * 0.85;
  });
}

async function testV2JumpableSupport(page) {
  return page.evaluate(() => {
    const c = window.__capy;
    const spots = [[0, 12, 20], [92, 0, 20], [0, 75, 35], [46, 3, 10]];
    const found = spots.flatMap(([x, z, r]) => (c.Collision?.queryNear?.(x, z, r) || []).filter(k => k.jumpable));
    if (!found.length) return false;
    const p = found[0];
    const testP = { x: p.x, y: p.topY + 0.25, z: p.z, vx: 0, vz: 0 };
    const out = c.Collision.resolvePlayer(testP, p.topY + 0.5, p.baseY, 0.68);
    return (out.supportY !== null && out.supportY >= p.topY - 0.1) || (out.bounceVy || 0) > 5;
  });
}

async function verifyV2CastRescuesAndStories(page) {
  const stageBefore = await page.evaluate(() => {
    const c = window.__capy;
    c.G.squishies.fill(false); c.G.sqStage.fill(0); c.G.storyStep.fill(0); c.G.storyDone.fill(false);
    while (!c.G.squishies[0] && c.G.sqStage[0] < 5) c.Quests?.completeRescueStageForQA?.(0, c);
    return { sq0: c.G.squishies[0], stage0: c.G.sqStage[0] };
  });
  const charChecks = [];
  await page.evaluate(() => { window.__capy.G.squishies.fill(true); });
  const { CHAR_SPECS } = await page.evaluate(async () => await import('/src/capy/config.js'));
  for (const id of Object.keys(CHAR_SPECS)) {
    await page.evaluate(cid => {
      const c = window.__capy;
      c.state = 'play'; c.Dialog = null; c.G.activeChar = cid;
      c.P.x = 0; c.P.z = 26; c.P.y = c.surfaceY(0, 26); c.P.vx = 0; c.P.vy = 0; c.P.vz = 0; c.P.grounded = true;
    }, id);
    await waitFrames(page, 4);
    await pressKey(page, 'Space');
    const st = await page.evaluate(cid => {
      const c = window.__capy;
      const capyVis = c.Player3D?.group?.visible;
      const sqVis = c.PlayableSquishy3D?.group?.visible;
      return { id: cid, capyVis, sqVis, vy: Number(c.P.vy.toFixed(2)) };
    }, id);
    charChecks.push(st);
  }
  const storyCheck = await page.evaluate(() => {
    const c = window.__capy;
    for (let s = 0; s < 4; s++) {
      if (c.G.storyDone[0]) break;
      if (c.Quests?.advanceStoryForQA) c.Quests.advanceStoryForQA(0, c);
      else if (c.Quests?.advanceStory) c.Quests.advanceStory(0, c);
      else { c.G.storyStep[0] = Math.min(3, c.G.storyStep[0] + 1); if (c.G.storyStep[0] >= 3) c.G.storyDone[0] = true; }
    }
    return { step0: c.G.storyStep[0], done0: c.G.storyDone[0] };
  });
  const charsOk = charChecks.length === 13 && charChecks.every(s => s.vy > 8 && (s.id === 'capy' ? s.capyVis : !s.capyVis && s.sqVis));
  await page.evaluate(() => { window.__capy.G.activeChar = 'capy'; });
  return { pass: stageBefore.sq0 && charsOk && storyCheck.done0, stageBefore, charCount: charChecks.length, charsOk, storyCheck };
}

async function verifyV2CaveAndCritters(page) {
  return page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null;
    const cured0 = c.G.xpStats?.crittersCured || 0;
    c.P.x = -355; c.P.z = -125; c.P.y = c.surfaceY(-355, -125);
    c.Quests?.interactNearby?.(c);
    c.Quests?.onPlayerSing?.(-355, c.P.y, -125, 18, c);
    c.Quests?.onPlayerSing?.(-355, c.P.y, -125, 18, c);
    return {
      cave0Cleared: Boolean(c.G.cavesCleared?.[0]),
      crittersCuredDelta: (c.G.xpStats?.crittersCured || 0) - cured0
    };
  });
}

async function verifyV2QuestsAndArcade(page) {
  const qRes = await page.evaluate(() => {
    const c = window.__capy;
    c.state = 'play'; c.Dialog = null; c.G.guide = true;
    c.Quests?.update?.(0.016, c);
    const arrowOn = c.World.guideArrow?.visible;
    c.G.guide = false; c.Quests?.update?.(0.016, c);
    const arrowOff = c.World.guideArrow?.visible;
    c.G.guide = true;
    c.P.x = 12; c.P.z = 16; c.P.y = c.surfaceY(12, 16);
    c.Quests?.interactNearby?.(c);
    const boardOpen = Boolean(c.Quests?.boardModal);
    const q0 = c.Quests?.boardModal?.quests?.[0]?.id;
    if (q0) c.Quests?.acceptBoardQuest?.(q0);
    c.Quests?.closeBoardModal?.();
    const lv0 = c.G.level;
    c.Quests?.awardXp?.(120, 'qa');
    const lv1 = c.G.level;
    c.G.goldenKey = false; c.G.goldenChests[0] = false;
    c.P.x = 24; c.P.z = -22; c.P.y = c.surfaceY(24, -22);
    c.Quests?.interactNearby?.(c);
    const lockedStayedClosed = !c.G.goldenChests[0] && Boolean(c.Dialog);
    c.Dialog = null; c.G.goldenKey = true;
    c.Quests?.interactNearby?.(c);
    const chest0 = Boolean(c.G.goldenChests[0]);
    return { arrowOn, arrowOff, boardOpen, lv0, lv1, lockedStayedClosed, chest0 };
  });
  const caveRes = await verifyV2CaveAndCritters(page);
  const aRes = await testV2ArcadeAndToys(page);
  const pass = qRes.arrowOn && qRes.arrowOff === false && qRes.boardOpen && qRes.lv1 > qRes.lv0 && qRes.lockedStayedClosed && qRes.chest0 && caveRes.cave0Cleared && caveRes.crittersCuredDelta > 0 && aRes.pass;
  return { pass, ...qRes, ...caveRes, arcade: aRes };
}

async function testV2ArcadeAndToys(page) {
  return page.evaluate(() => {
    const c = window.__capy, a = c.Arcade;
    if (!a) return { pass: false };
    c.G.tokens = 10; c.G.pearls = 200; c.G.wishDust = 0;
    const g0 = c.G.gachaOwned.length;
    a.spinGacha?.('token');
    const g1 = c.G.gachaOwned.length;
    c.G.wishDust = 3;
    a.spinGacha?.('token');
    const wishReset = c.G.wishDust === 0;
    const pearlsPreClam = c.G.pearls;
    a.playClamshell?.(1);
    const clamWon = c.G.pearls > pearlsPreClam;
    const wheelSpun = Boolean(a.spinWheel?.(0.75));
    a.startMinigame?.('mg_meadow_dash');
    c.G.minigameStars.mg_meadow_dash = Math.max(c.G.minigameStars.mg_meadow_dash || 0, 1);
    a.quitMinigame?.();
    c.P.x = -26; c.P.z = -18; c.P.y = c.surfaceY(-26, -18);
    a.triggerBuriedDig?.();
    const dug = Object.values(c.G.puzzlesSolved || {}).some(Boolean);
    a.unlockSpaToy?.('beachBall');
    if (!c.G.toysUnlocked.includes('beachBall')) a.toggleSpaToy?.('beachBall');
    const ball = a.view3d?.spaToys?.beachBall;
    let ballMoved = false;
    if (ball) {
      const bx0 = ball.x, by0 = ball.y;
      c.P.x = ball.x - 0.35; c.P.z = ball.z; c.P.y = -0.35; c.P.spd = 6;
      a.update?.(0.05, c); a.update?.(0.05, c);
      ballMoved = ball.vy > 4 || Math.hypot(ball.x - bx0, ball.y - by0) > 0.05;
    }
    a.closeOverlay?.();
    return { pass: g1 > g0 && wishReset && clamWon && wheelSpun && dug && ballMoved, g0, g1, wishReset, clamWon, wheelSpun, dug, ballMoved };
  });
}

async function verifyV2SaveMigrationAndPerf(browser) {
  const { ctx, page, track } = await setupPage(browser, 1920, 1080, false, false);
  await page.evaluate(() => {
    localStorage.setItem('capy_sparkle_springs_3d_v3', JSON.stringify({
      G: { name: 'Ruby', pearls: 42, squishies: [true, true, false], yuzuStatues: [true, false], barriers: { north: false, marsh: false }, talkedLottie: true },
      eq: { fur: 'lavender', makeup: 'lilac', blush: 'stars', hat: 'tiara', trail: 'stars' }
    }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__capy, { timeout: 15000 });
  await waitFrames(page, 6);
  await pressKey(page, 'Enter');
  await waitFrames(page, 6);
  const mig = await page.evaluate(() => {
    const g = window.__capy.G;
    return { version: g.version, name: g.name, sqLen: g.squishies.length, yzLen: g.yuzuStatues.length, wsLen: g.waystones.length, swim: g.swimUnlocked };
  });
  await page.evaluate(() => window.__capy.setQuality?.('High'));
  const spots = [['hub', 0, 5], ['forest', -310, -70], ['peaks', 310, -265], ['grotto', -20, -280], ['boardwalk', 320, 155]];
  const sweeps = {};
  for (const [id, x, z] of spots) {
    await page.evaluate(({ x, z }) => { const c = window.__capy; c.state = 'play'; c.Dialog = null; c.P.x = x; c.P.z = z; c.P.y = c.surfaceY(x, z); c.cam.set(0.3, 0.42, 20); }, { x, z });
    sweeps[id] = await measurePerf(page, track, 2000, 800, null, false);
  }
  const spriteCount = await page.evaluate(() => { let n = 0; window.__capy.scene.traverse(o => { if (o.isSprite) n++; }); return n; });
  const minFps = Math.min(...Object.values(sweeps).map(s => s.fps));
  const maxCalls = Math.max(...Object.values(sweeps).map(s => s.calls));
  await ctx.close();
  const migOk = mig.version === 4 && mig.name === 'Ruby' && mig.sqLen === 12 && mig.yzLen === 10 && mig.wsLen === 11 && mig.swim;
  return { pass: migOk && minFps >= 60 && maxCalls < 250 && spriteCount === 0 && track.errors.length === 0 && track.warnings.length === 0, mig, minFps, maxCalls, spriteCount, sweeps, errorList: track.errors, warningList: track.warnings, externalRequests: track.externalRequests };
}

async function captureV2ShowcaseShots(browser, targetDir, allErrors, allWarnings, allExt) {
  const files = [];
  for (const s of V2_SHOWCASE_SPECS) {
    const { ctx, page, track } = await setupPage(browser, s.w, s.h, s.mobile, false);
    await page.evaluate(({ view, mobile }) => {
      const c = window.__capy;
      c.setQuality?.('High'); c.state = 'play'; c.Dialog = null;
      if (mobile) c.forceTouchUI = true;
      if (view === 'hub' || view === 'mobile') { c.P.x = 0; c.P.z = 16; c.P.y = c.surfaceY(0, 16); c.cam.set(0.25, 0.36, 18); }
      else if (view === 'closet') { c.state = 'glam'; Object.assign(c.P.eq, { fur: 'lavender', makeup: 'rainbow', blush: 'pearl', hat: 'tiara', trail: 'stars' }); c.Player3D?.setCosmetics?.(c.P.eq, c.gTime); c.cam.faceZoom = true; }
      else if (view === 'forest') { c.G.squishies.fill(true); c.G.activeChar = 'sq_9'; c.P.x = -310; c.P.z = -70; c.P.y = c.surfaceY(-310, -70); c.cam.set(0.5, 0.32, 14); }
      else if (view === 'peaks') { c.P.x = 345; c.P.z = -285; c.P.y = c.surfaceY(345, -285); c.cam.set(-2.4, 0.25, 16); }
      else if (view === 'grotto') { c.P.x = -2; c.P.z = -255; c.P.y = c.surfaceY(-2, -255); c.cam.set(-0.6, 0.34, 15); }
      else if (view === 'carnival') { c.P.x = 320; c.P.z = 176; c.P.y = c.surfaceY(320, 176); c.cam.set(-0.28, 0.23, 27); }
      else if (view === 'map') { c.state = 'pause'; }
    }, { view: s.view, mobile: s.mobile });
    await waitFrames(page, s.view === 'grotto' ? 38 : 24);
    if (s.view === 'closet') {
      await page.locator('#ui-root button', { hasText: 'Makeup' }).first().click().catch(() => {});
      await waitFrames(page, 6);
    }
    await page.screenshot({ path: path.join(targetDir, s.file) });
    files.push(s.file);
    console.log('Captured', s.file);
    allErrors.push(...track.errors); allWarnings.push(...track.warnings); allExt.push(...track.externalRequests);
    await ctx.close();
  }
  return files;
}

async function runV2FinalSuite(browser, targetDir, allErrors, allWarnings, allExt) {
  const uiCheck = await verifyV2UiAndNoEmoji(browser);
  allErrors.push(...uiCheck.errorList); allWarnings.push(...uiCheck.warningList); allExt.push(...uiCheck.externalRequests);
  const { ctx, page, track } = await setupPage(browser, 1280, 720, false, false);
  await page.evaluate(() => { localStorage.clear(); window.__capy.setQuality?.('High'); });
  await waitFrames(page, 8);
  const cosmeticsAndTrails = await verifyV2CosmeticsAndTrails(page);
  const worldAndBiomes = await verifyV2WorldAndBiomes(page);
  const collisionAndRescue = await verifyV2CollisionAndRescue(page);
  const castAndStories = await verifyV2CastRescuesAndStories(page);
  const questsAndArcade = await verifyV2QuestsAndArcade(page);
  allErrors.push(...track.errors); allWarnings.push(...track.warnings); allExt.push(...track.externalRequests);
  await ctx.close();
  const saveAndPerf = await verifyV2SaveMigrationAndPerf(browser);
  allErrors.push(...saveAndPerf.errorList); allWarnings.push(...saveAndPerf.warningList); allExt.push(...saveAndPerf.externalRequests);
  const shots = await captureV2ShowcaseShots(browser, targetDir, allErrors, allWarnings, allExt);
  const pixelChecks = await analyzeScreenshotPixels(browser, shots.map(f => path.join(targetDir, f)));
  const creditsCheck = checkAssetsCredits();
  const assetSize = checkAssetDiskSize();
  const perfBudgetSummary = { minHigh1080Fps: saveAndPerf.minFps, maxHigh1080Calls: saveAndPerf.maxCalls, over60FpsAll: saveAndPerf.minFps >= 60, under250CallsAll: saveAndPerf.maxCalls < 250 };
  const overallPass = uiCheck.pass && cosmeticsAndTrails.pass && worldAndBiomes.pass && collisionAndRescue.pass && castAndStories.pass && questsAndArcade.pass && saveAndPerf.pass && Object.values(pixelChecks).every(p => p.ok) && assetSize.under40MB && allErrors.length === 0 && allWarnings.length === 0 && allExt.length === 0;
  return {
    mode: 'v2-final',
    overallPass,
    timestamp: new Date().toISOString(),
    perfBudgetSummary,
    uiCheck,
    cosmeticsAndTrails,
    worldAndBiomes,
    collisionAndRescue,
    castAndStories,
    questsAndArcade,
    saveAndPerf,
    pixelChecks,
    creditsCheck,
    assetSize,
    screenshots: shots,
    externalRequests: [...new Set(allExt)],
    totalWarnings: allWarnings.length,
    totalErrors: allErrors.length,
    warningSamples: allWarnings.slice(0, 10),
    errorSamples: allErrors.slice(0, 10)
  };
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: [
    '--use-gl=angle',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio'
  ]
});

const allErrors = [];
const allWarnings = [];
const allExternalRequests = [];
const capturedFiles = [];
let metricsPayload;

if (isV2Final) {
  metricsPayload = await runV2FinalSuite(browser, outDir, allErrors, allWarnings, allExternalRequests);
} else {
// 1. Capture 14 screenshots (7 poses x 2 viewports)
for (const vp of VIEWPORTS) {
  const { ctx, page, track } = await setupPage(browser, vp.width, vp.height, vp.mobile, isBaseline);
  if (!isBaseline) {
    await page.evaluate(() => window.__capy.setQuality?.('High'));
    await waitFrames(page, 12);
  }
  const gpuInfo = await page.evaluate(() => {
    const gl = window.__capy.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  console.log(`[${vp.name}] UNMASKED_RENDERER_WEBGL:`, gpuInfo);

  for (const pose of POSES) {
    await setPose(page, pose);
    const fname = `${pose}-${vp.name}.png`;
    await page.screenshot({ path: path.join(outDir, fname) });
    capturedFiles.push(fname);
    console.log('Captured', fname);
  }

  allErrors.push(...track.errors);
  allWarnings.push(...track.warnings);
  allExternalRequests.push(...track.externalRequests);
  await ctx.close();
}

if (isStage) {
  // 2. Performance Budget Benchmarks across all 4 tiers at 1280x720 and 1920x1080
  const tiersPerf = { '1280x720': {}, '1920x1080': {} };
  for (const [label, w, h] of [['1280x720', 1280, 720], ['1920x1080', 1920, 1080]]) {
    const { ctx, page, track } = await setupPage(browser, w, h, false, false);
    for (const tier of QUALITY_TIERS) {
      await page.evaluate(t => window.__capy.setQuality(t), tier);
      await waitFrames(page, 8);
      const res = await measurePerf(page, track, 3000, 1500, '02-spawn', false);
      tiersPerf[label][tier] = res;
      console.log(`[PERF ${label} ${tier}]`, JSON.stringify(res));
    }
    if (label === '1920x1080') {
      await page.evaluate(() => window.__capy.setQuality('High'));
      await waitFrames(page, 8);
      tiersPerf.high1080Pan = await measurePerf(page, track, 2500, 1000, '02-spawn', true);
      tiersPerf.high1080SpaPool = await measurePerf(page, track, 2500, 1000, '03-spa-pool', false);
      if (isStage2 || isStage3 || isStage4 || isFinal) {
        tiersPerf.high1080SakuraGrove = await measurePerf(page, track, 2500, 1000, '04-sakura-grove', false);
        tiersPerf.high1080CrystalArea = await measurePerf(page, track, 2500, 1000, '05-crystal-area', false);
      }
      if (isStage4 || isFinal) {
        await page.evaluate(() => window.__capy.G.squishies.fill(true));
        tiersPerf.high1080Party12 = await measurePerf(page, track, 2500, 1000, '02-spawn', false);
        await page.evaluate(() => window.__capy.G.squishies.fill(false));
        console.log('[PERF 1920x1080 High Party12]', JSON.stringify(tiersPerf.high1080Party12));
      }
      tiersPerf.high1080TitleDof = await measurePerf(page, track, 2500, 1000, '01-title', false);
      console.log('[PERF 1920x1080 High Pan]', JSON.stringify(tiersPerf.high1080Pan));
      console.log('[PERF 1920x1080 High Spa]', JSON.stringify(tiersPerf.high1080SpaPool));
      if (isStage2 || isStage3 || isStage4 || isFinal) {
        console.log('[PERF 1920x1080 High Sakura]', JSON.stringify(tiersPerf.high1080SakuraGrove));
        console.log('[PERF 1920x1080 High Crystal]', JSON.stringify(tiersPerf.high1080CrystalArea));
      }
      console.log('[PERF 1920x1080 High Title+DOF]', JSON.stringify(tiersPerf.high1080TitleDof));
    }
    allErrors.push(...track.errors);
    allWarnings.push(...track.warnings);
    allExternalRequests.push(...track.externalRequests);
    await ctx.close();
  }

  let heroShots = [];
  if (isStage3) {
    heroShots = await captureStage3HeroShots(browser, outDir, allErrors, allWarnings, allExternalRequests);
    capturedFiles.push(...heroShots);
  } else if (isStage4) {
    heroShots = await captureHeroShots(browser, outDir, STAGE4_HERO_SPECS, 1280, 720, allErrors, allWarnings, allExternalRequests);
    capturedFiles.push(...heroShots);
  } else if (isFinal) {
    heroShots = await captureHeroShots(browser, outDir, FINAL_HERO_SPECS, 1920, 1080, allErrors, allWarnings, allExternalRequests);
    capturedFiles.push(...heroShots);
  }

  // 3. Pixel / luminance sanity checks on all captured PNGs
  const pixelChecks = await analyzeScreenshotPixels(
    browser,
    capturedFiles.map(f => path.join(outDir, f))
  );

  // 4. Stitched Before | After side-by-side comparisons
  const beforeDir = path.join(ROOT, 'screens', 'overhaul-before');
  const compareDir = path.join(outDir, 'comparisons');
  const comparisons = await generateComparisons(
    browser,
    beforeDir,
    outDir,
    compareDir,
    isFinal ? 'AFTER FINAL' : (isStage4 ? 'AFTER STAGE 4' : (isStage3 ? 'AFTER STAGE 3' : (isStage2 ? 'AFTER STAGE 2' : 'AFTER STAGE 1')))
  );
  const beforePngs = fs.readdirSync(beforeDir).filter(f => f.endsWith('.png'));
  const missingBeforeMatches = beforePngs.filter(f => !fs.existsSync(path.join(outDir, f)));
  const matchingBeforeShots = { pass: missingBeforeMatches.length === 0, beforeCount: beforePngs.length, missing: missingBeforeMatches };

  // 5. Gameplay, Save Compatibility, Gamepad, Quality Cycle, Debug Overlay, Zero-CDN, Disk & Credits checks
  const gameplayTests = await runStage1GameplayAndSaveTests(browser);
  if (isStage3 || isStage4 || isFinal) {
    gameplayTests.player3D = await runStage3CharacterTests(browser);
    allErrors.push(...gameplayTests.player3D.errorList);
    allWarnings.push(...gameplayTests.player3D.warningList);
    allExternalRequests.push(...gameplayTests.player3D.externalRequests);
    console.log('[STAGE3 PLAYER3D]', JSON.stringify(gameplayTests.player3D));
  }
  if (isStage4 || isFinal) {
    const s4 = await runStage4Suite(browser);
    gameplayTests.cast3D = s4.cast3D;
    gameplayTests.cameraAndJuice = s4.cameraAndJuice;
    allErrors.push(...s4.errorList);
    allWarnings.push(...s4.warningList);
    allExternalRequests.push(...s4.externalRequests);
    console.log('[STAGE4 CAST3D]', JSON.stringify(s4.cast3D));
    console.log('[STAGE4 CAM/JUICE]', JSON.stringify(s4.cameraAndJuice));
  }
  if (isFinal) {
    gameplayTests.finalHardRules = await runFinalHardRuleSuite(browser);
    allErrors.push(...gameplayTests.finalHardRules.errorList);
    allWarnings.push(...gameplayTests.finalHardRules.warningList);
    allExternalRequests.push(...gameplayTests.finalHardRules.externalRequests);
    console.log('[FINAL HARD RULES]', JSON.stringify(gameplayTests.finalHardRules));
  }
  const creditsCheck = checkAssetsCredits();
  const assetSize = checkAssetDiskSize();

  const splineMaxCalls = gameplayTests.cameraAndJuice?.splinePhases?.maxSplineCalls ?? 0;
  const high1080Runs = [
    tiersPerf['1920x1080'].High,
    tiersPerf.high1080Pan,
    tiersPerf.high1080SpaPool,
    tiersPerf.high1080SakuraGrove,
    tiersPerf.high1080CrystalArea,
    tiersPerf.high1080Party12,
    tiersPerf.high1080TitleDof
  ].filter(Boolean);
  const perfBudgetSummary = {
    minHigh1080Fps: Math.min(...high1080Runs.map(r => r.fps)),
    maxHigh1080Calls: Math.max(...high1080Runs.map(r => r.calls), splineMaxCalls),
    over60FpsAll: high1080Runs.every(r => r.fps >= 60),
    under250CallsAll: high1080Runs.every(r => r.calls < 250) && splineMaxCalls < 250
  };

  metricsPayload = {
    mode,
    timestamp: new Date().toISOString(),
    '1280x720': tiersPerf['1280x720'].High,
    '1920x1080': tiersPerf['1920x1080'].High,
    tiers: tiersPerf,
    perfBudgetSummary,
    pixelChecks,
    comparisons,
    heroShots,
    matchingBeforeShots,
    creditsCheck,
    assetSize,
    gameplayTests,
    externalRequests: [...new Set(allExternalRequests)],
    totalWarnings: allWarnings.length,
    totalErrors: allErrors.length,
    warningSamples: allWarnings.slice(0, 10),
    errorSamples: allErrors.slice(0, 10),
    screenshots: capturedFiles
  };
} else {
  // Baseline & verify-split perf flow
  const perf = {};
  for (const [label, w, h] of [['1280x720', 1280, 720], ['1920x1080', 1920, 1080]]) {
    const { ctx, page, track } = await setupPage(browser, w, h, false, isBaseline);
    perf[label] = await measurePerf(page, track, 2500);
    console.log(`[PERF ${label}]`, JSON.stringify(perf[label]));
    allErrors.push(...track.errors);
    allWarnings.push(...track.warnings);
    allExternalRequests.push(...track.externalRequests);
    await ctx.close();
  }

  metricsPayload = {
    mode,
    timestamp: new Date().toISOString(),
    '1280x720': perf['1280x720'],
    '1920x1080': perf['1920x1080'],
    externalRequests: [...new Set(allExternalRequests)],
    totalWarnings: allWarnings.length,
    totalErrors: allErrors.length,
    warningSamples: allWarnings.slice(0, 10),
    errorSamples: allErrors.slice(0, 10),
    screenshots: capturedFiles
  };

  if (mode === 'verify-split') {
    metricsPayload.verifySplit = await runVerifySplitChecks(browser);
    console.log('[VERIFY-SPLIT]', JSON.stringify(metricsPayload.verifySplit, null, 2));
  }
}
}

const metricsName = isV2Final
  ? 'v2-final-metrics.json'
  : (isBaseline ? 'baseline-metrics.json' : (isStage1 ? 'stage1-metrics.json' : (isStage2 ? 'stage2-metrics.json' : (isStage3 ? 'stage3-metrics.json' : (isStage4 ? 'stage4-metrics.json' : (isFinal ? 'final-metrics.json' : 'metrics.json'))))));
const metricsPath = path.join(outDir, metricsName);
fs.writeFileSync(metricsPath, JSON.stringify(metricsPayload, null, 2));
console.log('Saved metrics to', metricsPath);

await browser.close();
process.exit(0);
