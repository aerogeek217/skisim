"""Download raw open data for the mountain: OpenStreetMap features, USGS elevation, USGS aerial imagery.
Everything lands in data/raw/<resort>. Safe to re-run: files that already exist are kept."""
import os,sys,json,urllib.request,urllib.parse,math,time
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
from resort import C as CFG,RAW
to_ll=Transformer.from_crs(CFG['crs'],4326,always_xy=True)
def get(url,path,tries=4):
    if os.path.exists(path) and os.path.getsize(path)>0:return path
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'terrain-builder/1.0'}),timeout=110) as r:d=r.read()
            open(path,'wb').write(d);return path
        except Exception as e:
            err=e;time.sleep(1.5*(i+1))
    print('FAILED',url[:150],err);return None
def osm(b,depth=0):
    n='osm_%.5f_%.5f_%.5f_%.5f.xml'%b;p=os.path.join(RAW,n)
    if os.path.exists(p):return
    try:
        with urllib.request.urlopen(urllib.request.Request('https://api.openstreetmap.org/api/0.6/map?bbox=%f,%f,%f,%f'%b,headers={'User-Agent':'terrain-builder/1.0'}),timeout=110) as r:d=r.read()
        open(p,'wb').write(d);print('osm',b,len(d))
    except urllib.error.HTTPError as e:
        if e.code==400 and depth<4:
            x0,y0,x1,y1=b;mx,my=(x0+x1)/2,(y0+y1)/2
            for q in((x0,y0,mx,my),(mx,y0,x1,my),(x0,my,mx,y1),(mx,my,x1,y1)):osm(q,depth+1)
        else:print('osm fail',b,e)
def arc(service,b,w,h,path,fmt='tiff',ptype=None,extra=''):
    u=service+'/exportImage?bbox=%f,%f,%f,%f&bboxSR=%d&imageSR=%d&size=%d,%d&format=%s&f=image'%(*b,CFG['epsg'],CFG['epsg'],w,h,fmt)
    if ptype:u+='&pixelType='+ptype
    return get(u+extra,path)
def tiles(kind,service,box,res,px,**k):
    x0,y0,x1,y1=box;s=px*res;jobs=[]
    for j in range(math.ceil((y1-y0)/s)):
        for i in range(math.ceil((x1-x0)/s)):
            b=(x0+i*s,y0+j*s,x0+(i+1)*s,y0+(j+1)*s)
            jobs.append((service,b,px,px,os.path.join(RAW,'%s_%d_%d.tif'%(kind,i,j))))
    return jobs,k
if __name__=='__main__':
    o=CFG['origin'];ll=CFG['osm_bbox'];ex=[]
    nx,ny=5,6
    for i in range(nx):
        for j in range(ny):
            ex.append((ll[0]+(ll[2]-ll[0])*i/nx,ll[1]+(ll[3]-ll[1])*j/ny,ll[0]+(ll[2]-ll[0])*(i+1)/nx,ll[1]+(ll[3]-ll[1])*(j+1)/ny))
    DEM='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
    NAIP='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer'
    B=lambda r:(o[0]+r[0],o[1]+r[1],o[0]+r[2],o[1]+r[3])
    jobs=[]
    for kind,sv,box,res,px,kw in(('near',DEM,CFG['near']['box'],CFG['near']['res'],1024,dict(ptype='F32')),('mid',DEM,CFG['mid']['box'],CFG['mid']['res'],1024,dict(ptype='F32')),('naip',NAIP,CFG['near']['box'],2,2048,dict(extra='&bandIds=0,1,2,3'))):
        js,k=tiles(kind,sv,B(box),res,px,**kw)
        jobs+=[(j,k) for j in js]
    if CFG.get('source')=='swiss':jobs=[]   # swiss.py does the ground
    else:jobs.append(((NAIP,B(CFG['mid']['box']),1536,1536,os.path.join(RAW,'naipmid.tif')),dict(extra='&bandIds=0,1,2,3')))
    with ThreadPoolExecutor(6) as ex2:
        r1=[ex2.submit(osm,b) for b in ex]
        r2=[ex2.submit(lambda a:arc(*a[0],**a[1]),j) for j in jobs]
        for f in r1+r2:f.result()
    # far horizon: public terrarium tiles
    z=CFG['far']['zoom'];cx,cy=to_ll.transform(*o)
    n=2**z;tx=lambda lon:(lon+180)/360*n;ty=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    R=CFG['far']['half'];a=[to_ll.transform(o[0]+sx*R,o[1]+sy*R) for sx in(-1,1) for sy in(-1,1)]
    X=[int(tx(p[0])) for p in a];Y=[int(ty(p[1])) for p in a]
    J=[(x,y) for x in range(min(X),max(X)+1) for y in range(min(Y),max(Y)+1)]
    with ThreadPoolExecutor(8) as ex2:list(ex2.map(lambda t:get('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png'%(z,*t),os.path.join(RAW,'far_%d_%d.png'%t)),J))
    print('done',len(jobs),'image tiles',len(J),'far tiles')
