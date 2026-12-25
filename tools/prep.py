"""Turn raw open data into the compact mountain package the simulator loads.
World axes: x = metres east of the origin, y = metres north. (The simulator uses z = -y.)
Row 0 of every grid is the NORTH edge."""
import numpy as np,json,os,re,sys,zlib,struct,math
from PIL import Image,ImageDraw
from scipy import ndimage as nd
sys.path.insert(0,os.path.dirname(__file__))
from resort import C,RAW,WORK
from osm import load
from pyproj import Transformer
O=C['origin'];GP=C['grooming']
X0,Y0,X1,Y1=C['near']['box'];RES=C['near']['res'];K=3/RES   # K: the brush sizes below were chosen on a 3 m grid
H=np.load(WORK+'near.npy').astype('f4');M=np.load(WORK+'mid.npy').astype('f4');SWISS=C.get('source')=='swiss';IM=None if SWISS else np.load(WORK+'naip.npy').astype('f4')
h,w=H.shape;print('near grid',w,h)
px=lambda p:((p[0]-X0)/RES-.5,(Y1-p[1])/RES-.5)          # world -> near pixel
N,NT,W,R=load()
pts=lambda ns:[N[n] for n in ns if n in N]
def draw(items,scale=1,W_=w,H_=h):
    """items: (points,width_m or None for polygon)"""
    s=2;im=Image.new('L',(W_*s,H_*s));d=ImageDraw.Draw(im)
    for p,wd in items:
        q=[((a+.5)*s/scale,(b+.5)*s/scale) for a,b in map(px,p)]
        if wd is None:
            if len(q)>2:d.polygon(q,fill=255)
        else:
            d.line(q,fill=255,width=max(1,round(wd/RES*s/scale)),joint='curve')
            r=wd/RES*s/scale/2
            for a,b in(q[0],q[-1]):d.ellipse([a-r,b-r,a+r,b+r],fill=255)
    return np.asarray(im.resize((W_,H_),Image.BOX)).astype('f4')/255
inbox=lambda p,m=0:X0+m<p[0]<X1-m and Y0+m<p[1]<Y1-m
# ---------- vectors ----------
el=lambda p:float(nd.map_coordinates(H,[[px(p)[1]],[px(p)[0]]],order=1,mode='nearest')[0])
runs=[];parks=[];NEW=C.get('rename',{})
for i,(ns,t) in W.items():
    pt=t.get('piste:type')
    if pt not in('downhill','snow_park'):continue
    p=[q for q in pts(ns)]
    if len(p)<2 or not all(inbox(q,20) for q in p) or np.mean([q[0] for q in p])<C['exclude_west_of']:continue
    closed=ns[0]==ns[-1]
    if not closed and el(p[0])<el(p[-1]):p=p[::-1]
    (parks if pt=='snow_park' else runs).append(dict(id=i,name=NEW.get(t.get('piste:name') or t.get('name'),t.get('piste:name') or t.get('name')),diff=t.get('piste:difficulty','intermediate'),groom=t.get('piste:grooming'),area=closed,glade=t.get('gladed')=='yes',pts=p))
for n,q in C.get('parks',{}).items():
    r=max((r for r in runs if r['name']==q[0] and not r['area']),key=lambda r:len(r['pts']));parks.append({**r,'name':n,'id':r['id']+'p'})
DN={'novice':0,'easy':0,'intermediate':1,'advanced':2,'expert':3,'extreme':4,'freeride':3}
lifts=[];BIG=('chair_lift','gondola','mixed_lift','cable_car')
for i,(ns,t) in W.items():
    a=t.get('aerialway')
    if a not in('chair_lift','gondola','mixed_lift','cable_car','t-bar','platter','magic_carpet') or t.get('name') in C['exclude_lifts']:continue
    p=pts(ns)
    if not all(inbox(q,5) for q in p):continue
    if el(p[0])>el(p[-1]):p=p[::-1];ns=ns[::-1]
    pyl=[1 if NT.get(n,{}).get('aerialway')=='pylon' else 0 for n in ns if n in N]
    det=t.get('aerialway:detachable')
    n=t.get('name') or 'Magic Carpet';n=NEW.get(n,n);seats=int(re.match(r'\d*',t.get('aerialway:occupancy') or '')[0] or(4 if a=='chair_lift' else 1))
    fast=(det=='yes') or a in('gondola','mixed_lift','cable_car') or bool(re.search('uper|High Speed|Express',t.get('name') or '')) or NEW.get(t.get('name'),t.get('name')) in C.get('fast',[])
    lifts.append(dict(name=n,type='chair_lift' if a=='mixed_lift' else a,seats=seats,fast=bool(fast),pts=p,pyl=pyl))
