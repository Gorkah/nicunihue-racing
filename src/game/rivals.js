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
  const lane = Math.max(.25,Math.min(1.55,p.hw-1))
  let aim = bot.side*lane
  for (const other of pack) {
    if (other===bot || other.time) continue
    const gap = (other.s-bot.s)*d
    if (gap<=0 || gap>18 || Math.abs(other.u-bot.u)>2) continue
    const clear = pack.every(o=>o===bot || o.time || Math.abs(o.s-bot.s)>7 || Math.abs(o.u+aim)>2)
    if (clear && lane>1.1 && gap>7) { bot.side *= -1; aim=-aim }
    if (gap<10) target=Math.min(target,Math.max(0,other.v+(gap-5)*2))
  }
  bot.v=clamp(bot.v+clamp(target-bot.v,-9*dt,bot.acc*dt),0,58)
  bot.u=clamp(bot.u+clamp(aim-bot.u,-2*dt,2*dt)+bot.drift*dt,-lane,lane)
  bot.drift*=Math.exp(-4*dt)
  bot.s+=d*Math.min(Math.abs(stage.b-bot.s),bot.v*dt)
  const q=way.at(bot.s,bot.u), next=way.at(bot.s+d*2,bot.u)
  const yaw=Math.atan2(-q.tx*d,-q.tz*d)
  const rot=new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(next.y-q.y,2),yaw,0,'YXZ'))
  return [q.x,q.y+.015,q.z,...rot.toArray(),(bot.s-stage.a)/(stage.b-stage.a)]
}

// La física local usa las mismas cajas orientadas que el tráfico.
export function collisions(world,spec) {
  const near=world.obstacles, active=[], [width,height,length]=spec.dim
  world.obstacles=(x,z)=>{
    const obs=near(x,z)
    if (!active.length) return obs
    return {...obs,boxes:[...(obs.boxes||[]),...active]}
  }
  const forward=new T.Vector3()
  return {
    clear(){ active.length=0 },
    add(p) {
      const {x,y,z}=p.car.position
      forward.set(0,0,-1).applyQuaternion(p.car.quaternion).setY(0).normalize()
      const fx=forward.x,fz=forward.z
      const body={x,z,w:0,vx:p.vx||0,vz:p.vz||0,push(jx,jz) {
        const dx=jx/spec.mass,dz=jz/spec.mass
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
