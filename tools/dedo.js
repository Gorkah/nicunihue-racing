// Un dedo de mentira sobre la pantalla (solo desarrollo): juega un tramo entero dentro del juego real, con sus toques, su tráfico y su patrulla.
// const { dedo } = await import('/tools/dedo.js'); await dedo({ stage: 4, dir: 1, mando: 0, id: 'i30n' })
import { REACH } from '../src/game/input.js?v=dedo2'
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), $ = (i) => document.getElementById(i)
const touch = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y }))
let turno = 0
// tramos seguidos y sin dibujar, para que vaya rápido; al llamarlo otra vez se corta lo anterior
export function juega(list) {
  const D = window.dbg, me = ++turno, out = { fin: false, l: [], err: [] }, p = D.post, r = D.renderer, old = (juega.old ||= [p.render, r.render]); p.render = r.render = () => {}
  ;(async () => { for (const a of list) { if (me !== turno) return; const q = await dedo(a); if (q.atasco) { out.l.push(q); out.fin = true } if (me !== turno) return; out.l.push(q) } })().catch((e) => out.err.push(e.stack)).finally(() => { if (me === turno) { [p.render, r.render] = old; out.fin = true } }); return out
}
export async function dedo({ stage, dir = 1, mando = 0, giro = 0, id, max = 700, traf = 1, evita = 1, lag = 9, seed = 1, assist = 1, espera = 0, ya = 0 } = {}) {
  const D = window.dbg, mine = turno, keep = { ...D.opt }, o = D.opt; if (ya) ({ stage, dir, mando, giro } = o) // la salida ya está dada (reto del día)
  else { Object.assign(o, { stage, dir, mando, giro, traffic: traf, assist, gearbox: 1, wet: 0 }); if (id) await D.setCar(id) } D.input.hands(true)
  // la captura del puntero necesita un dedo real: aquí sobra
  for (const e of [$('wheel'), $('pedals')]) e.setPointerCapture = () => {}
  if (!ya) await D.start(); const W = D.W, R = W.way, G = D.G, c = G.c, pr = {}, y = innerHeight - 60, X = 120, wheel = $('wheel'), board = $('pedals'); let q = seed * 7919, want = 0, x = 0, n = 0, on = 0, down = null; const seen = [], r = { hits: 0, rec: 0, still: 0, min: 1e9, auto: 0 }
  const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647) * 2 - 1, press = (k) => { if (k === down) return; if (down) touch(board, 'pointerup', 0, 0, 12); down = k; if (k) { const b = $('pedals').querySelector(`[data-p=${k}]`).getBoundingClientRect(); touch(board, 'pointerdown', b.left + b.width / 2, b.top + b.height / 2, 12) } }
  touch(wheel, 'pointerdown', X, y, 11); on = 1; const cap = max * 60; let pen = 0
  while (mine === turno && n < cap && (D.state === 'race' || D.state === 'count')) {
    D.run(0.5, () => {
      if (D.state !== 'race') return D.state === 'count'; n++; R.project(c.p[0], c.p[2], pr, -1, c.p[1]); const v = Math.max(3, c.speed); seen.push([pr.s, v, c.p[0], c.p[2], [...c.R], c.input.lead || 0]); if (seen.length > lag) seen.shift(); const e = seen[0]
      if (n % 5 === 0) { const la = 5 + e[1] * 0.55, lat = evita && W.traffic ? W.traffic.dodge(R, pr.s, dir, dir * 1.4, v) : dir * 1.4, t = R.at(R.open === false ? (((e[0] + dir * la) % R.L) + R.L) % R.L : clamp(e[0] + dir * la, 2, R.L - 4), lat + rnd() * 0.25, {}), dx = t.x - e[2], dz = t.z - e[3], a = Math.atan2(e[4][0] * dx + e[4][6] * dz, -(e[4][2] * dx + e[4][8] * dz)), wb = G.spec.wheelbase, need = Math.atan((2 * wb * Math.sin(a)) / la) * (1 + e[1] * e[1] * 0.0011), lim = Math.min(G.spec.lockAngle, Math.atan((wb * 9.81 * 1.02) / Math.max(e[1] * e[1], 9)) + 0.118); want = clamp((need - e[5]) / lim, -1, 1) }
      x += clamp(want - x, -0.12, 0.12); const px = Math.sign(x) * (Math.abs(x) < 0.01 ? 0 : 0.05 + 0.95 * Math.pow(Math.abs(x), 0.8)) * REACH; if (giro) { const s = Math.abs(want) < 0.2 ? 0 : Math.sign(want), b = $('stick').getBoundingClientRect(); if (s !== on - 5) { if (on !== 5) touch(wheel, 'pointerup', 0, 0, 11); if (s) touch(wheel, 'pointerdown', b.left + b.width * (s > 0 ? 0.75 : 0.25), y, 11); on = s + 5 } } else touch(wheel, 'pointermove', X + px, y, 11)
      if (mando === 2) press(v > 24 ? 'brake' : 'gas'); if (D.input.touch.auto) r.auto++
      if (G.pen > pen) { pen = G.pen; r.rec++ } r.hits += c.impacts?.length ? 0 : 0; r.still += Math.abs(c.speed) < 0.6 ? 1 / 60 : 0; r.now = Math.abs(c.speed) < 0.6 ? (r.now || 0) + 1 / 60 : 0; if (espera && r.now > espera) { r.atasco = true; return false }
      return true
    }); if (r.atasco) { turno++; [D.post.render, D.renderer.render] = juega.old; return { atasco: Math.round(pr.s), u: +pr.u.toFixed(1), t: G.t, cap: G.cap, want, x, gas: c.input.gas, brake: c.input.brake, gear: c.gear } } await new Promise((f) => setTimeout(f, 0))
  }
  const res = { stage, dir, mando, id: G.spec.id, state: D.state, t: +G.t.toFixed(1), pen: G.pen, rec: r.rec, dano: Math.round(c.damage * 100), parado: +r.still.toFixed(1), s: Math.round(pr.s), auto: r.auto > 0, kills: D.spm?.kills || 0 }; press(null); touch(wheel, 'pointerup', 0, 0, 11); if (!ya) { D.toMenu(); Object.assign(o, keep) } return res
}
