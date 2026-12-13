const CACHE = 'homekeep-shell-v1';
const SHELL = ['./index.html', './Index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
  const u = new URL(event.request.url);
  if (event.request.method !== 'GET' || u.origin !== self.location.origin) return;
  // Cache only the static app shell. API responses and private household data are never cached.
  event.respondWith(fetch(event.request).then(response => { if (response.ok && (u.pathname.endsWith('/Index.html') || u.pathname.endsWith('/manifest.json') || u.pathname.endsWith('/sw.js') || u.pathname.endsWith('/icon-192.png') || u.pathname.endsWith('/icon-512.png'))) { const copy=response.clone(); caches.open(CACHE).then(c=>c.put(event.request,copy)); } return response; }).catch(() => caches.match(event.request).then(r => r || caches.match('./Index.html'))));
});
