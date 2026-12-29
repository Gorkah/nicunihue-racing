// Calles del campus fuera del circuito: firme, línea central, vallas de cada recorrido y rutas alternativas.
// Los datos salen de tools/uab_carrers.py; la rasante ya está tallada en el terreno.
import * as T from '../../lib/three.module.js'
import { Geo, hex } from './util.js'
import { asphaltMat } from './scenery.js'
import { Road } from './road.js'

const red = hex(0xe32619), white = hex(0xfff9ed), silver = hex(0x858f95), dark = hex(0x333735)
// valla de obra de punto a punto, con la barandilla de franjas
export function barrier(geo, obs, a, b, extra = {}) {
  const [x, y, z] = a, dx = b[0] - x, dz = b[2] - z, len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 2.5)), w = len / n, slope = Math.atan2(b[1] - y, len)
  const base = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, Math.atan2(-dz, dx), slope, 'YXZ')).setPosition(x, y, z), box = (u, h, l, t, d, col) => geo.box(base.clone().multiply(new T.Matrix4().makeTranslation(u, h, 0)), l, t, d, col)
  for (let i = 0; i <= n; i++) {
    const u = i * w; box(u, 0.54, 0.055, 1.08, 0.055, silver); box(u, 0.055, 0.23, 0.11, 0.73, dark); if (i === n) break
    box(u + w / 2, 0.27, w, 0.045, 0.045, silver); box(u + w / 2, 1.02, w, 0.05, 0.05, silver); const m = Math.max(2, Math.round(w * 4.8)), k = Math.max(2, Math.round(w * 2.4))
    for (let j = 0; j < m; j++) box(u + (j + 0.5) * w / m, 0.55, 0.026, 0.55, 0.026, silver)
    for (let j = 0; j < k; j++) box(u + (j + 0.5) * w / k, 0.86, w / k, 0.24, 0.082, j % 2 ? white : red)
  }
  obs.seg(x, z, b[0], b[2], Math.min(y, b[1]) - 0.26, Math.max(y, b[1]) + 1.1, { pad: 0.09, kind: 'rail', soft: 1.1, closure: true, ...extra })
}
export class Streets {
  constructor(scene, data, bin, terrain, tex, obs, road) {
    this.data = data; this.obs = obs; this.road = road; this.terrain = terrain; this.groups = []; this.free = data.routes.length + 1
    const h = new Int32Array(bin, 0, 2), xz = new Float32Array(bin, 8, h[0] * 2), o = 8 + h[0] * 8, idx = new Uint16Array(bin.slice(o, o + h[1] * 6)), e = new Uint8Array(bin, o + h[1] * 6, h[0]), p = new Float32Array(h[0] * 3), rd = new Float32Array(h[0] * 4)
    for (let i = 0; i < h[0]; i++) { const x = xz[i * 2], z = xz[i * 2 + 1]; p[i * 3] = x; p[i * 3 + 1] = (terrain.levels?.top(x, z) ?? terrain.height(x, z)) + 0.03; p[i * 3 + 2] = z; rd[i * 4] = 4 - e[i] / 60; rd[i * 4 + 1] = 40; rd[i * 4 + 2] = 4 }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('rd', new T.BufferAttribute(rd, 4)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals()
    const m = asphaltMat(tex, true); m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; scene.add(mesh); this.mesh = mesh
    // línea central: tres metros sí, seis no
    const paint = new Geo(), H = (x, z) => terrain.height(x, z) + 0.045, c = [0.62, 0.61, 0.57]
    for (const l of data.marks) for (let i = 0; i * 2 + 5 < l.length; i++) { if (i % 4 > 1) continue; const [ax, az, bx, bz] = l.slice(i * 2, i * 2 + 4), k = 0.06 / (Math.hypot(bx - ax, bz - az) || 1), nx = -(bz - az) * k, nz = (bx - ax) * k, q = (x, z) => [x, H(x, z), z]; paint.quad(q(ax + nx, az + nz), q(bx + nx, bz + nz), q(bx - nx, bz - nz), q(ax - nx, az - nz), c, undefined, [0, 1, 0]) }
    const pm = paint.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), scene); pm.castShadow = false
    // vallas: 0 circuito, 1… rutas, la última exploración libre
    const rail = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.79 })
    ;[data.main, ...data.routes.map((r) => r.close), data.free].forEach((l, mode) => { const G = new Geo(), at = (x, z, y) => [x, (y ? terrain.floor(x, z, 0, y) : terrain.height(x, z)) + 0.02, z]; for (const [ax, az, bx, bz, y] of l) barrier(G, obs, at(ax, az, y), at(bx, bz, y), { mode }); this.own(mode, G.mesh(rail, null), scene) })
    // `y`: cota donde se va por encima de un tablero; `open`: subida con salida y meta distintas; `flow`: sentido del tráfico respecto al tuyo; `narrow`: sin sitio para autobuses
    this.routes = data.routes.map((r) => { const n = r.p.length / 3, e = r.open ? n - 1 : n, a = new Float32Array((e + 1) * 13); for (let i = 0; i <= e; i++) { const k = i % n, x = r.p[k * 3], z = r.p[k * 3 + 1]; a.set([x, z, r.y?.[k] || terrain.height(x, z), r.p[k * 3 + 2], 0, r.k[k]], i * 13) } const q = new Road(a.buffer, true, !!r.open); q.route = true; q.flow = r.flow || 0; q.narrow = !!r.narrow; return q })
    this.box = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < data.net.length; i += 3) { const b = this.box, x = data.net[i], z = data.net[i + 1]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z) }
  }
  own(mode, mesh, scene) { let g = this.groups[mode]; if (!g) { g = this.groups[mode] = new T.Group(); g.userData.parts = true; g.visible = false; g.matrixAutoUpdate = false; scene.add(g) } g.add(mesh) }
  // cambia de recorrido: 0 circuito, 1… rutas, `free` exploración. Devuelve el eje que manda.
  set(mode) { this.mode = mode; this.groups.forEach((g, i) => (g.visible = i === mode)); this.obs.mode = mode; this.obs.memo.clear(); return this.routes[mode - 1] || this.road }
  // ¿hay asfalto de una de estas calles en ese punto? Lo pregunta quien planta postes y señales
  on(x, z) {
    const S = 4, key = (i, j) => (i + 4000) * 8192 + j + 4000
    if (!this.cells) { this.cells = new Map(); const p = this.mesh.geometry.attributes.position.array, ix = this.mesh.geometry.index.array; for (let t = 0; t < ix.length; t += 3) { const q = [0, 1, 2].flatMap((e) => [p[ix[t + e] * 3], p[ix[t + e] * 3 + 2]]), i1 = Math.floor(Math.max(q[0], q[2], q[4]) / S), j1 = Math.floor(Math.max(q[1], q[3], q[5]) / S); for (let i = Math.floor(Math.min(q[0], q[2], q[4]) / S); i <= i1; i++) for (let j = Math.floor(Math.min(q[1], q[3], q[5]) / S); j <= j1; j++) { const k = key(i, j); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(q) } } }
    return (this.cells.get(key(Math.floor(x / S), Math.floor(z / S))) || []).some(([ax, az, bx, bz, cx, cz]) => { const a = (bx - ax) * (z - az) - (bz - az) * (x - ax), b = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), c = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0) })
  }
  place(x, z) { let b = 90 * 90, n = ''; for (const [t, X, Z] of this.data.names) { const d = (X - x) ** 2 + (Z - z) ** 2; if (d < b) { b = d; n = t } } return n }
  // punto de calle más próximo, para volver a la calzada en exploración
  nearest(x, z) { const l = this.data.net; let b = 1e12, r = null; for (let i = 0; i < l.length; i += 3) { const d = (l[i] - x) ** 2 + (l[i + 1] - z) ** 2; if (d < b) { b = d; r = { x: l[i], z: l[i + 1], yaw: l[i + 2], d: Math.sqrt(d) } } } const q = this.road.project(x, z, {}); if (q.d < r.d) { const p = this.road.at(q.s, 0, {}); r = { x: p.x, z: p.z, yaw: Math.atan2(-p.tx, -p.tz), d: q.d } } return r }
}
