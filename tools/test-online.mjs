import test from 'node:test'
import assert from 'node:assert/strict'
import { readRoom, validPose } from '../src/game/online.js'
import { CARS } from '../src/cars/specs.js'

const stages = Array.from({length:30},()=>['Prueba'])
const key = 'nr-'+'a'.repeat(32)
const parse = (sala,pista) => readRoom('#'+new URLSearchParams({sala,pista}),stages,CARS)

test('La sala conserva el coche, el sentido y el tiempo del anfitrión y desactiva el tráfico',()=>{
  for (const {id} of CARS) for (const sala of ['new',key]) {
    const room = parse(sala,'29,-1,1,0,'+id)
    assert.deepEqual(room,{id:sala,setup:{stage:29,dir:-1,wet:1,hora:0,car:id,traffic:0,poder:0,spm:0}})
    for(const hora of [1,2]) assert.equal(parse(sala,'29,-1,1,'+hora+','+id).setup.hora,hora)
    assert.deepEqual(parse(sala,'29,-1,1,0,'+id+',1,0').setup,{...room.setup,poder:1})
  }
})
test('Se descartan enlaces incompletos y opciones inexistentes',()=>{
  for (const invalid of ['30,1,1,1,suzu','0,0,1,1,suzu','0,1,2,1,suzu','0,1,1,3,suzu','0,1,1,1,spm','0,1,1,1,suzu,extra','0,1,1,1,suzu,1','0,1,1,1,suzu,2,0','0,1,1,1,suzu,1,1,1','']) {
    assert.equal(parse(key,invalid),null)
  }
  assert.equal(parse('a'.repeat(64),'0,1,0,1,suzu'),null)
})
test('Las posiciones exigen coordenadas finitas, rotación unitaria y progreso válido',()=>{
  const pose = [100,5,-12,0,0,0,1,.4]
  assert.ok(validPose(pose))
  for (const data of [null,{},[],pose.slice(1),pose.with(0,Infinity),pose.with(5,NaN),pose.with(6,0),pose.with(7,-1),pose.with(7,1.1)]) {
    assert.equal(validPose(data),false)
  }
})

import {grid,botStep,collisions} from '../src/game/rivals.js'
import {Car,STEP} from '../src/phys/car.js'
import * as T from '../lib/three.module.js'

const way={at:(s,u=0)=>({x:u,y:0,z:-s,tx:0,tz:-1,hw:3.5})}
test('Parrilla separada y rivales que completan ambos sentidos',()=>{
  for (const stage of [{a:2,b:502},{a:502,b:2}]) {
    const slots=Array.from({length:10},(_,i)=>grid(way,stage,i))
    for (const [i,p] of slots.entries()) for(const q of slots.slice(i+1))
      assert.ok(Math.abs(p.s-q.s)>5 || Math.abs(p.u-q.u)>2)
    const bot={...slots[1],side:Math.sign(slots[1].u),v:0,drift:0,pace:30,acc:4}
    for(let i=0;i<1800;i++) assert.ok(validPose(botStep(bot,way,stage,1/60,false,[])))
    assert.equal(bot.s,stage.b)
  }
})
test('Una embestida deforma el coche y transfiere impulso al rival',()=>{
  const world={ground(){},obstacles:()=>({circles:[],segs:[]})},spec=CARS[0]
  const c=new Car(spec,world), contacts=collisions(world,spec)
  c.repair()
  const rival={car:new T.Group(),bot:true,v:0,dir:1,drift:0}
  rival.car.position.z=-spec.dim[2]-.1
  contacts.add(rival)
  c.v[2]=-22
  for(let i=0;i<35;i++) c.step(STEP)
  assert.ok(c.damage>0 && rival.v>0 && c.v[2]>-21)
  contacts.clear()
  assert.equal(world.obstacles(0,0).boxes,undefined)
})
