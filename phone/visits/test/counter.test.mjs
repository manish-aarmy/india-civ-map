import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { checkHit, summarize, istDay, PAGES, KEEP_DAYS, VisitCounter } from '../counter.js';

const O = 'https://map.voiceless.in';
const ok = extra => ({ method: 'POST', origin: O, body: JSON.stringify({ p: 'map-home' }), ...extra });

test('valid hit from our sites is counted', () => {
  assert.deepEqual(checkHit(ok()), { ok: true, status: 204, page: 'map-home' });
  assert.equal(checkHit(ok({ origin: 'https://voiceless.in' })).ok, true);
});
test('DNT and GPC are not counted', () => {
  assert.equal(checkHit(ok({ dnt: '1' })).ok, false);
  assert.equal(checkHit(ok({ gpc: '1' })).ok, false);
});
test('bots, previews, other origins, unknown pages, non-POST are not counted', () => {
  assert.equal(checkHit(ok({ ua: 'Googlebot/2.1' })).ok, false);
  assert.equal(checkHit(ok({ ua: 'curl/8.0' })).ok, false);
  assert.equal(checkHit(ok({ secPurpose: 'prefetch' })).ok, false);
  assert.equal(checkHit(ok({ origin: 'https://evil.example' })).status, 403);
  assert.equal(checkHit(ok({ body: JSON.stringify({ p: 'someone' }) })).ok, false);
  assert.equal(checkHit(ok({ body: 'not json' })).ok, false);
  assert.equal(checkHit(ok({ method: 'GET' })).status, 405);
});
test('extra personal fields in the body are ignored', () => {
  const c = checkHit(ok({ body: JSON.stringify({ p: 'map-home', ip: '1.2.3.4', ua: 'x', id: 'abc' }) }));
  assert.deepEqual(c, { ok: true, status: 204, page: 'map-home' });
});
test('storage schema holds only day, page, count', () => {
  const src = readFileSync(new URL('../counter.js', import.meta.url), 'utf8');
  const a = src.indexOf('CREATE TABLE IF NOT EXISTS hits ('); const m = a < 0 ? null : [0, src.slice(a + 33, src.indexOf(")');", a))];
  assert.ok(m);
  assert.equal(m[1].replace(/\s+/g, ' ').trim(), 'day TEXT NOT NULL, page TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, page)');
  assert.doesNotMatch(src, /storage\.(put|get)\(/);
  assert.doesNotMatch(src, /(INSERT|UPDATE)[^;]*(ip|user_agent|ua|referer|cookie)/i);
});
test('summarize: totals, this month, last 30 days, per page', () => {
  const rows = [
    { day: '2026-12-17', page: 'map-home', n: 3 }, { day: '2026-12-01', page: 'voiceless-home', n: 2 },
    { day: '2026-11-30', page: 'map-home', n: 5 }, { day: '2026-10-01', page: 'map-chat', n: 1 },
  ];
  const s = summarize(rows, '2026-12-17');
  assert.equal(s.visits_total, 11); assert.equal(s.visits_this_month, 5); assert.equal(s.visits_last_30_days, 10);
  assert.deepEqual(s.by_page, { 'map-home': 8, 'voiceless-home': 2, 'map-chat': 1 });
  assert.equal(s.this_month_by_page['voiceless-home'], 2);
});
test('IST day boundary and retention setting', () => {
  assert.equal(istDay(Date.parse('2026-12-16T19:00:00Z')), '2026-12-17');
  assert.equal(KEEP_DAYS, 400);
  assert.equal(PAGES.length, 5);
  assert.equal(typeof VisitCounter, 'function');
});

// End-to-end with an in-memory fake of the Durable Object binding.
function fakeEnv() {
  const counts = new Map();
  const obj = { async fetch(u) {
    const url = new URL(u);
    if (url.pathname === '/inc') { const k = istDay() + '|' + url.searchParams.get('p'); counts.set(k, (counts.get(k) || 0) + 1); return new Response(null, { status: 204 }); }
    return Response.json([...counts].map(([k, n]) => { const [day, page] = k.split('|'); return { day, page, n }; }));
  } };
  return { VISITS: { idFromName: () => 'x', get: () => obj } };
}
test('worker: POST /hit then GET /stats', async () => {
  const env = fakeEnv();
  const hit = (body, headers = {}) => worker.fetch(new Request('https://v/hit', { method: 'POST', body, headers: { origin: O, ...headers } }), env, null);
  assert.equal((await hit(JSON.stringify({ p: 'map-home' }))).status, 204);
  assert.equal((await hit(JSON.stringify({ p: 'voiceless-home' }), { origin: 'https://voiceless.in' })).status, 204);
  assert.equal((await hit(JSON.stringify({ p: 'map-home' }), { dnt: '1' })).status, 204);
  assert.equal((await hit(JSON.stringify({ p: 'map-home' }), { origin: 'https://evil.example' })).status, 403);
  const r = await worker.fetch(new Request('https://v/stats'), env, null);
  const s = await r.json();
  assert.equal(s.visits_total, 2);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.equal((await worker.fetch(new Request('https://v/nope'), env, null)).status, 404);
});
