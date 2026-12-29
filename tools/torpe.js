// Una persona torpe jugando con el móvil (solo desarrollo): ve la pista con retraso, el pulgar tiembla y tarda, y los pedales son todo o nada.
// Compara los mandos antiguos (deslizador absoluto y dos pedales) con los nuevos. const { torpe } = await import('/tools/torpe.js')
import { Car, STEP } from '../src/phys/car.js'
const { Ayuda } = await import('../src/game/ayuda.js?v=' + (globalThis.AYUDA || 3))
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export function torpe(W, spec, { dir = 1, s0 = 40, s1 = W.way.L - 70, mandos = 0, seed = 1, max = 700, lag = 0.24, manos = 1, girar = 0, push = 0.78, curve, align, edge, guia = !mandos, quieto = 0, traza } = {}) {
  const road = W.way, c = new Car(spec, W), p = road.at(s0, dir * road.at(s0, 0, {}).hw * 0.45, {}), g = { n: [0, 1, 0] }; W.ground(p.x, p.z, g, 0, p.y + 0.6); c.repair(); c.reset(p.x, g.h, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); c.assist = 1
  let q = seed * 7919; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1, mu = spec.tyre.mu * (W.grip || 1), aid = new Ayuda(road, dir, mu), eye = new Ayuda(road, dir, (mu * push) / 0.6), pr = {}, seen = [], I = c.input, r = { t: 0, off: 0, golpes: 0, reset: 0, maxu: 0, donde: [] }; if (curve !== undefined) aid.curve = curve; if (align !== undefined) aid.align = align; if (edge !== undefined) aid.edge = edge
  // ángulo que le falta al coche para ir como la carretera, derecha positiva
  const skew = () => { const R = c.R, fx = -R[2], fz = -R[8], tx = pr.tx * dir, tz = pr.tz * dir; return Math.atan2(fx * tz - fz * tx, fx * tx + fz * tz) }
  let n = 0, x = 0, want = 0, wob = 0, err = 0, gas = 0, brake = 0, wg = 0, wb = 0, still = 0, tip = 0
  const ramp = (a, v, u, d, dt) => a + clamp(v - a, -d * dt, u * dt)
  while (r.t < max) {
    if (n++ % 10 === 0) {
      const dt = STEP * 10; road.project(c.p[0], c.p[2], pr, pr.i ?? -1, c.p[1]); const v = Math.max(3, c.speed); if (edge !== 0) aid.border?.(pr.s, pr.u * dir, (c.v[2] * pr.tx - c.v[0] * pr.tz) * dir); seen.push([r.t, pr.s, pr.u, v, c.p[0], c.p[2], [...c.R], guia ? aid.lead(pr.s, v, spec.wheelbase, skew()) : 0]); while (seen.length > 1 && seen[1][0] < r.t - lag) seen.shift(); const e = seen[0], sk = guia ? skew() : 0, u = Math.abs(pr.u), hw = road.lerp(road.w, pr.i, pr.f) / 2
      r.maxu = Math.max(r.maxu, u - hw); if (u > hw + 0.2) r.off += dt; if ((pr.s - s1) * dir > 0) { r.ok = true; break }
      // mira un punto por delante y decide cuánto girar; cada 0,1 s cambia de idea
      if (r.t > tip) {
        tip = r.t + 0.1; wob = wob * 0.8 + rnd() * 0.35 * manos; err = err * 0.93 + rnd() * 0.05 * manos; const la = 5 + e[3] * 0.62, tg = road.at(clamp(e[1] + dir * la, 2, road.L - 4), dir * 1.2 + wob, {}), dx = tg.x - e[4], dz = tg.z - e[5], R = e[6], lx = R[0] * dx + R[6] * dz, lz = R[2] * dx + R[8] * dz, a = Math.atan2(lx, -lz), need = Math.atan((2 * spec.wheelbase * Math.sin(a)) / la) * (1 + e[3] * e[3] * 0.0011)
        if (mandos < 0) want = clamp(need / (spec.lockAngle * (0.42 + 0.58 / (1 + e[3] * 0.05))), -1, 1); else { const lim = Math.min(spec.lockAngle, Math.atan((spec.wheelbase * 9.81 * 1.02) / Math.max(e[3] * e[3], 9)) + 0.118); want = clamp((need - e[7]) / lim, -1, 1) } want *= quieto ? 0 : 1 + rnd() * 0.12 * manos; if (girar) want = Math.abs(want) < 0.22 ? 0 : Math.sign(want)
        const lim = eye.v[eye.i(e[1] + dir * e[3] * (lag + 0.25))] * (1 + err); wb = e[3] > lim * 1.04 ? 1 : wb && e[3] > lim * 0.97 ? 1 : 0; wg = !wb && e[3] < lim * 0.98 ? 1 : 0
      }
      const q = (!girar ? 7 : want * x < 0 || !want ? 10 : 3.2) * dt; x += clamp(want - x, -q, q) // el pulgar no se teletransporta
      if (mandos < 0) { const d = Math.sign(x) * Math.pow(Math.abs(x), 1 / 1.5) + rnd() * 0.05 * manos; I.steer = Math.sign(d) * Math.pow(Math.min(1, Math.abs(d)), 1.5); I.analog = true; gas = wg; brake = wb; I.lead = 0 }
      else { I.steer = clamp(x + rnd() * 0.04 * manos, -1, 1); I.analog = false; let G = wg, B = wb; if (mandos === 0) { const a = aid.pedals(pr.s, v); G = a.gas; B = a.brake } else if (mandos === 1) G = B ? 0 : 1; I.lead = guia ? aid.lead(pr.s, v, spec.wheelbase, sk) : 0; gas = ramp(gas, G, 5, 9, dt); brake = ramp(brake, B, 4.2, 9, dt) }
      I.gas = gas; I.brake = brake; if (traza && pr.s > traza[0] && pr.s < traza[1] && n % 60 === 1) (r.traza ||= []).push([pr.s.toFixed(0), 'u', pr.u.toFixed(2), 'v', (c.speed * 3.6).toFixed(0), 'tuerce', (skew() * 57.3).toFixed(0), 'dedo', x.toFixed(2), 'guia', (I.lead * 57.3).toFixed(1), 'gas', gas.toFixed(1), 'fr', brake.toFixed(1)].join(' '))
      if (c.speed < 0.6 && r.t > 2) still += dt; else still = 0
      if (still > 3 || u > 16 || c.R[4] < 0.2) { r.reset++; r.donde.push(Math.round(pr.s)); still = 0; const w = road.at(clamp(pr.s, 12, road.L - 12), dir * 1.2, {}); W.ground(w.x, w.z, g, 0, w.y + 0.6); c.repair(); c.reset(w.x, g.h, w.z, Math.atan2(-w.tx * dir, -w.tz * dir), g.n); c.time = r.t; seen.length = 0; x = want = 0; gas = brake = 0; if (r.reset > 40) break }
    }
    c.step(STEP); r.t += STEP; for (const h of c.impacts) if (h[4] !== 'ground' && h[0] > 2) r.golpes++; c.impacts.length = 0
  }
  r.t = +r.t.toFixed(1); r.off = +r.off.toFixed(1); r.maxu = +r.maxu.toFixed(1); return r
}
