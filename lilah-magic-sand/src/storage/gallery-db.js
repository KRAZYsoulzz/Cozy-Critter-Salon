// IndexedDB persistence for Lilah's Sand Art Museum, Corked Bottle Trophy Shelf, and Timelapse frames.

const DB_NAME = 'lilah_magic_sand_db_v1';
const DB_VER = 1;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('artworks')) {
        db.createObjectStore('artworks', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('bottles')) {
        db.createObjectStore('bottles', { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function runTx(storeName, mode, opFn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = opFn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveArtwork(entry) {
  const record = {
    createdAt: Date.now(),
    title: entry.title || 'Magic Sand Art',
    artist: entry.artist || 'Lilah',
    pngUrl: entry.pngUrl,
    timelapse: (entry.timelapse || []).slice(0, 24),
    gridData: entry.gridData || null
  };
  return runTx('artworks', 'readwrite', (s) => s.add(record));
}

export async function listArtworks() {
  const items = await runTx('artworks', 'readonly', (s) => s.getAll());
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteArtwork(id) {
  return runTx('artworks', 'readwrite', (s) => s.delete(id));
}

export async function saveBottle(entry) {
  const record = {
    createdAt: Date.now(),
    bottleId: entry.bottleId,
    customer: entry.customer || 'Free Design',
    stars: entry.stars || 3,
    pngUrl: entry.pngUrl
  };
  return runTx('bottles', 'readwrite', (s) => s.add(record));
}

export async function listBottles() {
  const items = await runTx('bottles', 'readonly', (s) => s.getAll());
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export function triggerPngDownload(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
