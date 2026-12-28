import * as T from '../../lib/three.module.js'
import { Kit, hex, pbr, canvas } from './util.js'

// Autobús de la L3 (Sarbus / Moventis): carrocería Noge de 12 m sobre Mercedes, sacada de la foto del usuario.
// Morro a −Z y puertas a la derecha (+X). La librea se pinta en metros sobre un atlas desenrollado: costados, frente y zaga.
const YEL = '#f4a516', ORG = '#f58a1f', RED = '#cf1f28', WHT = '#f0f0ec', BLK = '#0a0c0e'
const S = 214, HX = 1.275, R = 0.26, ZF = -6, ZR = 6, SIDE = 5.95, HALF = 1.225, TOP = 3.02, SW = Math.round(2 * SIDE * S), SH = Math.round(TOP * S), FS = 400, FW = Math.round(2 * HALF * FS), FH = Math.round(TOP * FS), AW = SW, AH = 2 * SH + FH, FRONT = -3.2, REAR = 2.72, ARCH = 0.58
const Q = 4 // el mapa de brillo va a un cuarto de resolución

// Pinta a la vez el color y el brillo. X e Y convierten metros en píxeles del trozo del atlas.
class Brush {
  constructor(c, m, x0, y0, s, w, X) { Object.assign(this, { c, m, x0, y0, s, w, X: (v) => x0 + X(v) * s, Y: (y) => y0 + (TOP - y) * s }) }
  poly(P, col, ro = 0.28, me = 0) { for (const [g, k, f] of [[this.c, 1, col], [this.m, Q, `rgb(0,${Math.round(ro * 255)},${Math.round(me * 255)})`]]) { g.fillStyle = f; g.beginPath(); P.forEach(([a, y], i) => g[i ? 'lineTo' : 'moveTo'](this.X(a) / k, this.Y(y) / k)); g.fill() } }
  rect(a0, a1, y0, y1, col, ro, me) { this.poly([[a0, y0], [a1, y0], [a1, y1], [a0, y1]], col, ro, me) }
  round(a0, a1, y0, y1, r, col, ro = 0.28, me = 0) { const x = Math.min(this.X(a0), this.X(a1)), w = Math.abs(this.X(a1) - this.X(a0)), y = this.Y(y1), h = (y1 - y0) * this.s; for (const [g, k, f] of [[this.c, 1, col], [this.m, Q, `rgb(0,${Math.round(ro * 255)},${Math.round(me * 255)})`]]) { g.fillStyle = f; g.beginPath(); g.roundRect(x / k, y / k, w / k, h / k, (r * this.s) / k); g.fill() } }
  circle(a, y, r, col, ro = 0.28, me = 0) { for (const [g, k, f] of [[this.c, 1, col], [this.m, Q, `rgb(0,${Math.round(ro * 255)},${Math.round(me * 255)})`]]) { g.fillStyle = f; g.beginPath(); g.arc(this.X(a) / k, this.Y(y) / k, (r * this.s) / k, 0, 7); g.fill() } }
  line(P, col, w) { const g = this.c; g.strokeStyle = col; g.lineWidth = w * this.s; g.beginPath(); P.forEach(([a, y], i) => g[i ? 'lineTo' : 'moveTo'](this.X(a), this.Y(y))); g.stroke() }
  text(t, a, y, h, col, font = 'bold', align = 'center', max) { const g = this.c; g.fillStyle = col; g.font = `${font} ${h * this.s}px Arial`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, this.X(a), this.Y(y), max && max * this.s) }
  shade(a0, a1, y0, y1, stops, vertical = true) { const g = this.c, x = Math.min(this.X(a0), this.X(a1)), w = Math.abs(this.X(a1) - this.X(a0)), G = vertical ? g.createLinearGradient(0, this.Y(y1), 0, this.Y(y0)) : g.createLinearGradient(x, 0, x + w, 0); for (const [t, c] of stops) G.addColorStop(t, c); g.fillStyle = G; g.fillRect(x, this.Y(y1), w, (y1 - y0) * this.s) }
}
// marca de Moventis: cuadro rojo con la flecha blanca
function mark(b, a, y, h, name, col = '#fff') { const g = b.c, s = b.s, x = b.X(a), Y = b.Y(y); g.save(); g.translate(x, Y); g.fillStyle = '#e02a26'; g.fillRect(-h * s * 0.55, -h * s * 0.42, h * s * 1.1, h * s * 0.84); g.strokeStyle = '#fff'; g.lineWidth = h * s * 0.13; g.beginPath(); g.moveTo(-h * s * 0.38, h * s * 0.02); g.quadraticCurveTo(-h * s * 0.3, -h * s * 0.24, 0, -h * s * 0.16); g.lineTo(h * s * 0.36, -h * s * 0.08); g.moveTo(h * s * 0.36, -h * s * 0.08); g.lineTo(-h * s * 0.05, h * s * 0.26); g.stroke(); g.restore(); if (name) b.text(name, a, y - h * 0.82, h * 0.72, col) }

