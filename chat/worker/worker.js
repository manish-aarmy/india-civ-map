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

const MAX_BODY = 32 * 1024, MAX_AUDIO = 600 * 1024;

const hits = new Map(); // ip -> request times in the last minute; in memory only, never stored or logged
export function memLimit(ip, now = Date.now(), max = 12) {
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
  'access-control-max-age': '86400',
  vary: 'Origin',
});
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
  if (env.OPENROUTER_API_KEY) {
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

async function chat(request, env, origin, fetchImpl) {
  const { body, err } = await readJson(request, MAX_BODY);
  if (err) return json(err, { error: err === 413 ? 'too large' : 'bad json' }, origin);
  if (!Array.isArray(body.messages) || body.messages.length > 24) return json(400, { error: 'bad messages' }, origin);
  if (!modelAllowed(body.model)) return json(400, { error: 'model_not_allowed', detail: 'Only free models are allowed.' }, origin);
  // Deterministic safety layer, before any model: danger -> helplines; out-of-scope -> polite bounded answer.
  const fixed = fixedAnswer(body);
  if (fixed) return new Response(JSON.stringify({ id: 'fixed', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: fixed.text }, finish_reason: 'stop' }], voiceless_fixed: fixed.kind }),
    { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': 'fixed:' + fixed.kind, ...cors(origin) } });
  const chain = providerChain(env, body.model);
  if (!chain.length) return json(429, { error: 'no_provider', detail: 'No AI key is configured; the page answers offline.' }, origin);
  for (const p of chain) {
    const upstream = {
      model: p.model, messages: body.messages,
      tools: Array.isArray(body.tools) ? body.tools.slice(0, 12) : undefined,
      tool_choice: body.tools ? 'auto' : undefined,
      temperature: 0.1, max_tokens: Math.min(Number(body.max_tokens) || 700, 700),
    };
    if (p.name === 'openrouter' && !isFreeOpenRouterModel(p.model)) continue; // belt and braces: never call OpenRouter with a non-free id
    let r;
    try { r = await fetchImpl(p.url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${p.key}`, ...p.extra }, body: JSON.stringify(upstream) }); }
    catch { continue; }
    if (r.status === 429 || r.status >= 500 || r.status === 402 || r.status === 404) continue; // quota, outage, paid-only or retired model: try the next one
    if (!r.ok) return json(502, { error: `upstream ${r.status}` }, origin);
    return new Response(r.body, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-provider': `${p.name}:${p.model}`, ...cors(origin) } });
  }
  return json(429, { error: 'rate_limited' }, origin);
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
    const okOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : null;
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return okOrigin ? new Response(null, { status: 204, headers: cors(okOrigin) }) : new Response(null, { status: 403 });
    if (!okOrigin) return json(403, { error: 'origin not allowed' });
    if (request.method === 'GET' && url.pathname === '/v1/health') return json(200, { chat: providerChain(env).length > 0, openrouter: !!env.OPENROUTER_API_KEY, groq: !!env.GROQ_API_KEY, voice: !!(env.BHASHINI_USER_ID && env.BHASHINI_API_KEY) }, okOrigin);
    if (request.method !== 'POST') return json(404, { error: 'not found' }, okOrigin);

    // Per-IP limit: 10 requests / 60 s per location. The key is the IP, used only in memory by Cloudflare's limiter.
    // Second, simple limit kept in this Worker instance's memory (Cloudflare's limiter above is approximate and per location).
    if (!memLimit(request.headers.get('cf-connecting-ip') || 'unknown')) return json(429, { error: 'rate_limited' }, okOrigin);
    if (env.RATE_LIMITER) {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json(429, { error: 'rate_limited' }, okOrigin);
    }
    if (url.pathname === '/v1/chat/completions') return chat(request, env, okOrigin, fetchImpl);
    if (url.pathname === '/v1/tts') return voice('tts', request, env, okOrigin, fetchImpl);
    if (url.pathname === '/v1/stt') return voice('stt', request, env, okOrigin, fetchImpl);
    return json(404, { error: 'not found' }, okOrigin);
  },
};
