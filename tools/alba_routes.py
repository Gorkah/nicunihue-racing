"""Recorridos cronometrados. Ejecutar después de alba.py."""
from pathlib import Path
import json
import numpy as np
from scipy.ndimage import gaussian_filter1d
from shapely.geometry import LineString
from shapely import get_parts
folder=Path(__file__).resolve().parents[1]/'data/uab'
roads=json.loads((folder/'alba.json').read_text())['roads']
lines=[LineString(r[2]) for r in roads]
routes=[]
def race(name,ids,start=0,sprint=False):
    coords=[]
    for i in ids:
        path=list(lines[abs(i)].coords)
        if i<0:path.reverse()
        if i==-28:path=path[:-1]
        if i==28:path=path[1:]
        if i==38 and 35 in ids:path=path[:2]
        if coords:assert np.linalg.norm(np.subtract(coords[-1],path[0]))<1,(name,i)
        coords.extend(path)
    line=LineString(coords)
    def sample(l,step):
        return np.array([l.interpolate(d).coords[0] for d in np.linspace(0,l.length,round(l.length/step)+1)])
    a=sample(line,1)
    if not sprint:
        assert coords[0]==coords[-1]
        a=np.roll(a[:-1],-start,axis=0)
    a=gaussian_filter1d(a,6,axis=0,mode='nearest' if sprint else 'wrap')
    axis=LineString(a if sprint else np.vstack([a,a[0]]))
    p=sample(axis,2)
    if not sprint:p=p[:-1]
    dx,dz=np.gradient(p,axis=0).T
    k=np.gradient(np.unwrap(np.arctan2(dx,dz)))/2
    barriers=[]
    # Cerrar cada brazo saliente una vez fuera del espacio de giro.
    area=axis.buffer(11)
    for (_,width,_),street in zip(roads,lines):
        for seg in get_parts(street.difference(area)):
            if seg.length<4:continue
            for part in (seg,LineString(list(seg.coords)[::-1])):
                if abs(axis.distance(part.interpolate(0))-11)>.25:continue
                q=np.array(part.coords[0])
                v=np.subtract(part.interpolate(3).coords[0],q)
                n=np.array([-v[1],v[0]])/np.linalg.norm(v)*(width/2+.5)
                wall=LineString([q-n,q+n])
                if axis.distance(wall)<6 or any(wall.distance(b)<1 for b in barriers):continue
                barriers.append(wall)
    origin=np.array([2208,2336])
    walls=[(np.array(b.coords)-origin).round(2).ravel().tolist() for b in barriers]
    routes.append(dict(name=name,people=[],p=np.column_stack([p-origin,np.full(len(p),8.4)]).round(2).ravel().tolist(),k=k.round(5).tolist(),close=walls,open=sprint,narrow=True,flow=1))
    print(name,2*(len(p)-int(sprint)),len(walls),max(abs(k)))
avenue=[4,8,11,12,13,21,22,25,20,26,24,10,9,7,6,5,18,17,16,15,14]
race('Circuit · Avinguda de la Ciència',avenue,87)
race('Circuit · Stradivarius',[-28,-29,9,7],81)
race('Circuit · Sener i ALBA',[-27,-33,-34,38,35,36,37,30,7],68)
race('Sprint · Pont de la UAB',[0,2,14,4,8,11,12,13],sprint=True)
race('Sprint · Creu Casas',[-27,-33,-34,38],sprint=True)
race('Sprint · BP-1413',[39,44,43,20,26,24,10,29,28,6,5],sprint=True)
(folder/'alba-routes.json').write_text(json.dumps(routes,separators=(',',':'),ensure_ascii=False))
