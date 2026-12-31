// Garaje: modo de juego, circuito, coche y condiciones. Aquí se elige; la carrera la lleva main.js
import { NIVELES } from './carrera.js'
import { PODERES } from './poderes.js'
import { puesto } from './puestos.js'
import { fmt } from './hud.js?v=3'
import { MISIONES, MEDALLAS, SITIOS, clave, icono, medalla, origen, tiempos } from './misiones.js'
import { GARAJE } from '../cars/garaje.js'
import { CAPITULOS, GUARDA, NOTA, abierto, reglas, toca } from './historia.js'
import { GENTE, cara } from './personajes.js'
export { GARAJE }
const $ = (id) => document.getElementById(id), num = (v, d = 1) => v.toFixed(d).replace('.', ',')
export const MODOS = {
  historia: { t: 'Historia', d: '', go: 'Empezar' },
  carrera: { t: 'Carrera', d: 'Sales el último. Adelanta a tres de los nuestros, cada uno con su coche, y llega primero a la meta.', go: 'Correr' },
  crono: { t: 'Contrarreloj', d: 'Solo tú y el reloj. Llega a la meta y baja tu mejor tiempo.', go: 'Salir a pista' },
  mision: { t: 'Misiones', d: 'Encargos por el campus, por el camino que quieras.', go: 'Empezar' },
  libre: { t: 'Explorar', d: 'Sin rivales, reloj ni meta. Conduce por donde quieras del campus y del Parc de l’Alba.', go: 'Explorar' },
  online: { t: 'Con amigos', d: 'Crea una sala, pasa el enlace y corred juntos. Hasta 10 pilotos con el mismo coche.', go: 'Crear sala' }
}
// 0 a 100 km/h en segundos, velocidad punta y agarre, medidos con la física del juego (tools/ficha.mjs)
export const FICHA = { abarth: [7.7, 226, 1.07], i30n: [6.3, 268, 1.11], focus: [6.7, 266, 1.1], giulietta: [6.9, 255, 1.07], a3: [9.6, 208, 1.02], i20: [9.7, 202, 1], tesla: [4.7, 246, 1.07], espace: [5.0, 279, 1.04], leon: [8.0, 236, 1.06], golf: [7.5, 244, 1.09], golfito: [5.8, 188, 1.06], suzu: [7.9, 213, 1.06] }
const TRUCO = {
  abarth: 'Va soltando muelles: si la SPM pisa uno, derrapa.', i30n: 'Va soltando billetes: el coche que coge uno te escolta contra la SPM.',
  focus: 'Sale de fábrica con el lado izquierdo abollado.', giulietta: 'Se le enciende la avería de motor, pero corre igual.',
  a3: 'Mucha más velocidad y una nube de humo negro.', i20: 'El menos potente: hay que llevarlo siempre a fondo.',
  suzu: '4×4 que agarra en tierra y con la carrocería reforzada.', leon: 'Corre y agarra mucho más, con fuego por el escape.',
  golf: 'Un escudo que aparta coches, autobuses y patrullas.', golfito: 'De 0 a 70 en un instante. Después, paciencia.',
  tesla: 'Eléctrico y sin marchas: el que más acelera.', espace: 'Parado, pisa freno y gas; suelta el freno y sale haciendo un caballito.'
}
const ZONAS = [['Campus de la UAB', (i, m) => m === 'uab' && i < 23], ['Parc de l’Alba', (i, m) => m === 'uab' && i > 22], ['La Rabassada', (i, m) => m === ''], ['Carretera d’Horta', (i, m) => m === 'horta'], ['Tibidabo i Vallvidrera', (i, m) => m === 'tibidabo']]
// silueta: puntos seguidos x, y en un cuadro de 100; la salida es el punto amarillo y la meta, el cuadro rojo
function silueta(d, inversa, vuelta) {
  const p = []; for (let i = 0; i < d.length; i += 2) p.push([d[i], d[i + 1]]); if (inversa) p.reverse()
  const l = 'M' + p.map((q) => q.join(' ')).join('L') + (vuelta ? 'Z' : ''), a = p[0], b = p.at(-1)
  return `<svg viewBox="-9 -9 118 118" aria-hidden="true"><path d="${l}" class="b"/><path d="${l}"/>${vuelta ? '' : `<rect x="${b[0] - 6}" y="${b[1] - 6}" width="12" height="12"/>`}<circle cx="${a[0]}" cy="${a[1]}" r="6.5"/></svg>`
}
// plano de calles del mapa cargado, para la exploración
function calles(W) {
  const n = W.streets?.data.net, R = W.road; if (!n) return ''; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, d = ''
  for (let i = 0; i < n.length; i += 3) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); z0 = Math.min(z0, n[i + 1]); z1 = Math.max(z1, n[i + 1]) }
  const k = 100 / Math.max(x1 - x0, z1 - z0), ox = (100 - (x1 - x0) * k) / 2, oz = (100 - (z1 - z0) * k) / 2
  for (let i = 0; i < n.length; i += 3) d += (i && Math.hypot(n[i] - n[i - 3], n[i + 1] - n[i - 2]) < 13 ? 'L' : 'M') + num((n[i] - x0) * k + ox).replace(',', '.') + ' ' + num((n[i + 1] - z0) * k + oz).replace(',', '.')
  for (let i = 0; i < R.n; i += 6) d += (i ? 'L' : 'M') + ((R.x[i] - x0) * k + ox).toFixed(1) + ' ' + ((R.z[i] - z0) * k + oz).toFixed(1)
  return `<svg viewBox="-3 -3 106 106" class="red" aria-hidden="true"><path d="${d}"/></svg>`
}
// ctx: STAGES, MAPS, mapOf, sense, libre (índice de la exploración), opt, store, MODES, W, tramos,
//      elegir(i) cambia de circuito, cambia(k) aplica una opción, marca() mejor tiempo del coche, record() el de cualquiera
export function crearMenu(ctx) {
  const { STAGES, mapOf, sense, libre, opt, store, MODES, W } = ctx, tramos = STAGES.map((_, i) => ctx.tramos[i] || { curvas: 0, sube: 0, baja: 0, vuelta: 0, d: [50, 50] }) // un circuito recién añadido sale sin dibujo, pero se puede correr
  const km = (i) => { const [, a, b, l] = STAGES[i]; return ((b < 0 ? l + b : b) - a) / 1000 }
  const nombre = (i) => (i === libre ? 'Campus y Parc de l’Alba' : STAGES[i][0].replace(/^(Circuit|Sprint) · /, ''))
  const zona = (i) => ZONAS.find(([, f]) => f(i, mapOf(i)))[0]
  const tipo = (i) => (tramos[i]?.vuelta ? 'Circuito · 1 vuelta' : 'De salida a meta')
  const ficha = (i) => `${num(km(i))} km` + (tramos[i].curvas ? ` · ${tramos[i].curvas} curvas` : '')
  const desnivel = (i) => { const q = tramos[i], [u, d] = opt.dir > 0 ? [q.sube, q.baja] : [q.baja, q.sube]; return Math.max(u, d) < 25 ? 'Llano' : u > d * 1.6 ? `Sube ${u} m` : d > u * 1.6 ? `Baja ${d} m` : `Sube y baja ${Math.max(u, d)} m` }
  // mejor puesto conseguido en cada nivel: { nivel: puesto }
  const logro = (i) => { const p = store.get('p.' + i, {}); for (let n = NIVELES.length - 1; n >= 0; n--) if (p[n] === 1) return 'Ganado en ' + NIVELES[n][0].toLowerCase(); const b = Math.min(...Object.values(p)); return b < 9 ? 'Mejor puesto: ' + puesto(b) : '' }
  const varios = () => opt.modo === 'carrera' || opt.modo === 'online'
  const enc = () => opt.modo === 'mision' && MISIONES[opt.mision], cap = () => opt.modo === 'historia' && (CAPITULOS[opt.cap] || CAPITULOS[0]), hechos = () => store.get('hist', {})
  const SEG = [
    { k: 'desde', t: () => 'Sales de', o: () => enc().de.map((d, i) => [i, d === 'bar' ? 'La Vila' : 'La máquina']), si: () => enc()?.de?.length > 1 },
    { k: 'dir', si: () => opt.modo !== 'mision' && !cap(), t: () => (opt.modo === 'libre' ? 'Salida' : 'Sentido'), o: () => [[1, sense(opt.stage)[0]], [-1, sense(opt.stage)[1]]] },
    { k: 'nivel', t: () => 'Rivales', o: () => NIVELES.map((n, i) => [i, n[0]]), si: () => opt.modo === 'carrera' || !!cap()?.duelo },
    { k: 'poder', t: () => 'Poderes', o: () => [[1, 'Sí'], [0, 'No']], si: varios },
    { k: 'spm', t: () => 'SPM', o: () => [[1, 'Sí'], [0, 'No']], si: () => (varios() || enc()) && mapOf(opt.stage) === 'uab' },
    { k: 'traffic', t: () => 'Tráfico', o: () => [[1, 'Sí'], [0, 'No']], si: () => ['crono', 'libre', 'mision'].includes(opt.modo) },
    { k: 'hora', si: () => !cap(), t: () => 'Luz', o: () => [[0, 'Día'], [1, 'Atardecer'], [2, 'Noche']] },
    { k: 'wet', si: () => !cap(), t: () => 'Asfalto', o: () => [[0, 'Seco'], [1, 'Mojado']] }
  ]
  function opciones() {
    $('opts').replaceChildren(...SEG.filter((s) => !s.si || s.si()).map((s) => {
      const row = document.createElement('div'), t = document.createElement('span'), g = document.createElement('div'); row.className = 'opt'; t.textContent = s.t(); g.className = 'seg'; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', s.t())
      for (const [v, n] of s.o()) { const b = document.createElement('button'); b.textContent = n; b.dataset.k = s.k + v; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', +opt[s.k] === v); b.onclick = () => { opt[s.k] = v; ctx.cambia(s.k); pinta(); $('opts').querySelector(`[data-k="${s.k + v}"]`)?.focus({ preventScroll: true }) }; g.append(b) }
      row.append(t, g); return row
    }))
  }
  function modo(m) {
    if (m === opt.modo) return
    if (m === 'historia') { opt.antes = Object.fromEntries(GUARDA.map((k) => [k, opt[k]])); opt.modo = m; return capitulo(CAPITULOS[opt.cap] && abierto(opt.cap, hechos()) ? opt.cap : toca(hechos())) }
    // al salir de la historia vuelven tus ajustes de luz, circuito y demás
    if (cap()) { const { stage: s, ...q } = opt.antes || {}; Object.assign(opt, q); delete opt.antes; opt.modo = m; ctx.cambia('hora'); const L = m === 'libre' || m === 'mision', i = STAGES[s] ? s : 23; if (L && i !== libre) opt.ult = i; return ctx.elegir(L ? libre : i === libre ? (STAGES[opt.ult] && opt.ult !== libre ? opt.ult : 23) : i) }
    const was = opt.stage === libre; opt.modo = m
    if (m === 'libre' || m === 'mision') { if (!was) { opt.ult = opt.stage; return ctx.elegir(libre) } } else if (was) return ctx.elegir(STAGES[opt.ult] && opt.ult !== libre ? opt.ult : 23)
    ctx.cambia('modo'); pinta()
  }
  // la historia: cada capítulo pone su circuito, su luz y sus reglas
  function capitulo(i) { const c = CAPITULOS[i]; opt.cap = i; Object.assign(opt, reglas(c)); ctx.capitulo(c) }
  function pinta() {
    const i = opt.stage, m = MODOS[opt.modo], free = i === libre
    $('setup').classList.toggle('hist', !!cap()); for (const b of $('cars').children) b.disabled = cap()?.sin === b.dataset.id
    for (const b of $('modos').querySelectorAll('[data-modo]')) b.setAttribute('aria-checked', b.dataset.modo === opt.modo)
    $('objetivo').textContent = m.d; $('circuito').disabled = opt.modo === 'libre'
    $('circuito').hidden = !!enc() || !!cap(); $('misiones').hidden = !enc() && !cap(); if (enc()) encargos(); if (cap()) capitulos()
    $('circuito').innerHTML = `${free ? calles(W) : silueta(tramos[i].d, opt.dir < 0, tramos[i].vuelta)}<span><b>${nombre(i)}</b><i>${free ? 'Calles abiertas' : zona(i) === nombre(i) ? tipo(i) : zona(i)}</i>${free ? '' : `<i>${ficha(i)}</i><i>${desnivel(i)}</i>`}</span>${opt.modo === 'libre' ? '' : '<em>Cambiar</em>'}`
    opciones()
    if (enc()) { const k = +opt.desde, b = store.get(clave(enc(), k)); $('startT').textContent = m.go; $('startS').textContent = enc().sigue ? (b ? `A batir: ${100 - b.t} % a buena distancia` : 'Sales de Stradi, detrás de Pico') : b ? 'A batir: ' + fmt(b.t) : `De ${SITIOS[origen(enc(), k)].de} a ${SITIOS[enc().a].a}`.replace(/ a el /, ' al '); $('best').textContent = tiempos(enc(), k).map((t, i) => `${MEDALLAS[i]} ${enc().sigue ? 100 - t + ' %' : fmt(t).replace(/,\d$/, '')}`).join(' · '); return coche() }
    if (cap()) { const c = cap(), h = hechos(), v = h[c.id]; $('startT').textContent = v === undefined ? m.go : 'Repetir'; $('startS').textContent = c.duelo ? `${nombre(c.stage)} · ${num(km(c.stage))} km` : `De ${SITIOS[c.m.de[0]].de} a ${c.m.sigue ? 'donde vaya Pico' : c.m.recoge ? 'por Tom, y a la Vila' : SITIOS[c.m.a].a}`; $('best').textContent = `${Object.keys(h).length} de ${CAPITULOS.length} capítulos`; return coche() }
    const b = ctx.marca(), top = ctx.record(), crono = opt.modo === 'crono'
    $('startT').textContent = m.go; $('startS').textContent = opt.modo === 'carrera' ? `4 coches · ${num(km(i))} km` : crono ? (b ? 'A batir: ' + fmt(b.t) : 'Marca tu primer tiempo') : opt.modo === 'online' ? (free ? 'Paseo libre, sin meta' : `${num(km(i))} km`) : 'Sin reloj'
    $('best').textContent = opt.modo === 'carrera' ? logro(i) || 'Aún no has corrido aquí' : crono && top ? `Récord del circuito: ${fmt(top.t)} con ${GARAJE[top.c.id][0]}` : ''
    coche()
  }
  // las misiones, con la mejor marca y la medalla de cada una
  function encargos() {
    $('misiones').replaceChildren(...MISIONES.map((m, i) => {
      const b = document.createElement('button'), ks = m.de.map((_, k) => k), l = ks.map((k) => [store.get(clave(m, k))?.t, k]).filter((q) => q[0] > 0 || (m.sigue && q[0] === 0)), v = l.length ? Math.min(...l.map(([t, k]) => medalla(m, k, t)).map((q) => (q < 0 ? 9 : q))) : 9, now = store.get(clave(m, +opt.desde))?.t ?? l[0]?.[0]
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === opt.mision); b.innerHTML = `${icono(m.icono || SITIOS[m.a].icono)}<span><b>${m.t}</b><i>${m.sigue ? (now >= 0 ? `Lo mejor: ${100 - now} %` : 'Sin completar todavía') : now ? 'Lo mejor: ' + fmt(now) : 'Sin tiempo todavía'}</i></span>${v < 3 ? `<u class="m${v}">${MEDALLAS[v]}</u>` : ''}`; b.onclick = () => { mision(i); ctx.cambia('mision'); pinta(); $('misiones').children[i].focus({ preventScroll: true }) }; return b
    })); $('objetivo').textContent = enc().d
  }
  const mision = (i) => { opt.mision = i }
  function capitulos() {
    const h = hechos(), box = $('misiones'), top = box.scrollTop, nuevo = !box.querySelector('.cap')
    box.replaceChildren(...CAPITULOS.map((c, i) => {
      const b = document.createElement('button'), v = h[c.id], ya = abierto(i, h); b.className = 'cap'; b.disabled = !ya; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === opt.cap)
      b.innerHTML = `${cara(c.quien)}<span><b>${i + 1}. ${c.t}</b><i>${!ya ? 'Se abre al superar el anterior' : v === undefined ? (c.duelo ? 'Duelo con ' : 'Con ') + GENTE[c.quien].n : 'Superado'}</i></span>${v < 3 ? `<u class="m${v}">${NOTA[v]}</u>` : ''}`; b.onclick = () => { capitulo(i); box.children[i].focus({ preventScroll: true }) }; return b
    }), (() => { const b = document.createElement('button'); b.className = 'quien'; b.textContent = 'Quién es quién'; b.onclick = reparto; return b })()); box.scrollTop = top; if (nuevo) box.children[opt.cap]?.scrollIntoView({ block: 'nearest' }); $('objetivo').textContent = cap().d
  }
  // las fichas de todos, con su coche y su frase
  function reparto() {
    $('listaGente').replaceChildren(...Object.entries(GENTE).map(([id, g]) => { const d = document.createElement('article'); d.innerHTML = `${cara(id)}<div><b>${g.n}</b><i>${id === 'tom' ? 'Battle Bus, ahora averiado' : GARAJE[g.coche][0] + (g.pintura ? ' gris' : '')}</i><p></p></div>`; d.querySelector('p').textContent = `«${g.f.salida[0]}»`; return d })); $('reparto').showModal()
  }
  function coche() {
    const id = opt.car, q = MODES[id], vale = ['crono', 'libre', 'mision'].includes(opt.modo) || !!cap()?.m
    $('truco').textContent = !vale && +opt.poder ? `Superpoder: ${PODERES[id].name}. ${PODERES[id].d}` : q ? (vale ? `${q.name}. ${TRUCO[id]}` : 'Sin poderes: gana quien mejor conduzca.') : TRUCO[id]
    $('bufm').hidden = !q || !vale; $('bufm').textContent = (opt[q?.opt] ? 'Desactivar ' : 'Activar ') + (q?.name || '').replace(/^(Modo|Launch)/, (w) => w.toLowerCase())
  }
  function escaparate() {
    const list = STAGES.map((_, i) => i).filter((i) => i !== libre), box = $('listaCircuitos')
    box.replaceChildren(...ZONAS.map(([z, f]) => {
      const s = document.createElement('section'), h = document.createElement('h3'), g = document.createElement('div'); h.textContent = z; s.append(h, g)
      const ids = list.filter((i) => f(i, mapOf(i))).sort((a, b) => km(a) - km(b)); if (opt.modo === 'online' && z.startsWith('Campus')) ids.push(libre)
      for (const i of ids) {
        const b = document.createElement('button'), r = opt.modo === 'carrera' ? logro(i) : ''; b.className = 'pista'; b.setAttribute('aria-current', i === opt.stage); b.dataset.i = i
        b.innerHTML = i === libre ? `<span><b>Campus entero</b><i>Paseo libre</i><i>Sin meta</i></span>` : `${silueta(tramos[i].d, false, tramos[i].vuelta)}<span><b>${nombre(i)}</b><i>${tipo(i)}</i><i>${ficha(i)}</i>${r ? `<u>${r}</u>` : ''}</span>`
        b.onclick = () => { $('circuitos').close(); ctx.elegir(i) }; g.append(b)
      }
      return s
    }))
    $('circuitos').showModal(); const now = box.querySelector('[aria-current=true]'); now?.focus({ preventScroll: true }); now?.scrollIntoView({ block: 'center' })
  }
  for (const b of $('modos').querySelectorAll('[data-modo]')) b.onclick = () => modo(b.dataset.modo)
  $('circuito').onclick = escaparate; for (const id of ['openAjustes', 'pauseAjustes']) $(id).onclick = () => ajustes(id === 'pauseAjustes')
  for (const b of document.querySelectorAll('[data-cierra]')) b.onclick = () => b.closest('dialog').close()
  for (const id of ['circuitos', 'ajustes', 'reparto']) $(id).addEventListener('click', (e) => e.target === $(id) && $(id).close())
  // con la carrera en marcha, las ayudas y el cambio no se tocan: cambiarían el tiempo a media vuelta
  function ajustes(enPista) { for (const id of ['assist', 'gearbox']) $(id).disabled = enPista; $('ajNota').hidden = !enPista; $('ajustes').showModal() }
  // el siguiente circuito de la misma zona, del más corto al más largo
  const siguiente = () => { const f = ZONAS.find(([, q]) => q(opt.stage, mapOf(opt.stage)))[1], l = STAGES.map((_, i) => i).filter((i) => i !== libre && f(i, mapOf(i))).sort((a, b) => km(a) - km(b)); return l[(l.indexOf(opt.stage) + 1) % l.length] }
  const texto = () => [GARAJE[opt.car][0], nombre(opt.stage), sense(opt.stage)[opt.dir > 0 ? 0 : 1], opt.wet ? 'Mojado' : 'Seco', ['Día', 'Atardecer', 'Noche'][+opt.hora] ?? 'Día', +opt.poder ? 'Con poderes' : 'Sin poderes', ...(+opt.spm && mapOf(opt.stage) === 'uab' ? ['Con SPM'] : [])].join(' · ')
  return { pinta, coche, mision, capitulo, nombre, siguiente, texto, logro, vuelta: (i) => !!tramos[i]?.vuelta, km }
}
