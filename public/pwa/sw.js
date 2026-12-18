/* El Búnker Tools — Service Worker (root scope)
 * Estrategias:
 *  - Navegación y código (HTML/JS/CSS/JSON): network-first con fallback a caché.
 *  - Assets estáticos (imágenes/fuentes): stale-while-revalidate.
 *  - /api/*: solo red, nunca caché.
 */
'use strict';

const CACHE_NAME = 'el-bunker-tools-v2';
const OFFLINE_URL = '/pwa/offline.html';
const PRECACHE_URLS = [
  '/manifest.webmanifest',
  '/pwa/offline.html',
  '/pwa/icons/icon-512.png',
  '/pwa/icons/icon-192.png',
  '/favicon.ico',
];

const CODE_EXT = /\.(?:js|mjs|css|json|webmanifest|html?)$/i;
const STATIC_EXT = /\.(?:woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico)$/i;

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

  const sameOrigin = url.origin === self.location.origin;
  const isNavigate = request.mode === 'navigate';
  const isCode = sameOrigin && CODE_EXT.test(url.pathname);

  // HTML y código: network-first para que los deploys se vean al instante.
  if (isNavigate || isCode) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => {
            if (cached) return cached;
            if (isNavigate) return caches.match(OFFLINE_URL).then((off) => off || Response.error());
            return Response.error();
          })
        )
    );
    return;
  }

  // Imágenes/fuentes: stale-while-revalidate.
  if (!sameOrigin || !STATIC_EXT.test(url.pathname)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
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
