const CACHE_VERSION = 'neurogate-v10';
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
  'src/settings_store.js',
  'src/dose_response.js',
  'src/sim_hash.js'
];
const APP_SHELL_PATHS = new Set(
  APP_SHELL.map((path) => new URL(path, self.registration.scope).pathname)
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate') {
    // Navigations keep working offline for any query string: serve the cached shell
    // ignoring the search, and fall back to the cached index.html when offline.
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(event.request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).catch(() =>
            cache.match('index.html').then((fallback) => fallback || Response.error())
          );
        })
      )
    );
    return;
  }
  // Only same-origin app shell files are intercepted; every other GET uses the network directly.
  if (url.origin !== self.location.origin || !APP_SHELL_PATHS.has(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (!response.ok) return response;
          const copy = response.clone();
          return cache.put(event.request, copy).then(() => response);
        });
      })
    )
  );
});
