"""Esculpe a Pico, su casco y su moto con volúmenes suaves (campos de distancia) y los guarda en assets/pico.bin.
Uso:  python tools/pico.py [parte…]
Metros, Y arriba, mira a +Z, su izquierda es +X. Los huesos nacen sin giro: la postura la pone src/game/pico.js"""
import json,struct,sys
from pathlib import Path
import numpy as np
F=np.float32
V=lambda *a:np.array(a,F)
norm=lambda a:np.sqrt((a*a).sum(-1))
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k):return -smin(-a,-b,k)
def ell(p,c,r):q=p-V(*c);r=V(*r);k0=norm(q/r);k1=norm(q/(r*r))+1e-9;return k0*(k0-1)/k1
def sph(p,c,r):return norm(p-V(*c))-r
def cone(p,a,b,r1,r2=None):
    a,b=V(*a),V(*b);r2=r1 if r2 is None else r2;ba=b-a;t=np.clip(((p-a)@ba)/(ba@ba),0,1);return norm(p-a-t[...,None]*ba)-(r1+(r2-r1)*t)
def box(p,c,h,r):q=np.abs(p-V(*c))-(V(*h)-r);return norm(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
mir=lambda p:np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1)
# --- malla por redes de superficie
def mesh(f,lo,hi,h,seed=None):
    lo,hi=V(*lo),V(*hi);n=np.ceil((hi-lo)/h).astype(int)+1;ax=[lo[i]+np.arange(n[i],dtype=F)*h for i in range(3)]
    G=np.empty(n,F)
    for i in range(0,n[0],24):X=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1);G[i:i+24]=f(X.reshape(-1,3)).reshape(X.shape[:3])
    s=G<0;cnt=np.zeros(n-1,F);acc=np.zeros((*(n-1),3),F);C=[(a,b,c) for a in(0,1) for b in(0,1) for c in(0,1)];at=lambda A,o:A[o[0]:n[0]-1+o[0],o[1]:n[1]-1+o[1],o[2]:n[2]-1+o[2]]
    for o in C:
        for k in range(3):
            if o[k]:continue
            q=list(o);q[k]=1;a,b=at(G,o),at(G,q);m=(a<0)!=(b<0);t=np.where(m,a/np.where(m,a-b,1),0);cnt+=m
            for j in range(3):acc[...,j]+=m*(o[j]+(t if j==k else 0))
    act=cnt>0;idx=-np.ones(n-1,np.int64);idx[act]=np.arange(act.sum());ijk=np.argwhere(act);v=lo+(ijk+acc[act]/cnt[act][:,None])*h;Q=[]
    for k in range(3):
        a=np.take(s,range(n[k]-1),k);b=np.take(s,range(1,n[k]),k);m=a!=b;e=np.argwhere(m);u,w=(k+1)%3,(k+2)%3;ok=(e[:,u]>0)&(e[:,w]>0)&(e[:,u]<n[u]-1)&(e[:,w]<n[w]-1);e=e[ok];q=[]
        for du,dw in((-1,-1),(0,-1),(0,0),(-1,0)):c=e.copy();c[:,u]+=du;c[:,w]+=dw;q.append(idx[c[:,0],c[:,1],c[:,2]])
        q=np.stack(q,1);fl=a[tuple(e.T)];q=np.where(fl[:,None],q,q[:,::-1]);Q.append(q)
    q=np.concatenate(Q);d1=norm(v[q[:,0]]-v[q[:,2]]);d2=norm(v[q[:,1]]-v[q[:,3]]);t=np.where((d1<d2)[:,None],q[:,[0,1,2,0,2,3]],q[:,[0,1,3,1,2,3]]).reshape(-1,3)
    v=v.astype(F)
    for _ in range(2):nn=grad(f,v,h*.35);v=v-nn*np.clip(f(v),-h*.4,h*.4)[:,None]
    return v,t,grad(f,v,h*.7)
def grad(f,v,e):g=np.stack([f(v+d)-f(v-d) for d in np.eye(3,dtype=F)*e],-1);return g/(norm(g)[:,None]+1e-12)
def ao(f,v,n,R):
    o=np.zeros(len(v),F);w=0
    for i in range(1,6):d=R*i/5;o+=np.clip(d-f(v+n*d),0,d)/d/2**(i*.5);w+=1/2**(i*.5)
    return 1-np.clip(o/w,0,1)
# --- mallas directas
def tube(P,r,n=10,cap=True):
    P=np.asarray(P,F);m=len(P);r=np.broadcast_to(np.asarray(r,F),(m,));T=np.gradient(P,axis=0);T/=norm(T)[:,None]+1e-9;u=np.cross(T[0],V(0,1,0) if abs(T[0][1])<.9 else V(1,0,0));v=[];N=[]
    for i in range(m):u=u-T[i]*(u@T[i]);u=u/norm(u);w=np.cross(T[i],u);a=np.linspace(0,2*np.pi,n,endpoint=False);d=np.outer(np.cos(a),u)+np.outer(np.sin(a),w);v.append(P[i]+d*r[i]);N.append(d)
    v,N=np.concatenate(v),np.concatenate(N);t=[]
    for i in range(m-1):
        for j in range(n):a,b=i*n+j,i*n+(j+1)%n;t+=[(a,b,a+n),(b,b+n,a+n)]
    if cap:
        for i,s in((0,-1),(m-1,1)):
            k=len(v);v=np.vstack([v,P[i][None],v[i*n:i*n+n]]);N=np.vstack([N,np.repeat((T[i]*s)[None],n+1,0)]);t+=[(k,k+1+j,k+1+(j+1)%n)[::1 if s>0 else -1] for j in range(n)]
    return v.astype(F),np.array(t),N.astype(F)
def lathe(prof,c,n=48): # perfil (x, radio) alrededor del eje X que pasa por c
    pr=np.asarray(prof,F);d=np.gradient(pr,axis=0);nn=np.stack([-d[:,1],d[:,0]],1);nn/=norm(nn)[:,None]+1e-9;a=np.linspace(0,2*np.pi,n+1);co,si=np.cos(a),np.sin(a)
    v=np.concatenate([np.stack([np.full(n+1,x),r*co,r*si],1) for x,r in pr])+V(*c);N=np.concatenate([np.stack([np.full(n+1,x),r*co,r*si],1) for x,r in nn]);m=n+1;t=[(i*m+j,(i+1)*m+j,i*m+j+1) for i in range(len(pr)-1) for j in range(n)]+[(i*m+j+1,(i+1)*m+j,(i+1)*m+j+1) for i in range(len(pr)-1) for j in range(n)]
    return v.astype(F),np.array(t),N.astype(F)
def orient(m): # triángulos hacia donde miran las normales
    v,t,n=m;g=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);b=(g*n[t].sum(1)).sum(1)<0;t=t.copy();t[b]=t[b][:,::-1];return v,t,n
def join(*M):
    v,t,n,k=[],[],[],0
    for m in M:v.append(m[0]);t.append(m[1]+k);n.append(m[2]);k+=len(m[0])
    return np.concatenate(v),np.concatenate(t),np.concatenate(n)
def reduce(m,meta,extra=None,keep=None):
    from scipy.sparse import coo_matrix
    v,t,n=m;v=v.astype(float);N=len(v);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);ar=norm(fn);u=fn/(ar[:,None]+1e-15);pl=np.c_[u,-(u*v[t[:,0]]).sum(1)];K=pl[:,:,None]*pl[:,None,:]*ar[:,None,None];Q=np.zeros((N,4,4))
    for i in range(3):np.add.at(Q,t[:,i],K)
    goal=int(len(t)*meta);rg=np.random.default_rng(1);cl=0 if extra is None else extra;mean=np.sqrt(ar.mean())
    for it in range(60):
        if len(t)<=goal:break
        e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);es=np.sort(e,1);k,c=np.unique(es[:,0]*N+es[:,1],return_counts=True);a,b_=k//N,k%N;bd=np.zeros(N,bool);x=c!=2;bd[a[x]]=bd[b_[x]]=True
        if keep is not None:bd|=keep
        A_=coo_matrix((np.ones(2*len(a),np.int32),(np.r_[a,b_],np.r_[b_,a])),(N,N)).tocsr();co=np.asarray(A_[a].multiply(A_[b_]).sum(1)).ravel()==2
        U=np.r_[a,b_];W=np.r_[b_,a];ok=np.r_[co,co]&~bd[U];U,W=U[ok],W[ok];h=np.c_[v[W],np.ones(len(W))];cost=np.einsum('ij,ijk,ik->i',h,Q[U]+Q[W],h)+1e-7*mean**2*norm(v[U]-v[W])**2/mean**2
        if extra is not None:cost+=((extra[U]-extra[W])**2).sum(1)*mean**4*.6
        lim=np.quantile(cost,.45);o=np.argsort(cost);first=np.full(N,-1);first[U[o][::-1]]=o[::-1];cand=np.where(first>=0)[0];ce=first[cand];cand=cand[cost[ce]<=lim];pr=np.full(N,np.inf);pr[cand]=cost[first[cand]]+rg.random(len(cand))*lim*.02+1e-18*rg.random(len(cand))
        mn=np.full(N,np.inf);np.minimum.at(mn,a,pr[b_]);np.minimum.at(mn,b_,pr[a]);sel=cand[pr[cand]<mn[cand]]
        if not len(sel):break
        to=np.arange(N);to[sel]=W[first[sel]];nt=to[t];dg=(nt[:,0]==nt[:,1])|(nt[:,1]==nt[:,2])|(nt[:,0]==nt[:,2]);g0=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);g1=np.cross(v[nt[:,1]]-v[nt[:,0]],v[nt[:,2]]-v[nt[:,0]]);bad=~dg&((g0*g1).sum(1)<.35*norm(g0)*norm(g1));mal=np.zeros(N,bool);mal[t[bad].ravel()]=True;rev=sel[mal[sel]];to[rev]=rev;sel=sel[~mal[sel]]
        if not len(sel):break
        np.add.at(Q,to[sel],Q[sel]);t=to[t];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    return t
