# voiceless-visits (anonymous visit counter)

Free, cookie-free visit counter for https://voiceless.in and https://map.voiceless.in. **Not deployed.** Needs Manish's OK.

- `POST /hit` with body `{"p":"<page>"}` adds 1 to today's (IST) count for that page. Always answers 204.
- `GET /stats` returns public totals (all time, this month, last 30 days, per page).
- Page keys are a fixed list: `voiceless-home`, `map-home`, `map-voice-home`, `map-chat`, `map-other`. Anything else is ignored.
- Stored: only rows of (day, page, count) in one SQLite Durable Object. **Never** IP, user agent, referrer, cookies or any ID.
- Not counted: Do Not Track / Global Privacy Control, known bots and link previews, other origins, unknown pages.
- Daily rows older than 400 days are deleted.
- Honest limits: counts page views, not people; anyone can send fake hits (only a small inflation risk); Durable Object and Worker free-plan limits apply (100k requests/day).

Deploy (only after approval): `cd phone/visits && npx wrangler@latest deploy`, then set `endpoint` in `visits.js` on both sites.
Tests: `node --test phone/visits/test/*.test.mjs`.
