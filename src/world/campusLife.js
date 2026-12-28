import * as T from '../../lib/three.module.js'
import { Kit, hex, rng } from './util.js'
import { bus } from './campusBus.js'
import { car, BODIES } from './campusCars.js'
import { people } from './campusPeople.js'

const WHITE = hex(0xe8eae6), DARK = hex(0x16191b), NAVY = hex(0x16264a)

export function campusLife(scene, det, vida, road, terrain, obs, streets) {
  const H = (x, z) => terrain.height(x, z)
  const curb = (x, z) => { const h = H(x, z), j = road.ringAt(x, z, 8); if (!j) return h + 0.14; const t = T.MathUtils.smoothstep(Math.hypot(x - j.x, z - j.z) - j.r, 6, 13); return j.y + (h - j.y) * t + 0.14 }
  const r = rng(808), P = people(scene, terrain.height.bind(terrain))
  // un ramal con escalón o cuesta imposible corta la cola: nadie queda hundido ni colgado
  const fits = ([type, x, z, yaw], last) => { const h = type === 2 ? 5.6 : 2, dx = Math.sin(yaw), dz = Math.cos(yaw), a = H(x + dx * h, z + dz * h), m = H(x, z), b = H(x - dx * h, z - dz * h); return Math.abs(a - b) / h / 2 < 0.15 && Math.abs((a + b) / 2 - m) < 0.22 && (!last || Math.abs(m - last[1]) / Math.hypot(x - last[0][1], z - last[0][2]) < 0.17) }
  // --- vehículos: orientación y pendiente según el terreno
  const place = (k, x, z, yaw, half) => { const dx = Math.sin(yaw), dz = Math.cos(yaw), a = H(x + dx * half, z + dz * half), b = H(x - dx * half, z - dz * half), y = (a + b) / 2 + 0.06, pitch = Math.atan2(a - b, half * 2); k.at(x, y, z, yaw + Math.PI, pitch); return y }
  // las colas solo están mientras el circuito está cerrado; los autobuses aparcados, siempre
  const queue = { add: (m) => streets.own(0, m, scene) }, sets = [0, 1].map(() => ({ brake: new Kit(), amber: new Kit(), blue: [new Kit(), new Kit()] })), tones = [0xdedfdd, 0xc9ccce, 0x8d9296, 0x4a4e53, 0x17191b, 0x1c2b48, 0x35506f, 0x7c1613, 0x5a5f4f, 0xa79c86, 0xdedfdd].map(hex)
  const vehicle = (k, [type, x, z, yaw], first, police, fixed) => {
    const { brake, amber, blue } = sets[fixed ? 1 : 0], own = fixed ? {} : { mode: 0 }
    const half = type === 2 ? 3 : 1.35, y = place(k, x, z, yaw, half), dx = Math.sin(yaw), dz = Math.cos(yaw)
    for (const g of [brake, amber, ...blue]) g.m.copy(k.m)
    if (type === 2) {
      bus(fixed ? scene : queue, k.m)
      for (const q of [-1, 1]) for (const y of [1.32, 0.92]) brake.bx(q * 1.05, y, 5.985, 0.1, 0.1, 0.04, WHITE)
      obs.box(x, z, dx, dz, 5.95, 1.27, y - 0.8, y + 3, { kind: 'wall', soft: 0.5, ...own }); return
    }
    const u = r(), b = police ? BODIES[1] : BODIES[u < 0.42 ? 0 : u < 0.62 ? 1 : u < 0.9 ? 2 : 3], n = Math.floor(r() * 99), tone = police ? hex(0xe6e8e8) : tones[Math.floor(r() * tones.length)], zr = b.s.at(-1)[0], hr = b.s.at(-2)[2], w = b.s[1][3], hf = b.s[1][2], zf = b.s[0][0]
    car(k, b, tone, n)
    if (police) { // franja, puente de luces y rótulo
      for (const q of [-1, 1]) { k.bx(q * 0.905, 0.66, 0.1, 0.012, 0.2, 3.1, NAVY, 0.35); for (let i = 0; i < 6; i++) k.bx(q * 0.913, 0.66, -1.2 + i * 0.52, 0.006, 0.18, 0.24, hex(0xd9e021), 0.4) } k.bx(0, 1.5, 0.35, 1.15, 0.08, 0.28, DARK, 0.4)
      blue[0].bx(-0.36, 1.58, 0.35, 0.4, 0.1, 0.24, WHITE); blue[1].bx(0.36, 1.58, 0.35, 0.4, 0.1, 0.24, WHITE)
    } else {
      if (r() < 0.6) for (const q of [-1, 1]) brake.bx(q * (w - 0.16), hr - 0.1, zr + 0.002, 0.26, 0.09, 0.03, WHITE)
      if (!first && r() < 0.22) for (const q of [-1, 1]) { amber.bx(q * (w - 0.1), hr - 0.2, zr + 0.004, 0.12, 0.06, 0.03, WHITE); amber.bx(q * (w - 0.1), hf - 0.07, zf - 0.012, 0.12, 0.06, 0.03, WHITE) }
    }
    obs.box(x, z, dx, dz, 2.1, 0.9, y - 0.5, y + 1.4, { kind: 'wall', soft: 1, ...own })
  }
  const stay = vida.queues.map((q) => { let last = null; const l = []; for (const v of q) { if (!last) { const j = road.junctions.reduce((a, b) => (Math.hypot(a.x - v[1], a.z - v[2]) < Math.hypot(b.x - v[1], b.z - v[2]) ? a : b)), d = Math.hypot(j.x - v[1], j.z - v[2]); if (Math.abs(H(v[1], v[2]) - j.y) / Math.max(1, d - j.r - 5) > 0.17) break } if (!fits(v, last)) break; l.push(v); last = [v, H(v[1], v[2])] } return l })
  stay.forEach((q, i) => { const k = new Kit(); q.forEach((v, j) => vehicle(k, v, !j, !j && i % 2 === 0 && v[0] === 0)); k.done(queue) })
  for (const v of vida.buses) {
    if (!fits(v)) continue; stay.push([v])
    const k = new Kit(); vehicle(k, v, false, false, true); k.done(scene)
    // gente subiendo por la puerta delantera
    const [, x, z, yaw] = v, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = -fz, sz = fx, n = 3 + Math.floor(r() * 4)
    for (let i = 0; i < n; i++) { const a = 4.95 - i * 0.75 + r() * 0.2, b = 1.85 + r() * 0.35, X = x + fx * a + sx * b, Z = z + fz * a + sz * b; if (road.project(X, Z, {}).d > 7) P.add({ x: X, z: Z, y: H(X, Z) + 0.03, yaw: i ? yaw + (r() - 0.5) * 0.7 : yaw + Math.PI / 2 }) }
  }
  const lamp = (c, i) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }), glow = (k, m, to) => { if (!k.i.length) return m; const o = k.mesh(m, to); o.castShadow = false; return m }
  const mR = lamp(0xff1a0c, 2.2), mA = lamp(0xff8a10, 3), mB = [0, 1].map(() => lamp(0x1648ff, 6)); sets.forEach((s, i) => { const to = i ? scene : queue; glow(s.brake, mR, to); glow(s.amber, mA, to); s.blue.forEach((k, j) => glow(k, mB[j], to)) })

  // --- estudiantes que andan: aceras del circuito y caminos del campus, a veces de dos en dos
  const crossing = (x, z) => { const q = road.project(x, z, {}); return vida.cross?.some((s) => Math.abs(s - q.s) < 3.2) }
  for (const [kerb, l] of vida.walks) {
    const q = new Float32Array(l.length * 3); let L = 0; l.forEach(([x, z], i) => { q[i * 3] = x; q[i * 3 + 1] = kerb ? curb(x, z) - (crossing(x, z) ? 0.095 : 0) : H(x, z) + 0.02; q[i * 3 + 2] = z; if (i) L += Math.hypot(x - l[i - 1][0], z - l[i - 1][1]) })
    const w = { q, n: l.length, L, d: L / (l.length - 1) }, gap = kerb ? 30 : 34
    for (let u = r() * gap; u < L; u += gap * (0.5 + r())) { const v = 1.05 + r() * 0.5, dir = r() < 0.5 ? 1 : -1, m = r() < 0.38 ? 2 : 1; for (let i = 0; i < m; i++) P.add({ path: w, u: Math.max(0.6, Math.min(L - 0.6, u + (kerb ? i * 1.0 : r() * 0.3))), dir, v, lat: kerb ? (r() - 0.5) * 0.3 : i * 0.72 - 0.3 + r() * 0.1 }) }
  }
  // --- gente quieta: corrillos, paradas, público, comisarios y andenes
  for (const [t, x, z, yaw, only] of [...vida.spots.map((v) => [...v.slice(0, 4), v[4] ? 0 : undefined]), ...streets.data.routes.flatMap((r, i) => r.people.map((v) => [...v, i + 1]))]) {
    const a = t === 3 ? { vest: 1, pose: 4 } : t === 2 ? { pose: r() < 0.38 ? 1 : r() < 0.7 ? 2 : 3 } : { pose: r() < 0.3 ? 3 : r() < 0.35 ? 1 : 0 }; if (t < 2 && a.pose === 1) a.keep = 1
    P.add({ x, z, y: t === 4 ? 135.3 + 0.98 : t === 0 ? H(x, z) + 0.02 : only !== undefined ? H(x, z) + 0.03 : curb(x, z), yaw, only, ...a })
  }
  // --- sentados en los bancos
  for (const [t, x, z, yaw] of det.items) if (t === 'bench' && r() < 0.42) for (const e of r() < 0.45 ? [-0.42, 0.42] : [(r() - 0.5) * 0.9]) P.add({ x: x + Math.sin(yaw) * e - Math.cos(yaw) * 0.06, z: z + Math.cos(yaw) * e + Math.sin(yaw) * 0.06, y: H(x, z) + 0.01, yaw: yaw - Math.PI / 2, sit: 1, bag: 0, pose: r() < 0.5 ? 1 : 0, keep: 1 })
  let t = 0
  return { people: P, stay, tick(dt, cam, c) { t += dt; mA.visible = t % 0.75 < 0.4; const f = t % 0.9; mB[0].visible = f < 0.08 || (f > 0.16 && f < 0.24); mB[1].visible = (f > 0.45 && f < 0.53) || (f > 0.61 && f < 0.69); P.tick(dt, cam, c) } }
}
