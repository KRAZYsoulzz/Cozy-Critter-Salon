// ============================================================================
// INTERACTIVE 3D TOPOGRAPHY MAP CUBE (360° ORBIT, DEEP ZOOM, LIVE CHARACTERS)
// Sculpted accurate heightmap diorama slab with cutaway rock strata, crystal
// water, miniature landmarks, live moving NPCs/friends & tap-to-pin/warp!
// ============================================================================
import * as THREE from 'three';
import {
  TAU, clamp, lerp, WATER_Y, WORLD_W, WORLD_D, WORLD_LAYOUT,
  BIOME_LIST, SQUISHIES, CHAR_SPECS, CAVE_DEFS, GOLDEN_CHEST_SPOTS
} from './config.js';
import { samplePathMask } from './continent.js';
import { SFX } from './audio.js';
import { updateNpcs3D } from './npcs3d.js';
import { updateSquishies3D } from './squishies3d.js';

const CUBE_W = 12.0;                         // X width in diorama scene units (maps WORLD_W = 2400m)
const CUBE_D = 12.0 * (WORLD_D / WORLD_W);   // Z depth (11.0 units for 2200m)
const H_SCALE = 0.032;                       // Balanced tactile topographic relief scale
const BASE_Y = -2.35;                        // Cutaway geological block bottom
const WATER_LOCAL_Y = WATER_Y * H_SCALE;

const MAP_SHORT_NAMES = {
  hub: 'Spa Town',
  meadow: 'Bubblegum Meadow',
  lagoon: 'Sunset Lagoon',
  marsh: 'Neon Marsh',
  cavern: 'Crystal Cavern',
  forest: 'Whispering Forest',
  hills: 'Windmill Hills',
  grotto: 'Starlight Grotto',
  peaks: 'Alpine Peaks',
  boardwalk: 'Carnival Pier',
  canyon: 'Mushroom Canyon'
};

function worldToCubeX(wx) { return (wx / WORLD_W) * CUBE_W; }
function worldToCubeZ(wz) { return (wz / WORLD_D) * CUBE_D; }
function cubeToWorldX(cx) { return (cx / CUBE_W) * WORLD_W; }
function cubeToWorldZ(cz) { return (cz / CUBE_D) * WORLD_D; }

