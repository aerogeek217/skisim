import numpy as np,json
from PIL import Image
import glob,os
C=json.load(open('tools/breckenridge.json'))
def mosaic(kind,box,res,px):
    x0,y0,x1,y1=box;s=px*res;W=round((x1-x0)/res);H=round((y1-y0)/res)
    ni=-(-(x1-x0)//s);nj=-(-(y1-y0)//s);out=None
    for i in range(int(ni)):
        for j in range(int(nj)):
            a=np.array(Image.open(f'data/raw/{kind}_{i}_{j}.tif'))
            if a.ndim==3:a=a[...,:4]
            if out is None:out=np.zeros((int(nj*px),int(ni*px))+a.shape[2:],a.dtype)
            r=int((nj-1-j)*px);out[r:r+px,i*px:(i+1)*px]=a   # row 0 = north
    top=int(nj*px-H);return out[top:,:W]
if __name__=='__main__':
    n=mosaic('near',C['near']['box'],3,1024);print('near',n.shape,n.min(),n.max(),n.dtype)
    m=mosaic('mid',C['mid']['box'],12,1024);print('mid',m.shape,m.min(),m.max())
    im=mosaic('naip',C['near']['box'],2,2048);print('naip',im.shape,im.dtype,im.reshape(-1,im.shape[2]).mean(0))
    np.save('data/work/near.npy',n);np.save('data/work/mid.npy',m);np.save('data/work/naip.npy',im)
    Image.fromarray(im[::3,::3,:3]).save('data/work/naip.jpg')
    gy,gx=np.gradient(n,3);h=np.clip(.5+.5*(-gx*.6+gy*.3+ .5)/np.sqrt(1+gx*gx+gy*gy),0,1);Image.fromarray((h[::2,::2]*255).astype('u1')).save('data/work/hill.jpg')
