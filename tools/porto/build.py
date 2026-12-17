#!/usr/bin/env python3
"""Build the data PORTO (site/porto/porto.js) reads.

  data/porto/catalog.json   every book the site knows (library, E-books, own PDFs), site pages,
                            kirtans in the kirtan books (title, poet, book, page), bhajan audio tracks
  data/porto/books/<id>.json  page-by-page Unicode text of the books we hold as text, for reading and search
  data/porto/tracks.json    bhajan albums and tracks from the audio page's Bhakti Sound catalogue
  data/porto/roman.json     romanized word -> Gujarati word (from the Vachanamrut index), so
                            "bhakti" or "satsang" typed in English letters can be searched

Book texts come from the Unicode conversions in the project files (books/text/*.txt, one form feed per PDF page).
Run:  python3 tools/porto/build.py [--text-dir /mnt/project-files/books/text]
"""
import json, os, re, sys, argparse
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VC = os.path.join(ROOT, "vachanamrut-concordance")
OUT = os.path.join(ROOT, "data", "porto")

def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)

# leftovers of the legacy-font conversion seen in the texts
FIX = [("çા", "બ"), ("ç", "બ"), ("ï", "શ્વ"), ("æ", "ધ્"), ("Ø", "દ્ધ"), ("ü", "ષ્ટ"), ("¢", "ક્ર"), ("ã", "દ્ય"),
       ("્š", "ુ"), ("š", "ુ"), ("Ÿ", "ઊં"), ("é", "ળ્"), ("Æ", "દ્દ"), ("ô", "ઉં"), ("Î", "ઘ્ન"), ("à", "ઽ"),
       ("ì", "ૉ"), ("£", "ફ્ર"), ("²", "સ્ર")]
# legacy fonts store the i-sign before a conjunct glyph: move it after
IPRE = re.compile("િ([ü¢£²Øã])")
JUNK = re.compile(r"^(.)\1{8,}$")

