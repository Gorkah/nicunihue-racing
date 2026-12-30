// Vida y mobiliario del Parc de l'Alba: semáforos, señales, paradas, obras, camiones, vallas, vías, AP-7 y gente.
import { enSolar } from './quedada.js'
import * as T from '../../lib/three.module.js'
import { Kit, hex, canvas, rng, signMat, pbr, noise, NOISE } from './util.js'
import { loosePost, markPart } from './breakables.js'
import { car, BODIES, parkedCars } from './campusCars.js'
import { track, rails, ballast } from './tren.js'

const X = -2208, Z = -2336, { PI, sin, cos, atan2, hypot, min, max, floor, round, abs } = Math
const STEEL = hex(0x59646a), DARK = hex(0x1d2124), WHITE = hex(0xecebe6), CONC = hex(0xaaa69b), GLASS = hex(0x9fb4b6), WOOD = hex(0x8a6844), OCHRE = hex(0xe3a021), GREEN = hex(0x1f6b52), RED = hex(0xa81f1b), GREY = hex(0x8f9699), RUST = hex(0x8a4a2c), TYRE = hex(0x141414), SILVER = hex(0xb9bfc1), WINDOW = hex(0x0d1418), BLUE = hex(0x1f4c86)

// Medianas y glorietas: tierra, hierba seca y amapolas en la rotonda grande
export function prat() {
  const m = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5 })
  m.onBeforeCompile = (s) => {
    noise(s); s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;')
    s.fragmentShader = `varying vec3 wP;\n${NOISE}` + s.fragmentShader.replace('#include <map_fragment>', `{vec2 p=wP.xz;float px=fwidth(p.x)+fwidth(p.y),big=vn(p*.13)*.6+vn(p*.41)*.4,blade=mix(.5+.95*vn(p*vec2(43.,17.))*(.5+vn(p.yx*vec2(37.,13.)+7.)),1.,smoothstep(.02,.14,px));
 vec3 c=mix(vec3(.085,.115,.036),vec3(.215,.185,.085),smoothstep(.32,.7,big))*(.65+.7*big)*blade;c=mix(c,vec3(.15,.105,.07)*(.8+.4*vn(p*7.)),smoothstep(.56,.74,vn(p*.7+5.))*.7);
 float r=length(p-vec2(${(X + 133.8).toFixed(1)},${(Z + 1028.6).toFixed(1)}));if(r<42.){vec2 q=p*3.1,i=floor(q);float h=hh(i),d=length(q-i-.25-.5*vec2(hh(i+7.),hh(i+13.)));float am=step(.68,h)*(1.-smoothstep(.10,.2+px*2.,d));vec3 rj=mix(vec3(.16,.075,.03),vec3(.30,.045,.02),big);c=mix(c,rj*blade,.24*smoothstep(.3,.65,vn(p*.09+3.)));c=mix(c,vec3(.52,.03,.012),am*(1.-smoothstep(.08,.4,px)));}
 diffuseColor.rgb=c;}`)
  }
  m.customProgramCacheKey = () => 'prat'; return m
}
// Carril bici: aglomerado rojizo gastado
export function bici() {
  const m = new T.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.6 })
  m.onBeforeCompile = (s) => { noise(s); s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;'); s.fragmentShader = `varying vec3 wP;\n${NOISE}` + s.fragmentShader.replace('#include <map_fragment>', `{vec2 p=wP.xz;float px=fwidth(p.x)+fwidth(p.y);diffuseColor.rgb=mix(vec3(.235,.085,.055),vec3(.165,.10,.08),smoothstep(.3,.8,vn(p*.4)))*(.75+.3*vn(p*1.7))*mix(.7+.6*vn(p*34.),1.,smoothstep(.02,.15,px));}`) }
  m.customProgramCacheKey = () => 'bici'; return m
}

