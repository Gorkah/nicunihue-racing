"""Centros y radios OSM en metros E/S, arcos del dibujo y bocas fuera de carrera en grados."""
import numpy as np
from scipy.ndimage import gaussian_filter1d

# Cada arco sustituye un intervalo del trazado inicial, antes del nuevo muestreo.
# Can Domènech tiene dos pasos distintos separados por la horquilla del SAS.
ISLANDS = [
    (562,252,21, [(268,372,-123,91)], [44]),
    (325,447,21, [(612,692,-9,116)], [-138]),
    (79,634,25.5, [(924,1028,-11,185)], [87,145]),
    (-56,513,12, [(1144,1196,77,182)], [-78,-41]),
    (-489,200,15, [(1682,1730,29,87),(2064,2096,151,179)], [-82]),
    (-331,-123,13, [(2708,2748,141,185)], [39]),
    (-638,-357,20.5, [(3080,3120,-1,-50)], [92]),
    (-477,-633,14, [(3406,3478,174,369)], [-128,-55]),
    (-61,-277,14, [(3970,4030,-114,14)], [-57,97]),
    (222,-38,15, [(4342,4404,-119,16)], [-88,-22]),
    (-171,-392,5.3, [], [-139,41]),
]

def shape_roundabouts(p, resample):
    pieces, start = [], 0
    for x,z,r,arcs,_ in ISLANDS:
        for lo,hi,a,b in arcs:
            pieces.append(p[start:lo//2])
            angles = np.radians(np.linspace(a,b,abs(a-b)//4+1))
            pieces.append([x,z] + (r+.7)*np.column_stack([np.cos(angles),np.sin(angles)]))
            start=hi//2+1
    pieces.append(p[start:])
    line=resample(np.vstack(pieces),.5)
    line=gaussian_filter1d(line,8,axis=0,mode='wrap')
    # No cortar la isleta al suavizar el enlace con las tangentes.
    for x,z,r,arcs,_ in ISLANDS:
        if arcs:
            d=line-[x,z]
            line += d * np.maximum(0,(r+.15)/np.linalg.norm(d,axis=1)-1)[:,None]
    return resample(line,2)

def eased(d):
    t=np.clip(d,0,1)
    return t*t*(3-2*t)

def level(p,y,width,offset):
    junctions=[]
    mask=np.zeros(len(y),bool)
    for x,z,r,arcs,exits in ISLANDS:
        d=np.linalg.norm(p-[x,z],axis=1)
        h=float(np.median(y[d<r+14]))
        if arcs:
            k=eased((r+43-d)/32)
            y+=(h-y)*k
            width+=(9-width)*k
            mask |= d<r+9
        junctions.append(dict(x=int(x+offset[0]),z=int(z+offset[1]),r=r,y=round(h,4),exits=exits,main=bool(arcs)))
    # Limitar las rampas de transición manteniendo el anillo a una única cota.
    fixed=np.zeros(len(y),bool)
    for x,z,r,arcs,_ in ISLANDS:
        if arcs: fixed|=np.linalg.norm(p-[x,z],axis=1)<r+10
    for _ in range(600):
        diff=np.roll(y,-1)-y
        correction=(diff-np.clip(diff,-.24,.24))*.48
        y[~fixed]+=(correction-np.roll(correction,1))[~fixed]
    for _ in range(12):
        y[~fixed]=gaussian_filter1d(y,1,mode='wrap')[~fixed]
    return junctions,mask

def pavements(p,width,offset,streets=(),beyond=None):
    """Una acera continua por manzana. Abrir la calzada en las bocas de las glorietas."""
    from shapely import Point,LineString,Polygon,union_all,get_parts,constrained_delaunay_triangles
    tangent=np.roll(p,-1,axis=0)-np.roll(p,1,axis=0)
    normal=tangent[:,::-1]*[-1,1]/np.linalg.norm(tangent,axis=1)[:,None]
    left,right=[p+normal*(sign*(width[:,None]/2+.04)) for sign in (-1,1)]
    shapes=[Polygon([left[i-1],left[i],right[i],right[i-1]]).buffer(0) for i in range(len(p))]
    cuts=[]
    for x,z,r,arcs,exits in ISLANDS:
        edge=r+(5.25 if arcs else 2.65)
        shapes.append(Point(x,z).buffer(edge,quad_segs=30))
        for a in np.radians(exits):
            v=np.array([np.cos(a),np.sin(a)])
            path=LineString([[x,z],[x,z]+v*(edge+9)])
            shapes.append(path.buffer(4.7 if arcs else 2.5,cap_style='flat'))
            cuts.append(LineString([[x,z]+v*(edge+5),[x,z]+v*(edge+13)]).buffer(7,cap_style='flat'))
    # Calles que desembocan en el circuito: la acera se abre en la boca y acaba unos metros más adentro.
    shapes.extend(streets)
    if beyond is not None:cuts.append(beyond)
    road=union_all(shapes).buffer(1.3).buffer(-1.3).simplify(.05)
    # Limitar la longitud de los lados para que la malla siga la rasante.
    strip=road.buffer(2.12).difference(road).difference(union_all(cuts))
    def coords(ring):
        return (np.asarray(ring.coords[:-1])+offset).round(2).flatten().tolist()
    result=[]
    for b in get_parts(strip.simplify(.06).segmentize(2.5)):
        if b.area>3:
            # Una diagonal larga sobre una acera curva atravesaría la rasante.
            rings=[b.exterior,*b.interiors]
            index={pt:i for i,pt in enumerate(pt for r in rings for pt in r.coords[:-1])}
            triangles=[[index[pt] for pt in t.exterior.coords[:3]]
                       for t in get_parts(constrained_delaunay_triangles(b))]
            result.append(dict(paths=[coords(r) for r in rings],triangles=triangles))
    return result
