// La cima de Collserola: Temple del Sagrat Cor, Torre de les Aigües, atracciones del parque y Torre de Collserola.
// Plantas de OpenStreetMap, alturas LiDAR y trazado de la montaña rusa seguido sobre la ortofoto.
import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, rng } from './util.js'
const { PI, cos, sin, atan2, hypot, max, min } = Math
const PALE = [0.47, 0.44, 0.385], TRIM = [0.6, 0.575, 0.51], BROWN = [0.36, 0.27, 0.185], GLASS = [0.025, 0.03, 0.045], SLATE = [0.17, 0.18, 0.2], BRONZE = [0.36, 0.27, 0.12], RED = hex(0x9e2f1c), STEEL = [0.62, 0.65, 0.67], WHITE = [0.82, 0.83, 0.83]
// muro con sillería: la textura de roca va a escala real y el color, por vértice
class Stone extends Geo {
  wall(a, b, y0, y1, col, y2 = y1) { const l = hypot(b[0] - a[0], b[1] - a[1]), q = 1 / 5, o = (a[0] + a[1]) * q; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y2, b[1]], [a[0], y1, a[1]], col, [o, y0 * q, o + l * q, y0 * q, o + l * q, y2 * q, o, y1 * q]) }
  // prisma de base poligonal (sentido horario visto desde arriba), con tapa
  prism(P, y0, y1, col, top = col, P1 = P) {
    const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = P1[(i + 1) % n], d = P1[i], l = hypot(b[0] - a[0], b[1] - a[1]) / 5; if (l > 0.004) this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], col, [0, y0 / 5, l, y0 / 5, l, y1 / 5, 0, y1 / 5]) }
    if (!top) return; const v = P1.map((p) => new T.Vector2(...p)), k = this.p.length / 3; for (const p of P1) { this.p.push(p[0], y1, p[1]); this.n.push(0, 1, 0); this.c.push(...top); this.uv.push(p[0] / 5, p[1] / 5) } for (const f of T.ShapeUtils.triangulateShape(v, [])) { const [a, b, c] = f.map((i) => P1[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; this.i.push(...(up ? f : [f[0], f[2], f[1]]).map((i) => k + i)) }
  }
}
const ngon = (cx, cz, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 - (i / n) * 2 * PI; return [cx + cos(a) * r, cz + sin(a) * r] })
// planta de la explanada sobre la cripta, relativa a su centro (−1769, −226)
const TERRACE = [[-9.4, -26], [-6.9, -29.2], [4.7, -29.1], [12.1, -28.7], [20.1, -27], [23.9, -17.2], [26, -10.1], [26.2, 11], [25.2, 14.3], [21.8, 21.5], [12.9, 24.2], [5.4, 26.9], [2.3, 26.6], [-3.6, 23.6], [-8.4, 22.7], [-20.8, 13.6], [-19.3, 11.7], [-13.7, 9.5], [-8.9, 9.2], [-11, 3.8], [-16.8, 5.8], [-23.1, -10.8], [-39.6, -10], [-39.8, -27.1], [-34.2, -38.5], [-30.4, -36], [-25.2, -34.5], [-25.1, -32.4], [-9.2, -32.1]]

