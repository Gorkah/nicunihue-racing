import * as T from '../../lib/three.module.js'
import { V, Geo, hex, canvas, rng } from './util.js'
import { material } from './terrain.js'
import { X0, Z0 } from './road.js'
const M4 = (x, y, z, yaw = 0, pitch = 0, roll = 0) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')), V(1, 1, 1))
export class Obstacles {
  constructor() { this.m = new Map(); this.S = 16; this.none = { segs: [], circles: [], boxes: [] }; this.memo = new Map() }
  add(x, z, type, o) { const k = Math.floor(x / this.S) * 8192 + Math.floor(z / this.S); if (!this.m.has(k)) this.m.set(k, { segs: [], circles: [], boxes: [] }); const a = this.m.get(k)[type]; if (!a.includes(o)) a.push(o) }
  seg(ax, az, bx, bz, bot, top, o = {}) { const len = Math.hypot(bx - ax, bz - az); if (len < 0.05) return; const s = { ax, az, bx, bz, len, bot, top, pad: 0, mu: 0.4, ...o }; for (let t = 0; t <= len + 4; t += 4) { const f = Math.min(1, t / len); this.add(ax + (bx - ax) * f, az + (bz - az) * f, 'segs', s) } }
  // vehículo: caja orientada (x, z = centro; fx, fz = dirección; L, W = semiejes). La física elige la cara por la que se entra
  box(x, z, fx, fz, L, W, bot, top, o = {}) { const l = Math.hypot(fx, fz), b = { x, z, fx: fx / l, fz: fz / l, L, W, bot, top, mu: 0.4, ...o }; for (let a = -L; a <= L + 0.01; a += L / 3) for (const q of [-W, 0, W]) this.add(x + b.fx * a - b.fz * q, z + b.fz * a + b.fx * q, 'boxes', b); return b }
  circle(x, z, r, top, o = {}) { const c = { x, z, r, top, mu: 0.5, ...o }; this.add(x, z, 'circles', c); return c }
  near(x, z) {
    const i = Math.floor(x / this.S - 0.5), j = Math.floor(z / this.S - 0.5), id = i * 8192 + j, hit = this.memo.get(id); if (hit) return hit
    const on = (s) => s.mode === undefined || s.mode === this.mode, segs = new Set(), boxes = new Set(), circles = []; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const c = this.m.get((i + a) * 8192 + j + b); if (c) { c.segs.forEach((s) => on(s) && segs.add(s)); c.boxes.forEach((s) => on(s) && boxes.add(s)); circles.push(...c.circles) } }
    const res = { segs: [...segs], circles, boxes: [...boxes] }; if (this.memo.size > 64) this.memo.clear(); this.memo.set(id, res); return res
  }
}
export function asphaltMat(tex, minor) {
  const m = new T.MeshStandardMaterial({ map: tex.asphalt, normalMap: tex.asphaltN, normalScale: new T.Vector2(0.75, 0.75), roughness: 0.93, metalness: 0, envMapIntensity: 0.7 })
  if (minor) { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3 }
  m.onBeforeCompile = (s) => {
    s.uniforms.wet = tex.wet
    s.vertexShader = 'attribute vec4 rd;varying vec4 vR;varying vec3 wQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rd;wQ=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = `varying vec4 vR;varying vec3 wQ;uniform float wet;float lineK=0.;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float ln(float d,float w){float a=fwidth(d)+.004;return 1.-smoothstep(w-a,w+a,abs(d));}
` + s.fragmentShader.replace('#include <map_fragment>', `
{float u=vR.x,st=vR.y,hw=vR.z,solid=vR.w,a=abs(u);vec2 w=wQ.xz;vec3 t=texture2D(map,w*.42).rgb,t2=texture2D(map,w*.087+.3).rgb;float ag=textureLod(map,vec2(.5),12.).g,g=t.g/ag;float big=ns(w*.09)*.6+ns(w*.33)*.4;
vec3 c=vec3(.165,.164,.160)*mix(1.,g,.42)*mix(1.,t2.g/ag,.3)*(.82+.36*big);
float lane=hw*.5-.12,tr=min(abs(abs(u)-lane-.74),abs(abs(u)-lane+.74));c*=1.-.15*(1.-smoothstep(.0,.42,tr))*(.6+.4*big);c*=1.-.10*(1.-smoothstep(0.,.3,abs(abs(u)-lane)));
vec2 pc=vec2(floor(st/23.),step(0.,u));float pr=h2(pc);if(pr>.90){float pl=fract(st/23.)*23.;float in1=smoothstep(3.,3.05,pl)*(1.-smoothstep(9.+pr*9.,9.05+pr*9.,pl))*smoothstep(.12,.15,a)*(1.-smoothstep(hw-.7,hw-.66,a));c=mix(c,c*vec3(.70,.71,.74),in1);}
float ck=abs(ns(w*1.7+3.*ns(w*.6))-.5);c*=1.-.34*(1.-smoothstep(.0,.009,ck))*smoothstep(.58,.75,ns(w*.05+9.));
float edge=smoothstep(hw-.55,hw+.05,a+.35*(ns(w*1.3)-.5));c=mix(c,vec3(.21,.17,.12)*(.6+.8*g*.5),edge*.72);
float wear=smoothstep(.12,.50,ns(w*2.6)*.55+.5*g*.42+.12);
${minor ? '' : `float e=ln(a-(hw-.42),.055);float cen=vR.w>.5?(hw>4.6?ln(a-.13,.05):ln(u,.06)):ln(u,.055)*step(fract(st/9.),.39);lineK=max(e,cen)*wear*step(-.5,solid);c=mix(c,vec3(.62,.61,.57),lineK*.92);`}
diffuseColor.rgb=mix(c,c*.42,wet);}`)
      .replace('#include <normal_fragment_maps>', `{vec2 w=wQ.xz;vec3 b=texture2D(normalMap,w*.42).xyz*2.-1.;float k=(1.-smoothstep(12.,70.,length(vViewPosition)))*(1.-.6*lineK)*normalScale.x;vec3 N=inverseTransformDirection(normal,viewMatrix);normal=normalize((viewMatrix*vec4(N+vec3(b.x,0.,-b.y)*k,0.)).xyz);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness-.12*lineK,.16+.3*ns(wQ.xz*.7),wet);')
  }
  const obc = m.onBeforeCompile; m.onBeforeCompile = (s) => { obc(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=1.-wet*(.35+.65*smoothstep(.42,.66,ns(wQ.xz*.22)*.6+ns(wQ.xz*.9)*.4))*(1.-.5*lineK);') }
  m.customProgramCacheKey = () => 'asph' + !!minor
  return m
}
function ribbon(scene, rows, mat, extra) { // filas de puntos [x,y,z,u,s,hw,solid]
  const p = [], r = [], idx = [], k = rows[0].length; rows.forEach((row, i) => row.forEach((q, j) => { p.push(q[0], q[1], q[2]); r.push(q[3], q[4], q[5], q[6]); if (i && j) { const a = i * k + j; idx.push(a - k - 1, a - k, a - 1, a - 1, a - k, a) } }))
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('rd', new T.Float32BufferAttribute(r, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m
}
export function buildRoad(scene, road, terrain, tex, roads) {
  const asp = asphaltMat(tex), sho = material(tex, false, true), o = {}, C = 100
  for (let a = 0; a < road.n - 1; a += C) {
    const R = [], S = [[], []], b = Math.min(road.n - 1, a + C)
    for (let i = a; i <= b; i++) {
      const s = i * 2, hw = road.w[i] / 2, row = []
      for (const f of [-1, -0.5, 0, 0.5, 1]) { road.at(s, f * hw * 0.9999, o); row.push([o.x, o.y, o.z, f * hw, s, hw, road.flags[i] & 16 ? -1 : road.solid[i]]) } R.push(row)
      for (let q = 0; q < 2; q++) { const sg = q ? 1 : -1, l = [0, 1.2, 2.2, 3.2, 4.1].map((e, j) => { road.at(s, sg * (hw + e - (j ? 0 : 0.03)), o); let y = o.y - (j ? 0 : 0.012); if (j === 4) y = Math.min(terrain.raw(o.x, o.z), y) - 0.35; else if (j > 1) y += 0.02; if (j && road.ringAt(o.x, o.z, 1)) y -= 0.36; return [o.x, y, o.z, sg * (hw + e), s, hw, 0] }); S[q].push(sg > 0 ? l : l.reverse()) }
    }
    ribbon(scene, R, asp); for (const q of S) ribbon(scene, q, sho)
  }
  // calles y pistas que cruzan o acompañan el tramo
  const min = asphaltMat(tex, true), pr = {}
  for (const [dirt, w, c] of roads) {
    let rows = []; const n = c.length / 2, flush = () => { if (rows.length > 1) ribbon(scene, rows, dirt ? sho : min); rows = [] }
    for (let i = 0; i < n; i++) {
      const x = c[i * 2], z = c[i * 2 + 1], p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); let tx = c[q * 2] - c[p * 2], tz = c[q * 2 + 1] - c[p * 2 + 1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l
      if (i && Math.hypot(x - c[i * 2 - 2], z - c[i * 2 - 1]) > 9) flush()
      road.project(x, z, pr); const inside = pr.d < road.lerp(road.w, pr.i, pr.f) / 2 - 0.6; if (inside || road.ringAt(x,z,1) || (road.junctions && pr.d < 5 + w/2)) { flush(); continue }
      const row = [], hw = w / 2, m = terrain.height(x, z); for (const f of [-1, -0.4, 0.4, 1]) { const X = x - tz * f * hw, Z = z + tx * f * hw; row.push([X, Math.max(terrain.height(X, Z), m - 0.4) + 0.05, Z, f * hw, i * 4, hw, 0]) } rows.push(row)
    } flush()
  }
}
const STEEL = [0.62, 0.64, 0.65], POST = [0.42, 0.43, 0.43]
export function buildRails(scene, road, obs, tex) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.72, roughness: 0.42, envMapIntensity: 1.1, side: T.DoubleSide }), prof = [[0, 0.44], [0.075, 0.5], [0.075, 0.55], [0.012, 0.6], [0.075, 0.65], [0.075, 0.7], [0, 0.755]], o = {}, r = rng(4)
  for (let q = 0; q < 2; q++) { const sd = q ? 1 : -1, bit = q ? 2 : 1; let G = new Geo(), run = 0
    for (let i = 0; i < road.n - 1; i++) {
      const on = road.flags[i] & bit && road.flags[i + 1] & bit; if (!on) { run = 0; continue }
      const P = [i, i + 1].map((k) => { road.at(k * 2, sd * (road.w[k] / 2 + 0.75), o); return { ...o } }), [a, b] = P, first = !run++, last = !(road.flags[Math.min(road.n - 1, i + 2)] & bit), nx = (p) => [-p.tz * -sd, p.tx * -sd]
      const ya = a.y - (first ? 0.45 : 0), yb = b.y - (last ? 0.45 : 0), na = nx(a), nb = nx(b), dirt = 0.8 + 0.2 * r()
      const line = (h0, h1, d0, d1, c) => { const A = [a.x + na[0] * d0, ya + h0, a.z + na[1] * d0], B = [b.x + nb[0] * d0, yb + h0, b.z + nb[1] * d0], C = [b.x + nb[0] * d1, yb + h1, b.z + nb[1] * d1], D = [a.x + na[0] * d1, ya + h1, a.z + na[1] * d1]; sd > 0 ? G.quad(B, A, D, C, c) : G.quad(A, B, C, D, c) }
      for (let k = 0; k < prof.length - 1; k++) line(prof[k][1], prof[k + 1][1], prof[k][0], prof[k + 1][0], STEEL.map((c) => c * dirt * (k === 2 || k === 3 ? 0.86 : 1)))
      // faldón inferior para motoristas en curva exterior
      if (road.curv[i] * sd < -1 / 260) line(0.08, 0.38, 0.04, 0.05, STEEL.map((c) => c * dirt * 0.93))
      if (i % 2 === 0) { const yaw = Math.atan2(a.tx, a.tz); G.box(M4(a.x - na[0] * 0.07, ya + 0.2, a.z - na[1] * 0.07, yaw), 0.1, 1.05, 0.06, POST); if (i % 8 === 0) G.box(M4(a.x + na[0] * 0.05, ya + 0.6, a.z + na[1] * 0.05, yaw), 0.03, 0.07, 0.05, sd > 0 ? [2, 1.1, 0.1] : [2, 2, 2]) }
      obs.seg(a.x + na[0] * 0.08, a.z + na[1] * 0.08, b.x + nb[0] * 0.08, b.z + nb[1] * 0.08, Math.min(a.y, b.y) - 0.3, Math.max(a.y, b.y) + 0.95, { mu: 0.22, soft: 0.75, kind: 'rail' })
      if (G.p.length > 60000) { G.mesh(mat, scene); G = new Geo() }
    } if (G.p.length) G.mesh(mat, scene)
  }
}
export function buildWalls(scene, walls, terrain, obs, tex) {
  const stone = new T.MeshStandardMaterial({ map: tex.rock, normalMap: tex.rockN, vertexColors: true, roughness: 0.95, side: T.DoubleSide }), G = new Geo(), F = new Geo(), H = new Geo()
  for (const [k, h, c] of walls) for (let i = 0; i + 3 < c.length; i += 2) {
    const [ax, az, bx, bz] = c.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az); if (l < 0.1 || l > 8) continue
    const nx = (-(bz - az) / l) * 0.14, nz = ((bx - ax) / l) * 0.14, ya = Math.max(terrain.height(ax - nx * 6, az - nz * 6), terrain.height(ax + nx * 6, az + nz * 6)), yb = Math.max(terrain.height(bx - nx * 6, bz - nz * 6), terrain.height(bx + nx * 6, bz + nz * 6)), lo = Math.min(terrain.height(ax, az), terrain.height(bx, bz)) - 1.2, ext = k === 'r' ? 0.25 : h, ta = ya + ext, tb = yb + ext
    obs.seg(ax, az, bx, bz, lo, Math.max(ta, tb), { pad: 0.14, mu: 0.55, kind: k === 'f' ? 'rail' : 'wall', soft: k === 'f' || k === 'h' ? 0.3 : 1.4 })
    const g = k === 'f' ? F : k === 'h' ? H : G, col = k === 'f' ? [0.2, 0.26, 0.2] : k === 'h' ? [0.16, 0.24, 0.1] : [1.35, 1.2, 1], u0 = (i / 2) * 0.75, u1 = u0 + l * 0.25
    for (const s of [1, -1]) { const q = [[ax + nx * s, lo, az + nz * s], [bx + nx * s, lo, bz + nz * s], [bx + nx * s, tb, bz + nz * s], [ax + nx * s, ta, az + nz * s]], uv = [u0, lo / 4, u1, lo / 4, u1, tb / 4, u0, ta / 4]; s > 0 ? g.quad(...q, col, uv) : g.quad(q[1], q[0], q[3], q[2], col, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]) }
    g.quad([ax + nx, ta, az + nz], [bx + nx, tb, bz + nz], [bx - nx, tb, bz - nz], [ax - nx, ta, az - nz], col.map((c) => c * 1.15), [u0, 0, u1, 0, u1, 0.08, u0, 0.08], [0, 1, 0])
  }
  G.mesh(stone, scene); const fen = canvas(64, 64, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 5; for (let i = 0; i <= 64; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.moveTo(0, i); c.lineTo(64, i); c.stroke() } }); fen.wrapS = fen.wrapT = T.RepeatWrapping; fen.repeat.set(5, 5)
  F.mesh(new T.MeshStandardMaterial({ map: fen, vertexColors: true, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.6 }), scene); H.mesh(new T.MeshLambertMaterial({ map: tex.floor, vertexColors: true, side: T.DoubleSide }), scene)
}
// Edificios reales: planta OSM, altura LiDAR y color de tejado de la ortofoto
export function buildBuildings(scene, list, terrain, obs, road) {
  const r = rng(12), wall = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.6 }), roofM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: T.DoubleSide, envMapIntensity: 0.4 })
  wall.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec2 fc;varying vec2 vF;varying vec2 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=uv;vF=fc;')
    s.fragmentShader = 'varying vec2 vF;varying vec2 vM;float gl=0.;float h1(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}\n' + s.fragmentShader.replace('#include <map_fragment>', `{float bays=max(1.,floor(vF.x/3.1));float bx=vM.x/vF.x*bays;vec2 q=vec2(fract(bx)*vF.x/bays,mod(vM.y,3.05));vec2 id=vec2(floor(bx),floor(vM.y/3.05));float bw=vF.x/bays;float sd=h1(id+vF);
float aw=fwidth(vM.x)+.01;float inW=0.,fr=0.;if(vF.x>2.4&&vM.y<vF.y-.6&&vM.y>0.){vec2 c=vec2(bw*.5,sd>.72?1.15:1.5),hs=vec2(sd>.72?.75:.58,sd>.72?1.1:.68);vec2 d=abs(q-c)-hs;float m=max(d.x,d.y);inW=1.-smoothstep(-aw,aw,m+.07);fr=1.-smoothstep(-aw,aw,m-.05);}
diffuseColor.rgb*=.86+.14*smoothstep(0.,1.6,vM.y)+.06*sin(vM.x*3.)*sin(vM.y*2.3);float sh=step(.55,h1(id*3.1+vF));float ln=step(.5,fract(q.y*9.));vec3 win=sh>.5?vec3(.05,.065,.08):mix(vec3(.55,.52,.46),vec3(.38,.36,.32),ln);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.58,.54),fr);diffuseColor.rgb=mix(diffuseColor.rgb,win,inW);gl=inW*sh;if(q.y>2.9)diffuseColor.rgb*=.9;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.12,gl);')
  }
  const cells = new Map(), pal = [0xe9dcc3, 0xe0c9a0, 0xf0ebe0, 0xd3a878, 0xc98a63, 0xddd3c4, 0xb9815a, 0xece2cf], o = {}
  for (const [, h, col, c] of list) {
    const n = c.length / 2; let mx = 0, mz = 0, area = 0, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { mx += c[i * 2] / n; mz += c[i * 2 + 1] / n; const j = (i + 1) % n; area += (c[i * 2] * c[j * 2 + 1] - c[j * 2] * c[i * 2 + 1]) / 2; const y = terrain.height(c[i * 2], c[i * 2 + 1]); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    const id = Math.floor(mx / 300) + ',' + Math.floor(mz / 300); if (!cells.has(id)) cells.set(id, { w: new Geo(), f: [], r: new Geo() }); const G = cells.get(id), base = y0 - 0.6, top = Math.max(y0 + h * (h < 11 ? 0.82 : 1), y1 + 2.3), pc = hex(pal[Math.floor(r() * pal.length)]), v = 0.72 + r() * 0.22; const wc = pc.map((x) => x * v)
    road.project(mx, mz, o); const close = o.d < 60
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = c[i * 2], az = c[i * 2 + 1], bx = c[j * 2], bz = c[j * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const yb = base - y1 - 0.1 + 0; G.w.quad([bx, base, bz], [ax, base, az], [ax, top, az], [bx, top, bz], wc, [0, yb, l, yb, l, top - y1 - 0.1, 0, top - y1 - 0.1]); for (let k = 0; k < 4; k++) G.f.push(l, top - y1); if (close) obs.seg(ax, az, bx, bz, base, top, { mu: 0.55, kind: 'wall', soft: 2 }) }
    const rgb = [(col >> 16) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255].map((x) => Math.pow(x, 2.2)), red = rgb[0] / (rgb[2] + 0.02) > 1.75, rc = red ? [rgb[0] * 1.05, rgb[1] * 0.86, rgb[2] * 0.72] : rgb.map((x) => x * 0.95)
    // tejado: a cuatro aguas en casas, plano con peto en bloques
    let conv = true; for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2, d = ((i + 2) % n) * 2; if ((c[b] - c[a]) * (c[d + 1] - c[b + 1]) - (c[b + 1] - c[a + 1]) * (c[d] - c[b]) < -0.4) conv = false }
    if ((red || h < 10) && conv && Math.abs(area) < 420) { const rise = Math.min(2.6, 0.2 * Math.sqrt(Math.abs(area))); for (let i = 0; i < n; i++) { const j = (i + 1) % n, e = 1.07, P = (k) => [mx + (c[k * 2] - mx) * e, top - 0.12, mz + (c[k * 2 + 1] - mz) * e], a = P(i), b = P(j), t = [mx, top + rise, mz]; const u = [t[0] - a[0], t[1] - a[1], t[2] - a[2]], w = [b[0] - a[0], 0, b[2] - a[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], q = Math.hypot(...N) * (N[1] < 0 ? -1 : 1) || 1; G.r.quad(b, a, t, t, rc, undefined, N.map((x) => x / q)) } }
    else { const sh = T.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new T.Vector2(c[i * 2], c[i * 2 + 1])), []), k = G.r.p.length / 3; for (let i = 0; i < n; i++) { G.r.p.push(c[i * 2], top - 0.3, c[i * 2 + 1]); G.r.n.push(0, 1, 0); G.r.c.push(...rc); G.r.uv.push(0, 0) } for (const f of sh) G.r.i.push(k + f[0], k + f[2], k + f[1]) }
  }
  for (const G of cells.values()) { const m = G.w.mesh(wall, scene); m.geometry.setAttribute('fc', new T.Float32BufferAttribute(G.f, 2)); G.r.mesh(roofM, scene) }
}
function signTex(w, h, draw) { return new T.MeshStandardMaterial({ map: canvas(w, h, draw), roughness: 0.45, metalness: 0.1, side: T.DoubleSide }) }
export function buildObjects(scene, W, road, terrain, obs) {
  const G = new Geo(), o = {}, metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 }), signs = [], up = (s, side, d) => { road.at(s, 0, o); const hw = o.hw; road.at(s, side * (hw + d), o); o.y = terrain.height(o.x, o.z); return o }
  const plate = (mat, x, y, z, yaw, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = true; scene.add(m); return m }
  const pole = (x, y, z, h, r = 0.06, col = POST, brk = 0.06) => { G.box(M4(x, y + h / 2, z), r, h, r, col); return obs.circle(x, z, r, y + h, { brk: 0, kind: 'pole', soft: brk > 0.1 ? 1 : 0.35 }) }
  const face = (p, dir) => Math.atan2(-p.tx * dir, -p.tz * dir) // mira al que llega circulando en dirección dir
  const km = {}, lamps = []
  for (const [k, x, z, s, side, val] of W.objects) {
    const p = { ...road.at(s, 0, {}) }, hw = p.hw
    if (k === 'lamp') { const q = up(s, side, 1.5), X = Math.abs((x - p.x) * -p.tz + (z - p.z) * p.tx) < hw + 1 ? q.x : x, Zz = X === x ? z : q.z, y = terrain.height(X, Zz); pole(X, y, Zz, 8.2, 0.13, POST, 1); const dx = p.x - X, dz = p.z - Zz, l = Math.hypot(dx, dz); G.box(M4(X + (dx / l) * 0.8, y + 8.2, Zz + (dz / l) * 0.8, Math.atan2(dx, dz)), 0.1, 0.09, 1.7, POST); G.box(M4(X + (dx / l) * 1.7, y + 8.17, Zz + (dz / l) * 1.7, Math.atan2(dx, dz)), 0.26, 0.1, 0.62, [0.75, 0.74, 0.7]); lamps.push(V(X + (dx / l) * 1.7, y + 8.1, Zz + (dz / l) * 1.7)) }
    if (k === 'km') { const id = val + side; if (km[id]) continue; km[id] = 1; const q = up(s, side, 1.25), m = signTex(256, 320, (c) => { c.fillStyle = '#f3b81c'; c.fillRect(0, 0, 256, 320); c.strokeStyle = '#111'; c.lineWidth = 8; c.strokeRect(10, 10, 236, 300); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 52px Arial'; c.fillText('BP-1417', 128, 80); c.font = '40px Arial'; c.fillText('km', 128, 134); c.font = 'bold 150px Arial'; c.fillText(val, 128, 272) }); pole(q.x, q.y, q.z, 1.7); plate(m, q.x, q.y + 1.5, q.z, face(q, side), 0.6, 0.75) }
    if (k === 'max') { const q = up(s, side, 1.2), m = signTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#c8141c'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 98, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 118px Arial'; c.textAlign = 'center'; c.fillText(val, 128, 170) }); m.alphaTest = 0.5; pole(q.x, q.y, q.z, 2.7); plate(m, q.x, q.y + 2.45, q.z, face(q, side), 0.66, 0.66) }
    if (k === 'bus') { const q = up(s, side, 1.7), yaw = Math.atan2(p.tx, p.tz), m = signTex(256, 384, (c) => { c.fillStyle = '#d0021b'; c.fillRect(0, 0, 256, 110); c.fillStyle = '#fff'; c.fillRect(0, 110, 256, 274); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 76px Arial'; c.fillText('BUS', 128, 82); c.fillStyle = '#222'; c.font = 'bold 27px Arial'; const w = val.split(' '); let l = '', y = 160; for (const t of w) { if ((l + t).length > 15) { c.fillText(l, 128, y); y += 34; l = '' } l += t + ' ' } c.fillText(l, 128, y) }); pole(q.x, q.y, q.z, 2.6); plate(m, q.x, q.y + 2.1, q.z, face(q, side), 0.5, 0.75); void yaw }
    if (k === 'light') { const q = up(s, side, 0.9); pole(q.x, q.y, q.z, 3.2, 0.1, [0.12, 0.16, 0.12], 1); G.box(M4(q.x, q.y + 2.9, q.z, face(q, side)), 0.32, 0.95, 0.24, [0.05, 0.05, 0.05]) }
    if (k === 'bin') { const y = terrain.height(x, z); const a = Math.atan2(p.tx, p.tz), C = Math.cos(a), S = Math.sin(a), col = [[0.06, 0.2, 0.09], [0.52, 0.4, 0.05], [0.05, 0.12, 0.33]][Math.abs(x | 0) % 3], dk = col.map((v) => v * 0.55), rub = [0.03, 0.03, 0.032], b = (u, h, w, sx, sy, sz, c, rx = 0, rz = 0) => G.box(M4(x + u * C + w * S, y + h, z - u * S + w * C, a, rx, rz), sx, sy, sz, c)
      // contenedor de recogida: cuba sobre patas, nervios, tapa a dos aguas y bocas
      b(0, 0.72, 0, 1.08, 1.14, 1.62, col); b(0, 0.2, 0, 0.94, 0.12, 1.46, dk); for (const u of [-1, 1]) { for (const w of [-0.62, 0.62]) b(u * 0.4, 0.07, w, 0.12, 0.16, 0.12, rub); for (const w of [-0.78, -0.4, 0, 0.4, 0.78]) b(u * 0.55, 0.7, w, 0.05, 1.08, 0.06, dk); b(u * 0.29, 1.4, 0, 0.66, 0.06, 1.74, dk, 0, u * -0.32); b(u * 0.5, 1.13, 0, 0.12, 0.2, 0.62, rub); b(u * 0.565, 0.78, 0.2, 0.012, 0.3, 0.3, [0.7, 0.7, 0.68]) } b(0, 1.32, 0, 0.9, 0.16, 1.6, col); b(0, 1.54, 0, 0.1, 0.08, 0.5, rub); obs.circle(x, z, 0.8, y + 1.5, { kind: 'pole', soft: 0.5 }) }
    if (k === 'pylon') { const y = terrain.height(x, z); for (let a = 0; a < 4; a++) { const sx = a & 1 ? 1 : -1, sz = a & 2 ? 1 : -1; for (let j = 0; j < 14; j++) { const t = j / 14, w = 2.6 * (1 - t) + 0.45; G.box(M4(x + sx * w, y + 1.4 + j * 2.7, z + sz * w, 0, sz * -0.055, sx * 0.055), 0.16, 2.9, 0.16, STEEL); G.box(M4(x + (a < 2 ? 0 : 0), y + j * 2.7, z + sz * w, 0, 0, (j % 2 ? 1 : -1) * 0.8), 0.07, w * 2.4, 0.07, STEEL) } } for (const h of [26, 31, 36]) G.box(M4(x, y + h, z, 0.6), 9, 0.3, 0.3, STEEL); obs.circle(x, z, 3, y + 30, { kind: 'pole' }) }
    if (k === 'cross') { const g = new Geo(), n = Math.floor(hw * 2); for (let i = 0; i < n; i++) { const u = -hw + 0.5 + i; if (i % 2) continue; const c = [-1.6, 1.6].flatMap((e) => [u, u + 0.6].map((v) => { const q = road.at(s + e, v, {}); return [q.x, q.y + 0.012, q.z] })); g.quad(c[0], c[1], c[3], c[2], [0.72, 0.71, 0.67], undefined, [0, 1, 0]) } const m = g.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide }), scene); m.castShadow = false }
  }
  // paneles direccionales en curvas cerradas y aviso previo
  const chev = signTex(256, 256, (c) => { c.fillStyle = '#1d3f9b'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#fff'; c.lineWidth = 46; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(82, 20); c.lineTo(178, 128); c.lineTo(82, 236); c.stroke() }), warn = (left) => signTex(256, 230, (c) => { c.clearRect(0, 0, 256, 230); c.fillStyle = '#c8141c'; c.beginPath(); c.moveTo(128, 2); c.lineTo(254, 226); c.lineTo(2, 226); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(128, 48); c.lineTo(214, 202); c.lineTo(42, 202); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 17; c.save(); if (left) { c.translate(256, 0); c.scale(-1, 1) } c.beginPath(); c.moveTo(112, 192); c.bezierCurveTo(108, 140, 118, 128, 150, 108); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.moveTo(166, 92); c.lineTo(160, 124); c.lineTo(138, 104); c.fill(); c.restore() })
  const wL = warn(true), wR = warn(false); wL.alphaTest = wR.alphaTest = 0.5
  let i = 20; while (i < road.n - 20) {
    if (Math.abs(road.curv[i]) < 1 / 46) { i++; continue } const a = i, sg = Math.sign(road.curv[i]); while (i < road.n - 20 && road.curv[i] * sg > 1 / 60) i++
    const out = -sg; for (let k = a - 3; k <= i + 3; k += 4) { if (k < 0 || k >= road.n || road.ringAt(road.x[k], road.z[k], 18) || road.flags[k] & (out < 0 ? 4 : 8)) continue; const q = up(k * 2, out, 1.3); for (const dir of [1, -1]) { const m = plate(chev, q.x + q.tx * dir * -0.03, q.y + 1.15, q.z + q.tz * dir * -0.03, face(q, dir), 0.62, 0.62); if (sg * dir < 0) m.rotation.z = Math.PI; m.updateMatrix() } G.box(M4(q.x, q.y + 0.45, q.z), 0.07, 1.4, 0.05, POST) }
    if (i - a > 9) for (const [k, dir] of [[a - 45, 1], [i + 45, -1]]) if (k > 5 && k < road.n - 5 && !(road.flags[k] & (dir > 0 ? 8 : 4)) && Math.abs(road.curv[k]) < 0.012) { const q = up(k * 2, dir, 1.3); pole(q.x, q.y, q.z, 2.5); plate(sg * dir > 0 ? wR : wL, q.x, q.y + 2.25, q.z, face(q, dir), 0.8, 0.72) }
    i += 4
  }
  G.mesh(metal, scene); return { lamps }
}
export function buildLandmarks(scene, terrain) {
  // Temple del Sagrat Cor (Tibidabo) y Torre de Collserola, en sus coordenadas
  const st = [0.62, 0.55, 0.45], pale = [0.72, 0.68, 0.6], G = new Geo(), LL = (lat, lon) => [(lon - 2.14) * 83563, (41.42 - lat) * 111063], [x, z] = LL(41.42185, 2.11893), y = terrain.raw(x, z)
  const B = (dx, dy, dz, w, h, d, c = pale) => G.box(M4(x + dx, y + dy + h / 2, z + dz, 0.55), w, h, d, c)
  B(0, 0, 0, 34, 14, 34, st); B(0, 14, 0, 26, 16, 26); B(0, 30, 0, 13, 13, 13); B(0, 43, 0, 6, 10, 6); B(0, 53, 0, 1.6, 7, 1.6, [0.5, 0.42, 0.28]); B(0, 57.5, 0, 6, 0.9, 0.9, [0.5, 0.42, 0.28])
  for (const [a, b] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) { const c = Math.cos(0.55), s = Math.sin(0.55), X = a * c + b * s, Z = -a * s + b * c; B(X, 14, Z, 4.6, 24, 4.6); B(X, 38, Z, 2.6, 7, 2.6); B(X, 45, Z, 0.9, 4, 0.9) }
  const [tx, tz] = LL(41.41737, 2.11432), ty = terrain.raw(tx, tz), m = new T.MeshStandardMaterial({ color: 0xc9cdd0, metalness: 0.4, roughness: 0.4 }), cyl = (r0, r1, h, yy, seg = 16) => { const c = new T.Mesh(new T.CylinderGeometry(r1, r0, h, seg), m); c.position.set(tx, ty + yy + h / 2, tz); scene.add(c) }
  cyl(2.25, 2.25, 205, 0); cyl(1.3, 0.8, 45, 205); cyl(0.5, 0.25, 38, 250); for (let i = 0; i < 13; i++) cyl(9.5 - (i === 12 ? 3 : 0), 9.5 - (i === 12 ? 3 : 0), 1.1, 84 + i * 5.2, 3); cyl(8.2, 8.2, 62, 86, 3)
  const w = new T.MeshBasicMaterial({ color: 0x99a0a5 }); for (let k = 0; k < 3; k++) for (const [h, d] of [[82, 95], [152, 120]]) { const a = k * 2.094 + 0.5, A = V(tx + Math.cos(a) * 7, ty + h, tz + Math.sin(a) * 7), bx = tx + Math.cos(a) * d, bz = tz + Math.sin(a) * d, E = V(bx, terrain.raw(bx, bz), bz), c = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, A.distanceTo(E), 5), w); c.position.copy(A).lerp(E, 0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), E.sub(A).normalize()); scene.add(c) }
  G.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), scene)
  // noria del parque
  const [nx, nz] = LL(41.42285, 2.11995), ny = terrain.raw(nx, nz), ring = new T.Mesh(new T.TorusGeometry(10, 0.3, 6, 40), new T.MeshStandardMaterial({ color: 0xd64a3a })); ring.position.set(nx, ny + 13, nz); scene.add(ring); for (let i = 0; i < 6; i++) { const s = new T.Mesh(new T.BoxGeometry(20, 0.22, 0.22), ring.material); s.position.copy(ring.position); s.rotation.z = (i * Math.PI) / 6; scene.add(s) }
}

export function arch(road, s, title, col) {
  const p = road.at(s, 0, {}), hw = p.hw + 1.1, mt = new T.MeshStandardMaterial({ map: canvas(1024, 128, (c) => { c.fillStyle = col; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#fff'; c.font = 'italic 900 88px Arial'; c.textAlign = 'center'; c.fillText(title, 512, 95, 980) }), roughness: 0.7 }), g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(-p.tx, -p.tz)
  const side = new T.MeshStandardMaterial({ color: col, roughness: 0.7 }), b = new T.Mesh(new T.BoxGeometry(hw * 2 + 0.7, 1.05, 0.7), [side, side, side, side, mt, mt]); b.position.y = 5.4; g.add(b)
  for (const e of [-1, 1]) { const q = new T.Mesh(new T.BoxGeometry(0.7, 5.6, 0.7), side); q.position.set(e * hw, 2.3, 0); g.add(q) } g.traverse((m) => { m.castShadow = true; m.receiveShadow = true }); g.userData.pts = [-1, 1].map((e) => { const w = road.at(s, e * hw, {}); return [w.x, w.z, p.y] }); return g
}
