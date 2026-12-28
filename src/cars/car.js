import { T, V, Deformer } from './kit.js'
const hatch = () => import('./hatch.js'), BUILD = { abarth: () => import('./abarth.js'), giulietta: () => import('./giulietta.js'), i30n: hatch, focus: hatch, a3: hatch, i20: hatch, tesla: hatch, espace: hatch }
let shared
export async function textures() { if (!shared) { const l = new T.TextureLoader(), t = await l.loadAsync('assets/shield.png'), n = await l.loadAsync('assets/leather_whitenor_gl.jpg'); t.colorSpace = T.SRGBColorSpace; t.flipY = true; t.anisotropy = 8; n.wrapS = n.wrapT = T.RepeatWrapping; shared = { shield: t, leather: n } } return shared }
export async function createCar(spec) {
  const def = new Deformer(spec), m = await (await BUILD[spec.id]()).build(spec, def, await textures()), body = m.root, root = new T.Group(); root.add(body)
  const wheels = m.wheels.map((w, i) => { const f = i < 2, sd = i % 2 ? 1 : -1, g = new T.Group(); w.scale.x = 1; if (sd < 0) w.rotation.y = Math.PI; g.add(w); g.position.set((sd * spec.track[f ? 0 : 1]) / 2, spec.tyre.r, ((f ? -1 : 1) * spec.wheelbase) / 2); root.add(g); return { g, w, spin: w.userData.spin, sd, f } })
  return { root, body, wheels, def, ...m, root, wheels }
}
