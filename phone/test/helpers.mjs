import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DataSource } from '../../civic-tools/src/index.js';
import worker, { SenderSession, CallSession } from '../src/worker.js';
import { computeSignature } from '../src/signature.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const localData = () => new DataSource({ loader: async rel => JSON.parse(await readFile(ROOT + rel, 'utf8')) });
export const fixture = async name => JSON.parse(await readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
export const TOKEN = 'test_auth_token_not_real';
export const HOST = 'https://voiceless-phone.example.workers.dev';

/** A fake Durable Object namespace that keeps one instance per name, like Cloudflare does. */
function ns(Cls, env) {
  const live = new Map();
  return {
    idFromName: n => n, newUniqueId: () => Math.random().toString(36).slice(2),
    get: id => { if (!live.has(id)) live.set(id, new Cls({}, env)); const inst = live.get(id); return { fetch: (u, init) => inst.fetch(u instanceof Request ? u : new Request(u, init)) }; },
    live,
  };
}
export function makeEnv(extra = {}) {
  const env = { TWILIO_AUTH_TOKEN: TOKEN, DATA_SOURCE: localData(), USE_LLM: '0', ...extra };
  env.SENDER = ns(SenderSession, env); env.CALL = ns(CallSession, env);
  return env;
}

export async function signedPost(path, params, { token = TOKEN, badSig = false } = {}) {
  const url = HOST + path;
  const sig = badSig ? 'AAAAAAAAAAAAAAAAAAAAAAAAAAA=' : await computeSignature(token, url, params);
  return new Request(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': sig }, body: new URLSearchParams(params).toString() });
}
export const waParams = (body, from = 'whatsapp:+919900000001', extra = {}) => ({ Body: body, From: from, To: 'whatsapp:+14155238886', NumMedia: '0', MessageSid: 'SM' + '0'.repeat(32), AccountSid: 'AC' + '0'.repeat(32), ...extra });
export const call = (env, req) => worker.fetch(req, env);
export const unxml = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
