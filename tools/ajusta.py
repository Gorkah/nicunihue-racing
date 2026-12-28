# Ajusta las curvas de una carrocería a los puntos 3D medidos y a las siluetas trazadas en las fotos. Escribe tools/curvas.json
import sys,os,json,fcntl,numpy as np
D_=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,D_)
import bodies as B
from calco import px
from scipy.optimize import least_squares
KEYS=['hood','roof','belt','green','roofw','plan','prof','front','rear'];SC=['crown','rcrown','fb0','fb1','rb0','rb1']
def pack(c):
    v=[p[1]*(c['w']/2 if k in('plan','prof') else 1) for k in KEYS for p in c[k]];return np.array(v+[c['crown'],c['rcrown'],*c['fb'],*c['rb']],float)
def unpack(c,v):
    d=dict(c);i=0
    for k in KEYS:
        n=len(c[k]);s=c['w']/2 if k in('plan','prof') else 1;d[k]=[(p[0],float(q/s)) for p,q in zip(c[k],v[i:i+n])];i+=n
    d['crown'],d['rcrown']=map(float,v[i:i+2]);d['fb']=tuple(map(float,v[i+2:i+4]));d['rb']=tuple(map(float,v[i+4:i+6]));return d
def fit(name,pts,sil,sig=.03,smooth=.010):
    c=dict(B.CARS[name]);c['relief']=[];c['solids']=[];v0=pack(c);P=np.array([p[1] for p in pts],float);wp=np.array([p[2] if len(p)>2 else 1. for p in pts])
    # siluetas -> rayos muestreados
    R=[];lab=[]
    for nm,cam,L in sil:
        Q=np.array(L,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))];n=max(3,int(t[-1]/30));s=np.linspace(0,t[-1],n);U=np.stack([np.interp(s,t,Q[:,0]),np.interp(s,t,Q[:,1])],1);o,d=c['cam'][cam].ray(U);R+=[(o,q) for q in d];lab+=[nm]*n
    O=np.array([r[0] for r in R]);Di=np.array([r[1] for r in R]);T=np.linspace(-3.2,3.2,321);dist=np.linalg.norm(O,axis=1)
    X=O[:,None]+Di[:,None]*(dist[:,None]+T[None])[...,None] # nR,nT,3
    ends=np.cumsum([len(c[k]) for k in KEYS]);n=len(v0)
    def near(b,X):
        f=b.f(X[...,0],X[...,1],X[...,2]);return -np.log(np.exp(-np.clip(f,-1,.6)*250).sum(1))/250 # mínimo suave
    X2=None
    def res(v,full=False):
        b=B.Body(unpack(c,v));g=np.linalg.norm(b.g(P),axis=1);a=b.f(*P.T)/np.maximum(g,.4);m=near(b,X2)
        if full:return a,m
        dv=v-v0;sg=np.full(len(dv)-6,sig);sg[ends[1]:ends[2]]=.0005;sg[ends[4]:ends[5]]=.008;e=[a/.004*wp,m/.005,dv[:-6]/sg,dv[-6:]/np.array([.02,.02,.03,.06,.02,.05])];i=0
        for j in ends:e+=[np.diff(dv[i:j])/smooth,np.diff(dv[i:j],2)/.010];i=j
        return np.concatenate(e)
    v=v0
    for it in range(3):
        b=B.Body(unpack(c,v));f=b.f(X[...,0],X[...,1],X[...,2]);k=np.clip(f.argmin(1),24,T.size-25);X2=X[np.arange(len(k))[:,None],k[:,None]+np.arange(-24,25)[None]]
        v=least_squares(res,v,loss='soft_l1',x_scale=.02,max_nfev=12).x
    a0,m0=res(v0,True);a,m=res(v,True)
    print('puntos mm antes/después:',' '.join(f"{p[0]}:{x*1e3:.0f}/{y*1e3:.0f}" for p,x,y in zip(pts,a0,a)))
    for q in dict.fromkeys(lab):s=np.array(lab)==q;print(f"silueta {q}: {(m0[s]*1e3).round().astype(int).tolist()} -> {(m[s]*1e3).round().astype(int).tolist()}")
    d=unpack(c,v);r=d['roof'];ym=max(q[1] for q in r);T_=[i for i,q in enumerate(r) if q[1]>ym-.045]
    if len(T_)>3:Z=np.array([r[i][0] for i in T_]);Y=np.array([r[i][1] for i in T_]);co=np.polyfit(Z,Y,2);r=[(q[0],float(np.polyval(co,q[0]))) if i in T_[1:-1] else q for i,q in enumerate(r)];d['roof']=r # techo sin ondas
    o={k:[[p[0],round(p[1],4)] for p in d[k]] for k in KEYS};o['roof']=o['roof'][1:-1];o.update(crown=round(d['crown'],4),rcrown=round(d['rcrown'],4),fb=[round(q,4) for q in d['fb']],rb=[round(q,4) for q in d['rb']])
    F=os.path.join(D_,'curvas.json');L=open(F+'.lock','w');fcntl.flock(L,2);J=json.load(open(F)) if os.path.exists(F) else {};J[name]=o;json.dump(J,open(F,'w'));L.close();os.path.exists(F+'.lock') and os.remove(F+'.lock');print({k:o[k] for k in o});return d
