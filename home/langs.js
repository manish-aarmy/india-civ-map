// Voiceless home: language registry. To add a language:
//   1. add one line here (code, name in its own script, English name, speech locale, chat level)
//   2. add strings/<code>.js (copy strings/en.js; any key you leave out falls back to English)
//   3. if the chat engine should answer in it offline, add it to civic-tools/src/i18n.js too
// "full" = interface, tile answers and offline chat answers in this language
// "chat" = interface and offline chat answers in this language; tile answer details in English for now
// "ui"   = interface and tile labels in this language; detailed answers in English offline
//          (the AI engine, when switched on, is asked to answer in this language)
// Every non-English string is machine-drafted and needs a native-speaker review before launch.

export const LANGS = [
  { code: 'hi', name: 'हिन्दी', en: 'Hindi', speech: 'hi-IN', level: 'full', script: /[\u0900-\u097F]/ },
  { code: 'en', name: 'English', en: 'English', speech: 'en-IN', level: 'full', script: /[A-Za-z]/ },
  { code: 'bn', name: 'বাংলা', en: 'Bengali', speech: 'bn-IN', level: 'chat', script: /[\u0980-\u09FF]/ },
  { code: 'mr', name: 'मराठी', en: 'Marathi', speech: 'mr-IN', level: 'chat', script: /[\u0900-\u097F]/ },
  { code: 'te', name: 'తెలుగు', en: 'Telugu', speech: 'te-IN', level: 'chat', script: /[\u0C00-\u0C7F]/ },
  { code: 'ta', name: 'தமிழ்', en: 'Tamil', speech: 'ta-IN', level: 'chat', script: /[\u0B80-\u0BFF]/ },
  { code: 'gu', name: 'ગુજરાતી', en: 'Gujarati', speech: 'gu-IN', level: 'ui', script: /[\u0A80-\u0AFF]/ },
  { code: 'kn', name: 'ಕನ್ನಡ', en: 'Kannada', speech: 'kn-IN', level: 'full', script: /[\u0C80-\u0CFF]/ },
  { code: 'ml', name: 'മലയാളം', en: 'Malayalam', speech: 'ml-IN', level: 'ui', script: /[\u0D00-\u0D7F]/ },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', en: 'Punjabi', speech: 'pa-IN', level: 'ui', script: /[\u0A00-\u0A7F]/ },
];
export const byCode = c => LANGS.find(l => l.code === c) || null;

/** Suggest a language from the browser's list (navigator.languages). Falls back to English. */
export function suggestLang(list = []) {
  for (const raw of list || []) {
    const base = String(raw || '').toLowerCase().split(/[-_]/)[0];
    if (byCode(base)) return base;
  }
  return 'en';
}

/** Load strings for a language, with every missing key falling back to English. */
const cache = new Map();
export async function loadStrings(code, importer = c => import(`./strings/${c}.js`)) {
  if (!byCode(code)) code = 'en';
  if (!cache.has('en')) cache.set('en', (await importer('en')).default);
  if (!cache.has(code)) { try { cache.set(code, (await importer(code)).default); } catch { cache.set(code, {}); } }
  const en = cache.get('en'), own = cache.get(code);
  const S = { ...en, ...own, _lang: code, _own: own };
  /** S.f(key, ...args): string or template function result */
  S.f = (k, ...a) => { const v = k in own ? own[k] : en[k]; return typeof v === 'function' ? v(...a) : v; };
  /** Did this language supply its own text for a key (vs the English fallback)? */
  S.has = k => k in own;
  return S;
}
