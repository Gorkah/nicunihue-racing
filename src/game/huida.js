// Escena de «On va en Pico?»: Pico pasa de largo, coge el Focus y se va; Polikeo, con el café en la mano, no se lo cree. Voz de Polikeo en catalán.
import * as T from '../../lib/three.module.js'
import { Pico, carga } from './pico.js'
import { Cine } from './cine.js'
import { FRASES_POLI } from './segueix.js'
const { min, max, hypot, sin, atan2, PI } = Math, $ = (i) => document.getElementById(i), sua = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x) }
export const prepara = () => Promise.all([carga(), carga('polikeo')]).catch(() => {})
let poli = null, pico = null
//        hasta, plano
const CORTES = [2.8, 4.5, 6.9, 10.0, 12.7]
export class Huida {
  constructor({ scene, W, mision, c, dice, suena, fin }) {
    Object.assign(this, { scene, W, m: mision, c, dice, suena, fin, t: 0, plano: -1, V: new T.Vector3(), L: new T.Vector3() }); document.body.classList.add('cine'); $('cine').hidden = false; this.texto(''); $('cineNegro').style.opacity = 1; $('cineQ').hidden = $('cineD').hidden = true
    mision.l = mision.tr.l.filter((q, i) => i % 3 === 0); Cine.prototype.sitio.call(this); mision.l = [] // que no se ponga en medio de la salida del Focus
    Promise.all([poli || Pico.crea({ quien: 'polikeo' }), pico || Pico.crea()]).then(([a, b]) => { poli = a; pico = b; if (this.cerrada) return; a.moto.visible = b.moto.visible = false; scene.add(a.g, b.g); a.g.visible = b.g.visible = true; a.g.position.set(0, 0, 0); b.g.position.set(0, 0, 0); this.gira(poli, this.p.x, this.p.z, ...(this.h0 = this.hacia())); this.asienta(poli, 'cafe'); this.anda(0); this.asienta(pico, 'camina'); this.lista = true; this.t = 0 }).catch((e) => { console.warn('Sin cinemática:', e); this.acaba() })
  }
  asienta(p, g) { p.v = {}; p.habla = p.risa = 0; p.gesto = g; for (let i = 0; i < 40; i++) p.update(0.05) }
  hacia() { const a = this.m.x - this.p.x, b = this.m.z - this.p.z, l = hypot(a, b) || 1; return [a / l, b / l] } // de Polikeo al Focus
  gira(p, x, z, ux, uz) { p.fig.position.set(x, this.W.terrain.floor(x, z, 5, this.c.p[1] + 0.8), z); p.fig.rotation.y = atan2(ux, uz) }
  // Pico va por el lado del conductor hasta la puerta
  anda(t) { const d = 6.4, e = min(1, (1.5 * t + 1.6) / d), [x, z, tx, tz] = this.m.en(this.m.S0 - d + d * e + 0.15, -1.62); this.gira(pico, x, z, tx, tz); pico.fase = (e * d * PI) / 0.74; pico.gesto = e < 1 ? 'camina' : 'abre' }
  texto(t) { $('cineT').textContent = t; $('cineT').hidden = !t }
  di(f) { this.texto(FRASES_POLI[f]); this.dice(f) }
  camara(cam, dt) {
    if (!this.lista) { this.t += dt; if (this.t > 12) this.acaba(); return } this.t += dt; const t = this.t, D = CORTES[4] + 0.3, i = CORTES.findIndex((q) => t < q), n = i < 0 ? 4 : i, t0 = n ? CORTES[n - 1] : 0, q = t - t0, f = sua(q / (CORTES[n] - t0)), { V, L, m, p } = this, S = m.S0, ancho = min(1, cam.aspect / 1.5), lejos = 1 + (1 - ancho) * 0.6; let fov
    const via = (o, s, u, y) => { const [x, z] = m.en(s, u); o.set(x, this.W.terrain.floor(x, z, 5, this.c.p[1] + 0.8) + y, z) }, [hx, hz] = this.hacia(), y0 = poli.fig.position.y, pt = (o, a, b, y, ux = hx, uz = hz) => o.set(p.x + ux * a - uz * b, y0 + y, p.z + uz * a + ux * b)
    if (n !== this.plano) { this.plano = n; this.texto(''); $('cineQ').hidden = n !== 0 && n !== 3; $('cineQ').innerHTML = `<b>${n === 3 ? 'Polikeo' : 'Pico'}</b>`; pico.g.visible = n === 0; if (n === 1) this.suena(); if (n === 2) { m.sale = true; this.di('onvas'); poli.gesto = 'flipa' } if (n === 3) { this.di('perque'); poli.gesto = 'flipa' } if (n === 4) { this.di('segueix'); this.gira(poli, p.x, p.z, p.ux, p.uz); poli.gesto = 'tira' } }
    if (n === 0) { this.anda(q); via(V, S - 9.6 + 1.6 * f, -0.5 - 0.5 * f, 1.35); via(L, S - 1, -0.7, 1.05); fov = 44 }
    else if (n === 1) { via(V, S + 6.4 - 0.7 * f, -1.5 + 0.5 * f, 0.62); via(L, S + 1.4, -0.1, 0.72); fov = 42; m.luces(q > 0.45, false) }
    else if (n === 2) { pt(V, -1.75 + 0.2 * f, 0.62, 1.72); pt(L, 7, -0.3, 1.0); fov = 50 }
    else if (n === 3) { pt(V, (1.5 - 0.25 * f) * lejos, 0.34 - 0.12 * f, 1.68, ...this.h0); pt(L, 0, 0.02, 1.66, ...this.h0); fov = 34 }
    else { pt(V, (2.0 - 0.15 * f) * lejos, -0.6 + 0.2 * f, 1.5, p.ux, p.uz); pt(L, 0, 0.05, 1.44, p.ux, p.uz); fov = 38 }
    if (m.sale) { const v = min(13, 4.6 * max(0, t - CORTES[1])); m.v = v; m.st = min(S + 42, m.st + v * dt); m.pon(dt); m.luces(true, false) }
    const habla = n === 2 ? q < 1.5 : n === 3 ? q < 2.7 : n === 4 ? q < 2.4 : false; poli.habla = habla ? 1 : 0; poli.risa = n === 4 ? 0.4 : 0; if (n === 4) poli.mira.copy(V); else if (n === 3) pt(poli.mira, 9, -2.5, 1.5, ...this.h0); else poli.mira.set(m.x, y0 + 1.3, m.z)
    if (n > 2) { const d = hypot(V.x - p.x, V.z - p.z); Cine.prototype.fuera.call(this, V); fov *= d / max(0.3, hypot(V.x - p.x, V.z - p.z)) }
    V.y = min(max(V.y, this.W.terrain.floor(V.x, V.z, 5, V.y) + 0.35), this.W.terrain.roof(V.x, V.z, V.y - 0.6) - 0.25) + 0.005 * sin(t * 1.7); cam.position.copy(V); cam.lookAt(L); cam.rotateZ(0.006 * sin(t * 1.1)); cam.fov = min(80, fov * (1 + (1 - ancho) * 0.3)); cam.near = 0.12; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    $('cineNegro').style.opacity = t < 0.4 ? 1 - t / 0.4 : t > D - 0.3 ? min(1, (t - D + 0.3) / 0.3) : 0; poli.update(dt); if (pico.g.visible) { pico.mira.set(m.x, y0 + 1.2, m.z); pico.update(dt) } if (t >= D) this.acaba()
  }
  // al acabar (o al saltarla) el Focus ya está saliendo a la avenida
  acaba() { if (this.cerrada) return; this.cerrada = true; document.body.classList.remove('cine'); $('cine').hidden = true; $('cineQ').innerHTML = '<b>Pico</b>'; pico?.g.removeFromParent(); this.m.adelanta(); if (this.lista) { poli.habla = 0; poli.gesto = 'flipa' } this.fin() }
}
// Polikeo se queda mirando; si le pasas cerca, se aparta
export function despide(dt, c) { if (!poli?.g.parent) return; const f = poli.fig.position, d = hypot(c.p[0] - f.x, c.p[2] - f.z); if (d > 90) return poli.g.removeFromParent(); if (d < 2.1) { const k = (2.1 - d) / (d || 1); f.x -= (c.p[0] - f.x) * k; f.z -= (c.p[2] - f.z) * k } poli.mira.set(c.p[0], f.y + 1.3, c.p[2]); poli.update(dt) }
export const recoge = () => { poli?.g.removeFromParent(); pico?.g.removeFromParent() }
