// Pabellón de la Biblioteca de Ciències Socials y la cafetería: cubierta de vigas de hormigón, dos cajas de vidrio y, entre ellas,
// el paso con las máquinas expendedoras. Marco del porche (`s` por la avenida, `u` hacia Dret). Datos: `bib` en nivells.json
import * as T from '../../lib/three.module.js'
import { Kit, hex, rng, alumbra, farola } from './util.js'
import { PORCHE, sign, maquina } from './civica.js'

const X = -2208, Z = -2336, P = Math.PI
const CONC = hex(0xc4bba4), DIRTY = hex(0xa79f8c), TEAL = hex(0x3f7f77), MARB = hex(0xd9d5cc), CREAM = hex(0xe3cf95), WOOD = hex(0xa8743f), ORANGE = hex(0xe08a1e), DARK = hex(0x24282a), STEEL = hex(0x7a8387), GREY = hex(0x8c8a84), WHITE = hex(0xe9e7df)
const dim = (c, k) => c.map((v) => v * k)

export function biblioteca(scene, niv, terrain, obs, people) {
  const M = PORCHE, B = niv.bib, F = B.f, [S0, S1] = B.s, [U0, U1] = B.u, C = F + 5.1, TOP = C + 1.35, r = rng(515), k = new Kit(), glow = new Kit(), vid = new Kit(), dentro = new Kit()
  const put = (g, s, u, y = F, a = 0) => M.put(g, s, u, y, a) // x local = −u, z local = s
  const box = (g, s0, s1, u0, u1, y0, y1, col, R, m) => { put(g, (s0 + s1) / 2, (u0 + u1) / 2, 0); g.bx(0, (y0 + y1) / 2, 0, Math.abs(u1 - u0), y1 - y0, Math.abs(s1 - s0), col, R, m) }
  const wall = (s0, u0, s1, u1, y0, y1, o = {}) => { const a = M.xz(s0, u0), b = M.xz(s1, u1); obs.seg(a[0], a[1], b[0], b[1], y0, y1, { kind: 'wall', pad: 0.06, soft: 1.6, ...o }) }
  const gente = (s, u, yaw, pose = 0) => { const [x, z] = M.xz(s, u); people?.add({ x, z, y: F + 0.03, yaw: M.yaw + yaw, pose, keep: 1 }) }

  // --- cubierta: vigas maestras a lo largo de la avenida, nervios cruzados y una fila de lucernas por donde entra el sol
  const maestras = [11.6, 20, 31, 41.9, 50.1, 58, 67, 76.4], pil = [2.9, 11.6, 20.4, 29.2, 38, 48.9], luces = [46, 63, 72.3]
  for (const u of maestras) box(k, S0 - 0.8, S1 + 0.8, u - 0.32, u + 0.32, C - 0.35, C + 0.72, CONC)
  for (const s of pil) box(k, s - 0.24, s + 0.24, U0, U1 + 0.6, C - 0.1, C + 0.6, dim(CONC, 0.94))
  for (let s = S0 + 0.7; s < S1; s += 1.47) if (!pil.some((q) => Math.abs(q - s) < 0.5)) box(k, s - 0.11, s + 0.11, U0, U1 + 0.6, C + 0.12, C + 0.72, dim(CONC, 0.86))
  { // losa: con huecos de verdad en las filas de lucernas
    let a = U0; for (const u of [...luces, null]) { const b = u ? u - 0.32 : U1 + 0.9; box(k, S0 - 1, S1 + 1, a, b, C + 0.7, TOP, DIRTY); if (!u) break; for (let i = 0; i < 17; i++) { const s = S0 - 1 + (i * (S1 - S0 + 2)) / 17, l = (S1 - S0 + 2) / 17; box(k, s, s + l * 0.42, u - 0.32, u + 0.32, C + 0.7, TOP, DIRTY) } a = u + 0.32 }
    for (const [s0, s1, u0, u1] of [[S0 - 1.15, S0 - 0.85, U0, U1 + 1], [S1 + 0.85, S1 + 1.15, U0, U1 + 1], [S0 - 1, S1 + 1, U1 + 0.75, U1 + 1.05], [S0 - 1, S1 + 1, U0 - 0.1, U0 + 0.2]]) box(k, s0, s1, u0, u1, C + 0.45, TOP + 0.35, CONC)
    // arriba: los dos lucernarios en pirámide y los conductos que se ven desde el aire
    for (const [s, u] of [[27, 29], [21, 59]]) { put(k, s, u, TOP); const q = 7.2, h = 2.2, V = [[-q, 0.5, -q], [q, 0.5, -q], [q, 0.5, q], [-q, 0.5, q]], A = [0, h, 0]; k.bx(0, 0.25, 0, q * 2 + 0.3, 0.5, q * 2 + 0.3, CONC); for (let i = 0; i < 4; i++) k.face(V[(i + 1) % 4], V[i], A, A, hex(0xb9c6cb), 0.25, 0.4) }
    const tubo = (l) => { for (let i = 0; i + 1 < l.length; i++) { put(k, 0, 0, TOP + 0.75); k.rod([-l[i][1], 0, l[i][0]], [-l[i + 1][1], 0, l[i + 1][0]], 0.36, GREY, 0.6, 0.3, 8) } }; tubo([[8, 14], [6, 18], [6, 40]]); tubo([[8, 14], [44, 14], [46, 17], [46, 44]]); tubo([[8, 52], [8, 72], [36, 72]]); box(k, 38, 46, 54, 64, TOP, TOP + 1.7, GREY, 0.5, 0.4)
    const poly = [[S0 - 1, U0], [S1 + 1, U0], [S1 + 1, U1 + 1], [S0 - 1, U1 + 1]].flatMap(([s, u]) => M.xz(s, u)), xs = poly.filter((_, i) => i % 2 === 0), zs = poly.filter((_, i) => i % 2); terrain.levels.covers.push({ poly, y: C - 0.35, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] })
  }
  // pilares dobles: dos pantallas con una ranura en medio
  const pilar = (s, u, suelto = 1) => { const [x, z] = M.xz(s, u), y0 = terrain.height(x, z) - 0.6; for (const e of [-1, 1]) box(k, s + e * 0.29 - 0.17, s + e * 0.29 + 0.17, u - 0.42, u + 0.42, y0, C, CONC); box(k, s - 0.14, s + 0.14, u - 0.26, u + 0.26, y0, C, dim(CONC, 0.8)); if (suelto) obs.circle(x, z, 0.52, F + 4.5, { kind: 'pole' }) }
  const LIB = [14, 47, 10.6, 41.7], CAF = [12, 40, 50.3, 72], inside = (s, u, [a, b, c, d]) => s > a - 0.3 && s < b + 0.3 && u > c - 0.3 && u < d + 0.3
  for (const s of pil) for (const u of maestras) if (u > 12 && !inside(s, u, LIB) && !inside(s, u, CAF)) pilar(s > 48 && u === 41.9 ? 47.3 : s, u) // el de la esquina, pegado a la biblioteca: por ahí entra el coche

  // --- biblioteca: hormigón visto con ventanales verdes; por el lado de la avenida es el muro del porche
  const [a0, a1, b0, b1] = LIB
  box(k, a0, a1, b0, b1, 117, F + 0.75, dim(CONC, 0.9)); box(k, a0 + 0.3, a1 - 0.3, b0 + 0.3, b1 - 0.3, F + 0.7, C + 0.7, hex(0x3b3a35), 0.9)
  const vidriera = (s0, u0, s1, u1, y0, y1, paso, g = vid) => { const l = Math.hypot(s1 - s0, u1 - u0), n = Math.round(l / paso), a = Math.atan2(-(u1 - u0), s1 - s0); put(k, s0, u0, 0, a); for (let i = 0; i <= n; i++) k.bx(0, (y0 + y1) / 2, (i * l) / n, 0.12, y1 - y0, 0.09, TEAL, 0.45, 0.2); for (const y of [y0 + 0.05, y0 + (y1 - y0) * 0.55, y1 - 0.05]) k.bx(0, y, l / 2, 0.11, 0.1, l, TEAL, 0.45, 0.2); if (g) { put(g, s0, u0, 0, a); g.face([0, y0, 0], [0, y0, l], [0, y1, l], [0, y1, 0], hex(0x9fb9bb), 0.06, 0.1) } }
  const estante = (w, h, seed) => (g, W, H) => { const q = rng(seed); g.fillStyle = '#5a4a36'; g.fillRect(0, 0, W, H); const f = 7; for (let j = 0; j < f; j++) { const y0 = (j * H) / f, y1 = ((j + 1) * H) / f - 7; g.fillStyle = '#2b231a'; g.fillRect(0, y0, W, y1 - y0); for (let x = 3; x < W - 8;) { const b = 2 + q() * 3.4, h = (y1 - y0) * (0.62 + q() * 0.32); if (q() > 0.08) { g.fillStyle = `hsl(${(q() * 360) | 0} ${8 + q() * 24}% ${20 + q() * 34}%)`; g.fillRect(x, y1 - h, b - 0.5, h) } x += b } } g.fillStyle = 'rgba(255,214,150,.13)'; g.fillRect(0, 0, W, H) }
  // cara al paso y a los dos extremos: zócalo, libros iluminados detrás del vidrio y carpintería
  for (const [s0, u0, s1, u1, sd] of [[22, b1, a1, b1, 5], [a0, b0 + 4, a0, b1, 9], [a1, b1, a1, b0 + 4, 13]]) { const l = Math.hypot(s1 - s0, u1 - u0), a = Math.atan2(-(u1 - u0), s1 - s0), dir = a + P / 2; put(k, (s0 + s1) / 2, (u0 + u1) / 2, F, a - P / 2); const e = u0 === b1 && u1 === b1 ? 1 : s0 === a0 ? 1 : 1; sign(scene, k, 0, 2.55, -0.18 * e, l, 3.5, 1024, estante(l, 3.5, sd), { glow: 0.42 }); vidriera(s0, u0, s1, u1, F + 0.75, C - 0.3, 1.5, vid) }
  box(k, a0 - 0.02, 22, b1 - 0.4, b1 + 0.02, F, C, CREAM, 0.85)
  wall(a0, b1, a1, b1, F - 2, C); wall(a0, U0, a0, b1, F - 2, C); wall(a1, b1, a1, U0, F - 2, C)
  // antepecho sobre la avenida en los trozos de porche que asoman a los lados
  for (const [s0, s1] of [[S0 - 0.6, a0], [a1, S1 + 0.6]]) { box(k, s0, s1, U0, U0 + 0.3, 117.5, F + 1, CONC); wall(s0, U0 + 0.15, s1, U0 + 0.15, F - 6, F + 1) }
  // y el rótulo
  put(k, a0 - 0.06, 31, F, P); sign(scene, k, 0, 4.55, 0.07, 11, 0.62, 1024, (g, w, h) => { g.fillStyle = '#e9e5da'; g.fillRect(0, 0, w, h); g.fillStyle = '#20302e'; g.font = `bold ${h * 0.66}px Arial`; g.textAlign = 'center'; g.fillText('Biblioteca de Ciències Socials', w / 2, h * 0.72) }, { glow: 0.12 })

  // --- las máquinas, en la pared de la biblioteca que da al paso
  const sm = 16.6; put(k, sm, b1 + 0.02, F, -P / 2); const K = k.m.clone(), here = () => k.m.copy(K)
  k.bx(0, 1.45, 0.04, 6.9, 2.9, 0.06, hex(0x2c332f), 0.7); for (const x of [-3.5, 3.5]) k.bx(x, 1.45, 0.5, 0.12, 2.9, 1.04, WHITE, 0.6); k.bx(0, 2.96, 0.5, 7.12, 0.14, 1.06, WHITE, 0.6); k.bx(0, 0.02, 0.5, 6.9, 0.05, 1.04, GREY)
  glow.m.copy(K); glow.bx(0, 2.87, 0.5, 6.5, 0.03, 0.5, WHITE)
  ;[[-2.75, 0], [-1.65, 0], [-0.55, 1], [0.55, 2], [1.65, 1]].forEach(([x, t]) => maquina(scene, k, x, 0.45, t)); for (const [x, c] of [[2.62, hex(0x2f6db3)], [3.05, hex(0xe0b21e)]]) k.rod([x, 0, 0.45], [x, 0.9, 0.45], 0.18, c, 0.5, 0.1, 12)
  sign(scene, k, 0, 3.24, 1, 6.6, 0.44, 1024, (g, w, h) => { g.fillStyle = '#13231f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd9a0'; g.font = `bold ${h * 0.92}px Arial`; g.textAlign = 'center'; g.fillText('CAFÈ · ENTREPANS · BEGUDES · 24 H', w / 2, h * 0.84) }, { glow: 0.9 })
  wall(sm - 3.6, b1 + 1, sm + 3.6, b1 + 1, F - 1, F + 3, { soft: 1.3 })
  gente(13.9, b1 + 1.75, P / 2, 1); gente(20.4, b1 + 1.8, P / 2 + 0.3, 0); gente(21.3, b1 + 1.4, -P / 2 - 0.5, 0)

  // --- cafetería: vidrio con carpintería verde, mesas de madera y sillas naranjas
  const [c0, c1, d0, d1] = CAF
  box(k, c0, c1, d0, d1, F - 1.2, F + 0.02, hex(0x8d6a4a), 0.6); box(dentro, c0 + 0.2, c1 - 0.2, d0 + 0.2, d1 - 0.2, C - 0.45, C - 0.3, hex(0xb98a5a), 0.8)
  for (const [s0, u0, s1, u1] of [[c0, d1, c0, d0], [c0, d0, c1, d0], [c1, d0, c1, d1], [c1, d1, c0, d1]]) { vidriera(s0, u0, s1, u1, F, C - 0.3, 1.75); wall(s0, u0, s1, u1, F - 1, C, { soft: 1.4 }) }
  for (const s of pil) for (const u of maestras) if (inside(s, u, CAF)) pilar(s, u, 0)
  box(dentro, 33, 39.4, 52.5, 53.4, F, F + 1.1, WOOD, 0.5); box(dentro, 39.2, 39.5, 51, 71, F, C - 0.5, hex(0xd8c7a0)); put(k, 39.1, 58, F, P); sign(scene, k, 0, 2.7, 0.05, 9, 1.5, 1024, (g, w, h) => { g.fillStyle = '#22312d'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3e2bd'; g.font = 'bold 40px Arial'; ['Cafè amb llet', 'Entrepà de truita', 'Croissant', 'Menú del dia'].forEach((q, i) => g.fillText(q, 40 + (i % 2) * 500, 64 + (i >> 1) * 70)) }, { glow: 0.5 })
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const s = c0 + 2.4 + i * 3.9, u = d0 + 2.6 + j * 5.2; put(dentro, s, u, F); dentro.bx(0, 0.74, 0, 1.5, 0.05, 0.8, WOOD, 0.45); for (const x of [-0.62, 0.62]) dentro.bx(x, 0.37, 0, 0.05, 0.72, 0.6, DARK, 0.5, 0.4); for (const [x, z] of [[-0.4, -0.72], [0.4, -0.72], [-0.4, 0.72], [0.4, 0.72]]) { dentro.bx(x, 0.45, z, 0.44, 0.05, 0.42, ORANGE, 0.45); dentro.bx(x, 0.74, z + Math.sign(z) * 0.2, 0.44, 0.42, 0.05, ORANGE, 0.45, 0, 0, Math.sign(z) * -0.12); for (const e of [-0.17, 0.17]) dentro.bx(x + e, 0.22, z, 0.03, 0.44, 0.34, STEEL, 0.4, 0.7) } put(glow, s, u, C - 0.5); glow.bx(0, 0, 0, 1.1, 0.04, 0.24, WHITE) }
  put(k, c0 + 4, d0 - 0.05, F, P / 2); k.bx(0, 1.2, 0.02, 2.1, 2.4, 0.08, TEAL, 0.4); sign(scene, k, 0, 1.2, 0.08, 1.9, 2.25, 128, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#f2dcae'); f.addColorStop(1, '#7c5a34'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#2f5f59'; g.fillRect(w / 2 - 3, 0, 6, h) }, { glow: 0.4 })
  sign(scene, k, 0, 2.95, 0.1, 4.4, 0.62, 512, (g, w, h) => { g.fillStyle = '#f0c61f'; g.fillRect(0, 0, w, h); g.fillStyle = '#20302e'; g.font = `bold ${h * 0.74}px Arial`; g.textAlign = 'center'; g.fillText('CAFETERIA', w / 2, h * 0.76) }, { glow: 0.35 })

  // --- lado del parque: jardinera de mármol con el pilar dentro, caseta amarilla, tienda, bancos
  const jardinera = (s0, s1, u0, u1) => { box(k, s0, s1, u0, u1, F - 0.3, F + 0.36, hex(0x9db5ab), 0.8); for (const [a, b, c, d] of [[s0 - 0.18, s0 + 0.1, u0 - 0.18, u1 + 0.18], [s0, s1, u0 - 0.18, u0 + 0.1], [s0, s1, u1 - 0.1, u1 + 0.18]]) { const l = Math.max(b - a, d - c), n = Math.round(l / 0.62), v = d - c > b - a; for (let i = 0; i < n; i++) { const e0 = i / n, e1 = (i + 1) / n - 0.012; v ? box(k, a, b, c + (d - c) * e0, c + (d - c) * e1, F - 0.3, F + 0.46, dim(MARB, 0.9 + r() * 0.14), 0.35) : box(k, a + (b - a) * e0, a + (b - a) * e1, c, d, F - 0.3, F + 0.46, dim(MARB, 0.9 + r() * 0.14), 0.35) } } wall(s0 - 0.18, u0 - 0.18, s0 - 0.18, u1 + 0.18, F - 1, F + 0.46); wall(s0 - 0.18, u0 - 0.18, s1, u0 - 0.18, F - 1, F + 0.46); wall(s0 - 0.18, u1 + 0.18, s1, u1 + 0.18, F - 1, F + 0.46) }
  jardinera(9.2, c0, 54.5, 61.5)
  { const [s0, s1, u0, u1] = [7.6, 12, 65.4, 68.6]; box(k, s0, s1, u0, u1, F - 0.3, F + 3, CREAM, 0.8); box(k, s0 - 0.08, s1, u0 - 0.08, u1 + 0.02, F + 3, F + 3.22, GREY, 0.5, 0.4); put(k, s0 - 0.01, 66.6, F, P); k.bx(0, 1.05, 0.02, 1.7, 2.1, 0.03, dim(CREAM, 0.88)); k.bx(0, 1.05, 0.035, 0.02, 2.1, 0.02, dim(CREAM, 0.5)); sign(scene, k, -0.42, 1.45, 0.05, 0.42, 0.55, 128, (g, w, h) => { g.fillStyle = '#e9e7e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; for (let i = 0; i < 7; i++) g.fillRect(12, 14 + i * 20, 30 + ((i * 47) % 70), 8) })
    box(k, s0 + 0.3, s1, u1, 75.4, F - 0.3, F + 0.05, GREY); box(k, s0 + 0.1, s1, u1, 75.6, F + 2.5, F + 3.35, hex(0x8f9293), 0.5, 0.4); vidriera(s0 + 0.3, 75.4, s0 + 0.3, u1, F, F + 2.5, 1.15); box(dentro, s0 + 2.6, s0 + 2.9, u1, 75.4, F, F + 2.5, hex(0xb9b2a2)); put(k, s0 + 0.25, 72, F, P); sign(scene, k, 0, 2.2, 0.1, 1.5, 0.5, 256, (g, w, h) => { g.fillStyle = '#f0c61f'; g.fillRect(0, 0, w, h); g.fillStyle = '#23407a'; g.fillRect(10, 12, 44, h - 24); g.fillStyle = '#20302e'; g.font = 'bold 40px Arial'; g.fillText('Botiga', 72, h * 0.66) }, { glow: 0.3 })
    wall(s0 - 0.05, u0, s0 - 0.05, 75.5, F - 1, F + 3); wall(s0, u0, s1, u0, F - 1, F + 3); wall(s0, 75.5, s1, 75.5, F - 1, F + 3) }
  for (const [u0, u1] of [[53, 65], [67.6, 75.8]]) { box(k, S0 - 0.7, S0 - 0.35, u0, u1, F - 1.6, F + 0.85, DIRTY); box(k, S0 - 0.4, S0 + 0.15, u0, u1, F + 0.38, F + 0.47, WOOD, 0.7); for (let u = u0 + 0.6; u < u1; u += 2.2) box(k, S0 - 0.35, S0 + 0.05, u - 0.08, u + 0.08, F - 0.2, F + 0.38, CONC); wall(S0 - 0.1, u0, S0 - 0.1, u1, F - 2, F + 0.85) }
  for (const [s, u, a, p] of [[3.4, 55.4, 1.5, 0], [3.2, 57, 2.2, 1], [4, 56.2, -1.2, 0], [3.4, 70, 1.2, 1], [5.6, 73.6, 0.4, 0], [6.1, 62.5, 2.9, 0], [6.4, 47.9, -2.6, 0]]) gente(s, u, a, p)
  // mesas de madera al fondo y papelera naranja
  for (const [s, u] of [[20, 75], [26, 75], [32, 75]]) { put(k, s, u, F); k.bx(0, 0.74, 0, 0.8, 0.07, 1.9, WOOD, 0.7); for (const x of [-0.72, 0.72]) k.bx(x, 0.44, 0, 0.3, 0.06, 1.9, WOOD, 0.7); for (const z of [-0.7, 0.7]) k.bx(0, 0.36, z, 1.5, 0.07, 0.1, DARK); const [x, z] = M.xz(s, u); obs.box(x, z, M.t[0], M.t[1], 1, 0.9, F - 0.2, F + 0.8, { kind: 'wall', soft: 1.2 }) }
  box(k, 7, 7.5, 74.2, 74.7, F, F + 0.95, ORANGE, 0.5)

  // --- lado de la avenida al sudeste: muro con barandilla donde el terreno cae
  box(k, S1 + 0.5, S1 + 0.85, 51, U1, F - 4.5, F + 0.25, CONC); put(k, 0, 0, F); for (let u = 51; u <= U1; u += 1.8) k.rod([-u, 0.2, S1 + 0.68], [-u, 1.15, S1 + 0.68], 0.025, TEAL); for (const y of [0.7, 1.15]) k.rod([-51, y, S1 + 0.68], [-U1, y, S1 + 0.68], 0.03, TEAL); wall(S1 + 0.6, 51, S1 + 0.6, U1, F - 5, F + 1.15)
  for (const u of [41.9, 50.1]) { put(k, S1 + 0.2, u, F); }

  // --- pasarela cubierta hacia Dret, con su escalinata al fondo
  { const s0 = 2.6, s1 = 8.4, y = (u) => { const [x, z] = M.xz(5.5, u); return terrain.height(x, z) }, e = y(96), n = 7, h = (e + 0.2 - y(88)) / n + 0.03
    for (const s of [s0, s1]) for (const u of [82.5, 89, 95.6]) { const [x, z] = M.xz(s, u); box(k, s - 0.25, s + 0.25, u - 0.3, u + 0.3, terrain.height(x, z) - 0.5, C, CONC); obs.circle(x, z, 0.42, F + 5, { kind: 'pole' }) }
    box(k, s0 - 0.6, s1 + 0.6, U1 + 0.9, 97.4, C + 0.3, C + 0.75, DIRTY); for (const s of [s0, s1]) box(k, s - 0.2, s + 0.2, U1 + 0.9, 97.4, C - 0.2, C + 0.3, CONC); box(k, s0 - 0.6, s1 + 0.6, 93.4, 94, C - 1.1, C + 0.3, CONC)
    for (let i = 0; i < n; i++) box(k, s0 + 0.3, s1 - 0.3, 88.4 + i * 0.55, 97, y(88) - 0.4, y(88) + (i + 1) * h, dim(MARB, 0.8)); const yt = y(88) + n * h; wall(s0 + 0.3, 88.3, s1 - 0.3, 88.3, F - 1, yt)
    put(k, 5.5, 96.9, yt, P / 2); for (let i = 0; i < 7; i++) k.bx(-2.2 + i * 0.73, 1.2, -0.05, 0.66, 2.4, 0.06, i % 2 ? hex(0x4b3526) : hex(0x5a402d), 0.6) }

  // --- luz: fluorescentes colgados de los nervios
  for (const u of [46, 25, 36, 55, 66, 73.8]) for (let s = 6; s < S1; s += 7.3) { if (inside(s, u, LIB) || inside(s, u, CAF)) continue; put(glow, s + 0.4, u, C + 0.02); glow.bx(0, 0, 0, 0.14, 0.06, 1.5, WHITE) }
  k.done(scene); dentro.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x3a2410, emissiveIntensity: 0.8 }), scene).castShadow = false
  const vm = vid.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.24, side: T.DoubleSide, envMapIntensity: 1.5, depthWrite: false }), scene); vm.castShadow = false
  alumbra(glow, { r: 14, k: 0.7 }); const gm = glow.mesh(new T.MeshBasicMaterial({ color: new T.Color(0xfff0d0).multiplyScalar(2.6) }), scene); gm.castShadow = false
  const [x, z] = M.xz(sm, 46.1); return { x, z, y: F, r: 2.9, mira: M.xz(sm, b1) }
}
