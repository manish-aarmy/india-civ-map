# Job 2: wire the hardening into the Worker. Plain ES modules (Cloudflare Workers Free + Node 20), no npm deps, tests with node:test.

Context: this is the `voiceless-phone` Worker (voiceless.in WhatsApp bot on Meta's Cloud API). Files in this folder are copies of the real ones:
src/worker.js, src/messaging.js, src/wa.js, src/log.js, src/i18n.js (read-only, new keys already added: unsupportedMedia, unsupportedAudio,
unsupportedLocation, slowReply, plus existing rateLimited, menu, fallback), test/helpers.mjs, test/wa.test.mjs, test/messaging.test.mjs (style examples only).
You may EDIT: src/worker.js, src/messaging.js, src/wa.js (only the two small fixes in section 0). You must WRITE: test/hardening.test.mjs.
Do NOT edit src/i18n.js, src/log.js, test/helpers.mjs, test/wa.test.mjs, test/messaging.test.mjs. Existing tests must keep passing unchanged.
Never print or log secrets or full phone numbers (use maskPhone / log from ./log.js). Tests use fake values only.

## 0. Two small fixes in src/wa.js
- parseWaPayload: the sender id check must be /^\d{1,20}$/ (existing tests use `from: '9'`), not {5,20}.
- processWa summary: `answered` counts incoming messages that got at least one part sent successfully (not parts); `failed` counts incoming messages where any send failed.

## 1. src/messaging.js
- `SlidingLimit`: add `snapshot()` (returns a copy of `hits`) and `restore(arr)` (keeps only finite numbers within the window).
- `MessageSession`: add `snapshot()` -> `{short: [...], day: [...]}` and `restore(snap)` (tolerates null/garbage).
- `handle(m, env)`: new optional inputs `m.unsupported` (string kind) and `m.quietAfterLimit` (bool).
  * Rate limit exceeded: first time return `s(lang0,'rateLimited')`; if `m.quietAfterLimit` and a notice was already sent since the limit was last OK, return `null` (silence, so we never spam someone who is over the limit). Reset the "notified" flag when both limiters accept a message again. Without quietAfterLimit behaviour is unchanged (always the notice).
  * `m.unsupported` set (and no text body): after the limiter takes a hit, language = `this.conv.lang || m.defaultLang || 'kn'` (do NOT use detectLang on empty text); key = 'unsupportedAudio' for kinds audio|voice, 'unsupportedLocation' for location, else 'unsupportedMedia'; reply = `this.wrap(s(lang,key) + '\n\n' + s(lang,'menu'), lang, '', max)`.
  * Everything else unchanged (existing tests rely on it). `handle` may now return null.

## 2. src/worker.js
a) /wa/webhook route: build the message for the Durable Object as `{id: m.id, body: m.text, maxReply: WA_MAX, defaultLang: 'kn', quietAfterLimit: true}`; for non-text kinds (`m.type` not text/button/interactive, or empty text with a non-text type) send `{id, body:'', unsupported: m.type, maxReply, defaultLang:'kn', quietAfterLimit:true}`. Pass `{fetchImpl: env.FETCH_IMPL, sleep: env.SLEEP_IMPL, errorText: s('kn','fallback'), now: env.NOW_MS ? Number(env.NOW_MS) : undefined}` as processWa's 4th argument (processWa uses Date.now() when `now` is undefined; check wa.js handles undefined via destructuring default). The `ask` callback returns `reply` which may be null. Replace the silent `.catch(() => {})` with one that logs `wa_pipeline_error` (error level, no details besides err.name).
   Status-only / malformed / non-JSON-object payloads still return 200 'ok' quickly. A JSON body that is not an object (e.g. `null`, `[]`, `5`) returns 200 too.
