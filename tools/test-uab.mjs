import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as T from '../lib/three.module.js'
import { Road } from '../src/world/road.js'
import { Obstacles } from '../src/world/scenery.js'
import { roundabouts } from '../src/world/roundabouts.js'

const data = file => readFileSync(new URL('../data/uab/'+file,import.meta.url))
const {junctions,buildings,pavements}=JSON.parse(data('world.json'))
const road = new Road(data('road.bin').buffer,true)
road.junctions=junctions
assert.equal(junctions.filter(j=>j.main).length,10)
assert.ok(buildings.some(b=>b[4].length>0))
assert.ok(pavements.length>0)
for (const lane of [-4,-3,-2,0,2,3,4]) {
  for (let s=1;s<road.L;s++) {
    const {x,z}=road.at(s,lane)
    assert.ok(Math.abs(road.project(x,z).s-s)<1,'Salto de recorrido en '+s+' m')
  }
}
// Solo se omite el dibujo 2D de las flechas. Colisiones y geometría usan la escena real.
globalThis.document = {createElement:()=>({getContext:()=>({fillRect(){},beginPath(){},lineTo(){},fill(){}})})}
const obs = new Obstacles(),scene = new T.Scene(),streets=JSON.parse(data('carrers.json'))
obs.mode=0
roundabouts(scene,road,obs,{floor:null,asphalt:null,asphaltN:null},streets.stubs)
for(const [ax,az,bx,bz] of streets.main)obs.seg(ax,az,bx,bz,0,1,{closure:true,mode:0})
const barriers = [...new Set([...obs.m.values()].flatMap(cell=>cell.segs))].filter(o=>o.closure)
for(const j of junctions) {
  const count=barriers.filter(o=>Math.hypot(j.x-o.ax,j.z-o.az)<j.r+12).length
  assert.ok(count>=j.exits.length+(j.main?2:0),'Falta cierre en '+j.x+','+j.z)
}
for (const o of barriers) {
  for(let i=0;i<=40;i++) {
    const x=o.ax+(o.bx-o.ax)*i/40,z=o.az+(o.bz-o.az)*i/40
    assert.ok(road.project(x,z).d>5.2,'Valla dentro del carril')
    assert.ok(obs.near(x,z).segs.includes(o),'Falta colisión')
  }
}
for(const mesh of scene.children) {
  const n=mesh.geometry.attributes.normal
  for(let i=0;i<n.count;i++)assert.ok(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.9)
}
console.log(road.L,'m,',junctions.length,'glorietas,',barriers.length,'cierres,',buildings.length,'volúmenes')
for(const block of pavements) {
  const p=block.paths.flat()
  for(const tri of block.triangles)for(let k=0;k<3;k++){
    const a=tri[k]*2,b=tri[(k+1)%3]*2
    assert.ok(Math.hypot(p[a]-p[b],p[a+1]-p[b+1])<10,'Diagonal de acera demasiado larga')
  }
}
