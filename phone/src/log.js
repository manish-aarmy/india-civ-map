// Privacy-safe structured logging for the WhatsApp helpers.
// Plain ES module with no dependencies, suitable for Cloudflare Workers and Node.

const PHONE_KEYS = new Set(['from', 'to', 'wa_id', 'phone', 'number']);
const REDACT_KEYS = new Set(['body', 'text', 'token', 'secret', 'authorization', 'message', 'caption']);

const BEARER_RE = /Bearer\s+\S+/g;
const SHA256_RE = /sha256=[0-9a-fA-F]+/g;
const EA_TOKEN_RE = /EA[A-Za-z0-9]{20,}/g;
// A phone-like run may contain spaces and dashes between its digits. The
// replacement callback verifies that the run really contains at least 7 digits.
const PHONE_RUN_RE = /\+?\d(?:[\d -]*\d)?/g;

let customSink = null;

function defaultSink(level, line) {
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

/** Replace the logging sink. Passing null restores the console-based default. */
export function setLogSink(fn) {
  customSink = typeof fn === 'function' ? fn : null;
}

/** Mask a phone number while retaining only its first and last two digits. */
export function maskPhone(value) {
  if (value === null || value === undefined) return '';

  let digits;
  try {
    digits = String(value).replace(/\D/g, '');
  } catch {
    return '***';
  }

  if (digits.length < 6) return '***';
  return digits.slice(0, 2) + '*'.repeat(digits.length - 4) + digits.slice(-2);
}

/** Remove common forms of phone numbers and credentials from a string. */
export function scrub(value) {
  let text;
  try {
    text = value === null || value === undefined ? '' : String(value);
  } catch {
    return '';
  }

  // Redact credential formats before looking for phone-like digit runs, since
  // a token or hash may itself contain a long sequence of digits.
  text = text.replace(EA_TOKEN_RE, '[redacted]');
  text = text.replace(SHA256_RE, 'sha256=[redacted]');
  text = text.replace(BEARER_RE, 'Bearer [redacted]');
  text = text.replace(PHONE_RUN_RE, match => {
    const digits = match.replace(/\D/g, '');
    return digits.length >= 7 ? maskPhone(digits) : match;
  });
  return text;
}

function stringifyObject(value) {
  try {
    const json = JSON.stringify(value);
    return typeof json === 'string' ? json : '[unserializable]';
  } catch {
    return '[unserializable]';
  }
}

function processValue(value) {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return scrub(value).slice(0, 200);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'object') return scrub(stringifyObject(value)).slice(0, 200);
  return undefined;
}

/**
 * Write one JSON line. Field names and values are sanitized so that common
 * mistakes cannot accidentally place a phone number, token, or message body in
 * application logs. This function intentionally never throws.
 */
export function log(event, fields = {}, level = 'info') {
  try {
    const safeFields = Object.create(null);
    const source = fields !== null && typeof fields === 'object' ? fields : {};
    const entries = Object.entries(source);

    for (const [key, value] of entries) {
      if (value === null || value === undefined) continue;

      if (PHONE_KEYS.has(key)) {
        safeFields[key] = maskPhone(value);
      } else if (REDACT_KEYS.has(key)) {
        safeFields[key] = '[redacted]';
      } else {
        const processed = processValue(value);
        if (processed !== undefined) safeFields[key] = processed;
      }
    }

    const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...safeFields });
    (customSink ?? defaultSink)(level, line);
  } catch {
    // Logging must never interfere with request handling.
  }
}

/** Create an in-memory sink for tests. */
export function memorySink() {
  const lines = [];
  return {
    lines,
    sink(_level, line) {
      lines.push(line);
    }
  };
}
