// WhatsApp (Twilio Sandbox) and SMS conversations. One MessageSession per sender, held in memory by a Durable
// Object named by a keyed hash of the sender's number (the number itself is never stored or logged).
import { Conversation } from './brain.js';
import { s, detectLang } from './i18n.js';
import { transcribe } from './stt.js';

export const MSG_LIMITS = { perWindow: 15, windowMs: 10 * 60 * 1000, perDay: 80 };
const MAX_REPLY = 1500; // Twilio's limit for one WhatsApp/SMS body is 1,600 characters

export class SlidingLimit {
  constructor(max, ms, now = () => Date.now()) { Object.assign(this, { max, ms, now, hits: [] }); }
  take() { const t = this.now(); this.hits = this.hits.filter(x => t - x < this.ms); if (this.hits.length >= this.max) return false; this.hits.push(t); return true; }
}

export class MessageSession {
  constructor({ data, llm = null, now = () => Date.now() }) {
    this.conv = new Conversation({ data, llm });
    this.short = new SlidingLimit(MSG_LIMITS.perWindow, MSG_LIMITS.windowMs, now);
    this.day = new SlidingLimit(MSG_LIMITS.perDay, 24 * 3600 * 1000, now);
    this.calls = new SlidingLimit(3, 3600 * 1000, now);
    this.callsDay = new SlidingLimit(10, 24 * 3600 * 1000, now);
    this.disclaimed = false;
  }

  allowCall() { return this.calls.take() && this.callsDay.take(); }

  /** @param {{body?: string, numMedia?: number, mediaUrl?: string, mediaType?: string}} m */
  async handle(m, env = {}, { fetchImpl } = {}) {
    const lang0 = detectLang(m.body) || this.conv.lang || 'en';
    if (!this.short.take() || !this.day.take()) return s(lang0, 'rateLimited');
    let body = String(m.body || '').trim(), heard = '';
    if (!body && Number(m.numMedia) > 0) {
      if (!/^audio\//i.test(m.mediaType || '')) return this.wrap(s(lang0, 'mediaOnly'), lang0);
      const tr = await transcribe(env, m.mediaUrl, { fetchImpl, hintLang: this.conv.lang || undefined });
      if (!tr) return this.wrap(s(lang0, 'voiceNoteFail'), lang0);
      body = tr.text; heard = tr.text;
      if (!detectLang(body) && ['kn', 'hi', 'en'].includes(tr.lang)) this.conv.lang = tr.lang;
    }
    const a = await this.conv.answer(body);
    // LLM answers use **bold** (web markdown); WhatsApp bold is *one star*.
    a.text = a.text.replace(/\*\*(.+?)\*\*/g, '*$1*');
    const text = heard ? `${s(a.lang, 'voiceNoteHeard', heard)}\n\n${a.text}` : a.text;
    return this.wrap(text, a.lang, a.kind);
  }

  wrap(text, lang, kind = '') {
    const head = this.disclaimed ? '' : `_${s(lang, 'disclaimer')}_\n\n`;
    this.disclaimed = true;
    if (kind === 'emergency') return (text + (head ? `\n\n${head.trim()}` : '')).slice(0, MAX_REPLY); // helplines always first
    const foot = `\n\n_${s(lang, 'footer')}_`;
    let out = head + text + foot;
    if (out.length > MAX_REPLY) out = (head + text).slice(0, MAX_REPLY - foot.length - 2).replace(/\s+\S*$/, '') + '…' + foot;
    return out;
  }
}
