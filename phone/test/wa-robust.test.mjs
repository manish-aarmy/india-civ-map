import test from 'node:test';
import assert from 'node:assert/strict';
import {
  graph,
  parseWaPayload,
  processWa,
  sendText,
  markRead,
  firstTime,
  _resetSeen
} from '../src/wa.js';
import { memorySink, setLogSink } from '../src/log.js';

const ENV = {
  WA_TOKEN: 'test_wa_token_not_real',
  WA_PHONE_NUMBER_ID: '100000000000001',
  WA_MAX_AGE_SEC: '3600'
};

const message = ({ id = 'wamid.test', from = '919900752200', type = 'text', text = 'hello', timestamp = '1700000000' } = {}) => ({
  id,
  from,
  type,
  timestamp,
  ...(type === 'text' ? { text: { body: text } } : {})
});

const payload = (messages, extra = {}) => ({
  object: 'whatsapp_business_account',
  entry: [{
    changes: [{
      field: 'messages',
      value: { messaging_product: 'whatsapp', messages, ...extra }
    }]
  }]
});

function jsonResponse(status, body = {}, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

test('parseWaPayload survives hostile inputs and returns an empty array', () => {
  const hostile = [
    null,
    undefined,
    123,
    'not a payload',
    [],
    {},
    { object: 'wrong_object', entry: [] },
    { object: 'whatsapp_business_account', entry: null },
    { object: 'whatsapp_business_account', entry: 'not an array' },
    { object: 'whatsapp_business_account', entry: [null] },
    { object: 'whatsapp_business_account', entry: [{ changes: null }] },
    { object: 'whatsapp_business_account', entry: [{ changes: 'not an array' }] },
    { object: 'whatsapp_business_account', entry: [{ changes: [null] }] },
    { object: 'whatsapp_business_account', entry: [{ changes: [{ value: null }] }] },
    { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: null } }] }] },
    { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: 'not an array' } }] }] },
    { object: 'whatsapp_business_account', entry: [{ changes: [{ value: { messages: [null, 'bad', 42] } }] }] },
    payload([{ id: 'bad-from', from: 'not-a-number' }]),
    payload([{ id: 'x'.repeat(201), from: '919900752200' }])
  ];

  for (const input of hostile) {
    assert.doesNotThrow(() => parseWaPayload(input));
    assert.deepEqual(parseWaPayload(input), []);
  }
});

test('parseWaPayload preserves supported message content and adds a timestamp', () => {
  const parsed = parseWaPayload(payload([
    message({ id: 'text-1', text: ' hello ' }),
    { id: 'button-1', from: '919900752200', type: 'button', button: { text: 'Press me' } },
    {
      id: 'interactive-1',
      from: '919900752200',
      type: 'interactive',
      interactive: { button_reply: { title: 'Choice' } }
    },
    { id: 'invalid-ts', from: '919900752200', type: 'text', text: { body: 'x' }, timestamp: 'not-a-number' }
  ]));

  assert.deepEqual(parsed.map(item => item.text), ['hello', 'Press me', 'Choice', 'x']);
  assert.equal(parsed[0].ts, 1700000000);
  assert.equal(parsed[3].ts, 0);
});

test('parseWaPayload caps text at 4096 characters', () => {
  const [parsed] = parseWaPayload(payload([message({ text: 'x'.repeat(5000) })]));
  assert.equal(parsed.text.length, 4096);
});

test('graph retries 500, 500, then 200 with exponential backoff', async () => {
  const responses = [jsonResponse(500), jsonResponse(500), jsonResponse(200)];
  const sleeps = [];
  let calls = 0;

  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => responses[calls++],
    sleep: async (ms) => { sleeps.push(ms); },
    retries: 2
  });

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.attempts, 3);
  assert.deepEqual(sleeps, [250, 750]);
});

test('graph honors a numeric Retry-After header', async () => {
  const sleeps = [];
  let calls = 0;

  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => calls++ === 0
      ? jsonResponse(429, {}, { 'retry-after': '2' })
      : jsonResponse(200),
    sleep: async (ms) => { sleeps.push(ms); },
    retries: 2
  });

  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
  assert.deepEqual(sleeps, [2000]);
});

