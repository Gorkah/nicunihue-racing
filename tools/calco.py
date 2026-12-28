# Calco sobre foto: cámaras resueltas con tools/calco.html y trazos en píxeles. Solo se guardan números; las fotos (Wikimedia Commons) no se copian.
import numpy as np
class Cam:
    def __init__(s,p,wh,side):
        s.p=np.array(p[:3],float);a,b,c=p[3:6];s.f=p[6];s.wh=wh;s.side=side # side=-1: se ve el costado x<0
        cy,sy,cx,sx,cz,sz=np.cos(a),np.sin(a),np.cos(b),np.sin(b),np.cos(c),np.sin(c)
        s.R=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
        s.o=s.p*[side,1,1] # cámara reflejada a la mitad x>0
    def proj(s,x,y,z): # x>=0 (mitad del modelo) -> píxel y metros por píxel
        q=np.stack([x*s.side-s.p[0],y-s.p[1],z-s.p[2]],-1)@s.R;w=-q[...,2];return s.wh[0]/2+s.f*q[...,0]/w,s.wh[1]/2-s.f*q[...,1]/w,w/s.f
    def ray(s,U):
        U=np.array(U,float);d=np.stack([(U[:,0]-s.wh[0]/2)/s.f,-(U[:,1]-s.wh[1]/2)/s.f,-np.ones(len(U))],1)@s.R.T;d/=np.linalg.norm(d,axis=1,keepdims=True);return s.o,d*[s.side,1,1]
def px(v,P):x,y,w=v;return [(x+a*w/980,y+b*w/980) for a,b in P] # de captura ampliada a píxel de foto
def chaikin(P,n=2,closed=True,k=.2):
    P=np.array(P,float)
    for _ in range(n):
        if closed:Q=np.roll(P,-1,0);P=np.stack([(1-k)*P+k*Q,k*P+(1-k)*Q],1).reshape(-1,2)
        else:A,B=P[:-1],P[1:];P=np.concatenate([P[:1],np.stack([(1-k)*A+k*B,k*A+(1-k)*B],1).reshape(-1,2)[1:-1],P[-1:]])
    return P