function temple(S, K, terrain, obs, road) {
  const cx = -1769, cz = -226, top = 517.6, P = TERRACE.map(([x, z]) => [cx + x, cz + z]), n = P.length, o = {}
  // la explanada: muro de piedra parda con zócalo, cornisa y antepecho
  let area = 0; P.forEach((a, i) => { const b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1] }); const Q = area > 0 ? P.slice().reverse() : P
  S.prism(Q, 494, top, BROWN, [0.5, 0.47, 0.41])
  for (let i = 0; i < n; i++) {
    const a = Q[i], b = Q[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]), yaw = atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, g = min(terrain.height(a[0], a[1]), terrain.height(b[0], b[1])); if (l < 0.5) continue
    K.at(mx, 0, mz, yaw); K.bx(0, top + 0.5, 0, 0.35, 1, l, TRIM, 0.9); K.bx(0, top + 1.05, 0, 0.55, 0.14, l + 0.3, TRIM, 0.85); if (top - g > 4) K.bx(0, top - 0.6, 0, 0.7, 0.4, l + 0.2, TRIM, 0.9)
    road.project(mx, mz, o); if (o.d < 70) obs.seg(a[0], a[1], b[0], b[1], g - 2, top, { mu: 0.55, kind: 'wall', soft: 2 })
    // ventanas de la residencia, que es el cuerpo que da a la carretera
    const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, sx = K.pt(1, 0, 0); void sx; if (mx < cx - 16 && top - g > 5) for (let u = -l / 2 + 1.6; u < l / 2 - 1; u += 3.1) for (let y = top - 3; y > g + 1.6; y -= 3.4) for (const s of [1, -1]) { K.bx(s * 0.02, y, u, 0.12, 1.7, 1.05, GLASS, 0.2, 0.1); K.bx(s * 0.06, y - 0.95, u, 0.3, 0.14, 1.35, TRIM, 0.9) } void nx; void nz
  }
  // a partir de aquí, en el sistema de la iglesia: x a la derecha, z hacia la fachada
  const C = [-1769.5, -233], yaw = 0.349, c = cos(yaw), s = sin(yaw), W = (x, z) => [C[0] + x * c + z * s, C[1] - x * s + z * c], R4 = (l) => l.map(([x, z]) => W(x, z)), box = (x0, x1, z0, z1, y0, y1, col, cap = col) => S.prism(R4([[x0, z1], [x0, z0], [x1, z0], [x1, z1]].reverse()), top + y0, top + y1, col, cap)
  const at = () => K.at(C[0], top, C[1], yaw), oct = (x, z, r) => ngon(...W(x, z), r, 8, -yaw + PI / 8)
  at(); box(-11, 11, -11, 11, -1, 17, PALE, SLATE)
  // cuerpo de cruz con hastiales, rosetones, portada y contrafuertes
  for (let q = 0; q < 4; q++) {
    const t = (q * PI) / 2, f = (x, z) => [x * cos(t) + z * sin(t), -x * sin(t) + z * cos(t)], F = (x, z) => W(...f(x, z)), L = (x, y, z) => { const [a, b] = f(x, z); return [a, y, b] }
    S.wall(F(-5, 13.6), F(5, 13.6), top - 1, top + 15, PALE); S.wall(F(5, 13.6), F(5, 10), top - 1, top + 15, PALE); S.wall(F(-5, 10), F(-5, 13.6), top - 1, top + 15, PALE)
    const A = F(-5, 13.6), B = F(5, 13.6), D = F(0, 13.6), E = F(0, 0), G = F(-5, 0), H = F(5, 0), y0 = top + 15, y1 = top + 21.5
    S.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [D[0], y1, D[1]], [D[0], y1, D[1]], PALE, [0, 0, 2, 0, 1, 1.3, 1, 1.3])
    at(); K.face(L(5.3, 14.9, 13.9), L(5.3, 14.9, 0), L(0, 21.8, 0), L(0, 21.8, 13.9), SLATE, 0.7); K.face(L(-5.3, 14.9, 0), L(-5.3, 14.9, 13.9), L(0, 21.8, 13.9), L(0, 21.8, 0), SLATE, 0.7); void E; void G; void H
    const bar = (x, y, z, w, h, d, col, r = 0.85, rz = 0) => { const [a, b] = f(x, z); K.bx(a, y, b, w, h, d, col, r, 0, t, 0, rz) }
    for (const e of [-1, 1]) bar(e * 2.7, 18.35, 13.75, 0.5, 8.6, 0.6, TRIM, 0.85, e * 0.69); bar(0, 23, 13.7, 0.4, 2.4, 0.4, TRIM); bar(0, 23.4, 13.7, 1.4, 0.35, 0.35, TRIM)
    // rosetón y ventanales
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; bar(cos(a) * 1.25, 12.2 + sin(a) * 1.25, 13.66, 0.62, 1.7, 0.12, i % 2 ? [0.05, 0.08, 0.2] : [0.2, 0.04, 0.05], 0.25, a + PI / 2); bar(cos(a) * 2.45, 12.2 + sin(a) * 2.45, 13.72, 1.35, 0.3, 0.3, TRIM, 0.85, a + PI / 2) } bar(0, 12.2, 13.7, 0.9, 0.9, 0.25, TRIM)
    if (q) for (const x of [-2.6, 0, 2.6]) lancet(bar, x, 1.6, 13.64, 1.2, 5.6); else { for (let i = 0; i < 3; i++) lancet(bar, 0, 0, 13.66 + i * 0.12, 5.2 - i * 0.9, 7.4 - i * 0.8, i === 2 ? [0.12, 0.07, 0.035] : i ? PALE : TRIM); for (let i = 0; i < 7; i++) bar(0, -0.08 - i * 0.17, 15.2 + i * 0.42, 9 + i * 0.8, 0.17, 3.6, TRIM) }
    for (const e of [-1, 1]) { for (const x of [6.9]) lancet(bar, e * x, 3, 11.05, 1.3, 8); bar(e * 5.4, 6.5, 13.4, 1.1, 15, 1.6, TRIM); spike(K, ...L(e * 5.4, 14, 13.4), 0.75, 3.4, TRIM); bar(e * 8.6, 5.5, 11.6, 0.9, 12, 1.4, PALE) } bar(0, 17.2, 11.05, 22.2, 0.5, 0.5, TRIM)
  }
  // cuatro torres con chapitel y apóstol
  for (const [x, z] of [[-11, -11], [11, -11], [11, 11], [-11, 11]]) {
    box(x - 2.7, x + 2.7, z - 2.7, z + 2.7, -1, 23, PALE); at(); for (const y of [8, 15, 23]) K.bx(x, y, z, 5.9, 0.45, 5.9, TRIM, 0.9)
    for (let q = 0; q < 4; q++) { const t = (q * PI) / 2, bar = (u, y, w, a, h, d, col, r, rz = 0) => K.bx(x + u * cos(t) + w * sin(t), y, z - u * sin(t) + w * cos(t), a, h, d, col, r, 0, t, 0, rz); for (const u of [-1.05, 1.05]) { lancet(bar, u, 16.2, 2.72, 1.1, 5.4); lancet(bar, u, 9.4, 2.72, 0.8, 4) } }
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) spike(K, x + a * 2.45, 23.2, z + b * 2.45, 0.5, 3.6, TRIM)
    S.prism(oct(x, z, 2.5), top + 23, top + 25.5, PALE, null); S.prism(oct(x, z, 2.6), top + 25.5, top + 34, PALE, null, oct(x, z, 0.35)); at(); figure(K, x, 34, z, 2.3, TRIM)
  }
  // cimborrio octogonal en dos cuerpos, pedestal e imagen de bronce
  S.prism(oct(0, 0, 6.2), top + 17, top + 35, PALE, SLATE); S.prism(oct(0, 0, 4.1), top + 35, top + 44.5, PALE, SLATE); S.prism(oct(0, 0, 4.2), top + 44.5, top + 49.5, TRIM, TRIM, oct(0, 0, 1.5)); at()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI, bar = (r) => (u, y, w, wd, h, d, col, ro, rz = 0) => K.bx(u * cos(a) + (w + r) * sin(a), y, -u * sin(a) + (w + r) * cos(a), wd, h, d, col, ro, 0, a, 0, rz), b1 = bar(5.73), b2 = bar(3.79)
    for (const u of [-1.05, 1.05]) lancet(b1, u, 22.5, 0.02, 1.25, 9.6); lancet(b2, 0, 37, 0.02, 1.5, 6.2); for (const y of [21, 35]) b1(0, y, 0.1, 4.9, 0.55, 0.5, TRIM, 0.9); b2(0, 44.4, 0.1, 3.4, 0.5, 0.5, TRIM, 0.9)
    const v = a + PI / 8; spike(K, sin(v) * 6.1, 35.2, cos(v) * 6.1, 0.6, 5, TRIM); spike(K, sin(v) * 4, 44.6, cos(v) * 4, 0.42, 3.2, TRIM)
  }
  K.bx(0, 50, 0, 2.3, 1.2, 2.3, TRIM, 0.9); figure(K, 0, 50.6, 0, 7.4, BRONZE, true)
  // portada de la cripta y las dos escalinatas que suben a la explanada
  const [px, pz] = W(-1, 34), g = terrain.height(px + 0.35 * 6, pz + 0.94 * 6), h = top - g; K.at(px, g, pz, yaw); const bar = (x, y, z, w, hh, d, col, r = 0.85, rz = 0) => K.bx(x, y, z, w, hh, d, col, r, 0, 0, 0, rz)
  bar(0, h / 2 - 0.5, 0.4, 15.5, h + 1, 2.6, BROWN, 0.95); bar(0, h + 0.7, 0.5, 16.4, 0.7, 3.2, TRIM); for (const x of [-4.7, 0, 4.7]) { lancet(bar, x, 0, 1.72, 3.7, 8.2, TRIM); lancet(bar, x, 0, 1.86, 2.9, 7.3, x ? [0.09, 0.13, 0.26] : [0.42, 0.3, 0.09]); bar(x, 1.9, 1.98, 2.5, 3.8, 0.2, [0.1, 0.055, 0.03], 0.6) }
  // bajan de frente a la plaza: hacia los lados se comerían la carretera, que pasa a 4 m
  const run = 8.2, tilt = atan2(h, run), Q2 = (x, z) => W(x - 1, z + 34), rail = (x0, z0, x1, z1, y) => obs.seg(...Q2(x0, z0), ...Q2(x1, z1), g - 3, g + y, { mu: 0.55, kind: 'wall', soft: 2 })
  for (const e of [-1, 1]) {
    for (let i = 0; i < 22; i++) { const f = i / 21; bar(e * 9.6, (h * f) / 2 - 4, 1.6 + (1 - f) * run, 4.2, h * f + 8.3, 0.47, i % 2 ? TRIM : [0.5, 0.48, 0.42], 0.9) }
    for (const w of [-2.1, 2.1]) { K.bx(e * 9.6 + w, h / 2 + 0.55, 1.6 + run / 2, 0.32, 1, hypot(run, h), TRIM, 0.9, 0, 0, tilt); K.bx(e * 9.6 + w, 0.5, 1.8 + run, 0.5, 1.9, 0.5, TRIM, 0.9); rail(e * 9.6 + w * 1.08, 1.6, e * 9.6 + w * 1.08, 2 + run, h) } rail(e * 9.6 - 2.3, 2 + run, e * 9.6 + 2.3, 2 + run, 1.4)
  }
  void s
}
// ventana ojival: hueco, dos piezas inclinadas en punta y parteluz
function lancet(bar, x, y, z, w, h, col = GLASS) { const r = col === GLASS ? 0.18 : 0.8, k = w * 0.52; bar(x, y + (h - k) / 2, z, w, h - k, 0.16, col, r); for (const e of [-1, 1]) bar(x + e * w * 0.21, y + h - k + 0.02, z, w * 0.62, w * 0.62, 0.15, col, r, e * 0.62); if (col === GLASS && w > 1.15) bar(x, y + h * 0.42, z + 0.06, 0.14, h * 0.84, 0.16, TRIM) }
// pináculo: dado y aguja
function spike(K, x, y, z, r, h, col) { K.bx(x, y + h * 0.16, z, r * 1.5, h * 0.36, r * 1.5, col, 0.9); K.rod([x, y + h * 0.33, z], [x, y + h, z], r, col, 0.9, 0, 4, 0.04) }
// figura con túnica; `open`: brazos abiertos en cruz, algo alzados
function figure(K, x, y, z, h, col, open) {
  const k = h / 7.4, m = col === BRONZE ? 0.65 : 0, r = m ? 0.42 : 0.9, L = [[0, 1.15], [0.35, 1.1], [2.2, 0.82], [4, 0.78], [5.3, 0.86], [5.95, 0.6], [6.25, 0.26]]; for (let i = 1; i < L.length; i++) K.rod([x, y + L[i - 1][0] * k, z], [x, y + L[i][0] * k, z], L[i - 1][1] * k, col, r, m, 9, L[i][1] * k)
  K.rod([x, y + 6.25 * k, z], [x, y + 6.8 * k, z], 0.3 * k, col, r, m, 8, 0.4 * k); K.rod([x, y + 6.8 * k, z], [x, y + 7.4 * k, z], 0.4 * k, col, r, m, 8, 0.12 * k)
  if (open) for (const e of [-1, 1]) { K.rod([x + e * 0.6 * k, y + 5.55 * k, z], [x + e * 1.9 * k, y + 5.5 * k, z + 0.35 * k], 0.5 * k, col, r, m, 7, 0.4 * k); K.rod([x + e * 1.9 * k, y + 5.5 * k, z + 0.35 * k], [x + e * 3 * k, y + 5.95 * k, z + 0.7 * k], 0.38 * k, col, r, m, 7, 0.16 * k); K.face([x + e * 0.6 * k, y + 5.4 * k, z], [x + e * 2.6 * k, y + 5.7 * k, z + 0.55 * k], [x + e * 1.9 * k, y + 4.3 * k, z + 0.3 * k], [x + e * 0.75 * k, y + 3.4 * k, z], col, r, m) }
}

