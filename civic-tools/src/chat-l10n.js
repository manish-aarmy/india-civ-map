// Kannada and Hindi text for the fixed chat steps (complaints, RTI) and office titles.
// The English text comes from helpline-tools.js; unknown strings stay as they are.
// Machine-drafted (AI), checked by hand; native-speaker review pending.

const STEPS = {
  grievance: {
    hi: {
      'Register on the portal with your mobile number.': 'पोर्टल पर अपने मोबाइल नंबर से रजिस्टर करें।',
      'Pick the department your problem is about and describe it in a few lines: what, where, since when.': 'जिस विभाग से आपकी समस्या जुड़ी है उसे चुनें और कुछ पंक्तियों में बताएँ: क्या हुआ, कहाँ, कब से।',
      'Note down the registration number you get, and use it to track the complaint.': 'जो रजिस्ट्रेशन नंबर मिले उसे लिख लें और उसी से शिकायत की स्थिति देखें।',
      'If the reply does not solve it, CPGRAMS lets you file an appeal on the same complaint.': 'जवाब से समाधान न हो तो CPGRAMS पर उसी शिकायत की अपील कर सकते हैं।',
    },
    kn: {
      'Register on the portal with your mobile number.': 'ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ನಂಬರ್‌ನಿಂದ ನೋಂದಣಿ ಮಾಡಿ.',
      'Pick the department your problem is about and describe it in a few lines: what, where, since when.': 'ನಿಮ್ಮ ಸಮಸ್ಯೆಗೆ ಸಂಬಂಧಿಸಿದ ಇಲಾಖೆಯನ್ನು ಆರಿಸಿ ಮತ್ತು ಕೆಲವು ಸಾಲುಗಳಲ್ಲಿ ಬರೆಯಿರಿ: ಏನಾಯಿತು, ಎಲ್ಲಿ, ಯಾವಾಗಿನಿಂದ.',
      'Note down the registration number you get, and use it to track the complaint.': 'ನಿಮಗೆ ಸಿಗುವ ನೋಂದಣಿ ನಂಬರ್ ಅನ್ನು ಬರೆದಿಟ್ಟುಕೊಳ್ಳಿ ಮತ್ತು ಅದರಿಂದ ದೂರಿನ ಸ್ಥಿತಿ ನೋಡಿ.',
      'If the reply does not solve it, CPGRAMS lets you file an appeal on the same complaint.': 'ಉತ್ತರದಿಂದ ಪರಿಹಾರ ಸಿಗದಿದ್ದರೆ, CPGRAMS ನಲ್ಲಿ ಅದೇ ದೂರಿನ ಮೇಲೆ ಮೇಲ್ಮನವಿ ಸಲ್ಲಿಸಬಹುದು.',
    },
  },
  rti: {
    hi: {
      'Write a short application to the Public Information Officer (PIO) of the office that holds the information, for example the Collectorate, the Block Development Office or the Tehsil office.': 'जिस कार्यालय के पास जानकारी है, उसके जन सूचना अधिकारी (PIO) को छोटा सा आवेदन लिखें, जैसे कलेक्ट्रेट, खंड विकास कार्यालय या तहसील कार्यालय।',
      'List exactly what information or documents you want. You do not have to give a reason (Section 6(2)).': 'आपको कौन सी जानकारी या दस्तावेज़ चाहिए, वह साफ़-साफ़ लिखें। कारण बताना ज़रूरी नहीं है (धारा 6(2))।',
      'Send it by Speed Post or registered post, or hand it in, and keep a copy and the receipt.': 'इसे स्पीड पोस्ट या रजिस्टर्ड डाक से भेजें, या खुद जमा करें, और एक कॉपी और रसीद रखें।',
      'The PIO must reply within 30 days, or 48 hours if it concerns someone\'s life or liberty (Section 7(1)).': 'PIO को 30 दिन के भीतर जवाब देना होता है, और किसी की जान या आज़ादी से जुड़ी बात हो तो 48 घंटे में (धारा 7(1))।',
      'No reply, or not satisfied? File a first appeal with the First Appellate Authority of the same office within 30 days. A second appeal goes to the State Information Commission within 90 days (Section 19).': 'जवाब नहीं मिला या संतुष्ट नहीं हैं? 30 दिन के भीतर उसी कार्यालय के प्रथम अपीलीय अधिकारी को पहली अपील करें। दूसरी अपील 90 दिन के भीतर राज्य सूचना आयोग में होती है (धारा 19)।',
    },
    kn: {
      'Write a short application to the Public Information Officer (PIO) of the office that holds the information, for example the Collectorate, the Block Development Office or the Tehsil office.': 'ಮಾಹಿತಿ ಇರುವ ಕಚೇರಿಯ ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿಗೆ (PIO) ಒಂದು ಸಣ್ಣ ಅರ್ಜಿ ಬರೆಯಿರಿ, ಉದಾಹರಣೆಗೆ ಜಿಲ್ಲಾಧಿಕಾರಿ ಕಚೇರಿ, ತಾಲೂಕು ಪಂಚಾಯತಿ ಕಚೇರಿ ಅಥವಾ ತಹಸೀಲ್ದಾರ್ ಕಚೇರಿ.',
      'List exactly what information or documents you want. You do not have to give a reason (Section 6(2)).': 'ನಿಮಗೆ ಯಾವ ಮಾಹಿತಿ ಅಥವಾ ದಾಖಲೆಗಳು ಬೇಕು ಎಂದು ಸ್ಪಷ್ಟವಾಗಿ ಬರೆಯಿರಿ. ಕಾರಣ ಹೇಳುವ ಅಗತ್ಯವಿಲ್ಲ (ಸೆಕ್ಷನ್ 6(2)).',
      'Send it by Speed Post or registered post, or hand it in, and keep a copy and the receipt.': 'ಇದನ್ನು ಸ್ಪೀಡ್ ಪೋಸ್ಟ್ ಅಥವಾ ನೋಂದಾಯಿತ ಅಂಚೆಯಲ್ಲಿ ಕಳುಹಿಸಿ, ಅಥವಾ ಖುದ್ದಾಗಿ ಸಲ್ಲಿಸಿ; ಒಂದು ಪ್ರತಿ ಮತ್ತು ರಸೀದಿಯನ್ನು ಇಟ್ಟುಕೊಳ್ಳಿ.',
      'The PIO must reply within 30 days, or 48 hours if it concerns someone\'s life or liberty (Section 7(1)).': 'PIO 30 ದಿನಗಳ ಒಳಗೆ ಉತ್ತರಿಸಬೇಕು; ಯಾರದ್ದಾದರೂ ಜೀವ ಅಥವಾ ಸ್ವಾತಂತ್ರ್ಯಕ್ಕೆ ಸಂಬಂಧಿಸಿದ್ದರೆ 48 ಗಂಟೆಗಳ ಒಳಗೆ (ಸೆಕ್ಷನ್ 7(1)).',
      'No reply, or not satisfied? File a first appeal with the First Appellate Authority of the same office within 30 days. A second appeal goes to the State Information Commission within 90 days (Section 19).': 'ಉತ್ತರ ಬರಲಿಲ್ಲವೇ ಅಥವಾ ತೃಪ್ತಿ ಇಲ್ಲವೇ? 30 ದಿನಗಳ ಒಳಗೆ ಅದೇ ಕಚೇರಿಯ ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ಪ್ರಾಧಿಕಾರಕ್ಕೆ ಮೊದಲ ಮೇಲ್ಮನವಿ ಸಲ್ಲಿಸಿ. ಎರಡನೇ ಮೇಲ್ಮನವಿ 90 ದಿನಗಳ ಒಳಗೆ ರಾಜ್ಯ ಮಾಹಿತಿ ಆಯೋಗಕ್ಕೆ ಹೋಗುತ್ತದೆ (ಸೆಕ್ಷನ್ 19).',
    },
  },
};

