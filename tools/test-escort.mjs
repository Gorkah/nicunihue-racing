import test from 'node:test'
import assert from 'node:assert/strict'
import {Escort,collectBill,ram} from '../src/game/escort.js'
const car = (z=14) => ({
  on:true,x:0,y:0,z,yaw:0,v:20,spec:{dim:[2,1.5,4]},
  box:{L:2,W:1,fx:0,fz:-1},
  frame(){this.box.fx=-Math.sin(this.yaw);this.box.fz=-Math.cos(this.yaw)}
})
const note = {x:0,y:1,z:14,t:1}
const player={origin:()=>[0,0,0],v:[0,0,-20]}
test('Un billete sirve una sola vez, solo a un coche a su altura',()=>{
  const a=car(),b=car(),n={...note}
  assert.equal(collectBill(a,[{...note,y:6},{...note,t:14},{...note,x:3}]),false)
  assert.equal(collectBill({...a,bus:true},[n]),false)
  assert.equal(collectBill(a,[n]),true)
  assert.equal(collectBill(b,[n]),false)
})
test('Dos escoltas eligen patrullas distintas y vuelven a formar al terminar la persecución',()=>{
  const s=new Escort(),a=car(),b=car(),cars=[a,b]
  s.update(player,cars,[{...note},{...note}],[])
  assert.deepEqual(cars.map(c=>c.slot),[0,1])
  const patrols=[25,33].map(z=>({c:{p:[0,0,z]}}))
  s.update(player,cars,[],patrols)
  assert.deepEqual(cars.map(c=>c.target),patrols)
  s.update(player,cars,[],[])
  assert.ok(cars.every(c=>c.guard && !c.target))
})
test('La escolta recupera su distancia tras quedarse atrás y frena si paras',()=>{
  const s=new Escort(),a=car(48),p={v:[0,0,-20],origin:()=>[0,0,z]}
  let z=0
  a.guard=true
  for(let i=0;i<600;i++){
    if(i===360)p.v[2]=0
    z+=p.v[2]/60
    s.update(p,[a],[],[])
    s.drive(a,p,1/60)
    a.z+=a.vz/60
    assert.ok(a.z-z>6)
  }
  assert.ok(Math.abs(a.z-z-14)<4)
  assert.ok(a.v<1)
})
test('Una embestida rápida afecta a la patrulla en contacto, nunca a la de otro piso',()=>{
  const c=car(),u={state:'chase',c:{p:[0,8,10],v:[0,0,0]},expel(){this.hit=true},damage(){this.state='wreck'}}
  c.target=u
  ram(c)
  assert.equal(u.hit,undefined)
  u.c.p[1]=.5
  ram(c)
  assert.equal(u.state,'wreck')
  assert.equal(c.target,null)
})
