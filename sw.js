/* Kindred service worker: makes the game load and play offline.
 *
 * How updates work: the page itself is fetched from the network first, so a
 * new deploy shows up on the next launch whenever you're online. Everything
 * else (scripts, styles, icons, fonts) is served from the cache straight
 * away and quietly refreshed in the background, so it's fast and current.
 * Bump VERSION to force every file to be fetched fresh.
 *
 * RELEASES: index.html loads the scripts and styles with a ?v= number.
 * Raise that number (here and in index.html) whenever those files change, so
 * a new page can never run with an old cached script.
 */
const VERSION = 'v21';
const CACHE = `kindred-${VERSION}`;
const CORE = [
  '/', '/index.html', '/move-home.js?v=21', '/web-limit.js?v=21', '/web-limit.css?v=21', '/badges/app-store.svg', '/badges/google-play.png', '/shared.css?v=21', '/style.css?v=21',
  '/shared.js?v=21', '/words.js?v=21', '/library.js?v=21', '/pictures.js?v=21', '/picture-art.js?v=21', '/core.js?v=21', '/rewards.js?v=21', '/saves.js?v=21', '/looks.js?v=21',
  '/art.js?v=21', '/layout.js?v=21', '/fx.js?v=21', '/sound.js?v=21', '/game.js?v=21', '/more-games.js?v=21', '/more-games.css?v=21', '/pwa.js?v=21',
  '/fonts/ManropeVariable.ttf', '/fonts/CabinCondensed-SemiBold.woff2', '/manifest.webmanifest', '/favicon.svg',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/icons/icon.svg',
  '/icons/games/untangle.svg', '/icons/games/sandfall.svg', '/icons/games/pour.svg', '/icons/games/spheresweeper.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return;
  if (sameOrigin && url.pathname === '/app-region.json') return; // where the player is now (web-limit.js): never an old answer

  // The page: network first, fall back to the cached copy when offline.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('/index.html', fresh.clone());
        return fresh;
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/'));
      }
    })());
    return;
  }

  // Everything else: answer from the cache, refresh it in the background.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const refresh = fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    return cached || refresh;
  })());
});
