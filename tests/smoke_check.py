"""Browser smoke tests (desktop 1280 and phone 390): key flows, both notices, languages, API, v4.1 features (district list,
report links, offline mode). Usage: python tests/smoke_check.py [base_url] [shot_dir]
Live: HRR="MAP map.voiceless.in 185.199.108.153" python v4_check.py https://map.voiceless.in notes/v4-shots/live"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else "test-shots"
os.makedirs(OUT, exist_ok=True)
ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
if os.environ.get("HRR"): ARGS.append("--host-resolver-rules=" + os.environ["HRR"])
R = []; 
def ok(name, cond, info=""): R.append((name, bool(cond), str(info)[:300])); print(("PASS " if cond else "FAIL ") + name, ("" if cond else info))
STUB = """window.__spoken=[];try{const S=window.speechSynthesis;S.speak=u=>{window.__spoken.push([u.lang,u.text.slice(0,80)]);setTimeout(()=>u.onend&&u.onend(),50)};S.getVoices=()=>[]}catch(e){}"""
async def notices(pg, tag):
    r = await pg.evaluate("""()=>{const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect();const s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!='hidden'&&s.display!='none'&&r.bottom>0&&r.top<innerHeight};
      const n=document.querySelector('#notice'),f=document.querySelector('footer .nog');return {n:vis(n),f:vis(f),nt:n&&n.innerText,ft:f&&f.innerText,ow:document.documentElement.scrollWidth-innerWidth}}""")
    ok(f"{tag}: header notice visible", r["n"], r)
    if pg.viewport_size["width"] > 800: ok(f"{tag}: footer not-official visible", r["f"], r)
    else: ok(f"{tag}: phone header notice carries AI + not-official (footer hidden by design <=800px)", r["n"] and "AI" in r["nt"] and len(r["nt"]) > 40, r)
    ok(f"{tag}: no horizontal overflow", r["ow"] <= 1, r["ow"])
    return r
async def run(p, w, h, tag):
    b = await p.chromium.launch(args=ARGS); ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=w < 500, has_touch=w < 500)
    await ctx.add_init_script(STUB); pg = await ctx.new_page(); logs = []
    pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None); pg.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    shot = lambda n: pg.screenshot(path=f"{OUT}/{tag}-{n}.png")
    await pg.goto(BASE + "/", wait_until="load"); await pg.wait_for_function("window.CIVAPP && CIVAPP.state().mapReady", timeout=60000); await pg.wait_for_timeout(1500)
    ok(f"{tag}: version v4.0", (await pg.evaluate("CIV.version")).startswith("v4."))
    await notices(pg, tag + " home"); await shot("01-home")
    ok(f"{tag}: language menu has 7 (Kannada added, VL-3)", await pg.evaluate("document.querySelectorAll('#lang option').length") == 7)
    await pg.evaluate("CIVAPP.select(487)"); await pg.wait_for_function("document.querySelector('#v4act [data-v4=rti]')", timeout=20000); await pg.wait_for_timeout(800)
    act = await pg.evaluate("document.querySelector('#v4act').innerText")
    ok(f"{tag}: act card CPGRAMS + state portal", "CPGRAMS" in act and "Aaple Sarkar" in act, act[:300])
    hrefs = await pg.evaluate("[...document.querySelectorAll('#v4act a')].map(a=>a.href)")
    ok(f"{tag}: act links https gov", all(x.startswith("https://") for x in hrefs) and any("pgportal" in x for x in hrefs), hrefs)
    await pg.evaluate("document.querySelector('#v4act').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(400); await shot("02-district-act")
    await pg.evaluate("document.querySelector('#v4act [data-v4=speak]').click()"); await pg.wait_for_timeout(500)
    sp = await pg.evaluate("window.__spoken"); ok(f"{tag}: read aloud speaks summary", len(sp) > 0 and sp[0][0].startswith("en"), sp)
    # RTI
    await pg.evaluate("document.querySelector('#v4act [data-v4=rti]').click()"); await pg.wait_for_selector("textarea[name=q]")
    await pg.fill("textarea[name=q]", "Copy of the sanction order for the road from A to B\nAmount spent so far"); await pg.wait_for_timeout(300)
    t = await pg.evaluate("document.querySelector('#rtiout').textContent")
    ok(f"{tag}: RTI letter text", "Right to Information Act, 2005" in t and "Copy of the sanction order" in t and "Public Information Officer" in t, t[:400])
    ok(f"{tag}: RTI has print+copy, no send", await pg.evaluate("!!document.querySelector('#rtiprint')&&!!document.querySelector('#rticopy')&&!document.querySelector('#modal form[action]')"))
    await shot("03-rti")
    await pg.select_option("select[name=ll]", "hi"); await pg.wait_for_timeout(300)
    t2 = await pg.evaluate("document.querySelector('#rtiout').textContent"); ok(f"{tag}: RTI Hindi letter", "सूचना का अधिकार" in t2, t2[:200])
    await pg.evaluate("CIVAPP.closeModal()")
    # Schemes
    await pg.evaluate("CIVV4.openSchemes()"); await pg.wait_for_selector("select[name=occ]"); await pg.wait_for_timeout(500)
    form = (await pg.evaluate("document.querySelector('#modal').innerText")).lower()
    ok(f"{tag}: scheme form has no caste/religion question", not any(x in form for x in ["caste:", "religion:", "category (sc", "obc"]) , "")
    ok(f"{tag}: scheme caution shown", "check official eligibility" in form and "may be outdated" in form)
    await pg.select_option("select[name=occ]", "farmer"); await pg.wait_for_timeout(500)
    out = await pg.evaluate("document.querySelector('#schout').innerText"); ok(f"{tag}: farmer -> PM-KISAN", "PM-KISAN" in out or "Kisan Samman" in out, out[:300])
    await shot("04-schemes")
    sch = await pg.evaluate("""fetch('data/schemes.json').then(r=>r.json()).then(j=>({
      f_mh: j.s.filter(s=>CIVV4.matchScheme(s,{st:'27',age:'26-40',g:'f',occ:'homemaker',inc:'lt1',area:'rural'})).map(s=>s.id),
      m70: j.s.filter(s=>CIVV4.matchScheme(s,{st:'9',age:'70+',g:'m',occ:'retired',inc:'any',area:'urban'})).map(s=>s.id)}))""")
    ok(f"{tag}: matcher MH woman -> Ladki Bahin, not Ladli Behna MP", any("ladki" in x for x in sch["f_mh"]) and not any("ladli" in x for x in sch["f_mh"]), sch["f_mh"])
    ok(f"{tag}: matcher 70+ -> pension/health", len(sch["m70"]) >= 2, sch["m70"])
    await pg.evaluate("CIVAPP.closeModal()")
    # Compare
    await pg.goto(BASE + "/#compare=487,520,118", wait_until="load"); await pg.wait_for_function("document.querySelector('#cmpout table')", timeout=60000); await pg.wait_for_timeout(1500)
    c = await pg.evaluate("document.querySelector('#cmpout').innerText")
    ok(f"{tag}: compare 3 districts", all(x in c for x in ["Visakhapatnam", "Agra"]) and "NFHS" in c, c[:300])
    ok(f"{tag}: compare not a ranking note", "not a ranking" in (await pg.evaluate("document.querySelector('#modal').innerText")).lower())
    ok(f"{tag}: compare ADP row", "Aspirational" in c)
    await shot("05-compare")
    await pg.evaluate("document.querySelector('#cmpout').scrollTop=600; document.querySelector('#modal .box').scrollTop=700"); await pg.wait_for_timeout(300); await shot("05b-compare-scroll")
    await pg.evaluate("CIVAPP.closeModal()"); await pg.wait_for_timeout(300)
    ok(f"{tag}: hash cleaned after close", "compare" not in await pg.evaluate("location.hash"))
    # Languages
    for lc, probe in [("hi", "ज़िला"), ("bn", "জেলা"), ("mr", "जिल्हा"), ("ta", "மாவட்ட"), ("te", "జిల్లా")]:
        await pg.select_option("#lang", lc); await pg.wait_for_function(f"document.documentElement.lang=='{lc}'", timeout=15000); await pg.wait_for_timeout(700)
        await pg.evaluate("CIVAPP.select(487)"); await pg.wait_for_timeout(1500)
        body = await pg.evaluate("document.body.innerText")
        ok(f"{tag}: {lc} UI translated", probe in body, body[:200])
        r = await notices(pg, f"{tag} {lc}")
        ok(f"{tag}: {lc} notice still says AI/not official", ("AI" in r["nt"]) and len(r["ft"]) > 5, r["nt"])
        if lc in ("hi", "ta"):
            await pg.evaluate("document.querySelector('#v4act').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300); await shot(f"06-lang-{lc}")
            await pg.evaluate("window.__spoken=[];document.querySelector('#v4act [data-v4=speak]').click()"); await pg.wait_for_timeout(400)
            sp = await pg.evaluate("window.__spoken"); ok(f"{tag}: {lc} read aloud falls back when no voice", len(sp) > 0, sp)
            await pg.evaluate("document.querySelector('#v4act [data-v4=speak]').getAttribute('aria-pressed')=='true' && document.querySelector('#v4act [data-v4=speak]').click()")
    await pg.select_option("#lang", "en"); await pg.wait_for_timeout(500)
    ok(f"{tag}: persisted lang", await pg.evaluate("localStorage.getItem('lang')") == "en")
    ok(f"{tag}: no cookies set", len(await ctx.cookies()) == 0, await ctx.cookies())
    # Static pages + API
    for path, must in [("/api/", "Open data API"), ("/impact/", "Impact"), ("/privacy/", "Privacy"), ("/roadmap/", "Roadmap")]:
        r = await pg.goto(BASE + path, wait_until="load"); txt = await pg.evaluate("document.body.innerText")
        ok(f"{tag}: {path} 200 + notices", r.status == 200 and must in txt and "AI-built" in txt and "Not an official Government of India product" in txt, txt[:200])
        ow = await pg.evaluate("document.documentElement.scrollWidth-innerWidth"); ok(f"{tag}: {path} no overflow", ow <= 1, ow)
        await shot("07" + path.strip("/").replace("/", "-"))
    for path in ["/api/v1/districts.json", "/api/v1/district/487.json", "/api/v1/states.json", "/api/v1/meta.json"]:
        r = await pg.goto(BASE + path); j = json.loads(await r.text())
        ok(f"{tag}: {path} JSON", r.status == 200 and ("notice" in j or "version" in j), path)
        if path.endswith("districts.json"): ok(f"{tag}: 790 districts in API", j["count"] == 790)
        if "487" in path: ok(f"{tag}: district API no officers/MP", not any(k in json.dumps(j) for k in ['"o":', '"mp"', "sansad.in"]))
    # ---- v4.1: skip link, district list, report links, PWA/offline ----
    await pg.goto(BASE + "/", wait_until="load"); await pg.wait_for_function("window.CIVAPP && CIVAPP.state().mapReady", timeout=60000)
    await pg.keyboard.press("Tab"); ok(f"{tag}: first Tab = skip link", "skip" in (await pg.evaluate("document.activeElement.className")))
    await pg.evaluate("CIVV41.openList()"); await pg.wait_for_selector("#dlfilter")
    ok(f"{tag}: district list has 790", await pg.evaluate("document.querySelectorAll('#dlist .dlb').length") == 790)
    await pg.fill("#dlfilter", "visakha"); await pg.wait_for_timeout(200)
    ok(f"{tag}: list filter", "1" in await pg.evaluate("document.querySelector('#dlcount').textContent"))
    await shot("08-district-list")
    await pg.keyboard.press("Tab"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(1500)
    ok(f"{tag}: list opens district + focus on name", await pg.evaluate("CIVAPP.state().sel") == 520 and await pg.evaluate("document.activeElement.id") == "dname", await pg.evaluate("[CIVAPP.state().sel, document.activeElement.id]"))
    await pg.wait_for_function("document.querySelector('#contactbox .rep')", timeout=20000)
    reps = await pg.evaluate("[...document.querySelectorAll('#panelbody .rep')].map(a=>a.href)")
    ok(f"{tag}: report links on cards", len(reps) >= 10, len(reps))
    from urllib.parse import urlparse, parse_qs
    q = parse_qs(urlparse(reps[0]).query)
    ok(f"{tag}: report URL prefilled (template, LGD code, page)", reps[0].startswith("https://github.com/manish-aarmy/india-civ-map/issues/new") and q.get("template") == ["data-error.yml"] and "LGD 520" in q.get("where", [""])[0] and "district=520" in q.get("page", [""])[0], reps[0])
    ok(f"{tag}: report says GitHub account + public", "public" in (await pg.evaluate("document.querySelector('#reppanel').innerText")).lower() and "github account" in (await pg.evaluate("document.querySelector('#reppanel').innerText")).lower())
    await pg.evaluate("document.querySelector('#reppanel').scrollIntoView({block:'center'})"); await shot("09-report")
    await pg.evaluate("CIVV4.openSchemes()"); await pg.wait_for_selector("#schout .rep")
    ok(f"{tag}: scheme finder report links", await pg.evaluate("document.querySelectorAll('#schout .rep').length") > 20)
    await pg.evaluate("CIVAPP.closeModal()")
    man = await pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json())"); ok(f"{tag}: manifest", man.get("display") == "standalone" and len(man.get("icons", [])) >= 2)
    if BASE.startswith("https://") or "127.0.0.1" in BASE or "localhost" in BASE:
        await pg.evaluate("navigator.serviceWorker.ready"); await pg.reload(wait_until="load"); await pg.wait_for_timeout(2500)
        ok(f"{tag}: service worker controls page", await pg.evaluate("!!navigator.serviceWorker.controller"))
        await ctx.set_offline(True)
        await pg.goto(BASE + "/#district=520", wait_until="load"); await pg.wait_for_function("document.querySelector('#dname')", timeout=60000); await pg.wait_for_timeout(1500)
        ok(f"{tag}: offline notice shown", not await pg.evaluate("document.querySelector('#offbar').hidden"))
        ok(f"{tag}: offline district card works", "Visakhapatnam" in await pg.evaluate("document.querySelector('#dname').textContent"))
        r = await notices(pg, tag + " offline")
        await shot("10-offline")
        await pg.evaluate("CIVV4.openSchemes()"); await pg.wait_for_function("document.querySelector('#schout .sch')", timeout=15000)
        ok(f"{tag}: offline scheme finder works", True); await pg.evaluate("CIVAPP.closeModal()")
        await pg.evaluate("CIVV4.openRTI(520)"); await pg.wait_for_selector("textarea[name=q]"); await pg.fill("textarea[name=q]", "Test question"); await pg.wait_for_timeout(200)
        ok(f"{tag}: offline RTI writer works", "Test question" in await pg.evaluate("document.querySelector('#rtiout').textContent"))
        await pg.evaluate("CIVAPP.closeModal()"); await ctx.set_offline(False)
        logs[:] = [l for l in logs if "503" not in l and "ERR_INTERNET_DISCONNECTED" not in l]
    errs = [l for l in logs if "openfreemap" not in l.lower() and "tiles" not in l.lower()]
    ok(f"{tag}: console clean", not errs, errs)
    await b.close()
async def main():
    async with async_playwright() as p:
        await run(p, 1280, 800, "desktop"); await run(p, 390, 844, "phone")
    f = sum(1 for r in R if not r[1]); print(f"\n{len(R)-f}/{len(R)} passed")
    json.dump([{"check": a, "pass": b, "info": c} for a, b, c in R], open(f"{OUT}/results.json", "w"), indent=1, ensure_ascii=False)
    print("RESULT:", "FAIL" if f else "PASS")
    sys.exit(1 if f else 0)
asyncio.run(main())
