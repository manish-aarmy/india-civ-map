import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  encryptBackup,
  decryptBackup,
  backupFileName,
} from '../home/backup.js';

const PASSPHRASE = 'correct horse battery staple';
const FAST_OPTIONS = { iterations: 100000 };

function decodeBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64(bytes) {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

test('encrypts and decrypts a backup with the requested iterations', async () => {
  const data = {
    messages: [
      { role: 'user', text: 'मेरा निवास कहाँ है?' },
      { role: 'agent', text: 'आपके निवास का पता लगाने में मदद करूँगा।' },
    ],
    settings: { language: 'hi' },
  };

  const text = await encryptBackup(data, PASSPHRASE, FAST_OPTIONS);
  const backup = JSON.parse(text);

  assert.equal(backup.format, BACKUP_FORMAT);
  assert.equal(backup.v, BACKUP_VERSION);
  assert.equal(backup.kdf.iterations, FAST_OPTIONS.iterations);
  assert.equal(decodeBase64(backup.kdf.salt).length, 16);
  assert.equal(decodeBase64(backup.cipher.iv).length, 12);
  assert.deepEqual(await decryptBackup(text, PASSPHRASE), data);
});

test('rejects a wrong passphrase', async () => {
  const text = await encryptBackup({ messages: [] }, PASSPHRASE, FAST_OPTIONS);

  await assert.rejects(
    () => decryptBackup(text, 'this is the wrong passphrase'),
    { message: 'wrong_passphrase' },
  );
});

test('rejects a tampered data byte', async () => {
  const text = await encryptBackup({ messages: ['hello'] }, PASSPHRASE, FAST_OPTIONS);
  const backup = JSON.parse(text);
  const ciphertext = decodeBase64(backup.data);
  ciphertext[0] ^= 1;
  backup.data = encodeBase64(ciphertext);

  await assert.rejects(
    () => decryptBackup(JSON.stringify(backup), PASSPHRASE),
    { message: 'wrong_passphrase' },
  );
});

test('rejects tampered iterations in the header', async () => {
  const text = await encryptBackup({ messages: ['hello'] }, PASSPHRASE, FAST_OPTIONS);
  const backup = JSON.parse(text);
  backup.kdf.iterations += 1;

  await assert.rejects(
    () => decryptBackup(JSON.stringify(backup), PASSPHRASE),
    { message: 'wrong_passphrase' },
  );
});

test('rejects JSON that is not a backup', async () => {
  await assert.rejects(
    () => decryptBackup(JSON.stringify({ hello: 'world' }), PASSPHRASE),
    { message: 'not_backup' },
  );
});

test('rejects a weak passphrase', async () => {
  await assert.rejects(
    () => encryptBackup({ messages: [] }, ' short '),
    { message: 'weak_passphrase' },
  );
});

test('round trips Hindi text as UTF-8', async () => {
  const data = {
    text: 'नमस्ते दुनिया! आपकी मदद के लिए मैं यहाँ हूँ।',
    labels: ['पानी', 'बिजली', 'रोटी'],
  };

  const text = await encryptBackup(data, PASSPHRASE, FAST_OPTIONS);
  assert.deepEqual(await decryptBackup(text, PASSPHRASE), data);
});

test('creates a backup filename from the local date', () => {
  const date = new Date(2024, 0, 5);
  assert.equal(backupFileName(date), 'voiceless-backup-2024-01-05.json');
});
