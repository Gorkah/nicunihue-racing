import numpy as np,xml.etree.ElementTree as ET
# Datos abiertos e instrucciones de descarga en tools/uab-data.md.
from pathlib import Path
import sys
raw=Path(sys.argv[1])
root=ET.parse(raw/'uab.osm')
def tags(w):return {t.get('k'):t.get('v') for t in w.findall('tag')}
N={n.get('id'):((float(n.get('lon'))-2.108)*83490,(41.502-float(n.get('lat')))*111060) for n in root.findall('node')}
W=[(tags(w),np.array([N[n.get('ref')] for n in w.findall('nd')])) for w in root.findall('way')]
# Recorrido de la captura ajustado a las calles del campus. Coordenadas locales E/S.
import json,struct,random
from scipy.ndimage import gaussian_filter1d as smooth,map_coordinates
from scipy.spatial import cKDTree
from shapely.geometry import Polygon,LineString,Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
D=Path('data/uab')
D.mkdir(exist_ok=True)
random.seed(123)
offset=np.array([-2208,-2336])
points=np.array([[330,57],[508,213],[532,232],[547,243],[566,244],[578,253],[581,269],[574,281],[553,283],[532,289],[368,416],[346,435],[338,458],[327,469],[299,468],[275,481],[109,615],[98,631],[91,648],[74,650],[56,636],[43,614],[-32,547],[-48,525],[-67,512],[-89,496],[-180,405],[-320,284],[-390,231],[-446,208],[-472,205],[-497,222],[-522,264],[-551,351],[-563,371],[-579,369],[-578,345],[-567,311],[-548,270],[-508,211],[-507,194],[-538,190],[-643,189],[-669,183],[-670,159],[-658,126],[-642,113],[-594,94],[-561,75],[-485,1],[-459,-12],[-405,-22],[-370,-33],[-354,-69],[-343,-100],[-344,-119],[-405,-203],[-469,-266],[-566,-323],[-603,-348],[-620,-383],[-612,-433],[-623,-500],[-603,-539],[-505,-615],[-486,-641],[-469,-645],[-450,-614],[-91,-303],[-73,-290],[-48,-282],[-37,-257],[171,-79],[198,-56],[221,-53],[237,-30],[261,-4]])
def resample(p,step):
 p=np.vstack([p,p[0]])
 d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
 return np.array([np.interp(np.linspace(0,d[-1],round(d[-1]/step),endpoint=False),d,c) for c in p.T]).T
p=resample(smooth(resample(points,1),7,axis=0,mode='wrap'),2)
from uab_junctions import ISLANDS,shape_roundabouts,level,eased,pavements
p=shape_roundabouts(p,resample)
tree=cKDTree(p)
def dem(path):
 b=Path(path).read_bytes().split(b'ncols')[-1].split(b'\n--')[0].split(b'\n',5)
 w,h,x,y,d=[float(a.split()[-1]) for a in b[:5]]
 a=np.fromstring(b[5].decode(),sep=' ').reshape(int(h),int(w))
 return lambda X,Z:map_coordinates(a,[h-.5-(41.502-Z/111060-y)/d,(2.108+X/83490-x)/d],order=1,mode='nearest')
fine,wide=dem(raw/'uab.asc'),dem(raw/'uabfar.asc')
Y=smooth(fine(*p.T),15,mode='wrap')
curv=smooth(np.gradient(np.unwrap(np.arctan2(*np.gradient(p,axis=0).T[::-1])))/2,1.3,mode='wrap')
width=np.clip(10.2-38*abs(curv),7.4,10.2)
junctions,mask=level(p,Y,width,offset)
r=np.zeros((len(p),13));r[mask,6]=16;r[:,:2]=p+offset;r[:,2]=Y;r[:,3]=width;r[:,5]=curv;r[:,7:]=-.05
np.vstack([r,r[0]]).astype('<f4').tofile(D/'road.bin')
print('length',len(p)*2,'height',Y.min(),Y.max(),'grade',abs(np.gradient(Y)).max()/2,'radius',1/max(abs(curv)))
def grid(X,Z,near=False):
 x,z=np.meshgrid(X,Z)
 a=wide(x,z)
 k=np.clip(np.minimum(1060-abs(x),950-abs(z))/120,0,1)
 a+=k*(fine(x,z)-a)
 if near:
  d,i=tree.query(np.stack([x,z],axis=-1))
  b=np.clip((15-d)/8,0,1)
  a+=b*(Y[i]-.24-a)
  for j in junctions:
   dx=x-j['x']+offset[0];dz=z-j['z']+offset[1]
   if abs(dx[0,16])>105 or abs(dz[16,0])>105:continue
   r=j['r']
   k=eased((r+20-np.hypot(dx,dz))/10)
   if not j['main']:k*=eased((d-6)/5)
   a+=(j['y']-.18-a)*k
 return (np.maximum(a,0)*50).astype('<u2')
g=grid(np.arange(-2656,2657,8),np.arange(-3040,3041,8))
(D/'terrain.bin').write_bytes(struct.pack('<ii',*g.shape[::-1])+g.tobytes()+bytes(g.size))
grid(np.arange(129)*240-14176,np.arange(129)*240-14048).tofile(D/'far.bin')
tiles=[]
for i in range(83):
 for j in range(95):
  x,z=i*64-2656,j*64-3040
  if tree.query([x+32,z+32])[0]<104:
   u=np.arange(33)*2
   tiles.append(struct.pack('<HH',i,j)+grid(x+u,z+u,True).tobytes())
(D/'near.bin').write_bytes(struct.pack('<i',len(tiles))+b''.join(tiles))
def coords(a):return (np.array(a)+offset).round(2).flatten().tolist()
roads=[];buildings=[];objects=[];trees=[];blocks=[];wood=[]
def in_ring(x,z,extra=0):
 return any((x-a)**2+(z-b)**2<(r+8+extra)**2 for a,b,r,_,_ in ISLANDS)
