// Escolta del i30 N. El rastro sirve también fuera del circuito, en exploración libre.
const { hypot, abs, atan2, sin, cos, min, max } = Math
const clamp = (x,a,b) => max(a,min(b,x))

export function collectBill(car, bills) {
  if (car.bus || car.guard || car.loose || car.hop > 0) return false
  const { fx, fz, W, L } = car.box
  for (const note of bills) {
    if (note.t >= 14 || note.y < car.y - .24 || note.y > car.y + car.spec.dim[1] + .18) continue
    const x = note.x-car.x, z = note.z-car.z
    if (abs(x*fx+z*fz) > L+.16 || abs(z*fx-x*fz) > W+.16) continue
    note.t = 14
    car.guard = true
    car.over = null
    car.target = null
    return true
  }
  return false
}

export class Escort {
  constructor() { this.path = [] }
  update(player, cars, bills, hunt) {
    const [x,y,z] = player.origin(), path = this.path, last = path.at(-1)
    const dist = last ? hypot(x-last.x,z-last.z) : 0
    if (dist > 50) path.length = 0
    if (!path.length || dist >= 2) {
      path.push({x,y,z,s:(last?.s || 0)+dist})
      if (path.length > 200) path.shift()
    }
    const used = new Set()
    let joined = false, slot = 0
    for (const c of cars) {
      if (!c.on) continue
      if (collectBill(c,bills)) joined = true
      if (!c.guard || (c.loose && c.rest <= .8)) continue
      let best = Infinity
      const previous = c.target
      c.target = null
      for (const u of hunt) {
        const p = u.c.p, d = hypot(p[0]-c.x,p[2]-c.z)
        if (d > 180 || abs(p[1]-c.y) > 2.4+d*.18) continue
        const score = d + (used.has(u)?90:0) - (u===previous?12:0)
        if (score < best) { best=score; c.target=u }
      }
      if (c.target) used.add(c.target)
      else c.slot = slot++
    }
    return joined
  }

  drive(c, player, dt) {
    const path = this.path, o = player.origin(), target = c.target
    const speed = hypot(player.v[0],player.v[2])
    let x,z,want
    if (target) {
      const {p,v} = target.c, range = hypot(p[0]-c.x,p[2]-c.z)
      const lead = min(.55,range/68)
      x = p[0]+v[0]*lead
      z = p[2]+v[2]*lead
      want = 76
    } else {
      const gap = 14+9*c.slot, goal = path.at(-1).s-gap
      let i = path.length-1, best = Infinity
      for (let j=i;j>=0;j--) {
        const p = path[j], d = hypot(c.x-p.x,c.z-p.z,c.y-p.y)
        if (d<best) { best=d; i=j }
      }
      const error = goal-path[i].s
      want = clamp(speed+error*1.6+best*.65,0,65)
      const ahead = min(goal,path[i].s+clamp(5+c.v*.28,6,20))
      while (i>0 && path[i].s>ahead) i--
      while (i<path.length-1 && path[i].s<ahead) i++
      x=path[i].x; z=path[i].z
      if (hypot(x-c.x,z-c.z)<2 && speed<1) want=0
      if (hypot(o[0]-c.x,o[2]-c.z)<gap-2) want=min(want,max(0,speed-6))
    }
    // Si el jugador queda entre la escolta y la patrulla, pasar por un lado.
    const dx=o[0]-c.x,dz=o[2]-c.z,d=hypot(dx,dz)
    if (d<18 && dx*(x-o[0])+dz*(z-o[2])>0) {
      const side = dx*(z-c.z)-dz*(x-c.x)>0 ? 1 : -1
      x=o[0]-side*dz*4/max(d,1); z=o[2]+side*dx*4/max(d,1)
    }
    const angle = atan2(c.x-x,c.z-z)-c.yaw, turn = atan2(sin(angle),cos(angle))
    if (abs(turn)>1.05) want=min(want,7)
    else want*=1-.68*abs(turn)
    const rate = clamp(turn/max(dt,.001),-5,5)
    c.yaw+=rate*dt
    c.frame()
    const toPlayer=dx*c.box.fx+dz*c.box.fz
    if (toPlayer>0 && d<15 && abs(dx*c.box.fz-dz*c.box.fx)<2.7)
      want=min(want,max(0,(toPlayer-5)*2+player.v[0]*c.box.fx+player.v[2]*c.box.fz))
    c.stopOn=want<c.v-1
    c.v=max(0,c.v+clamp(want-c.v,-62*dt,(target?49:23)*dt))
    c.vx=c.box.fx*c.v; c.vz=c.box.fz*c.v; c.w=0
    c.blink=3
    c.near=true
  }
}

// Comprobar el contacto a la frecuencia de la física para no saltarse el impacto.
export function ram(c) {
  const u=c.target
  if (u?.state!=='chase') return
  const {p,v}=u.c, dx=p[0]-c.x, dz=p[2]-c.z, b=c.box
  if (abs(p[1]-c.y)>1.8 || hypot(dx,dz)>b.L+2.2) return
  const front=dx*b.fx+dz*b.fz
  if (front<0 || abs(dx*b.fz-dz*b.fx)>b.W+1) return
  const closing=c.v-v[0]*b.fx-v[2]*b.fz
  if (closing<5) return
  const force=min(26,closing*.7), side=dx*b.fz-dz*b.fx>0?1:-1
  const at={x:c.x+b.fx*b.L,y:c.y+.65,z:c.z+b.fz*b.L}
  u.expel(v[0]+force*b.fx,v[2]+force*b.fz,side*3,3.8,at,closing)
  if (closing>=16 && u.state==='chase') {
    u.cooldown=0
    u.damage({...at,n:[b.fx,b.fz]},closing,55,'hit')
  }
  c.target=null
  c.v*=.24
  c.vx=c.v*b.fx; c.vz=c.v*b.fz
}
