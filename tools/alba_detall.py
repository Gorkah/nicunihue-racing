"""Detalle del Parc de l'Alba: firme sin costuras, aceras, pasos, suelos, arbolado, vías y recorridos del tráfico.
python tools/alba_detall.py DIRECTORIO (el mismo alba.osm que usa tools/alba.py; ejecútalo después).
Necesita NumPy, SciPy, Shapely 2.1 y Pillow. Coordenadas en metros desde 41.502 N, 2.108 E."""
import sys,json,struct
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw
from shapely.geometry import LineString,Polygon,Point,box
from shapely import union_all,get_parts,prepare,contains_xy,constrained_delaunay_triangles,distance,points
raw,out=Path(sys.argv[1]),Path(__file__).resolve().parent.parent/'data/uab'
base=json.loads((out/'alba.json').read_text());rng=np.random.default_rng(7845)
root=ET.parse(raw/'alba.osm').getroot();tags=lambda e:{t.get('k'):t.get('v') for t in e.findall('tag')}
N={n.get('id'):((float(n.get('lon'))-2.108)*83490,(41.502-float(n.get('lat')))*111060) for n in root.findall('node')}
W={int(w.get('id')):(tags(w),np.array([N[n.get('ref')] for n in w.findall('nd') if n.get('ref') in N])) for w in root.findall('way')}
AREA=box(-300,890,752,2128)
line=lambda i:W[i][1]
def poly(i):
    p=line(i);return Polygon(p).buffer(0) if len(p)>3 else Polygon()
def find(k,*v):return [(i,t,p) for i,(t,p) in W.items() if t.get(k) and (not v or t[k] in v) and len(p)>1]
def resample(p,step):
    p=np.asarray(p,float);s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];n=max(1,round(s[-1]/step));u=np.linspace(0,s[-1],n+1);return np.column_stack([np.interp(u,s,p[:,0]),np.interp(u,s,p[:,1])])
r2=lambda p:np.round(p,2).tolist()

# --- calles: grupos por calzada, con el radio de bordillo en las esquinas
def road(ids,w):return union_all([LineString(line(i)).buffer(w/2,cap_style='round',join_style='round') for i in ids])
SB=[51459689,175673961,136440995,1040267959,1235156818,1410238601];NB=[175673959,51459694,1009639106,1235156809,1040267957,1040260778,136440993]
G={'sb':(road(SB,8.4),'av'),'nb':(road(NB,8.4),'av'),
 'castell':(road([292519652,596515569,1415622527,1235156811,1235156819,1235156810],10),'ring'),
 'sinc':(road([136440996,663253348,1235156815,1235156816,1235156817,1375916632,1375916633],11),'ring'),
 'creu':(road([158619973],9),'st'),'est':(road([539385758,539385759],9),'st'),'est2':(road([1040267958,539385760,449458983],9),'st'),
 'llum':(road([157394933,368613631,368613634,195592741,1271073525,966048477],8.6),'st'),'oest':(road([345264041],8),'st'),
 'bpa':(road([167462807,634310241,634310240],8),'bp'),'bpb':(road([167462813,634310242,634310243],8),'bp'),
 'bpc':(road([136440986],8),'bp'),'bpd':(road([136440990],8),'bp'),'verd':(road([634310491],7),'st')}
extra=union_all([LineString([[160,1263],[173,1264]]).buffer(4.5),LineString([[270,1934],[278,1959],[282,1971]]).buffer(4.5)])
names=list(G);R=union_all([g for g,_ in G.values()]+[extra])
near=lambda a,b:G[a][0].distance(G[b][0])<.1
fil=[]
for i,a in enumerate(names):
    for b in names[i+1:]:
        if {a,b}=={'sb','nb'} or {a[:2],b[:2]}=={'bp'} or not near(a,b):continue
        u=union_all([G[a][0],G[b][0]]);c=u.buffer(6).buffer(-6).difference(u);fil+= [q for q in get_parts(c) if q.area<260]
