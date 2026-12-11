// Scheme eligibility evaluator for the voiceless.in "My District" pilot.
// Pure, dependency-free ES module: works in the browser, in Node 18+ and in a Cloudflare Worker.
// It reads the rules in schemes.json (see README.md). AI-built; not an official government service: rules can change.
//
//   import data from './schemes.json' with { type: 'json' };      // Node / Worker
//   import { evaluate, nextQuestion, summaryText, t } from './eligibility.js';
//   const r = evaluate('pm_kisan', { k_land: 'yes', k_how: 'before', ... }, data);
//
// In the browser, fetch schemes.json and call setData(json) once; then evaluate(id, answers) needs no third argument.

let DATA = null;
export function setData(d) { DATA = d; }
const need = (d) => { const x = d || DATA; if (!x) throw new Error('eligibility: no rules loaded (pass data or call setData)'); return x; };

export const VERDICTS = ['likely_eligible', 'likely_not', 'check_at_office'];
export const RULE_STATUSES = ['verified', 'changed', 'unverifiable'];

/** Pick the text for a language. Falls back to the data's fallback language (en), then to any language present. */
export function t(obj, lang, data) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  const fb = (data || DATA || {}).fallback_language || 'en';
  const v = obj[lang];
  if (typeof v === 'string' && v.trim()) return v;
  if (typeof obj[fb] === 'string' && obj[fb].trim()) return obj[fb];
  const any = Object.values(obj).find(x => typeof x === 'string' && x.trim());
  return any || '';
}

export function getScheme(schemeId, data) {
  const s = need(data).schemes.find(x => x.id === schemeId);
  if (!s) throw new Error(`eligibility: unknown scheme "${schemeId}"`);
  return s;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** Turn a raw answer into a canonical one: numbers from "1,20,000" or "₹ 120000", everything else lowercased strings. */
export function normalizeAnswer(q, v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (q && q.type === 'number') {
    if (v === 'unsure') return q.allow_unsure ? 'unsure' : undefined;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(n)) return undefined;
    if (q.min != null && n < q.min) return undefined;
    if (q.max != null && n > q.max) return undefined;
    return n;
  }
  const s = String(v).trim().toLowerCase();
  if (q && q.options && !q.options.some(o => o.value === s)) return undefined;
  return s;
}

/** Evaluate a condition tree against answers. Leaf: {q, op, value}. Group: {all:[...]} or {any:[...]} or {not: cond}. */
export function test(cond, answers) {
  if (!cond) return true;
  if (cond.all) return cond.all.every(c => test(c, answers));
  if (cond.any) return cond.any.some(c => test(c, answers));
  if (cond.not) return !test(cond.not, answers);
  const a = answers[cond.q], v = cond.value;
  switch (cond.op) {
    case 'eq': return a === v;
    case 'ne': return a !== v;
    case 'in': return Array.isArray(v) && v.includes(a);
    case 'gt': return isNum(a) && a > v;
    case 'gte': return isNum(a) && a >= v;
    case 'lt': return isNum(a) && a < v;
    case 'lte': return isNum(a) && a <= v;
    default: throw new Error(`eligibility: unknown op "${cond.op}"`);
  }
}

function cleanAnswers(scheme, raw) {
  const out = {};
  for (const q of scheme.questions) { const n = normalizeAnswer(q, raw ? raw[q.id] : undefined); if (n !== undefined) out[q.id] = n; }
  return out;
}

/** The questions that apply given the answers so far (conditional questions appear only when their show_if holds). */
export function visibleQuestions(schemeId, answers, data) {
  const s = getScheme(schemeId, data), a = cleanAnswers(s, answers);
  return s.questions.filter(q => test(q.show_if, a));
}

const refs = (c, out = new Set()) => { if (!c) return out; if (c.all) c.all.forEach(x => refs(x, out)); else if (c.any) c.any.forEach(x => refs(x, out)); else if (c.not) refs(c.not, out); else out.add(c.q); return out; };
/**
 * Where the person is in the flow: { n, total }. `total` counts every question that applies or might still apply
 * (a question is left out only when its show_if is already known to be false). It can shrink as answers come in.
 */
