// Regression tests for Manish's 15 Dec 2026 decision: pension income limits are withheld.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluate, summaryText, whatsappShareUrl } from '../data/eligibility/eligibility.js';
import { hasPensionIncomeFigure, PENSION_INCOME_FIGURE } from './pension-no-figure-detector.mjs';

export { hasPensionIncomeFigure, PENSION_INCOME_FIGURE } from './pension-no-figure-detector.mjs';

const data = JSON.parse(readFileSync(new URL('../data/eligibility/schemes.json', import.meta.url), 'utf8'));
const pension = data.schemes.find(s => s.id === 'old_age_pension');

const stringsIn = value => {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
};

const sourceIdsIn = (value, ids = new Set()) => {
  if (Array.isArray(value)) {
    value.forEach(item => sourceIdsIn(item, ids));
    return ids;
  }
  if (!value || typeof value !== 'object') return ids;
  if (Array.isArray(value.refs)) value.refs.forEach(id => ids.add(id));
  if (Array.isArray(value.sources)) value.sources.forEach(id => ids.add(id));
  Object.values(value).forEach(item => sourceIdsIn(item, ids));
  return ids;
};

test('income-figure detector catches a pension income limit but not a benefit amount', () => {
  assert.equal(hasPensionIncomeFigure('income within ₹20,000 a year'), true);
  assert.equal(hasPensionIncomeFigure('₹600 a month'), false);
});

test('pension rules and their cited sources contain no income-limit figure', () => {
  assert.ok(pension);
  assert.ok(!pension.questions.some(q => q.id === 'p_income'));
  assert.equal(PENSION_INCOME_FIGURE.test(JSON.stringify(pension)), false);

  const ids = [...sourceIdsIn(pension)];
  assert.ok(ids.includes('sevasindhu_sandhya'));
  assert.ok(ids.includes('rcb_social_security'));
  const citedSources = Object.fromEntries(ids.map(id => [id, data.sources[id]]));
  assert.equal(PENSION_INCOME_FIGURE.test(JSON.stringify(citedSources)), false);
});

test('every pension answer path and language has no income-limit figure in result, summary or share text', () => {
  const workOptions = pension.questions.find(q => q.id === 'p_work').options.map(o => o.value);
  const values = {
    p_karnataka: ['yes', 'no', 'unsure'],
    p_age: [59, 60, 64, 65, 70, 80],
    p_other: ['yes', 'no', 'unsure'],
    p_bpl: ['yes', 'no', 'unsure'],
    p_work: workOptions,
    p_income: ['10000', '50000', '200000', 'unsure'],
  };
  const violations = [];
  let completeResults = 0;

  for (const p_karnataka of values.p_karnataka) {
    for (const p_age of values.p_age) {
      for (const p_other of values.p_other) {
        for (const p_bpl of values.p_bpl) {
          for (const p_work of values.p_work) {
            for (const p_income of values.p_income) {
              const answers = { p_karnataka, p_age, p_other, p_bpl, p_work, p_income };
              const result = evaluate('old_age_pension', answers, data);
              if (result.status === 'ok') completeResults++;
              assert.ok(!Object.hasOwn(result.answers, 'p_income'), 'the removed pension income answer must be ignored');

              for (const lang of ['en', 'kn', 'hi']) {
                const context = `${JSON.stringify(answers)} (${lang})`;
                for (const text of stringsIn(result)) {
                  if (hasPensionIncomeFigure(text)) violations.push(`${context}: result: ${text}`);
                }
                const summary = summaryText(result, lang, data);
                if (hasPensionIncomeFigure(summary)) violations.push(`${context}: summary: ${summary}`);
                const shareText = decodeURIComponent(whatsappShareUrl(summary));
                if (hasPensionIncomeFigure(shareText)) violations.push(`${context}: share text: ${shareText}`);
              }
            }
          }
        }
      }
    }
  }

  assert.ok(completeResults > 0, 'the matrix must exercise complete pension checks');
  assert.deepEqual(violations, []);
});

test('Sandhya Suraksha age-and-group matches are sent to the office to confirm the income limit', () => {
  const result = evaluate('old_age_pension', {
    p_karnataka: 'yes', p_age: 70, p_other: 'no', p_bpl: 'no', p_work: 'farmer',
  }, data);
  assert.equal(result.status, 'ok');
  assert.equal(result.outcome, 'sandhya_office');
  assert.equal(result.verdict, 'check_at_office');
  for (const lang of ['en', 'kn', 'hi']) {
    assert.match(result.reasons[0].text[lang], /confirm the current income limit at the office|ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ|पुष्टि कार्यालय में करें/);
  }
});
