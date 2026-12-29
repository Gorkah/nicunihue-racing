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
# Vuelta completa: conservar la geometría y los pasos a dos alturas de La Integral.
campus=json.loads((folder/'carrers.json').read_text())['routes'][10]
origin=np.array([2208,2336])
base=np.array(campus['p']).reshape(-1,3)
entry,exit_index=60,114
pts=[base[exit_index,:2]+origin,[56,647],[64,655],[74,659],[77,667]]
for i in [0,2,14,4,-27,-33,-34,38,46,39,44,43,20,26,24,10,29,28,6,5,18,17,16,3,1]:
    path=list(lines[abs(i)].coords)
    if i<0:path.reverse()
    if i==4:path=path[:9]
    if i==-27:path=path[2:]
    if i==39:path=[(287,1965)]+[p for p in path if p[0]>287]
    if i==28:path=path[1:]
    pts.extend(path)
pts.extend([[90,670],[90,662],[99,652],[104,641],[105,630],[110,618],base[entry,:2]+origin])
line=LineString(pts)
def samples(line,step):
    return np.array([line.interpolate(s).coords[0] for s in np.linspace(0,line.length,round(line.length/step)+1)])
smooth=gaussian_filter1d(samples(line,1),5,axis=0,mode='nearest')
smooth[[0,-1]]=pts[0],pts[-1]
insert=samples(LineString(smooth),2)[::-1][:-1]-origin
p=np.vstack([base[:entry],np.column_stack([insert,np.full(len(insert),8.4)]),base[exit_index:]])
delta=len(p)-len(base)
y={int(i)+delta:h for i,h in campus['y'].items() if int(i)>=exit_index}
axis=LineString(p[:,:2]+origin)
# Cortar el atajo por la corona norte de la glorieta de Applus.
walls=[[-2129,-1734,-2129,-1722]]
for b in campus['close']:
    wall=LineString(np.array(b[:4]).reshape(2,2)+origin)
    if wall.distance(axis)>4.8:walls.append(b)
# Barreras en los ramales descartados, incluyendo los pequeños accesos a las rotondas.
for (_,width,_),street in zip(roads,lines):
    for seg in get_parts(street.difference(axis.buffer(9))):
        if seg.length<2:continue
        for part in (seg,LineString(list(seg.coords)[::-1])):
            q=part.interpolate(0)
            if abs(axis.distance(q)-9)>.3:continue
            v=np.subtract(part.interpolate(3).coords[0],q.coords[0])
            n=np.array([-v[1],v[0]])/np.linalg.norm(v)*(width/2+.4)
            wall=LineString([q.coords[0]-n,q.coords[0]+n])
            if axis.distance(wall)>5:walls.append((np.array(wall.coords)-origin).round(2).ravel().tolist())
v=np.roll(p[:,:2],-1,axis=0)-np.roll(p[:,:2],1,axis=0)
k=np.gradient(np.unwrap(np.arctan2(v[:,0],v[:,1])))/2
routes.append(dict(name='Gran Circuit · UAB + Alba',people=[],p=p.round(2).ravel().tolist(),k=k.round(5).tolist(),close=walls,y=y,open=False,narrow=True,flow=1))
print('Gran Circuit',len(p)*2,len(walls),max(abs(k)),insert[np.argmax(abs(k[entry:entry+len(insert)]))]+origin)
(folder/'alba-routes.json').write_text(json.dumps(routes,separators=(',',':'),ensure_ascii=False))
