"""Detalle del campus: suelos, arbolado de la ortofoto, tejados, vía del FGC, pasarelas y mobiliario.
Uso, después de tools/uab.py:  python tools/uab_detall.py CARPETA
Se puede repetir: vuelve a partir de world.json y de los datos abiertos de CARPETA."""
import sys,json,struct,random
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import map_coordinates,gaussian_filter,gaussian_filter1d,distance_transform_edt,binary_opening,uniform_filter
from scipy.spatial import cKDTree
from shapely import Polygon,LineString,Point,union_all,prepare,contains_xy,box
sys.path.insert(0,str(Path(__file__).parent))
from uab_junctions import ISLANDS
raw,D=Path(sys.argv[1]),Path('data/uab')
random.seed(7);rng=np.random.default_rng(7)
OX,OZ=-2208,-2336
off=np.array([OX,OZ])
root=ET.parse(raw/'uab.osm').getroot()
tags=lambda w:{t.get('k'):t.get('v') for t in w.findall('tag')}
N={n.get('id'):((float(n.get('lon'))-2.108)*83490,(41.502-float(n.get('lat')))*111060) for n in root.findall('node')}
W=[(tags(w),np.array([N[n.get('ref')] for n in w.findall('nd')])) for w in root.findall('way')]
road=np.fromfile(D/'road.bin','<f4').reshape(-1,13).astype(float)
p=road[:,:2]-off;Y=road[:,2];width=road[:,3]
tree=cKDTree(p);route=LineString(p)
def dem(path):
    b=Path(path).read_bytes().split(b'ncols')[-1].split(b'\n--')[0].split(b'\n',5)
    w,h,x,y,d=[float(a.split()[-1]) for a in b[:5]]
    a=np.array(b[5].split(),float).reshape(int(h),int(w))
    return lambda X,Z:map_coordinates(a,[h-.5-(41.502-np.asarray(Z)/111060-y)/d,(2.108+np.asarray(X)/83490-x)/d],order=1,mode='nearest')
fine=dem(raw/'uab.asc')
def near(q):return np.min(tree.query(q)[0])
out=lambda q,k=2:(np.asarray(q)+off).round(k).tolist()
world=json.loads((D/'world.json').read_text())

# --- ortofoto entera, 1 m por píxel
w,h=2656,3040
O=Image.new('RGB',(2*w,2*h))
for i in(0,1):
    for j in(0,1):O.paste(Image.open(D/f'orto_{i}{j}.webp').convert('RGB'),(i*w,j*h))
O=np.asarray(O).astype(np.float32)
def orto(x,z):return O[np.clip(np.asarray(z+3040,int),0,6079),np.clip(np.asarray(x+2656,int),0,5311)]

# --- mapa de suelos: R asfalto, G pavimento, B césped regado
X0,Z0,X1,Z1,PX=-940,-920,860,920,.72
SS=3
size=(round((X1-X0)/PX),round((Z1-Z0)/PX))
layers=[Image.new('L',(size[0]*SS,size[1]*SS)) for _ in range(3)]
draws=[ImageDraw.Draw(a) for a in layers]
def P(q):return [((x-X0)/PX*SS,(z-Z0)/PX*SS) for x,z in np.asarray(q)]
def paint(c,shape,v=255):
    for g in getattr(shape,'geoms',[shape]):
        if g.is_empty or g.geom_type!='Polygon':continue
        for d,on in((c,v),*[(k,0) for k in range(3) if k!=c and v]):
            draws[d].polygon(P(g.exterior.coords),fill=on)
        for r in g.interiors:draws[c].polygon(P(r.coords),fill=0)
