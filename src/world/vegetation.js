import * as T from '../../lib/three.module.js'
import { X0, Z0 } from './road.js'
import { rng, canvas, V } from './util.js'
const VAR = 3, KIND = 4, CELL = 32, R0 = 66, R1 = 48, FAR = 1750
// Lejos no hay mapa de sombras: el borde se funde con la sombra media de cada material en vez de cortarse
{ const k = 'shadowmap_pars_fragment', a = 'return mix( 1.0, shadow, shadowIntensity );', c = T.ShaderChunk[k]; if (c.includes(a)) T.ShaderChunk[k] = c.replace(a, `#ifndef FAR_SH
#define FAR_SH 1.0
#endif
vec2 ed=abs(shadowCoord.xy-.5)*2.;shadow=mix(FAR_SH,shadow,1.-smoothstep(.82,.98,max(ed.x,ed.y)));return mix(1.0,shadow,shadowIntensity);`) }
const lodC = { value: V() }, IGN = 'float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));'
// Fundido por tramado entre el árbol de cerca y su versión lejana; las hojas pegadas a la cámara también se desvanecen
const fade = (s) => { s.uniforms.lodC = lodC; s.vertexShader = 'uniform vec3 lodC;varying float vFd;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vFd=1.-smoothstep(${R1}.,${R0 - 2}.,distance(instanceMatrix[3].xz,lodC.xz));
#else
vFd=1.;
#endif`); s.fragmentShader = 'varying float vFd;\n' + s.fragmentShader.replace('#include <map_fragment>', `${IGN}float cz=1./gl_FragCoord.w;if(ign>=vFd*(cz==1.?1.:smoothstep(1.,3.4,cz)))discard;\n#include <map_fragment>`) }
function leafTex(kind) {
  return canvas(512, 512, (c) => {
    const r = rng(kind * 77 + 5); c.lineCap = 'round'
    if (kind === 0) for (let k = 0; k < 30; k++) { // acículas de pino carrasco
      const a = r() * 7, d = Math.sqrt(r()) * 200, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, g = 95 + r() * 90
      for (let j = 0; j < 44; j++) { const b = r() * 6.3, l = 24 + r() * 34, s = g * (0.65 + r() * 0.5); c.strokeStyle = `rgb(${s * 0.98},${s * 1.02},${s * 0.72})`; c.lineWidth = 1.4 + r() * 1.7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(b) * l * 0.6, y + Math.sin(b) * l * 0.6 - 5, x + Math.cos(b + 0.2) * l, y + Math.sin(b + 0.2) * l - 10); c.stroke() }
    } else { const n = kind === 1 ? 400 : kind === 2 ? 330 : 270, L = kind === 3 ? 21 : kind === 1 ? 15 : 13
      for (let k = 0; k < 40; k++) { const a = r() * 7, d = 120 + r() * 110; c.strokeStyle = '#4d4433'; c.lineWidth = 2; c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); c.stroke() }
      for (let k = 0; k < n; k++) { const a = r() * 6.3, q = Math.floor(r() * 9), d = Math.pow(r(), 0.7) * 95, x = 256 + Math.cos(q * 2.4) * (40 + q * 14) + Math.cos(a) * d, y = 256 + Math.sin(q * 2.4) * (40 + q * 14) + Math.sin(a) * d, s = 80 + r() * 105 + (r() < 0.12 ? 45 : 0), l = L * (0.7 + r() * 0.7); c.save(); c.translate(x, y); c.rotate(r() * 6.3); c.fillStyle = `rgb(${s * (kind === 3 ? 0.97 : 0.95)},${s},${s * (kind === 3 ? 0.62 : 0.76)})`; c.beginPath(); c.ellipse(0, 0, l, l * 0.46, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,35,15,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); c.restore() } }
  })
}
const TALL = [12, 8, 2.6, 9], WIDE = [0.66, 0.92, 1.35, 0.62], SPREAD = [0.34, 0.5, 0.82, 0.35] // SPREAD: radio de la copa a la altura del coche, por metro de altura
function make(kind, seed) {
  const r = rng(seed), H = TALL[kind], leaf = { p: [], n: [], c: [], uv: [], i: [] }, wood = { p: [], n: [], c: [], uv: [], i: [] }
  const tube = (pts, r0, r1, seg = 6) => { const b = wood.p.length / 3, n = pts.length; for (let k = 0; k < n; k++) { const q = pts[k], t = pts[Math.min(n - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).normalize(), a = V(1, 0, 0).cross(t).normalize(), e = t.clone().cross(a), R = r0 + ((r1 - r0) * k) / (n - 1); for (let j = 0; j <= seg; j++) { const u = (j / seg) * 6.2832, nx = a.clone().multiplyScalar(Math.cos(u)).addScaledVector(e, Math.sin(u)); wood.p.push(q.x + nx.x * R, q.y + nx.y * R, q.z + nx.z * R); wood.n.push(nx.x, nx.y, nx.z); const s = 0.75 + r() * 0.4; wood.c.push(s, s, s); wood.uv.push((j / seg) * 2, q.y * 0.6); if (k && j) { const v = b + k * (seg + 1) + j; wood.i.push(v - seg - 2, v - 1, v, v - seg - 2, v, v - seg - 1) } } } }
  const card = (x, y, z, size, cx, cy, cz, rad, up) => { // tarjetas de follaje con normal esférica
    const q = new T.Quaternion().setFromEuler(new T.Euler((r() - 0.5) * (up ? 1.1 : 2.6), r() * 6.3, (r() - 0.5) * 1.2)), b = leaf.p.length / 3, d = Math.hypot(x - cx, (y - cy) * 1.2, z - cz) / rad, sh = Math.min(1.05, 0.5 + 0.42 * d * d + 0.28 * Math.max(0, (y - cy) / rad + 0.35)) * (0.86 + r() * 0.28)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = V(u * size, v * size, 0).applyQuaternion(q); leaf.p.push(x + o.x, y + o.y, z + o.z); const n = V(x + o.x * 0.7 - cx, (y + o.y * 0.7 - cy) * 0.9 + rad * 0.45, z + o.z * 0.7 - cz).normalize(); leaf.n.push(n.x, n.y, n.z); leaf.c.push(sh, sh, sh); leaf.uv.push((u + 1) / 2, (v + 1) / 2) }
    leaf.i.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  if (kind === 0) {
    const lean = V((r() - 0.5) * 2, 0, (r() - 0.5) * 2), pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(V(lean.x * t * t + Math.sin(t * 4 + seed) * 0.16, H * 0.86 * t - 0.3, lean.z * t * t + Math.cos(t * 3 + seed) * 0.16)) } tube(pts, 0.24, 0.07, 7)
    const n = 11 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const t = 0.44 + 0.56 * (k / (n - 1)), a = k * 2.4 + r(), base = pts[Math.min(6, Math.round(t * 5.6))], reach = (k === n - 1 ? 0.2 : (1 - 0.55 * (t - 0.44) / 0.56) * (1.7 + r() * 1.5)), c = V(base.x + Math.cos(a) * reach, H * (0.5 + 0.47 * ((t - 0.44) / 0.56)) + r() * 0.5, base.z + Math.sin(a) * reach), R = 0.95 + r() * 0.65
      tube([base.clone(), base.clone().lerp(c, 0.55).add(V(0, -0.15, 0)), c], 0.07, 0.025, 4); for (let j = 0; j < 34; j++) { const b = r() * 6.3, e = Math.acos(1 - 1.7 * r()), q = R * (0.45 + 0.55 * Math.sqrt(r())); card(c.x + Math.sin(e) * Math.cos(b) * q * 1.25, c.y + Math.cos(e) * q * 0.62, c.z + Math.sin(e) * Math.sin(b) * q * 1.25, 0.4 + r() * 0.25, c.x, c.y - 0.2, c.z, R, false) } }
  } else {
    const W = (H * WIDE[kind]) / 2, y0 = H * [0, 0.16, 0.0, 0.2][kind], cy = (H + y0) / 2, ry = (H - y0) / 2, n = [0, 560, 170, 440][kind], lobes = []
    if (kind !== 2) { const s = kind === 1 ? 3 : 1; for (let k = 0; k < s; k++) { const a = k * 2.1 + seed, o = (k ? 0.18 : 0); tube([V(Math.cos(a) * o, -0.3, Math.sin(a) * o), V(Math.cos(a) * (o + 0.25), H * 0.25, Math.sin(a) * (o + 0.25)), V(Math.cos(a) * W * 0.45, H * 0.62, Math.sin(a) * W * 0.45)], 0.17, 0.05, 6) } }
    for (let k = 0; k < 9; k++) { const a = k * 2.4 + r(), t = r(); lobes.push([Math.cos(a) * W * (0.3 + 0.42 * r()), cy + ry * (t * 1.2 - 0.55), Math.sin(a) * W * (0.3 + 0.42 * r()), W * (0.4 + 0.25 * r())]) } lobes.push([0, cy + ry * 0.5, 0, W * 0.6])
    for (let j = 0; j < n; j++) { const l = lobes[j % lobes.length], b = r() * 6.3, e = Math.acos(1 - 1.8 * r()), q = l[3] * (0.62 + 0.38 * Math.sqrt(r())); card(l[0] + Math.sin(e) * Math.cos(b) * q, Math.max(kind === 2 ? 0.25 : y0 * 0.8, l[1] + Math.cos(e) * q * 0.85), l[2] + Math.sin(e) * Math.sin(b) * q, [0, 0.5, 0.34, 0.5][kind] * (0.75 + r() * 0.5), 0, cy - ry * 0.25, 0, W * 1.05, false) }
  }
  const p = [...wood.p, ...leaf.p].map((v) => v / H), b = wood.p.length / 3, g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); for (const [k, s] of [['n', 3], ['c', 3], ['uv', 2]]) g.setAttribute({ n: 'normal', c: 'color', uv: 'uv' }[k], new T.Float32BufferAttribute([...wood[k], ...leaf[k]], s))
  g.setIndex([...wood.i, ...leaf.i.map((v) => v + b)]); g.addGroup(0, wood.i.length, 0); g.addGroup(wood.i.length, leaf.i.length, 1); return g
}
const wind = { value: 0 }
function leafMat(map, o = {}, tuft) {
  const m = new T.MeshLambertMaterial({ map, alphaTest: 0.42, alphaToCoverage: true, side: T.DoubleSide, vertexColors: true, ...o })
  m.defines = { ...m.defines, FAR_SH: '0.55' }; m.customProgramCacheKey = () => 'leaf' + !!tuft
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind; if (!tuft) fade(s); else { s.uniforms.lodC = lodC; s.vertexShader = 'uniform vec3 lodC;\n' + s.vertexShader }
    s.vertexShader = 'uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;transformed.xz+=vec2(sin(wind*1.7+ph+position.y*7.),cos(wind*1.3+ph))*.0065*position.y*position.y;transformed+=vec3(sin(wind*5.+position.x*60.+ph),0.,cos(wind*4.3+position.z*55.))*.0012;${tuft ? 'transformed*=1.-smoothstep(96.,142.,distance(instanceMatrix[3].xz,lodC.xz));' : ''}
#endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb/=max(.25,texture2D(map,vMapUv).a);')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a*=1.+.35*max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*512.));\n#include <alphatest_fragment>')
  }
  return m
}
export class Vegetation {
  constructor(buf, terrain, scene, renderer, grassTex, fits) {
    this.scene = scene; const n = (this.n = buf.byteLength / 10), dv = new DataView(buf); this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n); this.k = new Uint8Array(n); this.col = new Float32Array(n * 3); this.rot = new Float32Array(n); this.d = new Float32Array(n); this.cells = new Map(); this.big = new Map(); const near = {}, alt = {}, st = {}; const r = rng(3), c = new T.Color(), hsl = {}
    for (let i = 0, o = 0; i < n; i++, o += 10) {
      let x = X0 + dv.getUint16(o, true) / 10, z = Z0 + dv.getUint16(o + 2, true) / 10, h, d; const k = dv.getUint8(o + 5); h = (dv.getUint8(o + 4) / 8) * (k === 2 ? 0.9 : 1.04)
      // junto a la carretera la copa no invade la calzada a la altura del coche: el árbol se aparta lo que haga falta, y se recorta si no cabe. Un pino alto sí cubre el carril por encima, salvo si nace por debajo de la calzada
      terrain.road.project(x, z, near); d = near.d
      if (d < 90 && fits) { const q = terrain.road.side(x, z, st); if (q.in > -0.5) { const g = q.in + 0.7, X = x + q.nx * g, Z = z + q.nz * g; if (fits(x, z, X, Z) && terrain.road.project(X, Z, alt).d > terrain.road.lerp(terrain.road.w, alt.i, alt.f) / 2 + 1) { x = X; z = Z; terrain.road.project(x, z, near); d = near.d } else if (q.in > 0.1) h = 0 } }
      if (d < 14 && fits) {
        const lim = terrain.road.lerp(terrain.road.w, near.i, near.f) / 2 + 0.1, R = SPREAD[k], low = terrain.raw(x, z) < terrain.road.lerp(terrain.road.y, near.i, near.f) - 0.6, pine = k === 0 && h > 6.2 && !low, want = pine ? Math.max(lim + 1, 4.6) : lim + R * h
        if (d < want) { const g = Math.min(2.8, want - d), s = near.u < 0 ? -1 : 1, X = x - near.tz * s * g, Z = z + near.tx * s * g; if (fits(x, z, X, Z) && terrain.road.project(X, Z, alt).d > d + g - 0.4) { x = X; z = Z; d = alt.d } }
        if (k === 0) h = Math.min(h, Math.max(1.6, (d - 2.3) / 0.36)); if (k || h < 6.2 || low) h = Math.min(h, Math.max(k === 2 ? 0.8 : 1.5, (d - lim) / R))
      } else if (d < 12) h = Math.min(h, Math.max(1.6, (d - 2.3) / [0.36, 0.44, 0.6, 0.36][k]))
      this.x[i] = x; this.z[i] = z; this.h[i] = h; this.d[i] = d
      this.y[i] = terrain.road.ringAt(x,z) ? terrain.height(x,z)+0.23 : terrain.raw(x, z)-0.05; this.k[i] = k * VAR + Math.floor(r() * VAR); this.rot[i] = r() * 6.28
      // el tono sale de la ortofoto, contenido al rango de la especie
      c.setRGB(dv.getUint8(o + 6) / 255, dv.getUint8(o + 7) / 255, dv.getUint8(o + 8) / 255, T.SRGBColorSpace).getHSL(hsl); const l = Math.max(0.05, Math.min(0.2, hsl.l)), t = 0.8 + 3.1 * l + r() * 0.22, w = (r() - 0.5) * 0.16
      const b = [[0.80, 0.85, 0.62], [0.56, 0.62, 0.46], [0.74, 0.73, 0.54], [0.86, 0.90, 0.54]][k]; this.col.set([b[0] * t * (1 + w), b[1] * t, b[2] * t * (1 - w)], i * 3)
      for (const [m, s] of [[this.cells, CELL], [this.big, 320]]) { const id = Math.floor(x / s) * 4096 + Math.floor(z / s); m.has(id) ? m.get(id).push(i) : m.set(id, [i]) }
    }
    const bark = canvas(128, 256, (c) => { const q = rng(9); c.fillStyle = '#6d5a48'; c.fillRect(0, 0, 128, 256); for (let i = 0; i < 900; i++) { const s = 40 + q() * 110; c.fillStyle = `rgba(${s * 1.1},${s * 0.9},${s * 0.74},.5)`; c.fillRect(q() * 128, q() * 256, 2 + q() * 6, 6 + q() * 26) } }); bark.wrapS = bark.wrapT = T.RepeatWrapping
    const wood = new T.MeshLambertMaterial({ map: bark, vertexColors: true }); wood.defines = { ...wood.defines, FAR_SH: '0.55' }; wood.customProgramCacheKey = () => 'wood'; wood.onBeforeCompile = fade; this.lod = []
    this.maps = [0, 1, 2, 3].map(leafTex)
    for (let k = 0; k < KIND; k++) { const lm = leafMat(this.maps[k]); for (let v = 0; v < VAR; v++) { const g = make(k, k * 31 + v * 7 + 1), m = new T.InstancedMesh(g, [wood, lm], 900); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(2700), 3); m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: this.maps[k], alphaTest: 0.42, side: T.DoubleSide }); scene.add(m); this.lod.push(m) } }
    this.impostors(renderer); this.grass(grassTex, terrain); this.last = V(1e9, 0, 0)
  }
  // poda lo que entra en el paso de estas vías (calles y paseos del campus, que no son la carretera principal)
  trim(ways) {
    for (const w of ways) for (let i = 0; i < w.n; i++) { const X = w.x[i], Z = w.z[i], lim = w.w[i] / 2 + 0.1; for (let a = Math.floor((X - 9) / CELL); a <= Math.floor((X + 9) / CELL); a++) for (let b = Math.floor((Z - 9) / CELL); b <= Math.floor((Z + 9) / CELL); b++) for (const q of this.cells.get(a * 4096 + b) || []) {
      const k = (this.k[q] / VAR) | 0, y = this.y[q] - w.y[i]; let d = Math.hypot(this.x[q] - X, this.z[q] - Z); if (d > 1 && d < lim + 0.3 && y < 2.5 && y > -2.5) { const g = (lim + 0.6 - d) / d; this.x[q] += (this.x[q] - X) * g; this.z[q] += (this.z[q] - Z) * g; d = lim + 0.6 } if (d < 9 && y < 2.5 && y + this.h[q] > 0.4 && !(k === 0 && this.h[q] > 6.2)) this.h[q] = Math.min(this.h[q], Math.max(k === 2 ? 0.4 : 1.5, (d - lim) / SPREAD[k]))
    } }
  }
  impostors(renderer) { // dos atlas por especie: color y normales, para que de lejos reciban la misma luz que de cerca
    const S = 256, mk = () => new T.WebGLRenderTarget(S * VAR, S * KIND, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 }), rt = mk(), rn = mk(), sc = new T.Scene(), cam = new T.OrthographicCamera(-0.5, 0.5, 1, 0, -5, 5), cl = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha(), auto = renderer.autoClear
    const bake = (map, leaf, n) => new T.ShaderMaterial({ side: leaf ? T.DoubleSide : T.FrontSide, uniforms: { m: { value: map } }, vertexShader: 'attribute vec3 color;varying vec2 u;varying vec3 N,C;void main(){u=uv;N=normal;C=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D m;varying vec2 u;varying vec3 N,C;void main(){vec4 t=texture2D(m,u);${leaf ? 'if(t.a<.42)discard;t.rgb/=max(.25,t.a);' : ''}gl_FragColor=vec4(${n ? 'normalize(N)*.5+.5' : 'sqrt(min(t.rgb*C,vec3(1.)))'},1.);}` })
    renderer.autoClear = false; renderer.setClearColor(0x000000, 0); for (const [q, n] of [[rt, 0], [rn, 1]]) { q.scissorTest = false; q.viewport.set(0, 0, S * VAR, S * KIND); renderer.setRenderTarget(q); renderer.clear(); this.lod.forEach((m, i) => { const k = (i / VAR) | 0, W = WIDE[k] / 2 + 0.06, o = new T.Mesh(m.geometry, [bake(m.material[0].map, 0, n), bake(this.maps[k], 1, n)]); cam.left = -W; cam.right = W; cam.top = 1.06; cam.bottom = -0.01; cam.updateProjectionMatrix(); sc.clear(); sc.add(o); q.viewport.set((i % VAR) * S, k * S, S, S); q.scissor.copy(q.viewport); q.scissorTest = true; renderer.setRenderTarget(q); renderer.render(sc, cam) }) }
    renderer.setRenderTarget(null); renderer.setClearColor(cl, ca); renderer.autoClear = auto
    const mat = new T.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.38, alphaToCoverage: true, side: T.DoubleSide }), dep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: rt.texture, alphaTest: 0.4, side: T.DoubleSide }); this.cam = lodC; this.sh = { value: new T.Vector4(0.57, 0.57, 0.72, 0.54) }; this.gain = { value: new T.Vector4(1, 1, 1, 1) }
    const vert = (s) => (s.uniforms.lodC = lodC, s.vertexShader = 'attribute vec4 iP;attribute vec4 iC;uniform vec3 lodC;varying float vFd;\n' + s.vertexShader.replace('#include <uv_vertex>', `float kd=floor(iC.w/3.),vr=iC.w-kd*3.;vec2 auv=(vec2(vr,kd)+vec2(.012)+position.xy*vec2(.976))/vec2(3.,4.);\n#include <uv_vertex>\nvMapUv=auv;vec3 toC=normalize(vec3(cameraPosition.x-iP.x,0.,cameraPosition.z-iP.z)),rt3=vec3(toC.z,0.,-toC.x);`)
      .replace('#include <begin_vertex>', `float wd=kd<.5?.78:kd<1.5?1.04:kd<2.5?1.47:.74,ld=distance(iP.xz,lodC.xz),gw=1.-smoothstep(${FAR - 550}.,${FAR}.,ld);vFd=smoothstep(${R1}.,${R0 - 2}.,ld);vec3 transformed=iP.xyz+(rt3*(position.x-.5)*wd+vec3(0.,position.y*1.07-.01,0.))*iP.w*gw;if(ld<${R1}.)transformed=vec3(0.,-9999.,0.);`))
    mat.onBeforeCompile = (s) => {
      vert(s); s.uniforms.nA = { value: rn.texture }; s.uniforms.shK = this.sh; s.uniforms.gnK = this.gain
      s.vertexShader = 'uniform vec4 shK,gnK;varying vec3 vCol,vR,vF;varying float vSh;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);vR=(viewMatrix*vec4(rt3,0.)).xyz;vF=(viewMatrix*vec4(toC,0.)).xyz;vSh=shK[int(kd+.5)];').replace('#include <color_vertex>', 'vCol=iC.rgb*gnK[int(kd+.5)];')
      s.fragmentShader = 'uniform sampler2D nA;varying vec3 vCol,vR,vF;varying float vSh,vFd;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec4 nq=texture2D(nA,vMapUv);vec3 nl=nq.rgb/max(nq.a,.05)*2.-1.;vec3 normal=normalize(vR*nl.x+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*nl.y+vF*nl.z);vec3 nonPerturbedNormal=normal;')
        .replace('#include <map_fragment>', `${IGN}if(ign<1.-vFd)discard;vec4 tq=texture2D(map,vMapUv);tq.rgb/=max(tq.a,.05);diffuseColor=vec4(tq.rgb*tq.rgb*vCol,tq.a);`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=vSh;')
    }
    dep.onBeforeCompile = (s) => vert(s); mat.customProgramCacheKey = () => 'imp'; dep.customProgramCacheKey = () => 'impd'
    const base = new T.PlaneGeometry(1, 1); base.translate(0.5, 0.5, 0); this.far = []
    for (const l of this.big.values()) { const g = new T.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.normal = base.attributes.normal; g.attributes.uv = base.attributes.uv; const P = new Float32Array(l.length * 4), C = new Float32Array(l.length * 4); let cx = 0, cy = 0, cz = 0; l.forEach((i, j) => { P.set([this.x[i], this.y[i], this.z[i], this.h[i]], j * 4); C.set([this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2], this.k[i]], j * 4); cx += this.x[i]; cy += this.y[i]; cz += this.z[i] }); g.setAttribute('iP', new T.InstancedBufferAttribute(P, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(C, 4)); g.instanceCount = l.length; const o = V(cx, cy, cz).divideScalar(l.length); g.boundingSphere = new T.Sphere(o, Math.max(...l.map((i) => Math.hypot(this.x[i] - o.x, this.y[i] - o.y, this.z[i] - o.z))) + 16); const m = new T.Mesh(g, mat); m.castShadow = true; m.customDepthMaterial = dep; m.matrixAutoUpdate = false; this.scene.add(m); this.far.push(m) }
  }
  grass(tex, terrain) {
    this.terrain = terrain; const g = new T.BufferGeometry(), p = [], n = [], uv = [], ix = []
    for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3, c = Math.cos(a) / 2, s = Math.sin(a) / 2, b = k * 4; p.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let j = 0; j < 4; j++) n.push(0, 1, 0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3) }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix)
    const cap = this.cap = terrain.road.branches ? 9000 : 3600; this.tuft = tex.map((t, i) => { const m = i ? new T.InstancedMesh(this.lod[2 * VAR + i].geometry, [this.tw ||= new T.MeshLambertMaterial({ map: this.lod[0].material[0].map, vertexColors: true }), this.tl ||= leafMat(this.maps[2], {}, 1)], cap) : new T.InstancedMesh(g, leafMat(t, { vertexColors: false, alphaTest: 0.3 }, 1), cap); m.castShadow = i > 0; m.customDepthMaterial = i ? this.lod[2 * VAR].customDepthMaterial : undefined; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.scene.add(m); return m }); this.gb = -99
  }
  tufts(s) {
    const b = Math.floor(s / 12); if (b === this.gb) return; this.gb = b; const R = this.terrain.road, M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), P = V(), S = V(), o = {}, cnt = [0, 0, 0]
    for (let k = b - 6; k < b + 13; k++) { if (k < 0 || k * 12 > R.L) continue; const r = rng(k * 991 + 17)
      for (let j = 0; j < (R.branches ? 560 : 150); j++) {
        const sd = r() < 0.5 ? -1 : 1, u = r(), t = r() < (R.branches ? 0.955 : 0.86) ? 0 : r() < 0.7 ? 1 : 2, a = r(), h0 = r(), rot = r(), sh = r(); R.at((k + a) * 12, 0, o); const lat = sd * (o.hw + (R.branches ? 2.4 + u ** 1.35 * 15 : (t ? 1.5 : 0.35) + u * u * 9)); R.at((k + a) * 12, lat, o); const fl = R.flags[o.i]; if (fl & (sd < 0 ? 4 : 8)) continue
        const x = o.x, z = o.z, y = this.terrain.height(x, z, 5); if (R.ringAt(x,z,2.2) || (R.side && R.busy(x, z)) || this.terrain.pr[5].d < o.hw + (R.branches ? 2.8 : 0.25) || (this.terrain.paved && [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([a, b]) => this.terrain.paved(x + a, z + b)))) continue; if (cnt[t] >= this.cap) continue
        const h = t ? 0.35 + h0 * 0.95 : (0.14 + h0 * h0 * 0.5) * (R.branches ? 1.15 : 1); P.set(x, y - 0.04, z); S.set(h * (t ? 1.05 : 1.5), h, h * (t ? 1.05 : 1.5)); q.setFromEuler(e.set(0, rot * 6.3, 0)); M.compose(P, q, S); const m = this.tuft[t]; m.setMatrixAt(cnt[t], M); const v = 0.8 + sh * 0.5; const dry = !t && R.branches ? 1.75 + rot * 0.5 : 1; m.instanceColor.setXYZ(cnt[t], v * (t ? 0.7 : 1.3) * dry, v * (t ? 0.7 : 1.12) * dry * (dry > 1 ? 0.95 : 1), v * (t ? 0.5 : 0.62) * dry); cnt[t]++
      } }
    this.tuft.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true })
  }
  update(p, t, s, f, all) { // f: hacia dónde mira la cámara; lo que queda detrás no se dibuja
    wind.value = t; if (s !== undefined) this.tufts(s); lodC.value.copy(p); const L = f ? Math.hypot(f.x, f.z) || 1 : 1, fx = f ? f.x / L : 0, fz = f ? f.z / L : 0
    if (Math.hypot(p.x - this.last.x, p.z - this.last.z) < 5 && fx * this.fx + fz * this.fz > 0.97 && !all === !this.all && !this.skip === !this.sk) return; const sk = this.sk = this.skip; this.last.copy(p); this.fx = fx; this.fz = fz; this.all = all; for (const m of this.far) { const b = m.geometry.boundingSphere; m.gap = b.center.distanceTo(p) - b.radius; m.visible = m.gap < FAR }; this.tuft?.forEach((m, i) => (m.visible = !i || !sk))
    const clear = sk ? Math.max(9.5, Math.hypot(p.x - sk[0], p.z - sk[2]) + 5.5) : 0; const cnt = this.lod.map(() => 0), R = R0 + 5, M = this.M ||= new T.Matrix4(), a = Math.floor((p.x - R) / CELL), b = Math.floor((p.x + R) / CELL), c = Math.floor((p.z - R) / CELL), d = Math.floor((p.z + R) / CELL)
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (const k of this.cells.get(i * 4096 + j) || []) { const dx = this.x[k] - p.x, dz = this.z[k] - p.z, D = Math.hypot(dx, dz); if (sk && Math.hypot(this.x[k] - sk[0], this.z[k] - sk[2]) < clear || D >= R || (!all && f && D > 26 && dx * fx + dz * fz < D * 0.34)) continue; const v = this.k[k], m = this.lod[v]; if (cnt[v] >= 900) continue; const h = this.h[k], cs = Math.cos(this.rot[k]) * h, sn = Math.sin(this.rot[k]) * h; M.set(cs, 0, sn, this.x[k], 0, h, 0, this.y[k], -sn, 0, cs, this.z[k], 0, 0, 0, 1); m.setMatrixAt(cnt[v], M); m.instanceColor.setXYZ(cnt[v]++, this.col[k * 3], this.col[k * 3 + 1], this.col[k * 3 + 2]) }
    this.lod.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[i] * 16); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true })
  }
}
