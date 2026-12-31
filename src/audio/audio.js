// Mezcla: exterior (escape abierto y eco del valle) e interior (cabina, admisión y rumor)
const BANKS = ['abarth', 'i30n', 'focus', 'giulietta', 'a3', 'i20', 'espace']
export class CarAudio {
  constructor() { this.vol = 0.8; this.ready = false }
  resume() {
    const c = this.ctx
    if (c && (c.state === 'suspended' || c.state === 'interrupted')) c.resume().catch(e => console.warn('Audio suspendido:', e))
  }
  async start(spec) {
    this.want = spec
    if (!this.boot) {
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })
      this.boot = (async () => {
        try { await c.audioWorklet.addModule('src/audio/synth.js') }
        catch {
          await new Promise(resolve => setTimeout(resolve, 300))
          await c.audioWorklet.addModule('src/audio/synth.js?retry=1')
        }
        this.build()
      })().catch(e => {
        this.boot = this.ctx = null
        c.close().catch(() => {})
        throw e
      })
    }
    this.resume() // dentro del gesto del usuario, antes de esperar a la red
    await this.boot
    if (this.want !== spec) return
    if (this.spec === spec && this.ready) return this.samples(spec, this.node)
    if (this.node) {
      this.node.port.postMessage({ stop: true })
      this.node.disconnect()
      this.node.port.close()
      this.splitter.disconnect()
    }
    this.ready = false; this.torch(spec.pilot)
    const c = this.ctx, n = (this.node = new AudioWorkletNode(c, 'motor', { numberOfInputs: 0, outputChannelCount: [5], processorOptions: { ...spec.sound, top: spec.limit, ev: !!spec.ev } })), s = this.splitter = c.createChannelSplitter(5); this.spec = spec; this.post.gain.value = spec.sound.loud ? 1.4 : 1; if (spec.party) this.prepare(spec.party); n.connect(s); s.connect(this.ex, 0); s.connect(this.en, 1); s.connect(this.ty, 2); s.connect(this.wi, 3); s.connect(this.im, 4); this.ready = true
    n.port.onmessage = (e) => { if (e.data.bad) return console.warn('Audio no válido:', e.data.bad); this.flame = Math.max(this.flame || 0, e.data) }; this.samples(spec, n)
    n.onprocessorerror = () => {
      if (this.node !== n) return
      this.ready = false
      if (this.lastRestart && performance.now() - this.lastRestart < 3000) return
      this.lastRestart = performance.now()
      this.start(spec).catch(console.warn)
    }
  }
  // Piezas de los modos especiales: se calculan en segundo plano al elegir el coche que las usa
  prepare(ids) {
    const P = this.pieces ||= {}, sr = this.ctx.sampleRate, save = ({ id, ch, b }) => { if (!b) { b = this.ctx.createBuffer(ch.length, ch[0].length, sr); ch.forEach((c, i) => b.copyToChannel(c, i)) } P[id] = b; const q = this.late; if (q?.id === id) { this.late = null; if (performance.now() - q.t < 2500) this.shot(id, q.g, q.rate) } }; ids = ids.filter((id) => !(id in P))
    if (ids.includes('polvora')) { P.polvora = null; ids = ids.filter((id) => id !== 'polvora'); fetch('assets/audio/polvora.mp3').then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }).then((b) => this.ctx.decodeAudioData(b)).then((b) => save({ id: 'polvora', b })).catch((e) => { delete P.polvora; console.warn('Sin grito:', e) }) } // nota de voz real (tools/grito.py)
    if (!ids.length) return; for (const id of ids) P[id] = null
    const here = () => import('./juerga.js').then((m) => ids.forEach((id) => P[id] || save({ id, ch: m.PIEZAS[id](sr) }))).catch((e) => console.warn('Sin sonidos del modo:', e))
    try { const w = new Worker(new URL('./juerga.js', import.meta.url), { type: 'module' }); let n = 0; w.onmessage = (e) => { save(e.data); if (++n === ids.length) w.terminate() }; w.onerror = () => { w.terminate(); here() }; ids.forEach((id) => w.postMessage({ id, sr })) } catch { here() }
  }
  // frases sueltas en mp3: se piden al entrar en la misión y luego suenan con shot()
  frases(ids) { if (!this.ctx) return; const P = this.pieces ||= {}; for (const id of ids) if (!(id in P)) { P[id] = null; fetch(`assets/audio/${id}.mp3`).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }).then((b) => this.ctx.decodeAudioData(b)).then((b) => { P[id] = b; const q = this.late; if (q?.id === id) { this.late = null; if (performance.now() - q.t < 900) this.shot(id, q.g, q.rate) } }).catch((e) => { delete P[id]; console.warn('Sin la frase', id, e) }) } }
  shot(id, g = 1, rate = 1) { const b = this.pieces?.[id]; if (!b || !this.ready) { this.late = { id, g, rate, t: performance.now() }; return false } const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const q = this.ctx.createGain(); q.gain.value = g; s.connect(q).connect(this.master); s.start(); return true }
  // la voz de alguien: una cada vez, la nueva corta a la anterior
  voz(id, g = 1.5, n = 0) { this.calla(); const b = this.pieces?.[id]; if (!b || !this.ready) { if (n < 12) this.espera = setTimeout(() => this.voz(id, g, n + 1), 120); return false } const s = this.ctx.createBufferSource(), q = this.ctx.createGain(); s.buffer = b; q.gain.value = g; s.connect(q).connect(this.master); s.start(); this.boca = { s, q }; s.onended = () => { if (this.boca?.s === s) this.boca = null }; return true }
  calla() { clearTimeout(this.espera); const b = this.boca; if (!b) return; this.boca = null; const t = this.ctx.currentTime; b.q.gain.setTargetAtTime(0, t, 0.03); b.s.stop(t + 0.15) }
  // música del modo: entra de golpe pasados `wait` segundos y se apaga al quitarlo. gas abre el filtro
  music(on, gas = 1, inside = false, wait = 0) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime
    if (on && !this.mu && this.pieces?.techno) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.pieces.techno; s.loop = true; f.type = 'lowpass'; f.frequency.value = 16000; g.gain.value = 0.86; s.connect(f).connect(g).connect(this.master); s.start(t + wait); this.mu = { s, f, g, at: t + wait } }
    const m = this.mu; if (!m) { this.duck = 0; return } if (!on) { m.g.gain.setTargetAtTime(0, t, 0.12); m.s.stop(t + 0.9); this.mu = null; this.duck = 0; return }
    this.duck = 1; m.f.frequency.setTargetAtTime(inside ? 9000 : 2600 + 13000 * gas, t, 0.08)
  }
  samples(spec, node) {
    this.load('efx', node, 'efx')
    const b = spec.bank || spec.id
    if (BANKS.includes(b)) this.load(b, node, 'bank')
  }
  build() {
    const c = this.ctx, g = (v = 1) => { const q = c.createGain(); q.gain.value = v; return q }, f = (type, fr, q = 0.7, gain = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = fr; b.Q.value = q; b.gain.value = gain; return b }
    this.ex = g(); this.en = g(); this.ty = g(); this.wi = g(); this.im = g(); this.rec = g(0); this.master = g(this.vol); const comp = c.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16; this.post = g(1); this.master.connect(comp).connect(this.post); const lim = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)) } lim.curve = cv; const half = g(0.5); this.post.connect(half).connect(lim).connect(c.destination)
    this.exF = f('lowpass', 16000); this.exB = f('peaking', 105, 1.1, 0); this.enF = f('lowpass', 15000); this.tyF = f('lowpass', 15000); this.wiF = f('lowpass', 9000); this.pan = c.createStereoPanner(); this.exG = g(1); this.enG = g(1); this.tyG = g(1); this.wiG = g(1); this.imG = g(1)
    this.ex.connect(this.exF); this.rec.connect(this.exF); this.exF.connect(this.exB).connect(this.exG).connect(this.pan).connect(this.master); this.en.connect(this.enF).connect(this.enG).connect(this.master); this.ty.connect(this.tyF).connect(this.tyG).connect(this.master); this.wi.connect(this.wiF).connect(this.wiG).connect(this.master); this.im.connect(this.imG).connect(this.master)
    const n = c.sampleRate * 1.5, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; l += ((Math.random() * 2 - 1) - l) * (0.45 * Math.exp(-t * 2) + 0.04); d[i] = l * (Math.exp(-t * 5.2) * 0.6 + (Math.abs(t - 0.19 - k * 0.03) < 0.015 ? 0.6 : 0) + (Math.abs(t - 0.43) < 0.03 ? 0.3 : 0)) } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = g(0.3); this.exG.connect(this.rev); this.imG.connect(this.rev); this.rev.connect(this.revG).connect(this.master)
  }
  async load(id, node, as) { // grabaciones reales: ciclos de motor (tools/motor.py) y efectos (tools/efectos.py)
    const cache = this.banks ||= new Map()
    const requested = node.requested ||= new Set()
    if (requested.has(id)) return
    requested.add(id)
    for (let attempt = 0; attempt < 3 && node === this.node; attempt++) {
      if (!cache.has(id)) cache.set(id, this.readBank(id).catch(e => { cache.delete(id); throw e }))
      try {
        const bank = await cache.get(id)
        if (node === this.node) node.port.postMessage({ [as]: bank })
        return
      } catch (e) {
        if (attempt === 2) console.warn('Falta una grabación:', id, e)
        else await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)))
      }
    }
    requested.delete(id)
  }
  async readBank(id) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    try {
      const r = await fetch(`assets/audio/${id}.bin`, { signal: controller.signal })
      if (!r.ok) throw new Error(r.status)
      const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true)
      const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))
      const q = new Int16Array(b, 4 + n), pcm = new Float32Array(q.length)
      for (let i = 0; i < q.length; i++) pcm[i] = q[i] / 32768
      return { ...h, pcm }
    } finally { clearTimeout(timer) }
  }
  update(car, view, dist, pan, on = 1) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime, set = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k), W = car.wheels, inside = view === 'in', sl = W.map((w) => { const e = Math.max(0, w.sig - 0.82), sp = Math.min(1, w.slip / 3.2); return w.hit && w.surf === 0 ? Math.min(1, e * 0.85) * sp * Math.min(1.25, w.fz / 4200) : 0 }), gr = W.reduce((a, w) => a + (w.hit && w.surf ? 0.18 + w.surf * 0.07 : 0), 0)
    const m = { rpm: car.rpm, load: Math.max(0.02, car.throttle) * (0.62 + 0.38 * car.boost), boost: car.boost, slip: sl, sig: Math.max(...W.map((w) => Math.min(4, w.sig))), speed: Math.hypot(...car.v), power: car.power || 0, gravel: Math.min(1, gr), scrape: car.scrape || 0, health: car.health.engine, on, bufa: car.bufa || 0, puff: car.puff || 0, bov: car.bov > 0.3 ? car.bov : 0, pop: car.pop }; car.bov = 0; car.pop = 0; car.puff = 0
    if (car.hits?.length) { const h = car.hits.reduce((a, b) => (b[0] > a[0] ? b : a)); m.hit = h[0]; m.kind = h[4]; if (h[0] > 7) m.glass = 1; car.hits.length = 0 } this.node.port.postMessage(m)
    if (this.to) { set(this.to.g.gain, 0.055 + 0.05 * car.throttle + 0.10 * (car.kick || 0)); set(this.to.f.frequency, 2200 + 1500 * car.throttle + 1800 * (car.kick || 0)) }
    const at = inside ? 1 : 1 / Math.max(1, dist / 5); set(this.exF.frequency, inside ? (this.spec.sound.loud ? 1500 : 820) : 15500 / (1 + dist / 60)); set(this.exB.gain, inside ? 7 : 2); set(this.exG.gain, (inside ? 0.62 : view === 'hood' ? 0.55 : 0.98) * at * (this.duck ? 0.5 : 1)); set(this.enF.frequency, inside ? 3300 : 15000); set(this.enG.gain, (inside ? 0.9 : view === 'hood' ? 1.0 : 0.42) * at); set(this.tyF.frequency, inside ? 1500 : 14000); set(this.tyG.gain, (inside ? 0.62 : 0.8) * at); set(this.wiG.gain, inside ? 0.32 : view === 'hood' ? 0.55 : 0.28); set(this.wiF.frequency, inside ? 900 : 6000); set(this.imG.gain, inside ? 0.95 : at); set(this.revG.gain, inside ? 0.03 : 0.26 + Math.min(0.5, dist / 60)); set(this.pan.pan, inside ? 0 : pan || 0); set(this.master.gain, this.vol)
  }
  one(name, g = 1) { if (this.ready) this.node.port.postMessage({ one: { spring: 'muelle' }[name] || name, g: Math.min(1, g) * 0.6 }) }
  // el reventón del Battle Bus: golpe grave y ruido que se apaga
  boom() { if (!this.ready) return; const c = this.ctx, t = c.currentTime, n = c.sampleRate * 1.6, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 6.5); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), h = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(180, t + 1.2); g.gain.value = 0.7; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.5); h.gain.setValueAtTime(0.7, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.7); s.connect(f).connect(g).connect(this.master); o.connect(h).connect(this.master); s.start(t); o.start(t); o.stop(t + 0.75) }
  // disparador de una cámara de fotos: dos golpes secos de ruido
  clic() { if (!this.ready) return; const c = this.ctx, n = Math.round(c.sampleRate * 0.03), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; for (const [t, v] of [[0, 0.5], [0.09, 0.32]]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8; g.gain.value = v; s.connect(f).connect(g).connect(this.master); s.start(c.currentTime + t) } }
  chime() { if (!this.ready) return; const c = this.ctx, t = c.currentTime; for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(), a = t + 0.15 + i * 0.42; o.frequency.value = 988; o.type = 'triangle'; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.22, a + 0.01); g.gain.exponentialRampToValueAtTime(0.001, a + 0.38); o.connect(g).connect(this.master); o.start(a); o.stop(a + 0.4) } }
  // Coche que persigue: motor diésel por detrás y claxon de dos tonos, según la distancia y el lado
  foe(on, d, pan, rpm, gas, horn, inside) {
    if (!this.ready || (!on && !this.fo)) return; const c = this.ctx, t = c.currentTime, set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k)
    if (!this.fo) { const g = (v) => { const q = c.createGain(); q.gain.value = v; return q }, o = (type, f, to) => { const q = c.createOscillator(); q.type = type; q.frequency.value = f; q.connect(to); q.start(); return q }, F = this.fo = { out: g(0), mix: g(1), eng: g(0.5), horn: g(0), lp: c.createBiquadFilter(), hp: c.createBiquadFilter(), pan: c.createStereoPanner() }; F.lp.type = 'lowpass'; F.hp.type = 'bandpass'; F.hp.frequency.value = 1150; F.hp.Q.value = 0.5; F.a = o('sawtooth', 30, F.eng); F.b = o('square', 60, F.eng); F.c = o('sawtooth', 415, F.horn); F.d = o('sawtooth', 523, F.horn); F.eng.connect(F.lp).connect(F.mix); F.horn.connect(F.hp).connect(F.mix); F.mix.connect(F.pan).connect(F.out).connect(this.master) }
    const F = this.fo, h = rpm / 60; set(F.a.frequency, h); set(F.b.frequency, h * 2.01); set(F.lp.frequency, (240 + rpm * 0.12 + gas * 500) * (inside ? 0.5 : 1)); set(F.horn.gain, horn ? 0.55 : 0, 0.012); set(F.pan.pan, pan); set(F.out.gain, on ? (inside ? 0.2 : 0.34) / Math.max(1, d / 7) : 0)
  }
  // Soplete: el siseo de la llama del Golfito, que no se apaga
  torch(on) {
    if (!on) { if (this.to) { this.to.s.stop(); this.to.g.disconnect(); this.to = null } return } if (this.to) return
    const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; l += (Math.random() * 2 - 1 - l) * 0.5; d[i] = l * (0.72 + 0.16 * Math.sin(t * 17) + 0.12 * Math.sin(t * 29)) }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; h.type = 'highpass'; h.frequency.value = 240; g.gain.value = 0.02; s.connect(f).connect(h).connect(g).connect(this.ex); s.start(); this.to = { s, f, g }
  }
  mute(v) { if (this.master) this.master.gain.setTargetAtTime(v ? 0 : this.vol, this.ctx.currentTime, 0.05) }
}
