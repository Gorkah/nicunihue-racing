import * as T from '../../lib/three.module.js'
import { Kit, hex, canvas, rng } from './util.js'
import { car, BODIES } from './campusCars.js'
import { people } from './campusPeople.js'

const WHITE = hex(0xe8eae6), GREEN = hex(0x00693f), LIME = hex(0x7ab800), DARK = hex(0x16191b), GLASS = hex(0x3c494f), RUB = hex(0x131313), RIM = hex(0x9a9ea1), GREY = hex(0x5b6064), LAMP = hex(0xe6ebed), RED = hex(0x7d0b0b), NAVY = hex(0x16264a)

// Autobús urbano de 12 m, morro a −Z y puertas a la derecha (+X)
function bus(k, paint = WHITE, band = GREEN) {
  const S = [[-5.98, 0.9, 0.32], [-5.86, 0.97, 0.12], [-5.55, 1, 0.02], [-4.6, 1, 0], [5.6, 1, 0], [5.88, 0.985, 0.05], [5.98, 0.93, 0.22]], W = 1.275
  const ring = S.map(([z, w, d]) => [[W * w * 0.94, 0.3], [W * w, 0.42], [W * w, 0.92], [W * w, 1.12], [W * w * 0.985, 2.46 - d * 0.3], [W * w * 0.965, 2.78 - d * 0.5], [W * w * 0.86, 2.96 - d * 0.6], [0, 3.02 - d * 0.6]].map(([x, y]) => [x, y, z]))
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 7; j++) for (const q of [1, -1]) {
    const f = (p) => [p[0] * q, p[1], p[2]], a = f(ring[i][j]), b = f(ring[i + 1][j]), c = f(ring[i + 1][j + 1]), d = f(ring[i][j + 1]), col = j === 0 ? DARK : j === 1 ? band : j === 3 ? GLASS : paint, ro = j === 3 ? 0.07 : 0.32, me = j === 3 ? 0.45 : 0.12
    q > 0 ? k.face(b, a, d, c, col, ro, me) : k.face(a, b, c, d, col, ro, me)
  }
  for (const [i, s] of [[0, 1], [S.length - 1, -1]]) for (let j = 0; j < 7; j++) { const a = ring[i][j], b = ring[i][j + 1], z = a[2]; k.face([s * a[0], a[1], z], [-s * a[0], a[1], z], [-s * b[0], b[1], z], [s * b[0], b[1], z], j < 1 ? DARK : j === 1 ? band : paint, 0.35, 0.1) }
  // luna delantera y trasera, rótulo, faros
  k.bx(0, 1.78, -5.97, 2.12, 1.36, 0.05, GLASS, 0.06, 0.45, 0, 0.05); k.bx(0, 2.6, -5.96, 1.9, 0.32, 0.12, DARK, 0.3); k.bx(0, 1.95, 5.985, 1.9, 0.85, 0.03, GLASS, 0.07, 0.2); k.bx(0, 1.05, 5.99, 1.7, 0.6, 0.03, GREY, 0.7, 0.3)
  for (const q of [-1, 1]) {
    k.bx(q * 0.86, 0.72, -5.99, 0.42, 0.2, 0.08, LAMP, 0.12, 0.3); k.bx(q * 1.02, 1.0, 5.99, 0.18, 0.62, 0.04, RED, 0.2); k.bx(q * 1.42, 2.15, -6.05, 0.16, 0.5, 0.2, DARK, 0.4); k.rod([q * 1.15, 2.6, -5.8], [q * 1.42, 2.4, -6.05], 0.025, DARK, 0.5, 0.4, 6); k.bx(q * 0.35, 1.45, -6.03, 0.7, 0.025, 0.03, DARK, 0.6, 0, 0, 0, q * 0.12)
    for (const z of [-4.3, -2.85, -1.4, 0.05, 1.5, 2.95, 4.4]) k.bx(q * 1.268, 1.79, z, 0.025, 1.34, 0.075, DARK, 0.35)
    for (const z of [-3.35, 2.75]) { k.disc([q * 1.279, 0.5, z, q], 'x', 0.62, DARK, 0.9, 0, 18); k.rod([q * 0.95, 0.5, z], [q * 1.285, 0.5, z], 0.49, RUB, 0.9, 0, 18); k.disc([q * 1.286, 0.5, z, q], 'x', 0.49, RUB, 0.9, 0, 18); k.disc([q * 1.29, 0.5, z, q], 'x', 0.3, RIM, 0.35, 0.7, 16); k.disc([q * 1.294, 0.5, z, q], 'x', 0.12, GREY, 0.5, 0.6, 10) }
  }
  for (const z of [-4.95, 0.15, 4.5]) { k.bx(1.272, 1.45, z, 0.03, 2.18, 1.24, DARK, 0.35); for (const e of [-0.3, 0.3]) k.bx(1.288, 1.5, z + e, 0.02, 1.95, 0.5, GLASS, 0.06, 0.45) }
  k.bx(0, 3.1, 1.4, 1.7, 0.26, 2.6, WHITE, 0.6); k.bx(0, 3.08, -3.2, 1.5, 0.2, 1.7, WHITE, 0.6); k.bx(0, 0.5, -6.0, 0.52, 0.11, 0.02, WHITE, 0.5); k.bx(0, 0.58, 6.0, 0.52, 0.11, 0.02, WHITE, 0.5)
}

