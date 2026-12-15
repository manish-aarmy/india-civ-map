# Eligibility checker — review-readiness report (15 Dec 2026)

Branch: `eligibility-checker` (PR #6, base `chatbot-prototype`, head after this work below).
**Not merged, not published.** Manish approves.

## What changed in this pass

1. **Merged `main` into `eligibility-checker`** (main was 2 commits ahead: `625c17b` Docs: fuller
   READMEs for phone/ and chat/ + gitignore for secrets, tokens and dns-backups). Merge is clean;
   `chat/README.md` and `phone/README.md` come in unchanged from main.
2. **Confirmed the closed docs branch is already carried** (Manish's comment on PR #12:
   "can merge with eligibility-checker later"). Verified by content, not by assumption:
   `data/eligibility/README.md` and `.gitignore` on `origin/eligibility-checker` are byte-identical
   to `origin/docs/eligibility-readme` (`diff` clean on both files). The carrying commit is
   `111bd7f`. Nothing further to carry — PR #12 stays closed.
3. **Re-verified the whole suite on the merged branch** (see below).

## Verification on the merged branch

| Check | Result |
|---|---|
| `node --test tests/*.test.mjs` | **81/81 pass, 0 fail** |
| `python tests/static_check.py` | **PASS, 0 problems** (866 JSON files, 802 HTML files, 2507 links/assets, 0 broken, no trackers) |
| `python tests/eligibility_check.py` (Playwright, 390 + 1280) | **58/58 checks passed** — Kannada default, kn/hi/en picker, one question at a time, PM-Kisan + ration card + old-age pension end to end, mid-flow language switch, back button, number input, documents checklist, sources, wa.me share (no answers in the share text), print, report-a-mistake, no horizontal scroll, no external requests, no console/page errors |
| `node chat/eval/run_eval.mjs` | **25/25 offline eval passed** |
| `node --test` in `civic-tools/` (npm ci, Node 22.24.0) | **1/1 pass** |
| GitHub Actions "Site checks" + "Phone and WhatsApp channel" on bcf4805 | **success** (both workflows, run 2026-12-15T01:49Z) |

Local browser caveat, stated plainly: `smoke_check.py`, `a11y_check.py`, `chat_check.py`,
`home_check.py` and `desktop_check.py` could **not** be run to completion on this Team Computer.
They wait on `window.CIVAPP.state().mapReady`, which requires WebGL; the Playwright
chromium-headless-shell build available here has no WebGL, so the map never reports ready and the
checks time out. The same tests pass in GitHub Actions on this exact commit. This is an
environment limit, not a code finding, and it is recorded here rather than claimed as a pass.

## Still open before merge (unchanged, all need a person)

1. **Native Kannada and Hindi review** of the 238 machine-drafted text items per language.
   Highest-risk strings: scheme names and departmental terms (ಆದ್ಯತಾ ಕುಟುಂಬ, ಆದ್ಯತೇತರ, ನಾಡಕಚೇರಿ,
   ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರ, ಆರ್‌ಟಿ‌ಸಿ / ಪಹಣಿ), exclusion-question wording, the disclaimer sentence.
2. **Translation pre-check batches 4-6 and reviewer batch 1** — blocked on the opencode job runner
   (`opencode-job.py` + Nemotron 3 Ultra), which is on Manish's Mac, not on this Team Computer.
3. `notes/TRANSLATION-PRECHECK.md` sections 1-6 regeneration via `notes/audit-tools/gen_notes.py`
   after the batches finish.
4. **Manish's yes** to merge behind a beta label. Agents do not merge.

## Known content caveats (unchanged, for the reviewer)

- Sandhya Suraksha income between ₹20,001 and ₹1,20,000 → "check at the office". A 19 Aug 2026
  Revenue Department order is reported in the press but no official page was reachable, so the
  checker does not state the higher ceiling as a rule. **Manish: if you can get the GO, this
  becomes a rule.**
- The NSAP portal link was removed because it did not load on 10 or 12 Dec 2026.
- Ration-card applications are shown as temporarily suspended, per the Karnataka food department
  portal banner.
