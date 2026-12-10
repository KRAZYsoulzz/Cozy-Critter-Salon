// 10 sculpted sand bottle silhouettes, geometry layout, and rich frosted crystal glass etchings.

export const BOTTLE_SHAPES = [
  { id: 'heart', name: 'Heart Bottle', icon: '💖' },
  { id: 'star', name: 'Star Bottle', icon: '⭐' },
  { id: 'unicorn', name: 'Unicorn Horn', icon: '🦄' },
  { id: 'capybara', name: 'Cozy Capybara', icon: '🍊' },
  { id: 'butterfly', name: 'Butterfly Jar', icon: '🦋' },
  { id: 'rocket', name: 'Space Rocket', icon: '🚀' },
  { id: 'potion', name: 'Magic Potion', icon: '🧪' },
  { id: 'castle', name: 'Fairy Castle', icon: '🏰' },
  { id: 'hourglass', name: 'Hourglass', icon: '⏳' },
  { id: 'globe', name: 'Snow Globe', icon: '🔮' }
];

export function computeBottleGeom(w, h) {
  const cx = w * 0.52;
  const lipY = h * 0.285;
  const baseY = h * 0.912;
  const totalH = Math.max(60, baseY - lipY);
  const s = Math.min(w * 0.25, totalH * 0.54);
  const neckHalfW = Math.max(8, s * 0.165);
  const neckDrop = totalH * 0.125;
  const bodyTop = lipY + neckDrop;
  const bodyCy = (bodyTop + baseY) * 0.5;
  return { cx, cy: bodyCy, s, lipY, baseY, bodyTop, totalH, neckHalfW };
}

function fillClosed(ctx, traceFn) {
  ctx.beginPath();
  traceFn(ctx);
  ctx.closePath();
  ctx.fill();
}

function fillPoly(ctx, pts) {
  fillClosed(ctx, () => pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))));
}

function drawNeckFunnel(ctx, g, extraDrop = 0.08, halfWScale = 1, flareBottom = 1.45) {
  const nw = g.neckHalfW * halfWScale;
  const botW = nw * flareBottom;
  const topY = g.lipY;
  const botY = g.bodyTop + g.totalH * extraDrop;
  fillClosed(ctx, () => {
    ctx.moveTo(g.cx - nw, topY);
    ctx.lineTo(g.cx + nw, topY);
    ctx.quadraticCurveTo(g.cx + nw, botY - (botY - topY) * 0.25, g.cx + botW, botY);
    ctx.lineTo(g.cx - botW, botY);
    ctx.quadraticCurveTo(g.cx - nw, botY - (botY - topY) * 0.25, g.cx - nw, topY);
  });
}

function drawHeartInterior(ctx, g) {
  const { cx, bodyTop, baseY, s } = g;
  const top = bodyTop + s * 0.06;
  const h = baseY - top;
  const cleftY = top + h * 0.22;
  fillClosed(ctx, () => {
    ctx.moveTo(cx, baseY - h * 0.02);
    ctx.bezierCurveTo(cx - s * 1.18, top + h * 0.56, cx - s * 1.02, top - h * 0.22, cx, cleftY);
    ctx.bezierCurveTo(cx + s * 1.02, top - h * 0.22, cx + s * 1.18, top + h * 0.56, cx, baseY - h * 0.02);
  });
  drawNeckFunnel(ctx, g, 0.24, 0.94, 1.4);
}

function drawStarInterior(ctx, g) {
  const { cx, bodyTop, baseY, s } = g;
  const scy = bodyTop + (baseY - bodyTop) * 0.55;
  const outer = Math.min(s * 0.98, (baseY - scy) * 1.14);
  const inner = outer * 0.54;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outer : inner;
    pts.push([cx + Math.cos(a) * rad, scy + Math.sin(a) * rad]);
  }
  fillClosed(ctx, () => {
    for (let i = 0; i < 10; i++) {
      const prev = pts[(i + 9) % 10];
      const cur = pts[i];
      const next = pts[(i + 1) % 10];
      const mx1 = (prev[0] + cur[0]) * 0.5;
      const my1 = (prev[1] + cur[1]) * 0.5;
      const mx2 = (cur[0] + next[0]) * 0.5;
      const my2 = (cur[1] + next[1]) * 0.5;
      if (i === 0) ctx.moveTo(mx1, my1);
      ctx.quadraticCurveTo(cur[0], cur[1], mx2, my2);
    }
  });
  drawNeckFunnel(ctx, g, 0.22, 0.90, 1.65);
}

