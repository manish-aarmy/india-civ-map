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
# The FOSS United directory validator allows at most 10 plans (and plan descriptions of at most 500 chars), so funding.json lists
# the 6 active grant plans (guid "fu-*", FOSS United ₹7 lakh ask) plus ONE inactive "full-roadmap" plan for the proposed
# ₹1 crore roadmap. The 11 line items of the roadmap live in pipeline/v41/budget.json (mirror: tests/roadmap-budget.json),
# ROADMAP.md and /roadmap/. The fu-* plans are PART OF the ₹1 crore plan, not additional.
rm = (ROOT / "ROADMAP.md").read_text() if (ROOT / "ROADMAP.md").exists() else ""
rp = ROOT / "roadmap" / "index.html"
rmp = rp.read_text() if rp.exists() else ""
B = json.loads((Path(__file__).parent / "roadmap-budget.json").read_text())
plans = js["funding.json"]["funding"]["plans"]
if len(plans) > 10: fail(f"funding.json has {len(plans)} plans; the funding.json directory validator allows 1-10")
for pl in plans:
    if len(pl.get("description", "")) > 500: fail(f"funding.json {pl['guid']}: plan description {len(pl['description'])} chars > 500")
fu = [pl for pl in plans if pl["guid"].startswith("fu-")]
full = [pl for pl in plans if pl["guid"] == "full-roadmap"]
other = [pl for pl in plans if not pl["guid"].startswith("fu-") and pl["guid"] != "full-roadmap"]
if other: fail("funding.json: roadmap line-item plans should be collapsed into 'full-roadmap': " + ", ".join(pl["guid"] for pl in other))
if len(full) != 1: fail("funding.json: expected exactly one 'full-roadmap' plan")
else:
    fr = full[0]
    if fr["amount"] != B["total"] or fr["amount"] != 10000000: fail(f"funding.json full-roadmap amount {fr['amount']} != ₹1 crore budget total {B['total']}")
    if fr["status"] != "inactive": fail("funding.json full-roadmap plan should be inactive (proposed)")
    if "/roadmap/" not in fr.get("description", ""): fail("funding.json full-roadmap plan must point to /roadmap/ for the breakdown")
items = B["items"]
if sum(it["amount"] for it in items) != B["total"]: fail(f"roadmap budget items sum {sum(it['amount'] for it in items)} != total {B['total']}")
for it in items:
    for label, txt in (("ROADMAP.md", rm), ("/roadmap/", rmp)):
        if it["name"].split(": ", 1)[-1] not in txt and it["name"] not in txt: fail(f"{label}: missing budget line item {it['name']}")
        if str(it["amount"]) not in txt.replace(",", ""): fail(f"{label}: missing amount {it['amount']} for {it['guid']}")
def in_rm(pl):
    t = pl["name"].split(": ", 1)[-1]
    return t in rm or re.sub(r" \(₹.*\)$", "", t) in rm
for pl in fu:
    if pl["status"] != "active": fail(f"{pl['guid']}: grant plan should be active")
    if not in_rm(pl): fail(f"funding.json grant plan not in ROADMAP.md: {pl['name']}")
    if "part of" not in (pl["description"] + " " + pl["name"]).lower(): fail(f"{pl['guid']}: grant plan must say it is part of the roadmap plan")
    if str(pl["amount"]) not in rm.replace(",", ""): fail(f"ROADMAP.md missing amount for {pl['guid']}: {pl['amount']}")
if fu and sum(pl["amount"] for pl in fu) > B["total"]: fail("funding.json: grant plans exceed the total ask")
chans = {c["guid"] for c in js["funding.json"]["funding"]["channels"]}
if any("fill" in c for c in chans): fail(f"placeholder channel present: {chans}")
for pl in plans:
    for c in pl["channels"]:
        if c not in chans: fail(f"{pl['guid']}: unknown channel {c}")
print(f"{len(plans)} plans ({len(fu)} active grant plans for {sum(pl['amount'] for pl in fu)}, 1 full-roadmap plan of {full[0]['amount'] if full else '?'}) checked; {len(items)} budget line items checked against ROADMAP.md and /roadmap/")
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
NOTICE_PAGES = {"index.html", "404.html", "api/index.html", "impact/index.html", "privacy/index.html", "roadmap/index.html", "chat/index.html", "home-mockup/index.html", "home/index.html", "home/check/index.html"}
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
