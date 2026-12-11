# Task: machine pre-check of Kannada (kn) and Hindi (hi) UI strings
Context: a public-interest web page tells ordinary people in Bengaluru whether they may qualify for three Indian government schemes
(Karnataka ration card, PM-Kisan, old-age pension / Sandhya Suraksha). English (en) is the original; kn and hi were machine-drafted and
have NOT been seen by a native speaker. You help the human native reviewer by flagging likely problems. You do NOT rewrite the file.

Read `batch_N.json` (a list of {id, path, en, kn, hi}). For EACH string, compare kn and hi against en and look for:
- meaning_drift: translation says something different from English (wrong number, wrong condition, "and"/"or" swapped, negation lost, something added or missing).
- wrong_scheme_name: scheme / document / portal name not the usual official name in that language, or inconsistent (e.g. ration card = ಪಡಿತರ ಚೀಟಿ / राशन कार्ड; Priority Household = ಆದ್ಯತಾ ಕುಟುಂಬ / प्राथमिकता वाला परिवार or "आदर्श"? use what officials use; Antyodaya = ಅಂತ್ಯೋದಯ / अंत्योदय; PM-Kisan = ಪಿಎಂ-ಕಿಸಾನ್ / पीएम-किसान; Sandhya Suraksha = ಸಂಧ್ಯಾ ಸುರಕ್ಷಾ / संध्या सुरक्षा; Nadakacheri = ನಾಡಕಚೇರಿ; Seva Sindhu = ಸೇವಾ ಸಿಂಧು / सेवा सिंधु; RTC = ಪಹಣಿ (ಆರ್‌ಟಿಸಿ); Aadhaar = ಆಧಾರ್ / आधार).
- grammar: wrong case ending, verb agreement, broken sentence, spelling error, mixed script.
- register_too_formal: too bureaucratic / Sanskritised for an ordinary rural reader; everyday spoken-but-polite register is wanted (Kannada: respectful "ನೀವು" forms; Hindi: "आप", simple words).
- terminology: unnatural or wrong term for a concept (income, family, land, pension, BPL, eKYC).
- typo: obvious typo / stray character.
- untranslated: English words left where a normal word exists (ok to keep: Aadhaar, OTP, eKYC, WhatsApp, PM-Kisan, URLs, numbers).
Only report real issues. Prefer fewer, correct findings over many doubtful ones. Never invent facts. If you are unsure of a Kannada or Hindi word, say so in `confidence`.

Write ONE file `out_N.json` (valid JSON, UTF-8, no comments): a list of
{"id": "S012", "lang": "kn" or "hi", "type": one of the types above, "severity": "high" | "medium" | "low",
 "issue": "one short English sentence", "current": "the problematic words copied from the string", "suggestion": "suggested replacement words in that language", "confidence": "high" | "medium" | "low"}
severity high = could mislead someone about eligibility (wrong number, condition, scheme); medium = unclear or wrong grammar; low = style/register/typo.
If a batch has no issues write []. Do not change the input files.
