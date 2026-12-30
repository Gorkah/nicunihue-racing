"""Zonas de las misiones: aparcamiento bajo la Plaça Cívica (una calzada a cada lado y plazas en medio) y Vila Universitària.
Uso, después de tools/uab_nivells.py:  python tools/uab_missions.py
Ensancha la excavación bajo la plaza, alarga la losa, añade el segundo carril al firme y prepara las escaleras del bar de la Vila.
Marco de la Cívica: origen A, `s` a lo largo del Eix Central y `u` hacia el sudoeste."""
import json,struct,collections
from pathlib import Path
import numpy as np
from shapely import Polygon,LineString,Point,union_all,prepare,get_parts,contains_xy,constrained_delaunay_triangles,box,distance,points
D=Path('data/uab');O=np.array([-2208.,-2336.]);X0,Z0=-4864,-5376
W,det,vida,car,niv=[json.loads((D/(f+'.json')).read_text()) for f in('world','detall','vida','carrers','nivells')]
assert not niv.get('civica'),'estos datos ya llevan las zonas de las misiones'
b=(D/'near.bin').read_bytes();tiles={};o=4
for _ in range(struct.unpack_from('<i',b)[0]):tiles[struct.unpack_from('<HH',b,o)]=np.frombuffer(b,'<u2',33*33,o+4).reshape(33,33).astype(float)/50;o+=4+33*33*2
before={k:v.copy() for k,v in tiles.items()}
def height(x,z,T=None):
    T=T or tiles;x,z=np.atleast_1d(x).astype(float)+O[0]-X0,np.atleast_1d(z).astype(float)+O[1]-Z0;out=np.empty(len(x))
    for k,(a,c) in enumerate(zip(x/64,z/64)):
        i,j=int(a),int(c);t=T[(i,j)];u,v=(a-i)*32,(c-j)*32;p,q=min(31,int(u)),min(31,int(v));u-=p;v-=q
        out[k]=(t[q,p]*(1-u)+t[q,p+1]*u)*(1-v)+(t[q+1,p]*(1-u)+t[q+1,p+1]*u)*v
    return out
