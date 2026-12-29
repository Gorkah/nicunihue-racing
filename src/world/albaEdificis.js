// Edificios del Parc de l'Alba. Plantas de OpenStreetMap; fachadas y cubiertas a partir de fotografías y de la ortofoto.
// Todo en metros locales desde 41.502 N, 2.108 E; el mundo se desplaza (X, Z).
import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, canvas, rng } from './util.js'
import { facade, tiles } from './campusBuildings.js'

const X = -2208, Z = -2336, { PI, sin, cos, atan2, hypot, min, max, floor, ceil, round, abs, sqrt } = Math
const WHITE = hex(0xefeee9), PALE = hex(0xd9d8d2), CONC = hex(0xb4b0a6), CONC2 = hex(0x8d8a82), STEEL = hex(0x5c656a), DARK = hex(0x22272a), SILVER = hex(0xb7bdbf), ALU = hex(0xe3e1d9), GLASS = hex(0x1b2a31), STONE = hex(0xccb398), STONE2 = hex(0xb39a80), WOOD = hex(0x6e5238), OCHRE = hex(0xe3a021), PV = hex(0x18233c), RED = hex(0x8f5a45), GREEN = hex(0x4c5f2c), GREY = hex(0x8f9699), RUST = hex(0x8a4a2c)

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
// contorno abierto y con el sentido que deja la cara vista hacia fuera
const ring = (p) => { const q = hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.05 ? p.slice(0, -1) : p.slice(); return area(q) > 0 ? q.reverse() : q }
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
// retranqueo de un contorno (positivo hacia dentro) y esquinas redondeadas
function inset(p, d) { const n = p.length; return p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], u = hypot(b[0] - a[0], b[1] - a[1]), v = hypot(c[0] - b[0], c[1] - b[1]), n1 = [(b[1] - a[1]) / u, -(b[0] - a[0]) / u], n2 = [(c[1] - b[1]) / v, -(c[0] - b[0]) / v], k = d / max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k] }) }
function fillet(p, r, n = 7) { const m = p.length, o = []; p.forEach((b, i) => { const a = p[(i + m - 1) % m], c = p[(i + 1) % m], u = hypot(b[0] - a[0], b[1] - a[1]), v = hypot(c[0] - b[0], c[1] - b[1]), e = min(r, u * 0.45, v * 0.45), s = lerp(b, a, e / u), t = lerp(b, c, e / v); for (let j = 0; j <= n; j++) { const q = j / n; o.push(lerp(lerp(s, b, q), lerp(b, t, q), q)) } }); return o }

const circle = (x, z, r, n) => ring(Array.from({ length: n }, (_, i) => [x + r * cos((i * 2 * PI) / n), z + r * sin((i * 2 * PI) / n)]))

