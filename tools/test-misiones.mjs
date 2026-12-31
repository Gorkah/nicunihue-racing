// Las misiones: salidas y destinos que existen, medallas en orden, una marca por salida y todo lo que usan en la página
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.document = { getElementById: () => null }
const { SITIOS, MISIONES, MEDALLAS, origen, clave, tiempos, medalla, icono } = await import('../src/game/misiones.js')
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), niv = JSON.parse(read('data/uab/nivells.json'))
test('Cada misión sale de un sitio que existe y llega a otro distinto', () => {
  assert.equal(MISIONES.length, 4); const w = read('src/world/world.js')
  for (const k of Object.keys(SITIOS)) assert.match(k === 'tom' ? readFileSync(new URL('../src/game/recoge.js', import.meta.url), 'utf8') : w, new RegExp(`\\b${k}\\b`), k)
  for (const m of MISIONES) { assert.ok(SITIOS[m.a], m.id); for (const d of m.de) { assert.ok(SITIOS[d], d); assert.notEqual(d, m.a) } }
  assert.deepEqual(MISIONES[2].de.slice().sort(), ['bar', 'maquina']); assert.equal(MISIONES[2].a, 'stradi')
})
test('Oro, plata y bronce van de menos a más y cada salida guarda su marca', () => {
  const vistas = new Set()
  for (const m of MISIONES) for (let k = 0; k < m.de.length; k++) {
    const t = tiempos(m, k); assert.equal(t.length, MEDALLAS.length); assert.ok(t[0] < t[1] && t[1] < t[2])
    assert.equal(medalla(m, k, t[0] - 0.1), 0); assert.equal(medalla(m, k, t[1]), 1); assert.equal(medalla(m, k, t[2]), 2); assert.equal(medalla(m, k, t[2] + 0.1), -1)
    vistas.add(clave(m, k))
  }
  assert.equal(vistas.size, 5); assert.equal(origen(MISIONES[0], 7), MISIONES[0].de[0])
})
test('Todos los sitios y misiones tienen icono', () => { for (const k of [...Object.values(SITIOS), ...MISIONES].map((q) => q.icono).filter(Boolean)) assert.doesNotMatch(icono(k), /undefined|NaN/, k) })
test('La escalera de la Vila se puede subir en coche: poca pendiente y más ancha que un autobús', () => {
  const v = niv.vila, [x0, x1, z0, z1] = v.esc; assert.ok((v.alto - v.baix) / (x1 - x0) < 0.3); assert.ok(z1 - z0 >= 5)
})
test('Pico tiene dos frases para cada misión y su figura está en el paquete', async () => {
  const src = read('src/game/cine.js'), F = Function('return ' + src.match(/export const FRASES = ({[\s\S]*?\n})/)[1])()
  for (const m of MISIONES.filter((m) => !m.sigue)) { assert.equal(F[m.id].length, 2, m.id); for (const [t] of F[m.id]) assert.ok(t.length > 8 && t.length < 60) }
  const b = readFileSync(new URL('../assets/pico.bin', import.meta.url)), n = b.readUInt32LE(0), H = JSON.parse(b.subarray(4, 4 + n)), h = H.huesos.map((q) => q[0])
  for (const q of src.matchAll(/gesto = '(\w+)'/g)) assert.ok(read('src/game/pico.js').includes(`  ${q[1]}: (`), q[1]); for (const k of ['cabeza', 'boca', 'manoI', 'manoD']) assert.ok(h.includes(k), k)
  assert.ok(niv.bib && niv.bib.f > 120)
})
test('En la página está todo lo de las misiones', () => {
  const h = read('index.html'); for (const id of ['destino', 'misiones', 'cine', 'cineNegro', 'cineT', 'cineQ', 'cineD', 'cineS']) assert.ok(h.includes(`id="${id}"`), id)
})
test('Seguir a Pico: cada frase de Polikeo tiene su voz, sus gestos existen y su figura está en el paquete', async () => {
  const s = read('src/game/segueix.js'), h = read('src/game/huida.js'), F = Function('return ' + s.match(/export const FRASES_POLI = ({.*})/)[1])()
  for (const k of Object.keys(F)) assert.ok(readFileSync(new URL(`../assets/audio/poli-${k}.mp3`, import.meta.url)).length > 4000, k)
  assert.ok(readFileSync(new URL('../assets/audio/poli-focus.mp3', import.meta.url)).length > 9000)
  for (const q of [...s.matchAll(/di\('(\w+)'/g), ...h.matchAll(/di\('(\w+)'/g)]) assert.ok(F[q[1]], q[1])
  for (const q of h.matchAll(/gesto = '(\w+)'/g)) assert.ok(read('src/game/pico.js').includes(`  ${q[1]}: (`), q[1])
  const b = readFileSync(new URL('../assets/polikeo.bin', import.meta.url)); assert.ok(JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))).huesos.length > 10)
})
test('El camino de Pico: frena para las curvas, llega parado y pasa por todos los puntos', async () => {
  const { trazado, DIST } = await import('../src/game/segueix.js'), { l, v, n } = trazado([[0, 0], [100, 0], [100, 100], [180, 160]])
  assert.ok(n > 280 && n < 302, n); assert.equal(v[n - 1], 0); assert.ok(Math.min(...v.slice(60, 140)) < 14 && Math.max(...v) > 20)
  for (let i = 1; i < n; i++) { assert.ok(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) < 2.2, i); assert.ok(v[i - 1] ** 2 - v[i] ** 2 < 2 * 4.7, i) }
  assert.ok(DIST.pegado === DIST.buena[0] && DIST.buena[1] < DIST.lejos)
})
