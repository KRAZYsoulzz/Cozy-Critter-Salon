# Assets & Third-Party Credits

## Three.js r186 & Vendored JSM Addons
- **Library:** Three.js `0.186.0` (`vendor/three.module.js`, `vendor/three.core.js`, and `vendor/jsm/**`)
- **Vendored W1 Modules:**
  - `vendor/jsm/environments/RoomEnvironment.js`
  - `vendor/jsm/loaders/HDRLoader.js` (and `RGBELoader.js`)
  - `vendor/jsm/postprocessing/GTAOPass.js`
  - `vendor/jsm/postprocessing/SMAAPass.js`
  - `vendor/jsm/shaders/GTAOShader.js`, `PoissonDenoiseShader.js`, `SMAAShader.js`, `FXAAShader.js`, `CopyShader.js`
  - `vendor/jsm/math/SimplexNoise.js`
- **Source:** https://unpkg.com/three@0.186.0/examples/jsm/
- **License:** MIT License (see [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt))

## Environment IBL HDRI
- **Local Path:** `assets/capy/env/pastel_sky_1k.hdr`
- **Asset Name:** Kloofendal 48d Partly Cloudy (Pure Sky) — 1K HDR
- **Creators:** Greg Zaal (Original), Jarod Guest (Sky edits) via Poly Haven
- **Source URL:** https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
- **Download URL:** https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr
- **License:** CC0 1.0 Universal (Public Domain Dedication)

## Stage 2 Terrain & Bark PBR Textures (Poly Haven CC0)
- **Source Catalog:** Poly Haven (`1K` JPG `Diffuse` + `nor_gl` OpenGL normal maps)
- **License:** CC0 1.0 Universal (Public Domain Dedication)

### Grass / Ground Cover (`forrest_ground_01`)
- **Poly Haven Asset:** Forest Ground 01 (`forrest_ground_01`) by Rob Tuytel
- **Source URL:** https://polyhaven.com/a/forrest_ground_01
- **Diffuse Map:** `assets/capy/textures/grass_diff.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_diff_1k.jpg (814.2 KB)
- **Normal Map (nor_gl):** `assets/capy/textures/grass_nor.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/forrest_ground_01/forrest_ground_01_nor_gl_1k.jpg (1395.3 KB)
- **License:** CC0 1.0 Universal

### Beach & Lagoon Sand (`coast_sand_01`)
- **Poly Haven Asset:** Coast Sand 01 (`coast_sand_01`) by Rob Tuytel
- **Source URL:** https://polyhaven.com/a/coast_sand_01
- **Diffuse Map:** `assets/capy/textures/sand_diff.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_01/coast_sand_01_diff_1k.jpg (938.1 KB)
- **Normal Map (nor_gl):** `assets/capy/textures/sand_nor.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_01/coast_sand_01_nor_gl_1k.jpg (1119.9 KB)
- **License:** CC0 1.0 Universal

### Cobblestone Paths & Plaza (`cobblestone_floor_08`)
- **Poly Haven Asset:** Cobblestone Floor 08 (`cobblestone_floor_08`) by Rob Tuytel
- **Source URL:** https://polyhaven.com/a/cobblestone_floor_08
- **Diffuse Map:** `assets/capy/textures/path_diff.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_floor_08/cobblestone_floor_08_diff_1k.jpg (572.0 KB)
- **Normal Map (nor_gl):** `assets/capy/textures/path_nor.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_floor_08/cobblestone_floor_08_nor_gl_1k.jpg (978.9 KB)
- **License:** CC0 1.0 Universal

### Cliffs & Boulders (`rock_face_03`)
- **Poly Haven Asset:** Rock Face 03 (`rock_face_03`) by Dario Barresi, Rico Cilliers
- **Source URL:** https://polyhaven.com/a/rock_face_03
- **Diffuse Map:** `assets/capy/textures/rock_diff.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_face_03/rock_face_03_diff_1k.jpg (905.4 KB)
- **Normal Map (nor_gl):** `assets/capy/textures/rock_nor.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_face_03/rock_face_03_nor_gl_1k.jpg (1119.9 KB)
- **License:** CC0 1.0 Universal

### Tree Bark (`bark_willow_02`)
- **Poly Haven Asset:** Bark Willow 02 (`bark_willow_02`) by Charlotte Baglioni
- **Source URL:** https://polyhaven.com/a/bark_willow_02
- **Diffuse Map:** `assets/capy/textures/bark_diff.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_willow_02/bark_willow_02_diff_1k.jpg (975.6 KB)
- **Normal Map (nor_gl):** `assets/capy/textures/bark_nor.jpg` — https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_willow_02/bark_willow_02_nor_gl_1k.jpg (1327.1 KB)
- **License:** CC0 1.0 Universal

## Vendored Typography
- **Font:** Fredoka Variable Font (`vendor/fonts/Fredoka.ttf`)
- **Source:** Google Fonts — https://fonts.google.com/specimen/Fredoka
- **License:** SIL Open Font License 1.1 (`OFL-1.1`)

## Procedural 3D Models, Materials, Icons & World Art
- All 3D characters (`src/capy/capybara3d.js`, `src/capy/capybara3d-parts.js`, `src/capy/capybara3d-hats.js`, `src/capy/npcs3d.js`, `src/capy/squishies3d.js`, `src/capy/boss3d.js`), cosmetics, props, foliage, particles (`src/capy/juice.js`), world landmarks & outer frontiers (`src/capy/world.js`, `src/capy/world-zones.js`), RPG encounters (`src/capy/quests.js`), carnival props & spa toys (`src/capy/arcade3d.js`), bespoke inline SVG icons (`src/capy/icons.js`), and procedural audio (`src/capy/audio.js`) are original procedural Three.js geometry, GLSL shaders, SVG paths, canvas textures, and Web Audio synthesis with zero external 3D model downloads or runtime CDN dependencies.
