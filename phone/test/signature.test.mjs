import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSignature, validSignature } from '../src/signature.js';
import { fixture } from './helpers.mjs';

test('signature matches the official Twilio SDK (form webhook and WebSocket handshake)', async () => {
  const f = await fixture('twilio-signature.json');
  assert.equal(await computeSignature(f.token, f.url, f.params), f.signature);
  assert.equal(await computeSignature(f.token, f.wsUrl, {}), f.wsSignature);
  assert.ok(await validSignature(f.token, f.signature, f.url, f.params));
  // The Worker sees https:// for the socket; ws mode also tries wss://
  assert.ok(await validSignature(f.token, f.wsSignature, f.wsUrl.replace('wss:', 'https:'), {}, { ws: true }));
});

test('invalid signatures are rejected', async () => {
  const f = await fixture('twilio-signature.json');
  assert.equal(await validSignature(f.token, f.signature, f.url, { ...f.params, Body: 'tampered' }), false);
  assert.equal(await validSignature('other-token', f.signature, f.url, f.params), false);
  assert.equal(await validSignature(f.token, '', f.url, f.params), false);
  assert.equal(await validSignature('', f.signature, f.url, f.params), false);
});
