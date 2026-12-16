import test from 'node:test';
import assert from 'node:assert/strict';
import { SenderSession } from '../src/worker.js';

const RETENTION_MS = 30 * 24 * 3600 * 1000;

function fakeStorage({ withAlarm = true } = {}) {
  const values = new Map();
  const puts = [];
  const alarms = [];
  let deletes = 0;
  const storage = {
    values,
    puts,
    alarms,
    get deletes() { return deletes; },
    async get(key) { return values.get(key); },
    async put(value) {
      puts.push(value);
      for (const [key, item] of Object.entries(value)) values.set(key, item);
    },
    async deleteAll() {
      deletes++;
      values.clear();
    }
  };
  if (withAlarm) storage.setAlarm = async timestamp => { alarms.push(timestamp); };
  return storage;
}

test('SenderSession persists only acknowledged ids and schedules a 30-day alarm on writes', async () => {
  const storage = fakeStorage();
  const session = new SenderSession({ storage }, {});
  session.session = {
    conv: { lang: 'en' },
    snapshot: () => ({ short: [1], day: [2] }),
    handle: async () => 'reply'
  };
  session.seen = Date.now();

  const handled = await session.fetch(new Request('https://do/msg', {
    method: 'POST',
    body: JSON.stringify({ id: 'wamid.unacknowledged', body: 'hello' })
  }));
  assert.equal(handled.status, 200);
  assert.deepEqual(storage.puts.at(-1).seen, [], 'the in-flight id is not persisted as seen');
  assert.equal(storage.alarms.length, 1);

  const acknowledged = await session.fetch(new Request('https://do/ack', {
    method: 'POST',
    body: JSON.stringify({ id: 'wamid.unacknowledged', ok: true })
  }));
  assert.equal(acknowledged.status, 200);
  assert.deepEqual(storage.puts.at(-1).seen.map(([id]) => id), ['wamid.unacknowledged']);
  assert.equal(storage.alarms.length, 2);
  assert.ok(storage.alarms.every(timestamp => timestamp > Date.now() + RETENTION_MS - 5000));
});

test('SenderSession alarm deletes all stored data and resets in-memory state', async () => {
  const storage = fakeStorage();
  const session = new SenderSession({ storage }, {});
  await session.fetch(new Request('https://do/ack', {
    method: 'POST',
    body: JSON.stringify({ id: 'wamid.seen', ok: true })
  }));
  assert.equal(session._seenMap.size, 1);

  await session.alarm();
  assert.equal(storage.deletes, 1);
  assert.equal(storage.values.size, 0);
  assert.equal(session._seenMap.size, 0);
  assert.equal(session.session, null);
});

test('SenderSession tolerates storage without setAlarm or deleteAll', async () => {
  const storage = fakeStorage({ withAlarm: false });
  delete storage.deleteAll;
  const session = new SenderSession({ storage }, {});

  await assert.doesNotReject(() => session.fetch(new Request('https://do/ack', {
    method: 'POST',
    body: JSON.stringify({ id: 'wamid.seen', ok: true })
  })));
  await assert.doesNotReject(() => session.alarm());
});

test('SenderSession: a failed send (ack ok:false) releases the id so a redelivery is answered', async () => {
  const storage = fakeStorage();
  const session = new SenderSession({ storage }, {});
  session.session = { conv: { lang: 'en' }, snapshot: () => ({ short: [], day: [] }), handle: async () => 'reply' };
  session.seen = Date.now();
  const msg = () => session.fetch(new Request('https://do/msg', { method: 'POST', body: JSON.stringify({ id: 'wamid.retry', body: 'hi' }) }));
  assert.equal((await msg().then(r => r.json())).reply, 'reply');
  const nack = await session.fetch(new Request('https://do/ack', { method: 'POST', body: JSON.stringify({ id: 'wamid.retry', ok: false }) }));
  assert.equal(nack.status, 200);
  assert.equal((await msg().then(r => r.json())).reply, 'reply', 'redelivery after a failed send is answered again');
  assert.deepEqual(storage.puts.at(-1).seen, []);
});
