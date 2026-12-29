// Avanza el juego sin depender de la animación (solo desarrollo). await (await import('/tools/pruebas.js')).lanza()
import { drive } from './autopilot.js'
const D = () => window.dbg
const ctl = (f) => { const i = D().input; i.old ||= i.update; i.update = f ? function () { Object.assign(this, { gas: 0, brake: 0, steer: 0, hand: 0, analog: true }, f()) } : i.old }
export async function sale(id, cam = 'chase', s0 = 0) { const d = D(); if (d.G?.spec.id !== id) await d.setCar(id); await d.start(); d.setCam(cam); const G = d.G; if (s0) { const p = d.W.way.at(s0, d.opt.dir * 1.45, {}), g = { n: [0, 1, 0] }; d.W.ground(p.x, p.z, g, 0, p.y + 0.6); G.c.reset(p.x, g.h + 0.03, p.z, Math.atan2(-p.tx * d.opt.dir, -p.tz * d.opt.dir), g.n); G.prevS = s0; d.camI.snap = true } return G }
export async function lanza(hasta = 1.6, cam = 'chase', s0 = 0) { D().opt.lc = true; const G = await sale('espace', cam, s0), c = G.c, l = []; ctl(() => ({ gas: 1 })); D().run(12, (i) => { if (i % 12 === 0) l.push([(i / 60).toFixed(1), c.lc, c.rpm | 0, (c.lcA * 57.3) | 0, (c.speed * 3.6) | 0].join()); return !(c.lc === 2 && c.lcT > hasta) }); ctl(); return l.slice(-12) }
// Las marcas y ajustes guardados quedan como estaban aunque la prueba cruce la meta. Sin clear(): si algo falla a medias, no se pierde nada
const repon = (ls) => { for (const k of Object.keys(localStorage)) if (!(k in ls)) localStorage.removeItem(k); for (const k in ls) localStorage.setItem(k, ls[k]) }
export async function rueda(id, s0, sec, cam = 'chase', push = 0.8) { const guarda = { ...localStorage }, G = await sale(id, cam, s0), c = G.c, a = drive(D().W, G.spec, { live: c, dir: D().opt.dir, push }), v = []; G.cd = 0.1; ctl(() => { a(); const I = c.input; return { gas: I.gas, brake: I.brake, steer: I.steer } }); D().run(sec, (i) => { if (D().state === 'count') G.cd = Math.min(G.cd, 0.1); if (i % 60 === 0) v.push((c.speed * 3.6) | 0) }); ctl(); repon(guarda); return { id, v, top: Math.max(...v), dmg: +c.damage.toFixed(2), s: G.prevS | 0, fault: !!G.fault, power: c.power, rpm: c.rpm | 0, state: D().state } }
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
// Láminas: cap() copia el fotograma, hoja() junta varios encima del juego, ojo() mira desde una cámara libre (metros locales de la UAB; alturas sobre el suelo o absolutas) y en() coloca el coche en un tramo
export const cap = async () => { const im = new Image(); im.src = D().renderer.domElement.toDataURL('image/jpeg', 0.9); await im.decode(); return im }
export async function hoja(ims, cols = 2) {
  const w = 1200 / cols, h = (w * 700) / 1200, c = Object.assign(document.createElement('canvas'), { width: 1200, height: Math.ceil(ims.length / cols) * h }), x = c.getContext('2d'); ims.forEach((im, i) => x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h, w, h))
  const im = document.getElementById('foto') || Object.assign(document.body.appendChild(new Image()), { id: 'foto' }); im.style.cssText = 'position:fixed;left:0;top:0;width:1200px;z-index:9999;background:#000'; im.src = c.toDataURL('image/jpeg', 0.9); await im.decode()
}
export async function ojo(x, y, z, tx, ty, tz, fov = 60, abs) {
  const d = D(), c = d.cam, W = d.W, o = [c.position.clone(), c.quaternion.clone(), c.fov, c.near], X = x - (W.streets ? 2208 : 0), Z = z - (W.streets ? 2336 : 0), TX = tx - (W.streets ? 2208 : 0), TZ = tz - (W.streets ? 2336 : 0); if (!abs) { y += W.terrain.height(X, Z); ty += W.terrain.height(TX, TZ) }
  c.position.set(X, y, Z); c.lookAt(TX, ty, TZ); c.fov = fov; c.near = 0.2; c.updateProjectionMatrix(); c.updateMatrixWorld(); W.cull(c.position); d.bench(3); const im = await cap(); c.position.copy(o[0]); c.quaternion.copy(o[1]); c.fov = o[2]; c.near = o[3]; c.updateProjectionMatrix(); return im
}
export async function en(stage, s, { dir = 1, cam = 'chase', id = 'i30n', dt = 0.4 } = {}) { const d = D(), ls = { ...localStorage }; d.opt.stage = stage; d.opt.dir = dir; await sale(id, cam, s); d.run(dt); d.bench(2); repon(ls); return cap() }
// Persecución de la SPM sin dibujar: mundo y física reales, jugador al volante del piloto de pruebas. con=false repite el tramo sin patrulla
export async function caza(id, { dir = 1, s0 = dir > 0 ? 1050 : 1240, push = 0.8, con = true, sec = 60, seed = 1, assist = 1 } = {}) {
  const [{ Patrol }, { Car, STEP }, { CARS }] = await Promise.all([import('/src/game/patrol.js'), import('/src/phys/car.js'), import('/src/cars/specs.js')])
  const W = D().W, R = W.road, spec = CARS.find((c) => c.id === id), c = new Car(spec, W), p = R.at(s0, dir * 1.6, {}), g = { n: [0, 1, 0] }; W.ground(p.x, p.z, g, 0); c.repair(); c.reset(p.x, g.h, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); c.assist = assist; const a = drive(W, spec, { live: c, dir, push })
  const azar = Math.random; let q = seed; const nada = { set() { } }; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647); const P = new Patrol({ root: { position: nada, quaternion: nada }, wheels: [0, 1, 2, 3].map(() => ({ g: { position: nada, rotation: nada }, spin: { rotation: {} } })), def: { update() { } } }, W); P.reset(dir); const o = { id, dir, push, off: 0, dv: 0, giro: 0, u: 0 }, pr = {}; let t = 0, acc = 0
  try {
    while (t < sec) {
      a(); const v = [...c.v], w = c.w[1], st = P.state; for (let i = 0; i < 10; i++) { c.step(STEP); con && P.step(STEP, c) } t += STEP * 10; c.impacts.length = 0; con && P.update(STEP * 10, c, true); R.project(c.p[0], c.p[2], pr, pr.i ?? -1, c.p[1])
      for (const e of P.ev) { if (e === 'go') o.sale = +t.toFixed(1); else { o.fin = e; o.t = +t.toFixed(1); o.s = Math.round(pr.s); o.kmh = Math.round(c.speed * 3.6) } if (e === 'hit') { o.dv = +Math.hypot(c.v[0] - v[0], c.v[2] - v[2]).toFixed(2); o.giro = +(c.w[1] - w).toFixed(2) } } P.ev.length = 0
      if (Math.abs(pr.u) > R.lerp(R.w, pr.i, pr.f) / 2) o.off += STEP * 10; o.u = Math.max(o.u, Math.abs(pr.u)); 
    }
  } finally { Math.random = azar }
  o.s1 = Math.round(pr.s); o.dmg = +c.damage.toFixed(3); o.off = +o.off.toFixed(1); o.u = +o.u.toFixed(1); o.estado = P.state; o.patrulla = [Math.round(P.pr.s), +(P.pr.u || 0).toFixed(1), +P.c.damage.toFixed(2), +(P.c.speed || 0).toFixed(1)]; return o
}
// Un recorrido entero con todas las patrullas, sin dibujar. gresca: el piloto les cierra la puerta cuando se emparejan. Devuelve encuentros, tiempo en cada maniobra y lo que le cuesta al jugador
export async function manada(id = 'i30n', { modo = 0, dir = 1, push = 0.7, sec = 240, seed = 1, traf = true, gresca = false, con = !!D().W.streets, s0 = 0, traza } = {}) {
  const [{ Patrol }, { Squad }, { Car, STEP }, { CARS }] = await Promise.all([import('/src/game/patrol.js'), import('/src/game/squad.js'), import('/src/phys/car.js'), import('/src/cars/specs.js')]), W = D().W, was = W.streets?.mode, azar = Math.random, nada = { set() { } }; let q = seed * 7919
  Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647); W.mode(modo); s0 ||= dir > 0 ? 6 : W.way.L - 6; W.traffic?.reset(modo, dir, traf, s0); W.obs.m.forEach((o) => o.circles.forEach((c) => (c.gone = false)))
  const S = new Squad([0, 1, 2].map(() => new Patrol({ root: { position: nada, quaternion: nada }, wheels: [0, 1, 2, 3].map(() => ({ g: { position: nada, rotation: nada }, spin: { rotation: {} } })), def: { update() { } } }, W)), W); S.reset(dir, false); if (!con) for (const u of S.units) u.off()
  const R = W.way, L = R.L, spec = CARS.find((c) => c.id === id), c = new Car(spec, W), p = R.at(s0, dir * 1.6, {}), g = { n: [0, 1, 0] }; W.ground(p.x, p.z, g, 0); c.repair(); c.reset(p.x, g.h, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); c.assist = 1
  const a = drive(W, spec, { live: c, dir, push, traf }), pr = {}, o = { id, modo, dir, ev: [], play: {}, puestos: S.units.map((u) => u.state === 'off' ? '-' : u.kind + '@' + Math.round(u.s0)), off: 0, golpes: [], toques: [] }; let t = 0, dt = STEP * 10, max = 0, still = 0
  try {
    while (t < sec) {
      a(); if (gresca) for (const u of S.chasing) if (Math.abs(u.ahead) < 2.6 && Math.abs(u.pr.u - u.pl.u) < 3.4 && u.dist < 5) c.input.steer = Math.max(-1, Math.min(1, c.input.steer + Math.sign((u.pr.u - u.pl.u) * dir) * 0.3))
      for (let i = 0; i < 10; i++) { c.step(STEP); const v = [...c.v]; con && S.step(STEP, c); const dv = Math.hypot(c.v[0] - v[0], c.v[2] - v[2]); if (dv > 0.3) { const h = S.units.reduce((m, u) => (u.dist < m.dist ? u : m)); o.toques.push(h.play + ' ' + dv.toFixed(1)) } W.traffic?.step(STEP) } t += dt; for (const h of c.impacts) if (h[4] !== 'ground' && h[0] > 2) o.golpes.push(h[4] + ' ' + h[0].toFixed(1) + (h[4] === 'car' && W.traffic ? ((k) => k ? (k.bus ? '·bus·' + k.phase : '') + (k.dir * dir > 0 ? '·mismo' : '·contra') + '@' + Math.round(c.speed * 3.6) : '')(W.traffic.list.filter((k) => k.on && Math.hypot(k.x - c.p[0], k.z - c.p[2]) < 11)[0]) : '')); c.impacts.length = 0
      W.traffic?.update(dt, c, S, { x: c.p[0], z: c.p[2] }); if (traza) traza({ t, c, R, dir, W, S }); con && S.update(dt, c, true); R.project(c.p[0], c.p[2], pr, pr.i ?? -1, c.p[1]); const P = dir > 0 ? pr.s : L - pr.s
      for (const { e, u } of S.ev) o.ev.push(`${t.toFixed(0)}s ${Math.round(P)}m ${e}${e === 'go' ? ':' + u.kind : ''}${e === 'lost' ? '' : ' ' + Math.round(c.speed * 3.6)}`); S.ev.length = 0
      for (const u of S.chasing) o.play[u.play] = (o.play[u.play] || 0) + dt; if (Math.abs(pr.u) > R.lerp(R.w, pr.i, pr.f) / 2) o.off += dt; still = c.speed < 1 ? still + dt : 0; if (c.speed < 1 && t > 3 && still < dt * 1.5) o.paradas = (o.paradas || 0) + 1; if (still > 12) { o.parado = Math.round(P) + ' ' + S.units.map((u) => [u.state, u.play, u.dist | 0, u.ahead | 0].join('/')) + ' tráfico ' + (W.traffic?.list.filter((k) => k.on && Math.hypot(k.x - c.p[0], k.z - c.p[2]) < 16).map((k) => [k.bus ? 'bus' : 'coche', k.loose ? 'golpeado' : k.phase || 'normal', k.dir * dir > 0 ? 'mismo' : 'contra', k.v.toFixed(1)].join('-')).join(' ')) + ' u ' + pr.u.toFixed(1); break } max = Math.max(max, P); if (P > L - 8 && t > 20) break
    }
  } finally { Math.random = azar; W.mode(was); W.traffic?.reset(was, D().opt.dir, !!+D().opt.traffic) }
  for (const k in o.play) o.play[k] = +o.play[k].toFixed(1); return { ...o, t: +t.toFixed(1), max: Math.round(max), off: +o.off.toFixed(1), dmg: +c.damage.toFixed(2), derribos: S.kills }
}
// Cierre de puerta: la patrulla va emparejada (lado -1 izquierda, 1 derecha) y el jugador le gira encima con `giro` durante `pulso` segundos, cada `cada` segundos
export async function duelo(id = 'i30n', { s0 = 1330, dir = 1, kmh = 90, lado = -1, giro = 0.3, pulso = 0.5, cada = 2, sec = 9, push = 0.6 } = {}) {
  const [{ Patrol }, { Car, STEP }, { CARS }] = await Promise.all([import('/src/game/patrol.js'), import('/src/phys/car.js'), import('/src/cars/specs.js')]), W = D().W, R = W.road, nada = { set() { } }, spec = CARS.find((c) => c.id === id), c = new Car(spec, W), v = kmh / 3.6, g = { n: [0, 1, 0] }, l = [], T = W.traffic; W.traffic = null
  const P = new Patrol({ root: { position: nada, quaternion: nada }, wheels: [0, 1, 2, 3].map(() => ({ g: { position: nada, rotation: nada }, spin: { rotation: {} } })), def: { update() { } } }, W), pon = (k, u) => { const p = R.at(s0, u * dir, {}); W.ground(p.x, p.z, g, 0); k.repair(); k.reset(p.x, g.h, p.z, Math.atan2(-p.tx * dir, -p.tz * dir), g.n); k.v = [p.tx * dir * v, 0, p.tz * dir * v]; for (const w of k.wheels) w.om = v / k.spec.tyre.r; k.gear = 3 }
  try {
    P.reset(dir, { s: s0, R }); P.pursue('lado'); P.side = lado * dir; pon(c, -lado * 1.2); pon(P.c, lado * 1.25); const a = drive(W, spec, { live: c, dir, push }); let was = 1, i0 = 100
    for (let t = 0; t < sec && P.state === 'chase'; t += STEP * 10) { a(); const du = P.pr.u - P.pl.u || lado * dir; if (t % cada < pulso && Math.abs(P.ahead || 0) < 4) c.input.steer = Math.max(-1, Math.min(1, c.input.steer + Math.sign(du * dir) * giro)); for (let i = 0; i < 10; i++) { c.step(STEP); P.step(STEP, c); if (P.integrity !== i0) { l.push(`${t.toFixed(1)}s golpe ${(i0 - P.integrity).toFixed(0)}`); i0 = P.integrity } } c.impacts.length = 0; P.update(STEP * 10, c, true); if (P.integrity !== i0) { l.push(`${t.toFixed(1)}s choque ${(i0 - P.integrity).toFixed(0)}`); i0 = P.integrity } }
  } finally { W.traffic = T } return `${P.state} ${P.ev.join()} int ${P.integrity | 0} dmg ${c.damage.toFixed(2)} ${(c.speed * 3.6) | 0} km/h | ${l.join(', ')}`
}
// Lo mismo en pantalla: ini() pone al piloto en marcha, hasta() avanza hasta que se cumpla f(patrulla) y fin() lo deja todo como estaba
let LS = null
export async function ini(id, s0, dir = 1, cam = 'chase', push = 0.8) { const d = D(); LS = { ...localStorage }; d.opt.dir = dir; const G = await sale(id, cam, s0), c = G.c, a = drive(d.W, G.spec, { live: c, dir, push }), u = d.input.constructor.prototype.update; d.input.update = () => { u.call(d.input, 1 / 60); a(); const I = c.input; Object.assign(d.input, { gas: I.gas, brake: I.brake, steer: I.steer, hand: 0, analog: true }) } }
export function hasta(sec, f) { document.getElementById('foto')?.remove(); const i = D().run(sec, (i) => (f?.(D().spm, i) ? false : undefined)), S = D().spm; return [i, S.state, S.gap.toFixed(1), S.t.toFixed(1), (D().G.c.speed * 3.6) | 0].join(' ') }
export function fin() { const d = D(); delete d.input.update; d.opt.dir = 1; repon(LS) }
export function foto(dist, a, h, f = 40) { document.getElementById('foto')?.remove(); const o = D().spm.c.origin(); return mira(o[0], o[2], dist, a, h, f) }

