// Unit tests for the Voiceless home (home/): languages, tile answers, engine fallback chain, Worker proxy, geolocation.
// No network, no keys: every AI provider is a scripted fake.  Run: node --test tests/home_unit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { LANGS, byCode, suggestLang, loadStrings } from '../home/langs.js';
import { tileAnswer, tilePlain, ALLOWED_NUMBERS } from '../home/tiles.js';
import { ChainLLM, buildEngine, FREE_OPENROUTER_MODELS } from '../home/engine.js';
import { chunks, pickVoice } from '../home/voice.js';
import { districtAt } from '../home/geo.js';
import worker, { providerChain, modelAllowed, memLimit } from '../chat/worker/worker.js';
import { DataSource } from '../civic-tools/src/data.js';
import { ChatAgent } from '../civic-tools/src/agent.js';
import { OpenAICompatibleLLM } from '../civic-tools/src/llm.js';
import { toPlain } from '../civic-tools/src/offline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = new DataSource({ loader: async rel => JSON.parse(await readFile(path.join(ROOT, rel), 'utf8')) });
const importer = c => import(`../home/strings/${c}.js`);
const NASHIK = { code: 487, name: 'Nashik', state: 'Maharashtra', state_code: 27 };
const en = (await importer('en')).default;
const UI_KEYS = Object.keys(en).filter(k => !k.startsWith('ans_') && !k.startsWith('link_') && !['brand', 'office_titles'].includes(k));

// ---------- languages ----------
test('every language has a strings file with all interface keys, in its own script', async () => {
  for (const L of LANGS) {
    const own = (await importer(L.code)).default;
    const missing = UI_KEYS.filter(k => !(k in own) && L.code !== 'en');
    assert.deepEqual(missing.filter(k => k !== 'brand'), [], `${L.code} missing ${missing}`);
    assert.match(L.name, L.script, `${L.code}: picker name must be in its own script`);
    assert.match(L.speech, /^[a-z]{2}-IN$/, `${L.code}: Indian speech locale`);
    if (L.code !== 'en') assert.match(own.tile_ration + own.micIdle, L.script, `${L.code}: tile and mic labels are in ${L.en} script`);
    if (L.level === 'full') for (const k of Object.keys(en)) assert.ok(k in own, `${L.code} (full) missing ${k}`);
  }
});
test('Hindi and English are complete; the language picker suggests from the browser', () => {
  assert.equal(byCode('hi').level, 'full'); assert.equal(byCode('en').level, 'full');
  assert.equal(suggestLang(['hi-IN', 'en-US']), 'hi');
  assert.equal(suggestLang(['ta_IN']), 'ta');
  assert.equal(suggestLang(['fr-FR', 'bn']), 'bn');
  assert.equal(suggestLang(['en-IN']), 'en');
  assert.equal(suggestLang(['fr-FR']), 'en');
  assert.equal(suggestLang([]), 'en');
});
test('switching language swaps strings; missing keys fall back to English', async () => {
  const hi = await loadStrings('hi', importer), mr = await loadStrings('mr', importer), xx = await loadStrings('xx', importer);
  assert.match(hi.f('micIdle'), /[\u0900-\u097F]/);
  assert.match(hi.f('locConfirm', 'नासिक'), /नासिक/);
  assert.equal(mr.f('micIdle'), 'दाबा आणि बोला');
  assert.equal(mr.f('ans_police'), en.ans_police); assert.equal(mr.has('ans_police'), false); assert.equal(hi.has('ans_police'), true);
  assert.equal(xx._lang, 'en');
  assert.notEqual(hi.f('noticeShort'), mr.f('noticeShort'));
});