# the resort shows SuperConnect as one lift in two sections
print(len(runs),'runs',len(lifts),'lifts',len(parks),'parks');[print('  ',l['type'],l['name'],l['seats'],l['fast'],[round(v) for v in l['pts'][0]],[round(v) for v in l['pts'][-1]],round(el(l['pts'][-1])-el(l['pts'][0])),'m up',sum(l['pyl']),'towers') for l in lifts]
bl=[]
for i,(ns,t) in W.items():
    if 'building' not in t or len(ns)<4:continue
    p=pts(ns)[:-1]
    if len(p)<3 or not all(inbox(q,8) for q in p):continue
    a=abs(sum(p[k][0]*p[k-1][1]-p[k-1][0]*p[k][1] for k in range(len(p))))/2
    if a<14:continue
    lv=t.get('building:levels');ht=t.get('height')
    try:hh=float(ht.split()[0]) if ht else (float(lv)*3.1+1 if lv else 0)
    except Exception:hh=0
    k=t['building']
    if not hh:hh=5.2 if a<110 else 6.8 if a<320 else 9.2 if a<900 else 13.5 if a<2500 else 17
    if k in('roof','shed','garage'):hh=min(hh,4)
    if k in('hotel','apartments') and not lv and a>500:hh=max(hh,14)
    bl.append(dict(p=p,h=hh,k=k,name=t.get('name'),a=a))
print(len(bl),'buildings')
RW={'trunk':11,'secondary':9,'tertiary':8,'residential':7,'unclassified':7,'service':5,'trunk_link':7,'tertiary_link':7,'pedestrian':5}
roads=[(pts(ns),RW[t['highway']],t) for ns,t in W.values() if t.get('highway') in RW and len(pts(ns))>1]
# ---------- masks ----------
run_lines=[r for r in runs if not r['area']];run_areas=[r for r in runs if r['area']]
# No resort grooms everything. Each night the snowcats do the easy runs and a few of the steep ones; some get only one side done, and the rest is left to the skiers and the weather.
#   g groomed, h half groomed, b bumps, c chopped up by everyone who's been through, p powder
def slope(a,res):
    gy,gx=np.gradient(a,res);return np.degrees(np.arctan(np.hypot(gx,gy)))
STEEP=slope(nd.gaussian_filter(H,3*K),RES)
def state(r):
    d=DN[r['diff']];n=r['name']
    if r['glade']:return'p'
    if r['groom']=='mogul':return'b'
    if r['area']:return'g' if r['groom']=='classic' or d==0 else'p'
    if n in GP['half']:return'h'
    if n in GP['groomed'] or r['groom']=='classic':return'g'
    if d<=1 and r['groom']!='backcountry' and n not in GP['natural']:return'g'
    q=[px(p) for p in r['pts']];high=np.mean([el(p) for p in r['pts']])>C['alpine']
    if d>=3 and(high or r['groom']=='backcountry' or d>3):return'p'
    s=np.median(nd.map_coordinates(STEEP,[[b for a,b in q],[a for a,b in q]],order=1,mode='nearest'))
    return'p' if high else'b' if d>=2 and s>14 else'c'
for r in runs:r['snow']=state(r)
from collections import Counter
print('snow',Counter((DN[r['diff']],r['snow']) for r in runs))
groomed=lambda r:r['snow']=='g'
def shift(p,d):
    p=np.array(p,'f8');t=np.gradient(p,axis=0);t/=np.hypot(*t.T)[:,None]+1e-9;return(p+np.c_[-t[:,1],t[:,0]]*d).tolist()
