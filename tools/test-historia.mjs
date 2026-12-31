// Historia y personajes: capítulos coherentes, coches que existen y frases que no se repiten ni tocan lo que no debe salir
import assert from 'node:assert/strict'
import { ACTOS, CAPITULOS, LIBRE, abierto, acto, dialogos, reglas, toca } from '../src/game/historia.js'
import { GENTE, frase, parrilla } from '../src/game/personajes.js'
import { CARS } from '../src/cars/specs.js'
import { PUNTOS, RUMBO, SITIOS, icono, medalla } from '../src/game/misiones.js'
const coches = new Set(CARS.map((c) => c.id)), gente = Object.keys(GENTE)
assert.equal(gente.length, 13); const N = CAPITULOS.length; assert.equal(N, 30); assert.equal(new Set(CAPITULOS.map((c) => c.id)).size, N)
assert.equal(ACTOS.length, 4); CAPITULOS.forEach((c, i) => i && assert.ok(acto(c) - acto(CAPITULOS[i - 1]) >= 0 && acto(c) - acto(CAPITULOS[i - 1]) <= 1, c.id)); assert.equal(acto(CAPITULOS.at(-1)), 3)
for (const [id, g] of Object.entries(GENTE)) { assert.ok(coches.has(g.coche), id); assert.match(g.color, /^#[0-9a-f]{6}$/); assert.ok(g.bio?.length > 40 && g.bio.length < 150, id); for (const k of ['salida', 'adelanta', 'pasado', 'choque', 'spm', 'gana', 'pierde']) { assert.ok(g.f[k]?.length, `${id}.${k}`); assert.ok(frase(id, k)) } }
assert.equal(GENTE.tom.coche, 'espace')
const salen = new Set()
for (const c of CAPITULOS) {
  assert.ok(!!c.m !== !!c.duelo, c.id); assert.ok(c.t && c.d && GENTE[c.quien]); if (c.duelo) assert.ok(c.stage >= 0 && c.stage !== LIBRE && c.pasa >= 1 && c.pasa <= c.duelo.length)
  if (c.m) {
    const { m } = c, P = m.pasos || [m.a]; assert.ok(SITIOS[m.de[0]] && m.m.length === 3 && m.m[0] < m.m[1] && m.m[1] < m.m[2], c.id); assert.equal(medalla(m, m.m[0]), 0); assert.equal(medalla(m, m.m[2] + 1), -1); if (m.icono) assert.doesNotMatch(icono(m.icono), /undefined/)
    for (const p of P) { assert.ok(SITIOS[p], p); assert.notEqual(p, m.de[0]) } if (m.pasos) assert.equal(m.a, P.at(-1)); assert.equal(new Set(P).size, P.length)
    for (const [p, q] of Object.entries(m.con || {})) { assert.ok(P.includes(p) && GENTE[q], p); assert.ok(p === 'tom' || PUNTOS[p].length === 6, p) } for (const p in m.di || {}) assert.ok(P.includes(p)); if (m.aguante) assert.ok(m.m[2] < m.aguante || m.m[0] > 0)
    if (m.sigue) assert.ok(GENTE[m.sigue]); if (m.modo) assert.ok(['comboi', 'cursa'].includes(m.modo) && m.sigue); if (m.foto) for (const p of P) assert.equal(typeof RUMBO[p], 'number', p); if (m.libre) for (const p of P) assert.ok(m.con[p] && m.di[p], p)
    if (m.cebo) assert.ok(c.spm && c.vigila && m.aguante > m.m[2]); if (m.fum) assert.ok(m.fum > 0 && P.length === 1) }
  assert.ok(c.pista?.length > 20, c.id); if (c.coche) assert.ok(coches.has(c.coche))
  for (const q of c.duelo || []) { assert.ok(GENTE[q], q); salen.add(q) } for (const [q, t] of dialogos(c)) { assert.ok(GENTE[q], q); assert.ok(t.length > 3 && t.length < 90, t); salen.add(q) } salen.add(c.quien)
  assert.ok(c.m?.sigue || c.escena || c.charla.length, c.id); assert.equal(reglas(c).spm, c.spm ? 1 : 0)
}
assert.deepEqual([...salen].sort(), [...gente].sort(), 'todos salen en la historia')
// cada capítulo se abre con el anterior
const h = {}; CAPITULOS.forEach((c, i) => { assert.equal(toca(h), i); assert.ok(abierto(i, h)); if (i < N - 1) assert.ok(!abierto(i + 1, h)); h[c.id] = 3 }); assert.equal(toca(h), N - 1)
// quien ya tenía capítulos hechos no los pierde aunque se cuele uno nuevo en medio
assert.ok(abierto(2, { convocatoria: 0, tom: 3 }) && toca({ convocatoria: 0, tom: 3 }) === 1)
// parrilla suelta: tres distintos, sin repetir coche ni llevar el tuyo; Tom no corre, tiene el coche averiado
for (const c of CARS) for (let n = 0; n < 40; n++) { const p = parrilla(c.id); assert.equal(p.length, 3); const k = p.map((q) => GENTE[q].coche); assert.equal(new Set(k).size, 3); assert.ok(!k.includes(c.id)); assert.ok(!p.includes('tom'), 'Tom corre') }
console.log('Historia: 30 capítulos en 4 actos y 13 personajes correctos.')
