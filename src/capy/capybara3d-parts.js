// ============================================================================
// SCULPTED 3D CAPYBARA BODY, HEAD, TEXTURE ATLAS & EXPRESSION GEOMETRIES
// ============================================================================
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, lerpColor, elli, circ, drawHeart, drawStar, COSMETICS, seeded } from './config.js';

export const NECK_POS = [0, 1.12 - 0.78, 0.45];
export const BODY_Y = 0.78;
export const HAT_POS = [0, 0.58, 0.02];
export const GLAM_THETA = [0.24, 1.12];
export const GLAM_PHI = [-0.44, 0.56];

const QUAD_BOUNDS = {
  main: [0.03, 0.30, 0.70, 0.97],
  dark: [0.36, 0.63, 0.70, 0.97],
  belly: [0.70, 0.97, 0.70, 0.97],
  nose: [0.03, 0.46, 0.37, 0.63],
  earPink: [0.54, 0.97, 0.37, 0.63]
};

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpCol = new THREE.Color();

export function smooth(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Adds a crisp Arceus-style cel-band + warm Fresnel rim highlight to any MeshStandard/PhysicalMaterial,
 * chaining cleanly with any existing onBeforeCompile hook.
 */
export function applyCelRimShader(mat, { rimHex = '#fff5dc', rimStrength = 0.12, celCrisp = 0.22 } = {}) {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  const rimCol = new THREE.Color(rimHex);
  mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) + '_' : ''}cel_rim_v1_${rimStrength}_${celCrisp}`;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uCelRimColor = { value: rimCol };
    shader.uniforms.uCelRimStrength = { value: rimStrength };
    shader.uniforms.uCelCrisp = { value: celCrisp };
    shader.fragmentShader = `
      uniform vec3 uCelRimColor;
      uniform float uCelRimStrength;
      uniform float uCelCrisp;
    ` + shader.fragmentShader
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         float directLum = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
         float celStep = smoothstep(0.14, 0.42, directLum);
         reflectedLight.directDiffuse *= mix(1.0, mix(0.84, 1.03, celStep), uCelCrisp);`
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
         vec3 celN = normalize(vNormal);
         vec3 celV = normalize(vViewPosition);
         float celRim = pow(1.0 - clamp(dot(celN, celV), 0.0, 1.0), 2.7);
         float celRimMask = smoothstep(0.32, 0.86, celRim) * (0.72 + 0.28 * max(celN.y, 0.0));
         gl_FragColor.rgb += uCelRimColor * celRimMask * (uCelRimStrength * 0.45) * (1.0 - smoothstep(0.65, 0.95, dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114))));`
      );
  };
  return mat;
}

function tagUvBounds(geo, bounds) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  const [u0, u1, v0, v1] = bounds;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, lerp(u0, u1, uv.getX(i)), lerp(v0, v1, uv.getY(i)));
  }
  uv.needsUpdate = true;
}

function prepPart(part) {
  const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
  if (part.pos || part.rot || part.scale) {
    _tmpPos.set(...(part.pos || [0, 0, 0]));
    _tmpEuler.set(...(part.rot || [0, 0, 0]));
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(...(part.scale || [1, 1, 1]));
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    g.applyMatrix4(_tmpMat);
  }
  const cnt = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  if (part.quad) tagUvBounds(g, QUAD_BOUNDS[part.quad]);
  if (part.color !== undefined) {
    _tmpCol.set(part.color);
    const cols = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      cols[i * 3] = _tmpCol.r;
      cols[i * 3 + 1] = _tmpCol.g;
      cols[i * 3 + 2] = _tmpCol.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  return g;
}

export function mergeParts(parts) {
  const prepped = parts.map(prepPart);
  const merged = BufferGeometryUtils.mergeGeometries(prepped, false);
  for (const g of prepped) g.dispose();
  for (const p of parts) {
    if (!p.keepGeo) p.geo.dispose();
  }
  return merged;
}

// ============================================================================
// 256x256 MICRO-FUR BUMP & 512x512 BRUSHED-PLUSH TWO-TONE PALETTE ATLAS
// ============================================================================
export function makeFurBumpTex() {
  const rng = seeded(40921);
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#808080';
  cx.fillRect(0, 0, 256, 256);
  cx.lineCap = 'round';
  for (let i = 0; i < 4200; i++) {
    const v = Math.floor(88 + rng() * 80);
    const x = rng() * 256;
    const y = rng() * 256;
    const len = 3 + rng() * 5;
    const tilt = (rng() - 0.5) * 1.8;
    cx.strokeStyle = `rgb(${v},${v},${v})`;
    cx.lineWidth = 0.9 + rng() * 0.9;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + tilt, y + len);
    cx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function makeWispList() {
  const rng = seeded(71823);
  const wisps = [];
  for (let i = 0; i < 2400; i++) {
    wisps.push({
      x: rng() * 512,
      y: rng() * 512,
      dx: (rng() - 0.5) * 3.0,
      dy: 3.5 + rng() * 5.0,
      light: rng() < 0.52,
      alpha: 0.06 + rng() * 0.05
    });
  }
  return wisps;
}

function makeWispOverlayCanvas(wisps) {
  const wCv = document.createElement('canvas');
  wCv.width = 512;
  wCv.height = 512;
  const wx = wCv.getContext('2d');
  const furRegions = [
    [0, 0, 170, 170],
    [170, 0, 170, 170],
    [340, 0, 172, 170],
    [0, 340, 256, 172],
    [256, 340, 256, 172]
  ];
  wx.save();
  wx.beginPath();
  for (const [rx, ry, rw, rh] of furRegions) wx.rect(rx, ry, rw, rh);
  wx.clip();
  wx.lineCap = 'round';
  wx.lineWidth = 1.25;
  for (const w of wisps) {
    // Pre-bake light & shade fur strokes once so palette updates use a single drawImage blit
    wx.globalAlpha = w.alpha * (w.light ? 0.42 : 0.32);
    wx.strokeStyle = w.light ? '#ffffff' : '#26101c';
    wx.beginPath();
    wx.moveTo(w.x, w.y);
    wx.lineTo(w.x + w.dx, w.y + w.dy);
    wx.stroke();
  }
  wx.restore();
  return wCv;
}

function paintRainbowShimmerRect(cx, x0, y0, w, h, hueBase) {
  const g = cx.createLinearGradient(x0, y0, x0 + w, y0 + h);
  for (let i = 0; i <= 4; i++) {
    const hStop = ((hueBase + i * 38) % 360 + 360) % 360;
    const stopCol = '#' + _tmpCol.setHSL(hStop / 360, 0.80, 0.77, THREE.SRGBColorSpace).getHexString();
    g.addColorStop(i / 4, stopCol);
  }
  cx.fillStyle = g;
  cx.fillRect(x0, y0, w, h);
}

function paintHeadGradTile(cx, main, dark, belly, rainbowHue = null) {
  const [x0, y0, w, h] = [0, 340, 256, 172];
  cx.save();
  cx.beginPath();
  cx.rect(x0, y0, w, h);
  cx.clip();
  if (rainbowHue !== null) paintRainbowShimmerRect(cx, x0, y0, w, h, rainbowHue);
  else {
    cx.fillStyle = main;
    cx.fillRect(x0, y0, w, h);
  }

  // Crisp Switch-style stylized forehead/bridge blaze (clean color-blocked shape, no muddy airbrush)
  cx.fillStyle = dark;
  cx.beginPath();
  cx.moveTo(x0 + w * 0.52, y0 + h * 0.14);
  cx.quadraticCurveTo(x0 + w * 0.80, y0 + h * 0.10, x0 + w * 0.96, y0 + h * 0.36);
  cx.quadraticCurveTo(x0 + w * 0.78, y0 + h * 0.44, x0 + w * 0.52, y0 + h * 0.14);
  cx.closePath();
  cx.fill();

  // Crisp cream chin & lower muzzle mask
  cx.fillStyle = belly;
  cx.beginPath();
  cx.moveTo(x0 + w * 0.35, y0 + h);
  cx.quadraticCurveTo(x0 + w * 0.68, y0 + h * 0.68, x0 + w, y0 + h * 0.64);
  cx.lineTo(x0 + w, y0 + h);
  cx.closePath();
  cx.fill();
  cx.restore();
}

function paintTorsoGradTile(cx, main, dark, belly, rainbowHue = null) {
  const [x0, y0, w, h] = [256, 340, 256, 172];
  cx.save();
  cx.beginPath();
  cx.rect(x0, y0, w, h);
  cx.clip();
  if (rainbowHue !== null) paintRainbowShimmerRect(cx, x0, y0, w, h, rainbowHue + 24);
  else {
    cx.fillStyle = main;
    cx.fillRect(x0, y0, w, h);
  }

  // Crisp Switch-style dorsal saddle & haunch pattern (like Tepig's crisp saddle band)
  cx.fillStyle = dark;
  cx.beginPath();
  cx.moveTo(x0, y0);
  cx.lineTo(x0 + w * 0.76, y0);
  cx.quadraticCurveTo(x0 + w * 0.62, y0 + h * 0.34, x0 + w * 0.24, y0 + h * 0.40);
  cx.quadraticCurveTo(x0 + w * 0.10, y0 + h * 0.52, x0, y0 + h * 0.64);
  cx.closePath();
  cx.fill();

  // Crisp scalloped cream chest & belly bib (like Totodile/Tepig clean color-blocking)
  cx.fillStyle = belly;
  cx.beginPath();
  cx.moveTo(x0 + w * 0.14, y0 + h);
  cx.quadraticCurveTo(x0 + w * 0.46, y0 + h * 0.72, x0 + w * 0.72, y0 + h * 0.62);
  cx.quadraticCurveTo(x0 + w * 0.86, y0 + h * 0.48, x0 + w, y0 + h * 0.46);
  cx.lineTo(x0 + w, y0 + h);
  cx.closePath();
  cx.fill();
  cx.restore();
}

export function makePlushPaletteManager() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const wispOverlay = makeWispOverlayCanvas(makeWispList());
  let lastFur = '';
  let lastRainbowT = -1;

  function drawPalette(fur, t) {
    let { main, dark } = fur;
    let rainbowHue = null;
    if (fur.rainbow) {
      rainbowHue = ((t * 48) % 360 + 360) % 360;
      main = '#' + _tmpCol.setHSL(rainbowHue / 360, 0.82, 0.78, THREE.SRGBColorSpace).getHexString();
      dark = '#' + _tmpCol.setHSL(((rainbowHue + 36) % 360) / 360, 0.68, 0.62, THREE.SRGBColorSpace).getHexString();
    }
    const swatches = [
      [0, 0, 170, 170, main, rainbowHue],
      [170, 0, 170, 170, dark, rainbowHue !== null ? rainbowHue + 36 : null],
      [340, 0, 172, 170, fur.belly, null],
      [0, 170, 256, 170, lerpColor(fur.nose, '#1f0c29', 0.34), null],
      [256, 170, 256, 170, '#ff9ebb', null]
    ];
    for (const [x, y, w, h, col, rHue] of swatches) {
      if (rHue !== null) paintRainbowShimmerRect(cx, x, y, w, h, rHue);
      else {
        cx.fillStyle = col;
        cx.fillRect(x, y, w, h);
      }
    }
    paintHeadGradTile(cx, main, dark, fur.belly, rainbowHue);
    paintTorsoGradTile(cx, main, dark, fur.belly, rainbowHue);
    cx.drawImage(wispOverlay, 0, 0);
    tex.needsUpdate = true;
  }

  return {
    tex,
    update(furId, t) {
      const fur = COSMETICS.fur.find(f => f.id === furId) || COSMETICS.fur[0];
      const rainbowDirty = Boolean(fur.rainbow) && (lastRainbowT < 0 || Math.abs(t - lastRainbowT) >= 1 / 15);
      if (fur.id === lastFur && !rainbowDirty) return;
      lastFur = fur.id;
      if (fur.rainbow) lastRainbowT = t;
      drawPalette(fur, t);
    }
  };
}

// ============================================================================
// CONFORMANT FACE-GLAM MANAGER (EYESHADOW, WINGS, LASHES & 6 BLUSH STYLES)
// ============================================================================
function glamPx(side, thetaAbs, phi) {
  const uLoc = (thetaAbs - GLAM_THETA[0]) / (GLAM_THETA[1] - GLAM_THETA[0]);
  const vLoc = (phi - GLAM_PHI[0]) / (GLAM_PHI[1] - GLAM_PHI[0]);
  const u = side > 0 ? 0.52 + 0.46 * uLoc : 0.48 - 0.46 * uLoc;
  const v = 0.02 + 0.96 * vLoc;
  return [u * 512, (1 - v) * 256];
}

function drawBlushSticker(cx, bl, side, bx, by, t) {
  const sy = by + 4;
  if (bl.sticker === 'heart') {
    drawHeart(cx, bx, sy + 1, 13.5, '#ff2e6f');
    drawHeart(cx, bx + side * 15, sy - 9, 6.8, '#ff85b3');
    cx.save();
    cx.fillStyle = 'rgba(255,255,255,0.75)';
    elli(cx, bx - 4, sy - 4, 2.8, 1.5, -0.5);
    cx.fill();
    cx.restore();
  } else if (bl.sticker === 'stars' || bl.sticker === 'star') {
    drawStar(cx, bx, sy, 13.5, '#ffd166');
    cx.save();
    cx.strokeStyle = '#d97706';
    cx.lineWidth = 1.4;
    cx.stroke();
    cx.restore();
    drawStar(cx, bx + side * 15, sy - 9, 6.8, '#ffffff');
  } else if (bl.sticker === 'pearls' || bl.sticker === 'pearl') {
    const pearls = [
      { dx: -11, dy: 3, r: 4.6 },
      { dx: 0, dy: -3, r: 6.1 },
      { dx: 11, dy: 3, r: 4.6 }
    ];
    cx.save();
    for (const { dx, dy, r } of pearls) {
      const px = bx + side * dx;
      const py = sy + dy;
      cx.fillStyle = 'rgba(110, 32, 86, 0.24)';
      circ(cx, px + 0.8, py + 1.6, r + 0.4);
      cx.fill();

      const pg = cx.createRadialGradient(px - r * 0.34, py - r * 0.36, r * 0.12, px, py, r);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.52, '#ffe6f3');
      pg.addColorStop(0.85, '#f6b8e8');
      pg.addColorStop(1, '#d89ce6');
      cx.fillStyle = pg;
      circ(cx, px, py, r);
      cx.fill();

      cx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      cx.lineWidth = 0.8;
      cx.stroke();

      cx.fillStyle = '#ffffff';
      circ(cx, px - r * 0.34, py - r * 0.34, r * 0.28);
      cx.fill();
      cx.fillStyle = 'rgba(255, 232, 246, 0.85)';
      circ(cx, px + r * 0.28, py + r * 0.28, r * 0.14);
      cx.fill();
    }
    cx.restore();
  } else if (bl.sticker === 'berry') {
    cx.save();
    // Plump tapered strawberry silhouette
    const bg = cx.createRadialGradient(bx - 3, sy - 2, 1.5, bx, sy + 2, 13);
    bg.addColorStop(0, '#ff6b8b');
    bg.addColorStop(0.55, '#ff2e63');
    bg.addColorStop(1, '#c9184a');
    cx.fillStyle = bg;
    cx.beginPath();
    cx.moveTo(bx, sy + 12);
    cx.bezierCurveTo(bx - 12, sy + 5, bx - 11.5, sy - 7, bx, sy - 6.5);
    cx.bezierCurveTo(bx + 11.5, sy - 7, bx + 12, sy + 5, bx, sy + 12);
    cx.closePath();
    cx.fill();

    // Glossy berry shoulder highlight
    cx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    elli(cx, bx - 4.2, sy - 2, 2.6, 1.3, -0.5);
    cx.fill();

    // Green leafy calyx crown & tiny stem
    cx.fillStyle = '#2d9b3b';
    cx.beginPath();
    cx.moveTo(bx - 9, sy - 5.5);
    cx.quadraticCurveTo(bx - 5, sy - 10, bx, sy - 6.5);
    cx.quadraticCurveTo(bx + 5, sy - 10, bx + 9, sy - 5.5);
    cx.quadraticCurveTo(bx + 4, sy - 3, bx, sy - 4.5);
    cx.quadraticCurveTo(bx - 4, sy - 3, bx - 9, sy - 5.5);
    cx.fill();
    cx.fillStyle = '#52b788';
    elli(cx, bx, sy - 7, 3.8, 1.8, 0);
    cx.fill();
    cx.fillStyle = '#2d6a4f';
    cx.fillRect(bx - 1, sy - 11, 2, 3.8);

    // Tiny cream seeds
    cx.fillStyle = '#fff5ba';
    for (const [dx, dy] of [[-4.5, -1], [0, -1.5], [4.5, -1], [-3, 3.5], [3, 3.5], [0, 7.2]]) {
      elli(cx, bx + dx, sy + dy, 1.15, 1.65, 0);
      cx.fill();
    }
    cx.restore();
  } else if (bl.sticker === 'sparkle') {
    cx.save();
    const hues = ['#ffffff', '#72efdd', '#fff3b0', '#ffffff'];
    for (let i = 0; i < 4; i++) {
      const tw = 0.72 + 0.28 * Math.sin(t * 7 + i * 1.7 + side);
      const sx = bx + side * ((i - 1.5) * 10.5), pxY = sy + ((i % 2) * 10 - 5);
      cx.fillStyle = hues[i];
      cx.beginPath();
      cx.ellipse(sx, pxY, 5.4 * tw, 1.7, 0, 0, Math.PI * 2);
      cx.ellipse(sx, pxY, 1.7, 5.4 * tw, 0, 0, Math.PI * 2);
      cx.fill();
    }
    cx.restore();
  }
}

function drawEyeshadowSide(cx, scx, scCanvas, mk, side, ex, ey, t) {
  scx.clearRect(0, 0, 512, 256);
  scx.save();
  const clipRect = side > 0 ? [264, 4, 240, 248] : [8, 4, 240, 248];
  scx.beginPath();
  scx.rect(...clipRect);
  scx.clip();

  const cxSh = ex + side * 14;
  const cySh = ey - 32;
  if (mk.shadow === 'rainbow') {
    const g = scx.createLinearGradient(ex - side * 42, ey - 68, ex + side * 66, ey + 6);
    const shift = ((t * 55) % 360 + 360) % 360;
    const stops = [0, 48, 125, 200, 280];
    stops.forEach((off, idx) => {
      g.addColorStop(idx / (stops.length - 1), `hsla(${(shift + off) % 360}, 88%, 70%, 0.92)`);
    });
    scx.fillStyle = g;
  } else {
    const g = scx.createRadialGradient(cxSh, ey - 40, 12, cxSh, cySh, 64);
    g.addColorStop(0, mk.shadow);
    g.addColorStop(0.58, lerpColor(mk.shadow, '#ffffff', 0.22));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    scx.fillStyle = g;
  }

  // Lush upper-lid + winged eyeshadow crescent arching over brow & outer eye corner
  scx.globalAlpha = 0.88;
  elli(scx, cxSh, cySh, 62, 42, -side * 0.24);
  scx.fill();

  scx.globalAlpha = 0.56;
  elli(scx, ex + side * 28, ey - 22, 42, 30, -side * 0.34);
  scx.fill();

  // Metallic shimmer dust along upper brow & outer wing for glam finishes
  if (mk.id === 'goldstar' || mk.id === 'mermaid' || mk.id === 'rainbow') {
    scx.fillStyle = 'rgba(255, 250, 230, 0.82)';
    for (const [dx, dy, r] of [[8, -56, 2.2], [28, -50, 2.6], [46, -34, 2.0], [54, -18, 1.8]]) {
      circ(scx, ex + side * dx, ey + dy, r);
      scx.fill();
    }
  }

  // Cut out eye socket cleanly around (ex, ey - 22 arc / full eyeball rim) so eyeball stays glossy
  scx.globalCompositeOperation = 'destination-out';
  const cutG = scx.createRadialGradient(ex, ey, 26, ex, ey, 49);
  cutG.addColorStop(0, 'rgba(0,0,0,1)');
  cutG.addColorStop(0.76, 'rgba(0,0,0,0.96)');
  cutG.addColorStop(1, 'rgba(0,0,0,0)');
  scx.globalAlpha = 1;
  scx.fillStyle = cutG;
  elli(scx, ex, ey - 2, 37, 49, 0);
  scx.fill();
  scx.restore();

  cx.drawImage(scCanvas, 0, 0);
}

function drawCheekSide(cx, scx, scCanvas, mk, bl, side, t) {
  const [ex, ey] = glamPx(side, 0.64, 0.24);
  if (mk.id !== 'none' && mk.shadow) drawEyeshadowSide(cx, scx, scCanvas, mk, side, ex, ey, t);

  if (mk.id !== 'none' && mk.wing) {
    cx.save();
    cx.strokeStyle = '#241032';
    cx.fillStyle = '#241032';
    cx.lineWidth = 3.6;
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(ex + side * 34, ey - 10);
    cx.quadraticCurveTo(ex + side * 48, ey - 16, ex + side * 62, ey - 34);
    cx.stroke();
    cx.beginPath();
    cx.moveTo(ex + side * 36, ey - 6);
    cx.quadraticCurveTo(ex + side * 50, ey - 14, ex + side * 63, ey - 35);
    cx.quadraticCurveTo(ex + side * 47, ey - 20, ex + side * 34, ey - 13);
    cx.closePath();
    cx.fill();
    cx.restore();
  }

  if (bl.id === 'none' || bl.alpha === 0) return;
  const [bx, by] = glamPx(side, 0.63, -0.04);
  const col = bl.color || '#ff7aa2';
  cx.save();
  const rg = cx.createRadialGradient(bx, by, 5, bx, by, 40);
  rg.addColorStop(0, col);
  rg.addColorStop(0.46, col);
  rg.addColorStop(1, 'rgba(255,150,180,0)');
  cx.globalAlpha = clamp(bl.alpha !== undefined ? bl.alpha : 0.72, 0, 0.90);
  cx.fillStyle = rg;
  elli(cx, bx, by, 40, 26, 0);
  cx.fill();
  cx.restore();
  drawBlushSticker(cx, bl, side, bx, by, t);
}

export function makeFaceGlamManager() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const cx = cv.getContext('2d');
  const scCanvas = document.createElement('canvas');
  scCanvas.width = 512;
  scCanvas.height = 256;
  const scx = scCanvas.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  let lastKey = '';
  let lastAnimT = -1;

  return {
    tex,
    update(makeupId, blushId, t) {
      const mk = COSMETICS.makeup.find(m => m.id === makeupId) || COSMETICS.makeup[0];
      const bl = COSMETICS.blush.find(b => b.id === blushId) || COSMETICS.blush[0];
      const anim = mk.shadow === 'rainbow' || bl.sticker === 'sparkle';
      const key = `${mk.id}|${bl.id}`;
      const animDirty = anim && (lastAnimT < 0 || Math.abs(t - lastAnimT) >= 0.1);
      if (key === lastKey && !animDirty) return;
      lastKey = key;
      if (anim) lastAnimT = t;
      cx.clearRect(0, 0, 512, 256);
      drawCheekSide(cx, scx, scCanvas, mk, bl, -1, t);
      drawCheekSide(cx, scx, scCanvas, mk, bl, 1, t);
      tex.needsUpdate = true;
    }
  };
}

// ============================================================================
// SCULPTED HEAD FRAME, FUR TUFTS, WHISKERS, BODY, PAWS, EARS & EYES
// ============================================================================
export function evalHeadPoint(nx, ny, nz, target = new THREE.Vector3()) {
  // Sculpted capybara wedge skull: flat sloped bridge, long boxy-blunt snout & flat cheeks
  let rx = 0.43 * (1 + 0.14 * smooth(-ny));
  let ry = 0.36;
  let rz = 0.50;
  if (nz > 0) {
    const f = Math.pow(nz, 0.94);
    rz += 0.46 * f;
    // Broad boxy-blunt muzzle with clean flat side planes
    rx *= 1 - 0.10 * nz * nz + 0.08 * smooth(nz - 0.15) * smooth(-ny + 0.2);
    ry *= 1 - 0.06 * smooth(nz - 0.35);
    if (nz > 0.36) {
      const sq = smooth(nz - 0.36) * 0.12;
      rz -= sq * (nx * nx * 0.52 + ny * ny * 0.45);
    }
    const padX = (Math.abs(nx) - 0.22) / 0.18;
    const padY = (ny + 0.11) / 0.17;
    const padZ = (nz - 0.80) / 0.28;
    rz += 0.036 * Math.exp(-(padX * padX + padY * padY + padZ * padZ));
  }
  // Crisp flat capybara forehead-to-nose bridge
  if (ny > 0.05 && nz > -0.25) {
    ry -= 0.095 * smooth(ny - 0.05) * smooth(nz + 0.25);
  }
  // Tapered lower jaw & chin
  if (ny < -0.18) {
    rx *= 1 - 0.14 * smooth(-ny - 0.18) * smooth(nz);
    if (nz < 0.34) ry += 0.05 * smooth(-ny - 0.18);
  }
  const dEye = ((Math.abs(nx) - 0.62) / 0.18) ** 2 + ((ny - 0.286) / 0.16) ** 2 + ((nz - 0.733) / 0.22) ** 2;
  const sock = 0.028 * Math.exp(-dEye);
  return target.set(nx * (rx - sock * 0.42), 0.20 + ny * ry, 0.13 + nz * (rz - sock));
}

export function evalHeadFrame(theta, phi, offset = 0) {
  const pt = (th, ph) => evalHeadPoint(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  const p = pt(theta, phi);
  const n = new THREE.Vector3();
  if (offset !== 0) {
    const tTh = pt(theta + 0.01, phi).sub(p);
    const tPh = pt(theta, phi + 0.01).sub(p);
    n.crossVectors(tTh, tPh).normalize();
    p.addScaledVector(n, offset);
  }
  return { p, n };
}

function makeFurTuftGeo(len, rad, bendY = 0.04, bendX = 0) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    const r = Math.max(0.001, rad * Math.sin(Math.pow(k, 0.65) * Math.PI) * (1 - 0.35 * k));
    pts.push(new THREE.Vector2(r, k * len));
  }
  const g = new THREE.LatheGeometry(pts, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = y / len;
    pos.setX(i, pos.getX(i) + bendX * k * k);
    pos.setZ(i, pos.getZ(i) + bendY * k * k);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeWhiskerGeo(points, r0 = 0.007, r1 = 0.003) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 10, radSegs = 6;
  const g = new THREE.TubeGeometry(curve, segs, r0, radSegs, false);
  const pos = g.attributes.position;
  const cPts = curve.getSpacedPoints(segs);
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const scale = lerp(1, r1 / r0, i / segs);
    const center = cPts[i];
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      if (idx >= pos.count) continue;
      c.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, c.x, c.y, c.z);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function tagSphereGradAtlas(geo, rawNormals, uMin, uMax, vMin, vMax, isTorso) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [nx, ny, nz] = rawNormals[i];
    const sideMask = isTorso ? smooth(1 - Math.abs(nx) / 0.62) : 1;
    const nzEff = isTorso && nz > 0 ? nz * lerp(0.42, 1.0, sideMask) : nz;
    const uLoc = clamp(0.5 + 0.5 * nzEff, 0.04, 0.96);
    const vLoc = clamp(0.5 + 0.5 * ny, 0.04, 0.96);
    uv.setXY(i, lerp(uMin, uMax, uLoc), lerp(vMin, vMax, vLoc));
  }
  uv.needsUpdate = true;
}

function makeLoftedMesh(rings, radSegs, evalVertexUV) {
  const cols = radSegs + 1;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s <= radSegs; s++) {
      const a = (s / radSegs) * Math.PI * 2;
      const [vx, vy, vz, u, v] = evalVertexUV(ring, r / (rings.length - 1), a, s / radSegs);
      pos.push(vx, vy, vz);
      uv.push(u, v);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radSegs; s++) {
      const a = r * cols + s;
      const b = a + 1;
      const c = (r + 1) * cols + s;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTorsoGeometry() {
  // Seamless lofted capybara body from rounded haunches -> deep ribcage -> sculpted neck collar
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.06, -0.96),
    new THREE.Vector3(0, -0.01, -0.55),
    new THREE.Vector3(0, 0.00, 0.00),
    new THREE.Vector3(0, 0.07, 0.42),
    new THREE.Vector3(0, 0.24, 0.56),
    new THREE.Vector3(0, 0.39, 0.56)
  ]);
  const ringsN = 36;
  const radSegs = 32;
  const rings = [];
  for (let i = 0; i <= ringsN; i++) {
    const t = i / ringsN;
    const p = spine.getPoint(t);
    const tang = spine.getTangent(t);
    // Smooth closed caps at both ends, plump haunch at t=0.25, broad chest at t=0.68, tapered neck at t=0.92
    const endCap = Math.sin(Math.pow(clamp(t, 0, 1), 0.75) * Math.PI);
    const haunch = 1 + 0.14 * Math.exp(-(((t - 0.24) / 0.18) ** 2));
    const chest = 1 + 0.08 * Math.exp(-(((t - 0.65) / 0.16) ** 2));
    const neckTaper = lerp(1.0, 0.74, smooth((t - 0.72) / 0.25));
    const rx = Math.max(0.002, 0.54 * endCap * haunch * chest * neckTaper);
    const ry = Math.max(0.002, 0.44 * endCap * haunch * chest * neckTaper);
    rings.push({ p, tang, rx, ry, t });
  }
  const torso = makeLoftedMesh(rings, radSegs, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    // Slightly boxy-organic cross section: flatter dorsal spine, fuller belly
    const flatBack = sa > 0.35 ? 1 - 0.08 * smooth((sa - 0.35) / 0.65) : 1;
    const bellyDrop = sa < -0.2 ? 1 + 0.08 * smooth((-sa - 0.2) / 0.8) : 1;
    const lx = ca * ring.rx;
    const ly = sa * ring.ry * flatBack * bellyDrop;
    // Orient cross-section perpendicular to spine tangent in YZ plane
    const ny = ring.tang.z, nz = -ring.tang.y;
    const vx = ring.p.x + lx;
    const vy = ring.p.y + ly * ny;
    const vz = ring.p.z + ly * nz;
    const uLoc = clamp(t, 0.04, 0.96);
    const vLoc = clamp(0.5 + 0.5 * sa, 0.04, 0.96);
    return [vx, vy, vz, lerp(0.52, 0.98, uLoc), lerp(0.02, 0.315, vLoc)];
  });
  return torso;
}

export function buildLegGeometry(isBack) {
  // Single continuous sculpted leg + 3-toed webbed paw (zero sphere/cylinder seams)
  const ws = isBack ? 1.10 : 0.96;
  const ls = isBack ? 1.14 : 1.02;
  const ringsN = 20;
  const radSegs = 20;
  const rings = [];
  for (let i = 0; i <= ringsN; i++) {
    const t = i / ringsN; // 0 = upper hip/shoulder socket, 1 = flat paw sole
    const y = lerp(0.11, -0.445, t);
    const kneeZ = isBack
      ? -0.04 * Math.sin(t * Math.PI) + 0.14 * smooth((t - 0.72) / 0.28)
      : 0.02 * Math.sin(t * Math.PI) + 0.12 * smooth((t - 0.74) / 0.26);
    const topCap = t < 0.08 ? Math.sin((t / 0.08) * (Math.PI * 0.5)) : 1;
    const botCap = t > 0.94 ? Math.cos(((t - 0.94) / 0.06) * (Math.PI * 0.5)) : 1;
    const taper = lerp(0.165, 0.105, smooth(clamp(t / 0.74, 0, 1)));
    const pawFlareX = 1 + 0.32 * smooth((t - 0.74) / 0.22);
    const pawFlareZ = 1 + 0.65 * smooth((t - 0.74) / 0.22);
    rings.push({
      y, z: kneeZ, t,
      rx: Math.max(0.002, taper * ws * pawFlareX * topCap * botCap),
      rz: Math.max(0.002, taper * ls * pawFlareZ * topCap * botCap)
    });
  }
  return makeLoftedMesh(rings, radSegs, (ring, t, a) => {
    const ca = Math.cos(a), sa = Math.sin(a); // sa > 0 is forward (+Z)
    // Sculpt 3 subtle webbed toe lobes on the front of the foot
    const toeMask = smooth((t - 0.76) / 0.18) * smooth(sa);
    const toeWave = 1 + 0.14 * toeMask * Math.max(0, Math.cos(ca * 3.0 * Math.PI * 0.5));
    const vx = ca * ring.rx * toeWave;
    const vy = ring.y;
    const vz = ring.z + sa * ring.rz * toeWave;
    const quad = t > 0.76 ? QUAD_BOUNDS.dark : QUAD_BOUNDS.main;
    const u = lerp(quad[0], quad[1], 0.5 + 0.4 * ca);
    const v = lerp(quad[2], quad[3], 1 - t * 0.8);
    return [vx, vy, vz, u, v];
  });
}

function buildMouthLine(points, radius, addCaps = true) {
  const curve = new THREE.CatmullRomCurve3(points);
  const out = [{ geo: new THREE.TubeGeometry(curve, Math.max(8, points.length * 2), radius, 8, false), quad: 'nose' }];
  if (addCaps) {
    out.push({ geo: new THREE.SphereGeometry(radius, 8, 6), pos: points[0].toArray(), quad: 'nose' });
    out.push({ geo: new THREE.SphereGeometry(radius, 8, 6), pos: points[points.length - 1].toArray(), quad: 'nose' });
  }
  return out;
}

function addSnoutFeatures(parts) {
  // Broad flat-topped velvety capybara nose pad flush against the blunt snout
  const noseCtr = evalHeadFrame(0, 0.13, 0.012);
  const qNose = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), noseCtr.n);
  const eNose = new THREE.Euler().setFromQuaternion(qNose);
  parts.push({ geo: new THREE.SphereGeometry(0.058, 18, 14), pos: noseCtr.p.toArray(), rot: [eNose.x, eNose.y, eNose.z], scale: [1.78, 0.76, 0.42], quad: 'nose' });

  // 2 wide-set nostrils tucked neatly at lower-outer nose corners + clean :3 smile & philtrum
  for (const s of [-1, 1]) {
    const nf = evalHeadFrame(s * 0.105, 0.095, 0.011);
    const qN = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nf.n);
    const eN = new THREE.Euler().setFromQuaternion(qN.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * 0.58)));
    parts.push({ geo: new THREE.CapsuleGeometry(0.011, 0.020, 5, 8), pos: nf.p.toArray(), rot: [eN.x, eN.y, eN.z], scale: [1, 1, 0.35], quad: 'nose' });
    const arc = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12;
      return evalHeadFrame(s * (0.165 * (1 - u)), -0.118 - 0.036 * Math.sin(u * Math.PI), 0.015).p;
    });
    parts.push(...buildMouthLine(arc, 0.0125, true));
  }
  const pArc = Array.from({ length: 8 }, (_, i) => evalHeadFrame(0, lerp(0.07, -0.118, i / 7), 0.015).p);
  parts.push(...buildMouthLine(pArc, 0.012, true));
}

function addHeadTuftsAndWhiskers(parts) {
  // Smooth plush forehead/cheeks (no bead tufts), cute bean eyebrows & delicate swept whiskers
  for (const side of [-1, 1]) {
    const brow = evalHeadFrame(side * 0.59, 0.48, 0.014);
    const qb = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), brow.n);
    const eb = new THREE.Euler().setFromQuaternion(qb);
    parts.push({ geo: new THREE.CapsuleGeometry(0.024, 0.082, 6, 10), pos: brow.p.toArray(), rot: [eb.x, eb.y, eb.z + side * -1.32], scale: [1, 1, 0.60], quad: 'dark' });
    for (let wi = 0; wi < 3; wi++) {
      const root = evalHeadFrame(side * (0.33 + wi * 0.032), -0.05 - wi * 0.042, 0.001).p;
      const mid = root.clone().add(new THREE.Vector3(side * 0.08, 0.010 - wi * 0.013, -0.018));
      const tip = root.clone().add(new THREE.Vector3(side * (0.145 + wi * 0.008), -0.014 - wi * 0.024, -0.052));
      parts.push({ geo: makeWhiskerGeo([root, mid, tip], 0.0046, 0.0016), quad: 'belly' });
    }
  }
}

export function buildHeadGeometry() {
  const skull = new THREE.SphereGeometry(1, 48, 36);
  const pos = skull.attributes.position, rawN = [], v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i), ny = pos.getY(i), nz = pos.getZ(i);
    rawN.push([nx, ny, nz]);
    evalHeadPoint(nx, ny, nz, v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  skull.computeVertexNormals();
  tagSphereGradAtlas(skull, rawN, 0.02, 0.48, 0.02, 0.315, false);

  const parts = [{ geo: skull }];
  addSnoutFeatures(parts);
  addHeadTuftsAndWhiskers(parts);
  return mergeParts(parts);
}

export function buildEarGeometry(side) {
  return mergeParts([
    { geo: new THREE.SphereGeometry(0.132, 22, 16), pos: [0, 0.072, -0.01], scale: [0.62, 0.74, 0.74], quad: 'dark' },
    { geo: new THREE.TorusGeometry(0.095, 0.026, 8, 18, Math.PI * 1.18), pos: [side * -0.012, 0.076, 0.010], rot: [0.1, side * 0.35, side * -0.45], scale: [0.64, 0.78, 0.72], quad: 'dark' },
    { geo: new THREE.SphereGeometry(0.078, 16, 12), pos: [side * -0.024, 0.068, 0.040], scale: [0.44, 0.62, 0.52], quad: 'earPink' },
    { geo: makeFurTuftGeo(0.056, 0.020, 0.010, 0), pos: [side * -0.016, 0.008, 0.044], rot: [0.15, 0, side * 0.35], quad: 'belly' }
  ]);
}

function makeStarCatchlight(radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.46;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
}

function makeHeartCatchlight(size) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -size * 0.65);
  shape.bezierCurveTo(-size * 1.25, size * 0.15, -size * 0.65, size * 1.15, 0, size * 0.42);
  shape.bezierCurveTo(size * 0.65, size * 1.15, size * 1.25, size * 0.15, 0, -size * 0.65);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
}

export function resolveEyeVariantSpec(spec) {
  if (typeof spec === 'string') {
    const mk = COSMETICS.makeup.find(m => m.id === spec);
    if (mk) return resolveEyeVariantSpec(mk);
    const catchlight = (spec === 'star' || spec === 'heart') ? spec : 'default';
    return { catchlight, lashes: 3, wing: false };
  }
  if (spec && typeof spec === 'object') {
    const catchlight = spec.catchlight || (spec.heartEye ? 'heart' : (spec.starEye ? 'star' : 'default'));
    const lashes = Number.isFinite(spec.lashes) ? spec.lashes : 3;
    const wing = Boolean(spec.wing);
    return { catchlight, lashes, wing };
  }
  return { catchlight: 'default', lashes: 3, wing: false };
}

function addEyeLashes(parts, side, p, n, right, up, spec) {
  const out = right.clone().multiplyScalar(side);
  const rimPt = (alpha, rScale = 1.0, zLift = 0.014) => p.clone()
    .addScaledVector(out, Math.cos(alpha) * 0.081 * rScale)
    .addScaledVector(up, Math.sin(alpha) * 0.095 * rScale)
    .addScaledVector(n, zLift);

  // Upper eyelid liner hugging the upper rim cleanly outside the eyeball surface
  const lidPts = Array.from({ length: 10 }, (_, i) => {
    const k = i / 9;
    const alpha = lerp(0.02, Math.PI * 0.80, k);
    return rimPt(alpha, 0.99, 0.014 + Math.sin(k * Math.PI) * 0.012);
  });
  const lidRadius = spec.wing ? 0.0125 : (spec.lashes >= 3 ? 0.011 : 0.008);
  parts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidPts), 14, lidRadius, 8, false), color: '#241032' });

  // Sculpted curled lashes differentiated by count (1 subtle, 3 doll, 4 dramatic fanned)
  const count = clamp(spec.lashes || 1, 1, 5);
  const isDramatic = count >= 4;
  for (let li = 0; li < count; li++) {
    const frac = count === 1 ? 0 : li / (count - 1);
    const alpha = count === 1 ? 0.24 : lerp(0.16, isDramatic ? 0.90 : 0.78, frac);
    const dirAng = lerp(0.22, isDramatic ? 1.18 : 1.02, count === 1 ? 0.15 : frac);
    const len = count === 1 ? 0.052 : (isDramatic ? lerp(0.082, 0.068, frac) : lerp(0.068, 0.056, frac));
    const zBase = 0.016 + Math.sin(alpha) * 0.010;
    const root = rimPt(alpha, 0.99, zBase);
    const mid = root.clone()
      .addScaledVector(out, Math.cos(dirAng) * len * 0.52)
      .addScaledVector(up, Math.sin(dirAng) * len * 0.42)
      .addScaledVector(n, 0.016);
    const tip = root.clone()
      .addScaledVector(out, Math.cos(dirAng + 0.14) * len)
      .addScaledVector(up, Math.sin(dirAng + 0.22) * len * 1.08)
      .addScaledVector(n, 0.022);
    parts.push({ geo: makeWhiskerGeo([root, mid, tip], isDramatic ? 0.0115 : 0.0095, 0.0025), color: '#241032' });
  }

  // Sleek 3D winged eyeliner cat-flick sweeping outward along the temple
  if (spec.wing) {
    const wingRoot = rimPt(0.02, 1.0, 0.014);
    const wingMid = evalHeadFrame(side * 0.815, 0.275, 0.029).p;
    const wingTip = evalHeadFrame(side * 0.895, 0.342, 0.032).p;
    parts.push({ geo: makeWhiskerGeo([wingRoot, wingMid, wingTip], 0.0145, 0.0026), color: '#1b0926' });
  }
}

export function buildSingleEyesOpenGeo(variantOrSpec) {
  const spec = resolveEyeVariantSpec(variantOrSpec);
  const { catchlight } = spec;
  const parts = [];
  for (const side of [-1, 1]) {
    const { p, n } = evalHeadFrame(side * 0.68, 0.29, 0.008);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const e = new THREE.Euler().setFromQuaternion(q);
    // Flush Switch-style anime eye: clean white sclera + tall colored iris + crisp dark pupil
    parts.push({ geo: new THREE.SphereGeometry(0.088, 22, 16), pos: p.toArray(), rot: [e.x, e.y, e.z], scale: [0.96, 1.04, 0.24], color: '#fff8fb' });
    const irisPos = p.clone().addScaledVector(n, 0.008);
    parts.push({ geo: new THREE.SphereGeometry(0.072, 20, 14), pos: irisPos.toArray(), rot: [e.x, e.y, e.z], scale: [0.84, 1.06, 0.26], color: '#3b1e42' });
    const pupilPos = p.clone().addScaledVector(n, 0.015);
    parts.push({ geo: new THREE.SphereGeometry(0.048, 16, 12), pos: pupilPos.toArray(), rot: [e.x, e.y, e.z], scale: [0.80, 1.02, 0.28], color: '#14081c' });

    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const irisP = p.clone().addScaledVector(n, 0.012).addScaledVector(up, -0.020);
    parts.push({ geo: new THREE.SphereGeometry(0.068, 18, 14), pos: irisP.toArray(), rot: [e.x, e.y, e.z], scale: [0.96, 0.68, 0.46], color: '#8f43ba' });
    const pupilP = p.clone().addScaledVector(n, 0.020).addScaledVector(up, -0.002);
    parts.push({ geo: new THREE.SphereGeometry(0.052, 16, 12), pos: pupilP.toArray(), rot: [e.x, e.y, e.z], scale: [0.98, 0.82, 0.44], color: '#0f0417' });

    // Signature calm half-lidded capybara upper eyelid hood (serene chill expression)
    const hoodP = p.clone().addScaledVector(n, 0.016).addScaledVector(up, 0.036);
    const hoodQ = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * -0.14));
    const hoodE = new THREE.Euler().setFromQuaternion(hoodQ);
    parts.push({ geo: new THREE.SphereGeometry(0.082, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), pos: hoodP.toArray(), rot: [hoodE.x, hoodE.y, hoodE.z], scale: [1.10, 0.52, 0.58], color: '#45283c' });

    const mainPos = p.clone().addScaledVector(n, 0.044).addScaledVector(up, 0.014).addScaledVector(right, side * -0.022);
    const mainGeo = catchlight === 'star' ? makeStarCatchlight(0.033) : (catchlight === 'heart' ? makeHeartCatchlight(0.029) : new THREE.SphereGeometry(0.023, 10, 8));
    const mainCol = catchlight === 'star' ? '#ffe66d' : (catchlight === 'heart' ? '#ff9ebb' : '#ffffff');
    parts.push({ geo: mainGeo, pos: mainPos.toArray(), rot: [e.x, e.y, e.z], scale: catchlight === 'default' ? [1, 1, 0.5] : [1, 1, 1], color: mainCol });

    const subPos = p.clone().addScaledVector(n, 0.043).addScaledVector(up, -0.028).addScaledVector(right, side * 0.022);
    const pinPos = p.clone().addScaledVector(n, 0.043).addScaledVector(up, 0.020).addScaledVector(right, side * 0.022);
    parts.push({ geo: new THREE.SphereGeometry(0.013, 8, 8), pos: subPos.toArray(), rot: [e.x, e.y, e.z], scale: [1, 1, 0.5], color: '#ffffff' });
    parts.push({ geo: new THREE.SphereGeometry(0.008, 6, 6), pos: pinPos.toArray(), rot: [e.x, e.y, e.z], scale: [1, 1, 0.5], color: '#ffffff' });
    addEyeLashes(parts, side, p, n, right, up, spec);
  }
  return mergeParts(parts);
}

export function buildEyesClosedGeometry() {
  const parts = [];
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const th = side * (0.70 + (k - 0.5) * 0.26);
      const ph = 0.28 + Math.sin(k * Math.PI) * 0.044;
      pts.push(evalHeadFrame(th, ph, 0.028).p);
    }
    parts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.021, 8, false), color: '#1f0c29' });
  }
  return mergeParts(parts);
}

export function buildSingMouthGeometry() {
  return mergeParts([
    { geo: new THREE.SphereGeometry(0.066, 16, 12), scale: [0.95, 1.25, 0.65], color: '#ff6b8b' },
    { geo: new THREE.SphereGeometry(0.045, 12, 10), pos: [0, 0, 0.024], scale: [0.85, 1.15, 0.42], color: '#8f1d44' }
  ]);
}

function buildPatchSide(segsU, segsV, thetaA, thetaB, uA, uB) {
  const positions = [], uvs = [], indices = [];
  for (let j = 0; j <= segsV; j++) {
    const v = j / segsV;
    const phi = lerp(GLAM_PHI[0], GLAM_PHI[1], v);
    for (let i = 0; i <= segsU; i++) {
      const u = i / segsU;
      const { p } = evalHeadFrame(lerp(thetaA, thetaB, u), phi, 0.024);
      positions.push(p.x, p.y, p.z);
      uvs.push(lerp(uA, uB, u), lerp(0.02, 0.98, v));
    }
  }
  for (let j = 0; j < segsV; j++) {
    for (let i = 0; i < segsU; i++) {
      const a = j * (segsU + 1) + i, b = a + 1, c = a + segsU + 1, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function buildFaceGlamGeometry() {
  return mergeParts([
    { geo: buildPatchSide(14, 12, -GLAM_THETA[1], -GLAM_THETA[0], 0.02, 0.48) },
    { geo: buildPatchSide(14, 12, GLAM_THETA[0], GLAM_THETA[1], 0.52, 0.98) }
  ]);
}
