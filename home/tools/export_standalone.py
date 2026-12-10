"""Export the Voiceless home as a stand-alone static site for voiceless.in (it reads data from map.voiceless.in).
Usage (from the repo root):  python3 home/tools/export_standalone.py ../voiceless-home-site [--base https://map.voiceless.in] [--proxy https://<worker>.workers.dev/v1] [--voice-proxy ...]
Then publish the folder (a GitHub Pages repo with CNAME voiceless.in, or Hostinger hosting). See notes/VOICE-HOME.md.
Needs map.voiceless.in to serve civic-tools/, api/ and data/ (merge chatbot-prototype + voice-home into main first).
GitHub Pages sends "Access-Control-Allow-Origin: *", so voiceless.in can read map.voiceless.in's JSON and modules."""
import argparse, re, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--base", default="https://map.voiceless.in")
ap.add_argument("--proxy", default=""); ap.add_argument("--voice-proxy", default=""); ap.add_argument("--cname", default="voiceless.in")
a = ap.parse_args(); out = Path(a.out).resolve(); base = a.base.rstrip("/")
if out.exists(): shutil.rmtree(out)
shutil.copytree(ROOT / "home", out, ignore=shutil.ignore_patterns("tools", "README.md"))
for f in ["favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]: shutil.copy(ROOT / f, out / f)
html = (out / "index.html").read_text(encoding="utf-8")
html = re.sub(r'<meta name="data-base" content="[^"]*">', f'<meta name="data-base" content="{base}">', html)
html = re.sub(r'<meta name="map-url" content="[^"]*">', f'<meta name="map-url" content="{base}">', html)
html = re.sub(r'<meta name="chat-proxy" content="[^"]*">', f'<meta name="chat-proxy" content="{a.proxy}">', html)
html = re.sub(r'<meta name="voice-proxy" content="[^"]*">', f'<meta name="voice-proxy" content="{a.voice_proxy}">', html)
html = html.replace('href="../favicon.svg"', 'href="favicon.svg"').replace('href="../apple-touch-icon.png"', 'href="apple-touch-icon.png"')
html = html.replace('href="../chat/"', f'href="{base}/chat/"').replace('href="../api/"', f'href="{base}/api/"').replace('href="../privacy/"', f'href="{base}/privacy/"').replace('href="../"', f'href="{base}/"')
html = html.replace('<meta name="robots" content="noindex">', '<meta name="robots" content="index,follow">')
(out / "index.html").write_text(html, encoding="utf-8")
man = (out / "manifest.webmanifest").read_text(encoding="utf-8").replace('"../icon-', '"icon-')
(out / "manifest.webmanifest").write_text(man, encoding="utf-8")
if a.cname: (out / "CNAME").write_text(a.cname + "\n")
(out / ".nojekyll").write_text("")
left = [l for l in re.findall(r'(?:href|src)="(\.\./[^"]*)"', html)]
print(f"exported to {out}; data from {base}; proxy={'set' if a.proxy else 'none (offline engine)'}; leftover ../ links: {left or 'none'}")
