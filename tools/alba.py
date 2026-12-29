"""Parc de l'Alba. python tools/alba.py DIRECTORIO (alba.osm y alba.asc)."""
import sys, json, struct
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from shapely.geometry import LineString, box

raw, out = Path(sys.argv[1]), Path('data/uab')
root=ET.parse(raw/'alba.osm')
nodes={n.get('id'):((float(n.get('lon'))-2.108)*83490,(41.502-float(n.get('lat')))*111060) for n in root.findall('node')}
ways={int(w.get('id')):np.array([nodes[n.get('ref')] for n in w.findall('nd')]) for w in root.findall('way')}
roads=[]
def add(name,width,ids):
    for i in ids:
        line=LineString(ways[i]).intersection(box(-285,700,745,2120))
        if line.is_empty: continue
        roads.append([name,width,np.asarray(line.coords).round(2).tolist()])
add('Avinguda de la Ciència',8.4,[51459689,175673959,175673961,51459694,136440995,1009639106,1235156809,1040267957,1040267959,1040260778,136440993,1235156818,1040260780,1410238601])
add('Castell de Sant Marçal',10,[292519652,596515569,1415622527,1235156811,1235156819,1235156810])
add('Rotllana del Sincrotró',11,[136440996,663253348,1235156815,1235156816,1235156817,1375916632,1375916633])
add('Carrer de Creu Casas i Sicart',9,[158619973])
add('Parc de l’Alba',8,[539385758,539385759,539385760,1040267958,449458983,345264041,966048477])
add('Carrer de la Llum',8,[157394933,368613631,368613634,195592741])
add('BP-1413',8,[167462807,167462813,634310240,634310241,634310242,634310243])
# Enlaces entre carriles y glorietas
roads.extend([['Parc de l’Alba',9,[[160,1263],[173,1264]]],
              ['BP-1413',9,[[270,1934],[278,1959],[282,1971]]]])
buildings={name:ways[i].round(2).tolist() for name,i in [('stradivarius',539385757),('sener',526139234),('natura',1293278737),('castell',158701157),('data',368613614),('lab',368613622),('office',136441350)]}
(out/'alba.json').write_text(json.dumps(dict(roads=roads,buildings=buildings),separators=(',',':')))
# MDT02. Mantener el empalme con el campus y el relieve original en los bordes.
rows=(raw/'alba.asc').read_bytes().split(b'ncols')[-1].split(b'\n--')[0].split(b'\n',5)
w,h,x,y,d=[float(a.split()[-1]) for a in rows[:5]]
dem=np.fromstring(rows[5].decode(),sep=' ').reshape(int(h),int(w))
old=(out/'near.bin').read_bytes()
tiles={}
for off in range(4,len(old),2182):
    k=struct.unpack_from('<HH',old,off)
    tiles[k]=np.frombuffer(old,'<u2',1089,off+4).reshape(33,33)
g=np.fromfile(out/'terrain.bin','<u2',665*761,offset=8).reshape(761,665)
X,Z=np.meshgrid(np.arange(-416,865,2),np.arange(608,2273,2))
Y=map_coordinates(dem,[h-.5-(41.502-Z/111060-y)/d,(2.108+X/83490-x)/d],order=1,mode='nearest')
Y=gaussian_filter(Y,7)
# Desmontes de la AP-7 por debajo del tablero
def blend(target,t):
    global Y
    a=np.clip(t,0,1)
    Y+=a*a*(3-2*a)*(target-Y)
blend(119.5-.007*(X-100), (95-abs(Z-804+.54*(X-100)))/43 * np.clip((330-abs(X-100))/100,0,1))
blend(129.6,(92-np.hypot(X-134,Z-1030))/42)
blend(120.2,(106-abs(Z-1304))/57*np.clip((154-abs(X-286))/52,0,1))
blend(107,(124-np.hypot(X-163,Z-1696))/33)
blend(104.5,np.minimum((82-abs(X-302))/40,(67-abs(Z-1780))/35))
blend(129+(Z-898)*.012,np.minimum((65-abs(X-114))/41,(96-abs(Z-911))/52))
Y=gaussian_filter(Y,3)
blend(123.65+(Z-710)*.0303,np.minimum((43-abs(X-114))/20,(33-abs(Z-890))/24))
blend(123.65+(Z-710)*.0303,np.minimum((42-abs(X-90))/20,(33-abs(Z-710))/21))
weight=np.clip(np.minimum.reduce([X+416,864-X,Z-704,2272-Z])/68,0,1)
weight*=weight*(3-2*weight)
weight=np.maximum(weight, np.clip(np.minimum((37-abs(X-90))/19,(30-abs(Z-710))/22),0,1))
# Un solo mosaico para compartir los vértices en los límites de las teselas.
base=map_coordinates(g,[380+Z/8,332+X/8],order=1)
for (i,j),tile in tiles.items():
    if 35<=i<55 and 58<=j<83:
        a,b=i*32-1120,j*32-1824
        base[b:b+33,a:a+33]=tile
mosaic=np.rint(base+(Y*50-base)*weight).astype('<u2')
chunks=[]
for j in range(58,83):
    for i in range(35,55):
        a,b=i*32-1120,j*32-1824
        sl=np.s_[b:b+33,a:a+33]
        new=mosaic[sl]
        chunks.append(struct.pack('<HH',i,j)+new.tobytes())
(out/'alba.bin').write_bytes(struct.pack('<I',len(chunks))+b''.join(chunks))
