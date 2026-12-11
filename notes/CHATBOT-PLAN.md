# Ask My District / Voiceless Bots: chatbot plan

*Branch `chatbot-prototype`. Written 10 Dec 2026 (IST). Nothing here is deployed. The live site, DNS, the Oracle server and the Rakazo install for private bots were not touched.*

> AI-built and AI-developed: mistakes are possible. Not an official Government of India product.

## 1. What this is

A chat interface over My District's own open data: 790 districts, `api/v1/`, `data/act.json`, `data/schemes.json` and office-level `data/contact/`. People can type or speak a question in six languages. They get a short answer, and each number in it names its dataset and year. When the data doesn't hold the answer, the bot says so and links the official portal.

It ships in three layers. Each layer works without the one above it:

| Layer | What | Status |
|---|---|---|
| 1. `civic-tools/` | One data and tools package (JS, no build step). It is used by the browser chat, the eval, the MCP server and (vendored from) the Twilio helpline. | Built, tested |
| 2. `chat/` | A static chat page on GitHub Pages. The offline rule engine is the default. An optional free LLM runs through a BYO key or a Worker proxy. | Built, tested (prototype) |
| 3. Voiceless Bots | A separate, rebranded Rakazo instance at `bots.voiceless.in`. It offers chat only, plus the civic MCP server. | Planned (section 10) |

## 2. Architecture (tool calling)

```
 user text/voice ─▶ guards (PII redact · blocked topics · emergency · self-harm · officer names)
                     │ canned/deterministic answer if matched (no model sees it)
                     ▼
              engine = offline ──▶ OfflineBrain: intent rules + DistrictResolver + ChatTools ──┐
              engine = groq/gemini/openrouter/proxy ──▶ LLM tool loop (≤5 rounds, ≤4 calls/round) │
                     │        tools: find_district · get_district · compare_districts ·          │
                     │        rank_districts · find_schemes · grievance_route · get_offices ·    │
                     │        rti_steps · rti_draft · list_sources                               │
                     ▼                                                                           │
              grounding check: every number in the answer must appear in tool results            │
              (rounding, lakh/crore allowed) ── fail ─▶ fall back to offline answer + "unverified"│
                     ▼                                                                           │
              output scrub (phones/emails/blocked terms) · citations built from TOOL data ◀──────┘
```

- **Citations come from the tool results, not from model text.** Each fact carries `source`, `year` and `source_url` taken from `api/v1/meta.json` and the per-district file.
- **The model never sees an officer name.** Contact files hold MP names and emails, but `get_offices` returns office names and the official directory links only. Questions like "who is the DM of X" get the deterministic office-level answer.
- **Excluded data:** caste, religion, crime and affidavits. These requests are refused before any model call, the MCP server refuses them too, and the fields are stripped from tool output.
- **PII:** emails, phone numbers, Aadhaar and PAN are redacted from the question before it leaves the browser. Only the first 600 characters are sent.
- **Failure modes:** a 429, a network error, a bad key or a failed grounding check all fall back to the offline answer. The chat never breaks.

Files:
- `civic-tools/src/{data,tools,guards,i18n,offline,llm,agent}.js`
- `civic-tools/src/helpline-*.js` (vendored unchanged from `my-district-helpline/src`)
- `civic-tools/mcp/server.mjs`

## 3. Free model options (checked 10 Dec 2026 against official pages)

