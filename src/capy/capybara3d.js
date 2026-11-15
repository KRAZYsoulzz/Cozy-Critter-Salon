// ============================================================================
// CAPYBARA 3D CHARACTER — sculpted from scratch on critter-kit.js
//  • Authentic blunt-boxy capybara snout, high-set cupped ears & barrel body
//  • 4 articulated legs with 3-toed webbed paws + crisp #3a1f35 ink outlines
//  • Live Makeover Closet support: all 10 furs (incl. rainbow), 9 makeups,
//    9 cheek blushes/stickers & 10 universal hats
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, TAU, COSMETICS, WATER_Y } from './config.js';
import { applyCelRimShader } from './capybara3d-parts.js';
import { buildRigHats } from './capybara3d-hats.js';
import {
  makeBlob, blobGeo, tubeGeo, decalGeo, mergeDecals, mergeParts,
  faceTile, mouthTile, critterMats, addOutline,
  tone, mixHex, dir, yawPitch, patch, edge, smooth
} from './critter-kit.js';

export const BODY_Y = 0.74;
export const NECK_POS = [0, 0.34, 0.36];
export const HAT_POS = [0, 0.236, 0.09];

const LEG_F_Y = -0.20;
const LEG_B_Y = -0.15;
const INK = '#2a1328';
const _wCol = new THREE.Color();
const _cMain = new THREE.Color();
const _cDark = new THREE.Color();
const _cBelly = new THREE.Color();
const _cInner = new THREE.Color();
const _cOut = new THREE.Color();

let _shared = null;
let _hatMat = null;

function wRGB(wDark, wBelly = 0, wInner = 0) {
  _wCol.r = clamp(wDark, 0, 1);
  _wCol.g = clamp(wBelly, 0, 1);
  _wCol.b = clamp(wInner, 0, 1);
  return _wCol;
}

function tagFurWeights(geo, y0, y1, minMul = 0.82) {
  const pa = geo.attributes.position, ca = geo.attributes.color;
  const n = pa.count;
  const furW = new Float32Array(ca.array);
  const furMeta = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    furMeta[i * 2] = minMul + (1 - minMul) * smooth(y0, y1, pa.getY(i));
    furMeta[i * 2 + 1] = pa.getZ(i) * 0.35 + pa.getY(i) * 0.2;
  }
  geo.userData.furW = furW;
  geo.userData.furMeta = furMeta;
  return geo;
}

function cloneFurGeo(baseGeo) {
  const g = baseGeo.clone();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(baseGeo.attributes.color.array.length), 3));
  g.userData = { furW: baseGeo.userData.furW, furMeta: baseGeo.userData.furMeta };
  return g;
}

