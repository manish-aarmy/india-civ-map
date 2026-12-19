// Office-level contacts only (18 Dec 2026): public district contact data must not carry
// personal officer names or MP personal names, parties or emails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(ROOT, 'data/contact');

async function loadAll() {
  const files = (await readdir(DIR)).filter(f => f.endsWith('.json'));
  return Promise.all(files.map(async f => [f, JSON.parse(await readFile(path.join(DIR, f), 'utf8')), await readFile(path.join(DIR, f), 'utf8')]));
}

test('contact data: no officer names, no MP names/parties/emails', async () => {
  const all = await loadAll();
  assert.ok(all.length >= 30, 'expected the state contact files');
  let officers = 0, mps = 0, districts = 0;
  for (const [f, j, raw] of all) {
    assert.doesNotMatch(raw, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/i, `${f}: email address in contact data`);
    assert.doesNotMatch(raw, /mpls\.sansad\.in/i, `${f}: MP email domain in contact data`);
    for (const [code, d] of Object.entries(j.d || {})) {
      districts++;
      for (const o of d.o || []) {
        officers++;
        assert.equal('n' in o, false, `${f} ${code}: officer name field present`);
        assert.ok(o.p, `${f} ${code}: officer entry without a post`);
        for (const k of Object.keys(o)) assert.ok(['p', 't', 'u', 'c', 'q', 'k', 'f', 'fd'].includes(k), `${f} ${code}: unexpected officer field ${k}`);
      }
      for (const m of d.mp || []) {
        mps++;
        for (const k of ['n', 'p', 'e']) assert.equal(k in m, false, `${f} ${code}: MP field ${k} present`);
        assert.ok(m.pc, `${f} ${code}: MP entry without constituency`);
        for (const k of Object.keys(m)) assert.ok(['pc', 's', 'v'].includes(k), `${f} ${code}: unexpected MP field ${k}`);
      }
    }
  }
  assert.equal(districts, 790);
  assert.ok(officers > 1000, `officer entries kept (posts): ${officers}`);
  assert.ok(mps > 1000, `MP seat entries kept: ${mps}`);
});

test('Bengaluru Urban keeps office titles, official links and Lok Sabha seat labels', async () => {
  const j = JSON.parse(await readFile(path.join(DIR, '29.json'), 'utf8'));
  const b = j.d['525'];
  assert.ok(b.o.some(o => o.p === 'collector' && /Deputy Commissioner/.test(o.t)));
  assert.ok(b.o.every(o => /^https:\/\//.test(o.u)));
  assert.deepEqual(b.mp.map(m => m.pc).sort(), ['Bengaluru Central', 'Bengaluru North', 'Bengaluru Rural', 'Bengaluru South', 'Chikkballapur']);
  assert.match(b.w, /^https:\/\/bengaluruurban\.nic\.in\//);
});

test('map contact card code never renders officer names or MP names/parties/emails', async () => {
  const app = await readFile(path.join(ROOT, 'app.js'), 'utf8');
  const start = app.indexOf('function officersHTML(');
  const end = app.indexOf('function fillContact(');
  assert.ok(start > 0 && end > start);
  const card = app.slice(start, end);
  assert.doesNotMatch(card, /\bo\.n\b/, 'officer name rendered');
  assert.doesNotMatch(card, /\bm\.n\b/, 'MP name rendered');
  assert.doesNotMatch(card, /\bm\.p\b/, 'MP party rendered');
  assert.doesNotMatch(card, /\bm\.e\b/, 'MP email rendered');
  assert.doesNotMatch(card, /mailto:/, 'mailto link in contact card');
});