R=union_all([R]+fil).buffer(.02).buffer(-.02)
clip=box(-296,893.4,750,2126);R=R.intersection(clip);R=max(get_parts(R),key=lambda g:g.area)
R=Polygon(R.exterior,[h for h in R.interiors if Polygon(h).area>14]).simplify(.03)
print('firme',round(R.area),'m2, islas',[round(Polygon(h).area) for h in R.interiors])
edges=union_all([R.exterior,*R.interiors])

# --- malla recortada: celdas, con la distancia al canto
def mesh(S,C):
    vert={};tri=[]
    def vid(q):return vert.setdefault((round(q[0],2),round(q[1],2)),len(vert))
    for g in get_parts(S):
        if g.geom_type!='Polygon' or g.area<.05:continue
        prepare(g);a,b,c,d=g.bounds
        for x in np.arange(np.floor(a/C)*C,c,C):
            for z in np.arange(np.floor(b/C)*C,d,C):
                cell=box(x,z,x+C,z+C)
                if not g.intersects(cell):continue
                if g.contains(cell):
                    v=[vid(q) for q in((x,z),(x+C,z),(x+C,z+C),(x,z+C))];tri+=[(v[0],v[2],v[1]),(v[0],v[3],v[2])];continue
                for q in get_parts(g.intersection(cell)):
                    if q.geom_type!='Polygon' or q.area<.004:continue
                    for h in get_parts(constrained_delaunay_triangles(q)):
                        c3=np.array(h.exterior.coords[:3]);e,f=c3[1]-c3[0],c3[2]-c3[0];s=e[0]*f[1]-e[1]*f[0]
                        if abs(s)<1e-4:continue
                        v=[vid(r) for r in c3];tri.append(tuple(v) if s<0 else (v[0],v[2],v[1]))
    return np.array(list(vert)),np.array(tri)

roofs=union_all([poly(i) for i,t,p in find('building')]).intersection(AREA)
# --- aceras: anchas en la avenida y las calles nuevas; las medianas son arriates con bordillo
wide=union_all([G['sb'][0].buffer(4.6),G['nb'][0].buffer(4.6),G['est'][0].buffer(4.4),G['est2'][0].buffer(4.4),G['creu'][0].buffer(3.4),G['llum'][0].buffer(3),G['oest'][0].buffer(2.4),G['castell'][0].buffer(5)]).union(union_all([G['sinc'][0].buffer(3.2)]))
isles=[Polygon(h) for h in R.interiors];beds=[];round_=[]
for g in isles:
    thin=g.buffer(-4.2).area<g.area*.12
    (beds if thin and g.area<6000 else round_).append(g) if g.area<9000 else None
blocks=[g for g in isles if g.area>=9000];beds_=union_all(beds) if beds else Polygon()
disc=[g for g in round_ if g.area<8000];print('medianas',[round(g.area) for g in beds],'rotondas',[(round(g.area),r2(g.centroid.coords[0])) for g in disc],'manzanas',len(blocks))
walk=wide.difference(R).difference(roofs.buffer(.3)).difference(union_all(beds+disc)).intersection(box(-296,896,750,2126))
walk=union_all([g for g in get_parts(walk.buffer(-.35).buffer(.35)) if g.area>12]).simplify(.04)
rim=union_all([g.difference(g.buffer(-1.5)) for g in disc])
walk=union_all([walk,rim])
# --- pasos de peatones: nodos de OSM llevados al eje de la calzada más próxima
axes=[];ayaw=[];ahw=[];aown=[]
for i,(nm,ids,w) in enumerate([('sb',SB,8.4),('nb',NB,8.4),('castell',[292519652,596515569,1415622527,1235156811,1235156819,1235156810],10),('sinc',[136440996,663253348,1235156815,1235156816,1235156817,1375916632,1375916633],11),('creu',[158619973],9),('est',[539385758,539385759],9),('est2',[1040267958,539385760],9),('llum',[157394933,368613631,368613634,195592741,1271073525],8.6),('oest',[345264041],8),('bp',[167462807,634310241,634310240,167462813,634310242,634310243,136440986,136440990],8),('verd',[634310491],7)]):
    for k in ids:
        p=resample(line(k),.5);v=np.gradient(p,axis=0)
        axes.append(p);ayaw.append(np.arctan2(v[:,0],v[:,1]));ahw.append(np.full(len(p),w/2));aown+= [nm]*len(p)
