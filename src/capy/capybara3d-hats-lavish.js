// ============================================================================
// LAVISH, CREATIVE & RIDICULOUS 3D HATS (14 EXTRAVAGANT UNIVERSAL HATS)
//  • Built on critter-kit mergeParts (with aFx gloss/glow/fur attributes)
//  • Includes live animated spinner sub-meshes for UFO, Disco, Solar & Wizard
// ============================================================================
import * as THREE from 'three';
import { TAU, lerp } from './config.js';
import { mergeParts } from './critter-kit.js';

function finishHat(parts, mat, { spinners = null, defaultFur = 0 } = {}) {
  const mesh = new THREE.Mesh(mergeParts(parts, defaultFur), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  if (spinners && spinners.length) {
    mesh.userData.spinners = spinners;
    for (const sp of spinners) mesh.add(sp.obj);
  }
  return { mesh };
}

function makeSpinChild(parts, mat, speed = 1.6, axis = 'y', pivot = [0, 0, 0]) {
  const obj = new THREE.Mesh(mergeParts(parts, 0), mat);
  obj.position.set(...pivot);
  obj.castShadow = false;
  return { obj, speed, axis };
}

// 1. PANCAKES — Tall buttermilk stack, syrup drips, butter pat & berries
function buildPancakesHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.27, 0.22, 0.032, 22), pos: [0, 0.04, 0], color: '#fff8fc', gloss: 0.7 },
    { geo: new THREE.TorusGeometry(0.255, 0.016, 8, 22), pos: [0, 0.052, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.8 }
  ];
  for (let i = 0; i < 4; i++) {
    const y = 0.082 + i * 0.058, r = 0.21 - i * 0.012;
    const tiltX = (i % 2 ? 0.03 : -0.02), tiltZ = (i === 2 ? 0.04 : -0.02);
    parts.push({ geo: new THREE.CylinderGeometry(r * 0.96, r, 0.046, 20), pos: [0, y, 0], rot: [tiltX, 0, tiltZ], color: '#f3c078' });
    parts.push({ geo: new THREE.CylinderGeometry(r * 0.88, r * 0.90, 0.012, 18), pos: [0, y + 0.022, 0], rot: [tiltX, 0, tiltZ], color: '#c97a32' });
  }
  // Glossy maple syrup cap + 5 drips down the stack
  parts.push({ geo: new THREE.SphereGeometry(0.165, 16, 10), pos: [0, 0.285, 0], scale: [1, 0.16, 1], color: '#b55414', gloss: 0.92 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25 + 0.3, h = 0.08 + (i % 3) * 0.045;
    parts.push({
      geo: new THREE.CapsuleGeometry(0.018, h, 6, 8),
      pos: [Math.cos(a) * 0.185, 0.25 - h * 0.5, Math.sin(a) * 0.185],
      color: '#b55414', gloss: 0.92
    });
  }
  // Butter pat + blueberries + strawberry half
  parts.push({ geo: new THREE.BoxGeometry(0.095, 0.038, 0.095), pos: [0.02, 0.312, 0.02], rot: [0.06, 0.45, -0.05], color: '#ffe66d', gloss: 0.65 });
  for (const [bx, bz] of [[-0.08, 0.06], [-0.05, -0.08], [0.09, -0.06]]) {
    parts.push({ geo: new THREE.SphereGeometry(0.028, 10, 8), pos: [bx, 0.305, bz], color: '#4361ee', gloss: 0.5 });
  }
  parts.push({ geo: new THREE.ConeGeometry(0.042, 0.075, 10), pos: [-0.02, 0.34, 0.0], rot: [0.25, 0, 0.3], color: '#ff2e63', gloss: 0.4 });
  return finishHat(parts, mat);
}

