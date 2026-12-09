// ============================================================================
// PROCEDURAL VECTOR CHARACTER SPRITES (FEET GROUNDED AT Y = 0)
// ============================================================================
import * as THREE from 'three';
import { TAU, clamp, lerpColor, elli, circ, drawHeart, drawStar, COSMETICS, WATER_Y } from './config.js';
import { createCapybara3D, updateCapybara3D } from './capybara3d.js';
import { updateNpcs3D } from './npcs3d.js';
import { updateSquishies3D, createPlayableSquishy3D, updatePlayableSquishy3D } from './squishies3d.js';
import { updateBoss3D } from './boss3d.js';
import { mountHeroLandmark, attachGlbToHost } from './world-glb.js';

export function drawHat(c, id, t, dir) {
  if (id === 'yuzu') {
    c.fillStyle = '#ff9f1c'; elli(c, 0, -3, 7.5, 6.2); c.fill();
    c.fillStyle = '#ffd166'; circ(c, -2.5, -5, 2); c.fill();
    c.fillStyle = '#38b000'; elli(c, 3, -9.5, 4.2, 2.1, 0.4); c.fill();
  } else if (id === 'bow') {
    c.fillStyle = '#ff4d88'; elli(c, -6.5, -3, 6.5, 4.5, -0.3); c.fill(); elli(c, 6.5, -3, 6.5, 4.5, 0.3); c.fill();
    c.fillStyle = '#ff9ebb'; circ(c, 0, -3, 3.5); c.fill();
  } else if (id === 'cupcake') {
    c.fillStyle = '#f4a261'; c.beginPath(); c.moveTo(-6, 1); c.lineTo(-8, -5); c.lineTo(8, -5); c.lineTo(6, 1); c.fill();
    c.fillStyle = '#ff9ebb'; circ(c, 0, -6.5, 7.8); c.fill();
    c.fillStyle = '#ff2a5f'; circ(c, 0, -14.5, 2.8); c.fill();
    ['#72efdd', '#ffd166', '#fff'].forEach((col, i) => { c.fillStyle = col; c.fillRect(-4 + i * 3.5, -9 - (i % 2) * 2, 2.2, 1.4); });
  } else if (id === 'axolotl') {
    const gw = Math.sin(t * 7) * 2.5;
    c.strokeStyle = '#ff4d88'; c.lineWidth = 2.2; c.lineCap = 'round';
    [-1, 1].forEach(s => [-1, 0, 1].forEach(g => {
      c.beginPath(); c.moveTo(s * 6, -4 + g * 2.2); c.lineTo(s * 11, -5 + g * 3 + gw * s * 0.4); c.stroke();
    }));
    c.fillStyle = '#ffc2d1'; elli(c, 0, -4, 8, 6.2); c.fill();
    c.fillStyle = '#24142c'; circ(c, -3, -4.5, 1.3); c.fill(); circ(c, 3, -4.5, 1.3); c.fill();
  } else if (id === 'tiara') {
    c.fillStyle = '#ffd166'; c.beginPath();
    c.moveTo(-8.5, 0); c.lineTo(-7, -8); c.lineTo(-3, -4); c.lineTo(0, -13); c.lineTo(3, -4); c.lineTo(7, -8); c.lineTo(8.5, 0); c.fill();
    c.fillStyle = '#ff4d88'; circ(c, 0, -5, 2.4); c.fill();
    c.fillStyle = '#72efdd'; circ(c, -5, -3, 1.5); c.fill(); circ(c, 5, -3, 1.5); c.fill();
  } else if (id === 'unicorn') {
    c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(-3.2, -2); c.lineTo(dir, -17); c.lineTo(3.2, -2); c.fill();
    ['#ff70a6', '#9bf6ff', '#c8b6ff'].forEach((col, i) => { c.fillStyle = col; circ(c, -5.5 + i * 5.5, -1.5, 3.4); c.fill(); });
  }
}

