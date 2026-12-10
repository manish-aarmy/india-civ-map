"""Export the Voiceless home as a stand-alone static site for voiceless.in (it reads data from map.voiceless.in).
Usage (from the repo root):  python3 home/tools/export_standalone.py ../voiceless-home-site [--base https://map.voiceless.in] [--proxy https://<worker>.workers.dev/v1] [--voice-proxy ...]
Then publish the folder (a GitHub Pages repo with CNAME voiceless.in, or Hostinger hosting). See notes/VOICE-HOME.md.
Ships its own copy of civic-tools/src (the answer engine) so it only needs map.voiceless.in to serve api/ and data/,
which main already does. --no-bundle-code loads civic-tools from --base instead (needs chatbot-prototype merged into main).
The full chat page (/chat/) is hidden unless --chat-page gives its URL.
GitHub Pages sends "Access-Control-Allow-Origin: *", so voiceless.in can read map.voiceless.in's JSON and modules."""
import argparse, re, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--base", default="https://map.voiceless.in")
ap.add_argument("--proxy", default=""); ap.add_argument("--voice-proxy", default=""); ap.add_argument("--cname", default="voiceless.in")
ap.add_argument("--no-bundle-code", action="store_true"); ap.add_argument("--chat-page", default="none")
a = ap.parse_args(); out = Path(a.out).resolve(); base = a.base.rstrip("/")
if out.exists(): shutil.rmtree(out)
shutil.copytree(ROOT / "home", out, ignore=shutil.ignore_patterns("tools", "README.md", "maskable-source.svg"))
# The home has its own icon set (home/icons/, copied above). Also put them at the site root: browsers ask for /favicon.ico and /apple-touch-icon.png by themselves.
for f in ["favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]: shutil.copy(ROOT / "home" / "icons" / f, out / f)
html = (out / "index.html").read_text(encoding="utf-8")
html = re.sub(r'<meta name="data-base" content="[^"]*">', f'<meta name="data-base" content="{base}">', html)
html = re.sub(r'<meta name="map-url" content="[^"]*">', f'<meta name="map-url" content="{base}">', html)
html = re.sub(r'<meta name="code-base" content="[^"]*">', f'<meta name="code-base" content="{"" if a.no_bundle_code else "."}">', html)
html = re.sub(r'<meta name="chat-page" content="[^"]*">', f'<meta name="chat-page" content="{a.chat_page}">', html)
html = re.sub(r'<meta name="chat-proxy" content="[^"]*">', f'<meta name="chat-proxy" content="{a.proxy}">', html)
html = re.sub(r'<meta name="voice-proxy" content="[^"]*">', f'<meta name="voice-proxy" content="{a.voice_proxy}">', html)
html = html.replace('href="../chat/"', f'href="{base}/chat/"' if a.chat_page == "none" and a.no_bundle_code else 'href="' + (a.chat_page if a.chat_page != "none" else "#") + '"').replace('href="../api/"', f'href="{base}/api/"').replace('href="../"', f'href="{base}/"')
html = html.replace('<meta name="robots" content="noindex">', '<meta name="robots" content="index,follow">')
(out / "index.html").write_text(html, encoding="utf-8")
if not a.no_bundle_code:
    shutil.copytree(ROOT / "civic-tools" / "src", out / "civic-tools" / "src")
    shutil.copy(ROOT / "LICENSE", out / "LICENSE")
# Scheme eligibility checker (home/check): ship the shared rules file and the evaluator next to the page.
chk = out / "check"
if chk.exists():
    for f in ("schemes.json", "eligibility.js"): shutil.copy(ROOT / "data" / "eligibility" / f, chk / f)
    ch = (chk / "index.html").read_text(encoding="utf-8")
    ch = re.sub(r'<meta name="eligibility-base" content="[^"]*">', '<meta name="eligibility-base" content="./">', ch)
    (chk / "index.html").write_text(ch, encoding="utf-8")
if a.cname: (out / "CNAME").write_text(a.cname + "\n")
(out / ".nojekyll").write_text("")
left = [l for l in re.findall(r'(?:href|src)="(\.\./[^"]*)"', html)]
print(f"exported to {out}; data from {base}; proxy={'set' if a.proxy else 'none (offline engine)'}; leftover ../ links: {left or 'none'}")
