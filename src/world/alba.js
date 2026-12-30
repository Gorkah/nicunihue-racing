import { Road } from './road.js'
// Coordenadas en metros desde 41.502 N, 2.108 E, como el resto del campus.
import * as T from '../../lib/three.module.js'
import { Kit, hex, canvas, signMat, rng, farola, NEUTRA } from './util.js'
import { slabs } from './campus.js'
import { edificis } from './albaEdificis.js'
import { albaDetail, prat, bici } from './albaDetail.js'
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

export function prepareAlba(terrain,car,world,patch,races) {
  // Los bordes de la máscara del campus dejan huecos al empalmar las calles.
  // Limitar la corrección a los tres enlaces y al modo de la vuelta completa.
  const tourMode=car.routes.length+races.length
  terrain.tourJoin=(x,z)=>terrain.tourActive===tourMode && (
    ((z-Z-662)**2<36 && ((x-X-91)**2<10 || (x-X-76)**2<10)) ||
    (x-X-52)**2+(z-Z-651)**2<10 ||
    (x-X+566)**2+(z-Z-374)**2<12)
  for(const race of races){
    race.y=race.k.map((_,i)=>{
      const x=race.p[i*3]-X,z=race.p[i*3+1]-Z
      return onBridge(x,z)?deck(z):race.y?.[i] || 0
    })
    car.routes.push(race)
  }
  const view=new DataView(patch)
  for(let o=4;o<patch.byteLength;o+=2182){
    const i=view.getUint16(o,true),j=view.getUint16(o+2,true)
    terrain.tiles[i+j*terrain.tw]=new Uint16Array(patch,o+4,1089)
  }
  car.free=car.free.filter(([x,z])=>!(Math.abs(x-X-90)<30 && z-Z>700))
  world.roads=world.roads.filter(([,w,p])=>!(w===8 && p[1]>Z+700 && Math.abs(p[0]-X-110)<45))
  for(const r of world.roads) if(r[1]===8 && r[2].length>300 && Math.max(...r[2].filter((_,i)=>i%2))>Z+900) r[1]=13.8
}

