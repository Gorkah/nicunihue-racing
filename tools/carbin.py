# Formato de coche: JSON + posiciones int16 (1/8000 m) + normales octaédricas int16 + índices u32, por material
import json,struct,numpy as np
def normals(P,I):
    N=np.zeros_like(P);t=I.reshape(-1,3);f=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]])
    for k in range(3):np.add.at(N,t[:,k],f)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def weld(P,N,I):
    q=np.concatenate([np.round(P*8000),np.round(N*20)],1).astype(np.int64);_,a,b=np.unique(q,axis=0,return_index=True,return_inverse=True);J=b.ravel()[I].reshape(-1,3);J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    M=np.zeros((len(a),3));np.add.at(M,b.ravel(),N);l=np.linalg.norm(M,axis=1,keepdims=True);return P[a],np.where(l>1e-6,M/np.maximum(l,1e-6),N[a]),J.ravel()
def octa(N):
    n=N/np.maximum(np.abs(N).sum(1,keepdims=True),1e-12);s=np.where(n[:,:2]>=0,1,-1);return np.round(np.where(n[:,2:]<0,(1-np.abs(n[:,1::-1]))*s,n[:,:2])*32767).astype('<i2')
def write(path,parts,meta={}):
    head=[];blob=b''
    g={}
    for p in parts:g.setdefault((p.get('group','body'),p['mat']),[]).append(p)
    for (gr,m),ps in g.items():
        P=[];N=[];I=[];k=0
        for p in ps:
            n=p['N'] if p.get('N') is not None else normals(p['P'],p['I']);n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9);P.append(p['P']);N.append(n);I.append(p['I']+k);k+=len(p['P'])
        P,N,I=weld(np.concatenate(P),np.concatenate(N),np.concatenate(I).astype(int));u=len(P)>65535
        head.append(dict(group=gr,mat=m,v=len(P),i=len(I),u32=bool(u)))
        pb=np.round(P*8000).clip(-32767,32767).astype('<i2');pb=np.pad(pb,((0,0),(0,1)));nb=octa(N);ib=I.astype('<u4' if u else '<u2').tobytes();ib+=b'\0'*(-len(ib)%4);blob+=pb.tobytes()+nb.tobytes()+ib
    h=json.dumps(dict(oct=1,parts=head,**meta),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);open(path,'wb').write(struct.pack('<I',len(h))+h+blob)
    print(path.split('/')[-1],round((len(blob)+len(h))/1e6,2),'MB',sum(p['i'] for p in head)//3,'tris',{(p['group'][0]+':'+p['mat']):p['i']//3 for p in head})