// The RTI fee step names a fee, not a pension amount; translate it without the English words.
const FEE_PREFIX = 'Fee: Rs 10 for Central Government offices.';
const FEE = {
  hi: 'शुल्क: केंद्र सरकार के कार्यालयों के लिए Rs 10. राज्य और ज़िला कार्यालयों के लिए शुल्क राज्य के RTI नियम तय करते हैं; ज़्यादातर राज्यों में Rs 10 है, फिर भी जाँच लें। BPL कार्ड वालों को शुल्क नहीं देना होता (धारा 7(5))।',
  kn: 'ಶುಲ್ಕ: ಕೇಂದ್ರ ಸರ್ಕಾರದ ಕಚೇರಿಗಳಿಗೆ Rs 10. ರಾಜ್ಯ ಮತ್ತು ಜಿಲ್ಲಾ ಕಚೇರಿಗಳಿಗೆ ಶುಲ್ಕವನ್ನು ರಾಜ್ಯದ RTI ನಿಯಮಗಳು ನಿಗದಿಪಡಿಸುತ್ತವೆ; ಹೆಚ್ಚಿನ ರಾಜ್ಯಗಳಲ್ಲಿ Rs 10, ಆದರೂ ಪರಿಶೀಲಿಸಿ. BPL ಕಾರ್ಡ್ ಇರುವವರು ಶುಲ್ಕ ಕಟ್ಟಬೇಕಿಲ್ಲ (ಸೆಕ್ಷನ್ 7(5)).',
};

