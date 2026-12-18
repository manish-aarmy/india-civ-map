/* My District service worker (v4.3.1-0d961172f7). AI-built and AI-developed: mistakes are possible. Not an official Government of India product.
   What it does: keeps a copy of this site's own files on your device so the map, the RTI writer, the scheme finder and districts you
   opened before work offline. It stores nothing about you and sends nothing anywhere; it never touches other sites (street-map tiles
   and government links are not cached).
   Freshness: every request goes to the network first; the saved copy is used only when the network fails or is very slow.
   Officer names keep their 30-day limit: the page checks each name's "checked" date against your device's clock, saved copy or not. */
"use strict";
const BUILD = "v4.3.1-0d961172f7";
const SHELL_CACHE = "md-shell-" + BUILD, DATA_CACHE = "md-data-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "v4.js", "v41.js", "i18n.js", "data/core.js", "data/local-names.js", "data/geo.json", "data/schemes.json", "data/act.json", "data/scorecard.json", "vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "favicon.svg", "manifest.webmanifest", "icon-192.png", "i18n/bn.json", "i18n/en.json", "i18n/hi.json", "i18n/kn.json", "i18n/mr.json", "i18n/ta.json", "i18n/te.json"];
const SLOW_MS = 6000;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("md-shell-") && k !== SHELL_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function fromCache(req) {
  return caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true }));
}
function networkFirst(req, isNav) {
  return fromCache(req).then(cached => new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done) { done = true; resolve(r); } };
    const t = cached ? setTimeout(() => finish(cached), SLOW_MS) : null;
    (isNav ? fetch(req) : fetch(req, { cache: "no-cache" })).then(res => {
      if (res && res.ok && res.type === "basic") {
        const copy = res.clone(); const u = new URL(req.url);
        const shell = SHELL.some(s => u.pathname === "/" + s.replace(/^\.\//, "")) || u.pathname === "/";
        caches.open(shell ? SHELL_CACHE : DATA_CACHE).then(c => c.put(req, copy)).catch(() => { });
      }
      clearTimeout(t); finish(res);
    }).catch(() => {
      clearTimeout(t);
      if (cached) return finish(cached);
      if (isNav) {
        const m = new URL(req.url).pathname.match(/^\/d\/(\d+)\/?/);
        if (m) return finish(Response.redirect("/#district=" + m[1], 302));
        return caches.match("./", { ignoreSearch: true }).then(r => finish(r || offlinePage()));
      }
      finish(new Response("offline", { status: 503, statusText: "Offline", headers: { "Content-Type": "text/plain" } }));
    });
  }));
}
function offlinePage() {
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><body style="font:16px system-ui;background:#141a22;color:#ece6d6;padding:20px"><h1>You are offline</h1><p>This page has not been saved on this device yet. <a style="color:#e8bd55" href="/">Open the map</a>.</p><p><b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product.</p>', { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  if (u.pathname.endsWith("/sw.js")) return;
  e.respondWith(networkFirst(req, req.mode === "navigate"));
});
