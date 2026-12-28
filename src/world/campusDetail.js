import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, canvas, rng, pbr } from './util.js'

// Elementos propios del campus de Bellaterra: puente y tren del FGC, pasarelas, columnas de Alfaro, pistas y mobiliario.
const CONC = hex(0xb3aea2), CONC2 = hex(0x8f8b81), STEEL = hex(0x767d81), DARK = hex(0x2a2e31), GREEN = hex(0x00693f), WOOD = hex(0x8a6844), WHITE = hex(0xe9ebe8), GLASS = hex(0x10181d)
const OX = -2208, OZ = -2336, FGC = [-397.5 + OX, -157.5 + OZ, -353 + OX, -207.5 + OZ], RAIL = 135.3
const segD = (x, z, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) }
export function overhead(det, road, s) { const p = road.at(s, 0, {}); return segD(p.x, p.z, FGC) < 15 || det.bridges.some((b) => b.length > 3 && segD(p.x, p.z, b.slice(1, 5)) < b[5] / 2 + 8) }

export function campusDetail(scene, det, road, terrain, obs) {
  const ctx = { scene, det, road, terrain, obs, r: rng(77), H: (x, z) => terrain.height(x, z) }
  bridges(ctx); columns(ctx); pitches(ctx); steps(ctx); furniture(ctx); signs(ctx); bays(ctx)
  const tick = railway(ctx)
  return { tick }
}

// barandilla de barrotes a lo largo del eje local z
function railing(k, x, y0, y1, L, h = 1.1, col = STEEL, gap = 0.16) {
  const at = (z) => y0 + ((y1 - y0) * z) / L, n = Math.max(1, Math.round(L / 2.4)), a = Math.atan2(y1 - y0, L), l = Math.hypot(L, y1 - y0)
  for (let i = 0; i <= n; i++) { const z = (i * L) / n; k.bx(x, at(z) + h / 2, z, 0.05, h, 0.05, col, 0.5, 0.6) }
  for (const u of [0.1, h]) k.bx(x, at(L / 2) + u, L / 2, 0.055, 0.045, l, col, 0.45, 0.6, 0, -a)
  for (let z = gap; z < L; z += gap) { const y = at(z); k.face([x, y + 0.1, z - 0.008], [x, y + 0.1, z + 0.008], [x, y + h, z + 0.008], [x, y + h, z - 0.008], col, 0.5, 0.6) }
}

