import * as T from '../../lib/three.module.js'
import { dailyTime } from './daily.js'
const $ = id => document.getElementById(id)
const randomID = () => 'nr-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join('')
const validID = id => typeof id === 'string' && /^nr-[a-f0-9]{32}$/.test(id)
const validName = n => typeof n === 'string' && /^[\p{L}\p{N} _.-]{2,16}$/u.test(n) && n.trim() === n
const rules = o => [o.stage,o.dir,o.wet,o.hora,o.car].join(',')
export function roomURL(id, opt) {
  const u = new URL(location.pathname, location.origin)
  const map = new URLSearchParams(location.search).get('map')
  if (['uab','horta','tibidabo'].includes(map)) u.searchParams.set('map',map)
  u.searchParams.set('online','1')
  u.hash = new URLSearchParams({ sala:id, pista:rules(opt) })
  return u.href
}
export function readRoom(hash, stages, cars) {
  const q = new URLSearchParams(hash.slice(1)), id = q.get('sala')
  if (id !== 'new' && !validID(id)) return null
  const [a,b,c,d,car] = (q.get('pista') || '').split(',')
  const setup = { stage:+a, dir:+b, wet:+c, hora:+d, car, traffic:0 }
  if (!stages[+a] || !Number.isInteger(+a) || ![1,-1].includes(+b) || ![0,1].includes(+c) || ![0,1].includes(+d) ||
      !cars.some(s => s.id === car) || rules(setup) !== q.get('pista')) return null
  return { id, setup }
}
export function validPose(a) {
  return Array.isArray(a) && a.length === 8 && a.every(x => Number.isFinite(x) && Math.abs(x)<100000) &&
    Math.abs(Math.hypot(...a.slice(3,7))-1)<.01 && a[7]>=0 && a[7]<=1
}

// Copia solo la representación. userData contiene referencias a ruedas y texturas GPU.
function ghost(source, name, height) {
  function mesh(o) {
    const target = o.isMesh ? new T.Mesh(o.geometry,o.material) : new T.Group()
    target.position.copy(o.position)
    target.quaternion.copy(o.quaternion)
    target.scale.copy(o.scale)
    target.visible = o.visible
    for (const child of o.children) if (child.visible && (child.isMesh || child.children.length)) target.add(mesh(child))
    return target
  }
  const car = mesh(source)
  car.name = 'online-rival'
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#101519de'
  ctx.fillRect(0,0,512,96)
  ctx.fillStyle = '#ffcb36'
  ctx.font = 'bold 52px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(name,256,66,478)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const tag = new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
  tag.position.y = height+.56
  tag.scale.set(2.4,.45,1)
  car.add(tag)
  car.visible = false
  return {car, dispose(){car.removeFromParent(); map.dispose(); tag.material.dispose()}}
}

