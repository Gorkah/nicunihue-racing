// Ayuda para conducir con un solo dedo: a qué velocidad se puede pasar por cada punto del recorrido y hacia dónde dobla la carretera
const G = 9.81
export class Ayuda {
  // way: recorrido, con la curvatura cada dos metros; dir: sentido; mu: agarre del coche con este asfalto
  constructor(way, dir, mu) {
    this.dir = dir; this.curve = 0.5; this.align = 0.25; this.edge = 0.07; this.over = 0; this.w = way.w; const n = (this.n = way.n), V = (this.v = new Float32Array(n)), K = (this.k = new Float32Array(n)), at = (i) => way.curv[i < 0 ? 0 : i >= n ? n - 1 : i]
    const side = mu * G * 0.6, stop = mu * G * 0.52
    for (let i = 0; i < n; i++) { let a = 0, s = 0; for (let j = -3; j <= 3; j++) { a += Math.abs(at(i + j)); s += at(i + j) } K[i] = (s / 7) * dir; V[i] = Math.min(75, Math.sqrt(side / Math.max(a / 7, 1e-4))) }
    // en los cambios de dirección hace falta tiempo para mover el dedo, y en lo estrecho no hay sitio para corregir
    for (let i = 0; i < n; i++) V[i] = Math.min(V[i], Math.cbrt(12 / Math.max(Math.abs(K[Math.min(n - 1, i + 3)] - K[Math.max(0, i - 3)]) / 12, 1e-5))) * (0.8 + 0.2 * Math.max(0, Math.min(1, (way.w[i] - 4.5) / 2.5)))
    // hacia atrás: lo que se puede llevar aquí y llegar frenando a tiempo a la curva que viene
    for (let i = dir > 0 ? n - 2 : 1; i >= 0 && i < n; i -= dir) V[i] = Math.min(V[i], Math.hypot(V[i + dir], 2 * Math.sqrt(stop)))
  }
  i(s) { return Math.max(0, Math.min(this.n - 1, Math.round(s / 2))) }
  // Metros que se va a pasar del borde dentro de un momento (derecha positiva). u: lo que va separado del centro; drift: a qué velocidad se separa
  border(s, u, drift) {
    const room = Math.max(0.9, this.w[this.i(s)] / 2 - 1.25), q = u + drift * 0.7
    return (this.over = q > room ? q - room : q < -room ? q + room : 0)
  }
  // Gas y freno para el punto s a la velocidad v. grip: agarre extra de los modos especiales; cap: lo que deja correr el tráfico
  pedals(s, v, grip = 1, cap = 1e9) {
    const e = Math.min(cap, this.v[this.i(s + this.dir * v * 0.22)] * Math.sqrt(grip)) - v - (v > 6 ? Math.min(4, Math.abs(this.over) * 3) : 0) // si se va fuera, afloja
    return { gas: e > 0 ? Math.min(1, 0.3 + e * 0.35) : 0, brake: e < -0.7 ? Math.min(1, -e * 0.24) : 0 }
  }
  // Parte del giro que ya pide la carretera (radianes de rueda, derecha positiva): el dedo corrige en vez de llevar todo el volante.
  // err: ángulo que le falta al coche para ir en la dirección de la carretera
  lead(s, v, base, err = 0) {
    let k = 0; for (let j = 0; j < 4; j++) k += this.k[this.i(s + this.dir * v * (0.08 + j * 0.09))] / 4
    const on = Math.max(0, Math.min(1, (v - 2) / 4)) * Math.max(0, Math.cos(err)) // ni parado ni atravesado
    return (Math.atan(k * base) * this.curve + Math.max(-0.14, Math.min(0.14, err * this.align)) - Math.max(-0.12, Math.min(0.12, this.over * this.edge))) * on
  }
}
