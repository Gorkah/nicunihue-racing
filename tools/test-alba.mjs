import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

const read = file => readFileSync(new URL('../data/uab/alba.' + file, import.meta.url))
test('Parc de l’Alba conserva las fachadas y las dos calzadas del puente', () => {
  const {roads, buildings} = JSON.parse(read('json'))
  for (const key of ['stradivarius','sener','natura','castell']) {
    const p = buildings[key]
    assert.ok(p.length >= 4)
    assert.deepEqual(p[0], p.at(-1))
  }
  for (const z of [720,800,875]) {
    const offsets = []
    for (const [name,,p] of roads) {
      if (name !== 'Avinguda de la Ciència') continue
      for (let i=1;i<p.length;i++) {
        const [x0,z0]=p[i-1], [x1,z1]=p[i]
        if ((z0>z) === (z1>z)) continue
        offsets.push(x0+(x1-x0)*(z-z0)/(z1-z0) - (90+(z-713)*0.135))
      }
    }
    for (const dir of [-1,1]) assert.ok(offsets.some(x=>x*dir>3 && x*dir<9))
  }
})
test('El relieve del Parc de l’Alba no tiene grietas entre teselas', () => {
  const bin=read('bin'), points=new Map()
  assert.equal(bin.length,4+2182*bin.readUInt32LE(0))
  assert.equal(bin.readUInt32LE(0),500)
  for(let o=4;o<bin.length;o+=2182) {
    const x=bin.readUInt16LE(o)*32, z=bin.readUInt16LE(o+2)*32
    for(let i=0;i<33;i++) for(const j of [0,32]) for(const [a,b] of [[i,j],[j,i]]) {
      const key=(x+a)+','+(z+b), h=bin.readUInt16LE(o+4+2*(33*b+a))
      if(points.has(key)) assert.equal(h,points.get(key),key)
      points.set(key,h)
    }
  }
})

test('Las cuatro mallas del Parc encajan en el binario y tienen índices válidos', () => {
  const b=readFileSync(new URL('../data/uab/alba-firme.bin',import.meta.url))
  let offset=32
  for(let i=0;i<4;i++){
    const n=b.readUInt32LE(i*8),count=b.readUInt32LE(i*8+4)*3
    assert.ok(n>0 && count>0)
    offset+=n*8
    for(let k=0;k<count;k++)assert.ok(b.readUInt16LE(offset+2*k)<n)
    offset+=2*(count+count%2)
  }
  assert.equal(offset+b.readUInt32LE(0),b.length)
  const d=JSON.parse(readFileSync(new URL('../data/uab/alba-detall.json',import.meta.url)))
  assert.ok(d.cross.length>=40 && d.cross.every(c=>c[3]>=2 && c[3]<=16))
  const loop=d.ways[0]
  assert.equal(loop.p.length,loop.k.length*3)
  for(let i=0;i<loop.p.length;i+=3){
    const j=(i+3)%loop.p.length
    assert.ok(Math.hypot(loop.p[i]-loop.p[j],loop.p[i+1]-loop.p[j+1])<2.2)
  }
})

test('Cuatro circuitos y tres sprints con salida despejada y vallas fuera del eje', () => {
  const routes=JSON.parse(readFileSync(new URL('../data/uab/alba-routes.json',import.meta.url)))
  const menu=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  assert.equal(routes.length,7)
  routes.forEach(({name,p,k,open,close},i)=>{
    assert.equal(open,i>=3 && i<=5)
    assert.equal(p.length,k.length*3)
    assert.ok(menu.includes(`['${name}',${2*(k.length-Number(open))}`))
    assert.ok(close.length>0)
    for(let j=0;j<p.length;j+=3){
      const x=p[j],z=p[j+1],next=(j+3)%p.length
      if(next || !open)assert.ok(Math.hypot(x-p[next],z-p[next+1])<2.1,name)
      for(const [a,b,u,v] of close){
        const dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
        assert.ok(Math.hypot(x-a-dx*t,z-b-dz*t)>(i===6?4.7:5.9),name)
      }
    }
  })
})

test('El Gran Circuit recorre campus y polígono y cruza el puente por carriles distintos',()=>{
  const tour=JSON.parse(readFileSync(new URL('../data/uab/alba-routes.json',import.meta.url))).at(-1)
  assert.ok(tour.k.length*2>9000 && !tour.open)
  assert.ok(Object.keys(tour.y).length>40)
  const x=[],z=[],bridge=[]
  for(let i=0;i<tour.p.length;i+=3){
    x.push(tour.p[i]+2208)
    z.push(tour.p[i+1]+2336)
    if(Math.abs(z.at(-1)-800)<1)bridge.push(x.at(-1))
  }
  assert.ok(Math.max(...z)>1950 && Math.min(...z)<-550)
  assert.ok(Math.max(...bridge)-Math.min(...bridge)>9)
})
