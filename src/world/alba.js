// Coordenadas en metros desde 41.502 N, 2.108 E, como el resto del campus.
import * as T from '../../lib/three.module.js'
import { Kit, hex, canvas, signMat, rng } from './util.js'
import { parkedCars } from './campusCars.js'
import { asphaltMat } from './scenery.js'
import { loosePost, markPart } from './breakables.js'

const X=-2208, Z=-2336, pi=Math.PI
const steel=hex(0x596369), concrete=hex(0xa6a59f), stone=hex(0xc6ad84), white=hex(0xedece6)
const glass=hex(0x354e5a), dark=hex(0x23282c), silver=hex(0xb9c2c4)
const bridgeX=z=>90+(z-713)*0.135
const deck=z=>123.65+(z-710)*0.0303
const onBridge=(x,z)=>z>=710 && z<=890 && Math.abs(x-bridgeX(z))<14

// La AP-7 conserva la cota inferior. El puente usa el mismo sistema que la Plaça Cívica.
function bridge(terrain,k,obs) {
  const d={kind:'pont',thick:1.15,x0:X+72,z0:Z+710,nx:32,nz:91,h:[],poly:[],box:[X+72,X+134,Z+710,Z+890]}
  for(const z of [710,890]) for(const side of z===710?[-1,1]:[1,-1]) d.poly.push(X+bridgeX(z)+side*13,Z+z)
  for(let i=0;i<91;i++) for(let j=0;j<32;j++) d.h.push(deck(710+i*2))
  terrain.levels.decks.push(d)
  const yaw=Math.atan(0.135)
  k.at(X+bridgeX(800),deck(800),Z+800,yaw,-0.0300)
  k.bx(0,-0.63,0,25.8,1.2,182,concrete)
  k.bx(0,0,0,2.4,0.2,182,concrete)
  for(const sign of [-1,1]){
    k.bx(sign*11,0,0,3.8,0.26,182,concrete)
    k.bx(sign*12.6,0.42,0,0.42,0.82,182,concrete)
    for(const h of [0.85,1.1,1.35]) k.bx(sign*12.6,h,0,0.08,0.065,182,steel)
    for(let i=-90;i<=90;i+=3) k.bx(sign*12.6,1,i,0.07,0.76,0.07,steel)
    for(const i of [-52,52]) k.bx(sign*7,-6,i,2,10,3,concrete)
    const a=k.pt(sign*12.6,0,-91),b=k.pt(sign*12.6,0,91)
    obs.seg(a[0],a[2],b[0],b[2],122,132,{kind:'rail',pad:0.2})
  }
}

export function prepareAlba(terrain,car,world,patch) {
  const view=new DataView(patch)
  for(let o=4;o<patch.byteLength;o+=2182){
    const i=view.getUint16(o,true),j=view.getUint16(o+2,true)
    terrain.tiles[i+j*terrain.tw]=new Uint16Array(patch,o+4,1089)
  }
  car.free=car.free.filter(([x,z])=>!(Math.abs(x-X-90)<30 && z-Z>700))
  world.roads=world.roads.filter(([,w,p])=>!(w===8 && p[1]>Z+700 && Math.abs(p[0]-X-110)<45))
  for(const r of world.roads) if(r[1]===8 && r[2].length>300 && Math.max(...r[2].filter((_,i)=>i%2))>Z+900) r[1]=13.8
}

