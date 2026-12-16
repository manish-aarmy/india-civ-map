// Phase 1 M2: local chat sessions. Persistent chats use home/store.js; private chats
// use a separate in-memory store and are never exported or copied to persistent storage.
import { createStore, STORE_FORMAT, STORE_VERSION } from './store.js';

export const HANDS_FREE_DEFAULT = false;
export { isSafeUrl };

function isSafeUrl(u) {
  if (!u || typeof u !== 'string') return false;
  // Browsers ignore spaces and control characters inside a URL, so strip them before checking.
  const t = u.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  if (!t) return false;
  if (t.startsWith('https://') || t.startsWith('http://') || t.startsWith('tel:') || t.startsWith('mailto:')) return true;
  // Same-site relative links (e.g. the map link "../d/487/") carry no scheme and are safe.
  // Reject any other scheme (javascript:, data:, vbscript:, blob: ...) and protocol-relative "//host".
  if (/^[a-z][a-z0-9+.-]*:/.test(t) || t.startsWith('//')) return false;
  return true;
}

function sanitizeUrlFields(obj, seen = new WeakSet()) {
  if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
  seen.add(obj);
  if (Array.isArray(obj)) {
    for (const item of obj) sanitizeUrlFields(item, seen);
    return;
  }
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (key === 'url' || key === 'href') {
      if (!isSafeUrl(val)) {
        delete obj[key];
      }
    } else if (val && typeof val === 'object') {
      sanitizeUrlFields(val, seen);
    }
  }
  // Drop link/action entries left without a safe url (citations keep their source text;
  // an unsafe citation url was already removed above and is rendered as plain text).
  for (const key of ['links', 'actions']) {
    if (Array.isArray(obj[key])) {
      obj[key] = obj[key].filter(item => item && (isSafeUrl(item.url) || isSafeUrl(item.href)));
    }
  }
}

const validMessage = m => m && typeof m === 'object' && !Array.isArray(m)
  && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
  && (m.answer === undefined || (m.answer && typeof m.answer === 'object' && !Array.isArray(m.answer)));

function cleanChat(chat) {
  if (!chat || typeof chat !== 'object' || Array.isArray(chat)
    || typeof chat.id !== 'string' || !chat.id || !Array.isArray(chat.messages)
    || !chat.messages.every(validMessage)) throw new Error('bad_backup');
  const messages = chat.messages.map(m => {
    const copy = { ...m };
    if (copy.answer) {
      sanitizeUrlFields(copy.answer);
    }
    return copy;
  });
  return {
    id: chat.id,
    title: typeof chat.title === 'string' ? chat.title.slice(0, 120) : '',
    messages,
    createdAt: Number.isFinite(chat.createdAt) ? chat.createdAt : 0,
    updatedAt: Number.isFinite(chat.updatedAt) ? chat.updatedAt : 0,
  };
}

export function validateChatImport(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)
    || payload.format !== STORE_FORMAT || payload.v !== STORE_VERSION
    || !Array.isArray(payload.chats)) throw new Error('bad_backup');
  // Validate and sanitize everything before the caller clears any existing data.
  return payload.chats.map(cleanChat);
}

function localId() {
  try { return globalThis.crypto.randomUUID(); } catch { }
  return `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createChatSessions({ persistentStore, privateStore, now = Date.now, makeId = localId } = {}) {
  if (!persistentStore) throw new Error('store_required');
  const ephemeral = privateStore || createStore({ storage: null });
  let privateMode = false;
  let current = null;
  // Under-18 lock: when on, private mode is forced and cannot be turned off by the user.
  let under18Lock = false;

  const activeStore = () => privateMode ? ephemeral : persistentStore;
  const blank = () => {
    const at = Number(now());
    return { id: String(makeId()), title: '', messages: [], createdAt: at, updatedAt: at };
  };
  const ensure = () => {
    if (!current || currentChatStoreId() !== current.id) current = blank();
    return current;
  };
  // Each mode can have its own current chat. This prevents accidentally appending a
  // normal chat's later turns to a private chat (or vice versa).
  const currentIds = { normal: null, private: null };
  const currentChatStoreId = () => currentIds[privateMode ? 'private' : 'normal'];

  function select(chat) {
    current = chat || blank();
    currentIds[privateMode ? 'private' : 'normal'] = current.id;
    return current;
  }

  return {
    isPrivate: () => privateMode,
    handsFreeDefault: () => HANDS_FREE_DEFAULT,
    current: () => ensure(),
    list: () => activeStore().list(),

    newChat() { return select(blank()); },

    setPrivate(value) {
      const next = Boolean(value);
      if (under18Lock && !next) return current; // cannot turn off private mode when under-18 lock is on
      if (next === privateMode && current) return current;
      privateMode = next;
      // Always begin a separate session at the boundary; do not carry turns across.
      return select(blank());
    },

    setUnder18Lock(on) {
      under18Lock = Boolean(on);
      if (under18Lock) {
        // Force private mode when lock engages
        privateMode = true;
        return select(blank());
      }
      // When lock releases, return to normal mode with a fresh chat
      privateMode = false;
      return select(blank());
    },

    isUnder18Locked: () => under18Lock,

    recordTurn(question, answer, plainText) {
      const chat = ensure();
      const q = String(question || '').trim();
      if (!q) throw new Error('bad_chat');
      const at = Number(now());
      // Sanitize answer before storing
      const safeAnswer = answer ? { ...answer } : { kind: 'chat', text: '' };
      sanitizeUrlFields(safeAnswer);
      const messages = chat.messages.concat([
        { role: 'user', content: q },
        { role: 'assistant', content: String(plainText || answer?.text || ''), answer: safeAnswer },
      ]);
      const saved = activeStore().save({
        ...chat,
        title: chat.title || q.slice(0, 80),
        messages,
        createdAt: chat.createdAt || at,
        updatedAt: at,
      });
      return select(saved);
    },

    // Sanitize answer objects in a chat's messages (for restore/open/import)
    sanitizeChatMessages(chat) {
      if (!chat || !Array.isArray(chat.messages)) return chat;
      return {
        ...chat,
        messages: chat.messages.map(m => {
          const copy = { ...m };
          if (copy.answer) {
            sanitizeUrlFields(copy.answer);
          }
          return copy;
        }),
      };
    },

    open(id) {
      const chat = activeStore().get(id);
      return chat ? select(this.sanitizeChatMessages(chat)) : null;
    },

    restoreLatest() {
      privateMode = false;
      const first = persistentStore.list()[0];
      if (!first) return select(blank());
      const chat = persistentStore.get(first.id);
      return chat ? select(this.sanitizeChatMessages(chat)) : select(blank());
    },

    restoreAgent(agent, chat = ensure()) {
      agent.reset();
      agent.history = chat.messages.map(m => ({ role: m.role, content: m.content.slice(0, 600) })).slice(-8);
      return chat;
    },

    exportAll() { return persistentStore.exportAll(); },

    importAll(payload) {
      const imported = validateChatImport(payload); // atomic validation before clear
      persistentStore.clear();
      for (const chat of imported) persistentStore.save(chat);
      privateMode = false;
      under18Lock = false;
      return this.restoreLatest();
    },

    deleteAll() {
      persistentStore.clear();
      ephemeral.clear();
      privateMode = false;
      under18Lock = false;
      return select(blank());
    },
  };
}