export function campusLife(scene, det, vida, road, terrain, obs) {
  // En las rotondas el firme es plano y se prolonga 5 m por cada ramal; la acera enlaza poco a poco con el terreno
  const arm = (j, x, z, w) => j.exits.some((g) => { const a = g * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a); return (x - j.x) * dx + (z - j.z) * dz > 0 && Math.abs((z - j.z) * dx - (x - j.x) * dz) < w })
  const H = (x, z) => { const h = terrain.height(x, z), j = road.ringAt(x, z, 5); return j && arm(j, x, z, 4.7) ? Math.max(h, j.y + 0.012) : h }
  const curb = (x, z) => { const h = terrain.height(x, z), j = road.ringAt(x, z, 8); if (!j) return h + 0.14; const d = Math.hypot(x - j.x, z - j.z) - j.r; if (d < 10.4 && arm(j, x, z, 4.7)) return Math.max(h, j.y) + 0.02; const t = T.MathUtils.smoothstep(d, 6, 13); return j.y + (h - j.y) * t + 0.14 }
  const r = rng(808), P = people(scene, terrain.height.bind(terrain))
  // un ramal con escalón o cuesta imposible corta la cola: nadie queda hundido ni colgado
  const fits = ([type, x, z, yaw], last) => { const h = type === 2 ? 5.6 : 2, dx = Math.sin(yaw), dz = Math.cos(yaw), a = H(x + dx * h, z + dz * h), m = H(x, z), b = H(x - dx * h, z - dz * h); return Math.abs(a - b) / h / 2 < 0.15 && Math.abs((a + b) / 2 - m) < 0.22 && (!last || Math.abs(m - last[1]) / Math.hypot(x - last[0][1], z - last[0][2]) < 0.17) }
  // --- vehículos: orientación y pendiente según el terreno
  const place = (k, x, z, yaw, half) => { const dx = Math.sin(yaw), dz = Math.cos(yaw), a = H(x + dx * half, z + dz * half), b = H(x - dx * half, z - dz * half), y = (a + b) / 2 + 0.06, pitch = Math.atan2(a - b, half * 2); k.at(x, y, z, yaw + Math.PI, pitch); return y }
  const brake = new Kit(), amber = new Kit(), blue = [new Kit(), new Kit()], signs = new Kit(), tones = [0xdedfdd, 0xc9ccce, 0x8d9296, 0x4a4e53, 0x17191b, 0x1c2b48, 0x35506f, 0x7c1613, 0x5a5f4f, 0xa79c86, 0xdedfdd].map(hex)
  const led = canvas(1024, 128, (c) => { c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#ffa11f'; c.font = 'bold 92px Arial'; c.fillText('UAB  CAMPUS', 40, 98, 940); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1024; i += 8) c.fillRect(i, 0, 2, 128); for (let i = 0; i < 128; i += 8) c.fillRect(0, i, 1024, 2) }), side = canvas(1024, 192, (c) => { c.fillStyle = '#e8eae6'; c.fillRect(0, 0, 1024, 192); c.fillStyle = '#00693f'; c.font = '900 150px Arial'; c.fillText('UAB', 20, 150); c.fillStyle = '#7ab800'; c.fillRect(372, 40, 14, 116); c.fillStyle = '#2d3336'; c.font = 'bold 62px Arial'; c.fillText('Bus del campus', 420, 90); c.font = '44px Arial'; c.fillText('Bellaterra', 420, 146) })
  const ledM = new T.MeshBasicMaterial({ map: led, transparent: true }), sideM = new T.MeshStandardMaterial({ map: side, roughness: 0.35 }), place3 = (k, w, h, x, y, z, ry, m) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.applyMatrix4(k.m.clone().multiply(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z))); o.receiveShadow = true; scene.add(o) }
  const vehicle = (k, [type, x, z, yaw], first, police) => {
    const half = type === 2 ? 3 : 1.35, y = place(k, x, z, yaw, half), dx = Math.sin(yaw), dz = Math.cos(yaw)
    for (const g of [brake, amber, ...blue, signs]) g.m.copy(k.m)
    if (type === 2) {
      bus(k); place3(k, 1.8, 0.24, 0, 2.6, -6.026, Math.PI, ledM); place3(k, 2.6, 0.47, -1.283, 0.72, -0.4, -Math.PI / 2, sideM); place3(k, 2.0, 0.375, 1.284, 0.72, -1.62, Math.PI / 2, sideM); place3(k, 1.5, 0.22, 0, 2.62, 6.0, 0, ledM)
      for (const q of [-1, 1]) brake.bx(q * 1.02, 0.86, 6.02, 0.15, 0.2, 0.02, WHITE)
      obs.box(x, z, dx, dz, 5.95, 1.27, y - 0.8, y + 3, { kind: 'wall', soft: 0.5 }); return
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
    obs.box(x, z, dx, dz, 2.1, 0.9, y - 0.5, y + 1.4, { kind: 'wall', soft: 1 })
  }
  const stay = vida.queues.map((q) => { let last = null; const l = []; for (const v of q) { if (!last) { const j = road.junctions.reduce((a, b) => (Math.hypot(a.x - v[1], a.z - v[2]) < Math.hypot(b.x - v[1], b.z - v[2]) ? a : b)), d = Math.hypot(j.x - v[1], j.z - v[2]); if (Math.abs(H(v[1], v[2]) - j.y) / Math.max(1, d - j.r - 5) > 0.17) break } if (!fits(v, last)) break; l.push(v); last = [v, H(v[1], v[2])] } return l })
  stay.forEach((q, i) => { const k = new Kit(); q.forEach((v, j) => vehicle(k, v, !j, !j && i % 2 === 0 && v[0] === 0)); k.done(scene) })
  for (const v of vida.buses) {
    if (!fits(v)) continue; stay.push([v])
    const k = new Kit(); vehicle(k, v); k.done(scene)
    // gente subiendo por la puerta delantera
    const [, x, z, yaw] = v, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = -fz, sz = fx, n = 3 + Math.floor(r() * 4)
    for (let i = 0; i < n; i++) { const a = 4.95 - i * 0.75 + r() * 0.2, b = 1.85 + r() * 0.35, X = x + fx * a + sx * b, Z = z + fz * a + sz * b; if (road.project(X, Z, {}).d > 7) P.add({ x: X, z: Z, y: H(X, Z) + 0.03, yaw: i ? yaw + (r() - 0.5) * 0.7 : yaw + Math.PI / 2 }) }
  }
  const lamp = (c, i) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }), glow = (k, m) => { if (!k.i.length) return m; const o = k.mesh(m, scene); o.castShadow = false; return m }
  glow(brake, lamp(0xff1a0c, 2.2)); const mA = glow(amber, lamp(0xff8a10, 3)), mB = blue.map((k) => glow(k, lamp(0x1648ff, 6)))

  // --- estudiantes que andan: aceras del circuito y caminos del campus, a veces de dos en dos
  const crossing = (x, z) => { const q = road.project(x, z, {}); return vida.cross?.some((s) => Math.abs(s - q.s) < 3.2) }
  for (const [kerb, l] of vida.walks) {
    const q = new Float32Array(l.length * 3); let L = 0; l.forEach(([x, z], i) => { q[i * 3] = x; q[i * 3 + 1] = kerb ? curb(x, z) - (crossing(x, z) ? 0.095 : 0) : H(x, z) + 0.02; q[i * 3 + 2] = z; if (i) L += Math.hypot(x - l[i - 1][0], z - l[i - 1][1]) })
    const w = { q, n: l.length, L, d: L / (l.length - 1) }, gap = kerb ? 30 : 34
    for (let u = r() * gap; u < L; u += gap * (0.5 + r())) { const v = 1.05 + r() * 0.5, dir = r() < 0.5 ? 1 : -1, m = r() < 0.38 ? 2 : 1; for (let i = 0; i < m; i++) P.add({ path: w, u: Math.max(0.6, Math.min(L - 0.6, u + (kerb ? i * 1.0 : r() * 0.3))), dir, v, lat: kerb ? (r() - 0.5) * 0.3 : i * 0.72 - 0.3 + r() * 0.1 }) }
  }
  // --- gente quieta: corrillos, paradas, público, comisarios y andenes
  for (const [t, x, z, yaw] of vida.spots) {
    const a = t === 3 ? { vest: 1, pose: 4 } : t === 2 ? { pose: r() < 0.38 ? 1 : r() < 0.7 ? 2 : 3 } : { pose: r() < 0.3 ? 3 : r() < 0.35 ? 1 : 0 }; if (t < 2 && a.pose === 1) a.keep = 1
    P.add({ x, z, y: t === 4 ? 135.3 + 0.98 : t === 0 ? H(x, z) + 0.02 : curb(x, z), yaw, ...a })
  }
  // --- sentados en los bancos
  for (const [t, x, z, yaw] of det.items) if (t === 'bench' && r() < 0.42) for (const e of r() < 0.45 ? [-0.42, 0.42] : [(r() - 0.5) * 0.9]) P.add({ x: x + Math.sin(yaw) * e - Math.cos(yaw) * 0.06, z: z + Math.cos(yaw) * e + Math.sin(yaw) * 0.06, y: H(x, z) + 0.01, yaw: yaw - Math.PI / 2, sit: 1, bag: 0, pose: r() < 0.5 ? 1 : 0, keep: 1 })
  let t = 0
  return { people: P, stay, tick(dt, cam, c) { t += dt; mA.visible = t % 0.75 < 0.4; const f = t % 0.9; mB[0].visible = f < 0.08 || (f > 0.16 && f < 0.24); mB[1].visible = (f > 0.45 && f < 0.53) || (f > 0.61 && f < 0.69); P.tick(dt, cam, c) } }
}
