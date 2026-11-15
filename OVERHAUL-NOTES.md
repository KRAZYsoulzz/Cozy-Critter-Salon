# Sparkle Springs 3D Visual Overhaul — Technical Notes

## Stage 1: Foundation Split, Lighting/Post-Processing & Atmosphere/Water

**Date:** 2026-11-13
**Verification Target:** `http://localhost:8000/capybara-sparkle-springs.html`
**GPU Tested:** `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`
**QA Runner:** [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`node tools/capy-qa.mjs stage1`)

---

### 1. Summary of Changes by Workstream

#### Step 0 — Untouched Backup & ES-Module Foundation (`w0-foundation`)
- Archived full pre-overhaul workspace snapshot (1,060 files, `capybara-sparkle-springs.html` 110,901 bytes) into `_archive/v7-pre-visual-overhaul/`.
- Refactored `capybara-sparkle-springs.html` into a 30-line HTML shell loading local `./vendor/fonts/Fredoka.ttf` and `./src/capy/main.js`, split across 11 ES modules in `src/capy/` (`config.js`, `state.js`, `audio.js`, `input.js`, `engine.js`, `atmosphere.js`, `world.js`, `characters.js`, `gameplay.js`, `hud.js`, `main.js`).
- Added Backtick (`Backquote`) telemetry overlay and Pause menu Graphics Quality cycle (`auto` -> `Low` -> `Medium` -> `High` -> `Ultra`) persisted under `localStorage['capy_sparkle_quality_v1']`, while keeping legacy saves under `capy_sparkle_springs_3d_v3` compatible.

#### W1 — IBL Lighting, Soft Shadows, Post-Processing & Quality Tiers (`w1-lighting`)
- **Vendored Assets (zero runtime CDN calls):** `tools/vendor-w1.mjs` vendored Three.js r186 addons (`RoomEnvironment.js`, `HDRLoader.js`, `RGBELoader.js`, `GTAOPass.js`, `SMAAPass.js`, `GTAOShader.js`, `PoissonDenoiseShader.js`, `SMAAShader.js`, `FXAAShader.js`, `CopyShader.js`, `SimplexNoise.js`) and downloaded Poly Haven CC0 1K HDRI `assets/capy/env/pastel_sky_1k.hdr` (1,435,119 bytes), documented in [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md).
- **IBL & Lighting (`src/capy/engine.js`):**
  - Synchronous `RoomEnvironment` PMREM at boot upgraded asynchronously to `pastel_sky_1k.hdr` (soft shoulder compression `1.6/4.2` + `0.50` scale before PMREM), with smooth biome `scene.environmentIntensity` (`hub: 0.78`, `meadow: 0.80`, `lagoon: 0.85`, `marsh: 0.62`, `cavern: 0.42`).
  - Replaced deprecated `PCFSoftShadowMap` with `THREE.PCFShadowMap` (`warnings === 0`).
  - Golden-hour key `sunLight` (`#fff0d4`, `1.85`, `shadow.radius = 3.0`, `bias = -0.00035`, `normalBias = 0.035`), sky/lavender `hemiLight` (`#fff8ee` / `#7b6cf6`, `0.85`), and opposite aqua `rimLight` (`#a5f3fc`, `0.38`) with world-space shadow texel snapping (`±36` frustum in play/dialog, `±62` on title).
- **Post-Processing (`EffectComposer` with `HalfFloatType` + `DepthStencilFormat` `DepthTexture`):**
  - `RenderPass` -> `GTAOPass` (depth-only `setGBuffer(currentDepthTex)` with `0` extra geometry passes; `0.55x` / 12 samples on `High`, `0.85x` / 16 samples on `Ultra`, disabled on `Low`/`Medium`) -> `UnrealBloomPass` (`threshold = 1.06`, `radius = 0.50`, `strength = 0.24..0.30` selective to HDR emissives/glints) -> `CozyBokehShader` (12-tap Vogel-disk DOF active only on `title` and `Dialog` in `High`/`Ultra`) -> `GradeShader` (`1.02/1.00/0.97` warm highlight tint, +8% vibrance, `0.13` vignette, `0.006` grain) -> `OutputPass` (`THREE.AgXToneMapping`, exposure `1.04`) -> `FXAAShader` (`Medium`) / `SMAAPass` (`High`/`Ultra`).
- **Quality Scaling & Telemetry (`TIER_SETTINGS`):**
  - `Low`: `maxDpr: 0.85`, `shadowSize: 512`, `grassScale: 0.50` (1,750/3,500), AO off, DOF off, AA off.
  - `Medium`: `maxDpr: 1.05`, `shadowSize: 1024`, `grassScale: 0.75` (2,625/3,500), AO off, DOF off, FXAA on.
  - `High`: `maxDpr: 1.50`, `shadowSize: 2048`, `grassScale: 1.00` (3,500/3,500), AO `0.55x`, DOF (title/dialog), SMAA on.
  - `Ultra`: `maxDpr: 2.00`, `shadowSize: 4096`, `grassScale: 1.00` (3,500/3,500), AO `0.85x`, DOF (title/dialog), SMAA on.
  - `renderer.info.autoReset = false` copies frame totals into `App.debug` after each frame before `renderer.info.reset()`, so reflection passes are counted accurately.

#### W2 — Sky, Clouds, Height Fog, Light Shafts, Reflective Water & Hot Spring (`w2-atmo-water`)
- **World-Space Height Fog (`installHeightFog()` in `src/capy/atmosphere.js`):**
  - Patched `ShaderChunk` fog hooks (`vFogWorldPos = (inverse(viewMatrix) * mvPosition).xyz`) combining exponential distance fog, low-basin valley mist (`y < 3.6`), and sun-directional aerial inscattering (capped at `0.88`).
- **Sky, Clouds & Light Shafts (`src/capy/atmosphere.js`):**
  - Atmospheric Rayleigh/Mie `skyDome` (`< 0.82` base luminance with `2.2` HDR solar disc, per-biome palettes, twinkling cavern stars & aurora).
  - Replaced 42 individual cloud meshes with 2 rim-lit `InstancedMesh` cloud layers (2 draw calls).
  - Slanted `InstancedMesh` volumetric-style light shafts (1 draw call, hidden on `Low`) aligned to `sunDirVec` with dual-frequency streaks, Fresnel edge fade, vertical feathering, and proximity fade.
- **Reflective/Caustic Water & Raised Rainbow Hot Spring (`src/capy/atmosphere.js`, `src/capy/world.js`):**
  - Planar reflection render target (`384x384` High / `512x512` Ultra, skipped with `uHasReflect = 0` on Low/Medium) using Lengyel oblique clipping and `shadowMap.autoUpdate = false` in a `try/finally` block.
  - `waterMesh` samples upgraded `256x256` `heightTex` for smooth shoreline alpha fade, depth color gradient, dual-layer Voronoi caustics, `fbm2` shoreline lace foam, and Schlick Fresnel planar/sky reflections.
  - Fixed buried baseline spa water by raising `spaMesh` to `y = 0.42` (`rimMesh` `0.38`, `innerCurbMesh` `0.22`) above `y = 0.348` sand, adding rainbow Voronoi mineral caustics, rim bubbles, and rising `steamPoints` + `sparkleMotes` scaled by quality tier (`0.4 / 0.7 / 1.0 / 1.4`).
  - Fixed hidden grass tufts inside the spa/paths by dropping hidden tufts `-5.0` units below terrain instead of leaving surface stubs, upgraded `beaconBeam` to a soft additive shader, and tuned selective bloom `emissiveIntensity` (`1.3–2.1`) on glowing magic objects without changing `terrainY`, `surfaceY`, or object positions.

---

### 2. Baseline vs. Stage 1 Measured Performance Metrics

Measured on `02-spawn` (`1.5s` warmup + `3.0s` sample window on Stage 1; `2.5s` sample window on Baseline) in headless GPU Chrome (`deviceScaleFactor: 1`, `AMD Radeon RX 9070 XT`):

| Configuration | Resolution | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | DPR | Grass Count | Warnings | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Baseline** | `1280x720` | 165.00 | 6.06 | 6.2 | 113 | 181,624 | 71 | 12 | 1.00 | — | 1 | 0 |
| **Baseline** | `1920x1080` | 165.01 | 6.06 | 6.2 | 109 | 181,616 | 74 | 12 | 1.00 | — | 1 | 0 |
| **Stage 1 Low** | `1280x720` | 165.01 | 6.06 | 6.2 | 117 | 192,605 | 69 | 35 | 0.85 | 1,750 | 0 | 0 |
| **Stage 1 Medium** | `1280x720` | 165.01 | 6.06 | 6.2 | 119 | 208,708 | 69 | 35 | 1.00 | 2,625 | 0 | 0 |
| **Stage 1 High** | `1280x720` | 165.01 | 6.06 | 6.3 | 191 | 338,680 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 1 Ultra** | `1280x720` | 165.01 | 6.06 | 6.3 | 191 | 338,680 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 1 Low** | `1920x1080` | 165.01 | 6.06 | 6.2 | 125 | 192,621 | 69 | 35 | 0.85 | 1,750 | 0 | 0 |
| **Stage 1 Medium** | `1920x1080` | 165.01 | 6.06 | 6.2 | 127 | 208,724 | 69 | 35 | 1.00 | 2,625 | 0 | 0 |
| **Stage 1 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 211 | 338,720 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 1 Ultra** | `1920x1080` | 165.01 | 6.06 | 6.2 | 207 | 338,712 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |

**Additional `1920x1080 High` Snapshots (`2.5s` after `1.0s` warmup):**
- **Camera Panning (`02-spawn`):** `165.01 FPS`, `6.06 ms avg`, `6.2 ms p95`, `199` calls, `338,172` tris, `0` warnings/errors.
- **Hot Spring (`03-spa-pool`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `212` calls, `339,814` tris, `0` warnings/errors.
- **Title + CozyBokeh DOF (`01-title`):** `165.02 FPS`, `6.06 ms avg`, `6.2 ms p95`, `211` calls, `339,998` tris, `0` warnings/errors.

**Budget Targets Check:**
- `High` at `1920x1080`: `165.01 FPS >= 60 FPS` (display-refresh-capped at 165 Hz).
- `High` draw calls at `1920x1080`: `211 < 250` (including the planar reflection render pass).
- Console errors & warnings: `0` errors, `0` warnings across all contexts (Baseline `PCFSoftShadowMap` warning resolved).
- External CDN calls: `0` (`externalRequests: []`); all modules and assets served locally.

---

### 3. Regression & Compatibility Verification Summary

All automated checks in [`screens/overhaul-after-stage1/stage1-metrics.json`](screens/overhaul-after-stage1/stage1-metrics.json) passed (`pass: true`):
- **Legacy Save Compatibility (`capy_sparkle_springs_3d_v3`):** Pre-overhaul save (`name: 'Ruby'`, `pearls: 55`, `eq.hat: 'tiara'`) showed `"▶ Continue Ruby's Adventure"` on Title and loaded cleanly (`state === 'play'`, `P.eq.hat === 'tiara'`, `G.pearls === 55`).
- **Fresh Adventure & Core Quests:** Title -> Name -> Diff -> Play, Lottie dialog (`(0, 10)`) advancing mission to Mochi rescue, Pink Slime Pad (`(-16, 15)`) launch (`vy: 22.35`), Mochi rescue (`squishies[0]`, `+12` pearls `20 -> 32`, Rescue overlay dismissed via `Space`).
- **Mimi's Boutique (`(-18, -4)`):** Verified all 5 Glam tabs (`fur`, `makeup`, `blush`, `hat`, `trail`) rendered all 30 items and equipped across all 5 categories.
- **East River Wooden Bridge (`(46, 3)`):** Walked across bridge with `minMidY = 0.62 >= 0.6` and `inWater = false`.
- **Sparkle Sing & King Wobble Boss:** `KeyE` unlocked North Barrier at `(0, -34)`, spawned 3 Yuzus at `(0, -85)`, cured King Wobble (`Boss.hits: 0 -> 1 -> 2 -> 3`, `Boss.cured: true`, `squishies[11]: true`, `G.party: true`).
- **Pause Quality Toggle & Debug Overlay:** Cycled `auto -> Low -> Medium -> High -> Ultra` (verifying `Low` grass halving `3,500 -> 1,750` and `Medium` `2,625`) and verified `Backquote` toggles & renders `DEBUG TELEMETRY` on `#hud`.
- **Simulated Xbox Gamepad (`navigator.getGamepads` + `vibrationActuator.playEffect` spy):** Left stick movement (`x: 18 -> 19.23`), `A` button jump (`vy: 13.19`) + `dual-rumble`, and Slime Pad boing `dual-rumble` (`strongMagnitude: 0.6`) verified.
- **Luminance/Pixel Sanity:** All 14 screenshots passed automated luminance checks (`meanLuma: 122.8–188.7`, `pctNearBlack: 0%`, `pctClippedWhite: <= 0.41%`).

---

### 4. Known Caveats & Observations

- **165 Hz VSync Cap:** Headless ANGLE on the 165 Hz display caps `requestAnimationFrame` at ~165 FPS (`6.06 ms`), so true GPU headroom above 165 FPS is not distinguishable via rAF interval alone (`avgMs` / `p95Ms` remain steady at `6.06` / `6.2 ms` across all 4 tiers).
- **Pre-existing Mobile (`390x844`) Top-Bar HUD Crowding:** On `390x844` portrait viewports, the top-left `Mochi` status pill and centered biome pill overlap slightly in both Baseline (`overhaul-before`) and Stage 1 (`overhaul-after-stage1`) because `src/capy/hud.js` layout was preserved unchanged in Stage 1.
- **Static Server Concurrency Note:** When cold-loading 30+ uncached ES modules simultaneously against Python's default `http.server` on port `8000` (TCP listen backlog `5`), occasional transient `ERR_CONNECTION_REFUSED` can occur; `tools/capy-qa.mjs` includes a clean retry on `ERR_CONNECTION_REFUSED` during initial navigation (without suppressing any 404s, shader/console errors, or external requests), and Node's [`tools/serve.mjs`](tools/serve.mjs) avoids this backlog limit.

---

### 5. Output Artifacts & Screenshots

- **Metrics JSON:** [`screens/overhaul-after-stage1/stage1-metrics.json`](screens/overhaul-after-stage1/stage1-metrics.json)
- **Stage 1 Screenshots (14 PNGs, `1280x720` & `390x844`):** `screens/overhaul-after-stage1/` (`01-title` through `07-boss`)
- **Side-by-Side Before | After Comparisons (9 PNGs):** `screens/overhaul-after-stage1/comparisons/`
  - Desktop (`1280x720`): `compare-01-title.png` .. `compare-07-boss.png`
  - Mobile (`390x844`): `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`
- **Asset Credits:** [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md)

---

## Stage 2: Textured Terrain, Sculpted Foliage/Props, Wet Spa Stones & Fog Polish

**Date:** 2026-11-13
**Verification Target:** `http://localhost:8000/capybara-sparkle-springs.html`
**GPU Tested:** `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`
**QA Runner:** [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`node tools/capy-qa.mjs stage2`)

---

### 1. Summary of Changes by Workstream

#### W3 — Poly Haven CC0 PBR Textures, World-Space Terrain & Sculpted Foliage/Props (`w3-world-props`)
- **Local PBR Texture Suite (`tools/vendor-w3.mjs` -> `assets/capy/textures/`):**
  - Downloaded 5 Poly Haven 1K JPG CC0 PBR pairs (`forrest_ground_01`, `coast_sand_01`, `cobblestone_floor_08`, `rock_face_03`, `bark_willow_02` diffuse + OpenGL normal maps — 10 JPG files, `10,389,803` bytes / `9.91 MB`) and updated [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md). Total `assets/capy/` disk footprint: `11,824,922` bytes (`11.28 MB <= 40 MB`, 11 files).
- **World-Space Multi-Layer Terrain (`src/capy/world.js`):**
  - Upgraded terrain (`208x180`) with a 4-layer world-space shader blend featuring pastel contrast-normalized biome tinting, triplanar `rock_diff`/`rock_nor` cliff slopes, glossy wet shoreline sand & cobblestone plaza/paths, and `nor_gl` detail normals without disturbing `terrainY` or `surfaceY`.
- **High-Density Ground Dressing & Fauna (`World.reflectionSkipMeshes`):**
  - Upgraded grass field to `5,600` wrapping PBR + SSS grass tufts (`aSeed`, world-exact heightmap/path/water/pavilion masking) scaled by quality tier (`2,800` Low = `50%`, `4,200` Medium = `75%`, `5,600` High/Ultra = `100%`), plus static `InstancedMesh` dressing (`850` clover, `650` merged 3D wildflowers, `480` pebbles with `.computeBoundingSphere()`).
  - Added instanced ambiance fauna: `36` butterflies, `160` fireflies, and `16` circling birds, alongside `updateWorld` tier scaling.
- **Sculpted Trees, Props & Interactive Contracts:**
  - Replaced primitive trees with curved/root-flared bark sakura trunks + crossed `512x512` normal-bent SSS blossom cards + `320` falling `petalPoints`, and curved ringed-bark palms with coconuts and `9` arched serrated feather-fronds.
  - Upgraded Crystal Cavern crystals to transmissive/iridescent `MeshPhysicalMaterial` (`transmissionResolutionScale = 0.5`, toggled off on `Low`), marsh mushrooms with gill glow, 2 FBM mossy boulder variants, 3-mesh East River wooden bridge (`surfaceY(46, 3) = 0.62`), open-arch 5-mesh Mimi's Boutique pavilion, instanced `pearlInstMesh` for all 90 Dewdrop Pearls (preserving `pr.mesh.visible` sync & `gameplay.js` contracts), and sculpted `slimes` / `barriers` / `statues` / `ring` / `tads` / `clams` / `rings` / `hoops` / `chimes` / `buds` / `yuzus`.
  - **Stage 2 QA Fix Verified:** Initial Stage 2 visual QA (`compare-07-boss.png`) caught inverted `LatheGeometry` `domePts` winding in `World.slimes` (`src/capy/world.js`, causing `FrontSide` domes to appear hollow from above); `@w3-world-props` reversed the loop (`i = 10` down to `0`) and re-verification confirmed solid glossy slime domes across all pads.

#### W2 — Wet River Stone Rim, NW Stone Lantern/Bamboo Spout, Fog & Reflection Polish (`w2-atmo-water`)
- **Sculpted Wet River Stones & Hot Spring Accent (`src/capy/atmosphere.js`):**
  - Removed the primitive `TorusGeometry` `rimMesh` / `innerCurbMesh` and replaced them with `stoneInst` (`THREE.InstancedMesh`, `52` instances: `38` boulders + `14` flat stepping stones at `r ≈ 10.95–11.75`, lowered south `+Z` approach stones) built from subdivided FBM-sculpted `IcosahedronGeometry(1.0, 2)` with flattened undersides and `computeBoundingSphere()`.
  - Shaded with glossy wet `MeshPhysicalMaterial` (`roughness: 0.22`, `metalness: 0.04`, `clearcoat: 0.65`, `clearcoatRoughness: 0.18`, procedural `makeStoneGrainTex()` `bumpMap`, per-instance pastel river-stone tints, and `onBeforeCompile` lower-rim darkening/wetting).
  - Added `spaAccentGroup` at NW rim (`ang = 2.35 rad`, `r = 11.4`, clear of Lottie) with 2 merged meshes (`lanternStoneMesh` + `lanternGlowMesh` at `emissiveIntensity: 1.5`).
- **Mid-Distance Fog & Planar Reflection Guard (`src/capy/atmosphere.js`):**
  - Lowered `BIOME_PALETTES` `fogDensity` (`hub: 0.0033`, `meadow: 0.0032`, `lagoon: 0.0032`, `marsh: 0.0038`, `cavern: 0.0044`) and tuned `buildFogChunks` (`heightBand = 1.0 - smoothstep(0.0, 3.2, vFogWorldPos.y)`, `valleyDist = smoothstep(44.0, 138.0, vFogDepth)`, `heightFog` multiplier `0.18`, `fogFactor` cap `0.85`).
  - Updated `renderPlanarReflection` to save, hide, and restore `appRef.World?.reflectionSkipMeshes` (clover, falling petals, fireflies, transmissive crystals) inside `try/finally`.

---

### 2. Baseline vs. Stage 1 vs. Stage 2 Measured Performance Metrics

Measured on `02-spawn` (`1.5s` warmup + `3.0s` sample window on Stage 1 & Stage 2; `2.5s` on Baseline) in headless GPU Chrome (`deviceScaleFactor: 1`, `AMD Radeon RX 9070 XT`):

| Configuration | Resolution | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | DPR | Grass Count | Warnings | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Baseline** | `1280x720` | 165.00 | 6.06 | 6.2 | 113 | 181,624 | 71 | 12 | 1.00 | — | 1 | 0 |
| **Baseline** | `1920x1080` | 165.01 | 6.06 | 6.2 | 109 | 181,616 | 74 | 12 | 1.00 | — | 1 | 0 |
| **Stage 1 High** | `1280x720` | 165.01 | 6.06 | 6.3 | 191 | 338,680 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 1 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 211 | 338,720 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 2 Low** | `1280x720` | 165.01 | 6.06 | 6.2 | 90 | 529,450 | 66 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Stage 2 Medium** | `1280x720` | 164.99 | 6.06 | 6.2 | 128 | 1,031,678 | 66 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Stage 2 High** | `1280x720` | 165.01 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 2 Ultra** | `1280x720` | 165.01 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 2 Low** | `1920x1080` | 165.01 | 6.06 | 6.2 | 90 | 529,450 | 66 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Stage 2 Medium** | `1920x1080` | 165.00 | 6.06 | 6.2 | 128 | 1,031,678 | 66 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Stage 2 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 2 Ultra** | `1920x1080` | 165.00 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |

**Additional `1920x1080 High` Stress Snapshots (`2.5s` after `1.0s` warmup):**
- **Camera Panning (`02-spawn`):** `158.58 FPS`, `6.31 ms avg`, `6.2 ms p95`, `217` calls, `1,521,690` tris, `0` warnings/errors.
- **Hot Spring (`03-spa-pool`):** `164.60 FPS`, `6.08 ms avg`, `6.1 ms p95`, `199` calls, `1,515,392` tris, `0` warnings/errors.
- **Sakura Grove (`04-sakura-grove`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `170` calls, `1,455,406` tris, `0` warnings/errors.
- **Crystal Area (`05-crystal-area`, transmissive `MeshPhysicalMaterial` crystals):** `165.01 FPS`, `6.06 ms avg`, `6.2 ms p95`, `121` calls, `1,426,936` tris, `0` warnings/errors.
- **Title + CozyBokeh DOF (`01-title`):** `155.80 FPS`, `6.42 ms avg`, `12.1 ms p95`, `228` calls, `1,529,656` tris, `0` warnings/errors.

**Budget & Asset Targets Check:**
- `High` at `1920x1080` (`02-spawn`): `165.01 FPS >= 60 FPS` and `182` draw calls (`< 250`; down from `211` in Stage 1 while increasing triangles `4.47x` to `1,513,388`).
- Peak `High` `1080p` draw calls across all stress scenes: `228 < 250` (`01-title` + DOF).
- Console errors & warnings: `0` errors, `0` warnings across all contexts.
- External CDN calls: `0` (`externalRequests: []`); all textures, HDRI, modules, and addons served locally.
- Asset disk usage (`assets/capy/`): `11,824,922` bytes (`11.28 MB <= 40 MB`, 11 files: `1.37 MB` HDRI + `9.91 MB` textures).
- [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md) checks: `exists: true`, `hasPolyHavenHdri: true`, `hasThreeAddons: true`, `hasCC0: true`, `hasStage2Textures: true`.

---

### 3. Regression, Gameplay & Visual Inspection Summary

All automated checks in [`screens/overhaul-after-stage2/stage2-metrics.json`](screens/overhaul-after-stage2/stage2-metrics.json) passed (`pass: true`):
- **Legacy Save Compatibility (`capy_sparkle_springs_3d_v3`):** Pre-overhaul save (`Ruby`, `pearls: 55`, `eq.hat: 'tiara'`) showed Continue for `Ruby` and loaded cleanly (`state: 'play'`, `sq0: true`, `yz0: true`).
- **Lottie Mission, Slime Bounce & Mochi Rescue:** Lottie dialog at `(0, 10)` advanced mission (`Welcome to Sparkle Springs` -> `First Squishy Rescue!`); Pink Slime Pad `(-16, 15)` launched (`vy: 22.35`, `slimeW: 0.95`) and Mochi rescue (`squishies[0]`) awarded `+12` pearls (`20 -> 32`) cleanly.
- **Dewdrop Pearl Pickup (`InstancedMesh` contract):** Verified `World.pearls.length === 90` on `pearlInstMesh`; collecting an uncollected pearl incremented `G.pearls` (`32 -> 33`), set `pr.got === true`, `pr.mesh.visible === false`, and zeroed the corresponding `pearlInstMesh` instance matrix scale (`instScaleZero: true`).
- **Mimi's Boutique (`(-18, -4)`):** Verified all 5 Glam tabs rendered all 30 items and equipped across `fur`, `makeup`, `blush`, `hat`, `trail`.
- **East River Wooden Bridge (`(46, 3)`):** Verified safe crossing (`minMidY: 0.62`, `anyInWater: false`, `sampleAtCenter: { x: 40.15, y: 0.62, z: 3, inWater: false }`).
- **Sparkle Sing & King Wobble Boss:** `KeyE` unlocked North Barrier, spawned 3 Yuzus, and cured King Wobble (`hits: 0 -> 1 -> 2 -> 3`, `cured: true`, `sq11: true`, `party: true`).
- **Pause Quality Toggle & Backtick Overlay:** Cycled `auto -> Low -> Medium -> High -> Ultra`, verifying `grassMaxCount: 5600` scales cleanly (`Low: 2800` = `50%`, `Medium: 4200` = `75%`, `High/Ultra: 5600` = `100%`), and verified `Backquote` toggles & renders `#hud` debug telemetry.
- **Simulated Xbox Gamepad (`navigator.getGamepads` + `playEffect` spy):** Verified stick movement (`x: 18 -> 19.08`), `A` jump (`vy: 13.41`) + `dual-rumble`, and Slime Pad boing `dual-rumble` (`strongMagnitude: 0.6`).
- **Visual & Luminance Audit (all 14 captures + 9 comparisons):**
  - All 14 screenshots passed automated luminance checks (`meanLuma: 111.44–184.31`, `pctNearBlack: 0%`, `pctClippedWhite: <= 0.40%`).
  - Manual inspection of `compare-01-title.png` .. `compare-07-boss.png`, `compare-mobile-02-spawn.png`, and `compare-mobile-03-spa-pool.png` confirmed clean PBR terrain blending with zero stretched cliff UVs, solid wet river stones and NW lantern around the spa pool, clean open-arch Mimi pavilion, clear mid-distance pastel horizon fog, shimmering water with zero underwater pond grass, glowing hanging crystal chimes, and plump glossy bounce slime domes on `07-boss`.
  - Pre-existing mobile (`390x844`) top-bar HUD overlap between the player pill and biome pill remains unchanged since `src/capy/hud.js` was outside Stage 2 scope.

---

### 4. Stage 2 Output Artifacts & Screenshots

- **Metrics JSON:** [`screens/overhaul-after-stage2/stage2-metrics.json`](screens/overhaul-after-stage2/stage2-metrics.json)
- **Stage 2 Screenshots (14 PNGs, `1280x720` & `390x844`):** `screens/overhaul-after-stage2/` (`01-title` through `07-boss`)
- **Side-by-Side Before | After Stage 2 Comparisons (9 PNGs):** `screens/overhaul-after-stage2/comparisons/`
  - Desktop (`1280x720`): `compare-01-title.png` .. `compare-07-boss.png`
  - Mobile (`390x844`): `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`
- **Asset Credits:** [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md)

---

## Stage 3: Player Capybara 3D Vertical Slice & Stage 3.1 Craftsmanship Polish

**Date:** 2026-11-13
**Verification Target:** `http://localhost:8000/capybara-sparkle-springs.html`
**GPU Tested:** `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`
**QA Runner:** [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`node tools/capy-qa.mjs stage3`)

---

### 1. Summary of Changes (`w4-characters`)

#### Sculpted Vinyl-Plush Player Capybara (`src/capy/capybara3d.js`, `src/capy/capybara3d-parts.js`, `src/capy/capybara3d-hats.js`, `src/capy/characters.js`)
- Replaced the flat 2D player `THREE.Sprite` (`playerSprite`) with `App.Player3D` (`group`, `bodyPivot`, `squashGroup`, `headGroup`, `hatAnchor`, `hatMeshes`, `eyesOpenMesh`, `eyesClosedMesh`, `singMouthMesh`, `faceGlamMesh`, `shadow`, `setCosmetics`, `meshes`), while preserving all 8 exports in `src/capy/characters.js` and 2D NPC/Squishy/Boss sprites for Stage 4.
- **Coordinate System, Grounding & Buoyancy:**
  - Local origin `(0, 0, 0)` sits centered between the 4 paws at ground level; `+Z` snout orientation turns smoothly with shortest-arc yaw damping (`targetYaw = Math.PI / 2 - P.ang`), turn banking, and idle 3/4 camera head-glance (`headGroup.rotation.y`).
  - Hot spring buoyancy floats `group.position.y` near `0.42 - 0.86` (chest-deep above the `y = 0.42` `spaMesh`, legs hidden inside pool) and water swim floats near `WATER_Y - 0.82`, keeping head, closed zen eyes, ears, and hat clearly visible above water.
- **Materials, Cosmetics (All 30 Items) & Draw-Call Budget:**
  - Shared `512x512` brushed two-tone plush palette atlas (`MeshPhysicalMaterial`, `roughness: 0.68`, `sheen: 0.90`, `sheenRoughness: 0.42`) with `256x256` micro-fur `bumpMap` (`bumpScale: 0.042`), conformant `faceGlamMesh` (`6` makeup + `6` blush styles + star/heart catchlights), `6` sculpted merged 3D hats (`yuzu` w/ folded white spa towel, `bow` w/ clear pearl heart charm, `cupcake`, 4-pawed `axolotl` w/ hat-synced `axolotlGills`, 5-peak filigree `tiara`, `unicorn`), soft radial `playerShadow`, and `App.World.reflectionSkipMeshes` registration so planar water reflections render only torso + head + active hat (`3` reflection draws).
- **Stage 3.1 Craftsmanship Polish (`capybara3d-parts.js`, `capybara3d-hats.js`, `capybara3d.js`):**
  - Split player rig builders cleanly across modular ES files (`capybara3d-parts.js`, `capybara3d-hats.js`, `capybara3d.js`), sculpted 3-toed paws with dark claw nubs & pink pads, added 5-lock cream chest ruff + tucked neck collar + 3-lock rump tuft, velvety rounded-bean nose pad + tucked corner nostrils + crisp `:3` smile & philtrum without clipping, cute bean eyebrows, swept whiskers, cupped ears w/ fluff tufts, layered clearcoat jewel eyes + 3D curled eyelashes, and synced `axolotlGills` visibility strictly to active `'axolotl'` hat while holding `meshes.length === 12` (`<= 12`).

---

### 2. Baseline vs. Stage 1 vs. Stage 2 vs. Stage 3 Measured Performance Metrics

Measured on `02-spawn` (`1.5s` warmup + `3.0s` sample window on Stages 1–3; `2.5s` on Baseline) in headless GPU Chrome (`deviceScaleFactor: 1`, `AMD Radeon RX 9070 XT`):

| Configuration | Resolution | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | DPR | Grass Count | Warnings | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Baseline** | `1280x720` | 165.00 | 6.06 | 6.2 | 113 | 181,624 | 71 | 12 | 1.00 | — | 1 | 0 |
| **Baseline** | `1920x1080` | 165.01 | 6.06 | 6.2 | 109 | 181,616 | 74 | 12 | 1.00 | — | 1 | 0 |
| **Stage 1 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 211 | 338,720 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 2 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 3.1 Low** | `1280x720` | 165.01 | 6.06 | 6.2 | 99 | 556,252 | 74 | 51 | 0.85 | 2,800 | 0 | 0 |
| **Stage 3.1 Medium** | `1280x720` | 165.01 | 6.06 | 6.2 | 143 | 1,073,458 | 74 | 51 | 1.00 | 4,200 | 0 | 0 |
| **Stage 3.1 High** | `1280x720` | 165.01 | 6.06 | 6.2 | 198 | 1,566,318 | 74 | 55 | 1.00 | 5,600 | 0 | 0 |
| **Stage 3.1 Ultra** | `1280x720` | 165.01 | 6.06 | 6.2 | 198 | 1,566,318 | 74 | 55 | 1.00 | 5,600 | 0 | 0 |
| **Stage 3.1 Low** | `1920x1080` | 165.01 | 6.06 | 6.2 | 99 | 556,252 | 74 | 51 | 0.85 | 2,800 | 0 | 0 |
| **Stage 3.1 Medium** | `1920x1080` | 165.01 | 6.06 | 6.2 | 143 | 1,073,458 | 74 | 51 | 1.00 | 4,200 | 0 | 0 |
| **Stage 3.1 High** | `1920x1080` | 165.00 | 6.06 | 6.2 | 198 | 1,566,318 | 74 | 55 | 1.00 | 5,600 | 0 | 0 |
| **Stage 3.1 Ultra** | `1920x1080` | 165.01 | 6.06 | 6.2 | 198 | 1,566,318 | 74 | 55 | 1.00 | 5,600 | 0 | 0 |

**Additional `1920x1080 High` Stress Snapshots (`2.5s` after `1.0s` warmup):**
- **Camera Panning (`02-spawn`):** `165.01 FPS`, `6.06 ms avg`, `6.2 ms p95`, `233` calls, `1,574,620` tris, `0` warnings/errors.
- **Hot Spring (`03-spa-pool`):** `165.01 FPS`, `6.06 ms avg`, `6.2 ms p95`, `215` calls, `1,568,322` tris, `0` warnings/errors.
- **Sakura Grove (`04-sakura-grove`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `194` calls, `1,538,288` tris, `0` warnings/errors.
- **Crystal Area (`05-crystal-area`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `145` calls, `1,509,818` tris, `0` warnings/errors.
- **Title + CozyBokeh DOF (`01-title`):** `165.02 FPS`, `6.06 ms avg`, `6.2 ms p95`, `244` calls, `1,582,586` tris, `0` warnings/errors.

**Budget & Asset Targets Check:**
- `perfBudgetSummary`: `minHigh1080Fps: 165 >= 60`, `maxHigh1080Calls: 244 < 250` across every `1080p High` scene (including `Title + DOF`).
- Zero console errors (`0`), zero warnings (`0`), zero HTTP 404s (`modulesLoaded200: true`, including `capybara3d.js`, `capybara3d-parts.js`, and `capybara3d-hats.js`), and zero external CDN requests (`[]`).
- Asset disk usage (`assets/capy/`): `11,824,922` bytes (`11.28 MB <= 40 MB`, `11` files).

---

### 3. Stage 3.1 Character, Regression & Visual Inspection Summary

All automated checks in [`screens/overhaul-after-stage3/stage3-metrics.json`](screens/overhaul-after-stage3/stage3-metrics.json) passed (`pass: true`):
- **3D Player Rig & Directional Turning (`gameplayTests.player3D`):**
  - `App.Player3D.group.isGroup === true` mounted in `scene` with `shadowInScene: true`, `playerSpriteCount: 0`, `meshCount: 12` (`<= 12`), `shadowCasters: 2`.
  - Real keyboard movement converged smoothly along `+X` (`KeyD -> rotY: 1.571`, diff `0`), `+Z` (`KeyS -> rotY: 0.012`, diff `0.012`), and `-X` (`KeyA -> rotY: -1.559`, diff `0.012`).
- **All 30 Cosmetics, 6 Hat Toggles & Axolotl Gill Sync:**
  - Verified all 30 cosmetic items (`6` fur, `6` makeup, `6` blush, `6` hat, `6` trail) update `App.Player3D` cleanly (`0` warnings/errors), each of the 6 3D hats (`yuzu`, `bow`, `cupcake`, `axolotl`, `tiara`, `unicorn`) sets `visible: true, castShadow: true` exclusively (`othersHidden: true`), and `axolotlGills` visibility stays strictly synchronized with the `'axolotl'` hat (`gillsSync: true`).
- **Animation Poses & Buoyancy:**
  - `zen` spa soak floated `groupY: -0.466` with `eyesClosed: true, eyesOpen: false, singMouth: false`.
  - `sing` pose set `singMouth: true, eyesClosed: true, headPitch: -0.302` while grounded cleanly (`groupY === pY: 0.357`, `shadowVis: true`).
- **Full Gameplay & Save Regression Suite:**
  - All 10 existing regression suites passed (`legacySaveCompat`, `firstMissionLottie`, `slimeAndMochiRescue`, `mimiGlamBoutique`, `dewdropPearlPickup`, `eastRiverBridge`, `singAndBoss`, `pauseQualityCycle`, `debugOverlay`, `xboxGamepad` + `dual-rumble`).
- **Visual & Luminance Audit (`14` standard + `5` hero close-ups + `9` comparisons):**
  - All 19 PNGs passed luminance checks (`meanLuma: 111.34–184.06`, `pctNearBlack: 0%`, `pctClippedWhite: <= 0.40%`).
  - Manual inspection of all 5 unobstructed close-up hero shots on the sunlit cobblestone avenue `(0, 17.6)` and hot spring `(0, 1.5)` — `hero-capy-default.png`, `hero-capy-macro-face.png`, `hero-capy-glam-tiara.png`, `hero-capy-glam-axolotl.png` (`cocoa` two-tone blaze & chest ruff contrast), and `hero-capy-spa-zen.png` — plus all 9 `compare-*.png` sheets confirmed zero grass obstruction around paws/chest ruff, crisp 3-toed paws & contact shadows, clean plush fur texture, layered jewel eyes + curled lashes, velvety nose pad + corner nostrils + continuous `:3` smile, folded Japanese spa towel under `yuzu`, 5-peak filigree `tiara`, 4-pawed `axolotl` hat, chest-deep hot spring float, and clean lagoon/cavern swimming poses.

---

### 4. Stage 3 Output Artifacts & Screenshots

- **Metrics JSON:** [`screens/overhaul-after-stage3/stage3-metrics.json`](screens/overhaul-after-stage3/stage3-metrics.json)
- **Stage 3 Screenshots (`19` PNGs: `14` at `1280x720` & `390x844` + `5` `hero-capy-*.png` close-ups):** `screens/overhaul-after-stage3/`
- **Side-by-Side Before | After Stage 3 Comparisons (`9` PNGs):** `screens/overhaul-after-stage3/comparisons/`
  - Desktop (`1280x720`): `compare-01-title.png` .. `compare-07-boss.png`
  - Mobile (`390x844`): `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`
- **Asset Credits:** [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md)

---

## Stage 4: Full 3D Supporting Cast, Camera Polish & World Juice

**Date:** 2026-11-14
**Verification Target:** `http://localhost:8000/capybara-sparkle-springs.html`
**GPU Tested:** `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`
**QA Runner:** [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`node tools/capy-qa.mjs stage4`)

---

### 1. Summary of Changes (`w4-characters` & `w5-camera-juice`)

#### 3D Supporting Cast: NPCs, Pop-Mart Squishies & Boss King Wobble (`w4-characters`)
- **`src/capy/npcs3d.js`, `src/capy/squishies3d.js`, `src/capy/boss3d.js`, `src/capy/characters.js`, `src/capy/world.js`:**
  - Replaced all remaining 2D `THREE.Sprite` billboards (`0` `THREE.Sprite`s in `scene`) with custom sculpted 3D rigs:
    - **4 NPCs (`createNpcs3D`):** `lottie` (pink guardian axolotl w/ star `wand` & float ring), `mimi` (lilac boutique axolotl w/ pink `bow`), `pip` (golden axolotl), and `sunny` (beach axolotl w/ coral star `shades`), each a `3`-mesh rig (`bodyMesh`, `headMesh`, `eyesMesh`, `n.sp === n.group`) grounded cleanly on `surfaceY(n.x, n.z)`.
    - **12 Pop-Mart Squishies (`createSquishies3D`):** `12` unique `1`-mesh sculpted collectible rigs (`sqObj.sp === sqObj.group`) toggling cleanly between wild habitat placement and the `r = 14` Spa Party ring when `G.squishies[i]` is rescued.
    - **Boss King Wobble (`createBoss3D`):** `3`-mesh `App.Boss3D` rig (`Boss.sprite === Boss.group`, `jellyBodyMesh` w/ iridescent clearcoat translucent jelly material, `crownAndCharmsMesh` gold crown + star/heart charms, and `mouthMesh` swapping `hiccup` -> `smile` geometry on cure), grounded on `terrainY` and scaling smoothly with `Boss.hits` (`0.803` at `hits = 2`) and `Boss.cured` (`0.623` when cured).
    - **Shared Cast Contact Shadows (`npcSquishyShadowInst`):** Single `17`-instance `InstancedMesh` registered in `reflectionSkipMeshes` for all 4 NPCs, 12 Squishies, and Boss King Wobble.

#### Cinematic Camera Spline, 2-Character Framing, Pooled Juice & Mobile HUD Fix (`w5-camera-juice`)
- **`src/capy/camera.js`, `src/capy/juice.js`, `src/capy/gameplay.js`, `src/capy/engine.js`, `src/capy/hud.js`, `src/capy/state.js`, `src/capy/main.js`:**
  - **Title Orbit Spline:** Closed centripetal `CatmullRomCurve3` (`TITLE_PERIOD = 36.0`) sweeping across Spa, Lagoon, Sakura Grove, and Crystal Cavern with terrain clearance enforcement (`surfaceY + 3.8`), `titleFocusPos` shadow focus tracking, and `titleFocusDist` Bokeh DOF focus distance updates.
  - **2-Character Dialog & Play Camera:** Smooth two-character over-the-shoulder framing (`dialogFocusDist`) separating Mochi and the active NPC cleanly in screen space, plus obstacle/terrain avoidance (`World.cameraObstacles`), snap detection (`App.cam._snapped`), and `triggerCameraBeat` punch.
  - **Pooled 3D Juice (`App.Juice`):** Instanced particle pools (`sparkles`, `puffs`, `ripples`, halved budgets on `Low`) driving hop/land/boing dust puffs, water/spa splash rings & wakes, `1.38x` HDR pearl/statue sparkle bursts, rescue confetti showers, `App.engine.pulseBloom`, and dual-rumble gamepad haptics.
  - **Mobile HUD Top-Bar Fix (`src/capy/hud.js`):** Narrow viewport (`W < 640`) badge width clamp + stacked Biome pill (`y = 200`) / compass layout eliminating top-bar HUD overlap on `390x844`.

---

### 2. Baseline through Stage 4 Measured Performance Metrics

Measured on `02-spawn` (`1.5s` warmup + `3.0s` sample window on Stages 1–4; `2.5s` on Baseline) in headless GPU Chrome (`deviceScaleFactor: 1`, `AMD Radeon RX 9070 XT`):

| Configuration | Resolution | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | DPR | Grass Count | Warnings | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Baseline** | `1280x720` | 165.00 | 6.06 | 6.2 | 113 | 181,624 | 71 | 12 | 1.00 | — | 1 | 0 |
| **Baseline** | `1920x1080` | 165.01 | 6.06 | 6.2 | 109 | 181,616 | 74 | 12 | 1.00 | — | 1 | 0 |
| **Stage 1 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 211 | 338,720 | 69 | 39 | 1.00 | 3,500 | 0 | 0 |
| **Stage 2 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 182 | 1,513,388 | 66 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 3.1 High** | `1920x1080` | 165.00 | 6.06 | 6.2 | 198 | 1,566,318 | 74 | 55 | 1.00 | 5,600 | 0 | 0 |
| **Stage 4 Low** | `1280x720` | 165.00 | 6.06 | 6.2 | 111 | 614,292 | 108 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Stage 4 Medium** | `1280x720` | 165.01 | 6.06 | 6.1 | 113 | 674,560 | 108 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Stage 4 High** | `1280x720` | 165.00 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 4 Ultra** | `1280x720` | 165.01 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 4 Low** | `1920x1080` | 165.00 | 6.06 | 6.1 | 111 | 614,292 | 108 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Stage 4 Medium** | `1920x1080` | 165.01 | 6.06 | 6.2 | 113 | 674,560 | 108 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Stage 4 High** | `1920x1080` | 165.01 | 6.06 | 6.2 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Stage 4 Ultra** | `1920x1080` | 165.01 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |

**Additional `1920x1080 High` Stress Snapshots (`2.5s` after `1.0s` warmup):**
- **Camera Panning (`02-spawn`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `161` calls, `953,486` tris, `118` geos, `53` tex, `0` warnings/errors.
- **Hot Spring (`03-spa-pool`):** `165.00 FPS`, `6.06 ms avg`, `6.1 ms p95`, `150` calls, `931,088` tris, `118` geos, `53` tex, `0` warnings/errors.
- **Sakura Grove (`04-sakura-grove`):** `165.00 FPS`, `6.06 ms avg`, `6.2 ms p95`, `102` calls, `844,188` tris, `120` geos, `54` tex, `0` warnings/errors.
- **Crystal Area (`05-crystal-area`):** `165.01 FPS`, `6.06 ms avg`, `6.1 ms p95`, `122` calls, `1,323,208` tris, `120` geos, `55` tex, `0` warnings/errors.
- **12-Squishy Spa Party (`02-spawn`, all 12 Squishies rescued):** `165.00 FPS`, `6.06 ms avg`, `6.1 ms p95`, `167` calls, `1,024,420` tris, `127` geos, `55` tex, `0` warnings/errors.
- **Title + CozyBokeh DOF (`01-title`):** `165.01 FPS`, `6.06 ms avg`, `6.1 ms p95`, `136` calls, `903,600` tris, `127` geos, `55` tex, `0` warnings/errors.

**Budget & Asset Targets Check:**
- `perfBudgetSummary`: `minHigh1080Fps: 165` (`>= 60`), `maxHigh1080Calls: 185` (`< 250` across every `1080p High` stress test and all `4` Title spline phases).
- Zero console errors (`0`), zero warnings (`0`), zero HTTP 404s (`modulesLoaded200: true` across all `19` modules: 11 base + `capybara3d.js`, `capybara3d-parts.js`, `capybara3d-hats.js`, `npcs3d.js`, `squishies3d.js`, `boss3d.js`, `camera.js`, `juice.js`), and zero external CDN requests (`[]`).
- Asset disk usage (`assets/capy/`): `11,824,922` bytes (`11.28 MB <= 40 MB`, `11` files).

---

### 3. Stage 4 Cast, Camera/Juice, Regression & Visual Inspection Summary

All automated suites in [`screens/overhaul-after-stage4/stage4-metrics.json`](screens/overhaul-after-stage4/stage4-metrics.json) passed (`pass: true`):
- **3D Supporting Cast (`gameplayTests.cast3D.pass === true`):**
  - Zero `THREE.Sprite`s left in `scene` (`spriteCount: 0`), `npcSquishyShadowInst.count === 17`, all 4 NPCs (`lottie`, `mimi`, `pip`, `sunny`) grounded at `groundDiff: 0` with `meshCount: 3`, `spEqGroup: true`, and `hasAcc: true`.
  - All `12/12` Squishies verified `spEqGroup: true, meshCount: 1, groundDiff: 0` in wild visibility (`[0,2,3,5,6,8]`) and `partyOk: true` around the `r = 14` Spa Party ring.
  - Boss King Wobble verified `bossSpriteEqGroup: true, bossMeshes: 3, bossGroundDiff: 0`, smooth hit shrink (`hitScale: 0.803` at `hits = 2`), cure shrink (`curedScale: 0.623`), and `mouthSwapped: true` (`hiccup` -> `smile`).
- **Camera Spline, 2-Char Dialog Framing & Pooled Juice (`gameplayTests.cameraAndJuice.pass === true`):**
  - Title spline sampled at `gTime = 4.0, 13.36, 22.72, 32.08`: `minPairDist: 49.12m`, terrain clearances `5.40m–8.65m`, `titleFocusDist` `17.57m–25.46m`, `maxSplineCalls: 185 < 250`.
  - Dialog framing (`06-npc-dialog`) verified `sepX: 0.309 >= 0.14`, `ndcP: (0.147, -0.002)`, `ndcNpc: (-0.162, -0.002)`, `dialogFocusDist: 8.77`.
  - Pooled juice verified on real gameplay actions: hop (`hopPuffs: 5`), spa entry (`ripples: 2`, `rumbles: 1`), dry-land pearl pickup (`sparkles: 31`, `pulses: 1`, `rumbles: 1`), and Mochi rescue (`state: "rescue"`, `pulseBloom`s `[0.12/0.22s, 0.20/0.50s]`, `rumbles: 2`).
- **Prior Regression Suites & Player3D:**
  - All `10` prior gameplay/save/gamepad suites (`legacySaveCompat`, `firstMissionLottie`, `slimeAndMochiRescue`, `mimiGlamBoutique`, `dewdropPearlPickup`, `eastRiverBridge`, `singAndBoss`, `pauseQualityCycle`, `debugOverlay`, `xboxGamepad`) and `player3D` (`30/30` cosmetics, `6` hats, `axolotlGills` sync, `zen`/`sing` poses) passed (`pass: true`).
- **Visual & Luminance Audit (`14` standard + `5` Stage 4 hero close-ups + `9` comparisons):**
  - All `19` PNGs passed luminance checks (`meanLuma: 97.06–187.46`, `pctNearBlack: 0%`, `pctClippedWhite: <= 0.40%`).
  - Manual inspection of `hero-stage4-lottie-dialog.png`, `hero-stage4-mimi-glam.png`, `hero-stage4-sunny-shades.png`, `hero-stage4-squishy-party.png`, `hero-stage4-king-wobble.png`, all `9` `compare-*.png` sheets (`compare-01-title.png` .. `compare-07-boss.png`, `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`), plus `390x844` screenshots (`01-title`, `04-sakura-grove`, `05-crystal-area`, `06-npc-dialog`, `07-boss`) confirmed unobstructed hero framing, iridescent King Wobble jelly/crown/mouth swap, 12-Squishy Spa Party clarity, pooled sparkle/ripple juice, and complete resolution of the mobile `390x844` top-bar HUD overlap (`Mochi` badge, action buttons, mission card, biome pill, and compass).

---

### 4. Stage 4 Output Artifacts & Screenshots

- **Metrics JSON:** [`screens/overhaul-after-stage4/stage4-metrics.json`](screens/overhaul-after-stage4/stage4-metrics.json)
- **Stage 4 Screenshots (`19` PNGs: `14` at `1280x720` & `390x844` + `5` `hero-stage4-*.png` close-ups):** `screens/overhaul-after-stage4/`
- **Side-by-Side Before | After Stage 4 Comparisons (`9` PNGs):** `screens/overhaul-after-stage4/comparisons/`
  - Desktop (`1280x720`): `compare-01-title.png` .. `compare-07-boss.png`
  - Mobile (`390x844`): `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`
- **Asset Credits:** [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md)


---

## Stage 5: Final QA Sign-Off, Per-Tier Benchmarks, Known Issues & Next-Pass Ideas

**Date:** 2026-11-13
**Verification Target:** `http://localhost:8000/capybara-sparkle-springs.html`
**GPU Tested:** `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)`
**QA Runner:** [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`node tools/capy-qa.mjs final`)

---

### 1. Workstream-by-Workstream Overhaul Summary (`W0`–`W6`)

- **`W0` (`w0-foundation`) — Archive & ES Module Foundation:** Preserved pre-overhaul snapshot in `_archive/v7-pre-visual-overhaul/`, split monolithic HTML into `capybara-sparkle-springs.html` (local `vendor/fonts/Fredoka.ttf` SIL OFL 1.1) plus modular ES architecture across `19` active `src/capy/*.js` modules, Backtick (`Backquote`) telemetry HUD, Pause quality selector (`auto`, `Low`, `Medium`, `High`, `Ultra`), and preserved `capy_sparkle_springs_3d_v3` save compatibility.
- **`W1` (`w1-lighting`) — IBL Lighting, Shadows & Post-Processing:** Vendored Three.js r186 addons (`vendor/jsm/**`), `RoomEnvironment` boot fallback + Poly Haven CC0 `pastel_sky_1k.hdr` IBL (`scene.environmentIntensity` per biome), replaced deprecated `PCFSoftShadowMap` with `THREE.PCFShadowMap` (`0` WebGL warnings), tuned golden-hour shadow texel snapping, and built the `HalfFloatType` `EffectComposer` pipeline (`GTAOPass`, selective HDR `UnrealBloomPass`, `CozyBokehShader` DOF on Title/Dialog, `GradeShader`, `OutputPass` w/ `AgXToneMapping`, `FXAA`/`SMAA`), plus `auto` quality step-down on sustained frame over-budget.
- **`W2` (`w2-atmo-water`) — Atmosphere, Volumetric-Style Light Shafts, Reflective Water & Hot Spring:** Installed world-space height fog (`installHeightFog`), atmospheric Rayleigh/Mie `skyDome`, `2`-call instanced cloud layers, slanted `InstancedMesh` light shafts, Lengyel planar water reflections + dual-layer Voronoi caustics, raised caustic Central Hot Spring (`spaMesh` `y = 0.42`) surrounded by `52` instanced wet river stones (`stoneInst`) and NW lantern (`spaAccentGroup`), plus soft-additive Sky-Beam beacon shader.
- **`W3` (`w3-world-props`) — PBR Terrain Textures, Foliage & World Landmarks:** Vendored 5 Poly Haven 1K CC0 PBR diffuse/normal texture sets (`grass`, `sand`, `path`, `rock`, `bark` — `9.91 MB`), implemented 4-layer world-space terrain blending + triplanar cliffs, upgraded grass to `5,600` SSS blades (tier-scaled `2,800` Low / `4,200` Medium / `5,600` High/Ultra), instanced clover/flowers/pebbles/butterflies/fireflies/birds, sculpted sakura/palm trees, transmissive crystals, wooden East River bridge (`surfaceY(46, 3) = 0.62`), open-arch Mimi's Pavilion, and `90`-instance Dewdrop Pearl `InstancedMesh`.
- **`W4` (`w4-characters`) — Full 3D Character Cast:** Replaced every 2D `THREE.Sprite` (`0` sprites remaining in `scene`) with sculpted 3D plush/jelly rigs: `App.Player3D` (`capybara3d.js`, `capybara3d-parts.js`, `capybara3d-hats.js` supporting all 30 cosmetics & 6 3D hats w/ `axolotlGills` sync), 4 3D NPCs (`npcs3d.js`: `lottie`, `mimi`, `pip`, `sunny`), 12 unique Pop-Mart Squishies (`squishies3d.js`) toggling cleanly between wild spawns and the `r = 14` Spa Party ring, iridescent candy-jelly Boss King Wobble (`boss3d.js`) w/ crown & mouth swap (`hiccup` -> `smile`), and 17-instance shared cast contact shadows (`npcSquishyShadowInst`). **Stage 5 Bug Fix Verified:** `src/capy/world.js` line `2761` now syncs `beaconGroup.visible = Boolean(appRef.G?.guide)` each frame so toggling Sky-Beam Guide OFF hides the Sky-Beam cleanly.
- **`W5` (`w5-camera-juice`) — Camera Choreography, Pooled Juice & Mobile HUD Fix:** Built the closed `36s` `CatmullRomCurve3` Title orbit spline w/ terrain clearance (`5.4m–8.65m`) and DOF tracking, 2-character dialog framing (`sepX: 0.309`), camera obstacle avoidance, pooled `App.Juice` sparkles/puffs/ripples + `bloomPulse` + dual-rumble gamepad haptics, and stacked mobile (`W < 640`) top HUD layout eliminating `390x844` bar overlap.
- **`W6` (`w6-qa`) — Automated QA Harness, Benchmarks & Deliverables:** Authored [`tools/capy-qa.mjs`](tools/capy-qa.mjs) (`baseline`, `stage1`–`stage4`, `final`), verified zero errors/warnings/CDN calls across all stages, generated side-by-side comparison PNGs & hero showcase captures, updated [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md), and authored `OVERHAUL-NOTES.md`.

---

### 2. Complete Final Performance & Budget Benchmarks

Measured on `02-spawn` (`1.5s` warmup + `3.0s` capture window in Final; `2.5s` in Baseline) in headless GPU Chrome (`deviceScaleFactor: 1`, `AMD Radeon RX 9070 XT`):

| Configuration | Resolution | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | DPR | Grass Count | Warnings | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Baseline** | `1280x720` | 165.00 | 6.06 | 6.2 | 113 | 181,624 | 71 | 12 | 1.00 | — | 1 | 0 |
| **Baseline** | `1920x1080` | 165.01 | 6.06 | 6.2 | 109 | 181,616 | 74 | 12 | 1.00 | — | 1 | 0 |
| **Final Low** | `1280x720` | 165.01 | 6.06 | 6.2 | 111 | 614,292 | 108 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Final Medium** | `1280x720` | 165.01 | 6.06 | 6.1 | 113 | 674,560 | 108 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Final High** | `1280x720` | 165.00 | 6.06 | 6.2 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Final Ultra** | `1280x720` | 165.01 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Final Low** | `1920x1080` | 165.01 | 6.06 | 6.1 | 111 | 614,292 | 108 | 49 | 0.85 | 2,800 | 0 | 0 |
| **Final Medium** | `1920x1080` | 165.01 | 6.06 | 6.1 | 113 | 674,560 | 108 | 49 | 1.00 | 4,200 | 0 | 0 |
| **Final High** | `1920x1080` | 165.01 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |
| **Final Ultra** | `1920x1080` | 165.01 | 6.06 | 6.1 | 146 | 930,216 | 108 | 53 | 1.00 | 5,600 | 0 | 0 |

**`1920x1080 High` Stress Scenes (`2.5s` after `1.0s` warmup) & Title Spline Peak:**

| Stress Scenario | FPS | Avg (ms) | p95 (ms) | Draw Calls | Triangles | Geos | Textures | Warnings | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Camera Panning (`high1080Pan`)** | 165 | 6.06 | 6.2 | 161 | 953,486 | 118 | 53 | 0 | 0 |
| **Central Hot Spring (`high1080SpaPool`)** | 165 | 6.06 | 6.2 | 150 | 931,088 | 118 | 53 | 0 | 0 |
| **Sakura Grove (`high1080SakuraGrove`)** | 165 | 6.06 | 6.1 | 102 | 844,188 | 120 | 54 | 0 | 0 |
| **Crystal Cavern (`high1080CrystalArea`)** | 165 | 6.06 | 6.2 | 122 | 1,323,208 | 120 | 55 | 0 | 0 |
| **12-Squishy Spa Party (`high1080Party12`)** | 165 | 6.06 | 6.1 | 167 | 1,024,420 | 127 | 55 | 0 | 0 |
| **Title + CozyBokeh DOF (`high1080TitleDof`)** | 165 | 6.06 | 6.2 | 136 | 903,600 | 127 | 55 | 0 | 0 |
| **Title Spline Peak (`gTime = 32.08` phase)** | — | — | — | **185** | — | — | — | 0 | 0 |

- **Budget & Disk Verification (`final-metrics.json`):**
  - `perfBudgetSummary`: `minHigh1080Fps: 165` (`over60FpsAll: true`), `maxHigh1080Calls: 185` (`under250CallsAll: true`).
  - Zero errors (`totalErrors: 0`), zero warnings (`totalWarnings: 0`), zero external CDN calls (`externalRequests: []`), and `19/19` ES modules HTTP `200` (`modulesLoaded200: true`).
  - `assets/capy/` footprint: `11,824,922` bytes (`11.28 MB`, `11` files, `under40MB: true`); `creditsCheck`: all `7/7` flags `true` (Poly Haven HDRI, Three r186 addons, CC0, Stage 2 textures, `Fredoka.ttf` OFL-1.1, procedural 3D note).

---

### 3. Complete Hard-Rule & Regression Verification Checklist (`14/14` Suites Passed)

Every suite in [`screens/overhaul-after-final/final-metrics.json`](screens/overhaul-after-final/final-metrics.json) reported `pass: true`:

1. **`legacySaveCompat`:** Legacy `capy_sparkle_springs_3d_v3` save (`Ruby`, `55` pearls, `hat: 'tiara'`) renders Continue prompt and restores state (`0` errors/warnings).
2. **`firstMissionLottie`:** Fresh start triggers Lottie dialog at `(0, 10)` advancing Chapter 1 to Mochi rescue.
3. **`slimeAndMochiRescue`:** Pink Slime Pad launch (`vy: 22.34`, `slimeW: 0.95`) + Mochi rescue awards `+12` pearls (`20 -> 32`) cleanly.
4. **`mimiGlamBoutique`:** All 5 tabs (`fur`, `makeup`, `blush`, `hat`, `trail`) render all `30` glam items and equip cleanly.
5. **`dewdropPearlPickup`:** Pickup across `90` `pearlInstMesh` instances increments pearls (`32 -> 33`), hides `pr.mesh`, and zeroes instance matrix scale.
6. **`eastRiverBridge`:** Bridge crossing at `z = 3` holds `minMidY = 0.62`, `anyInWater = false`.
7. **`singAndBoss`:** `KeyE` melts North Barrier, spawns 3 Yuzus, increments `Boss.hits: 0 -> 1 -> 2 -> 3`, sets `Boss.cured: true`, `squishies[11]: true`, `G.party: true`.
8. **`pauseQualityCycle`:** Pause menu cycles `auto -> Low (2,800) -> Medium (4,200) -> High (5,600) -> Ultra (5,600)`.
9. **`debugOverlay`:** `Backquote` toggles and renders `DEBUG TELEMETRY` on `#hud`.
10. **`xboxGamepad`:** Simulated stick (`18 -> 19.08`), `A` jump (`vy: 13.41`) + `dual-rumble`, and Slime Pad boing `dual-rumble` (`strongMagnitude: 0.6`).
11. **`player3D`:** `App.Player3D` `12`-mesh rig grounded w/ smooth `KeyD`/`KeyS`/`KeyA` turning, all `30/30` cosmetics & `6` hats (`axolotlGills` sync), `zen` (`groupY: -0.466`), and `sing` (`headPitch: -0.303`).
12. **`cast3D`:** `0` `THREE.Sprite`s in `scene`, `17` shared cast shadows, `4/4` NPCs grounded (`groundDiff: 0`), `12/12` Squishies wild/party visibility, King Wobble `hitScale: 0.803`, `curedScale: 0.623`, `mouthSwapped: true`.
13. **`cameraAndJuice`:** `4`-phase Title spline (`minPairDist: 49.12m`, clearance `5.4m–8.65m`), dialog framing (`sepX: 0.309`), hop puffs (`5`), spa ripples (`2`), pearl bursts (`31`), rescue bloom pulses (`[0.12/0.22s, 0.20/0.50s]`).
14. **`finalHardRules` (All 5 Hard-Rule Sub-Suites `pass: true`):**
    - `difficultyModes`: Adventure starts `hoopTimer: 23.94` (`~24s`) and resets unlit hoops on expiry (`advExpiredReset: true`); Cozy freezes `hoopTimer` and keeps hoops lit (`cozyPreserved: true`).
    - `chapters`: All `12` `getCurrentMission()` titles match verbatim from `Chapter 1: Welcome to Sparkle Springs` through `Chapter 4: Lost Glow-Tadpoles`, `Finale: Cure King Wobble!`, `Post-Game: Find Every Squishy!`, and `Grand Spa Rainbow Party!` (`prog: '12 / 12 ★'`).
    - `npcsMarshStatue`: Verified `Pip` (`(-12, 58.2)`) and `Sunny` (`(62, -5.8)`) dialog, `KeyE` melting `'marsh'` barrier (`G.barriers.marsh: true`, `meshVisible: false`), and Golden Yuzu Statue touch (`pearls: 21 -> 36`, `yz: 0 -> 1`, `meshVisible: false`).
    - `saveAndControls`: `saveGame()` persists `{ G, eq }` under `capy_sparkle_springs_3d_v3` across `page.reload()`; `World.beaconGroup` tracks `G.guide === true` (`visible: true, dist: 0`) and hides when `G.guide === false` (`visible: false`); mouse orbit drag shifts `cam.yaw` (`dy: 0.84`) & `cam.pitch` (`dp: 0.24`); `SFX.toggle()` mutes/unmutes cleanly (`false -> true -> false`) and `SFX.update(dt, mode)` runs across all `7` music modes (`hub`, `meadow`, `lagoon`, `marsh`, `cavern`, `boss`, `party`) with `0` errors.
    - `autoQualityStepDown`: `quality.mode === 'auto'` steps down `High -> Medium` cleanly under sustained simulated `rawMs > 20` (`>= 3.0s` post-warmup).
- **Matching Captures & Visual Inspection (`19` PNGs + `9` Comparisons):**
  - `matchingBeforeShots`: `{ pass: true, beforeCount: 14, missing: [] }` (`01-title`..`07-boss` at `1280x720` & `390x844`).
  - All `19` final PNGs (`14` matching + `5` `hero-final-*.png` at `1920x1080 High`) passed `pixelChecks` (`meanLuma: 92.00–187.49`, `pctNearBlack: 0%`, `pctClippedWhite <= 0.40%`).
  - Manual inspection of `hero-final-capy-glam.png`, `hero-final-lottie-dialog.png`, `hero-final-mimi-boutique.png`, `hero-final-squishy-party.png`, `hero-final-king-wobble.png`, and all `9` `compare-*.png` sheets confirmed centered unobstructed framing (`Grand Spa Rainbow Party!`, `Finale: Cure King Wobble!`), non-overlapping `390x844` mobile HUD, crisp PBR materials, iridescent boss jelly, and clear Bokeh DOF.

---

### 4. Known Issues / Caveats & Ideas for a Next Pass

**Known Issues / Caveats:**
1. **Static HTTP Server Required (`file://` Unsupported):** ES module imports (`./src/capy/*.js`) require serving the project over HTTP (e.g. `python -m http.server 8000` or `node tools/serve.mjs`) rather than opening `capybara-sparkle-springs.html` directly via `file://`.
2. **Low-Backlog Static Server Concurrency Note:** Python's single-threaded `http.server` (`listen(5)` default) can occasionally refuse one of `~20` simultaneous cold-boot module sockets; `tools/serve.mjs` avoids this, and `tools/capy-qa.mjs` retries initial navigation cleanly on `ERR_CONNECTION_REFUSED`.
3. **165 Hz VSync Ceiling in Headless Benchmarks:** Headless Chrome caps rAF to the host display's `165 Hz` (`6.06 ms`), so true GPU frame-time margins across `Low`/`Medium`/`High`/`Ultra` below `6.06 ms` appear identical (`165 FPS`).
4. **Pre-Existing `Space` Keycap Badge Styling:** In [`src/capy/hud.js`](src/capy/hud.js), the bottom-left control pill draws a pre-existing small green circle behind `"Space"` text (`"Space"` slightly overflows the circle's width); preserved as pre-existing UI styling.
5. **Directional Compass vs. `G.guide` Flag:** In [`src/capy/hud.js`](src/capy/hud.js) (lines `136–141`), hiding `G.guide` hides the 3D Sky-Beam Beacon (`World.beaconGroup.visible === false`) while keeping the subtle top HUD compass arrow visible whenever `dMiss > 5` so players never feel lost.

**Ideas for a Next Pass:**
- **Time-of-Day Toggle (`Morning / Golden Hour / Pastel Sunset / Starlight`):** Dynamic sun elevation + HDRI exposure/sky tint presets in the Pause menu.
- **Cozy Photo Booth Mode:** Toggleable HUD-hide hotkey + sticker frames, expression selector (`happy`, `zen`, `sing`, `wink`), and interactive Bokeh DOF aperture/focus sliders.
- **Mimi's Glam Pavilion Interior:** Walkable boutique interior or animated velvet vanity mirror reveal when opening Glam Mirror (`KeyQ`).
- **Musical Harmony Stems for the Grand Spa Rainbow Party:** Layer subtle per-Squishy pentatonic Web Audio chimes/harmonies in `src/capy/audio.js` as each of the `12` Squishies joins the spa celebration ring.

---

### 5. Final Output Artifacts

- **Final Metrics JSON:** [`screens/overhaul-after-final/final-metrics.json`](screens/overhaul-after-final/final-metrics.json)
- **Final Screenshots (`19` PNGs):** `screens/overhaul-after-final/` (`14` matching `01-title`..`07-boss` at `1280x720` & `390x844` + `5` `1920x1080` `hero-final-*.png` close-ups)
- **Before | After Final Comparisons (`9` PNGs):** `screens/overhaul-after-final/comparisons/` (`compare-01-title.png` .. `compare-07-boss.png`, `compare-mobile-02-spawn.png`, `compare-mobile-03-spa-pool.png`)
- **Asset Credits:** [`ASSETS-CREDITS.md`](ASSETS-CREDITS.md)


---

## V2 Expansion — Full Systems, Tactile UI, 11 Biomes, Playable Cast & Arcade

**Verification Date:** 2026-11-14 (`2026-11-14T17:19:25.499Z`)  
**Harness Command:** `node tools/capy-qa.mjs v2-final` against `http://localhost:8000/capybara-sparkle-springs.html`  
**Overall Result:** **PASS** (`overallPass: true`, `0` errors, `0` warnings, `0` external CDN requests, `0` `THREE.Sprite`, `0` Unicode UI emojis)

### 1. Architecture & Verified Module Set
All 27 V2 modules in `V2_MODULES` loaded with HTTP 200 and passed `node --check` (`src/capy/*.js` + `tools/capy-qa.mjs`, `ALL_SYNTAX_OK`):
- **Core / Terrain / Atmosphere / Collision:** `config.js`, `state.js`, `audio.js`, `input.js`, `engine.js`, `atmosphere.js`, `world.js`, `world-zones.js`, `collision.js`
- **Characters / 3D Rigs / VFX / Camera:** `characters.js`, `gameplay.js`, `main.js`, `hud.js`, `camera.js`, `juice.js`, `capybara3d.js`, `capybara3d-parts.js`, `capybara3d-hats.js`, `npcs3d.js`, `squishies3d.js`, `boss3d.js`
- **Quests / Arcade / Tactile DOM UI:** `quests.js`, `arcade3d.js`, `arcade.js`, `ui.css`, `icons.js`, `ui-dom.js`

### 2. Measured Performance Benchmark (`1920x1080`, `High` Quality)
Measured on `ANGLE (AMD, AMD Radeon RX 9070 XT (0x00007550) Direct3D11 vs_5_0 ps_5_0, D3D11)` at `dpr: 1` after migrating a V3 `Ruby` save (`version: 4`, `sqLen: 12`, `yzLen: 10`, `wsLen: 11`, `swim: true`, `trail: 'stars'`):

| Biome Sweep (`1080p High`) | Coordinates `(x, z)` | FPS | Avg / P95 (ms) | Draw Calls | Triangles | Geometries | Textures | Warnings / Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Hub (`Sparkle Springs Spa Town`)** | `(0, 5)` | **164.00** | 6.10 / 6.20 | **180** | 1,005,318 | 176 | 55 | 0 / 0 |
| **Whispering Emerald Forest** | `(-310, -70)` | **165.01** | 6.06 / 6.10 | **85** | 444,336 | 182 | 55 | 0 / 0 |
| **Cloudberry Alpine Peaks** | `(310, -265)` | **164.51** | 6.08 / 6.20 | **75** | 334,272 | 187 | 55 | 0 / 0 |
| **Starlight Geode Grotto** | `(-20, -280)` | **165.00** | 6.06 / 6.20 | **82** | 406,796 | 190 | 55 | 0 / 0 |
| **Starlight Carnival Pier** | `(320, 155)` | **165.01** | 6.06 / 6.20 | **134** | 836,278 | 211 | 55 | 0 / 0 |

- **Perf Hard Gates:** `minHigh1080Fps: 164` (`>= 60 FPS` **PASS**), `maxHigh1080Calls: 180` (`< 250` **PASS**).
- **Pre-Fix Optimization Note:** Initial V2 Hub calls hit `271` (`>= 250`) and Boardwalk `238`; draw-call optimization across `world.js`, `world-zones.js`, `squishies3d.js`, `quests.js`, `arcade3d.js`, and `arcade.js` (`3x3` terrain chunks, merged landmarks/chests/NPC parts, outer cluster distance culling, Hub reflection-skip registration, and booth/toy culling) reduced Hub to `180` (`-91` calls) and Boardwalk to `134` (`-104` calls).

### 3. Hard-Gate Verification Summary
- **UI, Icons & Input (`uiCheck.pass: true`):** Audited `title`, `name`, `diff`, `play`, `glam`, `pause_map`, `notice_board`, and `arcade_gacha` (`totalEmojis: 0`, `badTabTotal: 0` across all `#ui-root button` elements, `3–50` inline SVGs per view, `clickIsolated: true` confirming clicks on DOM UI do not leak to `#gl`, `gpOk: true` for Gamepad RB/B closet navigation).
- **Live 3D Closet, Cosmetics & Trails (`cosmeticsAndTrails.pass: true`):** Unobstructed left split-view zoom (`viewOn: true`, `eyesOpen: true`, `eyesClosed: false`, `groupY: 0.42 >= 0.208625`), verified real visual clip pixel diffs for `furDiff` (`23.49%`), all 5 makeup styles (`29.202%–49.474%`), and all 4 blush styles (`52.807%–56.388%`), visibility of all 6 hats (`yuzu`, `bow`, `cupcake`, `axolotl`, `tiara`, `unicorn`), and active `InstancedMesh` particles across all 6 trails (`bubbles: 18`, `petals: 4`, `hearts: 3`, `stars: 4`, `slime: 3`, `galaxy: 4`).
- **World, Biomes & Sky (`worldAndBiomes.pass: true`):** `1024x1024` heightmap, `11/11` biomes verified (`hub`, `meadow`, `lagoon`, `marsh`, `cavern`, `forest`, `hills`, `grotto`, `peaks`, `boardwalk`, `canyon`), alpine `peakMax: 32.75`, player-centered moving `skyDome` (`skyDist: 0`), Waystone fast-travel (`ft.biome: "forest"`).
- **Collision & Water Rescue (`collisionAndRescue.pass: true`):** Solid obstacle pushback (`pushOk: true`), jumpable platform support (`platOk: true`), and pre-swim pond rescue from `(-100, -48)` back to safe shore `(-82, -32, y: 1.14)`.
- **Playable Cast & Stories (`castAndStories.pass: true`):** Multi-stage Squishy rescue (`stage0: 2`, `sq0: true`), `13/13` playable characters (`capy` + `sq_0..sq_11`) swapped cleanly with verified jumps, and 3-step Sprite Story completion (`step0: 3`, `done0: true`).
- **RPG Quests, Caves & Arcade (`questsAndArcade.pass: true`):** Guide arrow visibility toggle (`arrowOn: true`, `arrowOff: false`), Notice Board quest modal/accept (`boardOpen: true`), XP level up (`2 -> 3`), Golden Key lock-before-unlock verification (`lockedStayedClosed: true -> chest0: true`), `cave_forest` 2-wave clear (`cave0Cleared: true`, `crittersCuredDelta: 7`), Gachapon pull (`g0: 0 -> g1: 1`), 3-WishDust Golden Wish reset (`wishReset: true`), Clamshell win (`clamWon: true`), Prize Wheel spin (`wheelSpun: true`), Minigame flow, Buried Spot dig (`dug: true`), and Spa Beach Ball physical bump (`ballMoved: true`).
- **Asset Budget & Credits (`creditsCheck` all `true`, `assetSize.under40MB: true`):** Total disk assets `11.28 MB` (`11,824,922` bytes across `11` files; HDRI `1,435,119` bytes, textures `9.91 MB`), zero CDN requests, and complete attribution verified in [ASSETS-CREDITS.md](file:///C:/Users/gagee/Downloads/Lilah%20Games/ASSETS-CREDITS.md).

### 4. Showcase Screenshots & Visual Observations
Saved in [screens/v2-showcase/](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/) alongside full JSON telemetry [v2-final-metrics.json](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-final-metrics.json) (all 8 PNGs passed `pixelChecks` and manual `read_file` visual inspection):
- [v2-01-tactile-hud-hub.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-01-tactile-hud-hub.png) (`1280x720`, `meanLuma: 182.42`) — Tactile Hub HUD, Lottie/Kiki/Mimi, Waystone, Quest Board.
- [v2-02-live-3d-closet-makeup.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-02-live-3d-closet-makeup.png) (`1280x720`, `meanLuma: 184.96`) — Live 3D Makeover Closet split-view on Makeup tab with heart-glam eyes, blush, tiara, and star trail.
- [v2-03-playable-squishy-forest.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-03-playable-squishy-forest.png) (`1280x720`, `meanLuma: 145.44`) — Playable Mochi (`sq_9` Twinkle) in Whispering Emerald Forest.
- [v2-04-alpine-peaks-vista.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-04-alpine-peaks-vista.png) (`1280x720`, `meanLuma: 193.31`) — Cloudberry Alpine Peaks snowy ridge and frosted spring vista.
- [v2-05-geode-grotto-telegraph.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-05-geode-grotto-telegraph.png) (`1280x720`, `meanLuma: 97.06`) — Starlight Geode Grotto, Golden Key Altar, guardians, and amethyst arches.
- [v2-06-carnival-gachapon-wheel.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-06-carnival-gachapon-wheel.png) (`1280x720`, `meanLuma: 172.55`) — Starlight Carnival Pier framing Gachapon, Clam Shuffle boardwalk, and Prize Wheel.
- [v2-07-world-map-11-biomes.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-07-world-map-11-biomes.png) (`1280x720`, `meanLuma: 192.35`) — Explorer Atlas & Storybook Map covering all 11 biomes with non-overlapping radial inner-biome callouts, dashed leader lines, legend, and Fast-Travel Waystones.
- [v2-08-mobile-390x844.png](file:///C:/Users/gagee/Downloads/Lilah%20Games/screens/v2-showcase/v2-08-mobile-390x844.png) (`390x844`, `meanLuma: 189.84`) — Mobile portrait HUD with compact single-row biome ribbon and non-overlapping thumbstick/ABXY touch controls.
