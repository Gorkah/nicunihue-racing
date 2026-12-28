"""Vida del campus: por dónde anda la gente, dónde espera y qué vehículos quedan parados tras las vallas.
Uso, después de tools/uab_detall.py:  python tools/uab_vida.py CARPETA
Escribe data/uab/vida.json en el marco del juego. Nada de lo que coloca pisa la calzada del circuito."""
import sys,json
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from shapely import Polygon,LineString,Point,union_all,prepare
raw,D=Path(sys.argv[1]),Path('data/uab');rng=np.random.default_rng(23)
OX,OZ=-2208,-2336
root=ET.parse(raw/'uab.osm').getroot()
tags=lambda w:{t.get('k'):t.get('v') for t in w.findall('tag')}
N={n.get('id'):((float(n.get('lon'))-2.108)*83490+OX,(41.502-float(n.get('lat')))*111060+OZ) for n in root.findall('node')}
world=json.loads((D/'world.json').read_text());det=json.loads((D/'detall.json').read_text())
road=np.fromfile(D/'road.bin','<f4').reshape(-1,13).astype(float);p=road[:,:2];hw=road[:,3]/2;tree=cKDTree(p);route=LineString(p)
T=np.gradient(p,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]
lane=union_all([LineString(p[i:i+26]).buffer(hw[i:i+26].max(),cap_style='flat') for i in range(0,len(p)-1,25)]);prepare(lane)
S=np.asarray(Image.open(D/'sols.webp').convert('RGB'));sx,sz,sw,sh=det['sols']
def ground(x,z):
    i,j=int((x-sx)/sw*S.shape[1]),int((z-sz)/sh*S.shape[0]);return S[j,i] if 0<=i<S.shape[1] and 0<=j<S.shape[0] else np.zeros(3)
def roof(b):  # contorno del edificio, busca la primera lista de coordenadas
    for v in b:
        if isinstance(v,list) and len(v)>=3:
            a=v
            while isinstance(a[0],list) and isinstance(a[0][0],list):a=a[0]
            a=np.asarray(a,float).reshape(-1,2)
            if len(a)>=3:return Polygon(a).buffer(0)
roofs=union_all([g for b in world['buildings'] if (g:=roof(b))]);prepare(roofs)
pave=union_all([Polygon(np.reshape(q['paths'][0],(-1,2)),[np.reshape(h,(-1,2)) for h in q['paths'][1:]]).buffer(0) for q in world['pavements']]);walkable=pave.buffer(-.32);prepare(walkable);prepare(pave)
stops=[o[3] for o in world['objects'] if o[0]=='bus'];cross=[o[3] for o in world['objects'] if o[0]=='cross']
J=world['junctions'];ring=lambda x,z,e:any(np.hypot(x-j['x'],z-j['z'])<j['r']+5.25+e for j in J if j['main'])
r2=lambda a:np.round(np.asarray(a,float),2).tolist()
vida=dict(walks=[],spots=[],queues=[],buses=[])
steps=[LineString(q) for q,_ in det['steps']];steps=union_all(steps).buffer(2) if steps else Polygon()
cars=cKDTree([[a,b] for a,b,_ in world['parking']])

# --- aceras del circuito: tramos continuos entre rotondas
for side in(-1,1):
    run=[]
    def flush():
        if len(run)>14:vida['walks'].append([1,r2(run[::2])])
        run.clear()
    for i in range(len(p)):
        s=i*2;q=p[i]+np.array([-T[i,1],T[i,0]])*side*(hw[i]+1.22)
        ok=walkable.contains(Point(q)) and lane.distance(Point(q))>.85 and not ring(*q,3) and not(side>0 and any(abs(s-a-4)<6 for a in stops)) and not any(abs(s-(a-side*25))<4 for a in stops)
        if ok and run and np.hypot(*(q-run[-1]))>3.4:flush()
        run.append(q) if ok else flush()
    flush()