export function drawCapySprite(c, eq, t, opts = {}) {
  const { dir = 1, wPh = 0, spd = 0, slide = false, sing = false, zen = false, inWater = false, sx = 1, sy = 1, hatBob = 0, hatTilt = 0 } = opts;
  const fur = COSMETICS.fur.find(f => f.id === eq.fur) || COSMETICS.fur[0];
  const mk  = COSMETICS.makeup.find(m => m.id === eq.makeup) || COSMETICS.makeup[0];
  const bl  = COSMETICS.blush.find(b => b.id === eq.blush) || COSMETICS.blush[0];
  let main = fur.main, dark = fur.dark;
  if (fur.rainbow) {
    const k = (Math.sin(t * 2.4) + 1) * 0.5;
    main = lerpColor('#ff9ebb', '#9bf6ff', k);
    dark = lerpColor('#d66ba0', '#7b68ee', k);
  }

  c.save();
  c.scale(sx, sy);
  const wAmp = slide ? 0 : clamp(spd / 12, 0, 1);
  const bob = Math.abs(Math.sin(wPh)) * 3.0 * wAmp;
  if (inWater) { c.beginPath(); c.rect(-90, -130, 180, 138); c.clip(); }
  if (!inWater) {
    [[-13 * dir, 12, 0, dark], [10 * dir, 12, Math.PI, dark], [-9 * dir, 14, 1.57, main], [14 * dir, 14, 4.71, main]].forEach(([lx, ly, ph, col]) => {
      const sw = slide ? -6 * dir : Math.sin(wPh + ph) * 6 * wAmp;
      const lf = slide ? -3 : Math.max(0, -Math.cos(wPh + ph)) * 4.5 * wAmp;
      c.fillStyle = col; elli(c, lx + sw, ly - lf, 6, 7.5, sw * 0.04); c.fill();
    });
  }
  c.translate(0, -bob + (inWater ? 7 : 0));
  if (slide) c.rotate(dir * 0.12);

  const bg = c.createRadialGradient(-4 * dir, -6, 5, 0, 0, 32);
  bg.addColorStop(0, fur.belly); bg.addColorStop(0.48, main); bg.addColorStop(1, dark);
  c.fillStyle = bg; elli(c, -3 * dir, 1, 25, 18.5, -0.06 * dir); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.18)'; elli(c, -13 * dir, -6, 8, 4.8, 0.3 * dir); c.fill();

  c.save(); c.translate(14 * dir, -12 + Math.sin(t * 3.2) * 0.8);
  const ew = Math.sin(t * 5 + wPh) * 0.12;
  c.save(); c.translate(-3 * dir, -14); c.rotate(-0.25 * dir + ew);
  c.fillStyle = dark; elli(c, 0, 0, 5, 6.8); c.fill(); c.restore();

  c.fillStyle = main; c.beginPath();
  c.moveTo(-13 * dir, -4); c.bezierCurveTo(-14 * dir, -17, 4 * dir, -18, 13 * dir, -12);
  c.bezierCurveTo(22 * dir, -8, 23 * dir, 7, 13 * dir, 11); c.bezierCurveTo(3 * dir, 14, -13 * dir, 11, -13 * dir, -4); c.fill();
  c.fillStyle = dark; c.globalAlpha = 0.4; elli(c, 15.5 * dir, -0.5, 6.2, 8.2); c.fill(); c.globalAlpha = 1;
  c.fillStyle = fur.nose; elli(c, 16.5 * dir, -4, 1.8, 1.3, 0.3 * dir); c.fill();
  if (sing) { c.fillStyle = '#ff6b8b'; elli(c, 15.5 * dir, 4.5, 3.2, 3.8); c.fill(); }
  else {
    c.strokeStyle = fur.nose; c.lineWidth = 1.8; c.lineCap = 'round';
    c.beginPath(); c.arc(14 * dir, 3.8, 2.6, 0.15 * Math.PI, 0.9 * Math.PI); c.stroke();
  }

  c.save(); c.translate(-8 * dir, -13.5); c.rotate(-0.4 * dir - ew);
  c.fillStyle = dark; elli(c, 0, 0, 5.5, 7.2); c.fill();
  c.fillStyle = '#ffafcc'; elli(c, 0.5 * dir, 0.5, 2.8, 4.2); c.fill(); c.restore();

  const bx = 3.5 * dir, by = 3.5;
  const blg = c.createRadialGradient(bx, by, 0.5, bx, by, 6.8);
  blg.addColorStop(0, bl.color); blg.addColorStop(1, 'rgba(255,130,170,0)');
  c.fillStyle = blg; circ(c, bx, by, 6.8); c.fill();
  if (bl.sticker === 'heart') drawHeart(c, bx - dir, by + 0.8, 3.4, '#ff2a6d');
  else if (bl.sticker === 'stars') { drawStar(c, bx - 2, by, 2.6, '#ffd166'); drawStar(c, bx + 2.4, by + 1.8, 2, '#fff'); }
  else if (bl.sticker === 'pearls') { c.fillStyle = '#fff'; [[-2.5, 1], [0, 2.5], [2.5, 1]].forEach(([ox, oy]) => { circ(c, bx + ox, by + oy, 1.3); c.fill(); }); }
  else if (bl.sticker === 'berry') { c.fillStyle = '#ff2a5f'; circ(c, bx, by + 1, 2.6); c.fill(); c.fillStyle = '#38b000'; c.fillRect(bx - 1.2, by - 2.4, 2.4, 1.5); }
  else if (bl.sticker === 'sparkle') drawStar(c, bx, by, 3.4, Math.sin(t * 8) > 0 ? '#fff' : '#72efdd');

  const ex = 4.5 * dir, ey = -4.5;
  if (mk.shadow) {
    c.fillStyle = mk.shadow === 'rainbow' ? lerpColor('#ff70a6', '#70d6ff', (Math.sin(t * 4) + 1) * 0.5) : mk.shadow;
    c.globalAlpha = 0.65; c.beginPath(); c.ellipse(ex - 0.5 * dir, ey - 2, 5.5, 3.8, -0.15 * dir, Math.PI, TAU); c.fill(); c.globalAlpha = 1;
  }
  if (Math.sin(t * 1.7) > 0.985 || zen) {
    c.strokeStyle = '#24142c'; c.lineWidth = 2.1; c.beginPath(); c.arc(ex, ey + 1, 3.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  } else {
    c.fillStyle = '#24142c'; elli(c, ex, ey, 3.7, 4.1); c.fill();
    c.strokeStyle = '#24142c'; c.lineWidth = 1.6;
    for (let l = 0; l < mk.lashes; l++) {
      const la = -2.4 - l * 0.35;
      c.beginPath(); c.moveTo(ex + Math.cos(la) * 3 * dir, ey + Math.sin(la) * 3.2);
      c.lineTo(ex + Math.cos(la) * 6.2 * dir, ey + Math.sin(la) * 5.6 - 1); c.stroke();
    }
    if (mk.wing) { c.beginPath(); c.moveTo(ex - 3.2 * dir, ey - 1); c.lineTo(ex - 7.2 * dir, ey - 3.5); c.stroke(); }
    if (mk.heartEye) drawHeart(c, ex + 0.8 * dir, ey - 0.6, 2.3, '#ff9ebb');
    else if (mk.starEye) drawStar(c, ex + 0.8 * dir, ey - 1, 2.3, '#ffe66d');
    else { c.fillStyle = '#fff'; circ(c, ex + 1.1 * dir, ey - 1.3, 1.45); c.fill(); circ(c, ex - dir, ey + 1.2, 0.75); c.fill(); }
  }
  c.save(); c.translate(0, -15.5 - hatBob); c.rotate(hatTilt * dir);
  drawHat(c, eq.hat, t, dir);
  c.restore(); c.restore(); c.restore();
}

