import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import load
from carbin import write
src,kind,out=sys.argv[1:4];j,ms=load(src);parts=[]
if kind=='abarth':
    M=[m.get('name') for m in j['materials']]
    for m in ms:
        n=m['name']
        if 'Pneumatico' in n or 'Disco' in n or 'Pinza' in n or 'Seats' in n:continue
        P=m['P']*[-.01,.01,-.01]-[0,0,.0985];N=m['N']*[-1,1,-1];I=m['I'];mat=n if n.startswith('595_') else M[m['mat']]
        if 'Cerchio' in n:
            if '.001' in n or '001' in n:continue
            t=I.reshape(-1,3);t=t[(P[t][:,:,0].mean(1)>0)&(P[t][:,:,2].mean(1)<0)];P=P.copy();c=(P[np.unique(t)].min(0)+P[np.unique(t)].max(0))/2;P-=[.7075,.306,-1.1545];parts.append(dict(group='wheel',mat=mat,P=P,N=N,I=t.ravel()));continue
        parts.append(dict(mat=('mirror_' if 'Specchietti' in n else '')+mat,P=P,N=N,I=I))
else:
    M=['w_rim','w_tyre','paint','black','chrome','glass','trim','gloss','red']+['logo%d'%i for i in range(9,16)]
    names=[m.get('name') for m in j['materials']];print(list(enumerate(names)))
    for m in ms:
        P=m['P'];N=m['N'];P=np.stack([-P[:,2]*.00215,P[:,1]*.00215,(P[:,0]-45)*.00215],1);N=np.stack([-N[:,2],N[:,1],N[:,0]],1) if N is not None else None;I=m['I'];mat=M[m['mat']];g='body'
        if 'tocak' in m['name'] or 'felna' in m['name']:
            if P[:,0].mean()<0 or P[:,2].mean()>0:continue
            P=P-[.777,.334,-1.317];g='wheel'
        t=I.reshape(-1,3);f=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]])
        if g=='body' and mat in('paint','glass','gloss','trim'): # paneles simétricos con la cara del revés
            c=P[t].mean(1);o=np.stack([c[:,0],c[:,1]-.6,c[:,2]-np.clip(c[:,2],-1.2,1.2)*.85],1)
            if (f*o).sum()<0:I=t[:,::-1].ravel();f=-f
            N=None if (f*(N[t[:,0]])).sum()<0 and False else (N if (f*N[t[:,0]]).sum()>0 else -N)
        elif (f*N[t[:,0]]).sum()<0:I=t[:,::-1].ravel()
        parts.append(dict(group=g,mat=mat,P=P,N=N,I=I))
# pespunte: faldón tangente bajo el panel vecino para que no se vea el fondo por las grietas de la malla
def skirt(ps,w=.0028,sink=.0005,near=.0022):
    from scipy.spatial import cKDTree
    P=np.concatenate([p['P'] for p in ps]);N=np.concatenate([p['N'] for p in ps]);k=0;I=[]
    for p in ps:I.append(np.asarray(p['I']).reshape(-1,3)+k);k+=len(p['P'])
    T=np.concatenate(I);_,a,b=np.unique(np.round(P*20000).astype(int),axis=0,return_index=True,return_inverse=True);t=b.ravel()[T];e=np.concatenate([np.stack([t[:,i],t[:,(i+1)%3]],1) for i in range(3)]);f=np.concatenate([np.stack([T[:,i],T[:,(i+1)%3]],1) for i in range(3)])
    n=len(a);key=e[:,0]*n+e[:,1];rev=e[:,1]*n+e[:,0];bd=~np.isin(key,rev)&(e[:,0]!=e[:,1]);f=f[bd];A,B=P[f[:,0]],P[f[:,1]];n0=N[f].mean(1);d=np.cross(B-A,n0);d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-9)
    # solo donde hay otro borde pegado: las juntas de verdad quedan abiertas
    S=np.concatenate([A+(B-A)*q for q in(0,.25,.5,.75)]);own=np.tile(np.arange(len(A)),4);tr=cKDTree(S);M=(A+B)/2;ok=np.array([any(own[j]!=i and abs(np.dot(S[j]-M[i],d[i]))<near and np.dot(S[j]-M[i],d[i])>-near and np.linalg.norm(np.cross(S[j]-M[i],d[i]))>-1 for j in tr.query_ball_point(M[i],near*1.6)) for i in range(len(M))])
    A,B,d,f=A[ok],B[ok],d[ok],f[ok];Na,Nb=N[f[:,0]],N[f[:,1]];Q=np.concatenate([A-Na*sink*.4,B-Nb*sink*.4,A+d*w-Na*sink,B+d*w-Nb*sink]);M=np.concatenate([Na,Nb,Na,Nb]);m=len(A);j=np.arange(m);J=np.concatenate([np.stack([j,j+2*m,j+m],1),np.stack([j+m,j+2*m,j+3*m],1)])
    g=np.cross(Q[J[:,1]]-Q[J[:,0]],Q[J[:,2]]-Q[J[:,0]]);r=(g*M[J[:,0]]).sum(1)<0;J[r]=J[r][:,::-1];print('faldón',m,'de',len(bd),'bordes',int(bd.sum()));return dict(mat=ps[0]['mat'],P=Q,N=M,I=J.ravel())
