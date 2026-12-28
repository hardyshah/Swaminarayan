#!/usr/bin/env python3
# Build data/live.json from the official sites of the Nar Narayan Dev Gadi (Kalupur) and, for the Vadtal panel,
# the official site of Shree Swaminarayan Mandir Vadtal (Laxminarayan Dev Gadi), vadtalmandir.org, only.
# Run on a schedule by .github/workflows/live.yml. A source that fails keeps its last good data.
import datetime,html,json,os,re,sys,urllib.parse,urllib.request
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','vachanamrut-concordance','data','live.json')
SITE='https://www.swaminarayan.info'
CHANNEL='UCSOO8aliEwUKxIVkk5Igz-A'      # youtube.com/@swaminarayantemplekalupur
KALUPUR='63d045f0d9918f9bc9dea12f'      # Kalupur's id on the darshan server
DARSHAN=f'https://dailydarshanserver.nnd.media/api/iframe/temple?mode=dark&id={KALUPUR}'
# nothing is published unless it comes from these hosts...
HOSTS=('swaminarayan.info','swaminarayan.in','swaminarayan.faith','staticflickr.com','youtube.com','ytimg.com',
       'vadtalmandir.org','vadtalmandir.s3.ap-south-1.amazonaws.com')
VADTAL='https://www.vadtalmandir.org/index.php/dailydarshan/view/video'   # its Daily Darshan page: shangar, shayan, live tabs
# ...and nothing naming another organisation gets through, whatever the host
BLOCK=re.compile(r'\bbaps\b|bochasan|akshar[\s-]*purushottam|pramukh\s*swami|mahant\s*swami\s*maharaj|akshardham',re.I)
UA={'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
    'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8','Accept-Language':'en'}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30) as r:
        return r.read().decode('utf-8','replace')
def ok(*vals):
    for v in vals:
        if BLOCK.search(v or ''):return False
    return True
def allowed(u):
    h=urllib.parse.urlparse(u).hostname or ''
    return any(h==d or h.endswith('.'+d) for d in HOSTS)