export function drawAxolotlSprite(c, n, t) {
  c.save(); c.translate(0, Math.sin(t * 3 + n.x) * 2.0);
  const sw = Math.sin(t * 4.5 + n.z) * 8;
  c.fillStyle = n.gill; c.globalAlpha = 0.45;
  c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(22, 16 + sw * 0.5, 33, 4 + sw); c.quadraticCurveTo(20, 24 + sw * 0.4, 0, 18); c.fill();
  c.globalAlpha = 1;
  c.fillStyle = n.col; elli(c, 0, 8, 15, 16); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; elli(c, 0, 10, 9.5, 10.5); c.fill();
  const wv = Math.sin(t * 5.5) * 3;
  c.fillStyle = n.col; elli(c, -15, 5 + wv, 5, 3.2, -0.4); c.fill(); elli(c, 15, 5 - wv, 5, 3.2, 0.4); c.fill();
  [-1, 1].forEach(s => [-0.42, 0, 0.42].forEach((ao, i) => {
    c.save(); c.translate(s * 15, -10 + i * 4.5); c.rotate(s * (ao + Math.sin(t * 6 + i + s) * 0.14));
    c.strokeStyle = n.gill; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 11, -2); c.stroke();
    c.fillStyle = n.gill; circ(c, s * 11.5, -2, 2.4); c.fill(); c.restore();
  }));
  c.fillStyle = n.col; elli(c, 0, -9, 18.5, 14.5); c.fill();
  c.fillStyle = 'rgba(255,90,140,0.45)'; circ(c, -10, -6, 4); c.fill(); circ(c, 10, -6, 4); c.fill();
  if (n.shades) { drawStar(c, -6.5, -10, 6.2, '#ff4d88'); drawStar(c, 6.5, -10, 6.2, '#ff4d88'); }
  else {
    [-6.8, 6.8].forEach(ex => {
      c.fillStyle = '#24142c'; circ(c, ex, -10, 3.2); c.fill();
      c.fillStyle = '#fff'; circ(c, ex + 1, -11.2, 1.2); c.fill();
    });
  }
  c.strokeStyle = '#6d2e46'; c.lineWidth = 1.8; c.beginPath(); c.arc(0, -6.5, 3.8, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  if (n.wand) { c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(16, 8); c.lineTo(24, -12); c.stroke(); drawStar(c, 24, -14, 6.5, '#fff3b0'); }
  if (n.bow) { c.save(); c.translate(0, -23); drawHat(c, 'bow', t, 1); c.restore(); }
  c.restore();
}

