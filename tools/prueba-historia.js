// Juega los capítulos de la historia en la página abierta, con los pilotos de pruebas a los mandos (solo desarrollo)
import { salida } from '../src/game/misiones.js'
import { recorre } from './prueba-misiones.js'
import { sigue } from './prueba-segueix.js'
import { drive } from './autopilot.js'
import { CAPITULOS } from '../src/game/historia.js'
const D = () => window.dbg
export async function juega(i, { s = 240, push, cine = true, cada, coche, desde = 0, gas = 0.35 } = {}) {
  const d = D(), c = CAPITULOS[i], I = d.input; I.viejo ||= I.update; I.update = () => {}; if (coche && !c.coche && d.G.spec.id !== coche) await d.setCar(coche)
  if (d.opt.modo !== 'historia') document.querySelector('[data-modo=historia]').click(); d.menu.capitulo(i); await d.start(cine); const avisos = [], dichos = [], ob = new MutationObserver(() => { const e = document.getElementById('dice'); if (!e.hidden) { const t = e.textContent; if (dichos.at(-1) !== t) dichos.push(t) } }); ob.observe(document.getElementById('dice'), { childList: true, subtree: true })
  const G = d.G, out = { id: c.id, cine: !!G.cine, frases: [] }; let t = 0, ctl = null, fase = 0, derr = 0, lado = 1, sig = 5, fijo = [];
  d.run(60, () => { t += 1 / 60; const q = document.getElementById('cineT').textContent; if (q && out.frases.at(-1) !== q) out.frases.push(q); return d.state !== 'race' }); out.espera = +t.toFixed(1); t = 0
  const ap = (n) => { const q = G.mision; if (q?.[n] && !q['_' + n]) { const f = q['_' + n] = q[n].bind(q); q[n] = (...a) => { if (n === 'golpe') { if (a[0] > 1.8) (out.donde ||= []).push([+t.toFixed(1), +a[0].toFixed(1), Math.round(G.c.p[0] + 2208), Math.round(G.c.p[2] + 2336), G.c.impacts.map((h) => h[4]).join()]) } else avisos.push(a[0]); return f(...a) } } }; ap('golpe'); ap('avisa')
  if (c.m?.pasos) ctl = null
  else if (c.m?.modo === 'cursa') ctl = recorre(d.W, G.spec, { ...c.m, pasos: undefined }, 0, { push: push ?? 0.62, vivo: d, pasa: true })
  else if (c.m && !c.m.sigue) ctl = recorre(d.W, G.spec, c.m, 0, { push: push ?? 0.6, vivo: d })
  else if (c.duelo) { const f = drive(d.W, G.spec, { live: G.c, push: push ?? 0.9 }); ctl = () => { f(); for (const e of ['gas', 'brake', 'steer', 'analog']) I[e] = G.c.input[e] } }
  else if (c.m.sigue) { const o = sigue(d, c.m.modo ? { hueco: 20 } : {}); out.o = o; ctl = () => { o.paso() } }
  // desde: empieza en una parada intermedia, con el coche ya parado dentro del círculo
  if (desde && G.mision?.encargo) { const q = G.mision; while (q.paso < desde) { q.paso++; q.abre() } const a = d.W.sitios[c.m.pasos[desde - 1]], k = salida(d.W, { de: [c.m.pasos[desde - 1]], a: c.m.pasos[desde] }, 0); G.c.reset(a.x, k.y, a.z, k.yaw + Math.PI, k.n); G.c.frozen = false }
  for (let n = 0; n < s && (d.state === 'race' || d.state === 'pause'); n++) { d.run(1, () => { t += 1 / 60; if (G.mision?.recoge && G.mision.fase !== fase) { fase = G.mision.fase; ctl = recorre(d.W, G.spec, { de: ['tom'], a: 'bar' }, 0, { push: push ?? 0.5, vivo: d }) } if (G.mision?.encargo && d.state === 'race' && fase !== G.mision.paso + 1) { const k = G.mision.paso, P = c.m.pasos; fase = k + 1; out.pasos = [...(out.pasos || []), +t.toFixed(0)]; if (k && !c.m.toca) { const w = salida(d.W, { de: [P[k - 1]], a: P[k] }, 0), g = G.c, f = Math.atan2(-g.R[2], -g.R[8]), e = Math.atan2(Math.sin(w.yaw + Math.PI - f), Math.cos(w.yaw + Math.PI - f)); if (Math.abs(e) > 1.7) { g.reset(g.p[0], w.y, g.p[2], w.yaw, w.n); g.frozen = false; out.vueltas = (out.vueltas || 0) + 1 } } ctl = recorre(d.W, G.spec, { de: [k ? P[k - 1] : c.m.de[0]], a: P[k] }, 0, { push: push ?? 0.6, vivo: d, pasa: c.m.toca }) } if (d.state !== 'race') return false; ctl?.(n); const q = G.mision, g = G.c
    // foto: el piloto no sabe maniobrar, así que se le gira el coche dentro del círculo · ruido: gas a medias · derrapes: freno de mano y volante de vez en cuando · cebo: da vueltas hasta cumplir
    if (c.m?.foto && q?.dentro && q.torcido && Math.hypot(g.v[0], g.v[2]) < 1.2) { const k = salida(d.W, { de: [q.actual], a: q.actual }, 0); g.reset(q.q.x, k.y, q.q.z, q.act.rumbo, k.n); g.frozen = false; out.giros = (out.giros || 0) + 1 }
    if (c.m?.soroll) { if (g.speed > 3) I.gas = Math.min(I.gas, q.alerta > 0.3 ? 0.12 : gas); out.ruido = Math.max(out.ruido || 0, +q.alerta.toFixed(2)) }
    if (c.m?.fum && q.puntos < c.m.fum) { const v = g.speed; if (!(derr > 0) && v > 13 && t > sig) { derr = 1.5; lado = -lado; sig = t + 4.5 } if (derr > 0) { derr -= 1 / 60; I.hand = derr > 0.7 ? 1 : 0; I.steer = lado * (derr > 0.7 ? 1 : -0.4); I.gas = derr > 0.7 ? 0 : 0.8 } else I.hand = 0; out.puntos = Math.round(q.puntos) } else if (c.m?.fum) { I.hand = 0; out.listo ||= +t.toFixed(0) }
    if (Math.hypot(g.p[0] - (fijo[0] ?? 1e9), g.p[2] - (fijo[1] ?? 0)) > 12) fijo = [g.p[0], g.p[2], t]; else if (t - fijo[2] > 30 && !c.m?.cebo) { out.atascado = [Math.round(g.p[0] + 2208), Math.round(g.p[2] + 2336)]; return false }
    if (c.m?.cebo) out.cebo = +q.cebo.toFixed(0)
  }); if (n % 8 === 0) await new Promise((r) => setTimeout(r)); if (cada) await cada(n, d) }
  out.t = +t.toFixed(1); out.state = d.state; await new Promise((r) => setTimeout(r, 2100)); ob.disconnect(); I.update = I.viejo
  return { ...out, dichos, golpes: G.mision?.golpes, nota: G.mision?.comboi ? G.mision.nota : undefined, tras: G.mision?.tras && Math.round(G.mision.tras), fotos: G.fotos?.length, gasto: G.mision?.gasto, avisos, kills: d.spm?.kills, fin: ['ep', 'et', 'er', 'ef', 'results'].map((k) => document.getElementById(k)).filter((e) => !e.hidden).map((e) => e.innerText.replace(/\s+/g, ' ')), sig: [...document.querySelectorAll('#end [data-d]')].filter((e) => !e.hidden).map((e) => e.innerText), abierto: document.getElementById('end').open, o: out.o && { ...out.o, traza: 0, paso: 0 }, p: d.state === 'race' ? [Math.round(G.c.p[0] + 2208), Math.round(G.c.p[2] + 2336)] : undefined }
}
