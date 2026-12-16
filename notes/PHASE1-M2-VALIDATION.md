# Phase 1 M2 validation — 15 Dec 2026

Scope: Chief's implementation on `chief/phase1-m2`. This is a same-model self-review and **does not replace the required different-model review**. Overall milestone verdict: **BLOCKED pending independent review**, not a code-test failure.

| AC | Verdict | Evidence |
|---|---|---|
| AC-M2-1 local chats/restoration | PASS | `home/chats.js`; `tests/phase1-m2.test.mjs` local-chat test; isolated `tests/home_m2_check.py` reload/open/New-chat checks; 16/16 browser PASS |
| AC-M2-2 private mode | PASS | Separate in-memory store in `home/chats.js`; private/export guard test; browser persistent-store equality check; analytics guard in `home/app.js` `count()` |
| AC-M2-3 encrypted backup/restore | PASS | `home/backup.js` reused; whole-payload validation before clear in `validateChatImport`; wrong-passphrase/atomicity Node tests; download, invalid-file and restore browser checks |
| AC-M2-4 delete all | PASS | Explicit `confirm()` in `home/app.js`; persistent + ephemeral clear in `home/chats.js`; Node and browser checks |
| AC-M2-5 chips and voice commands | PASS | Three `data-chip` controls; `home/commands.js`; localized and unknown-speech tests; New-chat/open-chats/hear-again browser checks |
| AC-M2-6 hands-free off | PASS | `HANDS_FREE_DEFAULT = false`; disabled unchecked control; no automatic recognition restarts added; browser assertion |
| AC-M2-7 offline shell/review flags | PASS | `home/sw.js` `vh-6` with five local modules; 23 precache entries checked by static suite; all ten string files updated, nine non-English files explicitly marked NEEDS HUMAN REVIEW. Native review remains separately required |
| AC-M2-8 validation/scope | SEE UPDATE | Automated checks below all pass; no independent model route or other bot was available (`list_fleet` returned only Chief), so the different-model done gate is unmet |

## Commands and observed results

- `node --test tests/*.test.mjs` → **74 tests, 74 pass, 0 fail**.
- `python3 tests/home_m2_check.py http://127.0.0.1:8835 /tmp/phase1-m2-shots` under Playwright → **16/16 PASS**, no browser page errors.
- `python3 tests/home_check.py http://127.0.0.1:8835 /tmp/phase1-home-shots` under Playwright → **42/42 PASS**.
- `uv run --with html5lib --with pyyaml --with jsonschema python3 tests/static_check.py` → **PASS, 0 problems**; 801 HTML files parsed, 2498 links/assets checked, 23 service-worker entries exist.
- `python3 tests/home_m2_a11y.py` with axe 4.14.1 → **4/4 views clean, 0 violations** (phone/desktop home + open chats drawer).
- `python3 tests/a11y_check.py` with axe 4.14.1 → **30/30 views clean; TOTAL 0 violations (0 nodes); serious/critical: 0**.
- `git diff --check` → no whitespace errors.

## Fix loop evidence

1. Browser persistence failure: root cause was M1b constructors defaulting to `safeStorage(undefined)` and falling back to memory. Fixed browser-default `localStorage` while preserving explicit `{storage:null}`; regression test added; full suites rerun.
2. Voice punctuation failure: normalization order fixed and tested.
3. Sample pension chip: real engine showed district clarification; changed to supported “Old age pension” query.
4. Restored hear-again: stored speech metadata during silent restoration; test accounts for the existing speech chunking and whitespace normalization.

## Security/scope check

- Diff limited to Phase 1 M2 UI, local-store default fixes, strings, service worker, tests and Phase 1 docs.
- No production deploy, no merge, no WA_TOKEN access/change, no Probe files, no external messages, no paid provider, no main/master push.
- No secret files added. No environment values or credential values printed.
- New translations are machine-drafted and explicitly not approved.

## Remaining exact fixes to unblock done status

- Run a different-model review over the full diff and address any findings.
- Obtain native-speaker review for the marked new strings; do not self-approve.
- Keep PR #10 a draft until Manish approves merge/deploy; this branch update does not authorize either.

## Update — 16 Dec 2026 (PR #15 fixes, head after base merge 5d85904)

CTO review fixes applied: reload restores the last chat into "Earlier answers" (#history) and leaves #answer empty; passphrase note is exactly "Only you know this, and we can't recover it." (kn/hi/other languages translated, marked NEEDS HUMAN REVIEW); only http(s), tel:, mailto: and same-site relative links survive backup import and chat restore (javascript:/data:/vbscript:/blob: dropped, with tests); privacy page states logs are kept at most 30 days, ids and timestamps only, chats in localStorage, delete all saved chats; "I am under 18" switch forces private mode, sends no counts and suggests a guardian; hands-free labelled "coming soon" and disabled (push-to-talk default); no pension income figure in user-facing files.

Observed results on this branch (local, same commands as CI):

- `node --test tests/*.test.mjs` → **136 tests, 136 pass, 0 fail**.
- `tests/home_check.py` → **42/42 passed** (also 42/42 in CI on d4ed1fa).
- `tests/home_m2_check.py` → **22/22 passed**.
- `tests/smoke_check.py` → **162/162**; `tests/chat_check.py` → **56/56**; `tests/desktop_check.py` → **16/16**; `tests/eligibility_check.py` → **58/58**.
- `tests/static_check.py` → **PASS, 0 problems**; axe `a11y_check.py` → **0 violations**; `tests/home_m2_a11y.py` → **4/4 views clean, 0 violations**.
- `chat/eval/run_eval.mjs` → **25/25**; phone `node --test test/*.test.mjs` → **116/116**.

Native-speaker review of the machine-drafted kn/hi and other translations is still pending (not blocking dev work).
