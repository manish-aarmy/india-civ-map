// voiceless-phone: Twilio voice (ConversationRelay) + WhatsApp/SMS for voiceless.in, on the Cloudflare Workers Free plan.
//   POST /voice/incoming  TwiML webhook for "A call comes in" -> <Connect><ConversationRelay url="wss://…/voice/ws">
//   GET  /voice/ws        ConversationRelay WebSocket -> CallSession Durable Object (one per call, memory only)
//   POST /msg/incoming    Messaging webhook (WhatsApp Sandbox "When a message comes in", or an SMS number)
//   GET/POST /wa/webhook  Meta WhatsApp Cloud API (free test number): verify handshake + messages, X-Hub-Signature-256
//   GET  /health          which pieces are configured (true/false only)
// Every Twilio route requires a valid X-Twilio-Signature made with TWILIO_AUTH_TOKEN (a Worker secret). Until that
// secret is set the routes answer 503: verification is enforced, never skipped.
// No call recording, no request logs (observability off), no storage: Durable Objects keep state in memory only.
import { DataSource } from '../../civic-tools/src/index.js';
import { validSignature } from './signature.js';
import { relayTwiml, sayHangupTwiml, messageTwiml } from './twiml.js';
import { makeLLM } from './brain.js';
import { VoiceCall } from './voice.js';
import { MessageSession } from './messaging.js';
import { s } from './i18n.js';
import { verifyHandshake, validWaSignature, processWa, WA_MAX, MAX_BODY, log } from './wa.js';

const text = (status, body, type = 'text/plain; charset=utf-8') => new Response(body, { status, headers: { 'content-type': type, 'cache-control': 'no-store' } });
const xml = body => text(200, body, 'text/xml; charset=utf-8');
const json = (status, obj) => text(status, JSON.stringify(obj), 'application/json');

let DATA = null; // one cached copy of the public JSON per isolate
export function dataSource(env) {
  if (env.DATA_SOURCE) return env.DATA_SOURCE; // tests
  if (!DATA) {
    const base = (env.DATA_BASE || 'https://map.voiceless.in').replace(/\/$/, '');
    DATA = new DataSource({ base, loader: async rel => { const r = await fetch(`${base}/${rel}`, { cf: { cacheTtl: 21600, cacheEverything: true } }); if (!r.ok) throw new Error(`data ${rel}: ${r.status}`); return r.json(); } });
  }
  return DATA;
}

/** Keyed hash of the sender's number: names the per-sender Durable Object, so the number itself is never kept. */
export async function senderKey(env, from) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.HASH_KEY || env.TWILIO_AUTH_TOKEN || env.WA_APP_SECRET || env.WA_VERIFY_TOKEN || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('voiceless-phone:v1:' + String(from || '').replace(/^whatsapp:/, ''))));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The URL Twilio signed: PUBLIC_URL when set (custom domain or proxy), else what the Worker received. */
function signedUrl(request, env) {
  const u = new URL(request.url);
  return env.PUBLIC_URL ? env.PUBLIC_URL.replace(/\/$/, '') + u.pathname + u.search : u.toString();
}

async function readForm(request) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > 64 * 1024) return null;
  const f = await request.formData();
  const params = {}; for (const [k, v] of f.entries()) if (typeof v === 'string') params[k] = v;
  return params;
}