function side(b, left, rnd) {
  b.rect(-SIDE, SIDE, 0, TOP, YEL); b.rect(1.62, SIDE, 0, TOP, RED); b.poly([[1.40, 0.3], [1.75, 0.3], [1.95, 1.3], [1.62, 1.3]], RED)
  // canto del techo: naranja, tramo blanco y cola roja
  b.rect(-SIDE, 2.5, 2.77, TOP, ORG); b.rect(2.3, 3.7, 2.77, TOP, WHT); b.rect(3.7, SIDE, 2.77, TOP, RED); b.shade(-SIDE, SIDE, 2.77, 2.83, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']])
  b.shade(-SIDE, SIDE, 0.3, 1.28, [[0, 'rgba(255,255,255,.10)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(40,25,10,.28)']])
  // blanco junto a la rueda trasera
  { const g = b.c, k = left ? 1 : -1, p = (z, y) => [b.X(z), b.Y(y)]; g.strokeStyle = WHT; g.lineWidth = 0.11 * b.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p(1.02, 0.42)); g.quadraticCurveTo(...p(1.12, 0.74), ...p(1.42, 0.74)); g.stroke(); g.fillStyle = WHT; g.beginPath(); g.arc(...p(1.52, 0.60), 0.075 * b.s, 0, 7); g.fill(); void k }
  // banda acristalada continua
  b.rect(-SIDE, 5.72, 1.28, 2.77, BLK, 0.06); if (left) b.poly([[-SIDE, 1.28], [-SIDE, 1.1], [-4.3, 1.2], [-4.12, 1.28]], BLK, 0.06)
  const panes = left ? [[-4.05, -2.55], [-2.5, -1.05], [-1.0, 0.45], [0.5, 1.95], [2.0, 3.45], [3.5, 4.75], [4.8, 5.65]] : [[-4.2, -2.75], [-2.7, -0.95], [1.25, 2.6], [2.65, 4.05], [4.1, 5.65]]
  for (const [z0, z1] of panes) {
    b.rect(z0, z1, 1.33, 2.72, '#15191c', 0.05); b.shade(z0, z1, 1.33, 2.72, [[0, 'rgba(120,140,150,.34)'], [0.22, 'rgba(70,84,92,.24)'], [0.6, 'rgba(20,26,30,0)'], [1, 'rgba(70,66,54,.34)']])
    // butacas y pasajeros detrás del cristal tintado
    for (let z = z0 + 0.32; z < z1 - 0.2; z += 0.74) { b.round(z - 0.21, z + 0.21, 1.33, 1.83, 0.08, '#1c2d52', 0.05); b.round(z - 0.19, z + 0.19, 1.72, 1.79, 0.03, '#b58a1c', 0.05); if (rnd() < 0.55) { const h = 1.98 + rnd() * 0.08; b.round(z - 0.19, z + 0.17, 1.55, 1.86, 0.1, ['#5a2f2c', '#2f4a3c', '#6d6a62', '#23262c', '#3a4a6a'][Math.floor(rnd() * 5)], 0.05); b.circle(z + 0.02, h + 0.02, 0.118, ['#1c130f', '#2c1c12', '#59442c'][Math.floor(rnd() * 3)], 0.05); b.round(z - 0.115, z + 0.03, h - 0.11, h + 0.045, 0.06, '#7a5646', 0.05) } }
    b.shade(z0, z1, 1.33, 2.72, [[0, 'rgba(8,11,13,.62)'], [1, 'rgba(8,11,13,.55)']]); b.line([[z0 + 0.03, 2.36], [z1 - 0.03, 2.36]], 'rgba(0,0,0,.8)', 0.022)
    const g = b.c, x0 = b.X(z0), x1 = b.X(z1), W = x1 - x0; g.save(); g.beginPath(); g.rect(Math.min(x0, x1), b.Y(2.72), Math.abs(W), 1.39 * b.s); g.clip(); g.fillStyle = 'rgba(190,210,220,.07)'; g.beginPath(); g.moveTo(x0 + W * 0.2, b.Y(2.72)); g.lineTo(x0 + W * 0.52, b.Y(2.72)); g.lineTo(x0 + W * 0.3, b.Y(1.33)); g.lineTo(x0 - W * 0.02, b.Y(1.33)); g.fill(); g.restore()
  }
  const arch = (z) => { b.circle(z, 0.5, ARCH + 0.045, '#121314', 0.7); b.rect(z - ARCH - 0.045, z + ARCH + 0.045, 0, 0.5, '#121314', 0.7) }
  if (left) { // ventanilla de quien conduce
    b.round(-5.72, -4.35, 1.33, 2.6, 0.06, '#1a2023', 0.05); b.shade(-5.72, -4.35, 1.75, 2.6, [[0, 'rgba(150,172,184,.45)'], [1, 'rgba(60,72,78,.15)']]); b.round(-5.2, -4.72, 1.34, 1.86, 0.12, '#c9c6bd', 0.05); b.circle(-4.94, 2.03, 0.125, '#2a1d15', 0.05); b.round(-5.08, -4.92, 1.89, 2.06, 0.06, '#8a604c', 0.05); b.round(-5.72, -5.3, 1.33, 1.52, 0.03, '#2f63a8', 0.05); b.line([[-5.05, 1.34], [-5.05, 2.58]], '#060708', 0.05); b.line([[-5.72, 2.6], [-4.35, 2.6], [-4.35, 1.33], [-5.72, 1.33]], '#060708', 0.03)
    // anuncio rosa
    b.rect(-0.62, 1.40, 0.72, 1.24, '#e988b4', 0.4); b.circle(-0.22, 0.98, 0.15, '#2c2a2e', 0.4); b.circle(-0.22, 0.98, 0.105, '#e988b4', 0.4); b.circle(-0.22, 0.98, 0.05, '#2c2a2e', 0.4); b.text('VIU EL CAMPUS', 0.68, 1.04, 0.155, '#5a2440', '500', 'center', 1.35); b.text('Bellaterra', 0.68, 0.87, 0.10, '#5a2440', 'normal')
  } else {
    for (const z of [-4.98, 0.15]) { // puertas de doble hoja
      b.rect(z - 0.72, z + 0.72, 0.33, 2.77, '#0c0e10', 0.35); for (const e of [-0.335, 0.335]) { b.round(z + e - 0.3, z + e + 0.3, 0.42, 2.5, 0.05, '#1b2226', 0.05); b.shade(z + e - 0.3, z + e + 0.3, 0.46, 2.46, [[0, 'rgba(150,172,184,.35)'], [0.5, 'rgba(60,74,82,.12)'], [1, 'rgba(110,104,90,.30)']]); b.line([[z + e * 0.42, 1.0], [z + e * 0.42, 1.95]], '#d9a514', 0.03) } b.line([[z, 0.35], [z, 2.55]], '#000', 0.025); b.line([[z - 0.7, 0.36], [z + 0.7, 0.36]], '#d9a514', 0.03)
    }
    b.round(-4.1, -2.9, 2.44, 2.68, 0.02, '#050505', 0.2); b.text('L3  UAB', -3.5, 2.56, 0.17, '#ffa31c')
  }
  mark(b, left ? -3.25 : -1.85, 1.62, 0.17, 'moventis'); { const z = left ? -0.95 : 1.95; mark(b, z - (left ? 0.36 : -0.36), 1.52, 0.17); b.text('sarbus', z + (left ? 0.18 : -0.18), 1.52, 0.23, '#f4f4f2') } mark(b, left ? 2.45 : 3.3, 1.62, 0.13); b.text('transport públic', left ? 2.95 : 2.8, 1.62, 0.075, '#f4f4f2', 'normal')
  // juntas, tapas, pilotos laterales
  for (const z of left ? [-4.25, -2.35, -0.72, 1.55, 3.55, 4.75] : [-4.2, -2.35, -0.6, 0.92, 1.9, 3.55, 4.75]) b.line([[z, 0.32], [z, 1.27]], 'rgba(60,30,0,.5)', 0.012)
  b.line([[-SIDE, 1.275], [SIDE, 1.275]], 'rgba(0,0,0,.55)', 0.02); if (left) for (const [z0, z1] of [[-2.15, -1.55], [-1.5, -0.8]]) b.line([[z0, 0.5], [z0, 0.98], [z1, 0.98], [z1, 0.5], [z0, 0.5]], 'rgba(60,30,0,.45)', 0.012)
  for (const z of [-4.1, -0.9, 1.75, 5.2]) b.round(z - 0.06, z + 0.06, 0.70, 0.745, 0.015, '#ff7a12', 0.15); if (left) b.round(-4.12, -3.98, 1.06, 1.13, 0.02, '#ff7a12', 0.15)
  for (let i = 0; i < 9; i++) b.line([[4.85, 0.55 + i * 0.07], [5.65, 0.55 + i * 0.07]], 'rgba(20,0,0,.55)', 0.028)
  b.rect(-SIDE, SIDE, 0, 0.33, '#141516', 0.7); arch(FRONT); arch(REAR); b.text('L3', left ? 5.3 : 4.35, 1.12, 0.13, '#fff', '900')
}
function front(b) {
  b.rect(-HALF, HALF, 0, TOP, ORG); b.shade(-HALF, HALF, 2.8, TOP, [[0, 'rgba(255,240,200,.25)'], [1, 'rgba(0,0,0,0)']])
  b.round(-1.06, 1.06, 1.1, 2.88, 0.09, BLK, 0.06); b.rect(-HALF, HALF, 1.1, 2.42, BLK, 0.08)
  // luna: cielo reflejado, salpicadero azul, barras amarillas y conductor
  b.round(-1.1, 1.1, 1.22, 2.44, 0.07, '#20292d', 0.04); b.shade(-1.08, 1.08, 1.7, 2.43, [[0, 'rgba(150,176,190,.50)'], [0.55, 'rgba(92,112,122,.28)'], [1, 'rgba(30,38,42,0)']])
  for (const x of [-0.62, -0.2, 0.25]) for (const y of [1.62]) { b.round(x - 0.16, x + 0.16, y - 0.1, y + 0.2, 0.06, '#1b2a48', 0.04) } for (const x of [0.55, 0.05, -0.45]) b.line([[x, 1.5], [x, 2.4]], 'rgba(214,160,24,.55)', 0.02)
  b.poly([[-1.08, 1.24], [1.08, 1.24], [1.02, 1.5], [0.2, 1.56], [-0.2, 1.66], [-1.05, 1.62]], '#2c62a6', 0.04); b.poly([[-1.08, 1.24], [1.08, 1.24], [1.06, 1.34], [-1.08, 1.4]], '#1f4a84', 0.04)
  b.round(-0.88, -0.40, 1.6, 1.98, 0.14, '#cfccc2', 0.04); b.circle(-0.64, 2.14, 0.118, '#2a1d15', 0.04); b.round(-0.73, -0.55, 1.98, 2.17, 0.08, '#8d6450', 0.04); { const g = b.c; g.strokeStyle = '#0c0d0e'; g.lineWidth = 0.035 * b.s; g.beginPath(); g.ellipse(b.X(-0.64), b.Y(1.66), 0.23 * b.s, 0.09 * b.s, 0, 0, 7); g.stroke() }
  b.poly([[0.35, 2.43], [0.85, 2.43], [0.35, 1.24], [-0.15, 1.24]], 'rgba(200,220,230,.10)', 0.04); b.round(-0.95, 0.95, 2.50, 2.81, 0.03, '#050506', 0.12)
  // máscara blanca, faros y defensas
  b.round(-HALF, HALF, 0.30, 1.16, 0.02, WHT, 0.26); b.poly([[-0.95, 1.16], [0.95, 1.16], [0.62, 1.02], [-0.62, 1.02]], '#e4e4df', 0.26); b.line([[-1.2, 0.99], [-0.62, 0.90], [-0.5, 0.42]], 'rgba(60,64,66,.55)', 0.012); b.line([[1.2, 0.99], [0.62, 0.90], [0.5, 0.42]], 'rgba(60,64,66,.55)', 0.012); b.line([[-0.62, 1.02], [-0.3, 0.72], [0.3, 0.72], [0.62, 1.02]], 'rgba(90,94,96,.35)', 0.016); b.rect(-HALF, HALF, 0, 0.31, '#17181a', 0.7)
  for (const q of [-1, 1]) {
    b.round(q * 0.62, q * 0.985, 0.62, 0.92, 0.07, '#3a4044', 0.08, 0.2); for (const [x, y, r] of [[0.71, 0.80, 0.066], [0.88, 0.80, 0.072], [0.88, 0.675, 0.038]]) { b.circle(q * x, y, r, '#c9d0d4', 0.08, 0.6); b.circle(q * x, y, r * 0.72, '#f7fafb', 0.05); b.circle(q * x, y, r * 0.28, '#9aa4aa', 0.05, 0.4) }
    b.round(q * 1.01, q * 1.215, 0.60, 0.93, 0.03, '#ff5a12', 0.1); b.shade(q * 1.01, q * 1.215, 0.60, 0.93, [[0, 'rgba(255,190,90,.55)'], [0.5, 'rgba(255,80,10,0)'], [1, 'rgba(120,10,0,.35)']]); b.round(q * 0.40, q * 0.50, 0.32, 0.62, 0.045, '#141516', 0.6)
  }
  mark(b, 0.0, 1.09, 0.075, 'moventis', '#33383b'); mark(b, 0.6, 1.08, 0.07); { const g = b.c, x = b.X(0), y = b.Y(0.82), r = 0.062 * b.s; g.strokeStyle = '#8d9498'; g.lineWidth = 0.011 * b.s; g.beginPath(); g.arc(x, y, r, 0, 7); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; g.moveTo(x, y); g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)) } g.stroke() }
  b.text('noge', 0.66, 0.985, 0.07, '#3a3f43', 'italic bold'); b.text('2193', -0.62, 0.98, 0.115, '#d3202a'); b.round(-0.26, 0.26, 0.43, 0.545, 0.01, '#f4f4f0', 0.35); b.rect(0.21, 0.26, 0.43, 0.545, '#1b3f97', 0.35); b.text('3003 UAB', -0.03, 0.486, 0.095, '#15171a', 'bold', 'center', 0.42)
}
function back(b) {
  b.rect(-HALF, HALF, 0, TOP, RED); b.shade(-HALF, HALF, 0.3, 1.4, [[0, 'rgba(255,255,255,.06)'], [1, 'rgba(30,0,0,.35)']]); b.round(-1.08, 1.08, 1.72, 2.82, 0.1, BLK, 0.06); b.round(-1.0, 1.0, 1.78, 2.45, 0.06, '#1d2529', 0.05); b.shade(-1, 1, 1.78, 2.45, [[0, 'rgba(150,172,184,.42)'], [1, 'rgba(50,60,66,.1)']]); b.round(-0.42, 0.42, 2.5, 2.76, 0.02, '#050505', 0.12); b.text('L3 UAB', 0, 2.625, 0.19, '#ffa31c')
  b.round(-0.92, 0.92, 0.72, 1.62, 0.05, '#b81820', 0.35); b.line([[-0.92, 0.72], [-0.92, 1.62], [0.92, 1.62], [0.92, 0.72], [-0.92, 0.72]], 'rgba(20,0,0,.6)', 0.014); for (let i = 0; i < 8; i++) b.line([[-0.72, 0.84 + i * 0.05], [0.72, 0.84 + i * 0.05]], 'rgba(15,0,0,.75)', 0.024); mark(b, -0.45, 1.42, 0.12, 'moventis'); b.text('sarbus', 0.45, 1.40, 0.16, '#fff'); b.text('2193', 0.72, 1.18, 0.10, '#fff')
  for (const q of [-1, 1]) for (const [y, c] of [[1.32, '#c5121a'], [1.12, '#ff8a16'], [0.92, '#c5121a'], [0.74, '#e8e8e4']]) { b.circle(q * 1.07, y, 0.082, '#1a0c0c', 0.3); b.circle(q * 1.07, y, 0.068, c, 0.08) }
  b.rect(-HALF, HALF, 0.3, 0.62, '#1b1c1e', 0.55); b.rect(-HALF, HALF, 0, 0.31, '#101112', 0.8); b.round(-0.26, 0.26, 0.42, 0.535, 0.01, '#f4f4f0', 0.35); b.rect(-0.26, -0.21, 0.42, 0.535, '#1b3f97', 0.35); b.text('3003 UAB', 0.03, 0.476, 0.095, '#15171a', 'bold', 'center', 0.42)
}

