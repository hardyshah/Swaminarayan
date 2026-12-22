import json,re
b=json.load(open('/mnt/project-files/map/build/basemap.json'))
def simp(d,step=4):
    out=[]
    for sub in re.split(r'(?=M)',d):
        pts=re.findall(r'(-?[\d.]+),(-?[\d.]+)',sub)
        if len(pts)<12: continue
        pts=pts[::step]+[pts[-1]]
        out.append('M'+'L'.join(f'{float(x):.0f},{float(y):.0f}' for x,y in pts)+'Z')
    return ''.join(out)
c=dict(b['countries'])
o=dict(india=simp(b['india']),nepal=simp(c.get('Nepal','')),proj=b['proj'],
       gujarat=simp(dict(b['states']).get('Gujarat',''),3))
json.dump(o,open('/mnt/project-files/swaminarayanam-book/site/outline.json','w'))
print({k:len(v) if isinstance(v,str) else v for k,v in o.items()})
