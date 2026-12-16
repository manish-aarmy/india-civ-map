// Phase 1 Worker: fallback ladder order, exposed x-provider header, preview origins, health ladder.
// Drafted by the Rakazo Bridge Coder (MiniMax M3.1 Flash, free NIM), reviewed and run on the box.
// tests/phase1-worker.test.mjs — run: node --test tests/phase1-worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { originAllowed, WORKERS_AI_MODEL } from '../chat/worker/worker.js';

const ORIGIN = 'https://voiceless.in';
const ctx = { waitUntil() {} };
const req = (p, body, origin = ORIGIN, method = 'POST') => new Request('https://w.example' + p, { method, headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.' + Math.floor(Math.random() * 250) }, body: body ? JSON.stringify(body) : undefined });
const okBody = () => new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Nashik 82.3% (Census of India 2011)' }, finish_reason: 'stop' }] }), { status: 200 });
const chatBody = () => ({ messages: [{ role: 'user', content: 'What is the literacy rate of Nashik district?' }] });
const or429 = () => new Response('{"error":{"code":429,"message":"rate limited"}}', { status: 429 });
const authOf = init => (init && init.headers && init.headers.authorization) || '';

test('ladder: OpenRouter 429 -> Workers AI answers; Groq is never called', async () => {
  let orCalls = 0, groqCalls = 0;
  const fetchImpl = async (url, init) => {
    if (authOf(init) === 'Bearer or') { orCalls++; return or429(); }
    if (authOf(init) === 'Bearer gq') { groqCalls++; return okBody(); }
    return okBody();
  };
  const env = { OPENROUTER_API_KEY: 'or', GROQ_API_KEY: 'gq', AI: { run: async () => ({ response: 'Nashik 82.3% (Census of India 2011)' }) } };
  const res = await worker.fetch(req('/v1/chat/completions', chatBody()), env, ctx, fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-provider'), 'workers-ai:' + WORKERS_AI_MODEL);
  assert.ok(orCalls >= 1, 'OpenRouter rung must be tried first');
  assert.equal(groqCalls, 0, 'Groq must not be called while Workers AI answers');
});

test('ladder: OpenRouter 429 and Workers AI throws -> Groq answers', async () => {
  let orCalls = 0, groqCalls = 0;
  const fetchImpl = async (url, init) => {
    if (authOf(init) === 'Bearer or') { orCalls++; return or429(); }
    if (authOf(init) === 'Bearer gq') { groqCalls++; return okBody(); }
    return new Response('{}', { status: 500 });
  };
  const env = { OPENROUTER_API_KEY: 'or', GROQ_API_KEY: 'gq', AI: { run: async () => { throw new Error('Workers AI daily allocation exhausted'); } } };
  const res = await worker.fetch(req('/v1/chat/completions', chatBody()), env, ctx, fetchImpl);
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('x-provider').startsWith('groq:'));
  assert.ok(orCalls >= 1);
  assert.equal(groqCalls, 1);
});

test('ladder: no Groq key and Workers AI failing -> 429 rate_limited', async () => {
  const fetchImpl = async () => or429(); // every OpenRouter :free model is out of quota
  const env = { OPENROUTER_API_KEY: 'or', AI: { run: async () => { throw new Error('down'); } } };
  const res = await worker.fetch(req('/v1/chat/completions', chatBody()), env, ctx, fetchImpl);
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, 'rate_limited');
});

test('no keys and no Workers AI -> early no_provider 429', async () => {
  const res = await worker.fetch(req('/v1/chat/completions', chatBody()), {}, ctx, async () => okBody());
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, 'no_provider');
});

