// Pluggable scheme module for the phone + WhatsApp bot. All scheme content comes from the shared eligibility rules
// (vendored in ./eligibility, format documented in its README on the eligibility-checker branch): names, summaries,
// notices (e.g. "new ration card applications are suspended"), benefits, documents, where to apply, sources, and the
// question-by-question eligibility check (evaluate / nextQuestion). This file only matches, formats and runs the check.
// To plug in another rules file of the same format: createSchemeModule(otherData).
import ELIGIBILITY from './eligibility/schemes.json' with { type: 'json' };
import { t, ui, evaluate, nextQuestion, normalizeAnswer, progress, summaryText, validateRules as validateShared } from './eligibility/eligibility.js';
import { s } from '../i18n.js';

// Words people type for each scheme (the shared rules carry no keywords; a rules file may add `keywords: []`).
export const KEYWORDS = {
  ration_card: ['ration', 'ration card', 'bpl card', 'apl card', 'phh', 'antyodaya', 'nfsa', 'anna bhagya', 'राशन', 'बीपीएल', 'ಪಡಿತರ', 'ರೇಷನ್', 'ಬಿಪಿಎಲ್', 'ಅನ್ನಭಾಗ್ಯ'],
  pm_kisan: ['pm kisan', 'pm-kisan', 'pmkisan', 'kisan samman', 'kisan', 'farmer', 'farmers', 'fruits', 'किसान', 'पीएम किसान', 'ಕಿಸಾನ್', 'ರೈತ', 'ರೈತರು', 'ಫ್ರೂಟ್ಸ್'],
  old_age_pension: ['old age pension', 'old-age pension', 'pension', 'ignoaps', 'senior citizen', 'elderly', 'vruddhapya', 'sandhya suraksha', 'वृद्धावस्था', 'बुढ़ापा पेंशन', 'पेंशन', 'ವೃದ್ಧಾಪ್ಯ', 'ಪಿಂಚಣಿ', 'ವೇತನ', 'ಸಂಧ್ಯಾ ಸುರಕ್ಷಾ', 'ಹಿರಿಯ ನಾಗರಿಕ'],
};

