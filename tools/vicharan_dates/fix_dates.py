"""Apply the van vicharan date corrections (fixes.json) to vicharan/index.html.

Run from the repository root:  python3 tools/vicharan_dates/fix_dates.py
Safe to run twice: the page data carries D.fixv and the script stops if it is already applied.

What it changes, all inside the van vicharan era (29 Jun 1792 to 21 Aug 1799):
- adds register (Shri Swaminarayanam) days the map left out, such as the Gujarat walk of Feb-May 1799
- removes two wrong pins (Loj on 15 Aug 1799, Maliya Hatina on 9 Aug 1799)
- marks days the register says he is still on the way to a place (row[9] = 1)
- moves each Bhaktachintamani stop from a 1 July placeholder to the register's date for it,
  keeping the granth's approximate year and a note on where the two sources differ (bc[5])
- rebuilds D.stays from the rows, the same way the map build does
"""
import json,re,sys,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
PAGE=ROOT/'vicharan'/'index.html'
FX=json.load(open(pathlib.Path(__file__).with_name('fixes.json'),encoding='utf8'))
s=PAGE.read_text(encoding='utf8')
m=re.search(r'(<script id="data" type="application/json">)(.*?)(</script>)',s,re.S)
D=json.loads(m.group(2))
if D.get('fixv')==FX['version']: sys.exit('already applied')
P=D['places'];R=D['rows'];TX=D['texts']
def pid(en):
    r=[i for i,p in enumerate(P) if p['en']==en]; assert len(r)==1,en; return r[0]
# new places (and the arrays that run parallel to places)
for en,v in FX['new_places'].items():
    if any(p['en']==en for p in P): continue
    gu,la,lo,reg,pt=v[:5]
    P.append(dict(en=en,gu=gu,la=la,lo=lo,r=reg,q=v[5] if len(v)>5 else 'hand'))
    for k,dflt in (('pt',pt),('sp',[]),('pp',[])):
        if k in D: D[k].append(dflt)
# remove wrong pins
for n,en,why in FX['remove']:
    p=pid(en);before=len(R);R[:]=[r for r in R if not(r[0]==p and r[1]==n)];assert len(R)==before-1,(n,en)
# add left-out days
tix={t:i for i,t in enumerate(TX)}
have={(r[0],r[1]) for r in R}
for a in FX['add']:
    p=pid(a['place'])
    if (p,a['n']) in have: continue
    if a['tx'] not in tix: tix[a['tx']]=len(TX); TX.append(a['tx'])
    R.append([p,a['n'],a['mon'],a['adh'],a['vad'],a['ti'],a['vs'],tix[a['tx']],a['pdf']])
R.sort(key=lambda r:r[1])
# on-the-way flag, van vicharan only
A,B=FX['era'];way=re.compile(FX['way'])
for r in R:
    if A<=r[1]<=B and way.search(TX[r[7]]):
        while len(r)<9: r.append(0)
        r[9:]=[1]
# Bhaktachintamani stops: register date + note
for b in D['bc']:
    en=P[b[0]]['en']
    if en in FX['bc']: n,note=FX['bc'][en]; b[1]=n; b[5:]=[note]
# stays, as build_data.py makes them
stays=[]
for k in sorted(range(len(R)),key=lambda k:(R[k][1],k)):
    p,n=R[k][0],R[k][1]
    if P[p]['la'] is None: continue
    if stays and stays[-1][0]==p and n-stays[-1][2]<=40: stays[-1][2]=n; stays[-1][3]+=1
    elif stays and any(x[0]==p and x[2]==n for x in stays[-3:]): pass
    else: stays.append([p,n,n,1])
D['stays']=stays
D['fixv']=FX['version']
js=json.dumps(D,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
s=s[:m.start(2)]+js+s[m.end(2):]
PAGE.write_text(s,encoding='utf8')
print(len(P),'places',len(R),'rows',len(stays),'stays')
