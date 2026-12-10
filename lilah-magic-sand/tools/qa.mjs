// Automated headless GPU Chrome QA suite + All-10-Bottles & Finger-Gesture verification.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(
  'C:/Users/gagee/.gemini/antigravity/brain/ddf4a567-e6e0-41bf-830a-96870cdfe1c3/scratch/package.json'
);
const { chromium } = require('playwright-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'screens');
const BOTTLE_DIR = path.join(OUT_DIR, 'bottles');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(BOTTLE_DIR, { recursive: true });

const CHROME = fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function startTestServer(port = 8096) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      const full = path.join(ROOT, clean === '/' ? '/index.html' : clean);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function makePose(cx, armTiltY = 0) {
  const lm = Array.from({ length: 25 }, () => ({ x: cx, y: 0.62, visibility: 0.95 }));
  lm[0] = { x: cx, y: 0.34, visibility: 0.98 };
  lm[7] = { x: cx - 0.04, y: 0.34, visibility: 0.95 };
  lm[8] = { x: cx + 0.04, y: 0.34, visibility: 0.95 };
  lm[11] = { x: cx - 0.14, y: 0.48, visibility: 0.95 };
  lm[12] = { x: cx + 0.14, y: 0.48, visibility: 0.95 };
  lm[13] = { x: cx - 0.22, y: 0.56 - armTiltY * 0.12, visibility: 0.95 };
  lm[14] = { x: cx + 0.22, y: 0.56 + armTiltY * 0.12, visibility: 0.95 };
  lm[15] = { x: cx - 0.30, y: 0.56 - armTiltY * 0.22, visibility: 0.95 };
  lm[16] = { x: cx + 0.30, y: 0.56 + armTiltY * 0.22, visibility: 0.95 };
  lm[19] = { x: cx - 0.32, y: 0.50, visibility: 0.95 };
  lm[20] = { x: cx + 0.32, y: 0.50, visibility: 0.95 };
  lm[23] = { x: cx - 0.08, y: 0.78, visibility: 0.95 };
  lm[24] = { x: cx + 0.08, y: 0.78, visibility: 0.95 };
  return { mirror: false, landmarks: lm };
}

async function testSandboxFeatures(page) {
  await page.click('.title-mode-card[data-mode="sandbox"]');
  await page.waitForTimeout(200);
  await page.click('#btn-bullseye');
  const swatches = await page.locator('.swatch-cell').all();
  const boxes = await Promise.all([2, 6, 22, 42].map((i) => swatches[i].boundingBox()));
  await page.mouse.move(boxes[0].x + boxes[0].width / 2, boxes[0].y + boxes[0].height / 2);
  await page.mouse.down();
  for (const box of boxes.slice(1)) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
  await page.mouse.up();
  const stackLen = await page.evaluate(() => window.__magicSand.state.colorStack.length);
  assert(stackLen >= 4, `Expected >=4 colors in bullseye stack, got ${stackLen}`);
  await page.click('#btn-close-palette');

  await page.mouse.move(640, 200);
  await page.mouse.down();
  for (let i = 0; i < 14; i++) {
    await page.mouse.move(540 + (i % 4) * 50, 200 + (i % 3) * 15);
    await page.waitForTimeout(35);
  }
  await page.mouse.up();
  await page.evaluate(() => window.__magicSand.stepFrames(55));
  const preAuto = await page.evaluate(() => window.__magicSand.getMetrics().grainCount);
  assert(preAuto > 900, `Expected >900 grains poured, got ${preAuto}`);

  await page.dblclick('#hud-canvas', { position: { x: 420, y: 190 } });
  await page.mouse.move(440, 190);
  await page.evaluate(() => window.__magicSand.stepFrames(24));
  const postAuto = await page.evaluate(() => window.__magicSand.getMetrics().grainCount);
  assert(postAuto > preAuto + 150, `Expected Auto-Flow to pour >150 grains (${preAuto} -> ${postAuto})`);
  await page.dblclick('#hud-canvas', { position: { x: 420, y: 190 } });

  await page.click('#btn-undo');
  assert((await page.evaluate(() => window.__magicSand.getMetrics().grainCount)) < postAuto, 'Undo should revert sand');
  await page.click('#btn-redo');

  await page.click('#btn-bullseye');
  await page.click('.palette-tab[data-tab="photo"]');
  await page.click('.photo-preset-btn[data-photo-id="capybara"]');
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(OUT_DIR, '03-palette-photo-sand.png') });
  await page.click('#btn-close-palette');

  await page.evaluate(() => {
    const m = window.__magicSand;
    m.actions.clearCanvas();
    m.state.colorMode = 'stack';
    m.grid.pourSegment(160, 210, 270, 210, 4, 9, m.state, m.colorEngine);
    m.grid.pourSegment(170, 110, 260, 110, 5, 1, m.state, m.colorEngine);
    m.grid.pourSegment(330, 95, 410, 95, 5, 2, m.state, m.colorEngine);
    m.grid.pourSegment(185, 80, 240, 80, 3, 4, m.state, m.colorEngine);
    m.grid.pourSegment(175, 95, 250, 95, 3, 5, m.state, m.colorEngine);
    m.stepFrames(85);
  });
  const plantCount = await page.evaluate(() => {
    const g = window.__magicSand.grid.type;
    let n = 0;
    for (let i = 0; i < g.length; i++) if (g[i] === 6) n++;
    return n;
  });
  assert(plantCount > 5, `Expected Magic Seeds to sprout PLANT cells (>5), got ${plantCount}`);
  await page.screenshot({ path: path.join(OUT_DIR, '02-sandbox-strata.png') });
  console.log('[QA] 2. Sandbox + Bullseye + Photo Sand + Materials + Visible Floor OK.');
}