// Una vuelta sin dibujar a cada recorrido de la UAB con la física real: dice si se puede completar y con qué se choca
export async function vueltas(id = 'i20', { modos = [0, ...D().W.streets.routes.map((r, i) => i + 1)], dirs = [1, -1], push = 0.62, traf = false } = {}) {
  const [{ CARS }] = await Promise.all([import('/src/cars/specs.js')]), W = D().W, was = W.streets.mode, out = []
  for (const m of modos) for (const dir of dirs) { W.mode(m); W.traffic?.reset(m, dir, traf); const L = W.way.L; W.obs.m.forEach((q) => q.circles.forEach((o) => (o.gone = false))); const e = W.way.open ? [10, L - 22] : [6, L - 6]; if (dir < 0) e.reverse(); const r = drive(W, CARS.find((c) => c.id === id), { dir, s0: e[0], s1: e[1], push, traf, max: 600 }); out.push({ m, dir, ok: r.done, t: r.t, off: r.off, maxu: r.maxu, stuck: r.stuck, dmg: r.dmg, nh: r.nh, hits: r.hits }) }
  W.mode(was); W.traffic?.reset(was, D().opt.dir, !!+D().opt.traffic); return out
}
// La partida entera tal como la juega el usuario (cuenta atrás, notas, parciales, atajos y meta), pero sin dibujar: un tramo de 8 km en unos segundos.
// Devuelve cómo acaba, el tiempo, la penalización, los daños y el mayor salto de posición entre dos pasos.
export async function partida(stage, dir = 1, { id = 'i30n', push = 0.6, traf = 0, max = 900, seed = 1 } = {}) {
  const d = D(), post = d.post, dib = post.render, az = Math.random, tr = d.opt.traffic, st = d.opt.stage; let q = seed * 7919, salto = 0, r; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647)
  try {
    d.opt.stage = stage; d.opt.traffic = traf; await ini(id, 0, dir, 'chase', push); const G = d.G; let ant = G.prevS; post.render = () => {}
    // el piloto no sabe dar marcha atrás: si se queda clavado cuatro segundos, usa la tecla de volver a la pista, como un jugador
    let quieto = 0; const rescates = [], n = d.run(max, () => { quieto = G.c.speed < 0.5 && G.t > 2 ? quieto + 1 / 60 : 0; if (quieto > 4) { rescates.push(Math.round(G.prevS)); d.recover(); quieto = 0; ant = G.prevS } salto = Math.max(salto, Math.abs(G.prevS - ant)); ant = G.prevS; return d.state === 'end' || rescates.length > 6 ? false : undefined })
    r = { stage, dir, id, ...(rescates.length ? { rescates } : {}), fin: d.state, t: +G.t.toFixed(1), pen: G.pen, dano: +G.c.damage.toFixed(2), s: Math.round(G.prevS), salto: +salto.toFixed(1), parciales: G.splits.length, notas: G.notes.length, corte: n < 0 }
  } finally { post.render = dib; Math.random = az; fin(); d.toMenu(); d.opt.traffic = tr; d.opt.stage = st }
  return r
}
// Una carretera de montaña entera (o entre s0 y s1) sin dibujar, en los dos sentidos
export async function tramo(id = 'i20', { dirs = [1, -1], s0 = 40, s1 = D().W.road.L - 70, push = 0.62, traf = false } = {}) {
  const { CARS } = await import('/src/cars/specs.js'), W = D().W, out = []
  for (const dir of dirs) { W.traffic?.reset(0, dir, traf); W.obs.m.forEach((q) => q.circles.forEach((o) => (o.gone = false))); const r = drive(W, CARS.find((c) => c.id === id), { dir, s0: dir > 0 ? s0 : s1, s1: dir > 0 ? s1 : s0, push, traf, max: 900 }); out.push({ id, dir, ok: !!r.done, fin: Math.round(r.end), t: r.t, media: r.avg, off: r.off, maxu: r.maxu, stuck: r.stuck, dmg: r.dmg, nh: r.nh, hits: r.hits }) }
  W.traffic?.reset(0, D().opt.dir, !!+D().opt.traffic); return out
}
// Busca geometría fija que invada la calzada (cables, ramas, letreros, esquinas de muro): recorre los triángulos de la escena, los parte hasta que miden
// menos de medio metro y prueba sus puntos contra el hueco por el que pasa el coche, de h0 a h1 metros sobre el asfalto. En la UAB, un recorrido cada vez.
export function estorbos({ modo = 0, margen = 0.3, h0 = 0.4, h1 = 3, minimo = 1, max = 40 } = {}) {
  const d = D(), W = d.W, t0 = performance.now(); if (W.streets) W.mode(modo)
  const w = W.way, Q = 0.5, G = 8, key = (x, z) => (Math.floor(x / Q) + 40000) * 100000 + Math.floor(z / Q) + 40000, celda = (i, j) => (i + 4000) * 10000 + j + 4000, suelo = new Map(), cerca = new Map(), o = {}
  for (let s = 0; s < w.L; s += 1) {
    const a = w.w[Math.min(w.n - 1, Math.round(s / 2))] / 2 - margen
    for (let u = -a; u <= a; u += 0.4) { w.at(s, u, o); const k = key(o.x, o.z), l = suelo.get(k); if (!l) suelo.set(k, [[o.y, s, u]]); else if (l.every((e) => Math.abs(e[0] - o.y) > 2)) l.push([o.y, s, u]); const c = celda(Math.floor(o.x / G), Math.floor(o.z / G)), q = cerca.get(c); if (q) { q[0] = Math.min(q[0], o.y); q[1] = Math.max(q[1], o.y) } else cerca.set(c, [o.y, o.y]) }
  }
  const fuera = new Set([d.G.m.root, ...(d.spm?.units || []).map((u) => u.m.root), ...(d.traffic?.list || []).map((c) => c.g)]), out = new Map(); let nombre = ''
  const punto = (x, y, z) => { const l = suelo.get(key(x, z)); if (l) for (const [y0, s, u] of l) { const k = y - y0; if (k < h0 || k > h1) continue; const id = nombre + '|' + Math.floor(s / 8), q = out.get(id); if (q) { q.n++; q.h[0] = Math.min(q.h[0], k); q.h[1] = Math.max(q.h[1], k); q.u[0] = Math.min(q.u[0], u); q.u[1] = Math.max(q.u[1], u) } else out.set(id, { nombre, s: Math.round(s), n: 1, h: [k, k], u: [u, u] }) } }
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, n) => {
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), i0 = Math.floor(x0 / G), i1 = Math.floor(x1 / G), j0 = Math.floor(z0 / G), j1 = Math.floor(z1 / G)
    if ((i1 - i0 + 1) * (j1 - j0 + 1) <= 9) { const y0 = Math.min(ay, by, cy) - h1, y1 = Math.max(ay, by, cy) - h0; let si = false; for (let i = i0; i <= i1 && !si; i++) for (let j = j0; j <= j1; j++) { const q = cerca.get(celda(i, j)); if (q && y1 >= q[0] && y0 <= q[1]) { si = true; break } } if (!si) return }
    const ab = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2, bc = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2, ca = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2, L = Math.max(ab, bc, ca)
    if (L < 0.25 || n > 24) return punto((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3)
    if (L === ab) { const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; tri(ax, ay, az, x, y, z, cx, cy, cz, n + 1); tri(x, y, z, bx, by, bz, cx, cy, cz, n + 1) } else if (L === bc) { const x = (cx + bx) / 2, y = (cy + by) / 2, z = (cz + bz) / 2; tri(ax, ay, az, bx, by, bz, x, y, z, n + 1); tri(ax, ay, az, x, y, z, cx, cy, cz, n + 1) } else { const x = (ax + cx) / 2, y = (ay + cy) / 2, z = (az + cz) / 2; tri(ax, ay, az, bx, by, bz, x, y, z, n + 1); tri(x, y, z, bx, by, bz, cx, cy, cz, n + 1) }
  }
  const paso = (g, M) => { const p = g.attributes.position, ix = g.index, e = M.elements, n = p.count, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n); for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); X[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; Y[i] = e[1] * x + e[5] * y + e[9] * z + e[13]; Z[i] = e[2] * x + e[6] * y + e[10] * z + e[14] } for (let i = 0, m = ix ? ix.count : n; i + 2 < m; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; tri(X[a], Y[a], Z[a], X[b], Y[b], Z[b], X[c], Y[c], Z[c], 0) } }
  let corte = false
  const mira = (m) => {
    if (fuera.has(m) || corte || (m.isGroup && !m.visible)) return; if (performance.now() - t0 > max * 1000) { corte = true; return }
    const g = m.geometry; if (m.isMesh && g?.attributes.position && !g.isInstancedBufferGeometry) {
      nombre = m.name || m.parent?.name || m.material?.name || [m.material?.type, 'vértices', g.attributes.position.count].join(' '); m.updateWorldMatrix(true, false)
      if (m.isInstancedMesh) { const N = m.matrixWorld.clone(); g.boundingSphere || g.computeBoundingSphere(); nombre += ' (inst.)'; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, N); N.premultiply(m.matrixWorld); if (cerca.has(celda(Math.floor(N.elements[12] / G), Math.floor(N.elements[14] / G)))) paso(g, N) } } else paso(g, m.matrixWorld)
    } for (const c of m.children) mira(c)
  }
  mira(d.scene); if (W.streets) W.mode(0)
  return [`${corte ? 'INCOMPLETO, ' : ''}${Math.round(performance.now() - t0)} ms`, ...[...out.values()].filter((q) => q.n >= minimo).sort((a, b) => b.n - a.n).map((q) => `${q.nombre} · s ${q.s} · ${q.n} puntos · alto ${q.h.map((v) => v.toFixed(1)).join('–')} · u ${q.u.map((v) => v.toFixed(1)).join('…')}`)]
}
// Copas que se meten en el carril a la altura del coche: mide con la geometría de cada especie todos los árboles, no solo los cercanos a la cámara
export function copas({ modo = 0, margen = 0.3, h0 = 0.4, h1 = 2.4, minimo = 12 } = {}) {
  const W = D().W, v = W.veg, out = []; if (W.streets) W.mode(modo); const w = W.way, o = {}, hojas = v.lod.map((m) => { const g = m.geometry, p = g.attributes.position, i0 = Math.min(...Array.from(g.index.array.slice(g.groups[1].start))), l = []; for (let i = i0; i < p.count; i += 2) l.push(p.getX(i), p.getY(i), p.getZ(i)); return l })
  for (let k = 0; k < v.n; k++) {
    w.project(v.x[k], v.z[k], o); if (o.d > 14) continue; const i = Math.round(o.s / 2), a = w.w[Math.min(w.n - 1, i)] / 2 - margen, h = v.h[k], c = Math.cos(v.rot[k]) * h, s = Math.sin(v.rot[k]) * h, l = hojas[v.k[k]], tx = w.tx[i] ?? o.tx, tz = w.tz[i] ?? o.tz; let n = 0, u0 = 99
    for (let j = 0; j < l.length; j += 3) { const y = v.y[k] + l[j + 1] * h - w.y[i]; if (y < h0 || y > h1) continue; const x = v.x[k] + c * l[j] + s * l[j + 2], z = v.z[k] - s * l[j] + c * l[j + 2], u = -(x - w.x[i]) * tz + (z - w.z[i]) * tx; if (Math.abs(u) < a) { n += 2; u0 = Math.min(u0, Math.abs(u)) } }
    if (n >= minimo) out.push({ s: Math.round(o.s), n, u: +u0.toFixed(1), d: +o.d.toFixed(1), h: +h.toFixed(1), especie: (v.k[k] / (v.lod.length / 4)) | 0, medio: +(a + margen).toFixed(1) })
  }
  if (W.streets) W.mode(0); return out.sort((a, b) => b.n - a.n)
}
// ¿Atraviesa el tráfico algo sólido al ir por su carril? Pasa la caja de un coche y la de un autobús por todo el recorrido, en los dos sentidos
export function carriles({ modo = 0, coche = [1.85, 4.4], bus = [2.55, 11.9] } = {}) {
  const W = D().W, out = []; if (W.streets) W.mode(modo); const w = W.way, o = {}, a = {}, b = {}, ring = w.closed !== false && !w.open
  for (const dir of [1, -1]) for (const [tipo, [an, la]] of w.narrow ? [['coche', coche]] : [['coche', coche], ['autobús', bus]]) {
    let ult = -99
    for (let s = la; s < w.L - la; s += 1) {
      w.at(s, 0, o); const u = dir * Math.min(o.hw * 0.5, 2.3); w.at(s - la * 0.3, u, a); w.at(s + la * 0.3, u, b); const l = Math.hypot(b.x - a.x, b.z - a.z), fx = (b.x - a.x) / l, fz = (b.z - a.z) / l, cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, y = o.y, q = W.obstacles(cx, cz)
      const dentro = (x, z, r) => { const dx = x - cx, dz = z - cz, f = Math.abs(dx * fx + dz * fz) - la / 2, g = Math.abs(-dx * fz + dz * fx) - an / 2; return Math.max(f, g) < r }
      let que = q.circles.find((c) => c.top > y + 0.3 && dentro(c.x, c.z, c.r * 0.7)); if (!que) que = q.segs.find((c) => { if (c.top < y + 0.3 || c.bot > y + 1.4) return false; for (let k = 0, n = Math.ceil(c.len / 0.25); k <= n; k++) if (dentro(c.ax + ((c.bx - c.ax) * k) / n, c.az + ((c.bz - c.az) * k) / n, 0)) return true })
      if (que && s - ult > 12) { out.push(`${tipo} ${dir > 0 ? 'ida' : 'vuelta'} s ${s} u ${u.toFixed(1)} medio ${o.hw.toFixed(1)} · ${que.kind || '?'}${que.r ? ' círculo r ' + que.r.toFixed(2) : ''} (${Math.round(cx + (W.streets ? 2208 : 0))}, ${Math.round(cz + (W.streets ? 2336 : 0))})`) } if (que) ult = s
    }
  }
  void ring; if (W.streets) W.mode(0); return out
}
// Farolas, señales, muros y troncos plantados sobre el firme de las calles laterales, en las carreteras de montaña (ni la vía del tren ni la autopista, que lleva sus barreras)
export function laterales() {
  const W = D().W, R = W.road, o = {}, q = {}, out = [], vistos = new Set(); if (!R.side) return out
  W.obs.m.forEach((c) => { for (const k of [...c.circles, ...c.segs]) {
    if (vistos.has(k)) continue; vistos.add(k); const muro = k.x === undefined, x = muro ? (k.ax + k.bx) / 2 : k.x, z = muro ? (k.az + k.bz) / 2 : k.z; R.side(x, z, o)
    if (o.dirt !== 'via' && o.hw < 4.5 && o.in > (muro ? 0.85 : 0.1) && R.project(x, z, q).d < 45) out.push(`${k.kind} s ${q.s.toFixed(0)} u ${q.u.toFixed(1)} · ${o.in.toFixed(1)} m dentro${o.dirt ? ' de una pista' : ''}`)
  } })
  return out
}
// Foto de un vehículo del tráfico: giro a respecto a su morro (0 = de frente)
export function trafico(i, dist = 7, a = 30, h = 1.4, fov = 42) { const d = D(), t = d.traffic, c = t.list[i]; document.getElementById('foto')?.remove(); t.update(0, d.G.c, d.spm, { x: c.x, z: c.z }); return mira(c.x, c.z, dist, c.yaw * 57.2958 + 180 + a, h, fov, 0.7) }
// Choques contra el tráfico en recta: kmh del jugador, desvío lateral y sentido del otro. Devuelve velocidades antes y después y daños
export async function choque(id, kmh, { lat = 0, dir = 1, i = 1, s = 1290 } = {}) {
  const [{ Car, STEP }, { CARS }] = await Promise.all([import('/src/phys/car.js'), import('/src/cars/specs.js')]), W = D().W, t = W.traffic, R = W.road, spec = CARS.find((c) => c.id === id), c = new Car(spec, W), u = 2, p = R.at(s, u, {}), g = { n: [0, 1, 0] }
  W.mode(0); t.reset(0, 1, true); for (const q of t.list) q.on = false; const q = t.list[i]; q.on = true; q.R0 = R; q.dir = dir; q.s = s + 22; q.cruise = 9; q.v = 9; q.lane = 0; const lane = t.lane; t.lane = () => u + lat; q.u = u + lat; t.pin(q); W.ground(p.x, p.z, g, 0); c.repair(); c.reset(p.x, g.h, p.z, Math.atan2(-p.tx, -p.tz), g.n); c.assist = 1; for (let k = 0; k < 200; k++) c.step(STEP)
  const v = kmh / 3.6; c.v[0] = p.tx * v; c.v[2] = p.tz * v; for (const w of c.wheels) w.w = v / spec.tyre.r; const o = { v0: kmh, hits: [] }; let at = null
  for (let k = 0; k < 1500; k++) { if (k % 10 === 0) { t.update(STEP * 10, c, null); if (at === null && q.loose) at = k; if (at !== null && k === at + 90) { o.v1 = Math.round(c.speed * 3.6); o.o1 = Math.round(Math.hypot(q.vx, q.vz) * 3.6); o.giro = +c.w[1].toFixed(2); o.giroO = +q.w.toFixed(2) } } c.step(STEP); t.step(STEP); for (const h of c.impacts) o.hits.push(+h[0].toFixed(1)); c.impacts.length = 0 }
  R.project(c.p[0], c.p[2], g); o.dmg = +c.damage.toFixed(3); o.mot = +c.health.engine.toFixed(2); o.ruedas = c.wheels.map((w) => (w.broken ? 'R' : w.flat ? 'p' : '-')).join(''); o.v2 = Math.round(c.speed * 3.6); o.u = +g.u.toFixed(1); o.suelto = q.loose; o.vuelco = +(1 - c.R[4]).toFixed(2); t.lane = lane; t.reset(0, D().opt.dir, !!+D().opt.traffic); return o
}

