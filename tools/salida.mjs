// Banco de la salida: launch control de la Battle Bus en llano, cuesta y con volante. Imprime ángulo, altura delantera y velocidad.
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'
const s = CARS.find((c) => c.id === 'espace'), R = 180 / Math.PI
for (const [nm, slope, steer] of [['llano', 0, 0], ['subida 7 %', 0.07, 0], ['bajada 7 %', -0.07, 0], ['girando', 0, 0.5]]) {
  const l = Math.hypot(1, slope), n = [0, 1 / l, slope / l], world = { grip: 1, ground: (x, z, g) => { g.h = -z * slope; g.n[0] = 0; g.n[1] = n[1]; g.n[2] = n[2]; g.surf = 0; g.bump = 0 }, obstacles: () => ({ segs: [], circles: [] }) }
  const c = new Car(s, world); c.repair(); c.reset(0, 0, 0, 0, n); c.assist = 1; c.lcOn = true; c.input.gas = 1; let o = [], mx = 0, roll = 0, t100 = 0
  for (let i = 0; i < 600 * 7; i++) { c.input.steer = steer * (i > 900 ? 1 : 0); c.step(STEP); mx = Math.max(mx, c.lcA); roll = Math.max(roll, Math.abs(c.R[3])); if (!t100 && c.speed > 27.78) t100 = i * STEP; if (i % 240 === 0) o.push(`${(i * STEP).toFixed(1)}s ${c.lc} ${c.rpm | 0}rpm ${c.gear}ª ${(c.speed * 3.6) | 0}km/h ${(Math.asin(-c.R[5] * n[1] - c.R[8] * n[2]) * R).toFixed(0)}° x${c.p[0].toFixed(1)}`) }
  console.log(nm, `máx ${(mx * R).toFixed(1)}°, balanceo ${(Math.asin(roll) * R).toFixed(1)}°, 0-100 ${t100.toFixed(2)} s\n  ` + o.join(' | '))
}
