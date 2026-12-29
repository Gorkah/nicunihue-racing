// Lugares con dos niveles: la Plaça Cívica sobre el túnel del Eix Central, pasarelas y edificios que cruzan la calle.
// El terreno solo guarda una cota por punto (la de abajo); los tableros de arriba viven aquí. Datos: tools/uab_nivells.py
import * as T from '../../lib/three.module.js'
import { Kit, Geo, hex, canvas } from './util.js'
import { railing } from './campusDetail.js'

const CONC = hex(0xa9a59b), CONC2 = hex(0x8d8a82), DARK = hex(0x24282a), STEEL = hex(0x5d666a), GREEN = hex(0x007a4d), PALE = hex(0xcfcbbf), YELLOW = hex(0xf2c51d), BLACK = hex(0x141414)
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c }
export class Levels {
  constructor(data, buildings = []) {
    this.data = data; this.decks = data.decks; this.covers = buildings.filter((b) => b[8] && b[8][0] > 1).map((b) => ({ poly: b[3], y: b[8][0] }))
    for (const d of [...this.decks, ...this.covers]) { d.box = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < d.poly.length; i += 2) { const b = d.box, x = d.poly[i], z = d.poly[i + 1]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z) } }
  }
  height(d, x, z) { let u = Math.max(0, Math.min(d.nx - 1.001, (x - d.x0) / 2)), v = Math.max(0, Math.min(d.nz - 1.001, (z - d.z0) / 2)); const i = u | 0, j = v | 0, k = i + j * d.nx, h = d.h; u -= i; v -= j; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + d.nx] * (1 - u) + h[k + d.nx + 1] * u) * v }
  // el tablero más alto que quede por debajo de `y`
  at(x, z, y = 1e9) { let r = null, best = -1e9; for (const d of this.decks) { const b = d.box; if (x < b[0] || x > b[1] || z < b[2] || z > b[3] || !inside(d.poly, x, z)) continue; const h = this.height(d, x, z); if (h <= y && h > best) { best = h; r = d } } return r }
  surface(d, x, z, g) { const h = this.height(d, x, z), nx = (h - this.height(d, x + 0.4, z)) / 0.4, nz = (h - this.height(d, x, z + 0.4)) / 0.4, l = 1 / Math.hypot(nx, 1, nz); g.h = h; g.n[0] = nx * l; g.n[1] = l; g.n[2] = nz * l }
  // techo sobre un punto (forjado de la plaza, pasarela o edificio que vuela sobre la calle) para quien está a la altura `y`
  roof(x, z, y) {
    let r = 1e9; const over = (d) => { const b = d.box; return x > b[0] && x < b[1] && z > b[2] && z < b[3] && inside(d.poly, x, z) }
    for (const d of this.decks) if (d.kind !== 'rampa' && over(d)) { const h = d.kind === 'pont' ? this.height(d, x, z) - d.thick : Math.min(this.data.tunnel.ceil, this.height(d, x, z) - 0.5); if (h > y && h < r) r = h }
    for (const d of this.covers) if (d.y > y && d.y < r && over(d)) r = d.y
    return r
  }
  // terreno visto desde arriba, para apoyar gente, bancos y farolas en la plaza
  over(terrain) { const o = Object.create(terrain); o.height = (x, z, s) => { const d = this.at(x, z); return d ? Math.max(this.height(d, x, z), terrain.height(x, z, s)) : terrain.height(x, z, s) }; return o }

  build(scene, terrain, road, obs) {
    const k = new Kit(), glow = new Kit(), H = (x, z) => terrain.height(x, z), { data } = this
    const flat = (l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]])
    for (const d of this.decks) d.kind === 'pont' ? this.bridge(k, d, H, obs) : d.kind === 'rampa' ? this.ramp(k, d, H, obs) : this.plaza(scene, k, d, terrain, obs)
    const top = (x, z) => this.top(x, z) ?? H(x, z)
    this.tunnel(scene, k, glow, H, obs)
    // --- porches: pilares y luces bajo el forjado
    for (const [x, z] of data.piles) { const y = H(x, z); k.at(x, y, z); k.rod([0, -0.4, 0], [0, 4.75, 0], 0.3, CONC, 0.9, 0, 14); k.rod([0, 0, 0], [0, 0.9, 0], 0.32, GREEN, 0.6, 0, 14); obs.circle(x, z, 0.33, y + 4, { kind: 'pole' }) }
    // --- Medicina: pilas junto al arcén, canto con gálibo y luces por debajo
    for (const q of data.med) {
      const y = q[8], ax = (q[0] + q[2]) / 2, az = (q[1] + q[3]) / 2, bx = (q[4] + q[6]) / 2, bz = (q[5] + q[7]) / 2, L = Math.hypot(bx - ax, bz - az), w = Math.hypot(q[2] - q[0], q[3] - q[1]), p = road.project((ax + bx) / 2, (az + bz) / 2, {}), hw = road.w[p.i] / 2, c = ((road.x[p.i] - ax) * (bx - ax) + (road.z[p.i] - az) * (bz - az)) / L
      k.at(ax, 0, az, Math.atan2(bx - ax, bz - az)); k.bx(0, y - 0.12, L / 2, w + 0.3, 0.5, L, CONC, 0.9)
      for (const e of [-1, 1]) {
        k.bx(e * (w / 2 + 0.16), y + 0.02, c, 0.03, 0.34, hw * 2, YELLOW, 0.6); for (let i = -4; i <= 4; i++) k.bx(e * (w / 2 + 0.17), y + 0.02, c + (i * hw * 2) / 9.5, 0.03, 0.34, hw * 0.105, BLACK, 0.6)
        const z = c + e * (hw + 2.1); if (z < 0.4 || z > L - 0.4) continue
        for (const x of [-w / 2 + 0.7, w / 2 - 0.7]) { const g = k.pt(x, 0, z), h = H(g[0], g[2]); k.rod([x, h - 0.5, z], [x, y - 0.3, z], 0.34, CONC, 0.9, 0, 14); obs.circle(g[0], g[2], 0.36, y, { kind: 'pole' }) }
        glow.m.copy(k.m); glow.bx(e * w * 0.24, y - 0.39, c, 0.16, 0.05, 1.5, PALE)
      }
    }
    // --- pretiles de la rampa y valla del patio
    for (const l of data.rails) { const p = flat(l), s = Math.max(1, Math.round(3 / 2)); for (let i = 0; i + 1 < p.length; i += s) { const a = p[i], b = p[Math.min(i + s, p.length - 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue; const ya = top(...a), yb = top(...b); k.at(a[0], 0, a[1], Math.atan2(b[0] - a[0], b[1] - a[1])); k.bx(0, (ya + yb) / 2 - 0.05, L / 2, 0.26, 0.9, Math.hypot(L, yb - ya) + 0.06, CONC, 0.9, 0, 0, -Math.atan2(yb - ya, L)); railing(k, 0, ya + 0.38, yb + 0.38, L, 0.75, GREEN); obs.seg(a[0], a[1], b[0], b[1], Math.min(ya, yb) - 0.6, Math.max(ya, yb) + 1.1, { kind: 'rail', pad: 0.14, soft: 1.2 }) } }
    this.sign(scene, k, H, obs)
    k.done(scene); const m = glow.mesh(new T.MeshBasicMaterial({ color: new T.Color(0xfff0d0).multiplyScalar(3.2) }), scene); m.castShadow = false
  }
  // cota de la rampa entre muros, si el punto está sobre ella
  top(x, z) { const d = this.decks.find((q) => q.kind === 'rampa' && x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3] && inside(q.poly, x, z)); return d && this.height(d, x, z) }
  // rampa maciza: arcenes de hormigón bajo el asfalto y muro de contención hasta el suelo de fuera
  ramp(k, d, H, obs) {
    const l = d.line, n = l.length / 2, hw = d.w / 2 + 0.5, P = Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = l[b * 2] - l[a * 2], tz = l[b * 2 + 1] - l[a * 2 + 1], L = Math.hypot(tx, tz); return { x: l[i * 2], z: l[i * 2 + 1], nx: -tz / L, nz: tx / L } }); k.at(0, 0, 0)
    const at = (p, u) => { const x = p.x + p.nx * u, z = p.z + p.nz * u; return [x, this.height(d, x, z) - 0.004, z] }, low = (p, s) => Math.min(...[0, 0.35, 0.8].map((e) => H(p.x + p.nx * s * (hw + e), p.z + p.nz * s * (hw + e)))) - 0.35
    for (let i = 0; i + 1 < n; i++) {
      const A = P[i], B = P[i + 1]; k.face(at(A, -hw), at(A, hw), at(B, hw), at(B, -hw), CONC, 0.92)
      for (const s of [-1, 1]) {
        const a = at(A, s * hw), b = at(B, s * hw), la = low(A, s), lb = low(B, s); if (Math.max(a[1] - la, b[1] - lb) < 0.6) continue
        const f = [[a[0], la, a[2]], [b[0], lb, b[2]], b, a]; if (s < 0) f.reverse().unshift(f.pop()); k.face(...(s < 0 ? [f[2], f[1], f[0], f[3]] : f), i % 2 ? CONC : CONC.map((v) => v * 0.97), 0.93)
        // imposta y contrafuertes
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]); k.at(a[0], 0, a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); k.bx(0, (a[1] + b[1]) / 2 - 0.42, L / 2, 0.42, 0.18, Math.hypot(L, b[1] - a[1]) + 0.05, CONC2, 0.9, 0, 0, -Math.atan2(b[1] - a[1], L)); if (i % 2 === 0) k.bx(0, (a[1] + la) / 2 - 0.2, 0, 0.34, a[1] - la - 0.4, 0.4, CONC2, 0.93); k.at(0, 0, 0)
        obs.seg(a[0], a[2], b[0], b[2], Math.min(la, lb) - 0.6, Math.max(a[1], b[1]) - 0.55, { kind: 'wall', pad: 0.18, soft: 1.8 })
      }
    }
  }
  // losa de la plaza con el mismo suelo que el terreno; canto, faldón y barandilla donde queda en voladizo
  plaza(scene, k, d, terrain, obs) {
    const { v, i } = d.mesh, p = new Float32Array((v.length / 2) * 3); for (let a = 0; a < v.length / 2; a++) p.set([v[a * 2], this.height(d, v[a * 2], v[a * 2 + 1]), v[a * 2 + 1]], a * 3)
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); const m = new T.Mesh(g, terrain.mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m)
    const { line, half, ceil } = this.data.tunnel, near = (x, z) => Math.min(...line.map((q) => Math.hypot(q[0] - x, q[1] - z))), n = d.poly.length / 2, bridges = this.decks.filter((q) => q.kind === 'pont'), way = ([x, z]) => bridges.some((q) => inside(q.poly, x, z)); let area = 0
    for (let a = 0; a < n; a++) { const b = (a + 1) % n; area += d.poly[a * 2] * d.poly[b * 2 + 1] - d.poly[b * 2] * d.poly[a * 2 + 1] }
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n, A = [d.poly[a * 2], d.poly[a * 2 + 1]], B = [d.poly[b * 2], d.poly[b * 2 + 1]], len = Math.hypot(B[0] - A[0], B[1] - A[1]), s = Math.max(1, Math.round(len / 0.7)), o = Math.sign(area), nx = ((B[1] - A[1]) / len) * o, nz = (-(B[0] - A[0]) / len) * o; let run = null
      for (let t = 0; t <= s; t++) {
        const at = (u) => [A[0] + ((B[0] - A[0]) * u) / s, A[1] + ((B[1] - A[1]) * u) / s], q = at(t), r = t < s && at(t + 1), mid = r && [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2], low = mid && terrain.height(mid[0] + nx * 0.9, mid[1] + nz * 0.9), h = mid && this.height(d, ...mid), drop = mid && h - low > 0.5 && !way(mid)
        if (drop) { const down = near(...mid) < half + 0.4 ? ceil : low - 0.6, hq = this.height(d, ...q), hr = this.height(d, ...r); k.at(q[0], 0, q[1], Math.atan2(r[0] - q[0], r[1] - q[1])); const l = Math.hypot(r[0] - q[0], r[1] - q[1]); k.bx(0, ((hq + hr) / 2 + 0.3 + down) / 2, l / 2, 0.4, (hq + hr) / 2 + 0.3 - down, l + 0.02, CONC, 0.92); if (!run) run = [q, hq] }
        if (run && !drop) { const [w, y0] = run, L = Math.hypot(q[0] - w[0], q[1] - w[1]), y1 = this.height(d, ...q); k.at(w[0], 0, w[1], Math.atan2(q[0] - w[0], q[1] - w[1])); railing(k, 0, y0 + 0.3, y1 + 0.3, L, 0.85, DARK); obs.seg(w[0], w[1], q[0], q[1], Math.min(y0, y1) - 0.6, Math.max(y0, y1) + 1.1, { kind: 'wall', pad: 0.2, soft: 1.4 }); run = null }
      }
    }
  }
  bridge(k, d, H, obs) {
    const [ax, az] = d.a, [bx, bz] = d.b, L = Math.hypot(bx - ax, bz - az), a = Math.atan2(d.yb - d.ya, L), len = Math.hypot(L, d.yb - d.ya), ym = (d.ya + d.yb) / 2, at = (z) => d.ya + ((d.yb - d.ya) * z) / L, tx = (bx - ax) / L, tz = (bz - az) / L
    k.at(ax, 0, az, Math.atan2(bx - ax, bz - az)); k.bx(0, ym - d.thick / 2 - 0.02, L / 2, d.w + 0.5, d.thick, len, CONC, 0.9, 0, 0, -a); k.bx(0, ym - 0.01, L / 2, d.w, 0.02, len, hex(0x9d978a), 0.95, 0, 0, -a)
    for (let z = 1; z < L; z += 1.2) k.bx(0, at(z) + 0.001, z, d.w, 0.006, 0.025, CONC2, 0.95)
    const open = (z) => at(z) - H(ax + tx * z, az + tz * z) > 0.45; let z0 = 0, z1 = L; while (z0 < L && !open(z0)) z0 += 0.5; while (z1 > 0 && !open(z1)) z1 -= 0.5; z0 = Math.max(0.3, z0 - 1.5); z1 = Math.min(L - 0.3, z1 + 1.5)
    for (const q of [-1, 1]) {
      const x = q * (d.w / 2 + 0.12); k.at(ax + tx * z0, 0, az + tz * z0, Math.atan2(tx, tz)); k.bx(x, (at(z0) + at(z1)) / 2 + 0.05, (z1 - z0) / 2, 0.26, 0.5, z1 - z0, CONC2, 0.9, 0, 0, -a); railing(k, x, at(z0) + 0.28, at(z1) + 0.28, z1 - z0, 0.85, GREEN)
      const P = (z) => [ax + tx * z + tz * x, az + tz * z - tx * x], A = P(z0), B = P(z1); obs.seg(...A, ...B, Math.min(at(z0), at(z1)) - 0.5, Math.max(at(z0), at(z1)) + 1.1, { kind: 'rail', pad: 0.13, soft: 1.2 })
      const e = q < 0 ? z0 + 0.8 : z1 - 0.8, g = [ax + tx * e, az + tz * e], y = H(...g); k.at(...[g[0], 0, g[1]], Math.atan2(tx, tz)); if (at(e) - y > 0.7) k.bx(0, (y - 0.6 + at(e) - 0.4) / 2, 0, d.w, at(e) - y + 0.2, 0.6, CONC2, 0.95)
    }
  }
  tunnel(scene, k, glow, H, obs) {
    const { line, half, ceil } = this.data.tunnel, n = line.length, N = line.map((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }), off = (i, u, y) => [line[i][0] + N[i][0] * u, y, line[i][1] + N[i][1] * u]
    const wall = new Geo(), dim = new Geo(), first = line.findIndex((q) => q[3]), last = n - 1 - [...line].reverse().findIndex((q) => q[3])
    for (let i = 0; i + 1 < n; i++) {
      const inn = line[i][3] && line[i + 1][3], y0 = line[i][2], y1 = line[i + 1][2]
      for (const s of [-1, 1]) {
        const put = (u, l0, h0, l1, h1, col) => { const a = off(i, s * u, l0), b = off(i + 1, s * u, l1), c = off(i + 1, s * u, h1), d = off(i, s * u, h0); wall.quad(...(s > 0 ? [a, b, c, d] : [b, a, d, c]), col) }
        if (inn) {
          put(half, y0 - 0.5, y0 + 0.95, y1 - 0.5, y1 + 0.95, CONC2.map((v) => v * 0.6)); put(half, y0 + 0.95, y0 + 1.2, y1 + 0.95, y1 + 1.2, GREEN); put(half, y0 + 1.2, ceil, y1 + 1.2, ceil, PALE.map((v) => v * (i % 2 ? 0.62 : 0.66)))
          // acera elevada
          const c = [off(i, s * (half - 1.7), y0 + 0.13), off(i + 1, s * (half - 1.7), y1 + 0.13), off(i + 1, s * half, y1 + 0.13), off(i, s * half, y0 + 0.13)]; wall.quad(...(s > 0 ? [c[1], c[0], c[3], c[2]] : c), CONC.map((v) => v * 0.7), undefined, [0, 1, 0]); put(half - 1.7, y0 - 0.1, y0 + 0.13, y1 - 0.1, y1 + 0.13, PALE.map((v) => v * 0.7))
          if (i % 3 === 0) { const [x, , z] = off(i, s * (half - 1.5), 0); glow.at(x, ceil - 0.1, z, Math.atan2(-N[i][1] * -1, -N[i][0]) + Math.PI / 2); glow.bx(0, 0, 0, 0.18, 0.08, 1.6, PALE) }
        } else { const t = [i, i + 1].map((j) => { const [x, , z] = off(j, s * (half + 5.8), 0); return H(x, z) }); if (Math.max(...t) - y0 > 0.6) put(half + 2.8, y0 - 0.5, Math.max(y0, t[0]) + 0.3, y1 - 0.5, Math.max(y1, t[1]) + 0.3, CONC.map((v) => v * 0.9)) }
        const u = s * (inn ? half : half + 2.8), a = off(i, u, 0), b = off(i + 1, u, 0); if (inn || Math.abs(H(...off(i, s * (half + 5.8), 0).filter((_, j) => j !== 1)) - y0) > 0.8) obs.seg(a[0], a[2], b[0], b[2], y0 - 1, inn ? ceil - 0.1 : y0 + 3, { kind: 'wall', pad: 0.05, soft: 2 })
      }
      if (inn) { // techo, vigas y penumbra
        wall.quad(off(i, -half, ceil), off(i, half, ceil), off(i + 1, half, ceil), off(i + 1, -half, ceil), CONC2.map((v) => v * 0.5), undefined, [0, -1, 0])
        if (i % 3 === 1) { const p = off(i, 0, 0); k.at(p[0], ceil - 0.18, p[2], Math.atan2(-N[i][1], N[i][0])); k.bx(0, 0, 0, half * 2, 0.4, 0.5, CONC2.map((v) => v * 0.62), 0.95) }
        const f = (j) => Math.min(1, Math.min(j - first, last - j) / 3), q = dim.c.length; dim.quad(off(i, half - 1.7, y0 + 0.05), off(i, -half + 1.7, y0 + 0.05), off(i + 1, -half + 1.7, y1 + 0.05), off(i + 1, half - 1.7, y1 + 0.05), [0, 0, 0], undefined, [0, 1, 0]); void q; (dim.a ||= []).push(f(i), f(i), f(i + 1), f(i + 1))
      }
    }
    wall.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.45 }), scene)
    const m = dim.mesh(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), scene), c = new Float32Array(dim.a.length * 4); dim.a.forEach((v, i) => (c[i * 4 + 3] = v * 0.5)); m.geometry.setAttribute('color', new T.BufferAttribute(c, 4)); m.castShadow = m.receiveShadow = false
    // frontis de las dos bocas con el rótulo de la plaza
    for (const [i, s] of [[first, -1], [last, 1]]) { const [x, , z] = off(i, 0, 0), yaw = Math.atan2(N[i][1] * s, -N[i][0] * s) + (s, 0), t = [N[i][1] * s, -N[i][0] * s]; const map = canvas(1024, 96, (g) => { g.fillStyle = '#d9d5c9'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#007a4d'; g.fillRect(0, 84, 1024, 12); g.font = 'bold 58px Arial'; g.textAlign = 'center'; g.fillText('PLAÇA CÍVICA', 512, 64) }), q = new T.Mesh(new T.PlaneGeometry(7.6, 0.71), new T.MeshStandardMaterial({ map, roughness: 0.7 })); void yaw; q.position.set(x + t[0] * 0.32, ceil + 0.42, z + t[1] * 0.32); q.rotation.y = Math.atan2(t[0], t[1]); scene.add(q) }
  }
  // rótulo de la oficina de correos a la salida del porche
  sign(scene, k, H, obs) {
    const e = this.data.eix, X = -2208 - 134, Z = -2336 + 45; let i = 1; for (let j = 1; j < e.length - 1; j++) if (Math.hypot(e[j][0] - X, e[j][1] - Z) < Math.hypot(e[i][0] - X, e[i][1] - Z)) i = j
    const a = e[i - 1], b = e[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, x = e[i][0] + tz * 6.4, z = e[i][1] - tx * 6.4, y = H(x, z), yaw = Math.atan2(tx, tz)
    k.at(x, y, z, yaw); k.bx(0, 1.5, 0, 1.5, 3, 0.2, hex(0xf6c200), 0.5); k.bx(0, 0.1, 0, 1.7, 0.2, 0.5, DARK, 0.8); obs.circle(x, z, 0.5, y + 3, { kind: 'pole' })
    const map = canvas(256, 512, (g) => { g.fillStyle = '#f6c200'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#12305e'; g.font = 'bold 50px Arial'; g.textAlign = 'center'; g.fillText('CORREUS', 128, 150); g.font = '34px Arial'; g.fillText('Oficina UAB', 128, 205); g.strokeStyle = '#12305e'; g.lineWidth = 9; g.strokeRect(58, 260, 140, 92); g.beginPath(); g.moveTo(58, 260); g.lineTo(128, 318); g.lineTo(198, 260); g.stroke() })
    for (const s of [-1, 1]) { const q = new T.Mesh(new T.PlaneGeometry(1.46, 2.9), new T.MeshStandardMaterial({ map, roughness: 0.5 })); q.position.set(x + tx * 0.11 * s, y + 1.52, z + tz * 0.11 * s); q.rotation.y = yaw + (s < 0 ? Math.PI : 0); scene.add(q) }
  }
}
