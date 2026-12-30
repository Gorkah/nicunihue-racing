import * as T from '../../lib/three.module.js'
export const V = (...a) => new T.Vector3(...a)
export function rng(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function canvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }
// Letrero de una cara, con la chapa gris por detrás; `both` lo repite del derecho en las dos (las paradas de autobús)
const REAR = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.25,.26,.27);') }
const BOTH = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor*=texture2D(map,gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y));') }
export function signMat(map, both, o) { const m = new T.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.1, side: T.DoubleSide, ...o }); m.onBeforeCompile = both ? BOTH : REAR; return m }
// Acumulador de geometría con color por vértice
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = [] }
  quad(a, b, c, d, col = [1, 1, 1], uv = [0, 0, 1, 0, 1, 1, 0, 1], n) {
    const k = this.p.length / 3
    if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l] }
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { this.n.push(...n); this.c.push(...col) } this.uv.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  box(m, w, h, d, col) { // m: T.Matrix4
    const v = [], t = new T.Vector3(); for (const [x, y, z] of [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]) { t.set((x * w) / 2, (y * h) / 2, (z * d) / 2).applyMatrix4(m); v.push([t.x, t.y, t.z]) }
    for (const [a, b, c, e] of [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]]) this.quad(v[a], v[b], v[c], v[e], col)
  }
  mesh(mat, scene) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); const m = new T.Mesh(g, mat); if (this.breakParts) m.breakParts = this.breakParts; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene?.add(m); return m }
}
// De noche: NOCHE enciende ventanas y rótulos en los materiales; LUCES son los puntos de luz fijos del mapa; DE_DIA, lo que solo brilla con sol
export const NOCHE = { value: 0 }, LUCES = [], DE_DIA = []
export const CALIDA = [1, 0.70, 0.36], SODIO = [1, 0.58, 0.22], NEUTRA = [1, 0.86, 0.66]
export const farola = (x, y, z, o = {}) => LUCES.push({ x, y, z, c: CALIDA, r: 26, k: 1.05, kd: 7, tipo: 3, halo: 3.4, ...o })
// cada caja de un Kit de luminarias pasa a alumbrar
export function alumbra(geo, o = {}) { const p = geo.p; for (let i = 0; i + 71 < p.length; i += 72) { let x = 0, y = 0, z = 0; for (let j = i; j < i + 72; j += 3) { x += p[j] / 24; y += p[j + 1] / 24; z += p[j + 2] / 24 } farola(x, y, z, { c: NEUTRA, r: 13, k: 0.62, kd: 4.5, halo: 0, junta: 4, ...o }) } }
export const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b] }

// Geometría por colores en la que uv guarda (rugosidad, metal) de cada cara: un solo material para objetos con piezas distintas
let _pbr
export function pbr(T_ = T) {
  if (_pbr) return _pbr
  const m = _pbr = new T_.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: T_.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=uv;')
    s.fragmentShader = 'varying vec2 vRM;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;')
  }
  m.customProgramCacheKey = () => 'pbr'
  return m
}
const RM = (r, m) => [r, m, r, m, r, m, r, m]
// Acumulador para pbr(): b.box(x,y,z,ancho,alto,fondo,color,rugosidad,metal) en el sistema local de b.at(...)
export class Kit extends Geo {
  constructor() { super(); this.m = new T.Matrix4(); this.t = new T.Matrix4() }
  at(x, y, z, yaw = 0, pitch = 0) { this.m.makeRotationFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')).setPosition(x, y, z); return this }
  pt(x, y, z) { const v = new T.Vector3(x, y, z).applyMatrix4(this.m); return [v.x, v.y, v.z] }
  face(a, b, c, d, col, r = 0.8, m = 0) { this.quad(this.pt(...a), this.pt(...b), this.pt(...c), this.pt(...d), col, RM(r, m)) }
  bx(x, y, z, w, h, d, col, r = 0.8, m = 0, ry = 0, rx = 0, rz = 0) {
    const k = this.uv.length; this.t.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.m); this.box(this.t, w, h, d, col)
    for (let i = k; i < this.uv.length; i += 2) { this.uv[i] = r; this.uv[i + 1] = m }
  }
  // tubo entre dos puntos locales
  rod(a, b, rad, col, r = 0.5, m = 0.6, n = 6, r2 = rad) {
    const A = new T.Vector3(...this.pt(...a)), B = new T.Vector3(...this.pt(...b)), d = B.clone().sub(A).normalize(), u = (Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).cross(d).normalize(), v = d.clone().cross(u), k = this.p.length / 3
    for (let i = 0; i <= n; i++) { const t = (i / n) * 6.28319, x = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); for (const [P, R] of [[A, rad], [B, r2]]) { this.p.push(P.x + x.x * R, P.y + x.y * R, P.z + x.z * R); this.n.push(x.x, x.y, x.z); this.c.push(...col); this.uv.push(r, m) } if (i) { const q = k + i * 2; this.i.push(q - 2, q - 1, q + 1, q - 2, q + 1, q) } }
  }
  disc(c, axis, rad, col, r = 0.6, m = 0, n = 12) { // axis: 'x' o 'y'
    const k = this.p.length / 3, N = new T.Vector3(axis === 'y' ? 0 : c[3] || 1, axis === 'y' ? 1 : 0, 0).transformDirection(this.m); const put = (p) => { this.p.push(...this.pt(...p)); this.n.push(N.x, N.y, N.z); this.c.push(...col); this.uv.push(r, m) }
    put(c.slice(0, 3)); for (let i = 0; i <= n; i++) { const t = (i / n) * 6.28319, a = Math.cos(t) * rad, b = Math.sin(t) * rad; put(axis === 'y' ? [c[0] + a, c[1], c[2] + b] : [c[0], c[1] + a, c[2] + b]); if (i) this.i.push(k, k + i, k + i + 1) }
  }
  done(scene) { return this.i.length ? this.mesh(pbr(), scene) : null }
}

// Ruido de valor en textura: el filtro bilineal hace la interpolación que en el shader costaría cuatro hashes por muestra
let _nz
export function noise(shader) {
  if (!_nz) { const r = rng(4242), d = new Uint8Array(65536); for (let i = 0; i < d.length; i++) d[i] = r() * 256; _nz = new T.DataTexture(d, 256, 256, T.RedFormat); _nz.wrapS = _nz.wrapT = T.RepeatWrapping; _nz.minFilter = _nz.magFilter = T.LinearFilter; _nz.needsUpdate = true }
  shader.uniforms.nzT = { value: _nz }
}
export const NOISE = `uniform sampler2D nzT;
float hh(vec2 p){return textureLod(nzT,(floor(p)+.5)/256.,0.).r;}
float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(nzT,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}
`