export function drawSquishySprite(c, sq, t, sc = 1) {
  c.save(); c.scale(sc, sc);
  const b = Math.abs(Math.sin(t * 3.8 + sq.id)) * 4.5, w = Math.sin(t * 6 + sq.id) * 0.07;
  c.translate(0, -b); c.scale(1 + w, 1 - w * 0.85);
  c.fillStyle = sq.acc;
  if (sq.sp === 'cat' || sq.sp === 'fox') [-1, 1].forEach(s => { c.beginPath(); c.moveTo(s * 5, -10); c.lineTo(s * 12, -22); c.lineTo(s * 15, -8); c.fill(); });
  else if (sq.sp === 'bunny') [-7, 7].forEach(ex => { c.fillStyle = sq.col; elli(c, ex, -19, 4.5, 10); c.fill(); c.fillStyle = sq.acc; elli(c, ex, -19, 2.3, 6.5); c.fill(); });
  else if (sq.sp === 'bear' || sq.sp === 'panda') { c.fillStyle = sq.sp === 'panda' ? sq.acc : sq.col; circ(c, -11, -12, 5.5); c.fill(); circ(c, 11, -12, 5.5); c.fill(); }
  else if (sq.sp === 'axolotl') { c.strokeStyle = sq.acc; c.lineWidth = 3; c.lineCap = 'round'; [-1, 1].forEach(s => [-3, 2].forEach(gy => { c.beginPath(); c.moveTo(s * 14, gy); c.lineTo(s * 21, gy - 3); c.stroke(); })); }
  else if (sq.sp === 'octo') for (let i = -2; i <= 2; i++) { c.fillStyle = sq.acc; circ(c, i * 5.5, 12 + Math.sin(t * 6 + i) * 2, 4); c.fill(); }
  const g = c.createRadialGradient(-4, -6, 2, 0, 0, 20);
  g.addColorStop(0, '#fff'); g.addColorStop(0.38, sq.col); g.addColorStop(1, sq.col);
  c.fillStyle = g; elli(c, 0, 0, 17, 15); c.fill();
  if (sq.sp === 'unicorn' || sq.sp === 'narwhal') { c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(-3, -13); c.lineTo(0, -25); c.lineTo(3, -13); c.fill(); }
  else if (sq.id === 11) { c.save(); c.translate(0, -14); c.scale(0.75, 0.75); drawHat(c, 'tiara', t, 1); c.restore(); }
  if (sq.sp === 'panda') { c.fillStyle = sq.acc; elli(c, -6, -2, 4.2, 5, -0.2); c.fill(); elli(c, 6, -2, 4.2, 5, 0.2); c.fill(); }
  [-6, 6].forEach(ex => { c.fillStyle = '#24142c'; circ(c, ex, -2, 2.8); c.fill(); c.fillStyle = '#fff'; circ(c, ex + 0.9, -3, 1.1); c.fill(); });
  c.fillStyle = 'rgba(255,80,130,0.5)'; circ(c, -10, 2, 3.2); c.fill(); circ(c, 10, 2, 3.2); c.fill();
  if (sq.sp === 'duck') { c.fillStyle = '#ff9f1c'; elli(c, 0, 1.5, 4.2, 2.5); c.fill(); }
  else { c.strokeStyle = '#5c2c45'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0.5, 2.8, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  c.restore();
}

export function drawBossSprite(c, b, t) {
  c.save();
  const sc = b.cured ? 0.62 : 1 - b.hits * 0.1; c.scale(sc, sc);
  const wx = Math.sin(t * 4) * 0.07, wy = Math.cos(t * 4) * 0.07; c.scale(1 + wx, 1 + wy);
  const jg = c.createRadialGradient(-18, -22, 10, 0, 0, 82);
  jg.addColorStop(0, 'rgba(255,230,245,0.95)'); jg.addColorStop(0.5, 'rgba(255,130,190,0.88)'); jg.addColorStop(1, 'rgba(155,115,255,0.85)');
  c.fillStyle = jg; elli(c, 0, 0, 74, 60); c.fill();
  drawStar(c, -28, -14 + Math.sin(t * 3) * 4, 7, 'rgba(255,255,255,0.75)');
  drawHeart(c, 26, 8 + Math.cos(t * 3) * 4, 7, 'rgba(180,255,245,0.75)');
  c.save(); c.translate(0, -56); c.scale(2.6, 2.6); drawHat(c, 'tiara', t, 1); c.restore();
  [-22, 22].forEach(ex => { c.fillStyle = '#24142c'; circ(c, ex, -8, 7.5); c.fill(); c.fillStyle = '#fff'; circ(c, ex + 2.5, -10.5, 3); c.fill(); });
  c.fillStyle = 'rgba(255,70,130,0.5)'; circ(c, -38, 6, 9); c.fill(); circ(c, 38, 6, 9); c.fill();
  if (!b.cured && Math.sin(t * 2.2) > 0.2) { c.fillStyle = '#7a1c4b'; elli(c, 0, 16, 18, 20); c.fill(); c.fillStyle = '#ff8fab'; elli(c, 0, 24, 11, 8); c.fill(); }
  else { c.strokeStyle = '#59183a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 8, 14, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  c.restore();
}

// Grounded Sprite Texture: feet are placed right near the bottom of the texture (y = h * 0.85)
export function makeGroundedSprite(w, h, drawFn, scaleY = 0.84) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return {
    tex,
    redraw(t) {
      cx.clearRect(0, 0, w, h);
      cx.save();
      cx.translate(w / 2, h * scaleY);
      drawFn(cx, t);
      cx.restore();
      tex.needsUpdate = true;
    }
  };
}

export const GLAM_STUDIO_POS = { x: 0, y: 180.34, z: 0 };

let npcSquishyShadowInst = null;
let glamStudioGroup = null;
let glamStudioTrim = null;
let glamFloaters = [];

function makeGlamDomeMaterial() {
  const tex = new THREE.TextureLoader().load('./assets/capy/textures/glam_salon_bg.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uSalonTex: { value: tex } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D uSalonTex;
      varying vec3 vP;
      void main() {
        // Map Nano Banana 3 Rose Blossom Dressing Salon panorama cleanly around the boutique horizon!
        float az = atan(vP.x, -vP.z) / 3.14159265; // -1..1, 0 straight behind Capy
        float u = clamp(az * 0.72 + 0.5, 0.01, 0.99);
        float v = clamp(vP.y * 1.35 + 0.44, 0.02, 0.98);
        vec3 salon = texture2D(uSalonTex, vec2(u, v)).rgb;
        vec3 ceilTint = vec3(0.95, 0.85, 0.92);
        vec3 floorTint = vec3(0.96, 0.90, 0.86);
        float topMix = smoothstep(0.32, 0.78, vP.y);
        float botMix = smoothstep(-0.22, -0.58, vP.y);
        vec3 col = mix(salon, ceilTint, topMix);
        col = mix(col, floorTint, botMix);
        // Gentle warm matte glow balance so character always pops cleanly in foreground!
        col = mix(col, vec3(0.98, 0.93, 0.91), 0.14);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function addGlamVanityArch(g, fallbackList) {
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.36, fog: false });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 0.22, roughness: 0.24, metalness: 0.38, fog: false });
  const velvetMat = new THREE.MeshStandardMaterial({ color: '#ff8fab', roughness: 0.65, fog: false });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3b0', fog: false });
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.75, 14), creamMat);
    col.position.set(s * 2.35, 1.38, -2.85);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.22, 12), goldMat);
    cap.position.set(s * 2.35, 2.76, -2.85);
    const drapeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 1.32, 10), velvetMat);
    drapeTop.position.set(s * 2.68, 2.02, -2.92);
    drapeTop.rotation.z = s * 0.14;
    const drapeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 1.42, 10), velvetMat);
    drapeBot.position.set(s * 2.72, 0.72, -2.92);
    drapeBot.rotation.z = -s * 0.10;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 16), goldMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(s * 2.64, 1.42, -2.92);
    g.add(col, cap, drapeTop, drapeBot, tie);
    fallbackList.push(col, cap, drapeTop, drapeBot, tie);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.16, 10, 32, Math.PI), goldMat);
  arch.position.set(0, 2.72, -2.85);
  g.add(arch);
  fallbackList.push(arch);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), bulbMat);
    bulb.position.set(Math.cos(a) * 2.35, 2.72 + Math.sin(a) * 2.35, -2.68);
    g.add(bulb);
    fallbackList.push(bulb);
  }
  const starCols = ['#ff88b8', '#60e6fa', '#ffd166', '#cfa0ff', '#ff99c8', '#72efdd'];
  glamFloaters = [];
  for (let i = 0; i < 6; i++) {
    const gemTint = starCols[i % starCols.length];
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18 + (i % 2) * 0.06, 0),
      new THREE.MeshBasicMaterial({ color: gemTint, fog: false })
    );
    const side = i < 3 ? -1 : 1;
    const base = { x: side * (1.92 + (i % 3) * 0.55), y: 1.25 + (i % 3) * 0.85, z: -2.0 - (i % 2) * 0.55 };
    m.position.set(base.x, base.y, base.z);
    attachGlbToHost(m, 'prop_sparkle_gem', { scale: 0.78, castShadow: false }).then(grp => {
      if (!grp || !grp.children[0]?.material) return;
      const gm = grp.children[0].material.clone();
      gm.color = new THREE.Color(gemTint);
      gm.emissive = new THREE.Color(gemTint);
      gm.emissiveIntensity = 0.34;
      gm.roughness = 0.20;
      gm.fog = false;
      grp.children[0].material = gm;
    });
    g.add(m);
    glamFloaters.push({ mesh: m, baseY: base.y, phase: i * 1.15 });
  }
}

