// One answer path for calls and WhatsApp/SMS, in this order:
//   1. emergency helplines (deterministic, src/safety.js)   2. language switch   3. menu / greeting
//   4. pilot schemes (src/schemes, pluggable rules)          5. the website's engine (civic-tools ChatAgent: same
//      guards, same data, same free-model Worker as voiceless.in)   6. a polite, bounded out-of-scope reply.
import { ChatAgent, toPlain, classify, OpenAICompatibleLLM } from '../../civic-tools/src/index.js';
import { safetyReply } from './safety.js';
import { createSchemeModule } from './schemes/index.js';
import { s, detectLang, requestedLang, MENU, STOP, DEFAULT_LANG } from './i18n.js';

export const PILOT_DISTRICT = { code: 525, name: 'Bengaluru Urban', state: 'Karnataka' };
export const DISTRICT_NAMES = { en: 'Bengaluru Urban', hi: 'बेंगलुरु अर्बन', kn: 'ಬೆಂಗಳೂರು ನಗರ' };

// Topics the website engine answers from government data (EN / HI / KN). Anything else gets the polite fallback,
// so "who won the cricket match" never turns into random district statistics.
// INTERFACE NOTE: the website is getting its own out-of-scope fallback in civic-tools (parallel task); when it lands,
// prefer its classifier here and keep this list as the phone's extra filter.
const IN_SCOPE = /(?<![a-z])(water|tap|literacy|literate|population|people|rain|rainfall|bank|banks|jobs?|unemployment|work|health|hospital|electricity|power|school|schools|crop|crops|complain\w*|grievance|rti|right to information|schemes?|yojana|office|offices|collector\w*|tahsildar|district|facts|data|statistics|sources?|anganwadi|nrega|mgnrega)(?![a-z])|पानी|नल|साक्षरता|जनसंख्या|आबादी|बारिश|वर्षा|बैंक|रोज़गार|रोजगार|बेरोज़गारी|स्वास्थ्य|अस्पताल|बिजली|स्कूल|फ़सल|फसल|शिकायत|आरटीआई|सूचना का अधिकार|योजना|कार्यालय|दफ़्तर|ज़िला|जिला|ನೀರು|ನಲ್ಲಿ|ಸಾಕ್ಷರತೆ|ಜನಸಂಖ್ಯೆ|ಮಳೆ|ಬ್ಯಾಂಕ್|ಉದ್ಯೋಗ|ನಿರುದ್ಯೋಗ|ಆರೋಗ್ಯ|ಆಸ್ಪತ್ರೆ|ವಿದ್ಯುತ್|ಶಾಲೆ|ಬೆಳೆ|ದೂರು|ಆರ್‌ಟಿಐ|ಮಾಹಿತಿ ಹಕ್ಕು|ಯೋಜನೆ|ಕಚೇರಿ|ಜಿಲ್ಲೆ/i;

/** LLM through the existing ask-my-district Worker (OpenRouter ":free" models only, key stays in that Worker). */
export function makeLLM(env, { timeoutMs = 9000 } = {}) {
  if (env.USE_LLM === '0' || !(env.ASK || env.ASK_URL)) return null;
  const base = (env.ASK_URL || 'https://ask-my-district.voiceless-in.workers.dev/v1').replace(/\/$/, '');
  const fetchImpl = (url, init = {}) => {
    const req = new Request(url, { ...init, headers: { ...(init.headers || {}), origin: 'https://voiceless.in' }, signal: AbortSignal.timeout(timeoutMs) });
    return env.ASK ? env.ASK.fetch(req) : fetch(req);
  };
  return new OpenAICompatibleLLM({ provider: 'proxy', baseUrl: base, model: 'auto', fetchImpl, maxRounds: 3 });
}

export class Conversation {
  /** @param {{data: any, llm?: any, schemes?: any}} deps */
  constructor({ data, llm = null, schemes = null }) {
    this.agent = new ChatAgent({ data, llm });
    this.agent.ctx = { ...PILOT_DISTRICT };
    this.schemes = schemes || createSchemeModule();
    this.lang = null;      // set by the first message that shows a language, or by an explicit choice
    this.scheme = null;    // last scheme talked about, so "documents?" works as a follow-up
    this.greeted = false;
    this.check = null;     // a running eligibility check: {id, answers}; answers live in memory only and are dropped at the end
  }

  setDistrict(d) { Object.assign(this.agent.ctx, { code: d.code, name: d.name, state: d.state }); }
  async findDistrict(text) { const r = await this.agent.tools.findDistrict({ query: String(text || '').slice(0, 80) }); return r.status === 'found' && r.score >= 0.84 ? r.district : null; }

