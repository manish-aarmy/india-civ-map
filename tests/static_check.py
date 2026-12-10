"""Static checks for the published site (run from the repository root).
- every .json file parses; API files match tests/schemas; funding.json matches the fundingjson.org v1.1.1 schema
- every .html file parses with no HTML5 parse errors, has <html lang>, a <title>, no duplicate ids, and (main pages) both notices
- internal links and assets (href/src) in HTML, the manifest and the service worker's precache list resolve to files in the repo
- translation files have the same keys as i18n/en.json
- no tracker/analytics scripts and no cookies written by our JavaScript"""
import json, re, sys, os
from pathlib import Path
from urllib.parse import urlparse, unquote
import html5lib, jsonschema, yaml
ROOT = Path(".").resolve(); fails = []
def fail(m): fails.append(m); print("FAIL", m)
SKIP = {".git", "node_modules", ".venv"}
files = [p for p in ROOT.rglob("*") if p.is_file() and not (set(p.relative_to(ROOT).parts) & SKIP)]
# JSON
js = {}
for p in files:
    if p.suffix in (".json", ".webmanifest"):
        try: js[p.relative_to(ROOT).as_posix()] = json.loads(p.read_text(encoding="utf-8"))
        except Exception as e: fail(f"json {p}: {e}")
print(len(js), "JSON files parsed")
S = lambda n: json.load(open(ROOT / "tests/schemas" / n))
try: jsonschema.validate(js["funding.json"], S("funding-v1.1.1.schema.json")); print("funding.json valid (v1.1.1)")
except Exception as e: fail(f"funding.json schema: {str(e)[:300]}")
try: jsonschema.validate(js["api/v1/districts.json"], S("api-districts.schema.json")); print("districts.json valid")
except Exception as e: fail(f"districts.json schema: {str(e)[:300]}")
ds = S("api-district.schema.json"); n = 0
for d in js.get("api/v1/districts.json", {}).get("districts", []):
    k = d["detail"].lstrip("/")
    if k not in js: fail(f"missing {k}"); continue
    try: jsonschema.validate(js[k], ds); n += 1
    except Exception as e: fail(f"{k} schema: {str(e)[:200]}")
print(n, "district API files valid")
if js["api/v1/districts.json"]["count"] != len(js["api/v1/districts.json"]["districts"]): fail("districts.json count mismatch")
# funding.json plans vs roadmap
# Two kinds of plans: the roadmap plans (initial-ask = total, plus core-* and m1..m8 that add up to it) and
# grant-application plans (guid "fu-*", e.g. the FOSS United ₹7 lakh ask), which are PART OF the ₹1 crore plan, not additional.
rm = (ROOT / "ROADMAP.md").read_text() if (ROOT / "ROADMAP.md").exists() else ""
plans = js["funding.json"]["funding"]["plans"]
fu = [pl for pl in plans if pl["guid"].startswith("fu-")]
tot = [pl for pl in plans if pl["guid"] == "initial-ask"]
sub = [pl for pl in plans if pl["guid"] != "initial-ask" and not pl["guid"].startswith("fu-")]
def in_rm(pl):
    t = pl["name"].split(": ", 1)[-1]
    return t in rm or re.sub(r" \(₹.*\)$", "", t) in rm
for pl in sub:
    if not in_rm(pl): fail(f"funding.json roadmap plan not in ROADMAP.md: {pl['name']}")
    if str(pl["amount"]) not in rm.replace(",", ""): fail(f"ROADMAP.md missing amount for {pl['guid']}: {pl['amount']}")
for pl in fu:
    if not in_rm(pl): fail(f"funding.json grant plan not in ROADMAP.md: {pl['name']}")
    if "part of" not in (pl["description"] + " " + pl["name"]).lower(): fail(f"{pl['guid']}: grant plan must say it is part of the roadmap plan")
    if str(pl["amount"]) not in rm.replace(",", ""): fail(f"ROADMAP.md missing amount for {pl['guid']}: {pl['amount']}")
if tot and sum(pl["amount"] for pl in sub) != tot[0]["amount"]: fail(f"funding.json: roadmap plans sum {sum(pl['amount'] for pl in sub)} != total ask {tot[0]['amount']}")
if fu and tot and sum(pl["amount"] for pl in fu) > tot[0]["amount"]: fail("funding.json: grant plans exceed the total ask")
chans = {c["guid"] for c in js["funding.json"]["funding"]["channels"]}
if any("fill" in c for c in chans): fail(f"placeholder channel present: {chans}")
for pl in plans:
    for c in pl["channels"]:
        if c not in chans: fail(f"{pl['guid']}: unknown channel {c}")
