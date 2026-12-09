// Offline support.
// The network is tried first, so a new monthly tariff shows up as soon as it
// is published. The saved copy is used when there is no connection, or when
// the connection takes longer than a few seconds.

const CACHE = 'addadi-v1';
const WAIT_MS = 4000;

const CORE = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/app.js',
  'js/calc.js',
  'js/dom.js',
  'js/i18n.js',
  'js/store.js',
  'data/tariffs.json',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'fonts/plex-arabic-400.woff2',
  'fonts/plex-arabic-600.woff2',
  'fonts/plex-arabic-700.woff2',
  'fonts/plex-latin-400.woff2',
  'fonts/plex-latin-600.woff2',
  'fonts/plex-latin-700.woff2',
  'fonts/kufi-arabic-600.woff2',
  'fonts/kufi-latin-600.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true }).then((hit) => {
    if (hit) return hit;
    return request.mode === 'navigate' ? caches.match('index.html') : undefined;
  });
}

function networkFirst(request) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (response) => {
      if (done || !response) return;
      done = true;
      resolve(response);
    };

    // A slow connection: answer from the saved copy, and let the download
    // carry on so the copy is fresh next time.
    const timer = setTimeout(() => fromCache(request).then(finish), WAIT_MS);

    fetch(request)
      .then((response) => {
        clearTimeout(timer);
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        finish(response);
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache(request).then((hit) => finish(hit || Response.error()));
      });
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(request));
});