export function buildAlba(scene,terrain,tex,obs,car,data,tb){
  const k=new Kit(), random=rng(7845), H=(x,z)=>onBridge(x,z)?deck(z):terrain.raw(X+x,Z+z)
  bridge(terrain,k,obs)
  const positions=[],rd=[],indices=[],cells=new Map(),trees=[],lamps=[],walks=[]
  const key=(x,z)=>Math.floor(x/16)*8192+Math.floor(z/16)
  function paved(x,z,extra=0){
    for(const [a,b,r] of cells.get(key(x,z))||[]) if((a-x)**2+(b-z)**2<(r+extra)**2) return true
    return false
  }
  const old=terrain.paved
  terrain.paved=(x,z)=>old(x,z)||paved(x-X,z-Z)
  for(const [name,width,line] of data.roads){
    const samples=[],r=width/2,ring=name.startsWith('Castell')||name.startsWith('Rotllana')
    let length=0
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z,L=Math.hypot(dx,dz),n=Math.ceil(L/1.8)
      for(let i=0;i<n;i++) samples.push([x+dx*i/n,z+dz*i/n,length+L*i/n])
      length+=L
    }
    samples.push([...line.at(-1),length])
    if(!name.startsWith('BP-') && samples[0][1]>890) walks.push([samples,r])
    for(let i=0;i<samples.length;i++){
      const [x,z,s]=samples[i],a=samples[Math.max(0,i-1)],b=samples[Math.min(i+1,samples.length-1)]
      const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),nx=Math.cos(yaw),nz=-Math.sin(yaw)
      for(let j=-1;j<=1;j++) for(let l=-1;l<=1;l++){
        const id=key(x+j*16,z+l*16)
        if(!cells.has(id))cells.set(id,[])
        cells.get(id).push([x,z,r+0.12])
      }
      if(i%3===0) car.net.push(X+x,Z+z,Math.atan2(-Math.sin(yaw),-Math.cos(yaw)))
      if(i%28===0) car.names.push([name,X+x,Z+z])
      for(let j=0;j<=6;j++){
        const u=(j/3-1)*r,px=x+nx*u,pz=z+nz*u,id=positions.length/3
        positions.push(X+px,H(px,pz)+0.062,Z+pz)
        rd.push(u,s,r,0)
        if(i&&j)indices.push(id-8,id-1,id,id-8,id,id-7)
      }
      if(!ring && z>970 && s>9 && length-s>9){
        for(const side of [-1,1]){
          const u=side*(r+2.65),px=x+nx*u,pz=z+nz*u
          if(i%6===0) trees.push([px,pz])
          if(i%24===3 && side===1)lamps.push([px,pz,yaw])
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('rd',new T.Float32BufferAttribute(rd,4))
  geo.setIndex(indices);geo.computeVertexNormals()
  const mat=asphaltMat(tex,true),shader=mat.onBeforeCompile
  mat.onBeforeCompile=s=>{
    shader(s)
    s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb=mix(c,c*.42,wet);',
      'lineK=max(ln(a-(hw-.35),.075),ln(a,.065)*step(fract(st/8.),.38))*wear; c=mix(c,vec3(.76,.75,.70),lineK); diffuseColor.rgb=mix(c,c*.42,wet);')
  }
  mat.customProgramCacheKey=()=> 'avinguda'
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh)
  for(const [x,z,yaw] of lamps) if(!paved(x,z,1.4)){
    const y=H(x,z),first=k.i.length
    k.at(X+x,y,Z+z,yaw)
    k.rod([0,0,0],[0,8.6,0],.105,steel,.55,.5,8,.055)
    k.bx(-.85,8.56,0,1.8,.08,.08,steel)
    k.bx(-1.85,8.54,0,.9,.13,.36,silver)
    markPart(k,first,loosePost(obs,X+x,y,Z+z,8.6,.1,.045))
  }
  pavements(scene,terrain,k,obs,H,walks,paved)
  landmarks(scene,k,obs,H,data.buildings)
  k.done(scene)
  // Reutilizar el sistema de árboles del campus con sus niveles de detalle.
  // Bosquetes y arbolado del jardín del Castell de Sant Marçal.
  for(const [x,z,r,n] of [[354,1082,44,55],[482,1177,52,54],[574,1109,65,58],[112,1040,12,8],[565,1850,14,10],[252,1604,28,21],[340,1640,44,36],[101,1476,32,14]]){
    for(let i=0;i<n;i++){
      const a=random()*2*pi,d=r*Math.sqrt(random())
      trees.push([x+d*Math.cos(a),z+d*Math.sin(a)])
    }
  }
  const bytes=new Uint8Array(tb),out=new Uint8Array(tb.byteLength+trees.length*10),v=new DataView(out.buffer)
  let n=0
  for(let i=0;i<bytes.length;i+=10){
    const x=(bytes[i]+256*bytes[i+1])/10-2656,z=(bytes[i+2]+256*bytes[i+3])/10-3040
    if(z>700 && paved(x,z,2)) continue
    out.set(bytes.subarray(i,i+10),n);n+=10
  }
  for(const [x,z] of trees) if(!paved(x,z,1.8) && !(x>176 && x<374 && z>1250 && z<1290) && !lamps.some(([a,b])=>Math.hypot(a-x,b-z)<4)){
    v.setUint16(n,(2656+x)*10,true);v.setUint16(n+2,(3040+z)*10,true)
    out.set([36+random()*17,1,71+random()*21,90+random()*23,42,0],n+4);n+=10
  }
  return out.buffer.slice(0,n)
}

