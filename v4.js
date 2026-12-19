/* My District v4.0 (v4.1 adds report links): act on what you see. Complaint + RTI helper, scheme finder, compare districts, read aloud, languages.
   AI-built and AI-developed: mistakes are possible. Not an official Government of India product.
   PRIVACY: nothing typed into these tools is stored or sent anywhere. Everything runs in this page; the only network requests
   are for this site's own static files (data/schemes.json, data/scorecard.json, data/act.json, i18n/*.json). */
(function () {
  "use strict";
  const A = window.CIVAPP; if (!A) return;
  const $ = s => document.querySelector(s), esc = A.esc, D = A.D, DIST = D.districts, ST = D.states;
  const tr = (k, fb) => window.CIVI18N ? window.CIVI18N.T(k, fb) : fb;
  const lang = () => window.CIVI18N ? window.CIVI18N.lang : "en";
  const sname = A.sname;
  const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t} <span aria-hidden="true">↗</span></a>`;
  const J = {}; const getJSON = u => J[u] || (J[u] = fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete J[u]; throw e; }));
  const PRIV = () => `<div class="priv">🔒 ${tr("v4.priv", "Nothing you type here is stored or sent anywhere. It stays in this page; closing it clears it.")}</div>`;
  const NOTICE = () => `<div class="dbox">${tr("notice.box2", "<b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product.")}</div>`;
  const toast = t => { const e = $("#toast"); if (!e) return; e.textContent = t; e.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = "none", 2600); };
  const today = () => new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  // ================= Act card on every district panel =================
  function actHTML(d, act) {
    const g = act && act.griev[d.st], rti = act && act.rti[d.st];
    return `<section class="ccard act" aria-labelledby="act-h"><h3 id="act-h">${tr("act.h", "Get help")} <span class="hi">${esc(d.name)}</span></h3>
      <div class="actrow">
        <button type="button" class="btn" data-v4="speak" aria-pressed="false"><span aria-hidden="true">🔊</span> <span class="spk">${tr("act.speak", "Read aloud")}</span></button>
        <button type="button" class="btn" data-v4="rti"><span aria-hidden="true">📝</span> ${tr("act.rti", "Write an RTI application")}</button>
        <button type="button" class="btn" data-v4="schemes"><span aria-hidden="true">🎯</span> ${tr("act.schemes", "Schemes for me")}</button>
        <button type="button" class="btn" data-v4="compare"><span aria-hidden="true">⚖</span> ${tr("act.compare", "Compare with other districts")}</button>
      </div>
      <h4>${tr("act.complain", "File a complaint")}</h4>
      <div class="actrow">
        <a class="btn ln" href="${esc(act ? act.cpgrams : "https://pgportal.gov.in/")}" target="_blank" rel="noopener">CPGRAMS ↗<small>${tr("act.cpgrams", "Central government grievance portal")}</small></a>
        ${g ? `<a class="btn ln" href="${esc(g[1])}" target="_blank" rel="noopener">${esc(g[0])} ↗<small>${esc(sname(d.st))} ${tr("act.stportal", "grievance portal")}</small></a>` : `<span class="meta">${tr("act.nostate", "No separate State grievance portal listed here yet; CPGRAMS also routes complaints to State and UT governments.")}</span>`}
        ${rti ? `<a class="btn ln" href="${esc(rti)}" target="_blank" rel="noopener">${tr("act.rtistate", "RTI online")} ↗<small>${esc(sname(d.st))} ${tr("act.rtistate2", "State RTI portal")}</small></a>` : ""}
      </div>
      <div class="meta" id="spknote"></div>
      <div class="meta">${tr("act.checked", "Official links, checked")} ${act ? esc(act.checked.split("-").reverse().join(".")) : ""}. ${tr("act.local", "The RTI and scheme tools run only in your browser.")}</div></section>`;
  }
  function fillAct(code) {
    const box = $("#v4act"); if (!box || !DIST[code]) return;
    box.innerHTML = actHTML(DIST[code], null);
    getJSON("data/act.json").then(act => { const b = $("#v4act"); if (b && A.state().sel === code) b.innerHTML = actHTML(DIST[code], act); }).catch(() => { });
  }
  function fillIntro() {
    const b = $("#v4intro"); if (!b) return;
    b.innerHTML = `<div class="actrow intro4"><button type="button" class="btn" data-v4="schemes"><span aria-hidden="true">🎯</span> ${tr("intro.schemes", "Find government schemes for you")}</button>
      <button type="button" class="btn" data-v4="compare"><span aria-hidden="true">⚖</span> ${tr("intro.compare", "Compare districts")}</button></div>
      <p class="meta">${tr("intro.links", "Also:")} <a href="api/">${tr("intro.api", "Open data API")}</a> · <a href="roadmap/">${tr("intro.roadmap", "Roadmap")}</a> · <a href="impact/">${tr("intro.impact", "Impact")}</a> · <a href="privacy/">${tr("intro.privacy", "Privacy")}</a></p>`;
  }
  document.addEventListener("civ:panel", e => { stopSpeak(); fillAct(e.detail.code); });
  const obs = () => { if (!A.state().sel) fillIntro(); };
  new MutationObserver(obs).observe($("#panelbody"), { childList: true }); obs();
  if (A.state().sel) fillAct(A.state().sel);

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-v4]"); const o = e.target.closest("[data-open]");
    if (o && (o.dataset.open === "schemes" || o.dataset.open === "compare")) { e.preventDefault(); o.dataset.open === "schemes" ? openSchemes() : openCompare(); return; }
    if (!b) return; const k = b.dataset.v4, sel = A.state().sel;
    if (k === "gethelp") { const t = $("#v4act") && $("#v4act").querySelector("h3"); if (t) { t.setAttribute("tabindex", "-1"); t.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); t.focus({ preventScroll: true }); } }
    else if (k === "speak") toggleSpeak(b);
    else if (k === "rti") openRTI(sel);
    else if (k === "schemes") openSchemes(sel ? DIST[sel].st : null);
    else if (k === "compare") openCompare(sel ? [sel] : []);
  });

  // ================= Read aloud (Web Speech API) =================
  let speaking = false;
  function stopSpeak() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } speaking = false; document.querySelectorAll('[data-v4="speak"]').forEach(b => { b.setAttribute("aria-pressed", "false"); const s = b.querySelector(".spk"); if (s) s.textContent = tr("act.speak", "Read aloud"); }); }
  function cardText(useEn) {
    const P = $("#panelbody"), out = [];
    const h = P.querySelector("#dname"), sub = P.querySelector(".dhead .sub");
    if (h) out.push(h.textContent + ". " + (sub ? sub.textContent.replace(/ · LGD.*$/, "") : "") + ".");
    P.querySelectorAll(".cards .card").forEach(c => {
      const t = c.querySelector("h3 .en"), en = c.querySelector("h3 .hi"), v = c.querySelector(".val");
      if (!t || !v) return;
      const title = useEn && lang() !== "en" && en ? en.textContent : t.textContent;
      out.push(title + ": " + v.textContent.replace(/\s+/g, " ").trim() + ".");
    });
    return out;
  }
  function pickVoice(code) {
    const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || []; const lc = code.toLowerCase();
    return vs.find(v => v.lang.replace("_", "-").toLowerCase() === lc) || vs.find(v => v.lang.toLowerCase().startsWith(lc.slice(0, 2))) || null;
  }
  function toggleSpeak(btn) {
    const note = $("#spknote");
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") { if (note) note.textContent = tr("spk.nosupport", "Read aloud is not supported in this browser. Try Chrome, Edge or Safari, or your phone's screen reader."); return; }
    if (speaking) { stopSpeak(); return; }
    let code = window.CIVI18N ? CIVI18N.speechLang() : "en-IN", v = pickVoice(code), useEn = false;
    const vs = speechSynthesis.getVoices();
    if (!v && code !== "en-IN" && vs.length) { useEn = true; code = "en-IN"; v = pickVoice("en-IN") || pickVoice("en-GB") || pickVoice("en-US"); if (note) note.textContent = tr("spk.fallback", "No voice for this language on your device, so it reads in English."); }
    else if (note) note.textContent = "";
    const parts = cardText(useEn); if (!parts.length) return;
    speaking = true; btn.setAttribute("aria-pressed", "true"); const s = btn.querySelector(".spk"); if (s) s.textContent = tr("act.stop", "Stop reading");
    parts.forEach((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = code; if (v) u.voice = v; u.rate = 0.95;
      if (i === parts.length - 1) u.onend = () => stopSpeak(); u.onerror = () => { if (i === parts.length - 1 || !speaking) stopSpeak(); }; speechSynthesis.speak(u); });
  }
  if (window.speechSynthesis) try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { }; } catch (e) { }
  window.addEventListener("pagehide", stopSpeak);

  // ================= RTI application helper =================
  const OFFICES = [
    ["collector", "Office of the District Collector / District Magistrate / Deputy Commissioner (Collectorate)", "कार्यालय जिलाधिकारी / जिला कलेक्टर / उपायुक्त (कलेक्टरेट)", "ಜಿಲ್ಲಾಧಿಕಾರಿ / ಜಿಲ್ಲಾ ದಂಡಾಧಿಕಾರಿ / ಉಪಾಯುಕ್ತರ ಕಚೇರಿ (ಕಲೆಕ್ಟೊರೇಟ್)"],
    ["sp", "Office of the Superintendent of Police", "कार्यालय पुलिस अधीक्षक", "ಪೊಲೀಸ್ ವರಿಷ್ಠಾಧಿಕಾರಿಗಳ ಕಚೇರಿ"],
    ["deo", "Office of the District Education Officer", "कार्यालय जिला शिक्षा अधिकारी", "ಜಿಲ್ಲಾ ಶಿಕ್ಷಣಾಧಿಕಾರಿಗಳ ಕಚೇರಿ"],
    ["cmo", "Office of the Chief Medical Officer / District Health Officer", "कार्यालय मुख्य चिकित्सा अधिकारी / जिला स्वास्थ्य अधिकारी", "ಮುಖ್ಯ ವೈದ್ಯಾಧಿಕಾರಿ / ಜಿಲ್ಲಾ ಆರೋಗ್ಯಾಧಿಕಾರಿಗಳ ಕಚೇರಿ"],
    ["zp", "Office of the Chief Executive Officer, Zila Parishad / District Panchayat", "कार्यालय मुख्य कार्यपालन अधिकारी, जिला परिषद / जिला पंचायत", "ಮುಖ್ಯ ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಧಿಕಾರಿಗಳ ಕಚೇರಿ, ಜಿಲ್ಲಾ ಪಂಚಾಯತ್"],
    ["bdo", "Office of the Block Development Officer", "कार्यालय खंड विकास अधिकारी", "ಕ್ಷೇತ್ರ ಅಭಿವೃದ್ಧಿ ಅಧಿಕಾರಿಗಳ ಕಚೇರಿ (ಬ್ಲಾಕ್)"],
    ["tehsil", "Office of the Tehsildar / Taluk office", "कार्यालय तहसीलदार", "ತಹಶೀಲ್ದಾರ್ ಕಚೇರಿ / ತಾಲ್ಲೂಕು ಕಚೇರಿ"],
    ["muni", "Office of the Municipal Commissioner / Executive Officer (municipality)", "कार्यालय नगर आयुक्त / अधिशासी अधिकारी (नगर निकाय)", "ಪೌರಾಯುಕ್ತರು / ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಧಿಕಾರಿಗಳ ಕಚೇರಿ (ನಗರಸಭೆ / ಮಹಾನಗರ ಪಾಲಿಕೆ)"],
    ["court", "Office of the Principal District & Sessions Judge (District Court)", "कार्यालय प्रधान जिला एवं सत्र न्यायाधीश (जिला न्यायालय)", "ಪ್ರಧಾನ ಜಿಲ್ಲಾ ಮತ್ತು ಸತ್ರ ನ್ಯಾಯಾಧೀಶರ ಕಚೇರಿ (ಜಿಲ್ಲಾ ನ್ಯಾಯಾಲಯ)"],
    ["central", "A Central Government office (for example a post office, a central ministry or a PSU)", "केंद्र सरकार का कार्यालय", "ಕೇಂದ್ರ ಸರ್ಕಾರದ ಕಚೇರಿ (ಉದಾ. ಅಂಚೆ ಕಚೇರಿ, ಕೇಂದ್ರ ಸಚಿವಾಲಯ ಅಥವಾ ಸಾರ್ವಜನಿಕ ಉದ್ಯಮ)"],
  ];
  function openRTI(code) {
    const d = code ? DIST[code] : null;
    const html = `<h2 id="modal-title">📝 ${tr("rti.h", "Write an RTI application")}</h2>${NOTICE()}${PRIV()}
      <p class="hint">${tr("rti.intro", "Under the Right to Information Act, 2005 any citizen can ask a public office for information it holds. Fill in what you want to know; the tool writes the application in the standard format. You then print or copy it, sign it and send it.")}</p>
      <form id="rtiform" class="v4form" onsubmit="return false">
        <label>${tr("rti.office", "Which office holds the information?")}<select name="office">${OFFICES.map(([k, en]) => `<option value="${k}">${esc(tr("rti.o." + k, en))}</option>`).join("")}</select></label>
        <label>${tr("rti.offname", "Office name and place (edit if needed)")}<input name="offname" type="text" value="${d ? esc(d.name + ", " + sname(d.st)) : ""}" placeholder="${tr("rti.offname.ph", "e.g. Block Development Office, Haveli, Pune, Maharashtra")}"></label>
        <label>${tr("rti.subject", "Subject in a few words")}<input name="subject" type="text" maxlength="160" placeholder="${tr("rti.subject.ph", "e.g. status of road repair work in my village")}"></label>
        <label>${tr("rti.q", "Your questions (one per line)")}<textarea name="q" rows="5" placeholder="${tr("rti.q.ph", "e.g. Copy of the sanction order and the amount spent on the road from X to Y\nNames of the contractors and the date the work was completed")}"></textarea></label>
        <label>${tr("rti.period", "Period the information covers (optional)")}<input name="period" type="text" placeholder="${tr("rti.period.ph", "e.g. 1 April 2024 to 31 March 2026")}"></label>
        <div class="row2"><label>${tr("rti.fmt", "I want")}<select name="fmt"><option value="copies">${tr("rti.fmt.copies", "certified photocopies")}</option><option value="soft">${tr("rti.fmt.soft", "a soft copy by email / CD")}</option><option value="inspect">${tr("rti.fmt.inspect", "to inspect the records")}</option></select></label>
        <label>${tr("rti.lang", "Letter language")}<select name="ll"><option value="en">English</option><option value="hi" ${lang() === "hi" ? "selected" : ""}>हिन्दी</option><option value="kn" lang="kn" ${lang() === "kn" ? "selected" : ""}>ಕನ್ನಡ</option></select></label></div>
        <label class="chk"><input type="checkbox" name="bpl"> ${tr("rti.bpl", "I have a BPL (Below Poverty Line) card: no fee (Section 7(5))")}</label>
        <details><summary>${tr("rti.you", "Your name and address (optional: you can also write them by hand)")}</summary>
          <label>${tr("rti.name", "Name")}<input name="name" type="text" autocomplete="off"></label><label>${tr("rti.addr", "Address for the reply")}<textarea name="addr" rows="2" autocomplete="off"></textarea></label></details>
      </form>
      <h3>${tr("rti.preview", "Your application")}</h3><pre id="rtiout" class="letter" tabindex="0" aria-live="polite"></pre>
      <div class="actrow"><button type="button" class="btn" id="rticopy">📋 ${tr("rti.copy", "Copy")}</button><button type="button" class="btn" id="rtiprint">🖨 ${tr("rti.print", "Print")}</button><button type="button" class="btn" id="rtidl">⬇ ${tr("rti.download", "Download")}</button></div>
      <div id="rtiguide"></div>`;
    A.showModal(html);
    const f = $("#rtiform"); const upd = () => renderRTI(f, d);
    f.addEventListener("input", upd); f.addEventListener("change", upd); upd();
    $("#rticopy").onclick = async () => { const t = $("#rtiout").textContent; try { await navigator.clipboard.writeText(t); toast(tr("rti.copied", "Copied")); } catch (e) { const r = document.createRange(); r.selectNodeContents($("#rtiout")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast(tr("rti.selected", "Text selected: copy it with your device's copy command")); } };
    $("#rtiprint").onclick = () => printLetter($("#rtiout").textContent);
    // VL-5: save the letter as a UTF-8 .txt file, built in the browser only (nothing is uploaded). The BOM helps older editors show Kannada/Hindi correctly.
    $("#rtidl").onclick = () => {
      const t = $("#rtiout").textContent; const blob = new Blob(["\ufeff", t], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = "rti-application.txt"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000); toast(tr("rti.downloaded", "Downloaded"));
    };
    getJSON("data/act.json").then(act => { RTIACT = act; upd(); }).catch(() => { });
  }
  let RTIACT = null;
  function renderRTI(f, d) {
    const v = n => (f.elements[n].value || "").trim(), hi = v("ll") === "hi", kn = v("ll") === "kn", off = OFFICES.find(o => o[0] === v("office")) || OFFICES[0];
    const qs = v("q").split(/\n+/).map(s => s.trim()).filter(Boolean);
    const blank = "____________________";
    const fmtEn = { copies: "certified photocopies", soft: "a soft copy (email or CD)", inspect: "inspection of the records, followed by copies of the pages I select" }[v("fmt")];
    const fmtKn = { copies: "ಪ್ರಮಾಣೀಕೃತ ಛಾಯಾಪ್ರತಿಗಳ", soft: "ಸಾಫ್ಟ್ ಪ್ರತಿಯ (ಇಮೇಲ್ ಅಥವಾ ಸಿಡಿ)", inspect: "ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ಮತ್ತು ನಾನು ಆಯ್ಕೆ ಮಾಡುವ ಪುಟಗಳ ಪ್ರತಿಗಳ" }[v("fmt")];
    const fmtHi = { copies: "प्रमाणित फोटोकॉपी", soft: "सॉफ्ट कॉपी (ईमेल या सीडी)", inspect: "अभिलेखों का निरीक्षण और चुने गए पृष्ठों की प्रतियाँ" }[v("fmt")];
    const central = off[0] === "central", bpl = f.elements.bpl.checked;
    const L = kn ? [
      "ಇವರಿಗೆ,", "ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ (PIO),", off[3] + ",", (v("offname") || blank) + ".", "",
      `ವಿಷಯ: ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಕಲಂ 6(1) ರ ಅಡಿಯಲ್ಲಿ ಮಾಹಿತಿಗಾಗಿ ಅರ್ಜಿ${v("subject") ? " — " + v("subject") : ""}`, "", "ಮಾನ್ಯರೇ,", "",
      "ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಕಲಂ 6(1) ರ ಅಡಿಯಲ್ಲಿ, ದಯವಿಟ್ಟು ಈ ಕೆಳಗಿನ ಮಾಹಿತಿಯನ್ನು ನೀಡಬೇಕಾಗಿ ಕೋರುತ್ತೇನೆ:", "",
      ...(qs.length ? qs.map((q, i) => `${i + 1}. ${q}`) : ["1. " + blank]), "",
      v("period") ? `ಅವಧಿ: ${v("period")}` : "", `ಈ ಮಾಹಿತಿಯನ್ನು ನಾನು ${fmtKn} ರೂಪದಲ್ಲಿ ಪಡೆಯಲು ಬಯಸುತ್ತೇನೆ.`,
      bpl ? "ನಾನು ಬಡತನ ರೇಖೆಗಿಂತ ಕೆಳಗಿನ (BPL) ಕುಟುಂಬಕ್ಕೆ ಸೇರಿದವನು/ಸೇರಿದವಳು. ನನ್ನ BPL ಕಾರ್ಡ್‌ನ ಪ್ರತಿಯನ್ನು ಲಗತ್ತಿಸಿದ್ದೇನೆ; ಆದ್ದರಿಂದ ಕಲಂ 7(5) ರ ಅಡಿಯಲ್ಲಿ ಯಾವುದೇ ಶುಲ್ಕ ಪಾವತಿಸಬೇಕಾಗಿಲ್ಲ." : `ಅರ್ಜಿ ಶುಲ್ಕ ₹10${central ? "" : " (ಅಥವಾ ರಾಜ್ಯದ RTI ನಿಯಮಗಳ ಪ್ರಕಾರ)"} ಅನ್ನು ______ ಮೂಲಕ ಪಾವತಿಸಿದ್ದೇನೆ (ವಿವರ: ${blank}).`,
      "ಈ ಮಾಹಿತಿಯು ಬೇರೆ ಯಾವುದೇ ಸಾರ್ವಜನಿಕ ಪ್ರಾಧಿಕಾರದ ಬಳಿ ಇದ್ದರೆ, ದಯವಿಟ್ಟು ಕಲಂ 6(3) ರ ಅಡಿಯಲ್ಲಿ ಈ ಅರ್ಜಿಯನ್ನು ಅಲ್ಲಿಗೆ ವರ್ಗಾಯಿಸಿ ನನಗೆ ತಿಳಿಸಿ.", "ನಾನು ಭಾರತದ ನಾಗರಿಕ.", "",
      `ಹೆಸರು: ${v("name") || blank}`, `ಉತ್ತರಕ್ಕಾಗಿ ವಿಳಾಸ: ${v("addr").replace(/\n/g, ", ") || blank}`, `ದೂರವಾಣಿ / ಇಮೇಲ್ (ಐಚ್ಛಿಕ): ${blank}`, `ದಿನಾಂಕ: ${today()}`, `ಸ್ಥಳ: ${blank}`, `ಸಹಿ: ${blank}`
    ] : hi ? [
      "सेवा में,", "लोक सूचना अधिकारी (PIO),", off[2] + ",", (v("offname") || blank) + "।", "",
      `विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत सूचना हेतु आवेदन${v("subject") ? " — " + v("subject") : ""}`, "", "महोदय / महोदया,", "",
      "सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत कृपया निम्नलिखित सूचना प्रदान करें:", "",
      ...(qs.length ? qs.map((q, i) => `${i + 1}. ${q}`) : ["1. " + blank]), "",
      v("period") ? `अवधि: ${v("period")}` : "", `मैं यह सूचना ${fmtHi} के रूप में प्राप्त करना चाहता/चाहती हूँ।`,
      bpl ? "मैं गरीबी रेखा से नीचे (BPL) परिवार से हूँ; BPL कार्ड की प्रति संलग्न है, इसलिए धारा 7(5) के अंतर्गत कोई शुल्क देय नहीं है।" : `आवेदन शुल्क ₹10${central ? "" : " (या राज्य के नियमों के अनुसार)"} ______ द्वारा जमा किया गया है (विवरण: ${blank})।`,
      "यदि यह सूचना किसी अन्य लोक प्राधिकरण के पास है, तो कृपया धारा 6(3) के अंतर्गत आवेदन वहाँ स्थानांतरित कर मुझे सूचित करें।", "मैं भारत का नागरिक हूँ।", "",
      `नाम: ${v("name") || blank}`, `पता: ${v("addr").replace(/\n/g, ", ") || blank}`, `फ़ोन / ईमेल (वैकल्पिक): ${blank}`, `दिनांक: ${today()}`, `स्थान: ${blank}`, `हस्ताक्षर: ${blank}`
    ] : [
      "To,", "The Public Information Officer (PIO),", off[1] + ",", (v("offname") || blank) + ".", "",
      `Subject: Application for information under Section 6(1) of the Right to Information Act, 2005${v("subject") ? " — " + v("subject") : ""}`, "", "Sir / Madam,", "",
      "Under Section 6(1) of the Right to Information Act, 2005, please provide the following information:", "",
      ...(qs.length ? qs.map((q, i) => `${i + 1}. ${q}`) : ["1. " + blank]), "",
      v("period") ? `Period: ${v("period")}` : "", `I would like to receive this information as ${fmtEn}.`,
      bpl ? "I belong to a Below Poverty Line (BPL) family. A copy of my BPL card is enclosed, so no fee is payable under Section 7(5)." : `I have paid the application fee of Rs 10${central ? "" : " (or as set by the State's RTI rules)"} by ______ (details: ${blank}).`,
      "If any of this information is held by another public authority, please transfer this application under Section 6(3) and inform me.", "I am a citizen of India.", "",
      `Name: ${v("name") || blank}`, `Address for reply: ${v("addr").replace(/\n/g, ", ") || blank}`, `Phone / email (optional): ${blank}`, `Date: ${today()}`, `Place: ${blank}`, `Signature: ${blank}`];
    $("#rtiout").textContent = L.filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n");
    const st = d ? d.st : null, sp = RTIACT && st && RTIACT.rti[st];
    $("#rtiguide").innerHTML = `<h3>${tr("rti.how", "How to send it")}</h3><ul class="guide">
      ${central ? `<li>${tr("rti.g.central", "Central Government offices: apply online at")} ${ext("https://rtionline.gov.in/", "rtionline.gov.in")} ${tr("rti.g.central2", "(fee ₹10 paid online), or post this letter with a ₹10 Indian Postal Order / demand draft.")}</li>`
        : `<li>${tr("rti.g.post", "Send it by Speed Post or registered post, or hand it in, to the PIO at the office above. Keep a copy and the receipt.")}</li>
           ${sp ? `<li>${esc(sname(st))} ${tr("rti.g.stonline", "also accepts RTI applications online:")} ${ext(sp, esc(sp.replace(/^https?:\/\//, "").replace(/\/$/, "")))}</li>` : ""}
           <li>${tr("rti.g.notcentral", "rtionline.gov.in is only for Central Government offices, not for State or district offices.")}</li>`}
      <li>${tr("rti.g.fee", "Fee: ₹10 for Central Government offices (RTI Rules, 2012). For State and district offices the State's RTI rules set the fee and how to pay; it is ₹10 in most States, but check. Courts have their own RTI rules. BPL card holders pay no fee (Section 7(5)).")}</li>
      <li>${tr("rti.g.time", "The PIO must reply within 30 days, or 48 hours if it concerns someone's life or liberty (Section 7(1)).")}</li>
      <li>${tr("rti.g.appeal", "No reply, or not satisfied? File a first appeal with the First Appellate Authority of the same office within 30 days (Section 19(1)). After that, a second appeal goes to the State Information Commission (Central Information Commission for Central offices) within 90 days (Section 19(3)).")}</li>
      <li>${tr("rti.g.noreason", "You don't have to give a reason for asking (Section 6(2)).")}</li></ul>
      <p class="meta">${tr("rti.src", "Based on the Right to Information Act, 2005 and the RTI Rules, 2012 (Department of Personnel & Training).")} ${ext("https://rti.gov.in/", "rti.gov.in")} · ${tr("rti.notlegal", "This is not legal advice.")}</p>`;
  }
  function printLetter(t) {
    const w = window.open("", "_blank"); if (!w) { window.print(); return; }
    w.document.write(`<!doctype html><meta charset="utf-8"><title>RTI application</title><style>body{font:15px/1.6 "Noto Sans","Noto Sans Devanagari",serif;margin:2cm;white-space:pre-wrap}</style><body></body>`);
    w.document.body.textContent = t; w.document.close(); w.focus(); setTimeout(() => w.print(), 200);
  }

  // ================= Scheme finder =================
  const AGE = [["u18", [10, 17], "Under 18"], ["18-25", [18, 25], "18–25"], ["26-40", [26, 40], "26–40"], ["41-59", [41, 59], "41–59"], ["60-69", [60, 69], "60–69"], ["70+", [70, 120], "70 or more"]];
  const OCC = [["farmer", "Farmer"], ["student", "Student"], ["worker", "Daily-wage or unorganised worker"], ["business", "Small business owner"], ["artisan", "Artisan or craftsperson"], ["vendor", "Street vendor"],
    ["homemaker", "Homemaker"], ["jobseeker", "Looking for work"], ["salaried", "Salaried job"], ["retired", "Retired"], ["other", "Other"]];
  const INC = [["lt1", "Up to ₹1 lakh"], ["1-2.5", "₹1–2.5 lakh"], ["2.5-8", "₹2.5–8 lakh"], ["gt8", "More than ₹8 lakh"], ["dk", "Don't know"]];
  function openSchemes(st) {
    const sts = Object.keys(ST).map(Number).sort((a, b) => sname(a).localeCompare(sname(b)));
    A.showModal(`<h2 id="modal-title">🎯 ${tr("sch.h", "Schemes you may be eligible for")}</h2>${NOTICE()}
      <div class="caut big">⚠ ${tr("sch.caution", "Check official eligibility; may be outdated. This list is a short guide, not a decision: the official page decides.")}</div>${PRIV()}
      <form id="schform" class="v4form grid" onsubmit="return false">
        <label>${tr("sch.state", "State / UT")}<select name="st"><option value="">${tr("sch.any", "Not chosen")}</option>${sts.map(c => `<option value="${c}" ${c === +st ? "selected" : ""}>${esc(sname(c))}</option>`).join("")}</select></label>
        <label>${tr("sch.age", "Age")}<select name="age"><option value="">${tr("sch.any", "Not chosen")}</option>${AGE.map(([k, , l]) => `<option value="${k}">${tr("age." + k, l)}</option>`).join("")}</select></label>
        <label>${tr("sch.gender", "Gender")}<select name="g"><option value="">${tr("sch.any", "Not chosen")}</option><option value="f">${tr("g.f", "Woman")}</option><option value="m">${tr("g.m", "Man")}</option><option value="o">${tr("g.o", "Other / prefer not to say")}</option></select></label>
        <label>${tr("sch.occ", "Work")}<select name="occ"><option value="">${tr("sch.any", "Not chosen")}</option>${OCC.map(([k, l]) => `<option value="${k}">${tr("occ." + k, l)}</option>`).join("")}</select></label>
        <label>${tr("sch.inc", "Family income a year")}<select name="inc"><option value="">${tr("sch.any", "Not chosen")}</option>${INC.map(([k, l]) => `<option value="${k}">${tr("inc." + k, l)}</option>`).join("")}</select></label>
        <label>${tr("sch.area", "Where you live")}<select name="area"><option value="">${tr("sch.any", "Not chosen")}</option><option value="rural">${tr("area.rural", "Village")}</option><option value="urban">${tr("area.urban", "Town or city")}</option></select></label>
      </form><p class="meta">${tr("sch.nocaste", "We never ask about caste or religion. Schemes that depend on them are not listed here; myScheme lists every scheme.")}</p>
      <div id="schout" aria-live="polite"></div>`);
    const f = $("#schform"), run = () => getJSON("data/schemes.json").then(j => renderSchemes(f, j)).catch(() => { $("#schout").innerHTML = `<div class="dbox">${tr("err.load", "Could not load. Check your connection and try again.")}</div>`; });
    f.addEventListener("change", run); run();
  }
  function matchScheme(s, q) {
    if (s.st && !(q.st && s.st.includes(+q.st))) return false;
    if (q.age) { const [lo, hi] = AGE.find(a => a[0] === q.age)[1]; if (hi < s.age[0] || lo > s.age[1]) return false; }
    if (s.g === "f" && q.g === "m") return false;
    if (q.occ && !s.occ.includes("any") && !s.occ.includes(q.occ)) return false;
    if (q.inc && q.inc !== "dk") { if (s.inc === "low" && (q.inc === "2.5-8" || q.inc === "gt8")) return false; if (s.inc === "mid" && q.inc === "gt8") return false; }
    if (q.area && s.area !== "any" && s.area !== q.area) return false;
    return true;
  }
  function renderSchemes(f, j) {
    const q = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v]));
    const hits = j.s.filter(s => matchScheme(s, q)), stateHits = hits.filter(s => s.lvl === "state"), cen = hits.filter(s => s.lvl !== "state");
    const EN = lang() === "en" ? "" : ' lang="en"';
    const item = s => `<li class="sch"><b${EN}>${esc(s.n)}</b>${lang() === "hi" && s.hi ? ` <span class="hi" lang="hi">${esc(s.hi)}</span>` : ""}${s.note ? ` <span class="badge">${tr("sch.note." + s.id, esc(s.note))}</span>` : ""}<br><small${EN}>${esc(s.by)}</small>
      <p${EN}>${esc(s.what)}</p><p><small><b>${tr("sch.who", "Who:")}</b> <span${EN}>${esc(s.who)}</span></small></p><p><small><b>${tr("sch.where", "Where to apply:")}</b> <span${EN}>${esc(s.apply)}</span></small></p>
      <p class="links2">${ext(s.url, tr("sch.official", "Official page"))}${s.ms ? " · " + ext(s.ms, "myScheme") : ""}${window.CIVV41 ? ` · <a class="rep repsm" href="${esc(window.CIVV41.reportURL({ where: "Scheme finder", section: "Scheme: " + s.n, page: "https://map.voiceless.in/#schemes" }))}" target="_blank" rel="noopener" aria-label="${esc(tr("rep.card", "Report") + ": " + s.n + ". " + tr("rep.note", "Opens GitHub in a new tab. You need a free GitHub account, and your report is public: please don't include personal details."))}"><span aria-hidden="true">⚑</span> ${tr("rep.card", "Report")}</a>` : ""}</p></li>`;
    const none = !Object.values(q).some(Boolean);
    $("#schout").innerHTML = `<p><b>${hits.length}</b> ${tr("sch.found", "schemes match")}${none ? " " + tr("sch.all", "(answer the questions above to narrow the list)") : ""}.</p>
      ${stateHits.length ? `<h3>${tr("sch.statehead", "From your State")}</h3><ul class="schl">${stateHits.map(item).join("")}</ul>` : ""}
      ${q.st && !j.s.some(s => s.st && s.st.includes(+q.st)) ? `<p class="meta">${tr("sch.nostate", "No State schemes from this State are in our short list yet. Search myScheme for them:")} ${ext(j.meta.more, "myscheme.gov.in")}</p>` : ""}
      <h3>${tr("sch.cenhead", "Central Government schemes")}</h3><ul class="schl">${cen.map(item).join("") || `<li>${tr("sch.none", "None in our short list. Try myScheme.")}</li>`}</ul>
      ${window.CIVV41 ? `<p class="repbar"><a class="rep btn" href="${esc(window.CIVV41.reportURL({ where: "Scheme finder", section: "Scheme finder (general)", page: "https://map.voiceless.in/#schemes" }))}" target="_blank" rel="noopener"><span aria-hidden="true">⚑</span> ${tr("rep.btn", "Report a mistake")}</a> <small>${tr("rep.note", "Opens GitHub in a new tab. You need a free GitHub account, and your report is public: please don't include personal details.")}</small></p>` : ""}
      <p class="meta">${tr("sch.more", "Many more schemes, with an eligibility checker:")} ${ext(j.meta.more, "myScheme (Government of India)")}. ${tr("sch.checked", "List checked")} ${esc(j.meta.checked.split("-").reverse().join("."))}. ${tr("sch.src", "Sources: each scheme's official website and myScheme.")}</p>`;
  }

  // ================= Compare districts =================
  let CMP = [];
  const ROWS = [
    ["g", "People"], ["pop", "Population (2011)", "Census 2011", d => d.pop, v => A.people(v)], ["lit", "Literacy, age 7+ (2011)", "Census 2011", d => d.lit_rate, v => v.toFixed(1) + "%"],
    ["g", "Basic services"], ["tap", "Rural homes with a tap connection", "Jal Jeevan Mission, 2026", d => d.jjm ? d.jjm.pct : null, v => v.toFixed(1) + "%"],
    ["n:elec", null], ["n:water", null], ["n:hhbank", null], ["n:ins", null], ["bank", "Bank branches per lakh people", "RBI DBIE, Dec 2026", null, v => v.toFixed(1)],
    ["g", "Health"], ["n:inst", null], ["n:vacc", null], ["n:stunt", null, "lower is better"],
    ["g", "Women and schooling"], ["n:fsch", null], ["n:w10", null], ["n:wnet", null], ["n:wbank", null],
    ["g", "Work and income"], ["wpr", "Adults in work, per 100 aged 15+", "PLFS 2025 (MoSPI)", d => d.plfs && d.plfs.status === "estimate" ? d.plfs.wpr : null, v => v.toFixed(1)],
    ["ur", "Unemployment rate", "PLFS 2025 (MoSPI)", d => d.plfs && d.plfs.status === "estimate" ? d.plfs.ur : null, v => v.toFixed(1) + "%"],
    ["gold", "GDP per person", "State DES (district) or MoSPI (State)", d => d.gddp && d.gddp.pc != null ? d.gddp.pc : null, v => "₹" + Math.round(v).toLocaleString("en-IN")],
    ["g", "This season"], ["rain", "Rain since 1 Oct vs normal", "IMD", null, v => (v > 0 ? "+" : "") + v + "%"],
    ["g", "Programmes"], ["adp", "NITI Aayog Aspirational District", "NITI Aayog list of 112", null, null],
  ];
  function openCompare(codes) {
    CMP = (codes || []).filter(c => DIST[c]).slice(0, 3);
    A.showModal(`<h2 id="modal-title">⚖ ${tr("cmp.h", "Compare districts")}</h2>${NOTICE()}
      <p class="hint">${tr("cmp.intro", "Pick up to 3 districts. Each row shows the official figure, its year and source. This is not a ranking: districts differ in size, terrain and history.")}</p>
      <div class="cmpchips" id="cmpchips"></div>
      <div class="cmpadd"><label for="cmpq" class="sr">${tr("cmp.add", "Add a district")}</label><input id="cmpq" type="search" autocomplete="off" placeholder="${tr("cmp.add.ph", "Add a district, e.g. Nagpur")}"><div id="cmpres"></div></div>
      <div id="cmpout" aria-live="polite"></div>
      <div class="actrow"><button type="button" class="btn" id="cmplink">🔗 ${tr("cmp.link", "Copy link to this comparison")}</button></div>`);
    const q = $("#cmpq"), R = $("#cmpres");
    q.addEventListener("input", () => { const l = A.search(q.value).filter(e => !CMP.includes(e.code)).slice(0, 8);
      R.innerHTML = l.map(e => `<button type="button" data-add="${e.code}">${e.label} <small>· ${esc(sname(e.st))}</small></button>`).join(""); R.classList.toggle("open", l.length > 0); });
    q.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const b = R.querySelector("[data-add]"); if (b) b.click(); });
    R.addEventListener("click", e => { const b = e.target.closest("[data-add]"); if (!b) return; if (CMP.length >= 3) CMP.shift(); CMP.push(+b.dataset.add); q.value = ""; R.innerHTML = ""; R.classList.remove("open"); drawCompare(); });
    $("#cmpchips").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (!b) return; CMP = CMP.filter(c => c !== +b.dataset.rm); drawCompare(); });
    $("#cmplink").onclick = async () => { const u = location.origin + location.pathname + "#compare=" + CMP.join(","); try { await navigator.clipboard.writeText(u); toast(tr("rti.copied", "Copied")); } catch (e) { window.prompt("Copy this link:", u); } };
    drawCompare();
  }
  function drawCompare() {
    $("#cmpchips").innerHTML = CMP.map(c => `<span class="chip">${esc(DIST[c].name)} <small>${esc(sname(DIST[c].st))}</small> <button type="button" data-rm="${c}" aria-label="${tr("cmp.rm", "Remove")} ${esc(DIST[c].name)}">✕</button></span>`).join("") || `<span class="meta">${tr("cmp.none", "No district chosen yet.")}</span>`;
    try { history.replaceState(null, "", CMP.length ? "#compare=" + CMP.join(",") : location.pathname); } catch (e) { }
    if (!CMP.length) { $("#cmpout").innerHTML = ""; return; }
    $("#cmpout").innerHTML = `<p class="hint">${tr("cmp.loading", "Loading…")}</p>`;
    const sts = [...new Set(CMP.map(c => DIST[c].st))];
    Promise.all([getJSON("data/scorecard.json"), ...sts.map(s => A.loadContact(s).catch(() => null))]).then(([sc, ...cts]) => {
      const CT = {}; sts.forEach((s, i) => CT[s] = cts[i]);
      const L = sc.meta.labels; let h = `<div class="cmpwrap" tabindex="0" role="region" aria-label="${esc(tr("cmp.h", "Compare districts"))}"><table class="cmp"><thead><tr><th scope="col">${tr("cmp.ind", "Indicator")}</th>${CMP.map(c => `<th scope="col">${esc(DIST[c].name)}<br><small>${esc(sname(DIST[c].st))}</small></th>`).join("")}<th scope="col" class="s">${tr("cmp.src", "Source, year")}</th></tr></thead><tbody>`;
      ROWS.forEach(r => {
        if (r[0] === "g") { h += `<tr class="grp"><th colspan="${CMP.length + 2}">${tr("cmp.g." + r[1], r[1])}</th></tr>`; return; }
        let label, src, cells;
        if (r[0].startsWith("n:")) {
          const k = r[0].slice(2); label = tr("nf." + k, L[k].replace(/ \(%\)$/, "")) + (r[2] ? ` <small>(${tr("cmp.lower", r[2])})</small>` : ""); src = tr("cmp.nfsrc", "NFHS-6, 2023-24 (MoHFW / IIPS, provisional). Small figure: NFHS-5, 2019-21");
          cells = CMP.map(c => { const x = (sc.d[c] || {})[k]; if (!x || x[0] == null) return `<td class="na">–</td>`;
            return `<td><b>${x[2] ? "(" + x[0].toFixed(1) + ")" : x[0].toFixed(1)}%</b>${x[1] != null ? `<br><small>${x[1].toFixed(1)}%</small>` : ""}${(sc.d[c] || {}).how === "p" ? `<br><small class="warn" title="${esc(sc.d[c].pn)}">${tr("cmp.parent", "parent district")}</small>` : ""}</td>`; });
        } else if (r[0] === "bank") { label = tr("cmp.bank", r[1]); src = r[2];
          cells = CMP.map(c => { const b = ((CT[DIST[c].st] || { d: {} }).d[c] || {}).bk; return b && b.pl != null && !b.old ? `<td><b>${b.pl.toFixed(1)}</b><br><small>${A.IN(b.n)} ${tr("cmp.branches", "branches")}</small></td>` : `<td class="na">–</td>`; });
        } else if (r[0] === "rain") { label = tr("cmp.rain", r[1]); src = r[2];
          cells = CMP.map(c => { const x = ((CT[DIST[c].st] || { d: {} }).d[c] || {}).r; return x && x.d != null ? `<td><b>${x.d > 0 ? "+" : ""}${x.d}%</b></td>` : `<td class="na">–</td>`; });
          const m = (CT[DIST[CMP[0]].st] || {}).meta; if (m && m.rain_period) src += ", " + esc(m.rain_period);
        } else if (r[0] === "adp") { label = tr("cmp.adp", r[1]); src = r[2];
          cells = CMP.map(c => (sc.d[c] || {}).adp ? `<td><b>${tr("cmp.yes", "Yes")}</b></td>` : `<td>${tr("cmp.no", "No")}</td>`);
        } else { label = tr("cmp." + r[0], r[1]); src = r[2];
          cells = CMP.map(c => { const v = r[3](DIST[c]); return v == null ? `<td class="na">–</td>` : `<td><b>${r[4](v)}</b></td>`; }); }
        h += `<tr><th scope="row">${label}</th>${cells.join("")}<td class="s">${src}</td></tr>`;
      });
      h += `</tbody></table></div><p class="meta">${tr("cmp.notes", "– = not available. Brackets around an NFHS value: based on 25–49 cases (NFHS caution). 'Parent district': value of the older district it was carved from. GDP per person is shown only where the State publishes district GDP. Population and literacy are Census 2011.")}</p>
        <p class="meta">${tr("cmp.srcs", "Sources:")} ${ext(sc.meta.nfhs.url, "NFHS-6 district fact sheets (MoHFW / IIPS)")} · ${ext(sc.meta.adp.pdf, "NITI Aayog, List of 112 Aspirational Districts")} · ${ext("https://ejalshakti.gov.in/jjmreport/JJMIndia.aspx", "Jal Jeevan Mission")} · ${ext("https://data.rbi.org.in/#/banking-outlet", "RBI DBIE")} · ${ext("https://mausam.imd.gov.in/", "IMD")} · ${tr("cmp.srcs2", "full list under Sources")}</p>`;
      $("#cmpout").innerHTML = h;
    }).catch(() => { $("#cmpout").innerHTML = `<div class="dbox">${tr("err.load", "Could not load. Check your connection and try again.")}</div>`; });
  }

  // deep links: #compare=1,2,3  #schemes  #rti=<code>
  function route() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.has("compare")) openCompare(p.get("compare").split(",").map(Number));
    else if (p.has("schemes")) openSchemes(p.get("schemes") || null);
    else if (p.has("rti") && DIST[p.get("rti")]) openRTI(+p.get("rti"));
  }
  window.addEventListener("hashchange", route); route();
  // when a v4 dialog closes, drop its #compare / #schemes / #rti from the address bar
  new MutationObserver(() => { if ($("#modal").classList.contains("hidden") && /(^|[#&])(compare|schemes|rti)=?/.test(location.hash)) { const s = A.state().sel; try { history.replaceState(null, "", s ? "#district=" + s : location.pathname); } catch (e) { } } })
    .observe($("#modal"), { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("civ:lang", () => { stopSpeak(); });
  window.CIVV4 = { openRTI, openSchemes, openCompare, matchScheme };
})();
