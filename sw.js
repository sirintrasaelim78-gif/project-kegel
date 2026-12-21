// Only static resources are cached. Never store training records here.
const version = 'project-kegel-shell-1'
const assets = [
  './',
  './index.html',
  './website/main.css',
  './website/main.js',
  './website/ring.js',
  './website/icons.js',
  './website/icon.svg',
  './website/manifest.webmanifest',
  './website/icon-192.png',
  './website/icon-512.png',
  './website/records.css',
  './website/records.js',
  './website/lab.css',
  './website/lab.js',
  './simulation/model.mjs',
  './visualization/anatomy.js',
  './paper/',
  './paper/paper.css',
]
const urls = new Set(assets.map((path) => new URL(path, self.registration.scope).href))
self.addEventListener('install', (e) => e.waitUntil(caches.open(version).then((c) => c.addAll(assets))))
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('project-kegel-shell-') && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !urls.has(e.request.url)) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(version)
      try {
        const response = await fetch(e.request)
        if (response.ok) await cache.put(e.request, response.clone())
        return response
      } catch {
        return (await cache.match(e.request)) || Response.error()
      }
    })(),
  )
})