// 2. SHARK — Plush Great White chomping down on your head!
function buildSharkHat(mat) {
  const parts = [
    // Upper snout/dome & white belly rim
    { geo: new THREE.SphereGeometry(0.28, 22, 16), pos: [0, 0.17, -0.02], scale: [1.02, 0.88, 1.24], color: '#6495c8', fur: 0.85 },
    { geo: new THREE.SphereGeometry(0.24, 18, 12), pos: [0, 0.11, 0.05], scale: [0.96, 0.62, 1.12], color: '#f1f6fb', fur: 0.85 },
    // Dorsal fin on crown + tail fluke in back + side pectoral fins
    { geo: new THREE.ConeGeometry(0.09, 0.24, 6), pos: [0, 0.43, -0.06], rot: [-0.32, 0, 0], scale: [0.36, 1, 1.2], color: '#5282b5', fur: 0.85 },
    { geo: new THREE.ConeGeometry(0.11, 0.22, 6), pos: [0, 0.22, -0.36], rot: [-1.25, 0, 0], scale: [0.32, 1, 0.9], color: '#5282b5', fur: 0.85 }
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.ConeGeometry(0.075, 0.19, 6), pos: [s * 0.28, 0.11, -0.02], rot: [0.15, 0, -s * 1.18], scale: [0.5, 1, 1.15], color: '#6495c8', fur: 0.85 });
    parts.push({ geo: new THREE.SphereGeometry(0.048, 12, 10), pos: [s * 0.19, 0.23, 0.19], color: '#ffffff', gloss: 0.8 });
    parts.push({ geo: new THREE.SphereGeometry(0.028, 10, 8), pos: [s * 0.205, 0.232, 0.225], color: '#1b1428', gloss: 0.9 });
  }
  // Serrated white chomping teeth arc across the front brow
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * 1.05;
    parts.push({
      geo: new THREE.ConeGeometry(0.024, 0.058, 5),
      pos: [Math.sin(a) * 0.235, 0.048, Math.cos(a) * 0.265 - 0.01],
      rot: [Math.PI + 0.15, 0, 0],
      color: '#ffffff', gloss: 0.55
    });
  }
  return finishHat(parts, mat);
}

// 3. SUNDAE — Mega Ice Cream Parlor Sundae with 3 scoops, fudge, cherry & wafer
function buildSundaeHat(mat) {
  const parts = [
    // Fluted parlor pedestal + coupe bowl
    { geo: new THREE.CylinderGeometry(0.08, 0.15, 0.05, 16), pos: [0, 0.035, 0], color: '#d8f3ff', gloss: 0.9 },
    { geo: new THREE.CylinderGeometry(0.24, 0.09, 0.12, 18), pos: [0, 0.11, 0], color: '#e6f8ff', gloss: 0.9 },
    { geo: new THREE.TorusGeometry(0.24, 0.018, 8, 22), pos: [0, 0.17, 0], rot: [Math.PI / 2, 0, 0], color: '#ffffff', gloss: 0.92 },
    // 3 big pastel scoops: strawberry, mint, vanilla
    { geo: new THREE.SphereGeometry(0.145, 16, 12), pos: [-0.085, 0.23, 0.03], color: '#ff8fab' },
    { geo: new THREE.SphereGeometry(0.140, 16, 12), pos: [0.09, 0.23, 0.02], color: '#95f2d9' },
    { geo: new THREE.SphereGeometry(0.145, 16, 12), pos: [0, 0.25, -0.07], color: '#fff3d6' },
    // Whipped cream peak + glossy fudge sauce + cherry on top + rolled wafer straw
    { geo: new THREE.SphereGeometry(0.125, 16, 12), pos: [0, 0.34, 0], scale: [1.05, 0.78, 1.05], color: '#fffafc', gloss: 0.4 },
    { geo: new THREE.ConeGeometry(0.085, 0.11, 14), pos: [0, 0.41, 0], color: '#ffffff', gloss: 0.4 },
    { geo: new THREE.TorusGeometry(0.10, 0.022, 8, 18), pos: [0, 0.31, 0], rot: [Math.PI / 2 + 0.08, 0, 0], color: '#4a2511', gloss: 0.92 },
    { geo: new THREE.SphereGeometry(0.044, 12, 10), pos: [0, 0.475, 0], color: '#ff1654', gloss: 0.95 },
    { geo: new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6), pos: [0.015, 0.52, 0], rot: [0, 0, -0.35], color: '#2b9348' },
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.22, 10), pos: [0.13, 0.35, -0.04], rot: [0.15, 0, -0.52], color: '#e09f5a' }
  ];
  const sprCols = ['#ff4d88', '#ffd166', '#48bfe3', '#80ed99', '#c77dff'];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    parts.push({
      geo: new THREE.CapsuleGeometry(0.009, 0.024, 4, 6),
      pos: [Math.cos(a) * 0.10, 0.36 + (i % 2) * 0.03, Math.sin(a) * 0.10],
      rot: [0.4, a, 0.6], color: sprCols[i % sprCols.length], gloss: 0.7
    });
  }
  return finishHat(parts, mat);
}