// Torre de les Aigües de Dosrius: terraza circular, fuste blanco, mirador y cúpula metálica
function waterTower(K, S, terrain, obs) {
  const x = -1733.5, z = -312, g = terrain.height(x, z), C = [0.8, 0.76, 0.66]; S.prism(ngon(x, z, 11.5, 28), g - 6, g + 9.6, [0.7, 0.55, 0.4], [0.72, 0.56, 0.44]); K.at(x, g, z)
  for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * PI; K.bx(sin(a) * 11.3, 10.1, cos(a) * 11.3, 2.6, 1, 0.3, WHITE, 0.9, 0, a); if (i % 2) K.bx(sin(a) * 11.45, 5.4, cos(a) * 11.45, 1.2, 4.6, 0.25, GLASS, 0.3, 0, a) }
  const L = [[9.6, 4.6], [12, 4.1], [38, 3.5], [40, 4.7], [40.6, 5.1], [41, 5.1]]; for (let i = 1; i < L.length; i++) K.rod([0, L[i - 1][0], 0], [0, L[i][0], 0], L[i - 1][1], i < 3 ? C : WHITE, 0.85, 0, 20, L[i][1]); K.disc([0, 41, 0], 'y', 5.1, WHITE, 0.9, 0, 20)
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; for (const y of [15, 20, 25, 30, 35]) K.bx(sin(a) * (4 - (y - 12) * 0.023), y, cos(a) * (4 - (y - 12) * 0.023), 0.75, 1.9, 0.2, GLASS, 0.25, 0, a); K.bx(sin(a) * 3.3, 43, cos(a) * 3.3, 0.5, 4, 0.5, WHITE, 0.9, 0, a); K.bx(sin(a + 0.39) * 3, 43, cos(a + 0.39) * 3, 1.9, 3.6, 0.1, GLASS, 0.15, 0.2, a + 0.39) }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; K.bx(sin(a) * 5, 41.6, cos(a) * 5, 1.55, 0.09, 0.09, WHITE, 0.6, 0, a); K.bx(sin(a) * 5, 41.3, cos(a) * 5, 0.08, 0.7, 0.08, WHITE, 0.6, 0, a) }
  const D = [[45, 4], [45.4, 4], [47.2, 3.4], [48.7, 2.2], [49.5, 1], [50.6, 0.9], [51.2, 0.5], [53, 0.06]]; for (let i = 1; i < D.length; i++) K.rod([0, D[i - 1][0], 0], [0, D[i][0], 0], D[i - 1][1], [0.6, 0.63, 0.66], 0.35, 0.75, 16, D[i][1])
  obs.circle(x, z, 11.6, g + 10, { kind: 'pole', soft: 2 })
}

