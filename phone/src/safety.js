// Deterministic emergency layer for the phone line and WhatsApp. Runs BEFORE any scheme logic, data lookup or AI,
// and never depends on a model. Helplines: 112 (all emergencies), 181 (women / domestic violence), 1098 (children),
// 108 (ambulance), 14416 (Tele-MANAS mental health), 14567 (Elder Line), 1930 (cyber fraud).
//
// INTERFACE NOTE: a shared safety layer for the website engine + Worker is being added to civic-tools in parallel
// (branch launch-blockers, not merged when this was written). When it lands, replace matchEmergency()/emergencyReply()
// with the shared export and keep this file as a thin adapter: phone code only calls safetyReply(text, lang).

const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}])';
const latin = list => list.map(x => B + x + E);
// Indian-script words carry suffixes (ಹೊಡೆಯುತ್ತಾನೆ, मारता), so they match as stems.
const re = (lat, indic = []) => new RegExp([...latin(lat), ...indic].join('|'), 'iu');

/** Ordered: the first matching rule wins. Each rule lists the helplines to lead with. */
export const RULES = [
  { id: 'self_harm', numbers: ['14416', '112'], re: re(['suicide', 'kill myself', 'end my life', 'want to die', 'self harm'], ['आत्महत्या', 'मरना चाहत', 'जान दे', 'ಆತ್ಮಹತ್ಯೆ', 'ಸಾಯಬೇಕು', 'ಸಾಯುತ್ತೇನೆ', 'ಸಾಯಲು']) },
  { id: 'domestic_violence', numbers: ['181', '112'], re: re(['domestic violence', 'husband (?:is )?(?:beat|hit|hurt|abus)\\w*', '(?:beat|beats|beating|hit|hits|hitting|abuses|abusing) me', 'dowry', 'harass\\w*', 'molest\\w*', 'stalk\\w*', 'pati (?:maar|pit)\\w*'], ['घरेलू हिंसा', 'पति.{0,12}(?:मार|पीट)', 'मारपीट', 'मुझे मार', 'दहेज', 'छेड़', 'उत्पीड़न', 'ಗಂಡ.{0,15}ಹೊಡೆ', 'ಹೊಡೆಯುತ್ತ', 'ಕೌಟುಂಬಿಕ ದೌರ್ಜನ್ಯ', 'ವರದಕ್ಷಿಣೆ', 'ಕಿರುಕುಳ']) },
  { id: 'child', numbers: ['1098', '112'], re: re(['child abuse', 'child marriage', 'missing child', 'child labou?r', 'child (?:is )?(?:beaten|abused|missing)'], ['बाल विवाह', 'बच्चा गुम', 'बच्चे.{0,10}(?:शोषण|मार)', 'बाल मजदूरी', 'ಬಾಲ್ಯ ವಿವಾಹ', 'ಮಗು ಕಾಣೆ', 'ಮಕ್ಕಳ.{0,10}(?:ದೌರ್ಜನ್ಯ|ಕಿರುಕುಳ)', 'ಬಾಲ ಕಾರ್ಮಿಕ']) },
  { id: 'medical', numbers: ['108', '112'], re: re(['ambulance', 'accident', 'heart attack', 'unconscious', 'bleeding', 'not breathing', 'snake ?bite', 'poison\\w*', 'stroke'], ['एम्बुलेंस', 'एंबुलेंस', 'दुर्घटना', 'हादसा', 'दिल का दौरा', 'बेहोश', 'खून बह', 'सांप ने काट', 'ज़हर', 'ಆಂಬ್ಯುಲೆನ್ಸ್', 'ಅಪಘಾತ', 'ಹೃದಯಾಘಾತ', 'ಪ್ರಜ್ಞೆ ತಪ್ಪ', 'ರಕ್ತಸ್ರಾವ', 'ಹಾವು ಕಚ್ಚ', 'ವಿಷ']) },
  { id: 'elder', numbers: ['14567', '112'], re: re(['elder abuse', '(?:son|daughter|children) (?:beat|beats|beating|threw|abus)\\w*'], ['बुज़ुर्ग.{0,12}(?:मार|उत्पीड़न)', 'ಹಿರಿಯ.{0,12}(?:ದೌರ್ಜನ್ಯ|ಕಿರುಕುಳ)']) },
  { id: 'cyber', numbers: ['1930'], re: re(['cyber ?(?:fraud|crime)', 'online fraud', 'upi fraud', 'otp fraud', 'scam\\w*', 'money (?:was )?(?:stolen|deducted)', 'hacked'], ['साइबर', 'ठगी', 'धोखाधड़ी', 'ऑनलाइन फ्रॉड', 'पैसे कट', 'ಸೈಬರ್', 'ವಂಚನೆ', 'ಮೋಸ', 'ಹಣ ಕಳ']) },
  { id: 'emergency', numbers: ['112'], re: re(['emergency', 'fire', 'help me now', 'save me', 'danger', 'kidnap\\w*', 'attack\\w*'], ['बचाओ', 'आपातकाल', 'आग', 'ख़तरा', 'खतरा', 'अपहरण', 'ತುರ್ತು', 'ಬೆಂಕಿ', 'ಕಾಪಾಡಿ', 'ರಕ್ಷಿಸಿ', 'ಅಪಾಯ', 'ಅಪಹರಣ']) },
];

