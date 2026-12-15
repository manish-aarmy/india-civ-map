// Voiceless home service worker: works on 2G and offline after the first visit.
// Network first (so updates show at once), falling back to the saved copy. Only GET requests; nothing is sent anywhere.
// ?base= is where the site's data and civic-tools live ("..", or https://map.voiceless.in on voiceless.in).
const VERSION = 'vh-6';
const BASE = new URL(location).searchParams.get('base') || '..';
const B = BASE.replace(/\/$/, '');
const C = (new URL(location).searchParams.get('code') || BASE).replace(/\/$/, ''); // where civic-tools/ lives
const SHELL = ['./', 'index.html', 'home.css', 'app.js', 'chats.js', 'commands.js', 'store.js', 'backup.js', 'memory.js', 'langs.js', 'tiles.js', 'engine.js', 'voice.js', 'geo.js', 'topics.js', 'strings/en.js', 'strings/hi.js', 'manifest.webmanifest', 'privacy.html'];
const CODE = ['data.js', 'agent.js', 'llm.js', 'offline.js', 'tools.js', 'guards.js', 'i18n.js', 'helpline-tools.js', 'helpline-resolve.js'].map(f => `${C}/civic-tools/src/${f}`);
const DATA = [...CODE, ...['api/v1/districts.json', 'api/v1/states.json', 'api/v1/meta.json', 'data/schemes.json', 'data/act.json'].map(p => `${B}/${p}`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(SHELL);
    await Promise.all(DATA.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => { }))); // best effort
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vh-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const dataOrigin = new URL(B + '/', self.registration.scope).origin;
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin && u.origin !== dataOrigin) return; // AI providers, voice, other sites: never cached
  if (u.pathname.endsWith('/sw.js')) return;
  e.respondWith(fetch(req).then(r => {
    if (r.ok && (r.type === 'basic' || r.type === 'cors')) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
