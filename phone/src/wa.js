// Meta WhatsApp Cloud API channel (free test number): webhook verification, signature check, payload parsing, sending.
// Nothing here stores a message: the sender's number is only used to reply, and the per-sender session lives in memory.
import { maskPhone, scrub, log, setLogSink, memorySink } from './log.js';

export const GRAPH = 'https://graph.facebook.com/v21.0';
export const WA_MAX = 4000; // WhatsApp text bodies are limited to 4,096 characters; stay under it
export const MAX_BODY = 256 * 1024;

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

/** entry[].changes[].value.messages[] -> [{id, from, type, text, ts}]. Statuses and everything else are ignored. */
export function parseWaPayload(payload) {
  const out = [];

  try {
    if (!payload || typeof payload !== 'object' || payload.object !== 'whatsapp_business_account') return out;

    const entries = Array.isArray(payload.entry) ? payload.entry : [];
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') continue;
      const changes = Array.isArray(entry.changes) ? entry.changes : [];

      for (const change of changes) {
        if (!change || typeof change !== 'object') continue;
        if (change.field && change.field !== 'messages') continue;

        const value = change.value;
        if (!value || typeof value !== 'object') continue;
        const messages = Array.isArray(value.messages) ? value.messages : [];

        for (const message of messages) {
          if (!message || typeof message !== 'object' || Array.isArray(message)) continue;

          try {
            const id = message.id ? String(message.id) : '';
            const from = message.from ? String(message.from) : '';
            if (!id || !from || !/^\d{1,20}$/.test(from) || id.length > 200) continue;

            const type = String(message.type || '');
            let text = '';
            if (type === 'text') text = String(message.text?.body || '');
            else if (type === 'button') text = String(message.button?.text || message.button?.payload || '');
            else if (type === 'interactive') {
              text = String(
                message.interactive?.button_reply?.title ||
                message.interactive?.list_reply?.title ||
                ''
              );
            }
            if (text.length > 4096) text = text.slice(0, 4096);

            let ts = 0;
            if (message.timestamp !== undefined && message.timestamp !== null) {
              const parsed = Number(message.timestamp);
              if (Number.isFinite(parsed) && parsed > 0) ts = parsed;
            }

            out.push({ id, from, type, text: text.trim(), ts });
          } catch {
            // A malformed message must not prevent other messages being parsed.
          }
        }
      }
    }
  } catch {
    // Never throw, even for an unexpected hostile payload.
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

function normalizeOptions(arg) {
  if (typeof arg === 'function') return { fetchImpl: arg };
  return arg && typeof arg === 'object' ? arg : {};
}

async function responseErrorCode(response) {
  try {
    let data;
    if (typeof response?.json === 'function') {
      data = await response.json();
    } else if (typeof response?.text === 'function') {
      data = JSON.parse(await response.text());
    } else {
      return undefined;
    }
    const code = data?.error?.code;
    return typeof code === 'number' && Number.isFinite(code) ? code : undefined;
  } catch {
    return undefined;
  }
}

function responseHeader(response, name) {
  try {
    const headers = response?.headers;
    if (!headers) return undefined;
    if (typeof headers.get === 'function') return headers.get(name);
    return headers[name] ?? headers[name.toLowerCase()];
  } catch {
    return undefined;
  }
}

function isRetryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

/** Shared Graph API helper with bounded retry and privacy-safe logging. */
export async function graph(env, path, body, options = {}) {
  const opts = normalizeOptions(options);
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const sleep = typeof opts.sleep === 'function'
    ? opts.sleep
    : (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const retries = Number.isFinite(Number(opts.retries)) ? Math.max(0, Math.trunc(Number(opts.retries))) : 2;
  const timeoutMs = Number.isFinite(Number(opts.timeoutMs)) && Number(opts.timeoutMs) > 0
    ? Number(opts.timeoutMs)
    : 8000;

  if (!env?.WA_TOKEN || !env?.WA_PHONE_NUMBER_ID) {
    return { ok: false, skipped: true, attempts: 0 };
  }

  const url = `${GRAPH}/${encodeURIComponent(env.WA_PHONE_NUMBER_ID)}/${path}`;
  const headers = {
    authorization: `Bearer ${env.WA_TOKEN}`,
    'content-type': 'application/json'
  };
  const requestBody = JSON.stringify(body);
  const maxAttempts = retries + 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response;
    let fallbackTimer;

    try {
      // Use a referenced timer rather than AbortSignal.timeout(): Node 22 does not
      // keep the event loop alive for AbortSignal.timeout(), so a request that only
      // ends by timing out could stall forever once nothing else is pending.
      const controller = new AbortController();
      fallbackTimer = setTimeout(() => controller.abort(), timeoutMs);
      const signal = controller.signal;

      response = await fetchImpl(url, {
        method: 'POST',
        headers,
        body: requestBody,
        signal
      });
    } catch {
      if (fallbackTimer !== undefined) clearTimeout(fallbackTimer);

      if (attempt < maxAttempts) {
        const delay = 250 * (3 ** (attempt - 1));
        log('wa_send_retry', { status: 0, attempt }, 'warn');
        await sleep(delay);
        continue;
      }

      log('wa_send_failed', { status: 0, attempts: attempt }, 'error');
      return { ok: false, status: 0, attempts: attempt, permanent: false };
    } finally {
      if (fallbackTimer !== undefined) clearTimeout(fallbackTimer);
    }

    const status = Number(response?.status) || 0;
    const succeeded = status >= 200 && status < 300;

    if (succeeded) {
      // A read receipt is not a sent message, so it does not produce wa_send_ok.
      if (body?.type === 'text' && body?.to !== undefined) {
        log('wa_send_ok', { to: body.to, attempts: attempt }, 'info');
      }
      return { ok: true, status, attempts: attempt, permanent: false };
    }

    const code = await responseErrorCode(response);
    const base = { ok: false, status, attempts: attempt };
    if (code !== undefined) base.code = code;

    if (status === 401 || code === 190) {
      log('wa_token_invalid', { status, code, attempts: attempt }, 'error');
      return { ...base, permanent: true, tokenInvalid: true };
    }

    if (code === 131030) {
      log('wa_recipient_not_allowed', { status, code, attempts: attempt }, 'error');
      return { ...base, permanent: true };
    }

    if (isRetryableStatus(status) && attempt < maxAttempts) {
      let delay = 250 * (3 ** (attempt - 1));
      const retryAfterHeader = responseHeader(response, 'retry-after');
      const retryAfter = retryAfterHeader === null || retryAfterHeader === undefined ? NaN : Number(retryAfterHeader);
      if (Number.isFinite(retryAfter) && retryAfter >= 0) {
        delay = Math.min(retryAfter * 1000, 5000);
      }

      log('wa_send_retry', { status, attempt }, 'warn');
      await sleep(delay);
      continue;
    }

    log('wa_send_failed', { status, code, attempts: attempt }, 'error');
    if (status >= 400 && status < 500 && !isRetryableStatus(status)) return { ...base, permanent: true };
    return { ...base, permanent: false };
  }

  /* c8 ignore next */
  return { ok: false, status: 0, attempts: maxAttempts, permanent: false };
}

// Backwards compatible: accept a function as the final argument.
export const sendText = (env, to, body, options = {}) => {
  const opts = normalizeOptions(options);
  const text = String(body).slice(0, 4096);
  return graph(
    env,
    'messages',
    { messaging_product: 'whatsapp', to, type: 'text', text: { body: text, preview_url: false } },
    opts
  );
};

export const markRead = (env, id, options = {}) => {
  const opts = normalizeOptions(options);
  return graph(
    env,
    'messages',
    { messaging_product: 'whatsapp', status: 'read', message_id: id },
    opts
  );
};

function replyParts(reply) {
  if (reply === null || reply === undefined || reply === '') return [];
  if (Array.isArray(reply)) {
    return reply
      .filter(part => part !== null && part !== undefined && part !== '')
      .map(part => String(part));
  }
  return [String(reply)];
}

/** Answer every new message in a verified payload. `ask(msg)` returns a string or an array of strings. */
export async function processWa(payload, env, ask, opts = {}) {
  const options = typeof opts === 'function' ? { fetchImpl: opts } : (opts && typeof opts === 'object' ? opts : {});
  const {
    fetchImpl = globalThis.fetch,
    sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms)),
    retries = 2,
    now,
    errorText = null
  } = options;

  const graphOpts = { fetchImpl, sleep, retries };
  const maxAge = Number(env?.WA_MAX_AGE_SEC) || 3600;
  const messages = parseWaPayload(payload);

  let received = 0;
  let answered = 0;
  let skipped = 0;
  let failed = 0;

  for (const message of messages) {
    received++;

    let skipReason = null;
    if (message.type === 'reaction' || message.type === 'system') skipReason = 'type';
    else if (!firstTime(message.id)) skipReason = 'duplicate';
    else if (message.ts > 0 && now !== undefined && (now / 1000 - message.ts) > maxAge) skipReason = 'stale';

    if (skipReason) {
      skipped++;
      log('wa_skip', { from: message.from, reason: skipReason, type: message.type }, 'info');
      continue;
    }

    log('wa_in', { from: message.from, type: message.type }, 'info');

    try {
      // Read receipts are best-effort and must never prevent a reply.
      try {
        await markRead(env, message.id, graphOpts);
      } catch {
        // Deliberately ignored.
      }

      let reply;
      let askFailed = false;
      try {
        reply = await ask(message);
      } catch {
        askFailed = true;
        log('wa_ask_failed', { from: message.from, type: message.type }, 'error');
        reply = errorText;
      }

      const parts = replyParts(reply);

      if (askFailed && parts.length === 0) {
        failed++;
        continue;
      }

      let messageAnswered = false;
      let messageFailed = false;
      for (const part of parts) {
        const result = await sendText(env, message.from, part, graphOpts);
        if (result.ok) {
          messageAnswered = true;
        } else {
          messageFailed = true;
          if (result.permanent === true) break;
        }
      }
      if (messageAnswered) answered++;
      if (messageFailed) failed++;
    } catch {
      // Isolate failures so later messages in the same payload are still handled.
      failed++;
    }
  }

  return { received, answered, skipped, failed };
}

export { maskPhone, scrub, log, setLogSink, memorySink };
