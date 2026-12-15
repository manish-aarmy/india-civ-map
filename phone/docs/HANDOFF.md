# WhatsApp bot hardening: HANDOFF

Branch: `wip/wa-hardening` (base for the PR: `main` @ 625c17b; `main` already contains `chatbot-prototype`).
Worker `voiceless-phone` is unchanged in production: **nothing has been deployed from this branch**.
Do not change the WA_TOKEN secret (permanent token is handled separately). Never print secrets. Free tiers only. Public chat must never call NVIDIA NIM.

## Acceptance criteria for the wa-hardening → main PR

1. `cd phone && node --test test/*.test.mjs` → **98/98 pass, 0 fail** on Node 20, Node 22.24.0 and Node 24.10.0.
2. The branch contains only the WhatsApp-hardening scope: log masking, Graph retry/backoff, parse hardening, i18n hints, SPEC-2 worker wiring (Durable Object dedupe by message id, persisted rate-limit state, reply deadline, null replies), `/health` `wa_*` flags, tests, and docs.
3. Docs are truthful: `phone/README.md`, `phone/docs/RUNBOOK.md`, `phone/docs/META-WHATSAPP-SETUP.md`, `phone/docs/handoff/SPEC-1-wa-log.md`, `phone/docs/handoff/SPEC-2-worker-wiring.md`. The Durable Object stores **message ids + rate-limit timestamps only** — never message text, never phone numbers.
4. `LESSONS.md` records the fixes and the verification, next to the repo work.
5. A different strong model has reviewed every change, then Agentis does the final check.
6. The PR is opened for Manish's approval. **Nothing is merged by an agent**, and nothing is deployed without Manish's explicit yes.

## Test status (re-verified 2026-12-15 on the merge commit e03afe9)

- Node v20.19.2 → 98/98 pass
- Node v22.24.0 → 98/98 pass
- Node v24.10.0 → 98/98 pass

Earlier state (2026-12-12, before the fixes): 88 tests, 76 pass, 12 fail — all 12 were the unfinished `src/wa.js` rewrite and wrong expectations in the new tests; all fixed, see LESSONS.md.

## Done
- src/i18n.js: new keys (en/hi/kn) unsupportedMedia, unsupportedAudio, unsupportedLocation, slowReply. Hand-written; Kannada/Hindi need native review like the rest.
- src/log.js (new): maskPhone, scrub, log, setLogSink, memorySink.
- src/wa.js: parse hardening, Graph retry/backoff (250/750 ms, Retry-After, 8 s timeout, no retry on 4xx), token-invalid detection, stale/duplicate/reaction skips, summary.
- src/messaging.js: SlidingLimit snapshot()/restore(), MessageSession snapshot()/restore(), `unsupported` and `quietAfterLimit` handling.
- src/worker.js: message mapping, SenderSession Durable Object (lazy load, dedupe by message id max 200 / 24 h, reply deadline, persisted rate-limit state), null replies → empty TwiML, `/health` additions (wa_ready, limits, graph_version, dedupe).
- Tests: test/log.test.mjs, test/wa-robust.test.mjs, test/hardening.test.mjs (98 total).
- Docs: phone/docs/RUNBOOK.md (deploy, rotate token, swap test number for a real number, incident steps, Meta free-tier limits), phone/docs/META-WHATSAPP-SETUP.md, phone/README.md (storage statement corrected), phone/docs/handoff/SPEC-1-wa-log.md, phone/docs/handoff/SPEC-2-worker-wiring.md.
- `.gitignore` excludes `.wa_verify_token`, `.dev.vars`, `.env*`, `.wrangler/`.

## Remaining before merge
1. Different strong model review of every change (writer MiniMax → reviewer Nemotron 3 Ultra, or vice versa), then Agentis final check. **Open.**
2. Deploy: `cd phone && npx wrangler@latest deploy` (existing Worker; if a folder permission error, run from another folder with `--name voiceless-phone`), then GET https://<worker>/health and check `wa_*` flags true and `wa_signature_check "enforced"`. **Requires Manish's explicit approval — not done.**
3. Manish reviews and merges the PR. Agents do not merge.

## How to run a job (sandbox has no repo data, so run tests on the box)
    cd /workspace/rakazo-fallback/opencode
    python3 opencode-job.py run "Read SPEC.md and implement it" --dir <small folder with SPEC.md + copies of the files> [--big]
Results land in /workspace/opencode-jobs/<job_id>/. Copy files into phone/, then `cd phone && npm test`. The shared NVIDIA key was returning HTTP 429 at 02:00 IST because other jobs run in parallel: run one job at a time.
Design decisions in the specs: per-sender limit stays 15 msgs/10 min and 80/day, persisted in the sender Durable Object (SQLite, free plan, stores only timestamps and message ids, never text or numbers); over-limit users get one localized notice then silence; unsupported types get a localized hint plus the menu; reactions/statuses ignored; logs mask numbers and never contain bodies or tokens.
