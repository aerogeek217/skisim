"""Ground, treetops and photos for a Swiss resort, from swisstopo's open data (swissALTI3D, swissSURFACE3D, SWISSIMAGE).
Writes the same files that look.py makes for the American ones. Run fetch.py first for the lifts, runs and far-off hills.   python3 tools/swiss.py zermatt [part/parts | join]"""
import os,sys,json,io,re,time,math,urllib.request
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import tifffile
from scipy import ndimage as nd
from pyproj import Transformer
from resort import C,RAW,WORK
O=C['origin'];TL=C['treeline'];UA={'User-Agent':'terrain-builder/1.0'};API='https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.'
def read(u,rng=None,tries=5):
    for i in range(tries):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers={**UA,**({'Range':'bytes=%d-%d'%rng} if rng else {})}),timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code==404:return None
            err=e
        except Exception as e:err=e
        time.sleep(1.5*(i+1))
    raise err
def listing(kind,box):   # newest file for every square kilometre
    p=RAW+kind+'.json'
    if os.path.exists(p):return json.load(open(p))
    t=Transformer.from_crs(2056,4326,always_xy=True);q=[t.transform(O[0]+box[i],O[1]+box[j]) for i in(0,2) for j in(1,3)];u=API+kind+'/items?limit=100&bbox=%f,%f,%f,%f'%(min(a for a,b in q),min(b for a,b in q),max(a for a,b in q),max(b for a,b in q));out={}
    while u:
        d=json.loads(read(u))
        for f in d['features']:
            m=re.search(r'_(\d{4})_(\d{4})-(\d{4})',f['id']);k=m[2]+'-'+m[3]
            if k not in out or m[1]>out[k][0]:out[k]=(m[1],[a['href'] for a in f['assets'].values() if a['href'].endswith('.tif')])
        u=next((l['href'] for l in d['links'] if l['rel']=='next'),None)
    json.dump(out,open(p,'w'));print(kind,len(out),'squares');return out
class Far(io.RawIOBase):   # reads just the pieces of a remote file that are asked for
    B=1<<18
    def __init__(s,u):s.u=u;s.p=0;s.c={};s.n=int(urllib.request.urlopen(urllib.request.Request(u,headers=UA,method='HEAD'),timeout=60).headers['Content-Length'])
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def read(s,n=-1):
        n=s.n-s.p if n<0 else min(n,s.n-s.p);o=b''
        while n>0:
            k=s.p//s.B
            if k not in s.c:s.c[k]=read(s.u,(k*s.B,min(s.n,(k+1)*s.B)-1))
            q=s.c[k][s.p-k*s.B:][:n];o+=q;s.p+=len(q);n-=len(q)
        return o
def ground(k,v):
    p=RAW+'g_'+k+'.npy'
    if not os.path.exists(p):np.save(p,tifffile.imread(io.BytesIO(read(next(u for u in v[1] if '_2_2056' in u)))).astype('f4'))
def tops(k,v,lev):   # height of the treetops, at 2 or 4 metres
    p=RAW+'s%d_%s.npy'%(lev,k)
    if os.path.exists(p) or not os.path.exists(RAW+'g_'+k+'.npy'):return
    g=np.load(RAW+'g_'+k+'.npy');g=g[g>0]
    if not len(g) or g.min()>TL+60:return
    with tifffile.TiffFile(Far(next(u for u in v[1] if '_0.5_2056' in u))) as t:
        L=t.series[0].levels;w=1000//lev;l=min(L,key=lambda l:(abs(math.log(l.shape[0]/w))));a=l.asarray().astype('f4');np.save(p,a)
