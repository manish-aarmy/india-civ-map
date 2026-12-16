// Unit tests for data/eligibility (rules file + evaluator). Run: node --test tests/eligibility.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, nextQuestion, progress, visibleQuestions, validateRules, t, summaryText, whatsappShareUrl, reportUrl, normalizeAnswer, setData, test as cond } from '../data/eligibility/eligibility.js';

const data = JSON.parse(readFileSync(new URL('../data/eligibility/schemes.json', import.meta.url), 'utf8'));
const ev = (id, a) => evaluate(id, a, data);

// ---- rules file ----
test('rules file is structurally valid (every text in kn/hi/en, every rule has a source, conditions use known questions)', () => {
  assert.deepEqual(validateRules(data), []);
});
test('three languages, Kannada default, English fallback', () => {
  assert.deepEqual(data.languages.map(l => l.code), ['kn', 'hi', 'en']);
  assert.equal(data.default_language, 'kn'); assert.equal(data.fallback_language, 'en');
  assert.match(data.languages.find(l => l.code === 'kn').status, /machine-drafted/);
  assert.match(data.languages.find(l => l.code === 'hi').status, /machine-drafted/);
});
test('disclaimer text in all languages', () => {
  assert.equal(data.disclaimer.en, 'Built with AI, not an official government service; rules can change, confirm at the office');
  assert.match(data.disclaimer.kn, /[\u0C80-\u0CFF]/); assert.match(data.disclaimer.hi, /[\u0900-\u097F]/);
});
test('Kannada and Hindi texts really use their scripts', () => {
  const bad = [];
  const walk = (o, p) => { if (o && typeof o === 'object') { if (typeof o.kn === 'string' && typeof o.en === 'string') { if (!/[\u0C80-\u0CFF]/.test(o.kn)) bad.push(p + '.kn'); if (!/[\u0900-\u097F]/.test(o.hi)) bad.push(p + '.hi'); } else for (const [k, v] of Object.entries(o)) walk(v, p + '.' + k); } };
  walk(data.schemes, 'schemes'); walk(data.ui, 'ui');
  assert.deepEqual(bad, []);
});
test('no caste, religion, crime or affidavit questions or rules', () => {
  const words = /\b(caste|religion|religious|hindu|muslim|christian|sikh|dalit|obc|scheduled (caste|tribe)|SC\/ST|tribe|tribal|PVTG|crime|criminal|FIR|affidavit|HIV|AIDS|disab|health)\b/i;
  const hits = [];
  for (const s of data.schemes) {
    for (const q of s.questions) { const blob = JSON.stringify([q.text, q.help, q.options]); if (words.test(blob)) hits.push(`${s.id}.${q.id}`); }
    for (const o of s.outcomes) if (words.test(JSON.stringify(o.when || {}))) hits.push(`${s.id}.${o.id}.when`);
  }
  assert.deepEqual(hits, []);
});
test('no personal phone numbers: only office-level helplines (1967, 155261, 1800-11-5526)', () => {
  const nums = data.schemes.flatMap(s => s.apply.helplines.map(h => h.number));
  assert.deepEqual(nums.sort(), ['1800-11-5526', '155261', '1967'].sort());
  assert.ok(!/\b[6-9]\d{9}\b/.test(JSON.stringify(data)), 'no 10-digit mobile-like numbers');
});

// ---- language fallback ----
test('t() falls back to English when a translation is missing', () => {
  assert.equal(t({ en: 'Hello', kn: '', hi: 'नमस्ते' }, 'kn', data), 'Hello');
  assert.equal(t({ en: 'Hello', hi: 'नमस्ते' }, 'kn', data), 'Hello');
  assert.equal(t({ en: 'Hello', kn: 'ಹಲೋ' }, 'kn', data), 'ಹಲೋ');
  assert.equal(t({ en: 'Hello' }, 'fr', data), 'Hello'); // a language we do not have yet
  assert.equal(t(undefined, 'kn', data), '');
});

