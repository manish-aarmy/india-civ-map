// Voiceless / Ask My District: optional Cloudflare Worker proxy (Workers Free plan), so citizens need no AI key.
// Deployed on the free workers.dev plan (https://ask-my-district.voiceless-in.workers.dev). To deploy (from this folder, with a free Cloudflare account):
//   npx wrangler@latest login
//   npx wrangler@latest secret put OPENROUTER_API_KEY   # free OpenRouter key with a $0 credit limit; never commit it
//   npx wrangler@latest secret put GROQ_API_KEY         # optional: free Groq key, used when OpenRouter is rate-limited
//   npx wrangler@latest secret put BHASHINI_USER_ID     # optional: Bhashini PoC voice (see /v1/tts, /v1/stt below)
//   npx wrangler@latest secret put BHASHINI_API_KEY     # optional
//   npx wrangler@latest deploy
// then put the Worker URL + "/v1" in <meta name="chat-proxy"> (chat/index.html, home/index.html)
// and, if Bhashini is set, the same URL in <meta name="voice-proxy"> (home/index.html).
//
// What it does, nothing else:
//  - POST /v1/chat/completions: OpenAI-style chat with tools. Tries OpenRouter ":free" models in order
//    (free: ~20 requests/min and 50/day per account), then Groq's free tier. If every provider is missing,
//    rate-limited or down it returns 429 and the page answers from its offline engine instead.
//  - POST /v1/tts, /v1/stt: optional Indian-language voice through Bhashini (free for proof-of-concept use).
//    501 when not configured; the page then uses the phone's own voice, or text.
//  - GET /v1/health: which providers are configured (true/false only, never the keys).
//  Only from allowed origins; per-IP rate limit; model allowlist; body and token caps; no logging of
//  requests, IPs or answers (observability is off in wrangler.toml).

// TODO(https): remove the two plain-http origins ('http://voiceless.in', 'http://www.voiceless.in') once GitHub Pages
// has issued the certificate for voiceless.in and "Enforce HTTPS" is on. Added 10 Dec 2026 so AI chat works meanwhile.
export const ALLOWED_ORIGINS = ['https://voiceless.in', 'https://www.voiceless.in', 'https://map.voiceless.in', 'http://voiceless.in', 'http://www.voiceless.in', 'http://127.0.0.1:8000', 'http://localhost:8000'];
export const OPENROUTER_FREE = ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3.5-super-vl:free'];
export const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';
const GROQ = 'https://api.groq.com/openai/v1/chat/completions';
const BHASHINI_CONFIG = 'https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline';
const BHASHINI_PIPELINE = '64392f96daac500b55c543cd'; // "initial pipeline": ASR, translation, transliteration, TTS
const VOICE_LANGS = ['hi', 'en', 'bn', 'mr', 'ta', 'te', 'gu', 'kn', 'ml', 'pa', 'or'];
import { detectSafety, safetyAnswer, detectScope, scopeAnswer, scriptLang } from './safety.js';
import { TOPICS } from '../../home/topics.js';

// ---- P1-4: answer cache (KV) and Workers AI fallback; P1-1: privacy-safe counts (D1). All on Cloudflare's free tier. ----
export const WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it'; // Workers AI free allocation: 10,000 Neurons/day; on Workers Free it errors past that, never bills
export const CACHE_TTL = 3 * 24 * 3600; // 3 days
const UI_LANGS = ['hi', 'en', 'bn', 'mr', 'te', 'ta', 'gu', 'kn', 'ml', 'pa'];
const EVENT_TYPES = ['visit', 'question', 'up', 'down', 'tile'];

const MAX_BODY = 32 * 1024, MAX_AUDIO = 600 * 1024;

const chatHits = new Map(); // ip -> request times in the last minute; in memory only, never stored or logged
export function memLimit(ip, now = Date.now(), max = 12, hits = chatHits) {
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= max) { hits.set(ip, recent); return false; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 2000) for (const [k, v] of hits) if (!v.some(t => now - t < 60000)) hits.delete(k);
  return true;
}

const cors = origin => ({
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-expose-headers': 'x-provider',
  'access-control-max-age': '86400',
  vary: 'Origin',
});

