import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync, readFileSync } from 'node:fs'
import { EMISORAS, ANTES, KM, siguiente, enAntena, empieza } from '../src/audio/dial.js'
const con = EMISORAS.filter((e) => e.temas)
test('La tecla recorre todas las emisoras y vuelve al principio', () => {
  for (const hay of [false, true]) { const v = []; let id = 'off'; do { v.push(id); id = siguiente(id, hay) } while (id !== 'off'); assert.equal(v.length, EMISORAS.length - !hay); assert.equal(v.includes('mia'), hay); assert.equal(siguiente('off', hay, -1), v.at(-1)) }
  for (const id of Object.values(ANTES)) assert.ok(EMISORAS.some((e) => e.id === id))
})
test('Cada canción está en su sitio, una sola vez y con la duración que dice el dial', () => {
  const f = con.flatMap((e) => e.temas); assert.equal(new Set(f.map((t) => t.f)).size, f.length)
  for (const t of f) { const p = `assets/radio/${t.f}.m4a`; assert.ok(existsSync(p), p); const b = readFileSync(p), i = b.indexOf('mvhd'), v = b[i + 4], esc = b.readUInt32BE(i + (v ? 24 : 16)), d = v ? Number(b.readBigUInt64BE(i + 28)) : b.readUInt32BE(i + 20); assert.ok(Math.abs(d / esc - t.s) < 0.3, `${t.f} ${d / esc}`); assert.ok(b.indexOf('moov') < b.indexOf('mdat'), t.f + ' no empieza a sonar hasta bajar entera'); assert.ok(statSync(p).size < 4e6) }
})
test('Las canciones de otros llevan autor, título y licencia en los créditos', () => {
  const c = readFileSync('credits.html', 'utf8'); for (const t of con.flatMap((e) => e.temas)) if (t.a === KM) assert.ok(c.includes(t.t), t.t); assert.match(c, /Kevin MacLeod/); assert.match(c, /creativecommons\.org\/licenses\/by\/4\.0/)
})
test('La emisora sigue emitiendo: la misma hora da la misma canción y no hay huecos', () => {
  for (const e of con) { const total = e.temas.reduce((a, t) => a + t.s, 0), h = 1.8e9; const a = enAntena(e, h), b = enAntena(e, h + total); assert.equal(a.i, b.i); assert.ok(Math.abs(a.seg - b.seg) < 1e-3); for (let s = 0; s < total; s += 7) { const p = enAntena(e, s); assert.ok(p.seg >= 0 && p.seg <= e.temas[p.i].s); assert.ok(Math.abs(empieza(e, p.i) + p.seg - s) < 1e-6) } assert.equal(enAntena(e, -1).i, e.temas.length - 1) }
})
