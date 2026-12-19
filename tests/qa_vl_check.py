#!/usr/bin/env python3
"""Probe QA fixes, browser checks (VL-2, VL-3, VL-5, VL-6). Usage: python tests/qa_vl_check.py [base_url] [shots_dir]
Runs against a local copy of the site. OpenFreeMap requests are counted, never blocked, so the test sees what a visitor's browser does."""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
fails = []
def ok(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail and not cond else ""))
    if not cond: fails.append(name)

async def new_page(b, w=1280, h=800):
    ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 500, has_touch=w < 500, accept_downloads=True)
    p = await ctx.new_page()
    p.ofm, p.errs = [], []
    p.on("request", lambda r: p.ofm.append(r.url) if "openfreemap.org" in r.url else None)
    p.on("pageerror", lambda e: p.errs.append(str(e)))
    return ctx, p

async def results(p, q):
    await p.fill("#search", "")
    await p.fill("#search", q)
    await p.wait_for_timeout(350)
    return await p.eval_on_selector_all("#results button", "els => els.map(e => ({c: +e.dataset.c, t: e.textContent.trim()}))")

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for w, h in ((1280, 800), (375, 812)):
            tag = f"{w}px"
            ctx, p = await new_page(b, w, h)
            await p.goto(BASE + "/")
            await p.wait_for_timeout(5000)
            # VL-6
            ok(f"VL-6 {tag}: Streets is off by default (aria-pressed=false)", await p.get_attribute("#basemapbtn", "aria-pressed") == "false")
            await p.evaluate("window.CIVAPP.select(525, {fly: true})")  # zoom in so district labels (glyphs) load
            await p.wait_for_timeout(3500)
            ok(f"VL-6 {tag}: zero requests to tiles.openfreemap.org on load and after opening a district", len(p.ofm) == 0, str(len(p.ofm)) + " " + " ".join(p.ofm[:3]))
            if await p.is_visible("#basemapbtn"):
                await p.click("#basemapbtn")
            else:
                await p.evaluate("window.CIVAPP.setBasemap(true)")
            await p.wait_for_timeout(4000)
            ok(f"VL-6 {tag}: turning Streets on loads OpenFreeMap", len(p.ofm) > 0 and await p.get_attribute("#basemapbtn", "aria-pressed") == "true", str(len(p.ofm)))
            ok(f"VL-6 {tag}: Streets on is kept in the link as #streets=1", "streets=1" in await p.evaluate("location.hash"))
            # VL-2
            r = await results(p, "ಬೆಂಗಳೂರು")
            codes = [x["c"] for x in r]
            ok(f"VL-2 {tag}: 'ಬೆಂಗಳೂರು' finds Bengaluru Urban first", codes[:1] == [525], str(r[:3]))
            ok(f"VL-2 {tag}: 'ಬೆಂಗಳೂರು' also finds Bengaluru Rural", 526 in codes, str(codes))
            r = await results(p, "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ")
            ok(f"VL-2 {tag}: 'ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ' finds Bengaluru Rural first", [x["c"] for x in r][:1] == [526], str(r[:2]))
            r = await results(p, "बेंगलुरु")
            ok(f"VL-2 {tag}: Hindi 'बेंगलुरु' finds Bengaluru Urban first and Rural", [x["c"] for x in r][:1] == [525] and 526 in [x["c"] for x in r], str(r[:3]))
            r = await results(p, "ಮೈಸೂರು")
            ok(f"VL-2 {tag}: 'ಮೈಸೂರು' finds Mysuru", [x["c"] for x in r][:1] and r[0]["t"].startswith("Mysuru"), str(r[:2]))
            for q, first in (("Bengaluru", 525), ("Bangalore", 525), ("bengaluru urb", 525), ("Nagpur", None)):
                r = await results(p, q)
                ok(f"VL-2 {tag}: English search '{q}' still works", bool(r) and (first is None or r[0]["c"] == first), str(r[:2]))
            # VL-3
            langs = await p.eval_on_selector_all("#lang option", "els => els.map(e => e.value)")
            ok(f"VL-3 {tag}: language picker offers Kannada", "kn" in langs, str(langs))
            ok(f"{tag}: no page errors", not p.errs, "; ".join(p.errs[:3]))
            await ctx.close()

        for lg, probe in (("kn", "ಕನ್ನಡ"), ("hi", "ज़िला"), ("en", None)):
            ctx, p = await new_page(b)
            await p.goto(BASE + f"/?lang={lg}")
            await p.wait_for_timeout(2500)
            ok(f"VL-3: ?lang={lg} sets the picker to {lg}", await p.input_value("#lang") == lg, await p.input_value("#lang"))
            ok(f"VL-3: ?lang={lg} sets <html lang>", await p.evaluate("document.documentElement.lang") == lg)
            if lg != "en":
                txt = await p.evaluate("document.body.innerText")
                import re
                script = r"[\u0C80-\u0CFF]" if lg == "kn" else r"[\u0900-\u097F]"
                n = len(re.findall(script, txt))
                ok(f"VL-3: ?lang={lg} shows UI labels in that script", n > 40, f"{n} chars")
            await ctx.close()
        # picker change to kn
        ctx, p = await new_page(b)
        await p.goto(BASE + "/")
        await p.wait_for_timeout(2000)
        await p.select_option("#lang", "kn")
        await p.wait_for_timeout(1500)
        ok("VL-3: choosing Kannada in the picker switches the page", await p.evaluate("document.documentElement.lang") == "kn" and await p.evaluate("localStorage.getItem('lang')") == "kn")
        await p.reload(); await p.wait_for_timeout(2000)
        ok("VL-3: Kannada choice is kept on reload", await p.evaluate("document.documentElement.lang") == "kn")
        await ctx.close()

        # VL-5
        for w, h in ((1280, 800), (375, 812)):
            tag = f"{w}px"
            ctx, p = await new_page(b, w, h)
            await p.goto(BASE + "/#district=525")
            await p.wait_for_timeout(3500)
            opened = await p.evaluate("""() => { const b = document.querySelector('[data-v4="rti"]'); if (!b) return false; b.click(); return true; }""")
            if not opened:
                await p.evaluate("window.CIVAPP.select(525)")
                await p.wait_for_timeout(1500)
                opened = await p.evaluate("""() => { const b = document.querySelector('[data-v4="rti"]'); if (!b) return false; b.click(); return true; }""")
            ok(f"VL-5 {tag}: RTI writer opens", opened)
            await p.wait_for_selector("#rtiout")
            kn = "ಮನೆಯ ಕ್ಷೇಮ‌ ಅಭಿವೃದ್ಧಿ ಯೋಜನೆ: ರಸ್ತೆ ದುರಸ್ತಿ ಬಗ್ಗೆ ಮಾಹಿತಿ ಕೊಡಿ"
            await p.fill('#rtiform [name="subject"]', "Road repair")
            await p.fill('#rtiform [name="q"]', kn + "\nहिन्दी में प्रश्न: सड़क की मरम्मत कब हुई?")
            await p.wait_for_timeout(400)
            ids = await p.eval_on_selector_all('#rtidl', "els => [...els[0].parentElement.querySelectorAll('button')].map(e => e.id)")
            ok(f"VL-5 {tag}: Download sits next to Copy and Print", ids[:3] == ["rticopy", "rtiprint", "rtidl"], str(ids))
            preview = await p.text_content("#rtiout")
            async with p.expect_download() as dl:
                await p.click("#rtidl")
            d = await dl.value
            data = open(await d.path(), "rb").read()
            ok(f"VL-5 {tag}: file is named rti-application.txt", d.suggested_filename == "rti-application.txt", d.suggested_filename)
            text = data.decode("utf-8")
            ok(f"VL-5 {tag}: file starts with a UTF-8 BOM", text.startswith("\ufeff"))
            ok(f"VL-5 {tag}: file text equals the letter preview", text.lstrip("\ufeff") == preview)
            ok(f"VL-5 {tag}: Kannada (with ZWNJ) and Hindi are kept exactly", kn in text and "\u200c" in text and "सड़क की मरम्मत" in text)
            await ctx.close()
        await b.close()
    print(f"\n{len(fails)} failed" if fails else "\nall passed")
    sys.exit(1 if fails else 0)

asyncio.run(main())