test('graph does not retry an ordinary 4xx', async () => {
  let calls = 0;
  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => {
      calls++;
      return jsonResponse(400, { error: { code: 100, error_subcode: 1, type: 'BadRequest' } });
    },
    sleep: async () => assert.fail('must not sleep')
  });

  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.equal(result.attempts, 1);
  assert.equal(result.code, 100);
  assert.equal(result.permanent, true);
  assert.equal(calls, 1);
});

test('graph marks 401 and error code 190 as an invalid token', async () => {
  const unauthorized = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => jsonResponse(401),
    sleep: async () => assert.fail('must not sleep')
  });
  assert.equal(unauthorized.permanent, true);
  assert.equal(unauthorized.tokenInvalid, true);

  const expired = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => jsonResponse(400, { error: { code: 190, error_subcode: 460, type: 'OAuthException' } }),
    sleep: async () => assert.fail('must not sleep')
  });
  assert.equal(expired.permanent, true);
  assert.equal(expired.tokenInvalid, true);
  assert.equal(expired.code, 190);
});

test('graph marks error code 131030 as a permanent recipient failure', async () => {
  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => jsonResponse(400, { error: { code: 131030 } }),
    sleep: async () => assert.fail('must not sleep')
  });

  assert.equal(result.permanent, true);
  assert.equal(result.code, 131030);
  assert.equal(result.tokenInvalid, undefined);
});

test('graph retries thrown network errors and can recover', async () => {
  const sleeps = [];
  let calls = 0;

  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => {
      calls++;
      if (calls < 3) throw new Error('network unavailable');
      return jsonResponse(200);
    },
    sleep: async (ms) => { sleeps.push(ms); },
    retries: 2
  });

  assert.equal(result.ok, true);
  assert.equal(result.attempts, 3);
  assert.deepEqual(sleeps, [250, 750]);
});

test('graph returns failure after all retryable attempts fail', async () => {
  let calls = 0;
  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async () => {
      calls++;
      return jsonResponse(500);
    },
    sleep: async () => {}
  });

  assert.equal(result.ok, false);
  assert.equal(result.status, 500);
  assert.equal(result.attempts, 3);
  assert.equal(result.permanent, false);
  assert.equal(calls, 3);
});

test('graph skips requests when credentials are missing', async () => {
  let called = false;
  const result = await graph({ WA_TOKEN: '', WA_PHONE_NUMBER_ID: '1' }, 'messages', {}, {
    fetchImpl: async () => {
      called = true;
      return jsonResponse(200);
    }
  });

  assert.deepEqual(result, { ok: false, skipped: true, attempts: 0 });
  assert.equal(called, false);
});

test('graph passes a signal and handles an aborted request', async () => {
  let receivedSignal;
  const result = await graph(ENV, 'messages', { to: '919900752200' }, {
    fetchImpl: async (_url, init) => {
      receivedSignal = init.signal;
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
      });
    },
    sleep: async () => {},
    retries: 0,
    timeoutMs: 10
  });

  assert.ok(receivedSignal);
  assert.equal(result.ok, false);
  assert.equal(result.status, 0);
  assert.equal(result.attempts, 1);
});

test('sendText and markRead accept a plain fetch function', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body), signal: init.signal });
    return jsonResponse(200);
  };

  assert.equal((await sendText(ENV, '919900752200', 'hello', fetchImpl)).ok, true);
  assert.equal((await markRead(ENV, 'wamid.test', fetchImpl)).ok, true);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.signal));
  assert.equal(calls[0].body.text.body, 'hello');
  assert.equal(calls[1].body.status, 'read');
});

test('processWa ignores reactions and status-only payloads without making calls', async () => {
  _resetSeen();
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return jsonResponse(200);
  };

  const reaction = await processWa(payload([message({ id: 'reaction-1', type: 'reaction' })]), ENV, async () => 'reply', { fetchImpl });
  assert.deepEqual(reaction, { received: 1, answered: 0, skipped: 1, failed: 0 });
  assert.equal(calls, 0);

  const statuses = await processWa({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: { statuses: [{ id: 'status-1', status: 'delivered' }] } }] }]
  }, ENV, async () => 'reply', { fetchImpl });
  assert.deepEqual(statuses, { received: 0, answered: 0, skipped: 0, failed: 0 });
  assert.equal(calls, 0);
});

