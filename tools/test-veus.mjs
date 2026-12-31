// Voces: cada frase con audio existe, sigue en el guion y es de alguien que dio permiso para su voz
import assert from 'node:assert/strict'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { GENTE } from '../src/game/personajes.js'
import { CAPITULOS } from '../src/game/historia.js'
import { VEUS } from '../src/game/veus.js'
// dieron su sí el 31-12-2026; quien lo retire sale de esta lista y se borran sus ficheros veu-*
const SI = ['gorka', 'briet', 'nordi', 'rami', 'ivan', 'lasus', 'puma', 'vendrell', 'guixu', 'roca', 'tom', 'pico', 'polikeo'], dir = new URL('../assets/audio/', import.meta.url), de = {}
for (const id in GENTE) for (const l of Object.values(GENTE[id].f)) for (const t of l) (de[t] ||= new Set()).add(id)
for (const c of CAPITULOS) for (const [q, t] of [...(c.charla || []), ...c.fin, ...(c.mal || []), ...(c.medio ? [c.medio] : [])]) (de[t] ||= new Set()).add(q)
const vistos = new Set()
for (const [t, [f, s]] of Object.entries(VEUS)) {
  assert.ok(de[t], `«${t}» ya no está en el guion`)
  for (const q of de[t]) assert.ok(SI.includes(q), `${q} no ha dado permiso para su voz`)
  assert.ok([...de[t]].every((q) => f.startsWith(`veu-${q}-`)), `${f} no es la voz de ${[...de[t]]}`)
  assert.ok(existsSync(new URL(f + '.mp3', dir)), `falta ${f}.mp3`); assert.ok(s > 0.3 && s < 7, `${f} dura ${s} s`); assert.ok(statSync(new URL(f + '.mp3', dir)).size < 80e3); assert.ok(!vistos.has(f)); vistos.add(f)
}
for (const f of readdirSync(dir)) if (f.startsWith('veu-')) assert.ok(vistos.has(f.replace('.mp3', '')), `${f} sobra`)
for (const [t, q] of Object.entries(de)) if ([...q].some((x) => SI.includes(x))) assert.ok(VEUS[t], `«${t}» sin voz`)
console.log(`Voces: ${vistos.size} frases con audio de ${SI.length} personas`)