b) /msg/incoming (Twilio): if the reply is null return `xml('<Response/>')`.
c) `SenderSession` Durable Object:
   - constructor keeps `state` (may be `{}` or undefined in tests; use `state?.storage` and guard everything).
   - lazy `load()` once: from storage read keys `rl` (limiter snapshot) and `seen` (array of [id, ts]); prune entries older than 24 h; any storage error is swallowed (fail open).
   - `get()` creates MessageSession and calls `restore(rl)`; the session is still recreated after 2 h idle but the persisted `rl` is restored each time.
   - `/msg` handler order: (1) if `m.id` was already seen (Map id->ts, max 200 entries, 24 h) answer `{reply:null, duplicate:true}` WITHOUT consuming rate-limit budget; otherwise record it; (2) run `sess.handle(m, env)` raced against a deadline `Number(env.REPLY_DEADLINE_MS) || 25000` ms: on deadline return `{reply: s(lang,'slowReply')}` (lang = sess.conv.lang || 'kn'), log `wa_reply_deadline` (warn); on exception reply with `s(lang,'fallback')` (as now) and log `wa_handle_error` (error, name only); (3) after handling, persist `{rl: sess.snapshot(), seen: [...]}` with storage.put (swallow errors). Only message ids and timestamps are stored: never message text or the phone number (the DO name is a keyed hash).
   - clear the deadline timer when handle finishes (no leaked timers).
d) `/health` stays secret-free (booleans/numbers/strings that are not secret only). Add: `wa_ready` (true only when WA_TOKEN, WA_PHONE_NUMBER_ID, WA_VERIFY_TOKEN and WA_APP_SECRET are all set), `limits: {per_10_min, per_day}` from MSG_LIMITS, `graph_version: 'v21.0'`, `dedupe: 'durable-object'`. Keep all existing keys with the same values.
e) Never log secrets, message text or full numbers anywhere.

## 3. test/hardening.test.mjs (use makeEnv from ./helpers.mjs; copy the `waEnv/post/run` helper style from wa.test.mjs; sign with node:crypto createHmac and a fake app secret; call `_resetSeen()` from ../src/wa.js between tests; set `SLEEP_IMPL: async()=>{}` in env so retries do not wait)
Cover with real assertions:
 1. Per-sender rate limit: sender sends 16 messages quickly -> the 16th gets the localized rateLimited text (Kannada by default; Hindi when the user wrote in Devanagari; English when English), the 17th and later get NO outgoing message (quiet), a different sender is unaffected, and the Twilio path (/msg/incoming, no quietAfterLimit) still replies with the notice every time.
 2. Rate-limit state survives a Durable Object restart: build a fake `state.storage` (Map-backed get/put), create SenderSession, exhaust the limit, create a NEW SenderSession with the same storage, next message is limited.
 3. Duplicate delivery: same message id delivered twice, including through two different isolates simulated by calling `_resetSeen()` between deliveries, is answered once and the duplicate does not consume rate-limit budget (send 15 distinct messages each delivered twice -> all 15 answered, 16th limited).
 4. Unsupported types: image, audio, voice-like audio, location, sticker, document, video, contacts => exactly one reply each containing the menu ("1." line) and a localized hint (kn script by default); a `reaction` gets no reply; `unsupported` type gets the media reply; a status-only payload makes zero Graph calls.
 5. Malformed payloads: bodies `null`, `[]`, `5`, `"x"`, `{}`, `{object:'whatsapp_business_account'}`, `entry` as object, messages as string -> all 200 and zero Graph calls; invalid JSON -> 400; bad signature -> 403 with no Graph calls; body > 256 KB -> 413.
 6. Graph failures: first send returns 500 then 200 -> exactly 2 send attempts and user gets the reply once; permanent 401 -> no retry, Worker still answers 200; markRead failing does not stop the reply.
 7. LLM slow: env.REPLY_DEADLINE_MS='30' and a fake llm path that never resolves (stub via env.ASK = {fetch: () => new Promise(()=>{})}, USE_LLM='1') with a question that goes to the LLM (e.g. "how many hospitals are in my district") -> the user gets the localized slowReply text within ~1 s and the test completes (no hanging timers).
 8. Privacy: capture logs with setLogSink(memorySink().sink); run a full conversation including a failure; assert the captured text contains neither the full sender number, nor WA_TOKEN, nor WA_APP_SECRET, nor any message body text sent by the user.
 9. /health: contains the new keys, `wa_ready` true/false correctly, and JSON.stringify(health) contains none of the env secret values.
Also run: `node --test test/*.test.mjs` must show all previous tests passing. If you can run node in your sandbox, do so; the real civic-tools data is not available in your sandbox so tests that need it can only be verified later - write them carefully anyway.
