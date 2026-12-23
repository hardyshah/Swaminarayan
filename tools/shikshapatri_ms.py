#!/usr/bin/env python3
"""Copies the Bodleian's handwritten Shikshapatri (MS. Ind. Inst. Sansk. 72) into shikshapatri-ms/.
Images: (c) Bodleian Libraries, University of Oxford, CC BY-NC 4.0. Needs ffmpeg with libwebp.
Pages already on disk are skipped, so it can be stopped and run again."""
import json,os,subprocess,sys,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
OBJ='1dfe50c9-dc45-4391-a011-b979dc251c6b'
MAN=f'https://iiif.bodleian.ox.ac.uk/iiif/manifest/{OBJ}.json'
OUT=sys.argv[1] if len(sys.argv)>1 else 'shikshapatri-ms'
def get(u):
    for n in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60) as r:return r.read()
        except Exception:
            if n==3:raise
            time.sleep(3*(n+1))
os.makedirs(OUT+'/p',exist_ok=True)
m=json.loads(get(MAN));P=[]
for c in m['sequences'][0]['canvases']:
    r=c['images'][0]['resource'];P.append([c['label'],r['service']['@id'].rsplit('/',1)[1],c['width'],c['height']])
def one(i):
    f=f'{OUT}/p/{i+1:03d}.webp'
    if os.path.exists(f):return
    b=get(f'https://iiif.bodleian.ox.ac.uk/iiif/image/{P[i][1]}/full/1000,/0/default.jpg')
    subprocess.run(['ffmpeg','-v','error','-y','-threads','1','-f','mjpeg','-i','-','-c:v','libwebp','-quality','62','-f','webp',f+'.part'],input=b,check=True)
    os.replace(f+'.part',f)
with ThreadPoolExecutor(6) as ex:
    for i,_ in enumerate(ex.map(one,range(len(P)))):
        if i%40==0:print(i,flush=True)
print(len(P),'pages')
