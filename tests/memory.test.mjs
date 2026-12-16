// Tests for home/memory.js (Phase 1, M1b). Acceptance criteria: notes/PHASE1-AC.md
// Run: node --test tests/memory.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemory, MEMORY_KEY, MEMORY_LIMIT, MEMORY_MAX_VALUE } from '../home/memory.js';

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

test('AC-MEMORY 1/3: createMemory exposes remember/recall/forget/all/clear', () => {
  const memory = createMemory({ storage: fakeStorage() });
  for (const fn of ['remember', 'recall', 'forget', 'all', 'clear']) {
    assert.equal(typeof memory[fn], 'function', `${fn} missing`);
  }
});

test('AC-MEMORY 2: remember stores a string and returns it; recall returns null when absent', () => {
  const memory = createMemory({ storage: fakeStorage() });
  assert.equal(memory.remember('district', 'Bengaluru Urban'), 'Bengaluru Urban');
  assert.equal(memory.recall('district'), 'Bengaluru Urban');
  assert.equal(memory.recall('nothing'), null);
});

test('AC-MEMORY 2: a non-string key or an over-long value is rejected', () => {
  const memory = createMemory({ storage: fakeStorage() });
  assert.throws(() => memory.remember(42, 'x'), /bad_memory/);
  assert.throws(() => memory.remember('', 'x'), /bad_memory/);
  assert.throws(() => memory.remember('k', 42), /bad_memory/);
  assert.throws(() => memory.remember('k', 'x'.repeat(MEMORY_MAX_VALUE + 1)), /bad_memory/);
  assert.equal(memory.remember('k', 'x'.repeat(MEMORY_MAX_VALUE)).length, MEMORY_MAX_VALUE);
});

test('AC-MEMORY 2/3: forget removes one key; all returns a copy; clear removes everything', () => {
  const memory = createMemory({ storage: fakeStorage() });
  memory.remember('a', '1');
  memory.remember('b', '2');
  assert.equal(memory.forget('a'), true);
  assert.equal(memory.forget('a'), false);
  assert.deepEqual(memory.all(), { b: '2' });
  const snapshot = memory.all();
  snapshot.b = 'changed';
  assert.equal(memory.recall('b'), '2', 'all() returns a copy');
  memory.clear();
  assert.deepEqual(memory.all(), {});
});

test('AC-MEMORY 3: memory lives under one storage key', () => {
  const storage = fakeStorage();
  const memory = createMemory({ storage });
  memory.remember('a', '1');
  assert.deepEqual([...storage.map.keys()], [MEMORY_KEY]);
});

test('AC-MEMORY 4: over the limit, the oldest insertion is dropped first', () => {
  const memory = createMemory({ storage: fakeStorage(), limit: 3 });
  memory.remember('a', '1');
  memory.remember('b', '2');
  memory.remember('c', '3');
  memory.remember('d', '4');
  const all = memory.all();
  assert.equal(Object.keys(all).length, 3);
  assert.equal('a' in all, false, 'oldest dropped');
  assert.deepEqual(Object.keys(all), ['b', 'c', 'd']);
});

test('AC-MEMORY 4: the default limit is 50', () => {
  const memory = createMemory({ storage: fakeStorage() });
  for (let i = 0; i < MEMORY_LIMIT + 5; i += 1) memory.remember(`k${i}`, `${i}`);
  assert.equal(Object.keys(memory.all()).length, MEMORY_LIMIT);
  assert.equal(memory.recall('k0'), null);
});

test('AC-MEMORY 5: corrupt stored JSON is treated as empty, never a throw', () => {
  const memory = createMemory({ storage: fakeStorage({ [MEMORY_KEY]: '{oops' }) });
  assert.deepEqual(memory.all(), {});
  assert.equal(memory.recall('a'), null);
  memory.remember('a', '1');
  assert.equal(memory.recall('a'), '1');
});

test('AC-MEMORY 5: stored JSON of the wrong shape is treated as empty', () => {
  const memory = createMemory({ storage: fakeStorage({ [MEMORY_KEY]: JSON.stringify(['a', 'b']) }) });
  assert.deepEqual(memory.all(), {});
});

test('AC-MEMORY 6: a storage that throws never crashes the caller', () => {
  const memory = createMemory({ storage: throwingStorage() });
  assert.deepEqual(memory.all(), {});
  memory.remember('a', '1');
  assert.equal(memory.recall('a'), '1');
  assert.equal(memory.forget('a'), true);
  memory.clear();
  assert.deepEqual(memory.all(), {});
});

test('AC-MEMORY 7: nothing leaves the phone', () => {
  const originalFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = () => { fetched += 1; return Promise.resolve({}); };
  try {
    const memory = createMemory({ storage: fakeStorage() });
    memory.remember('a', '1');
    memory.all();
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(fetched, 0);
});
