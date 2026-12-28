// Conduce el juego en vivo desde la consola (solo desarrollo): const p = await import('/tools/prueba.js'); await p.go('a3', 600, 10)
import { drive } from './autopilot.js'
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), D = () => window.dbg
export async function go(id, s0, sec, { cam = 1, wet = 0, dir = 1, push = 0.8, bufa, cd = 0.1 } = {}) {
  const d = D(); d.opt.dir = dir; d.opt.wet = wet; if (d.G?.spec.id !== id) await d.setCar(id); await d.start(); const G = d.G; await wait(0.3); if (s0) { const p = d.W.road.at(s0, dir * 1.45, {}), g = { n: [0, 1, 0] }; d.W.ground(p.x, p.z, g, 0); G.c.reset(p.x, g.h + 0.03, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); G.prevS = s0 }
  d.setCam?.(cam); G.cd = cd; const ctl = drive(d.W, G.spec, { live: G.c, dir, push }), old = d.input.old || (d.input.old = d.input.update); d.input.update = function () { ctl(); const I = G.c.input; this.gas = I.gas; this.brake = I.brake; this.steer = I.steer; this.hand = 0; this.analog = true }
  if (bufa) { await wait(cd + 0.5); document.getElementById('bufa').click() } let top = 0; const t0 = performance.now(), log = []; while (performance.now() - t0 < sec * 1000) { await wait(0.25); top = Math.max(top, G.c.speed * 3.6); log.push(Math.round(G.c.speed * 3.6)) }
  return { id, top: Math.round(top), kmh: log.filter((_, i) => i % 4 === 3), fps: Math.round(d.fps), q: d.scaleQ, fault: !!G.fault, bufa: +(G.c.bufa || 0).toFixed(2), dmg: +G.c.damage.toFixed(2), s: Math.round(G.prevS), breakAt: Math.round(G.breakAt), state: d.state }
}
export const free = () => { const i = D().input; if (i.old) i.update = i.old }
