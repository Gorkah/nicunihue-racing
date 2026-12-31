// Piloto de pruebas de «On va en Pico?» (solo desarrollo): sigue al Focus con la física real en la partida abierta.
// hueco: metros que intenta dejar. Devuelve lo que ha pasado: distancia, choques, a dónde iba y cómo acaba.
export function sigue(d, { hueco = 45, empuje = 0.62, max = 260 } = {}) {
  const G = d.G, c = G.c, q = G.mision, { l, v, n } = q.tr, I = d.input, spec = c.spec, o = { a: q.m.a, largo: n, t: 0, min: 1e9, max: 0, hits: 0, traza: [], frases: [], v: 0, salto: 0, hunde: 0, fin: '' }; let k = 0, px = q.x, pz = q.z, py = q.y, quieto = 0, atras = 0, ant = d.audio.shot
  d.audio.shot = function (id, ...a) { if (/^poli-/.test(id)) o.frases.push([+o.t.toFixed(0), id.slice(5)]); return ant.call(this, id, ...a) }; I.update = () => {}
  o.paso = () => {
    if (d.state === 'end') { o.fin = document.getElementById('et').textContent + ' · ' + document.getElementById('er').textContent; d.audio.shot = ant; return false } if (d.state !== 'race') { I.gas = I.brake = I.steer = 0; return true } o.t += 1 / 60; if (o.t > max) { o.fin = 'tiempo'; return false }
    let b = 1e9; for (let j = Math.max(0, k - 8); j < Math.min(n, k + 40); j++) { const e = Math.hypot(l[j][0] - c.p[0], l[j][1] - c.p[2]); if (e < b) { b = e; k = j } }
    const D = Math.hypot(q.x - c.p[0], q.z - c.p[2]), s = c.speed; if (!q.parado) { o.min = Math.min(o.min, D); o.max = Math.max(o.max, D) } const paso = Math.hypot(q.x - px, q.z - pz); o.salto = Math.max(o.salto, paso, Math.abs(q.y - py) * 2); px = q.x; pz = q.z; py = q.y; o.v = Math.max(o.v, q.v)
    for (const b of d.traffic?.list || []) { if (!b.on) continue; const ex = b.x - q.x, ez = b.z - q.z, e = Math.hypot(ex, ez); if (e < 12) { const R = q.c.R, X = Math.abs(ex * R[0] + ez * R[6]) - (b.spec.dim[0] + spec.dim[0]) / 2, Z = Math.abs(ex * R[2] + ez * R[8]) - (b.spec.dim[2] + spec.dim[2]) / 2, k = Math.max(X, Z); if (k < (o.trafico ?? 9)) { o.trafico = +k.toFixed(2); o.donde = [Math.round(o.t), +X.toFixed(2), +Z.toFixed(2), +q.v.toFixed(1), +Math.hypot(b.vx || 0, b.vz || 0).toFixed(1)] } } } o.lado = Math.min(o.lado ?? 9, +q.u.toFixed(1))
    const tope = q.parado ? (D < 14 ? 0 : Math.max(3, D * 0.35)) : Math.max(0, q.v + (D - hueco) * 0.35), cur = Math.sqrt(Math.min(...[2, 8, 16, 24, 34].map((a) => v[Math.min(n - 2, k + a)] ** 2 + 2 * 4.2 * a))) * (0.8 + empuje * 0.35)
    const la = 4 + Math.abs(s) * 0.38, g = l[Math.min(n - 1, k + Math.round(la))], w = c.inv(g[0] - c.p[0], 0, g[1] - c.p[2]), a = Math.atan2(w[0], -w[2]), e = Math.min(tope, cur) - s; I.analog = true; I.steer = Math.max(-1, Math.min(1, Math.atan((2 * spec.wheelbase * Math.sin(a)) / la) / (spec.lockAngle * (0.42 + 0.58 / (1 + Math.abs(s) * 0.05))))); I.gas = e > 0.2 ? Math.min(1, e * 0.35 + 0.2) : 0; I.brake = e < -0.5 || tope === 0 ? Math.min(1, Math.max(0.4, -e * 0.24)) : 0
    if (Math.abs(s) < 0.5 && tope > 2) { if ((quieto += 1 / 60) > 3) { atras = 1.8; quieto = 0; o.atasco = (o.atasco || 0) + 1 } } else quieto = 0; if (atras > 0) { atras -= 1 / 60; I.gas = 0; I.brake = 1; I.steer *= -1 }
    if (Math.floor(o.t / 6) !== Math.floor((o.t - 1 / 60) / 6)) o.traza.push([Math.round(o.t), Math.round(D), Math.round(q.v * 3.6), +q.visto.toFixed(2), +q.perdido.toFixed(2), +q.u.toFixed(1)]); return true
  }
  return o
}
