import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, signedPost, waParams, call, unxml, fixture } from './helpers.mjs';

test('no auth token set: Twilio routes answer 503 (verification enforced, not skipped)', async () => {
  const env = makeEnv({ TWILIO_AUTH_TOKEN: '' });
  const r = await call(env, await signedPost('/msg/incoming', waParams('hi')));
  assert.equal(r.status, 503);
});

test('invalid signature: 403 and no reply', async () => {
  const env = makeEnv();
  const r = await call(env, await signedPost('/msg/incoming', waParams('hi'), { badSig: true }));
  assert.equal(r.status, 403);
  const r2 = await call(env, await signedPost('/msg/incoming', waParams('hi'), { token: 'wrong' }));
  assert.equal(r2.status, 403);
});

test('health says what is configured, never secrets', async () => {
  const r = await call(makeEnv(), new Request('https://x.example/health'));
  const j = await r.json();
  assert.equal(j.auth_token_set, true);
  assert.ok(!JSON.stringify(j).includes('test_auth_token'));
});

for (const f of await fixture('messages.json')) {
  test(`WhatsApp: ${f.name}`, async () => {
    const env = makeEnv();
    const r = await call(env, await signedPost('/msg/incoming', waParams(f.body, 'whatsapp:+91990000' + Math.floor(1000 + Math.random() * 8999))));
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /xml/);
    const x = await r.text();
    assert.match(x, /<Response><Message>/);
    const t = unxml(x);
    for (const e of f.expect || []) assert.ok(t.includes(e), `expected "${e}" in:\n${t}`);
    for (const e of f.notExpect || []) assert.ok(!t.includes(e), `did not expect "${e}" in:\n${t}`);
    if (f.startsWith) assert.ok(t.trim().startsWith(f.startsWith), `helplines must come first:\n${t}`);
    assert.ok(t.length <= 1600);
  });
}

test('WhatsApp: memory per sender (follow-up "documents" after a scheme), disclaimer only once', async () => {
  const env = makeEnv();
  const from = 'whatsapp:+919900001111';
  const a = unxml(await (await call(env, await signedPost('/msg/incoming', waParams('2', from)))).text());
  assert.match(a, /PM-Kisan/); assert.match(a, /not an official government service/);
  const b = unxml(await (await call(env, await signedPost('/msg/incoming', waParams('documents', from)))).text());
  assert.match(b, /RTC \(Pahani\)/); assert.doesNotMatch(b, /Where to apply/); assert.doesNotMatch(b, /not an official government service/);
  assert.match(b, /AI-built, not official/);
  // the sender's number is not used as the Durable Object name
  for (const k of env.SENDER.live.keys()) { assert.ok(!k.includes('9900001111')); assert.match(k, /^[0-9a-f]{64}$/); }
});

test('WhatsApp: per-sender rate limit', async () => {
  const env = makeEnv();
  let last = '';
  for (let i = 0; i < 16; i++) last = unxml(await (await call(env, await signedPost('/msg/incoming', waParams('1', 'whatsapp:+919900002222')))).text());
  assert.match(last, /many messages/);
  const other = unxml(await (await call(env, await signedPost('/msg/incoming', waParams('1', 'whatsapp:+919900003333')))).text());
  assert.match(other, /Ration card/);
});

test('WhatsApp voice note: no AI binding -> asks to type', async () => {
  const env = makeEnv();
  const p = waParams('', 'whatsapp:+919900004444', { NumMedia: '1', MediaUrl0: 'https://api.twilio.com/2010-04-01/Accounts/AC0/Messages/MM0/Media/ME0', MediaContentType0: 'audio/ogg' });
  const t = unxml(await (await call(env, await signedPost('/msg/incoming', p))).text());
  assert.match(t, /could not understand the voice note/);
});

test('WhatsApp voice note: transcribed with Workers AI Whisper, answered in the spoken language', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async url => (String(url).startsWith('https://api.twilio.com/') ? new Response(new Uint8Array([1, 2, 3])) : realFetch(url));
  try {
    const seen = [];
    const env = makeEnv({ AI: { run: async (model, input) => { seen.push(model); assert.ok(input.audio); return { text: 'ರೇಷನ್ ಕಾರ್ಡ್ ದಾಖಲೆಗಳು', transcription_info: { language: 'kn' } }; } } });
    const p = waParams('', 'whatsapp:+919900005555', { NumMedia: '1', MediaUrl0: 'https://api.twilio.com/2010-04-01/Accounts/AC0/Messages/MM0/Media/ME0', MediaContentType0: 'audio/ogg' });
    const t = unxml(await (await call(env, await signedPost('/msg/incoming', p))).text());
    assert.deepEqual(seen, ['@cf/openai/whisper-large-v3-turbo']);
    assert.match(t, /ನೀವು ಹೇಳಿದ್ದು/); assert.match(t, /ಆಧಾರ್/);
  } finally { globalThis.fetch = realFetch; }
});

test('WhatsApp: image gets "text or voice notes only"', async () => {
  const env = makeEnv();
  const p = waParams('', 'whatsapp:+919900006666', { NumMedia: '1', MediaUrl0: 'https://api.twilio.com/x', MediaContentType0: 'image/jpeg' });
  const t = unxml(await (await call(env, await signedPost('/msg/incoming', p))).text());
  assert.match(t, /text and voice notes only/);
});