# --- caminos peatonales de OpenStreetMap cercanos al circuito
n0=len(vida['walks'])
for w in root.findall('way'):
    t=tags(w)
    if t.get('highway') not in('footway','pedestrian','path') or t.get('tunnel')=='yes' or t.get('bridge')=='yes' or t.get('footway') in('sidewalk','crossing') or t.get('area')=='yes':continue
    q=np.array([N[n.get('ref')] for n in w.findall('nd')])
    if len(q)<2 or tree.query(q)[0].min()>85:continue
    l=LineString(q);run=[]
    for s in np.append(np.arange(0,l.length,3),l.length):
        a=l.interpolate(s);ok=lane.distance(a)>3.2 and not roofs.contains(a) and not steps.contains(a) and ground(a.x,a.y)[1]>70 and tree.query([a.x,a.y])[0]<110
        if ok:run.append([a.x,a.y])
        else:
            if len(run)>7:vida['walks'].append([0,r2(run)])
            run=[]
    if len(run)>7:vida['walks'].append([0,r2(run)])
# --- sitios de espera: [clase, x, z, hacia dónde mira]  0 corrillo, 1 parada, 2 público, 3 comisario, 4 andén
def spot(k,q,look):vida['spots'].append([k,*r2(q),round(float(np.arctan2(look[0],look[1])),2)])
for s in stops:
    for side in(1,-1):
        c=s+4 if side>0 else s+20
        for _ in range(5 if side>0 else 3):
            u=c+rng.uniform(-6,6);i=int(u/2);n=np.array([-T[i,1],T[i,0]])*side;q=p[i]+T[i]*(u-i*2)+n*(hw[i]+rng.uniform(.75,1.3))
            if side>0 and abs(u-c)<2.7:q=p[i]+T[i]*(u-i*2)+n*(hw[i]+.72)
            if walkable.contains(Point(q)) and lane.distance(Point(q))>.55:spot(1,q,-n+T[i]*rng.uniform(-1.2,1.2))
# público en la acera de las rotondas, mirando a la pista
for j in J:
    if not j['main']:continue
    o=np.array([j['x'],j['z']]);R=j['r']+5.25;a=0;got=[]
    while a<2*np.pi:
        a+=rng.uniform(.7,2.6)/R;d=np.array([np.cos(a),np.sin(a)])
        for e in(1.5,2.2,3):
            q=o+d*(R+e)
            if walkable.contains(Point(q)) and lane.distance(Point(q))>1.6:got.append((q,-d));break
    keep=[g for i,g in enumerate(got) if np.sin(i*.55+j['x'])>.1]
    for q,d in keep[:20]:spot(2,q,d+rng.uniform(-.35,.35,2))
# corrillos en zonas pavimentadas del campus
cand=[q for k,l in vida['walks'][n0:] for q in l[3:-3:4]];rng.shuffle(cand);done=[]
for q in cand:
    q=np.array(q)+rng.uniform(-1.5,1.5,2);d=lane.distance(Point(q))
    if not 7<d<50 or ground(*q)[1]<128 or roofs.distance(Point(q))<2 or any(np.hypot(*(q-e))<24 for e in done):continue
    done.append(q);m=int(rng.integers(2,6));f=rng.uniform(0,6.28)
    for i in range(m):
        a=f+i*2*np.pi/m+rng.uniform(-.2,.2);v=np.array([np.cos(a),np.sin(a)]);spot(0,q+v*(.42+.1*m),-v)
    if len(done)>=46:break
for a,b in det['platforms']:
    a,b=np.array(a,float),np.array(b,float);v=b-a;L=np.hypot(*v);v/=L;n=np.array([-v[1],v[0]])
    for _ in range(15):
        u=rng.uniform(6,L-6);sd=rng.choice([-1,1])*rng.uniform(.6,1.2);spot(4,a+v*u+n*sd,n*np.sign(sd))

# --- colas en los ramales cerrados, con las calles que dibuja el juego
L=[LineString(np.reshape(c,(-1,2))) for d,w,c in world['roads'] if len(c)>=4];WD=[w for d,w,c in world['roads'] if len(c)>=4]
polys=cKDTree(np.vstack([np.asarray(l.segmentize(2).coords) for l in L]))
used=[]
def rect(q,d,l,w):
    n=np.array([-d[1],d[0]]);return Polygon([q+d*l/2+n*w/2,q+d*l/2-n*w/2,q-d*l/2-n*w/2,q-d*l/2+n*w/2])
