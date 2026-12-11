"""Laptop layout check for the Voiceless home (home/): 1366x768 at 100% and 125% zoom, plus a 390px phone guard.
Usage: python tests/desktop_check.py http://127.0.0.1:8000 [shots_dir]
Fails if the page is a narrow phone column on a laptop, if the mic / ask box / topics / Emergency button fall below
the fold, if the ask box or buttons overlap or stretch, or if the phone layout changed (one column)."""
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1].rstrip("/"); OUT = sys.argv[2] if len(sys.argv) > 2 else "test-shots/desktop"; os.makedirs(OUT, exist_ok=True)
R = []
def ok(name, cond, info=""):
    R.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name, "" if cond else info)
GEOM = """() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } };
  return { vw: innerWidth, vh: innerHeight, ow: document.documentElement.scrollWidth - innerWidth, main: r('#main'), mic: r('#mic'), q: r('#q'), send: r('#send'), tiles: r('.tiles'), sos: r('#sos'), dist: r('#distBtn'),
           font: parseFloat(getComputedStyle(document.querySelector('.tile .tl')).fontSize), body: parseFloat(getComputedStyle(document.body).fontSize) } }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for z in (1, 1.25):
            ctx = await b.new_context(viewport={"width": int(1366 / z), "height": int(768 / z)}, device_scale_factor=z, locale="en-IN", service_workers="block")
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE + "/home/?lang=en&d=487", wait_until="load"); await pg.wait_for_function("window.VH && VH.state().ready", timeout=20000)
            g = await pg.evaluate(GEOM); tag = f"1366x768 at {int(z*100)}%"
            await pg.screenshot(path=f"{OUT}/home-1366x768-{int(z*100)}.png")
            ok(f"{tag}: content wider than a phone column and centred", g["main"]["w"] >= 900 and abs((g["main"]["l"]) - (g["vw"] - g["main"]["r"])) <= 2, g["main"])
            ok(f"{tag}: two columns (topics beside the ask box)", g["tiles"]["l"] >= g["q"]["r"] and g["tiles"]["t"] < g["send"]["b"], g)
            ok(f"{tag}: mic, ask box, all topics and Emergency button above the fold", max(g["mic"]["b"], g["send"]["b"], g["tiles"]["b"], g["sos"]["b"]) <= g["vh"], g)
            ok(f"{tag}: ask box not stretched, Ask button beside it, no overlap", g["q"]["w"] <= 700 and g["send"]["l"] >= g["q"]["r"] and abs(g["send"]["t"] - g["q"]["t"]) <= 2 and g["send"]["w"] <= 200, (g["q"], g["send"]))
            ok(f"{tag}: readable text (body >= 18px, tile labels >= 16px), no sideways scroll", g["body"] >= 18 and g["font"] >= 16 and g["ow"] <= 1, g)
            await pg.fill("#q", "What is the literacy rate in Nashik?"); await pg.click("#send")
            await pg.wait_for_function("() => { const a = document.querySelector('#answer'); return a && !a.hidden && a.dataset.kind }", timeout=20000)
            a = await pg.evaluate("() => { const b = document.querySelector('#answer').getBoundingClientRect(); const t = document.querySelector('.tiles').getBoundingClientRect(); return { r: b.right, l: b.left, tl: t.left, w: b.width } }")
            await pg.screenshot(path=f"{OUT}/answer-1366x768-{int(z*100)}.png")
            ok(f"{tag}: answer in the left column, readable width, topics still beside it", a["r"] <= a["tl"] and 380 <= a["w"] <= 720, a)
            ok(f"{tag}: no page errors", not errs, errs[:3])
            await ctx.close()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2, locale="en-IN", service_workers="block")
        pg = await ctx.new_page(); await pg.goto(BASE + "/home/?lang=en&d=487", wait_until="load"); await pg.wait_for_function("window.VH && VH.state().ready", timeout=20000)
        g = await pg.evaluate(GEOM)
        ok("phone 390: still one column (topics below the ask box, full width)", g["tiles"]["t"] >= g["send"]["b"] and g["tiles"]["w"] >= 340 and g["ow"] <= 1, g)
        await ctx.close()
        ctx = await b.new_context(viewport={"width": 1366, "height": 768}); pg = await ctx.new_page()
        await pg.goto(BASE + "/home/privacy.html", wait_until="load")
        d = await pg.evaluate("() => { const m = document.querySelector('main'); return { disp: getComputedStyle(m).display, w: m.getBoundingClientRect().width } }")
        ok("privacy page: single readable column on a laptop", d["disp"] == "block" and d["w"] <= 760, d)
        await pg.screenshot(path=f"{OUT}/privacy-1366x768.png"); await ctx.close()
        await b.close()
    fails = [r for r in R if not r[1]]
    print(f"\n{len(R) - len(fails)}/{len(R)} passed"); sys.exit(1 if fails else 0)
asyncio.run(main())
