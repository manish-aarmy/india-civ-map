import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSchemeModule } from '../src/schemes/index.js';

// Known pension income-limit figures, including common Indian digit groupings.
export const INCOME_FIGURE_PATTERN = /20,?000|1,?20,?000|1\.2 ?(lakh|ಲಕ್ಷ|लाख)|15,?000|32,?000|3,?00,?000/;
const INCOME_WORD_PATTERN = /income|earn|आय|कमा|ಆದಾಯ|ಸಂಪಾದ/i;
const CURRENCY_AMOUNT_PATTERN = /(?:₹|\bRs\.?\b|\brupees?\b)\s*\d[\d,.]*/i;

/** True when text contains a known income-limit figure or a currency amount next to an income word. */
export function containsIncomeFigure(text) {
  const value = String(text ?? '');
  if (INCOME_FIGURE_PATTERN.test(value)) return true;
  return value.split(/\r?\n/).some(line => INCOME_WORD_PATTERN.test(line) && CURRENCY_AMOUNT_PATTERN.test(line));
}

async function importHomeModule(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  try {
    return await import(url.href);
  } catch (error) {
    // Node 20 treats an ESM .js file outside a "type": "module" package as CommonJS.
    // Load these dependency-free string modules as ESM without adding a package file.
    if (!(error instanceof SyntaxError) && error?.code !== 'ERR_REQUIRE_ESM') throw error;
    const source = await readFile(url, 'utf8');
    return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  }
}

const YES_NO_OPTIONS = { yes: 1, no: 2, unsure: 3 };
const WORK_OPTIONS = ['farmer', 'labour', 'weaver', 'fisher', 'unorg', 'none'];

function reply(value, numbered) {
  if (!numbered) return value;
  return String(YES_NO_OPTIONS[value] ?? WORK_OPTIONS.indexOf(value) + 1);
}

function repliesFor(path, numbered) {
  const replies = [reply(path.karnataka, numbered)];
  if (path.karnataka === 'no') return replies;

  replies.push(String(path.age));
  if (path.age < 60) return replies;

  replies.push(reply(path.other, numbered));
  if (path.other === 'yes') return replies;

  replies.push(reply(path.bpl, numbered));
  if (path.age >= 65 && path.bpl !== 'yes') replies.push(reply(path.work, true));
  return replies;
}

test('income-figure detector catches income limits but permits benefit amounts', () => {
  assert.equal(containsIncomeFigure('income within ₹20,000 a year'), true);
  assert.equal(containsIncomeFigure('₹600 a month'), false);
  assert.equal(containsIncomeFigure('monthly income: Rs 5,000'), true);
  assert.equal(containsIncomeFigure('Benefit: ₹600 a month'), false);
});

test('old-age pension rules have no income question or income-based outcome', () => {
  const module = createSchemeModule();
  const scheme = module.get('old_age_pension');
  const questionIds = scheme.questions.map(question => question.id);
  const outcomeIds = scheme.outcomes.map(outcome => outcome.id);

  assert.equal(questionIds.includes('p_income'), false);
  assert.equal(JSON.stringify(scheme).includes('p_income'), false);
  assert.equal(outcomeIds.includes('sandhya'), false);
  assert.equal(outcomeIds.includes('income_mid'), false);
  assert.equal(outcomeIds.includes('income_unsure'), false);
  assert.equal(outcomeIds.includes('sandhya_office'), true);

  const officeOutcome = scheme.outcomes.find(outcome => outcome.id === 'sandhya_office');
  assert.equal(officeOutcome.verdict, 'check_at_office');
  assert.equal(officeOutcome.label.en, 'Check at the Nadakacheri / taluk office: you may qualify for Sandhya Suraksha');
  assert.equal(officeOutcome.reasons[0].text.en, 'You are above 65 and work in one of the listed groups. Sandhya Suraksha also has a family income limit. It is being re-checked against the latest official order, so confirm the current income limit at the office.');
  assert.equal(INCOME_FIGURE_PATTERN.test(JSON.stringify(scheme)), false);
});

