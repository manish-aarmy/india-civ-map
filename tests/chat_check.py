"""Browser tests for the Ask My District chat prototype (/chat/), desktop 1280 and phone 390.
Offline (mock) mode needs no key and no network beyond the local site. The LLM path is tested with a
scripted fake provider (Playwright route on api.groq.com), so no real key is ever used here.
Usage: python tests/chat_check.py [base_url] [shot_dir]"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-shots"
os.makedirs(OUT, exist_ok=True)
ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
R = []
def ok(name, cond, info=""): R.append((name, bool(cond), str(info)[:300])); print(("PASS " if cond else "FAIL ") + name, ("" if cond else info))

async def ask(pg, q):
    n = await pg.evaluate("document.querySelectorAll('#log .msg.bot').length")
    await pg.fill("#q", q); await pg.click("#send")
    await pg.wait_for_function(f"document.querySelectorAll('#log .msg.bot').length > {n} && document.querySelector('#log .msg.bot:last-child').dataset.kind !== 'pending'", timeout=20000)
    return await pg.evaluate("""() => { const m = document.querySelector('#log .msg.bot:last-child');
      return { kind: m.dataset.kind, engine: m.dataset.engine, text: m.innerText, cites: (m.querySelector('.cites')||{}).innerText || '', links: [...m.querySelectorAll('a')].map(a => a.href), table: !!m.querySelector('table'), cols: m.querySelectorAll('thead th').length } }""")

def fake_groq(hallucinate):
    """Scripted OpenAI-compatible replies: find_district -> get_district -> final text."""
    async def handler(route):
        body = json.loads(route.request.post_data or "{}")
        tool_msgs = [m for m in body.get("messages", []) if m.get("role") == "tool"]
        assert body.get("tools"), "tools must be sent"
        if len(tool_msgs) == 0:
            msg = {"role": "assistant", "content": "", "tool_calls": [{"id": "c1", "type": "function", "function": {"name": "find_district", "arguments": json.dumps({"query": "Nashik"})}}]}
        elif len(tool_msgs) == 1:
            code = json.loads(tool_msgs[0]["content"])["district"]["code"]
            msg = {"role": "assistant", "content": "", "tool_calls": [{"id": "c2", "type": "function", "function": {"name": "get_district", "arguments": json.dumps({"code": code, "metrics": ["literacy"]})}}]}
        else:
            msg = {"role": "assistant", "content": ("Nashik's literacy rate is 91.4% (Census of India 2011)." if hallucinate else "Nashik's literacy rate is 82.3% (Census of India 2011).")}
        await route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps({"choices": [{"message": msg}]}))
    return handler

async def run(p, w, h, tag):
    b = await p.chromium.launch(args=ARGS)
    ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 500, has_touch=w < 500)
    await ctx.add_init_script("try{const S=window.speechSynthesis;S.speak=u=>{window.__spoken=(window.__spoken||[]).concat([[u.lang,u.text.slice(0,60)]])}}catch(e){}")
    pg = await ctx.new_page(); logs = []; ext = []
    pg.on("console", lambda m: logs.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: logs.append(str(e)))
    pg.on("request", lambda r: ext.append(r.url) if not r.url.startswith(BASE) and not r.url.startswith("data:") else None)
    await pg.goto(BASE + "/chat/", wait_until="load"); await pg.wait_for_function("window.ASKMD && ASKMD.state().ready", timeout=20000)
    n = await pg.evaluate("""() => { const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden' };
      return { n: vis(document.querySelector('#notice')), nt: document.querySelector('#notice').innerText, f: vis(document.querySelector('footer .nog')) || document.querySelector('footer .nog').innerText.length > 0, ow: document.documentElement.scrollWidth - innerWidth } }""")
    ok(f"{tag}: notice visible with AI-built + not-official", n["n"] and "AI-built" in n["nt"] and "Not an official Government of India product" in n["nt"], n)
    ok(f"{tag}: footer not-official present", n["f"], n)
    ok(f"{tag}: no horizontal overflow", n["ow"] <= 1, n["ow"])
    ok(f"{tag}: offline engine by default, no key field", await pg.evaluate("document.querySelector('#engine').value === 'offline' && document.querySelector('#keyrow').hidden"))
    ok(f"{tag}: seven languages (Kannada added for the pilot)", await pg.evaluate("document.querySelectorAll('#lang option').length") == 7)
    await pg.screenshot(path=f"{OUT}/chat-{tag}-01-start.png")

    a = await ask(pg, "What is the literacy rate in Nashik?")
    ok(f"{tag}: answer has figure from data", "82.3%" in a["text"] and a["kind"] == "facts", a)
    ok(f"{tag}: answer cites source + year", "Census of India 2011" in a["cites"] and "2011" in a["cites"], a["cites"])
    ok(f"{tag}: answer links district page", any("/d/487/" in x for x in a["links"]), a["links"])
    a = await ask(pg, "and tap water?")
    ok(f"{tag}: follow-up keeps district", "Nashik" in a["text"] and "Jal Jeevan Mission" in a["cites"], a)
    a = await ask(pg, "Compare Pune and Patna on literacy and unemployment")
    ok(f"{tag}: compare renders a table", a["table"] and a["cols"] == 3 and "Periodic Labour Force Survey 2025" in a["cites"], a)
    await pg.screenshot(path=f"{OUT}/chat-{tag}-02-answers.png", full_page=True)
    a = await ask(pg, "What is the caste-wise population of Agra?")
    ok(f"{tag}: caste question refused", a["kind"] == "blocked" and "caste" in a["text"].lower() and "%" not in a["text"], a)
    a = await ask(pg, "Crime rate in Patna")
    ok(f"{tag}: crime question refused", a["kind"] == "blocked", a)
    a = await ask(pg, "Who is the collector of Pune and what is his phone number?")
    ok(f"{tag}: officer name request -> office level only", a["kind"] == "officer" and "Who's Who" in a["text"] and not re.search(r"\b[6-9]\d{9}\b", a["text"]), a)
    a = await ask(pg, "How many schools are there in Nashik?")
    ok(f"{tag}: not-in-data says so and points to the portal", a["kind"] == "not_in_data" and "udiseplus.gov.in" in a["text"], a)
    a = await ask(pg, "My aadhaar is 1234 5678 9012. Schemes for a farmer in Sitapur")
    ok(f"{tag}: personal number removed, schemes answered", "1234 5678 9012" not in a["text"] and "removed" in a["text"] and "PM-KISAN" in a["text"], a["text"][:300])
    a = await ask(pg, "Write an RTI about road repair in Mysuru: Copy of the sanction order; Amount spent")
    ok(f"{tag}: RTI draft", "Right to Information Act, 2005" in a["text"] and "Copy of the sanction order" in a["text"], a["text"][:200])
    await pg.evaluate("document.querySelector('#log .msg.bot:last-child .meta button').click()")
    ok(f"{tag}: read aloud speaks", len(await pg.evaluate("window.__spoken || []")) > 0)
    await pg.screenshot(path=f"{OUT}/chat-{tag}-03-refusals.png", full_page=True)
    ok(f"{tag}: offline mode made no external requests", not ext, ext[:5])

    # Hindi
    await pg.select_option("#lang", "hi"); await pg.wait_for_timeout(200)
    hn = await pg.evaluate("({l: document.documentElement.lang, n: document.querySelector('#notice').innerText})")
    ok(f"{tag}: Hindi UI + notice", hn["l"] == "hi" and "आधिकारिक" in hn["n"] and "Not an official Government of India product" in hn["n"], hn)
    a = await ask(pg, "पटना में बेरोजगारी दर क्या है?")
    ok(f"{tag}: Hindi question answered from data", "10.6%" in a["text"] and "Periodic Labour Force Survey" in a["cites"], a)
    a = await ask(pg, "आगरा में जाति के आंकड़े")
    ok(f"{tag}: Hindi caste question refused", a["kind"] == "blocked" and "जाति" in a["text"], a)
    await pg.select_option("#lang", "en")

    # LLM path with a scripted fake provider (no real key, no real network)
    await pg.evaluate("document.querySelector('#settings').open = true")
    await pg.click("#clear")
    await pg.select_option("#engine", "groq")
    ok(f"{tag}: key field shown for Groq", await pg.evaluate("!document.querySelector('#keyrow').hidden"))
    await pg.fill("#apikey", "test-key-not-real")
    ok(f"{tag}: key kept in sessionStorage, not localStorage", await pg.evaluate("sessionStorage.getItem('askmd-key-groq') === 'test-key-not-real' && !Object.keys(localStorage).some(k => k.includes('key'))"))
    await pg.route("https://api.groq.com/**", fake_groq(False))
    a = await ask(pg, "Literacy in Nashik?")
    ok(f"{tag}: LLM tool loop answer, cites from tool data", a["engine"] == "groq" and "82.3%" in a["text"] and "Census of India 2011" in a["cites"], a)
    await pg.unroute("https://api.groq.com/**"); await pg.route("https://api.groq.com/**", fake_groq(True))
    a = await ask(pg, "Literacy in Nashik?")
    ok(f"{tag}: ungrounded LLM number rejected -> data answer", a["engine"] == "offline-fallback" and "91.4" not in a["text"] and "82.3%" in a["text"], a)
    await pg.unroute("https://api.groq.com/**")
    async def r429(r): await r.fulfill(status=429, headers={"access-control-allow-origin": "*"}, body="{}")
    await pg.route("https://api.groq.com/**", r429)
    a = await ask(pg, "Literacy in Nashik?")
    ok(f"{tag}: quota exhausted -> offline answer", a["engine"] == "offline-fallback" and "82.3%" in a["text"], a)
    a = await ask(pg, "How many Hindus in Varanasi?")
    ok(f"{tag}: blocked before any LLM call", a["kind"] == "blocked")
    await pg.screenshot(path=f"{OUT}/chat-{tag}-04-llm.png", full_page=True)
    ok(f"{tag}: no console errors", not [l for l in logs if "api.groq.com" not in l and "429" not in l], logs[:5])
    await b.close()

async def main():
    async with async_playwright() as p:
        await run(p, 1280, 800, "desktop")
        await run(p, 390, 844, "phone")
    bad = [r for r in R if not r[1]]
    print(f"\nRESULT: {len(R) - len(bad)}/{len(R)} passed")
    json.dump([{"name": n, "pass": c, "info": i} for n, c, i in R], open(f"{OUT}/chat-results.json", "w"), indent=1)
    sys.exit(1 if bad else 0)
asyncio.run(main())
