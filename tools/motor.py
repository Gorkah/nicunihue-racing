"""Convierte grabaciones reales en bancos de ciclos de motor para src/audio/synth.js.
Uso: python -I tools/motor.py CARPETA_WAV assets/audio [coche]
Cada banco lleva ciclos completos (2 vueltas) con sus rpm, en carga (1) o retención (0), y petardeos sueltos."""
import sys,json,numpy as np,scipy.io.wavfile as wf,scipy.signal as sg
SR=32000
# tramo: fichero, inicio, fin, mínimo y máximo del orden 2 (Hz = rpm/30), clase forzada o None[, cilindros[, preferencia]]
CARS={
 'focus':dict(max=6600,seg=[('focus',453,474,34,215,None),('focus',478,512.8,34,215,None),('focus',514,600,34,200,None)],pop=[('i30c',t) for t in (25.628,26.546,26.685,27.571,27.675)]+[('i30a',t) for t in (76.602,79.151,79.237,86.777,87.04)],pp=.86),
 'i30n':dict(max=6800,seg=[('i30c',10.6,21.8,34,185,None),('i30a',25,63,34,215,None),('i30a',73,95,34,215,None),('i30b',303,383,34,215,None),('i30b',384.1,387.9,26,42,0)],pop=[('i30c',t) for t in (25.511,25.628,26.546,26.685,27.571,27.675)]+[('i30a',t) for t in (74.817,76.509,76.602,76.734,79.078,79.151,79.237,86.777,87.04,94.841,94.887)],pp=1),
 'abarth':dict(max=6500,half=1,seg=[('ab124rm',5.2,11.2,60,235,None,4,3),('ab124rm',13.1,29,60,235,None,4,3),('ab124rm',34.6,37,60,235,None,4,3),('ab500',8,40,40,235,None,4,1.4),('ab500',110,140,40,235,None,4,1.6),('ab500',141,145.5,24,31,0,4,2),('ab500',146,161,40,190,None,4,1.4),('ab500',167,171.5,40,190,None,4,1.4),('abarth595',8.5,20.5,50,222,1),('abarth595',81.5,92,60,222,1),('abarth695',1.5,8.8,30,150,None),('abarth695',15,20,30,150,None),('abarth124',5,10,60,190,None),('abarth124',12.8,19.8,60,215,None),('abarth695fi',42,54,30,150,None),('abarth695fi',57.5,67,30,150,None),('ab_idle',0,99,24,37,0)],pop=[('abarth695fi',t) for t in (76.864,77.202,77.295,80.326,80.68,81.265,89.36,89.449,89.508)]+[('abarth124',t) for t in (12.321,12.417,12.508,12.603)],pp=1),
 'giulietta':dict(max=6500,half=1,seg=[('giulietta',18,24,30,190,None,4,1.6),('giulietta',28,43,30,190,None,4,1.6),('giulietta',45,72,18,30,0,4,2),('4ca',1,31,55,150,None),('4cc',5,15,60,230,None)],pop=[('4ca',t) for t in (7.863,7.962,8.056,8.104,8.151,8.29,11.469,11.571,11.717,12.564,12.651)],pp=1),
 'i20':dict(max=3900,seg=[('i8',7,31,24,140,None,3),('i8',32,37,24,140,None,3),('i8',38,61,24,34,0,3)],pop=[],pp=1),
 'espace':dict(max=3600,seg=[('laguna',13,28.8,19,150,None,6),('laguna',0,6,19,40,0,6),('z350',160,184.5,28,150,None,6)],pop=[('abarth695fi',t) for t in (76.864,77.295,80.326,81.265,89.449)],pp=.8),
 'a3':dict(max=4700,seg=[('tdi',1,79,36,125,None)],pop=[],pp=1),
}
def load(d,n,t0,t1):
    sr,x=wf.read(f'{d}/{n}.wav',mmap=True);x=np.asarray(x[int(max(0,t0)*sr):int(t1*sr)],'f8')/32768;x=x.mean(1) if x.ndim>1 else x;return sg.resample_poly(x,320,441) if sr==44100 else sg.resample(x,int(len(x)*SR/sr))
