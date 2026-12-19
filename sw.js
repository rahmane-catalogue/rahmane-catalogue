/* RAHMANÉ service worker — makes the site installable as an app and
   keeps it opening fast. IMPORTANT for the live site (rahmané.com /
   GitHub repo): this file must sit at the SITE ROOT as "sw.js"
   (next to index.html and CNAME), because a service worker can only
   control pages at or below its own folder. The manifest and icons
   stay in assets/ (assets/manifest.webmanifest, assets/icon-*.png,
   assets/apple-touch-icon.png) — upload that assets folder as-is.

   Freshness rule: pages are network-first, so customers always get
   the latest catalogue when online; the cache is only a fallback.
   Images/fonts are stale-while-revalidate for a fast repeat open. */
var CACHE = "rahmane-v1";

self.addEventListener("install", function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll([
        "./",
        "assets/manifest.webmanifest",
        "assets/icon-192.png",
        "assets/icon-512.png",
        "assets/apple-touch-icon.png"
      ]).catch(function () { /* never block install on a missing file */ });
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  /* Page loads: network first (always the newest catalogue),
     cached copy only when offline. */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./", copy); });
        return res;
      }).catch(function () {
        return caches.match("./");
      })
    );
    return;
  }

  /* Images, fonts, manifest: serve from cache instantly, refresh
     quietly in the background. */
  var cacheable =
    url.origin === self.location.origin ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";
  if (!cacheable) return;
  event.respondWith(
    caches.match(req).then(function (hit) {
      var refresh = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || refresh;
    })
  );
});
