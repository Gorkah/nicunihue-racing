// Escena de Pico antes de cada encargo: dónde se pone, planos de cámara, subtítulos y voz. main.js la enciende al salir del menú.
import * as T from '../../lib/three.module.js'
import { Pico, carga } from './pico.js'
const { min, max, hypot, sin, cos, atan2, PI } = Math, $ = (i) => document.getElementById(i)
// [frase, gesto, sonrisa]
export const FRASES = {
  vila: [['Buah, cómo me apetece mucho un café…', 'buah', 0.2], ['Venga, vamos a la cafetería de la Vila.', 'senala', 0.7]],
  maquina: [['Buah, cómo me apetece mucho un café…', 'buah', 0.2], ['Vamos a las máquinas de la Cívica, tira.', 'senala', 0.7]],
  quedada: [['Buah, loco… ¡hay quedada en Stradi!', 'cuenta', 0.8], ['Vamos, que ya están todos allí.', 'vamos', 1]]
}
export const prepara = () => carga().catch(() => {})
const dura = (t) => 0.9 + t.length * 0.058
let pico = null
export class Cine {
  // o: escena, mundo, misión, coche, voz (función o nada), al terminar
  constructor({ scene, W, mision, c, voz, fin }) {
    this.W = W; this.m = mision; this.c = c; this.voz = voz; this.fin = fin; this.t = 0; this.i = -1; this.f = FRASES[mision.m.id]; this.V = new T.Vector3(); this.L = new T.Vector3(); this.scene = scene
    document.body.classList.add('cine'); $('cine').hidden = false; this.texto(''); $('cineNegro').style.opacity = 1; this.sitio()
    const monta = (p) => { pico = p; if (this.cerrada) return; scene.add(p.g); this.pon(); this.lista = true; this.t = 0 }
    pico ? monta(pico) : Pico.crea().then(monta).catch((e) => { console.warn('Sin cinemática:', e); this.acaba() })
  }
  // un hueco libre junto al coche, fuera de su camino, para él y para la moto
  sitio() {
    const { W, c, m } = this, R = c.R, fx = -R[2], fz = -R[8], l = hypot(fx, fz) || 1, F = [fx / l, fz / l], D = [-F[1], F[0]], [x, y, z] = c.p, gente = W.life?.people?.list || [], H = (a, b) => W.terrain.floor(a, b, 5, y + 0.8)
    const seg = (a, b, s) => { const f = max(0, min(1, ((a - s.ax) * (s.bx - s.ax) + (b - s.az) * (s.bz - s.az)) / s.len ** 2)); return hypot(a - s.ax - (s.bx - s.ax) * f, b - s.az - (s.bz - s.az) * f) }
    const libre = (a, b, r) => { let q = 9; const o = W.obstacles(a, b), h = H(a, b); if (Math.abs(h - y) > 0.55) return -9; for (const e of o.circles) if (!e.gone && e.top > h + 0.1) q = min(q, hypot(e.x - a, e.z - b) - e.r - r); for (const e of o.segs) if (e.top > h + 0.1 && e.bot < h + 1.8) q = min(q, seg(a, b, e) - r); for (const e of o.boxes) { if (e.top < h || e.bot > h + 2) continue; const u = Math.abs((a - e.x) * e.fx + (b - e.z) * e.fz) - e.L, v = Math.abs(-(a - e.x) * e.fz + (b - e.z) * e.fx) - e.W; q = min(q, hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - r) } for (const p of gente) q = min(q, hypot(p.x - a, p.z - b) - 0.4 - r); return q }
    const via = m.l || [], sol = W.sunDir || { x: 0, z: 0 }; let best = -1e9
    for (const lado of [1, -1]) for (let f = -1; f <= 5; f += 0.5) for (let s = 2.7; s <= 4.7; s += 0.4) for (const giro of [-0.9, -0.45, 0, 0.45, 0.9]) {
      const a = x + F[0] * f + D[0] * lado * s, b = z + F[1] * f + D[1] * lado * s, vx = x + F[0] * 0.6 - a, vz = z + F[1] * 0.6 - b, d = hypot(vx, vz), ux = vx / d, uz = vz / d, ca = cos(giro), sa = sin(giro), ex = -ux * ca + uz * sa, ez = -uz * ca - ux * sa // la moto, detrás de él
      const mx = a + ex * 1.35, mz = b + ez * 1.35, p1 = libre(a, b, 0.35), p2 = libre(mx, mz, 0.95), cam = libre(a + ux * 1.9, b + uz * 1.9, 0.15); let k = min(p1, 0.8) + min(p2, 0.6) * 1.2 + min(cam, 0.3) - s * 0.12 - Math.abs(f - 1.5) * 0.06 + 0.45 * (ux * sol.x + uz * sol.z); if (p1 < 0) k -= 5; if (p2 < 0) k -= 3; for (let i = 1; i < min(via.length, 14); i++) if (hypot(via[i][0] - a, via[i][1] - b) < 2.3 || hypot(via[i][0] - mx, via[i][1] - mz) < 2.3) { k -= 2; break }
      if (k > best) { best = k; this.p = { dc: d, x: a, z: b, y: H(a, b), ux, uz, mx, mz, my: H(mx, mz), k: +k.toFixed(2), p2 } }
    }
    const p = this.p, h = p.dc * 0.35; p.lado = [1, -1].map((e) => [Math.min(...[4.8, 3.9, 3, 2.1].map((r) => min(0.6, libre(p.x + p.ux * h - p.uz * e * r, p.z + p.uz * h + p.ux * e * r, 0.35)))) + 0.4 * e * (-p.uz * sol.x + p.ux * sol.z), e]).sort((a, b) => b[0] - a[0])[0][1] // desde qué lado se ve a los dos
  }
  pon() {
    const p = this.p, f = pico.fig, m = pico.moto, yaw = atan2(p.ux, p.uz); pico.g.position.set(0, 0, 0); f.position.set(p.x, p.y, p.z); f.rotation.y = yaw; pico.v = {}; pico.habla = pico.risa = 0; pico.gesto = 'quieto'; pico.g.visible = true
    m.visible = p.p2 > -0.35; m.position.set(p.mx, p.my, p.mz); m.rotation.set(0, yaw + PI / 2 - 0.35, 0.12, 'YXZ'); for (let i = 0; i < 40; i++) pico.update(0.05)
  }
  texto(t) { $('cineT').textContent = t; $('cineT').hidden = !t }
  dice(i) { if (this.i === i) return; this.i = i; const f = this.f[i]; if (!f) { pico.habla = 0; this.texto(''); return } this.texto(f[0]); pico.gesto = f[1]; pico.risa = f[2]; this.voz?.(f[0], i > 0) }
  // coloca la cámara y devuelve true cuando ha acabado
  camara(cam, dt) {
    const N = $('cineNegro'); if (!this.lista) { this.t += dt; if (this.t > 12) this.acaba(); return }
    this.t += dt; const t = this.t, d1 = dura(this.f[0][0]), d2 = dura(this.f[1][0]), A = 2.1, B = A + d1, C = B + d2, D = C + 2.1, p = this.p, { V, L } = this, ancho = min(1, cam.aspect / 1.5), lejos = 1 + (1 - ancho) * 0.75
    const S = [-p.uz, p.ux], pt = (o, a, b, y) => o.set(p.x + p.ux * a + S[0] * b, p.y + y, p.z + p.uz * a + S[1] * b), e = (f) => f * f * (3 - 2 * f); let fov, plano, q = 0
    if (t < A) { plano = 0; const f = e(t / A); const h = p.dc * 0.35; pt(V, h + 0.5 - 0.6 * f, p.lado * (4.9 - 1.1 * f) * lejos, 0.5 + 0.7 * f); pt(L, h * (1 - 0.35 * f), 0, 0.85 + 0.2 * f); fov = 46; q = t / A }
    else if (t < B) { plano = 1; const f = (t - A) / d1; pt(V, (1.42 - 0.16 * f) * lejos, 0.42 - 0.1 * f, 1.66); pt(L, 0, 0.02, 1.665); fov = 33 }
    else if (t < C) { plano = 2; const f = (t - B) / d2; pt(V, (2.15 - 0.2 * f) * lejos, -0.95 + 0.25 * f, 1.35); pt(L, 0, 0.06, 1.38); fov = 38 }
    else { plano = 3; const s = this.m.q, f = min(1, (t - C) / 2.1), a = s.mira ? [s.mira[0] - s.x, s.mira[1] - s.z] : [0, 1], l = hypot(...a) || 1, n = [a[0] / l, a[1] / l], g = 5.4 - 0.9 * f; let x = s.x - n[0] * g * 0.6 - n[1] * g * 0.75, z = s.z - n[1] * g * 0.6 + n[0] * g * 0.75; if (s.vista) [x, z] = [s.vista[0] + (s.x - s.vista[0]) * 0.12 * f, s.vista[1] + (s.z - s.vista[1]) * 0.12 * f]; V.set(x, s.y + 2.1, z); L.set(s.x + n[0] * 1.6, s.y + 1.15, s.z + n[1] * 1.6); fov = 54 }
    if (plano !== this.plano) { this.plano = plano; $('cineQ').hidden = plano !== 0; $('cineD').hidden = plano !== 3; if (plano === 3) $('cineD').innerHTML = `<b>${this.m.s.n}</b><span>${(this.m.falta / 1000).toFixed(1).replace('.', ',')} km · por donde quieras, lo antes posible</span>`; if (plano === 1) this.dice(0); if (plano === 2) this.dice(1); if (plano === 3) this.dice(9) } if (plano === 1 && t > B - 0.35) pico.habla = 0; else if (plano === 1 || plano === 2) pico.habla = t > C - 0.4 ? 0 : 1; else pico.habla = 0
    N.style.opacity = t < 0.45 ? 1 - t / 0.45 : t > D - 0.3 ? min(1, (t - D + 0.3) / 0.3) : 0
    if (plano === 1 || plano === 2) { const d = hypot(V.x - p.x, V.z - p.z); this.fuera(V); fov *= d / hypot(V.x - p.x, V.z - p.z) }
    const roof = this.W.terrain.roof(V.x, V.z, V.y - 0.6); V.y = min(max(V.y, this.W.terrain.floor(V.x, V.z, 5, V.y) + 0.35), roof - 0.25); V.y += 0.006 * sin(t * 1.7); cam.position.copy(V); cam.lookAt(L); cam.rotateZ(0.006 * sin(t * 1.1)); cam.fov = min(80, fov * (1 + (1 - ancho) * 0.3)); cam.near = 0.12; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    pico.mira.set(plano === 0 ? this.c.p[0] : V.x, plano === 0 ? p.y + 1.2 : V.y, plano === 0 ? this.c.p[2] : V.z); pico.update(dt); if (t >= D) this.acaba()
  }
  // la cámara nunca dentro del coche: se acerca a Pico hasta quedar fuera
  fuera(V) { const { c, p } = this, [w, , l] = c.spec.dim; for (let i = 0; i < 20; i++) { const x = V.x - c.p[0], z = V.z - c.p[2], a = Math.abs(x * c.R[0] + z * c.R[6]), b = Math.abs(x * c.R[2] + z * c.R[8]); if (a > w / 2 + 0.3 || b > l / 2 + 0.35) return; V.x += (p.x - V.x) * 0.07; V.z += (p.z - V.z) * 0.07 } }
  acaba() { if (this.cerrada) return; this.cerrada = true; document.body.classList.remove('cine'); $('cine').hidden = true; if (this.lista) { pico.habla = 0; pico.gesto = 'vamos'; pico.risa = 1 } this.fin() }
}
// Después se queda mirando cómo te vas; si el coche le pasa por encima, se aparta de un salto
export function despide(dt, c) {
  if (!pico?.g.parent) return; const f = pico.fig.position, d = hypot(c.p[0] - f.x, c.p[2] - f.z); if (d > 90) return pico.g.removeFromParent()
  if (d < 2.1) { const k = (2.1 - d) / (d || 1); f.x -= (c.p[0] - f.x) * k; f.z -= (c.p[2] - f.z) * k; pico.gesto = 'buah' } const m = pico.moto.position; if (pico.moto.visible && hypot(c.p[0] - m.x, c.p[2] - m.z) < 1.75) pico.moto.visible = false
  if (d > 14) pico.gesto = 'quieto'; pico.mira.set(c.p[0], f.y + 1.3, c.p[2]); pico.update(dt)
}
export const recoge = () => pico?.g.removeFromParent()
