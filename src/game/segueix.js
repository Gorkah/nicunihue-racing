// «On va en Pico?»: Pico sale de la quedada con su Focus sin decir nada y hay que seguirlo sin perderlo ni pegarse demasiado.
// Aquí están su coche (guiado por la ruta, con curvas, frenadas y adelantamientos), las distancias y las frases de Polikeo.
import * as T from '../../lib/three.module.js'
import { CARS } from '../cars/specs.js'
import { createCar } from '../cars/car.js'
import { Mision, chincheta } from './misiones.js'
import { collisions, GHOSTS } from './rivals.js?v=5'
import { Blanco } from './poderes.js'
const { min, max, hypot, atan2, abs, sqrt, random } = Math, clamp = (x, a, b) => max(a, min(b, x))
// metros: a menos de `pegado` te acaba viendo; a más de `lejos` se escapa. La zona buena queda en medio
export const DIST = { pegado: 14, lejos: 170, buena: [14, 85] }
export const FRASES_POLI = { onvas: 'Ei, Pico! On vas?', perque: 'Però… per què ha marxat? On va?', segueix: 'Corre, segueix-lo! A veure on va.', perdis: 'No el perdis, no el perdis!', escapa: 'Que se’ns escapa! Accelera!', compte: 'Compte, que ens veurà!', perdut: 'L’hem perdut!', marxat: 'Un cafè? Ha marxat per un cafè?', tenim: 'Mira-te’l, ja és aquí!' }
const CRUCERO = 24
// a quién se sigue y cómo lo llama el marcador
const QUIEN = { pico: { coche: 'focus', n: 'El Focus de Pico' }, vendrell: { coche: 'golfito', n: 'El Golfito de Vendrell' }, lasus: { coche: 'golf', n: 'El 1 of 1' }, tom: { coche: 'espace', n: 'El Battle Bus' } }
// además de seguir a alguien de lejos: `comboi` es ir pegado a él sin tocarlo y `cursa`, llegar antes que él
const RITMO = { comboi: 17, cursa: 18.5 }, JUNTO = 40, SOLO = 65
// Recorrido a un punto por metro, suavizado, con la velocidad que admite cada curva y la frenada que pide la siguiente
export function trazado(l, tope = CRUCERO) {
  const una = (l) => { const o = [l[0]]; let r = 0; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], q = hypot(bx - ax, bz - az); if (q < 1e-6) continue; let t = 1 - r; while (t <= q) { o.push([ax + ((bx - ax) * t) / q, az + ((bz - az) * t) / q]); t += 1 } r = q - (t - 1) } return o }
  l = una(l); const fin = l[l.length - 1]; for (let k = 0; k < 14; k++) l = l.map((q, i) => (i < 3 || i > l.length - 4 ? q : [0, 1].map((e) => { let s = 0; for (let j = -3; j <= 3; j++) s += l[clamp(i + j, 0, l.length - 1)][e]; return s / 7 })))
  l = una(l); l.push(fin); const n = l.length, v = new Float32Array(n), yaw = (i) => atan2(l[min(n - 1, i + 1)][0] - l[max(0, i - 1)][0], l[min(n - 1, i + 1)][1] - l[max(0, i - 1)][1])
  for (let i = 0; i < n; i++) { const d = yaw(min(n - 1, i + 4)) - yaw(max(0, i - 4)), k = abs(atan2(Math.sin(d), Math.cos(d))) / 8; v[i] = min(tope, sqrt((tope > CRUCERO ? 8.2 : 6.6) / max(0.002, k))) } v[n - 1] = 0
  for (let i = n - 2; i >= 0; i--) v[i] = min(v[i], sqrt(v[i + 1] ** 2 + 2 * 4.6)); return { l, v, n }
}
const coches = {} // se construyen una vez y se reutilizan; aparte de los del garaje, por si tú llevas el mismo
export const prepara = (q = 'pico') => { const id = QUIEN[q].coche; return (coches[id] ||= createCar(CARS.find((c) => c.id === id)).catch((e) => { coches[id] = null; throw e })) }
export class Segueix extends Mision {
  // a: destino, distinto cada vez. env.attach pone los reflejos al coche
  constructor(scene, W, m, k, { env, G, dice, toca, a = m.sigue !== 'pico' ? m.a : random() < 0.5 ? 'bar' : 'maquina' }) {
    super(scene, W, { ...m, a }, k); const { coche, n: titulo } = QUIEN[m.sigue]; Object.assign(this, { sigue: true, spec: CARS.find((c) => c.id === coche), G, dice, toca, final: this.s, s: { n: titulo, icono: 'coche', espera: 'Lo tienes' }, visto: 0, perdido: 0, buena: 0, total: 0, modo: m.modo, comboi: m.modo === 'comboi', cursa: m.modo === 'cursa', st: 0, u: 0, v: 0, drift: 0, dir: 1, bot: true, ya: {}, quien: null })
    this.g.visible = false; this.destino = { ...this.q }; this.tr = trazado(this.l, RITMO[m.modo]); this.S0 = 15; this.st = this.S0; this.contactos = collisions(W, G.spec); this.c = new Blanco(this.spec); this.gr = { n: [0, 1, 0] }; this.F = new T.Vector3(); this.U = new T.Vector3(); this.X = new T.Vector3(); this.M4 = new T.Matrix4(); if (!this.cursa) this.l = []
    // para a mirar una o dos veces por el camino: ahí es donde cuesta no echársele encima
    const n = this.tr.n; this.paradas = [0.34 + random() * 0.12, 0.62 + random() * 0.12].map((f) => Math.round(f * n)); this.espera = 0; if (m.modo) this.paradas = []
    this.marca = chincheta('coche', '#e8b923'); this.disc.visible = this.ring.visible = this.cursa; this.bar.visible = false; scene.add(this.marca); this.marca.visible = false; if (this.cursa) { this.g.visible = true; this.s = this.final } else this.q = { x: 0, z: 0, y: 0, r: 5 }
    prepara(m.sigue).then((M) => { if (this.fuera) return; this.car = M.root; this.M = M; if (!M.puesto) { M.puesto = 1; env.attach(M.root) } scene.add(M.root); GHOSTS.add(M.root); M.root.visible = true; this.pon(0); this.luces(this.st > this.S0 + 20, false) }).catch((e) => console.warn('Sin su coche:', e))
    this.pon(0)
  }
  luces(on, freno) { const L = this.M?.lights; if (!L) return; for (const h of L.head) h.emissiveIntensity = on ? 6 : 0; for (const h of L.brake || []) h.emissiveIntensity = freno ? 4 : on ? 1.2 : 0 }
  en(s, u = 0) { const { l, n } = this.tr, i = clamp(s, 0, n - 1.001), k = Math.floor(i), f = i - k, a = l[k], b = l[min(n - 1, k + 1)], p = l[max(0, k - 2)], q = l[min(n - 1, k + 3)], d = hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / d, tz = (q[1] - p[1]) / d; return [a[0] + (b[0] - a[0]) * f - tz * u, a[1] + (b[1] - a[1]) * f + tx * u, tx, tz] }
  // coloca el coche apoyado en el suelo
  pon(dt, giro = 0) {
    const [x, z, tx, tz] = this.en(this.st, this.u), g = this.gr; this.W.ground(x, z, g, 0, (this.y ?? this.destinoY()) + 0.7); this.y = g.h; const { F, U, X, M4 } = this, c = Math.cos(giro), s = Math.sin(giro)
    this.N = this.N || [0, 1, 0]; const e = dt ? 1 - Math.exp(-dt * 9) : 1; for (let i = 0; i < 3; i++) this.N[i] += (g.n[i] - this.N[i]) * e
    U.set(...this.N).normalize(); F.set(tx * c - tz * s, 0, tz * c + tx * s); F.addScaledVector(U, -F.dot(U)).normalize(); X.crossVectors(F, U); M4.makeBasis(X, U, F.clone().negate()); const q = (this.quat ||= new T.Quaternion()).setFromRotationMatrix(M4); if (dt > 0) { this.vx = (x - this.x) / dt; this.vz = (z - this.z) / dt } else this.vx = this.vz = 0
    this.x = x; this.z = z; if (!this.cursa) { this.q.x = x; this.q.z = z; this.q.y = this.y } this.c.pon(x, this.y, z, q.toArray(), this.vx, this.vz); if (!this.car) return; this.car.position.set(x, this.y + 0.012, z); this.car.quaternion.copy(q)
    for (const w of this.M.wheels) { if (w.f) w.g.rotation.y = clamp(-giro * 2 - (this.curva || 0) * 2.6, -0.5, 0.5); w.spin.rotation.x -= ((this.v * dt) / this.spec.tyre.r) * w.sd }
  }
  // con ventaja: ya fuera del aparcamiento cuando empieza la cuenta atrás
  adelanta() { if (this.modo) return this.luces(true, true); this.st = max(this.st, this.S0 + 42); this.v = 0; this.pon(0); this.luces(true, true) }
  destinoY() { return this.W.sitios[this.m.de[0]].y }
  get avance() { return this.st / this.tr.n }
  // velocidad y carril: la curva, el tráfico que lleva delante y dónde vas tú
  conduce(dt, D, trafico) {
    const { v, n } = this.tr, i = Math.floor(this.st), queda = n - 1 - this.st, cerca = this.st < 45 || queda < 95; let t = v[min(n - 1, i)]
    if (this.cursa) t *= clamp(1 + (this.tras || 0) / 500, 0.8, 1.08) // corre más si va por detrás
    else if (this.comboi) { t *= D > 30 ? clamp(1 - (D - 30) / 90, 0.6, 1) : 1; if (!this.junto) { if (D < 24 && this.st > 30) this.junto = true; else if (this.st > 24 && this.total < 14) t = min(t, 2.5) } } // va cargado: espera a que salgas y no corre si te descuelgas
    else t *= D > 80 ? clamp(1 - (D - 80) / 260, 0.62, 1) : D < 30 ? 1.14 : 1 // si te quedas atrás afloja un poco
    const p = this.paradas[0]; if (p !== undefined && this.st > p - 45) { t = min(t, sqrt(max(0, 2 * 5 * (p - this.st)))); if (this.v < 0.6 && this.st > p - 3) { this.espera += dt; this.mirando = true; if (this.espera > 2.6) { this.paradas.shift(); this.espera = 0; this.mirando = false } } }
    // el tráfico, medido a lo largo del camino: metros por delante, metros a la derecha y cómo se mueve
    const L = 2.2, cs = []; for (const c of trafico) {
      if (!c.on) continue; const ex = c.x - this.x, ez = c.z - this.z; if (ex * ex + ez * ez > 17000) continue; let a = 0, m = 1e9; for (let k = -10; k < 130; k += 2) { const q = this.tr.l[clamp(Math.round(this.st) + k, 0, n - 1)], e = (q[0] - c.x) ** 2 + (q[1] - c.z) ** 2; if (e < m) { m = e; a = k } } if (m > 60) continue
      const [ox, oz, tx, tz] = this.en(this.st + a), b = -(c.x - ox) * tz + (c.z - oz) * tx, V = (c.vx || 0) * tx + (c.vz || 0) * tz, b1 = b + (-(c.vx || 0) * tz + (c.vz || 0) * tx) * 0.8, f = c.fx === undefined ? 1 : abs(c.fx * tx + c.fz * tz); a += (c.x - ox) * tx + (c.z - oz) * tz
      cs.push({ a, V, lo: min(b, b1), hi: max(b, b1), w: c.spec.dim[0] / 2 * f + (c.spec.dim[2] / 2) * sqrt(max(0, 1 - f * f)) + 0.93, l: c.spec.dim[2] / 2 + L })
    }
    // hueco libre por delante si fuera por `u`, y a qué velocidad va el que lo cierra
    const libre = (u, holgura = 0.35) => { let d = 200, V = 0; for (const c of cs) { if (c.a < -c.l - 1.5 || u < c.lo - c.w - holgura || u > c.hi + c.w + holgura) continue; const g = c.a - c.l; if (g < d) { d = g; V = c.V } } return [d, V] }
    let quiere = cerca ? 0 : (this.carril ??= 1.5); if (!cerca) {
      const [d1, V1] = libre(1.5), [d2, V2] = libre(-1.6); if (this.carril > 0) { if (d1 < 30 && d1 > 7 && V1 < this.v - 2 && V1 > -1 && d2 > (V2 < -1 ? 125 : 45)) this.carril = -1.6 } else if (d1 > 5 && (d1 > 34 || d2 < 60)) this.carril = 1.5
      quiere = this.carril; const lado = quiere > this.u ? 1 : -1; if (abs(quiere - this.u) > 0.2 && libre(this.u + lado * 0.5, 0.15)[0] < 1 && libre(this.u, 0)[0] > 1) quiere = this.u
    }
    for (const u of [this.u, this.u + clamp(quiere - this.u, -0.9, 0.9)]) { const [d, V] = libre(u, 0.2); if (d > -L * 2) t = min(t, d < 2.5 ? max(0, V - 1.5) : sqrt(max(0, V) ** 2 + 2 * 4.6 * (d - 2.5))) }
    this.v = clamp(this.v + clamp(t - this.v, -7.5 * dt, 3.9 * dt), 0, 60); this.frena = t < this.v - 0.3 || this.v < 0.3; const du = clamp(quiere - this.u, -2.1 * dt, 2.1 * dt) * min(1, this.v / 8); this.u += du + this.drift * dt; this.drift *= Math.exp(-4 * dt); this.u = clamp(this.u, -2.4, 2.4); this.st = min(n - 1, this.st + this.v * dt)
    const a = this.en(this.st + 1), b = this.en(this.st + 5); this.curva = clamp(a[2] * b[3] - a[3] * b[2], -0.3, 0.3); this.pon(dt, this.v > 1 ? atan2(du / max(dt, 1e-4), this.v) * 0.8 : 0); if (queda < 0.6 || (queda < 3 && this.v < 0.4)) { this.v = 0; this.llega() }
  }
  llega() { if (this.parado) return; this.parado = true; if (this.cursa) { this.quien = 'llegado'; return this.luces(false, true) } this.marca.visible = false; this.s = this.final; this.g.visible = true; this.beam.material.opacity = 0.16; this.q = { ...this.destino, r: 26 }; this.falta = 0; if (!this.comboi) this.di('tenim'); this.luces(false, false) }
  di(f, cada = 9) { if (this.t < (this.ya[f] || 0) || this.t < (this.calla || 0)) return; this.ya[f] = this.t + cada; this.calla = this.t + 3; this.dice(f) }
  // true: visto a dónde va. `quien`: 'perdido' o 'visto' si se ha acabado mal
  update(dt, c, cam, activa, trafico = []) {
    if (this.modo === 'cursa') return this.corre(dt, c, cam, activa, trafico)
    this.t += dt; if (abs(this.v - (this.v1 ?? this.v)) + abs(this.drift - (this.d1 ?? this.drift)) > 0.35) this.toque = 1; const [x, y, z] = c.p; let D = hypot(x - this.x, z - this.z); this.d = this.falta = D; this.hacia = [this.x, this.z]; this.contactos.clear(); this.quieto = false
    const C = cam.position, L = hypot(C.x - this.x, C.y - this.y, C.z - this.z), s = max(0.55, min(L, 900) * 0.045), M = this.parado ? this.icon : this.marca
    if (!this.parado) { M.scale.set(s, s * 1.17, 1); M.position.set(this.x, this.y + 1.9 + min(9, L * 0.03) + 0.1 * Math.sin(this.t * 2.6), this.z); this.marca.visible = activa || !(this.G.cine || document.body.classList.contains('menu')) }
    else { const q = this.destino; M.scale.set(s, s * 1.17, 1); M.position.set(q.x, q.y + this.alto + min(20, L * 0.03), q.z) }
    if (D < 60 && this.car) this.contactos.add(this); if (!activa) return false
    if (!this.arranca) { this.arranca = true; this.luces(true, false) }
    if (!this.parado) { this.conduce(dt, D, trafico); if (this.toque) { this.visto += 0.34; this.toque = 0; this.comboi ? this.toca?.() : this.di('compte', 4) } this.luces(true, this.frena)
      this.total += dt; if (this.comboi ? D <= JUNTO : D >= DIST.buena[0] && D <= DIST.buena[1]) this.buena += dt }
    if (this.parado) { this.dentro = D < 26 && abs(y - this.destino.y) < 6; const v = hypot(c.v[0], c.v[2]); this.fill = this.dentro && v < 1.2 ? this.fill + dt / 1.1 : max(0, this.fill - dt * 2); this.visto = max(0, this.visto - dt) }
    if (this.comboi) { // solo cuentan los golpes al bus y dejarlo solo
      if (D > SOLO && !this.parado) this.perdido += dt / (D > 130 ? 4 : 8); else this.perdido = max(0, this.perdido - dt * 0.3); if (D > JUNTO + 8 && !this.parado && this.total > 5) this.di('perdis', 12); this.v1 = this.v; this.d1 = this.drift; this.nivel = max(this.visto, this.perdido); if (this.visto >= 1) this.quien = 'tocado'; else if (this.perdido >= 1) this.quien = 'solo'; return this.fill >= 1
    }
    // pegado: te ve antes cuanto más cerca vas; quieto detrás de él en un semáforo cuenta la mitad
    const p = clamp((DIST.pegado - D) / 8, 0, 1); if (!this.parado && this.total > 5) { if (p > 0) { this.visto += dt * (0.10 + 0.22 * p) * (c.speed < 2 ? 0.5 : 1); this.di('compte') } else this.visto = max(0, this.visto - dt * 0.09) }
    if (D > DIST.lejos && !this.parado) { this.perdido += dt / (D > 320 ? 5 : 10); this.di('escapa') } else { this.perdido = max(0, this.perdido - dt * 0.25); if (D > 105 && !this.parado) this.di('perdis', 14) }
    this.v1 = this.v; this.d1 = this.drift; this.nivel = max(this.visto, this.perdido); if (this.visto >= 1) this.quien = 'visto'; else if (this.perdido >= 1) this.quien = 'perdido'
    return this.fill >= 1
  }
  // carrera hasta un sitio: los dos vais al mismo círculo, cada uno por donde quiera
  corre(dt, c, cam, activa, trafico) {
    super.update(dt, c, cam, activa); const D = hypot(c.p[0] - this.x, c.p[2] - this.z), C = cam.position, L = hypot(C.x - this.x, C.y - this.y, C.z - this.z), s = max(0.5, min(L, 900) * 0.036), M = this.marca; M.scale.set(s, s * 1.17, 1); M.position.set(this.x, this.y + 1.9 + min(9, L * 0.03), this.z); M.visible = activa; this.fill = 0; this.bar.visible = false
    this.contactos.clear(); if (D < 60 && this.car) this.contactos.add(this); if (!activa) return false; this.total += dt; const suyo = this.tr.n - this.st; this.tras = suyo - this.falta; this.conduce(dt, D, trafico); this.luces(true, this.frena); return this.dentro && !this.quien
  }
  // lo que pone el marcador de arriba
  texto() { const mm = (m) => (m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km')
    if (this.cursa) { const t = this.tras || 0; return `${mm(this.falta)} · ` + (abs(t) < 12 ? 'vais a la par' : t > 0 ? `le sacas ${mm(t)}` : `te saca ${mm(-t)}`) }
    if (this.comboi && !this.parado) return `${Math.round(this.d)} m · ` + (this.d > SOLO ? 'lo dejas solo' : this.d > JUNTO ? 'acércate' : this.d < 9 ? 'cuidado, no lo toques' : 'bien')
     if (this.parado) return this.dentro ? 'Para a su lado' : `Acércate · ${Math.round(this.d)} m`; const m = this.d < 100 ? Math.round(this.d) : Math.round(this.d / 10) * 10; return `${m} m · ` + (this.d < DIST.pegado ? 'demasiado cerca' : this.d > DIST.lejos ? 'se escapa' : this.d > DIST.buena[1] ? 'acelera' : this.mirando ? 'se ha parado: aguanta' : 'bien') }
  // lo que se guarda: cuánto rato te has salido de la distancia buena, en tanto por ciento (menos es mejor)
  get nota() { return Math.round(100 * (1 - this.buena / max(1, this.total))) }
  dispose() { this.fuera = true; this.contactos.dispose(); if (this.M) { GHOSTS.delete(this.M.root); this.M.root.removeFromParent() } this.scene.remove(this.marca); this.marca.material.map.dispose(); this.marca.material.dispose(); super.dispose() }
}
