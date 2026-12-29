// El servidor del reto en una base de datos de usar y tirar (PGlite), con pilotos inventados y el reloj en la mano. No toca el proyecto real.
// Hace falta PGlite: PGLITE=/ruta/a/@electric-sql/pglite/dist/index.js node --test tools/test-reto-sql.mjs
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const root = new URL('..', import.meta.url), read = (p) => readFileSync(new URL(p, root), 'utf8')
const PG = await import(process.env.PGLITE || '@electric-sql/pglite').catch(() => null), skip = PG ? false : 'sin PGlite'
// Tramos y coches, tal como los tiene el juego
export const stages = [...read('src/main.js').split('const STAGES = [')[1].split('const mapOf')[0].matchAll(/\['([^']+)', (-?\d+), (-?\d+), (\d+), '(\w*)'/g)].map(([, n, a, b, L, map]) => ({ n, map, metres: (+b < 0 ? +L + +b : +b) - +a }))
const cars = (await import('../src/cars/specs.js')).CARS.map((c) => c.id)
const hash = (t) => createHash('sha256').update(t).digest('hex'), pilots = ['a', 'b', 'c'].map((c) => hash('piloto de prueba ' + c))
let db
const ask = async (who, p, at) => { await db.query("select set_config('reto.ahora', $1, false)", [at || '']); return (await db.query('select public.nr_daily_request($1,$2::jsonb) r', [who, JSON.stringify(p)])).rows[0].r }
const lap = (metres, ms) => Array.from({ length: 12 }, (_, i) => Math.round((ms * (i + 1)) / 12))
const go = async (who, at) => { const { conditions } = await ask(who, { action: 'board' }, at); return { conditions, ...(await ask(who, { action: 'start', day: conditions.day, conditions, request: crypto.randomUUID() }, at)) } }
before(async () => {
  if (skip) return; db = await PG.PGlite.create()
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create function public.reloj() returns timestamptz language sql volatile as $$ select coalesce(nullif(current_setting('reto.ahora',true),'')::timestamptz, clock_timestamp()) $$;`)
  const files = readdirSync(new URL('supabase/migrations', root)).filter((f) => f.endsWith('.sql')).sort(), sql = files.map((f) => read('supabase/migrations/' + f).replaceAll('clock_timestamp()', 'public.reloj()'))
  await db.exec(sql[0]); for (const p of pilots) await db.query('insert into nr_daily.pilots(token_hash) values($1)', [p])
  // la segunda versión se aplica con datos ya guardados
  await db.exec('set role service_role'); await ask(pilots[0], { action: 'board' }, '2026-12-28T12:00:00+01:00'); await db.exec('reset role')
  for (const s of sql.slice(1)) await db.exec(s); await db.exec('set role service_role')
})
after(() => db?.close())

test('Solo el servidor puede preguntar, y solo con un enlace bueno', { skip }, async () => {
  assert.equal((await ask(hash('nadie'), { action: 'board' })).error, 'invitation')
  await db.exec('set role anon'); await assert.rejects(ask(pilots[0], { action: 'board' }), /permission denied/); await assert.rejects(db.query('select * from nr_daily.pilots'), /permission denied/); await db.exec('set role service_role')
})
test('El sorteo: distancias del juego, todos los tramos y coches, y nunca el mismo mapa dos días seguidos', { skip }, async () => {
  const seen = { stage: {}, car: {}, map: {} }; let prev
  for (let i = 0; i < 700; i++) {
    const at = new Date(Date.UTC(2027, 0, 1 + i, 11)).toISOString(), { conditions: c } = await ask(pilots[0], { action: 'board' }, at), s = stages[c.stage]
    assert.equal(c.metres, s.metres, s.n); assert.notEqual(c.stage, 9); if (prev) { assert.notEqual(c.car, prev.car); assert.notEqual(s.map, stages[prev.stage].map) } prev = c
    for (const [k, v] of [['stage', c.stage], ['car', c.car], ['map', s.map]]) seen[k][v] = (seen[k][v] || 0) + 1
  }
  assert.equal(Object.keys(seen.stage).length, 22); assert.deepEqual(Object.keys(seen.car).sort(), [...cars].sort()); for (const n of Object.values(seen.map)) assert.ok(n > 120, JSON.stringify(seen.map))
  await db.exec("reset role; delete from nr_daily.challenges where day >= '2027-01-01'; set role service_role")
})
test('Nombre, tres salidas, tiempo y clasificación', { skip }, async () => {
  const at = (s) => new Date(Date.parse('2027-03-10T10:00:00Z') + s * 1000).toISOString(), [a, b, c] = pilots, day = '2027-03-10'
  const { conditions } = await ask(a, { action: 'board' }, at(0)), start = (who, s, request = crypto.randomUUID()) => ask(who, { action: 'start', day, conditions, request }, at(s))
  assert.equal((await start(a, 1)).error, 'name'); assert.equal((await ask(a, { action: 'name', name: '<b>' }, at(1))).error, 'name')
  assert.equal((await ask(a, { action: 'name', name: ' Piloto Ú ' }, at(1))).name, 'Piloto Ú'); assert.equal((await ask(b, { action: 'name', name: 'piloto ú' }, at(1))).error, 'taken'); await ask(b, { action: 'name', name: 'Otra' }, at(1))
  const ms = Math.round((conditions.metres / 22) * 1000), r1 = await start(a, 2), end = (who, ticket, time, s, o = {}) => ask(who, { action: 'finish', ticket, day, ms: time, splits: lap(conditions.metres, time), conditions, clean: true, ...o }, at(s))
  assert.equal(r1.slot, 1); const done = await end(a, r1.ticket, ms, 2 + ms / 1000 + 5); assert.equal(done.ms, ms); assert.equal((await end(a, r1.ticket, ms, 2 + ms / 1000 + 60)).ms, ms, 'reenviar no duplica')
  const again = crypto.randomUUID(), r2 = await start(a, 1000, again); assert.equal((await start(a, 1001, again)).ticket, r2.ticket, 'reintentar no gasta otra salida'); assert.equal((await end(b, r2.ticket, ms, 1000 + ms / 1000 + 5)).error, 'closed', 'la salida es de otra persona')
  assert.equal((await end(a, r2.ticket, ms, 1000 + ms / 1000 - 5)).error, 'invalid', 'no puede tardar más que el reloj del servidor'); const r3 = await start(a, 2000); assert.equal((await end(a, r3.ticket, 1000 * Math.floor(conditions.metres / 80), 3000)).error, 'invalid', 'imposible de rápido')
  assert.equal((await start(a, 4000)).error, 'limit'); const s1 = await start(b, 4000); assert.equal((await end(b, s1.ticket, ms - 1000, 4000 + ms / 1000 + 5)).ms, ms - 1000)
  const table = await ask(a, { action: 'board' }, at(6000)); assert.deepEqual(table.scores.map((q) => [q.name, q.ms, q.mine]), [['Otra', ms - 1000, false], ['Piloto Ú', ms, true]]); assert.equal(table.used, 3); assert.equal((await ask(c, { action: 'board' }, at(6000))).name, null)
  assert.deepEqual((await ask(a, { action: 'board' }, '2027-03-11T10:00:00Z')).history.map((h) => [h.day, h.name]), [[day, 'Otra']])
})
test('Una vuelta que cruza la medianoche cuenta para el día en que salió, durante media hora', { skip }, async () => {
  const [a, b] = pilots, night = '2027-05-20T23:57:00+02:00', run = await go(a, night), other = await go(b, night), ms = Math.round((run.conditions.metres / 25) * 1000), send = (who, r, action, at) => ask(who, { action, ticket: r.ticket, day: '2027-05-20', ms, splits: lap(0, ms), conditions: r.conditions, clean: true }, at)
  assert.equal(run.conditions.day, '2027-05-20'); assert.equal((await send(a, run, 'finish', '2027-05-21T00:12:00+02:00')).ms, ms)
  assert.equal((await send(b, other, 'finish', '2027-05-21T00:31:00+02:00')).error, 'expired'); assert.equal((await ask(a, { action: 'start', day: '2027-05-20', conditions: run.conditions, request: crypto.randomUUID() }, '2027-05-21T00:05:00+02:00')).error, 'expired')
  const next = await ask(a, { action: 'board' }, '2027-05-21T00:40:00+02:00'); assert.equal(next.conditions.day, '2027-05-21'); assert.equal(next.used, 0); assert.equal(next.history[0].ms, ms); assert.equal(Date.parse(next.until), Date.parse('2027-05-22T00:00:00+02:00'))
})