function drawUnicornInterior(ctx, g) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  // Tapered spiral unicorn horn funnel + sculpted horse head + snout + arched chest
  fillClosed(ctx, () => {
    ctx.moveTo(cx - g.neckHalfW * 0.65, lipY);
    ctx.lineTo(cx + g.neckHalfW * 0.65, lipY);
    ctx.lineTo(cx + s * 0.22, bodyTop + h * 0.16);
    ctx.quadraticCurveTo(cx + s * 0.56, bodyTop + h * 0.18, cx + s * 0.92, bodyTop + h * 0.42);
    ctx.quadraticCurveTo(cx + s * 0.95, bodyTop + h * 0.58, cx + s * 0.62, bodyTop + h * 0.60);
    ctx.quadraticCurveTo(cx + s * 0.34, bodyTop + h * 0.58, cx + s * 0.30, bodyTop + h * 0.66);
    ctx.quadraticCurveTo(cx + s * 0.52, bodyTop + h * 0.80, cx + s * 0.58, baseY - h * 0.03);
    ctx.quadraticCurveTo(cx - s * 0.08, baseY + h * 0.02, cx - s * 0.72, baseY - h * 0.03);
    ctx.bezierCurveTo(cx - s * 0.80, bodyTop + h * 0.64, cx - s * 0.70, bodyTop + h * 0.22, cx - s * 0.20, bodyTop + h * 0.12);
  });
  // Pointed unicorn ear angled cleanly up from skull
  fillPoly(ctx, [
    [cx - s * 0.38, bodyTop + h * 0.20],
    [cx - s * 0.34, bodyTop - h * 0.02],
    [cx - s * 0.14, bodyTop + h * 0.12]
  ]);
  // Flowing scalloped mane waves on left neck
  for (const [my, mr] of [[0.32, 0.17], [0.50, 0.19], [0.68, 0.17]]) {
    fillClosed(ctx, () => ctx.arc(cx - s * 0.54, bodyTop + h * my, s * mr, 0, Math.PI * 2));
  }
}

function drawCapybaraInterior(ctx, g) {
  const { cx, s, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  // Flat-bottomed cozy sitting capybara loaf body
  fillClosed(ctx, () => {
    ctx.roundRect(cx - s * 0.84, bodyTop + h * 0.34, s * 1.44, h * 0.66, [s * 0.48, s * 0.44, s * 0.20, s * 0.24]);
  });
  // Thick chunky barrel capybara head & blunt downward-sloping nose facing right
  fillClosed(ctx, () => {
    ctx.roundRect(cx - s * 0.42, bodyTop + h * 0.02, s * 1.24, h * 0.46, [s * 0.28, s * 0.34, s * 0.24, s * 0.20]);
  });
  // Small characteristic round capybara ear tucked on back crown
  fillClosed(ctx, () => ctx.ellipse(cx - s * 0.28, bodyTop + h * 0.04, s * 0.13, h * 0.09, -0.3, 0, Math.PI * 2));
  drawNeckFunnel(ctx, g, 0.10, 0.92, 1.35);
}

function drawButterflyInterior(ctx, g) {
  const { cx, s, bodyTop, baseY } = g;
  const cy = (bodyTop + baseY) * 0.5;
  const h = baseY - bodyTop;
  const traceWingHalf = (sign) => {
    ctx.moveTo(cx, cy - h * 0.32);
    ctx.bezierCurveTo(cx + sign * s * 0.94, cy - h * 0.52, cx + sign * s * 1.06, cy - h * 0.06, cx + sign * s * 0.48, cy + h * 0.08);
    ctx.bezierCurveTo(cx + sign * s * 0.90, cy + h * 0.18, cx + sign * s * 0.74, baseY, cx + sign * s * 0.16, baseY - h * 0.02);
    ctx.lineTo(cx, cy + h * 0.36);
  };
  fillClosed(ctx, () => traceWingHalf(1));
  fillClosed(ctx, () => traceWingHalf(-1));
  fillClosed(ctx, () => ctx.roundRect(cx - s * 0.25, bodyTop + h * 0.04, s * 0.50, h * 0.92, s * 0.24));
  drawNeckFunnel(ctx, g, 0.14, 0.96, 1.4);
}

function drawRocketInterior(ctx, g) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  fillClosed(ctx, () => {
    ctx.moveTo(cx - g.neckHalfW * 0.85, lipY);
    ctx.lineTo(cx + g.neckHalfW * 0.85, lipY);
    ctx.bezierCurveTo(cx + s * 0.42, bodyTop + h * 0.12, cx + s * 0.46, bodyTop + h * 0.55, cx + s * 0.34, baseY - h * 0.03);
    ctx.lineTo(cx - s * 0.34, baseY - h * 0.03);
    ctx.bezierCurveTo(cx - s * 0.46, bodyTop + h * 0.55, cx - s * 0.42, bodyTop + h * 0.12, cx - g.neckHalfW * 0.85, lipY);
  });
  fillPoly(ctx, [[cx - s * 0.36, bodyTop + h * 0.48], [cx - s * 0.86, baseY - h * 0.06], [cx - s * 0.72, baseY], [cx - s * 0.26, baseY - h * 0.06]]);
  fillPoly(ctx, [[cx + s * 0.36, bodyTop + h * 0.48], [cx + s * 0.86, baseY - h * 0.06], [cx + s * 0.72, baseY], [cx + s * 0.26, baseY - h * 0.06]]);
}