export function localSteps(lang, kind, steps) {
  const table = STEPS[kind]?.[lang];
  if (!table) return steps;
  return (steps || []).map(s => table[s] || (String(s).startsWith(FEE_PREFIX) && FEE[lang]) || s);
}

const CENTRAL_FOR = 'Central ministries and departments; it can also forward complaints to State governments.';
const CENTRAL = {
  hi: 'केंद्रीय मंत्रालय और विभाग; यह शिकायतें राज्य सरकारों को भी भेज सकता है।',
  kn: 'ಕೇಂದ್ರ ಸಚಿವಾಲಯಗಳು ಮತ್ತು ಇಲಾಖೆಗಳು; ಇದು ದೂರುಗಳನ್ನು ರಾಜ್ಯ ಸರ್ಕಾರಗಳಿಗೂ ಕಳುಹಿಸಬಹುದು.',
};
export const localCentralFor = (lang, s) => (s === CENTRAL_FOR && CENTRAL[lang]) || s;

const OFFICES = {
  hi: {
    'District Collector / Deputy Commissioner (Collectorate)': 'ज़िला कलेक्टर / उपायुक्त (कलेक्ट्रेट)',
    'Superintendent of Police (district police office)': 'पुलिस अधीक्षक (ज़िला पुलिस कार्यालय)',
    'Principal District and Sessions Judge (District Court)': 'प्रधान ज़िला एवं सत्र न्यायाधीश (ज़िला न्यायालय)',
    'Who\'s Who: ': 'हूज़ हू (Who\'s Who): ',
    'District website: ': 'ज़िले की वेबसाइट: ',
  },
  kn: {
    'District Collector / Deputy Commissioner (Collectorate)': 'ಜಿಲ್ಲಾಧಿಕಾರಿ / ಉಪ ವಿಭಾಗಾಧಿಕಾರಿ (ಜಿಲ್ಲಾಧಿಕಾರಿ ಕಚೇರಿ)',
    'Superintendent of Police (district police office)': 'ಪೊಲೀಸ್ ಅಧೀಕ್ಷಕರು (ಜಿಲ್ಲಾ ಪೊಲೀಸ್ ಕಚೇರಿ)',
    'Principal District and Sessions Judge (District Court)': 'ಪ್ರಧಾನ ಜಿಲ್ಲಾ ಮತ್ತು ಸತ್ರ ನ್ಯಾಯಾಧೀಶರು (ಜಿಲ್ಲಾ ನ್ಯಾಯಾಲಯ)',
    'Who\'s Who: ': 'Who\'s Who (ಅಧಿಕೃತ): ',
    'District website: ': 'ಜಿಲ್ಲೆಯ ವೆಬ್‌ಸೈಟ್: ',
  },
};
export function officeLabel(lang, item) {
  const table = OFFICES[lang];
  if (!table) return item;
  let s = String(item);
  for (const [en, loc] of Object.entries(table)) if (s.startsWith(en)) { s = loc + s.slice(en.length); break; }
  return s;
}

/** Scheme name in the chosen language when the scheme list has it (hi name, or kn/hi_text drafts). */
export function schemeName(lang, s) {
  if (lang === 'hi') return s.hi_text?.n || s.name_hi || s.name;
  if (lang === 'kn') return s.kn?.n || s.name;
  return s.name;
}
/** Scheme field (what / who / apply) in the chosen language, falling back to English. */
export function schemeText(lang, s, field) {
  if (lang === 'hi') return s.hi_text?.[field] || s[field] || '';
  if (lang === 'kn') return s.kn?.[field] || s[field] || '';
  return s[field] || '';
}

/** "not in data" entries are English metric labels; show the local label when we have one. */
export function localMissing(lang, labels, metrics) {
  if (lang !== 'hi' && lang !== 'kn') return labels;
  return (labels || []).map(lb => { const m = (metrics || []).find(x => x.label === lb); return m ? metricLabelLocal(lang, m.id, lb) : lb; });
}
import { metricLabel as metricLabelLocal } from './i18n.js';
