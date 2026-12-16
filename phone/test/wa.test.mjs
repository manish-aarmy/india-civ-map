import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/worker.js';
import { waSignature, validWaSignature, parseWaPayload, verifyHandshake, _resetSeen } from '../src/wa.js';
import { makeEnv } from './helpers.mjs';

const SECRET = 'test_app_secret_not_real', VERIFY = 'test_verify_token_not_real', TOKEN = 'test_wa_token_not_real', PNID = '100000000000001';
const HOST = 'https://voiceless-phone.example.workers.dev';

const payload = (messages, extra = {}) => ({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: PNID }, contacts: [{ profile: { name: 'T' }, wa_id: '919900000009' }], ...extra, messages } }] }] });
const textMsg = (id, body, from = '919900000009') => ({ from, id, timestamp: '1', type: 'text', text: { body } });

/** A mocked Graph API: records every call. */
function graph() {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, auth: init.headers.authorization, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
  return { calls, fetchImpl, sent: () => calls.filter(c => c.body.type === 'text').map(c => c.body.text.body), reads: () => calls.filter(c => c.body.status === 'read') };
}
function waEnv(extra = {}) { const g = graph(); const env = makeEnv({ WA_VERIFY_TOKEN: VERIFY, WA_APP_SECRET: SECRET, WA_TOKEN: TOKEN, WA_PHONE_NUMBER_ID: PNID, FETCH_IMPL: g.fetchImpl, ...extra }); return { env, g }; }
function post(obj, { secret = SECRET, sig } = {}) {
  const raw = JSON.stringify(obj);
  const headers = { 'content-type': 'application/json' };
  if (sig !== null) headers['x-hub-signature-256'] = sig || 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
  return new Request(HOST + '/wa/webhook', { method: 'POST', headers, body: raw });
}
/** Runs the Worker the way Cloudflare does: respond first, then finish the waitUntil work. */
async function run(env, req) { const pending = []; const r = await worker.fetch(req, env, { waitUntil: p => pending.push(p) }); await Promise.all(pending); return r; }
const hs = (q, env) => worker.fetch(new Request(HOST + '/wa/webhook?' + new URLSearchParams(q)), env, {});

test('GET handshake: right token returns the challenge as plain text, wrong or missing is 403', async () => {
  const { env } = waEnv();
  const ok = await hs({ 'hub.mode': 'subscribe', 'hub.verify_token': VERIFY, 'hub.challenge': '1158201444' }, env);
  assert.equal(ok.status, 200); assert.equal(await ok.text(), '1158201444'); assert.match(ok.headers.get('content-type'), /text\/plain/);
  assert.equal((await hs({ 'hub.mode': 'subscribe', 'hub.verify_token': 'nope', 'hub.challenge': '1' }, env)).status, 403);
  assert.equal((await hs({ 'hub.mode': 'unsubscribe', 'hub.verify_token': VERIFY, 'hub.challenge': '1' }, env)).status, 403);
  assert.equal((await hs({ 'hub.mode': 'subscribe', 'hub.challenge': '1' }, env)).status, 403);
  // no verify token configured: never verifies, even for an empty token
  assert.equal((await hs({ 'hub.mode': 'subscribe', 'hub.verify_token': '', 'hub.challenge': '1' }, waEnv({ WA_VERIFY_TOKEN: '' }).env)).status, 403);
  assert.equal(await verifyHandshake(HOST + '/wa/webhook?hub.mode=subscribe&hub.verify_token=x&hub.challenge=7', {}), null);
});

test('X-Hub-Signature-256: matches an independent HMAC-SHA256, rejects tampering and a wrong secret', async () => {
  const raw = JSON.stringify(payload([textMsg('wamid.A', 'hi')]));
  const expected = 'sha256=' + createHmac('sha256', SECRET).update(raw).digest('hex');
  assert.equal(await waSignature(SECRET, raw), expected);
  assert.ok(await validWaSignature(SECRET, expected, raw));
  assert.ok(await validWaSignature(SECRET, expected.toUpperCase().replace('SHA256=', 'sha256='), raw));
  assert.equal(await validWaSignature(SECRET, expected, raw + ' '), false);
  assert.equal(await validWaSignature('other', expected, raw), false);
  assert.equal(await validWaSignature(SECRET, '', raw), false);
  assert.equal(await validWaSignature(SECRET, expected.slice(0, -2) + '00', raw), false);
});

test('POST with a bad or missing signature: 403, nothing sent', async () => {
  const { env, g } = waEnv();
  const p = payload([textMsg('wamid.B1', 'menu')]);
  assert.equal((await run(env, post(p, { sig: 'sha256=' + '0'.repeat(64) }))).status, 403);
  assert.equal((await run(env, post(p, { secret: 'wrong' }))).status, 403);
  assert.equal((await run(env, post(p, { sig: null }))).status, 403);
  assert.equal(g.calls.length, 0);
});

test('POST without WA_APP_SECRET: refused before reading the body or sending to Graph', async () => {
  _resetSeen();
  const { env, g } = waEnv({ WA_APP_SECRET: '' });
  const h = await (await worker.fetch(new Request(HOST + '/health'), env, {})).json();
  assert.equal(h.wa_signature_check, 'not_configured'); assert.equal(h.wa_app_secret_set, false);

  const request = post(payload([textMsg('wamid.C1', 'menu')]), { sig: null });
  request.text = async () => { assert.fail('the body must not be read without WA_APP_SECRET'); };
  const r = await run(env, request);
  assert.equal(r.status, 500);
  assert.equal(await r.text(), 'WhatsApp signature secret not configured');
  assert.equal(g.calls.length, 0);
});

