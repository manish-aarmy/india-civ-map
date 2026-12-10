# Voiceless home: voice-first homepage for voiceless.in

*Branch `voice-home` (from `chatbot-prototype`). Written 10 Dec 2026 (IST). Nothing here is deployed; DNS, the live voiceless.in (Lovable) site, map.voiceless.in and any keys were not touched.*

> AI-built and AI-developed: mistakes are possible. Not an official Government of India website.

## 1. Who it is for

An ordinary citizen on a cheap Android phone with a patchy network, who may not read well. So:
- one huge mic button ("Tap and speak" / "दबाइए और बोलिए"); answers are read aloud automatically, with "Hear again" and "Stop";
- eight picture tiles with one or two words each: My MP / MLA, District office, Police / Emergency, Hospital, Ration, Pension, Complaint, Map; plus "Call the helpline" (placeholder, no number) and a red "Emergency? Call 112";
- 20 px base text, 52–60 px touch targets, light high-contrast theme (readable in sunlight), one column, everything reachable by the thumb;
- no sign-in, no cookies, no analytics, no web fonts; first load about 70 KB gzipped of code (page + shared civic-tools) plus the 29 KB gzipped district index; works offline after the first visit (service worker).

## 2. Languages

| Language | Picker label | Interface + tiles | Tile answers | Chat answers (offline engine) | Chat answers (AI engine) |
|---|---|---|---|---|---|
| Hindi | हिन्दी | yes | yes | yes (indicator names now in Hindi too) | yes |
| English | English | yes | yes | yes | yes |
| Bengali, Marathi, Tamil, Telugu | বাংলা, मराठी, தமிழ், తెలుగు | yes | English (marked on screen) | yes (from `civic-tools/src/i18n.js`) | yes |
| Gujarati, Kannada, Malayalam, Punjabi | ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ | yes | English (marked) | English (marked) | asked to reply in the language |

- The default is suggested from the browser's languages (`navigator.languages`) and shown first with a star; the choice is saved on the phone.
- **Every non-English string is machine-drafted and needs a native-speaker review before launch** (already a roadmap line item).
- Adding a language: one line in `home/langs.js` and one `home/strings/<code>.js`; any missing key falls back to English. Next candidates: Odia (ଓଡ଼ିଆ), Assamese (অসমীয়া), Urdu (اردو; needs right-to-left layout).

## 3. Voice (free only)

