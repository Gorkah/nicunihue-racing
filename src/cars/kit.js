import * as T from '../../lib/three.module.js'
import { NX, NY, NZ } from '../phys/lattice.js'
import { V, canvas } from '../world/util.js'
export { V, canvas, T }
// ---------- Deformación en GPU: el entramado físico mueve cada vértice ----------
export class Deformer {
  constructor(spec) {
    const [w, h, l] = spec.dim; this.data = new Uint16Array(NX * NY * NZ * 4); this.tex = new T.Data3DTexture(this.data, NX, NY, NZ); Object.assign(this.tex, { format: T.RGBAFormat, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1, needsUpdate: true }); this.v = -1
    this.u = { dfT: { value: this.tex }, dfMin: { value: V(-w / 2, 0.16, -l / 2 + (spec.zoff ?? -0.045)) }, dfSize: { value: V(w, h - 0.16, l) }, dfOn: { value: 0 }, dirt: { value: 0 } }; this.mats = new Set()
  }
  update(lat) { if (lat.version === this.v) return; this.v = lat.version; const h = T.DataUtils.toHalfFloat; let m = 0; for (let i = 0; i < lat.d.length / 3; i++) { for (let k = 0; k < 3; k++) { const x = lat.d[i * 3 + k]; m = Math.max(m, Math.abs(x)); this.data[i * 4 + k] = h(x) } this.data[i * 4 + 3] = h(1) } this.u.dfOn.value = m > 0.002 ? 1 : 0; this.tex.needsUpdate = true }
  patch(m, extra) { // extra: {key, vars, color, rough, emissive} trozos GLSL con vP = posición en el coche
    if (this.mats.has(m)) return m; this.mats.add(m); const X = extra || {}, U = this.u
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, X.uniforms || {})
      s.vertexShader = `precision highp sampler3D;uniform sampler3D dfT;uniform vec3 dfMin,dfSize;uniform float dfOn;varying vec3 vP;varying vec3 vO;varying float vDf;
vec3 dfS(vec3 p){vec3 n=vec3(${NX}.,${NY}.,${NZ}.);vec3 t=clamp((p-dfMin)/dfSize,0.,1.);vec3 q=t*(n-1.);vec3 f=fract(q);q=floor(q)+f*f*(3.-2.*f)*.5+f*.5;return texture(dfT,(q+.5)/n).xyz;}
` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vO=objectNormal;vec3 dfD=vec3(0.);if(dfOn>.5){float e=.03;dfD=dfS(position);vec3 a=(dfS(position+vec3(e,0,0))-dfD)/e,b=(dfS(position+vec3(0,e,0))-dfD)/e,c=(dfS(position+vec3(0,0,e))-dfD)/e;a.x+=1.;b.y+=1.;c.z+=1.;objectNormal=normalize(objectNormal.x*cross(b,c)+objectNormal.y*cross(c,a)+objectNormal.z*cross(a,b));}vDf=length(dfD);`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;transformed+=dfD;')
      s.fragmentShader = `uniform float dfOn,dirt;varying vec3 vP;varying vec3 vO;varying float vDf;float kh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float kn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}