export function progress(schemeId, answers, data) {
  const s = getScheme(schemeId, data), a = cleanAnswers(s, answers);
  const total = s.questions.filter(q => test(q.show_if, a) || [...refs(q.show_if)].some(id => a[id] === undefined)).length;
  const answered = s.questions.filter(q => a[q.id] !== undefined && test(q.show_if, a)).length;
  return { n: Math.min(answered + 1, total), total };
}

/** The first visible question that has no answer yet, or null when every applicable question is answered. */
export function nextQuestion(schemeId, answers, data) {
  const s = getScheme(schemeId, data), a = cleanAnswers(s, answers);
  return s.questions.find(q => test(q.show_if, a) && a[q.id] === undefined) || null;
}

/**
 * evaluate(schemeId, answers, data?) -> result
 *  status: "ok" | "incomplete" (some applicable question is unanswered; `missing` lists the ids, `verdict` is null)
 *  verdict: "likely_eligible" | "likely_not" | "check_at_office"
 *  outcome: id of the matching outcome; label, reasons[], notices[], benefit, documents[], apply, sources[] as multi-language text objects.
 * Answers for questions that are hidden by show_if are ignored.
 */
export function evaluate(schemeId, answers, data) {
  const d = need(data), s = getScheme(schemeId, d), a0 = cleanAnswers(s, answers);
  const a = {};
  for (const q of s.questions) if (test(q.show_if, a0) && a0[q.id] !== undefined) a[q.id] = a0[q.id]; // drop hidden answers (in order)
  const missing = s.questions.filter(q => test(q.show_if, a) && a[q.id] === undefined).map(q => q.id);
  const base = { scheme: s.id, name: s.name, answers: a, missing };
  if (missing.length) return { ...base, status: 'incomplete', verdict: null, outcome: null };
  const o = s.outcomes.find(x => test(x.when, a));
  if (!o) throw new Error(`eligibility: no outcome matched for "${schemeId}" (rules file must end with a catch-all outcome)`);
  const keep = (x) => test(x.when, a);
  const reasons = (o.reasons || []).filter(keep).map(r => ({ text: r.text, sources: r.sources || [], source: r.source || null }));
  const notices = (s.notices || []).filter(keep).map(n => ({ severity: n.severity || 'info', text: n.text, sources: n.sources || [], source: n.source || null }));
  const documents = (s.documents || []).filter(keep);
  const used = new Set();
  const add = (ids) => (ids || []).forEach(i => used.add(i));
  reasons.forEach(r => add(r.sources)); notices.forEach(n => add(n.sources)); documents.forEach(x => add(x.sources));
  add(s.benefit && s.benefit.sources); add(s.apply && s.apply.steps_sources);
  ((s.apply && s.apply.helplines) || []).forEach(h => add(h.sources));
  const sources = [...used].filter(id => d.sources[id]).map(id => ({ id, ...d.sources[id] }));
  return { ...base, status: 'ok', verdict: o.verdict, outcome: o.id, label: o.label, rule_source: o.source || null, reasons, notices, benefit: s.benefit || null, documents, apply: s.apply || null, sources };
}

const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? vars[k] : `{${k}}`));
export const ui = (key, lang, data, vars) => fill(t(need(data).ui[key], lang, data), vars);
export const verdictLabel = (verdict, lang, data) => t(need(data).ui.verdicts[verdict], lang, data);

