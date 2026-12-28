# Carrocerías propias (i30 N, Focus ST, A3 8P, i20 N Line): superficie implícita a partir de alzado, planta y sección,
# mallada con surface nets y recortada por regiones (lunas, faros, parrillas, juntas). Ejes: x derecha, y arriba, z atrás, 0 = centro entre ejes.
import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from carbin import write
from calco import Cam,px,chaikin
from scipy.interpolate import PchipInterpolator as Pchip
def curve(p):
    p=np.array(p,float);f=Pchip(p[:,0],p[:,1]);a,b=p[0,0],p[-1,0];return lambda t:f(np.clip(t,a,b))
def smax(a,b,k):h=np.clip(.5+.5*(a-b)/k,0,1);return b+(a-b)*h+k*h*(1-h)
def smin(a,b,k):return -smax(-a,-b,k)
def poly(P,x,y): # distancia con signo a un polígono (negativa dentro)
    P=np.array(P,float);d=np.full(x.shape,1e9);s=np.ones(x.shape)
    for i in range(len(P)):
        a=P[i];b=P[i-1];ex,ey=b-a;wx=x-a[0];wy=y-a[1];t=np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey+1e-12),0,1);d=np.minimum(d,(wx-ex*t)**2+(wy-ey*t)**2)
        c1=y>=a[1];c2=y<b[1];c3=ex*wy>ey*wx;s=np.where((c1&c2&c3)|(~c1&~c2&~c3),-s,s)
    return s*np.sqrt(d)
def line(P,x,y):
    P=np.array(P,float);d=np.full(x.shape,1e9)
    for a,b in zip(P[:-1],P[1:]):
        ex,ey=b-a;wx=x-a[0];wy=y-a[1];t=np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey+1e-12),0,1);d=np.minimum(d,np.hypot(wx-ex*t,wy-ey*t))
    return d
def arc(P,n=6): # redondea las esquinas de un polígono (Chaikin)
    P=np.array(P,float)
    for _ in range(2):Q=np.roll(P,-1,0);P=np.stack([.82*P+.18*Q,.18*P+.82*Q],1).reshape(-1,2)
    return P