function drawPotionInterior(ctx, g) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const bulbR = Math.min(s * 0.78, (baseY - bodyTop) * 0.44);
  const bulbCy = baseY - bulbR * 0.95;
  fillClosed(ctx, () => ctx.arc(cx, bulbCy, bulbR, 0, Math.PI * 2));
  fillClosed(ctx, () => {
    ctx.moveTo(cx - g.neckHalfW, lipY);
    ctx.lineTo(cx + g.neckHalfW, lipY);
    ctx.quadraticCurveTo(cx + g.neckHalfW, bulbCy - bulbR * 0.94, cx + bulbR * 0.58, bulbCy - bulbR * 0.64);
    ctx.lineTo(cx - bulbR * 0.58, bulbCy - bulbR * 0.64);
    ctx.quadraticCurveTo(cx - g.neckHalfW, bulbCy - bulbR * 0.94, cx - g.neckHalfW, lipY);
  });
}

function drawCastleInterior(ctx, g) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  // Sloped grand central keep + diagonal winged turrets that sand fills smoothly into
  fillClosed(ctx, () => {
    ctx.moveTo(cx - g.neckHalfW, lipY);
    ctx.lineTo(cx + g.neckHalfW, lipY);
    ctx.lineTo(cx + s * 0.30, bodyTop + h * 0.26);
    ctx.lineTo(cx + s * 0.86, bodyTop + h * 0.50);
    ctx.lineTo(cx + s * 0.86, baseY);
    ctx.lineTo(cx - s * 0.86, baseY);
    ctx.lineTo(cx - s * 0.86, bodyTop + h * 0.50);
    ctx.lineTo(cx - s * 0.30, bodyTop + h * 0.26);
  });
}

function drawHourglassInterior(ctx, g) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  const midY = bodyTop + h * 0.52;
  const bulbW = s * 0.72;
  const waistW = Math.max(s * 0.19, 12);
  fillClosed(ctx, () => {
    ctx.moveTo(cx - g.neckHalfW, lipY);
    ctx.lineTo(cx + g.neckHalfW, lipY);
    ctx.lineTo(cx + g.neckHalfW * 1.15, bodyTop);
    ctx.lineTo(cx + s * 0.52, bodyTop);
    ctx.bezierCurveTo(cx + bulbW * 0.95, bodyTop + h * 0.08, cx + bulbW * 0.95, midY - h * 0.12, cx + waistW, midY);
    ctx.bezierCurveTo(cx + bulbW * 0.95, midY + h * 0.12, cx + bulbW * 0.95, baseY - h * 0.08, cx + s * 0.55, baseY);
    ctx.lineTo(cx - s * 0.55, baseY);
    ctx.bezierCurveTo(cx - bulbW * 0.95, baseY - h * 0.08, cx - bulbW * 0.95, midY + h * 0.12, cx - waistW, midY);
    ctx.bezierCurveTo(cx - bulbW * 0.95, midY - h * 0.12, cx - bulbW * 0.95, bodyTop + h * 0.08, cx - s * 0.52, bodyTop);
    ctx.lineTo(cx - g.neckHalfW * 1.15, bodyTop);
  });
}

