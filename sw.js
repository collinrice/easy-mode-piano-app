// Precache everything so the app works offline. Change VERSION on each release.
const VERSION = 'v3';
const CACHE = `easy-mode-piano-${VERSION}`;
const FILES = [
  './', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/audio.js', 'js/keys.js', 'js/listen.js', 'js/songs.js', 'js/sparkle.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'samples/a3.mp3', 'samples/c4.mp3', 'samples/ds4.mp3', 'samples/fs4.mp3', 'samples/a4.mp3',
  'samples/c5.mp3', 'samples/ds5.mp3', 'samples/fs5.mp3', 'samples/a5.mp3',
];

self.addEventListener('install', (event) => {
  // "reload" skips the HTTP cache, so a release never mixes old and new files.
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names
      .filter((n) => n.startsWith('easy-mode-piano-') && n !== CACHE)
      .map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return hit || fetch(request);
  }));
});
