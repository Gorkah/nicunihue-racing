// Banco del Golfito: 0-70 al instante y luego despacio. En llano, cuestas, mojado y con el volante girado; comprueba también que los demás coches no llevan tirachinas.
import { Car, STEP } from '../src/phys/car.js'
import { CARS } from '../src/cars/specs.js'
const s = CARS.find((c) => c.id === 'golfito'), fails = []
const world = (slope, grip = 1) => { const l = Math.hypot(1, slope), n = [0, 1 / l, slope / l]; return [{ grip, ground: (x, z, g) => { g.h = -z * slope; g.n[0] = 0; g.n[1] = n[1]; g.n[2] = n[2]; g.surf = 0; g.bump = 0 }, obstacles: () => ({ segs: [], circles: [] }) }, n] }
export function run(slope, { grip = 1, secs = 60, steer = 0, spec = s, assist = 1 } = {}) {
  const [w, n] = world(slope, grip), c = new Car(spec, w); c.repair(); c.reset(0, 0, 0, 0, n); c.assist = assist; c.input.gas = 1; const t = {}; let pitch = 0, off = 0
  for (let i = 0; i < 600 * secs; i++) { if (steer) c.input.steer = i > 60 ? steer : 0; c.step(STEP); const k = c.speed * 3.6; for (const q of [30, 50, 70, 80, 90, 100, 110, 120]) if (k >= q) t[q] ??= +(i * STEP).toFixed(2); pitch = Math.max(pitch, Math.asin(-c.R[5] * n[1] - c.R[8] * n[2]) * 57.3); if (c.grounded < 3) off++ }
  return { t, v: c.speed * 3.6, pitch, off: off * STEP, gear: c.gear, x: c.p[0], R: c.R[4] }
}
const say = (n, r) => console.log(n.padEnd(16), `0-30 ${r.t[30]} · 0-50 ${r.t[50]} · 0-70 ${r.t[70]} · 80 ${r.t[80] ?? '—'} · 100 ${r.t[100] ?? '—'} · 120 ${r.t[120] ?? '—'} s · a los 60 s ${r.v.toFixed(0)} km/h en ${r.gear}ª · morro ${r.pitch.toFixed(1)}° · en el aire ${r.off.toFixed(2)} s`)
const L = run(0); say('llano', L); const M = run(0, { grip: 0.72 }); say('mojado', M); const U = run(0.07); say('subida 7 %', U); const W = run(0.12); say('subida 12 %', W); const D = run(-0.06); say('bajada 6 %', D); const A = run(0, { assist: 0 }); say('sin ayudas', A)
if (!(L.t[70] < 1.3)) fails.push('el 0-70 no es casi instantáneo: ' + L.t[70]);
const recovery = L.t[100] - L.t[70]
if (!(recovery > 4 && recovery < 5.3)) fails.push('70-100 fuera del intervalo de 4 a 5,3 s: ' + recovery)
if (!(U.v > 62 && W.v > 58)) fails.push('no sube las cuestas'); if (L.off > 0.15 || L.pitch > 6) fails.push('se levanta')
// recién colocado, antes del primer paso, todo lo que miran el dibujo y el sonido ya es un número: si no, la llama se queda apagada para siempre
for (const spec of CARS) { const c = new Car(spec, world(0)[0]); c.repair(); c.reset(0, 0, 0, 0); for (const k of ['throttle', 'kick', 'rpm', 'boost', 'power', 'delta', 'taz']) if (!Number.isFinite(c[k])) fails.push(spec.id + ': ' + k + ' sin valor al salir') }
for (const spec of CARS) if (spec !== s) { const c = new Car(spec, world(0)[0]); c.repair(); c.reset(0, 0, 0, 0); c.input.gas = 1; for (let i = 0; i < 300; i++) c.step(STEP); if (c.kick) fails.push(spec.id + ' lleva tirachinas') }
if (fails.length) { console.error('FALLA: ' + fails.join('; ')); process.exit(1) } console.log('Golfito: correcto')
