# Ajuste conjunto de las cámaras de las fotos de un coche (haz de rayos) con puntos comunes, simétricos y medidas oficiales.
import sys,os,json,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scipy.optimize import least_squares
from calco import Cam,px
def solve(cams,pts,track,wb,r,hub=.03,tw=.235,show=True):
    # cams: {k:(p0,wh,side)}; pts: [(nombre,{k:px_cerca},{k:px_lejos},fijo o None,sigma)]; fijo=(x,y,z) con None libre; ancho=('w',x)
    K=list(cams);n=len(K);P=[np.array([.8,.6,0.]) if p[3] is None else np.array([.5 if v is None else v for v in p[3]],float) for p in pts]
    x0=np.concatenate([np.array(cams[k][0][:7])*[1,1,1,1,1,1,1e-3] for k in K]+P)
    def res(v,full=False):
        C={k:Cam(np.r_[v[i*7:i*7+6],v[i*7+6]*1e3],cams[k][1],cams[k][2]) for i,k in enumerate(K)};e=[];info=[]
        for i,p in enumerate(pts):
            X=v[n*7+3*i:n*7+3*i+3]
            for k,u in p[1].items():a=C[k].proj(*X);d=np.array([a[0]-u[0],a[1]-u[1]]);e+=list(d/3);info.append((p[0],k,d.round(0)))
            for k,u in p[2].items():a=C[k].proj(-X[0],X[1],X[2]);d=np.array([a[0]-u[0],a[1]-u[1]]);e+=list(d/3);info.append((p[0],k+'*',d.round(0)))
            f=p[3];s=p[4] if len(p)>4 else .006
            for q in range(3):e.append((X[q]-(P[i][q] if f is None or f[q] is None else f[q]))/(2. if f is None or f[q] is None else s))
        return info if full else np.array(e)
    # arranque con varias profundidades
    best=min((least_squares(res,x0*np.r_[np.tile([s,1,s,1,1,1,s],n),np.ones(3*len(pts))],loss='soft_l1',x_scale='jac',max_nfev=400) for s in(.8,1,1.3)),key=lambda r:r.cost);v=best.x
    out={k:[round(float(q),5) for q in np.r_[v[i*7:i*7+6],v[i*7+6]*1e3]] for i,k in enumerate(K)}
    if show:
        print('coste',round(best.cost,1));[print(k,out[k],'dist',np.hypot(*np.array(out[k])[[0,2]]).round(1)) for k in K];print(' '.join(f"{a}/{b}:{int(d[0])},{int(d[1])}" for a,b,d in res(v,True)))
        for i,p in enumerate(pts):print(f"{p[0]:14s}",v[n*7+3*i:n*7+3*i+3].round(3))
    return out,[(p[0],v[n*7+3*i:n*7+3*i+3].tolist()) for i,p in enumerate(pts)]