area=box(X0,Z0,X1,Z1)
def poly(q):return Polygon(q).buffer(0) if len(q)>3 else Polygon()
WIDE=dict(motorway=11,motorway_link=6,trunk=10,trunk_link=6,primary=9,secondary=8,tertiary=7.5,tertiary_link=6,residential=6.4,unclassified=6,service=4.4,track=2.7)
FOOT=dict(footway=2.4,pedestrian=4.5,cycleway=2.2,steps=2.6,path=1.5)
hard=[];soft=[];green=[];forest=[]
own=route.buffer(9.5);prepare(own)
# El circuito dibujado pasa por encima de alguna pista: se aparta lo justo para librar calzada y acera, o se omite
from shapely.affinity import translate
def aparta(t,q):
    if t.get('leisure') not in('pitch','swimming_pool') or len(q)<4:return q
    g=Polygon(q).minimum_rotated_rectangle
    if g.distance(route)>=11 or g.distance(route)>300:return q
    c=g.centroid;best=None
    for r in np.arange(2,32,2):
        for an in np.arange(0,2*np.pi,np.pi/12):
            h=translate(g,r*np.cos(an),r*np.sin(an))
            if h.distance(route)>=11:best=(r*np.cos(an),r*np.sin(an));break
        if best:break
    print('pista',t.get('sport',t['leisure']),'movida' if best else 'omitida',best and [round(float(v),1) for v in best])
    return [(x+best[0],z+best[1]) for x,z in q] if best else None
W=[(t,p) for t,q in W if (p:=aparta(t,q)) is not None]
for t,q in W:
    if len(q)<2 or not area.intersects(LineString(q)):continue
    tunnel=t.get('tunnel') in('yes','building_passage') or t.get('highway')=='corridor'
    if t.get('landuse') in('grass','village_green') or t.get('leisure') in('garden','park'):green.append(poly(q))
    if t.get('natural')=='wood' or t.get('landuse')=='forest':forest.append(poly(q))
    hw=t.get('highway')
    # las calzadas y aceras que siguen el propio circuito ya las dibuja el juego
    if tunnel or t.get('bridge')=='yes' or (hw and own.contains(LineString(q))):continue
    if t.get('amenity')=='parking' and t.get('parking') not in('underground','multi-storey'):hard.append((poly(q),t))
    elif hw in WIDE:hard.append((LineString(q).buffer(WIDE[hw]/2,cap_style='flat',join_style='round'),t))
    elif hw in FOOT:
        closed=hw in('pedestrian','footway') and np.allclose(q[0],q[-1]) and t.get('area')=='yes'
        a=poly(q) if closed or (hw=='pedestrian' and np.allclose(q[0],q[-1])) else LineString(q).buffer(FOOT[hw]/2,cap_style='round')
        soft.append((a,t))
EARTH=('ground','dirt','earth','unpaved','compacted','gravel','sand','grass','pebblestone','fine_gravel')
blds=[Polygon((np.array(b[3]).reshape(-1,2)-off),[np.array(r).reshape(-1,2)-off for r in b[4]]).buffer(0) for b in world['buildings']]
roofs=union_all([b for b in blds if b.intersects(area)])
for g in green:paint(2,g)
for g,t in soft:
    if t.get('surface') not in EARTH and t.get('highway')!='path':paint(1,g)
paint(1,roofs.buffer(1.9,join_style='mitre'))
for g,t in hard:
    if t.get('surface') not in EARTH and t.get('highway')!='track':paint(0,g)
A=np.stack([np.asarray(a.resize(size,Image.BOX)) for a in layers],-1)
Image.fromarray(A).save(D/'sols.webp',lossless=True,method=6)
print('suelos',size,(D/'sols.webp').stat().st_size)
def ground(x,z):
    i=np.clip(((np.asarray(x)-X0)/PX).astype(int),0,size[0]-1);j=np.clip(((np.asarray(z)-Z0)/PX).astype(int),0,size[1]-1)
    return A[j,i]

