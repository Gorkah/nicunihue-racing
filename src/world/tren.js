// Ferrocarril: vía, catenaria, andenes, boca de túnel y convoyes de FGC. Lo comparten la estación del campus y la línea que
// acompaña la carretera de les Planes, que además trae sus puentes, la C-16 y las vallas (datos de tools/via.py).
import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, canvas, rng, pbr } from './util.js'
import { railing } from './campusDetail.js'
import { barrier } from './streets.js'
const { PI, acos, atan2, cos, sin, hypot, min, max, abs, sign, sqrt } = Math
const CONC = hex(0xb3aea2), CONC2 = hex(0x8f8b81), STEEL = hex(0x767d81), DARK = hex(0x2a2e31), WOOD = hex(0x8a6844), WHITE = hex(0xe9ebe8), GLASS = hex(0x10181d), LIME = hex(0x86bc25), BLACK = hex(0x050505), GREEN = hex(0x00693f)
const RUST = hex(0x5a4032), SHINE = hex(0xa9adb0), BAL = hex(0x8a8276)

// recorrido a partir de una lista plana [x, z, cota, …]
export function track(a, up = 0) { const P = []; for (let i = 0; i < a.length; i += 3) P.push([a[i], a[i + 2] + up, a[i + 1]]); const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return { P, s, L: s.at(-1) } }
export function at({ P, s }, u) { let lo = 0, hi = s.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; s[m] <= u ? (lo = m) : (hi = m - 1) } const f = max(0, (u - s[lo]) / (s[lo + 1] - s[lo] || 1)), a = P[lo], b = P[lo + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, atan2(b[0] - a[0], b[2] - a[2])] }

