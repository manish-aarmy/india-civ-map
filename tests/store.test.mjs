// Tests for home/store.js (Phase 1, M1b). Acceptance criteria: notes/PHASE1-AC.md
// Run: node --test tests/store.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, STORE_KEY, STORE_FORMAT, STORE_VERSION } from '../home/store.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
  };
}

function throwingStorage() {
  return {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
    removeItem() { throw new Error('denied'); },
  };
}

const chat = (id, updatedAt, messages = []) => ({ id, title: `t-${id}`, messages, createdAt: 1, updatedAt });

test('AC-STORE 1/3: createStore uses the given storage and exposes the API', () => {
  const storage = fakeStorage();
  const store = createStore({ storage });
  for (const fn of ['list', 'get', 'save', 'remove', 'clear', 'exportAll']) {
    assert.equal(typeof store[fn], 'function', `${fn} missing`);
  }
});

test('AC-STORE 2/3: chats live under one storage key', () => {
  const storage = fakeStorage();
  const store = createStore({ storage });
  store.save(chat('a', 1));
  assert.deepEqual([...storage.map.keys()], [STORE_KEY]);
  const raw = JSON.parse(storage.map.get(STORE_KEY));
  assert.equal(raw.format, STORE_FORMAT);
  assert.equal(raw.v, STORE_VERSION);
});

test('AC-STORE 3: list/get/save/remove/clear/exportAll behave as specified', () => {
  const storage = fakeStorage();
  const store = createStore({ storage });
  store.save(chat('a', 10, [{ role: 'user', text: 'hi' }]));
  store.save(chat('b', 20, [{ role: 'user', text: 'yo' }, { role: 'bot', text: 'ok' }]));

  const list = store.list();
  assert.deepEqual(list.map(c => c.id), ['b', 'a'], 'newest first');
  assert.equal(list[0].messageCount, 2);
  assert.equal(list[1].title, 't-a');
  assert.equal(typeof list[0].updatedAt, 'number');

  const got = store.get('a');
  assert.equal(got.messages.length, 1);
  assert.equal(store.get('missing'), null);

  store.save(chat('a', 30, [{ role: 'user', text: 'again' }]));
  assert.equal(store.get('a').messages.length, 1, 'save upserts');
  assert.equal(store.list().length, 2, 'save does not duplicate');

  assert.equal(store.remove('a'), true);
  assert.equal(store.remove('a'), false);
  assert.equal(store.list().length, 1);

  const exported = store.exportAll();
  assert.equal(exported.format, STORE_FORMAT);
  assert.equal(exported.v, STORE_VERSION);
  assert.equal(exported.chats.length, 1);
  assert.equal(exported.chats[0].id, 'b');

  store.clear();
  assert.deepEqual(store.list(), []);
  assert.equal(store.exportAll().chats.length, 0);
});

test('AC-STORE 3: save rejects a chat without a string id or with non-array messages', () => {
  const store = createStore({ storage: fakeStorage() });
  assert.throws(() => store.save({ messages: [] }), /bad_chat/);
  assert.throws(() => store.save({ id: 42, messages: [] }), /bad_chat/);
  assert.throws(() => store.save({ id: 'x' }), /bad_chat/);
});

test('AC-STORE 4: corrupt stored JSON is treated as an empty list, never a throw', () => {
  const storage = fakeStorage({ [STORE_KEY]: '{not json' });
  const store = createStore({ storage });
  assert.deepEqual(store.list(), []);
  assert.equal(store.get('a'), null);
  assert.equal(store.exportAll().chats.length, 0);
});

test('AC-STORE 4: stored JSON of the wrong shape is treated as empty', () => {
  const storage = fakeStorage({ [STORE_KEY]: JSON.stringify({ chats: 'nope' }) });
  assert.deepEqual(createStore({ storage }).list(), []);
  const bad2 = fakeStorage({ [STORE_KEY]: JSON.stringify([1, 2, 3]) });
  assert.deepEqual(createStore({ storage: bad2 }).list(), []);
});

test('AC-STORE 5: a storage that throws never crashes the caller', () => {
  const store = createStore({ storage: throwingStorage() });
  assert.deepEqual(store.list(), []);
  const saved = store.save(chat('a', 5, [{ role: 'user', text: 'hi' }]));
  assert.equal(saved.id, 'a');
  assert.equal(store.get('a').messages.length, 1);
  assert.equal(store.list().length, 1);
  assert.equal(store.remove('a'), true);
  store.clear();
  assert.deepEqual(store.list(), []);
});

test('AC-STORE 5: a write that fails mid-session keeps the session working', () => {
  const storage = fakeStorage();
  const store = createStore({ storage });
  store.save(chat('a', 1));
  storage.setItem = () => { throw new Error('quota'); };
  store.save(chat('b', 2));
  assert.deepEqual(store.list().map(c => c.id), ['b', 'a'], 'in-memory fallback still lists both');
});

test('AC-STORE 6: no network or analytics calls are made', () => {
  const originalFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = () => { fetched += 1; return Promise.resolve({}); };
  try {
    const store = createStore({ storage: fakeStorage() });
    store.save(chat('a', 1));
    store.list();
    store.exportAll();
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(fetched, 0);
});

test('AC-STORE 7: list is sorted by updatedAt descending', () => {
  const store = createStore({ storage: fakeStorage() });
  store.save(chat('a', 1));
  store.save(chat('b', 100));
  store.save(chat('c', 50));
  assert.deepEqual(store.list().map(c => c.id), ['b', 'c', 'a']);
});
