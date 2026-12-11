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
