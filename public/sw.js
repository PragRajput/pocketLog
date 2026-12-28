// Pocketlog service worker — minimal, safe caching for an auth'd, data-driven app.
const CACHE = "pocketlog-v3";
const PRECACHE = [
  "/launch.html",
  "/offline.html",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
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
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache auth/API responses (per-user, sensitive).
  if (url.pathname.startsWith("/api")) return;

  // Cache-first for immutable build assets and static icons/fonts.
  if (url.pathname.startsWith("/_next/static") || /\.(png|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) =>
        cached ||
        fetch(request).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
          return res;
        })
      )
    );
    return;
  }

  if (request.mode === "navigate") event.respondWith(openPage(request));
});

// Opening the app shows the saved loading screen at once: iPhones stay black until
// the first reply, however long that takes. That screen then asks for the same page
// again, and since the app is open by then, it goes to the network.
async function openPage(request) {
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (open.length === 0 && !request.referrer) {
    const launch = await caches.match("/launch.html");
    if (launch) return launch;
  }
  return fetch(request).catch(() => caches.match("/offline.html"));
}
