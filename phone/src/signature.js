// X-Twilio-Signature check with WebCrypto (Workers and Node 20+), no SDK.
// HMAC-SHA1 over the full URL followed by each POST parameter name+value sorted by name, keyed with the
// account's Auth Token, base64. ConversationRelay signs its WebSocket handshake over the wss:// URL.
const enc = new TextEncoder();

export async function computeSignature(authToken, url, params = {}) {
  const data = Object.keys(params).sort().reduce((acc, k) => acc + k + (params[k] ?? ''), url);
  const key = await crypto.subtle.importKey('raw', enc.encode(authToken), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  let bin = ''; for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** URL forms Twilio may have signed: as configured, with/without the default port, and wss:// for the socket. */
export function urlCandidates(url, { ws = false } = {}) {
  const out = new Set();
  const add = u => { out.add(u); try { const x = new URL(u); if (x.port) { x.port = ''; out.add(x.toString()); } else { x.port = x.protocol === 'http:' || x.protocol === 'ws:' ? '80' : '443'; out.add(x.toString()); } } catch { /* keep */ } };
  add(url);
  if (ws) add(url.replace(/^http(s?):/, 'ws$1:'));
  return [...out];
}

export async function validSignature(authToken, signature, url, params = {}, opts = {}) {
  if (!authToken || !signature) return false;
  for (const u of urlCandidates(url, opts)) if (safeEq(await computeSignature(authToken, u, params), signature)) return true;
  return false;
}

function safeEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
