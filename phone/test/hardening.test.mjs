// Hardening tests for SPEC-2 worker wiring. Uses makeEnv from ./helpers.mjs.
// Mirrors the waEnv/post/run helper style from wa.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/worker.js';
import { waSignature, validWaSignature, parseWaPayload, _resetSeen } from '../src/wa.js';
import { makeEnv } from './helpers.mjs';
import { SlidingLimit, MessageSession } from '../src/messaging.js';
import { memorySink, setLogSink } from '../src/log.js';

const SECRET = 'test_app_secret_not_real';
const VERIFY = 'test_verify_token_not_real';
const TOKEN = 'test_wa_token_not_real';
const PNID = '100000000000001';
const HOST = 'https://voiceless-phone.example.workers.dev';

function graph() {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, auth: init.headers.authorization, body: JSON.parse(init.body) });
    return new Response('{}', { status: 200 });
  };
  return { calls, fetchImpl, sent: () => calls.filter(c => c.body.type === 'text').map(c => c.body.text.body) };
}
function waEnv(extra = {}) {
  const g = graph();
  const env = makeEnv({
    WA_VERIFY_TOKEN: VERIFY, WA_APP_SECRET: SECRET, WA_TOKEN: TOKEN, WA_PHONE_NUMBER_ID: PNID,
    FETCH_IMPL: g.fetchImpl, SLEEP_IMPL: async () => {}, ...extra
  });
  return { env, g };
}
function post(obj, { secret = SECRET, sig } = {}) {
  const raw = JSON.stringify(obj);
  const headers = { 'content-type': 'application/json' };
  if (sig !== null) headers['x-hub-signature-256'] = sig || 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
  return new Request(HOST + '/wa/webhook', { method: 'POST', headers, body: raw });
}
async function run(env, req) {
  const pending = [];
  const r = await worker.fetch(req, env, { waitUntil: p => pending.push(p) });
  await Promise.all(pending);
  return r;
}
const textMsg = (id, body, from = '919900000009') => ({ from, id, timestamp: '1', type: 'text', text: { body } });
const payload = (messages, extra = {}) => ({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: PNID }, ...extra, messages } }] }] });

// --- SlidingLimit snapshot/restore ---
test('SlidingLimit snapshot/restore preserves hits', () => {
  const lim = new SlidingLimit(5, 1000);
  lim.take(); lim.take(); lim.take();
  const snap = lim.snapshot();
  assert.equal(snap.length, 3);
  const lim2 = new SlidingLimit(5, 1000);
  lim2.restore(snap);
  assert.equal(lim2.take(), true);
  assert.equal(lim2.take(), true);
  assert.equal(lim2.take(), false); // 3 + 2 = 5, max reached
});
test('SlidingLimit restore tolerates null/garbage', () => {
  const lim = new SlidingLimit(3, 1000);
  lim.restore(null);
  lim.restore('not an array');
  lim.restore([1, 'x', NaN, Infinity, 2]);
  assert.equal(lim.hits.length, 2);
});

// --- MessageSession snapshot/restore ---
test('MessageSession snapshot/restore preserves rate-limit state', () => {
  const sess = new MessageSession({ data: null, llm: null });
  sess.short.take(); sess.short.take(); sess.day.take();
  const snap = sess.snapshot();
  assert.equal(snap.short.length, 2);
  assert.equal(snap.day.length, 1);
  const sess2 = new MessageSession({ data: null, llm: null });
  sess2.restore(snap);
  // short has max 15, so 2 restored + several takes still under limit
  assert.equal(sess2.short.take(), true);
  assert.equal(sess2.short.take(), true);
  assert.equal(sess2.day.take(), true); // day max 80, 1 restored + 1 = 2, under limit
});
test('MessageSession restore tolerates null/garbage', () => {
  const sess = new MessageSession({ data: null, llm: null });
  sess.restore(null);
  sess.restore({ short: 'garbage', day: [1, 'x'] });
  assert.equal(sess.short.take(), true);
});

