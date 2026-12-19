/* RAHMANÉ service worker — makes the site installable as an app on
   Android Chrome (⋮ → Install app) and keeps it opening fast.

   DEPLOY LAYOUT for the live site (rahmané.com / GitHub repo root):
     sw.js                              <- THIS file, at the SITE ROOT
                                           (next to index.html and CNAME);
                                           a service worker can only
                                           control pages at or below its
                                           own folder, so assets/sw.js
                                           alone can never install.
     assets/manifest.webmanifest        <- linked from index.html by its
                                           full https:// URL on purpose:
                                           the single-file export inlines
                                           relative asset links as data:
                                           URIs, and Chrome refuses to
                                           install from a data: manifest
                                           ("This app cannot be installed"
                                           + Create shortcut only). Never
                                           let the deployed <link
                                           rel="manifest"> become data:.
     assets/icon-192.png                <- black serif R on white
     assets/icon-512.png
     assets/icon-maskable-512.png
     assets/apple-touch-icon.png
     assets/favicon-32.png
     assets/favicon.ico                 <- also copy to repo root as
                                           favicon.ico if possible

   Freshness rule: pages are network-first, so customers always get
   the latest catalogue when online; the cache is only a fallback.
   Images/fonts are stale-while-revalidate for a fast repeat open. */
var CACHE = "rahmane-v3";
var PRECACHE = [
  "./",
  "assets/manifest.webmanifest?v=3",
  "assets/icon-192.png?v=3",
  "assets/icon-512.png?v=3",
  "assets/icon-maskable-512.png?v=3",
  "assets/apple-touch-icon.png?v=3",
  "assets/favicon-32.png?v=3"
];

self.addEventListener("install", function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* Cache each file on its own so one missing file can never
         block the service worker (and with it, installability). */
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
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
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  /* Page loads: network first (always the newest catalogue),
     cached copy only when offline. */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok && (url.pathname === "/" ||
            /\/index\.html$/.test(url.pathname))) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put("./", copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match("./").then(function (hit) {
          return hit || caches.match(req);
        });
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
          caches.open(CACHE).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || refresh;
    })
  );
});