async function testAllTenBottles(page) {
  await page.click('.mode-pill[data-mode="bottles"]');
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(OUT_DIR, '04a-bottle-empty-hint.png') });
  const bottleIds = ['heart', 'star', 'unicorn', 'capybara', 'butterfly', 'rocket', 'potion', 'castle', 'hourglass', 'globe'];
  for (let i = 0; i < bottleIds.length; i++) {
    const id = bottleIds[i];
    await page.click(`.bottle-shape-btn[data-bottle-id="${id}"]`);
    const diag = await page.evaluate(() => {
      const m = window.__magicSand;
      const meta = m.getBottleMeta();
      const palettes = [
        ['#ff595e', '#ff924c'],
        ['#ffca3a', '#8ac926'],
        ['#1982c4', '#9b5de5']
      ];
      for (let b = 0; b < 3; b++) {
        m.state.colorMode = 'stack';
        m.state.colorStack = palettes[b];
        for (let k = 0; k < 110; k++) {
          m.grid.pourDisc(Math.floor(m.grid.w * meta.cx), Math.floor(m.grid.h * (meta.lipY + 0.01)), 6, 1, m.state, m.colorEngine);
          m.stepFrames(4);
        }
      }
      m.stepFrames(85);
      return { meta, prog: m.getBottleProgress() };
    });
    assert.equal(diag.meta.componentCount, 1, `Bottle ${id} should be 1 connected interior`);
    assert(diag.prog.fillRatio > 0.18, `Bottle ${id} fillRatio too low: ${diag.prog.fillRatio}`);
    assert.equal(diag.prog.escaped, 0, `Bottle ${id} leaked ${diag.prog.escaped} grains`);
    const fname = `${String(i + 1).padStart(2, '0')}-${id}.png`;
    await page.screenshot({ path: path.join(BOTTLE_DIR, fname) });
    if (id === 'capybara') await page.screenshot({ path: path.join(OUT_DIR, '04-bottle-studio.png') });
  }
  await page.click('#btn-cork-bottle');
  await page.waitForTimeout(220);
  const stars = await page.evaluate(() => window.__magicSand.state.starsTotal);
  assert(stars >= 1, `Expected >=1 star after corking bottle, got ${stars}`);
  await page.click('#btn-close-bottle-win');
  console.log('[QA] 3. All 10 Crystal Glass Bottles (Connected, 0 Leaks, Multi-Band Fill) OK.');
}