META=dict(piel=.42,pelo=.30,brazoI=.30,brazoD=.30,ropa=.30,pantalon=.22,zapas=.26,casco=.26,visor=.25,rojo=.34,negro=.25,motor=.22,cristal=.22)
PARTS=[]
def add(name,m,col,W=None,uv=None,occ=1):
    v,t,n=orient(m);col=np.broadcast_to(np.asarray(col,F),(len(v),3))
    if len(t)>4000 and name in META:t=reduce((v,t,n),META[name]*(1.6 if name=='rojo' and len(t)<30000 else 1),np.asarray(col)**.45 if name in('piel','brazoI','brazoD') else None)
    col=col*np.broadcast_to(np.asarray(occ,F).reshape(-1,1),(len(v),1));W=np.zeros((len(v),1),F)+1 if W is None else W
    i=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,i,1)
    if i.shape[1]<4:i=np.pad(i,((0,0),(0,4-i.shape[1])));w=np.pad(w,((0,0),(0,4-w.shape[1])))
    w=w/w.sum(1,keepdims=True);w8=np.round(w*255).astype(int);w8[:,0]+=255-w8.sum(1)
    PARTS.append((name,v,t,n,np.clip(col*255,0,255),np.zeros((len(v),2),F) if uv is None else uv,i,w8));print(name,len(v),len(t))
def costura(m,uv,extra): # duplica vértices donde el ángulo da la vuelta
    v,t,n=m;u=uv[:,0];T=u[t];cr=(T.max(1)-T.min(1))>.5;low=np.zeros_like(T,bool);low[cr]=T[cr]<.5;ids=np.unique(t[low]);mp=-np.ones(len(v),int);mp[ids]=np.arange(len(ids))+len(v);t=np.where(low,mp[t],t);U=uv[ids].copy();U[:,0]+=1
    return (np.vstack([v,v[ids]]),t,np.vstack([n,n[ids]])),np.vstack([uv,U]),[np.concatenate([e,e[ids]]) for e in extra]
# --- huesos
A=np.radians(33);DA=V(np.sin(A),-np.cos(A),0);SH=V(.198,1.545,-.015);EL=SH+DA*.315;WR=EL+DA*.275
J={'cadera':(0,1.02,0,-1),'tronco':(0,1.14,-.01,0),'pecho':(0,1.33,-.015,1),'cuello':(0,1.60,-.03,2),'cabeza':(0,1.70,-.012,3),'boca':(0,1.752,.012,4)};B=[*J]
def hueso(n,p,pa):J[n]=(*map(float,p),B.index(pa));B.append(n)
FI=[(.031,.074),(.0105,.083),(-.0105,.077),(-.030,.060)]
hand=lambda s,L,w,T:WR+V(DA[0]*L+DA[1]*T*-1,DA[1]*L+DA[0]*T,w) # L a lo largo, w hacia el índice (+Z), T hacia fuera (dorso)
for s,k in((1,'I'),(-1,'D')):
    m=V(s,1,1);hueso('brazo'+k,SH*m,'pecho');hueso('codo'+k,EL*m,'brazo'+k);hueso('mano'+k,WR*m,'codo'+k)
    hueso('ind1'+k,hand(s,.092,.031,0)*m,'mano'+k);hueso('ind2'+k,hand(s,.127,.031,-.003)*m,'ind1'+k);hueso('ded1'+k,hand(s,.094,-.008,0)*m,'mano'+k);hueso('ded2'+k,hand(s,.131,-.008,-.003)*m,'ded1'+k)
for s,k in((1,'I'),(-1,'D')):hueso('muslo'+k,(s*.098,.985,0),'cadera');hueso('rodilla'+k,(s*.112,.535,.012),'muslo'+k);hueso('pie'+k,(s*.122,.095,-.02),'rodilla'+k)
NB=len(B);b=B.index
def pesos(n,**k):
    W=np.zeros((n,NB),F)
    for a,w in k.items():W[:,b(a)]=w
    return W
HC=V(0,1.782,0) # centro de la cabeza, a la altura de los ojos
EY=V(.0318,0,.0632);RE=.0125;YM=-.0725
# --- cabeza
def oreja(p):
    q=(p-V(.0695,-.009,-.017))/.92;c,s=np.cos(.42),np.sin(.42);q=np.stack([q[:,0]*c+q[:,2]*s,q[:,1],q[:,2]*c-q[:,0]*s],1);k=.18;q=np.stack([q[:,0],q[:,1]-k*q[:,2],q[:,2]+k*q[:,1]],1)
    o=ell(q,(.0015,.001,0),(.0052,.0290,.0165));o=smax(o,-ell(q,(.0085,.000,.0005),(.0078,.0205,.0110)),.003)
    P_=[(.0050+.0012*np.cos(t),.0045+.0245*np.sin(t),-.0005-.0150*np.cos(t)) for t in np.linspace(-.95,2.75,19)]
    r_=np.minimum.reduce([cone(q,P_[i],P_[i+1],.0024) for i in range(18)]);o=smin(o,r_,.0035)
    o=smin(o,cone(q,(.0035,.012,-.0065),(.0035,-.012,-.0070),.0024),.004);o=smin(o,ell(q,(.0035,-.0035,.0118),(.0040,.0062,.0030)),.003);return smin(o,ell(q,(.0030,-.0240,.0035),(.0040,.0078,.0068)),.004)
def cabeza(P,boca=True):
    p=mir(P-HC);x,y,z=p.T
    d=ell(p,(0,.034,-.016),(.0735,.087,.0955));d=smin(d,ell(p,(0,-.030,.018),(.0575,.078,.0655)),.03)
    # mandíbula: rama, ángulo marcado y línea recta hasta la barbilla
    d=smin(d,cone(p,(.0520,-.018,-.012),(.0440,-.061,-.008),.0095,.0092),.024);d=smin(d,cone(p,(.0440,-.061,-.008),(.0175,-.1040,.0630),.0092,.0112),.026);d=smin(d,ell(p,(0,-.1050,.0700),(.0205,.0125,.0125)),.028)
    # pómulo alto y mejilla hundida
    d=smin(d,ell(p,(.0440,-.0225,.0480),(.0190,.0135,.0210)),.030);d=smin(d,ell(p,(.032,-.054,.040),(.018,.026,.026)),.026);d=smax(d,-ell(p,(.0895,-.0560,.0520),(.0250,.0380,.0480)),.034)
    # arco de la ceja, recto y bajo
    d=smin(d,cone(p,(.0095,.0135,.0822),(.0450,.0158,.0668),.0070,.0066),.012);d=smin(d,ell(p,(0,-.066,.0690),(.0300,.0230,.0185)),.022)
    d=smax(d,-ell(p,(.0315,-.0010,.0945),(.0185,.0105,.0150)),.009)
    # nariz: caballete recto apoyado en una base ancha, punta y aletas
    e=cone(p,(0,.0110,.0838),(0,-.0265,.1030),.0056,.0070);e=smin(e,cone(p,(0,.004,.0725),(0,-.0325,.0840),.0082,.0108),.012);e=smin(e,ell(p,(0,-.0325,.1062),(.0082,.0076,.0084)),.007);e=smin(e,ell(p,(.0098,-.0362,.0930),(.0056,.0060,.0088)),.006);d=smin(d,e,.0095)
    d=smax(d,-ell(p,(.0058,-.0438,.0990),(.0032,.0036,.0056)),.0025)
    # párpados: funda del ojo con la abertura estrecha y algo caída por fuera
    q=p-EY;d=smin(d,norm(q)-.0148,.0055);qx=q[:,0]-.0005;qy=q[:,1]-.05*qx;h1,h2,w=.0058,.0043,.0150;R1=(w*w+h1*h1)/(2*h1);R2=(w*w+h2*h2)/(2*h2)
    al=np.maximum(np.hypot(qx,qy+R1-h1)-R1,np.hypot(qx,qy-R2+h2)-R2);d=smax(d,-np.maximum(al,-(q[:,2]-.001)),.0014)
    pl=np.hypot(qx,qy+R1-h1-.0032)-R1;d=d+.0010*np.exp(-(pl/.0011)**2)*smooth(.0150,.0100,np.abs(qx))*smooth(.001,.004,qy)*(q[:,2]>.004)
    # surco entre la nariz y el labio
    d=smax(d,-ell(p,(0,YM+.0175,.0935),(.0030,.0080,.0040)),.004)
    # labios: arco marcado arriba y el de abajo, más lleno
    L=ell(p,(.0065,YM+.0050,.0858),(.0150,.0052,.0085));L=smin(L,ell(p,(0,YM-.0064,.0852),(.0175,.0074,.0098)),.0025);d=smin(d,L,.0036)
    d=smax(d,-ell(p,(0,YM-.0170,.0930),(.017,.0050,.0060)),.006)
    if boca:d=smax(d,-np.minimum(ell(p,(0,YM,.086),(.0216,.0021,.022)),ell(p,(0,YM-.001,.066),(.0225,.012,.0165))),.0014)
    d=smin(d,oreja(p),.005)
    # cuello
    c=cone(p,(0,-.055,-.028),(0,-.215,-.038),.0470,.0550);c=smin(c,cone(p,(.050,-.052,-.030),(.012,-.205,.017),.0115,.012),.018);c=smin(c,ell(p,(0,-.140,.0165),(.0085,.0150,.0090)),.022);c=smin(c,cone(p,(.03,-.14,-.06),(.16,-.235,-.045),.035,.03),.05);return smin(d,c,.009)
