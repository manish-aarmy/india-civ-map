// Meta WhatsApp Cloud API channel (free test number): webhook verification, signature check, payload parsing, sending.
// Nothing here stores a message: the sender's number is only used to reply, and the per-sender session lives in memory.
export const GRAPH = 'https://graph.facebook.com/v21.0';
export const WA_MAX = 4000; // WhatsApp text bodies are limited to 4,096 characters; stay under it
const MAX_BODY = 256 * 1024;

const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

/** Constant-time string compare (the strings are hashed first so the length does not leak either). */
export async function safeEqual(a, b) {
  const [x, y] = await Promise.all([a, b].map(async v => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(v ?? ''))))));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

/** Meta's GET handshake: returns the challenge text, or null (answer 403). */
export async function verifyHandshake(url, env) {
  const q = new URL(url).searchParams;
  if (!env.WA_VERIFY_TOKEN || q.get('hub.mode') !== 'subscribe') return null;
  if (!(await safeEqual(q.get('hub.verify_token') || '', env.WA_VERIFY_TOKEN))) return null;
  return q.get('hub.challenge') ?? '';
}

/** X-Hub-Signature-256 is "sha256=" + hex HMAC-SHA256 of the raw body, keyed with the app secret. */
export async function waSignature(appSecret, rawBody) {
  const key = await crypto.subtle.importKey('raw', enc.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return 'sha256=' + hex(await crypto.subtle.sign('HMAC', key, typeof rawBody === 'string' ? enc.encode(rawBody) : rawBody));
}
export async function validWaSignature(appSecret, header, rawBody) {
  if (!appSecret || !header) return false;
  return safeEqual(header.trim().toLowerCase(), await waSignature(appSecret, rawBody));
}

/** entry[].changes[].value.messages[] -> [{id, from, type, text}]. Statuses and everything else are ignored. */
export function parseWaPayload(payload) {
  const out = [];
  if (!payload || payload.object !== 'whatsapp_business_account') return out;
  for (const e of payload.entry || []) for (const c of e.changes || []) {
    if (c.field && c.field !== 'messages') continue;
    for (const m of c.value?.messages || []) {
      if (!m || !m.id || !m.from) continue;
      let type = String(m.type || ''), text = '';
      if (type === 'text') text = String(m.text?.body || '');
      else if (type === 'button') text = String(m.button?.text || m.button?.payload || '');
      else if (type === 'interactive') text = String(m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '');
      out.push({ id: String(m.id), from: String(m.from), type, text: text.trim() });
    }
  }
  return out;
}

/** Best-effort guard against Meta redelivering the same message to the same isolate. */
const SEEN = new Map();
export function firstTime(id, now = Date.now()) {
  for (const [k, t] of SEEN) if (now - t > 3600e3 || SEEN.size > 2000) SEEN.delete(k); else break;
  if (SEEN.has(id)) return false;
  SEEN.set(id, now); return true;
}
export const _resetSeen = () => SEEN.clear();

async function graph(env, path, body, fetchImpl) {
  if (!env.WA_TOKEN || !env.WA_PHONE_NUMBER_ID) return { ok: false, skipped: true };
  const f = fetchImpl || fetch;
  try {
    const r = await f(`${GRAPH}/${encodeURIComponent(env.WA_PHONE_NUMBER_ID)}/${path}`, { method: 'POST', headers: { authorization: `Bearer ${env.WA_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status };
  } catch { return { ok: false }; }
}
export const sendText = (env, to, body, fetchImpl) => graph(env, 'messages', { messaging_product: 'whatsapp', to, type: 'text', text: { body: String(body).slice(0, 4096), preview_url: false } }, fetchImpl);
export const markRead = (env, id, fetchImpl) => graph(env, 'messages', { messaging_product: 'whatsapp', status: 'read', message_id: id }, fetchImpl);

/** Answer every new message in a verified payload. `ask(msg)` returns a string or an array of strings. */
export async function processWa(payload, env, ask, fetchImpl) {
  for (const m of parseWaPayload(payload)) {
    if (!firstTime(m.id)) continue;
    await markRead(env, m.id, fetchImpl);
    let reply;
    try { reply = await ask(m); } catch { reply = null; }
    if (!reply) continue;
    for (const part of [].concat(reply)) await sendText(env, m.from, part, fetchImpl);
  }
}

export { MAX_BODY };