axes=np.vstack(axes);ayaw=np.concatenate(ayaw);ahw=np.concatenate(ahw);aown=np.array(aown);tree=cKDTree(axes)
cross=[]
for n in root.findall('node'):
    t=tags(n)
    if t.get('highway')!='crossing':continue
    q=np.array(N[n.get('id')])
    if not AREA.contains(Point(q)):continue
    d,i=tree.query(q)
    if d>5:continue
    c=axes[i];yaw=ayaw[i];nx=np.array([np.cos(yaw),-np.sin(yaw)])
    l=LineString([c-nx*14,c+nx*14]).intersection(R);l=min(get_parts(l),key=lambda g:g.distance(Point(c)),default=None)
    if l is None or l.is_empty or l.length<2 or l.length>16 or any(np.hypot(*(np.array(k[:2])-c))<3.4 for k in cross):continue
    m=np.array(l.interpolate(.5,normalized=True).coords[0]);cross.append([round(m[0],2),round(m[1],2),round(float(yaw),3),round(l.length,2),1 if t.get('crossing')=='traffic_signals' else 0,str(aown[i])])
print('pasos',len(cross))
zeb=np.array([k[:2] for k in cross]);zt=cKDTree(zeb)
# --- línea central discontinua, fuera de cruces y pasos
marks=[];stopl=[]
others=lambda k:union_all([g for n,(g,_) in G.items() if n!=k])
for k,ids in [('sb',SB),('nb',NB),('creu',[158619973]),('est',[539385758,539385759]),('est2',[1040267958]),('llum',[157394933,368613631,368613634,195592741]),('oest',[345264041]),('bpa',[167462807,634310241]),('bpb',[167462813,634310243]),('bpc',[136440986]),('bpd',[136440990])]:
    o=others(k).buffer(5);prepare(o)
    for i in ids:
        p=resample(line(i),1.);run=[]
        for q in [*p,None]:
            ok=q is not None and clip.contains(Point(q)) and zt.query(q)[0]>6 and not o.contains(Point(q))
            if ok:run.append(q);continue
            if len(run)>8:marks.append(np.round(run,2).ravel().tolist())
            run=[]
