// Scheme eligibility checker page. One question at a time; Kannada / Hindi / English picker (Kannada by default).
// Rules and wording live in schemes.json (shared with the WhatsApp bot); the logic is in eligibility.js (pure, unit-tested).
// Answers stay in memory in this tab: nothing is sent, stored or tracked.
const $ = (id) => document.getElementById(id);
const meta = (n) => (document.querySelector(`meta[name="${n}"]`) || {}).content || '';
const base = meta('eligibility-base') || './';
const E = await import(new URL(base + 'eligibility.js', location.href).href);
const data = await (await fetch(new URL(base + 'schemes.json', location.href))).json();
E.setData(data);

const codes = data.languages.map(l => l.code);
const qp = new URLSearchParams(location.search);
let lang = codes.includes(qp.get('lang')) ? qp.get('lang') : data.default_language;
let scheme = null, answers = {}, trail = [];
const T = (o) => E.t(o, lang, data);
const U = (k, v) => E.ui(k, lang, data, v);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const show = (id) => { for (const s of ['screenPick', 'screenQ', 'screenR']) $(s).hidden = s !== id; };

function chrome() {
  document.documentElement.lang = lang;
  $('t-title').textContent = U('title'); $('t-subtitle').textContent = U('subtitle'); $('t-choose').textContent = U('choose_scheme');
  $('t-privacy').textContent = U('privacy'); $('t-language').textContent = U('language');
  $('t-disclaimerTop').textContent = T(data.disclaimer);
  $('t-share').textContent = U('share_whatsapp'); $('t-print').textContent = U('print'); $('t-again').textContent = U('start_over');
  $('t-report').textContent = U('report_mistake'); $('t-reportNote').textContent = U('report_note');
  $('btnBack').textContent = U('back');
  const st = data.languages.find(l => l.code === lang);
  const draft = st && /machine/.test(st.status);
  $('langNote').textContent = draft ? U('machine_draft') : '';
  $('t-machine').textContent = U('machine_draft');
  $('lang').innerHTML = data.languages.map(l => `<option value="${l.code}"${l.code === lang ? ' selected' : ''}>${esc(l.name)}</option>`).join('');
  $('schemeList').innerHTML = data.schemes.map(s => `<button type="button" data-scheme="${s.id}"><span class="si" aria-hidden="true">${s.icon || ''}</span><span><span class="sn">${esc(T(s.name))}</span><span class="ss">${esc(T(s.summary))}</span></span></button>`).join('');
  const rid = scheme ? scheme.id : 'general';
  $('reportLink').href = E.reportUrl(rid, meta('report-repo') || undefined, meta('page-url') || undefined);
}

function renderQuestion() {
  const q = E.nextQuestion(scheme.id, answers, data);
  if (!q) return renderResult();
  show('screenQ');
  const { n, total } = E.progress(scheme.id, answers, data); // total can shrink as answers come in
  $('progress').textContent = U('question_of', { n, total });
  $('barFill').style.width = Math.round(((n - 1) / total) * 100) + '%';
  $('qText').textContent = T(q.text);
  $('qHelp').textContent = q.help ? T(q.help) : '';
  $('qErr').textContent = '';
  const body = $('qBody'); body.innerHTML = '';
  const nextBtn = $('btnNext'); nextBtn.hidden = true; nextBtn.textContent = U('next');
  const pick = (v) => { answers[q.id] = v; trail.push(q.id); renderQuestion(); };
  if (q.type === 'number') {
    nextBtn.hidden = false;
    const cur = answers[q.id] !== undefined && answers[q.id] !== 'unsure' ? answers[q.id] : '';
    body.innerHTML = `<div class="numrow"><label class="sr" for="numIn">${esc(U('enter_number'))}</label><input id="numIn" type="text" inputmode="numeric" autocomplete="off" value="${cur}" placeholder="${esc(U('enter_number'))}"><span class="unit">${esc(T(q.unit))}</span></div>`
      + (q.allow_unsure ? `<div class="opts"><button type="button" class="opt-btn muted" data-v="unsure">${esc(U('dont_know'))}</button></div>` : '');
    const inp = $('numIn');
    const submit = () => {
      const v = E.normalizeAnswer(q, inp.value);
      if (v === undefined) { $('qErr').textContent = U('need_answer'); inp.focus(); return; }
      pick(v);
    };
    nextBtn.onclick = submit; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
    body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => pick('unsure'));
  } else {
    body.innerHTML = '<div class="opts">' + q.options.map(o => `<button type="button" class="opt-btn${o.value === 'unsure' ? ' muted' : ''}${answers[q.id] === o.value ? ' sel' : ''}" data-v="${o.value}">${esc(T(o.label))}</button>`).join('') + '</div>';
    body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => pick(b.dataset.v));
  }
  $('qText').focus({ preventScroll: false });
}

