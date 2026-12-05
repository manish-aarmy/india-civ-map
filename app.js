/* India Civ Map v1. Static app; data in data/bundle.js (window.CIV). AI-built: see About. */
(function () {
  const D = window.CIV, H = D.hexes.hexes, META = D.hexes.meta, DIST = D.districts, ST = D.states, SRC = D.sources;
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
    gold: ["#2a2a2a", "#5b4a17", "#8a6d1c", "#b98f22", "#e0b24a", "#ffe08a"], pop: ["#22252b", "#4b3b5e", "#7a4b78", "#b0587a", "#e07a68", "#ffc37a"] };
  const LENSES = [
    { id: "civ", name: "🏛 Civ view (strongest yield)" }, { id: "pol", name: "🗺 States & UTs" },
    { id: "pop", name: "👥 Population (2011)", key: "pop" }, { id: "food", name: "🌾 Food: net sown area", key: "food" },
    { id: "prod", name: "⚙ Production: non-farm workers", key: "prod" }, { id: "sci", name: "🔬 Science: literates", key: "sci" },
    { id: "cult", name: "🎭 Culture: ASI monuments", key: "cult" }, { id: "gold", name: "💰 Gold: state GSDP per capita", key: "gold" } ];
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
    if (lens === "gold" && !ST[h.st].gsdp["Per Capita GSDP (Rs.)"]) return "#3a3f47";
    if (h.pop == null && lens !== "gold") return "#3a3f47";
    return SEQ[L.key][v];
  }
  function legend() {
    const L = LENSES.find(l => l.id === lens); let html = `<b>${L.name}</b><br>`;
    if (lens === "civ") html += ["food:🌾 Food", "prod:⚙ Production", "sci:🔬 Science", "cult:🎭 Culture"].map(s => { const [k, n] = s.split(":"); return `<span class="sw" style="background:${SEQ[k][4]}"></span>${n}`; }).join(" ") + `<br>Tile colour = its strongest yield; brighter = higher.`;
    else if (lens === "pol") html += "Official Survey of India State/UT outline drawn on top.";
    else { html += [1, 2, 3, 4, 5].map(i => `<span class="sw" style="background:${SEQ[L.key][i]}"></span>${i}`).join(" ") + ` <span class="sw" style="background:#3a3f47"></span>no data`;
      html += `<br>Yield 1–5 = quintile among tiles${lens === "gold" ? " (by state; MoSPI has no national district GDP file)" : ""}.`; }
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
  const YL = k => ({ food: "🌾 Food", prod: "⚙ Production", sci: "🔬 Science", cult: "🎭 Culture", gold: "💰 Gold", pop: "👥 Pop" }[k]);
  function select(h, dcode) {
    sel = h; const code = dcode || h.own; const d = DIST[code]; hi = new Set(d ? d.hexes : []); draw();
    const s = ST[h.st], pc = s.gsdp["Per Capita GSDP (Rs.)"], gs = s.gsdp["Gross State Domestic Product"];
    let html = "";
    if (d) {
      html += `<h2>${d.name}</h2><div class="sub">District, ${sname(d.st)} · LGD code ${d.code}${d.c2011 ? " · Census 2011 code " + d.c2011 : " · created after Census 2011"}</div>`;
      if (d.geom === "shares_parent") html += `<div class="dbox">This district is in the LGD list but has no separate official boundary in the Survey of India layer yet, so it is shown on the tiles of <b>${DIST[d.parent].name}</b>. Figures below are not available separately.</div>`;
      (d.tags || []).forEach(t => html += `<span class="tag">${t}</span>`); (d.wonders || []).forEach(w => html += `<span class="tag wtag">★ ${w}</span>`);
      if (d.geom === "official") html += `<table class="kv">
        <tr><td>Area (official polygon)</td><td>${fmt(d.area_km2)} km²</td></tr>
        <tr><td>Population (Census 2011)</td><td>${fmt(d.pop)}</td></tr>
        <tr><td>Density</td><td>${fmt(d.density)} /km²</td></tr>
        <tr><td>Literacy rate, age 7+</td><td>${pct(d.lit_rate)}</td></tr>
        <tr><td>Main workers outside farming</td><td>${pct(d.nonfarm_share)}</td></tr>
        <tr><td>Net sown area (2011)</td><td>${d.sown_ha == null ? fmt(null) : fmt(d.sown_ha) + " ha"}</td></tr>
        <tr><td>Irrigated share of sown area</td><td>${pct(d.irrig_share)}</td></tr>
        <tr><td>ASI protected monuments</td><td>${fmt(d.asi)}</td></tr>
        <tr><td>Tiles (owns / touches)</td><td>${d.own_hexes.length} / ${d.hexes.length}</td></tr></table>`;
      if (!d.c2011 && d.geom === "official") html += `<div class="src">Created after 2011: its Census 2011 population is rebuilt from the 2011 figures of the sub-districts it now contains; literacy and worker rates come from the 2011 district those sub-districts belonged to.</div>`;
    } else html += `<h2>${sname(h.st)}</h2><div class="sub">This tile is inside the official outline but outside any LGD district polygon; no district data.</div>`;
    html += `<h3>This tile</h3><div class="yields">${["food", "prod", "sci", "cult", "gold", "pop"].map(k => `<div class="y">${YL(k)}<b>${h.y[k]}</b></div>`).join("")}</div>
      <table class="kv"><tr><td>Population (2011)</td><td>${fmt(h.pop)}</td></tr><tr><td>Literates</td><td>${fmt(h.lit)}</td></tr>
      <tr><td>Non-farm main workers</td><td>${fmt(h.nonfarm)}</td></tr><tr><td>Net sown area</td><td>${h.sown == null ? fmt(null) : fmt(h.sown) + " ha"}</td></tr>
      <tr><td>ASI monuments (area share)</td><td>${h.asi == null ? fmt(null) : h.asi.toFixed(1)}</td></tr></table>`;
    if (h.ds.length > 1) html += `<div class="src">Districts in this tile (km²): ${h.ds.map(([c, a]) => `<a href="#" data-d="${c}">${DIST[c] ? DIST[c].name : c}</a> ${Math.round(a)}`).join(", ")}</div>`;
    if (h.w.length) html += `<h3>Wonders</h3>` + h.w.map(w => `<span class="tag wtag">★ ${w}</span>`).join("");
    html += `<h3>${sname(h.st)} economy</h3><table class="kv">
      <tr><td>GSDP per capita${pc ? " (" + pc.year + ")" : ""}</td><td>${pc ? "₹" + fmt(pc.value) : fmt(null)}</td></tr>
      <tr><td>GSDP${gs ? " (" + gs.year + ")" : ""}</td><td>${gs ? "₹" + fmt(gs.value) + " cr" : fmt(null)}</td></tr></table>
      <div class="src">Sources: boundaries Survey of India (GSI/NWIC); districts LGD; people and land Census of India 2011 (ORGI); monuments and wonders ASI; GSDP MoSPI (current prices, base 2011-12). Tile values share district figures by area. <a href="#" data-open="sources">Details</a></div>`;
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
      SRC.map(s => `<tr><td>${s.layer}</td><td>${s.dataset}</td><td>${s.publisher}</td><td>${s.url.split(" ; ").map(u => u.startsWith("http") ? `<a href="${u.split(" ")[0]}" target="_blank" rel="noopener">${u}</a>` : u).join("<br>")}</td><td>${s.year}</td><td>${s.licence}</td></tr>`).join("") + `</table>`;
    } else {
      const c = window.CIV.coverage || {};
      html = `<h2>About this map</h2><div class="dbox">AI-built and AI-developed. Data has been checked against government sources, but mistakes are possible. Sources listed.</div>
      <p>A Civilization-style view of India built only from Government of India data. Each hexagon ("tile") covers exactly ${META.hex_km2_target.toLocaleString("en-IN")} km² of ground, so tiles can be compared fairly: a tile with more people really is more crowded.</p>
      <h3>How the map is made</h3><ul>
      <li><b>Outline and boundaries:</b> Survey of India State/UT, district and sub-district boundaries (published via GSI on the National Water Data Portal). The official outline is drawn on top of the tiles.</li>
      <li><b>Districts:</b> the live Local Government Directory (LGD) list: ${c.lgd_districts || 790} districts in 36 States/UTs. Newer districts are rebuilt from the official sub-district polygons they contain.</li>
      <li><b>Tiles:</b> regular hexagons on an India Albers equal-area projection. Each tile is labelled with the district holding most of its land; smaller districts that share a tile are listed in the tile panel and can be found with the search box. Small UTs get the tile holding most of their area.</li>
      <li><b>Population:</b> the Census 2011 population of each official sub-district polygon, added up into today's LGD districts (a few city polygons with no figure in the layer are filled from the Census district total). Literates and worker counts apply each sub-district's 2011 district rates.</li><li><b>Tile values:</b> sub-district and district figures are spread across tiles by area.</li></ul>
      <h3>Yields</h3><ul>
      <li>🌾 <b>Food</b>: net sown area (Census 2011 land use).</li><li>⚙ <b>Production</b>: main workers outside farming (household industry and other workers, Census 2011).</li>
      <li>🔬 <b>Science</b>: literate people (Census 2011).</li><li>🎭 <b>Culture</b>: ASI centrally protected monuments (2024 list).</li>
      <li>💰 <b>Gold</b>: GSDP per capita of the State/UT (MoSPI). No official national district GDP file exists yet, so Gold is state-level.</li>
      <li>Yield 1 to 5 = which fifth of all tiles the value falls in. "No data" is never shown as zero.</li></ul>
      <h3>Named districts</h3><ul>${Object.entries(META.tag_rules).map(([k, v]) => `<li><b>${k}</b>: ${v}</li>`).join("")}</ul>
      <h3>Wonders</h3><p>World Heritage properties as listed by the Archaeological Survey of India. Serial properties are pinned at one main site.</p>
      <h3>Known limits</h3><ul><li>Most figures are from Census 2011, the latest completed census.</li><li>${(META.parent_rule && Object.keys(META.parent_rule).length) || 0} Ladakh districts notified recently have no separate official boundary yet and are shown on their parent district's tiles.</li>
      <li>Tile values are estimates made by spreading figures by area.</li></ul>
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
