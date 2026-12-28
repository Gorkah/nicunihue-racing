// La patrulla del Eureka usa la física de los coches y acumula daños por impactos separados.
import { Car } from '../phys/car.js'
import { createCar, pose } from '../cars/car.js'
import { PATROL as SPEC } from '../cars/specs.js'
const { min, max, abs, sign, hypot, atan2, atan, sqrt } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), J = () => Math.random() - 0.5
const POST = 1140 // metro del circuito donde espera, en la recta del edificio Eureka
export const ESCAPE_METRES = 120, ESCAPE_SECONDS = 5

// Solape de dos coches en planta. Devuelve la normal de la patrulla hacia el jugador, la profundidad y el punto.
function touch(a, b) {
  const box = (c, cut) => { const fl = hypot(c.R[2], c.R[8]) || 1, f = [-c.R[2] / fl, -c.R[8] / fl], o = c.origin(); return { x: o[0], y: o[1], z: o[2], f, r: [-f[1], f[0]], w: c.spec.dim[0] / 2 - 0.03, l: c.spec.dim[2] / 2 - cut } }, A = box(a, 0.03), B = box(b, 0.03 + (b.short || 0)), dx = A.x - B.x, dz = A.z - B.z
  if (abs(A.y - B.y) > 1.4 || hypot(dx, dz) > A.l + B.l + 1) return null
  let d = 9, n = null; for (const u of [A.f, A.r, B.f, B.r]) { const e = (q) => q.l * abs(q.f[0] * u[0] + q.f[1] * u[1]) + q.w * abs(q.r[0] * u[0] + q.r[1] * u[1]), k = dx * u[0] + dz * u[1], o = e(A) + e(B) - abs(k); if (o <= 0) return null; if (o < d) { d = o; const s = sign(k) || 1; n = [u[0] * s, u[1] * s] } }
  let sx = 0, sz = 0, m = 0; for (const [p, q] of [[A, B], [B, A]]) for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = p.x + p.f[0] * p.l * i + p.r[0] * p.w * j, z = p.z + p.f[1] * p.l * i + p.r[1] * p.w * j, X = x - q.x, Z = z - q.z; if (abs(X * q.f[0] + Z * q.f[1]) < q.l + 0.05 && abs(X * q.r[0] + Z * q.r[1]) < q.w + 0.05) { sx += x; sz += z; m++ } }
  return { n, d, x: m ? sx / m : (A.x + B.x) / 2, y: A.y + 0.55, z: m ? sz / m : (A.z + B.z) / 2 }
}

