// Banco de pruebas en llano: 0-100, 100-0 y caída contra el suelo
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'
const world = (grip = 1) => ({ grip, ground: (x, z, g) => { g.h = 0; g.n[0] = 0; g.n[1] = 1; g.n[2] = 0; g.surf = 0; g.bump = 0 }, obstacles: () => ({ segs: [], circles: [] }) })
for (const s of CARS) { const o = [s.id]; for (const gr of [1, 0.72]) { const c = new Car(s, world(gr)); c.repair(); c.reset(0, 0, 0, 0, [0, 1, 0]); c.assist = 1; for (let i = 0; i < 600; i++) { c.input.brake = 1; c.step(STEP) } let t = 0; c.input.brake = 0; c.input.gas = 1; while (c.speed < 27.78 && t < 30) { c.step(STEP); t += STEP } let d = 0, tb = 0; c.input.gas = 0; c.input.brake = 1; while (c.speed > 0.5 && tb < 12) { c.step(STEP); d += c.speed * STEP; tb += STEP } o.push(`grip ${gr}: 0-100 ${t.toFixed(2)} s, 100-0 ${d.toFixed(1)} m`) }
  const c = new Car(s, world()); c.repair(); c.reset(0, 6, 0, 0, [0, 1, 0]); let m = 0, land = 0; for (let i = 0; i < 2400; i++) { c.step(STEP); if (c.grounded) land = 1; if (land && !c.grounded) m = Math.max(m, c.origin()[1]) } o.push(`rebote desde 6 m: ${m.toFixed(2)} m`); console.log(o.join(' | ')) }
