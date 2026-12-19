// map.voiceless.in/home: no AssistArmy email/mailto; waitlist saved in the persistent intake service (18 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const HOME = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../home');
async function files(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await files(p, out); else if (/\.(html|js|json|webmanifest|css)$/.test(e.name)) out.push(p);
  }
  return out;
}

test('home/: no owner AssistArmy email and no mailto links', async () => {
  for (const p of await files(HOME)) {
    const s = await readFile(p, 'utf8');
    assert.doesNotMatch(s, /manish@assistarmy\.in/i, path.relative(HOME, p));
    assert.doesNotMatch(s, /mailto:/i, path.relative(HOME, p));
  }
});

test('home/waitlist posts to the persistent intake leads endpoint', async () => {
  const page = await readFile(path.join(HOME, 'waitlist.html'), 'utf8');
  assert.match(page, /<script src="waitlist-intake\.js" defer><\/script>/);
  assert.doesNotMatch(page, /email app/i);
  const js = await readFile(path.join(HOME, 'waitlist-intake.js'), 'utf8');
  assert.match(js, /\/api\/v1\/voiceless\/leads/);
  assert.match(js, /form_type/); assert.match(js, /phone_or_ward/);
  assert.match(js, /navigator\.onLine === false/);
  const sw = await readFile(path.join(HOME, 'sw.js'), 'utf8');
  assert.match(sw, /waitlist-intake\.js/);
});