test('CORS: access-control-expose-headers x-provider on a 200 chat answer', async () => {
  const fetchImpl = async (url, init) => (authOf(init) === 'Bearer or' ? okBody() : new Response('{}', { status: 500 }));
  const res = await worker.fetch(req('/v1/chat/completions', chatBody()), { OPENROUTER_API_KEY: 'or' }, ctx, fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-expose-headers'), 'x-provider');
  assert.ok(res.headers.get('x-provider').startsWith('openrouter:'));
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
});

test('originAllowed: exact list, EXTRA_ORIGINS entries and the single wildcard form', () => {
  const env = { EXTRA_ORIGINS: ' https://preview.voiceless.in , https://*.voiceless-preview.pages.dev ' };
  assert.equal(originAllowed(ORIGIN, env), ORIGIN); // exact ALLOWED_ORIGINS entry
  assert.equal(originAllowed(ORIGIN, {}), ORIGIN); // no EXTRA_ORIGINS: production behaviour unchanged
  assert.equal(originAllowed('https://preview.voiceless.in', env), 'https://preview.voiceless.in'); // exact EXTRA_ORIGINS entry, trimmed
  assert.equal(originAllowed('https://abc123.voiceless-preview.pages.dev', env), 'https://abc123.voiceless-preview.pages.dev');
  assert.equal(originAllowed('https://phase1.voiceless-preview.pages.dev', env), 'https://phase1.voiceless-preview.pages.dev');
  assert.equal(originAllowed('https://a.b.voiceless-preview.pages.dev', env), null); // two extra labels
  assert.equal(originAllowed('http://abc.voiceless-preview.pages.dev', env), null); // http, not https
  assert.equal(originAllowed('https://evil.com', env), null);
  assert.equal(originAllowed('https://abc.voiceless-preview.pages.dev.evil.com', env), null); // suffix trick
  assert.equal(originAllowed('https://voiceless-preview.pages.dev', env), null); // wildcard host itself, no extra label
  assert.equal(originAllowed('https://abc.voiceless-preview.pages.dev:8787', env), null); // port
  assert.equal(originAllowed('https://ABC.voiceless-preview.pages.dev', env), null); // label outside [a-z0-9-]
  assert.equal(originAllowed('https://abc123.voiceless-preview.pages.dev/x', env), null); // path
  assert.equal(originAllowed('', env), null);
});

test('health: ladder lists configured rungs in try order', async () => {
  const res = await worker.fetch(req('/v1/health', null, ORIGIN, 'GET'), { OPENROUTER_API_KEY: 'or', GROQ_API_KEY: 'gq', AI: {} }, ctx, async () => okBody());
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).ladder, ['openrouter', 'workers-ai', 'groq']);
  const res2 = await worker.fetch(req('/v1/health', null, ORIGIN, 'GET'), { AI: {} }, ctx, async () => okBody());
  assert.deepEqual((await res2.json()).ladder, ['workers-ai']);
  const res3 = await worker.fetch(req('/v1/health', null, ORIGIN, 'GET'), {}, ctx, async () => okBody());
  assert.deepEqual((await res3.json()).ladder, []);
});

test('worker never references NVIDIA NIM and keeps exactly three :free OpenRouter models', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../chat/worker/worker.js', import.meta.url), 'utf8');
  assert.ok(!/integrate\.api\.nvidia\.com|build\.nvidia\.com|NVIDIA_API_KEY|NIM_/i.test(src));
  const m = src.match(/OPENROUTER_FREE\s*=\s*\[([^\]]*)\]/);
  assert.ok(m, 'OPENROUTER_FREE list present');
  const ids = m[1].match(/'[^']+'|"[^"]+"/g);
  assert.equal(ids.length, 3);
  for (const id of ids) assert.ok(id.includes(':free'));
});

test('OPENROUTER_DISABLED=1 removes the OpenRouter rung even when a key exists', async () => {
  const { openRouterOn } = await import('../chat/worker/worker.js');
  assert.equal(openRouterOn({ OPENROUTER_API_KEY: 'x' }), true);
  assert.equal(openRouterOn({ OPENROUTER_API_KEY: 'x', OPENROUTER_DISABLED: '1' }), false);
  assert.equal(openRouterOn({}), false);
});
