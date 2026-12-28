// Avanza el juego sin depender de la animación (solo desarrollo). await (await import('/tools/pruebas.js')).lanza()
import { drive } from './autopilot.js'
const D = () => window.dbg
const ctl = (f) => { const i = D().input; i.old ||= i.update; i.update = f ? function () { Object.assign(this, { gas: 0, brake: 0, steer: 0, hand: 0, analog: true }, f()) } : i.old }
export async function sale(id, cam = 'chase', s0 = 0) { const d = D(); if (d.G?.spec.id !== id) await d.setCar(id); await d.start(); d.setCam(cam); const G = d.G; if (s0) { const p = d.W.way.at(s0, d.opt.dir * 1.45, {}), g = { n: [0, 1, 0] }; d.W.ground(p.x, p.z, g, 0); G.c.reset(p.x, g.h + 0.03, p.z, Math.atan2(-p.tx * d.opt.dir, -p.tz * d.opt.dir), g.n); G.prevS = s0; d.camI.snap = true } return G }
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
      W.traffic?.update(dt, c, S, { x: c.p[0], z: c.p[2] }); if (traza) traza({ t, c, R, dir, W, S }); con && S.update(dt, c, true); R.project(c.p[0], c.p[2], pr); const P = dir > 0 ? pr.s : L - pr.s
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
export function fin() { const d = D(); delete d.input.update; d.opt.dir = 1; localStorage.clear(); for (const k in LS) localStorage.setItem(k, LS[k]) }
export function foto(dist, a, h, f = 40) { document.getElementById('foto')?.remove(); const o = D().spm.c.origin(); return mira(o[0], o[2], dist, a, h, f) }

// Una vuelta sin dibujar a cada recorrido de la UAB con la física real: dice si se puede completar y con qué se choca
export async function vueltas(id = 'i20', { modos = [0, 1, 2, 3, 4], dirs = [1, -1], push = 0.62, traf = false } = {}) {
  const [{ CARS }] = await Promise.all([import('/src/cars/specs.js')]), W = D().W, was = W.streets.mode, out = []
  for (const m of modos) for (const dir of dirs) { W.mode(m); W.traffic?.reset(m, dir, traf); const L = W.way.L; W.obs.m.forEach((q) => q.circles.forEach((o) => (o.gone = false))); const r = drive(W, CARS.find((c) => c.id === id), { dir, s0: dir > 0 ? 6 : L - 6, s1: dir > 0 ? L - 6 : 6, push, traf, max: 420 }); out.push({ m, dir, ok: r.done, t: r.t, off: r.off, maxu: r.maxu, stuck: r.stuck, dmg: r.dmg, nh: r.nh, hits: r.hits }) }
  W.mode(was); W.traffic?.reset(was, D().opt.dir, !!+D().opt.traffic); return out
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
    for (let t = 0; t < sec; t += 1 / 60) { for (let i = 0; i < 10; i++) T.step(1 / 600); T.update(1 / 60, car, null, p); if (!(((t * 60) | 0) % 20)) for (const c of T.list) for (const k of T.list) if (c.on && k.on && T.list.indexOf(c) < T.list.indexOf(k) && encima(c, k)) solapes.add([c, k].map((q) => (q.bus ? 'bus ' + q.phase : 'coche') + (q.over ? ' adelantando' : '') + (q.shy ? ' arrimado' : '') + (q.dir > 0 ? '>' : '<') + ' ' + ((q.s / 10) | 0) * 10 + '/' + q.u.toFixed(1)).join(' con ')) ; for (const c of T.list) { if (!c.on) continue; const w = c.bus && c.phase === 'wait'; v += c.v; n++; pico = Math.max(pico, Math.abs(Math.hypot(c.vx, c.vz) - c.v)); const k = c.v < 0.1 && !w ? (quieto.get(c) || 0) + 1 / 60 : 0; quieto.set(c, k); if (k > 20 && k < 20.02) mal.push([t | 0, c.bus ? 'bus' : 'coche', c.phase || '', c.s | 0, c.dir, c.u.toFixed(1), c.loose ? 'golpeado' : ''].join(' ')) } }
    return { modo, dir, media: +((v / n) * 3.6).toFixed(1), pico: +pico.toFixed(1), solapes: [...solapes], mal: mal.filter((q, i) => q !== mal[i - 1]) }
  } finally { Math.random = azar; W.mode(was); T.reset(was, D().opt.dir, !!+D().opt.traffic) }
}
