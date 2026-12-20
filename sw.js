const CACHE = "vienna-plate-v6";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./artwork.js",
  "./app.js",
  "./manifest.json",
  "./apple-touch-icon.png",
  "./apple-touch-icon-512.png",
  "./icon-192.png",
  "./icon-512.png",
  "./favicon-32.png",
  "./vienna-countdown-widget.js",
  "./fonts/CormorantGaramond-normal.woff2",
  "./fonts/CormorantGaramond-italic.woff2",
  "./fonts/JetBrainsMono-normal.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("vienna-plate-") && key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
