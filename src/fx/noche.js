import * as T from '../../lib/three.module.js'
import { LUCES, NOCHE } from '../world/util.js'
// Luces de la noche. Las que alumbran (faros, farolas, luminarias, sirenas) se suman después de dibujar la escena, píxel a píxel
// y a partir de la profundidad: así caben muchas a la vez sin encarecer ningún material. Lo que se ve encendido son halos.
const { hypot, min, max } = Math, N = 26, DOTS = 260
const VS = `attribute vec3 tono;attribute vec2 talla;varying vec3 c;varying float k;uniform float alto,on;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);float z=max(.3,-p.z);p.xyz*=max(0.,1.-.35/z);gl_Position=projectionMatrix*p;float s=talla.x*projectionMatrix[1][1]*alto*.5/z;k=talla.y;c=tono*on*min(1.,s/2.2);gl_PointSize=clamp(s,2.2,420.);}`
const FS = 'varying vec3 c;varying float k;void main(){float d=length(gl_PointCoord*2.-1.);if(d>1.)discard;float h=1.-d;gl_FragColor=vec4(c*(h*h*h*.16+smoothstep(.16*k,.05*k,d)*2.6+exp(-d*d*42.)*.9),1.);}'
export class Noche {
  constructor(scene, W) {
    this.W = W; this.n = 0; this.P = Array.from({ length: N }, () => new T.Vector4()); this.C = Array.from({ length: N }, () => new T.Vector4()); this.D = Array.from({ length: N }, () => new T.Vector4()); this.list = []; this.v = new T.Vector3(); this.up = new T.Vector3()
    const mat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, uniforms: { alto: { value: 800 }, on: { value: 1 } }, vertexShader: VS, fragmentShader: FS })
    const nube = (n) => { const g = new T.BufferGeometry(); for (const [k, q] of [['position', 3], ['tono', 3], ['talla', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * q), q)); const m = new T.Points(g, mat()); m.frustumCulled = false; m.renderOrder = 12; m.visible = false; m.onBeforeRender = (r, s, c, G, M) => { const t = r.getRenderTarget(); M.uniforms.alto.value = t ? t.height : r.domElement.height; M.uniformsNeedUpdate = true }; scene.add(m); return m }
    // las luces fijas del mapa, juntando las que casi se tocan (guirnaldas, tiras del techo)
    const F = (this.fijas = []), celda = new Map()
    for (const l of LUCES) { const k = [l.x, l.y, l.z].map((v) => Math.round(v / (l.junta || 0.5))).join(), q = celda.get(k); if (q) { q.m++; continue } celda.set(k, l); l.m = 1; F.push(l) }
    this.red = new Map(); for (const l of F) { const k = Math.floor(l.x / 64) + ',' + Math.floor(l.z / 64); (this.red.get(k) || this.red.set(k, []).get(k)).push(l); l.poste = l.pie ? W.obs.near(l.pie[0], l.pie[1]).circles.find((c) => hypot(c.x - l.pie[0], c.z - l.pie[1]) < 0.1) : null }
    const h = F.filter((l) => l.halo); this.h = h; this.halos = nube(h.length || 1); h.forEach((l, i) => { const a = this.halos.geometry.attributes; a.position.setXYZ(i, l.x, l.y, l.z); a.tono.setXYZ(i, ...l.c); a.talla.setXY(i, l.halo, 1) })
    this.vivos = nube(DOTS); this.vivos.geometry.setDrawRange(0, 0)
  }
  set on(v) { this.halos.visible = v && this.h.length > 0; this.vivos.visible = v; NOCHE.value = v ? 1 : 0 }
  get on() { return this.vivos.visible }
  // ---- cada fotograma: empieza, se añaden las luces que se mueven y se eligen las que más cerca están
  empieza(cam) { this.cam = cam; this.list.length = 0; this.d = 0 }
  luz(x, y, z, c, r, k, dir, tipo = 0, w = 0) { this.list.push({ x, y, z, c, r, k, dir, tipo, w }) }
  punto(x, y, z, c, s, i = 1, k = 1) { if (this.d >= DOTS || i <= 0.01) return; const a = this.vivos.geometry.attributes, j = this.d++; a.position.setXYZ(j, x, y, z); a.tono.setXYZ(j, c[0] * i, c[1] * i, c[2] * i); a.talla.setXY(j, s, k) }
  // faros y pilotos de un vehículo. o: centro a ras de suelo, f: hacia delante, r: a la derecha
  coche(o, f, r, [w, h, l], { freno = 0, alumbra = 1, propio = 0, alto = 0.66 } = {}) {
    const p = this.cam.position, dx = p.x - o[0], dy = p.y - o[1] - alto, dz = p.z - o[2], D = hypot(dx, dy, dz) || 1; if (D > 700) return
    const cara = (dx * f[0] + dy * f[1] + dz * f[2]) / D, e = w * 0.37, q = l / 2
    if (cara > -0.15 && !propio) for (const s of [-1, 1]) this.punto(o[0] + f[0] * q + r[0] * e * s, o[1] + f[1] * q + r[1] * e * s + alto, o[2] + f[2] * q + r[2] * e * s, BLANCO, 1.5, 0.35 + max(0, cara) ** 6 * 1.9)
    if (cara < 0.2) { const i = freno ? 1.5 : 0.5; if (!propio) for (const s of [-1, 1]) this.punto(o[0] - f[0] * q + r[0] * e * s, o[1] - f[1] * q + r[1] * e * s + alto + 0.12, o[2] - f[2] * q + r[2] * e * s, ROJO, 0.75, i * min(1, 0.4 - cara)) }
    if (alumbra && D < 190) this.luz(o[0] + f[0] * (q - 0.1), o[1] + f[1] * q + alto, o[2] + f[2] * (q - 0.1), FARO, 115, propio ? 6 : 1.8, f, propio ? 2 : 1, propio ? -400 : 0)
    if (D < 60) this.luz(o[0] - f[0] * (q + 0.25), o[1] - f[1] * q + alto + 0.1, o[2] - f[2] * (q + 0.25), ROJO, 6, freno ? 0.7 : 0.05, null, 0, propio ? -300 : 20)
  }
  acaba() {
    const { cam, W } = this, p = cam.position, L = this.list, R = 150, cx = Math.floor(p.x / 64), cz = Math.floor(p.z / 64), v = this.v
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const l of this.red.get(cx + i + ',' + (cz + j)) || []) { const d = hypot(l.x - p.x, l.y - p.y, l.z - p.z); if (d < R + l.r && !l.poste?.gone) L.push(l) }
    let n = 0; for (const l of L) { v.set(l.x, l.y, l.z); l.d = v.distanceTo(p) + (l.w || 0); v.applyMatrix4(cam.matrixWorldInverse); if (v.z < l.r * 1.02) L[n++] = l } L.length = n; L.sort((a, b) => a.d - b.d)
    const lim = L.length > N ? L[N].d : R; this.n = min(N, L.length) // la última en entrar lo hace apagada: nada aparece de golpe
    for (let i = 0; i < this.n; i++) { const l = L[i], k = l.k * (l.tipo === 3 ? 1.9 : 1) * min(1, max(0, (lim - l.d) / (lim * 0.25 + 1))), V = v.set(l.x, l.y, l.z).applyMatrix4(cam.matrixWorldInverse); this.P[i].set(V.x, V.y, V.z, l.r); this.C[i].set(l.c[0] * k, l.c[1] * k, l.c[2] * k, l.kd || 6); const D = l.dir ? v.set(...l.dir) : v.set(0, -1, 0); D.transformDirection(cam.matrixWorldInverse); this.D[i].set(D.x, D.y, D.z, l.tipo ?? 3) }
    this.up.set(0, 1, 0).transformDirection(cam.matrixWorldInverse)
    const g = this.vivos.geometry; g.setDrawRange(0, this.d); for (const k of ['position', 'tono', 'talla']) g.attributes[k].needsUpdate = true
    // farolas derribadas: se apagan
    if ((this.t = (this.t || 0) + 1) % 12 === 0) { const a = this.halos.geometry.attributes.talla; this.h.forEach((l, i) => { const s = l.poste?.gone ? 0 : l.halo; if (a.getX(i) !== s) { a.setX(i, s); a.needsUpdate = true } }) }
  }
}
export const BLANCO = [1, 0.95, 0.86], FARO = [1, 0.93, 0.8], ROJO = [1, 0.05, 0.02]
export const NLUZ = N
// Luz que llega a cada píxel, a media resolución: rgb luz, a profundidad. Tipos: 0 por igual, 1 faros, 2 faros con sombra, 3 farola hacia abajo
export const LUZ_FS = `uniform vec4 P[${N}],C[${N}],D[${N}];uniform int n;uniform mat4 pm;uniform vec2 px;uniform vec3 up;
float tapa(vec3 A,vec3 B){float L=distance(A,B),t0=ign(gl_FragCoord.xy);vec3 d=(B-A)/L;L=max(0.,L-1.1);float m=min(L,26.);for(int i=0;i<12;i++){float s=(float(i)+t0+.2)/12.;s=s*s*m+.06;vec3 q=A+d*s;vec4 c=pm*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(c.w<0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;vec3 S=vp(u);float g=S.z-q.z;if(g>.05+s*.012&&g<.9&&distance(S,B)>3.4)return .12;}return 1.;}
void main(){vec3 Q=vp(v);float z=-Q.z;if(z>330.){gl_FragColor=vec4(0.,0.,0.,z);return;}vec3 N=nrm(v,Q,px),s=vec3(0.);N=normalize(mix(N,normalize(-Q),smoothstep(60.,200.,z)*.4));
for(int i=0;i<${N};i++){if(i>=n)break;vec3 l=P[i].xyz-Q;float d2=dot(l,l),r=P[i].w;if(d2>r*r)continue;float d=sqrt(d2);l/=max(d,.01);float k=d2/(r*r);k=1.-k*k;k*=k;float nl=dot(N,l),t=D[i].w;vec3 c=C[i].rgb*k;
if(t>.5&&t<2.5){float e=dot(-l,up)-dot(D[i].xyz,up),f=dot(-l,D[i].xyz);if(f<.0)continue;float a=sqrt(max(0.,1.-f*f-e*e));float b=exp(-a*a*13.)+.38*exp(-a*a*2.4),w=smoothstep(.13,-.02,e)*.94+.06;float A=1./(1.+d2/150.)+.55*exp(-a*a*42.)/(1.+d2/2600.);b*=w*A*smoothstep(0.,.62,f)*smoothstep(-.3,.12,nl)*(.62+.38*max(nl,0.));if(b<.002)continue;if(t>1.5&&z<90.&&d>5.)b*=mix(1.,tapa(Q+N*.03,P[i].xyz),smoothstep(5.,10.,d));s+=c*b;}
else{float b=1./(1.+d2/(C[i].w*C[i].w));if(t>2.5)b*=smoothstep(-.15,.55,dot(-l,D[i].xyz));s+=c*b*clamp(nl*.8+.2,0.,1.);}}
gl_FragColor=vec4(s,z);}`
// Aplica la luz: el color ya dibujado, dividido por la luz ambiente, dice de qué color es la superficie
export const APLICA_FS = `uniform sampler2D t,l;uniform vec2 hp;uniform vec3 amb,cb;uniform mat4 ipv,ci;uniform float dentro;
void main(){vec4 c=texture2D(t,v);float z=-vp(v).z;vec3 s=vec3(0.);float W=0.;for(int i=0;i<4;i++){vec4 q=texture2D(l,v+(vec2(float(i%2),float(i/2))-.5)*hp);float k=exp(-abs(q.a-z)/(.03*z+.03))+1e-4;s+=q.rgb*k;W+=k;}s/=W;
if(dentro>0.){vec4 w=ipv*vec4(vec3(v,texture2D(dt,v).r)*2.-1.,1.);vec3 p=(ci*vec4(w.xyz/w.w,1.)).xyz;if(abs(p.x)<cb.x&&p.y<cb.y&&abs(p.z)<cb.z)s=s*.14+vec3(.17,.18,.22);}
vec3 a=c.rgb/amb;float m=max(a.r,max(a.g,a.b));a*=min(1.,.82/max(m,1e-4));gl_FragColor=vec4(c.rgb+a*s,c.a);}`
