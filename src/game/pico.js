// Pico, el amigo que propone los encargos: figura con esqueleto (esculpida en tools/pico.py), ropa y tatuajes dibujados aquí, y su moto.
// Polikeo comparte esqueleto y gestos, con su propia figura (tools/polikeo.py): camisa blanca y un café en la mano.
import * as T from '../../lib/three.module.js'
import { rng } from '../world/util.js'
const { sin, cos, PI, min, max, abs, floor } = Math
const datos = {}
export const carga = (q = 'pico') => (datos[q] ??= fetch(`./assets/${q}.bin`).then((r) => { if (!r.ok) throw new Error(q + '.bin ' + r.status); return r.arrayBuffer() }).catch((e) => { datos[q] = null; throw e }))

const lienzo = (w, h, f, o = {}) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.wrapS = T.RepeatWrapping; return Object.assign(t, o) }
// --- sudadera negra con ramas blancas por hombros, pecho, espalda y mangas
function dibujaSudadera(g, W, H) {
  g.fillStyle = '#17181a'; g.fillRect(0, 0, W, H); const r = rng(2024)
  const rama = (x, y, a, l, w, n) => { const P = [[x, y, w]]; for (let i = 0; i < 9; i++) { a += (r() - 0.5) * 0.75; const s = (l / 9) * (0.7 + r() * 0.6); x += cos(a) * s; y += sin(a) * s; P.push([x, y, w * (1 - (i + 1) / 9.6)]) } trazo(P); if (n) for (let i = 1; i < 8; i++) if (r() < 0.72) rama(P[i][0], P[i][1], a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.8), l * (0.34 + r() * 0.26), P[i][2] * 0.72, n - 1) }
  const trazo = (P) => { const L = [], R = []; P.forEach(([x, y, w], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d; L.push([x + nx * w, y + ny * w]); R.unshift([x - nx * w, y - ny * w]) }); for (const o of [-W, 0, W]) { g.beginPath(); [...L, ...R].forEach(([x, y], i) => (i ? g.lineTo(x + o, y) : g.moveTo(x + o, y))); g.closePath(); g.fill() } }
  g.fillStyle = '#e9e9e6'; g.shadowColor = 'rgba(235,240,255,.55)'; g.shadowBlur = 7
  const y = (m) => ((m - 0.98) / 1.4) * H, u = (k) => k * W
  for (const s of [-1, 1]) {
    // pecho: salen del centro hacia los hombros y hacia el costado
    rama(u(0.5 + s * 0.012), y(1.36), s > 0 ? -0.5 : PI + 0.5, 300, 13, 2); rama(u(0.5 + s * 0.02), y(1.40), s > 0 ? -0.15 : PI + 0.15, 380, 15, 2); rama(u(0.5 + s * 0.015), y(1.33), s > 0 ? 0.35 : PI - 0.35, 330, 13, 2); rama(u(0.5 + s * 0.05), y(1.47), s > 0 ? 0.3 : PI - 0.3, 300, 11, 2)
    // espalda
    rama(u((1 + s * 0.01) % 1), y(1.45), s > 0 ? 0.1 : PI - 0.1, 420, 16, 2); rama(u((1 + s * 0.01) % 1), y(1.38), s > 0 ? 0.7 : PI - 0.7, 360, 13, 2)
  }
  for (let i = 0; i < 7; i++) rama(u((i + r() * 0.6) / 7), H * 0.535, PI / 2 + (r() - 0.5) * 0.5, 620 + r() * 180, 13, 2) // mangas
  g.shadowBlur = 0; g.globalAlpha = 0.05; for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 5) } g.globalAlpha = 1
}
// --- lino blanco: trama fina con hilos más gruesos sueltos
function dibujaLino(g, W, H) {
  g.fillStyle = '#d9d6ce'; g.fillRect(0, 0, W, H); const r = rng(88)
  for (let i = 0; i < 2600; i++) { const v = r() < 0.5, l = 20 + r() * 90, x = r() * W, y = r() * H; g.fillStyle = r() < 0.5 ? 'rgba(255,255,252,.16)' : 'rgba(120,112,100,.10)'; for (const o of [0, -W]) for (const u of [0, -H]) g.fillRect(x + o, y + u, v ? 1 : l, v ? l : 1) }
}
// --- tatuajes: x da la vuelta al brazo (0,5 = dorso, 0,75 = lado del pulgar, 0/1 = cara interna) e y baja del codo a los dedos
function tatus(lado) {
  return (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const mx = W / 0.215, my = H / 0.46, r = rng(lado ? 77 : 31), INK = 'rgba(20,25,32,.94)', TR = 1.45
    const en = (u, l, k, a, f) => { for (const o of [-1, 0, 1]) { g.save(); g.translate((u + o) * W, ((l + 0.26) / 0.46) * H); g.scale(mx * k, my * k); g.rotate(a); g.fillStyle = g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; f(g); g.restore() } }
    const P = (d) => new Path2D(d), li = (w, ...d) => { g.lineWidth = w * TR; for (const q of d) g.stroke(P(q)) }
    // unidades del dibujo: 1 = 1 cm
    const arana = () => { g.beginPath(); g.ellipse(0, 0.75, 0.62, 0.86, 0, 0, 7); g.ellipse(0, -0.42, 0.4, 0.44, 0, 0, 7); g.fill(); for (const s of [-1, 1]) for (const [a, b, c, d, e, f, w] of [[0.3, -0.65, 1.1, -1.9, 0.75, -3.1, 0.15], [0.35, -0.5, 1.9, -1.35, 2.1, -2.6, 0.14], [0.36, -0.35, 2.0, 0.1, 2.5, 1.5, 0.14], [0.3, -0.2, 1.35, 1.2, 1.25, 3.0, 0.15]]) { g.lineWidth = w * TR; g.beginPath(); g.moveTo(s * a, b); g.quadraticCurveTo(s * c * 0.8, d * 0.75, s * c, d); g.stroke(); g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(s * c, d); g.quadraticCurveTo(s * (c + e) * 0.55, (d + f) * 0.5, s * e, f); g.stroke() } li(0.09, 'M-.12 -.82L-.2 -1.15', 'M.12 -.82L.2 -1.15'); g.fillStyle = '#d8b8a4'; g.beginPath(); g.moveTo(0, 0.35); g.lineTo(0.2, 0.75); g.lineTo(0, 1.15); g.lineTo(-0.2, 0.75); g.fill() }
    const rosa = () => { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; g.lineWidth = 0.15; g.beginPath(); g.ellipse(cos(a) * 0.85, sin(a) * 0.85, 0.85, 0.62, a + 1.57, 0, 7); g.stroke(); g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1 } for (let k = 0; k < 4; k++) { g.lineWidth = 0.15; g.beginPath(); for (let t = 0; t < 4.6; t += 0.2) { const q = 0.78 - k * 0.19; g.lineTo(cos(t + k * 1.9) * q, sin(t + k * 1.9) * q) } g.stroke() } for (const [x, y, a] of [[-1.7, 1, 0.5], [1.75, 0.9, 2.5], [0.3, -1.9, -1.4]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-0.9, 0); g.quadraticCurveTo(0, -0.62, 0.95, 0); g.quadraticCurveTo(0, 0.62, -0.9, 0); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; g.lineWidth = 0.08; g.stroke(); g.restore() } }
    const punal = () => { g.fill(P('M-.24 -1.2L.24 -1.2L.2 1.9L0 2.9L-.2 1.9Z')); g.fill(P('M-1 -1.45L1 -1.45L.86 -1.15L-.86 -1.15Z')); li(0.3, 'M0 -1.5L0 -2.5'); g.beginPath(); g.arc(0, -2.75, 0.26, 0, 7); g.fill(); g.strokeStyle = 'rgba(214,180,160,.8)'; li(0.06, 'M0 -1L0 2.2') }
    const serpiente = () => { g.lineWidth = 0.5; g.beginPath(); for (let t = 0; t <= 1; t += 0.02) g.lineTo(sin(t * 9.5) * (1.5 - t * 0.7), -3 + t * 6); g.stroke(); g.strokeStyle = 'rgba(214,180,160,.75)'; g.lineWidth = 0.07; g.setLineDash([0.12, 0.16]); g.beginPath(); for (let t = 0; t <= 1; t += 0.02) g.lineTo(sin(t * 9.5) * (1.5 - t * 0.7), -3 + t * 6); g.stroke(); g.setLineDash([]); g.beginPath(); g.ellipse(0, -3.1, 0.42, 0.55, 0.3, 0, 7); g.fill() }
    const texto = (s, f = 'italic 900') => () => { g.scale(0.01, 0.01); g.font = `${f} 92px Georgia, serif`; g.textAlign = 'center'; g.fillText(s, 0, 30) }
    const rayo = () => { for (let i = 0; i < 3; i++) { let x = (i - 1) * 0.7, y = -2; g.lineWidth = 0.17 - i * 0.03; g.beginPath(); g.moveTo(x, y); while (y < 2) { x += (r() - 0.5) * 0.9; y += 0.35 + r() * 0.3; g.lineTo(x, y) } g.stroke() } }
    const estrella = () => { for (let i = 0; i < 4; i++) { g.rotate(PI / 2); g.fill(P('M0 0L.16 -.2L0 -1L-.16 -.2Z')) } }
    const aro = (l, w) => { g.fillStyle = INK; g.fillRect(0, ((l + 0.26) / 0.46) * H, W, w * my) }
    if (lado) { en(0.78, -0.088, 0.0142, 0.12, arana); en(0.56, -0.150, 0.0120, 0.3, rosa); en(0.3, -0.12, 0.012, 0, punal); en(0.98, -0.165, 0.0115, 0, texto('1047')); en(0.45, -0.055, 0.009, 0.2, estrella); en(0.36, -0.05, 0.006, 0, estrella); en(0.13, -0.07, 0.01, 0.1, rayo); en(0.55, 0.045, 0.0085, 0, texto('<3', 'bold')) }
    else { en(0.6, -0.105, 0.0135, 0.15, serpiente); en(0.86, -0.13, 0.013, -0.2, rosa); en(0.88, -0.05, 0.0105, 0, texto('Pico')); en(0.3, -0.11, 0.0125, 0.1, rayo); en(0.08, -0.12, 0.0125, 0, punal); aro(-0.193, 0.004); aro(-0.186, 0.0014); en(0.5, 0.05, 0.011, 0.4, estrella); en(0.58, 0.028, 0.006, 0.1, estrella) }
  }
}
const ojo = () => lienzo(512, 256, (g, w, h) => { // u da la vuelta a la pupila; v va del fondo al centro
  const r = rng(5), fib = Array.from({ length: w }, () => r()), I = g.createImageData(w, h), D = I.data; for (let k = 0; k < 2; k++) for (let x = 0; x < w; x++) fib[x] = (fib[x] * 2 + fib[(x + 1) % w]) / 3
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (1 - y / h) * PI, d = sin(min(a, PI / 2)) * 12.5, up = -sin((x / w) * 2 * PI) * min(1, d / 6), f = fib[x], q = floor(d * 3 + f * 9) % 2 * 0.06; let c
    if (d < 2.5) c = [7, 5, 5]; else if (d < 6.7) { const k = (d - 2.5) / 4.2, b = (0.62 + 0.75 * f * (1 - k * 0.5) + q) * (k > 0.78 ? 1 - (k - 0.78) * 3.4 : 1) * (1 - 0.35 * max(0, up)); c = [104 * b, 62 * b, 32 * b]; if (d < 2.9) c = c.map((v) => v * 0.5) } else { const k = min(1, (d - 6.7) / 0.7), s = 1 - 0.30 * max(0, up) - 0.1 * max(0, d - 8) / 4, v = f > 0.62 && d > 8 ? 12 : 0; c = [40 + 184 * k, 28 + (180 - v) * k, 24 + (170 - v) * k].map((e) => e * s) }
    const i = (y * w + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255
  } g.putImageData(I, 0, 0)
})
// Poros, manchas suaves y luz que se cuela por la piel, calculados sobre la figura en reposo
const poros = (m) => { m.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vQ;
float hq(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float nq(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+vec3(1,1,1)),f.x),f.y),f.z);}
float altura(vec3 p){return nq(p*950.)*.55+nq(p*2100.)*.35+nq(p*260.)*.5;}`)
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ma=nq(vQ*85.)*.6+nq(vQ*330.)*.4-.5;diffuseColor.rgb*=1.+ma*vec3(.10,.20,.22);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float pz=max(length(dFdx(vQ)),length(dFdy(vQ))),fu=.00016*(1.-smoothstep(.0003,.0011,pz));if(fu>0.){float h0=altura(vQ);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=(altura(vQ+dFdx(vQ))-h0)*fu,hy=(altura(vQ+dFdy(vQ))-h0)*fu;vec3 r1=cross(sy,normal),r2=cross(normal,sx);float de=dot(sx,r1);normal=normalize(abs(de)*normal-sign(de)*(hx*r1+hy*r2));}}')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.86+.3*nq(vQ*420.);')
}; return m }

// mechones: cuatro tiras de pelos finos que se afilan hacia la punta
const mechones = () => lienzo(1024, 512, (g, W, H) => { const r = rng(7), w = W / 4; g.clearRect(0, 0, W, H); g.lineCap = 'round'; for (let c = 0; c < 4; c++) for (let i = 0; i < 150; i++) { const u = r(), b = abs(u - 0.5) * 2, x = c * w + w * (0.05 + 0.9 * u), l = H * (1 - 0.5 * b * b * r() - 0.16 * r()), e = c * w + w * (0.5 + (u - 0.5) * (0.35 + 0.45 * r())), k = 120 + r() * 135 | 0; g.strokeStyle = `rgb(${k},${k * 0.97 | 0},${k * 0.94 | 0})`; for (let j = 0; j < 7; j++) { const a = j / 7, d = (j + 1.08) / 7, X = (t) => x + (e - x) * t * t + sin(t * 5 + i) * 2.2, Y = (t) => t * l; g.lineWidth = (4.4 - 3.2 * d) * (0.7 + r() * 0.5); g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(d), Y(d)); g.stroke() } } }, { wrapS: T.ClampToEdgeWrapping })

export class Pico {
  static async crea(o) { return new Pico(await carga(o?.quien), o) }
  constructor(buf, { sombra = true, quien = 'pico' } = {}) {
    const poli = quien === 'polikeo'
    const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n
    this.g = new T.Group(); this.fig = new T.Group(); this.moto = new T.Group(); this.casco = new T.Group(); this.g.add(this.fig, this.moto); this.moto.add(this.casco); this.usa = []; this.pelos = []
    const B = (this.b = {}), lista = []; H.huesos.forEach(([k, x, y, z, p], i) => { const b = (B[k] = new T.Bone()), q = p < 0 ? [0, 0, 0, 0] : H.huesos[p]; b.position.set(x - (p < 0 ? 0 : q[1]), y - (p < 0 ? 0 : q[2]), z - (p < 0 ? 0 : q[3])); b.p0 = b.position.clone(); lista.push(b); if (p >= 0) lista[p].add(b) })
    this.fig.add(lista[0]); this.fig.updateMatrixWorld(true); const esq = (this.esq = new T.Skeleton(lista))
    const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1, ...o }), F = (o) => new T.MeshPhysicalMaterial({ vertexColors: true, ...o }), piel = (o) => F({ roughness: 0.52, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new T.Color(0.9, 0.35, 0.22), envMapIntensity: 1.5, emissive: new T.Color(0.030, 0.017, 0.011), ...(poli ? { sheen: 0.12, sheenColor: new T.Color(0.6, 0.45, 0.38), emissive: new T.Color(0.014, 0.010, 0.008) } : {}), ...o })
    const M = {
      piel: poros(piel({})), brazoI: poros(piel(poli ? {} : { map: lienzo(1024, 1024, tatus(1)) })), brazoD: poros(piel(poli ? {} : { map: lienzo(1024, 1024, tatus(0)) })), dientes: S({ roughness: 0.3 }), pelo: F({ roughness: 0.58, sheen: 0.6, sheenColor: new T.Color(0.25, 0.2, 0.18), sheenRoughness: 0.35 }), mecha: F({ roughness: 0.52, map: mechones(), alphaTest: 0.3, side: T.DoubleSide, envMapIntensity: 0.6, specularIntensity: 0.55 }), vello: S({ roughness: 0.7 }), hilo: S({ roughness: 0.8 }), cuentas: S({ roughness: 0.25 }), reloj: S({ roughness: 0.3, metalness: 0.4 }),
      ropa: poli ? S({ roughness: 0.9, map: lienzo(512, 512, dibujaLino, { wrapT: T.RepeatWrapping }), side: T.DoubleSide }) : S({ roughness: 0.92, map: lienzo(2048, 2048, dibujaSudadera) }), cordon: S({ roughness: 0.8 }), cadena: S({ roughness: 0.22, metalness: 1 }), oro: S({ roughness: 0.24, metalness: 1 }), pantalon: S({ roughness: 0.95, color: poli ? 0x17181b : 0x2b2d32 }), zapas: S({ roughness: 0.55 }),
      casco: F({ roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.2, map: lienzo(256, 256, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.fillStyle = (i + j) % 4 < 2 ? '#fff' : '#8d9298'; g.fillRect(i * 16, j * 16, 16, 16) } }) }), visor: F({ roughness: 0.05, clearcoat: 1, metalness: 0.6 }), pegatina: S({ roughness: 0.4, side: T.DoubleSide }),
      rojo: F({ roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, metalness: 0.15 }), negro: S({ roughness: 0.75 }), motor: S({ roughness: 0.42, metalness: 0.75 }), goma: S({ roughness: 0.85 }), llanta: S({ roughness: 0.3, metalness: 0.9 }), metal: S({ roughness: 0.25, metalness: 1 }), cristal: F({ roughness: 0.04, transparent: true, opacity: 0.55, clearcoat: 1 }), luz: new T.MeshBasicMaterial({ color: new T.Color(3, 3.2, 3.6) }), freno: new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.1, 0.06) })
    }
    M.casco.map.wrapT = T.RepeatWrapping; M.casco.map.repeat.set(9, 9); const cuerpo = new Set(['piel', 'brazoI', 'brazoD', 'dientes', 'pelo', 'mecha', 'vello', 'hilo', 'cuentas', 'reloj', 'ropa', 'cordon', 'cadena', 'pantalon', 'zapas'])
    for (const [k, nv, ni, off, big, mo] of H.partes) {
      let q = base + off; const g = new T.BufferGeometry(), at = (N, C, s, l, nm, no) => { g.setAttribute(nm, new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new C(buf, q, nv * s), s), l, 0, no)); q += nv * s * C.BYTES_PER_ELEMENT }
      { const p = new Int16Array(buf, q, nv * 4), f = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let e = 0; e < 3; e++) f[i * 3 + e] = p[i * 4 + e] / 14000; g.setAttribute('position', new T.BufferAttribute(f, 3)); q += nv * 8 } at(4, Int8Array, 4, 3, 'normal', true)
      { const p = new Uint8Array(buf, q, nv * 4), f = new Uint8Array(nv * 3); for (let i = 0; i < nv; i++) for (let e = 0; e < 3; e++) f[i * 3 + e] = p[i * 4 + e]; g.setAttribute('color', new T.BufferAttribute(f, 3, true)); q += nv * 4 }
      { const p = new Uint16Array(buf, q, nv * 2), f = new Float32Array(nv * 2); for (let i = 0; i < f.length; i++) f[i] = p[i] / 16384; g.setAttribute('uv', new T.BufferAttribute(f, 2)); q += nv * 4 }
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(buf, q, nv * 4), 4)); q += nv * 4; g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(buf, q, nv * 4), 4, true)); q += nv * 4
      g.setIndex(new T.BufferAttribute(new (big ? Uint32Array : Uint16Array)(buf, q, ni), 1)); const fig = mo === undefined ? cuerpo.has(k) : !mo
      let m; if (fig) { if (k === 'piel' || k === 'vello') this.gestos(g, H); m = new T.SkinnedMesh(g, M[k]); m.bind(esq, new T.Matrix4()); m.frustumCulled = false; this.fig.add(m); if (k === 'piel') this.cara = m; if (k === 'vello') this.pelos.push(m) } else { m = new T.Mesh(g, M[k]); (k === 'casco' || k === 'pegatina' || (k === 'visor' && !this.casco.userData.v) ? this.casco : this.moto).add(m) }
      if (k === 'visor') this.casco.userData.v = 1; m.castShadow = sombra && k !== 'cristal'; m.receiveShadow = true; this.usa.push(g)
    }
    this.usa.push(...Object.values(M))
    // ojos y párpados, colgados de la cabeza
    const [ex, ey, ez] = H.ojo, R = H.re, c = H.huesos.find((h) => h[0] === 'cabeza'), bola = new T.SphereGeometry(R, 32, 24).rotateX(PI / 2), tapa = new T.SphereGeometry(R + 0.0011, 28, 12, 0, 2 * PI, 0, PI * 0.5), mo = F({ vertexColors: false, map: ojo(), roughness: 0.08, clearcoat: 1 }), mt = new T.MeshStandardMaterial({ color: new T.Color(0.55, 0.34, 0.26), roughness: 0.6 }); this.ojos = []; this.tapas = []; this.usa.push(bola, tapa, mo, mt)
    for (const s of [1, -1]) for (const [g, m, l] of [[bola, mo, this.ojos], [tapa, mt, this.tapas]]) { const o = new T.Mesh(g, m); o.position.set(s * ex - c[1], ey - c[2], ez - c[3]); B.cabeza.add(o); l.push(o) }
    if (poli) { // vaso de café para llevar, cogido con la derecha
      const v = (this.vaso = new T.Group()), w = (r1, r2, h, y, c) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 24), new T.MeshStandardMaterial({ color: c, roughness: 0.75 })); o.position.y = y; o.castShadow = sombra; v.add(o); this.usa.push(o.geometry, o.material) }
      w(0.039, 0.028, 0.105, 0, 0xe9e4d8); w(0.0385, 0.0335, 0.05, 0.004, 0x6b4a30); w(0.041, 0.041, 0.009, 0.055, 0x17181a); w(0.033, 0.036, 0.008, 0.062, 0x17181a); v.position.set(0.001, -0.09, 0.004); v.rotation.x = PI / 2; B.manoD.add(v)
    }
    // la moto, apoyada en la pata de cabra, y el casco encima del depósito
    this.moto.rotation.z = 0.12; this.casco.position.set(0.0, 1.165, 0.06); this.casco.rotation.set(-0.12, 0.35, 0); this.t = 0; this.habla = 0; this.risa = 0; this.mira = new T.Vector3(0, 1.75, 3); this.gesto = 'quieto'; this.v = {}
  }
  // sonrisa y cejas: desplazamientos calculados sobre la malla de la cara
  gestos(g, H) {
    const p = g.attributes.position, a = new Float32Array(p.count * 3), b = new Float32Array(p.count * 3), Y = H.ojo[1] - 0.0725, E = H.ojo[1]
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.sign(x), X = abs(x), k = Math.exp(-(((X - 0.0275) / 0.013) ** 2) - ((y - Y) / 0.014) ** 2) * (z > 0.03), m = Math.exp(-(((X - 0.044) / 0.016) ** 2) - ((y - Y - 0.028) / 0.018) ** 2) * (z > 0.02), c = Math.exp(-(((X - 0.03) / 0.022) ** 2) - ((y - E - 0.02) / 0.012) ** 2) * (z > 0.03); a[i * 3] = s * k * 0.0052; a[i * 3 + 1] = k * 0.0058 + m * 0.0024; a[i * 3 + 2] = -k * 0.0035 + m * 0.0028; b[i * 3 + 1] = c * 0.0034 }
    g.morphAttributes.position = [new T.BufferAttribute(a, 3), new T.BufferAttribute(b, 3)]; g.morphTargetsRelative = true
  }
  update(dt) {
    dt = min(dt, 0.05); this.t += dt; const t = this.t, B = this.b, P = postura[this.gesto](t, this), v = this.v
    // la postura va hacia el gesto con inercia
    const k = 1 - Math.exp(-dt * (this.gesto === 'camina' ? 22 : 5.5)); for (const h in base) for (let e = 0; e < 3; e++) { const a = h + e, w = (base[h][e] || 0) + (P[h]?.[e] || 0); v[a] = v[a] === undefined ? w : v[a] + (w - v[a]) * k }
    const s = this.habla, br = sin(t * 1.5) * 0.012; for (const h in base) { let [x, y, z] = [v[h + 0], v[h + 1], v[h + 2]]; if (h === 'pecho') x += br; if (h === 'cabeza') { x += s * 0.05 * sin(t * 7.3) + 0.02 * sin(t * 0.9); y += 0.05 * sin(t * 0.63) + s * 0.05 * sin(t * 3.1); z += 0.03 * sin(t * 0.5 + 1) + s * 0.03 * sin(t * 4.3) } B[h].rotation.set(x, y, z, 'YXZ') }
    B.cabeza.scale.setScalar(1.09); B.cadera.position.set(B.cadera.p0.x + v.cadera2 * -0.35 + 0.004 * sin(t * 0.8), B.cadera.p0.y - 0.012 - abs(v.cadera2) * 0.05, B.cadera.p0.z)
    // boca: la malla nace entreabierta; el hueso la cierra y la abre con las sílabas
    const sil = s * max(0, 0.45 + 0.55 * sin(t * 21) * sin(t * 8.7 + 1)) * (0.6 + 0.4 * sin(t * 5.1)), risa = max(this.risa, 0.2); B.boca.rotation.x = -0.062 + sil * 0.17 + risa * 0.02; this.cara.morphTargetInfluences[0] += (risa * (1 - sil * 0.4) - this.cara.morphTargetInfluences[0]) * k; this.cara.morphTargetInfluences[1] += ((s ? 0.3 + 0.4 * sin(t * 2.3) : 0) - this.cara.morphTargetInfluences[1]) * k; for (const m of this.pelos) for (let i = 0; i < 2; i++) m.morphTargetInfluences[i] = this.cara.morphTargetInfluences[i]
    // mirada y parpadeo
    const c = t % 3.7, pa = c < 0.16 ? sin((c / 0.16) * PI) : 0; for (const o of this.tapas) o.rotation.x = -0.26 + pa * 0.6 + risa * 0.08; const q = B.cabeza.worldToLocal(_v.copy(this.mira)), ay = max(-0.45, min(0.45, Math.atan2(q.x, q.z))), ax = max(-0.3, min(0.3, -Math.atan2(q.y - 0.08, Math.hypot(q.x, q.z)))); for (const o of this.ojos) o.rotation.set(ax, ay, 0)
  }
  dispose() { this.g.removeFromParent(); this.esq.dispose(); for (const o of this.usa) { o.map?.dispose(); o.dispose() } }
}
const _v = new T.Vector3()
// Postura de descanso (radianes sobre la figura, que nace con los brazos abiertos 33°) y gestos que se suman
const base = { cadera: [0, 0, 0.045], tronco: [0.03, 0, -0.03], pecho: [0.02, 0, -0.03], cuello: [0.06, 0, 0], cabeza: [-0.06, 0, 0.01], brazoI: [-0.05, 0, -0.42], codoI: [-0.32, 0, 0], manoI: [0, 0, 0.05], brazoD: [-0.05, 0, 0.42], codoD: [-0.32, 0, 0], manoD: [0, 0, -0.05], ind1I: [0, 0, -0.22], ind2I: [0, 0, -0.35], ded1I: [0, 0, -0.35], ded2I: [0, 0, -0.5], ind1D: [0, 0, 0.22], ind2D: [0, 0, 0.35], ded1D: [0, 0, 0.35], ded2D: [0, 0, 0.5], musloI: [-0.02, 0.12, 0.03], rodillaI: [0.05, 0, 0], pieI: [-0.02, 0.1, -0.06], musloD: [-0.10, -0.2, -0.1], rodillaD: [0.16, 0, 0], pieD: [-0.05, -0.12, 0.03] }
const postura = {
  quieto: () => ({}),
  // explica con las dos manos delante del pecho
  cuenta: (t) => { const a = sin(t * 3.4), b = sin(t * 2.7 + 1.3); return { brazoI: [-0.42 + 0.08 * a, 0, 0.04], codoI: [-1.25 + 0.2 * a, 0.35, 0], manoI: [-0.1, 0, 0.25 * a], brazoD: [-0.3 + 0.1 * b, 0, -0.04], codoD: [-1.1 + 0.25 * b, -0.35, 0], manoD: [-0.1, 0, -0.25 * b], pecho: [0.03, 0.06 * a, 0] } },
  // manos a la cabeza: «buah»
  buah: (t) => ({ brazoD: [-1.35, 0, -0.5], codoD: [-1.75, 0.15, 0.25], manoD: [-0.2, 0, 0.2], brazoI: [-0.2, 0, 0.05], codoI: [-0.7, 0.2, 0], cabeza: [-0.12, 0, 0.1], cuello: [-0.06, 0, 0], tronco: [-0.05, 0, 0.04] }),
  // señala por encima del hombro, hacia donde hay que ir
  senala: (t) => ({ brazoI: [-0.9, 0, 0.75 + 0.05 * sin(t * 6)], codoI: [-0.35, 0, 0.1], ind1I: [0, 0, 0.24], ind2I: [0, 0, 0.36], ded1I: [0, 0, -0.9], ded2I: [0, 0, -1], brazoD: [-0.15, 0, 0], codoD: [-0.6, -0.4, 0], pecho: [0, 0.22, 0], cabeza: [0, -0.12, 0] }),
  // anda: `fase` avanza media vuelta por paso, al ritmo que marque quien lo mueve
  camina: (t, p) => { const f = p.fase || 0, a = sin(f), q = (e) => max(0, sin(e)); return { musloI: [-0.42 * a - 0.06, 0, -0.02], rodillaI: [0.78 * q(f + 2.2) + 0.06, 0, 0], pieI: [0.22 * sin(f + 0.6), 0, 0], musloD: [0.42 * a + 0.02, 0.1, 0.06], rodillaD: [0.78 * q(f + 2.2 + PI) - 0.06, 0, 0], pieD: [0.22 * sin(f + 0.6 + PI), 0, 0], brazoI: [0.40 * a, 0, 0.04], codoI: [-0.22 - 0.16 * q(f + PI), 0, 0], brazoD: [-0.40 * a, 0, -0.04], codoD: [-0.22 - 0.16 * q(f), 0, 0], cadera: [0, 0.07 * a, -0.045 + 0.02 * cos(f)], pecho: [0.02, -0.10 * a, 0.03], tronco: [0.05, 0, 0.03] } },
  // apoyado en el coche, con el café a la altura del pecho
  cafe: (t) => ({ cadera: [-0.16, 0, 0], tronco: [0.06, 0, 0], musloI: [-0.14, 0, 0.02], rodillaI: [0.02, 0, 0], musloD: [-0.24, 0.12, 0.13], rodillaD: [0.10, 0, 0], brazoD: [-0.30, 0, -0.02], codoD: [-1.42 + 0.03 * sin(t * 0.9), 0.35, 0], manoD: [0.05, 0, -0.1], ded1D: [0, 0, 0.65], ded2D: [0, 0, 0.45], ind1D: [0, 0, 0.7], ind2D: [0, 0, 0.5], brazoI: [0.22, 0, 0.02], codoI: [-0.75, 0, 0], cabeza: [0.02, 0, 0] }),
  // señala con la libre y no se le cae el café de la otra
  tira: (t, p) => { const { brazoD, codoD, ded1D, ded2D, ind1D, ind2D } = postura.flipa(t, p); return { ...postura.senala(t, p), brazoD, codoD, ded1D, ded2D, ind1D, ind2D } },
  // la mano a la puerta del coche
  abre: () => ({ brazoI: [-0.75, 0, 0.02], codoI: [-0.35, -0.2, 0], ded1I: [0, 0, -0.5], ded2I: [0, 0, -0.6], ind1I: [0, 0, -0.4], tronco: [0.08, 0.05, 0], cabeza: [0.12, 0, 0] }),
  // «¿dónde va?»: el brazo libre abierto con la palma hacia arriba y los hombros arriba
  flipa: (t) => { const a = sin(t * 5.2), e = sin(t * 2.1); return { cadera: [-0.02, 0, 0], brazoI: [-0.55 + 0.10 * a, 0, 0.62 + 0.06 * e], codoI: [-0.78 + 0.12 * a, 0.9, 0.1], manoI: [0.1, 0.9, 0.5], ind1I: [0, 0, 0.1], ind2I: [0, 0, 0.2], ded1I: [0, 0, 0.1], ded2I: [0, 0, 0.25], brazoD: [-0.26, 0, -0.14], codoD: [-1.32, 0.3, 0], ded1D: [0, 0, 0.65], ded2D: [0, 0, 0.45], ind1D: [0, 0, 0.7], ind2D: [0, 0, 0.5], pecho: [-0.04, 0.05 * e, 0], cabeza: [0, 0.05 * a, 0.05 * e], cuello: [0.05, 0, 0] } },
  // venga, tira
  vamos: (t) => { const a = max(0, sin(t * 7)); return { brazoI: [-0.75 - 0.35 * a, 0, 0.25], codoI: [-1.15 - 0.5 * a, 0.2, 0], ded1I: [0, 0, -0.3], brazoD: [-0.1, 0, 0], cabeza: [0.05 * a, 0, 0.05], tronco: [0.05, 0, 0] } }
}
