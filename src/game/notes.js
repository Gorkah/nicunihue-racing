// Notas del copiloto a partir de la curvatura real de la carretera. 6 = casi a fondo, 1 = muy lenta.
export function paceNotes(road, a, b, dir) {
  const out = [], n = road.n, C = (i) => road.curv[Math.max(0, Math.min(n - 1, i))] * dir; let i = Math.round(a / 2); const end = Math.round(b / 2), st = dir
  while (dir > 0 ? i < end : i > end) {
    if (Math.abs(C(i)) < 1 / 230) { i += st; continue } const sg = Math.sign(C(i)), s0 = i; let pk = 0, ang = 0, gap = 0, e = i, first = 0, last = 0, len = 0; while ((dir > 0 ? i < end : i > end) && gap < 5) { const c = C(i) * sg; if (c > 1 / 260) { gap = 0; e = i; pk = Math.max(pk, c); ang += c * 2; len++; if (len < 9) first += c / 8; last = last * 0.86 + c * 0.14 } else if (c < -1 / 300) break; else gap++; i += st }
    if (ang < 0.16) continue; const R = 1 / pk; let g = R < 19 ? 1 : R < 28 ? 2 : R < 42 ? 3 : R < 65 ? 4 : R < 105 ? 5 : 6; const L = Math.abs(e - s0) * 2, hair = R < 22 && ang > 2.0; out.push({ s: s0 * 2, e: e * 2, right: sg > 0, g, R, L, ang, hair, long: ang > 1.35 && !hair && L > 75, cierra: last > first * 1.6 && g < 6 && L > 40, abre: first > last * 2 && g < 5 && L > 40 })
  }
  out.forEach((q, j) => { const r = out[j + 1]; q.next = r ? Math.abs(r.s - q.e) : 999 }); return out
}
const NUM = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']
export function say(q) { const d = q.right ? 'derecha' : 'izquierda'; let t = q.hair ? `horquilla ${d}` : `${d} ${NUM[q.g]}`; if (q.long) t += ' larga'; if (q.cierra) t += ' cierra'; else if (q.abre) t += ' abre'; if (q.next < 28) t += ', y'; else if (q.next > 90 && q.next < 900) t += `, ${Math.round(q.next / 50) * 50}`; return t }
export class CoDriver {
  constructor() { this.on = true; this.q = [] ; const v = () => { const a = speechSynthesis.getVoices().filter((x) => /^es/i.test(x.lang)); this.voice = a.find((x) => x.lang === 'es-ES' && /m[oó]nica|jorge|marisol/i.test(x.name)) || a.find((x) => x.lang === 'es-ES') || a[0] }; if (window.speechSynthesis) { v(); speechSynthesis.addEventListener?.('voiceschanged', v) } }
  speak(t, urgent) { if (!this.on || !window.speechSynthesis || !this.voice) return; if (urgent || speechSynthesis.pending) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = this.voice; u.lang = this.voice.lang; u.rate = 1.32; u.volume = 0.95; speechSynthesis.speak(u) }
  // voz de Pico: solo si el dispositivo tiene una masculina en español; si no, bastan los subtítulos
  amigo(t, sigue) { if (!this.on || !window.speechSynthesis) return; const v = speechSynthesis.getVoices().filter((x) => x.lang.replace('_', '-') === 'es-ES' && /jorge|pablo|[aá]lvaro|enrique|diego|carlos/i.test(x.name))[0]; if (!v) return; if (!sigue) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = 1.12; u.pitch = 0.95; speechSynthesis.speak(u) }
  // quien presenta en la radio: otra voz que la del copiloto, si la hay
  locuta(t) { if (!this.on || !window.speechSynthesis || !this.voice) return; const v = speechSynthesis.getVoices().filter((x) => /^es/i.test(x.lang) && x.name !== this.voice.name && !/^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|abuel)/i.test(x.name)), u = new SpeechSynthesisUtterance(t); u.voice = v.find((x) => x.lang.replace('_', '-') === 'es-ES') || v[0] || this.voice; u.lang = u.voice.lang; u.rate = 1.1; u.pitch = 1.05; u.volume = 0.8; speechSynthesis.speak(u) }
  stop() { window.speechSynthesis?.cancel() }
}
