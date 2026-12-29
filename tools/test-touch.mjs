import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { bindTouch, tap, Input, REACH } from '../src/game/input.js'
import { Ayuda } from '../src/game/ayuda.js'

// Una página de mentira con lo justo: zona del volante, carril, pedales y botones
const rect = (left, top, width, height) => ({ left, top, width, height, right: left+width, bottom: top+height })
const el = (r, extra = {}) => ({
  r, dataset: {}, style: {}, on: {}, setPointerCapture() {}, getBoundingClientRect() { return this.r },
  addEventListener(t,f) { this.on[t] = f },
  classList: { set: new Set(), add(c) { this.set.add(c) }, remove(c) { this.set.delete(c) }, toggle(c,v) { v ? this.set.add(c) : this.set.delete(c) }, contains(c) { return this.set.has(c) } },
  ...extra
})
let page, touch, clear, acts
beforeEach(() => {
  const knob = el(rect(0,0,64,64))
  const gas = el(rect(640,210,92,138)), brake = el(rect(540,236,92,112)), hand = el(rect(466,282,64,66))
  gas.dataset.p='gas'; brake.dataset.p='brake'; hand.dataset.p='hand'
  const cam = el(rect(640,64,92,44)); cam.dataset.a='cam'
  page = {
    knob, gas, brake, hand, cam,
    wheel: el(rect(0,0,355,360)), stick: el(rect(14,268,200,76),{firstElementChild:knob}),
    pedals: el(rect(448,192,292,168),{querySelectorAll:()=>[hand,brake,gas]}),
    pads: el(rect(0,0,740,360),{querySelectorAll:()=>[cam]})
  }
  page.pads.dataset.g='0'
  globalThis.window = new EventTarget()
  globalThis.document = Object.assign(new EventTarget(),{getElementById:id=>page[id],body:el(),querySelector:()=>null})
  touch = {gas:0,brake:0,hand:0,steer:0,key:0}; acts=[]
  clear = bindTouch(touch,a=>acts.push(a))
})
afterEach(() => { delete globalThis.window; delete globalThis.document })
const at = (pointerId,clientX,clientY=300) => ({pointerId,clientX,clientY,pointerType:'touch',timeStamp:0})

test('El centro del volante es donde se apoya el pulgar', () => {
  page.wheel.onpointerdown(at(1,90,310))
  assert.equal(touch.steer,0)
  page.wheel.onpointermove(at(1,90+REACH))
  assert.equal(touch.steer,1)
  page.wheel.onpointermove(at(1,90+REACH/2))
  assert.ok(touch.steer>0.3 && touch.steer<0.6, 'proporcional')
  page.wheel.onpointermove(at(1,92))
  assert.equal(touch.steer,0,'un temblor no gira')
  page.wheel.onpointerup(at(1,92))
  assert.equal(touch.steer,0)
  assert.equal(page.knob.style.transform,'')
})

test('Si el dedo se pasa del tope, al volver gira al instante', () => {
  page.wheel.onpointerdown(at(1,100))
  page.wheel.onpointermove(at(1,260))
  assert.equal(touch.steer,1)
  page.wheel.onpointermove(at(1,260-REACH*2))
  assert.equal(touch.steer,-1)
})

test('Pegado al borde también se puede girar hacia el borde', () => {
  page.wheel.onpointerdown(at(1,4))
  assert.ok(touch.steer<0)
})

test('Las flechas giran del todo a cada lado del centro', () => {
  page.pads.dataset.g='1'
  page.wheel.onpointerdown(at(1,40))
  assert.equal(touch.key,-1)
  page.wheel.onpointermove(at(1,190))
  assert.equal(touch.key,1)
  page.wheel.onpointercancel(at(1,190))
  assert.equal(touch.key,0)
})

test('El dedo pasa del gas al freno sin levantarlo y no pisa dos a la vez', () => {
  page.pedals.onpointerdown(at(2,690,280))
  assert.deepEqual([touch.gas,touch.brake],[1,0])
  assert.ok(page.gas.classList.contains('on'))
  page.pedals.onpointermove(at(2,590,290))
  assert.deepEqual([touch.gas,touch.brake],[0,1])
  page.pedals.onpointermove(at(2,590,120))
  assert.deepEqual([touch.gas,touch.brake],[0,0],'lejos de los pedales se suelta')
  page.pedals.onpointermove(at(2,690,280))
  assert.equal(touch.gas,1)
  page.pedals.onpointerdown(at(3,500,310))
  assert.deepEqual([touch.gas,touch.hand],[1,1],'con dos dedos, dos pedales')
  page.pedals.onpointerup(at(2,690,280))
  assert.deepEqual([touch.gas,touch.hand],[0,1])
})