async function verified(request, env, params, opts) {
  return validSignature(env.TWILIO_AUTH_TOKEN, request.headers.get('x-twilio-signature'), signedUrl(request, env), params, opts);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'GET' && (path === '/' || path === '/health')) {
      return json(200, { service: 'voiceless-phone', note: 'AI-built, not an official government service.', signature_check: 'enforced', auth_token_set: !!env.TWILIO_AUTH_TOKEN, voice_notes: !!env.AI, ai_answers: !!(env.ASK || env.ASK_URL) && env.USE_LLM !== '0', wa_signature_check: env.WA_APP_SECRET ? 'enforced' : 'not_configured', wa_token_set: !!env.WA_TOKEN, wa_verify_token_set: !!env.WA_VERIFY_TOKEN, wa_app_secret_set: !!env.WA_APP_SECRET, wa_phone_number_id_set: !!env.WA_PHONE_NUMBER_ID, wa_ready: !!(env.WA_TOKEN && env.WA_PHONE_NUMBER_ID && env.WA_VERIFY_TOKEN && env.WA_APP_SECRET), limits: { per_10_min: 15, per_day: 80 }, graph_version: 'v21.0', dedupe: 'durable-object', routes: ['/voice/incoming', '/voice/ws', '/msg/incoming', '/wa/webhook'] });
    }
    if (path === '/wa/webhook') {
      if (request.method === 'GET') {
        const challenge = await verifyHandshake(request.url, env);
        return challenge === null ? text(403, 'forbidden') : text(200, challenge);
      }
      if (request.method !== 'POST') return text(405, 'GET or POST only');
      if (!env?.WA_APP_SECRET) return text(500, 'WhatsApp signature secret not configured');
      if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return text(413, 'too large');
      const raw = await request.text();
      if (raw.length > MAX_BODY) return text(413, 'too large');
      // A signed webhook is mandatory. The signature is checked against the
      // exact raw body before any payload is parsed or sent to Graph.
      if (!(await validWaSignature(env.WA_APP_SECRET, request.headers.get('x-hub-signature-256'), raw))) return text(403, 'bad signature');
      let payload; try { payload = JSON.parse(raw); } catch { return text(400, 'bad json'); }
      const senderFor = async message => env.SENDER.get(env.SENDER.idFromName(await senderKey(env, message.from)));
      const work = processWa(payload, env, async m => {
        const sender = await senderFor(m);
        const msg = m.type === 'text' || m.text
          ? { id: m.id, body: m.text, maxReply: WA_MAX, defaultLang: 'kn', quietAfterLimit: true }
          : { id: m.id, body: '', unsupported: m.type, maxReply: WA_MAX, defaultLang: 'kn', quietAfterLimit: true };
        const r = await sender.fetch('https://do/msg', { method: 'POST', body: JSON.stringify(msg) });
        return r.json();
      }, {
        fetchImpl: env.FETCH_IMPL,
        sleep: env.SLEEP_IMPL,
        errorText: s('kn', 'fallback'),
        now: env.NOW_MS ? Number(env.NOW_MS) : undefined,
        onResult: async (message, ok) => {
          try {
            const sender = await senderFor(message);
            const ack = await sender.fetch('https://do/ack', {
              method: 'POST',
              body: JSON.stringify({ id: message.id, ok })
            });
            if (!ack.ok) throw new Error('acknowledgement rejected');
          } catch (error) {
            log('wa_ack_failed', { id: message.id, error: error?.name }, 'error');
          }
        }
      }).catch(err => {
        log('wa_pipeline_error', { error: err.name }, 'error');
      });
      if (ctx && ctx.waitUntil) ctx.waitUntil(work); else await work;
      return text(200, 'ok');
    }
    const twilioRoute = ['/voice/incoming', '/voice/ws', '/msg/incoming'].includes(path);
    if (!twilioRoute) return text(404, 'not found');
    if (!env.TWILIO_AUTH_TOKEN) return text(503, 'Twilio signature check is enforced, and TWILIO_AUTH_TOKEN is not set on this Worker yet. See phone/docs/TWILIO-SETUP.md.');

    if (path === '/voice/ws') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return text(426, 'websocket only');
      if (!(await verified(request, env, {}, { ws: true }))) return text(403, 'bad signature');
      const stub = env.CALL.get(env.CALL.newUniqueId());
      return stub.fetch(request);
    }
    if (request.method !== 'POST') return text(405, 'POST only');
    const params = await readForm(request).catch(() => null);
    if (!params) return text(400, 'bad form');
    if (!(await verified(request, env, params))) return text(403, 'bad signature');
    const sender = env.SENDER.get(env.SENDER.idFromName(await senderKey(env, params.From)));

    if (path === '/voice/incoming') {
      const ok = await (await sender.fetch('https://do/allow-call', { method: 'POST' })).json();
      if (!ok.allowed) return xml(sayHangupTwiml(s('en', 'rateLimited')));
      const host = env.PUBLIC_URL ? new URL(env.PUBLIC_URL).host : url.host;
      return xml(relayTwiml({ wsUrl: `wss://${host}/voice/ws`, lang: 'en' }));
    }
    // /msg/incoming: pass only what is needed; From/To/ProfileName/WaId stay here and are dropped.
    const m = { body: params.Body || '', numMedia: Number(params.NumMedia || 0), mediaUrl: params.MediaUrl0 || '', mediaType: params.MediaContentType0 || '' };
    const r = await sender.fetch('https://do/msg', { method: 'POST', body: JSON.stringify(m) });
    const { reply } = await r.json();
    if (reply === null) return xml('<Response/>');
    return xml(messageTwiml(reply));
  },
};

