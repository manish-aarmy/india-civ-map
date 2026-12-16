// Visit beacon: off by default, sends only a fixed page key, respects DNT/GPC/under-18/offline, stores nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../visits.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../visits-config.js', import.meta.url), 'utf8');

function run(C, { nav = {}, store = {}, host = 'map.voiceless.in', path = '/', lang = 'en', counterEl = null } = {}) {
  const calls = { beacon: [], fetch: [], scripts: [] };
  const storage = { ...store };
  const listeners = {};
  const document = {
    readyState: 'complete', prerendering: false, documentElement: { lang, hasAttribute: () => false },
    querySelector: sel => (sel === '[data-visits-counter]' ? counterEl : null),
    createElement: () => ({ setAttribute() { }, }), head: { appendChild: s => calls.scripts.push(s) },
  };
  const window = {
    VOICELESS_VISITS: C, doNotTrack: undefined,
    navigator: { doNotTrack: '0', sendBeacon: (u, b) => { calls.beacon.push({ u, b }); return true; }, ...nav },
    localStorage: { getItem: k => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = v; } },
    addEventListener: (e, f) => { listeners[e] = f; },
  };
  window.window = window;
  const ctx = { window, document, navigator: window.navigator, location: { hostname: host, pathname: path }, localStorage: window.localStorage,
    Blob: class { constructor(parts, o) { this.text = parts.join(''); this.type = o && o.type; } },
    fetch: (u, o) => { calls.fetch.push({ u, o }); return Promise.resolve({ json: async () => ({ visits_this_month: 42 }) }); }, JSON };
  vm.runInNewContext(src, ctx);
  return { calls, storage };
}
const ON = { enabled: true, endpoint: 'https://voiceless-visits.example.workers.dev', publicCounter: false, cloudflareAnalytics: false, cloudflareToken: '' };

test('config ships with everything off and an empty token', () => {
  const w = {}; vm.runInNewContext(cfg, { window: w });
  assert.deepEqual({ ...w.VOICELESS_VISITS }, { enabled: false, endpoint: '', publicCounter: false, cloudflareAnalytics: false, cloudflareToken: '' });
});
test('disabled: nothing is sent', () => {
  assert.equal(run({ ...ON, enabled: false }).calls.beacon.length, 0);
  assert.equal(run({ ...ON, endpoint: '' }).calls.beacon.length, 0);
});
test('enabled: one beacon with only the page key', async () => {
  const { calls } = run(ON);
  assert.equal(calls.beacon.length, 1);
  assert.equal(calls.beacon[0].u, 'https://voiceless-visits.example.workers.dev/hit');
  assert.deepEqual(JSON.parse(await calls.beacon[0].b.text), { p: 'map-home' });
});
test('page keys for each site area', async () => {
  const key = async o => JSON.parse(await run(ON, o).calls.beacon[0].b.text).p;
  assert.equal(await key({ host: 'voiceless.in', path: '/' }), 'voiceless-home');
  assert.equal(await key({ path: '/home/' }), 'map-voice-home');
  assert.equal(await key({ path: '/chat/' }), 'map-chat');
  assert.equal(await key({ path: '/d/1/10.html' }), 'map-home');
  assert.equal(await key({ path: '/privacy/' }), 'map-other');
});
test('DNT, GPC, under-18 and offline mode are not counted', () => {
  assert.equal(run(ON, { nav: { doNotTrack: '1' } }).calls.beacon.length, 0);
  assert.equal(run(ON, { nav: { globalPrivacyControl: true } }).calls.beacon.length, 0);
  assert.equal(run(ON, { store: { 'vh-under18': '1' } }).calls.beacon.length, 0);
  assert.equal(run(ON, { store: { 'vh-mode': 'offline' } }).calls.beacon.length, 0);
});
test('beacon writes no storage and uses no cookies or ids', () => {
  const { storage } = run(ON);
  assert.deepEqual(storage, {});
  assert.doesNotMatch(src, /document\.cookie|sessionStorage\.setItem|localStorage\.setItem|Math\.random|crypto\./);
});
test('public counter is off by default and says visits, not people helped', async () => {
  const el = { textContent: '', hidden: true };
  run(ON, { counterEl: el });
  assert.equal(el.hidden, true);
  run({ ...ON, publicCounter: true }, { counterEl: el });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(el.textContent, '42 visits this month');
  assert.doesNotMatch(src, /people helped/);
});
test('Cloudflare Web Analytics loads only when switched on with a token', () => {
  assert.equal(run({ ...ON, cloudflareAnalytics: true }).calls.scripts.length, 0);
  assert.equal(run({ ...ON, cloudflareToken: 'abc' }).calls.scripts.length, 0);
  assert.equal(run({ ...ON, cloudflareAnalytics: true, cloudflareToken: 'abc' }).calls.scripts.length, 1);
  assert.equal(run({ ...ON, cloudflareAnalytics: true, cloudflareToken: 'abc' }, { nav: { globalPrivacyControl: true } }).calls.scripts.length, 0);
});