smooth=lambda f:(lambda f:f*f*(3-2*f))(np.clip(f,0,1))
# --- marco de la Cívica
A=np.array([-309.,-105.5]);t_=np.array([.757,.653]);t_/=np.hypot(*t_);n_=np.array([-t_[1],t_[0]])
su=lambda q:np.column_stack([(np.atleast_2d(q)-A)@t_,(np.atleast_2d(q)-A)@n_])
xz=lambda s,u:A+np.outer(np.atleast_1d(s),t_)+np.outer(np.atleast_1d(u),n_)
rect=lambda s0,s1,u0,u1:Polygon(np.vstack([xz(a,b) for a,b in((s0,u0),(s1,u0),(s1,u1),(s0,u1))]))
eix=np.array(niv['eix'])[:,:2]-O;es,eu=su(eix).T;k=(es>-12)&(es<130);k&=np.abs(eu)<12;eS,eU=es[k],eu[k];i=np.argsort(eS);eS,eU=eS[i],eU[i];eH=height(*eix[k][i].T)
fl=lambda s:np.interp(s,eS,eH);ax=lambda s:np.interp(s,eS,eU)
S0,S1=-.2,71.5;TOP,CEIL=129.9,129.1;WALL=23.4;LANE=12.9
print('rasante',[round(float(fl(s)),2) for s in(-10,0,10,20,40,60,72,90,110)])
# carril de bajada: sale de la glorieta, pasa bajo la plaza y se une al eje pasado el túnel
def curve(p,step=2.,k=3):
    p=np.asarray(p,float)
    for _ in range(k):p=np.vstack([p[:1],np.column_stack([p[:-1]*.75+p[1:]*.25,p[:-1]*.25+p[1:]*.75]).reshape(-1,2),p[-1:]])
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];u=np.linspace(0,d[-1],round(d[-1]/step)+1);return np.column_stack([np.interp(u,d,c) for c in p.T])
LS=curve([(-13,9.6),(-8,11.4),(-2,LANE),(20,LANE),(52,LANE),(74,LANE),(84,11.2),(97,5.4),(108,2.6),(118,1.4)]);line=np.vstack([xz(a,b) for a,b in LS])
band=LineString(line).buffer(2.5,cap_style='flat');under=rect(S0,S1,-5.8,WALL);inner=rect(S0,S1,-4.05,WALL)
# --- excavación
def carve(shape,fn,inn,out):
    a,c,e,g=shape.buffer(out+3).bounds
    for i in range(int((a+O[0]-X0)//64),int((e+O[0]-X0)//64)+1):
        for j in range(int((c+O[1]-Z0)//64),int((g+O[1]-Z0)//64)+1):
            x,z=np.meshgrid(X0+i*64+np.arange(33)*2.-O[0],Z0+j*64+np.arange(33)*2.-O[1]);q=np.column_stack([x.ravel(),z.ravel()]);d=distance(points(q),shape);s=d<out
            if not s.any():continue
            v=tiles[(i,j)].copy();r=v.ravel();r[s]+=(fn(q[s])-r[s])*smooth((out-d[s])/(out-inn));tiles[(i,j)]=v
floor=lambda q:fl(su(q)[:,0])
def lanes(q): # fuera del túnel el carril enlaza con el terreno: en la punta de la glorieta manda la cota que ya había
    s=su(q)[:,0];return floor(q)
carve(LineString(line[LS[:,0]<2]).buffer(2.5,cap_style='flat'),lanes,1.0,4.5);carve(LineString(line[LS[:,0]>69]).buffer(2.5,cap_style='flat'),lanes,1.0,4.5)
carve(rect(S0+.4,S1-.4,-5.8,WALL),floor,3.0,3.3)
# --- losa: la antigua más la franja nueva
old=niv['decks'][0];oldp=Polygon(np.reshape(old['poly'],(-1,2))-O);EDGE=WALL+6.4;slab_=union_all([oldp,rect(S0,S1,8,EDGE)]).buffer(.02).buffer(-.02).simplify(.05)
oh=np.array(old['h']).reshape(old['nz'],old['nx'])
def oldh(x,z):
    u=np.clip((x+O[0]-old['x0'])/2,0,old['nx']-1.001);v=np.clip((z+O[1]-old['z0'])/2,0,old['nz']-1.001);p,q=u.astype(int),v.astype(int);u=u-p;v=v-q
    return (oh[q,p]*(1-u)+oh[q,p+1]*u)*(1-v)+(oh[q+1,p]*(1-u)+oh[q+1,p+1]*u)*v
def top(x,z):
    q=np.column_stack([x,z]);s,u=su(q).T;y=height(x,z,before);y=y+(TOP-y)*np.where(y<TOP,np.maximum(smooth((129.6-y)/.8),smooth((s-60)/8)),0);y=np.where(s<4,np.maximum(y,TOP),y)
    return np.where(u<10,oldh(x,z),oldh(x,z)*(1-smooth((u-10)/3))+np.clip(y,TOP-.02,130.6)*smooth((u-10)/3))+0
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
a,c,e,g=slab_.bounds;x0,z0=np.floor(a/2)*2-2,np.floor(c/2)*2-2;nx,nz=int((e-x0)/2)+3,int((g-z0)/2)+3;x,z=np.meshgrid(x0+np.arange(nx)*2,z0+np.arange(nz)*2);h=top(x.ravel(),z.ravel())
niv['decks'][0]=dict(kind='placa',poly=np.round(np.array(slab_.exterior.coords[:-1])+O,2).ravel().tolist(),x0=x0+O[0],z0=z0+O[1],nx=nx,nz=nz,h=np.round(h,3).tolist(),thick=TOP-CEIL,mesh=cells(slab_));print('losa',round(oldp.area),'→',round(slab_.area),'m²; cotas',h.min().round(2),h.max().round(2))
def slabh(x,z):return top(np.atleast_1d(x).astype(float),np.atleast_1d(z).astype(float))
# --- edificios de encima: apoyan en la losa, no en el fondo; los de al lado conservan su cubierta aunque baje el suelo
poly=lambda b:Polygon(np.reshape(b[3],(-1,2))-O).buffer(0);cnt=collections.Counter()
for bd in W['buildings']:
    p=poly(bd)
    if p.is_empty or not p.intersects(slab_.buffer(4)):continue
    c=np.reshape(bd[3],(-1,2))-O;inside=p.intersection(slab_).area/p.area;alt=bd[8] if len(bd)>8 else None
    if inside>.5 and su(c)[:,1].max()>-8:
        cap=alt[1] if alt else None
        if cap is None:y=height(*c.T,before);cap=max((y.min()+y.max())/2+bd[1],y.max()+2.6)
        lo=CEIL+.5;bd[8:]=[[round(lo,2),round(float(cap),2)]];bd[1]=round(min(bd[1],cap-lo),2);cnt['sobre la losa']+=1
    elif not alt:
        y=height(*c.T,before);y1=height(*c.T)
        if np.abs(y-y1).max()>.3:cap=max((y.min()+y.max())/2+bd[1],y.max()+2.6);bd+= [0]*(8-len(bd));bd[8:]=[[round(float(y.min())-1.5,2),round(float(cap),2)]];bd[1]=round(min(bd[1],bd[8][1]-bd[8][0]),2);cnt['cubierta fijada']+=1
# el edificio de la esquina cerraba la boca del segundo carril: ahí vuela sobre la calzada, como ya hacía sobre el primero
boca=rect(-16,-2,4,15.7);out=[]
for bd in W['buildings']:
    p=poly(bd)
    if len(bd)>8 and bd[8] and bd[8][0]<CEIL-1 and not p.is_empty and p.intersection(boca).area>4:
        for g,alt in ((p.intersection(boca),[CEIL+.1,132.9]),(p.difference(boca),bd[8])):
            for q in get_parts(g):
                if q.geom_type=='Polygon' and q.area>2:out.append([bd[0],round(alt[1]-alt[0],2) if alt is not bd[8] else bd[1],bd[2],np.round(np.array(q.exterior.coords[:-1])+O,2).ravel().tolist(),[],*bd[5:8],[round(float(v),2) for v in alt]]);cnt['boca']+=1
    else:out.append(bd)
W['buildings']=out;print(dict(cnt))
# --- biblioteca de Ciències Socials y cafetería: pabellón bajo de hormigón con un paso cubierto en medio (marco del porche, como PORCHE en civica.js)
Bo,Bt=np.array([-179.,17.]),np.array([.7632,.6462]);Bn=np.array([-Bt[1],Bt[0]]);bxz=lambda q:Bo+np.outer(np.asarray(q,float)[:,0],Bt)+np.outer(np.asarray(q,float)[:,1],Bn)
brect=lambda s0,s1,u0,u1:Polygon(bxz([(s0,u0),(s1,u0),(s1,u1),(s0,u1)]));BF=123.1;solar=brect(-1.5,54,10.45,97)
out=[]
for bd in W['buildings']:
    p=poly(bd)
    if p.is_empty or not p.intersects(solar.buffer(6)):out.append(bd);continue
    c=np.array(p.centroid.coords[0]);a=bd[8] if len(bd)>8 else None
    if p.difference(solar).area<.05*p.area:cnt['pabellón −']+=1;continue
    if p.intersection(solar).area>8:
        for q in get_parts(p.difference(solar).buffer(-.6,join_style='mitre').buffer(.6,join_style='mitre')):
            if q.geom_type=='Polygon' and q.area>12:out.append([bd[0],bd[1],bd[2],np.round(np.array(q.exterior.coords[:-1])+O,2).ravel().tolist(),[np.round(np.array(h.coords[:-1])+O,2).ravel().tolist() for h in q.interiors],*bd[5:8],*([a] if a else [])]);cnt['pabellón /']+=1
        continue
    if a and a[0]==123.93 and p.distance(solar)<30:top_=128.6 if a[1]<132 else 129.6;bd=[*bd[:8],[a[0],top_]];bd[1]=round(top_-a[0],2);cnt['cubierta de la avenida']+=1
    out.append(bd)
W['buildings']=out;print(dict(cnt))
rampas=[curve(q) for q in ([(-27,2.6),(-23,6),(-16,14),(-9,24),(-3,37),(2,45),(8,46)],[(69,2.6),(65,6),(60,14),(56.5,25),(54,36),(51,45),(44,46)])]
rh=lambda k:height(*bxz(rampas[k]).T)
def rampa(k,w=2.7):
    l=bxz(rampas[k]);d=np.r_[0,np.cumsum(np.hypot(*np.diff(l,axis=0).T))];h0=float(height(*l[0])[0]);L=float(np.interp(1.6,[0,1],[0,1]))*0+d[rampas[k][:,1]<41][-1];hh=h0+(BF-h0)*np.clip((d-3)/(L-3),0,1)
    from scipy.spatial import cKDTree
    T=cKDTree(l);carve(LineString(l).buffer(w,cap_style='flat'),lambda q:(lambda i,w:height(*np.asarray(q).T)*(1-w)+hh[i]*w)(T.query(q)[1],smooth((d[T.query(q)[1]]-1.5)/5)),.3,5);print('rampa',round(h0,1),'→',BF,round((BF-h0)/(L-3)*100),'%');return LineString(l).buffer(w,cap_style='flat')
carve(brect(1.4,51,46,78),lambda q:np.full(len(q),BF),.4,9);lados=union_all([brect(0,52,43,80),brect(0,12,18,80),brect(49.5,52,18,80)]);carve(lados,lambda q:np.full(len(q),BF),.4,4) # bajo la biblioteca se deja como estaba: si no, la tierra asoma al pie del muro de la avenida
rampa_=[rampa(0),rampa(1)];carve(brect(0,52,40,50),lambda q:np.full(len(q),BF),.2,1.5);carve(lados.intersection(brect(1.8,50.4,18,79)),lambda q:np.full(len(q),BF),.1,2)
porche_=union_all([brect(.6,51.6,12,80),brect(2.6,8.4,79,97),*rampa_])
niv['bib']=dict(o=(Bo+O).tolist(),t=Bt.tolist(),f=BF,s=[1.8,50.4],u=[10.45,78])
# --- firme
raw=(D/'carrers.bin').read_bytes();nv,nt=struct.unpack_from('<ii',raw);V=np.frombuffer(raw,'<f4',nv*2,8).reshape(-1,2).astype(float);tri=np.frombuffer(raw,'<u2',nt*3,8+nv*8).reshape(-1,3).astype(int);ed=np.frombuffer(raw,'u1',nv,8+nv*8+nt*6).copy()
J=W['junctions'][5];jc=np.array([J['x'],J['z']])-O;disk=Point(jc).buffer(J['r']+5.2,64);firme=union_all([Polygon(V[t]-O).buffer(.01) for t in tri if np.hypot(*(V[t].mean(0)-O-A))<220]);prepare(firme)
N=union_all([band,inner,rect(S1-1,S1+5.4,-3,15.4),rect(-6.5,S0+1,-3,15.4)]);N=union_all([N,union_all([N,firme,disk]).buffer(1.2).buffer(-1.2).intersection(N.buffer(2.5))]).difference(disk).difference(firme.buffer(.02)).buffer(-.05).buffer(.05).simplify(.03);N=union_all([g for g in get_parts(N) if g.area>4]);allS=union_all([N.buffer(.06),firme,disk]);edge=allS.boundary;verts={};new=[]
def vid(q):k=(round(q[0]+O[0],2),round(q[1]+O[1],2));return verts.setdefault(k,nv+len(verts))
for g in get_parts(N):
    a,c,e,h_=g.bounds
    for x in np.arange(np.floor(a/4)*4,e,4):
        for z in np.arange(np.floor(c/4)*4,h_,4):
            for q in get_parts(g.intersection(box(x,z,x+4,z+4))):
                if q.geom_type!='Polygon' or q.area<.01:continue
                for f in get_parts(constrained_delaunay_triangles(q)):
                    c3=np.array(f.exterior.coords[:3]);a_,b_=c3[1]-c3[0],c3[2]-c3[0];o=a_[0]*b_[1]-a_[1]*b_[0]
                    if abs(o)>1e-3:v=[vid(r) for r in c3];new.append(v if o<0 else [v[0],v[2],v[1]])
NV=np.array(list(verts));far=lambda q:4. if under.buffer(.5).contains(Point(q)) else min(4.,edge.distance(Point(q)));ne=np.array([far(q-O) for q in NV])
for i in np.flatnonzero(np.hypot(*(V-O-A).T)<150):
    q=V[i]-O
    if allS.distance(Point(q))<.1:ed[i]=max(ed[i],int(far(q)*60))
assert nv+len(NV)<65536;(D/'carrers.bin').write_bytes(struct.pack('<ii',nv+len(NV),nt+len(new))+np.vstack([V,NV]).astype('<f4').tobytes()+np.vstack([tri,new]).astype('<u2').tobytes()+np.r_[ed,(ne*60).astype('u1')].astype('u1').tobytes());print('firme +',round(N.area),'m²',len(NV),len(new))
# aceras: fuera de las calzadas nuevas, para que la glorieta enlace con el segundo carril sin bordillo por medio
def acera(g):
    ps=[np.array(r.coords[:-1]) for r in (g.exterior,*g.interiors)];vs={tuple(q.round(3)):i for i,q in enumerate(np.vstack(ps))};ix=[]
    for f in get_parts(constrained_delaunay_triangles(g)):ix.append([vs[tuple(np.round(q,3))] for q in f.exterior.coords[:3]])
    return dict(paths=[np.round(p_+O,2).ravel().tolist() for p_ in ps],triangles=ix)
corte=union_all([N,inner,band,porche_.buffer(.3)]).buffer(.05);out=[];quita=0
for q in W['pavements']:
    g=Polygon(np.reshape(q['paths'][0],(-1,2))-O,[np.reshape(h,(-1,2))-O for h in q['paths'][1:]]).buffer(0)
    if not g.intersects(corte):out.append(q);continue
    r=g.difference(corte).buffer(-.05).buffer(.05).simplify(.02).segmentize(2.5);quita+=g.area-r.area;out+=[acera(f) for f in get_parts(r) if f.geom_type=='Polygon' and f.area>1]
print('aceras',len(W['pavements']),'→',len(out),'−',round(quita),'m²');W['pavements']=out
a=float(np.degrees(np.arctan2(*(xz(-14.5,9.6)[0]-jc)[::-1])));J['open']=[round(a)];print('salida de la glorieta',round(a))
# marcas: la discontinua del eje se quita hasta pasada la biblioteca; civica.js pinta las de verdad
cut=rect(-12,215,-6,6);marks=[]
for l in car['marks']:
    q=np.reshape(l,(-1,2));run=[]
    for p,on in zip(q,contains_xy(cut,*(q-O).T)):
        if on:
            if len(run)>1:marks.append(np.ravel(run).round(2).tolist())
            run=[]
        else:run.append(p)
    if len(run)>1:marks.append(np.ravel(run).round(2).tolist())
print('marcas',len(car['marks']),'→',len(marks));car['marks']=marks
for i in range(0,len(line),3):
    a,b_=line[max(0,i-1)],line[min(len(line)-1,i+1)];d=b_-a;car['net']+=[round(line[i][0]+O[0],2),round(line[i][1]+O[1],2),round(float(np.arctan2(-d[0],-d[1])),3)]
for i,s in enumerate(range(0,120,24)):car['names'].append(['Pàrquing de la Plaça Cívica' if s<72 else "Avinguda de l'Eix Central",*np.round(xz(s,LANE)[0]+O).astype(int).tolist()])
# recorridos y vallas que van por encima de la losa nueva
R=[(D/'alba-routes.json',json.loads((D/'alba-routes.json').read_text()))];cnt=collections.Counter();strip=rect(S0,S1,9,EDGE);prepare(strip);low=set()
for r in car['routes']+R[0][1]:
    p=np.reshape(r['p'],(-1,3));q=p[:,:2]-O;on=contains_xy(strip,*q.T)
    if not on.any():continue
    Y=r.get('y') or {}                       # {muestra: cota}; en las del Parc de l'Alba puede ser una lista
    for i in np.flatnonzero(on):
        key=int(i) if isinstance(Y,list) else str(i)
        if not (Y[key] if isinstance(Y,list) else Y.get(key)):Y[key]=round(float(slabh(*q[i])[0]),2);cnt[r.get('name','tour')]+=1
    r['y']=Y
def fence(l):
    for v in l:
        if strip.intersects(LineString([np.array(v[:2])-O,np.array(v[2:4])-O])) and not(len(v)>4 and v[4]):v[4:]=[round(float(slabh((v[0]+v[2])/2-O[0],(v[1]+v[3])/2-O[1])[0]),2)];cnt['vallas']+=1
for l in [car['main'],car['free']]+[r.get('close') or [] for r in car['routes']+R[0][1]]:fence(l)
print('por encima',dict(cnt));R[0][0].write_text(json.dumps(R[0][1],separators=(',',':'),ensure_ascii=False))

# --- la Vila: patio alto, plaza baja y la escalera del bar como rampa recta
ALTO,BAIX,HONDO=167.84,165.06,.16;P=lambda x0,x1,z0,z1:box(x0,z0,x1,z1)
carve(P(-822,-698,262,275),lambda q:np.full(len(q),ALTO),.1,2.1);carve(P(-694,-630,262,300),lambda q:np.full(len(q),BAIX),.1,3);carve(union_all([P(-696.1,-694,262,267),P(-696.1,-694,275.5,299)]),lambda q:np.full(len(q),BAIX),.1,.3)
carve(P(-691,-683,299,308),lambda q:np.interp(q[:,1],[299,308],[BAIX,float(height(-687,308,before)[0])]),.1,2.1)
esc=P(-696.2,-683.8,267.8,274.2);carve(esc,lambda q:np.interp(q[:,0],[-696,-694,-686,-684],[ALTO,ALTO-(ALTO-BAIX)/6-HONDO,BAIX+(ALTO-BAIX)/6-HONDO,BAIX]),.1,.2)
vila=dict(hondo=HONDO,alto=ALTO,baix=BAIX,esc=[-696,-684,268,274],bar=[-713,271.2],cau=[-782,266]);print('escalera',height([-698,-696,-690,-684,-682],[271]*5).round(2),'pendiente',round((ALTO-BAIX)/12*100),'%')
tint={0x9c6b50:0xc9a690,0x92604a:0xbf9b86,0xab8263:0xd2b09a,0xa57559:0xcbaa95}
for bd in W['buildings']:
    if str(bd[5]).startswith('Vila 1'):bd[0]=tint.get(bd[0],bd[0])
# --- apartar lo que estorba
paso=union_all([band.buffer(1.4),rect(S0-2,S1+4,-4,WALL),P(-697,-680,266,310),P(-826,-697,262,275),P(-684,-664,264,300),rect(76,118,-9.5,9.5),porche_.buffer(.5),brect(1,52,10,97)]);prepare(paso);hit=lambda x,z:bool(contains_xy(paso,x-O[0],z-O[1]))
def drop(l,f,k):r=[v for v in l if not f(v)];print(k,'−',len(l)-len(r));return r
b=(D/'trees.bin').read_bytes();tr=np.frombuffer(b,np.uint8).reshape(-1,10);xy=np.frombuffer(b,'<u2').reshape(-1,5)[:,:2]/10+[X0,Z0]-O;bad=contains_xy(union_all([paso.buffer(1.2),slab_.buffer(1)]),*xy.T);print('árboles −',int(bad.sum()),xy[bad].round().tolist()[:30]);(D/'trees.bin').write_bytes(tr[~bad].tobytes())
over=lambda x,z:bool(contains_xy(slab_,x-O[0],z-O[1])) and not contains_xy(band.buffer(1.4).difference(slab_),x-O[0],z-O[1])
fora=lambda x,z:hit(x,z) and not over(x,z)
det['items']=drop(det['items'],lambda v:fora(v[1],v[2]),'mobiliario');det['lamps']=drop(det['lamps'],lambda v:fora(*v[:2]),'farolas');det['steps']=drop(det['steps'],lambda v:any(contains_xy(P(-697,-683,268,274),*(np.array(q[:2])-O)) for q in v[0]),'escaleras')
W['parking']=drop(W['parking'],lambda v:fora(*v[:2]),'aparcados');vida['spots']=drop(vida['spots'],lambda v:fora(v[1],v[2]),'gente quieta')
W_=[]
for w in vida['walks']:
    on=[fora(*q) for q in w[1]]
    if not any(on):W_.append(w);continue
    run=[]
    for q,f in zip(w[1]+[None],on+[True]):
        if f:
            if len(run)>4:W_.append([w[0],run])
            run=[]
        else:run.append(q)
print('paseos',len(vida['walks']),'→',len(W_));vida['walks']=W_
# --- suelos: losa en la Vila y asfalto en el carril nuevo
from PIL import Image,ImageDraw
im=np.asarray(Image.open(D/'sols.webp').convert('RGB')).astype(int);sx,sz,sw,sh=det['sols'];px=sw/im.shape[1];K=3
def raster(g):
    m=Image.new('L',(im.shape[1]*K,im.shape[0]*K));dr=ImageDraw.Draw(m)
    for p in get_parts(g):
        if p.geom_type=='Polygon':dr.polygon([((x+O[0]-sx)/px*K,(z+O[1]-sz)/px*K) for x,z in p.exterior.coords],fill=255)
    return np.asarray(m.resize((im.shape[1],im.shape[0]),Image.BOX)).astype(int)
walk=union_all([rect(S0,S1,8,EDGE),P(-822,-697,261,275),P(-695.8,-630,262.5,300),P(-691,-683,299,308),porche_.intersection(brect(-60,90,5.2,97))]);road_=N.difference(slab_);s_,c_=raster(walk),raster(road_)
im[...,1]=np.maximum(im[...,1],s_);im[...,0]=np.where(s_>127,0,im[...,0]);im[...,0]=np.maximum(im[...,0],c_);im[...,1]=np.minimum(im[...,1],255-c_);im[...,2]=np.minimum(im[...,2],255-np.maximum(c_,s_));Image.fromarray(im.astype(np.uint8)).save(D/'sols.webp',lossless=True,method=6)
niv['civica']=dict(o=(A+O).round(3).tolist(),t=t_.round(6).tolist(),s=[S0,S1],wall=WALL,lane=LANE,floor=[round(float(fl(s)),3) for s in range(-12,125,2)],axis=[round(float(ax(s)),3) for s in range(-12,125,2)],line=np.round(LS,2).ravel().tolist());niv['vila']=vila
(D/'near.bin').write_bytes(struct.pack('<i',len(tiles))+b''.join(struct.pack('<HH',*k)+(np.maximum(v,0)*50).round().astype('<u2').tobytes() for k,v in sorted(tiles.items())))
for f,v in zip(('world','detall','vida','carrers','nivells'),(W,det,vida,car,niv)):(D/(f+'.json')).write_text(json.dumps(v,separators=(',',':'),ensure_ascii=False))
