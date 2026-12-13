const CACHE_NAME = 'one-door-v4';
const ASSETS = [
  './',
  './index.html',
  './offline-urgent.html',
  './manifest.webmanifest',
  './assets/door-icon.svg',
  './css/tokens.css',
  './css/app.css',
  './src/app.js',
  './src/config/rules.config.js',
  './src/locales/index.js',
  './src/locales/en.js',
  './src/locales/hi.js',
  './src/locales/hinglish.js',
  './src/core/ruleEngine.js',
  './src/core/storage.js',
  './src/core/capacityService.js',
  './src/core/caseService.js',
  './src/core/identityService.js',
  './src/core/notificationService.js',
  './src/core/checkinConfig.js',
  './src/ui/components.js',
  './src/screens/landing.js',
  './src/screens/guide.js',
  './src/screens/login.js',
  './src/screens/checkin.js',
  './src/screens/plan.js',
  './src/screens/summary.js',
  './src/screens/confirm.js',
  './src/screens/studentWorkspace.js',
  './src/screens/urgentSheet.js',
  './src/screens/staffWorkspace.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => null)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && event.request.url.startsWith(self.location.origin)) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('./offline-urgent.html');
        }
        return Response.error();
      })
  );
});
