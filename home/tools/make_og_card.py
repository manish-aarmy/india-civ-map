"""Draw the 1200x630 share card (home/og-card.png) from code: the home's own icon (map pin with a V) and text in
Kannada, Hindi and English, rendered by headless Chromium so Indic scripts are shaped correctly (needs Noto fonts).
Usage (repo root, with tests/requirements.txt installed):  python home/tools/make_og_card.py
The kn/hi lines are machine-drafted (Gemini, 10 Dec 2026) and need a native-speaker review."""
import asyncio, io
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
PIN = '<svg viewBox="0 0 64 64" width="230" height="230" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#fffaf0"/><path d="M32 57C32 57 14 40.5 14 26.5a18 18 0 0 1 36 0C50 40.5 32 57 32 57z" fill="#fbbf24"/><path d="M23.5 19.5L32 36l8.5-16.5" fill="none" stroke="#14532d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
HTML = f"""<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;box-sizing:border-box}}
body{{width:1200px;height:630px;background:#14532d;color:#fff;font-family:"Noto Sans","Noto Sans Kannada","Noto Sans Devanagari",sans-serif;overflow:hidden;position:relative}}
.stripe{{position:absolute;left:0;top:0;width:1200px;height:14px;background:linear-gradient(90deg,#f59e0b 0 33%,#fffaf0 33% 66%,#22c55e 66%)}}
.wrap{{display:flex;align-items:center;gap:48px;padding:0 60px;height:560px}}
h1{{font-size:84px;line-height:1;font-weight:800;letter-spacing:-1px}}
.dom{{font-size:50px;font-weight:700;color:#fbbf24;margin:10px 0 22px}}
.l{{font-size:33px;line-height:1.35;font-weight:600}}
.l.kn{{font-family:"Noto Sans Kannada",sans-serif}} .l.hi{{font-family:"Noto Sans Devanagari",sans-serif}}
.foot{{position:absolute;left:0;right:0;bottom:0;background:#fef3c7;color:#422006;font-size:23px;font-weight:600;padding:16px 60px;white-space:nowrap}}
</style></head><body><div class="stripe"></div>
<div class="wrap">{PIN}<div><h1>My District</h1><div class="dom">voiceless.in</div>
<p class="l kn" lang="kn">ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲೇ ಧ್ವನಿ ಮೂಲಕ ನಿಮ್ಮ ಜಿಲ್ಲೆಯ ಬಗ್ಗೆ ಕೇಳಿ</p>
<p class="l hi" lang="hi">अपनी भाषा में बोलकर अपने जिले के बारे में पूछें</p>
<p class="l" lang="en">Ask about your district by voice, in your language</p></div></div>
<div class="foot">Government data with sources · AI-built, may have mistakes · Not an official website</div>
</body></html>"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        await pg.set_content(HTML); await pg.wait_for_timeout(300)
        png = await pg.screenshot(type="png"); await b.close()
    out = ROOT / "home" / "og-card.png"
    try:  # smaller file for slow networks: 128-colour palette (optional; needs Pillow)
        from PIL import Image
        im = Image.open(io.BytesIO(png)).convert("RGB").quantize(colors=128, method=Image.Quantize.MEDIANCUT)
        buf = io.BytesIO(); im.save(buf, "PNG", optimize=True); png = buf.getvalue()
    except Exception: pass
    out.write_bytes(png); print(f"wrote {out} ({len(png)//1024} KB)")
asyncio.run(main())