SKIN=V(.830,.638,.530);LIN=lambda c:np.clip(c,0,1)**2.2
def nacimiento(v): # 1 donde nace el pelo de arriba; el lateral se degrada hasta la patilla
    p=mir(v-HC);x,y,z=p.T;az=np.degrees(np.arctan2(x,z+.016));fr=np.interp(az,[0,20,38,50,60,66],[.0625,.0655,.061,.046,.026,.0]);ar=smooth(-.002,.016,y-fr)*(az<66)
    lo=np.interp(az,[62,70,80,88,96,106,120,150,180],[.012,-.020,-.022,.018,.024,.004,-.030,-.062,-.066]);hi=np.interp(az,[62,75,90,110,130,180],[.052,.050,.056,.046,.010,-.030]);la=np.clip((y-lo)/np.maximum(.006,hi-lo),0,1)*(az>=62);return np.maximum(ar,la**.5)
def piel_cara(v):
    p=mir(v-HC);x,y,z=p.T;c=np.tile(SKIN,(len(v),1))
    def mix(m,k):nonlocal c;c=c+(V(*k)-c)*np.clip(m,0,1)[:,None]
    g=lambda a,r:np.exp(-(((p-V(*a))/V(*r))**2).sum(1));rn=np.random.default_rng(8).random(len(v))
    mix(.34*g((.043,-.026,.07),(.022,.018,.03)),(.80,.47,.39));mix(.46*g((0,-.034,.110),(.013,.011,.016)),(.79,.48,.40));mix(.55*g((.08,-.01,-.01),(.012,.035,.03)),(.82,.45,.37))
    # sombra de barba: mandíbula, perilla y bigote
    b=smooth(-.045,-.075,y)*smooth(-.012,.02,z-.35*(y+.06))*smooth(-.150,-.112,y);b*=1-.8*g((0,YM,.09),(.026,.012,.03));mix(.34*b*(.8+.4*rn),(.40,.33,.30));u=np.clip((x-.0015)/.0225,0,1);mb=smooth(.0030,.0008,np.abs(y-(YM+.0114-.0040*u**1.6)))*smooth(.0245,.0190,x)*(.72+.28*smooth(.0004,.0030,x))*(z>.06);mix(.78*mb*(.80+.20*rn),(.20,.145,.12));mix(.62*g((0,YM-.0205,.09),(.0060,.0050,.02)),(.26,.19,.165));mix(.55*g((0,-.1035,.08),(.0165,.0085,.02)),(.33,.245,.21))
    # cejas, por debajo de los pelos
    u=np.clip((x-.0098)/.0375,0,1);cb=smooth(1.15,.70,np.abs(y-.0010-(.0092+.0046*np.sin(np.pi*np.minimum(1,u*.74))-.0006*u))/(.0052*(1-.62*smooth(.45,1,u))))*smooth(.0080,.0120,x)*smooth(.0490,.0450,x)*(z>.04);mix(.90*cb*(.88+.12*rn),(.12,.088,.075))
    mix(.40*g((.0318,-.001,.082),(.020,.0115,.02)),(.60,.40,.34));mix(.30*g((.030,-.0125,.082),(.014,.0040,.02)),(.60,.41,.37))
    li=np.minimum(ell(p,(.0065,YM+.0050,.0858),(.0150,.0052,.0085)),ell(p,(0,YM-.0064,.0852),(.0175,.0074,.0098)));mix(.85*smooth(.0014,-.0004,li)*(z>.07),(.72,.43,.39))
    dentro=(np.abs(y-YM)<.012)&(z<.0815)&(z>.045)&(x<.024)&(cabeza(v,False)<-.0025);mix(dentro*1.,(.22,.06,.06));al=(norm(p-EY)<.0142)&(z>EY[2]-.0005);mix(al*.62,(.52,.28,.25));o=p-EY;lx=o[:,0]-.0005;R_=(.0150**2+.0058**2)/(2*.0058);ly=np.hypot(lx,o[:,1]-.05*lx+R_-.0058)-R_;mix(.75*smooth(.0016,.0002,np.abs(ly-.0003))*(np.abs(lx)<.0158)*(o[:,1]>-.001)*(o[:,2]>.003),(.16,.10,.085))
    or_=oreja(p)<.004;mix(.97*nacimiento(v)*(.80+.20*rn)*~or_,(.080,.070,.068));return LIN(c)
def pesos_cabeza(v):
    p=mir(v-HC);x,y,z=p.T;hd=smooth(-.155,-.075,y+.25*np.minimum(0,z+.02)+.50*np.maximum(0,z-.012));nk=(1-hd);ch=smooth(-.165,-.215,y);k=np.where(x<.0205,.0006,.0006+(x-.0205)*1.1);lin=YM-(np.maximum(0,.078-z)*-.55)
    jw=smooth(-1,1,(lin-y)/np.maximum(k,.0006+np.maximum(0,.066-z)*.55))*smooth(-.002,.03,z)*smooth(-.135,-.112,y)*hd;return pesos(len(v),cabeza=hd-jw,boca=jw,cuello=nk*(1-ch),pecho=nk*ch)
