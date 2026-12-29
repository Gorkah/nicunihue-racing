"""Zonas de dos niveles y paseos del campus: túnel del Eix Central bajo la Plaça Cívica, porches por los que pasa la calle,
puentes de Medicina, rampa del Institut Pere Calders y caminos de Humanitats.
Uso, después de tools/uab_carrers.py:  python tools/uab_nivells.py CARPETA
Talla near.bin, amplía carrers.bin y carrers.json, y escribe data/uab/nivells.json con los tableros y los muros."""
import sys,json,struct,collections
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely import Polygon,LineString,Point,MultiPoint,union_all,prepare,get_parts,contains_xy,constrained_delaunay_triangles,box,distance,points
raw,D=Path(sys.argv[1]),Path('data/uab');O=np.array([-2208.,-2336.]);X0,Z0=-4864,-5376
W,det,vida,car=[json.loads((D/(f+'.json')).read_text()) for f in('world','detall','vida','carrers')]
assert not car.get('nivells'),'estos datos ya llevan los niveles: vuelve a ejecutar los pasos anteriores'
R=np.fromfile(D/'road.bin','<f4').reshape(-1,13).astype(float);P=R[:-1,:2]-O;HW=R[:-1,3]/2;main=cKDTree(P);J=W['junctions'][5];jc=np.array([J['x'],J['z']])-O
def dem(path):
    b=Path(path).read_bytes().split(b'ncols')[-1].split(b'\n--')[0].split(b'\n',5);w,h,x,y,d=[float(a.split()[-1]) for a in b[:5]];a=np.array(b[5].split(),float).reshape(int(h),int(w))
    return lambda X,Z:map_coordinates(a,np.array([h-.5-(41.502-np.asarray(Z,float).ravel()/111060-y)/d,(2.108+np.asarray(X,float).ravel()/83490-x)/d]),order=1,mode='nearest')
fine=dem(raw/'uab.asc')
b=(D/'near.bin').read_bytes();tiles={};o=4
for _ in range(struct.unpack_from('<i',b)[0]):tiles[struct.unpack_from('<HH',b,o)]=np.frombuffer(b,'<u2',33*33,o+4).reshape(33,33).astype(float)/50;o+=4+33*33*2
def tile(i,j):
    if (i,j) not in tiles:x,z=np.meshgrid(X0+i*64+np.arange(33)*2.-O[0],Z0+j*64+np.arange(33)*2.-O[1]);tiles[(i,j)]=np.maximum(fine(x,z).reshape(33,33),0)
    return tiles[(i,j)]
def height(x,z):
    x,z=np.atleast_1d(x).astype(float)+O[0]-X0,np.atleast_1d(z).astype(float)+O[1]-Z0;out=np.empty(len(x))
    for k,(a,c) in enumerate(zip(x/64,z/64)):
        i,j=int(a),int(c);t=tile(i,j);u,v=(a-i)*32,(c-j)*32;p,q=min(31,int(u)),min(31,int(v));u-=p;v-=q
        out[k]=(t[q,p]*(1-u)+t[q,p+1]*u)*(1-v)+(t[q+1,p]*(1-u)+t[q+1,p+1]*u)*v
    return out
# el interior del campus también necesita relieve de 2 m
for i in range(34,46):
    for j in range(38,55):
        if (X0+i*64-O[0]<150 or Z0+j*64-O[1]>-60) and (X0+i*64+64-O[0]>-460):tile(i,j)
before={k:v.copy() for k,v in tiles.items()}
def original(x,z):
    global tiles
    a=tiles;tiles=before;y=height(x,z);tiles=a;return y
# firme que ya existía
b=(D/'carrers.bin').read_bytes();nv,nt=struct.unpack_from('<ii',b);V=np.frombuffer(b,'<f4',nv*2,8).reshape(-1,2).astype(float);tri=np.frombuffer(b,'<u2',nt*3,8+nv*8).reshape(-1,3).astype(int);ed=np.frombuffer(b,'u1',nv,8+nv*8+nt*6)
old=union_all([Polygon(V[t]-O).buffer(.01) for t in tri]);prepare(old);print('firme previo',round(old.area))