test('processWa ignores stale messages and answers duplicate IDs only once', async () => {
  _resetSeen();
  const calls = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    return jsonResponse(200);
  };

  const stale = await processWa(payload([message({ id: 'stale-1', timestamp: '1000' })]), ENV, async () => 'reply', {
    fetchImpl,
    now: 2_000_000_000
  });
  assert.deepEqual(stale, { received: 1, answered: 0, skipped: 1, failed: 0 });

  const duplicatePayload = payload([message({ id: 'duplicate-1', timestamp: '1700000000' })]);
  const first = await processWa(duplicatePayload, ENV, async () => 'reply', { fetchImpl, now: 1_700_000_000_000 });
  const second = await processWa(duplicatePayload, ENV, async () => 'reply', { fetchImpl, now: 1_700_000_000_000 });
  assert.equal(first.answered, 1);
  assert.deepEqual(second, { received: 1, answered: 0, skipped: 1, failed: 0 });
  assert.equal(calls.filter(call => call.type === 'text').length, 1);
});

test('processWa isolates an ask failure and sends errorText', async () => {
  _resetSeen();
  const sent = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.type === 'text') sent.push(body.text.body);
    return jsonResponse(200);
  };

  const summary = await processWa(payload([
    message({ id: 'ask-error-1' }),
    message({ id: 'ask-ok-2' })
  ]), ENV, async current => {
    if (current.id === 'ask-error-1') throw new Error('private failure');
    return 'normal reply';
  }, { fetchImpl, now: 1_700_000_000_000, errorText: 'fallback reply' });

  assert.equal(summary.received, 2);
  assert.equal(summary.answered, 2);
  assert.equal(summary.failed, 0);
  assert.deepEqual(sent, ['fallback reply', 'normal reply']);
});

test('processWa stops a multi-part reply after a permanent failure', async () => {
  _resetSeen();
  const sent = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.type !== 'text') return jsonResponse(200);
    sent.push(body.text.body);
    return jsonResponse(400, { error: { code: 190 } });
  };

  const summary = await processWa(payload([message({ id: 'parts-1' })]), ENV, async () => ['one', 'two', 'three'], {
    fetchImpl,
    retries: 0
  });

  assert.deepEqual(sent, ['one']);
  assert.equal(summary.answered, 0);
  assert.equal(summary.failed, 1);
});

test('processWa proceeds when marking a message read fails', async () => {
  _resetSeen();
  const sent = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.status === 'read') return jsonResponse(500);
    sent.push(body.text.body);
    return jsonResponse(200);
  };

  const summary = await processWa(payload([message({ id: 'read-failure-1' })]), ENV, async () => 'reply', {
    fetchImpl,
    retries: 0
  });

  assert.deepEqual(sent, ['reply']);
  assert.equal(summary.answered, 1);
  assert.equal(summary.failed, 0);
});

test('processWa summary reports each outcome', async () => {
  _resetSeen();
  const fetchImpl = async () => jsonResponse(200);

  const summary = await processWa(payload([
    message({ id: 'summary-ok' }),
    message({ id: 'summary-reaction', type: 'reaction' }),
    message({ id: 'summary-fail' })
  ]), ENV, async current => {
    if (current.id === 'summary-ok') return 'reply';
    throw new Error('boom');
  }, {
    fetchImpl,
    now: 1_700_000_000_000,
    retries: 0
  });

  assert.deepEqual(summary, { received: 3, answered: 1, skipped: 1, failed: 1 });
});

