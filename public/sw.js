const cacheName = "klip-shell-v1";
const root = new URL("/", self.location.origin).href;
const offline = new URL("/offline.html", self.location.origin).href;
const staticPath = "/_next/static/";

function assetUrl(href) {
  const url = new URL(href, root);
  return url.origin === self.location.origin && url.pathname.startsWith(staticPath) ? url.href : null;
}

async function cacheShell(response) {
  const cache = await caches.open(cacheName);
  const html = await response.clone().text();
  const assets = new Set();
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    const url = assetUrl(match[1]);
    if (url) assets.add(url);
  }
  await Promise.all([...assets].map(async url => {
    if (!await cache.match(url)) await cache.add(url);
  }));
  await cache.put(root, response);
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.add(offline);
    const response = await fetch(root, { cache: "reload", credentials: "omit" });
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) throw new Error("Missing app shell");
    await cacheShell(response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("klip-shell-") && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function offlinePage(url) {
  const cache = await caches.open(cacheName);
  return (url.pathname === "/" ? await cache.match(root) : undefined)
    ?? await cache.match(offline)
    ?? new Response("Klip is offline.", { status: 503 });
}

async function staticAsset(request) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    const network = fetch(request);
    if (url.href === root) {
      event.waitUntil(network.then(response => {
        if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
          return cacheShell(response.clone());
        }
      }).catch(() => {}));
    }
    event.respondWith(network.catch(() => offlinePage(url)));
  } else if (url.pathname.startsWith(staticPath)) {
    event.respondWith(staticAsset(request));
  }
});
