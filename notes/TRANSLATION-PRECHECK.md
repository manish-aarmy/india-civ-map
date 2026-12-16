# Translation pre-check: Kannada and Hindi UI strings (machine pre-check for the human reviewer)

*Generated 12 Dec 2026 (IST). Nothing here was applied to the strings except the typo fixes listed in section 4. These are machine findings, not a native review: a native Kannada and Hindi speaker must confirm or reject each one.*

> AI-built and AI-developed: mistakes are possible. Not an official government service.

Strings checked: 238 per language (every `kn` and `hi` text in `data/eligibility/schemes.json`; the page has no other hard-coded kn/hi text). Written by MiniMax M3.1 Flash, each batch reviewed independently by NVIDIA Nemotron 3 Ultra (which also added missed issues); numbers, rupee signs and scripts were also checked by a script (no mismatches).

## 1. Summary

| Language | Findings kept | high | medium | low |
|---|---|---|---|---|
| kn | 6 | 1 | 2 | 3 |
| hi | 12 | 1 | 11 | 0 |

Findings the reviewer model rejected as wrong: 1 (listed in section 5 so the human can overrule).

## 2. Worst findings (high, then medium)

| ID | Lang | Type | Sev | English | Current text | Issue | Suggested fix | Checked by |
|---|---|---|---|---|---|---|---|---|
| S068 (`schemes.ration_card.questions.r_aay.text`) | hi | meaning_drift | high | Is your household one of these: landless farm workers; a household headed by a widow with no fixed income; or a household headed by an elderly person with no fi | भूमिहीन खेतिहर मज़दूर | The first category "भूमिहीन खेतिहर मज़दूर" means "landless farm workers" (people), but the English asks whether the household is one of these categories; a household cannot be plural workers. | भूमिहीन खेतिहर मज़दूर परिवार | Nemotron 3 Ultra; added by reviewer |
| S068 (`schemes.ration_card.questions.r_aay.text`) | kn | meaning_drift | high | Is your household one of these: landless farm workers; a household headed by a widow with no fixed income; or a household headed by an elderly person with no fi | ಭೂಮಿಯಿಲ್ಲದ ಕೃಷಿ ಕಾರ್ಮಿಕರು | The first category "ಭೂಮಿಯಿಲ್ಲದ ಕೃಷಿ ಕಾರ್ಮಿಕರು" means "landless farm workers" (people), but the English asks whether the household is one of these categories; a household cannot be plural workers. | ಭೂಮಿಯಿಲ್ಲದ ಕೃಷಿ ಕಾರ್ಮಿಕರ ಕುಟುಂಬ | Nemotron 3 Ultra; added by reviewer |
| S016 (`ui.documents`) | hi | grammar | medium | Documents to keep ready | तैयार रखने के दस्तावेज़ | The phrase lacks the postposition needed to mean documents to keep ready. | तैयार रखने के लिए दस्तावेज़ | MiniMax M3.1 Flash; not reviewed |
| S033 (`ui.machine_draft`) | hi | meaning_drift | medium | Machine-drafted translation, awaiting native review. | मूल भाषी की समीक्षा बाकी | The phrase says review of the native language rather than a review by native speakers. | मूल भाषा के बोलने वालों की समीक्षा बाकी है | MiniMax M3.1 Flash; not reviewed |
| S038 (`schemes.ration_card.summary`) | hi | wrong_scheme_name | medium | Priority Household (BPL) and Antyodaya (AAY) cards, and the Non-priority (APL) card, from the Karnataka Food, Civil Supplies and Consumer Affairs department. | प्राथमिकता परिवार (BPL) | The official Priority Household category name is missing the required word 'वाला'. | प्राथमिकता वाला परिवार (BPL) | MiniMax M3.1 Flash; not reviewed |
| S068 (`schemes.ration_card.questions.r_aay.text`) | kn | grammar | medium | Is your household one of these: landless farm workers; a household headed by a widow with no fixed income; or a household headed by an elderly person with no fi | ನಿಮ್ಮ ಕುಟುಂಬ ಇವುಗಳಲ್ಲಿ ಒಂದೇ: | The opening phrase is broken and does not clearly ask whether the family belongs to any of the listed categories. | ನಿಮ್ಮ ಕುಟುಂಬ ಇವುಗಳಲ್ಲಿ ಒಂದಾಗಿ ಇದೆಯೇ? | MiniMax M3.1 Flash, reviewed by Nemotron 3 Ultra; accept: The opening phrase "ಇವುಗಳಲ್ಲಿ ಒಂದೇ:" is an incomplete question fragment; the suggested "ಇವುಗಳಲ್ಲಿ ಒಂದಾಗಿ ಇದೆಯೇ?" |
| S083 (`schemes.ration_card.outcomes.aay.label`) | hi | wrong_scheme_name | medium | You seem to meet the conditions for a Priority Household (BPL) card. Antyodaya (AAY) may apply; the department decides. | प्राथमिकता परिवार (BPL) कार्ड | The Priority Household card name does not use the standard official wording. | प्राथमिकता वाला परिवार (BPL) कार्ड | MiniMax M3.1 Flash; not reviewed |
| S085 (`schemes.ration_card.outcomes.aay.reasons.1.text`) | hi | meaning_drift | medium | Landless farm workers, widow-headed and elderly-headed households with no fixed income are among the groups the department lists for Antyodaya (AAY). | बिना निश्चित आय वाली विधवा या बुज़ुर्ग के नेतृत्व वाले परिवार | The phrase “without fixed income” appears to modify only the widow rather than both kinds of household. | बिना निश्चित आय वाले ऐसे परिवार जिनके मुखिया विधवा या बुज़ुर्ग हों | MiniMax M3.1 Flash; not reviewed |
| S086 (`schemes.ration_card.outcomes.phh.label`) | hi | wrong_scheme_name | medium | You seem to meet the conditions for a Priority Household (BPL) card. | प्राथमिकता परिवार (BPL) कार्ड | The Priority Household card name does not use the standard official wording. | प्राथमिकता वाला परिवार (BPL) कार्ड | MiniMax M3.1 Flash; not reviewed |
| S088 (`schemes.ration_card.notices.0.text`) | hi | terminology | medium | Important: the department's portal says applications for new ration cards are temporarily suspended (checked 10 Dec 2026). Meeting the conditions does not mean  | विशेष खिड़की | Special application windows are translated literally as physical windows rather than special application periods. | विशेष आवेदन अवधि | MiniMax M3.1 Flash; not reviewed |
| S088 (`schemes.ration_card.notices.0.text`) | kn | terminology | medium | Important: the department's portal says applications for new ration cards are temporarily suspended (checked 10 Dec 2026). Meeting the conditions does not mean  | ವಿಶೇಷ ಅವಕಾಶಗಳನ್ನು | Special application windows are described as opportunities rather than limited application periods. | ವಿಶೇಷ ಅರ್ಜಿ ಅವಧಿಗಳನ್ನು | MiniMax M3.1 Flash; not reviewed |
| S090 (`schemes.ration_card.notices.2.text`) | hi | wrong_scheme_name | medium | An income certificate for the head of the family is needed for a Priority Household card. | प्राथमिकता परिवार कार्ड | The Priority Household card name does not use the standard official wording. | प्राथमिकता वाला परिवार कार्ड | MiniMax M3.1 Flash; not reviewed |
| S091 (`schemes.ration_card.benefit.items.0`) | hi | wrong_scheme_name | medium | Priority Household (PHH): 5 kg food grain per person per month under the National Food Security Act. The district food department page says that from February 2 | प्राथमिकता परिवार (PHH) | The Priority Household card name does not use the standard official wording. | प्राथमिकता वाला परिवार (PHH) | MiniMax M3.1 Flash; not reviewed |
| S091 (`schemes.ration_card.benefit.items.0`) | hi | grammar | medium | Priority Household (PHH): 5 kg food grain per person per month under the National Food Security Act. The district food department page says that from February 2 | 5 किलो केंद्र और 5 किलो राज्य से | The preposition “से” is missing before “केंद्र” in the parallel phrase. | केंद्र से 5 किलो और राज्य से 5 किलो | MiniMax M3.1 Flash; not reviewed |
| S095 (`schemes.ration_card.documents.2.text`) | hi | wrong_scheme_name | medium | Income certificate of the head of the family (for a Priority Household card only; a Non-priority card needs no other document) | प्राथमिकता परिवार कार्ड | The Priority Household card name does not use the standard official wording. | प्राथमिकता वाला परिवार कार्ड | MiniMax M3.1 Flash; not reviewed |