# --- farolas y arbolado de calle: alcorques en la acera, alternados con las farolas
R0=R.buffer(.35);prepare(R0);walkP=walk.buffer(.05);prepare(walkP);trees=[];lamps=[]
solid=roofs.buffer(2.4);prepare(solid)
def row(ids,w,off,step,lamp,phase=0,kind=1,h=(4.6,6.4),sides=(-1,1)):
    for i in ids:
        p=resample(line(i),1.);v=np.gradient(p,axis=0);v/=np.hypot(*v.T)[:,None]
        for sd in sides:
            for j in range(4,len(p)-4):
                q=p[j]+np.array([-v[j,1],v[j,0]])*sd*(w/2+off)
                if not contains_xy(walkP,*q) or contains_xy(R0,*q) or zt.query(q)[0]<9:continue
                jj=j+phase+(step//2 if sd>0 else 0)
                if lamp and (jj%lamp)==step//2:
                    a=p[j]+np.array([-v[j,1],v[j,0]])*sd*(w/2+.7)
                    if contains_xy(walkP,*a):lamps.append([*np.round(a,2).tolist(),round(float(np.arctan2(-(p[j]-a)[1],(p[j]-a)[0])),3)])
                elif jj%step==0:trees.append((q[0],q[1],kind,rng.uniform(*h),1))
row(SB[2:],8.4,1.5,8,32,sides=(1,-1));row(NB[2:],8.4,1.5,8,32,sides=(1,-1));row([539385758,539385759],9,1.5,8,32,h=(2.9,3.8));row([1040267958],9,1.5,8,32,h=(3.4,4.4));row([158619973],9,1.4,8,32);row([157394933,368613631,368613634,195592741],8.6,1.3,8,32);row([345264041],8,1.2,9,36,h=(3.6,5))
def thin(l,d):
    keep=[]
    for q in l:
        if all(np.hypot(q[0]-k[0],q[1]-k[1])>=d for k in keep[-400:]):keep.append(q)
    return keep
lamps=thin(lamps,14);lt=cKDTree([l[:2] for l in lamps]);trees=[t for t in thin(trees,5) if lt.query(t[:2])[0]>2.6];street=len(trees)
print('árboles de calle',street,'farolas',len(lamps))
# --- suelos: R asfalto, G losa, B césped; R+B tierra removida
minor=[LineString(p).buffer(2.9 if t.get('service')!='parking_aisle' else 3) for i,t,p in find('highway','service')]
park=[poly(i) for i,t,p in find('amenity','parking')]
asph=union_all(minor+park+[LineString(line(51459692)).buffer(3),LineString(line(51459693)).buffer(3)]).intersection(AREA)
foot=union_all([LineString(p).buffer(1.25) for i,t,p in find('highway','footway','steps') ]+[LineString(p).buffer(1.1) for i,t,p in find('highway','cycleway')]).intersection(AREA)
def apron(i,e):return poly(i).buffer(e,join_style='mitre')
slab=union_all([apron(539385757,4.5),apron(526139234,5),apron(1293278737,5),apron(368613614,7),apron(136441350,4),apron(368613622,5),apron(1560519647,3),apron(158701157,4),Point(163,1696).buffer(93)])
yard=union_all([apron(1077624989,7),apron(1077624991,14),apron(1560519647,13),apron(1077624990,8)])
lawn=union_all([poly(i) for i,t,p in find('landuse','grass')]+[poly(i) for i,t,p in find('leisure','garden','park')]+[poly(i) for i,t,p in find('landuse','meadow')]+[apron(539385757,20),apron(526139234,16)]+disc)
site=Polygon([(58,1296),(158,1282),(176,1322),(164,1400),(118,1472),(96,1440),(56,1408)])
track=union_all([LineString(p).buffer(1.7) for i,t,p in find('highway','track','path','construction')]).intersection(AREA)
earth=union_all([site,track.difference(slab)])
px=.72;bx,bz,bw,bh=-304,880,1060,1252;wd,ht=round(bw/px),round(bh/px);K=3
def raster(g):
    m=Image.new('L',(wd*K,ht*K));dr=ImageDraw.Draw(m);f=lambda c:[((x-bx)/px*K,(z-bz)/px*K) for x,z in c]
    for p in get_parts(g):
        if p.geom_type!='Polygon':continue
        dr.polygon(f(p.exterior.coords),fill=255)
        for h in p.interiors:dr.polygon(f(h.coords),fill=0)
    return np.asarray(m.resize((wd,ht),Image.BOX)).astype(int)
A=raster(union_all([asph,yard,R]).difference(union_all([slab.difference(asph),walk])));S=raster(union_all([slab,foot,walk]).difference(union_all([asph,yard,R])));L=raster(lawn);E_=raster(earth.difference(union_all([R,walk])))
S=np.minimum(S,255-A);E_=np.minimum(E_,255-np.maximum(A,S));L=np.minimum(L,255-np.maximum(np.maximum(A,S),E_))
im=np.stack([np.maximum(A,E_),S,np.maximum(L,E_)],-1).astype(np.uint8)
Image.fromarray(im).save(out/'alba-sols.webp',lossless=True,method=6)
# --- vegetación: lo que dice el mapa y lo que se ve en la ortofoto
stop=union_all([R.buffer(1.2),walk.buffer(.4),asph.buffer(.6),yard,slab,foot,earth.buffer(.8),roofs.buffer(2.2)]);prepare(stop)
old=np.fromfile(out/'trees.bin','<u2').reshape(-1,5)[:,:2]/10-[2656,3040];old=old[old[:,1]>860];ot=cKDTree(old)
def scatter(g,dens,mix,gap=2.2):
    g=g.intersection(AREA)
    if g.is_empty:return
    a,b,c,d=g.bounds;n=int((c-a)*(d-b)*dens);P=np.column_stack([rng.uniform(a,c,n),rng.uniform(b,d,n)]);ok=contains_xy(g,*P.T)&~contains_xy(stop,*P.T);P=P[ok&(ot.query(P)[0]>gap)] if len(P) else P
    for q in P:
        k,lo,hi=mix[rng.integers(len(mix))];trees.append((q[0],q[1],k,rng.uniform(lo,hi),0))
OAK=(1,5,8.5);PINE=(0,7,12);BUSH=(2,1,2.4);POP=(3,7,13);SMALL=(2,.7,1.3)
torrent=LineString(line(711294706)).buffer(15).union(LineString(line(368613646)).buffer(9))
for i in (94696732,158701171,158701174,158701184,158701190,158701211):
    if i in W:scatter(poly(i),.016,[OAK,OAK,PINE,PINE,BUSH])
scatter(torrent,.05,[POP,BUSH,BUSH,BUSH,OAK,POP])
for i,t,p in find('natural','scrub'):scatter(poly(i).difference(torrent),.013,[BUSH,BUSH,BUSH,OAK,SMALL])
for i,t,p in find('natural','grassland'):scatter(poly(i).difference(torrent),.0035,[BUSH,SMALL,SMALL,OAK])
scatter(poly(747246974),.02,[PINE,OAK,BUSH])
for i in (158701121,158701139,158701165,158701237,158701134):scatter(poly(i),.012,[OAK,PINE,BUSH,OAK])
g=poly(151249290).buffer(-3);a,b,c,d=g.bounds;an=.47
for u in np.arange(-260,260,7):
    for v in np.arange(-260,260,7):
        x=(a+c)/2+u*np.cos(an)-v*np.sin(an)+rng.normal(0,.3);z=(b+d)/2-u*np.sin(an)-v*np.cos(an)+rng.normal(0,.3)
        if g.contains(Point(x,z)) and not contains_xy(stop,x,z):trees.append((x,z,1,rng.uniform(2.6,3.8),0)) # olivar
for n in root.findall('node'):
    if tags(n).get('natural')=='tree':
        q=N[n.get('id')]
        if AREA.contains(Point(q)):trees.append((*q,1,rng.uniform(3.4,5.5),0))
for i,t,p in find('natural','tree_row'):
    if i in(1077515975,1077515976):continue
    for q in resample(p,7):
        if AREA.contains(Point(q)) and not contains_xy(R0,*q):trees.append((*q,1,rng.uniform(4.6,6.4),0))
for i in(158701103,158701147):
    for q in resample(line(i),2.6):
        if AREA.contains(Point(q)) and not contains_xy(stop,*q):trees.append((*(q+rng.normal(0,.35,2)),2,rng.uniform(1.6,2.8),0))
# aparcamiento de ALBA: hileras de plazas con árboles entre medias, como en la ortofoto
pk=poly(345264039);prepare(pk);bays=[];ang=np.arctan2(1758-1820,372-245);ux=np.array([np.cos(ang),np.sin(ang)]);nz=np.array([-ux[1],ux[0]]);cc=np.array(pk.centroid.coords[0])
inner=pk.buffer(-3.2).difference(union_all([LineString(line(i)).buffer(2.7) for i in(195592740,195592750,195592751,195592744)]));prepare(inner)
for v in np.arange(-60,60,1.):
    pass
for k,v0 in enumerate(np.arange(-46,47,17.)):
    for sd in(-1,1):
        for u in np.arange(-70,70,2.6):
            q=cc+ux*u+nz*(v0+sd*2.7)
            if contains_xy(inner,*q) and contains_xy(inner,*(q+nz*sd*1.6)):bays.append([*np.round(q,2).tolist(),round(float(np.arctan2(nz[0]*sd,nz[1]*sd)),3)])
    for u in np.arange(-70,70,7.8):
        q=cc+ux*u+nz*v0
        if contains_xy(inner,*q):trees.append((*q,1,rng.uniform(3.4,4.8),1))
print('árboles',len(trees),np.bincount([t[2] for t in trees]),'plazas',len(bays))
# --- vías del tren (ancho ibérico) al este de la AP-7
rail=[]
for i,t,p in find('railway','rail'):
    l=LineString(p).intersection(box(236,640,702,952))
    for g in get_parts(l):
        if g.geom_type=='LineString' and g.length>20:rail.append([i,r2(resample(g.coords,10))])
print('vías',[(i,len(p)) for i,p in rail])
# --- calzadas de la AP-7 y la B-30, encadenadas, para su tráfico
hw=[(int(t.get('lanes',2)),p) for i,t,p in find('highway','motorway','trunk') if t.get('oneway')=='yes' and p[:,1].max()>640]
used=set();chains=[]
ends={i:(tuple(np.round(p[0],1)),tuple(np.round(p[-1],1))) for i,(l,p) in enumerate(hw)}
for i in range(len(hw)):
    if i in used or any(ends[j][1]==ends[i][0] for j in range(len(hw)) if j!=i):continue
    c=[i];used.add(i)
    while True:
        n=[j for j in range(len(hw)) if j not in used and ends[j][0]==ends[c[-1]][1]]
        if not n:break
        c.append(n[0]);used.add(n[0])
    chains.append((min(hw[j][0] for j in c),np.vstack([hw[j][1][(1 if k else 0):] for k,j in enumerate(c)])))
WIN=box(-560,520,480,1120);via=[]
for l,p in chains:
    g=LineString(p).intersection(WIN)
    for q in get_parts(g):
        if q.geom_type=='LineString' and q.length>220:via.append([l,r2(resample(q.coords,12))])
print('autopista',[(l,len(p)*12) for l,p in via])
# --- recorridos del tráfico: bucles por la derecha, con las calzadas de la avenida en su sentido
P=lambda i,rev=False:(line(i)[::-1] if rev else line(i))
def cut(p,a=None,b=None):
    j=0 if a is None else int(np.argmin(np.hypot(*(p-a).T)));k=len(p)-1 if b is None else int(np.argmin(np.hypot(*(p-b).T)));return p[j:k+1] if j<=k else p[k:j+1][::-1]
fine=lambda i,rev=False:resample(P(i,rev),1.)
def loop(parts,w):
    p=np.vstack(parts);keep=[p[0]]
    for q in p[1:]:
        if np.hypot(*(q-keep[-1]))>.4:keep.append(q)
    p=resample(np.array(keep+[keep[0]]),2.)[:-1];s=p.copy();n=len(p);k=np.exp(-.5*(np.arange(-6,7)/2.6)**2);k/=k.sum()
    s=sum(k[j+6]*np.roll(p,-j,0) for j in range(-6,7));s=resample(np.vstack([s,s[:1]]),2.)[:-1];n=len(s)
    v=(np.roll(s,-2,0)-np.roll(s,2,0));a=np.unwrap(np.arctan2(v[:,0],v[:,1]));cv=np.gradient(a)/2;cv[[0,-1]]=0
    return dict(p=np.round(np.column_stack([s,np.full(n,w)]),2).ravel().tolist(),k=np.round(cv,5).tolist())
def arc(c,rad,a,b,cw):
    a,b=(np.arctan2(q[0]-c[0],q[1]-c[1]) for q in(a,b));d=(b-a)%(2*np.pi) if not cw else -((a-b)%(2*np.pi));t=a+np.linspace(0,d,max(4,int(abs(d)*rad/2)));return np.column_stack([c[0]+rad*np.sin(t),c[1]+rad*np.cos(t)])
sb=np.vstack([fine(i) for i in(136440995,1040267959,1235156818,1410238601)]);nb=np.vstack([fine(i) for i in(136440993,1040260778,1040267957)]+[fine(1235156809,True) if np.hypot(*(line(1235156809)[0]-line(1040267957)[-1]))>5 else fine(1235156809)]+[fine(1009639106,True) if np.hypot(*(line(1009639106)[0]-np.array([148,1091])))>9 else fine(1009639106)])
cr=np.mean([[89,990],[178,1070]],0);cA=np.array(disc[0].centroid.coords[0]);cB=np.array(disc[1].centroid.coords[0])
if cA[1]>cB[1]:cA,cB=cB,cA
rad=lambda c,g:np.median(np.hypot(*(np.vstack(g)-c).T))
RA=rad(cA,[line(i) for i in(292519652,1235156819)]);RB=rad(cB,[line(136440996)])
print('rotondas',cA.round(1),round(RA,1),cB.round(1),round(RB,1),'sb',sb[0].round(),sb[-1].round(),'nb',nb[0].round(),nb[-1].round())
def round_sense(c,ids):
    s=0
    for i in ids:
        p=line(i)-c;s+=np.sum(p[:-1,0]*p[1:,1]-p[:-1,1]*p[1:,0])
    return s
sA=round_sense(cA,[292519652,1235156819]);sB=round_sense(cB,[136440996]);print('giro',sA,sB)
cw=lambda s:s>0 # en estas coordenadas (z hacia el sur) un giro antihorario visto desde arriba da área negativa
def ringarc(c,r,a,b,s):
    a,b=(np.arctan2(q[1]-c[1],q[0]-c[0]) for q in(a,b));d=(b-a)%(2*np.pi) if s>0 else -((a-b)%(2*np.pi));t=a+np.linspace(0,d,max(4,int(abs(d)*r)));return np.column_stack([c[0]+r*np.cos(t),c[1]+r*np.sin(t)])
trim=4
ways=[]
ways.append(dict(name='avinguda',narrow=0,**loop([sb[trim:-trim],ringarc(cB,RB,sb[-1],nb[0],sB),nb[trim:-trim],ringarc(cA,RA,nb[-1],sb[0],sA)],8.4)))
J1=np.array([167,1264]);J2=np.array([357,1492])
creu=fine(158619973);creu=creu if np.hypot(*(creu[0]-J1))<np.hypot(*(creu[-1]-J1)) else creu[::-1]
oest=fine(345264041);oest=oest if np.hypot(*(oest[0]-creu[-1]))<np.hypot(*(oest[-1]-creu[-1])) else oest[::-1]
ll=np.vstack([fine(i) for i in(157394933,368613631,368613634)]);ll=ll if ll[0,0]<ll[-1,0] else ll[::-1]
nbj=cut(nb,J2+[7,-2],J1+[6,2]);ways.append(dict(name='creu',narrow=1,**loop([creu[6:-3],oest[3:-3],ll[3:-4],nbj[8:-6]],8.4)))
est=np.vstack([fine(539385758),fine(539385759)]);est=est if np.hypot(*(est[0]-J1))<np.hypot(*(est[-1]-J1)) else est[::-1]
e2=fine(1040267958);e2=e2 if np.hypot(*(e2[0]-J2))>np.hypot(*(e2[-1]-J2)) else e2[::-1]
ways.append(dict(name='est',narrow=1,**loop([cut(est,J1+[8,0],e2[0])[4:-4],e2[4:-5],nbj[8:-5]],8.4)))
for w in ways:print(w['name'],len(w['k'])*2,'m, curvatura máx',max(map(abs,w['k'])))
# --- gente: aceras de la avenida y de las calles, a 2,9 m del bordillo
paths=[]
for ids,w,off in((SB[2:],8.4,3.3),(NB[2:],8.4,3.3),([158619973],9,2.6),([157394933,368613631,368613634],8.6,2.3),([539385758,539385759],9,3.2)):
    for i in ids:
        p=resample(line(i),3.);v=np.gradient(p,axis=0);v/=np.hypot(*v.T)[:,None]
        for sd in(-1,1):
            run=[]
            for q in [*(p+np.column_stack([-v[:,1],v[:,0]])*sd*(w/2+off)),None]:
                if q is not None and contains_xy(walkP,*q):run.append(q);continue
                if len(run)>14:paths.append(r2(run))
                run=[]
print('paseos',len(paths))
# --- edificios que faltaban
B={k:base['buildings'][k] for k in base['buildings']}
for k,i in dict(cpd=1560519647,serveis=1077624989,cpd2=1077624991,annex=1077624990,obra1=1594054610,obra2=1594054609,estacio=368613616,control=731786913,quadres=158701205,masia=158701203,capella=158701113).items():B[k]=r2(line(i))
# una orla de 0,7 m con vértices solo en el canto y en su borde interior: así la línea blanca no hace escalones
core=R.buffer(-.7).simplify(.02);Vi,Ti=mesh(core,4.);Vo,To=mesh(R.difference(core),4.);V=np.vstack([Vi,Vo]);T_=np.vstack([Ti,To+len(Vi)]);ed=np.clip(distance(points(V),edges),0,4.2);Vw,Tw=mesh(walk,5.);bed=union_all(beds+disc);Vb,Tb=mesh(bed,4.)
def rings(S):
    o=[]
    for g in get_parts(S):
        for h in [g.exterior,*g.interiors]:
            c=np.array(h.coords);o.append(r2(np.vstack([resample(c[i:i+2],2.2)[:-1] for i in range(len(c)-1)]+[c[-1:]])))
    return o
cyc=union_all([LineString(p).buffer(1.15) for i,t,p in find('highway','cycleway')]).intersection(walk.buffer(-.4));Vc,Tc=mesh(cyc,5.)
head=[];blob=b''
for v,t in((V,T_),(Vw,Tw),(Vb,Tb),(Vc,Tc)):
    assert len(v)<65536;head+=[len(v),len(t)];blob+=v.astype('<f4').tobytes()+t.astype('<u2').tobytes()+(b'\0\0' if len(t)%2 else b'')
(out/'alba-firme.bin').write_bytes(struct.pack('<8i',*head)+blob+(ed*60).astype('u1').tobytes())
# árboles: x, z (0,1 m), alto (1/8 m) y especie; el último bit marca los que tienen tronco sólido junto a la calzada
data=dict(sols=[bx,bz,bw,bh],cross=cross,marks=marks,lamps=lamps,bays=bays,rail=[p for _,p in rail],via=via,ways=ways,paths=paths,buildings=B,kerbs=rings(walk),beds=[r2(np.array(g.exterior.coords)) for g in beds],discs=[r2(np.array(g.exterior.coords)) for g in disc],trees=[[round(float(t[0]),1),round(float(t[1]),1),t[2],round(float(t[3]),1),t[4]] for t in trees],pond=r2(line(158701233)),pool=r2(line(158701168)),site=r2(np.array(site.exterior.coords)),stops=[[247,1958],[273,1982]])
(out/'alba-detall.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
for f in('alba-detall.json','alba-firme.bin','alba-sols.webp'):print(f,(out/f).stat().st_size)
print('mallas',head)
