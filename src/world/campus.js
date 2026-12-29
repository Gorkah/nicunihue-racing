import { loosePost, markPart } from './breakables.js'
import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, canvas, noise, NOISE, signMat } from './util.js'
import { parkedCars } from './campusCars.js'

export function buildCampus(scene, road, {objects, parking, pavements}, obs, terrain) {
  parkedCars(scene, parking, terrain, obs)
  const geo = new Geo(), stop = new Kit(), walk = new Geo(), kerb = hex(0xc4c0b6), grey = hex(0xa8a297), green = hex(0x007049), steel = hex(0x525b60)
  const frame = (p, h = 0) => new T.Matrix4().makeRotationY(Math.atan2(p.tx, p.tz)).setPosition(p.x,p.y+h,p.z)
  const edge = (s, side, d) => road.at(s, side * (road.at(s).hw + d))
  const banner = new T.MeshStandardMaterial({map:canvas(256,640,c=>{
    c.fillStyle='#00744a'; c.fillRect(0,0,256,640)
    c.translate(185,590); c.rotate(-Math.PI/2)
    c.fillStyle='white'; c.font='900 184px Arial'; c.fillText('UAB',0,0)
    c.fillStyle='#b9da3d'; c.fillRect(430,-145,95,148)
  })})
  const flags = new Geo()
  for (const [type,,,s,side] of objects) {
    if (type !== 'lamp' || s%128 > 32) continue
    const a=edge(s,side,1.5),b=edge(s,side,2.52)
    const at=(p,h)=>[p.x,a.y+h,p.z]
    const strip=[at(a,3.8),at(b,3.8),at(b,6.35),at(a,6.35)]
    // una cara por sentido: el texto se lee bien al ir y al volver
    flags.quad(...strip); flags.quad(strip[1],strip[0],strip[3],strip[2])
    for (const h of [3.8,6.35]) geo.box(frame(edge(s,side,2),h),1.2,.05,.05,steel)
  }
  flags.mesh(banner,scene)
  // Aceras de losas y bordillos, rebajados en los pasos de peatones.
  const crossings = objects.filter(o => o[0] === 'cross').map(o => o[3])
  for (const {paths,triangles} of pavements) {
    const rings = paths.map(c=>Array.from({length:c.length/2},(_,i)=>new T.Vector2(c[i*2],c[i*2+1])))
    const start = walk.p.length/3
    for(const ring of rings) {
      const row = ring.map(({x,y:z})=>{
        const q=road.project(x,z), island=road.ringAt(x,z,8)
        let height = terrain.height(x,z)
        if (island) {
          const d = Math.hypot(x-island.x,z-island.z)-island.r
          const t = T.MathUtils.smoothstep(d,6,13)
          height = T.MathUtils.lerp(island.y,height,t)
        }
        const low = crossings.some(s=>Math.abs(s-q.s)<3.2)
        return [x,height+(low ? .045 : .14),z]
      })
      for(const v of row) {
        walk.p.push(...v)
        walk.n.push(0,1,0)
        walk.c.push(...grey)
        walk.uv.push(0,0)
      }
    }
    for (const [a,b,c] of triangles)walk.i.push(start+a,start+b,start+c)
    let index=start
    for(const ring of rings) {
      const pos=i=>walk.p.slice(i*3,i*3+3)
      for(let i=0;i<ring.length;i++) {
        const a=pos(index+i),b=pos(index+(i+1)%ring.length)
        walk.quad(a,b,[b[0],b[1]-.52,b[2]],[a[0],a[1]-.52,a[2]],kerb)
      }
      index+=ring.length
    }
  }
  walk.mesh(slabs(),scene)
  for (const [, , , s, , name] of objects.filter(o => o[0] === 'bus')) {
    const board = signMat(canvas(768,240,c=>{
      c.scale(.75,.75)
      c.fillStyle='#006649'; c.fillRect(0,0,1024,320)
      c.fillStyle='white'; c.font='900 100px Arial'; c.fillText('UAB',40,109)
      c.font='48px Arial'; c.fillText('Campus de Bellaterra',300,98)
      c.fillRect(40,140,944,4); c.font='bold 80px Arial'; c.fillText(name,40,255,930)
    }))
    for (const side of [-1,1]) {
      const p = edge(s-side*25,side,2)
      const sign = new T.Mesh(new T.PlaneGeometry(3.5,1.1),board)
      sign.position.set(p.x,p.y+2.8,p.z)
      sign.rotation.y=Math.atan2(-side*p.tx,-side*p.tz)
      scene.add(sign)
      let prop
      const first=geo.i.length
      for (const u of [.85,3.15]) {
        const q=edge(s-side*25+side*.05,side,u)
        geo.box(frame(q,1.55),.08,3.5,.08,steel)
        if (prop) prop.add(q.x,q.z,.07)
        else prop=loosePost(obs,q.x,q.y,q.z,3.5,.07,.045)
      }
      markPart(sign,0,prop)
      markPart(geo,first,prop)
    }
    // Marquesina: cubierta con canto verde, lunas, banco de listones y panel publicitario iluminado
    const p=edge(s+4,1,1.62)
    stop.at(p.x,terrain.height(p.x,p.z)+.14,p.z,Math.atan2(p.tx,p.tz))
    const back=-.72, dark=hex(0x2b3033), glass=hex(0x9fb4b6), wood=hex(0x8a6844)
    stop.bx(-.1,2.5,0,1.75,.09,4.5,dark,.4,.5);stop.bx(-.1,2.4,0,1.83,.13,4.58,green,.4,.1);stop.bx(-.1,2.56,0,1.6,.03,4.3,hex(0xb9c4c6),.15,.2)
    for(const z of [-2.1,-.7,.7,2.1])stop.bx(back,1.2,z,.07,2.4,.07,dark,.4,.6)
    for(const z of [-1.4,0,1.4]){stop.bx(back,1.32,z,.016,1.9,1.3,glass,.05,.55);stop.bx(back+.012,1.35,z,.004,.05,1.3,hex(0xe8efe9),.6)}
    for(let i=0;i<3;i++)stop.bx(back+.3+i*.12,.47,.55,.1,.04,2.6,wood,.75)
    for(const z of [-.55,.55,1.65])stop.bx(back+.4,.23,z,.32,.44,.05,dark,.5,.4)
    stop.bx(-.25,1.25,2.12,1.15,1.95,.14,dark,.4,.5);stop.bx(-.25,1.28,2.2,.98,1.62,.02,hex(0xf2f3ee),.25);stop.bx(-.25,1.28,2.04,.98,1.62,.02,hex(0x0a7a4f),.25)
    stop.bx(-.25,1.55,2.213,.8,.5,.01,hex(0x7ab800),.3);stop.bx(-.25,.95,2.213,.8,.06,.01,dark,.4);stop.bx(-.25,.82,2.213,.6,.05,.01,dark,.4)
    stop.bx(back+.03,1.5,-1.4,.02,.7,.5,hex(0xf4f4ef),.4)
    for (const d of [-2.1,2.1]) {
      const q=edge(s+4+d,1,2.32)
      obs.circle(q.x,q.z,.1,q.y+2.6,{kind:'pole'})
    }
  }
  stop.done(scene)
  geo.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),scene)
}

