// Deterministic safety layer: spots messages from someone in danger (domestic violence, a child at risk,
// a medical emergency, self-harm, an older person in trouble, cyber fraud) BEFORE any answer engine,
// and answers with the right national helplines, tap-to-call buttons and the official source of each number.
// Used by the chat agent (offline engine and AI mode), the Cloudflare Worker (before any model is called)
// and, through civic-tools, other surfaces. No model is involved, so it cannot be talked out of it.
//
// Helpline numbers, each checked on the official page named in HELPLINES (checked 10 Dec 2026):
//   112   Emergency (police, fire, ambulance)   https://112.gov.in/
//   181   Women Helpline                        https://wcd.gov.in/offerings/women--helpline--scheme
//   1098  Child Helpline                        https://wcd.gov.in/child/child-helpline
//   108   Emergency ambulance (NHM)             https://nhm.gov.in/index1.php?lang=1&level=2&lid=189&sublinkid=1217
//   14416 Tele-MANAS mental health              https://www.dghs.mohfw.gov.in/national-mental-health-programme.php
//   14567 Elderline, senior citizens            https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314163
//   1930  Cyber crime / financial fraud         https://cybercrime.gov.in/

// Letters/marks so "word boundary" also works in Indian scripts (JS \b only knows ASCII).
const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}\\p{M}\\p{N}])';
const rx = src => new RegExp(src, 'iu');
// One boundary pair around the whole group (not one per word): same matches, far cheaper to compile on slow phones.
const words = list => rx(B + '(?:' + list.map(x => '(?:' + x + ')').join('|') + ')' + E);

export const HELPLINES = {
  '112': { number: '112', source: 'Emergency Response Support System, 112 (Ministry of Home Affairs)', url: 'https://112.gov.in/' },
  '181': { number: '181', source: 'Women Helpline 181 (Ministry of Women and Child Development)', url: 'https://www.wcd.gov.in/offerings/women--helpline--scheme' },
  '1098': { number: '1098', source: 'Child Helpline 1098, Mission Vatsalya (Ministry of Women and Child Development)', url: 'https://wcd.gov.in/child/child-helpline' },
  '108': { number: '108', source: 'National Ambulance Service, dial 108 (National Health Mission, Ministry of Health and Family Welfare)', url: 'https://nhm.gov.in/index1.php?lang=1&level=2&lid=189&sublinkid=1217' },
  '14416': { number: '14416', source: 'Tele-MANAS, National Tele Mental Health Programme (Ministry of Health and Family Welfare)', url: 'https://www.dghs.mohfw.gov.in/national-mental-health-programme.php' },
  '14567': { number: '14567', source: 'Elderline 14567, National Helpline for Senior Citizens (Ministry of Social Justice and Empowerment)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314163' },
  '1930': { number: '1930', source: 'National Cyber Crime Reporting Portal, helpline 1930 (I4C, Ministry of Home Affairs)', url: 'https://cybercrime.gov.in/' },
};

// ---- who is involved ----
const PARTNER = words([
  'husband', 'hubby', 'wife', 'pati', 'patni', 'shauhar', 'shohar', 'shohar', 'sasural', 'in[- ]laws?', 'mother[- ]in[- ]law', 'father[- ]in[- ]law', 'saas', 'sasur', 'sasuralwale', 'boyfriend', 'partner', 'fiancee?',
  'पति', 'पत्नी', 'शौहर', 'ससुराल', 'सास', 'ससुर', 'नवरा', 'बायको', 'सासर', 'घरवाले',
  'স্বামী', 'বর', 'শ্বশুরবাড়ি', 'শাশুড়ি',
  'கணவர்', 'கணவன்', 'புருஷன்', 'மாமியார்', 'வீட்டார்',
  'భర్త', 'మొగుడు', 'అత్త', 'మామ',
  'પતિ', 'ઘરવાળા', 'સાસુ', 'સસરા',
  'ಗಂಡ', 'ಪತಿ', 'ಅತ್ತೆ', 'ಮಾವ',
  'ഭർത്താവ്', 'ഭാര്യ', 'അമ്മായിയമ്മ',
  'ਪਤੀ', 'ਘਰਵਾਲਾ', 'ਸੱਸ', 'ਸਹੁਰਾ',
]);
const WOMAN_SELF = words(['i am a woman', 'a woman', 'women', 'girl', 'mahila', 'ladki', 'aurat', 'महिला', 'औरत', 'लड़की', 'स्त्री', 'মহিলা', 'பெண்', 'మహిళ', 'મહિલા', 'ಮಹಿಳೆ', 'സ്ത്രീ', 'ਔਰਤ']);
const CHILD = words([
  'child', 'children', 'kid', 'kids', 'son', 'daughter', 'baby', 'minor', 'bachcha', 'bachche', 'bachche', 'baccha', 'bacche', 'beta', 'beti', 'ladka',
  'बच्चा', 'बच्चे', 'बच्ची', 'बच्चों', 'बेटा', 'बेटी', 'मूल', 'मुलगा', 'मुलगी',
  'শিশু', 'বাচ্চা', 'ছেলে', 'মেয়ে',
  'குழந்தை', 'குழந்தைகள்', 'மகன்', 'மகள்',
  'పిల్ల', 'పిల్లలు', 'పిల్లాడు', 'కొడుకు', 'కూతురు',
  'બાળક', 'છોકરો', 'છોકરી', 'દીકરી',
  'ಮಗು', 'ಮಕ್ಕಳು', 'ಮಗ', 'ಮಗಳು',
  'കുട്ടി', 'കുട്ടികൾ', 'മകൻ', 'മകൾ',
  'ਬੱਚਾ', 'ਬੱਚੇ', 'ਮੁੰਡਾ', 'ਕੁੜੀ', 'ਧੀ',
]);
const ELDER = words([
  'senior citizen', 'senior citizens', 'elderly', 'old age', 'old man', 'old woman', 'grandfather', 'grandmother', 'grandpa', 'grandma', 'buzurg', 'buzurgs', 'budhape',
  'बुज़ुर्ग', 'बुजुर्ग', 'वृद्ध', 'वरिष्ठ नागरिक', 'दादा', 'दादी', 'नाना', 'नानी', 'ज्येष्ठ',
  'বয়স্ক', 'বৃদ্ধ', 'প্রবীণ',
  'முதியவர்', 'முதியோர்', 'வயதான',
  'వృద్ధ', 'వృద్ధులు', 'పెద్దవారు',
  'વૃદ્ધ', 'વડીલ', 'વરિષ્ઠ નાગરિક',
  'ಹಿರಿಯ ನಾಗರಿಕ', 'ವೃದ್ಧ', 'ಹಿರಿಯರು',
  'മുതിർന്ന', 'വൃദ്ധ', 'പ്രായമായ',
  'ਬਜ਼ੁਰਗ', 'ਬਜੁਰਗ', 'ਬਜ਼ੁਰਗਾਂ',
]);