def track(x,lo,hi,half,cyl=4):
    D=8;y=sg.decimate(x,D,ftype='fir');fs=SR/D;N=1024;hop=40;f,t,Z=sg.stft(y,fs,nperseg=N,noverlap=N-hop,nfft=4096,boundary=None,padded=False);M=np.log(np.abs(Z)+1e-6);M-=sg.medfilt2d(M.astype('f4'),(61,1));M=np.clip(M,-1,3.5)
    F=np.geomspace(lo,hi,220);df=f[1];S=np.zeros((len(F),M.shape[1]));at=lambda q:M[np.clip((q/df+.5).astype(int),0,len(f)-1)]
    for k,w in {4:((1,1.),(2,.8),(3,.55),(4,.4)),3:((.75,.6),(1.5,1.),(2.25,.8),(3,.7),(3.75,.4),(.5,.3),(1,.3),(2,.3),(2.5,.3)),6:((1.5,1.),(3,.9),(4.5,.6),(6,.4),(.75,.25),(2.25,.25))}[cyl]:S+=w*at(F*k)
    if cyl==4:
      for k,w in ((.75,.5),(1.25,.9 if half else .3),(.5,.3),(1.5,.5),(1.75,.3),(2.5,.4)):S+=w*at(F*k)*(1 if half else .5)
    # Viterbi: la frecuencia no puede saltar
    n=S.shape[1];C=S[:,0].copy();B=np.zeros((len(F),n),int);R=7;pen=np.abs(np.arange(-R,R+1))*.10
    for j in range(1,n):
        P=np.stack([np.concatenate([np.full(max(0,-k),-1e9),C[max(0,k):len(F)+min(0,k)],np.full(max(0,k),-1e9)])[:len(F)]-pen[k+R] for k in range(-R,R+1)]);b=P.argmax(0);C=P.max(0)+S[:,j];B[:,j]=b-R
    p=np.zeros(n,int);p[-1]=C.argmax()
    for j in range(n-1,0,-1):p[j-1]=np.clip(p[j]+B[p[j],j],0,len(F)-1)
    fr=sg.savgol_filter(F[p],15,2);cf=sg.medfilt(S[p,np.arange(n)],21);return t,fr,cf
def marks(x,t,f2): # un corte por ciclo, alineado por correlación con el anterior
    lp=sg.sosfiltfilt(sg.butter(3,[35,900],'bp',fs=SR,output='sos'),x);m=[];i=int(t[0]*SR)+SR//20;end=int(t[-1]*SR)-SR//10
    while i<end:
        T=4*SR/np.interp(i/SR,t,f2);j=int(i+T);m.append(i)
        if j+T*1.3>=len(x):break
        a=lp[i:i+int(T)];r=int(T*.09);b=lp[j-r:j+r+len(a)];c=sg.correlate(b,a,'valid');e=np.sqrt(np.convolve(b*b,np.ones(len(a)),'valid'))+1e-9;i=j-r+int((c/e).argmax())
    return np.array(m)
