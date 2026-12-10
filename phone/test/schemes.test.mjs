import test from 'node:test';
import assert from 'node:assert/strict';
import { createSchemeModule, validateRules } from '../src/schemes/index.js';
import { LANG_ORDER } from '../src/i18n.js';

test('pilot rules validate; every scheme has every pilot language and official sources', () => {
  const m = createSchemeModule();
  assert.deepEqual(m.ids, ['ration_card', 'pm_kisan', 'old_age_pension']);
  for (const id of m.ids) {
    const x = m.get(id);
    for (const lang of LANG_ORDER) for (const k of ['names', 'eligibility', 'documents', 'apply', 'spoken_source']) assert.ok(x[k][lang], `${id}.${k}.${lang}`);
    for (const k of ['eligibility', 'documents', 'apply']) assert.equal(x[k].kn.length, x[k].en.length, `${id}.${k}: same number of points in kn and en`);
  }
});

test('rules are pluggable: another rules object works, bad ones are refused', () => {
  const custom = { checked: '2027-01-01', schemes: [{ id: 'x', names: { en: 'X scheme' }, keywords: ['xyz'], eligibility: { en: ['Anyone'] }, documents: { en: ['Aadhaar'] }, apply: { en: ['Office'] }, sources: [{ name: 'Gov', url: 'https://example.gov.in/x' }] }] };
  const m = createSchemeModule(custom);
  assert.equal(m.match('tell me about xyz'), 'x');
  assert.match(m.text('x', 'kn'), /X scheme/); // missing language falls back to English
  assert.ok(validateRules({ schemes: [{ ...custom.schemes[0], sources: [{ name: 'blog', url: 'https://someblog.com/' }] }] }).length);
  assert.throws(() => createSchemeModule({ schemes: [] }));
});

test('matching: numbers, keywords in three languages, facets', () => {
  const m = createSchemeModule();
  assert.equal(m.match('1'), 'ration_card'); assert.equal(m.match('4'), null);
  assert.equal(m.match('PM Kisan status'), 'pm_kisan');
  assert.equal(m.match('ಪಡಿತರ ಚೀಟಿ'), 'ration_card');
  assert.equal(m.match('बुढ़ापा पेंशन'), 'old_age_pension');
  assert.equal(m.facet('what documents'), 'documents');
  assert.equal(m.facet('ಎಲ್ಲಿ ಅರ್ಜಿ'), 'apply');
});