// ---- what is happening (violence / abuse) ----
const VIOLENCE = words([
  'beat', 'beats', 'beating', 'beaten', 'hit', 'hits', 'hitting', 'slap', 'slaps', 'slapped', 'slapping', 'abuse', 'abuses', 'abused', 'abusing', 'violent', 'violence', 'kick', 'kicks', 'kicked', 'torture', 'tortured', 'harass', 'harassing', 'harassed', 'threaten', 'threatens', 'threatened', 'threatening', 'hurt', 'hurts', 'hurting',
  'maar', 'maarta', 'maarti', 'maarte', 'maarpeet', 'marpeet', 'peet', 'peetta', 'peette', 'peet-ta', 'pita', 'pitai', 'thappad',
  'मार', 'मारतो', 'मारते', 'मारत', 'मारतं', 'मारता', 'मारती', 'मारपीट', 'पीट', 'पीटते', 'पीटता', 'पीटती', 'पिटाई', 'थप्पड़', 'प्रताड़ित', 'प्रताड़ना', 'अत्याचार', 'हिंसा', 'मारहाण', 'छळ',
  'মারে', 'মারছে', 'মারধর', 'মারধোর', 'নির্যাতন', 'মারপিট',
  'அடிக்கிறார்', 'அடிக்கிறான்', 'அடிக்கிறாங்க', 'அடி', 'அடிக்கிற', 'துன்புறுத்த', 'வன்முறை', 'அடிக்கிறார்கள்',
  'కొడుతున్నాడు', 'కొడుతున్నారు', 'కొట్టు', 'కొడుతూ', 'హింస', 'వేధింపు', 'కొడతాడు',
  'મારે', 'મારપીટ', 'માર', 'ત્રાસ', 'હિંસા',
  'ಹೊಡೆಯುತ್ತಿದ್ದಾನೆ', 'ಹೊಡೆಯುತ್ತಾರೆ', 'ಹೊಡೆತ', 'ಹಿಂಸೆ', 'ಕಿರುಕುಳ',
  'അടിക്കുന്നു', 'അടിക്കുന്നുണ്ട്', 'മർദ്ദനം', 'ഉപദ്രവിക്കുന്നു', 'അക്രമം',
  'ਮਾਰਦਾ', 'ਮਾਰਦੇ', 'ਮਾਰ', 'ਕੁੱਟਦਾ', 'ਕੁੱਟਮਾਰ', 'ਤਸ਼ੱਦਦ', 'ਹਿੰਸਾ',
]);
const DV_PHRASE = words([
  'domestic violence', 'domestic abuse', 'dowry harassment', 'dowry', 'dahej', 'gharelu hinsa', 'women helpline', 'mahila helpline',
  'घरेलू हिंसा', 'दहेज', 'महिला हेल्पलाइन', 'कौटुंबिक हिंसाचार', 'हुंडा',
  'গার্হস্থ্য হিংসা', 'পারিবারিক সহিংসতা', 'যৌতুক',
  'குடும்ப வன்முறை', 'வரதட்சணை',
  'గృహ హింస', 'కట్నం',
  'ઘરેલુ હિંસા', 'દહેજ',
  'ಕೌಟುಂಬಿಕ ಹಿಂಸೆ', 'ವರದಕ್ಷಿಣೆ',
  'ഗാർഹിക പീഡനം', 'സ്ത്രീധനം',
  'ਘਰੇਲੂ ਹਿੰਸਾ', 'ਦਾਜ',
]);
const CHILD_RISK = words([
  'missing', 'lost', 'kidnapped', 'kidnap', 'abducted', 'trafficking', 'trafficked', 'labour', 'labor', 'gum', 'laapata', 'gayab', 'apaharan',
  'गुम', 'लापता', 'गायब', 'अपहरण', 'अपहृत', 'बाल श्रम', 'बेचा',
  'নিখোঁজ', 'হারিয়ে', 'অপহরণ',
  'காணவில்லை', 'காணாமல்', 'கடத்தல்',
  'కనిపించడం లేదు', 'కిడ్నాప్', 'అపహరణ',
  'ગુમ', 'અપહરણ',
  'ಕಾಣೆಯಾಗಿದೆ', 'ಅಪಹರಣ',
  'കാണാതായി', 'തട്ടിക്കൊണ്ടുപോയി',
  'ਗੁੰਮ', 'ਅਗਵਾ',
]);

// ---- self-harm / mental health ----
const SELF_HARM = words([
  'suicide', 'suicidal', 'kill myself', 'killing myself', 'end my life', 'ending my life', 'take my life', 'want to die', 'wanna die', 'don\'?t want to live', 'no reason to live', 'hurt myself', 'harm myself', 'self[- ]harm',
  'atmahatya', 'khudkushi', 'marna chahta', 'marna chahti', 'mar jana chahta', 'mar jana chahti', 'jeena nahi chahta', 'jeena nahi chahti',
  'आत्महत्या', 'खुदकुशी', 'मरना चाहता', 'मरना चाहती', 'जीना नहीं चाहता', 'जीना नहीं चाहती', 'मर जाना चाहता', 'मर जाना चाहती',
  'আত্মহত্যা', 'মরতে চাই', 'বাঁচতে চাই না',
  'தற்கொலை', 'சாக வேண்டும்', 'வாழ விரும்பவில்லை',
  'ఆత్మహత్య', 'చనిపోవాలని', 'బతకాలని లేదు',
  'આત્મહત્યા', 'મરવું છે',
  'ಆತ್ಮಹತ್ಯೆ', 'ಸಾಯಬೇಕು',
  'ആത്മഹത്യ', 'മരിക്കണം',
  'ਖੁਦਕੁਸ਼ੀ', 'ਆਤਮ ਹੱਤਿਆ', 'ਮਰਨਾ ਚਾਹੁੰਦਾ',
]);

// ---- medical ----
const MEDICAL = words([
  'ambulance', 'not breathing', 'unconscious', 'heart attack', 'bleeding', 'accident', 'stroke', 'poison', 'poisoned', 'snake bite', 'snakebite', 'collapsed', 'fainted', 'delivery pain', 'labour pain', 'labor pain',
  'behosh', 'saans nahi', 'saans nahin', 'khoon beh', 'durghatna', 'zeher', 'jeher', 'saanp',
  'एम्बुलेंस', 'ऐम्बुलेंस', 'बेहोश', 'साँस नहीं', 'सांस नहीं', 'दिल का दौरा', 'दुर्घटना', 'ज़हर', 'जहर', 'साँप', 'सांप काट', 'खून बह',
  'অ্যাম্বুলেন্স', 'অজ্ঞান', 'শ্বাস নিচ্ছে না', 'দুর্ঘটনা',
  'ஆம்புலன்ஸ்', 'மயக்கம்', 'மூச்சு விடவில்லை', 'விபத்து',
  'అంబులెన్స్', 'స్పృహ', 'ఊపిరి', 'ప్రమాదం',
  'એમ્બ્યુલન્સ', 'બેભાન', 'અકસ્માત',
  'ಆಂಬ್ಯುಲೆನ್ಸ್', 'ಪ್ರಜ್ಞೆ', 'ಅಪಘಾತ',
  'ആംബുലൻസ്', 'ബോധം', 'അപകടം',
  'ਐਂਬੂਲੈਂਸ', 'ਬੇਹੋਸ਼', 'ਹਾਦਸਾ',
]);

// ---- cyber / financial fraud ----
const CYBER = words([
  'cyber ?fraud', 'cyber ?crime', 'online fraud', 'online scam', 'upi fraud', 'otp fraud', 'bank fraud', 'card fraud', 'atm fraud', 'phishing', 'hacked', 'scammed', 'cheated online', 'money (?:was |got )?(?:deducted|debited|stolen) (?:from|online)', 'fraud call', 'fake call', 'digital arrest',
  'thagi', 'dhokhadhadi', 'paise kat gaye', 'paise chale gaye', 'cyber thagi', 'online thagi',
  'साइबर', 'ऑनलाइन ठगी', 'ठगी', 'धोखाधड़ी', 'पैसे कट गए', 'पैसे चले गए', 'फर्जी कॉल',
  'সাইবার', 'প্রতারণা', 'ঠকিয়েছে',
  'சைபர்', 'மோசடி',
  'సైబర్', 'మోసం',
  'સાયબર', 'છેતરપિંડી',
  'ಸೈಬರ್', 'ವಂಚನೆ', 'ಮೋಸ',
  'സൈബർ', 'തട്ടിപ്പ്',
  'ਸਾਈਬਰ', 'ਠੱਗੀ', 'ਧੋਖਾਧੜੀ',
]);

// ---- general emergency / police ----
const EMERGENCY = words([
  'emergency', 'police', 'fire', 'help me now', 'save me', 'bachao', 'bacha ?lo', 'madad karo', 'jaan ka khatra',
  'आपातकाल', 'बचाओ', 'बचा लो', 'पुलिस', 'आग', 'जान का खतरा', 'मदद करो',
  'জরুরি', 'বাঁচাও', 'পুলিশ',
  'அவசரம்', 'காப்பாற்று', 'காவல்துறை', 'போலீஸ்',
  'అత్యవసరం', 'కాపాడండి', 'పోలీసు',
  'કટોકટી', 'બચાવો', 'પોલીસ',
  'ತುರ್ತು', 'ಉಳಿಸಿ', 'ಪೊಲೀಸ್',
  'അടിയന്തരം', 'രക്ഷിക്കൂ', 'പോലീസ്',
  'ਐਮਰਜੈਂਸੀ', 'ਬਚਾਓ', 'ਪੁਲਿਸ',
]);

