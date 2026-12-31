// Encargos con varias paradas: recoger muelles por el campus, hablar con testigos, cruzar puntos a toda velocidad, llevar una carga que no admite golpes o llegar con la batería justa.
// Cada parada es una Mision (círculo, ruta e icono); aquí se encadenan y se vigila lo que lo puede estropear. Los datos de cada uno están en historia.js
import * as T from '../../lib/three.module.js'
import { CARS } from '../cars/specs.js'
import { GENTE } from './personajes.js'
import { Mision, RUMBO, SITIOS, chincheta, punto } from './misiones.js'
import { averia } from './recoge.js'
import { collisions } from './rivals.js?v=5'
const { min, max, hypot, abs, sin, cos, PI } = Math
// un muelle de los del Abarth, para los que hay que recoger
function muelle(color) {
  class Helice extends T.Curve { getPoint(t, o = new T.Vector3()) { const a = t * PI * 2 * 5, r = 0.3 - 0.05 * abs(t - 0.5); return o.set(cos(a) * r, t * 1.05, sin(a) * r) } }
  const m = new T.Mesh(new T.TubeGeometry(new Helice(), 110, 0.055, 8), new T.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.28, emissive: color, emissiveIntensity: 0.35 })); m.castShadow = true; return m
}
export class Encargo {
  // modelo(id): promesa con un coche; dice(quién, texto); avisa(texto, mal); suena(): parada cumplida
  constructor(scene, W, m, { modelo, dice, avisa, suena, foto }) {
    averia(W); for (const p of [...m.pasos, m.de[0]]) punto(W, p); Object.assign(this, { scene, W, m, dice, avisa, suena, foto, encargo: true, hechos: new Set(), marcas: new Map(), puntos: 0, racha: 0, alerta: 0, cebo: 0, paso: 0, golpes: 0, gasto: 0, t: 0, g0: 0, quien: null, gente: [], cosas: [] })
    for (const [p, id] of Object.entries(m.con || {})) this.espera(p, id, modelo)
    if (m.cosa === 'muelle') for (const p of m.pasos) { const q = W.sitios[p], o = muelle(0xd9a11e); o.position.set(q.x, q.y + 0.35, q.z); scene.add(o); this.cosas.push(o) }
    this.abre()
  }
  // la parada que toca; si el orden es libre, la que se pida
  abre(a = this.m.pasos[this.paso]) {
    const { m, W } = this, n = m.pasos.length; this.act?.dispose(); this.act = new Mision(this.scene, W, { ...m, a, de: [this.ultima || m.de[0]] }, 0); this.actual = a; const s = SITIOS[a], ic = m.icono || s.icono, q = m.con?.[a]
    this.act.s = { ...s, icono: ic, n: m.libre ? `${GENTE[q].n} · ${this.paso + 1} de ${n}` : m.cosa ? `${{ muelle: 'Muelle', foto: 'Foto' }[m.cosa] || 'Punto'} ${this.paso + 1} de ${n}` : q && a !== 'tom' ? `${GENTE[q].n} · ${s.n}` : m.carga && n === 1 ? (a === 'tom' ? 'Serragalliners' : s.n) : s.n, espera: m.foto ? 'Quieto para la foto' : q ? `Hablas con ${GENTE[q].n}` : s.espera, hecho: s.hecho === '¡Tom a bordo!' ? '¡Aquí está!' : s.hecho }
    if (ic !== s.icono) this.act.cambia(ic); if (m.toca) this.act.bar.visible = false; if (m.foto) this.act.mira(RUMBO[a])
    // las demás paradas también se ven, más pequeñas
    if (m.libre) for (const p of m.pasos) { const fuera = p === a || this.hechos.has(p), o = this.marcas.get(p); if (!fuera && !o) { const e = chincheta(ic, '#c9ced1'); this.scene.add(e); this.marcas.set(p, e) } else if (fuera && o) this.quita(p) }
  }
  quita(p) { const o = this.marcas.get(p); if (!o) return; o.removeFromParent(); o.material.map.dispose(); o.material.dispose(); this.marcas.delete(p) }
  // con el orden libre, manda la parada que tengas más cerca
  elige(c) {
    const L = (p) => { const q = this.W.sitios[p]; return hypot(q.x - c.p[0], q.z - c.p[2]) }; let b = this.actual; for (const p of this.m.pasos) if (!this.hechos.has(p) && (this.hechos.has(b) || L(p) < L(b) * (b === this.actual ? 0.75 : 1))) b = p; if (b !== this.actual) this.abre(b)
  }
  // alguien espera en una parada, con su coche aparcado al lado
  espera(p, id, modelo) {
    const { W, scene } = this, q = W.sitios[p], g = q.coche || (q.bus && { x: q.bus.x, z: q.bus.z, yaw: q.bus.yaw }); if (!g) return; const spec = CARS.find((c) => c.id === GENTE[id].coche), n = { n: [0, 1, 0] }, vx = q.x - g.x, vz = q.z - g.z, l = hypot(vx, vz) || 1, lx = -sin(g.yaw), lz = -cos(g.yaw)
    W.ground(g.x, g.z, n, 0, q.y + 0.7); const o = { id, y: n.h, x: g.x, z: g.z, yaw: g.yaw, spec, contactos: collisions(W, spec) }; this.gente.push(o)
    const px = g.x + (vx / l) * 1.75 + lx * 1.2, pz = g.z + (vz / l) * 1.75 + lz * 1.2, y = W.terrain.floor(px, pz, 5, q.y + 1); o.persona = W.life?.people?.add({ x: px, z: pz, y: y + 0.02, yaw: Math.atan2(vx, vz), pose: 1, keep: 1, bag: 0, fem: 0, h: 1.02 })
    modelo(GENTE[id].coche).then((M) => {
      if (this.fuera || M.root.parent) return; const U = new T.Vector3(...n.n).normalize(), F = new T.Vector3(lx, 0, lz); F.addScaledVector(U, -F.dot(U)).normalize(); const S = new T.Vector3().crossVectors(F, U)
      M.root.position.set(g.x, n.h + 0.012, g.z); M.root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(S, U, F.clone().negate())); for (const h of [...(M.lights?.head || []), ...(M.lights?.brake || [])]) h.emissiveIntensity = 0
      M.root.visible = true; scene.add(M.root); M.root.updateMatrixWorld(true); o.M = M
    }).catch((e) => console.warn('Sin el coche de ' + id + ':', e))
  }
  // lo que miran el marcador, el plano y los menús
  get s() { return this.act.s } get q() { return this.act.q } get l() { return this.act.l } get falta() { return this.act.falta } get d() { return this.act.d } get hacia() { return this.act.hacia } get g() { return this.act.g }
  get dentro() { return !this.m.toca && this.act.dentro } get fill() { return this.m.toca ? 0 : this.act.fill }
  get avance() { const { m } = this; if (m.fum) return this.puntos / m.fum; if (m.cebo) return this.cebo / m.cebo; const n = this.m.pasos.length; return (this.paso + max(0, 1 - this.act.falta / (this.largo ||= this.act.falta || 1))) / n }
  get torcido() { return this.act.torcido } get mal() { return this.m.soroll && this.alerta > 0.03 } get nivel() { return min(1, this.alerta) }
  // si la medalla va por golpes en vez de por tiempo
  get porGolpes() { return this.m.m[0] === 0 || !!this.m.cebo }
  get aviso() { return this.m.foto ? 'Aparca sobre la flecha' : this.m.kmh ? `Pasa a más de ${this.m.kmh}` : this.m.toca ? 'Pásale por encima' : '' }
  get carga() { return max(0, this.m.bateria - this.gasto) }
  get extra() { const { m } = this; return m.fum ? `${Math.min(m.fum, Math.round(this.puntos)).toLocaleString('es')} de ${m.fum.toLocaleString('es')}` : m.soroll ? `ruido ${Math.round(100 * this.nivel)} %` : m.cebo && this.cebo < m.cebo ? `cebo ${Math.floor(this.cebo)}/${m.cebo} s · golpes ${this.golpes}/${m.aguante}` : m.aguante ? `golpes ${this.golpes}/${m.aguante}` : m.bateria ? `batería ${this.carga.toFixed(1).replace('.', ',')} %` : '' }
  // lo que puntúa: golpes, tanto por ciento de batería gastada o segundos
  nota(t) { return this.porGolpes ? this.golpes : this.m.bateria ? Math.round((100 * this.gasto) / this.m.bateria) : t }
  coche(id) { const o = this.gente.find((q) => q.id === id); return o ? { p: [o.x, o.y, o.z], yaw: o.yaw, dim: o.spec.dim } : null }
  golpe(v) {
    if (this.m.soroll && v > 1.5) this.alerta += min(0.35, v * 0.05); if (v > 2 && this.racha > 0) { if (this.racha > 40) this.avisa('Golpe: derrape perdido', true); this.racha = 0 }
    const n = this.m.aguante; if (!n || v < 1.8 || this.t < this.g0 || this.quien) return; this.g0 = this.t + 1.3; this.golpes += v > 9 ? 2 : 1
    if (this.golpes >= n) { this.golpes = n; this.quien = 'roto' } else this.avisa(`${this.m.carga}: ${n - this.golpes === 1 ? 'un golpe más y adiós' : `quedan ${n - this.golpes}`}`, true)
  }
  update(dt, c, cam, activa) {
    this.t += dt; const { m } = this, menu = document.body.classList.contains('cine')
    this.cosas.forEach((o, i) => { o.visible = i >= this.paso; o.rotation.y += dt * 1.8; if (i >= this.paso) o.position.y = this.W.sitios[m.pasos[i]].y + 0.35 + 0.12 * sin(this.t * 2.2 + i) })
    for (const o of this.gente) { o.contactos.clear(); if (o.M && hypot(c.p[0] - o.x, c.p[2] - o.z) < 40) o.contactos.add({ car: o.M.root }) }
    this.act.g.visible = activa || !menu; const ya = this.act.update(dt, c, cam, activa); if (!activa || this.quien) return false; const v = hypot(c.v[0], c.v[2])
    // batería: gasta la potencia que pides, algo el aire y casi nada estar encendido; al frenar o soltar recupera un poco
    if (m.bateria) { const p = c.throttle * (0.3 + min(v, 40) / 14); this.gasto = max(0, this.gasto + dt * (0.004 + 0.085 * p * c.throttle + 0.0000035 * v ** 3 - (c.throttle < 0.05 && v > 4 ? 0.0016 * v * (c.input.brake > 0.1 ? 1.7 : 1) : 0))); if (this.carga < m.bateria * 0.25 && !this.poca) { this.poca = true; this.avisa('Queda poca batería: suelta gas', true) } if (this.carga <= 0) { this.quien = 'seco'; return false } }
    if (m.fum) this.derrapa(dt, c, v); if (m.soroll) this.escucha(dt, c)
    if (m.cebo && this.cebo < m.cebo && this.perseguido && (this.cebo += dt) >= m.cebo) { this.cebo = m.cebo; this.avisa('¡Camino libre! Ahora, a Stradi'); this.suena() }
    if (m.libre) { if ((this.mira0 = (this.mira0 || 0) - dt) < 0) { this.mira0 = 0.5; this.elige(c) } const C = cam.position; for (const [p, o] of this.marcas) { const q = this.W.sitios[p], D = hypot(C.x - q.x, C.z - q.z), f = D > 900 ? 900 / D : 1, s = max(0.6, min(D, 900) * 0.042); o.scale.set(s, s * 1.17, 1); o.position.set(C.x + (q.x - C.x) * f, C.y + (q.y + 2.2 + min(24, D * 0.03) - C.y) * f, C.z + (q.z - C.z) * f) } }
    let ok = ya; if (ok && ((m.fum && this.puntos < m.fum) || (m.cebo && this.cebo < m.cebo))) { if (this.t > (this.falta0 || 0)) { this.falta0 = this.t + 2.5; this.avisa(m.fum ? `Faltan ${Math.ceil(m.fum - this.puntos)} puntos` : `La SPM tiene que perseguirte ${Math.ceil(m.cebo - this.cebo)} s más`, true) } return false } if (m.toca) { const cerca = this.act.d < (m.kmh ? 6.5 : 4.2) && abs(c.p[1] - this.act.q.y) < 3; ok = cerca && (!m.kmh || v * 3.6 >= m.kmh); if (cerca && !ok && !this.avisado) this.avisa(`Ibas a ${Math.round(v * 3.6)}: hacen falta ${m.kmh}`, true); this.avisado = cerca && !ok }
    if (!ok) return false; const a = this.actual; this.hechos.add(a); this.ultima = a; if (m.foto) this.foto?.(SITIOS[a].n); if (m.di?.[a]) this.dice(...m.di[a]); if (this.paso + 1 >= m.pasos.length) { this.cosas.forEach((o) => (o.visible = false)); return true }
    if (m.cosa && !m.libre) this.avisa(m.cosa === 'muelle' ? '¡Otro muelle!' : m.foto ? '¡Foto hecha!' : `¡${Math.round(v * 3.6)} km/h!`); this.suena(); this.paso++; this.largo = 0; m.libre ? this.elige(c) : this.abre(); this.largo = this.act.falta; return false
  }
  // derrape: cuanto más de lado y más rápido, más puntos; se suman al enderezar el coche
  derrapa(dt, c, v) {
    const l = c.inv(...c.v), a = Math.atan2(abs(l[0]), abs(l[2])), de = c.grounded > 1 && v > 4 && a > 0.2; if (de) { const p = v * min(a, 1.1) * dt * 12; this.racha += p; this.puntos = min(this.m.fum, this.puntos + p); this.lado = 0.45 } else if (this.racha > 0 && (this.lado -= dt) < 0) { if (this.racha > 40) this.avisa(this.puntos >= this.m.fum ? '¡Ya tienes los puntos! A Stradi' : `Derrape: +${Math.round(this.racha)}`); this.racha = 0 }
  }
  // ruido: régimen del motor y gas; con un golpe también se enteran
  escucha(dt, c) {
    const s = c.spec, k = max(0, (c.rpm - s.idle) / (s.limit - s.idle)), r = c.tazOn ? 1.4 : k * (0.45 + 0.75 * c.throttle); this.ruido = r; this.alerta = max(0, this.alerta + dt * (r > 0.5 ? (r - 0.5) * 0.75 + 0.06 : -0.13)); if (this.alerta > 0.6 && !this.alto) { this.alto = true; this.avisa('Te van a oír: suelta gas', true) } else if (this.alerta < 0.35) this.alto = false; if (this.alerta >= 1) this.quien = 'oido'
  }
  dispose() {
    this.fuera = true; for (const p of [...this.marcas.keys()]) this.quita(p); this.act.dispose(); const l = this.W.life?.people?.list; for (const o of this.gente) { o.contactos.dispose(); o.M?.root.removeFromParent(); const i = l?.indexOf(o.persona) ?? -1; if (i >= 0) l.splice(i, 1) }
    for (const o of this.cosas) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose() }
  }
}
