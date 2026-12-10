import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSchemeModule, validateRules, parseAmount } from '../src/schemes/index.js';
import { LANG_ORDER } from '../src/i18n.js';

test('shared eligibility rules (vendored) validate and cover the three pilot schemes in kn/hi/en', () => {
  const m = createSchemeModule();
  assert.deepEqual(m.ids, ['ration_card', 'pm_kisan', 'old_age_pension']);
  for (const id of m.ids) for (const lang of LANG_ORDER) assert.ok(m.get(id).name[lang], `${id}.name.${lang}`);
});

test('vendored copy matches data/eligibility when it exists in the repo', async () => {
  for (const f of ['schemes.json', 'eligibility.js']) {
    let shared; try { shared = await readFile(new URL(`../../data/eligibility/${f}`, import.meta.url), 'utf8'); } catch { continue; }
    assert.equal(await readFile(new URL(`../src/schemes/eligibility/${f}`, import.meta.url), 'utf8'), shared, `${f} drifted: copy data/eligibility/${f} into phone/src/schemes/eligibility/`);
  }
});

test('the ration card overview always shows the suspension warning first', () => {
  const m = createSchemeModule();
  for (const lang of LANG_ORDER) {
    const t = m.text('ration_card', lang);
    const warn = t.indexOf('⚠️');
    assert.ok(warn > 0 && warn < 200, `${lang}: warning near the top`);
  }
  assert.match(m.spoken('ration_card', 'en'), /temporarily suspended/);
});

test('rules are pluggable: bad rules are refused', () => {
  assert.ok(validateRules({ schemes: [] }).length);
  assert.throws(() => createSchemeModule({ schemes: [] }));
});

test('matching: numbers, keywords in three languages, facets; amounts', () => {
  const m = createSchemeModule();
  assert.equal(m.match('1'), 'ration_card'); assert.equal(m.match('4'), null);
  assert.equal(m.match('PM Kisan status'), 'pm_kisan');
  assert.equal(m.match('ಪಡಿತರ ಚೀಟಿ'), 'ration_card');
  assert.equal(m.match('बुढ़ापा पेंशन'), 'old_age_pension');
  assert.equal(m.facet('what documents'), 'documents');
  assert.equal(m.facet('ಎಲ್ಲಿ ಅರ್ಜಿ'), 'apply');
  assert.equal(m.facet('am I eligible'), 'check');
  assert.equal(parseAmount('1.2 lakh'), 120000); assert.equal(parseAmount('₹ 90,000'), 90000); assert.equal(parseAmount('1.5 ಲಕ್ಷ'), 150000);
});
