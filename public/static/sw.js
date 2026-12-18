/**
 * SellerHub Offline PWA Service Worker (sw.js)
 * Implements Cache-First caching for static shell/assets,
 * and Network-First caching with offline fallback for APIs.
 */

const CACHE_NAME = 'sellerhub-cache-v11';
const PUBLIC_API_PREFIXES = ['/api/themes', '/api/stores', '/api/store/', '/api/geo', '/api/free-resources'];
const STATIC_ASSETS = [
  '/',
  '/seller',
  '/seller/orders',
  '/seller/customers',
  '/seller/catalog',
  '/seller/typography',
  '/seller/themes',
  '/static/platform_theme.css',
  '/static/platform_theme.js',
  '/static/universal_translator.js',
  '/static/master_common.js',
  '/static/seller_settings_hub.js',
  '/static/visual_editor.js',
  '/static/ai_store_builder.js',
  '/static/offline_storage.js',
  '/static/sync_engine.js',
  '/static/sellerhub-logo.svg',
  '/static/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Pre-caching offline application shell');
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[ServiceWorker] Pre-caching partial warning:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip caching non-GET requests or chrome extensions
  if (event.request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // 0. Admin console: always network-only (never served stale from cache)
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 1. Static Assets (CSS, JS, Fonts, SVGs): Network-First for /static/ (avoids stale deploys), Cache-First for CDN fonts
  if (url.pathname.startsWith('/static/')) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
          }
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  if (
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('cdn.tailwindcss.com')
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 2. Public API Requests: Network-First with Cache Fallback
  const isPublicApi = PUBLIC_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
  if (url.pathname.startsWith('/api/') && isPublicApi) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const cacheControl = response.headers.get('cache-control') || '';
          if (response.status === 200 && !/no-store|private/i.test(cacheControl)) {
            const respClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, respClone));
          }
          return response;
        })
        .catch(async () => {
          console.log('[ServiceWorker] Offline detected, attempting cache lookup for API:', url.pathname);
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return new Response(JSON.stringify({
            success: false,
            offline: true,
            error: 'You are currently offline. Changes are saved locally and will sync when reconnected.'
          }), {
            headers: { 'Content-Type': 'application/json' },
            status: 503
          });
        })
    );
    return;
  }

  // 3. Private API Requests: Network-Only, Never Cached
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(JSON.stringify({
          success: false,
          offline: true,
          error: 'You are currently offline. Changes are saved locally and will sync when reconnected.'
        }), {
          headers: { 'Content-Type': 'application/json' },
          status: 503
        });
      })
    );
    return;
  }

  // 3. Navigation / HTML pages: Network-First with Offline Page fallback
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      return caches.match('/seller') || new Response('Offline - SellerHub', { status: 503 });
    })
  );
});