// --- Unsupported types via MessageSession.handle ---
test('handle unsupported audio returns unsupportedAudio key + menu', async () => {
  const sess = new MessageSession({ data: null, llm: null });
  const reply = await sess.handle({ body: '', numMedia: 1, mediaType: 'audio/ogg', unsupported: 'audio', defaultLang: 'kn', maxReply: 4000 }, {});
  assert.ok(reply.length > 0, 'should return a reply');
  assert.ok(/(menu|ಮೆನು|\(1\.|1\.)/.test(reply), 'should include menu: ' + reply);
});
test('handle unsupported location returns unsupportedLocation key + menu', async () => {
  const sess = new MessageSession({ data: null, llm: null });
  const reply = await sess.handle({ body: '', numMedia: 1, mediaType: 'location', unsupported: 'location', defaultLang: 'en', maxReply: 4000 }, {});
  assert.ok(reply.length > 0, 'should return a reply');
  assert.ok(/menu|Reply with a number|\(1\.|1\./.test(reply), 'should include menu: ' + reply);
});
test('handle unsupported image returns unsupportedMedia key + menu', async () => {
  const sess = new MessageSession({ data: null, llm: null });
  const reply = await sess.handle({ body: '', numMedia: 1, mediaType: 'image/jpeg', unsupported: 'image', defaultLang: 'hi', maxReply: 4000 }, {});
  assert.ok(reply.length > 0, 'should return a reply');
  assert.ok(/menu|मेनू|नंबर लिखकर|\(1\.|1\./.test(reply), 'should include menu: ' + reply);
});

// --- quietAfterLimit via MessageSession.handle ---
test('handle quietAfterLimit: first limit returns notice, later ones return null', async () => {
  const sess = new MessageSession({ data: null, llm: null, now: () => 1000 });
  for (let i = 0; i < 15; i++) assert.equal(sess.short.take(), true);
  assert.equal(sess.short.take(), false);
  const first = await sess.handle({ body: 'hi', quietAfterLimit: true, defaultLang: 'kn' }, {});
  assert.ok(first !== null && first.length > 0, 'first limit should return notice');
  const second = await sess.handle({ body: 'hi', quietAfterLimit: true, defaultLang: 'kn' }, {});
  assert.equal(second, null, 'subsequent limited with quietAfterLimit should return null');
  const sess3 = new MessageSession({ data: null, llm: null, now: () => 1000 });
  const third = await sess3.handle({ body: 'hi', quietAfterLimit: true, defaultLang: 'kn' }, {});
  assert.ok(third !== null, 'different sender should not be limited');
});

// --- Privacy: logs contain no secrets or full numbers ---
test('processWa logs contain no full phone number, token, or message body', async () => {
  _resetSeen();
  const { lines, sink } = memorySink();
  setLogSink(sink);
  const { env, g } = waEnv();
  const fetchImpl = async () => new Response('{}', { status: 200 });
  const mod = await import('../src/wa.js');
  await mod.processWa(payload([textMsg('priv-1', 'private incoming body')]), env, async () => 'private outgoing body', { fetchImpl });
  setLogSink(null);
  const output = lines.join('\n');
  assert.ok(!output.includes('919900000009'), 'full sender number must not appear');
  assert.ok(!output.includes(TOKEN), 'token must not appear');
  assert.ok(!output.includes('private incoming body'), 'incoming body must not appear');
  assert.ok(!output.includes('private outgoing body'), 'outgoing body must not appear');
});

// --- /health includes new keys ---
test('/health includes wa_ready, limits, graph_version, dedupe', async () => {
  const { env } = waEnv();
  const h = await (await worker.fetch(new Request(HOST + '/health'), env, {})).json();
  assert.equal(h.wa_ready, true);
  assert.deepEqual(h.limits, { per_10_min: 15, per_day: 80 });
  assert.equal(h.graph_version, 'v21.0');
  assert.equal(h.dedupe, 'durable-object');
  const raw = JSON.stringify(h);
  assert.ok(!raw.includes(SECRET));
  assert.ok(!raw.includes(VERIFY));
  assert.ok(!raw.includes(TOKEN));
});