function createGlamStudioStage(scene, App) {
  const g = new THREE.Group();
  g.position.set(GLAM_STUDIO_POS.x, 180.0, GLAM_STUDIO_POS.z);
  g.visible = false;

  const dome = new THREE.Mesh(new THREE.SphereGeometry(22, 28, 18), makeGlamDomeMaterial());
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.48, 0.34, 36),
    new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.42, metalness: 0.05, fog: false })
  );
  dais.position.y = 0.17;
  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(2.18, 0.065, 10, 40),
    new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 0.28, roughness: 0.25, metalness: 0.35, fog: false })
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.34;
  const carpet = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 36),
    new THREE.MeshStandardMaterial({ color: '#ffbfd7', roughness: 0.72, fog: false })
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.345;
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.45, 2.75, 40),
    new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 0.22, roughness: 0.3, fog: false, side: THREE.DoubleSide })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.02;

  const fallbacks = [dais, trim, carpet];
  g.add(dome, dais, trim, carpet, outerRing);
  addGlamVanityArch(g, fallbacks);
  // Mount sculpted 12,932-tri Nano Banana 3 Blender Boutique Vanity Arch & Embroidered Dais!
  mountHeroLandmark(g, 'prop_glam_vanity_arch', [0, 0, 0], {
    castShadow: false, receiveShadow: true, fallbackMeshes: fallbacks
  });
  scene.add(g);
  if (Array.isArray(App.World?.reflectionSkipMeshes)) App.World.reflectionSkipMeshes.push(g);
  glamStudioGroup = g;
  glamStudioTrim = trim;
}
const _shDummy = new THREE.Object3D();

