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

test('log masks phone fields and redacts sensitive fields', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);

  log('test', {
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
  assert.equal(entry.from, '91********00');
  assert.equal(entry.to, '91********01');
  assert.equal(entry.wa_id, '91********02');
  assert.equal(entry.phone, '91********03');
  assert.equal(entry.number, '91********04');
  for (const key of ['body', 'text', 'token', 'secret', 'authorization', 'message', 'caption']) {
    assert.equal(entry[key], '[redacted]');
  }
});

test('log scrubs, truncates, and keeps primitive fields', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);

  log('test', {
    detail: `919900752200 ${'x'.repeat(300)}`,
    count: 42,
    enabled: true,
    missing: null,
    absent: undefined,
    object: { phone: '919900752200' },
    array: ['919900752201']
  });

  setLogSink(null);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.detail.length, 200);
  assert.match(entry.detail, /^91\*+00 /);
  assert.equal(entry.count, 42);
  assert.equal(entry.enabled, true);
  assert.ok(!('missing' in entry));
  assert.ok(!('absent' in entry));
  assert.match(entry.object, /91\*+00/);
  assert.match(entry.array, /91\*+01/);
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

test('log emits one line of valid JSON', () => {
  const { lines, sink } = memorySink();
  setLogSink(sink);
  log('json', { detail: 'first\nsecond' });
  setLogSink(null);

  assert.equal(lines.length, 1);
  assert.ok(!lines[0].includes('\n'));
  const entry = JSON.parse(lines[0]);
  assert.match(entry.t, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(entry.level, 'info');
  assert.equal(entry.event, 'json');
  assert.equal(entry.detail, 'first\nsecond');
});