def ondas(p,s,f,a):return a*(np.sin(p@V(*s[0])*f+1.7*np.sin(p@V(*s[1])*f*.6))*np.sin(p@V(*s[2])*f*.45+s[3]))
# --- pelo por mechones: tiras curvas con pelos dibujados (la textura está en src/game/pico.js) sobre una base oscura
O_=V(0,.034,-.016);RR=V(.0735,.087,.0955)
def direc(az,el):a,e=np.radians([az,el]);return V(np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e))
def crane(d):d=d/norm(d);return O_+d/norm(d/RR)
def tiras():
    R=np.random.default_rng(12);M=[];co=V(-.010,.118,-.048);RAYA=.036
    def crece(d,largo,flujo,sube,cae,ancho,cap,n=9,riza=0.,suelo=1.035,giro=.35,tono=1.,tope=1.34,hijos=1,abre=.0052):
        p=crane(d);nr=(p-O_)/RR**2;nr/=norm(nr);f=flujo-nr*(flujo@nr);f/=norm(f)+1e-6;dr=f*(1-.55*sube)+nr*sube;q=p+nr*(cap-.004);ph=R.uniform(0,6.3);pts=[];paso=largo/(n-1)
        for i in range(n):
            t=i/(n-1);pts.append(q.copy());dr=dr/norm(dr);lat=np.cross(dr,nr);q=q+(dr+lat*riza*np.sin(ph+t*5.2))*paso;dr=dr-V(0,cae,0)*(.35+1.3*t)/(n-1)*2-nr*sube*.55/(n-1)*2;e=norm((q-O_)/RR)
            hi=tope-.06*t
            if e<suelo+.02*(1-t):q=O_+(q-O_)/e*(suelo+.02*(1-t))
            elif e>hi:q=O_+(q-O_)/e*(hi+(e-hi)*.25)
        pts=np.array(pts);t=np.linspace(0,1,n)[:,None];lt=np.cross(f,nr);tn=tono*R.uniform(.72,1.28)
        for h in range(hijos):
            o=(lt*R.normal(0,abre)+f*R.normal(0,abre*.7)+nr*R.normal(0,abre*.28)) if h else 0*lt;rz=lt*np.sin(ph+3.8*t+h)*.0011*t;M.append((pts+o*(1-.50*t**.9)+rz,ancho*R.uniform(.75,1.2)*(1 if hijos<2 else .60),R.uniform(-giro,giro),tn*R.uniform(.9,1.1)))
    def fluye(p): # de la coronilla hacia delante, abierto por la raya
        f=p-co;s=1. if p[0]>RAYA else -1.;k=np.clip((p[2]+.02)/.09,0,1);return f/(norm(f)+1e-6)*(1-.3*k)+V(s*.62*k,0,.35*k)
    # arriba, en tres capas
    for capa,(N,cap) in enumerate(((62,.004),(62,.010),(54,.016))):
        for _ in range(N):
            az=R.uniform(-180,180);el=np.degrees(np.arcsin(R.uniform(np.sin(np.radians(34)),1)))
            if abs(az)<60 and el<46:continue
            d=direc(az,el);p=crane(d);k=np.clip((p[2]+.03)/.09,0,1);crece(d,R.uniform(.050,.068)+.022*k,fluye(p)+V(R.normal(0,.22),0,R.normal(0,.22)),.34+.30*k,.60,.0088,cap,9,.24,1.05+.035*capa,.45,1.,1.34,7,.0062)
    # flequillo: se levanta en la raíz, cae hacia los lados y deja ver la frente junto a la raya
    for fila,(el,l0,sb) in enumerate(((33,.036,.40),(36,.042,.44),(39,.048,.46),(43,.056,.52),(48,.074,.66),(54,.096,.84),(60,.112,.96),(66,.118,1.02))):
        for az in np.linspace(-60,60,13):
            a=az+R.uniform(-4.5,4.5);d=direc(a,el-.13*max(0,abs(az)-25)+R.uniform(-2,2));p=crane(d);s=1. if p[0]>RAYA else -1.;ab=min(1,abs(p[0]-RAYA)/.045);la=1. if s<0 else .80
            crece(d,l0*la*R.uniform(.80,1.18),V(s*(.30+.42*ab)+R.normal(0,.14),0,.90-.20*ab),sb*R.uniform(.8,1.12),1.00+.20*ab,.0082,.002+.0035*fila,12,.30,1.045+.016*fila,.45,1.,1.33+.028*fila,8,.0060)
    for a,el,l in((27,43,.056),(20,44,.052),(13,45,.052),(6,45,.058),(-1,45,.064),(-6,44,.068),(-11,46,.074),(-16,46,.084),(-22,46,.096),(-29,45,.104),(-36,43,.106),(-43,42,.102),(-50,39,.096),(-25,49,.090),(-39,46,.110),(30,45,.074),(37,43,.090),(43,42,.096),(50,39,.094),(56,36,.086)): # mechones sueltos que bajan hasta la ceja
        for _ in range(1):s=np.sign(a);crece(direc(a+R.uniform(-2,2),el+R.uniform(-2,3)),l*R.uniform(.88,1.08),V(s*.42+R.normal(0,.03),0,.9),.62,1.36,.0062,.008,13,.22,1.05,.5,1.,1.30,5,.0036)
    # laterales cortos y pegados; por detrás, más largo hasta la nuca
    for _ in range(640):
        az=R.uniform(58,180)*R.choice([-1,1]);A=abs(az);lo=np.interp(A,[58,72,84,96,108,130,180],[26,6,1,3,-6,-24,-30]);el=R.uniform(lo,40);d=direc(az,el);p=crane(d);at=np.clip((A-95)/50,0,1);s=np.sign(az)
        crece(d,R.uniform(.018,.026)+.026*at-.004*(1-at),V(0,-1,-.75*(1-at))+V(s*.1,0,0),.10+.06*at,.25,.0082,.001+.004*np.clip((el-10)/30,0,1),6,.08,1.018+.012*at,.25,.9)
    for _ in range(2600):
        az=R.uniform(57,112)*R.choice([-1,1]);A=abs(az);d=direc(az,R.uniform(np.interp(A,[57,64,72,82,92,112],[14,-14,-28,-22,2,0]),26));crece(d,R.uniform(.006,.010),V(0,-1,-.45),.16,.1,.0011,.0004,3,.05,1.006,.2,.8)
    for _ in range(64): # nuca larga, con las puntas hacia fuera
        az=R.uniform(118,180)*R.choice([-1,1]);d=direc(az,R.uniform(-34,-8));crece(d,R.uniform(.040,.058),V(np.sign(az)*.12,-1,-.12),.16,-.02,.0100,.002,8,.16,1.02,.3,.9)
    return M
def malla_tiras(M):
    Vv,Nn,Uu,Tt,Cc=[],[],[],[],[];k=0;R=np.random.default_rng(5)
    for pts,w,g,tono in M:
        n=len(pts);tg=np.gradient(pts,axis=0);tg/=norm(tg)[:,None]+1e-9;ra=(pts-O_)/RR**2;ra/=norm(ra)[:,None];sd=np.cross(tg,ra);sd/=norm(sd)[:,None]+1e-9;no=np.cross(sd,tg);sd=sd*np.cos(g)+no*np.sin(g);no=np.cross(sd,tg);no*=np.sign((no*ra).sum(1))[:,None];t=np.linspace(0,1,n);an=w*(.72+.28*np.sin(np.pi*np.minimum(1,t*1.4)))*(1-.55*t**3)*.5;col=R.integers(0,4)
        for j,u in enumerate((-1,0,1)):
            Vv.append(pts+sd*(an*u)[:,None]+no*(an*(.16 if u==0 else 0))[:,None]);m=ra*.80+no*.30+sd*u*.16;Nn.append(m/norm(m)[:,None]);Uu.append(np.stack([np.full(n,(col+.02+.96*(u+1)/2)/4),.01+.98*t],1));Cc.append(tono*(.38+.62*smooth(0,.45,t)))
        for j in(0,1):
            a=k+j*n+np.arange(n-1);b_=a+n;Tt+=[np.stack([a,b_,a+1],1),np.stack([b_,b_+1,a+1],1)]
        k+=3*n
    return (np.concatenate(Vv).astype(F),np.concatenate(Tt),np.concatenate(Nn).astype(F)),np.concatenate(Uu),np.concatenate(Cc)
def pelo(P): # base bajo los mechones
    q=P-HC;p=mir(q);x,y,z=p.T;d=ell(p,(0,.036,-.017),(.0755,.0900,.0980));az=np.degrees(np.arctan2(x,z+.016));ln=np.interp(az,[0,20,40,54,66,80,95,115,135,180],[.0860,.0860,.076,.058,.046,.046,.048,.034,-.010,-.030]);return smax(d,(ln-y)*.7,.010)
# --- cejas, bigote, perilla y pestañas: pelo a pelo sobre la piel
def sobre(xy,z0=.125,z1=.045):
    k=np.linspace(z0,z1,161).astype(F);G=np.empty((len(xy),161),F);n=len(xy);Q=np.concatenate([np.repeat(xy,161,0),np.tile(k,n)[:,None]],1).astype(F)+HC;G=cabeza(Q,False).reshape(n,161);i=np.argmax(G<0,1);a=G[np.arange(n),i-1];b_=G[np.arange(n),i];return np.concatenate([xy,(k[i-1]+(k[i]-k[i-1])*(a/(a-b_)))[:,None]],1)
def vello():
    R=np.random.default_rng(21);S=[]
    for s in(-1,1): # cejas rectas, gruesas y bajas
        for _ in range(250):
            u=R.uniform(0,1)**.92;c=.0092+.0046*np.sin(np.pi*min(1,u*.74))-.0006*u;g=.0050*(1-.62*smooth(.45,1,u))*(.55+.45*smooth(0,.22,u));w=R.uniform(-1,1);x=.0098+.0375*u;y=c+g*w;a=np.radians(np.interp(u,[0,.18,.5,1],[40,20,4,-13])-w*20+R.uniform(-9,9));l=R.uniform(.0048,.0072)*(1-.25*u);S.append(((s*x,y),(s*np.cos(a)*l,np.sin(a)*l),.00042,0))
        for _ in range(150): # bigote fino
            u=R.uniform(0,1);x=.0008+.0215*u;y=YM+.0124-.0040*u**1.6+R.uniform(-.0018,.0014)*(1-.35*u);a=np.radians(-74+46*u+R.uniform(-13,13));l=R.uniform(.0020,.0031);S.append(((s*x,y),(s*np.cos(a)*l,np.sin(a)*l),.00022,1))
    for _ in range(34):x=R.normal(0,.0028);y=YM-.0190+R.uniform(-.0045,.0035);S.append(((x,y),(x*.25,-R.uniform(.0020,.0032)),.00018,2))
    for _ in range(120):x=R.normal(0,.0085);y=-.1030+R.uniform(-.0060,.0045);S.append(((x,y),(x*.12,-R.uniform(.0012,.0022)),.00017,2))
    a=np.array([q[0] for q in S]);b_=a+np.array([q[1] for q in S]);m=(a+b_)/2;A,B_,C=sobre(a),sobre(b_),sobre(m);O=[];Wc=[]
    for i,(q,_,r,k) in enumerate(S):
        if max(abs(A[i,2]-C[i,2]),abs(B_[i,2]-C[i,2]))>.0035:continue
        h=.0010 if k==0 else .0006;t=tube([HC+A[i]+V(0,0,-.0003),HC+C[i]+V(0,0,h),HC+B_[i]+V(0,0,h*.9)],[r,r,r*.35],3);O.append(t);Wc.append(np.full(len(t[0]),k==2))
    return join(*O),np.concatenate(Wc)
