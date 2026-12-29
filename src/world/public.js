// Público de los tramos de montaña: corrillos en las horquillas y en los extremos, detrás de una cinta, con su comisario.
// El sitio se busca sobre el terreno: llano, fuera de la calzada, de los muros y de los árboles, y con vista a la curva.
import { Kit, hex, rng } from './util.js'
import { people } from './campusPeople.js'
const { PI, atan2, hypot, min, max, abs } = Math, WHITE = hex(0xe9e7e1), RED = hex(0xc0231b), WOOD = hex(0x8a6a44)

// `extra`: gente ya colocada en otro sitio, como los andenes
export function audience(scene, road, terrain, obs, ends = [], extra = []) {
  const P = people(scene, terrain.height.bind(terrain)), r = rng(2718), k = new Kit(), o = {}, q = {}, H = (x, z) => terrain.height(x, z)
  // curvas más cerradas, la peor de cada grupo, separadas para que el público se note sin repetirse
  const tight = []; for (let i = 30; i < road.n - 30; i++) { const c = abs(road.curv[i]); if (c > 1 / 26 && c >= abs(road.curv[i - 1]) && c > abs(road.curv[i + 1])) tight.push([c, i * 2]) }
  const spots = ends.map(([s, d]) => [s, d, 9]); for (const [c, s] of tight.sort((a, b) => b[0] - a[0])) if (spots.length < 26 && spots.every((e) => abs(e[0] - s) > 90)) spots.push([s, 0, 5 + Math.round(min(6, (c - 1 / 26) * 70))])
  const clear = (x, z, y, m) => { const n = obs.near(x, z); return n.circles.every((c) => hypot(c.x - x, c.z - z) > c.r + m) && n.segs.every((s) => { const f = max(0, min(1, ((x - s.ax) * (s.bx - s.ax) + (z - s.az) * (s.bz - s.az)) / s.len ** 2)); return hypot(s.ax + (s.bx - s.ax) * f - x, s.az + (s.bz - s.az) * f - z) > m }) && n.boxes.every((b) => abs((x - b.x) * b.fx + (z - b.z) * b.fz) > b.L + m || abs((z - b.z) * b.fx - (x - b.x) * b.fz) > b.W + m) }
  // de pie en (metro s, separación e del borde): devuelve el punto si sirve
  const stand = (s, side, e) => {
    if (s < 4 || s > road.L - 4) return; road.at(s, 0, o); const u = side * (o.hw + e), x = o.x - o.tz * u, z = o.z + o.tx * u, y = H(x, z), up = y - o.y
    if (up < -0.9 || up > 4.5 || road.flags[o.i] & (side > 0 ? 8 : 4) || road.busy?.(x, z)) return
    if (max(abs(H(x + 0.7, z) - y), abs(H(x - 0.7, z) - y), abs(H(x, z + 0.7) - y), abs(H(x, z - 0.7) - y)) > 0.5) return
    road.project(x, z, q); if (q.d < road.lerp(road.w, q.i, q.f) / 2 + 2.4 || !clear(x, z, y, 0.45)) return
    return { x, z, y, s, side, e }
  }
  for (const [s0, d, want] of spots) {
    // se prueban los dos lados, por dentro y por fuera; gana donde cabe más gente
    let best = null; for (const side of [-1, 1]) for (const a of d ? [-16, 4] : [-22, -8, 6]) for (const e of [2.6, 3.6, 4.8]) { const l = []; for (let u = 0; u < 15; u += 0.8) { const p = stand(s0 + a + u, side, e); if (p) l.push(p) } if (l.length && (!best || l.length + (e < 3 ? 1 : 0) > best.l.length + (best.e < 3 ? 1 : 0))) best = { l, side, e, a } }
    if (!best || best.l.length < 4) continue
    const face = (p) => { road.at(max(0, min(road.L, p.s + (p.s < s0 ? 5 : -5))), 0, o); return atan2(o.x - p.x, o.z - p.z) }, taken = []
    for (const p of best.l) { if (taken.length >= want) break; const e = p.e + r() * 1.5, w = stand(p.s + (r() - 0.5) * 0.7, p.side, e); if (!w || r() < 0.18 || taken.some((t) => hypot(t.x - w.x, t.z - w.z) < 0.55)) continue; taken.push(w); P.add({ x: w.x, z: w.z, y: w.y + 0.02, yaw: face(w) + (r() - 0.5) * 0.5, pose: r() < 0.34 ? 1 : r() < 0.6 ? 2 : r() < 0.5 ? 3 : 0, bag: r() < 0.2 ? 1 : 0 }) }
    // comisario en la punta del grupo, un paso por delante
    const f = best.l[0], m = stand(f.s - 2.2, f.side, f.e) || stand(best.l.at(-1).s + 2.2, f.side, f.e); if (m) P.add({ x: m.x, z: m.z, y: m.y + 0.02, yaw: face(m), vest: 1, pose: 4 })
    // cinta roja y blanca entre estacas
    let a = null; for (let u = 0, L = best.l.at(-1).s - f.s; u <= L + 0.01; u += min(2.4, max(0.8, L - u || 0.8))) { road.at(f.s + u, 0, o); const v = f.side * (o.hw + f.e - 0.85), x = o.x - o.tz * v, z = o.z + o.tx * v, y = H(x, z); if (road.project(x, z, q).d < road.lerp(road.w, q.i, q.f) / 2 + 1.4 || !clear(x, z, y, 0.1)) { a = null; continue } k.at(0, 0, 0); k.rod([x, y - 0.2, z], [x, y + 1.05, z], 0.025, WOOD, 0.9, 0, 5); if (a && hypot(x - a[0], z - a[2]) < 4) { const n = Math.ceil(hypot(x - a[0], z - a[2]) / 0.3), S = (t) => [a[0] + (x - a[0]) * t, a[1] + 0.95 + (y - a[1]) * t - Math.sin(t * PI) * 0.09, a[2] + (z - a[2]) * t]; for (let i = 0; i < n; i++) { const A = S(i / n), B = S((i + 1) / n); k.face([A[0], A[1] - 0.075, A[2]], [B[0], B[1] - 0.075, B[2]], B, A, i % 2 ? RED : WHITE, 0.6) } } a = [x, y, z] }
  }
  for (const p of extra) P.add(p)
  const tape = k.done(scene); if (tape) tape.castShadow = false
  return P
}