// camión con la cabina hacia −z. tipo: 0 caja, 1 articulado con lona, 2 volquete, 3 hormigonera
function truck(k, type, tone) {
  const L = [8.2, 16.4, 7.6, 8.6][type], z0 = -L / 2, wheel = (z, tw = 1) => { for (const q of [-1, 1]) { k.rod([q * 0.78, 0.5, z], [q * 1.23, 0.5, z], 0.5, TYRE, 0.95, 0, 14); k.disc([q * 1.235, 0.5, z, q], 'x', 0.3, SILVER, 0.4, 0.6, 12); k.disc([q * 1.24, 0.5, z, q], 'x', 0.13, DARK, 0.6, 0.3, 8) } }
  k.bx(0, 1.05, z0 + 1.15, 2.42, 1.1, 2.2, tone, 0.35, 0.2); k.bx(0, 2.15, z0 + 1.2, 2.4, 1.15, 2.1, tone, 0.35, 0.2); k.bx(0, 2.95, z0 + 1.35, 2.2, 0.5, 1.7, tone, 0.35, 0.2)
  k.bx(0, 2.12, z0 + 0.13, 2.14, 0.95, 0.06, WINDOW, 0.08, 0.2); for (const q of [-1, 1]) { k.bx(q * 1.2, 2.15, z0 + 1, 0.05, 0.8, 1.1, WINDOW, 0.08, 0.2); k.bx(q * 1.42, 2.2, z0 + 0.2, 0.12, 0.75, 0.25, DARK, 0.6); k.bx(q * 0.85, 0.85, z0 - 0.01, 0.42, 0.24, 0.1, WHITE, 0.15, 0.3) } k.bx(0, 1.35, z0 + 0.03, 1.7, 0.45, 0.04, DARK, 0.6); k.bx(0, 0.55, z0 + 0.1, 2.42, 0.4, 0.3, DARK, 0.7)
  k.bx(0, 0.85, 0.6, 0.9, 0.28, L - 1.4, DARK, 0.8, 0.3); wheel(z0 + 1.35)
  if (type === 0) { k.bx(0, 2.35, 1.15, 2.5, 2.65, L - 2.6, WHITE, 0.55, 0.1); k.bx(0, 2.6, 1.15, 2.53, 0.5, L - 3.4, tone, 0.5, 0.1); wheel(L / 2 - 1.7) }
  if (type === 1) { wheel(z0 + 4.6); k.bx(0, 2.52, 1.4, 2.54, 2.75, L - 3, tone, 0.75, 0); k.bx(0, 1.18, 1.4, 2.56, 0.16, L - 3, SILVER, 0.4, 0.6); for (let z = -L / 2 + 3.6; z < L / 2 - 0.4; z += 0.65) for (const q of [-1, 1]) k.bx(q * 1.275, 2.5, z, 0.012, 2.5, 0.05, DARK, 0.8); for (const z of [L / 2 - 4.2, L / 2 - 2.9, L / 2 - 1.6]) wheel(z) }
  if (type === 2) { for (const q of [-1, 1]) k.bx(q * 1.2, 1.95, 1.2, 0.1, 1.3, L - 2.8, tone, 0.6, 0.2); k.bx(0, 1.3, 1.2, 2.4, 0.12, L - 2.8, tone, 0.6, 0.2); for (const z of [2.6 - L / 2 + 0.05, L / 2 - 0.25]) k.bx(0, 1.95, z, 2.4, 1.3, 0.1, tone, 0.6, 0.2); k.bx(0, 2.35, 1.2, 2.1, 0.45, L - 3.4, hex(0x8f7350), 1); wheel(L / 2 - 2.6); wheel(L / 2 - 1.3) }
  if (type === 3) { k.rod([0, 2.1, -1.4], [0, 2.75, 1.6], 0.85, WHITE, 0.45, 0.2, 18, 1.25); k.rod([0, 2.75, 1.6], [0, 3.15, 3.6], 1.25, WHITE, 0.45, 0.2, 18, 0.6); for (const e of [0.2, 0.55]) k.rod([0, 2.1 + e * 0.7, -1.4 + e * 3], [0, 2.18 + e * 0.7, -1.05 + e * 3], 0.92 + e * 0.4, RED, 0.5, 0.2, 18); k.bx(0, 2.6, 3.9, 0.9, 1.2, 0.5, tone, 0.5, 0.3, 0, -0.5); wheel(L / 2 - 2.8); wheel(L / 2 - 1.5) }
  for (const q of [-1, 1]) k.bx(q * 0.95, 0.95, L / 2 - 0.06, 0.4, 0.14, 0.06, RED, 0.3); return L
}
function digger(k, yaw2) { // retroexcavadora de cadenas
  for (const q of [-1, 1]) { k.bx(q * 1.15, 0.45, 0, 0.55, 0.85, 3.9, DARK, 0.9); for (let z = -1.7; z < 1.8; z += 0.42) k.bx(q * 1.15, 0.9, z, 0.6, 0.06, 0.2, STEEL, 0.8, 0.3) } k.bx(0, 0.75, 0, 1.6, 0.5, 2.2, DARK, 0.8)
  const m = k.m.clone(); k.m.multiply(new T.Matrix4().makeRotationY(yaw2)); k.bx(0, 1.75, 0.9, 2.5, 1.2, 2.4, OCHRE, 0.5, 0.15); k.bx(-0.75, 2.1, -1, 0.95, 1.8, 1.6, OCHRE, 0.5, 0.15); k.bx(-0.75, 2.35, -1.05, 0.98, 1, 1.4, WINDOW, 0.1, 0.2)
  k.rod([0.35, 1.6, -0.6], [0.35, 4.6, -3.4], 0.24, OCHRE, 0.5, 0.15, 6); k.rod([0.35, 4.6, -3.4], [0.35, 1.7, -5.6], 0.19, OCHRE, 0.5, 0.15, 6); k.rod([0.35, 2.3, -1.1], [0.35, 4, -3], 0.08, SILVER, 0.3, 0.8, 6); k.bx(0.35, 1.1, -5.5, 1.1, 1, 0.9, DARK, 0.7, 0.3, 0, 0.5); k.m.copy(m)
}

