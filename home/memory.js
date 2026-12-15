// Small local memory for the Voiceless home page (Phase 1, M1b).
// It remembers a handful of plain strings on this phone only (for example the last
// district or the last topic asked). No account, no server, no identifier, no analytics.
export const MEMORY_KEY = 'vh-memory-v1';
export const MEMORY_LIMIT = 50;
export const MEMORY_MAX_VALUE = 500;

function memoryStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
  };
}

// A storage that throws (private mode, quota) must not crash the page: fall back to memory.
function safeStorage(storage) {
  if (!storage) return memoryStorage();
  const probe = '__vh_probe__';
  try {
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return memoryStorage();
  }
}

function readAll(storage) {
  let raw = null;
  try {
    raw = storage.getItem(MEMORY_KEY);
  } catch {
    return {};
  }
  if (typeof raw !== 'string' || raw === '') return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {}; // corrupt value: treat as empty, never throw
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof k === 'string' && typeof v === 'string') out[k] = v;
  }
  return out;
}

function writeAll(storage, items) {
  try {
    storage.setItem(MEMORY_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

/**
 * createMemory({ storage, limit }) -> { remember, recall, forget, all, clear }
 * `limit` is the maximum number of remembered items (oldest insertion is dropped first).
 */
export function createMemory(options = {}) {
  let storage;
  if (Object.prototype.hasOwnProperty.call(options, 'storage')) storage = options.storage;
  else { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const limit = options.limit === undefined ? MEMORY_LIMIT : options.limit;
  const backing = safeStorage(storage);
  let fallback = null;

  // After a failed write the in-memory copy is the newest truth for this session.
  const load = () => (fallback !== null ? fallback : readAll(backing));

  const persist = items => {
    if (!writeAll(backing, items)) fallback = items;
    else fallback = null;
  };

  return {
    remember(key, value) {
      if (typeof key !== 'string' || key === '' || typeof value !== 'string' || value.length > MEMORY_MAX_VALUE) {
        throw new Error('bad_memory');
      }
      const items = load();
      // Drop the oldest insertion first when the store is full (insertion order).
      while (Object.keys(items).length >= limit) {
        const oldest = Object.keys(items)[0];
        delete items[oldest];
      }
      items[key] = value;
      persist(items);
      return value;
    },

    recall(key) {
      const items = load();
      return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null;
    },

    forget(key) {
      const items = load();
      if (!Object.prototype.hasOwnProperty.call(items, key)) return false;
      delete items[key];
      persist(items);
      return true;
    },

    all() {
      return { ...load() };
    },

    clear() {
      persist({});
      try {
        backing.removeItem(MEMORY_KEY);
      } catch {
        // ignore: an in-memory store simply stays empty
      }
    },
  };
}
