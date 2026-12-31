// Historia y personajes: capítulos coherentes, coches que existen y frases que no se repiten ni tocan lo que no debe salir
import assert from 'node:assert/strict'
import { CAPITULOS, LIBRE, abierto, reglas, toca } from '../src/game/historia.js'
import { GENTE, frase, parrilla } from '../src/game/personajes.js'
import { CARS } from '../src/cars/specs.js'
import { SITIOS } from '../src/game/misiones.js'
const coches = new Set(CARS.map((c) => c.id)), gente = Object.keys(GENTE)
assert.equal(gente.length, 13); assert.equal(CAPITULOS.length, 10); assert.equal(new Set(CAPITULOS.map((c) => c.id)).size, 10)
for (const [id, g] of Object.entries(GENTE)) { assert.ok(coches.has(g.coche), id); assert.match(g.color, /^#[0-9a-f]{6}$/); for (const k of ['salida', 'adelanta', 'pasado', 'choque', 'spm', 'gana', 'pierde']) { assert.ok(g.f[k]?.length, `${id}.${k}`); assert.ok(frase(id, k)) } }
assert.equal(GENTE.tom.coche, 'espace')
const salen = new Set()
for (const c of CAPITULOS) {
  assert.ok(!!c.m !== !!c.duelo, c.id); assert.ok(c.t && c.d && GENTE[c.quien]); if (c.duelo) assert.ok(c.stage >= 0 && c.stage !== LIBRE && c.pasa >= 1 && c.pasa <= c.duelo.length)
  if (c.m && !c.m.sigue) assert.ok(SITIOS[c.m.a] && SITIOS[c.m.de[0]] && c.m.m.length === 3)
  for (const q of c.duelo || []) { assert.ok(GENTE[q], q); salen.add(q) } for (const [q, t] of [...(c.charla || []), ...c.fin, ...(c.mal || []), ...(c.medio ? [c.medio] : [])]) { assert.ok(GENTE[q], q); assert.ok(t.length > 3 && t.length < 90, t); salen.add(q) } salen.add(c.quien)
  assert.ok(c.m?.sigue || c.charla.length, c.id); assert.equal(reglas(c).spm, c.spm ? 1 : 0)
}
assert.deepEqual([...salen].sort(), [...gente].sort(), 'todos salen en la historia')
// cada capítulo se abre con el anterior
const h = {}; CAPITULOS.forEach((c, i) => { assert.equal(toca(h), i); assert.ok(abierto(i, h)); if (i < 9) assert.ok(!abierto(i + 1, h)); h[c.id] = 3 }); assert.equal(toca(h), 9)
// parrilla suelta: tres distintos, sin repetir coche ni llevar el tuyo; Tom no corre, tiene el coche averiado
for (const c of CARS) for (let n = 0; n < 40; n++) { const p = parrilla(c.id); assert.equal(p.length, 3); const k = p.map((q) => GENTE[q].coche); assert.equal(new Set(k).size, 3); assert.ok(!k.includes(c.id)); assert.ok(!p.includes('tom'), 'Tom corre') }
console.log('Historia: 10 capítulos y 13 personajes correctos.')
