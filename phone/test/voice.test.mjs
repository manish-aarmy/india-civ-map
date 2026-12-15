import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, signedPost, call, localData, HOST } from './helpers.mjs';
import { VoiceCall, LIMITS } from '../src/voice.js';

const voiceParams = (from = '+919900000001') => ({ CallSid: 'CA' + '0'.repeat(32), AccountSid: 'AC' + '0'.repeat(32), From: from, To: '+15005550006', CallStatus: 'ringing', Direction: 'inbound' });

test('/voice/incoming: signed request gets ConversationRelay TwiML (3 languages, no recording)', async () => {
  const r = await call(makeEnv(), await signedPost('/voice/incoming', voiceParams()));
  assert.equal(r.status, 200);
  const x = await r.text();
  assert.match(x, /<Connect>\s*<ConversationRelay /);
  assert.match(x, /url="wss:\/\/voiceless-phone\.example\.workers\.dev\/voice\/ws"/);
  for (const c of ['kn-IN', 'hi-IN', 'en-IN']) assert.match(x, new RegExp(`<Language code="${c}"`));
  assert.match(x, /dtmfDetection="true"/);
  assert.doesNotMatch(x, /<Record|record=|transcribe/i);
});

test('/voice/incoming: bad signature 403; per-caller call limit', async () => {
  const env = makeEnv();
  assert.equal((await call(env, await signedPost('/voice/incoming', voiceParams(), { badSig: true }))).status, 403);
  let x = '';
  for (let i = 0; i < 4; i++) x = await (await call(env, await signedPost('/voice/incoming', voiceParams('+919900007777')))).text();
  assert.match(x, /<Say[^>]*>.*many.*<\/Say><Hangup\/>/);
});

test('/voice/ws: handshake without a valid signature is refused', async () => {
  const env = makeEnv();
  const r = await call(env, new Request(HOST + '/voice/ws', { headers: { upgrade: 'websocket', 'x-twilio-signature': 'nope' } }));
  assert.equal(r.status, 403);
  const r2 = await call(env, new Request(HOST + '/voice/ws'));
  assert.equal(r2.status, 426);
});

test('call: greeting in Kannada, Hindi, English, each says AI-built / not official and its key', async () => {
  const v = new VoiceCall({ data: localData() });
  const out = v.onSetup();
  assert.deepEqual(out.map(m => m.lang), ['kn-IN', 'hi-IN', 'en-IN']);
  assert.ok(out.every(m => m.type === 'text' && m.last === true && /AI/.test(m.token)));
  assert.match(out[0].token, /ಸರ್ಕಾರಿ ಸೇವೆ ಅಲ್ಲ/); assert.match(out[0].token, /1/);
  assert.match(out[1].token, /सरकारी सेवा नहीं/); assert.match(out[1].token, /2/);
  assert.match(out[2].token, /not an official government service/); assert.match(out[2].token, /press 3/);
});

test('call: keypad 1 -> Kannada, district by voice, scheme answer spoken with source', async () => {
  const v = new VoiceCall({ data: localData() });
  v.onSetup();
  const a = await v.onDtmf('1');
  assert.deepEqual(a[0], { type: 'language', ttsLanguage: 'kn-IN', transcriptionLanguage: 'kn-IN' });
  assert.match(a[1].token, /ಯಾವ ಜಿಲ್ಲೆ/); assert.equal(a[1].lang, 'kn-IN');
  const b = await v.onPrompt('ಬೆಂಗಳೂರು ನಗರ');
  assert.match(b[0].token, /ಬೆಂಗಳೂರು ನಗರ/);
  const c = await v.onPrompt('ವೃದ್ಧಾಪ್ಯ ವೇತನ ಎಲ್ಲಿ ಅರ್ಜಿ');
  assert.match(c[0].token, /ನಾಡಕಚೇರಿ/); assert.match(c[0].token, /ಮೂಲ:/);
  assert.doesNotMatch(c[0].token, /https?:\/\//);
});

test('call: English, saying the language, DV short-circuits to helplines read digit by digit', async () => {
  const v = new VoiceCall({ data: localData() });
  v.onSetup();
  const a = await v.onPrompt('English');
  assert.equal(a[0].ttsLanguage, 'en-IN');
  const b = await v.onPrompt('my husband is beating me');
  assert.match(b[0].token, /1 8 1/); assert.match(b[0].token, /1 1 2/);
});

test('call: Hindi via keypad 2, data question answered like the website', async () => {
  const v = new VoiceCall({ data: localData() });
  v.onSetup(); await v.onDtmf('2'); await v.onPrompt('बेंगलुरु अर्बन');
  const r = await v.onPrompt('राशन कार्ड');
  assert.equal(r[0].lang, 'hi-IN'); assert.match(r[0].token, /राशन कार्ड/); assert.match(r[0].token, /स्रोत/);
});

test('call: out-of-scope polite fallback, goodbye ends the call', async () => {
  const v = new VoiceCall({ data: localData() });
  v.onSetup(); await v.onDtmf('3'); await v.onPrompt('Bengaluru Urban');
  const r = await v.onPrompt('who won the cricket match');
  assert.match(r[0].token, /only help with government information/);
  const e = await v.onPrompt('thank you, bye');
  assert.match(e[0].token, /Goodbye/); assert.match(e[0].token, /AI-built and not official/);
  assert.equal(e[1].type, 'end');
  assert.deepEqual(await v.onPrompt('hello?'), []);
});

test('call: unknown district twice falls back to the pilot district; time limit ends the call', async () => {
  let t = 0;
  const v = new VoiceCall({ data: localData(), now: () => t });
  v.onSetup(); await v.onDtmf('3');
  assert.match((await v.onPrompt('blah blah'))[0].token, /say the district name again/);
  assert.match((await v.onPrompt('mmm'))[0].token, /I will use Bengaluru Urban/);
  t = LIMITS.ms + 1;
  const r = await v.onPrompt('ration card');
  assert.match(r[0].token, /time limit/); assert.equal(r[1].type, 'end');
});
