// Service Worker: speichert die App-Dateien auf dem iPad, damit sie ohne Internet startet.
// Nach einer Änderung an den Dateien die Versionsnummer erhöhen (z. B. v2), damit das iPad die neue Version lädt.
const CACHE = 'pace-pizza-v14';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'print.js',
  'qrcode.js',
  'fonts/anton-400.woff2',
  'fonts/pacifico-400.woff2',
  'fonts/dm-sans-400.woff2',
  'fonts/dm-sans-700.woff2',
  'fonts/dm-sans-400-italic.woff2',
  'fonts/dm-mono-500.woff2',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Zuerst aus dem Speicher, nur falls nötig aus dem Netz – so läuft die App stabil offline.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(hit =>
      hit || fetch(event.request).catch(() =>
        event.request.mode === 'navigate' ? caches.match('index.html') : Response.error()
      )
    )
  );
});