export function albaDetail(scene, { terrain, obs, H, d, roads, paved, life }) {
  const k = new Kit(), amber = new Kit(), r = rng(3141), at = (x, y, z, yaw = 0, p = 0) => k.at(X + x, y, Z + z, yaw, p), raw = (x, z) => terrain.raw(X + x, Z + z), ticks = []
  const loose = (x, y, z, h, first) => { const p = loosePost(obs, X + x, y, Z + z, h, 0.07, 0.03); markPart(k, first, p); return p }
  // eje de calle más próximo: punto, dirección y semiancho
  const axis = (x, z) => { let b = { d: 1e9 }; for (const [name, w, l] of roads) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az, L2 = dx * dx + dz * dz || 1, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t, q = hypot(x - px, z - pz); if (q < b.d) b = { d: q, x: px, z: pz, yaw: atan2(dx, dz), hw: w / 2, name } } return b }
  const boards = new Map(), board = (id, w, h, draw) => { if (!boards.has(id)) boards.set(id, signMat(canvas(256, round((256 * h) / w), draw))); return boards.get(id) }
  const plate = (mat, x, y, z, yaw, w, h, prop) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(X + x + sin(yaw) * 0.05, y, Z + z + cos(yaw) * 0.05); m.rotation.y = yaw; m.castShadow = false; scene.add(m); if (prop) markPart(m, 0, prop) }
  const pass = board('s13', 1, 1, (c) => { c.fillStyle = '#0b4ea2'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(10, 10, 236, 236); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 34); c.lineTo(222, 216); c.lineTo(34, 216); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(132, 88, 12, 0, 7); c.fill(); c.lineWidth = 12; c.strokeStyle = '#111'; c.lineCap = 'round'; c.beginPath(); c.moveTo(130, 106); c.lineTo(126, 148); c.lineTo(104, 186); c.moveTo(126, 148); c.lineTo(150, 184); c.moveTo(130, 112); c.lineTo(156, 134); c.moveTo(130, 112); c.lineTo(108, 136); c.stroke() })
  const round50 = signMat(canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#c4161c'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 98, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 128px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('50', 128, 136) }), false, { alphaTest: 0.5 })
  const yieldM = signMat(canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); const tri = (s, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(128 - 124 * s, 110 - 92 * s); c.lineTo(128 + 124 * s, 110 - 92 * s); c.lineTo(128, 110 + 130 * s); c.fill() }; tri(1, '#c4161c'); tri(0.62, '#fff') }), false, { alphaTest: 0.5 })
  const post = (mat, x, z, yaw, s = 0.72) => { const y = H(x, z) + 0.19, f = k.i.length; at(x, y, z, yaw); k.rod([0, 0, 0], [0, 2.75, 0], 0.035, SILVER, 0.45, 0.6, 7); plate(mat, x, y + 2.42, z, yaw, s, s, loose(x, y, z, 2.8, f)) }

  // --- pasos: semáforo en ámbar intermitente, señal de paso, línea de detención y ceda el paso en las glorietas
  const heads = (yaw) => { k.bx(0, 2.9, 0.12, 0.3, 0.95, 0.22, DARK, 0.6); for (const [y, c] of [[3.2, hex(0x3a0a08)], [2.9, hex(0x5a3604)], [2.6, hex(0x06301c)]]) { k.rod([0, y, 0.22], [0, y, 0.245], 0.105, c, 0.25, 0.1, 12); k.bx(0, y + 0.12, 0.3, 0.25, 0.02, 0.17, DARK, 0.7) } amber.m.copy(k.m); amber.rod([0, 2.9, 0.246], [0, 2.9, 0.252], 0.1, WHITE, 0.5, 0, 12); amber.bx(0, 2.9, 0.25, 0.14, 0.14, 0.012, WHITE) }
  const rings = [[133.8, 1028.6, 64], [556.8, 1848.8, 48]]
  for (const [x, z, yaw, w, sig, own] of d.cross) {
    const fx = sin(yaw), fz = cos(yaw), rx = -fz, rz = fx, one = own === 'sb' || own === 'nb' || own === 'castell' || own === 'sinc'
    for (const s of [1, -1]) {
      const dir = one ? 1 : s, px = x + rx * s * (w / 2 + 0.75) - fx * dir * 2.6, pz = z + rz * s * (w / 2 + 0.75) - fz * dir * 2.6; if (paved(px, pz, 0.25)) continue
      const face = yaw + (dir > 0 ? PI : 0)
      if (sig) { const y = H(px, pz) + 0.19, f = k.i.length; at(px, y, pz, face); k.rod([0, 0, 0], [0, 3.45, 0], 0.06, STEEL, 0.5, 0.4, 8); k.bx(0, 0.25, 0, 0.2, 0.5, 0.2, STEEL, 0.6, 0.3); heads(face); loose(px, y, pz, 3.5, f) } else post(pass, px, pz, face)
      const g = rings.find((q) => hypot(q[0] - x, q[1] - z) < q[2]); if (g && (g[0] - x) * fx * dir + (g[1] - z) * fz * dir > 0) { const qx = px + fx * dir * 5.4 + rx * s * 0.3, qz = pz + fz * dir * 5.4 + rz * s * 0.3; if (!paved(qx, qz, 0.25)) post(yieldM, qx, qz, face, 0.9) }
    }
    if (!sig) continue // línea de detención en el lado de llegada
    for (const dir of one ? [1] : [1, -1]) for (let u = one ? 0.7 - w / 2 : 0.35; u < w / 2 - 0.7; u += 0.6) { const e = one ? u : u * dir, a = x + rx * (e + 0.3 * (one ? 1 : dir)) - fx * dir * 2.6, b = z + rz * (e + 0.3 * (one ? 1 : dir)) - fz * dir * 2.6; if (paved(a, b, -0.3)) { at(a, H(a, b) + 0.078, b, yaw); k.bx(0, 0, 0, 0.61, 0.012, 0.42, WHITE, 0.8) } }
  }
  for (const [x, z] of [[140, 1140], [240, 1398], [470, 1572], [-60, 1322], [320, 1262], [-150, 1500], [120, 1800]]) { const a = axis(x, z), s = 1, q = [a.x - cos(a.yaw) * s * (a.hw + 0.8), a.z + sin(a.yaw) * s * (a.hw + 0.8)]; if (!paved(...q, 0.3)) post(round50, ...q, a.yaw + PI) }

  // --- papeleras, bancos y armarios de instalaciones en las aceras
  const free = (x, z, m = 1.2) => !enSolar(x, z, 1) && !paved(x, z, m) && !d.lamps.some((l) => hypot(l[0] - x, l[1] - z) < 2) && !d.trees.some((t) => t[4] && hypot(t[0] - x, t[1] - z) < 2)
  d.paths.forEach((p, i) => { for (let j = 6; j < p.length - 5; j += 13) { const [x, z] = p[j], yaw = atan2(p[j + 1][0] - p[j - 1][0], p[j + 1][1] - p[j - 1][1]); const a = axis(x, z), s = (x - a.x) * cos(yaw) - (z - a.z) * sin(yaw) > 0 ? 1 : -1, q = [x + cos(yaw) * s * 0.8, z - sin(yaw) * s * 0.8]; if (!free(...q)) continue; const y = H(...q) + 0.19, f = k.i.length; at(q[0], y, q[1], yaw)
    if ((i + j) % 3 === 0) { for (const e of [-0.75, 0.75]) k.bx(0, 0.22, e, 0.42, 0.44, 0.07, DARK, 0.5, 0.4); for (let n = 0; n < 4; n++) k.bx(-0.17 + n * 0.115, 0.46, 0, 0.09, 0.04, 1.8, WOOD, 0.75); for (let n = 0; n < 2; n++) k.bx(s * 0.24, 0.66 + n * 0.16, 0, 0.04, 0.11, 1.8, WOOD, 0.75); loose(q[0], y, q[1], 0.9, f) }
    else if ((i + j) % 3 === 1) { k.rod([0, 0.3, 0], [0, 0.95, 0], 0.19, STEEL, 0.5, 0.5, 12, 0.22); k.rod([0, 0, 0], [0, 0.35, 0], 0.04, STEEL, 0.5, 0.5, 6); k.disc([0, 0.95, 0], 'y', 0.2, DARK, 0.9); loose(q[0], y, q[1], 1, f) }
    else { k.bx(0, 0.62, 0, 0.42, 1.24, 1.1, hex(0x9da39c), 0.6, 0.2); k.bx(0, 1.27, 0, 0.5, 0.06, 1.18, GREY, 0.6, 0.2); k.bx(-s * 0.215, 0.65, 0, 0.012, 1.05, 0.03, DARK, 0.7); obs.box(X + q[0], Z + q[1], sin(yaw), cos(yaw), 0.6, 0.3, y - 0.3, y + 1.2, { kind: 'wall', soft: 1 }) } } })

  // --- marquesinas en la BP-1413
  const stopM = board('bus', 2.4, 0.5, (c, w, h) => { c.fillStyle = '#0c5a8c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 21px Arial'; c.fillText('Ctra. BP-1413 (Sincrotró)', 6, h * 0.62, w - 12) })
  for (const [sx, sz] of d.stops) {
    const a = axis(sx, sz), nx = cos(a.yaw), nz = -sin(a.yaw), s = (sx - a.x) * nx + (sz - a.z) * nz > 0 ? 1 : -1, x = a.x + nx * s * (a.hw + 2.1), z = a.z + nz * s * (a.hw + 2.1); if (paved(x, z, 0.9)) continue
    const y = H(x, z) + 0.19, yaw = atan2(-nx * s, -nz * s); at(x, y, z, yaw); k.bx(0, -0.3, 0.1, 6.4, 0.62, 2.6, CONC, 0.95) // +z mira a la calzada
    k.bx(0, 2.5, 0.05, 4.6, 0.1, 1.75, DARK, 0.4, 0.5); k.bx(0, 2.56, 0.05, 4.4, 0.03, 1.6, GLASS, 0.15, 0.2); for (const e of [-2.15, -0.72, 0.72, 2.15]) k.bx(e, 1.2, -0.7, 0.07, 2.5, 0.07, DARK, 0.4, 0.6); for (const e of [-1.43, 0, 1.43]) k.bx(e, 1.3, -0.7, 1.32, 1.9, 0.016, GLASS, 0.05, 0.5); for (let i = 0; i < 3; i++) k.bx(-0.4, 0.47, -0.4 + i * 0.12, 2.6, 0.04, 0.1, WOOD, 0.75); for (const e of [-1.5, 0.7]) k.bx(e, 0.23, -0.28, 0.05, 0.44, 0.32, DARK, 0.5, 0.4)
    k.bx(2.2, 1.25, 0.1, 0.14, 1.95, 1.15, DARK, 0.4, 0.5); for (const e of [-0.08, 0.08]) k.bx(2.2 + e, 1.28, 0.1, 0.02, 1.62, 0.98, e > 0 ? hex(0xe8b13a) : hex(0x2f7fb5), 0.25); const q = k.pt(0, 2.78, 0.9); plate(stopM, q[0] - X, q[1], q[2] - Z, yaw, 2.4, 0.5)
    const b0 = k.pt(-2.2, 0, -0.7), b1 = k.pt(2.2, 0, -0.7); obs.seg(b0[0], b0[2], b1[0], b1[2], y - 0.5, y + 2.5, { kind: 'pole', pad: 0.15 })
    if (life) for (let i = 0; i < 4; i++) { const g = k.pt(-1.8 + i * 1 + r() * 0.3, 0, 0.35 + r() * 0.4); life.add({ x: g[0], z: g[2], y, yaw: yaw + (r() - 0.5) * 1.2, pose: r() < 0.4 ? 1 : r() < 0.5 ? 3 : 0, keep: 1 }) }
  }

  // --- vallas: contornos con hueco en los accesos; nunca sobre la calzada
  const fence = (pts, style, gaps = []) => { let prev; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = hypot(bx - ax, bz - az), n = max(1, round(L / 2.5)), yaw = atan2(bx - ax, bz - az); for (let j = 0; j < n; j++) {
    const a = [ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n], b = [ax + ((bx - ax) * (j + 1)) / n, az + ((bz - az) * (j + 1)) / n], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = L / n; if (paved(...c, 2) || gaps.some((g) => hypot(g[0] - c[0], g[1] - c[1]) < g[2])) continue
    const y0 = H(...a), y1 = H(...b); at(c[0], (y0 + y1) / 2, c[1], yaw, -atan2(y1 - y0, l))
    if (style === 'obra') { k.bx(0, 1.05, 0, 0.05, 2, l, (i * 7 + j) % 5 ? hex(0xdadbd8) : hex(0x2f6f9c), 0.6, 0.2); for (let v = -l / 2 + 0.2; v < l / 2; v += 0.42) k.bx(0.03, 1.05, v, 0.03, 2, 0.06, hex(0xc3c5c2), 0.6, 0.3); k.bx(0, 1.08, l / 2, 0.09, 2.2, 0.09, STEEL, 0.5, 0.5); k.bx(-0.4, 0.15, l / 2, 0.8, 0.3, 0.35, CONC, 0.95) }
    else if (style === 'lamas') { k.bx(0, 0.2, 0, 0.22, 0.6, l, WHITE, 0.8); for (let v = -l / 2 + 0.08; v < l / 2; v += 0.16) k.bx(0, 1.25, v, 0.05, 1.7, 0.06, WHITE, 0.5, 0.1) }
    else { k.bx(0, 1, l / 2, 0.06, 2.1, 0.06, GREEN, 0.5, 0.3); for (const h of [0.15, 0.7, 1.3, 1.9]) k.bx(0, h, 0, 0.02, 0.03, l, GREEN, 0.5, 0.3); for (let v = -l / 2; v < l / 2; v += 0.21) k.face([0, 0.05, v - 0.004], [0, 0.05, v + 0.004], [0, 2, v + 0.004], [0, 2, v - 0.004], GREEN, 0.5, 0.3) }
    obs.seg(X + a[0], Z + a[1], X + b[0], Z + b[1], min(y0, y1) - 0.5, max(y0, y1) + 2, { kind: 'rail', pad: 0.12 }) } } }
  fence([[152, 1277.8], [171, 1322], [165, 1398], [120, 1470], [100, 1440], [74, 1410], [66, 1392]], 'obra', [[167, 1372, 6]]); fence([[112, 1281.5], [152, 1277.8]], 'obra', [[117, 1281, 5]]); fence([[63, 1289.8], [112, 1281.5]], 'obra')
  fence([[-138, 1361], [-212, 1411], [-241.5, 1364]], 'lamas', [[-172, 1384, 5]]); fence([[-60, 1361], [-14, 1390], [4, 1398], [42, 1415]], 'malla'); fence([[6, 1772], [-6, 1812], [16, 1862], [-4, 1896], [22, 1945], [44, 1955]], 'malla', [[2, 1880, 6]])

  // --- obra: casetas, camiones, máquinas, acopios y peones
  const put = (x, z, yaw, f, half, wide, top) => { const y = raw(x, z), dx = sin(yaw), dz = cos(yaw), s = atan2(raw(x - dx * 2.4, z - dz * 2.4) - raw(x + dx * 2.4, z + dz * 2.4), 4.8); at(x, y + 0.03, z, yaw, s); f(); obs.box(X + x, Z + z, dx, dz, half, wide, y - 0.5, y + top, { kind: 'wall', soft: 1.2 }) }
  for (const [x, z, yaw, type, tone] of [[150, 1392, 0.5, 2, OCHRE], [142, 1412, 2.4, 2, hex(0xb5531f)], [160, 1352, 0.1, 3, hex(0x2d6a48)], [150, 1312, 1.7, 3, hex(0xc9a227)], [186, 1995, 2.05, 1, hex(0x274b7a)], [180, 1999, 2.05, 1, hex(0xb9bcb9)], [136, 1912, 0.46, 0, hex(0x9a2a22)], [130, 1915, 0.46, 0, hex(0x2c6ea3)], [124, 1918, 3.6, 0, WHITE], [146, 1905, 0.46, 0, hex(0xd8a21d)], [463, 1674, 0.51, 0, hex(0x2c6ea3)], [434, 1690, 0.51, 1, hex(0x7f2a24)], [-52, 1950, 1.14, 1, hex(0x3c7a55)], [-20, 1964, 1.14, 1, hex(0xc4c6c2)]]) put(x, z, yaw, () => truck(k, type, tone), [4.2, 8.3, 3.9, 4.4][type], 1.3, 3.4)
  put(128, 1428, 0.8, () => digger(k, 1.1), 2.1, 1.5, 3); put(148, 1402, -1.2, () => digger(k, 0.4), 2.1, 1.5, 3)
  for (const [x, z, lv] of [[108, 1424, 2], [114.5, 1423, 1], [101.5, 1425, 1]]) put(x, z, 0.14, () => { for (let i = 0; i < lv; i++) { k.bx(0, 1.35 + i * 2.65, 0, 6, 2.55, 2.4, i ? hex(0x2b5f8f) : WHITE, 0.6, 0.2); for (const e of [-1.9, 0.2]) k.bx(e, 1.7 + i * 2.65, 1.21, 1.1, 0.8, 0.04, WINDOW, 0.1, 0.2); k.bx(2.1, 1.15 + i * 2.65, 1.21, 0.85, 2, 0.05, GREY, 0.6, 0.3) } }, 1.3, 3, 2.6)
  for (let i = 0; i < 22; i++) { const x = 92 + r() * 66, z = 1398 + r() * 34, y = raw(x, z), t = floor(r() * 4); if (hypot(x - 148, z - 1402) < 7 || hypot(x - 128, z - 1428) < 7 || hypot(x - 108, z - 1424) < 12 || x > 166 - (z - 1398) * 0.65) continue; at(x, y, z, r() * PI)
    if (t === 0) for (let j = 0; j < 3; j++) k.bx(0, 0.2 + j * 0.3, 0, 1.1, 0.24, 1.1, hex(0x9c8a66), 0.95); else if (t === 1) for (let j = 0; j < 7; j++) k.rod([-3, 0.12 + (j > 3 ? 0.18 : 0), -0.4 + (j % 4) * 0.24], [3, 0.12 + (j > 3 ? 0.18 : 0), -0.4 + (j % 4) * 0.24], 0.09, RUST, 0.8, 0.4, 5); else if (t === 2) for (let j = 0; j < 3; j++) k.rod([-1.6, 0.45 + (j > 1 ? 0.75 : 0), (j % 2) * 0.95 + (j > 1 ? 0.45 : 0)], [1.6, 0.45 + (j > 1 ? 0.75 : 0), (j % 2) * 0.95 + (j > 1 ? 0.45 : 0)], 0.45, CONC, 0.95, 0, 12); else { k.rod([0, -0.3, 0], [0, 1.7, 0], 3.2, hex(0x9b7d58), 1, 0, 12, 0.3) } }
  if (life) for (const [x, z] of [[122, 1432], [124, 1431], [146, 1395], [158, 1360], [112, 1416], [104, 1415], [116, 1287], [118, 1288.4]]) life.add({ x: X + x, z: Z + z, y: raw(x, z) + 0.03, yaw: r() * 6.28, vest: 1, pose: r() < 0.5 ? 4 : 0 })

  // --- gente que anda por las aceras y corrillos en los accesos
  if (life) {
    for (const p of d.paths) { const q = new Float32Array(p.length * 3); let L = 0; p.forEach(([x, z], i) => { q[i * 3] = X + x; q[i * 3 + 1] = H(x, z) + 0.2; q[i * 3 + 2] = Z + z; if (i) L += hypot(x - p[i - 1][0], z - p[i - 1][1]) }); const w = { q, n: p.length, L, d: L / (p.length - 1) }; for (let u = 10 + r() * 60; u < L - 6; u += 55 + r() * 80) { const v = 1.05 + r() * 0.5, dir = r() < 0.5 ? 1 : -1, m = r() < 0.4 ? 2 : 1; for (let i = 0; i < m; i++) life.add({ path: w, u, dir, v, lat: i * 0.7 - 0.3 }) } }
    for (const [x, z, n] of [[286, 1277.6, 5], [262, 1278.7, 3], [198, 1300, 3], [246, 1772, 5], [-34, 1276, 4], [-150, 1392, 3], [30, 1300, 2]]) for (let i = 0; i < n; i++) { const a = r() * 6.28, R = 0.8 + r() * 0.7, px = x + cos(a) * R, pz = z + sin(a) * R; if (!paved(px, pz, 0.6)) life.add({ x: X + px, z: Z + pz, y: H(px, pz) + 0.12, yaw: atan2(x - px, z - pz), pose: r() < 0.3 ? 1 : r() < 0.4 ? 3 : 0, keep: 1 }) }
  }

  // --- coches aparcados: plazas del sincrotrón y pequeños aparcamientos de las empresas
  const park = d.bays.filter((b) => !paved(b[0], b[1], 2.6)).map(([x, z, yaw]) => [X + x, Z + z, yaw]).filter(() => r() < 0.86)
  for (const [x, z, yaw, n, sp] of [[-98, 1946, 1.14, 9, 2.7], [-86, 1974, 1.14, 9, 2.7], [398, 1700, 0.51, 9, 2.7], [-92, 1329, 0.52, 8, 2.8], [92, 1960, 0.48, 9, 2.7]]) for (let i = 0; i < n; i++) { const a = x + cos(yaw) * i * sp, b = z - sin(yaw) * i * sp; if (r() < 0.8 && !paved(a, b, 2.8)) park.push([X + a, Z + b, yaw + (r() < 0.4 ? PI : 0)]) }
  parkedCars(scene, park, { height: (x, z) => terrain.raw(x, z) }, obs)

  // --- vías al este de la AP-7
  { const bed = new Kit(); d.rail.forEach((p, i) => { const y = p.map(([x, z]) => raw(x, z)); for (let n = 0; n < 6; n++) for (let j = 1; j < y.length - 1; j++) y[j] = (y[j - 1] + y[j] * 2 + y[j + 1]) / 4; const t = track(p.flatMap(([x, z], j) => [X + x, Z + z, y[j]]), 0.62); if (t.L > 60) rails(k, bed, t, { r, mast: i === 6 || i === 7 ? 1 : 0, bank: [[-2.9, -0.95], [-1.8, -0.2], [1.8, -0.2], [2.9, -0.95]] }) }); ballast(bed, scene) }

  // --- tráfico de la autopista: solo decorado, frena si el jugador se le cruza
  {
    const tones = [0xf2f2f0, 0xe4e5e5, 0xb9bcbf, 0x6d7276, 0x2a2d30, 0x1c1e20, 0x274264, 0x8a1c17, 0x5a6b58].map((c) => new T.Color(c)), kits = BODIES.map((b, i) => { const q = new Kit().at(0, 0, 0); car(q, b, WHITE, i * 3 + 1); return q }); for (const [t, c] of [[1, hex(0xd8d9d6)], [0, WHITE]]) { const q = new Kit().at(0, 0, 0); truck(q, t, c); kits.push(q) }
    const lanes = d.via.flatMap(([n, p]) => { const P = p.map(([x, z]) => [X + x, raw(x, z), Z + z]), s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return Array.from({ length: n }, (_, l) => ({ P, s, L: s.at(-1), off: (l - (n - 1) / 2) * 3.5, v: 30 - l * 0 + (n - 1 - l) * -2.2, l, n })) })
    const units = []; for (const q of lanes) { let u = r() * 60; while (u < q.L - 20) { const heavy = q.l === q.n - 1 && r() < 0.45; units.push({ q, u, kind: heavy ? (r() < 0.75 ? 4 : 5) : [0, 1, 2, 3][floor(r() * 4)], v: q.v, v0: heavy ? 23.5 : q.v + (r() - 0.5) * 2, tone: tones[floor(r() * tones.length)] }); u += 42 + r() * 95 } }
    const sets = kits.map((q, i) => { const l = units.filter((u) => u.kind === i), m = new T.InstancedMesh(q.mesh(pbr(), null).geometry, pbr(), max(1, l.length)); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; l.forEach((u, j) => { u.m = m; u.j = j; m.setColorAt(j, u.tone) }); m.count = l.length; m.visible = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m })
    for (const q of lanes) { const l = units.filter((u) => u.q === q); l.forEach((u, i) => { u.next = l[(i + 1) % l.length] }) }
    ticks.push((dt, cam, c) => {
      const far = hypot(cam.x - X - 60, cam.z - Z - 800) > 1150; for (const m of sets) m.visible = !far; if (far) return; dt = min(dt, 0.1); const p = c?.p
      for (const u of units) {
        const { q } = u; let gap = (u.next.u - u.u + q.L) % q.L; if (u.next === u) gap = 1e3; let want = min(u.v0, max(0, u.next.v + (gap - 18) * 0.5)); let i = u.i ?? 0; if (q.s[i] > u.u) i = 0; while (i < q.s.length - 2 && q.s[i + 1] < u.u) i++; u.i = i
        const a = q.P[i], b = q.P[i + 1], f = (u.u - q.s[i]) / (q.s[i + 1] - q.s[i] || 1), l = hypot(b[0] - a[0], b[2] - a[2]) || 1, dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, x = a[0] + (b[0] - a[0]) * f - dz * q.off, z = a[2] + (b[2] - a[2]) * f + dx * q.off, y = a[1] + (b[1] - a[1]) * f + 0.1
        if (p && abs(p[1] - y) < 4) { const ex = p[0] - x, ez = p[2] - z, al = ex * dx + ez * dz; if (al > -2 && al < 90 && abs(ex * -dz + ez * dx) < 2.6) want = min(want, max(0, (al - 9) * 0.45)) }
        u.v += max(-9 * dt, min(2.5 * dt, want - u.v)); u.u += u.v * dt; if (u.u > q.L - 4) u.u = 4
        const M = u.m.instanceMatrix.array, o = u.j * 16, sl = (b[1] - a[1]) / l, n = 1 / hypot(1, sl); M[o] = -dz; M[o + 1] = 0; M[o + 2] = dx; M[o + 4] = -sl * dx * n; M[o + 5] = n; M[o + 6] = -sl * dz * n; M[o + 8] = -dx * n; M[o + 9] = -sl * n; M[o + 10] = -dz * n; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1
      }
      for (const m of sets) m.instanceMatrix.needsUpdate = true
    })
  }
  k.done(scene)
  const glow = new T.MeshBasicMaterial({ color: new T.Color(0xff8a10).multiplyScalar(3), side: T.DoubleSide }); if (amber.i.length) { const m = amber.mesh(glow, scene); m.castShadow = false } let t = 0; ticks.push((dt) => { t += dt; glow.color.setHex(0xff8a10).multiplyScalar(t % 1.1 < 0.55 ? 3 : 0.08) })
  return (dt, cam, c) => { for (const f of ticks) f(dt, cam, c) }
}
