# Phase 1 (local-first) — acceptance criteria for home/store.js and home/memory.js

Written before implementation, 15 Dec 2026, on branch `phase1-local-first` (draft PR #10).
These two modules were written on the Mac by an opencode job whose output never reached the
repo (`/workspace/civi/phase1-jobs/ms.out.json` unreachable from the Team Computer), so they
are implemented here from scratch against the criteria below.

## AC-STORE — `home/store.js`

1. Exports `createStore(options)`; `options.storage` is any object with the
   `localStorage` shape (`getItem`, `setItem`, `removeItem`). Default: `globalThis.localStorage`.
2. One storage key only: `vh-chats-v1`. The whole chat list lives in that one JSON string.
3. API:
   - `list()` → array of chat summaries `{ id, title, updatedAt, messageCount }`, newest first.
   - `get(id)` → the full chat `{ id, title, messages, createdAt, updatedAt }` or `null`.
   - `save(chat)` → upserts a chat; returns the stored chat. Rejects chats without a string
     `id` or with a non-array `messages` (throws `Error('bad_chat')`).
   - `remove(id)` → deletes one chat; returns `true` if something was deleted.
   - `clear()` → deletes every chat.
   - `exportAll()` → `{ format: 'voiceless-chats', v: 1, chats: [...] }` — the plain object
     that `home/backup.js` encrypts. Contains no key material.
4. Corrupt stored JSON must never throw on read: a broken value is treated as an empty list.
5. Storage that throws (private mode, quota exceeded) must never crash the caller: the store
   falls back to an in-memory map for that session and keeps working.
6. No network calls, no `Date.now()` dependence for ordering beyond `updatedAt` values the
   caller supplies, no external dependencies, no secrets, no analytics.
7. `updatedAt` is a numeric timestamp; `list()` sorts by it descending.

## AC-MEMORY — `home/memory.js`

1. Exports `createMemory(options)`; `options.storage` and `options.limit` (default 50).
2. API:
   - `remember(key, value)` → stores a string value under a string key; returns the value.
     Rejects a non-string key or a value longer than 500 characters
     (throws `Error('bad_memory')`).
   - `recall(key)` → the stored string, or `null` when absent.
   - `forget(key)` → removes one key; returns `true` if it existed.
   - `all()` → `{ key: value }` of every remembered item.
   - `clear()` → removes everything.
3. Storage key: `vh-memory-v1`. Stored as one JSON object.
4. When more than `limit` items are stored, the oldest insertion is dropped first
   (insertion order, not `updatedAt`).
5. Corrupt stored JSON must never throw on read: treated as empty.
6. Storage that throws must not crash the caller: fall back to in-memory for the session.
7. Nothing leaves the phone: no network, no identifiers, no analytics.

## AC-TEST

8. `tests/store.test.mjs` and `tests/memory.test.mjs` exist and cover every numbered
   criterion above, including the corrupt-JSON and throwing-storage cases.
9. `node --test tests/*.test.mjs` passes in full on the branch, and the whole existing
   suite (home_unit, p0p1, safety, phase1-worker, backup) still passes.
10. The diff touches only `home/store.js`, `home/memory.js`, `tests/store.test.mjs`,
    `tests/memory.test.mjs`, `notes/PHASE1-AC.md`, `notes/PHASE1.md` and `LESSONS.md`.
    No changes to `home/app.js` or `home/sw.js` (those belong to the M2 UI milestone).
