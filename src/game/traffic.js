// Tráfico ligero del campus: unos diez coches a paso tranquilo y autobuses que salen de la parada.
// Circulan sobre el eje del recorrido; al recibir un golpe pasan a ser un cuerpo suelto que resbala, se para y pone las luces de avería.
import * as T from '../../lib/three.module.js'
import { pbr } from '../world/util.js'
import { bus } from '../world/campusBus.js'
const { min, max, abs, hypot, atan2, sqrt, round, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mod = (s, L) => ((s % L) + L) % L, ang = (a) => atan2(Math.sin(a), Math.cos(a))
const COLORS = [0xe9eae8, 0x9ea3a6, 0x1a1c1f, 0x233a63, 0x8c1b19, 0xc4c7c8, 0x4a5054, 0x6d7f5a, 0xf0f0ee, 0x2d5f8f], SEEN = 420, DAMP = 1.6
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
  frame() { const b = this.box; b.x = this.x; b.z = this.z; b.fx = -Math.sin(this.yaw); b.fz = -Math.cos(this.yaw) }
  step(dt, W) {
    if (this.jx || this.jz) {
      const dv = hypot(this.jx, this.jz) / this.m; if (!this.loose) { this.dv = (this.dv || 0) + dv; if (this.dv > 0.35) { this.loose = true; this.rest = 0; this.hurt = 1; this.vx += (this.jx / dv / this.m) * (this.dv - dv); this.vz += (this.jz / dv / this.m) * (this.dv - dv) } }
      if (this.loose) { this.vx += this.jx / this.m; this.vz += this.jz / this.m; this.w = clamp(this.w + this.jw / this.I, -5, 5); this.rest = 0 } this.jx = this.jz = this.jw = 0
    }
    if (this.loose) { // frenado a fondo: agarre a lo largo y de lado, y la guiñada se apaga sola
      const b = this.box, a = this.vx * b.fx + this.vz * b.fz, u = this.vz * b.fx - this.vx * b.fz, sp = hypot(a, u), k = sp > 0.02 ? max(0, sp - 6.4 * (W.grip || 1) * dt) / sp : 0; this.vx *= k; this.vz *= k; this.w *= max(0, 1 - (sp > 1 ? DAMP : 6) * dt); this.v = a * k; if (sp < 0.05 && abs(this.w) < 0.05) { this.rest += dt; this.vx = this.vz = this.w = 0 }
    }
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.w * dt; this.frame()
  }
  // contra vallas, coches aparcados y árboles: se le quita la velocidad de entrada
  bump(obs) {
    const b = this.box, stop = (d, nx, nz, X, Z) => { this.x += nx * d; this.z += nz * d; const vn = (this.vx + this.w * Z) * nx + (this.vz - this.w * X) * nz; if (vn < 0) { const r = Z * nx - X * nz, j = (-1.15 * vn) / (1 / this.m + (r * r) / this.I); this.vx += (j * nx) / this.m; this.vz += (j * nz) / this.m; this.w += (r * j) / this.I } }
    for (const i of [-1, 0, 1]) for (const j of [-1, 1]) {
      const X = b.fx * b.L * i - b.fz * b.W * j, Z = b.fz * b.L * i + b.fx * b.W * j, x = this.x + X, z = this.z + Z
      for (const s of obs.segs) { const dx = s.bx - s.ax, dz = s.bz - s.az, t = ((x - s.ax) * dx + (z - s.az) * dz) / (s.len * s.len); if (t < 0 || t > 1) continue; let nx = -dz / s.len, nz = dx / s.len; if ((this.x - s.ax) * nx + (this.z - s.az) * nz < 0) { nx = -nx; nz = -nz } const d = s.pad - ((x - s.ax) * nx + (z - s.az) * nz); if (d > 0 && d < 1.2) stop(d, nx, nz, X, Z) }
      for (const q of obs.boxes) { if (q.body) continue; const p = x - q.x, r = z - q.z, a = p * q.fx + r * q.fz, u = r * q.fx - p * q.fz, da = q.L - abs(a), du = q.W - abs(u); if (da > 0 && du > 0) da < du ? stop(da, q.fx * Math.sign(a), q.fz * Math.sign(a), X, Z) : stop(du, -q.fz * Math.sign(u), q.fx * Math.sign(u), X, Z) }
    }
    for (const c of obs.circles) { if (c.gone) continue; const p = c.x - this.x, r = c.z - this.z, a = p * b.fx + r * b.fz, u = r * b.fx - p * b.fz, da = b.L + c.r - abs(a), du = b.W + c.r - abs(u); if (da > 0 && du > 0) { const f = da < du, s = Math.sign(f ? a : u), nx = (f ? b.fx : -b.fz) * -s, nz = (f ? b.fz : b.fx) * -s; stop(min(da, du), nx, nz, p, r) } }
  }
}

