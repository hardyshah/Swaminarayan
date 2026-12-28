#!/usr/bin/env python3
"""Small album covers for audio.html.
BhaktiSound's covers are the original pictures (often 1-2 MB each); the album grid only needs a tile.
This saves a 240 px copy of each cover in data/audio/covers/<id>.jpg and writes its path into the album as 'th'
in data/audio/bhaktisound.json. audio.html shows 'th' in the grid and keeps 'img' for the phone's lock-screen artwork.
Run after tools/audio_build.py (the Audio catalogue workflow does). Needs Pillow. Covers already made are kept."""
import io,json,os,re,sys,urllib.request
from PIL import Image
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
J=os.path.join(ROOT,'data','audio','bhaktisound.json');D=os.path.join(ROOT,'data','audio','covers')
UA={'User-Agent':'Mozilla/5.0 (compatible; site-cover-thumbnails)'}
d=json.load(open(J,encoding='utf-8'));os.makedirs(D,exist_ok=True);keep=set();made=fail=0
for a in d['albums']:
    u=a.get('img') or ''
    if not u.startswith('https://www.swaminarayan.faith/'):a.pop('th',None);continue
    n=f"{int(a['id'])}.jpg";f=os.path.join(D,n)
    try:
        if not os.path.exists(f):
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60) as r:raw=r.read()
            im=Image.open(io.BytesIO(raw));im.draft('RGB',(480,480));im=im.convert('RGB');im.thumbnail((240,240))
            im.save(f,'JPEG',quality=78,progressive=True);made+=1
        a['th']='data/audio/covers/'+n;keep.add(n)
    except Exception as e:
        fail+=1;a.pop('th',None);print('cover failed',a['id'],repr(e)[:120],file=sys.stderr)
for n in os.listdir(D):
    if n.endswith('.jpg') and n not in keep:os.remove(os.path.join(D,n))
json.dump(d,open(J,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(f'covers: {len(keep)} listed, {made} new, {fail} failed')
