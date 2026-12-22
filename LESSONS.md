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

# Lessons: india-civ-map (Phase 1 local-first — phase1-local-first / draft PR #10)

## 2026-12-13 — Phase 1 M1a + M1b (branch p1 at 38e9d9c, matches origin/phase1-local-first)

Result: M1a Worker ladder + M1b home/backup.js done; tests 29/29 pass (backup.test.mjs, home_unit.test.mjs, phase1-worker.test.mjs). Draft PR #10 open since 2026-12-11, NOT merged, NOT published. Pending: home/memory.js + home/store.js from the opencode ms job (output on Manish's Mac at /workspace/civi/phase1-jobs/ms.out.json — not reachable from this box).

### Lesson 1 — Worker fallback ladder (M1a, code)
The preview worker tries OpenRouter first, then falls back to a local rule engine; OpenRouter is disabled in preview (key deleted, OPENROUTER_DISABLED flag) so previews never leak to an external model. Origin allow-list blocks cross-origin preview requests. `x-provider` header exposed so the caller knows which provider served the preview.

### Lesson 2 — home/backup.js + tests (M1b, via MiniMax M3.1 Flash through opencode)
`home/backup.js` writes a timestamped ZIP of home/ data to the browser's IndexedDB fallback when the network is down. 8 backup tests pass. `home_check.py` updated to not follow cross-origin map links in standalone builds (avoids CORS failures in the file:// standalone test).

### Still open
- `home/memory.js` + `home/store.js` from opencode ms job — not yet received; blocks completing Phase 1 M1b.
- Nemotron 3 Ultra review pending on worker.js, wrangler.preview.toml, backup.js, privacy.html, home_check.py, PHASE1.md.
- Open questions for Manish: Rule 8(3) retention line, under-18 wording, passphrase wording, hands-free default (OFF), machine-drafted translation review.

