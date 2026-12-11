"""Browser tests for the Voiceless home (/home/), phone 390x844 (plus one desktop pass).
No real AI or voice service is used: speech is a scripted fake, AI providers are Playwright routes.
Usage: python tests/home_check.py [base_url] [shot_dir]"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-shots/home"
os.makedirs(OUT, exist_ok=True)
ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
R = []
def ok(name, cond, info=""): R.append((name, bool(cond), str(info)[:300])); print(("PASS " if cond else "FAIL ") + name, ("" if cond else info))

# Fake speech: records what would be spoken; voices for hi-IN and en-IN unless NOVOICE; optional fake recogniser.
SPEECH = """(() => {
  window.__spoken = [];
  const S = window.speechSynthesis;
  if (S) { S.speak = u => { window.__spoken.push([u.lang, u.text]); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 5); };
           S.cancel = () => {}; S.getVoices = () => (window.NOVOICE ? [] : [{ lang: 'hi-IN', name: 'hi' }, { lang: 'en-IN', name: 'en' }]); }
  if (window.FAKE_STT === false) { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; }
  else { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { window.__sttLang = this.lang;
      setTimeout(() => { const r = [{ transcript: window.FAKE_STT || 'नासिक में साक्षरता', confidence: 0.9 }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 30); }
    stop() { this.onend && this.onend(); } }; }
})();"""

async def ready(pg):
    await pg.wait_for_function("window.VH && VH.state().ready", timeout=20000)

async def answer(pg, prev_text=None):
    await pg.wait_for_function("(p) => { const a = document.querySelector('#answer'); return a && !a.hidden && a.dataset.kind && a.innerText !== p }", arg=prev_text or "", timeout=20000)
    return await pg.evaluate("""() => { const a = document.querySelector('#answer');
      return { kind: a.dataset.kind, engine: a.dataset.engine, tile: a.dataset.tile, text: a.innerText, cites: (a.querySelector('.cites')||{}).innerText || '',
               links: [...a.querySelectorAll('a')].map(x => x.getAttribute('href')), table: !!a.querySelector('table') } }""")

async def visible_notice(pg):
    return await pg.evaluate("""() => { const n = document.querySelector('#notice'); const r = n.getBoundingClientRect();
      return { vis: r.height > 0 && r.top >= 0 && r.top < innerHeight, h: Math.round(n.querySelector('b').getBoundingClientRect().height), text: n.innerText, footer: document.querySelector('footer .nog').innerText, ow: document.documentElement.scrollWidth - innerWidth } }""")

async def new_page(b, ext, init="", **kw):
    ctx = await b.new_context(viewport=kw.pop("viewport", {"width": 390, "height": 844}), is_mobile=kw.pop("mobile", True), has_touch=True, device_scale_factor=2, service_workers="block", **kw)
    await ctx.add_init_script(init + SPEECH)
    pg = await ctx.new_page(); logs = []
    pg.on("console", lambda m: logs.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: logs.append(str(e)))
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(BASE) and not r.url.startswith("data:") else None)
    return ctx, pg, logs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)

        # ---- 1. first visit from a Hindi phone: language picker suggests Hindi; home in Hindi ----
        ext = []
        ctx, pg, logs = await new_page(b, ext, locale="hi-IN")
        await pg.goto(BASE + "/home/", wait_until="load"); await ready(pg)
        sheet = await pg.evaluate("() => ({ open: document.querySelector('#langSheet').open, first: document.querySelector('#langList button').dataset.lang, names: [...document.querySelectorAll('#langList button')].map(b => b.firstChild.textContent) })")
        await pg.screenshot(path=f"{OUT}/language-picker.png")
        ok("first visit: language picker opens, Hindi suggested first", sheet["open"] and sheet["first"] == "hi", sheet)
        ok("picker shows each language in its own script", all(n in sheet["names"] for n in ["हिन्दी", "English", "বাংলা", "தமிழ்", "తెలుగు", "मराठी", "ગુજરાતી", "ಕನ್ನಡ", "മലയാളം", "ਪੰਜਾਬੀ"]), sheet["names"])
        await pg.click('#langList button[data-lang="hi"]')
        st = await pg.evaluate("() => ({ lang: document.documentElement.lang, mic: document.querySelector('#micLabel').innerText, tile: document.querySelector('#t-tile_ration').innerText, saved: localStorage.getItem('vh-lang') })")
        ok("Hindi UI: html lang, mic and tiles in Hindi, choice saved", st["lang"] == "hi" and "बोलिए" in st["mic"] and st["tile"] == "राशन" and st["saved"] == "hi", st)
        n = await visible_notice(pg)
        ok("Hindi: AI-built / not-official notice visible in Hindi, on one line, with a More link", n["vis"] and "AI" in n["text"] and "सरकारी वेबसाइट नहीं" in n["text"] and n["h"] <= 40, n)
        await pg.click("#noticeMore")
        full = await pg.evaluate("() => ({ open: !document.querySelector('#noticeFull').hidden, exp: document.querySelector('#noticeMore').getAttribute('aria-expanded'), text: document.querySelector('#noticeFull').innerText })")
        ok("More opens the full notice (Hindi + English not-official line + About)", full["open"] and full["exp"] == "true" and "Not an official Government of India product" in full["text"] and "भारत सरकार" in full["text"], full)
        await pg.click("#noticeMore")
        h1 = await pg.evaluate("() => [...document.querySelectorAll('h1')].map(h => h.innerText)")
        ok("exactly one h1: what this is for, in Hindi", len(h1) == 1 and "हेल्पलाइन" in h1[0], h1)
        ok("phone: no horizontal overflow", n["ow"] <= 1, n["ow"])
        sizes = await pg.evaluate("() => ({ mic: document.querySelector('#mic').getBoundingClientRect().height, tiles: [...document.querySelectorAll('.tile:not([hidden])')].map(t => t.getBoundingClientRect().height), n: document.querySelectorAll('.tile:not([hidden])').length })")
        ok("big targets: mic >= 150px, 8 visible tiles >= 64px (helpline tile hidden until it has a number)", sizes["mic"] >= 150 and sizes["n"] == 8 and min(sizes["tiles"]) >= 64, sizes)
        await pg.screenshot(path=f"{OUT}/home-hi.png")

        # tile without a district -> district picker; pick Maharashtra / Nashik -> the tile runs
        await pg.click('.tile[data-tile="office"]')
        await pg.wait_for_function("document.querySelector('#distSheet').open")
        await pg.wait_for_function("document.querySelectorAll('#state option').length > 30")
        await pg.select_option("#state", "27")
        await pg.wait_for_function("document.querySelectorAll('#district option').length > 30")
        await pg.select_option("#district", "487"); await pg.click("#distDone")
        a = await answer(pg)
        ok("district office tile (Hindi): office names, Who's Who link, source", a["tile"] == "office" and "कलेक्टर" in a["text"] and any("whos-who" in (l or "") for l in a["links"]) and "District administration websites" in a["cites"], a)
        await pg.screenshot(path=f"{OUT}/tile-answer-hi.png")
        sp = await pg.evaluate("window.__spoken")
        ok("answer spoken automatically in hi-IN", any(x[0] == "hi-IN" and "कार्यालय" in x[1] for x in sp), sp[-2:])
        await pg.evaluate("window.__spoken = []"); await pg.click("#replay")
        ok("replay speaks again", len(await pg.evaluate("window.__spoken")) > 0)
        ok("district carried into chat context", await pg.evaluate("VH.agent.ctx.code === 487 && JSON.parse(localStorage.getItem('vh-district')).code === 487"))

        # chat by typing, in Hindi, uses the chosen district; offline engine; no outside requests
        await pg.fill("#q", "यहाँ साक्षरता कितनी है?"); await pg.click("#send")
        a = await answer(pg, a["text"])
        ok("Hindi chat: answer from data with source + year (district from context)", "82.3%" in a["text"] and "Census of India 2011" in a["cites"] and "साक्षरता दर" in a["text"] and a["engine"] == "offline", a)
        await pg.screenshot(path=f"{OUT}/chat-answer-hi.png")
        await pg.fill("#q", "नासिक में जाति के आँकड़े"); await pg.click("#send")
        a = await answer(pg, a["text"])
        ok("Hindi: caste question refused", a["kind"] == "blocked" and "जाति" in a["text"] and "%" not in a["text"], a)

        # voice: fake recogniser in hi-IN -> question -> spoken answer
        await pg.evaluate("window.__spoken = []; window.FAKE_STT = 'नासिक में बारिश'")
        await pg.click("#mic")
        a = await answer(pg, a["text"])
        ok("voice question: recogniser used hi-IN, answer from IMD data", await pg.evaluate("window.__sttLang") == "hi-IN" and "India Meteorological Department" in a["cites"], a)
        ok("voice answer read aloud", len(await pg.evaluate("window.__spoken")) > 0)
        ok("earlier answers kept in history", await pg.evaluate("document.querySelectorAll('#history .answer').length") >= 2)
        ok("Hindi offline session: no external requests", not ext, ext[:5])
        ok("Hindi session: no console errors", not logs, logs[:5])

        # ---- 2. switch to English: strings, speech locale, persistence ----
        await pg.click("#langBtn"); await pg.click('#langList button[data-lang="en"]')
        st = await pg.evaluate("() => ({ lang: document.documentElement.lang, mic: document.querySelector('#micLabel').innerText, tile: document.querySelector('#t-tile_ration').innerText, en: document.querySelector('#en-notice').hidden })")
        ok("switch to English: UI changes, duplicate English notice hidden", st["lang"] == "en" and st["mic"] == "Tap and speak" and st["tile"] == "Ration" and st["en"], st)
        await pg.reload(); await ready(pg); await pg.wait_for_timeout(300)
        ok("English choice survives reload, no picker on return", await pg.evaluate("document.documentElement.lang === 'en' && !document.querySelector('#langSheet').open"))
        n = await visible_notice(pg)
        ok("English: AI-built / not-official notice visible", n["vis"] and "Made by AI" in n["text"] and "Not a govt website" in n["text"] and n["h"] <= 40 and "Not an official Government of India website" in n["footer"], n)
        await pg.evaluate("scrollTo(0,0)"); await pg.screenshot(path=f"{OUT}/home-en.png")
        await pg.evaluate("window.__spoken = []"); await pg.click('.tile[data-tile="pension"]')
        a = await answer(pg)
        ok("pension tile (English): NSAP pensions, myScheme source, spoken in en-IN", "Old age pension" in a["text"] and "myScheme" in a["cites"] and any(x[0] == "en-IN" for x in await pg.evaluate("window.__spoken")), a)
        await pg.click('.tile[data-tile="police"]')
        a = await answer(pg, a["text"])
        ok("police tile: national helplines with tel: links and sources", "tel:112" in a["links"] and "tel:1930" in a["links"] and "112.gov.in" in " ".join(l or "" for l in a["links"]) + a["cites"] or "Emergency Response Support System" in a["cites"], a)
        ok("helpline tile with no number is hidden", await pg.evaluate("document.querySelector('.tile[data-tile=\"helpline\"]').hidden"))
        sw = await pg.evaluate("""() => { const a = document.querySelector('#shareWA'); const u = new URL(a.href); return { host: u.host, text: u.searchParams.get('text') || '', thumbs: document.querySelectorAll('#answer .fb .thumb').length } }""")
        ok("answer has Share on WhatsApp (wa.me, short answer + voiceless.in link + AI notice) and 👍/👎", sw["host"] == "wa.me" and "https://voiceless.in/?tile=police" in sw["text"] and "made by AI" in sw["text"] and "112" in sw["text"] and sw["thumbs"] == 2, sw)
        await pg.click('#answer .thumb[data-v="up"]')
        fb = await pg.evaluate("() => ({ pressed: document.querySelector('#answer .thumb[data-v=\"up\"]').getAttribute('aria-pressed'), dis: document.querySelector('#answer .thumb[data-v=\"down\"]').disabled, thanks: (document.querySelector('#answer .fbthanks')||{}).innerText || '' })")
        ok("thumb up: pressed, other disabled, thanks shown", fb["pressed"] == "true" and fb["dis"] and "Thank" in fb["thanks"], fb)
        await pg.click('.tile[data-tile="mp"]')
        a = await answer(pg, a["text"])
        ok("MP tile: Lok Sabha seats only, links to sansad.in, no names", "Dindori" in a["text"] and "https://sansad.in/ls/members" in a["links"] and "Shri" not in a["text"], a)
        await pg.click('.tile[data-tile="map"]')
        a = await answer(pg, a["text"])
        ok("map tile: opens this district on the map", any(l and l.endswith("/d/487/") for l in a["links"]), a["links"])
        await pg.screenshot(path=f"{OUT}/map-entry-en.png")
        href = await pg.evaluate("() => document.querySelector('#answer a.act.primary').href")
        same_origin = href.startswith(BASE.split("/home")[0].rstrip("/") + "/")
        if same_origin:
            await pg.click("#answer a.act.primary")
            await pg.wait_for_url(re.compile(r"#district=487"), timeout=20000); await pg.wait_for_load_state("load"); await pg.wait_for_timeout(2500)
            ok("map entry opens the map on Nashik (/d/487/ -> /#district=487)", "Nashik" in await pg.inner_text("body"))
            await pg.screenshot(path=f"{OUT}/map-opened-nashik.png")
        else:
            # Standalone/preview export: the map lives on another site (--base), so do not follow it; check the target instead.
            ok("map entry links to this district on the map site (cross-origin, not followed)", href.endswith("/d/487/"), href)
        await ctx.close()

        # ---- 3. geolocation (consented) finds the district on the device ----
        ext = []
        ctx, pg, logs = await new_page(b, ext, locale="en-IN", geolocation={"latitude": 25.5941, "longitude": 85.1376}, permissions=["geolocation"])
        await pg.goto(BASE + "/home/?lang=en", wait_until="load"); await ready(pg)
        await pg.click("#distBtn"); await pg.click("#useLoc")
        await pg.wait_for_selector("#locYes", timeout=15000)
        ok("location -> asks to confirm Patna", "Patna" in await pg.inner_text("#locMsg"))
        await pg.click("#locYes")
        ok("confirmed district saved", await pg.evaluate("VH.state().district && VH.state().district.name === 'Patna'"))
        ok("location never sent anywhere", not ext, ext[:5])
        await ctx.close()

        # ---- 4. AI proxy rate-limited -> offline answer; proxy answer grounded; no mic -> graceful ----
        for scenario in ("429", "ok"):
            ext = []
            ctx, pg, logs = await new_page(b, ext, init="window.FAKE_STT = false;", locale="en-IN")
            async def inject(route):
                r = await route.fetch(); body = await r.text()
                await route.fulfill(response=r, body=body.replace('<meta name="chat-proxy" content="">', '<meta name="chat-proxy" content="https://proxy.test/v1">'))
            await pg.route(re.compile(r".*/home/(\?.*)?$"), inject)
            calls = []
            events = []
            async def proxy(route):
                body = json.loads(route.request.post_data or "{}")
                if route.request.url.endswith("/v1/event"):
                    events.append(body); return await route.fulfill(status=204, headers={"access-control-allow-origin": "*"})
                calls.append(body.get("model"))
                if scenario == "429": return await route.fulfill(status=429, content_type="application/json", headers={"access-control-allow-origin": "*"}, body='{"error":"rate_limited"}')
                tools = [m for m in body["messages"] if m.get("role") == "tool"]
                if not tools: msg = {"role": "assistant", "content": "", "tool_calls": [{"id": "1", "type": "function", "function": {"name": "find_district", "arguments": '{"query":"Nashik"}'}}]}
                elif len(tools) == 1: msg = {"role": "assistant", "content": "", "tool_calls": [{"id": "2", "type": "function", "function": {"name": "get_district", "arguments": '{"code":487,"metrics":["literacy"]}'}}]}
                else: msg = {"role": "assistant", "content": "Nashik's literacy rate is 82.3% (Census of India 2011)."}
                await route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps({"choices": [{"message": msg}]}))
            await pg.route("https://proxy.test/**", proxy)
            await pg.goto(BASE + "/home/?lang=en&d=487", wait_until="load"); await ready(pg)
            await pg.fill("#q", "What is the literacy rate in Nashik?"); await pg.click("#send")
            a = await answer(pg)
            if scenario == "429":
                ok("free AI quota used up (429) -> offline answer from data", a["engine"] == "offline-fallback" and "82.3%" in a["text"] and "quota" in a["text"].lower(), a)
                await pg.click("#mic")
                ok("no speech recognition -> clear message, typing still works", "does not work in this browser" in await pg.inner_text("#micStatus"))
            else:
                ok("proxy AI answer: tool-grounded, cites the data", a["engine"] == "proxy" and "82.3%" in a["text"] and "Census of India 2011" in a["cites"] and calls and calls[0] == "auto", a)
                await pg.wait_for_timeout(300)
                kinds = [e.get("t") for e in events]; keys = set(k for e in events for k in e)
                ok("anonymous counts: visit + question sent as fixed labels only (no question text, no district)", "visit" in kinds and "question" in kinds and keys <= {"t", "lang", "topic", "u"} and not any("Nashik" in json.dumps(e) for e in events), events)
            await ctx.close()

        # ---- 5. a phone without a voice for the language: text stays, note explains ----
        ext = []
        ctx, pg, logs = await new_page(b, ext, init="window.NOVOICE = true;", locale="ta-IN")
        await pg.goto(BASE + "/home/?d=487", wait_until="load"); await ready(pg)
        ok("Tamil phone: Tamil suggested on first visit", await pg.evaluate("document.querySelector('#langList button').dataset.lang") == "ta")
        await pg.click('#langList button[data-lang="ta"]')
        await pg.click('.tile[data-tile="ration"]')
        a = await answer(pg)
        await pg.wait_for_selector("#answer .vnote", timeout=5000)
        t = await pg.inner_text("#answer")
        ok("no voice on phone -> note on screen; tile details flagged as English", "Detailed answers are in English" in t or "ஆங்கிலத்தில்" in t, t[:200])
        ok("no voice -> spoken nothing, explains", "text-to-speech" in t and not await pg.evaluate("window.__spoken.length"), t[-300:])
        await ctx.close()

        # ---- 6. desktop sanity ----
        ext = []
        ctx, pg, logs = await new_page(b, ext, viewport={"width": 1280, "height": 900}, mobile=False, locale="en-IN")
        await pg.goto(BASE + "/home/?lang=en", wait_until="load"); await ready(pg)
        n = await visible_notice(pg)
        ok("desktop: notice visible, no overflow", n["vis"] and n["ow"] <= 1, n)
        ok("desktop: no console errors", not logs, logs[:5])
        await ctx.close()
        await b.close()
    fails = [r for r in R if not r[1]]
    print(f"\n{len(R) - len(fails)}/{len(R)} passed")
    json.dump([{"name": n, "pass": c, "info": i} for n, c, i in R], open(f"{OUT}/home-results.json", "w"), indent=1, ensure_ascii=False)
    sys.exit(1 if fails else 0)

asyncio.run(main())
