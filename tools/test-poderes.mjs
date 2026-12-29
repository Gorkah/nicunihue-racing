import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Road } from '../src/world/road.js'
import { Patrol } from '../src/game/patrol.js'
import { Squad } from '../src/game/squad.js'
import { PODERES, RECARGA, TROMPO, Energia, Blanco, decide, trompo } from '../src/game/poderes.js'
import { CARS } from '../src/cars/specs.js'

const road = new Road(readFileSync(new URL('../data/uab/road.bin', import.meta.url)).buffer, true)
const blank = { set() {} }, model = () => ({ root: { position: blank, quaternion: blank }, def: { update() {} }, wheels: Array.from({ length: 4 }, () => ({ g: { position: blank, rotation: blank }, spin: { rotation: {} } })) })
const world = { road, way: road, grip: 1, ground(x, z, g) { g.h = 0 }, obstacles: () => ({ circles: [], boxes: [], segs: [] }) }
const cuadrilla = (remoto = false) => { const s = new Squad([0, 1, 2].map(() => new Patrol(model(), world)), world); s.remoto = remoto; return s }
const piloto = (id, me = false, bot = false) => { const c = new Blanco(CARS[0]); return { id, c, me, bot, name: id } }
const enVia = (c, s, v = 20) => { const p = road.at(s, 0, {}), h = Math.atan2(-p.tx, -p.tz); if (c.reset) { c.reset(p.x, 0, p.z, h); c.v = [p.tx * v, 0, p.tz * v]; return } c.pon(p.x, 0, p.z, [0, Math.sin(h / 2), 0, Math.cos(h / 2)], p.tx * v, p.tz * v) }

test('Todos los coches del garaje tienen superpoder', () => {
  for (const c of CARS) { const p = PODERES[c.id]; assert.ok(p, c.id); assert.ok(p.dur > 0 && p.name && p.msg && p.d, c.id) }
})
test('La barra solo se gasta llena, avisa una vez y vuelve a cargarse', () => {
  const e = new Energia(4, 0.5); assert.equal(e.usa(), false)
  let avisos = 0; for (let t = 0; t < RECARGA; t += 0.1) if (e.step(0.1)) avisos++
  assert.equal(avisos, 1); assert.equal(e.usa(), true); assert.equal(e.usa(), false)
  e.suma(1); for (let t = 0; t < 4.1; t += 0.1) e.step(0.1)
  assert.equal(e.on, 0); assert.ok(e.k < 0.05)
})
test('Un trompo no se encadena con otro', () => {
  const b = {}; assert.equal(trompo(b, 1), true); assert.equal(b.ko, TROMPO); assert.equal(trompo(b, 1), false); b.ko = 0; assert.equal(trompo(b, 1), false)
})
test('Los rivales guardan los muelles hasta tener a alguien detrás', () => {
  const b = { en: new Energia(2, 1), poder: PODERES.abarth, calma: 1 }
  for (let t = 0; t < 8; t += 0.1) assert.equal(decide(b, 0.1, { recto: true, detras: 999, cerca: 999 }), false)
  assert.equal(decide(b, 0.1, { recto: false, detras: 12, cerca: 12 }), true)
})
test('Cada patrulla persigue a quien elige y el derribo es de quien la embiste', () => {
  const s = cuadrilla(), yo = piloto('yo', true), ona = piloto('ona', false, true); enVia(yo.c, 400); enVia(ona.c, 900); s.reset(1); s.corren([yo, ona]); s.ev.length = 0
  const [a, b] = s.units; enVia(a.c, 392); enVia(b.c, 892); for (const [u, q] of [[a, yo], [b, ona]]) { u.b = q; u.state = 'chase'; u.t = 1 }
  s.update(1 / 60, yo.c, true); assert.equal(a.b, yo); assert.equal(b.b, ona); assert.ok(s.tras(yo) && s.tras(ona)); assert.deepEqual(s.chasing, [a])
  s.ev.length = 0; b.by = ona.c; b.ev.push('hit'); a.by = yo.c; a.ev.push('hit'); s.update(1 / 60, yo.c, true)
  assert.equal(s.kills, 1); assert.deepEqual(s.ev.filter((e) => e.e === 'hit').map((e) => e.by.id).sort(), ['ona', 'yo'])
})
test('Quien llega a meta deja de ser perseguido', () => {
  const s = cuadrilla(), yo = piloto('yo', true), ona = piloto('ona', false, true); enVia(yo.c, 400); enVia(ona.c, 1500); s.reset(1); s.corren([yo, ona])
  const u = s.units[0]; enVia(u.c, 392); u.b = yo; u.state = 'chase'; u.t = 1; yo.time = 60; s.update(1 / 60, yo.c, true); assert.equal(u.b, null)
})
test('Una patrulla tirada lejos y por delante de su objetivo se rinde', () => {
  const s = cuadrilla(), yo = piloto('yo', true); enVia(yo.c, 400, 0); s.reset(1); s.corren([yo]); const u = s.units[0]; enVia(yo.c, 400, 0)
  const p = road.at(560, 0, {}); u.c.reset(p.x, 0, p.z, 0); u.b = yo; u.pursue('tapar'); s.wait = 1e9
  for (let t = 0; t < 25 && u.state === 'chase'; t += 1 / 30) { u.c.v = [0, 0, 0]; s.update(1 / 30, yo.c, true) } assert.equal(u.state, 'quit')
})
test('Los invitados copian las patrullas del anfitrión y rechazan datos falsos', () => {
  const h = cuadrilla(), g = cuadrilla(true), hB = [piloto('m', true), piloto('b')], gB = [piloto('m'), piloto('b', true)]
  for (const l of [hB, gB]) { enVia(l[0].c, 400); enVia(l[1].c, 420) } h.reset(1); h.corren(hB); g.reset(1); g.corren(gB)
  const u = h.units[0]; enVia(u.c, 410); u.b = hB[1]; u.state = 'chase'; u.t = 1
  const f = JSON.parse(JSON.stringify(h.foto())); assert.equal(f.length, 3); assert.ok(f.every(Squad.vale))
  g.recibe(f); g.update(1 / 60, gB[1].c, true)
  assert.equal(g.units[0].state, 'chase'); assert.equal(g.units[0].b, gB[1]); assert.deepEqual(g.ev.map((e) => e.e), ['go'])
  const a = u.c.origin(), b = g.units[0].c.origin(); assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) < 1)
  u.by = hB[1].c; u.state = 'wreck'; g.recibe(JSON.parse(JSON.stringify(h.foto()))); g.update(1 / 60, gB[1].c, true); assert.equal(g.units[0].state, 'wreck'); assert.equal(g.kills, 1)
  for (const x of [null, [], f[0].slice(1), f[0].map((v, i) => (i === 4 ? NaN : v)), f[0].map((v, i) => (i === 0 ? 9 : v)), f[0].map((v, i) => (i === 5 ? 1e9 : v))]) assert.ok(!Squad.vale(x))
})
