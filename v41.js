/* My District v4.1: district list (keyboard and screen-reader alternative to the map), "Report a mistake" links to public
   GitHub issues, offline mode (service worker) with a clear offline notice, and screen-reader announcements.
   AI-built and AI-developed: mistakes are possible. Not an official Government of India product.
   PRIVACY: nothing is collected. "Report a mistake" only opens a GitHub page in a new tab with the district code, section and page
   link filled in; you decide whether to submit it there (needs a GitHub account; reports are public). */
(function () {
  "use strict";
  const A = window.CIVAPP; if (!A) return;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], esc = A.esc, D = A.D, DIST = D.districts;
  const tr = (k, fb) => window.CIVI18N ? window.CIVI18N.T(k, fb) : fb;
  const REPO = "https://github.com/manish-aarmy/india-civ-map";
  const SITE = "https://map.voiceless.in";

  // ---------- screen-reader announcements ----------
  const live = document.createElement("div"); live.id = "srlive"; live.className = "sr"; live.setAttribute("aria-live", "polite"); live.setAttribute("role", "status"); document.body.appendChild(live);
  const say = t => { live.textContent = ""; setTimeout(() => { live.textContent = t; }, 60); };

  // ---------- Report a mistake ----------
  function reportURL(o) {
    const p = new URLSearchParams({ template: "data-error.yml", title: `[Data] ${o.where}: ${o.section}`.slice(0, 200), where: o.where, section: o.section, page: o.page, version: D.version || "" });
    return `${REPO}/issues/new?${p}`;
  }
  const repNote = () => tr("rep.note", "Opens GitHub in a new tab. You need a free GitHub account, and your report is public: please don't include personal details.");
  function repLink(o, small) {
    const lbl = small ? tr("rep.card", "Report") : tr("rep.btn", "Report a mistake");
    return `<a class="rep${small ? " repsm" : " btn"}" href="${esc(reportURL(o))}" target="_blank" rel="noopener" title="${esc(repNote())}" aria-label="${esc(lbl + ": " + o.section + ". " + repNote())}"><span aria-hidden="true">⚑</span> ${lbl}</a>`;
  }
  function decoratePanel(code) {
    const d = DIST[code]; if (!d) return;
    const where = `${d.name}, ${A.sname(d.st)} (LGD ${d.code})`, page = `${SITE}/#district=${d.code}`;
    $$("#panelbody .cards > article.card").forEach(c => {
      if (c.querySelector(".rep")) return; const h = c.querySelector("h3 .en, h3"); const sec = (h ? h.textContent : "card").trim();
      c.insertAdjacentHTML("beforeend", `<div class="repwrap">${repLink({ where, section: sec, page }, true)}</div>`);
    });
    const b = $("#panelbody .dhead"); if (b && !$("#reppanel")) b.insertAdjacentHTML("afterend", `<div id="reppanel" class="repbar">${repLink({ where, section: "District card (general)", page }, false)} <small>${esc(repNote())}</small></div>`);
  }
  function decorateContact(code) {
    const d = DIST[code]; if (!d) return;
    const where = `${d.name}, ${A.sname(d.st)} (LGD ${d.code})`, page = `${SITE}/#district=${d.code}`;
    $$("#contactbox section.ccard, #v4act section").forEach(s => {
      if (s.querySelector(".rep")) return; const h = s.querySelector("h3"); const sec = (h ? (h.querySelector(".en") || h).textContent : "section").trim();
      s.insertAdjacentHTML("beforeend", `<div class="repwrap">${repLink({ where, section: sec + " (links/contacts)", page }, true)}</div>`);
    });
  }
  document.addEventListener("civ:panel", e => { decoratePanel(e.detail.code); setTimeout(() => decorateContact(e.detail.code), 0); });
  document.addEventListener("civ:contact", () => { const s = A.state().sel; if (s) decorateContact(s); });
  let mo = 0; new MutationObserver(() => { clearTimeout(mo); mo = setTimeout(() => { const s = A.state().sel; if (s) decorateContact(s); }, 50); }).observe($("#panelbody"), { childList: true, subtree: true });

  // ---------- District list (alternative to the map) ----------
  function openList(filter) {
    const byState = {};
    Object.values(DIST).forEach(d => (byState[d.st] = byState[d.st] || []).push(d));
    const states = Object.keys(byState).sort((a, b) => A.sname(a).localeCompare(A.sname(b)));
    A.showModal(`<h2 id="modal-title">${tr("list.h", "All districts, by State")}</h2>
      <div class="dbox">${tr("notice.box2", "<b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product.")}</div>
      <p class="hint">${tr("list.hint", "Choose a district to open its details. This list works with a keyboard and screen readers, as an alternative to the map.")}</p>
      <label class="v4form lbl1">${tr("list.filter", "Filter by district or State name")}<input id="dlfilter" type="search" autocomplete="off" spellcheck="false" value="${esc(filter || "")}"></label>
      <p id="dlcount" class="meta" aria-live="polite"></p>
      <div id="dlist">${states.map(st => `<section class="dlst" data-st="${st}"><h3>${esc(A.sname(st))}</h3><ul>${byState[st].sort((a, b) => a.name.localeCompare(b.name)).map(d =>
        `<li><button type="button" class="dlb" data-code="${d.code}" data-q="${esc((d.name + " " + A.sname(st)).toLowerCase())}">${esc(d.name)}</button></li>`).join("")}</ul></section>`).join("")}</div>`);
    const inp = $("#dlfilter");
    const run = () => { const q = inp.value.trim().toLowerCase(); let n = 0;
      $$("#dlist .dlb").forEach(b => { const on = !q || b.dataset.q.includes(q); b.parentElement.hidden = !on; if (on) n++; });
      $$("#dlist .dlst").forEach(s => { s.hidden = !s.querySelector("li:not([hidden])"); });
      $("#dlcount").textContent = tr("list.count", "{n} districts shown").replace("{n}", n); };
    inp.addEventListener("input", run); run(); inp.focus();
    $("#dlist").addEventListener("click", e => { const b = e.target.closest(".dlb"); if (!b) return; A.closeModal(); pick(+b.dataset.code); });
  }
  function pick(code) {
    A.select(code, { fly: true });
    const d = DIST[code]; say(`${tr("sel.announce", "Opened")} ${d.name}, ${A.sname(d.st)}`);
    setTimeout(() => { const h = $("#dname"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: false }); } }, 120);
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-open=list]"); if (b) { e.preventDefault(); openList(); } });
  // search results: move focus to the opened district and announce it
  $("#results").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) { const d = DIST[+b.dataset.c]; if (d) { say(`${tr("sel.announce", "Opened")} ${d.name}, ${A.sname(d.st)}`); setTimeout(() => { const h = $("#dname"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); } }, 150); } } });

  // ---------- Offline mode ----------
  const bar = document.createElement("div"); bar.id = "offbar"; bar.setAttribute("role", "status"); bar.hidden = true; document.body.appendChild(bar);
  function net() {
    const off = navigator.onLine === false; bar.hidden = !off;
    bar.innerHTML = off ? `<b>${tr("off.h", "You are offline.")}</b> ${tr("off.banner", "Showing copies saved on this device, which may be out of date. Officer names still hide 30 days after their check. The RTI writer, scheme finder and districts you opened before still work.")}` : "";
    document.body.classList.toggle("offline", off);
  }
  window.addEventListener("online", () => { net(); say(tr("off.back", "Back online.")); });
  window.addEventListener("offline", () => { net(); say(tr("off.h", "You are offline.")); });
  document.addEventListener("civ:lang", net); net();
  const swOK = "serviceWorker" in navigator && (location.protocol === "https:" || /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) && !/[?&]nosw=1/.test(location.search);
  if (swOK) window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => { }); });
  window.CIVV41 = { reportURL, openList, pick, say };
})();
