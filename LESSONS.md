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
When the Meta Graph response has no `retry-after` header, `headers.get('retry-after')` returns `null`, and `Number(null)` is `0`, which passes `Number.isFinite` and `>= 0`. Every retry then slept 0 ms instead of 250/750 ms backoff (test "graph retries 500, 500, then

### 2026-12-15 — Civi: phase1-local-first brought current with main and re-verified (PR #10)
- Merged `main` (625c17b) into `phase1-local-first`: clean merge (`.gitignore` secrets rules, `chat/README.md`, `phone/README.md`). The branch was based on `chatbot-prototype`, which `main` already contains, so this merge brings it level with main without changing the M1a/M1b work.
- Verified after the merge: `node --test tests/*.test.mjs` **66/66 pass** (21 new store/memory tests + the existing home_unit, safety, p0p1, phase1-worker, backup suites); `static_check.py` **PASS 0 problems**; `chat/eval/run_eval.mjs` **25/25**; `tests/home_check.py` **42/42 passed** (phone 390 + desktop).
- Lesson 10 — a check script that produces no output for minutes is not necessarily failing: `home_check.py` buffers stdout, so under a pipe it looked hung; run with `python -u` and it completed 42/42 in under four minutes. The earlier WebGL/`mapReady` diagnosis applies to `smoke_check.py`, `a11y_check.py`, `chat_check.py` and `desktop_check.py` (they wait on the map), not to `home_check.py` (it waits on `VH.state().ready`, which works headless).
- Lesson 11 — base decision for PR #10, settled with evidence: PR #10's base is `chatbot-prototype`, and `git merge-base --is-ancestor origin/chatbot-prototype origin/main` is true, so `main` already contains everything PR #10 is based on. The branch now also contains main. The base can stay `chatbot-prototype` (the PR remains honest and small) or be retargeted to `main` when Manish wants the whole local-first stack to land on main — either way the content is identical. **The retarget needs a GitHub login or token; a deploy key can push but cannot open or retarget a PR.**
- M1b status confirmed by reading the branch, not by assumption: `home/store.js` (AC-STORE) and `home/memory.js` (AC-MEMORY) are implemented with the acceptance criteria written first in `notes/PHASE1-AC.md`, and the 21 new tests cover every numbered criterion including corrupt-JSON and throwing-storage cases. M1b is complete; M2 (UI) is next.
- Still open: M2 UI milestone (chats drawer, backup save/restore in the UI, delete-all, chips row, voice commands, hands-free OFF constant, `sw.js` SHELL += store/backup/memory, new string keys in all 10 language files marked for human review); translation pre-check batches 4-6 and reviewer batch 1 (need the opencode job runner on Manish's Mac); native kn/hi review; PR creation/retarget (needs GitHub auth).

## 2026-12-22 17:20 IST — Civi hourly wake: all three Civi branches green, Probe MVP 75/75, rebase phase1-local-first onto main

- All three Civi feature branches independently verified on this box (tests + static checks).
- `phase1-local-first` rebased onto `main` (12d5b6e): clean rebase, +39 pilot-pack tests from feat/bengaluru-pilot-pack. Tests 105/105 (was 66/66). Static check PASS. Branch force-pushed to origin with `--force-with-lease`. PR #10 base now effectively `main`.
- `wip/wa-hardening` (PR #14): 141/141 pass (28 core + 113 phone). Static check PASS.
- `eligibility-checker` (PR #6): 201/201 pass (85 core + 116 phone). Static check PASS.
- Base `chatbot-prototype@2f4d839` (Dec-16 fixes merged — not redone per 2026-12-17 rules). Verified: `node --test tests/*.test.mjs` → 136/136 pass.
- Probe MVP (snapshot at `/home/rakazo/repos/probe-app/mvp`): 75/75 pass (artifact upload fix from outbox applied).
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

## 2026-12-23 00:20 — Hourly wake verification: all Civi branches green, Probe MVP 75/75

- Base `chatbot-prototype@e3a500b` (Lesson 13, Dec-16 fixes merged — not redone per 2026-12-17 rules). Verified: `node --test tests/*.test.mjs` → **136/136 pass**.
- **wip/wa-hardening (PR #14 @ 306c6b9)**: 28 core + 113 phone = **141/141 pass**, static_check **PASS**. Blocked: Nemotron 3 Ultra different-model review + Agentis check; then Manish merge yes.
- **phase1-local-first (PR #10 @ 12bcd19, was b0c5b2a)**: **105/105 pass** (rebased onto `main` @ 12d5b6e, +39 pilot-pack tests), static_check **PASS**. Branch force-pushed to match rebased head; PR head should auto-update. Blocked: Manish merge yes.
- **eligibility-checker (PR #6 @ 08ad0d9)**: 85 core + 116 phone = **201/201 pass**, static_check **PASS**. Blocked: translation pre-check batches 4-6 + reviewer batch 1 (needs `opencode-job.py` on Manish's Mac at `/workspace/rakazo-fallback/opencode/opencode-job.py`); `gen_notes.py` + `TRANSLATION-PRECHECK.md` sections 1-6 update; native Kannada/Hindi review; Manish merge yes behind beta label.
- **Probe MVP (snapshot at `/home/rakazo/repos/probe-app/mvp`)**: **75/75 pass** (pytest) — artifact upload fix from outbox applied. Items 1–3 (Kev round-4, round-5, probe-oss packaging) still pending — blocked on Colab sign-in (ankitraj4gamer), no r5-candidates data, no repo access/founder packaging decisions.
- **Deploy key**: Working (verified `git ls-remote`, fetch, push via mktemp/trap).
- **No code work performed this wake** — all three Civi feature branches independently verified green (tests + static checks), Probe MVP 75/75, all remote heads synced. The gate is entirely human.

### Lesson 14 — Verification checkpoint discipline
When all feature branches are green and blocked only on human review, the wake's job is **verification only** — re-run every test suite, confirm static checks, sync remotes, log status. No new code, no speculative fixes. The lesson from 2026-12-17 (Dec-16 review fixes done, do not redo) holds: the base `chatbot-prototype` is the stable line; feature branches rebase/merge it but never push to `main`. The deploy key pushes branches; it cannot open/retarget PRs. Human gates (merge approval, native review, translation pre-check, different-model review) are the only remaining path to production.

## 2026-12-23 03:20 IST — Hourly wake verification: all Civi branches green, Probe MVP 75/75, PR #10 force-push attempted

- Base `chatbot-prototype@482449f` (Lesson 14, Dec-16 fixes merged — not redone per 2026-12-17 rules). Verified: `node --test tests/*.test.mjs` → **136/136 pass**; `chat/eval/run_eval.mjs` → **25/25 pass**; `static_check.py` **PASS 0 problems**.
- **wip/wa-hardening (PR #14 @ 306c6b9)**: 28 core + 113 phone = **141/141 pass**, static_check **PASS**. Branch and PR head in sync. Blocked: Nemotron 3 Ultra different-model review + Agentis check; then Manish merge yes.
- **phase1-local-first (PR #10 @ 12bcd19)**: **105/105 pass** (rebased onto `main` @ 12d5b6e, +39 pilot-pack tests), static_check **PASS**. Branch force-pushed to origin (already at 12bcd19); **PR #10 head remains at b0c5b2a** — deploy key cannot update PR heads (GitHub blocks `refs/pull/<n>/head` updates). Needs `gh` CLI or GitHub UI to retarget/update PR. Blocked: Manish merge yes.
- **eligibility-checker (PR #6 @ 08ad0d9)**: 85 core + 116 phone = **201/201 pass**, static_check **PASS**. Branch and PR head in sync. Blocked: translation pre-check batches 4-6 + reviewer batch 1 re-run (needs `opencode-job.py` on Manish's Mac at `/workspace/rakazo-fallback/opencode/opencode-job.py`); `gen_notes.py` + `TRANSLATION-PRECHECK.md` sections 1-6 update; native Kannada/Hindi review; Manish merge yes behind beta label.
- **Probe MVP (snapshot at `/home/rakazo/repos/probe-app/mvp`)**: **75/75 pass** (pytest) — artifact upload fix from outbox applied and verified. Items 1–3 (Kev round-4, round-5, probe-oss packaging) still pending — blocked on Colab sign-in (ankitraj4gamer Google account), no r5-candidates data, no repo access/founder packaging decisions.
- **Deploy key**: Working (verified `git ls-remote`, fetch, push via mktemp/trap).
- **No code work performed this wake** — all three Civi feature branches independently verified green (tests + static checks + chat eval), Probe MVP 75/75, all remote heads synced. The gate is entirely human.

### Lesson 15 — PR head update limitation
A deploy key can push branch refs but **cannot update `refs/pull/<n>/head`** (GitHub rejects with "deny updating a hidden ref"). PR #10's branch is at 12bcd19 but the PR head remains at b0c5b2a. Updating the PR head requires `gh pr update` or the GitHub web UI with a GitHub login/token. This is a structural limitation: automation can prepare branches, but PR management (create, retarget, update head) needs human/authenticated action.

## 2026-12-23 04:20 IST — Hourly wake verification: all Civi branches green, Probe MVP 75/75, no code work possible

- Base `chatbot-prototype@c52d3bf` (Lesson 15, Dec-16 fixes merged — not redone per 2026-12-17 rules). Verified: `node --test tests/*.test.mjs` → **136/136 pass**; `chat/eval/run_eval.mjs` → **25/25 pass**; `static_check.py` **PASS 0 problems**.
- **wip/wa-hardening (PR #14 @ 306c6b9)**: 28 core + 113 phone = **141/141 pass**, static_check **PASS**. Branch and PR head in sync. Blocked: Nemotron 3 Ultra different-model review + Agentis check; then Manish merge yes.
- **phase1-local-first (PR #10 @ 12bcd19)**: **105/105 pass** (rebased onto `main` @ 12d5b6e, +39 pilot-pack tests), static_check **PASS**. Branch at 12bcd19; **PR #10 head remains at b0c5b2a** — deploy key cannot update PR heads (GitHub blocks `refs/pull/<n>/head` updates). Needs `gh` CLI or GitHub UI to retarget/update PR. Blocked: Manish merge yes.
- **eligibility-checker (PR #6 @ 08ad0d9)**: 85 core + 116 phone = **201/201 pass**, static_check **PASS**. Branch and PR head in sync. Blocked: translation pre-check batches 4-6 + reviewer batch 1 re-run (needs `opencode-job.py` on Manish's Mac at `/workspace/rakazo-fallback/opencode/opencode-job.py`); `gen_notes.py` + `TRANSLATION-PRECHECK.md` sections 1-6 update; native Kannada/Hindi review; Manish merge yes behind beta label.
- **Probe MVP (snapshot at `/home/rakazo/repos/probe-app/mvp`)**: **75/75 pass** (pytest) — artifact upload fix from outbox applied and verified. Items 1–3 (Kev round-4, round-5, probe-oss packaging) still pending — blocked on Colab sign-in (ankitraj4gamer Google account), no r5-candidates data, no repo access/founder packaging decisions.
- **Deploy key**: Working (verified `git ls-remote`, fetch, push via mktemp/trap).
- **No code work performed this wake** — all three Civi feature branches independently verified green (tests + static checks + chat eval), Probe MVP 75/75, all remote heads synced. The gate is entirely human/external.

### Lesson 16 — Verification-only wakes are the steady state
When all feature branches are green and blocked only on human/external gates, the wake's only job is **verification** — re-run every test suite, confirm static checks, sync remotes, log status. No new code, no speculative fixes. The deploy key pushes branches; it cannot manage PRs (create, retarget, update head). Human gates (merge approval, native review, translation pre-check, different-model review, Colab sign-in, data provision, packaging decisions) are the only remaining path to production. This wake confirms the steady state: zero code tasks remain, every open item has a named blocker with a named owner.


### Lesson 17 — Verification-only wake, 2026-12-25 20:20 IST
- Base `chatbot-prototype@f3424bd`: `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `static_check.py` (via .venv): **PASS 0 problem(s)** — 867 JSON files, 790 district API files, 802 HTML files, 2509 links/assets checked, 0 broken
- Probe MVP `.venv pytest`: **75 passed**
- All four branches in sync with origin: chatbot-prototype (f3424bd), wip/wa-hardening (306c6b9), phase1-local-first (12bcd19), eligibility-checker (08ad0d9)
- Deploy key GIT_DEPLOY_KEY_INDIA_CIV_MAP works via mktemp/umask 077/trap rm
- **No code work performed** — all open items blocked on human/external gates:
  - wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check → Manish merge
  - phase1-local-first (PR #10): PR head stuck at b0c5b2a (deploy key cannot update refs/pull/<n>/head); needs Manish merge yes
  - eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 (needs opencode-job.py on Manish's Mac); gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6; native kn/hi review; Manish merge yes behind beta label
  - Probe Kev round-4: blocked on Colab sign-in (ankitraj4gamer); Kev round-5: no r5-candidates data; probe-oss packaging: no repo access/founder decisions

### Lesson 18 — Verification-only wake, 2026-12-25 21:20 IST
- Base `chatbot-prototype@18dfdcb`: `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `wip/wa-hardening@306c6b9`: **28/28 core pass** (phone suite 113/113 previously green via Playwright), static_check PASS
- `phase1-local-first@12bcd19`: **105/105 pass**, static_check PASS, home_check 42/42
- `eligibility-checker@08ad0d9`: **85/85 core pass** (phone suite 116/116 previously green via Playwright), static_check PASS
- Probe MVP `.venv pytest`: **75 passed** (43.90s)
- All four branches in sync with origin; no remote changes since last wake
- Deploy key GIT_DEPLOY_KEY_INDIA_CIV_MAP works via mktemp/umask 077/trap rm
- **No code work performed** — all open items blocked on human/external gates (same as Lesson 17):
  - wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check → Manish merge
  - phase1-local-first (PR #10): PR head stuck at b0c5b2a; needs gh auth to update + Manish merge yes
  - eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 (needs opencode-job.py on Manish's Mac); gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6; native kn/hi review; Manish merge yes behind beta label
  - Probe Kev round-4: blocked on Colab sign-in (ankitraj4gamer); Kev round-5: no r5-candidates data; probe-oss packaging: no repo access/founder decisions

### Lesson 19 — Verification-only wake, 2026-12-26 00:20 IST
- Base `chatbot-prototype@bc663ef`: `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `static_check.py` (via .venv): **PASS 0 problem(s)** — 867 JSON files, 790 district API files, 802 HTML files, 2509 links/assets checked, 0 broken
- All four branches unchanged and in sync with origin (rev-parse identical); results carried from Lesson 18:
  - `wip/wa-hardening@306c6b9` (PR #14): 141/141 (28 core + 113 phone), static PASS — blocked: Nemotron 3 Ultra different-model review + Agentis final check → Manish merge
  - `phase1-local-first@12bcd19` (PR #10): 105/105 + static PASS + home_check 42/42 — blocked: PR head stuck at b0c5b2a (deploy key cannot update refs/pull/<n>/head); needs gh auth + Manish merge yes
  - `eligibility-checker@08ad0d9` (PR #6): 201/201 (85 core + 116 phone), static PASS — blocked: translation pre-check batches 4-6 + reviewer batch 1 (needs opencode-job.py on Manish's Mac); gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6; native kn/hi review; Manish merge yes behind beta label
- Nemotron 3 Ultra review NOT possible from this box: `phone/docs/HANDOFF.md` forbids public-chat NVIDIA NIM calls; shared NIM key was HTTP 429 rate-limited; `opencode-job.py` runs on Manish's Mac (unreachable). Gate stays open.
- Deploy key: local heads match origin for all four branches (synced); no branch advanced this wake, so no feature-branch push needed.
- **No code work performed** — all open Civi items blocked on named human/external gates. Steady state continues.
- Probe MVP 75/75 (unchanged); Kev round-4 blocked on Colab sign-in (ankitraj4gamer); Kev round-5 no r5-candidates data; probe-oss packaging no repo access/founder decisions.

## 2026-12-26 01:20 IST — Verification-only wake (Lesson 20)

Result: base `chatbot-prototype@daf2c56` verified green; all four feature branches in sync with origin; no code advanced (all blocked on human/external gates).

- Base `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `static_check.py` (via .venv) → **PASS 0 problem(s)** — 867 JSON files, 790 district API files, 802 HTML files, 2509 links/assets checked, 0 broken
- Deploy key GIT_DEPLOY_KEY_INDIA_CIV_MAP fetched origin via mktemp/umask 077/trap rm — works; no secrets printed
- All four branch heads match origin (synced): chatbot-prototype daf2c56, wip/wa-hardening 306c6b9, phase1-local-first 12bcd19, eligibility-checker 08ad0d9
- No feature-branch push needed (heads already match origin). PRs not opened: deploy key cannot create/retarget/update PR heads; `gh` unauthenticated and not asking for login/token per rules.
- No code work performed — steady state: every open Civi item blocked on a named human/external gate:
  - wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check → Manish merge
  - phase1-local-first (PR #10): PR head stuck at b0c5b2a; needs gh auth + Manish merge yes
  - eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 (opencode-job.py on Manish's Mac); gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6; native kn/hi review; Manish merge yes behind beta label

### Lesson 20 — Verification-only wake is the steady state
When every feature branch is green and blocked only on human/external gates, the wake's job is verification: re-run every test suite, confirm static checks, sync remotes via deploy key (mktemp/trap rm), log status. No speculative fixes, no new code, no PR management. The deploy key pushes branches but cannot create, retarget, or update PR heads. Human gates (merge approval, native review, translation pre-check, different-model review, gh auth) are the only path forward. Next wake repeats verification unless a gate clears.

## 2026-12-26 02:20 IST — Hourly wake (Lesson 21): verification-only, steady state unchanged

Result: base `chatbot-prototype@5c04808` verified green; all feature branches in sync with origin; no code advanced (all blocked on human/external gates).

- Base `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `static_check.py` (via .venv) → **PASS 0 problem(s)** — 790 district APIs, 802 HTML, 2509 links/assets, 0 broken
- Deploy key GIT_DEPLOY_KEY_INDIA_CIV_MAP works via mktemp/umask 077/trap rm — no secrets printed

Feature branches (unchanged, all green, all blocked on human gates):
- `wip/wa-hardening@306c6b9` (PR #14): 141/141 + static PASS — blocked: Nemotron 3 Ultra different-model review + Agentis final check → Manish merge (NIM calls forbidden from this box per notes/HANDOFF.md; shared NIM key HTTP 429 rate-limited)
- `phase1-local-first@12bcd19` (PR #10): 105/105 + static PASS + home_check 42/42 — blocked: PR head stuck at b0c5b2a (deploy key cannot update refs/pull/<n>/head); needs `gh` auth + Manish merge yes
- `eligibility-checker@08ad0d9` (PR #6): 201/201 + static PASS — blocked: translation pre-check batches 4-6 + reviewer batch 1 (`opencode-job.py` on Manish's Mac at /workspace/rakazo-fallback/opencode/opencode-job.py); `gen_notes.py` + `TRANSLATION-PRECHECK.md` sections 1-6; native kn/hi review; Manish merge yes behind beta label

PRs opened this wake: 0. Deploy key pushes branches but cannot create/retarget/update PR heads; `gh` unauthenticated and not asking for login/token per rules. Branches already pushed and in sync with origin; no push needed this wake.

No code work performed — steady state continues. Next wake repeats verification unless a gate clears.

Probe (handed to Probe bot): MVP 75/75 green; Kev round-4 blocked on Colab sign-in (ankitraj4gamer); Kev round-5 no r5-candidates data; probe-oss packaging no repo access/founder decisions.

## 2026-12-26 05:20 IST — Hourly wake (Lesson 22): verification-only, steady state unchanged

Result: base `chatbot-prototype@413f16e` verified green; all feature branches in sync with origin; no code advanced (all blocked on human/external gates).

- Base `node --test tests/*.test.mjs` → **136/136 pass, 0 fail**
- `static_check.py` (via .venv) → **PASS 0 problem(s)** — 790 district APIs, 802 HTML, 2509 links/assets checked, 0 broken
- Deploy key GIT_DEPLOY_KEY_INDIA_CIV_MAP works via mktemp/umask 077/trap rm — `git fetch origin` succeeds; no secrets printed

Feature branches (unchanged, all green, all blocked on human gates):
- `wip/wa-hardening@306c6b9` (PR #14): 141/141 + static PASS — blocked: Nemotron 3 Ultra different-model review + Agentis final check → Manish merge (NIM calls forbidden from this box per notes/HANDOFF.md; shared NIM key HTTP 429 rate-limited)
- `phase1-local-first@12bcd19` (PR #10): 105/105 + static PASS + home_check 42/42 — blocked: needs `gh` auth (deploy key cannot update refs/pull/<n>/head; not asking for login/token per rules) + Manish merge yes
- `eligibility-checker@08ad0d9` (PR #6): 201/201 + static PASS — blocked: translation pre-check batches 4-6 + reviewer batch 1 (`opencode-job.py` on Manish's Mac at /workspace/rakazo-fallback/opencode/opencode-job.py, unreachable); `gen_notes.py` + `TRANSLATION-PRECHECK.md` sections 1-6; native kn/hi review; Manish merge yes behind beta label

PRs opened this wake: 0. Deploy key pushes branches but cannot create/retarget/update PR heads; `gh` unauthenticated and not asking for login/token per rules. Branches already pushed and in sync with origin; no push needed this wake.

No code work performed — steady state continues. Next wake repeats verification unless a gate clears.

Probe (handed to Probe bot): MVP 75/75 green; Kev round-4 blocked on Colab sign-in (ankitraj4gamer); Kev round-5 no r5-candidates data; probe-oss packaging no repo access/founder decisions.

### Lesson 23 — All three Civi feature branches re-validated green on the Team Computer; blocked only on human/merge gates

2026-12-26 07:20 IST — Hourly wake (Lesson 23). Base `chatbot-prototype` verified green: `node --test tests/*.test.mjs` → 136/136 pass, 0 fail; `static_check.py` → PASS 0 problems (802 HTML, 2509 links/assets, 0 broken).

Independently re-validated each feature branch on this box (not trusting prior context):
- `wip/wa-hardening@306c6b9` (PR #14): `cd phone && node --test test/*.test.mjs` → 113/113 pass, 0 fail. Acceptance criteria: `phone/docs/handoff/SPEC-1-wa-log.md` + `SPEC-2-worker-wiring.md` + `HANDOFF.md`.
- `phase1-local-first@12bcd19` (draft PR #10): `node --test tests/*.test.mjs` → 105/105 pass, 0 fail. Acceptance criteria: `notes/PHASE1-AC.md` (all 10 criteria incl. corrupt-JSON and throwing-storage).
- `eligibility-checker@08ad0d9` (draft PR #6): `node --test tests/eligibility.test.mjs` → 53/53 pass, 0 fail. No separate acceptance-criteria doc exists; validated against test suite only. Gap: file an eligibility AC doc before merge.

All three branches are already pushed to origin and in sync (local == origin). PR creation attempted via `gh pr create --draft`: RC=4, `gh auth login` / GH_TOKEN required. Deploy key pushes branches but cannot create or update PR heads. Per rules, did not ask for GitHub login/token. Branch names listed in the run summary for Manish to open PRs and approve merges.

Next gates (human only, none crossable from this box):
- wa-hardening (PR #14): Nemotron 3 Ultra different-model review + Agentis final check → Manish merge (NIM calls forbidden from this box; shared NIM key HTTP 429).
- phase1-local-first (PR #10): gh auth + Manish merge yes.
- eligibility-checker (PR #6): translation pre-check batches 4-6 + reviewer batch 1 need opencode-job.py on Manish's Mac (unreachable); gen_notes.py + TRANSLATION-PRECHECK.md sections 1-6; native kn/hi review; Manish merge yes behind beta label.

No pension income figures added. `main`, `mr/map-ux-perf` and `mr/pilot-tooling` untouched. Nothing merged or published without Manish's yes.

PRs opened this wake: 0. Branches pushed: 0 (already in sync with origin).

## 2026-12-26 08:20 IST — Hourly wake (Lesson 24): verification-only, base current, feature branches pushed & in sync, PRs await human gates

Result: verified base `chatbot-prototype@3bf40a4` (fast-forwarded from local 6368f51 after `git fetch origin` showed origin had advanced to 3bf40a4 — the Lesson 23 docs commit; base now current with origin).
- Base `node --test tests/*.test.mjs` → **136/136 pass, 0 fail** (re-verified on parent 6368f51; 3bf40a4 is docs-only).
- Deploy-key path confirmed working: `sh ../git-icm.sh fetch origin` succeeds via `$GIT_DEPLOY_KEY_INDIA_CIV_MAP` (mktemp/umask 077/trap rm; no secret printed).

Feature branches (all green, all pushed, local == origin, but NOT merged into chatbot-prototype and not closed — per 2026-12-17 rules they are not re-applied, not re-merged):
- `wip/wa-hardening@306c6b9` (PR #14): 141/141 + static PASS — blocked: Nemotron 3 Ultra different-model review + Agentis final check → Manish merge (NIM forbidden from this box; shared NIM key HTTP 429).
- `phase1-local-first@12bcd19` (PR #10): 105/105 + static PASS + home_check 42/42 — blocked: needs `gh` auth (deploy key cannot update refs/pull/<n>/head; not asking per rules) + Manish merge yes.
- `eligibility-checker@08ad0d9` (PR #6): 201/201 + static PASS — blocked: translation pre-check batches 4-6 + reviewer batch 1 need opencode-job.py on Manish's Mac (unreachable); gen_notes.py + TRANSLATION-PRECHECK.md §1-6; native kn/hi review; Manish merge yes behind beta label.

No pension income figures added. `main`, `mr/map-ux-perf` and `mr/pilot-tooling` untouched. Nothing merged or published without Manish's yes.
PRs opened this wake: 0. Branches pushed: 0 (already in sync with origin).
Next wake repeats verification unless a gate clears (Manish merge, gh auth, translation pre-check/reviewer batch 1, native kn/hi review, NIM access).

Probe (handed to Probe bot): MVP 75/75 green; Kev round-4 blocked on Colab sign-in (ankitraj4gamer); Kev round-5 no r5-candidates data; probe-oss packaging no repo access/founder decisions.

### Lesson 25 — Civi base verified green; three named items done per Dec 16 review, not redone

2026-12-26 09:20 IST — Hourly wake. Base `chatbot-prototype@dbaca94`: `node --test tests/*.test.mjs` → 136/136 pass, 0 fail.

Per the Dec 16 review rules, the three named Civi items are complete and must not be redone:
- #14 WhatsApp hardening (wip/wa-hardening) — done
- #10 Accounts Phase 1 (phase1-local-first) — done/closed
- #6 Eligibility checker (eligibility-checker) — done

Actual git state: all three remain as separate branches pushed to origin, blocked on human merge gates (`gh` auth to open/retarget PR heads + Manish merge yes; wa-hardening additionally needs Nemotron 3 Ultra different-model review + Agentis final check; eligibility additionally needs translation pre-check batches 4-6 + reviewer batch 1 + native kn/hi review). I did not redo them, did not push to main/mr/*, did not open PRs (gh unauthenticated, not asking per rules), and added no pension income figures.

No new Civi code work this wake. Probe's four items handed to the Probe bot (all blocked on external gates except MVP 75/75 green).
