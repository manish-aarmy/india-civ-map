"""Bengaluru Urban pilot pack browser checks (local server).
- RTI writer: letter language list is English, Hindi, Kannada; the Kannada letter renders in Kannada Unicode,
  is addressed to the SPIO (ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ) under ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005, and switching back to
  English and Hindi still works.
- Scheme finder: Karnataka shows the Karnataka State schemes.
- /bengaluru/ page loads with the notices.
Usage: python tests/bengaluru_pilot_check.py http://127.0.0.1:8000 [shots_dir]"""
import asyncio, sys, os, re
from playwright.async_api import async_playwright
BASE = sys.argv[1].rstrip("/"); SHOTS = sys.argv[2] if len(sys.argv) > 2 else "test-shots/bengaluru"
os.makedirs(SHOTS, exist_ok=True)
results = []
def check(name, ok, info=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" ({info})" if info and not ok else ""))
KN = re.compile(r"[\u0C80-\u0CFF]")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 390, "height": 844})
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE + "/#district=525", wait_until="load")
        await pg.wait_for_selector(".quickacts [data-v4=rti], #v4act [data-v4=rti]", state="attached", timeout=30000)
        await pg.evaluate("CIVV4.openRTI(525)")
        await pg.wait_for_selector("#rtiform select[name=ll]", timeout=30000)
        opts = await pg.evaluate("[...document.querySelectorAll('#rtiform select[name=ll] option')].map(o => o.value)")
        check("RTI letter languages are en, hi, kn", opts == ["en", "hi", "kn"], str(opts))
        await pg.fill("textarea[name=q]", "ನನ್ನ ವಾರ್ಡ್‌ನಲ್ಲಿ ರಸ್ತೆ ದುರಸ್ತಿಗೆ ಮಂಜೂರಾದ ಮೊತ್ತ\nಕಾಮಗಾರಿ ಪೂರ್ಣಗೊಂಡ ದಿನಾಂಕ")
        await pg.select_option("#rtiform select[name=ll]", "kn"); await pg.wait_for_timeout(300)
        t = await pg.evaluate("document.querySelector('#rtiout').textContent")
        await pg.screenshot(path=os.path.join(SHOTS, "rti-kn.png"))
        check("Kannada letter addressed to SPIO", "ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ" in t, t[:300])
        check("Kannada letter cites RTI Act 2005 section 6(1)", "ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005" in t and "ಕಲಂ 6(1)" in t, t[:300])
        check("Kannada letter has Kannada office title", "ಉಪಾಯುಕ್ತರ ಕಚೇರಿ" in t, t[:300])
        check("Kannada letter includes the questions", "ಕಾಮಗಾರಿ ಪೂರ್ಣಗೊಂಡ ದಿನಾಂಕ" in t and "2. " in t, t[:400])
        check("Kannada letter has signature block", "ಸಹಿ:" in t and "ದಿನಾಂಕ:" in t, t[-300:])
        letters = [c for c in t if c.isalpha()]
        share = sum(1 for c in letters if KN.match(c)) / max(1, len(letters))
        check("Kannada letter is mostly Kannada script", share > 0.6, f"{share:.2f}")
        check("Kannada letter has no replacement characters", "\ufffd" not in t and "undefined" not in t)
        check("Kannada text is normalised Unicode (NFC)", __import__("unicodedata").is_normalized("NFC", t))
        await pg.select_option("#rtiform select[name=office]", "tehsil"); await pg.wait_for_timeout(200)
        t2 = await pg.evaluate("document.querySelector('#rtiout').textContent")
        check("Kannada letter follows the office choice", "ತಹಶೀಲ್ದಾರ್ ಕಚೇರಿ" in t2, t2[:300])
        await pg.select_option("#rtiform select[name=ll]", "en"); await pg.wait_for_timeout(200)
        te = await pg.evaluate("document.querySelector('#rtiout').textContent")
        check("English letter still works", "Public Information Officer" in te and "Right to Information Act, 2005" in te, te[:200])
        await pg.select_option("#rtiform select[name=ll]", "hi"); await pg.wait_for_timeout(200)
        th = await pg.evaluate("document.querySelector('#rtiout').textContent")
        check("Hindi letter still works", "सूचना का अधिकार अधिनियम, 2005" in th, th[:200])
        await pg.goto(BASE + "/#schemes", wait_until="load")
        await pg.evaluate("CIVV4.openSchemes()"); await pg.wait_for_selector("#schout", timeout=10000)
        await pg.evaluate("CIVV4.openSchemes('29')") if await pg.evaluate("CIVV4.openSchemes.length") else None
        st = await pg.evaluate("""async () => { const j = await (await fetch('data/schemes.json')).json();
            return j.s.filter(s => s.lvl === 'state' && s.st && s.st.includes(29)).map(s => s.id); }""")
        check("7 Karnataka State schemes in data", len(st) == 7, str(st))
        sel = await pg.query_selector("#schform select[name=st], select[name=st]")
        if sel:
            await pg.select_option("#" + await sel.get_attribute("id") if await sel.get_attribute("id") else "select[name=st]", "29"); await pg.wait_for_timeout(400)
            out = await pg.evaluate("document.querySelector('#schout').textContent")
            check("scheme finder lists Karnataka State schemes", "Gruha Lakshmi" in out and "Sandhya Suraksha" in out, out[:300])
        await pg.goto(BASE + "/bengaluru/", wait_until="load")
        body = await pg.text_content("body")
        check("pilot page loads with AI-built notice", "AI-built" in body and "Bengaluru Urban pilot pack" in body)
        check("no page errors", not errs, "; ".join(errs)[:300])
        await b.close()
    print(f"{sum(results)}/{len(results)} passed")
    sys.exit(0 if all(results) else 1)
asyncio.run(main())
