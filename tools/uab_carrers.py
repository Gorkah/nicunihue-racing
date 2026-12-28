"""Calles del campus por las que se puede conducir y rutas alternativas.
Uso, después de tools/uab_vida.py:  python tools/uab_carrers.py CARPETA
Lee las calles de OpenStreetMap, las une al circuito, suaviza su rasante, la talla en near.bin y aparta lo que estorba.
Escribe data/uab/carrers.json y actualiza near.bin, trees.bin, world.json, detall.json y vida.json."""
import sys,json,struct,heapq,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d,map_coordinates
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely import Polygon,LineString,MultiLineString,Point,union_all,prepare,get_parts,line_merge,contains_xy
sys.path.insert(0,str(Path(__file__).parent))
from uab_junctions import ISLANDS,pavements,eased
raw,D=Path(sys.argv[1]),Path('data/uab');OX,OZ=-2208,-2336;OFF=np.array([OX,OZ])
root=ET.parse(raw/'uab.osm').getroot()
XY={n.get('id'):((float(n.get('lon'))-2.108)*83490+OX,(41.502-float(n.get('lat')))*111060+OZ) for n in root.findall('node')}
world=json.loads((D/'world.json').read_text());det=json.loads((D/'detall.json').read_text());vida=json.loads((D/'vida.json').read_text())
R=np.fromfile(D/'road.bin','<f4').reshape(-1,13).astype(float);P=R[:-1,:2];Y=R[:-1,2];HW=R[:-1,3]/2;n=len(P);main=cKDTree(P);J=world['junctions']
T=np.roll(P,-1,0)-np.roll(P,1,0);T/=np.linalg.norm(T,axis=1)[:,None]
closed=LineString(np.vstack([P,P[:1]]))
def ring(b):
    for v in b:
        if isinstance(v,list) and len(v)>=3:
            a=v
            while isinstance(a[0],list) and isinstance(a[0][0],list):a=a[0]
            a=np.asarray(a,float).reshape(-1,2)
            if len(a)>=3:return Polygon(a).buffer(0)
roofs=union_all([g for b in world['buildings'] if (g:=ring(b)) is not None]);prepare(roofs)
def resample(p,step=2.,loop=False):
    p=np.asarray(p,float);p=np.vstack([p,p[:1]]) if loop else p
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];k=max(2,round(d[-1]/step)+(not loop));u=np.linspace(0,d[-1],k,endpoint=not loop)
    return np.column_stack([np.interp(u,d,c) for c in p.T])

# --- calles de OpenStreetMap
WIDE={'tertiary':8,'residential':8,'unclassified':8,'tertiary_link':7,'living_street':6,'service':5}
ways=[];graph=collections.defaultdict(dict)
for w in root.findall('way'):
    t={a.get('k'):a.get('v') for a in w.findall('tag')};h=t.get('highway');ids=[a.get('ref') for a in w.findall('nd')]
    if h not in WIDE or t.get('bridge') or t.get('tunnel') or t.get('access') in('private','no') or t.get('service') in('parking_aisle','driveway'):continue
    q=np.array([XY[i] for i in ids])
    if closed.distance(LineString(q))>900:continue
    ways.append((WIDE[h],t.get('name',''),t.get('junction') in('roundabout','circular'),ids,q))
    for a,b in zip(ids,ids[1:]):
        l=np.hypot(XY[a][0]-XY[b][0],XY[a][1]-XY[b][1]);graph[a][b]=graph[b][a]=l
ids=list(graph);nodes=cKDTree([XY[i] for i in ids])
def path(*pts):
    """camino más corto por las calles pasando por los puntos dados"""
    ks=[ids[nodes.query(p)[1]] for p in pts];out=[]
    for a,b in zip(ks,ks[1:]):
        D_={a:0};prev={};q=[(0,a)]
        while q:
            d,k=heapq.heappop(q)
            if k==b:break
            if d>D_[k]:continue
            for m,l in graph[k].items():
                if d+l<D_.get(m,1e9):D_[m]=d+l;prev[m]=k;heapq.heappush(q,(d+l,m))
        assert b in D_,('sin camino',XY[a],XY[b])
        l=[b]
        while l[-1]!=a:l.append(prev[l[-1]])
        out+=l[::-1][1 if out else 0:]
    return np.array([XY[i] for i in out])
