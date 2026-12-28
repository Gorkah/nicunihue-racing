// El enlace del piloto solo viaja en el fragmento, nunca como parámetro de la página.
const endpoint = 'https://mbfeynzhkdsrwoqoifam.supabase.co/functions/v1/nicunihue-daily'
const $ = id => document.getElementById(id)
const storage = 'nicunihue.pilot.v1'
const errors = {
  invitation: 'Abre tu enlace personal para acceder al grupo.',
  taken: 'Ese nombre ya lo tiene otro piloto. Prueba otro.',
  name: 'Usa entre 2 y 20 letras o números, sin emojis.',
  limit: 'Ya has usado las tres salidas de hoy.',
  expired: 'El reto ha cambiado. Vuelve a abrirlo para ver el de hoy.',
  closed: 'Esta salida ya está cerrada.',
  conditions: 'El coche o el tramo han cambiado. Recarga el reto.',
  invalid: 'Vuelta no válida. El tiempo no se ha registrado.',
  server: 'Sin conexión con la clasificación. Vuelve a intentarlo.'
}
export const dailyTime = ms => {
  const pad = (n,k=2) => String(n).padStart(k,'0')
  return pad(Math.floor(ms/60000)) + ':' + pad(Math.floor(ms/1000)%60) + '.' + pad(ms%1000,3)
}
export class Sectors {
  constructor(length) { this.length = length; this.times = []; this.previous = 0; this.clean = true }
  pass(m, off, seconds) {
    if (!Number.isFinite(m+off+seconds) || off > 16 || Math.abs(m-this.previous)>24) this.clean = false
    this.previous = m
    const next = (this.times.length+1)*this.length/12
    if (m >= next && this.times.length < 12) {
      if (off > 11 || m-next > 15) this.clean = false
      this.times.push(Math.round(seconds*1000))
    }
  }
}

