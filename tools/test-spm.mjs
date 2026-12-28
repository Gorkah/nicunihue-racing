import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Road } from '../src/world/road.js'
import { Patrol, ESCAPE_METRES, ESCAPE_SECONDS } from '../src/game/patrol.js'
import { Car } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'

const road = new Road(readFileSync(new URL('../data/uab/road.bin', import.meta.url)).buffer, true)
function cars(dir = 1) {
  const world = { road, grip: 1, ground(x, z, g) { g.h = 0 } }
  const blank = { set() {} }
  const model = {
    root: { position: blank, quaternion: blank }, def: { update() {} },
    wheels: Array.from({ length: 4 }, () => ({ g: { position: blank, rotation: blank }, spin: { rotation: {} } }))
  }
  const patrol = new Patrol(model, world), player = new Car(CARS[0], world)
  patrol.reset(dir)
  patrol.pursue()
  patrol.ev.length = 0
  return { patrol, player }
}

test('Una embestida de la patrulla por detrás empuja sin destruirla', () => {
  const { patrol, player } = cars()
  const b = patrol.c
  b.reset(0, 0, 4, 0)
  player.v[2] = -12
  b.v[2] = -28
  patrol.contact({ n: [0,-1], d: 0.02, x: 0, y: 0.55, z: 2 }, player)
  assert.ok(player.speed > 12)
  assert.equal(patrol.integrity, 100)
  assert.equal(patrol.state, 'chase')
  assert.deepEqual(patrol.ev, [])
})

test('Un roce no cuenta, un golpe lateral fuerte daña una vez y otro separado derriba', () => {
  const { patrol, player } = cars()
  patrol.c.reset(0, 0, 0, 0)
  const hit = v => {
    player.v[0] = -v
    patrol.c.v[0] = 0
    patrol.contact({ n: [1,0], d: 0.01, x: 0.9, y: 0.55, z: 1 }, player)
  }
  hit(2)
  assert.equal(patrol.integrity, 100)
  hit(14)
  const left = patrol.integrity
  assert.ok(left > 0 && left < 50)
  hit(14)
  assert.equal(patrol.integrity, left)
  patrol.cooldown = 0
  patrol.clear = 0.04
  hit(14)
  assert.equal(patrol.integrity, left)
  patrol.clear = 1
  hit(14)
  hit(14)
  assert.equal(patrol.state, 'wreck')
  assert.deepEqual(patrol.ev, ['hit'])
  assert.ok(patrol.c.wheels.some(w => w.broken))
  patrol.reset(1)
  assert.equal(patrol.integrity, 100)
  assert.equal(patrol.state, 'wait')
  assert.ok(patrol.c.wheels.every(w => !w.broken))
})

for (const dir of [1,-1]) test('Solo se escapa con ventaja sostenida, sentido ' + dir, () => {
  const { patrol, player } = cars(dir)
  const advance = (metres, frames) => {
    const p = road.at(1140 + dir * (metres + 5), 0, {})
    player.reset(p.x, 0, p.z, 0)
    for (let i=0; i<frames; i++) patrol.update(1/60, player, true)
  }
  advance(6, 60 * 55)
  assert.equal(patrol.state, 'chase')
  advance(ESCAPE_METRES + 10, (ESCAPE_SECONDS - 1) * 60)
  assert.ok(patrol.escape > 3)
  advance(30, 2)
  assert.equal(patrol.escape, 0)
  advance(ESCAPE_METRES + 10, ESCAPE_SECONDS * 60 - 1)
  assert.equal(patrol.state, 'chase')
  advance(ESCAPE_METRES + 10, 3)
  assert.equal(patrol.state, 'quit')
  assert.deepEqual(patrol.ev, ['lost'])
})

test('Los bordillos y varios contactos con el mismo muro no provocan un derribo instantáneo', () => {
  const { patrol, player } = cars()
  const b = patrol.c
  player.reset(...b.origin(), 0)
  const impact = (v, kind) => [v, b.p[0], b.p[1], b.p[2], kind]
  b.impacts.push(impact(15, 'ground'), impact(6, 'rail'))
  patrol.update(1/60, player, true)
  assert.equal(patrol.integrity, 100)
  b.impacts.push(impact(24,'wall'), impact(18,'wall'))
  patrol.update(1/60, player, true)
  assert.equal(patrol.state, 'chase')
  const left = patrol.integrity
  assert.ok(left > 0 && left < 100)
  b.impacts.push(impact(23,'wall'))
  patrol.update(1/60, player, true)
  assert.equal(patrol.integrity, left)
})
