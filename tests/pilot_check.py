"""Pilot-readiness checks for the map (Bengaluru Urban pilot): phone 390x844.
- a district link opens the details first; MapLibre is not downloaded until "Show the map" is tapped
- Get help / RTI writer / Schemes buttons sit at the top of the district panel and work
- district panel text is at least 16px and tap targets at least 44x44px
- Compare: Enter in "Add a district" adds the first match; #cmpres is not a listbox of buttons
- the search box is a combobox (aria-expanded allowed) and the map area has a label
Usage: python tests/pilot_check.py http://127.0.0.1:8000 [shots_dir]"""
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1].rstrip("/"); SHOTS = sys.argv[2] if len(sys.argv) > 2 else "test-shots/pilot"
os.makedirs(SHOTS, exist_ok=True)
results = []
def check(name, ok, info=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + (f" ({info})" if info and not ok else ""))
MEASURE = """() => { const P = document.querySelector('#panel'); let t16 = 0, texts = 0, tg = 0, tg44 = 0, bad = [];
  const w = document.createTreeWalker(P, NodeFilter.SHOW_TEXT), seen = new Set();
  while (w.nextNode()) { const el = w.currentNode.parentElement; if (!w.currentNode.textContent.trim() || seen.has(el)) continue; seen.add(el);
    if (el.closest('[hidden]') || el.closest('details:not([open]) > :not(summary)') || !el.getClientRects().length) continue;
    texts++; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) { t16++; if (bad.length < 5) bad.push(el.tagName + '.' + el.className + ':' + fs); } }
  for (const el of P.querySelectorAll('a[href],button,summary,input,select,[role=button]')) { if (el.closest('[hidden]') || el.closest('details:not([open]) > :not(summary)')) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue; tg++; if (r.height < 43.5 || r.width < 43.5) { tg44++; if (bad.length < 10) bad.push('target ' + el.tagName + '.' + el.className + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); } }
  return { texts, t16, tg, tg44, bad }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg = await ctx.new_page(); lib = []
        pg.on("request", lambda r: lib.append(r.url) if "maplibre-gl" in r.url else None)
        await pg.goto(BASE + "/#district=525", wait_until="load")
        await pg.wait_for_selector("#dname", timeout=30000); await pg.wait_for_timeout(1500)
        check("phone district link: details shown", (await pg.text_content("#dname")).strip() == "Bengaluru Urban")
        check("phone district link: MapLibre not downloaded yet", not lib, ",".join(lib))
        check("phone district link: Show the map button visible", await pg.is_visible("#loadmap"))
        qa = await pg.evaluate("() => [...document.querySelectorAll('.quickacts .qa')].map(b => [b.dataset.v4, b.getBoundingClientRect().top, b.getBoundingClientRect().height])")
        check("three quick actions in the panel", [q[0] for q in qa] == ["gethelp", "rti", "schemes"], str(qa))
        check("quick actions on the first screen", all(q[1] < 844 and q[2] >= 44 for q in qa), str(qa))
        await pg.evaluate("document.querySelector('#panel').style.height = '844px'")
        m = await pg.evaluate(MEASURE)
        check("panel text >= 16px", m["t16"] == 0, str(m))
        check("panel tap targets >= 44px", m["tg44"] == 0, str(m))
        await pg.evaluate("document.querySelector('#panel').style.height = ''")
        await pg.screenshot(path=f"{SHOTS}/district-phone.png")
        await pg.click(".quickacts [data-v4=gethelp]"); await pg.wait_for_timeout(900)
        check("Get help moves focus to the Get help card", await pg.evaluate("document.activeElement && document.activeElement.id === 'act-h'"))
        await pg.click(".quickacts [data-v4=rti]"); await pg.wait_for_selector("#rtiform", timeout=5000)
        check("RTI writer opens", await pg.is_visible("#rtiform")); await pg.keyboard.press("Escape")
        await pg.click(".quickacts [data-v4=schemes]"); await pg.wait_for_selector("#schform", timeout=5000)
        check("Schemes opens", await pg.is_visible("#schform")); await pg.keyboard.press("Escape")
        check("search box is a combobox", await pg.get_attribute("#search", "role") == "combobox")
        check("map area has an accessible label", bool(await pg.get_attribute("#mapwrap", "aria-label")))
        await pg.click("#loadmap")
        await pg.wait_for_function("window.CIVAPP && CIVAPP.state().mapReady", timeout=60000)
        check("Show the map loads the map", bool(lib))
        await pg.goto(BASE + "/#compare=525", wait_until="load"); await pg.wait_for_selector("#cmpq", timeout=20000)
        check("compare results box is not a listbox", await pg.get_attribute("#cmpres", "role") != "listbox")
        await pg.fill("#cmpq", "Mysuru"); await pg.wait_for_selector("#cmpres [data-add]", timeout=5000); await pg.press("#cmpq", "Enter"); await pg.wait_for_timeout(400)
        chips = await pg.evaluate("[...document.querySelectorAll('#cmpchips .chip')].map(c => c.textContent)")
        check("Enter in Add a district adds the first match", len(chips) == 2 and any("Mysuru" in c for c in chips), str(chips))
        await b.close()
    print(f"\n{sum(results)}/{len(results)} passed"); print("RESULT: " + ("PASS" if all(results) else "FAIL")); sys.exit(0 if all(results) else 1)
asyncio.run(main())
