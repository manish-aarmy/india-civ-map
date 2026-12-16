// Voiceless home: voice-first, low-literacy front door to My District's government data.
// No cookies, no identifiers. Anonymous counts only (P1-1, home/topics.js): visits, questions, unanswered topics, thumbs
// and language go to the Worker as fixed labels, never the question text; off in "Offline only" mode or with Do Not Track / GPC.
// Saved on this phone only: language, district code, answer-engine choice (localStorage);
// a BYO AI key stays in sessionStorage (this tab only). Location is used on the phone and never sent.
import { LANGS, byCode, suggestLang, loadStrings } from './langs.js';
import { tileAnswer, mapLinks } from './tiles.js';
import { buildEngine } from './engine.js';
import { Voice, hasRecognition } from './voice.js';
import { districtAt, getPosition } from './geo.js';
import { topicOf, isUnanswered } from './topics.js';
import { createStore } from './store.js';
import { createChatSessions, HANDS_FREE_DEFAULT, isSafeUrl } from './chats.js';
import { parseVoiceCommand } from './commands.js';
import { encryptBackup, decryptBackup, backupFileName } from './backup.js';

const $ = s => document.querySelector(s);
const meta = n => (document.querySelector(`meta[name="${n}"]`)?.content || '').trim();
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { } } };
const params = new URLSearchParams(location.search);

const DATA_BASE = (meta('data-base') || '..').replace(/\/$/, '');
const MAP_BASE = (meta('map-url') || '..').replace(/\/$/, '');
const PROXY = meta('chat-proxy');
const VOICE_PROXY = meta('voice-proxy');
const absBase = new URL(DATA_BASE + '/', location.href).href.replace(/\/$/, '');
const CODE_BASE = (meta('code-base') || DATA_BASE).replace(/\/$/, '');
const absCode = new URL(CODE_BASE + '/', location.href).href.replace(/\/$/, '');
const CHAT_PAGE = meta('chat-page') || `${DATA_BASE}/chat/`;

const [{ DataSource }, { ChatAgent }, { OpenAICompatibleLLM }, { toPlain }] = await Promise.all([
  import(absCode + '/civic-tools/src/data.js'), import(absCode + '/civic-tools/src/agent.js'),
  import(absCode + '/civic-tools/src/llm.js'), import(absCode + '/civic-tools/src/offline.js'),
]);
const data = new DataSource({ base: absBase });
const agent = new ChatAgent({ data });
const chats = createChatSessions({ persistentStore: createStore() });
let currentChat = chats.restoreLatest();
const handsFree = HANDS_FREE_DEFAULT;

// Under-18: read from sessionStorage (not localStorage)
let under18 = ss.get('vh-under18') === '1';
if (under18) {
  currentChat = chats.setUnder18Lock(true);
}

// ---------------- state ----------------
const firstVisit = !ls.get('vh-lang') && !params.get('lang');
let lang = byCode(params.get('lang'))?.code || byCode(ls.get('vh-lang'))?.code || suggestLang(navigator.languages || [navigator.language]);
const suggested = suggestLang(navigator.languages || [navigator.language]);
let S = await loadStrings(lang);
let district = null; try { district = JSON.parse(ls.get('vh-district') || 'null'); } catch { }
let mode = ls.get('vh-mode') || 'auto';
let autoSpeak = ls.get('vh-autospeak') !== '0';
let busy = false, pendingTile = null, pendingQuestion = '', lastSpoken = null, voiceNote = '', booted = false;
const voice = new Voice({ proxy: VOICE_PROXY, onState: s => { document.body.dataset.speaking = s === 'speaking' ? '1' : ''; } });

window.VH = { agent, voice, chats, state: () => ({ lang, district, mode, ready: booted, engine: agent.llm ? agent.llm.provider : 'offline', lastSpoken, voiceNote, chatId: currentChat.id, privateMode: chats.isPrivate(), handsFree, under18 }) }; // for tests

