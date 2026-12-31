// Conversación antes de cada capítulo: la cámara va al coche (o a la persona) de quien habla y sus frases salen abajo, con su retrato.
import * as T from '../../lib/three.module.js'
import { Pico } from './pico.js'
import { Cine } from './cine.js'
import { GENTE, cara } from './personajes.js'
import { VEUS } from './veus.js'
const { min, max, hypot, sin, cos, atan2, PI } = Math, $ = (i) => document.getElementById(i)
const dura = (t) => max(1.25 + t.length * 0.055, (VEUS[t]?.[1] || 0) + 0.55), GESTO = { polikeo: ['cafe', 'flipa', 'tira'], pico: ['buah', 'cuenta', 'vamos'] }, hechas = {}
export const FIG = new Set(['polikeo', 'pico']) // quien tiene figura propia
let fig = null
export class Charla {
  // frases: [quién, texto]; de(quién): { p, yaw, dim } de su coche, si está en pista; otros(): los demás coches, para no taparse; aviso(n): empieza la frase n
  constructor({ scene, W, c, mision, frases, de, otros, aviso, fin }) {
    Object.assign(this, { scene, W, c, m: mision, f: frases, de, otros, aviso, fin, t: 0, n: -1, V: new T.Vector3(), L: new T.Vector3() }); document.body.classList.add('cine'); $('cine').hidden = false; $('cineQ').hidden = $('cineD').hidden = true; $('cineNegro').style.opacity = 1; this.pinta(null)
    const q = mision && frases.find((l) => FIG.has(l[0]))?.[0]; this.lista = true
    if (q && FIG.has(q)) { this.lista = false; Cine.prototype.sitio.call(this); (hechas[q] ? Promise.resolve(hechas[q]) : Pico.crea(q === 'pico' ? {} : { quien: q })).then((f) => { hechas[q] = f; if (this.cerrada) return; fig = f; this.quien = q; f.moto.visible = false; f.g.position.set(0, 0, 0); f.fig.position.set(this.p.x, this.p.y, this.p.z); f.fig.rotation.y = atan2(this.p.ux, this.p.uz); f.v = {}; f.habla = f.risa = 0; f.gesto = GESTO[q][0]; f.mira.set(c.p[0], c.p[1] + 1, c.p[2]); for (let i = 0; i < 40; i++) f.update(0.05); scene.add(f.g); f.g.visible = true; this.lista = true; this.t = 0 }).catch((e) => { console.warn('Sin figura:', e); this.lista = true }) }
  }
  pinta(l) { const e = $('cineT'); e.classList.toggle('dialogo', !!l); e.hidden = !l; e.textContent = ''; if (!l) return; e.innerHTML = cara(l[0]) + '<b></b><span></span>'; e.querySelector('b').textContent = GENTE[l[0]].n; e.querySelector('b').style.color = 'var(--km)'; e.querySelector('span').textContent = l[1] }
  // el mejor ángulo libre alrededor de un coche: de frente y algo ladeado
  angulo({ p, yaw, dim }, k, lista = [0.55, -0.55, 0.85, -0.85, 0.2, -0.2, 1.25, -1.25, 2.3, -2.3]) {
    const { W } = this, R = max(4.6, dim[2] * 1.28); let best = -1e9, out = 0
    const tapan = [...(this.otros?.() || []).filter((o) => hypot(o.p[0] - p[0], o.p[2] - p[2]) > 1).flatMap((o) => [-1.2, 1.2].map((e) => [o.p[0] + sin(o.yaw) * e, o.p[2] + cos(o.yaw) * e, 1.9])), ...(W.life?.people?.list || []).filter((o) => hypot(o.x - p[0], o.z - p[2]) < 12).map((o) => [o.x, o.z, 1])]
    for (const g of lista) {
      const a = yaw + PI + g; let q = -Math.abs(g) * 0.35 + (g > 0 === (k % 2 === 0) ? 0.3 : 0)
      for (const r of [0.6, 1]) { const x = p[0] + sin(a) * R * r, z = p[2] + cos(a) * R * r, o = W.obstacles(x, z), h = W.terrain.floor(x, z, 5, p[1] + 1); if (Math.abs(h - p[1]) > 1.1) q -= 3; if (W.terrain.roof(x, z, p[1] + 0.6) - p[1] < 1.6) q -= 3; for (const e of o.circles) if (!e.gone && e.top > p[1] + 0.6 && hypot(e.x - x, e.z - z) < e.r + 0.7) q -= 2; for (const e of o.boxes || []) if (hypot(e.x - x, e.z - z) < e.L + 0.5) q -= 2; for (const s of o.segs) { if (s.top < p[1] + 0.9) continue; const f = max(0, min(1, ((x - s.ax) * (s.bx - s.ax) + (z - s.az) * (s.bz - s.az)) / s.len ** 2)); if (hypot(x - s.ax - (s.bx - s.ax) * f, z - s.az - (s.bz - s.az) * f) < 0.7) q -= 2 } }
      // ni dentro del coche de al lado ni con un peatón delante
      for (const r of [0.6, 0.8, 1]) { const x = p[0] + sin(a) * R * r, z = p[2] + cos(a) * R * r; for (const e of tapan) if (hypot(e[0] - x, e[1] - z) < e[2]) q -= 2 }
      if (q > best) { best = q; out = a }
    }
    return out
  }
  camara(cam, dt) {
    this.t += dt; if (!this.lista) { if (this.t > 10) this.lista = true; return } const N = $('cineNegro'), f = this.f; let t = this.t, i = 0; while (i < f.length && t > dura(f[i][1])) t -= dura(f[i++][1]); if (i >= f.length) return this.acaba()
    const D = dura(f[i][1]), { V, L } = this
    if (i !== this.n) { this.n = i; this.pinta(f[i]); this.aviso?.(i); const yo = { p: this.c.p, yaw: atan2(this.c.R[2], this.c.R[8]), dim: this.c.spec.dim }; this.con = fig && f[i][0] === this.quien ? null : this.de?.(f[i][0]) || yo; if (this.con) this.a = this.angulo(this.con, i); else fig.gesto = GESTO[this.quien][min(i, 2)] }
    const k = t / D, ancho = min(1, cam.aspect / 1.5), lejos = 1 + (1 - ancho) * 0.7; let fov
    if (this.con) { const { p, dim } = this.con, a = this.a + (i % 2 ? -1 : 1) * 0.16 * (k - 0.5), r = max(4.6, dim[2] * 1.28) * (1.04 - 0.1 * k) * lejos; V.set(p[0] + sin(a) * r, p[1] + 1.05 + 0.25 * (i % 2), p[2] + cos(a) * r); L.set(p[0], p[1] + dim[1] * 0.42, p[2]); fov = 44 }
    else { const p = this.p, s = i % 2 ? -1 : 1, r = (i % 2 ? 1.5 : 2.1) - 0.15 * k; V.set(p.x + p.ux * r * lejos - p.uz * 0.4 * s, p.y + 1.62, p.z + p.uz * r * lejos + p.ux * 0.4 * s); L.set(p.x, p.y + (i % 2 ? 1.62 : 1.45), p.z); fov = i % 2 ? 34 : 40; Cine.prototype.fuera.call(this, V) }
    V.y = min(max(V.y, this.W.terrain.floor(V.x, V.z, 5, V.y) + 0.4), this.W.terrain.roof(V.x, V.z, V.y - 0.6) - 0.25) + 0.005 * sin(this.t * 1.7)
    cam.position.copy(V); cam.lookAt(L); cam.rotateZ(0.006 * sin(this.t * 1.1)); cam.fov = min(80, fov * (1 + (1 - ancho) * 0.3)); cam.near = 0.3; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    if (fig && this.quien) { const h = f[i][0] === this.quien && k < 0.85; fig.habla = h ? 1 : 0; if (h) fig.mira.copy(V); else fig.mira.set(this.c.p[0], this.c.p[1] + 1, this.c.p[2]); fig.update(dt) }
    N.style.opacity = this.t < 0.4 ? 1 - this.t / 0.4 : i === f.length - 1 && t > D - 0.3 ? min(1, (t - D + 0.3) / 0.3) : 0
  }
  acaba() { if (this.cerrada) return; this.cerrada = true; document.body.classList.remove('cine'); $('cine').hidden = true; this.pinta(null); if (fig) { fig.habla = 0; fig.gesto = this.quien === 'polikeo' ? 'cafe' : 'quieto' } this.fin() }
}
export function despide(dt, c) { if (!fig?.g.parent) return; const f = fig.fig.position, d = hypot(c.p[0] - f.x, c.p[2] - f.z); if (d > 90) return recoge(); if (d < 2.1) { const k = (2.1 - d) / (d || 1); f.x -= (c.p[0] - f.x) * k; f.z -= (c.p[2] - f.z) * k } fig.mira.set(c.p[0], f.y + 1.3, c.p[2]); fig.update(dt) }
export const recoge = () => { fig?.g.removeFromParent(); fig = null }