// Tráfico solo, con el jugador parado en el metro s0: cuenta los que se quedan atascados y cuánto se mueven
export function atasco({ modo = 0, dir = 1, s0 = 400, sec = 240, seed = 1 } = {}) {
  const W = D().W, T = W.traffic, was = W.streets?.mode, azar = Math.random; let q = seed * 7919; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647)
  try {
    W.mode(modo); T.reset(modo, dir, true, s0); const h = W.way.at(s0, 0, {}), p = { x: h.x + h.tz * 9, z: h.z - h.tx * 9 }, car = { v: [0, 0, 0], speed: 0, spec: { dim: [1.8, 1.4, 4.2] }, origin: () => [p.x, 0, p.z] }, quieto = new Map(), mal = [], solapes = new Set(), encima = (a, b) => { const e = (a, b) => [-1, -0.5, 0, 0.5, 1].some((i) => [-1, 1].some((j) => { const x = a.x + a.box.fx * a.box.L * i - a.box.fz * a.box.W * j - b.x, z = a.z + a.box.fz * a.box.L * i + a.box.fx * a.box.W * j - b.z; return Math.abs(x * b.box.fx + z * b.box.fz) < b.box.L && Math.abs(z * b.box.fx - x * b.box.fz) < b.box.W })); return e(a, b) || e(b, a) }; let v = 0, n = 0, pico = 0
    for (let t = 0; t < sec; t += 1 / 60) { for (let i = 0; i < 10; i++) T.step(1 / 600); T.update(1 / 60, car, null, p); if (!(((t * 60) | 0) % 20)) for (const c of T.list) for (const k of T.list) if (c.on && k.on && T.list.indexOf(c) < T.list.indexOf(k) && Math.abs(c.y - k.y) < 2.5 && encima(c, k)) solapes.add([c, k].map((q) => (q.bus ? 'bus ' + q.phase : 'coche') + (q.over ? ' adelantando' : '') + (q.shy ? ' arrimado' : '') + (q.dir > 0 ? '>' : '<') + ' ' + ((q.s / 10) | 0) * 10 + '/' + q.u.toFixed(1)).join(' con ')) ; for (const c of T.list) { if (!c.on) continue; const w = c.bus && c.phase === 'wait'; v += c.v; n++; pico = Math.max(pico, Math.abs(Math.hypot(c.vx, c.vz) - c.v)); const k = c.v < 0.1 && !w ? (quieto.get(c) || 0) + 1 / 60 : 0; quieto.set(c, k); if (k > 20 && k < 20.02) mal.push([t | 0, c.bus ? 'bus' : 'coche', c.phase || '', c.s | 0, c.dir, c.u.toFixed(1), c.loose ? 'golpeado' : ''].join(' ')) } }
    return { modo, dir, media: +((v / n) * 3.6).toFixed(1), pico: +pico.toFixed(1), solapes: [...solapes], mal: mal.filter((q, i) => q !== mal[i - 1]) }
  } finally { Math.random = azar; W.mode(was); T.reset(was, D().opt.dir, !!+D().opt.traffic) }
}

