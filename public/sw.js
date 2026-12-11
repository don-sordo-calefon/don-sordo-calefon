const CACHE = 'donsordo-v3'
const SHELL = [
  '/',
  '/instalar/',
  '/index.html',
  '/cliente',
  '/manifest.webmanifest',
  '/brand/don-sordo-logo.png',
  '/brand/don-sordo-character-cutout.png',
  '/brand/icon-face-192.png',
  '/brand/icon-face-512.png',
  '/brand/icon-ds-192.png',
  '/brand/icon-ds-512.png',
  '/pwa-192.png',
  '/pwa-512.png',
  '/pwa-maskable.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(CACHE)
          return (await cache.match(request))
            || (url.pathname === '/' ? await cache.match('/instalar/') : null)
            || await cache.match('/cliente')
            || await cache.match('/index.html')
            || await cache.match('/')
        }),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok && url.pathname.startsWith('/assets/')) {
        const copy = response.clone()
        caches.open(CACHE).then((cache) => cache.put(request, copy))
      }
      return response
    })),
  )
})
