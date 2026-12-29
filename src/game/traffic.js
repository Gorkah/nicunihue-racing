import { Escort, ram } from './escort.js'
// Tráfico de todos los mapas: coches a paso tranquilo y autobuses que salen de la parada, repartidos al azar en cada salida.
// Los que quedan atrás vuelven a aparecer más adelante, siempre fuera de la vista.
// Circulan sobre el eje del recorrido; al recibir un golpe pasan a ser un cuerpo suelto que resbala, se para y pone las luces de avería.
import * as T from '../../lib/three.module.js'
import { pbr } from '../world/util.js'
import { bus } from '../world/campusBus.js'
const { min, max, abs, hypot, atan2, sqrt, round, sin, cos, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mod = (s, L) => ((s % L) + L) % L, ang = (a) => atan2(Math.sin(a), Math.cos(a))
const COLORS = [0xe9eae8, 0x9ea3a6, 0x1a1c1f, 0x233a63, 0x8c1b19, 0xc4c7c8, 0x4a5054, 0x6d7f5a, 0xf0f0ee, 0x2d5f8f], SEEN = 420, DAMP = 1.6, CARS = 14, BUSES = 4, VIEW = 2200, HIDE = 450
const BUS = { id: 'bus', dim: [2.55, 3.02, 12], wb: 5.92, mass: 11500, front: -3.2 }

async function models(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], cars = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n
  for (const c of cars) c.g = c.g.map(([nv, ni]) => {
    const d = new DataView(b, o), p = new Float32Array(nv * 3), q = new Float32Array(nv * 3), k = new Float32Array(nv * 3), u = new Float32Array(nv * 2), g = new T.BufferGeometry()
    for (let i = 0; i < nv; i++) { const e = i * 14; for (let j = 0; j < 3; j++) { p[i * 3 + j] = d.getInt16(e + j * 2, true) / 10000; q[i * 3 + j] = d.getInt8(e + 6 + j) / 127; k[i * 3 + j] = (d.getUint8(e + 9 + j) / 255) ** 2 } u[i * 2] = d.getUint8(e + 12) / 255; u[i * 2 + 1] = d.getUint8(e + 13) / 255 }
    o += Math.ceil((nv * 14) / 4) * 4; g.setIndex(new T.BufferAttribute(new Uint16Array(b, o, ni), 1)); o += Math.ceil((ni * 2) / 4) * 4
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('color', new T.BufferAttribute(k, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g
  })
  return cars
}
const amber = new T.MeshBasicMaterial({ color: new T.Color(0xff8a10).multiplyScalar(4) }), stopLit = new T.MeshStandardMaterial({ color: 0x6a0608, roughness: 0.25, emissive: 0xff1408, emissiveIntensity: 2.4 })
// intermitentes de un lado: una pastilla delante, otra detrás y otra en la aleta, apoyadas en la chapa
function blinker(geos, side, w, len) {
  const skin = (x, y, z) => { let hit = null; for (const g of geos) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (abs(p.getX(i) - x) < 0.09 && abs(p.getY(i) - y) < 0.09 && (hit === null || p.getZ(i) * z > hit * z)) hit = p.getZ(i) } return hit }
  const g = [], add = (x, y, z, a, b, c) => { const q = new T.BoxGeometry(a, b, c); q.translate(x, y, z); g.push(q) }, x = side * w * 0.40
  for (const [z, y] of [[-1, 0.66], [1, 0.84]]) { const s = skin(x, y, z); if (s !== null && abs(s) > len * 0.3) add(x, y, s + z * 0.004, 0.15, 0.055, 0.03) } return merge(g)
}
function merge(l) { const p = [], n = [], ix = []; for (const g of l) { const k = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (const i of g.index.array) ix.push(i + k) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g }

// Un vehículo: posición del centro (x, z), rumbo, velocidad y su caja de choque
class Unit {
  constructor(spec) { Object.assign(this, { spec, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, v: 0, s: 0, u: 0, dir: 1, roll: 0, jx: 0, jz: 0, jw: 0, on: false, loose: false, hurt: 0 }); this.m = spec.mass; this.I = (spec.mass * (spec.dim[0] ** 2 + spec.dim[2] ** 2)) / 12; this.box = { x: 0, z: 0, fx: 0, fz: -1, L: spec.dim[2] / 2 - 0.05, W: spec.dim[0] / 2 - 0.04, bot: -1e9, top: 1e9, mu: 0.35, soft: 0.6, kind: 'car', body: this } }
  // golpe recibido: impulso y brazo en planta. Los roces no lo sacan de su carril
  push(ix, iz, rx, rz, v, nx, nz) { this.jx += ix; this.jz += iz; this.jw += rz * ix - rx * iz; if (!(v < this.hv)) { this.hv = v; this.hp = [rx, rz, -nx, -nz] } }
  // el escudo del loro lo lanza por los aires: velocidad, giro, salto y, si hay altura, una vuelta de campana entera
  launch(vx, vz, w, up, tum) { Object.assign(this, { vx, vz, w, loose: true, rest: 0, hurt: 1, dv: 1, near: true, jx: 0, jz: 0, jw: 0, hop: Math.max(this.hop || 0, 0.02), vy: up, tum, air: 0, fly: (2 * up) / 9.81 }) }
  frame() { const b = this.box; b.x = this.x; b.z = this.z; b.fx = -Math.sin(this.yaw); b.fz = -Math.cos(this.yaw) }
  step(dt, W) {
    if (this.jx || this.jz) {
      const dv = hypot(this.jx, this.jz) / this.m; if (!this.loose) { this.dv = (this.dv || 0) + dv; if (this.dv > 0.35) { this.loose = true; this.rest = 0; this.hurt = 1; this.vx += (this.jx / dv / this.m) * (this.dv - dv); this.vz += (this.jz / dv / this.m) * (this.dv - dv) } }
      if (this.loose) { this.vx += this.jx / this.m; this.vz += this.jz / this.m; this.w = clamp(this.w + this.jw / this.I, -5, 5); if (dv > 0.04) this.rest = 0 } this.jx = this.jz = this.jw = 0
    }
    if (this.hop > 0) { this.vy -= 9.81 * dt; this.hop += this.vy * dt; this.air += dt; if (this.hop <= 0) { this.hop = this.vy = this.tum = 0; this.land = true } }
    else if (this.loose) { // frenado a fondo: agarre a lo largo y de lado, y la guiñada se apaga sola
      const b = this.box, a = this.vx * b.fx + this.vz * b.fz, u = this.vz * b.fx - this.vx * b.fz, sp = hypot(a, u), k = sp > 0.02 ? max(0, sp - 6.4 * (W.grip || 1) * dt) / sp : 0; this.vx *= k; this.vz *= k; this.w *= max(0, 1 - (sp > 1 ? DAMP : 6) * dt); this.v = a * k; if (sp < 0.05 && abs(this.w) < 0.05) { this.rest += dt; this.vx = this.vz = this.w = 0 }
    }
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.w * dt; this.frame()
  }
  // contra vallas, coches aparcados y árboles: se le quita la velocidad de entrada
  bump(obs) {
    const b = this.box, stop = (d, nx, nz, X, Z) => { this.x += nx * d; this.z += nz * d; const vn = (this.vx + this.w * Z) * nx + (this.vz - this.w * X) * nz; if (vn < 0) { const r = Z * nx - X * nz, j = (-1.15 * vn) / (1 / this.m + (r * r) / this.I); this.vx += (j * nx) / this.m; this.vz += (j * nz) / this.m; this.w += (r * j) / this.I } }
    for (const i of [-1, 0, 1]) for (const j of [-1, 1]) {
      const X = b.fx * b.L * i - b.fz * b.W * j, Z = b.fz * b.L * i + b.fx * b.W * j, x = this.x + X, z = this.z + Z
      for (const s of obs.segs) { if (s.bot > this.y + 1.4 || s.top < this.y + 0.1) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = ((x - s.ax) * dx + (z - s.az) * dz) / (s.len * s.len); if (t < 0 || t > 1) continue; let nx = -dz / s.len, nz = dx / s.len; if ((this.x - s.ax) * nx + (this.z - s.az) * nz < 0) { nx = -nx; nz = -nz } const d = s.pad - ((x - s.ax) * nx + (z - s.az) * nz); if (d > 0 && d < 1.2) stop(d, nx, nz, X, Z) }
      for (const q of obs.boxes) { if (q.body || q.bot > this.y + 1.4 || q.top < this.y + 0.1) continue; const p = x - q.x, r = z - q.z, a = p * q.fx + r * q.fz, u = r * q.fx - p * q.fz, da = q.L - abs(a), du = q.W - abs(u); if (da > 0 && du > 0) da < du ? stop(da, q.fx * Math.sign(a), q.fz * Math.sign(a), X, Z) : stop(du, -q.fz * Math.sign(u), q.fx * Math.sign(u), X, Z) }
    }
    for (const c of obs.circles) { if (c.gone || c.top < this.y + 0.1 || c.bot > this.y + 1.4) continue; const p = c.x - this.x, r = c.z - this.z, a = p * b.fx + r * b.fz, u = r * b.fx - p * b.fz, da = b.L + c.r - abs(a), du = b.W + c.r - abs(u); if (da > 0 && du > 0) { const f = da < du, s = Math.sign(f ? a : u), nx = (f ? b.fx : -b.fz) * -s, nz = (f ? b.fz : b.fx) * -s; stop(min(da, du), nx, nz, p, r) } }
  }
}

export class Traffic {
  static async create(scene, W) { const t = new Traffic(scene, W); t.models = await models('assets/cars/transit.bin'); t.build(); return t }
  constructor(scene, W) {
    this.campus = !!W.streets; this.scene = scene; this.W = W; this.list = []; this.off = false; this.time = 0; this.ev = []; const near = W.obstacles, out = { segs: null, circles: null, boxes: [] }
    this.fixed = near; W.traffic = this
    // los vehículos cercanos se suman a los obstáculos fijos
    W.obstacles = (x, z) => { const o = near(x, z); let any = false; for (const c of this.list) if (c.on && abs(c.x - x) + abs(c.z - z) < c.spec.dim[2] / 2 + 7) { if (!any) { any = true; out.segs = o.segs; out.circles = o.circles; out.boxes.length = 0; out.boxes.push(...o.boxes) } out.boxes.push(c.box) } return any ? out : o }
  }
  build() {
    const mesh = (g, m, to, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = sh; to.add(o); return o }, lights = (c, L, R) => { c.L = mesh(L, amber, c.g, false); c.R = mesh(R, amber, c.g, false); c.L.visible = c.R.visible = false }
    for (let i = 0; i < CARS; i++) {
      const M = this.models[i % this.models.length], c = new Unit({ ...M, mass: 1250 }), [paint, rest, brake, wheel] = M.g; c.g = new T.Group(); c.g.visible = false; c.g.rotation.order = 'YXZ'
      c.skin = [mesh(paint, new T.MeshPhysicalMaterial({ color: COLORS[i % COLORS.length], metalness: i % 3 ? 0.35 : 0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }), c.g), mesh(rest, pbr(), c.g)]; c.stop = mesh(brake, pbr(), c.g, false); c.clean = [paint, rest]
      c.wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => { const h = new T.Group(), q = mesh(wheel, pbr(), h); h.position.set((sx * M.track[sz < 0 ? 0 : 1]) / 2, M.r, (sz * M.wb) / 2); h.rotation.order = 'YXZ'; if (sx < 0) q.rotation.y = PI; h.front = sz < 0; c.g.add(h); return h })
      M.bl ||= [-1, 1].map((s) => blinker([paint, rest], s, M.dim[0], M.dim[2])); lights(c, ...M.bl); this.scene.add(c.g); this.list.push(c)
    }
    for (let i = 0; i < BUSES; i++) {
      const c = new Unit(BUS); c.bus = true; c.g = new T.Group(); c.g.visible = false; c.g.rotation.order = 'YXZ'; bus(c.g, new T.Matrix4(), this.campus ? '' : (this.W.info?.name || 'La Rabassada').toUpperCase()); const x = c.g.children[1]; this.axles ||= axles(x.geometry); x.geometry = this.axles.body
      c.wheels = this.axles.wheels.map((g, k) => { const h = new T.Group(); h.position.set(0, 0.5, k ? 2.72 : -3.2); mesh(g, pbr(), h); c.g.add(h); return h }); const side = (s) => { const l = []; for (const [x, y, z, a, b, d] of [[1.11, 0.77, -6.03, 0.17, 0.26, 0.05], [1.272, 0.72, -4.1, 0.03, 0.05, 0.13], [1.272, 0.72, 1.75, 0.03, 0.05, 0.13], [1.07, 1.12, 5.985, 0.14, 0.14, 0.04]]) { const q = new T.BoxGeometry(a, b, d); q.translate(x * s, y, z); l.push(q) } return merge(l) }
      this.axles.bl ||= [side(-1), side(1)]; lights(c, ...this.axles.bl); this.scene.add(c.g); this.list.push(c)
    }
  }
  // paradas de autobús que toca un recorrido, en el sentido real de la marcha
  stopsOn(R) {
    const M = this.W.road, l = []; for (const q of this.W.stops) { const p = M.at(q.s, 0, {}), o = R === M ? { s: q.s, d: 0, tx: p.tx, tz: p.tz } : R.project(p.x, p.z, {}); const dir = (o.tx * p.tx + o.tz * p.tz > 0 ? 1 : -1) * (q.dir || 1); if (o.d < 3 && !l.some((k) => k.dir === dir && abs(k.s - o.s) < 20)) l.push({ s: o.s, n: q.n, dir, busy: BUSY.has(q.n) }) } return l
  }
  // reparte los vehículos al azar. `from`: metro de la salida. Cada vez cambian cuántos, cuáles, dónde, en qué sentido y a qué velocidad
  reset(mode, dir, on = true, from = dir > 0 ? 0 : this.W.way.L) {
    this.escort = new Escort()
    const { W } = this, S = W.streets, free = !!S && mode === S.free, R = W.way, L = R.L; this.time = 0; this.ev.length = 0; this.mode = mode; this.dir = dir; this.free = free; this.ways = free ? [W.road, ...S.routes.filter((q) => !q.narrow), ...(S.albaRoute ? [S.albaRoute] : [])] : [R]; this.stops = new Map(this.ways.map((q) => [q, this.stopsOn(q)])); this.on = on && !this.off
    // en recorridos largos se reparte lo que hay por delante y se va reponiendo; en los cortos, toda la vuelta
    this.span = free ? 0 : L > 2600 || !this.ring(R) ? min(VIEW, L / 2 - 60) : 0; const len = this.span || L - 200, mix = (l) => l.map((q) => [Math.random(), q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), cars = mix(this.list.filter((c) => !c.bus)), buses = this.list.filter((c) => c.bus)
    if (!this.campus) R.wide ??= wide(R)
    for (const c of this.list) c.lost = false; const n = free ? cars.length : clamp(round(len / (this.campus ? 185 : 215) + J() * 2), 4, cars.length), m = free ? 4 : R.narrow ? 0 : clamp(round(len / 620), 1, buses.length); for (const c of this.list) { this.heal(c); c.on = false; c.g.visible = false; c.R0 = R }; if (!this.on) return
    buses.slice(0, m).forEach((c, i) => { this.temper(c); if (free) { this.scatter(c, from, 90); return } const a = 200 + (i / m) * (len - 100), l = this.stops.get(R).filter((q) => { const p = this.along(q.s - from); return !q.busy && this.fits(R, q.s) && p > a - 60 && p < a + (len / m) * 1.1 && !buses.some((b) => b.on && (b.stopAt === q || (b.dir === q.dir && abs(b.s - q.s) < 45))) }); if (l.length && Math.random() < 0.8) this.halt(c, l[(Math.random() * l.length) | 0]); else for (let k = 0; k < 8; k++) { c.dir = this.heads(0.6); c.s = from + dir * (a + Math.random() * (200 + k * 60)); if (this.fits(R, c.s)) { this.ride(c); if (this.free1(c)) break; c.on = false; c.phase = null } } })
    cars.slice(0, n).forEach((c, i) => { c.skin[0].material.color.setHex(COLORS[(Math.random() * COLORS.length) | 0]); this.temper(c); if (free) { this.scatter(c, from, 60); return } c.dir = this.heads(0.58); for (let k = 0; k < 6; k++) { c.s = from + dir * (130 + ((i + Math.random() * 0.8) / n) * (len - 60)); this.enter(c); if (this.free1(c)) return } c.on = false; c.lost = true })
    this.look = 0
  }
  // carácter de cada conductor
  temper(c) { const fast = this.campus ? 0 : 3; c.cruise = c.bus ? 9.5 + fast * 0.7 : 7.6 + fast + Math.random() ** 1.4 * 5.4; c.off0 = c.bus ? 0 : J() * 0.4 }
  // sentido de un vehículo nuevo: donde no caben dos de frente, todos van hacia el mismo lado
  heads(p) { const f = this.W.way.flow; return f ? f * this.dir : Math.random() < p ? this.dir : -this.dir }
  // ¿el recorrido se cierra sobre sí mismo?
  ring(R) { return this.campus && !R.open }
  // los autobuses no se meten por las calles estrechas: circulan entre los extremos del tramo ancho en el que están
  fits(R, s) { return !R.wide || R.wide.some((q) => s > q[0] + 60 && s < q[1] - 60) }
  left(c) { const R = c.R0, z = (c.bus && R.wide?.find((q) => c.s >= q[0] && c.s <= q[1])) || [0, R.L]; return c.dir > 0 ? z[1] - c.s : c.s - z[0] }
  along(x) { x *= this.dir; if (!this.ring(this.W.way)) return x; const L = this.W.way.L; x = mod(x, L); return x > L / 2 ? x - L : x }
  // entra ya en marcha en su carril
  enter(c) { const L = c.R0.L; c.s = this.ring(c.R0) ? mod(c.s, L) : clamp(c.s, 30, L - 30); c.on = true; c.v = c.cruise * 0.8; c.u = c.u1 = this.lane(c); this.pin(c) }
  ride(c) { c.stops = this.stops.get(c.R0) || []; c.phase = 'go'; c.t = 9; this.enter(c); c.stopAt = this.next(c) }
  halt(c, q) { c.stops = this.stops.get(c.R0) || []; c.on = true; c.dir = q.dir; c.s = q.s; c.stopAt = q; c.phase = 'wait'; c.t = 0; c.v = 0; c.u = c.u1 = this.kerb(c); this.pin(c) }
  free1(c) { return !this.list.some((q) => q !== c && q.on && hypot(q.x - c.x, q.z - c.z) < (c.phase === 'wait' ? 45 : q.bus || c.bus ? 26 : 16)) }
  // lo cambia de sitio por delante del jugador, sin que se vea aparecer
  move(c, ps, o, foes) {
    const R = this.W.way, L = R.L, was = [c.s, c.dir, c.R0]; this.heal(c); this.temper(c); c.R0 = R
    for (let i = 0; i < 12; i++) {
      const l = c.bus && Math.random() < 0.7 ? this.stops.get(R).filter((q) => { const p = this.along(q.s - ps); return !q.busy && this.fits(R, q.s) && p > HIDE && p < this.span + 200 && !this.list.some((b) => b !== c && b.on && b.bus && (b.stopAt === q || (b.dir === q.dir && b.R0 === R && abs(b.s - q.s) < 45))) }) : []
      if (l.length) this.halt(c, l[(Math.random() * l.length) | 0]); else { const s = ps + this.dir * (HIDE + 60 + Math.random() * (this.span - HIDE)); if (!this.ring(R) && (s < 40 || s > L - 40 || (c.bus && !this.fits(R, s)))) continue; c.s = s; c.dir = this.heads(0.5); c.bus ? this.ride(c) : this.enter(c) }
      if (hypot(c.x - o[0], c.z - o[2]) > SEEN && this.free1(c) && !foes.some((q) => hypot(q.c.p[0] - c.x, q.c.p[2] - c.z) < 25)) return true
    }
    if (this.ring(R)) { [c.s, c.dir, c.R0] = was; c.bus ? this.ride(c) : this.enter(c) } else c.on = false; c.g.visible = false; return false
  }
  // exploración: en cualquier calle, entre `near` y 620 m del jugador (o del metro de salida)
  scatter(c, o, near = HIDE) {
    if (!Array.isArray(o)) { const p = this.W.road.at(o, 0, {}); o = [p.x, 0, p.z] }
    for (let i = 0; i < 25; i++) { c.R0 = this.ways[(Math.random() * this.ways.length) | 0]; const s = Math.random() * c.R0.L, p = c.R0.at(s, 0, tmp), d = hypot(p.x - o[0], p.z - o[2]); if (d < near || d > 620) continue; c.s = s; c.dir = c.R0 === this.W.streets.albaRoute ? 1 : Math.random() < 0.5 ? 1 : -1; c.bus ? this.ride(c) : this.enter(c); if (this.free1(c)) return true } c.on = false; c.g.visible = false; return false
  }
  // repone cada poco los que ya han quedado atrás
  renew(o, foes) {
    if (!this.on || this.time < (this.look || 0)) return; this.look = this.time + 0.4; const R = this.W.way; if (this.free) { for (const c of this.list) if (!c.on || (hypot(c.x - o[0], c.z - o[2]) > 700 && !(c.loose && c.rest < 6))) { this.heal(c); this.temper(c); this.scatter(c, o) } return }
    if (!this.span) return; R.project(o[0], o[2], pr, -1, o[1]); if (pr.d > 40) return; const ps = pr.s
    for (const c of this.list) { if (!c.on) { if (c.lost) c.lost = !this.move(c, ps, o, foes); continue } const a = this.along(c.s - ps), rest = this.ring(R) ? 1e9 : this.left(c), d = hypot(c.x - o[0], c.z - o[2]), end = (rest < 75 && c.v < 0.2) || (rest < 230 && d > 260); // cerca de los extremos, fuera antes de que se vea la cola
      if ((d > SEEN - 40 && (a < -260 || a > this.span + 260)) || (end && d > 120)) c.lost = !this.move(c, ps, o, foes) }
  }
  heal(c) { c.guard = false; c.target = null; c.hop = c.vy = c.tum = c.rep = 0; c.land = false; c.oy = 0; c.lame = 0; c.over = null; c.rev = c.fin = false; c.jam = c.stuck = c.give = 0; c.loose = false; c.hurt = c.dv = c.rest = c.v = c.vx = c.vz = c.w = c.jx = c.jz = c.jw = 0; c.hv = 0; c.hp = null; c.blink = 0; c.held = 0; c.phase = null; if (c.dented) { c.skin.forEach((m, i) => { m.geometry.dispose(); m.geometry = c.clean[i] }); c.dented = false } }
  hw(c) { return c.R0.at(c.s, 0, tmp).hw }
  lane(c) { const h = this.hw(c); return c.dir * (min(h * 0.5, 2.3) + (c.off0 || 0)) }
  kerb(c) { return c.dir * (this.hw(c) - 1.42) }
  // coloca un vehículo sobre su carril a partir de los dos ejes. px, pz, py: dónde quedó, para medir su velocidad
  // (x, z ya las ha movido la física en los coches cercanos)
  pin(c) { const R = c.R0, h = c.spec.wb / 2, a = R.at(mod(c.s + c.dir * h, R.L), c.u, A), b = R.at(mod(c.s - c.dir * h, R.L), c.u - (c.du || 0) * c.spec.wb, B); c.x = (a.x + b.x) / 2; c.z = (a.z + b.z) / 2; const y = atan2(b.x - a.x, b.z - a.z); c.turn = ang(y - c.yaw); c.yaw = y; if (c.bus) { c.x += Math.sin(y) * 0.24; c.z += Math.cos(y) * 0.24 } if (c.oy) { c.x += c.ox; c.z += c.oz; c.yaw = y + c.oy } c.px = c.x; c.pz = c.z; c.py = c.yaw; c.y = (a.y + b.y) / 2; c.frame() }
  // un paso de física, solo para lo que el jugador puede tocar
  step(dt) {
    for (const c of this.list) if (c.on && (c.near || c.loose)) {
      if (c.guard && !c.loose) ram(c)
      c.step(dt, this.W)
    }
  }
  // decide velocidad y carril una vez por fotograma. `others`: coches con física propia (jugador y patrulla)
  update(dt, player, foe, seen, bills) {
    this.time += dt; const oth = [player]; const foes = foe ? (foe.units || [foe]).filter((q) => q.state !== 'off' && (q.live > 0 || q.dist < 400)) : [], hunt = foes.filter((q) => q.state === 'chase'); for (const q of foes) oth.push(q.c); this.renew(player.origin(), foes)
    if (bills && this.escort.update(player,this.list,bills,hunt)) this.ev.push({escort:true})
    for (const c of this.list) {
      if (!c.on) continue; const R = c.R0, o = player.origin(), gone = hypot(o[0] - c.x, o[2] - c.z); c.dist = gone; c.near = gone < 40 || foes.some((q) => q.near && hypot(q.c.p[0] - c.x, q.c.p[2] - c.z) < 30); c.t = (c.t || 0) + dt
      if (c.guard && bills && (!c.loose || c.rest > .8)) {
        c.loose=false
        c.rest=c.dv=0
        c.bump(this.fixed(c.x,c.z))
        this.escort.drive(c,player,dt)
        this.show(c,dt,seen)
        continue
      }
      if (c.loose) {
        c.bump(this.fixed(c.x, c.z)); if (c.hp && c.hv > 2.5) this.dent(c); c.hp = null; c.hv = 0; c.stopOn = true; c.blink = c.rest > 0.4 || hypot(c.vx, c.vz) < 3 ? 3 : 0
        if (c.rest > 3.2) { const X = o[0] - c.x, Z = o[2] - c.z, l = c.spec.dim[2] / 2; if (gone > l + 3.4 || X * c.box.fx + Z * c.box.fz < -l - 1.6) this.recover(c) }
        if (gone > 260 && c.rest > 6) { R.project(c.x, c.z, pr, -1, c.y); const s = pr.s, bus = c.bus; this.heal(c); c.s = s; c.u = this.lane(c); if (bus) { c.phase = 'go'; c.stopAt = this.next(c) } this.pin(c) }
        this.show(c, dt, seen); continue
      }
      c.dv = max(0, (c.dv || 0) - dt * 0.3); c.hp = null; c.hv = 0; if (c.oy) { const k = min(1, dt * c.v * 0.35); c.ox -= c.ox * k; c.oz -= c.oz * k; c.oy -= c.oy * k; if (abs(c.oy) < 0.004) c.oy = 0 }
      let want = c.cruise; const i0 = c.s / 2; for (let k = 0; k < 14; k++) { const q = abs(R.curv[mod(round(i0 + c.dir * k), R.n - 1)]); want = min(want, sqrt((c.bus ? 1.5 : 2.1) / max(q, 1e-3) + 2 * 1.6 * max(0, k * 2 - 4))) }
      if (c.bus) want = min(want, this.drive(c, dt, player)); else c.u1 = this.lane(c)
      // en una curva muy cerrada no caben dos autobuses: espera fuera quien aún no ha entrado
      if (c.bus && c.phase !== 'wait') { const K = (k) => abs(R.curv[mod(round(i0 + c.dir * k), R.n - 1)]) > 0.055; let a = -6; while (a < 26 && !K(a)) a++; if (a < 26) { let b = a; while (b < a + 30 && (K(b) || K(b + 1) || K(b + 2) || K(b + 3))) b++; for (const q of this.list) if (q.bus && q.on && q !== c && q.R0 === R && !q.loose && q.dir !== c.dir) { const x = mod((q.s - c.s) * c.dir + 40, R.L) - 40; if (x > -8 && x < b * 2 + 34 && a * 2 > 7 && (x < b * 2 + 3 || c.dir < 0)) want = min(want, sqrt(3 * max(0, a * 2 - 11))) } } }
      // en curva, un autobús de cara ocupa más de su carril: se le deja sitio
      if (!c.bus || c.phase === 'go') { const bend = (s) => { for (let k = -5; k <= 5; k += 2) if (abs(R.curv[mod(round(s / 2) + k, R.n - 1)]) > 0.012) return true }; if (this.list.some((q) => q.bus && q.on && q !== c && q.R0 === R && !q.loose && q.dir !== c.dir && mod((q.s - c.s) * c.dir + 14, R.L) < 60 && (bend(q.s) || bend((q.s + c.s) / 2)))) c.u1 = c.bus ? this.kerb(c) + c.dir * 0.1 : c.dir * (this.hw(c) - c.spec.dim[0] / 2 - 0.3) }
      // te ve venir: de cara o por detrás, se arrima a su derecha para dejarte hueco
      { const X = o[0] - c.x, Z = o[2] - c.z, a = X * c.box.fx + Z * c.box.fz, u = Z * c.box.fx - X * c.box.fz, close = (player.v[0] * c.box.fx + player.v[2] * c.box.fz - c.v) * (a > 0 ? -1 : 1); c.shy = close > 5 && abs(u) < 4 && abs(a) < 12 + close * 2.6 && !(c.bus && c.phase !== 'go'); if (c.shy) { c.u1 = c.dir * (this.hw(c) - c.spec.dim[0] / 2 - 0.12); if (a > 0 && abs(u) < 2.4) want = min(want, c.cruise * 0.55) } }
      if (!this.ring(R)) { const l = this.left(c); if (l < 120) want = min(want, sqrt(3 * max(0, l - 14))); if (l < 70) c.u1 = c.bus ? this.kerb(c) : c.dir * (this.hw(c) - c.spec.dim[0] / 2 - 0.15); if (c.bus && l < 16 && c.v < 0.1 && c.phase === 'go') { c.phase = 'wait'; c.fin = true } }
      // autobús parado en la parada: lo adelanta si no viene nadie de cara ni estás tú cerca
      if (!c.bus) {
        const past = (q) => mod((c.s - q.s) * c.dir + 60, R.L) - 60, V = c.over; if (V && (!V.on || V.R0 !== R || V.v > 2 || past(V) > 15 || past(V) < -55)) c.over = null
        if (!c.over) { const q = this.list.find((q) => q.on && q.bus && q.R0 === R && !q.loose && q.dir === c.dir && q.phase === 'wait' && past(q) < -15 && past(q) > -36 && this.hw(q) + abs(q.u) - q.spec.dim[0] / 2 - c.spec.dim[0] > 0.7); if (q && gone > 75 + 9 * hypot(player.v[0], player.v[2]) && !this.list.some((k) => k !== c && k.on && k.R0 === R && ((k.dir !== c.dir && mod((k.s - c.s) * c.dir, R.L) < 60 + k.cruise * 11) || k.over === q || (k.dir === c.dir && k !== q && past(k) < 0 && past(k) > past(q))))) { c.over = q; c.halt = 0 } }
        if (c.over && c.v < 0.2 && (c.halt += dt) > 3) c.over = null // se ha quedado sin hueco: vuelve a la fila
        if (c.over) { c.u1 = c.over.u - c.dir * (c.over.spec.dim[0] / 2 + c.spec.dim[0] / 2 + 0.5); want = min(want, abs(c.u - c.u1) > 0.6 && past(c.over) < 0 ? 3 : 5.5); if (past(c.over) > 10.5) c.u1 = this.lane(c) }
      }
      // hueco por delante: otros vehículos y los coches con física
      let face = false, back = false, tail = 1e9, nose = false; const fx = c.box.fx, fz = c.box.fz, half = c.spec.dim[2] / 2, ahead = (x, y, z, l, vx, vz, W) => { if (abs(y - c.y) > 2.8) return; const X = x - c.x, Z = z - c.z, a = X * fx + Z * fz, u = abs(Z * fx - X * fz); if (a < 0 || a > 34 || u > (c.spec.dim[0] + W) / 2 + 0.25 + a * 0.012) return; const g = a - half - l / 2, w = vx * fx + vz * fz; want = min(want, max(0, w > 0 ? w + (g - 5) * 0.5 : (g - 5 + w * 1.2) * 0.45)) }
      for (const q of this.list) if (q.on && q !== c) if (q.R0 === R && !q.loose && !q.guard) { // por la misma calle se mide a lo largo de ella, que en las curvas no es lo mismo que en línea recta
        const a = mod((q.s - c.s) * c.dir, R.L), lap = abs(q.u - c.u) < (c.spec.dim[0] + q.spec.dim[0]) / 2 + 0.15, len = half + q.spec.dim[2] / 2; if (lap && R.L - a < 40) tail = min(tail, R.L - a - len); if (a > 60 || q === c.over || !lap) continue; const g = a - len; want = min(want, max(0, q.dir === c.dir ? q.v + (g - (q.bus && (q.phase === 'wait' || q.phase === 'in' || q.v < 2) ? 11.5 : 5)) * 0.5 : (g - (q.over ? 24 : 5)) * 0.4)); if (q.dir !== c.dir && g < 12) face = true; if (q.dir === c.dir && q.rev && g < 7) back = true } else { ahead(q.x, q.y, q.z, q.spec.dim[2], q.vx, q.vz, q.spec.dim[0]); if (this.free && !q.loose && this.yields(c, q, dt)) want = min(want, sqrt(3 * max(0, this.cut - half - q.spec.dim[0] / 2 - 1.5))) } for (const q of oth) { const p = q.origin(), X = p[0] - c.x, Z = p[2] - c.z, a = X * fx + Z * fz; ahead(p[0], p[1], p[2], q.spec.dim[2], q.v[0], q.v[2], q.spec.dim[0]); if (a > 0 && a < half + q.spec.dim[2] / 2 + 6 && abs(Z * fx - X * fz) < (c.spec.dim[0] + q.spec.dim[0]) / 2 + 0.3 && hypot(q.v[0], q.v[2]) < 1.2) nose = true }
      // con la patrulla detrás a toda prisa, se arrima
      if (hunt.length && !c.bus) { if (hunt.some((q) => hypot(q.c.p[0] - c.x, q.c.p[2] - c.z) < 60)) { c.u1 = c.dir * (this.hw(c) - 0.95); want = min(want, 5); c.blink = 1 } else c.blink = 0 } else if (!c.bus) c.blink = 0
      if (c.lame > 0) { c.lame -= dt; c.blink = 3; want = min(want, 5) }
      // morro con morro: el que está fuera de su carril retrocede hasta poder volver a él, y los que lleva detrás también
      c.tail = tail; c.jam = face && c.v < 0.15 ? (c.jam || 0) + dt : 0; const home = this.lane(c), side = !this.list.some((q) => q.on && q !== c && q.R0 === R && abs(mod((q.s - c.s) * c.dir + 60, R.L) - 60) < half + q.spec.dim[2] / 2 + 1 && abs(q.u - home) < (c.spec.dim[0] + q.spec.dim[0]) / 2 + 0.1)
      if (!c.bus && c.jam > 2.5 && abs(c.u - home) > 0.35) { c.rev = true; c.over = null } if (c.rev && ((side && abs(c.u - home) < 0.15) || (c.rv = (c.rv || 0) + dt) > 25)) { c.rev = false; c.rv = 0 }
      // contigo delante, parados los dos: se echa atrás y a su derecha para que pases
      c.stuck = nose && c.v < 0.15 ? (c.stuck || 0) + dt : 0; if (c.stuck > 1.2 && !(c.bus && c.phase !== 'go')) c.give = 2.5
      if (c.give > 0) { c.give -= dt; want = 0; if (c.v < 0.15) { if (tail > 1.5) c.s = mod(c.s - c.dir * 1.1 * dt, R.L); c.u += clamp(c.dir * (this.hw(c) - c.spec.dim[0] / 2 - 0.1) - c.u, -0.5 * dt, 0.5 * dt) } }
      if (c.rev || (back && !c.bus)) { want = 0; if (c.v < 0.15 && tail > 1.5) c.s = mod(c.s - c.dir * 1.3 * dt, R.L); if (c.rev && side) c.u += clamp(home - c.u, -0.6 * dt, 0.6 * dt) }
      const e = want - c.v; c.stopOn = e < -0.6 || (want < 0.3 && c.v < 0.5); c.v = max(0, c.v + clamp(e * 1.4, -5.5, c.bus ? 1.5 : 1.9) * dt); if (want < 0.05 && c.v < 0.08) c.v = 0
      const rate = c.v * (c.over ? 0.36 : c.shy ? 0.26 : c.bus ? 0.2 : 0.14), du = clamp((c.u1 - c.u) * (c.shy || c.over ? 2 : 0.7), -rate, rate); c.ur = (c.ur || 0) + (du - (c.ur || 0)) * min(1, dt * 3); c.u += c.ur * dt; c.du = (c.v > 0.3 ? c.ur / c.v : 0) * 1; c.s = mod(c.s + c.dir * c.v * dt, R.L); const x = c.px, z = c.pz, y = c.py; this.pin(c)
      if (dt > 0) { c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt; c.w = ang(c.yaw - y) / dt; if (hypot(c.vx, c.vz) > 25) c.vx = c.vz = c.w = 0 } this.show(c, dt, seen)
    }
  }
  // cruce entre dos calles: cede a quien ya rueda por la glorieta y, si no, a quien viene por la derecha. Deja en `cut` los metros hasta el punto de cruce
  yields(c, q, dt) {
    const X = q.x - c.x, Z = q.z - c.z; if (q.v < 0.8 || abs(X) + abs(Z) > 60 || abs(q.y - c.y) > 2.8) return false
    const f = c.box, g = q.box, K = f.fx * g.fz - f.fz * g.fx; if (abs(K) < 0.45) return false; const a = (X * g.fz - Z * g.fx) / K, b = (X * f.fz - Z * f.fx) / K, lc = c.spec.dim[2] / 2, lq = q.spec.dim[2] / 2
    if (a < lc + 0.5 || a > 32 || b < -lq - 1 || b > 32 || abs(a / max(c.v, 3) - b / q.v) > 1.6 + (lc + lq) / 6) return false
    const M = this.W.road, rc = !!M.ringAt(c.x, c.z), rq = !!M.ringAt(q.x, q.z); if (rc !== rq ? rc : Z * f.fx - X * f.fz < 0) return false
    if ((c.pass = (c.pass || 0) - dt) > 0) return false; if (c.v < 0.3 && (c.hold = (c.hold || 0) + dt) > 5) { c.hold = 0; c.pass = 3 } this.cut = a; return true // cinco segundos cediendo ya son bastantes
  }
  next(c) { const L = c.R0.L; return c.stops.filter((q) => !q.busy && q.dir === c.dir).reduce((a, b) => { const d = (q) => { const x = mod((q.s - c.s) * c.dir, L); return x < 60 ? x + L : x }; return !a || d(b) < d(a) ? b : a }, null) }
  // El autobús: espera en la parada, avisa con el intermitente cuando se acerca alguien, sale al carril y para en la siguiente
  drive(c, dt, player) {
    const L = c.R0.L, o = player.origin(), X = o[0] - c.x, Z = o[2] - c.z, a = X * c.box.fx + Z * c.box.fz, u = Z * c.box.fx - X * c.box.fz, d = hypot(X, Z), va = player.v[0] * c.box.fx + player.v[2] * c.box.fz, came = a < 0 ? -a - 6 : 0, eta = va > 1 ? came / va : 99
    if (c.phase === 'wait') { c.u1 = this.kerb(c); c.blink = 0; if (!c.fin && c.t > 1 && ((came > 0 && came < 170 && eta < 5.4) || (a > 0 && d < 90 && c.t > 6) || (d > 90 && c.t > (c.tail < 16 ? 7 : 14)) || c.t > 24)) { c.phase = 'sign'; c.t = 0 } return 0 }
    if (c.phase === 'sign') { c.blink = -1; c.u1 = this.kerb(c); if (c.t > 1.5 && !this.list.some((k) => k.over === c && k.v > 0.2) && !(abs(u) < 7 && a < 9 && a > (c.t > 6 && va < 1 ? -9 : -14 - max(0, va) * 2))) { c.phase = 'go'; c.t = 0; c.stopAt = this.next(c); this.ev.push(c) } return 0 }
    const left = c.stopAt ? mod((c.stopAt.s - c.s) * c.dir, L) : 1e9
    if (c.phase === 'go') { c.u1 = this.lane(c); c.blink = c.t < 4.5 ? -1 : 0; if (left < 55 && c.t > 8) { c.phase = 'in'; c.t = 0 } return c.cruise }
    c.blink = 1; c.u1 = left < 34 || left > L - 20 ? this.kerb(c) : this.lane(c); if (left > L - 20 || (left < 0.6 && c.v < 0.4)) { c.phase = 'wait'; c.t = -5; return 0 } return sqrt(2 * 1.3 * max(0, left - 0.3))
  }
  // tras un golpe, si ha quedado más o menos recto y dentro de la calzada, arranca y vuelve a su carril con las luces de avería
  recover(c) {
    const R = c.R0; R.project(c.x, c.z, pr, -1, c.y); const u = pr.u, w = this.hw(c) - c.spec.dim[0] / 2, y = atan2(-pr.tx * c.dir, -pr.tz * c.dir), oy = ang(c.yaw - y); if (pr.d > w + 1.6 || abs(oy) > 0.95) return
    const x = c.x, z = c.z; c.loose = false; c.dv = 0; c.vx = c.vz = c.w = c.v = 0; c.ur = c.du = 0; c.oy = 0; c.s = pr.s; c.u = c.u1 = clamp(u, -w, w); this.pin(c); c.ox = x - c.x; c.oz = z - c.z; c.oy = oy || 0.005; this.pin(c); c.lame = 9; if (c.bus) { c.phase = 'go'; c.t = 0; c.stopAt = this.next(c) }
  }
  // hunde la chapa donde ha recibido
  dent(c) {
    if (c.bus) return; const [X, Z, nx, nz] = c.hp, b = c.box, px = Z * b.fx - X * b.fz, pz = -(X * b.fx + Z * b.fz), qx = nz * b.fx - nx * b.fz, qz = -(nx * b.fx + nz * b.fz), D = min(0.32, 0.035 * c.hv); if (c.t - (c.td ?? -9) < 0.25) return; c.td = c.t
    if (!c.dented) { c.dented = true; c.skin.forEach((m) => { m.geometry = m.geometry.clone() }) }
    for (const m of c.skin) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.exp(-((x - px) ** 2 + (z - pz) ** 2 + ((y - 0.6) * 0.8) ** 2) / 0.42) * D * (0.72 + 0.56 * abs(Math.sin(x * 19 + y * 23 + z * 17))); if (k > 0.004) p.setXYZ(i, x + qx * k, y - k * 0.15, z + qz * k) } p.needsUpdate = true; m.geometry.computeVertexNormals() }
  }
  show(c, dt, cam) {
    const far = cam ? hypot(cam.x - c.x, cam.z - c.z) : c.dist, on = far < SEEN; if ((c.g.visible = on) === false) return; const { W } = this, f = c.box, h = c.spec.wb / 2, q = c.spec.dim[0] * 0.4, H = (a, u) => { W.ground(c.x + f.fx * a - f.fz * u, c.z + f.fz * a + f.fx * u, gr, 0, (c.y ?? 1e4) + 0.8); return gr.h }, a = H(h, 0), b = H(-h, 0), l = H(0, -q), r = H(0, q), y = c.y = (a + b) / 2
    c.g.position.set(c.x, y, c.z); c.g.rotation.set(atan2(a - b, 2 * h), c.yaw, atan2(r - l, 2 * q)); const hop = c.hop || 0; if (hop > 0) { const a = c.tum ? c.tum * 2 * PI * clamp(c.air / c.fly, 0, 1) : 0, m = c.spec.dim[1] / 2, k = sin(a) * m; c.g.position.x -= f.fz * k; c.g.position.z += f.fx * k; c.g.position.y += hop + m * (1 - cos(a)); c.g.rotation.z += a } c.box.bot = y - 0.4 + hop; c.box.top = y + c.spec.dim[1] - 0.05 + hop
    c.roll = (c.roll + (c.v / (c.bus ? 0.485 : c.spec.r)) * dt) % (2 * PI); const st = c.loose ? 0 : clamp(atan2((c.w || 0) * c.spec.wb, max(2, c.v)), -0.6, 0.6); c.st = (c.st || 0) + (st - (c.st || 0)) * min(1, dt * 6)
    for (const w of c.wheels) { w.rotation.y = w.front ? c.st : 0; w.children[0].rotation.x = -c.roll } if (c.stop) c.stop.material = c.stopOn ? stopLit : pbr()
    // no se dibuja el vehículo en el que se ha metido la cámara (un autobús pegado detrás del jugador)
    if (cam && far < 9) { const X = cam.x - c.x, Z = cam.z - c.z, [w, t, L] = c.spec.dim; if (abs(X * f.fx + Z * f.fz) < L / 2 + 0.35 && abs(X * f.fz - Z * f.fx) < w / 2 + 0.35 && cam.y > y - 0.3 && cam.y < y + t + 0.3) c.g.visible = false }
    const lit = this.time % 0.72 < 0.38; c.L.visible = lit && (c.blink === -1 || c.blink === 3); c.R.visible = lit && (c.blink === 1 || c.blink === 3); const sh = far < 120; if (c.sh !== sh) { c.sh = sh; for (const m of c.skin || c.g.children.slice(0, 2)) m.castShadow = sh; for (const w of c.wheels) { w.children[0].castShadow = sh } }
  }
  // aparta lo que haya junto a un punto donde va a reaparecer el jugador
  clear(x, z) { for (const c of this.list) if (c.on && hypot(c.x - x, c.z - z) < (c.bus ? 16 : 13)) { const bus = c.bus, was = c.stopAt; this.heal(c); c.s = mod(c.s + 45, c.R0.L); if (bus) { c.phase = 'go'; c.t = 0; c.stopAt = was } c.u = this.lane(c); this.pin(c) } }
  // a cuánto se puede ir sin cambiar de carril y sin comerse al de delante: frena por quien conduce con una mano en el móvil
  ahead(R, s, dir, u, v) {
    let lim = 1e9; for (const c of this.list) { if (!c.on) continue; R.project(c.x, c.z, pr, -1, c.y); if (pr.d > 6 || abs(R.y[pr.i] - c.y) > 2.8 || abs(pr.u - u) > (c.spec.dim[0] + 1.85) / 2 + 0.1) continue; const h = c.spec.dim[2] / 2 - 2, g = mod((pr.s - s) * dir + 9 + h, R.L) - 9 - 2 * h, vc = (c.vx * pr.tx + c.vz * pr.tz) * dir; if (g > 2 && g < 14 + max(0, v - vc) * 3.6) lim = min(lim, sqrt(max(0, vc) ** 2 + 2 * (vc < 0 ? 3 : 4.5) * max(0, g - 10))) }
    return lim
  }
  // carril libre para quien persigue o prueba: el más parecido al pedido por el que no estorba nadie. `limit` es la velocidad si no hay hueco
  dodge(R, s, dir, lat, v) {
    const l = [], far = []; this.limit = 1e9; for (const c of this.list) { if (!c.on) continue; R.project(c.x, c.z, pr, -1, c.y); if (pr.d > 6 || abs(R.y[pr.i] - c.y) > 2.8) continue; const h = c.spec.dim[2] / 2 - 2, x = mod((pr.s - s) * dir + 9 + h, R.L) - 9 - h, gap = max(0, x - h), vc = (c.vx * pr.tx + c.vz * pr.tz) * dir, q = { u: pr.u, w: (c.spec.dim[0] + 1.85) / 2 + 0.35, g: x < h + 7 ? 0 : gap, vc }; if (gap < 12 + max(0, v - vc) * 3.4) l.push(q); else if (vc < -1 && gap < 190) far.push(q) }
    if (!l.length) return lat; const h = R.at(s, 0, tmp).hw - 0.95; let best = 1e9, out = lat; for (let u = -h; u <= h; u += 0.25) { let k = abs(u - lat) * 0.4; for (const q of l) k += max(0, q.w - abs(q.u - u)) * (6 + 200 / (q.g + 5)); if (k < best) { best = k; out = u } }
    // si adelantar no da tiempo antes de que llegue el de cara, espera detrás
    for (const q of l) if (q.vc >= -1 && q.g > 4 && abs(q.u - lat) < q.w) { const t = (q.g + 14) / max(3, v - q.vc); if (far.concat(l).some((o) => o.vc < -1 && abs(o.u - out) < o.w && o.g < (v - o.vc) * t)) { out = lat; break } }
    // sin hueco, frena para quedarse detrás; con el hueco justo, pasa despacio
    for (const q of l) { const free = abs(q.u - out) - q.w, vc = max(0, q.vc); if (free < -0.3) this.limit = min(this.limit, sqrt(vc * vc + 2 * (q.vc < 0 ? 3 : 5) * max(0, q.g - 9))); else if (free < 0.1 && q.g < 45) this.limit = min(this.limit, max(17, vc + 6)) } return out
  }
}
// tramos de calzada por los que caben dos vehículos anchos; nada si es toda la carretera
function wide(R) { const l = []; let a = -1; for (let i = 0; i <= R.n; i++) { const on = i < R.n && R.w[i] > 6.2; if (on && a < 0) a = i; if (!on && a >= 0) { l.push([a * 2, (i - 1) * 2]); a = -1 } } return l.length === 1 && l[0][0] === 0 && l[0][1] >= R.L - 2 ? null : l }
const J = () => Math.random() - 0.5, A = {}, B = {}, tmp = {}, pr = {}, gr = { n: [0, 1, 0] }, BUSY = new Set(['Escola d’Enginyeria', 'Medicina', 'Serragalliners', 'Filosofia i Lletres', 'Parc de Bombers'])
// separa las ruedas del autobús para que giren
function axles(g) {
  const p = g.attributes.position, ix = g.index.array, sets = [[], [], []], zs = [-3.2, 2.72]; for (let i = 0; i < ix.length; i += 3) { let k = 2; for (let j = 0; j < 2; j++) if ([0, 1, 2].every((q) => { const v = ix[i + q]; return abs(p.getX(v)) > 0.9 && hypot(p.getY(v) - 0.5, p.getZ(v) - zs[j]) < 0.495 })) k = j; sets[k].push(ix[i], ix[i + 1], ix[i + 2]) }
  const cut = (l, z) => { const m = new Map(), o = { position: [], normal: [], color: [], uv: [] }, I = l.map((v) => { let k = m.get(v); if (k === undefined) { k = m.size; m.set(v, k); for (const n in o) { const a = g.attributes[n]; for (let j = 0; j < a.itemSize; j++) o[n].push(a.array[v * a.itemSize + j]) } } return k }), q = new T.BufferGeometry(); for (const n in o) q.setAttribute(n, new T.Float32BufferAttribute(o[n], g.attributes[n].itemSize)); q.setIndex(I); if (z !== undefined) q.translate(0, -0.5, -z); return q }
  return { wheels: [cut(sets[0], zs[0]), cut(sets[1], zs[1])], body: cut(sets[2]) }
}
