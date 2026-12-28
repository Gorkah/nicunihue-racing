// Sonidos de los modos especiales, sintetizados aquí mismo: el hard techno y el grito del Demonio de Tasmania y el graznido del loro.
// Funciona como módulo normal (pruebas en Node) y como worker, para no parar el juego mientras los calcula.
const TAU = Math.PI * 2, { sin, exp, tanh, max, min, abs, floor, PI } = Math
export const BPM = 156
// Azar con semilla: siempre sale la misma pista
const dado = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
// Filtro de estado variable
class Svf {
  constructor() { this.a = this.b = 0 }
  run(x, f, q, sr) { const g = Math.tan(PI * min(0.45, f / sr)), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.bp = v1 * k; this.hp = x - v1 * k - v2; return (this.lp = v2) }
}
const saw = (p) => 2 * (p - floor(p)) - 1, midi = (n) => 440 * 2 ** ((n - 69) / 12)

// Bucle de 16 compases en fa sostenido menor: bombo distorsionado con cola, platos, hoover, línea ácida y sirena
export function techno(sr = 44100) {
  const beat = 60 / BPM, bars = 16, n = Math.round(beat * 4 * bars * sr), L = new Float32Array(n), R = new Float32Array(n), w = dado(7)
  const HOOVER = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0], TONO = [0, 0, 0, 0, 0, 0, 3, 3, 0, 0, 0, 0, -2, -2, 1, 1]
  const ACID = [0, 12, 0, 0, 15, 0, 12, 3, 0, 0, 13, 12, 0, 10, 0, 3], FUERTE = [1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1], BASE = 42
  const f = Array.from({ length: 12 }, () => new Svf()), ph = new Float64Array(16); let kp = 0, rp = 0, af = 0, dl = new Float32Array(Math.round(beat * 0.75 * sr)), di = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr, b = t / beat, bar = floor(b / 4), kb = floor(b), tb = (b - kb) * beat, s16 = floor(b * 4), ts = (b * 4 - s16) * beat / 4, st = s16 % 16, x = w(), fin = (bar === 7 || bar === 15) && b % 4 >= 2
    // bombo: caída de tono, golpe de púa y saturación bestia
    let kick = 0; if (!fin) { if (tb < 1 / sr) kp = 0; kp += (47 + 210 * exp(-tb * 42) + 620 * exp(-tb * 260)) / sr; const e = exp(-tb * 6.2) * min(1, tb * 900); kick = tanh((sin(kp * TAU) * 1.15 + sin(kp * TAU * 2) * 0.22) * e * 5.5) * min(1, e * 2.3) + x * exp(-tb * 420) * 0.6; kick = tanh(kick * 1.5) }
    const pump = fin ? 1 : 1 - 0.88 * exp(-tb * 8.5)
    // retumbo: tres golpes graves entre bombo y bombo
    rp += 48.5 / sr; const rg = [0, 0.75, 0.95, 0.8][s16 % 4] * exp(-ts * 9) * min(1, ts * 220), rum = fin ? 0 : f[0].run(tanh((sin(rp * TAU) + x * 0.35) * rg * 3.2), 170, 0.9, sr) * 0.62
    // platos y palmas
    const oh = exp(-max(0, tb - beat / 2) * 13) * (tb >= beat / 2 ? 1 : 0), ch = exp(-ts * 75) * (st % 2 ? 0.8 : 0.45), hats = (f[1].run(x, 8200, 0.8, sr), f[1].hp) * (oh * 0.36 + ch * 0.2) + (bar > 7 ? (f[2].run(x, 5200, 1.4, sr), f[2].bp) * exp(-tb * 5) * 0.2 : 0)
    const palma = kb % 2 && bar > 1 && !fin ? (f[3].run(x, 1650, 1.1, sr), f[3].bp) * (exp(-tb * 17) + 0.7 * exp(-abs(tb - 0.012) * 300)) * 0.85 : 0
    // hoover: siete sierras desafinadas en quinta, a golpes
    let hv = 0, on = 0; if (HOOVER[st]) on = 1; const hs = on ? ts : 9, root = midi(BASE + TONO[bar] + (st > 11 && bar % 2 ? 1 : 0) + 12); for (let k = 0; k < 7; k++) { ph[k] += (root * [0.5, 0.994, 1, 1.007, 1.496, 1.503, 2.004][k] * (1 + 0.02 * exp(-hs * 60))) / sr; hv += saw(ph[k]) * [0.9, 1, 1, 1, 0.7, 0.7, 0.4][k] } hv = tanh(f[4].run(hv * 0.35, 500 + (bar > 7 ? 3600 : 1900) * exp(-hs * 14) + 1200 * (bar % 8) / 8, 2.2, sr) * 2.6) * exp(-hs * 11) * min(1, hs * 500) * (bar < 1 ? 0.5 : 1)
    // ácido: sierra con filtro muy resonante
    let ac = 0; if (bar > 3) { const nt = midi(BASE - 6 + 6 + ACID[(st + (bar % 4 === 3 ? 5 : 0)) % 16] + (bar > 11 ? 12 : 0)); af += (nt - af) * 0.004; ph[8] += af / sr; const ab = FUERTE[st], cut = 260 + (900 + 2600 * ((bar - 4) % 8) / 8) * exp(-ts * (ab ? 9 : 22)) * (ab ? 1.5 : 0.8); ac = tanh(f[5].run(saw(ph[8]), cut, 9, sr) * 2.4) * exp(-ts * (ab ? 7 : 16)) * 0.6 }
    // sirena de los cuatro últimos compases y subida de ruido antes de volver al principio
    let sir = 0; if (bar > 11 || bar === 7) { const c = midi(BASE + 24 + [0, 0, 1, 0, 3, 3, 1, 0][floor(b * 2) % 8]); ph[9] += (c * (1 + 0.03 * sin(t * TAU * 7))) / sr; ph[10] += (c * 1.498) / sr; sir = tanh((sin(ph[9] * TAU + 2.6 * sin(ph[10] * TAU)) + 0.5 * saw(ph[9])) * 1.8) * 0.3 * (0.4 + 0.6 * exp(-((b * 2) % 1) * 3)) }
    if (fin) { const q = (b % 4 - 2) / 2, r = (b * (q > 0.5 ? 8 : 4)) % 1; sir += (f[6].run(x, 900 + 6000 * q, 1.6, sr), f[6].bp) * (0.25 + 0.6 * q) + (f[7].run(x, 2100, 1, sr), f[7].bp) * exp(-r * 6) * (0.5 + 0.6 * q) + sin(TAU * 185 * r * 0.06) * exp(-r * 5) * 0.4 }
    const e = dl[di]; dl[di] = (hv * 0.4 + sir * 0.5 + ac * 0.25) + e * 0.42; di = (di + 1) % dl.length
    const mid = kick * 1.05 + rum * (1 - exp(-tb * 25)) + palma * 0.8, mus = (hv * 0.5 + ac * 0.62 + sir * 0.75) * pump, a = mid + hats * 0.9 + mus
    L[i] = tanh((a + e * 0.45 * pump) * 0.95) * 0.9; R[i] = tanh((mid + hats * 0.75 + mus * 0.94 + e * 0.2 * pump + dl[(di + 700) % dl.length] * 0.22 * pump) * 0.95) * 0.9
  }
  return [L, R]
}

