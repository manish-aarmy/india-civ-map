"""axe-core accessibility scan (WCAG 2.0/2.1 A + AA) of the main views, desktop and phone.
Usage: python tests/a11y_check.py [base_url] [out.json]   env AXE_PATH=path/to/axe.min.js, HRR=host-resolver-rules
Exit 1 if any serious/critical violation (or any violation when STRICT=1)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8833").rstrip("/")
OUT = sys.argv[2] if len(sys.argv) > 2 else None
AXE = open(os.environ.get("AXE_PATH", "node_modules/axe-core/axe.min.js")).read()
ARGS = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
if os.environ.get("HRR"): ARGS.append("--host-resolver-rules=" + os.environ["HRR"])
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
VIEWS = [
 ("home", "/", None),
 ("district", "/#district=487", "document.querySelector('#v4act [data-v4=rti]')"),
 ("rti", "/#rti=487", "document.querySelector('#rtiout')"),
 ("schemes", "/#schemes", "document.querySelector('#schout')"),
 ("compare", "/#compare=487,520", "document.querySelector('#cmpout table')"),
 ("hindi-district", "/?lang=hi#district=487", "document.querySelector('#v4act [data-v4=rti]') && document.documentElement.lang=='hi'"),
 ("district-list", "/", None, "CIVV41.openList('pune')"),
 ("api", "/api/", None), ("chat", "/chat/?q=Compare%20Pune%20and%20Patna", "document.querySelector('#log table')"), ("impact", "/impact/", None), ("privacy", "/privacy/", None), ("roadmap", "/roadmap/", None),
 ("home-hi", "/home/?lang=hi", "window.VH && VH.state().ready"),
 ("home-answer", "/home/?lang=en&d=487&tile=office", "document.querySelector('#answer') && !document.querySelector('#answer').hidden"),
]
async def scan(pg, name, path, ready, action=None):
    await pg.goto(BASE + path, wait_until="load")
    if path in ("/", "/#district=487") or path.startswith(("/#", "/?")):
        await pg.wait_for_function("window.CIVAPP && (CIVAPP.state().mapReady || !document.querySelector('#loadmap').hidden)", timeout=60000)
    if ready: await pg.wait_for_function(ready, timeout=30000)
    if action: await pg.evaluate(action)
    await pg.wait_for_timeout(1200)
    await pg.add_script_tag(content=AXE)
    r = await pg.evaluate("""async tags => { const r = await axe.run(document, {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations']});
        return r.violations.map(v => ({id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, nodes: v.nodes.slice(0, 4).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').slice(0, 160))})) }""", TAGS)
    return r
async def main():
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        for dev, vp in [("desktop", {"width": 1280, "height": 800}), ("phone", {"width": 390, "height": 844})]:
            ctx = await b.new_context(viewport=vp, is_mobile=dev == "phone", has_touch=dev == "phone")
            pg = await ctx.new_page()
            for name, path, ready, *act in VIEWS:
                try: v = await scan(pg, name, path, ready, act[0] if act else None)
                except Exception as e: v = [{"id": "scan-error", "impact": "critical", "help": str(e)[:200], "n": 1, "nodes": []}]
                res[f"{dev}:{name}"] = v
                print(f"{dev}:{name}: {len(v)} rule(s) violated, {sum(x['n'] for x in v)} node(s)", "; ".join(f"{x['id']}({x['impact']},{x['n']})" for x in v))
            await ctx.close()
        await b.close()
    if OUT: json.dump(res, open(OUT, "w"), indent=1)
    allv = [x for v in res.values() for x in v]
    bad = [x for x in allv if x["impact"] in ("serious", "critical")] if os.environ.get("STRICT") != "1" else allv
    print(f"TOTAL: {len(allv)} violations ({sum(x['n'] for x in allv)} nodes); serious/critical: {len([x for x in allv if x['impact'] in ('serious','critical')])}")
    sys.exit(1 if bad else 0)
asyncio.run(main())