function hexToRgb(hex) {
  const n = parseInt(String(hex || '#88cc88').replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildTopoTexture(app) {
  const W = 512, H = 470;
  const hw = WORLD_W * 0.5, hd = WORLD_D * 0.5;
  const stepX = WORLD_W / W, stepZ = WORLD_D / H;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  const img = cx.createImageData(W, H);
  const d = img.data;
  const heights = new Float32Array(W * H);
  for (let py = 0; py < H; py++) {
    const z = -hd + (py + 0.5) * stepZ;
    for (let px = 0; px < W; px++) {
      const x = -hw + (px + 0.5) * stepX;
      heights[py * W + px] = app.terrainY(x, z);
    }
  }
  const biomeRgb = new Map();
  for (const b of BIOME_LIST) biomeRgb.set(b.id, hexToRgb(b.color));
  const cDeep = [24, 96, 152], cShallow = [92, 198, 224], cSand = [246, 220, 168], cPath = [250, 236, 206];
  const sampleCol = (wx, wz) => {
    const b = app.biomeAt(wx, wz);
    const id = typeof b === 'string' ? b : b?.id;
    return biomeRgb.get(id) || [165, 220, 155];
  };

  for (let py = 0; py < H; py++) {
    const z = -hd + (py + 0.5) * stepZ;
    for (let px = 0; px < W; px++) {
      const x = -hw + (px + 0.5) * stepX;
      const i = py * W + px, p = i * 4;
      const h = heights[i];
      if (h < WATER_Y) {
        const depth = clamp((WATER_Y - h) / 7.5, 0, 1);
        d[p]     = clamp(lerp(cShallow[0], cDeep[0], depth), 0, 255);
        d[p + 1] = clamp(lerp(cShallow[1], cDeep[1], depth), 0, 255);
        d[p + 2] = clamp(lerp(cShallow[2], cDeep[2], depth), 0, 255);
        d[p + 3] = 255;
        continue;
      }
      const c0 = sampleCol(x, z);
      const c1 = sampleCol(x + 30, z);
      const c2 = sampleCol(x - 30, z);
      const c3 = sampleCol(x, z + 30);
      const c4 = sampleCol(x, z - 30);
      const bl = [
        c0[0] * 0.40 + (c1[0] + c2[0] + c3[0] + c4[0]) * 0.15,
        c0[1] * 0.40 + (c1[1] + c2[1] + c3[1] + c4[1]) * 0.15,
        c0[2] * 0.40 + (c1[2] + c2[2] + c3[2] + c4[2]) * 0.15
      ];
      const beachMix = clamp((h - (WATER_Y + 0.35)) / 1.5, 0, 1);
      let rC = lerp(cSand[0], bl[0] * 0.88 + 245 * 0.12, beachMix);
      let gC = lerp(cSand[1], bl[1] * 0.88 + 240 * 0.12, beachMix);
      let bC = lerp(cSand[2], bl[2] * 0.88 + 225 * 0.12, beachMix);
      const pm = clamp(samplePathMask(x, z), 0, 1);
      if (pm > 0.22) {
        const k = clamp((pm - 0.22) * 0.88, 0, 0.85);
        rC = lerp(rC, cPath[0], k);
        gC = lerp(gC, cPath[1], k);
        bC = lerp(bC, cPath[2], k);
      }
      // Crisp topographic contour elevation lines every 3.5m!
      const hR = heights[py * W + Math.min(W - 1, px + 1)];
      const hD = heights[Math.min(H - 1, py + 1) * W + px];
      const isMajorContour = (Math.floor(h / 7.0) !== Math.floor(hR / 7.0) || Math.floor(h / 7.0) !== Math.floor(hD / 7.0));
      const isMinorContour = (Math.floor(h / 3.5) !== Math.floor(hR / 3.5) || Math.floor(h / 3.5) !== Math.floor(hD / 3.5));
      const contour = isMajorContour ? 0.78 : (isMinorContour ? 0.90 : 1.0);
      d[p]     = clamp(rC * contour, 0, 255);
      d[p + 1] = clamp(gC * contour, 0, 255);
      d[p + 2] = clamp(bC * contour, 0, 255);
      d[p + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildCutawaySkirtGeometry(topGeo, segX, segZ) {
  const pos = topGeo.attributes.position;
  const colsX = segX + 1;
  const rowsZ = segZ + 1;
  const verts = [];
  const colors = [];

  const pushTri = (a, b, c, colA, colB, colC) => {
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(colA[0], colA[1], colA[2], colB[0], colB[1], colB[2], colC[0], colC[1], colC[2]);
  };
  const cTop  = [0.56, 0.44, 0.34]; // warm topsoil rim
  const cMid  = [0.40, 0.32, 0.30]; // terracotta sandstone band
  const cDeep = [0.22, 0.19, 0.27]; // deep slate-basalt bedrock

  const getV = (ix, iz) => {
    const idx = iz * colsX + ix;
    return new THREE.Vector3(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
  };

  const addWallStrip = (edgePts, flip) => {
    for (let i = 0; i < edgePts.length - 1; i++) {
      const t0 = edgePts[i], t1 = edgePts[i + 1];
      const m0 = new THREE.Vector3(t0.x, lerp(t0.y, BASE_Y, 0.38), t0.z);
      const m1 = new THREE.Vector3(t1.x, lerp(t1.y, BASE_Y, 0.38), t1.z);
      const b0 = new THREE.Vector3(t0.x, BASE_Y, t0.z);
      const b1 = new THREE.Vector3(t1.x, BASE_Y, t1.z);
      if (!flip) {
        pushTri(t0, m0, m1, cTop, cMid, cMid);
        pushTri(t0, m1, t1, cTop, cMid, cTop);
        pushTri(m0, b0, b1, cMid, cDeep, cDeep);
        pushTri(m0, b1, m1, cMid, cDeep, cMid);
      } else {
        pushTri(t0, m1, m0, cTop, cMid, cMid);
        pushTri(t0, t1, m1, cTop, cTop, cMid);
        pushTri(m0, b1, b0, cMid, cDeep, cDeep);
        pushTri(m0, m1, b1, cMid, cMid, cDeep);
      }
    }
  };

  const north = [], south = [], west = [], east = [];
  for (let ix = 0; ix < colsX; ix++) { north.push(getV(ix, 0)); south.push(getV(ix, rowsZ - 1)); }
  for (let iz = 0; iz < rowsZ; iz++) { west.push(getV(0, iz)); east.push(getV(colsX - 1, iz)); }

  addWallStrip(south, false);
  addWallStrip(north, true);
  addWallStrip(east, true);
  addWallStrip(west, false);

  // Flat bottom cap closing the cube cleanly when flipped upside-down!
  const hw = CUBE_W * 0.5, hd = CUBE_D * 0.5;
  const pSW = new THREE.Vector3(-hw, BASE_Y,  hd);
  const pSE = new THREE.Vector3( hw, BASE_Y,  hd);
  const pNE = new THREE.Vector3( hw, BASE_Y, -hd);
  const pNW = new THREE.Vector3(-hw, BASE_Y, -hd);
  const cBot = [0.16, 0.14, 0.22];
  pushTri(pSW, pNW, pNE, cBot, cBot, cBot);
  pushTri(pSW, pNE, pSE, cBot, cBot, cBot);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function buildMiniatureLandmarks(scene, app) {
  const grp = new THREE.Group();
  const yAt = (wx, wz) => Math.max(app.terrainY(wx, wz), WATER_Y) * H_SCALE;
  const addMini = (geo, mat, wx, wz, dy = 0, rotY = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(worldToCubeX(wx), yAt(wx, wz) + dy, worldToCubeZ(wz));
    m.rotation.y = rotY;
    grp.add(m);
    return m;
  };
  const roofTeal = new THREE.MeshStandardMaterial({ color: '#2b959a', roughness: 0.45 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff6e8', roughness: 0.55 });
  const roseMat  = new THREE.MeshStandardMaterial({ color: '#ff85a1', roughness: 0.48 });
  const goldMat  = new THREE.MeshStandardMaterial({ color: '#f6c867', emissive: '#e09f24', emissiveIntensity: 0.25, roughness: 0.3 });
  const crysMat  = new THREE.MeshStandardMaterial({ color: '#c77dff', emissive: '#7b2cbf', emissiveIntensity: 0.35, roughness: 0.25 });
  const redMat   = new THREE.MeshStandardMaterial({ color: '#ef5b5b', roughness: 0.45 });
  const shrmMat  = new THREE.MeshStandardMaterial({ color: '#ff70a6', roughness: 0.45 });

  // Spa Town Grand Ryokan + Hot Spring glow disc + Mimi Rose Pavilion
  addMini(new THREE.BoxGeometry(0.28, 0.14, 0.19), creamMat, 0, -52, 0.07);
  addMini(new THREE.ConeGeometry(0.22, 0.12, 4), roofTeal, 0, -52, 0.18, Math.PI / 4);
  addMini(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), new THREE.MeshBasicMaterial({ color: '#72efdd' }), 0, 0, 0.015);
  addMini(new THREE.ConeGeometry(0.11, 0.12, 8), roseMat, -32, -10, 0.11);

  // Lighthouse
  const lh = WORLD_LAYOUT.LIGHTHOUSE;
  if (lh) {
    addMini(new THREE.CylinderGeometry(0.07, 0.12, 0.58, 10), creamMat, lh.x, lh.z, 0.29);
    addMini(new THREE.ConeGeometry(0.10, 0.16, 10), redMat, lh.x, lh.z, 0.62);
    addMini(new THREE.SphereGeometry(0.07, 8, 6), goldMat, lh.x, lh.z, 0.55);
  }
  // Windmills
  for (const wm of (WORLD_LAYOUT.WINDMILLS || [])) {
    addMini(new THREE.CylinderGeometry(0.08, 0.13, 0.36, 8), creamMat, wm.x, wm.z, 0.18);
    addMini(new THREE.ConeGeometry(0.12, 0.14, 8), roseMat, wm.x, wm.z, 0.40);
  }
  // Crystal Cavern & Starlight Grotto glowing amethyst spires
  for (const [cx, cz, s] of [[8, -325, 1.0], [-25, -780, 1.35], [-110, -760, 0.9], [70, -770, 0.9]]) {
    addMini(new THREE.ConeGeometry(0.16 * s, 0.52 * s, 6), crysMat, cx, cz, 0.22 * s);
  }
  // Mushroom Canyon Giant Caps
  for (const [mx, mz] of [[-50, 745], [52, 765], [10, 825]]) {
    addMini(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8), creamMat, mx, mz, 0.11);
    addMini(new THREE.SphereGeometry(0.20, 10, 8, 0, TAU, 0, Math.PI * 0.55), shrmMat, mx, mz, 0.20);
  }
  // Cave Arenas
  for (const cv of (CAVE_DEFS || [])) {
    addMini(new THREE.OctahedronGeometry(0.12, 0), crysMat, cv.x, cv.z, 0.14);
  }
  scene.add(grp);
  return grp;
}

class TopoMapCube {
  constructor() {
    this.initialized = false;
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.canvas = null;
    this.labelLayer = null;
    this.hudBar = null;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.projV = new THREE.Vector3();

    // Smooth orbit camera state (full 360° yaw + tilt + pan + deep zoom!)
    this.yaw = 0.52;
    this.pitch = 0.72;
    this.dist = 15.8;
    this.target = new THREE.Vector3(0, 0.15, 0);
    this.wantYaw = 0.52;
    this.wantPitch = 0.72;
    this.wantDist = 15.8;
    this.wantTarget = new THREE.Vector3(0, 0.15, 0);

    this.terrainMesh = null;
    this.waystoneMeshes = [];
    this.playerPin = null;
    this.playerHalo = null;
    this.mapPinGroup = null;
    this.npcPins = [];
    this.friendPins = [];
    this.mochiProxyPin = null;
    this.bossPin = null;
    this.labelEls = [];

    this._app = null;
    this._ui = null;
    this._onSelectBiome = null;
    this._onFastTravel = null;
    this._dragMode = null; // 'orbit' | 'pan'
    this._downPos = { x: 0, y: 0 };
    this._movedPx = 0;
    this._activeTouches = new Map();
    this._pinchDist = 0;
  }

  ensureInit(app) {
    if (this.initialized) return;
    this.initialized = true;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'map-cube-canvas';
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1.35, 0.1, 140);

    // Warm Ghibli sunlit diorama studio lighting
    const hemi = new THREE.HemisphereLight('#fff8eb', '#5d5488', 1.15);
    const sun = new THREE.DirectionalLight('#fff2d6', 1.55);
    sun.position.set(11, 18, 9);
    const rim = new THREE.DirectionalLight('#9be8ff', 0.55);
    rim.position.set(-10, 6, -12);
    this.scene.add(hemi, sun, rim);

    // 1. Accurate Sculpted Topographic Terrain Mesh (128x118)
    const segX = 128, segZ = 118;
    const topGeo = new THREE.PlaneGeometry(CUBE_W, CUBE_D, segX, segZ);
    topGeo.rotateX(-Math.PI / 2);
    const pos = topGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = cubeToWorldX(pos.getX(i));
      const wz = cubeToWorldZ(pos.getZ(i));
      const h = app.terrainY(wx, wz);
      pos.setY(i, clamp(h, -9.5, 58) * H_SCALE);
    }
    topGeo.computeVertexNormals();
    const topoTex = buildTopoTexture(app);
    this.terrainMesh = new THREE.Mesh(
      topGeo,
      new THREE.MeshStandardMaterial({ map: topoTex, roughness: 0.78, metalness: 0.03 })
    );
    this.scene.add(this.terrainMesh);

    // 2. Sculpted 4-Side Geological Cutaway Rock Strata Cube Slab!
    const skirtGeo = buildCutawaySkirtGeometry(topGeo, segX, segZ);
    const skirtMesh = new THREE.Mesh(
      skirtGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 })
    );
    this.scene.add(skirtMesh);

    // 3. Translucent Shimmering Ocean Water Plane + Subtle Cutaway Water Walls
    const waterTop = new THREE.Mesh(
      new THREE.PlaneGeometry(CUBE_W - 0.02, CUBE_D - 0.02).rotateX(-Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: '#4fc3e8', emissive: '#1e6e94', emissiveIntensity: 0.16,
        roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.62, depthWrite: false
      })
    );
    waterTop.position.y = WATER_LOCAL_Y;
    this.scene.add(waterTop);

    // 4. Collectible Floating Crystal Cube Display Frame (antique-gold hairline wireframe!)
    const boxH = 5.4;
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(CUBE_W + 0.14, boxH, CUBE_D + 0.14));
    const frameLines = new THREE.LineSegments(
      frameGeo,
      new THREE.LineBasicMaterial({ color: '#f6c867', transparent: true, opacity: 0.42 })
    );
    frameLines.position.y = BASE_Y + boxH * 0.5 - 0.04;
    this.scene.add(frameLines);

    // Subtle compass rose N-arrow on North edge of the cube
    const northTri = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.65, 3).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ff70a6' })
    );
    northTri.position.set(0, WATER_LOCAL_Y + 0.18, -CUBE_D * 0.5 - 0.46);
    this.scene.add(northTri);

    // 5. Miniature 3D Landmarks
    buildMiniatureLandmarks(this.scene, app);

    // 6. 11 Interactive Glowing Waystone Crystal Spires
    const wsGeo = new THREE.OctahedronGeometry(0.19, 0);
    wsGeo.scale(0.8, 1.65, 0.8);
    this.waystoneMeshes = BIOME_LIST.map((b, idx) => {
      const [wx, wz] = b.waystone;
      const wy = Math.max(app.terrainY(wx, wz), WATER_Y) * H_SCALE;
      const mat = new THREE.MeshStandardMaterial({ color: '#53437a', emissive: '#382a60', emissiveIntensity: 0.35, roughness: 0.25 });
      const m = new THREE.Mesh(wsGeo, mat);
      m.position.set(worldToCubeX(wx), wy + 0.36, worldToCubeZ(wz));
      m.userData = { waystoneIdx: idx, baseY: wy + 0.36 };
      this.scene.add(m);
      return m;
    });

    // 7. LIVE Moving 3D Character Pins!
    // Active Player Beacon (Pink-Gold Pointer + Pulsing Ring)
    this.playerPin = new THREE.Group();
    const pHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#ff4d88', emissive: '#ff4d88', emissiveIntensity: 0.45, roughness: 0.25 })
    );
    pHead.position.y = 0.28;
    const pCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 10).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffd166' })
    );
    pCone.position.set(0, 0.28, 0.22);
    this.playerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.04, 8, 24).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.88 })
    );
    this.playerHalo.position.y = 0.06;
    this.playerPin.add(pHead, pCone, this.playerHalo);
    this.scene.add(this.playerPin);

    // Helper for live NPC & Friend critter pawns
    const pawnBodyGeo = new THREE.CapsuleGeometry(0.085, 0.10, 6, 10);
    const pawnHeadGeo = new THREE.SphereGeometry(0.105, 12, 10);
    const makeCritterPawn = (colHex, ringHex) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.28, roughness: 0.35 });
      const b = new THREE.Mesh(pawnBodyGeo, mat); b.position.y = 0.12;
      const h = new THREE.Mesh(pawnHeadGeo, mat); h.position.y = 0.26;
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.022, 6, 16).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: ringHex || '#fffdf8', transparent: true, opacity: 0.82 })
      );
      r.position.y = 0.03;
      g.add(b, h, r);
      this.scene.add(g);
      return g;
    };

    this.npcPins = (app.World?.npcs || []).map(n => ({
      ref: n,
      mesh: makeCritterPawn(n.col || '#ffafcc', '#ffd166')
    }));
    this.friendPins = SQUISHIES.map((sq, i) => ({
      idx: i,
      sq,
      mesh: makeCritterPawn(sq.col || '#95f2d9', sq.acc || '#ffffff')
    }));
    this.mochiProxyPin = makeCritterPawn('#ffb3c6', '#ffd166');
    this.mochiProxyPin.visible = false;
    this.bossPin = makeCritterPawn('#9d4edd', '#ff5d8f');
    this.bossPin.scale.setScalar(1.55);

    // Custom Map Pin Beacon
    this.mapPinGroup = new THREE.Group();
    const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.015, 0.72, 8), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
    pinShaft.position.y = 0.36;
    const pinOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshBasicMaterial({ color: '#ff4d88' }));
    pinOrb.position.y = 0.74;
    this.mapPinGroup.add(pinShaft, pinOrb);
    this.mapPinGroup.visible = false;
    this.scene.add(this.mapPinGroup);

    // Floating Labels Overlay & Interactive Controls Toolbar
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'map-cube-labels';
    this.hudBar = document.createElement('div');
    this.hudBar.className = 'map-cube-controls';
    this.hudBar.innerHTML = [
      '<span class="map-cube-hint">Drag to Rotate 360&deg; &middot; Scroll/Pinch to Zoom &middot; Tap Terrain to Pin</span>',
      '<div class="map-cube-btns">',
      '  <button type="button" class="map-cube-btn" data-cube-act="zoomIn" title="Zoom In">+</button>',
      '  <button type="button" class="map-cube-btn" data-cube-act="zoomOut" title="Zoom Out">&minus;</button>',
      '  <button type="button" class="map-cube-btn" data-cube-act="focusMe" title="Center on You">Me</button>',
      '  <button type="button" class="map-cube-btn" data-cube-act="reset" title="Reset Cube">3D</button>',
      '</div>'
    ].join('');

    this.hudBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cube-act]');
      if (!btn) return;
      e.stopPropagation();
      SFX.ui(false);
      const act = btn.dataset.cubeAct;
      if (act === 'zoomIn') this.wantDist = clamp(this.wantDist * 0.72, 2.8, 25);
      else if (act === 'zoomOut') this.wantDist = clamp(this.wantDist * 1.35, 2.8, 25);
      else if (act === 'focusMe' && this._app?.P) {
        const { P } = this._app;
        this.wantTarget.set(worldToCubeX(P.x), Math.max(this._app.terrainY(P.x, P.z), WATER_Y) * H_SCALE, worldToCubeZ(P.z));
        this.wantDist = 5.4;
        this.wantPitch = 0.68;
      } else if (act === 'reset') {
        this.wantYaw = 0.52;
        this.wantPitch = 0.72;
        this.wantDist = 15.8;
        this.wantTarget.set(0, 0.15, 0);
      }
    });

    this.bindInputEvents();
  }

  bindInputEvents() {
    const cv = this.canvas;
    cv.addEventListener('contextmenu', e => e.preventDefault());

    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cv.setPointerCapture?.(e.pointerId);
      this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._activeTouches.size === 2) {
        const pts = [...this._activeTouches.values()];
        this._pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this._dragMode = 'pinch';
        return;
      }
      this._dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      this._downPos = { x: e.clientX, y: e.clientY };
      this._lastPos = { x: e.clientX, y: e.clientY };
      this._movedPx = 0;
    });

    cv.addEventListener('pointermove', (e) => {
      if (!this._activeTouches.has(e.pointerId)) return;
      this._activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._activeTouches.size === 2 && this._dragMode === 'pinch') {
        const pts = [...this._activeTouches.values()];
        const nd = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this._pinchDist > 4) {
          this.wantDist = clamp(this.wantDist * (this._pinchDist / Math.max(4, nd)), 2.8, 25);
        }
        this._pinchDist = nd;
        this._movedPx += 12;
        return;
      }
      const dx = e.clientX - this._lastPos.x;
      const dy = e.clientY - this._lastPos.y;
      this._lastPos = { x: e.clientX, y: e.clientY };
      this._movedPx += Math.hypot(dx, dy);
      if (this._dragMode === 'orbit') {
        this.wantYaw -= dx * 0.0085;
        this.wantPitch = clamp(this.wantPitch + dy * 0.0075, -0.35, 1.48);
      } else if (this._dragMode === 'pan') {
        const panScale = this.dist * 0.0014;
        const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
        this.wantTarget.x = clamp(this.wantTarget.x - (dx * cosY + dy * sinY) * panScale, -CUBE_W * 0.48, CUBE_W * 0.48);
        this.wantTarget.z = clamp(this.wantTarget.z - (-dx * sinY + dy * cosY) * panScale, -CUBE_D * 0.48, CUBE_D * 0.48);
      }
    });

    const endPtr = (e) => {
      const wasTap = this._activeTouches.size === 1 && this._movedPx < 8 && this._dragMode === 'orbit';
      this._activeTouches.delete(e.pointerId);
      if (this._activeTouches.size === 0) this._dragMode = null;
      if (wasTap) this.handleTap(e.clientX, e.clientY);
    };
    cv.addEventListener('pointerup', endPtr);
    cv.addEventListener('pointercancel', endPtr);

    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.13 : 0.88;
      this.wantDist = clamp(this.wantDist * factor, 2.8, 25);
    }, { passive: false });
  }

  handleTap(clientX, clientY) {
    if (!this._app || !this.canvas) return;
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.pointerNdc.x = ((clientX - r.left) / r.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Tap a Waystone crystal -> select biome (or fast-travel if already selected & unlocked!)
    const wsHits = this.raycaster.intersectObjects(this.waystoneMeshes, false);
    if (wsHits.length) {
      const idx = wsHits[0].object.userData.waystoneIdx;
      const lit = Boolean(this._app.G?.waystones?.[idx]);
      if (this._ui && this._ui.selectedBiome === idx && lit && this._onFastTravel) {
        this._onFastTravel(idx);
      } else if (this._onSelectBiome) {
        this._onSelectBiome(idx);
        this.focusBiome(idx, this._app);
      }
      return;
    }

    // 2. Tap terrain surface -> drop glowing Map Pin!
    const tHits = this.raycaster.intersectObject(this.terrainMesh, false);
    if (tHits.length) {
      const pt = tHits[0].point;
      const wx = clamp(Math.round(cubeToWorldX(pt.x)), -WORLD_LAYOUT.PLAY_LIMIT_X, WORLD_LAYOUT.PLAY_LIMIT_X);
      const wz = clamp(Math.round(cubeToWorldZ(pt.z)), -WORLD_LAYOUT.PLAY_LIMIT_Z, WORLD_LAYOUT.PLAY_LIMIT_Z);
      this._app.G.mapPin = { x: wx, z: wz };
      SFX.ui(true);
    }
  }

  focusBiome(idx, app) {
    const b = BIOME_LIST[idx];
    if (!b || !app) return;
    const [bx, bz] = b.center;
    this.wantTarget.set(worldToCubeX(bx), Math.max(app.terrainY(bx, bz), WATER_Y) * H_SCALE, worldToCubeZ(bz));
    this.wantDist = Math.min(this.wantDist, 9.2);
  }

  mount(wrapEl, app, ui, callbacks = {}) {
    if (!wrapEl) return;
    this.ensureInit(app);
    this._app = app;
    this._ui = ui;
    this._onSelectBiome = callbacks.onSelectBiome || null;
    this._onFastTravel = callbacks.onFastTravel || null;
    if (this.container !== wrapEl || !wrapEl.contains(this.canvas)) {
      wrapEl.innerHTML = '';
      wrapEl.appendChild(this.canvas);
      wrapEl.appendChild(this.labelLayer);
      wrapEl.appendChild(this.hudBar);
      this.container = wrapEl;
    }
  }

  syncLabels(entries, W, H) {
    while (this.labelEls.length < entries.length) {
      const el = document.createElement('div');
      el.className = 'map-cube-tag';
      this.labelLayer.appendChild(el);
      this.labelEls.push(el);
    }
    for (let i = 0; i < this.labelEls.length; i++) {
      const el = this.labelEls[i];
      const item = entries[i];
      if (!item) { el.style.display = 'none'; continue; }
      this.projV.set(item.x, item.y, item.z).project(this.camera);
      if (this.projV.z > 1 || this.projV.z < -1) { el.style.display = 'none'; continue; }
      const sx = (this.projV.x * 0.5 + 0.5) * W;
      const sy = (-this.projV.y * 0.5 + 0.5) * H;
      if (sx < 18 || sx > W - 18 || sy < 16 || sy > H - 44) { el.style.display = 'none'; continue; }
      el.style.display = 'inline-flex';
      el.className = `map-cube-tag ${item.cls || ''}`;
      el.textContent = item.text;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  update(t, dt, app) {
    if (!this.initialized || !this.container || !this.container.isConnected) return;
    const stepDt = clamp(dt || 0.016, 0.001, 0.05);
    // Keep NPC & Hangout AI ticking gently while viewing the 3D Map Cube so characters walk LIVE!
    try { updateNpcs3D(t, app); updateSquishies3D(t, app); } catch (_) {}

    const rect = this.container.getBoundingClientRect();
    const W = Math.max(120, Math.round(rect.width));
    const H = Math.max(120, Math.round(rect.height));
    if (this.canvas.width !== Math.round(W * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(H * this.renderer.getPixelRatio())) {
      this.renderer.setSize(W, H, false);
      this.camera.aspect = W / H;
      this.camera.updateProjectionMatrix();
    }

    // Smoothly damp camera orbit, tilt, pan & zoom
    const ease = 1 - Math.exp(-stepDt * 11);
    this.yaw = lerp(this.yaw, this.wantYaw, ease);
    this.pitch = lerp(this.pitch, this.wantPitch, ease);
    this.dist = lerp(this.dist, this.wantDist, ease);
    this.target.lerp(this.wantTarget, ease);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * cp * this.dist,
      this.target.y + sp * this.dist,
      this.target.z + Math.cos(this.yaw) * cp * this.dist
    );
    this.camera.lookAt(this.target);

    const { G, P, World, Boss } = app;
    const ySurf = (wx, wz) => Math.max(app.terrainY(wx, wz), WATER_Y) * H_SCALE;
    const zoomScale = clamp(this.dist / 12.5, 0.42, 1.25);

    // Sync Waystones
    for (let i = 0; i < this.waystoneMeshes.length; i++) {
      const m = this.waystoneMeshes[i];
      const lit = Boolean(G.waystones?.[i]);
      m.position.y = m.userData.baseY + (lit ? Math.sin(t * 2.8 + i) * 0.05 : 0);
      m.rotation.y = lit ? t * 1.4 + i : 0.4;
      m.material.color.set(lit ? '#ffd166' : '#5e4b8b');
      m.material.emissive.set(lit ? '#ffae2b' : '#312154');
      m.scale.setScalar(zoomScale * (this._ui?.selectedBiome === i ? 1.32 : 1.0));
    }

    // Sync Active Player Beacon
    const px = worldToCubeX(P.x), pz = worldToCubeZ(P.z), py = ySurf(P.x, P.z);
    this.playerPin.position.set(px, py, pz);
    this.playerPin.rotation.y = Math.PI / 2 - (P.ang || 0);
    this.playerPin.scale.setScalar(zoomScale);
    const pulse = 1 + Math.sin(t * 5.2) * 0.18;
    this.playerHalo.scale.set(pulse, pulse, 1);

    // Sync LIVE Moving NPCs, Playable Friends (Ellie + Squishies), Mochi Proxy & Boss!
    const labels = [];
    const zoomedIn = this.dist < 10.5;
    const activeName = G.activeChar === 'capy' ? (G.name || 'Mochi') : (CHAR_SPECS[G.activeChar]?.name || 'You');
    labels.push({ x: px, y: py + 0.52 * zoomScale, z: pz, text: `${activeName} (You)`, cls: 'is-player' });

    if (!zoomedIn) {
      for (const b of BIOME_LIST) {
        const [bx, bz] = b.center;
        labels.push({ x: worldToCubeX(bx), y: ySurf(bx, bz) + 0.45, z: worldToCubeZ(bz), text: MAP_SHORT_NAMES[b.id] || b.name, cls: 'is-biome' });
      }
    }

    // NPCs live positions
    for (let i = 0; i < this.npcPins.length; i++) {
      const np = this.npcPins[i];
      const n = np.ref;
      if (!n) continue;
      const nx = worldToCubeX(n.x), nz = worldToCubeZ(n.z), ny = ySurf(n.x, n.z);
      np.mesh.position.set(nx, ny + Math.abs(Math.sin(t * 4.5 + i)) * 0.03, nz);
      np.mesh.scale.setScalar(zoomScale * 0.92);
      if (zoomedIn) labels.push({ x: nx, y: ny + 0.42 * zoomScale, z: nz, text: n.name, cls: 'is-npc' });
    }

    // Mochi Hangout Proxy (when playing as Ellie or a Squishy!)
    const proxy = World?.spaCapyProxy;
    const showProxy = Boolean(proxy && G.activeChar && G.activeChar !== 'capy');
    this.mochiProxyPin.visible = showProxy;
    if (showProxy) {
      const mx = worldToCubeX(proxy.x), mz = worldToCubeZ(proxy.z), my = ySurf(proxy.x, proxy.z);
      this.mochiProxyPin.position.set(mx, my + Math.abs(Math.sin(t * 4.0)) * 0.03, mz);
      this.mochiProxyPin.scale.setScalar(zoomScale * 0.95);
      if (zoomedIn) labels.push({ x: mx, y: my + 0.42 * zoomScale, z: mz, text: G.name || 'Mochi', cls: 'is-friend' });
    }

    // Playable Friends (Ellie + 12 Squishies) live positions!
    const sqList = World?.squishes3D || [];
    for (let i = 0; i < this.friendPins.length; i++) {
      const fp = this.friendPins[i];
      if (G.activeChar === `sq_${i}`) { fp.mesh.visible = false; continue; }
      fp.mesh.visible = true;
      const sqObj = sqList[i];
      const fxW = sqObj?.x ?? fp.sq.x;
      const fzW = sqObj?.z ?? fp.sq.z;
      const fx = worldToCubeX(fxW), fz = worldToCubeZ(fzW), fy = ySurf(fxW, fzW);
      fp.mesh.position.set(fx, fy + Math.abs(Math.sin(t * 5.0 + i * 0.7)) * 0.03, fz);
      fp.mesh.scale.setScalar(zoomScale * (G.squishies?.[i] ? 0.92 : 0.78));
      if (zoomedIn) {
        labels.push({
          x: fx, y: fy + 0.40 * zoomScale, z: fz,
          text: G.squishies?.[i] ? fp.sq.name : `${fp.sq.name} ?`,
          cls: G.squishies?.[i] ? 'is-friend' : 'is-wild'
        });
      }
    }

    // King Wobble live position
    if (Boss) {
      const bx = worldToCubeX(Boss.x), bz = worldToCubeZ(Boss.z), by = ySurf(Boss.x, Boss.z);
      this.bossPin.position.set(bx, by, bz);
      this.bossPin.scale.setScalar(zoomScale * 1.4);
      if (zoomedIn) labels.push({ x: bx, y: by + 0.62 * zoomScale, z: bz, text: 'Lord Wobble', cls: 'is-boss' });
    }

    // Custom Map Pin
    if (G.mapPin) {
      const mx = worldToCubeX(G.mapPin.x), mz = worldToCubeZ(G.mapPin.z), my = ySurf(G.mapPin.x, G.mapPin.z);
      this.mapPinGroup.visible = true;
      this.mapPinGroup.position.set(mx, my + Math.sin(t * 4.5) * 0.05, mz);
      this.mapPinGroup.scale.setScalar(zoomScale);
    } else {
      this.mapPinGroup.visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    this.syncLabels(labels, W, H);
  }
}

export const MapCube = new TopoMapCube();
