import json,struct,sys,numpy as np
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);d=b[28+n:]
    def acc(i):
        a=j['accessors'][i]
        if 'bufferView' not in a:return np.zeros((a['count'],NC[a['type']]))
        v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);c=NC[a['type']];t=np.dtype(CT[a['componentType']]);s=v.get('byteStride',0)
        if s and s!=c*t.itemsize:
            raw=np.frombuffer(d,'u1',a['count']*s-(s-c*t.itemsize),o);idx=(np.arange(a['count'])[:,None]*s+np.arange(c*t.itemsize)).ravel();r=raw[idx].view(t).reshape(-1,c)
        else:r=np.frombuffer(d,t,a['count']*c,o).reshape(-1,c)
        r=r.astype(float) if t.kind=='f' or a.get('normalized') else r
        if a.get('normalized'):r=r/np.iinfo(t).max
        return r
    out=[]
    def mat(n):
        if 'matrix' in n:return np.array(n['matrix'],float).reshape(4,4).T
        x,y,z,w=n.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
        M=np.eye(4);M[:3,:3]=R*np.array(n.get('scale',[1,1,1]));M[:3,3]=n.get('translation',[0,0,0]);return M
    def walk(i,M,path):
        n=j['nodes'][i];M=M@mat(n);path=path+'/'+n.get('name','')
        if 'mesh' in n:
            for q in j['meshes'][n['mesh']]['primitives']:
                a=q['attributes'];P=acc(a['POSITION'])@M[:3,:3].T+M[:3,3];N=acc(a['NORMAL'])@np.linalg.inv(M[:3,:3]) if 'NORMAL' in a else None;I=acc(q['indices']).ravel().astype(int) if 'indices' in q else np.arange(len(P))
                if np.linalg.det(M[:3,:3])<0:I=I.reshape(-1,3)[:,::-1].ravel()
                out.append(dict(name=n.get('name',''),path=path,mat=q.get('material'),P=P,N=N,I=I,UV=acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None))
        for c in n.get('children',[]):walk(c,M,path)
    for r in j['scenes'][j.get('scene',0)]['nodes']:walk(r,np.eye(4),'')
    return j,out
if __name__=='__main__':
    j,o=load(sys.argv[1]);print([ (i,m.get('name')) for i,m in enumerate(j.get('materials',[]))])
    for m in o:print(m['name'][:44],m['mat'],len(m['P']),len(m['I'])//3,m['P'].min(0).round(2),m['P'].max(0).round(2))
