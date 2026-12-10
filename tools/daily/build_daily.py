"""Build data/home/daily.json for the home page "Today's satsang" card.

Reads vachanamrut-concordance/data/text.json and keeps, for every Vachanamrut in the
main sections (same order and filter as "Vachanamrut of the day" on the Vachanamrut page,
so both pages show the same one), its id, title and a short opening passage.
Run from the repository root:  python3 tools/daily/build_daily.py
"""
import json, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAIN = ["GP", "S", "K", "L", "P", "GM", "V", "A", "AS", "J", "GA"]
T = json.load(open(os.path.join(ROOT, "vachanamrut-concordance/data/text.json"), encoding="utf8"))

def excerpt(s, n=260):
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    cut = s[:n]
    i = max(cut.rfind(" "), n - 20)
    return cut[:i].rstrip(" ,;") + " …"

pool = []
for v in T["v"]:
    if v["sec"] not in MAIN:
        continue
    p = v["paras"][1] if len(v["paras"]) > 1 else v["paras"][0]
    pool.append([v["id"], v.get("title", ""), excerpt(p[1])])
out = {"about": "Vachanamrut of the day pool: [id, title, opening passage]. Index = floor(Date.now()/86400000) % length, as on the Vachanamrut page.",
       "source": "Gujarati Vachanamrut text decoded for the Vachanamrut concordance (vachanamrut-concordance/data/text.json)",
       "v": pool}
dst = os.path.join(ROOT, "data/home/daily.json")
json.dump(out, open(dst, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(pool), "Vachanamruts ->", dst, os.path.getsize(dst), "bytes")
