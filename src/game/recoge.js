// «Tom se ha quedado tirado»: el Battle Bus ha reventado en Serragalliners. Hay que ir a por Tom, parar a su lado y llevarlo a la Vila sin darle golpes.
import * as T from '../../lib/three.module.js'
import { CARS } from '../cars/specs.js'
import { pose } from '../cars/car.js'
import { Car, STEP } from '../phys/car.js'
import { Mision, SITIOS } from './misiones.js'
import { collisions } from './rivals.js?v=5'
const { hypot, abs, max, min, random } = Math, X = -2208, Z = -2336, J = () => random() - 0.5
const SPEC = CARS.find((c) => c.id === 'espace'), BUS = [112, -111, 2.63]
export const AGUANTE = 3
// el sitio donde espera: al lado del coche averiado, por donde se llega desde la avenida
export function averia(W) {
  if (W.sitios.tom) return W.sitios.tom; const x = X + BUS[0], z = Z + BUS[1], dx = 0.83, dz = -0.55, l = hypot(dx, dz), H = (a, b) => W.terrain.floor(a, b, 5, W.terrain.height(a, b) + 1), qx = x + (dx / l) * 5.6, qz = z + (dz / l) * 5.6
  return (W.sitios.tom = { x: qx, z: qz, y: H(qx, qz), r: 4.8, bus: { x, z, yaw: BUS[2], ux: dx / l, uz: dz / l }, H })
}
export class Recogida {
  // modelo: promesa con el Battle Bus; dice(texto): habla Tom; parts: partículas; golpeSuena(): el estallido
  constructor(scene, W, m, k, { modelo, dice, parts, suena, G }) {
    averia(W); Object.assign(this, { scene, W, m, k, dice, parts, suena, recoge: true, golpes: 0, fase: 0, t: 0, calla: 0, bien: 0, humo: 0, quien: null })
    this.act = new Mision(scene, W, m, k); this.contactos = collisions(W, SPEC); const { bus, H } = W.sitios.tom, people = W.life?.people
    this.B = bus; this.persona = people?.add({ x: bus.x + bus.ux * 2.1 - bus.uz * 1.7, z: bus.z + bus.uz * 2.1 + bus.ux * 1.7, y: 0, yaw: Math.atan2(bus.ux, bus.uz), pose: 1, keep: 1, bag: 1, fem: 0, h: 1.03 }); if (this.persona) this.persona.y = H(this.persona.x, this.persona.z) + 0.02
    const g = { n: [0, 1, 0] }; W.ground(bus.x, bus.z, g, 0, H(bus.x, bus.z) + 0.6); this.y = g.h
    modelo.then((M) => {
      if (this.fuera) return; const c = new Car(SPEC, W); c.repair(); c.reset(bus.x, g.h, bus.z, bus.yaw, [...g.n]); c.frozen = false; c.input.brake = c.input.hand = 1; for (let i = 0; i < 1.2 / STEP; i++) c.step(STEP); c.impacts.length = 0; const L = c.lattice, l = SPEC.dim[2]
      for (const a of L.surface) { const y = L.rest[a * 3 + 1], z = L.rest[a * 3 + 2], q = Math.exp(-(((z + l * 0.4) / 0.55) ** 2)) * min(1, y / 0.8); const u = L.rest[a * 3] / SPEC.dim[0]; L.d[a * 3 + 1] += q * (abs(u) < 0.3 ? 0.36 : 0.05) * (0.7 + random() * 0.5); L.d[a * 3 + 2] += q * 0.3 * (0.2 + random()); L.d[a * 3] += q * 0.24 * u + q * 0.14 * J() } L.version++
      pose(c, M); M.def.u.dirt.value = 0.85; this.M = M; this.c0 = c; scene.add(M.root); M.root.visible = true; M.root.updateMatrixWorld(true)
      for (const h of [...(M.lights?.head || []), ...(M.lights?.brake || [])]) h.emissiveIntensity = 0
    }).catch((e) => console.warn('Sin el Battle Bus:', e))
  }
  // lo que miran el marcador, el plano y los menús
  get s() { return this.act.s } get q() { return this.act.q } get l() { return this.act.l } get falta() { return this.act.falta } get d() { return this.act.d } get dentro() { return this.act.dentro } get fill() { return this.act.fill } get hacia() { return this.act.hacia }
  get extra() { return this.fase ? `golpes ${this.golpes}/${AGUANTE}` : '' }
  get coche() { return { p: [this.B.x, this.y, this.B.z], yaw: this.B.yaw, dim: SPEC.dim } }
  capo(y = 1.02) { if (this.M) return new T.Vector3(0, y, -SPEC.dim[2] * 0.37).applyMatrix4(this.M.root.matrixWorld).toArray(); const s = Math.sin(this.B.yaw), c = Math.cos(this.B.yaw), l = SPEC.dim[2] * 0.4; return [this.B.x - s * l, this.y + y, this.B.z - c * l] }
  revienta() { if (this.boom) return; this.boom = true; this.suena?.(); const [x, y, z] = this.capo(), P = this.parts
    for (let i = 0; i < 46; i++) P.add(x + J(), y + J() * 0.3, z + J(), J() * 7, 2 + random() * 5, J() * 7, 4.4, 1.5 + random(), 0.2, 0.8, 0.25 + random() * 0.4, 1.4, 0.25 + random() * 0.35, 0, 1)
    for (let i = 0; i < 60; i++) P.add(x + J(), y, z + J(), J() * 10, 3 + random() * 6, J() * 10, 6, 2.8, 0.6, 1, 0.03, 0, 0.6 + random() * 0.8, 9.8, 1); this.humo = 1.6 }
  golpe(v) {
    if (!this.fase || this.fill > 0.02 || v < 1.6 || this.t < (this.g0 || 0)) return; this.g0 = this.t + 1.4; this.golpes += v > 9 ? 2 : 1; this.bien = 0; this.calla = 0
    if (this.golpes >= AGUANTE) { this.golpes = AGUANTE; this.quien = 'bajado' } else this.di(['Ou shit.', 'Boff… un altre i baixo, eh.'][min(1, this.golpes - 1)])
  }
  di(t, s = 9) { if (this.t < this.calla) return; this.calla = this.t + s; this.dice(t) }
  sube() { this.fase = 1; this.g0 = this.t + 3; const l = this.W.life?.people?.list, i = l?.indexOf(this.persona) ?? -1; if (i >= 0) l.splice(i, 1); this.persona = null; this.act.dispose(); this.act = new Mision(this.scene, this.W, { ...this.m, a: this.m.recoge, de: ['tom'] }, 0); this.act.s = { ...SITIOS.bar, n: 'Lleva a Tom a la Vila', espera: 'Tom se baja' }; this.calla = 0; this.di('Dale, gràcies! A la Vila, i sense cops, sisplau.', 7) }
  update(dt, c, cam, activa) {
    this.t += dt; const B = this.B, cerca = hypot(c.p[0] - B.x, c.p[2] - B.z), e = this.parts; this.contactos.clear()
    if (this.M && cerca < 40) this.contactos.add({ car: this.M.root })
    // humo del capó: negro al principio y luego gris
    if (this.boom && hypot(cam.position.x - B.x, cam.position.z - B.z) < 420) { this.humo = max(0.55, this.humo - dt * 0.12); this.h = (this.h || 0) + dt * 26 * this.humo; while (this.h > 1) { this.h--; const [x, y, z] = this.capo(), g = 0.05 + random() * 0.16 * (2 - this.humo); e.add(x + J() * 0.9, y, z + J() * 0.5, 0.3 + J() * 0.5, 0.5 + random() * 0.7, 0.1 + J() * 0.5, g, g, g * 1.05, 0.4, 0.5, 0.75 + random() * 0.4, 3 + random() * 1.6, -2.6) } }
    if (this.boom && hypot(cam.position.x - B.x, cam.position.z - B.z) < 160) { const [x, y, z] = this.capo(0.98); for (let i = 0; i < (this.humo > 0.6 ? 3 : 1); i++) e.add(x + J() * 0.8, y, z + J() * 0.6, J(), 1 + random() * 1.6, J(), 4.2, 1.4 + random() * 0.8, 0.14, 0.55, 0.12 + random() * 0.14, 0.4, 0.16 + random() * 0.2, 0, 1) }
    this.act.g.visible = activa || !document.body.classList.contains('cine')
    const ya = this.act.update(dt, c, cam, activa); if (!activa) return false
    if (!this.boom) this.revienta()
    if (!this.fase) { if (cerca < 75) this.di('Aquí, aquí! El que fa fum!', 60); if (ya) this.sube(); return false }
    // buena curva: un rato apoyado, fino y sin tocar nada
    const G = abs(c.gforce[0]); if (G > 0.42 && c.speed > 9) this.bien += dt; else { if (this.bien > 1 && !(this.t < (this.g0 || 0))) this.di(random() < 0.5 ? 'Molt clean.' : 'Drippy.', 14); this.bien = 0 }
    return ya
  }
  dispose() { this.fuera = true; this.contactos.dispose(); this.act.dispose(); const l = this.W.life?.people?.list, i = l?.indexOf(this.persona) ?? -1; if (i >= 0) l.splice(i, 1); if (this.M) this.M.root.removeFromParent() }
}
