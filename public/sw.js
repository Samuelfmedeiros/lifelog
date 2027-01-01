const CACHE = 'lifelog-v3'
const STATIC_CACHE = 'lifelog-static-v3'

// Assets pré-cacheados na instalação — tudo que é estático e muda pouco
const PRECACHE = [
  '/',
  '/en/',
  '/manifest.json',
  '/favicon.svg',
]

// Cache-First: arquivos estáticos com hash
// Network-First: páginas HTML e capas (capa pode trocar na mesma URL)
self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => {
      return cache.addAll(PRECACHE).catch(() => {
        console.warn('[SW] Precache partial failure')
      })
    })
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(k => k !== CACHE && k !== STATIC_CACHE)
          .map(k => caches.delete(k))
      )
    })
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  const isPage = request.mode === 'navigate'
  const isCover = url.pathname.startsWith('/covers/')
  const isAsset = !isPage && !isCover && (
    url.pathname.match(/\.(css|js|mjs|woff2?|ttf|svg|png|webp|jpg|ico)$/) ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/patterns/') ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/favicon.svg'
  )

  if (isAsset) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone()
            caches.open(STATIC_CACHE).then(cache => cache.put(request, clone))
          }
          return response
        })
      })
    )
  } else if (isPage || isCover) {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const clone = response.clone()
          caches.open(CACHE).then(cache => cache.put(request, clone))
        }
        return response
      }).catch(() => {
        return caches.match(request).then(cached => {
          if (cached) return cached
          return caches.match('/')
        })
      })
    )
  }
})
