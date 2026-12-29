import { T, V, Deformer } from './kit.js'
const hatch = () => import('./hatch.js'), BUILD = { abarth: () => import('./abarth.js'), giulietta: () => import('./giulietta.js'), i30n: hatch, focus: hatch, a3: hatch, i20: hatch, tesla: hatch, espace: hatch, leon: hatch, golf: hatch, golfito: hatch, suzu: hatch, spm: hatch }
let shared
export async function textures() { if (!shared) { const l = new T.TextureLoader(), t = await l.loadAsync('assets/shield.png'), n = await l.loadAsync('assets/leather_whitenor_gl.webp'); t.colorSpace = T.SRGBColorSpace; t.flipY = true; t.anisotropy = 8; n.wrapS = n.wrapT = T.RepeatWrapping; shared = { shield: t, leather: n } } return shared }
export async function createCar(spec) {
  const def = new Deformer(spec), m = await (await BUILD[spec.id]()).build(spec, def, await textures()), body = m.root, root = new T.Group(); root.add(body)
  const wheels = m.wheels.map((w, i) => { const f = i < 2, sd = i % 2 ? 1 : -1, g = new T.Group(); w.scale.x = 1; if (sd < 0) w.rotation.y = Math.PI; g.add(w); g.position.set((sd * spec.track[f ? 0 : 1]) / 2, spec.tyre.r, ((f ? -1 : 1) * spec.wheelbase) / 2); root.add(g); return { g, w, spin: w.userData.spin, sd, f } })
  return { root, body, wheels, def, ...m, root, wheels, casters: spec.patrol ? [] : casters(body, wheels, [m.paint].flat(), spec.dim) }
}
// Piezas que hacen sombra. Desde fuera bastan la chapa (por sus dos caras), los bajos y las ruedas: lo demás cae dentro de esa silueta. Desde dentro se suma el habitáculo
const blind = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) // no se ve: tapa la luz que entraría por las lunas y saldría por el suelo
function casters(body, wheels, paint, [w, , len]) {
  const l = [], tris = (o) => (o.geometry.index?.count || o.geometry.attributes.position.count) / 3, big = ({ geometry: g }) => { g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox; return b.max.x - b.min.x > 1.4 && b.max.z - b.min.z > 2.9 }
  body.traverse((o) => { if (!o.isMesh || !o.castShadow) return; const skin = paint.includes(o.material); if (skin) o.material.shadowSide = T.DoubleSide; if (o.material.side === T.BackSide) o.castShadow = false; else l.push([o, skin || big(o)]) })
  const floor = new T.Mesh(new T.BoxGeometry(w - 0.16, 0.02, len * 0.84), blind); floor.position.set(0, 0.29, 0); body.add(floor); l.push([floor, true])
  for (const w of wheels) { const p = []; w.g.traverse((o) => o.isMesh && o.castShadow && p.push(o)); p.sort((a, b) => tris(b) - tris(a)).forEach((o, i) => l.push([o, i < 2])) } return l
}
export function shade(m, inside) { if (m.shaded === inside) return; m.shaded = inside; for (const [o, out] of m.casters) o.castShadow = inside || out }
// Lleva la malla a donde está la física: chasis, ruedas, suspensión y chapa hundida
const t = [0, 0, 0], lim = (x, a, b) => Math.max(a, Math.min(b, x))
export function pose(c, m) {
  c.mat(); m.root.position.set(...c.origin()); m.root.quaternion.set(...c.q)
  c.wheels.forEach((w, i) => { const q = m.wheels[i], f = w.f; if (q.free) return; let dy = lim(w.comp - w.x0, -0.09, 0.1); if (w.flat) dy += 0.035; c.lattice.sample(w.x, 0.35, w.z - c.zoff, t); q.g.position.set(w.x + t[0] * 0.6 * (w.broken ? 1 : 0.5), c.spec.tyre.r + dy, w.z + t[2] * 0.6 * (w.broken ? 1 : 0.5)); q.g.rotation.set(0, -w.steer, (f ? 0.012 : 0.02) * w.sd + w.camber * (w.broken ? 1.7 : 1)); q.spin.rotation.x = q.sd > 0 ? -w.ang : w.ang })
  m.def.update(c.lattice)
}
