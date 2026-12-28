import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'

const empty = { segs: [], circles: [] }

// Misma recta plana, neumáticos a temperatura de salida y ruedas ya en rotación.
function stop(spec, kmh, grip, brake = 1) {
  const car = new Car(spec, { grip, ground() {}, obstacles: () => empty })
  car.repair()
  car.v[2] = -kmh / 3.6
  car.gear = Math.min(spec.gears.length, kmh > 120 ? 5 : kmh > 75 ? 4 : 3)
  for (const w of car.wheels) w.om = -car.v[2] / spec.tyre.r
  car.om = car.wheels[0].om * car.ratio()
  car.input.brake = brake
  for (let i = 0; i < 10 / STEP && car.speed > 0.15; i++) car.step(STEP)
  assert.ok(Math.abs(car.speed) <= 0.15, spec.id + ' no se detuvo')
  assert.ok(Math.abs(car.p[0]) < 0.25, spec.id + ' se desvía al frenar')
  return -car.p[2]
}

for (const [speed, grip, brake, min, max] of [
  [60, 1, 1, 12, 13.5],
  [100, 1, 1, 34, 35.5],
  [150, 1, 1, 75, 78],
  [100, 0.72, 1, 47, 48.5],
  [100, 1, 0.5, 41, 43],
]) {
  test('Frenada desde ' + speed + ' km/h, agarre ' + grip + ', pedal ' + brake, () => {
    const distances = CARS.map(spec => stop(spec, speed, grip, brake))
    const shortest = Math.min(...distances), longest = Math.max(...distances)
    assert.ok(shortest >= min && longest <= max, JSON.stringify(distances))
    assert.ok(longest - shortest < (speed > 100 ? 1 : 0.6), JSON.stringify(distances))
  })
}
