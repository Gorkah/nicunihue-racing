// El enlace del piloto solo viaja en el fragmento, nunca como parámetro de la página.
const endpoint = 'https://mbfeynzhkdsrwoqoifam.supabase.co/functions/v1/nicunihue-daily'
const $ = id => document.getElementById(id)
const storage = 'nicunihue.pilot.v1', unsent = 'nicunihue.pending.v1', message = 'nicunihue.notice.v1'
const isToken = t => /^[a-f0-9]{64}$/.test(t || '')
const keep = {
  get: k => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k,v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k,v) } catch {} }
}
const errors = {
  invitation: 'Es un reto privado: cada piloto entra con su enlace personal.',
  taken: 'Ese nombre ya lo tiene otro piloto. Prueba otro.',
  name: 'Usa entre 2 y 20 letras o números, sin emojis.',
  limit: 'Ya has usado las tres salidas de hoy.',
  expired: 'El reto ha cambiado. Vuelve a abrirlo para ver el de hoy.',
  closed: 'Esta salida ya está cerrada.',
  conditions: 'El coche o el tramo han cambiado. Recarga el reto.',
  invalid: 'Vuelta no válida. El tiempo no se ha registrado.',
  update: 'Hay una versión nueva del juego. Recarga para correr el reto de hoy.',
  server: 'Sin conexión con la clasificación. Vuelve a intentarlo.'
}
// ¿Ha entrado ya alguien en este navegador con su enlace?
export const invited = () => isToken(keep.get(storage))
// Admite el enlace entero, solo el código o el mensaje completo donde venía
export const tokenIn = text => (/(?:^|[^a-z0-9])([a-f0-9]{64})(?![a-z0-9])/i.exec(text) || [])[1]?.toLowerCase() || ''
export const dailyTime = ms => {
  const pad = (n,k=2) => String(n).padStart(k,'0')
  return pad(Math.floor(ms/60000)) + ':' + pad(Math.floor(ms/1000)%60) + '.' + pad(ms%1000,3)
}
export class Sectors {
  constructor(length) { this.length = length; this.times = []; this.previous = 0; this.clean = true; this.why = '' }
  fail(why) { this.clean = false; this.why ||= why }
  pass(m, off, seconds) {
    if (!Number.isFinite(m+off+seconds) || Math.abs(m-this.previous)>24) this.fail('te has saltado parte del recorrido')
    else if (off > 16) this.fail('te has salido del recorrido')
    this.previous = m
    const next = (this.times.length+1)*this.length/12
    if (m >= next && this.times.length < 12) {
      if (off > 11 || m-next > 15) this.fail('has pasado un control por fuera de la pista')
      this.times.push(Math.round(seconds*1000))
    }
  }
}
// La distancia la pone el servidor. Si un tramo abierto mide aquí otra cosa, la meta se mueve a donde él dice;
// un circuito cerrado no se puede estirar, así que toca recargar. Devuelve si el recorrido se puede correr.
export function fit(course, metres) {
  if (!course) return false
  const [, from, to, whole] = course, end = to < 0 ? whole + to : to
  if (end - from === metres) return true
  if ((to < 0 && to > -10) || !(metres > 0) || from + metres > whole - 40) return false
  course[2] = from + metres
  return true
}

