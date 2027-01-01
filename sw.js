/**
 * sw.js — Service Worker للعمل الكامل بدون إنترنت (v9)
 * - استراتيجية Network-First لصفحة التنقل (index.html) لظهور تحديثات GitHub Pages فوراً من أول فتح
 * - استراتيجية Stale-While-Revalidate للأصول الثابتة والخطوط للسرعة والعمل الأوفلاين 100%
 */
const CACHE_NAME = 'al-murajaa-shell-v13';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/css/tokens.css',
  './assets/css/base.css',
  './assets/css/animations.css',
  './assets/css/components.css',
  './assets/css/print.css',
  './assets/js/config.js',
  './assets/js/crypto.js',
  './assets/js/storage.js',
  './assets/js/auth.js',
  './assets/js/spiritualData.js',
  './assets/js/hashtags.js',
  './assets/js/sessionTimer.js',
  './assets/js/analytics.js',
  './assets/js/githubSync.js',
  './assets/js/pdfExport.js',
  './assets/js/ui.js',
  './assets/js/platformKernel.js',
  './assets/js/app.js',
  './platforms/dhunub.platform.js',
  './platforms/shukr.platform.js',
  './platforms/basira.platform.js',
  './platforms/goals2027.platform.js',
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

  // صفحة الدخول الرئيسية والتنقل: Network-First لضمان وصول التحديثات فوراً مع تراجع أوفلاين فوري
  if (url.origin === self.location.origin && (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // الأصول المحلية والخطوط: Stale-While-Revalidate
  if (
    url.origin === self.location.origin ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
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
