// Service Worker — 《正義：一場思辨之旅》3D知識星球 PWA 離線快取引擎
// 採用相對路徑以完美相容 GitHub Pages 子目錄 (https://<user>.github.io/<repo>/) 與根網域

const CACHE_VERSION = 'justice-3d-planet-v1.2.0';
const APP_SHELL_CACHE = `${CACHE_VERSION}-shell`;
const CDN_RUNTIME_CACHE = `${CACHE_VERSION}-cdn`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/planet-ui.css',
  './js/chapters-data.js',
  './js/sound-engine.js',
  './js/scene-3d.js',
  './js/app.js',
  './js/pwa.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png'
];

const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== APP_SHELL_CACHE && key !== CDN_RUNTIME_CACHE)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 第三方 CDN 資源（Three.js、Tone.js、Google Fonts）：Cache-First + 背景更新
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(CDN_RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
    return;
  }

  // 同源專案靜態資源：Stale-While-Revalidate，離線時導航自動回退 index.html
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(APP_SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => {
            if (request.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return cached;
          });

        return cached || networkPromise;
      })
    );
  }
});