class Body:
    def __init__(s,c):s.c=c;s.cut=True;s.top=curve(c['hood']);s.roof=curve(c['roof']);s.belt=curve(c['belt']);s.plan=curve(c['plan']);s.prof=curve(c['prof']);s.gw=curve(c['green']);s.gz=curve(c['roofw']);s.front=curve(c['front']);s.rear=curve(c['rear'])
    def f(s,x,y,z):
        c=s.c;x=np.abs(x);hw=c['w']/2
        # costado: planta por sección, con nervios
        W=hw*s.plan(z)*s.prof(y)
        for (pts,h,wd,sk) in c.get('crease',[]):
            p=np.array(pts,float);yc=np.interp(z,p[:,0],p[:,1]);fade=np.clip((z-p[0,0])/.18,0,1)*np.clip((p[-1,0]-z)/.18,0,1);u=(y-yc)/wd;W=W+h*fade*np.where(u>0,np.exp(-(u*sk)**2),np.exp(-u*u))
        for zc in (-c['wb']/2,c['wb']/2): # pasos de rueda ensanchados
            r=np.hypot(z-zc,y-c['r']);W=W+c.get('flare',.012)*np.exp(-((r-c['arch']-.004)/.04)**2)*(y<.8)
        # frontal y zaga: perfil lateral más curvatura en planta
        q=x/hw;F=s.front(y)+c['fb'][0]*q**2+c['fb'][1]*q**6;R=s.rear(y)-c['rb'][0]*q**2-c['rb'][1]*q**6
        T=s.top(z)-c['crown']*q**2-.055*np.maximum(0,q-.72)**2*4
        for (x0,x1,h,wd) in c.get('hoodlines',[]):
            t=np.clip((z+1.95)/1.2,0,1);xc=x0+(x1-x0)*t;T=T+h*np.exp(-((x-xc)/wd)**2)*np.clip((-.7-z)/.2,0,1)
        low=smax(smax(smax(x-W,(y-T)*.96,c['k'][0]),smax(F-z,z-R,.02),c['k'][1]),c['sill'](z)-y if callable(c['sill']) else c['sill']-y,.03)
        # habitáculo acristalado
        Y=s.roof(z)-c['rcrown']*(x/.6)**2;yb=s.belt(z);t=np.clip((y-yb)/(c['h']-yb),0,1.1);G=s.gw(z)*(1-t)+s.gz(z)*t+.018*np.sin(np.clip(t,0,1)*np.pi)
        up=smax((x-G)*.96,(y-Y)*.9,c['k'][2]);up=np.maximum(up,.72-y);up=smax(up,z-R-1.0*np.maximum(0,y-yb+.03)-.002,.03);d=smin(low,up,c.get('kb',.03))
        for (a,b,k,op) in c.get('solids',[]): # alerones, retrovisores, difusor
            v=a(x,y,z);d=smin(d,v,k) if op>0 else smax(d,-v,k)
        if c.get('relief'): # solo cerca de la chapa: lejos no cambia el signo
            d=np.asarray(d,float);k=np.abs(d)<.05;X_,Y_,Z_=(np.broadcast_to(q,d.shape)[k] for q in(x,y,z))
            if len(X_):d=d.copy();d[k]=s.relieve(d[k],X_,Y_,Z_)
        for zc in (-c['wb']/2,c['wb']/2) if s.cut else (): # hueco de rueda
            cut=np.maximum(np.hypot(z-zc,y-c['r'])-c['arch'],hw-.27-x);d=np.maximum(d,-cut)
        return np.where(y>c.get('cuty',9),d,d)
    def relieve(s,d,x,y,z):
        c=s.c
        for (cam,kind,P,h,wd,lim) in c.get('relief',[]): # nervios, marcos y escalones trazados en foto
            u,v,m=cam.proj(x,y,z);ok=lim(x,y,z)
            if kind=='ridge':e=line(P,u,v)*m/wd;g=np.exp(-e*e)
            elif kind=='crest':e=line(P,u,v)*m/wd;e=np.sqrt(e*e+.07)-.265;g=np.maximum(0,1-e)**2 # arista viva
            elif kind=='step':e=poly(P,u,v)*m;g=.5-.5*np.clip(e/wd,-1,1);g=g*g*(3-2*g)
            else:e=poly(P,u,v)*m;g=np.where(e>0,np.exp(-(e/wd)**2),1) # marco
            d=d-h*g*ok
        return d
    def g(s,p,e=1.5e-3):
        x,y,z=p.T;G=np.stack([s.f(x+e,y,z)-s.f(x-e,y,z),s.f(x,y+e,z)-s.f(x,y-e,z),s.f(x,y,z+e)-s.f(x,y,z-e)],1)/(2*e);return G
    def mesh(s,h=.0135):
        c=s.c;X=np.arange(-h*1.5,c['w']/2+.14,h);Y=np.arange(.12,c['h']+.09,h);Z=np.arange(c['z0']-.05,c['z1']+.08,h)
        D=np.empty((len(X),len(Y),len(Z)),'f4')
        for i,xx in enumerate(X):yy,zz=np.meshgrid(Y,Z,indexing='ij');D[i]=s.f(np.full(yy.shape,xx),yy,zz)
        S=D<0;sh=[n-1 for n in S.shape];cnt=np.zeros(sh,'i1');acc=np.zeros(sh+[3]);num=np.zeros(sh)
        cs=[(i,j,k) for i in(0,1) for j in(0,1) for k in(0,1)]
        at=lambda A,o:A[o[0]:A.shape[0]-1+o[0],o[1]:A.shape[1]-1+o[1],o[2]:A.shape[2]-1+o[2]]
        for a in cs:
            for ax in range(3):
                if a[ax]:continue
                b=list(a);b[ax]=1;da=at(D,a);db=at(D,b);m=(da<0)!=(db<0);t=np.where(m,da/np.where(m,da-db,1),0);
                for q in range(3):acc[...,q]+=np.where(m,a[q]+(t if q==ax else 0),0)
                num+=m
        act=num>0;idx=-np.ones(sh,int);idx[act]=np.arange(act.sum());ij=np.argwhere(act);P=(ij+acc[act]/num[act][:,None])*h+[X[0],Y[0],Z[0]]
        T=[]
        for ax in range(3):
            u,v=(ax+1)%3,(ax+2)%3;sl=[slice(1,-1)]*3;sl[ax]=slice(0,-1);A=S[tuple(slice(1,n-1) if k!=ax else slice(0,n-1) for k,n in enumerate(S.shape))];B=S[tuple(slice(1,n-1) if k!=ax else slice(1,n) for k,n in enumerate(S.shape))]
            for m,fl in ((A&~B,0),(~A&B,1)):
                e=np.argwhere(m);o=np.ones(3,int);o[ax]=0;e=e+o
                if not len(e):continue
                du=np.zeros(3,int);du[u]=1;dv=np.zeros(3,int);dv[v]=1;q=[idx[tuple((e-du*a-dv*b).T)] for a,b in((0,0),(1,0),(1,1),(0,1))];q=q[::-1] if fl else q;T+=[np.stack([q[0],q[1],q[2]],1),np.stack([q[0],q[2],q[3]],1)]
        T=np.concatenate(T)
        for _ in range(4):
            v=s.f(*P.T);G=s.g(P);st=(v/np.maximum((G**2).sum(1),.2))[:,None]*G;l=np.linalg.norm(st,axis=1,keepdims=True);P=P-st*np.minimum(1,h*.5/np.maximum(l,1e-9))
        return P,T
    def hit(s,view,U): # proyecta puntos (u,v) de una vista sobre la chapa
        U=np.array(U,float);n=len(U);o=np.zeros((n,3));d=np.zeros(3)
        if view=='side':o[:,2]=U[:,0];o[:,1]=U[:,1];o[:,0]=1.0;d[0]=-1
        if view=='front':o[:,0]=U[:,0];o[:,1]=U[:,1];o[:,2]=s.c['z0']-.1;d[2]=1
        if view=='rear':o[:,0]=U[:,0];o[:,1]=U[:,1];o[:,2]=s.c['z1']+.12;d[2]=-1
        if view=='top':o[:,0]=U[:,0];o[:,2]=U[:,1];o[:,1]=s.c['h']+.1;d[1]=-1
        t=np.zeros(n)
        for _ in range(160):
            v=s.f(*(o+d*t[:,None]).T);t+=np.clip(v*.6,-.01,.03)
            if np.abs(v).max()<2e-4:break
        P=o+d*t[:,None];N=s.g(P);return P,N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9),np.abs(v)<.004
    def cast(s,cam,U): # rayos de la cámara de la foto contra la chapa
        o,d=cam.ray(U);t=np.full(len(d),np.linalg.norm(o)-3.4)
        for _ in range(420):
            v=s.f(*(o+d*t[:,None]).T);t+=np.clip(v*.7,-.01,.03)
            if np.abs(v).max()<2e-4:break
        P=o+d*t[:,None];N=s.g(P);return P,N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9),np.abs(v)<.004
    def strip(s,cam,pts,w,lift=.0009,smooth=False): # cinta de ancho real a lo largo de un trazo
        p=chaikin(pts,3,False) if smooth else np.array(pts,float);U=[p[:1]];st=.011/float(np.mean(cam.proj(*(np.array([[.8,.6,0.]]).T))[2]))
        for a,b in zip(p[:-1],p[1:]):k=max(1,int(np.linalg.norm(b-a)/st));U.append(a+(b-a)*np.linspace(0,1,k+1)[1:,None])
        P,N,ok=s.cast(cam,np.concatenate(U));ok&=P[:,0]>-.004
        if ok.sum()<2:print('  trazo fuera de la chapa',pts[0]);return P[:0],N[:0],np.zeros((0,3),int)
        P=P[ok];N=N[ok]
        for e in(0,-1): # las que mueren en el centro llegan hasta el eje para unirse con su reflejo
            if .0004<P[e,0]<.06:
                q=(P[e]*[0,1,1])[None];m=(N[e]*[0,1,1])[None];m/=np.linalg.norm(m)
                for _ in range(4):G=s.g(q)*[0,1,1];q=q-(s.f(*q.T)/np.maximum((G**2).sum(1),.3))[:,None]*G
                P,N=(np.concatenate([q,P]),np.concatenate([m,N])) if e==0 else (np.concatenate([P,q]),np.concatenate([N,m]))
        g=np.r_[True,np.linalg.norm(np.diff(P,axis=0),axis=1)>.002];P=P[g];N=N[g];n=len(P)
        if n<2:return P,N,np.zeros((0,3),int)
        D=np.gradient(P,axis=0);D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9);S=np.cross(N,D);S/=np.maximum(np.linalg.norm(S,axis=1,keepdims=True),1e-9);Q=np.concatenate([P+S*w/2,P-S*w/2])
        for _ in range(4):G=s.g(Q);Q=Q-(s.f(*Q.T)/np.maximum((G**2).sum(1),.3))[:,None]*G
        G=s.g(Q);G/=np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-9);i=np.arange(n-1);j=np.linalg.norm(P[1:]-P[:-1],axis=1)<.12;i=i[j];T=np.concatenate([np.stack([i,i+n,i+1],1),np.stack([i+1,i+n,i+n+1],1)]);Q=Q+G*lift
        f=np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]]);r=(f*G[T[:,0]]).sum(1)<0;T[r]=T[r][:,::-1];return Q,G,T
    def ribbon(s,view,pts,w,lift=.0009,smooth=False):
        p=np.array(pts,float)
        if smooth:t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];f=[Pchip(t,p[:,k]) for k in(0,1)];q=np.linspace(0,t[-1],max(3,int(t[-1]/.012)));U=np.stack([k(q) for k in f],1)
        else:
            U=[p[:1]]
            for a,b in zip(p[:-1],p[1:]):k=max(1,int(np.linalg.norm(b-a)/.012));U.append(a+(b-a)*np.linspace(0,1,k+1)[1:,None])
            U=np.concatenate(U)
        D=np.gradient(U,axis=0);D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9);O=np.stack([-D[:,1],D[:,0]],1)*w/2;A,na,oa=s.hit(view,U+O);B,nb,ob=s.hit(view,U-O);A+=na*lift;B+=nb*lift;n=len(U);ok=oa&ob;i=np.arange(n-1);i=i[ok[:-1]&ok[1:]];T=np.concatenate([np.stack([i,i+1,i+n],1),np.stack([i+1,i+n+1,i+n],1)])
        P=np.concatenate([A,B]);N=np.concatenate([na,nb])
        if len(T):
            f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);r=(f*N[T[:,0]]).sum(1)<0;T[r]=T[r][:,::-1]
        return P,N,T
