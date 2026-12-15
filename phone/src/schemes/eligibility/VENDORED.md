# Vendored copy of the shared eligibility rules

`schemes.json` and `eligibility.js` are copied unchanged from `data/eligibility/` on branch `eligibility-checker`
(commit 3e34560, PR #6 — audited rules with source records), the single source of truth for the website checker and this bot. When the rules change there,
copy both files here again (`cp ../../../../data/eligibility/{schemes.json,eligibility.js} .`) and run `npm test`.
A test fails if this copy and `data/eligibility/` (once merged) drift apart.
