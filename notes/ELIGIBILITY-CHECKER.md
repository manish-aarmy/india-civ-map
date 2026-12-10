# Scheme eligibility checker: notes for review (Bengaluru Urban pilot)

*Branch `eligibility-checker` (from `chatbot-prototype`). Written 10 Dec 2026 (IST). Not merged, not published. DNS, the live site, the Worker, the WhatsApp bot and every key were not touched.*

> AI-built and AI-developed: mistakes are possible. Not an official Government of India or Karnataka government service.

Files: `data/eligibility/` (rules, evaluator, README), `home/check/` (page), `tests/eligibility.test.mjs`, `tests/eligibility_check.py`, small edits to `home/tools/export_standalone.py`, `tests/static_check.py`, `.github/workflows/ci.yml`, `home/README.md`.

## 1. Translations: machine-drafted, need native review

- **Kannada (`kn`)** and **Hindi (`hi`)** text in `data/eligibility/schemes.json` is machine-drafted by the AI that built this. English (`en`) is the original. Nothing was checked by a native speaker.
- 238 text items per language (interface strings, 24 questions and their options, outcome labels, reasons, notices, documents, steps, benefit lines). The page says "machine-drafted translation, awaiting native review" under the picker and in the footer.
- Things a Kannada reviewer should look at first: scheme names and the departmental terms (ಆದ್ಯತಾ ಕುಟುಂಬ = Priority Household, ಆದ್ಯತೇತರ = Non-priority, ಅಂತ್ಯೋದಯ, ನಾಡಕಚೇರಿ, ಅಟಲ್‌ಜೀ ಜನಸ್ನೇಹಿ ಕೇಂದ್ರ, ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರ, ಆರ್‌ಟಿಸಿ / ಪಹಣಿ); the wording of the exclusion questions (government employee, tax, vehicle, house, land); the disclaimer sentence; and whether the words the department itself uses on its Kannada pages are the ones used here. Same for Hindi (राशन कार्ड, प्राथमिकता परिवार, नाडकचेरी is transliterated, तालुक, रैयत संपर्क केंद्र is a transliteration of Raitha Samparka Kendra).
- English fallback: a missing or empty translation shows the English text (`t()` in `eligibility.js`). More languages: add an entry to `languages[]` and fill text over time (see `data/eligibility/README.md`).
- Review by editing `schemes.json` directly; every string sits next to its English original. `node --test tests/eligibility.test.mjs` checks that nothing is empty and that kn/hi really use their scripts.

## 2. What was verified, and where

Fetched 10 Dec 2026 (IST). "Official" means a government site. Each rule in `schemes.json` carries these source ids.

| Id | Page | Used for |
|---|---|---|
| `pmk_home` | https://pmkisan.gov.in/ | ₹6,000/yr in three instalments; exclusion list; notice on suspected exclusions (land acquired after 1 Feb 2019, two family members receiving); eKYC mandatory; 24th instalment 30 Oct 2026 |
| `pmk_guidelines` | https://pmkisan.gov.in/Documents/RevisedPM-KISANOperationalGuidelines(English).pdf | family = husband, wife, minor children; land in own name; cut-off 1 Feb 2019; succession by death allowed; sale/gift/partition transferee not eligible; NRI excluded for new beneficiaries; self-declaration |
| `pmk_faq` | https://pmkisan.gov.in/Documents/RevisedFAQ.pdf | no land in own name = not eligible; documents (Aadhaar, bank + IFSC, mobile); registration steps; the revised FAQ has no 2-hectare cap (the old pre-2019 FAQ had) |
| `pib_pmk_helpline`, `pib_pmk_grievance` | PIB 22 Feb 2020 (PRID 1604017) and 14 Mar 2023 (PRID 1906870) | helplines 155261 and 1800-11-5526 |
| `fruits_faq`, `fruits_pmk` | https://fruits.karnataka.gov.in/FAQ.aspx, https://fruitspmk.karnataka.gov.in/ | Karnataka: register at Raitha Samparka Kendra / taluk Horticulture office or online; Aadhaar and RTC needed |
| `ahara_home`, `ahara_nrc` | https://ahara.karnataka.gov.in/ and /nrc/ | **new ration card applications temporarily suspended** (portal banner, English and Kannada); special windows 08/05/2026 to 31/03/2027; toll-free 1967; home-page notice that only applications received before March 2023 are being disposed |
| `ahara_apply_pdf` | https://ahara.karnataka.gov.in/Aharadept/Doc/newaplrc.pdf | Aadhaar mandatory; income certificate of head of family for Priority Household; nothing else for Non-priority; steps |
| `blr_rural_food` | https://bangalorerural.nic.in/en/food-and-civil-supplies/ | Government Order ANASA/116/DRA/2015 dated 25.03.2017: exclusion criteria (permanent government/institution employees, income/service/VAT/professional tax payers, 3 ha dry land or equivalent in rural areas or RCC house over 1,000 sq ft in urban areas, four-wheeler other than self-driven commercial, family income over ₹1.20 lakh); Antyodaya groups; 35 kg AAY; 5 kg + 5 kg rice from Feb 2025 |
| `sevasindhu_ignoaps`, `sevasindhu_sandhya`, `sevasindhu_sandhya_pdf` | Seva Sindhu service pages | eligibility lines (BPL and above 60; Sandhya Suraksha above 65 and income ₹20,000), documents, fee nil, service charge ₹32 (Grama One / Bangalore One / Karnataka One), service time 45 days, online steps |
| `rcb_social_security` | https://rcb.karnataka.gov.in/28/Social%20Security%20Schemes/en | Sandhya Suraksha groups (small/marginal farmers, agricultural labourers, weavers, fishermen, unorganised workers; not those under the BOCW Act); no other pension; ₹20,000 income. The page is an older, machine-translated text, so it is used only for these points |
| `dwdsc_senior` | https://dwdsc.karnataka.gov.in/storage/pdf-files/SCENIOR%20CITIZEN%20SCHEME.pdf | Karnataka pays ₹600 (60 to 65) and ₹1,000 (above 65). **Undated PDF** |
| `pib_nsap` | PIB 7 Nov 2025 (PRID 2187327) | IGNOAPS: age 60+, BPL family, ₹200 (60-79) and ₹500 (80+) central; state top-ups |
| `pmindia_nsap` | PMO, Cabinet 14 Oct 2026 | old-age pension continues in existing form for 2026-27 to 2030-31; IGNOAPS renamed Pradhan Mantri Vridhavastha Pension Yojana |

