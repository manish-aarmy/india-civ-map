#!/usr/bin/env node
// AI language tester for the Bengaluru Urban pilot (Kannada, Hindi, English). No human testers yet, so:
//   1. it runs the real answer code offline (tile answers, chat engine, scheme finder) for Bengaluru Urban in kn / hi / en;
//   2. deterministic checks: any pension money figure, untranslated (Latin-script) text in kn / hi answers, empty answers;
//   3. a WRITER model (default NVIDIA NIM nemotron-3-ultra) back-translates each kn / hi answer into English and lists problems;
//   4. a DIFFERENT JUDGE model (default NIM minimax-m3.1-flash) compares the English answer, the local answer and the
//      back-translation, and returns pass / fail with issues: wrong_meaning, untranslated, missing, pension_figure.
// Writes tools/ai-lang-test/reports/<date>.md and .json. Free models only. The key comes from the environment (NVIDIA_API_KEY)
// and is never printed; with no key it runs steps 1-2 only and says so. It is a manual / workflow_dispatch tool, not a CI gate.
// Usage (repo root):  node tools/ai-lang-test/run.mjs [--no-ai] [--langs kn,hi] [--writer <model>] [--judge <model>] [--limit N]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { loadStrings } from '../../home/langs.js';
import { tileAnswer, tilePlain } from '../../home/tiles.js';
import { DataSource } from '../../civic-tools/src/data.js';
import { ChatAgent } from '../../civic-tools/src/agent.js';
import { toPlain } from '../../civic-tools/src/offline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const NO_AI = process.argv.includes('--no-ai') || !process.env.NVIDIA_API_KEY;
const WRITER = arg('--writer', 'nvidia/nemotron-3-ultra-550b-a55b');
const JUDGE = arg('--judge', 'minimaxai/minimax-m3.1-flash');
if (WRITER === JUDGE) { console.error('The judge must be a different model from the writer.'); process.exit(2); }
const LANGS = arg('--langs', 'kn,hi').split(',');
const LIMIT = Number(arg('--limit', '0')) || Infinity;
const data = new DataSource({ loader: async rel => JSON.parse(await readFile(path.join(ROOT, rel), 'utf8')) });
const importer = c => import('../../home/strings/' + c + '.js');
const BLR = { code: 525, name: 'Bengaluru Urban', state: 'Karnataka', state_code: 29 };

// Questions a Bengaluru Urban user would ask, in each language (same meaning across languages).
const QUESTIONS = JSON.parse(await readFile(path.join(ROOT, 'tools/ai-lang-test/questions.json'), 'utf8'));
const TILES = ['ration', 'pension', 'complaint', 'office', 'police', 'hospital', 'mp'];
const PROFILES = [{ id: 'senior', occupation: 'retired', age: 65 }, { id: 'farmer', occupation: 'farmer', age: 35 }, { id: 'widow', occupation: 'any', gender: 'f', age: 50 }];

