const CACHE_NAME = 'nova-tools-v2.8-brand-20261204-v5';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg?v=nova-brand-20261204-v5',
  '/favicon-16x16.png?v=nova-brand-20261204-v5',
  '/favicon-32x32.png?v=nova-brand-20261204-v5',
  '/favicon-48x48.png?v=nova-brand-20261204-v5',
  '/favicon-96x96.png?v=nova-brand-20261204-v5',
  '/favicon.ico?v=nova-brand-20261204-v5',
  '/apple-touch-icon.png?v=nova-brand-20261204-v5',
  '/pwa-192x192.png?v=nova-brand-20261204-v5',
  '/pwa-512x512.png?v=nova-brand-20261204-v5',
  '/nova-brand.svg?v=nova-brand-20261204-v5',
  '/og-image.png?v=nova-brand-20261204-v5',
  '/robots.txt'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle GET requests from the same origin
  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Navigation requests: Network-first, fallback to cache, then root index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const root = await caches.match('/index.html');
        return root || Response.error();
      })
    );
    return;
  }

  // Static assets (CSS, JS, images, fonts): Cache-first with network fallback
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        // Refresh cache in background
        fetch(req).then((response) => {
          if (response && response.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(req, response));
          }
        }).catch(() => {});
        return cached;
      }
      return fetch(req).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return response;
      });
    })
  );
});
