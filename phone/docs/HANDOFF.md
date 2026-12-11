# WhatsApp bot hardening: HANDOFF (work in progress, NOT deployed, NOT ready to merge)

Branch: `wip/wa-hardening` (base: origin/chatbot-prototype @ 4ef1f34). Worker `voiceless-phone` is unchanged in production: nothing deployed from this branch.
Do not change the WA_TOKEN secret (permanent token is handled separately). Never print secrets. Free tiers only. Public chat must never call NVIDIA NIM.

## Test status (cd phone && npm test)
88 tests, 76 pass, **12 fail**. All 12 are caused by the unfinished src/wa.js rewrite (before: 59/59 green on meta-whatsapp):
- the new `processWa(payload, env, ask, opts)` / `graph()` differ from the old behaviour the old tests rely on (old tests call `processWa(..., env.FETCH_IMPL)` and expect `from:'9'` to parse);
- `parseWaPayload` wrongly rejects senders that are not `/^\d{5,20}$/` (must be `/^\d{1,20}$/`);
- `now` default in processWa is evaluated once; `answered` counts parts, not messages;
- 6 new tests in test/wa-robust.test.mjs (written by the model) have wrong expectations (backoff sleeps list, stale/duplicate, summary counts). Fix code or test, whichever is wrong per the specs.

## Done
- src/i18n.js: new keys (en/hi/kn) unsupportedMedia, unsupportedAudio, unsupportedLocation, slowReply. Hand-written; Kannada/Hindi need native review like the rest.
- src/log.js (new): maskPhone, scrub, log, setLogSink, memorySink. test/log.test.mjs passes.
- src/wa.js: parse hardening, Graph retry/backoff (250/750 ms, Retry-After, 8 s timeout, no retry on 4xx), token-invalid detection, stale/duplicate/reaction skips, summary. Written by NIM MiniMax via opencode-job.py (job j121201225f560, stalled on 429s, killed); NOT yet reviewed by a second model.
- test/wa-robust.test.mjs (new): partly failing, see above.
- .gitignore now excludes .wa_verify_token, .dev.vars, .env*, .wrangler/.

## Remaining (specs are in phone/docs/handoff/)
1. Fix the 12 failing tests (section above). Spec: SPEC-1-wa-log.md plus the "0. Two small fixes" in SPEC-2.
2. Run SPEC-2-worker-wiring.md: messaging.js (snapshot/restore, `unsupported`, `quietAfterLimit`), worker.js (message mapping, Durable Object dedupe by message id + persisted rate-limit state, reply deadline, null replies, /health additions), test/hardening.test.mjs.
3. Docs: phone/docs/RUNBOOK.md (deploy, rotate token, swap test number for a real number, incident steps, Meta free-tier limits) and update docs/META-WHATSAPP-SETUP.md + README (storage now holds message ids and rate-limit timestamps only).
4. A different strong model reviews every change (writer MiniMax -> reviewer Nemotron 3 Ultra, or vice versa), then Agentis final check.
5. Verify 59 old tests + new tests green, then `cd phone && npx wrangler@latest deploy` (existing Worker; if a folder permission error, run from another folder with `--name voiceless-phone`), then GET https://<worker>/health and check wa_* flags true, wa_signature_check "enforced".
6. Open the PR into `chatbot-prototype` (not main), do not merge.

## How to run a job (sandbox has no repo data, so run tests on the box)
    cd /workspace/rakazo-fallback/opencode
    python3 opencode-job.py run "Read SPEC.md and implement it" --dir <small folder with SPEC.md + copies of the files> [--big]
Results land in /workspace/opencode-jobs/<job_id>/. Copy files into phone/, then `cd phone && npm test`. The shared NVIDIA key was returning HTTP 429 at 02:00 IST because other jobs run in parallel: run one job at a time.
Design decisions in the specs: per-sender limit stays 15 msgs/10 min and 80/day, persisted in the sender Durable Object (SQLite, free plan, stores only timestamps and message ids, never text or numbers); over-limit users get one localized notice then silence; unsupported types get a localized hint plus the menu; reactions/statuses ignored; logs mask numbers and never contain bodies or tokens.