// Preview-origin allow-list: ALLOWED_ORIGINS, plus env.EXTRA_ORIGINS (comma-separated, trimmed). An entry may
// be the exact wildcard form 'https://*.<rest>': the origin must start with 'https://' and be
// <one DNS label of [a-z0-9-]{1,63}>.<rest> — no extra dot in the label, no path, no port, no other wildcard
// shape. Returns the origin string when allowed, else null. The production Worker sets no EXTRA_ORIGINS, so
// production behaviour is unchanged.
// OPENROUTER_DISABLED="1" (a plain var, set on the preview Worker) turns the OpenRouter rung off even if a key exists.
export function openRouterOn(env) { return !!env.OPENROUTER_API_KEY && String(env.OPENROUTER_DISABLED || '') !== '1'; }

export function originAllowed(origin, env) {
  if (!origin || typeof origin !== 'string') return null;
  if (ALLOWED_ORIGINS.includes(origin)) return origin;
  const extra = typeof env?.EXTRA_ORIGINS === 'string' ? env.EXTRA_ORIGINS : '';
  for (const raw of extra.split(',')) {
    const entry = raw.trim();
    if (!entry) continue;
    if (entry === origin) return origin;
    if (entry.startsWith('https://*.') && entry.length > 10 && !entry.slice(10).includes('*')) {
      const rest = entry.slice(10).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('^https://[a-z0-9-]{1,63}\\.' + rest + '$').test(origin)) return origin;
    }
  }
  return null;
}
const json = (status, body, origin) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...(origin ? cors(origin) : {}) } });

/** The provider chain for this deployment: OpenRouter free models first, then Groq. */
export const isFreeOpenRouterModel = m => typeof m === 'string' && m.endsWith(':free') && OPENROUTER_FREE.includes(m);
/** Server-side model rule: a request may name only 'auto', an allow-listed OpenRouter ":free" model or an
 *  allow-listed Groq model. Anything else (any paid or unknown id) is rejected, so our key can never reach a paid model. */
export function modelAllowed(requested) {
  if (requested === undefined || requested === null || requested === '' || requested === 'auto') return true;
  return isFreeOpenRouterModel(requested) || GROQ_MODELS.includes(requested);
}

export function providerChain(env, requested) {
  const chain = [];
  if (openRouterOn(env)) {
    const models = OPENROUTER_FREE.includes(requested) ? [requested, ...OPENROUTER_FREE.filter(m => m !== requested)] : OPENROUTER_FREE;
    for (const model of models) if (isFreeOpenRouterModel(model)) chain.push({ name: 'openrouter', url: OPENROUTER, key: env.OPENROUTER_API_KEY, model, extra: { 'HTTP-Referer': 'https://voiceless.in', 'X-Title': 'Voiceless (Ask My District)' } });
  }
  if (env.GROQ_API_KEY) chain.push({ name: 'groq', url: GROQ, key: env.GROQ_API_KEY, model: GROQ_MODELS.includes(requested) ? requested : GROQ_MODELS[0], extra: {} });
  return chain;
}

async function readJson(request, max) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > max) return { err: 413 };
  try { const text = await request.text(); if (text.length > max) return { err: 413 }; return { body: JSON.parse(text) }; } catch { return { err: 400 }; }
}

