import { T, V, Deformer } from './kit.js'
const hatch = () => import('./hatch.js'), BUILD = { abarth: () => import('./abarth.js'), giulietta: () => import('./giulietta.js'), i30n: hatch, focus: hatch, a3: hatch, i20: hatch, tesla: hatch, espace: hatch, leon: hatch, golf: hatch, spm: hatch }
let shared
export async function textures() { if (!shared) { const l = new T.TextureLoader(), t = await l.loadAsync('assets/shield.png'), n = await l.loadAsync('assets/leather_whitenor_gl.jpg'); t.colorSpace = T.SRGBColorSpace; t.flipY = true; t.anisotropy = 8; n.wrapS = n.wrapT = T.RepeatWrapping; shared = { shield: t, leather: n } } return shared }
export async function createCar(spec) {
  const def = new Deformer(spec), m = await (await BUILD[spec.id]()).build(spec, def, await textures()), body = m.root, root = new T.Group(); root.add(body)
  const wheels = m.wheels.map((w, i) => { const f = i < 2, sd = i % 2 ? 1 : -1, g = new T.Group(); w.scale.x = 1; if (sd < 0) w.rotation.y = Math.PI; g.add(w); g.position.set((sd * spec.track[f ? 0 : 1]) / 2, spec.tyre.r, ((f ? -1 : 1) * spec.wheelbase) / 2); root.add(g); return { g, w, spin: w.userData.spin, sd, f } })
  return { root, body, wheels, def, ...m, root, wheels }
}
// Lleva la malla a donde está la física: chasis, ruedas, suspensión y chapa hundida
const t = [0, 0, 0], lim = (x, a, b) => Math.max(a, Math.min(b, x))
export function pose(c, m) {
  c.mat(); m.root.position.set(...c.origin()); m.root.quaternion.set(...c.q)
  c.wheels.forEach((w, i) => { const q = m.wheels[i], f = w.f; if (q.free) return; let dy = lim(w.comp - w.x0, -0.09, 0.1); if (w.flat) dy += 0.035; c.lattice.sample(w.x, 0.35, w.z - c.zoff, t); q.g.position.set(w.x + t[0] * 0.6 * (w.broken ? 1 : 0.5), c.spec.tyre.r + dy, w.z + t[2] * 0.6 * (w.broken ? 1 : 0.5)); q.g.rotation.set(0, -w.steer, (f ? 0.012 : 0.02) * w.sd + w.camber * (w.broken ? 1.7 : 1)); q.spin.rotation.x = q.sd > 0 ? -w.ang : w.ang })
  m.def.update(c.lattice)
}
