# Voiceless home (`home/`)

The proposed new voiceless.in homepage: a voice-first, low-literacy front door to My District's government data.
**Prototype, not deployed.** AI-built and AI-developed: mistakes are possible. Not an official Government of India website.

- One big tap-to-speak mic, eight picture tiles (MP/MLA, district office, police/emergency, hospital, ration, pension, complaint, map), a "call the helpline" placeholder (no number yet) and a red "Emergency? Call 112" button.
- Answers are spoken automatically (phone's own voice), with "Hear again" and "Stop".
- 10 languages in the picker, each in its own script; the default is suggested from the browser. Hindi and English are complete.
- "Find my district" by location (worked out on the phone, never sent) or by State and district; the district is carried into chat, voice and the map link.
- Chat uses the same agent as `/chat/`: offline rule engine by default; free AI via the Worker proxy (OpenRouter `:free` models, then Groq) or the person's own key; any failure falls back to the offline answer.
- PWA: `manifest.webmanifest` + `sw.js` (network first, offline after the first visit).

| File | What |
|---|---|
| `index.html`, `home.css`, `app.js` | the page |
| `langs.js`, `strings/<code>.js` | language registry and strings (add a language: one line + one file) |
| `tiles.js` | tile answers, built only from the repo's data + cited national helplines/portals |
| `engine.js` | answer-engine choice and the fallback chain |
| `voice.js` | speech in/out: Web Speech API first, optional Bhashini via the Worker, else text |
| `geo.js`, `district-shapes.json` | on-device "find my district" (`tools/make_district_shapes.py` rebuilds it from `data/geo.json`) |
| `check/` | scheme eligibility checker for the Bengaluru Urban pilot (ration card, PM-Kisan, old-age pension; Kannada / Hindi / English). Rules and evaluator are shared with the WhatsApp bot in `data/eligibility/` |
| `tools/export_standalone.py` | builds the folder to publish on voiceless.in (copies `data/eligibility/` into `check/`) |

Tests: `node --test tests/home_unit.test.mjs tests/eligibility.test.mjs`, `python tests/eligibility_check.py <base> <shots>` and `python tests/home_check.py <base> <shots>`. Plan, gaps and go-live steps: `notes/VOICE-HOME.md`.