# recorte de triángulos por un campo escalar: devuelve (dentro, fuera)
def clip(P,N,T,g):
    v=g[T];ins=v<0;n=ins.sum(1);A=[T[n==3]];B=[T[n==0]];Pn=[P];Nn=[N];base=len(P);eps=1e-9
    for k,dst,oth in((1,A,B),(2,B,A)):
        t=T[n==k]
        if not len(t):continue
        m=ins[n==k] if k==1 else ~ins[n==k];r=m.argmax(1);t=np.stack([t[np.arange(len(t)),(r+q)%3] for q in range(3)],1);a,b,c=t.T;ga,gb,gc=g[a],g[b],g[c];tb=(ga/(ga-gb+eps*np.sign(ga-gb)+1e-15))[:,None];tc=(ga/(ga-gc+eps*np.sign(ga-gc)+1e-15))[:,None]
        Pn+=[P[a]+(P[b]-P[a])*tb,P[a]+(P[c]-P[a])*tc];Nn+=[N[a]+(N[b]-N[a])*tb,N[a]+(N[c]-N[a])*tc];i=base+np.arange(len(t));j=i+len(t);base+=2*len(t);dst.append(np.stack([a,i,j],1));oth+=[np.stack([i,b,c],1),np.stack([i,c,j],1)]
    return np.concatenate(Pn),np.concatenate(Nn),np.concatenate(A),np.concatenate(B)
def arches(b,R): # aleta: canto doblado hacia dentro del color de la chapa y paso de rueda oscuro
    c=b.c;hw=c['w']/2;out=[]
    for zc in(-c['wb']/2,c['wb']/2):
        t=np.linspace(-.5,np.pi+.5,150);u=np.stack([0*t,np.sin(t),np.cos(t)],1);E,N,ok=b.hit('side',np.stack([zc+c['arch']*u[:,2],c['r']+c['arch']*u[:,1]],1));ok&=(E[:,0]>hw-.24)&(E[:,1]>.20);i=np.where(ok)[0];E,N,u=E[i[0]:i[-1]+1],N[i[0]:i[-1]+1],u[i[0]:i[-1]+1];n=len(E);X=np.array([1.,0,0])
        own=np.array(['paint']*n,object)
        for name,fn in R[2:][::-1]:
            if name in('trim','gloss'):own[fn(E,N)<0]=name
        prof=[(0,0,N),(-.0025,-.0010,N*.75-u*.6),(-.007,-.0022,N*.25-u),(-.013,-.0024,-u),(-.026,-.0024,-u)];P=np.concatenate([E+X*a+u*r for a,r,_ in prof]);M=np.concatenate([m for *_,m in prof]);k=len(prof)
        def quads(sel,k):
            j=np.where(sel)[0];T=[]
            for q in range(k-1):a=j+q*n;T+=[np.stack([a,a+1,a+n],1),np.stack([a+1,a+n+1,a+n],1)]
            return np.concatenate(T)
        def turn(P,M,T):f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);r=(f*M[T].mean(1)).sum(1)<0;T[r]=T[r][:,::-1];return T
        for name in set(own):out.append((name,P,M,turn(P,M,quads(own[:-1]==name,k))))
        A=E-X*.024+u*.002;B=np.stack([np.full(n,hw-.27),A[:,1],A[:,2]],1);W=np.concatenate([A,B]);K=np.concatenate([-u,-u]);out.append(('well',W,K,turn(W,K,quads(np.ones(n-1,bool),2))))
        D=np.concatenate([B,[[hw-.27,c['r'],zc]]]);K=np.tile(X,(n+1,1));j=np.arange(n);T=np.stack([j,(j+1)%n,np.full(n,n)],1);out.append(('well',D,K,turn(D,K,T)))
    return out