// 4. JACUZZI — Cedar onsen tub with turquoise water, foam bubbles & mini rubber ducky!
function buildJacuzziHat(mat) {
  const parts = [
    // Cedar tub body + 2 brass hoops + turquoise glowing hot-spring water
    { geo: new THREE.CylinderGeometry(0.255, 0.225, 0.19, 20), pos: [0, 0.12, 0], color: '#b57642' },
    { geo: new THREE.CylinderGeometry(0.232, 0.232, 0.04, 20), pos: [0, 0.198, 0], color: '#2b1912' },
    { geo: new THREE.CylinderGeometry(0.226, 0.226, 0.02, 20), pos: [0, 0.205, 0], color: '#56cfe1', gloss: 0.95, glow: 0.35 },
    { geo: new THREE.TorusGeometry(0.246, 0.014, 8, 22), pos: [0, 0.155, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.85 },
    { geo: new THREE.TorusGeometry(0.232, 0.014, 8, 22), pos: [0, 0.075, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.85 },
    // Tiny floating yellow rubber ducky + mini yuzu fruit
    { geo: new THREE.SphereGeometry(0.048, 12, 10), pos: [0.08, 0.235, 0.06], scale: [1, 0.82, 1.2], color: '#ffd60a', gloss: 0.75 },
    { geo: new THREE.SphereGeometry(0.034, 10, 8), pos: [0.08, 0.28, 0.095], color: '#ffd60a', gloss: 0.75 },
    { geo: new THREE.ConeGeometry(0.016, 0.028, 6), pos: [0.08, 0.278, 0.132], rot: [Math.PI / 2, 0, 0], color: '#ff7b00', gloss: 0.8 },
    { geo: new THREE.SphereGeometry(0.040, 10, 8), pos: [-0.09, 0.228, -0.05], scale: [1, 0.85, 1], color: '#ff9f1c', gloss: 0.6 }
  ];
  for (let i = 0; i < 11; i++) {
    const a = i * 0.82, r = 0.06 + (i % 3) * 0.055, br = 0.022 + (i % 3) * 0.01;
    parts.push({ geo: new THREE.SphereGeometry(br, 10, 8), pos: [Math.cos(a) * r - 0.02, 0.225 + (i === 4 ? 0.05 : 0), Math.sin(a) * r], color: '#fff8fc', gloss: 0.85 });
  }
  return finishHat(parts, mat);
}

// 5. RAMEN — Steaming ceramic ramen bowl, floating chopsticks, noodles, egg & naruto!
function buildRamenHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.09, 0.12, 0.04, 16), pos: [0, 0.03, 0], color: '#1d1e2c', gloss: 0.8 },
    { geo: new THREE.SphereGeometry(0.255, 22, 14, 0, TAU, Math.PI * 0.42, Math.PI * 0.58), pos: [0, 0.21, 0], color: '#d62828', gloss: 0.85 },
    { geo: new THREE.TorusGeometry(0.232, 0.016, 8, 24), pos: [0, 0.205, 0], rot: [Math.PI / 2, 0, 0], color: '#fff8f0', gloss: 0.85 },
    { geo: new THREE.CylinderGeometry(0.222, 0.20, 0.024, 20), pos: [0, 0.185, 0], color: '#e9962f', gloss: 0.92 },
    // Soft-boiled ajitama egg half + narutomaki fishcake + 2 nori sheets
    { geo: new THREE.SphereGeometry(0.058, 12, 8), pos: [-0.085, 0.205, 0.065], scale: [1.15, 0.45, 0.9], color: '#ffffff', gloss: 0.6 },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [-0.085, 0.22, 0.065], scale: [1, 0.5, 1], color: '#ff9f1c', gloss: 0.85 },
    { geo: new THREE.CylinderGeometry(0.048, 0.048, 0.016, 14), pos: [0.085, 0.205, 0.07], rot: [0.15, 0, -0.12], color: '#ffffff' },
    { geo: new THREE.TorusGeometry(0.022, 0.007, 6, 12), pos: [0.085, 0.215, 0.07], rot: [Math.PI / 2 + 0.15, 0, -0.12], color: '#ff4d88' },
    { geo: new THREE.BoxGeometry(0.09, 0.11, 0.010), pos: [-0.07, 0.24, -0.14], rot: [-0.35, 0.25, 0], color: '#1b3a2b' },
    { geo: new THREE.BoxGeometry(0.09, 0.11, 0.010), pos: [0.03, 0.245, -0.15], rot: [-0.38, -0.12, 0], color: '#1b3a2b' },
    // Floating wooden chopsticks lifting golden noodle strands mid-air!
    { geo: new THREE.CylinderGeometry(0.009, 0.014, 0.34, 8), pos: [0.09, 0.35, 0.01], rot: [0.06, 0.2, -1.28], color: '#d4a373' },
    { geo: new THREE.CylinderGeometry(0.009, 0.014, 0.34, 8), pos: [0.09, 0.32, 0.03], rot: [0.12, 0.2, -1.16], color: '#d4a373' }
  ];
  for (let i = -2; i <= 2; i++) {
    parts.push({ geo: new THREE.CylinderGeometry(0.010, 0.010, 0.14, 6), pos: [-0.01 + i * 0.018, 0.265, 0.01], rot: [0, 0, Math.sin(i) * 0.12], color: '#ffe169', gloss: 0.6 });
  }
  return finishHat(parts, mat);
}