## 3. Marked "check at office" (and why)

- **Sandhya Suraksha income between ₹20,001 and ₹1,20,000.** The official Seva Sindhu page and the Regional Commissioner page still say ₹20,000. A Vijaya Karnataka report (19-20 Aug 2026, not a government source) says a government order raised the limit for Sandhya Suraksha, widow pension and other social security pensions from ₹32,000 to ₹1.20 lakh. We could not find the order on a government site, so the page does not state ₹1.20 lakh as a rule; it sends such people to the office. **Manish: if you can get the GO, this can become a rule.**
- **Sandhya Suraksha monthly amount** is not on any official page we could read (non-official sites say ₹1,200). The page says "ask at the office". The ₹600 / ₹1,000 figure is from an undated department PDF and is shown with "confirm at the office".
- **IGNOAPS with "BPL status unknown"**; **PM-Kisan and ration card "I don't know" answers**: always "check at office".
- **Ration card, new applicants.** The portal says new applications are suspended; the page shows the verdict by criteria **and** a warning that applying is not possible today except special windows. It does not say "likely eligible, go apply" without that warning.
- **BPL status for pensions** is proxied by "do you hold a BPL (Priority/Antyodaya) ration card?". Many Karnataka BPL cards were moved to Non-priority recently, so a "no" answer comes with a note to ask at the Nadakacheri.
- **Land limit for the ration card** is 3 hectares (about 7.5 acres) in the Government Order text on the district site. A Times of India report (15 Mar 2026) wrote "three acres" for the state rule and 7.5 acres for the central check. We followed the government text.

## 4. Criteria seen but NOT modelled, and things left out on purpose

- **Rules in flux (news only, not government pages, so not used as rules):** the Karnataka food minister said (The Hindu 24 Jul 2026; New Indian Express 6 Dec 2026) that raising the BPL income ceiling from ₹1.20 lakh to ₹3 lakh is proposed and under discussion, with e-KYC for ration cards extended to 15 Dec 2026. We kept ₹1.20 lakh (the Government Order figure) and did not mention the proposal on the page; the disclaimer says rules can change. Please watch this: if the ceiling changes, one number in `schemes.json` and one test change.
- Central checks reported in news but not on the official pages we read (GST turnover above ₹25 lakh, land 7.5 acres in the PM-Kisan database, electricity use above 150 units): not asked.
- **Pension:** the "sons do not feed the beneficiary" clause and birth-certificate/age-document details are not modelled.

## 5. Sensitive items flagged (kept out of the checker)

- The department's Antyodaya list includes "households headed by HIV/AIDS patients". **Health status is not asked**; the AAY question names only landless farm workers, widow-headed and elderly-headed households with no fixed income.
- The ration-card portal's special windows include **PVTG (a tribal category)** and **medical emergency**. We mention only e-Shram workers and "medical emergencies" in the notice; the tribal category is not mentioned and not asked.
- FRUITS and the PM-Kisan database collect **caste/SC-ST category**. The checker never asks it and the documents list does not include a caste certificate.
- Seva Sindhu's document list for both pensions includes the **"husband's death certificate"** (relevant to widows). Left out of the document list (marital status); a widow needing it will be told at the office.
- **Political-office and government-job questions** (PM-Kisan exclusions) are asked because they are official exclusion criteria, with "I don't know" allowed. Answers stay in the browser tab: nothing is sent or stored.
- No named officials: the PM-Kisan "Contact Us" page lists named senior officials; none are used. The Karnataka "1902" guarantee-scheme call-centre number on Seva Sindhu is not pension-specific, so it is not listed.
- **Helplines used (only numbers on official sites):** 1967 (ahara.karnataka.gov.in footer), 155261 and 1800-11-5526 (PIB). 011-24300606 and 011-23381092 for PM-Kisan appear only on news sites, so they are not used. No pension helpline is listed because none appears on the official service pages.

## 6. Could not be reached

- `nsap.nic.in` (HTTP 500 from our server on 10 Dec 2026): NSAP rules come from PIB and the Cabinet release instead. The portal is only linked as "NSAP portal (central scheme)".
- `pmkisan.gov.in/ContactUs.aspx` returned HTTP 500; `Contacts.aspx` loaded.
- The ahara AnnaBhagya and NFSA pages load their content with JavaScript and were empty for our fetch tool.
- pmkisan.gov.in did not load with curl until the TLS certificate check was relaxed (its chain is not accepted by the box's tools); only public pages were read.

## 7. Before it goes live

1. Kannada (and Hindi) native review of `schemes.json`.
2. Manish to confirm the wording he wants for the "applications are suspended" warning.
3. Decide whether `/check/` is linked from the home tiles ("Ration", "Pension"): the home page was not edited to avoid clashing with other work. The export script already ships `check/` with the home folder; the page is `noindex` until you flip it.
4. Re-check the sources in section 2 on the day of publishing (the ration-card suspension, PM-Kisan installment and the Sandhya Suraksha income limit change fastest).
