export const BACKUP_FORMAT = 'voiceless-backup';
export const BACKUP_VERSION = 1;
export const DEFAULT_ITERATIONS = 600000;
export const MIN_PASSPHRASE = 6;

const SALT_BYTES = 16;
const IV_BYTES = 12;
const MIN_ITERATIONS = 100000;
const MAX_ITERATIONS = 2000000;
const BASE64_CHUNK = 0x8000;
const NOTE = 'Encrypted Voiceless backup. Open it on voiceless.in with your password.';

function validatePassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.trim().length < MIN_PASSPHRASE) {
    throw new Error('weak_passphrase');
  }
}

function validateIterations(iterations) {
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new Error('not_backup');
  }
}

// Convert in chunks so large backups do not exceed a function's argument limit.
function bytesToBase64(bytes) {
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    const chunk = bytes.subarray(offset, offset + BASE64_CHUNK);
    let binary = '';
    for (let index = 0; index < chunk.length; index += 1) {
      binary += String.fromCharCode(chunk[index]);
    }
    chunks.push(binary);
  }
  return btoa(chunks.join(''));
}

function base64ToBytes(value) {
  if (typeof value !== 'string') {
    throw new Error('not_backup');
  }
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function additionalData(iterations) {
  return new TextEncoder().encode(`${BACKUP_FORMAT}|${BACKUP_VERSION}|${iterations}`);
}

async function deriveKey(passphrase, salt, iterations, usage, crypto) {
  const passphraseBytes = new TextEncoder().encode(passphrase);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passphraseBytes,
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export async function encryptBackup(
  data,
  passphrase,
  { iterations = DEFAULT_ITERATIONS, crypto = globalThis.crypto, now = Date.now() } = {},
) {
  validatePassphrase(passphrase);
  validateIterations(iterations);

  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, iterations, 'encrypt', crypto);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: additionalData(iterations) },
    key,
    plaintext,
  );

  const timestamp = typeof now === 'function' ? now() : now;
  const backup = {
    format: BACKUP_FORMAT,
    v: BACKUP_VERSION,
    note: NOTE,
    createdAt: new Date(timestamp).toISOString(),
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt: bytesToBase64(salt),
    },
    cipher: {
      name: 'AES-GCM',
      iv: bytesToBase64(iv),
    },
    data: bytesToBase64(new Uint8Array(ciphertext)),
  };

  return JSON.stringify(backup, null, 1);
}

export async function decryptBackup(text, passphrase, { crypto = globalThis.crypto } = {}) {
  validatePassphrase(passphrase);

  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('not_backup');
  }

  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('not_backup');
  }
  if (
    backup.format !== BACKUP_FORMAT
    || backup.v !== BACKUP_VERSION
    || typeof backup.note !== 'string'
    || typeof backup.createdAt !== 'string'
    || !backup.kdf
    || typeof backup.kdf !== 'object'
    || backup.kdf.name !== 'PBKDF2'
    || backup.kdf.hash !== 'SHA-256'
    || !backup.cipher
    || typeof backup.cipher !== 'object'
    || backup.cipher.name !== 'AES-GCM'
    || typeof backup.data !== 'string'
  ) {
    throw new Error('not_backup');
  }

  validateIterations(backup.kdf.iterations);

  let salt;
  let iv;
  let ciphertext;
  try {
    salt = base64ToBytes(backup.kdf.salt);
    iv = base64ToBytes(backup.cipher.iv);
    ciphertext = base64ToBytes(backup.data);
  } catch {
    throw new Error('not_backup');
  }

  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
    throw new Error('not_backup');
  }

  const key = await deriveKey(passphrase, salt, backup.kdf.iterations, 'decrypt', crypto);
  let plaintext;
  try {
    plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: additionalData(backup.kdf.iterations),
      },
      key,
      ciphertext,
    );
  } catch {
    throw new Error('wrong_passphrase');
  }

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
  } catch {
    throw new Error('not_backup');
  }
}

export function backupFileName(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `voiceless-backup-${year}-${month}-${day}.json`;
}
