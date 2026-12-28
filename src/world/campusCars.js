import * as T from '../../lib/three.module.js'
import { Kit, hex, rng } from './util.js'

// Coches aparcados: carrocerías por secciones, con cristales, faros, llantas y matrícula.
// Cada sección: [z, techo o capó, cintura, medio ancho en cintura, medio ancho arriba]. El morro mira a −Z.
const BODIES = [
  { L: 4.05, wb: [-1.27, 1.27], r: 0.31, low: 0.2, s: [[-2.02, 0.62, 0.55, 0.62, 0.5], [-1.9, 0.78, 0.66, 0.8, 0.7], [-1.25, 0.94, 0.83, 0.87, 0.76], [-0.92, 1.0, 0.9, 0.88, 0.76], [-0.28, 1.42, 0.92, 0.88, 0.62], [0.3, 1.47, 0.94, 0.88, 0.62], [1.2, 1.43, 0.97, 0.88, 0.61], [1.78, 1.02, 1.0, 0.85, 0.68], [1.98, 0.72, 0.7, 0.78, 0.66]] }, // utilitario
  { L: 4.55, wb: [-1.36, 1.34], r: 0.32, low: 0.19, s: [[-2.26, 0.6, 0.54, 0.62, 0.5], [-2.12, 0.75, 0.64, 0.82, 0.7], [-1.3, 0.92, 0.82, 0.9, 0.78], [-0.92, 0.98, 0.88, 0.9, 0.78], [-0.18, 1.4, 0.9, 0.9, 0.61], [0.45, 1.44, 0.92, 0.9, 0.61], [1.0, 1.38, 0.94, 0.9, 0.6], [1.68, 1.03, 0.96, 0.89, 0.74], [2.14, 0.98, 0.9, 0.84, 0.72], [2.26, 0.66, 0.64, 0.78, 0.66]] }, // berlina
  { L: 4.45, wb: [-1.33, 1.34], r: 0.36, low: 0.25, s: [[-2.2, 0.76, 0.68, 0.66, 0.54], [-2.08, 0.98, 0.84, 0.86, 0.74], [-1.3, 1.1, 0.99, 0.93, 0.82], [-0.95, 1.15, 1.04, 0.93, 0.82], [-0.32, 1.6, 1.06, 0.93, 0.68], [0.3, 1.66, 1.07, 0.93, 0.68], [1.5, 1.62, 1.1, 0.93, 0.67], [2.02, 1.12, 1.1, 0.9, 0.74], [2.18, 0.74, 0.72, 0.84, 0.7]] }, // SUV
  { L: 4.5, wb: [-1.4, 1.36], r: 0.32, low: 0.21, s: [[-2.24, 0.74, 0.66, 0.66, 0.54], [-2.1, 0.98, 0.84, 0.84, 0.74], [-1.5, 1.14, 1.0, 0.9, 0.8], [-1.25, 1.2, 1.05, 0.9, 0.8], [-0.62, 1.74, 1.08, 0.9, 0.74], [0.0, 1.82, 1.08, 0.9, 0.76], [2.06, 1.8, 1.1, 0.9, 0.76], [2.2, 1.12, 1.08, 0.88, 0.76], [2.25, 0.6, 0.56, 0.84, 0.72]], van: true }, // furgoneta
]
const DARK = hex(0x101417), RUB = hex(0x131313), RIM = hex(0x9a9ea1), GLASS = hex(0x0d1418), PLATE = hex(0xe9e9e2), RED = hex(0x7d0b0b), LAMP = hex(0xdfe5e8), TRIM = hex(0x1c1e20)

