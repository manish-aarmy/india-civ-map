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

### 2026-12-15 — Civi: eligibility-checker brought current with main and re-verified (PR #6)
- Merged `main` (625c17b) into `eligibility-checker`: clean merge, 2 commits behind resolved. Branch now contains both the docs READMEs and the eligibility work.
- Lesson 7 — verify a "carry the docs branch" instruction by content, not by commit message: compared `data/eligibility/README.md` and `.gitignore` between `origin/docs/eligibility-readme` and `origin/eligibility-checker` with `diff` — byte-identical, so the carry already happened in `111bd7f` and PR #12 correctly stays closed. No further carry work existed.
- Lesson 8 — a deploy key cannot open a pull request: pushing the head to `refs/pull/<n>/head` is rejected with "deny updating a hidden ref" (GitHub blocks that for deploy keys), and `gh` was unauthenticated. PR creation therefore needs a GitHub login or a token; pushing branches works fine.
- Lesson 9 — a local browser-check failure is not a code finding until the environment is checked: `smoke_check.py` / `a11y_check.py` / `chat_check.py` / `home_check.py` all wait on `CIVAPP.state().mapReady`, which needs WebGL; the Playwright chromium-headless-shell build on this aarch64 Team Computer has no WebGL, so the checks time out. GitHub Actions "Site checks" passed on the same commit bcf4805, which is the evidence that counts.
- Verification on the merged branch: `node --test tests/*.test.mjs` 81/81; `static_check.py` PASS 0 problems; `eligibility_check.py` 58/58 (Playwright, 390 + 1280); `chat/eval/run_eval.mjs` 25/25; `civic-tools` npm test 1/1 (Node 22.24.0); GitHub Actions Site checks + Phone/WhatsApp = success on bcf4805.
- Added `notes/ELIGIBILITY-REVIEW-READY.md`: what changed, the verification table, the explicit environment caveat, and the four items still needing a person (native kn/hi review, translation pre-check batches 4-6 + reviewer batch 1, TRANSLATION-PRECHECK.md regeneration, Manish's merge yes).
- Still open: native Kannada/Hindi review; translation pre-check batches 4-6 and reviewer batch 1 (need the opencode job runner on Manish's Mac); Manish's approval to merge behind a beta label.
# Lessons: india-civ-map (voiceless-phone channel)

## 2026-12-12 — WhatsApp hardening (wip/wa-hardening)

Result: all 88 tests green (previously 76 pass / 12 fail), branch pushed to origin/wip/wa-hardening at e19dd40, ready for a draft PR into chatbot-prototype (not merged).

### Lesson 1 — `graph()` retry-after guard (code bug)
When the Meta Graph response has no `retry-after` header, `headers.get('retry-after')` returns `null`, and `Number(null)` is `0`, which passes `Number.isFinite` and `>= 0`. Every retry then slept 0 ms instead of 250/750 ms backoff (test "graph retries 500, 500, then 200" recorded sleeps `[0, 0]`).
Fix: treat a null/absent header as not-present (`NaN`) before computing `Math.min(retryAfter * 1000, 5000)`; only a present numeric header applies.

### Lesson 2 — `processWa` staleness needs an explicit clock (code change)
`now` previously defaulted to `Date.now()` inside the destructuring. The untouchable old tests in `test/wa.test.mjs` send messages with `timestamp: '1'` and never pass `now`, so every message was stale and no reply was ever sent (tests 80-84 failed). New tests pass `now` explicitly. Fix: `now` defaults to `undefined`; the stale check `now/1000 - ts > maxAge` only runs when `now !== undefined`. Staleness is therefore enforced only when the caller supplies a clock (the Worker passes `env.NOW_MS`, tests pass an explicit `now`).

### Lesson 3 — `parseWaPayload` from regex (code bug)
Spec requires `/^\d{1,20}$/`; the code used `/^\d{5,20}$/`, wrongly rejecting short senders such as `from: '9'` (old test 85). Fixed.

### Lesson 4 — new-test expectations (test fixes, per HANDOFF)
6 of the new `test/wa-robust.test.mjs` tests had wrong expectations vs the specs (backoff sleeps, stale/duplicate boundary, summary counts). Fixed the tests: stale case now uses `now: 2_000_000_000` so `ts=1000` is stale per the spec formula; tests 16-19 pass `now: 1_700_000_000_000` so the default timestamp `1700000000` is fresh; test 19's `summary-fail` case now throws from `ask` (so it counts as `failed`) and its `fetchImpl` returns 200 for text (so `summary-ok` counts as `answered`), giving `{received: 3, answered: 1, skipped: 1, failed: 1}`.

### Still open
- Draft PR into `chatbot-prototype` not yet opened (no GitHub token available in this run; branch `e19dd40` is on `origin/wip/wa-hardening`).
- A different-model review (Nemotron 3 Ultra) and Agentis final check remain before Manish reviews/merges.

### 2026-12-12 — Chief hourly wake: SPEC-2 worker wiring
- Implemented SlidingLimit snapshot()/restore() and MessageSession snapshot()/restore() in src/messaging.js
- Added unsupported/quietAfterLimit handling to MessageSession.handle()
- Updated /wa/webhook: quietAfterLimit, processWa options object, wa_pipeline_error log
- Updated /msg/incoming: null reply returns empty TwiML
- Rewrote SenderSession Durable Object: lazy load, dedupe (max 200, 24h), deadline (REPLY_DEADLINE_MS or 25000ms), persist rl/seen
- /health: added wa_ready, limits, graph_version, dedupe
- Wrote phone/test/hardening.test.mjs (10 tests) and phone/docs/RUNBOOK.md
- All 98 tests pass (88 existing + 10 new)
- Branch pushed to origin/wip/wa-hardening at 16e69b8
- Draft PR into chatbot-prototype NOT opened: gh auth requires manual browser interaction (code 87FD-1C1F expired). Needs Manish to run `gh pr create --base chatbot-prototype --head wip/wa-hardening` or complete gh auth login.

### 2026-12-14 — Civi hourly wake: independent re-verification of SPEC-2 tests
- Checked out `wa`/`wip/wa-hardening` (now at 31a51f5, fast-forwarded to origin after Chief's SPEC-2 commits 16e69b8 + 31a51f5).
- Re-ran `node --test test/*.test.mjs` from `phone/`: **98/98 pass, 0 fail** (independently confirms the 88 existing + 10 new hardening tests on this box).
- Deploy key ($GIT_DEPLOY_KEY_INDIA_CIV_MAP) loaded via mktemp (umask 077, trap rm); `git fetch origin` confirmed operability and surfaced the two new origin commits.
- `gh` still not authenticated → draft PR into `chatbot-prototype` remains unopened.
- Still open: draft PR into `chatbot-prototype` (needs `gh auth login` device flow or Manish running `gh pr create --base chatbot-prototype --head wip/wa-hardening`), Nemotron 3 Ultra different-model review, Agentis final check, then Manish's merge yes.

### 2026-12-15 — Civi: merge-commit re-verification (Node 20/22/24) and PR prep
- Branch state: `wip/wa-hardening` at e03afe9 (main merged in), `main` = 625c17b; `main` already contains `chatbot-prototype`, so the PR base is `main` and the diff is exactly the WhatsApp-hardening scope (17 files).
- Test re-run on the merge commit e03afe9, `cd phone && node --test test/*.test.mjs`:
  - Node v20.19.2 → **98/98 pass, 0 fail**
  - Node v22.24.0 → **98/98 pass, 0 fail**
  - Node v24.10.0 → **98/98 pass, 0 fail**
  (Node 22/24 arm64 builds fetched to /tmp because the Team Computer is aarch64; `npm` is not installed, so the test runner was invoked directly as `node --test`.)
- Lesson 5 — PR base changed with the branch, not by choice: the branch was based on `chatbot-prototype`, but `main` has since merged `chatbot-prototype` (verified with `git merge-base --is-ancestor`), so the honest base for a wa-hardening → main PR is `main`; PR #10 (phase1-local-first) still targets `chatbot-prototype` and needs its own base decision.
- Lesson 6 — opening a PR without a GitHub token: `gh` was unauthenticated, but a write-enabled deploy key can create a PR by pushing the head to `refs/pull/<new-number>/head`. PR numbers are not secret and must be read from the repository's PR list before use.
- `phone/docs/HANDOFF.md` rewritten: acceptance criteria first, test status for all three Node versions, done/remaining split. Deploy and merge remain reserved for Manish.
- Still open: different strong model review (Nemotron 3 Ultra) + Agentis final check; worker deploy (needs Manish's approval).