export function edificis(scene, H, obs, B, random = rng(99)) {
  const k = new Kit(), wall = new Geo(), bay = [], teja = new Geo(), lift = new Geo(), at = (x, y, z, yaw = 0, pitch = 0) => k.at(X + x, y, Z + z, yaw, pitch)
  // cara horizontal de un contorno cualquiera
  const flat = (p, y, col, r = 0.85, m = 0, up = 1, G = k) => { const n = G.p.length / 3; for (const [x, z] of p) { G.p.push(X + x, y, Z + z); G.n.push(0, up, 0); G.c.push(...col); G.uv.push(r, m) } for (const [a, b, c] of T.ShapeUtils.triangulateShape(p.map(([x, z]) => new T.Vector2(x, z)), [])) up > 0 ? G.i.push(n + a, n + c, n + b) : G.i.push(n + a, n + b, n + c) }
  const edges = (p, f, open) => { for (let i = 0; i < p.length - (open ? 1 : 0); i++) { const a = p[i], b = p[(i + 1) % p.length], L = hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.02) f(a, b, L, atan2(-(b[1] - a[1]), b[0] - a[0]), i) } }
  // paño de fachada con el sombreado de ventanas; v = 0 en `y0`
  const skin = (a, b, y0, y1, kind, col, foot = 0, w = 0) => { const L = hypot(b[0] - a[0], b[1] - a[1]); wall.quad([X + a[0], y0 - foot, Z + a[1]], [X + b[0], y0 - foot, Z + b[1]], [X + b[0], y1, Z + b[1]], [X + a[0], y1, Z + a[1]], col, [0, -foot, L, -foot, L, y1 - y0, 0, y1 - y0]); for (let i = 0; i < 4; i++) bay.push(w || L, y1 - y0, kind) }
  const solid = (p, y0, y1) => edges(p, (a, b) => obs.seg(X + a[0], Z + a[1], X + b[0], Z + b[1], y0, y1, { kind: 'wall', pad: 0.28, soft: 2 }))
  // cuerpo prismático: paredes, cubierta, peto y choque
  const vol = (p0, y0, y1, { kind = 6, col = WHITE, roof = PALE, foot = 0, para = 0.5, trim = col, hit = false, under = false, w = 0 } = {}) => {
    const p = ring(p0); edges(p, (a, b, L, yaw, i) => { skin(a, b, y0, y1, typeof kind === 'function' ? kind(L, yaw, i, a, b) : kind, col, foot, w); if (para) { const c = lerp(a, b, 0.5); at(c[0], y1 + para / 2 - 0.05, c[1], yaw); k.bx(0, 0, -0.14, L + 0.02, para, 0.3, trim, 0.7, 0.05) } })
    flat(p, y1 - 0.02, roof, 0.95); if (under) flat(p, y0, PALE, 0.9, 0, -1); if (hit) solid(p, y0 - max(foot, 1), y1); return p
  }
  // banda o forjado que vuela alrededor de un contorno
  const band = (p, y, h, out, col, r = 0.6, m = 0.05) => edges(p, (a, b, L, yaw) => { const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw); k.bx(0, 0, out / 2 - 0.05, L + (out > 0.2 ? out * 0.5 : 0), h, out + 0.1, col, r, m) })
  const letters = (text, x, y, z, yaw, w, h, { font = '600 150px Arial', col = '#15171a', swash = 0, space = 0 } = {}) => {
    const map = canvas(1024, 256, (c) => { c.fillStyle = col; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; if (space) c.letterSpacing = space + 'px'; c.fillText(text, 512, 124, 980); if (swash) { c.strokeStyle = col; c.lineWidth = 3.5; c.strokeText(text, 512, 124, 980) } if (swash) { c.strokeStyle = col; c.lineWidth = 7; c.beginPath(); c.moveTo(150, 196); c.bezierCurveTo(360, 238, 640, 168, 900, 214); c.stroke() } })
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.5 })); m.position.set(X + x, y, Z + z); m.rotation.y = yaw; m.castShadow = false; m.userData.far = 700; scene.add(m)
  }
  // rótulo centrado en un lado del contorno, separado `d` de la pared
  const onEdge = (a, b, t, y, d, text, w, h, o = {}) => { const c = lerp(a, b, t), L = hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (o.plate) { at(c[0], y, c[1], atan2(nx, nz)); k.bx(0, 0, d - 0.12, w * 0.84, h * 0.86, 0.16, o.plate, 0.6, 0.2) } letters(text, c[0] + nx * d, y, c[1] + nz * d, atan2(nx, nz), w, h, o) }
  // máquinas de cubierta: enfriadoras con ventiladores, conductos y pantallas de lamas
  const chiller = (x, y, z, yaw, L = 7, w = 2.6, h = 2.1) => { at(x, y, z, yaw); k.bx(0, h / 2 + 0.25, 0, L, h, w, SILVER, 0.55, 0.3); k.bx(0, h * 0.5 + 0.2, 0, L * 0.96, h * 0.62, w + 0.04, GREY, 0.8, 0.2); const n = max(1, round(L / 2.3)); for (let i = 0; i < n; i++) { const u = -L / 2 + ((i + 0.5) * L) / n; k.rod([u, h + 0.25, 0], [u, h + 0.5, 0], 0.92, STEEL, 0.6, 0.3, 12); k.disc([u, h + 0.46, 0], 'y', 0.86, DARK, 0.8, 0, 12) } for (const e of [-1, 1]) k.bx(e * L * 0.4, 0.12, 0, 0.2, 0.25, w, STEEL, 0.7) }
  const duct = (a, b, y, s = 0.8) => { const c = lerp(a, b, 0.5), L = hypot(b[0] - a[0], b[1] - a[1]); at(c[0], y + s / 2 + 0.35, c[1], atan2(-(b[1] - a[1]), b[0] - a[0])); k.bx(0, 0, 0, L, s, s * 1.2, SILVER, 0.45, 0.55); for (let u = -L / 2 + 1; u < L / 2; u += 3) k.bx(u, -s / 2 - 0.17, 0, 0.1, 0.36, s, STEEL, 0.7) }
  const screen = (p, y, h, col, gap = 0.3) => edges(p, (a, b, L, yaw) => { const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw); for (let v = 0.25; v < h; v += gap) k.bx(0, v, 0, L, 0.16, 0.05, col, 0.6, 0.3, 0, 0.5); for (let u = -L / 2; u <= L / 2 + 0.01; u += L / max(1, round(L / 3))) k.bx(u, h / 2, -0.06, 0.09, h, 0.09, STEEL, 0.6, 0.4) })
  const pole = (x, z, y0, y1, r, col, n = 10) => { at(x, 0, z); k.rod([0, y0, 0], [0, y1, 0], r, col, 0.6, 0.3, n) }

  // ———————————————————————————— Stradivarius
  {
    const p = ring(B.stradivarius), y = 120.2, top = y + 13.6, W = 4.3
    // planta baja retranqueada de aparcamiento y, encima, dos plantas blancas en voladizo
    const base = inset(p, 1.1); edges(base, (a, b) => skin(a, b, y, y + 3.55, 1, hex(0x3a4044), 2)); solid(p, y - 2, top)
    const long = (L) => L > 120, end = (L, i) => { const a = p[i], b = p[(i + 1) % p.length]; return abs(b[1] - a[1]) > 42 && L > 40 && L < 50 }
    edges(p, (a, b, L, yaw, i) => skin(a, b, y + 3.6, top, end(L, i) ? 6.1 : 1, end(L, i) ? WHITE : hex(0x9aa3a6), 0)); flat(p, y + 3.6, WHITE, 0.8, 0, -1); flat(p, top - 0.02, hex(0xe4e3de), 0.95)
    for (const [h, e, t] of [[3.75, 0.62, 0.62], [13.5, 0.62, 1.05]]) band(p, y + h, t, e, WHITE, 0.45); edges(p, (a, b, L, yaw, i) => { if (end(L, i)) return; const c = lerp(a, b, 0.5); at(c[0], y + 8.55, c[1], yaw); k.bx(0, 0, 0.2, L, 0.42, 0.6, WHITE, 0.45) })
    edges(p, (a, b, L, yaw, i) => {
      const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw)
      for (let u = -L / 2 + 0.6; u < L / 2; u += 8.2) k.bx(u, 1.8, -0.5, 0.5, 3.7, 0.5, PALE, 0.7) // pilares del porche
      if (end(L, i)) return
      if (long(L)) { for (let u = -L / 2; u <= L / 2; u += 8.2) for (const [h0, h1] of [[4.05, 8.35], [8.75, 13]]) k.bx(u, (h0 + h1) / 2, 0.2, 0.16, h1 - h0, 0.4, WHITE, 0.5); return }
      const n = round(L / 0.62); for (let j = 0; j < n; j++) { const u = -L / 2 + ((j + 0.5) * L) / n; k.bx(u, 6.2, 0.36, 0.045, 4.3, 0.42, WHITE, 0.5, 0.05, j % 2 ? 0.62 : -0.62); k.bx(u, 10.9, 0.36, 0.045, 4.25, 0.42, WHITE, 0.5, 0.05, j % 2 ? -0.62 : 0.62) }
    })
    edges(p, (a, b, L, yaw, i) => { if (end(L, i)) onEdge(a, b, 0.5, y + 9.6, 0.08, 'stradivarius', 27, 6.75, { font: '172px Didot, "Bodoni 72", "Times New Roman", serif', swash: 1 }) })
    // acceso con marco de madera y puertas de vidrio en la calle
    const north = p.map((a, i) => [a, p[(i + 1) % p.length]]).find(([a, b]) => hypot(b[0] - a[0], b[1] - a[1]) > 120), c = lerp(...north, 0.5), yaw = atan2(-(north[1][1] - north[0][1]), north[1][0] - north[0][0])
    at(c[0], y, c[1], yaw); for (const e of [-1, 1]) k.bx(e * 5.4, 1.75, 0.35, 0.7, 3.5, 2.2, WOOD, 0.6); k.bx(0, 3.3, 0.35, 11.5, 0.5, 2.2, WOOD, 0.6); k.bx(0, 1.55, -0.5, 10.2, 3.1, 0.08, GLASS, 0.06, 0.4); for (let u = -4.4; u < 5; u += 1.76) k.bx(u, 1.55, -0.42, 0.07, 3.1, 0.08, DARK, 0.4, 0.5); k.bx(0, 0.04, 2.2, 13, 0.1, 5, CONC, 0.9)
    // cubierta: lucernarios en el cuerpo largo y maquinaria tras lamas en el del jardín
    const u0 = [cos(-0.0457), -sin(-0.0457)]
    const roof = (dx, dz) => [287 + dx * cos(0.0457) - dz * sin(0.0457), 1306 + dx * sin(0.0457) + dz * cos(0.0457)]
    for (let i = -4; i <= 4; i++) { const q = roof(i * 17.5, -10); at(...[q[0], top, q[1]], -0.0457); k.bx(0, 0.45, 0, 9, 0.9, 3.2, WHITE, 0.6); k.bx(0, 0.93, 0, 8.4, 0.08, 2.7, GLASS, 0.08, 0.3) }
    const lot = [roof(-44, 23), roof(46, 23), roof(46, 52), roof(-44, 52)]; screen(ring(lot), top, 2.7, WHITE, 0.32)
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) if ((r * 8 + i) % 5 !== 3) { const q = roof(-38 + i * 11, 28.5 + r * 8.6); chiller(q[0], top, q[1], -0.0457, 7.4, 2.7, 1.8 + (i % 3) * 0.2) }
    duct(roof(-40, 33), roof(42, 33), top); duct(roof(-40, 41.6), roof(42, 41.6), top, 0.6); for (const q of [roof(-62, 10), roof(66, 8)]) { at(q[0], top, q[1], -0.0457); k.bx(0, 1.5, 0, 7, 3, 5, WHITE, 0.6) }
    // patio oval del jardín con su muro bajo y el pino
    const oc = [305, 1387], gy = H(...oc); let last; for (let i = 0; i <= 30; i++) { const t = (i / 34) * 2 * PI + 0.4, q = [oc[0] + 13 * cos(t), oc[1] + 8 * sin(t)]; if (last) { const m = lerp(last, q, 0.5), L = hypot(q[0] - last[0], q[1] - last[1]); at(m[0], gy, m[1], atan2(-(q[1] - last[1]), q[0] - last[0])); k.bx(0, 0.6, 0, L + 0.05, 2.4, 0.3, WHITE, 0.7); obs.seg(X + last[0], Z + last[1], X + q[0], Z + q[1], gy - 1, gy + 1.8, { kind: 'wall', pad: 0.2 }) } last = q }
  }

  // ———————————————————————————— SENER
  {
    const p = ring(B.sener), y = 126.4, top = y + 15.2, ax = [0.9275, -0.3738], az = [0.3738, 0.9275]
    vol(p, y, top, { kind: 5, col: hex(0xb4b9ba), roof: hex(0xbdbdb8), foot: 5, para: 0.9, trim: GREY, hit: true })
    band(p, y + 0.05, 0.35, 0.25, DARK)
    // la pérgola fotovoltaica sobre cerchas blancas, inclinada hacia el sur
    const org = [-117, 1252], yaw = atan2(-ax[1], ax[0]), Y = top + 3.4
    for (let r = 0; r < 9; r++) { const w = r < 7 ? 45 - (r > 5 ? 8 : 0) : 31, s = [org[0] + az[0] * (r * 7.4 + 1) + ax[0] * (r > 6 ? 9 : r * 0.6), org[1] + az[1] * (r * 7.4 + 1) + ax[1] * (r > 6 ? 9 : r * 0.6)], c = [s[0] + (ax[0] * w) / 2, s[1] + (ax[1] * w) / 2]; if (!inside(p, ...c)) continue
      at(c[0], Y, c[1], yaw); k.bx(0, 0.75, 0, w, 0.07, 4.9, PV, 0.18, 0.35, 0, 0.26); for (let u = -w / 2; u <= w / 2; u += 1.65) k.bx(u, 0.79, 0, 0.035, 0.07, 4.9, SILVER, 0.4, 0.5, 0, 0.26); for (const v of [-1.2, 0, 1.2]) k.bx(0, 0.79 - v * 0.26, v, w, 0.07, 0.035, SILVER, 0.4, 0.5)
      for (let u = -w / 2 + 1; u < w / 2; u += 7) { for (const v of [-2.1, 2.1]) k.rod([u, -3.3, v], [u, 0.7 - v * 0.26, v], 0.075, WHITE, 0.5, 0.2, 6); k.rod([u, -3.2, -2.1], [u, 0.1, 2.1], 0.045, WHITE, 0.5, 0.2, 5); k.rod([u, 0, -2.1], [min(w / 2, u + 7), 0, -2.1], 0.05, WHITE, 0.5, 0.2, 5); k.rod([u, 0, 2.1], [min(w / 2, u + 7), 0, 2.1], 0.05, WHITE, 0.5, 0.2, 5) } }
    // pórtico de entrada de acero oscuro y escalinata hacia la calle
    const s0 = p.findIndex((a, i) => { const b = p[(i + 1) % p.length]; return hypot(b[0] - a[0], b[1] - a[1]) > 65 && (a[0] + b[0]) / 2 > -70 }), a = p[s0], b = p[(s0 + 1) % p.length], c = lerp(a, b, 0.42), ya = atan2(-(b[1] - a[1]), b[0] - a[0])
    at(c[0], y, c[1], ya); k.bx(0, 5.6, 3.4, 26, 0.5, 7, DARK, 0.5, 0.4); for (let u = -12; u <= 12; u += 3) k.bx(u, 1.7, 6.5, 0.22, 7.8, 0.22, DARK, 0.45, 0.5); k.bx(0, 2, 0.12, 14, 4, 0.2, GLASS, 0.08, 0.4); for (let u = -6; u <= 6; u += 2) k.bx(u, 2, 0.26, 0.08, 4, 0.08, DARK, 0.5, 0.4); k.bx(0, -0.6, 4, 28, 1.3, 8, CONC2, 0.9); for (let i = 0; i < 9; i++) k.bx(0, -0.35 - i * 0.17, 8.2 + i * 0.36, 9, 0.5, 0.4, CONC, 0.9)
    onEdge(a, b, 0.76, top - 2.2, 0.22, 'sener', 13, 3.25, { plate: WHITE, font: '800 210px "Arial Black", Arial', col: '#0d2f57' })
    const l0 = p.findIndex((a, i) => { const b = p[(i + 1) % p.length]; return hypot(b[0] - a[0], b[1] - a[1]) > 80 }); onEdge(p[l0], p[(l0 + 1) % p.length], 0.25, top - 2.2, 0.22, 'sener', 13, 3.25, { plate: WHITE, font: '800 210px "Arial Black", Arial', col: '#0d2f57' })
  }

  // ———————————————————————————— Natura Bissé
  {
    const p = ring(B.natura), y = 128.2, F = [WHITE, 0.5]
    solid(p, y - 5, y + 13); vol(inset(p, 2.2), y, y + 3.7, { kind: 1, col: hex(0x8c9598), foot: 5, para: 0 })
    const v1 = fillet(inset(p, 0.2), 5.5), v2 = fillet(inset(p, 3.4), 5), v3 = fillet(inset(p, 9.5), 4)
    vol(v1, y + 3.7, y + 8.4, { kind: 7, para: 0, under: true, w: 9 }); vol(v2, y + 8.4, y + 12.6, { kind: 7, para: 0, w: 9 }); vol(v3, y + 12.6, y + 15.6, { kind: 1, col: hex(0x9aa3a6), para: 0.3, trim: WHITE, w: 9 })
    for (const [q, h, e, t] of [[v1, 3.75, 0.5, 0.5], [v1, 8.35, 0.45, 0.6], [v2, 12.6, 0.45, 0.65], [v3, 15.6, 1.1, 0.3]]) band(q, y + h, t, e, ...F)
    edges(inset(p, 1.1), (a, b, L, yaw) => { const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw); for (let u = -L / 2 + 5; u < L / 2 - 3; u += 7.5) k.rod([u, -4, 0], [u, 3.7, 0], 0.24, WHITE, 0.6, 0, 12) })
    edges(p, (a, b, L) => { if (L > 80) onEdge(a, b, 0.3, y + 6.3, 0.75, 'Natura Bissé', 14, 3.5, { font: '300 150px "Helvetica Neue", Arial', col: '#30343a', space: 4 }) }); const s1 = p.findIndex((a, i) => { const b = p[(i + 1) % p.length], L = hypot(b[0] - a[0], b[1] - a[1]); return L > 34 && L < 45 && a[0] + b[0] < -400 }); if (s1 >= 0) onEdge(p[s1], p[(s1 + 1) % p.length], 0.5, y + 6.3, 0.75, 'Natura Bissé', 14, 3.5, { font: '300 150px "Helvetica Neue", Arial', col: '#30343a', space: 4 })
    const q = inset(p, 13), c = lerp(q[0], q[2 % q.length], 0.5); for (let i = -2; i < 3; i++) chiller(c[0] + i * 8, y + 15.6, c[1] - i * 5.4, 0.59, 6, 2.4, 1.6)
  }

  // ———————————————————————————— centro de datos y su cuerpo triangular
  {
    const p = B.data, y = 121.2, A = [0, 1, 2, 3, 4, 5, 6, 13, 14, 15].map((i) => p[i]), C = [13, 6, 7, 8, 9, 10, 11, 12].map((i) => p[i]), top = y + 14.4
    vol(A, y, top, { kind: (L) => (L > 60 ? 6.1 : 6), col: hex(0xc9cccb), roof: hex(0xa9aaa6), foot: 7, para: 1, trim: hex(0x7d8486), hit: true })
    const tri = ring(C); vol(tri, y, y + 7.2, { kind: 1, col: hex(0x9aa3a6), foot: 7, para: 0.6, trim: WHITE, roof: hex(0xc9cac6), hit: true })
    for (let i = -6; i < 8; i++) { const s = 1362 + i * 5; let lo = 1e9, hi = -1e9; for (let x = -56; x < 22; x += 0.5) if (inside(tri, x, s)) { lo = min(lo, x); hi = max(hi, x) } if (hi - lo > 5) { at((lo + hi) / 2, y + 7.35, s); k.bx(0, 0, 0, hi - lo - 3, 0.3, 1.7, hex(0x5d6468), 0.5, 0.4) } }
    edges(ring(A), (a, b, L, yaw) => { if (L < 60) return; const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw); for (let u = -L / 2 + 3; u < L / 2; u += 6) k.bx(u, 7.2, 0.18, 0.5, 14.4, 0.36, hex(0x7d8486), 0.6, 0.2); for (let i = 0; i < 6; i++) { k.bx(-L / 2 + 9 + i * 12, 2.2, 0.12, 4.6, 4.4, 0.2, hex(0x5d6468), 0.6, 0.3); for (let v = 0.4; v < 4.2; v += 0.3) k.bx(-L / 2 + 9 + i * 12, v, 0.26, 4.4, 0.05, 0.1, SILVER, 0.5, 0.4) } })
    const ax = [0.138, 0.99], o = [38, 1312]; for (let i = 0; i < 11; i++) for (const e of [-9, 0, 9]) { const q = [o[0] + ax[0] * i * 8.2 + ax[1] * e, o[1] + ax[1] * i * 8.2 - ax[0] * e]; if (inside(p, ...q)) chiller(q[0], top, q[1], atan2(-ax[1], ax[0]), 6.8, 2.7, 2.4) }
    screen(ring([[21, 1316], [50, 1312], [62, 1400], [42, 1403], [27, 1368]]), top + 0.4, 3.6, hex(0x9ba1a3), 0.34)
  }

  // ———————————————————————————— sincrotrón ALBA
  {
    const cx = 163, cz = 1696, y = 107, N = 9, a0 = -2.84 + 2 * PI, S = 8, prof = [[1, 8.6], [0.9, 10.6], [0.78, 12.3], [0.64, 13.7], [0.48, 14.7], [0.27, 15.4]]
    const seg = (i) => ({ R: 71.5 + i * 1.45, lift: i * 0.24, a: a0 - (i * 2 * PI) / N, b: a0 - ((i + 1) * 2 * PI) / N }), P = (a, r, h) => [X + cx + sin(a) * r, y + h, Z + cz + cos(a) * r]
    const put = (v, n, col, r = 0.5, m = 0.12) => { k.p.push(...v); k.n.push(...n); k.c.push(...col); k.uv.push(r, m) }
    for (let i = 0; i < N; i++) {
      const g = seg(i), at0 = k.p.length / 3
      for (let j = 0; j <= S; j++) for (let q = 0; q < prof.length; q++) { const a = g.a + ((g.b - g.a) * j) / S, r = prof[q][0] * g.R, h = prof[q][1] + g.lift, u = prof[max(0, q - 1)], v = prof[min(prof.length - 1, q + 1)], dr = (u[0] - v[0]) * g.R, dh = v[1] - u[1], l = hypot(dr, dh), t = 0.94 + 0.06 * sin(i * 2.4 + 1); put(P(a, r, h), [(sin(a) * dh) / l, dr / l, (cos(a) * dh) / l], ALU.map((e) => e * t)) }
      for (let j = 0; j < S; j++) for (let q = 0; q < prof.length - 1; q++) { const a = at0 + j * prof.length + q, b = a + prof.length; k.i.push(a, a + 1, b, b, a + 1, b + 1) }
      k.at(0, 0, 0) // canto del alero, junta oscura entre gajos y escalón con el gajo contiguo
      for (let j = 0; j < S; j++) { const a = g.a + ((g.b - g.a) * j) / S, b = g.a + ((g.b - g.a) * (j + 1)) / S; k.face(P(a, g.R, 7.7 + g.lift), P(b, g.R, 7.7 + g.lift), P(b, g.R, 8.62 + g.lift), P(a, g.R, 8.62 + g.lift), SILVER, 0.4, 0.5); k.face(P(a, g.R, 7.7 + g.lift), P(b, g.R, 7.7 + g.lift), P(b, g.R - 3, 7.7 + g.lift), P(a, g.R - 3, 7.7 + g.lift), GREY, 0.7, 0.2) }
      for (let q = 0; q < prof.length - 1; q++) { const r0 = prof[q][0] * g.R, r1 = prof[q + 1][0] * g.R, h0 = prof[q][1] + g.lift, h1 = prof[q + 1][1] + g.lift; k.rod(P(g.a, r0, h0 + 0.05), P(g.a, r1, h1 + 0.05), 0.42, DARK, 0.6, 0.2, 6); if (!i) k.face(P(g.a, r0, h0 - 0.6), P(g.a, r1, h1 - 0.6), P(g.a, r1, h1 + 2), P(g.a, r0, h0 + 2), GREY, 0.6, 0.3); for (let j = 1; j < 4; j++) { const a = g.a + ((g.b - g.a) * j) / 4; k.rod(P(a, r0, h0 + 0.02), P(a, r1, h1 + 0.02), 0.07, GREY, 0.5, 0.5, 4) } }
      const big = seg(N - 1); if (!i) k.face(P(g.a, g.R - 3, 0), P(g.a, big.R + 0.2, 0), P(g.a, big.R + 0.2, 10.4), P(g.a, g.R - 3, 10.4), ALU, 0.5, 0.4)
      // muro bajo de aluminio; hacia el sur y el este, tres plantas de vidrio
      for (let j = 0; j < S; j++) { const a = g.a + ((g.b - g.a) * j) / S, b = g.a + ((g.b - g.a) * (j + 1)) / S, m = atan2(sin((a + b) / 2), cos((a + b) / 2)), glass = m > 0.2 && m < 1.9, r = g.R - (glass ? 3.2 : 1.2), u = [cx + sin(a) * r, cz + cos(a) * r], v = [cx + sin(b) * r, cz + cos(b) * r], L = hypot(u[0] - v[0], u[1] - v[1]); skin(v, u, y, y + 7.8 + g.lift, glass ? 1 : 4, glass ? hex(0x8f999c) : WHITE, 4, glass ? 0 : 1.5); obs.seg(X + v[0], Z + v[1], X + u[0], Z + u[1], y - 5, y + 14, { kind: 'wall', pad: 0.3, soft: 2 }); if (glass) { const c = lerp(u, v, 0.5); at(c[0], y + 3.7, c[1], m); k.bx(0, 0, 0.7, L + 0.2, 0.3, 1.6, WHITE, 0.6) } else { const c = lerp(u, v, 0.5); at(c[0], y, c[1], m); k.bx(0, 0.2, 0.1, L + 0.05, 1.3, 0.3, CONC, 0.9) } }
    }
    // tambor central
    at(cx, y, cz); k.rod([0, 13, 0], [0, 17.6, 0], 22.5, SILVER, 0.45, 0.45, 48); k.rod([0, 16.4, 0], [0, 16.9, 0], 23, DARK, 0.5, 0.3, 48); flat(circle(cx, cz, 22.5, 48), y + 17.6, hex(0xc6c5c0), 0.6, 0.15); for (let i = 0; i < 12; i++) k.rod([0, 17.66, 0], [22 * sin((i * PI) / 6), 17.66, 22 * cos((i * PI) / 6)], 0.09, GREY, 0.5, 0.4, 4); k.rod([0, 17.6, 0], [0, 18.6, 0], 4, SILVER, 0.5, 0.4, 24); flat(circle(cx, cz, 4, 24), y + 18.6, GREY, 0.5, 0.3)
    // vestíbulo blanco de entrada
    const m = atan2(77, 67), c = [cx + sin(m) * 86, cz + cos(m) * 86]; at(c[0], y, c[1], m); k.bx(0, 6.6, 6, 30, 0.8, 30, WHITE, 0.5); k.bx(0, 6.9, 6, 30.8, 0.3, 30.8, SILVER, 0.5, 0.3); for (const e of [-14.4, 14.4]) k.bx(e, 2.6, 6, 0.9, 7.8, 29, WHITE, 0.6)
    k.bx(0, 2.6, 17, 28, 7.6, 0.12, GLASS, 0.07, 0.4); for (let u = -14; u <= 14; u += 2) k.bx(u, 2.6, 17.1, 0.09, 7.6, 0.12, SILVER, 0.4, 0.5); k.bx(0, 3.2, 17.1, 28, 0.12, 0.12, SILVER, 0.4, 0.5); k.bx(0, -2.6, 25, 34, 5, 12, CONC, 0.9); for (let i = 0; i < 8; i++) k.bx(0, -2.75 - i * 0.17, 31.2 + i * 0.38, 16, 5, 0.42, CONC2, 0.9); for (const e of [-3, 3]) { k.bx(e, 2.5, 17.3, 2.9, 0.14, 0.4, WHITE, 0.5); for (const s of [-1.4, 0, 1.4]) k.bx(e + s, 1.2, 17.2, 0.12, 2.6, 0.2, WHITE, 0.5) }
    const q = (u, v) => { const g = k.pt(u, 0, v); return [g[0], g[2]] }, s = [q(-15, -9), q(-15, 21), q(15, 21), q(15, -9)]; for (let i = 0; i < 3; i++) obs.seg(...s[i], ...s[i + 1], y - 4, y + 7, { kind: 'wall', pad: 0.3, soft: 2 })
    const f = k.pt(0, 5.2, 21.6); letters('ALBA', f[0] - X, f[1] + 0.9, f[2] - Z, m, 9, 2.25, { font: '700 190px Arial', col: '#0b5c8a', space: 22 })
    // muro del nombre en la glorieta pequeña
    const g = [262, 1784], gy = H(...g); at(g[0], gy, g[1], 0.72); k.bx(0, 1, 0, 11, 2.2, 0.5, WHITE, 0.7); letters('ALBA', g[0] + sin(0.72) * 0.28, gy + 1.15, g[1] + cos(0.72) * 0.28, 0.72, 7, 1.75, { font: '700 190px Arial', col: '#0b5c8a', space: 22 }); letters('ALBA', g[0] - sin(0.72) * 0.28, gy + 1.15, g[1] - cos(0.72) * 0.28, 0.72 + PI, 7, 1.75, { font: '700 190px Arial', col: '#0b5c8a', space: 22 }); obs.seg(X + g[0] - 5.4 * cos(0.72), Z + g[1] + 5.4 * sin(0.72), X + g[0] + 5.4 * cos(0.72), Z + g[1] - 5.4 * sin(0.72), gy - 1, gy + 2.1, { kind: 'wall', pad: 0.25 })
  }

  // ———————————————————————————— nave de bóveda blanca junto a la BP-1413
  {
    const a = [279.6, 1907], b = [390.7, 1848.8], L = hypot(b[0] - a[0], b[1] - a[1]), yaw = atan2(-(b[1] - a[1]), b[0] - a[0]), c = lerp(a, b, 0.5), y = (H(...a) + H(...b)) / 2 + 0.4, w = 10, n = 16, f = (i) => { const t = (i / n) * PI; return [-w * cos(t), 1.6 + 7.2 * sin(t)] }
    at(c[0], y, c[1], yaw); const s0 = k.p.length / 3, rib = 21; for (let j = 0; j < rib; j++) for (let i = 0; i <= n; i++) { const u = -L / 2 + (L * j) / (rib - 1), [v, h] = f(i), t = (i / n) * PI, N = new T.Vector3(0, sin(t), -cos(t)).transformDirection(k.m); k.p.push(...k.pt(u, h, v)); k.n.push(N.x, N.y, N.z); k.c.push(...WHITE); k.uv.push(0.4, 0.15) }
    for (let j = 0; j < rib - 1; j++) for (let i = 0; i < n; i++) { const e = s0 + j * (n + 1) + i; k.i.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1) }
    for (let j = 0; j < rib; j++) { const u = -L / 2 + (L * j) / (rib - 1); for (let i = 0; i < n; i++) k.rod([u, f(i)[1] + 0.03, f(i)[0]], [u, f(i + 1)[1] + 0.03, f(i + 1)[0]], 0.09, SILVER, 0.5, 0.3, 4) }
    for (const e of [-1, 1]) { k.bx(0, 0, e * w, L, 3.4, 0.3, CONC, 0.9); for (let i = 1; i < n; i++) k.face([(e * L) / 2 - e * 0.6, 1.4, f(i)[0]], [(e * L) / 2 - e * 0.6, f(i)[1], f(i)[0]], [(e * L) / 2 - e * 0.6, f(i + 1)[1], f(i + 1)[0]], [(e * L) / 2 - e * 0.6, 1.4, f(i + 1)[0]], GLASS, 0.08, 0.35); for (let v = -8; v <= 8; v += 2) k.bx((e * L) / 2 - e * 0.5, 0.7 + 3.6 * sqrt(1 - (v / w) ** 2), v, 0.1, 1.6 + 7.2 * sqrt(1 - (v / w) ** 2), 0.09, SILVER, 0.4, 0.4); k.bx((e * L) / 2 - e * 0.45, 1.3, 0, 0.12, 2.9, 3.6, hex(0x39474d), 0.3, 0.3) }
    solid(ring([[275.81, 1897.92], [283.31, 1915.97], [395.07, 1857.86], [386.26, 1839.8]]), y - 4, y + 8)
  }

  // ———————————————————————————— laboratorios: nave larga de cubierta blanca con muelles
  {
    const p = ring(B.lab), y = 102.6; vol(p, y, y + 8.2, { kind: 0.2, col: hex(0xd4d4cf), roof: hex(0xe6e5e0), foot: 4, para: 0.7, trim: WHITE, hit: true }); const u = [0.874, -0.486], c = [452, 1652]; for (let i = -4; i <= 4; i++) { const q = [c[0] + u[0] * i * 8.6, c[1] + u[1] * i * 8.6]; if (i % 3 === 0) chiller(q[0], y + 8.2, q[1], 0.507, 6, 2.4, 1.7); else { at(q[0], y + 8.2, q[1], 0.507); k.bx(0, 0.35, 0, 4.4, 0.7, 2.2, WHITE, 0.6); k.bx(0, 0.72, 0, 4, 0.06, 1.8, GLASS, 0.1, 0.3) } }
  }

  // ———————————————————————————— castillo de Sant Marçal
  {
    const p = ring(B.castell), y = 136.5, top = y + 11.2, merlon = (q, h, y0) => edges(q, (a, b, L, yaw) => { if (L < 0.8) return; const c = lerp(a, b, 0.5), n = max(1, round(L / 1.55)); at(c[0], y0, c[1], yaw); k.bx(0, -0.35, 0.18, L + 0.36, 0.45, 0.62, STONE2, 0.95); for (let i = 0; i < n; i++) k.bx(-L / 2 + ((i + 0.5) * L) / n, h / 2 + 0.35, 0.05, 0.85, h, 0.42, STONE, 0.95); k.bx(0, 0.2, 0.05, L + 0.1, 0.7, 0.4, STONE, 0.95); for (let u = -L / 2 + 0.5; u < L / 2; u += 1.1) k.bx(u, -0.8, 0.16, 0.26, 0.55, 0.36, STONE2, 0.95) })
    const tower = (x, z, r, y0, y1, n = 16) => { const q = ring(Array.from({ length: n }, (_, i) => [x + r * cos((i * 2 * PI) / n), z + r * sin((i * 2 * PI) / n)])); edges(q, (a, b) => skin(a, b, y0, y1, 8, STONE, 1.5)); flat(q, y1 + 0.2, STONE2); merlon(ring(Array.from({ length: 10 }, (_, i) => [x + (r + 0.15) * cos((i * 2 * PI) / 10), z + (r + 0.15) * sin((i * 2 * PI) / 10)])), 0.9, y1) }
    edges(p, (a, b) => skin(a, b, y, top, 8, STONE, 3)); solid(p, y - 3, top); flat(p, top - 0.4, STONE2); merlon(p, 0.95, top)
    tower(485, 1110.8, 3.3, y, y + 14.6); tower(460, 1109.6, 2.4, y, y + 13)
    for (const [x, z] of [[426.4, 1105], [428.6, 1075], [484.8, 1086]]) { at(x, 0, z); k.rod([0, y + 6.2, 0], [0, y + 8, 0], 0.25, STONE2, 0.95, 0, 12, 1.35); k.rod([0, y + 8, 0], [0, top + 2.4, 0], 1.35, STONE, 0.95, 0, 12); k.disc([0, top + 2.4, 0], 'y', 1.6, STONE2, 0.95, 0, 12); for (let i = 0; i < 6; i++) k.bx(1.35 * cos((i * PI) / 3), top + 2.8, 1.35 * sin((i * PI) / 3), 0.55, 0.8, 0.55, STONE, 0.95) }
    { const q = ring([[462, 1081], [471.5, 1081.7], [470.8, 1091.2], [461.3, 1090.5]]), t = y + 20.5; edges(q, (a, b) => skin(a, b, top - 1, t, 8, STONE)); flat(q, t, STONE2); merlon(q, 1.1, t); at(466.4, t, 1086); k.rod([0, 0, 0], [0, 4, 0], 0.04, SILVER, 0.4, 0.6, 5) }
    // tejado rojo del ala este y placas solares sobre la oeste, como en la ortofoto
    const hip = (x, z, w, d, yw, y0, h) => { at(x, y0, z, yw); const e = max(0, w - d) / 2, A = [-w / 2, 0, d / 2], B1 = [w / 2, 0, d / 2], C = [w / 2, 0, -d / 2], D = [-w / 2, 0, -d / 2], R = [-e, h, 0], S1 = [e, h, 0], sl = hypot(d / 2, h), q = (a, b, c, d, w2) => teja.quad(k.pt(...a), k.pt(...b), k.pt(...c), k.pt(...d), RED, [0, 0, w2, 0, w2 / 2 + e, sl, w2 / 2 - e, sl]); q(A, B1, S1, R, w); q(C, D, R, S1, w); q(B1, C, S1, S1, d); q(D, A, R, R, d) }
    hip(477.8, 1097, 13, 21, -0.06, top + 0.1, 2.6)
    for (let i = 0; i < 6; i++) { at(439, top + 0.6, 1080 + i * 4.2, -0.075); k.bx(0, 0, 0, 20, 0.08, 2.6, PV, 0.2, 0.3, 0, 0.35) }
    // dependencias con teja
    const casa = (x, z, w, d, yw, h, col = hex(0xd3bd98)) => { const y0 = H(x, z), c = cos(yw), s = sin(yw), q = ring([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c])); edges(q, (a, b) => skin(a, b, y0, y0 + h, 3, col, 2)); solid(q, y0 - 2, y0 + h); hip(x, z, w + 1, d + 1, yw, y0 + h, 2) }
    casa(511.5, 1104, 9, 28, -0.15, 6.4); casa(521, 1113, 11, 8, -0.15, 5.4); casa(539.4, 1115.7, 16.4, 18.8, 0.74, 6.6, hex(0xc9ab84)); casa(521.5, 1056, 20, 6, -0.6, 4.6)
    // jardín en terrazas con surtidor, piscina, estanque y pista de arena
    const g = [469, 1190], gy = H(...g); at(g[0], gy, g[1]); k.rod([0, -0.5, 0], [0, 0.55, 0], 4.6, STONE, 0.9, 0, 28); flat(circle(g[0], g[1], 4.2, 28), gy + 0.45, hex(0x3d7a80), 0.08, 0.1); k.rod([0, 0, 0], [0, 1.6, 0], 0.3, STONE, 0.9, 0, 10); flat(circle(g[0], g[1], 1.1, 14), gy + 1.6, STONE); obs.circle(X + g[0], Z + g[1], 4.6, gy + 1, { kind: 'wall' })
    for (const [z, w] of [[1130, 30], [1150, 26]]) { const h = H(469, z); at(469, h, z, -0.06); for (const e of [-1, 1]) { k.bx((e * (w / 2 + 4)) / 1.4, 0.2, 0, w / 1.5, 0.9, 0.5, STONE, 0.95) } for (let i = 0; i < 4; i++) k.bx(0, 0.35 - i * 0.16, -0.6 + i * 0.4, 7, 0.4, 0.42, STONE2, 0.95) }
    { const q = ring(B.pool || []), h = q.length ? max(...q.map((v) => H(...v))) : 0; if (q.length) { flat(inset(q, 0), h + 0.12, hex(0x4bb3c9), 0.05, 0.05); band(q, h + 0.1, 0.24, 1.1, CONC, 0.9) } }
    { const q = ring(B.pond || []), h = q.length ? min(...q.map((v) => H(...v))) : 0; if (q.length) { flat(q, h + 0.25, hex(0x27392d), 0.06, 0.1); band(q, h + 0.1, 0.7, 0.5, STONE2, 0.95) } }
  }

  // ———————————————————————————— grandes naves del sur
  {
    const p = ring(B.cpd), y = 108.6, top = y + 15; vol(p, y, top, { kind: (L) => (L > 30 ? 6.1 : 4), col: hex(0xaeb4b6), roof: hex(0xcfcfca), foot: 4, para: 1.2, trim: hex(0x5b6366), hit: true }); band(p, y + 4.2, 0.45, 0.35, hex(0x5b6366)); band(p, y + 9.6, 0.3, 0.2, hex(0x5b6366))
    edges(p, (a, b, L, yaw, i) => { if (L < 24) return; const c = lerp(a, b, 0.5); at(c[0], y, c[1], yaw); for (let u = -L / 2 + 4; u < L / 2 - 2; u += 7) { k.bx(u, 1.95, 0.08, 4, 3.9, 0.16, hex(0x3c4448), 0.6, 0.3); for (let v = 0.35; v < 3.8; v += 0.35) k.bx(u, v, 0.19, 3.9, 0.05, 0.06, GREY, 0.5, 0.4) } })
    const u = [0.866, -0.5], v = [0.5, 0.866]; for (let i = -7; i < 8; i++) for (let j = -5; j < 6; j++) { const q = [82 + u[0] * i * 9.4 + v[0] * j * 12, 1866 + u[1] * i * 9.4 + v[1] * j * 12]; if ([[-5, -3], [5, 3], [-5, 3], [5, -3]].every(([a, b]) => inside(p, q[0] + a, q[1] + b))) chiller(q[0], top, q[1], PI / 6, 7, 2.8, 2.3) }
    const q2 = ring(B.cpd2), y2 = 104.4; vol(q2, y2, y2 + 11, { kind: 4, col: hex(0xd6d8d6), roof: hex(0xd9d9d4), foot: 3, para: 0.9, trim: hex(0x2f5d7c), hit: true }); edges(q2, (a, b, L, yaw) => { if (L < 60) return; const c = lerp(a, b, 0.5); at(c[0], y2, c[1], yaw); for (let i = 0; i < floor(L / 9) - 1; i++) { const s = -L / 2 + 9 + i * 9; k.bx(s, 2.1, 0.12, 3.6, 4.2, 0.22, hex(0x39454b), 0.6, 0.3); k.bx(s, 1.9, 0.5, 4.4, 0.4, 0.8, OCHRE, 0.7); k.bx(s, 4.7, 1.2, 4.6, 0.15, 2.4, SILVER, 0.5, 0.4) } })
    const s = ring(B.serveis), y3 = 105.6; vol(s, y3, y3 + 7.6, { kind: 4, col: hex(0xc3c8c7), roof: hex(0xa9adab), foot: 3, para: 0.5, trim: hex(0x4d6f58), hit: true }); const d = [0.888, -0.459], e = [0.459, 0.888]; for (let i = -3; i < 4; i++) for (let j = -2; j < 3; j++) { const q = [196 + d[0] * i * 9 + e[0] * j * 13, 1930 + d[1] * i * 9 + e[1] * j * 13]; if ([[-4, -2], [4, 2], [-4, 2], [4, -2]].every(([a, b]) => inside(s, q[0] + a, q[1] + b))) { at(q[0], y3 + 7.6, q[1], 0.477); k.bx(0, 0.3, 0, 6.6, 0.8, 2, WHITE, 0.6); k.bx(0, 0.75, 0, 6.2, 0.1, 1.6, hex(0xbfd3da), 0.15, 0.1) } }
    const a = ring(B.annex); vol(a, 106.2, 112.6, { kind: 4, col: hex(0xc9ccca), foot: 3, trim: hex(0x4d6f58), hit: true })
    // depósito circular y garita de control
    const t = B.estacio, h = 107.2; at(170.1, h, 1842.6); k.rod([0, -3, 0], [0, 5.4, 0], 8.75, CONC, 0.85, 0, 36); k.rod([0, 5.4, 0], [0, 7, 0], 8.75, SILVER, 0.5, 0.3, 36, 0.6); for (const g of [1.5, 3.4]) k.rod([0, g, 0], [0, g + 0.14, 0], 8.82, CONC2, 0.8, 0, 36); solid(ring(t), h - 3, h + 5.4)
    const c = ring(B.control); vol(c, 104.3, 107.6, { kind: 1, col: hex(0x9aa3a6), foot: 2, para: 0, hit: true }); band(c, 107.7, 0.35, 1.4, WHITE); flat(inset(c, -1.4), 107.88, PALE)
  }

  // ———————————————————————————— estructura en obras junto a Creu Casas
  {
    const slab = (p, y, t = 0.32) => { const q = ring(p); flat(q, y, CONC, 0.95); flat(q, y - t, CONC2, 0.95, 0, -1); band(q, y - t / 2, t, 0.02, CONC) }
    const frame = (p, y, levels, step, yaw) => { const q = ring(p), c = cos(yaw), s = sin(yaw), o = q[0]; levels.forEach((part, f) => { const fl = ring(part || p); if (part !== null) slab(fl, y + (f + 1) * 4.1); for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) { const x = o[0] + (i + 0.35) * step * c + (j + 0.35) * step * s, z = o[1] - (i + 0.35) * step * s + (j + 0.35) * step * c; if (!inside(fl, x, z)) continue; at(x, y + f * 4.1, z, yaw); k.bx(0, 1.9 - (f ? 0 : 1), 0, 0.42, f ? 4.1 : 6, 0.42, CONC, 0.95); if (f === levels.length - 1) { for (const [a, b] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) k.rod([a, 4, b], [a, 5.2, b], 0.018, RUST, 0.8, 0.3, 4) } } }) }
    const a = B.obra1, b = B.obra2, y1 = max(...a.map((q) => H(...q))) - 0.2, y2 = max(...b.map((q) => H(...q))) - 0.2, half = [a[0], lerp(a[0], a[1], 0.62), lerp(a[3], a[2], 0.62), a[3]]
    frame(a, y1, [a, a, half], 7.6, 0.136); frame(b, y2, [b, [b[0], b[1], b[2], b[3], b[10], b[11]].filter(Boolean)], 7.2, 0.136)
    // núcleos de escalera, encofrados, barandillas de seguridad y andamio
    for (const [x, z, yy] of [[84, 1306, y1], [133, 1300, y1], [80, 1350, y2], [148, 1340, y2]]) { at(x, yy, z, 0.136); for (const e of [-1, 1]) { k.bx(e * 2.6, 6.6, 0, 0.3, 14.6, 5.4, CONC, 0.95); k.bx(0, 6.6, e * 2.6, 5.4, 14.6, 0.3, CONC, 0.95) } obs.circle(X + x, Z + z, 3, yy + 13, { kind: 'wall' }) }
    edges(ring(half), (p, q, L, yaw) => { const c = lerp(p, q, 0.5); at(c[0], y1 + 12.3, c[1], yaw); for (const h of [0.55, 1.05]) k.bx(0, h, 0, L, 0.05, 0.05, OCHRE, 0.6); for (let u = -L / 2; u <= L / 2; u += 2.4) k.bx(u, 0.55, 0, 0.05, 1.1, 0.05, RED, 0.6) })
    edges(ring(a), (p, q, L, yaw, i) => { solid([p, q], y1 - 3, y1 + 4); if (L < 60 || (p[1] + q[1]) / 2 > 1310) return; const c = lerp(p, q, 0.5); at(c[0], y1, c[1], yaw); for (let u = -L / 2; u <= L / 2; u += 2.5) for (const v of [0.4, 1.4]) k.rod([u, -1, v], [u, 9.6, v], 0.035, STEEL, 0.5, 0.6, 5); for (const h of [2, 4, 6, 8]) { k.bx(0, h, 0.9, L, 0.06, 0.95, hex(0xa07c46), 0.9); k.bx(0, h + 1, 1.42, L, 0.05, 0.05, STEEL, 0.5, 0.6); k.bx(0, h + 0.5, 1.42, L, 0.04, 0.04, STEEL, 0.5, 0.6) } k.bx(L * 0.18, 4.8, 1.52, L * 0.56, 8.4, 0.02, hex(0x3f7f63), 0.95) })
    solid(b, y2 - 3, y2 + 4)
    // dos grúas torre de celosía
    const crane = (x, z, h, reach, turn) => {
      const y = H(x, z), w = 0.85; at(x, y, z, 0.3); k.bx(0, 0, 0, 5, 1.4, 5, CONC2, 0.95); for (const a of [-w, w]) for (const b of [-w, w]) k.bx(a, h / 2, b, 0.16, h, 0.16, OCHRE, 0.55, 0.2)
      for (let i = 0; i < h - 1; i += 1.7) { const s = (i / 1.7) % 2 < 1 ? 1 : -1; for (const e of [-w, w]) { k.rod([-w * s, i, e], [w * s, i + 1.7, e], 0.05, OCHRE, 0.55, 0.2, 4); k.rod([e, i, -w * s], [e, i + 1.7, w * s], 0.05, OCHRE, 0.55, 0.2, 4) } }
      at(x, y + h, z, turn); k.rod([0, 0, 0], [0, 0.7, 0], 1.5, DARK, 0.6, 0.3, 14); const T2 = 1.35; for (const e of [-0.65, 0.65]) k.bx(reach / 2 - 6, 0.9, e, reach + 13, 0.13, 0.13, OCHRE, 0.55, 0.2); k.bx(reach / 2 - 1, 0.9 + T2, 0, reach + 2, 0.13, 0.13, OCHRE, 0.55, 0.2)
      for (let u = 0; u < reach - 1.5; u += 1.5) for (const e of [-0.65, 0.65]) { k.rod([u, 0.9, e], [u + 0.75, 0.9 + T2, 0], 0.04, OCHRE, 0.55, 0.2, 4); k.rod([u + 0.75, 0.9 + T2, 0], [u + 1.5, 0.9, e], 0.04, OCHRE, 0.55, 0.2, 4) }
      for (const [a, b] of [[-0.6, 0], [0.6, 0]]) k.rod([a, 0.9, b], [0, 7, 0], 0.1, OCHRE, 0.55, 0.2, 5); k.rod([0, 7, 0], [reach * 0.62, 2.3, 0], 0.035, DARK, 0.6, 0.4, 4); k.rod([0, 7, 0], [-11, 1.1, 0], 0.035, DARK, 0.6, 0.4, 4); for (let i = 0; i < 3; i++) k.bx(-11 + i * 1.1, -0.3, 0, 0.9, 2.6, 1.5, CONC2, 0.95)
      k.bx(1.2, -0.2, 1.5, 1.7, 2, 1.4, hex(0xe9e6da), 0.5); k.bx(1.5, 0, 1.6, 1.4, 1.1, 1.42, GLASS, 0.1, 0.3); const u = reach * 0.55; k.bx(u, 0.6, 0, 1.6, 0.3, 1.3, DARK, 0.6, 0.3); for (const e of [-0.2, 0.2]) k.rod([u, 0.5, e], [u, -h * 0.42, e], 0.02, DARK, 0.6, 0.4, 3); k.bx(u, -h * 0.42 - 0.3, 0, 0.5, 0.7, 0.5, OCHRE, 0.6); k.bx(u, -h * 0.42 - 2, 0, 5, 0.25, 0.7, RUST, 0.8); for (const e of [-2, 2]) k.rod([u, -h * 0.42 - 0.6, 0], [u + e, -h * 0.42 - 1.9, 0], 0.02, DARK, 0.6, 0.4, 3); obs.circle(X + x, Z + z, 2.6, y + 3, { kind: 'wall' })
    }
    crane(97, 1331, 41, 46, 0.5); crane(104, 1398, 33, 38, -2.1)
  }

  const m = wall.mesh(facade(), scene); m.geometry.setAttribute('bay', new T.Float32BufferAttribute(bay, 3)); if (teja.i.length) teja.mesh(tiles(), scene); k.done(scene)
}