export async function dailyMode(stages, cars, heading = () => '') {
  const url = new URL(location.href)
  const incoming = new URLSearchParams(url.hash.slice(1)).get('piloto')
  if (!incoming && !url.searchParams.has('daily')) return null
  const saved = keep.get(storage)
  let token = isToken(incoming) ? incoming : saved
  // El enlace se quita de la dirección cuando el servidor contesta. Si falla la red sigue ahí y se puede reintentar.
  const tidy = () => {
    if (!incoming) return
    url.hash = ''; url.searchParams.set('daily','1')
    history.replaceState(null,'',url)
  }
  async function send(data) {
    if (!isToken(token)) throw new Error('invitation')
    const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pilot':token},
      body:JSON.stringify(data),signal:AbortSignal.timeout?.(12000),cache:'no-store',credentials:'omit'})
    const result = await response.json()
    if (result.error || !response.ok) throw new Error(result.error || 'server')
    return result
  }
  const dialog = $('daily'), notice = $('dailyNotice'), launch = $('dailyStart'), form = $('dailyForm')
  // El foco va al título: si no, el navegador remarca el enlace de «Volver al garaje», que es lo primero que encuentra.
  const open = () => { if (!dialog.open) dialog.showModal(); $('dailyTitle').focus({preventScroll:true}) }
  dialog.oncancel=e=>e.preventDefault()
  const error = e => errors[e.message] || errors.server
  const blocked = (text, join) => {
    $('load').hidden = true
    $('dailyContent').hidden = true
    notice.textContent = text
    $('dailyRetry').hidden = join
    $('dailyRetry').onclick = () => location.reload()
    $('dailyJoin').hidden = !join
    $('dailyJoin').onsubmit = e => {
      e.preventDefault()
      const pasted = tokenIn($('dailyLink').value)
      if (!pasted) { notice.textContent = 'Ahí no hay ningún enlace de piloto. Cópialo entero.'; return }
      url.searchParams.set('daily','1'); url.hash = 'piloto=' + pasted
      history.replaceState(null,'',url)
      location.reload()
    }
    open()
    return {blocked:true}
  }
  let board
  try {
    try { board = await send({action:'board'}) }
    catch(e) {
      // Un enlace cortado al copiarlo no deja fuera a quien ya había entrado con el bueno.
      if (e.message !== 'invitation' || !isToken(saved) || token === saved) throw e
      token = saved
      board = await send({action:'board'})
    }
    keep.set(storage,token)
    tidy()
  } catch(e) {
    const join = e.message === 'invitation'
    if (join) tidy()
    return blocked(error(e),join)
  }
  const rules = board.conditions
  if (!cars.some(c=>c.id === rules.car) || !fit(stages[rules.stage],rules.metres)) return blocked(errors.update,false)
  const car = id => cars.find(c=>c.id === id)?.name || id
  const stamp = day => day.slice(8) + '/' + day.slice(5,7)
  $('dailyStage').textContent = stages[rules.stage][0]
  $('dailyCourse').textContent = (rules.metres/1000).toFixed(2).replace('.',',') + ' km · ' + heading(rules.stage,rules.direction) + ' · ' + (rules.wet?'Mojado':'Seco')
  $('dailyCar').textContent = car(rules.car)
  $('dailyDate').textContent = stamp(rules.day)
  let running, busy = false, deadline, request, pending = null, refreshing = false
  // Un tiempo sin enviar se guarda: si el móvil cierra la página al cruzar la meta, se manda al volver a abrirla.
  const hold = q => { pending = q; keep.set(unsent,q && JSON.stringify(q)) }
  try {
    const q = JSON.parse(keep.get(unsent))
    if (q?.action === 'finish' && Date.parse(rules.day) - Date.parse(q.day) <= 864e5) pending = q
  } catch {}
  if (!pending) keep.set(unsent,null)
  const farewell = text => { try { sessionStorage.setItem(message,text) } catch {} }
  try { notice.textContent = sessionStorage.getItem(message) || ''; sessionStorage.removeItem(message) } catch {}
  function timer() {
    const left = Math.max(0, Math.ceil((deadline - performance.now())/1000))
    $('dailyClock').textContent = [Math.floor(left/3600), Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(':')
    if (!left && dialog.open && !busy) location.reload()
  }
  const row = (parent,values,cls='') => {
    const tr = parent.insertRow()
    tr.className=cls
    for (const value of values) tr.insertCell().textContent=value
  }
  function draw(data) {
    if (data.conditions.day !== rules.day) { farewell(notice.textContent); location.reload(); return }
    board = data
    deadline = performance.now() + Date.parse(data.until) - Date.parse(data.now)
    timer()
    form.hidden = !!data.name
    $('dailyPace').hidden = !data.name
    $('dailyPilot').textContent = data.name || ''
    const left = 3-data.used
    $('dailyAttempts').textContent = left===1 ? 'Te queda 1 salida' : left ? 'Te quedan ' + left + ' salidas' : 'Sin salidas hasta mañana'
    const list = $('dailyTimes')
    list.replaceChildren()
    const pos = data.scores.findIndex(q=>q.mine)
    $('dailyPosition').textContent = pos<0 ? '' : (pos+1) + 'º de ' + data.scores.length
    data.scores.forEach((q,i)=>row(list,[i+1,q.name,dailyTime(q.ms),i?'+'+((q.ms-data.scores[0].ms)/1000).toFixed(3):'Líder'],q.mine?'mine':''))
    $('dailyEmpty').hidden=!!data.scores.length
    $('dailyHistory').hidden=!data.history.length
    const historyList = $('dailyWinners')
    historyList.replaceChildren()
    for(const h of data.history) row(historyList,[stamp(h.day),h.name,stages[h.stage]?.[0] || '',dailyTime(h.ms)])
    launch.hidden = !data.name
    launch.disabled = busy || (data.used>=3 && !pending && !request)
    launch.textContent = pending ? 'Reenviar tiempo' : request ? 'Reintentar conexión' : data.used>=3 ? 'Sin salidas disponibles' : 'Competir · salida ' + (data.used+1) + ' de 3'
  }
  async function refresh() {
    if (busy || refreshing || !dialog.open || document.hidden) return
    refreshing=true
    try {
      const data=await send({action:'board'})
      if (!busy && dialog.open) draw(data)
      $('dailyStatus').textContent=''
    } catch(e) { $('dailyStatus').textContent = errors[e.message] && e.message!=='server' ? error(e) : 'Sin conexión · reintentando…' }
    finally { refreshing=false }
  }
  async function submit(action) {
    if (busy) return
    busy=true; launch.disabled=true; form.querySelector('button').disabled=true
    try { await action() }
    catch (e) {
      const refused = errors[e.message] && e.message!=='server'
      notice.textContent = !pending ? error(e) : e.message==='expired' ? 'El tiempo ha llegado pasada la medianoche y ya no cuenta.'
        : refused ? error(e) : 'Tu ' + dailyTime(pending.ms) + ' está guardado. Se enviará cuando vuelva la conexión.'
      if (refused) { hold(null); request=null }
    } finally {
      busy=false; form.querySelector('button').disabled=false
      if (dialog.open) { draw(board); await refresh() }
    }
  }
  // Al volver la red, el tiempo guardado sale solo.
  const poll = async () => { await refresh(); if (pending && !busy && dialog.open && !document.hidden && !$('dailyStatus').textContent) submit(postResult) }
  form.onsubmit = e => {
    e.preventDefault()
    submit(async()=>{
      const name = $('dailyName')
      name.blur()
      board = await send({action:'name',name:name.value.trim()})
      notice.textContent=''
    })
  }
  const postResult = async()=>{
    const result=await send(pending)
    hold(null)
    notice.textContent='Tiempo registrado · ' + dailyTime(result.ms)
  }
  const quit = $('pause').querySelector('[data-d="menu"]')
  const setup={stage:rules.stage,car:rules.car,dir:rules.direction,wet:Number(rules.wet),traffic:0,assist:1,gearbox:1,bufa:false,lc:false,taz:false,loro:false}
  return {
    setup,
    bind(start) {
      launch.onclick=()=>submit(async()=>{
        if (pending) return postResult()
        notice.textContent='Reservando salida…'
        request ||= crypto.randomUUID()
        running=await send({action:'start',day:rules.day,conditions:rules,request})
        request=null
        board.used=running.slot
        dialog.close(); notice.textContent=''
        await start()
      })
      for (const b of document.querySelectorAll('[data-d="fix"],[data-d="again"]')) b.hidden=true
      quit.textContent='Abandonar intento'
      setInterval(timer,1000); setInterval(poll,15000)
      for (const when of ['focus','online']) window.addEventListener(when,poll)
      draw(board); open()
      if (pending) submit(postResult)
    },
    // Abandonar gasta la salida: hace falta pulsarlo dos veces.
    sure() {
      const again = quit.dataset.sure
      clearTimeout(Number(again))
      if (again) delete quit.dataset.sure
      else quit.dataset.sure = setTimeout(()=>{ delete quit.dataset.sure; quit.textContent='Abandonar intento' },4000)
      quit.textContent = again ? 'Abandonar intento' : 'Pulsa otra vez: gastas la salida'
      return !!again
    },
    begin(game) {
      game.sectors = new Sectors(Math.abs(game.stage.b-game.stage.a))
      $('dailyHud').hidden=false
      $('dailyHud').textContent='SALIDA ' + running.slot + ' DE 3'
    },
    // El resultado se manda al momento; la clasificación espera a que se vea la llegada.
    async end(game,opt,finished,wait=0) {
      if (!running) return
      const {ticket,day}=running
      running=null
      const trace=game.sectors
      const ms=Math.round(game.t*1000)
      if (game.pen) trace.fail('llevas penalización')
      if (game.modeOn || game.spec.id!==rules.car || trace.length!==rules.metres || !Object.keys(setup).every(k=>opt[k]===setup[k])) trace.fail('las condiciones no son las del reto')
      if (trace.times.length!==12) trace.fail('faltan controles por pasar')
      const show = async()=>{
        await new Promise(done=>setTimeout(done,wait))
        $('dailyHud').hidden=true
        open()
        draw(board)
      }
      if (finished && trace.clean) {
        hold({action:'finish',ticket,day,ms,splits:trace.times,conditions:rules,clean:true})
        notice.textContent='Guardando ' + dailyTime(ms) + '…'
        await Promise.all([submit(postResult),show()])
      } else {
        notice.textContent=finished ? 'Vuelta no válida: ' + trace.why + '.' : 'Intento abandonado. La salida cuenta.'
        await Promise.all([send({action:'abandon',ticket,day}).catch(()=>{}),show()])
      }
      await refresh()
    }
  }
}
