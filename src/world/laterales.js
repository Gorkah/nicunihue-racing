// Calles y pistas que salen de la carretera (data/*/world.json): dice cuánto se mete un punto en su firme y por dónde queda el borde más cercano.
// `q.in` es la distancia hasta el borde, positiva dentro del firme; (nx, nz) apunta hacia fuera.
const S = 16
export function sideStreets(roads) {
  const m = new Map(), id = (i, j) => i * 8192 + j
  for (const [dirt, w, c] of roads) for (let i = 0; i + 3 < c.length; i += 2) {
    const ax = c[i], az = c[i + 1], bx = c[i + 2] - ax, bz = c[i + 3] - az, l = Math.hypot(bx, bz); if (l < 0.05 || l > 9) continue // los huecos de más de 9 m no se dibujan
    const q = [ax, az, bx, bz, w / 2, dirt, l]
    for (let a = Math.floor(Math.min(ax, ax + bx) / S); a <= Math.floor(Math.max(ax, ax + bx) / S); a++) for (let b = Math.floor(Math.min(az, az + bz) / S); b <= Math.floor(Math.max(az, az + bz) / S); b++) { const k = id(a, b); m.has(k) ? m.get(k).push(q) : m.set(k, [q]) }
  }
  return (x, z, o = {}) => {
    o.in = -1e9; const a = Math.floor(x / S), b = Math.floor(z / S)
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const L = m.get(id(i, j)); if (L) for (const q of L) {
      const t = Math.max(0, Math.min(1, ((x - q[0]) * q[2] + (z - q[1]) * q[3]) / (q[6] * q[6]))), dx = x - q[0] - q[2] * t, dz = z - q[1] - q[3] * t, d = Math.hypot(dx, dz)
      if (q[4] - d > o.in) { o.in = q[4] - d; o.dirt = q[5]; o.hw = q[4]; if (d > 0.05) { o.nx = dx / d; o.nz = dz / d } else { o.nx = -q[3] / q[6]; o.nz = q[2] / q[6] } }
    } }
    return o
  }
}
