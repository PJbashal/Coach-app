/**
 * Plates service worker — makes the app installable and fully offline.
 *
 * Strategy, chosen to avoid the classic PWA trap of users being stranded on
 * a stale version:
 *   - HTML document      → network-first (fresh app on every online launch,
 *                          cached copy when offline)
 *   - same-origin assets → cache-first (icons, manifest: they change only
 *                          when the cache version bumps)
 *   - CDN assets         → cache-first (Nunito, canvas-confetti, ZXing —
 *                          versioned URLs, so caching is safe and gives us
 *                          true offline rendering)
 *   - everything else    → not intercepted. API calls (Anthropic, Open Food
 *                          Facts, USDA, the Strava worker) must always hit
 *                          the network and are allowed to fail offline; the
 *                          app already degrades gracefully when they do.
 *
 * Bump CACHE when shipping a release to evict the old asset set.
 */
const CACHE = "sherfit-v2";

// The app shell — everything needed to boot with no network at all.
const SHELL = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "sherfit/sheru/sheru-neutral.svg",
  "sherfit/sheru/sheru-proud.svg",
  "sherfit/sheru/sheru-hyped.svg",
  "sherfit/sheru/sheru-disappointed.svg",
];

// CDN origins worth keeping offline copies of.
const CDN_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net", "unpkg.com"];

self.addEventListener("install", (event) => {
  // Cache the shell, but never let one failed asset abort the install.
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isCDN = CDN_HOSTS.includes(url.hostname);
  if (!sameOrigin && !isCDN) return; // API traffic — leave it alone.

  // Navigations / the HTML itself: network-first.
  if (req.mode === "navigate" || (sameOrigin && url.pathname.endsWith(".html"))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("index.html") || caches.match(".")))
    );
    return;
  }

  // Assets: cache-first, filling the cache on first successful fetch.
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        // Opaque (cross-origin, no-CORS) responses are still worth storing —
        // they render fine even though we can't inspect them.
        if (res && (res.ok || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