export async function dailyMode(stages, cars) {
  const url = new URL(location.href)
  const incoming = new URLSearchParams(url.hash.slice(1)).get('piloto')
  if (!incoming && !url.searchParams.has('daily')) return null
  let token = incoming
  try { token ||= localStorage.getItem(storage) } catch {}
  if (incoming) {
    url.hash = ''; url.searchParams.set('daily','1')
    history.replaceState(null,'',url)
  }
  async function send(data) {
    if (!/^[a-f0-9]{64}$/.test(token || '')) throw new Error('invitation')
    const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pilot':token},
      body:JSON.stringify(data),signal:AbortSignal.timeout(12000),cache:'no-store',credentials:'omit'})
    const result = await response.json()
    if (result.error || !response.ok) throw new Error(result.error || 'server')
    return result
  }
  const dialog = $('daily'), notice = $('dailyNotice'), launch = $('dailyStart'), form = $('dailyForm')
  dialog.oncancel=e=>e.preventDefault()
  const error = e => errors[e.message] || errors.server
  let board
  try {
    board = await send({action:'board'})
    try { localStorage.setItem(storage,token) } catch {}
  } catch(e) {
    $('load').hidden = true
    $('dailyContent').hidden = true
    notice.textContent = error(e)
    $('dailyRetry').hidden = e.message === 'invitation'
    $('dailyRetry').onclick = () => location.reload()
    dialog.showModal()
    return {blocked:true}
  }
  const rules = board.conditions
  const car = id => cars.find(c=>c.id === id)?.name || id
  const stamp = day => day.slice(8) + '/' + day.slice(5,7)
  const direction = rules.stage>=4 ? (rules.direction===1?'Horario':'Antihorario') : (rules.direction===1?'A Sant Cugat':'A Barcelona')
  $('dailyStage').textContent = stages[rules.stage][0]
  $('dailyCourse').textContent = (rules.metres/1000).toFixed(2).replace('.',',') + ' km · ' + direction + ' · ' + (rules.wet?'Mojado':'Seco')
  $('dailyCar').textContent = car(rules.car)
  $('dailyDate').textContent = stamp(rules.day)
  let running, busy = false, deadline, request, pending, refreshing = false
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
    if (data.conditions.day !== rules.day) { location.reload(); return }
    board = data
    deadline = performance.now() + Date.parse(data.until) - Date.parse(data.now)
    timer()
    form.hidden = !!data.name
    $('dailyPace').hidden = !data.name
    $('dailyPilot').textContent = data.name || ''
    $('dailyAttempts').textContent = (3-data.used) + ' de 3 salidas disponibles'
    const list = $('dailyTimes')
    list.replaceChildren()
    const pos = data.scores.findIndex(q=>q.mine)
    $('dailyPosition').textContent = pos<0 ? '' : (pos+1) + 'º de ' + data.scores.length
    data.scores.forEach((q,i)=>row(list,[i+1,q.name,dailyTime(q.ms),i?'+'+((q.ms-data.scores[0].ms)/1000).toFixed(3):'Líder'],q.mine?'mine':''))
    $('dailyEmpty').hidden=!!data.scores.length
    $('dailyHistory').hidden=!data.history.length
    const historyList = $('dailyWinners')
    historyList.replaceChildren()
    for(const h of data.history) row(historyList,[stamp(h.day),h.name,stages[h.stage][0],dailyTime(h.ms)])
    launch.hidden = !data.name
    launch.disabled = busy || (data.used>=3 && !pending && !request)
    launch.textContent = pending ? 'Reenviar tiempo' : request ? 'Reintentar conexión' : data.used>=3 ? 'Sin salidas disponibles' : 'Competir · intento ' + (data.used+1) + ' de 3'
  }
  async function refresh() {
    if (busy || refreshing || !dialog.open || document.hidden) return
    refreshing=true
    try {
      const data=await send({action:'board'})
      if (!busy && dialog.open) draw(data)
      $('dailyStatus').textContent=''
    } catch { $('dailyStatus').textContent='Sin conexión · reintentando…' }
    finally { refreshing=false }
  }
  async function submit(action) {
    if (busy) return
    busy=true; launch.disabled=true; form.querySelector('button').disabled=true
    try { await action() }
    catch (e) {
      notice.textContent=error(e)
      if (errors[e.message] && e.message!=='server') { pending=null; request=null }
    } finally {
      busy=false; form.querySelector('button').disabled=false
      if (dialog.open) { draw(board); await refresh() }
    }
  }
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
    pending=null
    notice.textContent='Tiempo registrado · ' + dailyTime(result.ms)
  }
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
      $('pause').querySelector('[data-d="menu"]').textContent='Abandonar intento'
      setInterval(timer,1000); setInterval(refresh,15000)
      window.addEventListener('focus',refresh)
      draw(board); dialog.showModal()
    },
    begin(game) {
      game.sectors = new Sectors(Math.abs(game.stage.b-game.stage.a))
      $('dailyHud').hidden=false
      $('dailyHud').textContent='RETO · ' + running.slot + ' / 3'
    },
    async end(game,opt,finished) {
      if (!running) return
      const {ticket,day}=running
      running=null
      $('dailyHud').hidden=true
      const trace=game.sectors
      const ms=Math.round(game.t*1000)
      const valid=finished && trace.clean && trace.times.length===12 && !game.pen && !game.modeOn &&
        game.spec.id===rules.car && trace.length===rules.metres && Object.keys(setup).every(k=>opt[k]===setup[k])
      dialog.showModal()
      if (valid) {
        pending={action:'finish',ticket,day,ms,splits:trace.times,conditions:rules,clean:true}
        notice.textContent='Guardando ' + dailyTime(ms) + '…'
        await submit(postResult)
      } else {
        notice.textContent=finished ? errors.invalid : 'Intento abandonado. La salida cuenta.'
        draw(board)
        await send({action:'abandon',ticket,day}).catch(()=>{})
        await refresh()
      }
    }
  }
}