function makeCastShadowInstancedMesh() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(24,10,42,0.48)');
  g.addColorStop(0.65, 'rgba(24,10,42,0.18)');
  g.addColorStop(1, 'rgba(24,10,42,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);

  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false });
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, 24);
  inst.renderOrder = 1;
  inst.frustumCulled = false;
  return inst;
}

function setShadowSlot(idx, x, y, z, sc) {
  _shDummy.position.set(x, y, z);
  _shDummy.scale.setScalar(sc);
  _shDummy.updateMatrix();
  npcSquishyShadowInst.setMatrixAt(idx, _shDummy.matrix);
}

function syncCastShadowInstances(App) {
  if (!npcSquishyShadowInst) return;
  const { World, Boss } = App;
  let slot = 0;
  const npcs = World.npcs || [];
  for (let i = 0; i < npcs.length && slot < 8; i++) {
    const n = npcs[i];
    if (n && n.group?.visible !== false) setShadowSlot(slot++, n.x, App.surfaceY(n.x, n.z) + 0.03, n.z, 2.05);
  }
  const sqs = World.squishes3D || [];
  for (let i = 0; i < sqs.length && slot < 21; i++) {
    const sqObj = sqs[i];
    if (sqObj && sqObj.group?.visible) {
      const p = sqObj.group.position;
      setShadowSlot(slot++, p.x, Math.max(App.surfaceY(p.x, p.z), WATER_Y) + 0.03, p.z, 1.85);
    }
  }
  const bScale = App.Boss3D?._scale ?? (Boss.cured ? 0.62 : Math.max(0.55, 1 - (Boss.hits || 0) * 0.10));
  if (Boss.group && Boss.group.visible !== false && slot < 24) {
    setShadowSlot(slot++, Boss.x, App.terrainY(Boss.x, Boss.z) + 0.03, Boss.z, bScale * 5.4);
  }
  npcSquishyShadowInst.count = slot;
  npcSquishyShadowInst.instanceMatrix.needsUpdate = true;
}