// 6. PIRATE — Velvet Captain Tricorne with gold brocade & sweeping plumes
function buildPirateHat(mat) {
  const parts = [
    // Inner crown + 3 upturned tricorne brim wings + gold trim
    { geo: new THREE.CylinderGeometry(0.18, 0.21, 0.14, 18), pos: [0, 0.10, 0], color: '#2b133d' },
    { geo: new THREE.TorusGeometry(0.20, 0.022, 8, 20), pos: [0, 0.065, 0], rot: [Math.PI / 2, 0, 0], color: '#d90429' }
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    parts.push({
      geo: new THREE.CylinderGeometry(0.29, 0.24, 0.06, 12, 1, false, -0.85, 1.7),
      pos: [Math.sin(a) * 0.08, 0.13, Math.cos(a) * 0.08],
      rot: [Math.cos(a) * 0.42, a, -Math.sin(a) * 0.42],
      color: '#2b133d'
    });
    parts.push({
      geo: new THREE.TorusGeometry(0.27, 0.016, 6, 14, 1.65),
      pos: [Math.sin(a) * 0.08, 0.155, Math.cos(a) * 0.08],
      rot: [Math.PI / 2 + Math.cos(a) * 0.42, 0, -a + 0.75],
      color: '#ffd166', gloss: 0.85
    });
  }
  // Golden heart-skull medallion in front + 2 sweeping ostrich plumes
  parts.push({ geo: new THREE.SphereGeometry(0.048, 12, 10), pos: [0, 0.16, 0.24], scale: [1, 0.95, 0.55], color: '#ffd166', gloss: 0.9 });
  parts.push({ geo: new THREE.SphereGeometry(0.095, 14, 10), pos: [-0.18, 0.25, -0.05], rot: [-0.45, 0, 0.55], scale: [0.42, 1.7, 0.85], color: '#ff4d88', fur: 0.7 });
  parts.push({ geo: new THREE.SphereGeometry(0.080, 12, 10), pos: [-0.22, 0.22, -0.12], rot: [-0.6, 0, 0.75], scale: [0.38, 1.5, 0.75], color: '#fff8fc', fur: 0.7 });
  return finishHat(parts, mat);
}

// 7. OCTOPUS CHEF — Plump coral octopus wearing its own tiny Chef Toque + whisk!
function buildOctopusChefHat(mat) {
  const parts = [
    { geo: new THREE.SphereGeometry(0.19, 20, 16), pos: [0, 0.19, 0], scale: [1.04, 0.95, 1.02], color: '#ff6b8b' },
    { geo: new THREE.TorusGeometry(0.032, 0.013, 8, 14), pos: [0, 0.145, 0.182], color: '#ff3b6b' },
    // Tiny chef toque perched on the octopus's head!
    { geo: new THREE.CylinderGeometry(0.085, 0.082, 0.065, 14), pos: [0.03, 0.37, 0], rot: [0, 0, -0.14], color: '#ffffff' }
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    parts.push({ geo: new THREE.SphereGeometry(0.055, 10, 8), pos: [0.04 + Math.cos(a) * 0.055, 0.43, Math.sin(a) * 0.055], color: '#fffafc' });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.SphereGeometry(0.036, 10, 8), pos: [s * 0.085, 0.19, 0.165], color: '#ffffff', gloss: 0.8 });
    parts.push({ geo: new THREE.SphereGeometry(0.022, 8, 8), pos: [s * 0.088, 0.19, 0.192], color: '#240b2c', gloss: 0.9 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const lift = i === 1 ? 0.12 : 0.06;
    parts.push({
      geo: new THREE.CapsuleGeometry(0.038, 0.13, 6, 10),
      pos: [Math.cos(a) * 0.21, lift, Math.sin(a) * 0.21],
      rot: [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85],
      color: '#ff85a1'
    });
  }
  // Tiny silver whisk held aloft by tentacle #1
  parts.push({ geo: new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8), pos: [0.22, 0.22, 0.16], rot: [0.2, 0, -0.35], color: '#e2e8f0', gloss: 0.9 });
  parts.push({ geo: new THREE.SphereGeometry(0.038, 8, 6), pos: [0.25, 0.31, 0.18], scale: [0.8, 1.3, 0.8], color: '#cbd5e1', gloss: 0.9 });
  return finishHat(parts, mat);
}

