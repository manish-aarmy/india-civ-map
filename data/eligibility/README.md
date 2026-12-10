# Scheme eligibility rules (`data/eligibility/`)

Shared rules for the **My District pilot: Bengaluru Urban, Karnataka**. One rules file, one tiny evaluator. The website checker (`home/check/`) and the WhatsApp bot (`my-district-helpline`) both read these files, so there is a single place to fix a rule.

> AI-built and AI-developed: mistakes are possible. Not an official Government of India or Karnataka government service. Rules change: confirm at the office. Kannada and Hindi texts are machine-drafted and need native review (see `notes/ELIGIBILITY-CHECKER.md`).

Schemes in this pilot: `ration_card` (Karnataka ration card: Priority Household / Antyodaya / Non-priority), `pm_kisan` (PM-Kisan Samman Nidhi), `old_age_pension` (central old-age pension under NSAP, now Pradhan Mantri Vridhavastha Pension Yojana, and Karnataka's Sandhya Suraksha Yojane).

| File | What |
|---|---|
| `schemes.json` | the rules, questions, texts in `kn`/`hi`/`en`, documents, how to apply, benefit amounts, source URLs |
| `eligibility.js` | pure ES module (no dependencies; browser, Node 18+, Cloudflare Worker): `evaluate`, `nextQuestion`, `progress`, `summaryText`, `whatsappShareUrl`, `reportUrl`, `t`, `validateRules` |
| `../../tests/eligibility.test.mjs` | unit tests (`node --test tests/eligibility.test.mjs`) |

## Use it

```js
import data from './schemes.json' with { type: 'json' };           // Node 20+ / Worker bundlers
import { evaluate, nextQuestion, summaryText, t } from './eligibility.js';

let answers = {};
let q = nextQuestion('pm_kisan', answers, data);                      // next question to ask, or null when done
// ... ask t(q.text, 'kn', data); for q.type 'yesno'/'choice' the answer is one of q.options[].value; for 'number' a number or "unsure"
answers[q.id] = 'yes';
const r = evaluate('pm_kisan', answers, data);                        // r.status === 'incomplete' until every applicable question is answered
if (r.status === 'ok') reply(summaryText(r, 'kn', data));             // plain text for WhatsApp; falls back to English when a language is missing
```

In a browser, `fetch('schemes.json')`, call `setData(json)` once, then leave out the `data` argument.

## `schemes.json` layout

```
schema_version, as_of, district{name,state}
languages[]        { code, name, english_name, status }   kn, hi, en. status says "machine-drafted, needs native review" or "original"
default_language   "kn"        fallback_language  "en"
disclaimer         text object (see below)
ui{}               interface strings used by the page and the bot (text objects); ui.verdicts has the three verdict labels
sources{}          id -> { title, url (https), publisher, checked }
schemes[]
  id, name, summary, icon, administered_by
  questions[]      { id, type, text, help?, show_if?, ... }
  outcomes[]       decision list: the FIRST outcome whose `when` is true wins; the last one has no `when` (catch-all)
  notices[]        { severity: "warning"|"info", when?, text, sources[] }   every notice whose `when` holds is shown
  benefit          { as_of "YYYY-MM-DD", items[] text, sources[] }   amounts exactly as officially stated, with the date we read them
  documents[]      { text, when?, sources[] }
  apply            { online{label,url}, also[]?, offices[]{type,note?}, steps[], steps_sources[], helplines[]{number,tel,label,sources[]} }
```

**Text object.** Every user-visible string is `{ "kn": "...", "hi": "...", "en": "..." }`, keyed by language code. A missing or empty language falls back to `en` (`t(obj, lang, data)`), so a new language can be added by adding it to `languages[]` and filling in text over time. To add a language: add an entry to `languages[]`, add the key to each text object (anything left out shows in English), and add its font to the page CSS if needed.

**Question types.** `yesno` (options `yes`, `no`, and `unsure` unless the question is required to be certain), `choice` (options listed), `number` (`min`, `max`, `unit`, `allow_unsure`; the answer is a number, or the string `"unsure"` when allowed). `show_if` is a condition; a question is asked only when it holds. Answers to questions that are not shown are ignored.

**Conditions** (`when`, `show_if`): a leaf `{ "q": "<question id>", "op": "eq|ne|gt|gte|lt|lte|in", "value": ... }`, or a group `{ "all": [...] }`, `{ "any": [...] }`, `{ "not": cond }`. A comparison on an unanswered question is false (`ne` is true).

**Outcomes.** `{ id, verdict, label, when?, reasons[] }`. `verdict` is `likely_eligible`, `likely_not` or `check_at_office`. Each reason is `{ text, sources[], when? }`; a reason with its own `when` is listed only if it holds (so a "likely not" result lists every exclusion that applies). "I don't know" answers lead to `check_at_office`, never to a guess; a definite exclusion still wins.

**`evaluate(schemeId, answers, data)` returns** `{ scheme, name, status: "ok"|"incomplete", missing[], verdict, outcome, label, reasons[], notices[], benefit, documents[], apply, sources[] }` where `sources` are the deduplicated source records actually used. Texts stay as language objects; pick a language with `t()` or `summaryText()`.

**Disclaimer.** Always show `disclaimer` ("Built with AI, not an official government service; rules can change, confirm at the office") with every result. `summaryText()` appends it.

## Rules for editing the rules

- Government sources only, and each rule, notice, document list, benefit and helpline needs a `sources[]` entry (`validateRules` and the tests enforce it, and that all three languages are filled in).
- No caste, tribe, religion, health, crime or affidavit questions. Income, assets and household facts only.
- Office-level contacts only: portals, office types, and helpline numbers printed on official sites. No named officials or personal numbers.
- If a figure is unclear or sources disagree, send the person to `check_at_office`; do not guess. Put the benefit's `as_of` date on every amount.