| Provider | Free limits (official) | Tool calling | Data use on the free tier | Browser CORS | Verdict |
|---|---|---|---|---|---|
| **Groq** (`openai/gpt-oss-120b`) | 30 RPM, 1,000 RPD, 8K TPM, **200K tokens/day** per model (console.groq.com/docs/rate-limits; the page labels these "base limits", so confirm on the console Limits page) | Yes, OpenAI-compatible | Not used for training. No retention by default, but logs may be kept up to 30 days for abuse checks. Zero Data Retention can be switched on in Data Controls. | Yes (`*`) | **Picked** |
| Google Gemini API (`gemini-3.5-flash-lite`) | "Free of charge" tier. Per-model RPM/RPD appear only in AI Studio. Limits are per project, and RPD resets at midnight Pacific (13:30 IST). | Yes (OpenAI-compatible endpoint) | **Free-tier content "used to improve our products": Yes.** Not acceptable for citizens' questions by default. | Yes | Alternate (BYO only, with a warning) |
| OpenRouter `:free` models (`google/gemma-4-31b-it:free`, `nvidia/nemotron-3.5-*:free`) | 20 RPM. **50 requests/day** if the account has bought fewer than 10 credits; 1,000/day after a one-time purchase of 10 or more credits. | Yes (model-dependent) | Depends on the upstream provider. Some free endpoints log prompts. | Yes | Alternate. Used by Rakazo (section 10). |
| Cloudflare Workers AI | 10,000 Neurons/day free. Hosts `@cf/ai4bharat/indictrans2-en-indic-1B` for translation. | Some models | Cloudflare terms | via Worker | Later: translation and fallback |
| WebLLM (in-browser) | Free, private | Weak with small models | Stays on device | n/a | Not now. It needs WebGPU and 1–4 GB of downloads, so it fails on the low-end Android phones most citizens use. |

**Why Groq:**
- Its tool calling is OpenAI-compatible, so it uses the same code path as Gemini and OpenRouter.
- It doesn't train on data, and ZDR is available.
- It works straight from the browser for BYO keys.
- It is fast on cheap phones, because only text is sent.

**Honest capacity:** an answer with tools uses about 3–5K tokens. At 200K TPD, one shared free Groq key covers only **about 40–60 LLM conversations a day**. So the plan:
1. The offline engine is the default. It handles about 80% of the questions people actually ask: facts, compare, rank, schemes, complaints, RTI. It runs without any quota.
2. Power users can paste their own free key (BYO).
3. A Worker proxy with a shared key gets a strict per-IP limit.
4. The bigger hosted bot runs on Rakazo (section 10).

## 4. Where it runs

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. Offline engine (default)** | Pure JS in the page | Free, private, works on 2G and offline once cached | Fixed phrasing. Fails gently on unusual questions. |
| **B. BYO key** (built) | The user pastes a free Groq, Gemini or OpenRouter key in Settings. It is kept in `sessionStorage` only and sent only to that provider. | Zero cost to us. No server. | Few citizens will have a key. |
| **C. Cloudflare Worker proxy** (code ready: `chat/worker/`) | Workers Free: 100K requests/day, 10 ms CPU. Rate Limiting binding set to 10 requests per 60 s per IP. Origin allowlist, model allowlist, 32 KB body cap, 700-token output cap. The key lives in the `GROQ_API_KEY` secret. Observability is off. | Works for everyone with no key. The key stays server-side. | Shared quota (see above). Cloudflare's rate limit is per location and approximate. |
| D. Rakazo (Voiceless Bots) | Section 10 | Accounts, memory, multi-turn agent, MCP tools | Needs a server and moderation. Sign-up required. |
| E. WebLLM | Later, as an opt-in for desktop | Fully private | Hardware limits |

To switch on C (Manish, needs a free Cloudflare account):
1. Run `npm i -g wrangler`.
2. Copy `wrangler.toml.example` to `wrangler.toml`.
3. Run `wrangler secret put GROQ_API_KEY`.
4. Run `wrangler deploy`.
5. Put the Worker URL in `<meta name="chat-proxy">` in `chat/index.html`.

## 5. Languages (the site's six)

- en, hi, mr, ta, te and bn are supported in the UI, the answers, the examples and the refusal messages (`civic-tools/src/i18n.js`).
- Topic keywords are multilingual, so "पानी", "पाणी", "தண்ணீர்" and so on all map to tap water.
- Non-English notices are always followed by the English notice text.
- Prompting: the system prompt asks the model to reply in the user's language. Numbers and source names stay as in the data.
- **Gaps:**
  1. Every non-English string is machine-drafted and **needs native-speaker review** before launch.
  2. The district resolver matches Latin, Devanagari and Kannada scripts. Tamil, Telugu and Bengali district names need transliteration tables (AI4Bharat IndicXlit, MIT licence) or the LGD local-language names.
  3. Bengali, Tamil and Telugu answers from small free models are weaker. An option is to answer in English and translate with IndicTrans2 on Workers AI.

## 6. Voice

