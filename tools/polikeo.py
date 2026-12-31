"""Esculpe a Polikeo a partir de la figura de Pico (tools/pico.py): otra cara, barba, pelo, camisa de manga corta y brazos al aire → assets/polikeo.bin
Uso:  python tools/polikeo.py"""
import json,struct
from pathlib import Path
src=(Path(__file__).parent/'pico.py').read_text().split("if __name__=='__main__':")[0]
def cambia(a,b,n=1):
    global src
    assert src.count(a)>=1,a[:70]
    src=src.replace(a,b) if n==0 else src.replace(a,b,n)
# cara algo más ovalada: menos hueco en la mejilla, mandíbula más suave, ojos más abiertos y labios más llenos
cambia("d=smax(d,-ell(p,(.0895,-.0560,.0520),(.0250,.0380,.0480)),.034)","d=smax(d,-ell(p,(.0930,-.0560,.0520),(.0250,.0380,.0480)),.036)")
cambia("(.0440,-.061,-.008),(.0175,-.1040,.0630),.0092,.0112),.026)","(.0430,-.062,-.006),(.0165,-.1060,.0620),.0092,.0112),.030)")
cambia("h1,h2,w=.0058,.0043,.0150","h1,h2,w=.0066,.0047,.0152")
cambia("(.0150,.0052,.0085));L=smin(L,ell(p,(0,YM-.0064,.0852),(.0175,.0074,.0098)),.0025)","(.0145,.0054,.0084));L=smin(L,ell(p,(0,YM-.0062,.0850),(.0168,.0074,.0096)),.0025)")
cambia("e=cone(p,(0,.0110,.0838),(0,-.0265,.1030),.0056,.0070)","e=cone(p,(0,.0110,.0832),(0,-.0265,.1015),.0060,.0076)")
# pecho bajo el cuello abierto de la camisa
cambia("return smin(d,c,.009)","c=smin(c,ell(p,(0,-.345,-.020),(.150,.165,.088)),.05);return smin(d,c,.009)")
cambia("SKIN=V(.830,.638,.530)","SKIN=V(.800,.600,.485)")
cambia('(.03,-.14,-.06),(.16,-.235,-.045),.035,.03)','(.03,-.14,-.06),(.150,-.270,-.045),.034,.028)')
# barba corta y cerrada, de patilla a patilla, unida al bigote
cambia("def piel_cara(v):","""def barba(p):
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2];alto=np.interp(x,[0,.012,.022,.032,.044,.056,.064,.075],[-.0905,-.0900,-.0720,-.0700,-.0650,-.0490,-.0230,.010]);m=smooth(.004,-.005,y-alto)*smooth(-.122,-.108,y+.10*np.minimum(0,z-.03))*smooth(-.022,-.006,z)
    u=np.clip(x/.0250,0,1);bg=smooth(.0050,.0018,np.abs(y-(YM+.0158-.0062*u**2)))*smooth(.029,.024,x)*(z>.055)*(.55+.45*smooth(.0004,.004,x));co=smooth(.0050,.0015,np.abs(x-.0262))*smooth(YM+.010,YM+.004,y)*smooth(-.100,-.090,y)*(z>.05);so=smooth(.0055,.002,x)*smooth(.0065,.003,np.abs(y-(YM-.0215)))*(z>.06)
    labio=smooth(.0215,.018,x)*smooth(.0105,.008,np.abs(y-YM));return np.clip(np.maximum.reduce([m,bg,co,so]),0,1)*(1-labio)
def piel_cara(v):""")
cambia("b=smooth(-.045,-.075,y)","b=0*smooth(-.045,-.075,y)")
i=src.index("u=np.clip((x-.0015)/.0225,0,1);mb=");j=src.index("    # cejas, por debajo de los pelos");src=src[:i]+"mix(.95*barba(p)*(.86+.14*rn),(.120,.096,.086))\n"+src[j:]
cambia("mix(.90*cb*(.88+.12*rn),(.12,.088,.075))","mix(.94*cb*(.88+.12*rn),(.085,.062,.054))")
cambia("(.0052*(1-.62*smooth(.45,1,u)))","(.0050*(1-.60*smooth(.50,1,u)))")
cambia("mix(.85*smooth(.0014,-.0004,li)*(z>.07),(.72,.43,.39))","mix(.72*smooth(.0034,.0012,li)*(z>.07),(.68,.385,.35))")
# cejas con más arco; el bigote y la perilla los pone la barba
cambia("mix(.97*nacimiento(v)*(.80+.20*rn)","mix(.985*nacimiento(v)**.8*(.92+.08*rn)")
cambia("for _ in range(250):","for _ in range(330):")
cambia("g=.0050*(1-.62*smooth(.45,1,u))","g=.0048*(1-.60*smooth(.50,1,u))")
cambia("for _ in range(150): # bigote fino","for _ in range(0):")
cambia("for _ in range(34):x=","for _ in range(0):x=");cambia("for _ in range(120):x=","for _ in range(0):x=")
# pelo: flequillo texturizado hacia delante, sin raya, y laterales degradados
cambia("RAYA=.036","RAYA=-.004")
cambia("return f/(norm(f)+1e-6)*(1-.3*k)+V(s*.62*k,0,.35*k)","return f/(norm(f)+1e-6)*(1-.3*k)+V(s*.10*k,0,.75*k)")
cambia("V(s*(.30+.42*ab)+R.normal(0,.14),0,.90-.20*ab)","V(s*(.02+.10*ab)+R.normal(0,.20),0,.95)")
cambia("((33,.036,.40),(36,.042,.44),(39,.048,.46),(43,.056,.52),(48,.074,.66),(54,.096,.84),(60,.112,.96),(66,.118,1.02))","((33,.024,.30),(36,.032,.36),(39,.040,.42),(43,.050,.50),(48,.060,.62),(54,.070,.74),(60,.078,.84),(66,.080,.90))")
cambia("crece(d,R.uniform(.050,.068)+.022*k,fluye(p)+V(R.normal(0,.22),0,R.normal(0,.22)),.34+.30*k,.60,.0088,cap,9,.24,1.05+.035*capa,.45,1.,1.34,7,.0062)","crece(d,R.uniform(.030,.042)+.016*k,fluye(p)+V(R.normal(0,.30),0,R.normal(0,.30)),.16+.20*k,.80,.0088,cap,9,.26,1.035+.030*capa,.45,1.,1.15+.05*k,7,.0062)")
cambia("sb*R.uniform(.8,1.12),1.00+.20*ab,.0082,.002+.0035*fila,12,.30,1.045+.016*fila,.45,1.,1.33+.028*fila,8,.0060)","sb*.62*R.uniform(.7,1.2),1.25,.0082,.002+.0024*fila,12,.32,1.035+.010*fila,.45,1.,1.17+.014*fila,8,.0060)")
i=src.index("    for a,el,l in((27,43,.056)");j=src.index("    # laterales cortos y pegados")
src=src[:i]+"""    for a,el,l in((-36,36,.040),(-29,37,.046),(-22,38,.054),(-15,38,.062),(-9,38,.070),(-3,38,.074),(3,38,.078),(9,38,.070),(15,38,.064),(22,38,.054),(29,37,.046),(36,36,.040),(-12,43,.074),(-1,44,.084),(6,43,.080),(13,43,.070)):
        crece(direc(a+R.uniform(-2,2),el+R.uniform(-2,3)),l*R.uniform(.86,1.10),V(np.sign(a+.1)*-.10+R.normal(0,.12),0,.9),.38,1.40,.0070,.005,13,.26,1.045,.5,1.,1.17,6,.0042)
"""+src[j:]
cambia("crece(d,R.uniform(.018,.026)+.026*at-.004*(1-at)","crece(d,R.uniform(.010,.015)+.012*at")
i=src.index("    for _ in range(64): # nuca larga");j=src.index("    return M\ndef malla_tiras");src=src[:i]+src[j:]
# brazo entero: el de Pico empezaba en el codo
cambia("[-.30,-.22,-.15,-.06,-.02,.02],[.044,.0475,.0445,.0335,.0285,.028]","[-.56,-.46,-.38,-.30,-.265,-.22,-.15,-.06,-.02,.02],[.056,.0545,.0510,.0445,.0430,.0465,.0440,.0335,.0285,.028]")
cambia("d=smax(d,-L-.31,.01)","d=smax(d,-L-.50,.01)")
cambia("**{'codo'+k:1-h,","**{'brazo'+k:(1-h)*smooth(-.235,-.315,L),'codo'+k:(1-h)*(1-smooth(-.235,-.315,L)),")
cambia('fo=.0075*st','fo=.0030*st')
g={'__name__':'pico','__file__':'pico.py'};exec(compile(src,'polikeo<pico.py>','exec'),g);globals().update({k:v for k,v in g.items() if not k.startswith('__')})
# --- camisa blanca suelta, abierta arriba
def camisa(P,todo=True):
    p=mir(P);x,y,z=p.T;zs=P[:,2];d=ell(p,(0,1.39,-.012),(.205,.215,.132));d=smin(d,ell(p,(.085,1.42,.022),(.092,.085,.086)),.06);d=smin(d,ell(p,(0,1.10,-.002),(.205,.34,.140)),.08);d=smin(d,cone(p,(0,1.545,-.030),(.166,1.523,-.018),.058,.050),.05)
    d=smax(d,-(y-(.915+.030*smooth(.05,.19,x))),.006);d=smax(d,-np.maximum(ell(p,(0,.90,-.002),(.196,.34,.131)),y-.99),.004)
    # manga corta y ancha
    q=p-SH;L=q@DA;rad=norm(q-L[:,None]*DA);T=-(q@V(DA[1],-DA[0],0));R=np.interp(L,[-.05,0,.08,.16,.235],[.044,.054,.066,.075,.082]);f=.0030*np.sin(L*70+2.1*np.sin(np.arctan2(q[:,2],T)*2))*smooth(.02,.12,L)
    m=smax(rad-R-f,L-.232,.004);m=smax(m,-L-.05,.02);m=smax(m,-np.maximum(rad-R-f+.0105,-(L-.135)),.003);d=smin(d,m,.032)
    # pliegues: caen del hombro y del pecho
    d=d+.0036*np.sin(P[:,0]*42+1.6*np.sin(y*13+zs*9)+1.)*smooth(1.42,1.20,y)*smooth(.90,1.0,y)+.0030*np.sin((y*.7+x*1.2)*62+z*22+np.sin(P[:,0]*30))*np.exp(-((x-.15)/.06)**2-((y-1.40)/.10)**2)+.0014*np.sin(P[:,0]*31+y*47)*np.sin(y*29-zs*33)
    # tapeta y bolsillo en su izquierda
    d=np.where((zs>.02)&(x<.03),d-.0022*smooth(.0165,.0145,np.abs(P[:,0]-.002)),d);bo=np.maximum(np.abs(P[:,0]-.092)-.050,np.abs(y-1.335)-.058);d=np.where(zs>.02,d-.0020*smooth(.001,-.001,bo)-.0010*smooth(.001,-.001,np.maximum(np.abs(P[:,0]-.092)-.050,np.abs(y-1.383)-.010)),d)
    if not todo:return d
    # escote en pico y hueco del cuello
    w=np.maximum(0,y-1.462)*.52;d=smax(d,-np.maximum(np.maximum(x-w,-(zs-.005)),-(y-1.462)),.004);d=smax(d,-ell(p,(0,1.665,-.022),(.064,.110,.072)),.006)
    return d
