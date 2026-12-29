"""Circuitos del campus que aprovechan el túnel, la Plaça Cívica, los paseos de Humanitats y la rampa del Pere Calders.
Uso, después de tools/uab_nivells.py:  python tools/uab_circuits.py CARPETA
Solo añade recorridos a data/uab/carrers.json (los marca con `extra`), así que se puede repetir sin rehacer nada más."""
import sys,json,struct,heapq,collections
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d,median_filter,maximum_filter1d,minimum_filter1d
from scipy.spatial import cKDTree
from shapely import Polygon,LineString,MultiLineString,Point,union_all,prepare,get_parts,line_merge,contains_xy
raw,D=Path(sys.argv[1]),Path('data/uab');O=np.array([-2208.,-2336.])
W,car,N=[json.loads((D/(f+'.json')).read_text()) for f in('world','carrers','nivells')];car['routes']=[r for r in car['routes'] if not r.get('extra')]
R=np.fromfile(D/'road.bin','<f4').reshape(-1,13).astype(float);P=R[:-1,:2]-O;HW=R[:-1,3]/2;n=len(P);main=cKDTree(P)
J=[dict(c=np.array([j['x'],j['z']])-O,r=j['r'],main=j['main']) for j in W['junctions']]

def resample(p,step=2.,loop=False):
    p=np.asarray(p,float);p=np.vstack([p,p[:1]]) if loop else p
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];k=max(2,round(d[-1]/step)+(not loop));u=np.linspace(0,d[-1],k,endpoint=not loop)
    return np.column_stack([np.interp(u,d,c) for c in p.T])

# --- calles de OpenStreetMap, para trazar por ellas
WIDE={'tertiary','residential','unclassified','tertiary_link','living_street','service'};graph=collections.defaultdict(dict)
root=ET.parse(raw/'uab.osm').getroot();XY={q.get('id'):((float(q.get('lon'))-2.108)*83490,(41.502-float(q.get('lat')))*111060) for q in root.findall('node')}
for w in root.findall('way'):
    t={a.get('k'):a.get('v') for a in w.findall('tag')};ids=[a.get('ref') for a in w.findall('nd')]
    if t.get('highway') not in WIDE or t.get('tunnel') or t.get('access') in('private','no') or t.get('service') in('parking_aisle','driveway'):continue
    for a,b in zip(ids,ids[1:]):graph[a][b]=graph[b][a]=np.hypot(XY[a][0]-XY[b][0],XY[a][1]-XY[b][1])
ids=list(graph);nodes=cKDTree([XY[i] for i in ids])
def street(*pts):
    """camino más corto por las calles pasando por los puntos dados"""
    ks=[ids[nodes.query(p)[1]] for p in pts];out=[]
    for a,b in zip(ks,ks[1:]):
        far={a:0};prev={};q=[(0,a)]
        while q:
            d,k=heapq.heappop(q)
            if k==b:break
            if d>far[k]:continue
            for m,l in graph[k].items():
                if d+l<far.get(m,1e9):far[m]=d+l;prev[m]=k;heapq.heappush(q,(d+l,m))
        assert b in far,('sin camino',XY[a],XY[b])
        l=[b]
        while l[-1]!=a:l.append(prev[l[-1]])
        out+=l[::-1][1 if out else 0:]
    return np.array([XY[i] for i in out])

