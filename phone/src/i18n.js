// Phone + WhatsApp strings, keyed by language code. To add a language: add its code to LANGS (with its
// Twilio voice settings), add a block to S with every key, and add its script/name to detectLang().
// Hindi and Kannada were machine-drafted and need a native-speaker review before a public launch.

/** Order matters: it is the keypad order on calls (1 = first). */
export const LANG_ORDER = ['kn', 'hi', 'en'];

/** ConversationRelay voice settings per language (Google TTS: no extra enablement needed on Twilio). */
export const LANGS = {
  kn: { code: 'kn-IN', name: 'ಕನ್ನಡ', tts: { provider: 'Google', voice: 'kn-IN-Wavenet-A' }, stt: { provider: 'Google', model: 'long' } },
  hi: { code: 'hi-IN', name: 'हिंदी', tts: { provider: 'Google', voice: 'hi-IN-Neural2-A' }, stt: { provider: 'Deepgram', model: 'nova-3-general' } },
  en: { code: 'en-IN', name: 'English', tts: { provider: 'Google', voice: 'en-IN-Neural2-A' }, stt: { provider: 'Deepgram', model: 'nova-3-general' } },
};
export const DEFAULT_LANG = 'en';

const KN = /[\u0C80-\u0CFF]/, DEVA = /[\u0900-\u097F]/;
const NAMES = {
  kn: /(?<![a-z])(kannada|kannad)(?![a-z])|ಕನ್ನಡ/i,
  hi: /(?<![a-z])(hindi|hindee)(?![a-z])|हिंदी|हिन्दी/i,
  en: /(?<![a-z])(english|angrezi|inglish)(?![a-z])|ಇಂಗ್ಲಿಷ್|अंग्रेज़ी|अंग्रेजी|इंग्लिश/i,
};

/** Language the text is written in (script first). Returns null when it can't tell (digits, emoji). */
export function detectLang(text) {
  const s = String(text || '');
  if (KN.test(s)) return 'kn';
  if (DEVA.test(s)) return 'hi';
  if (/[a-z]{2,}/i.test(s)) return 'en';
  return null;
}

/** "Kannada please", "ಕನ್ನಡ", "हिंदी में" etc. Only short messages count as a language request. */
export function requestedLang(text) {
  const s = String(text || '').trim();
  if (s.length > 40) return null;
  for (const code of LANG_ORDER) if (NAMES[code].test(s)) return code;
  return null;
}

