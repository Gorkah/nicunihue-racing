// Carrocería deformable: malla de nodos unidos por vigas con deformación plástica.
// Los nodos viven en coordenadas del coche. Los choques los empujan y las vigas reparten el daño.
export const NX = 5, NY = 4, NZ = 10
const id = (i, j, k) => i + NX * (j + NY * k)
export class Lattice {
  constructor(spec) {
    const [w, h, l] = spec.dim, n = NX * NY * NZ
    this.size = [w, h - 0.16, l]
    this.min = [-w / 2, 0.16, -l / 2] // y medida desde el suelo con el coche en reposo
    this.rest = new Float32Array(n * 3); this.d = new Float32Array(n * 3); this.soft = new Float32Array(n)
    this.surface = []; this.beams = []; this.version = 0
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = id(i, j, k), u = i / (NX - 1), v = j / (NY - 1), t = k / (NZ - 1)
      this.rest[a * 3] = this.min[0] + u * w
      this.rest[a * 3 + 1] = this.min[1] + v * this.size[1]
      this.rest[a * 3 + 2] = this.min[2] + t * l
      // Morros y culo blandos, célula central rígida (z negativa = delante)
      const cabin = Math.max(0, 1 - Math.abs(t - 0.55) / 0.27)
      this.soft[a] = 1 - 0.78 * cabin
      const top = j === NY - 1, end = k === 0 || k === NZ - 1
      const hood = top && (t < 0.3 || t > 0.93) // no hay carrocería a la altura del techo ahí
      if ((i === 0 || i === NX - 1 || j === 0 || top || end) && !hood && !(j === 2 && t < 0.2)) this.surface.push(a)
      for (let c = 0; c < 2; c++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) {
        if (!c && (b < 0 || (!b && e <= 0))) continue
        const I = i + e, J = j + b, K = k + c
        if (I < 0 || J < 0 || K < 0 || I >= NX || J >= NY || K >= NZ) continue
        const q = id(I, J, K)
        this.beams.push([a, q, 0])
      }
    }
    for (const b of this.beams) b[2] = this.len(b[0], b[1])
  }
  len(a, b) {
    const { rest: r, d } = this; a *= 3; b *= 3
    return Math.hypot(r[a] + d[a] - r[b] - d[b], r[a + 1] + d[a + 1] - r[b + 1] - d[b + 1], r[a + 2] + d[a + 2] - r[b + 2] - d[b + 2])
  }
  reset() { this.d.fill(0); for (const b of this.beams) b[2] = this.len(b[0], b[1]); this.version++ }
  push(a, x, y, z) {
    const d = this.d; a *= 3
    d[a] += x; d[a + 1] += y; d[a + 2] += z
    this.dirty = true
  }
  // Reparte la deformación a los vecinos. Las vigas ceden y conservan parte de la nueva longitud.
  relax(iter = 3) {
    if (!this.dirty) return false
    const { rest: r, d, soft } = this
    for (let n = 0; n < iter; n++) for (const b of this.beams) {
      const a = b[0] * 3, q = b[1] * 3
      const x = r[q] + d[q] - r[a] - d[a], y = r[q + 1] + d[q + 1] - r[a + 1] - d[a + 1], z = r[q + 2] + d[q + 2] - r[a + 2] - d[a + 2]
      const L = Math.hypot(x, y, z) || 1e-6, e = (L - b[2]) / L
      if (Math.abs(e) < 0.035) continue
      // compresión: cede un 55 % (plástico) y el resto empuja al vecino
      const f = (e - Math.sign(e) * 0.035) * 0.42, wa = soft[b[0]] / (soft[b[0]] + soft[b[1]]), wb = 1 - wa
      d[a] += x * f * wa; d[a + 1] += y * f * wa; d[a + 2] += z * f * wa
      d[q] -= x * f * wb; d[q + 1] -= y * f * wb; d[q + 2] -= z * f * wb
      b[2] += (L - b[2]) * 0.12
    }
    const [w, , l] = this.size
    for (let i = 0; i < d.length; i += 3) {
      const m = 0.75 * soft[i / 3]; let q = Math.hypot(d[i], d[i + 1], d[i + 2])
      if (q > m) { q = m / q; d[i] *= q; d[i + 1] *= q; d[i + 2] *= q }
      d[i] = Math.max(-w * 0.3, Math.min(w * 0.3, d[i]))
    }
    this.dirty = false; this.version++
    return true
  }
  // Desplazamiento interpolado en un punto (coordenadas del coche)
  sample(x, y, z, out) {
    const m = this.min, s = this.size, d = this.d
    let u = Math.max(0, Math.min(0.9999, (x - m[0]) / s[0])) * (NX - 1), v = Math.max(0, Math.min(0.9999, (y - m[1]) / s[1])) * (NY - 1), t = Math.max(0, Math.min(0.9999, (z - m[2]) / s[2])) * (NZ - 1)
    const i = u | 0, j = v | 0, k = t | 0; u -= i; v -= j; t -= k
    out[0] = out[1] = out[2] = 0
    for (let c = 0; c < 8; c++) {
      const w = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? t : 1 - t), a = id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)) * 3
      out[0] += d[a] * w; out[1] += d[a + 1] * w; out[2] += d[a + 2] * w
    }
    return out
  }
}
