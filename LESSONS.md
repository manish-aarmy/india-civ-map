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