side=lambda r:1 if zlib.crc32((r['name'] or r['id']).encode())&1 else -1
core=draw([(r['pts'],13 if DN[r['diff']]<3 else 8) for r in run_lines])
ends=[l['pts'][k] for l in lifts for k in(0,-1) if l['type'] in BIG+('t-bar',)]
half=[r for r in run_lines if r['snow']=='h'];lines=lambda s,w:[(r['pts'],w) for r in run_lines if r['snow'] in s];areas=lambda s:[(r['pts'],None) for r in run_areas if r['snow'] in s]
groom_w=draw(lines('g',36)+areas('g')+[(shift(r['pts'],13*side(r)),24) for r in half]+[([p,p],80) for p in ends])
mog_w=draw(lines('b',54)+areas('b')+[(shift(r['pts'],-16*side(r)),30) for r in half])
rough=np.maximum.reduce([draw(lines('c',56)),draw(lines('b',64))*.9,draw([(r['pts'],64) for r in half])*.8,draw(lines('p',30))*.45,draw(lines('g',70))*.5,draw(areas('p'))*.16])
liftm=draw([(l['pts'],15 if l['type'] in BIG else 7) for l in lifts])
stat=draw([([l['pts'][k],l['pts'][k]],46 if l['type'] in BIG else 14) for l in lifts for k in(0,-1)])
bldm=draw([(b['p'],None) for b in bl]);bldb=np.clip(nd.uniform_filter(bldm,3)*3,0,1)
road=draw([(p,wd) for p,wd,t in roads])
parking=draw([(pts(ns),None) for ns,t in W.values() if t.get('amenity')=='parking' and t.get('building') is None and len(ns)>3])
road=np.clip(road+parking*.8,0,1)
water=draw([(pts(ns),None) for ns,t in W.values() if t.get('natural')=='water' and len(ns)>3])
# trees from the aerial photo (2 m pixels): dark and green in near-infrared
def trees(im,k=5):
    r,g,b,n=[im[...,k] for k in range(4)];br=(r+g+b)/3;nd_=(n-r)/(n+r+1)
    if C.get('woods')=='leafy':   # hardwoods in summer: brighter than spruce, so go by the average over a few metres

        return np.clip((97-nd.uniform_filter(br,k))/9,0,1)*np.clip((nd.uniform_filter(nd_,k)-.18)/.1,0,1)*(.82+.18*np.clip((112-br)/30,0,1))
    return np.clip((84-br)/26,0,1)*np.clip((nd_-.02)/.12,0,1)
T3=np.load(WORK+'trees.npy') if SWISS else np.asarray(Image.fromarray(trees(IM).astype('f4')).resize((w,h),Image.BOX))   # Switzerland has a proper scan of the treetops
dens=nd.gaussian_filter(T3,1.2*K);dens=np.clip((dens-.16)/.62,0,1)
elev=H
dens*=np.clip((C['treeline']-elev)/60,0,1)
glade=draw([(r['pts'],None) for r in run_areas if r['glade']]);dens*=1-.5*glade   # thinned out so you can ski through
clear=np.clip(core+liftm+stat+bldb+road+water,0,1);dens*=(1-clear)
# ---------- winter ground ----------
b1=nd.gaussian_filter(H,1.1*K);b4=nd.gaussian_filter(H,4*K)
S=b1+np.clip(b4-b1,0,2.2)*.75                       # snow fills hollows
# wind from the west: shelter behind ridges collects drifts, exposed ground is scoured
up=np.full_like(H,-90.)
for k in range(2,44,3):
    sh=np.empty_like(H);sh[:,k:]=b1[:,:-k];sh[:,:k]=b1[:,:1]
    up=np.maximum(up,np.degrees(np.arctan((sh-b1)/(k*RES))))
