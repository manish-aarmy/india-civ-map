# Job 1: harden the WhatsApp (Meta Cloud API) helper modules. Plain ES modules for Cloudflare Workers + Node 20. No npm deps.

Files: `src/wa.js` (exists; improve it), `src/log.js` (NEW), tests `test/log.test.mjs` and `test/wa-robust.test.mjs` (NEW, node:test + node:assert/strict).
Do NOT touch `test/wa.test.mjs` (only read it for style). Keep every existing export of src/wa.js working with the same behaviour
(waSignature, validWaSignature, safeEqual, verifyHandshake, parseWaPayload, firstTime, _resetSeen, sendText, markRead, processWa, WA_MAX, MAX_BODY, GRAPH).
Never log or print secrets; tests use fake values like 'test_wa_token_not_real'.

## 1. src/log.js  (privacy-safe logging)
- `maskPhone(v)`: string|number -> digits only; if fewer than 6 digits return '***'; else keep first 2 and last 2 digits, replace the middle with '*' (same length). e.g. '919900752200' -> '91********00'. null/undefined -> ''.
- `scrub(str)`: returns the string with (a) every run of 7+ digits (optionally with a leading + and inner spaces/dashes, e.g. '+91 99007 52200') replaced by maskPhone of its digits, (b) 'Bearer <anything non-space>' -> 'Bearer [redacted]', (c) 'sha256=<hex>' -> 'sha256=[redacted]', (d) Meta tokens matching /EA[A-Za-z0-9]{20,}/ -> '[redacted]'.
- `log(event, fields = {}, level = 'info')`: writes ONE line of JSON `{t: ISO time, level, event, ...safeFields}` to the sink. Field rules: keys named from, to, wa_id, phone, number -> maskPhone; keys named body, text, token, secret, authorization, message, caption -> '[redacted]'; other string values -> scrub() and cut to 200 chars; numbers/booleans kept; null/undefined dropped; objects/arrays -> JSON.stringify then scrub, cut to 200 chars. Never throws (wrap in try/catch).
- `setLogSink(fn|null)`: fn(level, line). Default sink: console.error for level 'error', console.warn for 'warn', else console.log. `setLogSink(null)` restores the default.
- `memorySink()` helper for tests: returns `{lines: [], sink}`.

## 2. src/wa.js changes
a) `parseWaPayload(payload)` must never throw on ANY input (null, number, string, array, entry/changes/messages that are objects or strings instead of arrays, null items, huge ids). Use Array.isArray guards. Keep returning `[{id, from, type, text}]` and ADD `ts` (number of seconds from m.timestamp if it parses to a finite positive number, else 0). Drop messages whose `from` is not /^\d{5,20}$/ or whose id is longer than 200 chars. Cap text at 4096 chars. Keep the existing handling of text/button/interactive.
b) A shared `graph()` helper with retry:
   - options object `{fetchImpl, sleep, retries, timeoutMs}`; defaults: global fetch, setTimeout-based sleep, retries=2 (so up to 3 attempts), timeoutMs=8000 (use AbortSignal.timeout when available and no fetchImpl override is needed; always pass `signal` in init).
   - Retry only on: network error/timeout (fetch throws), HTTP 429, HTTP 500/502/503/504. Wait `250ms * 3^attempt` (250, 750), but if the response has a numeric `retry-after` header (seconds) use min(that*1000, 5000). Never retry other 4xx.
   - Reads the error body safely: if JSON `{error:{code, error_subcode, type}}` keep only numeric `code`. HTTP 401, or code 190 (invalid/expired token) => result `permanent: true, tokenInvalid: true` and log level 'error' event 'wa_token_invalid' (no token value in logs). Code 131030 (recipient not in allowed list) => permanent, event 'wa_recipient_not_allowed'. Other 4xx => permanent.
   - Returns `{ok, status, attempts, code?, permanent?, tokenInvalid?, skipped?}`. If WA_TOKEN or WA_PHONE_NUMBER_ID is missing return `{ok:false, skipped:true, attempts:0}` and make no fetch call.
   - Backwards compatible: `sendText(env, to, body, fetchImpl)` and `markRead(env, id, fetchImpl)` must still accept a plain function as 4th/3rd arg (treat a function as `{fetchImpl}`); an object is the options.
   - sendText truncates to 4096 chars as before. Log events (use ./log.js): 'wa_send_ok' (info; fields to masked, attempts), 'wa_send_retry' (warn; status, attempt), 'wa_send_failed' (error; status, code, attempts). Never log the message body or token.
c) `processWa(payload, env, ask, opts)`: `opts` is a plain function (old fetchImpl) or `{fetchImpl, sleep, retries, now, errorText}`. For each parsed message:
   - skip silently (log 'wa_skip' with reason) when: type is 'reaction' or 'system'; the id was seen (`firstTime` false: reason 'duplicate'); the message is stale: `ts>0` and `now/1000 - ts > maxAge` where maxAge = Number(env.WA_MAX_AGE_SEC) or 3600 (reason 'stale').
   - markRead is best-effort: its failure never stops the reply.
   - Each message is wrapped in its own try/catch so one bad message never blocks the others in the same payload.
   - `ask(m)` returns a string, an array of strings, or null/'' (null/'' = send nothing). If `ask` throws, send `opts.errorText` if provided (else nothing) and log 'wa_ask_failed' (error, no content).
   - Send parts sequentially; if a part fails with `permanent: true`, stop sending the remaining parts of that message.
   - Log 'wa_in' (info; from masked, type, no text) per accepted message.
   - Returns a summary `{received, answered, skipped, failed}` (numbers).
d) Keep `firstTime` as the cheap per-isolate prefilter.

## 3. Tests (node:test)
test/log.test.mjs: maskPhone cases; scrub of phone numbers in 3 formats, Bearer, sha256=, EA token; log() masks keys, redacts body/token, truncates, never throws on circular objects; sink swap; output is valid single-line JSON.
test/wa-robust.test.mjs (import from '../src/wa.js' and '../src/log.js'; use a fake fetchImpl and `sleep: async () => {}` and record sleeps to prove backoff 250/750 and Retry-After handling):
 - parseWaPayload never throws on a list of ~15 hostile inputs; returns [] for them; `entry` as object; messages as string; bad `from`; long id.
 - graph retry: 500,500,200 => ok attempts 3; 429 with retry-after 2 => sleeps 2000; 400 => no retry; 401 => permanent+tokenInvalid; code 190 body; fetch throwing twice then ok; all fail => ok false attempts 3; missing token => skipped and fetch not called; timeout abort handled.
 - processWa: reaction ignored; status-only payload makes no calls; stale message ignored; duplicate id answered once; one message throwing in ask doesn't block the next; errorText sent when ask throws; multi-part reply stops after permanent failure; markRead failure doesn't block reply; summary counts; logs never contain the sender's full number, the token, or the body (capture via memorySink and assert on the joined text).
Write tests that really assert behaviour; no placeholder tests.
