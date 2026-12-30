// Quedada de coches en el solar que hay enfrente de Stradivarius, al otro lado de la calle (Parc de l'Alba).
// El solar existe; la explanada, los coches y la carpa son del juego. Coordenadas locales: x al este, z al sur.
import * as T from '../../lib/three.module.js'
import { Kit, Geo, hex, rng, pbr, alumbra, farola } from './util.js'
import { sign } from './civica.js'
import { car, BODIES } from './campusCars.js'
import { loosePost, markPart } from './breakables.js'
import { modelos } from './modelos.js'

const X = -2208, Z = -2336, BLACK = hex(0x15181a), WHITE = hex(0xecebe6), STEEL = hex(0x8b9296), RED = hex(0xb3241c), YELLOW = hex(0xf0b51c), WOOD = hex(0x86643f)
// explanada y entrada; el arbolado de la acera se aparta para poder pasar
export const SOLAR = [197, 1222, 259, 1257.4], ENTRADA = [221, 235], CENTRO = [228, 1240]
export const enSolar = (x, z, m = 0) => (x > SOLAR[0] - m && x < SOLAR[2] + m && z > SOLAR[1] - m && z < SOLAR[3] + m) || (x > ENTRADA[0] && x < ENTRADA[1] && z >= SOLAR[3] && z < 1264.5)
// coches: x, z, rumbo del morro (0 mira al sur), modelo del juego o -1 para uno cualquiera, color y luz bajo el coche
const P = Math.PI, FILA = [
  [200.5, 0, 0xb3241c, 0x2b6bff], [203.8, 3, 0xe8e9e7], [207.1, 1, 0x1f2c4b, 0x8a2bff], [210.4, -1, 0x1b1d20], [213.7, 2, 0x2460a8], [217, 4, 0xb3261f, 0xff2a4d], [220.3, -1, 0xd8dad9], [223.6, 0, 0xe2b322], [226.9, 2, 0x17191b, 0x1fd36b], [230.2, 3, 0x232a33], [233.5, 1, 0xdfe0de], [236.8, -1, 0x7c1613], [240.1, 0, 0x2f7f58, 0x27d7ff], [243.4, 2, 0xe9eae8], [246.7, 4, 0x26292c], [250, -1, 0x35506f], [253.3, 1, 0xa7adb0, 0xff8a1f]
].map(([x, m, c, n]) => [x, 1226.6, 0, m, c, n]), SUR = [[200.6, -1, 0x8d9296], [203.9, 0, 0x101214, 0xff2a4d], [207.2, 3, 0xb01f1c], [210.5, -1, 0xc9ccce], [213.8, 1, 0x4a5054], [242.4, 2, 0xd98a1c, 0x2b6bff], [245.7, -1, 0x1c2b48], [249, 0, 0xe9eae8], [252.3, 4, 0x6d7f5a], [255.6, -1, 0x17191b]].map(([x, m, c, n]) => [x, 1253.2, P, m, c, n])