# --- trozos: (tipo, puntos, ancho). Tipos: c circuito, s calle, w paseo o túnel, p puente
WAY=[np.reshape(w['p'],(-1,2))-O for w in N['ways']];WIDTH=[8,5,5,5,5,5,5]
def cir(a,b):
    """tramo del circuito por metros; si a > b se recorre al revés"""
    lo,hi=min(a,b),max(a,b);q=P[np.arange(lo//2,hi//2)%n];return('c',q if a<b else q[::-1],None)
def st(*p):return('s',street(*p),None)
def way(i,a=0,b=None):
    q=WAY[i];b=(len(q)-1)*2 if b is None else b;lo,hi=min(a,b),max(a,b);q=q[lo//2:hi//2+1];return('w',q if a<b else q[::-1],WIDTH[i])
def end(i):return(len(WAY[i])-1)*2
def arc(j,a,b):u=np.radians(np.linspace(a,b,max(3,int(abs(b-a)/5))));return('c',J[j]['c']+(J[j]['r']+.7)*np.column_stack([np.cos(u),np.sin(u)]),None)
def pont(i,rev=False):
    d=[d for d in N['decks'] if d['kind']=='pont'][i];q=np.array([d['a'],d['b']])-O;q=resample(q,1.);return('p',q[::-1] if rev else q,5)
def line(*p,w=5):return('w' if w else 's',np.array(p,float),w or None)
near=lambda i,q:int(np.hypot(*(WAY[i]-q).T).argmin())*2                # metro de un paseo más próximo a un punto
fork=near(2,(-95,-211));fork5=near(5,(-95,-211))
EIX=[way(0),st((150,297),(305,428))];EIXR=[st((305,428),(150,297)),way(0,end(0),0)]
CIVICA=[way(4,end(4),0),pont(1,True),way(3,end(3),0),pont(0,True)]     # de la Vall Moronta a la plaza y al otro lado del Eix
MORONTA=st((-40,492),(-13,442),(10,373),(-228,168))
CLOTA=[way(2,end(2),2),st((-46,-228),(-59,-258)),arc(8,97,-124)]          # del puente de la Cívica a la glorieta de Humanitats
ESCOLA=line((-531,-556),(-535,-565),(-542,-571),(-552,-573),(-562,-570),(-570,-565),w=0)
ROUTES=[
 dict(name='Túnel de la Cívica',parts=[cir(692,2756),arc(5,140,39),*EIX,arc(1,222,126)]),
 dict(name='Anella Nord',parts=[cir(2776,4576+634),arc(1,-20,-138),*EIXR,arc(5,39,-166)]),
 dict(name='Doble Cívica',parts=[*EIX,arc(1,222,126),cir(692,1190),arc(3,66,-41),MORONTA,*CIVICA,*CLOTA,cir(4026,3768),st((-300,-466),(-421,-450),(-529,-551)),ESCOLA,cir(3362,2776),arc(5,194,39)],flow=1),
 dict(name="Volta d'Humanitats",parts=[cir(3756,4282),st((108,-118),(101,-103)),way(6,near(6,(98,-109)),near(6,(-46,-223))),way(2,2,fork),way(5,fork5,0),st((-336,-437),(-300,-466))],flow=1),
 dict(name='Pujada al Pere Calders',parts=[*EIXR,arc(5,39,-166),cir(2776,3362),('s',ESCOLA[1][::-1],None),st((-529,-551),(-500,-506)),way(1)],open=1,flow=-1),
 dict(name='Carme, Vila i Eix',parts=[*EIX,arc(1,222,126),cir(692,950),arc(2,-20,-215),st((52,653),(-14,681),(-297,709),(-594,441),(-582,415),(-593,411),(-652,378),(-921,301)),st((-914,275),(-914,197),(-720,197),(-690,197)),cir(2302,2756),arc(5,140,39)]),
 dict(name='La Integral',parts=[*EIX,arc(1,222,126),cir(692,950),arc(2,-20,-215),st((52,653),(-14,681),(-297,709),(-594,441),(-582,415),(-547,335)),cir(1858,1222),arc(3,-168,-78),MORONTA,*CIVICA,*CLOTA,cir(4026,3518),arc(7,20,-196),cir(3460,2776),arc(5,194,39)],flow=1),
]
def smooth(p,s,loop):return gaussian_filter1d(p,s,axis=0,mode='wrap' if loop else 'nearest')
ease=lambda d:(lambda t:t*t*(3-2*t))(np.clip(d,0,1))
def build(r):
    loop=not r.get('open');pts=[];keep=[];kind=[];wide=[]
    for k,q,w in r['parts']:
        q=resample(q,1.)
        if pts and np.hypot(*(q[0]-pts[-1][-1]))<1.5:q=q[1:]
        u=np.arange(len(q));e=np.minimum(u,u[::-1]);pts.append(q);keep.append(np.zeros(len(q)) if k=='s' else ease((e-10)/12) if k=='c' else ease((e-4)/9));kind+=[k]*len(q);wide+=[w or 0]*len(q)
    out=[];kk=[];kd=[];wd=[];i0=0
    for i,q in enumerate(pts):
        m0=len(q);out.append(q);kk.append(keep[i]);kd+=kind[i0:i0+m0];wd+=wide[i0:i0+m0]
        if i<len(pts)-1 or loop:
            b=pts[(i+1)%len(pts)][0];g=np.hypot(*(b-q[-1]));m=int(g)
            if g>45:print('  hueco de',round(g),'m entre trozos',i,q[-1].round(),b.round())
            if m>1:
                j=(i0+m0)%len(kind);t='s' if 's' in(kind[i0+m0-1],kind[j]) else kind[j];w=max(wide[i0+m0-1],wide[j])
                out.append(q[-1]+(b-q[-1])*np.linspace(0,1,m+1)[1:-1,None]);kk.append(np.zeros(m-1));kd+=[t]*(m-1);wd+=[w]*(m-1)
        i0+=m0
    p=np.vstack(out);k=np.concatenate(kk)[:,None];kd=np.array(kd);wd=np.array(wd,float)
    # las esquinas de los paseos se redondean menos que las de las calles, que tienen sitio
    tight=gaussian_filter1d(np.isin(kd,['w','p']).astype(float),6,mode='wrap' if loop else 'nearest')[:,None];s=smooth(p,8,loop)*(1-tight)+smooth(p,4.5,loop)*tight;q=p*k+s*(1-k)
    if not loop:q[[0,-1]]=p[[0,-1]]
    for j in J:
        if j['main']:v=q-j['c'];l=np.linalg.norm(v,axis=1);q=np.where((l<j['r']+.15)[:,None]&(l>1)[:,None],j['c']+v*((j['r']+.15)/np.maximum(l,.1))[:,None],q)
    z=resample(q,2.,loop);ix=cKDTree(q).query(z)[1];return z,kd[ix],wd[ix]
def curvature(p,loop):
    if loop:t=np.roll(p,-1,0)-np.roll(p,1,0)
    else:t=np.gradient(p,axis=0)
    a=np.unwrap(np.arctan2(t[:,1],t[:,0]));m='wrap' if loop else 'nearest'
    d=(np.roll(a,-1)-np.roll(a,1)+np.pi)%(2*np.pi)-np.pi if loop else np.gradient(a)*2
    return gaussian_filter1d(d,1.2,mode=m)/4

# --- firme: calles, circuito y anillos; los paseos cuentan para saber dónde va una valla
b=(D/'carrers.bin').read_bytes();nv,nt=struct.unpack_from('<ii',b);V=np.frombuffer(b,'<f4',nv*2,8).reshape(-1,2).astype(float)-O;tri=np.frombuffer(b,'<u2',nt*3,8+nv*8).reshape(-1,3).astype(int)
S=union_all([Polygon(V[t]).buffer(.02) for t in tri])
lane=union_all([LineString(P[np.arange(i,i+27)%n]).buffer(HW[np.arange(i,i+27)%n].max(),cap_style='flat') for i in range(0,n,25)]);rings=[j for j in J if j['main']]
annulus=union_all([Point(j['c']).buffer(j['r']+5.25).difference(Point(j['c']).buffer(j['r']-5.25)) for j in rings]);island=union_all([Point(j['c']).buffer(j['r']-5.3) for j in rings])
paved=union_all([S,lane,annulus]).buffer(.3).buffer(-.3).difference(island);prepare(paved)
walks=union_all([LineString(q).buffer(WIDTH[i]/2,cap_style='flat') for i,q in enumerate(WAY) if i]);area=union_all([paved,walks]).buffer(.3).buffer(-.3);prepare(area)
roofs=union_all([Polygon(np.reshape(b[3],(-1,2))-O).buffer(0) for b in W['buildings'] if not(len(b)>8 and b[8] and b[8][0]>1)]);prepare(roofs)
decks=[(Polygon(np.reshape(d['poly'],(-1,2))-O),d) for d in N['decks']]
def level(q):
    """cota del tablero (plaza o puente) que hay en un punto; None si se pisa el terreno"""
    for g,d in sorted(decks,key=lambda a:a[1]['kind']!='pont'):
        if not g.buffer(.05).contains(Point(q)):continue
        if d['kind']=='pont':a,b=np.array(d['a'])-O,np.array(d['b'])-O;v=b-a;L=np.hypot(*v);return d['ya']+(d['yb']-d['ya'])*np.clip(((q-a)@v)/L/L,0,1)
        x,z=(q[0]+O[0]-d['x0'])/2,(q[1]+O[1]-d['z0'])/2;i,j=int(x),int(z);u,v=x-i,z-j;h=np.array(d['h']).reshape(d['nz'],d['nx']);return(h[j,i]*(1-u)+h[j,i+1]*u)*(1-v)+(h[j+1,i]*(1-u)+h[j+1,i+1]*u)*v
def widths(p,nx,st=.5):
    out=[]
    for q,v in zip(p,nx):
        r=[]
        for sg in(-1,1):
            u=0
            while u<9 and contains_xy(paved,*(q+v*sg*(u+st))):u+=st
            r.append(u)
        out.append(r)
    return np.array(out)
def barriers(corridor):
    rest=area.difference(corridor);rest=rest.buffer(-.9).buffer(1).intersection(area);out=[]
    for g in get_parts(rest):
        if g.is_empty or g.area<14 or corridor.buffer(4).contains(g):continue
        tips=[];e=corridor.boundary.intersection(g.buffer(.25))
        for l in get_parts(e if e.geom_type=='LineString' else line_merge(e)) if not e.is_empty and e.geom_type in('LineString','MultiLineString') else []:
            if l.geom_type!='LineString' or l.length<1.4:continue
            c=np.array(l.simplify(.45).coords)
            for a,b in zip(c,c[1:]):
                if np.hypot(*(b-a))>.8:out.append([*a,*b])
            tips+=[c[0],c[-1]]
        for u in range(0,len(tips),2):
            for v in range(u+2,len(tips),2):
                a,b=min(((a,b) for a in tips[u:u+2] for b in tips[v:v+2]),key=lambda q:np.hypot(*(q[0]-q[1])))
                if .5<np.hypot(*(b-a))<4.5 and contains_xy(area,*((a+b)/2)) and not corridor.buffer(-.3).intersects(LineString([a,b])):out.append([*a,*b])
    return out
PLACA=union_all([LineString(WAY[i]).buffer(1.5) for i in (3,4)]);prepare(PLACA)
def guides(p,ww,kv,cor,loop):
    """en la plaza no hay bordillos que marquen el camino: vallas por fuera de las curvas y parejas sueltas en las rectas"""
    on=contains_xy(PLACA,*p.T);t=np.roll(p,-1,0)-np.roll(p,1,0);t/=np.linalg.norm(t,axis=1)[:,None];nx=np.column_stack([-t[:,1],t[:,0]]);out=[];k=gaussian_filter1d(kv,3,mode='wrap');gap=0
    def panel(i,j,sg):
        a,b=[p[q]+nx[q]*sg*(ww[q]/2+1.15) for q in(i,j)];l=LineString([a,b]);h=[level(q) is None for q in(a,b)]
        if l.length>.8 and roofs.distance(l)>.5 and not l.intersects(cor.buffer(-.25)) and h[0]==h[1] and not any(g.distance(l)<5 for g,d in decks if d['kind']=='pont') and not any(LineString([v[:2],v[2:]]).distance(l)<1 for v in out[:-1]):out.append([*a,*b])
    for i in range(4,len(p)-6):
        if not(on[i] and on[i+2]):gap=0;continue
        if abs(k[i])>1/42:
            if i%2==0:panel(i,i+2,-np.sign(k[i]))
            gap=0
        else:
            gap+=1
            if gap%14==5:panel(i,i+2,1);panel(i,i+2,-1)
    return out
# ninguna valla de los recorridos anteriores se queda dentro de la calzada
for r in car['routes']:
    a=np.reshape(r['p'],(-1,3)).astype(float);p,w=a[:,:2]-O,a[:,2]/2;t=cKDTree(p)
    for v in r['close']:
        A,B=np.array(v[:2])-O,np.array(v[2:4])-O;q=A+(B-A)*np.linspace(0,1,9)[:,None];d,i=t.query(q);k=int((d-w[i]).argmin());g=w[i[k]]+.4-d[k]
        if .1<g<3 and d[k]>1:m=(q[k]-p[i[k]])/d[k]*g;v[:4]=np.round([*(A+m+O),*(B+m+O)],2).tolist();print(r['name'],': valla apartada',round(float(g),1),'m')
# una casa que se mete en la calle la estrecha: el eje se aparta lo justo, sin cambiar los metros del recorrido
for r in car['routes']:
    a=np.reshape(r['p'],(-1,3)).astype(float);p,w=a[:,:2]-O,a[:,2];mode='nearest' if r.get('open') else 'wrap';side=lambda p:(lambda t:np.column_stack([-t[:,1],t[:,0]])/np.hypot(*t.T)[:,None])(np.roll(p,-1,0)-np.roll(p,1,0))
    lejos=np.array([main.query(q)[0]>9 and all(np.hypot(*(q-j['c']))>j['r']+16 for j in J) for q in p]);nx=side(p);f=widths(p,nx,.1);tight=(f.min(1)<w/2-.35)&lejos&np.array([roofs.distance(Point(q))<v/2+.6 for q,v in zip(p,w)])
    if r.get('y') or not tight.any():continue
    sh=np.where(tight,(f[:,1]-f[:,0])/2,0);sh=gaussian_filter1d(maximum_filter1d(np.maximum(sh,0),9,mode=mode)-maximum_filter1d(np.maximum(-sh,0),9,mode=mode),3,mode=mode);q=p+nx*sh[:,None];f=widths(q,side(q),.1);mv=np.abs(sh)>.03
    ww=np.where(mv,gaussian_filter1d(minimum_filter1d(np.where(mv,np.minimum(w,2*f.min(1)+.2),w),5,mode=mode),2,mode=mode),w);k=curvature(q,not r.get('open'));r['k']=[round(float(k[i]),5) if mv[i] else v for i,v in enumerate(r['k'])]
    r['p']=np.round(np.column_stack([np.where(mv[:,None],q,p)+O,ww]),2).ravel().tolist();print(r['name'],': apartado de las casas en',int(tight.sum())*2,'m, hasta',round(float(np.abs(sh).max()),2),'m; ancho mínimo',round(float(ww[mv].min()),1))
rg=np.random.default_rng(11);vida=json.loads((D/'vida.json').read_text());first=len(car['routes']);tube=LineString(WAY[0][:46]).buffer(N['tunnel']['half']+.4,cap_style='flat')
for r in ROUTES:
    loop=not r.get('open');p,kd,wd=build(r);m=len(p);mode='wrap' if loop else 'nearest'
    def tangents(p):t=np.roll(p,-1,0)-np.roll(p,1,0) if loop else np.gradient(p,axis=0);return t/np.linalg.norm(t,axis=1)[:,None]
    t=tangents(p);nx=np.column_stack([-t[:,1],t[:,0]]);free=median_filter(widths(p,nx),size=(31,1),mode=mode);road=kd=='s'
    # las calles se centran en su firme; el circuito y los paseos ya lo están
    d,i=main.query(p);sh=gaussian_filter1d(np.where(road,np.clip((free[:,1]-free[:,0])/2,-6,6),0),9,mode=mode)
    if not loop:sh[-20:]*=np.linspace(1,0,20)
    p=p+nx*sh[:,None];ww=np.where(wd>0,wd,np.where((kd=='c')&(d<2),HW[i]*2,np.clip(free.sum(1)-.3,5,17)));ww=gaussian_filter1d(ww,4,mode=mode)
    q=resample(np.column_stack([p,ww]),2.,loop);ix=cKDTree(p).query(q[:,:2])[1];p,ww,kd=q[:,:2],q[:,2],kd[ix];kv=curvature(p,loop);kk=np.abs(kv);m=len(p)
    if loop:
        # salida y meta: la recta más larga con calzada ancha y a cielo abierto
        bad=(ww<6.8)|np.array([tube.distance(Point(v))<14 for v in p]);cost=np.array([kk[np.arange(s-25,s+45)%m].max()+.4*kk[np.arange(s-25,s+45)%m].mean()+.2*bad[np.arange(s-12,s+30)%m].mean() for s in range(m)]);s0=int(cost.argmin());p,ww,kv,kk=[np.roll(a,-s0,axis=0) for a in(p,ww,kv,kk)];kd=np.roll(kd,-s0)
    y={}
    for i in np.where(np.isin(kd,['w','p']))[0]:
        if tube.buffer(1).contains(Point(p[i])) and abs((np.gradient(p,axis=0)[i]/2)@np.array([.77,.64]))>.8:continue # dentro del túnel manda el terreno
        h=level(p[i])
        if h is not None:y[int(i)]=round(float(h),2)
    span=lambda a:np.arange(a,a+11)%m if loop else np.arange(a,min(m,a+11));cor=union_all([LineString(p[span(a)]).buffer(ww[span(a)].max()/2+.9,cap_style='flat',join_style='round') for a in range(0,m-1,10)]);close=[]
    for v in barriers(cor)+guides(p,ww,kv,cor,loop):
        a,b=np.array(v[:2]),np.array(v[2:]);h=level((a+b)/2);close.append([*np.round(np.r_[a+O,b+O],2).tolist(),*([round(float(h),2)] if h is not None and not tube.contains(Point((a+b)/2)) else [])])
    people=[]
    for a,b,x,z,*_ in close:
        A,B=np.array([a,b])-O,np.array([x,z])-O;v=B-A;L=np.hypot(*v);v/=L;nn=np.array([-v[1],v[0]])
        if L<3:continue
        if cor.contains(Point((A+B)/2+nn*1.2)):nn=-nn
        for u in np.arange(.6,L-.4,.85):
            if rg.random()<.5:
                q=A+v*u+nn*rg.uniform(.7,1.5)
                if not cor.contains(Point(q)) and roofs.distance(Point(q))>.6 and not tube.contains(Point(q)):f=-nn+v*rg.uniform(-.4,.4);people.append([2 if len(people)%6 else 3,*np.round(q+O,2).tolist(),round(float(np.arctan2(*f)),2)])
    off=round(union_all([LineString(p[span(a)]).buffer(2.3) for a in range(0,m-1,10)]).difference(area.buffer(.6)).difference(union_all([g for g,_ in decks])).area);hit=round(union_all([LineString(p[span(a)]).buffer(2.2) for a in range(0,m-1,10)]).intersection(roofs).area,1)
    o=dict(name=r['name'],p=np.round(np.column_stack([p+O,ww]),2).ravel().tolist(),k=np.round(kv,5).tolist(),close=close,people=people,extra=1)
    if y:o['y']=y
    for k in('open','flow'):
        if k in r:o[k]=r[k]
    if ww.min()<6:o['narrow']=1
    car['routes'].append(o);print(f"{r['name']}: {m*2-(0 if loop else 2)} m · radio mín {1/kk.max():.1f} · ancho {ww.min():.1f}–{ww.max():.1f} · vallas {len(close)} · público {len(people)} · tablero {len(y)} · fuera de firme {off} m² · edificios {hit} m²")
(D/'carrers.json').write_text(json.dumps(car,separators=(',',':'),ensure_ascii=False));print('carrers.json',(D/'carrers.json').stat().st_size)
