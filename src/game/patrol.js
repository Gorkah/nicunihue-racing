// Una patrulla de la SPM: usa la física de los coches, decide su maniobra y acumula daños por impactos separados. El reparto de varias está en squad.js.
import { Car } from '../phys/car.js'
import { createCar, pose } from '../cars/car.js'
import { PATROL as SPEC } from '../cars/specs.js'
const { min, max, abs, sign, hypot, atan2, atan, sqrt } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), J = () => Math.random() - 0.5
const POST = 1140 // sitio de reserva, en la recta del edificio Eureka
const mod = (s, L) => ((s % L) + L) % L, LEN = SPEC.dim[2], GRIP = 1.32
export const ESCAPE_METRES = 120, ESCAPE_SECONDS = 5

// Solape de dos coches en planta. Devuelve la normal de la patrulla hacia el jugador, la profundidad y el punto.
function touch(a, b) {
  const box = (c, cut) => { const fl = hypot(c.R[2], c.R[8]) || 1, f = [-c.R[2] / fl, -c.R[8] / fl], o = c.origin(); return { x: o[0], y: o[1], z: o[2], f, r: [-f[1], f[0]], w: c.spec.dim[0] / 2 - 0.03, l: c.spec.dim[2] / 2 - cut } }, A = box(a, 0.03), B = box(b, 0.03 + (b.short || 0)), dx = A.x - B.x, dz = A.z - B.z
  if (abs(A.y - B.y) > 1.4 || hypot(dx, dz) > A.l + B.l + 1) return null
  let d = 9, n = null; for (const u of [A.f, A.r, B.f, B.r]) { const e = (q) => q.l * abs(q.f[0] * u[0] + q.f[1] * u[1]) + q.w * abs(q.r[0] * u[0] + q.r[1] * u[1]), k = dx * u[0] + dz * u[1], o = e(A) + e(B) - abs(k); if (o <= 0) return null; if (o < d) { d = o; const s = sign(k) || 1; n = [u[0] * s, u[1] * s] } }
  if (!n) return null // posición no válida: que actúe el rescate del juego
  let sx = 0, sz = 0, m = 0; for (const [p, q] of [[A, B], [B, A]]) for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = p.x + p.f[0] * p.l * i + p.r[0] * p.w * j, z = p.z + p.f[1] * p.l * i + p.r[1] * p.w * j, X = x - q.x, Z = z - q.z; if (abs(X * q.f[0] + Z * q.f[1]) < q.l + 0.05 && abs(X * q.r[0] + Z * q.r[1]) < q.w + 0.05) { sx += x; sz += z; m++ } }
  return { n, d, x: m ? sx / m : (A.x + B.x) / 2, y: A.y + 0.55, z: m ? sz / m : (A.z + B.z) / 2 }
}

