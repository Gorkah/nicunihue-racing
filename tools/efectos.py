"""Empaqueta grabaciones reales de derrapes, grava, rodadura, chapa, cristal, muelle y motor eléctrico para src/audio/synth.js.
Uso: python -I tools/efectos.py CARPETA_WAV assets/audio/efx.bin"""
import sys,json,numpy as np,scipy.io.wavfile as wf,scipy.signal as sg
SR=32000;D,OUT=sys.argv[1:3]
def load(n,a,b):
    sr,x=wf.read(f'{D}/{n}.wav',mmap=True);x=np.asarray(x[int(a*sr):int(b*sr)],'f8')/32768;x=x.mean(1) if x.ndim>1 else x;return sg.resample_poly(x,320,441) if sr==44100 else sg.resample(x,int(len(x)*SR/sr))
hp=lambda x,f:sg.sosfiltfilt(sg.butter(3,f,'hp',fs=SR,output='sos'),x)
def level(x,w=.12): # iguala la envolvente para que el bucle no respire
    n=int(w*SR);e=np.sqrt(np.convolve(x*x,np.hanning(n)/np.hanning(n).sum(),'same'))+1e-4;return x/e
def loop(x,f=.25): # funde la cola con el principio
    n=int(f*SR);w=np.sqrt(np.linspace(0,1,n));y=x[:-n].copy();y[:n]=y[:n]*w+x[-n:]*w[::-1];return y
def shot(x,fade=.25):
    p=int(np.argmax(np.abs(x)>.2*np.abs(x).max()));x=x[max(0,p-80):];n=int(fade*SR);x[:40]*=np.linspace(0,1,40);x[-n:]*=np.linspace(1,0,n)**2;return x/np.abs(x).max()
def onsets(n,k,L,gap):
    x=load(n,0,1e4);e=sg.decimate(np.abs(x),64,ftype='fir');e=np.convolve(e,np.ones(20)/20,'same');o=[];d=e*(e>e.max()*.18);i=0
    while i<len(d) and len(o)<k:
        if d[i]>0:a=i*64;o.append(shot(x[max(0,a-600):a+int(L*SR)].copy()));i+=int(gap*SR/64)
        i+=1
    return o
def whine(a,b,lo,hi): # sigue el tono del motor de tracción y lo deja a frecuencia constante
    x=load('tram',a,b);f,t,Z=sg.stft(x,SR,nperseg=4096,noverlap=4096-256);M=np.log(np.abs(Z)+1e-7);M-=sg.medfilt2d(M.astype('f4'),(41,1));k=np.where((f>lo)&(f<hi))[0];C=M[k[0]:k[-1]+1];S=C[:,0].copy();B=[]
    for j in range(1,C.shape[1]):
        P=np.stack([np.roll(S,s)-abs(s)*.25 for s in(-1,0,1)]);B.append(P.argmax(0)-1);S=P.max(0)+C[:,j]
    p=[S.argmax()]
    for q in B[::-1]:p.append(int(np.clip(p[-1]-q[p[-1]],0,len(k)-1)))
    fr=sg.savgol_filter(f[k[0]+np.array(p[::-1])],41,2);F=float(np.median(fr));ph=np.cumsum(np.interp(np.arange(len(x))/SR,t,fr))/SR;y=np.interp(np.arange(int(ph[-1]*SR/F))*F/SR,ph,x)
    y=sg.sosfiltfilt(sg.butter(3,[F*.93,F*1.07],'bp',fs=SR,output='sos'),y);return level(y,.5)[SR//4:-SR//4],F
C={};pcm=[];o=0
def add(k,x,g,f=0):
    global o
    x=np.tanh(x*g*1.1)/1.1;C.setdefault(k,[]).append([o,len(x),round(f,1)]);pcm.append(x);o+=len(x)
for n,a,b in(('skid1',.12,1.75),('skid2',.12,1.8),('skid3',.1,1.75),('skid4',4.75,6.05)):add('skid',loop(level(hp(load(n,a,b),260)),.3),.2)
add('grava',loop(level(hp(load('gravel',1,9),90),.6),.4),.17)
add('rueda',loop(level(hp(load('int80',19,27),35),.5),.6),.2)
for n in('bar1','bar3','bar4'):add('chapa',shot(load(n,0,1.6),.5),.85)
for x in onsets('glass',4,1.3,1.5):add('cristal',x,.7)
for x in onsets('spring',6,1.2,3.):add('muelle',x,.8)
y,F=whine(2,8,500,900);add('zumbido',loop(y,.4),.2,F)
P=(np.clip(np.concatenate(pcm),-1,1)*32767).astype('<i2');h=json.dumps(dict(sr=SR,clips=C),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);open(OUT,'wb').write(len(h).to_bytes(4,'little')+h+P.tobytes());print(round(len(P)*2/1e6,2),'MB',{k:[(round(a[1]/SR,2),a[2]) for a in v] for k,v in C.items()})
