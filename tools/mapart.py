# Paints the trail map: light, shade and little trees brushed over the real mountain, looking west like the resort's own map.
import numpy as np, json
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import zoom, gaussian_filter as gf
J=json.load(open('data/work/map.json'));W,H=J['W'],J['H'];L=lambda n:np.fromfile(f'data/work/map_{n}.f32','f4').reshape(H,W)
S=2;up=lambda a:zoom(a,S,order=1);h=up(gf(L('h'),1));dens,groom,rock,road,wind=[up(L(n)) for n in('dens','groom','rock','road','wind')];W*=S;H*=S;rng=np.random.default_rng(7)
def noise(sx,sy,seed):
    r=np.random.default_rng(seed).random((int(H/sy)+3,int(W/sx)+3));return zoom(r,(H/(r.shape[0]-2.),W/(r.shape[1]-2.)),order=3)[:H,:W]
mpp=(J['z0']-J['z1'])/W;gy,gx=np.gradient(h,mpp);n=1/np.sqrt(1+(gx*1.7)**2+(gy*1.7)**2)
lx,ly,lz=-.60,.34,.72;ll=np.sqrt(lx*lx+ly*ly+lz*lz);sh=(-gx*1.7*lx-gy*1.7*ly+lz)*n/ll
big=gf(h,40);form=np.clip((h-big)/60,-1,1)
stroke=noise(5,16,1)*.5+noise(11,38,2)*.5-.5;s=np.clip((sh-.29)/.62+form*.10+stroke*.17+groom*.10,0,1);s=s*.8+np.round(s*6)/6*.2
ramp=np.array([[74,96,152],[112,140,190],[158,184,218],[208,222,238],[240,243,245],[255,251,241]],'f4');t=s*5;i=np.clip(t.astype(int),0,4);f=(t-i)[...,None];c=ramp[i]*(1-f)+ramp[i+1]*f
wash=(noise(150,150,3)-.5)[...,None];c+=wash*np.array([16,4,-14])
rk=np.clip(rock*1.5-.25+(noise(4,9,4)-.5)*1.1,0,1)[...,None]*.85;c=c*(1-rk)+(np.array([112,92,98])*(.55+.75*s[...,None]))*rk
fl=np.clip(dens*2.2-.12,0,1)[...,None];c=c*(1-fl*.72)+(np.array([92,122,140])*(.5+.7*s[...,None]))*fl*.72
rd=np.clip(road*1.2,0,1)[...,None];c=c*(1-rd*.5)+np.array([206,192,196])*rd*.5
im=Image.fromarray(np.clip(c,0,255).astype('u1')).convert('RGB');d=ImageDraw.Draw(im,'RGBA')
def uv(p):return((J['z0']-p[1])/(J['z0']-J['z1'])*W,(p[0]-J['x0'])/(J['x1']-J['x0'])*H)
items=[]
# trees, back to front
N=175000;u=rng.random(N)*W;v=rng.random(N)*H;keep=rng.random(N)<np.clip(dens[v.astype(int),u.astype(int)]*1.25-.02,0,1);u,v=u[keep],v[keep]
for a,b in zip(u,v):items.append((b,0,a))
for b in J['bld']:
    p=[uv(q) for q in b['pts']];items.append((max(q[1] for q in p),1,(p,b['h'])))
items.sort(key=lambda q:q[0]);G=[(38,72,62),(30,60,58),(48,84,64),(26,52,54),(58,92,70)];R=[(150,72,48),(128,58,44),(168,104,62),(104,72,60),(140,120,104)]
sun=s
for y,k,q in items:
    if k==0:
        x=q;z=rng.random();sz=5.2+z*4.6;w=sz*.31;lit=sun[min(H-1,int(y)),int(x)];g=G[int(rng.random()*5)];m=.62+lit*.6;g=tuple(int(e*m) for e in g)
        d.ellipse((x-w*.2,y-1.4,x+w*2.6,y+1.5),fill=(58,82,136,70));d.polygon([(x-w,y),(x+rng.random()-.5,y-sz*1.75),(x+w,y)],fill=g+(255,));d.polygon([(x-w*.9,y-.3),(x-.1,y-sz*1.7),(x-w*.05,y-.3)],fill=(int(g[0]*1.7+18),int(g[1]*1.45+18),int(g[2]*1.35+16),190))
        if z>.35 and lit>.35:d.line((x-w*.55,y-sz*.55,x-.1,y-sz*1.35),fill=(246,248,250,190),width=1)
    else:
        p,hh=q;e=max(3,hh/mpp*.95);cr=R[int(rng.random()*5)];cx=sum(a[0] for a in p)/len(p);d.polygon([(a+e*.7,b+1.5) for a,b in p],fill=(60,80,130,95))
        d.polygon(p,fill=tuple(int(a*.62) for a in cr)+(255,))
        for a,b in zip(p,p[1:]+p[:1]):
            if b[0]>a[0] or 1:d.polygon([a,b,(b[0],b[1]-e),(a[0],a[1]-e)],fill=tuple(int(a_*(.95 if (a[0]+b[0])/2<cx else .72)) for a_ in cr)+(255,))
        d.polygon([(a,b-e) for a,b in p],fill=(250,250,250,255),outline=(150,160,190,255))
im=im.filter(ImageFilter.UnsharpMask(1.2,30,3));a=np.asarray(im).astype('f4')
# ragged watercolour edge onto bare paper
yy,xx=np.mgrid[0:H,0:W].astype('f4');e=np.minimum(np.minimum(xx,W-xx),np.minimum(yy*1.0,H-yy))/S;m=np.clip((e-14-noise(30,30,8)*26-noise(7,7,9)*8)/6,0,1);rim=np.clip(1-abs(m-.5)*2,0,1)[...,None]*.10;a=a*(1-rim);al=(m*255)
g=(rng.normal(0,1,(H,W))*1.0)[...,None];a=np.clip(a+g,0,255);o=np.dstack([a,al]).astype('u1');I=Image.fromarray(o,'RGBA');I.save('src/mapart.webp',quality=64,method=6,alpha_quality=60);import os;print(I.size,os.path.getsize('src/mapart.webp')//1024,'KB');bg=Image.new('RGB',I.size,(239,230,208));bg.paste(I,(0,0),I);bg.resize((1000,1111)).save('data/work/mapart.jpg',quality=90);bg.crop((700,900,1700,1700)).save('data/work/mapcrop.jpg',quality=90)
