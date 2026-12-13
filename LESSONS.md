# Lessons: india-civ-map (eligibility checker — eligibility-checker / draft PR #6)

## 2026-12-13 — Eligibility checker hardening (branch el at 3e34560 = pr/6)

Result: source audit complete; tests 65/65 pass (eligibility.test.mjs + home_unit.test.mjs). static_check.py passes; eligibility_check.py 58/58. Draft PR #6 open since 2026-12-10, base chatbot-prototype, NOT merged, NOT published. Manish approved merge behind a beta label only after a native Kannada/Hindi reviewer signs off (not yet named). Remaining pre-check work is on Manish's Mac at /workspace/civi/eligibility/ (not reachable from this box).

### Lesson 1 — Source audit (code + data)
Every rule in data/eligibility/schemes.json has a `source` record `{refs, section, checked, status, note?}`; `validateRules` + tests enforce it. Changes: ration suspension notice (portal dates to 31 Mar 2027 + undated home-page banner); new "limit can be revised" notice for incomes above Rs 1.20 lakh; "already receive another pension" now routes to the office; Karnataka pension amounts corrected to Rs 600 (60-64) / Rs 1,200 (65-79); PM-Kisan bank document no longer claims "own name"; NSAP portal link and source removed (HTTP 500 on 10 and 12 Dec). Unverifiable items (Sandhya Suraksha income band, its outcome) route to the office.

### Lesson 2 — CI yaml fix (code bug)
`.github/workflows/ci.yml` step name had an unquoted colon (invalid YAML; static_check failed). Fixed by quoting the step name.

### Lesson 3 — Translation pre-check partial (data)
`notes/TRANSLATION-PRECHECK.md` covers batches 1-3 (S001-S120) only. Script checks (numbers, rupee signs, scripts) found no mismatches across all 238 strings. Reviewer batch 1 wrote no file (review_1.json missing); batches 4-6 not yet run. `notes/precheck-data/` has out_1/2/3.json, review_2/3.json, merged.json, strings_all.json — reviewer batch 1 must be re-run via opencode-job.py (on Manish's Mac at /workspace/rakazo-fallback/opencode/opencode-job.py).

### Still open
- Re-run reviewer batch 1; run missing writer/reviewer batches 4-6 (needs opencode-job.py + Nemotron 3 Ultra — on Manish's Mac).
- `python3 notes/audit-tools/gen_notes.py` to regenerate precheck/audit sections, then update notes/TRANSLATION-PRECHECK.md sections 1-6.
- Native Kannada/Hindi review (not yet named), then (only with Manish's yes) merge behind a beta label.
- Tests NOT rerun: smoke, a11y, chat and home browser checks, chat eval (not touched by this change).

## Acceptance criteria (eligibility checker)
- [x] Source audit complete — every rule has a `source` record; validateRules + tests enforce it — done
- [x] Tests 65/65 pass (eligibility.test.mjs + home_unit.test.mjs) — done
- [x] static_check.py passes; eligibility_check.py 58/58 — done
- [ ] CI yaml fix — done
- [ ] Translation pre-check batches 4-6 + reviewer batch 1 — blocked (on Manish's Mac)
- [ ] gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6 update — pending
- [ ] Native Kannada/Hindi review — blocked (reviewer not named)
- [ ] Manish yes to merge behind beta label — blocked (needs Manish's approval)