# --- sudadera
def sudadera(P):
    p=mir(P);x,y,z=p.T;zs=P[:,2];d=ell(p,(0,1.39,-.012),(.208,.215,.140));d=smin(d,ell(p,(.085,1.43,.030),(.095,.085,.088)),.06);d=smin(d,ell(p,(0,1.12,-.002),(.198,.25,.142)),.08);d=smin(d,cone(p,(0,1.555,-.028),(.165,1.540,-.018),.064,.066),.05)
    d=smin(d,cone(p,(.03,1.60,-.05),(.15,1.565,-.03),.04,.045),.05);d=smax(d,-(y-.945),.02);hem=np.maximum(np.abs(y-.955)-.026,ell(p,(0,.96,-.002),(.176,.7,.128)));d=smin(d,np.maximum(hem,-(ell(p,(0,.96,0),(.13,.7,.08)))),.014)
    # manga remangada bajo el codo
    q=p-SH;L=q@DA;rad=norm(q-L[:,None]*DA);R=np.interp(L,[-.05,0,.1,.2,.30,.345,.375,.39],[.070,.076,.075,.071,.068,.066,.059,.050]);arr=smooth(.19,.33,L)*.0045*np.sin(L*210+2.2*np.sin(np.arctan2(q[:,2],q@V(DA[1],-DA[0],0))+L*20))+.0022*np.sin(L*95+z*60)
    m=smax(rad-R-arr,L-.388,.008);m=smax(m,-L-.05,.02);d=smin(d,m,.045)
    # capucha caída y cuello
    a=np.arctan2(x,-(z+.028));yc=1.612+.026*np.cos(a)-.020*(1-np.cos(a))*.5;rc=.088+.020*np.cos(a)**2*(np.cos(a)>0);t=np.hypot(np.hypot(x,z+.028)-rc,(y-yc)*.80)-(.0245+.012*(1+np.cos(a))*.5);h=ell(p,(0,1.578,-.135),(.135,.088,.060));h=smin(h,cone(p,(0,1.47,-.165),(0,1.56,-.155),.034,.055),.04);t=smin(t,h,.03);d=smin(d,t,.014);d=smax(d,-ell(p,(0,1.665,-.026),(.070,.105,.073)),.012)
    # bolsillo canguro
    w=.135-.042*smooth(1.08,1.195,y);bo=np.maximum(np.maximum(np.abs(x)-w,np.abs(y-1.105)-.092),-(zs-.05));d=np.where(bo<.01,np.minimum(d,smax(d-.0065,bo,.006)),d)
    # pliegues
    f=.0052*np.sin(y*62+2.4*np.sin(P[:,0]*17+1)+z*20)*smooth(1.26,1.02,y)*smooth(.96,1.0,y)*1.25+.0042*np.sin((y*.8+x*1.25)*60+z*24+np.sin(P[:,0]*30))*np.exp(-((x-.15)/.06)**2-((y-1.40)/.10)**2)+.002*np.sin(P[:,0]*38+y*21)*np.sin(y*33-zs*30);return d+f*.9
def pes_torso(v):
    x,y,z=mir(v).T;s=v[:,0]>0;q=mir(v)-SH;L=q@DA;ar=smooth(-.055,.085,L)*smooth(.13,.20,x)*smooth(.150,.088,norm(q-L[:,None]*DA));co=smooth(.255,.375,L)*ar;up=ar-co;t=1-ar;h=smooth(1.12,.98,y);c=smooth(1.18,1.36,y);n=.35*smooth(1.58,1.64,y);return pesos(len(v),cadera=t*h*(1-c),tronco=t*(1-h)*(1-c),pecho=t*c*(1-n),cuello=t*c*n,brazoI=up*s,codoI=co*s,brazoD=up*~s,codoD=co*~s)
def uv_ropa(v): # x: vuelta al cuerpo (0,5 delante) · mangas en la mitad de arriba
    p=mir(v);q=p-SH;L=q@DA;m=(p[:,0]>.165)&(L>.02)&(norm(q-L[:,None]*DA)<.11);a=np.arctan2(v[:,0],v[:,2]+.01)/(2*np.pi)+.5;t=np.arctan2(q[:,2],-(q@V(DA[1],-DA[0],0)))/(2*np.pi)+.5;return np.stack([np.where(m,t,a),np.where(m,.52+L*1.18,np.clip((v[:,1]-.98)/1.4,0,.5))],1),m
# --- antebrazos y manos (lado +X; el otro se refleja)
def brazo(P):
    q=P-WR;L=q@DA;T=-(q@V(DA[1],-DA[0],0));w=q[:,2];p=np.stack([L,w,T],1) # T>0: dorso
    k=np.interp(L,[-.30,-.22,-.15,-.06,-.02,.02],[.044,.0475,.0445,.0335,.0285,.028]);d=np.sqrt((w/1.10)**2+(T*1.10)**2)-k;d=smax(d,L-.012,.02);d=smax(d,-L-.31,.01);d=smin(d,cone(p,(-.20,.012,.012),(-.03,.004,.006),.020,.008),.02)
    pl=box(p,(.050,.001,-.001),(.050,.0405,.0135),.0125)+.10*np.maximum(0,.03-L)*np.abs(w)*6;pl=smin(pl,ell(p,(.030,.027,-.010),(.032,.016,.012)),.014);pl=smin(pl,ell(p,(.040,-.027,-.009),(.036,.012,.010)),.012);d=smin(d,pl,.022)
    for (o,l),j in zip(FI,range(4)):
        r=.0089-.0004*j;a=V(.090-.004*(j==3),o,.001);sp=(o)*.10;pts=[a,a+V(l*.44,sp*.44,-.002),a+V(l*.75,sp*.72,-.007),a+V(l,sp*.9,-.013)];f=cone(p,pts[0],pts[1],r*1.04,r*.98);f=np.minimum(f,cone(p,pts[1],pts[2],r*.98,r*.90));f=np.minimum(f,cone(p,pts[2],pts[3],r*.90,r*.78));f=smin(f,sph(p,pts[1]+V(0,0,.0012),r*1.02),.004);d=smin(d,f,.0062);d=smin(d,ell(p,a+V(-.004,0,.0072),(.011,.0075,.0055)),.008)
        for u in(0,1):d=d+0
    th=cone(p,(.014,.030,-.008),(.052,.0555,-.016),.0148,.0112);th=smin(th,cone(p,(.052,.0555,-.016),(.083,.0665,-.017),.0110,.0086),.004);d=smin(d,th,.012);return d
def piel_brazo(v,f):
    q=v-WR;L=q@DA;w=q[:,2];T=-(q@V(DA[1],-DA[0],0));c=np.tile(SKIN*V(.97,.95,.93),(len(v),1))
    for (o,l),j in zip(FI,range(4)):
        for u in(0,.44,.75):g=np.exp(-((L-.09-l*u)/.006)**2-((w-o*(1+.1*l*u))/.010)**2)*(T>0);c+=(V(.74,.50,.41)-c)*(.38*g)[:,None]
        a=np.exp(-(((L-.09-l*.93)/.0075)**4)-(((w-o*1.09)/.0062)**4))*(T>-.006)*smooth(.3,.7,f[:,0]*0+1);c+=(V(.90,.74,.67)-c)*(.6*a)[:,None]
    return LIN(c)
def pes_brazo(v,s):
    q=v-WR;L=q@DA;w=q[:,2];h=smooth(-.022,.022,L);k='I' if s>0 else 'D';ind=smooth(.0185,.0225,w)*(1-smooth(.047,.053,w-.05*np.maximum(0,L-.09)));f1=smooth(.080,.104,L);f2=smooth(.117,.137,L);pul=smooth(.046,.05,w)*(L<.098);f1=f1*(1-pul);f2=f2*(1-pul)
    return pesos(len(v),**{'codo'+k:1-h,'mano'+k:h*(1-f1),'ind1'+k:f1*(1-f2)*ind,'ind2'+k:f1*f2*ind,'ded1'+k:f1*(1-f2)*(1-ind),'ded2'+k:f1*f2*(1-ind)})
# --- pantalón ancho y zapatillas
def pantalon(P):
    p=mir(P);x,y,z=p.T;t=np.clip((1.0-y)/.93,0,1);cx=.098+.026*t;cz=-.002+.012*np.sin(np.pi*t);R=np.interp(y,[.03,.06,.14,.30,.53,.75,.95],[.104,.112,.104,.099,.098,.103,.112]);a=np.arctan2(z-cz,x-cx);rad=np.hypot((x-cx)*1.03,(z-cz)*.97);st=smooth(.34,.10,y);fo=.0075*st*np.sin(y*95+2.3*np.sin(a*1.0+.6)+1.1*np.sin(a*2+y*20))+.0045*np.sin(y*46+a*2+1.2*np.sin(a*3))*smooth(.72,.52,y)*smooth(.30,.44,y)+.0032*np.sin(a*5+y*14)
    d=rad-R-fo;d=smax(d,-(y-.036),.012);d=smax(d,y-1.0,.05);d=smax(d,-(rad-R+.02)*1.,.01) if False else d;h=ell(p,(0,.975,.002),(.172,.150,.128));h=smin(h,ell(p,(0,.905,.045),(.075,.085,.070)),.04);h=smin(h,ell(p,(.075,.955,-.055),(.085,.095,.080)),.05);d=smin(d,h,.06);return smax(d,y-1.06,.01)+.0016*np.sin(x*50+y*37)*np.sin(z*44+y*20)
