// Las patrullas de la SPM: dónde aparece cada una, cuántas persiguen a la vez y el recuento de derribos.
import { Patrol } from './patrol.js'
const { min, max, abs, hypot, random } = Math, mod = (s, L) => ((s % L) + L) % L
const ESTADOS = ['off', 'wait', 'chase', 'wreck', 'quit'], CHASERS = 2, KINDS = ['acera', 'salida', 'control', 'ronda']

// Rastro del jugador en exploración libre. Se usa como si fuera una carretera que termina en él
export class Trail {
  constructor() { this.trail = true; this.L = 1e9; this.clear() }
  clear() { this.p = []; this.end = 0; this.fx = 0; this.fz = -1 }
  add(c) {
    const o = c.origin(), v = hypot(c.v[0], c.v[2]), f = v > 2 ? [c.v[0] / v, c.v[2] / v] : [-c.R[2], -c.R[8]], n = hypot(...f) || 1, l = this.p[this.p.length - 1], d = l ? hypot(o[0] - l.x, o[2] - l.z) : 9
    if (d > 60) this.p.length = 0 // recolocado lejos: el rastro empieza de nuevo
    this.fx = f[0] / n; this.fz = f[1] / n; this.end = l ? l.s + min(d, 60) : 0; this.x = o[0]; this.z = o[2]
    if (d > 4) { this.p.push({ x: o[0], y: o[1], z: o[2], s: this.end, v }); if (this.p.length > 170) this.p.shift() }
  }
  at(s, u = 0, o = {}) {
    const P = this.p; let x, z, tx = this.fx, tz = this.fz
    if (s >= this.end || P.length < 2) { x = this.x + tx * (s - this.end); z = this.z + tz * (s - this.end) }
    else { let k = P.length - 1; while (k > 0 && P[k].s > s) k--; const a = P[k], b = P[k + 1] || this, l = hypot(b.x - a.x, b.z - a.z) || 1; tx = (b.x - a.x) / l; tz = (b.z - a.z) / l; x = a.x + tx * (s - a.s); z = a.z + tz * (s - a.s) }
    o.x = x - tz * u; o.z = z + tx * u; o.tx = tx; o.tz = tz; o.hw = 3.2; if (P.length) { let k = P.length - 1; while (k > 0 && P[k].s > s) k--; o.y = P[k].y } return o
  }
  project(x, z, o = {}) {
    const P = this.p, e = (x - this.x) * this.fx + (z - this.z) * this.fz, lat = (x - this.x) * -this.fz + (z - this.z) * this.fx; o.d = 1e9; o.i = o.f = 0
    if (e > 0 || P.length < 2) { o.s = this.end + e; o.u = lat; o.d = abs(lat); o.tx = this.fx; o.tz = this.fz; if (o.d < 12) return o }
    for (let k = 0; k < P.length; k++) { const a = P[k], b = P[k + 1] || this, l = hypot(b.x - a.x, b.z - a.z); if (l < 0.05) continue; const tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, t = max(0, min(l, (x - a.x) * tx + (z - a.z) * tz)), X = x - a.x - tx * t, Z = z - a.z - tz * t, d = hypot(X, Z); if (d <= o.d) { o.d = d; o.s = a.s + t; o.u = X * -tz + Z * tx; o.tx = tx; o.tz = tz } }
    return o
  }
  // por donde has pasado a una velocidad, ella pasa un poco más deprisa
  cap(s) { const P = this.p; let k = P.length - 1; while (k > 0 && P[k].s > s) k--; return max(9, (P[k]?.v || 0) * 1.12 + 3) }
}