// Recorre con la física real los pasos de dos niveles y los paseos del campus (data/uab/nivells.json), en los dos sentidos y en exploración
export async function camins(id = 'i20', { kmh = 38, solo, puntos } = {}) {
  const [{ Car, STEP }, { CARS }] = await Promise.all([import('/src/phys/car.js'), import('/src/cars/specs.js')]), W = D().W, was = W.streets.mode, L = W.terrain.levels, spec = CARS.find((c) => c.id === id), out = [], g = { n: [0, 1, 0] }
  const par = (l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]]), w = L.data.ways, by = (n) => par(w.find((q) => q.name.startsWith(n)).p), rutas = puntos ? { puntos } : { ...Object.fromEntries(w.map((q) => [q.name, par(q.p)])), 'Humanitats → Cívica → Vall Moronta': [...by('Camí del Torrent'), ...by('Plaça Cívica'), ...by('Carrer de la Vall')] }
  W.mode(W.streets.free)
  try {
    for (const [name, base] of Object.entries(rutas)) for (const dir of [1, -1]) {
      if (solo && !name.includes(solo)) continue; const l = dir > 0 ? base : [...base].reverse(), c = new Car(spec, W), o = { name, dir, golpes: [], lat: 0, aire: 0, vmin: 99 }, a = l[2], b = l[4]; W.obs.m.forEach((q) => q.circles.forEach((k) => (k.gone = false)))
      W.ground(a[0], a[1], g, 0, dir > 0 || !/Eix/.test(name) ? 1e9 : 125); if (/Eix/.test(name)) W.ground(a[0], a[1], g, 0); c.repair(); c.reset(a[0], g.h + 0.03, a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), g.n); c.assist = 2; let i = 2, t = 0, still = 0
      while (t < 160) {
        const x = c.p[0], z = c.p[2], v = Math.max(2, c.speed); while (i < l.length - 1 && Math.hypot(l[i][0] - x, l[i][1] - z) < 4 + v * 0.35) i++; if (i >= l.length - 1 && Math.hypot(l[i][0] - x, l[i][1] - z) < 6) { o.ok = true; break }
        const q = c.inv(l[i][0] - x, 0, l[i][1] - z), d = Math.hypot(q[0], q[2]), del = Math.atan((2 * spec.wheelbase * Math.sin(Math.atan2(q[0], -q[2]))) / d); c.input.analog = true; c.input.steer = Math.max(-1, Math.min(1, del / (spec.lockAngle * (0.42 + 0.58 / (1 + v * 0.05))))); const e = kmh / 3.6 / (1 + Math.abs(del) * 3) - c.speed; c.input.gas = e > 0 ? Math.min(1, e * 0.4 + 0.2) : 0; c.input.brake = e < -1 ? Math.min(1, -e * 0.2) : 0
        for (let k = 0; k < 10; k++) c.step(STEP); t += STEP * 10; for (const h of c.impacts) o.golpes.push([h[4], h[0].toFixed(1), Math.round(h[1] + 2208), Math.round(h[3] + 2336)].join(' ')); c.impacts.length = 0
        let m = 99; for (let k = Math.max(0, i - 14); k <= i; k++) m = Math.min(m, Math.hypot(l[k][0] - x, l[k][1] - z)); o.lat = Math.max(o.lat, m); if (c.grounded < 2) o.aire += STEP * 10; if (t > 4) o.vmin = Math.min(o.vmin, c.speed * 3.6); still = c.speed < 0.6 && t > 3 ? still + STEP * 10 : 0; if (still > 3 || !Number.isFinite(x)) { o.parado = [x + 2208, c.p[1], z + 2336].map((n) => Math.round(n)).join(); break }
      }
      out.push([name, dir > 0 ? '→' : '←', o.ok ? 'llega' : 'NO LLEGA ' + (o.parado || ''), t.toFixed(0) + ' s', 'desvío ' + o.lat.toFixed(1), 'aire ' + o.aire.toFixed(2), 'mín ' + o.vmin.toFixed(0), 'daño ' + c.damage.toFixed(2), 'fin y ' + c.p[1].toFixed(1), o.golpes.slice(0, 4).join('; ')].join(' · '))
    }
  } finally { W.mode(was) }
  return out
}

