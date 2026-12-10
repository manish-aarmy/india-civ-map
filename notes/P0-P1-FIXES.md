# P0/P1 launch fixes (branch `p0-p1-fixes`, 10 Dec 2026, IST)

> AI-built and AI-developed: mistakes are possible. Not an official Government of India website.

| Item | What it does | Where |
|---|---|---|
| P0-5 share previews | `og:*`, `twitter:card` (summary_large_image), canonical `https://voiceless.in/`, exactly one `<h1>`; a 1200×630 share card drawn from code (the home's pin-with-a-V icon, "My District, voiceless.in", one line each in Kannada, Hindi, English, plus the AI-built / not-official line); `robots.txt` + `sitemap.xml`; a **Share on WhatsApp** button on every answer (`https://wa.me/?text=` with the answer's visible text, cut to ~300 characters, the AI notice and a `https://voiceless.in/?tile=…&d=…` link; never the person's question). | `home/index.html`, `home/og-card.png` (`home/tools/make_og_card.py`), `home/robots.txt`, `home/sitemap.xml`, `home/app.js` |
| P1-6 | The "Call the helpline" tile (no number yet) is hidden (`hidden` attribute; code kept for when a number exists). | `home/index.html` |
| P1-9 | The top notice is one line (in the chosen language) with a **More** button; More opens the long notice, the English "Not an official Government of India product" line and About / Contact. New one-line "what this is for" as the page's only `<h1>`. | `home/index.html`, `home/app.js`, `home/home.css` |
| P1-10 | `404.html` in the site's style, self-contained (GitHub Pages serves it for any missing path), en + kn + hi, AI-built / not-official notice, 112. | `home/404.html` |
| P1-13 + P1-1 | 👍 / 👎 under every answer. Anonymous counts: visit (once per tab session), question (+ "not answered"), tile, thumbs, with the interface language and a **fixed topic label** chosen on the phone by `home/topics.js` (keyword rules, en/hi/kn). No cookies, no IDs, no question text, no district, no IP stored. Off in "Offline only" mode and with Do Not Track / Global Privacy Control. The Worker accepts only known labels and adds 1 to a daily counter in D1. `GET /v1/stats` returns public totals (CORS `*`). Weekly review: `node chat/worker/tools/weekly-review.mjs` (top unanswered topics as counts). Privacy page updated to say exactly this. | `home/topics.js`, `home/app.js`, `chat/worker/worker.js`, `chat/worker/stats-schema.sql`, `chat/worker/tools/weekly-review.mjs`, `home/privacy.html` |
| P1-4 | Answer cache in Workers KV: key = SHA-256 of the conversation with user text normalised (lower case, spaces, end punctuation) + tool names; the system prompt carries the language and chosen district, so the key is "question + district + language". TTL 3 days. Not cached: any conversation with a 6+ digit number, an Aadhaar-like number or an email; safety/emergency/bounded answers (they are fixed text answered before the cache and any model). Fallback after the OpenRouter `:free` chain (and Groq if set): Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` (function calling, zero data retention per Cloudflare), converted to the OpenAI response shape; if that fails too, 429 → the page answers offline. | `chat/worker/worker.js`, `chat/worker/wrangler.toml` |
| "My district" bug | With a district chosen, AI requests now carry it in the system prompt ("SELECTED DISTRICT … district code 487 … use it for 'my district'"); also fixed the offline engine reading Hindi "दर" (rate) as the district Dhar. Eval cases q23–q25 (en/hi/kn) check both the offline answer and that the AI request carries the district. | `civic-tools/src/llm.js`, `civic-tools/src/agent.js`, `civic-tools/src/offline.js`, `chat/eval/` |

| Laptop layout | At 960 px and wider (so also 1280 px at 125% zoom): page up to 1180 px wide and centred, two columns (district, mic, ask box and answers on the left; topic tiles and Emergency on the right, sticky), smaller mic, horizontal tiles; mic, ask box, all topics and Emergency fit above the fold at 1366×768 at 100% and 125%. Phones unchanged (wrappers use `display: contents` below 960 px). CI: `tests/desktop_check.py`. | `home/index.html`, `home/home.css`, `tests/desktop_check.py` |

## Free-tier limits used (Cloudflare account of manish@assistarmy.in, Workers Free plan)

- **Workers KV** `voiceless-answer-cache` (id `43bd557b11e44d5583076c8afbe52445`): 100,000 reads/day, 1,000 writes/day, 1 GB. One read per AI call, one write per fresh AI answer (OpenRouter free is ~50/day anyway). Past 1,000 writes the answer is just not cached.
- **D1** `voiceless-stats` (id `9c77e270-501a-4923-b7e6-094ea00edbc7`): 5 M rows read/day, 100,000 rows written/day, 5 GB. 1–6 row writes per event, so roughly 15,000+ events a day before writes fail (counts then stop for the day; nothing breaks for users).
- **Workers AI**: 10,000 Neurons/day free. Gemma 4 26B costs 9,091 Neurons per M input tokens and 27,273 per M output tokens, so about 40–50 Neurons per tool-calling round (~4k tokens in), roughly 200 rounds or ~70 questions a day. On Workers Free it errors past the allowance; it never bills.
- **Workers requests**: 100,000/day free (chat + events + stats share it).
- Nothing here needs a paid plan.

## Machine-drafted strings

New UI strings (`noticeTop` (shorter top-bar notice; kn, ta, ml, pa and en reworded to fit one line at 390 px), `purpose`, `noticeMore`, `shareWA`, `shareFrom`, `helpful`, `thumbUp`, `thumbDown`, `thanks`) in hi, kn, bn, mr, te, ta, gu, ml, pa; the kn/hi lines on the share card and in `404.html`; the Hindi privacy line about counts: **machine-drafted** (Gemini 3.5 Flash via the free API key, 10 Dec 2026; Marathi punctuation fixed by hand) and need a native-speaker review, Kannada and Hindi first (Bengaluru pilot).

## HTTPS (P0-1)

`gh api repos/manish-aarmy/voiceless-home/pages`: no `https_certificate` yet, `https_enforced: false` (checked 10 Dec 2026, ~11:50 PM IST). Not re-triggered. When it is issued: enable Enforce HTTPS, then remove `http://voiceless.in` and `http://www.voiceless.in` from `ALLOWED_ORIGINS` in `chat/worker/worker.js` and redeploy. `og:image`/`og:url` already use absolute https URLs (crawlers need them); until the certificate exists, those https URLs will not load for crawlers, so previews may show without the image.

## Deploy

Worker: from `chat/worker/` (wrangler bundles `../../home/topics.js`): `npx wrangler deploy`. Secrets unchanged. Re-create the D1 table with `npx wrangler d1 execute voiceless-stats --remote --file stats-schema.sql`.
Performance: safety.js and guards.js built one Unicode-boundary lookbehind per word, which cost ~400 ms of main-thread time on a throttled phone at load; now one pair per word list (same matches). Lighthouse mobile performance went from ~80 to 93–98 locally.

Site: `python3 home/tools/export_standalone.py <out> --proxy https://ask-my-district.voiceless-in.workers.dev/v1`, then publish to `manish-aarmy/voiceless-home`.