// Losa de 40 cm con juntas, manchas y piezas repuestas; en los cantos, bordillo de granito
export function slabs() {
  const m = new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92,envMapIntensity:.6})
  m.onBeforeCompile = s => {
    noise(s)
    s.vertexShader='varying vec3 wP;varying vec3 wN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwP=position;wN=normal;')
    s.fragmentShader=`varying vec3 wP;varying vec3 wN;
${NOISE}`+s.fragmentShader.replace('#include <map_fragment>',`{vec2 p=wP.xz;float px=fwidth(p.x)+fwidth(p.y);
 if(abs(wN.y)>.5){vec2 s=p/.4,g=abs(fract(s)-.5);float r=hh(floor(s)),j=smoothstep(.5-.02-px*1.3,.5-.006,max(g.x,g.y))*(1.-smoothstep(.05,.3,px));
  diffuseColor.rgb*=(.88+.2*r)*(.78+.34*vn(p*.35)+.12*vn(p*7.));if(r>.965)diffuseColor.rgb*=1.22;
  diffuseColor.rgb*=1.-.6*j;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.1,.065),smoothstep(.62,.86,vn(p*.6)*.6+vn(p*2.7)*.4)*.45);}
 else{float u=p.x+p.y*.73;diffuseColor.rgb*=(.85+.25*vn(vec2(u*6.,wP.y*14.)))*(1.-.5*smoothstep(.985,1.,abs(fract(u*.8)*2.-1.)));}}`)
  }
  m.customProgramCacheKey=()=>'losa'
  return m
}