def build(c,path,h=.0145):
    b=Body(c);
    for nm,k,v,a,q in c.get('marcas',[]):P,N,ok=b.cast(c['cam'][k],px(v,[(a,q)]));print(f'  {nm}: {P[0].round(3).tolist()} n {N[0].round(2).tolist()}')
    b.cut=False;P,T=b.mesh(h);N=b.g(P,3.5e-3);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    keep=P[T][:,:,0].max(1)>-1e-6;T=T[keep]
    # el corte en x=0 exacto evita solapes al reflejar
    P,N,_,T=clip(P,N,T,P[:,0]);out=[]
    # bajos y pasos de rueda en negro
    R=[('under',lambda p,n:np.where(n[:,1]<-.75,p[:,1]-.24,1.)),('hole',lambda p,n:np.maximum(np.minimum(np.hypot(p[:,2]+c['wb']/2,p[:,1]-c['r']),np.hypot(p[:,2]-c['wb']/2,p[:,1]-c['r']))-c['arch'],c['w']/2-.27-p[:,0]))]+c['regions'](b)
    depth=c.get('inset',{})
    for name,fn in R:
        g=fn(P,N);P,N,I,T=clip(P,N,T,g)
        if name in('under','hole'):continue
        if len(I):
            if name in c.get('cover',()):
                u,J=np.unique(I,return_inverse=True);out.append(('lens_'+name,P[u].copy(),N[u].copy(),J.reshape(-1,3)))
            u,J=np.unique(I,return_inverse=True);J=J.reshape(-1,3);p=P[u].copy();n=N[u].copy();_,ia,ib=np.unique(np.round(p,5),axis=0,return_index=True,return_inverse=True);p=p[ia];n=n[ia];J=ib.ravel()[J];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])];u=ia;d=depth.get(name,0)
            if d: # hunde la pieza y levanta un canto alrededor
                e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]);key=e[:,0]*len(u)+e[:,1];rev=e[:,1]*len(u)+e[:,0];bd=e[~np.isin(key,rev)];bd=bd[~((p[bd[:,0],0]<1e-4)&(p[bd[:,1],0]<1e-4))];q=p-n*d;k=len(bd);w=np.concatenate([p[bd[:,0]],p[bd[:,1]],q[bd[:,1]],q[bd[:,0]]]);W=np.stack([np.r_[np.arange(k),np.arange(k)],np.r_[np.arange(k)+2*k,np.arange(k)+3*k],np.r_[np.arange(k)+k,np.arange(k)+2*k]],1);out.append(('edge',w,None,W));p=q
            out.append((name,p,n,J))
    u,J=np.unique(T,return_inverse=True);out.append(('paint',P[u],N[u],J.reshape(-1,3)));parts=[];out+=arches(b,R);b.cut=True
    for r in c.get('ribbons',[]):
        p,n,J=b.strip(*r[1:]) if isinstance(r[1],Cam) else b.ribbon(*r[1:]);
        if len(J):out.append((r[0],p,n,J))
    for name,p,n,J in out:
        parts.append(dict(mat=name,P=p,N=n,I=J.ravel()));parts.append(dict(mat=name,P=p*[-1,1,1],N=None if n is None else n*[-1,1,1],I=J[:,::-1].ravel()))
    write(path,parts)

def rb(x,y,z,c,h,r): # caja redondeada
    q=np.stack([np.abs(x-c[0])-h[0]+r,np.abs(y-c[1])-h[1]+r,np.abs(z-c[2])-h[2]+r]);return np.linalg.norm(np.maximum(q,0),axis=0)+np.minimum(q.max(0),0)-r
def car(**k):
    d=dict(k=(.055,.05,.05),crown=.05,rcrown=.055,fb=(.09,.30),rb=(.05,.2),sill=.185,inset0=dict(head=.022,tail=.012,grille=.03,intake=.035,win=.004,wind=.004,rwin=.004,plate=.004),cover=('head','tail'));d.update(k);hw=d['w']/2;q=d['roof'];d['roof']=[(q[0][0]-.3,.5)]+q+[(q[-1][0]+.12,.55)];rf=curve(d['roof'])
    m=d['mirror'];sol=d.setdefault('solids',[]);sol.append((lambda x,y,z:rb(x+.18*(z-m[2]),y-.10*(x-m[0]),z,m,(.098,.066,.075),.05),0,.006,1));sol.append((lambda x,y,z:rb(x,y,z,(m[0]-.10,m[1]-.06,m[2]+.01),(.09,.018,.03),.014),0,.01,1))
    sp=list(d['spoiler']);sp[0]=float(rf(sp[1]-.09))-.022;sol.insert(0,(lambda x,y,z:rb(x,y+sp[3]*(z-sp[1])+.055*(x/.6)**2,z+.10*(x/.6)**2,(0,sp[0],sp[1]),(sp[2],.018,.12),.012),0,.02,1))
    V=d['v'];gz=d['glassz']
    def regions(b):
        s=lambda P,cond=None:(lambda p,n:np.maximum(poly(P,p[:,2],p[:,1]),.42-p[:,0]))
        f=lambda P,z=-1.25:(lambda p,n:np.maximum(poly(P,p[:,0],p[:,1]),p[:,2]-z))
        r=lambda P,z=1.35:(lambda p,n:np.maximum(poly(P,p[:,0],p[:,1]),z-p[:,2]))
        sym=lambda P:np.array([[-x,y] for x,y in P[::-1]]+list(map(list,P)))
        R=[]
        if 'mirror' in d['black']:R.append(('gloss',lambda p,n:np.maximum(np.maximum(hw-.035-p[:,0],np.abs(p[:,2]-m[2])-.16),m[1]-.085-p[:,1])))
        if 'spoiler' in d['black']:R.append(('gloss',lambda p,n:np.maximum(np.maximum(sp[1]-.095-p[:,2],sp[0]-.055-p[:,1]),p[:,0]-sp[2]-.012)))
        R+=[(nm,(lambda p,n,q=q:q(p,n))) for nm,q in d.get('fzones',[])]
        R.append(('win',s(arc(V['dlo'])) ));R.append(('wind',f(arc(sym(V['wind'])),.12)));R.append(('rwin',r(arc(sym(V['rwin'])),gz)))
        hz=V.get('hz',(-1.70,.74));tz=V.get('tz',(1.62,.90))
        R.append(('head',lambda p,n:np.maximum(poly(arc(V['head']),p[:,0],p[:,1]),.45*(p[:,2]-hz[0]+3.2*np.abs(p[:,1]-hz[1])))));R.append(('tail',lambda p,n:np.maximum(poly(arc(V['tail']),p[:,0],p[:,1]),.6*(tz[0]+1.1*np.abs(p[:,1]-tz[1])-p[:,2]))))
        if 'cpil' in V:R.append(('gloss',s(V['cpil'])))
        for q in V.get('grille',[]):R.append(('grille',f(arc(sym(q)),-1.7)))
        for q in V.get('intake',[]):R.append(('intake',f(arc(q),-1.7)))
        for q in V.get('trimf',[]):R.append(('trim',f(sym(q),-1.7)))
        for q in V.get('trimr',[]):R.append(('trim',r(arc(sym(q)),1.6)))
        for q in V.get('glossr',[]):R.append(('gloss',r(arc(sym(q)),1.45)))
        if 'cill' in d:R.append(('trim',lambda p,n:np.maximum(p[:,1]-d['cill'],np.abs(p[:,2])-d['wb']/2+d['arch'])))
        return R
    d['regions']=regions;rr=d.setdefault('ribbons',[]);G=.0042
    for q in V['gaps']:rr.append(('gap','side',q,G,.0006,len(q)>2))
    if 'fuel' in V:a,b_,c_=V['fuel'];rr.append(('gap','side',[(a+c_*np.cos(t),b_+c_*np.sin(t)) for t in np.linspace(0,2*np.pi,40)],G*.8,.0006,False))
    for q in V.get('hoodgap',[]):rr.append(('gap','top',q,G,.0006,True))
    for q in V.get('reargap',[]):rr.append(('gap','rear',q,G,.0006,False))
    for q in V.get('frontgap',[]):rr.append(('gap','front',q,G,.0006,False))
    for q in V['pillars']:rr.append(('gloss','side',q[1],q[0],.0012,False))
    a=np.linspace(-.42,np.pi+.42,64);R=d['arch']+.0085
    for zc in(-d['wb']/2,d['wb']/2):rr.append(('trim','side',[(zc+R*np.cos(t),d['r']+R*np.sin(t)) for t in a],.014,.0022,False))
    return d