// Voz por formantes: [inicio, F1, F2, F3, voz, aire, tono]
function voz(sr, dur, P, o = {}) {
  const n = Math.round(dur * sr), out = new Float32Array(n), w = dado(o.seed || 11), F = Array.from({ length: 5 }, () => new Svf()); let p = 0, p2 = 0, jit = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr; let k = 0; while (k < P.length - 2 && P[k + 1][0] <= t) k++; const A = P[k], B = P[k + 1], q = min(1, max(0, (t - A[0]) / (B[0] - A[0]))), s = q * q * (3 - 2 * q), v = (j) => A[j] + (B[j] - A[j]) * s, x = w()
    jit += (x - jit) * 0.004; const f0 = v(6) * (o.tono || 1) * (1 + jit * (o.jit ?? 0.5) + 0.012 * sin(t * TAU * 6)); p += f0 / sr; if (p >= 1) { p -= 1; p2 ^= 1 }
    // pulso glotal apretado, como al gritar, con una de cada dos vibraciones más floja: el gruñido
    const g = (p < 0.42 ? sin(PI * p / 0.42) ** 2 : p < 0.55 ? -1.5 * sin(PI * (p - 0.42) / 0.13) : 0) * (p2 ? 1 : 1 - (o.grrr ?? 0.4)) * (1 + (o.ronco ?? 0.3) * sin(t * TAU * 71)), src = g * v(4) + x * v(5) * (0.5 + 0.5 * (p < 0.5 ? 1 : 0))
    const h = o.talla || 1, y = (F[0].run(src, v(1) * h, 6, sr), F[0].bp) * 1.5 + (F[1].run(src, v(2) * h, 8, sr), F[1].bp) * 1.25 + (F[2].run(src, v(3) * h, 9, sr), F[2].bp) * 0.9 + (F[3].run(src, 3500 * h, 9, sr), F[3].bp) * 0.65 + (F[4].run(src, 4600 * h, 8, sr), F[4].bp) * 0.3
    out[i] = y
  } return out
}
function sala(x, sr, m = 0.3) { // cola corta de reverberación
  const D = [0.0297, 0.0371, 0.0411, 0.0437].map((d) => new Float32Array(Math.round(d * sr))), I = [0, 0, 0, 0], n = x.length + Math.round(sr * 0.7), o = new Float32Array(n); let pk = 0
  for (let i = 0; i < n; i++) { const a = x[i] || 0; let r = 0; for (let k = 0; k < 4; k++) { const d = D[k], v = d[I[k]]; d[I[k]] = a + v * 0.78; I[k] = (I[k] + 1) % d.length; r += v } o[i] = a + r * 0.25 * m; pk = max(pk, abs(o[i])) } for (let i = 0; i < n; i++) o[i] /= pk; return o
}
// «¡PÓÓÓLVORAAA!» a tres voces: la humana, la del demonio una octava abajo y otra pegada que ensucia
export function polvora(sr = 44100, K = { t: 0.56, b: 0.6, d: 0.9, s: 0.2 }) {
  const P = [[0, 500, 900, 2500, 0, 0, 200], [0.05, 500, 900, 2500, 0, 0, 230], [0.056, 480, 850, 2400, 0, 1.6, 240], [0.085, 540, 900, 2500, 0.5, 0.35, 260], [0.13, 640, 980, 2550, 1.15, 0.12, 330], [0.46, 660, 1000, 2600, 1.2, 0.12, 372], [0.5, 430, 1150, 2650, 0.7, 0.05, 350], [0.57, 400, 1250, 2700, 0.65, 0.05, 320], [0.6, 300, 950, 2300, 0.28, 0.06, 300], [0.65, 310, 900, 2300, 0.28, 0.06, 295], [0.69, 580, 960, 2500, 1, 0.08, 312], [0.79, 580, 1020, 2500, 1, 0.08, 318], [0.812, 420, 1350, 2100, 0.14, 0.04, 312], [0.832, 440, 1450, 2200, 0.16, 0.05, 315], [0.86, 820, 1400, 2600, 1.25, 0.12, 345], [1.25, 900, 1450, 2700, 1.35, 0.2, 392], [1.62, 860, 1400, 2600, 0.95, 0.35, 300], [1.85, 700, 1300, 2500, 0, 0.1, 170], [1.9, 700, 1300, 2500, 0, 0, 160]]
  const a = voz(sr, 1.9, P, { tono: K.t, grrr: 0.22, ronco: 0.16, jit: 0.4 }), b = voz(sr, 1.9, P, { tono: K.t / 2, talla: 0.94, grrr: 0.3, ronco: 0.4, seed: 23 }), c = voz(sr, 1.9, P, { tono: K.t * 1.015, talla: 1.02, jit: 0.9, seed: 41 }), m = new Float32Array(a.length)
  for (let i = 0; i < m.length; i++) m[i] = tanh((a[i] + b[i] * K.b + (c[i - 300] || 0) * 0.4) * K.d); return sala(m, sr, K.s)
}
// Tres graznidos de guacamayo
export function graznido(sr = 44100) {
  const out = new Float32Array(Math.round(sr * 1.05)); for (const [t0, d, k] of [[0, 0.17, 1], [0.24, 0.14, 1.12], [0.43, 0.46, 0.94]]) {
    const P = [[0, 900, 2100, 3300, 0, 0.1, 480 * k], [d * 0.14, 1250, 2500, 3700, 1, 0.5, 780 * k], [d * 0.5, 1500, 2850, 3900, 1.2, 0.6, 930 * k], [d * 0.85, 1150, 2300, 3500, 0.8, 0.6, 640 * k], [d, 900, 2000, 3200, 0, 0, 430 * k]], v = voz(sr, d, P, { grrr: 0.55, ronco: 0.9, jit: 1.6, seed: 5 + Math.round(t0 * 50) }), o = Math.round(t0 * sr); for (let i = 0; i < v.length; i++) out[o + i] += tanh(v[i] * 3)
  } return sala(out, sr, 0.35)
}
export const PIEZAS = { techno, polvora: (sr) => [polvora(sr)], loro: (sr) => [graznido(sr)] }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { id, sr } }) => { const ch = PIEZAS[id](sr); self.postMessage({ id, ch }, ch.map((c) => c.buffer)) }