// ---------- deterministic checks ----------
const SCRIPT = { kn: /[\u0C80-\u0CFF]/gu, hi: /[\u0900-\u097F]/gu };
const KEEP_LATIN = /https?:\/\/\S+|\b(?:NFSA|NSAP|BPL|CSC|CPGRAMS|IPGRS|PM-JAY|PMJAY|RTI|LGD|AI|MP|MLA|IGNOAPS|IGNWPS|NHFR|ECI|OK|Voiceless|PM-KISAN|PMSYM|APY|EPF|ESIC|NPS|UPI|SMS|NFHS|PLFS|IMD|RBI|NITI|CPCB|ASI|ID|Aadhaar|Bengaluru Urban|Karnataka|Bengaluru)\b|\d+/g;
function latinShare(text, lang) {
  const t = String(text).replace(KEEP_LATIN, ' ');
  const latin = (t.match(/[A-Za-z]/g) || []).length, local = (t.match(SCRIPT[lang]) || []).length;
  return latin + local ? latin / (latin + local) : 0;
}
// Pension money or income-limit figures are not shown until the official order is checked (decision of 15 Dec 2026).
const MONEY = /(?:₹|\bRs\.?|\bINR\b|rupees?|रुपये|रुपए|ರೂಪಾಯಿ|ರೂ\.)\s*\d[\d,.]*/iu;
const PENSION = /pension|पेंशन|पेन्शन|ಪಿಂಚಣಿ|ವೇತನ|maandhan|मानधन|IGNOAPS|IGNWPS|NSAP|atal/iu;
function pensionFigure(text) {
  return String(text).split(/\n|(?<=[.;।])\s+/).filter(s => PENSION.test(s) && MONEY.test(s));
}
function detChecks(c) {
  const issues = [];
  if (!String(c.local || '').trim()) issues.push({ type: 'missing', detail: 'empty answer' });
  for (const s of pensionFigure(c.local)) issues.push({ type: 'pension_figure', detail: s.slice(0, 160) });
  if (c.lang !== 'en' && !c.dataEnglishOnly) { const sh = latinShare(c.body || c.local, c.lang); if (sh > 0.25) issues.push({ type: 'untranslated', detail: `${Math.round(sh * 100)}% of letters are Latin script (outside URLs, names and acronyms)` }); }
  if (c.lang !== 'en' && c.refused && c.kind === 'out_of_scope') issues.push({ type: 'wrong_meaning', detail: 'refused a question that is in scope' });
  return issues;
}

// ---------- models (NVIDIA NIM, free API) ----------
async function chat(model, prompt, max = 2500) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.NVIDIA_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0, max_tokens: max }), signal: AbortSignal.timeout(300000) });
      if (r.status === 401 || r.status === 403) throw Object.assign(new Error('NIM key rejected (' + r.status + ')'), { fatal: true });
      if (!r.ok) throw new Error('NIM ' + r.status);
      const j = await r.json(); return (j.choices?.[0]?.message?.content || '').trim();
    } catch (e) { if (e.fatal) throw e; await new Promise(ok => setTimeout(ok, 8000 * (i + 1))); }
  }
  throw new Error('NIM did not answer');
}
const jsonOf = t => { const m = String(t).replace(/<think>[\s\S]*?<\/think>/g, '').match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } };
const NAME = { kn: 'Kannada', hi: 'Hindi', en: 'English' };

async function aiCheck(c) {
  const back = await chat(WRITER, `Translate this ${NAME[c.lang]} text into plain English, faithfully, sentence by sentence. Then list any words left in English or another script that a ${NAME[c.lang]} reader would not understand. Reply as JSON: {"english": "...", "untranslated": ["..."]}.\n\nTEXT:\n${c.local}`);
  const b = jsonOf(back) || { english: back, untranslated: [] };
  const verdict = await chat(JUDGE, `You are checking a civic help website's answer for a low-literacy user in Bengaluru Urban.
REFERENCE (English answer for the same question): ${c.english}
LOCAL ANSWER (${NAME[c.lang]}): ${c.local}
BACK-TRANSLATION by another model: ${b.english}
Words it says are untranslated: ${JSON.stringify(b.untranslated || [])}
Check: (1) wrong_meaning: the local answer says something different from the reference (offices, steps, eligibility, numbers, links), or refuses when the reference helps;
(2) untranslated: whole sentences or key words left in English / another script (URLs, phone numbers, acronyms like NFSA, CSC, RTI and place names are fine);
(3) missing: important parts of the reference are left out; (4) pension_figure: any rupee amount or income limit for a pension (not allowed).
Reply ONLY JSON: {"verdict": "pass" | "fail", "issues": [{"type": "wrong_meaning|untranslated|missing|pension_figure", "detail": "short"}]}`, 1500);
  const v = jsonOf(verdict) || { verdict: 'error', issues: [{ type: 'judge_error', detail: String(verdict).slice(0, 200) }] };
  return { back: b.english, verdict: v.verdict, issues: v.issues || [] };
}