// ---- answer handling ----
test('normalizeAnswer: numbers with rupee signs and commas, bounds, unsure', () => {
  const q = { type: 'number', min: 0, max: 1000000, allow_unsure: true };
  assert.equal(normalizeAnswer(q, '₹1,20,000'), 120000); assert.equal(normalizeAnswer(q, 'unsure'), 'unsure');
  assert.equal(normalizeAnswer(q, '-5'), undefined); assert.equal(normalizeAnswer(q, 'abc'), undefined);
  assert.equal(normalizeAnswer({ type: 'number', allow_unsure: false }, 'unsure'), undefined);
  assert.equal(normalizeAnswer({ type: 'yesno', options: [{ value: 'yes' }, { value: 'no' }] }, 'YES'), 'yes');
  assert.equal(normalizeAnswer({ type: 'yesno', options: [{ value: 'yes' }, { value: 'no' }] }, 'maybe'), undefined);
});
test('condition operators', () => {
  const a = { x: 5, y: 'yes' };
  assert.ok(cond({ q: 'x', op: 'gte', value: 5 }, a)); assert.ok(!cond({ q: 'x', op: 'gt', value: 5 }, a));
  assert.ok(cond({ q: 'x', op: 'lt', value: 6 }, a)); assert.ok(cond({ q: 'y', op: 'in', value: ['yes', 'no'] }, a));
  assert.ok(!cond({ q: 'z', op: 'gt', value: 1 }, a)); assert.ok(cond({ q: 'z', op: 'ne', value: 'yes' }, a));
  assert.ok(cond({ not: { q: 'y', op: 'eq', value: 'no' } }, a));
});
test('incomplete answers give status "incomplete" and no verdict', () => {
  const r = ev('pm_kisan', { k_land: 'yes' });
  assert.equal(r.status, 'incomplete'); assert.equal(r.verdict, null); assert.ok(r.missing.includes('k_how'));
});
test('nextQuestion walks the flow and hides questions that do not apply', () => {
  assert.equal(nextQuestion('pm_kisan', {}, data).id, 'k_land');
  assert.equal(nextQuestion('pm_kisan', { k_land: 'no' }, data), null); // nothing else to ask
  assert.equal(nextQuestion('pm_kisan', { k_land: 'yes' }, data).id, 'k_how');
  assert.equal(nextQuestion('old_age_pension', { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'yes' }, data), null); // BPL card is enough: work is not asked
  assert.equal(nextQuestion('old_age_pension', { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'no' }, data).id, 'p_work');
  assert.equal(nextQuestion('old_age_pension', { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'no', p_work: 'weaver' }, data), null);
  assert.equal(visibleQuestions('old_age_pension', { p_karnataka: 'yes', p_age: 55 }, data).map(q => q.id).join(), 'p_karnataka,p_age');
});
test('progress counts questions that still may apply, and shrinks when some are ruled out', () => {
  assert.deepEqual(progress('pm_kisan', {}, data), { n: 1, total: 9 });
  assert.deepEqual(progress('pm_kisan', { k_land: 'no' }, data), { n: 1, total: 1 });
  assert.deepEqual(progress('pm_kisan', { k_land: 'yes', k_how: 'before' }, data), { n: 3, total: 9 });
  assert.deepEqual(progress('old_age_pension', { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'yes' }, data), { n: 4, total: 4 });
});
test('unknown scheme throws', () => { assert.throws(() => ev('nope', {}), /unknown scheme/); });
test('setData lets callers omit the data argument', () => { setData(data); assert.equal(evaluate('pm_kisan', { k_land: 'no' }).verdict, 'likely_not'); });

// ---- PM-Kisan ----
const KOK = { k_land: 'yes', k_how: 'before', k_inst: 'no', k_post: 'no', k_govt: 'no', k_tax: 'no', k_prof: 'no', k_nri: 'no', k_dup: 'no' };
test('PM-Kisan: landholder with no exclusion is likely eligible', () => {
  const r = ev('pm_kisan', KOK); assert.equal(r.verdict, 'likely_eligible'); assert.equal(r.outcome, 'eligible');
  assert.ok(r.benefit.items[0].en.includes('₹6,000')); assert.equal(r.benefit.as_of, '2026-12-12');
});
test('PM-Kisan: no land in own name is likely not eligible', () => { assert.equal(ev('pm_kisan', { k_land: 'no' }).verdict, 'likely_not'); });
test('PM-Kisan: land bought after 1 Feb 2019 is likely not eligible; inherited is fine', () => {
  assert.equal(ev('pm_kisan', { ...KOK, k_how: 'after' }).verdict, 'likely_not');
  const r = ev('pm_kisan', { ...KOK, k_how: 'inherited' }); assert.equal(r.verdict, 'likely_eligible'); assert.ok(r.notices.some(n => /inheritance/.test(n.text.en)));
});
for (const [k, label] of [['k_inst', 'institutional holder'], ['k_post', 'constitutional post / minister / MP / MLA'], ['k_govt', 'government employee'], ['k_tax', 'income tax payer'], ['k_prof', 'registered professional'], ['k_nri', 'NRI'], ['k_dup', 'another member already receives']]) {
  test(`PM-Kisan exclusion: ${label}`, () => { const r = ev('pm_kisan', { ...KOK, [k]: 'yes' }); assert.equal(r.verdict, 'likely_not'); assert.equal(r.reasons.length, 1); assert.ok(r.reasons[0].sources.length > 0); });
}
test('PM-Kisan: several exclusions list every reason', () => { assert.equal(ev('pm_kisan', { ...KOK, k_tax: 'yes', k_govt: 'yes' }).reasons.length, 2); });
test('PM-Kisan: "I don\'t know" gives check at office, but a certain exclusion still wins', () => {
  assert.equal(ev('pm_kisan', { ...KOK, k_tax: 'unsure' }).verdict, 'check_at_office');
  assert.equal(ev('pm_kisan', { ...KOK, k_how: 'unsure' }).verdict, 'check_at_office');
  assert.equal(ev('pm_kisan', { ...KOK, k_tax: 'unsure', k_govt: 'yes' }).verdict, 'likely_not');
});