function bridges({ scene, det, road, obs, H }) {
  const k = new Kit(), frame = ([ax, az, bx, bz], y) => { const L = Math.hypot(bx - ax, bz - az); k.at(ax, y, az, Math.atan2(bx - ax, bz - az)); return L }
  const cross = (l) => { let best = 1e9, s = 0; for (let i = 0; i < road.n; i++) { const d = segD(road.x[i], road.z[i], l); if (d < best) { best = d; s = i } } const L = Math.hypot(l[2] - l[0], l[3] - l[1]); return { z: ((road.x[s] - l[0]) * (l[2] - l[0]) + (road.z[s] - l[1]) * (l[3] - l[1])) / L, y: road.y[s], hw: road.w[s] / 2 } }
  const solid = (l, z, w, y0, y1, kind = 'wall') => { const L = Math.hypot(l[2] - l[0], l[3] - l[1]), tx = (l[2] - l[0]) / L, tz = (l[3] - l[1]) / L, x = l[0] + tx * z, Z = l[1] + tz * z; obs.seg(x - tz * w, Z + tx * w, x + tz * w, Z - tx * w, y0, y1, { pad: 0.35, kind, soft: 2 }) }
  // --- viaducto del tren sobre la carretera: tablero de hormigón con losa en voladizo, estribos y paso lateral
  {
    const L = frame(FGC, 0), c = cross(FGC), low = c.y - 1.5
    k.bx(0, RAIL - 0.98, L / 2, 9.4, 1.15, L, CONC, 0.9); k.bx(0, RAIL - 0.5, L / 2, 13.2, 0.32, L, CONC, 0.9)
    for (const q of [-1, 1]) {
      k.bx(q * 6.5, RAIL - 0.2, L / 2, 0.28, 0.75, L, CONC2, 0.9); railing(k, q * 6.5, RAIL + 0.15, RAIL + 0.15, L, 1.15, GREEN)
      const z = c.z + q * (c.hw + 3.6)
      for (const x of [-3.4, 0, 3.4]) k.rod([x, low, z], [x, RAIL - 1.5, z], 0.48, CONC, 0.9, 0, 14); k.bx(0, RAIL - 1.78, z, 8.6, 0.55, 1.15, CONC, 0.9); solid(FGC, z, 4, low, RAIL - 1)
      const e = q < 0 ? 0.4 : L - 0.4; k.bx(0, RAIL - 4, e, 12.6, 7, 0.9, CONC2, 0.95)
    }
    // junta del tablero y banda de gálibo
    for (const x of [-6.66, 6.66]) { k.bx(x, RAIL - 0.45, c.z, 0.03, 0.42, 7.5, hex(0xf2c51d), 0.6); for (let i = -4; i < 5; i++) k.bx(x * 1.002, RAIL - 0.45, c.z + i * 0.82, 0.03, 0.42, 0.36, hex(0x141414), 0.6) }
  }
  for (const [type, ax, az, bx, bz, w] of det.bridges) {
    if (type === 'fgc') continue
    const l = [ax, az, bx, bz], c = cross(l), clear = c.y + (type === 'footplaza' ? 4.35 : 5.2)
    let ya = Math.max(clear, H(ax, az) + 0.05), yb = Math.max(clear, H(bx, bz) + 0.05); if (type === 'footplaza') ya = yb = Math.max(clear + 0.3, Math.max(H(ax, az), H(bx, bz)) + 0.05)
    const L = frame(l, 0), a = Math.atan2(yb - ya, L), len = Math.hypot(L, yb - ya), ym = (ya + yb) / 2, thick = type === 'footplaza' ? 0.75 : 0.42, at = (z) => ya + ((yb - ya) * z) / L
    k.bx(0, ym - thick / 2, L / 2, w, thick, len, type === 'footeng' ? STEEL : CONC, 0.88, 0, 0, -a); k.bx(0, ym + 0.012, L / 2, w - 0.3, 0.03, len, hex(0x9d978a), 0.95, 0, 0, -a)
    for (const q of [-1, 1]) {
      if (type === 'footplaza') { k.bx(q * (w / 2 - 0.12), ym - 0.1, L / 2, 0.3, 1.0, len, CONC, 0.9); railing(k, q * (w / 2 - 0.12), ya + 0.35, yb + 0.35, L, 0.8, DARK) }
      else if (type === 'footlong') { k.bx(q * (w / 2), ym - 0.35, L / 2, 0.22, 0.95, len, CONC2, 0.9, 0, 0, -a); railing(k, q * (w / 2 - 0.05), ya + 0.05, yb + 0.05, L, 1.15, GREEN) }
      else { // celosía de acero
        k.bx(q * (w / 2), ym + 1.25, L / 2, 0.12, 0.12, len, GREEN, 0.5, 0.4, 0, -a); k.bx(q * (w / 2), ym - 0.2, L / 2, 0.14, 0.34, len, GREEN, 0.5, 0.4, 0, -a)
        const n = Math.round(L / 1.6); for (let i = 0; i < n; i++) { const z0 = (i * L) / n, z1 = ((i + 1) * L) / n; k.rod([q * (w / 2), at(z0), z0], [q * (w / 2), at(z0) + 1.25, z0], 0.045, GREEN, 0.5, 0.4, 4); k.rod([q * (w / 2), at(z0) + (i % 2 ? 1.25 : 0), z0], [q * (w / 2), at(z1) + (i % 2 ? 0 : 1.25), z1], 0.035, GREEN, 0.5, 0.4, 4) }
      }
    }
    const piers = type === 'footlong' ? [9, 21, 33, 45, 57, 66] : []
    for (const z of piers) if (z < L && Math.abs(z - c.z) > c.hw + 3) { const x = ax + ((bx - ax) * z) / L, zz = az + ((bz - az) * z) / L, g = H(x, zz); if (at(z) - g < 1.2) continue; k.rod([0, g - 0.6, z], [0, at(z) - 0.8, z], 0.34, CONC, 0.9, 0, 12); k.bx(0, at(z) - 0.62, z, w, 0.42, 0.6, CONC, 0.9); obs.circle(x, zz, 0.36, at(z), { kind: 'pole' }) }
    if (type === 'footplaza') for (const q of [-1, 1]) {
      // la calzada llega en curva: el estribo se retira hasta librar carril y arcén en todo su ancho
      let z = c.z + q * (c.hw + 2.75); const tx = (bx - ax) / L, tz = (bz - az) / L, tight = () => [-1, -0.5, 0, 0.5, 1].some((e) => { const p = road.project(ax + tx * z - tz * e * w / 2, az + tz * z + tx * e * w / 2, {}); return p.d < road.w[p.i] / 2 + 1.5 }); while (tight() && z > 0.6 && z < L - 0.6) z += q * 0.3
      k.bx(0, (c.y - 1 + ym) / 2, z, w - 0.3, ym - c.y + 0.4, 0.5, CONC2, 0.95); for (let x = -5; x <= 5; x += 2.5) k.bx(x, (c.y - 1 + ym) / 2, z - q * 0.27, 0.05, ym - c.y + 0.3, 0.06, DARK, 1); solid(l, z, w / 2, c.y - 1, ym) }
    if (type === 'footeng') { // torre de escalera junto a la explanada
      const k2 = k, yaw = Math.atan2(bx - ax, bz - az)
      const low = H(ax, az) < H(bx, bz) ? [ax, az, ya, yaw + Math.PI] : [bx, bz, yb, yaw], y = low[2], h = y - H(low[0], low[1]), n = Math.max(2, Math.round(h / 0.175))
      k2.at(low[0], 0, low[1], low[3] + Math.PI / 2)
      k2.bx(0, y - 0.2, 0, 2.8, 0.3, 2.6, STEEL, 0.5, 0.5)
      const half = Math.ceil(n / 2), T0 = 0.29
      for (let i = 0; i < n; i++) { const f = i < half ? 0 : 1, j = i < half ? i : i - half, zz = f ? 1.4 + half * T0 + 1.3 - 1.5 - (j + 0.5) * T0 : 1.4 + (j + 0.5) * T0; k2.bx(f ? -1.45 : 0, y - 0.175 * (i + 1), zz, 1.35, 0.05, 0.31, STEEL, 0.6, 0.5) }
      k2.bx(-0.72, y - 0.175 * half - 0.05, 1.4 + half * T0 + 0.6, 2.9, 0.1, 1.3, STEEL, 0.6, 0.5)
      for (const [px, pz] of [[0.8, 0], [-0.8, 0], [0.8, 1.4 + half * T0 + 1.2], [-2.2, 1.4 + half * T0 + 1.2]]) k2.rod([px, y - h - 0.4, pz], [px, y + (pz ? 0 : 1.2), pz], 0.09, GREEN, 0.5, 0.4, 8)
      const e = k2.pt(0, 0, 0); obs.circle(e[0], e[2], 1.2, y, { kind: 'pole' }); k2.at(0, 0, 0)
    }
  }
  k.done(scene)
}

