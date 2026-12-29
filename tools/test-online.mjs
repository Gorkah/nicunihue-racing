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
    assert.deepEqual(room,{id:sala,setup:{stage:29,dir:-1,wet:1,hora:0,car:id,traffic:0}})
  }
})
test('Se descartan enlaces incompletos y opciones inexistentes',()=>{
  for (const invalid of ['30,1,1,1,suzu','0,0,1,1,suzu','0,1,2,1,suzu','0,1,1,1,spm','0,1,1,1,suzu,extra','']) {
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
