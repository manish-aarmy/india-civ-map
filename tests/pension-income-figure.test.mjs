// Regression test: no banned pension-income figure anywhere.
// Related fix: notes/PENSION-FIX-AC.md (REVIEW-FIXES item A).
// Run: node --test tests/pension-income-figure.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const BANNED = /₹?20,?000|20,000 a year|income limit of ₹?20,?000|within ₹?20,?000/;

function load(rel) {
  return JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
}

function walkStrings(o, cb) {
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string') cb(k, v);
      else walkStrings(v, cb);
    }
  }
}

test('no banned pension-income figure in notes/precheck-data/strings_all.json (en/kn/hi)', () => {
  const data = load('../notes/precheck-data/strings_all.json');
  const hits = [];
  walkStrings(data, (key, val) => {
    if ((key === 'en' || key === 'kn' || key === 'hi') && BANNED.test(val)) {
      hits.push(val.slice(0, 100));
    }
  });
  assert.deepEqual(hits, [], `banned pension-income figure found: ${JSON.stringify(hits)}`);
});

test('no banned pension-income figure in data/eligibility/schemes.json (defence in depth)', () => {
  const data = load('../data/eligibility/schemes.json');
  const hits = [];
  walkStrings(data, (key, val) => {
    if (BANNED.test(val)) hits.push(val.slice(0, 100));
  });
  assert.deepEqual(hits, [], `banned pension-income figure found: ${JSON.stringify(hits)}`);
});

test('no banned pension-income figure in phone/src/schemes/eligibility/schemes.json (defence in depth)', () => {
  const data = load('../phone/src/schemes/eligibility/schemes.json');
  const hits = [];
  walkStrings(data, (key, val) => {
    if (BANNED.test(val)) hits.push(val.slice(0, 100));
  });
  assert.deepEqual(hits, [], `banned pension-income figure found: ${JSON.stringify(hits)}`);
});

test('S210/S212 route to office with no figure', () => {
  const data = load('../notes/precheck-data/strings_all.json');
  const byId = {};
  for (const e of data) byId[e.id] = e;
  const s210 = byId['S210'];
  const s212 = byId['S212'];
  assert.ok(s210, 'S210 entry present');
  assert.ok(s212, 'S212 entry present');
  for (const lang of ['en', 'kn', 'hi']) {
    assert.ok(!BANNED.test(s210[lang]), `S210.${lang} must not carry a pension-income figure`);
    assert.ok(!BANNED.test(s212[lang]), `S212.${lang} must not carry a pension-income figure`);
    // office-routed: mentions office / Nadakacheri / taluk / check
    assert.ok(/office|ನಾಡಕಚೇರಿ|ತಾಲ್ಲೂಕು|નाडકचेરી|તાલુક|कार्यालय/.test(s210[lang]) || /office|ನಾಡಕಚೇರಿ|ತಾಲ್ಲೂಕು|નाडકचेરી|તાલુક|कार्यालय/.test(s212[lang]),
      `S210/S212.${lang} should route to the office`);
  }
});
