import test from 'node:test';
import assert from 'node:assert/strict';
import { maskPhone, scrub, log, setLogSink, memorySink } from '../src/log.js';

test('maskPhone masks all but the first and last two digits', () => {
  assert.equal(maskPhone('919900752200'), '91********00');
  assert.equal(maskPhone(919900752200), '91********00');
  assert.equal(maskPhone('+91 99007-52200'), '91********00');
  assert.equal(maskPhone('123456'), '12**56');
  assert.equal(maskPhone('12345'), '***');
  assert.equal(maskPhone(''), '***');
  assert.equal(maskPhone(null), '');
  assert.equal(maskPhone(undefined), '');
});

test('scrub masks phone numbers in supported formats', () => {
  assert.equal(scrub('call 919900752200 now'), 'call 91********00 now');
  assert.equal(scrub('call +91 99007 52200 now'), 'call 91********00 now');
  assert.equal(scrub('call +91-99007-52200 now'), 'call 91********00 now');
  assert.equal(scrub('123456 remains'), '123456 remains');
});

test('scrub redacts bearer credentials, signatures, and Meta tokens', () => {
  assert.equal(scrub('Bearer secret-value'), 'Bearer [redacted]');
  assert.equal(scrub('sha256=abcdef0123456789'), 'sha256=[redacted]');
  assert.equal(scrub('EAAG12345678901234567890'), '[redacted]');
});

test('log uses an allow-list and drops phone and unknown fields', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);

  log('test', {
    id: 'wamid.test',
    status: 200,
    code: 190,
    attempt: 1,
    attempts: 2,
    reason: 'retry',
    type: 'text',
    error: new TypeError('private error message'),
    from: '919900752200',
    to: '919900752201',
    wa_id: '919900752202',
    phone: '919900752203',
    number: '919900752204',
    body: 'private body',
    text: 'private text',
    token: 'test_token_not_real',
    secret: 'private secret',
    authorization: 'Bearer private',
    message: 'private message',
    caption: 'private caption'
  }, 'info');

  setLogSink(null);
  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry), ['t', 'level', 'event', 'id', 'status', 'code', 'attempt', 'attempts', 'reason', 'type', 'error']);
  assert.equal(entry.error, 'TypeError');
  assert.ok(!lines[0].includes('91990075220'));
  assert.ok(!lines[0].includes('91*'));
  for (const key of ['from', 'to', 'wa_id', 'phone', 'number', 'body', 'text', 'token', 'secret', 'authorization', 'message', 'caption']) {
    assert.ok(!(key in entry));
  }
});

test('log scrubs allowed strings, truncates them, and keeps allowed primitives', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);

  log('test', {
    reason: `Bearer secret-value ${'x'.repeat(300)}`,
    status: 503,
    attempts: 3,
    count: 42,
    enabled: true,
    missing: null,
    absent: undefined,
    object: { phone: '919900752200' },
    array: ['919900752201']
  });

  setLogSink(null);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.reason.length, 200);
  assert.match(entry.reason, /^Bearer \[redacted\]/);
  assert.equal(entry.status, 503);
  assert.equal(entry.attempts, 3);
  for (const key of ['count', 'enabled', 'missing', 'absent', 'object', 'array']) {
    assert.ok(!(key in entry));
  }
});

test('log never throws on circular objects', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);

  const circular = { name: 'circle' };
  circular.self = circular;
  assert.doesNotThrow(() => log('circular', { circular }));
  setLogSink(null);

  assert.equal(lines.length, 1);
  assert.doesNotThrow(() => JSON.parse(lines[0]));
});

test('setLogSink swaps sinks and null restores the default', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);
  log('captured', { value: 1 });
  setLogSink(null);

  const original = console.log;
  const defaults = [];
  console.log = (line) => defaults.push(line);
  try {
    log('default', { value: 2 });
  } finally {
    console.log = original;
  }

  assert.equal(lines.length, 1);
  assert.equal(JSON.parse(lines[0]).event, 'captured');
  assert.equal(JSON.parse(defaults[0]).event, 'default');
});

test('log emits one line of valid JSON with only allowed fields', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);
  log('json', { reason: 'first\nsecond', detail: 'dropped' });
  setLogSink(null);

  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('\n'));
  const entry = JSON.parse(lines[0]);
  assert.match(entry.t, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(entry.level, 'info');
  assert.equal(entry.event, 'json');
  assert.equal(entry.reason, 'first\nsecond');
  assert.ok(!('detail' in entry));
});

test('log accepts only an error name for the error field', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);
  log('errors', { error: 'private error message' });
  setLogSink(null);

  const entry = JSON.parse(lines[0]);
  assert.ok(!('error' in entry));
});