// 8. TEAPOT — Porcelain Victorian Teapot with gilded spout & rising steam puffs
function buildTeapotHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.14, 0.17, 0.035, 18), pos: [0, 0.04, 0], color: '#ffd166', gloss: 0.9 },
    { geo: new THREE.SphereGeometry(0.20, 22, 16), pos: [0, 0.19, 0], scale: [1.08, 0.88, 1.08], color: '#bde0fe', gloss: 0.88 },
    { geo: new THREE.TorusGeometry(0.205, 0.014, 8, 22), pos: [0, 0.19, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.9 },
    // Lid + finial knob + curved handle + pouring spout
    { geo: new THREE.SphereGeometry(0.115, 16, 10), pos: [0.02, 0.34, 0], rot: [0, 0, -0.18], scale: [1, 0.42, 1], color: '#ffafcc', gloss: 0.88 },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [0.035, 0.39, 0], color: '#ffd166', gloss: 0.92 },
    { geo: new THREE.TorusGeometry(0.105, 0.024, 8, 16, Math.PI * 1.15), pos: [-0.19, 0.20, 0], rot: [0, 0, Math.PI * 0.45], color: '#ffafcc', gloss: 0.88 },
    { geo: new THREE.CylinderGeometry(0.024, 0.052, 0.18, 12), pos: [0.22, 0.23, 0], rot: [0, 0, -0.85], color: '#bde0fe', gloss: 0.88 },
    { geo: new THREE.TorusGeometry(0.028, 0.009, 6, 12), pos: [0.29, 0.285, 0], rot: [0, Math.PI / 2, 0.72], color: '#ffd166', gloss: 0.92 },
    // 3 fluffy rising steam puffs from the spout!
    { geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [0.33, 0.35, 0], color: '#ffffff', glow: 0.25 },
    { geo: new THREE.SphereGeometry(0.044, 10, 8), pos: [0.36, 0.42, 0.02], color: '#ffffff', glow: 0.25 },
    { geo: new THREE.SphereGeometry(0.054, 10, 8), pos: [0.34, 0.50, -0.02], color: '#ffffff', glow: 0.25 }
  ];
  return finishHat(parts, mat);
}

// 9. WIZARD — Crooked Astral Arch-Mage Hat + orbiting stars!
function buildWizardHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.42, 0.45, 0.028, 24), pos: [0, 0.05, 0], rot: [0.04, 0, -0.04], color: '#3c096c' },
    { geo: new THREE.TorusGeometry(0.22, 0.030, 8, 22), pos: [0, 0.085, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.88 },
    { geo: new THREE.BoxGeometry(0.075, 0.068, 0.03), pos: [0, 0.09, 0.22], color: '#ffd166', gloss: 0.92 },
    { geo: new THREE.ConeGeometry(0.21, 0.26, 18), pos: [0, 0.19, 0], color: '#480ca8' },
    { geo: new THREE.ConeGeometry(0.13, 0.24, 16), pos: [-0.04, 0.36, -0.03], rot: [-0.22, 0, 0.34], color: '#560bad' },
    { geo: new THREE.ConeGeometry(0.065, 0.16, 12), pos: [-0.12, 0.46, -0.09], rot: [-0.45, 0, 0.78], color: '#7209b7' },
    { geo: new THREE.TorusGeometry(0.042, 0.014, 8, 14, Math.PI * 1.35), pos: [-0.19, 0.44, -0.14], rot: [0, 0.4, 0.8], color: '#ffe66d', gloss: 0.9, glow: 0.65 }
  ];
  const orbitParts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    orbitParts.push({
      geo: new THREE.OctahedronGeometry(0.034, 0),
      pos: [Math.cos(a) * 0.28, (i % 2) * 0.05, Math.sin(a) * 0.28],
      color: i % 2 ? '#72efdd' : '#ffe66d', gloss: 0.9, glow: 0.75
    });
  }
  const spinner = makeSpinChild(orbitParts, mat, 1.35, 'y', [0, 0.26, 0]);
  return finishHat(parts, mat, { spinners: [spinner] });
}