/** A short plain-text summary for sharing (WhatsApp wa.me link, SMS, the bot's reply). No personal answers are included. */
export function summaryText(result, lang, data, opts = {}) {
  const d = need(data);
  if (!result || result.status !== 'ok') return '';
  const L = (o) => t(o, lang, d);
  const lines = [];
  lines.push(`${ui('share_title', lang, d)}: ${L(result.name)}`);
  lines.push(`${verdictLabel(result.verdict, lang, d)}: ${L(result.label)}`);
  result.reasons.slice(0, 3).forEach(r => lines.push(`- ${L(r.text)}`));
  const w = result.notices.find(n => n.severity === 'warning');
  if (w) lines.push(`! ${L(w.text)}`);
  if (result.documents.length) lines.push(`${ui('documents', lang, d)}: ${result.documents.map(x => L(x.text)).join('; ')}`);
  const ap = result.apply;
  if (ap) {
    if (ap.offices && ap.offices.length) lines.push(`${ui('share_check_at', lang, d)}: ${ap.offices.map(o => L(o.type)).join(' / ')}`);
    if (ap.online && ap.online.url) lines.push(ap.online.url);
    (ap.helplines || []).forEach(h => lines.push(`${L(h.label)}: ${h.number}`));
  }
  if (result.benefit) lines.push(`${ui('benefit', lang, d)}: ${result.benefit.items.map(L).join(' ')} (${ui('as_of', lang, d, { date: result.benefit.as_of })})`);
  lines.push('');
  lines.push(L(d.disclaimer));
  if (opts.link) lines.push(`${ui('share_try', lang, d)} ${opts.link}`);
  return lines.join('\n');
}

/** wa.me share link for the summary. */
export function whatsappShareUrl(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }

/** Report-a-mistake link, same GitHub issue form as the rest of the site (data-error.yml). */
export function reportUrl(schemeId, repo = 'https://github.com/manish-aarmy/india-civ-map', page = 'https://voiceless.in/check/') {
  const p = new URLSearchParams({ template: 'data-error.yml', title: `[Data] Scheme checker: ${schemeId}`, where: 'Bengaluru Urban, Karnataka (scheme checker)', section: `Scheme checker: ${schemeId}`, page, version: '' });
  return `${repo}/issues/new?${p}`;
}