const FACETS = {
  check: /(?<![a-z])(check|eligible|eligibility|am i eligible|can i get|qualify|test)(?![a-z])|पात्र|पात्रता|जाँच|जांच|योग्य|ಅರ್ಹ|ಅರ್ಹತೆ|ಪರೀಕ್ಷ|ಪರಿಶೀಲ/i,
  benefit: /(?<![a-z])(benefits?|amount|how much|money|rupees)(?![a-z])|कितना|कितने|लाभ|राशि|ಎಷ್ಟು|ಸೌಲಭ್ಯ|ಮೊತ್ತ/i,
  documents: /(?<![a-z])(documents?|docs?|papers?|proofs?|certificates?)(?![a-z])|दस्तावेज़|दस्तावेज|कागज़|कागज|ದಾಖಲೆ|ದಸ್ತಾವೇಜು/i,
  apply: /(?<![a-z])(where|apply|application|register|registration|how to get|office|centre|center)(?![a-z])|कहाँ|कहां|आवेदन|पंजीकरण|ಎಲ್ಲಿ|ಅರ್ಜಿ|ನೋಂದಣಿ|ಕಚೇರಿ/i,
};
const YES = /^(y|yes|yeah|haan|ha|han|ಹೌದು|हाँ|हां|हा)$/i, NO = /^(n|no|nahi|nahin|illa|ಇಲ್ಲ|नहीं|नही)$/i;
const UNSURE = /^(dk|don'?t know|do not know|not sure|unsure|maybe|pata nahi|gottilla|ಗೊತ್ತಿಲ್ಲ|पता नहीं|मालूम नहीं|नहीं पता)$/i;

export function validateRules(data) {
  let errs;
  try { errs = validateShared(data); } catch (e) { return [`rules unreadable: ${e.message}`]; }
  for (const x of data?.schemes || []) if (!(KEYWORDS[x.id] || x.keywords)) errs.push(`${x.id}: no keywords for matching`);
  return errs;
}

/** "1,20,000", "₹ 90000", "1.2 lakh", "1.2 ಲಕ್ಷ", "1.2 लाख", "60 years" -> number (or the raw text if no number). */
export function parseAmount(r) {
  const m = String(r).replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  if (!m) return r;
  const n = Number(m[1]);
  return /lakh|lac|ಲಕ್ಷ|लाख/i.test(r) ? Math.round(n * 100000) : /thousand|ಸಾವಿರ|हज़ार|हजार/i.test(r) ? Math.round(n * 1000) : n;
}

const norm = v => ` ${String(v || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
const bullets = list => list.map(v => `• ${v}`).join('\n');

export function createSchemeModule(data = ELIGIBILITY) {
  const errs = validateRules(data);
  if (errs.length) throw new Error('bad scheme rules: ' + errs.slice(0, 5).join('; '));
  const byId = new Map(data.schemes.map(x => [x.id, x]));
  const ids = data.schemes.map(x => x.id);
  const L = (o, lang) => t(o, lang, data);
  const src = (ids2) => [...new Set(ids2)].filter(i => data.sources[i]).map(i => data.sources[i].url);
  const always = (list) => (list || []).filter(x => !x.when);

  const mod = {
    data, ids,
    get: id => byId.get(id) || null,
    name: (id, lang) => L(byId.get(id)?.name, lang),
    match(text) {
      const tt = String(text || '').trim();
      if (/^\d{1,2}$/.test(tt)) return ids[Number(tt) - 1] || null;
      const n = norm(tt);
      let best = null, len = 0;
      for (const x of data.schemes) for (const k of (x.keywords || KEYWORDS[x.id] || [])) {
        const kk = norm(k);
        if (n.includes(/[a-z]/.test(k) ? kk : kk.trim()) && kk.length > len) { best = x.id; len = kk.length; }
      }
      return best;
    },
    facet(text) { for (const [f, re] of Object.entries(FACETS)) if (re.test(String(text || ''))) return f; return null; },

    /** WhatsApp text. facet null = overview; 'documents' | 'apply' = that part. Warnings (like the ration-card
     *  suspension) are always shown first. */
    text(id, lang = 'en', facet = null, hint = '') {
      const x = byId.get(id); if (!x) return '';
      const parts = [`*${L(x.name, lang)}*`];
      const warn = always(x.notices).filter(n => n.severity === 'warning');
      for (const w of warn) parts.push(`⚠️ ${L(w.text, lang)}`);
      const used = warn.flatMap(w => w.sources || []);
      if (!facet) parts.push(L(x.summary, lang));
      if (facet === 'benefit') {
        if (x.benefit) { parts.push(`*${ui('benefit', lang, data)}* (${ui('as_of', lang, data, { date: x.benefit.as_of })})\n${bullets(x.benefit.items.map(i => L(i, lang)))}`); used.push(...(x.benefit.sources || [])); }
      }
      if (!facet || facet === 'documents') {
        const docs = always(x.documents);
        parts.push(`*${ui('documents', lang, data)}*\n${bullets(docs.map(d => L(d.text, lang)))}`); used.push(...docs.flatMap(d => d.sources || []));
      }
      if (!facet || facet === 'apply') {
        const ap = x.apply || {};
        const lines = [];
        if (ap.online?.url) lines.push(`${L(ap.online.label, lang)}: ${ap.online.url}`);
        if (facet === 'apply') for (const a of ap.also || []) lines.push(`${L(a.label, lang)}: ${a.url}`);
        for (const o of ap.offices || []) lines.push(L(o.type, lang));
        if (facet === 'apply') for (const st of ap.steps || []) lines.push(L(st, lang));
        if (facet === 'apply') for (const h of ap.helplines || []) lines.push(`${L(h.label, lang)}: ${h.number}`);
        parts.push(`*${ui('how_to_apply', lang, data)}*\n${bullets(lines)}`); used.push(...(ap.steps_sources || []), ...(ap.helplines || []).flatMap(h => h.sources || []));
      }
      if (hint) parts.push(hint);
      parts.push(`${s(lang, 'source')}: ${src(used).slice(0, 4).join(' , ')} (${data.as_of})`);
      return parts.join('\n\n');
    },

    /** Calls: name, any warning, summary or the asked part, briefly; source named, no URLs. */
    spoken(id, lang = 'en', facet = null) {
      const x = byId.get(id); if (!x) return '';
      const strip = v => String(v).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
      const warn = always(x.notices).find(n => n.severity === 'warning');
      let body;
      if (facet === 'documents') body = always(x.documents).slice(0, 3).map(d => L(d.text, lang)).join('. ');
      else if (facet === 'apply') body = (x.apply?.offices || []).slice(0, 2).map(o => L(o.type, lang)).join('. ');
      else body = L(x.summary, lang).split(/(?<=[.।])\s/)[0];
      const office = x.administered_by ? L(x.administered_by, lang) : '';
      return strip(`${L(x.name, lang).replace(/\s*\(.*\)/, '')}. ${warn ? L(warn.text, lang).split(/(?<=[.।])\s/).slice(0, 2).join(' ') + ' ' : ''}${body}. ${office ? s(lang, 'sourceSpoken', office) : ''} ${facet ? '' : s(lang, 'sayMore')}`).replace(/\.\s*\./g, '.');
    },

    // ---- question-by-question eligibility check (WhatsApp) ----
    startCheck(id) { return { id, answers: {} }; },
    /** Text for the next question, or null when the check is complete. */
    question(check, lang) {
      const q = nextQuestion(check.id, check.answers, data);
      if (!q) return null;
      const p = progress(check.id, check.answers, data);
      const head = `${ui('question_of', lang, data, { n: p.n, total: p.total })}: ${L(q.text, lang)}`;
      const help = q.help ? `\n_${L(q.help, lang)}_` : '';
      if (q.type === 'number') return `${head}${help}\n${ui('enter_number', lang, data)}${q.unit ? ` (${L(q.unit, lang)})` : ''}${q.allow_unsure ? ` · ${ui('dont_know', lang, data)}` : ''}\n${s(lang, 'checkStop')}`;
      return `${head}${help}\n${q.options.map((o, i) => `${i + 1}. ${L(o.label, lang)}`).join('\n')}\n${s(lang, 'checkStop')}`;
    },
    /** Apply one reply. Returns {ok:false} if it isn't a valid answer to the current question. */
    answer(check, reply) {
      const q = nextQuestion(check.id, check.answers, data);
      if (!q) return { ok: false };
      const r = String(reply || '').trim();
      let v;
      if (q.type === 'number') v = UNSURE.test(r) ? 'unsure' : parseAmount(r);
      else if (/^\d{1,2}$/.test(r)) v = q.options[Number(r) - 1]?.value;
      else if (YES.test(r)) v = 'yes'; else if (NO.test(r)) v = 'no'; else if (UNSURE.test(r)) v = 'unsure';
      else v = q.options.find(o => Object.values(o.label).some(l => String(l).toLowerCase() === r.toLowerCase()))?.value;
      const nv = normalizeAnswer(q, v);
      if (nv === undefined) return { ok: false };
      check.answers[q.id] = nv;
      return { ok: true };
    },
    result(check, lang) {
      const r = evaluate(check.id, check.answers, data);
      return r.status === 'ok' ? summaryText(r, lang, data) : '';
    },
    needAnswer: lang => ui('need_answer', lang, data),
  };
  return mod;
}