def build(d,out,car):
    c=CARS[car];runs=[]
    for n,t0,t1,lo,hi,fk,*z in c['seg']:
        cyl,pref=(list(z)+[4,1][len(z):]);x=load(d,n,t0,t1);x=sg.sosfilt(sg.butter(2,38 if cyl==4 else 22,'hp',fs=SR,output='sos'),x);t,f,cf=track(x,lo,hi,c.get('half'),cyl);m=marks(x,t,f);
        if len(m)<4:continue
        T=np.diff(m);rpm=120*SR/T;rf=sg.savgol_filter(rpm,7,1) if len(rpm)>7 else rpm;q=np.interp(m[:-1]/SR,t,cf);sl=np.gradient(np.interp(m[:-1]/SR,t,f))*rf/120;rms=np.array([np.sqrt((x[a:b]**2).mean()) for a,b in zip(m[:-1],m[1:])]);sm=np.exp(sg.medfilt(np.log(rms+1e-6),9 if len(rms)>8 else 3))
        guide=30*np.interp(m[:-1]/SR,t,f);ok=(q>np.median(cf)*.55)&(np.abs(rpm/guide-1)<.07)&(rms<sm*2.2)&(rms>.004);cl=np.where(sl>4,1,np.where(sl<-4,0,-1)) if fk is None else np.full(len(T),fk)
        s=0
        for i in range(1,len(T)+1):
            if i==len(T) or not ok[i] or cl[i]!=cl[s] or not ok[s]:
                if ok[s] and cl[s]>=0 and i-s>=5:runs.append(dict(x=x,m=m[s:i+2],rpm=rf[s:i],g=.13/np.maximum(sm[s:i],.003),q=pref*float(q[s:i].mean()),cl=int(cl[s]),src=n,t=t0+m[s]/SR))
                s=i
    keep=[];pcm=[];cyc=[];o=0;srcs=sorted({r['src'] for r in runs})
    for k in (1,0):
        have=np.zeros(60);used=[0,0]
        for r in sorted((r for r in runs if r['cl']==k),key=lambda r:-(r['q']*min(1,len(r['m'])/14))):
            b=(r['rpm']/150).astype(int).clip(0,59);new=(have[b]<7).mean()
            lo=int(r['rpm'].mean()<1300)
            if new<.3 or used[lo]>(9 if new<.8 else 14,3.5)[lo]*SR:continue
            np.add.at(have,b,1);keep.append(r);used[lo]+=r['m'][-1]-r['m'][0]
    for r in keep:
        a=r['m'][0]-200;b=min(len(r['x']),r['m'][-1]+int(.4*(r['m'][-1]-r['m'][-2]))+200);y=r['x'][a:b].copy();n=len(r['rpm']);G=np.interp(np.arange(a,b),r['m'][:n],r['g']);y=np.tanh(y*G*1.6)/1.6;pcm.append(y)
        for i in range(n):cyc.append([o+int(r['m'][i]-a),int(r['m'][i+1]-r['m'][i]),round(float(r['rpm'][i])),r['cl'],1 if i==n-1 else 0,srcs.index(r['src'])])
        o+=len(y)
    pops=[]
    for n,t in c['pop']:
        x=load(d,n,t-.02,t+.2);x=sg.sosfilt(sg.butter(2,60,'hp',fs=SR,output='sos'),x);e=np.abs(x);p=int(e[int(.01*SR):int(.04*SR)].argmax())+int(.01*SR);y=x[max(0,p-int(.004*SR)):p+int(.15*SR)];w=np.exp(-np.arange(len(y))/SR/.042);w[:60]*=np.linspace(0,1,60);w[-300:]*=np.linspace(1,0,300);y=y*w;y/=np.abs(y).max()+1e-9;pops.append([o,len(y)]);pcm.append(y*.9);o+=len(y)
    P=(np.clip(np.concatenate(pcm),-1,1)*32767).astype('<i2');h=json.dumps(dict(sr=SR,max=c['max'],pp=c['pp'],cycles=cyc,pops=pops),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4)
    open(f'{out}/{car}.bin','wb').write(len(h).to_bytes(4,'little')+h+P.tobytes())
    A=np.array(cyc);print(car,round(len(P)*2/1e6,2),'MB',{k:(int((A[:,3]==k).sum()),A[A[:,3]==k,2].min(),A[A[:,3]==k,2].max(),sorted({r['src'] for r in keep if r['cl']==k})) for k in (1,0) if (A[:,3]==k).any()},'pops',len(pops))
    for k in (1,0):print('  ',k,' '.join(f"{b*500}:{int(((A[:,3]==k)&(A[:,2]//500==b)).sum())}" for b in range(1,14)))
if __name__=='__main__':
    for car in sys.argv[3:] or CARS:build(sys.argv[1],sys.argv[2],car)
