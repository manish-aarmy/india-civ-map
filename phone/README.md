# voiceless-phone: WhatsApp and phone line for voiceless.in

> **AI-built and may have mistakes. Not an official government service.** Every first reply and every call greeting says so.

WhatsApp (main channel) and a Twilio ConversationRelay voice line that give the same answers as the website, for the
**Bengaluru Urban pilot**, in **Kannada, Hindi and English** (replies follow the user's language; strings are keyed by
language code in `src/i18n.js`, so more languages can be added).

- **Three pilot schemes**: ration card, PM-Kisan, old-age pension, from the **shared eligibility rules** (the same
  `data/eligibility/schemes.json` + `eligibility.js` as the website checker, vendored in `src/schemes/eligibility/`):
  overview with warnings first (e.g. *new ration card applications are currently suspended*), documents, where to apply,
  benefit, sources, and a **question-by-question eligibility check** on WhatsApp (reply numbers; answers kept in memory
  only until the result). `createSchemeModule(data)` takes any rules file of that format.
- **Emergencies first, deterministic**: 112, 181, 1098, 108, 14416, 14567, 1930 (`src/safety.js`), before any data or AI.
- **Everything else** goes to the website's engine (`civic-tools` ChatAgent: same guards, data and free-model Worker
  `ask-my-district`), or gets a polite out-of-scope reply.
- **Privacy**: no call recording, no logs (observability off). Per-sender memory (language, last scheme, district) lives in a
  Durable Object's memory, named by a keyed hash of the number, never the number itself. The WhatsApp sender Durable Object also
  keeps the recent message ids (up to 200, 24 hours) and the rate-limit timestamps, so dedupe and the send limits survive a
  restart. No message text and no phone number are stored.
- **Signatures**: `X-Twilio-Signature` checked on every webhook and on the WebSocket handshake. No token, no service (503).

```
WhatsApp/SMS ─▶ Twilio ─POST /msg/incoming──▶ Worker (signature) ─▶ SenderSession DO (memory, rate limit)
Phone call   ─▶ Twilio ─POST /voice/incoming─▶ TwiML <ConversationRelay> ─wss /voice/ws─▶ CallSession DO
                                     both ─▶ brain.js: safety ▸ language ▸ menu ▸ schemes ▸ civic-tools engine ▸ fallback
                                                         (voice notes: Workers AI Whisper, free allowance)
```

| Path | |
|---|---|
| `src/worker.js` | routes, signature check, Durable Objects |
| `src/brain.js` | the one answer path for calls and messages |
| `src/safety.js` | helplines (adapter; to be pointed at the shared `civic-tools/src/safety.js` once it's merged) |
| `src/schemes/` | scheme module over the vendored shared rules (`eligibility/VENDORED.md` says how to refresh) |
| `src/voice.js` / `src/messaging.js` | call flow / WhatsApp session |
| `src/i18n.js` | strings per language code, voices, language detection |
| `src/wa.js` | Meta WhatsApp Cloud API: webhook handshake, `X-Hub-Signature-256`, payload parsing, Graph send |
| `docs/META-WHATSAPP-SETUP.md` | free WhatsApp test number on Meta (Twilio's sandbox webhook needs a paid upgrade) |
| `docs/TWILIO-SETUP.md` | exact console steps, free-tier limits, production costs |
| `docs/DEMO-SCRIPT.md` | 2-minute hackathon demo |

```bash
npm test                      # 59 tests, no network
npx wrangler@latest deploy    # Workers Free plan
SMOKE_TOKEN=… node bin/smoke.mjs   # signed fake Twilio requests against the live Worker
```

Free-tier limits: Workers Free 100,000 requests/day; Durable Objects (SQLite-backed, Free plan) 100,000 requests/day and
13,000 GB-s/day of duration (a 5-minute call is about 40 GB-s); Workers AI 10,000 neurons/day (about 200 minutes of
Whisper audio); free AI answers about 50/day on OpenRouter's free tier, shared with the website, then the offline engine.
Hindi and Kannada text is machine-drafted and needs a native-speaker review; scheme rules need a field check.