function paintFurGeo(geo, fur, t = 0) {
  const w = geo.userData.furW, meta = geo.userData.furMeta;
  const attr = geo.attributes.color;
  if (!w || !attr) return;
  const arr = attr.array;
  const mainHex = tone(fur.main, { s: 1.22, l: 0.88 });
  const darkHex = tone(fur.dark, { s: 1.18, l: 0.80 });
  const bellyHex = mixHex(fur.belly, '#fffaf2', 0.25);
  const innerHex = mixHex('#ff8fab', fur.belly, 0.32);
  _cMain.set(mainHex); _cDark.set(darkHex); _cBelly.set(bellyHex); _cInner.set(innerHex);
  const isOpal = fur.id === 'starlight';
  for (let i = 0, n = attr.count; i < n; i++) {
    const wd = w[i * 3], wb = w[i * 3 + 1], wi = w[i * 3 + 2];
    const sh = meta[i * 2], ph = meta[i * 2 + 1];
    if (fur.rainbow) {
      const h0 = (((t * 0.16 + ph * 0.42) % 1) + 1) % 1;
      const hue = isOpal ? (0.58 + 0.28 * Math.sin(h0 * TAU)) : h0;
      _cMain.setHSL(hue, isOpal ? 0.68 : 0.78, isOpal ? 0.78 : 0.72, THREE.SRGBColorSpace);
      _cDark.setHSL((hue + 0.09) % 1, isOpal ? 0.66 : 0.74, 0.56, THREE.SRGBColorSpace);
    }
    _cOut.copy(_cMain).lerp(_cDark, wd).lerp(_cBelly, wb).lerp(_cInner, wi).multiplyScalar(sh);
    arr[i * 3] = _cOut.r; arr[i * 3 + 1] = _cOut.g; arr[i * 3 + 2] = _cOut.b;
  }
  attr.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// CAPYBARA ANATOMY GEOMETRIES (critter-kit blobs + spline tubes)
// ---------------------------------------------------------------------------
function buildCapyTorsoGeo() {
  // Single organic barrel + full rounded rump + C-continuous diagonal brisket-to-neck rise
  const torso = makeBlob({
    c: [0, 0.02, -0.05], r: [0.385, 0.35, 0.66], e: 0.86,
    warp: (p, d) => {
      const rear = 1 + 0.065 * Math.exp(-(((d.z + 0.44) / 0.38) ** 2));
      p.x *= rear * lerp(1.0, 0.62, smooth(0.28, 0.98, d.z));
      p.y -= 0.055 * smooth(-0.18, -0.96, d.z);
      const dorsalArch = 0.024 * Math.exp(-(((d.z + 0.14) / 0.44) ** 2)) * smooth(-0.1, 0.6, d.y);
      const neckLift = lerp(0.30 * smooth(0.46, 0.99, d.z), 0.21 * smooth(0.30, 0.98, d.z), smooth(-0.45, 0.45, d.y));
      const bellyTuck = 0.028 * smooth(0.05, 0.75, -d.y) * (1 - smooth(0.35, 0.90, d.z));
      p.y += dorsalArch + neckLift + bellyTuck;
      if (d.z > 0.38) p.z *= lerp(1.0, 0.84, smooth(0.38, 1.0, d.z));
    }
  });
  const torsoGeo = blobGeo(torso, (d, p) => {
    const [, pitch] = yawPitch(d);
    const saddle = smooth(15, 36, pitch) * smooth(0.42, 0.02, p.z) * 0.86;
    const under = smooth(-12, -30, pitch) * smooth(0.42, -0.55, p.z);
    const brisket = edge(patch(d, 0, -14, 28, 28), 0.32) * smooth(0.28, 0.02, p.y);
    return wRGB(saddle, Math.max(under, brisket) * 0.90, 0);
  }, [68, 48]);
  return tagFurWeights(mergeParts([{ geo: torsoGeo }]), -0.34, 0.38, 0.82);
}

function buildCapyHeadSpec() {
  const head = makeBlob({
    c: [0, 0.075, 0.165], r: [0.256, 0.226, 0.435], e: 0.72,
    bumps: [
      { d: dir(52, 24), a: 0.035, w: 18 }, { d: dir(-52, 24), a: 0.035, w: 18 },
      { d: dir(18, -6), a: 0.042, w: 19 }, { d: dir(-18, -6), a: 0.042, w: 19 },
      { d: dir(78, -18), a: 0.045, w: 24 }, { d: dir(-78, -18), a: 0.045, w: 24 }
    ],
    warp: (p, d) => {
      p.x *= lerp(1.04, 0.69, smooth(-0.20, 0.85, d.z));
      if (d.y > 0) p.y -= 0.046 * smooth(-0.18, 0.92, d.z) * d.y;
      if (d.y < 0 && d.z > 0.05) p.y += 0.050 * smooth(0.05, 0.92, d.z) * (-d.y);
      if (d.z > 0.55) p.z -= 0.028 * smooth(0.55, 1.0, d.z);
    }
  });
  const raw = blobGeo(head, (d) => {
    const [, pitch] = yawPitch(d);
    const snoutDark = edge(patch(d, 0, 1, 23, 21), 0.45) * 0.58;
    const crownHint = smooth(44, 75, pitch) * smooth(0.30, -0.30, d.z) * 0.28;
    const chinBelly = smooth(-24, -44, pitch) * smooth(0.35, -0.25, d.z) * 0.72;
    return wRGB(Math.max(snoutDark, crownHint), chinBelly, 0);
  }, [76, 52]);
  return { head, headGeo: tagFurWeights(mergeParts([{ geo: raw }]), -0.16, 0.28, 0.86) };
}

function buildCapyEarGeo() {
  const bl = makeBlob({
    c: [0, 0.052, 0], r: [0.064, 0.086, 0.040], e: 0.92,
    warp: (p, d) => {
      if (d.z > 0) p.z *= 0.42;
      p.x *= 0.80 + 0.34 * smooth(-1, 0.55, d.y);
    }
  });
  const raw = blobGeo(bl, (d) => {
    const inner = smooth(0.28, 0.55, d.z) * edge(patch(d, 0, -6, 38, 42), 0.2);
    return wRGB(1 - inner * 0.6, 0, inner * 0.92);
  }, [28, 20]);
  return tagFurWeights(mergeParts([{ geo: raw }]), -0.04, 0.14, 0.88);
}

function buildCapyLegGeo(isBack) {
  const len = isBack ? 0.59 : 0.54;
  const pts = isBack
    ? [[0, 0.06, 0.02], [0, -0.18, -0.025], [0, -0.38, -0.06], [0, -len + 0.08, 0.005]]
    : [[0, 0.05, 0], [0, -0.23, -0.01], [0, -len + 0.08, 0.02]];
  const shaft = tubeGeo({
    pts, r: t => lerp(isBack ? 0.146 : 0.116, 0.082, smooth(0, 0.88, t)),
    sx: isBack ? 0.84 : 0.90, sy: isBack ? 1.12 : 1.02, segs: 12, radial: 18, capEnd: false,
    paint: (t) => wRGB(smooth(0.56, 0.78, t) * 0.88, 0, 0)
  });
  const paw = makeBlob({
    c: [0, -len + 0.052, 0.072], r: [isBack ? 0.108 : 0.102, 0.052, isBack ? 0.154 : 0.138], e: 0.90,
    bumps: [-27, 0, 27].map(a => ({ d: dir(a, -4), a: 0.19, w: 13 })),
    warp: (p) => { if (p.y < 0) p.y *= 0.84; }
  });
  const pawGeo = blobGeo(paw, () => wRGB(0.92, 0, 0), [28, 18]);
  return tagFurWeights(mergeParts([{ geo: shaft }, { geo: pawGeo }]), -len, 0.05, 0.80);
}

// ---------------------------------------------------------------------------
// CONFORMAL FACE TILES (Snout/Mouth, Whiskers, 9 Makeups & 9 Blushes)
// ---------------------------------------------------------------------------
function mirrorCtx(ctx, S, flip) { if (flip) { ctx.translate(S, 0); ctx.scale(-1, 1); } }

function drawMiniStar(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.44 : r;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

function drawMiniHeart(ctx, x, y, s, col) {
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.65);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.15, x - s * 0.65, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.65, y - s * 1.1, x + s * 1.25, y - s * 0.15, x, y + s * 0.65);
  ctx.fill();
}

