# Phase 1 M2 (local-first UI) — acceptance criteria

Written before implementation on 15 Dec 2026, branch `chief/phase1-m2`, based on `phase1-local-first` / draft PR #10. Preview only: no production deploy, no merge, no publication, no new AI provider and no paid service.

## AC-M2-1 — Local chats and restoration
- A chats drawer lists saved chats newest first and supports New chat and opening a chat.
- Normal-mode question/answer turns are saved through `home/store.js` after each answer.
- Opening a chat restores the visible turns and `ChatAgent.history`; the newest saved chat is restored after reload.
- Starting New chat resets the agent and visible answer/history without deleting older saved chats.

## AC-M2-2 — Private mode
- Private mode is explicitly selectable and starts a separate in-memory chat.
- While it is on, turns, chat titles and anonymous event counts are not persisted or sent; existing non-private saved chats are not deleted.
- Leaving Private mode starts a separate normal chat; private turns are never copied into persistent storage.

## AC-M2-3 — Encrypted backup and restore
- The drawer can download the existing `store.exportAll()` payload encrypted by `home/backup.js` with a user-supplied passphrase.
- Restore accepts only a valid decrypted `{format:'voiceless-chats',v:1,chats:[...]}` payload; every chat is validated before any existing chat is removed.
- A bad file, wrong passphrase or invalid payload leaves existing chats unchanged. Successful restore replaces saved chats and restores the newest one.

## AC-M2-4 — Delete all
- Delete all requires explicit confirmation, clears the persistent store, resets the agent and clears visible turns.
- The operation is local only and has no production/deployment side effect.

## AC-M2-5 — Suggestion chips and voice commands
- A keyboard-accessible chips row offers at least three localized sample questions; activating one asks that question.
- Voice commands support at least New chat, open chats, stop speaking and hear again. Unrecognized speech remains a normal question.
- Voice command matching is case/whitespace tolerant and does not use network calls.

## AC-M2-6 — Hands-free remains off
- `HANDS_FREE_DEFAULT` is exactly `false`; the hands-free control starts unchecked and no recognition restarts automatically after an answer.
- Starting/stopping listening remains an explicit user action, with visible microphone state and an obvious stop action.

## AC-M2-7 — Offline shell and localization review flags
- `home/sw.js` caches the new local modules plus `store.js`, `backup.js` and `memory.js`, and bumps its cache version.
- Every new UI string key exists in all ten `home/strings/*.js` files. Every non-English file containing new machine-drafted strings has `// NEEDS HUMAN REVIEW (machine-drafted)` beside those additions; they are listed in `notes/PHASE1.md`.
- Existing privacy-page retention wording and unresolved legal/product wording are not silently finalized.

## AC-M2-8 — Validation and scope
- New Node tests cover chat session serialization/restoration, private-mode isolation, import validation/atomicity, delete-all behavior, command parsing and hands-free default.
- `node --test tests/*.test.mjs` passes in full; existing home browser checks and new M2 browser checks pass; `tests/static_check.py` and axe accessibility checks pass where their dependencies can be installed with `uv`.
- A different-model review is required before the milestone counts as done. If no independent model route is available, implementation may be validated but the milestone remains `pending independent review`.
- Diff stays within Phase 1 M2 UI/tests/docs. No WA_TOKEN, production worker, Probe files, main/master push, merge, deploy or publish.
