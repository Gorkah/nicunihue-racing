import * as T from '../../lib/three.module.js'
export const V = (...a) => new T.Vector3(...a)
export function rng(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export function canvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }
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
  mesh(mat, scene) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene?.add(m); return m }
}
export const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b] }
