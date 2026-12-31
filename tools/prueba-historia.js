// Juega los capítulos de la historia en la página abierta, con los pilotos de pruebas a los mandos (solo desarrollo)
import { salida } from '../src/game/misiones.js'
import { recorre } from './prueba-misiones.js'
import { sigue } from './prueba-segueix.js'
import { drive } from './autopilot.js'
import { CAPITULOS } from '../src/game/historia.js'
const D = () => window.dbg
export async function juega(i, { s = 240, push, cine = true, cada, coche, desde = 0 } = {}) {
  const d = D(), c = CAPITULOS[i], I = d.input; I.viejo ||= I.update; I.update = () => {}; if (coche && !c.coche && d.G.spec.id !== coche) await d.setCar(coche)
  if (d.opt.modo !== 'historia') document.querySelector('[data-modo=historia]').click(); d.menu.capitulo(i); await d.start(cine); const avisos = [], dichos = [], ob = new MutationObserver(() => { const e = document.getElementById('dice'); if (!e.hidden) { const t = e.textContent; if (dichos.at(-1) !== t) dichos.push(t) } }); ob.observe(document.getElementById('dice'), { childList: true, subtree: true })
  const G = d.G, out = { id: c.id, cine: !!G.cine, frases: [] }; let t = 0, ctl = null, fase = 0;
  d.run(60, () => { t += 1 / 60; const q = document.getElementById('cineT').textContent; if (q && out.frases.at(-1) !== q) out.frases.push(q); return d.state !== 'race' }); out.espera = +t.toFixed(1); t = 0
  const ap = (n) => { const q = G.mision; if (q?.[n] && !q['_' + n]) { const f = q['_' + n] = q[n].bind(q); q[n] = (...a) => { if (n === 'golpe') { if (a[0] > 1.8) (out.donde ||= []).push([+t.toFixed(1), +a[0].toFixed(1), Math.round(G.c.p[0] + 2208), Math.round(G.c.p[2] + 2336), G.c.impacts.map((h) => h[4]).join()]) } else avisos.push(a[0]); return f(...a) } } }; ap('golpe'); ap('avisa')
  if (c.m?.pasos) ctl = null
  else if (c.m && !c.m.sigue) ctl = recorre(d.W, G.spec, c.m, 0, { push: push ?? 0.6, vivo: d })
  else if (c.duelo) { const f = drive(d.W, G.spec, { live: G.c, push: push ?? 0.9 }); ctl = () => { f(); for (const e of ['gas', 'brake', 'steer', 'analog']) I[e] = G.c.input[e] } }
  else if (c.m.sigue) { const o = sigue(d); out.o = o; ctl = () => { o.paso() } }
  // desde: empieza en una parada intermedia, con el coche ya parado dentro del círculo
  if (desde && G.mision?.encargo) { const q = G.mision; while (q.paso < desde) { q.paso++; q.abre() } const a = d.W.sitios[c.m.pasos[desde - 1]], k = salida(d.W, { de: [c.m.pasos[desde - 1]], a: c.m.pasos[desde] }, 0); G.c.reset(a.x, k.y, a.z, k.yaw + Math.PI, k.n); G.c.frozen = false }
  for (let n = 0; n < s && (d.state === 'race' || d.state === 'pause'); n++) { d.run(1, () => { t += 1 / 60; if (G.mision?.recoge && G.mision.fase !== fase) { fase = G.mision.fase; ctl = recorre(d.W, G.spec, { de: ['tom'], a: 'bar' }, 0, { push: push ?? 0.5, vivo: d }) } if (G.mision?.encargo && d.state === 'race' && fase !== G.mision.paso + 1) { const k = G.mision.paso, P = c.m.pasos; fase = k + 1; out.pasos = [...(out.pasos || []), +t.toFixed(0)]; if (k && !c.m.toca) { const w = salida(d.W, { de: [P[k - 1]], a: P[k] }, 0), g = G.c, f = Math.atan2(-g.R[2], -g.R[8]), e = Math.atan2(Math.sin(w.yaw + Math.PI - f), Math.cos(w.yaw + Math.PI - f)); if (Math.abs(e) > 1.7) { g.reset(g.p[0], w.y, g.p[2], w.yaw, w.n); g.frozen = false; out.vueltas = (out.vueltas || 0) + 1 } } ctl = recorre(d.W, G.spec, { de: [k ? P[k - 1] : c.m.de[0]], a: P[k] }, 0, { push: push ?? 0.6, vivo: d, pasa: c.m.toca }) } if (d.state !== 'race') return false; ctl?.(n) }); if (n % 8 === 0) await new Promise((r) => setTimeout(r)); if (cada) await cada(n, d) }
  out.t = +t.toFixed(1); out.state = d.state; await new Promise((r) => setTimeout(r, 2100)); ob.disconnect(); I.update = I.viejo
  return { ...out, dichos, golpes: G.mision?.golpes, gasto: G.mision?.gasto, avisos, kills: d.spm?.kills, fin: ['ep', 'et', 'er', 'ef', 'results'].map((k) => document.getElementById(k)).filter((e) => !e.hidden).map((e) => e.innerText.replace(/\s+/g, ' ')), sig: [...document.querySelectorAll('#end [data-d]')].filter((e) => !e.hidden).map((e) => e.innerText), abierto: document.getElementById('end').open, o: out.o && { ...out.o, traza: 0, paso: 0 }, p: d.state === 'race' ? [Math.round(G.c.p[0] + 2208), Math.round(G.c.p[2] + 2336)] : undefined }
}
