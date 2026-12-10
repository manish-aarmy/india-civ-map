"""Browser tests for the scheme eligibility checker (/home/check/), phone 390x844 and desktop 1280.
Usage: python tests/eligibility_check.py [base_url] [shot_dir]   (base_url serves the repository root, e.g. python -m http.server 8000)
Checks: Kannada default, 3-language picker, one question at a time, all three schemes end to end, number input,
back button, language switch mid-flow, disclaimer (kn/hi/en), WhatsApp wa.me share link, print button, report link, sources, no external requests, no horizontal scroll."""
import asyncio, os, re, sys
from urllib.parse import unquote
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-shots/eligibility"
os.makedirs(OUT, exist_ok=True)
R = []
def ok(name, cond, info=""): R.append((name, bool(cond), str(info)[:300])); print(("PASS " if cond else "FAIL ") + name, ("" if cond else info))
URL = BASE + "/home/check/"
DISC = {"en": "Built with AI, not an official government service; rules can change, confirm at the office",
        "kn": "AI ಬಳಸಿ ತಯಾರಿಸಲಾಗಿದೆ, ಇದು ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಸೇವೆಯಲ್ಲ; ನಿಯಮಗಳು ಬದಲಾಗಬಹುದು, ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ",
        "hi": "AI की मदद से बनाया गया, यह सरकारी सेवा नहीं है; नियम बदल सकते हैं, कार्यालय में पुष्टि करें"}

