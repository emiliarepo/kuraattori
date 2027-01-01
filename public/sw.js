/// <reference lib="webworker" />

const CACHE_NAME = "kuraattori-v3";
const worker = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (globalThis)
);
const OFFLINE_URL = "/offline";
const STATIC_URLS = [
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

worker.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_URLS)),
  );
  worker.skipWaiting();
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("kuraattori-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => worker.clients.claim()),
  );
});

worker.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== worker.location.origin ||
    url.pathname.startsWith("/api/auth/") ||
    url.pathname.startsWith("/api/trpc")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    STATIC_URLS.includes(url.pathname)
  ) {
    event.respondWith(cacheFirstAsset(request));
  }
});

worker.addEventListener("push", (event) => {
  const { title, body, url } = event.data?.json() ?? {};
  event.waitUntil(
    worker.registration.showNotification(title ?? "Kuraattori", {
      body,
      icon: "/icon-192.png",
      lang: "fi",
      data: { url: url ?? "/" },
    }),
  );
});

worker.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url ?? "/",
    worker.location.origin,
  ).href;
  event.waitUntil(
    worker.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) => client.url === url);
        if (open) return open.focus();
        return worker.clients.openWindow(url);
      }),
  );
});

/** @param {Request} request */
async function networkFirstPage(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);
    if (response.ok && new URL(request.url).pathname === "/my/interested") {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;

    return offlineResponse();
  }
}

/** @param {Request} request */
async function cacheFirstAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

function offlineResponse() {
  return new Response(
    '<!doctype html><html lang="fi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#2332e8"><title>Ei verkkoyhteyttä · Kuraattori</title><style>html{color-scheme:light dark}body{margin:0;background:#fff8d9;color:#2332e8;font:16px/1.5 system-ui,sans-serif}main{max-width:48rem;margin:0 auto;padding:4rem 1.25rem}p{color:#373747}h1{font:900 2.5rem/1.05 system-ui,sans-serif}@media(prefers-color-scheme:dark){body{background:#121326;color:#fff8d9}p{color:#c9cada}}</style><main><p>Kuraattori</p><h1>Ei verkkoyhteyttä</h1><p>Tarkista yhteys ja yritä uudelleen.</p></main></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
