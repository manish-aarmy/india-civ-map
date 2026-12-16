# Vendored copy of the shared eligibility rules

`schemes.json` and `eligibility.js` were copied from `data/eligibility/` on branch `eligibility-checker`
(commit 74b5799, PR #6), the single source of truth for the website checker and this bot. When the rules change there,
copy both files here again (`cp ../../../../data/eligibility/{schemes.json,eligibility.js} .`) and run `npm test`.
A test fails if this copy and `data/eligibility/` (once merged) drift apart.

Local change (15 Dec 2026): removed the pension income-limit figures and `p_income` question from `old_age_pension` pending review of the official 19 Aug 2026 Karnataka Revenue Department order.