/** Last user message of an OpenAI-style request, as plain text. */
function lastUserText(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m && m.role === 'user') {
      if (typeof m.content === 'string') return m.content;
      if (Array.isArray(m.content)) return m.content.map(c => (c && typeof c.text === 'string' ? c.text : '')).join(' ');
    }
  }
  return '';
}
/** Language asked for in the system prompt ("Reply in the user's language: Hindi (Devanagari)"), else by script. */
function requestLang(messages, userText) {
  const sys = messages.find(m => m && m.role === 'system');
  const m = sys && typeof sys.content === 'string' && sys.content.match(/Reply in the user's language:\s*([A-Za-z]+)/);
  const name = m ? m[1].toLowerCase() : '';
  const byName = { english: 'en', hindi: 'hi', marathi: 'mr', bengali: 'bn', tamil: 'ta', telugu: 'te', gujarati: 'gu', kannada: 'kn', malayalam: 'ml', punjabi: 'pa' }[name];
  return byName || scriptLang(userText);
}
/** Safety / bounded answers that must not depend on a model. Returns {kind, text} or null. */
export function fixedAnswer(body) {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const userText = lastUserText(messages).slice(0, 1000);
  if (!userText.trim()) return null;
  const lang = requestLang(messages, userText);
  const safe = detectSafety(userText);
  if (safe) {
    const a = safetyAnswer(safe, lang);
    return { kind: 'safety:' + safe, text: [a.text, ...a.actions.map(x => x.label.replace('📞 ', '')), 'Source: ' + a.citations.map(c => `${c.source} (${c.url})`).join('; ')].join('\n') };
  }
  const scope = detectScope(userText);
  if (scope && scope !== 'out_of_scope') {
    const a = scopeAnswer(scope, lang);
    return { kind: scope, text: [a.text, ...(a.blocks || []).map(b => b.text)].filter(Boolean).join('\n\n') };
  }
  return null;
}

/** Same question, same district, same language -> same key. User text is lower-cased, spaces and end punctuation
 *  collapsed; the system prompt (which carries the language and the chosen district) and tool results are kept as-is. */
export function normalizeQ(t) { return String(t || '').toLowerCase().normalize('NFC').replace(/[\s\u200b]+/g, ' ').replace(/[?!.।,;:\s]+$/u, '').trim(); }
function msgText(m) { return typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(c => (c && typeof c.text === 'string' ? c.text : '')).join(' ') : ''; }
export async function cacheKey(body) {
  const msgs = (body.messages || []).map(m => ({ r: m.role, c: m.role === 'user' ? normalizeQ(msgText(m)) : msgText(m), t: m.tool_calls ? m.tool_calls.map(x => [x.function?.name, x.function?.arguments]) : undefined }));
  const tools = (Array.isArray(body.tools) ? body.tools : []).map(t => t?.function?.name || t?.name).join(',');
  const raw = JSON.stringify({ v: 1, msgs, tools });
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return 'a1:' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Personal details (phone / Aadhaar-like digit runs, email) -> never cache that conversation. */
export const cacheable = body => !(body.messages || []).some(m => m.role === 'user' && /\d{6,}|\d{4}\s\d{4}\s\d{4}|[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(msgText(m)));
const okMessage = j => j && Array.isArray(j.choices) && j.choices[0] && j.choices[0].message && (j.choices[0].message.content || (j.choices[0].message.tool_calls || []).length);
// A reply cut off by the token cap with no tool call (e.g. a free reasoning model spending the budget on hidden
// reasoning and returning just "For") is not an answer: try the next free model instead of showing or caching it.
export const cutOff = j => !!(j && Array.isArray(j.choices) && j.choices[0] && j.choices[0].finish_reason === 'length' && !((j.choices[0].message || {}).tool_calls || []).length);

/** Workers AI (free allocation) -> OpenAI chat.completion shape. Accepts both of Workers AI's response shapes. */
export async function workersAI(env, upstream) {
  const out = await env.AI.run(WORKERS_AI_MODEL, { messages: upstream.messages, tools: upstream.tools, temperature: 0.1, max_tokens: upstream.max_tokens });
  if (out && Array.isArray(out.choices)) return { id: 'wai', object: 'chat.completion', choices: out.choices.slice(0, 1).map(c => ({ index: 0, message: { role: 'assistant', content: c.message?.content || '', ...(c.message?.tool_calls?.length ? { tool_calls: c.message.tool_calls } : {}) }, finish_reason: c.finish_reason || 'stop' })) };
  const calls = (out?.tool_calls || []).map((c, i) => ({ id: c.id || 'wai' + i, type: 'function', function: { name: c.name || c.function?.name, arguments: typeof (c.arguments ?? c.function?.arguments) === 'string' ? (c.arguments ?? c.function.arguments) : JSON.stringify(c.arguments ?? c.function?.arguments ?? {}) } }));
  return { id: 'wai', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: typeof out?.response === 'string' ? out.response : '', ...(calls.length ? { tool_calls: calls } : {}) }, finish_reason: 'stop' }] };
}