function landmarks(scene,k,obs,H,buildings){
  function label(text,x,y,z,yaw,w,h,bg='#202c33',fg='white'){
    const map=canvas(1024,160,c=>{
      c.fillStyle=bg;c.fillRect(0,0,1024,160)
      c.font=text==='Stradivarius'?'italic 126px Georgia':'bold 92px Arial'
      c.textBaseline='middle';c.textAlign='center';c.fillStyle=fg;c.fillText(text,512,84,940)
    })
    const m=new T.Mesh(new T.PlaneGeometry(w,h),signMat(map))
    m.position.set(X+x,y,Z+z);m.rotation.y=yaw;scene.add(m)
    return m
  }
  const specs={stradivarius:[14,white],sener:[17,hex(0x802439)],natura:[12,white],data:[13,silver],lab:[10,white],office:[11,white],castell:[13,stone]}
  for(const [id,p] of Object.entries(buildings)){
    const [height,color]=specs[id],castle=id==='castell',hq=id==='stradivarius',sener=id==='sener'
    const y=p.reduce((s,[x,z])=>s+H(x,z),0)/p.length
    const contour=p.slice(0,-1).map(([x,z])=>new T.Vector2(x,z))
    const roof=new T.ShapeGeometry(new T.Shape(contour))
    const m=new T.Mesh(roof,new T.MeshStandardMaterial({color:castle?0x985434:0xc2c3bb,side:T.DoubleSide}))
    m.rotation.x=pi/2;m.position.set(X,y+height,Z);m.receiveShadow=true;scene.add(m)
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[u,v]=p[i],L=Math.hypot(u-x,v-z)
      if(L<0.1)continue
      const angle=Math.atan2(z-v,u-x)
      k.at(X+(x+u)/2,y,Z+(z+v)/2,angle)
      obs.seg(X+x,Z+z,X+u,Z+v,y-9,y+height,{kind:'wall',pad:.28})
      k.bx(0,-3.3,0,L,7,.6,concrete)
      k.bx(0,height/2,0,L,height,.4,castle?stone:glass,.23,.35)
      k.bx(0,height,0,L+.6,.6,1.3,color)
      if(castle){
        for(let j=2;j<L-1;j+=4)for(const h of [3,8.5])k.bx(j-L/2,h,0,1.25,2.4,.51,dark)
        continue
      }
      const floors=sener?4:3
      for(let j=1;j<floors;j++)k.bx(0,height*j/floors,0,L,.32,.78,silver)
      const n=Math.ceil(L/(hq?1.55:3.3))
      for(let j=0;j<n;j++){
        const a=L*((j+.5)/n-.5)
        k.bx(a,height/2,0,.1,height,.56,silver)
        if(hq) k.bx(a,height*.58,0,.16,height*.84,1.86,white,.42,.18,.4+.4*Math.sin(j*.14))
        else if(sener)k.bx(a,height*.5,0,.62,height,1.6,color,.6,.18,-.34)
      }
    }
  }
  // Vestíbulo acristalado, marquesina, lucernarios y lamas de la sede.
  k.at(X+287,120.2,Z+1306,-.042)
  for(const x of [-57,-26,5,36,67]) k.bx(x,14.4,0,15,.8,6,silver)
  k.bx(0,4,-26,35,.45,8,white)
  for(const x of [-16,-8,8,16]) k.bx(x,2,-29,.32,4,.32,steel)
  k.bx(0,0,-29,36,.25,11,concrete)
  label('Stradivarius',287,129.7,1281.3,-pi-.042,28,4.4,'#f1f0eb','#16181c')
  label('Stradivarius',201.8,129,1302,-pi/2-.042,22,3.8,'#f1f0eb','#16181c')
  label('SENER',-56,137,1262,pi/2+.37,22,3.8,'#193d59')
  label('NATURA BISSÉ',-177,133,1379,.59,17,3)
  // Zócalo de acceso, muros del jardín y letras hacia la avenida.
  k.at(X+195,120.2,Z+1299,-.045)
  k.bx(0,1.65,0,.7,3.5,16,dark)
  label('Stradivarius',194.53,122.05,1299,-pi/2-.045,14,2.2)
  for(const [a,b] of [[205,278],[296,368]]){
    const L=b-a,x=(a+b)/2,z=1277+(x-205)*.042
    k.at(X+x,120.2,Z+z,-.042)
    k.bx(0,.27,0,L,.54,.42,concrete)
    k.bx(0,1.36,0,L,.09,.08,steel)
    for(let j=0;j<L;j+=.55)k.bx(j-L/2,.92,0,.047,.92,.07,dark)
    obs.seg(X+a,Z+z-L*.021,X+b,Z+z+L*.021,119,122,{kind:'rail',pad:.2})
  }
  for(const x of [266,310,327])for(const z of [1342,1351]){
    k.at(X+x,134.25,Z+z)
    k.bx(0,.8,0,9,1.6,4,silver)
    for(const dx of [-3,0,3])k.disc([dx,1.63,0],'y',1.22,steel,.6,.35,12)
  }
  // Jardineras, accesos al vestíbulo y toldo de vidrio.
  k.at(X+287,120.2,Z+1306,-.042)
  k.bx(0,.035,-30,18,.15,9,concrete)
  k.bx(0,3.8,-28,28,.15,4,glass,.18,.6)
  for(const d of [-1,1]) for(let i=0;i<5;i++){
    const x=d*(15+i*13)
    k.bx(x,.32,-27,11,.62,2,concrete)
    k.bx(x,.85,-27,10.8,.65,1.9,hex(0x505e32))
    k.bx(x,1.2,-27,10.6,.18,1.76,hex(0x687844))
  }
  // Torres y coronamiento del castillo
  for(const [x,z] of [[429,1076],[484,1086],[430,1105],[483,1106]]){
    k.at(X+x,H(x,z),Z+z)
    k.rod([0,-3,0],[0,17,0],4,stone,.95,0,16)
    k.disc([0,17,0],'y',4,stone,.8,0,16)
    for(let j=0;j<12;j++) k.bx(3.6*Math.cos(j*pi/6),17.6,3.6*Math.sin(j*pi/6),1,1.4,1,stone)
  }
  // ALBA: anillo de cubierta segmentado, linterna central y galería perimetral.
  const cx=X+163,cz=Z+1696
  k.at(cx,107,cz)
  k.rod([0,-5,0],[0,10,0],80,glass,.28,.4,96)
  k.rod([0,10,0],[0,17,0],82,white,.57,.22,96,23)
  k.rod([0,10,0],[0,19,0],23,steel,.48,.3,64)
  k.disc([0,19,0],'y',23,silver,.5,.3,64)
  for(let i=0;i<96;i++){
    const a=2*pi*i/96,px=Math.sin(a),pz=Math.cos(a)
    k.bx(80*px,5,80*pz,.38,10,.64,silver,.55,.3,a)
    if(i%8===0)k.rod([82*px,10.15,82*pz],[23*px,17.15,23*pz],.35,steel)
  }
  obs.circle(cx,cz,80,126,{kind:'wall'})
  label('ALBA  |  SINCROTRÓ',224,114,1750,.846,24,3.6,'#005075')
  for(const [x,z,yaw,text] of [[101,953,pi,'Parc de l’Alba   ↑'],[146,1208,-3,'Stradivarius   ←     SENER   →'],[313,1476,-2.27,'Sincrotró ALBA   →'],[173,1150,.14,'↑   Universitat Autònoma'],[543,1790,pi,'BP-1413   ·   Sant Cugat   →'],[378,1295,-1.57,'Stradivarius   ↑']]){
    const y=H(x,z),first=k.i.length
    k.at(X+x,y,Z+z,yaw)
    k.bx(0,1.6,0,.11,3.2,.11,steel)
    const prop=loosePost(obs,X+x,y,Z+z,3.4,.07)
    markPart(k,first,prop)
    markPart(label(text,x,y+2.9,z,yaw,5.6,1.15,'#14544d'),0,prop)
  }
}

