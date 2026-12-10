"""Add share tags (Open Graph + Twitter card) to every public page, so a link sent on
WhatsApp or elsewhere shows a title, a line of text and a picture.
Idempotent: replaces the block between <!-- share --> and <!-- /share -->.
Run from the repository root after any page rebuild:  python3 tools/share/add_share_tags.py
Picture: img/share.jpg (1200x630). Tags: https://ogp.me/"""
import re, html, os, glob
SITE = "https://hardyshah.github.io/Swaminarayan/"
IMG = SITE + "img/share.jpg"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SKIP = {"Kaal-patrak/index.html"}  # redirect page
pages = sorted(glob.glob("*.html", root_dir=ROOT) + glob.glob("*/index.html", root_dir=ROOT) + glob.glob("vachanamrut-concordance/*.html", root_dir=ROOT))
n = 0
for rel in pages:
    if rel in SKIP or "/build/" in rel:
        continue
    p = os.path.join(ROOT, rel)
    s = open(p, encoding="utf8").read()
    if "<head" not in s:
        continue
    s = re.sub(r"\n?<!-- share -->.*?<!-- /share -->", "", s, flags=re.S)
    t = re.search(r"<title>(.*?)</title>", s, re.S)
    d = re.search(r'<meta name="description" content="([^"]*)"', s)
    title = html.unescape(t.group(1).strip()) if t else "Shri Swaminarayan"
    if title != "Shri Swaminarayan" and "Swaminarayan" not in title:
        title += " · Shri Swaminarayan"
    desc = html.unescape(d.group(1)) if d else "A little more satsang, every day: darshan, one Vachanamrut, today in Shriji Maharaj's life, and your daily niyam."
    url = SITE + (rel[:-len("index.html")] if rel.endswith("index.html") else rel)
    e = lambda x: html.escape(x, quote=True)
    block = ("\n<!-- share -->"
             f'<meta property="og:type" content="website"><meta property="og:site_name" content="Shri Swaminarayan">'
             f'<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">'
             f'<meta property="og:url" content="{e(url)}"><meta property="og:image" content="{IMG}">'
             f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
             f'<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#b9560c">'
             "<!-- /share -->")
    # after <title> if present, else right after <head ...>
    if t:
        s = s.replace(t.group(0), t.group(0) + block, 1)
    else:
        s = re.sub(r"(<head[^>]*>)", r"\1" + block.replace("\\", "\\\\"), s, count=1)
    open(p, "w", encoding="utf8").write(s)
    n += 1
print(n, "pages tagged")
