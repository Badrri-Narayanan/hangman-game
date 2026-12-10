/*
 * Service worker: precaches the whole app so it runs offline.
 *
 * Every script and stylesheet is loaded as "<file>?v=<VERSION>" (see
 * index.html), so each release has its own URLs and an old file can never be
 * mixed into a new page. The page itself is fetched network-first so online
 * players always get the latest release. Every network request here bypasses
 * the browser's HTTP cache: GitHub Pages sends max-age=600, and a stale copy
 * from that cache could otherwise be saved as part of a newer release.
 *
 * Releasing: bump VERSION here and the ?v= values in index.html together
 * (tests/rules.test.js checks they match).
 */
const VERSION = "2.0.1";
const CACHE = `hangman-v${VERSION}`;

const PAGES = ["./", "index.html"];
const STATIC = ["manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"];
const VERSIONED = [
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
  "js/main.js"
].map((path) => `${path}?v=${VERSION}`);

const fresh = (url) => new Request(url, { cache: "no-cache" });

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...PAGES, ...STATIC, ...VERSIONED].map(fresh)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const stale = (await caches.keys()).filter((key) => key.startsWith("hangman-") && key !== CACHE);
      await Promise.all(stale.map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) cache.put("index.html", response.clone());
    return response;
  } catch (err) {
    return (await cache.match("index.html")) || Response.error();
  }
}

/** Versioned URLs never change content, so a cached copy is always correct. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(fresh(request.url));
  if (response.ok) cache.put(request, response.clone());
  return response;
}
