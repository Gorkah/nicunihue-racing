// Las canciones propias de la radio, compuestas y sintetizadas aquí. tools/radio.mjs las pasa a archivo.
import { Svf, dado, voz } from '../src/audio/juerga.js'
const TAU = Math.PI * 2, { sin, exp, tanh, max, min, abs, floor, PI } = Math, saw = (p) => 2 * (p - floor(p)) - 1, hz = (n) => 440 * 2 ** ((n - 69) / 12)

// Mesa: notas sueltas sobre dos pistas (golpes y música) que dan la vuelta sin cortes. La música se agacha con cada bombo
class Mesa {
  constructor(sr, bpm, bars) { this.sr = sr; this.beat = 60 / bpm; this.n = Math.round(this.beat * 4 * bars * sr); this.bars = bars; for (const k of ['dL', 'dR', 'mL', 'mR', 'eL', 'eR']) this[k] = new Float32Array(this.n); this.pump = new Float32Array(this.n).fill(1); this.w = dado(23) }
  at(bar, s16) { return (bar * 4 + s16 / 4) * this.beat }
  // f(t, i) da la muestra; pan de -1 a 1; eco: cuánto va a la cola
  nota(t0, dur, f, g = 1, { pan = 0, eco = 0, bat = false } = {}) {
    const { sr, n } = this, a = Math.round(t0 * sr), m = Math.round(dur * sr), l = bat ? this.dL : this.mL, r = bat ? this.dR : this.mR, gl = g * min(1, 1 - pan), gr = g * min(1, 1 + pan)
    for (let i = 0; i < m; i++) { const x = f(i / sr, i) * min(1, (m - i) / 220), k = (a + i) % n; l[k] += x * gl; r[k] += x * gr; if (eco) { this.eL[k] += x * gl * eco; this.eR[k] += x * gr * eco } }
  }
  bombo(t0, g = 1, f = 48, fuerza = 0.7) { let p = 0; this.nota(t0, 0.34, (t) => { p += (f + 165 * exp(-t * 34) + 420 * exp(-t * 210)) / this.sr; return tanh(sin(p * TAU) * exp(-t * 8.5) * 2.4) * 0.8 }, g, { bat: true }); const a = Math.round(t0 * this.sr), m = Math.round(0.26 * this.sr); for (let i = 0; i < m; i++) { const k = (a + i) % this.n; this.pump[k] = min(this.pump[k], 1 - fuerza * (1 - i / m) ** 1.6) } }
  ruido(t0, dur, fc, q, caida, g, o = {}) { const F = new Svf(); this.nota(t0, dur, (t) => { F.run(this.w(), fc, q, this.sr); return (o.alto ? F.hp : F.bp) * exp(-t * caida) }, g, { bat: true, ...o }) }
  caja(t0, g = 1, f = 190) { let p = 0; this.nota(t0, 0.2, (t) => { p += (f + 120 * exp(-t * 60)) / this.sr; return sin(p * TAU) * exp(-t * 24) }, 0.55 * g, { bat: true }); this.ruido(t0, 0.22, 2300, 0.8, 19, 0.62 * g, { eco: 0.12 }) }
  cierra(vol = 0.9, retardo = 0.75) {
    const { n, sr } = this, d = Math.round(this.beat * retardo * sr), L = new Float32Array(n), R = new Float32Array(n), bl = new Float32Array(d), br = new Float32Array(d), C = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533].map((x) => Math.round(x * sr)), cl = C.map((c) => new Float32Array(c)), cr = C.map((c) => new Float32Array(c + 23)); let q = 0; const fl = new Svf(), fr = new Svf()
    for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { // dos vueltas: la segunda ya trae la cola de la primera
      const j = v * n + i, k = j % d, a = bl[k], b = br[k]; fl.run(this.eL[i] + b * 0.42, 3800, 0.7, sr); fr.run(this.eR[i] + a * 0.42, 3800, 0.7, sr); bl[k] = fl.lp; br[k] = fr.lp
      let x = 0, y = 0; for (let c = 0; c < 5; c++) { const u = cl[c], w = cr[c], p = j % u.length, z = j % w.length; x += u[p]; y += w[z]; u[p] = this.eL[i] * 0.5 + u[p] * 0.83; w[z] = this.eR[i] * 0.5 + w[z] * 0.83 }
      if (v) { const g = this.pump[i], m = 1 - (1 - g) * 0.55; L[i] = this.dL[i] + (this.mL[i] + a * 0.7) * g + x * 0.17 * m; R[i] = this.dR[i] + (this.mR[i] + b * 0.7) * g + y * 0.17 * m; q = max(q, abs(L[i]), abs(R[i])) }
    }
    const e = 1.7 / q; for (let i = 0; i < n; i++) { L[i] = tanh(L[i] * e) * vol; R[i] = tanh(R[i] * e) * vol } return [L, R]
  }
}