// 10. DISCO — Spinning Faceted Mirror Disco Ball on a chrome arch!
function buildDiscoHat(mat) {
  const baseParts = [
    { geo: new THREE.TorusGeometry(0.20, 0.020, 8, 20), pos: [0, 0.045, 0], rot: [Math.PI / 2, 0, 0], color: '#e2e8f0', gloss: 0.95 },
    { geo: new THREE.TorusGeometry(0.23, 0.015, 8, 22, Math.PI), pos: [0, 0.22, 0], rot: [0, 0, 0], color: '#cbd5e1', gloss: 0.95 },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), pos: [0, 0.41, 0], color: '#e2e8f0', gloss: 0.95 }
  ];
  const ballParts = [
    { geo: new THREE.IcosahedronGeometry(0.155, 1), pos: [0, 0, 0], color: '#f8fafc', gloss: 1.0, glow: 0.25 }
  ];
  const gemCols = ['#ff4d88', '#00f5d4', '#ffd166', '#c77dff', '#4cc9f0'];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, y = ((i % 3) - 1) * 0.075;
    const r = Math.sqrt(Math.max(0.01, 0.16 * 0.16 - y * y));
    ballParts.push({
      geo: new THREE.BoxGeometry(0.032, 0.032, 0.014),
      pos: [Math.cos(a) * r, y, Math.sin(a) * r],
      rot: [0, -a + Math.PI / 2, 0],
      color: gemCols[i % gemCols.length], gloss: 1.0, glow: 0.75
    });
  }
  const spinner = makeSpinChild(ballParts, mat, 2.2, 'y', [0, 0.24, 0]);
  return finishHat(baseParts, mat, { spinners: [spinner] });
}

// 11. CAKE — 3-Tier Extravagant Birthday Cake with piped frosting & 5 lit candles!
function buildCakeHat(mat) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.26, 0.20, 0.03, 20), pos: [0, 0.035, 0], color: '#ffd166', gloss: 0.9 },
    // Tier 1 (strawberry), Tier 2 (mint), Tier 3 (lavender)
    { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.11, 20), pos: [0, 0.105, 0], color: '#ff9ebb' },
    { geo: new THREE.TorusGeometry(0.22, 0.020, 8, 20), pos: [0, 0.16, 0], rot: [Math.PI / 2, 0, 0], color: '#fffafc' },
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 0.10, 18), pos: [0, 0.21, 0], color: '#95f2d9' },
    { geo: new THREE.TorusGeometry(0.16, 0.018, 8, 18), pos: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0], color: '#fffafc' },
    { geo: new THREE.CylinderGeometry(0.105, 0.105, 0.09, 16), pos: [0, 0.305, 0], color: '#d0a9f5' },
    { geo: new THREE.TorusGeometry(0.105, 0.016, 8, 16), pos: [0, 0.35, 0], rot: [Math.PI / 2, 0, 0], color: '#fffafc' }
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    parts.push({ geo: new THREE.SphereGeometry(0.024, 8, 6), pos: [Math.cos(a) * 0.19, 0.17, Math.sin(a) * 0.19], color: '#ff2e63', gloss: 0.6 });
  }
  const cCols = ['#ff4d88', '#4cc9f0', '#ffd166', '#80ed99', '#c77dff'];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const cx = i === 0 ? 0 : Math.cos(a) * 0.062;
    const cz = i === 0 ? 0 : Math.sin(a) * 0.062;
    parts.push({ geo: new THREE.CylinderGeometry(0.012, 0.012, 0.085, 8), pos: [cx, 0.39, cz], color: cCols[i] });
    parts.push({ geo: new THREE.ConeGeometry(0.018, 0.042, 8), pos: [cx, 0.45, cz], color: '#ffbe0b', gloss: 0.8, glow: 0.95 });
  }
  return finishHat(parts, mat);
}

