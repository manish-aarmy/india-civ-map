"""Builds home/district-shapes.json: small district outlines for on-device "find my district".
Source: data/geo.json (Survey of India boundaries grouped into LGD districts; see its "source" field).
Simplified harder (Douglas-Peucker, ~0.02 degree) and rounded to 0.01 degree, so it is light on 2G.
It is only used to guess a district from the phone's location, and the person always confirms it.
Run from the repo root: python3 home/tools/make_district_shapes.py"""
import json, math
g = json.load(open("data/geo.json"))
TOL = 0.02
def dp(pts, tol):
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (x1, y1), (x2, y2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-12
        best, bi = 0, -1
        for i in range(a + 1, b):
            x, y = pts[i]; d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / L if (dx or dy) else math.hypot(x - x1, y - y1)
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]
out = {}
for f in g["districts"]["features"]:
    p = f["properties"]; geom = f["geometry"]
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    rings = []
    for poly in polys:
        r = dp(poly[0], TOL)
        if len(r) >= 4: rings.append([v for x, y in r for v in (round(x * 100), round(y * 100))])
    out[p["code"]] = {"b": [round(v * 100) for v in p["bbox"]], "l": [round(p["lx"] * 100), round(p["ly"] * 100)], "r": rings}
doc = {"source": "Survey of India boundaries via My District data/geo.json, simplified (about 2 km) for on-device district lookup. Coordinates x100.", "d": out}
json.dump(doc, open("home/district-shapes.json", "w"), separators=(",", ":"))
print(len(out), "districts")