export class Patrol {
  static async create(scene, W) { const m = await createCar(SPEC), tris = (o) => (o.geometry.index?.count || o.geometry.attributes.position.count) / 3
    // la sombra la hacen solo la chapa y los neumáticos: las otras ochenta piezas quedan dentro de ella
    const paint = new Set([m.paint].flat()), tyres = new Set(); for (const w of m.wheels) { let b = null; w.g.traverse((o) => { if (o.isMesh && (!b || tris(o) > tris(b))) b = o }); tyres.add(b) }
    const p0 = [], all = []; m.root.traverse((o) => o.isMesh && all.push(o)); m.root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o === paint || paint.has(o) || paint.has(o.material) || tyres.has(o); const q = o.material; if (!o.castShadow && tris(o) < 1300 && !q.map && !q.transparent && !q.emissive?.getHex()) p0.push(o) }); scene.add(m.root); const p = new Patrol(m, W); p.scene = scene; p.tyres = [...tyres]
    // piezas que a 13 m no se ven (medido pieza a pieza) y las que a 22 m apenas suman unos píxeles; si el modelo cambia, se dibuja entero
    if (all.length === PIECES) { const plain = (o) => !o.castShadow && !o.material.transparent && !o.material.emissive?.getHex(); p.inner = HIDDEN.map((i) => all[i]).filter((o) => !o.castShadow); p.small = [...new Set([...p0, ...all.filter((o, i) => i !== BAJOS && !HIDDEN.includes(i) && !p0.includes(o) && plain(o) && tris(o) > 3000)])] } else { p.inner = []; p.small = p0 } return p }
  constructor(m, W) {
    this.m = m; this.W = W; this.pr = {}; this.pl = {}; this.on = {}
    const P = this; this.skid = 0; this.stun = 0; this.R = W.way || W.road; this.d = 1; this.dir = 1
    // descolocada por un empujón, agarra la mitad: ahí es donde se la puede mandar contra algo
    this.world = { ground: W.ground, obstacles: W.obstacles, get grip() { return W.grip * (P.skid > 1.4 ? 0.26 : P.stun > 0 ? 0.6 : GRIP) } }; const c = (this.c = new Car(SPEC, this.world)); c.assist = 2; c.auto = true; this.state = 'off'
  }
  // velocidad máxima en cada punto según la curva, con frenada anticipada: una tabla por carretera y sentido
  static speeds(R) {
    let t = TOP.get(R); if (t) return t; const mu = SPEC.tyre.mu * GRIP * 0.8, base = new Float32Array(R.n); for (let i = 0; i < R.n; i++) { let k = 0; for (let j = -3; j <= 3; j++) k += abs(R.curv[clamp(i + j, 0, R.n - 1)]) / 7; base[i] = min(58, sqrt((mu * 9.81) / max(k, 1e-4))) }
    t = [-1, 1].map((d) => { const v = base.slice(), n = R.n; for (let k = 0; k < 2 * n; k++) { const i = d > 0 ? n - 1 - (k % n) : k % n, q = v[(i + d + n) % n]; v[i] = min(v[i], sqrt(q * q + 2 * mu * 5.6 * 2)) } return v }); TOP.set(R, t); return t
  }
  limit(s) { const R = this.R; return R.trail ? R.cap(s) : Patrol.speeds(R)[this.d > 0 ? 1 : 0][mod(Math.round(s / 2), R.n)] }
  bend(s) { const R = this.R; return R.trail ? 0 : abs(R.curv[mod(Math.round(s / 2), R.n)]) }
  // La coloca en un sitio. kind: 'acera' aparcada, 'salida' se te adelanta al verte venir, 'control' cruzada en tu carril, 'ronda' circulando
  reset(dir, { s = POST, kind = 'acera', R = this.W.way || this.W.road } = {}) {
    const c = this.c, h = R.at(s, 0, {}).hw, across = kind === 'control', p = R.at(s, dir * (kind === 'ronda' ? min(1.7, h * 0.5) : across ? min(1.9, h * 0.52) : h - 0.45), {}), g = { n: [0, 1, 0] }; this.W.ground(p.x, p.z, g, 0, p.y + 0.6); c.reset(p.x, g.h, p.z, atan2(-p.tx * dir, -p.tz * dir) + (across ? 0.95 : 0), g.n); c.repair(); c.impacts.length = 0; c.short = 0; c.frozen = true; Object.assign(c.input, { gas: 0, brake: 1, steer: 0, hand: 0, analog: true })
    if (this.rim) { const q = this.rim.q; q.free = false; q.g.rotation.order = 'XYZ'; this.m.root.add(q.g); this.rim = null }
    this.skid = 0; this.pr.R = this.pl.R = null; this.R = R; this.dir = this.d = dir; this.s0 = s; this.kind = kind; this.integrity = 100; this.escape = 0; this.dist = 999; this.clear = 1; this.cooldown = this.wall = this.stun = this.blame = this.lag = this.stuck = 0
    this.play = 'zaga'; this.pt = 0; this.hold = 2.5; this.side = 1; this.slam = 0; this.slams = 0; this.beside = 0; this.seen = this.missed = false; this.burst = this.emit = 0; c.bufaOn = false; c.bufa = 0; c.lastHit = -1
    this.gen = (this.gen || 0) + 1; this.by = this.quien = null; this.state = 'wait'; this.t = 0; this.live = 0.5; this.gap = 999; this.smoke = 0; this.blink = 0; this.low = 0; this.horn = 0; this.ev = []; this.m.root.visible = true; pose(c, this.m)
  }
  // sin sitio donde ponerla
  off() { this.reset(this.dir || 1); this.state = 'off'; this.live = 0; this.dist = 999; this.m.root.visible = false }
  get near() { return this.live > 0 }
  // un paso de física: solo cuando se mueve o hace falta asentarla
  // El muelle solo engancha un neumático apoyado y a la altura de la calzada.
  springHit(coils) {
    const c = this.c, speed = hypot(c.v[0], c.v[2])
    if (this.state !== 'chase' || this.skid > 0 || speed < 2.5 || c.frozen) return
    for (const l of coils) {
      if (l.used || l.t >= 18 || l.g < -1e8 || abs(l.x-c.p[0]) > 3 || abs(l.z-c.p[2]) > 3) continue
      for (const w of c.wheels) {
        if (!w.hit || w.broken || abs(l.y-w.cy) > .27 || (l.x-w.cx)**2 + (l.z-w.cz)**2 > .34**2) continue
        if (l.c) this.by = l.c
        const side = sign(w.x), force = min(1, speed / 25)
        this.skid = 2.35
        this.stun = 1.25
        this.blame = 4
        this.skidSide = side
        const kick = side * (2.8 + 4.2 * force)
        c.v[0] += kick * c.R[0]
        c.v[2] += kick * c.R[6]
        c.w[1] = -side * (2.4 + 2.1 * force)
        Object.assign(l, { used: true, rest: false, vy: 4, vx: -kick*c.R[0], vz: -kick*c.R[6], sq: .85, wb: 24 })
        return
      }
    }
  }
  step(dt, player, coils) {
    if (this.state === 'off') return
    this.skid = max(0, this.skid - dt)
    if (this.live > 0 && !this.eco) {
      this.c.step(dt)
      if (coils?.length) this.springHit(coils)
    }
    this.cooldown = max(0, this.cooldown - dt); this.wall = max(0, this.wall - dt); this.stun = max(0, this.stun - dt); this.blame = max(0, this.blame - dt)
    // player: el coche del jugador o, en carrera, la lista de todos los que corren
    let h = null
    if (this.dist < 14) for (const a of Array.isArray(player) ? player : (this.uno ||= [], this.uno[0] = player, this.uno)) if (!(this.eco && a.loroOn) && (h = touch(a, this.c))) { this.contact(h, a); break }
    this.clear = h ? 0 : this.clear + dt
  }
  // trail: en exploración no hay recorrido, sigue el rastro del jugador
  pursue(play = 'zaga', trail = null) {
    this.state = 'chase'; this.t = 0; this.live = 1; this.c.frozen = false; if (trail) { this.R = trail; this.d = 1 }
    this.go(play, 0.9); this.horn = 1.5; this.ev.push('go')
  }
  go(play, hold = 0) { this.play = play; this.pt = 0; this.hold = hold; this.slam = 0; this.slams = 0; this.beside = 0 }
  contact(h, a) {
    const b = this.c, [nx, nz] = h.n, attack = -a.v[0] * nx - a.v[2] * nz
    const vn = attack + b.v[0] * nx + b.v[2] * nz
    b.p[0] -= nx * h.d; b.p[2] -= nz * h.d; this.live = max(this.live, 4); b.frozen = false
    if (vn <= 0) return
    // Resolver el solape siempre, pero contar un solo impacto hasta separarse.
    const fresh = this.clear >= 0.22, active = this.state === 'chase' || this.state === 'wait'
    const k = active && fresh ? min(2.9, vn * 0.32) : 0
    const rebound = vn * (fresh ? 1.16 : 1) - k
    b.v[0] -= nx * rebound; b.v[2] -= nz * rebound
    a.v[0] += nx * k; a.v[2] += nz * k
    if (!active || !fresh || vn < 1.6) return
    if (this.state === 'wait' && !this.eco) { this.quien = a; this.pursue('zaga', this.trail) }
    const o = a.origin()
    a.w[1] += clamp(((h.z - o[2]) * nx - (h.x - o[0]) * nz) * k * 0.10, -0.22, 0.22)
    // si embiste ella, a ti te toca poco: la vuelta no se pierde por un golpe suyo
    a.impacts.push([min(attack < 1.1 ? 4 : 14, vn * 0.88), h.x, h.y, h.z, 'car'])
    // Si la SPM alcanza al jugador por detrás no se autodestruye. Un golpe
    // de costado, una embestida del jugador o una frenada fuerte sí cuentan.
    const side = abs(nx * b.R[0] + nz * b.R[6]) > 0.68
    const braking = a.input.brake > 0.6 && a.speed > 2 && vn > 8
    if (this.eco || (attack < 1.1 && !braking)) return // en una sala, los daños los lleva el anfitrión
    const damage = (vn - (side ? 1.7 : 3)) * (side ? 22 : 6.5) * (attack < 1.1 ? 0.65 : 1)
    if (damage < 8) return
    // El empujón la descoloca un momento: sale de lado y, si acaba contra algo, el derribo es tuyo
    const shove = min(side ? 3.2 : 1.6, vn * (side ? 0.6 : 0.2)); b.v[0] -= nx * shove; b.v[2] -= nz * shove
    this.stun = min(1.1, 0.4 + vn * 0.06); this.blame = 4; this.by = a; this.slam = 0
    b.w[1] += clamp(((h.x - b.p[0]) * nz - (h.z - b.p[2]) * nx) * vn * 0.06, -1.5, 1.5)
    this.damage(h, vn, min(vn < 16 ? 64 : 100, damage), 'hit')
  }
  // choque entre patrullas: se reparten el golpe. Si tú habías empujado a una, cuenta para las dos
  meet(q) {
    const a = this.c, b = q.c; if (this.state === 'off' || q.state === 'off' || hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) > 5) return; const h = touch(a, b); if (!h) return
    const [nx, nz] = h.n, vn = (b.v[0] - a.v[0]) * nx + (b.v[2] - a.v[2]) * nz; for (const [c, k] of [[a, 1], [b, -1]]) { c.p[0] += nx * h.d * 0.5 * k; c.p[2] += nz * h.d * 0.5 * k; if (vn > 0) { c.v[0] += nx * vn * 0.55 * k; c.v[2] += nz * vn * 0.55 * k } }
    this.live = max(this.live, 2); q.live = max(q.live, 2); const ok = (p) => p.state === 'chase' || p.state === 'wreck'; if (ok(this)) a.frozen = false; if (ok(q)) b.frozen = false
    if (vn > 2.5 && (this.blame > 0 || q.blame > 0)) { this.by = q.by = this.blame > 0 ? this.by : q.by; this.blame = q.blame = 3; this.damage({ ...h, n: [-nx, -nz] }, vn, (vn - 1.5) * 12, 'hit'); q.damage(h, vn, (vn - 1.5) * 12, 'hit') }
  }
  // el escudo del loro la despide: sale volando de lado y encaja medio derribo
  expel(vx, vz, w, up, at, v) {
    const b = this.c; if (this.state === 'wait') this.pursue('zaga', this.trail); b.frozen = false; this.live = max(this.live, 4); b.v[0] = vx; b.v[1] = max(b.v[1], up); b.v[2] = vz; b.w[1] = clamp(w, -3, 3); this.clear = 0; this.slam = 0
    if (this.state !== 'chase') return; this.stun = 1.1; this.blame = 4; const o = b.origin(), l = hypot(at.x - o[0], at.z - o[2]) || 1; this.cooldown = 0; this.damage({ ...at, n: [(at.x - o[0]) / l, (at.z - o[2]) / l] }, min(16, v), 52, 'hit')
  }
  damage(h, v, amount, cause) {
    const wall = cause === 'crash'; if (this.state !== 'chase' || (wall ? this.wall : this.cooldown) > 0) return
    if (wall) { this.wall = 0.55; if (this.blame > 0) cause = 'hit' } else this.cooldown = 0.55
    this.integrity = max(0, this.integrity - amount)
    if (this.integrity > 0) {
      if (!wall) this.dent(h, amount * 0.0025)
      return
    }
    this.wreck(h, v); this.ev.push(cause)
  }
  dent(h, D) {
    const c = this.c, L = c.lattice, p = c.inv(h.x - c.p[0], h.y - c.p[1], h.z - c.p[2]), n = c.inv(-h.n[0], 0, -h.n[1]), px = p[0], pz = p[2] + c.zcg - c.zoff
    for (let q = 0; q < 3; q++) { for (const a of L.surface) { const i = a * 3, d = hypot(L.rest[i] - px, (L.rest[i + 2] - pz) * 0.9), k = Math.exp(-((d / 1.05) ** 2)) * D * (0.75 + 0.5 * (((a * 7919) % 97) / 97)) / 3; if (k > 0.004) L.push(a, n[0] * k, -k * 0.25 + (L.rest[i + 1] > 0.9 ? k * 0.7 : 0), n[2] * k) } L.relax(2) } c.mech()
    return { px, pz }
  }
  wreck(h, v) {
    const c = this.c, { px, pz } = this.dent(h, min(0.58 + v * 0.03, 0.85))
    c.bufaOn = false; c.input.gas = 0; this.live = 4
    const w = c.wheels.reduce((a, b) => (hypot(b.x - px, b.z - pz) < hypot(a.x - px, a.z - pz) ? b : a)); w.flat = w.broken = true; this.lose(c.wheels.indexOf(w)); w.toe = 0.22 * w.sd; w.camber = -0.16 * w.sd; Object.assign(c.health, { engine: 0.08, coolant: 0 })
    // El golpe hace girar el chasis hacia el lado de la rueda perdida.
    c.w[1] += w.sd * (w.f ? -1 : 1) * min(1.35, v * 0.075)
    c.short = 0.3; this.state = 'wreck'; this.t = 0; this.smoke = 1; this.turn = (px > 0 ? 1 : -1) * 0.5; this.burst = 1; this.at = [h.x, h.y, h.z]
  }
  // la rueda más cercana al golpe sale rodando por su cuenta
  lose(i) {
    const q = this.m.wheels[i], c = this.c, w = c.wheels[i]; if (!this.scene || !q.g.parent) return; q.free = true; this.scene.add(q.g); this.rim = { q, t: 0, p: [w.cx, w.cy + 0.12, w.cz], v: [c.v[0] * 1.12 + c.R[0] * w.sd * 2.6, 3.4, c.v[2] * 1.12 + c.R[6] * w.sd * 2.6], tip: 0, a: 0, side: w.sd }
  }
  roll(dt) {
    const o = this.rim, r = SPEC.tyre.r; if (!o || o.t > 9) return; o.t += dt; const { p, v } = o, g = { n: [0, 1, 0] }, sp = hypot(v[0], v[2]); v[1] -= 9.81 * dt; for (let k = 0; k < 3; k++) p[k] += v[k] * dt; this.W.ground(p[0], p[2], g, 0, p[1]); const h = g.h + r * (1 - o.tip) + 0.11 * o.tip
    if (p[1] < h) { p[1] = h; if (v[1] < 0) v[1] = v[1] < -1 ? -v[1] * 0.45 : 0; const k = max(0, 1 - ((4.2 + 9 * o.tip) * dt) / max(sp, 0.1)); v[0] *= k; v[2] *= k; if (sp < 3.2) o.tip = min(1, o.tip + dt * (0.35 + o.tip * 3)) }
    if (sp > 0.3) o.yaw = atan2(-v[0], -v[2]); o.a += (sp / r) * dt; o.q.g.position.set(...p); o.q.g.rotation.set(0, o.yaw || 0, o.tip * 1.5 * o.side, 'YXZ'); o.q.spin.rotation.x = o.q.sd > 0 ? -o.a : o.a
  }
  // decide qué hacer: una vez por fotograma. `full`: ya hay bastantes persiguiendo
  update(dt, a, race, full = false) {
    const c = this.c, I = c.input; let R = this.R, d = this.d; this.t += dt; this.blink += dt; const oa = a.origin(), oc = c.origin(); this.dist = hypot(oa[0] - oc[0], oa[2] - oc[2])
    if (this.live > 0 && this.state !== 'chase') this.live -= dt; if (this.state === 'off') return
    const pr = this.pr, pl = this.pl, along = (x) => { const L = R.L; x = (x * d) % L; return x > L / 2 ? x - L : x < -L / 2 ? x + L : x }; let ahead, gap, v = max(0, c.speed)
    const locate = () => { R.project(c.p[0], c.p[2], pr, pr.R === R ? pr.i : -1, c.p[1]); R.project(a.p[0], a.p[2], pl, pl.R === R ? pl.i : -1, a.p[1]); if (!R.trail) { if (pr.d > 14) R.project(c.p[0], c.p[2], pr, -1, c.p[1]); if (pl.d > 14) R.project(a.p[0], a.p[2], pl) } pr.R = pl.R = R; ahead = this.ahead = along(pl.s - pr.s); gap = this.gap = ahead - (a.spec.dim[2] + LEN) / 2 }; locate()
    if (this.state === 'wait') {
      c.impacts.length = 0; const near = pl.d < 12 && a.speed > 4, T = this.trail; if (this.kind === 'ronda') this.cruise(pr, v)
      if (!race) return
      if (T) { // exploración: solo se fija en ti si pasas cerca y deprisa
        if (!full && a.speed > 12.5 && this.dist < 38) { T.project(c.p[0], c.p[2], pr); if (pr.d < 9 && T.end - pr.s > 6) this.pursue('zaga', T) } return
      }
      if (this.kind === 'control' && !this.seen && near && ahead < 0 && ahead > -30 - a.speed * 4) { this.seen = true; this.ev.push('control') }
      if (ahead > 70 && ahead < 400 && near) this.missed = true
      if (full || !near || this.missed) return
      if (ahead > (this.kind === 'control' ? 1 : 2) && ahead < 40) this.pursue()
      else if (this.kind === 'salida' && ahead < -8 && -ahead < 16 + a.speed * 2.1) this.pursue('tapar')
      else if (this.kind === 'ronda' && ahead < -8 && -ahead < 14 + max(0, a.speed - v) * 1.6) this.pursue('tapar')
      return
    }
    if (this.state === 'chase') {
      const av = max(0, (a.v[0] * pl.tx + a.v[2] * pl.tz) * d), lim = this.limit(pr.s + d * v * 0.1), half = pl0(R, pr), hp = pl0(R, pl)
      // solo ataca en recta y con el jugador estable: con una curva o una frenada cerca espera
      const at = (k) => pl.s + d * av * k, recta = (k) => this.bend(at(k)) < 0.016, still = abs(a.gforce[0]) < 0.45 && abs(a.w[1]) < 0.45 && abs(pl.u) < hp && recta(0) && recta(0.7) && recta(1.4) && (R.trail || this.limit(at(1.4)) > av * 0.86)
      if (still) this.dare = 0.7; else if (!still) this.dare = 0; const calm = (this.dare = (this.dare || 0) - dt) > 0
      this.pt += dt; this.hold -= dt; const P = this.play
      // Maniobras. zaga: detrás; topar: toque por detrás; lado: se empareja y embiste; pasar: adelanta; tapar: delante, estorbando; ceder: se aparta
      if (P === 'zaga') {
        if (ahead < -1) this.go(ahead < -LEN ? 'tapar' : 'ceder')
        else if (calm && this.hold <= 0 && gap < 14 && av > 7) { const q = Math.random(), wide = half > 2.9 && hp > 2.9; this.side = this.free || (abs(pl.u) < 0.4 ? sign(J()) || 1 : pl.u > 0 ? -1 : 1); this.go(!wide || q < 0.14 ? 'topar' : q < 0.64 ? 'lado' : 'pasar') }
      } else if (P === 'topar') { if (!calm || this.pt > 4 || this.clear < 0.1) this.go('zaga', 0.7 + Math.random()) }
      else if (P === 'lado') {
        const by = abs(ahead) < 1.7 && abs(pr.u - pl.u) < 3.1; this.beside = by ? this.beside + dt : 0
        if (this.slam > 0) { this.slam -= dt; if (this.slam <= 0 || !calm) { this.slam = 0; this.beside = -0.6; this.slams++ } }
        else if (calm && this.beside > 0.3) this.slam = 0.8
        if (this.slams > 2 || this.pt > 10 || (!calm && abs(ahead) > 2.5) || ahead > 15) this.go(ahead < -2 ? 'tapar' : 'zaga', 0.8 + Math.random() * 1.4)
      } else if (P === 'pasar') { if (ahead < -LEN - 3) this.go('tapar'); else if (this.pt > 7 || (!calm && ahead > 1)) this.go('zaga', 2.5) }
      else if (P === 'tapar') { if (ahead > 1) this.go('zaga', 1.5); else if (this.pt > 7.5 && calm) { this.side = pl.u > 0 ? -1 : 1; this.go('ceder') } }
      else if (P === 'ceder') { if (ahead > LEN) this.go('zaga', 1.5 + Math.random() * 1.5); else if (this.pt > 8 || !calm) this.go('tapar') }
      const p = this.play, room = max(0.4, half - 1.05), beside = clamp(pl.u + this.side * 2.35, -room, room)
      // carril y velocidad de cada maniobra
      this.lag += (clamp(pl.u, -room, room) - this.lag) * min(1, dt * 1.5); let lat, want
      if (p === 'lado') { lat = this.slam > 0 ? pl.u - this.side * 0.9 : beside; want = av + clamp(ahead * 1.1, -4, 8) }
      else if (p === 'pasar') { lat = beside; want = av + 9 }
      else if (p === 'tapar') { lat = this.t < 1.2 ? pr.u * 0.5 + d * 0.8 : calm ? this.lag : d * 1.2; const lead = -ahead; want = calm && this.pt > 2.6 && this.pt < 4 ? av * 0.72 : av + clamp((12 - lead) * 0.6, -6, 7); want = max(want, 5) }
      else if (p === 'ceder') { lat = this.side * min(room, abs(pl.u) + 2.6); want = max(4, av - 5) }
      else { const u = clamp(pl.u, -hp - 0.4, hp + 0.4), k = clamp((22 - gap) / 14, 0, 1); lat = d * 1.45 + (u - d * 1.45) * k; want = max(av, p === 'topar' ? 5 : 0) + (gap > 40 ? 20 : gap > 15 ? 15 : p === 'topar' ? (gap > 5 ? 8 : 5) : clamp((gap - 5) * 1.1, -6, 6)) }
      const T = this.W.traffic; if (T && this.slam <= 0 && !R.trail) { lat = T.dodge(R, pr.s, d, lat, v); want = min(want, T.limit + 2) }
      want = min(want, lim * (gap < 15 ? 1.06 : 1)); const e = want - v
      I.gas = e > 0 ? min(1, 0.25 + e * 0.5) : 0; I.brake = e < -0.8 ? min(1, -e * 0.22) : 0; c.bufaOn = e > 1.2; I.hand = 0
      const la = this.slam > 0 ? 5 + v * 0.24 : 5 + v * 0.38, t = this.point(pr.s + d * la, lat); let tx = t.x, tz = t.z
      if (p === 'topar' && gap > -0.6 && gap < 7 && abs(pl.u) < hp + 1.2) { const q = clamp((7 - gap) / 5, 0, 1), m = max(0.15, gap / max(2, v)), X = oa[0] + a.v[0] * m, Z = oa[2] + a.v[2] * m; tx += (X - tx) * q; tz += (Z - tz) * q }
      this.aim(tx, tz, v); if (this.stun > 0) { I.steer *= 0.15; I.gas = min(I.gas, 0.3) }
      if (this.skid > 1.4) { I.steer = this.skidSide; I.gas = 0; c.bufaOn = false }
      if ((this.horn -= dt) < -2.6) this.horn = gap < 30 ? 0.7 : 0.35
      // Si ha quedado contra una valla, maniobra marcha atrás antes de volver a apuntar al carril.
      this.low = v < 1.5 && gap > 8 && this.t > 2 ? this.low + dt : 0; this.stuck = v < 2 && (gap > 25 || (gap < -25 && this.dist > 90)) ? this.stuck + dt : 0
      if (this.low > 1.4) {
        I.gas = 0; I.brake = 0.85; I.steer *= -0.7; c.bufaOn = false
        if (this.low > 2.8) this.low = 0
      }
      let worst = null; const hard = this.blame > 0 ? 3 : 7
      for (const h of c.impacts) if (h[4] !== 'ground' && h[0] > hard && (!worst || h[0] > worst[0])) worst = h
      c.impacts.length = 0
      if (!worst && c.R[4] < 0.25) worst = [40, ...c.p]
      if (worst) {
        const [speed, x, y, z] = worst, n = c.sp || [0, 0]
        this.damage({ x, y, z, n: [-n[0], -n[1]] }, speed, this.blame > 0 ? (speed - 1.5) * 11 : min(65, (speed - 6) * 4), 'crash')
        if (this.state === 'wreck') return
      }
      // La distancia por la carretera evita contar como ventaja el ancho de una horquilla.
      this.escape = gap >= ESCAPE_METRES && this.dist > 55 ? this.escape + dt : 0
      if (this.escape >= ESCAPE_SECONDS || this.stuck > 20 || !race) {
        this.state = 'quit'; this.t = 0; this.live = 12; c.bufaOn = false; race && this.ev.push('lost')
      }
      return
    }
    // averiada o rendida: se deja caer hacia la cuneta y se para
    c.bufaOn = false; I.gas = 0; I.hand = 0; I.brake = this.state === 'wreck' ? (this.t < 0.5 ? 0.15 : 0.5) : 0.4; c.impacts.length = 0
    if (this.state === 'wreck' && this.t < 0.9) I.steer = this.turn; else { const t = this.point(pr.s + d * 12, d * (pl0(R, pr) - 0.3)), o = c.inv(t.x - c.p[0], 0, t.z - c.p[2]); I.steer = clamp(atan2(o[0], max(1, -o[2])) * 1.2, -0.6, 0.6) }
    if (v < 0.4 && abs(c.w[1]) < 0.1 && this.t > 1) { c.frozen = true; I.brake = 1; this.live = min(this.live, 0.6) } else this.live = max(this.live, 1)
  }
  point(s, u) { const R = this.R; return R.at(R.trail ? s : clamp(mod(s, R.L), 2, R.L - 2.1), u, {}) }
  aim(x, z, v) { const c = this.c, o = c.inv(x - c.p[0], 0, z - c.p[2]), L = max(4, hypot(o[0], o[2])), ang = atan2(o[0], max(0.5, -o[2])), del = atan((2 * SPEC.wheelbase * Math.sin(ang)) / L) * (1 + v * v * 0.0011); c.input.steer = clamp(del / (SPEC.lockAngle * (0.42 + 0.58 / (1 + v * 0.05))), -1, 1) }
  // de ronda a 40 km/h por su carril; lejos del jugador no gasta física
  cruise(pr, v) {
    const c = this.c, I = c.input, d = this.d; if (this.dist > 230) { c.frozen = true; return } c.frozen = false; this.live = 1; const h = pl0(this.R, pr); let lat = d * min(1.75, h * 0.5), want = min(11, this.limit(pr.s + d * 6)); const T = this.W.traffic; if (T) { lat = T.dodge(this.R, pr.s, d, lat, v); want = min(want, T.limit) }
    const e = want - v; I.gas = e > 0 ? min(0.7, 0.15 + e * 0.25) : 0; I.brake = e < -0.6 ? min(0.8, -e * 0.25) : 0; const t = this.point(pr.s + d * (5 + v * 0.45), lat); this.aim(t.x, t.z, v)
  }
  // eye: posición de la cámara, para dibujar solo lo que se aprecia desde ahí
  sync(eye) {
    if (this.state === 'off') return; const o = this.c.p, far = eye ? hypot(eye.x - o[0], eye.y - o[1], eye.z - o[2]) : this.dist, vis = (this.m.root.visible = far < 420); if (!vis) return
    const lod = far < 9 ? 0 : far < 22 ? 1 : 2; if (this.small && lod !== this.lod) { this.lod = lod; for (const q of this.small) q.visible = lod < 2; for (const q of this.inner) q.visible = lod < 1; for (const q of this.tyres) q.castShadow = lod < 2 } if (this.live > 0 || this.dist < 14) pose(this.c, this.m)
    const L = this.m.lights, on = this.state !== 'wait' || this.kind === 'control', f = this.blink % 0.62, stop = this.c.input.brake > 0.05 && on; L.beacon.forEach((q, i) => (q.emissiveIntensity = on && this.state !== 'quit' ? (i ? f > 0.31 && f < 0.47 : f < 0.16) ? 9 : 0.4 : 0.15)); for (const q of L.brake) q.emissiveIntensity = (q.userData.b0 ??= q.emissiveIntensity) + (stop ? q.userData.brake || 2 : 0); for (const q of L.head) q.emissiveIntensity = on && this.state !== 'wreck' ? 6 : 0
  }
  effects(parts, dt) {
    if (this.state === 'off') return; this.roll(dt); if (this.dist > 160) return; const c = this.c, R = c.R, o = c.origin(), pt = (x, y, z) => [o[0] + R[0] * x + R[1] * y + R[2] * z, o[1] + R[3] * x + R[4] * y + R[5] * z, o[2] + R[6] * x + R[7] * y + R[8] * z]
    if (this.burst) { // trozos de faro, plástico y pintura, y el primer golpe de vapor
      this.burst = 0; const [x, y, z] = this.at; for (let i = 0; i < 34; i++) { const g = [0.9, 0.05, 0.05, 0.55][i % 4]; parts.add(x + J() * 0.5, y + J() * 0.5, z + J() * 0.5, c.v[0] * 0.7 + J() * 6, 1 + Math.random() * 4, c.v[2] * 0.7 + J() * 6, i % 7 ? g : 1, i % 7 ? g : 0.4, i % 7 ? g : 0.05, 1, 0.035 + Math.random() * 0.04, 0, 0.7 + Math.random() * 0.7, 9.8) } for (let i = 0; i < 16; i++) parts.add(x + J(), y + 0.3, z + J(), c.v[0] * 0.5 + J() * 3, 1 + Math.random() * 2, c.v[2] * 0.5 + J() * 3, 0.1, 0.1, 0.11, 0.4, 0.45, 2.4, 1.4 + Math.random())
      for (let i = 0; i < 26; i++) parts.add(x + J() * 0.9, y + 0.2 + J() * 0.4, z + J() * 0.9, c.v[0] * 0.97 + J() * 11, 1.5 + Math.random() * 4, c.v[2] * 0.97 + J() * 11, 8, 3.2, 0.6, 0.95, 0.04, 0, 0.42 + Math.random() * 0.4, 9.8, 1)
    }
    this.emit = (this.emit || 0) + dt; if (this.emit < 0.02) return; this.emit = 0
    if (this.smoke > 0 && Math.random() < 0.25 + 0.6 * this.smoke) { const p = pt(J() * 0.9, 0.95, -1.75 + J() * 0.5), k = this.t < 2.2 || this.t % 3 > 1.6 ? 0.07 : 0.8; parts.add(...p, c.v[0] * 0.55 + J() * 0.6, 1.5 + Math.random(), c.v[2] * 0.55 + J() * 0.6, k, k, k * 1.02, 0.34 * (0.4 + this.smoke), 0.32, 1.7, 1.7 + Math.random()); if (this.t > 5) this.smoke = max(0.3, this.smoke - 0.004) }
    for (const w of c.wheels) if (this.live > 0 && w.hit && (w.broken ? abs(c.speed) > 2 : w.sig > 1.3 && w.slip > 3) && Math.random() < 0.4) parts.add(w.cx, w.cy + 0.08, w.cz, c.v[0] * 0.2 + J(), 0.5, c.v[2] * 0.2 + J(), 0.7, 0.71, 0.73, 0.13, 0.3, 1.6, 1.3)
    if (this.live > 0) for (const w of c.wheels) if (w.broken && abs(c.speed) > 3) for (let i = 0; i < 2; i++) parts.add(w.cx, w.cy + 0.05, w.cz, c.v[0] * 0.5 + J() * 3, Math.random() * 2.5, c.v[2] * 0.5 + J() * 3, 5, 2.4, 0.6, 1, 0.022, 0, 0.4, 9.8, 1)
  }
}
// BAJOS: los dos parachoques y los faldones van en una sola pieza, que se dibuja a cualquier distancia
const PIECES = 92, BAJOS = 9, HIDDEN = [1, 2, 3, 4, 5, 6, 7, 8, 22, 23, 27, 28, 30, 34, 41, 45, 46, 48, 50, 51, 52, 53, 54, 56, 57, 59, 61, 62, 63, 64, 65, 66, 67, 69, 71, 72, 73, 74, 75, 77, 78, 79, 80, 81, 82, 83, 85, 87, 88, 89, 90, 91]
const pl0 = (R, p) => (R.trail ? 3.2 : R.lerp(R.w, p.i, p.f) / 2), TOP = new WeakMap()
