"""Axe WCAG A/AA checks for the Phase 1 M2 home and open chats drawer."""
import asyncio, json, os, sys
from pathlib import Path
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8835').rstrip('/')
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/phase1-m2-a11y.json')
AXE = Path(os.environ.get('AXE_PATH', '/tmp/axe.min.js')).read_text()
TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async def scan(pg, state):
    await pg.goto(BASE + '/home/?lang=en', wait_until='load')
    await pg.wait_for_function('window.VH && VH.state().ready')
    if state == 'drawer':
        await pg.click('#chatsBtn')
        await pg.wait_for_function("document.querySelector('#chatsSheet').open")
    await pg.add_script_tag(content=AXE)
    return await pg.evaluate("""async tags => {
      const r = await axe.run(document, {runOnly:{type:'tag',values:tags},resultTypes:['violations']});
      return r.violations.map(v => ({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
    }""", TAGS)

async def main():
    results = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for device, viewport in [('phone', {'width':390,'height':844}), ('desktop', {'width':1280,'height':800})]:
            ctx = await b.new_context(viewport=viewport, is_mobile=device == 'phone', has_touch=device == 'phone', service_workers='block')
            pg = await ctx.new_page()
            for state in ['home', 'drawer']:
                results[f'{device}:{state}'] = await scan(pg, state)
            await ctx.close()
        await b.close()
    OUT.write_text(json.dumps(results, indent=2))
    total = sum(len(v) for v in results.values())
    for name, violations in results.items():
        print(('PASS ' if not violations else 'FAIL ') + name + (f': {len(violations)} violations' if violations else ': 0 violations'))
        for v in violations: print(json.dumps(v, ensure_ascii=False)[:1200])
    print(f'Axe: {len(results)-sum(bool(v) for v in results.values())}/{len(results)} views clean; {total} total violations')
    if total: raise SystemExit(1)

asyncio.run(main())
