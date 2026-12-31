import { icono } from './misiones.js'
const $ = (i) => document.getElementById(i)
export const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`
// Lo cerrada que es la curva, dicho como se entiende y con color: verde a fondo, ámbar levantar, rojo frenar
export const curva = (q) => (q.hair ? ['Horquilla', 'r'] : q.g > 4 ? ['Suave', 'v'] : q.g > 2 ? ['Media', 'a'] : ['Cerrada', 'r'])
export class Hud {
  constructor(W) { this.W = W; this.m = $('map').getContext('2d'); this.r = $('rev-c').getContext('2d'); this.stops = (W.stops || []).map((p) => { const q = W.road.at(p.s, 0, {}); return { x: q.x, z: q.z, n: p.n } }); this.mt = 0; this.ct = 0 }
  reset(s, dir) { this.s = s; this.dir = dir; this.key = ''; $('split').textContent = ''; $('msg').textContent = ''; this.mt = this.pt = this.st = 0; $('place').className = ''; this.seen = new Set(); const R = this.W.way, a = Math.round(Math.min(s.a, s.b) / 2), b = Math.round(Math.max(s.a, s.b) / 2); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = a; i <= b; i += 5) { x0 = Math.min(x0, R.x[i]); x1 = Math.max(x1, R.x[i]); z0 = Math.min(z0, R.z[i]); z1 = Math.max(z1, R.z[i]) } const k = 268 / Math.max(x1 - x0, z1 - z0); this.pj = (x, z) => [150 + (x - (x0 + x1) / 2) * k, 150 + (z - (z0 + z1) / 2) * k]; this.path = new Path2D(); for (let i = a; i <= b; i += 4) { const p = this.pj(R.x[i], R.z[i]); i === a ? this.path.moveTo(...p) : this.path.lineTo(...p) } if (this.W.streets && this.W.streets.mode === this.W.streets.free) this.town() }
  // plano del campus en metros, para seguir al coche en exploración
  town() { const P = (this.map = new Path2D()), R = this.W.road, l = this.W.streets.data.net; for (let i = 0; i < R.n; i += 3) i ? P.lineTo(R.x[i], R.z[i]) : P.moveTo(R.x[i], R.z[i]); P.closePath(); for (let i = 0; i < l.length; i += 3) i && Math.hypot(l[i] - l[i - 3], l[i + 1] - l[i - 2]) < 13 ? P.lineTo(l[i], l[i + 1]) : P.moveTo(l[i], l[i + 1]) }
  // Cuadro digital: cuentavueltas de barras inclinadas, marcha, velocidad, pedales y soplado
  dash(c, s) {
    const r = this.r, F = '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif', ev = !!s.ev, L = s.limit, mx = ev ? 1 : L * 1.03, v = ev ? Math.min(1, Math.abs(c.power || 0)) : Math.min(1, c.rpm / mx), N = 34, on = Math.round(v * N), hot = !ev && c.rpm > L * 0.94, blink = hot && performance.now() % 130 < 65
    const sk = (x, y, w, h, k = 0.2) => { r.beginPath(); r.moveTo(x + h * k, y); r.lineTo(x + w + h * k, y); r.lineTo(x + w, y + h); r.lineTo(x, y + h); r.closePath(); r.fill() }
    r.clearRect(0, 0, 760, 330); r.shadowBlur = 0; r.fillStyle = '#101315d9'; sk(6, 112, 714, 212, 0.14)
    for (let i = 0; i < N; i++) { const f = i / (N - 1), h = 40 + 56 * f * f, x = 14 + i * 21.2, red = !ev && f * mx > L * 0.93, hi = i < on; r.fillStyle = hi ? (blink ? '#fff' : ev && c.power < 0 ? '#37d85f' : red ? '#ff2f20' : f > 0.72 && !ev ? '#f3b81c' : '#f4f2ec') : red ? '#5c130ecc' : '#101315b0'; sk(x, 104 - h, 15, h) }
    r.textBaseline = 'alphabetic'; r.fillStyle = blink ? '#ff2f20' : '#f3b81c'; sk(26, 132, 146, 166, 0.14); r.fillStyle = '#101315'; r.textAlign = 'center'; r.font = `italic 900 160px ${F}`; r.fillText(ev ? (c.gear < 0 ? 'R' : 'D') : c.gear < 0 ? 'R' : c.gear || 'N', 106, 272)
    r.fillStyle = '#f4f2ec'; r.textAlign = 'right'; r.font = `italic 900 176px ${F}`; r.fillText(Math.round(Math.abs(c.speed * 3.6)), 540, 276); r.textAlign = 'left'; r.font = `italic 800 34px ${F}`; r.fillText('km/h', 556, 170)
    const bar = (y, k, col, n) => { r.fillStyle = '#3a4449'; sk(616, y, 88, 17); r.fillStyle = col; sk(616, y, 88 * Math.max(0, Math.min(1, k)), 17); r.fillStyle = '#c4ccd0'; r.font = `700 23px ${F}`; r.fillText(n, 550, y + 17) }
    bar(200, c.throttle, '#37d85f', 'Gas'); bar(234, c.input.brake, '#ff2f20', 'Freno'); ev ? bar(268, 0.86, '#6fb7ff', 'Bat.') : bar(268, c.boost, '#f3b81c', 'Turbo')
  }
  // misiones: a dónde vas, cuánto falta y hacia dónde tirar. Sin coche (cuenta atrás, final) la flecha se esconde
  destino(m, c) {
    const e = $('destino'); if (m && this.meta === m && !c && m.fill >= 1) return; this.meta = m; e.hidden = !m; if (!m) return; if (this.mk !== m.s) { this.mk = m.s; e.querySelector('.ico').innerHTML = icono(m.s.icono); e.querySelector('b').textContent = m.s.n }
    const cerca = c && m.d < 45, t = m.sigue && c && !(m.dentro && m.fill > 0.02) ? m.texto() : m.dentro && c ? (m.fill > 0.02 ? m.s.espera + '…' : m.torcido ? 'Gira hacia la flecha' : 'Para el coche') : cerca ? m.aviso || 'Para dentro del círculo' : m.falta < 950 ? Math.round(m.falta / 10) * 10 + ' m' : (m.falta / 1000).toFixed(1).replace('.', ',') + ' km'; const x = c && m.extra ? `${t} · ${m.extra}` : t; if (this.dt !== x) e.querySelector('small').textContent = this.dt = x
    const mal = (m.sigue && !m.parado && !m.cursa) || m.mal; e.classList.toggle('dentro', !!m.dentro); e.classList.toggle('mal', !!mal); e.style.setProperty('--f', Math.min(1, mal ? m.nivel || 0 : m.fill).toFixed(2)); const f = e.querySelector('.fle'); f.style.visibility = c && !m.dentro ? '' : 'hidden'
    if (c) { const [x, z] = m.d < 40 ? [m.q.x, m.q.z] : m.hacia, a = Math.atan2(x - c.p[0], -(z - c.p[2])) + Math.atan2(c.R[2], c.R[8]); f.style.transform = `rotate(${a.toFixed(2)}rad)` }
  }
  alarm(on) { $('cel').hidden = !on }
  msg(t, s = 2, cls = '') { $('msg').textContent = t; $('msg').className = cls; this.mt = s }
  // carrera: puesto en grande; crono: tiempo que hay que batir; libre: metros recorridos
  modo(m, batir = '') { $('puesto').hidden = m !== 'carrera'; this.rows = null; $('puesto').firstElementChild.textContent = ''; $('puesto').lastElementChild.textContent = ''; this.ps = 0; $('clockT').textContent = m === 'libre' ? 'Recorrido' : 'Tiempo'; $('batir').textContent = batir; $('batir').hidden = !batir }
  lugar() {
    const i = this.rows ? this.rows.findIndex((q) => q.me) + 1 : 0; if (!i || (i === this.ps && this.rows.length === this.pn)) return
    const e = $('puesto'); if (this.ps) { e.classList.remove('sube', 'baja'); void e.offsetWidth; e.classList.add(i < this.ps ? 'sube' : 'baja') }
    this.ps = i; this.pn = this.rows.length; e.firstElementChild.innerHTML = i + '.<sup>º</sup>'; e.lastElementChild.textContent = 'de ' + this.pn
  }
  count(t, go) { const c = $('count'); c.innerHTML = `<p>${[3, 2, 1].map((i) => `<i class="${!go && t <= i ? 'on' : ''}"></i>`).join('')}</p>${t}`; c.className = go ? 'go' : ''; this.ct = go ? 0.9 : 1.1 }
  split(t, b) { const e = $('split'), d = b ? t - b : 0; e.textContent = b ? `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1).replace('.', ',')} s` : `Parcial ${fmt(t)}`; e.className = b ? (d < 0 ? 'good' : 'bad') : ''; this.st = 5 }
  icon(q) { const a = Math.min(2.7, Math.max(0.5, q.ang)), f = q.right ? 1 : -1; let x = 32, y = 60, h = 0, d = `M${x} ${y}`; for (let i = 0; i < 18; i++) { const l = 2.6 + (q.g > 3 ? 0.5 : 0); if (i > 4) h += a / 13; x += Math.sin(h) * l * f; y -= Math.cos(h) * l; d += `L${x.toFixed(1)} ${y.toFixed(1)}` } const s = Math.sin(h) * f, c = -Math.cos(h); return `<svg viewBox="0 0 64 64"><path d="${d}" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><path d="M${x + s * 11} ${y + c * 11}L${x - c * 9} ${y + s * 9}L${x + c * 9} ${y - s * 9}Z" fill="currentColor"/></svg>` }
  update(c, G, pr, opt, dt) {
    $('clock').textContent = G.free && !G.mision ? `${(G.km / 1000).toFixed(1).replace('.', ',')} km` : fmt(G.t + G.pen); if (this.mt > 0 && (this.mt -= dt) <= 0) $('msg').textContent = ''; if (this.ct > 0 && (this.ct -= dt) <= 0) $('count').textContent = ''; if (this.st > 0 && (this.st -= dt) <= 0) $('split').textContent = ''; if (this.pt > 0 && (this.pt -= dt) <= 0) $('place').className = ''
    const N = G.notes.slice(G.ni, G.ni + 3), k = N.map((n) => n.s).join(); if (k !== this.key) { this.key = k; $('note').innerHTML = N.map((q) => `<div class="nt ${curva(q)[1]}">${this.icon(q)}<b>${curva(q)[0]}</b><small>${[q.long && 'larga', q.cierra && 'se cierra', q.abre && 'se abre'].filter(Boolean)[0] || ''}</small><div data-s="${q.s}"></div></div>`).join('') } for (const e of $('note').querySelectorAll('[data-s]')) { const d = (e.dataset.s - pr.s) * opt.dir; e.textContent = d > 0 ? Math.round(d / 10) * 10 + ' m' : 'ahora' }
    const L0 = Math.abs(this.s.b - this.s.a), done = Math.max(0, Math.min(L0, (pr.s - this.s.a) * opt.dir)); $('prog').firstElementChild.style.width = (done / L0) * 100 + '%'; $('kms').textContent = G.free ? G.zone || '' : `${(done / 1000).toFixed(1).replace('.', ',')} / ${(L0 / 1000).toFixed(1).replace('.', ',')} km`
    for (const p of this.stops) if (!this.seen.has(p.n) && Math.hypot(p.x - c.p[0], p.z - c.p[2]) < 25) { this.seen.add(p.n); $('place').textContent = p.n; $('place').className = 'on'; this.pt = 3.2 }
    if (G.free) this.follow(c); else this.track(c)
    if (this.rivals?.length) this.markRivals(c,G.free)
    this.lugar()
    if (opt.cam !== 'in') this.dash(c, G.spec, opt)
    const w = $('dmg').querySelectorAll('rect'), col = (v) => (v > 0.66 ? '#ff4a3a' : v > 0.25 ? '#ffb43a' : '#ffffffc0'); c.wheels.forEach((q, i) => (w[i].style.fill = q.broken ? '#ff4a3a' : q.flat ? '#ffb43a' : '#ffffffc0')); $('db').style.fill = col(Math.max(c.damage, 1 - c.health.engine))
  }
  markRivals(c,free) {
    const m=this.m, [x,z]=free?[150,150]:this.pj(c.p[0],c.p[2])
    m.save()
    const used=[[x,z]]
    for (const r of this.rivals) {
      let [u,v]=free?[150+.36*(r.x-c.p[0]),150+.36*(r.z-c.p[2])]:this.pj(r.x,r.z)
      const angle=Math.atan2(r.z-c.p[2],r.x-c.p[0])
      const range=Math.min(135,Math.max(19,Math.hypot(u-x,v-z)))
      if (free || Math.hypot(u-x,v-z)<19) { u=x+range*Math.cos(angle); v=z+range*Math.sin(angle) }
      const baseX=u, baseZ=v
      for (let i=0;i<12 && used.some(([a,b])=>Math.hypot(a-u,b-v)<16);i++) {
        const t=angle+(i+1)*.86
        u=Math.max(9,Math.min(291,baseX+18*Math.cos(t))); v=Math.max(9,Math.min(291,baseZ+18*Math.sin(t)))
      }
      used.push([u,v])
      m.fillStyle=r.color||'#26e1ff'
      m.strokeStyle='#101419'; m.lineWidth=3
      m.beginPath(); m.arc(u,v,8,0,7); m.fill(); m.stroke()
    }
    m.restore()
  }
  track(c) {
    const m = this.m, p = this.pj(c.p[0], c.p[2]), st = this.pj(...['x', 'z'].map((a) => this.W.way[a][Math.round(this.s.b / 2)])); m.clearRect(0, 0, 300, 300); m.lineJoin = 'round'; m.strokeStyle = '#0009'; m.lineWidth = 11; m.stroke(this.path); m.strokeStyle = '#f4f2ec'; m.lineWidth = 5; m.stroke(this.path); m.fillStyle = '#d3261c'; m.fillRect(st[0] - 7, st[1] - 7, 14, 14); m.fillStyle = '#f3b81c'; m.strokeStyle = '#111'; m.lineWidth = 3; m.beginPath(); m.arc(p[0], p[1], 10, 0, 7); m.fill(); m.stroke()
    for (const f of this.foes || []) { const q = this.pj(f[0], f[2]); m.fillStyle = performance.now() % 400 < 200 ? '#ff8a12' : '#f4f2ec'; m.beginPath(); m.arc(q[0], q[1], 8, 0, 7); m.fill(); m.stroke() }
  }
  follow(c) {
    const m = this.m, k = 0.36; m.clearRect(0, 0, 300, 300); m.save(); m.beginPath(); m.arc(150, 150, 148, 0, 7); m.clip(); m.translate(150, 150); m.scale(k, k); m.translate(-c.p[0], -c.p[2]); m.lineJoin = m.lineCap = 'round'; m.strokeStyle = '#0009'; m.lineWidth = 11 / k; m.stroke(this.map); m.strokeStyle = '#f4f2ec'; m.lineWidth = 5 / k; m.stroke(this.map); if (this.meta) { m.strokeStyle = '#f3b81c'; m.lineWidth = 7 / k; m.beginPath(); m.moveTo(c.p[0], c.p[2]); for (const p of this.meta.l) m.lineTo(p[0], p[1]); m.stroke() } m.restore(); if (this.meta) { const q = this.meta.q, a = q.x - c.p[0], b = q.z - c.p[2], d = Math.hypot(a, b) || 1, r = Math.min(134, d * k); m.fillStyle = '#d3261c'; m.strokeStyle = '#fff'; m.lineWidth = 4; m.beginPath(); m.arc(150 + (a / d) * r, 150 + (b / d) * r, 11, 0, 7); m.fill(); m.stroke() }
    m.save(); m.translate(150, 150); m.rotate(-Math.atan2(c.R[2], c.R[8])); m.fillStyle = '#f3b81c'; m.strokeStyle = '#111'; m.lineWidth = 3; m.beginPath(); m.moveTo(0, -14); m.lineTo(10, 11); m.lineTo(0, 5); m.lineTo(-10, 11); m.closePath(); m.fill(); m.stroke(); m.restore()
  }
}