if __name__=='__main__':
    part=sys.argv[2] if len(sys.argv)>2 else '0/1';mb=C['mid']['box'];nb=C['near']['box'];G=listing('swissalti3d',mb);S=listing('swisssurface3d-raster',mb)
    if part!='join':
        a,b=map(int,part.split('/'));ks=sorted(G)[a::b]
        def one(k):
            ground(k,G[k]);x,y=[int(v)*1000 for v in k.split('-')];inn=nb[0]-1000<x-O[0]<nb[2] and nb[1]-1000<y-O[1]<nb[3]
            if k in S:tops(k,S[k],2 if inn else 4)
        t0=time.time()
        with ThreadPoolExecutor(6) as e:
            for f in [e.submit(one,k) for k in ks if not os.path.exists(RAW+'done_'+k)]:
                if time.time()-t0>100:break
                try:f.result()
                except Exception as x:print('retry later',repr(x)[:120])
            for f in ():pass
            if time.time()-t0>100:e.shutdown(wait=False,cancel_futures=True)
        print(part,sum(os.path.exists(RAW+'g_'+k+'.npy') for k in G),'of',len(G));os._exit(0)
    # photos
    for n,bx,w,h in(('near',nb,2560,3072),('mid',mb,1536,1536)):
        p=RAW+n+'photo.jpg'
        if not os.path.exists(p):open(p,'wb').write(read('https://wms.geo.admin.ch/?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=ch.swisstopo.swissimage&CRS=EPSG:2056&BBOX=%d,%d,%d,%d&WIDTH=%d&HEIGHT=%d&FORMAT=image/jpeg&STYLES='%(O[0]+bx[0],O[1]+bx[1],O[0]+bx[2],O[1]+bx[3],w,h)))
    # Italy's side of the border: public terrarium tiles
    def terr(bx,res,z=13):
        w,h=round((bx[2]-bx[0])/res),round((bx[3]-bx[1])/res);X,Y=np.meshgrid(O[0]+bx[0]+(np.arange(w)+.5)*res,O[1]+bx[3]-(np.arange(h)+.5)*res);lon,lat=Transformer.from_crs(2056,4326,always_xy=True).transform(X,Y);n=2**z*256;tx=(lon+180)/360*n;ty=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n;ax,ay,bx_,by=int(tx.min()//256),int(ty.min()//256),int(tx.max()//256),int(ty.max()//256);big=np.zeros(((by-ay+1)*256,(bx_-ax+1)*256),'f4')
        def g(t):
            p=RAW+'t%d_%d_%d.png'%(z,*t)
            if not os.path.exists(p):open(p,'wb').write(read('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png'%(z,*t)))
            a=np.asarray(Image.open(p).convert('RGB')).astype('f4');big[(t[1]-ay)*256:(t[1]-ay+1)*256,(t[0]-ax)*256:(t[0]-ax+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
        with ThreadPoolExecutor(8) as e:list(e.map(g,[(x,y) for x in range(ax,bx_+1) for y in range(ay,by+1)]))
        return nd.gaussian_filter(nd.map_coordinates(big,[ty-ay*256-.5,tx-ax*256-.5],order=3),12/res)
    def build(bx,res):   # average the 2 m squares down to this grid
        f=max(1,round(res/2));w,h=round((bx[2]-bx[0])/2),round((bx[3]-bx[1])/2);H=np.zeros((h,w),'f4');K=np.zeros((h,w),'f4');X0,Y1=O[0]+bx[0],O[1]+bx[3]
        for k in G:
            p=RAW+'g_'+k+'.npy'
            if not os.path.exists(p):continue
            a=np.load(p);x,y=[int(v)*1000 for v in k.split('-')];c,r=round((x-X0)/2),round((Y1-(y+1000))/2)
            def paste(D,a):
                c0,r0=max(0,c),max(0,r);c1,r1=min(w,c+500),min(h,r+500)
                if c1>c0 and r1>r0:D[r0:r1,c0:c1]=a[r0-r:r1-r,c0-c:c1-c]
            paste(H,a)
            for lev in(2,4):
                q=RAW+'s%d_%s.npy'%(lev,k)
                if os.path.exists(q):
                    s=np.load(q);s=np.asarray(Image.fromarray(s).resize((500,500),Image.BILINEAR)) if s.shape!=(500,500) else s;paste(K,np.where((a>0)&(s>0),np.clip(s-a,0,60),0));break
        m=lambda a:a[:h//f*f,:w//f*f].reshape(h//f,f,w//f,f).mean((1,3))
        ok=m((H>0).astype('f4'))>.999;Hn=m(H);T=m(((K>2.6)&(K<45)).astype('f4'));t=terr(bx,res)
        # carry the height difference along the border across, so there's no step
        d=np.where(ok,Hn-t,0);i=nd.distance_transform_edt(~ok,return_indices=True);off=nd.gaussian_filter(d[tuple(i[1])],120/res)*np.exp(-i[0]*res/900);e=np.clip(i[0]*res/60,0,1);near=d[tuple(i[1])]
        return np.where(ok,Hn,t+off*e+near*(1-e)),T,ok
    # a glacier that melted between the two surveys looks like treetops too, so check that the photo is dark or green there
    def green(t,photo):
        im=np.asarray(Image.open(RAW+photo).convert('RGB').resize(t.shape[::-1],Image.LANCZOS)).astype('f4');r,g,b=[nd.uniform_filter(im[...,k],3) for k in range(3)];return t*np.clip((118-(r+g+b)/3)/22,0,1)*np.clip((g-b+2)/8,0,1)*np.clip((g-r+8)/8,0,1)
    n,t,ok=build(nb,C['near']['res']);print('near',n.shape,n.min(),n.max(),'swiss',ok.mean().round(3),'woods',t.mean().round(3));t=green(t,'nearphoto.jpg');print('green',t.mean().round(3));np.save(WORK+'near.npy',n.astype('f4'));np.save(WORK+'trees.npy',t.astype('f4'))
    m,t2,ok2=build(mb,12);print('mid',m.shape,m.min(),m.max(),ok2.mean().round(3));np.save(WORK+'mid.npy',m.astype('f4'));t2=green(t2,'midphoto.jpg');np.save(WORK+'midtrees.npy',t2.astype('f4'))
    gy,gx=np.gradient(m,12);Image.fromarray((np.clip(.5+.5*(-gx*.6+gy*.5+.4)/np.sqrt(1+gx*gx+gy*gy),0,1)*255).astype('u1')).save(WORK+'midhill.jpg');gy,gx=np.gradient(n,C['near']['res']);h=(np.clip(.5+.5*(-gx*.6+gy*.5+.4)/np.sqrt(1+gx*gx+gy*gy),0,1)*255);Image.fromarray(np.dstack([h*(1-t*.6),h,h*(1-t*.6)]).astype('u1')[::2,::2]).save(WORK+'hill.jpg')
