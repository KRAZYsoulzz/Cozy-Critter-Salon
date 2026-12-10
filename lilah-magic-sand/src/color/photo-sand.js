// Photo Sand sampler: 8 built-in procedural illustrated presets, user photo upload, and webcam selfie snap.

export const PHOTO_PRESETS = [
  { id: 'capybara', name: 'Cozy Capybara', icon: '🍊' },
  { id: 'sunset', name: 'Rainbow Sunset', icon: '🌅' },
  { id: 'galaxy', name: 'Starry Galaxy', icon: '🌌' },
  { id: 'macaw', name: 'Tropical Macaw', icon: '🦜' },
  { id: 'reef', name: 'Coral Reef', icon: '🐠' },
  { id: 'unicorn', name: 'Unicorn Sky', icon: '🦄' },
  { id: 'fuji', name: 'Cherry Blossom', icon: '🌸' },
  { id: 'jungle', name: 'Dino Jungle', icon: '🦕' }
];

const SIZE = 256;
let photoCanvas = null;
let photoCtx = null;
let pixelData = null;
let activeDataUrl = '';

function ensureSampler() {
  if (photoCanvas) return;
  photoCanvas = document.createElement('canvas');
  photoCanvas.width = SIZE;
  photoCanvas.height = SIZE;
  photoCtx = photoCanvas.getContext('2d', { willReadFrequently: true });
}

function refreshBuffer() {
  pixelData = photoCtx.getImageData(0, 0, SIZE, SIZE).data;
  activeDataUrl = photoCanvas.toDataURL('image/png');
}

function fillGrad(colors, x0 = 0, y0 = 0, x1 = 0, y1 = SIZE) {
  const g = photoCtx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach(([stop, col]) => g.addColorStop(stop, col));
  photoCtx.fillStyle = g;
  photoCtx.fillRect(0, 0, SIZE, SIZE);
}

function drawCircle(x, y, r, fill) {
  photoCtx.fillStyle = fill;
  photoCtx.beginPath();
  photoCtx.arc(x, y, r, 0, Math.PI * 2);
  photoCtx.fill();
}

function drawCapybara() {
  fillGrad([[0, '#8ecae6'], [0.55, '#ffd6e8'], [1, '#68b0ab']]);
  drawCircle(206, 48, 28, '#ffe066');
  photoCtx.fillStyle = '#48cae4';
  photoCtx.fillRect(0, 175, SIZE, 81);
  photoCtx.fillStyle = '#b07243';
  photoCtx.beginPath();
  photoCtx.ellipse(128, 176, 78, 52, 0, 0, Math.PI * 2);
  photoCtx.fill();
  photoCtx.beginPath();
  photoCtx.ellipse(134, 118, 56, 42, 0, 0, Math.PI * 2);
  photoCtx.fill();
  drawCircle(94, 88, 13, '#8d5524');
  drawCircle(170, 88, 13, '#8d5524');
  drawCircle(134, 66, 20, '#ff9f1c'); // Tangerine on head!
  drawCircle(116, 114, 6, '#1d110c');
  drawCircle(152, 114, 6, '#1d110c');
  photoCtx.fillStyle = '#4a2511';
  photoCtx.beginPath();
  photoCtx.ellipse(134, 132, 14, 9, 0, 0, Math.PI * 2);
  photoCtx.fill();
}

function drawSunset() {
  fillGrad([[0, '#4a154b'], [0.35, '#e63946'], [0.68, '#f77f00'], [1, '#fcbf49']]);
  drawCircle(128, 150, 56, '#fff3b0');
  photoCtx.fillStyle = '#2b1038';
  photoCtx.beginPath();
  photoCtx.moveTo(0, 200);
  photoCtx.lineTo(80, 145);
  photoCtx.lineTo(158, 185);
  photoCtx.lineTo(256, 130);
  photoCtx.lineTo(256, 256);
  photoCtx.lineTo(0, 256);
  photoCtx.fill();
}

function drawGalaxy() {
  fillGrad([[0, '#09041c'], [0.5, '#2b0b4d'], [1, '#0e1d4a']]);
  drawCircle(128, 128, 70, 'rgba(241, 91, 181, 0.45)');
  drawCircle(160, 100, 50, 'rgba(0, 245, 212, 0.35)');
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 73) % 244) + 6;
    const sy = ((i * 139) % 244) + 6;
    drawCircle(sx, sy, (i % 3) + 1, i % 5 === 0 ? '#ffd166' : '#ffffff');
  }
}