let shared
function parts(dest) {
  if (shared) return shared
  let seed = 77; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const gm = document.createElement('canvas'); gm.width = AW / Q; gm.height = AH / Q; const m = gm.getContext('2d')
  const map = canvas(AW, AH, (c) => {
    side(new Brush(c, m, 0, 0, S, SW, (z) => z + SIDE), true, rnd); side(new Brush(c, m, 0, SH, S, SW, (z) => SIDE - z), false, rnd)
    front(new Brush(c, m, 0, 2 * SH, FS, FW, (x) => HALF - x)); back(new Brush(c, m, FW + 8, 2 * SH, FS, FW, (x) => x + HALF))
    // muestras lisas para el techo
    ;[ORG, WHT, RED].forEach((f, i) => { c.fillStyle = f; c.fillRect(2 * FW + 24, 2 * SH + 10 + i * 60, 50, 50); m.fillStyle = 'rgb(0,90,0)'; m.fillRect((2 * FW + 24) / Q, (2 * SH + 10 + i * 60) / Q, 50 / Q, 50 / Q) })
    // huecos de rueda
    c.globalCompositeOperation = 'destination-out'; for (const [y0, X] of [[0, (z) => (z + SIDE) * S], [SH, (z) => (SIDE - z) * S]]) for (const z of [FRONT, REAR]) { c.beginPath(); c.arc(X(z), y0 + (TOP - 0.5) * S, ARCH * S, 0, 7); c.fill(); c.fillRect(X(z) - ARCH * S, y0 + (TOP - 0.5) * S, 2 * ARCH * S, 0.5 * S) } c.globalCompositeOperation = 'source-over'
  })
  const rough = new T.CanvasTexture(gm); rough.anisotropy = 4
  // --- carrocería: anillos horizontales. [altura, medio ancho, z del morro, z de la zaga]
  const L = [[0.27, 1.20, -5.86, 5.88], [0.32, 1.255, -5.95, 5.95], [0.45, HX, -6.03, 5.99], [0.70, HX, -6.05, 6.0], [0.95, HX, -6.03, 6.0], [1.12, HX, -5.99, 5.99], [1.28, 1.272, -5.96, 5.985], [1.8, 1.262, -5.87, 5.965], [2.3, 1.248, -5.77, 5.94], [2.62, 1.236, -5.69, 5.91], [2.78, 1.222, -5.63, 5.88], [2.88, 1.19, -5.56, 5.83], [2.96, 1.12, -5.45, 5.74], [3.0, 1.0, -5.3, 5.6], [TOP, 0.8, -5.1, 5.4]]
  const NA = 5, ZS = [-3.8, -1.5, 0.8, 2.3, 3.7, 5], u0 = HX - R
  // un cuarto de vuelta en planta: puntos del frente al costado izquierdo, luego se refleja
  const pts = (hx, zf, zr) => { const P = [], a = (cx, cz, t0, end) => { for (let i = 0; i <= NA; i++) { const t = t0 + (i / NA) * Math.PI / 2, x = cx - R * Math.sin(t), z = cz - R * Math.cos(t); P.push([x, z, end ? 'c' : 'c', t]) } }; P.push([0, zf]); P.push([-(hx - R) / 2, zf]); a(-(hx - R), zf + R, 0); for (const z of ZS) P.push([-hx, z]); a(-(hx - R), zr - R, Math.PI / 2, 1); P.push([-(hx - R) / 2, zr]); P.push([0, zr]); return P }
  const rows = L.map(([y, hx, zf, zr]) => pts(hx, zf, zr).map(([x, z]) => new T.Vector3(x, y, z))), n = rows[0].length, nom = pts(HX, ZF, ZR), mid = 2 + NA / 2, end = 2 + NA + 1 + ZS.length + NA / 2
  // coordenada desenrollada de cada columna en el frente, el costado y la zaga
  const arcF = (j) => (j < 2 ? -nom[j][0] : u0 + R * (((j - 2) / NA) * Math.PI) / 2), arcS = (j, i) => (j <= 2 + NA ? L[i][2] + R - R * (1 - (j - 2) / NA) * Math.PI / 2 : j < 3 + NA + ZS.length ? nom[j][1] : L[i][3] - R + (R * ((j - 3 - NA - ZS.length) / NA) * Math.PI) / 2), arcR = (j) => (j >= n - 2 ? -nom[j][0] : u0 + R * (1 - (j - 3 - NA - ZS.length) / NA) * Math.PI / 2)
  const nrm = (i, j) => { const a = rows[i][Math.max(0, j - 1)], b = rows[i][Math.min(n - 1, j + 1)], c = rows[Math.max(0, i - 1)][j], d = rows[Math.min(L.length - 1, i + 1)][j], v = b.clone().sub(a).cross(d.clone().sub(c)).normalize(); if (j === 0 || j === n - 1) v.x = 0; return v.normalize() }
  const P = [], N = [], U = [], I = [], put = (v, q, k, u, w) => { P.push(v.x * k, v.y, v.z); N.push(q.x * k, q.y, q.z); U.push(u / AW, 1 - w / AH); return P.length / 3 - 1 }
  const test = nrm(3, 9), sg = test.x > 0 ? -1 : 1
  for (const k of [1, -1]) { // k=1: izquierda (x<0) · k=-1: derecha
    const strip = (j0, j1, uv) => { const w = j1 - j0 + 1, base = P.length / 3; for (let i = 0; i < L.length; i++) for (let j = j0; j <= j1; j++) put(rows[i][j], nrm(i, j).multiplyScalar(sg), k, ...uv(j, L[i][0], i)); for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < w - 1; j++) { const a = base + i * w + j, b = a + 1, c = a + w, d = c + 1; (sg * k > 0) ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d) } }
    const f = Math.floor(mid), e = Math.ceil(end)
    strip(0, f, (j, y) => [(HALF + k * Math.min(HALF - 0.004, arcF(j))) * FS, 2 * SH + (TOP - y) * FS])
    strip(f, e, (j, y, i) => (k > 0 ? [(Math.max(-SIDE + 0.01, Math.min(SIDE - 0.01, arcS(j, i))) + SIDE) * S, (TOP - y) * S] : [(SIDE - Math.max(-SIDE + 0.01, Math.min(SIDE - 0.01, arcS(j, i)))) * S, SH + (TOP - y) * S]))
    strip(e, n - 1, (j, y) => [FW + 8 + (HALF - k * Math.min(HALF - 0.004, arcR(j))) * FS, 2 * SH + (TOP - y) * FS])
  }
  // techo por tramos de color
  const up = new T.Vector3(0, 1, 0); for (const [z0, z1, i] of [[-5.1, 2.3, 0], [2.3, 3.7, 1], [3.7, 5.4, 2]]) { const u = 2 * FW + 49, w = 2 * SH + 35 + i * 60, a = [[-0.8, z0], [-0.8, z1], [0.8, z1], [0.8, z0]].map(([x, z]) => put(new T.Vector3(x, TOP, z), up, 1, u, w)); I.push(a[0], a[1], a[2], a[0], a[2], a[3]) }
  const body = new T.BufferGeometry(); body.setAttribute('position', new T.Float32BufferAttribute(P, 3)); body.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); body.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); body.setIndex(I)
  // --- piezas sueltas con color por vértice
  const k = new Kit(), D = hex(0x0e1012), DD = hex(0x08090a), RUB = hex(0x141414), RIM = hex(0x8f9497), HUB = hex(0x5c6165), O = hex(0xf58a1f), W = hex(0xecece8), RD = hex(0xc01c25), GL = hex(0x55636a)
  k.bx(0, 0.62, 0, 1.5, 0.75, 11.4, DD, 0.95); for (const z of [FRONT, REAR]) { k.bx(0, 1.1, z, 2.42, 0.03, 1.3, DD, 0.95); for (const e of [-0.64, 0.64]) k.bx(0, 0.75, z + e, 2.42, 0.72, 0.03, DD, 0.95) }
  for (const q of [-1, 1]) {
    for (const z of [FRONT, REAR]) { // neumático con flanco, llanta de agujeros y buje
      const x = q * 1.225, c = (d, r, col, ro, me, s = 26) => k.disc([q * (1.225 + d), 0.5, z, q], 'x', r, col, ro, me, s); k.rod([q * 0.92, 0.5, z], [x, 0.5, z], 0.485, RUB, 0.92, 0, 28); c(0, 0.485, RUB, 0.9, 0); c(0.004, 0.46, hex(0x1d1d1d), 0.85, 0); c(0.008, 0.31, RIM, 0.35, 0.6); c(0.012, 0.268, HUB, 0.45, 0.5)
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.disc([q * 1.241, 0.5 + 0.215 * Math.cos(a), z + 0.215 * Math.sin(a), q], 'x', 0.036, DD, 0.9, 0, 10); k.disc([q * 1.243, 0.5 + 0.145 * Math.cos(a + 0.3), z + 0.145 * Math.sin(a + 0.3), q], 'x', 0.016, hex(0xb4b8ba), 0.3, 0.7, 6) }
      k.rod([q * 1.2, 0.5, z], [q * (z === FRONT ? 1.285 : 1.25), 0.5, z], 0.095, HUB, 0.4, 0.6, 16, 0.075); k.disc([q * (z === FRONT ? 1.285 : 1.25), 0.5, z, q], 'x', 0.075, RIM, 0.4, 0.6, 14)
    }
    // retrovisores colgados de la esquina superior
    k.rod([q * 1.0, 2.66, -5.72], [q * 1.33, 2.62, -6.12], 0.032, D, 0.45, 0.2, 10); k.rod([q * 1.33, 2.62, -6.12], [q * 1.4, 2.44, -6.16], 0.03, D, 0.45, 0.2, 10); k.bx(q * 1.41, 2.12, -6.15, 0.21, 0.66, 0.13, D, 0.4, 0, q * 0.22); k.bx(q * 1.43, 2.12, -6.235 + 0.155, 0.17, 0.58, 0.02, GL, 0.05, 0.4, q * 0.22)
  }
  for (const [x0, x1] of [[0.1, 0.72], [-0.98, -0.36]]) { k.rod([x0, 1.19, -6.02], [x1, 1.28, -6.03], 0.014, D, 0.5, 0.2, 6); k.rod([x1 - 0.42, 1.37, -5.985], [x1 + 0.24, 1.31, -5.995], 0.013, D, 0.6, 0, 6) }
  // carenados del techo: aire acondicionado naranja, depósito blanco y cola roja
  const pod = (z0, z1, w, h, col) => { const a = [[-w, 0], [-w * 0.94, h * 0.75], [-w * 0.8, h], [w * 0.8, h], [w * 0.94, h * 0.75], [w, 0]], y = 2.99, t = 0.18; for (let i = 0; i < 5; i++) { const [x0, y0] = a[i], [x1, y1] = a[i + 1]; k.face([x0, y + y0, z1 - t * (y0 / h)], [x1, y + y1, z1 - t * (y1 / h)], [x1, y + y1, z0 + t * (y1 / h)], [x0, y + y0, z0 + t * (y0 / h)], col, 0.35) } for (const [z, s] of [[z0, 1], [z1, -1]]) { const f = (i) => [a[i][0], y + a[i][1], z + s * t * (a[i][1] / h)]; for (const q of [[0, 1, 4, 5], [1, 2, 3, 4]]) { const v = q.map(f); s > 0 ? k.face(v[3], v[2], v[1], v[0], col, 0.35) : k.face(v[0], v[1], v[2], v[3], col, 0.35) } } }
  pod(-4.7, -1.6, 0.92, 0.17, O); pod(-1.2, 2.1, 0.8, 0.1, O); pod(2.4, 3.65, 1.02, 0.24, W); pod(3.75, 5.45, 1.0, 0.22, RD)
  // rótulo luminoso de puntos
  const led = canvas(1024, 168, (c) => { c.fillStyle = '#060606'; c.fillRect(0, 0, 1024, 168); c.fillStyle = '#ff9a1a'; c.font = 'bold 150px Arial'; c.textBaseline = 'middle'; if (dest) { c.textAlign = 'center'; c.font = 'bold 120px Arial'; c.fillText(dest, 512, 90, 960) } else { c.fillText('L3', 24, 90, 200); c.font = 'bold 76px Arial'; c.textAlign = 'center'; c.fillText('DIRECCIÓ', 620, 46, 560); c.fillText('UAB', 620, 126) } c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.75)'; for (let i = 0; i < 1024; i += 8) c.fillRect(i, 0, 2, 168); for (let i = 0; i < 168; i += 8) c.fillRect(0, i, 1024, 2); c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#060606'; c.fillRect(0, 0, 1024, 168) }), sign = new T.PlaneGeometry(1.86, 0.3); sign.rotateX(-0.27); sign.rotateY(Math.PI); sign.translate(0, 2.655, -5.70)
  const extra = k.mesh(pbr(), new T.Group()).geometry
  return (shared = { list: [[body, new T.MeshStandardMaterial({ map, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, alphaTest: 0.5 })], [extra, pbr()], [sign, new T.MeshBasicMaterial({ map: led })]] })
}
// Coloca un autobús con la matriz dada; todos comparten geometría y materiales.
export function bus(scene, m, dest) { parts(dest).list.forEach(([g, mat], i) => { const o = new T.Mesh(g, mat); o.applyMatrix4(m); o.castShadow = i < 2; o.receiveShadow = i < 2; scene.add(o) }) }
