// WhatsApp regression test: pension income limits are withheld pending the official order.
import test from 'node:test';
import assert from 'node:assert/strict';
import ELIGIBILITY from '../src/schemes/eligibility/schemes.json' with { type: 'json' };
import { createSchemeModule } from '../src/schemes/index.js';
import { hasPensionIncomeFigure, PENSION_INCOME_FIGURE } from '../../tests/pension-no-figure-detector.mjs';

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

test('WhatsApp pension income-figure detector catches a limit but not a benefit amount', () => {
  assert.equal(hasPensionIncomeFigure('income within ₹20,000 a year'), true);
  assert.equal(hasPensionIncomeFigure('₹600 a month'), false);
});

test('WhatsApp pension flows never show an income-limit figure', () => {
  const module = createSchemeModule();
  const paths = [
    ['1', '70', '2', '2', '1'], // age 70, no BPL card, work option 1
    ['1', '70', '2', '1'],       // age 70 with BPL card
    ['1', '60', '2', '1'],       // age 60 with BPL card
    ['1', '59'],                 // under 60
    ['1', '70', '1'],            // another pension
    ['1', '65', '2', '2', '6'],  // age 65, no BPL card, work option 6
  ];

  for (const lang of ['en', 'kn', 'hi']) {
    for (const replies of paths) {
      const check = module.startCheck('old_age_pension', lang);
      const prompts = [];
      for (const reply of replies) {
        const prompt = module.question(check, lang);
        assert.ok(prompt, `expected a question before reply ${reply} (${lang})`);
        prompts.push(prompt);
        assert.equal(module.answer(check, reply).ok, true, `reply ${reply} (${lang})`);
      }
      assert.equal(module.question(check, lang), null);
      const replyText = module.result(check, lang);
      assert.ok(replyText);
      for (const prompt of prompts) assert.equal(hasPensionIncomeFigure(prompt), false, prompt);
      assert.equal(hasPensionIncomeFigure(replyText), false, replyText);
    }
  }
});

test('vendored pension JSON and its cited sources contain no income-limit figure', () => {
  const pension = ELIGIBILITY.schemes.find(s => s.id === 'old_age_pension');
  assert.ok(pension);
  assert.ok(!pension.questions.some(q => q.id === 'p_income'));
  assert.equal(PENSION_INCOME_FIGURE.test(JSON.stringify(pension)), false);

  const ids = [...sourceIdsIn(pension)];
  const citedSources = Object.fromEntries(ids.map(id => [id, ELIGIBILITY.sources[id]]));
  assert.equal(PENSION_INCOME_FIGURE.test(JSON.stringify(citedSources)), false);
});
