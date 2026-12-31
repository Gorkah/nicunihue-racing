// Superpoderes en carrera: cada coche tiene uno, se carga corriendo y lo usan también los rivales y los amigos.
// Cada navegador decide solo lo que le pasa a su coche; los rivales de la carrera en solitario los mueve esta misma página.
import { Loro } from './loro.js'
const { min, max, abs, sign, hypot, sin, cos, random, PI } = Math, J = () => random() - 0.5
// t: qué hace; dur: segundos que dura
export const PODERES = {
  abarth: { t: 'muelles', dur: 2.4, name: 'Lluvia de muelles', msg: '¡Muelles a la carretera!', d: 'Suelta muelles detrás: quien los pisa hace un trompo.' },
  i30n: { t: 'billetes', dur: 2.4, name: 'Lluvia de billetes', msg: '¡Llueven billetes!', d: 'Suelta billetes detrás: quien los coge se frena.' },
  a3: { t: 'humo', dur: 5, name: 'Modo bufada', msg: '¡Bufando!', d: 'Empujón enorme y una nube negra para el que va detrás.' },
  espace: { t: 'caballito', dur: 4.6, name: 'Caballito', msg: '¡Caballito!', d: 'Levanta el morro y sale disparado.' },
  leon: { t: 'demonio', dur: 6, name: 'Demonio de Tasmania', msg: '¡El demonio anda suelto!', d: 'Corre y agarra mucho más durante seis segundos.' },
  golf: { t: 'loro', dur: 6, name: 'Modo loro', msg: '¡Escudo de loro!', d: 'Un escudo que aparta a rivales y patrullas.' },
  ...Object.fromEntries(['focus', 'giulietta', 'i20', 'tesla', 'golfito', 'suzu'].map((id) => [id, { t: 'turbo', dur: 4, name: 'Turbo', msg: '¡Turbo!', d: 'Un empujón fuerte durante cuatro segundos.' }]))
}
const CORRE = new Set(['humo', 'caballito', 'demonio', 'turbo'])
export const RECARGA = 18, TROMPO = 1.5
// La barra: se llena sola, solo se gasta llena y se vacía mientras el poder está puesto
export class Energia {
  constructor(dur, k = 0.4) { this.dur = dur; this.k = k; this.on = 0 }
  usa() { if (this.k < 1 || this.on > 0) return false; this.on = this.dur; return true }
  suma(q) { if (!this.on) this.k = min(1, this.k + q) }
  // devuelve true en el momento en que queda llena
  step(dt, ritmo = 1) { if (this.on > 0) { this.on = max(0, this.on - dt); this.k = this.on / this.dur; return false } const was = this.k; this.k = min(1, was + (dt / RECARGA) * ritmo); return was < 1 && this.k >= 1 }
}
// Un coche que mueve otro (un rival o un amigo), con lo justo para que la SPM lo persiga y lo toque como al del jugador
export class Blanco {
  constructor(spec) { this.spec = spec; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.v0 = [0, 0, 0]; this.w = [0, 0, 0]; this.R = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); this.gforce = [0, 0, 0]; this.input = { brake: 0, gas: 1 }; this.impacts = [] }
  pon(x, y, z, q, vx = 0, vz = 0) {
    const [a, b, c, w] = q, R = this.R; this.p[0] = x; this.p[1] = y; this.p[2] = z
    R[0] = 1 - 2 * (b * b + c * c); R[1] = 2 * (a * b - w * c); R[2] = 2 * (a * c + w * b); R[3] = 2 * (a * b + w * c); R[4] = 1 - 2 * (a * a + c * c); R[5] = 2 * (b * c - w * a); R[6] = 2 * (a * c - w * b); R[7] = 2 * (b * c + w * a); R[8] = 1 - 2 * (a * a + b * b)
    this.v[0] = this.v0[0] = vx; this.v[2] = this.v0[2] = vz; this.v[1] = this.w[1] = 0; this.impacts.length = 0
  }
  origin() { return [this.p[0], this.p[1], this.p[2]] }
  inv(x, y, z) { const R = this.R; return [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z] }
  get speed() { const R = this.R, v = this.v; return -(R[2] * v[0] + R[5] * v[1] + R[8] * v[2]) }
  // empujón recibido desde la última vez, hacia delante y hacia la derecha
  golpe() { const R = this.R, x = this.v[0] - this.v0[0], z = this.v[2] - this.v0[2]; return [-(R[2] * x + R[8] * z), R[0] * x + R[6] * z] }
}
// Cuándo gasta su poder un rival. recto: puede correr de verdad; detras y cerca: metros al más próximo
export function decide(b, dt, { recto, detras, cerca }) {
  if (b.en.k < 1 || b.en.on > 0 || b.ko > 0) return false
  if ((b.gana = (b.gana ?? 1) - dt) > 0) return false
  const t = b.poder.t, ya = CORRE.has(t) ? recto : t === 'loro' ? cerca < 13 : detras > 3 && detras < 32
  if (!ya && b.gana > -14) return false // si no se da la ocasión, acaba usándolo igual
  b.gana = b.calma * (0.4 + 1.2 * random()); return b.en.usa()
}
export function trompo(b, lado) { if (b.ko > 0 || b.inm > 0) return false; b.ko = TROMPO; b.lado = lado || 1; b.inm = 4; return true }
export const corre = (p) => CORRE.has(p.t)

