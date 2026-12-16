# Pension income figure removal — acceptance criteria

Fix branch: `fix/pension-income-no-figure` from `chatbot-prototype`. Part of REVIEW-FIXES item A (remove the ₹20,000 pension income figure everywhere, route to "check at the office", no figure, in all three languages).

## AC-1 — No banned figure in strings_all.json
No occurrence of "₹20,000", "20,000 a year", "20,000", "income limit of ₹20,000", or "within ₹20,000" in any pension-eligibility string (en, kn, hi) in `notes/precheck-data/strings_all.json`. The S210 and S212 entries (old-age pension income-mid outcomes) must not state a specific income limit.

## AC-2 — Route to office, no figure
S210 and S212 route the user to "check at the Nadakacheri / taluk office" (or equivalent) with no income-limit figure, matching the pattern already used by S211/S213.

## AC-3 — Test guards against regression
A test (`tests/pension-income-figure.test.mjs`) fails if any pension income figure appears in `notes/precheck-data/strings_all.json` (and in `data/eligibility/schemes.json` and `phone/src/schemes/eligibility/schemes.json` as defence in depth).

## AC-4 — Existing suites still pass
`node --test tests/*.test.mjs` passes in full on the branch, and `cd phone && node --test test/*.test.mjs` passes.

## AC-5 — Diff scope
Touches only `notes/precheck-data/strings_all.json`, `tests/pension-income-figure.test.mjs`, `notes/PENSION-FIX-AC.md`, and `LESSONS.md`. No other files changed.
