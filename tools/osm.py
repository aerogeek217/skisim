import glob,json,xml.etree.ElementTree as ET,os
from pyproj import Transformer
C=json.load(open(os.path.join(os.path.dirname(__file__),'breckenridge.json')))
def load():
    t=Transformer.from_crs(4326,C['epsg'],always_xy=True);N={};NT={};W={};R={}
    ids=[];ll=[]
    for f in glob.glob('data/raw/osm_*.xml'):
        r=ET.parse(f).getroot()
        for n in r.iter('node'):
            i=n.get('id')
            if i not in N:
                N[i]=0;ids.append(i);ll.append((float(n.get('lon')),float(n.get('lat'))))
                g={x.get('k'):x.get('v') for x in n.iter('tag')}
                if g:NT[i]=g
        for w in r.iter('way'):W[w.get('id')]=([x.get('ref') for x in w.iter('nd')],{x.get('k'):x.get('v') for x in w.iter('tag')})
        for q in r.iter('relation'):R[q.get('id')]=([(m.get('type'),m.get('ref'),m.get('role')) for m in q.iter('member')],{x.get('k'):x.get('v') for x in q.iter('tag')})
    X,Y=t.transform([a[0] for a in ll],[a[1] for a in ll]);o=C['origin']
    for i,x,y in zip(ids,X,Y):N[i]=(x-o[0],y-o[1])
    return N,NT,W,R
if __name__=='__main__':
    from collections import Counter
    N,NT,W,R=load();print(len(N),len(W),len(R))
    P=[(i,n,t) for i,(n,t) in W.items() if t.get('piste:type')]
    print(Counter((t.get('piste:type'),n[0]==n[-1],t.get('area')) for i,n,t in P))
    print(Counter(t.get('piste:grooming') for i,n,t in P if t['piste:type']=='downhill'))
    print('piste rel',Counter(t.get('type') for m,t in R.values() if t.get('piste:type')))
    print(Counter(t.get('building') for n,t in W.values() if 'building' in t).most_common(12))
    print('levels',sum('building:levels' in t or 'height' in t for n,t in W.values() if 'building' in t))
    print(Counter(t.get('natural') for n,t in W.values() if 'natural' in t),Counter(t.get('highway') for n,t in W.values() if 'highway' in t).most_common(14))
    print([ (t.get('name'),t.get('ele')) for t in NT.values() if t.get('natural')=='peak'])
    print(Counter(t.get('aerialway') for t in NT.values() if 'aerialway' in t))
    for i,(n,t) in W.items():
        if t.get('aerialway') and t['aerialway'] not in('station',):print(i,{k:v for k,v in t.items() if k.startswith('aerialway') or k in('name','oneway')},sum(NT.get(q,{}).get('aerialway')=='pylon' for q in n),len(n))
    print([(t.get('name'),t.get('building'),t.get('amenity'),t.get('tourism')) for n,t in W.values() if 'building' in t and t.get('name')][:90])
    print('parks',[(t.get('name'),t.get('piste:type'),n[0]==n[-1]) for i,n,t in P if t.get('piste:type')!='downhill' and t.get('piste:type') not in('nordic','hike')][:20])