def pes_pierna(v):
    s=v[:,0]>0;y=v[:,1];x=np.abs(v[:,0]);t=smooth(1.02,.90,y)*smooth(0,.03,x+.9*np.maximum(0,.93-y));k=smooth(.60,.47,y)*t;f=.55*smooth(.13,.05,y)*k;m=t-k;c=1-t;return pesos(len(v),cadera=c,**{'muslo'+a:m*e for a,e in(('I',s),('D',~s))},**{'rodilla'+a:(k-f)*e for a,e in(('I',s),('D',~s))},**{'pie'+a:f*e for a,e in(('I',s),('D',~s))})
def zapa(P):
    q=P-V(.124,0,.042);x,y,z=q.T;w=np.interp(z,[-.12,-.05,.03,.09,.135,.16],[.034,.036,.041,.049,.043,.022]);xc=x+.010*smooth(.03,.15,z);fo=np.maximum(np.abs(xc)-w,np.abs(z-.018)-.140);so=smax(fo-.004,np.abs(y-.018)-.0165,.007);top=np.interp(z,[-.12,-.06,-.01,.05,.10,.15],[.112,.108,.112,.083,.062,.048]);up=smax(fo+.004+.30*np.maximum(0,y-.045),y-top,.022);up=smax(up,-(y-.02),.004);d=smin(so,up,.004);d=np.minimum(d,smax(up-.0035,np.maximum(y-.070,z-.02-(y-.03)*.9)*-1 if False else np.maximum(np.abs(z+.105)-.022,y-.095),.003));d=np.minimum(d,smax(up-.003,np.maximum(np.abs(y-.040-.02*0)-.012,-(z-.085)),.003))
    for i in range(5):zz=.028+i*.0165;d=smin(d,cone(q,(-.022,np.interp(zz,[-.01,.05,.10],[.108,.081,.060])-.001,zz),(.020,np.interp(zz,[-.01,.05,.10],[.108,.081,.060])-.001,zz),.0036),.0015)
    return d
# --- casco
def casco(P):
    p=mir(P);x,y,z=p.T;d=ell(p,(0,.012,-.008),(.126,.132,.150));d=smin(d,ell(p,(0,-.070,.062),(.088,.056,.088)),.05);d=smax(d,-(y+.118+.05*z),.018);d=smin(d,smax(ell(p,(0,.10,-.12),(.055,.030,.075)),-(y-.03),.02),.03)
    a=np.maximum(np.abs(y-.010-.10*np.abs(z-.1))-.050,-(z-.022+.10*np.abs(y)));vis=smax(d-.0025,a,.006);d=np.maximum(d,-(np.abs(np.maximum(a,-d-.01))-.0011)) ;d=np.minimum(d,vis);d=smax(d,-ell(p,(0,-.135,-.01),(.082,.10,.095)),.006);r=np.maximum(np.maximum(np.abs(y+.088)-.009,x-.030),-(z-.06));d=smax(d,-np.maximum(r,-(d+.007)),.003);return d
# --- moto deportiva: perfiles de costado hinchados
from scipy.interpolate import PchipInterpolator
def sua(t,x,y):t=np.clip(t,x[0],x[-1]);return PchipInterpolator(x,y)(t).astype(F)
def poli(z,y,Q,k=2):
    Q=np.asarray(Q,F)
    for _ in range(k):R_=np.roll(Q,-1,0);Q=np.stack([Q*.8+R_*.2,Q*.2+R_*.8],1).reshape(-1,2).astype(F);d=np.full(z.shape,1e9,F);s=np.ones(z.shape,F)
    for i in range(len(Q)):
        a,c=Q[i],Q[i-1];ez,ey=c-a;wz,wy=z-a[0],y-a[1];t=np.clip((wz*ez+wy*ey)/(ez*ez+ey*ey),0,1);d=np.minimum(d,(wz-ez*t)**2+(wy-ey*t)**2);c1,c2,c3=y>=a[1],y<c[1],ez*wy>ey*wz;f=(c1&c2&c3)|(~c1&~c2&~c3);s=np.where(f,-s,s)
    return s*np.sqrt(d)
def hincha(x,s,W,r):q=np.maximum(s+r,0);e=np.maximum(np.abs(x)-W+r,0);return np.minimum(np.maximum(s+r,np.abs(x)-W+r),0)+np.hypot(q,e)-r
FA,RA=V(0,.30,.735),V(0,.325,-.725)
def carena(P):
    x,y,z=P.T;ax=np.abs(x);s=poli(z,y,[(.90,.805),(.80,.90),(.60,.985),(.40,.955),(.26,.845),(.10,.74),(.02,.60),(-.05,.44),(-.30,.27),(-.24,.17),(.05,.125),(.30,.155),(.385,.31),(.375,.50),(.50,.655),(.66,.725),(.86,.755)])
    W=sua(z,[-.3,0,.2,.42,.60,.76,.9],[.13,.185,.215,.205,.175,.115,.045])*sua(y,[.12,.24,.45,.7,.9,1.],[.62,.80,.93,1.,.86,.60]);d=hincha(x,s,W,.055)
    v=np.maximum(poli(z,y,[(.33,.70),(.20,.62),(.10,.40),(.17,.38),(.30,.52),(.37,.60)]),-(ax-.135));d=smax(d,-v,.012);v=np.maximum(poli(z,y,[(.02,.36),(-.10,.27),(.18,.21),(.24,.29)]),-(ax-.12));d=smax(d,-v,.010)
    e=smax(hincha(x,poli(z,y,[(.40,.44),(.30,.52),(.31,.47),(.40,.40)]),.245,.012),-(ax-.18),.01);return smin(d,e,.012)
def deposito(P):
    x,y,z=P.T;s=poli(z,y,[(.40,.90),(.32,1.0),(.14,1.045),(-.06,1.03),(-.20,.93),(-.25,.82),(-.05,.78),(.30,.82)]);W=sua(z,[-.25,-.12,.08,.25,.42],[.075,.105,.155,.150,.10])*sua(y,[.8,.92,1.05],[.86,1,.86]);d=hincha(x,s,W,.055);return smax(d,-ell(mir(P),(.185,.86,-.02),(.06,.075,.15)),.03)
def cola(P):
    x,y,z=P.T;s=poli(z,y,[(-.20,.87),(-.24,.79),(-.46,.80),(-.66,.90),(-.90,1.005),(-.905,1.035),(-.62,1.0),(-.50,.94),(-.42,.89)]);W=sua(z,[-.92,-.7,-.45,-.2],[.030,.085,.115,.10]);d=hincha(x,s,W,.03);v=np.maximum(poli(z,y,[(-.60,.915),(-.84,1.0),(-.80,1.012),(-.58,.965)]),-(np.abs(x)-.045));return smax(d,-v,.008)
def asiento(P):x,y,z=P.T;s=poli(z,y,[(-.17,.90),(-.20,.86),(-.44,.875),(-.52,.935),(-.50,.985),(-.42,.925),(-.24,.915)]);d=hincha(x,s,sua(z,[-.5,-.35,-.17],[.105,.125,.075]),.02);return np.minimum(d,hincha(x,poli(z,y,[(-.54,.975),(-.80,1.045),(-.78,1.055),(-.56,1.02)]),sua(z,[-.8,-.55],[.05,.085]),.012))
def pantalla(P):x,y,z=P.T;s=poli(z,y,[(.80,.90),(.66,1.02),(.50,1.105),(.44,1.10),(.52,.99),(.62,.965)]);return smax(hincha(x,s,sua(z,[.45,.62,.8],[.125,.13,.06])*sua(y,[.9,1.0,1.1],[1,.95,.6]),.05),-hincha(x,s,sua(z,[.45,.62,.8],[.113,.118,.048])*sua(y,[.9,1.0,1.1],[1,.95,.6]),.05)-.006,.003)
def motor(P):
    p=mir(P);x,y,z=p.T;d=box(p,(0,.40,.02),(.135,.17,.20),.04);d=smin(d,box(p,(0,.62,-.10),(.12,.16,.12),.03),.03);d=smin(d,box(p,(.10,.60,.05),(.035,.05,.30),.02),.02);d=np.minimum(d,cone(p,(.15,.40,-.06),(.18,.40,-.06),.085,.075));d=np.minimum(d,cone(p,(.15,.38,.10),(.172,.38,.10),.06));return d
