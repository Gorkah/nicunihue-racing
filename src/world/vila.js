// Vila Universitària: patio alto con el Frankfurt, El Cau y el súper, la escalera por la que se puede subir en coche y la plaza baja.
// Medidas en metros desde 41.502 N, 2.108 E. Las cotas salen de data/uab/nivells.json (tools/uab_missions.py).
import * as T from '../../lib/three.module.js'
import { Kit, Geo, hex, rng, farola, alumbra, CALIDA } from './util.js'
import { sign, suelo, bola } from './civica.js'
import { loosePost, markPart } from './breakables.js'

const X = -2208, Z = -2336
const CONC = hex(0xb9b4a9), GREY = hex(0x8c887e), PALE = hex(0xd8d2c4), WHITE = hex(0xefeee9), BLACK = hex(0x151718), STEEL = hex(0x8d9498), TEAL = hex(0x1f7f86), RUST = hex(0x9a5c46), GREEN = hex(0x3c5f33), WOOD = hex(0x8a6742), YELLOW = hex(0xe8c22b)
const mul = (c, k) => c.map((v) => v * k)

// Adelfa: ramas en planchas con recorte, dos texturas, y flores sueltas en lo alto
function mata(cards, k, x, y, z, r, h, rand, flor) {
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + rand(), d = Math.sqrt(rand()) * r * 0.75, g = cards[i % 3 ? 0 : 1], w = (0.55 + rand() * 0.5) * (i % 3 ? 1.25 : 1), t = h * (0.75 + rand() * 0.45), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, q = a * 1.7, lx = Math.cos(a) * 0.22, lz = Math.sin(a) * 0.22, X_ = Math.cos(q) * w * 0.5, Z_ = Math.sin(q) * w * 0.5, c = 0.55 + rand() * 0.5
    g.quad([cx - X_, y - 0.05, cz - Z_], [cx + X_, y - 0.05, cz + Z_], [cx + X_ + lx, y + t, cz + Z_ + lz], [cx - X_ + lx, y + t, cz - Z_ + lz], [c, c * 1.12, c * 0.8], undefined, [lx, 0.95, lz])
    if (flor && i % 2) for (let j = 0; j < 4; j++) { k.at(cx + lx + (rand() - 0.5) * 0.35, y + t * (0.72 + rand() * 0.25), cz + lz + (rand() - 0.5) * 0.35, rand() * 6, rand() * 3); k.bx(0, 0, 0, 0.055, 0.02, 0.055, flor, 0.8) }
  }
}
export function vila(scene, niv, terrain, obs, people, brotes) {
  const V = niv.vila, A = V.alto, B = V.baix, k = new Kit(), glow = new Kit(), loose = new Kit(), paint = new Geo(), leaf = new Kit(), cards = [new Geo(), new Geo()], r = rng(613), H = (x, z) => terrain.height(X + x, Z + z)
  const at = (x, y, z, yaw = 0) => k.at(X + x, y, Z + z, yaw), box = (x, y, z, w, h, d, c, ro = 0.85) => { at(x, y, z); k.bx(0, 0, 0, w, h, d, c, ro) }
  const wall = (x0, z0, x1, z1, y0, y1, o = {}) => obs.seg(X + x0, Z + z0, X + x1, Z + z1, y0, y1, { kind: 'wall', pad: 0.12, soft: 1.6, ...o })
  const ring = (x0, z0, x1, z1, y0, y1) => { wall(x0, z0, x1, z0, y0, y1); wall(x1, z0, x1, z1, y0, y1); wall(x1, z1, x0, z1, y0, y1); wall(x0, z1, x0, z0, y0, y1) }
  const P = (x, z, e = 0.03) => [X + x, H(x, z) + e, Z + z]
  // jardinera de hormigón con matas; `y`: suelo al que se apoya, `h`: altura
  const jardinera = (x0, z0, x1, z1, y, h, deep = 0, flor = true) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; box(cx, y + (h - deep) / 2, cz, w, h + deep, d, CONC); box(cx, y + h + 0.02, cz, w - 0.3, 0.05, d - 0.3, hex(0x4a3a2a)); ring(x0, z0, x1, z1, y - deep - 0.3, y + h)
    const L = Math.max(w, d), n = Math.max(1, Math.round(L / 1.15)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n - 0.5; mata(cards, leaf, X + cx + (w > d ? f * w : 0), y + h, Z + cz + (w > d ? 0 : f * d), 0.52 + r() * 0.14, 0.7 + r() * 0.6, r, flor && r() < 0.65 ? [hex(0xd2587f), hex(0xe9d9dc), hex(0xb93a5a)][(r() * 3) | 0] : null) }
  }
  // --- escalera: 16 peldaños de 75 cm entre muretes con baranda. El suelo físico es la rampa que pasa por la mitad de cada peldaño
  const [x0, x1, z0, z1] = V.esc, n = 16, run = (x1 - x0) / n, rise = (A - B) / n, zm = (z0 + z1) / 2, wz = z1 - z0
  for (let i = 0; i < n; i++) { const y = A - (i + 0.5) * rise, x = x0 + (i + 0.5) * run; box(x, (i ? y : A + 0.004) - 0.35, zm, run + 0.02, 0.7, wz, mul(CONC, i % 2 ? 0.98 : 0.93)); box(x + run / 2 - 0.03, y + 0.003, zm, 0.06, 0.012, wz, mul(GREY, 0.62)) }
  terrain.steps = [X + x0, X + x1, Z + z0, Z + z1, run, V.hondo]
  for (const [z, s] of [[z0 - 0.2, -1], [z1 + 0.2, 1]]) {
    const L = Math.hypot(x1 - x0, A - B), a = Math.atan2(A - B, x1 - x0); at((x0 + x1) / 2, (A + B) / 2 + 0.02, z); k.bx(0, 0, 0, L + 0.1, 1.0, 0.34, PALE, 0.9, 0, 0, 0, -a); box(x1 + 0.35, B + 0.26, z, 0.8, 0.9, 0.4, PALE); box(x0 - 0.4, A + 0.26, z, 0.9, 0.9, 0.4, PALE)
    at(0, 0, 0); for (const h of [0.72, 1.02]) k.rod([x0 - 0.5, A + 0.3 + h - 0.1, z], [x0, A + 0.3 + h - 0.1, z], 0.025, STEEL, 0.4, 0.7), k.rod([x0, A + 0.2 + h, z], [x1, B + 0.2 + h, z], 0.025, STEEL, 0.4, 0.7); for (let i = 0; i <= 6; i++) { const f = i / 6, x = x0 + (x1 - x0) * f, y = A + (B - A) * f; k.rod([x, y + 0.3, z], [x, y + 1.22, z], 0.022, STEEL, 0.4, 0.7) }
    for (let i = 0; i < 4; i++) { const a0 = x0 + i * 3, y = A + (B - A) * ((i + 1) / 4); wall(a0, z, a0 + 3, z, y - 0.8, y + 1.7) } void s
  }
  // --- muro de contención entre el patio y la plaza baja, con jardinera corrida
  jardinera(-698.4, 274.7, -695.6, 297.5, A, 0.42, A - B + 0.6); jardinera(-698.4, 262.4, -695.6, 267.4, A, 0.42, A - B + 0.6)
  for (let z = 276; z < 297; z += 3) box(-695.56, (A + B) / 2 - 0.1, z, 0.03, A - B - 0.2, 0.05, GREY); for (let z = 275.5; z < 297.4; z += 2.4) { at(-695.75, A + 0.42, z); k.rod([0, 0, 0], [0, 0.65, 0], 0.022, STEEL, 0.4, 0.7) } at(-695.75, A + 1.05, 286.4); k.rod([0, 0, -11.1], [0, 0, 11.1], 0.028, STEEL, 0.4, 0.7)
  // --- pavimento del patio: losa clara con franjas de ladrillo en diagonal
  for (let x = -822; x < -702; x += 6) suelo(paint, P(x, 275), P(x + 0.7, 275), P(x + 6.2, 268.3), P(x + 5.5, 268.3), RUST); for (let x = -750; x < -702; x += 6) suelo(paint, P(x + 5.5, 268.3), P(x + 6.2, 268.3), P(x + 11.2, 262), P(x + 10.5, 262), RUST)
  for (const z of [275.1, 268.15]) for (let x = -822; x < -700; x += 4) suelo(paint, P(x, z), P(x + 4, z), P(x + 4, z + 0.3), P(x, z + 0.3), mul(RUST, 0.9))
  // plaza baja
  for (let x = -682; x < -632; x += 7) suelo(paint, P(x, 299.6), P(x + 0.7, 299.6), P(x + 0.7, 264), P(x, 264), mul(RUST, 0.95)); for (const z of [277.2, 297.2]) for (let x = -683; x < -631; x += 4) suelo(paint, P(x, z), P(x + 4, z), P(x + 4, z + 0.4), P(x, z + 0.4), mul(RUST, 0.95))
  // --- jardineras del borde sur del patio, con pasos entre ellas
  for (let x = -818; x < -708; x += 11.5) jardinera(x, 275.6, x + 6.4, 276.9, H(x + 3, 276.2), 0.5, 0.5)
  // --- fachadas de la planta baja
  const shop = (xa, xb, z, f) => { const m = (xa + xb) / 2, w = xb - xa; at(m, A, z); k.bx(0, 1.55, 0.05, w, 3.1, 0.1, BLACK, 0.3); return f(m, w) }
  const glass = (x, y, w, h, z, warm = 0.4) => sign(scene, k, x, y, z, w, h, 256, (g, W, Q) => { const f = g.createLinearGradient(0, 0, 0, Q); f.addColorStop(0, '#d9b57a'); f.addColorStop(0.5, '#7b5a34'); f.addColorStop(1, '#2a1d13'); g.fillStyle = f; g.fillRect(0, 0, W, Q); g.fillStyle = '#20150d'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(20 + i * 44, Q * 0.52, 9, 0, 7); g.fill(); g.fillRect(9 + i * 44, Q * 0.56, 23, Q) } g.fillStyle = 'rgba(200,220,235,.18)'; g.beginPath(); g.moveTo(W * 0.1, 0); g.lineTo(W * 0.38, 0); g.lineTo(W * 0.1, Q); g.lineTo(-W * 0.2, Q); g.fill() }, { glow: warm })
  const rotulo = (x, y, w, h, z, bg, fg, txt, font = 'Arial', q = 0.62) => sign(scene, k, x, y, z, w, h, 1024, (g, W, Q) => { g.fillStyle = bg; g.fillRect(0, 0, W, Q); g.fillStyle = fg; g.font = `bold ${Q * q}px ${font}`; g.textAlign = 'center'; g.fillText(txt, W / 2, Q * (0.5 + q * 0.36), W * 0.94) }, { glow: 0.5 })
  // Frankfurt de la Vila: cristalera, barra y la gran carpa blanca con las mesas
  shop(-721.5, -700.5, 261.45, (m, w) => { for (let i = 0; i < 7; i++) { const x = -w / 2 + 1.5 + i * 3; if (i !== 3) glass(x, 1.35, 2.7, 2.3, 0.12); else { k.bx(x, 1.15, 0.12, 1.9, 2.3, 0.06, hex(0x39220f), 0.4); glass(x, 1.3, 0.76, 1.8, 0.16, 0.6) } k.bx(x + 1.5, 1.4, 0.14, 0.14, 2.8, 0.12, WHITE) } rotulo(0, 2.92, 13, 0.72, 0.16, '#a3201b', '#fff3d6', 'FRANKFURT DE LA VILA') })
  { // carpa: cuatro crujías de lona a dos aguas
    const xa = -721, xb = -703.4, za = 262.4, zb = 267.4, y = A + 2.95, nB = 4, w = (xb - xa) / nB; k.at(0, 0, 0)
    for (let i = 0; i < nB; i++) { const a = xa + i * w, b = a + w, c = (a + b) / 2, t = 0.62, q = (x, h, z) => [X + x, y + h, Z + z]; k.face(q(a, 0, zb), q(c, t, zb), q(c, t, za), q(a, 0, za), WHITE, 0.7); k.face(q(c, t, zb), q(b, 0, zb), q(b, 0, za), q(c, t, za), mul(WHITE, 0.93), 0.7); for (const z of [za, zb]) k.face(q(a, 0, z), q(b, 0, z), q(c, t, z), q(c, t, z), WHITE, 0.7); k.face(q(a, -0.28, zb), q(b, -0.28, zb), q(b, 0, zb), q(a, 0, zb), mul(WHITE, 0.96), 0.7) }
    for (let i = 0; i <= nB; i++) for (const z of [za, zb]) { at(xa + i * w, A, z); k.bx(0, 1.48, 0, 0.09, 2.96, 0.09, WHITE, 0.4); k.bx(0, 0.06, 0, 0.4, 0.12, 0.4, GREY); if (z === zb) obs.circle(X + xa + i * w, Z + z, 0.09, A + 3, { kind: 'pole' }) }
    glow.at(X + (xa + xb) / 2, y - 0.05, Z + (za + zb) / 2); for (let i = 0; i < 6; i++) glow.bx(-7 + i * 2.8, 0, 0, 0.13, 0.13, 0.13, WHITE)
  }
  const chair = (x, y, z, yaw) => { k.at(X + x, y, Z + z, yaw); k.bx(0, 0.44, 0, 0.42, 0.03, 0.42, STEEL, 0.35, 0.7); k.bx(0, 0.7, 0.2, 0.42, 0.34, 0.025, STEEL, 0.35, 0.7); for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) k.rod([a, 0, b], [a, 0.44, b], 0.012, STEEL, 0.35, 0.7, 5) }
  const mesa = (x, z, y, busy) => {
    k.at(X + x, y, Z + z); k.rod([0, 0.72, 0], [0, 0.75, 0], 0.36, STEEL, 0.3, 0.7, 16); k.disc([0, 0.752, 0], 'y', 0.36, mul(STEEL, 1.1), 0.3, 0.7, 16); k.rod([0, 0, 0], [0, 0.72, 0], 0.03, STEEL, 0.4, 0.7); k.disc([0, 0.02, 0], 'y', 0.24, STEEL, 0.4, 0.7); k.bx(0.1, 0.8, 0.05, 0.07, 0.1, 0.07, WHITE); k.bx(-0.12, 0.83, -0.05, 0.06, 0.16, 0.06, hex(0x6b2a14), 0.2)
    const m = 2 + ((r() * 3) | 0), a0 = r() * 6; for (let i = 0; i < m; i++) { const a = a0 + (i / m) * 6.283, cx = x + Math.sin(a) * 0.72, cz = z + Math.cos(a) * 0.72; chair(cx, y, cz, a); if (r() < busy) people?.add({ x: X + cx, z: Z + cz, y: y + 0.02, yaw: a + Math.PI, sit: 1, bag: 0, pose: r() < 0.4 ? 1 : 0, keep: 1 }) }
    obs.circle(X + x, Z + z, 0.62, y + 0.8, { kind: 'pole', soft: 0.3 })
  }
  for (let i = 0; i < 8; i++) for (const z of [263.7, 266]) mesa(-719.8 + i * 2.15 + (z > 265 ? 0.6 : 0), z, A, 0.55)
  // El Rebost de la Vila: tres toldos y paneles verde azulado
  shop(-748, -723.5, 261.45, (m, w) => {
    for (let i = 0; i < 8; i++) { const x = -w / 2 + 1.55 + i * 3.06; if (i % 3 === 1) { k.bx(x, 1.4, 0.12, 2.9, 2.6, 0.05, i === 4 ? TEAL : WHITE, 0.5) } else glass(x, 1.35, 2.8, 2.4, 0.12, 0.5); k.bx(x + 1.53, 1.4, 0.13, 0.12, 2.8, 0.1, TEAL) } rotulo(0, 2.95, 15, 0.66, 0.15, '#1f7f86', '#ffffff', 'El Rebost de la Vila')
    for (const x of [-8, 0, 8]) { k.bx(x, 2.36, 0.85, 5.4, 0.05, 1.75, hex(0xd9e4e2), 0.8, 0, 0, 0.32); for (let i = -5; i < 6; i += 2) k.bx(x + i * 0.45, 2.39, 0.85, 0.45, 0.05, 1.76, TEAL, 0.8, 0, 0, 0.32); k.bx(x, 1.98, 1.68, 5.4, 0.28, 0.03, TEAL, 0.8) }
  }); for (const x of [-745, -727]) { box(x, A + 0.45, 263.2, 1.7, 0.9, 0.7, WOOD); for (let i = 0; i < 6; i++) box(x - 0.6 + (i % 3) * 0.6, A + 0.98, 263 + (i > 2 ? 0.34 : 0), 0.5, 0.18, 0.3, [hex(0xd7722b), hex(0x7da23c), hex(0xb93326)][i % 3], 0.7); ring(x - 0.85, 262.85, x + 0.85, 263.55, A - 0.3, A + 1) }
  // El Cau
  shop(-790, -774, 267.4, (m, w) => { for (let i = 0; i < 5; i++) { const x = -w / 2 + 1.7 + i * 3.15; if (i === 2) { k.bx(x, 1.15, 0.12, 1.9, 2.3, 0.06, hex(0x1b2f26), 0.4) } else glass(x, 1.4, 2.8, 2.2, 0.12, 0.45) } rotulo(0, 2.92, 8, 0.7, 0.16, '#16241d', '#f0c96a', 'EL CAU · BAR', 'Georgia') })
  for (const x of [-788, -784, -779.5, -776]) { mesa(x, 269.6, A, 0.4); at(x, A, 269.6); k.rod([0, 0, 0], [0, 2.4, 0], 0.025, WOOD, 0.7, 0); k.rod([0, 2.0, 0], [0, 2.5, 0], 1.35, hex(0x2f5d4a), 0.8, 0, 8, 0.03) }
  // --- plaza baja: pista de básquet, pérgola curva, bancos y bolas
  { const a = -676, b = -652, c = 280, d = 294, w = 0.08, L = (p, q, s, t) => suelo(paint, P(Math.min(p, s) - (p === s ? w : 0), Math.min(q, t) - (q === t ? w : 0), 0.045), P(Math.max(p, s) + (p === s ? w : 0), Math.min(q, t) - (q === t ? w : 0), 0.045), P(Math.max(p, s) + (p === s ? w : 0), Math.max(q, t) + (q === t ? w : 0), 0.045), P(Math.min(p, s) - (p === s ? w : 0), Math.max(q, t) + (q === t ? w : 0), 0.045), YELLOW), m = (c + d) / 2
    suelo(paint, P(a - 1.5, c - 1.2, 0.035), P(b + 1.5, c - 1.2, 0.035), P(b + 1.5, d + 1.2, 0.035), P(a - 1.5, d + 1.2, 0.035), hex(0x6f7f86)); L(a, c, b, c); L(a, d, b, d); L(a, c, a, d); L(b, c, b, d); L((a + b) / 2, c, (a + b) / 2, d)
    for (const [e, s] of [[a, 1], [b, -1]]) { L(e, m - 2.4, e + s * 5.8, m - 2.4); L(e, m + 2.4, e + s * 5.8, m + 2.4); L(e + s * 5.8, m - 2.4, e + s * 5.8, m + 2.4); for (let i = 0; i < 14; i++) { const f = (q) => -Math.PI / 2 + (q / 14) * Math.PI, pt = (q, R) => P(e + s * (1.5 + Math.cos(f(q)) * R), m + Math.sin(f(q)) * R, 0.045); suelo(paint, pt(i, 5.9), pt(i + 1, 5.9), pt(i + 1, 6.06), pt(i, 6.06), YELLOW) }
      at(e - s * 0.9, B, m, s > 0 ? Math.PI / 2 : -Math.PI / 2); k.bx(0, 1.6, 0, 0.16, 3.2, 0.16, hex(0x2b4a7a), 0.5); k.bx(0, 3.15, 0.6, 0.14, 0.14, 1.3, hex(0x2b4a7a), 0.5); k.bx(0, 3.4, 1.22, 1.8, 1.1, 0.05, WHITE, 0.5); k.bx(0, 3.25, 1.255, 0.6, 0.45, 0.01, hex(0xc4321f)); for (let i = 0; i < 10; i++) { const f = (i / 10) * 6.283, g = ((i + 1) / 10) * 6.283; k.rod([Math.cos(f) * 0.23, 3.02, 1.5 + Math.sin(f) * 0.23], [Math.cos(g) * 0.23, 3.02, 1.5 + Math.sin(g) * 0.23], 0.014, hex(0xd2531f), 0.5, 0.3, 5); k.rod([Math.cos(f) * 0.23, 3.02, 1.5 + Math.sin(f) * 0.23], [Math.cos(f) * 0.13, 2.6, 1.5 + Math.sin(f) * 0.13], 0.006, WHITE, 0.9, 0, 4) } obs.circle(X + e - s * 0.9, Z + m, 0.16, B + 3, { kind: 'pole' }) }
    for (const [x, z, yaw] of [[-668, 285, 1], [-666.5, 287, -1], [-661, 288.4, 2.4]]) people?.add({ x: X + x, z: Z + z, y: B + 0.05, yaw, pose: 3 })
  }
  for (let i = 0; i < 7; i++) { // arcos de la pérgola, blancos y negros
    const x = -646 + i * 2.4, N = 12, R = 2.7; k.at(0, 0, 0); for (let j = 0; j < N; j++) { const f = (q) => (q / N) * Math.PI, p = (q) => [X + x, B + Math.sin(f(q)) * 3.3, Z + 270 - Math.cos(f(q)) * R]; k.rod(p(j), p(j + 1), 0.085, i % 2 ? BLACK : WHITE, 0.5, 0.2, 8) } for (const s of [-1, 1]) obs.circle(X + x, Z + 270 + s * R, 0.12, B + 3, { kind: 'pole' })
    if (i < 6) for (const f of [0.5, 1.05, 1.57, 2.09, 2.64]) k.rod([X + x, B + Math.sin(f) * 3.3, Z + 270 - Math.cos(f) * R], [X + x + 2.4, B + Math.sin(f) * 3.3, Z + 270 - Math.cos(f) * R], 0.03, STEEL, 0.4, 0.5, 5)
  }
  for (const [x, z, y] of [[-742, 272.6, A], [-733, 272.6, A], [-761, 272.6, A], [-800, 272.6, A], [-648, 281, B], [-648, 288, B], [-640, 281, B], [-640, 288, B], [-640, 270, B], [-634.8, 270, B]]) {
    const side = y === B && z > 275; at(x, y, z, side ? Math.PI / 2 : 0); k.bx(0, 0.4, 0, 2.1, 0.1, 0.5, WOOD, 0.7); for (const e of [-0.8, 0.8]) k.bx(e, 0.18, 0, 0.14, 0.36, 0.44, CONC); obs.box(X + x, Z + z, side ? 0 : 1, side ? 1 : 0, 1.05, 0.26, y - 0.2, y + 0.5, { kind: 'wall', soft: 0.6 }); if (r() < 0.6) people?.add({ x: X + x + (side ? 0 : r() - 0.5), z: Z + z + (side ? r() - 0.5 : 0), y: y + 0.01, yaw: side ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : r() < 0.5 ? 0 : Math.PI, sit: 1, bag: 0, pose: r() < 0.6 ? 1 : 0, keep: 1 })
  }
  for (const [x, z] of [[-645, 284.5], [-645, 292], [-637, 284.5], [-637, 292]]) jardinera(x - 0.9, z - 0.9, x + 0.9, z + 0.9, B, 0.5, 0.3, false)
  for (const x of [-681, -679.2, -677.4, -675.6]) bola(loose, X + x, B, Z + 299.4, 0.3, CONC, obs)
  // farolas de los dos patios
  for (const [x, z, y] of [[-699.6, 275.2, A], [-724, 273.9, A], [-752, 273.9, A], [-805, 273.9, A], [-681.5, 266.4, B], [-650, 277.6, B], [-650, 296.4, B]]) { const q = loose.i.length; loose.at(X + x, y, Z + z); loose.rod([0, 0, 0], [0, 3.9, 0], 0.055, BLACK, 0.5, 0.4, 8, 0.04); loose.rod([0, 3.9, 0], [0, 4.25, 0], 0.17, WHITE, 0.4, 0, 10, 0.2); loose.rod([0, 4.25, 0], [0, 4.32, 0], 0.26, BLACK, 0.5, 0.4, 12, 0.1); markPart(loose, q, loosePost(obs, X + x, y, Z + z, 4.3, 0.09)); farola(X + x, y + 4.08, Z + z, { r: 19, k: 1, kd: 5, halo: 2.2, pie: [X + x, Z + z] }) }
  // indicador al pie de la escalera
  { const q = loose.i.length, x = -683.4, z = 267.2; loose.at(X + x, B, Z + z); loose.rod([0, 0, 0], [0, 2.7, 0], 0.04, STEEL, 0.4, 0.7, 8); markPart(loose, q, loosePost(obs, X + x, B, Z + z, 2.7, 0.07)); at(x, B, z, Math.PI / 2); sign(scene, k, 0, 2.35, 0.05, 1.5, 0.62, 512, (g, w, h) => { g.fillStyle = '#7a1f1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 66px Arial'; g.fillText('↖ Bar', 34, 92); g.font = '46px Arial'; g.fillText('Frankfurt de la Vila', 34, 164, w - 60) }, { both: 1 }) }
  for (const [x, z, yaw] of [[-709.6, 269, 2.2], [-708.8, 269.6, -1.6], [-717.6, 269, 0.4], [-731, 266, 1.2], [-736, 265.4, 2.6], [-781, 270.6, 0.3]]) people?.add({ x: X + x, z: Z + z, y: A + 0.02, yaw, pose: r() < 0.4 ? 1 : 0 })
  k.done(scene); loose.done(scene); const fl = leaf.done(scene); fl.castShadow = false; fl.userData.far = 90
  cards.forEach((g, i) => { const m = g.mesh(new T.MeshStandardMaterial({ map: brotes[i], alphaTest: 0.42, vertexColors: true, side: T.DoubleSide, roughness: 0.9, envMapIntensity: 0.8 }), scene); m.userData.far = 260 })
  const pm = paint.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), scene); pm.castShadow = false
  alumbra(glow, { c: CALIDA, r: 11, k: 0.7, kd: 4, junta: 3.5, halo: 0.7 }); const gm = glow.mesh(new T.MeshBasicMaterial({ color: new T.Color(0xffe2a8).multiplyScalar(2.4) }), scene); gm.castShadow = false
  const [bx, bz] = V.bar; return { x: X + bx, z: Z + bz, y: A, r: 2.9, mira: [X + bx, Z + 262] }
}
