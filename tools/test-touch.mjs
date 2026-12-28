import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindTouch } from '../src/game/input.js'

test('Los mandos táctiles conservan su dedo y se sueltan al interrumpir la carrera', t => {
  const stick = {
    firstElementChild: {style:{}}, setPointerCapture() {},
    getBoundingClientRect: () => ({left:10,width:160,height:80})
  }
  const gas = {dataset:{p:'gas'},setPointerCapture() {}}
  const touch = {gas:0, steer:0}
  globalThis.window = new EventTarget()
  globalThis.document = Object.assign(new EventTarget(), {
    documentElement: {classList:{add(){}}},
    getElementById: () => stick,
    querySelectorAll: s => s==='[data-p]' ? [gas] : []
  })
  t.after(() => { delete globalThis.window; delete globalThis.document })
  const clear = bindTouch(touch, () => {})
  gas.onpointerdown({pointerId:1})
  stick.onpointerdown({pointerId:2,clientX:170})
  assert.equal(touch.steer,1)
  assert.equal(touch.gas,1)
  stick.onpointermove({pointerId:1,clientX:10})
  gas.onpointerup({pointerId:2})
  assert.equal(touch.steer,1)
  assert.equal(touch.gas,1)
  stick.onlostpointercapture({pointerId:2})
  assert.equal(touch.steer,0)
  assert.equal(stick.firstElementChild.style.transform,'')
  assert.equal(touch.gas,1)
  gas.onpointercancel({pointerId:1})
  assert.equal(touch.gas,0)
  for (const event of ['blur','pagehide','orientationchange','pause']) {
    gas.onpointerdown({pointerId:3})
    stick.onpointerdown({pointerId:4,clientX:10})
    assert.equal(touch.steer,-1)
    if (event === 'pause') clear()
    else window.dispatchEvent(new Event(event))
    assert.equal(touch.steer,0)
    assert.equal(touch.gas,0)
  }
})