// 12. UFO — Hovering Chrome Saucer with tractor beam & tiny waving alien!
function buildUfoHat(mat) {
  const baseParts = [
    // Translucent cyan tractor beam cone hovering above crown + little alien inside glass dome
    { geo: new THREE.CylinderGeometry(0.08, 0.17, 0.18, 18), pos: [0, 0.22, 0], color: '#72efdd', gloss: 0.9, glow: 0.55 },
    { geo: new THREE.SphereGeometry(0.125, 18, 12, 0, TAU, 0, Math.PI * 0.55), pos: [0, 0.36, 0], color: '#b8f2e6', gloss: 0.98, glow: 0.35 },
    // Cute green alien head + 2 black eyes + antenna inside dome
    { geo: new THREE.SphereGeometry(0.058, 12, 10), pos: [0, 0.40, 0.01], scale: [1, 1.15, 0.95], color: '#80ed99' },
    { geo: new THREE.SphereGeometry(0.018, 8, 6), pos: [-0.024, 0.41, 0.056], scale: [1, 1.3, 0.6], color: '#111122', gloss: 0.95 },
    { geo: new THREE.SphereGeometry(0.018, 8, 6), pos: [0.024, 0.41, 0.056], scale: [1, 1.3, 0.6], color: '#111122', gloss: 0.95 },
    { geo: new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), pos: [0, 0.49, 0], color: '#80ed99' },
    { geo: new THREE.SphereGeometry(0.018, 8, 8), pos: [0, 0.52, 0], color: '#ffbe0b', glow: 0.95 }
  ];
  const saucerParts = [
    { geo: new THREE.CylinderGeometry(0.14, 0.28, 0.048, 22), pos: [0, 0.02, 0], color: '#cbd5e1', gloss: 0.95 },
    { geo: new THREE.CylinderGeometry(0.28, 0.13, 0.042, 22), pos: [0, -0.02, 0], color: '#94a3b8', gloss: 0.95 },
    { geo: new THREE.TorusGeometry(0.28, 0.016, 8, 24), pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], color: '#38bdf8', gloss: 0.95, glow: 0.65 }
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    saucerParts.push({
      geo: new THREE.SphereGeometry(0.024, 8, 8),
      pos: [Math.cos(a) * 0.255, 0.012, Math.sin(a) * 0.255],
      color: i % 2 ? '#ff4d88' : '#80ffdb', gloss: 0.95, glow: 0.9
    });
  }
  const spinner = makeSpinChild(saucerParts, mat, 2.8, 'y', [0, 0.34, 0]);
  return finishHat(baseParts, mat, { spinners: [spinner] });
}

// 13. SOLAR — Clockwork Brass Orrery with blazing Sun & orbiting planets!
function buildSolarHat(mat) {
  const baseParts = [
    { geo: new THREE.CylinderGeometry(0.16, 0.20, 0.04, 18), pos: [0, 0.04, 0], color: '#d4a373', gloss: 0.88 },
    { geo: new THREE.CylinderGeometry(0.018, 0.024, 0.24, 10), pos: [0, 0.16, 0], color: '#ffd166', gloss: 0.9 },
    // Blazing golden Sun at the center
    { geo: new THREE.SphereGeometry(0.088, 16, 14), pos: [0, 0.29, 0], color: '#ffb703', gloss: 0.85, glow: 0.95 },
    { geo: new THREE.TorusGeometry(0.22, 0.008, 6, 28), pos: [0, 0.29, 0], rot: [Math.PI / 2 + 0.22, 0.15, 0], color: '#ffe699', gloss: 0.85 },
    { geo: new THREE.TorusGeometry(0.31, 0.008, 6, 32), pos: [0, 0.29, 0], rot: [Math.PI / 2 - 0.18, -0.2, 0], color: '#ffe699', gloss: 0.85 }
  ];
  const innerOrbit = [
    // Blue-green Earth + tiny white Moon + Ruby Mars opposite
    { geo: new THREE.SphereGeometry(0.040, 12, 10), pos: [0.22, 0.04, 0], color: '#38bdf8', gloss: 0.7 },
    { geo: new THREE.SphereGeometry(0.016, 8, 8), pos: [0.275, 0.06, 0.03], color: '#f1f5f9' },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), pos: [-0.22, -0.04, 0], color: '#ef476f', gloss: 0.6 }
  ];
  const outerOrbit = [
    // Ringed pastel Saturn + Ice-blue Neptune
    { geo: new THREE.SphereGeometry(0.052, 14, 12), pos: [0, 0.05, 0.31], color: '#ffd6a5', gloss: 0.7 },
    { geo: new THREE.TorusGeometry(0.088, 0.012, 6, 18), pos: [0, 0.05, 0.31], rot: [1.18, 0.25, 0], color: '#ff9ebb', gloss: 0.8 },
    { geo: new THREE.SphereGeometry(0.042, 12, 10), pos: [0, -0.05, -0.31], color: '#72efdd', gloss: 0.8, glow: 0.3 }
  ];
  return finishHat(baseParts, mat, {
    spinners: [
      makeSpinChild(innerOrbit, mat, 1.9, 'y', [0, 0.29, 0]),
      makeSpinChild(outerOrbit, mat, -1.15, 'y', [0, 0.29, 0])
    ]
  });
}

