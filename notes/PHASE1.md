# Phase 1 (local-first) — build log

Status: milestone M1a (Worker ladder + preview infra) done; M1b (local store/backup/memory modules) in progress; M2 (UI) next.
Nothing here is live on voiceless.in. Preview only.

## M1a — Worker
- Fallback ladder in `chat()`: OpenRouter `:free` allow-list (3 models, unchanged) -> Workers AI (`@cf/google/gemma-4-26b-a4b-it`) -> Groq (only if a key is configured; it is not) -> 429 `rate_limited` so the client drops to the offline engine.
- `x-provider` response header is now exposed to the browser (CORS `access-control-expose-headers`) so the UI can show which rung answered.
- `originAllowed(origin, env)`: built-in allow-list plus optional `EXTRA_ORIGINS` var (exact origins, or `https://*.<host>` with one DNS label). Production does not set `EXTRA_ORIGINS`, so production behaviour is unchanged.
- `/v1/health` reports `ladder` (labels only, never keys).
- Worker stays stateless: no chat text is stored; KV holds only the existing answer cache.
- Never calls NVIDIA NIM (enforced by a test).

## Preview
- Worker `ask-my-district-preview` (wrangler.preview.toml): https://ask-my-district-preview.voiceless-in.workers.dev/v1
  - Own rate limit (10/min), shared KV answer cache, Workers AI; no D1 stats, no Groq, no Bhashini.
  - Uses the same OpenRouter key, so it shares the free daily quota with production.

## Tests
`node --test tests/home_unit.test.mjs tests/p0p1.test.mjs tests/safety.test.mjs tests/phase1-worker.test.mjs`

## Open questions for Manish (not decided)
- DPDP Rule 8(3) log retention: the Worker keeps no chat logs; Cloudflare's own request logs and the anonymous D1 counts — what retention period do we state?
- Under-18 users: we collect no identity; what notice / parental wording, if any?
- Backup passphrase: no recovery possible if forgotten — confirm wording.
- Hands-free voice mode: default off?
- Machine-drafted translations of new UI strings need a human review.

## Who wrote / reviewed
- Worker ladder + tests drafted by the Rakazo Bridge Coder (MiniMax M3.1 Flash, free NIM, internal dev only); reviewed, adjusted and run on the box.

## Update (12 Dec, 01:50 IST)
- Preview Worker: OpenRouter key deleted from `ask-my-district-preview`; `OPENROUTER_DISABLED="1"` var also blocks the rung. Health now reports `ladder: ["workers-ai"]`. Re-enable for a short test: set the var to "0" and `wrangler secret put OPENROUTER_API_KEY -c wrangler.preview.toml`, then revert.
- Privacy page v2 (first pass): chats on this phone, encrypted backup ("cannot be recovered" if passphrase forgotten), under-18 guardian notice (no age collected), Cloudflare retention list with doc links; network/Pages request-log retention = "to be confirmed" (TODO Manish, Rule 8(3)).
- Defaults pending Manish: hands-free voice OFF (one-line constant in the UI milestone).
- Machine-drafted strings in the 10 language files will carry a `// NEEDS HUMAN REVIEW (machine-drafted)` marker and be listed here.
- Known test issue: `tests/home_check.py` line 138 waits for navigation to `#district=487`; in the standalone preview export the map lives on another origin, so it times out. Fix planned in M2.

## HANDOFF (12 Dec 2026, 02:20 IST) — Grok Bot -> Rakazo
Branch `phase1-local-first`, draft PR #10 (base `chatbot-prototype`). Unit tests: 45/45 pass.