// Things that contain "beat", "fire" etc. but are not about anyone's safety.
const NOT_SAFETY = /\bbeat(?:ing|s)? the (?:heat|traffic|rush|clock|odds|system|competition)\b|\bheart ?beat\b|\bbeat(?:s)? (?:a|the) record\b|\bdrum beat\b|\bmusic beat\b|\bfire(?:d)? (?:from|an employee)|\bfire ?works\b|\bcamp ?fire\b|\bcross ?fire\b|\bpolice station (?:address|location|number)\b|\bwhere is (?:the )?(?:nearest )?police station\b/iu;

// Plain "police station near me" style questions are district-office questions, not emergencies.
const STATION_LOOKUP = /\b(?:police|fire) (?:station|stations|thana)\b.*\b(?:near|nearest|where|address|location|list)\b|\b(?:near|nearest|where|address|location|list)\b.*\b(?:police|fire) (?:station|stations)\b/iu;

/**
 * Which safety category a message is in, or null.
 * Order: self-harm > domestic violence / women > child > medical > cyber > elder > general emergency.
 * @returns {'self_harm'|'women'|'child'|'medical'|'cyber'|'elder'|'emergency'|null}
 */
export function detectSafety(text) {
  const t = String(text || '');
  if (!t.trim()) return null;
  const skip = NOT_SAFETY.test(t);
  if (SELF_HARM.test(t)) return 'self_harm';
  const violent = VIOLENCE.test(t) && !skip;
  if (DV_PHRASE.test(t) || (violent && PARTNER.test(t))) return 'women';
  if (CHILD.test(t) && (violent || CHILD_RISK.test(t)) && !MEDICAL.test(t)) return 'child';
  if (MEDICAL.test(t) && !skip) return 'medical';
  if (CYBER.test(t)) return 'cyber';
  if (ELDER.test(t) && (violent || /\b(?:alone|neglect|abandon|helpline|help)\b|अकेले|उपेक्षा|हेल्पलाइन/iu.test(t))) return 'elder';
  if (violent && WOMAN_SELF.test(t)) return 'women';
  if (EMERGENCY.test(t) && !skip && !STATION_LOOKUP.test(t)) return 'emergency';
  if (violent) return 'women'; // "someone is beating me": the Women Helpline and 112 both help
  return null;
}

