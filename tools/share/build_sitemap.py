"""Write sitemap.xml for the public pages, so search engines find every page.
A project site (hardyshah.github.io/Swaminarayan/) cannot have its own robots.txt: search engines read robots.txt only at
the root of the host. Submit https://hardyshah.github.io/Swaminarayan/sitemap.xml in Google Search Console instead.
Run from anywhere after adding or removing a page:  python3 tools/share/build_sitemap.py
Pages marked <meta name="robots" content="noindex"> (sign-in, admin) and redirect pages are left out."""
import glob, os, datetime
SITE = "https://hardyshah.github.io/Swaminarayan/"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
pages = sorted(glob.glob("*.html", root_dir=ROOT) + glob.glob("*/index.html", root_dir=ROOT) + glob.glob("vachanamrut-concordance/*.html", root_dir=ROOT))
urls, seen = [], set()
for rel in pages:
    if "/build/" in rel:
        continue
    s = open(os.path.join(ROOT, rel), encoding="utf8", errors="replace").read(20000)
    if "noindex" in s or 'http-equiv="refresh"' in s:
        continue
    path = rel[:-len("index.html")] if rel.endswith("index.html") else rel
    if path in seen:
        continue
    seen.add(path)
    urls.append(SITE + path)
urls.sort(key=lambda u: (u != SITE, u))
today = datetime.date.today().isoformat()
xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
xml += [f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>" for u in urls]
xml.append("</urlset>")
open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf8").write("\n".join(xml) + "\n")
print(len(urls), "pages in sitemap.xml")
