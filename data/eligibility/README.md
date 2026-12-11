# Scheme eligibility rules (`data/eligibility/`)

> **AI-built and AI-developed: mistakes are possible. This is not an official government service.** Rules change: confirm at the office.

## Purpose
Shared scheme eligibility rules for the **My District pilot: Bengaluru Urban, Karnataka**. One rules file, one tiny evaluator. The website checker (`home/check/`) and the WhatsApp bot (the `voiceless-phone` Worker, vendored copy at `phone/src/schemes/eligibility/`) both read these files, so there is a single place to fix a rule.

Schemes in this pilot: `ration_card` (Karnataka ration card: Priority Household / Antyodaya / Non-priority), `pm_kisan` (PM-Kisan Samman Nidhi), `old_age_pension` (central old-age pension under NSAP, now Pradhan Mantri Vridhavastha Pension Yojana, and Karnataka's Sandhya Suraksha Yojane).

Languages: `kn`, `hi`, `en`. Kannada and Hindi texts are machine-drafted and need native-speaker review.

| File | What |
|---|---|
| `schemes.json` | the rules, questions, texts in `kn`/`hi`/`en`, documents, how to apply, benefit amounts, source URLs |
| `eligibility.js` | pure ES module (no dependencies; browser, Node 18+, Cloudflare Worker): `evaluate`, `nextQuestion`, `progress`, `summaryText`, `whatsappShareUrl`, `reportUrl`, `t`, `validateRules` |
| `../../tests/eligibility.test.mjs` | unit tests (`node --test tests/eligibility.test.mjs`) |
| `home/check/check.js`, `home/check/index.html`, `home/check/check.css` | website checker that consumes these rules |

## Setup
### Prerequisites
- Node 18+ (Node 20+ for `import ... with { type: 'json' }`), a modern browser, or a Cloudflare Worker
- No dependencies: `eligibility.js` is a pure ES module

### Install
None — copy `schemes.json` and `eligibility.js` together; they must stay in sync.

## Architecture
### Components
See the table above. `eligibility.js` exports: `evaluate`, `nextQuestion`, `progress`, `summaryText`, `whatsappShareUrl`, `reportUrl`, `t`, `validateRules`, and `setData` (browser: call `setData(json)` once after `fetch('schemes.json')`, then leave out the `data` argument).

### Data flow
1. Load `schemes.json`.
2. `nextQuestion('pm_kisan', answers, data)` returns the next question, or `null` when done.
3. Record answers: `yes`/`no`/`unsure`, a `choice` option value, or a number / `"unsure"`.
4. `evaluate(schemeId, answers, data)` returns `{ status, verdict, ... }`. Status is `incomplete` until every applicable question is answered; then `ok`. Verdict is `likely_eligible`, `likely_not`, or `check_at_office`. "I don't know" answers lead to `check_at_office`, never to a guess; a definite exclusion still wins.
5. Render with `summaryText()` / `t()` in the chosen language; missing language falls back to `en`. Always show `disclaimer` — `summaryText()` appends it.

## Configuration
No env vars and no Worker secrets. Nothing secret-looking is committed. User-visible texts are language objects `{ "kn": "...", "hi": "...", "en": "..." }`; `t(obj, lang, data)` falls back to `en` when a language is missing or empty, so a new language can be added by filling in text over time.

## Run locally
```bash
node --test tests/eligibility.test.mjs
```
In a browser, open `home/check/index.html` (it loads `schemes.json` and `check.js`).

## Test
```bash
node --test tests/eligibility.test.mjs
```
Tests enforce: every rule, notice, document list, benefit and helpline has a `sources[]` entry (government sources only), and all three languages are filled in. `validateRules` enforces the same.

## Deploy
No separate deploy — these are static files, deployed with whichever site or Worker consumes them. The module itself uses no paid services. When consumed by a Worker, deploy that Worker on the Cloudflare Workers Free plan (free tier only).

## Runbook
### Health checks
- `node --test tests/eligibility.test.mjs` passes
- `validateRules(schemes)` reports no errors
- End-to-end sample: `nextQuestion` → record answers → `evaluate` → `summaryText` ends with the disclaimer

### Common failures and fixes
| Failure | Fix |
|---|---|
| `validateRules` / tests fail | Add `sources[]` (government sources only) to every rule, notice, document list, benefit and helpline; fill all three languages |
| Text shows in English | Missing `kn`/`hi` entry — falls back to `en` by design; add the translation |
| Benefit amount unclear or sources disagree | Send to `check_at_office`; do not guess; put the `as_of` date on every amount |
| `kn`/`hi` wording sounds off | Machine-drafted — needs native-speaker review before publishing |

### Rollback
Revert `schemes.json` and/or `eligibility.js` to the previous commit; the consuming site or Worker reads the files directly, so the fix is live on its next deploy.

## `schemes.json` layout
```
schema_version, as_of, district{name,state}
languages[]        { code, name, english_name, status }   kn, hi, en; status says "machine-drafted, needs native review" or "original"
default_language   "kn"        fallback_language  "en"
disclaimer         text object
ui{}               interface strings; ui.verdicts has the three verdict labels
sources{}          id -> { title, url (https), publisher, checked }
schemes[]
  id, name, summary, icon, administered_by
  questions[]      { id, type, text, help?, show_if?, ... }
  outcomes[]       decision list: the FIRST outcome whose `when` is true wins; the last has no `when` (catch-all)
  notices[]        { severity: "warning"|"info", when?, text, sources[] }
  benefit          { as_of "YYYY-MM-DD", items[] text, sources[] }
  documents[]      { text, when?, sources[] }
  apply            { online{label,url}, also[]?, offices[]{type,note?}, steps[], steps_sources[], helplines[]{number,tel,label,sources[]} }
```

**Text object.** Every user-visible string is `{ "kn": "...", "hi": "...", "en": "..." }`, keyed by language code. Missing/empty falls back to `en`. To add a language: add an entry to `languages[]`, add the key to each text object, and add its font to the page CSS if needed.

**Question types.** `yesno` (options `yes`, `no`, and `unsure` unless certainty is required), `choice` (options listed), `number` (`min`, `max`, `unit`, `allow_unsure`; answer is a number or `"unsure"`). `show_if` is a condition; a question is asked only when it holds. Answers to hidden questions are ignored.

**Conditions** (`when`, `show_if`): a leaf `{ "q": "<id>", "op": "eq|ne|gt|gte|lt|lte|in", "value": ... }`, or a group `{ "all": [...] }`, `{ "any": [...] }`, `{ "not": cond }`. Comparison on an unanswered question is false (`ne` is true).

**Outcomes.** `{ id, verdict, label, when?, reasons[] }`. `verdict` is `likely_eligible`, `likely_not` or `check_at_office`. Each reason is `{ text, sources[], when? }`; a reason with its own `when` is listed only if it holds.

**`evaluate` returns** `{ scheme, name, status: "ok"|"incomplete", missing[], verdict, outcome, label, reasons[], notices[], benefit, documents[], apply, sources[] }` where `sources` are the deduplicated source records actually used.

**Rules for editing the rules**
- Government sources only; every rule, notice, document list, benefit and helpline needs a `sources[]` entry (`validateRules` and the tests enforce it, and that all three languages are filled in).
- No caste, tribe, religion, health, crime or affidavit questions. Income, assets and household facts only.
- Office-level contacts only: portals, office types, and helpline numbers printed on official sites. No named officials or personal numbers.
- If a figure is unclear or sources disagree, send to `check_at_office`; do not guess. Put the benefit's `as_of` date on every amount.

> AI-built and AI-developed: mistakes are possible. This is not an official government service. Kannada and Hindi texts are machine-drafted and need native-speaker review. Confirm rules at the office.
