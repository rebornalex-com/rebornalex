// ─────────────────────────────────────────────────────────────
//  service-worker.js
//
//  TWO MODES — swap the DEV_MODE flag when ready to ship:
//
//  DEV_MODE = true  (development):
//    Always fetches from the network. No caching.
//    Files update instantly when you save. No cache clearing needed.
//
//  DEV_MODE = false (production):
//    Caches all files on first visit for offline / PWA support.
//    When you publish a new version, bump CACHE_VERSION by 1.
// ─────────────────────────────────────────────────────────────

const DEV_MODE     = false; // Set to true for development, false for production
const CACHE_VERSION = 2;
const CACHE_PREFIX  = `rebornalex-terminal-combat:${self.registration.scope}:`;
const CACHE_NAME    = `${CACHE_PREFIX}v${CACHE_VERSION}`;

const CACHE_FILES = [
  './',
  './index.html',
  './style.css',
  './favicon.ico',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './js/audio.js',
  './js/main.js',
  './js/gameState.js',
  './js/player.js',
  './js/equipment.js',
  './js/enemies.js',
  './js/combat.js',
  './js/events.js',
  './js/shop.js',
  './js/leaderboard.js',
  './js/help.js',
  './js/debug.js',
];

self.addEventListener('install', (event) => {
  if (DEV_MODE) { self.skipWaiting(); return; }
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CACHE_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Only handle this app's own precached files. Prefer current server files.
const OWN_FILES = new Set(CACHE_FILES.map(file => new URL(file, self.registration.scope).href));
self.addEventListener('fetch', (event) => {
  if (DEV_MODE || event.request.method !== 'GET' || !OWN_FILES.has(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(event.request)) || Response.error();
  }));
});
