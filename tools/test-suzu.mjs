import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'

const suzu = CARS.find(c => c.id === 'suzu')
function vehicle(spec, surf) {
  const car = new Car(spec, { grip: 1, ground(x, z, g) { g.surf = surf }, obstacles: () => ({ segs: [], circles: [] }) })
  car.repair()
  return car
}

test('Suzu conserva su aceleración en tierra y arcén', () => {
  function run(spec, surf) {
    const car = vehicle(spec, surf)
    car.input.gas = 1
    for (let i = 0; i < 6 / STEP; i++) car.step(STEP)
    return car.speed
  }
  const road = run(suzu, 0), dirt = run(suzu, 2)
  assert.ok(road > 10 && dirt > road * .9 && run(suzu, 1) > road * .9)
  assert.ok(dirt > run({ ...suzu, offroad: false }, 2) * 1.1)
})

test('Suzu absorbe más del 95 % de la deformación de un impacto', () => {
  function dent(spec) {
    const car = vehicle(spec, 0), L = car.lattice
    car.step(STEP)
    car.v[2] = -30
    car.hit(L.surface[0], .35, 0, 0, 1, 0, 0, -2, {}, 1, STEP)
    return Math.max(...L.d)
  }
  const normal = dent({ ...suzu, damageScale: 1 }), reinforced = dent(suzu)
  assert.ok(reinforced > 0 && reinforced < .05 * normal)
})