route=LineString(np.vstack([p,p[0]]))
from uab_buildings import campus_blocks
buildings,blocks=campus_blocks(raw,W,route,ISLANDS,coords)
for t,q in W:
 if len(q)<2 or min(tree.query(q)[0])>490:continue
 if t.get('natural')=='wood' or t.get('landuse')=='forest':
  if len(q)>3:wood.append(Polygon(q).buffer(0))
 if t.get('junction') not in ('circular','roundabout') and t.get('highway') in ('primary','secondary','tertiary','service','unclassified','residential','motorway','motorway_link') and min(tree.query(q)[0])<250:
  line=LineString(q)
  if line.length>5 and line.distance(route)<250:
   roads.append([0,4 if t['highway']=='service' else 8,coords(line.segmentize(4).coords)])
   blocks.append(line.buffer(3))
# Plazas orientadas según el eje largo de cada aparcamiento.
from shapely import affinity
parking=[]
blocked=unary_union(blocks)
for t,q in W:
 if t.get('amenity')!='parking' or len(q)<4 or t.get('parking') in ('underground','multi-storey'): continue
 lot=Polygon(q).buffer(0)
 if lot.area<150 or lot.distance(route)>100:continue
 blocks.append(lot)
 edges=np.diff(lot.minimum_rotated_rectangle.exterior.coords,axis=0)
 angle=np.arctan2(*edges[np.argmax(np.linalg.norm(edges,axis=1))][::-1])
 local=affinity.rotate(lot,-angle,origin=(0,0),use_radians=True)
 a,b,c,d=local.bounds
 for i in np.arange(a+1.5,c,2.7):
  for j in np.arange(b+3,d,10):
   x,z=np.array([[np.cos(angle),-np.sin(angle)],[np.sin(angle),np.cos(angle)]])@[i,j]
   if not in_ring(x,z,6) and local.contains(Point(i,j).buffer(2)) and 12<tree.query([x,z])[0]<110 and blocked.distance(Point(x,z))>2 and random.random()<.54:
    parking.append([round(x-2208,2),round(z-2336,2),round(-angle+random.choice([0,np.pi]),3)])
blocked=unary_union(blocks)
print('parking',len(parking))
forest=unary_union(wood)
def plant(x,z,h):
 d,i=tree.query([x,z])
 if in_ring(x,z,3) or d<8 or d>440 or blocked.contains(Point(x,z)):return
 trees.append(struct.pack('<HH6B',round((x+2656)*10),round((z+3040)*10),int(h*8),random.choice([0,1,3]),random.randrange(42,78),random.randrange(64,100),42,0))
# Vegetación baja y arbolado en las isletas mayores.
for x,z,r,arcs,_ in ISLANDS:
 if not arcs:continue
 if r>=14:
  for a in range(0,360,120):
   u=np.radians(a)
   trees.append(struct.pack('<HH6B',round((x+2656+(r-10)*.45*np.cos(u))*10),round((z+3040+(r-10)*.45*np.sin(u))*10),int(r*3.1),1,51,86,42,0))
 for a in np.arange(0,2*np.pi,1.3/(r-7)):
  k=(r-7)*random.uniform(.77,1)
  trees.append(struct.pack('<HH6B',round((x+2656+k*np.cos(a))*10),round((z+3040+k*np.sin(a))*10),random.randrange(13,21),2,64,92,42,0))
for n in root.findall('node'):
 t=tags(n);x,z=N[n.get('id')]
 if t.get('natural')=='tree':plant(x,z,random.uniform(5,12))
for _ in range(22000):
 x,z=random.uniform(-1050,930),random.uniform(-910,900)
 if forest.contains(Point(x,z)):plant(x,z,random.uniform(5,14))
for i,(x,z) in enumerate(p):
 tx,tz=(p[(i+1)%len(p)]-p[i-1])/4
 side=1 if i%32 else -1
 if i%16==0 and not in_ring(x,z,4):objects.append(['lamp',float(x-2208),float(z-2336),i*2,side,0])
 if i%6==0 and abs(curv[i])<.025:
  for sign in (-1,1):
   u=sign*random.uniform(9,12)
   plant(x-tz*u,z+tx*u,random.uniform(6,11))
for x,z,name in [(394,113,'Escola d’Enginyeria'),(338,445,'Eix Central'),(-267,328,'Medicina'),(-508,221,'Servei Assistencial de Salut'),(-599,94,'Facultat de Dret'),(-372,-171,'Universitat Autònoma · FGC'),(-591,-341,'Veterinària'),(-396,-565,'Serragalliners'),(14,-215,'Filosofia i Lletres'),(200,-54,'Parc de Bombers')]:
 i=int(tree.query([x,z])[1])
 # Mantener las dos señales de acceso, parada y paso de peatones fuera del anillo.
 while any(in_ring(*p[(i+k)%len(p)],5) for k in range(-14,15)):
  i=(i-1)%len(p)
 objects.extend([['bus',0,0,i*2,1,name],['cross',0,0,i*2-12,1,0],['max',0,0,i*2+16,-1,30]])
(D/'trees.bin').write_bytes(b''.join(trees))
# Usar las mismas posiciones float32 que carga Three.js para unir aceras y calzada.
stored=r.astype('<f4').astype(float)
world=dict(junctions=junctions,buildings=buildings,roads=roads,objects=objects,walls=[],parking=parking,
           pavements=pavements(stored[:,:2]-offset,stored[:,3],offset))
(D/'world.json').write_text(json.dumps(world,separators=(',',':')))
print(len(buildings),len(roads),len(trees))