function pavements(scene,terrain,k,obs,H,walks,paved){
  const matte=[.86,0,.86,0,.86,0,.86,0]
  const pavement=hex(0xbdb9ad),kerb=hex(0xdbd9d4),cycle=hex(0x9b5544)
  // Las franjas siguen la pendiente del terreno y se interrumpen en los cruces.
  for(const [samples,r] of walks) for(let j=1;j<samples.length;j+=2){
    const [x,z]=samples[j-1],[u,v]=samples[Math.min(j+1,samples.length-1)]
    const angle=Math.atan2(u-x,v-z),nx=Math.cos(angle),nz=-Math.sin(angle)
    for(const side of [-1,1]){
      const midX=(x+u)/2+nx*side*(r+1.6),midZ=(z+v)/2+nz*side*(r+1.6)
      if(paved(midX,midZ,.62))continue
      const pt=(a,b,t,h)=>{
        const px=a+nx*t*side,pz=b+nz*t*side
        return [X+px,H(px,pz)+h,Z+pz]
      }
      const strip=(a,b,h,c)=>{
        const q=[pt(x,z,a,h),pt(u,v,a,h),pt(u,v,b,h),pt(x,z,b,h)]
        if(side<0)q.reverse()
        k.quad(...q,c,matte)
      }
      strip(r-.06,r+.19,.174,kerb)
      strip(r+.19,r+2.35,.158,pavement)
      if(side===1 && z>1090 && z<1240 && x>140 && x<180)strip(r+2.4,r+4,.135,cycle)
      k.quad(pt(x,z,r,-.14),pt(u,v,r,-.14),pt(u,v,r,.17),pt(x,z,r,.17),kerb,matte)
    }
  }
  for(const [x,z,yaw] of [[157,1251,.14],[172,1251,.14],[189,1265,1.52],[161,1278,.14],[177,1278,.14],[557,1799,0],[572,1799,0]]){
    for(let i=-3;i<=3;i++){
      const a=x+i*Math.cos(yaw),b=z-i*Math.sin(yaw)
      k.at(X+a,H(a,b)+.091,Z+b,yaw)
      k.bx(0,0,0,.49,.024,3.4,white)
    }
  }
  const parking=[]
  for(let i=0;i<3;i++)for(let j=0;j<20;j++){
    const x=269+3*j,z=1768+i*12
    k.at(X+x,104.5,Z+z)
    k.bx(0,0,0,3.02,.16,12,steel)
    k.bx(1.46,.092,0,.075,.02,5,white)
    if((i*3+j)%4)parking.push([X+x,Z+z,j%3?0:pi])
  }
  parkedCars(scene,parking,terrain,obs)
}