// ---- Ration card ----
const RK = { r_karnataka: 'yes', r_has_card: 'no', r_income: 90000, r_employee: 'no', r_tax: 'no', r_vehicle: 'no', r_house: 'no', r_land: 'no', r_aay: 'no' };
test('Ration card: within the limits is likely eligible for Priority Household, with the "new applications suspended" warning', () => {
  const r = ev('ration_card', RK); assert.equal(r.verdict, 'likely_eligible'); assert.equal(r.outcome, 'phh');
  const w = r.notices.find(n => n.severity === 'warning'); assert.ok(w && /suspended/.test(w.text.en)); assert.ok(w.sources.includes('ahara_nrc'));
});
test('Ration card: AAY group gives the AAY label', () => { const r = ev('ration_card', { ...RK, r_aay: 'yes' }); assert.equal(r.verdict, 'likely_eligible'); assert.equal(r.outcome, 'aay'); });
test('Ration card: income exactly ₹1,20,000 is within the limit, ₹1,20,001 is not', () => {
  assert.equal(ev('ration_card', { ...RK, r_income: 120000 }).verdict, 'likely_eligible');
  assert.equal(ev('ration_card', { ...RK, r_income: 120001 }).verdict, 'likely_not');
});
for (const k of ['r_employee', 'r_tax', 'r_vehicle', 'r_house', 'r_land']) test(`Ration card exclusion: ${k}`, () => { const r = ev('ration_card', { ...RK, [k]: 'yes' }); assert.equal(r.verdict, 'likely_not'); assert.equal(r.reasons.length, 1); });
test('Ration card: unknown income or exclusion answers give check at office', () => {
  assert.equal(ev('ration_card', { ...RK, r_income: 'unsure' }).verdict, 'check_at_office');
  assert.equal(ev('ration_card', { ...RK, r_vehicle: 'unsure' }).verdict, 'check_at_office');
  assert.equal(ev('ration_card', { ...RK, r_vehicle: 'yes', r_tax: 'unsure' }).verdict, 'likely_not');
});
test('Ration card: living outside Karnataka stops the questions', () => {
  assert.equal(nextQuestion('ration_card', { r_karnataka: 'no' }, data), null);
  assert.equal(ev('ration_card', { r_karnataka: 'no' }).verdict, 'likely_not');
});
test('Ration card: existing card holder gets the status/corrections notice', () => { assert.ok(ev('ration_card', { ...RK, r_has_card: 'yes' }).notices.some(n => /already have a card/.test(n.text.en))); });

