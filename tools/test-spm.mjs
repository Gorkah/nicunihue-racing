import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Road } from '../src/world/road.js'
import { Patrol, ESCAPE_METRES, ESCAPE_SECONDS } from '../src/game/patrol.js'
import { Squad, Trail } from '../src/game/squad.js'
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

test('Un empujón del jugador hace que el choque posterior cuente como derribo suyo', () => {
  const { patrol, player } = cars()
  patrol.c.reset(0, 0, 0, 0)
  player.v[0] = -4
  patrol.contact({ n: [1,0], d: 0.01, x: 0.9, y: 0.55, z: 1 }, player)
  assert.equal(patrol.state, 'chase')
  assert.ok(patrol.stun > 0 && patrol.blame > 0)
  const b = patrol.c
  b.impacts.push([14, b.p[0], b.p[1], b.p[2], 'tree'])
  patrol.update(1/60, player, true)
  assert.equal(patrol.state, 'wreck')
  assert.deepEqual(patrol.ev, ['hit'])
})

for (const dir of [1,-1]) test('Los puestos son aleatorios, por delante del jugador y separados, sentido ' + dir, () => {
  const { patrol } = cars(dir), model = patrol.m, seen = new Set()
  const world = { road, way: road, stops: [], grip: 1, ground(x, z, g) { g.h = 0 }, obstacles: () => ({ segs: [], circles: [], boxes: [] }) }
  const squad = new Squad([0,1,2].map(() => new Patrol(model, world)), world)
  for (let i=0; i<40; i++) {
    squad.reset(dir)
    const at = squad.units.filter(u => u.state !== 'off').map(u => (seen.add(u.kind), dir > 0 ? u.s0 : road.L - u.s0))
    assert.ok(at.length >= 2 && at[0] > 250)
    for (let k=1; k<at.length; k++) assert.ok(at[k] - at[k-1] >= 420)
    assert.ok(at.at(-1) < road.L - 290)
  }
  assert.deepEqual([...seen].sort(), ['acera','control','ronda','salida'])
})

test('El rastro de la exploración libre devuelve la distancia al jugador y su lado', () => {
  const trail = new Trail(), player = new Car(CARS[0], { grip: 1, ground(x, z, g) { g.h = 0 } })
  for (let i=0; i<=20; i++) { player.reset(0, 0, -i * 5, 0); player.v[2] = -15; trail.add(player) }
  const q = trail.project(2, player.origin()[2] + 40)
  assert.ok(Math.abs(trail.end - q.s - 40) < 0.5 && Math.abs(q.u - 2) < 0.1)
  assert.ok(trail.at(trail.end + 10).z < player.origin()[2] - 9)
  assert.ok(trail.cap(q.s) > 15)
})

for (const side of [-1, 1]) test('El muelle desvía la SPM hacia la rueda que lo pisa, lado ' + side, () => {
  const { patrol, player } = cars(), c = patrol.c
  patrol.world.ground = (x,z,g) => { g.h = 0; g.n = [0,1,0]; g.surf = 0 }
  patrol.world.obstacles = () => ({segs:[], circles:[]})
  c.reset(0,0,0,0,[0,1,0])
  c.frozen = false
  c.v[2] = -25
  c.step(1/600)
  const w = c.wheels.find(w => Math.sign(w.x) === side)
  const coil = {x:w.cx, y:.055, z:w.cz, g:.055, t:2, rest:true}
  patrol.step(1/600,player,[{...coil,t:19},{...coil,y:2},{...coil,x:0}])
  assert.equal(patrol.skid,0)
  patrol.step(1/600,player,[coil])
  assert.ok(coil.used && !coil.rest && coil.vy>0)
  assert.ok(c.w[1]*side < -3 && c.v[0]*side > 5)
  assert.equal(patrol.integrity,100)
  const next = {...coil,used:false}
  patrol.springHit([next])
  assert.equal(next.used,false)
  for(let i=0;i<300;i++) patrol.step(1/600,player,[coil])
  assert.ok(c.p[0]*side>2)
  patrol.reset(1)
  assert.equal(patrol.skid,0)
})