// Montaña rusa: puntos seguidos sobre la ortofoto (x, z) con la altura de la vía sobre el suelo
const COASTER = [[-1665.9, -293.6, 3], [-1665.2, -302.5, 5], [-1669, -322, 14], [-1672.6, -340, 23], [-1674.2, -350, 27], [-1676.5, -353, 27.5], [-1685, -349, 20], [-1697, -344, 9], [-1707, -339.6, 5], [-1710, -334, 6], [-1707.8, -327, 10], [-1698.6, -315, 14], [-1689, -302.6, 9], [-1683, -296, 6], [-1682.6, -285, 6], [-1683.4, -272, 9], [-1676, -262.4, 12], [-1666.4, -270, 11], [-1672.4, -280, 8], [-1677.2, -292, 7], [-1678.6, -304, 8], [-1677, -322, 12], [-1674.6, -333, 12], [-1666.6, -338, 10], [-1659.4, -334, 8], [-1657.2, -327, 7], [-1661.6, -318.6, 8], [-1668.5, -316.6, 10], [-1672.4, -330, 13], [-1670.6, -350.6, 15], [-1665, -361, 12], [-1660.6, -371.6, 9], [-1665, -380.6, 8], [-1672, -385.8, 9], [-1681, -385.6, 9], [-1686.8, -380.4, 8], [-1689, -369.8, 7], [-1683.6, -361.8, 6], [-1676.4, -353.8, 5], [-1671.4, -338, 5], [-1668.2, -322, 4]]
function coaster(K, terrain) {
  const V3 = (x, y, z) => new T.Vector3(x, y, z), curve = new T.CatmullRomCurve3(COASTER.map(([x, z, h]) => V3(x, terrain.height(x, z) + h, z)), true, 'centripetal'), L = curve.getLength(), n = Math.round(L / 2.2); K.at(0, 0, 0)
  let a = null; for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt((i % n) / n), t = curve.getTangentAt((i % n) / n), q = curve.getTangentAt(((i + 1) % n) / n), side = V3(-t.z, 0, t.x).normalize(), turn = (t.x * q.z - t.z * q.x) * 6, bank = max(-0.9, min(0.9, turn)), up = V3(0, 1, 0).multiplyScalar(cos(bank)).addScaledVector(side, sin(bank)), r = side.clone().multiplyScalar(cos(bank)).add(V3(0, -sin(bank), 0)), b = { l: p.clone().addScaledVector(r, -0.55), r: p.clone().addScaledVector(r, 0.55), m: p.clone().addScaledVector(up, -0.65), p }
    if (a) { K.rod(a.l.toArray(), b.l.toArray(), 0.1, RED, 0.45, 0.2, 5); K.rod(a.r.toArray(), b.r.toArray(), 0.1, RED, 0.45, 0.2, 5); K.rod(a.m.toArray(), b.m.toArray(), 0.2, RED, 0.45, 0.2, 5) } K.rod(b.l.toArray(), b.m.toArray(), 0.06, RED, 0.5, 0.2, 3); K.rod(b.r.toArray(), b.m.toArray(), 0.06, RED, 0.5, 0.2, 3)
    const g = terrain.height(p.x, p.z); if (i % 5 === 0 && i < n) { const h = p.y - 0.8 - g; if (h > 1.5) { K.rod([p.x, g - 0.5, p.z], [p.x, p.y - 0.8, p.z], 0.2, RED, 0.5, 0.2, 6); if (h > 13) for (const e of [-1, 1]) K.rod([p.x + side.x * e * h * 0.22, g - 0.5, p.z + side.z * e * h * 0.22], [p.x, p.y - 1.5, p.z], 0.15, RED, 0.5, 0.2, 5) } } a = b
  }
  // el tren, en mitad de la subida
  return { curve, L }
}
function wheel(scene, terrain) {
  // Giradabo: noria de colores que gira despacio
  const x = -1696, z = -151, y = terrain.height(x, z), yaw = 1.22, K = new Kit(), R = 9.3, hub = 11.6, base = new Kit(), cab = [0xd3222a, 0xf07c1b, 0xf6c915, 0x55a630, 0x1d8fd1, 0x3b4cb0, 0x8a3a9d, 0xe85a9b].map(hex), g = new T.Group(); g.position.set(x, y + hub, z); g.rotation.y = yaw
  for (const w of [-0.9, 0.9]) for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, b = ((i + 1) / 24) * 2 * PI; K.rod([cos(a) * R, sin(a) * R, w], [cos(b) * R, sin(b) * R, w], 0.11, WHITE, 0.4, 0.3, 5); if (i % 3 === 0) K.rod([0, 0, w * 0.5], [cos(a) * R, sin(a) * R, w], 0.08, WHITE, 0.4, 0.3, 4); if (i % 3 === 0) K.rod([cos(a) * R, sin(a) * R, -0.9], [cos(a) * R, sin(a) * R, 0.9], 0.07, WHITE, 0.4, 0.3, 4) } K.rod([0, 0, -1.6], [0, 0, 1.6], 0.5, STEEL, 0.4, 0.6, 10)
  const rim = K.done(g), k = new Kit(); k.bx(0, -1.15, 0, 1.3, 0.75, 1.4, [1, 1, 1], 0.4); k.bx(0, -0.05, 0, 1.5, 0.14, 1.6, [1, 1, 1], 0.4); for (const u of [-0.58, 0.58]) for (const w of [-0.62, 0.62]) k.bx(u, -0.45, w, 0.07, 0.8, 0.07, [1, 1, 1], 0.5); const one = k.done(), cabs = new T.InstancedMesh(one.geometry, one.material, 16), M = new T.Matrix4(), hue = new T.Color(); cabs.castShadow = true; cabs.frustumCulled = false; for (let i = 0; i < 16; i++) cabs.setColorAt(i, hue.setRGB(...cab[i % 8])); g.add(cabs); rim.matrixAutoUpdate = true
  base.at(x, y, z, yaw); for (const w of [-1.9, 1.9]) for (const u of [-5.2, 5.2]) base.rod([u, 0, w * 1.5], [0, hub, w * 0.75], 0.24, WHITE, 0.45, 0.3, 7); base.bx(0, 0.25, 0, 12, 0.5, 7, [0.55, 0.52, 0.5], 0.9); base.done(scene); scene.add(g)
  // carrusel de techo rayado
  const C = new Kit(), q = -1688.4, w = -185.7, h = terrain.height(q, w); C.at(q, h, w); C.rod([0, 0, 0], [0, 0.5, 0], 5.6, [0.5, 0.42, 0.36], 0.8, 0, 20); C.disc([0, 0.5, 0], 'y', 5.6, [0.6, 0.5, 0.42], 0.8, 0, 20); for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, b = ((i + 1) / 16) * 2 * PI, P = (t, r, y) => [cos(t) * r, y, sin(t) * r], c = i % 2 ? [0.1, 0.26, 0.5] : [0.85, 0.8, 0.6]; C.face(P(b, 5.9, 4), P(a, 5.9, 4), P(a, 0.2, 6.3), P(b, 0.2, 6.3), c, 0.7); C.face(P(a, 5.9, 3.4), P(b, 5.9, 3.4), P(b, 5.9, 4), P(a, 5.9, 4), i % 2 ? [0.85, 0.8, 0.6] : [0.7, 0.1, 0.08], 0.7); C.rod(P(a, 5.2, 0.5), P(a, 5.2, 3.9), 0.06, [0.8, 0.62, 0.2], 0.3, 0.8, 5); if (i % 2) C.bx(cos(a) * 4, 1.5, sin(a) * 4, 0.35, 0.7, 1.3, i % 4 === 1 ? WHITE : [0.45, 0.25, 0.12], 0.6, 0, -a) } C.rod([0, 0.5, 0], [0, 6, 0], 0.8, [0.8, 0.65, 0.3], 0.4, 0.5, 10); C.done(scene)
  let t = 0; const turn = () => { rim.rotation.z = t; for (let i = 0; i < 16; i++) { const a = t + (i / 16) * 2 * PI; cabs.setMatrixAt(i, M.makeTranslation(cos(a) * R, sin(a) * R, 0)) } cabs.instanceMatrix.needsUpdate = true }; turn(); return { tick(dt, cam) { g.visible = hypot(cam.x - x, cam.z - z) < 1500; if (g.visible) { t = (t + dt * 0.12) % (2 * PI); turn() } } }
}

