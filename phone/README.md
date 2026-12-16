# voiceless-phone: WhatsApp and phone line for voiceless.in

> **AI-built and AI-developed: mistakes are possible. This is not an official government service.** Every first reply and every call greeting says so.

## Purpose
WhatsApp (main channel) and a Twilio ConversationRelay voice line that give the same answers as the website, for the **Bengaluru Urban pilot**, in **Kannada, Hindi and English** (replies follow the user's language; strings are keyed by language code in `src/i18n.js`, so more languages can be added).

- **Three pilot schemes**: ration card, PM-Kisan, old-age pension, from the **shared eligibility rules** (the same `data/eligibility/schemes.json` + `eligibility.js` as the website checker, vendored in `src/schemes/eligibility/`): overview with warnings first (e.g. *new ration card applications are currently suspended*), documents, where to apply, benefit, sources, and a **question-by-question eligibility check** on WhatsApp (reply numbers; answers kept in memory only until the result). `createSchemeModule(data)` takes any rules file of that format.
- **Emergencies first, deterministic**: 112, 181, 1098, 108, 14416, 14567, 1930 (`src/safety.js`), before any data or AI.
- **Everything else** goes to the website's engine (`civic-tools` ChatAgent: same guards, data and free-model Worker `ask-my-district`), or gets a polite out-of-scope reply.
- **Privacy**: no call recording, no logs (observability off). Per-sender memory (language, last scheme, district) lives in a
  Durable Object's memory, named by a keyed hash of the number, never the number itself. The WhatsApp sender Durable Object
  keeps only message ids and rate-limit timestamps, deleted 30 days after the sender's last message (alarm). Dedupe window
  is 24 hours (max 200 ids). No message text and no phone number are stored.
- **Signatures**: `X-Twilio-Signature` checked on every webhook and on the WebSocket handshake. No token, no service (503).

## Setup
### Prerequisites
- Node.js >= 20 (`package.json` engines)
- wrangler (`npx wrangler@latest`)
- A Twilio account and a Meta WhatsApp Cloud API free test number (see `docs/TWILIO-SETUP.md` and `docs/META-WHATSAPP-SETUP.md`)

### Install
The Worker has no runtime npm dependencies. The smoke test uses the `ws` package for its WebSocket check and skips that check if it is missing (`npm i --no-save ws` in `phone/`). The tests import the shared engine from `../civic-tools`, so run them from a full checkout of the repo.

## Architecture
### Components
| Path | Role |
|---|---|
| `src/worker.js` | routes, signature check, Durable Objects |
| `src/brain.js` | the one answer path for calls and messages |
| `src/safety.js` | helplines (adapter; to be pointed at the shared `civic-tools/src/safety.js` once it's merged) |
| `src/schemes/` | scheme module over the vendored shared rules (`eligibility/VENDORED.md` says how to refresh) |
| `src/voice.js` / `src/messaging.js` | call flow / WhatsApp session |
| `src/i18n.js` | strings per language code, voices, language detection |
| `src/wa.js` | Meta WhatsApp Cloud API: webhook handshake, `X-Hub-Signature-256`, payload parsing, Graph send |
| `src/signature.js` / `src/twiml.js` / `src/stt.js` | signature verification / TwiML / voice notes (Workers AI Whisper) |

### Data flow
```
WhatsApp/SMS ─▶ Twilio ─POST /msg/incoming──▶ Worker (signature) ─▶ SenderSession DO (memory, rate limit)
Phone call   ─▶ Twilio ─POST /voice/incoming─▶ TwiML <ConversationRelay> ─wss /voice/ws─▶ CallSession DO
                                     both ─▶ brain.js: safety ▸ language ▸ menu ▸ schemes ▸ civic-tools engine ▸ fallback
                                                         (voice notes: Workers AI Whisper, free allowance)
```

### Key files
- `wrangler.toml` — Worker `voiceless-phone`, main `src/worker.js`, Cloudflare Workers Free, observability off
- `docs/DEMO-SCRIPT.md` — 2-minute hackathon demo
- `phone/test/` — 98 tests, no network

## Configuration
Names only, never values.

Env vars (`[vars]` in `wrangler.toml`): `DATA_BASE`, `ASK_URL`, `USE_LLM`.

Service bindings: `ASK` → service `ask-my-district` (free-model chat; OpenRouter `:free` models only, key stays there); `AI` — Workers AI for WhatsApp voice notes (Whisper).

Durable Object bindings (SQLite-backed, Free plan): `SENDER` → `SenderSession` (the WhatsApp sender session: message ids and
rate-limit timestamps only — deleted 30 days after last message; no text, no numbers); `CALL` → `CallSession`.

Worker secrets (set only with `npx wrangler@latest secret put <NAME>`; never committed): `TWILIO_AUTH_TOKEN`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `WA_TOKEN`, `WA_PHONE_NUMBER_ID` (Meta WhatsApp Cloud API at `/wa/webhook`), and `HASH_KEY` (keys the hash that names per-sender memory).

Routes: `GET /health`, `POST /voice/incoming`, `wss /voice/ws`, `POST /msg/incoming`, `/wa/webhook` (Meta).

Observability: `[observability] enabled = false` — no request logs, so message bodies and numbers are never logged.

## Run locally
```bash
cd phone
node --test test/*.test.mjs    # 98 tests, no network
```
`node bin/smoke.mjs` runs signed fake Twilio requests against the live, deployed Worker (`SMOKE_TOKEN` set in the environment, never committed).

## Test
```bash
npm test        # node --test test/*.test.mjs → 98 tests, no network
```
Files: `test/messaging.test.mjs`, `test/schemes.test.mjs`, `test/signature.test.mjs`, `test/voice.test.mjs`, `test/wa.test.mjs`, `test/wa-robust.test.mjs`, `test/hardening.test.mjs`, `test/log.test.mjs`, with `test/helpers.mjs` and `test/fixtures/`.

## Deploy
Free tier only (Cloudflare Workers Free plan):
```bash
cd phone
npx wrangler@latest deploy
```
Set secrets before deploying (never commit them):
```bash
npx wrangler@latest secret put TWILIO_AUTH_TOKEN
npx wrangler@latest secret put WA_VERIFY_TOKEN
npx wrangler@latest secret put WA_APP_SECRET
npx wrangler@latest secret put WA_TOKEN
npx wrangler@latest secret put WA_PHONE_NUMBER_ID
npx wrangler@latest secret put HASH_KEY
```
Then the person with the Twilio console pastes the Worker URL into Twilio (never commit it). Free-tier limits: Workers Free 100,000 requests/day; Durable Objects (SQLite-backed, Free plan) 100,000 requests/day and 13,000 GB-s/day of duration (a 5-minute call is about 40 GB-s); Workers AI 10,000 neurons/day (about 200 minutes of Whisper audio); free AI answers about 50/day on OpenRouter's free tier, shared with the website, then the offline engine.

## Runbook
### Health checks
- `curl https://voiceless-phone.voiceless-in.workers.dev/health` (the Worker's `/health` shows which settings are present, never their values).
- `SMOKE_TOKEN=… node bin/smoke.mjs` against the live Worker: signed fake Twilio requests get replies, not 503.
- `npm test` passes.
- Send a WhatsApp/SMS or call the number and confirm the disclaimer greeting is spoken/shown first.

### Common failures and fixes
| Failure | Fix |
|---|---|
| `503` on webhook | `X-Twilio-Signature` missing or invalid; confirm `TWILIO_AUTH_TOKEN` is set with `wrangler secret put` |
| No WhatsApp replies | Meta webhook verify token mismatch; confirm `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `WA_TOKEN`, `WA_PHONE_NUMBER_ID` are set with `wrangler secret put` |
| Voice notes not transcribed | Workers AI free daily allowance exhausted (10,000 neurons/day, ~200 minutes of Whisper) |
| AI answers stop | OpenRouter free tier shared with the website (~50 free answers/day); falls back to the offline engine |
| Per-sender memory gone after restart | The conversation memory is in memory only (by design the number itself is never stored). The WhatsApp dedupe map and rate-limit timestamps do survive a restart, because they are stored in the sender Durable Object |

### Rollback
Revert `src/` and `wrangler.toml` to the previous commit and run `npx wrangler@latest deploy` again. Secrets persist across deploys because they are never in git.

> AI-built and AI-developed: mistakes are possible. This is not an official government service. Hindi and Kannada text is machine-drafted and needs a native-speaker review; scheme rules need a field check.