function drawGlobeInterior(ctx, g) {
  const { cx, s, bodyTop, baseY } = g;
  const sphereBase = baseY - s * 0.24;
  const r = Math.min(s * 0.78, (sphereBase - bodyTop) * 0.52);
  const scy = sphereBase - r;
  fillClosed(ctx, () => ctx.arc(cx, scy, r, 0, Math.PI * 2));
  drawNeckFunnel(ctx, g, 0.16, 1.05, 1.35);
}

export function drawBottleInterior(ctx, id, g) {
  if (id === 'heart') drawHeartInterior(ctx, g);
  else if (id === 'star') drawStarInterior(ctx, g);
  else if (id === 'unicorn') drawUnicornInterior(ctx, g);
  else if (id === 'capybara') drawCapybaraInterior(ctx, g);
  else if (id === 'butterfly') drawButterflyInterior(ctx, g);
  else if (id === 'rocket') drawRocketInterior(ctx, g);
  else if (id === 'potion') drawPotionInterior(ctx, g);
  else if (id === 'castle') drawCastleInterior(ctx, g);
  else if (id === 'hourglass') drawHourglassInterior(ctx, g);
  else drawGlobeInterior(ctx, g);
}

export function drawBottleEtchings(ctx, id, g, darkBg) {
  const { cx, s, lipY, bodyTop, baseY } = g;
  const h = baseY - bodyTop;
  const cy = (bodyTop + baseY) * 0.5;
  ctx.save();
  ctx.strokeStyle = darkBg ? 'rgba(255, 255, 255, 0.42)' : 'rgba(58, 108, 158, 0.40)';
  ctx.fillStyle = darkBg ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = Math.max(2, s * 0.017);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (id === 'star') drawStarEtch(ctx, cx, bodyTop, baseY, s);
  else if (id === 'capybara') drawCapybaraEtch(ctx, cx, bodyTop, s, h);
  else if (id === 'unicorn') drawUnicornEtch(ctx, cx, lipY, bodyTop, s, h);
  else if (id === 'rocket') drawRocketEtch(ctx, cx, bodyTop, baseY, s, h);
  else if (id === 'potion') drawPotionEtch(ctx, cx, baseY, s, bodyTop);
  else if (id === 'castle') drawCastleEtch(ctx, cx, bodyTop, baseY, s, h);
  else if (id === 'butterfly') drawButterflyEtch(ctx, cx, cy, lipY, s, h);
  else if (id === 'hourglass') drawHourglassEtch(ctx, cx, lipY, bodyTop, baseY, s);
  else if (id === 'globe') drawGlobePedestal(ctx, cx, bodyTop, baseY, s, darkBg);
  ctx.restore();
}

function drawStarEtch(ctx, cx, bodyTop, baseY, s) {
  const scy = bodyTop + (baseY - bodyTop) * 0.55;
  const inner = Math.min(s * 0.98, (baseY - scy) * 1.14) * 0.28;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(cx, scy);
    ctx.lineTo(cx + Math.cos(a) * inner, scy + Math.sin(a) * inner);
    ctx.stroke();
  }
}

function drawCapybaraEtch(ctx, cx, bodyTop, s, h) {
  ctx.beginPath();
  ctx.arc(cx + s * 0.22, bodyTop + h * 0.19, s * 0.085, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + s * 0.65, bodyTop + h * 0.22, s * 0.036, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.46, bodyTop + h * 0.32);
  ctx.quadraticCurveTo(cx + s * 0.58, bodyTop + h * 0.38, cx + s * 0.70, bodyTop + h * 0.33);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + s * 0.22, bodyTop + h * 0.85, s * 0.10, -Math.PI, 0);
  ctx.stroke();
}

function drawUnicornEtch(ctx, cx, lipY, bodyTop, s, h) {
  for (let i = 0; i < 4; i++) {
    const y = lipY + (bodyTop - lipY) * (0.18 + i * 0.22);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.11, y + 6);
    ctx.lineTo(cx + s * 0.11, y - 3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx + s * 0.26, bodyTop + h * 0.37, s * 0.085, 0.1, Math.PI - 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + s * 0.72, bodyTop + h * 0.44, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
  // Ear inner fold
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.31, bodyTop + h * 0.16);
  ctx.lineTo(cx - s * 0.32, bodyTop + h * 0.04);
  ctx.stroke();
}

