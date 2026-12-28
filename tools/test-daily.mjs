import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sectors, dailyTime } from '../src/game/daily.js'

test('El reto muestra milésimas y conserva los ceros', () => {
  assert.equal(dailyTime(168325),'02:48.325')
  assert.equal(dailyTime(60004),'01:00.004')
})

test('Todos los recorridos exigen doce pasos consecutivos hasta meta', () => {
  for (const metres of [11276,5610,5666,3400,4572,1862,962,1694,4482]) {
    const trace = new Sectors(metres)
    for (let m=0;m<=metres;m++) trace.pass(m,1.5,m/24)
    assert.equal(trace.clean,true)
    assert.equal(trace.times.length,12)
    assert.equal(trace.times[11],Math.round(metres/24*1000))
    assert.ok(trace.times.every((t,i)=>!i || t>trace.times[i-1]))
  }
})

test('Saltar un sector o cortar fuera del circuito invalida la vuelta', () => {
  for (const [m,d] of [[85,0],[1,20],[NaN,0]]) {
    const trace = new Sectors(962)
    trace.pass(m,d,1)
    assert.equal(trace.clean,false)
  }
})
