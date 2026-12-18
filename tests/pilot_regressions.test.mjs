// Bengaluru Urban pilot regressions (market-ready, 17 Dec 2026):
//  - a Kannada question about which office handles a ration card is answered in Kannada, not refused in English;
//  - "Am I eligible for old age pension?" names the old age pension scheme that the Pension tile lists;
//  - Kannada tile answers (Ration, Pension, Complaint) are in Kannada;
//  - no pension income figure or pension amount is shown in any language;
//  - district names are shown in the chosen script.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DataSource } from '../civic-tools/src/data.js';
import { ChatAgent } from '../civic-tools/src/agent.js';
import { toPlain } from '../civic-tools/src/offline.js';
import { loadStrings } from '../home/langs.js';
import { tileAnswer, tilePlain } from '../home/tiles.js';
import { localName } from '../home/district-names.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = new DataSource({ loader: async rel => JSON.parse(await readFile(path.join(ROOT, rel), 'utf8')) });
const BLR = { code: 525, name: 'Bengaluru Urban', state: 'Karnataka', state_code: 29 };
const ask = async (q, lang) => { const a = new ChatAgent({ data }); a.ctx = { code: 525, name: 'Bengaluru Urban', state: 'Karnataka' }; return a.ask(q, lang); };
const KN = /[\u0C80-\u0CFF]/;
const MONEY = /(?:₹|\bRs\.?|\bINR\b|rupees?|रुपये|ರೂಪಾಯಿ)\s*\d/iu;

test('Kannada: which office handles a ration card is answered in Kannada', async () => {
  for (const q of ['ಪಡಿತರ ಚೀಟಿಗೆ ಯಾವ ಕಚೇರಿ?', 'ರೇಷನ್ ಕಾರ್ಡ್ ಯಾವ ಕಚೇರಿ ನೋಡಿಕೊಳ್ಳುತ್ತದೆ?']) {
    const a = await ask(q, 'kn');
    const text = toPlain(a);
    assert.ok(!a.refused, q + ' refused: ' + text);
    assert.notEqual(a.kind, 'out_of_scope', q);
    assert.match(text, KN, q + ' not in Kannada: ' + text);
    assert.match(text, /nfsa\.gov\.in/, q);
  }
});

test('English: old age pension eligibility names the old age pension scheme', async () => {
  for (const q of ['Am I eligible for old age pension?', 'who is eligible for old age pension', 'old age pension']) {
    const a = await ask(q, 'en');
    const text = toPlain(a);
    assert.match(text, /Old age pension \(IGNOAPS/, q + ': ' + text);
    assert.match(text, /60/, q);
    assert.doesNotMatch(text, /no such scheme/i, q);
  }
  const hi = toPlain(await ask('वृद्धावस्था पेंशन के लिए कौन पात्र है?', 'hi'));
  assert.match(hi, /वृद्धावस्था पेंशन/);
  const kn = toPlain(await ask('ವೃದ್ಧಾಪ್ಯ ವೇತನಕ್ಕೆ ಯಾರು ಅರ್ಹರು?', 'kn'));
  assert.match(kn, KN);
  assert.match(kn, /ವೃದ್ಧಾಪ್ಯ ವೇತನ/);
});

test('Kannada tile answers for Ration, Pension and Complaint are in Kannada', async () => {
  const S = await loadStrings('kn', c => import('../home/strings/' + c + '.js'));
  const agent = new ChatAgent({ data });
  for (const id of ['ration', 'pension', 'complaint']) {
    const a = await tileAnswer(id, { tools: agent.tools, data, S, district: BLR, mapBase: 'https://map.voiceless.in' });
    assert.ok(!a.englishDetail, id + ': fell back to English');
    const body = tilePlain({ ...a, citations: [] });
    const latin = (body.replace(/https?:\/\/\S+/g, '').match(/[A-Za-z]/g) || []).length;
    const kn = (body.match(/[\u0C80-\u0CFF]/g) || []).length;
    assert.ok(kn > latin, id + ': mostly Latin script: ' + body.slice(0, 120));
  }
});

test('no pension income figure or pension amount in the pension tile or pension answers', async () => {
  for (const lang of ['en', 'hi', 'kn']) {
    const S = await loadStrings(lang, c => import('../home/strings/' + c + '.js'));
    const agent = new ChatAgent({ data });
    const a = await tileAnswer('pension', { tools: agent.tools, data, S, district: BLR, mapBase: 'https://map.voiceless.in' });
    assert.doesNotMatch(tilePlain(a), MONEY, 'pension tile ' + lang);
  }
  for (const [q, lang] of [['Am I eligible for old age pension?', 'en'], ['widow pension amount', 'en'], ['PM Shram Yogi Maandhan pension', 'en'], ['वृद्धावस्था पेंशन के लिए कौन पात्र है?', 'hi'], ['ವೃದ್ಧಾಪ್ಯ ವೇತನಕ್ಕೆ ಯಾರು ಅರ್ಹರು?', 'kn']]) {
    const text = toPlain(await ask(q, lang));
    for (const line of text.split(/\n/)) if (/pension|पेंशन|ಪಿಂಚಣಿ|ವೇತನ|maandhan|मानधन/i.test(line)) assert.doesNotMatch(line, MONEY, q + ': ' + line);
  }
  const schemes = JSON.parse(await readFile(path.join(ROOT, 'data/schemes.json'), 'utf8'));
  for (const s of schemes.s.filter(x => ['apy', 'pmsym', 'ignoaps', 'ignwps'].includes(x.id))) {
    assert.doesNotMatch(JSON.stringify([s.what, s.who, s.kn || '', s.hi_text || '']), MONEY, s.id);
  }
});

test('district and state names in the chosen script', () => {
  assert.equal(localName('kn', 'district', 525, 'Bengaluru Urban'), 'ಬೆಂಗಳೂರು ನಗರ');
  assert.equal(localName('hi', 'district', 525, 'Bengaluru Urban'), 'बेंगलुरु शहरी');
  assert.equal(localName('kn', 'state', 29, 'Karnataka'), 'ಕರ್ನಾಟಕ');
  assert.equal(localName('en', 'district', 525, 'Bengaluru Urban'), 'Bengaluru Urban');
  assert.equal(localName('kn', 'district', 999999, 'Somewhere'), 'Somewhere');
});

test('the hidden full-chat link gets no href when there is no chat page', async () => {
  const app = await readFile(path.join(ROOT, 'home/app.js'), 'utf8');
  assert.match(app, /CHAT_PAGE === 'none'\) \$\('#chatLink'\)\.removeAttribute\('href'\)/);
});
