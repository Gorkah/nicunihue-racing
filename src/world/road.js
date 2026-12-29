// Carretera real: eje OSM alineado con ortofoto, cota y peralte LiDAR.
export const X0 = -4864, Z0 = -5376, X1 = 448, Z1 = 704
export class Road {
  constructor(buf, loop = false, open = false) {
    this.open = open // trazado con ramales próximos pero sin cerrar: salida y meta en sitios distintos
    const K = 13, a = new Float32Array(buf), n = (this.n = a.length / K), g = (k) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i * K + k]; return o }
    this.x = g(0); this.z = g(1); this.y = g(2); this.w = g(3); this.bank = g(4); this.curv = g(5); this.flags = g(6)
    this.eL = [g(7), g(8), g(9)]; this.eR = [g(10), g(11), g(12)]
    this.L = (n - 1) * 2; this.tx = new Float32Array(n); this.tz = new Float32Array(n)
    for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), x = this.x[q] - this.x[p], z = this.z[q] - this.z[p], l = Math.hypot(x, z); this.tx[i] = x / l; this.tz[i] = z / l }
    this.cs = 16; this.cw = Math.ceil((X1 - X0) / this.cs); this.ch = Math.ceil((Z1 - Z0) / this.cs); this.grid = new Int32Array(this.cw * this.ch).fill(-1); const best = new Float32Array(this.grid.length).fill(1e9)
    for (let i = 0; i < n; i++) { const cx = Math.floor((this.x[i] - X0) / this.cs), cz = Math.floor((this.z[i] - Z0) / this.cs); for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) { const X = cx + u, Z = cz + v; if (X < 0 || Z < 0 || X >= this.cw || Z >= this.ch) continue; const d = Math.hypot(X0 + (X + 0.5) * this.cs - this.x[i], Z0 + (Z + 0.5) * this.cs - this.z[i]), k = X + Z * this.cw; if (d < best[k]) { best[k] = d; this.grid[k] = i } } }
    // En un circuito una celda puede contener dos ramales o la unión de meta.
    if (loop) {
      this.branches = new Map()
      for (let i=0; i<n; i++) {
        const cell = Math.floor((this.x[i]-X0)/this.cs) + Math.floor((this.z[i]-Z0)/this.cs)*this.cw
        for (let u=-1; u<=1; u++) for (let v=-1; v<=1; v++) {
          const key = cell + u + v*this.cw
          if (!this.branches.has(key)) this.branches.set(key, [])
          this.branches.get(key).push(i)
        }
      }
    }
    // línea central continua donde no se puede adelantar
    this.solid = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - 11); j < Math.min(n, i + 11); j++) m = Math.max(m, Math.abs(this.curv[j])); this.solid[i] = m > 1 / 100 || i < 60 ? 1 : 0 }
    this.cross = [0, 0, 0, 0]
  }
  // proyecta sobre el eje: índice con fracción y desplazamiento lateral (derecha +). `from`: índice anterior, para no saltar a otro ramal.
  // `y`: altura de quien pregunta, para recorridos que pasan por debajo y por encima del mismo sitio
  project(x, z, o = {}, from = -1, y) {
    const cx = Math.floor((x - X0) / this.cs), cz = Math.floor((z - Z0) / this.cs)
    let i = cx < 0 || cz < 0 || cx >= this.cw || cz >= this.ch ? -1 : this.grid[cx + cz * this.cw]
    if (i < 0) { o.d = 1e9; o.i = 0; o.f = 0; o.u = 1e9; return o }; const keep = from > 3 && from < this.n - 4 && (this.x[from] - x) ** 2 + (this.z[from] - z) ** 2 < 400; if (keep) i = from
    // la altura solo decide el ramal; dentro de él manda la distancia en planta
    const D = (k) => (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2, H = (k) => D(k) + (y === undefined ? 0 : Math.max(0, Math.abs(this.y[k] - y) - 2.2) ** 2 * 60)
    const candidates = !keep && this.branches?.get(cx + cz * this.cw)
    if (candidates) {
      let least = H(i)
      for (const j of candidates) {
        const distance = H(j)
        if (distance < least) { i = j; least = distance }
      }
    }
    let d = D(i)
    if (candidates && !this.open) {
      if (i === 0 || i === this.n - 1) i = (x-this.x[0])*this.tx[0]+(z-this.z[0])*this.tz[0] < 0 ? this.n-1 : 0
    }
    for (;;) { if (i > 0 && D(i - 1) < d) d = D(--i); else if (i < this.n - 1 && D(i + 1) < d) d = D(++i); else break }
    let s = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i], k = i
    if (s < 0 && i > 0) k = i - 1; k = Math.min(k, this.n - 2)
    const ax = this.x[k], az = this.z[k], bx = this.x[k + 1] - ax, bz = this.z[k + 1] - az, l2 = bx * bx + bz * bz, f = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / l2))
    const tx = this.tx[k] + (this.tx[k + 1] - this.tx[k]) * f, tz = this.tz[k] + (this.tz[k + 1] - this.tz[k]) * f
    o.tx = tx; o.tz = tz; o.i = k; o.f = f; o.u = (x - ax - bx * f) * -tz + (z - az - bz * f) * tx; o.d = Math.hypot(x - ax - bx * f, z - az - bz * f); o.s = (k + f) * 2; return o
  }
  ringAt(x, z, extra = 0) {
    if (!this.junctions) return
    for (const j of this.junctions) {
      const radius = j.r + (j.main ? 5.25 : 2.65) + extra
      if ((x-j.x)**2 + (z-j.z)**2 <= radius*radius) return j
    }
  }
  lerp(a, i, f) { return a[i] + (a[Math.min(this.n - 1, i + 1)] - a[i]) * f }
  // cota de la sección transversal: calzada, arcén y talud
  height(i, f, u) {
    const y = this.lerp(this.y, i, f), hw = this.lerp(this.w, i, f) / 2, b = this.lerp(this.bank, i, f), a = Math.abs(u)
    if (a <= hw) return y + b * u - 0.012 * (a / hw) ** 2 * hw
    const sg = Math.sign(u), e = sg > 0 ? this.eR : this.eL, ye = b * sg * hw - 0.012 * hw, e0 = Math.max(ye - 0.22, Math.min(ye + 0.12, this.lerp(e[0], i, f))), e1 = this.lerp(e[1], i, f), r = a - hw
    return y + (r < 1.2 ? ye + ((e0 - ye) * r) / 1.2 : e0 + ((e1 - e0) * Math.min(1, (r - 1.2) / 2)))
  }
  at(s, u = 0, o = {}) {
    const k = Math.max(0, Math.min(this.n - 1.0001, s / 2)), i = Math.floor(k), f = k - i, tx = this.lerp(this.tx, i, f), tz = this.lerp(this.tz, i, f)
    o.x = this.lerp(this.x, i, f) - tz * u; o.z = this.lerp(this.z, i, f) + tx * u; o.y = this.height(i, f, u); o.tx = tx; o.tz = tz; o.i = i; o.hw = this.lerp(this.w, i, f) / 2; return o
  }
}
