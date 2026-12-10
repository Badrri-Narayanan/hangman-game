/*
 * Service worker: precaches the whole app so it runs offline, then serves
 * files stale-while-revalidate, so a deploy reaches players on their next visit
 * without them ever waiting on the network. Bump VERSION when the file list changes.
 */
const VERSION = "v2.0.0";
const CACHE = `hangman-${VERSION}`;

const ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/styles.css",
  "vendor/phaser.min.js",
  "js/i18n.js",
  "js/words/en.js",
  "js/words/de.js",
  "js/round.js",
  "js/audio.js",
  "js/storage.js",
  "js/achievements.js",
  "js/scene.js",
  "js/main.js",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("hangman-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || (request.mode === "navigate" ? cache.match("index.html") : Response.error()));
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network;
    })
  );
});