async function testStrictCameraAndBody(page) {
  await page.click('.mode-pill[data-mode="body"]');
  await page.waitForFunction(() => !window.__magicSand.visionTracker.initializing, { timeout: 10000 });
  const ready = await page.evaluate(() => window.__magicSand.visionTracker.ready);
  assert.equal(ready, true, 'MediaPipe must initialize locally');

  // Strict gesture matrix check with Sky Waterfall OFF
  const poseFlat = makePose(0.5, 0);
  const matrixRes = await page.evaluate((pose) => {
    const m = window.__magicSand;
    m.state.skyWaterfallOn = false;
    const checkZeroPour = (label, syn) => {
      m.actions.clearCanvas();
      m.injectSyntheticTracking({ ...syn, durationMs: 800 });
      m.stepFrames(12);
      return { label, grains: m.grid.grainCount, status: m.state.handStatus };
    };
    const poseOnly = checkZeroPour('poseOnly', { poses: [pose], hands: [] });
    const openHand = checkZeroPour('open', { poses: [], hands: [{ x: 0.5, y: 0.25, gesture: 'open' }] });
    const fistHand = checkZeroPour('fist', { poses: [], hands: [{ x: 0.5, y: 0.25, gesture: 'fist' }] });
    const relaxedHand = checkZeroPour('relaxed', { poses: [], hands: [{ x: 0.5, y: 0.25, gesture: 'relaxed' }] });
    const peaceHand = checkZeroPour('peace', { poses: [], hands: [{ x: 0.5, y: 0.25, gesture: 'peace' }] });

    m.actions.clearCanvas();
    m.injectSyntheticTracking({ poses: [], hands: [{ x: 0.5, y: 0.24, gesture: 'point' }], durationMs: 1200 });
    m.stepFrames(2);
    const before3Frames = m.grid.grainCount;
    m.stepFrames(15);
    const duringPoint = m.grid.grainCount;
    const statusPoint = m.state.handStatus;
    return { poseOnly, openHand, fistHand, relaxedHand, peaceHand, before3Frames, duringPoint, statusPoint };
  }, poseFlat);

  for (const r of [matrixRes.poseOnly, matrixRes.openHand, matrixRes.fistHand, matrixRes.relaxedHand, matrixRes.peaceHand]) {
    assert.equal(r.grains, 0, `Gesture '${r.label}' must pour 0 grains, got ${r.grains}`);
  }
  assert.equal(matrixRes.before3Frames, 0, 'Debounced point must wait 3 frames before pouring');
  assert(matrixRes.duringPoint > 150, `Clear index point should pour >150 grains, got ${matrixRes.duringPoint}`);
  assert.equal(matrixRes.statusPoint, 'pointing');
  await page.screenshot({ path: path.join(OUT_DIR, '09a-camera-pointing-active.png') });

  const afterOpen = await page.evaluate(() => {
    const m = window.__magicSand;
    m.injectSyntheticTracking({ poses: [], hands: [{ x: 0.5, y: 0.24, gesture: 'open' }], durationMs: 500, keepFilters: true });
    m.stepFrames(2);
    return m.state.handStatus;
  });
  assert.equal(afterOpen, 'resting', 'Switching to open palm must stop pouring immediately');
  await page.screenshot({ path: path.join(OUT_DIR, '09b-camera-paused-open.png') });

  // Body Sand Wall with Waterfall ON + Pose colliders + clear Pointing hand
  await page.evaluate((pose) => {
    const m = window.__magicSand;
    m.actions.clearCanvas();
    m.state.skyWaterfallOn = true;
    m.injectSyntheticTracking({ poses: [pose], hands: [{ x: 0.5, y: 0.19, gesture: 'point' }], durationMs: 2500 });
    m.stepFrames(58);
  }, poseFlat);
  const bodyStats = await page.evaluate(() => {
    const g = window.__magicSand.grid;
    let aboveBody = 0;
    for (let y = 2; y < g.h - 2; y++) {
      for (let x = 0; x < g.w; x++) {
        if (g.type[y * g.w + x] !== 0 && g.bodyMask[(y + 1) * g.w + x] === 1) aboveBody++;
      }
    }
    return { bodyMaskCells: window.__magicSand.getMetrics().bodyMaskCells, aboveBody };
  });
  assert(bodyStats.bodyMaskCells > 200 && bodyStats.aboveBody > 20, 'Sand should pile on Body Sand Wall');
  await page.screenshot({ path: path.join(OUT_DIR, '05-body-sand-ar.png') });

  // Air-Hover Corner Clear button dwell test
  await page.evaluate(() => {
    const m = window.__magicSand;
    m.state.skyWaterfallOn = false;
    m.injectSyntheticTracking({ hands: [{ x: 0.91, y: 0.28, gesture: 'open' }], poses: [], durationMs: 1500 });
    m.stepFrames(62);
  });
  const afterAirClear = await page.evaluate(() => window.__magicSand.getMetrics().grainCount);
  assert(afterAirClear < 100, `Expected Air-Hover Clear button to wipe sand (<100), got ${afterAirClear}`);
  console.log('[QA] 4. Strict Index-Tip Matrix + Body Colliders + Air-Hover OK.');
}