export function quedada(scene, terrain, tex, obs, people) {
  const r = rng(77), H = (x, z) => terrain.raw(X + x, Z + z), k = new Kit(), loose = new Kit(), far = new Kit(), old = terrain.paved
  terrain.paved = (x, z) => old(x, z) || (x - X > SOLAR[0] && x - X < SOLAR[2] && z - Z > SOLAR[1] && z - Z < SOLAR[3] + 1)
  { // explanada de zahorra compactada, con el borde deshecho sobre la hierba
    const p = [], c = [], u = [], ix = [], x0 = SOLAR[0] - 3, z0 = SOLAR[1] - 3, nx = Math.round((SOLAR[2] - x0 + 3) / 1), nz = Math.round((SOLAR[3] + 1.2 - z0) / 1), n = nx + 1
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i, z = z0 + j, e = Math.min(x - x0, SOLAR[2] + 3 - x, z - z0), w = Math.sin(x * 0.9 + z * 0.4) * 0.6 + Math.sin(z * 1.3 - x * 0.5) * 0.5, a = Math.max(0, Math.min(1, (e - 1.1 + w) / 1.9)), v = 0.92 + 0.1 * Math.sin(x * 0.31) * Math.sin(z * 0.27 + 1) + r() * 0.06; p.push(X + x, H(x, z) + 0.035, Z + z); c.push(v * 1.18, v * 1.08, v * 0.93, a); u.push(x / 4, z / 4) }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = i + j * n; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals()
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex.asphalt, normalMap: tex.asphaltN, vertexColors: true, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); m.receiveShadow = true; m.renderOrder = 1; scene.add(m)
  }
  { // goma quemada: trompos en el centro y arrancadas hacia la calle
    const g = new Geo(), C = [0.012, 0.012, 0.013], y = (x, z) => [X + x, H(x, z) + 0.05, Z + z], arc = (cx, cz, R, a0, a1, w) => { const N = Math.ceil(Math.abs(a1 - a0) * R / 0.7); for (let i = 0; i < N; i++) { const s = a0 + ((a1 - a0) * i) / N, t = a0 + ((a1 - a0) * (i + 1)) / N, q = (a, o) => y(cx + Math.cos(a) * (R + o), cz + Math.sin(a) * (R + o)); g.quad(q(s, w), q(t, w), q(t, 0), q(s, 0), C) } }
    for (const [cx, cz, R] of [[212, 1240, 5.2], [212.6, 1239.2, 6.1], [243.5, 1239.5, 4.7], [244, 1240.4, 5.6]]) for (const o of [0, 1.45]) arc(cx, cz, R + o, r() * 3, 3.6 + r() * 3, 0.2)
    for (const x of [225.3, 226.8, 230.4, 231.9]) for (let z = 1246; z < 1256; z++) g.quad(y(x, z + 1), y(x + 0.2, z + 1), y(x + 0.2, z), y(x, z), C)
    const m = g.mesh(new T.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), scene); m.castShadow = false; m.renderOrder = 2
  }
  // coches: los del juego en versión ligera (los mismos del tráfico) y, entre ellos, turismos corrientes
  const cars = [...FILA, ...SUR], dim = [[1.78, 4.07], [1.77, 4.21], [1.83, 4.4], [1.85, 4.69], [1.86, 4.66]], sets = dim.map(() => []), glow = new Geo()
  for (const q of cars) {
    const [x, z, yaw, m, tone, neon] = q, a = yaw + (r() - 0.5) * 0.06, dx = Math.sin(a), dz = Math.cos(a), slope = Math.atan((H(x + dx * 1.3, z + dz * 1.3) - H(x - dx * 1.3, z - dz * 1.3)) / 2.6), y = H(x, z) + 0.04, [w, l] = dim[m] || [1.76, 4.2]
    if (m < 0) { k.at(X + x, y, Z + z, a, -slope); car(k, BODIES[(r() * 3) | 0], hex(tone), (r() * 99) | 0) } else sets[m].push([new T.Matrix4().compose(new T.Vector3(X + x, y, Z + z), new T.Quaternion().setFromEuler(new T.Euler(slope, a + P, 0, 'YXZ')), new T.Vector3(1, 1, 1)), tone])
    obs.box(X + x, Z + z, dx, dz, l / 2, w / 2, y - 0.3, y + 1.45, { kind: 'wall', soft: 1 })
    if (neon) { const c = hex(neon).map((v) => v * 1.5), s = 1.25, t = 2.4; for (const [e, f] of [[1, 0.55], [0.8, 0.5]]) { const v = (i, j) => { const px = x + dz * i * s * e + dx * j * t * e, pz = z - dx * i * s * e + dz * j * t * e; return [X + px, H(px, pz) + 0.06, Z + pz] }; glow.quad(v(-1, 1), v(1, 1), v(1, -1), v(-1, -1), c.map((q) => q * f)) } }
  }
  const nm = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), scene); nm.castShadow = false; nm.renderOrder = 3; nm.userData.far = 220
  const near = []; modelos().then((M) => {
    ;['i20', 'a3', 'focus', 'tesla', 'espace'].forEach((id, i) => {
      const q = M.find((c) => c.id === id), n = sets[i].length; if (!q || !n) return; const [paint, rest, brake, wheel] = q.g, W = q.track, mk = (g, mat, list, sh) => { const o = new T.InstancedMesh(g, mat, list.length); list.forEach((m, j) => o.setMatrixAt(j, m)); o.castShadow = sh; o.receiveShadow = true; o.computeBoundingSphere(); o.visible = false; scene.add(o); near.push(o); return o }, ms = sets[i].map((s) => s[0])
      const p = mk(paint, new T.MeshPhysicalMaterial({ metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }), ms, true); sets[i].forEach((s, j) => p.setColorAt(j, new T.Color(s[1]))); mk(rest, pbr(), ms, true); mk(brake, pbr(), ms, false)
      mk(wheel, pbr(), ms.flatMap((m) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => m.clone().multiply(new T.Matrix4().makeRotationY(sx < 0 ? P : 0).setPosition((sx * W[sz < 0 ? 0 : 1]) / 2, q.r, (sz * q.wb) / 2)))), false)
    })
  }).catch(console.warn)
  // arco de entrada, carpa del pinchadiscos y puesto de bocadillos
  { const y = H(228, 1257), z = 1256.6; for (const x of [221.6, 234.4]) { k.at(X + x, y, Z + z); for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) k.rod([a, 0, b], [a, 5.1, b], 0.028, STEEL, 0.35, 0.8); for (let i = 0; i < 9; i++) k.rod([i % 2 ? 0.17 : -0.17, i * 0.56, 0.17], [i % 2 ? -0.17 : 0.17, (i + 1) * 0.56, 0.17], 0.014, STEEL, 0.35, 0.8, 5); k.bx(0, 0.05, 0, 0.9, 0.1, 0.9, BLACK); obs.circle(X + x, Z + z, 0.3, y + 5, { kind: 'pole' }) }
    for (const a of [0, P]) { k.at(X + 228, y, Z + z, a); sign(scene, k, 0, 4.6, 0.12, 13.4, 1.15, 2048, (g, w, h) => { g.fillStyle = '#14181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3b81c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(230, 0); g.lineTo(170, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#14181b'; g.font = 'italic 900 120px Arial'; g.fillText('N', 60, 132); g.fillStyle = '#f4f2ec'; g.font = 'italic 900 128px Arial'; g.fillText('QUEDADA NICUNIHUE · STRADI', 262, 132, w - 400) }, { glow: 0.5 }) } }
  const tent = (x, z, w, d, c) => { const y = H(x, z), p = (a, h, b) => [a * w / 2, h, b * d / 2]; k.at(X + x, y, Z + z); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.rod(p(a, 0, b), p(a, 2.45, b), 0.03, STEEL, 0.4, 0.7); obs.circle(X + x + a * w / 2, Z + z + b * d / 2, 0.07, y + 2.4, { kind: 'pole' }) } const t = [0, 3.3, 0]; for (const [a, b, e, f] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { k.face(p(a, 2.45, b), p(e, 2.45, f), t, t, c, 0.8); k.face(p(a, 2.2, b), p(e, 2.2, f), p(e, 2.45, f), p(a, 2.45, b), c.map((v) => v * 0.9), 0.8) } }
  { const x = 194.2, z = 1240, y = H(x, z); tent(x, z, 3.2, 3.2, BLACK); k.at(X + x, y, Z + z, P / 2); k.bx(0, 0.5, 0.7, 2.4, 1, 0.6, BLACK, 0.5); k.bx(0, 1.04, 0.7, 1.2, 0.08, 0.42, STEEL, 0.3, 0.6); sign(scene, k, 0, 0.55, 1.01, 2.3, 0.7, 512, (g, w, h) => { g.fillStyle = '#b3241c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'italic 900 84px Arial'; g.textAlign = 'center'; g.fillText('PÓLVORA!!!', w / 2, h * 0.7, w - 30) }, { glow: 0.5 }); for (const s of [-1, 1]) { k.bx(s * 2.3, 0.55, 0.9, 0.7, 1.1, 0.6, BLACK, 0.7); k.bx(s * 2.3, 1.6, 0.9, 0.6, 1, 0.5, BLACK, 0.7); for (const h of [0.55, 1.6]) k.disc([s * 2.3, h, 1.16 + (h < 1 ? 0.05 : 0)], 'z', 0.23, hex(0x34393c), 0.6, 0.2, 14) } obs.box(X + x + 0.7, Z + z, 0, 1, 2.7, 0.6, y - 0.2, y + 2, { kind: 'wall', soft: 1 }); people?.add({ x: X + x - 0.2, z: Z + z, y, yaw: P / 2, pose: 2, keep: 1 }) }
  { // camioneta de bocadillos
    const x = 262.4, z = 1240, y = H(x, z), a = -P / 2; k.at(X + x, y, Z + z, a); k.bx(0, 1.55, 0, 5.2, 2.1, 2.1, RED, 0.45); k.bx(0, 1.0, 1.06, 5.2, 0.12, 0.02, WHITE); k.bx(-0.3, 1.85, 1.07, 3.2, 1.0, 0.02, hex(0x2a1a0e), 0.6); k.bx(-0.3, 1.3, 1.28, 3.3, 0.05, 0.5, STEEL, 0.3, 0.7); k.bx(-0.3, 2.55, 1.6, 3.3, 0.05, 1.1, YELLOW, 0.7, 0, 0, 0.28); k.bx(0, 2.64, 0, 5.3, 0.08, 2.2, WHITE); for (const e of [-1.7, 1.7]) for (const f of [-0.95, 0.95]) { k.rod([e, 0.35, f - 0.1], [e, 0.35, f + 0.1], 0.35, BLACK, 0.9, 0, 14) } sign(scene, k, 0.2, 2.98, 0.7, 3.6, 0.62, 512, (g, w, h) => { g.fillStyle = '#f3b81c'; g.fillRect(0, 0, w, h); g.fillStyle = '#14181b'; g.font = 'italic 900 62px Arial'; g.textAlign = 'center'; g.fillText('BOCATAS A FONDO', w / 2, h * 0.74, w - 24) }, { glow: 0.5 })
    obs.box(X + x, Z + z, 0, 1, 2.6, 1.1, y - 0.2, y + 2.6, { kind: 'wall', soft: 1 }); people?.add({ x: X + x - 0.2, z: Z + z + 0.2, y: y + 0.6, yaw: a, pose: 0, keep: 1 })
    for (let i = 0; i < 4; i++) people?.add({ x: X + x - 2.3 - i * 0.2, z: Z + z - 1.5 + i * 1.1, y: H(x - 2.4, z), yaw: P / 2 + (i % 2 ? 0.5 : -0.3), pose: i % 3 === 0 ? 1 : 0, keep: 1 })
  }
  // guirnaldas de bombillas sobre las dos filas
  const bulb = new Kit(); for (const z of [1231.4, 1248.4]) for (let x = 199; x < 257; x += 14.5) {
    if (z > 1240 && x > 213 && x < 242) continue; const q = loose.i.length, y = H(x, z); loose.at(X + x, y, Z + z); loose.rod([0, 0, 0], [0, 4.2, 0], 0.045, WOOD, 0.8, 0, 8); loose.bx(0, 0.12, 0, 0.5, 0.24, 0.5, BLACK); markPart(loose, q, loosePost(obs, X + x, y, Z + z, 4.2, 0.09))
    if (x + 14.5 < 258 && !(z > 1240 && x + 14.5 > 213 && x < 242)) for (let i = 0; i < 12; i++) { const f = i / 12, g = (i + 1) / 12, h = (t) => 4.15 - 2.6 * t * (1 - t), y1 = H(x + 14.5, z), Y = (t) => y + (y1 - y) * t + h(t); far.at(X + x, 0, Z + z); far.rod([f * 14.5, Y(f), 0], [g * 14.5, Y(g), 0], 0.01, BLACK, 0.8, 0, 4); bulb.at(X + x, 0, Z + z); bulb.bx(f * 14.5 + 0.6, Y(f + 0.04) - 0.09, 0, 0.09, 0.12, 0.09, WHITE) }
  }
  alumbra(bulb, { c: [1, 0.72, 0.38], r: 13, k: 0.7, kd: 5, junta: 5, halo: 0.6 }); const bm = bulb.mesh(new T.MeshBasicMaterial({ color: new T.Color(0xffd48a).multiplyScalar(2.6) }), scene); bm.castShadow = false; bm.userData.far = 420
  // gente entre los coches, en corros que miran hacia dentro; el centro queda libre
  const corro = (x, z, n, R) => { const a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + r() * 0.3, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; people?.add({ x: X + px, z: Z + pz, y: H(px, pz) + 0.03, yaw: a + P + (r() - 0.5) * 0.4, pose: r() < 0.25 ? 1 : r() < 0.2 ? 2 : 0, bag: r() < 0.2 ? 1 : 0, keep: 1 }) } }
  for (const [x, z, n] of [[202, 1230.6, 3], [207.6, 1230.9, 4], [214, 1230.4, 2], [221.8, 1230.7, 3], [233.8, 1230.6, 4], [241.4, 1230.8, 3], [248.6, 1230.7, 4], [254, 1230.5, 2], [204.4, 1249.2, 3], [211.5, 1248.9, 4], [246.4, 1249.1, 3], [252.6, 1249, 3], [198.4, 1236, 3], [198.6, 1244.6, 4]]) corro(x, z, n, 0.75 + r() * 0.2)
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = 228 + s * (8.3 + r() * 1.4), z = 1235 + (i >> 1) * 2.1; people?.add({ x: X + x, z: Z + z, y: H(x, z) + 0.03, yaw: -s * P / 2, pose: i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 0, keep: 1 }) }
  // conos que marcan el pasillo de entrada
  for (const x of [222.4, 233.6]) for (const z of [1246, 1249.2, 1252.4]) { const q = loose.i.length, y = H(x, z); loose.at(X + x, y, Z + z); loose.rod([0, 0.03, 0], [0, 0.55, 0], 0.17, hex(0xe0561a), 0.8, 0, 10, 0.03); loose.rod([0, 0.26, 0], [0, 0.37, 0], 0.113, WHITE, 0.8, 0, 10, 0.075); loose.bx(0, 0.02, 0, 0.4, 0.04, 0.4, BLACK); markPart(loose, q, loosePost(obs, X + x, y, Z + z, 0.6, 0.16, 0.01)) }
  k.done(scene); loose.done(scene); far.done(scene).castShadow = false
  return { x: X + CENTRO[0], z: Z + CENTRO[1], y: H(...CENTRO), r: 3.4, mira: [X + CENTRO[0], Z + CENTRO[1] - 13.4], tick: (p) => { const on = Math.hypot(p.x - X - 228, p.z - Z - 1240) < 210; for (const o of near) o.visible = on } }
}
