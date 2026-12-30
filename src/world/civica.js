// Lo que hay debajo de la Plaça Cívica (una calzada a cada lado, plazas en medio, forjado reticular y columnas) y el porche de la
// biblioteca, con la pared ocre, las máquinas de café y Correos. Medidas en metros. Datos: tools/uab_missions.py
import * as T from '../../lib/three.module.js'
import { Kit, Geo, hex, canvas, rng, alumbra, DE_DIA } from './util.js'
import { parkedCars } from './campusCars.js'
import { loosePost, markPart } from './breakables.js'

const X = -2208, Z = -2336
const CONC = hex(0xb4b0a6), PALE = hex(0xcfcabd), GREY = hex(0x77756f), DARK = hex(0x24282a), BLACK = hex(0x141414), WHITE = hex(0xe9e7df), YELLOW = hex(0xf2c51d), RED = hex(0xb3231b), OCHRE = hex(0xd9a441), STEEL = hex(0x6b7377), POST = hex(0xf6c200)
const dimmed = (c, k) => c.map((v) => v * k)
const under = (k = 0.5) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: T.DoubleSide, envMapIntensity: k })
const lit = (k, c = 0xfff0d0) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })
const paintMat = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
// cartel plano: `k` lleva el marco puesto en su pie; mira hacia +z local
export function sign(scene, k, x, y, z, w, h, px, draw, { ry = 0, glow = 0, both } = {}) {
  const map = canvas(px, Math.round((px * h) / w), draw), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.6, side: both ? T.DoubleSide : T.FrontSide, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) }))
  m.applyMatrix4(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z)); m.applyMatrix4(k.m); m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = false; m.userData.far = 420; scene.add(m); return m
}
// cara de suelo: siempre hacia arriba, venga como venga el orden de las esquinas
export function suelo(g, a, b, c, d, col) { const y = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); g.quad(...(y > 0 ? [a, b, c, d] : [a, d, c, b]), col) }
const rings = (n, f) => { for (let i = 0; i < n; i++) f(i) }

// Marco: `s` avanza por la calle y `u` hacia el sudoeste. En el Kit, x local = −u y z local = s
class Marco {
  constructor(o, t) { this.o = o; this.t = t; this.n = [-t[1], t[0]]; this.yaw = Math.atan2(t[0], t[1]) }
  xz(s, u) { return [this.o[0] + this.t[0] * s + this.n[0] * u, this.o[1] + this.t[1] * s + this.n[1] * u] }
  su(x, z) { const a = x - this.o[0], b = z - this.o[1]; return [a * this.t[0] + b * this.t[1], a * this.n[0] + b * this.n[1]] }
  put(k, s, u, y, yaw = 0) { const [x, z] = this.xz(s, u); return k.at(x, y, z, this.yaw + yaw) }
}
export function marco(niv) { const c = niv.civica; return new Marco(c.o, c.t) }
export const PORCHE = new Marco([X - 179, Z + 17], [0.7632, 0.6462])
export const enPorche = (x, z) => { const [s, u] = PORCHE.su(x, z); return s > 0 && s < 50 && Math.abs(u) < 12 }

// Tráfico bajo la plaza: hacia el sudeste se va por la calzada del otro lado. Para cada muestra del recorrido, desvío lateral y cuánto manda
export function calzadas(R, niv) {
  const c = niv.civica, M = marco(niv), L = c.line, n = R.n, out = { u: new Float32Array(n), k: new Float32Array(n), dir: 0 }, desde = []; let any = false
  const lane = (s) => { let i = 1; while (i * 2 + 2 < L.length && L[i * 2] < s) i++; const a = L[i * 2 - 2], b = L[i * 2], f = Math.max(0, Math.min(1, (s - a) / (b - a || 1))); return L[i * 2 - 1] + (L[i * 2 + 1] - L[i * 2 - 1]) * f }, sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v) }
  for (let i = 0; i < n; i++) {
    const [s, u] = M.su(R.x[i], R.z[i]); if (s < -14 || s > 118 || Math.abs(u) > 4 || (R.y && R.y[i] > 127.5)) continue
    const j = i + 1 < n ? i + 1 : i - 1, e = j > i ? 1 : -1, d = ((R.x[j] - R.x[i]) * M.t[0] + (R.z[j] - R.z[i]) * M.t[1]) * e, p = R.at(i * 2, 1, {}), q = M.su(p.x, p.z)[1] - u > 0 ? 1 : -1; if (Math.abs(d) < 1.2) continue
    if (s >= -2) desde.push([i, q]); out.u[i] = q * (lane(s) - u); out.k[i] = sm((s + 14) / 12) * sm((116 - s) / 14); out.dir = Math.sign(d); any = true
  }
  // en la glorieta el carril sale del anillo antes que el recorrido: separación según los metros que faltan hasta la plaza
  if (any) { const e = out.dir, [i0, q] = e > 0 ? desde[0] : desde[desde.length - 1], P = e > 0 ? [12.4, 12.3, 11.8, 11, 10, 9, 7.5, 5.5, 4, 2.6] : [12.4, 12.3, 12, 11.3, 10, 8.5, 6.5, 4.5, 3, 2.4]
    out.solo = new Uint8Array(n); for (let i = 0; i < n; i++) if (out.k[i] > 0) out.solo[i] = +((i - i0) * e >= 0 && out.k[i] >= 1); P.forEach((v, j) => { const i = i0 - (j + 1) * e; if (i >= 0 && i < n) { out.u[i] = q * v; out.solo[i] = 1 } }) }
  return any ? out : null
}
export function civica(scene, niv, terrain, obs, people, streets) {
  for (const q of streets.routes) q.alt = calzadas(q, niv)
  aparcamiento(scene, niv, terrain, obs, people); porche(scene, terrain, obs, people)
}

