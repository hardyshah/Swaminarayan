#!/usr/bin/env python3
"""Build data/audio/vadtal.json from the audio gallery of Shree Swaminarayan Vadtal Gadi (svg.org).

Same shape as bhaktisound.json, so audio.html plays both. Recordings are linked, never copied.
Many older files on svg.org are gone (404), so every link is tested and only the ones that
return audio are listed; albums with nothing left to play go in "missing" with their page.
Run on a schedule by .github/workflows/audio.yml.
"""
import html,json,os,re,sys,time,urllib.error,urllib.parse,urllib.request
from concurrent.futures import ThreadPoolExecutor
SITE='https://www.svg.org/'
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','audio','vadtal.json')
UA={'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'}
KIND={'katha':'Katha','dhun':'Dhun','dharmkul-blessings':'Dharmkul blessings','aarti-sangrah':'Aarti','ashtak':'Ashtak','thal':'Thal','nitya-niyam':'Nitya niyam'}
NAME={'gadhada-pratham-prakaran':'Vachanamrut Katha · Gadhada Pratham'}  # svg.org says '1 to 78', but lists fewer
def get(u):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30) as r:return r.read().decode('utf-8','replace')
        except Exception as e:err=e;time.sleep(2+k*3)
    raise err
quote=lambda u:urllib.parse.quote(html.unescape(u),safe=':/%')
def plays(u):
    """True: returns audio. False: the site says it is gone. None: could not tell."""
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA,method='HEAD'),timeout=20) as r:
                return 'audio' in r.headers.get('Content-Type','')
        except urllib.error.HTTPError as e:
            if e.code in(404,410):return False
        except Exception:pass
        time.sleep(1+k*2)
    return None
def clean(t):
    t=html.unescape(t).strip();t=re.sub(r'^\d{1,2}\s*[-_.]+\s*','',t)
    if ' ' not in t:t=re.sub(r'[-_]+',' ',t)
    return re.sub(r'(?<=[a-z])1$','',re.sub(r'\s+',' ',t).strip())  # 'Ora Aavo1': a leftover of the file name
subs=lambda s:list(dict.fromkeys(re.findall(r'href="https://www\.svg\.org/album/([a-z0-9-]+)/',s)))
rows=lambda s:[(clean(t),quote(u)) for t,u in re.findall(r'class="fap-single-track"[^>]*?title="([^"]*)".*?href="([^"]+\.mp3)"',s,re.S)]
seen=set();found=[]
level=[(x,x) for x in subs(get(SITE+'media-gallery/audio-gallery/'))]
while level:  # albums can hold albums: read one level at a time, four pages at once
    seen.update(x for x,_ in level)
    with ThreadPoolExecutor(4) as p:pages=list(p.map(lambda q:get(f'{SITE}album/{q[0]}/'),level))
    nxt=[]
    for (slug,root),s in zip(level,pages):
        T=rows(s)
        if not T:
            for x in subs(s):
                if x not in seen:seen.add(x);nxt.append((x,root))
            continue
        n=html.unescape(re.search(r'<title>(.*?) - ',s).group(1)).strip()
        k=KIND.get(root,'Kirtan');y=slug if re.fullmatch(r'(19|20)\d\d',slug) else ''
        found.append({'id':'v-'+slug,'n':NAME.get(slug,f'{k} {n}' if y else n),'y':y,'img':'','ar':[],'k':k,'u':f'{SITE}album/{slug}/','t':T})
    level=nxt
urls=[u for a in found for _,u in a['t']]
with ThreadPoolExecutor(6) as p:ok=dict(zip(urls,p.map(plays,urls)))
unsure=sum(v is None for v in ok.values())
if unsure>len(urls)//20:sys.exit(f'{unsure} of {len(urls)} links could not be tested, keeping the old file')
A=[];missing=[]
for a in found:
    good=[t for t in a['t'] if ok[t[1]]]
    if len(good)<len(a['t']):missing.append({'n':a['n'],'k':a['k'],'u':a['u'],'c':len(a['t'])-len(good),'of':len(a['t'])})
    if good:A.append({**a,'t':good})
n=sum(len(a['t']) for a in A)
print(len(A),'albums',n,'tracks play;',len(urls)-n,'links gone')
if len(A)<5:sys.exit('too few albums, keeping the old file')
base=os.path.commonprefix([t[1] for a in A for t in a['t']]);base=base[:base.rfind('/')+1]
for a in A:a['t']=[[t,0,u[len(base):]] for t,u in a['t']]  # 0: svg.org gives no length; the player reads it
A.sort(key=lambda a:(a['k']=='Dharmkul blessings',a['k']!='Katha'))
os.makedirs(os.path.dirname(OUT),exist_ok=True)
json.dump({'src':SITE+'media-gallery/audio-gallery/','built':time.strftime('%Y-%m-%d'),'base':base,'albums':A,'missing':missing},
          open(OUT,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