# --- vías: nombre, ancho, firme (R asfalto, G losa), puntos y cotas fijas (metro: cota)
def curve(p,step=2.,k=2):
    p=np.asarray(p,float)
    for _ in range(k):p=np.vstack([p[:1],np.column_stack([p[:-1]*.75+p[1:]*.25,p[:-1]*.25+p[1:]*.75]).reshape(-1,2),p[-1:]])
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];u=np.linspace(0,d[-1],round(d[-1]/step)+1);return np.column_stack([np.interp(u,d,c) for c in p.T])
u=np.radians(39);start=jc+np.array([np.cos(u),np.sin(u)])*(J['r']+4.6)
WAYS=[
 ("Avinguda de l'Eix Central",8,'R',[start,(-309,-105.5),(-292,-91),(-259,-62.5),(-247,-50.5),(-224,-22),(-199,0),(-179,16.5),(-140,49.5),(-113,72),(-38,137),(-16,156),(25,190),(36,200),(68,222),(97,247),(124,273),(140,288)]),
 ('Institut Pere Calders',5.4,'R',[(-493,-500),(-484,-503),(-470,-496),(-451.5,-480.5),(-433.3,-461.7),(-424.4,-453.2),(-416,-450),(-402,-449),(-391,-452),(-383,-459),(-378,-466)]),
 ('Camí del Torrent de la Clota',5,'G',[(-46,-223),(-56,-227),(-68,-224),(-80,-217),(-95,-211),(-110,-200),(-123,-182),(-133,-169),(-154,-143),(-167,-126),(-188,-102),(-203,-85),(-218,-81),(-232,-83)]),
 ('Plaça Cívica',5,'G',[(-248,-70),(-262,-57),(-290,-38),(-322,-33),(-340,-28),(-353,-12),(-370,8),(-378.5,19),(-374,27),(-362,36),(-354,42)]),
 ('Carrer de la Vall Moronta',5,'G',[(-323,78.4),(-315,88),(-309,99),(-246,153),(-236,161)]),
 ('Plaça de les Oliveres',5,'G',[(-343,-432),(-322,-406),(-299,-379),(-274,-347),(-262,-335),(-254,-316),(-241,-293),(-212,-268),(-191,-254),(-167,-239),(-147,-227),(-125,-218),(-112,-215),(-94,-212)]),
 ('Avinguda de Serragalliners',5.5,'G',[(-240,-370),(-222,-372),(-202,-365),(-175,-345),(-145,-317),(-106,-289),(-84,-256),(-65,-236),(-46,-223),(-14,-203),(22,-179),(78,-129),(101,-106)]),
]
TOP=129.9;CEIL=129.1;TUN=(9.,83.)      # cota de la plaza, techo del túnel y tramo cubierto (metros desde la glorieta)
PINS={0:[(0,125.73),(2,125.71),(9,125.0),(22,124.3),(60,123.9),(84,123.7)],1:[(0,None),(14,155.3),(58,157),(118,162.2),(134,162.5)]}
smooth=lambda f:(lambda f:f*f*(3-2*f))(np.clip(f,0,1))
def slab(x,z):
    """cota de la losa: la del suelo real, sin el hundimiento del relieve junto a las bocas, y TOP donde el relieve cae a la trinchera"""
    a=axis[-1]-axis[-4];a=a/np.hypot(*a);q=np.column_stack([np.asarray(x,float).ravel(),np.asarray(z,float).ravel()]);q=q-np.maximum((q-axis[-4])@a,0)[:,None]*a
    y=original(*q.T);side=smooth((tun[2]+6.4-distance(points(q),LineString(axis)))/5);return y+(TOP-y)*np.where(y<TOP,np.maximum(smooth((129.3-y)/1.0),side),0)+.015
def solve(p,k,d):
    n=len(p);y=(original if k==3 else height)(*p.T);on=contains_xy(placa.buffer(1.5),*p.T) if k==3 else np.zeros(n,bool)
    if k==3:y=np.where(on,slab(*p.T),y)          # sobre la plaza manda la losa: el paseo llega a su misma cota
    rows,cols,vals,rhs=[],[],[],[];m=0
    def eq(ix,c,b,w):
        nonlocal m
        for a,q in zip(ix,c):rows.append(m);cols.append(a);vals.append(q*w)
        rhs.append(b*w);m+=1
    for i in range(1,n-1):eq((i-1,i,i+1),(1,-2,1),0,70)
    tun=(d<TUN[1]+8) if k==0 else (d>20) if k==1 else np.zeros(n,bool)
    for i in range(n):eq((i,),(1,),y[i],0 if tun[i] else 60 if on[i] else 25 if k>1 and old.distance(Point(p[i]))<1.5 else 1)
    for i in (0,1,n-2,n-1):
        if not(k==0 and i<2) and not(k==1 and i>2):eq((i,),(1,),y[i],60)
    for u,h in PINS.get(k,[]):
        i=int(np.abs(d-u).argmin());eq((i,),(1,),y[i] if h is None else h,60)
    A=coo_matrix((vals,(rows,cols)),shape=(m,n)).tocsr();return spsolve((A.T@A).tocsc(),A.T@np.array(rhs))
