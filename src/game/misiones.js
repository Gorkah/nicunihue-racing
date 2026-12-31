// Lo que comparten todos los encargos de la historia: los sitios del campus, la ruta que marca el plano y el círculo con su icono.
// Qué hay que hacer en cada uno está en historia.js; el crono y los menús los lleva main.js
import * as T from '../../lib/three.module.js'
const { min, max, hypot, atan2, sin, cos, PI } = Math, X = -2208, Z = -2336
export const SITIOS = {
  stradi: { n: 'Quedada de Stradi', de: 'Stradi', a: 'Stradi', icono: 'coche', color: '#f3b81c', hecho: '¡A tiempo para la quedada!', espera: 'Aparca con los demás' },
  bar: { n: 'Bar de la Vila', de: 'el bar de la Vila', a: 'el bar de la Vila', icono: 'taza', color: '#f3b81c', hecho: '¡Café de la Vila!', espera: 'Te sirven el café' },
  maquina: { n: 'Máquinas de la Cívica', de: 'las máquinas de la Cívica', a: 'las máquinas de la Cívica', icono: 'vaso', color: '#f3b81c', hecho: '¡Café conseguido!', espera: 'Sale el café' },
  // solo en la historia: junto al Battle Bus averiado (recoge.js)
  tom: { n: 'Tom', de: 'Tom', a: 'Tom', icono: 'persona', color: '#f0a33a', hecho: '¡Tom a bordo!', espera: 'Tom se sube' }
}
// Paradas a pie de calle: nombre, círculo sobre la calzada y, si alguien espera allí, dónde está su coche (x, z locales y rumbo)
export const PUNTOS = {
  recta1: ['Recta 1', 200, 543], recta2: ['Recta 2', 470, 338], recta3: ['Recta 3', 445, 157], recta4: ['Recta 4', -33, -254], // en rectas seguidas de la carretera del campus: se pasa a fondo y sin volver atrás
  ciencia: ['Avinguda de la Ciència', 84.4, 714.1], serra: ['Plaça de les Oliveres', -299.8, -379.7, -303.9, -376.4, -2.46],
  domenech: ['Avinguda de Can Domènech', 235.1, 511.7, 231.9, 507.6, 2.25],
  turons: ['Travessera dels Turons', -735.4, -165.4, -739, -168.7, 2.39], sert: ['Cases Sert', -800.9, 129, -799.6, 123.8, -1.82],
  pol2: ['Polígono, calle 2', -1149.4, -806.7, -1154.3, -806.3, 0.08], pol11: ['Polígono, calle 11', -584.7, -759.7, -589.2, -761.6, -0.39]
}
// sitios de las fotos y hacia dónde tiene que mirar el coche
PUNTOS.foto1 = ['La Vall Moronta', -38, 333]; PUNTOS.foto2 = ['Plaça Cívica', -180, 16]; PUNTOS.foto3 = ['La Vila', -651, 316]
export const RUMBO = { foto1: 0.28, foto2: 0.88, foto3: -1.77 }
for (const [k, [n]] of Object.entries(PUNTOS)) SITIOS[k] = { n, de: n, a: n, icono: 'persona', color: '#f3b81c', hecho: '¡Hecho!', espera: 'Espera un momento' }
// deja listo un punto de calle: su altura se mide sobre el terreno ya cargado
export function punto(W, id) {
  const q = PUNTOS[id]; if (!q || W.sitios[id]) return W.sitios[id]; const x = q[1] + X, z = q[2] + Z, H = (a, b) => W.terrain.floor(a, b, 5, W.terrain.height(a, b) + 1)
  return (W.sitios[id] = { x, z, y: H(x, z), r: RUMBO[id] === undefined ? 5 : 7, coche: q.length > 3 ? { x: q[3] + X, z: q[4] + Z, yaw: q[5] } : null })
}
export const MEDALLAS = ['Oro', 'Plata', 'Bronce']
export const origen = (m, k = 0) => m.de[min(k, m.de.length - 1)]
export const medalla = (m, t) => m.m.findIndex((q) => t <= q) // 0 oro, 1 plata, 2 bronce, −1 ninguna
// Dibujos en un cuadro de 64: los mismos para el menú, el marcador y el icono que flota sobre el círculo
const DIB = {
  taza: ['M13 27H45V37A13 13 0 0 1 32 50H26A13 13 0 0 1 13 37ZM9 53H49V57H9Z', 'M45 30H49A6 6 0 0 1 49 42H44M22 21C18 17 26 14 22 8M32 21C28 17 36 14 32 8'],
  vaso: ['M18 22H46L42 57H22ZM15 14H49V20H15ZM20 8H44L46 13H18Z', ''],
  coche: ['M8 34C8 30 11 29 16 28L22 20C23 18 25 17 28 17H40C43 17 45 18 47 20L52 28C56 29 57 31 57 34V43H52A6 6 0 0 0 40 43H25A6 6 0 0 0 13 43H8ZM19 39A4.6 4.6 0 1 0 19 48.2A4.6 4.6 0 1 0 19 39ZM46 39A4.6 4.6 0 1 0 46 48.2A4.6 4.6 0 1 0 46 39Z', '']
}
DIB.ull = ['M32 16C46 16 56 26 61 33C56 40 46 50 32 50C18 50 8 40 3 33C8 26 18 16 32 16ZM32 22A11 11 0 1 0 32 44A11 11 0 1 0 32 22ZM32 27.5A5.5 5.5 0 1 1 32 38.5A5.5 5.5 0 1 1 32 27.5Z', '']
DIB.persona = ['M32 8A10 10 0 1 0 32 28A10 10 0 1 0 32 8ZM14 56C14 42 20 32 32 32C44 32 50 42 50 56Z', '']
DIB.moll = ['', 'M20 12H44M20 18L44 24M44 24L20 30M20 30L44 36M44 36L20 42M20 42L44 48M20 54H44']
DIB.radar = ['M29 34L43 20L46 23L34 38A4 4 0 0 1 29 34Z', 'M12 46A22 22 0 1 1 52 46M12 46H18M46 46H52M32 16V21M16 29L20 31']
DIB.caixa = ['M12 26H52V52H12ZM10 16H54V23H10Z', 'M32 16C24 4 16 12 32 16C48 12 40 4 32 16']
DIB.foto = ['M8 20H20L25 13H39L44 20H56V51H8ZM32 24A11 11 0 1 0 32 46A11 11 0 1 0 32 24ZM32 29.5A5.5 5.5 0 1 1 32 40.5A5.5 5.5 0 1 1 32 29.5Z', '']
DIB.fum = ['M18 50A10 10 0 0 1 14 31A12 12 0 0 1 28 18A13 13 0 0 1 50 25A11 11 0 0 1 48 50Z', 'M12 57H52']
DIB.orella = ['M10 25H20L34 13V51L20 39H10Z', 'M42 24A11 11 0 0 1 42 40M48 17A20 20 0 0 1 48 47']
DIB.sirena = ['M18 44V32A14 14 0 0 1 46 32V44ZM12 47H52V54H12Z', 'M32 6V11M11 15L15 19M53 15L49 19']
DIB.raig = ['M36 6L14 36H29L25 58L50 26H34Z', '']
export const icono = (k) => `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${DIB[k][0]}" fill="currentColor" fill-rule="evenodd"/><path d="${DIB[k][1]}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`