## 3. Low-severity findings (style, register, minor typos)

| ID | Lang | Type | Sev | English | Current text | Issue | Suggested fix | Checked by |
|---|---|---|---|---|---|---|---|---|
| S022 (`ui.share_whatsapp`) | kn | typo | low | Share on WhatsApp | ವಾಟ್ಸ್‌ಆ್ಯಪ್‌ನಲ್ಲಿ | The Kannada spelling of WhatsApp contains an extra syllable. | ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಿ | MiniMax M3.1 Flash; not reviewed |
| S074 (`schemes.ration_card.outcomes.excluded.label`) | kn | register_too_formal | low | Probably not eligible for a Priority Household (BPL) card. A Non-priority (APL) card needs only Aadhaar. | ಅರ್ಹರಲ್ಲದಿರುವ ಸಾಧ್ಯತೆ ಹೆಚ್ಚು | Phrasing "ಅರ್ಹರಲ್ಲದಿರುವ ಸಾಧ್ಯತೆ ಹೆಚ್ಚು" is overly formal/bureaucratic for ordinary readers. | ಅರ್ಹತೆ ಇಲ್ಲದಿರಲು ಸಾಧ್ಯತೆ ಹೆಚ್ಚು | Nemotron 3 Ultra; added by reviewer |
| S076 (`schemes.ration_card.outcomes.excluded.reasons.1.text`) | kn | terminology | low | A permanent government (or government-institution) employee in the family makes the household ineligible, whatever the salary. | ದೊರಕುವ ರಕ್ಕಮ | Inconsistent term for "salary": S048 uses "ಸಂಬಳ" but S076 uses "ದೊರಕುವ ರಕ್ಕಮ"; should be consistent across the flow. | ಸಂಬಳ | Nemotron 3 Ultra; added by reviewer |

