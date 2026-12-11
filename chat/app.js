// Ask My District: chat page UI. No cookies, no analytics. Keys live in sessionStorage only.
import { DataSource } from '../civic-tools/src/data.js';
import { ChatAgent } from '../civic-tools/src/agent.js';
import { OpenAICompatibleLLM, PROVIDERS } from '../civic-tools/src/llm.js';
import { toPlain } from '../civic-tools/src/offline.js';
import { LANGS, t } from '../civic-tools/src/i18n.js';

const $ = s => document.querySelector(s);
const SPEECH = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };
const params = new URLSearchParams(location.search);
let lang = params.get('lang') || (() => { try { return localStorage.getItem('lang'); } catch { return null; } })() || 'en';
if (!LANGS[lang]) lang = 'en';

const agent = new ChatAgent({ data: new DataSource({ base: '..' }) });
window.ASKMD = { agent, state: () => ({ lang, engine: $('#engine').value, ready: true }) }; // for tests

// ---------- language ----------
const sel = $('#lang');
sel.innerHTML = '';
for (const [k, v] of Object.entries(LANGS)) { const o = document.createElement('option'); o.value = k; o.textContent = v; sel.appendChild(o); }
function applyLang() {
  document.documentElement.lang = lang; sel.value = lang;
  $('#t-title').textContent = t(lang, 'title'); $('#t-sub').textContent = t(lang, 'sub');
  $('#notice').textContent = ''; const b = document.createElement('b'); b.textContent = t(lang, 'notice'); $('#notice').appendChild(b);
  if (lang !== 'en') $('#notice').append(' (AI-built. Not an official Government of India product.)');
  $('#q').placeholder = t(lang, 'ph'); $('#send').textContent = t(lang, 'send'); $('#clear').textContent = t(lang, 'clear');
  $('#t-mode').textContent = t(lang, 'mode'); $('#t-key').textContent = t(lang, 'key'); $('#t-keynote').textContent = t(lang, 'keyNote'); $('#t-privacy').textContent = t(lang, 'privacy');
  const names = { offline: 'modeOffline', groq: 'modeGroq', gemini: 'modeGemini', openrouter: 'modeOpenrouter', proxy: 'modeProxy' };
  for (const o of $('#engine').options) o.textContent = t(lang, names[o.value]);
  const ex = $('#examples'); ex.innerHTML = '';
  for (const q of t(lang, 'examples')) { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = q; bt.onclick = () => ask(q); ex.appendChild(bt); }
}
sel.onchange = () => { lang = sel.value; try { localStorage.setItem('lang', lang); } catch { } applyLang(); };

// ---------- engine / key ----------
const proxyMeta = document.querySelector('meta[name="chat-proxy"]')?.content || '';
function keyName(p) { return `askmd-key-${p}`; }
function configure() {
  const p = $('#engine').value;
  $('#keyrow').hidden = !(PROVIDERS[p]?.needsKey); $('#proxyrow').hidden = p !== 'proxy';
  if (PROVIDERS[p]) { $('#model').value = $('#model').dataset[p] || PROVIDERS[p].model; if (PROVIDERS[p].keyUrl) $('#keylink').href = PROVIDERS[p].keyUrl; }
  try { $('#apikey').value = sessionStorage.getItem(keyName(p)) || ''; } catch { }
  if (p === 'proxy' && !$('#proxyurl').value) $('#proxyurl').value = proxyMeta;
  rebuild();
}
function rebuild() {
  const p = $('#engine').value;
  if (p === 'offline') return agent.setLLM(null);
  try {
    agent.setLLM(new OpenAICompatibleLLM({ provider: p, apiKey: $('#apikey').value.trim(), model: $('#model').value.trim() || undefined, baseUrl: p === 'proxy' ? $('#proxyurl').value.trim() : undefined }));
  } catch { agent.setLLM(null); }
}
$('#engine').onchange = configure;
$('#apikey').oninput = () => { try { sessionStorage.setItem(keyName($('#engine').value), $('#apikey').value.trim()); } catch { } rebuild(); };
$('#model').oninput = () => { $('#model').dataset[$('#engine').value] = $('#model').value; rebuild(); };
$('#proxyurl').oninput = rebuild;
$('#clear').onclick = () => { agent.reset(); $('#log').innerHTML = ''; $('#examples').hidden = false; $('#q').focus(); };