// Cuatro columnas de granito rojizo de Galicia que giran y se estiran (Andreu Alfaro, 1999)
function columns({ scene, det, road, H, obs, r }) {
  const m = new T.MeshStandardMaterial({ color: 0xc4a294, roughness: 0.72, envMapIntensity: 0.8 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 gP;varying float gT;attribute float tw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngP=position;gT=tw;')
    s.fragmentShader = 'varying vec3 gP;varying float gT;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}\n' + s.fragmentShader.replace('#include <map_fragment>', `{float px=length(fwidth(gP));float a=h3(floor(gP*38.)),b=h3(floor(gP*17.+9.));float f=1.-smoothstep(.02,.09,px);diffuseColor.rgb*=mix(1.,.72+.42*a+.2*step(.86,b)-.35*step(.93,a),f);
float c=abs(fract(gP.y/1.18)-.5);diffuseColor.rgb*=1.-.22*smoothstep(.5-.012-px*.8,.5-.004,c);diffuseColor.rgb*=.96+.08*h3(vec3(floor(gP.y/1.18+.5),floor(gT*4.),3.));diffuseColor.rgb*=.82+.18*smoothstep(0.,3.,gP.y);}`)
  }
  const kit = new Kit()
  det.columns.forEach(([x, z, h], q) => {
    const p = [], tw = [], idx = [], R = 72, S = 32, y0 = H(x, z)
    for (let j = 0; j <= R; j++) { const t = j / R, half = 1.42 - 0.42 * t ** 0.8 + 0.06 * Math.cos(t * 6.28), an = (q % 2 ? -1 : 1) * (0.35 + 3.6 * t ** 1.15) + q; for (let i = 0; i <= S; i++) { const a = (i / S) * 6.28319, c = Math.cos(a), s = Math.sin(a), e = half / Math.pow(Math.abs(c) ** 7 + Math.abs(s) ** 7, 1 / 7), u = c * e, v = s * e; p.push(u * Math.cos(an) - v * Math.sin(an), t * h - (j ? 0 : 0.5), u * Math.sin(an) + v * Math.cos(an)); tw.push(i / S); if (i && j) { const k = j * (S + 1) + i; idx.push(k - S - 2, k - 1, k - S - 1, k - S - 1, k - 1, k) } } }
    const k = p.length / 3; p.push(0, h, 0); tw.push(0); for (let i = 1; i <= S; i++) { const b = R * (S + 1) + i; idx.push(b - 1, k, b) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('tw', new T.Float32BufferAttribute(tw, 1)); g.setIndex(idx); g.computeVertexNormals()
    const o = new T.Mesh(g, m); o.position.set(x, y0, z); o.castShadow = o.receiveShadow = true; scene.add(o); obs.circle(x, z, 1.6, y0 + h, { kind: 'pole', soft: 1 })
    kit.at(x, y0, z, q * 0.4); kit.bx(0, 0.06, 0, 4.6, 0.3, 4.6, CONC, 0.95)
  })
  // placas de piedra con las universidades de la Xarxa Vives, en espiral
  const cx = det.columns.reduce((a, c) => a + c[0], 0) / 4, cz = det.columns.reduce((a, c) => a + c[1], 0) / 4
  for (let i = 0; i < 96; i++) { const a = i * 0.115, R = 21 + i * 0.17, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; if (road.project(x, z, {}).d < 10) continue; const w = 0.5 + r() * 0.5; kit.at(x, H(x, z), z, r() * 6.3); kit.bx(0, 0.1, 0, w, 0.32 + r() * 0.25, w * 0.7, i % 3 ? hex(0xc9c1b0) : hex(0xb08a7c), 0.9) }
  kit.done(scene)
}

function railway({ scene, det, r }) {
  const k = new Kit(), bed = new Kit(), BAL = hex(0x8a8276), path = det.rail.map((a) => { const P = []; for (let i = 0; i < a.length; i += 3) P.push([a[i], a[i + 2], a[i + 1]]); const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); return { P, s, L: s.at(-1) } })
  const at = (t, u) => { const { P, s } = t; let lo = 0, hi = s.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; s[m] <= u ? (lo = m) : (hi = m - 1) } const f = Math.max(0, (u - s[lo]) / (s[lo + 1] - s[lo] || 1)), a = P[lo], b = P[lo + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, Math.atan2(b[0] - a[0], b[2] - a[2])] }
  const RUST = hex(0x5a4032), SHINE = hex(0xa9adb0), END = 640
  path.forEach((t, q) => {
    let prev
    for (let u = 0; u < Math.min(END, t.L); u += 4) {
      const [x, y, z, yaw] = at(t, u), c = Math.cos(yaw), s = Math.sin(yaw), row = [[-4.1, -1.15], [-2.3, -0.2], [2.3, -0.2], [4.1, -1.15]].map(([a, b]) => [x + a * c, y + b, z - a * s]); k.at(0, 0, 0)
      if (prev) { for (let i = 0; i < 3; i++) { const v = 0.9 + r() * 0.2; bed.face(prev[i], row[i], row[i + 1], prev[i + 1], BAL.map((e) => e * v), 1) } }
      prev = row; k.at(x, y, z, yaw)
      for (const g of [-0.76, 0.76]) { k.bx(g, -0.08, 2, 0.07, 0.16, 4.06, RUST, 0.8, 0.4); k.bx(g, 0.005, 2, 0.06, 0.012, 4.06, SHINE, 0.25, 0.9) }
      if (u < 330) for (let j = 0; j < 6; j++) k.bx(0, -0.18, 0.33 + j * 0.667, 2.6, 0.1, 0.26, CONC2, 0.95)
      if (u % 40 === 20 && u > 24) { const sd = q ? -1 : 1; k.bx(sd * 3.6, 3.1, 0, 0.2, 7.4, 0.2, STEEL, 0.6, 0.5); k.rod([sd * 3.6, 6.4, 0], [0, 6.0, 0], 0.035, STEEL, 0.5, 0.5, 5); k.rod([sd * 3.6, 5.5, 0], [0.4 * sd, 5.45, 0], 0.03, STEEL, 0.5, 0.5, 5) }
      if (u) { const a = at(t, u), b = at(t, Math.min(t.L, u + 4)); k.at(0, 0, 0); k.rod([a[0], a[1] + 5.35, a[2]], [b[0], b[1] + 5.35, b[2]], 0.012, DARK, 0.5, 0.5, 3); k.rod([a[0], a[1] + 6.0 - 0.5 * Math.sin(((u % 40) / 40 + 0.5) * Math.PI) ** 2, a[2]], [b[0], b[1] + 6.0 - 0.5 * Math.sin((((u + 4) % 40) / 40 + 0.5) * Math.PI) ** 2, b[2]], 0.012, DARK, 0.5, 0.5, 3) }
    }
  })
  // boca del túnel
  { const a = at(path[0], 1), b = at(path[1], 1), x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2; k.at(x, a[1], z, a[3]); const BLACK = hex(0x050505)
    for (const q of [-1, 1]) k.bx(q * 6.6, 2.6, -4, 2.6, 7.4, 10, CONC, 0.95); k.bx(0, 6.9, -4, 15.8, 1.6, 10, CONC, 0.95); k.bx(0, 2.6, -8.6, 11, 7.6, 0.4, BLACK, 1); for (const q of [-1, 1]) k.bx(q * 5.26, 2.6, -4.2, 0.06, 7.4, 9.4, BLACK, 1); k.bx(0, 6.06, -4.2, 10.6, 0.06, 9.4, BLACK, 1); for (const q of [-1, 1]) k.bx(q * 9.5, 3, 1.6, 4, 7, 0.5, CONC2, 0.95, q * 0.5) }
  // andenes cubiertos de la estación Universitat Autònoma
  det.platforms.forEach(([[ax, az], [bx, bz]], q) => {
    const L = Math.hypot(bx - ax, bz - az), y = RAIL + 0.95; k.at(ax, y, az, Math.atan2(bx - ax, bz - az)); const sd = q ? -1 : 1
    k.bx(0, -0.75, L / 2, 3.6, 1.5, L, CONC2, 0.95); k.bx(0, 0.01, L / 2, 3.6, 0.04, L, hex(0xa7a196), 0.9); for (const e of [-1.62, 1.62]) k.bx(e, 0.035, L / 2, 0.12, 0.02, L, hex(0xf0c419), 0.7)
    k.bx(0, 3.75, L / 2, 4.6, 0.22, L - 6, WHITE, 0.6, 0.1); k.bx(0, 3.6, L / 2, 0.4, 0.2, L - 6, hex(0x7ab800), 0.5, 0.2)
    for (let z = 6; z < L - 4; z += 8) { k.rod([0, 0, z], [0, 3.7, z], 0.11, hex(0x7ab800), 0.5, 0.3, 10); k.bx(sd * 0.7, 0.45, z + 3, 0.45, 0.06, 1.8, WOOD, 0.8); k.bx(sd * 0.7, 0.22, z + 3, 0.3, 0.42, 0.1, DARK, 0.6) }
  })
  k.done(scene)
  // balasto: piedra suelta con óxido junto a los carriles
  const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }); stone.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 wP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;')
    s.fragmentShader = 'varying vec3 wP;float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\n' + s.fragmentShader.replace('#include <map_fragment>', `{vec2 p=wP.xz*17.,i=floor(p);float d=9.,e=9.,id=0.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 c=i+vec2(a,b);vec2 o=c+vec2(hh(c),hh(c+7.3))-p;float l=dot(o,o);if(l<d){e=d;d=l;id=hh(c+3.1);}else if(l<e)e=l;}float n=1.-smoothstep(.03,.14,fwidth(wP.x)+fwidth(wP.z));diffuseColor.rgb*=mix(.78,(.45+.75*id)*(.35+.65*smoothstep(0.,.22,sqrt(e)-sqrt(d))),n);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,.86,.68),.35);}`)
  }; stone.customProgramCacheKey = () => 'balasto'; bed.mesh(stone, scene)
  const name = new T.MeshStandardMaterial({ roughness: 0.5, map: canvas(1024, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#ff7a00'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.font = '900 52px Arial'; c.fillText('FGC', 8, 82); c.fillStyle = '#222'; c.font = 'bold 72px Arial'; c.fillText('Universitat Autònoma', 160, 90, 840) }) })
  det.platforms.forEach(([[ax, az], [bx, bz]], q) => { for (const f of [0.25, 0.7]) for (const e of [0, Math.PI]) { const o = new T.Mesh(new T.PlaneGeometry(4.2, 0.52), name), yaw = Math.atan2(bx - ax, bz - az); o.position.set(ax + (bx - ax) * f, RAIL + 3.75 + 0.2, az + (bz - az) * f); o.rotation.y = yaw + Math.PI / 2 + e; o.translateZ(0.12); scene.add(o)} })
  // --- tren: cuatro coches con testeros, puertas verdes y banda de ventanas
  const LIME = hex(0x86bc25), car = (cab) => {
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
  const kits = [car(true), car(false)], trains = [0, 1].map((q) => { const g = new T.Group(); scene.add(g); g.visible = false; const cars = [0, 1, 2, 3].map((i) => { const m = kits[i === 0 || i === 3 ? 0 : 1].mesh(pbr(), null); g.add(m); return m }); return { g, cars, t: path[q], dir: q ? -1 : 1, u: 0, on: false } })
  let next = 0, wait = 2
  return (dt, cam) => {
    wait -= dt; const d = Math.hypot(cam.x - (FGC[0] + FGC[2]) / 2, cam.z - (FGC[1] + FGC[3]) / 2)
    if (wait <= 0 && d < 330 && !trains[next].on) { const t = trains[next]; t.on = true; t.u = t.dir > 0 ? -10 : 300; next = 1 - next; wait = 13 }
    for (const t of trains) {
      if (!t.on) continue; t.u += t.dir * 13.5 * Math.min(dt, 0.1); const len = 80
      if (t.dir > 0 ? t.u > END - 30 + len : t.u < -len) { t.on = false; t.g.visible = false; continue } t.g.visible = d < 900
      t.cars.forEach((m, i) => { const c = t.u - t.dir * (10 + i * 20), a = c - 6.6, b = c + 6.6; m.visible = a > -7 && b < END; if (!m.visible) return; const A = at(t.t, Math.max(0, a)), B = at(t.t, b), f = i === 0 ? 1 : i === 3 ? -1 : 1, dir = t.dir * f, yaw = Math.atan2(B[0] - A[0], B[2] - A[2]) + (dir > 0 ? Math.PI : 0); m.matrix.makeRotationY(yaw).setPosition((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); if (a < 0) { const e = at(t.t, 0); m.matrix.setPosition(e[0] + Math.sin(e[3]) * c, e[1], e[2] + Math.cos(e[3]) * c) } m.matrixWorldNeedsUpdate = true })
    }
  }
}

function pitches({ scene, det, H, obs, road }) {
  const k = new Kit(), net = canvas(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#8f9a92'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 64); c.moveTo(64, 0); c.lineTo(0, 64); c.stroke() }); net.wrapS = net.wrapT = T.RepeatWrapping
  const mesh = new T.MeshStandardMaterial({ map: net, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.6, metalness: 0.3 }), F = new Kit()
  for (const l of det.fence) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], w = Math.hypot(bx - ax, bz - az), ya = H(ax, az), yb = H(bx, bz), h = 3; if (w < 0.05 || Math.min(road.project(ax, az, {}).d, road.project(bx, bz, {}).d) < 8.5) continue; F.quad([ax, ya, az], [bx, yb, bz], [bx, yb + h, bz], [ax, ya + h, az], [1, 1, 1], [0, 0, w * 7, 0, w * 7, h * 7, 0, h * 7]); k.at(0, 0, 0); k.rod([ax, ya - 0.2, az], [ax, ya + h + 0.05, az], 0.035, GREEN, 0.5, 0.4, 5); k.rod([ax, ya + h, az], [bx, yb + h, bz], 0.022, GREEN, 0.5, 0.4, 4); obs.seg(ax, az, bx, bz, Math.min(ya, yb) - 0.3, Math.max(ya, yb) + h, { pad: 0.06, kind: 'rail', soft: 0.7 }) }
  if (F.i.length) { const m = F.mesh(mesh, scene); m.castShadow = false }
  const draw = {
    soccer: (c, w, h, s) => { for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#4a6b3d' : '#426338'; c.fillRect((i * w) / 14, 0, w / 14 + 1, h) } c.strokeStyle = '#e8ece4'; c.lineWidth = 0.13 * s; const m = 2.5 * s; c.strokeRect(m, m, w - 2 * m, h - 2 * m); c.beginPath(); c.moveTo(w / 2, m); c.lineTo(w / 2, h - m); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, Math.min(9.15 * s, h * 0.2), 0, 7); c.stroke(); for (const q of [0, 1]) for (const [a, b] of [[16.5, 40.3], [5.5, 18.3]]) { const H2 = Math.min(b * s, h - 3 * m); c.strokeRect(q ? w - m - a * s : m, (h - H2) / 2, a * s, H2) } },
    tennis: (c, w, h, s, base) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const n = Math.max(1, Math.round(w / s / 17)), W = w / n; c.strokeStyle = '#f2f2ee'; c.lineWidth = 0.09 * s; for (let i = 0; i < n; i++) { const x = W * i + W / 2, a = Math.min(5.48 * s, W * 0.36), b = Math.min(11.88 * s, h * 0.42); c.fillStyle = '#3d5a80'; c.fillRect(x - a, h / 2 - b, 2 * a, 2 * b); c.strokeRect(x - a, h / 2 - b, 2 * a, 2 * b); c.strokeRect(x - a * 0.75, h / 2 - b, 1.5 * a, 2 * b); c.strokeRect(x - a * 0.75, h / 2 - b * 0.54, 1.5 * a, b * 1.08); c.beginPath(); c.moveTo(x, h / 2 - b * 0.54); c.lineTo(x, h / 2 + b * 0.54); c.stroke() } },
    multi: (c, w, h, s) => { c.fillStyle = '#8c5344'; c.fillRect(0, 0, w, h); c.strokeStyle = '#efeee8'; c.lineWidth = 0.09 * s; const n = Math.max(1, Math.round(w / s / 24)), W = w / n; for (let i = 0; i < n; i++) { const m = 1.4 * s, x = i * W; c.strokeRect(x + m, m, W - 2 * m, h - 2 * m); c.beginPath(); c.moveTo(x + m, h / 2); c.lineTo(x + W - m, h / 2); c.stroke(); c.beginPath(); c.arc(x + W / 2, h / 2, 1.8 * s, 0, 7); c.stroke(); for (const q of [0, 1]) { c.beginPath(); c.arc(x + W / 2, q ? h - m : m, Math.min(6.75 * s, W * 0.42), q ? Math.PI : 0, q ? 2 * Math.PI : Math.PI); c.stroke() } } },
    pool: (c, w, h, s) => { c.fillStyle = '#5fa3b3'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d5f86'; c.lineWidth = 0.25 * s; for (let y = 2 * s; y < h; y += 2.5 * s) { c.beginPath(); c.moveTo(s, y); c.lineTo(w - s, y); c.stroke() } },
    sand: (c, w, h) => { c.fillStyle = '#cdb98c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { c.fillStyle = i % 2 ? 'rgba(120,95,60,.15)' : 'rgba(255,240,205,.2)'; c.fillRect(Math.random() * w, Math.random() * h, 5, 4) } },
  }
  for (const [sport, , rect] of det.pitch) {
    let [a, b, , d] = rect, U = Math.hypot(b[0] - a[0], b[1] - a[1]), Vv = Math.hypot(d[0] - a[0], d[1] - a[1]); if (U < Vv) { [b, d] = [d, b];[U, Vv] = [Vv, U] } if (U < 5) continue
    const kind = /soccer|rugby/.test(sport) ? 'soccer' : /tennis|padel/.test(sport) ? 'tennis' : /beach/.test(sport) ? 'sand' : sport === 'pool' ? 'pool' : 'multi', s = Math.min(16, 1400 / U), P = (u, v) => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v]
    const map = canvas(Math.round(U * s), Math.round(Vv * s), (c, w, h) => draw[kind](c, w, h, s, /padel/.test(sport) ? '#3a5474' : '#4c6b55')), nx = Math.ceil(U / 4), ny = Math.ceil(Vv / 4), p = [], uv = [], ix = []
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [x, z] = P(i / nx, j / ny); p.push(x, Math.max(H(x, z), H(...P(Math.min(1, i / nx + 0.02), j / ny))) + 0.09, z); uv.push(i / nx, j / ny); if (i && j) { const q = j * (nx + 1) + i; ix.push(q - nx - 2, q - 1, q - nx - 1, q - nx - 1, q - 1, q) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: kind === 'pool' ? 0.08 : 0.95, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; scene.add(m)
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
    if (kind === 'soccer') for (const u of [0.028, 0.972]) { const [x, z] = P(u, 0.5), sg = u < 0.5 ? -1 : 1; k.at(x, H(x, z) + 0.09, z, yaw); for (const e of [-3.66, 3.66]) { k.rod([e, 0, 0], [e, 2.44, 0], 0.06, WHITE, 0.4, 0.2, 8); k.rod([e, 2.44, 0], [e, 0, sg * 1.7], 0.03, WHITE, 0.4, 0.2, 5) } k.rod([-3.66, 2.44, 0], [3.66, 2.44, 0], 0.06, WHITE, 0.4, 0.2, 8) }
    if (kind === 'tennis') { const n = Math.max(1, Math.round(U / 17)); for (let i = 0; i < n; i++) { const [x, z] = P((i + 0.5) / n, 0.5); k.at(x, H(x, z) + 0.09, z, yaw); k.bx(0, 0.5, 0, 0.03, 0.95, Math.min(12, U / n - 3), DARK, 0.9); k.bx(0, 0.98, 0, 0.04, 0.07, Math.min(12, U / n - 3), WHITE, 0.8) } }
    if (U > 38) for (const [u, v] of [[0.12, -0.05], [0.88, -0.05], [0.12, 1.05], [0.88, 1.05]]) { const [x, z] = P(u, v), y = H(x, z); k.at(x, y, z, yaw + (v < 0 ? Math.PI / 2 : -Math.PI / 2)); k.rod([0, -0.4, 0], [0, 14, 0], 0.16, STEEL, 0.5, 0.6, 8, 0.09); k.bx(0, 14.1, 0.15, 2.4, 0.5, 0.25, DARK, 0.5, 0.3, 0, 0.4); for (const e of [-0.8, 0, 0.8]) k.bx(e, 14.08, 0.3, 0.6, 0.36, 0.05, WHITE, 0.2, 0, 0, 0.4) }
  }
  k.done(scene)
}

function steps({ scene, det, H }) {
  const k = new Kit()
  for (const [q, w] of det.steps) {
    let L = 0; const s = [0]; for (let i = 1; i < q.length; i++) s.push((L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])))
    const y0 = H(...q[0]), y1 = H(...q.at(-1)), dy = y1 - y0, n = Math.min(Math.round(L / 0.3), Math.round(Math.abs(dy) / 0.17)); if (n < 3) continue
    const at = (u) => { let i = 0; while (i < s.length - 2 && s[i + 1] < u) i++; const f = (u - s[i]) / (s[i + 1] - s[i] || 1); return [q[i][0] + (q[i + 1][0] - q[i][0]) * f, q[i][1] + (q[i + 1][1] - q[i][1]) * f, Math.atan2(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1])] }
    for (let i = 0; i < n; i++) { const [x, z, yaw] = at(((i + 0.5) * L) / n), y = y0 + (dy * (i + (dy > 0 ? 1 : 0))) / n; k.at(x, y, z, yaw); k.bx(0, -0.3, 0, w, 0.62, L / n + 0.02, i % 2 ? CONC : CONC.map((v) => v * 0.95), 0.92); k.bx(0, 0.013, (dy > 0 ? -1 : 1) * ((L / n) * 0.5 - 0.03), w, 0.012, 0.05, CONC2, 0.95) }
    if (L < 40) for (const e of [-1, 1]) for (let i = 1; i < s.length; i++) { const A = at(s[i - 1] + 0.01), B = at(s[i] - 0.01), ya = y0 + (dy * s[i - 1]) / L, yb = y0 + (dy * s[i]) / L, o = (P) => [P[0] + (Math.cos(P[2]) * e * w) / 2, P[1] - (Math.sin(P[2]) * e * w) / 2], a = o(A), b = o(B); k.at(0, 0, 0); k.rod([a[0], ya + 0.95, a[1]], [b[0], yb + 0.95, b[1]], 0.026, STEEL, 0.4, 0.7, 6); for (const [P, y] of [[a, ya], [b, yb]]) k.rod([P[0], y - 0.1, P[1]], [P[0], y + 0.95, P[1]], 0.024, STEEL, 0.4, 0.7, 5) }
  }
  k.done(scene)
}

function furniture({ scene, det, H, obs, r }) {
  const cells = new Map(), K = (x, z) => { const id = Math.floor(x / 160) + ',' + Math.floor(z / 160); if (!cells.has(id)) cells.set(id, new Kit()); return cells.get(id) }
  for (const [x, z] of det.lamps) { const y = H(x, z), k = K(x, z).at(x, y, z, r() * 6); k.rod([0, -0.2, 0], [0, 4.1, 0], 0.06, DARK, 0.5, 0.5, 8, 0.04); k.rod([0, 0, 0], [0, 0.5, 0], 0.1, DARK, 0.5, 0.5, 8); k.rod([0, 4.1, 0], [0, 4.22, 0], 0.09, WHITE, 0.3, 0, 10, 0.3); k.disc([0, 4.24, 0], 'y', 0.33, DARK, 0.5, 0.4, 12); obs.circle(x, z, 0.08, y + 4, { kind: 'pole', soft: 0.35 }) }
  const RACK = hex(0xa7acb0), kinds = {
    bench: (k) => { for (let i = 0; i < 4; i++) k.bx(-0.18 + i * 0.12, 0.45, 0, 0.1, 0.045, 1.8, WOOD, 0.75); for (let i = 0; i < 2; i++) k.bx(0.3 + i * 0.035, 0.63 + i * 0.16, 0, 0.04, 0.12, 1.8, WOOD, 0.75, 0, 0, 0, -0.2); for (const e of [-0.7, 0.7]) { k.bx(0, 0.21, e, 0.46, 0.44, 0.07, DARK, 0.5, 0.4); k.bx(0.3, 0.6, e, 0.05, 0.5, 0.06, DARK, 0.5, 0.4, 0, 0, -0.2) } },
    bin: (k) => { k.rod([0, 0.12, 0], [0, 0.86, 0], 0.21, GREEN, 0.5, 0.3, 14); k.rod([0, 0.86, 0], [0, 0.92, 0], 0.235, DARK, 0.5, 0.3, 14); k.disc([0, 0.9, 0], 'y', 0.2, hex(0x0a0a0a), 1); k.rod([0.26, 0, 0], [0.26, 1.02, 0], 0.03, DARK, 0.5, 0.5, 6) },
    bike: (k, n) => { for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.85; for (const e of [-0.36, 0.36]) k.rod([e, 0, z], [e, 0.72, z], 0.025, RACK, 0.3, 0.9, 6); k.rod([-0.36, 0.72, z], [0.36, 0.72, z], 0.025, RACK, 0.3, 0.9, 6); if ((n * 7 + i * 5) % 3) bici(k, z + 0.14, [hex(0x9c1f1a), hex(0x1f3d6b), hex(0x202325), hex(0x5f8f2f)][(n + i) % 4]) } },
    picnic: (k) => { k.bx(0, 0.75, 0, 0.8, 0.06, 1.8, WOOD, 0.8); for (const e of [-0.68, 0.68]) k.bx(e, 0.44, 0, 0.28, 0.05, 1.8, WOOD, 0.8); for (const z of [-0.6, 0.6]) for (const e of [-1, 1]) k.rod([e * 0.7, 0, z], [e * 0.2, 0.74, z], 0.045, WOOD, 0.8, 0, 5) },
    recycling: (k) => [0x1f5fa8, 0xf0c012, 0x2f7d3a, 0x7a5234, 0x6d7276].forEach((c, i) => { const z = (i - 2) * 1.75, col = hex(c), d = hex(0x54595d); k.bx(0, 0.86, z, 1.15, 1.35, 1.55, d, 0.6); k.bx(0, 1.62, z, 1.2, 0.2, 1.6, col, 0.5); k.bx(0.4, 1.38, z, 0.5, 0.35, 1.5, col, 0.5, 0, 0, 0, -0.5); k.bx(0.6, 1.0, z, 0.02, 0.5, 0.9, col, 0.5); k.bx(0, 0.1, z, 1, 0.2, 1.3, DARK, 0.8) }),
    gate: (k) => { k.bx(0, 0.52, 0, 0.36, 1.08, 0.3, hex(0xd9dcda), 0.4, 0.2); k.bx(0, 1.1, 0, 0.4, 0.1, 0.34, GREEN, 0.4); for (let i = 0; i < 8; i++) k.bx(0, 0.98, 0.35 + i * 0.42, 0.06, 0.1, 0.42, i % 2 ? hex(0xd2201b) : WHITE, 0.4) },
    bollard: (k) => { k.rod([0, 0, 0], [0, 0.85, 0], 0.07, DARK, 0.5, 0.5, 10); k.rod([0, 0.68, 0], [0, 0.76, 0], 0.074, WHITE, 0.4, 0, 10); k.disc([0, 0.85, 0], 'y', 0.07, DARK) },
  }
  function bici(k, z, col) { for (const x of [-0.52, 0.52]) { for (let j = 0; j < 12; j++) { const a = (j / 12) * 6.2832, b = ((j + 1) / 12) * 6.2832; k.rod([x + Math.cos(a) * 0.33, 0.34 + Math.sin(a) * 0.33, z], [x + Math.cos(b) * 0.33, 0.34 + Math.sin(b) * 0.33, z], 0.016, DARK, 0.8, 0, 3) } } for (const [a, b] of [[[-0.52, 0.34], [-0.12, 0.3]], [[-0.12, 0.3], [-0.24, 0.8]], [[-0.24, 0.72], [0.36, 0.78]], [[-0.12, 0.3], [0.38, 0.7]], [[0.52, 0.34], [0.34, 0.92]], [[-0.52, 0.34], [-0.22, 0.7]]]) k.rod([a[0], a[1], z], [b[0], b[1], z], 0.018, col, 0.4, 0.4, 4); k.bx(-0.25, 0.84, z, 0.24, 0.05, 0.12, DARK, 0.7); k.rod([0.34, 0.94, z - 0.24], [0.34, 0.94, z + 0.24], 0.014, DARK, 0.5, 0.5, 4) }
  det.items.forEach(([t, x, z, yaw], n) => { const y = H(x, z); kinds[t](K(x, z).at(x, y, z, yaw), n); const solid = { bench: 0.6, bin: 0.24, recycling: 1.3, picnic: 0.8, gate: 0.25, bollard: 0.08 }[t]; if (solid) obs.circle(x, z, solid, y + 1, { kind: 'pole', soft: t === 'recycling' ? 1 : 0.3 }) })
  for (const k of cells.values()) k.done(scene)
}

// Señales de paso de peatones, ceda y glorieta en los dos sentidos
function signs({ scene, road, obs, H }) {
  const tex = (draw) => new T.MeshStandardMaterial({ map: canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); draw(c) }), alphaTest: 0.5, roughness: 0.4, side: T.DoubleSide }), tri = (c, y0, y1, w, up, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(128, up ? y0 : y1); c.lineTo(128 + w, up ? y1 : y0); c.lineTo(128 - w, up ? y1 : y0); c.fill() }
  const ceda = tex((c) => { tri(c, 20, 240, 126, false, '#c4161c'); tri(c, 48, 182, 78, false, '#fff') }), giro = tex((c) => { c.fillStyle = '#1450a0'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 20; for (let i = 0; i < 3; i++) { const a = i * 2.094; c.beginPath(); c.arc(128, 128, 66, a, a + 1.45); c.stroke(); c.save(); c.translate(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); c.rotate(a); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-26, 4); c.lineTo(26, 4); c.lineTo(0, -34); c.fill(); c.restore() } })
  const k = new Kit(), plane = new T.PlaneGeometry(0.72, 0.72)
  for (const j of road.junctions) if (j.main) for (let i = 8; i < road.n - 8; i++) for (const dir of [1, -1]) { // entrar: la distancia baja en el sentido de marcha
    const D = (n) => Math.hypot(road.x[n] - j.x, road.z[n] - j.z), R = j.r + 12; if (!(D(i) >= R && D(i + dir) < R)) continue
    // si ahí desemboca una calle, la señal se adelanta hasta la acera
    let q = i, p; do { p = road.at(q * 2, dir * (road.w[q] / 2 + 1.0), {}); q -= dir } while (Math.abs(q - i) < 14 && road.streets?.some((v, n, l) => n % 3 === 0 && Math.hypot(v - p.x, l[n + 1] - p.z) < 5.5)); const y = H(p.x, p.z); k.at(p.x, y, p.z); k.rod([0, -0.2, 0], [0, 3.1, 0], 0.035, STEEL, 0.4, 0.7, 6); obs.circle(p.x, p.z, 0.05, y + 3, { kind: 'pole', soft: 0.35 })
    ;[giro, ceda].forEach((m, n) => { const o = new T.Mesh(plane, m); o.position.set(p.x - p.tx * dir * 0.05, y + 2.0 + n * 0.78, p.z - p.tz * dir * 0.05); o.rotation.y = Math.atan2(-p.tx * dir, -p.tz * dir); o.castShadow = true; scene.add(o) })
  }
  k.done(scene)
}

// Rayas de aparcamiento, algo gastadas
function bays({ scene, det, H, terrain }) {
  const g = new Geo(), W = [0.52, 0.51, 0.47]
  for (const [[ax, az], [bx, bz]] of det.bays) {
    if (!terrain.paved(ax, az) || !terrain.paved(bx, bz) || !terrain.paved((ax + bx) / 2, (az + bz) / 2) || Math.abs(H(ax, az) - H(bx, bz)) > 0.75) continue
    const L = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / L) * 0.055, nz = ((bx - ax) / L) * 0.055, at = (t, q) => { const x = ax + (bx - ax) * t + nx * q, z = az + (bz - az) * t + nz * q; return [x, H(x, z) + 0.035, z] }
    for (let i = 0; i < 3; i++) g.quad(at(i / 3, -1), at(i / 3, 1), at((i + 1) / 3, 1), at((i + 1) / 3, -1), W, undefined, [0, 1, 0])
  }
  const m = g.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), scene); m.castShadow = false
}
