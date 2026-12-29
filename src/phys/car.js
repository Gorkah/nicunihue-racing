import { Lattice } from './lattice.js'
const { min, max, abs, sign, hypot, sin, cos, atan, atan2, sqrt, PI } = Math
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), G = 9.81
export const STEP = 1 / 600
// Freno de servicio común. El agarre limita la frenada con ABS y la presión
// determina la respuesta antes de llegar al límite de adherencia.
const BRAKE_GRIP = 1.28, BRAKE_PRESSURE = 2.28
// Curva tipo Pacejka normalizada: pico 1 en s=1 y caída suave al derrapar.
const B = 1.32, C = 1.52, E = 0.12
const raw = (s) => sin(C * atan(B * 1.25 * s - E * (B * 1.25 * s - atan(B * 1.25 * s))))
let pk = 0; for (let s = 0; s < 4; s += 0.01) pk = max(pk, raw(s))
const curve = (s) => raw(s) / pk
// Cuánto se hunde la chapa con un golpe: 1 sería lo real; así se puede seguir compitiendo tras un choque
const DENT = 0.5, DEEP = 0.55
export const SURF = [
  { mu: 1, roll: 0.012, rough: 0.0012, name: 'asfalto' },
  { mu: 0.72, roll: 0.035, rough: 0.008, name: 'arcén' },
  { mu: 0.52, roll: 0.09, rough: 0.026, name: 'tierra' },
]
const OFFROAD = [SURF[0], { ...SURF[1], mu: 1.04, roll: 0.014 }, { ...SURF[2], mu: 1.09, roll: 0.016 }]
function interp(t, x) {
  if (x <= t[0][0]) return t[0][1]
  for (let i = 1; i < t.length; i++) if (x < t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) }
  return t[t.length - 1][1]
}
export class Car {
  constructor(spec, world) {
    this.spec = spec; this.world = world
    const [w, h, l] = spec.dim, m = (this.m = spec.mass)
    this.I = [(m * (l * l + h * h)) / 12 * 0.95, (m * (l * l + w * w)) / 12 * 1.02, (m * (w * w + h * h)) / 12 * 1.15] // cabeceo, guiñada, balanceo
    this.zcg = -(spec.frontWeight - 0.5) * spec.wheelbase
    this.zoff = spec.zoff ?? -0.045
    this.lattice = new Lattice(spec)
    this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.R = new Float64Array(9)
    this.wheels = [0, 1, 2, 3].map((i) => {
      const f = i < 2, sd = i % 2 ? 1 : -1, load = (m * G * (f ? spec.frontWeight : 1 - spec.frontWeight)) / 2, k = spec.spring[f ? 0 : 1]
      return { f, sd, x: (sd * spec.track[f ? 0 : 1]) / 2, z: ((f ? -1 : 1) * spec.wheelbase) / 2, k, x0: load / k, load0: load, comp: load / k, fz: load, om: 0, u: 0, s: 0, ang: 0, steer: 0, toe: 0, camber: 0, flat: false, broken: false, surf: 0, slip: 0, abs: 1, I: 1.15, sx: 0, sy: 0, hit: true, temp: 60, cx: 0, cy: 0, cz: 0 }
    })
    this.input = { gas: 0, brake: 0, steer: 0, hand: 0, analog: false }
    this.assist = 1; this.auto = true; this.reset(0, 0, 0, 0)
  }
  reset(x, y, z, yaw, normal) {
    const s = this.spec
    this.q = [0, sin(yaw / 2), 0, cos(yaw / 2)]
    if (normal) { // apoya el coche sobre la pendiente
      const [a, b, c] = normal, qx = c, qz = -a, qw = 1 + b, n = hypot(qx, qz, qw), t = [qx / n, 0, qz / n, qw / n], o = this.q
      this.q = [t[3] * o[0] + t[0] * o[3] + t[1] * o[2] - t[2] * o[1], t[3] * o[1] - t[0] * o[2] + t[1] * o[3] + t[2] * o[0], t[3] * o[2] + t[0] * o[1] - t[1] * o[0] + t[2] * o[3], t[3] * o[3] - t[0] * o[0] - t[1] * o[1] - t[2] * o[2]]
    }
    this.mat(); const o = this.rot(0, s.cg, this.zcg)
    this.p = [x + o[0], y + o[1], z + o[2]]; this.v = [0, 0, 0]; this.w = [0, 0, 0]
    for (const w of this.wheels) { w.om = w.u = w.s = 0; w.comp = w.x0 }
    this.rpm = s.idle; this.om = (s.idle * PI) / 30; this.gear = 1; this.shiftT = 0; this.twist = 0; this.boost = 0; this.cut = 0; this.clutch = 0; this.delta = 0; this.bov = 0; this.pop = 0; this.impact = 0; this.impacts = []; this.time = 0; this.gforce = [0, 0, 0]; this.lastShift = this.lastHit = -9; this.lcDuro = false; this.stall = 0; this.power = 0; this.lc = 0; this.lcT = 0; this.lcP = 0; this.lcA = 0; this.taz = this.tazOn ? this.taz || 0 : 0; this.shell ||= 0; this.sling = this.kick = this.throttle = 0
  }
  repair() {
    this.lattice.reset(); this.health = { engine: 1, steer: 0, coolant: 1 }
    for (const w of this.wheels) { w.toe = w.camber = 0; w.flat = w.broken = false }
  }
  mat() {
    const [x, y, z, w] = this.q, R = this.R
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y)
    R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x)
    R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y)
  }
  rot(x, y, z) { const R = this.R; return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z] }
  inv(x, y, z) { const R = this.R; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z] }
  // origen del modelo: suelo, centro entre ejes
  origin() { const o = this.rot(0, -this.spec.cg, -this.zcg); return [this.p[0] + o[0], this.p[1] + o[1], this.p[2] + o[2]] }
  get speed() { const v = this.inv(...this.v); return -v[2] }
  force(fx, fy, fz, rx, ry, rz) {
    const F = this.F, T = this.T
    F[0] += fx; F[1] += fy; F[2] += fz
    T[0] += ry * fz - rz * fy; T[1] += rz * fx - rx * fz; T[2] += rx * fy - ry * fx
  }
  ratio(g = this.gear) { const s = this.spec; return g < 0 ? -s.reverse * s.final : g === 0 ? 0 : s.gears[g - 1] * (s.finals ? s.finals[g - 1] : s.final) }
  shift(g) {
    const s = this.spec
    if (g === this.gear || g < -1 || g > s.gears.length || this.shiftT > 0) return false
    if (g > 0 && g < this.gear && this.shaft * this.ratio(g) * 30 / PI > s.limit * 1.04) return false
    if (this.input.gas > 0.6 && g > this.gear && this.rpm > 4200) this.pop = max(this.pop, 0.55)
    if (g > this.gear) this.bov = this.boost
    this.gear = g; this.shiftT = s.shift; this.lastShift = this.time; this.twist = 0
    return true
  }
  gearbox(gas, brake) {
    const s = this.spec, v = this.speed, t = this.time - this.lastShift
    if (!this.auto || t < 0.45 || this.shiftT > 0 || this.lc === 1 || (this.lc === 2 && this.lcT < 1.1)) return
    if (this.gear < 0) { if (gas > 0.1 && v > -0.8) this.shift(1); return }
    const back = brake > 0.5 && v < 0.6 && gas < 0.1
    if (back) { this.hold = (this.hold || 0) + STEP; if (this.hold > 0.35) { this.hold = 0; this.shift(-1) } return }
    this.hold = 0
    if (this.gear === 0) { this.shift(1); return }
    const road = this.shaft * this.ratio() * 30 / PI, up = s.limit * (gas > 0.7 ? 0.955 : gas < 0.2 ? 0.92 : 0.62 + 0.3 * gas), slipping = this.wheels.some((w) => w.f === (s.drive !== 'rwd') && w.sx > 0.2)
    if (road > up && this.gear < s.gears.length && !slipping && this.grounded > 1) this.shift(this.gear + 1)
    else if (this.gear > 1) {
      const lower = (road * this.ratio(this.gear - 1)) / this.ratio(), want = s.limit * (0.42 + 0.36 * gas + 0.22 * (brake > 0.3))
      if (lower < want && road < s.limit * (0.24 + 0.36 * gas * gas + 0.27 * (brake > 0.3))) this.shift(this.gear - 1)
    }
  }
  steering(dt) {
    const s = this.spec, I = this.input, v = abs(this.speed), lv = this.inv(...this.v)
    let target
    if (I.analog) target = I.steer * s.lockAngle * (0.42 + 0.58 / (1 + v * 0.05))
    else {
      // Teclado: ángulo útil según velocidad y contravolante parcial en la dirección real del coche
      const wb = s.wheelbase, lim = min(s.lockAngle, atan((wb * G * 1.02 * (1 + 0.6 * this.taz)) / max(v * v, 9)) + 0.118)
      const beta = v > 4 ? clamp(atan2(lv[0] - this.wl[1] * (-wb / 2), max(-lv[2], 4)), -0.6, 0.6) : 0
      const help = [0.35, 0.6, 0.8][this.assist], dead = abs(beta) < 0.02 ? 0 : beta - sign(beta) * 0.02
      target = clamp(I.steer * lim + dead * help + (I.lead || 0), -s.lockAngle, s.lockAngle)
    }
    if (!s.patrol) target = clamp(target * 1.09, -s.lockAngle, s.lockAngle)
    const rate = (s.patrol ? 1 : 1.22) * (I.analog ? 9 : 2.4 + 3.4 / (1 + v * 0.06)) * (1 + 0.5 * this.taz) * dt
    this.delta += clamp(target - this.delta, -rate, rate)
  }
  step(dt = STEP) {
    const s = this.spec, W = this.wheels, I = this.input, R = this.R
    this.time += dt; this.F = [0, -this.m * G, 0]; this.T = [0, 0, 0]
    this.mat(); const wl = (this.wl = this.inv(...this.w)), up = [R[1], R[4], R[7]], fw = [-R[2], -R[5], -R[8]]
    let gas = clamp(I.gas, 0, 1), brake = clamp(I.brake, 0, 1)
    const sp = this.speed
    if (this.gear < 0 && this.auto) { const g = gas; gas = brake; brake = g } // en marcha atrás se invierten los pedales
    if (this.frozen) { gas = this.revving ? I.gas : 0; brake = 1 }
    this.taz += ((this.tazOn ? 1 : 0) - this.taz) * dt * 4; const Z = this.taz
    this.steering(dt); this.shaft = 0; if (this.lcOn || this.lc) brake = this.launch(gas, brake, sp, dt)
    const front = s.drive !== 'rwd', rear = s.drive !== 'fwd', share = this.lc === 2 ? 1 : s.rear || 0
    const oF = (W[0].om + W[1].om) / 2, oR = (W[2].om + W[3].om) / 2
    this.shaft = rear && front ? oF * (1 - share) + oR * share : front ? oF : oR
    if (!this.frozen) this.gearbox(I.gas, I.brake)
    // --- Motor, turbo y embrague
    if (this.shiftT > 0) this.shiftT -= dt
    const rpm = (this.rpm = (this.om * 30) / PI), h = this.health
    let thr = gas
    if (this.shiftT > 0) thr = this.input.gas > 0.1 && this.gear > 0 && this.shaft * this.ratio() * 30 / PI > rpm ? 0.5 : 0
    if (this.assist > 0 && this.gear > 0) { let sl = 0; for (const w of W) if (w.f ? front : rear) sl = max(sl, w.sx); const t0 = this.assist > 1 ? 0.09 : 0.15; thr *= clamp(1 - (sl - t0) * 5, 0.12, 1) }
    this.yawCut = 0
    if (rpm > s.limit) { this.cut = 0.045; if (gas > 0.8) this.pop = max(this.pop, 0.35) }
    if (this.lc === 1 && rpm > 4350) { this.cut = 0.07; this.pop = max(this.pop, 0.85) } // corte de salida, con petardeo
    if (this.cut > 0) { this.cut -= dt; thr = 0 }
    const bt = thr * clamp((rpm - 1100) / 1500, 0, 1); this.boost += (bt - this.boost) * min(1, dt / (bt > this.boost ? s.lag * (1.3 - 0.8 * clamp(rpm / 5000, 0, 1)) : this.shiftT > 0 ? 0.7 : 0.16))
    if (this.prevThr > 0.6 && thr < 0.2 && this.boost > 0.45) { this.bov = this.boost; if (rpm > 3600) this.pop = max(this.pop, 0.8) } this.prevThr = thr
    this.throttle = thr; this.bufa = (this.bufa || 0) + ((this.bufaOn ? 1 : 0) - (this.bufa || 0)) * dt * 3.5
    const full = interp(s.torque, rpm) * (1 + 1.6 * this.bufa + 1.4 * Z), Te0 = thr * full * (0.58 + 0.42 * this.boost) * h.engine * (s.kick ? 1 - (1 - s.kick.slow) * clamp((sp - s.kick.to / 3.6) / 1.6, 0, 1) : 1), fr = (9 + rpm * 0.0052) * s.sound.disp * (1 - thr)
    let Te = Te0 - fr; if (rpm < s.idle + 40) Te += clamp((s.idle + 40 - rpm) * 0.5, 0, 70)
    if (h.engine < 0.05) Te = -30
    const ratio = this.shiftT > 0 || this.frozen || this.lc === 1 ? 0 : this.ratio(); let Tc = 0, Td
    if (s.ev) { // eléctrico: par inmediato, una marcha y retención al levantar el pie
      const road = abs(this.shaft * ratio); this.om = road; this.rpm = (road * 30) / PI
      const T = this.rpm < s.limit ? thr * interp(s.torque, this.rpm) * h.engine : 0, rg = s.regen * (1 - min(1, gas * 7)) * clamp((road - 12) / 60, 0, 1) * (this.shiftT > 0 ? 0 : 1)
      Td = T * ratio * 0.97 - sign(this.shaft) * rg * abs(ratio); this.power += (clamp(((T - rg) * road) / (s.hp * 735.5), -1, 1) - this.power) * min(1, dt * 14)
    } else if (ratio) {
      const road = this.shaft * ratio, rr = (road * 30) / PI
      const eng = rr > 1500 ? 1 : clamp((rpm - s.idle * 1.05) / (gas > 0.5 ? 2000 : 1300), 0, 1) * (gas > 0.02 || rr > s.idle * 1.05 ? 1 : 0.02)
      this.clutch += (eng - this.clutch) * min(1, dt * 16)
      const cap = full * 1.5 * this.clutch + 1, k = 1800, d = 22, dw = this.om - road
      this.twist = clamp(this.twist + dw * dt, -cap / k, cap / k)
      Tc = clamp(k * this.twist + d * dw, -cap, cap)
    } else { this.twist = 0; this.clutch = 0 }
    if (!s.ev) { this.om = max(0, this.om + ((Te - Tc) / s.inertia) * dt); Td = Tc * ratio * 0.95 }
    this.wheelTorque = Td
    const split = (T, a, b) => { // diferencial con precarga y bloqueo
      const lock = s.diff.preload + s.diff.lock * abs(T), t = clamp((a.om - b.om) * 160, -lock, lock)
      a.td = T / 2 - t; b.td = T / 2 + t
    }
    for (const w of W) w.td = 0
    if (front && rear) { const c = clamp((oF - oR) * 220, -900, 900), Tr = Td * share + c; split(Td - Tr, W[0], W[1]); split(Tr, W[2], W[3]) } else if (front) split(Td, W[0], W[1]); else split(Td, W[2], W[3])
    // --- ESP: frena una rueda para corregir la guiñada
    let esc = [0, 0, 0, 0]
    if (this.assist > 1 && sp > 7) {
      const ref = clamp((sp * Math.tan(-this.delta)) / (s.wheelbase * (1 + (sp / 26) ** 2)), -10 / sp, 10 / sp), er = wl[1] - ref
      if (abs(er) > 0.14) { const t = min(1, (abs(er) - 0.14) * 3) * 1700; if (abs(wl[1]) > abs(ref)) esc[er > 0 ? 1 : 0] = t; else esc[ref > 0 ? 2 : 3] = t * 0.7 }
    }
    // --- Ruedas
    this.grounded = 0; const g = this.gnd || (this.gnd = { h: 0, n: [0, 1, 0], surf: 0, bump: 0 })
    const da = this.delta + h.steer
    for (let i = 0; i < 4; i++) {
      const w = W[i], A = this.wheels[i ^ 1]
      if (w.f) { const t = Math.tan(da), k = (w.x * t) / s.wheelbase; w.steer = atan(t / (1 - k)) + w.toe } else w.steer = w.toe
      const r = this.rot(w.x, s.tyre.r - s.cg, w.z - this.zcg), P = [this.p[0] + r[0], this.p[1] + r[1], this.p[2] + r[2]]
      this.world.ground(P[0], P[2], g, i, P[1])
      if (i === 2) this.wheels[2].n = [g.n[0], g.n[1], g.n[2]]
      const nn = g.n, al = up[0] * nn[0] + up[1] * nn[1] + up[2] * nn[2], den = max(0.3, al), rad = s.tyre.r * (w.flat ? 0.96 : 1)
      const gap = ((P[1] - g.h - g.bump) * nn[1]) / den, prev = w.comp
      let comp = w.x0 + rad - gap; const droop = -0.02
      w.surf = g.surf; w.hit = comp > 0 && al > 0.2 // tumbado de lado, la suspensión ya no apoya
      if (!w.hit) { w.comp += (max(droop, 0) - w.comp) * min(1, dt * 14); w.fz = 0; w.sx *= 0.98; w.sy *= 0.98; w.slip *= 0.99; w.om += ((w.td - sign(w.om) * min(abs(w.om) * w.I / dt, brake * s.brake * 0.3)) / w.I) * dt; w.ang += w.om * dt; w.u = w.s = 0; continue }
      this.grounded++; w.comp = min(comp, w.x0 + s.travel * 1.9)
      const vel = clamp((w.comp - prev) / dt, -3, 3), damp = s.damp[w.f ? 0 : 1]
      let N = w.k * (w.comp + (w.f ? 0 : this.lcP)) + damp * (vel > 0 ? 0.75 : 1.25) * vel + s.arb[w.f ? 0 : 1] * (w.comp - A.comp)
      const bs = comp - w.x0 - s.travel; if (bs > 0) { N += bs * 260000 * (vel > 0 ? 1 : 0.3) + max(0, vel) * 11000; this.bottom = this.time; if (vel > 1.1) if (this.lc !== 2) this.thump = max(this.thump || 0, vel) }
      N = clamp(N, 0, w.load0 * 7) * clamp((al - 0.2) * 3.5, 0, 1); w.fz = N
      // direcciones de la rueda sobre el suelo
      const cs = cos(w.steer), sn = sin(w.steer), f0 = this.rot(sn, 0, -cs), d0 = f0[0] * nn[0] + f0[1] * nn[1] + f0[2] * nn[2]
      let fx = f0[0] - d0 * nn[0], fy = f0[1] - d0 * nn[1], fz = f0[2] - d0 * nn[2]; const fl = hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl
      const lx = fy * nn[2] - fz * nn[1], ly = fz * nn[0] - fx * nn[2], lz = fx * nn[1] - fy * nn[0] // derecha
      const c = [r[0] - up[0] * gap, r[1] - up[1] * gap, r[2] - up[2] * gap]; w.cx = this.p[0] + c[0]; w.cy = this.p[1] + c[1]; w.cz = this.p[2] + c[2]
      const o = this.w, vx = this.v[0] + o[1] * c[2] - o[2] * c[1], vy = this.v[1] + o[2] * c[0] - o[0] * c[2], vz = this.v[2] + o[0] * c[1] - o[1] * c[0]
      const vl = vx * fx + vy * fy + vz * fz, vt = vx * lx + vy * ly + vz * lz, av = abs(vl)
      // deformación de carcasa: longitud de relajación, estable incluso parado
      const Lx = 0.09, Ly = 0.32, S = (s.offroad ? OFFROAD : SURF)[w.surf], loose = w.surf && !s.offroad ? 1.5 + w.surf * 0.45 : 1, SX = 0.098 * loose, SY = 0.142 * loose
      w.u += (w.om * rad - vl - (av / Lx) * w.u) * dt; w.s += (-vt - (av / Ly) * w.s) * dt
      let sx = w.u / Lx / SX, sy = w.s / Ly / SY + (w.camber * 0.5) / SY; const sm = hypot(sx, sy), lim = 5
      if (sm > lim) { const k = lim / sm; w.u *= k; w.s *= k; sx *= k; sy *= k }
      const sig = max(1e-6, hypot(sx, sy)), lr = N / (this.m * G / 4)
      const tyreGrip = s.tyre.mu * (1.045 - 0.075 * lr)
      const surfaceGrip = S.mu * (w.flat ? 0.86 : 1) * (this.world.grip || 1) * (1 + 0.6 * Z) * (1 - 0.1 * clamp((60 - w.temp) / 40, 0, 1) - 0.12 * clamp((w.temp - 115) / 60, 0, 1))
      // Adherencia longitudinal común al frenar. La tracción y el apoyo lateral
      // conservan el neumático de cada coche, también en mojado.
      const pedal = s.patrol ? 0 : min(1, brake * 4)
      const longitudinal = sx * vl < 0 ? tyreGrip + pedal * (BRAKE_GRIP - tyreGrip) : tyreGrip
      const contact = surfaceGrip * N * curve(sig), F = tyreGrip * contact
      const Fl = (1.09 * longitudinal * contact * sx) / sig + (w.om * rad - vl) * N * 0.0025
      const Ft = ((s.patrol ? 1 : 1.14) * F * sy) / sig - clamp(vt, -2, 2) * N * 0.012 / (1 + av * 0.2)
      w.sx = w.u / Lx; w.sy = w.s / Ly; w.sig = sig; w.slip = hypot(w.om * rad - vl, vt); w.fl = Fl; w.ft = Ft
      w.temp += ((F * w.slip) / 26000 - (w.temp - 45) * 0.012 * (1 + av * 0.03)) * dt * 2.2
      // el lateral actúa a la altura del centro de balanceo
      const rc = w.f ? 0.06 : 0.14
      this.force(nn[0] * N + fx * Fl, nn[1] * N + fy * Fl, nn[2] * N + fz * Fl, c[0], c[1], c[2])
      this.force(lx * Ft, ly * Ft, lz * Ft, c[0] + up[0] * rc, c[1] + up[1] * rc, c[2] + up[2] * rc)
      // Reparto por carga e inercia de la rueda. Compensa el freno motor y la regeneración.
      const pressure = s.patrol ? s.brake * (w.f ? s.bias : 1 - s.bias) * 0.5 : BRAKE_PRESSURE * (N * rad + w.I * G / rad)
      const motor = w.td * sign(vl) * pedal * (1 - gas)
      let bk = max(0, brake * pressure * (1 + 0.55 * Z) + motor) + esc[i]
      if (pedal && vl > 2.5) {
        // ABS: limita el par para mantener la rueda cerca del pico de agarre.
        const target = vl * (1 - SX) / rad
        const limit = w.td - Fl * rad + w.I * (w.om - target) / dt
        w.absOn = limit < bk && brake > 0.3
        bk = clamp(limit, 0, bk)
      } else {
        const locked = w.sx < -0.13 && av > 2.5
        w.abs = clamp((w.abs ?? 1) + (locked ? -20 : 15) * dt, 0.2, 1)
        w.absOn = locked && brake > 0.3
        bk *= w.abs
      }
      if (!w.f && I.hand) bk += I.hand * 2600
      bk += S.roll * N * rad * (1 + (w.flat ? 3 : 0)) + (w.broken ? 210 : 0)
      const free = w.om + ((w.td - Fl * rad) / w.I) * dt, db = (bk / w.I) * dt
      w.om = abs(free) <= db ? 0 : free - sign(free) * db; w.ang += w.om * dt
    }
    // --- Aerodinámica
    const V = hypot(...this.v), q = 0.6 * V; if (V > 0.1) { const k = q * s.cda; this.force(-k * this.v[0], -k * this.v[1], -k * this.v[2], up[0] * 0.05, up[1] * 0.05, up[2] * 0.05); const lift = -q * V * s.lift; this.force(up[0] * -lift, up[1] * -lift, up[2] * -lift, 0, 0, 0) }
    if (this.bufa > 0.02 && this.gear > 0 && !this.frozen && this.grounded > 1 && sp > 1) { const k = this.m * 6.4 * gas * this.bufa * clamp((76 - sp) / 22, 0, 1); this.force(fw[0] * k, fw[1] * k, fw[2] * k, up[0] * -0.2, up[1] * -0.2, up[2] * -0.2) } // empuje del modo bufada
    if (s.kick) this.slingshot(up, fw, sp, gas, dt)
    if (Z > 0.02 && !this.frozen) this.devil(up, fw, wl, sp, gas, Z)
    if (this.lc === 2) this.wheelie(up, fw, wl, sp, gas, dt)
    this.collide(dt)
    // --- Integración
    const F = this.F, a = [F[0] / this.m, F[1] / this.m, F[2] / this.m]
    for (let i = 0; i < 3; i++) this.v[i] += a[i] * dt
    const ga = this.inv(a[0], a[1] + G, a[2]); for (let i = 0; i < 3; i++) this.gforce[i] += (ga[i] / G - this.gforce[i]) * min(1, dt * 18)
    const T = this.inv(...this.T), J = this.I, x = wl[0], y = wl[1], z = wl[2]
    const nw = [x + ((T[0] - (J[2] - J[1]) * y * z) / J[0]) * dt, y + ((T[1] - (J[0] - J[2]) * x * z) / J[1]) * dt, z + ((T[2] - (J[1] - J[0]) * x * y) / J[2]) * dt]
    this.w = this.rot(...nw.map((k) => clamp(k * (1 - 0.02 * dt), -14, 14)))
    if (this.frozen) { this.v[0] = this.v[2] = 0; this.w[1] = 0 }
    for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt
    const [qx, qy, qz, qw] = this.q, [ox, oy, oz] = this.w, k = dt / 2
    this.q = [qx + k * (ox * qw + oy * qz - oz * qy), qy + k * (oy * qw + oz * qx - ox * qz), qz + k * (oz * qw + ox * qy - oy * qx), qw - k * (ox * qx + oy * qy + oz * qz)]
    const n = hypot(...this.q); for (let i = 0; i < 4; i++) this.q[i] /= n
  }
  // El Golfito: un tirachinas hasta kick.to km/h. Afloja en pleno apoyo y de lado para que se pueda dirigir, y tras un golpe tarda medio segundo en volver
  slingshot(up, fw, sp, gas, dt) {
    const s = this.spec, K = s.kick, V = K.to / 3.6, R = this.R, side = abs(this.v[0] * R[0] + this.v[1] * R[3] + this.v[2] * R[6]) / max(sp, 4)
    if (this.impacts.length || this.scrape > 0.15) this.sling = -0.5
    const on = gas > 0.05 && this.gear > 0 && !this.frozen && this.grounded > 1 && (this.shaft * this.ratio() * 30) / PI < s.limit * 1.12
    this.sling = on || this.sling < 0 ? min(1, (this.sling || 0) + dt * (this.sling < 0 ? 1 : 9)) : 0
    this.kick = on && this.sling > 0 ? gas * this.sling * clamp((V - sp) / 1.4, 0, 1) * (1 - clamp((abs(this.gforce[0]) - 0.16) / 0.30, 0, 1)) * clamp(1.5 - side * 3, 0, 1) * this.health.engine : 0
    if (this.kick) { const k = this.m * G * K.g * this.kick; this.force(fw[0] * k, fw[1] * k, fw[2] * k, up[0] * -0.28, up[1] * -0.28, up[2] * -0.28) }
  }
  // Demonio de Tasmania: empuje enorme, pegado al suelo, plano en las curvas y con el morro siempre donde apunta el volante
  devil(up, fw, wl, sp, gas, Z) {
    const s = this.spec, m = this.m, J = this.I, V = hypot(...this.v); if (this.grounded < 2) return
    if (this.gear > 0 && sp > 1) { const k = m * 8.5 * gas * Z * clamp((94 - sp) / 26, 0, 1); this.force(fw[0] * k, fw[1] * k, fw[2] * k, up[0] * -0.25, up[1] * -0.25, up[2] * -0.25) }
    const d = min(m * G * 0.8, V * V * 1.5) * Z; this.force(-up[0] * d, -up[1] * d, -up[2] * d, 0, 0, 0)
    const n = this.wheels[2].n || [0, 1, 0], r = this.rot(1, 0, 0), roll = r[0] * n[0] + r[1] * n[1] + r[2] * n[2], top = 15.5 * (this.world.grip || 1) / max(sp, 5)
    const ref = clamp((sp * Math.tan(-this.delta)) / (s.wheelbase * (1 + (sp / 45) ** 2)), -top, top), ty = sp > 4 ? clamp(J[1] * 7 * (ref - wl[1]), -15000, 15000) : 0
    const T = this.rot(0, ty * Z, J[2] * (-220 * roll - 14 * wl[2]) * Z); for (let i = 0; i < 3; i++) this.T[i] += T[i]
  }
  // Launch control: parado, retiene el coche y aguanta el motor a 4300 vueltas; al soltar, sale a dos ruedas.
  launch(gas, brake, sp, dt) {
    const hold = this.frozen || brake > 0.4
    if (this.lc === 0) { this.lcP = 0; if (this.lcOn && abs(sp) < 1.2 && this.gear > 0 && gas > 0.6) { this.lc = 1; this.lcT = 0; this.lcEv = 'arm' } }
    if (this.lc === 1) {
      this.lcT += dt
      if (gas < 0.4 || !this.lcOn) this.lc = 0
      else if (!hold && this.lcT > 0.8) { this.lc = 2; this.lcT = 0; this.lcA = 0; this.lcEnd = 3.4; this.clutch = 1; this.lcEv = 'go' } else return 1
    }
    return brake
  }
  wheelie(up, fw, wl, sp, gas, dt) {
    const s = this.spec, m = this.m, J = this.I, n = this.wheels[2].n || [0, 1, 0], t = (this.lcT += dt); this.lcFly = this.grounded ? 0 : (this.lcFly || 0) + dt
    if (t < this.lcEnd - 0.85 && (gas < 0.3 || sp > 33 || this.lcFly > 0.4 || (!this.lcDuro && this.time - (this.lastHit ?? -9) < 0.2))) this.lcEnd = t + 0.85
    const e = (x) => x * x * (3 - 2 * x), a = e(clamp(t / 0.95, 0, 1)) * e(clamp((this.lcEnd - t) / 0.85, 0, 1)), want = 0.36 * a
    this.lcA = Math.asin(clamp(fw[0] * n[0] + fw[1] * n[1] + fw[2] * n[2], -1, 1)); this.lcP = 0.17 * a
    const b = s.wheelbase / 2 - this.zcg, rt = this.rot(1, 0, 0), roll = rt[0] * n[0] + rt[1] * n[1] + rt[2] * n[2]
    // cabeceo hacia el ángulo pedido, balanceo nivelado y guiñada según el volante, porque delante no hay ruedas en el suelo
    const px = clamp(m * G * b * a * 0.6 + J[0] * (70 * (want - this.lcA) - 17 * wl[0]), -30000, 42000), pz = J[2] * (-60 * roll - 11 * wl[2]) * a
    const py = clamp(J[1] * 7 * (clamp((sp * Math.tan(-this.delta)) / s.wheelbase, -7 / max(sp, 5), 7 / max(sp, 5)) - wl[1]) * a, -16000, 16000), T = this.rot(px, py, pz)
    this.T[0] += T[0]; this.T[1] += T[1]; this.T[2] += T[2]
    const k = m * 5.2 * gas * a; this.force(fw[0] * k, fw[1] * k, fw[2] * k, 0, 0, 0)
    if (this.lcA > 0.24 && sp > 4) this.scrape = max(this.scrape || 0, 0.35)
    if (t >= this.lcEnd) { this.lc = 0; this.lcP = 0 }
  }
  // Contacto de la carrocería: cada nodo exterior choca, frena el coche y se hunde si supera su resistencia.
  collide(dt) {
    const L = this.lattice, obs = this.world.obstacles(this.p[0], this.p[2]), V = hypot(...this.v)
    this.scrape = (this.scrape || 0) * (1 - 12 * dt); const g = this.gnd, R = this.R, half = this.spec.dim[1] / 2
    const low = this.lc !== 2 && (R[4] < 0.75 || this.grounded < 3 || this.time - (this.bottom ?? -1) < 0.1)
    const bl = this.spec.dim[2], boxes = (obs.boxes || []).filter((b) => hypot(b.x - this.p[0], b.z - this.p[2]) < b.L + b.W + bl / 2 + 0.6)
    if (!obs.segs.length && !obs.circles.length && !boxes.length && !low) return
    let worst = 0
    // cara por la que se entra en cada vehículo: la que tiene delante el centro del coche; en diagonal decide cada nodo
    for (const b of boxes) { const X = this.p[0] - b.x, Z = this.p[2] - b.z, a = abs(X * b.fx + Z * b.fz) > b.L, u = abs(Z * b.fx - X * b.fz) > b.W; b.face = a === u ? 0 : a ? 1 : 2 }
    for (const a of L.surface) {
      const i = a * 3, lx = L.rest[i] + L.d[i], ly = L.rest[i + 1] + L.d[i + 1] - this.spec.cg, lz = L.rest[i + 2] + L.d[i + 2] + this.zoff - this.zcg
      const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz
      const x = this.p[0] + rx, y = this.p[1] + ry, z = this.p[2] + rz
      for (const s of obs.segs) {
        if (y > s.top || y < s.bot) continue
        const dx = s.bx - s.ax, dz = s.bz - s.az, l = s.len, t = ((x - s.ax) * dx + (z - s.az) * dz) / (l * l)
        if (t < 0 || t > 1) continue
        let nx = -dz / l, nz = dx / l; if ((this.p[0] - s.ax) * nx + (this.p[2] - s.az) * nz < 0) { nx = -nx; nz = -nz }
        const d = -((x - s.ax) * nx + (z - s.az) * nz) + s.pad
        if (d > 0 && d < 1.4) worst = max(worst, this.hit(a, d, nx, 0, nz, rx, ry, rz, s, 1, dt))
      }
      for (const b of boxes) {
        if (y > b.top || y < b.bot) continue
        const X = x - b.x, Z = z - b.z, A = X * b.fx + Z * b.fz, U = Z * b.fx - X * b.fz, da = b.L - abs(A), du = b.W - abs(U); if (da <= 0 || du <= 0) continue
        if (b.face ? b.face === 1 : da < du) { const s = sign(A) || 1; worst = max(worst, this.hit(a, min(da, 0.8), b.fx * s, 0, b.fz * s, rx, ry, rz, b, 1, dt)) } else { const s = sign(U) || 1; worst = max(worst, this.hit(a, min(du, 0.8), -b.fz * s, 0, b.fx * s, rx, ry, rz, b, 1, dt)) }
      }
      if (low) { this.world.ground(x, z, g, 4, y); const d = (g.h - y) * g.n[1]; if (d > 0 && d < 1) worst = max(worst, this.hit(a, d, g.n[0], g.n[1], g.n[2], rx, ry, rz, GROUND, 1.6, dt)) }
    }
    const [w, , l] = this.spec.dim
    for (const c of obs.circles) {
      if (this.p[1] - half > c.top || this.p[1] + half < c.bot || c.gone) continue
      if (!c.brk && R[4] < 0.6) { // volcado: contacto nodo a nodo con el tronco
        if (hypot(c.x - this.p[0], c.z - this.p[2]) > l * 0.6 + c.r) continue
        for (const a of L.surface) {
          const i = a * 3, lx = L.rest[i] + L.d[i], ly = L.rest[i + 1] + L.d[i + 1] - this.spec.cg, lz = L.rest[i + 2] + L.d[i + 2] + this.zoff - this.zcg
          const rx = R[0] * lx + R[1] * ly + R[2] * lz, ry = R[3] * lx + R[4] * ly + R[5] * lz, rz = R[6] * lx + R[7] * ly + R[8] * lz, ex = this.p[0] + rx - c.x, ez = this.p[2] + rz - c.z, e = hypot(ex, ez), d = c.r + 0.15 - e
          if (d > 0 && e > 0.01) worst = max(worst, this.hit(a, min(d, 0.3), ex / e, 0, ez / e, rx, ry, rz, c, 1.4, dt))
        }
        continue
      }
      const o = this.inv(c.x - this.p[0], 0, c.z - this.p[2]), z0 = this.zoff - this.zcg, cx = o[0], cz = o[2] - z0
      if (abs(cx) > w / 2 + c.r || abs(cz) > l / 2 + c.r) continue
      // cara más próxima, contando lo ya hundido
      const D = L.sample(clamp(cx, -w / 2, w / 2), 0.6, clamp(cz, -l / 2, l / 2), this.tmp || (this.tmp = [0, 0, 0]))
      const px = w / 2 + c.r - abs(cx) - max(0, -sign(cx) * D[0]), pz = l / 2 + c.r - abs(cz) - max(0, -sign(cz) * D[2])
      if (px <= 0 || pz <= 0) continue
      const side = this.time - (c.t0 ?? -9) < 0.25 && this.time >= c.t0 ? c.side : px < pz, d = min(side ? px : pz, 0.9); c.t0 = this.time; c.side = side
      if (c.brk && V > 1.2) {
        c.gone = true
        c.launch(this.v, cx)
        this.impacts.push([min(6, V * 0.15), c.x, this.p[1], c.z, c.kind])
        const q = 1 - c.brk * (1 - 0.8 * this.shell)
        this.v[0] *= q
        this.v[2] *= q
        continue
      }
      const n = side ? this.rot(-sign(cx), 0, 0) : this.rot(0, 0, -sign(cz)), nl = hypot(n[0], n[2]) || 1; n[0] /= nl; n[2] /= nl
      let best = [], q = side ? cz : cx
      for (const a of L.surface) { const i = a * 3, y = L.rest[i + 1]; if (y > 0.9) continue; if (side ? sign(L.rest[i]) !== sign(cx) || abs(L.rest[i]) < w * 0.45 : abs(L.rest[i + 2] - sign(cz) * l / 2) > 0.05) continue; best.push([abs((side ? L.rest[i + 2] : L.rest[i]) - q), a]) }
      best.sort((a, b) => a[0] - b[0])
      const r = this.rot(clamp(cx, -w / 2, w / 2), -0.05, clamp(cz, -l / 2, l / 2) + z0)
      for (const [, a] of best.slice(0, 4)) worst = max(worst, this.hit(a, d, n[0], 0, n[2], r[0], r[1], r[2], c, 2.6, dt))
    }
    if (L.dirty) { L.relax(2); this.mech() }
    if (worst > 1.2 && this.time - (this.lastHit || -1) > 0.12) { this.lastHit = this.time; this.impact = worst; this.impacts.push([worst, this.hx, this.hy, this.hz, this.hk]) }
  }
  hit(a, d, nx, ny, nz, rx, ry, rz, s, hard, dt) {
    // contra algo que se mueve (tráfico) cuenta la velocidad relativa, y el otro recibe el mismo empujón
    const o = this.w, B = s.body, X = B ? this.p[0] + rx - B.x : 0, Z = B ? this.p[2] + rz - B.z : 0
    const vx = this.v[0] + o[1] * rz - o[2] * ry - (B ? B.vx + B.w * Z : 0), vy = this.v[1] + o[2] * rx - o[0] * rz, vz = this.v[2] + o[0] * ry - o[1] * rx - (B ? B.vz - B.w * X : 0), vn = vx * nx + vy * ny + vz * nz
    const L = this.lattice, i = a * 3, k = 480000, Fy = ((25000 / (0.2 + 0.8 * L.soft[a])) * hard) * (s.soft || 1)
    let F = k * d * (vn > 0 ? 0.05 : 1) - (vn < 0 ? vn * 2600 : 0)
    if (vn > 0 && s.kind === 'tree') F = min(F, 3500)
    if (F > Fy) {
      const crush = min((F - Fy) / k, max(0.03, -vn * dt * 1.15)) * (vn < 0 ? 1 : 0), armor = this.spec.damageScale ?? 1, m = DEEP * L.soft[a] * armor, cur = hypot(L.d[i], L.d[i + 1], L.d[i + 2])
      if (cur < m * 0.98) { const c = this.inv(nx * crush, ny * crush, nz * crush), j = DENT * armor * (1 - 0.8 * this.shell) * (0.86 + 0.28 * (((a * 7919) % 97) / 97)); L.push(a, c[0] * j, c[1] * j, c[2] * j); F = min(F, Fy * (1 + 1.5 * (cur / m) ** 3 + 16 * max(0, d - 0.3))) } else F = min(F * (s.kind === 'tree' ? 3 : 1), Fy * 9)
    }
    const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, vt = hypot(tx, ty, tz), mu = (s.mu ?? 0.4) * F * min(1, vt * 4), q = vt > 1e-4 ? mu / vt : 0
    this.force(nx * F - tx * q, ny * F - ty * q, nz * F - tz * q, rx, ry, rz); if (B) B.push((tx * q - nx * F) * dt, (tz * q - nz * F) * dt, X, Z, -vn, nx, nz)
    if (vt > 1.5) { this.scrape = max(this.scrape, min(1, vt / 18) * min(1, F / 9000)); }
    this.hx = this.p[0] + rx; this.hy = this.p[1] + ry; this.hz = this.p[2] + rz; this.hk = s.kind || 'wall'; this.sp = [nx, nz]
    return -vn
  }
  // Consecuencias mecánicas de la chapa hundida
  mech() {
    const L = this.lattice, o = [0, 0, 0], h = this.health
    for (const w of this.wheels) {
      L.sample(w.x, 0.35, w.z - this.zoff, o); const m = hypot(o[0], o[2])
      // La malla conserva el golpe completo. Solo una parte llega a la dirección.
      w.toe = 0.32 * clamp((w.f ? o[0] : o[0] * 0.6) * 0.5 + o[2] * w.sd * 0.16, -0.16, 0.16); w.camber = 0.35 * clamp(o[0] * 0.8, -0.2, 0.2)
      if (m > 0.4) w.flat = true; if (m > 0.56) w.broken = true
    }
    L.sample(0, 0.5, -this.spec.dim[2] * 0.42, o); const f = max(0, o[2]); h.coolant = min(h.coolant, 1 - clamp((f - 0.22) * 1.8, 0, 1)); h.engine = min(h.engine, 1 - clamp((f - 0.32) * 0.6, 0, 0.23))
    h.steer = clamp((this.wheels[0].toe + this.wheels[1].toe) * 0.22, -0.05, 0.05)
  }
  get damage() { const d = this.lattice.d; let s = 0; for (let i = 0; i < d.length; i += 3) s += hypot(d[i], d[i + 1], d[i + 2]); return max(0, min(1, s / (d.length / 3) / 0.16) - (this.d0 || 0)) }
}
const GROUND = { mu: 0.5, kind: 'ground' }
