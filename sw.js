// ============================================================================
// Cozy Critter Salon & Spa (2D) - Offline PWA Service Worker (sw.js)
// ============================================================================
const CACHE_NAME = 'cozy-critter-2d-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './polish.css',
  './mobile.css',
  './portrait2d.css',
  './vendor/fonts/Fredoka.ttf',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './src/polish.js',
  './src/decor.js',
  './src/spark.js', './src/spark2.js', './src/thumbs.js',
  './manifest.json',
  './favicon.svg',
  './favicon.ico',
  './vendor/three.module.js',
  './vendor/three.core.js',
  './vendor/jsm/geometries/RoundedBoxGeometry.js',
  './vendor/jsm/utils/BufferGeometryUtils.js',
  './src/gfx.js',
  './src/icons.js',
  './src/itemicons.js',
  './src/save.js',
  './src/shop-data.js',
  './src/audio.js',
  './src/voice.js',
  './src/world.js',
  './src/collide.js',
  './src/flat/app2d.js', './src/flat/engine.js', './src/flat/world2d.js', './src/flat/rooms.js', './src/flat/art.js', './src/flat/props.js',
  './src/flat/collide2d.js', './src/flat/avatar.js', './src/flat/pets2d.js', './src/flat/activity2d.js', './src/flat/modes2d.js', './src/flat/upgrades2d.js',
  './src/ui.js',
  './audio/voice/lines.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first: bypass cache on localhost or capy 3D assets so edits show immediately!
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.pathname.includes('/capy/')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then(res => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});


