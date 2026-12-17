/* El Búnker Tools — Service Worker (root scope)
 * Estrategias:
 *  - Precache de assets base (manifest, iconos, favicon)
 *  - Navegación: network-first con fallback a /pwa/offline.html
 *  - Assets estáticos same-origin: stale-while-revalidate
 *  - /api/*: solo red, sin caché
 */
'use strict';

const CACHE_NAME = 'el-bunker-tools-v1';
const OFFLINE_URL = '/pwa/offline.html';

const PRECACHE_URLS = [
  '/manifest.webmanifest',
  '/pwa/icons/icon-512.png',
  '/pwa/icons/icon-192.png',
  '/favicon.ico',
];

const STATIC_EXT = /\.(?:js|css|woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {
        /* No bloquear la instalación si un asset del precache falla */
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API: solo red, nunca caché
  if (url.pathname.startsWith('/api/')) return;

  // Navegaciones: network-first con fallback offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((cached) => cached || caches.match('/'))
      )
    );
    return;
  }

  // Assets estáticos same-origin: stale-while-revalidate
  const sameOrigin = url.origin === self.location.origin;
  const isStatic = STATIC_EXT.test(url.pathname);

  if (!sameOrigin || !isStatic) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});