# Builds data for the interactive Shri Swaminarayanam book (book.json, pics/*.jpg sprites, art.json).
# Inputs: book transcription (+ my add/ pages), map data.json (places, leela kinds, Vachanamrut, people, milestones),
# directory scenes (milestone SVGs), map pics.json (setting illustrations), page renders /tmp/bk/r100 + /tmp/bk/boxes.json.
import json,re,glob,os,datetime as dt,collections,sys
from PIL import Image
B='/mnt/project-files/swaminarayanam-book/'; OUT=B+'site/'
T='/mnt/project-files/dinacharya/book-transcription/'; M='/mnt/project-files/map/build/'
D0=dt.date(1781,4,1)
WINTER={'Kartak','Magshar','Posh','Maha','Fagan'}
files={}
for f in glob.glob(T+'p*.txt')+glob.glob(B+'build/add/p*.txt'): files[int(re.findall(r'p(\d+)',os.path.basename(f))[0])]=f
pages=[]
for pdf in sorted(files):
    rows=[]
    for ln in open(files[pdf],encoding='utf8'):
        if ln.startswith('#') or '|' not in ln: continue
        p=ln.rstrip('\n').split('|')
        if len(p)<4: continue
        rows.append([int(p[0]),p[1],p[2],p[3],(p[4].strip() if len(p)>4 else '')])
    if not rows: continue
    d=D0+dt.timedelta(days=rows[len(rows)//2][0])
    base=rows[0][1].replace('Adhik ','').replace('Nij ','')
    d0=D0+dt.timedelta(days=rows[0][0])
    vs=d0.year+57 if (base in WINTER and d0.month>=9) else d0.year+56
    pages.append(dict(p=pdf,y=d.year,m=d.month,vs=vs,r=rows))
print('pages',len(pages),'rows',sum(len(p['r']) for p in pages),'text',sum(1 for p in pages for r in p['r'] if r[4]))
# ---- map data
md=json.load(open(M+'data.json'))
place_of=collections.defaultdict(list)
for r in md['rows']:
    if r[0] not in place_of[r[1]]: place_of[r[1]].append(r[0])
used=sorted({i for v in place_of.values() for i in v})
pidx={o:k for k,o in enumerate(used)}
P=[[md['places'][i]['en'],md['places'][i]['gu'],md['places'][i]['la'],md['places'][i]['lo'],md['pt'][i]] for i in used]
cat={}
for l in md['lee']: cat.setdefault(l[1],l[2])
vach=collections.defaultdict(list)
for v in md['vach']: vach[v[1]].append([v[2],v[3]])
ppl=md['ppl']
rx=[(k,re.compile('(?<![઀-૿])'+re.escape(p[0])+'(?![઀-૿])')) for k,p in enumerate(ppl) if len(p[0])>=4]
ms={m[1]:[m[2],m[3],m[4]] for m in md['ms']}
ms[171]=['Annaprashan sanskar','અન્નપ્રાશન સંસ્કાર · છપૈયા',ms.pop(186)[2]]  # book: annaprashan on day 171
bc={b[1]:[b[3],b[4]] for b in md['bc']}
# ---- pictures: crop and assign to rows
boxes=json.load(open('/tmp/bk/boxes.json'))
R0,RH=.165,.0241
sprites=collections.defaultdict(list); pics=[]; pic_of=collections.defaultdict(list)
for pg in pages:
    for k,(x0,y0,x1,y1) in enumerate(boxes.get(str(pg['p']),[])):
        f=f"/tmp/bk/r150/p-{pg['p']:03d}.jpg"
        if not os.path.exists(f): continue
        im=Image.open(f).convert('RGB');W,H=im.size
        c=im.crop((int(x0*W)+2,int(y0*H)+2,int(x1*W)-2,int(y1*H)-2))
        if c.width>480: c=c.resize((480,round(c.height*480/c.width)),Image.LANCZOS)
        rows=[r for i,r in enumerate(pg['r']) if y0-.004<=R0+RH*i<=y1+.004]
        tx=[r[0] for r in rows if r[4]]
        if not tx:  # picture beside empty rows: link to nearest text row
            ctr=(y0+y1)/2; cand=[(abs(R0+RH*i-ctr),r[0]) for i,r in enumerate(pg['r']) if r[4]]
            tx=[min(cand)[1]] if cand else []
        pid=len(pics); yr=pg['y']; sprites[yr].append((pid,c))
        pics.append([yr,0,c.width,c.height,pg['p'],tx])
        for n in tx: pic_of[n].append(pid)
for yr,lst in sprites.items():
    Wm=max(c.width for _,c in lst); Hs=sum(c.height for _,c in lst)
    S=Image.new('RGB',(Wm,Hs),'white'); y=0
    for pid,c in lst: S.paste(c,(0,y)); pics[pid][1]=y; y+=c.height
    S.save(OUT+f'pics/y{yr}.jpg',quality=70,optimize=False,progressive=True)
print('pics',len(pics),'sprites',len(sprites))
# ---- per-row extras
X={}
for pg in pages:
    for r in pg['r']:
        n=r[0]; e={}
        if n in place_of: e['pl']=[pidx[i] for i in place_of[n]]
        if r[4]:
            if n in cat: e['c']=cat[n]
            pe=[k for k,x in rx if x.search(r[4])]
            if pe: e['pe']=pe
        if n in vach: e['v']=vach[n]
        if n in ms: e['ms']=ms[n]
        if n in bc: e['bc']=bc[n]
        if n in pic_of: e['pi']=pic_of[n]
        if e: X[n]=e
json.dump(dict(pages=pages,x=X,places=P,people=ppl,pics=pics,leecat=md['leecat'],dir=md['dirurl'],bcurl=md['bcurl'],kal=md['kal'],conc=md['conc']),
          open(OUT+'book.json','w'),ensure_ascii=False,separators=(',',':'))
print('book.json',os.path.getsize(OUT+'book.json'))
