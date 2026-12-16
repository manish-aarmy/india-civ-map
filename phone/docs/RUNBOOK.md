# WhatsApp Hardening Runbook (voiceless-phone Worker)

## Overview
The `voiceless-phone` Cloudflare Worker handles WhatsApp (Meta Cloud API) webhooks for voiceless.in. This branch hardens the WhatsApp channel: rate limiting, dedupe, privacy-safe logging, retry/backoff, and a `/health` endpoint. Free tiers only. **Not deployed to production.** `voiceless-phone` in production is unchanged.

## Prerequisites
- Node.js >= 20
- wrangler (`npm install -g wrangler@latest` or `npx wrangler@latest`)
- Worker secrets set: `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `TWILIO_AUTH_TOKEN` (Twilio routes), `HASH_KEY`

## Local development
```
cd phone
npm test            # node --test test/*.test.mjs — all tests must pass
```

## Deploy
```
cd phone
npx wrangler@latest deploy
```
If a folder permission error occurs, run from another folder:
```
npx wrangler@latest deploy --name voiceless-phone
```

## Verify deployment
After deploy, GET `https://<worker>/.health` and check:
- `wa_ready` is `true` (only when WA_TOKEN, WA_PHONE_NUMBER_ID, WA_VERIFY_TOKEN, WA_APP_SECRET are all set)
- `wa_signature_check` is `"enforced"`
- `limits` is `{ per_10_min: 15, per_day: 80 }`
- `graph_version` is `"v21.0"`
- `dedupe` is `"durable-object"`
- No secret values appear in the JSON output

## Rate limits (free tier)
- Per sender: 15 messages per 10 minutes, 80 per day
- Over-limit users get one localized `rateLimited` notice, then silence (if `quietAfterLimit`)
- Unsupported media types get a localized hint + menu
- Reactions and statuses are ignored

## Token rotation
1. Obtain new WA_TOKEN from Meta (free tier)
2. Set the Worker secret: `wrangler secret put WA_TOKEN`
3. Redeploy: `npx wrangler@latest deploy`
4. Verify `/health` shows `wa_ready: true`

## Swap test number for a real number
1. Update `WA_PHONE_NUMBER_ID` secret with the real number's ID
2. Redeploy
3. Verify `/health` shows `wa_phone_number_id_set: true`

## Incident steps
- **High error rate on /wa/webhook:** Check `/health` — if `wa_ready` is false, a secret is missing. Set missing secrets and redeploy.
- **429 from Meta Graph API:** The Worker retries with backoff (250ms, 750ms, Retry-After). No action needed unless persistent.
- **Token invalid (401 / code 190):** Rotate WA_TOKEN (see Token rotation).
- **Spam complaints:** Verify rate limits are working; check `wa_send_retry` and `wa_send_failed` logs.

## Meta free-tier limits
- Free test number: limited message volume
- No paid credits used
- Public chat uses OpenRouter :free only (not NIM) — see separate chat service

## Data retention
- Durable Object keeps only message ids and rate-limit timestamps, deleted 30 days after the last message (alarm overwrites on each write)
- Dedupe window: 24 hours (max 200 ids per sender)
- Logs contain only event, timestamp, and message id (+ status codes); no phone numbers, no message bodies, no tokens
- Workers Logs stay off; if ever turned on, retention must be 30 days or less

## Files changed
- `phone/src/wa.js` — parseWaPayload sender regex `/^\d{1,20}$/`, processWa answered/failed per-message counting, graph() retry/backoff
- `phone/src/log.js` — privacy-safe logging (maskPhone, scrub, log, memorySink)
- `phone/src/messaging.js` — SlidingLimit snapshot/restore, MessageSession snapshot/restore, unsupported/quietAfterLimit handling
- `phone/src/worker.js` — /wa/webhook route with quietAfterLimit, /msg/incoming null reply, SenderSession Durable Object with dedupe/deadline/persistence, /health new keys
- `phone/src/i18n.js` — new keys: unsupportedMedia, unsupportedAudio, unsupportedLocation, slowReply (hi/kn need native review)
- `phone/test/hardening.test.mjs` — new hardening tests
- `phone/test/wa-robust.test.mjs` — robust wa.js tests
