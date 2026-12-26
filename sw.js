// Mode hors ligne : tout est copié sur le téléphone à la première ouverture.
// À chaque modification de l'appli, augmenter VERSION.
const VERSION = 21;
const CACHE = `coinche-v${VERSION}`;
const FICHIERS = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/animations.js', 'js/calcul.js', 'js/config.js', 'js/figures.js', 'js/stockage.js',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(
        noms.filter((n) => n.startsWith('coinche-') && n !== CACHE).map((n) => caches.delete(n)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE)
      .then((c) => c.match(e.request, { ignoreSearch: true }))
      .then((copie) => copie || fetch(e.request)),
  );
});