// ---------- tile answers ----------
async function privateNames() { // MP and officer names in the contact files: must never be shown
  const names = new Set();
  for (const f of await readdir(path.join(ROOT, 'data/contact'))) {
    const j = JSON.parse(await readFile(path.join(ROOT, 'data/contact', f), 'utf8'));
    for (const d of Object.values(j.d || {})) { for (const m of d.mp || []) if (m.n) names.add(m.n); for (const o of d.o || []) if (o.n) names.add(o.n); }
  }
  return names;
}
const TILES = ['mp', 'office', 'police', 'hospital', 'ration', 'pension', 'complaint', 'map'];
test('tile answers: government sources, no names, no personal numbers, Hindi in Hindi', async () => {
  const agent = new ChatAgent({ data }); const names = await privateNames();
  for (const code of ['en', 'hi']) {
    const S = await loadStrings(code, importer);
    for (const id of TILES) {
      const a = await tileAnswer(id, { tools: agent.tools, data, S, district: NASHIK, mapBase: 'https://map.voiceless.in' });
      const plain = tilePlain(a);
      assert.ok(a.citations.length && a.citations.every(c => c.source), `${code}/${id}: needs sources`);
      assert.ok(a.say && a.say.length < 600, `${code}/${id}: short spoken text`);
      for (const n of names) assert.ok(!plain.includes(n), `${code}/${id}: shows a personal name`);
      assert.ok(!/@/.test(plain.replace(/https?:\/\/\S+/g, '')), `${code}/${id}: no emails`);
      const nums = (plain.replace(/https?:\/\/\S+/g, '').replace(/₹\s?[\d,]+/g, '').match(/\b\d{3,}\b/g) || []).filter(n => !/^(19|20)\d\d$/.test(n) && !/^\d{1,3}(,\d{3})+$/.test(n));
      for (const n of nums) assert.ok(ALLOWED_NUMBERS.includes(n), `${code}/${id}: unexpected number ${n}`);
      assert.ok(!/\b(caste|religion|affidavit)\b|जाति|धर्म/i.test(plain), `${code}/${id}: excluded topic`);
      if (code === 'hi') assert.match(a.paras.join(' '), /[\u0900-\u097F]/, `hi/${id}: Hindi text`);
      assert.equal(a.englishDetail, false);
    }
  }
  const S = await loadStrings('en', importer);
  const mp = await tileAnswer('mp', { tools: agent.tools, data, S, district: NASHIK });
  assert.match(mp.paras[0], /Dindori/); assert.ok(mp.links.some(l => l.url === 'https://sansad.in/ls/members'));
  const map = await tileAnswer('map', { tools: agent.tools, data, S, district: NASHIK, mapBase: 'https://map.voiceless.in' });
  assert.equal(map.actions[0].url, 'https://map.voiceless.in/d/487/');
  const need = await tileAnswer('ration', { tools: agent.tools, data, S, district: null });
  assert.equal(need.kind, 'need_district');
  const mrS = await loadStrings('mr', importer);
  const mr = await tileAnswer('pension', { tools: agent.tools, data, S: mrS, district: NASHIK });
  assert.equal(mr.englishDetail, true, 'mr tile details fall back to English and say so');
});