test('processWa logs contain no full phone number, token, or message body', async () => {
  _resetSeen();
  const { lines, sink } = memorySink();
  setLogSink(sink);

  const fetchImpl = async () => jsonResponse(200);
  await processWa(payload([message({ id: 'privacy-1', from: '919900752200', text: 'private incoming body' })]), ENV, async () => 'private outgoing body', {
    fetchImpl
  });

  setLogSink(null);
  const output = lines.join('\n');
  assert.ok(!output.includes('919900752200'));
  assert.ok(!output.includes('test_wa_token_not_real'));
  assert.ok(!output.includes('private incoming body'));
  assert.ok(!output.includes('private outgoing body'));
  assert.ok(!output.includes('91*'));
  const allowed = new Set(['t', 'level', 'event', 'id', 'status', 'code', 'attempt', 'attempts', 'reason', 'type', 'error']);
  for (const line of lines) {
    const entry = JSON.parse(line);
    assert.ok(Object.keys(entry).every(key => allowed.has(key)));
    assert.ok(!('from' in entry));
    assert.ok(!('to' in entry));
  }
});

test('processWa leaves a failed message unseen so redelivery is answered', async () => {
  _resetSeen();
  let textCalls = 0;
  let asks = 0;
  const acknowledgements = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.status === 'read') return jsonResponse(200);
    textCalls++;
    return textCalls === 1 ? jsonResponse(500) : jsonResponse(200);
  };

  const first = await processWa(payload([message({ id: 'retry-after-failure' })]), ENV, async () => {
    asks++;
    return 'reply';
  }, {
    fetchImpl,
    retries: 0,
    onResult: async (_message, ok) => { acknowledgements.push(ok); }
  });
  assert.equal(first.answered, 0);
  assert.equal(first.failed, 1);
  assert.deepEqual(acknowledgements, [false]);

  const redelivery = await processWa(payload([message({ id: 'retry-after-failure' })]), ENV, async () => {
    asks++;
    return 'reply';
  }, {
    fetchImpl,
    retries: 0,
    onResult: async (_message, ok) => { acknowledgements.push(ok); }
  });
  assert.equal(redelivery.answered, 1);
  assert.equal(redelivery.skipped, 0);
  assert.equal(textCalls, 2);
  assert.equal(asks, 2);
  assert.deepEqual(acknowledgements, [false, true]);
});

test('processWa marks a successful message seen so redelivery is skipped', async () => {
  _resetSeen();
  let textCalls = 0;
  let asks = 0;
  const acknowledgements = [];
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.status === 'read') return jsonResponse(200);
    textCalls++;
    return jsonResponse(200);
  };
  const options = {
    fetchImpl,
    retries: 0,
    onResult: async (_message, ok) => { acknowledgements.push(ok); }
  };
  const body = payload([message({ id: 'skip-after-success' })]);

  const first = await processWa(body, ENV, async () => {
    asks++;
    return 'reply';
  }, options);
  const redelivery = await processWa(body, ENV, async () => {
    asks++;
    return 'reply';
  }, options);

  assert.equal(first.answered, 1);
  assert.deepEqual(redelivery, { received: 1, answered: 0, skipped: 1, failed: 0 });
  assert.equal(textCalls, 1);
  assert.equal(asks, 1);
  assert.deepEqual(acknowledgements, [true]);
});

test('processWa answers a concurrent duplicate only once', async () => {
  _resetSeen();
  let inFlight = false;
  let textCalls = 0;
  let releaseSend;
  let sendStarted;
  const started = new Promise(resolve => { sendStarted = resolve; });
  const gate = new Promise(resolve => { releaseSend = resolve; });
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.status === 'read') return jsonResponse(200);
    textCalls++;
    sendStarted();
    await gate;
    return jsonResponse(200);
  };
  const ask = async () => {
    if (inFlight) return { reply: null, inFlight: true };
    inFlight = true;
    return 'reply';
  };
  const options = {
    fetchImpl,
    retries: 0,
    onResult: async (_message, ok) => { if (ok) inFlight = false; }
  };
  const body = payload([message({ id: 'concurrent-duplicate' })]);

  const first = processWa(body, ENV, ask, options);
  await started;
  const duplicate = await processWa(body, ENV, ask, options);
  releaseSend();
  const original = await first;

  assert.equal(textCalls, 1);
  assert.equal(original.answered, 1);
  assert.deepEqual(duplicate, { received: 1, answered: 0, skipped: 1, failed: 0 });
});

test('firstTime remains a cheap duplicate prefilter', () => {
  _resetSeen();
  assert.equal(firstTime('one'), true);
  assert.equal(firstTime('one'), false);
  _resetSeen();
  assert.equal(firstTime('one'), true);
});