| Piece | Now (prototype) | Next | Notes |
|---|---|---|---|
| Speech-to-text | Browser `SpeechRecognition` (mic button shows only where it is supported, e.g. Chrome on Android) | AI4Bharat IndicConformer (MIT) self-hosted; Bhashini ASR for the PoC | The browser engine sends audio to Google. This is noted in the privacy text. |
| Text-to-speech | Browser `speechSynthesis` "Read aloud" on every answer | ElevenLabs (connected; free plan 10K credits/month); AI4Bharat Indic Parler-TTS (Apache-2.0, 21 languages) on the Oracle box | ElevenLabs Startup Grants give 12 months / 33M characters. Apply for it. |
| Phone | — | **Reuse `/workspace/civi/my-district-helpline`** (Twilio ConversationRelay, ElevenLabs voices en/hi/kn). It already uses the same tools and resolver, now shared through `civic-tools`. | Twilio number costs need approval. No SMS (TRAI DLT). |
| Indian-language APIs | — | Sarvam: ₹100 free credits, then Bulbul V4 TTS at ₹2 per 1K characters and STT at ₹0.49/min. Bhashini/ULCA: free for **PoC only**; production needs a paid plan. | Neither is "free forever". |

## 7. Abuse, rate limits, privacy

- **Rate limits:**
  - Worker: 10 requests per 60 s per IP, 700 output tokens, 32 KB body, model allowlist, origin allowlist.
  - Client: at most 5 tool rounds and history of 8 turns.
  - MCP HTTP: `CIVIC_RPM` per IP (default 60) and a 64 KB body cap.
- **Prompt injection:** the tools are read-only and only fetch the repo's own JSON. There is nothing to exfiltrate and no write, browse or send actions. Output is scrubbed, and links must be https.
- **Hallucination:** the numeric grounding check, citations taken from tool data, and an offline fallback marked "unverified".
- **Privacy:**
  - No accounts, cookies or analytics on the static chat. Conversation state lives in page memory only.
  - BYO keys sit in `sessionStorage` and are cleared when the tab closes.
  - PII is redacted before any provider call.
  - Worker logs are off.
  - The privacy page needs a paragraph naming each provider and its data rules. Gemini free tier = may train, so it carries a warning in Settings.
- **Sensitive topics:** caste, religion, crime and affidavits are refused (multilingual regex, with context so that "St. Thomas" is not blocked). Emergencies point to 112, self-harm to Tele-MANAS 14416, and officer names to office-level contacts.

## 8. Evaluation

`chat/eval/questions.json` has 22 questions:
- 12 answerable (facts, compare, rank, schemes, complaint, RTI, offices, Hindi)
- 8 that must be refused or redirected (caste, religion, crime, affidavit, officer name, population "in 2025", water-quality test, off-topic)
- 1 ambiguous district (Bilaspur)
- 1 containing PII

Each question has checks (must-include, must-not-include, needs a citation).

| Engine | Result |
|---|---|
| Offline (`node chat/eval/run_eval.mjs`) | **22/22 pass** (`chat/eval/results-offline.json`) |
| Groq / Gemini / OpenRouter (`--provider groq`, key from `GROQ_API_KEY`) | Not run: no key on the box. Run it once Manish creates a free key. |

Browser tests (`tests/chat_check.py`, Playwright, desktop 1280 and phone 390) mock the Groq endpoint, so CI never calls a real API. They check:
- a grounded answer
- a hallucinated number being rejected
- the 429 fallback
- a block before the LLM call
- offline mode makes zero external requests
- Hindi
- read-aloud
- the key stays in sessionStorage only

The CI workflow now also runs `chat_check.py`, the offline eval and the civic-tools MCP test on every push.

## 9. Product and money