// ---------- rendering (DOM only, never innerHTML with data) ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function linkify(parent, text) {
  const re = /https:\/\/[^\s)<>"]+[^\s)<>".,;:]/g; let i = 0, m;
  while ((m = re.exec(text))) { parent.append(text.slice(i, m.index)); const a = el('a', null, m[0]); a.href = m[0]; a.target = '_blank'; a.rel = 'noopener'; parent.append(a); i = m.index + m[0].length; }
  parent.append(text.slice(i));
}
function renderAnswer(a) {
  const box = el('div', 'msg bot' + (a.refused ? ' refused' : ''));
  box.dataset.kind = a.kind; box.dataset.engine = a.engine || ($('#engine').value === 'offline' ? 'offline' : $('#engine').value);
  for (const n of a.notes || []) box.appendChild(el('p', 'note', n));
  for (const para of String(a.text).split(/\n{2,}/)) { const p = el('p'); linkify(p, para.replace(/\n/g, ' ')); box.appendChild(p); }
  if (a.actions?.length) { const w = el('div', 'acts'); for (const x of a.actions) { const l = el('a', 'act' + (x.primary ? ' primary' : ''), x.label); l.href = x.url; w.appendChild(l); } box.appendChild(w); }
  for (const b of a.blocks || []) {
    if (b.type === 'list') { const ul = el('ul'); for (const it of b.items) { const li = el('li'); linkify(li, it); ul.appendChild(li); } box.appendChild(ul); }
    else if (b.type === 'table') {
      const tb = el('table'); const tr = el('tr'); b.head.forEach((h, i) => { const th = el('th', null, h); if (i) th.scope = 'col'; tr.appendChild(th); }); const th0 = el('thead'); th0.appendChild(tr); tb.appendChild(th0);
      const body = el('tbody'); for (const r of b.rows) { const row = el('tr'); r.forEach((c, i) => { const cell = el(i ? 'td' : 'th', null, c); if (!i) cell.scope = 'row'; row.appendChild(cell); }); body.appendChild(row); } tb.appendChild(body); box.appendChild(tb);
    } else if (b.type === 'pre') box.appendChild(el('pre', null, b.text));
    else { const p = el('p'); linkify(p, b.text); box.appendChild(p); }
  }
  if (a.citations?.length) {
    const c = el('div', 'cites'); c.appendChild(el('b', null, t(lang, 'sources') + ': '));
    a.citations.forEach((s, i) => { if (i) c.append('; '); const label = s.source + (s.year ? `, ${s.year}` : ''); if (s.url && /^https:\/\//.test(s.url)) { const l = el('a', null, label); l.href = s.url; l.target = '_blank'; l.rel = 'noopener'; c.appendChild(l); } else c.append(label); });
    box.appendChild(c);
  }
  if (a.links?.length) { const w = el('div', 'links'); const seen = new Set(); for (const l of a.links) { if (seen.has(l.url)) continue; seen.add(l.url); const x = el('a', null, l.label + ' ↗'); x.href = l.url; x.target = '_blank'; x.rel = 'noopener'; w.appendChild(x); } box.appendChild(w); }
  const meta = el('div', 'meta');
  const sp = el('button', null, '🔊 ' + t(lang, 'speak')); sp.type = 'button'; sp.onclick = () => speak(toPlain({ ...a, citations: [] }));
  meta.append(sp, el('span', 'disc', t(lang, 'notice_short')));
  box.appendChild(meta);
  return box;
}

function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/https?:\/\/\S+/g, '').slice(0, 1200)); u.lang = SPEECH[lang] || 'en-IN'; u.rate = 0.95;
    const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2))); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { }
}

// ---------- voice input (browser speech recognition, where available) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const mic = $('#mic'); mic.hidden = false; let rec = null;
  mic.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = SPEECH[lang] || 'en-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
    mic.setAttribute('aria-pressed', 'true');
    rec.onresult = e => { const s = e.results[0][0].transcript; $('#q').value = s; ask(s); };
    rec.onend = () => { mic.setAttribute('aria-pressed', 'false'); rec = null; };
    rec.onerror = () => { mic.setAttribute('aria-pressed', 'false'); rec = null; };
    rec.start();
  };
}

// ---------- ask ----------
let busy = false;
async function ask(q) {
  q = String(q || '').trim(); if (!q || busy) return;
  busy = true; $('#send').disabled = true; $('#examples').hidden = true;
  const log = $('#log');
  log.appendChild(el('div', 'msg me', q));
  const wait = el('div', 'msg bot', t(lang, 'thinking')); wait.dataset.kind = 'pending'; log.appendChild(wait);
  $('#q').value = '';
  try { const a = await agent.ask(q, lang); wait.replaceWith(renderAnswer(a)); }
  catch (e) { wait.replaceWith(renderAnswer({ kind: 'error', refused: true, text: t(lang, 'err') })); }
  busy = false; $('#send').disabled = false;
  log.lastElementChild.scrollIntoView({ block: 'nearest' });
}
$('#ask').onsubmit = e => { e.preventDefault(); ask($('#q').value); };
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask($('#q').value); } });

applyLang(); configure();
// ?d=<district code> (from the Voiceless home): start the chat with that district as context
if (params.get('d')) { try { const d = (await agent.tools.data.districtIndex()).find(x => x.code === Number(params.get('d'))); if (d) agent.ctx = { code: d.code, name: d.name, state: d.state }; } catch { } }
if (params.get('q')) ask(params.get('q'));