print(len(sub), "roadmap plans and", len(fu), f"grant plans ({sum(pl['amount'] for pl in fu)}) checked against ROADMAP.md")
# GitHub issue forms and workflows must be valid YAML with the fields the site prefills
for p in sorted((ROOT / ".github").rglob("*.yml")):
    try: d = yaml.safe_load(p.read_text())
    except Exception as e: fail(f"yaml {p.relative_to(ROOT)}: {str(e)[:150]}"); continue
    if p.parent.name == "ISSUE_TEMPLATE" and p.name != "config.yml":
        if not all(k in d for k in ("name", "description", "body")): fail(f"issue form {p.name}: name/description/body missing")
        if p.name == "data-error.yml":
            ids = {b.get("id") for b in d["body"]}
            if not {"where", "section", "page", "version"} <= ids: fail("data-error.yml: prefill ids missing")
print("issue forms and workflows: valid YAML")
# i18n
en = js["i18n/en.json"]
for k, v in js.items():
    if k.startswith("i18n/") and k != "i18n/en.json":
        if set(v) != set(en): fail(f"{k} keys differ from en.json: missing {sorted(set(en)-set(v))[:5]} extra {sorted(set(v)-set(en))[:5]}")
# HTML
parser = html5lib.HTMLParser(strict=False)
NOTICE_PAGES = {"index.html", "404.html", "api/index.html", "impact/index.html", "privacy/index.html", "roadmap/index.html"}
links = []; nh = 0
for p in files:
    if p.suffix != ".html": continue
    rel = p.relative_to(ROOT).as_posix(); t = p.read_text(encoding="utf-8"); nh += 1
    parser.parse(t)
    if parser.errors: fail(f"html {rel}: {len(parser.errors)} parse errors, first {parser.errors[0]}")
    if not re.search(r'<html[^>]*\slang="[a-z]{2}', t): fail(f"html {rel}: no lang")
    if "<title>" not in t: fail(f"html {rel}: no title")
    ids = re.findall(r'\sid="([^"]+)"', t); dup = {i for i in ids if ids.count(i) > 1}
    if dup: fail(f"html {rel}: duplicate ids {dup}")
    if rel in NOTICE_PAGES:
        if not re.search(r"AI-built", t): fail(f"{rel}: AI-built notice missing")
        if "Not an official Government of India product" not in t: fail(f"{rel}: not-official notice missing")
    if rel.startswith("d/") and "Not an official Government of India product" not in t: fail(f"{rel}: notice missing")
    for u in re.findall(r'\s(?:href|src)="([^"]+)"', t): links.append((rel, u))
print(nh, "HTML files parsed")
def resolve(base, u):
    if u.startswith(("http:", "https:", "mailto:", "tel:", "data:", "#", "javascript:")) or "${" in u: return None
    pu = urlparse(u); path = unquote(pu.path)
    if not path: return None
    tgt = (ROOT / path.lstrip("/")) if path.startswith("/") else (ROOT / base).parent / path
    tgt = Path(os.path.normpath(tgt))
    if tgt.is_dir() or path.endswith("/"): tgt = tgt / "index.html"
    return tgt
bad = 0
for base, u in links:
    t = resolve(base, u)
    if t is not None and not t.exists(): fail(f"broken internal link in {base}: {u}"); bad += 1
print(len(links), "links/assets checked in HTML,", bad, "broken")
man = js.get("manifest.webmanifest", {})
for ic in man.get("icons", []):
    if not (ROOT / ic["src"].lstrip("/")).exists(): fail(f"manifest icon missing {ic['src']}")
sw = (ROOT / "sw.js").read_text()
shell = json.loads(re.search(r"const SHELL = (\[.*?\]);", sw).group(1))
for s in shell:
    if s != "./" and not (ROOT / s).exists(): fail(f"sw.js precache missing {s}")
print(len(shell), "service-worker precache entries exist")
# no trackers / cookies
TRACK = re.compile(r"google-analytics\.com|googletagmanager\.com|gtag\(|plausible\.io/js|gc\.zgo\.at|goatcounter\.com/count|clarity\.ms|hotjar\.com|connect\.facebook\.net|cdn\.segment\.com|mixpanel\.com|static\.cloudflareinsights\.com|document\.cookie", re.I)
for p in files:
    if "vendor" in p.parts or "tests" in p.parts or p.suffix not in (".js", ".html"): continue
    t = p.read_text(encoding="utf-8", errors="ignore")
    code = t if p.suffix == ".js" else " ".join(re.findall(r"<script[^>]*>.*?</script>", t, re.S | re.I))
    m = TRACK.search(code)
    if m: fail(f"tracker/cookie code in {p.relative_to(ROOT)}: {m.group(0)}")
print("no tracker or cookie code found" if not any("tracker" in f for f in fails) else "")
print("RESULT:", "FAIL" if fails else "PASS", len(fails), "problem(s)")
sys.exit(1 if fails else 0)