export const S = {
  en: {
    disclaimer: 'Voiceless is AI-built and may make mistakes. It is not an official government service. Please check with the office before you act.',
    footer: 'AI-built, not official. Verify at the office.',
    welcome: 'Namaskara! I am Voiceless, a free helper for Bengaluru Urban. Ask me in Kannada, Hindi or English.',
    menu: 'Reply with a number:\n1. Ration card\n2. PM-Kisan (farmers)\n3. Old-age pension\nOr ask a question, for example "documents for ration card". For an emergency, call 112.',
    langSet: 'OK, I will reply in English.',
    fallback: 'Sorry, I can only help with government information: ration card, PM-Kisan, old-age pension, and facts about your district. For anything urgent, call 112. Reply "menu" to see options.',
    rateLimited: 'You have sent many messages. Please wait a while and try again. In an emergency call 112.',
    voiceNoteFail: 'Sorry, I could not understand the voice note. Please type your question, or reply "menu".',
    voiceNoteHeard: q => `You said: "${q}"`,
    mediaOnly: 'I can read text and voice notes only. Please type your question, or reply "menu".',
    textOnly: 'I can read text messages only for now. Please type your question, or reply "menu".',
    unsupportedMedia: 'Sorry, I can read text messages only. I cannot open photos, videos or files. Please type your question.',
    unsupportedAudio: 'Sorry, I cannot listen to voice notes on WhatsApp yet. I can read text messages only. Please type your question.',
    unsupportedLocation: 'Thanks, but I cannot use a shared location. I can read text messages only. Please type your district or your question.',
    slowReply: 'Sorry, that took too long. Please try again in a little while, or reply "menu".',
    engineInEnglish: '',
    source: 'Source',
    eligibility: 'Who can get it', notEligible: 'Who cannot', documents: 'Documents', apply: 'Where to apply', more: 'Reply "check" to see if you may be eligible (a few yes/no questions), or "documents" / "where to apply" / "benefit".',
    checkStop: 'Reply with the number. Reply "stop" to quit.',
    checkStopped: 'OK, stopped the check. Your answers are not kept.',
    checkOnWhatsApp: 'For a step-by-step eligibility check, message Voiceless on WhatsApp.',
    // voice
    callGreeting: 'Namaskara. This is Voiceless, a free AI helper for Bengaluru Urban. It is AI-built and may make mistakes, and it is not an official government service.',
    chooseLang: 'For English, press 3 or say English.',
    askDistrict: 'Which district are you calling about? Say the name, for example Bengaluru Urban.',
    districtSet: d => `Thank you. ${d}. You can ask about ration card, PM-Kisan or old-age pension. What would you like to know?`,
    districtDefault: d => `I did not catch the district, so I will use ${d}. You can say another district any time. What would you like to know?`,
    districtAgain: 'Sorry, I did not catch that. Please say the district name again.',
    thinking: 'One moment.',
    didNotHear: 'Sorry, I did not hear you. Please ask again.',
    anythingElse: 'Anything else? Say goodbye to end.',
    goodbye: 'Thank you for calling Voiceless. Remember, it is AI-built and not official. Please check with the office. Goodbye.',
    callLimit: 'This call has reached its time limit. Please call again later. Goodbye.',
    sourceSpoken: s => `Source: ${s}.`,
    sayMore: 'Ask about documents, or where to apply.',
    whichScheme: 'Which scheme: ration card, PM-Kisan or old-age pension?',
    fallbackSpoken: 'Sorry, I can only help with government information, like ration card, PM-Kisan, old-age pension, and facts about your district. In an emergency, call 1 1 2.',
  },
  hi: {
    disclaimer: 'Voiceless AI से बना है और इसमें गलतियाँ हो सकती हैं। यह सरकारी सेवा नहीं है। कोई कदम उठाने से पहले दफ़्तर से पुष्टि करें।',
    footer: 'AI से बना, सरकारी नहीं। दफ़्तर से पुष्टि करें।',
    welcome: 'नमस्ते! मैं Voiceless हूँ, बेंगलुरु अर्बन के लिए मुफ़्त सहायक। कन्नड़, हिंदी या अंग्रेज़ी में पूछिए।',
    menu: 'नंबर लिखकर भेजें:\n1. राशन कार्ड\n2. पीएम-किसान (किसान)\n3. वृद्धावस्था पेंशन\nया सवाल पूछें, जैसे "राशन कार्ड के दस्तावेज़"। आपातकाल में 112 पर कॉल करें।',
    langSet: 'ठीक है, मैं हिंदी में जवाब दूँगा।',
    fallback: 'माफ़ कीजिए, मैं केवल सरकारी जानकारी में मदद कर सकता हूँ: राशन कार्ड, पीएम-किसान, वृद्धावस्था पेंशन, और आपके ज़िले की जानकारी। ज़रूरी हो तो 112 पर कॉल करें। विकल्प देखने के लिए "menu" लिखें।',
    rateLimited: 'आपने बहुत संदेश भेजे हैं। थोड़ी देर बाद फिर कोशिश करें। आपातकाल में 112 पर कॉल करें।',
    voiceNoteFail: 'माफ़ कीजिए, वॉइस नोट समझ नहीं आया। कृपया सवाल लिखकर भेजें, या "menu" लिखें।',
    voiceNoteHeard: q => `आपने कहा: "${q}"`,
    mediaOnly: 'मैं केवल लिखा हुआ संदेश और वॉइस नोट पढ़ सकता हूँ। कृपया सवाल लिखें, या "menu" लिखें।',
    textOnly: 'अभी मैं केवल लिखा हुआ संदेश पढ़ सकता हूँ। कृपया सवाल लिखें, या "menu" लिखें।',
    unsupportedMedia: 'माफ़ कीजिए, मैं केवल लिखा हुआ संदेश पढ़ सकता हूँ; फ़ोटो, वीडियो या फ़ाइल नहीं खोल सकता। कृपया अपना सवाल लिखकर भेजें।',
    unsupportedAudio: 'माफ़ कीजिए, मैं WhatsApp पर अभी वॉइस नोट नहीं सुन सकता। मैं केवल लिखा हुआ संदेश पढ़ सकता हूँ। कृपया अपना सवाल लिखकर भेजें।',
    unsupportedLocation: 'धन्यवाद, लेकिन मैं भेजी गई लोकेशन का उपयोग नहीं कर सकता। मैं केवल लिखा हुआ संदेश पढ़ सकता हूँ। कृपया अपना ज़िला या सवाल लिखकर भेजें।',
    slowReply: 'माफ़ कीजिए, जवाब देने में देर हो गई। कृपया थोड़ी देर बाद फिर पूछें, या "menu" लिखें।',
    engineInEnglish: '',
    source: 'स्रोत',
    eligibility: 'कौन ले सकता है', notEligible: 'कौन नहीं ले सकता', documents: 'दस्तावेज़', apply: 'कहाँ आवेदन करें', more: 'क्या आप पात्र हो सकते हैं, यह जानने के लिए "जाँच" लिखें (कुछ हाँ/नहीं सवाल), या "दस्तावेज़" / "कहाँ आवेदन करें" / "लाभ"।',
    checkStop: 'नंबर लिखकर जवाब दें। बंद करने के लिए "stop" लिखें।',
    checkStopped: 'ठीक है, जाँच बंद कर दी। आपके जवाब रखे नहीं जाते।',
    checkOnWhatsApp: 'क़दम-दर-क़दम पात्रता जाँच के लिए Voiceless को WhatsApp पर संदेश भेजें।',
    callGreeting: 'नमस्ते। यह Voiceless है, बेंगलुरु अर्बन के लिए मुफ़्त AI सहायक। यह AI से बना है, इसमें गलतियाँ हो सकती हैं, और यह सरकारी सेवा नहीं है।',
    chooseLang: 'हिंदी के लिए 2 दबाएँ या हिंदी बोलें।',
    askDistrict: 'आप किस ज़िले के बारे में पूछ रहे हैं? ज़िले का नाम बोलें, जैसे बेंगलुरु अर्बन।',
    districtSet: d => `धन्यवाद। ${d}। आप राशन कार्ड, पीएम-किसान या वृद्धावस्था पेंशन के बारे में पूछ सकते हैं। क्या जानना चाहेंगे?`,
    districtDefault: d => `ज़िले का नाम समझ नहीं आया, इसलिए मैं ${d} मान रहा हूँ। आप कभी भी दूसरा ज़िला बोल सकते हैं। क्या जानना चाहेंगे?`,
    districtAgain: 'माफ़ कीजिए, समझ नहीं आया। कृपया ज़िले का नाम फिर से बोलें।',
    thinking: 'एक पल।',
    didNotHear: 'माफ़ कीजिए, सुनाई नहीं दिया। कृपया फिर से पूछें।',
    anythingElse: 'और कुछ? कॉल ख़त्म करने के लिए धन्यवाद बोलें।',
    goodbye: 'Voiceless को कॉल करने के लिए धन्यवाद। याद रखें, यह AI से बना है और सरकारी नहीं है। दफ़्तर से पुष्टि करें। नमस्ते।',
    callLimit: 'इस कॉल का समय पूरा हो गया। बाद में फिर कॉल करें। नमस्ते।',
    sourceSpoken: s => `स्रोत: ${s}।`,
    sayMore: 'दस्तावेज़ या आवेदन की जगह के बारे में पूछें।',
    whichScheme: 'कौन सी योजना: राशन कार्ड, पीएम-किसान या वृद्धावस्था पेंशन?',
    fallbackSpoken: 'माफ़ कीजिए, मैं केवल सरकारी जानकारी में मदद कर सकता हूँ, जैसे राशन कार्ड, पीएम-किसान, वृद्धावस्था पेंशन, और आपके ज़िले की जानकारी। आपातकाल में 1 1 2 पर कॉल करें।',
  },
  kn: {
    disclaimer: 'Voiceless ಅನ್ನು AI ಬಳಸಿ ಮಾಡಲಾಗಿದೆ, ತಪ್ಪುಗಳಿರಬಹುದು. ಇದು ಸರ್ಕಾರಿ ಸೇವೆ ಅಲ್ಲ. ಮುಂದುವರಿಯುವ ಮೊದಲು ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
    footer: 'AI ನಿರ್ಮಿತ, ಸರ್ಕಾರಿ ಅಲ್ಲ. ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
    welcome: 'ನಮಸ್ಕಾರ! ನಾನು Voiceless, ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲೆಗೆ ಉಚಿತ ಸಹಾಯಕ. ಕನ್ನಡ, ಹಿಂದಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಕೇಳಿ.',
    menu: 'ಸಂಖ್ಯೆಯನ್ನು ಕಳುಹಿಸಿ:\n1. ಪಡಿತರ ಚೀಟಿ (ರೇಷನ್ ಕಾರ್ಡ್)\n2. ಪಿಎಂ-ಕಿಸಾನ್ (ರೈತರು)\n3. ವೃದ್ಧಾಪ್ಯ ವೇತನ\nಅಥವಾ ಪ್ರಶ್ನೆ ಕೇಳಿ, ಉದಾ: "ರೇಷನ್ ಕಾರ್ಡ್ ದಾಖಲೆಗಳು". ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
    langSet: 'ಸರಿ, ನಾನು ಕನ್ನಡದಲ್ಲಿ ಉತ್ತರಿಸುತ್ತೇನೆ.',
    fallback: 'ಕ್ಷಮಿಸಿ, ನಾನು ಸರ್ಕಾರಿ ಮಾಹಿತಿಗೆ ಮಾತ್ರ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ: ಪಡಿತರ ಚೀಟಿ, ಪಿಎಂ-ಕಿಸಾನ್, ವೃದ್ಧಾಪ್ಯ ವೇತನ ಮತ್ತು ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಮಾಹಿತಿ. ತುರ್ತು ಇದ್ದರೆ 112 ಗೆ ಕರೆ ಮಾಡಿ. ಆಯ್ಕೆಗಳಿಗಾಗಿ "menu" ಎಂದು ಕಳುಹಿಸಿ.',
    rateLimited: 'ನೀವು ತುಂಬಾ ಸಂದೇಶಗಳನ್ನು ಕಳುಹಿಸಿದ್ದೀರಿ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
    voiceNoteFail: 'ಕ್ಷಮಿಸಿ, ಧ್ವನಿ ಸಂದೇಶ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ "menu" ಎಂದು ಕಳುಹಿಸಿ.',
    voiceNoteHeard: q => `ನೀವು ಹೇಳಿದ್ದು: "${q}"`,
    mediaOnly: 'ನಾನು ಪಠ್ಯ ಮತ್ತು ಧ್ವನಿ ಸಂದೇಶಗಳನ್ನು ಮಾತ್ರ ಓದಬಲ್ಲೆ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ "menu" ಎಂದು ಕಳುಹಿಸಿ.',
    textOnly: 'ಸದ್ಯಕ್ಕೆ ನಾನು ಪಠ್ಯ ಸಂದೇಶಗಳನ್ನು ಮಾತ್ರ ಓದಬಲ್ಲೆ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ "menu" ಎಂದು ಕಳುಹಿಸಿ.',
    unsupportedMedia: 'ಕ್ಷಮಿಸಿ, ನಾನು ಪಠ್ಯ ಸಂದೇಶಗಳನ್ನು ಮಾತ್ರ ಓದಬಲ್ಲೆ; ಚಿತ್ರ, ವೀಡಿಯೊ ಅಥವಾ ಫೈಲ್ ತೆರೆಯಲು ಆಗುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ ಕಳುಹಿಸಿ.',
    unsupportedAudio: 'ಕ್ಷಮಿಸಿ, WhatsApp ನಲ್ಲಿ ಧ್ವನಿ ಸಂದೇಶಗಳನ್ನು ಕೇಳಲು ಇನ್ನೂ ಆಗುವುದಿಲ್ಲ. ನಾನು ಪಠ್ಯ ಸಂದೇಶಗಳನ್ನು ಮಾತ್ರ ಓದಬಲ್ಲೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ ಕಳುಹಿಸಿ.',
    unsupportedLocation: 'ಧನ್ಯವಾದಗಳು, ಆದರೆ ಕಳುಹಿಸಿದ ಲೊಕೇಶನ್ ಬಳಸಲು ನನಗೆ ಆಗುವುದಿಲ್ಲ. ನಾನು ಪಠ್ಯ ಸಂದೇಶಗಳನ್ನು ಮಾತ್ರ ಓದಬಲ್ಲೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಜಿಲ್ಲೆ ಅಥವಾ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ ಕಳುಹಿಸಿ.',
    slowReply: 'ಕ್ಷಮಿಸಿ, ಉತ್ತರ ನೀಡಲು ತಡವಾಯಿತು. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಕೇಳಿ, ಅಥವಾ "menu" ಎಂದು ಕಳುಹಿಸಿ.',
    engineInEnglish: 'ಈ ಉತ್ತರ ಸದ್ಯಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಇದೆ:',
    source: 'ಮೂಲ',
    eligibility: 'ಯಾರು ಪಡೆಯಬಹುದು', notEligible: 'ಯಾರು ಪಡೆಯುವಂತಿಲ್ಲ', documents: 'ದಾಖಲೆಗಳು', apply: 'ಎಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬೇಕು', more: 'ನೀವು ಅರ್ಹರಾಗಬಹುದೇ ಎಂದು ತಿಳಿಯಲು "ಪರಿಶೀಲಿಸಿ" ಎಂದು ಕಳುಹಿಸಿ (ಕೆಲವು ಹೌದು/ಇಲ್ಲ ಪ್ರಶ್ನೆಗಳು), ಅಥವಾ "ದಾಖಲೆಗಳು" / "ಎಲ್ಲಿ ಅರ್ಜಿ" / "ಸೌಲಭ್ಯ".',
    checkStop: 'ಸಂಖ್ಯೆಯನ್ನು ಕಳುಹಿಸಿ ಉತ್ತರಿಸಿ. ನಿಲ್ಲಿಸಲು "stop" ಎಂದು ಕಳುಹಿಸಿ.',
    checkStopped: 'ಸರಿ, ಪರಿಶೀಲನೆ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ಇಟ್ಟುಕೊಳ್ಳುವುದಿಲ್ಲ.',
    checkOnWhatsApp: 'ಹಂತ ಹಂತದ ಅರ್ಹತೆ ಪರಿಶೀಲನೆಗಾಗಿ Voiceless ಗೆ WhatsApp ನಲ್ಲಿ ಸಂದೇಶ ಕಳುಹಿಸಿ.',
    callGreeting: 'ನಮಸ್ಕಾರ. ಇದು Voiceless, ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲೆಗೆ ಉಚಿತ AI ಸಹಾಯಕ. ಇದನ್ನು AI ಬಳಸಿ ಮಾಡಲಾಗಿದೆ, ತಪ್ಪುಗಳಿರಬಹುದು, ಮತ್ತು ಇದು ಸರ್ಕಾರಿ ಸೇವೆ ಅಲ್ಲ.',
    chooseLang: 'ಕನ್ನಡಕ್ಕಾಗಿ 1 ಒತ್ತಿ ಅಥವಾ ಕನ್ನಡ ಎಂದು ಹೇಳಿ.',
    askDistrict: 'ನೀವು ಯಾವ ಜಿಲ್ಲೆಯ ಬಗ್ಗೆ ಕೇಳುತ್ತಿದ್ದೀರಿ? ಜಿಲ್ಲೆಯ ಹೆಸರು ಹೇಳಿ, ಉದಾ: ಬೆಂಗಳೂರು ನಗರ.',
    districtSet: d => `ಧನ್ಯವಾದ. ${d}. ನೀವು ಪಡಿತರ ಚೀಟಿ, ಪಿಎಂ-ಕಿಸಾನ್ ಅಥವಾ ವೃದ್ಧಾಪ್ಯ ವೇತನದ ಬಗ್ಗೆ ಕೇಳಬಹುದು. ಏನು ತಿಳಿಯಬೇಕು?`,
    districtDefault: d => `ಜಿಲ್ಲೆಯ ಹೆಸರು ಅರ್ಥವಾಗಲಿಲ್ಲ, ಆದ್ದರಿಂದ ${d} ಎಂದು ತೆಗೆದುಕೊಳ್ಳುತ್ತೇನೆ. ಬೇರೆ ಜಿಲ್ಲೆಯನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಹೇಳಬಹುದು. ಏನು ತಿಳಿಯಬೇಕು?`,
    districtAgain: 'ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಜಿಲ್ಲೆಯ ಹೆಸರನ್ನು ಮತ್ತೆ ಹೇಳಿ.',
    thinking: 'ಒಂದು ಕ್ಷಣ.',
    didNotHear: 'ಕ್ಷಮಿಸಿ, ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಕೇಳಿ.',
    anythingElse: 'ಇನ್ನೇನಾದರೂ ಬೇಕೇ? ಕರೆ ಮುಗಿಸಲು ಧನ್ಯವಾದ ಎಂದು ಹೇಳಿ.',
    goodbye: 'Voiceless ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ನೆನಪಿಡಿ, ಇದು AI ನಿರ್ಮಿತ ಮತ್ತು ಸರ್ಕಾರಿ ಅಲ್ಲ. ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ. ನಮಸ್ಕಾರ.',
    callLimit: 'ಈ ಕರೆಯ ಸಮಯ ಮುಗಿದಿದೆ. ನಂತರ ಮತ್ತೆ ಕರೆ ಮಾಡಿ. ನಮಸ್ಕಾರ.',
    sourceSpoken: s => `ಮೂಲ: ${s}.`,
    sayMore: 'ದಾಖಲೆಗಳು ಅಥವಾ ಎಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬೇಕು ಎಂದು ಕೇಳಿ.',
    whichScheme: 'ಯಾವ ಯೋಜನೆ: ಪಡಿತರ ಚೀಟಿ, ಪಿಎಂ-ಕಿಸಾನ್ ಅಥವಾ ವೃದ್ಧಾಪ್ಯ ವೇತನ?',
    fallbackSpoken: 'ಕ್ಷಮಿಸಿ, ನಾನು ಸರ್ಕಾರಿ ಮಾಹಿತಿಗೆ ಮಾತ್ರ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ, ಉದಾ: ಪಡಿತರ ಚೀಟಿ, ಪಿಎಂ-ಕಿಸಾನ್, ವೃದ್ಧಾಪ್ಯ ವೇತನ ಮತ್ತು ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಮಾಹಿತಿ. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 1 1 2 ಗೆ ಕರೆ ಮಾಡಿ.',
  },
};
// English's chooseLang line is the third one spoken; each language announces its own key.

/** s(lang, key, ...args): falls back to English for a missing key or language. */
export function s(lang, key, ...a) {
  const v = S[lang]?.[key] !== undefined ? S[lang][key] : S.en[key];
  return typeof v === 'function' ? v(...a) : v;
}

export const GOODBYE = /(?<![a-z])(bye|goodbye|good bye|thank you|thanks|stop|end call|exit)(?![a-z])|धन्यवाद|शुक्रिया|अलविदा|बाय|ಧನ್ಯವಾದ|ಬೈ|ವಂದನೆಗಳು/i;
export const STOP = /^\s*(stop|cancel|quit|exit|ruko|band|बंद|रुको|ನಿಲ್ಲಿಸಿ|ಸಾಕು)\s*$/i;
export const MENU = /^\s*(hi|hello|hey|menu|start|help|namaste|namaskara|namaskar|options|\?)\s*[.!]*\s*$|^\s*(नमस्ते|नमस्कार|मेनू|मदद|ನಮಸ್ಕಾರ|ಮೆನು|ಸಹಾಯ)\s*$/i;