rng=lambda a,b:P[np.arange(a//2,b//2+(0 if b>=a else n))%n]        # tramo del circuito por metros
arc=lambda j,a,b,ccw=True:np.array([[J[j]['x'],J[j]['z']]+(J[j]['r']+.7)*np.array([np.cos(u),np.sin(u)]) for u in np.radians(np.linspace(a,b,max(3,int(abs(b-a)/5))))])
# --- rutas: tramos del circuito, arcos de rotonda y calles. Cada trozo lleva su ancho y si puede suavizarse entero
street=lambda *p:path(*p)
carme=street((-2790,-1921),(-2505,-1627),(-2222,-1655),(-2152,-1686))
vila=street((-2868,-2147),(-3120,-2138),(-3120,-2064),(-2792,-2009))
esc=street((-2769,-2906),(-2744,-2903),(-2596,-2764),(-2491,-2798))
bell=street((-2713,-2993),(-2982,-3091),(-3415,-3063),(-3419,-3182),(-2880,-3236),(-2687,-3040),(-2710,-3010))
ROUTES=[
 ('Ronda de la Font del Carme',[(0,rng(1062,1864)),(1,carme),(0,arc(2,145,-170))]),
 ('Vila Universitària',[(0,rng(1984,2246)),(1,vila)]),
 ('Volta de Bellaterra',[(1,bell)]),
 ('Gran Volta de la UAB',[(0,rng(2262,3376)),(1,esc),(0,rng(3790,940)),(0,arc(2,-9,145,False)),(1,carme[::-1]),(0,rng(1966,2260))]),
]
def build(parts):
    pts=[];keep=[]
    for k,q in parts:
        q=resample(q,1.)
        if pts and np.hypot(*(q[0]-pts[-1][-1]))<1.5:q=q[1:]
        pts.append(q);u=np.arange(len(q));keep.append(np.zeros(len(q)) if k else eased((np.minimum(u,u[::-1])-10)/12))
    # huecos entre trozos: se rellenan con la recta que los une
    out=[];kk=[]
    for i,q in enumerate(pts):
        out.append(q);kk.append(keep[i]);b=pts[(i+1)%len(pts)][0];g=np.hypot(*(b-q[-1]));m=int(g)
        if m>1:out.append(q[-1]+(b-q[-1])*np.linspace(0,1,m+1)[1:-1,None]);kk.append(np.zeros(m-1))
    p=np.vstack(out);k=np.concatenate(kk)
    s=gaussian_filter1d(p,8,axis=0,mode='wrap');p=p*k[:,None]+s*(1-k[:,None])
    for x,z,r,arcs,_ in ISLANDS: # no pisar la isleta
        if arcs:
            d=p-[x+OX,z+OZ];p=p+d*np.maximum(0,(r+.15)/np.linalg.norm(d,axis=1)-1)[:,None]
    p=resample(p,2.,True);d=main.query(p)[0]
    return p
routes=[(nm,build(q)) for nm,q in ROUTES]
def curvature(p):
    t=np.roll(p,-1,0)-np.roll(p,1,0);a=np.unwrap(np.arctan2(t[:,1],t[:,0]));return gaussian_filter1d((np.roll(a,-1)-np.roll(a,1)+np.pi)%(2*np.pi)-np.pi,1.2,mode='wrap')/4

# --- red transitable: solo lo que queda unido al circuito sin puentes ni túneles
BOX=(-3440,-3245,-1540,-1480)
near=lambda q:main.query(q)[0]
seen={k for k in ids if near(XY[k])<9};stack=list(seen)
while stack:
    k=stack.pop()
    if not(BOX[0]<XY[k][0]<BOX[2] and BOX[1]<XY[k][1]<BOX[3]):continue
    for m in graph[k]:
        if m not in seen:seen.add(m);stack.append(m)
rings=[(np.array([j['x'],j['z']]),j['r'],j['y'],j['main']) for j in J]
lane=union_all([LineString(P[np.arange(i,i+27)%n]).buffer(HW[np.arange(i,i+27)%n].max(),cap_style='flat') for i in range(0,n,25)])
annulus=union_all([Point(o).buffer(r+5.25).difference(Point(o).buffer(r-5.25)) for o,r,_,m in rings if m]);island=union_all([Point(o).buffer(r-5.3) for o,r,_,m in rings if m])
base=union_all([lane,annulus]);prepare(base)
streets=[]                                                             # [ancho, nombre, puntos cada 2 m]
for w,name,circ,ids_,q in ways:
    if not all(k in seen for k in ids_):
        keep=[k in seen for k in ids_]
        if sum(keep)<2:continue
        q=q[np.argmax(keep):len(keep)-np.argmax(keep[::-1])]
    d,i=main.query(q)
    if circ and any(np.hypot(*(q.mean(0)-o))<4 for o,*_ in rings):continue
    l=resample(q);d,i=main.query(l);t=np.gradient(l,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]
    along=np.abs((t*T[i]).sum(1));inring=np.min([np.hypot(*(l-o).T)-r for o,r,_,m in rings if m],axis=0)<4.5
    ok=~(((d<HW[i]+4.5)&(along>.82)|(d<HW[i]+11)&(along>.95))|(d<HW[i]-1)|inring)
    run=[]
    for a,p in zip(np.append(ok,False),np.vstack([l,l[-1:]])):
        if a:run.append(p);continue
        if len(run)>=3:streets.append([w,name,np.array(run)])
        run=[]
# El último carrer de Bellaterra acaba 3 m por encima de la carretera; para cerrar la vuelta se une con una rampa que no existe
b_=resample(bell);r_=np.vstack([b_[-32:],[[-2714.5,-2996]]]);streets.append([8,'',resample(gaussian_filter1d(resample(r_,1.),3,axis=0,mode='nearest'))])
band=union_all([LineString(p).buffer(w/2,cap_style='round' if w<7 else 'square') for w,_,p in streets])
allr=union_all([LineString(np.vstack([p,p[:1]])).buffer(4) for _,p in routes])
band=union_all([band,allr])
# esquinas redondeadas y bocas abiertas hasta el borde del circuito
fill=union_all([band,base]).buffer(5.5).buffer(-5.5).intersection(band.buffer(9))
S=union_all([band,fill]).difference(base.buffer(-.15)).difference(island).difference(roofs.buffer(.4)).buffer(-.4).buffer(.4)
far=base.buffer(14)
S=union_all([g for g in get_parts(S) if g.area>150 and not far.contains(g)]).simplify(.06);prepare(S)
print('calles',len(streets),'km',round(sum(len(p) for *_,p in streets)*2/1000,1),'área',round(S.area),'edificios pisados',round(band.intersection(roofs).area,1))

# --- rasante: sigue el terreno sin baches, llega a ras al circuito y casa en los cruces
def dem(path):
    b=Path(path).read_bytes().split(b'ncols')[-1].split(b'\n--')[0].split(b'\n',5);w,h,x,y,d=[float(a.split()[-1]) for a in b[:5]]
    a=np.array(b[5].split(),float).reshape(int(h),int(w))
    return lambda X,Z:map_coordinates(a,[h-.5-(41.502-(np.asarray(Z)-OZ)/111060-y)/d,(2.108+(np.asarray(X)-OX)/83490-x)/d],order=1,mode='nearest')
fine,wide=dem(raw/'uab.asc'),dem(raw/'uabfar.asc')
def natural(x,z):
    a=wide(x,z);k=np.clip(np.minimum(1060-abs(x-OX),950-abs(z-OZ))/120,0,1);return np.maximum(a+k*(fine(x,z)-a),0)
def edge(q):
    """cota del canto del circuito o del anillo más próximo"""
    d,i=main.query(q);u=np.clip(((q-P[i])*np.column_stack([-T[i,1],T[i,0]])).sum(1),-HW[i],HW[i]);y=Y[i]+R[i,4]*u-.05;e=d-HW[i]
    for o,r,h,m in rings:
        if m:k=np.hypot(*(q-o).T)-r-5.25;y=np.where(k<e,h-.03,y);e=np.minimum(e,k)
    return y,e
Q=np.vstack([p for *_,p in streets]);own=np.concatenate([[k]*len(p) for k,(*_,p) in enumerate(streets)]);N_=len(Q);rows=[];cols=[];vals=[];rhs=[];m_=0
def eq(ix,c,b,w):
    global m_
    ix=np.asarray(ix);k=len(ix)
    for j in range(ix.shape[1]):rows.append(np.arange(m_,m_+k));cols.append(ix[:,j]);vals.append(np.full(k,c[j])*w)
    rhs.append(np.broadcast_to(b,(k,))*w);m_+=k
k=np.arange(1,N_-1);k=k[(own[k-1]==own[k])&(own[k+1]==own[k])];eq(np.column_stack([k-1,k,k+1]),[1,-2,1],0,140)
eq(np.arange(N_)[:,None],[1],natural(*Q.T),1)
y,e=edge(Q);k=np.where(e<8)[0];eq(k[:,None],[1],y[k],60*(1-np.clip(e[k],0,8)/9))
t=cKDTree(Q);pr=t.query_pairs(9,output_type='ndarray');pr=pr[own[pr[:,0]]!=own[pr[:,1]]];d=np.hypot(*(Q[pr[:,0]]-Q[pr[:,1]]).T);eq(pr,[1,-1],0,np.where(d<4.5,20,3))
A=coo_matrix((np.concatenate(vals),(np.concatenate(rows),np.concatenate(cols))),shape=(m_,N_)).tocsr();H=spsolve((A.T@A).tocsc(),A.T@np.concatenate(rhs))
g=[np.abs(np.diff(H[own==k])).max()/2 for k in range(len(streets)) if (own==k).sum()>2];print('pendiente máx',round(max(g),3),'desmonte',round(np.abs(H-natural(*Q.T)).max(),2),round(np.abs(H-natural(*Q.T)).mean(),2))
def street_height(q):
    d,i=t.query(q,k=14);w=np.exp(-(d-d[...,:1])/1.6);w=np.where(np.isfinite(d),w,0);y=(H[np.minimum(i,N_-1)]*w).sum(-1)/w.sum(-1);a,e=edge(q);k=np.clip((e-1)/7,0,1);k=k*k*(3-2*k);return a*(1-k)+y*k,d[...,0]
# --- losetas de 2 m: talla de las calles
b=(D/'near.bin').read_bytes();tiles={};o=4
for _ in range(struct.unpack_from('<i',b)[0]):tiles[struct.unpack_from('<HH',b,o)]=np.frombuffer(b,'<u2',33*33,o+4).reshape(33,33).astype(float)/50;o+=4+33*33*2
old=len(tiles);X0,Z0=-4864,-5376;edges=S.boundary
for i in range(83):
    for j in range(95):
        c=Polygon([(X0+i*64,Z0+j*64),(X0+i*64+64,Z0+j*64),(X0+i*64+64,Z0+j*64+64),(X0+i*64,Z0+j*64+64)])
        if S.distance(c)>9:continue
        x,z=np.meshgrid(X0+i*64+np.arange(33)*2,Z0+j*64+np.arange(33)*2)
        a=tiles.get((i,j));a=natural(x,z) if a is None else a
        q=np.column_stack([x.ravel(),z.ravel()]);loc=S.intersection(c.buffer(12));e=np.array([loc.distance(Point(p)) for p in q]);y,_=street_height(q);d,k=main.query(q);dm=d-HW[k]
        f=np.clip((9-e)/6,0,1);f=f*f*(3-2*f)
        # el arcén del circuito solo se toca en las bocas
        f*=np.where(e<2.9,1,np.clip((dm-3.2)/4,0,1))
        under=np.array([dm<-.9]).ravel()|(annulus.buffer(-1.2).contains(Point(0,0)) if False else contains_xy(annulus.buffer(-1),*q.T))
        f=np.where(under,0,f);tiles[(i,j)]=a+(y.reshape(33,33)-a)*f.reshape(33,33)
(D/'near.bin').write_bytes(struct.pack('<i',len(tiles))+b''.join(struct.pack('<HH',*k)+(np.maximum(v,0)*50).round().astype('<u2').tobytes() for k,v in sorted(tiles.items())))
print('losetas',old,'→',len(tiles))

# --- rutas: centradas en su calle, con el ancho real y vallas donde el firme sigue hacia otro sitio
from scipy.ndimage import median_filter
paved=union_all([S,base]).buffer(.3).buffer(-.3).difference(island);prepare(paved)
def widths(p,nx):
    out=[]
    for q,v in zip(p,nx):
        r=[]
        for sg in(-1,1):
            u=0
            while u<9 and contains_xy(paved,*(q+v*sg*(u+.5))):u+=.5
            r.append(u)
        out.append(r)
    return np.array(out)
def barriers(corridor,area):
    rest=area.difference(corridor);rest=rest.buffer(-.9).buffer(1).intersection(area);out=[]
    for g in get_parts(rest):
        if g.is_empty or g.area<14 or corridor.buffer(4).contains(g):continue
        tips=[]
        for l in get_parts(line_merge(corridor.boundary.intersection(g.buffer(.25))) if not corridor.boundary.intersection(g.buffer(.25)).is_empty else MultiLineString()):
            if l.geom_type!='LineString' or l.length<1.4:continue
            c=np.array(l.simplify(.45).coords)
            for a,b in zip(c,c[1:]):
                if np.hypot(*(b-a))>.8:out.append(np.round([*a,*b],2).tolist())
            tips+=[c[0],c[-1]]
        # sin huecos entre dos tramos de valla de la misma boca
        for u in range(0,len(tips),2):
            for v in range(u+2,len(tips),2):
                a,b=min(((a,b) for a in tips[u:u+2] for b in tips[v:v+2]),key=lambda q:np.hypot(*(q[0]-q[1])))
                if .5<np.hypot(*(b-a))<4.5 and contains_xy(area,*((a+b)/2)) and not corridor.buffer(-.3).intersects(LineString([a,b])):out.append(np.round([*a,*b],2).tolist())
    return out
data=dict(routes=[],names=[],marks=[])
data['main']=barriers(union_all([lane.buffer(.9),annulus.buffer(2)]),paved);corr=[]
for name,p in routes:
    d,i=main.query(p);t_=np.roll(p,-1,0)-np.roll(p,1,0);t_/=np.linalg.norm(t_,axis=1)[:,None];on=d<1.6;w=HW[i]*2
    nx=np.column_stack([-t_[:,1],t_[:,0]]);l=median_filter(widths(p,nx),size=(31,1),mode='wrap');sh=np.where(on,0,np.clip((l[:,1]-l[:,0])/2,-3.5,3.5));sh=gaussian_filter1d(sh,9,mode='wrap');p=p+nx*sh[:,None]
    ww=np.where(on,w,np.clip(l.sum(1)-.3,7,11.5));ww=gaussian_filter1d(ww,7,mode='wrap');p=resample(p,2.,True);ww=np.interp(np.linspace(0,1,len(p)),np.linspace(0,1,len(ww)),ww)
    kv=curvature(p);kk=np.abs(kv);m=len(p);cost=np.array([kk[np.arange(s-25,s+45)%m].max()+.4*kk[np.arange(s-25,s+45)%m].mean() for s in range(m)]);s0=int(cost.argmin());p,ww,kv=[np.roll(a,-s0,axis=0) for a in(p,ww,kv)]
    c=union_all([LineString(p[np.arange(a,a+11)%m]).buffer(ww[np.arange(a,a+11)%m].max()/2+.9,cap_style='flat',join_style='round') for a in range(0,m,10)]);corr.append(c)
    data['routes'].append(dict(name=name,p=np.round(np.column_stack([p,ww]),2).ravel().tolist(),k=np.round(kv,5).tolist(),close=barriers(c,paved)))
    print(name,m*2,'m · radio mín',round(1/kk.max(),1),'ancho',ww.min().round(1),ww.max().round(1),'vallas',len(data['routes'][-1]['close']),'fuera de firme',round(union_all([LineString(p[np.arange(a,a+11)%m]).buffer(3) for a in range(0,m,10)]).difference(paved).area))
print('vallas del circuito',len(data['main']))
# --- exploración: vallas solo donde la calle sale del mapa
ends=set()
for a in graph:
    if a in seen and any(b not in seen for b in graph[a]):ends.add(a)
for w in root.findall('way'):
    tg={a.get('k'):a.get('v') for a in w.findall('tag')}
    if tg.get('highway') in WIDE and (tg.get('bridge') or tg.get('tunnel')):ends|={k for k in(w.findall('nd')[0].get('ref'),w.findall('nd')[-1].get('ref')) if k in seen}
free=[]
for k in ends:
    q=np.array(XY[k]);d,i=t.query(q)
    if d>3:continue
    c=np.where(own==own[i])[0];j=np.clip(i,c[0]+2,c[-1]-2);v=Q[min(j+2,c[-1])]-Q[max(j-2,c[0])];v/=np.hypot(*v);nx=np.array([-v[1],v[0]]);inward=np.sign(((Q[c].mean(0)-q)*v).sum()) or 1
    g=LineString([q+v*inward*2-nx*13,q+v*inward*2+nx*13]).intersection(S);g=min(get_parts(g),key=lambda l:l.distance(Point(q+v*inward*2)),default=None)
    if g is not None and g.length>2 and not any(np.hypot(*(np.mean(np.reshape(f,(2,2)),0)-q))<7 for f in free):
        a,b=np.array(g.coords)[[0,-1]];free.append(np.round([*(a-(b-a)/g.length*.6),*(b+(b-a)/g.length*.6)],2).tolist())
data['free']=free;print('salidas cerradas',len(free))
# --- nombres y línea central discontinua
every=cKDTree(Q)
for k,(w,name,p) in enumerate(streets):
    if name:data['names']+=[[name,*np.round(q,0).astype(int).tolist()] for q in p[::12]]
    if w<7.5:continue
    run=[]
    for q in np.vstack([p,[1e6,1e6]]):
        ok=q[0]<1e5 and near(q)>14 and all(own[j]==k for j in every.query_ball_point(q,8.5)) and all(np.hypot(*(q-o))>r+16 for o,r,_,m in rings if m)
        if ok:run.append(q);continue
        if len(run)>8:data['marks'].append(np.round(run,2).ravel().tolist())
        run=[]
data['net']=[]
for *_,p in streets:
    v=np.gradient(p,axis=0)
    for q,u in list(zip(p,v))[1::4]:
        if S.distance(Point(q))<.5:data['net']+=[round(float(q[0]),1),round(float(q[1]),1),round(float(np.arctan2(-u[0],-u[1])),2)]
# --- malla del firme: celdas de 4 m recortadas al borde, con la distancia al canto
vert={};tri=[];x0,z0,x1,z1=S.bounds;gx,gz=np.floor(x0/4)*4,np.floor(z0/4)*4
def vid(q):
    k=(round(q[0],2),round(q[1],2));return vert.setdefault(k,len(vert))
from shapely import constrained_delaunay_triangles,box
parts=list(get_parts(S))
for g in parts:
    prepare(g);a,b,c,d=g.bounds
    for x in np.arange(np.floor(a/4)*4,c,4):
        for z in np.arange(np.floor(b/4)*4,d,4):
            cell=box(x,z,x+4,z+4)
            if g.contains(cell):
                v=[vid(q) for q in((x,z),(x+4,z),(x+4,z+4),(x,z+4))];tri+=[(v[0],v[2],v[1]),(v[0],v[3],v[2])];continue
            for q in get_parts(g.intersection(cell)):
                if q.geom_type!='Polygon' or q.area<.01:continue
                for h in get_parts(constrained_delaunay_triangles(q)):
                    c3=np.array(h.exterior.coords[:3]);a_,b_=c3[1]-c3[0],c3[2]-c3[0];s=a_[0]*b_[1]-a_[1]*b_[0]
                    if abs(s)<1e-3:continue
                    v=[vid(r) for r in c3];tri.append(tuple(v) if s<0 else (v[0],v[2],v[1]))
V=np.array(list(vert));ed=np.array([min(4.,edges.distance(Point(q))) for q in V]);tri=np.array(tri)
(D/'carrers.bin').write_bytes(struct.pack('<ii',len(V),len(tri))+V.astype('<f4').tobytes()+tri.astype('<u2' if len(V)<65536 else '<u4').tobytes()+(ed*60).astype('u1').tobytes())
print('malla',len(V),len(tri),(D/'carrers.bin').stat().st_size)

# --- apartar lo que queda en medio
inside=lambda e:(lambda g:(prepare(g),lambda x,z:bool(contains_xy(g,x,z)))[1])(S.buffer(e))
hit=inside(.8);cnt=collections.Counter()
b=(D/'trees.bin').read_bytes();tr=np.frombuffer(b,np.uint8).reshape(-1,10);xy=np.frombuffer(b,'<u2').reshape(-1,5)[:,:2]/10+[X0,Z0];keep=~contains_xy(S.buffer(1.2),*xy.T);cnt['árboles']=int((~keep).sum());(D/'trees.bin').write_bytes(tr[keep].tobytes())
def lamp(o):
    i=min(n-1,round(o[3]/2));return [P[i]+np.array([-T[i,1],T[i,0]])*o[4]*(HW[i]+e) for e in(1.5,2.5,4)]
def drop(l,f,k):
    out=[v for v in l if not f(v)];cnt[k]+=len(l)-len(out);return out
world['objects']=drop(world['objects'],lambda o:o[0]=='lamp' and any(hit(*q) for q in lamp(o)),'farolas')
world['parking']=drop(world['parking'],lambda v:any(hit(v[0]+a*np.sin(-v[2]),v[1]+a*np.cos(v[2])) for a in(-2,0,2)) or S.distance(Point(v[:2]))<1.6,'aparcados')
det['items']=drop(det['items'],lambda v:hit(v[1],v[2]),'mobiliario');det['lamps']=drop(det['lamps'],lambda v:hit(*v[:2]),'luces');det['bays']=drop(det['bays'],lambda v:any(hit(*q) for q in v),'plazas');det['columns']=drop(det['columns'],lambda v:hit(*v[:2]),'columnas')
nf=[]
for l in det['fence']:
    run=[]
    for q in l+[None]:
        if q is not None and not hit(*q[:2]):run.append(q);continue
        if len(run)>1:nf.append(run)
        run=[]
det['fence']=nf
for v in det['pitch']:
    a=Polygon(v[1]).buffer(0).intersection(S).area
    if a>1:print('pista pisada',v[0],round(a))
for v in det['steps']:
    if LineString(v[0]).intersects(S):print('escalera en calle',v)
roads=[]
for k,w,c in world['roads']:
    l=LineString(np.reshape(c,(-1,2))).difference(S.buffer(1.5)) if len(c)>=4 else None
    for g in ([] if l is None or l.is_empty else get_parts(l)):
        if g.length>4:roads.append([k,w,np.round(np.array(g.segmentize(4).coords),2).ravel().tolist()])
world['roads']=roads
# las colas de los ramales cerrados, enteras dentro del firme
# (los ramales sin calle detrás, como el soterrado del Eix Central, siguen con su valla y su cola fijas)
data['stubs']=[]
for k,j in enumerate(J):
    for g in j['exits']:
        q=np.array([j['x'],j['z']])+(j['r']+7.25)*np.array([np.cos(np.radians(g)),np.sin(np.radians(g))])
        if j['main'] and not any(LineString(np.reshape(c,(2,2))).distance(Point(q))<5 for c in data['main']):data['stubs'].append([k,g,*np.round(q,1).tolist()])
print('ramales sin calle',data['stubs'])
Sq=S.buffer(.4);prepare(Sq);qs=[]
for q in vida['queues']:
    if any(np.hypot(q[0][1]-g[2],q[0][2]-g[3])<9 for g in data['stubs']):qs.append(q);continue
    l=[]
    for v in q:
        h,wd=(5.9,1.25) if v[0]==2 else (2.1,.85);dx,dz=np.sin(v[3]),np.cos(v[3])
        if all(contains_xy(Sq,v[1]+dx*h*a-dz*wd*b,v[2]+dz*h*a+dx*wd*b) for a in(-1,0,1) for b in(-1,1)):l.append(v)
        elif l:break
    if l:qs.append(l)
print('colas',[len(q) for q in vida['queues']],'→',[len(q) for q in qs]);vida['queues']=qs
# quien estaba tras las vallas del circuito solo sale cuando esas vallas están
for v in vida['spots']:
    if hit(v[1],v[2]) or v[0]==3:v.append(1)
cnt['gente en la calzada']=sum(len(v)>4 for v in vida['spots'])
vida['walks']=[[k,l] for k,l in vida['walks'] if k or np.mean([hit(*q) for q in l])<.25]
# público y comisarios de las otras rutas
rg=np.random.default_rng(5)
for r,c in zip(data['routes'],corr):
    r['people']=[]
    for a,b,x,z in r['close']:
        A_,B_=np.array([a,b]),np.array([x,z]);v=B_-A_;L=np.hypot(*v);v/=L;nn=np.array([-v[1],v[0]])
        if L<3:continue
        if c.contains(Point((A_+B_)/2+nn*1.2)):nn=-nn
        for u in np.arange(.6,L-.4,.85):
            if rg.random()<.5:
                q=A_+v*u+nn*rg.uniform(.7,1.5)
                if not c.contains(Point(q)) and roofs.distance(Point(q))>.6:f=-nn+v*rg.uniform(-.4,.4);r['people'].append([2 if len(r['people'])%6 else 3,*np.round(q,2).tolist(),round(float(np.arctan2(*f)),2)])
print(dict(cnt),'público',[len(r['people']) for r in data['routes']])
# --- aceras del circuito abiertas en las bocas
stored=R[:-1]
beyond=S.difference(base.buffer(11)).buffer(4)
world['pavements']=pavements(stored[:,:2]-OFF,stored[:,3],OFF,[__import__('shapely').affinity.translate(g,-OX,-OZ) for g in get_parts(S.intersection(base.buffer(16)))],__import__('shapely').affinity.translate(beyond,-OX,-OZ))
# --- suelos: el mapa crece hacia Bellaterra y pinta calzada y acera
from PIL import Image,ImageDraw
im=np.asarray(Image.open(D/'sols.webp').convert('RGB'));sx,sz,sw,sh=det['sols'];assert sx>-3200,'estos datos ya llevan las calles: vuelve a ejecutar uab.py, uab_detall.py y uab_vida.py'
px=sw/im.shape[1];add=round(345/px);im=np.pad(im,((0,0),(add,0),(0,0)));sx-=add*px;K=3
def raster(g):
    m=Image.new('L',(im.shape[1]*K,im.shape[0]*K));dr=ImageDraw.Draw(m);f=lambda c:[((x-sx)/px*K,(z-sz)/px*K) for x,z in c]
    for p in get_parts(g):
        if p.geom_type!='Polygon':continue
        h=Image.new('L',m.size) if False else None;dr.polygon(f(p.exterior.coords),fill=255)
        for r in p.interiors:dr.polygon(f(r.coords),fill=0)
    return np.asarray(m.resize((im.shape[1],im.shape[0]),Image.BOX)).astype(int)
im=im.astype(int);wide_=union_all([LineString(p).buffer(w/2+1.9,cap_style='flat') for w,_,p in streets if w>7]);side=raster(union_all([wide_.difference(S.buffer(.1)).difference(base.buffer(5)).difference(roofs)]));car=raster(S)
im[...,1]=np.maximum(im[...,1],side);im[...,0]=np.where(side>127,0,im[...,0]);im[...,0]=np.maximum(im[...,0],car);im[...,1]=np.minimum(im[...,1],255-car);im[...,2]=np.minimum(im[...,2],255-np.maximum(car,side))
Image.fromarray(im.astype(np.uint8)).save(D/'sols.webp',lossless=True,method=6);det['sols']=[round(sx,3),sz,round(im.shape[1]*px,3),sh]
for f,v in(('world',world),('detall',det),('vida',vida),('carrers',data)):(D/(f+'.json')).write_text(json.dumps(v,separators=(',',':'),ensure_ascii=False))
print('carrers.json',(D/'carrers.json').stat().st_size,'sols',im.shape,(D/'sols.webp').stat().st_size)
