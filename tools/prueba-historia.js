// Juega los capítulos de la historia en la página abierta, con los pilotos de pruebas a los mandos (solo desarrollo)
import { recorre } from './prueba-misiones.js'
import { sigue } from './prueba-segueix.js'
import { drive } from './autopilot.js'
import { CAPITULOS } from '../src/game/historia.js'
const D = () => window.dbg
export async function juega(i, { s = 240, push, cine = true, cada, coche } = {}) {
  const d = D(), c = CAPITULOS[i], I = d.input; I.viejo ||= I.update; I.update = () => {}; if (coche && d.G.spec.id !== coche) await d.setCar(coche)
  if (d.opt.modo !== 'historia') document.querySelector('[data-modo=historia]').click(); d.menu.capitulo(i); await d.start(cine); const dichos = [], ob = new MutationObserver(() => { const e = document.getElementById('dice'); if (!e.hidden) { const t = e.textContent; if (dichos.at(-1) !== t) dichos.push(t) } }); ob.observe(document.getElementById('dice'), { childList: true, subtree: true })
  const G = d.G, out = { id: c.id, cine: !!G.cine, frases: [] }; let t = 0, ctl = null, fase = 0
  d.run(60, () => { t += 1 / 60; const q = document.getElementById('cineT').textContent; if (q && out.frases.at(-1) !== q) out.frases.push(q); return d.state !== 'race' }); out.espera = +t.toFixed(1); t = 0
  if (c.m && !c.m.sigue) ctl = recorre(d.W, G.spec, c.m, 0, { push: push ?? 0.6, vivo: d })
  else if (c.duelo) { const f = drive(d.W, G.spec, { live: G.c, push: push ?? 0.9 }); ctl = () => { f(); for (const e of ['gas', 'brake', 'steer', 'analog']) I[e] = G.c.input[e] } }
  else if (c.m.sigue) { const o = sigue(d); out.o = o; ctl = () => { o.paso() } }
  for (let n = 0; n < s && d.state === 'race'; n++) { d.run(1, () => { t += 1 / 60; if (G.mision?.recoge && G.mision.fase !== fase) { fase = G.mision.fase; ctl = recorre(d.W, G.spec, { de: ['tom'], a: 'bar' }, 0, { push: push ?? 0.5, vivo: d }) } if (d.state !== 'race') return false; ctl?.(n) }); if (n % 8 === 0) await new Promise((r) => setTimeout(r)); if (cada) await cada(n, d) }
  out.t = +t.toFixed(1); out.state = d.state; await new Promise((r) => setTimeout(r, 2100)); ob.disconnect(); I.update = I.viejo
  return { ...out, dichos, golpes: G.mision?.golpes, kills: d.spm?.kills, fin: ['ep', 'et', 'er', 'ef', 'results'].map((k) => document.getElementById(k)).filter((e) => !e.hidden).map((e) => e.innerText.replace(/\s+/g, ' ')), sig: [...document.querySelectorAll('#end [data-d]')].filter((e) => !e.hidden).map((e) => e.innerText), abierto: document.getElementById('end').open, o: out.o && { ...out.o, traza: 0, paso: 0 }, p: d.state === 'race' ? [Math.round(G.c.p[0] + 2208), Math.round(G.c.p[2] + 2336)] : undefined }
}