export function initCharacters(scene, App) {
  createCapybara3D(scene, App);
  createPlayableSquishy3D(scene, App);
  createGlamStudioStage(scene, App);
  npcSquishyShadowInst = makeCastShadowInstancedMesh();
  scene.add(npcSquishyShadowInst);
  if (App.World) {
    App.World.npcSquishyShadowInst = npcSquishyShadowInst;
    if (Array.isArray(App.World.reflectionSkipMeshes)) App.World.reflectionSkipMeshes.push(npcSquishyShadowInst);
  }
}

export function updateCharacters(t, App) {
  const isGlam = App.state === 'glam';
  if (glamStudioGroup) {
    glamStudioGroup.visible = isGlam;
    if (isGlam) {
      if (glamStudioTrim) glamStudioTrim.rotation.z = t * 0.25;
      for (const fl of glamFloaters) {
        fl.mesh.position.y = fl.baseY + Math.sin(t * 2.2 + fl.phase) * 0.14;
        fl.mesh.rotation.y = t * 1.4 + fl.phase;
      }
    }
  }
  const isCapy = !App.G?.activeChar || App.G.activeChar === 'capy';
  if (App.Player3D) {
    App.Player3D.group.visible = isCapy;
    App.Player3D.shadow.visible = isCapy;
    if (isCapy) updateCapybara3D(t, App);
  }
  if (App.PlayableSquishy3D) updatePlayableSquishy3D(t, App);
  updateNpcs3D(t, App);
  updateSquishies3D(t, App);
  updateBoss3D(t, App);
  syncCastShadowInstances(App);
}
