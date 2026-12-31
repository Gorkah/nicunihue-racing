// Teclado, mando/volante y táctil
const STOP = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'], DRIVE = [...STOP, 'KeyW', 'KeyA', 'KeyS', 'KeyD']
export class Input {
  constructor() {
    this.k = {}; this.gas = this.brake = this.steer = this.hand = 0; this.on = {}; this.touch = { gas: 0, brake: 0, steer: 0, key: 0, hand: 0, auto: null }; this.pad = {}; this.arrow = 0
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,select')) return; if (STOP.includes(e.code) && !document.body.classList.contains('menu')) e.preventDefault(); if (!e.repeat) { this.k[e.code] = 1; if (DRIVE.includes(e.code)) this.hands(false); this.on.key?.(e.code, e) } }); addEventListener('keyup', (e) => { this.k[e.code] = 0; this.on.up?.(e.code) }); addEventListener('blur', () => (this.k = {}))
  }
  // Con dedos o con teclado/mando: en un portátil o una tableta con teclado manda lo último que se ha tocado
  hands(on) { if (!!this.touch.active === on) return; this.touch.active = on; this.on.hands?.(on) }
  update(dt) {
    const k = this.k, t = this.touch; let g = k.ArrowUp || k.KeyW ? 1 : 0, b = k.ArrowDown || k.KeyS ? 1 : 0, s = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), h = k.Space ? 1 : 0, analog = false
    const P = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.axes.length > 1); if (P) { const x = P.axes[0], v = (i) => P.buttons[i]?.value || 0, dz = Math.abs(x) < 0.07 ? 0 : ((Math.abs(x) - 0.07) / 0.93) * Math.sign(x), act = Math.abs(dz) + v(7) + v(6) > 0.02; if (act) { this.padT = 3; this.hands(false) } if ((this.padT = (this.padT || 0) - dt) > 0) { s = Math.sign(dz) * Math.pow(Math.abs(dz), 1.6); analog = true; g = Math.max(g, v(7)); b = Math.max(b, v(6)); h = Math.max(h, v(0)) } for (const [i, c] of [[5, 'up'], [4, 'down'], [3, 'cam'], [1, 'reset'], [9, 'pause'], [12, 'bufa'], [2, 'back']]) { const d = v(i) > 0.5; if (d && !this.pad[i]) this.on.act?.(c); this.pad[i] = d } this.padObj = P }
    if (t.active) { // el dedo gira con las mismas ayudas que el teclado, pero proporcional. Con gas automático, pisar el freno lo corta
      const r = (!t.key || t.key * this.arrow < 0 ? 10 : 3.2) * dt; this.arrow += Math.max(-r, Math.min(r, t.key - this.arrow)) // un toque corto en la flecha gira poco
      if (t.steer || this.arrow) s = t.steer || this.arrow; h = Math.max(h, t.hand); b = Math.max(b, t.brake)
      if (!t.auto) g = Math.max(g, t.gas); else if (b < 0.05) { g = Math.max(g, t.auto.gas); b = t.auto.brake }
    }
    const to = (a, v, u, d) => a + Math.max(-d * dt, Math.min(u * dt, v - a)); this.gas = analog && g ? g : to(this.gas, g, 5, 9); this.brake = analog && b ? b : to(this.brake, b, 7, 9); this.steer = s; this.hand = h; this.analog = analog
  }
  rumble(a, ms = 80) { this.padObj?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, a * 0.7) }); if (this.touch.active && a > 0.3) navigator.vibrate?.(Math.min(60, ms * a)) }
}

// Con un dedo en el volante, el móvil no manda «click» al segundo dedo: los botones de la carrera responden al levantarlo.
export function tap(el, f) {
  let last = -1e9
  el.onpointerup = e => {
    if (e.pointerType === 'mouse') return
    const r = el.getBoundingClientRect(), m = 12
    if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return
    last = e.timeStamp
    f()
  }
  el.onclick = e => { if (e.timeStamp - last > 700) f() }
}

