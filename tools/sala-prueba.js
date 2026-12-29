// Piloto automático para probar salas en dos pestañas de localhost: late aunque la pestaña esté oculta
import { drive } from './autopilot.js'
export function arranca(o = {}) {
  const d = window.dbg, inp = { gas: 0, brake: 0, steer: 0, hand: 0, analog: true }, log = (window.reg = []), dib = d.post.render; for (const k of Object.keys(inp)) Object.defineProperty(d.input, k, { configurable: true, get: () => inp[k], set() {} })
  window.requestAnimationFrame = () => 0 // solo late este bucle, a tiempo real
  d.post.render = () => {}; let ctl = null, prev = performance.now(), msg = '', est = '', cuenta = 0; const ch = new MessageChannel(), m = document.getElementById('msg')
  const t = () => d.online.elapsed().toFixed(1)
  ch.port1.onmessage = () => {
    const n = performance.now(), dt = (n - prev) / 1000; if (dt < 0.016) return ch.port2.postMessage(0); prev = n
    if (d.state === 'race' || d.state === 'count') { ctl ||= drive(d.W, d.G.spec, { live: d.G.c, dir: d.opt.dir, push: o.push || 0.8 }); ctl(); const c = d.G.c.input; Object.assign(inp, { gas: c.gas, brake: c.brake, steer: c.steer }) ; if (o.usa && d.G.pod?.en.k >= 1) d.act('bufa') }
    d.paso(Math.min(dt, 0.05)); cuenta++
    if (m.textContent !== msg) { msg = m.textContent; if (msg) log.push(t() + ' ' + msg) }
    const e = d.spm ? d.spm.units.map((u) => u.state + ':' + (u.state === 'chase' ? u.b?.name : '')).join(' ') : ''; if (e !== est) { est = e; log.push(t() + ' [' + e + ']') }
    if (!window.para) ch.port2.postMessage(0)
  }
  ch.port2.postMessage(0); window.dibuja = (s) => { d.post.render = s ? dib : () => {} }; window.cuadros = () => cuenta
}