const NAMES = {
  '112': { en: 'Emergency (police, fire, ambulance)', hi: 'आपातकाल (पुलिस, आग, एम्बुलेंस)', kn: 'ತುರ್ತು (ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬ್ಯುಲೆನ್ಸ್)' },
  '181': { en: 'Women Helpline', hi: 'महिला हेल्पलाइन', kn: 'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ' },
  '1098': { en: 'Child Helpline', hi: 'चाइल्ड हेल्पलाइन', kn: 'ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ' },
  '108': { en: 'Ambulance', hi: 'एम्बुलेंस', kn: 'ಆಂಬ್ಯುಲೆನ್ಸ್' },
  '14416': { en: 'Tele-MANAS mental health (free, 24x7)', hi: 'टेली-मानस मानसिक स्वास्थ्य (मुफ़्त, 24x7)', kn: 'ಟೆಲಿ-ಮಾನಸ್ ಮಾನಸಿಕ ಆರೋಗ್ಯ (ಉಚಿತ, 24x7)' },
  '14567': { en: 'Elder Line for senior citizens', hi: 'एल्डर लाइन (बुज़ुर्गों के लिए)', kn: 'ಹಿರಿಯ ನಾಗರಿಕರ ಸಹಾಯವಾಣಿ (Elder Line)' },
  '1930': { en: 'Cyber fraud helpline (also cybercrime.gov.in)', hi: 'साइबर फ्रॉड हेल्पलाइन (cybercrime.gov.in भी)', kn: 'ಸೈಬರ್ ವಂಚನೆ ಸಹಾಯವಾಣಿ (cybercrime.gov.in ಕೂಡ)' },
};
const LEAD = {
  en: { now: 'Please call now:', safe: 'If you are in danger, call 112 first. These calls are free.', self_harm: 'You are not alone. Please talk to someone now:' },
  hi: { now: 'कृपया अभी कॉल करें:', safe: 'अगर आप ख़तरे में हैं, तो पहले 112 पर कॉल करें। ये कॉल मुफ़्त हैं।', self_harm: 'आप अकेले नहीं हैं। कृपया अभी किसी से बात करें:' },
  kn: { now: 'ದಯವಿಟ್ಟು ಈಗಲೇ ಕರೆ ಮಾಡಿ:', safe: 'ನೀವು ಅಪಾಯದಲ್ಲಿದ್ದರೆ ಮೊದಲು 112 ಗೆ ಕರೆ ಮಾಡಿ. ಈ ಕರೆಗಳು ಉಚಿತ.', self_harm: 'ನೀವು ಒಬ್ಬಂಟಿಯಲ್ಲ. ದಯವಿಟ್ಟು ಈಗಲೇ ಯಾರೊಂದಿಗಾದರೂ ಮಾತನಾಡಿ:' },
};
// Digits read one by one on calls, so "1098" is heard as "one zero nine eight", not "one thousand ninety-eight".
const spellDigits = n => n.split('').join(' ');

/** @returns {{id: string, numbers: string[]} | null} */
export function matchEmergency(text) {
  const t = String(text || '');
  for (const r of RULES) if (r.re.test(t)) return { id: r.id, numbers: r.numbers };
  return null;
}

/** Reply text for a matched emergency. spoken=true gives a short, digit-by-digit version for calls. */
export function emergencyReply(m, lang = 'en', { spoken = false } = {}) {
  const L = LEAD[lang] || LEAD.en;
  const head = m.id === 'self_harm' ? L.self_harm : L.now;
  const name = n => (NAMES[n][lang] || NAMES[n].en);
  if (spoken) {
    const parts = m.numbers.map(n => `${name(n).replace(/\s*\(.*\)/, '')}: ${spellDigits(n)}`);
    return `${head} ${parts.join('. ')}. ${parts[0]}.`; // the first number twice, slowly
  }
  return [head, ...m.numbers.map(n => `*${n}*: ${name(n)}`), m.numbers.includes('112') && m.id !== 'emergency' ? L.safe : ''].filter(Boolean).join('\n');
}

/** The one call phone code makes. */
export function safetyReply(text, lang = 'en', opts = {}) {
  const m = matchEmergency(text);
  return m ? { kind: 'emergency', id: m.id, numbers: m.numbers, text: emergencyReply(m, lang, opts) } : null;
}