${X.vars || ''}
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat kR=-1.,kM=-1.;vec3 kE=vec3(0.);\n${X.color || ''}
if(dfOn>.5&&vDf>.015){float g=smoothstep(.02,.22,vDf)*smoothstep(.45,.62,kn(vP*vec3(9.,38.,9.))*.6+kn(vP*31.)*.4+vDf*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.15,.145),g*.8);kR=mix(roughness,.75,g);float s=smoothstep(.05,.13,vDf)*smoothstep(.66,.74,kn(vP*vec3(3.,95.,2.6)+4.)*.72+kn(vP*vec3(11.,30.,8.))*.34);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.41,.42),s*.85);kR=max(kR,mix(roughness,.6,s));}
if(dirt>0.){float g=dirt*(1.-smoothstep(.15,.75,vP.y+.18*kn(vP*7.)))*(.55+.45*kn(vP*23.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.125),g*.8);kR=max(kR,mix(roughness,.9,g));}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(kR>=0.)roughnessFactor=kR;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(kM>=0.)metalnessFactor=kM;')
        .replace('#include <clearcoat_normal_fragment_begin>', `#include <clearcoat_normal_fragment_begin>
if(dfOn>.5&&vDf>.012){float c=smoothstep(.012,.12,vDf);vec3 q=vP+.05*vec3(kn(vP*6.),kn(vP*6.+9.),kn(vP*6.+17.));float H=c*(abs(kn(q*vec3(5.,6.5,4.6))-.5)*.052+abs(kn(q*vec3(13.,15.,11.))-.5)*.013);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),n0=normal,R1=cross(sy,n0),R2=cross(n0,sx);float dt=dot(sx,R1)*(gl_FrontFacing?1.:-1.);vec3 gr=sign(dt)*(dFdx(H)*R1+dFdy(H)*R2);normal=normalize(abs(dt)*n0-gr);
#ifdef USE_CLEARCOAT
clearcoatNormal=normalize(mix(n0,normal,.85));
#endif
}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=kE;')
      X.hook?.(s)
    }
    m.customProgramCacheKey = () => 'df' + (X.key || ''); return m
  }
  depth() { if (this.dm) return this.dm; const U = this.u; this.dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); this.dm.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = 'precision highp sampler3D;uniform sampler3D dfT;uniform vec3 dfMin,dfSize;uniform float dfOn;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nif(dfOn>.5)transformed+=texture(dfT,(clamp((position-dfMin)/dfSize,0.,1.)*(vec3(${NX}.,${NY}.,${NZ}.)-1.)+.5)/vec3(${NX}.,${NY}.,${NZ}.)).xyz;`) }; return this.dm }
}
// ---------- Carga del formato compacto ----------
const loads = new Map() // las tres patrullas piden el mismo fichero: se descarga y se lee una sola vez
export function loadBin(url) { if (!loads.has(url)) { loads.set(url, readBin(url)); setTimeout(() => loads.delete(url), 30000) } return loads.get(url) }
async function readBin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n
  for (const p of meta.parts) {
    const g = (p.geo = new T.BufferGeometry()), q = new Int16Array(b, o, p.v * 4), f = new Float32Array(p.v * 3); o += p.v * 8; for (let i = 0; i < p.v; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = q[i * 4 + k] / 8000
    const na = new Int16Array(b, o, p.v * 2), nf = new Float32Array(p.v * 3); o += p.v * 4
    for (let i = 0; i < p.v; i++) { let x = na[i * 2] / 32767, y = na[i * 2 + 1] / 32767; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(0, -z); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, z) || 1; nf[i * 3] = x / l; nf[i * 3 + 1] = y / l; nf[i * 3 + 2] = z / l }
    g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('normal', new T.BufferAttribute(nf, 3)); g.setIndex(new T.BufferAttribute(p.u32 ? new Uint32Array(b, o, p.i) : new Uint16Array(b, o, p.i), 1)); o += p.i * (p.u32 ? 4 : 2); o += -o & 3
  }
  return meta
}
// ---------- Materiales ----------
export const std = (color, rough = 0.5, metal = 0, o = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o })
export function paint(color, o = {}) { return new T.MeshPhysicalMaterial({ color, metalness: o.solid ? 0 : 0.55, roughness: o.solid ? 0.42 : 0.38, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.05 }) }
export function glass(tint = 0x0c1412, op = 0.62) { return new T.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, transparent: true, opacity: op, envMapIntensity: 1.35, specularIntensity: 1, depthWrite: false, side: T.DoubleSide }) }
export function lens() { return new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.13, envMapIntensity: 1.4, depthWrite: false }) }
export const lampMat = (c) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.25, emissive: c, emissiveIntensity: 0 }); return m }
// ---------- Constructor de piezas ----------
export class Builder {
  constructor(spec, def) { this.spec = spec; this.def = def; this.items = [] }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) { const g = geo.clone(), m = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), s ? (typeof s === 'number' ? V(s, s, s) : V(...s)) : V(1, 1, 1)); g.applyMatrix4(m); if (m.determinant() < 0) flip(g); this.items.push([g, mat]); return this }
  sym(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s) { this.add(geo, mat, x, y, z, rx, ry, rz, s); const g = geo.clone(), m = new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), s ? (typeof s === 'number' ? V(s, s, s) : V(...s)) : V(1, 1, 1)); g.applyMatrix4(m); g.applyMatrix4(new T.Matrix4().makeScale(-1, 1, 1)); if (m.determinant() > 0) flip(g); this.items.push([g, mat]); return this }
  box(mat, x, y, z, w, h, d, r = 0.01, rx, ry, rz) { return this.add(rbox(w, h, d, r), mat, x, y, z, rx, ry, rz) }
  tube(mat, pts, r, seg = 24, rs = 8, closed = false) { return this.add(tubeGeo(pts, r, seg, rs, closed), mat) }
  bake(parent, raw) { // une por material; cada malla queda en coordenadas del coche
    const by = new Map(); for (const [g, m] of this.items) { if (!by.has(m)) by.set(m, []); by.get(m).push(g) }
    for (const [m, gs] of by) { const q = new T.Mesh(merge(gs), raw ? m : this.def.patch(m)); q.frustumCulled = !!raw; q.castShadow = !m.transparent && !m.isMeshBasicMaterial; q.receiveShadow = !m.transparent; if (!raw) q.customDepthMaterial = this.def.depth(); if (m.transparent) q.renderOrder = m.userData.order ?? 3; parent.add(q) } this.items = []; return parent
  }
}
export function flip(g) { const i = g.index; if (i) { for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a) } } else for (const n in g.attributes) { const a = g.attributes[n], s = a.itemSize; for (let k = 0; k < a.count; k += 3) for (let q = 0; q < s; q++) { const t = a.array[k * s + q]; a.array[k * s + q] = a.array[(k + 1) * s + q]; a.array[(k + 1) * s + q] = t } } return g }
export function merge(gs) {
  let v = 0, n = 0; for (const g of gs) { v += g.attributes.position.count; n += g.index ? g.index.count : g.attributes.position.count } const P = new Float32Array(v * 3), N = new Float32Array(v * 3), U = new Float32Array(v * 2), I = new Uint32Array(n); let a = 0, b = 0
  for (const g of gs) { const c = g.attributes.position.count; for (let i = 0; i < c; i++) { const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; P.set([p.getX(i), p.getY(i), p.getZ(i)], (a + i) * 3); N.set([q.getX(i), q.getY(i), q.getZ(i)], (a + i) * 3); if (u) U.set([u.getX(i), u.getY(i)], (a + i) * 2) } const m = g.index ? g.index.count : c; for (let i = 0; i < m; i++) I[b + i] = a + (g.index ? g.index.getX(i) : i); a += c; b += m }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(I, 1)); return g
}
// Caja redondeada: malla de cubo proyectada a esfera en las esquinas
export function rbox(w, h, d, r = 0.01, n = 3) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const g = new T.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), p = g.attributes.position, N = g.attributes.normal, H = [w / 2 - r, h / 2 - r, d / 2 - r], q = V(), m = n * 2 + 1
  for (let i = 0; i < p.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], e = c.map((v) => { const k = Math.round((v + 0.5) * m); return k <= n ? (k - n) / n : (k - n - 1) / n }), s = c.map((v) => (Math.round((v + 0.5) * m) <= n ? -1 : 1)); q.set(...e.map((v) => Math.tan(v * Math.PI / 4))); if (q.lengthSq() < 1e-9) q.set(N.getX(i), N.getY(i), N.getZ(i)); q.normalize(); p.setXYZ(i, s[0] * H[0] + q.x * r, s[1] * H[1] + q.y * r, s[2] * H[2] + q.z * r); N.setXYZ(i, q.x, q.y, q.z) }
  return g
}
export function tubeGeo(pts, r, seg = 24, rs = 8, closed = false) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), closed, 'centripetal'), seg, r, rs, closed) }
export function lathe(pts, n = 48) { return new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), n) }
export function shape(pts, depth, bevel = 0.004, holes = []) { const s = pts instanceof T.Shape ? pts : new T.Shape(pts.map((p) => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map((p) => new T.Vector2(...p)))); return new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 }) }
export function round(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s }
// Placa europea inventada
export function plateTex(text) { return canvas(1024, 224, (c, w, h) => { c.fillStyle = '#f2f1ec'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill(); c.lineWidth = 8; c.strokeStyle = '#1a1a1a'; c.stroke(); c.fillStyle = '#123c94'; c.beginPath(); c.roundRect(10, 10, 96, h - 20, 18); c.fill(); c.fillStyle = '#ffd92e'; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.arc(58 + 26 * Math.sin(a), 72 + 26 * Math.cos(a), 5, 0, 7); c.fill() } c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 58px Arial'; c.fillText('E', 58, 186); c.fillStyle = '#16161a'; c.font = 'bold 178px "DIN Condensed","Arial Narrow",Arial'; c.fillText(text, 564, 176, 850) }) }
export const plateMat = (t) => new T.MeshStandardMaterial({ map: plateTex(t), roughness: 0.35 })
export function textTex(w, h, draw) { return canvas(w, h, (c) => { c.clearRect(0, 0, w, h); draw(c, w, h) }) }
export const decal = (tex, o = {}) => new T.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o })
// ---------- Ruedas ----------
export function tyreGeo(r, w, rim) { const R = (rim * 0.0254) / 2, h = w / 2, p = [[R - 0.004, -h * 0.82], [R + 0.008, -h * 0.93], [R + (r - R) * 0.45, -h * 1.03], [r - 0.022, -h * 0.97], [r - 0.006, -h * 0.84], [r, -h * 0.66], [r + 0.001, 0], [r, h * 0.66], [r - 0.006, h * 0.84], [r - 0.022, h * 0.97], [R + (r - R) * 0.45, h * 1.03], [R + 0.008, h * 0.93], [R - 0.004, h * 0.82]]; const c = new T.SplineCurve(p.map((q) => new T.Vector2(...q))), g = new T.LatheGeometry(c.getPoints(40), 72); g.rotateZ(-Math.PI / 2); return g }
export function tyreMat(brand = 'RABASSADA', r, w) { // relieve del dibujo y letras del flanco
  const m = new T.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, envMapIntensity: 0.5 }); const tx = textTex(1024, 64, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 64); c.fillStyle = '#fff'; c.font = 'bold 44px Arial'; for (const k of [0, 512]) { c.fillText(brand, k + 20, 48); c.fillText('SPORT', k + 330, 48) } }); tx.wrapS = T.RepeatWrapping
  m.onBeforeCompile = (s) => { s.uniforms.tx = { value: tx }; s.vertexShader = 'varying vec3 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;'); s.fragmentShader = 'varying vec3 vT;uniform sampler2D tx;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat rr=length(vT.yz),an=atan(vT.y,vT.z)/6.2832;float R=${r.toFixed(3)},W=${w.toFixed(3)};if(rr>R-.012){float x=vT.x/W;float g=min(min(abs(abs(x)-.13),abs(abs(x)-.31)),9.);float a=1.-smoothstep(.017,.024,g);float s1=abs(fract(an*64.+abs(x)*3.2)-.5);a=max(a,(1.-smoothstep(.06,.1,s1))*step(.16,abs(x)));diffuseColor.rgb*=mix(1.15,.25,a);}else{float t=(R-rr)/.055;diffuseColor.rgb*=1.+2.*step(.25,t)*step(t,1.)*texture2D(tx,vec2(an*sign(vT.x)*2.,1.-(t-.25)/.75)).r;diffuseColor.rgb*=.92+.08*sin(rr*900.);}`) }; m.customProgramCacheKey = () => 'tyre' + r + w; return m }
