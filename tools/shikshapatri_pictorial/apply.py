"""Show Shikshapatri (Pictorial) pictures beside the life events they fit.

Idempotent post-step: run after any rebuild of kaal-patrak/index.html or life-book/index.html.
    python3 tools/shikshapatri_pictorial/apply.py
The picture list and the event dates live in site/shikshapatri-pics.js.
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
TAG = '<script src="../site/shikshapatri-pics.js"></script>'

def patch(rel, before, edits):
    p = ROOT / rel
    h = p.read_text(encoding="utf-8")
    if TAG not in h:
        if before not in h:
            sys.exit(f"{rel}: anchor for the script tag not found")
        h = h.replace(before, TAG + "\n" + before, 1)
    for old, new in edits:
        if new in h:
            continue
        if h.count(old) != 1:
            sys.exit(f"{rel}: expected one match for {old[:60]!r}, found {h.count(old)}")
        h = h.replace(old, new, 1)
    p.write_text(h, encoding="utf-8")
    print("patched", rel)

# Kaal Patrak: the day page shows the pictures under the event scene.
patch("kaal-patrak/index.html", '<script id="people"', [(
    "<section class=\"cards\">${sceneFig(y,m,d)}",
    "<section class=\"cards\">${sceneFig(y,m,d)}${window.SPP?SPP.html(isoOf(y,m,d)):''}",
)])

# Life book: the charitra film's info panel gets a full-width picture box.
patch("life-book/index.html", "<script>\n", [
    ("${x.v?`<p><a href=\"${B.conc}\">Vachanamrut concordance</a></p>`:''}</div>`}",
     "${x.v?`<p><a href=\"${B.conc}\">Vachanamrut concordance</a></p>`:''}</div>${window.SPP?SPP.html(d.toISOString().slice(0,10)):''}`}"),
    (".info{display:grid;", ".info .spp{grid-column:1/-1;margin:0}.info{display:grid;"),
])