export class Patrol {
  static async create(scene, W) { const m = await createCar(SPEC), tris = (o) => (o.geometry.index?.count || o.geometry.attributes.position.count) / 3
    // la sombra la hacen solo la chapa y los neumáticos: las otras ochenta piezas quedan dentro de ella
    const paint = new Set([m.paint].flat()), tyres = new Set(); for (const w of m.wheels) { let b = null; w.g.traverse((o) => { if (o.isMesh && (!b || tris(o) > tris(b))) b = o }); tyres.add(b) }
    const p0 = []; m.root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o === paint || paint.has(o) || paint.has(o.material) || tyres.has(o); const q = o.material; if (!o.castShadow && tris(o) < 1300 && !q.map && !q.transparent && !q.emissive?.getHex()) p0.push(o) }); scene.add(m.root); const p = new Patrol(m, W); p.scene = scene; p.small = p0; return p }
  constructor(m, W) {
    this.m = m; this.W = W; this.pr = {}; this.pl = {}; this.on = {}
    this.world = { ground: W.ground, obstacles: W.obstacles, get grip() { return W.grip * 1.22 } }; const c = (this.c = new Car(SPEC, this.world)); c.assist = 2; c.auto = true
    // velocidad máxima en cada punto según la curva, con frenada anticipada, una tabla por sentido
    const R = W.road, mu = SPEC.tyre.mu * 1.22 * 0.8, base = new Float32Array(R.n); for (let i = 0; i < R.n; i++) { let k = 0; for (let j = -3; j <= 3; j++) k += abs(R.curv[clamp(i + j, 0, R.n - 1)]) / 7; base[i] = min(58, sqrt((mu * 9.81) / max(k, 1e-4))) }
    this.top = [-1, 1].map((d) => { const v = base.slice(), n = R.n; for (let k = 0; k < 2 * n; k++) { const i = d > 0 ? n - 1 - (k % n) : k % n, q = v[(i + d + n) % n]; v[i] = min(v[i], sqrt(q * q + 2 * mu * 5.6 * 2)) } return v }); this.state = 'off'
  }
  // vuelve a aparcar, pegada al bordillo derecho del sentido de la marcha
  reset(dir) {
    const c = this.c, R = this.W.road, h = R.at(POST, 0, {}).hw, p = R.at(POST, dir * (h - 0.55), {}), g = { n: [0, 1, 0] }; this.W.ground(p.x, p.z, g, 0); c.reset(p.x, g.h, p.z, atan2(-p.tx * dir, -p.tz * dir), g.n); c.repair(); c.impacts.length = 0; c.short = 0; c.frozen = true; Object.assign(c.input, { gas: 0, brake: 1, steer: 0, hand: 0, analog: true })
    if (this.rim) { const q = this.rim.q; q.free = false; q.g.rotation.order = 'XYZ'; this.m.root.add(q.g); this.rim = null }
    this.integrity = 100; this.escape = 0; this.dist = 999; this.clear = 1; this.cooldown = 0
    this.lane = this.flank = this.retry = this.dare = this.burst = this.emit = 0; c.bufaOn = false; c.bufa = 0; c.lastHit = -1
    this.dir = dir; this.state = 'wait'; this.t = 0; this.live = 0.5; this.gap = 999; this.smoke = 0; this.blink = 0; this.seen = 0; this.low = 0; this.horn = 0; this.ev = []; this.m.root.visible = true; pose(c, this.m)
  }
  // en las otras rutas no sale
  off() { this.reset(this.dir || 1); this.state = 'off'; this.live = 0; this.dist = 999; this.m.root.visible = false }
  get near() { return this.live > 0 }
  // un paso de física: solo cuando se mueve o hace falta asentarla
  step(dt, player) {
    if (this.state === 'off') return
    if (this.live > 0) this.c.step(dt)
    this.cooldown = max(0, this.cooldown - dt)
    const h = this.dist < 14 && touch(player, this.c)
    if (h) { this.contact(h, player); this.clear = 0 }
    else this.clear += dt
  }
  pursue() {
    this.state = 'chase'; this.t = 0; this.live = 1; this.c.frozen = false
    this.horn = 1.5; this.ev.push('go')
  }
  contact(h, a) {
    const b = this.c, [nx, nz] = h.n, attack = -a.v[0] * nx - a.v[2] * nz
    const vn = attack + b.v[0] * nx + b.v[2] * nz
    b.p[0] -= nx * h.d; b.p[2] -= nz * h.d; this.live = max(this.live, 4); b.frozen = false
    if (vn <= 0) return
    // Resolver el solape siempre, pero contar un solo impacto hasta separarse.
    const fresh = this.clear >= 0.22, active = this.state === 'chase' || this.state === 'wait'
    const k = active && fresh ? min(2.6, vn * 0.28) : 0
    const rebound = vn * (fresh ? 1.16 : 1) - k
    b.v[0] -= nx * rebound; b.v[2] -= nz * rebound
    a.v[0] += nx * k; a.v[2] += nz * k
    if (!active || !fresh || vn < 1.6) return
    if (this.state === 'wait') this.pursue()
    const o = a.origin()
    a.w[1] += clamp(((h.z - o[2]) * nx - (h.x - o[0]) * nz) * k * 0.10, -0.22, 0.22)
    a.impacts.push([min(14, vn * 0.88), h.x, h.y, h.z, 'car'])
    // Si la SPM alcanza al jugador por detrás no se autodestruye. Un golpe
    // de costado, una embestida del jugador o una frenada fuerte sí cuentan.
    const side = abs(nx * b.R[0] + nz * b.R[6]) > 0.68
    const braking = a.input.brake > 0.6 && a.speed > 2 && vn > 8
    if (attack < 2 && !braking) return
    const damage = (vn - (side ? 3 : 4.5)) * (side ? 6.5 : 4.6) * (attack < 2 ? 0.65 : 1)
    if (damage < 4) return
    b.w[1] += clamp(((h.x - b.p[0]) * nz - (h.z - b.p[2]) * nx) * vn * 0.027, -0.65, 0.65)
    this.damage(h, vn, min(64, damage), 'hit')
  }
  damage(h, v, amount, cause) {
    if (this.state !== 'chase' || this.cooldown > 0) return
    this.cooldown = 0.55
    this.integrity = max(0, this.integrity - amount)
    if (this.integrity > 0) {
      if (cause === 'hit') this.dent(h, amount * 0.0025)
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
    const o = this.rim, r = SPEC.tyre.r; if (!o || o.t > 9) return; o.t += dt; const { p, v } = o, g = { n: [0, 1, 0] }, sp = hypot(v[0], v[2]); v[1] -= 9.81 * dt; for (let k = 0; k < 3; k++) p[k] += v[k] * dt; this.W.ground(p[0], p[2], g, 0); const h = g.h + r * (1 - o.tip) + 0.11 * o.tip
    if (p[1] < h) { p[1] = h; if (v[1] < 0) v[1] = v[1] < -1 ? -v[1] * 0.45 : 0; const k = max(0, 1 - ((4.2 + 9 * o.tip) * dt) / max(sp, 0.1)); v[0] *= k; v[2] *= k; if (sp < 3.2) o.tip = min(1, o.tip + dt * (0.35 + o.tip * 3)) }
    if (sp > 0.3) o.yaw = atan2(-v[0], -v[2]); o.a += (sp / r) * dt; o.q.g.position.set(...p); o.q.g.rotation.set(0, o.yaw || 0, o.tip * 1.5 * o.side, 'YXZ'); o.q.spin.rotation.x = o.q.sd > 0 ? -o.a : o.a
  }
  // decide qué hacer: una vez por fotograma
  update(dt, a, race) {
    const c = this.c, I = c.input, R = this.W.road, d = this.dir; this.t += dt; this.blink += dt; const oa = a.origin(), oc = c.origin(); this.dist = hypot(oa[0] - oc[0], oa[2] - oc[2])
    if (this.live > 0 && this.state !== 'chase') this.live -= dt; if (this.state === 'off') return
    R.project(c.p[0], c.p[2], this.pr); R.project(a.p[0], a.p[2], this.pl); const pr = this.pr, pl = this.pl, along = (x) => { const L = R.L; x = (x * d) % L; return x > L / 2 ? x - L : x < -L / 2 ? x + L : x }, ahead = along(pl.s - pr.s), gap = (this.gap = ahead - (a.spec.dim[2] + SPEC.dim[2]) / 2), v = max(0, c.speed)
    if (this.state === 'wait') { c.impacts.length = 0; if (race && ahead > 2 && ahead < 40 && pl.d < 12 && a.speed > 4) this.pursue(); return }
    if (this.state === 'chase') {
      const av = max(0, (a.v[0] * pl.tx + a.v[2] * pl.tz) * d), i = clamp(Math.round(pr.s / 2), 0, R.n - 1), lim = this.top[d > 0 ? 1 : 0][(i + d * Math.round(v * 0.05) + R.n) % R.n]
      // solo toca en recta: con una curva o una frenada cerca se queda a rebufo, para no arruinar la vuelta
      const far = this.top[d > 0 ? 1 : 0], look = (k) => far[(((pl.i + d * Math.round((av * k) / 2)) % R.n) + R.n) % R.n], recta = (k) => abs(R.curv[(((pl.i + d * Math.round((av * k) / 2)) % R.n) + R.n) % R.n]) < 0.012, still = abs(a.gforce[0]) < 0.3 && abs(a.w[1]) < 0.35 && abs(pl.u) < pl0(R, pl) && recta(0) && recta(0.7) && recta(1.4) && look(0) > av * 1.04 && look(1.4) > av * 1.04
      if (still && look(2.6) > av * 1.04) this.dare = 1.6; else if (!still) this.dare = 0; const calm = (this.dare = (this.dare || 0) - dt) > 0
      // Abre la trayectoria para emparejarse en las rectas. Mantén el lado elegido
      // hasta dejar sitio para volver detrás, incluso si el jugador cambia de carril.
      this.retry -= dt
      if (calm && this.retry <= 0 && gap < 6 && gap > -1 && av > 7 && pl0(R, pr) > 3.25) {
        this.lane = pl.u > 0 ? -1 : 1
        this.flank = 4.5; this.retry = 10
      }
      this.flank = calm ? max(0, this.flank - dt) : 0
      const wide = this.flank > 0 || (gap < -0.5 && this.lane && abs(pr.u - pl.u) > 1)
      const close = gap > 40 ? 15 : gap > 15 ? 12 : calm ? (gap > 5 ? 7 : 4) : clamp((gap - 4.5) * 1.1, -6, 6), want = min(lim * (gap < 15 ? 1.06 : 0.93), this.flank > 0 ? av + clamp(gap + 5.2, -3, 5) : gap < -1 ? max(3, av - 3) : max(av, calm ? 5 : 0) + close), e = want - v
      I.gas = e > 0 ? min(1, 0.25 + e * 0.5) : 0; I.brake = e < -0.8 ? min(1, -e * 0.22) : 0; c.bufaOn = e > 1.2
      // de lejos sigue el carril; de cerca apunta a la zaga del jugador
      const la = 5 + v * 0.38, u = clamp(pl.u, -pl0(R, pl) - 0.4, pl0(R, pl) + 0.4), k = clamp((22 - gap) / 14, 0, 1), lat = wide ? this.lane * min(2, pl0(R, pr) - 1.2) : gap < 0 && this.t < 3 ? d * (pl0(R, pr) - 0.8) : d * 1.45 + (u - d * 1.45) * k, s = (((pr.s + d * la) % R.L) + R.L) % R.L, t = R.at(clamp(s, 2, R.L - 2.1), this.W.traffic ? this.W.traffic.dodge(R, pr.s, d, lat, v) : lat, {}); let tx = t.x, tz = t.z
      if (!wide && calm && gap > -0.6 && gap < 7 && abs(pl.u) < pl0(R, pl) + 1.2) { const q = clamp((7 - gap) / 5, 0, 1), m = max(0.15, gap / max(2, v)), X = oa[0] + a.v[0] * m, Z = oa[2] + a.v[2] * m; tx += (X - tx) * q; tz += (Z - tz) * q }
      const o = c.inv(tx - c.p[0], 0, tz - c.p[2]), L = max(4, hypot(o[0], o[2])), ang = atan2(o[0], max(0.5, -o[2])), del = atan((2 * SPEC.wheelbase * Math.sin(ang)) / L) * (1 + v * v * 0.0011); I.steer = clamp(del / (SPEC.lockAngle * (0.42 + 0.58 / (1 + v * 0.05))), -1, 1)
      if ((this.horn -= dt) < -2.6) this.horn = gap < 30 ? 0.7 : 0.35
      // Si ha quedado contra una valla, maniobra marcha atrás antes de volver a apuntar al carril.
      this.low = v < 1.5 && gap > 8 && this.t > 2 ? this.low + dt : 0
      if (this.low > 1.4) {
        I.gas = 0; I.brake = 0.85; I.steer *= -0.7; c.bufaOn = false
        if (this.low > 2.8) this.low = 0
      }
      let worst = null
      for (const h of c.impacts) if (h[4] !== 'ground' && h[0] > 7 && (!worst || h[0] > worst[0])) worst = h
      c.impacts.length = 0
      if (worst) {
        const [speed, x, y, z] = worst, n = c.sp || [0, 0]
        this.damage({ x, y, z, n: [-n[0], -n[1]] }, speed, min(65, (speed - 6) * 4), 'crash')
        if (this.state === 'wreck') return
      }
      // La distancia por la carretera evita contar como ventaja el ancho de una horquilla.
      this.escape = gap >= ESCAPE_METRES && this.dist > 55 ? this.escape + dt : 0
      if (this.escape >= ESCAPE_SECONDS || !race) {
        this.state = 'quit'; this.t = 0; this.live = 12; c.bufaOn = false; race && this.ev.push('lost')
      }
      return
    }
    // averiada o rendida: se deja caer hacia la cuneta y se para
    c.bufaOn = false; I.gas = 0; I.hand = 0; I.brake = this.state === 'wreck' ? (this.t < 0.5 ? 0.15 : 0.5) : 0.4; c.impacts.length = 0
    if (this.state === 'wreck' && this.t < 0.9) I.steer = this.turn; else { const t = R.at(clamp(pr.s + d * 12, 2, R.L - 3), d * (pl0(R, pr) - 0.3), {}), o = c.inv(t.x - c.p[0], 0, t.z - c.p[2]); I.steer = clamp(atan2(o[0], max(1, -o[2])) * 1.2, -0.6, 0.6) }
    if (v < 0.4 && abs(c.w[1]) < 0.1 && this.t > 1) { c.frozen = true; I.brake = 1; this.live = min(this.live, 0.6) } else this.live = max(this.live, 1)
  }
  sync() {
    if (this.state === 'off') return; const vis = (this.m.root.visible = this.dist < 420 || this.state === 'wait'); if (!vis) return; const fine = this.dist < 45; if (this.small && fine !== this.fine) { this.fine = fine; for (const o of this.small) o.visible = fine } if (this.live > 0 || this.dist < 14) pose(this.c, this.m)
    const L = this.m.lights, on = this.state !== 'wait', f = this.blink % 0.62, stop = this.c.input.brake > 0.05 && on; L.beacon.forEach((q, i) => (q.emissiveIntensity = on && this.state !== 'quit' ? (i ? f > 0.31 && f < 0.47 : f < 0.16) ? 9 : 0.4 : 0.15)); for (const q of L.brake) q.emissiveIntensity = (q.userData.b0 ??= q.emissiveIntensity) + (stop ? q.userData.brake || 2 : 0); for (const q of L.head) q.emissiveIntensity = on && this.state !== 'wreck' ? 6 : 0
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
const pl0 = (R, p) => R.lerp(R.w, p.i, p.f) / 2
