// Encargos con varias paradas: recoger muelles por el campus, hablar con testigos, cruzar puntos a toda velocidad, llevar una carga que no admite golpes o llegar con la batería justa.
// Cada parada es una Mision (círculo, ruta e icono); aquí se encadenan y se vigila lo que lo puede estropear. Los datos de cada uno están en historia.js
import * as T from '../../lib/three.module.js'
import { CARS } from '../cars/specs.js'
import { GENTE } from './personajes.js'
import { Mision, SITIOS, punto } from './misiones.js'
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
  constructor(scene, W, m, { modelo, dice, avisa, suena }) {
    averia(W); for (const p of [...m.pasos, m.de[0]]) punto(W, p); Object.assign(this, { scene, W, m, dice, avisa, suena, encargo: true, paso: 0, golpes: 0, gasto: 0, t: 0, g0: 0, quien: null, gente: [], cosas: [] })
    for (const [p, id] of Object.entries(m.con || {})) this.espera(p, id, modelo)
    if (m.cosa === 'muelle') for (const p of m.pasos) { const q = W.sitios[p], o = muelle(0xd9a11e); o.position.set(q.x, q.y + 0.35, q.z); scene.add(o); this.cosas.push(o) }
    this.abre()
  }
  abre() {
    const { m, W } = this, a = m.pasos[this.paso], n = m.pasos.length; this.act?.dispose(); this.act = new Mision(this.scene, W, { ...m, a, de: [this.paso ? m.pasos[this.paso - 1] : m.de[0]] }, 0); const s = SITIOS[a], ic = m.icono || s.icono, q = m.con?.[a]
    this.act.s = { ...s, icono: ic, n: m.cosa ? `${m.cosa === 'muelle' ? 'Muelle' : 'Punto'} ${this.paso + 1} de ${n}` : q && a !== 'tom' ? `${GENTE[q].n} · ${s.n}` : m.carga && n === 1 ? (a === 'tom' ? 'Serragalliners' : s.n) : s.n, espera: q ? `Hablas con ${GENTE[q].n}` : s.espera, hecho: s.hecho === '¡Tom a bordo!' ? '¡Aquí está!' : s.hecho }
    if (ic !== s.icono) this.act.cambia(ic); if (m.toca) this.act.bar.visible = false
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
  get avance() { const n = this.m.pasos.length; return (this.paso + max(0, 1 - this.act.falta / (this.largo ||= this.act.falta || 1))) / n }
  get aviso() { return this.m.kmh ? `Pasa a más de ${this.m.kmh}` : this.m.toca ? 'Pásale por encima' : '' }
  get carga() { return max(0, this.m.bateria - this.gasto) }
  get extra() { const { m } = this; return m.aguante ? `golpes ${this.golpes}/${m.aguante}` : m.bateria ? `batería ${this.carga.toFixed(1).replace('.', ',')} %` : '' }
  // lo que puntúa: golpes, tanto por ciento de batería gastada o segundos
  nota(t) { return this.m.m[0] === 0 ? this.golpes : this.m.bateria ? Math.round((100 * this.gasto) / this.m.bateria) : t }
  coche(id) { const o = this.gente.find((q) => q.id === id); return o ? { p: [o.x, o.y, o.z], yaw: o.yaw, dim: o.spec.dim } : null }
  golpe(v) {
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
    let ok = ya; if (m.toca) { const cerca = this.act.d < (m.kmh ? 6.5 : 4.2) && abs(c.p[1] - this.act.q.y) < 3; ok = cerca && (!m.kmh || v * 3.6 >= m.kmh); if (cerca && !ok && !this.avisado) this.avisa(`Ibas a ${Math.round(v * 3.6)}: hacen falta ${m.kmh}`, true); this.avisado = cerca && !ok }
    if (!ok) return false; const a = m.pasos[this.paso]; if (m.di?.[a]) this.dice(...m.di[a]); if (this.paso + 1 >= m.pasos.length) { this.cosas.forEach((o) => (o.visible = false)); return true }
    if (m.cosa) this.avisa(m.cosa === 'muelle' ? '¡Otro muelle!' : `¡${Math.round(v * 3.6)} km/h!`); this.suena(); this.paso++; this.largo = 0; this.abre(); this.largo = this.act.falta; return false
  }
  dispose() {
    this.fuera = true; this.act.dispose(); const l = this.W.life?.people?.list; for (const o of this.gente) { o.contactos.dispose(); o.M?.root.removeFromParent(); const i = l?.indexOf(o.persona) ?? -1; if (i >= 0) l.splice(i, 1) }
    for (const o of this.cosas) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose() }
  }
}