// carriles, traviesas, balasto y, si `mast` no es 0, postes a ese lado con su hilo de contacto
export function rails(k, bed, t, { r, to = t.L, sleepers = to, mast = 0, bank = [[-4.1, -1.15], [-2.3, -0.2], [2.3, -0.2], [4.1, -1.15]], free = () => true, mastAt = 3.6 }) {
  let prev; for (let u = 0; u < min(to, t.L); u += 4) {
    const [x, y, z, yaw] = at(t, u), c = cos(yaw), s = sin(yaw), row = bank.map(([a, b]) => [x + a * c, y + b, z - a * s]); k.at(0, 0, 0)
    if (prev) for (let i = 0; i < 3; i++) { const v = 0.9 + r() * 0.2; bed.face(prev[i], row[i], row[i + 1], prev[i + 1], BAL.map((e) => e * v), 1) }
    prev = row; const e = at(t, min(t.L, u + 4)), l = min(4, t.L - u), tilt = -atan2(e[1] - y, l); k.at(x, y, z, yaw, tilt)
    for (const g of [-0.76, 0.76]) { k.bx(g, -0.08, l / 2, 0.07, 0.16, l + 0.06, RUST, 0.8, 0.4); k.bx(g, 0.005, l / 2, 0.06, 0.012, l + 0.06, SHINE, 0.25, 0.9) }
    if (u < sleepers) for (let j = 0; j < 6; j++) k.bx(0, -0.18, 0.33 + j * 0.667, 2.6, 0.1, 0.26, CONC2, 0.95)
    if (!mast) continue
    if (u % 40 === 20 && u > 24 && free(x + mast * mastAt * c, z - mast * mastAt * s)) { k.at(x, y, z, yaw); k.bx(mast * mastAt, 3.1, 0, 0.2, 7.4, 0.2, STEEL, 0.6, 0.5); k.rod([mast * mastAt, 6.4, 0], [0, 6.0, 0], 0.035, STEEL, 0.5, 0.5, 5); k.rod([mast * mastAt, 5.5, 0], [0.4 * mast, 5.45, 0], 0.03, STEEL, 0.5, 0.5, 5) }
    if (u) { const sag = (v) => 6.0 - 0.5 * sin(((v % 40) / 40 + 0.5) * PI) ** 2; k.at(0, 0, 0); k.rod([x, y + 5.35, z], [e[0], e[1] + 5.35, e[2]], 0.012, DARK, 0.5, 0.5, 3); k.rod([x, y + sag(u), z], [e[0], e[1] + sag(u + 4), e[2]], 0.012, DARK, 0.5, 0.5, 3) }
  }
}
// balasto: piedra suelta con óxido junto a los carriles
export function ballast(bed, scene) {
  const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }); stone.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;')
    s.fragmentShader = 'varying vec3 wP;float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\n' + s.fragmentShader.replace('#include <map_fragment>', `{vec2 p=wP.xz*17.,i=floor(p);float d=9.,e=9.,id=0.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 c=i+vec2(a,b);vec2 o=c+vec2(hh(c),hh(c+7.3))-p;float l=dot(o,o);if(l<d){e=d;d=l;id=hh(c+3.1);}else if(l<e)e=l;}float n=1.-smoothstep(.03,.14,fwidth(wP.x)+fwidth(wP.z));diffuseColor.rgb*=mix(.78,(.45+.75*id)*(.35+.65*smoothstep(0.,.22,sqrt(e)-sqrt(d))),n);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,.86,.68),.35);}`)
  }; stone.customProgramCacheKey = () => 'balasto'; return bed.mesh(stone, scene)
}
// boca de túnel de hormigón, negra por dentro; z local hacia fuera. `a`: media luz, `h`: gálibo, `d`: fondo, `flare`: abertura de las aletas
export function mouth(k, x, y, z, yaw, { a = 5.3, h = 6.1, d = 9, side = 2.6, wing = 4, flare = 0, back = 0, earth = back } = {}) {
  k.at(x, y, z, yaw); const m = h / 2 - 0.45; if (earth) k.bx(0, h + 1.6, -0.5 - (d + back) / 2, (a + side) * 2 - 0.5, 0.1, d + back, [0.3, 0.25, 0.17], 1) // cubierta de tierra
  for (const q of [-1, 1]) { k.bx(q * (a + side / 2), m, (1 - d) / 2, side, h + 1.3, d + 1, CONC, 0.95); k.bx(q * (a - 0.04), m, (0.6 - d) / 2, 0.06, h + 1.3, d + 0.4, BLACK, 1); k.bx(q * (a + side + wing / 2 - 0.4), h / 2 - 0.05, 1.6, wing, h + 0.9, 0.5, CONC2, 0.95, 0, -q * flare) }
  k.bx(0, h + 0.8, (1 - d - back) / 2, (a + side) * 2, 1.6, d + 1 + back, CONC, 0.95); k.bx(0, m, 0.4 - d, a * 2 + 0.4, h + 1.5, 0.4, BLACK, 1); k.bx(0, h - 0.04, (0.6 - d) / 2, a * 2, 0.06, d + 0.4, BLACK, 1)
}
const plates = new Map()
export function plate(name) { if (!plates.has(name)) plates.set(name, new T.MeshStandardMaterial({ roughness: 0.5, map: canvas(1024, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#ff7a00'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.font = '900 52px Arial'; c.fillText('FGC', 8, 82); c.fillStyle = '#222'; c.font = 'bold 72px Arial'; c.fillText(name, 160, 90, 840) }) })); return plates.get(name) }

// coche de FGC con testero (`cab`) o intermedio
function car(cab) {
  const b = new Kit().at(0, 0, 0), L = 19.4, z0 = -L / 2
  b.bx(0, 0.62, 0, 2.5, 0.5, L - 1.2, DARK, 0.8); b.bx(0, 1.42, 0, 2.74, 1.1, L, WHITE, 0.3, 0.2); b.bx(0, 2.52, 0, 2.7, 1.12, L, GLASS, 0.12, 0.2); b.bx(0, 3.3, 0, 2.72, 0.46, L, WHITE, 0.3, 0.2); b.bx(0, 3.62, 0, 2.3, 0.22, L - 0.5, hex(0xb7babb), 0.6, 0.2); b.bx(0, 3.86, 1.5, 1.7, 0.3, 5, STEEL, 0.6, 0.3)
  b.bx(0, 0.95, 0, 2.75, 0.14, L, LIME, 0.4, 0.1)
  for (const s of [-1, 1]) { for (const z of [-6.2, 0, 6.2]) { b.bx(s * 1.36, 2.02, z, 0.04, 2.25, 1.5, LIME, 0.35, 0.1); for (const e of [-0.37, 0.37]) b.bx(s * 1.375, 2.45, z + e, 0.03, 1.1, 0.52, GLASS, 0.1, 0.2) } for (const z of [-9.1, -4.4, -1.8, 1.8, 4.4, 9.1]) b.bx(s * 1.36, 2.52, z, 0.02, 1.12, 0.14, WHITE, 0.4) }
  for (const z of [-6.6, 6.6]) for (const w of [-1.05, 1.05]) for (const x of [-0.76, 0.76]) b.rod([x - 0.06, 0.42, z + w], [x + 0.06, 0.42, z + w], 0.42, DARK, 0.6, 0.5, 14)
  for (const z of [-6.6, 6.6]) b.bx(0, 0.5, z, 1.9, 0.34, 2.9, hex(0x3a3d3f), 0.8, 0.2)
  if (cab) { const e = z0 - 0.02; b.bx(0, 1.9, e - 0.28, 2.6, 2.2, 0.62, hex(0x1a1d1f), 0.3, 0.2); b.bx(0, 2.55, e - 0.6, 2.2, 1.05, 0.06, GLASS, 0.08, 0.2); b.bx(0, 1.2, e - 0.42, 2.66, 0.9, 0.62, LIME, 0.35, 0.1); for (const s of [-0.92, 0.92]) b.bx(s, 1.5, e - 0.75, 0.34, 0.15, 0.05, hex(0xffffff), 0.1); b.bx(0, 3.2, e - 0.5, 1.5, 0.24, 0.2, hex(0xffa62b), 0.5); b.bx(0, 0.72, e - 0.6, 0.5, 0.34, 0.6, DARK, 0.6) }
  else for (const e of [z0 - 0.2]) b.bx(0, 2, e, 1.9, 2.4, 0.5, DARK, 0.95)
  return b
}
// Trenes de cuatro coches. Cada línea: { t, dir, from(cam), to, stops: [u de la cabeza], end }. `dist(cam)`: lejanía a la línea.
export function convoy(scene, lines, { dist, near, far, gap = 13, speed = 13.5 }) {
  const kits = [car(true), car(false)], trains = lines.map((l) => { const g = new T.Group(); scene.add(g); g.visible = false; const cars = [0, 1, 2, 3].map((i) => { const m = kits[i === 0 || i === 3 ? 0 : 1].mesh(pbr(), null); g.add(m); return m }); return { stops: [], ...l, g, cars, u: 0, v: speed, k: 0, hold: 0, on: false } })
  let next = 0, wait = 2
  const tick = (dt, cam) => {
    wait -= dt; const d = dist(cam); dt = min(dt, 0.1)
    if (wait <= 0 && d < near && !trains[next].on) { const t = trains[next]; t.on = true; t.u = t.from(cam); t.v = speed; t.hold = 0; t.k = t.stops.findIndex((s) => (s - t.u) * t.dir > 40); if (t.k < 0) t.k = 99; next = (next + 1) % trains.length; wait = gap }
    for (const t of trains) {
      if (!t.on) continue; t.g.visible = d < far
      if (t.hold > 0) { if ((t.hold -= dt) <= 0) t.k++ } else { // frena para entrar en la estación y arranca con suavidad
        const rem = t.stops[t.k] === undefined ? 1e9 : (t.stops[t.k] - t.u) * t.dir; t.v = min(speed, t.v + 0.9 * dt, sqrt(1.7 * max(0, rem)) + 0.2); t.u += t.dir * t.v * dt; if (rem < 0.3) { t.hold = 13; t.v = 0 }
      }
      if (t.dir > 0 ? t.u > t.to : t.u < t.to) { t.on = t.g.visible = false; continue }
      t.cars.forEach((m, i) => { const c = t.u - t.dir * (10 + i * 20), a = c - 6.6, b = c + 6.6; m.visible = a > -7 && b < t.end; if (!m.visible) return; const A = at(t.t, max(0, a)), B = at(t.t, b), f = i === 3 ? -1 : 1, dir = t.dir * f, yaw = atan2(B[0] - A[0], B[2] - A[2]) + (dir > 0 ? PI : 0); m.matrix.makeRotationY(yaw).setPosition((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); if (a < 0) { const e = at(t.t, 0); m.matrix.setPosition(e[0] + sin(e[3]) * c, e[1], e[2] + cos(e[3]) * c) } m.matrixWorldNeedsUpdate = true })
    }
  }
  tick.trains = trains; return tick
}

// ---- Línea Barcelona–Vallès junto a la carretera de les Planes
const near2 = (l, x, z) => { let b = 1e9, i = 0; for (let j = 0; j < l.length; j++) { const d = (l[j][0] - x) ** 2 + (l[j][l[j].length > 2 ? 2 : 1] - z) ** 2; if (d < b) { b = d; i = j } } return [sqrt(b), i] }
const toSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], f = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(a[0] + dx * f - x, a[1] + dz * f - z) }
const UP = 0.5 // del terreno a la cabeza del carril
export function line(scene, W, terrain, obs, road) {
  const D = W.tren, k = new Kit(), bed = new Kit(), gate = new Geo(), r = rng(52), o = {}, H = (x, z) => terrain.height(x, z), waiting = []
  const main = D.vies.map((a) => track(a, UP)), side = D.apart.map((a) => track(a, UP)), all = [...main, ...side], off = (x, z) => { road.project(x, z, o); return o.d - road.lerp(road.w, o.i, o.f) / 2 }
  for (const b of D.ponts) bridge(k, gate, b, { obs, off, all, H })
  if (gate.i.length) gate.mesh(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.79 }), scene)
  motorway(k, scene, W, { H, off, obs, D })
  if (main.length < 2) { k.done(scene); return { tick() {}, waiting } }
  const slab = D.andanes.flatMap((a) => a.t.map((q) => [[q[0], q[1]], [q[2], q[3]]])), deck = D.ponts.flatMap((b) => b.p.map((q) => [q[0], q[1], b.w / 2])), free = (x, z) => off(x, z) > 1.6 && slab.every(([a, b]) => toSeg(x, z, a, b) > 2.3) && deck.every((q) => hypot(q[0] - x, q[1] - z) > q[2] + 1)
  const bank = [[-2.6, -0.95], [-1.75, -0.2], [1.75, -0.2], [2.6, -0.95]]
  // el poste va por fuera: al lado contrario de la otra vía
  main.forEach((t, i) => { const [x, , z, yaw] = at(t, t.L / 2), p = main[1 - i].P, q = p[near2(p, x, z)[1]]; t.left = sign((q[0] - x) * cos(yaw) - (q[2] - z) * sin(yaw)); rails(k, bed, t, { r, bank, mast: -t.left, free, mastAt: 2.9 }) })
  for (const t of side) rails(k, bed, t, { r, bank })
  // boca del túnel de Collserola, por donde llega de Barcelona
  { const a = at(main[0], 0.5), b = at(main[1], 0.5); mouth(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, a[3], { a: 4.9, h: 6.2, side: 4, wing: 5, flare: 0.45, back: 4 }) }
  const stations = platforms(k, scene, D, { all, H, off, obs, r, road, waiting })
  k.done(scene); ballast(bed, scene)
  // circulan por la derecha; quien se aleja del túnel lleva la otra vía a su izquierda
  const out = main.find((t) => t.left > 0) || main[0], back = main.find((t) => t !== out), u = (t, [x, z]) => t.s[near2(t.P, x, z)[1]], P = out.P.filter((_, i) => i % 6 === 0); let uc = 0
  const dist = (cam) => { const [d, i] = near2(P, cam.x, cam.z); uc = out.s[i * 6]; return d }
  const tick = convoy(scene, [{ t: out, dir: 1, from: () => max(-10, min(out.L - 100, uc - 480)), to: out.L + 70, end: out.L, stops: stations.map((s) => u(out, s) + 40).sort((a, b) => a - b) }, { t: back, dir: -1, from: () => max(100, min(back.L, uc + 520)), to: -80, end: back.L, stops: stations.map((s) => u(back, s) - 40).sort((a, b) => b - a) }], { dist, near: 420, far: 1100, gap: 21, speed: 16.5 })
  return { tick, waiting }
}
function platforms(k, scene, D, { all, H, off, obs, r, road, waiting }) {
  const mid = [], o = {}, YEL = hex(0xf0c419), PAV = hex(0xa7a196)
  for (const { t } of D.andanes) {
    const n = t.length, m = t[n >> 1], cx = (m[0] + m[2]) / 2, cz = (m[1] + m[3]) / 2, name = road.project(cx, cz, o).s < 6900 ? 'Baixador de Vallvidrera' : 'Les Planes', Y = t.map((q) => q[4] + UP + 0.95), E = (i, e) => [t[i][e * 2], t[i][e * 2 + 1]], C = (i) => [(t[i][0] + t[i][2]) / 2, (t[i][1] + t[i][3]) / 2]
    // ¿por qué bordes pasa una vía?
    const rail = [0, 1].map((e) => { const p = E(n >> 1, e); return min(...all.map((q) => near2(q.P, ...p)[0])) < 3.4 })
    k.at(0, 0, 0)
    for (let i = 0; i + 1 < n; i++) {
      const j = i + 1; if (hypot(C(j)[0] - C(i)[0], C(j)[1] - C(i)[1]) > 12) continue
      const v = (i, e, y) => [E(i, e)[0], y, E(i, e)[1]], inset = (i, e, a) => { const [p, q] = [E(i, e), E(i, 1 - e)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + ((q[0] - p[0]) * a) / l, Y[i] + 0.012, p[1] + ((q[1] - p[1]) * a) / l] }
      k.face(v(i, 0, Y[i]), v(j, 0, Y[j]), v(j, 1, Y[j]), v(i, 1, Y[i]), PAV, 0.9)
      for (const e of [0, 1]) {
        const g = min(H(...E(i, e)), H(...E(j, e)), Y[i] - 1.4) - 0.3; k.face(v(i, e, Y[i]), v(j, e, Y[j]), v(j, e, g), v(i, e, g), CONC2, 0.95); if (rail[e]) k.face(inset(i, e, 0.28), inset(j, e, 0.28), inset(j, e, 0.42), inset(i, e, 0.42), YEL, 0.7)
        if (off(...E(i, e)) < 45) obs.seg(...E(i, e), ...E(j, e), g, max(Y[i], Y[j]), { mu: 0.55, kind: 'wall', soft: 2 })
      }
    }
    for (const i of [0, n - 1]) { const g = min(H(...E(i, 0)), H(...E(i, 1))) - 0.4; k.face([E(i, 0)[0], Y[i], E(i, 0)[1]], [E(i, 1)[0], Y[i], E(i, 1)[1]], [E(i, 1)[0], g, E(i, 1)[1]], [E(i, 0)[0], g, E(i, 0)[1]], CONC2, 0.95); if (off(...E(i, 0)) < 45) obs.seg(...E(i, 0), ...E(i, 1), g, Y[i], { mu: 0.55, kind: 'wall', soft: 2 }) }
    // marquesina en el tercio central, con bancos y rótulos
    const a = Math.round(n * 0.32), b = Math.round(n * 0.7)
    for (let i = a; i < b; i++) {
      const p = C(i), q = C(i + 1), L = hypot(q[0] - p[0], q[1] - p[1]), w = hypot(t[i][2] - t[i][0], t[i][3] - t[i][1]); if (L > 12 || w < 2.2) continue
      const yaw = atan2(q[0] - p[0], q[1] - p[1]), W = min(w - 0.5, 4.4); k.at(p[0], Y[i], p[1], yaw, -atan2(Y[i + 1] - Y[i], L)); k.bx(0, 3.75, L / 2, W, 0.2, L + 0.06, WHITE, 0.6, 0.1); k.bx(0, 3.6, L / 2, 0.4, 0.18, L + 0.06, LIME, 0.5, 0.2)
      if ((i - a) % 2 === 0) { k.rod([0, -0.1, 0.2], [0, 3.7, 0.2], 0.1, LIME, 0.5, 0.3, 10); k.bx(0.42, 0.45, 2.2, 0.42, 0.06, 1.8, WOOD, 0.8); k.bx(0.42, 0.22, 2.2, 0.28, 0.42, 0.1, DARK, 0.6) }
      if (i === a + 1 || i === b - 2) for (const e of [0, PI]) { const s = new T.Mesh(new T.PlaneGeometry(4.2, 0.52), plate(name)); s.position.set(p[0], Y[i] + 3.2, p[1]); s.rotation.y = yaw + PI / 2 + e; s.translateZ(0.1); scene.add(s) }
      if (r() < 0.75) { const e = rail[0] && (!rail[1] || r() < 0.5) ? 0 : 1, s = (e ? 1 : -1) * (0.35 + r() * max(0, w / 2 - 1.3)), f = r() * L, tx = (t[i][2] - t[i][0]) / w, tz = (t[i][3] - t[i][1]) / w; waiting.push({ x: p[0] + (q[0] - p[0]) * (f / L) + tx * s, z: p[1] + (q[1] - p[1]) * (f / L) + tz * s, y: Y[i] + ((Y[i + 1] - Y[i]) * f) / L + 0.02, yaw: atan2(tx * (e ? 1 : -1), tz * (e ? 1 : -1)) + (r() - 0.5) * 0.9, pose: r() < 0.5 ? 0 : 3, bag: r() < 0.5 ? 1 : 0 }) }
    }
    if (!mid.some((q) => hypot(q[0] - cx, q[1] - cz) < 120)) mid.push([cx, cz])
  }
  return mid
}
// puente o pasarela: losa con barandillas, muros en la rampa y pilas donde no estorban
function bridge(k, gate, b, { obs, off, all, H }) {
  const P = b.p, w = b.w / 2, foot = b.k === 'peu', n = P.length, col = foot ? hex(0x9c978c) : [0.165, 0.164, 0.16], rail = (x, z) => min(1e9, ...all.map((q) => near2(q.P, x, z)[0])), clear = (q) => rail(q[0], q[1]) > 5.2 && off(q[0], q[1]) > 2.2; let last = 0, u = 0, solid = false
  // cantos del tablero con la dirección media de cada punto: en curva las caras casan sin rendijas
  const dir = P.map((_, i) => { const a = P[max(0, i - 1)], c = P[min(n - 1, i + 1)], l = hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l] }), edge = (i, q) => [P[i][0] + dir[i][1] * q * w, P[i][1] - dir[i][0] * q * w]
  for (let i = 0; i + 1 < n; i++) {
    const a = P[i], c = P[i + 1], L = hypot(c[0] - a[0], c[1] - a[1]), yaw = atan2(c[0] - a[0], c[1] - a[1]), pitch = -atan2(c[2] - a[2], L), l = hypot(L, c[2] - a[2]) + 0.08 + w * acos(min(1, dir[i][0] * dir[i + 1][0] + dir[i][1] * dir[i + 1][1])), up = (a[2] + c[2] - a[3] - c[3]) / 2, th = foot ? 0.45 : 0.7; u += L
    k.at(a[0], a[2], a[1], yaw, pitch); k.bx(0, -th / 2, L / 2, b.w, th, l, CONC, 0.9); k.bx(0, 0.012, L / 2, b.w - 0.5, 0.025, l, col, 0.93); for (const q of [-1, 1]) k.bx(q * (w - 0.1), 0.06, L / 2, 0.24, 0.42, l, CONC2, 0.9)
    k.at(a[0], a[2], a[1], yaw); for (const q of [-1, 1]) railing(k, q * (w - 0.1), 0.26, c[2] - a[2] + 0.26, L, 0.95, foot ? GREEN : STEEL)
    // rampa maciza hasta el estribo; a partir de ahí, tablero al aire
    const wall = !foot && clear(a) && clear(c), near = off(a[0], a[1]) < 45; if (!foot && wall !== solid && i) { const h = a[2] - a[3] + 0.3; if (h > 0.5) k.bx(0, -0.2 - h / 2, 0, b.w, h, 0.5, CONC2, 0.95) } solid = wall
    if (up < 0.15) continue
    if (wall || (foot && up < 1.3)) for (const q of [-1, 1]) { // rampa maciza entre muros
      const A = edge(i, q), B = edge(i + 1, q), ga = min(a[3], H(...A)) - 0.4, gb = min(c[3], H(...B)) - 0.4; k.at(0, 0, 0); k.face([A[0], ga, A[1]], [B[0], gb, B[1]], [B[0], c[2] - 0.1, B[1]], [A[0], a[2] - 0.1, A[1]], CONC, 0.95)
      if (i % 3 === 0 && a[2] - ga > 0.9) { k.at(A[0], a[2] - 0.15, A[1], atan2(...dir[i])); k.bx(0, (ga - a[2]) / 2, 0, 0.03, a[2] - ga, 0.05, DARK, 0.9) } // junta de encofrado
      if (near) obs.seg(...A, ...B, min(ga, gb), max(a[2], c[2]) + 1, { mu: 0.55, kind: 'wall', soft: 2 })
    }
    else if (up > 2 && u - last > 13 && i > 1 && i < n - 3 && rail(a[0], a[1]) > 3.4 && off(a[0], a[1]) > 1.5) { last = u; const h = a[2] - th - a[3] + 0.6; k.bx(0, -th - 0.25, 0, b.w * 0.8, 0.5, 0.7, CONC2, 0.95); k.rod([0, -th - 0.3, 0], [0, -th - h, 0], foot ? 0.28 : 0.42, CONC, 0.95, 0, 12); if (near) obs.circle(a[0], a[1], foot ? 0.3 : 0.44, a[2], { kind: 'pole', soft: 2 }) }
  }
  // los dos extremos: torre de escaleras si queda en el aire, valla de obra si por ahí se podría colar un coche
  for (const [i, j] of [[0, 1], [n - 1, n - 2]]) {
    const a = P[i], c = P[j], yaw = atan2(a[0] - c[0], a[1] - c[1]), up = a[2] - a[3]; if (foot && up > 2.4) { k.at(a[0], a[3], a[1], yaw); const h = up + 2.9; k.bx(0, h / 2 - 0.4, 1.5, 2.6, h + 0.6, 3, CONC, 0.95); k.bx(0, h / 2, 3.02, 1.5, h - 1, 0.08, GLASS, 0.1, 0.3); k.bx(0, h + 0.1, 1.5, 3, 0.2, 3.4, DARK, 0.7) }
    if (!foot && off(a[0], a[1]) < 40) { const s = (q) => { const x = a[0] + sin(yaw) * 0.7 + cos(yaw) * q * w, z = a[1] + cos(yaw) * 0.7 - sin(yaw) * q * w; return [x, a[2] + 0.03, z] }; barrier(gate, obs, s(-1), s(1)) }
  }
}
// C-16: barreras de hormigón, pórticos de señales y boca del Túnel de Vallvidrera
const PORTICS = [[-4019.6, -622.9], [-3922.6, -418.9], [-4078, -708.2], [-4142.6, -778.3], [-4397.8, -896.8], [-4585.5, -997.5]]
function motorway(k, scene, W, { H, off, obs, D }) {
  const wide = W.roads.filter((q) => q[1] > 9).map(([, w, c]) => { const p = []; for (let i = 0; i < c.length; i += 2) p.push([c[i], c[i + 1]]); return { w, p } })
  const inside = (x, z, self) => wide.some((q) => q !== self && q.p.some((a, i) => i && toSeg(x, z, q.p[i - 1], a) < q.w / 2 - 0.1))
  const jersey = (a, b) => { const L = hypot(b[0] - a[0], b[2] - a[2]), t = hypot(L, b[1] - a[1]) + 0.05; if (L > 9 || L < 0.2) return; k.at(a[0], a[1], a[2], atan2(b[0] - a[0], b[2] - a[2]), -atan2(b[1] - a[1], L)); k.bx(0, 0.02, L / 2, 0.62, 0.5, t, CONC2, 0.95); k.bx(0, 0.5, L / 2, 0.26, 0.76, t, CONC, 0.95); if (min(off(a[0], a[2]), off(b[0], b[2])) < 45) obs.seg(a[0], a[2], b[0], b[2], min(a[1], b[1]) - 0.4, max(a[1], b[1]) + 0.88, { pad: 0.2, mu: 0.4, kind: 'wall', soft: 1.4 }) }
  // mediana: a medio camino entre las dos calzadas
  wide.forEach((q, m) => { let a = null; for (const c of q.p) { let e = null, d = 14; wide.forEach((v, n) => { if (n !== m) { const [f, i] = near2(v.p, c[0], c[1]); if (f < d && i && i < v.p.length - 1) { d = f; e = n > m ? v.p[i] : null } } }); const x = e && (c[0] + e[0]) / 2, z = e && (c[1] + e[1]) / 2, b = e && d > 7 ? [x, H(x, z), z] : null; if (a && b) jersey(a, b); a = b } })
  for (const q of wide) for (const s of [-1, 1]) {
    let a = null; q.p.forEach((c, i) => {
      const p = q.p[max(0, i - 1)], n = q.p[min(q.p.length - 1, i + 1)], l = hypot(n[0] - p[0], n[1] - p[1]) || 1, ox = (-(n[1] - p[1]) / l) * s, oz = ((n[0] - p[0]) / l) * s, e = q.w / 2, x = c[0] + ox * (e + 0.3), z = c[1] + oz * (e + 0.3)
      if (inside(x, z, q) || off(x, z) < 1.4) { a = null; return } const y = H(x, z), b = [x, y, z, c[0] + ox * (e + 0.75), c[1] + oz * (e + 0.75), H(c[0] + ox * (e + 3.8), c[1] + oz * (e + 3.8)) - y]
      if (a) jersey(a, b)
      // en la trinchera del túnel, muro de contención hasta la calle de arriba
      if (a && a[5] > 2.4 && b[5] > 2.4 && hypot(b[3] - a[3], b[4] - a[4]) < 9) { const ya = a[1] + a[5] + 0.3, yb = b[1] + b[5] + 0.3, L = hypot(b[3] - a[3], b[4] - a[4]); k.at(0, 0, 0); k.face([a[3], a[1] - 0.4, a[4]], [b[3], b[1] - 0.4, b[4]], [b[3], yb, b[4]], [a[3], ya, a[4]], CONC, 0.95); k.at(a[3], ya, a[4], atan2(b[3] - a[3], b[4] - a[4]), -atan2(yb - ya, L)); k.bx(0, 0.05, L / 2, 0.42, 0.16, hypot(L, yb - ya) + 0.05, CONC2, 0.95); if (i % 2) k.bx(0, (a[1] - ya) / 2, 0, 0.05, ya - a[1], 0.05, DARK, 0.9) }
      a = b
    })
  }
  const board = (big, small) => new T.MeshStandardMaterial({ roughness: 0.55, map: canvas(1024, 384, (c) => { c.fillStyle = '#0b4ea2'; c.fillRect(0, 0, 1024, 384); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(16, 16, 992, 352); c.fillStyle = '#e8650c'; c.fillRect(52, 52, 210, 92); c.fillStyle = '#fff'; c.font = 'bold 66px Arial'; c.fillText('C-16', 80, 122); c.font = 'bold 104px Arial'; c.fillText(big, 52, 250, 920); c.font = '66px Arial'; c.fillText(small, 52, 334, 920) }) })
  const signs = [board('Sant Cugat', 'Rubí · Terrassa'), board('Barcelona', 'Túnels de Vallvidrera')]
  for (const [x, z] of PORTICS) {
    // calzadas que cubre: una de tres carriles o dos separadas
    const under = wide.map((q) => { const [d, i] = near2(q.p, x, z); return { d, i, q } }).filter((q) => q.d < 17).sort((a, b) => a.d - b.d).slice(0, 2); if (!under.length) continue
    const { q, i } = under[0], a = q.p[max(0, i - 1)], b = q.p[min(q.p.length - 1, i + 1)], other = under[1]?.q.p[under[1].i], two = other && hypot(other[0] - q.p[i][0], other[1] - q.p[i][1]) > 7, c = two ? [(other[0] + q.p[i][0]) / 2, (other[1] + q.p[i][1]) / 2] : q.p[i]
    // el rumbo se toma alejándose del túnel, hacia el noroeste
    let yaw = atan2(b[0] - a[0], b[1] - a[1]); if (sin(yaw) * -0.7 + cos(yaw) * -0.7 < 0) yaw += PI; const hw = two ? hypot(other[0] - q.p[i][0], other[1] - q.p[i][1]) / 2 + q.w / 2 + 0.9 : q.w / 2 + 0.9, y = H(c[0], c[1])
    if ([-1, 1].some((s) => off(c[0] + cos(yaw) * s * hw, c[1] - sin(yaw) * s * hw) < 1.5)) continue
    k.at(c[0], y, c[1], yaw); for (const s of [-1, 1]) k.bx(s * hw, 3.6, 0, 0.36, 7.8, 0.36, STEEL, 0.5, 0.5); for (const e of [6.7, 7.5]) k.bx(0, e, 0, hw * 2, 0.18, 0.3, STEEL, 0.5, 0.5); for (let v = -hw + 1; v < hw; v += 1.6) k.bx(v, 7.1, 0, 0.09, 0.85, 0.12, STEEL, 0.5, 0.5, 0, 0, v % 3.2 > 1.6 ? 0.7 : -0.7)
    // por la derecha de cada sentido: hacia Sant Cugat, la mitad de -x; hacia Barcelona, la de +x
    for (const [m, s, e] of [[0, -1, PI], [1, 1, 0]]) { const p = new T.Mesh(new T.PlaneGeometry(6.2, 2.33), signs[m]), v = s * hw * 0.5; p.position.set(c[0] + cos(yaw) * v, y + 7.15, c[1] - sin(yaw) * v); p.rotation.y = yaw + e; p.translateZ(0.24); p.castShadow = true; scene.add(p); k.bx(v, 7.15, 0, 6.3, 2.4, 0.2, DARK, 0.7) }
  }
  for (const [x, z, yaw, y] of D.boques) mouth(k, x, y, z, yaw, { a: 8, h: 6.8, d: 6, side: 4.2, wing: 6, flare: 0.5, back: 4 })
}