CARS=dict(
i30n=car(w=1.795,h=1.447,wb=2.65,z0=-2.235,z1=2.105,r=.32,arch=.353,mirror=(.945,1.055,-.55),spoiler=(0,1.755,.50,.13),glassz=1.55,cill=.255,black=('mirror','spoiler'),
 hood=[(-2.25,.70),(-2.17,.775),(-2.05,.835),(-1.8,.905),(-1.5,.958),(-1.15,1.005),(-.85,1.045),(-.6,1.05),(0,.99),(1.2,1.0),(1.8,1.02),(2.15,.97)],
 roof=[(-1.05,.96),(-.84,1.052),(-.5,1.222),(-.2,1.348),(.05,1.413),(.35,1.443),(.7,1.447),(1.1,1.434),(1.45,1.405),(1.72,1.372),(1.80,1.30),(1.90,1.165),(2.0,1.02),(2.06,.90)],
 belt=[(-1.0,.985),(0,.985),(1.0,1.005),(2,1.03)],green=[(-1.1,.66),(-.85,.755),(-.5,.815),(0,.845),(.8,.845),(1.3,.835),(1.75,.80),(2,.755)],roofw=[(-.6,.575),(0,.605),(.8,.618),(1.4,.602),(1.8,.575)],
 plan=[(-2.235,.80),(-2.1,.88),(-1.85,.95),(-1.5,.992),(-1.1,1.0),(-.6,.990),(0,.985),(.6,.988),(1.2,1.0),(1.6,.99),(1.9,.945),(2.105,.88)],prof=[(.15,.90),(.25,.945),(.4,.965),(.55,.982),(.70,.996),(.82,1.0),(.92,.985),(1.0,.955),(1.1,.90)],
 front=[(.15,-2.13),(.24,-2.205),(.36,-2.235),(.50,-2.235),(.62,-2.222),(.72,-2.195),(.80,-2.13),(.88,-2.06)],rear=[(.15,1.95),(.3,2.05),(.45,2.10),(.6,2.105),(.75,2.09),(.88,2.075),(1.0,2.035),(1.1,1.99)],fb=(.10,.31),
 crease=[([(-1.75,.845),(-1.2,.875),(-.3,.885),(.7,.905),(1.95,.955)],.016,.035,3.4),([(-.80,.37),(.2,.40),(1.0,.52)],.016,.06,2.2)],hoodlines=[(.27,.47,.013,.035)],
 v=dict(dlo=[(-.63,1.012),(-.36,1.165),(-.08,1.298),(.18,1.362),(.5,1.383),(.9,1.370),(1.2,1.334),(1.38,1.262),(1.47,1.165),(1.40,1.095),(1.1,1.055),(.5,1.028)],
  wind=[(0,1.068),(.62,1.052),(.725,1.045),(.615,1.25),(.548,1.378),(0,1.402)],rwin=[(0,1.055),(.52,1.06),(.655,1.09),(.575,1.32),(0,1.345)],hz=(-1.66,.75),tz=(1.62,.93),
  head=[(.46,.665),(.60,.655),(.74,.672),(.86,.725),(.895,.79),(.86,.803),(.72,.775),(.58,.735)],tail=[(.42,.845),(.60,.835),(.80,.835),(.90,.86),(.90,.975),(.78,.965),(.60,.945),(.42,.925)],
  grille=[[(0,.735),(.40,.725),(.525,.69),(.545,.635),(.44,.455),(.38,.43),(0,.425)],[(0,.365),(.42,.365),(.50,.335),(.44,.265),(0,.262)]],intake=[[(.565,.375),(.60,.52),(.80,.555),(.855,.50),(.84,.345),(.62,.33)]],trimf=[[(0,.225),(.62,.225),(.84,.27),(.95,.31),(.95,.1),(0,.1)]],trimr=[[(0,.46),(.44,.46),(.56,.385),(.66,.36),(.95,.36),(.95,.1),(0,.1)]],glossr=[],cpil=[(1.44,1.20),(1.62,1.35),(1.95,1.34),(2.1,1.075),(1.86,1.08),(1.70,1.115)],
  gaps=[[(-.76,.30),(-.79,.6),(-.70,1.01)],[(.265,.27),(.28,.6),(.225,1.035)],[(.98,.36),(1.03,.55),(1.13,.72),(1.20,.88),(1.14,1.06)],[(-.76,.292),(.95,.292)],[(1.50,.86),(1.63,.86),(1.63,.98),(1.50,.98),(1.50,.86)]],
  hoodgap=[[(.50,-2.09),(.66,-1.85),(.745,-1.4),(.775,-.95)]],reargap=[[(0,.63),(.50,.63),(.60,.70),(.62,.83)],[(.64,.98),(.67,1.06)]],frontgap=[[(0,.795),(.40,.785),(.52,.76)]],pillars=[(.075,[(.225,1.03),(.195,1.385)]),(.022,[(1.10,1.055),(.985,1.37)])]),
 ribbons=[('red','front',[(-.02,.243),(.60,.243),(.80,.285),(.89,.33)],.012,.004,False),('red','side',[(-.95,.262),(.95,.262)],.008,.003,False),('red','rear',[(-.02,.44),(.43,.44),(.55,.365),(.66,.345),(.88,.345)],.012,.003,False),('drl','front',[(.50,.675),(.66,.672),(.80,.70),(.875,.775)],.012,-.010,True),('drl','front',[(.60,.722),(.74,.752),(.85,.785)],.007,-.010,True),('led','rear',[(.44,.905),(.62,.922),(.88,.945)],.012,-.003,True),('led','rear',[(.46,.868),(.64,.862),(.84,.872)],.018,-.003,True),('trim','rear',[(-.02,.66),(.11,.66)],.030,.001,False)]),
focus=car(w=1.825,h=1.452,wb=2.70,z0=-2.25,z1=2.138,r=.32,arch=.353,mirror=(.96,1.05,-.52),spoiler=(0,1.775,.53,.13),glassz=1.55,cill=.245,black=('mirror',),
 hood=[(-2.27,.69),(-2.18,.765),(-2.05,.825),(-1.8,.90),(-1.5,.965),(-1.15,1.015),(-.82,1.055),(-.55,1.055),(0,.985),(1.2,.995),(1.85,1.0),(2.2,.94)],
 roof=[(-1.02,.96),(-.80,1.058),(-.46,1.222),(-.16,1.345),(.10,1.412),(.4,1.445),(.75,1.452),(1.12,1.436),(1.48,1.402),(1.75,1.362),(1.84,1.285),(1.94,1.15),(2.04,1.0),(2.10,.88)],
 belt=[(-1.0,.98),(0,.98),(1.0,1.005),(2,1.04)],green=[(-1.05,.66),(-.8,.76),(-.45,.825),(0,.855),(.8,.855),(1.35,.845),(1.8,.805),(2.05,.76)],roofw=[(-.6,.58),(0,.612),(.8,.625),(1.4,.608),(1.85,.578)],
 plan=[(-2.25,.78),(-2.1,.865),(-1.85,.94),(-1.5,.985),(-1.1,.995),(-.5,.983),(0,.98),(.6,.985),(1.25,1.0),(1.65,.99),(1.95,.94),(2.138,.87)],prof=[(.15,.89),(.25,.94),(.4,.962),(.55,.978),(.70,.993),(.82,1.0),(.92,.983),(1.0,.952),(1.1,.90)],
 front=[(.15,-2.12),(.24,-2.21),(.36,-2.245),(.48,-2.25),(.60,-2.235),(.72,-2.20),(.80,-2.13),(.88,-2.06)],rear=[(.15,1.97),(.3,2.08),(.45,2.13),(.6,2.138),(.75,2.115),(.88,2.10),(1.0,2.065),(1.1,2.02)],fb=(.115,.34),
 crease=[([(-1.75,.835),(-1.0,.868),(0,.872),(1.0,.895),(2.0,.945)],.017,.04,3.0),([(-.78,.36),(.3,.38),(1.02,.48)],.017,.065,2.0)],hoodlines=[(.30,.50,.015,.045)],
 v=dict(dlo=[(-.60,1.012),(-.33,1.172),(-.05,1.302),(.22,1.366),(.58,1.388),(.95,1.372),(1.24,1.33),(1.42,1.255),(1.53,1.16),(1.46,1.105),(1.15,1.06),(.5,1.028)],
  wind=[(0,1.075),(.62,1.06),(.735,1.052),(.625,1.255),(.558,1.382),(0,1.408)],rwin=[(0,1.05),(.53,1.055),(.665,1.09),(.585,1.31),(0,1.335)],hz=(-1.62,.77),tz=(1.60,.92),
  head=[(.425,.695),(.52,.672),(.66,.665),(.80,.695),(.885,.755),(.905,.835),(.88,.85),(.74,.825),(.58,.77)],tail=[(.37,.865),(.55,.845),(.80,.835),(.92,.855),(.92,.985),(.78,.985),(.58,.965),(.39,.935)],
  grille=[[(0,.66),(.38,.65),(.50,.615),(.555,.57),(.50,.50),(.42,.445),(0,.435)],[(0,.375),(.42,.375),(.52,.345),(.50,.27),(.44,.245),(0,.24)]],intake=[[(.60,.325),(.625,.43),(.70,.52),(.82,.54),(.862,.46),(.845,.325)]],trimf=[[(0,.205),(.60,.205),(.95,.235),(.95,.1),(0,.1)]],trimr=[[(0,.40),(.45,.40),(.62,.36),(.95,.33),(.95,.1),(0,.1)]],cpil=[(1.50,1.20),(1.68,1.34),(2.0,1.33),(2.12,1.075),(1.93,1.08),(1.76,1.125)],
  gaps=[[(-.76,.30),(-.78,.6),(-.66,1.01)],[(.30,.27),(.315,.6),(.265,1.035)],[(1.01,.37),(1.07,.56),(1.17,.74),(1.25,.9),(1.20,1.065)],[(-.76,.285),(.98,.285)],[(1.56,.86),(1.69,.86),(1.69,.98),(1.56,.98),(1.56,.86)]],
  hoodgap=[[(.50,-2.08),(.68,-1.8),(.765,-1.35),(.79,-.92)]],reargap=[[(0,.60),(.50,.60),(.60,.68),(.61,.84)],[(.64,.985),(.68,1.06)]],frontgap=[[(0,.79),(.42,.775)]],pillars=[(.08,[(.265,1.03),(.235,1.39)]),(.024,[(1.17,1.062),(1.05,1.372)])]),
 ribbons=[('satin','front',[(.545,.262),(.66,.285),(.84,.305)],.060,.004,False),('drl','front',[(.47,.692),(.62,.684),(.77,.71),(.86,.775),(.885,.835)],.012,-.010,True),('drl','front',[(.56,.745),(.70,.79)],.007,-.010,False),('led','rear',[(.40,.92),(.60,.948),(.90,.967)],.010,-.003,True),('led','rear',[(.41,.88),(.62,.866),(.82,.865),(.90,.90)],.014,-.003,True),('gloss','front',[(-.02,.665),(.385,.655),(.508,.618),(.565,.57),(.507,.494),(.425,.438),(-.02,.428)],.014,.004,False),('trim','rear',[(-.02,.63),(.10,.63)],.028,.001,False)]),
a3=car(w=1.765,h=1.423,wb=2.578,z0=-2.165,z1=2.121,r=.316,arch=.352,mirror=(.925,1.01,-.52),spoiler=(0,1.80,.46,.10),glassz=1.6,cill=.215,black=(),
 hood=[(-2.18,.68),(-2.09,.75),(-1.95,.805),(-1.7,.868),(-1.4,.92),(-1.05,.965),(-.78,1.0),(-.55,1.0),(0,.95),(1.2,.96),(1.85,.965),(2.2,.93)],
 roof=[(-1.0,.90),(-.77,1.003),(-.44,1.175),(-.15,1.30),(.10,1.372),(.4,1.41),(.75,1.423),(1.15,1.412),(1.5,1.382),(1.78,1.338),(1.88,1.25),(1.98,1.10),(2.06,.965),(2.11,.85)],
 belt=[(-1.0,.935),(0,.94),(1.0,.955),(2,.98)],green=[(-1.0,.64),(-.76,.735),(-.45,.795),(0,.825),(.8,.828),(1.35,.82),(1.8,.785),(2.05,.735)],roofw=[(-.6,.565),(0,.598),(.8,.61),(1.4,.60),(1.85,.57)],
 plan=[(-2.165,.80),(-2.02,.885),(-1.75,.955),(-1.4,.985),(-1.0,.993),(-.5,.99),(.6,.992),(1.25,1.0),(1.65,.985),(1.92,.935),(2.121,.86)],prof=[(.15,.91),(.25,.95),(.4,.975),(.55,.99),(.68,.998),(.80,1.0),(.88,.985),(.96,.95),(1.06,.90)],
 front=[(.15,-2.06),(.24,-2.125),(.36,-2.16),(.50,-2.165),(.62,-2.15),(.70,-2.11),(.78,-2.04),(.86,-1.97)],rear=[(.15,1.97),(.3,2.065),(.45,2.115),(.58,2.121),(.70,2.095),(.86,2.08),(.98,2.05),(1.08,2.01)],flare=.010,fb=(.095,.30),
 crease=[([(-1.75,.80),(-.9,.825),(.4,.838),(2.0,.875)],.012,.03,3.2),([(-.8,.325),(1.0,.345)],.010,.05,1.6)],hoodlines=[(.27,.46,.011,.035)],
 v=dict(dlo=[(-.60,.968),(-.32,1.135),(-.04,1.268),(.22,1.332),(.6,1.355),(1.0,1.345),(1.35,1.308),(1.54,1.235),(1.63,1.10),(1.58,1.025),(1.3,1.0),(.4,.98)],
  wind=[(0,1.02),(.60,1.005),(.71,.998),(.60,1.21),(.535,1.342),(0,1.37)],rwin=[(0,1.0),(.54,1.005),(.65,1.035),(.565,1.285),(0,1.312)],hz=(-1.72,.69),tz=(1.70,.84),
  head=[(.375,.585),(.35,.69),(.50,.725),(.70,.755),(.835,.762),(.835,.68),(.76,.605),(.58,.57)],tail=[(.485,.765),(.49,.905),(.62,.918),(.90,.93),(.90,.80),(.80,.765),(.62,.755)],
  grille=[[(0,.715),(.27,.715),(.325,.665),(.325,.50),(.255,.285),(.215,.262),(0,.262)]],intake=[[(.42,.265),(.74,.285),(.77,.36),(.69,.415),(.43,.395)]],trimf=[],trimr=[[(0,.30),(.52,.30),(.62,.26),(.64,.1),(0,.1)]],
  gaps=[[(-.76,.30),(-.78,.55),(-.68,.965)],[(.28,.27),(.295,.55),(.24,.98)],[(.95,.35),(1.02,.55),(1.10,.72),(1.12,.98)],[(-.76,.272),(.93,.272)]],fuel=(1.53,.80,.075),
  hoodgap=[[(.40,-2.02),(.60,-1.78),(.70,-1.35),(.745,-.88)]],reargap=[[(0,.53),(.48,.53),(.57,.60),(.585,.76)],[(.63,.925),(.655,1.0)]],frontgap=[],pillars=[(.085,[(.245,.97),(.215,1.357)]),(.055,[(1.13,.985),(1.06,1.345)])]),
 ribbons=[('chrome','front',[(-.02,.722),(.275,.722),(.333,.668),(.333,.50),(.262,.282),(.218,.254),(-.02,.254)],.013,.003,False),('led','rear',[(.52,.84),(.66,.845),(.86,.86)],.045,-.003,True),('strip','side',[(-.72,.505),(.255,.515)],.040,.006,False),('strip','side',[(.305,.516),(.97,.525)],.040,.006,False)]),
i20=car(w=1.775,h=1.45,wb=2.58,z0=-2.135,z1=1.94,r=.309,arch=.342,mirror=(.935,1.065,-.56),spoiler=(0,1.585,.50,.13),glassz=1.38,cill=.265,black=('mirror','spoiler'),
 hood=[(-2.15,.70),(-2.06,.785),(-1.95,.84),(-1.7,.92),(-1.4,.975),(-1.1,1.02),(-.84,1.055),(-.6,1.055),(0,1.0),(1.0,1.015),(1.65,1.03),(2.0,.98)],
 roof=[(-1.04,.96),(-.83,1.06),(-.5,1.225),(-.2,1.348),(.04,1.413),(.3,1.442),(.6,1.45),(.95,1.438),(1.27,1.41),(1.54,1.372),(1.62,1.30),(1.72,1.165),(1.82,1.02),(1.88,.90)],
 belt=[(-1.0,.995),(0,1.0),(1.0,1.03),(2,1.06)],green=[(-1.05,.655),(-.82,.75),(-.45,.81),(0,.835),(.7,.835),(1.15,.825),(1.6,.785),(1.85,.735)],roofw=[(-.6,.572),(0,.60),(.7,.612),(1.25,.598),(1.65,.565)],
 plan=[(-2.135,.80),(-2.0,.88),(-1.75,.95),(-1.4,.99),(-1.05,.998),(-.5,.98),(.5,.98),(1.15,1.0),(1.5,.99),(1.75,.945),(1.94,.87)],prof=[(.15,.89),(.25,.94),(.4,.965),(.55,.98),(.70,.994),(.84,1.0),(.94,.985),(1.03,.95),(1.12,.90)],
 front=[(.15,-2.03),(.24,-2.10),(.36,-2.13),(.50,-2.135),(.62,-2.12),(.72,-2.09),(.80,-2.03),(.88,-1.96)],rear=[(.15,1.79),(.3,1.885),(.45,1.935),(.6,1.94),(.75,1.915),(.9,1.895),(1.02,1.855),(1.12,1.81)],fb=(.09,.29),
 crease=[([(-1.6,.86),(-.9,.895),(0,.90),(1.0,.93),(1.8,.985)],.016,.035,3.2),([(-.76,.36),(0,.39),(.6,.48),(1.0,.62)],.015,.055,2.4)],hoodlines=[(.30,.47,.014,.035)],
 v=dict(dlo=[(-.62,1.02),(-.36,1.175),(-.08,1.302),(.18,1.362),(.5,1.382),(.85,1.366),(1.12,1.328),(1.30,1.262),(1.36,1.205),(1.18,1.125),(.92,1.065),(.4,1.04)],
  wind=[(0,1.078),(.60,1.062),(.71,1.055),(.605,1.255),(.545,1.38),(0,1.405)],rwin=[(0,1.075),(.50,1.08),(.635,1.105),(.56,1.32),(0,1.345)],hz=(-1.60,.76),tz=(1.36,.95),
  head=[(.50,.665),(.62,.645),(.76,.665),(.87,.725),(.888,.80),(.85,.812),(.70,.785),(.56,.735)],tail=[(.46,.94),(.46,.975),(.64,.985),(.89,1.01),(.89,.90),(.80,.855),(.70,.79),(.62,.80),(.60,.90)],
  grille=[[(0,.725),(.42,.715),(.545,.665),(.56,.62),(.47,.445),(.40,.415),(0,.41)]],intake=[[(.60,.33),(.635,.47),(.72,.555),(.79,.55),(.845,.44),(.83,.33)]],trimf=[[(0,.275),(.50,.275),(.66,.255),(.95,.255),(.95,.1),(0,.1)]],trimr=[[(0,.56),(.36,.56),(.44,.42),(.60,.36),(.95,.36),(.95,.1),(0,.1)]],glossr=[[(0,1.085),(.63,1.105),(.62,.962),(.46,.925),(0,.92)]],cpil=[(1.33,1.23),(1.48,1.35),(1.78,1.34),(1.96,.955),(1.72,1.0),(1.55,1.13)],
  gaps=[[(-.76,.30),(-.78,.6),(-.68,1.02)],[(.245,.28),(.26,.6),(.205,1.045)],[(.87,.37),(.93,.56),(1.03,.75),(1.10,.93),(1.02,1.085)],[(-.76,.298),(.85,.298)],[(1.38,.88),(1.50,.88),(1.50,.98),(1.38,.98),(1.38,.88)]],
  hoodgap=[[(.52,-1.98),(.66,-1.72),(.735,-1.3),(.765,-.93)]],reargap=[[(0,.60),(.50,.60),(.60,.68),(.62,.79)],[(.62,1.0),(.65,1.07)]],frontgap=[[(0,.785),(.44,.77)]],pillars=[(.075,[(.205,1.045),(.175,1.385)]),(.06,[(.985,1.08),(.90,1.37)])]),
 ribbons=[('drl','front',[(.53,.672),(.66,.662),(.79,.69),(.865,.765)],.013,-.010,True),('drl','front',[(.60,.72),(.74,.755)],.007,-.010,False),('led','rear',[(-.02,.952),(.46,.957),(.64,.962),(.86,.985)],.010,.002,True),('led','rear',[(.64,.945),(.69,.85),(.74,.83),(.86,.905)],.014,-.002,False),('satin','front',[(-.02,.268),(.50,.268),(.70,.248),(.88,.262)],.007,.004,False),('chrome','side',[(-.93,.272),(.93,.272)],.006,.002,False)]))