// 14. CHANDELIER — Grand Versailles Gold & Crystal Candelabra Crown!
function buildChandelierHat(mat) {
  const parts = [
    { geo: new THREE.TorusGeometry(0.19, 0.022, 8, 22), pos: [0, 0.055, 0], rot: [Math.PI / 2, 0, 0], color: '#ffd166', gloss: 0.95 },
    { geo: new THREE.CylinderGeometry(0.028, 0.042, 0.30, 12), pos: [0, 0.21, 0], color: '#ffd166', gloss: 0.95 },
    { geo: new THREE.OctahedronGeometry(0.062, 0), pos: [0, 0.40, 0], scale: [0.85, 1.35, 0.85], color: '#caf0f8', gloss: 1.0, glow: 0.55 }
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const x = Math.cos(a) * 0.25, z = Math.sin(a) * 0.25;
    const mx = Math.cos(a) * 0.13, mz = Math.sin(a) * 0.13;
    // Scrolled gold arm + bobeche saucer + ivory candle + glowing flame + hanging crystal prism
    parts.push({ geo: new THREE.TorusGeometry(0.11, 0.013, 6, 14, Math.PI), pos: [mx, 0.22, mz], rot: [0, -a, Math.PI], color: '#ffd166', gloss: 0.95 });
    parts.push({ geo: new THREE.CylinderGeometry(0.042, 0.024, 0.020, 10), pos: [x, 0.23, z], color: '#ffd166', gloss: 0.95 });
    parts.push({ geo: new THREE.CylinderGeometry(0.016, 0.018, 0.095, 8), pos: [x, 0.285, z], color: '#fffdf7' });
    parts.push({ geo: new THREE.ConeGeometry(0.019, 0.045, 8), pos: [x, 0.352, z], color: '#ffbe0b', gloss: 0.9, glow: 0.98 });
    parts.push({ geo: new THREE.OctahedronGeometry(0.032, 0), pos: [x, 0.155, z], scale: [0.72, 1.45, 0.72], color: i % 2 ? '#e0fbfc' : '#ffccf9', gloss: 1.0, glow: 0.5 });
  }
  return finishHat(parts, mat);
}

export const LAVISH_HATS = {
  pancakes: buildPancakesHat,
  shark: buildSharkHat,
  sundae: buildSundaeHat,
  jacuzzi: buildJacuzziHat,
  ramen: buildRamenHat,
  pirate: buildPirateHat,
  octopusChef: buildOctopusChefHat,
  teapot: buildTeapotHat,
  wizard: buildWizardHat,
  disco: buildDiscoHat,
  cake: buildCakeHat,
  ufo: buildUfoHat,
  solar: buildSolarHat,
  chandelier: buildChandelierHat
};

export function updateRigHats(hatMeshes, activeHat, t) {
  if (!hatMeshes || !activeHat) return;
  const active = hatMeshes[activeHat];
  const spinners = active?.userData?.spinners;
  if (!spinners) return;
  for (const sp of spinners) {
    sp.obj.rotation[sp.axis] = t * sp.speed;
  }
}

export function disposeHatMesh(mesh) {
  if (!mesh) return;
  mesh.geometry?.dispose();
  if (mesh.userData?.spinners) {
    for (const sp of mesh.userData.spinners) sp.obj.geometry?.dispose();
  }
}
