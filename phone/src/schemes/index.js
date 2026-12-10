// Pluggable scheme module. Everything scheme-specific lives in a rules object (JSON); this file only matches,
// validates and formats. To plug in the shared eligibility rules: pass their JSON to createSchemeModule(), or add an
// adapter that maps it to this shape (format "voiceless-scheme-rules/v0"):
//   { region, checked, schemes: [{ id, names{lang}, keywords[], eligibility{lang:[]}, not_eligible{lang:[]},
//     documents{lang:[]}, apply{lang:[]}, spoken_source{lang}, sources:[{name,url}] }] }
// A rules file can carry any set of languages; a missing language falls back to English.
import PILOT from './pilot-bengaluru-urban.json' with { type: 'json' };
import { s } from '../i18n.js';

const FACETS = {
  documents: /(?<![a-z])(documents?|docs?|papers?|proofs?|certificates?)(?![a-z])|दस्तावेज़|दस्तावेज|कागज़|कागज|ದಾಖಲೆ|ದಸ್ತಾವೇಜು/i,
  apply: /(?<![a-z])(where|apply|application|register|registration|how to get|office|centre|center)(?![a-z])|कहाँ|कहां|आवेदन|पंजीकरण|ಎಲ್ಲಿ|ಅರ್ಜಿ|ನೋಂದಣಿ|ಕಚೇರಿ/i,
  eligibility: /(?<![a-z])(eligible|eligibility|who can|can i get|qualify|criteria)(?![a-z])|पात्र|योग्य|कौन ले|ಅರ್ಹ|ಯಾರು ಪಡೆಯ/i,
};

export function validateRules(r) {
  const errs = [];
  if (!r || !Array.isArray(r.schemes) || !r.schemes.length) errs.push('schemes[] missing');
  for (const x of r?.schemes || []) {
    for (const k of ['id', 'names', 'keywords', 'eligibility', 'documents', 'apply', 'sources']) if (!x[k]) errs.push(`${x.id || '?'}: ${k} missing`);
    if (!x.names?.en) errs.push(`${x.id}: names.en missing`);
    for (const k of ['eligibility', 'documents', 'apply']) if (x[k] && !Array.isArray(x[k].en)) errs.push(`${x.id}: ${k}.en must be a list`);
    for (const src of x.sources || []) if (!/^https:\/\/[^/]*\.(gov\.in|nic\.in)\//.test(src.url || '')) errs.push(`${x.id}: source must be an official https .gov.in/.nic.in page: ${src.url}`);
  }
  return errs;
}

const pick = (obj, lang) => (obj?.[lang] ?? obj?.en);
const norm = t => ` ${String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;

export function createSchemeModule(rules = PILOT) {
  const errs = validateRules(rules);
  if (errs.length) throw new Error('bad scheme rules: ' + errs.join('; '));
  const byId = new Map(rules.schemes.map(x => [x.id, x]));
  const ids = rules.schemes.map(x => x.id);

  return {
    rules, ids,
    get(id) { return byId.get(id) || null; },
    /** Menu number ("1".."n") or keyword -> scheme id. Longest keyword wins, so "pm kisan" beats "kisan". */
    match(text) {
      const t = String(text || '').trim();
      if (/^\d{1,2}$/.test(t)) return ids[Number(t) - 1] || null;
      const n = norm(t);
      let best = null, len = 0;
      for (const x of rules.schemes) for (const k of x.keywords) {
        const kk = norm(k);
        const hit = /[a-z]/.test(k) ? n.includes(kk) : n.includes(kk.trim());
        if (hit && kk.length > len) { best = x.id; len = kk.length; }
      }
      return best;
    },
    facet(text) { for (const [f, re] of Object.entries(FACETS)) if (re.test(String(text || ''))) return f; return null; },

    /** WhatsApp/SMS text. facet=null gives the full card (eligibility, documents, where to apply, sources). */
    text(id, lang = 'en', facet = null) {
      const x = byId.get(id); if (!x) return '';
      const list = k => (pick(x[k], lang) || []).map(v => `• ${v}`).join('\n');
      const parts = [`*${pick(x.names, lang)}*`];
      const want = facet ? [facet] : ['eligibility', 'documents', 'apply'];
      if (want.includes('eligibility')) { parts.push(`*${s(lang, 'eligibility')}*\n${list('eligibility')}`); if (x.not_eligible) parts.push(`*${s(lang, 'notEligible')}*\n${list('not_eligible')}`); }
      if (want.includes('documents')) parts.push(`*${s(lang, 'documents')}*\n${list('documents')}`);
      if (want.includes('apply')) parts.push(`*${s(lang, 'apply')}*\n${list('apply')}`);
      parts.push(`${s(lang, 'source')}: ${x.sources.map(v => v.url).join(' , ')} (${rules.checked})`);
      return parts.join('\n\n');
    },

    /** Short spoken version for calls: two or three sentences, then the source by name (no URLs). */
    spoken(id, lang = 'en', facet = null) {
      const x = byId.get(id); if (!x) return '';
      const f = facet || 'eligibility';
      const items = (pick(x[f === 'eligibility' ? 'eligibility' : f], lang) || []).slice(0, f === 'eligibility' ? 2 : 3);
      const say = items.map(v => v.replace(/https?:\/\/\S+/g, '').replace(/([a-z0-9-]+)\.(kar\.nic\.in|karnataka\.gov\.in|gov\.in)/gi, (m, a, b) => `${a} dot ${b.replace(/\./g, ' dot ')}`)).join(' ');
      return `${pick(x.names, lang).replace(/\s*\(.*\)/, '')}. ${say} ${s(lang, 'sourceSpoken', pick(x.spoken_source, lang) || x.sources[0].name)} ${f === 'eligibility' ? s(lang, 'sayMore') : ''}`.replace(/\s+/g, ' ').trim();
    },
  };
}
