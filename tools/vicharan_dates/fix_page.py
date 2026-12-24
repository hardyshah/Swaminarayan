"""Page-side changes that go with fix_dates.py: show 'on the way' days, the Bhaktachintamani notes,
place Bhaktachintamani-only stops on the 3D globe by date, and explain the date checks in Sources.
Run from the repository root after fix_dates.py. Safe to run twice."""
import pathlib,sys
PAGE=pathlib.Path(__file__).resolve().parents[2]/'vicharan'/'index.html'
s=PAGE.read_text(encoding='utf8')
if 'class="way"' in s: sys.exit('already applied')
E=[
("<div class=\"tx\"><p lang=\"gu\">${esc(D.texts[r[7]])}</p><div class=\"chips\">${ssChip(r[8])}",
 "<div class=\"tx\">${r[9]?`<span class=\"way\" title=\"The book says he is on the way here, not yet arrived\">માર્ગમાં · on the way</span>`:''}<p lang=\"gu\">${esc(D.texts[r[7]])}</p><div class=\"chips\">${ssChip(r[8])}"),
("<div class=\"e\">about ${b[2]} · order from the granth</div></div><div class=\"tx\"><p lang=\"gu\">${esc(b[3])}</p>",
 "<div class=\"e\">about ${b[2]} · order from the granth</div>${b[5]?`<div class=\"e\">on the map: ${engDate(b[1])}</div>`:''}</div><div class=\"tx\"><p lang=\"gu\">${esc(b[3])}</p>${b[5]?`<p class=\"bcnote\">${esc(b[5])}</p>`:''}"),
("// Bhaktachintamani stops the register does not date, put before the place that follows them on the road\n  [[248,24],[250,28],[251,30]].forEach(([b,before])=>{if(L.some(x=>x.i===b))return;const bc=(D.bc||[]).find(x=>x[0]===b);const k=L.findIndex(x=>x.i===before);",
 "// Bhaktachintamani stops the register does not name, put on the road at the date the map gives them\n  [[248,24],[250,28],[251,30]].forEach(([b,before])=>{if(L.some(x=>x.i===b))return;const bc=(D.bc||[]).find(x=>x[0]===b);const k=bc&&bc[5]?L.findIndex(x=>x.day>bc[1]):L.findIndex(x=>x.i===before);"),
("Stops it names that the register does not date (Butolpur, Navlakha, Adikurma, Shrirangam and others) are added with an approximate year and a <span class=\"sl b\">BC p.</span> link to the PDF page.</p>",
 "Its stops carry the granth's approximate year and a <span class=\"sl b\">BC p.</span> link to the PDF page. The granth gives no dates, so each stop sits on the map at the date the register gives the same place; where the register does not name it (Butolpur, Adikurma), it sits between its neighbours in the granth's order and says that the date is a guess. Where the two books differ, the stop says so: Lodhva (three months in the granth, one day in the register) and the Loj arrival (Shravan vad 8 in the granth, vad 6 in the register).</p>\n <h3>Date checks in the forest journey</h3>\n <p>The register has a line for 768 of the 2,610 days from 29 June 1792 to 21 August 1799; on the other days it is silent, and the map shows nothing for them. Days the register says he is still walking towards a place are marked <span class=\"way\">માર્ગમાં · on the way</span>. A December 2026 check added register days the map had left out (Ayodhya in Oct 1793, Bansi and Pokhara in 1796, Kamakhya, Kolkata and Gangasagar, Shrirangam, and the Gujarat walk of Feb–May 1799 from Surat to Ahmedabad) and removed two wrong pins (Loj on 15 Aug 1799, where Loj is only mentioned, and Maliya Hatina on 9 Aug 1799).</p>"),
(".bcblk{", ".way{display:inline-block;font-size:.72rem;padding:1px 7px;border-radius:9px;border:1px dashed currentColor;opacity:.8;margin-bottom:3px}.bcnote{font-size:.82rem;opacity:.85;margin:.25em 0}\n.bcblk{"),
]
for a,b in E:
    c=s.count(a)
    if c!=1: sys.exit(f'{c} matches for: {a[:70]}')
    s=s.replace(a,b)
PAGE.write_text(s,encoding='utf8');print('ok')