shelter=np.clip((up-4)/26,0,1);scour=np.clip((-up-2)/16,0,1)
alpine=np.clip((elev-C['alpine'])/140,0,1)
drift=nd.gaussian_filter(shelter,2.5)*alpine*2.6
S=S+drift
gm=np.clip(groom_w*(1-np.clip(dens*1.8,0,1)),0,1);gm=nd.gaussian_filter(gm,1.0*K);gm=np.clip(gm*1.3,0,1)
sm=nd.gaussian_filter(S,3.2*K);S=S*(1-gm*.9)+sm*gm*.9    # groomed runs are smooth
sm2=nd.gaussian_filter(S,5*K);st=np.clip(nd.gaussian_filter(np.maximum(stat,bldb*.6),2*K),0,1);S=S*(1-st)+sm2*st
sl=slope(nd.gaussian_filter(H,1.6*K),RES)
curv=nd.gaussian_filter(H,1.2*K)-nd.gaussian_filter(H,5*K)
rng=np.random.default_rng(8)
def fbm(shape,scales,seed):
    g=np.random.default_rng(seed);o=np.zeros(shape,'f4');amp=1
    for s in scales:
        k=g.standard_normal((shape[0]//s+3,shape[1]//s+3)).astype('f4');o+=amp*nd.zoom(k,s,order=1)[:shape[0],:shape[1]];amp*=.6
    return o/o.std()
nz=fbm(H.shape,[24,9,4],1)
rock=np.clip((sl-39+nz*3.5+np.clip(curv,-1,2)*3-drift*1.5)/9,0,1)
rock=np.maximum(rock,np.clip(scour*alpine*1.25-.42+nz*.16+np.clip(curv,0,1.5)*.25,0,1)*.8)
rock*=(1-gm)*(1-np.clip(core*1.2,0,1)*.7)*(1-dens*.6)*(1-st)
sb=slope(nd.gaussian_filter(H,4*K),RES)
mog=np.clip(mog_w*(1-np.clip(dens*1.8,0,1))*(1-gm),0,1)*np.clip((sb-9)/5,0,1)*np.clip((39-sb)/6,0,1)*np.clip((C['alpine']+80-elev)/70,0,1)*np.clip(1.15+nz*.22,0,1)*(1-st)
mog=nd.gaussian_filter(mog,1.5*K)
chop=np.clip(rough*(1-gm)*(1-np.clip(dens*1.5,0,1))*np.clip(.95+nz*.3,.2,1)*(1-st*.5),0,1);chop=nd.gaussian_filter(chop,1.3*K)
wind=np.clip(alpine*(.35+.65*scour)+(1-shelter)*alpine*.3,0,1)*(1-gm)
# ---------- corduroy: signed distance from the nearest groomed run's centreline ----------
gl=[r['pts'] for r in run_lines if r['snow'] in'gh'];SP=[];TG=[]
for p in gl:
    p=np.array(p);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if d[-1]<20:continue
    s=np.arange(0,d[-1],3.);q=np.c_[np.interp(s,d,p[:,0]),np.interp(s,d,p[:,1])]
    q=nd.gaussian_filter1d(q,4,axis=0,mode='nearest');t=np.gradient(q,axis=0);t/=np.hypot(*t.T)[:,None]+1e-9
    SP.append(q);TG.append(t)
SP=np.concatenate(SP);TG=np.concatenate(TG)
from scipy.spatial import cKDTree
hw,hh_=w//2,h//2
gxs=X0+(np.arange(hw)+.5)*RES*2;gys=Y1-(np.arange(hh_)+.5)*RES*2
GX,GY=np.meshgrid(gxs,gys);di,ix=cKDTree(SP).query(np.c_[GX.ravel(),GY.ravel()])
dx=GX.ravel()-SP[ix,0];dy=GY.ravel()-SP[ix,1];sd=(TG[ix,0]*dy-TG[ix,1]*dx).reshape(hh_,hw)
near6=lambda a:a.reshape(hh_,2,hw,2).mean((1,3))
sd=np.where(near6(gm)>.02,np.clip(sd,-300,300),0)
# ---------- sky visibility ----------
def skyvis(a,res,dirs=16,steps=(1,2,3,5,8,13,21,34,55,80)):
    o=np.zeros_like(a)
    for k in range(dirs):
        an=2*math.pi*k/dirs;m=np.zeros_like(a)
        for s in steps:
            dx,dy=round(math.cos(an)*s),round(math.sin(an)*s);d=math.hypot(dx,dy)*res
            b=np.roll(a,(-dy,-dx),(0,1));m=np.maximum(m,(b-a)/d)
        o+=1-np.sin(np.arctan(m))**1
    return o/dirs
Sn=near6(S);skn=np.clip(skyvis(Sn,RES*2),0,1)
# ---------- mid and far ----------
Mm=nd.gaussian_filter(M,.6);sm_=slope(Mm,12)
mb=C['mid']['box']
def far():
    F=C['far'];n=2**F['zoom'];HALF=F['half'];res=F['res'];nn=int(2*HALF/res)
    t=Transformer.from_crs(C['epsg'],4326,always_xy=True)
    xs=-HALF+(np.arange(nn)+.5)*res;GX,GY=np.meshgrid(xs+O[0],-xs+O[1])
    lon,lat=t.transform(GX,GY);tx=(lon+180)/360*n*256;ty=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n*256
    ax,ay=int(tx.min()//256),int(ty.min()//256);bx,by=int(tx.max()//256),int(ty.max()//256)
    big=np.zeros(((by-ay+1)*256,(bx-ax+1)*256),'f4')
    for x in range(ax,bx+1):
        for y in range(ay,by+1):
            a=np.asarray(Image.open(f'{RAW}far_{x}_{y}.png').convert('RGB')).astype('f4');big[(y-ay)*256:(y-ay+1)*256,(x-ax)*256:(x-ax+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    return nd.map_coordinates(big,[ty-ay*256-.5,tx-ax*256-.5],order=1)
F=far();print('far',F.shape,F.min(),F.max())
def ruletrees(a,res,seed):
    s=slope(a,res);z=fbm(a.shape,[32,12,5],seed);n=nd.gaussian_filter(a,2);gy,gx=np.gradient(n,res)
    north=np.clip(gy*2.2,-1,1)                                   # row 0 north: ground rising to the south faces north
    if C['treeline']>8000:return np.clip(.5+z*.5,0,1)*np.clip((44-s)/8,0,1)
    d=np.clip((C['treeline']-95+z*28-a)/70,0,1)*np.clip((a-C.get('woods_from',2700)+north*180+z*70)/160,0,1)*np.clip((44-s)/8,0,1)
    d*=np.clip(.9+z*.35,0,1)*np.clip((s-1.2)/2.5,0,1);return np.clip(d,0,1)
MT=ruletrees(Mm,12,3);FT=ruletrees(F,C['far']['res'],4)
t=np.load(WORK+'midtrees.npy') if SWISS else trees(np.array(Image.open(RAW+'naipmid.tif')).astype('f4'),1);t=np.clip((nd.gaussian_filter(t,.6)-.1)/.5,0,1)
MT=t*np.clip((C['treeline']+10-Mm)/60,0,1)
if C.get('far_trees')=='nlcd':   # the national land cover map: which squares are woods?
    a=np.asarray(Image.open(RAW+'nlcd.png').convert('RGB')).astype('i4');FT=np.zeros(a.shape[:2],'f4');KEY=[((104,171,95),.88),((28,95,44),1),((181,197,143),.95),((184,217,235),.75),((222,197,197),.18),((204,184,121),.35)]
    for c,v in KEY:FT[np.abs(a-np.array(c)).sum(-1)<14]=v
    if FT.shape!=F.shape:FT=np.asarray(Image.fromarray(FT).resize(F.shape[::-1],Image.BILINEAR))
MSK=np.clip(skyvis(nd.zoom(Mm,.5,order=1),24,steps=(1,2,3,5,8,13,21,34,55)),0,1)
FSK=np.clip(skyvis(nd.zoom(F,.5,order=1),128,steps=(1,2,3,5,8,13,21)),0,1)
MR=np.clip((sm_-41+fbm(M.shape,[16,6,3],7)*4)/9,0,1);sF=slope(F,64);FR=np.clip((sF-35+fbm(F.shape,[12,5,2],9)*4)/10,0,1)
# agree with the near grid where they overlap
# ---------- write ----------
PKG=f"data/pkg/{C['id']}.mtn";os.makedirs('data/pkg',exist_ok=True);blobs=[];off=0;meta={}
def put(name,a,kind,**k):
    global off
    a=np.asarray(a)
    if kind=='u16':
        lo=float(a.min());st=k.pop('step');q=np.round((a-lo)/st).astype('i4');assert q.max()<65536,(name,q.max())
        d=q.copy();d[1:,1:]=q[1:,1:]-q[1:,:-1]-q[:-1,1:]+q[:-1,:-1];d[0,1:]=q[0,1:]-q[0,:-1];d[1:,0]=q[1:,0]-q[:-1,0]
        d=(d+32768)%65536-32768;d=((d<<1)^(d>>31)).astype('u4').astype('u2')   # wrapped to 16 bits, small numbers first
        raw=(d>>8).astype('u1').tobytes()+(d&255).astype('u1').tobytes();k.update(lo=lo,step=st)
    else:
        q=np.clip(np.round(a*255),0,255).astype('i2')
        if k.pop('quant',0):q=(q//8)*8
        d=q.copy();d[:,1:]=q[:,1:]-q[:,:-1];raw=(d&255).astype('u1').tobytes()
    c=zlib.compress(raw,9);blobs.append(c);meta[name]=dict(off=off,len=len(c),w=a.shape[1],h=a.shape[0],kind=kind,**k);off+=len(c);print('%-8s %s %7d KB'%(name,a.shape,len(c)//1024))
put('near',S,'u16',step=C['near'].get('step',.03));put('mid',Mm,'u16',step=.25);put('far',F,'u16',step=.5)
put('sd',sd,'u16',step=.02)
put('dens',near6(dens),'u8');put('groom',near6(gm),'u8');put('mogul',near6(mog),'u8');put('chop',near6(chop),'u8',quant=1);put('rock',rock[::1,::1].reshape(hh_,2,hw,2).mean((1,3)),'u8')
put('wind',near6(wind),'u8',quant=1);put('road',road,'u8',quant=1);put('sky',skn,'u8',quant=1)
put('mtree',MT,'u8',quant=1);put('msky',MSK,'u8',quant=1);put('mrock',MR,'u8',quant=1)
put('ftree',FT,'u8',quant=1);put('fsky',FSK,'u8',quant=1);put('frock',FR,'u8',quant=1)
rd=lambda p:[round(v*10) for q in p for v in q]
def simp(p,tol):
    p=np.array(p)
    if len(p)<3:return p.tolist()
    a,b=p[0],p[-1];d=b-a;L=np.hypot(*d)
    e=np.abs((p[:,0]-a[0])*d[1]-(p[:,1]-a[1])*d[0])/L if L>1e-6 else np.hypot(*(p-a).T)
    k=int(e.argmax())
    if e[k]<tol:return[a.tolist(),b.tolist()]
    return simp(p[:k+1],tol)[:-1]+simp(p[k:],tol)
peaks=[dict(name=t['name'],p=[round(v) for v in N[i]],e=float(t['ele'])) for i,t in NT.items() if t.get('natural')=='peak' and 'name' in t and 'ele' in t and i in N]
hdr=dict(id=C['id'],name=C['name'],origin=O,lat=C['lat'],lon=C['lon'],tz=C['tz'],trees=C['treeline'],alpine=C['alpine'],near=C['near'],mid=C['mid'],far=C['far'],grids=meta,peaks=peaks,
 lifts=[dict(n=l['name'],t=l['type'],s=l['seats'],f=int(l['fast']),p=rd(l['pts']),y=l['pyl']) for l in lifts],
 runs=[dict(n=r['name'],d=DN[r['diff']],s=r['snow'],a=int(r['area']),p=rd(simp(r['pts'],.8))) for r in runs],
 parks=[dict(n=r['name'],p=rd(r['pts'])) for r in parks],
 roads=[dict(w=wd,t=1 if t['highway'] in('trunk','secondary','tertiary') else 0,p=rd(simp(p,1.5))) for p,wd,t in roads if any(inbox(q) for q in p)],
 bld=[dict(h=round(b['h'],1),k=b['k'],n=b['name'],p=rd(simp(b['p'],.5) if len(b['p'])>6 else b['p'])) for b in bl])
for b in hdr['bld']:
    if not b['n']:del b['n']
    if b['k']=='yes':del b['k']
hj=zlib.compress(json.dumps(hdr,separators=(',',':')).encode(),9);print('header KB',len(hj)//1024)
open(PKG,'wb').write(b'MTN1'+struct.pack('<I',len(hj))+hj+b''.join(blobs));print('package KB',os.path.getsize(PKG)//1024)
def sv(n,a):Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(WORK+n+'.jpg')
sv('v',np.dstack([np.maximum(mog,chop*.45),dens*.8,gm])[::2,::2]);gy,gx=np.gradient(S,RES);sv('hillS',np.clip(.55+(-gx*.6+gy*.4)*.6,0,1)[::2,::2])