function aparcamiento(scene, niv, terrain, obs, people) {
  const c = niv.civica, M = marco(niv), [S0, S1] = c.s, { wall: UW, lane: UL } = c, { ceil } = niv.tunnel, r = rng(303)
  const F = (s) => { const v = Math.max(0, Math.min(c.floor.length - 1.001, (s + 12) / 2)), i = v | 0; return c.floor[i] + (c.floor[i + 1] - c.floor[i]) * (v - i) }
  const k = new Kit(), top = new Kit(), glow = new Kit(), day = new Kit(), paint = new Geo(), loose = new Kit(), H = (x, z) => terrain.height(x, z)
  const at = (s, u, y = 0) => { const [x, z] = M.xz(s, u); return [x, y, z] }, on = (s, u, e) => { const [x, z] = M.xz(s, u); return [x, H(x, z) + e, z] }
  const stripe = (s0, u0, s1, u1, w, col, e = 0.05, n = Math.max(1, Math.ceil(Math.hypot(s1 - s0, u1 - u0) / 4))) => { // franja pintada que sigue el suelo
    const L = Math.hypot(s1 - s0, u1 - u0), a = (-(u1 - u0) / L) * (w / 2), b = ((s1 - s0) / L) * (w / 2)
    for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, P = (f, g) => on(s0 + (s1 - s0) * f + a * g, u0 + (u1 - u0) * f + b * g, e); suelo(paint, P(p, -1), P(q, -1), P(q, 1), P(p, 1), col) }
  }
  const W1 = dimmed(WHITE, 0.62), Y1 = dimmed(YELLOW, 0.66)
  // --- muro del fondo: zócalo, paño y rendijas horizontales por las que entra luz
  const D = 3.6
  for (let s = S0; s < S1 - 0.01; s += D) {
    const e = Math.min(S1, s + D), m = (s + e) / 2, L = e - s, y = F(m); M.put(k, m, UW + 0.15, 0)
    k.bx(0, (y - 0.7 + y + 1.15) / 2, 0, 0.3, 1.85, L, dimmed(GREY, 0.75)); k.bx(0, (y + 1.15 + y + 3.3) / 2, 0, 0.26, 2.15, L, dimmed(PALE, 0.6 + 0.04 * r())); k.bx(0, (y + 4.25 + ceil) / 2, 0, 0.26, ceil - y - 4.25 + 0.4, L, dimmed(PALE, 0.55)); k.bx(0, y + 3.78, -L / 2, 0.34, 1.05, 0.34, dimmed(CONC, 0.6))
    day.m.copy(k.m); day.bx(-0.12, y + 3.78, 0, 0.05, 0.94, L, WHITE)
    const a = at(s, UW), b = at(e, UW); obs.seg(a[0], a[2], b[0], b[2], y - 1, ceil, { kind: 'wall', pad: 0.05, soft: 2 })
  }
  // --- forjado reticular: nervios en las dos direcciones, macizado en las columnas y vigas de borde
  const mid = (S0 + S1) / 2, SL = S1 - S0, U0 = -5.8, UM = (U0 + UW) / 2, UL_ = UW - U0, rib = dimmed(CONC, 0.95)
  M.put(top, mid, UM, 0); top.face([-UL_ / 2, ceil + 0.42, SL / 2], [UL_ / 2, ceil + 0.42, SL / 2], [UL_ / 2, ceil + 0.42, -SL / 2], [-UL_ / 2, ceil + 0.42, -SL / 2], dimmed(CONC, 0.5))
  const G = 1.25; for (let u = U0 + G; u < UW - 0.2; u += G) { M.put(top, mid, u, ceil + 0.21); top.bx(0, 0, 0, 0.17, 0.42, SL, rib) } for (let s = S0 + G; s < S1; s += G) { M.put(top, s, UM, ceil + 0.21); top.bx(0, 0, 0, UL_, 0.42, 0.17, rib) }
  for (const s of [S0 + 0.3, S1 - 0.3]) { M.put(top, s, UM, ceil + 0.2); top.bx(0, 0, 0, UL_, 0.5, 0.6, dimmed(CONC, 0.8)) }
  const cols = []; for (const u of [-4.7, 9.9, 17.75]) for (let s = 3.6; s < S1; s += 7.5) cols.push([s, u])
  for (const [s, u] of cols) {
    const y = F(s); M.put(k, s, u, 0); k.rod([0, y - 0.4, 0], [0, ceil + 0.05, 0], 0.4, dimmed(PALE, 0.86), 0.9, 0, 20); k.rod([0, y, 0], [0, y + 0.95, 0], 0.412, u > 0 ? dimmed(YELLOW, 0.7) : dimmed(PALE, 0.7), 0.6, 0, 20); k.rod([0, y + 0.3, 0], [0, y + 0.6, 0], 0.42, u > 0 ? BLACK : dimmed(PALE, 0.7), 0.6, 0, 20)
    M.put(top, s, u, ceil + 0.2); top.bx(0, 0, 0, 2.6, 0.43, 2.6, dimmed(CONC, 0.98)); const [x, z] = M.xz(s, u); obs.circle(x, z, 0.42, y + 5, { kind: 'pole' })
  }
  // --- luminarias en línea sobre cada paso, tuberías y bandejas
  for (const u of [-2.6, 6.9, UL, 16.6]) for (let s = 4.4; s < S1 - 1; s += 5) { M.put(glow, s, u, ceil - 0.07); glow.bx(0, 0, 0, 0.16, 0.08, 1.5, WHITE); M.put(k, s, u, ceil + 0.01); k.bx(0, 0, 0, 0.24, 0.08, 1.62, dimmed(WHITE, 0.6)) }
  for (const [u, q, col] of [[10.9, 0.09, RED], [11.2, 0.06, STEEL], [3.9, 0.07, STEEL]]) { M.put(k, mid, u, ceil - 0.14); k.rod([0, 0, -SL / 2 + 0.7], [0, 0, SL / 2 - 0.7], q, dimmed(col, 0.7), 0.5, 0.3, 8) }
  // --- pintura: dos filas de plazas, franja amarilla rayada, paso de peatones rojizo y flechas
  const B = 2.5, bay0 = 3.6 - B, bays = []
  for (const [u0, u1] of [[4.4, 9.4], [18.2, UW - 0.1]]) { stripe(1.1, u0 === 4.4 ? u1 : u0, S1 - 0.6, u0 === 4.4 ? u1 : u0, 0.1, W1); for (let s = bay0; s < S1; s += B) { stripe(s, u0, s, u1, 0.1, W1); if (s + B < S1) bays.push([s + B / 2, (u0 + u1) / 2, u0 > 9]) } }
  stripe(1.1, 9.55, S1 - 0.6, 9.55, 0.12, Y1); stripe(1.1, 10.4, S1 - 0.6, 10.4, 0.12, Y1); for (let s = 1.6; s < S1 - 1.4; s += 1.15) stripe(s, 9.6, s + 0.8, 10.35, 0.16, Y1)
  stripe(-2, -3.65, S1 + 26, -3.65, 0.12, W1); stripe(-1, 4.1, 1, 4.1, 0.12, W1); stripe(-2, 15.3, S1 + 3, 15.3, 0.12, W1)
  const red = dimmed(hex(0x8e4a38), 0.75); for (let s = -1; s < S1 + 1; s += 3) suelo(paint, on(s, 15.42, 0.044), on(s + 3, 15.42, 0.044), on(s + 3, 17.7, 0.044), on(s, 17.7, 0.044), red)
  const arrow = (s, u, d) => { stripe(s - 1.3 * d, u, s + 0.5 * d, u, 0.16, W1); const P = (a, b) => on(s + a * d, u + b, 0.05); suelo(paint, P(0.4, -0.45), P(0.4, 0.45), P(1.7, 0.02), P(1.7, -0.02), W1) }
  for (const s of [12, 36, 60]) { arrow(s, UL, 1); arrow(s + 4, 0, -1) }
  const walk = canvas(128, 256, (g) => { g.clearRect(0, 0, 128, 256); g.fillStyle = g.strokeStyle = '#d9d6cc'; g.lineCap = 'round'; g.beginPath(); g.arc(64, 38, 19, 0, 7); g.fill(); g.lineWidth = 26; g.beginPath(); g.moveTo(64, 80); g.lineTo(62, 142); g.stroke(); g.lineWidth = 15; g.beginPath(); g.moveTo(62, 142); g.lineTo(38, 226); g.moveTo(62, 142); g.lineTo(92, 222); g.moveTo(64, 84); g.lineTo(28, 132); g.moveTo(66, 84); g.lineTo(102, 128); g.stroke() })
  const wm = new T.MeshStandardMaterial({ map: walk, transparent: true, roughness: 0.8, color: 0xa8a8a8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); for (const s of [7, 25, 43, 61]) { const g = new Geo(), P = (a, b) => on(s + a, 16.55 + b, 0.05); g.quad(P(1.1, 0.55), P(1.1, -0.55), P(-1.1, -0.55), P(-1.1, 0.55), [1, 1, 1], undefined, [0, 1, 0]); const m = g.mesh(wm, scene); m.castShadow = false }
  // --- pasos de cebra en las dos bocas
  for (const s of [-4.2, S1 + 3.2]) for (const [a, b] of [[-3.7, 3.9], [10.2, 15.2]]) for (let u = a + 0.3; u < b - 0.2; u += 1) stripe(s - 1.5, u, s + 1.5, u, 0.5, dimmed(WHITE, 0.8), 0.052, 2)
  // --- bolardos del paso de peatones: ceden si los pisas
  for (let s = 0.4; s < S1; s += 1.5) { const [x, z] = M.xz(s, 15.55), y = H(x, z), n = loose.i.length; loose.at(x, y, z); loose.rod([0, 0, 0], [0, 0.88, 0], 0.055, dimmed(DARK, 0.9), 0.5, 0.3, 8); loose.rod([0, 0.68, 0], [0, 0.78, 0], 0.059, dimmed(WHITE, 0.8), 0.5, 0, 8); loose.bx(0, 0.89, 0, 0.1, 0.03, 0.1, DARK); markPart(loose, n, loosePost(obs, x, y, z, 0.92, 0.07, 0.006)) }
  // --- coches aparcados: casi lleno, con algún hueco
  const cars = bays.filter(([s, u, back]) => r() < (back ? 0.72 : 0.66) && !(back && s > 66)).map(([s, u, back]) => { const [x, z] = M.xz(s + (r() - 0.5) * 0.24, u + (r() - 0.5) * 0.3); return [x, z, M.yaw + (r() < (back ? 0.8 : 0.5) ? Math.PI / 2 : -Math.PI / 2)] }); parkedCars(scene, cars, terrain, obs)
  for (const [s, u] of [[14, 16.7], [31, 16.4], [33.4, 16.9], [52, 16.6], [58, 17]]) { const [x, z] = M.xz(s, u); people?.add({ x, z, y: H(x, z) + 0.02, yaw: M.yaw + (r() < 0.5 ? 0 : Math.PI), pose: r() < 0.5 ? 1 : 0 }) }
  // --- bocas: rótulo, gálibo de 4,5 m con barra colgada y prohibido el paso por el carril contrario
  const face = (s, dir, u, y, w, h, px, f, o) => { M.put(k, s, u, 0, dir > 0 ? 0 : Math.PI); return sign(scene, k, 0, y, 0.03, w, h, px, f, o) }
  const title = (g, w, h) => { g.fillStyle = '#d9d5c9'; g.fillRect(0, 0, w, h); g.fillStyle = '#007a4d'; g.fillRect(0, h * 0.88, w, h * 0.12); g.font = `bold ${h * 0.6}px Arial`; g.textAlign = 'center'; g.fillText('PLAÇA CÍVICA', w / 2, h * 0.66) }
  for (const [s, d] of [[S0 - 0.32, -1], [S1 + 0.34, 1]]) {
    face(s, d, 0, ceil + 0.42, 7.6, 0.71, 1024, title); face(s, d, 17.5, ceil + 0.42, 6.6, 0.62, 1024, (g, w, h) => { g.fillStyle = '#1d4f9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `bold ${h * 0.72}px Arial`; g.textAlign = 'left'; g.fillText('P', 26, h * 0.76); g.font = `bold ${h * 0.44}px Arial`; g.fillText('Pàrquing Plaça Cívica', 130, h * 0.66) })
    for (const u of [0, UL]) {
      face(s, d, u - 2.2 * d, ceil + 0.36, 0.66, 0.66, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#c4201b'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 49, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText('4,5 m', 64, 78) }).material.transparent = true
      M.put(k, s + d * 1.1, u, 0, d > 0 ? 0 : Math.PI); const y = F(s) + 4.62; for (let i = -7; i < 7; i++) k.bx((i + 0.5) * 0.3, y, 0, 0.3, 0.16, 0.05, i % 2 ? RED : WHITE); for (const x of [-1.9, 1.9]) k.rod([x, y, 0], [x, ceil + 0.3, 0], 0.012, DARK)
      const bad = d > 0 ? u === UL : u === 0; if (bad) face(s, d, u + 2.2 * d, ceil + 0.36, 0.66, 0.66, 128, (g) => { g.fillStyle = '#c4201b'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(22, 52, 84, 24) }).material.transparent = true
    }
  }
  M.put(k, S1 + 0.62, 8, 0); sign(scene, k, 0, niv.tunnel.top + 0.7, 0, 8.4, 0.95, 1024, (g, w, h) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4572e'; g.fillRect(0, 0, h, h); g.fillStyle = '#23333a'; g.font = `bold ${h * 0.52}px Arial`; g.fillText('Tu i la Plaça Cívica', h * 1.3, h * 0.68) }, { both: 1 })
  // --- isletas de las dos puntas, con bordillo amarillo y bolas blancas
  for (const [a, b, wa, wb] of [[-9.5, -1.4, 0.5, 2.6], [S1 + 5.2, S1 + 14, 2.4, 0.5]]) {
    const n = 8, mu = (s) => { const f = (s - a) / (b - a), L = c.line, i = Math.max(0, L.findIndex((v, j) => j % 2 === 0 && v > s) / 2) | 0, l = L[Math.max(1, i * 2 + 1)]; return [(4.1 + l - 2.5) / 2, Math.min(wa + (wb - wa) * f, (l - 2.5 - 4.1) / 2 - 0.25)] }
    for (let i = 0; i < n; i++) { const s = a + ((b - a) * i) / n, e = a + ((b - a) * (i + 1)) / n, [p, w] = mu(s), [q, v] = mu(e); if (Math.min(w, v) < 0.2) continue; k.at(0, 0, 0)
      k.face(on(s, p - w, 0.17), on(e, q - v, 0.17), on(e, q + v, 0.17), on(s, p + w, 0.17), hex(0x4d7a45), 0.95); for (const g of [-1, 1]) k.face(on(s, p + g * w, -0.1), on(e, q + g * v, -0.1), on(e, q + g * v, 0.18), on(s, p + g * w, 0.18), YELLOW, 0.8)
      if (i % 2 === 0) { const [x, y, z] = on((s + e) / 2, (p + q) / 2, 0.17); bola(loose, x, y, z, 0.27, WHITE, obs) } }
  }
  // --- contenedores y bolas de piedra junto a la salida
  for (const [i, col] of [0x1f6b3a, 0x2456a6, 0xe0b21c, 0x5a4632].entries()) { const [x, z] = M.xz(S1 + 9 + i * 1.75, 17.6), y = H(x, z); k.at(x, y, z, M.yaw); k.bx(0, 0.75, 0, 1.25, 1.35, 1.5, hex(col), 0.6); k.bx(0, 1.5, 0, 1.15, 0.22, 1.4, dimmed(hex(col), 0.7), 0.6); k.bx(0.64, 1.12, 0, 0.02, 0.22, 0.8, BLACK); obs.box(x, z, ...M.t, 0.75, 0.62, y - 0.2, y + 1.6, { kind: 'wall', soft: 0.7 }) }
  rings(7, (i) => { const [x, y, z] = on(S1 + 4 + i * 2.1, 15.9 - Math.max(0, i - 3) * 0.7, 0); bola(loose, x, y, z, 0.3, CONC, obs) })
  // --- penumbra: más oscuro cuanto más adentro
  const dim = new Geo(), al = [], fa = (s) => 0.46 * Math.min(1, Math.max(0, Math.min(s - S0, S1 - s) / 9 + 0.12)); for (let s = S0; s < S1 - 0.1; s += 3.585) for (let u = -4.05; u < UW - 0.1; u += 5.49) { const e = s + 3.585, v = u + 5.49; dim.quad(on(s, u, 0.036), on(e, u, 0.036), on(e, v, 0.036), on(s, v, 0.036), [0, 0, 0], undefined, [0, 1, 0]); al.push(fa(s), fa(e), fa(e), fa(s)) }
  const dm = dim.mesh(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), scene), col = new Float32Array(al.length * 4); al.forEach((v, i) => (col[i * 4 + 3] = v)); dm.geometry.setAttribute('color', new T.BufferAttribute(col, 4)); dm.castShadow = dm.receiveShadow = false
  k.mesh(under(0.55), scene); const tm = top.mesh(under(0.5), scene); tm.castShadow = false; loose.done(scene); const pm = paint.mesh(paintMat(), scene); pm.castShadow = false
  alumbra(glow, { r: 15, k: 0.62, junta: 5 }); const sol = lit(0.62, 0xdfeaf2); DE_DIA.push(sol)
  for (const [g, m] of [[glow, lit(3)], [day, sol]]) { const q = g.mesh(m, scene); q.castShadow = false }
}
export function bola(k, x, y, z, r, col, obs) {
  const n = k.i.length; k.at(x, y, z); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI - Math.PI / 2, b = ((i + 1) / 6) * Math.PI - Math.PI / 2; k.rod([0, r * 0.92 + Math.sin(a) * r, 0], [0, r * 0.92 + Math.sin(b) * r, 0], Math.max(0.002, Math.cos(a) * r), col, 0.85, 0, 12, Math.max(0.002, Math.cos(b) * r)) }
  markPart(k, n, loosePost(obs, x, y, z, r * 2, r, 0.012))
}

// Máquina expendedora: mueble de 0,95 × 1,85 × 0,8 con frontal iluminado. Mira a +z local
export function maquina(scene, k, x, z, tipo) {
  const col = [hex(0x2a1a14), hex(0x1c2b48), hex(0x8f1d1a)][tipo]; k.bx(x, 0.95, z, 0.95, 1.86, 0.78, col, 0.35, 0.2); k.bx(x, 0.03, z, 0.9, 0.06, 0.7, BLACK)
  const cup = (g, a, b, q) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(a - q, b - q); g.lineTo(a + q, b - q); g.lineTo(a + q * 0.72, b + q); g.lineTo(a - q * 0.72, b + q); g.fill(); g.lineWidth = q * 0.24; g.strokeStyle = '#fff'; g.beginPath(); g.arc(a + q * 1.02, b - q * 0.1, q * 0.5, -1.3, 1.5); g.stroke(); g.lineWidth = q * 0.16; for (const e of [-0.45, 0.1, 0.65]) { g.beginPath(); g.moveTo(a + e * q, b - q * 1.25); g.quadraticCurveTo(a + e * q + q * 0.3, b - q * 1.6, a + e * q, b - q * 1.95); g.stroke() } }
  sign(scene, k, x, 1.0, z + 0.4, 0.86, 1.66, 256, (g, w, h) => {
    if (tipo === 0) { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#4a2414'); f.addColorStop(1, '#160b07'); g.fillStyle = f; g.fillRect(0, 0, w, h); cup(g, 92, 150, 48); g.fillStyle = '#ffd9a0'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.fillText('CAFÈ', w / 2, 262); g.fillStyle = '#e8e2d6'; g.fillRect(150, 290, 80, 150); g.fillStyle = '#26436e'; g.fillRect(158, 298, 64, 34); for (let i = 0; i < 12; i++) { g.fillStyle = '#8a8378'; g.fillRect(160 + (i % 3) * 21, 342 + (i >> 2) * 24, 15, 12) } g.fillStyle = '#070505'; g.fillRect(26, 306, 104, 120); g.fillStyle = '#ddd'; g.fillRect(66, 372, 24, 34) }
    else { g.fillStyle = tipo === 1 ? '#0c1626' : '#3a0d0c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9eef2'; g.fillRect(14, 16, 176, h - 120); for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${(i * 67 + j * 113 + tipo * 40) % 360} 70% 45%)`; if (tipo === 2) { g.fillRect(24 + i * 27, 32 + j * 58, 16, 40) } else g.fillRect(22 + i * 27, 30 + j * 58, 23, 40); g.fillStyle = '#9aa4ab'; g.fillRect(14, 74 + j * 58, 176, 5) } g.fillStyle = '#111'; g.fillRect(24, h - 88, 156, 56); g.fillStyle = '#ccc'; g.fillRect(204, 150, 38, 90); g.fillStyle = '#35d07f'; g.fillRect(208, 112, 30, 20) }
  }, { glow: 0.85 })
}
function porche(scene, terrain, obs, people) {
  const M = PORCHE, k = new Kit(), glow = new Kit(), paint = new Geo(), r = rng(808), H = (x, z) => terrain.height(x, z), TOP = 123.93, S0 = 9.45, S1 = 43.3, mid = (S0 + S1) / 2, L = S1 - S0
  const on = (s, u, e) => { const [x, z] = M.xz(s, u); return [x, H(x, z) + e, z] }, y = (s, u) => on(s, u, 0)[1]
  const stripe = (s0, u0, s1, u1, w, col, e = 0.066) => { const l = Math.hypot(s1 - s0, u1 - u0), n = Math.max(1, Math.ceil(l / 1.6)), a = (-(u1 - u0) / l) * (w / 2), b = ((s1 - s0) / l) * (w / 2); for (let i = 0; i < n; i++) { const P = (f, g) => on(s0 + (s1 - s0) * f + a * g, u0 + (u1 - u0) * f + b * g, e); suelo(paint, P(i / n, -1), P((i + 1) / n, -1), P((i + 1) / n, 1), P(i / n, 1), col) } }
  const W1 = dimmed(WHITE, 0.72)
  // techo de costillas y vigas de carga
  M.put(k, mid, -0.4, TOP - 0.02); k.bx(0, 0.0, 0, 19.6, 0.04, L, dimmed(CONC, 0.45)); for (let s = S0 + 0.7; s < S1; s += 1.4) { M.put(k, s, -0.4, TOP - 0.2); k.bx(0, 0, 0, 19.6, 0.36, 0.26, dimmed(CONC, 0.72)) } for (const u of [-8.8, 9.5]) { M.put(k, mid, u, TOP - 0.28); k.bx(0, 0, 0, 0.5, 0.5, L, dimmed(CONC, 0.8)) }
  // pilares cuadrados con el pie amarillo; los del lado de la biblioteca, arrimados a la pared
  for (const u of [-8.8, 9.5]) for (let s = S0 + 1; s < S1; s += 5.05) { if (u > 0 && s > 20 && s < 34) continue; const a = y(s, u); M.put(k, s, u, 0); k.bx(0, (a - 0.4 + TOP) / 2, 0, 0.55, TOP - a + 0.4, 0.55, CONC); k.bx(0, a + 0.5, 0, 0.58, 1, 0.58, dimmed(YELLOW, 0.85), 0.6); const [x, z] = M.xz(s, u); obs.circle(x, z, 0.36, a + 4, { kind: 'pole' }) }
  // pared ocre de la biblioteca
  for (let s = S0; s < S1 - 0.1; s += 3.385) { const m = s + 1.69, a = y(m, 9.9); M.put(k, m, 10.42, 0); k.bx(0, (a - 0.5 + TOP) / 2, 0, 0.12, TOP - a + 0.5, 3.4, dimmed(OCHRE, 0.93 + r() * 0.07), 0.9); k.bx(0.07, a + 0.12, 0, 0.05, 0.24, 3.4, GREY); k.bx(0.065, (a + TOP) / 2, -1.69, 0.02, TOP - a, 0.03, dimmed(OCHRE, 0.6)) }
  const A = M.xz(S0, 10.3), E = M.xz(S1, 10.3); obs.seg(A[0], A[1], E[0], E[1], 117, TOP, { kind: 'wall', pad: 0.06, soft: 2 })
  const face = Math.PI / 2 // +z local mira a la calle
  // --- Correos, enfrente: franja amarilla, dos ventanas y furgonetas de reparto
  { const s = 36.6, a = y(s, -9.1), [x, z] = M.xz(s, -9.32); k.at(x, a, z, M.yaw - face); k.bx(0, 1.7, -0.05, 12, 3.6, 0.1, dimmed(PALE, 0.8)); k.bx(0, 3.1, 0.03, 12, 0.85, 0.08, POST, 0.5); for (const e of [-3.4, 0.4]) { k.bx(e, 1.45, 0.02, 2.6, 1.5, 0.06, DARK, 0.2); k.bx(e, 1.45, 0.06, 0.05, 1.5, 0.03, POST) } k.bx(4, 1.1, 0.02, 1.7, 2.2, 0.06, hex(0x26343c), 0.2)
    sign(scene, k, 0, 3.1, 0.09, 5.4, 0.72, 1024, (g, w, h) => { g.fillStyle = '#f6c200'; g.fillRect(0, 0, w, h); g.fillStyle = '#12305e'; g.font = `bold ${h * 0.74}px Arial`; g.textAlign = 'center'; g.fillText('CORREOS', w / 2, h * 0.76) }) }
  maquina2(scene, k, M, 29.4, y(29.4, -9.1), face)
  // --- la calle: doble línea continua, pasos de cebra y aparcamiento a los dos lados antes del porche
  const O = -0.35; for (const e of [-0.12, 0.12]) stripe(-58, O + e, 62, O + e, 0.1, W1)
  for (const s of [-1.6, 49.5]) for (let u = -3.7; u < 3.6; u += 1) stripe(s - 1.7, u, s + 1.7, u, 0.5, dimmed(WHITE, 0.85), 0.07)
  const cars = [], blue = dimmed(hex(0x2a63b5), 0.8)
  for (let i = 0; i < 7; i++) { const s = -48 + i * 5.6, u = -5.5, pmr = i > 3; stripe(s, -4.35, s, -6.6, 0.1, pmr ? blue : W1); if (pmr) { stripe(s, -6.6, s + 5.6, -6.6, 0.12, blue); stripe(s, -4.4, s + 5.6, -4.4, 0.12, blue); stripe(s + 1.6, u, s + 4, u, 0.9, blue) } if (r() < (pmr ? 0.4 : 0.9)) { const [x, z] = M.xz(s + 2.8, u - 0.1); cars.push([x, z, M.yaw]) } }
  for (let i = 0; i < 4; i++) { const [x, z] = M.xz(14 + i * 6.4, -6.1); if (i !== 2) cars.push([x, z, M.yaw]) } parkedCars(scene, cars, terrain, obs)
  for (let i = 0; i < 13; i++) { const s = -48 + i * 1.5, u = 5.6; stripe(s, 4.4, s, 6.6, 0.08, W1); if (r() < 0.8) moto(k, M, s + 0.75, u, H, r, obs) }
  k.mesh(under(0.75), scene); const pm = paint.mesh(paintMat(), scene); pm.castShadow = false
  for (let s = S0 + 3; s < S1; s += 6) for (const u of [-5, 5.4]) { M.put(glow, s, u, TOP - 0.42); glow.bx(0, 0, 0, 0.16, 0.06, 1.6, WHITE) } alumbra(glow, { r: 14 }); const gm = glow.mesh(lit(3), scene); gm.castShadow = false
  // rótulos sobre la entrada
  M.put(k, 1.9, 0, 0, Math.PI); sign(scene, k, 0, TOP + 0.95, 0.06, 9.6, 1.25, 1024, (g, w, h) => { g.fillStyle = '#e8e5dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d2326'; g.textAlign = 'left'; g.font = `bold ${h * 0.4}px Arial`; g.fillText('Edifici B', 24, h * 0.44); g.font = `${h * 0.29}px Arial`; g.fillText('Facultat de Ciències Polítiques i de Sociologia', 24, h * 0.82) })
  sign(scene, k, 7.4, TOP + 3.1, 0.36, 3, 3, 256, (g, w, h) => { g.fillStyle = '#efede6'; g.fillRect(0, 0, w, h); g.fillStyle = '#20272a'; g.font = 'bold 230px Arial'; g.textAlign = 'center'; g.fillText('B', w / 2, h * 0.83) })
}
function maquina2(scene, k, M, s, y, face) { const [x, z] = M.xz(s, -9.3); k.at(x, y, z, M.yaw - face); maquina(scene, k, 0, 0.42, 0) }
function moto(k, M, s, u, H, r, obs) {
  const [x, z] = M.xz(s, u), y = H(x, z), col = [hex(0x8f1d1a), hex(0x16191b), hex(0x35506f), hex(0xc9ccce), hex(0x2f5d3a)][(r() * 5) | 0]; k.at(x, y, z, M.yaw + Math.PI / 2 + (r() - 0.5) * 0.2)
  for (const e of [-0.62, 0.62]) { k.rod([-0.06, 0.3, e], [0.06, 0.3, e], 0.3, BLACK, 0.9, 0, 12); for (const q of [-1, 1]) k.disc([q * 0.062, 0.3, e, q], 'x', 0.18, STEEL, 0.4, 0.6, 10) } k.bx(0, 0.5, 0, 0.26, 0.34, 0.8, col, 0.35, 0.2); k.bx(0, 0.76, 0.3, 0.28, 0.12, 0.72, BLACK); k.bx(0, 0.72, -0.42, 0.34, 0.5, 0.12, col, 0.35, 0.2, 0, -0.3); k.rod([-0.34, 1.02, -0.42], [0.34, 1.02, -0.42], 0.02, BLACK); k.rod([0, 0.3, -0.62], [0, 1.0, -0.42], 0.03, STEEL)
  obs.circle(x, z, 0.42, y + 1, { kind: 'pole' })
}