test('sample payload: marked read, answered through Graph with the Bearer token, notice included, Kannada by default', async () => {
  _resetSeen();
  const { env, g } = waEnv();
  const r = await run(env, post(payload([textMsg('wamid.D1', '👍')])));
  assert.equal(r.status, 200); assert.equal(await r.text(), 'ok');
  assert.equal(g.reads().length, 1); assert.equal(g.reads()[0].body.message_id, 'wamid.D1');
  const sent = g.calls.filter(c => c.body.type === 'text');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, `https://graph.facebook.com/v21.0/${PNID}/messages`);
  assert.equal(sent[0].auth, `Bearer ${TOKEN}`);
  assert.equal(sent[0].body.messaging_product, 'whatsapp'); assert.equal(sent[0].body.to, '919900000009');
  const t = sent[0].body.text.body;
  assert.ok(t.length <= 4096);
  assert.match(t, /[\u0C80-\u0CFF]/, 'Kannada by default');
  assert.match(t, /AI|ಕೃತಕ/);
});

test('replies in the language the user writes in; emergencies get helplines first', async () => {
  _resetSeen();
  const { env, g } = waEnv();
  await run(env, post(payload([textMsg('wamid.E1', 'राशन कार्ड के लिए कौन से दस्तावेज़ चाहिए?', '919900000011')])));
  assert.match(g.sent()[0], /[\u0900-\u097F]/);
  await run(env, post(payload([textMsg('wamid.E2', 'I am being beaten at home, help', '919900000012')])));
  const em = g.sent().at(-1);
  assert.match(em, /181|112/);
});

test('every reply is at most 4,096 characters', async () => {
  _resetSeen();
  const { env, g } = waEnv();
  for (const [i, q] of ['menu', 'documents for ration card', 'am I eligible for PM-Kisan', 'old age pension amount'].entries()) await run(env, post(payload([textMsg('wamid.F' + i, q, '9199000001' + i)])));
  assert.ok(g.sent().length >= 4);
  for (const t of g.sent()) assert.ok(t.length <= 4096);
});

test('statuses are ignored; non-text gets a polite text-only reply; a repeated message id is answered once', async () => {
  _resetSeen();
  const { env, g } = waEnv();
  const st = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { statuses: [{ id: 'x', status: 'delivered' }] } }] }] };
  assert.equal((await run(env, post(st))).status, 200); assert.equal(g.calls.length, 0);
  await run(env, post(payload([{ from: '919900000021', id: 'wamid.G1', type: 'image', image: { id: 'm1', mime_type: 'image/jpeg' } }])));
  assert.equal(g.sent().length, 1); assert.match(g.sent()[0], /text|ಪಠ್ಯ|लिखा/);
  const dup = post(payload([textMsg('wamid.G2', 'menu', '919900000022')]));
  await run(env, dup); await run(env, post(payload([textMsg('wamid.G2', 'menu', '919900000022')])));
  assert.equal(g.sent().length, 2);
});

test('parseWaPayload: text, button and interactive replies; ignores junk', () => {
  const p = payload([textMsg('1', ' hi '), { from: '9', id: '2', type: 'interactive', interactive: { button_reply: { title: 'Menu' } } }, { from: '9', id: '3', type: 'audio', audio: { id: 'a' } }, { id: 'no-from' }]);
  assert.deepEqual(parseWaPayload(p).map(m => [m.id, m.type, m.text]), [['1', 'text', 'hi'], ['2', 'interactive', 'Menu'], ['3', 'audio', '']]);
  assert.deepEqual(parseWaPayload(null), []); assert.deepEqual(parseWaPayload({ object: 'page' }), []);
});

test('without WA_TOKEN or phone number id nothing is sent, and the Worker still answers 200', async () => {
  _resetSeen();
  const { env, g } = waEnv({ WA_TOKEN: '', WA_PHONE_NUMBER_ID: '' });
  assert.equal((await run(env, post(payload([textMsg('wamid.H1', 'menu')])))).status, 200);
  assert.equal(g.calls.length, 0);
});

test('concurrent webhook duplicate is answered once', async () => {
  _resetSeen();
  const { env, g } = waEnv();
  const body = payload([textMsg('wamid.concurrent', 'menu')]);
  await Promise.all([run(env, post(body)), run(env, post(body))]);
  assert.equal(g.sent().length, 1);
});

test('/health lists the wa_* flags and never a value', async () => {
  const { env } = waEnv();
  const raw = await (await worker.fetch(new Request(HOST + '/health'), env, {})).text();
  const h = JSON.parse(raw);
  assert.deepEqual([h.wa_token_set, h.wa_verify_token_set, h.wa_app_secret_set, h.wa_phone_number_id_set, h.wa_signature_check], [true, true, true, true, 'enforced']);
  for (const v of [SECRET, VERIFY, TOKEN, PNID]) assert.ok(!raw.includes(v));
  const empty = await (await worker.fetch(new Request(HOST + '/health'), makeEnv(), {})).json();
  assert.deepEqual([empty.wa_token_set, empty.wa_verify_token_set, empty.wa_app_secret_set, empty.wa_phone_number_id_set], [false, false, false, false]);
});

test('GET/other methods and bad JSON', async () => {
  const { env } = waEnv();
  assert.equal((await worker.fetch(new Request(HOST + '/wa/webhook', { method: 'PUT' }), env, {})).status, 405);
  const raw = 'not json'; const sig = 'sha256=' + createHmac('sha256', SECRET).update(raw).digest('hex');
  assert.equal((await run(env, new Request(HOST + '/wa/webhook', { method: 'POST', headers: { 'x-hub-signature-256': sig }, body: raw }))).status, 400);
});