function capySnoutTile() {
  return faceTile('capy_snout_v2', (ctx, S) => {
    // Wide-set angled capybara bean nostrils on upper snout + velvety nose pad
    ctx.fillStyle = INK;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(S * (0.5 + s * 0.22), S * 0.29); ctx.rotate(s * 0.46);
      ctx.beginPath(); ctx.ellipse(0, 0, S * 0.070, S * 0.042, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.ellipse(-s * S * 0.018, -S * 0.012, S * 0.020, S * 0.010, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = INK; ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(S * 0.435, S * 0.37);
    ctx.quadraticCurveTo(S * 0.5, S * 0.34, S * 0.565, S * 0.37);
    ctx.quadraticCurveTo(S * 0.54, S * 0.435, S * 0.5, S * 0.45);
    ctx.quadraticCurveTo(S * 0.46, S * 0.435, S * 0.435, S * 0.37);
    ctx.fill();
    // Crisp vertical philtrum + serene :3 capybara smile
    ctx.strokeStyle = INK; ctx.lineWidth = S * 0.046; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(S * 0.5, S * 0.42); ctx.lineTo(S * 0.5, S * 0.65); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(S * 0.23, S * 0.62);
    ctx.quadraticCurveTo(S * 0.36, S * 0.77, S * 0.5, S * 0.65);
    ctx.quadraticCurveTo(S * 0.64, S * 0.77, S * 0.77, S * 0.62);
    ctx.stroke();
  });
}

function capyWhiskerTile(flip) {
  return faceTile(`capy_whisk_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorCtx(ctx, S, flip);
    ctx.strokeStyle = 'rgba(58,31,53,0.72)'; ctx.lineWidth = S * 0.032; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(S * 0.20, S * (0.48 + i * 0.14));
      ctx.quadraticCurveTo(S * 0.55, S * (0.45 + i * 0.16), S * 0.88, S * (0.50 + i * 0.22));
      ctx.stroke();
    }
  });
}

function drawEyeshadowWash(ctx, S, mk, cx, cy, rx, ry, closed = false) {
  if (!mk.shadow) return;
  ctx.save();
  const sy = closed ? cy + ry * 0.06 : cy - ry * 0.28;
  if (mk.shadow === 'rainbow') {
    const g = ctx.createLinearGradient(cx - rx * 1.05, sy - ry * 0.9, cx + rx * 1.35, sy + ry * 0.2);
    g.addColorStop(0, 'rgba(255,118,182,0.86)');
    g.addColorStop(0.5, 'rgba(255,214,102,0.82)');
    g.addColorStop(1, 'rgba(104,228,255,0.86)');
    ctx.fillStyle = g;
  } else {
    const hex = '#' + new THREE.Color(mk.shadow).getHexString();
    const g = ctx.createRadialGradient(cx + rx * 0.12, sy, rx * 0.15, cx + rx * 0.12, sy, rx * 1.2);
    g.addColorStop(0, hex + 'e6'); g.addColorStop(0.60, hex + '88'); g.addColorStop(1, hex + '00');
    ctx.fillStyle = g;
  }
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.12, sy, rx * 1.14, ry * (closed ? 0.44 : 0.74), -0.14, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function capyEyeTile(mk, flip) {
  return faceTile(`capy_eye_${mk.id}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorCtx(ctx, S, flip);
    const cx = S * 0.45, cy = S * 0.57, rx = S * 0.265, ry = S * 0.325;
    drawEyeshadowWash(ctx, S, mk, cx, cy, rx, ry);
    // Sclera & dark ink outline
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffafc'; ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.008, rx * 0.9, ry * 0.9, 0, 0, TAU); ctx.fill();
    // Rich warm espresso-plum anime iris
    const irx = rx * 0.78, iry = ry * 0.82, icy = cy + S * 0.028;
    const iris = '#7c3f64';
    const g = ctx.createLinearGradient(0, icy - iry, 0, icy + iry);
    g.addColorStop(0, tone(iris, { l: 0.42, s: 1.1 }));
    g.addColorStop(0.5, iris);
    g.addColorStop(1, tone(iris, { l: 1.5, s: 0.95 }));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, icy, irx, iry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = tone(iris, { l: 0.36 }); ctx.lineWidth = S * 0.022;
    ctx.beginPath(); ctx.ellipse(cx, icy, irx, iry, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(cx, icy - S * 0.008, irx * 0.5, iry * 0.56, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    ctx.beginPath(); ctx.ellipse(cx, icy + iry * 0.55, irx * 0.62, iry * 0.25, 0, 0, Math.PI); ctx.fill();
    // Upper eyelid, winged liner & lashes
    ctx.strokeStyle = INK; ctx.lineWidth = S * 0.062;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
    if (mk.wing) {
      ctx.fillStyle = INK; ctx.beginPath();
      ctx.moveTo(cx + rx * 0.86, cy - ry * 0.36);
      ctx.quadraticCurveTo(cx + rx * 1.24, cy - ry * 0.56, cx + rx * 1.52, cy - ry * 0.86);
      ctx.quadraticCurveTo(cx + rx * 1.16, cy - ry * 0.34, cx + rx * 0.90, cy - ry * 0.12);
      ctx.closePath(); ctx.fill();
    }
    ctx.lineWidth = S * 0.042;
    const nLash = Math.min(4, mk.lashes || 1);
    for (let l = 0; l < nLash; l++) {
      const a = -0.52 - l * 0.24;
      const x0 = cx + Math.cos(a) * rx * 0.94, y0 = cy + Math.sin(a) * ry * 0.94;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + rx * 0.18, y0 - ry * 0.18, x0 + rx * 0.34, y0 - ry * 0.22); ctx.stroke();
    }
    // Catchlights (classic, star, or heart)
    if (mk.heartEye) drawMiniHeart(ctx, cx - rx * 0.24, cy - ry * 0.26, rx * 0.34, '#ff9ebb');
    else if (mk.starEye) drawMiniStar(ctx, cx - rx * 0.24, cy - ry * 0.28, rx * 0.36, '#ffe66d');
    else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx - rx * 0.28, cy - ry * 0.30, rx * 0.29, ry * 0.23, -0.35, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx + rx * 0.28, cy + ry * 0.28, rx * 0.12, 0, TAU); ctx.fill();
  });
}

function capyClosedEyeTile(mk, flip) {
  return faceTile(`capy_closed_${mk.id}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorCtx(ctx, S, flip);
    const cx = S * 0.45, cy = S * 0.57, rx = S * 0.265, ry = S * 0.325;
    drawEyeshadowWash(ctx, S, mk, cx, cy, rx, ry, true);
    ctx.strokeStyle = INK; ctx.lineWidth = S * 0.068; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - rx * 0.88, cy + ry * 0.02);
    ctx.quadraticCurveTo(cx, cy + ry * 0.54, cx + rx * 0.92, cy - ry * 0.02); ctx.stroke();
    ctx.lineWidth = S * 0.044;
    ctx.beginPath(); ctx.moveTo(cx + rx * 0.82, cy + ry * 0.04); ctx.lineTo(cx + rx * 1.18, cy - ry * 0.16); ctx.stroke();
  });
}

function capyBlushTile(bl, flip) {
  return faceTile(`capy_blush_${bl.id}_${flip ? 1 : 0}`, (ctx, S) => {
    mirrorCtx(ctx, S, flip);
    const hex = '#' + new THREE.Color(bl.color || '#ff7aa2').getHexString();
    const g = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.04, S * 0.5, S * 0.5, S * 0.44);
    if (bl.id === 'rainbow') {
      g.addColorStop(0, 'rgba(255,130,190,0.9)'); g.addColorStop(0.5, 'rgba(255,214,120,0.65)'); g.addColorStop(1, 'rgba(120,235,255,0)');
    } else {
      g.addColorStop(0, hex + 'e0'); g.addColorStop(0.58, hex + '88'); g.addColorStop(1, hex + '00');
    }
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(S * 0.5, S * 0.5, S * 0.45, S * 0.33, 0, 0, TAU); ctx.fill();
    const st = bl.sticker;
    if (st === 'heart') {
      drawMiniHeart(ctx, S * 0.48, S * 0.52, S * 0.16, '#ff2e6f');
      drawMiniHeart(ctx, S * 0.68, S * 0.38, S * 0.09, '#ff9ebb');
    } else if (st === 'stars') {
      drawMiniStar(ctx, S * 0.46, S * 0.52, S * 0.16, '#ffd166');
      drawMiniStar(ctx, S * 0.68, S * 0.40, S * 0.10, '#ffffff');
    } else if (st === 'pearls') {
      for (const [x, y, r] of [[0.36, 0.54, 0.065], [0.52, 0.45, 0.082], [0.68, 0.54, 0.065]]) {
        ctx.fillStyle = '#ffe8f7'; ctx.beginPath(); ctx.arc(S * x, S * y, S * r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(S * (x - r * 0.3), S * (y - r * 0.3), S * r * 0.35, 0, TAU); ctx.fill();
      }
    } else if (st === 'berry') {
      drawMiniHeart(ctx, S * 0.52, S * 0.54, S * 0.16, '#ff2e63');
      ctx.fillStyle = '#38b000'; ctx.beginPath(); ctx.ellipse(S * 0.52, S * 0.39, S * 0.11, S * 0.045, 0, 0, TAU); ctx.fill();
    } else if (st === 'sparkle') {
      for (const [x, y, r, c] of [[0.40, 0.48, 0.12, '#ffffff'], [0.62, 0.55, 0.10, '#72efdd'], [0.56, 0.37, 0.08, '#fff3b0']]) {
        drawMiniStar(ctx, S * x, S * y, S * r, c);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// SHARED CAPYBARA GEOMETRY CACHE
// ---------------------------------------------------------------------------
function getSharedCapy() {
  if (_shared) return _shared;
  const torsoGeo = buildCapyTorsoGeo();
  const { head, headGeo } = buildCapyHeadSpec();
  const earGeo = buildCapyEarGeo();
  const legFGeo = buildCapyLegGeo(false);
  const legBGeo = buildCapyLegGeo(true);
  const snoutGeo = mergeDecals([
    decalGeo(head, { d: dir(0, -4), size: [15.0, 16.5], tile: capySnoutTile(), lift: 0.005 }),
    decalGeo(head, { d: dir(-30, -11), size: [10.5, 7.0], tile: capyWhiskerTile(true), lift: 0.0046 }),
    decalGeo(head, { d: dir(30, -11), size: [10.5, 7.0], tile: capyWhiskerTile(false), lift: 0.0046 })
  ]);
  const singGeo = decalGeo(head, { d: dir(0, -14), size: [9, 8.5], tile: mouthTile('open'), lift: 0.008 });
  const eyeOpenMap = new Map(), eyeClosedMap = new Map(), blushMap = new Map();
  const getEyesOpen = (mk) => {
    if (!eyeOpenMap.has(mk.id)) {
      eyeOpenMap.set(mk.id, mergeDecals([-1, 1].map(s => decalGeo(head, { d: dir(s * 55, 18), size: [14.2, 16.8], roll: s * 4, tile: capyEyeTile(mk, s < 0), lift: 0.0052 }))));
    }
    return eyeOpenMap.get(mk.id);
  };
  const getEyesClosed = (mk) => {
    if (!eyeClosedMap.has(mk.id)) {
      eyeClosedMap.set(mk.id, mergeDecals([-1, 1].map(s => decalGeo(head, { d: dir(s * 55, 18), size: [14.2, 16.8], roll: s * 4, tile: capyClosedEyeTile(mk, s < 0), lift: 0.0052 }))));
    }
    return eyeClosedMap.get(mk.id);
  };
  const getBlush = (bl) => {
    if (!blushMap.has(bl.id)) {
      blushMap.set(bl.id, mergeDecals([-1, 1].map(s => decalGeo(head, { d: dir(s * 50, -5), size: [11.6, 8.2], tile: capyBlushTile(bl, s < 0), lift: 0.0045 }))));
    }
    return blushMap.get(bl.id);
  };
  _shared = { torsoGeo, headGeo, earGeo, legFGeo, legBGeo, snoutGeo, singGeo, getEyesOpen, getEyesClosed, getBlush };
  return _shared;
}

function getHatMat() {
  if (!_hatMat) _hatMat = applyCelRimShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 }), { rimStrength: 0.2, celCrisp: 0.4 });
  return _hatMat;
}

function makeContactShadow() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(24,10,42,0.52)');
  g.addColorStop(0.65, 'rgba(24,10,42,0.20)');
  g.addColorStop(1, 'rgba(24,10,42,0)');
  cx.fillStyle = g; cx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })
  );
  shadow.renderOrder = 1;
  return shadow;
}

// ---------------------------------------------------------------------------
// REUSABLE CAPYBARA INSTANCE BUILDER (Player3D, SpaProxy & Lineup Preview)
// ---------------------------------------------------------------------------
export function buildCapyInstance({ withLegs = true, castShadow = true } = {}) {
  const S = getSharedCapy();
  const { body: bodyMat, face: faceMat } = critterMats();
  const group = new THREE.Group(), squashGroup = new THREE.Group(), bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, BODY_Y, 0);
  group.add(squashGroup);
  squashGroup.add(bodyPivot);

  const torsoGeo = cloneFurGeo(S.torsoGeo), headGeo = cloneFurGeo(S.headGeo);
  const earGeo = cloneFurGeo(S.earGeo);
  const legFGeo = withLegs ? cloneFurGeo(S.legFGeo) : null;
  const legBGeo = withLegs ? cloneFurGeo(S.legBGeo) : null;
  const furGeos = [torsoGeo, headGeo, earGeo, legFGeo, legBGeo].filter(Boolean);

  const torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
  torsoMesh.castShadow = castShadow; torsoMesh.receiveShadow = true;
  const torsoOut = addOutline(torsoMesh);
  bodyPivot.add(torsoMesh);

  const legs = [];
  const legOutlines = [];
  if (withLegs) {
    for (const [geo, x, y, z] of [[legFGeo, -0.17, LEG_F_Y, 0.27], [legFGeo, 0.17, LEG_F_Y, 0.27], [legBGeo, -0.185, LEG_B_Y, -0.37], [legBGeo, 0.185, LEG_B_Y, -0.37]]) {
      const m = new THREE.Mesh(geo, bodyMat);
      m.position.set(x, y, z);
      m.castShadow = false; m.receiveShadow = true;
      legOutlines.push(addOutline(m, true));
      bodyPivot.add(m);
      legs.push(m);
    }
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(...NECK_POS);
  bodyPivot.add(headGroup);
  const headMesh = new THREE.Mesh(headGeo, bodyMat);
  headMesh.castShadow = castShadow; headMesh.receiveShadow = true;
  const headOut = addOutline(headMesh);

  const makeEar = (s) => {
    const m = new THREE.Mesh(earGeo, bodyMat);
    m.position.set(s * 0.192, 0.242, -0.105);
    m.rotation.set(-0.24, s * 0.46, -s * 0.30);
    m.receiveShadow = true;
    const o = addOutline(m, true);
    return { m, o };
  };
  const earL = makeEar(-1), earR = makeEar(1);

  const mk0 = COSMETICS.makeup[0], bl0 = COSMETICS.blush[0];
  const snoutMesh = new THREE.Mesh(S.snoutGeo, faceMat);
  const eyesOpenMesh = new THREE.Mesh(S.getEyesOpen(mk0), faceMat);
  const eyesClosedMesh = new THREE.Mesh(S.getEyesClosed(mk0), faceMat);
  eyesClosedMesh.visible = false;
  const faceGlamMesh = new THREE.Mesh(S.getBlush(bl0), faceMat);
  const singMouthMesh = new THREE.Mesh(S.singGeo, faceMat);
  singMouthMesh.visible = false;
  for (const m of [snoutMesh, eyesOpenMesh, eyesClosedMesh, faceGlamMesh, singMouthMesh]) {
    m.frustumCulled = false; m.castShadow = m.receiveShadow = false;
  }

  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(...HAT_POS);
  const { hatMeshes, axolotlGills } = buildRigHats(hatAnchor, getHatMat());
  for (const m of Object.values(hatMeshes)) m.castShadow = castShadow && m.castShadow;
  headGroup.add(headMesh, earL.m, earR.m, snoutMesh, faceGlamMesh, eyesOpenMesh, eyesClosedMesh, singMouthMesh, hatAnchor);

  let lastFur = '', lastRainbowT = -1, lastMk = mk0.id, lastBl = bl0.id;
  const applyCosmetics = (eq = {}, t = 0) => {
    const fur = COSMETICS.fur.find(f => f.id === eq.fur) || COSMETICS.fur[0];
    const rainbowDirty = Boolean(fur.rainbow) && (lastRainbowT < 0 || Math.abs(t - lastRainbowT) >= 0.05);
    if (fur.id !== lastFur || rainbowDirty) {
      lastFur = fur.id;
      if (fur.rainbow) lastRainbowT = t;
      for (const g of furGeos) paintFurGeo(g, fur, t);
    }
    const mk = COSMETICS.makeup.find(m => m.id === eq.makeup) || mk0;
    if (mk.id !== lastMk) {
      lastMk = mk.id;
      eyesOpenMesh.geometry = S.getEyesOpen(mk);
      eyesClosedMesh.geometry = S.getEyesClosed(mk);
    }
    const bl = COSMETICS.blush.find(b => b.id === eq.blush) || bl0;
    if (bl.id !== lastBl) {
      lastBl = bl.id;
      faceGlamMesh.geometry = S.getBlush(bl);
    }
    const activeHat = COSMETICS.hat.some(h => h.id === eq.hat) ? eq.hat : 'yuzu';
    for (const [id, mesh] of Object.entries(hatMeshes)) mesh.visible = id === activeHat;
    for (const gill of axolotlGills) gill.visible = activeHat === 'axolotl';
  };
  applyCosmetics({ fur: 'pink', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu' }, 0);

  const outlines = [torsoOut, headOut, earL.o, earR.o, ...legOutlines];
  const skipMeshes = [
    ...legs, earL.m, earR.m, snoutMesh, eyesOpenMesh, eyesClosedMesh,
    singMouthMesh, faceGlamMesh, ...axolotlGills, ...outlines
  ];
  return {
    group, squashGroup, bodyPivot, headGroup, hatAnchor, hatMeshes, axolotlGills,
    torsoMesh, headMesh, earL: earL.m, earR: earR.m, legs, furGeos,
    snoutMesh, eyesOpenMesh, eyesClosedMesh, singMouthMesh, faceGlamMesh,
    skipMeshes, applyCosmetics
  };
}

export function buildCapyPreview(eq = {}) {
  const inst = buildCapyInstance({ withLegs: true, castShadow: true });
  inst.applyCosmetics({ fur: 'cocoa', makeup: 'pinkglam', blush: 'hearts', hat: 'yuzu', ...eq }, 0);
  return inst;
}

// ---------------------------------------------------------------------------
// PLAYABLE CAPYBARA COORDINATOR
// ---------------------------------------------------------------------------
function cosmeticKey(eq) {
  return `${eq.fur || ''}|${eq.makeup || ''}|${eq.blush || ''}|${eq.hat || ''}|${eq.trail || ''}`;
}

function registerReflectionSkips(App, skipList) {
  if (!App.World) return;
  if (!Array.isArray(App.World.reflectionSkipMeshes)) App.World.reflectionSkipMeshes = [];
  for (const m of skipList) {
    if (m && !App.World.reflectionSkipMeshes.includes(m)) App.World.reflectionSkipMeshes.push(m);
  }
}

export function createCapybara3D(scene, App) {
  const inst = buildCapyInstance({ withLegs: true, castShadow: true });
  const playerShadow = makeContactShadow();
  scene.add(inst.group, playerShadow);
  const skipMeshes = [playerShadow, ...inst.skipMeshes];
  registerReflectionSkips(App, skipMeshes);
  inst.applyCosmetics(App.P.eq, 0);

  const [legFL, legFR, legBL, legBR] = inst.legs;
  const rig = {
    group: inst.group, bodyPivot: inst.bodyPivot, squashGroup: inst.squashGroup,
    headGroup: inst.headGroup, hatAnchor: inst.hatAnchor, hatMeshes: inst.hatMeshes,
    eyesOpenMesh: inst.eyesOpenMesh, eyesClosedMesh: inst.eyesClosedMesh,
    singMouthMesh: inst.singMouthMesh, faceGlamMesh: inst.faceGlamMesh, shadow: playerShadow,
    setCosmetics: (eq, t) => {
      const st = rig._internal;
      const nextEq = (eq && eq !== App.P.eq) ? { ...App.P.eq, ...eq } : null;
      st.eqOverride = nextEq;
      const eff = nextEq || App.P.eq;
      const k = cosmeticKey(eff);
      if (k !== st.lastCosmeticKey) { st.lastCosmeticKey = k; st.reactT = 0.45; }
      inst.applyCosmetics(eff, t);
    },
    dispose: () => {
      inst.furGeos.forEach(g => g.dispose());
      Object.values(inst.hatMeshes).forEach(m => m?.geometry?.dispose());
      playerShadow.geometry.dispose();
      playerShadow.material.map?.dispose();
      playerShadow.material.dispose();
    },
    meshes: [inst.torsoMesh, legFL, legFR, legBL, legBR, inst.headMesh, inst.earL, inst.earR, inst.snoutMesh, inst.eyesOpenMesh, inst.eyesClosedMesh, inst.singMouthMesh, inst.faceGlamMesh],
    _internal: {
      torsoMesh: inst.torsoMesh, legFL, legFR, legBL, legBR, earL: inst.earL, earR: inst.earR,
      axolotlGills: inst.axolotlGills, skipMeshes, applyCosmetics: inst.applyCosmetics,
      lastPEq: { ...App.P.eq }, lastCosmeticKey: cosmeticKey(App.P.eq),
      reactT: 0, eqOverride: null, prevT: NaN, yaw: Math.PI / 2 - (App.P.ang || 0), yawVel: 0, headGlance: 0
    }
  };
  App.Player3D = rig;
  return rig;
}

function updateTurningAndGlance(rig, P, camera, dt, snapPose, showcase, reactSquash) {
  const st = rig._internal;
  const isGlam = st.isGlam;
  const targetYaw = isGlam ? 0 : (Math.PI / 2 - (P.ang || 0));
  const yawDiff = Math.atan2(Math.sin(targetYaw - st.yaw), Math.cos(targetYaw - st.yaw));
  if (snapPose) { st.yaw = targetYaw; st.yawVel = 0; }
  else {
    const prevYaw = st.yaw;
    st.yaw += yawDiff * clamp(dt * 12, 0, 1);
    st.yawVel = lerp(st.yawVel, Math.atan2(Math.sin(st.yaw - prevYaw), Math.cos(st.yaw - prevYaw)) / dt, clamp(dt * 10, 0, 1));
  }
  rig.group.rotation.y = st.yaw;
  rig.bodyPivot.rotation.z = showcase ? 0 : clamp(-st.yawVel * 0.06, -0.16, 0.16);
  const rx = 1 + reactSquash, ry = 1 - reactSquash * 0.85;
  rig.squashGroup.scale.set((P.sx || 1) * rx, (P.sy || 1) * ry, (P.sx || 1) * rx);

  let targetGlance = 0;
  if ((showcase || P.spd < 0.8) && camera) {
    const gx = isGlam ? 0 : P.x, gz = isGlam ? 0 : P.z;
    const camWorldYaw = Math.atan2(camera.position.x - gx, camera.position.z - gz);
    const rel = Math.atan2(Math.sin(camWorldYaw - st.yaw), Math.cos(camWorldYaw - st.yaw));
    targetGlance = clamp(rel * 0.45, -0.46, 0.46);
  }
  st.headGlance = snapPose ? targetGlance : lerp(st.headGlance, targetGlance, clamp(dt * 7, 0, 1));
  rig.headGroup.rotation.y = st.headGlance;
}

function updateLegsPose(rig, P, t, wAmp, sliding, inSpaFloat, inWaterFloat, showcase) {
  const st = rig._internal;
  const hideSpaLegs = !showcase && inSpaFloat;
  const pairs = [
    [st.legFL, P.wPh, true], [st.legFR, P.wPh + Math.PI, true],
    [st.legBL, P.wPh + Math.PI, false], [st.legBR, P.wPh, false]
  ];
  for (const [leg, ph, isFront] of pairs) {
    leg.visible = !hideSpaLegs;
    if (hideSpaLegs) continue;
    const baseY = isFront ? LEG_F_Y : LEG_B_Y;
    if (showcase) { leg.rotation.x = 0; leg.position.y = baseY; }
    else if (sliding) { leg.rotation.x = isFront ? -0.75 : 0.95; leg.position.y = baseY; }
    else if (inWaterFloat) { leg.rotation.x = Math.sin(t * 8.5 + ph) * 0.55; leg.position.y = baseY; }
    else if (!P.grounded) { leg.rotation.x = isFront ? -0.35 : 0.45; leg.position.y = baseY; }
    else {
      leg.rotation.x = Math.sin(ph) * 0.52 * wAmp;
      leg.position.y = baseY + Math.max(0, Math.cos(ph)) * 0.065 * wAmp;
    }
  }
}

function updateEyesHatAndShadow(rig, App, visualY, t, singing, showcase, reactHop) {
  const { P } = App;
  const st = rig._internal;
  const blinkMod = (((t + 1.3) % 3.8) + 3.8) % 3.8;
  const eyesClosed = showcase ? (blinkMod > 3.67) : Boolean(P.zen || singing || blinkMod > 3.67);
  rig.eyesOpenMesh.visible = !eyesClosed;
  rig.eyesClosedMesh.visible = eyesClosed;
  rig.singMouthMesh.visible = !showcase && singing;
  if (!showcase && singing) rig.singMouthMesh.scale.setScalar(1 + Math.sin(t * 24) * 0.10);

  const bobVal = showcase ? reactHop * 0.35 : clamp((P.hatBob || 0) * 0.028, -0.02, 0.16) + reactHop * 0.25;
  rig.hatAnchor.position.y = HAT_POS[1] + Math.max(-0.02, bobVal);
  rig.hatAnchor.rotation.z = showcase ? 0 : clamp((P.hatTilt || 0) * 0.8 + st.yawVel * 0.04, -0.25, 0.25);
  rig.hatAnchor.rotation.x = showcase ? 0 : clamp(-(P.vy || 0) * 0.012, -0.18, 0.18);
  const gw = Math.sin(t * 7) * 0.16;
  st.axolotlGills[0].rotation.y = gw;
  st.axolotlGills[1].rotation.y = -gw;

  const floorY = st.isGlam ? 180.34 : (P.supportY ?? App.surfaceY(P.x, P.z));
  const shY = st.isGlam ? 180.365 : (Math.max(floorY, P.inSpa ? 0.42 : WATER_Y) + 0.025);
  rig.shadow.position.set(st.isGlam ? 0 : P.x, shY, st.isGlam ? 0 : P.z);
  const heightAbove = Math.max(0, visualY - shY);
  rig.shadow.scale.setScalar(clamp(1 - heightAbove * 0.08, 0.4, 1));
  rig.shadow.material.opacity = (!showcase && (P.inWater || P.inSpa)) ? 0.35 : clamp(0.88 - heightAbove * 0.06, 0.32, 0.88);
}

export function updateCapybara3D(t, App) {
  const rig = App.Player3D;
  if (!rig) return;
  const { P, Dialog, state, camera } = App;
  const st = rig._internal;
  registerReflectionSkips(App, st.skipMeshes);

  const isGlam = state === 'glam';
  const showcase = isGlam || state === 'name';
  st.isGlam = isGlam;
  if (P.eq.fur !== st.lastPEq.fur || P.eq.makeup !== st.lastPEq.makeup || P.eq.blush !== st.lastPEq.blush || P.eq.hat !== st.lastPEq.hat || P.eq.trail !== st.lastPEq.trail) {
    st.lastPEq = { ...P.eq };
    st.eqOverride = null;
    const k = cosmeticKey(P.eq);
    if (k !== st.lastCosmeticKey) { st.lastCosmeticKey = k; st.reactT = 0.45; }
  }
  st.applyCosmetics(st.eqOverride || P.eq, t);

  const rawDt = Number.isFinite(st.prevT) ? t - st.prevT : 1;
  const snapPose = !Number.isFinite(st.prevT) || Math.abs(rawDt) > 0.4;
  const dt = clamp(rawDt > 0 ? rawDt : 0.016, 0.001, 0.05);
  st.prevT = t;

  let reactHop = 0, reactSquash = 0, reactEar = 0, reactHead = 0;
  if (st.reactT > 0) {
    st.reactT = Math.max(0, st.reactT - dt);
    const u = 1 - st.reactT / 0.45;
    reactHop = Math.sin(u * Math.PI) * 0.18;
    reactSquash = Math.sin(u * Math.PI * 2) * 0.075 * (1 - u * 0.3);
    reactEar = Math.sin(u * Math.PI * 4) * 0.30 * (1 - u);
    reactHead = Math.sin(u * Math.PI * 2) * 0.08 * (1 - u * 0.4);
  }

  const floorY = P.supportY ?? App.surfaceY(P.x, P.z);
  const inSpaFloat = !showcase && Boolean(P.inSpa && P.vy <= 0.2 && P.y <= 0.46);
  const inWaterFloat = !showcase && Boolean(!inSpaFloat && P.inWater && P.vy <= 0.2 && P.y <= WATER_Y + 0.16);
  const showcaseY = isGlam ? 180.34 : Math.max(floorY, P.inSpa ? 0.42 : (P.inWater ? WATER_Y : -99));
  const visualY = showcase
    ? showcaseY
    : (inSpaFloat ? 0.42 - 0.84 + Math.sin(t * 2.1) * 0.035 : (inWaterFloat ? WATER_Y - 0.80 + Math.sin(t * 3.0) * 0.04 : P.y));

  rig.group.position.set(isGlam ? 0 : P.x, visualY, isGlam ? 0 : P.z);
  updateTurningAndGlance(rig, P, camera, dt, snapPose, showcase, reactSquash);

  const sliding = !showcase && P.slideT > 0;
  const singing = !showcase && P.singT > 0;
  const rescuing = state === 'rescue';
  const wAmp = (showcase || sliding) ? 0 : clamp(P.spd / 12, 0, 1);
  const breathe = Math.sin(t * 2.6) * 0.016;
  const bounce = reactHop + (showcase ? 0 : Math.abs(Math.sin(P.wPh)) * 0.07 * wAmp + (rescuing ? Math.abs(Math.sin(t * 6.5)) * 0.35 : 0));

  rig.bodyPivot.position.y = BODY_Y + bounce - (sliding ? 0.16 : 0);
  rig.bodyPivot.rotation.x = showcase
    ? 0
    : (sliding ? 0.22 : (!P.grounded && !inSpaFloat && !inWaterFloat ? clamp(-P.vy * 0.025, -0.32, 0.28) : (inWaterFloat ? -0.08 : 0)));
  st.torsoMesh.scale.set(1 + breathe * 0.4, 1 - breathe * 0.25, 1 + breathe * 0.4);

  const nod = (!showcase && Dialog) ? Math.sin(t * 7.5) * 0.07 : 0;
  const earFlop = reactEar + (showcase ? 0 : Math.sin(P.wPh * 2) * 0.10 * wAmp + (rescuing ? Math.sin(t * 11) * 0.20 : 0) + (Dialog ? Math.sin(t * 5.2) * 0.05 : 0));
  rig.headGroup.position.y = NECK_POS[1] + breathe * 1.1;
  rig.headGroup.rotation.x = showcase
    ? Math.sin(t * 2.6) * 0.02 - reactHead
    : (singing ? -0.32 - Math.sin(t * 16) * 0.05 : (P.zen ? 0.06 + Math.sin(t * 1.4) * 0.03 : nod + Math.sin(t * 2.6) * 0.02 - reactHead));
  rig.headGroup.rotation.z = (!showcase && rescuing) ? Math.sin(t * 6.5) * 0.09 : 0;
  st.earL.rotation.set(-0.24 - (sliding ? 0.24 : 0) + earFlop, -0.46, 0.30 + Math.sin(t * 2.1) * 0.04 + reactEar * 0.35);
  st.earR.rotation.set(-0.24 - (sliding ? 0.24 : 0) - earFlop, 0.46, -0.30 - Math.sin(t * 2.1) * 0.04 - reactEar * 0.35);
  updateLegsPose(rig, P, t, wAmp, sliding, inSpaFloat, inWaterFloat, showcase);
  updateEyesHatAndShadow(rig, App, visualY, t, singing, showcase, reactHop);
}