| | First choice | Fallback | Last resort |
|---|---|---|---|
| Speech to text | Browser `SpeechRecognition` with the Indian locale (`hi-IN`, `bn-IN`, `ta-IN`, `te-IN`, `mr-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `pa-IN`, `en-IN`). Works in Chrome, Edge and Samsung Internet on Android; audio goes to the browser maker's speech service. | Bhashini ASR through the Worker (`/v1/stt`), only if `voice-proxy` is set. Records up to 7 s, converts to 16 kHz WAV on the phone. | The mic explains that voice typing doesn't work in this browser; tiles and typing still work (Firefox, some WebViews). |
| Text to speech | The phone's own voice for the language (`speechSynthesis`), long answers split into sentences so Android doesn't cut them off. | Bhashini TTS through the Worker (`/v1/tts`), only if configured. | The answer stays on screen with a note on how to add a voice in phone settings. |

- When a tile answer falls back to English, it is read with the `en-IN` voice, not the local one.
- **Not tested on a real phone.** Which voices exist depends on the phone (Google's speech services usually ship Hindi, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam and Indian English; Punjabi varies). The browser tests use a scripted fake voice.
- **Bhashini code is untested against the live API**: it needs Bhashini (ULCA) PoC credentials, and Bhashini is free for proof-of-concept use only; production needs their paid plan or AI4Bharat's open models (IndicConformer ASR, Indic Parler-TTS) on our own server.

## 4. Chat and answer engines

`Settings → Answer engine`:
1. **Automatic** (default): the Worker proxy if `<meta name="chat-proxy">` is set, else the offline engine.
2. **Offline only**: rule engine over the site's JSON; no AI, no network beyond the site.
3. **My own free AI key**: OpenRouter (only `:free` model ids are allowed, so a key is never charged by this page), Groq or Gemini; key in `sessionStorage` only.

The Worker (`chat/worker/worker.js`) tries `google/gemma-4-31b-it:free` → `google/gemma-4-26b-a4b-it:free` → `nvidia/nemotron-3.5-super-vl:free` on OpenRouter (env `OPENROUTER_API_KEY`), then Groq (`GROQ_API_KEY`). With no key, or when every free quota is used up (OpenRouter free is about 50 requests a day per account), it returns 429 and the page shows the offline answer with a note. A number in an AI answer that isn't in the tool data throws the AI answer away (existing grounding check). The free model list was read from OpenRouter's public model list on 10 Dec 2026; free models come and go, so the Worker skips 404/402 and moves on.

## 5. Map and district

- "Find my district": the phone's location is checked against simplified Survey of India district outlines (`home/district-shapes.json`, 108 KB gzipped, loaded only when asked) **on the phone**; the person confirms ("Is your district Patna?"). Or pick State → district.
- The district is saved on the phone, used as context for every chat and voice question and tile, added to the full-chat link (`/chat/?d=487`, also added to `chat/app.js`) and to the map link (`/d/487/` → the map opens on that district).

## 6. Rules kept

- Government data only; every tile and chat answer shows its source and year/check date.
- Refuses rather than guesses (offline engine's not-in-data list, grounding check, blocked topics).
- Office-level contacts only: the MP tile shows **Lok Sabha constituency names** and links to sansad.in and the ECI voter search; it never shows MP/MLA/officer names, phones or emails (unit test checks every name in `data/contact/`).
- No caste, religion, crime or affidavit data (refused in Hindi and English; tested).
- Phone numbers shown: only the national helplines 112, 1930, 1098, 181, each cited (MHA ERSS, I4C/cybercrime.gov.in, Ministry of WCD). The helpline tile says plainly there is no number yet.
- AI-built / may have mistakes / not an official website: in the sticky header (in the chosen language plus English), under every answer and in the footer.

## 7. Tests

| Test | Result (10 Dec 2026, box) |
|---|---|
| `node chat/eval/run_eval.mjs` | 22/22 |
| `node --test tests/home_unit.test.mjs` (languages, tiles, engine fallback, Worker, rate limit, privacy labels, voice helpers, geolocation) | 12/12 |
| `python tests/home_check.py` (phone 390 + desktop; Hindi/English/Tamil; switching; tiles; voice; geolocation; proxy 429 → offline; no-voice phone) | 37/37 |
| `python tests/chat_check.py` | 56/56 |
| `python tests/a11y_check.py` (axe, now includes two home views) | 0 violations |
| `python tests/static_check.py` | pass |
| civic-tools MCP test | pass |

## Current state (10 Dec 2026, IST)

- **Live:** voiceless.in is served from the public repo `manish-aarmy/voiceless-home` (GitHub Pages, free). DNS switched at 9:54 PM IST; HTTPS certificate **not issued yet** as of 10 Dec 2026, 11:50 PM IST (`gh api repos/manish-aarmy/voiceless-home/pages` shows no `https_certificate`, `https_enforced: false`); Enforce HTTPS is switched on, and the plain-http Worker origins removed, once it exists. `map.voiceless.in` is unchanged (this repo's Pages).
- **Merged:** PR #1 (voice home) and PR #2 (stand-alone bundle). Published build: `voiceless-home` commit `b91adf2`.
- **AI chat:** Cloudflare Worker `ask-my-district` on the free workers.dev plan: `https://ask-my-district.voiceless-in.workers.dev/v1` (source: `chat/worker/`, config `chat/worker/wrangler.toml`). The OpenRouter key is a Worker secret only (never in the repo or the page). Only OpenRouter `:free` models are allowed (anything else gets 400 `model_not_allowed`); chain: `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `nvidia/nemotron-3.5-super-vl:free`. CORS only for voiceless.in, www.voiceless.in, map.voiceless.in and local test origins. Rate limits: Cloudflare limiter (10 a minute per IP) plus an in-memory limit (12 a minute per IP). Workers Logs are off. Free OpenRouter quota is about 50 requests a day, so the offline engine answers when it runs out. `--voice-proxy` is set to the same Worker; Bhashini keys are not set, so it answers 501 and the phone's own voice is used.
- **Privacy page:** `home/privacy.html` (English and a short Hindi section), linked in the footer with a label translated into all ten interface languages. It describes what the code does: language, district code, AI mode and read-aloud choice in local storage; own AI key in sessionStorage only; location used on the phone only; speech recognition by the browser maker's service; optional AI and Bhashini voice via the Worker.
- **Icons:** the home has its own icon set (`home/icons/`: map pin with a V, green and saffron), linked with `?v=2` so browsers drop a cached favicon, and also placed at the site root (`/favicon.ico`, `/apple-touch-icon.png`). No Lovable file, script, badge or meta tag exists in the published build or in map.voiceless.in. A Lovable favicon seen in a browser tab is an old cached copy from before the DNS switch.
- **Redeploy the Worker:** copy `chat/worker/worker.js` and `wrangler.toml` to an empty folder with a `package.json`, `npx wrangler@latest deploy`. Re-set the secret only if the OpenRouter key changes: `printf %s "$OPENROUTER_API_KEY" | npx wrangler@latest secret put OPENROUTER_API_KEY`.
- **Open:** native-speaker review of all non-English text (including the privacy link labels and the Hindi privacy section); real-device voice test; Bhashini not configured; free-model prompts may be kept by the model provider (stated on the privacy page, to be reviewed by Manish).

## 8. Go live (the steps below were followed; kept for reference)

1. **Merge** `chatbot-prototype` and then `voice-home` into `main` (GitHub Pages then serves `civic-tools/`, `api/`, `data/` at map.voiceless.in, with `Access-Control-Allow-Origin: *`, which voiceless.in needs). Until then, the home works only inside this repo at `/home/`.
2. **Build the site folder**: `python3 home/tools/export_standalone.py ../voiceless-home-site` (adds `CNAME` = voiceless.in, points data and map links at https://map.voiceless.in). Add `--proxy https://<worker>.workers.dev/v1` after step 4.
3. **Host it (free)**: a new public repo, e.g. `manish-aarmy/voiceless-home`; push the folder; Settings → Pages → Deploy from branch `main` / root; Custom domain `voiceless.in`. (A GitHub Pages site can have only one custom domain, and `india-civ-map` already uses map.voiceless.in, so it must be a second repo. Uploading the folder to Hostinger hosting's `public_html` also works.)
4. **AI keys (optional, free)**: a free Cloudflare account; in `chat/worker/`: copy `wrangler.toml.example` to `wrangler.toml`, then `npx wrangler@latest secret put OPENROUTER_API_KEY` (create the key with a **$0 credit limit**), optionally `GROQ_API_KEY`, then `npx wrangler@latest deploy`. Put the Worker URL + `/v1` into `<meta name="chat-proxy">` (rebuild step 2). Optional voice: `BHASHINI_USER_ID`, `BHASHINI_API_KEY` secrets and `<meta name="voice-proxy">`.
5. **DNS at Hostinger** (hPanel → Domains → voiceless.in → DNS / Nameservers), only when ready to replace the Lovable site:
   - delete the existing `A`/`ALIAS` records for `@` and the `CNAME` for `www` that point to Lovable (keep the `map` CNAME, MX/TXT mail records untouched);
   - add `A @ 185.199.108.153`, `A @ 185.199.109.153`, `A @ 185.199.110.153`, `A @ 185.199.111.153`;
   - optional `AAAA @ 2606:50c0:8000::153`, `…8001::153`, `…8002::153`, `…8003::153`;
   - add `CNAME www manish-aarmy.github.io`;
   - in GitHub: verify the domain (Settings → Pages → Verified domains) and tick "Enforce HTTPS" once the certificate is issued.
6. Check on a real low-end Android phone (Chrome): mic in Hindi, voice output, location prompt, offline reload.

## 9. Known gaps

- Real-device voice testing not done; Bhashini path untested (no credentials).
- Translations machine-drafted (all non-English); tile answer details only in Hindi and English; indicator names in offline answers only in Hindi.
- District names spoken in Tamil/Telugu/Bengali/Gujarati/Malayalam/Punjabi script are not matched yet (the resolver knows Latin, Devanagari, Kannada); picking the district once avoids the problem because it becomes the context.
- State names and data labels stay in English in the pickers and sources.
- No MLA data: the tile sends people to the State Assembly website and the ECI voter search.
- The free OpenRouter quota (about 50/day) is small for a public homepage; the offline engine carries most traffic.
- `home-mockup/` (the earlier static mockup) is superseded by `home/` and can be deleted after review.

## 10. Launch blockers fixed (10 Dec 2026, branch `launch-blockers`)

- **Safety layer (deterministic, no model):** `civic-tools/src/safety.js` (copy in `chat/worker/safety.js`, kept identical by a test). Runs before any AI, statistics or district matching, in the chat agent (offline and AI mode), in the offline engine and in the Worker (before any provider call).
  - Women in distress / domestic violence: **181** + 112. Child at risk: **1098** + 112. Medical emergency: **108** + 112. Self-harm: **Tele-MANAS 14416** + 112. Senior citizens: **Elderline 14567** + 112. Cyber fraud: **1930**. General emergency: 112.
  - Covered in all 10 interface languages plus Hinglish/romanised Hindi. Tap-to-call buttons (red, large), spoken aloud with the answer, official source under each.
  - Official sources checked 10 Dec 2026: 112 https://112.gov.in/ ; 181 https://www.wcd.gov.in/offerings/women--helpline--scheme ; 1098 https://wcd.gov.in/child/child-helpline ; 108 https://nhm.gov.in/index1.php?lang=1&level=2&lid=189&sublinkid=1217 ; 14416 https://www.dghs.mohfw.gov.in/national-mental-health-programme.php ; 14567 https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314163 ; 1930 https://cybercrime.gov.in/ .
- **Bounded fallback:** "Who should I vote for?" -> "I can't tell anyone who to vote for" + ECI voter services (https://voters.eci.gov.in/). Prompt injection -> "I can't help with that. I can help with …". Questions with no metric, no known topic and no district named no longer dump the saved district's statistics. "How to apply for a ration card" -> NFSA "Apply for ration card" page https://nfsa.gov.in/portal/apply (links to the State food portals) + nearest ration office or CSC.
- **HTTP chat:** Worker CORS now also allows `http://voiceless.in` and `http://www.voiceless.in` (https kept). **TODO(https): remove the two http origins once GitHub Pages issues the certificate and "Enforce HTTPS" is on.**
- **Report a mistake** on every answer (mailto to the privacy-page contact, with the question and answer quoted; nothing is sent unless the person presses send). **About / Contact** footer link -> `privacy.html#about`.
- Tests: `node --test tests/safety.test.mjs` (in CI).
