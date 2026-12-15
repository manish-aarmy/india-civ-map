// Local-first chat store for the Voiceless home page (Phase 1, M1b).
// Everything stays on this phone: chats are kept in one localStorage key, there is no
// account, no server and no identifier. `exportAll()` returns the plain object that
// home/backup.js encrypts for an offline backup.
export const STORE_KEY = 'vh-chats-v1';
export const STORE_FORMAT = 'voiceless-chats';
export const STORE_VERSION = 1;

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

function readChats(storage) {
  let raw = null;
  try {
    raw = storage.getItem(STORE_KEY);
  } catch {
    return [];
  }
  if (typeof raw !== 'string' || raw === '') return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return []; // corrupt value: treat as empty, never throw
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.chats)) return [];
  return parsed.chats.filter(c => c && typeof c.id === 'string' && Array.isArray(c.messages));
}

function writeChats(storage, chats) {
  try {
    storage.setItem(STORE_KEY, JSON.stringify({ format: STORE_FORMAT, v: STORE_VERSION, chats }));
    return true;
  } catch {
    return false; // quota or private mode: the caller keeps working from memory
  }
}

function summary(chat) {
  return {
    id: chat.id,
    title: typeof chat.title === 'string' ? chat.title : '',
    updatedAt: Number.isFinite(chat.updatedAt) ? chat.updatedAt : 0,
    messageCount: Array.isArray(chat.messages) ? chat.messages.length : 0,
  };
}

/**
 * createStore({ storage }) -> { list, get, save, remove, clear, exportAll }
 * `storage` defaults to globalThis.localStorage and may be any localStorage-shaped object.
 */
export function createStore(options = {}) {
  let storage;
  if (Object.prototype.hasOwnProperty.call(options, 'storage')) storage = options.storage;
  else { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const backing = safeStorage(storage);
  // In-memory mirror: used when writes to storage fail, so the session still works.
  let fallback = null;

  // After a failed write the in-memory copy is the newest truth for this session.
  const load = () => (fallback !== null ? fallback : readChats(backing));

  const persist = chats => {
    if (!writeChats(backing, chats)) fallback = chats;
    else fallback = null;
  };

  return {
    list() {
      return load().map(summary).sort((a, b) => b.updatedAt - a.updatedAt);
    },

    get(id) {
      const chat = load().find(c => c.id === id);
      return chat ? { ...chat, messages: chat.messages.slice() } : null;
    },

    save(chat) {
      if (!chat || typeof chat.id !== 'string' || chat.id === '' || !Array.isArray(chat.messages)) {
        throw new Error('bad_chat');
      }
      const chats = load().slice();
      const stored = {
        id: chat.id,
        title: typeof chat.title === 'string' ? chat.title : '',
        messages: chat.messages.slice(),
        createdAt: Number.isFinite(chat.createdAt) ? chat.createdAt : 0,
        updatedAt: Number.isFinite(chat.updatedAt) ? chat.updatedAt : 0,
      };
      const index = chats.findIndex(c => c.id === stored.id);
      if (index === -1) chats.push(stored);
      else chats[index] = stored;
      persist(chats);
      return { ...stored, messages: stored.messages.slice() };
    },

    remove(id) {
      const chats = load();
      const next = chats.filter(c => c.id !== id);
      if (next.length === chats.length) return false;
      persist(next);
      return true;
    },

    clear() {
      persist([]);
      try {
        backing.removeItem(STORE_KEY);
      } catch {
        // ignore: an in-memory store simply stays empty
      }
    },

    exportAll() {
      return {
        format: STORE_FORMAT,
        v: STORE_VERSION,
        chats: load().map(c => ({
          id: c.id,
          title: typeof c.title === 'string' ? c.title : '',
          messages: c.messages.slice(),
          createdAt: Number.isFinite(c.createdAt) ? c.createdAt : 0,
          updatedAt: Number.isFinite(c.updatedAt) ? c.updatedAt : 0,
        })),
      };
    },
  };
}