/** Per-sender Durable Object: memory (language, district, history) + rate limits + dedupe. Only ids/timestamps stored. */
const RETENTION_MS = 30 * 24 * 3600 * 1000;

export class SenderSession {
  constructor(state, env) {
    this.env = env;
    this.storage = state?.storage;
    this.session = null;
    this.seen = 0;
    this._loaded = false;
    this._seenMap = new Map();
    this._inFlight = new Set();
    this._inFlightRefs = new Map();
    this._deadlineTimer = null;
  }

  async load() {
    if (this._loaded) return;
    this._loaded = true;
    if (!this.storage) return;
    try {
      const rl = await this.storage.get('rl');
      const seen = await this.storage.get('seen');
      const now = Date.now();
      const cutoff = now - 24 * 3600 * 1000;
      if (Array.isArray(seen)) {
        for (const [id, ts] of seen) {
          if (typeof id === 'string' && typeof ts === 'number' && ts > cutoff) {
            this._seenMap.set(id, ts);
            if (this._seenMap.size > 200) break;
          }
        }
      }
      // Restore limiter state via MessageSession when created
      this._rlSnapshot = Array.isArray(rl) ? rl : null;
    } catch {
      // Fail open: ignore storage errors
    }
  }

  _pruneSeen(now = Date.now()) {
    const cutoff = now - 24 * 3600 * 1000;
    for (const [id, timestamp] of this._seenMap) {
      if (timestamp < cutoff) this._seenMap.delete(id);
    }
    while (this._seenMap.size > 200) {
      const oldest = this._seenMap.keys().next().value;
      this._seenMap.delete(oldest);
    }
  }

  async _persistState() {
    if (!this.storage || typeof this.storage.put !== 'function') return;
    const seen = [...this._seenMap.entries()];
    const rl = this.session?.snapshot ? this.session.snapshot() : (this._rlSnapshot ?? { short: [], day: [] });
    await this.storage.put({ rl, seen });
    if (typeof this.storage.setAlarm === 'function') {
      await this.storage.setAlarm(Date.now() + RETENTION_MS);
    }
  }

  async alarm() {
    try {
      if (this.storage && typeof this.storage.deleteAll === 'function') {
        await this.storage.deleteAll();
      }
    } finally {
      if (this._deadlineTimer) {
        clearTimeout(this._deadlineTimer);
        this._deadlineTimer = null;
      }
      this.session = null;
      this.seen = 0;
      this._loaded = false;
      this._seenMap.clear();
      this._inFlight.clear();
      this._inFlightRefs.clear();
      this._rlSnapshot = null;
    }
  }

