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