export function buildAlba(scene,terrain,tex,obs,car,data,tb,detail,surface,streets,life){
  const k=new Kit(), random=rng(7845), H=(x,z)=>onBridge(x,z)?deck(z):terrain.raw(X+x,Z+z)
  bridge(terrain,k,obs)
  const positions=[],rd=[],indices=[],cells=new Map(),{trees,lamps}=detail
  const key=(x,z)=>Math.floor(x/16)*8192+Math.floor(z/16)
  function paved(x,z,extra=0){
    for(const [a,b,r] of cells.get(key(x,z))||[]) if((a-x)**2+(b-z)**2<(r+extra)**2) return true
    return false
  }
  const old=terrain.paved
  terrain.paved=(x,z)=>old(x,z)||paved(x-X,z-Z)
  for(const [name,width,line] of data.roads){
    const samples=[],r=width/2
    let length=0
    for(let j=1;j<line.length;j++){
      const [x,z]=line[j-1],dx=line[j][0]-x,dz=line[j][1]-z,L=Math.hypot(dx,dz),n=Math.ceil(L/1.8)
      for(let i=0;i<n;i++) samples.push([x+dx*i/n,z+dz*i/n,length+L*i/n])
      length+=L
    }
    samples.push([...line.at(-1),length])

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
      if(z>895)continue
      for(let j=0;j<=6;j++){
        const u=(j/3-1)*r,px=x+nx*u,pz=z+nz*u,id=positions.length/3
        positions.push(X+px,H(px,pz)+0.062,Z+pz)
        rd.push(u,s,r,0)
        if(i&&j)indices.push(id-8,id-1,id,id-8,id,id-7)
      }
    }
  }
  // Laterales de la AP-7 y la B-30, que solo estaban en la ortofoto.
  for(const [lanes,line] of detail.via)if(lanes<3){
    const r=lanes*1.75+1.6,y=line.map(([x,z])=>terrain.raw(X+x,Z+z))
    for(let n=0;n<3;n++)for(let i=1;i<y.length-1;i++)y[i]=(y[i-1]+2*y[i]+y[i+1])/4
    let s=0
    for(let i=0;i<line.length-1;i++){
      const [a,b]=line[i],[u,v]=line[i+1],L=Math.hypot(u-a,v-b)
      for(let q=i?1:0;q<=6;q++){
        const t=q/6,x=a+(u-a)*t,z=b+(v-b)*t,p=line[Math.max(0,i-(t<.5?1:0))],w=line[Math.min(line.length-1,i+1+(t>.5?1:0))],yaw=Math.atan2(w[0]-p[0],w[1]-p[1])
        for(let j=0;j<=4;j++){
          const e=(j/2-1)*r,px=x+Math.cos(yaw)*e,pz=z-Math.sin(yaw)*e,id=positions.length/3
          positions.push(X+px,Math.max(terrain.raw(X+px,Z+pz),y[i]+(y[i+1]-y[i])*t-.25)+.06,Z+pz);rd.push(e,s+L*t,r,0)
          if((i||q)&&j)indices.push(id-6,id-1,id,id-6,id,id-5)
        }
      }
      s+=L
    }
  }
  // Cuatro mallas con vértices compartidos. El tablero conserva su rasante propia.
  const header=new Uint32Array(surface,0,8)
  let offset=32
  for(let layer=0;layer<4;layer++){
    const count=header[layer*2],size=header[layer*2+1]*3
    const points=new Float32Array(surface,offset,count*2)
    offset+=count*8
    const tri=new Uint16Array(surface,offset,size)
    offset+=2*(size+size%2)
    const coords=[],base=positions.length/3,edge=new Uint8Array(surface,surface.byteLength-header[0])
    for(let i=0;i<count;i++){
      const x=points[i*2],z=points[i*2+1]
      coords.push(X+x,H(x,z)+[.062,.193,.165,.211][layer],Z+z)
      if(!layer)rd.push(4.2-edge[i]/60,1,4.2,1)
    }
    if(!layer){
      positions.push(...coords)
      for(const i of tri)indices.push(i+base)
    }else{
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
      g.setIndex(new T.BufferAttribute(tri,1));g.computeVertexNormals()
      if(layer===1)g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(count*3).map((_,i)=>[.40,.385,.35][i%3]),3))
      const m=new T.Mesh(g,[null,slabs,prat,bici][layer]())
      m.receiveShadow=true;scene.add(m)
    }
  }
  // Bucles del tráfico: la avenida, Creu Casas y la calle de levante. Mantener los índices de los tramos.
  streets.albaRoutes=detail.ways.map(loop=>{
    const arr=new Float32Array((loop.k.length+1)*13)
    for(let i=0;i<=loop.k.length;i++){
      const j=i%loop.k.length,x=loop.p[j*3],z=loop.p[j*3+1]
      arr.set([X+x,Z+z,H(x,z),8.4,0,loop.k[j]],13*i)
    }
    const road=new Road(arr.buffer,true,false)
    road.route=true
    return road
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('rd',new T.Float32BufferAttribute(rd,4))
  geo.setIndex(indices);geo.computeVertexNormals()
  const mat=asphaltMat(tex,true),shader=mat.onBeforeCompile
  mat.onBeforeCompile=s=>{
    shader(s)
    s.fragmentShader=s.fragmentShader.replace('diffuseColor.rgb=mix(c,c*.42,wet);',
      'lineK=max(ln(a-(hw-.35),.075),(1.-vR.w)*ln(a,.065)*step(fract(st/8.),.38))*wear; c=mix(c,vec3(.76,.75,.70),lineK); diffuseColor.rgb=mix(c,c*.42,wet);')
  }
  mat.customProgramCacheKey=()=> 'avinguda'
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh)
  for(const [x,z,yaw] of lamps) if(!paved(x,z,.3)){
    const y=H(x,z),first=k.i.length
    k.at(X+x,y,Z+z,yaw)
    k.rod([0,0,0],[0,8.6,0],.105,steel,.55,.5,8,.055)
    k.bx(-.85,8.56,0,1.8,.08,.08,steel)
    k.bx(-1.85,8.54,0,.9,.13,.36,silver)
    { const q=k.pt(-1.85,8.42,0); farola(...q,{c:NEUTRA,r:34,k:1.25,kd:8.5,pie:[X+x,Z+z]}) }
    markPart(k,first,loosePost(obs,X+x,y,Z+z,8.6,.1,.045))
  }
  pavements(k,H,detail)
  edificis(scene,H,obs,{...detail.buildings,pool:detail.pool,pond:detail.pond},random)
  landmarks(scene,k,obs,H)
  k.done(scene)
  const tick=albaDetail(scene,{terrain,obs,H,d:detail,roads:data.roads,paved,life})
  // Reutilizar el sistema de árboles del campus con sus niveles de detalle.
  const bytes=new Uint8Array(tb),out=new Uint8Array(tb.byteLength+trees.length*10),v=new DataView(out.buffer)
  // La rotonda grande es un prado sin árboles y los edificios nuevos dejan libre su entorno.
  const meadow=(x,z)=>(x-133.8)**2+(z-1028.6)**2<42**2
  let n=0
  for(let i=0;i<bytes.length;i+=10){
    const x=(bytes[i]+256*bytes[i+1])/10-2656,z=(bytes[i+2]+256*bytes[i+3])/10-3040
    if(z>700 && (paved(x,z,2) || meadow(x,z))) continue
    out.set(bytes.subarray(i,i+10),n);n+=10
  }
  for(const [x,z,type,height,street] of trees) if(!paved(x,z,street?.6:1.8) && !meadow(x,z) && !lamps.some(([a,b])=>Math.hypot(a-x,b-z)<2.6)){
    v.setUint16(n,(2656+x)*10,true);v.setUint16(n+2,(3040+z)*10,true)
    out.set([Math.min(160,height*8),type,71+random()*21,90+random()*23,42,0],n+4);n+=10
  }
  // Arbustos bajos de flor amarilla en las medianas y matas sueltas en el borde de las glorietas.
  const planted=[]
  const near=(p,x,z)=>{
    let d=1e9,inside=false
    for(let i=0,j=p.length-1;i<p.length;j=i++){
      const [a,b]=p[j],[u,w]=p[i],dx=u-a,dz=w-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
      d=Math.min(d,Math.hypot(x-a-dx*t,z-b-dz*t))
      if(b>z!==w>z && x<(a-u)*(z-w)/(b-w)+u)inside=!inside
    }
    return inside?d:-1
  }
  for(const [list,step,edge] of [[detail.beds,1.25,.75],[detail.discs,4.6,2.2]])for(const p of list){
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
    for(let x=Math.min(...xs);x<Math.max(...xs);x+=step)for(let z=Math.min(...zs);z<Math.max(...zs);z+=step){
      const a=x+(random()-.5)*step*.7,b=z+(random()-.5)*step*.7,d=near(p,a,b)
      if(d<edge || (step>2 && d>9) || random()<.12)continue
      planted.push([a,b])
    }
  }
  const all=new Uint8Array(n+planted.length*10),w=new DataView(all.buffer)
  all.set(out.subarray(0,n))
  for(const [x,z] of planted){
    w.setUint16(n,(2656+x)*10,true);w.setUint16(n+2,(3040+z)*10,true)
    const bloom=random()<.4
    all.set([5+random()*4,2,bloom?150:88+random()*20,bloom?140:104+random()*20,bloom?46:44,0],n+4);n+=10
  }
  return {trees:all.buffer,tick}
}