// ---- Old-age pension ----
const PK = { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'yes' };
test('Pension: 60+ with a BPL card is likely eligible (IGNOAPS)', () => { const r = ev('old_age_pension', PK); assert.equal(r.verdict, 'likely_eligible'); assert.equal(r.outcome, 'ignoaps'); assert.ok(r.benefit.items.some(i => /₹200/.test(i.en) && /₹500/.test(i.en))); });
test('Pension: under 60 is likely not eligible; exactly 60 is fine', () => {
  assert.equal(ev('old_age_pension', { p_karnataka: 'yes', p_age: 59 }).verdict, 'likely_not');
  assert.equal(ev('old_age_pension', { ...PK, p_age: 60 }).verdict, 'likely_eligible');
});
test('Pension: another pension goes to the office (the only source is an older, machine-translated page), not a flat "no"', () => {
  const r = ev('old_age_pension', { p_karnataka: 'yes', p_age: 70, p_other: 'yes' });
  assert.equal(r.verdict, 'check_at_office'); assert.equal(r.outcome, 'other_pension'); assert.equal(r.reasons[0].source.status, 'changed');
  assert.match(r.reasons[0].text.en, /older official page/);
});
test('Pension: Sandhya Suraksha age-and-group matches are sent to the office to confirm the income limit', () => {
  const base = { p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'no', p_work: 'weaver' };
  const r = ev('old_age_pension', base);
  assert.equal(r.outcome, 'sandhya_office'); assert.equal(r.verdict, 'check_at_office');
  assert.match(r.reasons[0].text.en, /confirm the current income limit at the office/);
  assert.equal(ev('old_age_pension', { ...base, p_work: 'none' }).verdict, 'likely_not');
  assert.equal(ev('old_age_pension', { ...base, p_age: 62 }).verdict, 'likely_not'); // Sandhya Suraksha starts above 65; no BPL card
  for (const p_income of ['10000', '50000', '200000', 'unsure']) {
    assert.equal(ev('old_age_pension', { ...base, p_income }).outcome, 'sandhya_office');
  }
});
test('Pension: BPL status unknown means check at office; no BPL card and no Sandhya match is likely not', () => {
  assert.equal(ev('old_age_pension', { p_karnataka: 'yes', p_age: 62, p_other: 'no', p_bpl: 'unsure' }).verdict, 'check_at_office');
  assert.equal(ev('old_age_pension', { p_karnataka: 'yes', p_age: 62, p_other: 'no', p_bpl: 'no' }).verdict, 'likely_not');
});

