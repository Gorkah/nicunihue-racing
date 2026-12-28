// Teclado, mando/volante y táctil
export class Input {
  constructor() {
    this.k = {}; this.gas = this.brake = this.steer = this.hand = 0; this.on = {}; this.touch = { gas: 0, brake: 0, steer: 0, hand: 0 }; this.pad = {}; const stop = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,select')) return; if (stop.includes(e.code) && !document.body.classList.contains('menu')) e.preventDefault(); if (!e.repeat) { this.k[e.code] = 1; this.on.key?.(e.code, e) } }); addEventListener('keyup', (e) => (this.k[e.code] = 0)); addEventListener('blur', () => (this.k = {}))
  }
  update(dt) {
    const k = this.k, t = this.touch; let g = k.ArrowUp || k.KeyW ? 1 : 0, b = k.ArrowDown || k.KeyS ? 1 : 0, s = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0), h = k.Space ? 1 : 0, analog = false
    const P = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.axes.length > 1); if (P) { const x = P.axes[0], v = (i) => P.buttons[i]?.value || 0, dz = Math.abs(x) < 0.07 ? 0 : ((Math.abs(x) - 0.07) / 0.93) * Math.sign(x), act = Math.abs(dz) + v(7) + v(6) > 0.02; if (act) this.padT = 3; if ((this.padT = (this.padT || 0) - dt) > 0) { s = Math.sign(dz) * Math.pow(Math.abs(dz), 1.6); analog = true; g = Math.max(g, v(7)); b = Math.max(b, v(6)); h = Math.max(h, v(0)) } for (const [i, c] of [[5, 'up'], [4, 'down'], [3, 'cam'], [1, 'reset'], [9, 'pause'], [12, 'bufa'], [2, 'back']]) { const d = v(i) > 0.5; if (d && !this.pad[i]) this.on.act?.(c); this.pad[i] = d } this.padObj = P }
    if (t.active) { g = Math.max(g, t.gas); b = Math.max(b, t.brake); h = Math.max(h, t.hand); if (t.steer) { s = t.steer; analog = true } }
    const to = (a, v, u, d) => a + Math.max(-d * dt, Math.min(u * dt, v - a)); this.gas = analog && g ? g : to(this.gas, g, 5, 9); this.brake = analog && b ? b : to(this.brake, b, 4.2, 9); this.steer = analog ? s : s; this.hand = h; this.analog = analog
  }
  rumble(a, ms = 80) { this.padObj?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, a * 0.7) }) }
}