  /**
   * @param {string} raw  what the person typed or said
   * @param {{spoken?: boolean, lang?: string}} opts  spoken=true: short answer for calls, no URLs or lists
   * @returns {Promise<{kind: string, lang: string, text: string}>}
   */
  async answer(raw, { spoken = false, lang: forced } = {}) {
    const text = String(raw || '').slice(0, 600);
    const lang = forced || detectLang(text) || this.lang || DEFAULT_LANG;
    if (!forced && detectLang(text)) this.lang = lang;
    const out = (kind, t, l = lang) => ({ kind, lang: l, text: t });

    const sos = safetyReply(text, lang, { spoken });
    if (sos) return out('emergency', sos.text);

    if (this.check && !spoken) {
      const qLang = this.check.lang || lang;
      if (STOP.test(text) || MENU.test(text)) { this.check = null; return out('check', `${s(qLang, 'checkStopped')}\n\n${s(qLang, 'menu')}`, qLang); }
      if (this.schemes.answer(this.check, text).ok) {
        const next = this.schemes.question(this.check, qLang);
        if (next) return out('check', next, qLang);
        const res = this.schemes.result(this.check, qLang);
        this.check = null; // answers are not kept after the result
        return out('check_result', res, qLang);
      }
      if (!this.schemes.match(text) && !requestedLang(text)) return out('check', `${this.schemes.needAnswer(qLang)}\n\n${this.schemes.question(this.check, qLang)}`, qLang);
      this.check = null; // they moved on to another topic
    }

    const want = requestedLang(text);
    if (want) { this.lang = want; return out('language', spoken ? s(want, 'langSet') : `${s(want, 'langSet')}\n\n${s(want, 'menu')}`, want); }

    if (MENU.test(text) || !text.trim()) return out('menu', spoken ? s(lang, 'sayMore') : `${s(lang, 'welcome')}\n\n${s(lang, 'menu')}`);

    const facet = this.schemes.facet(text);
    const id = this.schemes.match(text) || (this.scheme && facet ? this.scheme : null);
    if (!id && facet && text.length < 40) return out('menu', spoken ? s(lang, 'whichScheme') : s(lang, 'menu'));
    if (id) {
      this.scheme = id;
      if (facet === 'check') {
        if (spoken) return out('scheme', `${this.schemes.spoken(id, lang)} ${s(lang, 'checkOnWhatsApp')}`);
        this.check = { ...this.schemes.startCheck(id), lang }; // the check stays in the language it started in
        return out('check', `*${this.schemes.name(id, lang)}*\n\n${this.schemes.question(this.check, lang)}`);
      }
      return out('scheme', spoken ? this.schemes.spoken(id, lang, facet) : this.schemes.text(id, lang, facet, facet ? '' : s(lang, 'more')));
    }

    const guard = classify(text);
    const district = guard ? null : await this.findDistrict(text);
    if (guard === 'blocked' || guard === 'officer' || district || IN_SCOPE.test(text)) {
      const a = await this.agent.ask(text, lang);
      let t = toPlain(a);
      // The offline engine speaks the site's languages; Kannada answers fall back to English for now (the LLM path answers in Kannada).
      const englishOnly = lang === 'kn' && !/[\u0C80-\u0CFF]/.test(t);
      if (spoken) t = shortSpoken(t);
      else if (englishOnly) t = `${s('kn', 'engineInEnglish')}\n${t}`;
      return out(a.kind === 'blocked' || a.kind === 'officer' ? a.kind : 'engine', t, englishOnly && spoken ? 'en' : lang);
    }
    return out('fallback', s(lang, spoken ? 'fallbackSpoken' : 'fallback'));
  }
}

/** Calls: first two sentences/lines, no URLs or markdown, then the source by name. */
export function shortSpoken(t) {
  const lines = String(t).split('\n').map(x => x.trim()).filter(Boolean);
  const src = lines.find(l => /^(sources?|स्रोत|ಮೂಲ)\s*:/i.test(l));
  const body = lines.filter(l => l !== src).map(l => l.replace(/^[-•*]\s*/, '').replace(/https?:\/\/\S+/g, '').replace(/\*+/g, '').replace(/\s+—\s+.*$/, '').trim()).filter(Boolean);
  let say = body.slice(0, 3).map(l => l.replace(/[:;,]\s*$/, '')).join('. ').replace(/\.\.+/g, '.');
  if (say.length > 320) say = say.slice(0, 320).replace(/\s+\S*$/, '') + '.';
  const first = src ? src.replace(/https?:\/\/\S+/g, '').split(';')[0].replace(/^(sources?)\s*:/i, 'Source:').trim() : '';
  return `${say}${/[.!?।]$/.test(say) ? '' : '.'}${first ? ' ' + first + '.' : ''}`.replace(/\s+/g, ' ').trim();
}
