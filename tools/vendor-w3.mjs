// Vendor 1K JPG CC0 PBR texture pairs from Poly Haven locally (zero runtime CDN calls)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEX_DIR = path.join(ROOT, 'assets', 'capy', 'textures');
const ASSETS_CAPY_DIR = path.join(ROOT, 'assets', 'capy');
const CREDITS_PATH = path.join(ROOT, 'ASSETS-CREDITS.md');
const STAGE2_HEADING = '## Stage 2 Terrain & Bark PBR Textures (Poly Haven CC0)';
const REQUEST_TIMEOUT_MS = 15000;

const TEXTURE_SLOTS = [
  {
    slot: 'grass',
    label: 'Grass / Ground Cover',
    diffFile: 'grass_diff.jpg',
    norFile: 'grass_nor.jpg',
    candidates: ['forrest_ground_01', 'leaves_forest_ground', 'forest_floor'],
    fallbackTerms: ['grass', 'forest', 'ground']
  },
  {
    slot: 'sand',
    label: 'Beach & Lagoon Sand',
    diffFile: 'sand_diff.jpg',
    norFile: 'sand_nor.jpg',
    candidates: ['coast_sand_01', 'aerial_beach_01', 'sand_01'],
    fallbackTerms: ['sand', 'beach']
  },
  {
    slot: 'path',
    label: 'Cobblestone Paths & Plaza',
    diffFile: 'path_diff.jpg',
    norFile: 'path_nor.jpg',
    candidates: ['cobblestone_floor_08', 'stone_pathway_02', 'flagstone_floor'],
    fallbackTerms: ['cobblestone', 'pathway', 'flagstone']
  },
  {
    slot: 'rock',
    label: 'Cliffs & Boulders',
    diffFile: 'rock_diff.jpg',
    norFile: 'rock_nor.jpg',
    candidates: ['rock_face_03', 'aerial_rocks_02', 'rock_boulder_dry'],
    fallbackTerms: ['rock', 'cliff', 'boulder']
  },
  {
    slot: 'bark',
    label: 'Tree Bark',
    diffFile: 'bark_diff.jpg',
    norFile: 'bark_nor.jpg',
    candidates: ['bark_willow_02', 'bark_brown_02', 'pine_bark'],
    fallbackTerms: ['bark', 'tree']
  }
];

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function isValidJpegBuffer(buf) {
  return buf.length > 15 * 1024 && buf[0] === 0xff && buf[1] === 0xd8;
}

async function downloadJpeg(url, outPath) {
  const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!isValidJpegBuffer(buf)) {
    throw new Error(`Invalid JPEG (${buf.length} bytes, magic=${buf[0]?.toString(16)} ${buf[1]?.toString(16)}) from ${url}`);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

function findMapUrl(filesJson, keyPatterns) {
  for (const pat of keyPatterns) {
    const key = Object.keys(filesJson).find((k) => pat.test(k));
    const entry = key && filesJson[key]?.['1k']?.jpg;
    if (entry?.url) return entry.url;
  }
  return null;
}

async function resolveAssetForSlot(slotCfg, catalog) {
  const tried = new Set();
  const candidates = [...slotCfg.candidates];

  if (catalog) {
    for (const term of slotCfg.fallbackTerms) {
      for (const [id, info] of Object.entries(catalog)) {
        const hay = `${id} ${info?.name || ''} ${(info?.tags || []).join(' ')}`.toLowerCase();
        if (hay.includes(term) && !candidates.includes(id)) {
          candidates.push(id);
        }
      }
    }
  }

  for (const id of candidates) {
    if (tried.has(id)) continue;
    tried.add(id);
    try {
      const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
      const diffUrl = findMapUrl(files, [/^Diffuse$/i, /^diff$/i, /^albedo$/i, /^col$/i]);
      const norUrl = findMapUrl(files, [/^nor_gl$/i]);
      if (diffUrl && norUrl) {
        const meta = catalog?.[id] || {};
        return {
          id,
          name: meta.name || id,
          authors: meta.authors ? Object.keys(meta.authors).join(', ') : 'Poly Haven',
          diffUrl,
          norUrl
        };
      }
    } catch (err) {
      console.warn(`[WARN] Candidate ${id} failed for ${slotCfg.slot}: ${err.message}`);
    }
  }
  throw new Error(`No suitable 1K JPG Diffuse+nor_gl Poly Haven texture found for slot "${slotCfg.slot}"`);
}

function getDirByteSize(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) total += getDirByteSize(full);
    else if (ent.isFile()) total += fs.statSync(full).size;
  }
  return total;
}

