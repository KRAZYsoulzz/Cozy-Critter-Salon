// Vendor Three.js r186 JSM addons + CC0 Poly Haven HDRI locally (zero runtime CDN calls)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JSM_BASE = 'https://unpkg.com/three@0.186.0/examples/jsm/';
const JSM_DIR = path.join(ROOT, 'vendor', 'jsm');
const HDR_URL = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr';
const HDR_OUT = path.join(ROOT, 'assets', 'capy', 'env', 'pastel_sky_1k.hdr');
const CREDITS_OUT = path.join(ROOT, 'ASSETS-CREDITS.md');

const ENTRY_ADDONS = [
  'environments/RoomEnvironment.js',
  'loaders/HDRLoader.js',
  'loaders/RGBELoader.js',
  'postprocessing/GTAOPass.js',
  'postprocessing/SMAAPass.js',
  'shaders/FXAAShader.js'
];

const visited = new Set();
const downloaded = [];

function extractRelativeImports(code) {
  const specs = new Set();
  const re = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    specs.add(m[1] || m[2]);
  }
  return [...specs];
}

async function fetchJsmRecursive(relPath) {
  const norm = path.posix.normalize(relPath.replace(/\\/g, '/'));
  if (norm.startsWith('..') || visited.has(norm)) return;
  visited.add(norm);

  const localPath = path.join(JSM_DIR, ...norm.split('/'));
  let code;

  if (fs.existsSync(localPath) && fs.statSync(localPath).size > 0) {
    code = fs.readFileSync(localPath, 'utf8');
  } else {
    const url = JSM_BASE + norm;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
    code = await res.text();
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    fs.writeFileSync(localPath, code, 'utf8');
    downloaded.push(norm);
    console.log(`[JSM] Downloaded ${norm} (${Buffer.byteLength(code)} bytes)`);
  }

  const dir = path.posix.dirname(norm);
  for (const spec of extractRelativeImports(code)) {
    const target = path.posix.normalize(path.posix.join(dir, spec));
    await fetchJsmRecursive(target);
  }
}

async function downloadHdr() {
  if (fs.existsSync(HDR_OUT)) {
    const existing = fs.readFileSync(HDR_OUT);
    if (existing.length > 100 * 1024 && existing.subarray(0, 10).toString('ascii') === '#?RADIANCE') {
      console.log(`[HDR] Verified existing ${path.relative(ROOT, HDR_OUT)} (${existing.length} bytes)`);
      return existing.length;
    }
  }

  const res = await fetch(HDR_URL);
  if (!res.ok) throw new Error(`Failed to fetch HDR ${HDR_URL}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length <= 100 * 1024) {
    throw new Error(`HDR file too small (${buf.length} bytes)`);
  }
  const header = buf.subarray(0, 10).toString('ascii');
  if (header !== '#?RADIANCE') {
    throw new Error(`Invalid HDR header: ${JSON.stringify(header)}`);
  }

  fs.mkdirSync(path.dirname(HDR_OUT), { recursive: true });
  fs.writeFileSync(HDR_OUT, buf);
  console.log(`[HDR] Downloaded ${path.relative(ROOT, HDR_OUT)} (${buf.length} bytes, header=${header})`);
  return buf.length;
}

function patchFxaaHlsl() {
  const fxaaPath = path.join(JSM_DIR, 'shaders', 'FXAAShader.js');
  if (!fs.existsSync(fxaaPath)) return;
  let code = fs.readFileSync(fxaaPath, 'utf8');
  const next = code
    .replace('return texture( tex2D, uv );', 'return textureLod( tex2D, uv, 0.0 );')
    .replace(
      /if \(\s*ShouldSkipPixel\(\s*luminance\s*\)\s*\)\s*\{\s*return Sample\(\s*tex2D,\s*uv\s*\);\s*\}([\s\S]*?)return Sample\(\s*tex2D,\s*uv\s*\);/,
      (_, body) => `vec4 result;\n\t\t\tif ( ShouldSkipPixel( luminance ) ) {\n\t\t\t\tresult = Sample( tex2D, uv );\n\t\t\t} else {\n${body}\t\t\tresult = Sample( tex2D, uv );\n\t\t\t}\n\t\t\treturn result;`
    );
  if (next !== code) {
    fs.writeFileSync(fxaaPath, next, 'utf8');
    console.log('[JSM] Applied HLSL X3595/X4000 cleanups to shaders/FXAAShader.js');
  }
}

function writeCredits() {
  const md = `# Assets & Third-Party Credits

## Three.js r186 & Vendored JSM Addons
- **Library:** Three.js \`0.186.0\` (\`vendor/three.module.js\`, \`vendor/three.core.js\`, and \`vendor/jsm/**\`)
- **Vendored W1 Modules:**
  - \`vendor/jsm/environments/RoomEnvironment.js\`
  - \`vendor/jsm/loaders/HDRLoader.js\` (and \`RGBELoader.js\`)
  - \`vendor/jsm/postprocessing/GTAOPass.js\`
  - \`vendor/jsm/postprocessing/SMAAPass.js\`
  - \`vendor/jsm/shaders/GTAOShader.js\`, \`PoissonDenoiseShader.js\`, \`SMAAShader.js\`, \`FXAAShader.js\`, \`CopyShader.js\`
  - \`vendor/jsm/math/SimplexNoise.js\`
- **Source:** https://unpkg.com/three@0.186.0/examples/jsm/
- **License:** MIT License (see [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt))

## Environment IBL HDRI
- **Local Path:** \`assets/capy/env/pastel_sky_1k.hdr\`
- **Asset Name:** Kloofendal 48d Partly Cloudy (Pure Sky) — 1K HDR
- **Creators:** Greg Zaal (Original), Jarod Guest (Sky edits) via Poly Haven
- **Source URL:** https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
- **Download URL:** https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr
- **License:** CC0 1.0 Universal (Public Domain Dedication)
`;
  fs.writeFileSync(CREDITS_OUT, md, 'utf8');
  console.log(`[CREDITS] Wrote ${path.relative(ROOT, CREDITS_OUT)}`);
}

async function main() {
  for (const entry of ENTRY_ADDONS) {
    await fetchJsmRecursive(entry);
  }
  patchFxaaHlsl();
  await downloadHdr();
  writeCredits();
  console.log(`[DONE] Visited ${visited.size} JSM files (${downloaded.length} newly downloaded).`);
}

main()
  .then(() => setTimeout(() => process.exit(0), 50))
  .catch((err) => {
    console.error('[ERROR]', err);
    setTimeout(() => process.exit(1), 50);
  });