def guarda(P):q=P-FA;r=np.hypot(q[:,1],q[:,2]);a=np.degrees(np.arctan2(q[:,2],q[:,1]));d=np.maximum(np.maximum(np.abs(np.hypot(r-.262,q[:,0]*.92)-.078)-.0052,-(r-.268)),np.abs(a+18)-62);return d
def bas(P):p=P;d=np.minimum(cone(p,(.055,.42,-.20),(.105,.34,-.66),.040,.030),cone(p,(-.055,.42,-.20),(-.105,.34,-.66),.040,.030));d=smin(d,cone(p,(-.11,.47,-.30),(-.115,.36,-.62),.018,.022),.03);d=smin(d,cone(p,(-.12,.325,-.725),(-.075,.325,-.725),.055,.05),.03);d=smin(d,cone(p,(.12,.325,-.725),(.075,.325,-.725),.05,.045),.03);d=smin(d,box(p,(0,.42,-.26),(.10,.055,.05),.02),.03);return d
if __name__=='__main__':
    sel=sys.argv[1:];on=lambda k:not sel or k in sel
    o1=lambda v:np.tile(V(1,1,1),(len(v),1))
    if on('cabeza'):
        f=cabeza;v,t,n=mesh(f,HC+V(-.10,-.20,-.13),HC+V(.10,.13,.13),.0017);p=v-HC;hide=(pelo(v)<-.0035)|((sudadera(v)<-.004));t=t[~hide[t].all(1)];u=np.unique(t);mp=np.zeros(len(v),int);mp[u]=np.arange(len(u));v,n,t=v[u],n[u],mp[t];occ=.35+.65*ao(lambda q:np.minimum(cabeza(q,False),np.minimum(pelo(q),sudadera(q))),v,n,.035);add('piel',(v,t,n),piel_cara(v),pesos_cabeza(v),None,occ)
        # dientes y ojos
        a=np.linspace(-.95,.95,17);dn=tube([HC+V(.0205*np.sin(q),YM+.0040,.0605+.0185*np.cos(q)) for q in a],.0036,8);dn2=tube([HC+V(.0195*np.sin(q),YM-.0052,.0585+.0180*np.cos(q)) for q in a],.0033,8);add('dientes',dn,(.90,.87,.80),pesos(len(dn[0]),cabeza=1));add('dientes',dn2,(.80,.77,.70),pesos(len(dn2[0]),boca=1))
    if on('pelo'):
        v,t,n=mesh(pelo,HC+V(-.12,-.09,-.15),HC+V(.12,.17,.15),.0034);add('pelo',(v,t,n),V(.0060,.0048,.0044),pesos(len(v),cabeza=1))
        m,uv,c=malla_tiras(tiras());m=(m[0]+HC,m[1],m[2]);PARTS.append(('mecha',m[0],m[1],m[2],np.clip(V(.034,.027,.024)*c[:,None]*255,0,255),uv,np.zeros((len(m[0]),4),int)+V(4,0,0,0).astype(int),np.tile([255,0,0,0],(len(m[0]),1))));print('mecha',len(m[0]),len(m[1]))
        pes=[tube([HC+V(s*(EY[0]+.0005+w*.0152),EY[1]+.07*w*.0152+np.sqrt(max(0,1-w*w))*.0044+.0002,EY[2]+np.sqrt(max(1e-6,.0149**2-(w*.0135)**2))+.0002) for w in np.linspace(-1,1,13)],[.0004+.0008*np.sin(np.pi*min(1,.25+.75*i/12)) for i in range(13)],6) for s in(1,-1)];m=join(*pes);add('vello',m,(.012,.009,.008),pesos(len(m[0]),cabeza=1))
        m,k=vello();W0=pesos(len(m[0]),cabeza=1.*~k,boca=1.*k);W1=pesos_cabeza(m[0]);W0=np.where(k[:,None],W1,W0);add('vello',m,(.014,.010,.009),W0)
        a=np.linspace(0,2*np.pi,25);m=tube([HC+V(.0735,-.0375+.0050*np.sin(q),-.0110+.0050*np.cos(q)) for q in a],.00095,8);add('cadena',m,(.55,.55,.57),pesos(len(m[0]),cabeza=1))
    if on('brazos'):
        v,t,n=mesh(brazo,WR+V(-.27,-.215,-.075),WR+V(.155,.30,.095),.0026);k=((v-WR)@DA)>-.235;t=t[k[t].all(1)];f=np.zeros((len(v),1),F);c=piel_brazo(v,f);occ=.45+.55*ao(brazo,v,n,.018);q=v-WR;L=q@DA;T=-(q@V(DA[1],-DA[0],0));an=np.arctan2(q[:,2],T)/(2*np.pi)+.5;uv=np.stack([an,np.clip((L+.26)/.46,0,1)],1);(v,t,n),uv,(c,occ)=costura((v,t,n),uv,[c,occ])
        for s in(1,-1):m=V(s,1,1);add('brazo'+('I' if s>0 else 'D'),(v*m,t if s>0 else t[:,::-1],n*m),c,pes_brazo(v,s),uv,occ)
        P=lambda L,a,r,z=1.12:WR+DA*L+V(-DA[1],DA[0],0)*(np.cos(a)*r)+V(0,0,1)*np.sin(a)*r*z
        an=np.linspace(0,2*np.pi,49);h=tube([P(-.030+.002*np.sin(a),a,.0315) for a in an],.0014,6);nd=[P(-.030+.01*i,1.2+.12*i,.033+.001*i) for i in range(4)];add('hilo',join(h,tube(nd,.0011,5)),(.72,.06,.07),pesos(len(h[0])+len(tube(nd,.0011,5)[0]),codoI=1))
        bl=[];
        for a in np.linspace(0,2*np.pi,25)[:-1]:c0=P(-.041,a,.0335);u=np.linspace(0,np.pi,6);bl.append(tube([c0+DA*-.0034*np.cos(q) for q in u],[max(.0003,.0036*np.sin(q)) for q in u],8,False))
        m=join(*bl);add('cuentas',m,(.80,.78,.74),pesos(len(m[0]),codoI=1))
        for k,s in(('D',-1),):M=V(s,1,1);c=[P(-.045,a,.0345)*M for a in an];w=tube(c,.0034,6);cj=[P(-.045,0,.0355+q)*M for q in(0,.004,.0075)];r=tube(cj,[.017,.018,.0165],28);add('reloj',join(w,r),(.03,.03,.034),pesos(len(w[0])+len(r[0]),codoD=1))
    if on('ropa'):
        v,t,n=mesh(sudadera,(-.50,.90,-.24),(.50,1.72,.19),.0072);uv,m=uv_ropa(v);occ=.35+.65*ao(sudadera,v,n,.05);W=pes_torso(v)
        # la manga y el cuerpo usan trozos distintos del dibujo: se separan sus vértices
        tm=m[t];mx=tm.any(1)&~tm.all(1);t=t.copy();ids=np.unique(t[mx][~tm[mx]]);mp=np.arange(len(v));mp[ids]=np.arange(len(ids))+len(v);t[mx]=np.where(tm[mx],t[mx],mp[t[mx]]);p=mir(v[ids]);q=p-SH;L=q@DA;U=np.stack([np.arctan2(q[:,2],-(q@V(DA[1],-DA[0],0)))/(2*np.pi)+.5,.52+L*1.18],1);v,n,uv,occ,W=np.vstack([v,v[ids]]),np.vstack([n,n[ids]]),np.vstack([uv,U]),np.r_[occ,occ[ids]],np.vstack([W,W[ids]]);(v,t,n),uv,(occ,W)=costura((v,t,n),uv,[occ,W]);add('ropa',(v,t,n),o1(v),W,uv,occ)
        S=[]
        for s in(1,-1):
            y=np.linspace(1.565,1.37 if s>0 else 1.34,14);P=[]
            for i,a in enumerate(y):q=V(s*(.040+.006*np.sin(i*.6)),a,.02);k=np.linspace(.02,.22,160);Z=sudadera(np.stack([np.full(160,q[0]),np.full(160,a),k],1));j=np.where(Z<0)[0];P.append(V(q[0],a,(k[j[-1]] if len(j) else .06)+.004))
            S.append(tube(P,.0026,7));S.append(tube([P[-1],P[-1]-V(0,.026,0)],.0034,7))
        m=join(*S);add('cordon',m,(.82,.82,.80),pes_torso(m[0]));an=np.linspace(0,2*np.pi,64,endpoint=True);C=[]
        for a in an:
            u=V(np.sin(a),0,np.cos(a));y=1.634-.022*(1+np.cos(a))*.5+.012*(1-np.cos(a))*.5;r=np.linspace(.03,.12,220);Z=np.minimum(cabeza(V(0,y,-.03)+r[:,None]*u),1);j=np.where(Z<0)[0];C.append(V(0,y,-.03)+u*((r[j[-1]] if len(j) else .06)+.0012))
        c=tube(C,.0016,6);add('cadena',c,(.95,.68,.28),pesos(len(c[0]),cuello=.75,pecho=.25))
    if on('piernas'):
        v,t,n=mesh(pantalon,(-.27,.02,-.19),(.27,1.08,.19),.0082);h=sudadera(v)<-.012;t=t[~h[t].all(1)];add('pantalon',(v,t,n),o1(v),pes_pierna(v),None,.4+.6*ao(pantalon,v,n,.05))
        v,t,n=mesh(zapa,(.06,-.01,-.11),(.19,.125,.215),.0035);z=v[:,2]-.042;y=v[:,1];c=np.tile(V(.90,.89,.87),(len(v),1));c[(y<.012)]=V(.72,.71,.69);k=(np.abs(z+.105)<.024)&(y>.045)&(y<.094);c[k]=V(.66,.66,.67);occ=.5+.5*ao(zapa,v,n,.02)
        for s,k in((1,'I'),(-1,'D')):m=V(s,1,1);add('zapas',(v*m,t if s>0 else t[:,::-1],n*m),c,pesos(len(v),**{'pie'+k:1}),None,occ)
    if on('casco'):
        v,t,n=mesh(casco,(-.15,-.15,-.215),(.15,.17,.17),.0033);x,y,z=v.T;a=np.maximum(np.abs(y-.010-.10*np.abs(z-.1))-.050,-(z-.022+.10*np.abs(y)));vis=a<-.0005;tv=vis[t].all(1);occ=.45+.55*ao(casco,v,n,.03);add('casco',(v,t[~tv],n),V(.055,.057,.062),None,np.stack([v[:,0]*4+1,v[:,1]*4+1],1),occ);add('visor',(v,t[tv],n),V(.03,.035,.05),None,None,1)
        # dientes blancos sobre la mentonera
        T=[];su=lambda x,y:(lambda k:k[np.where(casco(np.stack([np.full(300,x),np.full(300,y),k],1))<0)[0][-1]])(np.linspace(.02,.20,300).astype(F))+.0012
        for r,(y0,y1) in enumerate(((-.050,-.070),(-.108,-.088))):
            for i in range(-5,6):
                w=.0062;xc=i*.0132;P=[(xc-w,y0-.0006*i*i),(xc+w,y0-.0006*i*i),(xc,y1-.0006*i*i)]
                try:p=np.array([V(a,b_,su(a,b_)) for a,b_ in P],F)
                except IndexError:continue
                g=np.cross(p[1]-p[0],p[2]-p[0]);g=g/norm(g);g=g if g[2]>0 else -g;T.append((p,np.array([[0,1,2]]),np.tile(g,(3,1))))
        add('pegatina',join(*T),(.92,.92,.90))
    if on('moto'):
        R=V(.60,.018,.022);bod=lambda q:np.minimum.reduce([carena(q),deposito(q),cola(q),asiento(q),motor(q)])
        for nm,f,lo,hi,h,c in(('rojo',carena,(-.27,.10,-.34),(.27,1.03,.94),.0095,R),('rojo',deposito,(-.19,.75,-.29),(.19,1.08,.45),.0095,R),('rojo',cola,(-.15,.75,-.95),(.15,1.07,-.17),.0085,R),('negro',asiento,(-.15,.83,-.84),(.15,1.08,-.14),.008,V(.035,.035,.038)),('motor',motor,(-.21,.20,-.27),(.21,.81,.38),.012,V(.16,.16,.17)),('rojo',guarda,(-.10,.28,.36),(.10,.66,1.10),.0062,R),('motor',bas,(-.19,.24,-.80),(.19,.54,-.14),.010,V(.17,.17,.18)),('cristal',pantalla,(-.15,.87,.40),(.15,1.13,.84),.0068,V(.05,.055,.07))):
            v,t,n=mesh(f,lo,hi,h);occ=1 if nm=='cristal' else .4+.6*ao(bod,v,n,.09);cc=np.tile(c,(len(v),1))
            if f is carena:x,y,z=v.T;k=(y<.235+.10*(z))&(z<.33);cc[k]=V(.05,.05,.055);k=(np.abs(x)<np.interp(z,[-.3,0,.2,.42,.6],[.09,.145,.17,.165,.14]))&(z<.6)&(y<.74)&(n[:,0]*np.sign(x)>-.2)&(y>.2);cc[k]=V(.05,.05,.055)
            add(nm,(v,t,n),cc,None,None,occ)
        for c,w,rr in((FA,.060,.300),(RA,.098,.325)):
            a=np.linspace(-1,1,15);ty=lathe([(w*s,rr-.135*w*8*(abs(s)**2.4)*.55-(.012 if abs(s)>.98 else 0)) for s in a]+[(w*.72,rr-.088),(-w*.72,rr-.088)],c,64);add('goma',ty,(.035,.035,.037));ll=lathe([(-w*.74,rr-.083),(-w*.70,rr-.105),(0,rr-.112),(w*.70,rr-.105),(w*.74,rr-.083)],c,56);v2=(ll[0],ll[1],-ll[2]);add('llanta',join(ll,v2),(.55,.40,.14));M=[]
            for i in range(5):
                for e in(-.13,.13):t0=2*np.pi*i/5;p0=c+V(0,np.cos(t0+e*1.6)*.035,np.sin(t0+e*1.6)*.035);p1=c+V(0,np.cos(t0+e)*(rr-.105),np.sin(t0+e)*(rr-.105));M.append(tube([p0,(p0+p1)/2,p1],[.013,.0085,.010],8))
            M.append(tube([c-V(w*.9,0,0),c+V(w*.9,0,0)],.032,20));m=join(*M);add('llanta',m,(.55,.40,.14));D=[]
            for s in((-1,1) if c is FA else(1,)):r1=.158 if c is FA else .115;xx=s*w*.95;D.append(lathe([(xx-.0025,r1-.05),(xx-.0025,r1),(xx+.0025,r1),(xx+.0025,r1-.05)],c,48));
            m=join(*D);add('metal',m,(.62,.63,.65))
            if c is FA:m=join(*[tube([c+V(s*.062,.085,-.128),c+V(s*.062,.03,-.158)],[.028,.026],10) for s in(-1,1)]);add('llanta',m,(.70,.46,.12))
        G=[tube([(s*.102,.52,.655),(s*.102,.905,.515)],.0265,16) for s in(-1,1)];add('oro',join(*G),(.86,.58,.16));G=[tube([(s*.102,.29,.735),(s*.102,.54,.648)],.021,14) for s in(-1,1)]+[tube([(s*.09,.93,.50),(s*.20,.925,.47),(s*.315,.905,.405)],[.014,.013,.013],10) for s in(-1,1)]+[tube([(-.13,.90,.52),(.13,.90,.52)],.02,10)];add('motor',join(*G),(.10,.10,.11))
        G=[tube([(s*.215,.921,.462),(s*.325,.902,.40)],.0175,12) for s in(-1,1)]+[tube([(s*.10,.965,.66),(s*.20,1.02,.62)],.007,8) for s in(-1,1)]+[tube([(s*.19,1.02,.625),(s*.245,1.03,.615),(s*.295,1.025,.605)],[.012,.030,.012],12) for s in(-1,1)]+[tube([(s*.12,.46,-.26),(s*.205,.455,-.27)],.012,8) for s in(-1,1)]+[tube([(-.10,.33,-.16),(-.20,.17,-.13),(-.235,.012,-.115)],[.012,.010,.013],8)];add('goma',join(*G),(.04,.04,.043))
        G=[tube([(-.10,.34,.02),(-.15,.29,-.12),(-.165,.30,-.24)],[.028,.036,.040],14)]+[tube([(-.165,.30+d,-.22),(-.172,.325+d*1.35,-.40)],[.040,.043],18) for d in(-.012,.088)];add('metal',join(*G),(.46,.45,.44));G=[tube([(-.172,.325+d*1.35,-.396),(-.1722,.326+d*1.35,-.4035)],.034,16) for d in(-.012,.088)];add('negro',join(*G),(.012,.012,.012))
        def cara_(x,y,o):k=np.linspace(.3,1.0,700).astype(F);d_=carena(np.stack([np.full(700,x),np.full(700,y),k],1));return V(x,y,k[np.where(d_<0)[0][-1]]+o)
        faro=lambda o,r:[tube([cara_(s*x,y,o) for x,y in((.022,.800),(.045,.815),(.072,.835),(.098,.860),(.118,.885))],r,10) for s in(-1,1)]
        add('visor',join(*faro(-.004,[.008,.014,.016,.014,.006])),(.03,.032,.04));G=faro(.0085,[.002,.0036,.0042,.0036,.002])
        add('luz',join(*G),(1,1,1));G=[tube([(s*.012,1.018,-.908),(s*.04,1.018,-.885)],.006,6) for s in(-1,1)];add('freno',join(*G),(1,.05,.03))
    H={'huesos':[[n,*np.round(J[n][:3],4).tolist(),J[n][3]] for n in B],'ojo':[*map(float,HC+EY)],'re':RE,'partes':[]};blob=b''
    for nm,v,t,n,c,uv,i,w in PARTS:
        k=np.unique(t);mp=np.zeros(len(v),int);mp[k]=np.arange(len(k));t=mp[t];v,n,c,uv,i,w=[a[k] for a in(v,n,c,uv,i,w)];big=len(v)>65535;H['partes'].append([nm,len(v),t.size,len(blob),int(big)])
        blob+=np.pad(np.round(v*14000).astype('<i2'),((0,0),(0,1))).tobytes()+np.pad(np.round(n*127).astype('i1'),((0,0),(0,1))).tobytes()+np.pad(np.round(c).astype('u1'),((0,0),(0,1)),constant_values=255).tobytes()+np.round(np.clip(uv,0,3.9)*16384).astype('<u2').tobytes()+i.astype('u1').tobytes()+w.astype('u1').tobytes()+t.astype('<u4' if big else '<u2').tobytes();blob+=b'\0'*(-len(blob)%4)
    h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);Path('assets/pico.bin' if not sel else 'assets/pico-prueba.bin').write_bytes(struct.pack('<I',len(h))+h+blob);print('KB',(len(h)+len(blob))//1024,'triángulos',sum(len(q[2]) for q in PARTS))
