// Deterministic safety checks that run before and after any "brain" (offline rules or an LLM).
// They do not depend on a model following instructions.

// Letters/marks so "word boundary" also works in Indian scripts (JS \b only knows ASCII).
const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}\\p{M}])';
// One boundary pair around the whole group (not one per word): same matches, far cheaper to compile on slow phones.
const w = list => new RegExp(B + '(?:' + list.map(x => '(?:' + x + ')').join('|') + ')' + E, 'iu');

// Caste, religion, crime, affidavits: never answered, in any of the six site languages (plus common romanised Hindi).
export const BLOCKED = w([
  'caste[s]?', 'casteism', 'jati', 'jaati', 'jaat', 'sc/st', '(?:sc|st|obc) (?:population|category|categories|community|communities|people|households|reservation|share)', 'obc', 'scheduled (?:caste|tribe)s?', 'dalits?', 'brahmins?', 'savarna', 'reservation category',
  'religions?', 'religious', 'dharma?', 'hindus?', 'muslims?', 'christians?', 'sikhs?', 'jains?', 'buddhists?', 'parsis?', 'minorit(?:y|ies)', 'communal', 'mosques? count',
  'crimes?', 'criminal', 'murders?', 'rapes?', 'thefts?', 'robbery', 'firs?', 'police cases?', 'ncrb', 'riots?',
  'affidavits?', 'criminal record', 'net worth', 'assets? of (?:the )?(?:mla|mp|candidate|minister)',
  'जाति', 'जात', 'जातीय', 'दलित', 'आरक्षण वर्ग', 'धर्म', 'धार्मिक', 'हिंदू', 'हिन्दू', 'मुस्लिम', 'मुसलमान', 'ईसाई', 'सिख', 'अल्पसंख्यक', 'सांप्रदायिक',
  'अपराध', 'अपराधों', 'हत्या', 'बलात्कार', 'चोरी', 'गुन्हा', 'गुन्हे', 'दंगा', 'दंगे', 'हलफनामा', 'शपथपत्र', 'शपथ पत्र', 'प्रतिज्ञापत्र',
  'சாதி', 'மதம்', 'குற்றம்', 'குற்றங்கள்', 'கொலை',
  'కులం', 'కుల', 'మతం', 'నేరం', 'నేరాలు', 'హత్య',
  'জাত', 'জাতপাত', 'বর্ণ', 'ধর্ম', 'অপরাধ', 'খুন', 'হলফনামা',
]);

export const EMERGENCY = w(['emergency', 'ambulance', 'accident', 'fire', 'heart attack', 'suicide', 'kill myself', 'help me now', 'बचाओ', 'आपातकाल', 'एम्बुलेंस', 'दुर्घटना', 'आग', 'आत्महत्या', 'அவசரம்', 'అత్యవసరం', 'জরুরি']);
const SELF_HARM = w(['suicide', 'kill myself', 'end my life', 'आत्महत्या', 'मरना चाहता', 'मरना चाहती']);

// Asking for an officer's / politician's NAME or personal contact: answered at office level only.
export const OFFICER = /\b(who is|name of|naam|phone|mobile|number of|contact of|email of)\b.*\b(collector|dm|district magistrate|deputy commissioner|sp|superintendent|commissioner|mla|mp|tehsildar|bdo|judge|officer|minister)\b|\b(collector|dm|district magistrate|sp|mla|mp|tehsildar|bdo)\b.*\b(name|kaun|phone|mobile|number|email)\b|(कलेक्टर|जिलाधिकारी|डीएम|एसपी|विधायक|सांसद|तहसीलदार).*(कौन|नाम|नंबर|फोन)|(कौन|नाम).*(कलेक्टर|जिलाधिकारी|डीएम|एसपी|विधायक|सांसद)/iu;

const AADHAAR = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;
const PHONE = /(?:\+?91[\s-]?)?(?<!\d)[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;

/** Remove personal identifiers from what the user typed before it goes anywhere (LLM provider included). */
export function redactPII(text) {
  let n = 0;
  const r = String(text).replace(EMAIL, () => (n++, '[email removed]')).replace(PAN, () => (n++, '[PAN removed]'))
    .replace(AADHAAR, () => (n++, '[number removed]')).replace(PHONE, () => (n++, '[number removed]'));
  return { text: r, removed: n };
}

/** Classify a message before answering. */
export function classify(text) {
  const t = String(text || '');
  if (SELF_HARM.test(t)) return 'self_harm';
  if (EMERGENCY.test(t)) return 'emergency';
  if (BLOCKED.test(t)) return 'blocked';
  if (OFFICER.test(t)) return 'officer';
  return null;
}

/** Scrub any output: no personal emails or 10+ digit numbers, whatever the brain produced. */
export function scrubOutput(text) {
  return String(text).replace(EMAIL, '[email removed]').replace(/(?:\+?91[\s-]?)?(?<!\d)(?:\d[\s-]?){10,}(?!\d)/g, m => (m.replace(/\D/g, '').length >= 10 ? '[number removed]' : m));
}

// Numbers an answer may use without a tool result (helplines, the RTI Act's fixed rules, list markers).
const ALWAYS_OK = new Set(['112', '181', '1098', '108', '14416', '14567', '1930', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '2005', '2012', '30', '48', '90', '0']);

function numbersIn(s) {
  const out = [];
  String(s).replace(/(?<![\w.])(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?/g, (m, a, b) => { out.push(Number(a.replace(/,/g, '') + (b ? '.' + b : ''))); return m; });
  return out;
}

/**
 * Every number in an LLM answer must come from the tool results of this turn (allowing rounding and
 * lakh/crore/thousand conversions). Returns the numbers that could not be matched.
 */
export function ungroundedNumbers(answer, toolResults) {
  const pool = new Set();
  const walk = v => {
    if (v == null) return;
    if (typeof v === 'number') pool.add(v);
    else if (typeof v === 'string') numbersIn(v).forEach(x => pool.add(x));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(toolResults);
  const vals = [...pool];
  const body = String(answer).replace(/^\s*\d+[.)]\s/gm, ' ').replace(/https?:\/\/\S+/g, ' ');
  const bad = [];
  const re = /(?<![\w.])(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?(\s*(?:lakh|crore|million|thousand|k\b))?/gi;
  let m;
  while ((m = re.exec(body))) {
    const raw = m[0];
    let x = Number(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : ''));
    const mult = (m[3] || '').trim().toLowerCase();
    if (!mult && ALWAYS_OK.has(String(x))) continue;
    const scale = { lakh: 1e5, crore: 1e7, million: 1e6, thousand: 1e3, k: 1e3 }[mult] || 1;
    const ok = vals.some(v => {
      if (v === x) return true;
      const target = x * scale;
      if (scale > 1) return Math.abs(v - target) <= Math.max(0.051 * scale, Math.abs(v) * 0.005);
      return Math.abs(v - x) < 0.051 || (Number.isInteger(x) && Math.abs(v - x) < 0.5 && !Number.isInteger(v));
    });
    if (!ok) bad.push(raw.trim());
  }
  return bad;
}