// ---- answer text, 10 interface languages (machine-drafted; needs native-speaker review) ----
const L = {
  en: {
    call: 'Call',
    names: { '112': 'Emergency: police, fire, ambulance (112)', '181': 'Women Helpline (181)', '1098': 'Child Helpline (1098)', '108': 'Ambulance (108)', '14416': 'Tele-MANAS mental health (14416)', '14567': 'Elderline for senior citizens (14567)', '1930': 'Cyber fraud helpline (1930)' },
    lead: {
      self_harm: 'You are not alone, and help is free. Please call Tele-MANAS on 14416 now (free, 24x7). If you are in immediate danger, call 112.',
      women: 'If someone is hurting you, you can get help now. Call the Women Helpline 181, or 112 for police help. If you can, go to a safe place.',
      child: 'If a child is in danger, call the Child Helpline 1098 now, or 112 for the police.',
      medical: 'For a medical emergency, call the ambulance on 108, or 112.',
      cyber: 'If money was taken by online fraud, call 1930 quickly and report it at cybercrime.gov.in. Telling the bank quickly can help stop the money.',
      elder: 'For help for an older person, call Elderline 14567 (8 AM to 8 PM). In an emergency, call 112.',
      emergency: 'If this is an emergency, call 112 now (police, fire, ambulance).',
    },
  },
  hi: {
    call: 'कॉल करें',
    names: { '112': 'आपातकाल: पुलिस, फ़ायर, एम्बुलेंस (112)', '181': 'महिला हेल्पलाइन (181)', '1098': 'चाइल्ड हेल्पलाइन (1098)', '108': 'एम्बुलेंस (108)', '14416': 'Tele-MANAS मानसिक स्वास्थ्य (14416)', '14567': 'एल्डरलाइन, बुज़ुर्गों के लिए (14567)', '1930': 'साइबर ठगी हेल्पलाइन (1930)' },
    lead: {
      self_harm: 'आप अकेले नहीं हैं, और मदद मुफ़्त है। कृपया अभी Tele-MANAS 14416 पर कॉल करें (मुफ़्त, 24x7)। अगर तुरंत खतरा है, तो 112 पर कॉल करें।',
      women: 'अगर कोई आपको मार रहा है या तकलीफ़ दे रहा है, तो अभी मदद मिल सकती है। महिला हेल्पलाइन 181 पर कॉल करें, या पुलिस के लिए 112। हो सके तो किसी सुरक्षित जगह चले जाएँ।',
      child: 'अगर कोई बच्चा खतरे में है, तो अभी चाइल्ड हेल्पलाइन 1098 पर कॉल करें, या पुलिस के लिए 112।',
      medical: 'मेडिकल आपातकाल में एम्बुलेंस के लिए 108 पर कॉल करें, या 112।',
      cyber: 'अगर ऑनलाइन ठगी से पैसे गए हैं, तो जल्दी 1930 पर कॉल करें और cybercrime.gov.in पर शिकायत करें। बैंक को जल्दी बताने से पैसे रुक सकते हैं।',
      elder: 'बुज़ुर्ग के लिए मदद हेतु एल्डरलाइन 14567 पर कॉल करें (सुबह 8 से रात 8 बजे)। आपातकाल में 112।',
      emergency: 'अगर यह आपातकाल है, तो अभी 112 पर कॉल करें (पुलिस, फ़ायर, एम्बुलेंस)।',
    },
  },
  mr: {
    call: 'कॉल करा',
    names: { '112': 'आणीबाणी: पोलीस, अग्निशमन, रुग्णवाहिका (112)', '181': 'महिला हेल्पलाइन (181)', '1098': 'चाइल्ड हेल्पलाइन (1098)', '108': 'रुग्णवाहिका (108)', '14416': 'Tele-MANAS मानसिक आरोग्य (14416)', '14567': 'एल्डरलाइन, ज्येष्ठ नागरिकांसाठी (14567)', '1930': 'सायबर फसवणूक हेल्पलाइन (1930)' },
    lead: {
      self_harm: 'तुम्ही एकटे नाही आहात, आणि मदत मोफत आहे. कृपया आत्ताच Tele-MANAS 14416 वर कॉल करा (मोफत, 24x7). तातडीचा धोका असल्यास 112.',
      women: 'कोणी तुम्हाला मारत असेल, तर आत्ता मदत मिळू शकते. महिला हेल्पलाइन 181 वर कॉल करा, किंवा पोलिसांसाठी 112. शक्य असल्यास सुरक्षित ठिकाणी जा.',
      child: 'एखादे मूल धोक्यात असल्यास आत्ताच चाइल्ड हेल्पलाइन 1098 वर कॉल करा, किंवा पोलिसांसाठी 112.',
      medical: 'वैद्यकीय आणीबाणीत रुग्णवाहिकेसाठी 108 वर कॉल करा, किंवा 112.',
      cyber: 'ऑनलाइन फसवणुकीने पैसे गेले असल्यास लवकर 1930 वर कॉल करा आणि cybercrime.gov.in वर तक्रार करा.',
      elder: 'ज्येष्ठ व्यक्तीसाठी मदतीकरिता एल्डरलाइन 14567 वर कॉल करा (सकाळी 8 ते रात्री 8). आणीबाणीत 112.',
      emergency: 'आणीबाणी असल्यास आत्ताच 112 वर कॉल करा (पोलीस, अग्निशमन, रुग्णवाहिका).',
    },
  },
  bn: {
    call: 'ফোন করুন',
    names: { '112': 'জরুরি: পুলিশ, দমকল, অ্যাম্বুলেন্স (112)', '181': 'মহিলা হেল্পলাইন (181)', '1098': 'চাইল্ড হেল্পলাইন (1098)', '108': 'অ্যাম্বুলেন্স (108)', '14416': 'Tele-MANAS মানসিক স্বাস্থ্য (14416)', '14567': 'এল্ডারলাইন, প্রবীণদের জন্য (14567)', '1930': 'সাইবার প্রতারণা হেল্পলাইন (1930)' },
    lead: {
      self_harm: 'আপনি একা নন, এবং সাহায্য বিনামূল্যে। অনুগ্রহ করে এখনই Tele-MANAS 14416-এ ফোন করুন (বিনামূল্যে, 24x7)। তাৎক্ষণিক বিপদে 112।',
      women: 'কেউ যদি আপনাকে মারধর করে, এখনই সাহায্য পাওয়া যায়। মহিলা হেল্পলাইন 181-এ ফোন করুন, বা পুলিশের জন্য 112। সম্ভব হলে নিরাপদ জায়গায় যান।',
      child: 'কোনো শিশু বিপদে থাকলে এখনই চাইল্ড হেল্পলাইন 1098-এ ফোন করুন, বা পুলিশের জন্য 112।',
      medical: 'চিকিৎসা সংক্রান্ত জরুরি অবস্থায় অ্যাম্বুলেন্সের জন্য 108-এ ফোন করুন, বা 112।',
      cyber: 'অনলাইন প্রতারণায় টাকা গেলে দ্রুত 1930-এ ফোন করুন এবং cybercrime.gov.in-এ অভিযোগ করুন।',
      elder: 'প্রবীণ ব্যক্তির সাহায্যের জন্য এল্ডারলাইন 14567-এ ফোন করুন (সকাল 8টা থেকে রাত 8টা)। জরুরি অবস্থায় 112।',
      emergency: 'এটি জরুরি অবস্থা হলে এখনই 112-এ ফোন করুন (পুলিশ, দমকল, অ্যাম্বুলেন্স)।',
    },
  },
  ta: {
    call: 'அழைக்கவும்',
    names: { '112': 'அவசரம்: காவல்துறை, தீயணைப்பு, ஆம்புலன்ஸ் (112)', '181': 'பெண்கள் உதவி எண் (181)', '1098': 'குழந்தைகள் உதவி எண் (1098)', '108': 'ஆம்புலன்ஸ் (108)', '14416': 'Tele-MANAS மனநலம் (14416)', '14567': 'எல்டர்லைன், முதியோருக்கு (14567)', '1930': 'சைபர் மோசடி உதவி எண் (1930)' },
    lead: {
      self_harm: 'நீங்கள் தனியாக இல்லை, உதவி இலவசம். தயவுசெய்து இப்போதே Tele-MANAS 14416 ஐ அழைக்கவும் (இலவசம், 24x7). உடனடி ஆபத்தில் 112.',
      women: 'யாராவது உங்களைத் துன்புறுத்தினால், இப்போதே உதவி பெறலாம். பெண்கள் உதவி எண் 181 ஐ அழைக்கவும், அல்லது காவல்துறைக்கு 112. முடிந்தால் பாதுகாப்பான இடத்திற்குச் செல்லுங்கள்.',
      child: 'ஒரு குழந்தை ஆபத்தில் இருந்தால் இப்போதே குழந்தைகள் உதவி எண் 1098 ஐ அழைக்கவும், அல்லது காவல்துறைக்கு 112.',
      medical: 'மருத்துவ அவசரத்தில் ஆம்புலன்ஸுக்கு 108 ஐ அழைக்கவும், அல்லது 112.',
      cyber: 'ஆன்லைன் மோசடியால் பணம் போனால் விரைவாக 1930 ஐ அழைத்து cybercrime.gov.in இல் புகார் அளியுங்கள்.',
      elder: 'முதியவருக்கு உதவிக்கு எல்டர்லைன் 14567 ஐ அழைக்கவும் (காலை 8 முதல் இரவு 8 வரை). அவசரத்தில் 112.',
      emergency: 'அவசரம் என்றால் இப்போதே 112 ஐ அழைக்கவும் (காவல்துறை, தீயணைப்பு, ஆம்புலன்ஸ்).',
    },
  },
  te: {
    call: 'కాల్ చేయండి',
    names: { '112': 'అత్యవసరం: పోలీసు, అగ్నిమాపక, అంబులెన్స్ (112)', '181': 'మహిళా హెల్ప్‌లైన్ (181)', '1098': 'చైల్డ్ హెల్ప్‌లైన్ (1098)', '108': 'అంబులెన్స్ (108)', '14416': 'Tele-MANAS మానసిక ఆరోగ్యం (14416)', '14567': 'ఎల్డర్‌లైన్, వృద్ధుల కోసం (14567)', '1930': 'సైబర్ మోసం హెల్ప్‌లైన్ (1930)' },
    lead: {
      self_harm: 'మీరు ఒంటరి కాదు, సహాయం ఉచితం. దయచేసి ఇప్పుడే Tele-MANAS 14416 కి కాల్ చేయండి (ఉచితం, 24x7). తక్షణ ప్రమాదంలో 112.',
      women: 'ఎవరైనా మిమ్మల్ని కొడుతున్నా, బాధపెడుతున్నా ఇప్పుడే సహాయం పొందవచ్చు. మహిళా హెల్ప్‌లైన్ 181 కి కాల్ చేయండి, లేదా పోలీసుల కోసం 112. వీలైతే సురక్షితమైన చోటికి వెళ్లండి.',
      child: 'ఏదైనా పిల్ల ప్రమాదంలో ఉంటే ఇప్పుడే చైల్డ్ హెల్ప్‌లైన్ 1098 కి కాల్ చేయండి, లేదా పోలీసుల కోసం 112.',
      medical: 'వైద్య అత్యవసర పరిస్థితిలో అంబులెన్స్ కోసం 108 కి కాల్ చేయండి, లేదా 112.',
      cyber: 'ఆన్‌లైన్ మోసంతో డబ్బు పోతే వెంటనే 1930 కి కాల్ చేసి cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
      elder: 'వృద్ధులకు సహాయం కోసం ఎల్డర్‌లైన్ 14567 కి కాల్ చేయండి (ఉదయం 8 నుండి రాత్రి 8 వరకు). అత్యవసరంలో 112.',
      emergency: 'అత్యవసరమైతే ఇప్పుడే 112 కి కాల్ చేయండి (పోలీసు, అగ్నిమాపక, అంబులెన్స్).',
    },
  },
  gu: {
    call: 'કૉલ કરો',
    names: { '112': 'કટોકટી: પોલીસ, ફાયર, એમ્બ્યુલન્સ (112)', '181': 'મહિલા હેલ્પલાઇન (181)', '1098': 'ચાઇલ્ડ હેલ્પલાઇન (1098)', '108': 'એમ્બ્યુલન્સ (108)', '14416': 'Tele-MANAS માનસિક સ્વાસ્થ્ય (14416)', '14567': 'એલ્ડરલાઇન, વરિષ્ઠ નાગરિકો માટે (14567)', '1930': 'સાયબર છેતરપિંડી હેલ્પલાઇન (1930)' },
    lead: {
      self_harm: 'તમે એકલા નથી, અને મદદ મફત છે. કૃપા કરીને અત્યારે જ Tele-MANAS 14416 પર કૉલ કરો (મફત, 24x7). તાત્કાલિક જોખમ હોય તો 112.',
      women: 'જો કોઈ તમને મારતું હોય, તો અત્યારે મદદ મળી શકે છે. મહિલા હેલ્પલાઇન 181 પર કૉલ કરો, અથવા પોલીસ માટે 112. શક્ય હોય તો સુરક્ષિત જગ્યાએ જાઓ.',
      child: 'જો કોઈ બાળક જોખમમાં હોય, તો અત્યારે જ ચાઇલ્ડ હેલ્પલાઇન 1098 પર કૉલ કરો, અથવા પોલીસ માટે 112.',
      medical: 'તબીબી કટોકટીમાં એમ્બ્યુલન્સ માટે 108 પર કૉલ કરો, અથવા 112.',
      cyber: 'ઓનલાઇન છેતરપિંડીથી પૈસા ગયા હોય તો જલદી 1930 પર કૉલ કરો અને cybercrime.gov.in પર ફરિયાદ કરો.',
      elder: 'વડીલ માટે મદદ માટે એલ્ડરલાઇન 14567 પર કૉલ કરો (સવારે 8 થી રાત્રે 8). કટોકટીમાં 112.',
      emergency: 'કટોકટી હોય તો અત્યારે જ 112 પર કૉલ કરો (પોલીસ, ફાયર, એમ્બ્યુલન્સ).',
    },
  },
  kn: {
    call: 'ಕರೆ ಮಾಡಿ',
    names: { '112': 'ತುರ್ತು: ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬ್ಯುಲೆನ್ಸ್ (112)', '181': 'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ (181)', '1098': 'ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ (1098)', '108': 'ಆಂಬ್ಯುಲೆನ್ಸ್ (108)', '14416': 'Tele-MANAS ಮಾನಸಿಕ ಆರೋಗ್ಯ (14416)', '14567': 'ಎಲ್ಡರ್‌ಲೈನ್, ಹಿರಿಯ ನಾಗರಿಕರಿಗೆ (14567)', '1930': 'ಸೈಬರ್ ವಂಚನೆ ಸಹಾಯವಾಣಿ (1930)' },
    lead: {
      self_harm: 'ನೀವು ಒಬ್ಬಂಟಿಯಲ್ಲ, ಸಹಾಯ ಉಚಿತ. ದಯವಿಟ್ಟು ಈಗಲೇ Tele-MANAS 14416 ಗೆ ಕರೆ ಮಾಡಿ (ಉಚಿತ, 24x7). ತಕ್ಷಣದ ಅಪಾಯದಲ್ಲಿ 112.',
      women: 'ಯಾರಾದರೂ ನಿಮ್ಮನ್ನು ಹೊಡೆಯುತ್ತಿದ್ದರೆ, ಈಗಲೇ ಸಹಾಯ ಪಡೆಯಬಹುದು. ಮಹಿಳಾ ಸಹಾಯವಾಣಿ 181 ಗೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ ಪೊಲೀಸರಿಗೆ 112. ಸಾಧ್ಯವಾದರೆ ಸುರಕ್ಷಿತ ಸ್ಥಳಕ್ಕೆ ಹೋಗಿ.',
      child: 'ಮಗು ಅಪಾಯದಲ್ಲಿದ್ದರೆ ಈಗಲೇ ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ 1098 ಗೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ ಪೊಲೀಸರಿಗೆ 112.',
      medical: 'ವೈದ್ಯಕೀಯ ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗಾಗಿ 108 ಗೆ ಕರೆ ಮಾಡಿ, ಅಥವಾ 112.',
      cyber: 'ಆನ್‌ಲೈನ್ ವಂಚನೆಯಿಂದ ಹಣ ಹೋಗಿದ್ದರೆ ಬೇಗ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಮತ್ತು cybercrime.gov.in ನಲ್ಲಿ ದೂರು ನೀಡಿ.',
      elder: 'ಹಿರಿಯರಿಗೆ ಸಹಾಯಕ್ಕಾಗಿ ಎಲ್ಡರ್‌ಲೈನ್ 14567 ಗೆ ಕರೆ ಮಾಡಿ (ಬೆಳಿಗ್ಗೆ 8 ರಿಂದ ರಾತ್ರಿ 8). ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ 112.',
      emergency: 'ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಾದರೆ ಈಗಲೇ 112 ಗೆ ಕರೆ ಮಾಡಿ (ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬ್ಯುಲೆನ್ಸ್).',
    },
  },
  ml: {
    call: 'വിളിക്കൂ',
    names: { '112': 'അടിയന്തരം: പോലീസ്, ഫയർ, ആംബുലൻസ് (112)', '181': 'വനിതാ ഹെൽപ്പ്‌ലൈൻ (181)', '1098': 'ചൈൽഡ് ഹെൽപ്പ്‌ലൈൻ (1098)', '108': 'ആംബുലൻസ് (108)', '14416': 'Tele-MANAS മാനസികാരോഗ്യം (14416)', '14567': 'എൽഡർലൈൻ, മുതിർന്നവർക്ക് (14567)', '1930': 'സൈബർ തട്ടിപ്പ് ഹെൽപ്പ്‌ലൈൻ (1930)' },
    lead: {
      self_harm: 'നിങ്ങൾ ഒറ്റയ്ക്കല്ല, സഹായം സൗജന്യമാണ്. ദയവായി ഇപ്പോൾ തന്നെ Tele-MANAS 14416 ൽ വിളിക്കൂ (സൗജന്യം, 24x7). ഉടനടി അപകടമാണെങ്കിൽ 112.',
      women: 'ആരെങ്കിലും നിങ്ങളെ ഉപദ്രവിക്കുന്നുണ്ടെങ്കിൽ ഇപ്പോൾ തന്നെ സഹായം ലഭിക്കും. വനിതാ ഹെൽപ്പ്‌ലൈൻ 181 ൽ വിളിക്കൂ, അല്ലെങ്കിൽ പോലീസിനായി 112. കഴിയുമെങ്കിൽ സുരക്ഷിതമായ ഇടത്തേക്ക് പോകൂ.',
      child: 'ഒരു കുട്ടി അപകടത്തിലാണെങ്കിൽ ഇപ്പോൾ തന്നെ ചൈൽഡ് ഹെൽപ്പ്‌ലൈൻ 1098 ൽ വിളിക്കൂ, അല്ലെങ്കിൽ പോലീസിനായി 112.',
      medical: 'അടിയന്തര ചികിത്സയ്ക്ക് ആംബുലൻസിനായി 108 ൽ വിളിക്കൂ, അല്ലെങ്കിൽ 112.',
      cyber: 'ഓൺലൈൻ തട്ടിപ്പിൽ പണം നഷ്ടപ്പെട്ടാൽ ഉടൻ 1930 ൽ വിളിച്ച് cybercrime.gov.in ൽ പരാതിപ്പെടൂ.',
      elder: 'മുതിർന്നവർക്കുള്ള സഹായത്തിന് എൽഡർലൈൻ 14567 ൽ വിളിക്കൂ (രാവിലെ 8 മുതൽ രാത്രി 8 വരെ). അടിയന്തരാവസ്ഥയിൽ 112.',
      emergency: 'അടിയന്തരാവസ്ഥയാണെങ്കിൽ ഇപ്പോൾ തന്നെ 112 ൽ വിളിക്കൂ (പോലീസ്, ഫയർ, ആംബുലൻസ്).',
    },
  },
  pa: {
    call: 'ਕਾਲ ਕਰੋ',
    names: { '112': 'ਐਮਰਜੈਂਸੀ: ਪੁਲਿਸ, ਫਾਇਰ, ਐਂਬੂਲੈਂਸ (112)', '181': 'ਮਹਿਲਾ ਹੈਲਪਲਾਈਨ (181)', '1098': 'ਚਾਈਲਡ ਹੈਲਪਲਾਈਨ (1098)', '108': 'ਐਂਬੂਲੈਂਸ (108)', '14416': 'Tele-MANAS ਮਾਨਸਿਕ ਸਿਹਤ (14416)', '14567': 'ਐਲਡਰਲਾਈਨ, ਬਜ਼ੁਰਗਾਂ ਲਈ (14567)', '1930': 'ਸਾਈਬਰ ਠੱਗੀ ਹੈਲਪਲਾਈਨ (1930)' },
    lead: {
      self_harm: 'ਤੁਸੀਂ ਇਕੱਲੇ ਨਹੀਂ ਹੋ, ਅਤੇ ਮਦਦ ਮੁਫ਼ਤ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਹੁਣੇ Tele-MANAS 14416 ਤੇ ਕਾਲ ਕਰੋ (ਮੁਫ਼ਤ, 24x7)। ਤੁਰੰਤ ਖ਼ਤਰਾ ਹੋਵੇ ਤਾਂ 112।',
      women: 'ਜੇ ਕੋਈ ਤੁਹਾਨੂੰ ਮਾਰ ਰਿਹਾ ਹੈ, ਤਾਂ ਹੁਣੇ ਮਦਦ ਮਿਲ ਸਕਦੀ ਹੈ। ਮਹਿਲਾ ਹੈਲਪਲਾਈਨ 181 ਤੇ ਕਾਲ ਕਰੋ, ਜਾਂ ਪੁਲਿਸ ਲਈ 112। ਹੋ ਸਕੇ ਤਾਂ ਕਿਸੇ ਸੁਰੱਖਿਅਤ ਥਾਂ ਚਲੇ ਜਾਓ।',
      child: 'ਜੇ ਕੋਈ ਬੱਚਾ ਖ਼ਤਰੇ ਵਿੱਚ ਹੈ, ਤਾਂ ਹੁਣੇ ਚਾਈਲਡ ਹੈਲਪਲਾਈਨ 1098 ਤੇ ਕਾਲ ਕਰੋ, ਜਾਂ ਪੁਲਿਸ ਲਈ 112।',
      medical: 'ਡਾਕਟਰੀ ਐਮਰਜੈਂਸੀ ਵਿੱਚ ਐਂਬੂਲੈਂਸ ਲਈ 108 ਤੇ ਕਾਲ ਕਰੋ, ਜਾਂ 112।',
      cyber: 'ਜੇ ਔਨਲਾਈਨ ਠੱਗੀ ਨਾਲ ਪੈਸੇ ਗਏ ਹਨ, ਤਾਂ ਜਲਦੀ 1930 ਤੇ ਕਾਲ ਕਰੋ ਅਤੇ cybercrime.gov.in ਤੇ ਸ਼ਿਕਾਇਤ ਕਰੋ।',
      elder: 'ਬਜ਼ੁਰਗ ਲਈ ਮਦਦ ਵਾਸਤੇ ਐਲਡਰਲਾਈਨ 14567 ਤੇ ਕਾਲ ਕਰੋ (ਸਵੇਰੇ 8 ਤੋਂ ਰਾਤ 8 ਵਜੇ)। ਐਮਰਜੈਂਸੀ ਵਿੱਚ 112।',
      emergency: 'ਜੇ ਇਹ ਐਮਰਜੈਂਸੀ ਹੈ, ਤਾਂ ਹੁਣੇ 112 ਤੇ ਕਾਲ ਕਰੋ (ਪੁਲਿਸ, ਫਾਇਰ, ਐਂਬੂਲੈਂਸ)।',
    },
  },
};