// Torre de Collserola: fuste de hormigón, trece plataformas triangulares de lados curvos, mástil y vientos
function collserola(scene, K, terrain) {
  const x = (2.11432 - 2.14) * 83563, z = (41.42 - 41.41737) * 111063, g = terrain.raw(x, z), r = rng(29), CON = [0.62, 0.62, 0.6]; K.at(x, g, z)
  K.rod([0, -4, 0], [0, 205, 0], 2.25, CON, 0.85, 0, 18); K.rod([0, 205, 0], [0, 250, 0], 1.35, STEEL, 0.4, 0.5, 12, 0.8); K.rod([0, 250, 0], [0, 288, 0], 0.5, STEEL, 0.4, 0.5, 8, 0.22); for (let y = 208; y < 286; y += 6) K.rod([0, y, 0], [0, y + 0.4, 0], y < 250 ? 1.7 : 0.75, STEEL, 0.4, 0.5, 10)
  // planta: triángulo de lados abombados
  const side = (R, k) => { const l = []; for (let q = 0; q < 3; q++) { const a = (q / 3) * 2 * PI + 0.5, b = a + (2 * PI) / 3, A = [cos(a) * R, sin(a) * R], B = [cos(b) * R, sin(b) * R], M = [cos((a + b) / 2), sin((a + b) / 2)]; for (let i = 0; i < 6; i++) { const f = i / 6, w = 4 * f * (1 - f) * R * k; l.push([A[0] + (B[0] - A[0]) * f + M[0] * w, A[1] + (B[1] - A[1]) * f + M[1] * w]) } } return l }
  for (let i = 0; i < 13; i++) {
    const y = 84 + i * 5.3, R = i === 12 ? 9 : 12.6, P = side(R, 0.24), I = side(R * 0.62, 0.24), n = P.length, glass = i === 9; for (let j = 0; j < n; j++) { const a = P[j], b = P[(j + 1) % n], c = I[j], d = I[(j + 1) % n], f = (p, h, q, e, col, ro, m = 0) => K.face([p[0], h, p[1]], [q[0], h, q[1]], [q[0], e, q[1]], [p[0], e, p[1]], col, ro, m); f(a, y, b, y + 0.45, STEEL, 0.45, 0.4); f(a, y + 1.4, b, y + 1.5, STEEL, 0.45, 0.4); if (i < 12) f(c, y + 0.4, d, y + 5.3, glass ? [0.06, 0.09, 0.12] : [0.4, 0.42, 0.43], glass ? 0.12 : 0.6, glass ? 0.3 : 0.2); K.face([a[0], y + 0.45, a[1]], [b[0], y + 0.45, b[1]], [d[0], y + 0.45, d[1]], [c[0], y + 0.45, c[1]], STEEL, 0.6, 0.3); K.face([b[0], y, b[1]], [a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0.45, 0.47, 0.48], 0.7, 0.2); if (j % 3 === 0) K.rod([a[0], y, a[1]], [a[0], y + 5.3, a[1]], 0.09, STEEL, 0.45, 0.5, 4)
      // tambores de radioenlace
      if (!glass && i < 11 && r() < 0.24) { const q = (a[0] + b[0]) / 2, w = (a[1] + b[1]) / 2, l = hypot(q, w), s = 0.7 + r() * 0.9; K.rod([q * (1 - 1.6 / l), y + 2.4, w * (1 - 1.6 / l)], [q * (1 + 0.5 / l), y + 2.4, w * (1 + 0.5 / l)], s, WHITE, 0.6, 0, 12); K.rod([q * (1 + 0.5 / l), y + 2.4, w * (1 + 0.5 / l)], [q * (1 + 0.55 / l), y + 2.4, w * (1 + 0.55 / l)], s, [0.7, 0.72, 0.73], 0.6, 0, 12, 0.01) } }
  }
  // vientos: los dos pares de cada lado bajan al mismo macizo de hormigón, a 95 m; más lejos caerían sobre la carretera
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * PI) / 3 + 0.5, c = cos(a), n = sin(a), d = 95, y = terrain.raw(x + c * d, z + n * d) - g; K.bx(c * d, y + 0.5, n * d, 3.4, 2.6, 5.2, CON, 0.9, 0, -a)
    for (const [h, f] of [[84, 0.9], [153, 1.8]]) for (const s of [-f, f]) K.rod([c * 11.5 - n * s, h, n * 11.5 + c * s], [c * d - n * s, y + 1, n * d + c * s], 0.13, [0.5, 0.52, 0.54], 0.5, 0.5, 5)
  }
}

export function tibidabo(scene, terrain, tex, obs, road) {
  const stone = new T.MeshStandardMaterial({ map: tex.rock, normalMap: tex.rockN, normalScale: new T.Vector2(0.5, 0.5), vertexColors: true, roughness: 0.95, side: T.DoubleSide, envMapIntensity: 0.6 }), S = new Stone(), K = new Kit(), D = new Kit(), far = (m, d = 9000) => { m.userData.far = d; m.userData.whole = true; return m }
  // de la textura de roca solo interesa el relieve: el tono lo pone cada cuerpo
  stone.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=mix(vec3(1.),texture2D(map,vMapUv).rgb/textureLod(map,vec2(.5),12.).rgb,.6);') }; stone.customProgramCacheKey = () => 'sillar'
  temple(S, K, terrain, obs, road); waterTower(K, S, terrain, obs); far(S.mesh(stone, scene)); far(K.done(scene)); collserola(scene, D, terrain); far(D.done(scene)); const R = new Kit(); coaster(R, terrain); far(R.done(scene), 1400); return wheel(scene, terrain)
}