# --- arbolado: copas oscuras y verdes de la ortofoto
x0,z0,x1,z1=-1110,-1090,1030,1090
c=O[z0+3040:z1+3040,x0+2656:x1+2656]
lum=gaussian_filter(c.mean(-1),1);exg=gaussian_filter(2*c[...,1]-c[...,0]-c[...,2],1.2)
red=gaussian_filter(c[...,0]-c[...,2],1.2)
gx,gz=np.meshgrid(np.arange(x0,x1)+.5,np.arange(z0,z1)+.5)
D2=tree.query(np.column_stack([gx.ravel(),gz.ravel()]))[0].reshape(gx.shape)
free=~contains_xy(roofs.buffer(1.2),gx,gz)
pitches=[(t,q) for t,q in W if t.get('leisure') in('pitch','swimming_pool','track') and len(q)>3 and near(q)<330]
free&=~contains_xy(union_all([poly(q).buffer(2) for t,q in pitches]),gx,gz)
for g,t in hard:
    if t.get('highway') and g.distance(route)<460:
        a,b,cc,d=[int(v) for v in g.bounds];s=np.s_[max(0,b-z0-2):d-z0+3,max(0,a-x0-2):cc-x0+3]
        if gx[s].size:free[s]&=~contains_xy(g.buffer(.9),gx[s],gz[s])
canopy=(lum<106)&(exg>5)|(lum<84)&(exg>0)&(red>2)
canopy=binary_opening(canopy,iterations=1)
deep=distance_transform_edt(canopy)
ok=canopy&free&(D2<470)&(D2>7.4)
ii=np.argwhere(ok);score=deep[ok]+rng.random(len(ii))*2.5-lum[ok]*.012
rail=[q for t,q in W if t.get('railway')=='rail' and t.get('tunnel')!='yes' and t.get('name')=='Línia Barcelona-Vallès']
railline=union_all([LineString(q) for q in rail])
islands=[(x,z,r+(9 if a else 6)) for x,z,r,a,_ in ISLANDS]
prepare(railline)
cars=cKDTree([[a-OX,b-OZ] for a,b,_ in world['parking']])
decks=union_all([LineString([(-361,-25.5),(-385,-45)]).buffer(6.3,cap_style='flat'),LineString([(-478,-53),(-426,-8)]).buffer(1.7),LineString([(410,102.7),(392.6,122.6),(384,115)]).buffer(1.6),
    LineString([(-400,-155),(-350,-208)]).buffer(6.8,cap_style='flat'),*[Point(q).buffer(5) for q in((208.6,590.4),(234.8,594.2),(203.9,609.2),(210.4,627.9))]])
