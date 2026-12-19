/* My District v4: interface languages. English is built in; other languages load from i18n/<code>.json only when chosen.
   The choice is kept in this browser (localStorage "lang") so the page opens in it next time. Nothing is sent anywhere.
   Translations are AI-assisted and need review by native speakers. Source notes and figure captions stay in English. */
(function () {
  "use strict";
  const LANGS = [["en", "English", "en-IN"], ["hi", "हिन्दी", "hi-IN"], ["kn", "ಕನ್ನಡ", "kn-IN"], ["bn", "বাংলা", "bn-IN"], ["mr", "मराठी", "mr-IN"], ["ta", "தமிழ்", "ta-IN"], ["te", "తెలుగు", "te-IN"]];
  let dict = {}, lang = "en";
  const ok = c => LANGS.some(l => l[0] === c);
  function T(k, fb) { return (lang !== "en" && dict[k]) || fb; }
  function apply(root) {
    (root || document).querySelectorAll("[data-i18n]").forEach(el => {
      if (!el.dataset.en) el.dataset.en = el.innerHTML;
      el.innerHTML = T(el.dataset.i18n, el.dataset.en);
    });
    (root || document).querySelectorAll("[data-i18n-ph]").forEach(el => {
      if (!el.dataset.enph) el.dataset.enph = el.placeholder;
      el.placeholder = T(el.dataset.i18nPh, el.dataset.enph);
    });
    (root || document).querySelectorAll("[data-i18n-al]").forEach(el => {
      if (!el.dataset.enal) el.dataset.enal = el.getAttribute("aria-label") || "";
      el.setAttribute("aria-label", T(el.dataset.i18nAl, el.dataset.enal));
    });
    document.documentElement.lang = lang;
  }
  async function set(c, quiet) {
    if (!ok(c)) c = "en";
    if (c === "en") dict = {};
    else { try { const r = await fetch(`i18n/${c}.json`); if (!r.ok) throw new Error(r.status); dict = await r.json(); } catch (e) { dict = {}; c = "en"; } }
    lang = c; try { localStorage.setItem("lang", c); } catch (e) { }
    apply(); if (!quiet || c !== "en") document.dispatchEvent(new CustomEvent("civ:lang", { detail: { lang: c } }));
    const s = document.getElementById("lang"); if (s) s.value = c;
  }
  let start = "en";
  try { const q = new URLSearchParams(location.search).get("lang") || new URLSearchParams(location.hash.slice(1)).get("lang") || localStorage.getItem("lang"); if (q && ok(q)) start = q; } catch (e) { }
  window.CIVI18N = { T, set, apply, langs: LANGS, get lang() { return lang; }, speechLang: () => (LANGS.find(l => l[0] === lang) || LANGS[0])[2] };
  const go = () => { const s = document.getElementById("lang"); if (s) { s.innerHTML = LANGS.map(([c, n]) => `<option value="${c}" lang="${c}">${n}</option>`).join(""); s.value = start; s.onchange = () => set(s.value); } if (start !== "en") set(start, true); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