// Solo el anfitrión retransmite los estados. Cada conexión tiene un único piloto.
export function lobby(room, scene, game, start, unlock, notify) {
  const host = room.id === 'new', me = randomID(), key = rules(room.setup)
  const players = new Map(), links = new Map(), dialog = $('lobby')
  let peer, server, deadline, started = false, offset = 0, last = -Infinity, closed = false
  let origin = 0, finished = false
  const status = s => $('network').textContent = s
  const send = (c,m) => { if (c?.open && c.dataChannel?.bufferedAmount < 65536) c.send(m) }
  const relay = m => { for (const c of links.values()) send(c,m) }
  const roster = () => [...players].map(([id,p])=>[id,p.name])
  function drawLobby() {
    $('gridList').replaceChildren(...roster().map(([id,n])=>{
      const li = document.createElement('li')
      li.textContent = n + (id === me ? ' · Tú' : '')
      return li
    }))
    $('launchRoom').hidden = !host || players.size < 2 || started
    if (!started) status(host ? players.size + '/10 pilotos · Comparte el enlace' : 'Esperando la salida del anfitrión…')
  }
  function remove(id) {
    const p = players.get(id)
    p?.dispose?.()
    players.delete(id)
    links.delete(id)
  }
  function stop(message) {
    if (closed) return
    closed = true
    clearTimeout(deadline)
    peer?.destroy()
    for (const id of players.keys()) remove(id)
    if (started) {
      notify(message)
      $('positions').textContent = $('results').textContent = message
    } else {
      status(message)
      $('launchRoom').hidden = $('shareRoom').hidden = true
      $('roomForm').hidden = false
      $('connectRoom').disabled = false
      $('connectRoom').textContent = 'Reintentar'
      $('roomForm').onsubmit = e => { e.preventDefault(); location.reload() }
    }
  }
  function go(delay) {
    if (started || closed) return
    started = true
    origin = performance.now() + delay
    dialog.close()
    $('positions').hidden = false
    start()
    // Comparte geometrías y materiales del coche elegido. Nunca clona la física.
    for (const [id,p] of players) if (id !== me) {
      Object.assign(p,ghost(game.m.root,p.name,game.spec.dim[1]))
      scene.add(p.car)
    }
  }
  function receive(id, a, end) {
    const p = players.get(id)
    if (!started || !p || p.time || !validPose(a)) return
    p.a = a
    p.seen = performance.now()
    if (end && !game.free && elapsed()>0 && a[7]>.99 && typeof end.penalty === 'number' && Number.isFinite(end.penalty)) {
      p.time = Math.round((elapsed()+Math.min(3600,Math.max(0,end.penalty)))*1000)
    }
  }
  function accept(c) {
    if (!host || !validID(c.peer) || links.has(c.peer)) return c.close()
    const timeout = setTimeout(()=>c.close(),15000)
    c.on('data', m=>{
      if (!m || closed) return
      if (links.get(c.peer) !== c) {
        if (m.type !== 'join' || !validName(m.name) || m.key !== key || started || players.size >= 10 ||
            roster().some(([,n])=>n.toLowerCase()===m.name.toLowerCase()) || players.has(c.peer)) {
          send(c,{type:'reject'})
          return
        }
        clearTimeout(timeout)
        players.set(c.peer,{name:m.name})
        links.set(c.peer,c)
        drawLobby()
        relay({type:'grid',list:roster()})
      } else if (m.type === 'ping') send(c,{type:'pong',t:m.t,now:performance.now()})
      else if (m.type === 'pose') receive(c.peer,m.a,m.end)
    })
    c.on('close',()=>{
      clearTimeout(timeout)
      if (links.get(c.peer) !== c) return
      if (started && players.get(c.peer)?.time) {
        links.delete(c.peer)
        return
      }
      remove(c.peer)
      if (!started) { drawLobby(); relay({type:'grid',list:roster()}) }
      else relay({type:'left',id:c.peer})
    })
    c.on('error',()=>c.close())
  }
  function join() {
    server = peer.connect(room.id,{serialization:'json',reliable:true})
    const lost = () => stop('Sala cerrada o sin conexión. Vuelve al garaje para salir.')
    server.on('close',lost)
    server.on('error',lost)
    server.on('open',()=>send(server,{type:'join',name:$('nickname').value.trim(),key}))
    let best = Infinity
    server.on('data',m=>{
      if (!m || closed) return
      if (m.type === 'reject') return stop('Sala llena, iniciada o nombre repetido.')
      if (m.type === 'grid' && !started && Array.isArray(m.list) && m.list.length<=10 &&
          m.list.every(r=>Array.isArray(r)&&validID(r[0])&&validName(r[1])) && m.list.some(r=>r[0]===me)) {
        clearTimeout(deadline)
        players.clear()
        for (const [id,name] of m.list) players.set(id,{name})
        drawLobby()
        send(server,{type:'ping',t:performance.now()})
      }
      if (m.type === 'pong' && Number.isFinite(m.now)) {
        const rtt = performance.now()-m.t
        if (rtt>=0 && rtt<best) { best=rtt; offset=m.now-m.t-rtt/2 }
      }
      if (m.type === 'start' && players.size>=2 && Number.isFinite(m.at))
        go(best===Infinity ? 4200 : Math.max(0,Math.min(4500,m.at-offset-performance.now())))
      if (m.type === 'left' && m.id !== me) remove(m.id)
      if (m.type === 'frame' && started && Array.isArray(m.rows)) for (const row of m.rows.slice(0,10)) {
        if (!Array.isArray(row)) continue
        const [id,a,time] = row
        if (id!==me) receive(id,a)
        if (players.has(id) && Number.isSafeInteger(time) && time>0 && time<86400000) players.get(id).time=time
      }
    })
  }
  document.documentElement.classList.add('online')
  $('roomTitle').textContent = host ? 'Crear sala' : 'Unirte a la sala'
  $('routeInfo').textContent = [game.spec.short,$('stage').selectedOptions[0].text,$('dir').selectedOptions[0].text,$('wet').selectedOptions[0].text,$('hora').selectedOptions[0].text].join(' · ')
  $('connectRoom').textContent = host ? 'Crear sala' : 'Entrar'
  if (host) for (const b of document.querySelectorAll('[data-d="menu"]')) b.textContent = 'Cerrar sala y salir'
  $('leaveRoom').onclick = () => location.replace(location.pathname + (new URLSearchParams(location.search).has('map') ? '?map='+encodeURIComponent(new URLSearchParams(location.search).get('map')) : ''))
  dialog.oncancel = e=>{ e.preventDefault(); $('leaveRoom').click() }
  dialog.showModal()
  $('copyRoom').onclick = async()=>{
    try { await navigator.clipboard.writeText($('invite').value); status('Enlace copiado') }
    catch { $('invite').select(); status('Copia el enlace seleccionado') }
  }
  $('launchRoom').onclick = ()=>{
    if (!host || players.size<2 || started) return
    relay({type:'start',at:performance.now()+4200})
    go(4200)
  }
  $('roomForm').onsubmit = async e=>{
    e.preventDefault()
    const name = $('nickname').value.trim()
    if (!validName(name)) return status('Usa entre 2 y 16 letras o números.')
    unlock()
    $('connectRoom').disabled = true
    status('Conectando…')
    deadline = setTimeout(()=>stop('No se pudo conectar. Comprueba el enlace o prueba otra red.'),24000)
    try {
      await import('../../lib/peerjs-1.5.5.min.js')
      if (closed) return
      peer = new window.Peer(me,{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}})
      peer.on('connection',accept)
      peer.on('error',err=>{ if (!started && (!host || !players.size)) stop('No se pudo abrir la sala. Comprueba la red y el enlace.'); console.warn(err.type) })
      peer.on('open',()=>{
        $('roomForm').hidden = true
        if (!host) return join()
        clearTimeout(deadline)
        players.set(me,{name})
        $('invite').value = roomURL(me,room.setup)
        $('shareRoom').hidden = false
        drawLobby()
      })
    } catch { stop('Este navegador no pudo iniciar WebRTC.') }
  }
  const elapsed = () => (performance.now()-origin)/1000
  const q = new T.Quaternion(), pos = new T.Vector3()
  function update(dt, end=false) {
    if (!started || closed) return
    const now = performance.now(), root = game.m.root
    for (const p of players.values()) if (p.car && p.a) {
      pos.fromArray(p.a)
      const far = pos.distanceTo(root.position)
      p.car.visible = far>2.7 && far<220 && now-p.seen<1500 && !p.time
      if (!p.car.visible) continue
      const k = pos.distanceTo(p.car.position)>10 ? 1 : 1-Math.exp(-18*dt)
      p.car.position.lerp(pos,k)
      p.car.quaternion.slerp(q.fromArray(p.a,3).normalize(),k)
    }
    if (!end && now-last<65) return
    last=now
    const {a,b} = game.stage, progress = Math.max(0,Math.min(1,(game.prevS-a)/(b-a)))
    const pose = [...root.position.toArray(),...root.quaternion.toArray(),finished ? 1 : progress]
    const penalty = finished ? {penalty:game.pen} : null
    receive(me,pose,host && penalty)
    if (host) relay({type:'frame',rows:[...players].map(([id,p])=>[id,p.a,p.time])})
    else if (!finished || !players.get(me)?.time) send(server,{type:'pose',a:pose,end:penalty})
    const sorted = [...players.values()].sort((a,b)=>(a.time||Infinity)-(b.time||Infinity) || (b.a?.[7]||0)-(a.a?.[7]||0) || a.name.localeCompare(b.name,'es'))
    const rows = sorted.map((p,i)=> (game.free?'':(i+1)+'  ')+p.name+(p===players.get(me)?' •':'')+'  '+(p.time?dailyTime(p.time):game.free?'':Math.round(100*(p.a?.[7]||0))+'%'))
    $('positions').textContent = rows.join('\n')
    if (finished) $('results').textContent = rows.join('\n')
  }
  addEventListener('pagehide',()=>peer?.destroy(),{once:true})
  addEventListener('pageshow',e=>{ if (e.persisted) location.reload() })
  return {elapsed,update,finish(){ finished=true; $('results').hidden=false; update(0,true) }}
}
