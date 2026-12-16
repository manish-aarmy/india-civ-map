// Privacy-safe structured logging for the WhatsApp helpers.
// Plain ES module with no dependencies, suitable for Cloudflare Workers and Node.

const ALLOWED_FIELDS = new Set([
  'id',
  'status',
  'code',
  'attempt',
  'attempts',
  'reason',
  'type',
  'error'
]);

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

function scrubString(value) {
  try {
    return scrub(value).slice(0, 200);
  } catch {
    return '';
  }
}

function processAllowedValue(key, value) {
  if (value === null || value === undefined) return undefined;

  if (key === 'error') {
    if (typeof value === 'string') {
      return /^[A-Za-z][A-Za-z0-9_]*$/.test(value) ? scrubString(value) : undefined;
    }
    try {
      if (value && typeof value.name === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(value.name)) {
        return scrubString(value.name);
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  if (typeof value === 'string') return scrubString(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'boolean') return value;
  return undefined;
}

/**
 * Write one JSON line. Only the fixed event metadata and a small allow-list
 * of identifiers and diagnostic values are emitted. Unknown fields are
 * dropped rather than masked, so phone numbers and message content cannot be
 * retained accidentally. This function intentionally never throws.
 */
export function log(event, fields = {}, level = 'info') {
  try {
    const safeFields = Object.create(null);
    const source = fields !== null && typeof fields === 'object' ? fields : {};

    for (const [key, value] of Object.entries(source)) {
      if (!ALLOWED_FIELDS.has(key)) continue;
      const processed = processAllowedValue(key, value);
      if (processed !== undefined) safeFields[key] = processed;
    }

    const safeEvent = typeof event === 'string' ? scrubString(event) : '';
    const safeLevel = typeof level === 'string' ? scrubString(level) : 'info';
    const line = JSON.stringify({ t: new Date().toISOString(), level: safeLevel, event: safeEvent, ...safeFields });
    (customSink ?? defaultSink)(safeLevel, line);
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