_cv=os.path.join(os.path.dirname(os.path.abspath(__file__)),'curvas.json');CURVAS=__import__('json').load(open(_cv)) if os.path.exists(_cv) and not os.environ.get('SINCURVAS') else {}
def foto(id=None,**k): # coche definido por trazos sobre fotos: zonas (recortes) y líneas (juntas, vivos)
    d=dict(k=(.055,.05,.05),crown=.05,rcrown=.055,fb=(.09,.30),rb=(.05,.2),sill=.185,inset0=dict(head=.020,tail=.010,rev=.010,grille=.028,intake=.032,win=.005,wind=.004,rwin=.004),cover=('head','tail','rev'));d.update(k);d['inset']={**d['inset0'],**k.get('inset',{})};d.update({a:[tuple(q) for q in v] if isinstance(v,list) and isinstance(v[0],list) else v for a,v in CURVAS.get(id,{}).items()});hw=d['w']/2;q=d['roof'];d['roof']=[(q[0][0]-.3,.5)]+q+[(q[-1][0]+.12,.55)];rf=curve(d['roof'])
    C=d['cam'];m=d['mirror'];sol=d.setdefault('solids',[]);mh=d.get('mirrorh',(.09,.063,.058))
    sol.append((lambda x,y,z:rb(x-.35*np.minimum(0,z-m[2]-.02),y-.10*(x-m[0]),z+.35*(x-m[0]+.05)*np.clip((m[2]+.02-z)/.04,0,1),m,mh,.055),0,.006,1));sol.append((lambda x,y,z:rb(x,y-.25*(x-m[0]+.11),z,(m[0]-.11,m[1]-.062,m[2]+.005),(.07,.014,.028),.012),0,.012,1))
    if 'spoiler' in d:
        sp=list(d['spoiler']);sp[0]=float(rf(sp[1]-.09))-.022+sp[0];sol.insert(0,(lambda x,y,z:rb(x,y+sp[3]*(z-sp[1])+.055*(x/.6)**2,z+.10*(x/.6)**2,(0,sp[0],sp[1]),(sp[2],.016,.12),.012),0,.02,1))
    d['relief']=[(C[r[1]],r[0],chaikin(px(r[2],r[3]),2,r[0] in('step','rim')) if r[0]!='crest' or len(r[3])>2 else px(r[2],r[3]),r[4],r[5],r[6] if len(r)>6 else (lambda x,y,z:1.)) for r in d.get('relieves',[])]
    def regions(b):
        R=[]
        def zone(cam,P,lim,mt=''):
            def g(p,n):
                u,v,mm=cam.proj(*p.T);e=cam.o-p;e/=np.linalg.norm(e,axis=1,keepdims=True);a=np.maximum(poly(P,u,v)*mm,(.02-(e*n).sum(1))*.06);a=np.maximum(a,(n[:,1]-d.get('winny',.8))*.08) if mt=='win' else a;return a if lim is None else np.maximum(a,lim(*p.T))
            return g
        if 'mirror' in d['black']:R.append(('gloss',lambda p,n:np.maximum(np.maximum(m[0]-mh[0]-.012-p[:,0],np.abs(p[:,2]-m[2])-.12),m[1]-.05-p[:,1])))
        if 'spoiler' in d['black']:R.append(('gloss',lambda p,n:np.maximum(np.maximum(sp[1]-.105-p[:,2],sp[0]-.05-p[:,1]),p[:,0]-sp[2]-.012)))
        R+=d.get('fzones',[])
        for q in d['zones']:R.append((q[0],zone(C[q[1]],chaikin(px(q[2],q[3]),2,True,q[4] if len(q)>4 and q[4] else .15),q[5] if len(q)>5 else None,q[0])))
        if 'cill' in d:R.append(('trim',lambda p,n:np.maximum(p[:,1]-d['cill'],np.abs(p[:,2])-d['wb']/2+d['arch'])))
        return R
    d['regions']=regions;rr=d.setdefault('ribbons',[])
    for q in d.get('lines',[]):rr.append((q[0],C[q[1]],px(q[2],q[3]),q[4] if len(q)>4 else .0042,q[5] if len(q)>5 else .0006,q[6] if len(q)>6 else len(q[3])>2))
    if d.get('archtrim',0):
        a=np.linspace(-.42,np.pi+.42,64);R=d['arch']+.0085
        for zc in(-d['wb']/2,d['wb']/2):rr.append(('trim','side',[(zc+R*np.cos(t),d['r']+R*np.sin(t)) for t in a],.010,.0012,False))
    return d
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'coches.py')).read())
if __name__=='__main__':
    for n in sys.argv[2:] or CARS:build(CARS[n],os.path.join(sys.argv[1],n+'.bin'),CARS[n].get('paso',.0145))
