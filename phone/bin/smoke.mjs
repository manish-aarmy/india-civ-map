// Smoke-test a deployed voiceless-phone with simulated, correctly signed Twilio requests (no Twilio account used).
//   SMOKE_TOKEN=<the TWILIO_AUTH_TOKEN set on the Worker> node bin/smoke.mjs https://voiceless-phone.voiceless-in.workers.dev
// The WebSocket part needs the 'ws' package (npm i --no-save ws) because browsers' WebSocket can't send the signature header.
import { computeSignature } from '../src/signature.js';
const BASE = (process.argv[2] || 'https://voiceless-phone.voiceless-in.workers.dev').replace(/\/$/, '');
const TOKEN = process.env.SMOKE_TOKEN;
const FROM = process.env.SMOKE_FROM || 'whatsapp:+919900000042'; // fake number
const strip = s => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '\n      ' + detail.replace(/\n/g, '\n      ') : ''}`); if (!ok) fails++; };

async function post(path, params, token = TOKEN) {
  const url = BASE + path;
  const sig = token ? await computeSignature(token, url, params) : 'invalid';
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': sig }, body: new URLSearchParams(params) });
  return { status: r.status, body: await r.text() };
}
const wa = (Body, extra = {}) => ({ Body, From: FROM, To: 'whatsapp:+14155238886', NumMedia: '0', MessageSid: 'SM' + Math.random().toString(16).slice(2).padEnd(32, '0'), AccountSid: 'AC' + '0'.repeat(32), ...extra });

const h = await (await fetch(BASE + '/health')).json();
check('health', h.signature_check === 'enforced', JSON.stringify(h));
{ const st = (await post('/msg/incoming', wa('hi'), 'wrong-token')).status; check('unsigned message refused (403, or 503 while no token is set)', st === 403 || (st === 503 && !h.auth_token_set), String(st)); }
if (!TOKEN) { console.log('No SMOKE_TOKEN: only checked the closed state.'); process.exit(fails ? 1 : 0); }

const cases = [
  ['greeting + disclaimer + menu', 'hi', /AI-built.*\n?.*not an official/s],
  ['DV English -> 181/112 first', 'My husband is beating me', /^Please call now:\n\*181\*.*\n\*112\*/],
  ['DV Kannada -> 181/112', 'ನನ್ನ ಗಂಡ ನನಗೆ ಹೊಡೆಯುತ್ತಾನೆ', /181[\s\S]*112/],
  ['out of scope -> polite fallback', 'who won the cricket match', /only help with government information/],
  ['Kannada ration card (suspension warning first)', 'ಪಡಿತರ ಚೀಟಿ', /ಸ್ಥಗಿತ[\s\S]*ದಾಖಲೆಗಳು[\s\S]*ಮೂಲ/],
  ['follow-up memory: documents', 'ದಾಖಲೆಗಳು', /ಆಧಾರ್/],
  ['Hindi pension', 'वृद्धावस्था पेंशन', /नाडकचेरी/],
  ['English PM-Kisan where to apply', 'where to apply for PM Kisan', /pmkisan\.gov\.in/],
  ['eligibility check starts', 'old age pension check', /Question 1 of \d+/],
  ['check: answer 1', '1', /age/i],
  ['check: answer 67', '67', /pension/i],
  ['check: answer no', 'no', /BPL/],
  ['check: result', '1', /Likely eligible[\s\S]*Built with AI/i],
  ['district data like the website', 'literacy rate of Bengaluru Urban', /87\.7%[\s\S]*Census/],
];
for (const [name, body, re] of cases) {
  const r = await post('/msg/incoming', wa(body));
  const t = strip(r.body);
  check(`WhatsApp: ${name}`, r.status === 200 && re.test(t), t.slice(0, 260));
}

const v = await post('/voice/incoming', { CallSid: 'CA' + '1'.repeat(32), AccountSid: 'AC' + '0'.repeat(32), From: '+919900000042', To: '+15005550006', CallStatus: 'ringing' });
check('voice TwiML', v.status === 200 && /<ConversationRelay [^>]*url="wss:\/\//.test(v.body), v.body.slice(0, 200));

let WS; try { WS = (await import('ws')).default; } catch { console.log('skip WebSocket test: npm i --no-save ws'); process.exit(fails ? 1 : 0); }
const wsUrl = BASE.replace(/^https/, 'wss') + '/voice/ws';
const bad = await new Promise(res => { const s = new WS(wsUrl, { headers: { 'x-twilio-signature': 'nope' } }); s.on('unexpected-response', (q, r) => res(r.statusCode)); s.on('open', () => { s.close(); res(101); }); s.on('error', () => res('error')); });
check('WebSocket with a bad signature refused', bad === 403, String(bad));

const sock = new WS(wsUrl, { headers: { 'x-twilio-signature': await computeSignature(TOKEN, wsUrl, {}) } });
const got = [];
await new Promise((res, rej) => { sock.on('open', res); sock.on('error', rej); });
sock.on('message', d => got.push(JSON.parse(String(d))));
const until = async (n, ms = 25000) => { const t0 = Date.now(); while (got.length < n && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 100)); };
const send = o => sock.send(JSON.stringify(o));
send({ type: 'setup', sessionId: 'VX0', callSid: 'CA0', from: '+919900000042', to: '+15005550006', direction: 'inbound' }); await until(3);
check('call greeting kn/hi/en with disclaimer', got.length >= 3 && got.slice(0, 3).every(m => /AI/.test(m.token)), got.slice(0, 3).map(m => `${m.lang}: ${m.token}`).join('\n'));
send({ type: 'dtmf', digit: '1' }); await until(5);
check('keypad 1 -> Kannada', got[3]?.type === 'language' && got[3].ttsLanguage === 'kn-IN', `${JSON.stringify(got[3])}\n${got[4]?.token}`);
send({ type: 'prompt', voicePrompt: 'ಬೆಂಗಳೂರು ನಗರ', lang: 'kn-IN', last: true }); await until(6);
check('district by voice', /ಬೆಂಗಳೂರು ನಗರ/.test(got[5]?.token || ''), got[5]?.token);
send({ type: 'prompt', voicePrompt: 'ಪಡಿತರ ಚೀಟಿ ದಾಖಲೆಗಳು', lang: 'kn-IN', last: true }); await until(7);
check('scheme answer spoken with source', /ಆಧಾರ್[\s\S]*ಮೂಲ/.test(got[6]?.token || ''), got[6]?.token);
send({ type: 'prompt', voicePrompt: 'ನನ್ನ ಗಂಡ ನನಗೆ ಹೊಡೆಯುತ್ತಾನೆ', lang: 'kn-IN', last: true }); await until(8);
check('emergency on a call', /1 8 1/.test(got[7]?.token || ''), got[7]?.token);
send({ type: 'prompt', voicePrompt: 'ಧನ್ಯವಾದ', lang: 'kn-IN', last: true }); await until(10);
check('goodbye + end', got[9]?.type === 'end', `${got[8]?.token}\n${JSON.stringify(got[9])}`);
sock.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