# cuello: delante, dos picos que siguen la camisa; a los lados y detrás, doblado sobre la tirilla
def cuello(P):
    p=mir(P);x,y,z=p.T;zs=P[:,2];a=np.degrees(np.arctan2(x,z+.028));A=[0,14,24,40,70,110,180];LO=[1.63,1.552,1.492,1.512,1.540,1.556,1.560]
    low=np.interp(a,A,LO);pen=np.interp(a,A,np.gradient(LO,A));r=np.hypot(x,(z+.028)*1.02);k=np.sqrt(1+(pen*57.3/np.maximum(r,.05))**2)
    rc=np.interp(y,[1.49,1.54,1.58,1.60,1.632],[.142,.108,.084,.077,.072])*np.interp(a,[0,40,90,180],[1.0,1.0,1.04,1.02]);top=np.interp(a,[0,20,60,180],[1.580,1.592,1.618,1.632])
    ct=np.interp(top,[1.58,1.60,1.632],[.084,.077,.072])*np.interp(a,[0,40,90,180],[1.0,1.0,1.04,1.02]);b=camisa(P,False)-.0065;c=(r-ct-.006-(top-y)*.80)*.78;w=smooth(38,66,a);s=b*(1-w)+np.minimum(b,c)*0+c*w
    m=smax(np.abs(s)-.0042,(low-y)/k,.0022);m=smax(m,y-top-.004,.0025);m=smax(m,np.where(zs>-.01,-(x-(y-1.455)*.47)*.9,-1.),.0022);m=smax(m,r-np.interp(a,[0,28,42,70,180],[.150,.150,.134,.150,.150]),.002)
    t=smax(np.abs(r-rc)-.0042,1.54-y,.002);t=smax(t,y-top,.003);t=smax(t,(9-a)*.0016,.002);return smin(m,t,.005)
