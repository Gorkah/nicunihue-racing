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
// Persecución de la SPM sin dibujar: mundo y física reales, jugador al volante del piloto de pruebas. con=false repite el tramo sin patrulla
export async function caza(id, { dir = 1, s0 = dir > 0 ? 1050 : 1240, push = 0.8, con = true, sec = 60, seed = 1, assist = 1 } = {}) {
  const [{ Patrol }, { Car, STEP }, { CARS }] = await Promise.all([import('/src/game/patrol.js'), import('/src/phys/car.js'), import('/src/cars/specs.js')])
  const W = D().W, R = W.road, spec = CARS.find((c) => c.id === id), c = new Car(spec, W), p = R.at(s0, dir * 1.6, {}), g = { n: [0, 1, 0] }; W.ground(p.x, p.z, g, 0); c.repair(); c.reset(p.x, g.h, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); c.assist = assist; const a = drive(W, spec, { live: c, dir, push })
  const azar = Math.random; let q = seed; const nada = { set() { } }; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647); const P = new Patrol({ root: { position: nada, quaternion: nada }, wheels: [0, 1, 2, 3].map(() => ({ g: { position: nada, rotation: nada }, spin: { rotation: {} } })), def: { update() { } } }, W); P.reset(dir); const o = { id, dir, push, off: 0, dv: 0, giro: 0, u: 0 }, pr = {}; let t = 0, acc = 0
  try {
    while (t < sec) {
      a(); const v = [...c.v], w = c.w[1], st = P.state; for (let i = 0; i < 10; i++) { c.step(STEP); con && P.step(STEP, c) } t += STEP * 10; c.impacts.length = 0; con && P.update(STEP * 10, c, true); R.project(c.p[0], c.p[2], pr)
      for (const e of P.ev) { if (e === 'go') o.sale = +t.toFixed(1); else { o.fin = e; o.t = +t.toFixed(1); o.s = Math.round(pr.s); o.kmh = Math.round(c.speed * 3.6) } if (e === 'hit') { o.dv = +Math.hypot(c.v[0] - v[0], c.v[2] - v[2]).toFixed(2); o.giro = +(c.w[1] - w).toFixed(2) } } P.ev.length = 0
      if (Math.abs(pr.u) > R.lerp(R.w, pr.i, pr.f) / 2) o.off += STEP * 10; o.u = Math.max(o.u, Math.abs(pr.u)); 
    }
  } finally { Math.random = azar }
  o.s1 = Math.round(pr.s); o.dmg = +c.damage.toFixed(3); o.off = +o.off.toFixed(1); o.u = +o.u.toFixed(1); o.estado = P.state; o.patrulla = [Math.round(P.pr.s), +(P.pr.u || 0).toFixed(1), +P.c.damage.toFixed(2), +(P.c.speed || 0).toFixed(1)]; return o
}
// Lo mismo en pantalla: ini() pone al piloto en marcha, hasta() avanza hasta que se cumpla f(patrulla) y fin() lo deja todo como estaba
let LS = null
export async function ini(id, s0, dir = 1, cam = 'chase', push = 0.8) { const d = D(); LS = { ...localStorage }; d.opt.dir = dir; const G = await sale(id, cam, s0), c = G.c, a = drive(d.W, G.spec, { live: c, dir, push }), u = d.input.constructor.prototype.update; d.input.update = () => { u.call(d.input, 1 / 60); a(); const I = c.input; Object.assign(d.input, { gas: I.gas, brake: I.brake, steer: I.steer, hand: 0, analog: true }) } }
export function hasta(sec, f) { document.getElementById('foto')?.remove(); const i = D().run(sec, (i) => (f?.(D().spm, i) ? false : undefined)), S = D().spm; return [i, S.state, S.gap.toFixed(1), S.t.toFixed(1), (D().G.c.speed * 3.6) | 0].join(' ') }
export function fin() { const d = D(); delete d.input.update; d.opt.dir = 1; localStorage.clear(); for (const k in LS) localStorage.setItem(k, LS[k]) }
export function foto(dist, a, h, f = 40) { document.getElementById('foto')?.remove(); const o = D().spm.c.origin(); return mira(o[0], o[2], dist, a, h, f) }