def carve(shape,H,t,inner,outer,guard=True,avoid=None,edge=2.5,up=None):
    """lleva el terreno a la rasante: entera hasta `inner` metros del borde y nada a partir de `outer`.
    `up`, por punto del eje: 1 rellena; 0 no, porque ahí la vía va sobre un tablero, y el suelo se queda por debajo de él"""
    a,c,e,g=shape.buffer(outer+3).bounds
    for i in range(int((a+O[0]-X0)//64),int((e+O[0]-X0)//64)+1):
        for j in range(int((c+O[1]-Z0)//64),int((g+O[1]-Z0)//64)+1):
            x,z=np.meshgrid(X0+i*64+np.arange(33)*2.-O[0],Z0+j*64+np.arange(33)*2.-O[1]);q=np.column_stack([x.ravel(),z.ravel()]);e_=distance(points(q),shape)
            s=e_<outer
            if not s.any():continue
            tile(i,j)
            d,ix=t.query(q[s],k=6);w=np.exp(-(d-d[:,:1])/1.6);y=(H[ix]*w).sum(1)/w.sum(1);f=smooth((outer-e_[s])/(outer-inner))
            if guard:
                dm,k=main.query(q[s]);dm=dm-HW[k];dold=distance(points(q[s]),old);f=f*np.clip((dm-3.2)/3,0,1)*np.where(dold<.05,0,np.clip(dold/edge,0,1))
            if avoid is not None:f=f*np.clip(distance(points(q[s]),avoid)/4-.75,0,1)
            v=tiles[(i,j)]=tiles[(i,j)].copy();r=v.ravel()
            if up is not None:h=up[ix[:,0]];y=y-.14*(1-h);f=f*np.where(y>r[s],h*np.where(e_[s]>.2,np.clip((distance(points(q[s]),old)-2.2)/1.2,0,1),1),1)
            r[s]+=(y-r[s])*f
data=[];tun=None;RAMPA=(26.,108.) # tramo de la rampa del Pere Calders que va sobre tablero, entre muros: a 4 m de la calle no cabe un talud
for k,(name,w,kind,p) in enumerate(WAYS):
    p=curve(p);d=np.arange(len(p))*2.;H=solve(p,k,d);t=cKDTree(p);band=LineString(p).buffer(w/2,cap_style='flat')
    if k==0:
        s=(d>=TUN[0])&(d<=TUN[1]);axis=p[s];fl=H[s];tube=LineString(axis).buffer(w/2+1.8,cap_style='flat');mouth=LineString(p[d<=TUN[1]+10]).buffer(w/2+1.8,cap_style='flat')
        carve(mouth,H,t,3.0,3.3,False);tun=(axis,fl,w/2+1.8);placa=LineString(axis).buffer(tun[2]+6.4,cap_style='flat',join_style='mitre')
        carve(LineString(p[d>TUN[1]+6]).buffer(w/2,cap_style='flat'),H,t,1.2,6)
    elif k==1:carve(band,H,t,1.9,4.4,edge=.9,up=np.interp(d,[RAMPA[0]+6,RAMPA[0]+12,RAMPA[1]-12,RAMPA[1]-6],[1,0,0,1]))
    elif name=='Plaça Cívica':carve(band,H,t,1.5,5,avoid=LineString(data[0][3][:50]).buffer(tun[2]+6.4,cap_style='flat')) # la plaza ya es llana: solo se alisa el paso
    else:carve(band,H,t,.7,4.5)
    g=np.abs(np.diff(H))/2;y=original(*p.T);print(f'{name}: {d[-1]:.0f} m, pendiente máx {g.max()*100:.0f} %, relleno {(H-y).max():.1f}, desmonte {(y-H).max():.1f}, cotas {H[0]:.1f}→{H[-1]:.1f}');data.append((name,w,kind,p,H,band))
# --- patio del instituto, a la cota de la rampa
B=W['buildings'];poly=lambda b:Polygon(np.reshape(b[3],(-1,2))-O,[np.reshape(h,(-1,2))-O for h in b[4]]).buffer(0)
yard=next(i for i,b in enumerate(B) if poly(b).contains(Point(-388,-452)) or poly(b).distance(Point(-388,-452))<1.5 and b[1]==11.5);yp=poly(B[yard]);yp=max(get_parts(yp.buffer(-2.6).buffer(2.6)),key=lambda g:g.area);print('patio',yard,round(yp.area),[round(v) for v in yp.bounds]);del B[yard]
carve(yp,np.full(8,162.5),cKDTree(np.array(yp.exterior.coords)[:8]),.8,3.2)

# --- tableros: alturas en una malla de 2 m; el contorno manda
decks=[]
def deck(kind,shape,fn,thick,**extra):
    a,c,e,g=shape.bounds;x0,z0=np.floor(a/2)*2-2,np.floor(c/2)*2-2;nx,nz=int((e-x0)/2)+3,int((g-z0)/2)+3;x,z=np.meshgrid(x0+np.arange(nx)*2,z0+np.arange(nz)*2);h=fn(x.ravel(),z.ravel()).reshape(nz,nx)
    decks.append(dict(kind=kind,poly=np.round(np.array(shape.simplify(.05).exterior.coords[:-1])+O,2).ravel().tolist(),x0=x0+O[0],z0=z0+O[1],nx=nx,nz=nz,h=np.round(h,3).ravel().tolist(),thick=thick,**extra));return shape
axis,fl,half=tun
def cells(shape,s=2.):
    vs={};ix=[];a,c,e,g=shape.bounds
    for x in np.arange(np.floor(a/s)*s,e,s):
        for z in np.arange(np.floor(c/s)*s,g,s):
            for q in get_parts(shape.intersection(box(x,z,x+s,z+s))):
                if q.geom_type!='Polygon' or q.area<.005:continue
                for f in get_parts(constrained_delaunay_triangles(q)):
                    c3=np.array(f.exterior.coords[:3]);a_,b_=c3[1]-c3[0],c3[2]-c3[0];o=a_[0]*b_[1]-a_[1]*b_[0]
                    if abs(o)>1e-4:v=[vs.setdefault((round(r[0]+O[0],2),round(r[1]+O[1],2)),len(vs)) for r in c3];ix+=v if o<0 else [v[0],v[2],v[1]]
    return dict(v=[c for q in vs for c in q],i=ix)
deck('placa',placa,slab,TOP-CEIL,mesh=cells(placa))
def rampa():
    p,H=data[1][3:5];d=np.arange(len(p))*2.;u=np.arange(0,d[-1],.25);t=cKDTree(np.column_stack([np.interp(u,d,c) for c in p.T]));h=np.interp(u,d,H);k=(d>=RAMPA[0])&(d<=RAMPA[1])
    def top(x,z): # en los extremos se posa en el terreno
        q=np.column_stack([x,z]);i=t.query(q)[1];g=height(x,z);return g+(h[i]-g)*smooth(np.minimum(u[i]-RAMPA[0],RAMPA[1]-u[i])/5)+.012
    return deck('rampa',LineString(p[k]).buffer(data[1][1]/2+.5,cap_style='flat'),top,0,w=data[1][1],line=np.round(p[k]+O,2).ravel().tolist())
rampa()
def bridge(a,b,w,ya,yb,**e):
    a,b=np.array(a,float),np.array(b,float);v=b-a;L=np.hypot(*v);v/=L
    return deck('pont',LineString([a,b]).buffer(w/2,cap_style='flat'),lambda x,z:ya+(yb-ya)*np.clip(((x-a[0])*v[0]+(z-a[1])*v[1])/L,0,1),.55,a=[*(a+O)],b=[*(b+O)],w=w,ya=ya,yb=yb,**e)
at=lambda x,z:float(height([x],[z])[0])
torrent=((-230.5,-82.8),(-250,-68));sud=((-354,41.6),(-321.5,80.2))
for q in (torrent,sud):print('puente',[round(at(*e),2) for e in q],[round(float(v),1) for v in height(*np.linspace(q[0],q[1],9).T)])
ponts=[bridge(*torrent,5.4,at(*torrent[0])+.03,max(at(*torrent[1]),slab(np.array([-250.]),np.array([-68.]))[0])+.03),bridge(*sud,5.4,at(*sud[0])+.03,at(*sud[1])+.03)]

# --- edificios que cruzan la calle: el tramo de encima queda volado
eix=data[0][3];eh=data[0][4];ed_=np.arange(len(eix))*2.;et=cKDTree(eix);lanes=LineString(eix[ed_>TUN[1]]).buffer(5.2,cap_style='flat');cover=LineString(eix[ed_<=TUN[1]+1]).buffer(half+3.6,cap_style='flat');out=[];cnt=collections.Counter();piles=[]
walks=union_all([b.buffer(.5) for (_,_,kd,_,_,b) in data[1:]])
def cap_of(b,g):
    y=original(*np.vstack([np.array(r.coords) for r in [g.exterior,*g.interiors]]).T);lo,hi=y.min(),y.max();return lo,max((lo+hi)/2+b[1],hi+2.6)
def emit(b,g,alt):
    for q in get_parts(g):
        if q.geom_type=='Polygon' and q.area>4 and not q.buffer(-.4).is_empty:
            q=q.simplify(.05);e=list(b)+[0]*(8-len(b));e[3]=np.round(np.array(q.exterior.coords[:-1])+O,2).ravel().tolist();e[4]=[np.round(np.array(r.coords[:-1])+O,2).ravel().tolist() for r in q.interiors];e[1]=round(alt[1]-max(alt[0],alt[1]-b[1]),2);out.append(e+[[round(v,2) for v in alt]])
from shapely.geometry.polygon import orient
for b in B:
    g=poly(b)
    if g.is_empty:out.append(b);continue
    g=orient(max(get_parts(g),key=lambda a:a.area));lo,cap=cap_of(b,g)
    if walks.intersects(g):
        a=g.intersection(walks).area
        if a>.5:print('edificio pisado',b[1],round(a,1),[round(v) for v in g.centroid.coords[0]]);cnt['pisados']+=1;r=g.difference(walks);[emit(b,orient(q),(lo-1.5,cap)) for q in get_parts(r) if q.geom_type=='Polygon' and q.area>25];continue
    if cover.intersects(g):
        cnt['sobre el túnel']+=1
        for q in get_parts(g.difference(cover)):emit(b,orient(q),(lo-1.5,cap)) if q.geom_type=='Polygon' else None
        for q in get_parts(g.intersection(cover)):emit(b,orient(q),(CEIL+.1,max(cap,TOP+3))) if q.geom_type=='Polygon' else None
        continue
    if lanes.intersects(g):
        cnt['sobre la calle']+=1;i=et.query(np.array(g.intersection(lanes).centroid.coords[0]))[1];under=eh[i]+4.5;top=max(cap,under+1.4)
        if g.intersection(lanes).area>.45*g.area: # porche entero, sobre pilares
            emit(b,g,(under,top));L=g.exterior.buffer(-.01).union(g.exterior)
            for r in np.arange(0,g.exterior.length,5.2):
                q=np.array(g.buffer(-.55).exterior.interpolate(r*g.buffer(-.55).exterior.length/g.exterior.length).coords[0])
                if LineString(eix).distance(Point(q))>4.9 and all(np.hypot(*(q-w))>3 for w in piles):piles.append(q)
            continue
        for q in get_parts(g.difference(lanes)):emit(b,orient(q),(lo-1.5,cap)) if q.geom_type=='Polygon' else None
        for q in get_parts(g.intersection(lanes)):emit(b,orient(q),(under,top)) if q.geom_type=='Polygon' else None
        continue
    out.append(b)
# Medicina: las dos alas de la facultad pasan por encima de l'Avinguda de Can Domènech
road=lambda x,z:R[main.query((x,z))[1],2]
med=[]
for q in ([(-194.8,381.7),(-200.1,377.1),(-210.5,389.2),(-205.2,393.8)],[(-163.7,410.),(-168.7,405.1),(-179.1,417.2),(-174.1,422.2)]):
    q=np.array(q);c=q.mean(0);v=(q[2]+q[3]-q[0]-q[1])/2;v/=np.hypot(*v);q=q+np.array([-v,-v,v,v])*.5;y=road(*c)+4.9;tpl=[0xc9c2b2,3.9,0x8c8d89,None,[],'',0,0];emit(tpl,orient(Polygon(q)),(y,y+4.2));med.append([*np.round(q+O,2).ravel().tolist(),round(y,2)])
W['buildings']=out;print(dict(cnt),'pilares',len(piles),'edificios',len(B),'→',len(out))

# --- firme nuevo y suelos
disk=Point(jc).buffer(J['r']+5.2,64);S=[]
for (name,w,kind,p,H,band) in data:
    if kind!='R':continue
    fill=union_all([band,disk,old]).buffer(4).buffer(-4).intersection(band.buffer(6));fill=fill if name!='Institut Pere Calders' else fill.intersection(LineString(p[:10]).buffer(9));S.append(union_all([band,fill]).difference(disk).difference(old.buffer(.02)))
S=union_all(S).buffer(-.3).buffer(.3).simplify(.05);S=union_all([g for g in get_parts(S) if g.area>20]);allS=union_all([S.buffer(.06),old,disk]);edge=allS.boundary;verts={};nt_=[]
def vid(q):k=(round(q[0]+O[0],2),round(q[1]+O[1],2));return verts.setdefault(k,nv+len(verts))
for g in get_parts(S):
    prepare(g);a,c,e,h=g.bounds
    for x in np.arange(np.floor(a/4)*4,e,4):
        for z in np.arange(np.floor(c/4)*4,h,4):
            for q in get_parts(g.intersection(box(x,z,x+4,z+4))):
                if q.geom_type!='Polygon' or q.area<.01:continue
                for f in get_parts(constrained_delaunay_triangles(q)):
                    c3=np.array(f.exterior.coords[:3]);a_,b_=c3[1]-c3[0],c3[2]-c3[0];s=a_[0]*b_[1]-a_[1]*b_[0]
                    if abs(s)>1e-3:v=[vid(r) for r in c3];nt_.append(v if s<0 else [v[0],v[2],v[1]])
NV=np.array(list(verts));ne=np.array([min(4.,edge.distance(Point(q-O))) for q in NV]);assert nv+len(NV)<65536
(D/'carrers.bin').write_bytes(struct.pack('<ii',nv+len(NV),nt+len(nt_))+np.vstack([V,NV]).astype('<f4').tobytes()+np.vstack([tri,nt_]).astype('<u2').tobytes()+np.r_[ed,(ne*60).astype('u1')].astype('u1').tobytes());print('malla +',len(NV),len(nt_))
(D/'near.bin').write_bytes(struct.pack('<i',len(tiles))+b''.join(struct.pack('<HH',*k)+(np.maximum(v,0)*50).round().astype('<u2').tobytes() for k,v in sorted(tiles.items())))
from PIL import Image,ImageDraw
im=np.asarray(Image.open(D/'sols.webp').convert('RGB')).astype(int);sx,sz,sw,sh=det['sols'];px=sw/im.shape[1];K=3
def raster(g):
    m=Image.new('L',(im.shape[1]*K,im.shape[0]*K));dr=ImageDraw.Draw(m);f=lambda c:[((x+O[0]-sx)/px*K,(z+O[1]-sz)/px*K) for x,z in c]
    for p in get_parts(g):
        dr.polygon(f(p.exterior.coords),fill=255)
        for r in p.interiors:dr.polygon(f(r.coords),fill=0)
    return np.asarray(m.resize((im.shape[1],im.shape[0]),Image.BOX)).astype(int)
walk=union_all([b for (_,_,kd,_,_,b) in data if kd=='G']+[yp,placa,LineString(eix).buffer(half,cap_style='flat')]).difference(S).difference(old);s_,c_=raster(walk),raster(S.difference(placa))
im[...,1]=np.maximum(im[...,1],s_);im[...,0]=np.where(s_>127,0,im[...,0]);im[...,0]=np.maximum(im[...,0],c_);im[...,1]=np.minimum(im[...,1],255-c_);im[...,2]=np.minimum(im[...,2],255-np.maximum(c_,s_));Image.fromarray(im.astype(np.uint8)).save(D/'sols.webp',lossless=True,method=6)

# --- apartar lo que estorba
zone=union_all([b.buffer(1.) for *_,b in data]+[p.buffer(1.2) for p in ponts]+[LineString(eix).buffer(6),yp.buffer(1)]);prepare(zone);hit=lambda x,z:bool(contains_xy(zone,x-O[0],z-O[1]))
b=(D/'trees.bin').read_bytes();tr=np.frombuffer(b,np.uint8).reshape(-1,10);xy=np.frombuffer(b,'<u2').reshape(-1,5)[:,:2]/10+[X0,Z0]-O;bad=contains_xy(union_all([zone.buffer(.6),placa.buffer(1),LineString(data[1][3][24:]).buffer(8.4)]),*xy.T) # junto a la rampa, las copas de los árboles de abajo quedan a la altura del coche
cnt=collections.Counter(árboles=int(bad.sum()));(D/'trees.bin').write_bytes(tr[~bad].tobytes())
def drop(l,f,k):r=[v for v in l if not f(v)];cnt[k]=len(l)-len(r);return r
n_=len(P);carril=union_all([LineString(P[np.arange(i,i+27)%n_]).buffer(HW[np.arange(i,i+27)%n_].max(),cap_style='flat') for i in range(0,n_,25)]);paso=union_all([carril.buffer(.3)]+[b.buffer(.5) for *_,b in data]+[LineString(np.reshape(r['p'],(-1,3))[:,:2]-O).buffer(2.6) for r in car['routes']]);prepare(paso)
def planta(v,flip=0):
    t,x,z,a=v[:4];c=np.array([x,z])-O;f=np.array([np.sin(a+flip),np.cos(a+flip)]);l,w=dict(bike=(2.6,.55),bench=(.95,.35),picnic=(.95,.85),recycling=(4.4,.8)).get(t,(.2,.2))
    return LineString([c,c+f*3.8] if t=='gate' else [c-f*l,c+f*l]).buffer(w,cap_style='flat')
def estorba(v):
    if v[0]=='gate' and paso.intersects(planta(v)):v[3]=round(v[3]+np.pi,2);cnt['barreras giradas']+=1
    return paso.intersects(planta(v))
def escalera(v):
    g=LineString(np.array(v[0])[:,:2]-O).difference(carril.buffer(1.5));g=max(get_parts(g),key=lambda l:l.length) if not g.is_empty else g
    if g.is_empty or g.length<1.5:return None
    if len(g.coords)!=len(v[0]) or not np.allclose(np.array(g.coords)+O,np.array(v[0])[:,:2]):cnt['escaleras recortadas']+=1
    return [np.round(np.array(g.coords)+O,2).tolist(),*v[1:]]
T=np.roll(P,-1,0)-np.roll(P,1,0);T/=np.hypot(*T.T)[:,None]
def lamp(o):i=min(len(P)-1,round(o[3]/2));return [P[i]+O+np.array([-T[i,1],T[i,0]])*o[4]*(HW[i]+e) for e in(1.5,2.5,4)]
W['objects']=drop(W['objects'],lambda o:o[0]=='lamp' and any(hit(*q) for q in lamp(o)),'farolas')
W['objects']=drop(W['objects'],lambda o:o[0]=='lamp' and any(Polygon(np.reshape(m[:8],(-1,2))).distance(Point(q))<2.5 for m in med for q in lamp(o)),'farolas de Medicina')
W['parking']=drop(W['parking'],lambda v:zone.distance(Point(v[0]-O[0],v[1]-O[1]))<2.2,'aparcados')
det['items']=drop(det['items'],lambda v:hit(v[1],v[2]) or estorba(v),'mobiliario');det['lamps']=drop(det['lamps'],lambda v:hit(*v[:2]),'luces');det['bays']=drop(det['bays'],lambda v:any(hit(*q) for q in v),'plazas')
det['steps']=drop(det['steps'],lambda v:LineString(np.array(v[0])[:,:2]-O).buffer(v[1]/2).intersects(zone),'escaleras');det['steps']=[q for q in map(escalera,det['steps']) if q]
nf=[]
for l in det['fence']:
    run=[]
    for q in l+[None]:
        if q is not None and not hit(*q[:2]):run.append(q);continue
        if len(run)>1:nf.append(run)
        run=[]
det['fence']=nf;cut=union_all([S.buffer(1.5),old.intersection(zone)]);roads=[];lane=union_all([zone.buffer(.5),LineString(eix[ed_<TUN[1]+12]).buffer(half+7)])
for k,w,c in W['roads']:
    q=np.reshape(c,(-1,2))-O;l=LineString(q) if len(q)>1 else None
    if l is None or not l.intersects(lane):roads.append([k,w,c]);continue
    for g in get_parts(l.difference(lane)):
        if g.length>4:roads.append([k,w,np.round(np.array(g.segmentize(4).coords)+O,2).ravel().tolist()])
W['roads']=roads
for v in vida['spots']:
    if hit(v[1],v[2]) and len(v)<5:v.append(1);cnt['gente']+=1
vida['walks']=[[k,l] for k,l in vida['walks'] if k or np.mean([hit(*q) for q in l])<.25]
q=jc+np.array([np.cos(u),np.sin(u)])*(J['r']+7.25);n0=len(vida['queues']);vida['queues']=[l for l in vida['queues'] if min(LineString(eix).distance(Point(v[1]-O[0],v[2]-O[1])) for v in l)>6];cnt['colas']=n0-len(vida['queues'])
car['stubs']=[s for s in car['stubs'] if not(s[0]==5 and s[1]==39)]
# --- vallas, nombres y puntos de regreso
i=6;v=eix[i+1]-eix[i-1];v/=np.hypot(*v);m=eix[3];nx=np.array([-v[1],v[0]]);bar=np.round([*(m-nx*6.2+O),*(m+nx*6.2+O)],2).tolist();car['main'].append(bar)
for r in car['routes']:
    if np.hypot(*(np.reshape(r['p'],(-1,3))[:,:2]-O-m).T).min()<16:r['close'].append(bar);print('valla también en',r['name'])
n0=len(car['free']);car['free']=[f for f in car['free'] if np.hypot(*(np.reshape(f,(2,2)).mean(0)-O-(130,285)))>14];print('salidas',n0,'→',len(car['free']))
for name,w,kind,p,H,band in data:
    car['names']+=[[name,*np.round(q+O).astype(int).tolist()] for q in p[::10]];g=np.gradient(p,axis=0)
    for q,a in list(zip(p,g))[2:-1:4]:car['net']+=[round(float(q[0]+O[0]),1),round(float(q[1]+O[1]),1),round(float(np.arctan2(-a[0],-a[1])),2)]
car['marks'].append(np.round(eix[(ed_>8)&(ed_<ed_[-1]-14)]+O,2).ravel().tolist())
car['nivells']=1
# muros del túnel, prolongados en trinchera hasta donde el terreno baja
line=eix[(ed_>=TUN[0]-1)&(ed_<=TUN[1]+7)];g=np.gradient(line,axis=0);g/=np.hypot(*g.T)[:,None];side=np.column_stack([-g[:,1],g[:,0]]);lh=eh[(ed_>=TUN[0]-1)&(ed_<=TUN[1]+7)];ld=ed_[(ed_>=TUN[0]-1)&(ed_<=TUN[1]+7)]
wall=[[*np.round(q+O,2),round(h,2),1 if TUN[0]<=e<=TUN[1] else 0] for q,h,e in zip(line,lh,ld)]
ramp=data[1];rp,rh=ramp[3],ramp[4];g=np.gradient(rp,axis=0);g/=np.hypot(*g.T)[:,None];rs=np.column_stack([-g[:,1],g[:,0]]);k=(np.arange(len(rp))*2>24)&(np.arange(len(rp))*2<124)
rails=[np.round(rp[k]+rs[k]*sg*(ramp[1]/2+.35)+O,2).ravel().tolist() for sg in(1,-1)]
gate=LineString(rp[-14:]).buffer(ramp[1]/2+.6);ring=yp.buffer(-.5).exterior.difference(gate)
from shapely import line_merge
for l in get_parts(line_merge(ring) if ring.geom_type!='LineString' else ring):
    if l.length>2:rails.append(np.round(np.array(l.segmentize(3).coords)+O,2).ravel().tolist())
N=dict(decks=decks,tunnel=dict(line=wall,half=half,ceil=CEIL,top=TOP),piles=[[*np.round(q+O,2).tolist()] for q in piles],rails=rails,med=med,eix=[[*np.round(q+O,2).tolist(),round(h,2)] for q,h in zip(eix,eh)],ways=[dict(name=n,p=np.round(p+O,2).ravel().tolist()) for n,_,_,p,_,_ in data])
(D/'nivells.json').write_text(json.dumps(N,separators=(',',':')))
for f,v in(('world',W),('detall',det),('vida',vida),('carrers',car)):(D/(f+'.json')).write_text(json.dumps(v,separators=(',',':'),ensure_ascii=False))
print(dict(cnt),'nivells.json',(D/'nivells.json').stat().st_size)