def text(s):return html.unescape(re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',s))).strip()
MONTHS='January February March April May June July August September October November December'.split()
def dates(s):
    out=[]
    for d,m,y in re.findall(r'(\d{1,2})(?:st|nd|rd|th)\s+([A-Z][a-z]+)\s+(\d{4})',s):
        if m in MONTHS:out.append(f'{y}-{MONTHS.index(m)+1:02d}-{int(d):02d}')
    return out
def events(page):
    E=[]
    for b in re.split(r'(?=<div class="eb-category-)',page)[1:]:
        a=re.search(r'class="eb-event-title" href="([^"]+)">(.*?)</a>',b,re.S)
        w=re.search(r'eb-event-date-time">.*?</i>(.*?)</div>',b,re.S)
        if not a or not w:continue
        u=urllib.parse.urljoin(SITE,a.group(1));t=text(a.group(2));when=text(w.group(1));ds=dates(when)
        i=re.search(r'class="eb-event-thumb-link">\s*<img[^>]*?src="([^"]+)"',b,re.S)
        img=urllib.parse.urljoin(SITE,i.group(1)) if i else None
        p=re.search(r'eb-event-location">.*?<a[^>]*>(.*?)</a>',b,re.S)
        d=re.search(r'eb-event-short-description[^>]*>(.*?)</div>',b,re.S)
        place=text(p.group(1)) if p else '';desc=text(d.group(1)) if d else ''
        if ds and allowed(u) and (not img or allowed(img)) and ok(t,u,place,desc):
            E.append({'t':t,'when':when,'start':ds[0],'end':ds[-1],'place':place,'desc':desc,'img':img,'u':u})
    return sorted(E,key=lambda e:e['start'])
def galleries(page):
    G=[]
    for u,img,t,d in re.findall(r'<a class="fea-card" href="([^"]+)">.*?<img\s+src="([^"]+)".*?fea-title">(.*?)</div>\s*<div class="fea-date">(.*?)</div>',page,re.S):
        t=text(t);ds=dates(text(d))
        if allowed(u) and allowed(img) and ok(t,u):
            G.append({'t':t,'date':ds[0] if ds else None,'img':re.sub(r'_b\.jpg$','_z.jpg',img),'u':u})
    return G
def videos():
    x=get(f'https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL}');V=[]
    for e in re.findall(r'<entry>(.*?)</entry>',x,re.S):
        i=re.search(r'<yt:videoId>(.*?)<',e);t=re.search(r'<title>(.*?)</title>',e);p=re.search(r'<published>(.*?)<',e)
        if i and t and ok(t.group(1)):
            title=html.unescape(t.group(1));V.append({'id':i.group(1),'t':title,'date':p.group(1)[:10] if p else None,'live':'🔴' in title or 'LIVE' in title})
    return V[:12]
def streams():
    ids=list(dict.fromkeys(re.findall(r'youtube\.com/embed/([\w-]{11})',get(DARSHAN))));S=[]
    for i in ids[:4]:
        o=json.loads(get('https://www.youtube.com/oembed?format=json&url='+urllib.parse.quote(f'https://www.youtube.com/watch?v={i}')))
        if o.get('author_name')=='Kalupur Mandir' and ok(o.get('title')):S.append({'id':i,'t':o['title']})
    return S
def vadtal():
    """Today's shangar and shayan photos and the live stream that vadtalmandir.org itself embeds."""
    page=get(VADTAL);parts=re.split(r'<div id="(sampletab\d)"',page);tabs={parts[i]:parts[i+1] for i in range(1,len(parts),2)}
    d=re.search(r'id="selecteddate">\s*(\d\d)-(\d\d)-(\d{4})',page)
    def pics(b):
        out=[]
        for n in dict.fromkeys(re.findall(r'https://vadtalmandir\.s3\.ap-south-1\.amazonaws\.com/upload/dailydarshan/(\d+\.jpg)',b)):
            out.append({'img':f'https://vadtalmandir.s3.ap-south-1.amazonaws.com/upload/dailydarshan/{n}',
                        'thumb':f'https://vadtalmandir.s3.ap-south-1.amazonaws.com/upload/dailydarshan_thum/{n}'})
        return out
    live=list(dict.fromkeys(re.findall(r'youtube\.com/embed/([\w-]{11})',tabs.get('sampletab3','') or page)))[:2]
    v={'date':f'{d.group(3)}-{d.group(2)}-{d.group(1)}' if d else None,'live':live,
       'shangar':pics(tabs.get('sampletab1','')),'shayan':pics(tabs.get('sampletab2',''))}
    if not live and not v['shangar'] and not v['shayan']:return None
    return v
VT_DIR=os.path.join(os.path.dirname(OUT),'vt')     # small copies of the Vadtal darshan photos (vadtalmandir.org's own "thumbnails" are 2-3 MB each)
def small_vadtal(v):
    """Save a 360 px copy of each Vadtal photo and add its path as 'small' (relative to the site root); drop copies no longer listed.
    Needs Pillow; without it, or if a download fails, the page keeps using vadtalmandir.org's own picture."""
    if not isinstance(v,dict):return
    try:
        from PIL import Image
        import io
    except Exception as e:
        print('small copies skipped (no Pillow)',file=sys.stderr);return
    os.makedirs(VT_DIR,exist_ok=True);keep=set()
    for key in ('shangar','shayan'):
        for p in v.get(key) or []:
            n=os.path.basename(urllib.parse.urlparse(p['thumb']).path)
            if not re.fullmatch(r'\d+\.jpg',n):continue
            f=os.path.join(VT_DIR,n)
            try:
                if not os.path.exists(f):
                    with urllib.request.urlopen(urllib.request.Request(p['thumb'],headers=UA),timeout=60) as r:raw=r.read()
                    im=Image.open(io.BytesIO(raw));im.draft('RGB',(720,720));im=im.convert('RGB');im.thumbnail((360,360))
                    im.save(f,'JPEG',quality=78,progressive=True)
                p['small']='vachanamrut-concordance/data/vt/'+n;keep.add(n)
            except Exception as e:print('small copy failed',n,repr(e)[:120],file=sys.stderr)
    for n in os.listdir(VT_DIR):
        if n.endswith('.jpg') and n not in keep:os.remove(os.path.join(VT_DIR,n))
def main():
    try:old=json.load(open(OUT,encoding='utf-8'))
    except Exception:old={}
    new={};failed=[]
    def take(key,fn):
        try:
            v=fn()
            if not v:raise ValueError('empty')
            new[key]=v
        except Exception as e:
            failed.append(key);print('FAILED',key,repr(e)[:160],file=sys.stderr);new[key]=old.get(key,[] if key!='vadtal' else {})
    home={}
    def page():
        home['s']=home.get('s') or get(SITE+'/');return home['s']
    take('events',lambda:events(page()));take('galleries',lambda:galleries(page()));take('videos',videos);take('streams',streams);take('vadtal',vadtal)
    small_vadtal(new.get('vadtal'))
    print({k:len(v) for k,v in new.items()},'failed:',failed)
    if len(failed)==len(new):sys.exit('every source failed')
    if all(new[k]==old.get(k) for k in new):print('no change');return
    new['updated']=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
    json.dump(new,open(OUT,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
main()
