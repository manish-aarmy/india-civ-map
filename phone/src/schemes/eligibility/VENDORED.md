# Vendored copy of the shared eligibility rules

`schemes.json` and `eligibility.js` are copied unchanged from `data/eligibility/` on branch `eligibility-checker`
(commit 74b5799, PR #6), the single source of truth for the website checker and this bot. When the rules change there,
copy both files here again (`cp ../../../../data/eligibility/{schemes.json,eligibility.js} .`) and run `npm test`.
A test fails if this copy and `data/eligibility/` (once merged) drift apart.

Local change (18 Dec 2026, follow-up to PR #19): the unverified 20000 income threshold was still in the sandhya / income_mid rule conditions on main. Removed the p_income question and the income-based outcomes again; Sandhya Suraksha work-group cases now get sandhya_office (check at the office). Regression test: phone/test/pension-no-figure.test.mjs.