export class Poderes {
  constructor(spec, model, parts, drops) { Object.assign(this, { spec, model, parts, drops, q: PODERES[spec.id], ev: [], emit: 0, inm: 0, sin: 0, cae: 0 }); this.en = new Energia(this.q.dur); this.loros = [] }
  get on() { return this.en.on > 0 }
  usa(c) { if (!this.en.usa()) return false; this.pon(c); return true }
  // lo que el poder propio cambia en el coche del jugador
  pon(c) {
    const t = this.on ? this.q.t : ''; c.tazOn = t === 'demonio'; c.loroOn = t === 'loro'; c.lcOn = false
    if (t === 'caballito' && !this.alza && !c.lc && c.gear > 0 && c.speed < 30) { c.lc = 2; c.lcT = c.lcA = 0; c.lcEnd = 3.2; c.clutch = 1 } this.alza = t === 'caballito'
    c.lcDuro = this.alza // en carrera los toques no lo bajan
    c.bufaOn = t === 'humo' || t === 'turbo' || (t === 'caballito' && c.lc !== 2)
  }
  // yo y otros: { c, w (poder puesto), name, bot, car, time }; spm: solo donde manda esta página; ritmo: a los de atrás se les carga antes
  update(dt, yo, otros, spm, ritmo = 1, corriendo = true) {
    const c = yo.c, was = this.on; this.inm = max(0, this.inm - dt); this.sin = max(0, this.sin - dt)
    if (corriendo && this.en.step(dt, ritmo)) this.ev.push({ e: 'lista' }); if (was || this.on) this.pon(c); yo.w = this.on
    this.emit += dt; const go = this.emit > 0.016; if (go) this.emit = 0
    const o = c.origin(), mio = this.q.t
    for (const q of otros) {
      if (!q.car) continue; const t = (q.poder || this.q).t; const far = hypot(q.c.p[0] - o[0], q.c.p[2] - o[2]), on = !!q.w && !q.time && far < 190
      if (q.w && !q.antes && far < 70 && !q.time) this.ev.push({ e: 'suelta', q }); q.antes = q.w; if (on && t !== 'loro') q.car.updateMatrixWorld()
      if (t === 'loro') { if (on && !q.loro) { q.loro = new Loro(q.spec || this.spec); q.car.add(q.loro.g); this.loros.push(q.loro) } if (q.loro) { if (on && spm) q.loro.repel(q.c, null, spm, dt); q.loro.update(dt, on, false); q.loro.ev.length = 0 } }
      else if (on && go) this.estela(q.car, q.c, false, q)
      if (on && (t === 'muelles' || t === 'billetes')) this.suelta(dt, q, q.car)
    }
    if (yo.w && !yo.time) { if (mio === 'turbo' || mio === 'caballito') go && this.estela(this.model.root, c, true); if (mio === 'muelles' || mio === 'billetes') this.suelta(dt, yo, this.model.root) }
    if (corriendo) this.golpes(yo, otros)
  }
  // fuego, humo o soplete azul por los escapes de otro coche
  estela(car, c, yo, q = {}) {
    const e = car.matrixWorld.elements, P = this.parts, t = (q.poder || this.q).t, L = (q.spec || this.spec).dim[2] / 2, X = (q.model || this.model).exhaust, sale = X.length ? X : [[-0.45, 0.32, L], [0.45, 0.32, L]], bx = e[8], bz = e[10], v = c.v
    for (const s of sale) {
      const x = e[0] * s[0] + e[4] * s[1] + e[8] * (s[2] + 0.1) + e[12], y = e[1] * s[0] + e[5] * s[1] + e[9] * (s[2] + 0.1) + e[13], z = e[2] * s[0] + e[6] * s[1] + e[10] * (s[2] + 0.1) + e[14]
      if (t === 'humo') { const g = 0.03 + random() ** 2 * 0.14; P.add(x, y, z, v[0] * 0.85 + bx * 2 + J() * 1.6, 1 + random() * 1.8, v[2] * 0.85 + bz * 2 + J() * 1.6, g, g, g * 1.08, 0.5, 0.4, 3.8, 1.3 + random() * 0.8); continue }
      const len = t === 'demonio' ? 1.15 : 0.75, n = t === 'demonio' ? 9 : 6
      for (let i = 0; i < n; i++) { const q = (i + random()) / n, d = q * len, col = t === 'demonio' ? (q < 0.15 ? [3.6, 2.7, 1.9] : [4.2, 1.5 - q, 0.12]) : q < 0.3 ? [2.6, 3.4, 5] : [0.4, 1.1, 5]; P.add(x + bx * d + J() * 0.06, y + q * q * 0.1 + J() * 0.06, z + bz * d + J() * 0.06, v[0] + bx * 3, 0.3, v[2] + bz * 3, ...col, 0.5 * (1 - q * 0.5), (0.13 + 0.14 * sin(q * PI)) * (yo ? 0.85 : 1), 0.7, 0.05 + random() * 0.05, 0, 1) }
    }
    if (t === 'caballito' && random() < 0.8) { const x = e[12] + bx * L, z = e[14] + bz * L; for (let i = 0; i < 3; i++) P.add(x + J(), e[13] + 0.1, z + J(), v[0] * 0.6 + J() * 4, random() * 3, v[2] * 0.6 + J() * 4, 5, 2.4, 0.6, 1, 0.024, 0, 0.4, 9.8, 1) }
  }
  // muelles y billetes: caen detrás, se quedan en la carretera y recuerdan de quién son
  suelta(dt, q, car) {
    const s = q.spec || this.spec, b = (q.poder || this.q).t === 'billetes', D = this.drops[b ? 'bill' : 'coil'], e = car.matrixWorld.elements, L = s.dim[2] / 2, W = s.dim[0], v = q.c.v; q.cae = (q.cae || 0) + dt * (b ? 21 : 7.5)
    while (q.cae > 1) { q.cae--; const x = J() * W * (b ? 1 : 1.5), y = b ? 0.7 : 0.35, z = L + 0.25, l = D.add({ x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[1] * x + e[5] * y + e[9] * z + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14] }, [v[0] * 0.32 + e[0] * J() * 5, 0.8 + random() * 1.4, v[2] * 0.32 + e[2] * J() * 5]); l.de = q; l.c = q.c; l.muelle = !b }
  }
  golpes(yo, otros) {
    const de = (q) => (q.poder || this.q).t, todos = [yo, ...otros].filter((q) => q.c && !q.time && !q.fuera), [w, , l] = this.spec.dim
    const toca = (a, x, z, dl, dw) => { const o = a.c.origin(), R = a.c.R, X = x - o[0], Z = z - o[2], n = hypot(R[2], R[8]) || 1, lon = -(X * R[2] + Z * R[8]) / n, lat = (X * -R[8] + Z * R[2]) / -n; return abs(lon) < dl && abs(lat) < dw ? sign(lat) || 1 : 0 }
    for (const a of todos) if (a.w && de(a) === 'loro') for (const b of todos) {
      if (a === b || (b.w && de(b) === 'loro')) continue; const o = b.c.origin(), s = toca(a, o[0], o[2], l + 0.8, w + 0.75); if (s && abs(o[1] - a.c.origin()[1]) < 2) this.aparta(b, s, a)
    }
    for (const g of [...this.drops.coil.L, ...this.drops.bill.L]) {
      if (!g.de || g.used || g.t < 0.3 || g.t > 13 || g.y - g.g > 0.8) continue
      for (const a of todos) { if (a === g.de) continue; const s = abs(g.x - a.c.p[0]) < 4 && abs(g.z - a.c.p[2]) < 4 && abs(g.y - a.c.origin()[1]) < 1.6 && toca(a, g.x, g.z, l / 2, w / 2); if (!s) continue
        if (g.muelle) { if (this.pisa(a, s, g.de)) Object.assign(g, { used: true, rest: false, vy: 4.5, vx: a.c.v[0] * 0.4 + J() * 4, vz: a.c.v[2] * 0.4 + J() * 4, sq: 0.8 }) } else if (this.coge(a, g.de)) g.used = true
        break }
    }
  }
  // el escudo echa a un lado: al jugador con un empujón que se corrige; a un rival, con un trompo
  aparta(b, s, a) {
    if (b.me) { if (this.inm > 0) return; this.inm = 1.6; this.empuja(b.c, s, 3.4, 0.7) } else if (b.bot) { if (!trompo(b, s)) return } else if ((b.inm || 0) > performance.now()) return; else b.inm = performance.now() + 900
    this.ev.push({ e: 'aparta', a, b, s })
  }
  pisa(b, s, a) {
    if (b.me) { if (this.inm > 0 || b.c.speed < 5) return false; this.inm = 2.6; this.empuja(b.c, s, 1.3 + 1.5 * min(1, b.c.speed / 28), 0.75 + 0.5 * min(1, b.c.speed / 28)) } else if (b.bot && !trompo(b, s)) return false
    this.ev.push({ e: 'pisa', a, b }); return true
  }
  coge(b, a) { if (b.me) { if (this.sin > 0 || this.inm > 0) return false; this.sin = 1.3; this.inm = 4 } else if (b.bot) { if (b.lento > 0 || b.inm > 0) return false; b.lento = 1.6; b.inm = 4 } this.ev.push({ e: 'coge', a, b }); return true }
  empuja(c, s, v, giro) { c.v[0] += c.R[0] * s * v; c.v[2] += c.R[6] * s * v; c.w[1] -= s * giro }
  dispose() { this.en.on = 0; for (const l of this.loros) { l.g.removeFromParent(); l.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.() }) } this.loros.length = 0 }
}
