// Ask My District: optional Cloudflare Worker proxy (Workers Free plan) so citizens don't need their own AI key.
// Not deployed. To deploy (from this folder, with a free Cloudflare account):
//   npx wrangler@latest login
//   npx wrangler@latest secret put GROQ_API_KEY        # free Groq key; never commit it
//   npx wrangler@latest deploy
// then put the Worker URL + "/v1" in <meta name="chat-proxy"> on chat/index.html.
//
// What it does: forwards OpenAI-style chat requests to Groq's free tier, nothing else.
//  - only POST /v1/chat/completions, only from allowed origins
//  - per-IP rate limit (Workers Rate Limiting binding), model allowlist, size and token caps
//  - no logging of requests, IPs or answers (no console.log of bodies; observability off in wrangler.toml)
// The tools still run in the browser on the site's own JSON; the proxy only sees the question and tool results.

const ALLOWED_ORIGINS = ['https://map.voiceless.in', 'http://127.0.0.1:8000', 'http://localhost:8000'];
const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const UPSTREAM = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY = 32 * 1024;

const cors = origin => ({
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
  vary: 'Origin',
});
const json = (status, body, origin) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...(origin ? cors(origin) : {}) } });

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const okOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : null;
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return okOrigin ? new Response(null, { status: 204, headers: cors(okOrigin) }) : new Response(null, { status: 403 });
    if (!okOrigin) return json(403, { error: 'origin not allowed' });
    if (request.method !== 'POST' || url.pathname !== '/v1/chat/completions') return json(404, { error: 'not found' }, okOrigin);

    // Per-IP limit: 10 requests / 60 s per location. The key is the IP, used only in memory by Cloudflare's limiter.
    if (env.RATE_LIMITER) {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json(429, { error: 'rate_limited' }, okOrigin);
    }

    const len = Number(request.headers.get('content-length') || 0);
    if (len > MAX_BODY) return json(413, { error: 'too large' }, okOrigin);
    let body;
    try { const text = await request.text(); if (text.length > MAX_BODY) return json(413, { error: 'too large' }, okOrigin); body = JSON.parse(text); } catch { return json(400, { error: 'bad json' }, okOrigin); }
    if (!Array.isArray(body.messages) || body.messages.length > 24) return json(400, { error: 'bad messages' }, okOrigin);

    const upstream = {
      model: MODELS.includes(body.model) ? body.model : MODELS[0],
      messages: body.messages,
      tools: Array.isArray(body.tools) ? body.tools.slice(0, 12) : undefined,
      tool_choice: body.tools ? 'auto' : undefined,
      temperature: 0.1,
      max_tokens: Math.min(Number(body.max_tokens) || 700, 700),
    };
    const r = await fetch(UPSTREAM, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` }, body: JSON.stringify(upstream) });
    if (r.status === 429) return json(429, { error: 'rate_limited' }, okOrigin);
    if (!r.ok) return json(502, { error: `upstream ${r.status}` }, okOrigin);
    return new Response(r.body, { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors(okOrigin) } });
  },
};
