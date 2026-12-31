import * as T from '../../lib/three.module.js'
const clamp = (x,a,b)=>Math.max(a,Math.min(x,b))
export function grid(way,stage,slot) {
  const d = Math.sign(stage.b-stage.a)
  const s = stage.a + d*(Math.floor(slot/2)*6.5 + (slot%2)*1.5)
  const lane = Math.min(1.55,Math.max(1.14,way.at(s).hw-.98))
  return {s,u:(slot%2 ? -1 : 1)*d*lane}
}

// Velocidad objetivo según la curva que viene, con frenada anticipada y margen por piloto.
export function botStep(bot,way,stage,dt,wet,pack) {
  const d = Math.sign(stage.b-stage.a), p = way.at(bot.s,bot.u)
  let target = bot.pace*(wet ? .83 : 1)
  for (const dist of [0,10,24,44,68]) {
    const a=way.at(bot.s+d*dist), b=way.at(bot.s+d*(dist+12))
    const bend=Math.hypot(a.tx-b.tx,a.tz-b.tz)/12
    target=Math.min(target,Math.sqrt((wet?6:8)/Math.max(.001,bend)+dist*12))
  }
  target *= (bot.skill ?? 1)*(bot.turbo ? 1.24 : 1)
  bot.recto = target > bot.pace*(bot.skill ?? 1)*(wet ? .83 : 1)*.86
  if (bot.ko>0) { bot.ko=Math.max(0,bot.ko-dt); target=Math.min(target,8) }
  if (bot.lento>0) { bot.lento=Math.max(0,bot.lento-dt); target*=.5 }
  if (bot.inm>0) bot.inm-=dt
  const lane = Math.max(.25,Math.min(1.55,p.hw-1))
  let aim = bot.side*lane
  for (const other of pack) {
    if (other===bot || other.time) continue
    const gap = (other.s-bot.s)*d
    // una patrulla parada se rodea sin frenar
    if (other.estorbo) { if (gap>-3 && gap<34 && Math.abs(other.u-aim)<2.3) aim=other.u>0 ? -lane : lane; continue }
    if (gap<=0 || gap>18 || Math.abs(other.u-bot.u)>2) continue
    const clear = pack.every(o=>o===bot || o.time || Math.abs(o.s-bot.s)>7 || Math.abs(o.u+aim)>2)
    if (clear && lane>1.1 && gap>7) { bot.side *= -1; aim=-aim }
    if (gap<10) target=Math.min(target,Math.max(0,other.v+(gap-5)*2))
  }
  bot.v=clamp(bot.v+clamp(target-bot.v,-9*dt,bot.acc*(bot.turbo ? 2.3 : 1)*dt),0,62)
  bot.u=clamp(bot.u+clamp(aim-bot.u,-2*dt,2*dt)+bot.drift*dt,-lane,lane)
  bot.drift*=Math.exp(-4*dt)
  bot.s+=d*Math.min(Math.abs(stage.b-bot.s),bot.v*dt)
  const q=way.at(bot.s,bot.u), next=way.at(bot.s+d*2,bot.u)
  let yaw=Math.atan2(-q.tx*d,-q.tz*d)
  // trompo: una vuelta entera hacia el lado del golpe
  if (bot.ko>0) { const k=1-bot.ko/1.5; yaw-=(bot.lado||1)*Math.PI*2*k*k*(3-2*k) }
  bot.alza=(bot.alza||0)+((bot.turbo && bot.morro ? .3 : 0)-(bot.alza||0))*Math.min(1,dt*4)
  const rot=new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(next.y-q.y,2)+bot.alza,yaw,0,'YXZ'))
  return [q.x,q.y+.015+Math.sin(bot.alza)*1.35,q.z,...rot.toArray(),(bot.s-stage.a)/(stage.b-stage.a)]
}

// La física local usa las mismas cajas orientadas que el tráfico.
export function collisions(world,spec) {
  const near=world.obstacles, active=[]
  world.obstacles=(x,z)=>{
    const obs=near(x,z)
    if (!active.length) return obs
    return {...obs,boxes:[...(obs.boxes||[]),...active]}
  }
  const forward=new T.Vector3()
  return {
    clear(){ active.length=0 },
    dispose(){ active.length=0; world.obstacles=near },
    add(p) {
      const {x,y,z}=p.car.position
      forward.set(0,0,-1).applyQuaternion(p.car.quaternion).setY(0).normalize()
      const fx=forward.x,fz=forward.z,[width,height,length]=p.dim||spec.dim
      const body={x,z,w:0,vx:p.vx||0,vz:p.vz||0,push(jx,jz) {
        const dx=jx/spec.mass,dz=jz/spec.mass
        p.toque=(p.toque||0)+Math.hypot(dx,dz)
        body.vx+=dx
        body.vz+=dz
        if (p.bot) {
          p.v=clamp(p.v+dx*fx+dz*fz,0,58)
          p.drift=clamp(p.drift+(dz*fx-dx*fz)*p.dir,-10,10)
        }
      }}
      active.push({x,z,fx,fz,L:length/2-.05,W:width/2-.04,bot:y+.08,top:y+height,mu:.25,soft:.7,kind:'car',body})
    }
  }
}

// Copia solo la representación. userData contiene referencias a ruedas y texturas GPU.
// piel: { model, color } da al rival su propio color y una chapa entera; sin ella comparte los golpes y las luces del jugador
// los que hay en pista, para encenderles las luces de noche
export const GHOSTS = new Set()
export function ghost(source, name, height, piel) {
  const own = new Map()
  const skin = m => {
    if (!piel || !m.customProgramCacheKey().startsWith('df')) return m
    if (own.has(m)) return own.get(m)
    const c = m.clone(), brake = piel.model.lights.L?.brake
    c.userData = {}
    c.customProgramCacheKey = m.customProgramCacheKey
    c.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r)
      for (const k in s.uniforms) if (s.uniforms[k] === brake) s.uniforms[k] = {value:0}
      Object.assign(s.uniforms, {dfOn:{value:0}, dirt:{value:0}})
    }
    if (m.userData.b0 !== undefined) c.emissiveIntensity = m.userData.b0
    if (m === [piel.model.paint].flat()[0]) c.color.set(piel.color)
    own.set(m, c)
    return c
  }
  function mesh(o) {
    const target = o.isMesh ? new T.Mesh(o.geometry,Array.isArray(o.material) ? o.material.map(skin) : skin(o.material)) : new T.Group()
    target.position.copy(o.position)
    target.quaternion.copy(o.quaternion)
    target.scale.copy(o.scale)
    target.visible = o.visible
    for (const child of o.children) if (child.visible && (child.isMesh || child.children.length)) target.add(mesh(child))
    return target
  }
  const car = mesh(source)
  car.name = 'online-rival'
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#101519de'
  ctx.fillRect(0,0,512,96)
  ctx.fillStyle = '#ffcb36'
  ctx.font = 'bold 52px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(name,256,66,478)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const tag = new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
  tag.position.y = height+.56
  tag.scale.set(2.4,.45,1)
  car.add(tag)
  car.visible = false
  GHOSTS.add(car)
  return {car, tag, dispose(){GHOSTS.delete(car); car.removeFromParent(); map.dispose(); tag.material.dispose(); for (const m of own.values()) m.dispose()}}
}
