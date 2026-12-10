// TwiML for calls (ConversationRelay) and messages. No <Record>, no transcription storage.
import { LANGS, LANG_ORDER } from './i18n.js';

export const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const attrs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}="${esc(v)}"`).join(' ');

export function relayTwiml({ wsUrl, lang = 'en' }) {
  const L = LANGS[lang];
  const languages = LANG_ORDER.map(c => LANGS[c]).map(l => `      <Language ${attrs({ code: l.code, ttsProvider: l.tts.provider, voice: l.tts.voice, transcriptionProvider: l.stt.provider, speechModel: l.stt.model })}/>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay ${attrs({ url: wsUrl, language: L.code, ttsProvider: L.tts.provider, voice: L.tts.voice, transcriptionProvider: L.stt.provider, speechModel: L.stt.model, interruptible: 'speech', dtmfDetection: 'true', hints: 'Kannada,Hindi,English,Bengaluru,ration card,PM Kisan,pension' })}>
${languages}
    </ConversationRelay>
  </Connect>
</Response>`;
}

export const sayHangupTwiml = (text, lang = 'en') => `<?xml version="1.0" encoding="UTF-8"?>
<Response><Say language="${esc(LANGS[lang]?.code || 'en-IN')}">${esc(text)}</Say><Hangup/></Response>`;

/** One reply, or several (Twilio sends each <Message> as its own WhatsApp/SMS message, in order). */
export const messageTwiml = reply => `<?xml version="1.0" encoding="UTF-8"?>
<Response>${[].concat(reply || []).filter(Boolean).map(m => `<Message>${esc(m)}</Message>`).join('')}</Response>`;
