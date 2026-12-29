// Ficha de cada coche para el garaje: 0-100 y velocidad punta medidos con la física del juego, en llano y en seco.
// Uso: node tools/ficha.mjs  (copia la salida en FICHA, en src/game/menu.js)
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'
const world = { grip: 1, ground: (x, z, g) => { g.h = 0; g.n[0] = 0; g.n[1] = 1; g.n[2] = 0; g.surf = 0; g.bump = 0 }, obstacles: () => ({ segs: [], circles: [], boxes: [] }) }
for (const s of CARS) {
  const c = new Car(s, world); c.repair(); c.reset(0, 0, 0, 0, [0, 1, 0]); c.assist = 1; c.auto = true
  for (let i = 0; i < 600; i++) { c.input.brake = 1; c.step(STEP) }
  let t = 0, cien = 0, top = 0; c.input.brake = 0; c.input.gas = 1
  while (t < 75) { c.step(STEP); t += STEP; if (!cien && c.speed > 27.78) cien = t; top = Math.max(top, c.speed) }
  console.log(`  ${s.id}: [${cien.toFixed(1)}, ${Math.round(top * 3.6)}, ${s.tyre.mu}],`)
}