def free(g):return lane.distance(g)>2.2 and not roofs.intersects(g) and not any(g.intersects(u) for u in used) and all(cars.query(c)[0]>2.4 for c in g.exterior.coords)
for j in J:
    if not j['main']:continue
    o=np.array([j['x'],j['z']])
    for deg in j['exits']:
        d=np.array([np.cos(np.radians(deg)),np.sin(np.radians(deg))]);R=j['r']+5.25;q=o+d*(R+2);path=[q]
        # avanza de metro en metro alejándose de la rotonda, pegado al eje dibujado más próximo
        for _ in range(95):
            q=q+d;dist,k=polys.query(q)
            if dist>6 and len(path)>14:break
            if len(path)>4 and dist<8:
                t=polys.data[k];q=q+(t-q)*min(1,.35)
            v=q-path[-1];v/=np.hypot(*v)+1e-9;d=d*.6+v*.4;d/=np.hypot(*d);path.append(q.copy())
        if len(path)<8:print('ramal sin calle',j['x'],deg);continue
        l=LineString(path);out=[];s=1.4;bus=False
        side=1.75
        while s<l.length-2 and len(out)<8:
            isbus=not bus and len(out)==1+int(rng.integers(0,3)) and l.length-s>16
            ln=12 if isbus else 4.6;c=l.interpolate(s+ln/2);a,b=l.interpolate(s+.5),l.interpolate(min(l.length,s+ln-.5));v=np.array([a.x-b.x,a.y-b.y]);
            if np.hypot(*v)<ln-2.4:break
            v/=np.hypot(*v);n=np.array([-v[1],v[0]]);q=(np.array([a.x+b.x,a.y+b.y])/2)+n*side
            g=rect(q,v,ln,2.6 if isbus else 1.95)
            if free(g) and min(ground(*(q+v*a))[0] for a in(-ln/3,0,ln/3))>90:used.append(g);out.append([2 if isbus else 0,*r2(q),round(float(np.arctan2(v[0],v[1])),3)]);bus|=isbus
            elif isbus:bus=True;continue
            s+=ln+rng.uniform(1.1,2.6)
        if out:vida['queues'].append(out)
        # comisarios y público detrás de la valla
        d=np.array([np.cos(np.radians(deg)),np.sin(np.radians(deg))]);n=np.array([-d[1],d[0]])
        spot(3,o+d*(R+3)-n*3.9,-d)
        for u in np.arange(-3.2,4.6,.75):
            q=o+d*(R+2.75+rng.uniform(0,.5))+n*u
            if rng.random()<.55 and lane.distance(Point(q))>2 and not any(g.distance(Point(q))<.35 for g in used):spot(2,q,-d+n*rng.uniform(-.4,.4))
# --- autobuses estacionados en explanadas de asfalto junto a las paradas
for s in stops:
    i=int(s/2);best=None
    for u in range(-70,71,5):
        k=min(len(p)-1,max(0,i+u//2))
        for side in(-1,1):
            for lat in np.arange(7.5,30,1.5):
                n=np.array([-T[k,1],T[k,0]])*side;q=p[k]+n*(hw[k]+lat)
                for v in(T[k]*side,):
                    g=rect(q,v,13,3.2)
                    if not all(ground(*(q+v*a+np.array([-v[1],v[0]])*b))[0]>150 for a in(-6.5,-3,0,3,6.5) for b in(-1.6,0,1.6)):continue
                    if not free(g) or roofs.distance(g)<1.5 or ring(*q,14):continue
                    c=lat+abs(u)*.12
                    if best is None or c<best[0]:best=(c,q,v,g)
    if best and not any(np.hypot(*(best[1]-np.array(b[1:3])))<60 for b in vida['buses']):
        used.append(best[3]);vida['buses'].append([2,*r2(best[1]),round(float(np.arctan2(*best[2])),3)])
(D/'vida.json').write_text(json.dumps(vida,separators=(',',':')))
import collections
print({k:len(v) for k,v in vida.items()},'aceras',n0,'metros',round(sum(LineString(l).length for _,l in vida['walks'])))
print('sitios',collections.Counter(s[0] for s in vida['spots']),'colas',[len(q) for q in vida['queues']],'bus en cola',sum(v[0]==2 for q in vida['queues'] for v in q))
bad=[v for v in vida['spots'] if v[0]!=4 and lane.contains(Point(v[1:3]))];print('en calzada:',len(bad),(D/'vida.json').stat().st_size)
