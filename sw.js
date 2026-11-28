self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  // Permite que la app responda a peticiones de red
  e.respondWith(fetch(e.request));
});
