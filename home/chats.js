// Phase 1 M2: local chat sessions. Persistent chats use home/store.js; private chats
// use a separate in-memory store and are never exported or copied to persistent storage.
import { createStore, STORE_FORMAT, STORE_VERSION } from './store.js';

export const HANDS_FREE_DEFAULT = false;

const validMessage = m => m && typeof m === 'object' && !Array.isArray(m)
  && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
  && (m.answer === undefined || (m.answer && typeof m.answer === 'object' && !Array.isArray(m.answer)));

function cleanChat(chat) {
  if (!chat || typeof chat !== 'object' || Array.isArray(chat)
    || typeof chat.id !== 'string' || !chat.id || !Array.isArray(chat.messages)
    || !chat.messages.every(validMessage)) throw new Error('bad_backup');
  return {
    id: chat.id,
    title: typeof chat.title === 'string' ? chat.title.slice(0, 120) : '',
    messages: chat.messages.map(m => ({ ...m })),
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
      if (next === privateMode && current) return current;
      privateMode = next;
      // Always begin a separate session at the boundary; do not carry turns across.
      return select(blank());
    },

    recordTurn(question, answer, plainText) {
      const chat = ensure();
      const q = String(question || '').trim();
      if (!q) throw new Error('bad_chat');
      const at = Number(now());
      const messages = chat.messages.concat([
        { role: 'user', content: q },
        { role: 'assistant', content: String(plainText || answer?.text || ''), answer: answer || { kind: 'chat', text: '' } },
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

    open(id) {
      const chat = activeStore().get(id);
      return chat ? select(chat) : null;
    },

    restoreLatest() {
      privateMode = false;
      const first = persistentStore.list()[0];
      if (!first) return select(blank());
      const chat = persistentStore.get(first.id);
      return chat ? select(chat) : select(blank());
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
      return this.restoreLatest();
    },

    deleteAll() {
      persistentStore.clear();
      ephemeral.clear();
      privateMode = false;
      return select(blank());
    },
  };
}
