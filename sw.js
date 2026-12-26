// RxCheck Service Worker
// Offline-first: caches all app resources on install.

const CACHE_SCOPE = 'rxcheck-';
const CACHE_NAME = 'rxcheck-v4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './src/ui/styles.css',
  './src/ui/app.js',
  './src/ui/overview.js',
  './src/data/medications.js',
  './src/data/presets.js',
  './src/engine/interactions.js',
  './src/engine/scheduler.js',
];

// Install: cache app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

// Activate: clean up old RxCheck caches only
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_SCOPE) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: serve from active RxCheck cache, fall back to network
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.ok) {
            cache.put(event.request, response.clone());
          }
          return response;
        }).catch(() => {
          if (event.request.mode === 'navigate') {
            return cache.match('./index.html');
          }
        });
      })
    )
  );
});
