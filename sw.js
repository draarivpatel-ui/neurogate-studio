const CACHE_VERSION = 'neurogate-v4';
const CACHE_PREFIX = 'neurogate-';
const APP_SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'favicon.svg',
  'src/biophysics.js',
  'src/neuroai.js',
  'src/plot_a11y.js',
  'src/action_feedback.js',
  'src/settings_schema.js',
  'src/settings_store.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
        .map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response.ok) return response;
        const copy = response.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
        return response;
      });
    })
  );
});