function car(k, body, paint, seed) {
  const { s, wb, r, low, van } = body, N = s.length, ring = []
  // perfil transversal: bajos, costado, cintura, techo; medio coche y simetría
  for (const [z, top, belt, w, wt] of s) ring.push([[0, low + 0.02, w * 0.8], [low + 0.12, 0, w * 0.965], [belt * 0.62 + 0.08, 0, w], [belt, 0, w * 0.985], [top - (top - belt > 0.2 ? 0.07 : 0.03), 0, wt + 0.02], [top, 0, wt * 0.78], [top + 0.015, 0, 0]].map(([y, y2, x], i) => [x, i ? y : y2, z]))
  const cabin = (i) => s[i][1] - s[i][2] > 0.25, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  for (let i = 0; i < N - 1; i++) {
    const A = ring[i], B = ring[i + 1], ci = cabin(i), cj = cabin(i + 1), steep = Math.abs(s[i + 1][1] - s[i][1]) > 0.3 && (ci || cj)
    for (const q of [1, -1]) for (let j = 0; j < 6; j++) {
      const f = (p) => [p[0] * q, p[1], p[2]], a = f(A[j]), b = f(B[j]), c = f(B[j + 1]), d = f(A[j + 1]), put = (a, b, c, d, col, ro, m) => (q > 0 ? k.face(b, a, d, c, col, ro, m) : k.face(a, b, c, d, col, ro, m))
      const side = j === 3 && (ci || cj), top = j > 3 && steep, blind = van && side && s[i][0] >= 0 && seed % 3
      if (j === 0) put(a, b, c, d, TRIM, 0.8, 0)
      else if ((side || top) && !blind) {
        // marco pintado y luna dentro
        const m = side && ci && cj ? 0.045 : 0.09, n = side ? 0.12 : 0.05
        put(a, b, c, d, side ? DARK : paint, 0.35, 0.1)
        const e = 0.006, o = (p) => [p[0] + (side ? e * q : 0), p[1] + (side ? 0 : e), p[2] + (top ? (i < N / 2 ? -e : e) : 0)]
        if (top && j === 5) put(o(lerp(a, b, 0.07)), o(lerp(a, b, 0.93)), o(lerp(d, c, 0.93)), o(lerp(d, c, 0.07)), GLASS, 0.06, 0.1)
        else if (top) { const g = (t, u) => lerp(lerp(a, b, t), lerp(d, c, t), u); put(o(g(0.07, 0.35)), o(g(0.93, 0.35)), o(g(0.93, 1)), o(g(0.07, 1)), GLASS, 0.06, 0.1) }
        else { const g = (t, u) => lerp(lerp(a, b, t), lerp(d, c, t), u); put(o(g(m, n)), o(g(1 - m, n)), o(g(1 - m, 0.94)), o(g(m, 0.94)), GLASS, 0.06, 0.1) }
      } else put(a, b, c, d, paint, 0.28, 0.25)
    }
  }
  // cierre delantero y trasero
  for (const [i, sg] of [[0, -1], [N - 1, 1]]) { const R = ring[i]; for (let j = 0; j < 6; j++) { const a = R[j], b = R[j + 1], z = a[2]; k.face([-a[0] * -sg, a[1], z], [a[0] * -sg, a[1], z], [b[0] * -sg, b[1], z], [-b[0] * -sg, b[1], z], j < 2 ? TRIM : paint, 0.4, 0.15) } }
  const zf = s[0][0], zr = s[N - 1][0], hf = s[1][2], hr = s[N - 2][2], w = s[1][3]
  for (const q of [-1, 1]) {
    k.bx(q * (w - 0.2), hf - 0.04, zf + 0.1, 0.36, 0.13, 0.2, LAMP, 0.12, 0.3, q * 0.35); k.bx(q * (w - 0.16), hr - 0.1, zr - 0.09, 0.3, van ? 0.42 : 0.17, 0.16, RED, 0.2, 0, q * -0.3)
    const c = s.findIndex((v) => v[1] - v[2] > 0.25) - 1; k.bx(q * (s[c][3] + 0.09), s[c][2] + 0.1, s[c][0] + 0.3, 0.2, 0.13, 0.09, paint, 0.35, 0.2)
    for (const z of wb) {
      k.disc([q * (s[4][3] + 0.002), r + 0.03, z, q], 'x', r + 0.055, RUB, 0.95); k.rod([q * 0.68, r, z], [q * (s[4][3] + 0.012), r, z], r, RUB, 0.9, 0, 12); k.disc([q * (s[4][3] + 0.013), r, z, q], 'x', r * 0.98, RUB, 0.9); k.disc([q * (s[4][3] + 0.018), r, z, q], 'x', r * 0.68, RIM, 0.35, 0.7, 10)
      for (let j = 0; j < 5; j++) { const t = j * 1.2566 + seed; k.bx(q * (s[4][3] + 0.02), r + Math.cos(t) * r * 0.36, z + Math.sin(t) * r * 0.36, 0.008, r * 0.2, r * 0.2, TRIM, 0.6, 0.2, 0, t) }
    }
  }
  k.bx(0, 0.42, zf - 0.005, 0.95, 0.2, 0.03, DARK, 0.5); k.bx(0, 0.44, zf - 0.024, 0.5, 0.105, 0.012, PLATE, 0.5); k.bx(0, van ? 0.78 : hr - 0.16, zr + 0.012, 0.5, 0.105, 0.012, PLATE, 0.5)
  k.bx(0, 0.33, zr + 0.01, 1.2, 0.16, 0.05, TRIM, 0.7)
}

export function parkedCars(scene, parking, terrain, obs) {
  const cells = new Map(), r = rng(91), tones = [0xdedfdd, 0xdedfdd, 0xc9ccce, 0x8d9296, 0x8d9296, 0x4a4e53, 0x17191b, 0x17191b, 0x1c2b48, 0x35506f, 0x7c1613, 0x5d1c1a, 0x5a5f4f, 0xa79c86].map(hex)
  for (const [x, z, yaw] of parking) {
    const y = terrain.height(x, z), dx = Math.sin(yaw), dz = Math.cos(yaw), slope = (terrain.height(x + dx * 1.5, z + dz * 1.5) - terrain.height(x - dx * 1.5, z - dz * 1.5)) / 3, pick = r(), n = Math.floor(r() * 99), tone = tones[Math.floor(r() * tones.length)]
    if (Math.abs(slope) > 0.16) continue
    const id = Math.floor(x / 80) + ',' + Math.floor(z / 80); if (!cells.has(id)) cells.set(id, new Kit())
    const k = cells.get(id).at(x, y + 0.02, z, yaw + (r() - 0.5) * 0.05, -Math.atan(slope)), body = BODIES[pick < 0.46 ? 0 : pick < 0.66 ? 1 : pick < 0.92 ? 2 : 3]
    car(k, body, body.van && n % 3 ? tones[0] : tone, n)
    obs.seg(x - dx * 1.3, z - dz * 1.3, x + dx * 1.3, z + dz * 1.3, y - 0.3, y + 1.4, { pad: 0.88, kind: 'wall', soft: 1 })
  }
  for (const k of cells.values()) k.done(scene)
}