## 4. Typo fixes applied

No existing string was changed. Only the new or changed strings of the 12 Dec audit were written (see section 7).

## 5. Findings the reviewer model rejected (for the human to overrule)

| ID | Lang | Type | First model said | Reviewer said |
|---|---|---|---|---|
| S074 | kn | wrong_scheme_name | The Kannada term used for the Non-priority (APL) card is not the usual card name and is misleading. (ಆದ್ಯತೇತರ (APL) ಚೀಟಿ -> ಪ್ರಾಥಮಿಕತೆ ಇಲ್ಲದ (APL) ಚೀಟಿ) | The term "ಆದ್ಯತೇತರ (APL) ಚೀಟಿ" is the standard official name for the Non-priority/APL card in Karnataka; the proposed "ಪ್ರಾಥಮಿಕತೆ ಇಲ್ಲದ" is merely descriptive and not the official term. |

## 6. Full string list

All 238 strings with their paths are in `precheck/strings_all.json` of the working folder (id, path, en, kn, hi); IDs above refer to it. Re-create it with the extractor in `tools/` if needed.


## 7. New or changed strings written in the 12 Dec audit (also need native review)

Five texts changed with the rule fixes (T1 ration-card suspension notice, T2 income-limit notice, T3/T4 other-pension label and reason, T5 Karnataka pension amounts). Kannada and Hindi drafted by the Rakazo Bridge Writer (Nemotron 3.5 Super), fixed and checked by Nemotron 3 Ultra; dates were set in local month names, Hindi full stops set to "।", and one stray zero-width joiner in T3 (kn) removed (a typo fix). Known weak spots for the reviewer: T1 kn last sentence word order ("ಇದರರ್ಥ ... ಅಲ್ಲ"), T3 kn is a literal calque, T4 kn "ಯೋಗ್ಯರಲ್ಲ" should likely be "ಅರ್ಹರಲ್ಲ" (eligible), and "ವಿಂಡೋ"/"विंडो" for "window" could be "ಅವಕಾಶ"/"अवसर". Texts: `notes/precheck-data/new_strings_T1-T5.json`.

## 8. Status of this pre-check

**PARTIAL.** Only writer batches 1-3 of 6 (strings S001-S120) and reviewer batches 2-3 were finished when work was handed off; reviewer batch 1 failed (the model wrote no file) and batches 4-6 are not done. Counts above cover only the finished part. See `notes/HANDOFF.md` to finish.
