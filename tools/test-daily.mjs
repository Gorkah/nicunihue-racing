import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Sectors, dailyTime, fit, tokenIn } from '../src/game/daily.js'
import { CARS } from '../src/cars/specs.js'

const root = new URL('..', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8')
const stages = [...read('src/main.js').split('const STAGES = [')[1].split('const mapOf')[0]
  .matchAll(/\['([^']+)', (-?\d+), (-?\d+), (\d+), '(\w*)'/g)].map(([,n,a,b,L,map]) => [n,+a,+b,+L,map])
const metres = ([,a,b,L]) => (b < 0 ? L+b : b)-a

test('El reto muestra milésimas y conserva los ceros', () => {
  assert.equal(dailyTime(168325),'02:48.325')
  assert.equal(dailyTime(60004),'01:00.004')
})

test('El servidor y el juego miden igual cada tramo y conocen los mismos coches', t => {
  let files = []
  try { files = readdirSync(new URL('supabase/migrations', root)).filter(f => f.endsWith('.sql')).sort() } catch {}
  if (!files.length) return t.skip('sin la carpeta del servidor')
  const sql = read('supabase/migrations/' + files.at(-1))
  const server = sql.match(/distances integer\[\] := array\[([^\]]+)\]/)[1].split(',').map(x => x.trim()==='null' ? null : +x)
  assert.deepEqual(server, stages.map((s,i) => i===9 ? null : metres(s)))
  assert.deepEqual(sql.match(/from unnest\(array\[([^\]]+)\]\) as c\(id\)/)[1].split(',').map(x => x.trim().slice(1,-1)).sort(), CARS.map(c => c.id).sort())
})

test('Todos los recorridos exigen doce pasos consecutivos hasta meta', () => {
  for (const length of stages.filter((s,i) => i!==9).map(metres)) {
    const trace = new Sectors(length)
    for (let m=0;m<=length;m++) trace.pass(m,1.5,m/24)
    assert.equal(trace.clean,true)
    assert.equal(trace.times.length,12)
    assert.equal(trace.times[11],Math.round(length/24*1000))
    assert.ok(trace.times.every((t,i)=>!i || t>trace.times[i-1]))
  }
})

test('Saltar un sector o cortar fuera del circuito invalida la vuelta y dice por qué', () => {
  for (const [m,d,why] of [[85,0,/saltado/],[1,20,/salido/],[NaN,0,/saltado/]]) {
    const trace = new Sectors(962)
    trace.pass(m,d,1)
    assert.equal(trace.clean,false)
    assert.match(trace.why,why)
    trace.fail('otra cosa')
    assert.match(trace.why,why)
  }
})

test('Si el servidor da otra distancia, se mueve la meta de un tramo abierto pero no la de un circuito', () => {
  const curves = [...stages[3]], loop = [...stages[4]]
  assert.equal(fit(curves,2900),true)
  assert.equal(curves[2],5400)
  assert.equal(fit(curves,3400),true)
  assert.equal(metres(curves),3400)
  assert.equal(fit(loop,4572),true)
  assert.equal(fit(loop,4000),false)
  assert.equal(fit([...stages[0]],99999),false)
  assert.equal(fit(undefined,1000),false)
})

test('El enlace se reconoce entero, suelto o dentro de un mensaje, y no si está cortado', () => {
  const code = 'ab'.repeat(32)
  for (const text of [code, `https://gorkah.github.io/nicunihue-racing/#piloto=${code}`, `Tu enlace: https://x.y/#piloto=${code.toUpperCase()} ¡suerte!`]) assert.equal(tokenIn(text),code)
  for (const text of ['', code.slice(1), code+'0', 'https://gorkah.github.io/nicunihue-racing/']) assert.equal(tokenIn(text),'')
})
