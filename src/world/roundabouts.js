import * as T from '../../lib/three.module.js'
import { Geo, hex, canvas } from './util.js'
import { asphaltMat } from './scenery.js'

// La trayectoria del cronómetro solo recorre parte de la glorieta.
// El pavimento y los cierres siguen el anillo completo en ambos sentidos.
export function roundabouts(scene, road, obs, tex) {
  const concrete = new Geo(), rails = new Geo(), paint = new Geo(), asphalt = new Geo()
  const red = hex(0xe32619), white = hex(0xfff9ed), silver = hex(0x858f95), dark = hex(0x333735)
  const rad = Math.PI / 180
  const lawn = new Geo()
  const board = new T.MeshStandardMaterial({map:canvas(512,128,c=>{
    c.fillStyle='#192532'; c.fillRect(0,0,512,128)
    c.fillStyle='#ffcf21'
    for(let i=0;i<512;i+=128){
      c.beginPath()
      for(const [x,y] of [[5,5],[64,5],[119,64],[64,123],[5,123],[60,64]]) c.lineTo(i+x,y)
      c.fill()
    }
  })})
  const panel = new T.PlaneGeometry(2.6,.65)
  const barrier = (a,b) => {
    const [x,y,z]=a, dx=b[0]-x,dz=b[2]-z, len=Math.hypot(dx,dz)
    const n=Math.ceil(len/2.5), w=len/n
    const base=new T.Matrix4().makeRotationY(Math.atan2(-dz,dx)).setPosition(x,y,z)
    const box=(u,h,l,t,d,col)=>rails.box(base.clone().multiply(new T.Matrix4().makeTranslation(u,h,0)),l,t,d,col)
    for(let i=0;i<=n;i++) {
      const u=i*w
      box(u,.54,.055,1.08,.055,silver)
      box(u,.055,.23,.11,.73,dark)
      if(i===n)break
      box(u+w/2,.27,w,.045,.045,silver)
      box(u+w/2,1.02,w,.05,.05,silver)
      for(let j=0;j<12;j++)box(u+(j+.5)*w/12,.55,.026,.55,.026,silver)
      for(let j=0;j<6;j++)box(u+(j+.5)*w/6,.86,w/6,.24,.082,j%2?white:red)
    }
    obs.seg(x,z,b[0],b[2],y-.26,y+1.1,{pad:.09,kind:'rail',soft:1.1,closure:true})
  }
  for(const j of road.junctions) {
    const {x,z,y,r,exits,main}=j
    const half=main?5.25:2.65, inner=r-half, outer=r+half
    const pt=(a,d,h=0)=>[x+Math.cos(a)*d,y+h,z+Math.sin(a)*d]
    const strip=(g,a,b,d,e,h,k,col)=>g.quad(pt(a,d,h),pt(b,d,h),pt(b,e,k),pt(a,e,k),col)
    const closed = a => exits.some(deg=>Math.cos(a-deg*rad)>0 && Math.abs(Math.sin(a-deg*rad))*outer<5)
    const clear = (a,d) => {
      const [u,,v]=pt(a,d)
      return road.project(u,v).d
    }
    const entries = []
    if(main) for(let i=0;i<road.n-1;i++){
      const d=k=>Math.hypot(road.x[k]-x,road.z[k]-z)
      if((d(i)<outer)!==(d(i+1)<outer)) entries.push(i)
    }
    const N=120
    for(let i=0;i<N;i++) {
      const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,m=(a+b)/2
      strip(asphalt,a,b,inner-.1,outer,.018,.018,white)
      strip(concrete,a,b,inner,inner,.01,.19,hex(0x908978))
      strip(concrete,a,b,inner-.41,inner,.19,.19,i%2?hex(0xccc6b8):hex(0xbab4a5))
      strip(concrete,a,b,inner-1,inner-.41,.23,.19,hex(0xa88968))
      strip(lawn,b,a,inner-1,0,.23,.61,hex(0x78844a))
      strip(paint,a,b,inner+.24,inner+.39,.039,.039,white)
      if(main && i%5<2)strip(paint,a,b,r-.06,r+.06,.039,.039,white)
      if(!closed(m) && clear(m,outer)>4.12 && clear(m,outer+1.5)>4.22) {
        strip(paint,a,b,outer-.33,outer-.2,.039,.039,white)
      }
      if(i%4===0) {
        const A=pt(a,inner),B=pt(a+8*Math.PI/N,inner)
        obs.seg(A[0],A[2],B[0],B[2],y-.25,y+.53,{kind:'wall',soft:.7,pad:.08,island:true})
      }

    }
    if(main) {
      // Cortar la parte no utilizada justo después de cada bifurcación, sin invadir la línea ideal.
      const free=Array.from({length:360},(_,i)=>[inner,inner+2,r,outer-2,outer].every(d=>clear(i*rad,d)>5.25))
      for(let i=0;i<360;i++)if(free[i]&&!free[(i+359)%360]){
        let span=1
        while(span<360&&free[(i+span)%360])span++
        const angles=span<25?[i+span/2]:[i+4,i+span-5]
        for (const deg of angles) {
          const a=deg*rad
          barrier(pt(a,inner,.02),pt(a,outer,.02))
        }
      }
      // Flechas a ambos lados de la isleta para las dos orientaciones de carrera.
      for(const i of entries){
        const d=k=>Math.hypot(road.x[k]-x,road.z[k]-z)

        const a=Math.atan2(road.z[i]-z,road.x[i]-x)
        const sign=new T.Mesh(panel,board)
        sign.position.set(...pt(a,inner-.65,1.17))
        sign.rotation.y=Math.PI/2-a
        const k=d(i)<outer?i-5:i+5
        if((road.x[k]-x)*Math.sin(a)-(road.z[k]-z)*Math.cos(a)<0)sign.rotation.z=Math.PI
        scene.add(sign)
        for(const u of [-.9,.9]) {
          const pos=pt(a+u/(inner-.65),inner-.72,.7)
          rails.box(new T.Matrix4().makeTranslation(...pos),.065,1,.065,silver)
        }
      }
    }
    // Ramales visibles tras las vallas.
    for(const angle of exits) {
      const a=angle*rad, dx=Math.cos(a), dz=Math.sin(a)
      const point=(d,u,h)=>[x+dx*d-dz*u,y+h,z+dz*d+dx*u]
      const w=main?4.7:2.5
      asphalt.quad(point(outer-1,-w,.012),point(outer-1,w,.012),point(outer+5,w,.012),point(outer+5,-w,.012),white)
      barrier(point(outer+2,-w,.02),point(outer+2,w,.02))
    }
  }
  const m=asphalt.mesh(asphaltMat(tex,true),scene)
  const attrs=new Float32Array(asphalt.p.length/3*4)
  for(let k=2;k<attrs.length;k+=4)attrs[k]=20
  m.geometry.setAttribute('rd',new T.BufferAttribute(attrs,4))
  m.castShadow=false
  m.material.polygonOffsetFactor=-1
  m.material.polygonOffsetUnits=-1
  const turf=lawn.mesh(new T.MeshStandardMaterial({map:tex.floor,roughness:1,color:0x90ad58}),scene)
  const uv=turf.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,lawn.p[i*3]*.28,lawn.p[i*3+2]*.28)
  for(const g of [concrete,rails,paint]) {
    const mesh=g.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79}),scene)
    if(g===paint) {
      mesh.castShadow=false
      Object.assign(mesh.material,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
    }
  }
}