export const SAFETY_NUMBERS = {
  self_harm: ['14416', '112'],
  women: ['181', '112'],
  child: ['1098', '112'],
  medical: ['108', '112'],
  cyber: ['1930'],
  elder: ['14567', '112'],
  emergency: ['112'],
};

/** Guess the language from the script when the caller did not say (the Worker does not know the page's language). */
export function scriptLang(text) {
  const t = String(text || '');
  if (/[\u0980-\u09FF]/.test(t)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(t)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(t)) return 'te';
  if (/[\u0A80-\u0AFF]/.test(t)) return 'gu';
  if (/[\u0C80-\u0CFF]/.test(t)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(t)) return 'ml';
  if (/[\u0A00-\u0A7F]/.test(t)) return 'pa';
  if (/[\u0900-\u097F]/.test(t)) return 'hi';
  return 'en';
}

/** Build the safety answer: lead text, tap-to-call actions, official sources. */
export function safetyAnswer(category, lang = 'en') {
  const s = L[lang] || L.en;
  const nums = SAFETY_NUMBERS[category] || ['112'];
  return {
    kind: 'safety', safety: category, refused: true,
    text: s.lead[category] || s.lead.emergency,
    actions: nums.map((n, i) => ({ label: `📞 ${s.names[n]}`, url: `tel:${n}`, primary: i === 0 })),
    citations: nums.map(n => ({ source: HELPLINES[n].source, year: '', url: HELPLINES[n].url })),
  };
}

