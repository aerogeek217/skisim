# packs surface textures (Poly Haven and ambientCG, both CC0) into two strips: tint-neutral colour, and relief + roughness
import sys,glob,numpy as np
from PIL import Image
src,out=sys.argv[1],sys.argv[2];N=512;rng=np.random.default_rng(4)
def im(f):return np.asarray(Image.open(f).convert('RGB').resize((N,N),Image.LANCZOS)).astype(np.float32)/255
def blur(a,s):f=np.fft.fftfreq(N);g=np.exp(-2*(np.pi*s)**2*(f[:,None]**2+f[None]**2));return np.fft.ifft2(np.fft.fft2(a)*g).real.astype(np.float32)
def noise(s):n=blur(rng.standard_normal((N,N)).astype(np.float32),s);return (n-n.mean())/n.std()
def nrm(h,k):dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;l=np.sqrt(dx*dx+dy*dy+1);return np.stack([-dx/l*.5+.5,dy/l*.5+.5],-1)
def neutral(c,keep=1.,con=1.):
  m=c.mean((0,1));g=c.mean(-1,keepdims=True);q=g/g.mean()*(1-keep)+c/m*keep;return np.clip(((q-1)*con+1)*.5,0,1)
def ph(n,keep=.6,con=1.,ns=1.):
  c=im(f'{src}/{n}.Diffuse.jpg');nn=im(f'{src}/{n}.nor_gl.jpg')[...,:2];r=im(f'{src}/{n}.Rough.jpg')[...,:1];return neutral(c,keep,con),np.concatenate([np.clip((nn-.5)*ns+.5,0,1),r],-1)
def acg(n,**k):
  g=lambda s:im(glob.glob(f'{src}/a_{n}/*_{s}.jpg')[0]);return neutral(g('Color'),.4,k.get('con',1)),np.concatenate([g('NormalGL')[...,:2],g('Roughness')[...,:1]],-1)
def grey(v):return np.repeat(v[...,None],3,-1)
def galv(): # crystal spangle of hot-dipped zinc
  pts=rng.random((900,2))*N;val=rng.random(900);yy,xx=np.mgrid[0:N,0:N];best=np.full((N,N),1e9);idx=np.zeros((N,N),int)
  for i,(px,py) in enumerate(pts):
    dx=np.abs(xx-px);dx=np.minimum(dx,N-dx);dy=np.abs(yy-py);dy=np.minimum(dy,N-dy);d=dx*dx+dy*dy;m=d<best;best[m]=d[m];idx[m]=i
  s=blur(val[idx].astype(np.float32),1.1);st=blur(noise(1.2),1);h=noise(24)*.05+noise(6)*.03;return grey(np.clip(.5+(s-.5)*.13+h+st*.012,0,1)),np.concatenate([nrm(s*.6+noise(9)*.3,.35),np.clip(.42+(s-.5)*.22+noise(18)*.05,0,1)[...,None]],-1)
def paint(): # factory paint with fine scuffs and road grime
  h=np.zeros((N,N),np.float32)
  for i in range(70):
    x,y=rng.random(2)*N;a=rng.normal(.2,.5);l=rng.integers(20,170);w=rng.random()*.8+.2
    for t in range(l):h[int(y+np.sin(a)*t+t*t*.0004)%N,int(x+np.cos(a)*t)%N]+=w*np.sin(3.14*t/l)
  h=blur(h,.6);g=noise(30)*.03+noise(8)*.012;return grey(np.clip(.5+g+h*.10,0,1)),np.concatenate([nrm(noise(2.4)*.10-h*.8,.5),np.clip(.3+noise(20)*.06+h*.5,0,1)[...,None]],-1)
def rubber():
  g=noise(1.0)*.03+noise(12)*.07;return grey(np.clip(.5+g,0,1)),np.concatenate([nrm(noise(1.6)*.5,.5),np.clip(.78+noise(16)*.05,0,1)[...,None]],-1)
L=[ph('weathered_plank_siding',.5,1.),ph('wood_shutter',.5,.9),ph('brown_planks_09',.6,1.),ph('stacked_stone_wall',1.,1.05),ph('box_profile_metal_sheet',.2,1.),ph('fabric_leather_01',.2,.6),ph('brushed_concrete',.3,1.),acg('DiamondPlate008C'),galv(),paint(),rubber(),ph('grey_roof_01',.4,1.)]
a=(np.concatenate([l[0] for l in L])*255+.5).astype(np.uint8);b=(np.concatenate([l[1] for l in L])*255+.5).astype(np.uint8)
Image.fromarray(a).save(out+'/surfc.webp',quality=74,method=6);Image.fromarray(b).save(out+'/surfn.webp',quality=80,method=6);print(a.shape)
s=Image.new('RGB',(12*150,300));
for i in range(12):s.paste(Image.fromarray(a[i*N:i*N+N]).resize((150,150)),(i*150,0));s.paste(Image.fromarray(b[i*N:i*N+N]).resize((150,150)),(i*150,150))
s.save(src+'/pack.jpg')