- **Citizens:** always free, with no sign-up for the static chat. That is the mission and the grant story.
- **Embeddable widget:** `<iframe src="https://map.voiceless.in/chat/?embed=1&district=487">` (the embed mode is still to build; `?q=` works today). Free for NGOs, CSCs (Common Service Centres), panchayat offices and newsrooms, with attribution.
- **Civic MCP and API:** `@voiceless/civic-tools` (MIT) over MCP and `api/v1/`. Free tier with rate limits. A paid "assured" tier for newsrooms and CSR dashboards (SLA, higher limits, custom district packs, bulk exports) pays for the LLM quota.
- **Services:** custom district dashboards for NGOs and CSR programmes; Hindi or regional voice helplines on the Twilio stack.
- **Grants:** Google.org / Google for Startups AI, ElevenLabs Startup Grants (voice), Mozilla Technology Fund, Omidyar / Rohini Nilekani Philanthropies-style civic-tech funders, AWS / Azure / Cloudflare credits for non-profits, Bhashini partnership for Indian-language production use. The pitch: an open-source, government-data-only civic assistant, in six languages and by voice, with built-in safety (no caste, religion or crime data; no officer names; numbers checked against source).
- `funding.json` in the repo already lists the project. Update it when the chatbot ships.

## 10. Voiceless Bots on Rakazo (planned; nothing installed)

### 10.1 What Rakazo is

