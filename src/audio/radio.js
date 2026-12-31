// La radio del coche: las emisoras de dial.js, que siguen emitiendo aunque no se escuchen, y la música que cada uno tenga en su aparato.
// Las canciones se van descargando según suenan. Los archivos propios no salen del navegador.
import { EMISORAS, ANTES, NOSOTROS, siguiente, enAntena, empieza } from './dial.js'
export { EMISORAS, siguiente }
const reloj = () => Date.now() / 1000

// Los archivos elegidos se guardan en el navegador para la próxima vez
const base = () => new Promise((ok, mal) => { const r = indexedDB.open('nicunihue-radio', 1); r.onupgradeneeded = () => r.result.createObjectStore('temas', { autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error) })
const conTemas = async (modo, f) => { const b = await base(); try { return await new Promise((ok, mal) => { const t = b.transaction('temas', modo), r = f(t.objectStore('temas')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error) }) } finally { b.close() } }
const limpio = (n) => n.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ')

export class Radio {
  // rotulo: qué canción empieza · locuta: frase de quien presenta · alPintar: ha cambiado la emisora o la canción
  constructor(audio, opt, { guarda, avisa, despierta, rotulo, locuta }) {
    Object.assign(this, { audio, opt, guarda, avisa, despierta, rotulo, locuta, temas: [], mia: { i: 0, seg: 0 }, desfase: {}, ui: [], malas: 0, frase: 0 })
    opt.radio = ANTES[opt.radio] || opt.radio; if (!EMISORAS.some((e) => e.id === opt.radio)) opt.radio = 'stradi'
    conTemas('readonly', (s) => s.getAll()).then((l) => { this.temas = l || []; this.pinta() }).catch(() => { })
    document.addEventListener('visibilitychange', () => document.hidden && this.update(false, false))
    // el móvil solo deja arrancar una canción dentro de un toque: si la ha frenado, el siguiente toque la pone
    for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (this.frenada && this.puesta) { this.frenada = false; this.arranca() } }, true)
  }
  get id() { return this.opt.radio }
  get emisora() { return EMISORAS.find((e) => e.id === this.id) }
  get lista() { return this.id === 'mia' ? this.temas.map((f) => ({ t: limpio(f.name), a: '' })) : this.emisora.temas || [] }
  // Lo que suena, o sonaría, ahora mismo
  get tema() { const e = this.emisora; return e.temas ? e.temas[this.puesta === e.id ? this.i : enAntena(e, this.hora(e)).i] : this.lista[this.mia.i % (this.temas.length || 1)] }
  hora(e) { return reloj() + (this.desfase[e.id] || 0) }
  pon(id, avisa = true) { if (id === this.id) return; this.opt.radio = id; this.guarda(); this.pinta(); if (avisa) this.avisa(id === 'off' ? 'Radio apagada' : `♪ ${this.emisora.n}`) }
  cambia(paso = 1) { this.pon(siguiente(this.id, this.temas.length > 0, paso), false); if (this.id === 'off') { this.rotulo?.(null); this.avisa('Radio apagada') } }
  otra() { if (this.id === 'off') return this.cambia(); this.avanza(); this.pinta() }
  // ── mandos en Ajustes y en la pausa ──
  mandos(el) {
    el.innerHTML = `<div class="rad"><span>Radio</span><button type="button" data-r="-1" aria-label="Emisora anterior">‹</button><output aria-live="polite"><b></b><small></small></output><button type="button" data-r="1" aria-label="Emisora siguiente">›</button></div><div class="rad otra"><button type="button">Otra canción</button></div>`
    const oye = () => { this.despierta(); this.previa = performance.now() + 9000 }
    for (const b of el.querySelectorAll('[data-r]')) b.onclick = () => { const l = EMISORAS, i = l.findIndex((e) => e.id === this.id); this.pon(l[(i + +b.dataset.r + l.length) % l.length].id, false); oye() }
    el.querySelector('.otra button').onclick = () => { this.otra(); oye() }
    const m = document.createElement('label'); m.className = 'mia'; m.innerHTML = '<b></b><input type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" multiple>'; el.append(m); const f = m.querySelector('input'); f.onchange = () => this.elige([...f.files]).finally(() => (f.value = '')); this.ui.push(el); this.pinta()
  }
  pinta() {
    const e = this.emisora, n = this.temas.length, t = this.tema
    for (const el of this.ui) { el.querySelector('output b').textContent = e.n; el.querySelector('output small').textContent = t ? t.t : e.d; el.querySelector('.otra').hidden = !t; el.querySelector('.mia').hidden = e.id !== 'mia'; el.querySelector('.mia b').textContent = n ? 'Cambiar canciones' : 'Elegir canciones' }
    this.alPintar?.()
  }
  async elige(l) {
    l = l.filter((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(f.name)).slice(0, 60); if (!l.length) return
    this.apaga(); this.temas = l; this.mia = { i: 0, seg: 0 }; this.pinta(); this.despierta(); this.previa = performance.now() + 9000; try { await conTemas('readwrite', (s) => { s.clear(); for (const f of l) s.add(f) }) } catch (e) { console.warn('No caben las canciones: valen solo hasta cerrar.', e) }
  }
  // ── cada fotograma. suena: se está conduciendo; dentro: cámara interior; baja: 0..1 cuánto se aparta (música del Demonio, copiloto) ──
  update(suena, dentro, baja = 0) {
    const A = this.audio, t = performance.now(), on = (suena || t < (this.previa || 0)) && this.id !== 'off' && this.lista.length > 0
    this.suena = suena; if (!on || !A.ready) return this.calla()
    if (t < (this.sinSenal || 0)) return
    if (!this.el) this.monta(); if (this.puesta !== this.id) this.sintoniza(); else if (this.el.paused && !this.frenada && t > (this.insiste || 0)) this.arranca()
    const c = A.ctx, v = this.opt.volRadio * (1 - baja); this.f.frequency.setTargetAtTime(dentro ? 17000 : 7500, c.currentTime, 0.1); this.g.gain.setTargetAtTime(v * (dentro ? 0.62 : 0.5), c.currentTime, 0.15)
  }
  monta() {
    const c = this.audio.ctx, el = (this.el = new Audio()), f = (this.f = c.createBiquadFilter()), g = (this.g = c.createGain()); el.preload = 'auto'; f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0; c.createMediaElementSource(el).connect(f).connect(g).connect(this.audio.master)
    el.onended = () => { if (!this.puesta) return; this.avanza(); this.pinta(); const e = this.emisora; if (e.voz && this.suena) this.locuta?.(e.voz[this.frase++ % e.voz.length]) }
    el.onplaying = () => { this.malas = 0 }
    el.onerror = () => { if (this.puesta) this.falla() }
  }
  // Mueve el dial: un poco de ruido y la emisora por donde vaya
  sintoniza() {
    const id = this.id, e = this.emisora, antes = this.puesta; if (antes === 'mia') this.mia.seg = this.el.currentTime
    if (this.suena) this.ruido(); const p = e.temas ? enAntena(e, this.hora(e)) : { i: this.mia.i % this.temas.length, seg: this.mia.seg }; this.carga(id, p.i, p.seg)
  }
  carga(id, i, seg) {
    const el = this.el, c = this.audio.ctx; this.puesta = id; this.i = i; this.quieta = false; this.g.gain.cancelScheduledValues(c.currentTime); this.g.gain.value = 0
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null } el.src = id === 'mia' ? (this.url = URL.createObjectURL(this.temas[i])) : `assets/radio/${this.lista[i].f}.m4a`
    el.onloadedmetadata = () => { if (seg > 1 && seg < el.duration - 1) el.currentTime = seg }; this.arranca(); this.pinta(); const t = this.lista[i]; if (this.suena) this.rotulo?.({ n: this.emisora.n, f: this.emisora.f, t: t.t, a: t.a === NOSOTROS ? '' : t.a })
  }
  arranca() {
    if (this.quieta) { this.quieta = false; const e = this.emisora; if (e.temas) this.desfase[e.id] = empieza(e, this.i) + this.el.currentTime - reloj() } // tras una pausa sigue donde estaba
    this.insiste = performance.now() + 1500; this.el.play().catch((e) => { if (e.name === 'NotAllowedError') this.frenada = true })
  }
  avanza() {
    const n = this.lista.length; if (!n) return; const e = this.emisora, i = ((this.puesta === e.id ? this.i : e.temas ? enAntena(e, this.hora(e)).i : this.mia.i) + 1) % n
    if (e.temas) this.desfase[e.id] = empieza(e, i) - reloj(); else this.mia = { i, seg: 0 }
    if (this.puesta === e.id && this.el && !this.quieta) this.carga(e.id, i, 0); else this.puesta = null
  }
  falla() {
    if (++this.malas < Math.min(3, this.lista.length)) return this.avanza()
    this.malas = 0; this.apaga(); if (this.id === 'mia') { this.avisa('Esas canciones no se pueden abrir'); return this.pon('off', false) } this.sinSenal = performance.now() + 20000; this.avisa('La radio se ha quedado sin señal')
  }
  calla() { if (!this.puesta || this.quieta) return; if (this.puesta !== this.id) return this.apaga(); this.quieta = true; this.g.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.03); this.el.pause(); if (this.puesta === 'mia') this.mia.seg = this.el.currentTime }
  apaga() { if (!this.puesta) return; if (this.puesta === 'mia') this.mia.seg = this.el.currentTime; this.puesta = null; this.el.pause(); this.g.gain.value = 0 }
  ruido() {
    const c = this.audio.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), v = 0.16 * this.opt.volRadio
    if (!this.nieve) { const n = c.sampleRate * 0.5, q = (this.nieve = c.createBuffer(1, n, c.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i * 0.004)) }
    s.buffer = this.nieve; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(3800, t + 0.32); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setTargetAtTime(0, t + 0.2, 0.06); s.connect(b).connect(g).connect(this.audio.master); s.start(t); s.stop(t + 0.5)
  }
}
