/* India Civ Map v2.1. Static app; data in data/bundle.js (window.CIV). AI-built: see About. */
(function () {
  const D = window.CIV, H = D.hexes.hexes, META = D.hexes.meta, DIST = D.districts, ST = D.states, SRC = D.sources.used || D.sources, SKIP = D.sources.skipped || [];
  const $ = s => document.querySelector(s);
  const cv = $("#map"), ctx = cv.getContext("2d");
  const fmt = n => n == null ? '<span class="null">no data</span>' : Math.round(n).toLocaleString("en-IN");
  const pct = n => n == null ? '<span class="null">no data</span>' : n.toFixed(1) + "%";
  const sname = c => (ST[c] || {}).name || "?";
  // ---------- geometry ----------
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  H.forEach(h => { h.poly.forEach(([x, y]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); });
    h.cx = h.poly.reduce((a, p) => a + p[0], 0) / 6; h.cy = h.poly.reduce((a, p) => a + p[1], 0) / 6; });
  const byId = Object.fromEntries(H.map(h => [h.id, h]));
  let view = { s: 1, tx: 0, ty: 0 };
  function fit() { const W = cv.clientWidth, Hh = cv.clientHeight; const s = Math.min(W / (maxx - minx), Hh / (maxy - miny)) * 0.94;
    view = { s, tx: W / 2 - s * (minx + maxx) / 2, ty: Hh / 2 + s * (miny + maxy) / 2 }; }
  const X = x => view.tx + view.s * x, Y = y => view.ty - view.s * y;
  // ---------- lenses ----------
  const SEQ = { food: ["#2b3a22", "#3f6b2e", "#5f9a3a", "#8cc24a", "#c3e06a", "#f0f59a"], prod: ["#2e2620", "#5a3d22", "#8a5a2b", "#b97a32", "#e09f42", "#ffd27a"],
    sci: ["#1d2533", "#21406e", "#2b62a8", "#3d8bd8", "#6fb6f0", "#b9e2ff"], cult: ["#251f2e", "#4a2f63", "#71408f", "#9a55b8", "#c77fd8", "#f0b8f5"],
    gold: ["#2a2a2a", "#5b4a17", "#8a6d1c", "#b98f22", "#e0b24a", "#ffe08a"], pop: ["#22252b", "#4b3b5e", "#7a4b78", "#b0587a", "#e07a68", "#ffc37a"],
    work: ["#1f2a2a", "#1f4a48", "#22706a", "#2f978a", "#5cc0a8", "#a6ecd2"], amen: ["#2a2630", "#4a3a68", "#6a56a0", "#8b79c8", "#b5a6e8", "#e0d8ff"], unemp: ["#2a2222", "#5a2a2a", "#8a3433", "#b8463d", "#e06a4f", "#ffa27a"] };
  const LENSES = [
    { id: "civ", name: "🏛 Civ view (strongest yield)" }, { id: "pol", name: "🗺 States & UTs" },
    { id: "pop", name: "👥 Population (2011)", key: "pop" }, { id: "food", name: "🌾 Food: rice + wheat 2024-25 (or 2011 sown area)", key: "food" },
    { id: "prod", name: "⚙ Production: non-farm workers", key: "prod" }, { id: "sci", name: "🔬 Science: literates", key: "sci" },
    { id: "cult", name: "🎭 Culture: ASI monuments", key: "cult" }, { id: "gold", name: "💰 Gold: GDP per person (district where published)", key: "gold" },
    { id: "work", name: "👷 Work: worker population ratio (PLFS 2025)", key: "work" }, { id: "unemp", name: "📉 Unemployment rate (PLFS 2025)", key: "unemp" },
    { id: "amen", name: "🏠 Amenities: electricity + drinking water (NFHS-6, provisional)", key: "amen" } ];
  let lens = "civ", sel = null, hi = new Set();
  const stColors = {}; Object.keys(ST).forEach((c, i) => stColors[c] = `hsl(${(i * 137.5) % 360} 35% 38%)`);
  function color(h) {
    if (lens === "pol") return stColors[h.st];
    if (lens === "civ") {
      const y = h.y, k = ["food", "prod", "sci", "cult"].reduce((a, b) => y[b] > y[a] ? b : a, "food");
      if (!h.pop && !h.sown) return "#3a3f47";
      return SEQ[k][Math.max(1, y[k])];
    }
    const L = LENSES.find(l => l.id === lens), v = h.y[L.key];
    if (lens === "gold" && h.gs === "s" && !ST[h.st].gsdp["Per Capita GSDP (Rs.)"]) return "#3a3f47";
    if ((lens === "work" || lens === "unemp" || lens === "amen" || lens === "food") && !v) return "#3a3f47";
    if (h.pop == null && !["gold", "work", "unemp", "amen"].includes(lens)) return "#3a3f47";
    return SEQ[L.key][v];
  }
  function legend() {
    const L = LENSES.find(l => l.id === lens); let html = `<b>${L.name}</b><br>`;
    if (lens === "civ") html += ["food:🌾 Food", "prod:⚙ Production", "sci:🔬 Science", "cult:🎭 Culture"].map(s => { const [k, n] = s.split(":"); return `<span class="sw" style="background:${SEQ[k][4]}"></span>${n}`; }).join(" ") + `<br>Tile colour = its strongest yield; brighter = higher.`;
    else if (lens === "pol") html += "Official Survey of India State/UT outline drawn on top.";
    else { html += [1, 2, 3, 4, 5].map(i => `<span class="sw" style="background:${SEQ[L.key][i]}"></span>${i}`).join(" ") + ` <span class="sw" style="background:#3a3f47"></span>no data`;
      const pb = META.plfs_bins || {}, gb = META.gold_bins_rs || [];
      if (lens === "gold") html += `<br>1–5 = which fifth of State GSDP per capita the value falls in (cut points ₹${gb.map(x => x.toLocaleString("en-IN")).join(", ₹")}). Tiles in Maharashtra, Rajasthan, Karnataka and Kerala use their district's per-capita GDDP 2024-25 (State DES). Tiles in Uttar Pradesh use 2021-22 GDDP (tentative, UP DES) turned into a per-person figure with Census 2011 population — UP DES did not publish a per-capita column, so this is labelled as computed and is <b>not comparable</b> to the 2024-25 States. Everywhere else uses State GSDP per capita (MoSPI). Not strictly comparable across States or years.`;
      else if (lens === "food") html += `<br>Most tiles: 1–5 = fifth of <b>2024-25 rice + wheat production</b> on the tile (lakh tonnes, seasons summed; DES / UPAg, MoA&FW, agricultural year 2024-25). District totals are spread to tiles by where that district's farmland is (same village weights as before). Tiles are equal-area, so this is the amount on the tile. <b>Older data (Census 2011):</b> States with no 2024-25 rice or wheat file (Telangana, Delhi, Ladakh, Chandigarh, Lakshadweep, DNH&amp;DD; Manipur and Meghalaya files stop at 2023-24), and a few unmatched districts, use 2011 net sown area instead. Their 1–5 are fifths of sown area among those tiles only, a different measure, and are <b>not comparable</b> to the production scale. Maize, sugarcane and cotton are not used in this lens (coverage is incomplete).`;
      else if (lens === "work") html += `<br>1–5 = fifth among PLFS 2025 district estimates of workers per 100 people aged 15+ (cut points ${(pb.wpr || []).join(", ")}). Grey = no district estimate (UT-level only, district created later, or frame changed).`;
      else if (lens === "amen") html += `<br>Average of two NFHS-6 (2023-24, <b>provisional</b>) district figures: share of people living in households with electricity and with an improved drinking-water source. Fixed bands: 1 under ${(META.amenities_cuts || [])[0]}%, 2 up to ${(META.amenities_cuts || [])[1]}%, 3 up to ${(META.amenities_cuts || [])[2]}%, 4 up to ${(META.amenities_cuts || [])[3]}%, 5 above. Grey = not covered (Manipur not released; Delhi re-drawn; a few districts built from several older ones). Some districts show their parent district's value: see the panel.`;
      else if (lens === "unemp") html += `<br>1–5 = fifth among PLFS 2025 district unemployment rates, age 15+ (cut points ${(pb.ur || []).join(", ")}%); brighter = higher. Many district rates carry high sampling error: check the * mark in the panel.`;
      else html += `<br>Yield 1–5 = quintile among tiles.`; }
    html += `<br><small>Every tile covers ${META.hex_km2_target.toLocaleString("en-IN")} km² (equal-area grid).</small>`;
    $("#legend").innerHTML = html;
  }
  // ---------- draw ----------
  function path(poly) { ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.closePath(); }
  function draw() {
    const dpr = window.devicePixelRatio || 1; cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b1a26"; ctx.fillRect(0, 0, cv.clientWidth, cv.clientHeight);
    H.forEach(h => { path(h.poly); ctx.fillStyle = color(h); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 0.6; ctx.stroke(); });
    // official outline (Survey of India State/UT boundaries)
    ctx.strokeStyle = "rgba(240,230,200,.75)"; ctx.lineWidth = 1;
    Object.values(ST).forEach(s => s.rings.forEach(r => { ctx.beginPath(); r.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))); ctx.stroke(); }));
    // highlight
    H.forEach(h => { if (hi.has(h.id) || (sel && sel.id === h.id)) { path(h.poly); ctx.strokeStyle = sel && sel.id === h.id ? "#fff" : "#ffd24a"; ctx.lineWidth = 2.2; ctx.stroke(); } });
    const hexpx = view.s * 26;
    // yield pips when zoomed
    if (hexpx > 34) H.forEach(h => { const ys = ["food", "prod", "sci", "cult"]; const cols = { food: "#9fd65a", prod: "#e7a04a", sci: "#6fb6f0", cult: "#d08ce0" };
      ys.forEach((k, j) => { for (let i = 0; i < h.y[k]; i++) { ctx.fillStyle = cols[k]; ctx.fillRect(X(h.cx) - 12 + i * 5, Y(h.cy) + 6 + j * 4, 3.5, 3); } }); });
    // wonders
    H.forEach(h => { if (h.w.length) { ctx.font = `${Math.max(10, Math.min(22, hexpx * 0.5))}px serif`; ctx.textAlign = "center"; ctx.fillStyle = "#ffe08a"; ctx.fillText("★", X(h.cx), Y(h.cy) - (hexpx > 34 ? 4 : -4)); } });
    // labels
    if (hexpx > 18) { ctx.font = `${Math.min(13, 6 + hexpx * 0.12)}px Georgia`; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.shadowColor = "#000"; ctx.shadowBlur = 3;
      const done = new Set();
      H.forEach(h => { if (h.own == null || done.has(h.own)) return; const d = DIST[h.own]; if (!d) return;
        const own = (d.own_hexes || []).map(i => byId[i]).filter(Boolean); if (!own.length) return;
        const cx = own.reduce((a, t) => a + t.cx, 0) / own.length, cy = own.reduce((a, t) => a + t.cy, 0) / own.length;
        let best = own[0], bd = 1e18; own.forEach(t => { const dd = (t.cx - cx) ** 2 + (t.cy - cy) ** 2; if (dd < bd) { bd = dd; best = t; } });
        if (best.id !== h.id && own.includes(h)) { /* label at central tile */ }
        done.add(h.own); ctx.fillText(d.name, X(best.cx), Y(best.cy) - (hexpx > 34 ? 10 : 0)); });
      ctx.shadowBlur = 0; }
    else { ctx.font = "12px Georgia"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.shadowColor = "#000"; ctx.shadowBlur = 3;
      const acc = {}; H.forEach(h => { (acc[h.st] = acc[h.st] || []).push(h); });
      Object.entries(acc).forEach(([c, hs]) => { if (hs.length < 25) return; const x = hs.reduce((a, t) => a + t.cx, 0) / hs.length, y = hs.reduce((a, t) => a + t.cy, 0) / hs.length; ctx.fillText(sname(c), X(x), Y(y)); });
      ctx.shadowBlur = 0; }
  }
  // ---------- interaction ----------
  function pick(mx, my) { const x = (mx - view.tx) / view.s, y = (view.ty - my) / view.s; let best = null, bd = 1e18;
    H.forEach(h => { const d = (h.cx - x) ** 2 + (h.cy - y) ** 2; if (d < bd) { bd = d; best = h; } }); return bd < 30 * 30 ? best : null; }
  let drag = null;
  cv.addEventListener("mousedown", e => drag = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false });
  window.addEventListener("mouseup", e => { if (drag && !drag.moved) { const r = cv.getBoundingClientRect(); const h = pick(e.clientX - r.left, e.clientY - r.top); if (h) select(h); } drag = null; });
  cv.addEventListener("mousemove", e => { const r = cv.getBoundingClientRect();
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; view.tx = drag.tx + dx; view.ty = drag.ty + dy; draw(); return; }
    const h = pick(e.clientX - r.left, e.clientY - r.top), tip = $("#hover");
    if (h) { const d = DIST[h.own]; tip.style.display = "block"; tip.style.left = (e.clientX - r.left + 14) + "px"; tip.style.top = (e.clientY - r.top + 10) + "px";
      tip.innerHTML = `<b>${d ? d.name : "No LGD district data"}</b>, ${sname(h.st)}${h.w.length ? "<br>★ " + h.w.join("<br>★ ") : ""}`; } else tip.style.display = "none"; });
  cv.addEventListener("wheel", e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  function zoomAt(mx, my, f) { view.tx = mx - (mx - view.tx) * f; view.ty = my - (my - view.ty) * f; view.s *= f; draw(); }
  $("#zin").onclick = () => zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1.4); $("#zout").onclick = () => zoomAt(cv.clientWidth / 2, cv.clientHeight / 2, 1 / 1.4);
  $("#zreset").onclick = () => { fit(); draw(); };
  function flyTo(h, zoom = 5) { fit(); const f = zoom; view.s *= f; view.tx = cv.clientWidth / 2 - view.s * h.cx; view.ty = cv.clientHeight / 2 + view.s * h.cy; draw(); }
  function bestTile(d) { const ids = (d.own_hexes && d.own_hexes.length ? d.own_hexes : d.hexes) || [];
    const ts = ids.map(i => byId[i]).filter(Boolean); if (!ts.length) return null;
    const pool = d.geom === "shares_parent" ? ts.filter(t => t.own === d.parent) : ts;
    return (pool.length ? pool : ts).reduce((a, t) => ((t.pop || 0) > (a.pop || 0) ? t : a)); }
  // ---------- panel ----------
  const YL = k => ({ food: "🌾 Food", prod: "⚙ Production", sci: "🔬 Science", cult: "🎭 Culture", gold: "💰 Gold", pop: "👥 Pop", work: "👷 Work", amen: "🏠 Amenities" }[k]);
  function select(h, dcode) {
    sel = h; const code = dcode || h.own; const d = DIST[code]; hi = new Set(d ? d.hexes : []); draw();
    const s = ST[h.st], pc = s.gsdp["Per Capita GSDP (Rs.)"], gs = s.gsdp["Gross State Domestic Product"];
    let html = "";
    if (d) {
      html += `<h2>${d.name}</h2><div class="sub">District, ${sname(d.st)} · LGD code ${d.code}${d.c2011 ? " · Census 2011 code " + d.c2011 : " · created after Census 2011"}</div>`;
      if (d.geom === "shares_parent") html += `<div class="dbox">This district is in the LGD list but has no separate official boundary in the Survey of India layer yet, so it is shown on the tiles of <b>${DIST[d.parent].name}</b>. Figures below are not available separately.</div>`;
      if (d.geom === "village_list") html += `<div class="dbox">Built from the revenue villages listed in Ladakh's notification S.O. 180 (27 Apr 2026), matched to their Census 2011 village records. There is no official area boundary for this district yet, so it is shown on the tiles where its villages are, and its area is not given.</div>`;
      (d.tags || []).forEach(t => html += `<span class="tag">${t}</span>`); (d.wonders || []).forEach(w => html += `<span class="tag wtag">★ ${w}</span>`);
      const R = (k, v, src) => `<tr><td>${k}</td><td>${v}</td><td class="s">${src}</td></tr>`;
      const C11 = "Census 2011", SOI = "Survey of India", V = d.geom === "village_list" ? "Census 2011 (listed villages)" : C11;
      if (d.geom !== "shares_parent") html += `<table class="kv kvs"><tr><th></th><th></th><th class="s">Source, year</th></tr>
        ${R("Area", d.area_km2 == null ? '<span class="null">no official boundary yet</span>' : fmt(d.area_km2) + " km²", SOI + " polygons")}
        ${R("Population", fmt(d.pop), V)}
        ${R("Density", fmt(d.density), C11 + " ÷ SoI area")}
        ${R("Literacy rate, age 7+", pct(d.lit_rate), C11 + " (district rate)")}
        ${R("Main workers outside farming", pct(d.nonfarm_share), C11)}
        ${R("Net sown area", d.sown_ha == null ? fmt(null) : fmt(d.sown_ha) + " ha", C11 + " land use")}
        ${R("Irrigated share of sown area", pct(d.irrig_share), C11 + " land use")}
        ${R("ASI protected monuments", fmt(d.asi), "ASI list, 2024")}
        ${R("Tiles (owns / touches)", d.own_hexes.length + " / " + d.hexes.length, "this map")}</table>`;
      // ---- work (PLFS 2025) ----
      const pl = d.plfs || {}, st_ = (v, f) => v == null ? '<span class="null">–</span>' : v.toFixed(1) + (f ? '<b class="warn" title="Relative standard error 40% or more: use with caution">*</b>' : "");
      const cr = d.crops || {};
      html += `<h3>Food crops, 2024-25 <small>DES / UPAg, MoA&amp;FW</small></h3>`;
      if (cr.src === "upag_2024_25") {
        const SRC = "DES / UPAg, MoA&FW, agricultural year 2024-25";
        const t = x => x == null ? '<span class="null">no data</span>' : Number(x).toLocaleString("en-IN", {maximumFractionDigits: 2}) + " lakh t";
        html += `<table class="kv kvs">
          <tr><td>Rice production</td><td>${t(cr.rice)}</td><td class="s">${cr.rice_note || SRC}</td></tr>
          <tr><td>Wheat production</td><td>${t(cr.wheat)}</td><td class="s">${cr.wheat_note || SRC}</td></tr>
          <tr><td>Rice + wheat (used for the Food lens)</td><td>${t(cr.food)}</td><td class="s">${SRC}</td></tr>`;
        if (cr.maize != null) html += `<tr><td>Maize production</td><td>${t(cr.maize)}</td><td class="s">${SRC}; shown where published, not used in the Food lens</td></tr>`;
        if (cr.sugarcane != null) html += `<tr><td>Sugarcane production</td><td>${t(cr.sugarcane)}</td><td class="s">${SRC}; shown where published, not used in the Food lens</td></tr>`;
        if (cr.cotton != null) html += `<tr><td>Cotton production</td><td>${t(cr.cotton)}</td><td class="s">${SRC}; shown where published, not used in the Food lens</td></tr>`;
        html += `</table>`;
        if (cr.wheat_note) html += `<div class="src">${cr.wheat_note}.</div>`;
        if (cr.rice_note) html += `<div class="src">${cr.rice_note}.</div>`;
      } else {
        html += `<div class="src"><b>Older data (Census 2011):</b> no 2024-25 rice or wheat figure from DES / UPAg was matched to this district. The Food lens uses net sown area from Census 2011 land use (in the table above). This is not comparable to 2024-25 production in other districts.</div>`;
      }
      html += `<h3>Work, 2025 <small>PLFS (MoSPI)</small></h3>`;
      if (pl.status === "estimate") {
        html += `<table class="kv kvs">${R("Worker population ratio (per 100, age 15+)", st_(pl.wpr, pl.wpr_rse40), "PLFS 2025, usual status")}
          ${R("Labour force participation (per 100, 15+)", st_(pl.lfpr, pl.lfpr_rse40), "PLFS 2025, usual status")}
          ${R("Unemployment rate (%, 15+)", st_(pl.ur, pl.ur_rse40), "PLFS 2025, usual status")}
          ${R("Youth not in education, employment or training (%, 15-29)", st_(pl.neet1529, pl.neet1529_rse40), "PLFS 2025")}</table>`;
        const notes = [];
        if (pl.combined) notes.push(`MoSPI estimates this district together with others as one stratum: <i>${pl.stratum}</i>. The same figures apply to each.`);
        if (pl.low_sample) notes.push(`<b>#</b> Fewer than 250 households surveyed (${pl.hh}): lower reliability.`);
        if ([pl.wpr_rse40, pl.ur_rse40, pl.lfpr_rse40, pl.neet1529_rse40].some(Boolean)) notes.push(`<b>*</b> Relative standard error 40% or more: interpret with caution (MoSPI's mark).`);
        notes.push(`Rural + urban, all persons. Sample frame of Nov 2024, so later boundary changes are not reflected.`);
        html += `<div class="src">${notes.join("<br>")}</div>`;
      } else html += `<div class="src">${{ ut_region_only: "MoSPI gives no district estimates for this UT (its PLFS stratum is the whole UT).", not_separately_estimated: "Not separately estimated in PLFS 2025 (district created after the Nov 2024 sample frame, or not listed).", frame_changed: pl.note || "District boundaries changed after the PLFS sample frame." }[pl.status] || "No PLFS estimate."}</div>`;
      if (d.nfhs) {
      const n = d.nfhs, NS = "MoHFW / IIPS, NFHS-6 (2023-24), provisional";
      html += `<h3>Household amenities, 2023-24 <small>NFHS-6, provisional</small></h3>`;
      if (n.status === "estimate") {
        const lo = k => n[k + "_low_n"] ? ' <small title="Based on 25-49 unweighted cases">(small sample)</small>' : "";
        html += `<table class="kv kvs"><tr><td>People in households with electricity</td><td>${pct(n.electricity)}${lo("electricity")}</td><td class="s">${NS}</td></tr>
          <tr><td>People in households with an improved drinking-water source</td><td>${pct(n.water)}${lo("water")}</td><td class="s">${NS}</td></tr></table>`;
        if (n.how === "parent") html += `<div class="src"><b>Parent district value:</b> this district has no NFHS-6 sheet of its own (created after the survey's district list); the figures are those of <b>${n.parent_name}</b>, the older district it was carved from.</div>`;
        if (n.how === "ut_single_district") html += `<div class="src">This UT is one district: the UT fact sheet is used.</div>`;
        html += `<div class="src">Results are provisional. District estimates carry sampling error.</div>`;
      } else html += `<div class="src">${{ not_released: "Not covered by NFHS-6: results were not released for Manipur.", boundaries_redrawn: "Not covered by NFHS-6: " + (n.note || "district boundaries changed after the survey."), not_covered: "Not covered by NFHS-6: this district was built from several older districts, or has no sheet of its own." }[n.status] || "Not covered by NFHS-6."}</div>`;
    }
      if (!d.c2011 && d.geom === "official") html += `<div class="src">Created after 2011: its Census 2011 population is rebuilt from the 2011 figures of the sub-districts it now contains; literacy and worker rates come from the 2011 district those sub-districts belonged to.</div>`;
    } else html += `<h2>${sname(h.st)}</h2><div class="sub">This tile is inside the official outline but outside any LGD district polygon; no district data.</div>`;
    html += `<h3>This tile</h3><div class="yields">${["food", "prod", "sci", "cult", "gold", "pop", "work", "amen"].map(k => `<div class="y">${YL(k)}<b>${h.y[k] || "–"}</b></div>`).join("")}</div>
      <div class="src">Food here uses ${h.fs === "c" ? "2024-25 rice + wheat production (DES / UPAg, MoA&FW), spread to the tile by farmland" : "older data (Census 2011) net sown area"}. Gold here uses ${h.gs === "d" ? "the owning district's GDDP (State DES" + ((d && d.gddp && d.gddp.year) ? ", " + d.gddp.year : "") + ((d && d.gddp && d.gddp.pc_how) ? "; per-person figure computed from published GDDP and Census 2011 population" : "") + ")" : "the State's GSDP per capita (MoSPI); no official district GDP for this district"}.</div>
      <table class="kv"><tr><td>Population (2011)</td><td>${fmt(h.pop)}</td></tr><tr><td>Literates</td><td>${fmt(h.lit)}</td></tr>
      <tr><td>Non-farm main workers</td><td>${fmt(h.nonfarm)}</td></tr><tr><td>Net sown area</td><td>${h.sown == null ? fmt(null) : fmt(h.sown) + " ha"}</td></tr>
      <tr><td>ASI monuments (area share)</td><td>${h.asi == null ? fmt(null) : h.asi.toFixed(1)}</td></tr></table>`;
    if (h.ds.length > 1) html += `<div class="src">Districts in this tile (km²): ${h.ds.map(([c, a]) => `<a href="#" data-d="${c}">${DIST[c] ? DIST[c].name : c}</a> ${Math.round(a)}`).join(", ")}</div>`;
    if (h.w.length) html += `<h3>Wonders</h3>` + h.w.map(w => `<span class="tag wtag">★ ${w}</span>`).join("");
    const g = d && d.gddp;
    html += `<h3>Economy</h3><table class="kv kvs">
      ${g ? `${g.gddp_cr != null ? `<tr><td>${d.name}: Gross District Domestic Product</td><td>₹${g.gddp_cr.toLocaleString("en-IN", {maximumFractionDigits: 2})} crore</td><td class="s">${sname(d.st)} DES, ${g.year}, ${g.est.toLowerCase()}, current prices</td></tr>` : ""}<tr><td>${d.name}: GDP per person${g.pc_how ? " (computed)" : " (per-capita GDDP)"}</td><td>₹${fmt(g.pc)}</td><td class="s">${g.pc_how ? "computed from official GDDP and Census 2011 population; not published as per-capita" : sname(d.st) + " DES, " + g.year + ", " + g.est.toLowerCase() + ", current prices"}</td></tr>` : `<tr><td>${d ? d.name : "District"}: district GDP</td><td><span class="null">not published</span></td><td class="s">no official district GDP file used for this State</td></tr>`}
      <tr><td>${sname(h.st)}: GSDP per capita</td><td>${pc ? "₹" + fmt(pc.value) : fmt(null)}</td><td class="s">MoSPI${pc ? ", " + pc.year : ""}, current prices</td></tr>
      <tr><td>${sname(h.st)}: GSDP</td><td>${gs ? "₹" + fmt(gs.value) + " cr" : fmt(null)}</td><td class="s">MoSPI${gs ? ", " + gs.year : ""}</td></tr></table>
      ${g && g.combined_with && g.combined_with.length ? `<div class="src">The State DES reports this district together with ${g.combined_with.join(", ")}; the combined figure is shown.</div>` : ""}
      ${g && g.frame ? `<div class="src">${g.frame}; the DES figure for "${g.src_name}" is shown.</div>` : ""}
      ${g && g.pc_how ? `<div class="src">${g.year} is the latest year UP DES has published. These figures are not comparable to 2024-25 district GDP in other States, or to MoSPI State GSDP per capita.</div>` : ""}
      <div class="src">District and State figures come from different publications and years; district GDP is not strictly comparable across States. Tile values spread district figures over tiles by where Census 2011 villages are (by area where village data is missing). <a href="#" data-open="sources">All sources</a></div>`;
    $("#panel").innerHTML = html;
    $("#panel").querySelectorAll("[data-d]").forEach(a => a.onclick = e => { e.preventDefault(); const c = a.dataset.d; select(h, +c); });
  }
  // ---------- left: lenses, search, wonders ----------
  $("#lenses").innerHTML = LENSES.map(l => `<button class="lens${l.id === lens ? " on" : ""}" data-l="${l.id}">${l.name}</button>`).join("");
  $("#lenses").onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; lens = b.dataset.l; document.querySelectorAll(".lens").forEach(x => x.classList.toggle("on", x === b)); legend(); draw(); };
  const dlist = Object.values(DIST);
  $("#search").oninput = e => { const q = e.target.value.trim().toLowerCase(); if (q.length < 2) { $("#results").innerHTML = ""; return; }
    const m = dlist.filter(d => d.name.toLowerCase().includes(q) || sname(d.st).toLowerCase().includes(q)).slice(0, 25);
    $("#results").innerHTML = m.map(d => `<div data-c="${d.code}">${d.name} <small>${sname(d.st)}</small></div>`).join("") || "<small>No match</small>"; };
  $("#results").onclick = e => { const t = e.target.closest("[data-c]"); if (!t) return; const d = DIST[t.dataset.c]; const h = bestTile(d); if (h) { flyTo(h, 4); select(h, d.code); } };
  const W = META.wonders;
  $("#wonders").innerHTML = W.map((w, i) => `<div data-w="${i}">★ ${w.name} <small>${w.year}</small>${w.h3 ? "" : " <small>(serial, not pinned)</small>"}</div>`).join("");
  $("#wonders").onclick = e => { const t = e.target.closest("[data-w]"); if (!t) return; const w = W[t.dataset.w]; if (w.h3) { const h = byId[w.h3]; flyTo(h, 4); select(h, w.dt); } };
  // ---------- modals ----------
  function modal(kind) {
    let html = "";
    if (kind === "sources") {
      html = `<h2>Sources</h2><div class="dbox">AI-built and AI-developed. Data has been checked against government sources, but mistakes are possible. Sources listed.</div>
      <p>Only Government of India sources are used. A cached copy of every downloaded file (with download date and checksum) is kept with the build.</p>
      <table><tr><th>Layer</th><th>Dataset</th><th>Publisher</th><th>URL</th><th>Year</th><th>Licence / attribution</th></tr>` +
      SRC.map(s => `<tr><td>${s.layer}</td><td>${s.dataset}</td><td>${s.publisher}</td><td>${s.url.split(" ; ").map(u => u.startsWith("http") ? `<a href="${u.split(" ")[0]}" target="_blank" rel="noopener">${u.length > 70 ? u.slice(0, 67) + "…" : u}</a>` : u).join("<br>")}</td><td>${s.year}</td><td>${s.licence}</td></tr>`).join("") + `</table>` +
      `<h3>Looked at but not used yet</h3><ul>${SKIP.map(x => `<li><b>${x.source}</b> (${x.publisher}): ${x.why}</li>`).join("")}</ul>
      <p><small>Version ${D.version || ""}. <a href="#" data-open="about">What changed</a></small></p>`;
    } else {
      const c = window.CIV.coverage || {};
      html = `<h2>About this map</h2><div class="dbox">AI-built and AI-developed. Data has been checked against government sources, but mistakes are possible. Sources listed.</div>
      <p>A Civilization-style view of India built only from Government of India data. Each hexagon ("tile") covers exactly ${META.hex_km2_target.toLocaleString("en-IN")} km² of ground, so tiles can be compared fairly: a tile with more people really is more crowded.</p>
      <h3>How the map is made</h3><ul>
      <li><b>Outline and boundaries:</b> Survey of India State/UT, district and sub-district boundaries (published via GSI on the National Water Data Portal). The official outline is drawn on top of the tiles.</li>
      <li><b>Districts:</b> the live Local Government Directory (LGD) list: ${c.lgd_districts || 790} districts in 36 States/UTs. Newer districts are rebuilt from the official sub-district polygons they contain.</li>
      <li><b>Tiles:</b> regular hexagons on an India Albers equal-area projection. Each tile is labelled with the district holding most of its land; smaller districts that share a tile are listed in the tile panel and can be found with the search box. Small UTs get the tile holding most of their area.</li>
      <li><b>Population:</b> the Census 2011 population of each official sub-district polygon, added up into today's LGD districts (a few city polygons with no figure in the layer are filled from the Census district total). Literates and worker counts apply each sub-district's 2011 district rates.</li><li><b>Tile values:</b> each sub-district's figures are spread over tiles by where its Census 2011 villages are (Survey of India village boundaries; ${(META.village_weights || {}).pop_share_placed_by_villages_pct || "–"}% of people placed this way), and by area where village data is missing. Village-level data is used only in the build and is not published here.</li>
      <li><b>Ladakh:</b> Sham, Changthang and Drass are built from the villages listed in Ladakh's notification S.O. 180 (27 Apr 2026). With no official area boundary yet, Ladakh tiles go to the district with the most people in them (largest area where nobody lives).</li></ul>
      <h3>Yields</h3><ul>
      <li>🌾 <b>Food</b>: 2024-25 rice + wheat production (DES / UPAg, MoA&FW, agricultural year 2024-25), spread to tiles by farmland. Where that file is missing (Telangana and a few other States/UTs, plus unmatched districts), the lens uses <b>older data (Census 2011)</b> net sown area, clearly labelled, on a separate scale.</li><li>⚙ <b>Production</b>: main workers outside farming (household industry and other workers, Census 2011).</li>
      <li>🔬 <b>Science</b>: literate people (Census 2011).</li><li>🎭 <b>Culture</b>: ASI centrally protected monuments (2024 list).</li>
      <li>💰 <b>Gold</b>: per-capita GDDP 2024-25 of the district where the State DES publishes it (Maharashtra, Rajasthan, Karnataka, Kerala); Uttar Pradesh uses official GDDP 2021-22 (tentative) with a per-person figure computed from Census 2011 population (not comparable to 2024-25); otherwise GSDP per capita of the State/UT (MoSPI). Each tile says which one it uses.</li>
      <li>🏠 <b>Amenities</b> (lens): NFHS-6 (2023-24, provisional, MoHFW / IIPS): share of people in households with electricity and with an improved drinking-water source, averaged; districts created after the survey show their parent district's value, clearly labelled.</li>
      <li>👷 <b>Work</b> (lens): PLFS 2025 worker population ratio of the owning district (MoSPI); unemployment has its own lens. MoSPI's caution marks are shown in the panel.</li>
      <li>Yield 1 to 5 = which fifth of all tiles the value falls in. "No data" is never shown as zero.</li></ul>
      <h3>Named districts</h3><ul>${Object.entries(META.tag_rules).map(([k, v]) => `<li><b>${k}</b>: ${v}</li>`).join("")}</ul>
      <h3>Wonders</h3><p>World Heritage properties as listed by the Archaeological Survey of India. Serial properties are pinned at one main site.</p>
      <h3>Known limits</h3><ul><li>Most figures are from Census 2011, the latest completed census.</li><li>Ladakh's three newest districts have no official area boundary yet (see above).</li>
      <li>Tile values are estimates made by spreading figures by village location or area.</li><li>Maize, sugarcane and cotton are shown in the district panel only where a file exists; they are not used in the Food lens because coverage is incomplete.</li>
      <li>NFHS-6 amenities are provisional and cover two indicators only (electricity and improved drinking water). Improved sanitation and clean cooking fuel are not in the NFHS-6 district compendium, so they are not shown.</li></ul>
      <h3>What changed</h3><div class="chlog">${(D.changelog || "").split("\n").filter(l => !l.startsWith("# ")).map(l => l.startsWith("## ") ? `<h4>${l.slice(3)}</h4>` : l.startsWith("- ") ? `<p>• ${l.slice(2).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")}</p>` : "").join("")}</div>
      <p><small>Built ${META.built} IST.</small></p>`;
    }
    $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden");
  }
  document.addEventListener("click", e => { const t = e.target.closest("[data-open]"); if (t) { e.preventDefault(); modal(t.dataset.open); } });
  $("#modal .close").onclick = () => $("#modal").classList.add("hidden");
  $("#modal").onclick = e => { if (e.target.id === "modal") $("#modal").classList.add("hidden"); };
  window.addEventListener("resize", () => { fit(); draw(); });
  fit(); legend(); draw();
  window.CIVAPP = { select, flyTo, byId, setLens: id => { document.querySelector(`[data-l="${id}"]`).click(); }, modal };
})();
