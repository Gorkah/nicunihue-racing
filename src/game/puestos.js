// Orden de la carrera y lista de puestos: la usan la carrera contra rivales y las salas con amigos
import { fmt } from './hud.js?v=3'
export const puesto = (n) => n + '.º'
// rows: { name, me, time (segundos, si ya ha llegado), prog (0 a 1) }
export function ordena(rows) {
  return rows.sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || b.prog - a.prog || a.name.localeCompare(b.name, 'es'))
}
// metros: longitud del circuito, para decir a cuánto va cada uno; libre: sin puestos ni distancias
export function pinta(el, rows, metros, libre) {
  const me = rows.find((r) => r.me), first = rows[0]?.time
  el.replaceChildren(...rows.map((r, i) => {
    const li = document.createElement('li'), n = document.createElement('b'), name = document.createElement('span'), gap = document.createElement('i')
    li.className = [r.me && 'yo', r.w && !r.time && 'poder', r.f && !r.time && 'spm'].filter(Boolean).join(' '); n.textContent = libre ? '' : i + 1; if (r.color) name.style.setProperty('--c', r.color); name.textContent = r.me && r.name !== 'Tú' ? r.name + ' (tú)' : r.name
    if (!libre) {
      const d = me ? Math.round((r.prog - me.prog) * metros) : 0
      gap.textContent = r.time ? (i && first ? '+' + (r.time - first).toFixed(1).replace('.', ',') + ' s' : fmt(r.time)) : r.me ? '' : me?.time ? 'En pista' : d ? (d > 0 ? '+' : '−') + Math.abs(d) + ' m' : 'A la par'
    }
    li.append(n, name, gap); return li
  }))
}
