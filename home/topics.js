// Topic labels for privacy-safe counts (P1-1). The page sends only one of these fixed labels, never the question text;
// the Worker accepts nothing else (it imports this list). Keyword rules in English, Hindi and Kannada (+ a few Latin
// spellings); anything else is "other". Order matters: the first match wins.
export const TOPICS = ['safety', 'politics', 'ration', 'pension', 'pm_kisan', 'health', 'police', 'water', 'electricity', 'jobs', 'education',
  'literacy', 'population', 'complaint', 'rti', 'mp_mla', 'election', 'office', 'documents', 'housing', 'roads', 'weather', 'bank', 'land', 'schemes', 'map', 'other'];
const RULES = [
  ['ration', /ration|राशन|ರೇಷನ್|ಪಡಿತರ/iu],
  ['pension', /pension|पेंशन|पेन्शन|ಪಿಂಚಣಿ|ಪೆನ್ಶನ್/iu],
  ['pm_kisan', /kisan|farmer|किसान|ರೈತ|ಕಿಸಾನ್/iu],
  ['health', /hospital|health|doctor|clinic|ayushman|अस्पताल|स्वास्थ्य|डॉक्टर|ಆಸ್ಪತ್ರೆ|ಆರೋಗ್ಯ|ವೈದ್ಯ/iu],
  ['police', /police|thana|पुलिस|थाना|ಪೊಲೀಸ್|ಠಾಣೆ/iu],
  ['water', /water|tap|पानी|नल|ನೀರು|ನಲ್ಲಿ/iu],
  ['electricity', /electric|power cut|bijli|बिजली|ವಿದ್ಯುತ್/iu],
  ['jobs', /\bjobs?\b|employment|unemploy|naukri|mgnrega|नौकरी|रोज़गार|रोजगार|ಉದ್ಯೋಗ|ಕೆಲಸ/iu],
  ['education', /school|college|education|scholarship|स्कूल|विद्यालय|शिक्षा|ಶಾಲೆ|ಶಿಕ್ಷಣ|ವಿದ್ಯಾರ್ಥಿ/iu],
  ['literacy', /literacy|साक्षरता|ಸಾಕ್ಷರತೆ/iu],
  ['population', /population|जनसंख्या|आबादी|ಜನಸಂಖ್ಯೆ/iu],
  ['complaint', /complain|grievance|cpgrams|शिकायत|ದೂರು/iu],
  ['rti', /\brti\b|right to information|सूचना का अधिकार|ಮಾಹಿತಿ ಹಕ್ಕು/iu],
  ['mp_mla', /\bmp\b|\bmla\b|member of parliament|सांसद|विधायक|ಸಂಸದ|ಶಾಸಕ/iu],
  ['election', /election|vote|voter|चुनाव|वोट|मतदाता|ಚುನಾವಣೆ|ಮತದಾರ/iu],
  ['office', /office|collector|tahsil|tehsil|कार्यालय|दफ्तर|कलेक्टर|तहसील|ಕಚೇರಿ|ಜಿಲ್ಲಾಧಿಕಾರಿ|ತಹಸೀಲ್ದಾರ್/iu],
  ['documents', /aadhaar|aadhar|pan card|certificate|birth|caste certificate|income certificate|आधार|प्रमाण|ಆಧಾರ್|ಪ್ರಮಾಣಪತ್ರ/iu],
  ['housing', /house|housing|awas|आवास|घर|ವಸತಿ|ಮನೆ/iu],
  ['roads', /road|सड़क|ರಸ್ತೆ/iu],
  ['weather', /rain|weather|monsoon|बारिश|मौसम|ಮಳೆ|ಹವಾಮಾನ/iu],
  ['bank', /bank|loan|बैंक|लोन|ऋण|ಬ್ಯಾಂಕ್|ಸಾಲ/iu],
  ['land', /land|zameen|jamin|जमीन|ज़मीन|ಭೂಮಿ|ಜಮೀನು/iu],
  ['schemes', /scheme|yojana|benefit|योजना|ಯೋಜನೆ/iu],
  ['map', /\bmap\b|नक्शा|ನಕ್ಷೆ/iu],
];
/** Topic label for a question (and the answer's kind, when known). Returns one of TOPICS. */
export function topicOf(text, kind = '') {
  if (kind === 'safety') return 'safety';
  if (kind === 'politics') return 'politics';
  const t = String(text || '');
  for (const [label, re] of RULES) if (re.test(t)) return label;
  return 'other';
}
/** Answer kinds that count as "not answered" (excluding safety answers, which always answer with helplines). */
export const isUnanswered = a => !!a && a.kind !== 'safety' && (!!a.refused || ['out_of_scope', 'error', 'not_in_data'].includes(a.kind));