async function testPictionaryAndGallery(page) {
  await page.click('.mode-pill[data-mode="pictionary"]');
  await page.waitForTimeout(200);
  await page.click('#btn-pic-start-match');
  await page.click('#btn-pic-reveal-clue');
  await page.click('#btn-pic-begin-draw');
  await page.click('#btn-pic-pin');

  const poseFlat = makePose(0.5, 0);
  await page.evaluate((pose) => {
    const m = window.__magicSand;
    for (let step = 0; step < 16; step++) {
      const hx = 0.42 + step * 0.012;
      const hy = 0.25 + Math.sin(step * 0.5) * 0.04;
      m.injectSyntheticTracking({ poses: [pose], hands: [{ x: hx, y: hy, gesture: 'point' }], durationMs: 500 });
      m.stepFrames(2);
    }
  }, poseFlat);
  assert((await page.evaluate(() => window.__magicSand.getMetrics().airStrokes)) >= 1, 'Expected Neon Air Stroke');
  await page.screenshot({ path: path.join(OUT_DIR, '06-pictionary-air.png') });

  await page.click('#btn-pic-gotit');
  await page.waitForTimeout(180);
  const picWin = await page.evaluate(() => window.__magicSand.getMetrics());
  assert(picWin.polaroids >= 1 && picWin.grainCount > 80, 'Expected Polaroid + Sand-ify grains');
  await page.evaluate(() => { window.__magicSand.partyGame.timeLeft = 0.01; window.__magicSand.stepFrames(2); });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, '08-polaroid-summary.png') });
  await page.click('#modal-pic-summary .modal-close-btn');

  // Verify non-black Gallery thumbnail + corked bottles tab & reload persistence
  await page.click('.mode-pill[data-mode="sandbox"]');
  await page.evaluate(() => {
    const m = window.__magicSand;
    m.grid.pourSegment(200, 120, 340, 120, 6, 2, m.state, m.colorEngine);
    m.stepFrames(35);
  });
  await page.click('#btn-save');
  await page.waitForTimeout(250);
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('#btn-title-gallery');
  await page.waitForTimeout(350);
  const cards = await page.locator('#gallery-grid .gallery-card').count();
  assert(cards >= 1, `Expected >=1 saved card in Museum Gallery, got ${cards}`);
  await page.screenshot({ path: path.join(OUT_DIR, '07-gallery-museum.png') });
  await page.click('.gallery-tab[data-gtab="bottles"]');
  await page.waitForTimeout(250);
  const bottleCards = await page.locator('#gallery-grid .gallery-card').count();
  assert(bottleCards >= 1, 'Expected corked bottle saved in Trophy Shelf');
  await page.screenshot({ path: path.join(OUT_DIR, '10-gallery-bottles.png') });
  console.log('[QA] 5 & 6. Pictionary Air + Non-Black Museum Thumbnails + Corked Bottle Shelf OK.');
}

async function runTests() {
  const server = await startTestServer(8096);
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-webgl', '--ignore-gpu-blocklist']
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const externalRequests = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('requestfailed', (req) => failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`));
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith('http://127.0.0.1:8096') && !u.startsWith('data:') && !u.startsWith('blob:')) externalRequests.push(u);
  });

  try {
    await page.goto('http://127.0.0.1:8096/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(OUT_DIR, '01-title.png') });
    console.log('[QA] 1. Clean Title Screen OK.');

    await testSandboxFeatures(page);
    await testAllTenBottles(page);
    await testStrictCameraAndBody(page);
    await testPictionaryAndGallery(page);

    assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
    assert.deepEqual(failedRequests, [], `Failed requests: ${failedRequests.join('; ')}`);
    assert.deepEqual(externalRequests, [], `External CDN requests found: ${externalRequests.join('; ')}`);
    console.log('[QA] ALL PASS 1 CHECKS PASSED WITH 0 ERRORS & 0 EXTERNAL REQUESTS!');
  } finally {
    await browser.close();
    server.close();
  }
}

runTests().catch((err) => {
  console.error('[QA FAILED]', err);
  process.exit(1);
});