# juntas de verdad: la malla las trae como ranuras de milímetros que a distancia salen a puntos; van con cinta oscura continua
def juntas(ps,lo=.0015,hi=.0085):
    from scipy.spatial import cKDTree
    P=np.concatenate([p['P'] for p in ps]);N=np.concatenate([p['N'] for p in ps]);k=0;I=[]
    for p in ps:I.append(np.asarray(p['I']).reshape(-1,3)+k);k+=len(p['P'])
    T=np.concatenate(I);_,a,b=np.unique(np.round(P*20000).astype(int),axis=0,return_index=True,return_inverse=True);t=b.ravel()[T];c=lambda M:np.concatenate([M[:,[0,1]],M[:,[1,2]],M[:,[2,0]]]);e,f=c(t),c(T);n=len(a);bd=~np.isin(e[:,0]*n+e[:,1],e[:,1]*n+e[:,0])&(e[:,0]!=e[:,1]);f=f[bd]
    A,B=P[f[:,0]],P[f[:,1]];L=np.linalg.norm(B-A,axis=1);k=L>1e-4;A,B,f,L=A[k],B[k],f[k],L[k];n0=N[f].mean(1);d=np.cross(B-A,n0);d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-9);u=(B-A)/L[:,None];M=(A+B)/2;S=np.concatenate([A+(B-A)*q for q in np.linspace(0,1,6)]);tr=cKDTree(S);G=np.zeros(len(A))
    for i,J in enumerate(tr.query_ball_point(M,hi*1.4)):
        q=S[J]-M[i];o=q@d[i];ok=(np.abs(q@u[i])<L[i]/2+.002)&(np.abs(q@n0[i])<.004)&(o>1e-5);o=o[ok]
        if len(o) and lo<o.min()<hi:G[i]=o.min()
    k=G>0;i=np.where(k)[0];pr=cKDTree(np.concatenate([A[i],B[i]])).query_pairs(.004,output_type='ndarray');from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    m=len(i);pr=np.concatenate([pr%max(m,1),np.stack([np.arange(m)]*2,1)]);_,lab=connected_components(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(m,m)),directed=False);k[i[np.bincount(lab,L[i])[lab]<.30]]=False # fuera los trocitos sueltos
    A,B,d,f,G=A[k],B[k],d[k],f[k],G[k][:,None];Na,Nb=N[f[:,0]],N[f[:,1]];h=.0006;Q=np.concatenate([A-d*.0006+Na*h,B-d*.0006+Nb*h,A+d*(np.maximum(G,.003)+.0006)+Na*h,B+d*(np.maximum(G,.003)+.0006)+Nb*h]);m=len(A);j=np.arange(m);J=np.concatenate([np.stack([j,j+2*m,j+m],1),np.stack([j+m,j+2*m,j+3*m],1)]);print('juntas',m,L[k].sum().round(2),'m');return dict(mat='gap',P=Q,N=np.concatenate([Na,Nb,Na,Nb]),I=J.ravel())
# normales nuevas para el Abarth: las de origen saltan de un parche a otro y rompen los reflejos
def suaviza(p,cr=38,it=6):
    from scipy.sparse import coo_matrix
    P=p['P'];t=p['I'].reshape(-1,3);N0=p['N']/np.linalg.norm(p['N'],axis=1,keepdims=True);F=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]]);A=np.linalg.norm(F,axis=1);g=A>1e-10;t,F,A=t[g],F[g],A[g];U=F/A[:,None];sg=np.where((U*N0[t].mean(1)).sum(1)<0,-1,1)[:,None];U=U*sg
    _,b=np.unique(np.round(P*20000).astype(int),axis=0,return_inverse=True);b=b.ravel()[t].ravel();fi=np.repeat(np.arange(len(t)),3);o=np.argsort(b,kind='stable');st=np.r_[0,np.where(np.diff(b[o]))[0]+1,len(o)];C=np.zeros((len(b),3));gid=np.zeros(len(b),int);q=0;cc=np.cos(np.radians(cr))
    for x,y in zip(st[:-1],st[1:]): # corros de caras por vértice, separados en las aristas vivas
        c=o[x:y];f=fi[c];K=U[f]@U[f].T>cc;left=np.ones(len(c),bool)
        while left.any():
            s=np.zeros(len(c),bool);s[np.argmax(left)]=True
            while True:
                z=(K[s].any(0)&left)|s
                if (z==s).all():break
                s=z
            C[c[s]]=(U[f[s]]*A[f[s]][:,None]).sum(0);gid[c[s]]=q;q+=1;left&=~s
    V=np.zeros((q,3));V[gid]=C;V/=np.maximum(np.linalg.norm(V,axis=1,keepdims=True),1e-12);X=np.zeros((q,3));X[gid]=P[t.ravel()];J=gid.reshape(-1,3);e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0);l=np.linalg.norm(X[e[:,0]]-X[e[:,1]],axis=1)
    for _ in range(it):
        w=np.exp(-(l/.03)**2)*np.clip(((V[e[:,0]]*V[e[:,1]]).sum(1)-.94)/.05,0,1);M=coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(q,q)).tocsr();s=np.asarray(M.sum(1));V=V+M@V/np.maximum(s,1e-9)*(s>1e-9);V/=np.maximum(np.linalg.norm(V,axis=1,keepdims=True),1e-12)
    O=np.zeros((q,3));np.add.at(O,gid,N0[t.ravel()]);O/=np.maximum(np.linalg.norm(O,axis=1,keepdims=True),1e-9);k=(V*O).sum(1)<.7;V[k]=O[k]
    print('normales',p['mat'],len(P),'->',q);p.update(P=X,N=V,I=J.ravel())
if kind=='abarth':
    for p in parts:
        if p['mat'] in('595_shell','595_bumper','Car_Paint') and p.get('group')!='wheel':suaviza(p)
else:
    q=[p for p in parts if p['mat']=='paint' and p.get('group','body')=='body'];parts+=[skirt(q,near=.0015),juntas(q)]
write(out,parts)
