const CACHE_NAME = "sandbox-rpg-shell-v2";
const APP_SHELL = [
  "./",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icon-192.png",
  "./icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("sandbox-rpg-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML/navigation must be network-first so a deployment is not trapped
  // behind an old cached index.html after the app has been updated.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put("./", copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("./")) || Response.error()),
    );
    return;
  }

  // Cache only static assets. Return a cached copy immediately while
  // refreshing it in the background; never intercept API/auth/PvP traffic.
  if (!["script", "style", "image", "font"].includes(request.destination)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok) event.waitUntil(cache.put(request, response.clone()));
        return response;
      });
      if (cached) {
        event.waitUntil(network.catch(() => undefined));
        return cached;
      }
      return network;
    }),
  );
});
