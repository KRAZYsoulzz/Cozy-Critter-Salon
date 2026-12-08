// ============================================================================
// HIGH-CRAFT 3D HATS FOR THE PLAYER CAPYBARA (6 COSMETIC HATS)
// ============================================================================
import * as THREE from 'three';
import { TAU, clamp, lerp } from './config.js';
import { mergeParts as mergeCritterParts, critterMats, addFxShader } from './critter-kit.js';
import { LAVISH_HATS, updateRigHats, disposeHatMesh } from './capybara3d-hats-lavish.js';

export { updateRigHats, disposeHatMesh };
const mergeParts = (parts, fur = 0) => mergeCritterParts(parts, fur);

// Refined Pixar matte/satin hat material — warm velvet rim, plush matte cloth, soft satin gold (zero harsh plastic glare!)
let _pixarHatMat = null;
export function makePixarHatMat() {
  if (_pixarHatMat) return _pixarHatMat;
  const mat = addFxShader(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.04,
    envMapIntensity: 0.55
  }));
  const prevCompile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'pixar_hat_satin_v1';
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'roughnessFactor = mix(plushRough, 0.34, clamp(vFx.x, 0.0, 1.0));',
        'roughnessFactor = mix(clamp(0.78 + (0.5 - furSample) * 0.10 * furAmt, 0.66, 0.90), 0.36, clamp(vFx.x, 0.0, 1.0));'
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 vHatDir = normalize( vViewPosition );
        float hatRim = pow( 1.0 - max( dot( normalize( normal ), vHatDir ), 0.0 ), 2.9 );
        gl_FragColor.rgb += diffuseColor.rgb * vec3( 1.05, 0.97, 0.90 ) * hatRim * 0.20;
        #include <dithering_fragment>
        `
      );
  };
  _pixarHatMat = mat;
  return mat;
}

function makeDimpledSphere(radius, wSegs, hSegs, amp, freq) {
  const g = new THREE.SphereGeometry(radius, wSegs, hSegs);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + amp * Math.sin(x * freq) * Math.cos(y * freq) * Math.sin(z * freq);
    p.setXYZ(i, x * d, y * d, z * d);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function buildYuzuHat(mat) {
  const parts = [
    // Compact cozy folded Japanese onsen spa towel (sits snugly between ears without saucer overhang!)
    { geo: new THREE.BoxGeometry(0.30, 0.052, 0.23), pos: [0, 0.028, 0], rot: [0.02, 0.12, 0], color: '#fff8fc', fur: 0.65 },
    { geo: new THREE.SphereGeometry(0.185, 22, 14), pos: [0, 0.032, 0], scale: [1.06, 0.24, 0.86], color: '#fff8fc', fur: 0.65 },
    { geo: new THREE.BoxGeometry(0.308, 0.020, 0.040), pos: [0.008, 0.044, 0.072], rot: [0.02, 0.12, 0], color: '#ff8fab', fur: 0.55 },
    { geo: new THREE.BoxGeometry(0.308, 0.014, 0.020), pos: [-0.006, 0.042, -0.068], rot: [0.02, 0.12, 0], color: '#ffc2d1', fur: 0.55 },
    // Dimpled tangerine-gold Yuzu fruit, sepal star, woody stem, 2 veined leaves & 5-petal blossom
    { geo: makeDimpledSphere(0.188, 24, 18, 0.026, 36), pos: [0, 0.195, 0], scale: [1.06, 0.88, 1.06], color: '#ff9f1c', gloss: 0.28 },
    { geo: new THREE.CylinderGeometry(0.016, 0.022, 0.055, 8), pos: [0, 0.365, 0], rot: [0.08, 0, -0.1], color: '#5c3d1e' },
    { geo: new THREE.SphereGeometry(0.095, 14, 10), pos: [0.082, 0.376, 0.018], rot: [0.15, 0.3, -0.42], scale: [1.32, 0.22, 0.64], color: '#38b000' },
    { geo: new THREE.SphereGeometry(0.074, 12, 8), pos: [-0.068, 0.366, -0.018], rot: [-0.1, -0.2, 0.48], scale: [1.22, 0.22, 0.58], color: '#52b788' },
    { geo: new THREE.SphereGeometry(0.020, 8, 8), pos: [-0.048, 0.365, 0.062], color: '#ffd166', gloss: 0.35 }
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    parts.push({ geo: new THREE.ConeGeometry(0.020, 0.056, 5), pos: [Math.cos(a) * 0.032, 0.350, Math.sin(a) * 0.032], rot: [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15], color: '#2d6a4f' });
    parts.push({ geo: new THREE.SphereGeometry(0.022, 8, 6), pos: [-0.048 + Math.cos(a) * 0.024, 0.362, 0.062 + Math.sin(a) * 0.024], scale: [1.1, 0.4, 1.1], color: '#ffffff' });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function makeBowLoopGeo(side) {
  const g = new THREE.SphereGeometry(0.175, 22, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = clamp((side * x + 0.175) / 0.35, 0, 1);
    const pinch = lerp(0.28, 1.12, Math.pow(t, 0.72));
    const pleat = 1 + 0.14 * Math.sin(y * 34) * (1 - t * 0.5);
    p.setXYZ(i, x * 1.38, y * 0.92 * pinch * pleat, z * 0.74 * pinch);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function makeSwallowtailGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.036, 0.035);
  s.lineTo(0.036, 0.035);
  s.lineTo(0.052, -0.14);
  s.lineTo(0, -0.095);
  s.lineTo(-0.052, -0.14);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
}

function buildBowHat(mat) {
  const heartS = new THREE.Shape();
  heartS.moveTo(0, -0.028);
  heartS.bezierCurveTo(-0.05, 0.008, -0.026, 0.048, 0, 0.018);
  heartS.bezierCurveTo(0.026, 0.048, 0.05, 0.008, 0, -0.028);
  const heartGeo = new THREE.ExtrudeGeometry(heartS, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });

  const parts = [
    { geo: new THREE.TorusGeometry(0.068, 0.036, 10, 18), pos: [0, 0.068, 0], rot: [0, Math.PI / 2, 0], scale: [1.1, 1.05, 1.2], color: '#ff8fab' },
    { geo: heartGeo, pos: [0, 0.068, 0.108], color: '#ffe5ec', gloss: 0.45 }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: makeBowLoopGeo(s), pos: [s * 0.185, 0.098, 0], rot: [0, 0, s * 0.20], color: '#ff4d88' });
    // Angle swallowtail ribbon tails cleanly backward & above the crown so they never clip the skull
    parts.push({ geo: makeSwallowtailGeo(), pos: [s * 0.092, 0.062, -0.072], rot: [0.88, s * -0.20, s * 0.36], color: '#ff4d88' });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildCupcakeHat(mat) {
  const wrap = new THREE.CylinderGeometry(0.24, 0.17, 0.175, 36, 4);
  const wp = wrap.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i), y = wp.getY(i), z = wp.getZ(i);
    const fl = 1 + 0.068 * Math.cos(Math.atan2(z, x) * 18);
    wp.setXYZ(i, x * fl, y, z * fl);
  }
  wp.needsUpdate = true;
  wrap.computeVertexNormals();

  const fPts = [[0.01, 0.19], [0.248, 0.19], [0.262, 0.25], [0.215, 0.31], [0.185, 0.37], [0.12, 0.425], [0.05, 0.47], [0, 0.48]].map(([r, y]) => new THREE.Vector2(r, y));
  const swirl = new THREE.LatheGeometry(fPts, 30);
  const sp = swirl.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    const w = 1 + 0.075 * Math.sin(Math.atan2(z, x) * 6 + y * 30);
    sp.setXYZ(i, x * w, y, z * w);
  }
  sp.needsUpdate = true;
  swirl.computeVertexNormals();

  const stemC = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.555, 0), new THREE.Vector3(0.02, 0.605, 0.01), new THREE.Vector3(0.055, 0.635, 0.02)]);
  const parts = [
    { geo: wrap, pos: [0, 0.125, 0], color: '#f4a261' },
    { geo: swirl, color: '#ff9ebb' },
    { geo: new THREE.TorusGeometry(0.115, 0.048, 10, 22), pos: [0, 0.395, 0], rot: [Math.PI / 2, 0, 0], color: '#ffc2d1' },
    { geo: new THREE.SphereGeometry(0.072, 16, 12), pos: [0, 0.52, 0], color: '#ff2a5f' },
    { geo: new THREE.SphereGeometry(0.016, 8, 6), pos: [-0.025, 0.55, 0.048], color: '#ffffff' },
    { geo: new THREE.TubeGeometry(stemC, 8, 0.009, 6, false), color: '#5c3d1e' }
  ];
  const cols = ['#72efdd', '#ffd166', '#ffffff', '#c77dff', '#ff70a6', '#ffd166', '#72efdd', '#ffffff'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2;
    const isPearl = i >= 8;
    const r = isPearl ? 0.155 : 0.205 - (i % 3) * 0.022;
    const y = isPearl ? 0.365 + (i % 2) * 0.04 : 0.255 + (i % 3) * 0.06;
    parts.push({ geo: isPearl ? new THREE.SphereGeometry(0.02, 8, 8) : new THREE.CapsuleGeometry(0.013, 0.036, 4, 8), pos: [Math.cos(a) * r, y, Math.sin(a) * r], rot: [0.5, a, 0.7], color: cols[i % cols.length] });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function makeAxolotlGillSide(side, mat) {
  const parts = [];
  for (let i = -1; i <= 1; i++) {
    const angZ = side * (-1.05 + i * 0.30);
    parts.push({ geo: new THREE.CapsuleGeometry(0.021, 0.13, 5, 8), pos: [side * 0.065, i * 0.055 + 0.02, -0.02], rot: [0, side * -0.25, angZ], color: '#ff4d88' });
    parts.push({ geo: new THREE.SphereGeometry(0.026, 8, 8), pos: [side * 0.135, i * 0.08 + 0.04, -0.04], color: '#ff4d88' });
    parts.push({ geo: new THREE.CapsuleGeometry(0.011, 0.038, 4, 6), pos: [side * 0.09, i * 0.068 + 0.045, -0.01], rot: [0.3, 0, angZ + side * 0.45], color: '#ff8fab' });
  }
  const gMesh = new THREE.Mesh(mergeParts(parts), mat);
  gMesh.position.set(side * 0.19, 0.245, 0.09);
  gMesh.castShadow = false;
  return gMesh;
}

function buildAxolotlHat(mat) {
  const yLift = 0.075;
  const mouthC = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, 0.138 + yLift, 0.282),
    new THREE.Vector3(0, 0.125 + yLift, 0.296),
    new THREE.Vector3(0.045, 0.138 + yLift, 0.282)
  ]);
  const bodyParts = [
    { geo: new THREE.SphereGeometry(0.19, 20, 16), pos: [0, 0.095 + yLift, -0.09], scale: [1.0, 0.72, 1.35], color: '#ffc2d1' },
    { geo: new THREE.SphereGeometry(0.21, 22, 16), pos: [0, 0.165 + yLift, 0.11], scale: [1.12, 0.84, 0.92], color: '#ffc2d1' },
    { geo: new THREE.SphereGeometry(0.13, 14, 10), pos: [0, 0.115 + yLift, -0.31], rot: [0.15, 0, 0], scale: [0.38, 0.68, 1.30], color: '#ff8fab' },
    { geo: new THREE.TubeGeometry(mouthC, 10, 0.008, 6, false), color: '#7a284b' }
  ];
  for (let i = 0; i < 4; i++) {
    bodyParts.push({ geo: new THREE.SphereGeometry(0.045, 10, 8), pos: [0, 0.20 + yLift - i * 0.015, -0.02 - i * 0.075], scale: [0.35, 1.0, 0.85], color: '#ff8fab' });
  }
  for (const s of [-1, 1]) {
    bodyParts.push({ geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [s * 0.09, 0.19 + yLift, 0.27], color: '#24142c' });
    bodyParts.push({ geo: new THREE.SphereGeometry(0.012, 8, 6), pos: [s * 0.09 + 0.01, 0.20 + yLift, 0.298], color: '#ffffff' });
    bodyParts.push({ geo: new THREE.SphereGeometry(0.028, 8, 6), pos: [s * 0.125, 0.138 + yLift, 0.242], scale: [1.2, 0.7, 0.4], color: '#ff7096' });
    bodyParts.push({ geo: new THREE.CapsuleGeometry(0.034, 0.055, 5, 8), pos: [s * 0.162, 0.022 + yLift, 0.08], rot: [0.32, 0, s * 0.62], color: '#ff9ebb' });
    bodyParts.push({ geo: new THREE.CapsuleGeometry(0.034, 0.055, 5, 8), pos: [s * 0.162, 0.022 + yLift, -0.14], rot: [-0.32, 0, s * 0.62], color: '#ff9ebb' });
  }
  const mesh = new THREE.Mesh(mergeParts(bodyParts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  const gillL = makeAxolotlGillSide(-1, mat), gillR = makeAxolotlGillSide(1, mat);
  mesh.add(gillL, gillR);
  return { mesh, gillL, gillR };
}

function buildTiaraHat(mat) {
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.036);
  hs.bezierCurveTo(-0.062, 0.010, -0.032, 0.060, 0, 0.020);
  hs.bezierCurveTo(0.032, 0.060, 0.062, 0.010, 0, -0.036);
  const heartGem = new THREE.ExtrudeGeometry(hs, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2 });

  const R = 0.192;
  const parts = [{ geo: new THREE.TorusGeometry(R, 0.021, 10, 30, Math.PI * 1.15), pos: [0, 0.025, -0.015], rot: [Math.PI / 2, 0, -Math.PI * 0.075], color: '#f5cb5c', gloss: 0.72 }];
  for (let i = 0; i < 15; i++) {
    const a = lerp(-Math.PI * 0.52, Math.PI * 0.52, i / 14);
    parts.push({ geo: new THREE.SphereGeometry(0.014, 8, 6), pos: [Math.sin(a) * R, 0.025, Math.cos(a) * R - 0.015], color: '#fff0c2', gloss: 0.72 });
  }
  const peaks = [[-0.16, 0.045, 0.095, 0.125], [-0.088, 0.105, 0.152, 0.180], [0, 0.150, 0.178, 0.265], [0.088, 0.105, 0.152, 0.180], [0.16, 0.045, 0.095, 0.125]];
  peaks.forEach(([px, py, pz, h], idx) => {
    const rotZ = -px * 1.15;
    parts.push({ geo: new THREE.ConeGeometry(0.035, h, 8), pos: [px, py + h * 0.30, pz], rot: [0.16, 0, rotZ], color: '#f5cb5c', gloss: 0.74 });
    parts.push({ geo: new THREE.SphereGeometry(0.021, 10, 8), pos: [px - Math.sin(rotZ) * h * 0.34, py + h * 0.78, pz + 0.016], color: '#fff4d6', gloss: 0.76 });
    if (idx === 2) parts.push({ geo: heartGem, pos: [0, 0.122, 0.184], color: '#ff4d88', gloss: 0.88, glow: 0.22 });
    else parts.push({ geo: new THREE.OctahedronGeometry(idx === 1 || idx === 3 ? 0.027 : 0.020, 0), pos: [px, 0.085 - Math.abs(idx - 2) * 0.012, pz + 0.018], color: idx === 1 || idx === 3 ? '#72efdd' : '#c77dff', gloss: 0.88, glow: 0.22 });
  });
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.TorusGeometry(0.048, 0.010, 6, 14, Math.PI), pos: [s * 0.062, 0.095, 0.172], rot: [0, s * 0.35, 0], color: '#f5cb5c', gloss: 0.72 });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildUnicornHat(mat) {
  const hornPts = Array.from({ length: 16 }, (_, i) => {
    const k = i / 15;
    return new THREE.Vector2(Math.max(0.002, lerp(0.080, 0.003, Math.pow(k, 0.90))), 0.095 + k * 0.44);
  });
  const hornGeo = new THREE.LatheGeometry(hornPts, 24);
  const hPos = hornGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i), y = hPos.getY(i), z = hPos.getZ(i);
    const flute = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 3 - y * 36);
    hPos.setXYZ(i, x * flute, y, z * flute);
  }
  hPos.needsUpdate = true;
  hornGeo.computeVertexNormals();

  const parts = [{ geo: hornGeo, pos: [0, 0, 0.04], rot: [0.22, 0, 0], color: '#ffd166' }];
  const roses = [[-0.19, 0.095, 0.01, '#ff70a6'], [-0.10, 0.115, 0.09, '#9bf6ff'], [0, 0.13, 0.13, '#c8b6ff'], [0.10, 0.115, 0.09, '#ffd166'], [0.19, 0.095, 0.01, '#ff9ebb']];
  roses.forEach(([rx, ry, rz, col]) => {
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * TAU;
      parts.push({ geo: new THREE.SphereGeometry(0.044, 10, 8), pos: [rx + Math.cos(a) * 0.026, ry, rz + Math.sin(a) * 0.026], scale: [1.1, 0.72, 1.1], color: col });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [rx, ry + 0.022, rz], color: '#fff5fa' });
  });
  for (const lx of [-0.15, -0.05, 0.05, 0.15]) {
    parts.push({ geo: new THREE.SphereGeometry(0.046, 10, 6), pos: [lx, 0.08, 0.11], rot: [0.25, lx * 2, lx * -1.4], scale: [1.25, 0.25, 0.6], color: '#6ee7b7' });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildFrogHat(mat) {
  const parts = [
    { geo: new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), pos: [0, 0.02, 0], scale: [1.18, 0.65, 1.08], color: '#70e000' },
    { geo: new THREE.CylinderGeometry(0.26, 0.25, 0.04, 18), pos: [0, 0.03, 0], color: '#38b000' }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.SphereGeometry(0.085, 14, 10), pos: [s * 0.14, 0.16, 0.09], color: '#70e000' });
    parts.push({ geo: new THREE.SphereGeometry(0.064, 12, 8), pos: [s * 0.14, 0.165, 0.125], color: '#ffffff' });
    parts.push({ geo: new THREE.SphereGeometry(0.038, 10, 8), pos: [s * 0.14, 0.165, 0.165], color: '#1b0926' });
    parts.push({ geo: new THREE.SphereGeometry(0.042, 10, 8), pos: [s * 0.18, 0.09, 0.16], scale: [1.2, 0.7, 0.6], color: '#ff8fab' });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildStrawHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.42, 0.46, 0.032, 24), pos: [0, 0.06, 0.02], rot: [-0.06, 0, 0], color: '#f6d365' },
    { geo: new THREE.CylinderGeometry(0.19, 0.24, 0.17, 20), pos: [0, 0.15, 0.02], rot: [-0.06, 0, 0], color: '#f9e090' },
    { geo: new THREE.TorusGeometry(0.225, 0.028, 8, 22), pos: [0, 0.09, 0.02], rot: [Math.PI / 2 - 0.06, 0, 0], color: '#ff70a6' },
    { geo: new THREE.SphereGeometry(0.055, 10, 8), pos: [0.18, 0.11, 0.16], scale: [1.2, 0.8, 0.6], color: '#ff4d88' }
  ];
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildBunnyHat(mat) {
  const parts = [
    { geo: new THREE.TorusGeometry(0.21, 0.024, 8, 20, Math.PI * 1.1), pos: [0, 0.04, 0.02], rot: [0.1, 0, -Math.PI * 0.05], color: '#ffb3c6' },
    { geo: new THREE.SphereGeometry(0.055, 10, 8), pos: [0, 0.14, 0.14], color: '#ff4d88' }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.CapsuleGeometry(0.062, 0.30, 8, 12), pos: [s * 0.14, 0.28, 0.0], rot: [0.14, 0, s * -0.24], scale: [1.0, 1.0, 0.62], color: '#fff5fa' });
    parts.push({ geo: new THREE.CapsuleGeometry(0.036, 0.22, 6, 10), pos: [s * 0.14, 0.28, 0.03], rot: [0.14, 0, s * -0.24], scale: [1.0, 1.0, 0.45], color: '#ff9ebb' });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh };
}

function buildHaloHat(mat) {
  const parts = [
    { geo: new THREE.TorusGeometry(0.24, 0.030, 10, 28), pos: [0, 0.26, 0.02], rot: [Math.PI / 2, 0, 0], color: '#ffe66d', gloss: 0.9, glow: 0.72 }
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    parts.push({ geo: new THREE.OctahedronGeometry(0.035, 0), pos: [Math.cos(a) * 0.28, 0.26, 0.02 + Math.sin(a) * 0.28], color: '#fff3b0', gloss: 0.95, glow: 0.85 });
  }
  const mesh = new THREE.Mesh(mergeParts(parts), mat);
  mesh.castShadow = false;
  return { mesh };
}

export const HATS = {
  yuzu: buildYuzuHat,
  bow: buildBowHat,
  cupcake: buildCupcakeHat,
  frog: buildFrogHat,
  straw: buildStrawHat,
  axolotl: buildAxolotlHat,
  tiara: buildTiaraHat,
  bunny: buildBunnyHat,
  halo: buildHaloHat,
  unicorn: buildUnicornHat,
  ...LAVISH_HATS
};

export function buildRigHats(hatAnchor, hatMat) {
  const mat = hatMat || makePixarHatMat();
  const built = {};
  const hatMeshes = {};
  for (const [id, builder] of Object.entries(HATS)) {
    const item = builder(mat);
    built[id] = item;
    hatMeshes[id] = item.mesh;
    item.mesh.visible = false;
    hatAnchor.add(item.mesh);
  }
  return { hatMeshes, axolotlGills: [built.axolotl.gillL, built.axolotl.gillR] };
}

export class HatGroup extends THREE.Group {
  constructor(hatMat) {
    super();
    this.mat = hatMat || makePixarHatMat();
    const { hatMeshes, axolotlGills } = buildRigHats(this, this.mat);
    this.hatMeshes = hatMeshes;
    this.axolotlGills = axolotlGills;
    this.activeHat = 'yuzu';
    this.setHat('yuzu');
  }

  setHat(hatId) {
    const active = hatId === 'none' ? 'none' : (Object.prototype.hasOwnProperty.call(this.hatMeshes, hatId) ? hatId : 'yuzu');
    this.activeHat = active;
    for (const [id, mesh] of Object.entries(this.hatMeshes)) mesh.visible = active !== 'none' && id === active;
    for (const gill of this.axolotlGills) gill.visible = active === 'axolotl';
    return active;
  }

  update(t) {
    if (this.activeHat === 'axolotl') {
      const gw = Math.sin(t * 7) * 0.16;
      this.axolotlGills[0].rotation.y = gw;
      this.axolotlGills[1].rotation.y = -gw;
    }
    updateRigHats(this.hatMeshes, this.activeHat, t);
  }
}

export function createHatRig(hatAnchorOrMat, maybeMat) {
  if (hatAnchorOrMat && hatAnchorOrMat.isObject3D) {
    const mat = maybeMat || makePixarHatMat();
    const { hatMeshes, axolotlGills } = buildRigHats(hatAnchorOrMat, mat);
    let activeHat = 'yuzu';
    const setHat = (hatId) => {
      activeHat = hatId === 'none' ? 'none' : (Object.prototype.hasOwnProperty.call(hatMeshes, hatId) ? hatId : 'yuzu');
      for (const [id, mesh] of Object.entries(hatMeshes)) mesh.visible = activeHat !== 'none' && id === activeHat;
      for (const gill of axolotlGills) gill.visible = activeHat === 'axolotl';
      return activeHat;
    };
    setHat('yuzu');
    return {
      group: hatAnchorOrMat,
      hatAnchor: hatAnchorOrMat,
      hatMeshes,
      axolotlGills,
      mat,
      setHat,
      update(t) {
        if (activeHat === 'axolotl') {
          const gw = Math.sin(t * 7) * 0.16;
          axolotlGills[0].rotation.y = gw;
          axolotlGills[1].rotation.y = -gw;
        }
      }
    };
  }
  const mat = hatAnchorOrMat?.isMaterial ? hatAnchorOrMat : maybeMat;
  const group = new HatGroup(mat);
  return {
    group,
    hatAnchor: group,
    hatMeshes: group.hatMeshes,
    axolotlGills: group.axolotlGills,
    mat: group.mat,
    setHat: (id) => group.setHat(id),
    update: (t) => group.update(t)
  };
}

export const buildHatRig = createHatRig;