// Stradi FM: dembow de aparcamiento a 96, en fa menor, con bajo gordo, punteo y coros de «eh»
export function perreo(sr = 44100) {
  const M = new Mesa(sr, 96, 16), RAIZ = [29, 25, 32, 27], AC = [[53, 56, 60], [53, 56, 61], [51, 56, 60], [51, 55, 58]]
  const P = [[0, 72], [3, 68], [6, 65], [8, 67], [11, 68], [14, 65]], Q = [[0, 73], [3, 68], [6, 65], [8, 68], [10, 72], [12, 73], [14, 75]], eh = voz(sr, 0.19, [[0, 420, 1900, 2600, 0, 0.2, 250], [0.03, 560, 1850, 2650, 1, 0.15, 265], [0.12, 520, 1950, 2700, 0.8, 0.1, 240], [0.19, 450, 1800, 2600, 0, 0, 210]], { grrr: 0.1, ronco: 0.1, seed: 9 })
  let pk = 0; for (const x of eh) pk = max(pk, abs(x))
  for (let b = 0; b < 16; b++) {
    const c = b % 4, lleno = b >= 4, corte = b === 11 || b === 15
    if (lleno) for (let k = 0; k < 4; k++) if (!(corte && k > 1)) M.bombo(M.at(b, k * 4), 0.95, 47, 0.55)
    if (b >= 2) for (const s of [3, 6, 11, 14]) M.caja(M.at(b, s), s % 8 === 3 ? 0.8 : 1, s % 8 === 3 ? 230 : 190)
    if (corte) for (let s = 8; s < 16; s++) M.caja(M.at(b, s), 0.3 + (s - 8) * 0.08, 240 + s * 8)
    if (lleno) for (let s = 0; s < 16; s++) M.ruido(M.at(b, s), 0.05, 8200, 0.8, s % 4 === 2 ? 34 : 90, s % 4 === 2 ? 0.2 : 0.1, { alto: true, pan: s % 2 ? 0.3 : -0.2 })
    if (lleno) for (const [s, d] of [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]]) { let p = 0; const f = hz(RAIZ[c] + (s === 14 ? 12 : 0)); M.nota(M.at(b, s), d * M.beat / 4 + 0.03, (t) => { p += f * (1 + 0.5 * exp(-t * 40)) / sr; return tanh((sin(p * TAU) + 0.28 * sin(p * TAU * 2)) * 1.9) * min(1, t * 300) * exp(-t * 2.2) }, 0.5) }
    for (const n of AC[c]) for (const [s, d] of [[0, 6], [6, 5], [11, 5]]) { const F = new Svf(), f = hz(n); let p = 0, q = 0; M.nota(M.at(b, s), d * M.beat / 4, (t) => { p += f * 1.004 / sr; q += f * 0.996 / sr; return F.run(saw(p) + saw(q), 420 + 900 * exp(-t * 5), 0.9, sr) * min(1, t * 60) * exp(-t * 2.4) }, lleno ? 0.055 : 0.07, { eco: 0.3 }) }
    for (const [s, n] of b % 8 > 5 || c === 1 ? Q : P) { const f = hz(n + (b >= 12 ? 12 : 0) - (c === 3 ? 2 : 0)); let p = 0; M.nota(M.at(b, s), 0.42, (t) => { p += f / sr; return (sin(p * TAU + 1.9 * exp(-t * 16) * sin(p * TAU * 3)) + 0.25 * sin(p * TAU * 2)) * exp(-t * 7.5) * min(1, t * 700) }, b < 4 ? 0.15 : 0.19, { pan: s % 6 ? 0.25 : -0.25, eco: 0.55 }) }
    if (lleno && c % 2) for (const s of [2, 5, 10]) M.nota(M.at(b, s), 0.19, (t, i) => (eh[i] || 0) / pk, 0.2, { pan: s === 5 ? 0.4 : -0.35, eco: 0.5 })
  }
  M.ruido(M.at(3, 0), M.beat * 4, 3000, 0.7, -0.9, 0.018); return M.cierra(0.88)
}