prepare(decks)
cell={};T=[]
def put(x,z,h,kind,rad,rgb=None):
    a,b=int(x//5),int(z//5)
    for u in(-1,0,1):
        for v in(-1,0,1):
            for q in cell.get((a+u,b+v),()):
                if (q[0]-x)**2+(q[1]-z)**2<((q[2]+rad)*.5)**2:return False
    # primero la separación, que descarta casi todo; las comprobaciones caras quedan para el final
    if any((x-a1)**2+(z-b1)**2<r*r for a1,b1,r in islands):return False
    if railline.distance(Point(x,z))<(5 if kind!=2 else 3.4) or decks.distance(Point(x,z))<(2.6 if kind!=2 else .8):return False
    # en los aparcamientos no crecen matas sobre el asfalto ni troncos encima de un coche
    if A[min(size[1]-1,max(0,int((z-Z0)/PX))),min(size[0]-1,max(0,int((x-X0)/PX))),0]>120 and (kind==2 or cars.query([x,z])[0]<2.6):return False
    cell.setdefault((a,b),[]).append((x,z,rad));
    T.append((x,z,h,kind,rgb if rgb is not None else orto(x,z)));return True
# árboles sueltos y alineaciones que OSM sitúa con exactitud
for n in root.findall('node'):
    if tags(n).get('natural')=='tree':
        x,z=N[n.get('id')]
        if 7.4<near([x,z])<440:put(x,z,random.uniform(6,10),1,4)
for t,q in W:
    if t.get('natural')=='tree_row' and near(q)<440:
        l=LineString(q)
        for s in np.arange(2,l.length,7.5):
            a=l.interpolate(s)
            if near([a.x,a.y])>7.4:put(a.x,a.y,random.uniform(6.5,9),random.choice([1,3]),4.5)
for k in np.argsort(-score):
    j,i=ii[k];d=D2[j,i];R=deep[j,i]
    x=x0+i+rng.random();z=z0+j+rng.random()
    l=lum[j,i];e=exg[j,i]
    dens=1 if d<130 else 1.28 if d<260 else 1.7
    if R<1.6 or (R<2.6 and rng.random()<.3):kind,h=2,rng.uniform(1.4,2.9)
    elif e>24 and l>62:kind,h=(3 if rng.random()<.55 else 1),rng.uniform(6.5,11.5)
    elif rng.random()<(.74 if R>4 else .5):kind,h=0,min(14.5,rng.uniform(7.2,10)+min(R,9)*.42)
    else:kind,h=1,rng.uniform(5,8.5)
    if kind!=2 and R<4:h=min(h,3.6+R*1.7)
    if d<11:h=min(h,9)
    put(x,z,h,kind,{0:4.1,1:4.4,2:3.1,3:3.9}[kind]*dens)
# matorral de ribera y de talud donde hay verde claro sin copa
bush=(exg>9)&(lum<132)&~canopy&free&(D2<120)&(D2>7.8)
ii=np.argwhere(bush);rng.shuffle(ii)
for j,i in ii[:30000]:
    x,z=x0+i+rng.random(),z0+j+rng.random()
    if max(ground(x,z)[:2])<60:put(x,z,rng.uniform(.8,1.9),2,4.6)
old=np.frombuffer((D/'trees.bin').read_bytes(),dtype=[('x','<u2'),('z','<u2'),('h','u1'),('k','u1'),('c','u1',3),('p','u1')])
ox,oz=old['x']/10-2656,old['z']/10-3040
keep=np.zeros(len(old),bool)
for x,z,r,a,_ in ISLANDS:
    if a:keep|=(ox-x)**2+(oz-z)**2<(r-5)**2
rec=[]
for x,z,hh,k,c3 in T:
    rec.append(struct.pack('<HH6B',round((x+2656)*10),round((z+3040)*10),min(255,int(hh*8)),k,*[int(min(255,v)) for v in c3],0))
(D/'trees.bin').write_bytes(old[keep].tobytes()+b''.join(rec))
kinds=np.array([t[3] for t in T]);print('árboles',keep.sum(),len(T),np.bincount(kinds))

# --- edificios: color del tejado en la ortofoto y tipo de fachada
styles=dict(formigo=0,vidre=1,mao=2,casa=3,nau=4)
count=[0]*5
for b,g in zip(world['buildings'],blds):
    del b[6:]
    core=g.buffer(-1.4)
    if core.is_empty:core=g
    a,bb,cc,d=core.bounds
    u,v=np.meshgrid(np.arange(a,cc+1,1),np.arange(bb,d+1,1))
    m=contains_xy(core,u,v)
    px=orto(u[m],v[m]) if m.any() else orto(np.array([g.centroid.x]),np.array([g.centroid.y]))
    rgb=np.median(px,0)
    bright=px.mean(1)
    r_,g_,b_=rgb
    redroof=r_-b_>38 and r_>95
    x,z=g.centroid.x,g.centroid.y
    levels=round((b[1]-.85)/3.55)
    vila=x<-490 and z>180
    full=g.area/max(1,g.minimum_rotated_rectangle.area)
    if vila:s='mao'
    elif g.area<330 and levels<=3 and (redroof or not(-420<x<420)):s='casa'
    elif levels<=2 and g.area>420 and (x<-330 and z<-180 and redroof):s='casa'
    elif levels==1 and g.area>260:s='nau'
    elif 150<x<560 and z<300 and not(x>215 and z<10) and int(abs(x*7+z*13))%4<2 or 'EUREKA' in b[5] or 'Nano' in b[5] or 'ICTA' in b[5]:s='vidre'
    elif x>620 or z<-640:s='mao' if levels>3 else 'casa'
    else:s='formigo'
    if 'Bombers' in b[5]:s='nau'
    if not redroof:rgb=rgb*.35+rgb.mean()*np.array([1.02,1,.96])*.65
    b[2]=int(np.clip(rgb[0]*.94,40,225))<<16|int(np.clip(rgb[1]*.94,40,225))<<8|int(np.clip(rgb[2]*.94,40,225))
    pitched=1 if redroof and full>.74 and len(g.exterior.coords)<12 and g.area<2600 else 0
    key=int(abs(x*7+z*13))
    b[0]={'formigo':[0xb9b4a8,0xaaa69b,0xc2bcae,0xa39f95,0xb3aa98],'vidre':[0xc9cdcb,0xa9b2b6,0xd8d8d2,0x8f999d],'mao':[0x9c6b50,0x92604a,0xa57559,0xab8263],
          'casa':[0xe6dcc6,0xd9c8a6,0xeae4d6,0xcfa98a,0xdcd2bf],'nau':[0xb8bcbb,0x9fa7a8,0xc9c5ba]}[s][key%{'formigo':5,'vidre':4,'mao':4,'casa':5,'nau':3}[s]]
    if 'Bombers' in b[5]:b[0]=0xa8332a
    count[styles[s]]+=1
    b+= [styles[s],pitched]
print('edificios',count,'tejado inclinado',sum(b[7] for b in world['buildings']))

# --- FGC: rasante suavizada; el puente salva la carretera a cota constante
def track(q):
    l=LineString(q);s=np.arange(0,l.length,4);r=np.array([l.interpolate(v).coords[0] for v in s])
    return r
def join(parts):
    line=[np.array(parts[0])]
    for q in parts[1:]:
        q=np.array(q);e=line[-1][-1]
        if np.hypot(*(q[0]-e))>np.hypot(*(q[-1]-e)):q=q[::-1]
        line.append(q[1:] if np.hypot(*(q[0]-e))<.1 else q)
    return np.vstack(line)
def find(a,b):
    best=min(((np.hypot(*(q[0]-a))+np.hypot(*(q[-1]-b)),q) for q in map(np.array,rail)),key=lambda v:v[0])
    alt=min(((np.hypot(*(q[-1]-a))+np.hypot(*(q[0]-b)),q[::-1]) for q in map(np.array,rail)),key=lambda v:v[0])
    return min(best,alt,key=lambda v:v[0])[1]
v1=join([find((-331,-228),(-351,-206)),find((-351,-206),(-396,-156)),find((-396,-156),(-511,-27)),find((-524,-14),(-1294,-99))])
v2=join([find((-334,-231),(-355,-209)),find((-355,-209),(-399,-159)),find((-399,-159),(-514,-30)),find((-514,-30),(-1279,-115))])
rails=[]
for v in(v1,v2):
    r=track(v);y=fine(*r.T)
    # la vía va a cota del puente entre el andén y la boca del túnel
    s=np.arange(len(r))*4
    flat=(r[:,0]>-500)&(r[:,1]<-40)
    y[flat]=135.3
    y=gaussian_filter1d(gaussian_filter1d(y,12,mode='nearest'),6,mode='nearest')
    y[r[:,0]>-470]=135.3
    k=np.argmax(r[:,0]<=-470);y[k:]=np.where(np.arange(len(y)-k)<20,135.3+(y[k:]-135.3)*np.clip(np.arange(len(y)-k)/20,0,1),y[k:])
    rails.append(np.column_stack([r+off,y]).round(2).ravel().tolist())
R=[np.array(r).reshape(-1,3) for r in rails]
print('vía',[len(r) for r in R],R[0][0],R[0][60:64,2])
# explanar el terreno bajo la plataforma, sin tocar la carretera
pts=np.vstack([r[np.r_[True,np.hypot(*np.diff(r[:,:2],axis=0).T)>0]] for r in R]);rt=cKDTree(pts[:,:2]-off)
b=(D/'near.bin').read_bytes();n=struct.unpack_from('<i',b)[0];o=4;res=[b[:4]];moved=0;done=0;total=0
for _ in range(n):
    i,j=struct.unpack_from('<HH',b,o);a=np.frombuffer(b,'<u2',33*33,o+4).reshape(33,33).astype(float)/50
    x,z=np.meshgrid(i*64-2656+np.arange(33)*2,j*64-3040+np.arange(33)*2)
    d,k=rt.query(np.stack([x,z],-1));dr=tree.query(np.stack([x,z],-1))[0]
    target=pts[k,2]-.75
    # junto al puente solo se desmonta: el estribo es el talud real
    target=np.where(dr<48,np.minimum(target,a),target)
    f=np.clip((9.5-d)/4.5,0,1)*np.clip((dr-13)/5,0,1)
    g=a+(target-a)*f
    moved+=(abs(g-a)>.3).sum();done+=((f==1)&(abs(g-a)<.03)).sum();total+=(f==1).sum()
    res.append(struct.pack('<HH',i,j)+(np.maximum(g,0)*50).round().astype('<u2').tobytes());o+=4+33*33*2
# si ya estaba explanado no se vuelve a mover, para que los bordes no crezcan al repetir
if done<total*.9:(D/'near.bin').write_bytes(b''.join(res))
print('explanación',moved,done,total)

# --- mobiliario, cierres, escaleras y pistas
def line3(q,step=2.5):
    l=LineString(q);s=np.linspace(0,l.length,max(2,round(l.length/step)+1))
    return out([l.interpolate(v).coords[0] for v in s])
det=dict(rail=rails,sols=[X0+OX,Z0+OZ,X1-X0,Z1-Z0],steps=[],fence=[],hedge=[],wall=[],pitch=[],items=[],lamps=[])
lit=[]
for t,q in W:
    if len(q)<2:continue
    d=near(q)
    if t.get('highway')=='steps' and d<170 and t.get('tunnel')!='yes' and t.get('bridge')!='yes':
        l=LineString(q)
        if 1.5<l.length<60:
            wd=float(t.get('width','2.6').split()[0].replace(',','.')) if t.get('width','2.6')[:1].isdigit() else 2.6
            det['steps'].append([out(q),min(wd,6)])
    if t.get('barrier') in('fence','hedge','wall','retaining_wall') and d<230:
        det[{'fence':'fence','hedge':'hedge'}.get(t['barrier'],'wall')].append(line3(q))
    if t.get('leisure') in('pitch','swimming_pool') and len(q)>3 and d<330:
        rect=np.array(Polygon(q).minimum_rotated_rectangle.exterior.coords)[:4]
        sport=t.get('sport',t.get('leisure'))
        if t['leisure']=='swimming_pool':sport='pool'
        det['pitch'].append([sport,out(q[:-1]),out(rect),t.get('surface','')])
        if sport!='pool':det['fence'].append(line3(q,3))
    if t.get('highway') in('footway','pedestrian','cycleway') and d<150 and t.get('tunnel')!='yes' and t.get('bridge')!='yes' and t.get('footway') not in('crossing','sidewalk'):
        l=LineString(q)
        for s in np.arange(9,l.length,27):
            a=l.interpolate(s);e=l.interpolate(min(l.length,s+.5));v=np.array([e.x-a.x,e.y-a.y]);v/=np.linalg.norm(v)+1e-9
            x,z=a.x-v[1]*1.7,a.y+v[0]*1.7
            if near([x,z])>9.5 and not roofs.contains(Point(x,z)) and all((x-u)**2+(z-k)**2>19**2 for u,k in lit) and max(ground(x,z)[0],0)<90:
                lit.append((x,z));det['lamps'].append(out([x,z]))
                if random.random()<.42:det['items'].append(['bench',*out([a.x+v[1]*1.75,a.y-v[0]*1.75]),round(float(np.arctan2(v[1],-v[0])),2)])
                if random.random()<.3:det['items'].append(['bin',*out([a.x-v[1]*1.6+v[0]*2,a.y+v[0]*1.6+v[1]*2]),0])
for n in root.findall('node'):
    t=tags(n);x,z=N[n.get('id')];d,i=tree.query([x,z])
    if d>210:continue
    k={'bench':'bench','bicycle_parking':'bike','waste_basket':'bin','recycling':'recycling','motorcycle_parking':'bike'}.get(t.get('amenity')) or {'picnic_table':'picnic'}.get(t.get('leisure')) or {'lift_gate':'gate','bollard':'bollard'}.get(t.get('barrier'))
    if not k or d<9:continue
    # orientación: la del camino o calle más cercanos
    ang,bd=0,1e9
    for s,q in W:
        if 'highway' in s and len(q)>1 and abs(q[0,0]-x)<150 and abs(q[0,1]-z)<150:
            l=LineString(q);e=l.distance(Point(x,z))
            if e<bd:
                u=l.project(Point(x,z));a,b_=l.interpolate(max(0,u-1)),l.interpolate(min(l.length,u+1));bd,ang=e,np.arctan2(b_.y-a.y,b_.x-a.x)
    det['items'].append([k,*out([x,z]),round(float(-ang),2)])
# rayas de las plazas: la misma retícula con la que uab.py coloca los coches
from shapely import affinity
det['bays']=[]
for t,q in W:
    if t.get('amenity')!='parking' or len(q)<4 or t.get('parking') in('underground','multi-storey') or t.get('surface') in EARTH:continue
    lot=Polygon(q).buffer(0)
    if lot.area<150 or lot.distance(route)>100:continue
    e=np.diff(lot.minimum_rotated_rectangle.exterior.coords,axis=0);an=np.arctan2(*e[np.argmax(np.linalg.norm(e,axis=1))][::-1])
    loc=affinity.rotate(lot,-an,origin=(0,0),use_radians=True);prepare(loc);a,b,c1,d=loc.bounds
    M=np.array([[np.cos(an),-np.sin(an)],[np.sin(an),np.cos(an)]])
    for j in np.arange(b+3,d,10):
        for i in np.arange(a+1.5-1.35,c1,2.7):
            if loc.contains(LineString([(i,j-2.5),(i,j+2.5)])):
                A1,B1=M@[i,j-2.45],M@[i,j+2.45]
                if min(near(A1),near(B1))>9.5 and not roofs.contains(Point(A1)):det['bays'].append(out([A1,B1]))
det['bridges']=[['fgc'],['footplaza',*out([-361,-25.5]),*out([-385,-45]),12.5],['footlong',*out([-478,-53]),*out([-426,-8]),3.4],['footeng',*out([392.6,122.6]),*out([410,102.7]),2.6]]
# dos dorsales separadas: andén 1 y andén 2 bajo marquesina
det['platforms']=[out([[-408,-138],[-486,-51]]),out([[-415,-147],[-495,-58]])]
det['columns']=[[*out(q),hh] for q,hh in [((208.6,590.4),25),((234.8,594.2),34),((203.9,609.2),40),((210.4,627.9),31)]]
(D/'detall.json').write_text(json.dumps(det,separators=(',',':'),ensure_ascii=False))
(D/'world.json').write_text(json.dumps(world,separators=(',',':'),ensure_ascii=False))
print({k:len(v) for k,v in det.items()},(D/'detall.json').stat().st_size)
import collections;print(collections.Counter(i[0] for i in det['items']))
if len(sys.argv)>2:
    im=Image.fromarray(O[z0+3040:z1+3040,x0+2656:x1+2656].astype('uint8'));dr=ImageDraw.Draw(im)
    for x,z,hh,k,_ in T:
        r=[2,2,1,2][k];dr.ellipse([x-x0-r,z-z0-r,x-x0+r,z-z0+r],fill=[(255,60,60),(255,200,0),(0,255,255),(255,0,255)][k])
    im.save(sys.argv[2]+'/arboles.jpg');Image.fromarray(A).save(sys.argv[2]+'/sols.png')
