import numpy as np,glob,json
from PIL import Image
from scipy import ndimage as nd
def boxes_of(m,W,H,op):
    m=nd.binary_closing(m,np.ones((5,5)),iterations=2); m=nd.binary_opening(m,np.ones((op,op)))
    lab,n=nd.label(m);out=[]
    for s in nd.find_objects(lab):
        y0,y1=s[0].start,s[0].stop;x0,x1=s[1].start,s[1].stop
        if x1-x0>W*.16 and y1-y0>H*.06 and m[s].mean()>.45: out.append((x0,y0,x1,y1))
    return out
def div(a):
    q=(a//32).reshape(-1,3);k=q[:,0]*64+q[:,1]*8+q[:,2]
    c=np.sort(np.bincount(k,minlength=512))[::-1];cs=np.cumsum(c)/c.sum()
    return int(np.searchsorted(cs,.8))+1, c[0]/c.sum()
def iou(a,b):
    ix=max(0,min(a[2],b[2])-max(a[0],b[0]));iy=max(0,min(a[3],b[3])-max(a[1],b[1]));i=ix*iy
    return i/min((a[2]-a[0])*(a[3]-a[1]),(b[2]-b[0])*(b[3]-b[1]))
out={}
for f in sorted(glob.glob('/tmp/bk/r60/p-*.jpg')):
    p=int(f[-7:-4]); A=np.asarray(Image.open(f).convert('RGB')); im=A.astype(np.int16)
    H,W,_=im.shape; mx=im.max(2);mn=im.min(2);sat=mx-mn
    clip=lambda m:(m.__setitem__((slice(0,int(H*.17)),),0),m.__setitem__((slice(int(H*.93),None),),0),m.__setitem__((slice(None),slice(0,int(W*.28))),0),m)[-1]
    m1=clip(((sat>50)&(mx<245))|((mx<200)&(sat>25)))
    m2=clip(~((mn>205)|((mx<120)&(sat<35))))
    cand=[]
    for bx in boxes_of(m2,W,H,17)+boxes_of(m1,W,H,11):
        n80,top=div(A[bx[1]:bx[3],bx[0]:bx[2]])
        if n80>=8 and top<.45: cand.append(bx)
    cand.sort(key=lambda b:-(b[2]-b[0])*(b[3]-b[1]))
    keep=[]
    for b in cand:
        if all(iou(b,k)<.5 for k in keep): keep.append(b)
    keep.sort(key=lambda b:b[1])
    out[p]=[[round(x0/W,4),round(y0/H,4),round(x1/W,4),round(y1/H,4)] for x0,y0,x1,y1 in keep]
json.dump(out,open('/tmp/bk/boxes.json','w'))
c=[len(v) for v in out.values()];print(sum(c),np.bincount(c))
