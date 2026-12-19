// Probe QA fixes VL-2, VL-3, VL-5, VL-6 (static/unit checks). Browser checks: tests/qa_vl_check.py. Run: node --test tests/qa_vl_fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { DISTRICT_NAMES, STATE_NAMES } from '../home/district-names.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rd = f => readFile(path.join(ROOT, f), 'utf8');

test('VL-6: Streets is off by default and only #streets=1 turns it on', async () => {
  const app = await rd('app.js');
  assert.match(app, /basemap: false \}/);
  assert.doesNotMatch(app, /basemap: true \}/);
  assert.match(app, /S\.basemap = p\.get\("streets"\) === "1"/);
});
test('VL-6: with Streets off, label glyphs come from this site, not tiles.openfreemap.org', async () => {
  const app = await rd('app.js');
  assert.ok(app.includes('const LOCAL_GLYPHS = "vendor/fonts/{fontstack}/{range}.pbf"'));
  assert.ok(app.includes('function blankStyle() { return { version: 8, glyphs: LOCAL_GLYPHS'));
  for (const f of ['Regular', 'Bold']) {
    const s = await stat(path.join(ROOT, 'vendor', 'fonts', 'Noto Sans ' + f, '0-255.pbf'));
    assert.ok(s.size > 10000, f);
  }
});
test('VL-6: privacy text still says OpenFreeMap is used only when Streets is on', async () => {
  assert.match(await rd('privacy/index.html'), /only if you turn Streets on/);
});
test('VL-2: local-script names for search match home/district-names.js', async () => {
  const ctx = { window: {} };
  vm.runInNewContext(await rd('data/local-names.js'), ctx);
  const L = ctx.window.CIV_LOCAL_NAMES;
  for (const lg of ['kn', 'hi']) {
    assert.deepEqual(JSON.parse(JSON.stringify(L.districts[lg])), DISTRICT_NAMES[lg]);
    assert.deepEqual(JSON.parse(JSON.stringify(L.states[lg])), STATE_NAMES[lg]);
  }
  assert.equal(L.districts.kn['525'], 'ಬೆಂಗಳೂರು ನಗರ');
  assert.equal(L.districts.kn['526'], 'ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ');
});
test('VL-2: map page loads local names and search keeps non-Latin letters', async () => {
  assert.ok((await rd('index.html')).includes('<script src="data/local-names.js" defer><\/script>'));
  const app = await rd('app.js');
  assert.match(app, /function searchLocal\(/);
  assert.ok(app.includes('unorm(q).length < 2'));
});
test('VL-3: Kannada is in the map language list and kn.json has every English key', async () => {
  assert.ok((await rd('i18n.js')).includes('["kn", "ಕನ್ನಡ", "kn-IN"]'));
  const en = JSON.parse(await rd('i18n/en.json')), kn = JSON.parse(await rd('i18n/kn.json'));
  assert.deepEqual(Object.keys(kn).sort(), Object.keys(en).sort());
  const knChars = Object.values(kn).join('').match(/[\u0C80-\u0CFF]/g) || [];
  assert.ok(knChars.length > 1500, 'kn.json is in Kannada script');
  for (const k of Object.keys(en)) {
    const tags = s => (String(s).match(/<[^>]+>/g) || []).sort().join('');
    assert.equal(tags(kn[k]), tags(en[k]), 'HTML tags kept in ' + k);
  }
});
test('VL-5: RTI writer has a client-side Download button next to Copy and Print', async () => {
  const v4 = await rd('v4.js');
  assert.match(v4, /id="rtiprint"[\s\S]{0,200}id="rtidl"/);
  assert.ok(v4.includes('new Blob(["\\ufeff", t], { type: "text/plain;charset=utf-8" })'));
  assert.ok(v4.includes('a.download = "rti-application.txt"'));
  const en = JSON.parse(await rd('i18n/en.json'));
  assert.equal(en['rti.download'], 'Download');
});
