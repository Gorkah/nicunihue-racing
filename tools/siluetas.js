// Dibujo y ficha de cada circuito para el menú (data/tramos.json). Con el juego abierto en localhost, en el mapa que toque:
//   (await import('/tools/siluetas.js')).saca([23, 24])  → JSON para mezclar en data/tramos.json
export async function saca(ids) {
  const g = window.dbg, out = {}, { paceNotes } = await import('/src/game/notes.js'), { stage, dir, modo } = g.opt; Object.assign(g.opt, { dir: 1, modo: 'crono' })
  for (const id of ids) {
    g.opt.stage = id; await g.start(); g.audio.mute(true)
    const s = g.G.stage, R = g.W.way, i0 = Math.round(s.a / 2), i1 = Math.round(s.b / 2), P = []
    for (let k = 0; k <= 90; k++) { const i = Math.max(0, Math.min(R.n - 1, Math.round(i0 + ((i1 - i0) * k) / 90))); P.push([R.x[i], R.z[i]]) }
    let sube = 0, baja = 0, ref = R.y[i0]; for (let i = i0; i <= i1 && i < R.n; i++) { const e = R.y[i] - ref; if (Math.abs(e) > 0.5) { e > 0 ? (sube += e) : (baja -= e); ref = R.y[i] } }
    const X = P.map((p) => p[0]), Z = P.map((p) => p[1]), x0 = Math.min(...X), z0 = Math.min(...Z), w = Math.max(...X) - x0, h = Math.max(...Z) - z0, k = 100 / Math.max(w, h)
    out[id] = { curvas: paceNotes(R, s.a, s.b, 1).length, sube: Math.round(sube), baja: Math.round(baja), vuelta: Math.hypot(P[0][0] - P[90][0], P[0][1] - P[90][1]) > 30 ? 0 : 1, d: P.flatMap((p) => [Math.round((p[0] - x0) * k + (100 - w * k) / 2), Math.round((p[1] - z0) * k + (100 - h * k) / 2)]) }
  }
  Object.assign(g.opt, { stage, dir, modo }); g.toMenu(); return JSON.stringify(out)
}