// ---------- engine fallback ----------
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const finalMsg = text => reply(200, { choices: [{ message: { role: 'assistant', content: text } }] });
function scripted(order) { // a fake fetch: each provider host gets a scripted response
  const calls = [];
  const f = async (url, init) => {
    calls.push(url); const host = new URL(url).host; const h = order[host];
    if (!h) throw new TypeError('network down');
    return h(JSON.parse(init.body));
  };
  return { f, calls };
}
const toolsFlow = (lit = '82.3%') => body => {
  const tools = body.messages.filter(m => m.role === 'tool');
  if (!tools.length) return reply(200, { choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 'a', type: 'function', function: { name: 'find_district', arguments: '{"query":"Nashik"}' } }] } }] });
  if (tools.length === 1) return reply(200, { choices: [{ message: { role: 'assistant', content: '', tool_calls: [{ id: 'b', type: 'function', function: { name: 'get_district', arguments: JSON.stringify({ code: 487, metrics: ['literacy'] }) } }] } }] });
  return finalMsg(`Nashik literacy is ${lit} (Census of India 2011).`);
};
test('engine chain: OpenRouter free model rate-limited -> next model -> Groq; all down -> offline answer', async () => {
  // 1) first OpenRouter model 429, second answers
  let n = 0; const s1 = scripted({ 'openrouter.ai': body => (n++ === 0 ? reply(429, {}) : toolsFlow()(body)) });
  const chain1 = new ChainLLM(FREE_OPENROUTER_MODELS.slice(0, 2).map(m => new OpenAICompatibleLLM({ provider: 'openrouter', apiKey: 'k', model: m, fetchImpl: s1.f })));
  const a1 = await new ChatAgent({ data, llm: chain1 }).ask('literacy in Nashik', 'en');
  assert.equal(a1.engine, 'openrouter'); assert.match(a1.text, /82\.3%/);
  // 2) OpenRouter 429, Groq answers
  const s2 = scripted({ 'openrouter.ai': () => reply(429, {}), 'api.groq.com': toolsFlow() });
  const chain2 = new ChainLLM([new OpenAICompatibleLLM({ provider: 'openrouter', apiKey: 'k', fetchImpl: s2.f }), new OpenAICompatibleLLM({ provider: 'groq', apiKey: 'k', fetchImpl: s2.f })]);
  const a2 = await new ChatAgent({ data, llm: chain2 }).ask('literacy in Nashik', 'en');
  assert.equal(a2.engine, 'groq'); assert.match(a2.text, /82\.3%/);
  // 3) everything rate-limited or unreachable -> offline engine, still from government data with a source
  const s3 = scripted({ 'openrouter.ai': () => reply(429, {}) });
  const chain3 = new ChainLLM([new OpenAICompatibleLLM({ provider: 'openrouter', apiKey: 'k', fetchImpl: s3.f }), new OpenAICompatibleLLM({ provider: 'groq', apiKey: 'k', fetchImpl: s3.f })]);
  const a3 = await new ChatAgent({ data, llm: chain3 }).ask('literacy in Nashik', 'hi');
  assert.equal(a3.engine, 'offline-fallback'); assert.match(toPlain(a3), /82\.3%/); assert.ok(a3.citations.some(c => /Census/.test(c.source)));
  // 4) an AI answer with a number that is not in the data is thrown away
  const s4 = scripted({ 'openrouter.ai': toolsFlow('91.4%') });
  const a4 = await new ChatAgent({ data, llm: new ChainLLM([new OpenAICompatibleLLM({ provider: 'openrouter', apiKey: 'k', fetchImpl: s4.f })]) }).ask('literacy in Nashik', 'en');
  assert.equal(a4.engine, 'offline-fallback'); assert.ok(!toPlain(a4).includes('91.4'));
});
test('engine selection: no keys -> offline; own OpenRouter key -> only :free models; proxy when configured', () => {
  assert.equal(buildEngine({ mode: 'auto', proxyUrl: '' }, { OpenAICompatibleLLM }), null);
  assert.equal(buildEngine({ mode: 'offline', proxyUrl: 'https://x/v1' }, { OpenAICompatibleLLM }), null);
  assert.equal(buildEngine({ mode: 'own', own: { provider: 'openrouter', key: '' } }, { OpenAICompatibleLLM }), null);
  const own = buildEngine({ mode: 'own', own: { provider: 'openrouter', key: 'k' } }, { OpenAICompatibleLLM });
  assert.ok(own.llms.length >= 2 && own.llms.every(l => l.model.endsWith(':free')));
  assert.equal(buildEngine({ mode: 'own', own: { provider: 'openrouter', key: 'k', model: 'openai/gpt-5' } }, { OpenAICompatibleLLM }).llms.length, 0, 'paid model refused');
  const px = buildEngine({ mode: 'auto', proxyUrl: 'https://w.example/v1' }, { OpenAICompatibleLLM });
  assert.equal(px.llms[0].provider, 'proxy'); assert.equal(px.llms[0].baseUrl, 'https://w.example/v1');
});
test('offline engine answers in Hindi; UI-only languages get English data answers', async () => {
  const hi = await new ChatAgent({ data }).ask('नासिक में साक्षरता', 'hi');
  assert.match(toPlain(hi), /82\.3%/); assert.match(toPlain(hi), /साक्षरता दर/, 'Hindi indicator label');
  const gu = await new ChatAgent({ data }).ask('literacy in Nashik', 'gu');
  assert.match(toPlain(gu), /82\.3%/);
});

