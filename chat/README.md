# ask-my-district: chat page and Worker

> **AI-built and AI-developed: mistakes are possible. This is not an official government service.**

## Purpose
The `chat/` page (`index.html`, `app.js`, `chat.css`) is the ask-my-district chat interface for voiceless.in, backed by the Cloudflare Worker `chat/worker` (name `ask-my-district`). Users ask about a district or scheme and get an answer. The Worker uses **only OpenRouter models ending in `:free`**, with Workers AI and an offline fallback. It includes a KV answer cache, anonymous stats in D1, rate limiting (10 requests per 60 seconds), and observability off — no request logs, so questions are never stored.

## Setup
### Prerequisites
- Node.js >= 20 and wrangler
- An OpenRouter API key (set with `wrangler secret put`, never committed)

### Install
No build step. `chat/` is static HTML/JS; `chat/worker/` is a Workers project. In this repo `chat/worker/wrangler.toml` is committed (it holds no secrets). `wrangler.toml.example` is the template for a fresh setup; don't overwrite a working `wrangler.toml` with it.

## Architecture
### Components
| Path | Role |
|---|---|
| `index.html`, `app.js`, `chat.css` | chat page UI |
| `worker/worker.js` | Worker entry: routing, OpenRouter `:free` models, Workers AI, offline fallback, KV cache, D1 stats, rate limiting |
| `worker/safety.js` | safety guards |
| `worker/stats-schema.sql` | D1 schema for anonymous stats |
| `worker/tools/weekly-review.mjs` | optional weekly review task |
| `worker/wrangler.toml` (+ `.example`) | Worker config: name `ask-my-district`, main `worker.js`, observability off |
| `eval/questions.json`, `eval/results-offline.json`, `eval/run_eval.mjs` | offline evaluation suite |

### Data flow
Browser `chat/` → Worker `ask-my-district` → rate limiter `RATE_LIMITER` (10 per 60 s) → KV cache `CACHE` → OpenRouter model ending in `:free` → Workers AI or offline fallback → answer cached → anonymous stat to D1 `STATS`; observability off throughout.

## Configuration
Names only, never values.

Secrets: `OPENROUTER_API_KEY` (required); optional `GROQ_API_KEY`, `BHASHINI_USER_ID`, `BHASHINI_API_KEY`. Set each with `npx wrangler@latest secret put <NAME>`; never committed.

Bindings (optional, create before uncommenting in `wrangler.toml`): `CACHE` → KV namespace `voiceless-answer-cache`; `STATS` → D1 database `voiceless-stats`; `AI` → Workers AI.

Observability: `[observability] enabled = false` — no request logs.

## Run locally
Open `chat/index.html` directly in a browser (static page). Run the offline evaluation:
```bash
cd chat/eval
node run_eval.mjs   # reads eval/questions.json; writes eval/results-offline.json
```
For local Worker development run `npx wrangler@latest dev` in `chat/worker/` (put local secrets in `chat/worker/.dev.vars`, which is never committed).

## Test
```bash
cd chat/eval
node run_eval.mjs   # eval/questions.json → eval/results-offline.json
```

## Deploy
Free tier only:
```bash
cd chat/worker
# fresh setup only: cp wrangler.toml.example wrangler.toml
npx wrangler@latest secret put OPENROUTER_API_KEY
# optionally: npx wrangler@latest secret put GROQ_API_KEY
# optionally: npx wrangler@latest secret put BHASHINI_USER_ID
# optionally: npx wrangler@latest secret put BHASHINI_API_KEY
npx wrangler@latest kv namespace create voiceless-answer-cache
npx wrangler@latest d1 create voiceless-stats
npx wrangler@latest d1 execute voiceless-stats --remote --file stats-schema.sql
npx wrangler@latest deploy
```
Deploy from `chat/worker/`. After creating the KV/D1 resources, uncomment the `[[kv_namespaces]]`, `[[d1_databases]]` and `[ai]` blocks in `wrangler.toml` before deploying. `wrangler.toml` contains no secret values; secrets go only through `wrangler secret put` and are never committed.

Free tier: KV cache and D1 are optional free-tier resources; OpenRouter `:free` models are free; Workers AI is free; rate limit is 10 requests per 60 seconds (`RATE_LIMITER`, namespace_id `1001`).

## Runbook
### Health checks
- `curl -H "Origin: https://voiceless.in" https://ask-my-district.voiceless-in.workers.dev/v1/health` reports the Worker's status and which settings are present (never their values).
- Open `chat/index.html`, send a question, and expect an answer (not an error).
- `node chat/eval/run_eval.mjs` completes and updates `eval/results-offline.json`.
- Confirm `[observability] enabled = false` so no question logs exist.

### Common failures and fixes
| Failure | Fix |
|---|---|
| No answer or model error | OpenRouter `:free` model unavailable or key missing; Workers AI or offline fallback serves the reply. Set `OPENROUTER_API_KEY` with `wrangler secret put` |
| Rate-limited (429) | `RATE_LIMITER` allows 10 requests per 60 seconds; wait a minute |
| Cache behaves as if empty | `CACHE` namespace not created or its `[[kv_namespaces]]` block still commented out in `wrangler.toml` |
| Stats not written | `voiceless-stats` D1 database not created or `stats-schema.sql` not applied |
| No logs available | Expected — observability is off by design; debug via the offline eval |

### Rollback
Revert `worker/worker.js` and `wrangler.toml` to the previous commit and run `npx wrangler@latest deploy`. KV/D1 data persists across redeploys.

> AI-built and AI-developed: mistakes are possible. This is not an official government service.
