// One phone call over ConversationRelay. Pure logic (no sockets): each handler returns the JSON messages to send
// to Twilio, so the same code runs in the Durable Object and in tests.
//
// Flow: short greeting in Kannada, Hindi and English, each with "AI-built, not official" and its key (1/2/3) ->
// language chosen by key or by saying it -> full disclaimer + "which district?" -> questions (schemes first,
// then the website engine) -> "goodbye"/0 ends the call. Emergency words jump straight to helplines at any stage.
//
// PRIVACY: Twilio's setup message carries the caller's number; we read only sessionId-free fields we need
// (none of from/to/callerName), keep state in memory for the call, and never record or log transcripts.
import { Conversation, PILOT_DISTRICT, DISTRICT_NAMES } from './brain.js';
import { safetyReply } from './safety.js';
import { LANGS, LANG_ORDER, s, requestedLang, GOODBYE } from './i18n.js';

export const LIMITS = { turns: 30, ms: 8 * 60 * 1000 };
const GREET_SHORT = {
  kn: 'ನಮಸ್ಕಾರ, ಇದು Voiceless. AI ನಿರ್ಮಿತ, ಸರ್ಕಾರಿ ಸೇವೆ ಅಲ್ಲ.',
  hi: 'नमस्ते, यह Voiceless है। AI से बना, सरकारी सेवा नहीं।',
  en: 'Hello, this is Voiceless. AI-built, not an official government service.',
};

export class VoiceCall {
  constructor({ data, llm = null, now = () => Date.now() }) {
    this.conv = new Conversation({ data, llm });
    this.now = now; this.started = now();
    this.stage = 'lang'; this.lang = 'en'; this.turns = 0; this.misses = 0; this.ended = false; this.lastSaid = '';
  }

  say(text, lang = this.lang) { this.lastSaid = text; return { type: 'text', token: text, last: true, lang: LANGS[lang].code }; }
  switchTo(lang) { this.lang = lang; this.conv.lang = lang; return { type: 'language', ttsLanguage: LANGS[lang].code, transcriptionLanguage: LANGS[lang].code }; }
  end(reason, text) { this.ended = true; return [this.say(text), { type: 'end', handoffData: JSON.stringify({ reason }) }]; }

  onSetup() {
    return LANG_ORDER.map(c => ({ type: 'text', token: `${GREET_SHORT[c] || GREET_SHORT.en} ${s(c, 'chooseLang')}`, last: true, lang: LANGS[c].code }));
  }

  chooseLang(lang) {
    this.stage = 'district';
    return [this.switchTo(lang), this.say(`${s(lang, 'callGreeting')} ${s(lang, 'askDistrict')}`)];
  }

  overLimit() { return this.turns > LIMITS.turns || this.now() - this.started > LIMITS.ms; }

  async onDtmf(digit) {
    if (this.ended) return [];
    this.turns++;
    if (this.overLimit()) return this.end('limit', s(this.lang, 'callLimit'));
    if (digit === '0') return this.end('caller-finished', s(this.lang, 'goodbye'));
    if (digit === '*' || digit === '9') return [this.say(this.lastSaid || s(this.lang, 'didNotHear'))];
    const lang = LANG_ORDER[Number(digit) - 1];
    if (lang && (this.stage === 'lang' || this.stage === 'district' || this.stage === 'ask')) return this.chooseLang(lang);
    return [];
  }

  async onPrompt(voicePrompt) {
    if (this.ended) return [];
    const text = String(voicePrompt || '').trim();
    this.turns++;
    if (this.overLimit()) return this.end('limit', s(this.lang, 'callLimit'));
    if (!text) return [this.say(s(this.lang, 'didNotHear'))];

    const sos = safetyReply(text, this.lang, { spoken: true });
    if (sos) return [this.say(sos.text)];

    const want = requestedLang(text);
    if (want && this.stage !== 'ask') return this.chooseLang(want);
    if (want) return [this.switchTo(want), this.say(s(want, 'langSet'))];

    if (this.stage === 'lang') {
      // Spoke without choosing: carry on in English (the transcription language at this point).
      this.stage = 'district';
      return [this.say(`${s('en', 'callGreeting')} ${s('en', 'askDistrict')}`, 'en')];
    }
    if (GOODBYE.test(text)) return this.end('caller-finished', s(this.lang, 'goodbye'));

    if (this.stage === 'district') {
      const d = await this.conv.findDistrict(text);
      if (d) { this.conv.setDistrict(d); this.stage = 'ask'; return [this.say(s(this.lang, 'districtSet', d.code === PILOT_DISTRICT.code ? (DISTRICT_NAMES[this.lang] || d.name) : d.name))]; }
      if (this.conv.schemes.match(text) || ++this.misses >= 2) {
        this.stage = 'ask';
        if (!this.conv.schemes.match(text)) return [this.say(s(this.lang, 'districtDefault', DISTRICT_NAMES[this.lang] || PILOT_DISTRICT.name))];
        // They asked a scheme question straight away: answer it for the pilot district.
      } else return [this.say(s(this.lang, 'districtAgain'))];
    }

    const d = await this.conv.findDistrict(text);
    if (d && text.split(/\s+/).length <= 3) { this.conv.setDistrict(d); return [this.say(s(this.lang, 'districtSet', d.name))]; }
    const a = await this.conv.answer(text, { spoken: true, lang: this.lang });
    return [this.say(a.text, LANGS[a.lang] ? a.lang : this.lang)];
  }
}