// Reparto del tiempo de CPU por fotograma (ms) mientras el piloto recorre el tramo: física, patrullas, tráfico, gente, vegetación, dibujo...
export async function cpu(id = 'i30n', { s0 = 400, sec = 4, dir = 1, cam = 'chase', push = 0.8 } = {}) {
  await ini(id, s0, dir, cam, push); const d = D(), { W, G, spm, traffic, env, post, audio } = d, T = {}, un = []; let frames = 0
  const wrap = (o, k, n) => { if (!o || typeof o[k] !== 'function') return; const own = Object.prototype.hasOwnProperty.call(o, k), f = o[k]; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a) } finally { T[n] = (T[n] || 0) + performance.now() - t } }; un.push(() => { if (own) o[k] = f; else delete o[k] }) }
  wrap(G.c, 'step', 'fisica'); wrap(spm, 'step', 'spm.step'); wrap(spm, 'update', 'spm.update'); wrap(spm, 'sync', 'spm.sync'); wrap(traffic, 'step', 'traf.step'); wrap(traffic, 'update', 'traf.update'); wrap(W, 'tick', 'vida'); wrap(W, 'cull', 'recorte'); wrap(W.veg, 'update', 'vegetacion'); wrap(env, 'face', 'reflejos'); wrap(post, 'render', 'post(total)'); wrap(audio, 'update', 'audio'); wrap(G.m.def, 'update', 'chapa'); wrap(G.m.cabin, 'update', 'cabina')
  try { d.G.cd = 0.05; d.run(1); for (const k in T) delete T[k]; const t0 = performance.now(); d.run(sec, () => { frames++ }); T.total = performance.now() - t0 } finally { un.forEach((f) => f()); fin() }
  return Object.fromEntries(Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / frames).toFixed(2)]))
}
// Vista del garaje: pasa la cámara de verdad por todo su vaivén en cada salida del mapa y busca lo que se cruza entre ella y el coche
export async function garaje(tramos, { pasos = 16, dirs = [1, -1] } = {}) {
  const T = await import('../lib/three.module.js'), d = D(), rc = new T.Raycaster(), V = T.Vector3, o0 = { ...d.opt }, real = performance.now, out = []
  for (const st of tramos) for (const dir of dirs) {
    d.opt.stage = st; d.opt.dir = dir; d.toMenu(); const G = d.G, o = new V(...G.c.origin()), cerca = [], mal = {}
    d.scene.traverse((m) => { if (!m.isMesh || !m.visible) return; for (let p = m; p; p = p.parent) if (!p.visible || p === G.m.root) return; const g = m.geometry; if (m.isInstancedMesh) return cerca.push(m); if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.clone().applyMatrix4(m.matrixWorld).distanceToPoint(o) < 14) cerca.push(m) })
    try {
      for (let i = -pasos; i <= pasos; i++) {
        const t = 9000 * (Math.asin(i / pasos) + 200 * Math.PI); performance.now = () => t; d.run(1 / 60); const c = d.cam.position.clone(), ax = o.x - c.x, az = o.z - c.z, L = Math.hypot(ax, az)
        for (let u = -2; u <= 2.01; u += 0.5) for (const h of [0.15, 1]) { const q = new V(o.x + (az / L) * u, o.y + h, o.z - (ax / L) * u).sub(c), l = q.length(); rc.set(c, q.normalize()); rc.near = 0.2; rc.far = l - 2.5; const k = rc.intersectObjects(cerca, false)[0]; if (k) mal[i] = Math.min(mal[i] ?? 99, +k.distance.toFixed(1)) }
      }
    } finally { performance.now = real }
    if (Object.keys(mal).length) out.push([st, dir, mal])
  }
  Object.assign(d.opt, o0); d.toMenu(); return out.length ? out : 'despejado'
}
