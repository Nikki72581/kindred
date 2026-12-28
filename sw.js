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
const VERSION = 'v29';
const CACHE = `kindred-${VERSION}`;
const CORE = [
  '/', '/index.html', '/move-home.js?v=29', '/shared.css?v=29', '/style.css?v=29',
  '/shared.js?v=29', '/words.js?v=29', '/library.js?v=29', '/pictures.js?v=29', '/picture-art.js?v=29', '/core.js?v=29', '/rewards.js?v=29', '/saves.js?v=29', '/looks.js?v=29',
  '/art.js?v=29', '/layout.js?v=29', '/fx.js?v=29', '/sound.js?v=29', '/game.js?v=29', '/menu.js?v=29', '/menu.css?v=29', '/more-games.js?v=29', '/more-games.css?v=29', '/pwa.js?v=29',
  '/fonts/ManropeVariable.ttf', '/fonts/CabinCondensed-SemiBold.woff2', '/manifest.webmanifest', '/favicon.svg',
  '/assets/classic/back-light.webp', '/assets/classic/back-dark.webp', '/assets/classic/frame-light.webp', '/assets/classic/frame-dark.webp', '/assets/classic/flower-1.webp', '/assets/classic/flower-2.webp', '/assets/classic/flower-3.webp',
  '/assets/cabin/back-light.webp', '/assets/cabin/back-dark.webp', '/assets/cabin/frame-light.webp', '/assets/cabin/frame-dark.webp', '/assets/cabin/boards.webp', '/assets/cabin/leaf-1.webp', '/assets/cabin/leaf-2.webp', '/assets/cabin/leaf-3.webp', '/assets/cabin/maple-shadow.webp',
  '/assets/garden/back-light.webp', '/assets/garden/back-dark.webp', '/assets/garden/frame-light.webp', '/assets/garden/frame-dark.webp', '/assets/garden/felt.webp', '/assets/shared/paper.webp',
  '/assets/garden/shade-left.webp', '/assets/garden/shade-right.webp', '/assets/garden/daisy.webp', '/assets/garden/daisy-2.webp', '/assets/garden/leaf.webp', '/assets/garden/vine-low.webp',
  '/assets/candy/back-dark.webp', '/assets/candy/back-light.webp', '/assets/candy/frame-dark.webp', '/assets/candy/frame-light.webp', '/assets/candy/icing.webp', '/assets/candy/sprinkle-1.webp', '/assets/candy/sprinkle-2.webp', '/assets/candy/sprinkle-3.webp', '/assets/candy/sweet.webp', '/assets/candy/swirl.webp', '/assets/candy/treats.webp',
  '/assets/winter/back-dark.webp', '/assets/winter/back-light.webp', '/assets/winter/drift-light.webp', '/assets/winter/drift-dark.webp', '/assets/winter/flake-1.webp', '/assets/winter/flake-2.webp', '/assets/winter/flake-3.webp', '/assets/winter/frame-dark.webp', '/assets/winter/frame-light.webp', '/assets/winter/pond.webp', '/assets/winter/snowflakes.webp',
  '/assets/zen/back-dark.webp', '/assets/zen/back-light.webp', '/assets/zen/bamboo-shadow.webp', '/assets/zen/frame-dark.webp', '/assets/zen/frame-light.webp', '/assets/zen/lotus-1.webp', '/assets/zen/lotus-2.webp', '/assets/zen/lotus-3.webp', '/assets/zen/rake.webp', '/assets/zen/ripples.webp', '/assets/zen/rock.webp', '/assets/zen/sand.webp',
  '/assets/neon/back-dark.webp', '/assets/neon/back-light.webp', '/assets/neon/frame-dark.webp', '/assets/neon/frame-light.webp', '/assets/neon/glass.webp', '/assets/neon/star-1.webp', '/assets/neon/star-2.webp', '/assets/neon/star-3.webp',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/icons/icon-round-512.png', '/icons/icon.webp', '/icons/favicon.png', '/icons/games/cozy-hill.webp',
  '/icons/games/untangle.webp', '/icons/games/sandfall.webp', '/icons/games/pour.webp', '/icons/games/spheresweeper.webp',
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
