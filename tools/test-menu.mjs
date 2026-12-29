// Lo que enseña el menú tiene que existir para todos los circuitos y coches; y la carrera, ordenarse bien
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document = { getElementById: () => null }
const { CARS } = await import('../src/cars/specs.js'), { GARAJE } = await import('../src/cars/garaje.js'), { ordena, puesto } = await import('../src/game/puestos.js'), { grid, botStep } = await import('../src/game/rivals.js?v=3')
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
const main = read('src/main.js'), menu = read('src/game/menu.js'), html = read('index.html')
test('Cada circuito tiene silueta y ficha en data/tramos.json', () => {
  const list = new Function(main.slice(main.indexOf('const STAGES = ['), main.indexOf('const mapOf')) + 'return STAGES')(), extra = JSON.parse(read('data/uab/alba-routes.json')).length, tramos = JSON.parse(read('data/tramos.json'))
  for (let i = 0; i < list.length + extra; i++) {
    if (list[i]?.[0] === 'Exploración libre') continue
    const q = tramos[i]; assert.ok(q, `Falta el circuito ${i}: sácalo con tools/siluetas.js`); assert.equal(q.d.length, 182); assert.ok(q.d.every((v) => v >= 0 && v <= 100)); assert.ok(q.curvas > 0)
  }
})
test('Cada coche tiene nombre, color, prestaciones y su truco explicado', () => {
  for (const { id } of CARS) { assert.match(GARAJE[id]?.[1] || '', /^#[0-9a-f]{6}$/, id); assert.equal(menu.split(new RegExp(`\\b${id}: [\\['’]`)).length, 3, `${id}: FICHA y TRUCO en menu.js`) }
})
test('No falta en la página nada de lo que usan el menú y la carrera', () => {
  for (const f of ['src/main.js', 'src/game/menu.js', 'src/game/carrera.js', 'src/game/online.js', 'src/game/hud.js']) for (const [, id] of read(f).matchAll(/\$\('([A-Za-z]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), `${f}: #${id}`)
})
test('Manda el tiempo de quien ya ha llegado y después la distancia', () => {
  const r = ordena([{ name: 'A', prog: 0.4 }, { name: 'B', prog: 1, time: 61 }, { name: 'C', prog: 0.9 }, { name: 'D', prog: 1, time: 60 }]); assert.equal(r.map((q) => q.name).join(''), 'DBCA'); assert.equal(puesto(2), '2.º')
})
test('Los rivales tardan menos cuanto más difícil es el nivel', () => {
  const way = { at: (s, u = 0) => ({ x: u, y: 0, z: -s, tx: 0, tz: -1, hw: 3.5 }) }, stage = { a: 2, b: 1502 }
  const t = [0.8, 0.94, 1.06].map((skill) => { const b = { ...grid(way, stage, 1), side: 1, v: 0, drift: 0, skill, pace: 40, acc: 4 }; let i = 0; while (botStep(b, way, stage, 1 / 30, 0, [])[7] < 1 && i < 9000) i++; return i }); assert.ok(t[0] > t[1] && t[1] > t[2], t.join())
})
