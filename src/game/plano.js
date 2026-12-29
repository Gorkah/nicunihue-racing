// Plano y perfil del tramo elegido, encima de las opciones del garaje. Si no cabe, no sale.
import { paceNotes } from './notes.js'
const CSS = `#plano{grid-area:side;align-self:start;background:var(--pan);border-radius:4px;padding:10px 14px;display:grid;gap:4px 14px;overflow:hidden}
#plano[hidden]{display:none}#plano.row{grid-template-columns:auto minmax(0,1fr);align-items:center}
#plano svg{display:block;overflow:visible}#plano .pl{justify-self:center}
#plano p{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px;font-weight:600;color:var(--mut);white-space:nowrap;font-variant-numeric:tabular-nums}
#plano.row p{gap:6px}#plano.row span{font-size:12.5px}
@media(min-width:981px) and (min-height:621px) and (min-aspect-ratio:1/1){.opts label:has(#stage){grid-template-columns:46px minmax(0,1fr)}#menu{grid-template-columns:minmax(0,1fr) clamp(314px,25vw,350px)}}
#plano b{font-size:19px;font-weight:900;font-style:italic;color:var(--paper)}#plano text{font-size:11.5px;font-weight:600;fill:var(--mut)}`
const line = (l) => 'M' + l.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')
export function plano(W) {
  const menu = document.getElementById('menu'), setup = document.getElementById('setup'), el = document.createElement('section'); el.id = 'plano'; el.hidden = true; el.setAttribute('aria-label', 'Plano del tramo')
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); setup.before(el); let last = null
  function draw(s, dir, free) {
    last = [s, dir, free]; if (menu.hidden) return
    const m = menu.getBoundingClientRect(), q = setup.getBoundingClientRect(), pad = parseFloat(getComputedStyle(menu).paddingTop) || 0, H = Math.min(290, q.top - m.top - pad - 12)
    el.hidden = H < 84 || m.width < m.height || q.width < 230; if (el.hidden) return
    const row = H < 200, R = W.way, w = q.width - 28, i0 = Math.round(s.a / 2), i1 = Math.round(s.b / 2), n = 220, P = []
    for (let k = 0; k <= n; k++) { const i = Math.max(0, Math.min(R.n - 1, Math.round(i0 + ((i1 - i0) * k) / n))); P.push([R.x[i], R.z[i], R.y[i]]) }
    const net = free ? W.streets.data.net : null, X = net ? net.filter((_, i) => i % 3 === 0) : P.map((p) => p[0]), Z = net ? net.filter((_, i) => i % 3 === 1) : P.map((p) => p[1])
    const lo = (l) => l.reduce((a, b) => Math.min(a, b)), hi = (l) => l.reduce((a, b) => Math.max(a, b)), x0 = lo(X), x1 = hi(X), z0 = lo(Z), z1 = hi(Z)
    // el plano ocupa lo que pide su forma, sin pasar del hueco
    const mh = H - (row ? 20 : free ? 48 : 96) - 12, mw = (row ? Math.min(w * 0.46, w - 162, mh * 1.9) : w) - 12, k = Math.min(mw / (x1 - x0), mh / (z1 - z0)), pw = (x1 - x0) * k + 12, ph = (z1 - z0) * k + 12, at = (x, z) => [6 + (x - x0) * k, 6 + (z - z0) * k]
    let d = ''; if (net) for (let i = 0; i < net.length; i += 3) d += (i && Math.hypot(net[i] - net[i - 3], net[i + 1] - net[i - 2]) < 13 ? 'L' : 'M') + at(net[i], net[i + 1]).map((v) => v.toFixed(1)).join(' '); else d = line(P.map((p) => at(p[0], p[1])))
    const A = at(P[0][0], P[0][1]), B = at(P[n][0], P[n][1]), g = `fill="none" stroke-linejoin="round" stroke-linecap="round"`
    let h = `<svg class="pl" width="${pw.toFixed(0)}" height="${ph.toFixed(0)}" aria-hidden="true"><path d="${d}" ${g} stroke="#000a" stroke-width="${net ? 3 : 6}"/><path d="${d}" ${g} stroke="#f4f2ec" stroke-width="${net ? 1.4 : 2.6}"/>${net ? '' : `<path d="M${B[0] - 4.5} ${B[1] - 4.5}h9v9h-9z" fill="#d9281d" stroke="#101315" stroke-width="1.5"/><circle cx="${A[0]}" cy="${A[1]}" r="4.2" fill="#f3b81c" stroke="#101315" stroke-width="1.5"/>`}</svg>`
    if (free) h += '<p><b>UAB · Parc de l’Alba</b></p>'
    else {
      // desnivel acumulado: solo cuenta lo que pasa de medio metro, que el resto es ruido del perfil
      let up = 0, dn = 0, ref = R.y[i0]; const st = Math.sign(i1 - i0) || 1; for (let i = i0; i !== i1; i += st) { const e = R.y[i] - ref; if (Math.abs(e) > 0.5) { e > 0 ? (up += e) : (dn -= e); ref = R.y[i] } }
      const Y = P.map((p) => p[2]), y0 = lo(Y), y1 = hi(Y), fw = row ? w - pw - 14 : w, fh = row ? Math.max(18, Math.min(46, H - 66)) : 34, e = Math.max(24, y1 - y0), F = P.map((p, i) => [(i / n) * fw, fh - ((p[2] - y0) / e) * fh])
      h += `<div><p><b>${(Math.abs(s.b - s.a) / 1000).toFixed(1).replace('.', ',')} km</b>${row && fw < 212 ? '' : `<span>${paceNotes(R, s.a, s.b, dir).length} curvas</span>`}<span>+${Math.round(up)} −${Math.round(dn)} m</span></p><svg width="${fw.toFixed(0)}" height="${fh + 2}" aria-hidden="true" style="margin-top:6px"><path d="${line(F)}L${fw.toFixed(1)} ${fh + 2}L0 ${fh + 2}Z" fill="#f3b81c" opacity=".22"/><path d="${line(F)}" ${g} stroke="#f3b81c" stroke-width="2"/></svg></div>`
    }
    el.className = row ? 'row' : ''; el.innerHTML = h
  }
  new ResizeObserver(() => last && draw(...last)).observe(menu); return draw
}
