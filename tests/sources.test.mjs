// Market-ready bar: every eligibility figure and every answer names a government source.
// Run: node --test tests/sources.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadStrings } from '../home/langs.js';
import { tileAnswer } from '../home/tiles.js';
import { DataSource } from '../civic-tools/src/data.js';
import { ChatAgent } from '../civic-tools/src/agent.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = new DataSource({ loader: async rel => JSON.parse(await readFile(path.join(ROOT, rel), 'utf8')) });
const schemes = JSON.parse(await readFile(path.join(ROOT, 'data/schemes.json'), 'utf8'));
// Official government or statutory-body sites (PFRDA, SIDBI's Stand-Up Mitra, MUDRA, CSC's maandhan.in).
const OFFICIAL = /(\.gov\.in|\.nic\.in|^pfrda\.org\.in|^www\.pfrda\.org\.in|^maandhan\.in|^www\.mudra\.org\.in|^www\.standupmitra\.in)$/;

test('every scheme (and so every eligibility figure in it) cites an official source page and the issuing body', () => {
  assert.ok(schemes.meta.src && schemes.meta.checked, 'list-level source and checked date');
  for (const s of schemes.s) {
    assert.match(s.url, /^https:\/\//, s.id + ': https source page');
    assert.match(new URL(s.url).hostname, OFFICIAL, s.id + ': official site, got ' + s.url);
    assert.ok(String(s.by || '').trim(), s.id + ': issuing ministry or department');
    if (s.ms) assert.match(s.ms, /^https:\/\/www\.myscheme\.gov\.in\//, s.id + ': myScheme link');
  }
});

test('every Bengaluru Urban tile answer carries at least one citation with a source', async () => {
  const S = await loadStrings('en', c => import('../home/strings/' + c + '.js'));
  const agent = new ChatAgent({ data });
  const BLR = { code: 525, name: 'Bengaluru Urban', state: 'Karnataka', state_code: 29 };
  for (const id of ['mp', 'office', 'police', 'hospital', 'ration', 'pension', 'complaint']) {
    const a = await tileAnswer(id, { tools: agent.tools, data, S, district: BLR, mapBase: 'https://map.voiceless.in' });
    assert.ok(a.citations.length > 0 && a.citations.every(c => String(c.source || '').trim()), id + ': citation with a source');
  }
});