test('Cada mando conserva su dedo y todo se suelta al interrumpir la carrera', () => {
  for (const event of ['blur','pagehide','orientationchange','pausa']) {
    page.wheel.onpointerdown(at(4,100))
    page.wheel.onpointermove(at(4,20))
    page.pedals.onpointerdown(at(5,690,280))
    page.wheel.onpointermove(at(5,300))
    page.wheel.onpointerdown(at(6,200))
    page.wheel.onlostpointercapture(at(6,200))
    assert.deepEqual([touch.steer,touch.gas],[-1,1])
    event==='pausa' ? clear() : window.dispatchEvent(new Event(event))
    assert.deepEqual([touch.steer,touch.gas],[0,0])
  }
})

test('Deslizar desde el borde no pasa de página', () => {
  let stopped = 0
  for (const z of [page.wheel,page.pedals]) z.on.touchstart({preventDefault(){stopped++}})
  assert.equal(stopped,2)
})

test('Los botones responden con otro dedo en el volante, una sola vez y no si el dedo se va', () => {
  page.cam.onpointerup({...at(7,680,80),timeStamp:1000})
  page.cam.onclick({timeStamp:1004})
  assert.deepEqual(acts,['cam'])
  page.cam.onpointerup({...at(7,300,300),timeStamp:3000})
  assert.equal(acts.length,1)
  page.cam.onclick({timeStamp:5000})
  assert.equal(acts.length,2,'con ratón o teclado, el clic normal')
  let n=0; const b=el(rect(0,0,50,50)); tap(b,()=>n++); b.onpointerup({...at(1,20,20),pointerType:'mouse'})
  assert.equal(n,0)
})

test('Con gas automático, pisar el freno lo corta; el teclado y los dedos se turnan', () => {
  globalThis.addEventListener = (t,f) => (keys[t]=f); const keys = {}, i = new Input(), seen=[]; i.on.hands=v=>seen.push(v)
  document.body.classList.set.clear()
  i.hands(true); i.touch.auto={gas:1,brake:0}
  for(let n=0;n<60;n++) i.update(1/60)
  assert.deepEqual([i.gas,i.brake],[1,0])
  i.touch.brake=1
  for(let n=0;n<60;n++) i.update(1/60)
  assert.deepEqual([i.gas,i.brake],[0,1])
  i.touch.brake=0; i.touch.key=1; i.update(1/60)
  assert.ok(i.steer>0 && i.steer<0.2,'la flecha entra poco a poco')
  for(let n=0;n<60;n++) i.update(1/60)
  assert.equal(i.steer,1); assert.equal(i.analog,false)
  keys.keydown({code:'KeyW',target:{},preventDefault(){}})
  assert.equal(i.touch.active,false)
  for(let n=0;n<60;n++) i.update(1/60)
  assert.deepEqual([i.gas,i.steer],[1,0]); assert.deepEqual(seen,[true,false])
  delete globalThis.addEventListener
})

test('La ayuda frena antes de la curva, no después, y guía hacia donde dobla', () => {
  // 600 m: recta, curva a derechas de 25 m de radio y recta
  const n=301, curv=new Float32Array(n), w=new Float32Array(n).fill(7); for(let i=150;i<170;i++) curv[i]=1/25
  const go=new Ayuda({n,curv,w},1,1), back=new Ayuda({n,curv,w},-1,1)
  assert.equal(go.pedals(100,20).gas,1)
  assert.ok(go.pedals(270,30).brake>0.5,'a 30 m de la curva y a 108 km/h, frena')
  assert.equal(go.pedals(345,30).gas,1,'pasada la curva, gas')
  assert.ok(back.pedals(370,30).brake>0.5,'al revés, también')
  assert.ok(go.lead(310,10,2.6)>0.01); assert.ok(back.lead(330,10,2.6)<-0.01)
  assert.ok(go.lead(100,20,2.6,0.2)>0 && go.lead(100,20,2.6,-0.2)<0,'endereza el coche')
  assert.equal(go.lead(310,0,2.6),0,'parado no toca la dirección')
  assert.equal(go.pedals(100,20,1,5).gas,0,'detrás de un coche lento no acelera')
})
test('Cerca del borde afloja y empuja hacia dentro; en su carril no toca nada', () => {
  const n=301, way={n,curv:new Float32Array(n),w:new Float32Array(n).fill(6)}, a=new Ayuda(way,1,1), gas=()=>a.pedals(200,20).gas, giro=()=>a.lead(200,20,2.6)
  const top=a.v[a.i(204)]
  assert.equal(a.border(200,1.4,0),0); assert.equal(gas(),1); assert.equal(giro(),0)
  assert.ok(a.border(200,1.4,2.5)>0,'se está yendo por la derecha'); assert.ok(giro()<0,'empuja a la izquierda')
  assert.ok(a.border(200,-1.4,-2.5)<0); assert.ok(giro()>0,'y al revés')
  a.border(200,2.9,2); assert.ok(a.pedals(200,top-1).gas===0,'afloja si se va fuera')
  a.border(200,30,9); assert.ok(Math.abs(giro())<=0.12,'nunca manda más que el dedo')
})
