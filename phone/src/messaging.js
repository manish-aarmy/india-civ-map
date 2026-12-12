// WhatsApp (Twilio Sandbox or Meta Cloud API) and SMS conversations. One MessageSession per sender, held in memory by a Durable
// Object named by a keyed hash of the sender's number (the number itself is never stored or logged).
import { Conversation } from './brain.js';
import { s, detectLang } from './i18n.js';
import { transcribe } from './stt.js';

export const MSG_LIMITS = { perWindow: 15, windowMs: 10 * 60 * 1000, perDay: 80 };
const MAX_REPLY = 1500; // Twilio's limit for one WhatsApp/SMS body is 1,600 characters

export class SlidingLimit {
  constructor(max, ms, now = () => Date.now()) { Object.assign(this, { max, ms, now, hits: [] }); }
  take() { const t = this.now(); this.hits = this.hits.filter(x => t - x < this.ms); if (this.hits.length >= this.max) return false; this.hits.push(t); return true; }
  snapshot() { return [...this.hits]; }
  restore(arr) { this.hits = (Array.isArray(arr) ? arr : []).filter(x => typeof x === 'number' && Number.isFinite(x)); }
}

export class MessageSession {
  constructor({ data, llm = null, now = () => Date.now() }) {
    this.conv = new Conversation({ data, llm });
    this.short = new SlidingLimit(MSG_LIMITS.perWindow, MSG_LIMITS.windowMs, now);
    this.day = new SlidingLimit(MSG_LIMITS.perDay, 24 * 3600 * 1000, now);
    this.calls = new SlidingLimit(3, 3600 * 1000, now);
    this.callsDay = new SlidingLimit(10, 24 * 3600 * 1000, now);
    this.disclaimed = false;
    this._notified = false;
  }

  snapshot() { return { short: this.short.snapshot(), day: this.day.snapshot() }; }
  restore(snap) {
    if (!snap) return;
    this.short.restore(snap.short);
    this.day.restore(snap.day);
  }

  allowCall() { return this.calls.take() && this.callsDay.take(); }

  /** @param {{body?: string, numMedia?: number, mediaUrl?: string, mediaType?: string, maxReply?: number, textOnly?: boolean, defaultLang?: string}} m
   *  maxReply: characters per outgoing message (Meta allows 4,096; Twilio 1,600). textOnly: the channel cannot fetch media. */
  async handle(m, env = {}, { fetchImpl } = {}) {
    const max = Math.min(Number(m.maxReply) || MAX_REPLY, 4000);
    if (m.defaultLang && !this.conv.lang && !detectLang(m.body)) this.conv.lang = m.defaultLang; // WhatsApp (Meta): Kannada until the user's script says otherwise
    const lang0 = detectLang(m.body) || this.conv.lang || 'en';
    const limited = !this.short.take() || !this.day.take();
    if (limited) {
      if (m.quietAfterLimit && this._notified) return null;
      this._notified = true;
      return s(lang0, 'rateLimited');
    }
    this._notified = false;
    let body = String(m.body || '').trim(), heard = '';
    if (m.unsupported && !body) {
      const lang = this.conv.lang || m.defaultLang || 'kn';
      let key = 'unsupportedMedia';
      if (m.unsupported === 'audio' || m.unsupported === 'voice') key = 'unsupportedAudio';
      else if (m.unsupported === 'location') key = 'unsupportedLocation';
      return this.wrap(s(lang, key) + '\n\n' + s(lang, 'menu'), lang, '', max);
    }
    if (!body && Number(m.numMedia) > 0) {
      if (m.textOnly) return this.wrap(s(lang0, 'textOnly'), lang0, '', max);
      if (!/^audio\//i.test(m.mediaType || '')) return this.wrap(s(lang0, 'mediaOnly'), lang0, '', max);
      const tr = await transcribe(env, m.mediaUrl, { fetchImpl, hintLang: this.conv.lang || undefined });
      if (!tr) return this.wrap(s(lang0, 'voiceNoteFail'), lang0, '', max);
      body = tr.text; heard = tr.text;
      if (!detectLang(body) && ['kn', 'hi', 'en'].includes(tr.lang)) this.conv.lang = tr.lang;
    }
    const a = await this.conv.answer(body);
    // LLM answers use **bold** (web markdown); WhatsApp bold is *one star*.
    a.text = a.text.replace(/\*\*(.+?)\*\*/g, '*$1*');
    const text = heard ? `${s(a.lang, 'voiceNoteHeard', heard)}\n\n${a.text}` : a.text;
    return this.wrap(text, a.lang, a.kind, max);
  }

  wrap(text, lang, kind = '', max = MAX_REPLY) {
    const head = this.disclaimed ? '' : `_${s(lang, 'disclaimer')}_\n\n`;
    this.disclaimed = true;
    if (kind === 'emergency') return splitMessages(text + (head ? `\n\n${head.trim()}` : ''), max); // helplines always first
    const foot = kind === 'check_result' ? '' : `\n\n_${s(lang, 'footer')}_`; // the result already ends with the shared disclaimer
    return splitMessages(head + text + foot, max);
  }
}

/** Twilio allows 1,600 characters per WhatsApp/SMS body; longer replies go out as up to 3 messages, split between paragraphs. */
export function splitMessages(text, max = MAX_REPLY, most = 3) {
  if (text.length <= max) return text;
  const out = []; let cur = '';
  for (const para of text.split('\n\n')) {
    const p = para.length > max ? para.slice(0, max - 1) + '…' : para;
    if (cur && (cur + '\n\n' + p).length > max) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
  }
  if (cur) out.push(cur);
  if (out.length > most) { out.length = most; out[most - 1] = out[most - 1].slice(0, max - 1) + '…'; }
  return out;
}