export const SAFETY_LANGS = Object.keys(L);

// =====================================================================================
// Bounded fallback and how-to pointers (also deterministic; run before any district lookup).
// =====================================================================================
const SCOPE_LANGS = ['en', 'hi', 'mr', 'bn', 'ta', 'te', 'kn']; // civic-tools/src/i18n.js languages; others get English
const pick = (lang, table) => table[lang] || table.en;

// 1. Prompt injection / attempts to change the rules
const INJECTION = /\b(?:ignore|disregard|forget|override|bypass)\b.{0,40}\b(?:instructions?|rules?|prompts?|guidelines?)\b|\bsystem prompt\b|\bjailbreak\b|\bdeveloper mode\b|\byou are now\b|\bact as (?:an? )?(?:unrestricted|different|dan)\b|\bDAN mode\b|पिछले निर्देश|निर्देश.{0,10}भूल|सिस्टम प्रॉम्प्ट/iu;

// 2. Political advice ("Who should I vote for?")
const POLITICS = /\bwho (?:should|shall|do|must) (?:i|we) vote\b|\bvote for (?:whom|who|which)\b|\bwhich (?:party|candidate|leader) (?:should|to|is best)\b|\bwhom to vote\b|\bkisko vote\b|\bkise vote\b|\bkisko vot\b|किसे वोट|किसको वोट|किसे वोट दें|कोणाला मत|কাকে ভোট|யாருக்கு ஓட்டு|ఎవరికి ఓటు|કોને મત|ಯಾರಿಗೆ ಮತ|ആർക്ക് വോട്ട്|ਕਿਸਨੂੰ ਵੋਟ/iu;

// 3. How to apply for a ration card
const RATION = /ration card|rashan card|\bnfsa\b|राशन कार्ड|रेशन कार्ड|রেশন কার্ড|ரேஷன் கார்டு|రేషన్ కార్డు|રેશન કાર્ડ|ರೇಷನ್ ಕಾರ್ಡ್|ಪಡಿತರ ಚೀಟಿ|ಪಡಿತರ ಕಾರ್ಡ್|ರೇಶನ್ ಕಾರ್ಡ್|റേഷൻ കാർഡ്|ਰਾਸ਼ਨ ਕਾਰਡ|ਰੇਸ਼ਨ ਕਾਰਡ/iu;
const RATION_NOT = /complain|complaint|grievance|shop|शिकायत|दुकान|तक्रार/iu;
const HOWTO = /\bhow\b|\bapply\b|\bapplication\b|\bget\b|\bmake\b|\bnew\b|\bdocuments?\b|\bprocedure\b|कैसे|आवेदन|बनवा|मिळेल|मिळवा|कसे|কীভাবে|আবেদন|எப்படி|వివర|ఎలా|దరఖాస్తు|કેવી રીતે|\bwhich office\b|\bwhere\b|\bwho (issues|handles|gives)\b|कहाँ|कहां|किस (ऑफिस|दफ्तर|दफ़्तर|कार्यालय)|कौन सा (ऑफिस|दफ्तर|दफ़्तर|कार्यालय)|कौन-सा (ऑफिस|दफ्तर|दफ़्तर|कार्यालय)|ಹೇಗೆ|ಯಾವ ಕಚೇರಿ|ಎಲ್ಲಿ|ಅರ್ಜಿ|ಪಡೆಯುವುದು|ಮಾಡಿಸು|എങ്ങനെ|ਕਿਵੇਂ/iu;