// Volante: el centro es donde se apoya el pulgar y acompaña al dedo si se pasa del tope, así que al volver gira al instante.
// Pedales: el mismo dedo puede resbalar de uno a otro. Cada mando conserva su propio dedo; al interrumpir un gesto, Safari
// puede soltar la captura sin enviar pointerup (p. ej. al abrir el centro de control).
export const REACH = 60
export function bindTouch(touch, act) {
  const get = id => document.getElementById(id)
  const pads = get('pads'), zone = get('wheel'), rail = get('stick'), knob = rail.firstElementChild, board = get('pedals')
  const pedals = [...board.querySelectorAll('[data-p]')]
  const held = new Map()
  let x0 = 0, home = null
  function steer(x) {
    if (pads.dataset.g === '1') { // flechas
      const side = x < home.left + home.width / 2 ? -1 : 1
      touch.key = side
      rail.dataset.k = side
      return
    }
    let d = x - x0
    if (Math.abs(d) > REACH) { x0 = x - Math.sign(d) * REACH; d = Math.sign(d) * REACH }
    touch.steer = Math.sign(d) * Math.pow(Math.max(0, (Math.abs(d) / REACH - 0.05) / 0.95), 1.25)
    knob.style.transform = `translateX(${d}px)`
    rail.style.transform = `translate(${x0 - home.left - home.width / 2}px,${home.dy}px)`
  }
  function straight() {
    touch.steer = touch.key = 0
    knob.style.transform = rail.style.transform = ''
    rail.classList.remove('on')
    delete rail.dataset.k
  }
  // El pedal que queda bajo el dedo, con margen alrededor. Entre dos, el más cercano; si se va lejos, ninguno
  function under(e) {
    let best = null, near = 34
    for (const el of pedals) {
      const r = el.getBoundingClientRect()
      if (!r.width) continue
      const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom))
      if (d < near) { near = d; best = el }
    }
    return best
  }
  function press() {
    const down = new Set(held.values())
    for (const el of pedals) {
      const on = down.has(el)
      touch[el.dataset.p] = on ? 1 : 0
      el.classList.toggle('on', on)
    }
  }
  function release(id) {
    const el = held.get(id)
    held.delete(id)
    if (el === rail) straight()
    else press()
  }
  function clear() {
    for (const id of [...held.keys()]) release(id)
  }
  zone.onpointerdown = e => {
    if ([...held.values()].includes(rail)) return
    zone.setPointerCapture(e.pointerId)
    held.set(e.pointerId, rail)
    const r = rail.getBoundingClientRect()
    home = { left: r.left, width: r.width, dy: Math.max(-(r.top - 8), Math.min(0, e.clientY - r.top - r.height / 2)) }
    x0 = Math.max(REACH * 0.85, e.clientX)
    rail.classList.add('on')
    pads.classList.remove('tip')
    steer(e.clientX)
  }
  zone.onpointermove = e => { if (held.get(e.pointerId) === rail) steer(e.clientX) }
  board.onpointerdown = e => {
    const el = under(e)
    if (!el) return
    board.setPointerCapture(e.pointerId)
    held.set(e.pointerId, el)
    press()
  }
  board.onpointermove = e => {
    const was = held.get(e.pointerId)
    if (was === undefined || was === rail) return
    const el = under(e)
    if (el !== was) { held.set(e.pointerId, el); press() }
  }
  for (const el of [zone, board]) {
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => { if (held.has(e.pointerId)) release(e.pointerId) }
    // En el iPhone, deslizar desde el borde pasa de página si no se frena aquí
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false })
  }
  for (const el of pads.querySelectorAll('[data-a]')) tap(el, () => act(el.dataset.a))
  window.addEventListener('blur', clear)
  window.addEventListener('pagehide', clear)
  window.addEventListener('orientationchange', clear)
  // Los gestos de dos dedos en la pista son volante + pedal. Los diálogos
  // conservan el desplazamiento y la ampliación manual para leer.
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, e => {
      if (document.body.classList.contains('race') && !document.querySelector('dialog[open]')) e.preventDefault()
    }, { passive: false })
  }
  return clear
}
