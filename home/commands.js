// Local voice-command parsing. Unknown speech is returned as null and remains a question.
const ENGLISH = { new: 'new chat', chats: 'open chats', stop: 'stop speaking', replay: 'hear again' };
const KEYS = { new: 'cmdNew', chats: 'cmdChats', stop: 'cmdStop', replay: 'cmdReplay' };

export function normalizeCommand(text) {
  return String(text || '').toLocaleLowerCase().replace(/[\u200b-\u200d]/g, '').trim()
    .replace(/[.!?।॥]+$/g, '').replace(/\s+/g, ' ').trim();
}

export function parseVoiceCommand(text, S) {
  const normalized = normalizeCommand(text);
  if (!normalized) return null;
  for (const command of Object.keys(KEYS)) {
    const localized = normalizeCommand(S?.f ? S.f(KEYS[command]) : '');
    if (normalized === ENGLISH[command] || (localized && normalized === localized)) return command;
  }
  return null;
}
