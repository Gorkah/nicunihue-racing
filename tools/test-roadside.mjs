import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.js'
import { loosePost, markPart, bindParts, updateFlights, restorePosts } from '../src/world/breakables.js'
import { tidy } from '../src/world/celdas.js'
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'

const empty = {segs:[],circles:[]}
const flat = {grip:1, ground(){}, obstacles:()=>empty}

test('Los once coches giran a 80 km/h sin volcar', () => {
  for (const spec of CARS) {
    const c = new Car(spec, flat)
    c.repair()
    c.v[2] = -80/3.6
    c.gear = Math.min(4,spec.gears.length)
    for (const w of c.wheels) w.om = -c.v[2]/spec.tyre.r
    c.om = c.wheels[0].om*c.ratio()
    c.input.steer = 1
    for (let i=0;i<1/STEP;i++) c.step(STEP)
    assert.ok(c.p[0] > 4 && c.R[4] > 0.95, spec.id)
  }
})

test('Un golpe grave conserva la chapa deformada y limita los efectos mecánicos', () => {
  const c = new Car(CARS[0],flat)
  c.repair()
  for (let i=0;i<c.lattice.d.length;i+=3) {
    c.lattice.d[i]=0.22
    c.lattice.d[i+2]=0.53
  }
  const dent=c.lattice.d.slice()
  c.mech()
  assert.deepEqual(c.lattice.d,dent)
  assert.ok(c.health.engine >= 0.77 && c.health.engine < 1)
  assert.ok(c.wheels.every(w=>Math.abs(w.toe)<0.055 && Math.abs(w.camber)<0.08))
})

test('El poste sale despedido una sola vez, deja libre el paso y reaparece al reiniciar', () => {
  const scene=new T.Scene(), mat=new T.MeshBasicMaterial()
  const obs={flights:[],circle:(x,z,r,top,o)=>({x,z,r,top,...o})}
  const prop=loosePost(obs,0,0,-1,3,0.07)
  for (const x of [0,5]) {
    const m=new T.Mesh(new T.BoxGeometry(0.1,3,0.1),mat)
    m.position.set(x,1.5,-1)
    scene.add(m)
    if (!x) markPart(m,0,prop)
  }
  tidy(scene)
  bindParts(scene)
  const indices=scene.children[0].geometry.index.array, initial=indices.slice()
  const car=new Car(CARS[0],{...flat,obstacles:()=>({segs:[],circles:prop.contacts})})
  car.repair()
  car.v[2]=-25
  car.collide(STEP)
  car.collide(STEP)
  assert.equal(obs.flights.length,1)
  assert.ok(car.speed>24 && car.speed<25)
  assert.equal(car.damage,0)
  const terrain={height:()=>0}
  updateFlights(obs,scene,terrain,0.05)
  const body=obs.flights[0].body
  assert.ok(body.position.z < -1 && body.position.y > 1.5 && body.rotation.x !== 0)
  assert.notDeepEqual(indices,initial)
  assert.deepEqual(indices.slice(36),initial.slice(36))
  for(let i=0;i<110;i++) updateFlights(obs,scene,terrain,0.05)
  assert.equal(body.parent,null)
  restorePosts(obs)
  assert.deepEqual(indices,initial)
  assert.equal(prop.contacts[0].gone,false)
})