// ---------------- anonymous counts (no cookies, no IDs, no question text) ----------------
const counted = [];
function count(t, extra = {}) {
  if (!PROXY || mode === 'offline' || chats.isPrivate() || under18 || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const ev = { t, lang, ...extra }; counted.push(ev);
  try { fetch(PROXY.replace(/\/$/, '') + '/event', { method: 'POST', body: JSON.stringify(ev), headers: { 'content-type': 'text/plain' }, keepalive: true, credentials: 'omit' }).catch(() => { }); } catch { }
}
window.VH_counted = counted; // for tests

// ---------------- language ----------------
const speechLocale = () => byCode(lang).speech;
function applyLang() {
  const L = byCode(lang);
  document.documentElement.lang = lang;
  $('#langName').textContent = L.name;
  for (const el of document.querySelectorAll('[id^="t-"]')) {
    const k = el.id.slice(2).replace(/\d+$/, '');
    if (k in S && typeof S[k] === 'string') el.textContent = S.f(k);
  }
  $('#en-notice').hidden = lang === 'en';
  $('#noticeLongTop').textContent = S.f('noticeLong'); $('#noticeAbout').textContent = S.f('aboutLink');
  $('#micLabel').textContent = S.f('micIdle');
  $('#q').placeholder = S.f('typePh'); $('#t-typeLabel').textContent = S.f('typePh'); $('#send').textContent = S.f('ask');
  $('#chatLink').textContent = S.f('openChat');
  $('#chatLink').parentElement.hidden = CHAT_PAGE === 'none';
  $('#chatLink').href = `${CHAT_PAGE}?lang=${['en', 'hi', 'mr', 'ta', 'te', 'bn'].includes(lang) ? lang : 'en'}${district ? '&d=' + district.code : ''}`;
  $('#mapLink').href = MAP_BASE + '/';
  renderDistrict();
  renderLangList();
  renderChatList();
  // Under-18 UI: show label on main page, update note visibility
  $('#under18Label').hidden = false;
  $('#under18').checked = under18;
  $('#under18Note').hidden = !under18;
  $('#privateMode').disabled = under18;
  $('#backupSave').disabled = under18;
  $('#backupRestore').disabled = under18;
  $('#deleteAll').disabled = under18;
}
function renderLangList() {
  const box = $('#langList'); box.textContent = '';
  const order = [...LANGS].sort((a, b) => (b.code === suggested) - (a.code === suggested));
  for (const L of order) {
    const b = document.createElement('button'); b.type = 'button'; b.lang = L.code; b.dataset.lang = L.code;
    b.setAttribute('aria-pressed', String(L.code === lang));
    b.append(L.name);
    const sm = document.createElement('small'); sm.lang = 'en'; sm.textContent = L.en; b.append(sm);
    if (L.code === suggested) { const s = document.createElement('span'); s.className = 'sug'; s.textContent = '★ ' + S.f('suggested'); b.append(s); }
    b.onclick = async () => { await setLang(L.code); $('#langSheet').close(); };
    box.append(b);
  }
}
async function setLang(code) {
  lang = byCode(code)?.code || 'en'; ls.set('vh-lang', lang);
  S = await loadStrings(lang); applyLang();
  voice.stop();
}
$('#noticeMore').onclick = () => { const f = $('#noticeFull'), open = f.hidden; f.hidden = !open; $('#noticeMore').setAttribute('aria-expanded', String(open)); };
$('#langBtn').onclick = () => { renderLangList(); $('#langSheet').showModal(); };

// ---------------- district ----------------
function renderDistrict() {
  const btn = $('#distBtn');
  $('#distLabel').textContent = district ? `${district.name}, ${district.state}` : S.f('dist_none');
  $('#t-change').hidden = !district; btn.classList.toggle('need', !district);
  if (district) agent.ctx = { code: district.code, name: district.name, state: district.state }; // carry it into chat and voice
  const cl = $('#chatLink'); if (cl) cl.href = cl.href.replace(/&d=\d+/, '') + (district ? '&d=' + district.code : '');
}
function setDistrict(d) {
  district = d ? { code: d.code, name: d.name, state: d.state, state_code: d.state_code } : null;
  ls.set('vh-district', district ? JSON.stringify(district) : null);
  agent.reset(); renderDistrict();
}
let statesLoaded = false;
async function loadStates() {
  if (statesLoaded) return; statesLoaded = true;
  const states = (await data.states()).slice().sort((a, b) => a.name.localeCompare(b.name));
  const sel = $('#state');
  for (const s of states) { const o = document.createElement('option'); o.value = s.code; o.textContent = s.name; sel.append(o); }
}
async function fillDistricts(stateCode, selectCode) {
  const idx = await data.districtIndex();
  const sel = $('#district'); sel.textContent = '';
  sel.append(new Option('—', ''));
  for (const d of idx.filter(x => x.state_code === Number(stateCode)).sort((a, b) => a.name.localeCompare(b.name))) sel.append(new Option(d.name, d.code));
  sel.disabled = !stateCode; if (selectCode) sel.value = selectCode;
  $('#distDone').disabled = !sel.value;
}
async function openDistrict() {
  $('#locMsg').textContent = '';
  $('#distSheet').showModal();
  await loadStates();
  if (district) { $('#state').value = district.state_code || ''; await fillDistricts($('#state').value, district.code); }
}
$('#distBtn').onclick = openDistrict;
$('#state').onchange = () => fillDistricts($('#state').value);
$('#district').onchange = () => { $('#distDone').disabled = !$('#district').value; };
$('#distDone').onclick = async () => {
  const code = Number($('#district').value); if (!code) return;
  const d = (await data.districtIndex()).find(x => x.code === code);
  setDistrict(d); $('#distSheet').close(); afterDistrict();
};
$('#useLoc').onclick = async () => {
  const msg = $('#locMsg'); msg.textContent = S.f('locWorking');
  try {
    const [pos, shapes] = await Promise.all([getPosition(), fetch('district-shapes.json').then(r => r.json())]);
    const code = districtAt(shapes, pos.lat, pos.lon);
    const d = code && (await data.districtIndex()).find(x => x.code === code);
    if (!d) throw new Error('none');
    msg.textContent = S.f('locConfirm', `${d.name}, ${d.state}`);
    const row = document.createElement('div'); row.className = 'row';
    const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn'; yes.id = 'locYes'; yes.textContent = S.f('yes');
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost'; no.textContent = S.f('no');
    yes.onclick = () => { setDistrict(d); $('#distSheet').close(); afterDistrict(); };
    no.onclick = async () => { msg.textContent = ''; await loadStates(); $('#state').value = d.state_code; await fillDistricts(d.state_code); $('#state').focus(); };
    row.append(yes, no); msg.append(row);
    speak(S.f('locConfirm', d.name), { force: true });
  } catch { msg.textContent = S.f('locFail'); await loadStates(); }
};
function afterDistrict() { $('#micStatus').textContent = ''; if (pendingTile) { const t = pendingTile; pendingTile = null; runTile(t); } else if (pendingQuestion) { const key = pendingQuestion; pendingQuestion = ''; ask(S.f(key)); } }

// ---------------- engine ----------------
function ownCfg() { const p = $('#provider').value; return { provider: p, key: ss.get('vh-key-' + p) || '', model: $('#model').value.trim() }; }
function configure() {
  for (const r of document.querySelectorAll('input[name="mode"]')) r.checked = r.value === mode;
  $('#ownRow').hidden = mode !== 'own';
  $('#apikey').value = ss.get('vh-key-' + $('#provider').value) || '';
  agent.setLLM(buildEngine({ mode, proxyUrl: PROXY, own: ownCfg() }, { OpenAICompatibleLLM }));
}
for (const r of document.querySelectorAll('input[name="mode"]')) r.onchange = () => { mode = r.value; ls.set('vh-mode', mode); configure(); };
$('#provider').onchange = configure;
$('#apikey').oninput = () => { ss.set('vh-key-' + $('#provider').value, $('#apikey').value.trim()); configure(); };
$('#model').oninput = configure;
$('#autoSpeak').checked = autoSpeak;
$('#autoSpeak').onchange = () => { autoSpeak = $('#autoSpeak').checked; ls.set('vh-autospeak', autoSpeak ? '1' : '0'); if (!autoSpeak) voice.stop(); };

// ---------------- rendering (DOM only; data never goes through innerHTML) ----------------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function link(label, url) {
  if (!isSafeUrl(url)) return el('span', null, label);
  const a = el('a', null, label);
  a.href = url;
  if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
  return a;
}
function linkify(parent, text) {
  text = String(text).replace(/\*\*|__/g, ''); // AI models sometimes add markdown bold; show and speak plain text
  const re = /https:\/\/[^\s)<>"]+[^\s)<>".,;:]/g; let i = 0, m;
  while ((m = re.exec(text))) { parent.append(text.slice(i, m.index)); parent.append(link(m[0], m[0])); i = m.index + m[0].length; }
  parent.append(text.slice(i));
}
function citesBox(cites) {
  const c = el('div', 'cites'); c.append(el('b', null, S.f('sources') + ': '));
  cites.filter(x => x && x.source).forEach((s, i) => { if (i) c.append('; '); const label = s.source + (s.year ? `, ${s.year}` : ''); if (s.url && /^https:\/\//.test(s.url)) c.append(link(label, s.url)); else c.append(label); });
  return c;
}
// "Report a mistake" on every answer: opens the person's email app with the question and answer quoted
// (goes to the contact address on the privacy page). Nothing is sent unless they press send.
const REPORT_EMAIL = 'manish@assistarmy.in';
function reportMailto(box) {
  const body = (box.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 1200);
  return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent('voiceless.in: report a mistake')}&body=${encodeURIComponent('What is wrong in this answer?\n\n---\n' + body + '\n---\nPage: ' + location.href)}`;
}

const SITE = 'https://voiceless.in/';
function shareUrl(text, card) {
  const short = String(text || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const cut = short.length > 300 ? short.slice(0, 300).replace(/\s\S*$/, '') + '…' : short;
  const p = new URLSearchParams(); if (card.dataset.tile) p.set('tile', card.dataset.tile); if (district) p.set('d', district.code);
  const link = SITE + (p.toString() ? '?' + p : '');
  return 'https://wa.me/?text=' + encodeURIComponent(`${cut}\n\n${S.f('shareFrom')}\n${link}`);
}
function feedbackRow(topic) {
  const w = el('div', 'fb'); const lab = el('span', 'fbq', S.f('helpful')); w.append(lab);
  for (const [v, icon, key] of [['up', '👍', 'thumbUp'], ['down', '👎', 'thumbDown']]) {
    const b = el('button', 'thumb'); b.type = 'button'; b.dataset.v = v; b.setAttribute('aria-pressed', 'false');
    b.append(el('span', null, icon), ' ', S.f(key)); b.querySelector('span').setAttribute('aria-hidden', 'true');
    b.onclick = () => {
      if (w.dataset.done) return; w.dataset.done = v; b.setAttribute('aria-pressed', 'true');
      for (const x of w.querySelectorAll('button')) x.disabled = true;
      count(v === 'up' ? 'up' : 'down', { topic });
      w.append(el('span', 'fbthanks', S.f('thanks')));
    };
    w.append(b);
  }
  return w;
}

function showCard(card, sayText, sayLocale, topic = 'other', shareText = sayText, { announce = true, scroll = true } = {}) {
  const box = $('#answer'), hist = $('#history');
  if (!box.hidden && box.firstChild) { const old = box.cloneNode(true); old.removeAttribute('id'); old.removeAttribute('aria-live'); old.hidden = false; old.querySelector('.controls')?.remove(); hist.prepend(old); $('#historyBox').hidden = false; while (hist.children.length > 5) hist.lastChild.remove(); }
  box.textContent = ''; box.className = card.className; box.dataset.kind = card.dataset.kind || ''; box.dataset.engine = card.dataset.engine || '';
  box.dataset.tile = card.dataset.tile || '';
  for (const c of [...card.childNodes]) box.append(c);
  const ctr = el('div', 'controls');
  const rp = el('button', null, '🔊 ' + S.f('replay')); rp.type = 'button'; rp.id = 'replay'; rp.onclick = () => speak(sayText, { force: true, locale: sayLocale });
  const st = el('button', null, '⏹ ' + S.f('stop')); st.type = 'button'; st.onclick = () => voice.stop();
  ctr.append(rp, st); box.append(ctr);
  if (box.dataset.kind !== 'error') {
    const sh = link('🟢 ' + S.f('shareWA'), shareUrl(shareText, card)); sh.className = 'act share'; sh.id = 'shareWA';
    const sw = el('div', 'acts sharerow'); sw.append(sh); box.append(sw, feedbackRow(topic));
  }
  if (box.dataset.kind !== 'error') { const rep = el('p', 'report'); const rl = link(S.f('reportMistake'), reportMailto(box)); rep.append(rl); box.append(rep); }
  box.append(el('p', 'disc', S.f('noticeShort')));
  box.hidden = false;
  if (scroll) box.scrollIntoView({ block: 'start' }); // no smooth scroll: it stutters on low-end phones
  if (announce) speak(sayText, { locale: sayLocale });
  else if (sayText) lastSpoken = { text: sayText.slice(0, 200), locale: sayLocale || speechLocale() };
}
async function speak(text, { force = false, locale } = {}) {
  if (!text || (!autoSpeak && !force)) return;
  const loc = locale || speechLocale();
  lastSpoken = { text: text.slice(0, 200), locale: loc };
  const how = await voice.speak(text, loc);
  voiceNote = how === 'none' ? S.f('noVoice', loc.startsWith('en') ? 'English' : byCode(lang).name) : '';
  const box = $('#answer'); box.querySelector('.vnote')?.remove();
  if (voiceNote && !box.hidden) box.querySelector('.controls')?.before(el('p', 'note vnote', voiceNote));
}

function renderTile(a) {
  const card = el('section', 'answer' + (a.kind === 'need_district' ? ' refused' : '')); card.dataset.kind = a.kind; card.dataset.tile = a.tile;
  card.append(el('h2', null, a.title));
  if (a.englishDetail) card.append(el('p', 'note eng', S.f('englishAnswers')));
  for (const p of a.paras || []) card.append(el('p', null, p));
  if (a.list?.length) { const ul = el('ul'); for (const it of a.list) ul.append(el('li', null, it)); card.append(ul); }
  if (a.factsTitle) { card.append(el('p', null, a.factsTitle)); const ul = el('ul', 'facts'); for (const f of a.facts) { const li = el('li'); li.append(el('b', null, f.value), ' ', f.label, el('small', null, `${f.source}, ${f.year}`)); ul.append(li); } card.append(ul); }
  for (const p of a.paras2 || []) card.append(el('p', null, p));
  if (a.actions?.length) { const w = el('div', 'acts'); for (const x of a.actions) { const l = link(x.label, x.url); l.className = 'act' + (x.primary ? ' primary' : ''); if (/^tel:/.test(x.url)) l.removeAttribute('target'); w.append(l); } card.append(w); }
  if (a.links?.length) { const w = el('div', 'links'); for (const l of a.links) w.append(link(l.label + ' ↗', l.url)); card.append(w); }
  if (a.citations?.length) card.append(citesBox(a.citations));
  return card;
}
function renderChat(q, a) {
  const card = el('section', 'answer' + (a.refused ? ' refused' : '')); card.dataset.kind = a.kind; card.dataset.engine = a.engine || (['safety', 'out_of_scope', 'howto'].includes(a.kind) ? 'rules' : agent.llm ? agent.llm.provider : 'offline');
  card.append(el('p', 'q', `${S.f('you')}: “${q}”`));
  if (a.kind === 'safety') card.classList.add('safety');
  const L = byCode(lang);
  const englishOut = (a.engine || 'offline').startsWith('offline') && L.level === 'ui' || (!agent.llm && L.level === 'ui');
  if (englishOut) card.append(el('p', 'note eng', S.f('englishAnswers')));
  for (const n of a.notes || []) card.append(el('p', 'note', n));
  for (const para of String(a.text || '').split(/\n{2,}/)) { const p = el('p'); linkify(p, para.replace(/\n/g, ' ')); card.append(p); }
  if (a.actions?.length) { const w = el('div', 'acts'); for (const x of a.actions) { const l = link(x.label, x.url); l.className = 'act' + (x.primary ? ' primary' : ''); if (/^tel:/.test(x.url)) l.removeAttribute('target'); w.append(l); } card.append(w); }
  for (const b of a.blocks || []) {
    if (b.type === 'list') { const ul = el('ul'); for (const it of b.items) { const li = el('li'); linkify(li, it); ul.append(li); } card.append(ul); }
    else if (b.type === 'table') {
      const w = el('div', 'tw'); const tb = el('table'); const hr = el('tr'); b.head.forEach((h, i) => { const th = el('th', null, h); if (i) th.scope = 'col'; hr.append(th); }); const th0 = el('thead'); th0.append(hr); tb.append(th0);
      const body = el('tbody'); for (const r of b.rows) { const row = el('tr'); r.forEach((c, i) => { const cell = el(i ? 'td' : 'th', null, c); if (!i) cell.scope = 'row'; row.append(cell); }); body.append(row); } tb.append(body); w.append(tb); card.append(w);
    } else if (b.type === 'pre') card.append(el('pre', null, b.text));
    else { const p = el('p'); linkify(p, b.text || ''); card.append(p); }
  }
  if (a.links?.length) { const w = el('div', 'links'); const seen = new Set(); for (const l of a.links) { if (seen.has(l.url)) continue; seen.add(l.url); w.append(link(l.label + ' ↗', l.url)); } card.append(w); }
  if (a.citations?.length) card.append(citesBox(a.citations));
  if (!agent.llm || String(a.engine || '').startsWith('offline')) card.append(el('p', 'eng', '📴 ' + S.f('offlineNote')));
  return { card, englishOut };
}

// ---------------- local chats, backup and restore ----------------
function clearVisibleChat() {
  voice.stop(); $('#answer').hidden = true; $('#answer').textContent = '';
  $('#history').textContent = ''; $('#historyBox').hidden = true;
  $('#q').value = ''; $('#micStatus').textContent = '';
}

// Restore chat into history area only (for page load). Does not show in #answer.
function restoreToHistory(chat) {
  const hist = $('#history');
  hist.textContent = '';
  const messages = chat?.messages || [];
  for (let i = 0; i < messages.length - 1; i += 2) {
    const user = messages[i], assistant = messages[i + 1];
    if (user.role !== 'user' || assistant.role !== 'assistant') continue;
    const answer = assistant.answer || { kind: 'chat', text: assistant.content };
    const { card, englishOut } = renderChat(user.content, answer);
    // Clone card for history (without controls)
    const old = card.cloneNode(true);
    old.removeAttribute('id');
    old.removeAttribute('aria-live');
    old.hidden = false;
    old.querySelector('.controls')?.remove();
    hist.prepend(old);
  }
  $('#historyBox').hidden = hist.children.length === 0;
  while (hist.children.length > 5) hist.lastChild.remove();
  // Set lastSpoken from the last assistant message for "Hear again" to work
  const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant');
  if (lastAssistant) {
    const answer = lastAssistant.answer || { kind: 'chat', text: lastAssistant.content };
    const englishOut = (answer.engine || 'offline').startsWith('offline');
    lastSpoken = { text: lastAssistant.content.slice(0, 200), locale: englishOut ? 'en-IN' : speechLocale() };
  }
}

// Restore chat into #answer area (for explicit user action like opening from drawer)
function restoreVisibleChat(chat) {
  clearVisibleChat();
  const messages = chat?.messages || [];
  for (let i = 0; i < messages.length - 1; i += 2) {
    const user = messages[i], assistant = messages[i + 1];
    if (user.role !== 'user' || assistant.role !== 'assistant') continue;
    const answer = assistant.answer || { kind: 'chat', text: assistant.content };
    const { card, englishOut } = renderChat(user.content, answer);
    showCard(card, assistant.content, englishOut ? 'en-IN' : undefined, topicOf(user.content, answer.kind), assistant.content, { announce: false, scroll: false });
  }
}
function renderChatList() {
  const box = $('#chatList'); if (!box) return;
  box.textContent = '';
  const list = chats.list();
  $('#noChats').hidden = list.length > 0;
  for (const summary of list) {
    const b = el('button', 'chat-item'); b.type = 'button'; b.dataset.chatId = summary.id;
    b.append(el('span', 'chat-title', summary.title || S.f('newChat')));
    const date = summary.updatedAt ? new Date(summary.updatedAt).toLocaleDateString(lang) : '';
    b.append(el('small', null, `${date} · ${summary.messageCount}`));
    b.onclick = () => {
      const chat = chats.open(summary.id); if (!chat) return;
      currentChat = chat; chats.restoreAgent(agent, chat); restoreVisibleChat(chat);
      $('#chatsSheet').close();
    };
    box.append(b);
  }
  $('#privateMode').checked = chats.isPrivate();
  // Under-18 state in drawer
  $('#privateMode').disabled = under18;
  $('#backupSave').disabled = under18;
  $('#backupRestore').disabled = under18;
  $('#deleteAll').disabled = under18;
}
function startNewChat() {
  currentChat = chats.newChat(); agent.reset(); clearVisibleChat(); renderChatList();
  if ($('#chatsSheet').open) $('#chatsSheet').close();
}
function openChats() { voice.stop(); renderChatList(); $('#chatsSheet').showModal(); }
function backupStatus(key) { $('#backupStatus').textContent = S.f(key); }
async function saveBackup() {
  const passphrase = $('#backupPass').value;
  try {
    backupStatus('backupWorking');
    const text = await encryptBackup(chats.exportAll(), passphrase);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = el('a'); a.href = url; a.download = backupFileName(); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#backupPass').value = ''; backupStatus('backupSaved');
  } catch { backupStatus('backupFailed'); }
}
async function restoreBackupFile(file) {
  const passphrase = $('#backupPass').value;
  try {
    backupStatus('backupWorking');
    const payload = await decryptBackup(await file.text(), passphrase);
    currentChat = chats.importAll(payload); chats.restoreAgent(agent, currentChat);
    restoreVisibleChat(currentChat); renderChatList();
    $('#backupPass').value = ''; backupStatus('backupRestored');
  } catch (e) { backupStatus(e.message === 'wrong_passphrase' ? 'backupWrongPass' : 'backupFailed'); }
  $('#backupFile').value = '';
}

$('#chatsBtn').onclick = openChats;
$('#newChat').onclick = startNewChat;
$('#privateMode').onchange = () => {
  currentChat = chats.setPrivate($('#privateMode').checked); agent.reset(); clearVisibleChat(); renderChatList();
};
$('#under18').onchange = () => {
  const on = $('#under18').checked;
  under18 = on;
  ss.set('vh-under18', on ? '1' : '0');
  currentChat = chats.setUnder18Lock(on);
  agent.reset();
  clearVisibleChat();
  renderChatList();
  $('#under18Label').hidden = false;
  $('#under18Note').hidden = !on;
  // Disable private mode checkbox and backup save when under-18 is on
  $('#privateMode').disabled = on;
  $('#backupSave').disabled = on;
  $('#backupRestore').disabled = on;
  $('#deleteAll').disabled = on;
};
$('#deleteAll').onclick = () => {
  if (!globalThis.confirm(S.f('deleteAllConfirm'))) return;
  currentChat = chats.deleteAll(); agent.reset(); clearVisibleChat(); renderChatList(); backupStatus('chatsDeleted');
};
$('#backupSave').onclick = saveBackup;
$('#backupRestore').onclick = () => $('#backupFile').click();
$('#backupFile').onchange = () => { const file = $('#backupFile').files[0]; if (file) restoreBackupFile(file); };
for (const b of document.querySelectorAll('[data-chip]')) b.onclick = () => {
  if (b.dataset.chip !== 'chipPension' && !district) { pendingQuestion = b.dataset.chip; speak(S.f('needDistrict')); return openDistrict(); }
  ask(S.f(b.dataset.chip));
};
$('#handsFree').checked = handsFree;

// ---------------- actions ----------------
function setMic(state) {
  const mic = $('#mic');
  mic.setAttribute('aria-pressed', String(state === 'listening')); mic.classList.toggle('busy', state === 'thinking');
  $('#micLabel').textContent = S.f(state === 'listening' ? 'micListening' : state === 'thinking' ? 'micThinking' : 'micIdle');
}
const TILE_TOPIC = { mp: 'mp_mla', office: 'office', police: 'police', hospital: 'health', ration: 'ration', pension: 'pension', complaint: 'complaint', map: 'map' };
async function runTile(id) {
  voice.stop(); $('#micStatus').textContent = '';
  if (id === 'helpline') {
    const card = el('section', 'answer'); card.dataset.kind = 'helpline'; card.dataset.tile = 'helpline';
    card.append(el('h2', null, S.f('tile_helpline')), el('p', null, S.f('helplineSoon')));
    const w = el('div', 'acts'); const l = link('📞 112', 'tel:112'); l.className = 'act primary'; w.append(l); card.append(w);
    return showCard(card, S.f('helplineSoon'));
  }
  const needs = !['police', 'map'].includes(id);
  if (needs && !district) { pendingTile = id; $('#micStatus').textContent = S.f('needDistrict'); speak(S.f('needDistrict')); return openDistrict(); }
  setMic('thinking');
  try {
    const a = await tileAnswer(id, { tools: agent.tools, data, S, district: district && { ...district }, mapBase: MAP_BASE });
    const topic = TILE_TOPIC[id] || 'other';
    const shareText = [a.title, ...(a.paras || []), ...(a.list || []), ...(a.actions || []).filter(x => /^tel:/.test(x.url)).map(x => x.label.replace('📞 ', ''))].filter(Boolean).join('\n');
    showCard(renderTile(a), a.say, a.englishDetail ? 'en-IN' : undefined, topic, shareText);
    count('tile', { topic });
  } catch (e) { $('#micStatus').textContent = String(e.message || e); }
  setMic('idle');
}
for (const b of document.querySelectorAll('.tile')) b.onclick = () => runTile(b.dataset.tile);

async function ask(q) {
  q = String(q || '').trim(); if (!q || busy) return;
  busy = true; setMic('thinking'); $('#send').disabled = true; voice.stop();
  try {
    if (district && !agent.ctx.code) agent.ctx = { code: district.code, name: district.name, state: district.state };
    const a = await agent.ask(q, lang);
    if (a.kind !== 'clarify' && agent.ctx.code && (!district || agent.ctx.code !== district.code)) {
      const d = (await data.districtIndex()).find(x => x.code === agent.ctx.code); // a district named in the question becomes the context
      if (d && !district) setDistrict(d);
    }
    const { card, englishOut } = renderChat(q, a);
    let say = toPlain({ ...a, citations: [], links: [] }).replace(/https?:\/\/\S+/g, '').replace(/\*\*|__/g, '');
    if (a.kind === 'safety' && a.actions?.length) say += '\n' + a.actions.map(x => x.label.replace('📞 ', '')).join('. ');
    if (say.length > 600) say = say.slice(0, 600).replace(/\s\S*$/, '') + '…';
    const topic = topicOf(q, a.kind);
    let shareText = toPlain({ ...a, citations: [], links: [] }).replace(/https?:\/\/\S+/g, '').replace(/\*\*|__/g, '').trim();
    if (a.kind === 'safety' && a.actions?.length) shareText += '\n' + a.actions.map(x => x.label.replace('📞 ', '')).join('\n');
    currentChat = chats.recordTurn(q, a, shareText); renderChatList();
    showCard(card, say, englishOut ? 'en-IN' : undefined, topic, shareText);
    count('question', { topic, u: isUnanswered(a) ? 1 : 0 });
  } catch (e) {
    const card = el('section', 'answer refused'); card.dataset.kind = 'error'; card.append(el('p', null, String(e.message || e))); showCard(card, '');
    count('question', { topic: topicOf(q), u: 1 });
  }
  $('#q').value = ''; busy = false; setMic('idle'); $('#send').disabled = false;
}
$('#ask').onsubmit = e => { e.preventDefault(); ask($('#q').value); };

$('#mic').onclick = async () => {
  if ($('#mic').getAttribute('aria-pressed') === 'true') { voice.stopListening(); return; }
  voice.stop();
  const st = $('#micStatus');
  if (voice.sttMode() === 'none') { st.textContent = S.f('micNoSupport'); speak(S.f('micNoSupport'), { force: true }); $('#q').focus(); return; }
  setMic('listening'); st.textContent = '';
  try {
    const text = await voice.listen(speechLocale(), { onPartial: t => { st.textContent = '“' + t + '”'; } });
    setMic('idle');
    if (!text) { st.textContent = S.f('micNoHear'); return; }
    st.textContent = '“' + text + '”';
    const command = parseVoiceCommand(text, S);
    if (command) {
      if (command === 'new') startNewChat();
      else if (command === 'chats') openChats();
      else if (command === 'stop') voice.stop();
      else if (command === 'replay') {
        if (lastSpoken) await speak(lastSpoken.text, { force: true, locale: lastSpoken.locale });
        else await voice.replay();
      }
      return;
    }
    await ask(text);
  } catch (e) {
    setMic('idle');
    st.textContent = S.f(e.message === 'denied' ? 'micDenied' : 'micNoSupport');
  }
};

// ---------------- start ----------------
if (params.get('d')) { const code = Number(params.get('d')); const d = (await data.districtIndex()).find(x => x.code === code); if (d) setDistrict(d); }
applyLang(); configure(); chats.restoreAgent(agent, currentChat); restoreToHistory(currentChat); booted = true;
try { if (!sessionStorage.getItem('vh-counted')) { sessionStorage.setItem('vh-counted', '1'); count('visit'); } } catch { }
if (!hasRecognition() && voice.sttMode() === 'none') $('#mic').classList.add('nostt');
if (firstVisit) { renderLangList(); try { $('#langSheet').showModal(); } catch { } }
if (params.get('q')) ask(params.get('q'));
if (params.get('tile')) runTile(params.get('tile'));
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js?base=' + encodeURIComponent(DATA_BASE) + '&code=' + encodeURIComponent(CODE_BASE)).catch(() => { });