function drawRocketEtch(ctx, cx, bodyTop, baseY, s, h) {
  ctx.beginPath();
  ctx.arc(cx, bodyTop + h * 0.38, s * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, bodyTop + h * 0.38, s * 0.125, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.33, bodyTop + h * 0.16);
  ctx.lineTo(cx + s * 0.33, bodyTop + h * 0.16);
  ctx.stroke();
  for (const ex of [-0.18, 0, 0.18]) {
    ctx.beginPath();
    ctx.arc(cx + ex * s, baseY - s * 0.03, s * 0.07, -Math.PI, 0);
    ctx.stroke();
  }
}

function drawPotionEtch(ctx, cx, baseY, s, bodyTop) {
  const r = Math.min(s * 0.78, (baseY - bodyTop) * 0.44);
  const my = baseY - r * 0.95;
  ctx.beginPath();
  ctx.arc(cx - s * 0.04, my, s * 0.20, 0.4, Math.PI * 1.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.14, my - s * 0.16);
  ctx.lineTo(cx + s * 0.14, my - s * 0.02);
  ctx.moveTo(cx + s * 0.07, my - s * 0.09);
  ctx.lineTo(cx + s * 0.21, my - s * 0.09);
  ctx.stroke();
}

function drawCastleEtch(ctx, cx, bodyTop, baseY, s, h) {
  // Arched drawbridge gateway
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.15, baseY - h * 0.25, s * 0.30, h * 0.25, [s * 0.15, s * 0.15, 0, 0]);
  ctx.stroke();
  // Cute tower windows on left & right wings
  for (const sx of [-0.62, 0.62]) {
    ctx.beginPath();
    ctx.roundRect(cx + sx * s - s * 0.06, bodyTop + h * 0.62, s * 0.12, h * 0.14, [s * 0.06, s * 0.06, 0, 0]);
    ctx.fill();
    ctx.stroke();
  }
  // Crenellated glass battlements above side towers
  for (const sx of [-0.70, 0.70]) {
    ctx.beginPath();
    ctx.roundRect(cx + sx * s - s * 0.14, bodyTop + h * 0.36, s * 0.28, h * 0.12, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawButterflyEtch(ctx, cx, cy, _lipY, s, h) {
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sign * s * 0.08, cy - h * 0.28);
    ctx.quadraticCurveTo(cx + sign * s * 0.17, cy - h * 0.41, cx + sign * s * 0.28, cy - h * 0.36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + sign * s * 0.29, cy - h * 0.36, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + sign * s * 0.56, cy - h * 0.16, s * 0.16, s * 0.09, sign * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + sign * s * 0.44, cy + h * 0.28, s * 0.11, s * 0.07, -sign * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHourglassEtch(ctx, cx, _lipY, bodyTop, baseY, s) {
  const capW = s * 0.82;
  ctx.beginPath();
  ctx.roundRect(cx - capW, bodyTop - 6, capW * 2, 10, 5);
  ctx.fill();
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + sign * s * 0.74, bodyTop + 4);
    ctx.lineTo(cx + sign * s * 0.74, baseY);
    ctx.stroke();
  }
}

function drawGlobePedestal(ctx, cx, bodyTop, baseY, s, darkBg) {
  const topY = baseY - s * 0.26;
  const grad = ctx.createLinearGradient(cx - s * 0.65, topY, cx + s * 0.65, baseY);
  grad.addColorStop(0, darkBg ? '#54437a' : '#8d6e63');
  grad.addColorStop(0.45, darkBg ? '#846dc0' : '#c49b6c');
  grad.addColorStop(1, darkBg ? '#3c2e5a' : '#5d4037');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.75)';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.44, topY);
  ctx.lineTo(cx + s * 0.44, topY);
  ctx.lineTo(cx + s * 0.58, baseY);
  ctx.lineTo(cx - s * 0.58, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Subtle crystal snowflakes at upper globe glass
  const scy = (bodyTop + topY) * 0.5;
  for (const [fx, fy] of [[-0.45, -0.25], [0.42, -0.18], [-0.36, 0.14]]) {
    ctx.beginPath();
    ctx.arc(cx + fx * s, scy + fy * s, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = darkBg ? 'rgba(255,255,255,0.45)' : 'rgba(110,175,230,0.45)';
    ctx.fill();
  }
}