function updateCredits(records) {
  const existing = fs.existsSync(CREDITS_PATH) ? fs.readFileSync(CREDITS_PATH, 'utf8') : '';
  const idx = existing.indexOf(STAGE2_HEADING);
  const stage1Part = (idx === -1 ? existing : existing.slice(0, idx)).trimEnd();

  const lines = [
    STAGE2_HEADING,
    '- **Source Catalog:** Poly Haven (`1K` JPG `Diffuse` + `nor_gl` OpenGL normal maps)',
    '- **License:** CC0 1.0 Universal (Public Domain Dedication)',
    ''
  ];
  for (const rec of records) {
    lines.push(`### ${rec.label} (\`${rec.id}\`)`);
    lines.push(`- **Poly Haven Asset:** ${rec.name} (\`${rec.id}\`) by ${rec.authors}`);
    lines.push(`- **Source URL:** https://polyhaven.com/a/${rec.id}`);
    lines.push(`- **Diffuse Map:** \`assets/capy/textures/${rec.diffFile}\` — ${rec.diffUrl} (${(rec.diffBytes / 1024).toFixed(1)} KB)`);
    lines.push(`- **Normal Map (nor_gl):** \`assets/capy/textures/${rec.norFile}\` — ${rec.norUrl} (${(rec.norBytes / 1024).toFixed(1)} KB)`);
    lines.push('- **License:** CC0 1.0 Universal');
    lines.push('');
  }

  const next = `${stage1Part}\n\n${lines.join('\n').trimEnd()}\n`;
  fs.writeFileSync(CREDITS_PATH, next, 'utf8');
  console.log(`[CREDITS] Updated ${path.relative(ROOT, CREDITS_PATH)} (Stage 1 preserved).`);
}

async function main() {
  fs.mkdirSync(TEX_DIR, { recursive: true });
  let catalog = null;
  try {
    catalog = await fetchJson('https://api.polyhaven.com/assets?t=textures');
    console.log(`[API] Loaded Poly Haven texture catalog (${Object.keys(catalog).length} assets).`);
  } catch (err) {
    console.warn(`[WARN] Catalog fetch failed (${err.message}); trying direct asset IDs...`);
  }

  const records = [];
  let addedBytes = 0;

  for (const slotCfg of TEXTURE_SLOTS) {
    const asset = await resolveAssetForSlot(slotCfg, catalog);
    const diffPath = path.join(TEX_DIR, slotCfg.diffFile);
    const norPath = path.join(TEX_DIR, slotCfg.norFile);

    const diffBytes = await downloadJpeg(asset.diffUrl, diffPath);
    const norBytes = await downloadJpeg(asset.norUrl, norPath);
    addedBytes += diffBytes + norBytes;

    console.log(
      `[OK] ${slotCfg.slot} -> ${asset.id} ("${asset.name}"): ` +
      `${slotCfg.diffFile}=${(diffBytes / 1024).toFixed(1)}KB, ${slotCfg.norFile}=${(norBytes / 1024).toFixed(1)}KB`
    );

    records.push({
      label: slotCfg.label,
      id: asset.id,
      name: asset.name,
      authors: asset.authors,
      diffFile: slotCfg.diffFile,
      norFile: slotCfg.norFile,
      diffUrl: asset.diffUrl,
      norUrl: asset.norUrl,
      diffBytes,
      norBytes
    });
  }

  // Final verification of every file on disk
  for (const slotCfg of TEXTURE_SLOTS) {
    for (const fname of [slotCfg.diffFile, slotCfg.norFile]) {
      const fpath = path.join(TEX_DIR, fname);
      const buf = fs.readFileSync(fpath);
      if (!isValidJpegBuffer(buf)) {
        throw new Error(`Verification failed for ${fpath}`);
      }
    }
  }

  const totalAssetsBytes = getDirByteSize(ASSETS_CAPY_DIR);
  console.log(
    `[SIZE] Added textures: ${(addedBytes / (1024 * 1024)).toFixed(2)} MB (< 15 MB limit); ` +
    `Total assets/capy/: ${(totalAssetsBytes / (1024 * 1024)).toFixed(2)} MB (< 20 MB limit)`
  );
  if (addedBytes >= 15 * 1024 * 1024) throw new Error(`Added textures exceeded 15 MB (${addedBytes} bytes)`);
  if (totalAssetsBytes >= 20 * 1024 * 1024) throw new Error(`assets/capy exceeded 20 MB (${totalAssetsBytes} bytes)`);

  updateCredits(records);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[ERROR]', err);
    process.exit(1);
  });