test('WhatsApp pension results never show an income figure in any language or answer path', () => {
  const module = createSchemeModule();
  const languages = ['en', 'kn', 'hi'];
  const ages = [59, 60, 65, 70, 80];
  const otherPension = ['yes', 'no'];
  const bpl = ['yes', 'no', 'unsure'];
  let pathCount = 0;

  for (const lang of languages) {
    assert.equal(containsIncomeFigure(module.text('old_age_pension', lang)), false, `${lang}: income figure in overview`);
    assert.equal(containsIncomeFigure(module.spoken('old_age_pension', lang)), false, `${lang}: income figure in spoken overview`);

    for (const age of ages) {
      for (const other of otherPension) {
        for (const bplAnswer of bpl) {
          for (const work of WORK_OPTIONS) {
            const path = { karnataka: 'yes', age, other, bpl: bplAnswer, work };
            const numbered = pathCount % 2 === 0;
            const check = module.startCheck('old_age_pension');

            for (const response of repliesFor(path, numbered)) {
              const question = module.question(check, lang);
              assert.ok(question, `${lang}: expected another question before ${response}`);
              assert.equal(containsIncomeFigure(question), false, `${lang}: income figure in question:\n${question}`);
              assert.deepEqual(module.answer(check, response), { ok: true }, `${lang}: rejected reply ${response}`);
            }

            assert.equal(module.question(check, lang), null, `${lang}: flow did not finish`);
            const result = module.result(check, lang);
            assert.ok(result, `${lang}: expected a result`);
            assert.equal(containsIncomeFigure(result), false, `${lang}: income figure in result:\n${result}`);
            pathCount++;
          }
        }
      }
    }

    const outsideKarnataka = module.startCheck('old_age_pension');
    const firstQuestion = module.question(outsideKarnataka, lang);
    assert.equal(containsIncomeFigure(firstQuestion), false);
    assert.deepEqual(module.answer(outsideKarnataka, '2'), { ok: true });
    const outsideResult = module.result(outsideKarnataka, lang);
    assert.equal(containsIncomeFigure(outsideResult), false);
  }

  assert.equal(pathCount, 540);
});

test('a Sandhya Suraksha work-group case asks the office to confirm the income limit', () => {
  const module = createSchemeModule();
  for (const lang of ['en', 'kn', 'hi']) {
    const check = module.startCheck('old_age_pension');
    for (const response of ['1', '65', 'no', '2', '1']) {
      assert.equal(module.answer(check, response).ok, true);
    }
    const result = module.result(check, lang);
    assert.equal(containsIncomeFigure(result), false);
    if (lang === 'en') assert.match(result, /confirm the current income limit at the office/i);
    if (lang === 'kn') assert.match(result, /ಆದಾಯ ಮಿತಿಯನ್ನು ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ/);
    if (lang === 'hi') assert.match(result, /वर्तमान आय सीमा कार्यालय में पक्की करें/);
  }
});

test('website pension tile entries contain no income figure', async () => {
  const [enModule, hiModule] = await Promise.all([
    importHomeModule('../../home/strings/en.js'),
    importHomeModule('../../home/strings/hi.js'),
  ]);

  assert.ok(enModule.default && typeof enModule.default === 'object');
  assert.ok(hiModule.default && typeof hiModule.default === 'object');

  for (const strings of [enModule.default, hiModule.default]) {
    assert.ok(Array.isArray(strings.ans_pension_items));
    for (const [id, text] of strings.ans_pension_items) {
      assert.equal(containsIncomeFigure(text), false, `${id}: income figure in pension tile:\n${text}`);
    }
    for (const key of ['ans_pension', 'ans_pension_check', 'ans_pension_say']) {
      assert.equal(containsIncomeFigure(strings[key]), false, `${key}: income figure in pension tile`);
    }
  }
});

test('regression: no unverified 20000 pension income threshold anywhere in the eligibility rules', async () => {
  const raw = await readFile(new URL('../src/schemes/eligibility/schemes.json', import.meta.url), 'utf8');
  assert.doesNotMatch(raw, /\b20,?000\b/, 'rules file contains 20000');
  const data = JSON.parse(raw);
  const pension = data.schemes.find(s => s.id === 'old_age_pension');
  const leaves = [];
  const walk = c => { if (!c) return; if (c.all) c.all.forEach(walk); else if (c.any) c.any.forEach(walk); else if (c.not) walk(c.not); else leaves.push(c); };
  pension.questions.forEach(q => walk(q.show_if));
  pension.outcomes.forEach(o => { walk(o.when); (o.reasons || []).forEach(r => walk(r.when)); });
  (pension.notices || []).forEach(n => walk(n.when));
  assert.equal(leaves.some(l => /income/i.test(l.q)), false, 'pension rule still branches on an income question');
  assert.equal(leaves.some(l => l.value === 20000), false, 'pension rule still uses 20000');
  assert.equal(pension.outcomes.some(o => /income/i.test(o.id)), false);
});