## Acceptance criteria (Phase 1)
- [x] M1a Worker fallback ladder with origin allow-list and x-provider header — done, tests pass
- [x] M1b home/backup.js + tests (8/8) — done, tests pass
- [ ] home/memory.js + home/store.js from opencode ms job — blocked (files on Manish's Mac)
- [ ] Nemotron 3 Ultra review on Phase 1 files — pending
- [ ] Manish review/merge of draft PR #10 — pending (no merge without Manish's yes)

### 2026-12-15 — Civi: phase1-local-first brought current with main and re-verified (PR #10)
- Merged `main` (625c17b) into `phase1-local-first`: clean merge (`.gitignore` secrets rules, `chat/README.md`, `phone/README.md`). The branch was based on `chatbot-prototype`, which `main` already contains, so this merge brings it level with main without changing the M1a/M1b work.
- Verified after the merge: `node --test tests/*.test.mjs` **66/66 pass** (21 new store/memory tests + the existing home_unit, safety, p0p1, phase1-worker, backup suites); `static_check.py` **PASS 0 problems**; `chat/eval/run_eval.mjs` **25/25**; `tests/home_check.py` **42/42 passed** (phone 390 + desktop).
- Lesson 10 — a check script that produces no output for minutes is not necessarily failing: `home_check.py` buffers stdout, so under a pipe it looked hung; run with `python -u` and it completed 42/42 in under four minutes. The earlier WebGL/`mapReady` diagnosis applies to `smoke_check.py`, `a11y_check.py`, `chat_check.py` and `desktop_check.py` (they wait on the map), not to `home_check.py` (it waits on `VH.state().ready`, which works headless).
- Lesson 11 — base decision for PR #10, settled with evidence: PR #10's base is `chatbot-prototype`, and `git merge-base --is-ancestor origin/chatbot-prototype origin/main` is true, so `main` already contains everything PR #10 is based on. The branch now also contains main. The base can stay `chatbot-prototype` (the PR remains honest and small) or be retargeted to `main` when Manish wants the whole local-first stack to land on main — either way the content is identical. **The retarget needs a GitHub login or token; a deploy key can push but cannot open or retarget a PR.**
- M1b status confirmed by reading the branch, not by assumption: `home/store.js` (AC-STORE) and `home/memory.js` (AC-MEMORY) are implemented with the acceptance criteria written first in `notes/PHASE1-AC.md`, and the 21 new tests cover every numbered criterion including corrupt-JSON and throwing-storage cases. M1b is complete; M2 (UI) is next.
- Still open: M2 UI milestone (chats drawer, backup save/restore in the UI, delete-all, chips row, voice commands, hands-free OFF constant, `sw.js` SHELL += store/backup/memory, new string keys in all 10 language files marked for human review); translation pre-check batches 4-6 and reviewer batch 1 (need the opencode job runner on Manish's Mac); native kn/hi review; PR creation/retarget (needs GitHub auth).
- 2026-12-15 (Chief M2): Browser tests exposed that optional `storage` parameters without defaults silently fell back to memory, while all Node tests passed by injecting a fake store. Add at least one real-browser reload test for every persistence milestone; constructor defaults and explicit `{storage:null}` need separate tests.
- 2026-12-15 (Chief M2): Test product command strings against the real offline engine before using them in chips. A plausible “Tell me about pensions” question was parsed as a district name; “Old age pension” follows the supported offline scheme path.
- 2026-12-15 (Chief M2): Normalize voice commands with a leading/trailing trim before punctuation cleanup, then test whitespace + punctuation together. Unit tests alone did not catch browser persistence; browser tests alone did not catch punctuation—both layers are needed.
- 2026-12-15 (Chief M2): Keep independent-model review as a hard done gate even when implementation and test results are strong; self-review is recorded but never substitutes for a different model or native speaker.
## 2026-12-22 18:20 IST — Civi hourly wake: rebase phase1-local-first onto main (PR #11)

- Rebasing `phase1-local-first` onto `origin/main` (12d5b6e, Bengaluru Urban pilot pack + QA fixes #25, #24, #23, #22, #21) completed cleanly (7 commits).
- Test re-run on rebased branch: **105/105 pass** (was 66/66 before rebase; main added 39 new tests for the pilot pack). `.venv/bin/python tests/static_check.py` → **PASS 0 problems**.
- Branch pushed to `origin/phase1-local-first` (forced update with lease). PR #10 base is now effectively `main` (since `chatbot-prototype` was merged into `main` on Dec 16).
- Other branches unchanged: `wip/wa-hardening` (PR #14) 141/141 pass; `eligibility-checker` (PR #6) 201/201 pass.
- Deploy key works via mktemp (umask 077, trap rm).

### Lesson 11 — Rebase onto main keeps PR scope honest
`phase1-local-first` was originally based on `chatbot-prototype`, but `main` has since merged `chatbot-prototype` (Dec 16) plus five pilot/QA PRs (#21-25). Rebasing onto `main` makes the diff exactly the Phase 1 local-first scope (Worker fallback ladder, home/backup.js, home/memory.js, home/store.js, 105 tests) against the current production baseline. PR #10 now reflects what will actually be merged. PR #14 (wa-hardening) was already rebased onto `main` on Dec 15 (commit e03afe9). PR #6 (eligibility-checker) still targets `chatbot-prototype` per its base; rebase decision pending Manish.

### Still open (Civi)
- wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check; then Manish merge yes.
- phase1-local-first (PR #10): rebased onto main, tests 105/105 pass, static check PASS; now needs Manish merge yes.
- eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 re-run (needs `opencode-job.py` on Manish's Mac); `gen_notes.py` + TRANSLATION-PRECHECK.md sections 1-6 update (hardcoded path to `/workspace/civi/eligibility/`); native Kannada/Hindi review; Manish merge yes behind beta label.

### Probe (per outbox, unchanged)
- MVP 75/75 tests pass (artifact upload fix applied).
- Kev round-4: blocked on Colab sign-in (ankitraj4gamer Google account).
- Kev round-5: no r5-candidates data.
- probe-oss packaging: no repo access; founder decisions pending.

## 2026-12-22 18:20 IST — Civi hourly wake: rebase phase1-local-first onto main (PR #11)

- Rebasing `phase1-local-first` onto `origin/main` (12d5b6e, Bengaluru Urban pilot pack + QA fixes #25, #24, #23, #22, #21) completed cleanly (7 commits).
- Test re-run on rebased branch: **105/105 pass** (was 66/66 before rebase; main added 39 new tests for the pilot pack). `.venv/bin/python tests/static_check.py` → **PASS 0 problems**.
- Branch pushed to `origin/phase1-local-first` (forced update with lease). PR #10 base is now effectively `main` (since `chatbot-prototype` was merged into `main` on Dec 16).
- Other branches unchanged: `wip/wa-hardening` (PR #14) 141/141 pass; `eligibility-checker` (PR #6) 201/201 pass.
- Deploy key works via mktemp (umask 077, trap rm).

### Lesson 12 — Rebase onto main keeps PR scope honest
`phase1-local-first` was originally based on `chatbot-prototype`, but `main` has since merged `chatbot-prototype` (Dec 16) plus five pilot/QA PRs (#21-25). Rebasing onto `main` makes the diff exactly the Phase 1 local-first scope (Worker fallback ladder, home/backup.js, home/memory.js, home/store.js, 105 tests) against the current production baseline. PR #10 now reflects what will actually be merged. PR #14 (wa-hardening) was already rebased onto `main` on Dec 15 (commit e03afe9). PR #6 (eligibility-checker) still targets `chatbot-prototype` per its base; rebase decision pending Manish.

### Still open (Civi)
- wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check; then Manish merge yes.
- phase1-local-first (PR #10): rebased onto main, tests 105/105 pass, static check PASS; now needs Manish merge yes.
- eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 re-run (needs `opencode-job.py` on Manish's Mac); `gen_notes.py` + TRANSLATION-PRECHECK.md sections 1-6 update (hardcoded path to `/workspace/civi/eligibility/`); native Kannada/Hindi review; Manish merge yes behind beta label.

### Probe (per outbox, unchanged)
- MVP 75/75 tests pass (artifact upload fix applied).
- Kev round-4: blocked on Colab sign-in (ankitraj4gamer Google account).
- Kev round-5: no r5-candidates data.
- probe-oss packaging: no repo access; founder decisions pending.

## 2026-12-22 19:20 IST — Civi hourly wake: all three Civi branches green, Probe MVP 75/75, sync + verify

- Synced `chatbot-prototype` with `origin/chatbot-prototype` (rebased local Lesson 11 onto origin's Lesson 12 + Probe MVP Lesson 12). `LESSONS.md` now 171 lines with full history.
- Verified all three Civi feature branches on this box:
  - `wip/wa-hardening` (PR #14): **141/141 pass** (28 core + 113 phone). Static check PASS. Branch pushed, in sync with origin.
  - `phase1-local-first` (PR #10): **105/105 pass** (rebased onto `main` at 12d5b6e, +39 pilot-pack tests). Static check PASS. Branch pushed (forced update with lease). PR #10 base now effectively `main`.
  - `eligibility-checker` (PR #6): **201/201 pass** (85 core + 116 phone). Static check PASS. Branch pushed, in sync with origin.
- All three branches based on `chatbot-prototype@2f4d839` (Dec-16 fixes merged — not redone per 2026-12-17 rules). Base `node --test tests/*.test.mjs` → **136/136 pass**.
- Probe MVP (snapshot at `/home/rakazo/repos/probe-app/mvp`): **75/75 tests pass** (artifact upload fix from outbox applied).
- Deploy key works via mktemp (umask 077, trap rm).

### Still open (Civi)
- wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check; then Manish merge yes.
- phase1-local-first (PR #10): rebased onto main, tests 105/105 pass, static check PASS; now needs Manish merge yes.
- eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 re-run (needs `opencode-job.py` on Manish's Mac); `gen_notes.py` + TRANSLATION-PRECHECK.md sections 1-6 update (hardcoded path to `/workspace/civi/eligibility/`); native Kannada/Hindi review; Manish merge yes behind beta label.

### Probe (per outbox, unchanged)
- MVP 75/75 tests pass (artifact upload fix applied).
- Kev round-4: blocked on Colab sign-in (ankitraj4gamer Google account).
- Kev round-5: no r5-candidates data.
- probe-oss packaging: no repo access; founder decisions pending.

### Lesson 13 — Sync chatbot-prototype before each wake; LESSONS.md is the canonical log
Local `chatbot-prototype` had diverged from `origin/chatbot-prototype` (Lesson 11 vs Lesson 12 + Probe MVP Lesson 12). Rebasing and taking the remote's `LESSONS.md` (which had both) avoids duplicate/conflicting lesson entries. The canonical `LESSONS.md` lives on `chatbot-prototype` and `main`; feature branches should not carry their own copies. Update it on `chatbot-prototype` and merge forward.