// Últimos metros hasta cada círculo, por donde no hay calle (x, z locales)
const LLEGADA = {
  bar: [[-687, 311], [-687, 299], [-685, 287], [-680.5, 278], [-678.6, 271.5], [-684, 271], [-699, 271], [-713, 271.2]],
  maquina: [[-128, 63.6], [-133, 63.4], [-142.3, 66.5], [-152, 72.6], [-158.5, 78.9], [-163.8, 83.6], [-169.8, 85.1], [-175.5, 81.0], [-186.2, 72.0]], stradi: [[228, 1270], [228, 1259], [228, 1240]]
}
// Cruces donde el eje de las calles queda cortado: por aquí se enlazan
const ENLACES = [[-334, -106], [301, 437], [302.5, 448], [304.5, 458], [-628, -335.5], [-623, -342], [-618, -348.5], [528, 283]]
// Ruta más corta por las calles hasta un sitio, desde cualquier punto
export class Ruta {
  constructor(W, id) {
    const N = (this.p = []), net = W.streets.data.net, R = W.road, cells = new Map(), key = (i, j) => i * 100003 + j, S = 14
    const add = (x, z) => { const i = N.length; N.push([x, z]); const c = key(Math.floor(x / S), Math.floor(z / S)); cells.has(c) ? cells.get(c).push(i) : cells.set(c, [i]); return i }
    // cada sitio cuelga de la calle por su propio camino, seguido punto a punto
    const link = [], fin = []; for (const k of [...Object.keys(LLEGADA), ...(id === 'tom' || PUNTOS[id] ? [id] : [])]) { const via = LLEGADA[k]?.map(([x, z]) => [x + X, z + Z]) || [[W.sitios[k].x, W.sitios[k].z]]; let last = -1; for (let i = via.length - 1; i >= 0; i--) { const [a, b] = via[i], [c, d] = via[i - 1] || via[i], n = i ? Math.ceil(hypot(c - a, d - b) / 6) : 1; for (let j = 0; j < n; j++) { const e = add(a + ((c - a) * j) / n, b + ((d - b) * j) / n); if (last >= 0) link.push([last, e]); else if (k === id) this.fin = e; last = e } } fin.push(last) }
    const libres = N.length, tira = new Map(); for (const [a, b] of link) { tira.has(a) || tira.set(a, []); tira.has(b) || tira.set(b, []); tira.get(a).push(b); tira.get(b).push(a) }
    for (const [x, z] of ENLACES) add(x + X, z + Z); for (let i = 0; i < net.length; i += 3) add(net[i], net[i + 1]); for (let i = 0; i < R.n; i += 4) add(R.x[i], R.z[i])
    const D = (this.d = new Float64Array(N.length).fill(1e9)), nx = (this.next = new Int32Array(N.length).fill(-1)), heap = [], push = (d, i) => { let k = heap.push([d, i]) - 1; while (k) { const u = (k - 1) >> 1; if (heap[u][0] <= heap[k][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u } }
    const pop = () => { const a = heap[0], b = heap.pop(); if (heap.length) { heap[0] = b; let k = 0; for (;;) { let u = 2 * k + 1; if (u >= heap.length) break; if (heap[u + 1]?.[0] < heap[u][0]) u++; if (heap[k][0] <= heap[u][0]) break; [heap[u], heap[k]] = [heap[k], heap[u]]; k = u } } return a }
    const ata = (i, j, d, l) => { const e = d + l + 0.02 * l * l; if (e < D[j]) { D[j] = e; nx[j] = i; push(e, j) } } // el cuadrado evita saltar de una calzada a otra
    D[this.fin] = 0; push(0, this.fin); while (heap.length) {
      const [d, i] = pop(); if (d > D[i]) continue; const [x, z] = N[i], a = Math.floor(x / S), b = Math.floor(z / S), punta = fin.includes(i), T = punta ? 2 : 1; for (const j of tira.get(i) || []) ata(i, j, d, hypot(N[j][0] - x, N[j][1] - z)); if (i < libres && !punta) continue
      for (let u = -T; u <= T; u++) for (let v = -T; v <= T; v++) for (const j of cells.get(key(a + u, b + v)) || []) { if (j < libres && !fin.includes(j)) continue; const l = hypot(N[j][0] - x, N[j][1] - z); if (l <= (punta || j < libres ? 26 : 14)) ata(i, j, d, l) }
    }
  }
  // camino desde (x, z): lista de puntos y metros que faltan
  desde(x, z) { const { p, d, next } = this; let b = 1e12, k = 0; for (let i = 0; i < p.length; i++) { if (d[i] > 1e8) continue; const e = hypot(p[i][0] - x, p[i][1] - z), q = e < 45 ? d[i] + e * 3 : 1e7 + e; if (q < b) { b = q; k = i } } const l = [[x, z]]; let m = 0; for (let i = k; i >= 0; i = next[i]) { const a = l[l.length - 1]; m += hypot(p[i][0] - a[0], p[i][1] - a[1]); l.push(p[i]) } return { l, m } }
}
const rutas = new Map(), ruta = (W, id) => { if (!rutas.has(id)) rutas.set(id, new Ruta(W, id)); return rutas.get(id) }
// Punto y rumbo de salida: dentro del círculo del sitio, mirando hacia donde toca ir
export function salida(W, m, k) {
  const q = W.sitios[origen(m, k)], { l } = ruta(W, m.a).desde(q.x, q.z), g = { n: [0, 1, 0] }, a = l.find((p) => hypot(p[0] - q.x, p[1] - q.z) > 13) || l[l.length - 1]
  W.ground(q.x, q.z, g, 0, q.y + 0.6); return { x: q.x, y: g.h, z: q.z, yaw: atan2(q.x - a[0], q.z - a[1]), n: [...g.n] }
}
const lienzo = (w, h, f) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }
const QUIETO = 1.1
// Chincheta con un icono dentro; se ve a través de lo que haya delante
export function chincheta(k, color) {
  const map = lienzo(256, 300, (c) => { c.fillStyle = '#14181b'; c.beginPath(); c.moveTo(128, 296); c.lineTo(96, 236); c.lineTo(160, 236); c.fill(); c.beginPath(); c.arc(128, 128, 122, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.fill(); c.translate(32, 30); c.scale(3, 3); c.fillStyle = c.strokeStyle = '#14181b'; c.fill(new Path2D(DIB[k][0])); c.lineWidth = 4; c.lineCap = 'round'; c.stroke(new Path2D(DIB[k][1])) })
  const o = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); o.center.set(0.5, 0); o.renderOrder = 20; return o
}
// El encargo en marcha: círculo en el suelo, columna de luz e icono flotante
export class Mision {
  constructor(scene, W, m, k) {
    this.W = W; this.m = m; this.k = k; this.q = W.sitios[m.a]; this.s = SITIOS[m.a]; this.scene = scene; this.r = ruta(W, m.a); this.fill = 0; this.t = 0; this.look = 0; const { x, z, y, r } = this.q, g = (this.g = new T.Group()), col = new T.Color(this.s.color), N = 56, H = (a, b) => W.terrain.floor(a, b, 5, y + 0.8) + 0.07
    const band = (a, b, c, f) => { const p = [], ix = [], n = [], u = []; for (let i = 0; i <= N; i++) { const t = -(i / N) * 2 * PI; for (const e of [a, b]) { const px = x + sin(t) * e, pz = z + cos(t) * e; p.push(px, H(px, pz), pz); n.push(0, 1, 0); u.push(i / N, e === a ? 0 : 1) } if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1) } } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); o.setIndex(ix); const w = new T.Mesh(o, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: f, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); w.renderOrder = 6; w.frustumCulled = false; g.add(w); return w }
    this.disc = band(0, r, col, 0.16); this.ring = band(r - 0.26, r, col.clone().multiplyScalar(1.6), 0.95); this.bar = band(r - 0.95, r - 0.38, new T.Color(0x37e070).multiplyScalar(1.5), 0.95); this.bar.geometry.setDrawRange(0, 0)
    const top = min(W.terrain.roof(x, z, y + 1) - y - 0.1, 26), beam = new T.CylinderGeometry(r, r, top, 40, 1, true); beam.translate(x, y + top / 2, z)
    this.beam = new T.Mesh(beam, new T.MeshBasicMaterial({ color: col, map: lienzo(4, 128, (c) => { const f = c.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#000'); f.addColorStop(1, '#888'); c.fillStyle = f; c.fillRect(0, 0, 4, 128) }), transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, opacity: 0.5 })); this.beam.renderOrder = 7; g.add(this.beam)
    // el icono se ve también a través de los edificios: es lo que dice hacia dónde queda
    this.icon = chincheta(this.s.icono, this.s.color); g.add(this.icon); this.alto = min(2.15, top - 1.7); scene.add(g); this.guia(W.sitios[origen(m, k)])
  }
  // hay que quedar mirando hacia `yaw`: flecha pintada en el suelo
  mira(yaw) {
    this.rumbo = yaw; const { x, y, z } = this.q, s = new T.Shape([[0, -3.5], [1.7, -1.1], [0.7, -1.1], [0.7, 3.2], [-0.7, 3.2], [-0.7, -1.1], [-1.7, -1.1]].map((q) => new T.Vector2(...q))), o = new T.ShapeGeometry(s); o.rotateX(PI / 2)
    const P = o.attributes.position, c = cos(yaw), e = sin(yaw); for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getZ(i), X = x + a * c + b * e, Z = z - a * e + b * c; P.setXYZ(i, X, this.W.terrain.floor(X, Z, 5, y + 0.8) + 0.08, Z) }
    const w = (this.flecha = new T.Mesh(o, new T.MeshBasicMaterial({ color: new T.Color(this.s.color).multiplyScalar(1.6), transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 }))); w.renderOrder = 7; w.frustumCulled = false; this.g.add(w)
  }
  // otro icono sobre el círculo
  cambia(k) { this.icon.material.map.dispose(); this.icon.material.dispose(); this.g.remove(this.icon); this.icon = chincheta(k, this.s.color); this.g.add(this.icon) }
  guia(p) { const { l, m } = this.r.desde(p.x, p.z); this.l = l; this.falta = m; let i = 1, d = 0; while (i < l.length - 1 && d < 28) { d += hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); i++ } this.hacia = l[i] || [this.q.x, this.q.z] }
  // devuelve true al cumplirse. `c`: coche; `cam`: cámara
  update(dt, c, cam, activa) {
    this.t += dt; const [x, y, z] = c.p, q = this.q, d = hypot(x - q.x, z - q.z), v = hypot(c.v[0], c.v[2]); this.d = d; this.dentro = d < q.r && Math.abs(y - q.y) < 2
    if ((this.look -= dt) < 0) { this.look = 0.25; this.guia({ x, z }) }
    const D = hypot(cam.position.x - q.x, cam.position.y - q.y - 3, cam.position.z - q.z), s = max(0.7, min(D, 900) * 0.062) * (1 + 0.2 * this.fill), f = D > 900 ? 900 / D : 1, C = cam.position; this.icon.scale.set(s, s * 1.17, 1); this.icon.position.set(C.x + (q.x - C.x) * f, C.y + (q.y + this.alto + min(24, D * 0.03) + 0.12 * sin(this.t * 2.6) - C.y) * f, C.z + (q.z - C.z) * f); this.icon.material.opacity = D > 60 ? 0.86 : 1; this.beam.visible = D < 700
    this.ring.material.opacity = 0.7 + 0.3 * sin(this.t * 4); this.disc.material.opacity = this.dentro ? 0.3 : 0.16
    const bien = this.rumbo === undefined || cos(atan2(c.R[2], c.R[8]) - this.rumbo) > 0.94; this.torcido = this.dentro && !bien; if (this.flecha) this.flecha.material.opacity = this.dentro && bien ? 0.35 : 0.95, this.flecha.material.color.set(this.dentro && bien ? 0x37e070 : this.s.color).multiplyScalar(1.6)
    if (!activa) return false; this.fill = this.dentro && bien && v < 1.2 ? this.fill + dt / QUIETO : max(0, this.fill - dt * 2); this.bar.geometry.setDrawRange(0, Math.round(min(1, this.fill) * 56) * 6); return this.fill >= 1
  }
  dispose() { this.scene.remove(this.g); this.g.traverse((o) => { o.geometry && o.type !== 'Sprite' && o.geometry.dispose(); o.material?.map?.dispose(); o.material?.dispose() }) }
}
