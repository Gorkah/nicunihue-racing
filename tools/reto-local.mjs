// Servidor del reto para probarlo en casa: la función y el SQL de verdad sobre una base de datos de usar y tirar, con pilotos inventados.
// PGLITE=/ruta/a/@electric-sql/pglite/dist/index.js node --experimental-strip-types tools/reto-local.mjs   y abrir /tools/reto.html#piloto=<a1 repetido 32 veces>
// http://localhost:8225/mando?ahora=2027-01-01T23:58:00+01:00  pone la hora · &sql=…  ejecuta algo en la base de pruebas · &falla=1  corta el servicio
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const root = new URL('..', import.meta.url), port = 8225, { PGlite } = await import(process.env.PGLITE || '@electric-sql/pglite')
const db = await PGlite.create(); let handler, down = 0
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create function public.reloj() returns timestamptz language sql volatile as $$ select coalesce(nullif(current_setting('reto.ahora',true),'')::timestamptz, clock_timestamp()) $$;`)
const files = readdirSync(new URL('supabase/migrations', root)).filter((f) => f.endsWith('.sql')).sort().slice(0, +process.env.VERSION || 99)
for (const f of files) await db.exec(readFileSync(new URL('supabase/migrations/' + f, root), 'utf8').replaceAll('clock_timestamp()', 'public.reloj()'))
for (const t of ['a1', 'b2', 'c3', 'd4']) await db.query('insert into nr_daily.pilots(token_hash) values($1)', [createHash('sha256').update(t.repeat(32)).digest('hex')])
globalThis.Deno = { serve: (h) => (handler = h), env: { get: (k) => (k === 'SUPABASE_URL' ? `http://localhost:${port}` : 'clave-de-mentira') } }
await import(new URL('supabase/functions/nicunihue-daily/index.ts', root))
createServer(async (q, r) => {
  const url = new URL(q.url, `http://localhost:${port}`), body = await new Response(q.method === 'GET' || q.method === 'OPTIONS' ? null : q).text(), send = (s, t, h = {}) => { r.writeHead(s, h); r.end(t) }
  try {
    if (url.pathname === '/mando') { const g = (k) => url.searchParams.get(k); if (g('falla') !== null) down = +g('falla'); if (g('ahora') !== null) await db.query("select set_config('reto.ahora',$1,false)", [g('ahora')]); return send(200, JSON.stringify(g('sql') ? (await db.exec(g('sql'))).at(-1)?.rows : 'hecho'), { 'Access-Control-Allow-Origin': '*' }) }
    if (url.pathname.startsWith('/rest/')) { const { p_digest, p } = JSON.parse(body); return send(200, JSON.stringify((await db.query('select public.nr_daily_request($1,$2::jsonb) r', [p_digest, JSON.stringify(p)])).rows[0].r), { 'Content-Type': 'application/json' }) }
    if (down) return r.destroy()
    const a = await handler(new Request(url, { method: q.method, headers: q.headers, body: body || undefined })); send(a.status, await a.text(), Object.fromEntries(a.headers))
  } catch (e) { console.error(e); send(500, String(e)) }
}).listen(port, '127.0.0.1', () => console.log('reto de pruebas en', port, files.join(' ')))
