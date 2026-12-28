// Banco de ciclos reales: encadena vueltas completas del motor grabado, fundiendo cada ciclo con el siguiente
class Bank {
  constructor(b, n) {
    this.n = n || 4; this.pcm = b.pcm; this.c = b.cycles; this.sr = b.sr; this.pops = b.pops; this.pp = b.pp; this.v = [0, 1].map((k) => { const l = this.c.map((q, i) => i).filter((i) => this.c[i][3] === k).sort((a, b) => this.c[a][2] - this.c[b][2]); return { l, r: l.map((i) => this.c[i][2]), cur: l[0], old: l[0], g: 1, go: 1 } }); this.ph = 0
  }
  pick(v, rpm) {
    const c = this.c; v.old = v.cur; v.go = v.g; v.g = 0.94 + Math.random() * 0.12; if (!c[v.cur][4] && c[v.cur + 1] && Math.abs(c[v.cur + 1][2] / rpm - 1) < 0.035 && Math.random() < 0.93) { v.cur++; return }
    let a = 0, b = v.r.length; while (a < b) { const m = (a + b) >> 1; v.r[m] < rpm ? (a = m + 1) : (b = m) } let i = a, j = a - 1; const w = []; while (w.length < 9 && (i < v.r.length || j >= 0)) { const di = i < v.r.length ? v.r[i] / rpm - 1 : 9, dj = j >= 0 ? 1 - v.r[j] / rpm : 9; if (Math.min(di, dj) > 0.03 && w.length > 3) break; w.push(di < dj ? v.l[i++] : v.l[j--]) }
    // sin saltar de una grabación a otra a cada vuelta: cambia el timbre y se nota el corte
    const own = w.filter((k) => c[k][5] === c[v.cur][5] && k !== v.cur), W = own.length && Math.random() < 0.95 ? own : w; let n = W[(Math.random() * W.length) | 0]; if (n === v.old && w.length > 1) n = w[(w.indexOf(n) + 1) % w.length]; v.cur = n
  }
  read(p) { const k = p | 0, f = p - k, a = this.pcm; return (a[k] || 0) * (1 - f) + (a[k + 1] || 0) * f }
  // Un ciclo a otras vueltas: se acercan las explosiones y se conserva el timbre del escape, en vez de acelerar la cinta
  at(q, ph) {
    const k = this.rpm / q[2], e = k > 1.06 ? k / 1.06 : k < 0.94 ? k / 0.94 : 1; if (e === 1) return this.read(q[0] + ph * q[1])
    const s = Math.max(0.5, Math.min(1.5, e ** -0.65)), x = ph * this.n, j = Math.floor(x), u = x - j, P = q[1] / this.n, w = 0.5 - 0.5 * Math.cos(Math.PI * u); return this.read(q[0] + (j + u * s) * P) * (1 - w) + this.read(q[0] + (j + 1 + (u - 1) * s) * P) * w
  }
  voice(v) { const x = this.at(this.c[v.cur], this.ph) * v.g; if (this.ph > 0.32) return x; const w = this.ph / 0.32, s = w * w * (3 - 2 * w); return x * s + this.at(this.c[v.old], 1 + this.ph) * v.go * (1 - s) }
  next(rpm) { this.rpm = rpm; this.ph += rpm / 120 / sampleRate; if (this.ph >= 1) { this.ph -= 1; this.pick(this.v[0], rpm); this.pick(this.v[1], rpm) } }
}
// Efectos grabados: bucles (derrape, grava, rodadura, motor eléctrico) y golpes sueltos (chapa, cristal, muelle)
class Efx {
  constructor(b) { this.pcm = b.pcm; this.k = b.sr / sampleRate; this.c = b.clips; this.pos = {}; this.sh = [] }
  read(p) { const k = p | 0, f = p - k, a = this.pcm; return a[k] * (1 - f) + (a[k + 1] || 0) * f }
  loop(id, name, i, rate) { const q = this.c[name][i]; let p = this.pos[id] ?? Math.random() * q[1]; p += rate * this.k; if (p >= q[1] - 1) p -= q[1] - 1; this.pos[id] = p; return this.read(q[0] + p) }
  play(name, g, rate) { const L = this.c[name], q = L[(Math.random() * L.length) | 0]; if (this.sh.length > 9) this.sh.shift(); this.sh.push({ a: q[0], n: q[1] - 2, p: 0, r: rate * this.k, g }) }
  shots() { let y = 0, end = false; for (const q of this.sh) { y += this.read(q.a + q.p) * q.g; q.p += q.r; if (q.p >= q.n) end = true } if (end) this.sh = this.sh.filter((q) => q.p < q.n); return y }
}
// Motor sintetizado: cada cilindro lanza su pulso, recorre su colector y resuena en la línea de escape.
const TAU = Math.PI * 2, tanh = Math.tanh
class Bq { constructor() { this.a = this.b = 0 } bp(x, f, q) { const g = Math.tan((Math.PI * Math.min(f, 15000)) / sampleRate), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; return v1 * k } }
class Delay { constructor(n) { this.b = new Float32Array(n); this.i = 0 } push(x) { this.b[this.i] = x; this.i = (this.i + 1) % this.b.length } get(d) { const n = this.b.length, p = this.i - d + n * 2, k = Math.floor(p), f = p - k; return this.b[k % n] * (1 - f) + this.b[(k + 1) % n] * f } }
class Engine extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.bangs = []; this.shots = []; this.lift = 9; this.puff = 0; this.th = 0; this.thp = 0; this.s = { pipe: 1, header: 0.1, rough: 0, bass: 0, bright: 0, whistle: 0, induct: 0, uneven: 0, ...o.processorOptions }; const s = this.s, n = s.cyl; this.ph = 0; this.p = { rpm: 900, load: 0, boost: 0, on: 1, bov: 0, pop: 0, slip: [0, 0, 0, 0], sig: 0, speed: 0, power: 0, gravel: 0, scrape: 0, wind: 0, health: 1, hit: 0 }; this.t = { ...this.p }; this.port.onmessage = (e) => { const d = e.data; if (d.stop) { this.stopped = true; this.port.close(); return } if (d.bank) { this.bank = new Bank(d.bank, s.cyl); return } if (d.efx) { this.fx = new Efx(d.efx); return } if (d.one) { if (this.fx) this.fx.play(d.one, d.g, 0.85 + Math.random() * 0.35); return } if (d.bang) this.bangs.push([0, d.bang]); if (d.puff) this.puff = 1; if (d.bov) this.bov = d.bov; if (d.pop) { this.popN = Math.round(1 + d.pop * 7 * Math.random()); this.popT = Math.min(this.popT, 0.012); this.popL = d.pop }; if (d.hit) { this.hit = Math.max(this.hit || 0, d.hit); this.hitT = 0; this.hk = d.kind; const F = this.fx; if (F) { const h = Math.min(1.3, d.hit / 11), soft = d.kind === 'ground' ? 0.3 : d.kind === 'tree' ? 0.7 : 1; F.play('chapa', h * soft, 0.5 + Math.random() * 0.25); if (d.hit > 5) F.play('chapa', h * soft * 0.6, 0.8 + Math.random() * 0.4) } } if (d.glass && this.fx) { this.fx.play('cristal', 0.9, 0.9 + Math.random() * 0.2); this.fx.play('cristal', 0.5, 0.75) } for (const k in d) if (typeof d[k] !== 'number' || Number.isFinite(d[k])) this.t[k] = d[k] }
    this.off = []; for (let i = 0; i < n; i++) this.off.push((i + s.uneven * 0.12 * (i % 2 ? 1 : -1) * (i > 1 ? 0.6 : 1)) / n); this.hd = []; this.amp = []; for (let i = 0; i < n; i++) { this.hd.push(new Delay(2048)); this.amp.push(1) }
    this.pipe = new Delay(8192); this.pipe2 = new Delay(4096); this.lpA = this.lpB = this.dc = this.dcx = this.mf = this.mf2 = 0; this.f = Array.from({ length: 22 }, () => new Bq()); this.last = new Array(n).fill(0); this.tsp = 0; this.tph = 0; this.sq = [0, 0, 0, 0]; this.w = 0; this.popN = 0; this.popT = 0; this.pe = 0; this.hitT = 9; this.env = 0
  }
  process(_, [out]) {
    if (this.stopped) return false
    const s = this.s, p = this.p, t = this.t, n = s.cyl, N = out[0].length, sr = sampleRate, f = this.f, dt = 1 / sr
    for (let i = 0; i < N; i++) {
      const k = 0.0009; p.rpm += (t.rpm - p.rpm) * 0.0022; p.load += (t.load - p.load) * 0.0016; p.boost += (t.boost - p.boost) * k; p.speed += (t.speed - p.speed) * k; p.power += (t.power - p.power) * 0.002; p.sig += (t.sig - p.sig) * 0.0012; p.gravel += (t.gravel - p.gravel) * k; p.scrape += (t.scrape - p.scrape) * 0.003
      const w = Math.random() * 2 - 1; this.w += (w - this.w) * 0.12; const rn = p.rpm / 6500, L = p.load; this.ph += (p.rpm / 120) * dt; if (this.ph >= 1) this.ph -= 1
      // --- pulsos de escape
      let col = 0, act = 0
      for (let c = 0; c < n; c++) {
        let a = this.ph - this.off[c]; a -= Math.floor(a); if (a < this.last[c]) { const mis = Math.random() > 0.965 + 0.035 * p.health - (1 - p.health) * 0.18 ? 0.35 : 1; this.amp[c] = (1 + (Math.random() - 0.5) * (0.16 + s.rough * 0.5 * (1 - rn * 0.6)) * (1.25 - L)) * mis } this.last[c] = a
        // válvula abierta ~240° de 720°: golpe inicial más expulsión
        const wd = 0.33; let x = 0; if (a < wd) { const q = a / wd; x = Math.pow(q, 0.35) * Math.exp(-q * (5.2 - 1.8 * rn)) * 2.7 - 0.24 * Math.sin(q * Math.PI) } act = Math.max(act, x)
        const e = x * this.amp[c] * (0.36 + 0.64 * L - 0.2 * rn * (1 - L)) * (1 + (0.32 - 0.12 * rn) * w * (0.3 + L)); this.hd[c].push(e); col += this.hd[c].get(((s.header * (1 + 0.16 * c * s.uneven * 2)) / 540) * sr + 1)
      }
      // petardeo al levantar
      // al soltar gas la mezcla sigue ardiendo en el escape: ráfaga densa que se va apagando
      this.lift = p.load > 0.22 ? 0 : this.lift + dt; let fire1 = 0; if (this.popN > 0 && (this.popT -= dt) < 0) { this.popN--; this.popT = 0.016 + Math.random() * Math.random() * 0.16; fire1 = 0.55 + Math.random() * 0.75 * (this.popL || 1) }
      if (s.pops > 0.5 && this.lift > 0.05 && this.lift < 2.6 && p.rpm > 2300 && Math.random() < dt * (s.loud ? 6.5 : 13) * (s.pops - 0.35) * Math.exp(-this.lift / 0.95) * Math.min(1, (p.rpm - 2200) / 1800)) fire1 = 0.35 + Math.random() * 0.75
      const big = fire1 && s.loud && Math.random() < 0.3 ? 1 : 0 // escape gigante: de vez en cuando, un cañonazo
      if (fire1 && s.pops > 0.05) { const B = this.bank; if (B?.pops.length) { const q = B.pops[(Math.random() * B.pops.length) | 0]; if (this.shots.length < 7) this.shots.push({ a: q[0], n: q[1], p: 0, r: (B.sr / sr) * B.pp * (0.8 + Math.random() * 0.42) * (s.loud ? (big ? 0.42 : 0.72) : 1), g: fire1 * s.pops * (big ? 1.6 : 1) }) } else this.pe = fire1; this.th = Math.max(this.th, fire1 * s.pops); this.thp = 0; if (fire1 > (s.loud ? 0.5 : 0.75)) this.port.postMessage(fire1 + big * 0.6) }
      let shot = 0; if (this.shots.length) { for (const q of this.shots) { shot += this.bank.read(q.a + q.p) * q.g; q.p += q.r } if (this.shots[0].p >= this.shots[0].n - 2) this.shots.shift(); this.shots = this.shots.filter((q) => q.p < q.n - 2) }
      if (this.th > 0.002) { this.thp += (dt * (52 + 70 * this.th)); shot += Math.sin(this.thp * TAU) * this.th * (s.loud ? 0.3 : 0.55); this.th *= 0.99955 }
      if (s.loud) { if (fire1) this.pk = Math.max(this.pk || 0, fire1 * (big ? 1.7 : 1)); this.pk = (this.pk || 0) * 0.99925; if (this.pk > 0.003) shot += (f[14].bp(w, 620, 0.7) * 3.4 + f[15].bp(w, 1900, 0.8) * 2.2) * this.pk } // chasquido seco, que se oye también en altavoces pequeños
      this.pe *= 0.9965; col += this.pe * w * s.pops * 1.7
      // --- línea de escape con reflexión y silenciador
      const D = (s.pipe / 520) * sr, r1 = this.pipe.get(D * 2), r2 = this.pipe2.get(D * 0.71); this.lpA += (r1 - this.lpA) * 0.34; this.lpB += (r2 - this.lpB) * 0.42; const y = col - this.lpA * 0.52 - this.lpB * 0.27; this.pipe.push(y); this.pipe2.push(y)
      const br = 0.05 + s.bright * (0.10 + 0.30 * L + 0.18 * rn); this.mf += (y - this.mf) * br; this.mf2 += (this.mf - this.mf2) * Math.min(1, br * 2.1); this.dc = 0.9965 * (this.dc + this.mf2 - this.dcx); this.dcx = this.mf2
      const fire = (p.rpm / 120) * n, body = f[0].bp(this.dc, 88 + 40 * s.disp / 2, 1.4) * s.bass * 1.7 + f[1].bp(this.dc, 235, 1.6) * 0.75 + f[2].bp(this.dc, 610, 1.3) * 0.5 * s.bright; let ex = tanh((this.dc * 0.72 + body) * (0.95 + 0.85 * L)) * (0.5 + 0.28 * L + 0.26 * rn) + this.pe * w * 0.25 * s.pops
      // --- grabación real: carga y retención a la vez, mezcladas según el gas
      const B = this.bank; if (B) {
        if (p.rpm > 200) B.next(p.rpm); const k = Math.min(1, L * 1.5), rr = p.rpm / (s.top || 6500); let y = B.voice(B.v[1]) * Math.sqrt(k) * (0.62 + 0.72 * L) + B.voice(B.v[0]) * Math.sqrt(1 - k) * 0.6; y *= (0.6 + 0.62 * rr) * 2.5
        const low = Math.max(0, Math.min(1, (B.v[0].r[0] * 0.86 - p.rpm) / 500)); ex = tanh(y * (1 - low * 0.55) * (1 + (t.bufa || 0) * 0.55)) * 0.92 + ex * (0.10 + low * 0.55) } else ex *= 0.62
      if (s.loud) ex = tanh(ex * 1.05 + f[12].bp(ex, 74, 1.1) * 0.7 + f[13].bp(ex, 165, 1) * 0.4) * 0.78 // bote sin silenciador: retumba
      ex = tanh(ex + shot * (s.loud ? 1.7 : 1.5)) * (s.loud || 1)
      // --- admisión, distribución y turbo
      const am = 0.35 + 0.65 * act, ind = f[3].bp(w * am, 210 + 330 * rn, 2.2) * 1.3 + f[4].bp(w * am, 820 + 700 * rn, 1.7) * 0.55, intake = ind * s.induct * (0.08 + L * (0.35 + 0.9 * rn)); const cam = Math.pow(Math.abs(Math.sin(this.ph * Math.PI * n * 2)), 14), mech = f[5].bp(w * cam, 3100, 1.8) * (0.055 + 0.10 * rn) + f[6].bp(w, 1400, 1.2) * 0.022 * (0.4 + rn) + Math.sin(this.ph * TAU * 2 * 11) * 0.007 * rn + (1 - p.health) * f[7].bp(w * cam, 1700, 5) * 0.6
      this.tsp += (p.boost * (0.55 + 0.45 * rn) - this.tsp) * 0.00006; this.tph += ((2600 + 9200 * this.tsp) * dt) % 1; const tw = (Math.sin(this.tph * TAU) * 0.6 + f[8].bp(w, 2600 + 9200 * this.tsp, 14) * 0.9) * s.whistle * this.tsp * this.tsp * 0.075 + f[9].bp(w, 1500 + 1500 * this.tsp, 1.1) * s.turbo * p.boost * L * 0.10
      if (this.bov > 0.01) { this.bov *= 0.99988 } else this.bov = 0; const flut = 0.55 + 0.45 * Math.sin(this.bph = (this.bph || 0) + (TAU * (24 + 14 * this.bov)) / sr), bv = f[10].bp(w, 1500 + 2600 * this.bov, 1.2) * this.bov * this.bov * s.turbo * 0.55 * flut
      // modo bufada: silbido de turbo enorme, soplido por el escape y resoplido al activarlo
      let bu = 0; if (t.bufa > 0 || this.puff > 0.002) { const z = this.tsp, am2 = 0.6 + 0.4 * act; bu = (Math.sin(this.tph * TAU * 0.5) * 0.5 + f[8].b * 0.4) * z * z * 0.16 * (t.bufa || 0) + w * am2 * z * L * 0.07 * (t.bufa || 0); if (this.puff > 0.002) { this.puff *= 0.99996; const e = this.puff; bu += (this.w * 1.7 + w * 0.28) * e * (1 - e) * 2.2 * (0.72 + 0.28 * Math.sin((this.fp = (this.fp || 0) + (TAU * (9 + 16 * e)) / sr))) } ex = tanh(ex + bu * 0.9) }
      const eng = tanh((intake * (B ? 0.75 : 1) + mech * (B ? 0.6 : 1) + tw + bv + bu + f[11].bp(ex, Math.max(60, fire), 1.1) * 0.28) * 1.2)
      const X = this.fx; let ev = 0; if (s.ev && X) { // tracción eléctrica grabada: el tono sube con las vueltas y pesa con la potencia, también al retener
        const pw = Math.min(1, Math.abs(p.power)), a = p.rpm / 1000, q = Math.min(1, a / 1.2); ev = (X.loop('e1', 'zumbido', 0, (90 + a * 118) / 545) * (0.16 + 0.75 * pw) + X.loop('e2', 'zumbido', 0, (60 + a * 262) / 545) * (0.07 + 0.42 * pw) + X.loop('e3', 'zumbido', 0, (40 + a * 59) / 545) * 0.5 * pw) * q * (1 - 0.35 * Math.min(1, a / 16)) * 1.5 }
      // --- neumáticos, grava y aire: grabaciones reales según deslizamiento y velocidad
      const v = p.speed; let sq = 0, roll = 0, wind = 0, grav = 0, scr = 0
      for (let j = 0; j < 2; j++) { const z = Math.max(t.slip[j * 2], t.slip[j * 2 + 1]); this.sq[j] += (z - this.sq[j]) * 0.0007; const g = this.sq[j]; if (X && g > 0.004) { const rt = (j ? 0.84 : 0.97) * (0.9 + 0.2 * Math.min(1, p.sig * 0.45)) * (0.95 + 0.1 * Math.min(1, v / 40)), m = Math.min(1, g * 1.4); sq += (X.loop('s' + j, 'skid', j ? 1 : 3, rt) * (1 - m) + X.loop('t' + j, 'skid', j ? 2 : 0, rt) * m) * Math.pow(g, 0.7) * 2.6 } }
      if (X) {
        if (v > 0.5) { const a = X.loop('r', 'rueda', 0, 0.7 + v / 75), b = X.loop('w', 'rueda', 0, 1.35 + v / 60); roll = a * Math.min(1.1, v / 32) * (1 - p.gravel * 0.7) * 1.5; wind = (f[18].bp(b, 420 + v * 14, 0.5) * 2.4 + f[17].bp(b, 1500 + v * 20, 0.6) * 1.6) * Math.min(1.5, (v / 45) ** 2) * 1.6 }
        if (p.gravel > 0.01) grav = X.loop('g', 'grava', 0, 0.75 + v / 55) * p.gravel * Math.min(1, v / 9) * 3.2
        if (p.scrape > 0.02) { if (Math.random() < p.scrape * dt * 34) X.play('chapa', (0.12 + 0.3 * Math.random()) * Math.min(1, p.scrape * 1.6), 0.8 + Math.random() * 0.9); scr = f[20].bp(w, 1250 + 500 * this.w, 5) * p.scrape * 0.35 }
      }
      // --- golpes: retumbo de chapa, crujido y cristales
      let im = X ? X.shots() * 1.5 : 0; if (this.hitT < 0.8) { const h = Math.min(1.3, this.hit / 11), q = this.hitT; im += (Math.sin(TAU * (46 * q + 1.5 * (1 - Math.exp(-q * 26)))) * 1.1 * Math.exp(-q * 9) + this.w * 1.8 * Math.exp(-q * 17)) * h; this.hitT += dt } else this.hit = 0
      if (!(Math.abs(y) < 50)) { this.pipe.b.fill(0); this.pipe2.b.fill(0); this.lpA = this.lpB = this.mf = this.mf2 = this.dc = this.dcx = 0; for (const q of f) q.a = q.b = 0 }
      if (!Number.isFinite(ex + eng + ev + sq + roll + wind + grav + scr + im)) { ex = ev = sq = roll = wind = grav = scr = im = 0; this.bad = (this.bad || 0) + 1; if (this.bad === 1) this.port.postMessage({ bad: Object.entries({ ex, eng }).join() + JSON.stringify(p) }); for (const q of f) q.a = q.b = q.lp = 0 }
      const on = (this.env += (t.on - this.env) * 0.0004); out[0][i] = (s.ev ? ev * 0.8 : ex) * on; out[1][i] = (s.ev ? ev : eng || 0) * on; out[2][i] = (tanh(sq) * 0.75 + roll + grav) * on; out[3][i] = wind * on; out[4][i] = (scr + tanh(im * 1.3)) * on
    } return true
  }
}
registerProcessor('motor', Engine)