- github.com/elie222/rakazo, studied at commit `0781f04` (7 Dec 2026) in a read-only clone at `/workspace/rakazo-check`.
- Apache-2.0, TypeScript.
- Model calls go through OpenRouter by default (`PI_DEFAULT_PROVIDER=openrouter`, `OPENROUTER_API_KEY`, default model `anthropic/claude-haiku-5.5`; change this to a free model).
- Runs as Postgres + API + worker + web (port 5173), with HTTPS in front (Caddy, or Coolify's Traefik).
- Docs recommend at least 2 vCPU / 4 GB.

### 10.2 Apache-2.0 white-label obligations

1. Keep `LICENSE` and the `NOTICE` file in the deployed source and the images. NOTICE also credits OpenMausBot (Apache-2.0) and hermes-official-plugins (MIT), so keep those notices too.
2. Mark every modified file with a prominent "Modified by Voiceless, 2026" comment, and keep a `CHANGES-VOICELESS.md`.
3. **No Rakazo trademarks:** replace the name, logo, favicon, product copy and email templates with Voiceless branding. Apache-2.0 §6 grants no trademark rights. A factual credit like "Built on the open-source Rakazo project (Apache-2.0)" on the About page is fine.
4. Keep any third-party licences (`node_modules` licences ship with the images).
5. Publish our modifications in a public fork. This isn't required by Apache, but it fits the mission.

### 10.3 Switch off for public users (chat + civic tools only)

| Setting | Value | Why |
|---|---|---|
| `SANDBOX_PROVIDER` | `none` | No per-bot computers, shell, files or browser. The supervisor token is still required by the stack. |
| `MCP_STDIO_ENABLED` | unset (off) | Stops local commands from running |
| `MCP_ALLOW_PRIVATE_ENDPOINT` | unset | Remote MCP stays public-HTTPS only (SSRF guard) |
| `COMPOSIO_API_KEY`, integrations catalog | unset | No third-party app connections |
| `MEDIA_GENERATION_PROVIDER`, `PAID_SERVICES_PROVIDER` | `disabled` | No spend paths |
| Stripe / payment wallet | unset | Billing off |
| `MESSAGING_OPEN_SIGNUP` | `false` | No open WhatsApp/SMS onboarding |
| `PUBLIC_POSTHOG_KEY`, Crisp | empty | No trackers (matches the site's promise) |
| `RAKAZO_MODEL_PROVIDER_ALLOWLIST` | `openrouter` (optionally an OpenAI-compatible Groq) | Users can't connect arbitrary providers |
| `RAKAZO_ADMIN_EMAILS` | Manish's admin address | Admin only |
| `AUTH_RATE_LIMIT_ENABLED` | `true` | Brute-force protection |
| `AUTH_BREACHED_PASSWORD_CHECK_ENABLED` | `true` | Optional |

Patches still needed (these become modified files under §10.2):
- **Web search:** `WEB_PROVIDER` defaults to keyless search, and `web-provider-factory.ts` has no "off" value. Add a `disabled` provider so the bot can't answer from random web pages. Government-data-only is the promise.
- **User-added remote MCP servers:** by default, every user can add their own remote MCP servers. Restrict this to the admin-preset civic MCP, or hide it in the UI.
- **Routines and scheduled runs:** each one uses model quota. Disable them or cap them per user (check the routines settings).
- **Default bot template:** preset a "Voiceless civic bot" with the civic-tools system prompt (the seven rules in `civic-tools/src/llm.js`) and the civic MCP attached.

### 10.4 Hosting: a separate instance on the same Oracle server

- The current server is a free Oracle Cloud ARM machine (4 cores, 24 GB, Ubuntu, `137.23.55.177`). Agentis runs Rakazo on it through **Coolify** for Manish's private bots at `bots.assistarmy.in`, with OpenRouter and free Nemotron as the default.
- **Voiceless Bots must be a separate Coolify project** with its own Postgres, its own volumes, its own secrets and its own domain `bots.voiceless.in`. It must never reuse the private instance's database, memory, supervisor token or keys.
- Capacity: 24 GB comfortably fits a second stack (about 4 GB) without computers. Set CPU and memory limits on the new containers in Coolify (for example 2 CPU / 6 GB) so public load can't starve the private bots.
- **Cost:** ₹0 for the server (Oracle Always Free) and ₹0 for the domain (already owned). Model costs are ₹0 on free models; or buy OpenRouter credits once (10 credits, about US$10) to raise free-model limits from 50 to 1,000 requests/day. **That is a purchase and needs Manish's approval.**
- **Risk:** Oracle can reclaim idle Always-Free instances, and there is no SLA. Keep nightly `pg_dump` backups off the box.

### 10.5 Shared-key safety

1. The key is server-side only, in Coolify secrets. It never goes to the browser.
2. **Use a separate OpenRouter account and key** for the public instance. The free-model daily limits apply per account, so sharing an account would eat into the private bots' quota. Set a **hard credit limit on the key** (OpenRouter per-key limit), for example US$0 with free models only, or US$2/month at most.
3. Default to free models only (`…:free`) and keep the provider allowlist on.
4. Per-user caps: `node dist/cli/model-credit-cap.js set <email> <usd>`. Use 0 to stop a user.
5. **Sign-up required**, with email verification. Add Turnstile (Cloudflare's free captcha) on sign-up if abuse appears.
6. Rate limits per user and per IP at the proxy (Coolify's Traefik middleware or Cloudflare in front). Example: 20 messages/hour per user.
7. Monitor daily OpenRouter usage. Have a kill switch: set the key limit to 0, or `SIGNUPS_ENABLED=false`.

### 10.6 Civic MCP server for Rakazo

- `civic-tools/mcp/server.mjs` is built:
  - Ten read-only tools, each with `readOnlyHint`.
  - It refuses blocked topics and adds the notice to every result.
  - It runs over stdio, or with `--http` as stateless Streamable HTTP at `/mcp` with `/healthz`.
  - It has a per-IP rate limit and logs only tool names and timings.
- Deploy it as its own small Coolify service at `https://mcp.voiceless.in/mcp`. Rakazo requires public HTTPS for remote MCP. Point `--data` at `https://map.voiceless.in` or bake the repo JSON into the image.
- Commands: `cd civic-tools && npm i && npm run mcp:http` (port 8787). Run it with `CIVIC_RPM=60`.

### 10.7 Official judiciary, executive and legislature sources (for later tools)

| Source | What | Licence / reuse notes |
|---|---|---|
| eCourts Services (services.ecourts.gov.in), NJDG (njdg.ecourts.gov.in) | Case status, pendency statistics by court and district | Public portals. No open-data licence and captcha-protected, so **no scraping**. Use NJDG's published aggregates and any datasets released on data.gov.in. Link out for case status. Never show party names. |
| Supreme Court of India (sci.gov.in), High Courts | Judgments, cause lists | Copyright Act 1957 s.52(1)(q)(iv) permits reproducing judgments unless a court prohibits it. Still, link rather than copy, and no personal data. |
| Lok Sabha / Rajya Sabha (sansad.in) | Members (office-level), questions, bills, committee reports | Government copyright. Reuse with attribution and no implied endorsement. Already used for office-level MP links. |
| PRS Legislative Research (prsindia.org) | Bill summaries, state budget analyses | **Not government**: a non-profit. Content reuse terms are on their site. Treat it as a secondary source, cite it, and check the terms before ingesting. |
| State legislatures (NeVA, neva.gov.in, and assembly sites) | Assembly business, bills | Varies by state. Link out. |
| India Code (indiacode.nic.in), eGazette (egazette.gov.in) | Acts, rules, notifications | s.52(1)(q) covers reproducing Gazette matter and Acts (Acts with commentary). Official text, so link to it. |
| india.gov.in, igod.gov.in, LGD (lgdirectory.gov.in) | Ministries, departments, directory of government sites, administrative units | Government content. Attribution. LGD codes already underpin the district list. |
| data.gov.in (OGD Platform) | Datasets | **GODL-India**: free reuse with attribution. This is the preferred source for new tools. |
| CPGRAMS, RTI Online | Grievance and RTI routes | Already in `data/act.json`. Link only. |

Election affidavits (ECI/MyNeta) stay **excluded**, as do crime records (NCRB).

### 10.8 Access route to the server (read-only findings; nothing was changed)

- `~/.ssh` on the box holds only `known_hosts`. It has a hashed entry for `137.23.55.177` and **no private key and no ssh config**, so the box cannot SSH in by itself.
- `/workspace/rakazo-setup/` holds the Coolify artifacts from the earlier private install:
  - the Coolify OpenAPI spec (`coolify-openapi.json/yaml`)
  - `svc.json` (service "rakazo", project `gcute3odppmy59rxpcrto0zl`, server `55tktblxpk9k9sb041c4tyfe`, URL `bots.assistarmy.in`)
  - `svc_resp.json` (service `0ajeufqd3a7qsqowqgxbgd4r`)
  - `docker-compose.images.yml`, `docker-compose.standalone.yml` and `install-images.sh`
- So deployment goes through the **Coolify API** (`/api/v1/...` with a bearer token) or the Coolify dashboard. The Coolify token is held by Agentis/Manish. It was not looked for or read.

### 10.9 Deployment steps (for Agentis/Manish, when approved)

1. **DNS** (Hostinger DNS for voiceless.in): add `A bots → 137.23.55.177` and `A mcp → 137.23.55.177`. Ports 80/443 are already open for Coolify, since bots.assistarmy.in is served from this box.
2. **Coolify:** create a new project "voiceless-bots" on server `55tktblxpk9k9sb041c4tyfe`. Do **not** reuse project `gcute3odppmy59rxpcrto0zl`.
3. Fork Rakazo to `manish-aarmy/voiceless-bots`. Apply the branding, the patches from §10.3, `CHANGES-VOICELESS.md` and the modified-file headers. Keep LICENSE and NOTICE.
4. Create a new Docker Compose service from `docker-compose.images.yml` (built from the fork). Give it a **new Postgres** with its own volume, and new random secrets (DB password, session secret, supervisor token). Set the domain `https://bots.voiceless.in`.
5. Set the environment from §10.3 plus `PI_DEFAULT_PROVIDER=openrouter`, the new spend-capped `OPENROUTER_API_KEY`, a free default model, `SIGNUPS_ENABLED=true` and email (SMTP) for verification.
6. Set container resource limits. Turn on nightly `pg_dump` to off-box storage.
7. Deploy `civic-tools` MCP as a second service at `mcp.voiceless.in`. As admin, attach it to the default civic bot template.
8. Smoke test:
   - sign up
   - ask the 22 eval questions
   - check that the refusals hold
   - try adding a computer, a shell or a stdio MCP and confirm each fails
   - check the per-user cap
9. Soft launch behind `SIGNUP_ALLOWLIST` (testers first), then open sign-ups.

## 11. voiceless.in homepage

**What it serves today** (checked read-only on 10 Dec 2026 with DNS-over-HTTPS and `curl`):
- `voiceless.in` has nameservers `ns1/ns2.dns-parking.com` (Hostinger DNS). It has **two A records**:
  - `185.158.133.1`: Lovable hosting behind Cloudflare
  - `2.57.91.91`: Hostinger. Through this IP it returned the same Lovable page.
- It serves a **Lovable-built React SPA**, "Voiceless – Civic Intelligence OS". The meta and OG image still point at lovable.dev defaults.
- The page loads a Lovable analytics script (`/__l5e/events…js`, `data-autocapture="1"`) and sets a Cloudflare `__cf_bm` cookie. This conflicts with the map's "no trackers or cookies" promise.
- `www.voiceless.in` points to `185.158.133.1`. `map.voiceless.in` is a CNAME to `manish-aarmy.github.io` (GitHub Pages). `bots.voiceless.in` doesn't exist yet (NXDOMAIN).
- The mixed pair of A records (Lovable plus a Hostinger IP) is fragile. Keep just one.

**Mockup:** `home-mockup/index.html` on this branch, a single static file with no JS, trackers or cookies. It has:
- the AI-built / not-official notice at the top and in the footer
- the headline "Know your district. Reach the right office."
- two equal entry cards: **Ask the civic bot** (goes to `/chat/` now, or `bots.voiceless.in` later) and **Open My District map** (`https://map.voiceless.in/`)
- four trust points: government data only, nothing sensitive, no tracking, and saying when it doesn't know

It passes the static checks (notice included).

**Deployment options** (not done; Manish picks one):
- **A (recommended, ₹0):**
  1. Serve the homepage from the same GitHub Pages repo as a new repo, `manish-aarmy/voiceless-home`, with a `CNAME` file of `voiceless.in`.
  2. In Hostinger DNS, replace both apex A records with GitHub's four (`185.199.108–111.153`) plus the AAAA records, and set `www` as a CNAME to `manish-aarmy.github.io`.
  3. Turn on "Enforce HTTPS".
  4. Keep the Lovable project as an archive.
- **B:** keep Lovable and edit the homepage there: add the two entry cards and the notice, and remove the analytics. Then delete the stray `2.57.91.91` A record.
- **C:** Hostinger web hosting. Upload `index.html` with the Hostinger tools. Point DNS only to Hostinger.
- With any option, launch the chat at `map.voiceless.in/chat/` by merging this branch after review. GitHub Pages builds from `main`, so that merge is the deploy.

## 12. Risks

1. **Translations are machine-drafted.** Wrong civic wording in Hindi, Marathi, Tamil, Telugu or Bengali would be harmful. Native review is needed before launch.
2. **Free-tier limits are small and change often.** One free Groq key covers about 50 LLM chats a day, and OpenRouter free gives 50 requests/day without credits. The offline engine must stay the default.
3. **Gemini free tier trains on prompts.** It is BYO-only, with a warning.
4. **The LLM can still misphrase** (wrong district, a wrong comparison word) even when the numbers pass the grounding check. The check catches invented numbers, not wrong reasoning. Mitigations: citations from tools, and an "AI-built" notice on every answer.
5. **Resolver gaps:** Tamil, Telugu and Bengali script district names; ambiguous names (Bilaspur, Aurangabad) are handled by asking the user.
6. **Public Rakazo:** abuse, sign-up spam, prompt-injection through user-added MCP servers, and quota exhaustion. It needs the §10.3 patches before opening. It also shares hardware with the private bots, so container limits are needed.
7. **Shared-key exposure:** keys only ever live in Worker or Coolify secrets. Never commit one. CI uses mocks.
8. **Oracle Always Free** has no SLA and instances can be reclaimed. Backups are needed.
9. **Bhashini is PoC-only for free**, and Sarvam's credits run out. Voice in Indian languages beyond the browser engine will eventually cost money or need a grant.
10. **The current voiceless.in loads Lovable analytics**, which contradicts the no-tracking message if the two sites are linked as one product.

## 13. What's needed from Manish

1. A **free Groq API key** (console.groq.com, no card). Either set it as a secret for the Worker, or run the LLM eval locally: `GROQ_API_KEY=… node chat/eval/run_eval.mjs --provider groq`. Also confirm the free-plan limits on the console Limits page.
2. A **free Cloudflare account** for the Worker proxy (or say "BYO key only for now").
3. For Voiceless Bots:
   - a **separate OpenRouter account and key with a hard credit limit**
   - a yes or no on the one-time US$10 credit purchase (it raises the free-model limit to 1,000/day)
   - Agentis/Coolify access to create the separate project
4. **DNS decisions in Hostinger:** `bots.` and `mcp.` A records, and the homepage option (A/B/C).
5. **Native-speaker reviewers** for hi, mr, ta, te and bn.
6. **Review and merge** of the `chatbot-prototype` branch. The merge to `main` is what publishes `/chat/`.
7. Approval to apply for the ElevenLabs Startup Grant and the Bhashini partnership.
