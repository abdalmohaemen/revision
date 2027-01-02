/**
 * sw.js — Service Worker لتطبيق «مراجعة» (v12-split)
 * - Network-First لجميع ملفات التطبيق على نفس النطاق (منع تداخل النسخ القديمة مع الجديدة نهائياً)
 * - Cache-First لخطوط Google Fonts الخارجية مع عمل أوفلاين 100%
 */
const CACHE_NAME = 'murajaa-shell-v127';
const V = '127';
const CORE_ASSETS = [
  './',
  './index.html',
  `./manifest.json?v=${V}`,
  `./assets/css/tokens.css?v=${V}`,
  `./assets/css/base.css?v=${V}`,
  `./assets/css/animations.css?v=${V}`,
  `./assets/css/components.css?v=${V}`,
  `./assets/css/print.css?v=${V}`,
  `./assets/js/config.js?v=${V}`,
  `./assets/js/crypto.js?v=${V}`,
  `./assets/js/storage.js?v=${V}`,
  `./assets/js/auth.js?v=${V}`,
  `./assets/js/spiritualData.js?v=${V}`,
  `./assets/js/hashtags.js?v=${V}`,
  `./assets/js/sessionTimer.js?v=${V}`,
  `./assets/js/analytics.js?v=${V}`,
  `./assets/js/githubSync.js?v=${V}`,
  `./assets/js/pdfExport.js?v=${V}`,
  `./assets/js/ui.js?v=${V}`,
  `./assets/js/platformKernel.js?v=${V}`,
  `./assets/js/app.js?v=${V}`,
  `./platforms/dhunub.platform.js?v=${V}`,
  `./platforms/shukr.platform.js?v=${V}`,
  `./platforms/basira.platform.js?v=${V}`,
  `./platforms/goals2027.platform.js?v=${V}`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.hostname === 'api.github.com') return;

  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((hit) => {
            if (hit) return hit;
            if (req.mode === 'navigate') return caches.match('./index.html', { ignoreSearch: true });
            return new Response('', { status: 504 });
          })
        )
    );
    return;
  }

  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
