const prefix = 'phrase-sprint-demo:' + self.registration.scope + ':';
const cacheName = prefix + 'v3';
const files = [
  './', './index.html', './style.css', './app.js', './engine.js', './cartridge.json',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (request.mode === 'navigate') {
      try {
        return await fetch(request);
      } catch {
        return await cache.match('./index.html');
      }
    }
    return await cache.match(request) || fetch(request);
  })());
});
