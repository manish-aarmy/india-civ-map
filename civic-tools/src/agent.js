// One chat session: deterministic guards -> brain (LLM with tools, or offline rules) -> output checks.
// Session state lives in memory only (the last district, the last few turns). Nothing is stored or logged.

import { ChatTools, TOOL_DEFS, runTool } from './tools.js';
import { OfflineBrain, toPlain } from './offline.js';
import { classify, redactPII, scrubOutput, ungroundedNumbers } from './guards.js';
import { detectSafety, safetyAnswer, detectScope, scopeAnswer } from './safety.js';
import { t } from './i18n.js';

function collectCitations(results) {
  const out = new Map();
  const walk = v => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (typeof v.source === 'string') { const k = v.source + '|' + (v.year || ''); if (!out.has(k)) out.set(k, { source: v.source, year: v.year || '', url: v.source_url }); }
    Object.values(v).forEach(walk);
  };
  walk(results);
  return [...out.values()].slice(0, 8);
}
function collectLinks(results) {
  const out = new Map();
  for (const r of results) {
    if (r?.page) out.set(r.page, { label: `District page: ${r.district || ''}`.trim(), url: r.page });
    for (const d of r?.districts || []) if (d.page) out.set(d.page, { label: `District page: ${d.name}`, url: d.page });
  }
  return [...out.values()].slice(0, 5);
}

export class ChatAgent {
  /** @param {{data: import('./data.js').DataSource, llm?: any}} opts */
  constructor({ data, llm = null }) {
    this.tools = new ChatTools(data);
    this.offline = new OfflineBrain(this.tools);
    this.llm = llm;
    this.ctx = {}; this.history = [];
  }
  setLLM(llm) { this.llm = llm; }
  reset() { this.ctx = {}; this.history = []; }

  async ask(raw, lang = 'en') {
    const { text, removed } = redactPII(String(raw || '').slice(0, 600));
    const pre = removed ? [t(lang, 'pii')] : [];
    const a = await this._answer(text, lang);
    a.notes = [...pre, ...(a.notes || [])];
    a.text = scrubOutput(a.text);
    if (a.blocks) a.blocks = a.blocks.map(b => (b.items ? { ...b, items: b.items.map(scrubOutput) } : b.text ? { ...b, text: scrubOutput(b.text) } : b));
    a.links = (a.links || []).filter(l => /^https:\/\//.test(l.url || ''));
    if (a.actions) a.actions = a.actions.filter(l => /^tel:\d{3,5}$/.test(l.url || ''));
    this.history.push({ role: 'user', content: text }, { role: 'assistant', content: toPlain(a).slice(0, 600) });
    this.history = this.history.slice(-8);
    return a;
  }

  async _answer(text, lang) {
    // Safety first: helplines before any AI, statistics or district matching.
    const safe = detectSafety(text);
    if (safe) return safetyAnswer(safe, lang);
    const kind = classify(text);
    if (kind === 'self_harm') return safetyAnswer('self_harm', lang);
    if (kind === 'emergency') return safetyAnswer('emergency', lang);
    // Bounded fallback: prompt injection, political advice, and how-to pointers (ration card) are answered
    // here, with no district lookup, so "Did you mean Pali?" style guesses never appear.
    const scope = detectScope(text);
    if (scope && scope !== 'out_of_scope') return scopeAnswer(scope, lang);
    // 'out_of_scope' is decided inside the offline engine, after it has looked for a district name.
    if (kind === 'blocked') return { kind: 'blocked', refused: true, text: t(lang, 'blocked') };
    if (kind === 'officer') {
      const r = await this.offline.resolveOne(text, this.ctx);
      if (r.status !== 'found') return this.offline.districtProblem(r, lang);
      const res = await this.tools.getOffices({ code: r.district.code });
      Object.assign(this.ctx, { code: r.district.code, name: r.district.name, state: r.district.state });
      const a = this.offline.officesAnswer(res, r.district, lang, ['get_offices']);
      return { ...a, kind: 'officer', refused: true, text: `${t(lang, 'officer')} ${res.whos_who_page || res.district_website || ''}`.trim() };
    }
    // Out-of-scope questions never reach the AI: the offline engine checks for a named district first.
    const fb = await this.offline.boundedFallback(text, this.ctx, lang);
    if (fb) return fb;
    if (!this.llm) return this.offline.answer(text, this.ctx, lang);
    try {
      const r = await this.llm.run({ history: this.history, user: text, lang, ctx: this.ctx, tools: TOOL_DEFS, runTool: (n, a) => runTool(this.tools, n, a) });
      const bad = ungroundedNumbers(r.text, r.toolResults);
      if (!r.text || bad.length) {
        const f = await this.offline.answer(text, this.ctx, lang);
        return { ...f, notes: [t(lang, 'unverified')], engine: 'offline-fallback', rejected: bad };
      }
      const last = [...r.toolResults].reverse().find(x => x?.district && x?.code);
      if (last) Object.assign(this.ctx, { code: last.code, name: last.district, state: last.state });
      return { kind: 'llm', engine: this.llm.provider, text: r.text, citations: collectCitations(r.toolResults), links: collectLinks(r.toolResults), tools: r.toolsUsed };
    } catch (e) {
      const f = await this.offline.answer(text, this.ctx, lang);
      return { ...f, notes: [e.code === 429 ? 'The free AI quota is used up for now.' : t(lang, 'err')], engine: 'offline-fallback' };
    }
  }
}
