// La rueda de emisoras. Con el teclado o el mando se abre al mantener el botón y se cierra al soltarlo; con el dedo, se abre y se toca una emisora.
import { EMISORAS } from '../audio/dial.js'
const { PI, sin, cos, atan2, hypot, round } = Math, NS = 'http://www.w3.org/2000/svg', MANTENER = 230
const DIBUJO = { // 24 × 24
  stradi: 'M3 15l2-5q.6-1.6 2.4-1.6h9.2q1.8 0 2.4 1.6l2 5v4h-3v-2H6v2H3zM6.5 13.5h2.5M15 13.5h2.5', civica: 'M3 20h18M5 20v-7a7 7 0 0114 0v7M9.5 20v-6a2.5 2.5 0 015 0v6', vila: 'M19 14.5A8 8 0 119.5 5a6.5 6.5 0 009.5 9.5zM17 4v4M15 6h4', biblio: 'M12 7q-3.5-2.5-8-2v13q4.5-.5 8 2 3.5-2.5 8-2V5q-4.5-.5-8 2zM12 7v13',
  demonio: 'M12 3q.5 4 3.5 6.5T18.5 15a6.5 6.5 0 01-13 0q0-3 2.5-5 .5 2 2 2.5Q9 7 12 3z', rock: 'M4 19L10 7l4 7 2-3 4.5 8zM10 7l0 0', mia: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z', off: 'M12 4v8M7.5 6.5a7 7 0 109 0'
}
const svg = (t, a, d) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); d?.append(e); return e }
export class Rueda {
  constructor(radio) {
    this.radio = radio; const el = (this.el = document.createElement('div')); el.id = 'rueda'; el.hidden = true; el.innerHTML = '<div class="disco"><div class="centro" aria-live="polite"><small></small><b></b><p></p><button type="button">Otra canción<kbd>N</kbd></button></div></div>'; document.body.append(el); this.disco = el.firstElementChild
    const c = el.querySelector('.centro'); [this.tFrec, this.tNom, this.tTema, this.bOtra] = [c.children[0], c.children[1], c.children[2], c.children[3]]; this.bOtra.onpointerdown = (e) => { e.preventDefault(); radio.otra(); this.plazo() }
    addEventListener('mousemove', (e) => { if (!this.on) return; this.andado += hypot(e.movementX, e.movementY); if (this.andado < 14) return; const r = this.disco.getBoundingClientRect(); this.apunta(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.width * 0.1) })
    addEventListener('wheel', (e) => { if (!this.on || performance.now() - (this.vuelta || 0) < 110 || Math.abs(e.deltaY) < 4) return; this.vuelta = performance.now(); this.gira(Math.sign(e.deltaY)) }, { passive: true })
    addEventListener('blur', () => this.cierra()); radio.alPintar = () => this.on && this.pinta()
  }
  monta() {
    const l = (this.l = EMISORAS.filter((e) => e.id !== 'mia' || this.radio.temas.length)), n = l.length, s = svg('svg', { viewBox: '-100 -100 200 200', 'aria-hidden': 'true' }), A = 2 * PI / n, P = (r, a) => `${(r * sin(a)).toFixed(2)} ${(-r * cos(a)).toFixed(2)}`
    this.gajos = l.map((e, i) => {
      const a = i * A - A / 2, b = a + A, g = svg('g', { class: 'gajo' }, s), h = 1.1; svg('path', { class: 'fondo', d: `M${P(98, a + h / 98)}A98 98 0 0 1 ${P(98, b - h / 98)}L${P(57, b - h / 57)}A57 57 0 0 0 ${P(57, a + h / 57)}Z` }, g)
      const x = 78 * sin(i * A), y = -78 * cos(i * A); svg('path', { class: 'dib', d: DIBUJO[e.id], transform: `translate(${x - 8.4} ${y - 16}) scale(.7)` }, g); e.n.split(' ').forEach((t, k) => { svg('text', { x, y: y + 8.5 + k * 7 }, g).textContent = t }); g.onpointerdown = (q) => { q.preventDefault(); this.elige(i, true); if (this.dedo) this.plazo(2200) }; return g
    }); this.disco.querySelector('svg')?.remove(); this.disco.prepend(s)
  }
  pinta() { const e = this.radio.emisora, t = this.radio.tema; this.sel = this.l.findIndex((q) => q.id === e.id); this.gajos.forEach((g, i) => g.classList.toggle('on', i === this.sel)); this.tFrec.textContent = e.f || ''; this.tNom.textContent = e.n; this.tTema.textContent = t ? (t.a ? `${t.t} · ${t.a}` : t.t) : e.d; this.bOtra.hidden = !t }
  abre(dedo) { if (this.on) return; this.on = true; this.dedo = dedo; this.andado = 0; this.monta(); this.pinta(); this.el.hidden = false; document.documentElement.classList.add('dial'); if (dedo) this.plazo() }
  cierra() { clearTimeout(this.t); clearTimeout(this.pt); this.t = null; if (!this.on) return; if (this.pend != null) this.elige(this.pend, true); this.on = false; this.el.hidden = true; document.documentElement.classList.remove('dial') }
  plazo(ms = 6000) { clearTimeout(this.pt); if (this.dedo) this.pt = setTimeout(() => this.cierra(), ms) }
  // Al pasar por encima no se sintoniza hasta quedarse un momento
  elige(i, ya) { clearTimeout(this.et); const f = () => { this.pend = null; this.radio.pon(this.l[i].id, false); this.pinta() }; if (ya) return f(); this.pend = i; this.gajos.forEach((g, k) => g.classList.toggle('on', k === i)); this.et = setTimeout(f, 170) }
  apunta(x, y, min) { if (hypot(x, y) < min) return; const n = this.l.length, i = ((round(atan2(x, -y) / (2 * PI / n)) % n) + n) % n; if (i !== (this.pend ?? this.sel)) this.elige(i) }
  gira(p) { const n = this.l.length; this.elige(((this.pend ?? this.sel) + p + n) % n) }
  // ── tecla o botón: un toque pasa a la siguiente; mantenido, abre la rueda ──
  baja() { if (this.on) return this.cierra(); this.t = setTimeout(() => { this.t = null; this.abre() }, MANTENER) }
  sube() { if (this.t) { clearTimeout(this.t); this.t = null; return this.radio.cambia() } if (this.on && !this.dedo) this.cierra() }
  numero(k) { const i = +k - 1; if (this.on && i >= 0 && i < this.l.length) this.elige(i, true) }
  update(activa, pad) {
    if (!activa) return this.cierra(); const v = (i) => (pad?.buttons[i]?.value || 0) > 0.5, a = v(14), b = v(15)
    if (a !== !!this.pa) { this.pa = a; a ? this.baja() : this.sube() } if (b && !this.pb) this.radio.otra(); this.pb = b
    if (this.on && a) this.apunta(pad.axes[2] || 0, pad.axes[3] || 0, 0.5)
  }
}