async function chat(request, env, origin, fetchImpl, ctx) {
  const { body, err } = await readJson(request, MAX_BODY);
  if (err) return json(err, { error: err === 413 ? 'too large' : 'bad json' }, origin);
  if (!Array.isArray(body.messages) || body.messages.length > 24) return json(400, { error: 'bad messages' }, origin);
  if (!modelAllowed(body.model)) return json(400, { error: 'model_not_allowed', detail: 'Only free models are allowed.' }, origin);
  // Deterministic safety layer, before any model: danger -> helplines; out-of-scope -> polite bounded answer.
  const fixed = fixedAnswer(body);
  if (fixed) return new Response(JSON.stringify({ id: 'fixed', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: fixed.text }, finish_reason: 'stop' }], voiceless_fixed: fixed.kind }),
    { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': 'fixed:' + fixed.kind, ...cors(origin) } });
  // Answer cache (only model output; the safety/fixed answers above never reach here, so they are never cached).
  const useCache = env.CACHE && cacheable(body);
  const key = useCache ? await cacheKey(body) : null;
  if (key) {
    try { const hit = await env.CACHE.get(key); if (hit) return new Response(hit, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': 'cache', ...cors(origin) } }); } catch { }
  }
  const save = text => { if (key) { const p = env.CACHE.put(key, text, { expirationTtl: CACHE_TTL }).catch(() => { }); if (ctx && ctx.waitUntil) ctx.waitUntil(p); } };
  const chain = providerChain(env, body.model);
  if (!chain.length && !env.AI) return json(429, { error: 'no_provider', detail: 'No AI key is configured; the page answers offline.' }, origin);
  const upstreamFor = p => ({
    model: p.model, messages: body.messages,
    tools: Array.isArray(body.tools) ? body.tools.slice(0, 12) : undefined,
    tool_choice: body.tools ? 'auto' : undefined,
    temperature: 0.1, max_tokens: Math.min(Number(body.max_tokens) || 700, 700),
    // OpenRouter: keep hidden reasoning short and out of the reply; reasoning tokens count against max_tokens,
    // so free reasoning models get extra room (still free; ignored by models that do not reason).
    ...(p.name === 'openrouter' ? { reasoning: { effort: 'low', exclude: true }, max_tokens: 1600 } : {}),
  });
  // One provider attempt: returns the 200 Response, or null to fall through to the next rung.
  const tryProvider = async p => {
    const upstream = upstreamFor(p);
    if (p.name === 'openrouter' && !isFreeOpenRouterModel(p.model)) return null; // belt and braces: never call OpenRouter with a non-free id
    let r;
    try { r = await fetchImpl(p.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${p.key}`, ...p.extra }, body: JSON.stringify(upstream) }); }
    catch { return null; }
    if (r.status === 429 || r.status >= 500 || r.status === 402 || r.status === 404) return null; // quota, outage, paid-only or retired model: try the next one
    if (!r.ok) return null; // any other upstream error: fall through to the next rung
    let text, j;
    try { text = await r.text(); j = JSON.parse(text); } catch { return null; }
    if (j && j.error) return null; // OpenRouter sometimes answers 200 with an error body
    if (cutOff(j) || !okMessage(j)) return null; // cut off or empty: try the next free model
    save(text);
    return new Response(text, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': `${p.name}:${p.model}`, ...cors(origin) } });
  };
  // Ladder (fixed order, independent of providerChain's order): OpenRouter :free models, then Workers AI, then Groq.
  const orChain = chain.filter(p => p.name === 'openrouter');
  for (const p of orChain) { const r = await tryProvider(p); if (r) return r; }
  // Rung 2: Cloudflare Workers AI (free daily allocation; errors once used up) — before Groq, so the Groq key is spent only when Workers AI is out.
  if (env.AI) {
    try {
      const j = await workersAI(env, upstreamFor({ model: WORKERS_AI_MODEL }));
      if (okMessage(j) && !cutOff(j)) { const text = JSON.stringify(j); save(text); return new Response(text, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': 'workers-ai:' + WORKERS_AI_MODEL, ...cors(origin) } }); }
    } catch { }
  }
  const groqChain = chain.filter(p => p.name === 'groq');
  for (const p of groqChain) { const r = await tryProvider(p); if (r) return r; }
  return json(429, { error: 'rate_limited' }, origin);
}

// ---- P1-1 privacy-safe counts: fixed labels only, one row per (day, metric, label); no IPs, no cookies, no question text ----
const evHits = new Map();
export function eventRows(ev) {
  if (!ev || typeof ev !== 'object' || !EVENT_TYPES.includes(ev.t)) return null;
  const lang = UI_LANGS.includes(ev.lang) ? ev.lang : 'other';
  const topic = TOPICS.includes(ev.topic) ? ev.topic : 'other';
  switch (ev.t) {
    case 'visit': return [['visit', ''], ['visit_lang', lang]];
    case 'tile': return [['tile', topic]];
    case 'question': return [['question', ''], ['question_lang', lang], ['question_topic', topic], ...(ev.u === 1 ? [['unanswered', ''], ['unanswered_topic', topic], ['unanswered_lang', lang]] : [])];
    case 'up': return [['thumb_up', ''], ['thumb_up_topic', topic]];
    case 'down': return [['thumb_down', ''], ['thumb_down_topic', topic], ['thumb_down_lang', lang]];
  }
  return null;
}
export const STATS_SCHEMA = "CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, metric TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric, label))";
async function event(request, env, origin, ctx) {
  if (!memLimit(request.headers.get('cf-connecting-ip') || 'unknown', Date.now(), 30, evHits)) return new Response(null, { status: 204, headers: cors(origin) });
  const { body, err } = await readJson(request, 512);
  if (err) return json(400, { error: 'bad event' }, origin);
  const rows = eventRows(body);
  if (!rows) return json(400, { error: 'bad event' }, origin);
  if (env.STATS) {
    const day = new Date().toISOString().slice(0, 10);
    const st = env.STATS.prepare('INSERT INTO counts (day, metric, label, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(day, metric, label) DO UPDATE SET n = n + 1');
    const p = env.STATS.batch(rows.map(([m, l]) => st.bind(day, m, l))).catch(() => { });
    if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
  }
  return new Response(null, { status: 204, headers: cors(origin) });
}
/** GET /v1/stats: public totals only (no per-day rows, no text). */
export async function statsBody(env) {
  const out = { about: 'Anonymous totals from voiceless.in: fixed labels only, no IPs, no cookies, no question text. See https://voiceless.in/privacy.html', since: null, visits: 0, questions: 0, unanswered: 0, thumbs_up: 0, thumbs_down: 0, last_7_days: { visits: 0, questions: 0, unanswered: 0 }, visits_by_language: {}, questions_by_language: {}, questions_by_topic: {}, unanswered_by_topic: {}, thumbs_down_by_topic: {}, tiles: {} };
  if (!env.STATS) return out;
  const week = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  const [all, recent, first] = await env.STATS.batch([
    env.STATS.prepare('SELECT metric, label, SUM(n) AS n FROM counts GROUP BY metric, label'),
    env.STATS.prepare("SELECT metric, SUM(n) AS n FROM counts WHERE day >= ?1 AND label = '' GROUP BY metric").bind(week),
    env.STATS.prepare('SELECT MIN(day) AS d FROM counts'),
  ]);
  const top = { visit: 'visits', question: 'questions', unanswered: 'unanswered', thumb_up: 'thumbs_up', thumb_down: 'thumbs_down' };
  const by = { visit_lang: 'visits_by_language', question_lang: 'questions_by_language', question_topic: 'questions_by_topic', unanswered_topic: 'unanswered_by_topic', thumb_down_topic: 'thumbs_down_by_topic', tile: 'tiles' };
  for (const r of all.results || []) { if (top[r.metric] && r.label === '') out[top[r.metric]] = r.n; else if (by[r.metric]) out[by[r.metric]][r.label] = r.n; }
  for (const r of recent.results || []) { const k = { visit: 'visits', question: 'questions', unanswered: 'unanswered' }[r.metric]; if (k) out.last_7_days[k] = r.n; }
  out.since = first.results?.[0]?.d || null;
  return out;
}

// ---- optional Bhashini voice (untested against the live API: needs Bhashini PoC keys) ----
async function bhashini(env, task, lang, fetchImpl) {
  const cfg = await fetchImpl(BHASHINI_CONFIG, {
    method: 'POST', headers: { 'content-type': 'application/json', userID: env.BHASHINI_USER_ID, ulcaApiKey: env.BHASHINI_API_KEY },
    body: JSON.stringify({ pipelineTasks: [{ taskType: task, config: { language: { sourceLanguage: lang } } }], pipelineRequestConfig: { pipelineId: BHASHINI_PIPELINE } }),
  });
  if (!cfg.ok) throw new Error('config ' + cfg.status);
  const c = await cfg.json();
  const ep = c.pipelineInferenceAPIEndPoint || {};
  const serviceId = c.pipelineResponseConfig?.[0]?.config?.[0]?.serviceId;
  if (!ep.callbackUrl || !serviceId) throw new Error('no service');
  return { url: ep.callbackUrl, auth: { [ep.inferenceApiKey?.name || 'Authorization']: ep.inferenceApiKey?.value || '' }, serviceId };
}

async function voice(kind, request, env, origin, fetchImpl) {
  if (!env.BHASHINI_USER_ID || !env.BHASHINI_API_KEY) return json(501, { error: 'voice_not_configured' }, origin);
  const { body, err } = await readJson(request, kind === 'stt' ? MAX_AUDIO : 4096);
  if (err) return json(err, { error: 'bad request' }, origin);
  const lang = VOICE_LANGS.includes(body.lang) ? body.lang : 'hi';
  try {
    if (kind === 'tts') {
      const text = String(body.text || '').slice(0, 600);
      if (!text) return json(400, { error: 'no text' }, origin);
      const s = await bhashini(env, 'tts', lang, fetchImpl);
      const r = await fetchImpl(s.url, { method: 'POST', headers: { 'content-type': 'application/json', ...s.auth }, body: JSON.stringify({ pipelineTasks: [{ taskType: 'tts', config: { language: { sourceLanguage: lang }, serviceId: s.serviceId, gender: 'female' } }], inputData: { input: [{ source: text }] } }) });
      if (!r.ok) return json(r.status === 429 ? 429 : 502, { error: 'tts upstream ' + r.status }, origin);
      const j = await r.json();
      const audio = j.pipelineResponse?.[0]?.audio?.[0]?.audioContent;
      return audio ? json(200, { audio, format: 'wav' }, origin) : json(502, { error: 'no audio' }, origin);
    }
    const audio = String(body.audio || '');
    if (!audio) return json(400, { error: 'no audio' }, origin);
    const s = await bhashini(env, 'asr', lang, fetchImpl);
    const r = await fetchImpl(s.url, { method: 'POST', headers: { 'content-type': 'application/json', ...s.auth }, body: JSON.stringify({ pipelineTasks: [{ taskType: 'asr', config: { language: { sourceLanguage: lang }, serviceId: s.serviceId, audioFormat: 'wav', samplingRate: 16000 } }], inputData: { audio: [{ audioContent: audio }] } }) });
    if (!r.ok) return json(r.status === 429 ? 429 : 502, { error: 'stt upstream ' + r.status }, origin);
    const j = await r.json();
    return json(200, { text: String(j.pipelineResponse?.[0]?.output?.[0]?.source || '').slice(0, 600) }, origin);
  } catch { return json(502, { error: 'voice upstream' }, origin); }
}

export default {
  async fetch(request, env, ctx, fetchImpl = (...a) => fetch(...a)) {
    const origin = request.headers.get('origin') || '';
    const okOrigin = originAllowed(origin, env);
    const url = new URL(request.url);
    // Public totals (any origin, read-only, cached 5 minutes at the edge/browser).
    if (request.method === 'GET' && url.pathname === '/v1/stats') {
      if (!memLimit(request.headers.get('cf-connecting-ip') || 'unknown', Date.now(), 30, evHits)) return json(429, { error: 'rate_limited' }, '*');
      let body; try { body = await statsBody(env); } catch { return json(503, { error: 'stats unavailable' }, '*'); }
      return new Response(JSON.stringify(body, null, 1), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
    }
    if (request.method === 'OPTIONS') return okOrigin ? new Response(null, { status: 204, headers: cors(okOrigin) }) : new Response(null, { status: 403 });
    if (!okOrigin) return json(403, { error: 'origin not allowed' });
    if (request.method === 'GET' && url.pathname === '/v1/health') return json(200, { chat: providerChain(env).length > 0 || !!env.AI, workers_ai: !!env.AI, cache: !!env.CACHE, stats: !!env.STATS, openrouter: openRouterOn(env), groq: !!env.GROQ_API_KEY, voice: !!(env.BHASHINI_USER_ID && env.BHASHINI_API_KEY), ladder: [openRouterOn(env) ? 'openrouter' : null, env.AI ? 'workers-ai' : null, env.GROQ_API_KEY ? 'groq' : null].filter(Boolean) }, okOrigin);
    if (request.method !== 'POST') return json(404, { error: 'not found' }, okOrigin);
    if (url.pathname === '/v1/event') return event(request, env, okOrigin, ctx); // own small limit; not counted against chat

    // Per-IP limit: 10 requests / 60 s per location. The key is the IP, used only in memory by Cloudflare's limiter.
    // Second, simple limit kept in this Worker instance's memory (Cloudflare's limiter above is approximate and per location).
    if (!memLimit(request.headers.get('cf-connecting-ip') || 'unknown')) return json(429, { error: 'rate_limited' }, okOrigin);
    if (env.RATE_LIMITER) {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json(429, { error: 'rate_limited' }, okOrigin);
    }
    if (url.pathname === '/v1/chat/completions') return chat(request, env, okOrigin, fetchImpl, ctx);
    if (url.pathname === '/v1/tts') return voice('tts', request, env, okOrigin, fetchImpl);
    if (url.pathname === '/v1/stt') return voice('stt', request, env, okOrigin, fetchImpl);
    return json(404, { error: 'not found' }, okOrigin);
  },
};
