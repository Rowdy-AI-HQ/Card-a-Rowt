// Card-a-Rowt mobile/PWA service worker: caches the app shell so the
// mobile version opens offline (deck + labeled local fallback still work).
const CACHE = 'card-a-rowt-v0.3.0';
const SHELL = ['/', '/?platform=mobile', '/public/index.html', '/public/manifest.webmanifest', '/src/app.js', '/src/api-client.js', '/src/chat.js', '/src/deck.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Never cache API chat/card calls: AI answers must be live or labeled local.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match('/')))
  );
});