/** Check a rules file for structural mistakes. Returns an array of problem strings (empty = fine). Used by the unit tests. */
export function validateRules(data) {
  const bad = [];
  const langs = (data.languages || []).map(l => l.code);
  const chkText = (obj, where) => {
    if (!obj || typeof obj !== 'object') return bad.push(`${where}: text object missing`);
    for (const l of langs) if (!(typeof obj[l] === 'string' && obj[l].trim())) bad.push(`${where}: missing "${l}"`);
  };
  const chkSrc = (ids, where) => { if (!ids || !ids.length) bad.push(`${where}: no source`); (ids || []).forEach(i => { if (!data.sources[i]) bad.push(`${where}: unknown source ${i}`); }); };
  const walk = (c, qids, where) => { if (!c) return; if (c.all) c.all.forEach(x => walk(x, qids, where)); else if (c.any) c.any.forEach(x => walk(x, qids, where)); else if (c.not) walk(c.not, qids, where); else if (!qids.has(c.q)) bad.push(`${where}: condition uses unknown question ${c.q}`); };
  // every rule carries a `source` audit record: { refs[], section, checked "YYYY-MM-DD", status verified|changed|unverifiable, note? (required unless verified) }
  const chkRule = (o, where) => {
    const r = o && o.source;
    if (!r || typeof r !== 'object') return bad.push(`${where}: no source field`);
    if (!Array.isArray(r.refs) || !r.refs.length) bad.push(`${where}: source.refs empty`);
    (r.refs || []).forEach(i => { if (!data.sources[i]) bad.push(`${where}: source.refs unknown source ${i}`); });
    if (!(typeof r.section === 'string' && r.section.trim())) bad.push(`${where}: source.section missing`);
    if (!/^\d{4}-\d\d-\d\d$/.test(r.checked || '')) bad.push(`${where}: source.checked`);
    if (!RULE_STATUSES.includes(r.status)) bad.push(`${where}: source.status`);
    else if (r.status !== 'verified' && !(typeof r.note === 'string' && r.note.trim())) bad.push(`${where}: source.note required when status is ${r.status}`);
  };
  chkText(data.disclaimer, 'disclaimer');
  for (const [k, v] of Object.entries(data.ui)) { if (k === 'verdicts') for (const [vk, vv] of Object.entries(v)) chkText(vv, `ui.verdicts.${vk}`); else chkText(v, `ui.${k}`); }
  for (const [id, s] of Object.entries(data.sources)) if (!/^https:\/\//.test(s.url)) bad.push(`source ${id}: url must be https`);
  for (const s of data.schemes) {
    const qids = new Set(s.questions.map(q => q.id));
    chkText(s.name, `${s.id}.name`); chkText(s.summary, `${s.id}.summary`);
    for (const q of s.questions) {
      chkText(q.text, `${s.id}.${q.id}.text`); chkRule(q, `${s.id}.${q.id}`);
      if (q.help) chkText(q.help, `${s.id}.${q.id}.help`);
      (q.options || []).forEach(o => chkText(o.label, `${s.id}.${q.id}.option.${o.value}`));
      if (q.type === 'number') chkText(q.unit, `${s.id}.${q.id}.unit`);
      walk(q.show_if, qids, `${s.id}.${q.id}.show_if`);
    }
    const last = s.outcomes[s.outcomes.length - 1];
    if (last.when) bad.push(`${s.id}: last outcome must be a catch-all (no "when")`);
    for (const o of s.outcomes) {
      if (!VERDICTS.includes(o.verdict)) bad.push(`${s.id}.${o.id}: bad verdict`);
      chkText(o.label, `${s.id}.${o.id}.label`); chkRule(o, `${s.id}.${o.id}`); walk(o.when, qids, `${s.id}.${o.id}.when`);
      if (!o.reasons || !o.reasons.length) bad.push(`${s.id}.${o.id}: no reasons`);
      (o.reasons || []).forEach((r, i) => { chkText(r.text, `${s.id}.${o.id}.reason${i}`); chkSrc(r.sources, `${s.id}.${o.id}.reason${i}`); chkRule(r, `${s.id}.${o.id}.reason${i}`); walk(r.when, qids, `${s.id}.${o.id}.reason${i}`); });
    }
    (s.notices || []).forEach((n, i) => { chkText(n.text, `${s.id}.notice${i}`); chkSrc(n.sources, `${s.id}.notice${i}`); chkRule(n, `${s.id}.notice${i}`); walk(n.when, qids, `${s.id}.notice${i}`); });
    (s.documents || []).forEach((x, i) => { chkText(x.text, `${s.id}.doc${i}`); chkSrc(x.sources, `${s.id}.doc${i}`); chkRule(x, `${s.id}.doc${i}`); });
    s.benefit.items.forEach((x, i) => chkText(x, `${s.id}.benefit${i}`)); chkSrc(s.benefit.sources, `${s.id}.benefit`); chkRule(s.benefit, `${s.id}.benefit`);
    if (!/^\d{4}-\d\d-\d\d$/.test(s.benefit.as_of)) bad.push(`${s.id}.benefit.as_of`);
    chkText(s.apply.online.label, `${s.id}.apply.online`);
    s.apply.steps.forEach((x, i) => chkText(x, `${s.id}.apply.step${i}`)); chkSrc(s.apply.steps_sources, `${s.id}.apply.steps`); chkRule(s.apply, `${s.id}.apply`);
    s.apply.offices.forEach((o, i) => { chkText(o.type, `${s.id}.apply.office${i}`); if (o.note) chkText(o.note, `${s.id}.apply.office${i}.note`); });
    s.apply.helplines.forEach((h, i) => { chkText(h.label, `${s.id}.helpline${i}`); chkSrc(h.sources, `${s.id}.helpline${i}`); chkRule(h, `${s.id}.helpline${i}`); });
  }
  return bad;
}
