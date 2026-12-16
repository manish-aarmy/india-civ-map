# Handoff: eligibility checker hardening (12 Dec 2026, ~02:20 IST)

Branch `eligibility-checker`, draft PR #6 (base `chatbot-prototype`). NOT merged, NOT published, noindex untouched. Manish approved merge behind a beta label only after a native Kannada/Hindi reviewer signs off (not yet named).

## Done
- (a) Source audit complete. Every rule in `data/eligibility/schemes.json` has a `source` record `{refs, section, checked, status, note?}`; `validateRules` + tests enforce it. Sources table and per-rule status are in `notes/ELIGIBILITY-CHECKER.md` ("Source audit (12 Dec 2026)"). I fetched every cited source myself on 12 Dec 2026 (PM-Kisan portal, guidelines, FAQ; ahara.karnataka.gov.in; Seva Sindhu; RCB; PIB; PMO). The district page and the Karnataka pension table were read as noted below.
- Status counts (top-level items): ration_card 23 verified / 1 changed; pm_kisan 23 / 1; old_age_pension 20 verified / 4 changed / 2 unverifiable.
- Changes to rules: ration suspension notice (portal dates to 31 Mar 2027 + undated home-page "only applications before March 2023" banner); new "limit can be revised" notice for incomes above Rs 1.20 lakh (BPL limit stays Rs 1.20 lakh, Rs 3 lakh only proposed); "already receive another pension" now sends to the office instead of "probably not eligible" (only source is an older machine-translated page); Karnataka pension amounts corrected to Rs 600 (60-64) / Rs 1,200 (65-79) from the Government of Karnataka 20 May 2025 publication (replaces a Feb 2021 PDF's Rs 600/Rs 1,000); PM-Kisan bank document no longer claims "own name"; PM-Kisan helpline cites only the 2020 PIB release (not on current Contacts page); NSAP portal link and source removed (nsap.nic.in gave connection error / HTTP 500 on 10 and 12 Dec).
- Unverifiable (route to office): Sandhya Suraksha income band (official pages say Rs 20,000; newspapers report a 19 Aug 2026 order raising pension income ceiling Rs 32,000 -> Rs 1.20 lakh; order not found, so Rs 20,000-1.20 lakh goes to the office) and its outcome.
- Bug fixed: `.github/workflows/ci.yml` step name had an unquoted colon (invalid YAML; static_check failed). Now quoted.
- Tests: `node --test tests/eligibility.test.mjs tests/home_unit.test.mjs` = 65 pass (was 57); 8 new source-audit tests. `tests/static_check.py` passes; `tests/eligibility_check.py` 58/58 pass after the change; smoke, a11y, chat and home browser checks and chat eval were NOT rerun (not touched by this change).
- (b) Translation pre-check PARTIAL: `notes/TRANSLATION-PRECHECK.md` covers batches 1-3 only (S001-S120). Script checks (numbers, rupee signs, scripts) found no mismatches across all 238 strings.

## Held back / for Manish (sensitive)
- Ration AAY: the district page also lists households headed by HIV/AIDS patients; left out (health status not asked).
- Ration portal special window for PVTG (tribal category) not mentioned.
- Newspaper reports (not used as rule sources): BPL Rs 3 lakh proposal (5-6 Dec 2026), pension ceiling Rs 1.20 lakh (19-23 Aug 2026), Sandhya Suraksha Rs 1,200 (secondary sites only, so no Sandhya amount is shown), ration e-KYC deadline 15 Dec.
- Live pages that would not load from the box: bangalorerural.nic.in (read via Internet Archive copy of 17 Jun 2026; the GO of 25.03.2017 itself is not online), pmkisan.gov.in needed `curl -k` (certificate chain), nsap.nic.in.

## Remaining (exact steps)
Working folder on the box: `/workspace/civi/eligibility/` (`precheck/`, `audit/` raw fetched sources, `tools/`, `venv/`). Copies of scripts and results are in `notes/audit-tools/` and `notes/precheck-data/`.
1. Writer/reviewer drivers may still be running in the background (`pgrep -af drive_`): `precheck/drive_write.sh 2 3 4 5 6` (MiniMax M3.1 Flash, one `opencode-job.py` run per 40-string batch, ~12 min each) and `precheck/drive_review.sh` (Nemotron 3 Ultra reviews each batch). Outputs land in `precheck/res/out_N.json` and `review_N.json`.
2. Re-run reviewer batch 1 (it wrote no file): `cd precheck && python3 /workspace/rakazo-fallback/opencode/opencode-job.py run "Follow REVIEW_INSTRUCTIONS.md (and INSTRUCTIONS.md) for batch 1: read batch_1.json and out_1.json and write review_1.json. Do NOT use web search." --dir jobs/r1 --big --timeout 1300`, then copy review_1.json into `res/` (fetch from the server work dir if the wrapper hangs: see `drive_review.sh` `fetch`).
3. Run any missing writer or reviewer batches 4-6 the same way.
4. `python3 tools/gen_notes.py` (regenerates /tmp/precheck_doc.md and /tmp/audit_section.md), then replace `notes/TRANSLATION-PRECHECK.md` sections 1-6 (keep sections 7-8, update 8). Spot-check findings: reviewer-added findings marked "high" were sometimes dubious (e.g. S068 kn); a native speaker decides.
5. Optional: have a native or second strong model re-translate T1-T5 (`notes/precheck-data/new_strings_T1-T5.json`); Kannada is weak.
6. Tests: `node --test tests/eligibility.test.mjs tests/home_unit.test.mjs`; `python tests/static_check.py`; serve with `python3 -m http.server 8123` and run `tests/eligibility_check.py`, `smoke_check.py`, `a11y_check.py`, `chat_check.py`, `home_check.py` (venv: `/workspace/civi/eligibility/venv/bin/python`). Port 8011 is used by someone else.
7. Native Kannada/Hindi review, then (only with Manish's yes) merge behind a beta label.

## Models
Rules audit: sources fetched and compared by me; no model wrote rule text except T1-T5. Translations T1-T5: Rakazo Bridge Writer (Nemotron 3.5 Super VL :free), reviewed by NIM Nemotron 3 Ultra. Pre-check: NIM MiniMax M3.1 Flash writer, NIM Nemotron 3 Ultra reviewer. Kimi not used.