  get() {
    if (!this.session || Date.now() - this.seen > 2 * 3600 * 1000) {
      this.session = new MessageSession({ data: dataSource(this.env), llm: makeLLM(this.env) });
      if (this._rlSnapshot) {
        this.session.short.restore(this._rlSnapshot.short);
        this.session.day.restore(this._rlSnapshot.day);
        this._rlSnapshot = null;
      }
    }
    this.seen = Date.now();
    return this.session;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/allow-call') {
      const sess = this.get();
      return json(200, { allowed: sess.allowCall() });
    }
    if (path === '/msg') {
      await this.load();
      const m = await request.json().catch(() => ({}));
      const sess = this.get();

      // (1) Dedupe by message id. An id is only persisted as seen after the
      // caller acknowledges a successful send. Concurrent deliveries share an
      // in-flight slot so only one of them can produce a reply.
      const id = typeof m.id === 'string' && m.id ? m.id : '';
      const now = Date.now();
      if (id) {
        if (this._seenMap.has(id)) {
          return json(200, { reply: null, duplicate: true });
        }
        if (this._inFlight.has(id)) {
          const references = this._inFlightRefs.get(id) || 1;
          this._inFlightRefs.set(id, references + 1);
          return json(200, { reply: null, inFlight: true });
        }
        this._inFlight.add(id);
        this._inFlightRefs.set(id, 1);
      }

      // (2) Run handle() raced against deadline
      const deadlineMs = Number(this.env.REPLY_DEADLINE_MS) || 25000;
      let result;
      const timeoutPromise = new Promise(resolve => {
        this._deadlineTimer = setTimeout(() => resolve('deadline'), deadlineMs);
      });
      const handlePromise = (async () => {
        try {
          return { reply: await sess.handle(m, this.env) };
        } catch {
          return { reply: s(sess.conv.lang || 'en', 'fallback') };
        }
      })();

      result = await Promise.race([handlePromise, timeoutPromise]);
      if (this._deadlineTimer) { clearTimeout(this._deadlineTimer); this._deadlineTimer = null; }

      if (result === 'deadline') {
        const lang = sess.conv.lang || 'kn';
        log('wa_reply_deadline', { id }, 'warn');
        try {
          await this._persistState();
        } catch {
          // Swallow storage errors
        }
        return json(200, { reply: s(lang, 'slowReply') });
      }

      // (3) Persist rate-limit state, but do not persist the new id as seen.
      try {
        await this._persistState();
      } catch {
        // Swallow storage errors
      }

      return json(200, result);
    }
    if (path === '/ack') {
      await this.load();
      const ack = await request.json().catch(() => ({}));
      const id = typeof ack.id === 'string' && ack.id ? ack.id : '';
      if (!id) return json(400, { ok: false });

      if (ack.ok === true) {
        this._seenMap.set(id, Date.now());
        this._pruneSeen();
        this._inFlight.delete(id);
        this._inFlightRefs.delete(id);
        try {
          await this._persistState();
        } catch {
          // Swallow storage errors
        }
        return json(200, { ok: true });
      }

      // Send failed: release the in-flight slot so a redelivery is answered.
      this._inFlight.delete(id);
      this._inFlightRefs.delete(id);
      return json(200, { ok: false });
    }
    return text(404, 'not found');
  }
}

/** One ConversationRelay call. */
export class CallSession {
  constructor(state, env) { this.env = env; }
  async fetch(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const call = new VoiceCall({ data: dataSource(this.env), llm: makeLLM(this.env, { timeoutMs: 12000 }) });
    let queue = Promise.resolve();
    const send = msgs => { for (const m of msgs) try { server.send(JSON.stringify(m)); } catch { /* closed */ } };
    const run = fn => { queue = queue.then(async () => { try { send(await fn()); } catch { send([call.say(s(call.lang, 'didNotHear'))]); } }); };
    server.addEventListener('message', ev => {
      let msg; try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ''); } catch { return; }
      if (msg.type === 'setup') run(() => call.onSetup()); // from/to/callerName are ignored
      else if (msg.type === 'prompt' && msg.last !== false) {
        run(async () => { const out = await call.onPrompt(msg.voicePrompt); return out; });
      } else if (msg.type === 'dtmf') run(() => call.onDtmf(String(msg.digit || '')));
      // interrupt / info / error: nothing to store; the next prompt carries on.
    });
    server.addEventListener('close', () => { try { server.close(); } catch { /* already closed */ } });
    return new Response(null, { status: 101, webSocket: client });
  }
}