// ---- source audit (12 Dec 2026) ----
const allRules = () => {
  const out = [];
  for (const sc of data.schemes) {
    const add = (o, what) => out.push([`${sc.id}.${what}`, o]);
    sc.questions.forEach(q => add(q, `q.${q.id}`));
    sc.outcomes.forEach(o => { add(o, `o.${o.id}`); o.reasons.forEach((r, i) => add(r, `o.${o.id}.r${i}`)); });
    (sc.notices || []).forEach((n, i) => add(n, `n${i}`)); sc.documents.forEach((d, i) => add(d, `doc${i}`));
    add(sc.benefit, 'benefit'); add(sc.apply, 'apply'); sc.apply.helplines.forEach((h, i) => add(h, `hl${i}`));
  }
  return out;
};
test('source audit: every question, outcome, reason, notice, document, benefit, apply block and helpline has a `source` record (refs, section, checked date, status)', () => {
  const rules = allRules(); assert.ok(rules.length >= 100, `only ${rules.length} rules`);
  for (const [where, o] of rules) {
    assert.ok(o.source, `${where}: no source`);
    assert.ok(o.source.refs.length > 0 && o.source.refs.every(r => data.sources[r]), `${where}: refs`);
    assert.ok(o.source.section.length > 10, `${where}: section`);
    assert.match(o.source.checked, /^2026-12-1[0-9]$/, `${where}: checked`);
    assert.ok(['verified', 'changed', 'unverifiable'].includes(o.source.status), `${where}: status`);
    if (o.source.status !== 'verified') assert.ok(o.source.note && o.source.note.length > 20, `${where}: a note is required when the status is not verified`);
  }
});
test('source audit: validateRules rejects a rule with no source, an unknown ref, or a changed/unverifiable status without a note', () => {
  const bad = JSON.parse(JSON.stringify(data));
  delete bad.schemes[0].questions[0].source;
  bad.schemes[0].outcomes[0].source.refs = ['nope'];
  bad.schemes[1].questions[0].source.status = 'unverifiable'; delete bad.schemes[1].questions[0].source.note;
  const msgs = validateRules(bad).join(' | ');
  assert.match(msgs, /no source field/); assert.match(msgs, /unknown source nope/); assert.match(msgs, /note required/);
});
test('source audit: anything marked unverifiable only ever leads to "check at the office"', () => {
  for (const sc of data.schemes) for (const o of sc.outcomes) if (o.source.status === 'unverifiable') assert.equal(o.verdict, 'check_at_office', `${sc.id}.${o.id}`);
  const un = allRules().filter(([, o]) => o.source.status === 'unverifiable').map(([w]) => w);
  assert.ok(!un.some(w => w.startsWith('old_age_pension.')), 'pension rules use check-at-office instead of an unverifiable income band');
  assert.ok(!data.schemes.find(s => s.id === 'old_age_pension').questions.some(q => q.id === 'p_income'), 'the pension income question was removed');
});
test('source audit: the BPL limit stays ₹1.20 lakh (₹3 lakh is only proposed); a family above it is told the limit can be revised', () => {
  const incomeLimits = JSON.stringify(data.schemes[0].outcomes.map(o => o.when)).match(/"r_income","op":"(?:gt|lte|gte|lt)","value":(\d+)/g).map(x => +x.split(':').pop());
  assert.ok(incomeLimits.length >= 1 && incomeLimits.every(v => v === 120000), `ration income limits: ${incomeLimits}`);
  assert.ok(data.schemes[0].questions.find(q => q.id === 'r_income').source.note.includes('no order has been issued'));
  const r = ev('ration_card', { ...RK, r_income: 150000 });
  assert.equal(r.verdict, 'likely_not'); assert.ok(r.notices.some(n => /can be revised/.test(n.text.en)));
  assert.ok(!ev('ration_card', RK).notices.some(n => /can be revised/.test(n.text.en)), 'not shown to a family within the limit');
});
test('source audit: ration card warning carries the portal dates and the home-page "March 2023" banner', () => {
  const w = ev('ration_card', RK).notices.find(n => n.severity === 'warning');
  assert.match(w.text.en, /12 Dec 2026/); assert.match(w.text.en, /31 March 2027/); assert.match(w.text.en, /March 2023/);
  assert.deepEqual(w.sources, ['ahara_nrc', 'ahara_home']); assert.equal(w.source.status, 'changed');
});
test('source audit: Karnataka pension amounts come from the 2025 Karnataka publication (₹600 / ₹1,200), not the 2021 senior-citizen PDF (₹600 / ₹1,000)', () => {
  const b = ev('old_age_pension', PK).benefit;
  assert.ok(b.items.some(i => /₹600/.test(i.en) && /₹1,200/.test(i.en) && /20 May 2025/.test(i.en)));
  assert.ok(!b.items.some(i => /₹1,000/.test(i.en)));
  assert.ok(b.sources.includes('gok_pension_table') && !b.sources.includes('dwdsc_senior')); assert.ok(!data.sources.dwdsc_senior);
  for (const l of ['kn', 'hi']) assert.ok(b.items.some(i => /1,200/.test(i[l])), l);
});
test('source audit: the unreachable NSAP portal is not linked or cited; PM-Kisan helpline cites only the release that contains it', () => {
  assert.ok(!data.sources.nsap_portal); assert.ok(!data.schemes.some(sc => (sc.apply.also || []).some(a => /nsap\.nic\.in/.test(a.url)) || /nsap\.nic\.in/.test(sc.apply.online.url)));
  assert.deepEqual(data.schemes[1].apply.helplines.map(h => h.sources), [['pib_pmk_helpline'], ['pib_pmk_helpline']]);
  const bank = data.schemes[1].documents.find(d => /Bank account/.test(d.text.en));
  assert.ok(!/own name/.test(bank.text.en) && bank.source.status === 'changed');
});
test('source audit: every cited URL is https on a government domain and was checked on or after 10 Dec 2026', () => {
  for (const [id, s] of Object.entries(data.sources)) {
    assert.match(s.url, /^https:\/\/[a-z0-9.-]*\.(gov\.in|nic\.in)\//, id); assert.ok(s.checked >= '2026-12-10', id);
  }
});

// ---- output ----
test('every result carries sources with https URLs, and every reason has a source', () => {
  for (const [id, a] of [['pm_kisan', KOK], ['ration_card', RK], ['old_age_pension', PK]]) {
    const r = ev(id, a); assert.ok(r.sources.length >= 2);
    for (const s of r.sources) assert.match(s.url, /^https:\/\//);
    for (const x of r.reasons) assert.ok(x.sources.length > 0);
  }
});
test('summaryText: three languages, disclaimer included, no answers echoed, English fallback works for a new language code', () => {
  const r = ev('ration_card', RK);
  for (const [lang, re] of [['kn', /[\u0C80-\u0CFF]/], ['hi', /[\u0900-\u097F]/], ['en', /Likely eligible/]]) { const s = summaryText(r, lang, data); assert.match(s, re); assert.ok(s.includes(data.disclaimer[lang])); assert.ok(!s.includes('90000')); }
  assert.match(summaryText(r, 'ta', data), /Likely eligible/); // Tamil not added yet: falls back to English
  assert.equal(summaryText({ status: 'incomplete' }, 'en', data), '');
});
test('WhatsApp share link and report link', () => {
  const u = whatsappShareUrl('a b&c'); assert.equal(u, 'https://wa.me/?text=a%20b%26c');
  const rep = reportUrl('pm_kisan'); assert.match(rep, /^https:\/\/github\.com\/manish-aarmy\/india-civ-map\/issues\/new\?/); assert.match(rep, /template=data-error\.yml/);
});