async def run_flow(pg, scheme, steps):
    await pg.click(f'[data-scheme="{scheme}"]')
    for kind, v in steps:
        await pg.wait_for_selector("#screenQ:not([hidden])")
        if kind == "num":
            await pg.fill("#numIn", v); await pg.click("#btnNext")
        else:
            await pg.click(f'#qBody [data-v="{v}"]')
    await pg.wait_for_selector("#result .verdict")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for w, h in [(390, 844), (1280, 900)]:
            ctx = await b.new_context(viewport={"width": w, "height": h})
            pg = await ctx.new_page(); errs = []; ext = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(BASE) and not r.url.startswith("data:") else None)
            await pg.goto(URL); await pg.wait_for_selector("html[data-ready]")
            tag = f"{w}: "
            ok(tag + "Kannada is the default language", await pg.evaluate("document.documentElement.lang") == "kn" and await pg.input_value("#lang") == "kn")
            opts = await pg.eval_on_selector_all("#lang option", "els => els.map(e => e.value)")
            ok(tag + "language picker offers kn, hi, en", opts == ["kn", "hi", "en"], opts)
            ok(tag + "three schemes listed", await pg.locator("#schemeList button").count() == 3)
            top = await pg.inner_text("#notice")
            ok(tag + "Kannada disclaimer at the top + English notices", DISC["kn"] in top and "Not an official Government of India product" in top, top)
            await pg.screenshot(path=f"{OUT}/{w}-kn-pick.png")
            # --- PM-Kisan, English, via language switch mid-flow
            await pg.click('[data-scheme="pm_kisan"]')
            ok(tag + "one question at a time", await pg.locator("#qBody .opt-btn").count() == 2 and await pg.locator("#qText").inner_text() != "")
            q_kn = await pg.inner_text("#qText")
            await pg.select_option("#lang", "en"); q_en = await pg.inner_text("#qText")
            ok(tag + "switching language keeps the question and re-renders it", q_kn != q_en and "land" in q_en.lower(), q_en)
            ok(tag + "URL carries ?lang=en", "lang=en" in pg.url)
            await pg.click('#qBody [data-v="yes"]')
            ok(tag + "progress text", re.search(r"Question 2 of \d+", await pg.inner_text("#progress")) is not None, await pg.inner_text("#progress"))
            await pg.click("#btnBack")
            ok(tag + "Back returns to the previous question", "land" in (await pg.inner_text("#qText")).lower())
            await pg.click('#qBody [data-v="yes"]')
            for v in ["before", "no", "no", "no", "no", "no", "no", "no"]: await pg.click(f'#qBody [data-v="{v}"]')
            await pg.wait_for_selector("#result .verdict")
            ok(tag + "PM-Kisan likely eligible (en)", "Likely eligible" in await pg.inner_text("#result .verdict"))
            res = await pg.inner_text("#result")
            ok(tag + "result has documents checklist, how to apply, sources, benefit, helplines", all(s in res for s in ["Documents to keep ready", "Where and how to apply", "Government sources", "₹6,000", "155261"]), res[:200])
            ok(tag + "English disclaimer shown in the result", DISC["en"] in res)
            ok(tag + "documents are checkboxes", await pg.locator("#result .checklist input[type=checkbox]").count() >= 4)
            ok(tag + "sources link to https gov pages", await pg.locator("#result .srcs a[href^='https://']").count() >= 3)
            href = await pg.get_attribute("#btnShare", "href")
            ok(tag + "WhatsApp share is a wa.me/?text= link with the summary and disclaimer", href.startswith("https://wa.me/?text=") and DISC["en"] in unquote(href) and "pmkisan.gov.in" in unquote(href), href[:120])
            ok(tag + "share text does not contain answers", "k_land" not in unquote(href))
            rep = await pg.get_attribute("#reportLink", "href")
            ok(tag + "report-a-mistake link opens the data-error issue form", rep.startswith("https://github.com/manish-aarmy/india-civ-map/issues/new") and "data-error.yml" in rep and "pm_kisan" in rep, rep)
            ok(tag + "print button present", await pg.locator("#btnPrint").count() == 1)
            await pg.evaluate("window.print = () => { window.__printed = true }"); await pg.click("#btnPrint")
            ok(tag + "print button calls window.print", await pg.evaluate("window.__printed === true"))
            # switch to Hindi on the result
            await pg.select_option("#lang", "hi")
            hi = await pg.inner_text("#result")
            ok(tag + "result re-renders in Hindi with the Hindi disclaimer", DISC["hi"] in hi and re.search(r"[\u0900-\u097F]", hi) is not None)
            await pg.select_option("#lang", "kn")
            kn = await pg.inner_text("#result")
            ok(tag + "result re-renders in Kannada with the Kannada disclaimer", DISC["kn"] in kn and re.search(r"[\u0C80-\u0CFF]", kn) is not None)
            hs = await pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1")
            ok(tag + "no horizontal scroll on the result", hs)
            # --- Ration card: number input, validation, unsure
            await pg.click("#btnAgain")
            await pg.click('[data-scheme="ration_card"]')
            await pg.click('#qBody [data-v="yes"]'); await pg.click('#qBody [data-v="no"]')
            await pg.click("#btnNext"); ok(tag + "empty number shows an error and stays", len(await pg.inner_text("#qErr")) > 0)
            await pg.fill("#numIn", "₹1,50,000"); await pg.click("#btnNext")
            for v in ["no", "no", "no", "no", "no", "no"]: await pg.click(f'#qBody [data-v="{v}"]')
            await pg.wait_for_selector("#result .verdict")
            ok(tag + "ration card: income above ₹1.20 lakh is likely not eligible", "likely_not" in await pg.get_attribute("#result .verdict", "class"))
            ok(tag + "ration card: suspended-applications warning is shown", await pg.locator("#result .warnbox").count() >= 1)
            await pg.click("#btnAgain")
            await pg.click('[data-scheme="ration_card"]')
            await pg.click('#qBody [data-v="yes"]'); await pg.click('#qBody [data-v="yes"]'); await pg.click('#qBody [data-v="unsure"]')
            for v in ["no", "no", "no", "no", "no", "no"]: await pg.click(f'#qBody [data-v="{v}"]')
            await pg.wait_for_selector("#result .verdict")
            ok(tag + "ration card: unknown income gives check at office", "check_at_office" in await pg.get_attribute("#result .verdict", "class"))
            # --- Pension, Hindi
            await pg.click("#btnAgain"); await pg.select_option("#lang", "hi")
            await pg.click('[data-scheme="old_age_pension"]')
            await pg.click('#qBody [data-v="yes"]'); await pg.fill("#numIn", "72"); await pg.click("#btnNext")
            await pg.click('#qBody [data-v="no"]'); await pg.click('#qBody [data-v="yes"]')
            await pg.wait_for_selector("#result .verdict")
            ok(tag + "pension: age 72 with BPL card is likely eligible (hi)", "likely_eligible" in await pg.get_attribute("#result .verdict", "class") and DISC["hi"] in await pg.inner_text("#result"))
            await pg.screenshot(path=f"{OUT}/{w}-hi-result.png")
            await pg.click("#btnAgain"); await pg.select_option("#lang", "en")
            ok(tag + "no external requests (no trackers, fonts, APIs)", not ext, ext)
            ok(tag + "no console or page errors", not errs, errs)
            await ctx.close()
        await b.close()
    bad = [r for r in R if not r[1]]
    print(f"\n{len(R) - len(bad)}/{len(R)} checks passed")
    sys.exit(1 if bad else 0)
asyncio.run(main())
