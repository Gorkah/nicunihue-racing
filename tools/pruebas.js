// Avanza el juego sin depender de la animación (solo desarrollo). await (await import('/tools/pruebas.js')).lanza()
import { drive } from './autopilot.js'
const D = () => window.dbg
const ctl = (f) => { const i = D().input; i.old ||= i.update; i.update = f ? function () { Object.assign(this, { gas: 0, brake: 0, steer: 0, hand: 0, analog: true }, f()) } : i.old }
export async function sale(id, cam = 'chase', s0 = 0) { const d = D(); if (d.G?.spec.id !== id) await d.setCar(id); await d.start(); d.setCam(cam); const G = d.G; if (s0) { const p = d.W.road.at(s0, d.opt.dir * 1.45, {}), g = { n: [0, 1, 0] }; d.W.ground(p.x, p.z, g, 0); G.c.reset(p.x, g.h + 0.03, p.z, Math.atan2(-p.tx * d.opt.dir, -p.tz * d.opt.dir), g.n); G.prevS = s0; d.camI.snap = true } return G }
export async function lanza(hasta = 1.6, cam = 'chase', s0 = 0) { D().opt.lc = true; const G = await sale('espace', cam, s0), c = G.c, l = []; ctl(() => ({ gas: 1 })); D().run(12, (i) => { if (i % 12 === 0) l.push([(i / 60).toFixed(1), c.lc, c.rpm | 0, (c.lcA * 57.3) | 0, (c.speed * 3.6) | 0].join()); return !(c.lc === 2 && c.lcT > hasta) }); ctl(); return l.slice(-12) }
// Las marcas y ajustes guardados quedan como estaban aunque la prueba cruce la meta
export async function rueda(id, s0, sec, cam = 'chase', push = 0.8) { const guarda = { ...localStorage }, G = await sale(id, cam, s0), c = G.c, a = drive(D().W, G.spec, { live: c, dir: D().opt.dir, push }), v = []; G.cd = 0.1; ctl(() => { a(); const I = c.input; return { gas: I.gas, brake: I.brake, steer: I.steer } }); D().run(sec, (i) => { if (D().state === 'count') G.cd = Math.min(G.cd, 0.1); if (i % 60 === 0) v.push((c.speed * 3.6) | 0) }); ctl(); for (const k of Object.keys(localStorage)) if (!(k in guarda)) localStorage.removeItem(k); for (const k in guarda) localStorage.setItem(k, guarda[k]); return { id, v, top: Math.max(...v), dmg: +c.damage.toFixed(2), s: G.prevS | 0, fault: !!G.fault, power: c.power, rpm: c.rpm | 0, state: D().state } }
// Triángulos y llamadas por fotograma, y diferencia de imagen con y sin recorte por distancia
export function coste() { const R = D().renderer, i = R.info; i.autoReset = false; let c = 0, t = 0; for (let k = 0; k < 6; k++) { i.reset(); D().bench(1); c += i.render.calls / 6; t += i.render.triangles / 6 } i.autoReset = true; return [Math.round(c), Math.round(t)] }
// Cámara libre: desde s metros de tramo, lat metros a un lado y h de altura; yaw en grados a la izquierda. La imagen queda encima del juego
export function vista(s, lat, h, yaw = 0, pitch = 0, fov = 60) {
  const d = D(), p = d.W.road.at(s, lat, {}), c = d.cam, y = d.W.terrain.height(p.x, p.z), old = [c.position.clone(), c.quaternion.clone(), c.fov], el = d.renderer.domElement
  c.position.set(p.x, y + h, p.z); c.rotation.set(pitch * 0.01745, Math.atan2(-p.tx, -p.tz) + yaw * 0.01745, 0, 'YXZ'); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld()
  d.env && d.bench(3); const im = document.getElementById('foto') || Object.assign(document.body.appendChild(new Image()), { id: 'foto' })
  im.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99'; im.src = el.toDataURL('image/jpeg', 0.92)
  c.position.copy(old[0]); c.quaternion.copy(old[1]); c.fov = old[2]; c.updateProjectionMatrix(); return im.decode()
}
// Cuánto cuesta cada grupo de objetos: alterna con y sin él y compara medianas (ms por fotograma)
export function reparto(s = 1450, n = 5) {
  const d = D(), W = d.W, key = (m) => { try { return [].concat(m.material)[0]?.customProgramCacheKey?.() || '' } catch { return '' } }, med = (a) => a.sort((x, y) => x - y)[a.length >> 1], cull = W.cull; W.cull = () => {}
  const G = { terreno: (m) => key(m).startsWith('terr'), fachadas: (m) => key(m) === 'fachada', objetos: (m) => key(m) === 'pbr', losa: (m) => key(m) === 'losa', matas: (m) => W.veg.tuft.includes(m), lejanos: (m) => W.veg.far.includes(m), cercanos: (m) => W.veg.lod.includes(m), asfalto: (m) => key(m).startsWith('asph') }, out = {}
  for (const [k, f] of Object.entries(G)) { const l = d.scene.children.filter((m) => m.visible && f(m)), a = [], b = [], mats = l.map((m) => m.layers.mask); for (let i = 0; i < n; i++) { a.push(d.bench(6)); l.forEach((m) => m.layers.set(31)); b.push(d.bench(6)); l.forEach((m, j) => (m.layers.mask = mats[j])) } out[k] = +(med(a) - med(b)).toFixed(2) }
  W.cull = cull; return out
}
// Cámara libre que mira a un punto (x, z) desde dist metros, con giro a en grados, altura h y campo fov
export function mira(x, z, dist = 4, a = 0, h = 1.6, fov = 40, foco = 1) {
  const d = D(), c = d.cam, H = (x, z) => d.W.terrain.height(x, z), old = [c.position.clone(), c.quaternion.clone(), c.fov], el = d.renderer.domElement, y = H(x, z), X = x + Math.sin(a * 0.01745) * dist, Z = z + Math.cos(a * 0.01745) * dist
  c.position.set(X, Math.max(y + h, H(X, Z) + 0.5), Z); c.lookAt(x, y + foco, z); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); d.bench(4)
  const im = document.getElementById('foto') || Object.assign(document.body.appendChild(new Image()), { id: 'foto' }); im.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99'; im.src = el.toDataURL('image/jpeg', 0.92)
  c.position.copy(old[0]); c.quaternion.copy(old[1]); c.fov = old[2]; c.updateProjectionMatrix(); return im.decode()
}
