// Service Worker simple: solo cachea el shell estático.
// NO intercepta /api/ para evitar errores "Failed to fetch".
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Si la petición es a /api/, NO la interceptamos: que vaya directo a la red.
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Para el resto (archivos estáticos), intentamos red y si falla, caché.
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
