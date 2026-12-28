"""Escenografía de campus a partir de volúmenes del Catastro y OSM."""
import zipfile,xml.etree.ElementTree as ET
import numpy as np
from pyproj import Transformer
from shapely import Polygon, Point, get_parts, union_all
from shapely.geometry.polygon import orient

def cadastre(raw):
    transform=Transformer.from_crs(25831,4326,always_xy=True)
    def ring(node):
        q=np.fromstring(node.text,sep=' ').reshape(-1,2)
        lon,lat=transform.transform(*q.T)
        return np.column_stack([(lon-2.108)*83490,(41.502-lat)*111060])
    with zipfile.ZipFile(raw/'uabcat.zip') as archive:
        source=archive.open(next(f for f in archive.namelist() if f.endswith('.buildingpart.gml')))
        for _,part in ET.iterparse(source):
            if not part.tag.endswith('}BuildingPart'): continue
            floors=int(part.findtext('{*}numberOfFloorsAboveGround') or 0)
            if floors>0:
                for patch in part.findall('.//{*}PolygonPatch'):
                    q=ring(patch.find('{*}exterior//{*}posList'))
                    if abs(q[0,0])>1500 or abs(q[0,1])>1450: continue
                    holes=[ring(r) for r in patch.findall('{*}interior//{*}posList')]
                    yield Polygon(q,holes).buffer(0),min(floors,12)
            part.clear()

def campus_blocks(raw,ways,route,junctions,coords):
    # Recortar las esquinas que interceptan el circuito; conservar el resto del edificio.
    corridor=union_all([route.buffer(8)]+[Point(x,z).buffer(r+11) for x,z,r,_,_ in junctions])
    limit=route.buffer(520)
    layers={}
    for b,h in cadastre(raw):
        if b.area>=12 and limit.intersects(b): layers.setdefault(h,[]).append(b)
    names=[]; extra=[]; footprint=[]
    for t,q in ways:
        if len(q)<4 or not ('building' in t or 'building:part' in t):continue
        b=Polygon(q).buffer(0)
        if b.area<12 or not b.intersects(limit):continue
        if t.get('name'): names.append((b,t['name']))
        h=t.get('building:levels','')
        extra.append((b,int(h) if h.isdigit() else (3 if b.area>500 else 1)))
    # Unir las partes contiguas de igual altura. Evitar paredes superpuestas de las dos fuentes.
    out=[]
    def add(b,h,remaining=False):
        for part in get_parts(b.difference(corridor).simplify(.42)):
            if part.geom_type!='Polygon' or part.area<(48 if remaining else 18) or part.buffer(-1.3).is_empty: continue
            v=orient(part)
            x,z=v.centroid.coords[0]
            key=int(abs(x*7+z*13))
            wall=[0xb36043,0xc17957,0xe3d6b7,0xbfb8a4,0x9d5037,0xd3c5a9,0xc99565][key%7]
            # Diferenciar módulos docentes, residencias, laboratorios y servicios.
            if x>150 and z<300:wall=[0xabb9c1,0xc6cdc9,0x948878,0xd6d2bd][key%4]
            if x<-490 and z>180:wall=[0xc67143,0xd9ac75,0xa44f36][key%3]
            if x>215 and z<10:wall=[0x9c4234,0xb85a43,0xbbada0][key%3]
            name=next((n for poly,n in names if poly.contains(v.representative_point())), '')
            if 'Bombers' in name: wall=0xb6392a
            roof=[0x8c8d89,0xb2aca1,0x85827c,0xa19a8b][key%4]
            out.append([wall,round(max(1,h)*3.55+.85,1),roof,coords(v.exterior.coords[:-1]),[coords(r.coords[:-1]) for r in v.interiors if Polygon(r).area>9],name])
            footprint.append(v)
    covered=Polygon()
    for h in sorted(layers,reverse=True):
        layer=union_all(layers[h]).buffer(.18).buffer(-.18)
        add(layer.difference(covered),h)
        covered=union_all([covered,layer])
    print('Catastro',len(out),round(covered.area))
    occupied=covered.buffer(.8)
    for b,h in sorted(extra,key=lambda pair:pair[0].area,reverse=True):
        if occupied.contains(b):continue
        patch=b.difference(occupied)
        if patch.area<max(48,b.area*.12):continue
        add(patch,h,True)
        occupied=union_all([occupied,patch.buffer(.4)])
    return out,footprint
