// Bengaluru Urban pilot pack: local civic data, Karnataka State schemes, privacy and pension rules.
// Run: node --test tests/bengaluru_pilot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const blr = JSON.parse(await readFile(path.join(ROOT, 'data/bengaluru-urban.json'), 'utf8'));
const schemes = JSON.parse(await readFile(path.join(ROOT, 'data/schemes.json'), 'utf8'));
const page = await readFile(path.join(ROOT, 'bengaluru/index.html'), 'utf8');
const OFFICIAL = /(?:^|\.)(?:gov\.in|nic\.in)$/;
const urls = obj => JSON.stringify(obj).match(/https:\/\/[^"\s]+/g) || [];
const KA = ['gruhalakshmi', 'gruhajyothi', 'shaktika', 'yuvanidhi', 'annabhagya', 'sandhyasuraksha', 'ignoapska'];

test('five Bengaluru Urban taluk offices, each with an official source', () => {
  assert.equal(blr.taluks.length, 5);
  for (const t of ['Bengaluru North', 'Bengaluru South', 'Bengaluru East', 'Yelahanka', 'Anekal'])
    assert.ok(blr.taluks.some(x => x.taluk.startsWith(t)), t);
  for (const t of blr.taluks) assert.ok(t.sources.length && t.sources.every(u => OFFICIAL.test(new URL(u).hostname)), t.taluk);
});

test('GBA: 5 city corporations and 369 wards, numbered uniquely inside each corporation', () => {
  assert.equal(blr.corporations.length, 5);
  assert.equal(blr.ward_total, 369);
  for (const c of blr.corporations) {
    assert.equal(c.wards.length, c.ward_count, c.corporation);
    const nos = c.wards.map(w => w.no);
    assert.equal(new Set(nos).size, nos.length, c.corporation + ' duplicate ward numbers');
    assert.deepEqual([...nos].sort((a, b) => a - b), Array.from({ length: nos.length }, (_, i) => i + 1), c.corporation + ' ward numbers 1..n');
    assert.ok(c.wards.every(w => w.name && w.assembly && Object.keys(w).length === 3), c.corporation + ' ward fields are only no, name, assembly');
  }
  assert.equal(blr.corporations.reduce((n, c) => n + c.wards.length, 0), 369);
});

test('every URL in the Bengaluru data is an official government site', () => {
  for (const u of urls(blr)) assert.match(new URL(u).hostname, OFFICIAL, u);
});

test('office-level only: no emails, no mobile numbers, no personal-name fields', () => {
  const txt = JSON.stringify(blr);
  assert.doesNotMatch(txt, /[\w.+-]+(@|\[at\])[\w-]+/i, 'no email addresses');
  assert.doesNotMatch(txt, /\b[6-9]\d{9}\b/, 'no 10-digit mobile numbers');
  assert.doesNotMatch(txt, /"(name_of_officer|officer|officer_name|mobile|email|e_mail)"/i, 'no personal fields');
  for (const t of blr.taluks) if (t.office_landline) assert.match(t.office_landline, /^080-\d{8}( \/ 080-\d{8})?$/, t.taluk);
});

test('no caste, religion, crime, health or affidavit data in the ward list', () => {
  const wards = JSON.stringify(blr.corporations);
  assert.doesNotMatch(wards, /\b(SC|ST)[_% ]|caste|religio|crime|health|affidavit/i);
});

test('Karnataka State schemes: 7 entries with en, kn and hi text and an official source', () => {
  for (const id of KA) {
    const s = schemes.s.find(x => x.id === id);
    assert.ok(s, id);
    assert.equal(s.lvl, 'state', id);
    assert.deepEqual(s.st, [29], id);
    for (const k of ['n', 'what', 'who', 'apply']) {
      assert.ok(s[k], id + ' en ' + k);
      assert.match(s.kn?.[k] || '', /[\u0C80-\u0CFF]/, id + ' kn ' + k);
      assert.match(s.hi_text?.[k] || '', /[\u0900-\u097F]/, id + ' hi ' + k);
    }
    assert.match(new URL(s.url).hostname, OFFICIAL, id + ' official url');
    assert.equal(s.source, s.url, id + ' per-scheme source');
    assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/, id);
  }
});

test('pension rule: no pension income threshold or pension amount in the Karnataka pension entries', () => {
  for (const id of ['sandhyasuraksha', 'ignoapska']) {
    const s = schemes.s.find(x => x.id === id);
    const txt = [s.what, s.who, s.apply, ...Object.values(s.kn), ...Object.values(s.hi_text)].join(' ');
    assert.doesNotMatch(txt, /20,?000|32,?000|₹\s?\d/, id);
  }
  assert.doesNotMatch(JSON.stringify(schemes.s.filter(x => KA.includes(x.id))), /20,?000|32,?000/);
});

test('the pilot page lists the data, the schemes, the sources and the AI-built disclaimer', () => {
  assert.match(page, /AI-built and AI-developed: mistakes are possible/);
  for (const id of KA) assert.ok(page.includes(schemes.s.find(x => x.id === id).url), id + ' source on page');
  assert.ok(page.includes('369 wards'));
  assert.ok(page.includes('1533'));
  assert.match(page, /native-speaker review/);
});