export class Squad {
  static async create(scene, W, n = 3) { const l = []; for (let i = 0; i < n; i++) l.push(await Patrol.create(scene, W)); return new Squad(l, W) }
  constructor(units, W) { this.units = units; this.W = W; this.trail = new Trail(); this.ev = []; this.kills = 0; this.dir = 1; this.free = false; this.bag = []; this.pl = {}; for (const u of units) u.off?.() }
  // ── reparto ──
  reset(dir, free = false) {
    this.dir = dir; this.free = free; this.R = this.W.way; this.kills = 0; this.ev.length = 0; this.bag.length = 0; this.trail.clear(); this.mark = 0; this.wait = 0
    for (const u of this.units) { u.trail = free ? this.trail : null; u.b = u.net = null; u.eco = this.remoto; u.off() } if (this.remoto) return; if (!free) { this.mark = min(300, this.R.L * 0.22) + random() * 330; for (const u of this.units) this.post(u) } this.started = false
  }
  kind(l) { if (!this.bag.length) this.bag = [...l].sort(() => random() - 0.5); return this.bag.pop() }
  // ¿cabe ahí? Recta, sin glorieta, parada ni nada pegado
  fits(R, s, dir, kind) {
    const W = this.W, a = R.at(s, 0, {}), h = a.hw; if (h < (kind === 'ronda' ? 2.6 : 3.1)) return false
    for (let k = -8; k <= 8; k += 2) if (abs(R.curv[mod(Math.round(s / 2) + k, R.n)]) > 0.012) return false
    if (W.road.ringAt?.(a.x, a.z, 12)) return false; if (kind === 'ronda') return true
    if (W.stops?.some((q) => { const p = W.road.at(q.s, 0, {}); return hypot(p.x - a.x, p.z - a.z) < 26 })) return false
    for (const k of [-2, 0, 2]) { const p = R.at(s + k, dir * (kind === 'control' ? min(1.9, h * 0.52) : h - 0.45), {}), o = W.obstacles(p.x, p.z); if (o.circles.some((q) => !q.gone && hypot(q.x - p.x, q.z - p.z) < q.r + 1.15) || o.boxes?.some((q) => hypot(q.x - p.x, q.z - p.z) < q.L + 1.6)) return false; for (const q of o.segs) { const x = q.bx - q.ax, z = q.bz - q.az, t = max(0, min(1, ((p.x - q.ax) * x + (p.z - q.az) * z) / (q.len * q.len))); if (hypot(p.x - q.ax - x * t, p.z - q.az - z * t) < 1.3) return false } }
    return true
  }
  // siguiente puesto del recorrido, siempre por delante del jugador y lejos de la meta
  post(u) {
    const R = this.R, L = R.L, kind = this.kind(KINDS); for (let i = 0; i < 60; i++) { const p = this.mark + i * 9; if (p > L - 300) break; const s = this.dir > 0 ? p : L - p; if (this.fits(R, s, this.dir, kind)) { u.reset(this.dir, { s, kind, R }); this.mark = p + 430 + random() * 520; return true } }
    u.off(); return false
  }
  // en exploración: en cualquier calle cercana, fuera de la vista inmediata
  roam(u, o) {
    const l = [this.W.road, ...(this.W.streets?.routes || [])]; for (let i = 0; i < 30; i++) { const R = l[(random() * l.length) | 0], s = 20 + random() * (R.L - 40), p = R.at(s, 0, {}), d = hypot(p.x - o[0], p.z - o[2]), kind = random() < 0.5 ? 'acera' : 'ronda', dir = random() < 0.5 ? 1 : -1; if (d < 150 || d > 420 || this.units.some((q) => q !== u && q.state !== 'off' && hypot(q.c.p[0] - p.x, q.c.p[2] - p.z) < 160) || !this.fits(R, s, dir, kind)) continue; u.reset(dir, { s, kind, R }); return true } return false
  }
  // en la historia: una patrulla que sale ya detrás de ti, por donde acabas de pasar
  lanza() {
    const R = this.trail, s = R.end - 48; if (!R.p.length || R.p[0].s > s || this.units.some((u) => u.state === 'chase')) return false; const u = this.units.find((q) => q.state !== 'wreck' || q.dist > 120); if (!u) return false
    u.trail = R; u.reset(1, { s, kind: 'ronda', R }); u.pursue('zaga', R); const p = R.at(s, 0, {}), v = min(17, R.cap(s)); u.c.v[0] = p.tx * v; u.c.v[2] = p.tz * v; return true
  }
  // ── avance ──
  step(dt, player, coils) {
    const l = this.units, a = this.blancos && !this.remoto ? this.vivos : player; for (const u of l) u.step(dt, a, this.remoto ? null : coils)
    if (this.remoto) return
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].live > 0 || l[j].live > 0) l[i].meet(l[j])
  }
  update(dt, a, race) {
    if (this.remoto) return this.copia(dt, a)
    if (this.blancos) return this.carrera(dt, a, race)
    const l = this.units, n = l.filter((u) => u.state === 'chase').length, o = a.origin(); if (this.free) this.trail.add(a); let k = n
    // si ya hay una emparejada por un lado, la otra ataca por el contrario
    for (const u of l) { const m = l.find((q) => q !== u && q.state === 'chase' && (q.play === 'lado' || q.play === 'pasar')); u.free = m ? -m.side : 0; const was = u.state; u.update(dt, a, race, k >= CHASERS); if (was !== 'chase' && u.state === 'chase') k++; for (const e of u.ev) { if (e === 'hit') { this.kills++; this.streak = this.time - (this.last ?? -99) < 12 ? (this.streak || 1) + 1 : 1; this.last = this.time } this.ev.push({ e, u }) } u.ev.length = 0 }
    this.time = (this.time || 0) + dt; if (!race || (this.wait -= dt) > 0) return; this.wait = 0.5
    // las que ya no pintan nada vuelven a salir más adelante
    if (this.free) { for (const u of l.slice(0, 2)) if (u.state === 'off' || (u.dist > (u.state === 'wait' ? 520 : 170) && u.state !== 'chase')) this.roam(u, o); return }
    this.R.project(o[0], o[2], this.pl); const L = this.R.L, at = this.dir > 0 ? this.pl.s : L - this.pl.s
    for (const u of l) if ((u.state === 'wreck' || u.state === 'quit' || (u.state === 'wait' && u.missed)) && u.dist > 170 && u.t > 5) { this.mark = max(this.mark, at + 380 + random() * 260); this.post(u) }
  }
  // ── carrera: varios coches y cada patrulla elige al suyo ──
  // l: { c, me, bot, name, time (ya ha llegado), fuera (en pausa) }; null vuelve a perseguir solo al jugador
  corren(l) { this.blancos = l; this.vivos = l ? l.map((b) => b.c) : null; for (const u of this.units) u.b = null }
  tras(b) { return this.units.some((u) => u.state === 'chase' && u.b === b) }
  // al azar entre los que aún no han pasado por delante de ella; a los pilotos de verdad, algo más a menudo
  elige(l, s = null) { const q = s === null ? l : l.filter((b) => this.lleva(b.c) < s - 25); let k = 0; for (const b of q) k += b.bot ? 1 : 1.7; k *= random(); for (const b of q) if ((k -= b.bot ? 1 : 1.7) <= 0) return b; return q[0] || null }
  lleva(c) { this.R.project(c.p[0], c.p[2], this.pl, -1, c.p[1]); return this.dir > 0 ? this.pl.s : this.R.L - this.pl.s }
  // puesto nuevo por delante del coche elegido, lejos de las otras y donde nadie la vea aparecer
  coloca(u, l) {
    const R = this.R, b = this.elige(l); if (!b) return false; const desde = this.lleva(b.c) + 260 + random() * 260, kind = this.kind(KINDS)
    for (let i = 0; i < 40; i++) {
      const p = desde + i * 11; if (p > R.L - 260) break; const s = this.dir > 0 ? p : R.L - p, q = R.at(s, 0, {})
      if (l.some((o) => hypot(o.c.p[0] - q.x, o.c.p[2] - q.z) < 170) || this.units.some((o) => o !== u && o.state !== 'off' && hypot(o.c.p[0] - q.x, o.c.p[2] - q.z) < 120) || !this.fits(R, s, this.dir, kind)) continue
      u.reset(this.dir, { s, kind, R }); u.b = b; u.missed = false; return true
    }
    u.off(); return false
  }
  carrera(dt, a, race) {
    const l = this.units, B = this.blancos.filter((b) => b.c && !b.time && !b.fuera); this.vivos = B.map((b) => b.c); this.time = (this.time || 0) + dt
    if (this.free) for (const b of B) (b.trail ||= new Trail()).add(b.c)
    let k = l.filter((u) => u.state === 'chase').length; const lejos = (u, q) => hypot(u.c.p[0] - q.c.p[0], u.c.p[2] - q.c.p[2])
    for (const u of l) {
      if (u.state === 'off') continue
      const m = l.find((q) => q !== u && q.state === 'chase' && q.b === u.b && (q.play === 'lado' || q.play === 'pasar')); u.free = m ? -m.side : 0
      const was = u.state, antes = u.b, cerca = B.reduce((p, q) => (!p || lejos(u, q) < lejos(u, p) ? q : p), null)
      if (u.quien) { u.b = B.find((q) => q.c === u.quien) || u.b; u.quien = null } // se va a por quien la ha embestido
      if (was === 'wait' && (this.free || !B.includes(u.b))) u.b = this.free ? cerca : this.elige(B, this.dir > 0 ? u.s0 : this.R.L - u.s0)
      else if (was === 'chase' && !B.includes(u.b)) u.b = cerca && lejos(u, cerca) < 90 ? cerca : null
      if (u.b !== antes) { u.pl.R = null; if (this.free) u.trail = u.b?.trail || null; if (was === 'chase' && u.R.trail && u.trail) { u.R = u.trail; u.pr.R = null } }
      u.update(dt, u.b?.c || a, race && !!u.b, k >= CHASERS); if (was !== 'chase' && u.state === 'chase') k++
      if (was === 'wait' && !u.b) u.missed = true
      u.dist = B.reduce((d, q) => min(d, lejos(u, q)), 999); u.mia = lejos(u, { c: a })
      for (const e of u.ev) { const by = this.blancos.find((q) => q.c === u.by) || null; if (e === 'hit' && by?.me) this.suma(); this.ev.push({ e, u, b: u.b, by }) } u.ev.length = 0
    }
    if (!race || (this.wait -= dt) > 0 || !B.length) return; this.wait = 0.5
    if (this.free) { for (const u of l) if (u.state === 'off' || (u.dist > (u.state === 'wait' ? 520 : 170) && u.state !== 'chase')) { const b = B[(random() * B.length) | 0]; if (this.roam(u, b.c.origin())) u.b = b } return }
    for (const u of l) if (u.state === 'off' || ((u.state === 'wreck' || u.state === 'quit' || (u.state === 'wait' && u.missed)) && u.dist > 170 && u.t > 4)) this.coloca(u, B)
  }
  suma() { this.kills++; this.streak = this.time - (this.last ?? -99) < 12 ? (this.streak || 1) + 1 : 1; this.last = this.time }
  // ── salas: el anfitrión manda una foto de cada patrulla y los demás la copian ──
  foto() { const n = (x) => Math.round(x * 1000) / 1000, id = (c) => this.blancos?.find((b) => b.c === c)?.id || ''; return this.units.map((u) => { const c = u.c, o = c.origin(); return [ESTADOS.indexOf(u.state), u.gen, u.kind === 'control' ? 1 : 0, Math.round(u.integrity), ...o.map(n), ...c.q.map(n), n(c.v[0]), n(c.v[2]), u.state === 'chase' ? u.b?.id || '' : '', id(u.by), u.horn > 0 ? 1 : 0] }) }
  static vale(f) { return Array.isArray(f) && f.length === 16 && f.slice(0, 13).every((x) => Number.isFinite(x) && abs(x) < 1e6) && Number.isInteger(f[0]) && f[0] >= 0 && f[0] < 5 && abs(hypot(...f.slice(7, 11)) - 1) < 0.02 && hypot(f[11], f[12]) < 100 && typeof f[13] === 'string' && typeof f[14] === 'string' }
  recibe(l) { if (!Array.isArray(l)) return; const now = performance.now(); this.units.forEach((u, i) => { if (Squad.vale(l[i])) u.net = { f: l[i], t: now, n: true } }) }
  copia(dt, a) {
    this.time = (this.time || 0) + dt; const B = this.blancos || [], oa = a.origin()
    for (const u of this.units) {
      const q = u.net; if (!q) continue; const f = q.f, st = ESTADOS[f[0]], c = u.c, was = u.state; let snap = false
      if (q.n) { q.n = false
        if (u.ng !== f[1] || (st === 'wait' && was !== 'wait')) { u.ng = f[1]; u.reset(1, { kind: f[2] ? 'control' : 'acera' }); snap = true }
        u.b = B.find((b) => b.id === f[13]) || null; u.integrity = f[3]; u.horn = f[15] ? 1 : -1
        if (st === 'off') { if (u.state !== 'off') u.off(); continue }
        const by = B.find((b) => b.id === f[14]) || null
        if (st !== u.state) {
          if (st === 'chase') { u.state = 'chase'; u.t = 0; this.ev.push({ e: 'go', u, b: u.b, by }) }
          else if (st === 'wreck') { const p = c.origin(), R = c.R; u.wreck({ x: p[0] - R[2] * 1.8 + R[0] * 0.6, y: p[1] + 0.6, z: p[2] - R[8] * 1.8 + R[6] * 0.6, n: [R[2], R[8]] }, 14); if (by?.me) this.suma(); this.ev.push({ e: by ? 'hit' : 'crash', u, b: u.b, by }) }
          else if (st === 'quit') { if (was === 'chase') this.ev.push({ e: 'lost', u, b: u.ab, by }); u.state = 'quit'; u.t = 0 }
          else u.state = st
        }
        if (u.b) u.ab = u.b
      }
      u.t += dt; u.blink += dt; u.live = 1; const lead = min(0.25, (performance.now() - q.t) / 1000 + 0.03), x = f[4] + f[11] * lead, y = f[5], z = f[6] + f[12] * lead, o = c.origin(), k = snap || hypot(x - o[0], z - o[2]) > 8 ? 1 : 1 - Math.exp(-20 * dt), d = c.q.reduce((s, v, i) => s + v * f[7 + i], 0) < 0 ? -1 : 1
      c.q = c.q.map((v, i) => v + (f[7 + i] * d - v) * k); const n = hypot(...c.q) || 1; c.q = c.q.map((v) => v / n); c.mat()
      const r = c.rot(0, c.spec.cg, c.zcg), Y = o[1] + (y - o[1]) * k; c.p = [o[0] + (x - o[0]) * k + r[0], Y + r[1], o[2] + (z - o[2]) * k + r[2]]; c.v = [f[11], 0, f[12]]; c.w = [0, 0, 0]
      const v = c.speed; for (const w of c.wheels) { w.ang += (v / c.spec.tyre.r) * dt; w.om = v / c.spec.tyre.r; w.cx = c.p[0] + c.R[0] * w.x + c.R[2] * w.z; w.cy = Y; w.cz = c.p[2] + c.R[6] * w.x + c.R[8] * w.z; w.hit = true }
      c.input.brake = 0; c.throttle = 0.6; c.rpm = 1200 + min(1, abs(v) / 45) * 3600
      u.dist = u.mia = hypot(oa[0] - c.p[0], oa[2] - c.p[2]); const F = [-a.R[2], -a.R[8]], al = (c.p[0] - oa[0]) * F[0] + (c.p[2] - oa[2]) * F[1]; u.gap = abs(al) < 4.6 ? -1 : al > 0 ? -al : -al - 4.4; u.ahead = -al
    }
  }
  sync(eye) { for (const u of this.units) u.sync(eye) }
  effects(parts, dt) { for (const u of this.units) u.effects(parts, dt) }
  // ── vista única para cámara, sonido y pruebas: la que más importa ahora ──
  get chasing() { return this.units.filter((u) => u.state === 'chase' && (!this.blancos || u.b?.me)).sort((a, b) => a.dist - b.dist) }
  get lead() { const d = (u) => (this.blancos ? u.mia ?? 999 : u.dist); return this.chasing[0] || this.units.reduce((a, b) => (b.state !== 'off' && (a.state === 'off' || d(b) < d(a)) ? b : a)) }
}
Object.defineProperty(Squad.prototype, 'dist', { get() { return this.blancos ? this.lead.mia ?? 999 : this.lead.dist } })
for (const k of ['c', 'm', 'state', 'gap', 'live', 'near', 'integrity', 'escape', 'play', 't', 'horn']) Object.defineProperty(Squad.prototype, k, { get() { return this.lead[k] } })