export class Traffic {
  static async create(scene, W) { const t = new Traffic(scene, W); t.models = await models('assets/cars/transit.bin'); t.build(); return t }
  constructor(scene, W) {
    this.scene = scene; this.W = W; this.list = []; this.off = false; this.time = 0; this.ev = []; const near = W.obstacles, out = { segs: null, circles: null, boxes: [] }
    this.fixed = near; W.traffic = this
    // los vehículos cercanos se suman a los obstáculos fijos
    W.obstacles = (x, z) => { const o = near(x, z); let any = false; for (const c of this.list) if (c.on && abs(c.x - x) + abs(c.z - z) < c.spec.dim[2] / 2 + 7) { if (!any) { any = true; out.segs = o.segs; out.circles = o.circles; out.boxes.length = 0; out.boxes.push(...o.boxes) } out.boxes.push(c.box) } return any ? out : o }
  }
  build() {
    const mesh = (g, m, to, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = sh; to.add(o); return o }, lights = (c, L, R) => { c.L = mesh(L, amber, c.g, false); c.R = mesh(R, amber, c.g, false); c.L.visible = c.R.visible = false }
    for (let i = 0; i < 10; i++) {
      const M = this.models[i % this.models.length], c = new Unit({ ...M, mass: 1250 }), [paint, rest, brake, wheel] = M.g; c.g = new T.Group(); c.g.visible = false; c.g.rotation.order = 'YXZ'
      c.skin = [mesh(paint, new T.MeshPhysicalMaterial({ color: COLORS[i], metalness: i % 3 ? 0.35 : 0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }), c.g), mesh(rest, pbr(), c.g)]; c.stop = mesh(brake, pbr(), c.g, false); c.clean = [paint, rest]
      c.wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => { const h = new T.Group(), q = mesh(wheel, pbr(), h); h.position.set((sx * M.track[sz < 0 ? 0 : 1]) / 2, M.r, (sz * M.wb) / 2); h.rotation.order = 'YXZ'; if (sx < 0) q.rotation.y = PI; h.front = sz < 0; c.g.add(h); return h })
      M.bl ||= [-1, 1].map((s) => blinker([paint, rest], s, M.dim[0], M.dim[2])); lights(c, ...M.bl); this.scene.add(c.g); this.list.push(c)
    }
    for (let i = 0; i < 2; i++) {
      const c = new Unit(BUS); c.bus = true; c.g = new T.Group(); c.g.visible = false; c.g.rotation.order = 'YXZ'; bus(c.g, new T.Matrix4()); const x = c.g.children[1]; this.axles ||= axles(x.geometry); x.geometry = this.axles.body
      c.wheels = this.axles.wheels.map((g, k) => { const h = new T.Group(); h.position.set(0, 0.5, k ? 2.72 : -3.2); mesh(g, pbr(), h); c.g.add(h); return h }); const side = (s) => { const l = []; for (const [x, y, z, a, b, d] of [[1.11, 0.77, -6.03, 0.17, 0.26, 0.05], [1.272, 0.72, -4.1, 0.03, 0.05, 0.13], [1.272, 0.72, 1.75, 0.03, 0.05, 0.13], [1.07, 1.12, 5.985, 0.14, 0.14, 0.04]]) { const q = new T.BoxGeometry(a, b, d); q.translate(x * s, y, z); l.push(q) } return merge(l) }
      this.axles.bl ||= [side(-1), side(1)]; lights(c, ...this.axles.bl); this.scene.add(c.g); this.list.push(c)
    }
  }
  // paradas de autobús que toca un recorrido, en el sentido real de la marcha
  stopsOn(R) {
    const M = this.W.road, l = []; for (const q of this.W.stops) { const p = M.at(q.s, 0, {}), o = R === M ? { s: q.s, d: 0, tx: p.tx, tz: p.tz } : R.project(p.x, p.z, {}); if (o.d < 3) l.push({ s: o.s, n: q.n, dir: o.tx * p.tx + o.tz * p.tz > 0 ? 1 : -1, busy: BUSY.has(q.n) }) } return l
  }
  // reparte los coches: siempre igual para cada recorrido, para que los tiempos sean comparables
  reset(mode, dir, on = true) {
    const { W } = this, S = W.streets, free = mode === S.free, ways = free ? [W.road, ...S.routes] : [W.way]; this.time = 0; this.ev.length = 0; this.mode = mode; this.dir = dir; this.free = free; let k = mode * 977 + (dir > 0 ? 13 : 7) + 1; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647); r(); r()
    const cars = this.list.filter((c) => !c.bus), n = free ? 10 : clamp(round(W.way.L / 430), 3, 10)
    cars.forEach((c, i) => {
      this.heal(c); c.on = on && !this.off && i < n; c.g.visible = false; if (!c.on) return; const R = (c.R0 = free ? ways[i < 4 ? 0 : 1 + ((i - 4) % (ways.length - 1))] : W.way), L = R.L, f = free ? (i < 4 ? i / 4 : (i - 4) / 6) : i / n
      // seis de cada diez van en el sentido del jugador; la salida queda despejada
      c.dir = free ? (i % 2 ? 1 : -1) : (i * 7) % 10 < 6 ? dir : -dir; const at = 130 + (f + (r() * 0.5) / n) * (L - 240); c.s = mod(free || dir > 0 ? at : -at, L); c.cruise = 8.2 + r() * 3.4; c.v = c.cruise * 0.8; c.off0 = (r() - 0.5) * 0.3; c.u = c.u1 = this.lane(c); this.pin(c)
    })
    this.list.filter((c) => c.bus).forEach((c, i) => {
      this.heal(c); c.on = false; c.g.visible = false; const R = (c.R0 = free ? W.road : W.way), l = this.stopsOn(R), f = l.filter((q) => !q.busy); if (!on || this.off || !f.length || (i && f.length < 2)) return
      c.stops = l; const q = f[i ? (f.length >> 1) : 0]; c.on = true; c.dir = q.dir; c.s = q.s; c.stopAt = q; c.phase = 'wait'; c.t = 0; c.v = 0; c.cruise = 9.5; c.off0 = 0; c.u = c.u1 = this.kerb(c); this.pin(c)
    })
  }
  heal(c) { c.loose = false; c.hurt = c.dv = c.rest = c.v = c.vx = c.vz = c.w = c.jx = c.jz = c.jw = 0; c.hv = 0; c.hp = null; c.blink = 0; c.held = 0; c.phase = null; if (c.dented) { c.skin.forEach((m, i) => { m.geometry.dispose(); m.geometry = c.clean[i] }); c.dented = false } }
  hw(c) { return c.R0.at(c.s, 0, tmp).hw }
  lane(c) { const h = this.hw(c); return c.dir * (min(h * 0.5, 2.3) + (c.off0 || 0)) }
  kerb(c) { return c.dir * (this.hw(c) - 1.42) }
  // coloca un vehículo sobre su carril a partir de los dos ejes
  pin(c) { const R = c.R0, h = c.spec.wb / 2, a = R.at(mod(c.s + c.dir * h, R.L), c.u, A), b = R.at(mod(c.s - c.dir * h, R.L), c.u - (c.du || 0) * c.spec.wb, B); c.x = (a.x + b.x) / 2; c.z = (a.z + b.z) / 2; const y = atan2(b.x - a.x, b.z - a.z); c.turn = ang(y - c.yaw); c.yaw = y; if (c.bus) { c.x += Math.sin(y) * 0.24; c.z += Math.cos(y) * 0.24 } c.frame() }
  // un paso de física, solo para lo que el jugador puede tocar
  step(dt) { for (const c of this.list) if (c.on && (c.near || c.loose)) c.step(dt, this.W) }
  // decide velocidad y carril una vez por fotograma. `others`: coches con física propia (jugador y patrulla)
  update(dt, player, foe, seen) {
    this.time += dt; const oth = [player]; if (foe && foe.state !== 'off') oth.push(foe.c)
    for (const c of this.list) {
      if (!c.on) continue; const R = c.R0, o = player.origin(), gone = hypot(o[0] - c.x, o[2] - c.z); c.dist = gone; c.near = gone < 40 || (foe?.near && hypot(foe.c.p[0] - c.x, foe.c.p[2] - c.z) < 30); c.t = (c.t || 0) + dt
      if (c.loose) {
        c.bump(this.fixed(c.x, c.z)); if (c.hp && c.hv > 2.5) this.dent(c); c.hp = null; c.hv = 0; c.stopOn = true; c.blink = c.rest > 0.4 || hypot(c.vx, c.vz) < 3 ? 3 : 0
        if (gone > 260 && c.rest > 6) { R.project(c.x, c.z, pr); const s = pr.s, bus = c.bus; this.heal(c); c.s = s; c.u = this.lane(c); if (bus) { c.phase = 'go'; c.stopAt = this.next(c) } this.pin(c) }
        this.show(c, dt, seen); continue
      }
      c.dv = max(0, (c.dv || 0) - dt * 0.3); c.hp = null; c.hv = 0
      let want = c.cruise; const i0 = c.s / 2; for (let k = 0; k < 14; k++) { const q = abs(R.curv[mod(round(i0 + c.dir * k), R.n - 1)]); want = min(want, sqrt((c.bus ? 1.5 : 2.1) / max(q, 1e-3) + 2 * 1.6 * max(0, k * 2 - 4))) }
      if (c.bus) want = min(want, this.drive(c, dt, player)); else c.u1 = this.lane(c)
      // hueco por delante: otros vehículos y los coches con física
      const fx = c.box.fx, fz = c.box.fz, half = c.spec.dim[2] / 2, ahead = (x, z, l, vx, vz, W) => { const X = x - c.x, Z = z - c.z, a = X * fx + Z * fz, u = abs(Z * fx - X * fz); if (a < 0 || a > 34 || u > (c.spec.dim[0] + W) / 2 + 0.25 + a * 0.012) return; const g = a - half - l / 2, w = vx * fx + vz * fz; want = min(want, max(0, w > 0 ? w + (g - 5) * 0.5 : (g - 5 + w * 1.2) * 0.45)) }
      for (const q of this.list) if (q.on && q !== c) ahead(q.x, q.z, q.spec.dim[2], q.vx, q.vz, q.spec.dim[0]); for (const q of oth) { const p = q.origin(); ahead(p[0], p[2], q.spec.dim[2], q.v[0], q.v[2], q.spec.dim[0]) }
      // con la patrulla detrás a toda prisa, se arrima
      if (foe?.state === 'chase' && !c.bus) { const p = foe.c.origin(); if (hypot(p[0] - c.x, p[2] - c.z) < 60) { c.u1 = c.dir * (this.hw(c) - 0.95); want = min(want, 5); c.blink = 1 } else c.blink = 0 } else if (!c.bus) c.blink = 0
      const e = want - c.v; c.stopOn = e < -0.6 || (want < 0.3 && c.v < 0.5); c.v = max(0, c.v + clamp(e * 1.4, -5.5, c.bus ? 1.5 : 1.9) * dt); if (want < 0.05 && c.v < 0.08) c.v = 0
      const rate = c.v * (c.bus ? 0.2 : 0.14), du = clamp((c.u1 - c.u) * 0.7, -rate, rate); c.ur = (c.ur || 0) + (du - (c.ur || 0)) * min(1, dt * 3); c.u += c.ur * dt; c.du = (c.v > 0.3 ? c.ur / c.v : 0) * 1; c.s = mod(c.s + c.dir * c.v * dt, R.L); const x = c.x, z = c.z, y = c.yaw; this.pin(c)
      if (dt > 0) { c.vx = (c.x - x) / dt; c.vz = (c.z - z) / dt; c.w = ang(c.yaw - y) / dt; if (hypot(c.vx, c.vz) > 25) c.vx = c.vz = c.w = 0 } this.show(c, dt, seen)
    }
  }
  next(c) { const L = c.R0.L; return c.stops.filter((q) => !q.busy && q.dir === c.dir).reduce((a, b) => { const d = (q) => { const x = mod((q.s - c.s) * c.dir, L); return x < 60 ? x + L : x }; return !a || d(b) < d(a) ? b : a }, null) }
  // El autobús: espera en la parada, avisa con el intermitente cuando se acerca alguien, sale al carril y para en la siguiente
  drive(c, dt, player) {
    const L = c.R0.L, o = player.origin(), X = o[0] - c.x, Z = o[2] - c.z, a = X * c.box.fx + Z * c.box.fz, u = Z * c.box.fx - X * c.box.fz, d = hypot(X, Z), va = player.v[0] * c.box.fx + player.v[2] * c.box.fz, came = a < 0 ? -a - 6 : 0, eta = va > 1 ? came / va : 99
    if (c.phase === 'wait') { c.u1 = this.kerb(c); c.blink = 0; if (c.t > 1 && ((came > 0 && came < 170 && eta < 5.4) || (a > 0 && d < 90 && c.t > 6))) { c.phase = 'sign'; c.t = 0 } return 0 }
    if (c.phase === 'sign') { c.blink = -1; c.u1 = this.kerb(c); if (c.t > 1.5 && !(abs(u) < 7 && a < 9 && a > -10 - max(0, va) * 0.75)) { c.phase = 'go'; c.t = 0; c.stopAt = this.next(c); this.ev.push(c) } return 0 }
    const left = c.stopAt ? mod((c.stopAt.s - c.s) * c.dir, L) : 1e9
    if (c.phase === 'go') { c.u1 = this.lane(c); c.blink = c.t < 4.5 ? -1 : 0; if (left < 55 && c.t > 8) { c.phase = 'in'; c.t = 0 } return c.cruise }
    c.blink = 1; c.u1 = left < 34 || left > L - 20 ? this.kerb(c) : this.lane(c); if (left > L - 20 || (left < 0.6 && c.v < 0.4)) { c.phase = 'wait'; c.t = -5; return 0 } return sqrt(2 * 1.3 * max(0, left - 0.3))
  }
  // hunde la chapa donde ha recibido
  dent(c) {
    if (c.bus) return; const [X, Z, nx, nz] = c.hp, b = c.box, px = Z * b.fx - X * b.fz, pz = -(X * b.fx + Z * b.fz), qx = nz * b.fx - nx * b.fz, qz = -(nx * b.fx + nz * b.fz), D = min(0.32, 0.035 * c.hv); if (c.t - (c.td ?? -9) < 0.25) return; c.td = c.t
    if (!c.dented) { c.dented = true; c.skin.forEach((m) => { m.geometry = m.geometry.clone() }) }
    for (const m of c.skin) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.exp(-((x - px) ** 2 + (z - pz) ** 2 + ((y - 0.6) * 0.8) ** 2) / 0.42) * D * (0.72 + 0.56 * abs(Math.sin(x * 19 + y * 23 + z * 17))); if (k > 0.004) p.setXYZ(i, x + qx * k, y - k * 0.15, z + qz * k) } p.needsUpdate = true; m.geometry.computeVertexNormals() }
  }
  show(c, dt, cam) {
    const far = cam ? hypot(cam.x - c.x, cam.z - c.z) : c.dist, on = far < SEEN; if ((c.g.visible = on) === false) return; const { W } = this, f = c.box, h = c.spec.wb / 2, q = c.spec.dim[0] * 0.4, H = (a, u) => { W.ground(c.x + f.fx * a - f.fz * u, c.z + f.fz * a + f.fx * u, gr, 0); return gr.h }, a = H(h, 0), b = H(-h, 0), l = H(0, -q), r = H(0, q), y = (a + b) / 2
    c.g.position.set(c.x, y, c.z); c.g.rotation.set(atan2(a - b, 2 * h), c.yaw, atan2(r - l, 2 * q)); c.box.bot = y - 0.4; c.box.top = y + c.spec.dim[1] - 0.05
    c.roll = (c.roll + (c.v / (c.bus ? 0.485 : c.spec.r)) * dt) % (2 * PI); const st = c.loose ? 0 : clamp(atan2((c.w || 0) * c.spec.wb, max(2, c.v)), -0.6, 0.6); c.st = (c.st || 0) + (st - (c.st || 0)) * min(1, dt * 6)
    for (const w of c.wheels) { w.rotation.y = w.front ? c.st : 0; w.children[0].rotation.x = -c.roll } if (c.stop) c.stop.material = c.stopOn ? stopLit : pbr()
    const lit = this.time % 0.72 < 0.38; c.L.visible = lit && (c.blink === -1 || c.blink === 3); c.R.visible = lit && (c.blink === 1 || c.blink === 3); const sh = far < 120; if (c.sh !== sh) { c.sh = sh; for (const m of c.skin || c.g.children.slice(0, 2)) m.castShadow = sh; for (const w of c.wheels) { w.children[0].castShadow = sh } }
  }
  // aparta lo que haya junto a un punto donde va a reaparecer el jugador
  clear(x, z) { for (const c of this.list) if (c.on && hypot(c.x - x, c.z - z) < (c.bus ? 16 : 13)) { const bus = c.bus, was = c.stopAt; this.heal(c); c.s = mod(c.s + 45, c.R0.L); if (bus) { c.phase = 'go'; c.t = 0; c.stopAt = was } c.u = this.lane(c); this.pin(c) } }
  // carril libre para quien persigue o prueba: el más parecido al pedido por el que no estorba nadie. `limit` es la velocidad si no hay hueco
  dodge(R, s, dir, lat, v) {
    const l = []; this.limit = 1e9; for (const c of this.list) { if (!c.on) continue; R.project(c.x, c.z, pr); if (pr.d > 6) continue; const gap = mod((pr.s - s) * dir, R.L), vc = (c.vx * pr.tx + c.vz * pr.tz) * dir, near = gap > R.L - 7; if (gap < 10 + max(0, v - vc) * 2.8 || near) l.push({ u: pr.u, w: (c.spec.dim[0] + 1.85) / 2 + 0.35, g: near ? 0 : gap, vc }) }
    if (!l.length) return lat; const h = R.at(s, 0, tmp).hw - 0.95; let best = 1e9, out = lat; for (let u = -h; u <= h; u += 0.25) { let k = abs(u - lat) * 0.4; for (const q of l) k += max(0, q.w - abs(q.u - u)) * (6 + 200 / (q.g + 5)); if (k < best) { best = k; out = u } }
    for (const q of l) if (abs(q.u - out) < q.w - 0.4) this.limit = min(this.limit, max(0, q.vc + (q.g - 9) * 0.7)); return out
  }
}
const A = {}, B = {}, tmp = {}, pr = {}, gr = { n: [0, 1, 0] }, BUSY = new Set(['Escola d’Enginyeria', 'Medicina', 'Serragalliners', 'Filosofia i Lletres', 'Parc de Bombers'])
// separa las ruedas del autobús para que giren
function axles(g) {
  const p = g.attributes.position, ix = g.index.array, sets = [[], [], []], zs = [-3.2, 2.72]; for (let i = 0; i < ix.length; i += 3) { let k = 2; for (let j = 0; j < 2; j++) if ([0, 1, 2].every((q) => { const v = ix[i + q]; return abs(p.getX(v)) > 0.9 && hypot(p.getY(v) - 0.5, p.getZ(v) - zs[j]) < 0.495 })) k = j; sets[k].push(ix[i], ix[i + 1], ix[i + 2]) }
  const cut = (l, z) => { const m = new Map(), o = { position: [], normal: [], color: [], uv: [] }, I = l.map((v) => { let k = m.get(v); if (k === undefined) { k = m.size; m.set(v, k); for (const n in o) { const a = g.attributes[n]; for (let j = 0; j < a.itemSize; j++) o[n].push(a.array[v * a.itemSize + j]) } } return k }), q = new T.BufferGeometry(); for (const n in o) q.setAttribute(n, new T.Float32BufferAttribute(o[n], g.attributes[n].itemSize)); q.setIndex(I); if (z !== undefined) q.translate(0, -0.5, -z); return q }
  return { wheels: [cut(sets[0], zs[0]), cut(sets[1], zs[1])], body: cut(sets[2]) }
}