// ---------- Worker proxy ----------
const ORIGIN = 'https://voiceless.in';
const req = (p, body, origin = ORIGIN, method = 'POST') => new Request('https://w.example' + p, { method, headers: { origin, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const okBody = () => new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 });
test('worker: no key -> 429 (page answers offline); OpenRouter :free first, Groq after a 429; voice 501 until configured', async () => {
  const msg = { messages: [{ role: 'user', content: 'hi' }] };
  let r = await worker.fetch(req('/v1/chat/completions', msg), {}, {}, async () => { throw new Error('must not call'); });
  assert.equal(r.status, 429); assert.equal((await r.json()).error, 'no_provider');
  const seen = [];
  const env = { OPENROUTER_API_KEY: 'or', GROQ_API_KEY: 'gq' };
  r = await worker.fetch(req('/v1/chat/completions', { ...msg, model: 'auto' }), env, {}, async (url, init) => { const b = JSON.parse(init.body); seen.push(b.model); return url.includes('openrouter') ? new Response('{}', { status: 429 }) : okBody(); });
  assert.equal(r.status, 200); assert.match(r.headers.get('x-provider'), /^groq:/);
  assert.deepEqual(seen.slice(0, 3), [...FREE_OPENROUTER_MODELS]); assert.ok(seen.slice(0, -1).every(m => m.endsWith(':free')));
  r = await worker.fetch(req('/v1/chat/completions', msg), { OPENROUTER_API_KEY: 'or' }, {}, async () => new Response('{}', { status: 429 }));
  assert.equal(r.status, 429);
  r = await worker.fetch(req('/v1/chat/completions', msg, 'https://evil.example'), env, {}, okBody);
  assert.equal(r.status, 403);
  r = await worker.fetch(req('/v1/tts', { text: 'नमस्ते', lang: 'hi' }), env, {}, okBody);
  assert.equal(r.status, 501);
  r = await worker.fetch(req('/v1/health', null, ORIGIN, 'GET'), env, {}, okBody);
  assert.deepEqual(await r.json(), { chat: true, workers_ai: false, cache: false, stats: false, openrouter: true, groq: true, voice: false, ladder: ["openrouter", "groq"] });
  assert.equal(providerChain({}).length, 0);
});

test('worker: our OpenRouter key only ever reaches :free models; paid or unknown model ids are rejected', async () => {
  const env = { OPENROUTER_API_KEY: 'or' };
  for (const bad of ['openai/gpt-4o', 'anthropic/claude-sonnet-4', 'google/gemma-4-31b-it', 'openrouter/auto', 'x/paid:free', 'google/gemma-4-31b-it:free:extended']) {
    assert.equal(modelAllowed(bad), false, bad);
    const r = await worker.fetch(req('/v1/chat/completions', { messages: [{ role: 'user', content: 'hi' }], model: bad }), env, {}, async () => { throw new Error('must not call upstream'); });
    assert.equal(r.status, 400); assert.equal((await r.json()).error, 'model_not_allowed');
  }
  for (const ok of [undefined, 'auto', ...FREE_OPENROUTER_MODELS]) assert.equal(modelAllowed(ok), true, String(ok));
  const sent = [];
  const r = await worker.fetch(req('/v1/chat/completions', { messages: [{ role: 'user', content: 'hi' }], model: FREE_OPENROUTER_MODELS[1], models: ['openai/gpt-4o'], route: 'fallback' }), env, {}, async (url, init) => { sent.push(JSON.parse(init.body)); return okBody(); });
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1); assert.equal(sent[0].model, FREE_OPENROUTER_MODELS[1]);
  assert.equal(sent[0].models, undefined); assert.equal(sent[0].route, undefined); // client cannot smuggle a paid fallback list
  for (const p of providerChain(env, 'openai/gpt-4o')) assert.ok(p.model.endsWith(':free'));
});

// ---------- voice + geolocation helpers ----------
test('voice helpers: Indian voice picked by locale; long answers split for Android', () => {
  const v = [{ lang: 'en-US' }, { lang: 'hi_IN' }, { lang: 'en-IN' }];
  assert.equal(pickVoice(v, 'hi-IN').lang, 'hi_IN'); assert.equal(pickVoice(v, 'en-IN').lang, 'en-IN'); assert.equal(pickVoice(v, 'ta-IN'), null);
  const c = chunks('एक वाक्य। '.repeat(60)); assert.ok(c.length > 1 && c.every(x => x.length <= 180));
  assert.ok(!chunks('see https://example.gov.in/a now').join(' ').includes('https'));
});
test('find my district from a location, on the device', async () => {
  const shapes = JSON.parse(await readFile(path.join(ROOT, 'home/district-shapes.json'), 'utf8'));
  assert.equal(districtAt(shapes, 19.9975, 73.7898), 487);
  const idx = JSON.parse(await readFile(path.join(ROOT, 'api/v1/districts.json'), 'utf8')).districts;
  assert.equal(idx.find(d => d.code === districtAt(shapes, 25.5941, 85.1376)).name, 'Patna');
  assert.equal(districtAt(shapes, 51.5, -0.12), null);
});

test('worker: in-memory per-IP limit (12 a minute), and every language has a Privacy footer label', async () => {
  const t0 = 1_000_000;
  for (let i = 0; i < 12; i++) assert.equal(memLimit('9.9.9.9', t0 + i), true);
  assert.equal(memLimit('9.9.9.9', t0 + 20), false, '13th request in a minute is refused');
  assert.equal(memLimit('9.9.9.9', t0 + 61_000), true, 'allowed again after a minute');
  assert.equal(memLimit('8.8.8.8', t0 + 20), true, 'other IPs are not affected');
  for (const L of LANGS) assert.ok((await importer(L.code)).default.privacyLink, `${L.code} has privacyLink`);
  assert.ok((await readFile(path.join(ROOT, 'home/privacy.html'), 'utf8')).includes('AI-built'));
});