export function wheel(spec, rimParts, o = {}) { // rimParts: [[geo,mat]] centrados en el buje, cara exterior +x
  const g = new T.Group(), spin = new T.Group(), { r, w, rim } = spec.tyre, R = (rim * 0.0254) / 2, add = (geo, mat, p = spin) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; p.add(m); return m }
  add(tyreGeo(r, w, rim), o.tyre); const barrel = lathe([[R - 0.002, w * 0.47], [R - 0.012, w * 0.44], [R - 0.02, w * 0.3], [R - 0.032, 0], [R - 0.02, -w * 0.42], [R - 0.002, -w * 0.46]], 56); barrel.rotateZ(-Math.PI / 2); add(barrel, o.barrel || std(0x1b1c1e, 0.6, 0.45, { side: T.DoubleSide }))
  for (const [a, b] of rimParts) add(a, b)
  const d = o.disc || 0.155, dx = o.discX ?? -0.01, dm = std(0x8c8e90, 0.32, 0.9), disc = lathe([[0.055, -0.013], [d, -0.013], [d, 0.013], [0.055, 0.013]], 56); disc.rotateZ(-Math.PI / 2); disc.translate(dx, 0, 0); dm.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;'); s.fragmentShader = 'varying vec3 vT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat rr=length(vT.yz),an=atan(vT.y,vT.z);diffuseColor.rgb*=.86+.14*sin(rr*2600.);float h=length(vec2(fract(an*5.73)-.5,(fract(rr*42.)-.5)*.8));diffuseColor.rgb*=mix(.12,1.,smoothstep(.10,.13,h));if(rr<.082)diffuseColor.rgb*=.4;') }; add(disc, dm)
  const hub = new T.CylinderGeometry(0.062, 0.068, 0.07, 24); hub.rotateZ(Math.PI / 2); hub.translate(dx + 0.02, 0, 0); add(hub, std(0x3a3a3b, 0.6, 0.6)); g.add(spin)
  if (o.caliper) { const c = new T.Mesh(caliper(d), o.caliper); c.position.x = dx; c.rotation.x = o.rear ? -1.35 : 1.25; c.castShadow = true; g.add(c) }
  g.userData.spin = spin; return g
}
function caliper(d) { const s = new T.Shape(); s.absarc(0, 0, d + 0.022, -0.52, 0.52); s.absarc(0, 0, d - 0.062, 0.5, -0.5, true); const g = new T.ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }); g.translate(0, 0, -0.0425); g.rotateY(Math.PI / 2); g.rotateX(Math.PI / 2); return g }
// Llanta de radios paramétrica
export function spokes({ R, n, split = 0, w0 = 0.03, w1 = 0.022, dish = 0.02, face = 0.09, depth = 0.028, twist = 0, hub = 0.07, bend = 0, twin = 0, start = 0.05, band = 0 }) {
  const gs = [], add = (a0, a1, wa, wb) => { const seg = 10, P = [], I = [], ring = 6; for (let i = 0; i <= seg; i++) { const t = i / seg, r = hub * 0.75 + ((band ? R - band + 0.008 : R - 0.006) - hub * 0.75) * t, a = a0 + (a1 - a0) * t + bend * Math.sin(t * Math.PI), w = (wa + (wb - wa) * t) / 2, x = face - dish * Math.sin((1 - t) * 1.45) - 0.004 * t, d = depth * (1 - 0.25 * t), c = Math.cos(a), s = Math.sin(a); for (const [q, e] of [[-1, -d], [-1, -0.006], [-0.72, 0], [0.72, 0], [1, -0.006], [1, -d]]) P.push(x + e, r * s + q * w * c, r * c - q * w * s) } for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + ((j + 1) % ring); I.push(a, b, a + ring, b, b + ring, a + ring) } let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); gs.push(g) }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, da = Math.PI / n; if (split) { add(a - start, a - da * split + twist, w0, w1); add(a + start, a + da * split + twist, w0, w1) } else if (twin) { add(a - twin, a - twin + twist, w0, w1); add(a + twin, a + twin + twist, w0, w1) } else add(a, a + twist, w0, w1) }
  const h = lathe([[0.0005, face - dish * 0.9], [hub * 0.45, face - dish * 0.9], [hub * 0.5, face - dish * 0.98], [hub, face - dish - 0.012], [hub * 1.05, face - dish - 0.05]], 36); h.rotateZ(-Math.PI / 2); const lip = band ? lathe([[R + 0.007, face - 0.008], [R + 0.006, face + 0.004], [R, face + 0.009], [R - 0.006, face + 0.004], [R - band * 0.6, face - 0.004], [R - band, face - 0.008], [R - band - 0.003, face - 0.016], [R - band - 0.001, face - 0.05]], 96) : lathe([[R - 0.004, face + 0.004], [R - 0.012, face + 0.007], [R - 0.017, face - 0.002], [R - 0.022, face - 0.03]], 72); lip.rotateZ(-Math.PI / 2); gs.push(h.toNonIndexed(), lip.toNonIndexed()); return merge(gs)
}
