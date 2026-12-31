// Piloto de pruebas de los encargos (solo desarrollo): sigue la ruta del plano con la física real, sin dibujar, y para dentro del círculo.
import { Car, STEP } from '../src/phys/car.js'
import { Ruta, punto, salida } from '../src/game/misiones.js'
export function recorre(W, spec, i, desde = 0, { push = 0.62, max = 400, traza, vivo, pasa } = {}) {
  const m = i; punto(W, m.a); punto(W, m.de[0]); const q = W.sitios[m.a], s = salida(W, m, desde), c = vivo ? vivo.G.c : new Car(spec, W); if (!vivo) { c.repair(); c.assist = 2; c.reset(s.x, s.y, s.z, s.yaw, s.n); c.frozen = false }
  const R = new Ruta(W, m.a).desde(s.x, s.z), P = [], out = { t: 0, m: Math.round(R.m), top: 0, hits: [], air: 0 }; let ax = R.l[0][0], az = R.l[0][1]; P.push([ax, az])
  for (let k = 1; k < R.l.length; k++) { const [x, z] = R.l[k]; let d = Math.hypot(x - ax, z - az); while (d >= 2) { ax += ((x - ax) * 2) / d; az += ((z - az) * 2) / d; P.push([ax, az]); d = Math.hypot(x - ax, z - az) } } P.push([q.x, q.z])
  for (let n = 0; n < 12; n++) for (let k = 1; k < P.length - 1; k++) for (const e of [0, 1]) P[k][e] = (P[k - 1][e] + 2 * P[k][e] + P[k + 1][e]) / 4
  const mu = spec.tyre.mu * push, V = P.map((p, k) => { const a = P[Math.max(0, k - 4)], b = P[Math.min(P.length - 1, k + 4)], h = Math.atan2(p[0] - a[0], p[1] - a[1]), j = Math.atan2(b[0] - p[0], b[1] - p[1]), t = Math.abs(Math.atan2(Math.sin(j - h), Math.cos(j - h))) / 8; return !pasa && (k < 4 || k > P.length - 5) ? 9 : Math.min(48, Math.sqrt((mu * 9.81) / Math.max(t, 1e-4))) }); V[V.length - 1] = pasa ? 30 : 0; for (let k = V.length - 2; k >= 0; k--) V[k] = Math.min(V[k], Math.sqrt(V[k + 1] ** 2 + 2 * mu * 5.5 * 2))
  let k = 0, n = 0, quieto = 0, atasco = 0, last = 0, atras = 0
  const ctl = (STEP) => {
      let b = 1e9; for (let j = Math.max(0, k - 4); j < Math.min(P.length, k + 25); j++) { const d = Math.hypot(P[j][0] - c.p[0], P[j][1] - c.p[2]); if (d < b) { b = d; k = j } } out.lejos = Math.max(out.lejos || 0, b)
      const v = c.speed, la = 4 + Math.abs(v) * 0.38, g = P[Math.min(P.length - 1, k + Math.round(la / 2))], d = c.inv(g[0] - c.p[0], 0, g[1] - c.p[2]), a = Math.atan2(d[0], -d[2]), D = Math.hypot(q.x - c.p[0], q.z - c.p[2]), dentro = D < q.r; c.input.analog = true
      c.input.steer = Math.max(-1, Math.min(1, Math.atan((2 * spec.wheelbase * Math.sin(a)) / la) / (spec.lockAngle * (0.42 + 0.58 / (1 + Math.abs(v) * 0.05))))); const e = (!pasa && D < q.r * 0.55 ? 0 : Math.max(2.5, V[Math.min(P.length - 1, k + Math.round(Math.abs(v) * 0.06))])) - v; c.input.gas = e > 0 ? Math.min(1, e * 0.35 + 0.2) : 0; c.input.brake = e < -0.5 || (!pasa && D < q.r * 0.55) ? Math.min(1, Math.max(0.5, -e * 0.24)) : 0
      if (atras > 0) { atras -= STEP * 10; c.input.gas = 0; c.input.brake = 1; c.input.steer *= -1 }
      if (dentro && Math.hypot(c.v[0], c.v[2]) < 1.2) { quieto += STEP * 10; if (quieto > 1.1) { out.ok = true; return 1 } } else quieto = 0
      if (k > last) { last = k; atasco = 0 } else if (!dentro && (atasco += STEP * 10) > 5) { if ((out.marcha || 0) >= (vivo ? 14 : 1)) { out.stuck = P[k].map((q, e) => +(q - [-2208, -2336][e]).toFixed(1)); return 1 } out.marcha = (out.marcha || 0) + 1; atasco = vivo ? -1.5 : -4; atras = 2.2 }
      out.top = Math.max(out.top, v * 3.6); if (traza && n % 1000 === 1) traza.push([+(c.p[0] + 2208).toFixed(0), +(c.p[2] + 2336).toFixed(0), +c.p[1].toFixed(1), Math.round(v * 3.6)])
      }
  // en la partida abierta: el mismo piloto a los mandos, fotograma a fotograma
  if (vivo) { const I = vivo.input; I.update = () => {}; return (n) => { if (vivo.state !== 'race') { I.gas = I.brake = I.steer = 0; return } ctl(1 / 600); for (const e of ['gas', 'brake', 'steer', 'analog']) I[e] = c.input[e] } }
  while (out.t < max) { if (n++ % 10 === 0 && ctl(STEP)) break
    c.step(STEP); out.t += STEP; if (c.grounded < 2) out.air += STEP; for (const h of c.impacts) out.hits.push([+h[0].toFixed(1), h[4], +(c.p[0] + 2208).toFixed(0), +(c.p[2] + 2336).toFixed(0)]); c.impacts.length = 0
  }
  out.dmg = +c.damage.toFixed(2); for (const e of ['t', 'top', 'air', 'lejos']) out[e] = +out[e].toFixed(1); out.nh = out.hits.length; out.hits = out.hits.slice(0, 6); return out
}
