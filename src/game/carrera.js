// Carrera contra tres rivales en la misma página: se puede pausar, repetir y cambiar de circuito sin recargar
import { grid, botStep, collisions, ghost } from './rivals.js?v=5'
import { Blanco, Energia, PODERES, corre, decide } from './poderes.js'
import { ordena, pinta } from './puestos.js'
import { GARAJE } from '../cars/garaje.js'
import { GENTE } from './personajes.js'
const $ = (id) => document.getElementById(id)
export const NIVELES = [['Fácil', 0.8], ['Normal', 0.94], ['Difícil', 1.06]]
// los tres colores más distintos del coche del jugador
const COLORES = ['#c4161c', '#eceeef', '#1f8a4c', '#2a62c9', '#e06a10', '#17191c']
function colores(mio) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), a = rgb(mio), d = (c) => { const b = rgb(c); return Math.hypot(...a.map((v, i) => v - b[i])) }
  return [...COLORES].sort((x, y) => d(y) - d(x)).slice(0, 3)
}
const CUENTA = 4.2
export class Carrera {
  // cien: segundos de 0 a 100 del coche elegido; los rivales corren lo mismo, lleven el coche que lleven
  // gente: [{ id, m, spec }] quién corre y con qué coche (sin `m`, con uno como el tuyo); ritmo: retoques por piloto; dice(id, qué): habla
  // poder: el superpoder de este coche, o nada; spm: las patrullas, si corren también
  constructor(scene, G, W, hud, { nivel, wet, dir, cien, poder, spm, gente, ritmo = {}, dice }) {
    Object.assign(this, { solo: true, dice, scene, G, W, hud, wet, dir, poder, spm, nivel, t: -CUENTA, tick: 0 })
    this.contacts = collisions(W, G.spec); this.me = { name: 'Tú', me: true, c: G.c }
    const skill = NIVELES[nivel][1], tinte = colores(GARAJE[G.spec.id][1])
    this.bots = gente.map(({ id, m, spec = G.spec }, i) => {
      const q = GENTE[id], name = q.n, propio = m && m !== G.m, w = ritmo[id] || {}, su = poder && (m ? PODERES[spec.id] : poder), p = grid(W.way, G.stage, i + 1), b = { id, name, spec, model: m || G.m, dim: spec.dim, color: q.color, bot: true, dir, v: 0, drift: 0, skill, pace: (36 + 4 * i) * (w.pace || 1), acc: (27.8 / cien) * (0.8 + 0.09 * i) * (w.acc || 1) * Math.min(1, skill + 0.06), side: Math.sign(p.u), c: new Blanco(spec), poder: su, w: false, ...p }
      if (su) Object.assign(b, { en: new Energia(su.dur, 0.15 + 0.22 * i), calma: [6, 3.2, 1.4][nivel], morro: su.t === 'caballito' })
      Object.assign(b, ghost(b.model.root, name, spec.dim[1], { model: b.model, color: q.pintura || (m ? [m.paint].flat()[0].color : tinte[i]) })); scene.add(b.car); b.car.userData.dim = spec.dim; return b
    })
    // el jugador sale el último, con los tres delante
    const { s, u } = grid(W.way, G.stage, 0), q = W.way.at(s, u, {}), g = { n: [0, 1, 0] }; W.ground(q.x, q.z, g, 0, q.y + 0.6)
    G.c.reset(q.x, g.h, q.z, Math.atan2(-q.tx * dir, -q.tz * dir), g.n); G.prevS = s; G.m.root.position.set(q.x, g.h, q.z); this.update(0); spm?.corren([this.me, ...this.bots])
  }
  elapsed() { return this.t }
  get host() { return true }
  get others() { return this.bots }
  rows(bots = this.bots) {
    const { a, b } = this.G.stage; Object.assign(this.me, { prog: this.me.time ? 1 : Math.max(0, Math.min(1, (this.G.prevS - a) / (b - a))) })
    this.me.f = !!this.spm?.tras(this.me)
    return ordena([this.me, ...bots.map((q) => ({ id: q.id, name: q.name, color: q.color, time: q.time, prog: (q.s - a) / (b - a), w: q.w, f: !q.time && !!this.spm?.tras(q) }))])
  }
  // cada rival carga su poder y lo usa cuando le conviene; al último se le carga antes, igual que a ti
  poderes(b, dt) {
    if (!b.en) return; const d = this.dir, l = [{ s: this.G.prevS, time: this.me.time }, ...this.bots.filter((q) => q !== b)].filter((q) => !q.time).map((q) => (q.s - b.s) * d), p = (this.spm?.units || []).filter((u) => u.state === 'chase' && u.b === b).map((u) => -Math.hypot(u.c.p[0] - b.c.p[0], u.c.p[2] - b.c.p[2])), todos = [...l, ...p]
    b.en.step(dt, (0.75 + 0.15 * this.nivel) * this.ritmo(b)); decide(b, dt, { recto: b.recto, detras: Math.min(99, ...todos.filter((x) => x < 0).map((x) => -x)), cerca: Math.min(99, ...todos.map(Math.abs)) })
    b.w = b.en.on > 0 && !b.ko; b.turbo = b.w && corre(b.poder)
  }
  ritmo(q) { const n = this.hud.rows?.findIndex((r) => (q.me ? r.me : r.name === q.name)); return 1 + 0.2 * Math.max(0, n ?? 0) }
  // se habla al adelantar, al que adelantas y al tocarse
  comenta(b, yo, i) {
    const antes = b.delante; b.delante = i < yo; if (b.toque > 1.1) { this.dice?.(b.id, 'choque') } else if (antes !== undefined && antes !== b.delante && !b.time && !this.me.time && this.t > 5 && Math.abs(b.s - this.G.prevS) < 45) this.dice?.(b.id, b.delante ? 'adelanta' : 'pasado')
    b.toque = 0
  }
  update(dt) {
    if (this.closed) return
    this.t += dt; const { G, W, contacts, hud } = this, root = G.m.root, way = W.way, q = way.at(G.prevS), go = this.t > 0
    const human = { s: G.prevS, u: (root.position.z - q.z) * q.tx - (root.position.x - q.x) * q.tz, v: G.c.speed, time: this.me.time }
    const parados = (this.spm?.units || []).filter((u) => u.pr.R === way && u.state !== 'off' && u.state !== 'chase').map((u) => ({ s: u.pr.s, u: u.pr.u, estorbo: true })), todos = [human, ...this.bots, ...parados]
    contacts.clear(); hud.rivals = []
    for (const b of this.bots) {
      if (b.time) { b.car.visible = b.w = false; continue }
      if (go) { const [f, l] = b.c.golpe(); if (f || l) { b.v = Math.max(0, b.v + Math.max(-7, Math.min(5, f * 1.4))); b.drift = Math.max(-9, Math.min(9, b.drift + l * 1.6 * b.dir)) } this.poderes(b, dt) }
      const p = botStep(b, way, G.stage, go ? dt : 0, this.wet, todos), car = b.car
      if (dt > 0 && b.a) { b.vx = (p[0] - b.a[0]) / dt; b.vz = (p[2] - b.a[2]) / dt } b.a = p
      if (p[7] >= 1) { b.time = this.t; continue } b.c.pon(p[0], p[1], p[2], [p[3], p[4], p[5], p[6]], dt > 0 ? b.vx : 0, dt > 0 ? b.vz : 0)
      car.position.fromArray(p); car.quaternion.fromArray(p, 3).normalize(); const far = car.position.distanceTo(root.position); car.visible = far < 300; b.tag.visible = far > 11 && far < 130; const k = Math.max(0.75, Math.min(2.6, far / 24)); b.tag.scale.set(2.4 * k, 0.45 * k, 1)
      hud.rivals.push({ x: p[0], z: p[2], color: b.color, bot: true }); if (go && far < 10 && !this.me.time && !G.c.loroOn) contacts.add(b)
    }
    if ((this.tick -= dt) > 0 && dt) return
    this.tick = 0.15; hud.rows = this.rows(); { const yo = hud.rows.findIndex((r) => r.me); for (const b of this.bots) this.comenta(b, yo, hud.rows.findIndex((r) => r.id === b.id)) } pinta($('positions'), hud.rows, Math.abs(G.stage.b - G.stage.a))
  }
  // El jugador ha llegado: los que siguen en pista se adelantan hasta la meta para dar ya la clasificación entera
  finish(time) {
    this.me.time = time; const { G, W } = this, way = W.way, rest = this.bots.map((b) => ({ ...b, dice: null, turbo: false, ko: 0, lento: 0 })); let t = this.t
    for (let i = 0; i < 24000 && rest.some((b) => !b.time); i++) { t += 1 / 30; for (const b of rest) if (!b.time && botStep(b, way, G.stage, 1 / 30, this.wet, rest)[7] >= 1) b.time = t }
    const rows = this.rows(rest); this.hud.rows = rows; pinta($('results'), rows, 0); return { rows, pos: rows.findIndex((r) => r.me) + 1 }
  }
  dispose() { if (this.closed) return; this.closed = true; this.contacts.dispose(); this.spm?.corren(null); this.hud.rivals = []; this.hud.rows = null; for (const b of this.bots) b.dispose() }
}
