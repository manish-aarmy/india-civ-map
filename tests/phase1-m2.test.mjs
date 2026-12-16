import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { createStore } from '../home/store.js';
import { createMemory } from '../home/memory.js';
import { createChatSessions, validateChatImport, HANDS_FREE_DEFAULT, isSafeUrl } from '../home/chats.js';
import { parseVoiceCommand, normalizeCommand } from '../home/commands.js';
import { encryptBackup, decryptBackup } from '../home/backup.js';

function storage() {
  const map = new Map();
  return {
    map,
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}
function setup() {
  const backing = storage();
  let at = 1000, id = 0;
  const persistentStore = createStore({ storage: backing });
  const sessions = createChatSessions({ persistentStore, now: () => ++at, makeId: () => `chat-${++id}` });
  return { backing, persistentStore, sessions };
}
const answer = text => ({ kind: 'offline', engine: 'offline', text, citations: [{ source: 'Test source', year: 2026 }] });

test('M2 browser-default storage uses global localStorage; explicit null stays in memory', () => {
  const backing = storage(); const previous = globalThis.localStorage;
  try {
    globalThis.localStorage = backing;
    const store = createStore(); store.save({ id: 'default', title: 'Default', messages: [], createdAt: 1, updatedAt: 1 });
    assert.ok(backing.map.has('vh-chats-v1'));
    const memory = createMemory(); memory.remember('district', 'Nashik');
    assert.ok(backing.map.has('vh-memory-v1'));
    const ephemeral = createStore({ storage: null }); ephemeral.save({ id: 'private', messages: [] });
    assert.equal(ephemeral.get('private').id, 'private');
    assert.equal(backing.map.has('__vh_probe__'), false);
  } finally {
    if (previous === undefined) delete globalThis.localStorage; else globalThis.localStorage = previous;
  }
});

test('M2 local chats save turns, restore newest and restore agent history', () => {
  const { sessions, persistentStore, backing } = setup();
  sessions.newChat();
  const first = sessions.recordTurn('First question', answer('First answer'), 'First answer');
  assert.equal(first.title, 'First question');
  assert.equal(persistentStore.get(first.id).messages.length, 2);
  sessions.newChat();
  const second = sessions.recordTurn('Second question', answer('Second answer'), 'Second answer');
  assert.equal(sessions.list()[0].id, second.id, 'newest first');
  const restored = sessions.restoreLatest();
  assert.equal(restored.id, second.id);
  const agent = { history: [], resets: 0, reset() { this.resets++; this.history = []; } };
  sessions.restoreAgent(agent, restored);
  assert.equal(agent.resets, 1);
  assert.deepEqual(agent.history.map(m => m.content), ['Second question', 'Second answer']);
  assert.ok(backing.map.has('vh-chats-v1'));
  assert.equal(sessions.open(first.id).messages[0].content, 'First question');
  sessions.newChat();
  assert.equal(sessions.current().messages.length, 0);
  assert.equal(persistentStore.list().length, 2, 'New chat does not delete old chats');
});

test('M2 private mode is isolated, never exported, and mode changes start separate chats', () => {
  const { sessions, persistentStore } = setup();
  sessions.recordTurn('Saved question', answer('Saved answer'), 'Saved answer');
  const before = persistentStore.exportAll();
  sessions.setPrivate(true);
  const privateChat = sessions.recordTurn('Private question', answer('Private answer'), 'Private answer');
  assert.equal(sessions.isPrivate(), true);
  assert.equal(persistentStore.list().length, 1);
  assert.equal(persistentStore.get(privateChat.id), null);
  assert.deepEqual(persistentStore.exportAll(), before);
  assert.equal(sessions.exportAll().chats.some(c => c.messages.some(m => m.content.includes('Private'))), false);
  sessions.setPrivate(false);
  assert.equal(sessions.current().messages.length, 0);
  sessions.recordTurn('Normal again', answer('Normal answer'), 'Normal answer');
  assert.equal(persistentStore.list().length, 2);
  assert.equal(persistentStore.exportAll().chats.some(c => c.messages.some(m => m.content.includes('Private'))), false);
});

test('M2 import validation is atomic and successful restore replaces saved chats', () => {
  const { sessions, persistentStore } = setup();
  const original = sessions.recordTurn('Keep me', answer('Original'), 'Original');
  const before = persistentStore.exportAll();
  const bad = { format: 'voiceless-chats', v: 1, chats: [
    { id: 'valid', title: '', messages: [], createdAt: 1, updatedAt: 1 },
    { id: 'broken', title: '', messages: [{ role: 'user', content: 42 }] },
  ] };
  assert.throws(() => sessions.importAll(bad), /bad_backup/);
  assert.deepEqual(persistentStore.exportAll(), before, 'invalid later chat cannot clear earlier valid data');
  assert.throws(() => validateChatImport({ format: 'other', v: 1, chats: [] }), /bad_backup/);
  const imported = sessions.importAll({ format: 'voiceless-chats', v: 1, chats: [
    { id: 'restored', title: 'Restored', messages: [{ role: 'user', content: 'Q' }, { role: 'assistant', content: 'A' }], createdAt: 2, updatedAt: 3 },
  ] });
  assert.equal(imported.id, 'restored');
  assert.equal(persistentStore.get(original.id), null);
  assert.equal(persistentStore.get('restored').title, 'Restored');
});

test('M2 encrypted backup round trip and wrong passphrase preserve existing chats', async () => {
  const { sessions, persistentStore } = setup();
  sessions.recordTurn('Backup question', answer('Backup answer'), 'Backup answer');
  const encrypted = await encryptBackup(sessions.exportAll(), 'correct horse', { iterations: 100000, crypto: webcrypto, now: 0 });
  const payload = await decryptBackup(encrypted, 'correct horse', { crypto: webcrypto });
  assert.equal(payload.format, 'voiceless-chats');
  const before = persistentStore.exportAll();
  await assert.rejects(decryptBackup(encrypted, 'wrong passphrase', { crypto: webcrypto }), /wrong_passphrase/);
  assert.deepEqual(persistentStore.exportAll(), before);
  sessions.deleteAll();
  sessions.importAll(payload);
  assert.equal(persistentStore.list()[0].title, 'Backup question');
});

test('M2 delete all clears persistent and private chats and resets to normal mode', () => {
  const { sessions, persistentStore } = setup();
  sessions.recordTurn('Normal', answer('A'), 'A');
  sessions.setPrivate(true); sessions.recordTurn('Private', answer('B'), 'B');
  const current = sessions.deleteAll();
  assert.equal(sessions.isPrivate(), false);
  assert.equal(current.messages.length, 0);
  assert.equal(persistentStore.list().length, 0);
  assert.equal(sessions.list().length, 0);
});

test('M2 commands are localized and tolerant; unknown speech stays a question', async () => {
  const en = { f: k => ({ cmdNew: 'new chat', cmdChats: 'open chats', cmdStop: 'stop speaking', cmdReplay: 'hear again' })[k] };
  const hi = (await import('../home/strings/hi.js')).default;
  const hiS = { f: k => hi[k] };
  assert.equal(normalizeCommand('  New   Chat! '), 'new chat');
  assert.equal(parseVoiceCommand(' NEW CHAT. ', en), 'new');
  assert.equal(parseVoiceCommand('open chats', en), 'chats');
  assert.equal(parseVoiceCommand('stop speaking', en), 'stop');
  assert.equal(parseVoiceCommand('hear again', en), 'replay');
  assert.equal(parseVoiceCommand('नई चैट।', hiS), 'new');
  assert.equal(parseVoiceCommand('What is the weather?', en), null);
  assert.equal(parseVoiceCommand('', en), null);
  assert.equal(HANDS_FREE_DEFAULT, false);
});

test('M2 shell, UI controls, privacy guard and human-review flags are present', async () => {
  const [sw, app, html, css] = await Promise.all([
    readFile(new URL('../home/sw.js', import.meta.url), 'utf8'),
    readFile(new URL('../home/app.js', import.meta.url), 'utf8'),
    readFile(new URL('../home/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../home/home.css', import.meta.url), 'utf8'),
  ]);
  assert.match(sw, /vh-6/);
  for (const file of ['store.js', 'backup.js', 'memory.js', 'chats.js', 'commands.js']) assert.ok(sw.includes(`'${file}'`), file);
  assert.match(app, /const handsFree = HANDS_FREE_DEFAULT/);
  assert.match(app, /chats\.isPrivate\(\).*navigator\.doNotTrack/);
  assert.ok(!app.includes('handsFree = true'));
  for (const id of ['chatsSheet', 'newChat', 'privateMode', 'backupSave', 'backupRestore', 'deleteAll', 'handsFree']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /id="handsFree" disabled/);
  assert.equal((html.match(/data-chip=/g) || []).length, 3);
  assert.ok(css.includes('.chat-item') && css.includes('.chip'));
  for (const code of ['bn', 'gu', 'hi', 'kn', 'ml', 'mr', 'pa', 'ta', 'te']) {
    const text = await readFile(new URL(`../home/strings/${code}.js`, import.meta.url), 'utf8');
    assert.ok(text.includes('// NEEDS HUMAN REVIEW (machine-drafted) — Phase 1 M2 UI strings.'), code);
  }
});

test('M2 isSafeUrl helper allows https, http, tel, mailto and rejects javascript, data, vbscript, blob, protocol-relative; allows same-site relative', () => {
  assert.equal(isSafeUrl('https://example.com'), true);
  assert.equal(isSafeUrl('http://example.com'), true);
  assert.equal(isSafeUrl('tel:+1234567890'), true);
  assert.equal(isSafeUrl('mailto:test@example.com'), true);
  assert.equal(isSafeUrl('HTTPS://EXAMPLE.COM'), true);
  assert.equal(isSafeUrl('  https://example.com  '), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('JavaScript:alert(1)'), false);
  assert.equal(isSafeUrl(' data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeUrl('blob:https://example.com/abc'), false);
  assert.equal(isSafeUrl('../d/487/'), true); // same-site map link
  assert.equal(isSafeUrl('/relative/path'), true);
  assert.equal(isSafeUrl('//evil.example.com/x'), false);
  assert.equal(isSafeUrl('java\tscript:alert(1)'), false);
  assert.equal(isSafeUrl('\njavascript:alert(1)'), false);
  assert.equal(isSafeUrl(''), false);
  assert.equal(isSafeUrl(null), false);
  assert.equal(isSafeUrl(undefined), false);
});

test('M2 URL sanitization on import removes unsafe urls from answer fields and drops link/action entries without safe url', () => {
  const { sessions, persistentStore } = setup();
  const maliciousAnswer = {
    kind: 'chat',
    text: 'Test',
    actions: [
      { label: 'Safe', url: 'https://safe.example.com' },
      { label: 'Unsafe', url: 'javascript:alert(1)' },
      { label: 'Data URI', url: 'data:text/html,<script>alert(1)</script>' },
      { label: 'VBScript', url: 'vbscript:msgbox(1)' },
      { label: 'Map', url: '../d/487/' },
      { label: 'Spaced', url: ' JavaScript:alert(1)' },
    ],
    links: [
      { label: 'Good', url: 'http://good.example.com' },
      { label: 'Bad', url: 'javascript:steal()' },
    ],
    citations: [
      { source: 'Test', year: 2026, url: 'https://cite.example.com' },
      { source: 'Bad', year: 2026, url: 'javascript:bad()' },
    ],
    customField: { url: 'javascript:evil()', href: 'data:bad' },
  };
  const payload = {
    format: 'voiceless-chats',
    v: 1,
    chats: [{
      id: 'test-import',
      title: 'Test',
      messages: [
        { role: 'user', content: 'Q' },
        { role: 'assistant', content: 'A', answer: maliciousAnswer },
      ],
      createdAt: 1,
      updatedAt: 2,
    }],
  };
  sessions.importAll(payload);
  const chat = persistentStore.get('test-import');
  assert.ok(chat);
  const assistantMsg = chat.messages[1];
  const ans = assistantMsg.answer;
  // Safe URLs kept
  assert.deepEqual(ans.actions.map(x => x.url), ['https://safe.example.com', '../d/487/']);
  assert.equal(ans.links.length, 1);
  assert.equal(ans.links[0].url, 'http://good.example.com');
  assert.equal(ans.citations.length, 2); // source text kept, unsafe url removed
  assert.equal(ans.citations[0].url, 'https://cite.example.com');
  assert.equal(ans.citations[1].url, undefined);
  // Unsafe URLs removed from nested objects
  assert.equal(ans.customField.url, undefined);
  assert.equal(ans.customField.href, undefined);
});

test('M2 URL sanitization on restoreLatest and open cleans stored unsafe urls', () => {
  const { sessions, persistentStore } = setup();
  // Directly save a chat with unsafe URLs to simulate old data
  const maliciousAnswer = {
    kind: 'chat',
    text: 'Test',
    actions: [{ label: 'Unsafe', url: 'javascript:alert(1)' }],
    links: [{ label: 'Bad', url: 'data:text/html,<script>alert(1)</script>' }],
  };
  persistentStore.save({
    id: 'old-chat',
    title: 'Old',
    messages: [
      { role: 'user', content: 'Q' },
      { role: 'assistant', content: 'A', answer: maliciousAnswer },
    ],
    createdAt: 1,
    updatedAt: 2,
  });
  // restoreLatest should sanitize
  const restored = sessions.restoreLatest();
  assert.equal(restored.id, 'old-chat');
  const ans = restored.messages[1].answer;
  assert.equal(ans.actions.length, 0);
  assert.equal(ans.links.length, 0);
  // open should also sanitize
  const opened = sessions.open('old-chat');
  assert.ok(opened);
  const ans2 = opened.messages[1].answer;
  assert.equal(ans2.actions.length, 0);
  assert.equal(ans2.links.length, 0);
});

test('M2 under-18 lock forces private mode and prevents turning it off', () => {
  const { sessions } = setup();
  assert.equal(sessions.isUnder18Locked(), false);
  sessions.setUnder18Lock(true);
  assert.equal(sessions.isUnder18Locked(), true);
  assert.equal(sessions.isPrivate(), true);
  // Trying to turn off private mode should not work
  const chat = sessions.setPrivate(false);
  assert.equal(sessions.isPrivate(), true);
  assert.equal(sessions.isUnder18Locked(), true);
  // Releasing the lock should return to normal mode with fresh chat
  sessions.setUnder18Lock(false);
  assert.equal(sessions.isUnder18Locked(), false);
  assert.equal(sessions.isPrivate(), false);
  assert.equal(sessions.current().messages.length, 0);
});

test('M2 javascript: link in an imported backup is dropped, safe and map links kept, citation text kept', () => {
  const payload = { format: 'voiceless-chats', v: 1, chats: [{ id: 'js-import', title: 'T', createdAt: 1, updatedAt: 2, messages: [
    { role: 'user', content: 'Q' },
    { role: 'assistant', content: 'A', answer: { kind: 'tile', tile: 'map', text: 'A',
      actions: [{ label: 'Bad', url: 'javascript:alert(1)' }, { label: 'Map', url: '../d/487/' }],
      links: [{ label: 'Phone', url: 'tel:112' }, { label: 'Mail', url: 'mailto:x@example.com' }],
      citations: [{ source: 'Census 2011', year: 2011, url: '' }, { source: 'Bad cite', url: 'javascript:alert(2)' }] } },
  ] }] };
  const [chat] = validateChatImport(payload);
  const a = chat.messages[1].answer;
  assert.deepEqual(a.actions.map(x => x.url), ['../d/487/']);
  assert.deepEqual(a.links.map(x => x.url), ['tel:112', 'mailto:x@example.com']);
  assert.equal(a.citations.length, 2);
  assert.equal(a.citations[1].url, undefined);
  assert.ok(!JSON.stringify(chat).toLowerCase().includes('javascript:'));
});