function drawMacaw() {
  fillGrad([[0, '#00b4d8'], [0.5, '#52b788'], [1, '#2d6a4f']]);
  drawCircle(128, 122, 66, '#e63946');
  drawCircle(142, 152, 48, '#ffb703');
  drawCircle(156, 186, 44, '#1d3557');
  drawCircle(116, 98, 22, '#ffffff');
  drawCircle(114, 96, 7, '#111111');
  drawCircle(86, 106, 14, '#ffb703');
}

function drawReef() {
  fillGrad([[0, '#48cae4'], [0.55, '#0077b6'], [1, '#023e8a']]);
  drawCircle(128, 128, 48, '#ff7b00');
  photoCtx.fillStyle = '#ffffff';
  photoCtx.fillRect(114, 80, 14, 96);
  drawCircle(60, 220, 42, '#ff5d8f');
  drawCircle(198, 215, 45, '#9b5de5');
  drawCircle(146, 118, 6, '#111111');
}

function drawUnicorn() {
  fillGrad([[0, '#ffafcc'], [0.45, '#cdb4db'], [1, '#a2d2ff']]);
  const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5'];
  cols.forEach((c, idx) => {
    photoCtx.strokeStyle = c;
    photoCtx.lineWidth = 14;
    photoCtx.beginPath();
    photoCtx.arc(128, 215, 115 - idx * 14, Math.PI, 0);
    photoCtx.stroke();
  });
  drawCircle(72, 200, 36, '#ffffff');
  drawCircle(184, 200, 36, '#ffffff');
}

function drawFuji() {
  fillGrad([[0, '#ffd6e0'], [0.6, '#ffe5ec'], [1, '#b8e0d2']]);
  photoCtx.fillStyle = '#4a4e69';
  photoCtx.beginPath();
  photoCtx.moveTo(28, 228);
  photoCtx.lineTo(110, 96);
  photoCtx.lineTo(146, 96);
  photoCtx.lineTo(228, 228);
  photoCtx.fill();
  drawCircle(62, 74, 34, '#ff758f');
  drawCircle(196, 86, 30, '#ff8fa3');
}

function drawJungle() {
  fillGrad([[0, '#caf0f8'], [0.6, '#90e0ef'], [1, '#40916c']]);
  drawCircle(196, 52, 26, '#ffd166');
  photoCtx.fillStyle = '#52b788';
  photoCtx.beginPath();
  photoCtx.ellipse(134, 178, 72, 42, 0, 0, Math.PI * 2);
  photoCtx.fill();
  photoCtx.fillRect(72, 92, 26, 92);
  drawCircle(76, 86, 22, '#52b788');
  drawCircle(68, 82, 5, '#1b4332');
}

const PRESET_DRAWERS = {
  capybara: drawCapybara,
  sunset: drawSunset,
  galaxy: drawGalaxy,
  macaw: drawMacaw,
  reef: drawReef,
  unicorn: drawUnicorn,
  fuji: drawFuji,
  jungle: drawJungle
};

export function selectPhotoPreset(id) {
  ensureSampler();
  const fn = PRESET_DRAWERS[id] || drawCapybara;
  photoCtx.clearRect(0, 0, SIZE, SIZE);
  fn();
  refreshBuffer();
  return activeDataUrl;
}

export function loadPhotoFromImage(imgElement, mirrored = false) {
  ensureSampler();
  photoCtx.save();
  photoCtx.clearRect(0, 0, SIZE, SIZE);
  if (mirrored) {
    photoCtx.translate(SIZE, 0);
    photoCtx.scale(-1, 1);
  }
  photoCtx.drawImage(imgElement, 0, 0, SIZE, SIZE);
  photoCtx.restore();
  refreshBuffer();
  return activeDataUrl;
}

export function loadPhotoFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(loadPhotoFromImage(img, false));
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function getPhotoPreviewUrl() {
  if (!activeDataUrl) selectPhotoPreset('capybara');
  return activeDataUrl;
}

export function samplePhotoColor(normX, normY) {
  if (!pixelData) selectPhotoPreset('capybara');
  const px = Math.max(0, Math.min(SIZE - 1, (normX * SIZE) | 0));
  const py = Math.max(0, Math.min(SIZE - 1, (normY * SIZE) | 0));
  const i = (py * SIZE + px) * 4;
  return [pixelData[i], pixelData[i + 1], pixelData[i + 2]];
}
