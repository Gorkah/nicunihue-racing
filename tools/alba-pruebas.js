// Comprobaciones del Parc de l'Alba en el juego (solo desarrollo, en localhost).
// `libre()`: nada sólido invade los carriles; `rueda(s)`: el tráfico circula sin atascarse durante `s` segundos simulados.
const near = (a, b, x, z) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }
export function choca(W, x, z, y, r) {
  const o = W.obstacles(x, z), hit = []
  for (const s of o.segs) if (s.bot < y + 1.2 && s.top > y + 0.25) { const d = near([s.ax, s.az], [s.bx, s.bz], x, z) - s.pad; if (d < r) hit.push(['seg', s.kind, +d.toFixed(2)]) }
  for (const c of o.circles) if (!c.gone && c.top > y + 0.25 && (c.bot ?? -1e9) < y + 1.2) { const d = Math.hypot(c.x - x, c.z - z) - c.r; if (d < r) hit.push(['circ', c.kind, +d.toFixed(2)]) }
  for (const b of o.boxes) if (b.bot < y + 1.2 && b.top > y + 0.25) { const X = x - b.x, Z = z - b.z, a = Math.abs(X * b.fx + Z * b.fz) - b.L, c = Math.abs(Z * b.fx - X * b.fz) - b.W, d = Math.hypot(Math.max(0, a), Math.max(0, c)); if (d < r) hit.push(['box', b.kind, +d.toFixed(2)]) }
  return hit
}
export async function libre(r = 1) {
  const d = window.dbg, { W } = d; Object.assign(d.opt, { stage: 9, dir: -1, hora: 0, wet: 0, traffic: 0 }); await d.start(); d.audio.mute?.(true); const alba = await (await fetch('/data/uab/alba.json')).json(), bad = []; let n = 0
  const mira = (name, x, z, yaw, hw) => { for (const u of [-hw + 1.1, -hw / 2, 0, hw / 2, hw - 1.1]) { const a = x + Math.cos(yaw) * u, b = z - Math.sin(yaw) * u, g = { n: [0, 1, 0] }; W.ground(a, b, g, 0); n++; for (const h of choca(W, a, b, g.h, r)) bad.push([name, Math.round(a + 2208), Math.round(b + 2336), ...h]) } }
  for (const [name, w, l] of alba.roads) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); for (let s = 0; s < L; s += 1.5) mira(name, ax - 2208 + ((bx - ax) * s) / L, az - 2336 + ((bz - az) * s) / L, yaw, w / 2) }
  const seen = new Set(); return { puntos: n, malos: bad.length, lista: bad.filter((b) => { const k = b.slice(0, 1).concat(Math.round(b[1] / 8), Math.round(b[2] / 8), b[3], b[4]).join(); return !seen.has(k) && seen.add(k) }).slice(0, 40) }
}
export async function rueda(s = 60, at = [240, 1500]) {
  const d = window.dbg; Object.assign(d.opt, { stage: 9, dir: -1, hora: 0, wet: 0, traffic: 1 }); await d.start(); d.audio.mute?.(true); const c = d.G.c, g = { n: [0, 1, 0] }; d.W.ground(at[0] - 2208, at[1] - 2336, g, 0); c.reset(at[0] - 2208, g.h, at[1] - 2336, 0, g.n); c.frozen = true
  const T = d.traffic, still = new Map(), worst = new Map(), own = new Set(); let max = 0
  for (let i = 0; i < s * 20; i++) { T.update(1 / 20, c, null, () => true); let on = 0; T.list.forEach((q, j) => { if (!q.on) return; on++; if (d.W.streets.albaRoutes.includes(q.R0)) own.add(j); const v = q.v < 0.3 && q.phase !== 'wait' && q.phase !== 'sign' ? (still.get(j) || 0) + 0.05 : 0; still.set(j, v); if (v > (worst.get(j)?.t || 0)) worst.set(j, { t: +v.toFixed(1), x: Math.round(q.x + 2208), z: Math.round(q.z + 2336), bus: !!q.bus }) }); max = Math.max(max, on) }
  return { max, enElPoligono: own.size, parados: [...worst.values()].filter((q) => q.t > 12) }
}
// recorre cada circuito del campus y del polígono por el eje y a un metro de cada lado
export async function tramos(list, r = 0.95) {
  const d = window.dbg, out = {}
  for (const stage of list) {
    Object.assign(d.opt, { stage, dir: 1, hora: 0, wet: 0, traffic: 0 }); await d.start(); d.audio.mute?.(true); const { W } = d, L = W.way.length ?? W.way.L, bad = [], hz = []; let prev = null
    for (let s = 5; s < L - 5; s += 2) for (const u of [-1, 0, 1]) { const q = W.way.at(s, u, {}), g = { n: [0, 1, 0] }; W.ground(q.x, q.z, g, 0, q.y + 0.6); for (const h of choca(W, q.x, q.z, g.h, r)) bad.push([Math.round(s), u, ...h]); if (!u) { if (prev !== null && Math.abs(g.h - prev) > 0.55) hz.push([Math.round(s), +(g.h - prev).toFixed(2)]); prev = g.h } }
    out[stage] = [Math.round(L), bad.length, bad.slice(0, 4).map(String), hz.slice(0, 4).map(String)]
  }
  return out
}