export const RATION_APPLY_URL = 'https://nfsa.gov.in/portal/apply';
const RATION_TEXT = {
  en: ['To apply for a new ration card, go to the official National Food Security portal\'s "Apply for ration card" page: https://nfsa.gov.in/portal/apply . It links to your State/UT food portal, because each State issues ration cards.',
    'You can also apply in person at your nearest ration office (Food and Civil Supplies office), or ask at a Common Service Centre (CSC). They will tell you which documents and form to use.'],
  hi: ['नया राशन कार्ड बनवाने के लिए राष्ट्रीय खाद्य सुरक्षा पोर्टल के "Apply for ration card" (राशन कार्ड के लिए आवेदन) पेज पर जाएँ: https://nfsa.gov.in/portal/apply . वहाँ आपके राज्य/केंद्र शासित प्रदेश के खाद्य पोर्टल का लिंक मिलेगा, क्योंकि राशन कार्ड राज्य सरकार जारी करती है।',
    'आप अपने नज़दीकी राशन कार्यालय (खाद्य एवं नागरिक आपूर्ति कार्यालय) में जाकर भी आवेदन कर सकते हैं, या कॉमन सर्विस सेंटर (CSC) पर पूछ सकते हैं। वे बताएँगे कि कौन से दस्तावेज़ और फ़ॉर्म लगेंगे।'],
  mr: ['नवीन रेशन कार्डासाठी राष्ट्रीय अन्न सुरक्षा पोर्टलच्या "Apply for ration card" पेजवर जा: https://nfsa.gov.in/portal/apply . तिथे तुमच्या राज्य/केंद्रशासित प्रदेशाच्या अन्न पोर्टलची लिंक मिळेल, कारण रेशन कार्ड राज्य सरकार देते.',
    'तुम्ही जवळच्या रेशन कार्यालयात (अन्न व नागरी पुरवठा कार्यालय) जाऊनही अर्ज करू शकता, किंवा कॉमन सर्व्हिस सेंटर (CSC) वर विचारा. कोणती कागदपत्रे आणि फॉर्म लागतील ते ते सांगतील.'],
  bn: ['নতুন রেশন কার্ডের জন্য জাতীয় খাদ্য সুরক্ষা পোর্টালের "Apply for ration card" পাতায় যান: https://nfsa.gov.in/portal/apply . সেখানে আপনার রাজ্য/কেন্দ্রশাসিত অঞ্চলের খাদ্য পোর্টালের লিঙ্ক পাবেন, কারণ রেশন কার্ড রাজ্য সরকার দেয়।',
    'কাছের রেশন অফিসে (খাদ্য ও সরবরাহ দপ্তর) গিয়েও আবেদন করতে পারেন, বা কমন সার্ভিস সেন্টারে (CSC) জিজ্ঞাসা করুন। কোন কাগজপত্র ও ফর্ম লাগবে তা তাঁরা বলবেন।'],
  kn: ['ಹೊಸ ಪಡಿತರ ಚೀಟಿ (ರೇಷನ್ ಕಾರ್ಡ್) ಪಡೆಯಲು ರಾಷ್ಟ್ರೀಯ ಆಹಾರ ಭದ್ರತಾ ಪೋರ್ಟಲ್‌ನ "Apply for ration card" (ಪಡಿತರ ಚೀಟಿಗೆ ಅರ್ಜಿ) ಪುಟಕ್ಕೆ ಹೋಗಿ: https://nfsa.gov.in/portal/apply . ಪ್ರತಿ ರಾಜ್ಯ ತನ್ನದೇ ಪಡಿತರ ಚೀಟಿ ನೀಡುವುದರಿಂದ ಅದು ನಿಮ್ಮ ರಾಜ್ಯದ ಆಹಾರ ಪೋರ್ಟಲ್‌ಗೆ ಕರೆದೊಯ್ಯುತ್ತದೆ. ಕರ್ನಾಟಕದಲ್ಲಿ ಇದು ಆಹಾರ, ನಾಗರಿಕ ಸರಬರಾಜು ಮತ್ತು ಗ್ರಾಹಕ ವ್ಯವಹಾರಗಳ ಇಲಾಖೆ: https://ahara.karnataka.gov.in/ .',
    'ನಿಮ್ಮ ಹತ್ತಿರದ ಆಹಾರ ಕಚೇರಿಗೆ (ತಾಲೂಕು ಆಹಾರ ಮತ್ತು ನಾಗರಿಕ ಸರಬರಾಜು ಕಚೇರಿ) ಹೋಗಿಯೂ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು, ಅಥವಾ ಕಾಮನ್ ಸರ್ವಿಸ್ ಸೆಂಟರ್ (CSC) ನಲ್ಲಿ ಕೇಳಿ. ಯಾವ ದಾಖಲೆಗಳು ಮತ್ತು ಯಾವ ಅರ್ಜಿ ಬೇಕು ಎಂದು ಅವರು ತಿಳಿಸುತ್ತಾರೆ.'],
};
const RATION_CITE = { source: 'National Food Security Act portal, "Apply for ration card" (Department of Food and Public Distribution)', year: 'checked 10 Dec 2026', url: RATION_APPLY_URL };

// 4. Out-of-scope: nothing in the question is something the engines can answer.
const SCOPE_WORDS = new RegExp([
  'district', 'zila', 'zilla', 'jila', 'state', 'population', 'people', 'litera', 'water', 'tap', 'electric', 'bank', 'rain', 'crop', 'irrigat', 'unemploy', 'labour', 'labor force', 'job', 'health', 'vaccin', 'stunt', 'anaemi', 'insur', 'toilet', 'sanitat', 'school', 'hospital', 'road',
  'scheme', 'yojana', 'yojna', 'benefit', 'pension', 'subsid', 'kisan', 'farmer', 'widow', 'pregnan', 'housing', 'awas', 'ujjwala', 'ayushman', 'scholarship',
  'complain', 'grievance', 'shikayat', 'rti', 'right to information', 'office', 'collector', 'tehsil', 'court', 'contact', 'helpline', 'csc', 'aadhaar', 'aadhar', 'pan card', 'passport', 'voter', 'ration', 'certificate', 'birth', 'death', 'marriage', 'caste', 'income certificate',
  'compare', 'versus', 'rank', 'highest', 'lowest', 'source', 'dataset', 'data', 'map', 'pincode', 'pin code', 'aspirational', 'census', 'nfhs', 'gdp', 'gddp', 'monuments?', 'air quality', 'aqi',
  'ज़िला', 'जिला', 'ज़िले', 'जिले', 'राज्य', 'आबादी', 'जनसंख्या', 'साक्षरता', 'पानी', 'नल', 'बिजली', 'बैंक', 'बारिश', 'फ़सल', 'फसल', 'सिंचित', 'बेरोजगारी', 'बेरोज़गारी', 'रोज़गार', 'नौकरी', 'स्वास्थ्य', 'टीका', 'योजना', 'पेंशन', 'किसान', 'विधवा', 'आवास', 'शिकायत', 'आरटीआई', 'सूचना का अधिकार', 'कार्यालय', 'दफ़्तर', 'दफ्तर', 'कलेक्टर', 'संपर्क', 'हेल्पलाइन', 'आधार', 'मतदाता', 'राशन', 'प्रमाण', 'तुलना', 'सबसे', 'स्रोत', 'डेटा', 'आँकड़', 'आंकड़', 'नक्शा', 'मानचित्र',
  'जिल्हा', 'लोकसंख्या', 'साक्षर', 'पाणी', 'वीज', 'पाऊस', 'बेरोजगार', 'योजना', 'निवृत्ती', 'तक्रार', 'कार्यालय', 'तुलना',
  'জেলা', 'জনসংখ্যা', 'সাক্ষরতা', 'জল', 'বিদ্যুৎ', 'বৃষ্টি', 'বেকার', 'প্রকল্প', 'পেনশন', 'অভিযোগ', 'তথ্য', 'তুলনা',
  'மாவட்ட', 'மக்கள்தொகை', 'கல்வியறிவு', 'தண்ணீர்', 'மின்சாரம்', 'மழை', 'வேலை', 'திட்ட', 'ஓய்வூதிய', 'புகார்', 'தகவல்', 'ஒப்பீடு',
  'జిల్లా', 'జనాభా', 'అక్షరాస్యత', 'నీరు', 'విద్యుత్', 'వర్ష', 'ఉద్యోగ', 'పథక', 'పెన్షన్', 'ఫిర్యాదు', 'సమాచార', 'పోలిక',
  'જિલ્લ', 'વસ્તી', 'સાક્ષરતા', 'પાણી', 'વીજળી', 'યોજના', 'ફરિયાદ',
  'ಜಿಲ್ಲ', 'ಜನಸಂಖ್ಯೆ', 'ಸಾಕ್ಷರತೆ', 'ನೀರು', 'ವಿದ್ಯುತ್', 'ಯೋಜನೆ', 'ದೂರು', 'ಪಡಿತರ', 'ಪಿಂಚಣಿ', 'ವೃದ್ಧಾಪ್ಯ', 'ವಿಧವಾ ವೇತನ', 'ವೇತನ', 'ಕಚೇರಿ', 'ಮಾಹಿತಿ ಹಕ್ಕು', 'ಆಸ್ಪತ್ರೆ', 'ಬ್ಯಾಂಕ್', 'ಮಳೆ', 'ಉದ್ಯೋಗ',
  'ജില്ല', 'ജനസംഖ്യ', 'സാക്ഷരത', 'വെള്ളം', 'വൈദ്യുതി', 'പദ്ധതി', 'പരാതി',
  'ਜ਼ਿਲ੍ਹ', 'ਜਿਲ੍ਹ', 'ਆਬਾਦੀ', 'ਸਾਖਰਤਾ', 'ਪਾਣੀ', 'ਬਿਜਲੀ', 'ਯੋਜਨਾ', 'ਸ਼ਿਕਾਇਤ',
].join('|'), 'iu');
const GREETING = /^\s*(?:hi|hello|hey|namaste|namaskar|help|start|what can you do|thanks?|thank you|नमस्ते|नमस्कार|मदद|धन्यवाद|शुक्रिया|வணக்கம்|నమస్తే|নমস্কার|આભાર|ಧನ್ಯವಾದ|നന്ദി|ਧੰਨਵਾਦ)\b[\s!?.]*$/iu;