function landmarks(scene,k,obs,H){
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
  // Jardineras a los lados del vestíbulo.
  k.at(X+287,120.2,Z+1306,-.042)
  for(const d of [-1,1]) for(let i=0;i<5;i++){
    const x=d*(15+i*13)
    k.bx(x,.32,-27,11,.62,2,concrete)
    k.bx(x,.85,-27,10.8,.65,1.9,hex(0x505e32))
    k.bx(x,1.2,-27,10.6,.18,1.76,hex(0x687844))
  }
  for(const [x,z,yaw,text] of [[101,953,pi,'Parc de l’Alba   ↑'],[146,1208,-3,'Stradivarius   ←     SENER   →'],[313,1476,-2.27,'Sincrotró ALBA   →'],[173,1150,.14,'↑   Universitat Autònoma'],[543,1790,pi,'BP-1413   ·   Sant Cugat   →'],[378,1295,-1.57,'Stradivarius   ↑']]){
    const y=H(x,z),first=k.i.length
    k.at(X+x,y,Z+z,yaw)
    k.bx(0,1.6,0,.11,3.2,.11,steel)
    const prop=loosePost(obs,X+x,y,Z+z,3.4,.07)
    markPart(k,first,prop)
    markPart(label(text,x,y+2.9,z,yaw,5.6,1.15,'#14544d'),0,prop)
  }
}

function pavements(k,H,d){
  function strip(line,width,h,color,lift){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],L=Math.hypot(u-x,v-z)
      if(L<.05)continue
      k.at(X+(x+u)/2,(H(x,z)+H(u,v))/2+lift,Z+(z+v)/2,Math.atan2(u-x,v-z),Math.atan2(H(x,z)-H(u,v),L))
      k.bx(0,0,0,width,h,L+.01,color)
    }
  }
  for(const path of [...d.beds,...d.discs])strip(path,.21,.17,concrete,.115)
  for(const path of d.kerbs)strip(path,.16,.2,hex(0xd2cfc4),.117)
  for(const path of d.marks)for(let i=0;i+7<path.length;i+=16)
    strip([[path[i],path[i+1]],[path[i+6],path[i+7]]],.13,.012,white,.076)
  for(const [x,z,yaw,w] of d.cross){
    for(let i=1-w/2;i<w/2-.5;i+=1){
      const a=x+i*Math.cos(yaw),b=z-i*Math.sin(yaw)
      k.at(X+a,H(a,b)+.076,Z+b,yaw)
      k.bx(0,0,0,.49,.012,3.4,white,.85)
    }
  }
  for(const [x,z,yaw] of d.bays){
    k.at(X+x,H(x,z)+.04,Z+z,yaw)
    k.bx(1.24,0,0,.08,.04,4.8,white)
  }
}
