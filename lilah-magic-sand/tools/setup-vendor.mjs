// Vendors local fonts, @mediapipe/tasks-vision JS/WASM, and .task models with zero CDN runtime calls.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PARENT_ROOT = path.resolve(PROJECT_ROOT, '..');

const MODELS = [
  {
    name: 'hand_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
  },
  {
    name: 'pose_landmarker_lite.task',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
  }
];

function copyFonts() {
  const fontDest = path.join(PROJECT_ROOT, 'assets', 'fonts');
  fs.mkdirSync(fontDest, { recursive: true });
  for (const file of ['Fredoka.ttf', 'Fredoka-OFL.txt']) {
    const src = path.join(PARENT_ROOT, 'vendor', 'fonts', file);
    if (!fs.existsSync(src)) throw new Error(`Missing font asset: ${src}`);
    fs.copyFileSync(src, path.join(fontDest, file));
  }
  console.log('[vendor] Copied Fredoka font assets.');
}

function vendorMediaPipePackage() {
  const mpDest = path.join(PROJECT_ROOT, 'vendor', 'mediapipe');
  const wasmDest = path.join(mpDest, 'wasm');
  fs.mkdirSync(wasmDest, { recursive: true });
  const tmpDir = path.join(PROJECT_ROOT, '.tmp-mp-pack');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  try {
    const out = execSync('npm pack @mediapipe/tasks-vision', { cwd: tmpDir, encoding: 'utf8' }).trim();
    const tgzName = out.split(/\r?\n/).pop().trim();
    execFileSync('tar', ['-xzf', tgzName], { cwd: tmpDir });
    const pkgDir = path.join(tmpDir, 'package');
    fs.copyFileSync(path.join(pkgDir, 'vision_bundle.mjs'), path.join(mpDest, 'vision_bundle.mjs'));
    const wasmFiles = fs.readdirSync(path.join(pkgDir, 'wasm'));
    for (const wf of wasmFiles) {
      fs.copyFileSync(path.join(pkgDir, 'wasm', wf), path.join(wasmDest, wf));
    }
    console.log(`[vendor] Copied vision_bundle.mjs and ${wasmFiles.length} WASM files.`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function downloadModel(model, modelsDir) {
  const target = path.join(modelsDir, model.name);
  if (fs.existsSync(target) && fs.statSync(target).size > 1_000_000) {
    console.log(`[vendor] ${model.name} already present (${fs.statSync(target).size} bytes).`);
    return;
  }
  console.log(`[vendor] Downloading ${model.name}...`);
  const res = await fetch(model.url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${model.url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength < 1_000_000) throw new Error(`Unexpected small model size for ${model.name}`);
  fs.writeFileSync(target, buf);
  console.log(`[vendor] Saved ${model.name} (${buf.byteLength} bytes).`);
}

async function main() {
  copyFonts();
  vendorMediaPipePackage();
  const modelsDir = path.join(PROJECT_ROOT, 'vendor', 'mediapipe', 'models');
  fs.mkdirSync(modelsDir, { recursive: true });
  for (const model of MODELS) {
    await downloadModel(model, modelsDir);
  }
  console.log('[vendor] All assets vendored cleanly.');
}

main().catch((err) => {
  console.error('[vendor] Failed:', err);
  process.exit(1);
});
