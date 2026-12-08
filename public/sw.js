// Service worker Tablée : fonctionnement hors ligne.
// Les deux valeurs ci-dessous sont remplacées au build (voir vite.config.ts) : tous les fichiers du site
// sont mis en cache dès la première visite, donc l'appli marche hors connexion sans second chargement.
const VERSION = '__VERSION__'
const CACHE = 'tablee-' + VERSION
const PRECACHE = '__PRECACHE__'.split('|').filter(Boolean)
const SHELL = PRECACHE.length ? PRECACHE : ['./', './index.html', './manifest.json']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tablee-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return

  // Pages : réseau d'abord (version à jour), sinon la coquille en cache.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)) }
        return res
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    )
    return
  }

  // Fichiers (JS/CSS hachés, icônes, JSON) : cache d'abord, jamais de page HTML à la place d'un script.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
      return res
    }))
  )
})