g['sudadera']=camisa;sudadera=camisa
# la manga sigue al brazo; el costado y el pecho se quedan con el tronco aunque el brazo se abra
def pes_torso(v):
    p=mir(v);x,y,z=p.T;s=v[:,0]>0;q=p-SH;L=q@DA;rad=norm(q-L[:,None]*DA);dm=np.maximum(rad-np.interp(L,[-.05,0,.08,.16,.235],[.044,.054,.066,.075,.082]),np.maximum(L-.24,-L-.05))
    dt=smin(ell(p,(0,1.39,-.012),(.205,.215,.132)),ell(p,(0,1.10,-.002),(.205,.34,.140)),.08);ar=smooth(-.012,.040,dt-np.maximum(dm,0))*smooth(-.03,.075,L);t=1-ar;h=smooth(1.12,.98,y);c=smooth(1.18,1.36,y);n=.35*smooth(1.58,1.64,y)
    return pesos(len(v),cadera=t*h*(1-c),tronco=t*(1-h)*(1-c),pecho=t*c*(1-n),cuello=t*c*n,brazoI=ar*s,brazoD=ar*~s)
g['pes_torso']=pes_torso
META.update(piel=.42,ropa=.30)
if __name__=='__main__':
    R=np.random.default_rng(31);f=cabeza
    v,t,n=mesh(f,HC+V(-.125,-.36,-.13),HC+V(.125,.13,.13),.0018);p=v-HC;hide=(pelo(v)<-.0035)|(camisa(v)<-.006)|(v[:,1]<HC[1]-.345);t=t[~hide[t].all(1)];u=np.unique(t);mp=np.zeros(len(v),int);mp[u]=np.arange(len(u));v,n,t=v[u],n[u],mp[t]
    occ=.35+.65*ao(lambda q:np.minimum(cabeza(q,False),np.minimum(pelo(q),camisa(q))),v,n,.035);add('piel',(v,t,n),piel_cara(v),pesos_cabeza(v),None,occ)
    # pelos de la barba, sembrados sobre la malla de la piel
    q=v-HC;m=barba(q)*(n[:,1]>-.93);k=R.choice(len(v),2300,replace=False,p=(m*m*(1+2.5*(q[:,1]>YM+.004)*(np.abs(q[:,0])<.027)))/(m*m*(1+2.5*(q[:,1]>YM+.004)*(np.abs(q[:,0])<.027))).sum());S=[]
    for i in k:
        g0=V(np.sign(q[i,0])*.10+R.normal(0,.22),-1,R.normal(0,.2)+.15);dr=g0-n[i]*(g0@n[i]);dr/=norm(dr)+1e-6;l=R.uniform(.0030,.0052);a=v[i]-n[i]*.0004;S.append(tube([a,a+dr*l*.5+n[i]*.0009,a+dr*l+n[i]*.0011],[.00021,.00019,.00006],3,False))
    m=join(*S);add('vello',m,(.011,.0085,.0075),pesos_cabeza(m[0]))
    a=np.linspace(-.95,.95,17)
    for dy,z0,r,h in((.0040,.0605,.0036,'cabeza'),(-.0052,.0585,.0033,'boca')):dn=tube([HC+V(.0200*np.sin(e),YM+dy,z0+.0183*np.cos(e)) for e in a],r,8);add('dientes',dn,(.88,.85,.78),pesos(len(dn[0]),**{h:1}))
    v,t,n=mesh(pelo,HC+V(-.12,-.09,-.15),HC+V(.12,.17,.15),.0034);add('pelo',(v,t,n),V(.0050,.0042,.0040),pesos(len(v),cabeza=1))
    m,uv,c=malla_tiras(tiras());m=(m[0]+HC,m[1],m[2]);PARTS.append(('mecha',m[0],m[1],m[2],np.clip(V(.024,.020,.019)*c[:,None]*255,0,255),uv,np.zeros((len(m[0]),4),int)+V(4,0,0,0).astype(int),np.tile([255,0,0,0],(len(m[0]),1))));print('mecha',len(m[0]),len(m[1]))
    pes=[tube([HC+V(s*(EY[0]+.0005+w*.0152),EY[1]+.07*w*.0152+np.sqrt(max(0,1-w*w))*.0051+.0002,EY[2]+np.sqrt(max(1e-6,.0149**2-(w*.0135)**2))+.0002) for w in np.linspace(-1,1,13)],[.0004+.0008*np.sin(np.pi*min(1,.25+.75*i/12)) for i in range(13)],6) for s in(1,-1)];m=join(*pes);add('vello',m,(.012,.009,.008),pesos(len(m[0]),cabeza=1))
    m,_=vello();add('vello',m,(.012,.009,.008),pesos(len(m[0]),cabeza=1))
    v,t,n=mesh(brazo,WR+V(-.33,-.215,-.085),WR+V(.155,.46,.095),.0028);k=((v-WR)@DA)>-.47;t=t[k[t].all(1)];c=piel_brazo(v,np.zeros((len(v),1),F));occ=.45+.55*ao(lambda e:np.minimum(brazo(e),camisa(e)+.0005),v,n,.022)
    for s in(1,-1):m=V(s,1,1);add('brazo'+('I' if s>0 else 'D'),(v*m,t if s>0 else t[:,::-1],n*m),c,pes_brazo(v,s),None,occ)
    v,t,n=mesh(camisa,(-.42,.88,-.20),(.42,1.66,.19),.0044);uv,_=uv_ropa(v);occ=.40+.60*ao(camisa,v,n,.05);add('ropa',(v,t,n),(1,1,1),pes_torso(v),np.stack([v[:,0]*4+2,v[:,1]*1.2],1),occ)
    v,t,n=mesh(cuello,(-.17,1.47,-.19),(.17,1.655,.16),.0024);uv,_=uv_ropa(v);occ=.40+.60*ao(lambda q:np.minimum(camisa(q),cuello(q)),v,n,.05);add('ropa',(v,t,n),(1,1,1),pes_torso(v),np.stack([v[:,0]*4+2,v[:,1]*1.2],1),occ)
    B_=[]
    for y in(1.445,1.365,1.285,1.205,1.125,1.045,.970):
        k=np.linspace(.02,.22,220);Z=camisa(np.stack([np.full(220,.002),np.full(220,y),k],1).astype(F));j=np.where(Z<0)[0]
        if len(j):c0=V(.002,y,k[j[-1]]);B_.append(tube([c0,c0+V(0,0,.0022)],[.0052,.0048],12))
    m=join(*B_);add('cordon',m,(.70,.68,.62),pes_torso(m[0]))
    v,t,n=mesh(pantalon,(-.27,.02,-.19),(.27,1.08,.19),.0082);h=camisa(v)<-.012;t=t[~h[t].all(1)];add('pantalon',(v,t,n),(1,1,1),pes_pierna(v),None,.4+.6*ao(pantalon,v,n,.05))
    v,t,n=mesh(zapa,(.06,-.01,-.11),(.19,.125,.215),.0035);y=v[:,1];c=np.tile(V(.88,.87,.85),(len(v),1));c[y<.012]=V(.70,.69,.67);occ=.5+.5*ao(zapa,v,n,.02)
    for s,k in((1,'I'),(-1,'D')):m=V(s,1,1);add('zapas',(v*m,t if s>0 else t[:,::-1],n*m),c,pesos(len(v),**{'pie'+k:1}),None,occ)
    H={'huesos':[[a,*np.round(J[a][:3],4).tolist(),J[a][3]] for a in g['B']],'ojo':[*map(float,HC+EY)],'re':RE,'partes':[]};blob=b''
    for nm,v,t,n,c,uv,i,w in PARTS:
        k=np.unique(t);mp=np.zeros(len(v),int);mp[k]=np.arange(len(k));t=mp[t];v,n,c,uv,i,w=[a[k] for a in(v,n,c,uv,i,w)];big=len(v)>65535;H['partes'].append([nm,len(v),t.size,len(blob),int(big)])
        blob+=np.pad(np.round(v*14000).astype('<i2'),((0,0),(0,1))).tobytes()+np.pad(np.round(n*127).astype('i1'),((0,0),(0,1))).tobytes()+np.pad(np.round(c).astype('u1'),((0,0),(0,1)),constant_values=255).tobytes()+np.round(np.clip(uv,0,3.9)*16384).astype('<u2').tobytes()+i.astype('u1').tobytes()+w.astype('u1').tobytes()+t.astype('<u4' if big else '<u2').tobytes();blob+=b'\0'*(-len(blob)%4)
    h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4);Path('assets/polikeo.bin').write_bytes(struct.pack('<I',len(h))+h+blob);print('KB',(len(h)+len(blob))//1024)