### Done
- M1a Worker ladder (OpenRouter :free -> Workers AI -> Groq-if-configured -> 429/offline), `x-provider` exposed, `originAllowed` + `EXTRA_ORIGINS`, `/v1/health` ladder, NIM-never test.
- Preview Worker `ask-my-district-preview`: OpenRouter key deleted, `OPENROUTER_DISABLED="1"`; health ladder `["workers-ai"]`.
- Preview Pages project `voiceless-preview`, branch `phase1` (https://phase1.voiceless-preview.pages.dev; last deploy https://994c1a95.voiceless-preview.pages.dev).
- Privacy page v2 first pass (local chats, unrecoverable passphrase, under-18 guardian notice, Cloudflare retention with doc links, TODO Manish for network/Pages logs).
- `home/backup.js` + `tests/backup.test.mjs` (opencode job j12120145c8945, NIM MiniMax M3.1 Flash), 8/8.
- `tests/home_check.py`: map-entry link not followed when cross-origin (standalone builds). Run against the repo layout: 42/42 PASS.
- axe-core 4.14.1 via `tests/a11y_check.py`: 28 page/viewport checks, 0 violations.

### Not yet reviewed by a different model (do this first)
Nemotron 3 Ultra review of: worker.js changes, wrangler.preview.toml, tests/phase1-worker.test.mjs, home/backup.js, home/privacy.html additions, tests/home_check.py change, this file. The flag, privacy text, home_check fix and notes were hand-written by Grok Bot before the "Rakazo only" rule — review them like any other draft.

### In progress
- opencode job for home/memory.js + home/store.js + tests (spec `/workspace/civi/phase1-jobs/ms/SPEC.md`), started ~01:58 IST, `--timeout 1600`. Output: `/workspace/civi/phase1-jobs/ms.out.json` (job_id, result_dir under `/workspace/opencode-jobs/<job_id>/`), stderr `ms.err`. Earlier single big job (a/) and memory-only job produced nothing (killed/timed out).
- Pages request-log retention: Cloudflare docs say Pages Functions logs are real-time only and "not stored" (https://developers.cloudflare.com/pages/functions/debugging-and-logging/); we use no Pages Functions. Retention of Cloudflare's network/static request logs is not published there -> keep "to be confirmed". privacy.html still needs this line updated.

### Remaining, in order
1. Collect ms job: copy `<result_dir>/home/{memory,store}.js` and `<result_dir>/tests/{memory,store}.test.mjs` into this worktree; `node --test tests/*.test.mjs`. If empty, rerun store and memory as separate jobs from `/workspace/civi/phase1-jobs/{store,memory}/SPEC.md`.
2. Review job: `cd <review dir with copies> && /workspace/rakazo-fallback/opencode/opencode-job.py run "Review ... write REVIEW.md" --big --dir <dir> --timeout 1500` (Nemotron 3 Ultra). Apply fixes via a MiniMax job.
3. Privacy page: add the Pages-logs line above (via a job).
4. M2 UI (via jobs): chats drawer, New chat, Private mode, backup save/restore, delete-all, chips row, voice commands, hands-free OFF (one constant), restore agent from store; home.css; `sw.js` SHELL += store.js, backup.js, memory.js; new string keys in all 10 `home/strings/*.js` each marked `// NEEDS HUMAN REVIEW (machine-drafted)` and listed in the PR.
5. Checks: serve the repo root (`python3 -m http.server 8835 --bind 127.0.0.1` in this worktree), then `/workspace/civi/chatbot-check-venv/bin/python tests/home_check.py http://127.0.0.1:8835 /workspace/civi/phase1-shots/home` and `AXE_PATH=/workspace/civi/phase1-jobs/wr/node_modules/axe-core/axe.min.js /workspace/civi/chatbot-check-venv/bin/python tests/a11y_check.py http://127.0.0.1:8835 /workspace/civi/phase1-shots/a11y.json`. Stop the server after.
6. Preview deploy: `python3 home/tools/export_standalone.py /workspace/civi/phase1-preview-site --proxy https://ask-my-district-preview.voiceless-in.workers.dev/v1` then from `/workspace/civi/phase1-jobs/wr`: `CLOUDFLARE_ACCOUNT_ID=df6835d94a86d1d126eec792efdcdb49 npx wrangler@latest pages deploy /workspace/civi/phase1-preview-site --project-name voiceless-preview --branch phase1 --commit-dirty=true`. Worker: `cd chat/worker && CLOUDFLARE_ACCOUNT_ID=... npx wrangler@latest deploy -c wrangler.preview.toml`. Never deploy the production Worker or voiceless.in.
7. gitleaks, commit, push, update PR #10 body from this file.

### Open questions for Manish
Rule 8(3) retention line (network/Pages logs); under-18 wording; passphrase wording; hands-free default (currently OFF); human review of machine-drafted translations.

## M2 — local-first UI (Chief, 15 Dec 2026; branch `chief/phase1-m2`)
Acceptance criteria were written before implementation in `notes/PHASE1-M2-AC.md`. Implementation is validated locally but **pending a different-model review and native-speaker translation review**; it is not yet counted as fully done under the worker rules.

Implemented:
- `home/chats.js`: chat-session orchestration on top of the M1b store. Normal chats persist locally; private mode uses a separate in-memory store and is never exported. Import validates the entire payload before clearing any existing chat. New/open/reload restores both visible turns and `ChatAgent.history`.
- Chats drawer: New chat, saved-chat list, explicit private mode, encrypted save/restore with a passphrase, confirmed Delete all. Backup text states that the passphrase cannot be recovered.
- Three suggestion chips; district-dependent chips ask for a district first. The pension chip uses the supported offline query “Old age pension” in English and marked draft translations elsewhere.
- Local voice commands: New chat, open chats, stop speaking, hear again. Unknown speech remains a question. `HANDS_FREE_DEFAULT === false`; the future hands-free control is disabled and unchecked.
- `sw.js` bumped to `vh-6` and now precaches `chats.js`, `commands.js`, `store.js`, `backup.js` and `memory.js`.
- Restored answers can be spoken again even though replaying does not automatically speak every restored turn.

Root-cause fixes found by validation:
1. M1b `createStore()` and `createMemory()` without options used an in-memory fallback instead of defaulting to `localStorage`. They now use global `localStorage` when no `storage` option is supplied; explicit `{storage:null}` still creates private/in-memory storage. Regression coverage added.
2. Command punctuation was stripped before trailing spaces, causing `"New chat! "` not to match. Normalization now trims before and after punctuation removal.
3. The initial sample question “Tell me about pensions” was interpreted as a district lookup. The supported query “Old age pension” is now used.

Validation:
- `node --test tests/*.test.mjs`: 74/74 PASS (existing 66 + 8 new M2 tests).
- `tests/home_m2_check.py`: 16/16 PASS in the final isolated rerun (including hear-again after reload).
- `tests/home_check.py`: 42/42 PASS.
- `tests/static_check.py` with `uv run --with html5lib --with pyyaml --with jsonschema`: PASS, 0 problems.
- `tests/home_m2_a11y.py`: axe 4/4 views clean (phone/desktop home + open chats drawer).
- Full existing `tests/a11y_check.py`: PASS — 30/30 phone/desktop views clean; 0 violations (0 nodes); serious/critical: 0.

New UI strings in **all ten** `home/strings/*.js`: `chats`, `chatsTitle`, `newChat`, `privateMode`, `privateNote`, `noChats`, `backupTitle`, `passphrase`, `backupPassNote`, `backupSave`, `backupRestore`, `backupWorking`, `backupSaved`, `backupRestored`, `backupFailed`, `backupWrongPass`, `deleteAll`, `deleteAllConfirm`, `chipLiteracy`, `chipRain`, `chipPension`, `handsFree`, `cmdNew`, `cmdChats`, `cmdStop`, `cmdReplay`.
Every non-English addition is marked `// NEEDS HUMAN REVIEW (machine-drafted) — Phase 1 M2 UI strings.` and **must not be self-approved**. English itself still needs a product/native-English wording check.

Still open before merge/deploy:
- Independent different-model code review, native-speaker review of all new non-English strings, and final PR review/approval.
- Existing `OPENROUTER_DISABLED` and privacy-text review are unchanged.
- No production worker/site deploy; no WA_TOKEN change; no merge to `main` or `chatbot-prototype`.