def clean_page(t):
    t = IPRE.sub(lambda m: m.group(1) + "િ", t)
    for a, b in FIX:
        t = t.replace(a, b)
    lines = []
    for ln in t.split("\n"):
        s = ln.strip()
        if not s or JUNK.match(s.replace(" ", "")):
            continue
        lines.append(s)
    # join wrapped lines into paragraphs: a short line or one ending in a full stop ends a paragraph
    paras, cur = [], ""
    for s in lines:
        cur = (cur + " " + s).strip() if cur else s
        if re.search(r"[.।?!:॥]$", s) or len(s) < 25:
            paras.append(cur); cur = ""
    if cur:
        paras.append(cur)
    return "\n".join(paras)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--text-dir", default="/mnt/project-files/books/text")
    a = ap.parse_args()
    os.makedirs(os.path.join(OUT, "books"), exist_ok=True)

    books, seen = [], {}
    def add(b):
        key = b["id"]
        if key in seen:
            old = seen[key]
            for k, v in b.items():
                if v and not old.get(k):
                    old[k] = v
            return
        seen[key] = b; books.append(b)

    site = load(os.path.join(VC, "data", "site-books.json"))
    for b in site["books"]:
        u = b.get("u") or ""
        add({"id": b["id"], "en": b.get("t") or b.get("g"), "gu": b.get("gu") or "", "lang": b.get("l") or "",
             "cat": b.get("c") or "", "by": b.get("by") or "",
             "pdf": ("vachanamrut-concordance/" + u) if u.startswith("books/") else "",
             "url": u if u.startswith("http") else "",
             "lib": "vachanamrut-concordance/library.html#b-" + b["id"]})
    for b in load(os.path.join(VC, "data", "books.json")):
        add({"id": b["id"], "en": b.get("en"), "gu": b.get("gu") or "", "by": b.get("by") or "",
             "cat": b.get("shelf") or "", "lib": "vachanamrut-concordance/library.html#b-" + b["id"],
             "url": b.get("read") if isinstance(b.get("read"), str) and b.get("read", "").startswith("http") else ""})
    eb = load(os.path.join(VC, "data", "ebooks.json"))
    for b in eb["books"]:
        bid = re.sub(r"[^a-z0-9]+", "-", (b.get("g") or b["t"]).lower()).strip("-")
        add({"id": bid, "en": b.get("g") or b["t"], "gu": b.get("gu") or "", "lang": b.get("l") or "",
             "cat": b.get("c") or "", "url": b.get("u") or "",
             "pdf": ("vachanamrut-concordance/" + b["ka"]) if b.get("ka") else "",
             "lib": "vachanamrut-concordance/ebooks.html"})
    # the Vachanamrut itself: read in the site reader
    add({"id": "vachanamrut", "en": "Vachanamrut", "gu": "વચનામૃત", "cat": "Vachanamrut", "lang": "Gujarati",
         "site": "vachanamrut-concordance/", "text": "vachanamrut"})

    # texts we hold
    n_text = 0
    if os.path.isdir(a.text_dir):
        for fn in sorted(os.listdir(a.text_dir)):
            if not fn.endswith(".txt"):
                continue
            bid = fn[:-4]
            with open(os.path.join(a.text_dir, fn), encoding="utf-8") as f:
                pages = [clean_page(p) for p in f.read().split("\f")]
            while pages and not pages[-1].strip():
                pages.pop()
            with open(os.path.join(OUT, "books", bid + ".json"), "w", encoding="utf-8") as f:
                json.dump({"id": bid, "pages": pages}, f, ensure_ascii=False, separators=(",", ":"))
            if bid in seen:
                seen[bid]["text"] = bid; seen[bid]["np"] = len(pages)
            n_text += 1
    else:
        # keep earlier outputs: mark books whose text file is already in the repo
        for fn in os.listdir(os.path.join(OUT, "books")):
            bid = fn[:-5]
            if bid in seen:
                seen[bid]["text"] = bid
                seen[bid]["np"] = len(load(os.path.join(OUT, "books", fn))["pages"])
                n_text += 1

    # kirtans inside the kirtan books
    kir = []
    kb = load(os.path.join(ROOT, "tools", "kirtan", "data", "books-kirtans.json"))
    for bk, rows in kb.get("G", {}).items():
        for r in rows:
            kir.append([r["t"], r.get("poet_en") or r.get("poet") or "", bk, r.get("p"), r.get("pdf")])
    for bk, rows in kb.get("E", {}).items():
        for r in rows:
            kir.append([r["t"], r.get("poet_en") or r.get("poet") or "", bk, r.get("p"), r.get("pdf")])
    # map kirtan book keys to catalog ids where they differ
    # kirtan book key -> [English name, Gujarati name, PDF] from tools/kirtan/build.py (first entry per key wins)
    kbooks = {}
    ksrc = open(os.path.join(ROOT, "tools", "kirtan", "build.py"), encoding="utf-8").read()
    for m in re.finditer(r"\('([^']+)', '[GE]', '([^']+)', '([^']+)', '([^']+)',\s*\n?\s*([^)]+)\)", ksrc):
        key, en, gu, url = m.group(2), m.group(3), m.group(4), m.group(5).strip()
        if url.startswith("SITE"):
            url = "vachanamrut-concordance/books/" + key + ".pdf"
        else:
            url = url.strip("'")
        kbooks.setdefault(key, [en, gu, url])

    # bhajan audio (Bhakti Sound catalogue on the audio page)
    aud = load(os.path.join(ROOT, "data", "audio", "bhaktisound.json"))
    # albums: [name, artists, year, [[track title, file], ...]] (loaded only when someone asks for a bhajan)
    albums = []
    for al in aud["albums"]:
        albums.append([al["n"], ", ".join(aud["artists"].get(str(x), "") for x in al.get("ar", [])), al.get("y") or "",
                       [[t[0], t[2]] for t in al.get("t", [])]])
    tracks = [0] * sum(len(a[3]) for a in albums)
    with open(os.path.join(OUT, "tracks.json"), "w", encoding="utf-8") as f:
        json.dump({"src": aud["src"], "base": aud["base"], "albums": albums}, f, ensure_ascii=False, separators=(",", ":"))

    pages = []
    navjs = open(os.path.join(ROOT, "site", "nav.js"), encoding="utf-8").read()
    for m in re.finditer(r'\["([^"]*)","([^"]+)","([^"]+)"\]', navjs):
        pages.append({"u": m.group(1), "gu": m.group(2), "en": m.group(3)})

    cat = {"note": "Built by tools/porto/build.py for site/porto/porto.js.",
           "books": books, "kirtanBooks": kbooks, "kirtans": kir, "pages": pages,
           "audioSrc": aud["src"]}
    with open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(cat, f, ensure_ascii=False, separators=(",", ":"))

    roman = {}
    for w in load(os.path.join(VC, "data", "index.json")):
        r = w.get("r")
        if r and r not in roman:
            roman[r] = w["h"]
    for g in load(os.path.join(VC, "data", "glossary.json")):
        if g.get("roman") and g["roman"] not in roman:
            roman[g["roman"]] = g["term"]
    with open(os.path.join(OUT, "roman.json"), "w", encoding="utf-8") as f:
        json.dump(roman, f, ensure_ascii=False, separators=(",", ":"))
    print(f"books {len(books)} (text {n_text}), kirtans {len(kir)}, tracks {len(tracks)}, pages {len(pages)}, roman {len(roman)}")
    missing = sorted({k[2] for k in kir} - set(kbooks))
    if missing:
        print("kirtan books without a PDF:", missing)

if __name__ == "__main__":
    main()