// ---------- build cases ----------
async function cases() {
  const out = [], agentFor = () => { const a = new ChatAgent({ data }); a.ctx = { code: BLR.code, name: BLR.name, state: BLR.state }; return a; };
  const Sen = await loadStrings('en', importer);
  for (const lang of ['en', ...LANGS]) {
    const S = await loadStrings(lang, importer);
    for (const id of TILES) {
      const a = await tileAnswer(id, { tools: agentFor().tools, data, S, district: BLR, mapBase: 'https://map.voiceless.in' });
      const e = lang === 'en' ? a : await tileAnswer(id, { tools: agentFor().tools, data, S: Sen, district: BLR, mapBase: 'https://map.voiceless.in' });
      out.push({ id: 'tile:' + id, lang, local: tilePlain(a), english: tilePlain(e), body: tilePlain({ ...a, citations: [] }), englishDetail: !!a.englishDetail }); // body: without the source lines (official source names stay in English)
    }
    for (const q of QUESTIONS) {
      const a = await agentFor().ask(q[lang], lang), e = await agentFor().ask(q.en, 'en');
      out.push({ id: 'chat:' + q.id, lang, question: q[lang], local: toPlain(a), english: toPlain(e), kind: a.kind, refused: !!a.refused });
    }
    for (const p of PROFILES) { // the scheme finder ("checker") for three Bengaluru profiles; scheme details are English-only data today
      const r = await agentFor().tools.findSchemes({ code: BLR.code, occupation: p.occupation, gender: p.gender || 'any', age: p.age, limit: 6 });
      const txt = r.schemes.map(s => `${s.name}: ${s.what} ${s.who || ''}`).join('\n');
      out.push({ id: 'schemes:' + p.id, lang, local: txt, english: txt, dataEnglishOnly: true });
    }
  }
  return out;
}

const all = (await cases()).slice(0, LIMIT);
let aiError = null;
for (const c of all) {
  c.issues = detChecks(c);
  if (c.lang !== 'en' && !c.dataEnglishOnly && !NO_AI && !aiError) {
    try { const r = await aiCheck(c); c.back = r.back; c.ai = r.verdict; c.issues.push(...r.issues.map(i => ({ ...i, by: 'judge' }))); }
    catch (e) { aiError = e.message; }
  }
  c.pass = !c.issues.length;
  process.stdout.write(c.pass ? '.' : 'x');
}
const day = new Date().toISOString().slice(0, 10);
const dir = path.join(ROOT, 'tools/ai-lang-test/reports'); await mkdir(dir, { recursive: true });
const fails = all.filter(c => !c.pass);
const md = [`# AI language test, ${day}`, '', `Bengaluru Urban; languages: en, ${LANGS.join(', ')}. Writer: ${NO_AI ? 'skipped' : WRITER}; judge: ${NO_AI ? 'skipped' : JUDGE}.`,
  NO_AI ? '**AI checks skipped** (no NVIDIA_API_KEY in the environment, or --no-ai). Deterministic checks only.' : '', aiError ? `**AI checks stopped early:** ${aiError}` : '',
  '', `**${all.length - fails.length} / ${all.length} passed.** AI-built tester: it can be wrong; a native speaker should confirm the failures.`, '',
  '| Case | Lang | Result | Issues |', '|---|---|---|---|',
  ...all.map(c => `| ${c.id} | ${c.lang} | ${c.pass ? 'pass' : '**fail**'} | ${c.issues.map(i => `${i.type}: ${String(i.detail).replace(/\|/g, '/').slice(0, 140)}`).join('<br>')} |`)].join('\n');
await writeFile(path.join(dir, day + '.md'), md + '\n');
await writeFile(path.join(dir, day + '.json'), JSON.stringify({ day, writer: NO_AI ? null : WRITER, judge: NO_AI ? null : JUDGE, aiError, cases: all }, null, 1));
console.log(`\n${all.length - fails.length}/${all.length} passed. Report: tools/ai-lang-test/reports/${day}.md${NO_AI ? ' (AI checks skipped)' : ''}`);
const pf = all.filter(c => c.issues.some(i => i.type === 'pension_figure'));
if (pf.length) { console.log('Pension figure found in: ' + pf.map(c => c.id + '/' + c.lang).join(', ')); }
process.exit(process.argv.includes('--strict') && fails.length ? 1 : 0);