function renderResult() {
  show('screenR');
  const r = E.evaluate(scheme.id, answers, data);
  const icon = { likely_eligible: '✅', likely_not: '❌', check_at_office: '🏢' }[r.verdict];
  const li = (arr) => '<ul>' + arr.map(x => `<li>${x}</li>`).join('') + '</ul>';
  let h = `<h2>${esc(T(r.name))}</h2>`;
  h += `<div class="verdict ${r.verdict}"><span class="vi" aria-hidden="true">${icon}</span><span><span class="vt">${esc(E.verdictLabel(r.verdict, lang, data))}</span><span class="vl">${esc(T(r.label))}</span></span></div>`;
  h += `<h3>${esc(U('why'))}</h3>` + li(r.reasons.map(x => esc(T(x.text))));
  for (const n of r.notices) h += `<div class="${n.severity === 'warning' ? 'warnbox' : 'infobox'}" role="note">${esc(T(n.text))}</div>`;
  if (r.benefit) h += `<h3>${esc(U('benefit'))}</h3>` + li(r.benefit.items.map(x => esc(T(x)))) + `<p class="hint">${esc(U('as_of', { date: r.benefit.as_of }))}</p>`;
  h += `<h3>${esc(U('documents'))}</h3><ul class="checklist">` + r.documents.map((d, i) => `<li><input type="checkbox" id="doc${i}"><label for="doc${i}">${esc(T(d.text))}</label></li>`).join('') + '</ul>';
  const ap = r.apply;
  h += `<h3>${esc(U('how_to_apply'))}</h3><ul>`;
  h += `<li><a href="${esc(ap.online.url)}" target="_blank" rel="noopener">${esc(T(ap.online.label))}</a></li>`;
  for (const a of ap.also || []) h += `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(T(a.label))}</a></li>`;
  for (const o of ap.offices) h += `<li>🏢 ${esc(T(o.type))}${o.note ? ` <small>(${esc(T(o.note))})</small>` : ''}</li>`;
  h += '</ul>';
  h += '<ol>' + ap.steps.map(s => `<li>${esc(T(s))}</li>`).join('') + '</ol>';
  h += `<p class="helplines"><b>${esc(U('helplines'))}:</b> ` + (ap.helplines.length ? ap.helplines.map(x => `${esc(T(x.label))}: <a href="tel:${esc(x.tel)}">${esc(x.number)}</a>`).join(' · ') : esc(U('no_helpline'))) + '</p>';
  h += `<h3>${esc(U('sources'))}</h3><ol class="srcs">` + r.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <small>(${esc(s.publisher)}; ${esc(s.checked)})</small></li>`).join('') + '</ol>';
  h += `<p class="disc-box">${esc(T(data.disclaimer))}</p><p class="small">${esc(U('machine_draft'))}</p>`;
  $('result').innerHTML = h;
  const text = E.summaryText(r, lang, data, { link: meta('page-url') + (lang === data.default_language ? '' : '?lang=' + lang) });
  $('btnShare').href = E.whatsappShareUrl(text);
  $('result').scrollIntoView({ block: 'start' }); $('result').setAttribute('tabindex', '-1'); $('result').focus({ preventScroll: true });
}

$('schemeList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-scheme]'); if (!b) return;
  scheme = data.schemes.find(s => s.id === b.dataset.scheme); answers = {}; trail = []; chrome(); renderQuestion();
});
$('btnBack').onclick = () => {
  const last = trail.pop();
  if (!last) { scheme = null; chrome(); show('screenPick'); return; }
  delete answers[last];
  // answers to questions that stop applying after going back are dropped by evaluate/nextQuestion automatically
  renderQuestion();
};
$('btnAgain').onclick = () => { scheme = null; answers = {}; trail = []; chrome(); show('screenPick'); window.scrollTo(0, 0); };
$('btnPrint').onclick = () => window.print();
$('lang').onchange = (e) => {
  lang = e.target.value; chrome();
  const u = new URL(location.href); u.searchParams.set('lang', lang); history_replace(u);
  if (!$('screenQ').hidden) renderQuestion(); else if (!$('screenR').hidden) renderResult();
};
function history_replace(u) { try { window.history.replaceState(null, '', u); } catch { /* file:// previews */ } }
chrome(); show('screenPick');
document.documentElement.dataset.ready = '1';
