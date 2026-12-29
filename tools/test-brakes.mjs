import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'
import { Input } from '../src/game/input.js'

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
  [60, 1, 1, 10, 10.8],
  [100, 1, 1, 27.8, 28.7],
  [150, 1, 1, 62, 63],
  [60, 0.72, 1, 14, 14.8],
  [100, 0.72, 1, 38.6, 39.4],
  [100, 1, 0.5, 33.6, 34.6],
]) {
  test('Frenada desde ' + speed + ' km/h, agarre ' + grip + ', pedal ' + brake, () => {
    const distances = CARS.map(spec => stop(spec, speed, grip, brake))
    const shortest = Math.min(...distances), longest = Math.max(...distances)
    assert.ok(shortest >= min && longest <= max, JSON.stringify(distances))
    assert.ok(longest - shortest < (speed > 100 ? 1 : 0.6), JSON.stringify(distances))
  })
}

test('El freno táctil y el teclado llegan al máximo en 150 ms y permiten toques suaves', t => {
  const previous = globalThis.addEventListener
  globalThis.addEventListener = () => {}
  t.after(() => {
    if (previous) globalThis.addEventListener = previous
    else delete globalThis.addEventListener
  })
  for (const fps of [60, 120]) {
    const keyboard = new Input(), mobile = new Input()
    keyboard.k.KeyS = 1
    mobile.touch.active = true
    mobile.touch.brake = 1
    for (let frame = 1; frame <= fps * 0.15; frame++) {
      keyboard.update(1 / fps)
      mobile.update(1 / fps)
      assert.equal(mobile.brake, keyboard.brake)
      if (frame === 1) assert.ok(mobile.brake > 0 && mobile.brake < 0.2)
    }
    assert.equal(mobile.brake, 1)
  }
})