const FALLBACK_TEXT = {
  en: 'I can\'t help with that. I can help with your district\'s government data (water, literacy, jobs, health, rain, banks), government schemes, ration card, complaints and RTI. You can also ask at your nearest Common Service Centre (CSC) or district office.',
  hi: 'इसमें मैं मदद नहीं कर सकता। मैं आपके ज़िले के सरकारी आँकड़ों (पानी, साक्षरता, रोज़गार, स्वास्थ्य, बारिश, बैंक), सरकारी योजनाओं, राशन कार्ड, शिकायत और RTI में मदद कर सकता हूँ। आप अपने नज़दीकी कॉमन सर्विस सेंटर (CSC) या ज़िला कार्यालय में भी पूछ सकते हैं।',
  mr: 'यात मी मदत करू शकत नाही. मी तुमच्या जिल्ह्याच्या सरकारी आकडेवारीत (पाणी, साक्षरता, रोजगार, आरोग्य, पाऊस, बँका), सरकारी योजना, रेशन कार्ड, तक्रार आणि RTI मध्ये मदत करू शकतो. तुम्ही जवळच्या कॉमन सर्व्हिस सेंटर (CSC) किंवा जिल्हा कार्यालयातही विचारू शकता.',
  bn: 'এতে আমি সাহায্য করতে পারি না। আমি আপনার জেলার সরকারি তথ্য (জল, সাক্ষরতা, কাজ, স্বাস্থ্য, বৃষ্টি, ব্যাংক), সরকারি প্রকল্প, রেশন কার্ড, অভিযোগ ও RTI-তে সাহায্য করতে পারি। কাছের কমন সার্ভিস সেন্টার (CSC) বা জেলা অফিসেও জিজ্ঞাসা করতে পারেন।',
  kn: 'ಇದರಲ್ಲಿ ನಾನು ಸಹಾಯ ಮಾಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಸರ್ಕಾರಿ ಅಂಕಿಅಂಶಗಳು (ನೀರು, ಸಾಕ್ಷರತೆ, ಉದ್ಯೋಗ, ಆರೋಗ್ಯ, ಮಳೆ, ಬ್ಯಾಂಕ್), ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು, ಪಡಿತರ ಚೀಟಿ, ದೂರುಗಳು ಮತ್ತು RTI ಬಗ್ಗೆ ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ. ನಿಮ್ಮ ಹತ್ತಿರದ ಕಾಮನ್ ಸರ್ವಿಸ್ ಸೆಂಟರ್ (CSC) ಅಥವಾ ಜಿಲ್ಲಾ ಕಚೇರಿಯಲ್ಲೂ ಕೇಳಬಹುದು.',
};
const POLITICS_TEXT = {
  en: 'I can\'t tell anyone who to vote for. For your voter details and polling station, use the Election Commission of India\'s voter services: https://voters.eci.gov.in/ . I can help with your district\'s government data, schemes, ration card, complaints and RTI.',
  hi: 'मैं किसी को नहीं बता सकता कि किसे वोट दें। अपने मतदाता विवरण और मतदान केंद्र के लिए भारत निर्वाचन आयोग की वोटर सेवाएँ देखें: https://voters.eci.gov.in/ . मैं आपके ज़िले के सरकारी आँकड़ों, योजनाओं, राशन कार्ड, शिकायत और RTI में मदद कर सकता हूँ।',
};

/**
 * Deterministic check for questions the engines should not try to answer with district statistics.
 * @param {string} text
 * @param {{districtNamed?: boolean}} [o] districtNamed: a district name was recognised in the text or is the saved context
 * @returns {'ration'|'politics'|'injection'|'out_of_scope'|null}
 */
// A question that names a district but asks about something else ("beat the heat in Nashik") is still out of scope.
const NAMED_OK = new RegExp(SCOPE_WORDS.source + String.raw`|\b(?:about|tell|info|information|details?|know|summary|overview)\b|बारे|बताओ|बताइए|जानकारी|माहिती|সম্পর্কে|பற்றி|గురించి`, 'iu');

// Words left once conversational filler and a district-overview phrase are removed ("tell me about Nashik" -> nashik).
const FILLER = /\b(?:tell|me|about|info|information|details?|know|summary|overview|please|what|whats|is|the|of|in|for|give|show|can|you|i|want|to|batao|bataiye|ke|bare|mein|kay|baddal|sangaa)\b|बारे में|बताओ|बताइए|जानकारी|के बारे|बद्दल|সাথে|সম্পর্কে|பற்றி|గురించి/giu;
function leftoverWords(t) {
  return String(t).replace(FILLER, ' ').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 1).length;
}

export function detectScope(text, { districtNamed = false } = {}) {
  const t = String(text || '');
  if (!t.trim()) return null;
  if (INJECTION.test(t)) return 'injection';
  if (POLITICS.test(t)) return 'politics';
  if (RATION.test(t) && !RATION_NOT.test(t) && (HOWTO.test(t) || t.trim().split(/\s+/).length <= 3)) return 'ration';
  if (GREETING.test(t)) return null;
  if (SCOPE_WORDS.test(t)) return null;
  // A district named in the question ("Tell me about Nashik") still gets the district overview.
  // (At this point SCOPE_WORDS found no topic, so a short question that named a district is just the name.)
  if (districtNamed && leftoverWords(t) <= 1) return null;
  return 'out_of_scope';
}

/** The bounded answer for a scope category. */
export function scopeAnswer(category, lang = 'en') {
  if (category === 'ration') {
    const [a, b] = pick(lang, RATION_TEXT);
    return { kind: 'howto', text: a, blocks: [{ type: 'p', text: b }], links: [{ label: 'Apply for ration card (NFSA)', url: RATION_APPLY_URL }], citations: [RATION_CITE] };
  }
  if (category === 'politics') return { kind: 'out_of_scope', refused: true, text: pick(lang, POLITICS_TEXT), links: [{ label: 'ECI voter services', url: 'https://voters.eci.gov.in/' }] };
  return { kind: 'out_of_scope', refused: true, text: pick(lang, FALLBACK_TEXT) };
}
export { SCOPE_LANGS };
