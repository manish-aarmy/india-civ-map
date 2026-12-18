/* My District: India map v4. Static app. AI-built and AI-developed: mistakes are possible. Not an official Government of India product.
   Data: data/core.js (window.CIV), data/geo.json (Survey of India district outlines), data/hexes.js (Civ view tiles, loaded on demand). */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  function fail(msg) {
    const e = $("#err"); e.hidden = false;
    e.innerHTML = `<b>Sorry, the map data could not load.</b> ${msg} <button type="button" id="reload">Reload</button>`;
    $("#reload").onclick = () => location.reload(); const l = $("#loading"); if (l) l.textContent = "";
  }
  if (!window.CIV || !window.CIV.districts) { fail("Check your internet connection and reload the page."); return; }
  const D = window.CIV, DIST = D.districts, ST = D.states, META = D.meta || {}, SRC = (D.sources && D.sources.used) || [], SKIP = (D.sources && D.sources.skipped) || [], NOP = D.no_polygon || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tr = (k, fb) => window.CIVI18N ? window.CIVI18N.T(k, fb) : fb; // v4: interface language (i18n.js); English fallback
  const curLang = () => window.CIVI18N ? window.CIVI18N.lang : "en";
  const pretty = n => String(n || "").replace(/ And /g, " and ");
  const sname = c => pretty((ST[c] || {}).name || "?");
  const IN = n => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 1 });
  const people = n => n == null ? "–" : n >= 1e7 ? (n / 1e7).toFixed(2).replace(/\.?0+$/, "") + " crore" : n >= 1e5 ? (n / 1e5).toFixed(1).replace(/\.0$/, "") + " lakh" : Math.round(n).toLocaleString("en-IN");
  const fmt = n => n == null ? '<span class="null">no data</span>' : Math.round(n).toLocaleString("en-IN");
  const pct = n => n == null ? '<span class="null">no data</span>' : n.toFixed(1) + "%";
  const isMobile = () => window.matchMedia("(max-width:800px)").matches;
  const toast = t => { const e = $("#toast"); e.textContent = t; e.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = "none", 2200); };
  const SEQ = { food: ["#2b3a22", "#3f6b2e", "#5f9a3a", "#8cc24a", "#c3e06a", "#f0f59a"], prod: ["#2e2620", "#5a3d22", "#8a5a2b", "#b97a32", "#e09f42", "#ffd27a"],
    sci: ["#1d2533", "#21406e", "#2b62a8", "#3d8bd8", "#6fb6f0", "#b9e2ff"], cult: ["#251f2e", "#4a2f63", "#71408f", "#9a55b8", "#c77fd8", "#f0b8f5"],
    gold: ["#2a2a2a", "#5b4a17", "#8a6d1c", "#b98f22", "#e0b24a", "#ffe08a"], pop: ["#22252b", "#4b3b5e", "#7a4b78", "#b0587a", "#e07a68", "#ffc37a"],
    work: ["#1f2a2a", "#1f4a48", "#22706a", "#2f978a", "#5cc0a8", "#a6ecd2"], amen: ["#2a2630", "#4a3a68", "#6a56a0", "#8b79c8", "#b5a6e8", "#e0d8ff"], unemp: ["#2a2222", "#5a2a2a", "#8a3433", "#b8463d", "#e06a4f", "#ffa27a"] };
  const NODATA = "#59606b";
  const stColors = {}; Object.keys(ST).forEach((c, i) => stColors[c] = `hsl(${(i * 137.5) % 360} 38% 46%)`);

  // ---------------- indicators (one card each) ----------------
  const nf = (d, k) => d.nfhs && d.nfhs.status === "estimate" ? d.nfhs[k] : null;
  const pl = (d, k) => d.plfs && d.plfs.status === "estimate" ? d.plfs[k] : null;
  const upag = d => d.crops && d.crops.src === "upag_2024_25";
  const goldv = d => d.gddp && d.gddp.pc != null ? { v: d.gddp.pc, lvl: "district", comp: !d.gddp.pc_how } : (() => { const p = ((ST[d.st] || {}).gsdp || {})["Per Capita GSDP (Rs.)"]; return p ? { v: p.value, lvl: "state", year: p.year } : null; })();
  const C11 = "Census 2011 (ORGI)";
  const IND = {
    pop: { en: "Population", hi: "जनसंख्या", get: d => d.pop, show: d => people(d.pop), unit: "people", year: "2011", older: true,
      src: d => d.geom === "village_list" ? "Census 2011, villages listed in Ladakh S.O. 180" : "Census 2011 (ORGI), re-aggregated to today's district boundary",
      note: d => d.pop_orgi ? `Census 2011 counted ${people(d.pop_orgi)} in the district of this name, whose boundary was different then.` : "" },
    density: { en: "People per km²", hi: "जनसंख्या घनत्व", get: d => d.density, show: d => IN(Math.round(d.density)), unit: "per km²", year: "2011", older: true, src: () => "Census 2011 ÷ Survey of India area" },
    lit: { en: "Literacy, age 7+", hi: "साक्षरता", get: d => d.lit_rate, show: d => d.lit_rate.toFixed(1) + "%", year: "2011", older: true, src: () => C11 + ", district rate" },
    elec: { en: "Homes with electricity", hi: "घरों में बिजली", get: d => nf(d, "electricity"), show: d => nf(d, "electricity").toFixed(1) + "%", unit: "of people", year: "2023-24", src: () => "NFHS-6 (MoHFW / IIPS), provisional",
      note: d => d.nfhs && d.nfhs.how === "parent" ? `Value of ${esc(d.nfhs.parent_name)}, the older district it was carved from.` : "", noRank: d => d.nfhs && d.nfhs.how === "parent" },
    water: { en: "Improved drinking water", hi: "पीने का साफ़ पानी", get: d => nf(d, "water"), show: d => nf(d, "water").toFixed(1) + "%", unit: "of people", year: "2023-24", src: () => "NFHS-6 (MoHFW / IIPS), provisional",
      note: d => d.nfhs && d.nfhs.how === "parent" ? `Value of ${esc(d.nfhs.parent_name)}, the older district it was carved from.` : "", noRank: d => d.nfhs && d.nfhs.how === "parent" },
    tap: { en: "Tap water at home (rural)", hi: "घर में नल का पानी", get: d => d.jjm ? d.jjm.pct : null, show: d => d.jjm.pct.toFixed(1) + "%", unit: "of rural homes", year: "2026",
      src: d => `Jal Jeevan Mission (Ministry of Jal Shakti), as reported, as on ${d.jjm ? d.jjm.as_on.replace(/\//g, ".") : ""}`, note: d => d.jjm ? `${IN(d.jjm.tap)} of ${IN(d.jjm.households)} rural households.` : "" },
    work: { en: "Adults in work", hi: "रोज़गार", get: d => pl(d, "wpr"), show: d => pl(d, "wpr").toFixed(1), unit: "per 100 aged 15+", year: "2025", src: () => "PLFS 2025 (MoSPI)",
      caution: d => d.plfs && d.plfs.wpr_rse40 ? "High sampling error (MoSPI's * mark): use with caution." : d.plfs && d.plfs.combined ? "MoSPI estimates this district together with others." : "" },
    unemp: { en: "Unemployment rate", hi: "बेरोज़गारी दर", get: d => pl(d, "ur"), show: d => pl(d, "ur").toFixed(1) + "%", unit: "aged 15+", year: "2025", src: () => "PLFS 2025 (MoSPI)", low: true,
      caution: d => d.plfs && d.plfs.ur_rse40 ? "High sampling error (MoSPI's * mark): use with caution." : "" },
    food: { en: "Rice + wheat grown", hi: "खेती: चावल + गेहूँ", get: d => upag(d) ? d.crops.food : null, show: d => IN(d.crops.food) + " lakh t", year: "2024-25", src: () => "DES / UPAg, MoA&FW",
      note: d => upag(d) ? [d.crops.rice_note, d.crops.wheat_note].filter(Boolean).map(esc).join(". ") : "",
      fallback: d => d.sown_ha != null ? { show: IN(Math.round(d.sown_ha)) + " ha sown", year: "2011", src: "Census 2011 land use (net sown area)", caution: "Older data: no 2024-25 rice or wheat figure for this district, so this shows 2011 farmland instead. Not comparable with production." } : null },
    irrig: { en: "Farmland irrigated", hi: "सिंचित खेती", get: d => d.irrig_share, show: d => d.irrig_share.toFixed(1) + "%", unit: "of sown area", year: "2011", older: true, src: () => "Census 2011 land use" },
    nonfarm: { en: "Workers outside farming", hi: "गैर-कृषि काम", get: d => d.nonfarm_share, show: d => d.nonfarm_share.toFixed(1) + "%", unit: "of main workers", year: "2011", older: true, src: () => C11 },
    gold: { en: "Income: GDP per person", hi: "आय: प्रति व्यक्ति", get: d => { const g = goldv(d); return g && g.lvl === "district" && g.comp ? g.v : null; },
      show: d => "₹" + Math.round(goldv(d).v).toLocaleString("en-IN"), year: d => d.gddp ? d.gddp.year : (goldv(d) || {}).year, src: d => d.gddp ? `${sname(d.st)} DES, ${d.gddp.est ? d.gddp.est.toLowerCase() : ""}, current prices` : "MoSPI, State GSDP per capita",
      caution: d => { const g = goldv(d); if (!g) return ""; if (g.lvl === "state") return `State figure: ${sname(d.st)} does not publish district GDP, so this is the whole State's figure.`; if (!g.comp) return "Computed from official district GDP and Census 2011 population; not comparable with other States."; return ""; },
      rankNote: "ranked only among districts with published 2024-25 district GDP" },
    air: { en: "Air-quality station", hi: "वायु गुणवत्ता केंद्र", special: true },
    asi: { en: "Protected monuments", hi: "संरक्षित स्मारक", get: d => d.asi, show: d => String(d.asi), unit: "ASI sites", year: "2024", src: () => "Archaeological Survey of India list" },
  };
  const CARD_ORDER = ["pop", "tap", "elec", "water", "work", "unemp", "food", "gold", "air", "lit", "irrig", "nonfarm", "density", "asi"];
  // ranks (1 = highest value)
  const rankCache = {};
  function ranks(id) {
    if (rankCache[id]) return rankCache[id];
    const I = IND[id], all = [];
    Object.values(DIST).forEach(d => { const v = I.get(d); if (v != null && !(I.noRank && I.noRank(d))) all.push([d.code, v, d.st]); });
    all.sort((a, b) => b[1] - a[1]);
    const india = {}, state = {}, stN = {};
    all.forEach((r, i) => { india[r[0]] = i + 1; });
    const bySt = {}; all.forEach(r => (bySt[r[2]] = bySt[r[2]] || []).push(r));
    Object.entries(bySt).forEach(([s, rs]) => { stN[s] = rs.length; rs.forEach((r, i) => state[r[0]] = i + 1); });
    return rankCache[id] = { india, state, n: all.length, stN };
  }
  function rankText(id, d) {
    const I = IND[id]; if (I.noRank && I.noRank(d)) return "Not ranked: borrowed value";
    const R = ranks(id); if (!R.india[d.code]) return "";
    const st = R.stN[d.st] > 1 ? `#${R.state[d.code]} of ${R.stN[d.st]} in ${sname(d.st)} · ` : "";
    return `${st}#${R.india[d.code]} of ${R.n} in India`;
  }
  function card(id, d) {
    const I = IND[id];
    const T = curLang() === "en" ? `<h3><span class="en">${I.en}</span><span class="hi" lang="hi">${I.hi}</span></h3>` : `<h3><span class="en">${tr("ind." + id, I.en)}</span><span class="hi" lang="en">${I.en}</span></h3>`;
    if (id === "air") {
      const a = d.air; if (!a) return `<article class="card na">${T}<div class="val">no outline to measure from</div></article>`;
      return `<article class="card">${T}<div class="val">${a.n_in ? a.n_in + " <small>station" + (a.n_in > 1 ? "s" : "") + " in district</small>" : "<small>No station in district</small>"}</div>
        <div class="rank">Nearest: ${esc(a.nearest)}, about ${a.km} km from the district centre</div>
        <div class="meta"><span class="badge">station list 07.12.2026</span> CPCB · <a href="https://airquality.cpcb.gov.in/AQI_India/" target="_blank" rel="noopener">live readings on CPCB</a></div></article>`;
    }
    const v = I.get(d), yr = typeof I.year === "function" ? I.year(d) : I.year;
    if (v == null && id === "gold") {
      const g = goldv(d);
      if (g) return `<article class="card">${T}<div class="val">${"₹" + Math.round(g.v).toLocaleString("en-IN")} <small>per person</small></div><div class="rank">${g.lvl === "district" ? rankText("gold", d) || "Not ranked nationally (different year or computed)" : "Not ranked: State figure"}</div>
        <div class="meta"><span class="badge${g.lvl === "state" ? " old" : ""}">${esc(yr || "")}${g.lvl === "state" ? " · State" : ""}</span> ${esc(I.src(d))}</div><div class="caut">⚠ ${esc(I.caution(d))}</div></article>`;
    }
    if (v == null && I.fallback) { const f = I.fallback(d); if (f) return `<article class="card">${T}<div class="val">${f.show}</div><div class="meta"><span class="badge old">${f.year} · older data</span> ${f.src}</div><div class="caut">⚠ ${f.caution}</div></article>`; }
    if (v == null) return `<article class="card na">${T}<div class="val">${naText(id, d)}</div></article>`;
    const caut = [I.older ? `Older data: ${yr} (Census 2011 is the latest completed census).` : "", I.caution ? I.caution(d) : ""].filter(Boolean);
    const note = I.note ? I.note(d) : "";
    return `<article class="card${I.older ? " older" : ""}">${T}<div class="val">${I.show(d)}${I.unit ? ` <small>${I.unit}</small>` : ""}</div>
      <div class="rank">${rankText(id, d)}</div>${note ? `<div class="meta">${note}</div>` : ""}
      <div class="meta"><span class="badge${I.older ? " old" : ""}">${esc(yr)}</span> ${esc(I.src(d))}</div>${caut.map(c => `<div class="caut">⚠ ${esc(c)}</div>`).join("")}</article>`;
  }
  function naText(id, d) {
    if (id === "tap") return "Not in the ministry's district list (fully urban, or missing from its report)";
    if (id === "elec" || id === "water") return { not_released: "Not released for Manipur in NFHS-6", boundaries_redrawn: "Not available: district boundaries were redrawn after the survey" }[(d.nfhs || {}).status] || "Not available: no NFHS-6 sheet for this district";
    if (id === "work" || id === "unemp") return { ut_region_only: "No district estimate: PLFS covers this UT as a whole", not_separately_estimated: "Not separately estimated in PLFS 2025", frame_changed: "Boundaries changed after the survey frame" }[(d.plfs || {}).status] || "No PLFS estimate";
    return "No data";
  }
  const p0 = v => v >= 99.5 && v < 100 ? v.toFixed(1) : v.toFixed(0);
  function summary(d) {
    const L = [], tap = IND.tap.get(d), el = nf(d, "electricity"), wa = nf(d, "water"), w = pl(d, "wpr");
    L.push(`<b>${esc(d.name)}</b> is a district of ${sname(d.st)} with about <b>${people(d.pop)}</b> people (Census 2011, counted within today's boundary).`);
    const s2 = [];
    if (tap != null) s2.push(`<b>${p0(tap)}%</b> of rural homes have a tap connection (Jal Jeevan Mission, as reported)`);
    if (el != null) s2.push(`<b>${p0(el)}%</b> of people live in homes with electricity${wa != null ? ` and <b>${p0(wa)}%</b> have an improved drinking-water source` : ""} (NFHS-6, 2023-24)`);
    if (s2.length) L.push(s2.join("; ") + ".");
    const s3 = [];
    if (w != null) s3.push(`<b>${w.toFixed(0)}</b> of every 100 adults have work (PLFS 2025)`);
    const fr = ranks("food").india[d.code]; if (fr) s3.push(`it ranks <b>#${fr}</b> of ${ranks("food").n} districts for rice and wheat grown (2024-25)`);
    else if (d.lit_rate != null) s3.push(`${d.lit_rate.toFixed(0)}% of people aged 7+ could read and write in 2011`);
    if (s3.length) L.push(s3.join("; ").replace(/^./, c => c.toUpperCase()) + ".");
    return L.slice(0, 3).map(x => `<p>${x}</p>`).join("");
  }

  // ---------------- district-map lenses ----------------
  const quint = vals => { const s = vals.filter(v => v != null).sort((a, b) => a - b); return [0.2, 0.4, 0.6, 0.8].map(q => s[Math.min(s.length - 1, Math.floor(q * s.length))]); };
  const binOf = (v, cuts) => v == null ? 0 : 1 + cuts.filter(c => v > c).length;
  const amenV = d => { const e = nf(d, "electricity"), w = nf(d, "water"); return e != null && w != null ? (e + w) / 2 : null; };
  const AC = META.amenities_cuts || [90, 94.5, 97.5, 99];
  const DL = [
    { id: "pol", icon: "🗺", en: "States & UTs", badge: "Survey of India" },
    { id: "tap", icon: "🚰", en: "Tap water at home", pal: "sci", val: d => IND.tap.get(d), cuts: [49.999, 74.999, 89.999, 99.999], badge: "2026 · district", how: "Share of rural households with a tap connection, as reported by Jal Jeevan Mission (Ministry of Jal Shakti) on 07 Dec 2026. Bands are the ministry's own: under 50%, 50–75%, 75–90%, 90–99.9%, 100%. Grey: district not in the ministry's list (fully urban districts, and some missing from its report). Reported coverage, not independently verified.", keys: ["<50%", "50–75", "75–90", "90–99", "100%"] },
    { id: "amen", icon: "💡", en: "Electricity + drinking water", pal: "amen", val: amenV, cuts: AC, badge: "2023-24 · district", how: `Average of two NFHS-6 (2023-24, provisional) district figures: people in homes with electricity, and with an improved drinking-water source. Bands: under ${AC[0]}%, up to ${AC[1]}%, up to ${AC[2]}%, up to ${AC[3]}%, above. Hatched: the value is borrowed from the older parent district. Grey: not covered (Manipur not released, Delhi re-drawn, some districts built from several older ones).`, hatch: d => d.nfhs && d.nfhs.how === "parent" },
    { id: "work", icon: "👷", en: "Adults in work", pal: "work", val: d => pl(d, "wpr"), badge: "2025 · district", how: "Workers per 100 people aged 15+ (PLFS 2025, MoSPI). Five equal-count groups of districts; brighter = higher. Grey: no district estimate (UT-level only, or district created later)." },
    { id: "unemp", icon: "📉", en: "Unemployment", pal: "unemp", val: d => pl(d, "ur"), badge: "2025 · district", how: "Unemployment rate, age 15+ (PLFS 2025, MoSPI). Five equal-count groups; brighter = higher. Many district rates have high sampling error: see the card." },
    { id: "food", icon: "🌾", en: "Rice + wheat grown", pal: "food", val: d => IND.food.get(d), badge: "2024-25 · district", how: "District total of rice + wheat produced in 2024-25 (DES / UPAg, MoA&FW), in five equal-count groups. Bigger districts tend to grow more. Hatched grey = older data: no 2024-25 figure (all of Telangana, Delhi, Manipur, Meghalaya, Ladakh and a few others); their cards show 2011 farmland instead, which is not comparable.", hatch: d => !upag(d), oldKey: true },
    { id: "gold", icon: "💰", en: "GDP per person", pal: "gold", val: d => { const g = goldv(d); return g ? g.v : null; }, badge: "district or State", how: "Per-person GDP. District figures where the State publishes them (Maharashtra, Rajasthan, Karnataka, Kerala 2024-25; Uttar Pradesh 2021-22, computed). Hatched = State-level figure, the same for every district in that State. Different years and methods: not strictly comparable.", hatch: d => { const g = goldv(d); return g && g.lvl === "state"; }, oldKey: "State-level figure" },
    { id: "lit", icon: "📖", en: "Literacy", pal: "sci", val: d => d.lit_rate, badge: "2011 · older data", old: true, how: "Literacy rate, age 7+, Census 2011 (the latest completed census). Five equal-count groups." },
    { id: "density", icon: "👥", en: "People per km²", pal: "pop", val: d => d.density, badge: "2011 · older data", old: true, how: "Census 2011 population ÷ Survey of India area of today's district. Five equal-count groups." },
    { id: "air", icon: "🌫", en: "Air-quality stations", badge: "CPCB list · 2026", how: "Dots: CPCB continuous air-quality monitoring stations (station list fetched 07 Dec 2026). Teal districts have at least one station inside. No readings are stored here; open CPCB's live page from a district card." },
  ];
  const HL = [
    { id: "civ", icon: "🏛", en: "Civ view (strongest yield)" }, { id: "pol", icon: "🗺", en: "States & UTs" }, { id: "pop", icon: "👥", en: "Population (2011)", key: "pop" },
    { id: "food", icon: "🌾", en: "Food: rice + wheat 2024-25", key: "food" }, { id: "prod", icon: "⚙", en: "Production: non-farm workers", key: "prod" },
    { id: "sci", icon: "🔬", en: "Science: literates", key: "sci" }, { id: "cult", icon: "🎭", en: "Culture: ASI monuments", key: "cult" },
    { id: "gold", icon: "💰", en: "Gold: GDP per person", key: "gold" }, { id: "work", icon: "👷", en: "Work (PLFS 2025)", key: "work" },
    { id: "unemp", icon: "📉", en: "Unemployment (PLFS 2025)", key: "unemp" }, { id: "amen", icon: "🏠", en: "Amenities (NFHS-6)", key: "amen" }];
  const S = { mode: "district", dlens: "tap", hlens: "civ", sel: null, tile: null, basemap: false }; // VL-6: Streets off by default, so OpenFreeMap is not contacted until the user turns Streets on

  // ---------------- hash (deep links) ----------------
  function readHash() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ""));
    const c = p.get("district") || p.get("d"); if (c && DIST[c]) S.sel = +c;
    const m = p.get("mode"); if (m === "civ" || m === "district") S.mode = m;
    const l = p.get("lens"); if (l) { if (S.mode === "civ" && HL.some(x => x.id === l)) S.hlens = l; else if (DL.some(x => x.id === l)) S.dlens = l; }
    S.basemap = p.get("streets") === "1"; // only an explicit #streets=1 turns the street background on
  }
  function writeHash() {
    const p = new URLSearchParams(); if (S.sel) p.set("district", S.sel);
    const l = S.mode === "civ" ? S.hlens : S.dlens; if (l !== (S.mode === "civ" ? "civ" : "tap")) p.set("lens", l);
    if (S.mode === "civ") p.set("mode", "civ"); if (S.basemap) p.set("streets", "1");
    const h = p.toString(); history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
  }
  readHash();

  // ---------------- lens bar + legend ----------------
  function lensList() { return S.mode === "civ" ? HL : DL; }
  function curLens() { return lensList().find(l => l.id === (S.mode === "civ" ? S.hlens : S.dlens)); }
  function renderLenses() {
    const cur = curLens().id;
    $("#lenses").innerHTML = lensList().map(l => `<button type="button" class="lens" data-l="${l.id}" aria-pressed="${l.id === cur}"><span aria-hidden="true">${l.icon}</span> ${tr("lens." + S.mode + "." + l.id, l.en)}</button>`).join("");
  }
  $("#lenses").addEventListener("click", e => { const b = e.target.closest("[data-l]"); if (!b) return;
    if (S.mode === "civ") S.hlens = b.dataset.l; else S.dlens = b.dataset.l;
    renderLenses(); legend(); if (S.mode === "civ") hexDraw(); else paintDistricts(); writeHash(); });
  function legend() {
    const L = curLens(); let sw = "", body = "";
    if (S.mode === "district") {
      if (L.id === "pol") { sw = "Survey of India State/UT outlines"; body = "States and UTs as drawn by the Survey of India. Pick any district to see its cards. Thick white line = the district you picked."; }
      else if (L.id === "air") { sw = `<span class="sw" style="background:#3fb7a6"></span> has a station <span class="sw" style="background:${NODATA}"></span> none <span class="sw" style="background:#ffe08a;border-radius:50%;width:10px;height:10px"></span> station`; body = L.how; }
      else { sw = `<span class="sws">${[1, 2, 3, 4, 5].map(i => `<span class="sw" style="background:${SEQ[L.pal][i]}"></span>`).join("")}</span>` + (L.keys ? ` <small>${L.keys[0]} → ${L.keys[4]}</small>` : " <small>low → high</small>") + (L.hatch ? ` <span class="sw hatch"></span><small>${L.oldKey === true ? "older data" : L.oldKey || "borrowed"}</small>` : "") + ` <span class="sw" style="background:${NODATA}"></span><small>no data</small>`; body = L.how; }
      sw = `<b>${L.icon} ${L.en}</b> <span class="badge${L.old ? " old" : ""}">${L.badge}</span> ` + sw;
    } else {
      if (L.id === "civ") { sw = ["food:Food", "prod:Production", "sci:Science", "cult:Culture"].map(s => { const [k, n] = s.split(":"); return `<span class="sw" style="background:${SEQ[k][4]}"></span><small>${n}</small>`; }).join(" ") + ` <span class="sw" style="background:#3a3f47"></span><small>no people / no data</small>`; body = "Each tile covers the same area (" + (META.hex_km2_target || 1770).toLocaleString("en-IN") + " km²). Tile colour = its strongest yield; brighter = higher. Mostly Census 2011 (older data)."; }
      else if (L.id === "pol") { sw = "State/UT colours"; body = "Survey of India State/UT outline drawn on top."; }
      else { sw = `<span class="sws">${[1, 2, 3, 4, 5].map(i => `<span class="sw" style="background:${SEQ[L.key === "pop" ? "pop" : L.key][i]}"></span>`).join("")}</span>` + " <small>1 → 5</small>" + ((L.id === "food" || L.id === "gold") ? ` <span class="sw hatch"></span><small>${L.id === "food" ? "older data (2011)" : "State-level"}</small>` : "") + ` <span class="sw" style="background:#3a3f47"></span><small>no data</small>`;
        body = { food: "Fifth of 2024-25 rice + wheat production on the tile (DES / UPAg). Hatched tiles use older data (Census 2011 sown area) on a separate scale and are not comparable.", gold: "Fifth of GDP per person. Hatched tiles use the State's figure (MoSPI), not a district figure. Years and methods differ.", work: "Fifth among PLFS 2025 district estimates of workers per 100 aged 15+.", unemp: "Fifth among PLFS 2025 district unemployment rates.", amen: "NFHS-6 (2023-24, provisional): electricity + improved drinking water." }[L.id] || "Yield 1–5 = which fifth of all tiles the value falls in (mostly Census 2011)."; }
      sw = `<b>${L.icon} ${L.en}</b> <span class="badge${["pop", "prod", "sci", "civ"].includes(L.id) ? " old" : ""}">${{ food: "2024-25", work: "2025", unemp: "2025", amen: "2023-24", gold: "mixed years", cult: "2024", pol: "SoI" }[L.id] || "2011 · older data"}</span> ` + sw;
    }
    $("#legsum").innerHTML = sw; $("#legbody").innerHTML = `<p>${body}</p><p><small>AI-built: mistakes are possible. Sources: see Sources.</small></p>`;
  }

  // ---------------- district map (MapLibre) ----------------
  let map = null, GEO = null, mapReady = false, FEAT = {};
  const OFM = "https://tiles.openfreemap.org/styles/positron", GLYPHS = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
  // VL-6: with Streets off, district labels use a copy of the same Latin glyphs served from this site, so nothing goes to OpenFreeMap.
  const LOCAL_GLYPHS = "vendor/fonts/{fontstack}/{range}.pbf";
  let JK = null; // J&K + Ladakh outline: OSM place labels hidden inside it
  function blankStyle() { return { version: 8, glyphs: LOCAL_GLYPHS, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#0b1a26" } }] }; }
  let baseCache = null;
  async function baseStyle() {
    if (baseCache) return JSON.parse(JSON.stringify(baseCache));
    const r = await fetch(OFM); if (!r.ok) throw new Error("basemap " + r.status); const s = await r.json();
    s.layers = s.layers.filter(l => l["source-layer"] !== "boundary" && !/^label_(country|state|other)/.test(l.id) && l.id !== "ne2_shaded");
    s.layers.forEach(l => { if (l.type === "symbol" && JK) l.filter = l.filter ? ["all", l.filter, ["!", ["within", JK]]] : ["!", ["within", JK]]; });
    delete s.sources.ne2_shaded; baseCache = s; return JSON.parse(JSON.stringify(s));
  }
  function hatchImage() { const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d");
    g.fillStyle = "rgba(40,46,56,0.55)"; g.fillRect(0, 0, 8, 8); g.strokeStyle = "rgba(235,228,210,0.9)"; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke(); return g.getImageData(0, 0, 8, 8); }
  function addLayers() {
    if (!map.hasImage("hatch")) map.addImage("hatch", hatchImage(), { pixelRatio: 1 });
    map.addSource("mask", { type: "geojson", data: GEO.mask });
    map.addSource("dist", { type: "geojson", data: GEO.districts, promoteId: "code" });
    map.addSource("states", { type: "geojson", data: GEO.states });
    map.addSource("labels", { type: "geojson", data: { type: "FeatureCollection", features: GEO.districts.features.map(f => ({ type: "Feature", properties: { name: f.properties.name, code: f.properties.code }, geometry: { type: "Point", coordinates: [f.properties.lx, f.properties.ly] } })) } });
    map.addSource("air", { type: "geojson", data: { type: "FeatureCollection", features: (D.air_stations || []).map(s => ({ type: "Feature", properties: { n: s[2] }, geometry: { type: "Point", coordinates: [s[0], s[1]] } })) } });
    const op = S.basemap ? 0.62 : 0.92;
    map.addLayer({ id: "mask", type: "fill", source: "mask", paint: { "fill-color": "#0b1a26", "fill-opacity": S.basemap ? 0.72 : 1 } });
    map.addLayer({ id: "dfill", type: "fill", source: "dist", paint: { "fill-color": ["coalesce", ["get", "c"], NODATA], "fill-opacity": op } });
    map.addLayer({ id: "dhatch", type: "fill", source: "dist", filter: ["==", ["get", "h"], 1], paint: { "fill-pattern": "hatch", "fill-opacity": 0.85 } });
    map.addLayer({ id: "dline", type: "line", source: "dist", paint: { "line-color": S.basemap ? "rgba(30,36,46,0.55)" : "rgba(220,214,196,0.35)", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.3, 8, 1] } });
    map.addLayer({ id: "dim", type: "fill", source: "dist", filter: ["==", ["get", "code"], -1], paint: { "fill-color": "#05080c", "fill-opacity": 0.5 } });
    map.addLayer({ id: "selhatch", type: "fill", source: "dist", filter: ["==", ["get", "code"], -1], paint: { "fill-pattern": "hatch", "fill-opacity": 0.9 } });
    map.addLayer({ id: "sline", type: "line", source: "states", paint: { "line-color": S.basemap ? "#1d2430" : "#f0e6c8", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.8, 8, 2.2] } });
    map.addLayer({ id: "selcase", type: "line", source: "dist", filter: ["==", ["get", "code"], -1], paint: { "line-color": "#000", "line-width": 7, "line-opacity": 0.75 } });
    map.addLayer({ id: "selline", type: "line", source: "dist", filter: ["==", ["get", "code"], -1], paint: { "line-color": "#ffffff", "line-width": 3.5 } });
    map.addLayer({ id: "airpts", type: "circle", source: "air", layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2.5, 9, 6], "circle-color": "#ffe08a", "circle-stroke-color": "#000", "circle-stroke-width": 1 } });
    map.addLayer({ id: "dlabel", type: "symbol", source: "labels", minzoom: 6, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-max-width": 8, "text-padding": 4 },
      paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 1.4 } });
    map.addLayer({ id: "sellabel", type: "symbol", source: "labels", filter: ["==", ["get", "code"], -1], layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 15, "text-allow-overlap": true },
      paint: { "text-color": "#fff", "text-halo-color": "#000", "text-halo-width": 2 } });
    paintDistricts(); applySel(false);
  }
  function paintDistricts() {
    if (!mapReady) return; legend();
    const L = DL.find(l => l.id === S.dlens); let cuts = null;
    if (L.val && !L.cuts) cuts = quint(Object.values(DIST).filter(d => !(L.hatch && L.hatch(d) && L.id === "food")).map(L.val)); else cuts = L.cuts;
    GEO.districts.features.forEach(f => { const d = DIST[f.properties.code]; let c = NODATA, h = 0;
      if (L.id === "pol") c = stColors[d.st];
      else if (L.id === "air") c = d.air && d.air.n_in ? "#3fb7a6" : NODATA;
      else { const v = L.val(d); if (v != null) c = SEQ[L.pal][binOf(v, cuts)]; if (L.hatch && L.hatch(d)) h = 1; }
      f.properties.c = c; f.properties.h = h; });
    map.getSource("dist").setData(GEO.districts);
    map.setLayoutProperty("airpts", "visibility", L.id === "air" ? "visible" : "none");
  }
  function selFeatureCode() { if (!S.sel) return null; if (FEAT[S.sel]) return S.sel; const n = NOP[S.sel]; return n && n.parent ? n.parent : null; }
  function applySel(fly = true) {
    if (!mapReady) return; const fc = selFeatureCode(), own = fc === S.sel;
    const f = fc ? ["==", ["get", "code"], fc] : ["==", ["get", "code"], -1];
    map.setFilter("selline", own ? f : ["==", ["get", "code"], -1]); map.setFilter("selcase", f);
    map.setFilter("selhatch", fc && !own ? f : ["==", ["get", "code"], -1]);
    map.setFilter("sellabel", own ? f : ["==", ["get", "code"], -1]);
    map.setPaintProperty("selcase", "line-color", own ? "#000" : "#ffe08a"); map.setPaintProperty("selcase", "line-dasharray", own ? [1, 0] : [2, 1.5]);
    map.setFilter("dim", fc ? ["!=", ["get", "code"], fc] : ["==", ["get", "code"], -1]);
    if (fly && fc) { const b = FEAT[fc].properties.bbox; map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: mapPadding(), maxZoom: 10, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900 }); }
  }
  function mapPadding() { const base = 40; if (!isMobile()) return { top: 70, bottom: 50, left: base, right: base };
    const wrap = $("#mapwrap").getBoundingClientRect(), sheetTop = $("#panel").getBoundingClientRect().top;
    const covered = Math.max(0, wrap.bottom - sheetTop); return { top: 64, left: 24, right: 24, bottom: Math.min(wrap.height * 0.6, covered + 24) }; }
  // MapLibre (about 1 MB of script) loads only when the map is needed. On a phone opened on a district link the
  // district details come first and the map waits for a tap on "Show the map" (saves data and time on slow networks).
  let mapLib = null;
  function loadMapLib() {
    if (typeof maplibregl !== "undefined") return Promise.resolve();
    if (mapLib) return mapLib;
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/maplibre-gl.css"; document.head.appendChild(css);
    mapLib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/maplibre-gl.js"; s.async = true; s.onload = ok; s.onerror = () => { mapLib = null; no(new Error("maplibre")); }; document.head.appendChild(s); });
    return mapLib;
  }
  let mapStarted = false;
  function startMap() {
    if (mapStarted) return; mapStarted = true;
    const b = $("#loadmap"); if (b) b.hidden = true; $("#loading").textContent = tr("map.loading", "Loading the map…");
    loadMapLib().then(initDistrictMap).catch(() => { mapStarted = false; $("#loading").textContent = ""; if (b) { b.hidden = false; b.onclick = startMap; } toast(tr("map.failed", "The map could not load. Check your connection and tap Show the map again.")); });
  }
  function deferMap() {
    $("#loading").textContent = ""; const b = $("#loadmap"); b.hidden = false; b.onclick = startMap;
    $("#mapwrap").addEventListener("pointerdown", e => { if (!e.target.closest("#modebar,#loadmap,#legend")) startMap(); });
  }
  function initDistrictMap() {
    if (typeof maplibregl === "undefined") { fail("The map library did not load."); return; }
    let ok = true; try { const c = document.createElement("canvas"); ok = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { ok = false; }
    if (!ok) { toast("This browser can't draw the District map; showing Civ view."); setMode("civ"); return; }
    fetch("data/geo.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async g => {
      GEO = g; g.districts.features.forEach(f => FEAT[f.properties.code] = f);
      const jk = g.states.features.filter(f => f.properties.st === 1 || f.properties.st === 37).map(f => f.geometry);
      JK = { type: "MultiPolygon", coordinates: [].concat(...jk.map(x => x.type === "Polygon" ? [x.coordinates] : x.coordinates)) };
      let style; try { style = S.basemap ? await baseStyle() : blankStyle(); } catch (e) { S.basemap = false; style = blankStyle(); toast("Street map unavailable right now; showing districts only."); syncBasemapBtn(); }
      map = new maplibregl.Map({ container: "dmap", style, bounds: [[68.1, 6.5], [97.4, 37.1]], fitBoundsOptions: { padding: 20 }, minZoom: 3, maxZoom: 13, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        maxBounds: [[45, -8], [120, 50]], attributionControl: false });
      map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation && map.keyboard.disableRotation();
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Boundaries: <a href=\"https://onlinemaps.surveyofindia.gov.in/\" target=\"_blank\" rel=\"noopener\">Survey of India</a> · Data: Govt of India sources" }), "bottom-right");
      map.on("load", () => { const at = document.querySelector(".maplibregl-ctrl-attrib"); if (at) at.classList.remove("maplibregl-compact-show"); mapReady = true; $("#loading").textContent = ""; addLayers(); if (S.sel) applySel(true); });
      map.on("click", "dfill", e => { const f = e.features && e.features[0]; if (f) select(f.properties.code, { fly: true }); });
      map.on("mousemove", "dfill", e => { const f = e.features && e.features[0]; if (!f || isMobile()) return; map.getCanvas().style.cursor = "pointer";
        const t = $("#hover"); t.style.display = "block"; t.style.left = (e.point.x + 14) + "px"; t.style.top = (e.point.y + 10) + "px"; t.innerHTML = `<b>${esc(f.properties.name)}</b>, ${sname(f.properties.st)}`; });
      map.on("mouseleave", "dfill", () => { map.getCanvas().style.cursor = ""; $("#hover").style.display = "none"; });
      map.on("error", e => { if (e && e.error && /openfreemap|tiles/.test(String(e.error.message || ""))) return; });
    }).catch(() => fail("The district outlines (data/geo.json) could not be downloaded."));
  }
  async function setBasemap(on) {
    S.basemap = on; syncBasemapBtn(); writeHash(); if (!map || !mapReady) return;
    let style; try { style = on ? await baseStyle() : blankStyle(); } catch (e) { S.basemap = false; syncBasemapBtn(); toast("Street map unavailable right now."); style = blankStyle(); }
    mapReady = false; map.setStyle(style, { diff: false }); map.once("style.load", () => { mapReady = true; addLayers(); });
  }
  function syncBasemapBtn() { const b = $("#basemapbtn"); b.setAttribute("aria-pressed", S.basemap); b.hidden = S.mode !== "district"; }
  $("#basemapbtn").onclick = () => setBasemap(!S.basemap);

  // ---------------- Civ view (hex canvas) ----------------
  let H = null, byId = null, view = { s: 1, tx: 0, ty: 0 }, hexReady = false, minx, miny, maxx, maxy, hi = new Set();
  const cv = $("#hexmap"), ctx = cv.getContext("2d");
  // Albers equal-area (WGS84), same parameters as the pipeline: lat0 24, lon0 80, sp 12 / 32; output in km
  const ALB = (() => { const a = 6378137, f = 1 / 298.257223563, e2 = 2 * f - f * f, e = Math.sqrt(e2), r = Math.PI / 180;
    const q = p => { const s = Math.sin(p); return (1 - e2) * (s / (1 - e2 * s * s) - (1 / (2 * e)) * Math.log((1 - e * s) / (1 + e * s))); };
    const m = p => Math.cos(p) / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
    const p1 = 12 * r, p2 = 32 * r, p0 = 24 * r, m1 = m(p1), m2 = m(p2), q1 = q(p1), q2 = q(p2), q0 = q(p0), n = (m1 * m1 - m2 * m2) / (q2 - q1), C = m1 * m1 + n * q1, r0 = a * Math.sqrt(C - n * q0) / n;
    return (lon, lat) => { const rho = a * Math.sqrt(C - n * q(lat * r)) / n, t = n * (lon - 80) * r; return [rho * Math.sin(t) / 1000, (r0 - rho * Math.cos(t)) / 1000]; }; })();
  function loadHexes() { return new Promise((res, rej) => { if (window.CIVHEX) return res(); const s = document.createElement("script"); s.src = "data/hexes.js"; s.onload = res; s.onerror = rej; document.body.appendChild(s); }); }
  function hexInit() {
    H = window.CIVHEX.hexes; byId = {}; minx = miny = 1e9; maxx = maxy = -1e9;
    H.forEach(h => { h.poly.forEach(([x, y]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); });
      h.cx = h.poly.reduce((a, p) => a + p[0], 0) / 6; h.cy = h.poly.reduce((a, p) => a + p[1], 0) / 6; byId[h.id] = h; });
    hexReady = true; hexFit();
  }
  let hatchPat = null;
  function hexFit() { const W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return; const s = Math.min(W / (maxx - minx), Hh / (maxy - miny)) * 0.94; view = { s, tx: W / 2 - s * (minx + maxx) / 2, ty: Hh / 2 + s * (miny + maxy) / 2 }; }
  const X = x => view.tx + view.s * x, Y = y => view.ty - view.s * y;
  function hcolor(h) {
    const l = S.hlens; if (l === "pol") return stColors[h.st];
    if (l === "civ") { const y = h.y, k = ["food", "prod", "sci", "cult"].reduce((a, b) => y[b] > y[a] ? b : a, "food"); if (!h.pop && !h.sown) return "#3a3f47"; return SEQ[k][Math.max(1, y[k])]; }
    const L = HL.find(x => x.id === l), v = h.y[L.key];
    if (l === "gold" && h.gs === "s" && !((ST[h.st] || {}).gsdp || {})["Per Capita GSDP (Rs.)"]) return "#3a3f47";
    if (["work", "unemp", "amen", "food"].includes(l) && !v) return "#3a3f47";
    if (h.pop == null && !["gold", "work", "unemp", "amen"].includes(l)) return "#3a3f47";
    return SEQ[L.key][v];
  }
  function hpath(poly) { ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); }
  function ringsOf(code) { const f = GEO && FEAT[code]; if (!f) return []; const g = f.geometry; const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates; return [].concat(...polys).map(r => r.map(p => ALB(p[0], p[1]))); }
  function hexDraw() {
    if (!hexReady || cv.hidden) return; legend();
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return;
    cv.width = W * dpr; cv.height = Hh * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b1a26"; ctx.fillRect(0, 0, W, Hh);
    if (!hatchPat) { const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("2d"); g.strokeStyle = "rgba(240,232,210,.75)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.stroke(); hatchPat = ctx.createPattern(c, "repeat"); }
    H.forEach(h => { hpath(h.poly); ctx.fillStyle = hcolor(h); ctx.fill();
      if ((S.hlens === "food" && h.fs !== "c" && h.y.food) || (S.hlens === "gold" && h.gs === "s")) { ctx.fillStyle = hatchPat; ctx.fill(); }
      ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.6; ctx.stroke(); });
    ctx.strokeStyle = "rgba(240,230,200,.75)"; ctx.lineWidth = 1;
    Object.values(window.CIVHEX.rings).forEach(rs => rs.forEach(r => { ctx.beginPath(); r.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.stroke(); }));
    const hexpx = view.s * 26;
    if (hexpx > 34) H.forEach(h => { const cols = { food: "#9fd65a", prod: "#e7a04a", sci: "#6fb6f0", cult: "#d08ce0" };
      ["food", "prod", "sci", "cult"].forEach((k, j) => { for (let i = 0; i < h.y[k]; i++) { ctx.fillStyle = cols[k]; ctx.fillRect(X(h.cx) - 12 + i * 5, Y(h.cy) + 6 + j * 4, 3.5, 3); } }); });
    H.forEach(h => { if (h.w.length) { ctx.font = `${Math.max(10, Math.min(22, hexpx * 0.5))}px serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffe08a"; ctx.fillText("★", X(h.cx), Y(h.cy) - (hexpx > 34 ? 4 : -4)); } });
    // selected district: dim the rest, real SoI outline on top
    const fc = selFeatureCode();
    if (fc) { const rings = ringsOf(fc);
      ctx.beginPath(); ctx.rect(0, 0, W, Hh); rings.forEach(r => r.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.fillStyle = "rgba(5,8,12,.55)"; ctx.fill("evenodd");
      ctx.beginPath(); rings.forEach(r => { r.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); });
      ctx.setLineDash(fc === S.sel ? [] : [6, 4]); ctx.strokeStyle = "#000"; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = fc === S.sel ? "#fff" : "#ffe08a"; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]); }
    if (S.tile && byId[S.tile]) { hpath(byId[S.tile].poly); ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.shadowColor = "#000"; ctx.shadowBlur = 3; ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    if (hexpx > 18) { ctx.font = `${Math.min(13, 6 + hexpx * 0.12)}px system-ui,sans-serif`; const done = new Set();
      H.forEach(h => { if (h.own == null || done.has(h.own)) return; const d = DIST[h.own]; if (!d) return; const own = (d.own_hexes || []).map(i => byId[i]).filter(Boolean); if (!own.length) return;
        const cx = own.reduce((a, t) => a + t.cx, 0) / own.length, cy = own.reduce((a, t) => a + t.cy, 0) / own.length; let best = own[0], bd = 1e18;
        own.forEach(t => { const dd = (t.cx - cx) ** 2 + (t.cy - cy) ** 2; if (dd < bd) { bd = dd; best = t; } }); done.add(h.own); ctx.fillText(d.name, X(best.cx), Y(best.cy) - (hexpx > 34 ? 10 : 0)); }); }
    else { ctx.font = "12px system-ui,sans-serif"; const acc = {}; H.forEach(h => (acc[h.st] = acc[h.st] || []).push(h));
      Object.entries(acc).forEach(([c, hs]) => { if (hs.length < 25) return; ctx.fillText(sname(c), X(hs.reduce((a, t) => a + t.cx, 0) / hs.length), Y(hs.reduce((a, t) => a + t.cy, 0) / hs.length)); }); }
    ctx.shadowBlur = 0;
  }
  function pick(mx, my) { const x = (mx - view.tx) / view.s, y = (view.ty - my) / view.s; let best = null, bd = 1e18; H.forEach(h => { const d = (h.cx - x) ** 2 + (h.cy - y) ** 2; if (d < bd) { bd = d; best = h; } }); return bd < 30 * 30 ? best : null; }
  function zoomAt(mx, my, f) { view.tx = mx - (mx - view.tx) * f; view.ty = my - (my - view.ty) * f; view.s *= f; hexDraw(); }
  // pointer events: drag, pinch, tap
  const ptrs = new Map(); let gest = null;
  cv.addEventListener("pointerdown", e => { try { cv.setPointerCapture(e.pointerId); } catch (_) { } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) gest = { kind: "drag", x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gest = { kind: "pinch", d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s, tx: view.tx, ty: view.ty, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, moved: true }; } });
  cv.addEventListener("pointermove", e => {
    const r = cv.getBoundingClientRect();
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gest && gest.kind === "drag" && ptrs.size === 1) { const dx = e.clientX - gest.x, dy = e.clientY - gest.y; if (Math.abs(dx) + Math.abs(dy) > 6) gest.moved = true; if (gest.moved) { view.tx = gest.tx + dx; view.ty = gest.ty + dy; hexDraw(); } return; }
    if (gest && gest.kind === "pinch" && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), f = d / gest.d, mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top, gx = gest.mx - r.left, gy = gest.my - r.top;
      view.s = gest.s * f; view.tx = mx - (gx - gest.tx) * f; view.ty = my - (gy - gest.ty) * f; hexDraw(); return; }
    if (e.pointerType === "mouse" && !gest) { const h = pick(e.clientX - r.left, e.clientY - r.top), tip = $("#hover");
      if (h) { const d = DIST[h.own]; tip.style.display = "block"; tip.style.left = (e.clientX - r.left + 14) + "px"; tip.style.top = (e.clientY - r.top + 10) + "px"; tip.innerHTML = `<b>${d ? esc(d.name) : "No district data"}</b>, ${sname(h.st)}${h.w.length ? "<br>★ " + h.w.map(esc).join("<br>★ ") : ""}`; } else tip.style.display = "none"; } });
  const endPtr = e => { const r = cv.getBoundingClientRect();
    if (gest && gest.kind === "drag" && !gest.moved && e.type === "pointerup") { const h = pick(e.clientX - r.left, e.clientY - r.top); if (h) { S.tile = h.id; if (h.own != null && DIST[h.own]) select(h.own, { fly: false, keepTile: true }); else { S.sel = null; renderPanel(); hexDraw(); } } }
    ptrs.delete(e.pointerId); if (ptrs.size === 0) gest = null; else if (ptrs.size === 1) { const [a] = [...ptrs.values()]; gest = { kind: "drag", x: a.x, y: a.y, tx: view.tx, ty: view.ty, moved: true }; } };
  cv.addEventListener("pointerup", endPtr); cv.addEventListener("pointercancel", endPtr);
  cv.addEventListener("pointerleave", () => { $("#hover").style.display = "none"; });
  cv.addEventListener("wheel", e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  $("#zin").onclick = () => zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1.4); $("#zout").onclick = () => zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1 / 1.4);
  $("#zreset").onclick = () => { hexFit(); hexDraw(); };
  function hexFlyTo(code) {
    if (!hexReady) return; const fc = selFeatureCode(); const rings = fc ? ringsOf(fc) : [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; rings.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
    if (x0 > x1) return; const W = cv.clientWidth, P = mapPadding(), Hh = cv.clientHeight - P.bottom;
    const s = Math.min(Math.min((W - 80) / Math.max(x1 - x0, 220), (Hh - 100) / Math.max(y1 - y0, 220)), view.s * 1e3);
    view.s = Math.max(s, 0.3); view.tx = W / 2 - view.s * (x0 + x1) / 2; view.ty = (Hh + 40) / 2 + view.s * (y0 + y1) / 2; hexDraw();
  }

  function keepTileVisible() { const t = S.tile && byId && byId[S.tile]; if (!t || !isMobile()) return;
    setTimeout(() => { const r = cv.getBoundingClientRect(), top = panel.getBoundingClientRect().top, y = r.top + Y(t.cy), lim = top - 60;
      if (y > lim) { view.ty -= (y - lim) + 40; hexDraw(); } }, 260); }
  // ---------------- mode switch ----------------
  async function setMode(m) {
    S.mode = m; $$("#modebar [data-mode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === m));
    $("#dmap").hidden = m !== "district"; cv.hidden = m !== "civ"; $("#zoomctl").hidden = m !== "civ"; syncBasemapBtn();
    renderLenses(); legend(); writeHash();
    if (m === "civ") {
      if (!hexReady) { $("#loading").textContent = "Loading Civ view…"; try { await loadHexes(); hexInit(); } catch (e) { fail("The Civ view tiles (data/hexes.js) could not be downloaded."); return; } $("#loading").textContent = ""; }
      if (!GEO) { try { const g = await (await fetch("data/geo.json")).json(); GEO = g; g.districts.features.forEach(f => FEAT[f.properties.code] = f); } catch (e) { } }
      hexFit(); hexDraw(); if (S.sel) hexFlyTo(S.sel);
    } else { if (!map) startMap(); else { map.resize(); paintDistricts(); applySel(true); } }
    renderPanel();
  }
  $("#modebar").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (b && b.dataset.mode !== S.mode) setMode(b.dataset.mode); });

  // ---------------- selection + panel ----------------
  function select(code, o = {}) {
    if (!DIST[code]) return; S.sel = +code; if (!o.keepTile) S.tile = null; writeHash(); renderPanel();
    if (isMobile()) sheet(o.sheet || "peek");
    if (S.mode === "district") applySel(o.fly !== false); else { if (o.fly !== false) hexFlyTo(code); else { keepTileVisible(); hexDraw(); } }
  }
  function clearSel() { S.sel = null; S.tile = null; writeHash(); renderPanel(); if (S.mode === "district") applySel(false); else hexDraw(); if (isMobile()) sheet("min"); }
  function shareURL(code) { return location.hostname === "map.voiceless.in" ? `https://map.voiceless.in/d/${code}/` : location.href; }
  function renderPanel() {
    const P = $("#panelbody");
    if (!S.sel) { const W = META.wonders || [];
      P.innerHTML = `<div class="intro"><h2>${tr("intro.h", "Find your district")}</h2><p class="hint">${tr("intro.p", "Search above or tap the map. Each district gets plain cards for water, electricity, jobs, farming and income, with the year and the government source of every number, and its rank in the State and in India.")}</p>
        <div class="dbox">${tr("notice.box", "<b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product. Check the source before relying on a number.")}</div>
        <div id="v4intro"></div>
        <p class="listcta"><button type="button" class="btn" data-open="list"><span aria-hidden="true">☰</span> ${tr("list.btn", "List of all districts")}</button> <small>${tr("list.why", "for keyboards and screen readers")}</small></p>
        <h3 class="h4">${tr("intro.wh", "Or start with a World Heritage site")} <small>(ASI)</small></h3><div class="wlist">${W.filter(w => w.dt).slice(0, 44).map(w => `<button type="button" data-dc="${w.dt}">★ ${esc(w.name)} <small>· ${esc((DIST[w.dt] || {}).name || "")}</small></button>`).join("")}</div></div>`;
      $("#grab").setAttribute("aria-label", "Show or hide the district panel"); return; }
    const d = DIST[S.sel], np = NOP[S.sel];
    let html = `<div class="dhead"><div style="flex:1;min-width:0"><h2 id="dname">${esc(d.name)}</h2><div class="sub">${tr("panel.districtof", "District of")} ${sname(d.st)} · LGD ${tr("panel.code", "code")} ${d.code}</div></div>
      <div class="acts"><button type="button" class="btn" id="copylink" aria-label="${esc(tr("panel.copy", "Copy link") + ": " + d.name)}"><span aria-hidden="true">🔗</span> <span class="lbl">${tr("panel.copy", "Copy link")}</span></button><button type="button" class="btn" id="closesel" aria-label="${esc(tr("panel.close", "Close district") + ": " + d.name)}">✕</button></div></div>`;
    html += `<div class="quickacts" role="group" aria-label="${esc(tr("qa.group", "Quick actions"))}"><button type="button" class="btn qa" data-v4="gethelp"><span aria-hidden="true">🆘</span> ${tr("qa.help", "Get help")}</button><button type="button" class="btn qa" data-v4="rti"><span aria-hidden="true">📝</span> ${tr("qa.rti", "RTI writer")}</button><button type="button" class="btn qa" data-v4="schemes"><span aria-hidden="true">🎯</span> ${tr("qa.schemes", "Schemes")}</button></div>`;
    if (np) html += `<div class="dbox">No official boundary yet: built from the villages listed in Ladakh's notification S.O. 180 (27 Apr 2026). The map shows, hatched, the polygon of <b>${esc((DIST[np.parent] || {}).name || "")}</b>, where most of its villages are.</div>`;
    html += `<div class="summary">${summary(d)}</div><div class="cards">${CARD_ORDER.map(id => card(id, d)).join("")}${rainCard(d, null, null).replace("Not in IMD's district rainfall table", "Loading…")}</div><div id="v4act"></div><div id="contactbox" aria-busy="true"><p class="hint">${tr("panel.loadingct", "Loading who to contact…")}</p></div>`;
    html += `<details class="more"><summary>${tr("panel.more", "All figures and notes")}${S.mode === "civ" && S.tile ? " · this tile" : ""}</summary><div${curLang() === "en" ? "" : ' lang="en"'}>${details(d)}</div></details>`;
    P.innerHTML = html; $("#grab").setAttribute("aria-label", `Show more or less about ${d.name}`);
    $("#copylink").onclick = async () => { const u = shareURL(d.code); try { await navigator.clipboard.writeText(u); toast(tr("panel.copied", "Link copied")); } catch (e) { window.prompt("Copy this link:", u); } };
    $("#closesel").onclick = clearSel;
    if (S.mode === "civ" && S.tile) { const m = P.querySelector("details.more"); m.open = true; }
    fillContact(d);
    document.dispatchEvent(new CustomEvent("civ:panel", { detail: { code: d.code } }));
  }
  $("#panelbody").addEventListener("click", e => { const b = e.target.closest("[data-dc]"); if (b) select(+b.dataset.dc, { fly: true }); });
  function details(d) {
    const R = (k, v, s) => `<tr><td>${k}</td><td>${v}</td><td class="s">${s}</td></tr>`; let h = "";
    if (S.mode === "civ" && S.tile && byId && byId[S.tile]) { const t = byId[S.tile];
      h += `<h4>This tile <small>(${(META.hex_km2_target || 1770).toLocaleString("en-IN")} km²)</small></h4><div class="yields">${["food", "prod", "sci", "cult", "gold", "pop", "work", "amen"].map(k => `<div class="y">${{ food: "🌾 Food", prod: "⚙ Prod.", sci: "🔬 Sci.", cult: "🎭 Cult.", gold: "💰 Gold", pop: "👥 Pop.", work: "👷 Work", amen: "🏠 Amen." }[k]}<b>${t.y[k] || "–"}</b></div>`).join("")}</div>
        <div class="src">Food here uses ${t.fs === "c" ? "2024-25 rice + wheat production (DES / UPAg)" : "<b>older data</b> (Census 2011 net sown area)"}; Gold uses ${t.gs === "d" ? "the district's GDP" : "the State's GSDP per capita (State-level)"}. Tile values spread district figures by where Census 2011 villages are.</div>
        ${t.ds.length > 1 ? `<div class="src">Districts in this tile (km²): ${t.ds.map(([c, a]) => `<a href="#" data-dc="${c}">${esc(DIST[c] ? DIST[c].name : c)}</a> ${Math.round(a)}`).join(", ")}</div>` : ""}`;
      if (!(d.own_hexes || []).length) h += `<div class="src">${esc(d.name)} is smaller than most tiles, so no tile carries its name; the white outline shows its real boundary.</div>`; }
    h += `<h4>Land and people</h4><table class="kv kvs">${R("Area", d.area_km2 == null ? '<span class="null">no official boundary yet</span>' : fmt(d.area_km2) + " km²", "Survey of India")}
      ${R("Population", fmt(d.pop), "Census 2011, re-aggregated to today's boundary")}${d.pop_orgi ? R("Census 2011 figure for the old district of this name", fmt(d.pop_orgi), "ORGI (different boundary)") : ""}
      ${R("Net sown area", d.sown_ha == null ? fmt(null) : fmt(d.sown_ha) + " ha", "Census 2011 land use")}${R("Census 2011 code", d.c2011 || "created after 2011", "LGD")}</table>`;
    if (!d.c2011 && d.geom === "official") h += `<div class="src">Created after 2011: its 2011 population is rebuilt from the sub-districts it now contains.</div>`;
    const cr = d.crops || {};
    if (upag(d)) { const t = x => x == null ? '<span class="null">no data</span>' : IN(x) + " lakh t"; const S2 = "DES / UPAg 2024-25";
      h += `<h4>Crops, 2024-25</h4><table class="kv kvs">${R("Rice", t(cr.rice), S2)}${R("Wheat", t(cr.wheat), S2)}${cr.maize != null ? R("Maize", t(cr.maize), S2) : ""}${cr.sugarcane != null ? R("Sugarcane", t(cr.sugarcane), S2) : ""}${cr.cotton != null ? R("Cotton", t(cr.cotton), S2) : ""}</table>`;
      [cr.rice_note, cr.wheat_note].filter(Boolean).forEach(n => h += `<div class="src">${esc(n)}.</div>`); }
    const p = d.plfs || {};
    if (p.status === "estimate") { const st_ = (v, f) => v == null ? '<span class="null">–</span>' : v.toFixed(1) + (f ? '<b class="warn" title="Relative standard error 40% or more">*</b>' : "");
      h += `<h4>Work, PLFS 2025</h4><table class="kv kvs">${R("Labour force participation (per 100, 15+)", st_(p.lfpr, p.lfpr_rse40), "PLFS 2025")}${R("Youth not in education, work or training (%, 15-29)", st_(p.neet1529, p.neet1529_rse40), "PLFS 2025")}</table>`;
      const n = []; if (p.combined) n.push(`MoSPI estimates this district with others as one stratum: <i>${esc(p.stratum)}</i>.`); if (p.low_sample) n.push(`Fewer than 250 households surveyed (${p.hh}).`);
      n.push("* = relative standard error 40% or more (MoSPI's caution mark). Sample frame Nov 2024."); h += `<div class="src">${n.join(" ")}</div>`; }
    const g = d.gddp; const s = ST[d.st] || {}, pc = (s.gsdp || {})["Per Capita GSDP (Rs.)"], gs = (s.gsdp || {})["Gross State Domestic Product"];
    h += `<h4>Economy</h4><table class="kv kvs">${g && g.gddp_cr != null ? R("District GDP", "₹" + IN(g.gddp_cr) + " cr", `${sname(d.st)} DES, ${esc(g.year)}`) : ""}
      ${R(sname(d.st) + ": GSDP per person", pc ? "₹" + fmt(pc.value) : fmt(null), "MoSPI" + (pc ? ", " + pc.year : ""))}${R(sname(d.st) + ": GSDP", gs ? "₹" + fmt(gs.value) + " cr" : fmt(null), "MoSPI" + (gs ? ", " + gs.year : ""))}</table>`;
    if (g && g.combined_with && g.combined_with.length) h += `<div class="src">The State DES reports this district together with ${g.combined_with.map(esc).join(", ")}.</div>`;
    if ((d.tags || []).length || (d.wonders || []).length) h += `<h4>Tags</h4>` + (d.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join("") + (d.wonders || []).map(w => `<span class="tag wtag">★ ${esc(w)}</span>`).join("");
    h += `<div class="src">District and State figures come from different publications and years. <a href="#" data-open="sources">All sources</a></div>`;
    return h;
  }

  // ---------------- v3.1: Who to contact + Services (lazy-loaded per State: data/contact/<state>.json) ----------------
  const CT = {}, CTP = {};
  const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t} <span aria-hidden="true">↗</span></a>`;
  function loadContact(st) {
    if (CT[st]) return Promise.resolve(CT[st]);
    if (!CTP[st]) CTP[st] = fetch(`data/contact/${st}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => CT[st] = j).catch(e => { delete CTP[st]; throw e; });
    return CTP[st];
  }
  const nm0 = s => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
  const RCAT = { LE: "large excess", E: "excess", N: "normal", D: "deficient", LD: "large deficient", NR: "no rain", ND: "no data reported" };
  const yearOf = s => { const m = /(\d{4})$/.exec(s || ""); return m ? +m[1] : null; };
  function rainCard(d, c, meta) {
    const T = `<h3><span class="en">Rain this season</span><span class="hi" lang="hi">इस मौसम की बारिश</span></h3>`;
    const r = c && c.r, per = meta ? meta.rain_period.replace(/-/g, ".").replace(" to ", " to ") : "";
    const src = `<div class="meta"><span class="badge">${esc(per)}</span> IMD district rainfall · ${ext("https://mausam.imd.gov.in/imd_latest/contents/rainfall_statistics_3.php", "latest from IMD")}</div>`;
    if (!r) return `<article class="card na" id="raincard">${T}<div class="val">Not in IMD's district rainfall table</div>${meta ? src : ""}</article>`;
    if (r.a == null) return `<article class="card na" id="raincard">${T}<div class="val">No rainfall reported for this period</div><div class="rank">Normal for the period: ${IN(r.n)} mm</div>${src}</article>`;
    const dep = r.d > 0 ? `+${r.d}%` : `${r.d}%`;
    const cauts = [];
    if (d.st == 7) cauts.push("IMD still uses Delhi's older district list; matched by name, so the area may differ from today's district.");
    if (nm0(r.nm) !== nm0(d.name)) cauts.push(`IMD lists this district as "${r.nm}".`);
    return `<article class="card" id="raincard">${T}<div class="val">${IN(r.a)} <small>mm since 1 Oct</small></div><div class="rank">Normal ${IN(r.n)} mm · ${dep} (${RCAT[r.c] || r.c})</div>${src}${cauts.map(x => `<div class="caut">⚠ ${esc(x)}</div>`).join("")}</article>`;
  }
  // ---------------- v3.2: officer names, shown only while our check is under 30 days old (computed on the viewer's clock) ----------------
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const isoDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  const fmtISO = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}` : ""; };
  const OFF_MAX_DAYS = 30;
  function istTodayUTC() { const n = new Date(Date.now() + 330 * 60000); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()); }
  function offAgeDays(iso) { const t = isoDay(iso); return isNaN(t) ? Infinity : Math.round((istTodayUTC() - t) / 86400000); }
  function offLabel(o) {
    const t = (o.t || "").toLowerCase();
    if (o.p === "collector") return /deputy commissioner/.test(t) ? "Deputy Commissioner" : /district commissioner/.test(t) ? "District Commissioner" : (/collector/.test(t) ? "Collector" : /magistrate|\bdm\b/.test(t) ? "District Magistrate" : "Collector");
    if (o.p === "sp") return /senior|\bsr\b|ssp|s\.s\.p/.test(t) ? "Senior Superintendent of Police" : /rural/.test(t) ? "Superintendent of Police (Rural)" : "Superintendent of Police";
    if (o.p === "cp") return "Commissioner of Police";
    if (o.p === "judge") return /principal|prl|\bpr\b/.test(t) ? "Principal District & Sessions Judge" : "District & Sessions Judge";
    return o.p;
  }
  const OFF_GENERIC = { collector: "Collector / District Magistrate", sp: "Superintendent of Police", cp: "Commissioner of Police", judge: "District & Sessions Judge" };
  function officersHTML(c, kind) {
    const list = (c.o || []).filter(o => kind === "judge" ? o.p === "judge" : o.p !== "judge");
    if (!list.length) return "";
    const rows = list.map(o => {
      if (o.k) return `<li><b>${esc(OFF_GENERIC[o.p] || o.p)}:</b> <span class="null">name not shown</span> <small>Two official sources name different people. Check the official page.</small></li>`;
      if (o.f) return `<li><b>${esc(OFF_GENERIC[o.p] || o.p)}:</b> <span class="null">name not shown</span> <small>A State transfer order dated ${esc(fmtISO(o.fd))} names this post, so the page may be out of date. Check the official page.</small></li>`;
      const age = offAgeDays(o.c);
      if (!(age >= -1 && age <= OFF_MAX_DAYS)) return `<li><b>${esc(offLabel(o))}:</b> <span class="null">see the official page</span> <small>(our last check, ${esc(fmtISO(o.c))}, is more than ${OFF_MAX_DAYS} days old)</small></li>`;
      return `<li><b>${esc(offLabel(o))}:</b> ${esc(o.n)} <small>(checked ${esc(fmtISO(o.c))}, ${ext(o.u, "source")})</small></li>`;
    }).join("");
    return `<ul class="offs">${rows}</ul>`;
  }
  function contactHTML(d, c, meta) {
    const chk = `<span class="badge">checked ${esc(meta.checked)}</span>`;
    let h = `<section class="ccard" aria-labelledby="ct-h"><h3 id="ct-h">${tr("ct.h", "Who to contact")} ${curLang() === "en" ? '<span class="hi" lang="hi">किससे संपर्क करें</span>' : ""}</h3>`;
    // district administration
    h += `<h4>${tr("ct.admin", "District administration")}</h4>`;
    if (c.w) {
      const y = yearOf(c.wd), old = y && y < 2024;
      const offs = officersHTML(c, "admin");
      h += offs + `<p>${ext(c.w, "Officers and office contacts (Who's Who)")} <small>on the official district website</small></p>
        <div class="meta">${c.wd ? `Page says last updated <b>${esc(c.wd)}</b> · ` : "Page shows no update date · "}${chk}</div>${old ? `<div class="caut">⚠ The page footer says it was last updated in ${y}. Footers are often out of date, but confirm on the page or call the office.</div>` : ""}`;
    } else if (c.h) {
      h += `<p>${ext(c.h, "Official district website")}</p><div class="meta">No Who's Who page found on it${d.st == 8 ? " (Rajasthan's district sites load as an app, so we couldn't check for one)" : ""} · ${chk}</div>`;
      if (c.hu) h += `<div class="caut">⚠ Listed in the State's official district-site directory, but it could not be opened when checked.</div>`;
      if (meta.portal) h += `<div class="meta">State portal: ${ext(meta.portal, esc(meta.portal.replace(/^https?:\/\/(www\.)?/, "")))}</div>`;
    } else {
      h += `<p>No district website found yet (new district or site not reachable).</p>${meta.portal ? `<div class="meta">State portal: ${ext(meta.portal, esc(meta.portal.replace(/^https?:\/\/(www\.)?/, "")))}</div>` : ""}<div class="meta">${chk}</div>`;
    }
    h += `<div class="meta offnote">Officers are transferred often; confirm on the official page.${(c.o || []).some(o => o.n) ? ` Names are read from the official page and shown only for ${OFF_MAX_DAYS} days after we checked; after that only the post and link are shown.` : ""}</div>`;
    // MPs
    const mp = c.mp || [];
    h += `<h4>${mp.length > 1 ? tr("ct.mps", "Your Lok Sabha MPs") : tr("ct.mp", "Your Lok Sabha MP")}</h4>`;
    if (c.mh === "delhi_all") h += `<div class="caut">⚠ The official seat-to-district list does not yet cover Delhi's re-drawn districts, so all 7 Delhi MPs are shown. ${ext("https://electoralsearch.eci.gov.in/", "Find your exact seat (ECI)")}</div>`;
    else if (mp.length > 1) h += `<div class="meta">This district is split across ${mp.length} Lok Sabha seats. ${ext("https://electoralsearch.eci.gov.in/", "Find your exact seat (ECI)")}</div>`;
    h += `<ul class="mps">` + mp.map(m => m.v ? `<li><b>${esc(m.pc)}</b> seat: <span class="null">vacant</span> <small>(no sitting member on sansad.in)</small></li>`
      : `<li><b>${esc(m.n)}</b> <small>${esc(m.p || "")}</small><br><small>${esc(m.pc)} seat${m.s ? " (also covers other districts)" : ""}</small>${(m.e && m.e.length) ? `<br>${[...new Set(m.e)].map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join(", ")}` : ""}</li>`).join("") + `</ul>`;
    h += `<div class="meta"><span class="badge">sansad.in · ${esc(meta.sansad_fetched.split("-").reverse().join("."))}</span> Official @sansad.in email only. Seats matched to districts with LGD's constituency mapping.</div>`;
    // complaints + helplines
    h += `<h4>${tr("ct.compl", "Complaints and RTI")}</h4><ul class="links"><li>${ext("https://pgportal.gov.in/", "CPGRAMS")} <small>complaints to any central ministry</small></li>`;
    if (meta.griev) h += `<li>${ext(meta.griev[1], esc(meta.griev[0]))} <small>${esc(meta.state.replace(/ And /g, " and "))} grievance portal</small></li>`;
    h += `<li>${ext("https://rtionline.gov.in/", "RTI Online")} <small>central public authorities only; State RTI goes to the State's own portal or office</small></li></ul>`;
    h += `<h4>${tr("ct.help", "Helplines")}</h4><ul class="help">${[["112", "Emergency (police, fire, ambulance)"], ["1098", "Child helpline"], ["181", "Women helpline"], ["1930", "Cyber fraud"], ["15100", "Free legal aid (NALSA)"]].map(([n, t]) => `<li><a href="tel:${n}" class="tel">${n}</a> ${tr("help." + n, t)}</li>`).join("")}</ul>
      <div class="meta">Cyber complaints can also be filed at ${ext("https://cybercrime.gov.in/", "cybercrime.gov.in")}.</div></section>`;
    // services
    let s = `<section class="ccard" aria-labelledby="sv-h"><h3 id="sv-h">${tr("sv.h", "Services")} ${curLang() === "en" ? '<span class="hi" lang="hi">सेवाएँ</span>' : ""}</h3><h4>${tr("sv.courts", "Courts and free legal help")}</h4><ul class="links">`;
    (c.ct || []).forEach(x => s += `<li>${ext(x.u, esc(x.n.replace(/\s*-\s*[^-]+$/, "") || "District court"))} <small>cause lists, case status</small></li>`);
    const jud = officersHTML(c, "judge"); if (jud) s += `</ul>${jud}<ul class="links">`;
    if (!(c.ct || []).length) s += `<li>${ext("https://services.ecourts.gov.in/ecourtindia_v6/", "eCourts services")} <small>case status for every district court</small></li>`;
    s += `<li>${ext("https://njdg.ecourts.gov.in/njdgnew/index.php", "National Judicial Data Grid")} <small>pending cases, pick State and district</small></li>
      <li>${ext("https://nalsa.gov.in/", "NALSA")} <small>free legal aid via your District Legal Services Authority; call <a href="tel:15100">15100</a></small></li>
      <li>${ext("https://www.tele-law.in/", "Tele-Law")} <small>free legal advice by video at Common Service Centres</small></li></ul>`;
    const bk = c.bk, bm = meta.bank;
    if (bm) {
      s += `<h4>${tr("sv.bank", "Bank branches")}</h4>`;
      if (bk) {
        s += `<div class="bank"><span class="bn">${IN(bk.n)}</span> <small>bank branches in the district</small></div>`;
        if (bk.pl != null) s += `<div class="meta"><b>${IN(bk.pl)}</b> per lakh people (uses Census 2011 population, re-aggregated to today's boundary)${bk.rk ? ` · rank <b>${bk.rk}</b> of ${bk.of} in the State` : ""}</div>`;
        if (bk.old) s += `<div class="caut">⚠ RBI still files Delhi's branches under the older district list, so this count may cover a different area than today's district. Per-lakh figure and rank are not shown.</div>`;
      } else s += `<div class="meta">No branches listed for this district in RBI's locator (it may still be counted under the older parent district).</div>`;
      s += `<div class="meta"><span class="badge">as of ${esc(bm.as_of)}</span> ${ext(bm.url, "RBI DBIE Banking Outlet &amp; ATM Locator")}, branches and extension counters of commercial, regional rural, small finance, payments, local area and foreign banks. Cooperative banks are not included.</div>`;
    }
    s += `<h4>${tr("sv.nearby", "Find nearby")}</h4><ul class="links"><li>${ext("https://www.indiapost.gov.in/locate-postoffice", "Post offices")} <small>India Post locator</small></li>
      <li>${ext("https://kys.udiseplus.gov.in/", "Schools")} <small>UDISE+ Know Your School</small></li>
      <li>${ext("https://data.rbi.org.in/#/banking-outlet", "Find a bank branch or ATM")} <small>RBI locator</small></li>
      <li>${ext("https://ndap.niti.gov.in/", "District datasets")} <small>NITI Aayog NDAP</small></li></ul>
      <div class="meta">Counts of post offices, schools and health centres are not shown yet: see Sources for why. Links ${chk}</div></section>`;
    return h + s;
  }
  function fillContact(d) {
    const box = $("#contactbox"); if (!box) return;
    loadContact(d.st).then(j => {
      if (S.sel !== d.code) return;
      const c = j.d[d.code] || {};
      const rc = $("#raincard"); if (rc) rc.outerHTML = rainCard(d, c, j.meta);
      box.innerHTML = contactHTML(d, c, j.meta); box.removeAttribute("aria-busy");
      document.dispatchEvent(new CustomEvent("civ:contact", { detail: { code: d.code, c, meta: j.meta } }));
    }).catch(() => { if (S.sel !== d.code) return; box.innerHTML = `<div class="dbox">Contact details could not load. Check your connection and reopen the district.</div>`; const rc = $("#raincard"); if (rc) rc.querySelector(".val").textContent = "Could not load"; });
  }

  // ---------------- bottom sheet (phones) ----------------
  const panel = $("#panel"); let sheetState = "min";
  const sheetPx = st => { const vh = window.innerHeight, top = $("main").getBoundingClientRect().top; return st === "full" ? vh - top - 8 : st === "peek" ? Math.round(vh * 0.46) : 64; };
  function placeLegend() { const lg = $("#legend"); if (!isMobile()) { lg.style.bottom = ""; lg.hidden = false; return; }
    setTimeout(() => { const w = $("#mapwrap").getBoundingClientRect(), t = panel.getBoundingClientRect().top; const cov = Math.max(0, w.bottom - t); lg.hidden = cov > w.height - 120; lg.style.bottom = (cov + 22) + "px"; }, 240); }
  function sheet(st) { if (!isMobile()) { panel.style.height = ""; placeLegend(); return; } sheetState = st; panel.classList.toggle("min", st === "min"); panel.style.height = sheetPx(st) + "px"; panel.dataset.state = st;
    if (st !== "full") $("#panelbody").scrollTop = 0; placeLegend(); setTimeout(() => { if (S.mode === "district" && S.sel && map && st !== "full") applySel(true); }, 260); }
  (() => { const g = $("#grab"); let st = null;
    g.addEventListener("pointerdown", e => { if (!isMobile()) return; try { g.setPointerCapture(e.pointerId); } catch (_) { } st = { y: e.clientY, h: panel.getBoundingClientRect().height, moved: false }; panel.classList.add("dragging"); });
    g.addEventListener("pointermove", e => { if (!st) return; const dy = st.y - e.clientY; if (Math.abs(dy) > 5) st.moved = true; panel.style.height = Math.max(64, Math.min(sheetPx("full"), st.h + dy)) + "px"; });
    const up = e => { if (!st) return; panel.classList.remove("dragging"); const h = panel.getBoundingClientRect().height;
      if (!st.moved) sheet(sheetState === "min" ? "peek" : sheetState === "peek" ? "full" : "min");
      else { const opts = ["min", "peek", "full"].map(s => [s, Math.abs(sheetPx(s) - h)]).sort((a, b) => a[1] - b[1]); sheet(opts[0][0]); } st = null; };
    g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sheet(sheetState === "min" ? "peek" : sheetState === "peek" ? "full" : "min"); } }); })();

  // ---------------- search (prefix first, aliases) ----------------
  const norm = s => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
  // VL-2: keep letters, vowel signs and other marks of every script (Kannada, Devanagari ...), drop spaces/punctuation.
  const unorm = s => String(s).normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  const IDX = [];
  const LIDX = []; // local-script names: { code, k, label, st }
  Object.values(DIST).forEach(d => IDX.push({ code: d.code, k: norm(d.name), label: esc(d.name), st: d.st }));
  const byName = {}; Object.values(DIST).forEach(d => byName[d.name + "|" + d.st] = d.code);
  (D.aliases || []).forEach(([a, n, s]) => { const c = byName[n + "|" + s]; if (c) IDX.push({ code: c, k: norm(a), label: `${esc(a)} <small>→ ${esc(n)}</small>`, st: s }); });
  (() => { const L = window.CIV_LOCAL_NAMES; if (!L) return;
    ["kn", "hi"].forEach(lg => {
      Object.entries((L.districts || {})[lg] || {}).forEach(([c, n]) => { const d = DIST[c]; if (d) LIDX.push({ code: d.code, k: unorm(n), label: `${esc(d.name)} <small>· ${esc(n)}</small>`, st: d.st }); });
      Object.entries((L.states || {})[lg] || {}).forEach(([st, n]) => { const k = unorm(n); Object.values(DIST).forEach(d => { if (String(d.st) === String(st)) LIDX.push({ code: d.code, k, label: esc(d.name), st: d.st, state: true }); }); });
    });
    // Short everyday names: "ಬೆಂಗಳೂರು" / "बेंगलुरु" alone means Bengaluru (Urban first, then Rural, then South).
    [["ಬೆಂಗಳೂರು", [525, 526, 631]], ["बेंगलुरु", [525, 526, 631]], ["बंगलुरु", [525, 526, 631]], ["बंगलौर", [525, 526, 631]], ["बैंगलोर", [525, 526, 631]]].forEach(([a, codes]) => codes.forEach((c, i) => { const d = DIST[c]; if (d) LIDX.push({ code: c, k: unorm(a), label: esc(d.name), st: d.st, ord: i }); }));
  })();
  function searchLocal(q) {
    q = unorm(q); if (!q) return [];
    const best = {};
    LIDX.forEach(e => { let sc = null; if (e.k === q) sc = 0; else if (e.k.startsWith(q)) sc = 1; else if (q.length >= 2 && e.k.includes(q)) sc = 3;
      if (e.state && sc != null) sc += 4;
      if (sc != null && (!best[e.code] || sc < best[e.code].sc)) best[e.code] = { ...e, sc }; });
    return Object.values(best).sort((a, b) => a.sc - b.sc || (a.ord ?? 9) - (b.ord ?? 9) || a.code - b.code).slice(0, 12);
  }
  function search(q) {
    if (/[^\x00-\x7f]/.test(String(q)) && /[\p{L}\p{M}]/u.test(String(q))) { const lr = searchLocal(q); if (lr.length || !norm(q)) return lr; }
    q = norm(q); if (q.length < 2) return [];
    const best = {};
    IDX.forEach(e => { let sc = null; if (e.k === q) sc = 0; else if (e.k.startsWith(q)) sc = 1; else if (e.k.split(" ").some(w => w.startsWith(q))) sc = 2; else if (norm(sname(e.st)).startsWith(q)) sc = 4; else if (q.length >= 3 && e.k.includes(q)) sc = 3;
      if (sc != null && (!best[e.code] || sc < best[e.code].sc)) best[e.code] = { ...e, sc }; });
    return Object.values(best).sort((a, b) => a.sc - b.sc || a.k.localeCompare(b.k)).slice(0, 12);
  }
  let resIdx = -1;
  function showResults(list) { const R = $("#results"); resIdx = -1;
    if (!list) { R.classList.remove("open"); R.innerHTML = ""; $("#search").setAttribute("aria-expanded", "false"); return; }
    R.innerHTML = list.length ? list.map((e, i) => `<button type="button" role="option" id="r${i}" data-c="${e.code}">${e.label} <small>· ${sname(e.st)}</small></button>`).join("") : `<div class="none">No district found. Try another spelling, or the State name.</div>`;
    R.classList.add("open"); $("#search").setAttribute("aria-expanded", "true"); }
  $("#search").addEventListener("input", e => { const q = e.target.value; showResults((norm(q).length < 2 && unorm(q).length < 2) ? null : search(q)); });
  $("#search").addEventListener("keydown", e => { const bs = $$("#results button");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!bs.length) return; resIdx = (resIdx + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle("active", i === resIdx)); $("#search").setAttribute("aria-activedescendant", "r" + resIdx); }
    else if (e.key === "Enter") { e.preventDefault(); const b = bs[Math.max(0, resIdx)]; if (b) b.click(); }
    else if (e.key === "Escape") { showResults(null); } });
  $("#results").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; showResults(null); $("#search").value = ""; $("#search").blur(); select(+b.dataset.c, { fly: true }); });
  document.addEventListener("pointerdown", e => { if (!e.target.closest("#searchbox")) showResults(null); });

  // ---------------- modals ----------------
  let lastFocus = null;
  function modal(kind) {
    let html = "";
    if (kind === "sources") {
      html = `<h2 id="modal-title">Sources</h2><div class="dbox"><b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product. Data has been checked against government sources.</div>
      <p>Every number and boundary comes from a Government of India source. A cached copy of each downloaded file (with download date and checksum) is kept with the build.</p>
      <table><tr><th>Layer</th><th>Dataset</th><th>Publisher</th><th>URL</th><th>Year</th><th>Licence / attribution</th></tr>` +
      SRC.map(s => `<tr><td>${esc(s.layer)}</td><td>${esc(s.dataset)}</td><td>${esc(s.publisher)}</td><td>${String(s.url).split(" ; ").map(u => u.startsWith("http") ? `<a href="${esc(u.split(" ")[0])}" target="_blank" rel="noopener">${esc(u.length > 60 ? u.slice(0, 57) + "…" : u)}</a>` : esc(u)).join("<br>")}</td><td>${esc(s.year)}</td><td>${esc(s.licence)}</td></tr>`).join("") + `</table>
      <h3>Background street map (optional)</h3><p>The "Streets" switch adds OpenFreeMap vector tiles (© OpenMapTiles, data © OpenStreetMap contributors) as a background picture only. Its boundary lines and country/State labels are switched off, place labels in Jammu & Kashmir and Ladakh are hidden, and the Survey of India outline is drawn on top. No number comes from it. Map drawing: MapLibre GL JS.</p>
      <h3>Looked at but not used</h3><ul>${SKIP.map(x => `<li><b>${esc(x.source)}</b> (${esc(x.publisher)}): ${esc(x.why)}</li>`).join("")}</ul><p><small>Version ${esc(D.version || "")}. <a href="#" data-open="about">What changed</a></small></p>`;
    } else {
      const c = D.coverage || {};
      html = `<h2 id="modal-title">About this map</h2><div class="dbox"><b>AI-built and AI-developed: mistakes are possible.</b> Not an official Government of India product. Data has been checked against government sources.</div>
      <p>Find your district and see how it is doing on water, electricity, jobs, farming and income, in plain words, with the year and the government source of every number. Ranks show where a district stands in its State and in India (1 = highest value); they are not verdicts.</p>
      <h3>Two map types</h3><ul><li><b>District map:</b> the real district outlines (Survey of India boundaries, grouped into the ${c.lgd_districts || 790} districts of the live LGD list). ${Object.keys(NOP).length} new Ladakh districts have no official boundary yet; they are shown hatched on the area where their villages are.</li>
      <li><b>Civ view:</b> a Civilization-style map of equal-area tiles (${(META.hex_km2_target || 1770).toLocaleString("en-IN")} km² each), mostly from Census 2011.</li></ul>
      <h3>Reading the cards</h3><ul><li>Each card shows the value, its year, its source and its rank. <span class="badge old">older data</span> marks figures from 2011 or a fallback.</li><li>NFHS-6 results are provisional. PLFS district rates can have high sampling error (marked). Tap-water figures are as reported by the ministry for rural homes. District GDP is published by only a few States; elsewhere the card shows the State figure.</li>
      <li>Population is Census 2011 added up within today's district boundary, so it can differ from the 2011 figure for an older district of the same name.</li><li>Hindi card titles are machine-assisted; corrections are welcome.</li></ul>
      <h3>Not included on purpose</h3><p>No caste, religion, crime or election-candidate data, and no "best district" score.</p>
      <h3>What changed</h3><div class="chlog">${(D.changelog || "").split("\n").filter(l => !l.startsWith("# ")).slice(0, 60).map(l => l.startsWith("## ") ? `<h4>${esc(l.slice(3))}</h4>` : l.startsWith("- ") ? `<p>• ${esc(l.slice(2)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</p>` : "").join("")}</div>
      <p><small>Version ${esc(D.version || "")}. Built ${esc(META.built || "")} IST.</small></p>`;
    }
    lastFocus = document.activeElement; $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); $("#modal .close").focus();
  }
  function showModal(html) { lastFocus = document.activeElement; $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); $("#modal .close").focus(); }
  function closeModal() { if ($("#modal").classList.contains("hidden")) return; $("#modal").classList.add("hidden"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  document.addEventListener("click", e => { const t = e.target.closest("[data-open]"); if (t && (t.dataset.open === "sources" || t.dataset.open === "about")) { e.preventDefault(); modal(t.dataset.open); } });
  $("#modal .close").onclick = closeModal; $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#modal").classList.contains("hidden")) closeModal(); else if (S.sel && document.activeElement !== $("#search")) clearSel(); }
    if (e.key === "Tab" && !$("#modal").classList.contains("hidden")) { const f = $$("#modal button, #modal a[href], #modal input, #modal select, #modal textarea"); if (!f.length) return; const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
  window.addEventListener("hashchange", () => { const prev = S.sel; readHash(); if (S.sel && S.sel !== prev) select(S.sel, { fly: true }); });
  document.addEventListener("civ:lang", () => { renderLenses(); legend(); renderPanel(); });

  // ---------------- resize ----------------
  new ResizeObserver(() => { if (S.mode === "civ" && hexReady) { hexDraw(); } if (map) map.resize(); }).observe($("#mapwrap"));
  let lastMobile = isMobile();
  window.addEventListener("resize", () => { const m = isMobile(); if (m !== lastMobile) { lastMobile = m; sheet(S.sel ? "peek" : "min"); } else if (m) panel.style.height = sheetPx(sheetState) + "px"; });

  // ---------------- start ----------------
  renderLenses(); legend(); renderPanel(); sheet(S.sel ? "peek" : "min"); syncBasemapBtn();
  if (S.mode === "civ") setMode("civ"); else if (isMobile() && S.sel) deferMap(); else startMap();
  window.CIVAPP = { pt: code => { const f = FEAT[code]; if (!f || !map) return null; const p = map.project([f.properties.lx, f.properties.ly]), r = $("#dmap").getBoundingClientRect(); return [r.left + p.x, r.top + p.y]; },
    hexpt: id => { const h = byId && byId[id]; if (!h) return null; const r = cv.getBoundingClientRect(); return [r.left + X(h.cx), r.top + Y(h.cy)]; }, select, clearSel, setMode, setBasemap, sheet, search, state: () => ({ ...S, mapReady, hexReady, sheet: sheetState }), setLens: id => { const b = document.querySelector(`[data-l="${id}"]`); if (b) b.click(); }, modal, showModal, closeModal, loadContact, D, esc, people, IN, sname, tr, ranks };
})();