// Nocturna 97.2: carretera vacía a las tres de la mañana. 112, re menor, bajo de sierra, cajas con sala y melodía larga
export function nocturna(sr = 44100) {
  const M = new Mesa(sr, 112, 16), RAIZ = [38, 34, 41, 36], AC = [[62, 65, 69, 74], [62, 65, 70, 74], [60, 65, 69, 72], [60, 64, 67, 72]], MEL = [[8, 0, 74, 6], [8, 6, 77, 6], [8, 12, 76, 4], [9, 0, 74, 12], [10, 0, 72, 6], [10, 6, 69, 6], [10, 12, 72, 4], [11, 0, 76, 14], [12, 0, 77, 6], [12, 6, 81, 6], [12, 12, 79, 4], [13, 0, 77, 12], [14, 0, 76, 6], [14, 6, 77, 6], [14, 12, 79, 4], [15, 0, 76, 14]]
  for (let b = 0; b < 16; b++) {
    const c = b % 4, bat = b >= 2
    for (let k = 0; k < 4; k++) { if (bat) M.bombo(M.at(b, k * 4), 0.85, 50, 0.6); if (bat && k % 2) { M.caja(M.at(b, k * 4), 1.05, 175); M.ruido(M.at(b, k * 4), 0.24, 1500, 0.6, 5, 0.22, { eco: 0.5 }) } }
    if (bat) for (let s = 0; s < 16; s++) M.ruido(M.at(b, s), 0.06, 9000, 0.8, s % 4 === 2 ? 26 : 95, s % 4 === 2 ? 0.17 : 0.07, { alto: true, pan: s % 2 ? 0.35 : -0.35 })
    for (let s = 0; s < 16; s++) { const f = hz(RAIZ[c] + (s % 8 === 6 ? 12 : 0)), F = new Svf(), ab = (bat ? 520 : 260) + (b > 7 ? 500 : 0); let p = 0, q = 0; M.nota(M.at(b, s), M.beat / 4 * 0.95, (t) => { p += f / sr; q += f * 1.007 / sr; return F.run(saw(p) + 0.8 * saw(q) + sin(p * PI) * 0.8, ab + 1500 * exp(-t * 26), 1.4, sr) * exp(-t * 5) * min(1, t * 500) }, 0.2) }
    AC[c].forEach((n, i) => { const f = hz(n), F = new Svf(), G = new Svf(); let p = i * 0.3, q = 0.5, r = 0.1; const v = (d) => (t) => { p += f * (1 + d) / sr; q += f * (0.994 - d) / sr; r += f * 1.006 / sr; return (d ? F : G).run(saw(p) + saw(q) + saw(r), 700 + 700 * sin(PI * min(1, t / (M.beat * 4))) + (b > 7 ? 500 : 0), 0.7, sr) * min(1, t * 6) * min(1, (M.beat * 4 - t) * 6) }; const [pp, qq, rr] = [p, q, r]; M.nota(M.at(b, 0), M.beat * 4, v(0), 0.034, { pan: -0.5, eco: 0.4 }); [p, q, r] = [pp + 0.4, qq + 0.2, rr]; M.nota(M.at(b, 0), M.beat * 4, v(0.002), 0.034, { pan: 0.5, eco: 0.4 }) })
    if (b >= 4) for (let s = 0; s < 16; s++) { const f = hz(AC[c][[0, 1, 2, 3, 2, 1][s % 6]] + 12); let p = 0; M.nota(M.at(b, s), 0.2, (t) => { p += f / sr; return (p % 1 < 0.3 ? 0.7 : -0.3) * exp(-t * 17) * min(1, t * 600) }, 0.075, { pan: s % 2 ? 0.55 : -0.55, eco: 0.5 }) }
  }
  for (const [b, s, n, d] of MEL) { const f = hz(n), F = new Svf(); let p = 0, q = 0; M.nota(M.at(b, s), d * M.beat / 4 + 0.12, (t) => { const v = 1 + 0.006 * sin(TAU * 5.4 * t) * min(1, t * 2.5); p += f * v / sr; q += f * v * 1.005 / sr; return F.run(saw(p) + saw(q), 2600, 0.9, sr) * min(1, t * 40) * min(1, max(0, d * M.beat / 4 + 0.12 - t) * 9) }, 0.1, { eco: 0.6 }) }
  return M.cierra(0.86)
}
