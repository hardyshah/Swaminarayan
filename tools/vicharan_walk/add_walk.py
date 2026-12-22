"""Adds the self-playing walkthrough (vicharan/walk.js) to the live Vicharan page. Idempotent.
The live vicharan/index.html has direct edits that a rebuild would lose, so this patches it in place.
Usage: python3 tools/vicharan_walk/add_walk.py [vicharan/index.html]"""
import sys, pathlib
p = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "vicharan/index.html")
s = p.read_text(encoding="utf8")
TAG = '<script src="walk.js?v=1" defer></script>'
if "walk.js" in s:
    print("already there"); sys.exit(0)
anchor = '<script src="../site/sp.js'
k = s.rfind(anchor)
if k < 0:
    k = s.rfind("</body>")
s = s[:k] + TAG + "\n" + s[k:]
p.write_text(s, encoding="utf8")
print("added", TAG)
