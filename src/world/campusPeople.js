import * as T from '../../lib/three.module.js'
import { hex, rng } from './util.js'

// Personas del campus: un cuerpo por secciones que se articula en el sombreador (cadera, rodilla, hombro, codo y cuello).
// Miran a +Z. Zonas: 0 piel, 1 camiseta, 2 pantalón, 3 pelo, 4 calzado, 5 mochila, 8 móvil.
// Miembros: 0 tronco, 1-2 piernas, 5-6 brazos, 9 cabeza. Rodilla y codo se doblan con peso gradual, sin cortes.
function body(fem, n) {
  const p = [], nn = [], z = [], ix = [], sh = fem ? 0.87 : 1, hip = fem ? 1.03 : 1, wa = fem ? 0.84 : 1
  const loft = (S, zone, limb, m = n) => { // S: [y, rx, rz, cx, cz]
    const k = p.length / 3
    S.forEach(([y, rx, rz, cx = 0, cz = 0], i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], sl = (a[1] - b[1]) / (b[0] - a[0] || 1e-3); for (let j = 0; j <= m; j++) { const t = (j / m) * 6.28319, c = Math.sin(t), d = Math.cos(t), l = Math.hypot(c / rx, d / rz) || 1; p.push(cx + c * rx, y, cz + d * rz); const v = [c / rx / l, Math.max(-0.9, Math.min(1.6, sl)), d / rz / l], q = Math.hypot(...v); nn.push(v[0] / q, v[1] / q, v[2] / q); z.push(zone, limb, 0) } })
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < m; j++) { const a = k + i * (m + 1) + j, b = a + m + 1; S[1][0] > S[0][0] ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  const ball = (c, r, zone, limb, f, m = n, q = Math.max(3, n >> 1)) => { const k = p.length / 3; for (let i = 0; i <= q; i++) for (let j = 0; j <= m; j++) { const v = (i / q) * Math.PI, t = (j / m) * 6.28319, d = [Math.sin(v) * Math.sin(t), -Math.cos(v), Math.sin(v) * Math.cos(t)]; let P = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]]; if (f) P = f(P, d); p.push(...P); const w = [d[0] / r[0], d[1] / r[1], d[2] / r[2]], l = Math.hypot(...w); nn.push(w[0] / l, w[1] / l, w[2] / l); z.push(zone, limb, 0); if (i < q && j < m) { const a = k + i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) } } }
  loft([[0.838, 0.07, 0.085, 0, -0.006], [0.87, 0.13 * hip, 0.112, 0, -0.008], [0.9, 0.158 * hip, 0.115, 0, -0.008], [0.95, 0.155 * hip, 0.108, 0, -0.006], [1.0, 0.12 * wa, 0.09]], 2, 0)
  loft([[0.885, 0.17 * hip, 0.12, 0, -0.004], [0.9, 0.178 * hip, 0.127, 0, -0.004], [0.98, 0.163 * (fem ? 0.95 : 1), 0.117], [1.08, 0.15 * wa, 0.108], [1.2, 0.163 * (fem ? 0.9 : 1), fem ? 0.128 : 0.12, 0, 0.008], [1.3, 0.178 * sh, 0.122, 0, 0.006], [1.38, 0.19 * sh, 0.106], [1.425, 0.172 * sh, 0.092, 0, -0.004], [1.455, 0.115 * sh, 0.08, 0, -0.006], [1.478, 0.07, 0.066, 0, -0.002], [1.482, 0.052, 0.052]], 1, 0)
  loft([[1.42, 0.055, 0.056, 0, -0.004], [1.5, 0.05, 0.053, 0, 0.004], [1.55, 0.052, 0.058, 0, 0.012]], 0, 9, Math.max(4, n > 6 ? n - 2 : n))
  const hn = n > 4 ? Math.max(9, n) : 6
  ball([0, 1.628, 0.02], [0.08, 0.121, 0.098], 0, 9, (P, d) => { const j = d[1] < 0 ? 1 + d[1] * 0.3 : 1; return [P[0] * j, P[1], P[2] - (d[1] < -0.2 && d[2] < 0 ? d[1] * d[2] * 0.05 : 0)] }, hn, n > 4 ? 8 : 5)
  if (n > 7) { ball([0, 1.622, 0.116], [0.012, 0.022, 0.018], 0, 9, (P, d) => [P[0] * (1 - d[1] * 0.35), P[1], P[2] - d[1] * 0.006], 7, 5); for (const s of [-1, 1]) ball([s * 0.08, 1.625, 0.012], [0.008, 0.027, 0.017], 0, 9, null, 6, 4) }
  // pelo: casquete con volumen, con la línea de nacimiento sobre la frente y patillas
  ball([0, 1.642, 0.006], [0.09, fem ? 0.126 : 0.123, 0.108], 3, 9, (P, d) => { const front = d[2] > 0.1 ? 0.34 + 0.12 * Math.min(1, d[2]) - 0.25 * Math.abs(d[0]) : -0.42 - (fem ? 0.3 : 0); if (d[1] >= front) return P; const y = 1.642 + front * 0.123, k = 0.8; return [P[0] * k, Math.max(P[1], y - 0.012), (P[2] - 0.006) * k] }, n > 4 ? Math.max(12, n + 4) : 7, n > 4 ? 10 : 6)
  if (fem) loft([[1.72, 0.07, 0.05, 0, -0.04], [1.62, 0.094, 0.056, 0, -0.05], [1.52, 0.1, 0.05, 0, -0.064], [1.42, 0.094, 0.036, 0, -0.092], [1.34, 0.066, 0.018, 0, -0.106], [1.33, 0.02, 0.01, 0, -0.106]], 3, 9)
  for (const s of [-1, 1]) {
    const L = s < 0 ? 0 : 1, lx = s * 0.086 * hip, ax = s * 0.188 * sh, am = Math.max(4, n > 6 ? n - 2 : n)
    loft([[0.95, 0.05, 0.07, lx, -0.004], [0.9, 0.082, 0.108, lx, -0.008], [0.8, 0.087, 0.1, lx, -0.004], [0.68, 0.077, 0.087, lx, 0], [0.56, 0.063, 0.071, lx, 0.004], [0.49, 0.058, 0.067, lx, 0.006], [0.42, 0.055, 0.064, lx, -0.002], [0.32, 0.055, 0.065, lx, -0.013], [0.2, 0.048, 0.055, lx, -0.01], [0.09, 0.05, 0.058, lx, -0.004], [0.075, 0.03, 0.04, lx, -0.004]], 2, 1 + L)
    ball([lx * 1.04, 0.05, 0.036], [0.05, 0.056, 0.13], 4, 1 + L, (P, d) => [P[0] * (1 + 0.02 * d[2]), Math.max(0.004, P[1] - Math.max(0, d[2]) * 0.014), P[2]], n > 4 ? Math.max(8, n) : 5, n > 4 ? 5 : 3)
    loft([[1.445, 0.012, 0.02, ax * 0.86, -0.004], [1.43, 0.036, 0.048, ax * 0.95, -0.004], [1.39, 0.05, 0.057, ax * 1.06, -0.002], [1.31, 0.05, 0.057, ax * 1.13, 0], [1.21, 0.043, 0.049, ax * 1.18, 0], [1.14, 0.039, 0.044, ax * 1.21, 0.002], [1.06, 0.038, 0.041, ax * 1.24, 0.006], [0.94, 0.03, 0.033, ax * 1.27, 0.014], [0.885, 0.027, 0.031, ax * 1.28, 0.018], [0.88, 0.018, 0.022, ax * 1.28, 0.018]], 1, 5 + L, am)
    ball([ax * 1.29, 0.838, 0.026], [0.02, 0.058, 0.036], 0, 5 + L, (P, d) => [P[0], P[1], P[2] + (d[1] < 0 ? -d[1] * 0.008 : 0)], am, n > 4 ? 5 : 3)
    if (n > 7) ball([ax * 1.29 - s * 0.006, 0.862, 0.058], [0.012, 0.032, 0.013], 0, 5 + L, null, 5, 4)
  }
  { const x = 0.188 * sh * 1.29 - 0.03, k = p.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const e of [0, 1]) { p.push(x + (e - 0.5) * 0.012, 0.8 + v * 0.075, 0.055 + u * 0.038); nn.push(e * 2 - 1, 0, 0); z.push(8, 6, 0) } ix.push(k, k + 2, k + 4, k, k + 4, k + 6, k + 1, k + 5, k + 3, k + 1, k + 7, k + 5) }
  // mochila: caja redondeada con dos tirantes
  const box = ([cx, cy, cz], [w, h, d]) => ball([cx, cy, cz], [w, h, d], 5, 0, (P, q) => { const f = (v) => Math.sign(v) * Math.min(1, Math.abs(v) * 1.45); return [cx + f(q[0]) * w, cy + f(q[1]) * h, cz + f(q[2]) * d] }, n > 4 ? Math.max(8, n) : 5, n > 4 ? 6 : 4)
  box([0, 1.22, -0.185], [0.135, 0.2, 0.075]); if (n > 7) { box([0, 1.13, -0.268], [0.1, 0.085, 0.022]); for (const s of [-1, 1]) box([s * 0.1 * sh, 1.31, 0.1], [0.02, 0.13, 0.022]) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('aZ', new T.Float32BufferAttribute(z, 3)); g.setIndex(ix); return g
}

// iA: fase, amplitud del paso, sentado, postura · iB: giro de cabeza, brazos en alto, mochila, estilo de ropa
const POSE = `attribute vec3 aZ;attribute vec4 iA,iB;
void rx(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);p.y-=y;p.z-=z;p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);p.y+=y;p.z+=z;}
void rz(inout vec3 p,inout vec3 n,float x,float y,float a){float c=cos(a),s=sin(a);p.x-=x;p.y-=y;p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y);n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);p.x+=x;p.y+=y;}
void person(inout vec3 p,inout vec3 n){
 float L=aZ.y,ph=iA.x,am=iA.y,sit=iA.z,up=iB.y;int ps=int(iA.w+.5);
 if(aZ.x>4.5&&aZ.x<5.5&&iB.z<.5){p=vec3(0.,1.2,0.);}
 float sd=mod(L,2.)>.5?-1.:1.,q=ph+(sd>0.?3.14159:0.),idle=sin(ph*.35)*(1.-min(1.,am*3.));
 if(aZ.x>7.5&&(ps!=1||up<.4)){p=vec3(sd*.2,1.2,0.);}
 float y0=p.y;
 if(L>.5&&L<2.5){
  float th=-am*sin(q)-.08*am,kn=am*(1.25*max(0.,sin(q+2.2))+.12);th=mix(th,-1.5,sit);kn=mix(kn,1.44+.1*sd,sit);
  rx(p,n,.49,-.01,kn*smoothstep(.565,.425,y0));rx(p,n,.89,-.01,th*smoothstep(.985,.80,y0));
 }else if(L>4.5&&L<6.5){
  float sx=sd*.19,a=am*.8*sin(q)+.04,e=-.2-am*.6,o=sd*.03;
  if(ps==3){a=-.42;e=-1.55;o=-sd*.12;}
  if(ps==1){float w=sd>0.?1.:.35;a=mix(a,-.8*w-.1,up);e=mix(e,-1.7*w,up);o=mix(o,-sd*.26*w,up);}
  if(ps==2){float w=.18*sin(ph*2.6+sd);a=mix(a,-2.75+w,up);e=mix(e,-.35+w,up);o=mix(o,sd*.28,up);}
  if(ps==4&&sd>0.){a=mix(a,-1.5+.5*sin(ph*2.),up);e=mix(e,-.1,up);}
  if(ps==5){a=mix(a,-2.2,up);e=mix(e,-1.83,up);o=mix(o,-sd*.3,up);}
  float rest=sit*(1.-up*(ps==1?1.:0.));a=mix(a,-.3,rest);e=mix(e,-1.02,rest);o=mix(o,-sd*.1,rest);
  float sw=smoothstep(1.47,1.35,y0);rx(p,n,1.145,0.,e*smoothstep(1.225,1.075,y0));rx(p,n,1.4,0.,a*sw);rz(p,n,sx,1.4,o*sw);
 }else if(L>8.5){float c=cos(iB.x),s=sin(iB.x);p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);rx(p,n,1.5,0.,.16*up*(ps==1?1.:0.)+.06*sit);}
 if(L<.5||L>4.5){rx(p,n,.9,0.,.05*am+max(0.,am-.62)*.35+idle*.012);p.x+=idle*.012*(p.y-.9);}
 p.y+=am*.035*abs(cos(ph))-am*.02-sit*.36;
}
`
function material() {
  const m = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.75 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = POSE + 'attribute vec3 c0,c1,c2,c3;varying vec3 vL,vC;varying vec2 vZ;varying vec3 vS,vK;varying float vM;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 pP=position,objectNormal=normal;person(pP,objectNormal);vL=position;vZ=vec2(aZ.x,iB.w);vS=c1;
 float zn=aZ.x,st=iB.w;bool longS=mod(st,2.)>.5,shorts=mod(floor(st/2.),2.)>.5;
 vC=zn<.5?c0:zn<1.5?c1:zn<2.5?c2:zn<3.5?c3:zn<4.5?mix(vec3(.05),vec3(.40),step(.5,fract(c2.r*37.+c1.g*11.))):zn<5.5?c1.bgr*.35+vec3(.02,.025,.035):vec3(.012);
 vK=c0;vM=aZ.y;vL.z=aZ.y>8.5||aZ.y<.5?vL.z:-1.;`).replace('#include <begin_vertex>', 'vec3 transformed=pP;')
    s.fragmentShader = 'varying vec3 vL,vC,vS,vK;varying vec2 vZ;varying float vM;\n' + s.fragmentShader.replace('#include <color_fragment>', `
{vec3 c=vC;vec3 p=vL;int z=int(vZ.x+.5);float st=floor(vZ.y/4.+.01);
 if(z==0&&p.y>1.5&&p.z>.03){vec2 e=vec2(abs(p.x)-.0325,p.y-1.642);float eye=1.-smoothstep(.75,1.15,length(e/vec2(.0135,.0062)));c=mix(c,c*.72,1.-smoothstep(.6,1.5,length(e/vec2(.021,.014))));c=mix(c,vec3(.46,.44,.41),eye);c=mix(c,vec3(.03,.02,.015),(1.-smoothstep(.0046,.0062,length(e)))*eye);c=mix(c,vec3(.03,.02,.018),(1.-smoothstep(.0008,.0022,abs(e.y-.0062+e.x*e.x*26.)))*step(abs(e.x),.0145)*.8);c=mix(c,vec3(.05,.035,.025),(1.-smoothstep(.7,1.2,abs(e.y-.0185+e.x*e.x*12.+e.x*.1)/.0036))*step(abs(e.x),.0165)*.6);c=mix(c,c*vec3(.78,.55,.53),1.-smoothstep(.6,1.2,length(vec2(p.x,p.y-1.574)/vec2(.0235,.0075))));c*=1.-.4*(1.-smoothstep(.0008,.002,abs(p.y-1.5745-p.x*p.x*3.)))*step(abs(p.x),.021);c*=1.-.22*(1.-smoothstep(.6,1.4,length(vec2(p.x,p.y-1.52)/vec2(.06,.02))));}
 float fl=vZ.y;bool lng=mod(fl,2.)>.5,srt=mod(floor(fl/2.),2.)>.5;
 if(z==1&&vM>4.&&!lng&&p.y<1.215){z=0;c=vK*(1.-.35*smoothstep(1.195,1.215,p.y));}if(z==2&&vM>.5&&srt&&p.y<.53){z=0;c=vK*(1.-.35*smoothstep(.505,.53,p.y));}
 if(z==1){
  float fold=sin(p.y*46.+sin(p.x*31.)*2.+p.z*20.)*.5+.5;c*=.88+.14*fold;
  if(st==1.){float k=smoothstep(.40,.46,abs(fract(p.y*17.)-.5));c=mix(c,vec3(.62),k*.8);}
  if(st==2.&&z==1&&p.z>.02){float o=smoothstep(.028+max(0.,p.y-1.2)*.12,.034+max(0.,p.y-1.2)*.12,abs(p.x));c=mix(vec3(.55),c,o);c*=1.-.45*(1.-smoothstep(.0,.006,abs(abs(p.x)-.04-max(0.,p.y-1.2)*.12)));}
  if(st==3.&&z==1&&p.z>0.&&abs(p.x)<.062&&abs(p.y-1.29)<.03)c=mix(c,vec3(.7),.75*step(.3,fract(p.x*32.+floor(p.y*40.)*.37))*step(.35,fract(p.y*40.)));
  if(st==4.){float b=step(abs(p.y-1.08),.028)+step(abs(p.y-1.22),.028);c=mix(c,vec3(.75),min(1.,b));}
  if(z==1&&p.y<.915)c*=.7;
 }
 if(z==2){c*=.9+.14*sin(p.y*38.+p.x*60.);c*=.82+.18*smoothstep(.05,.3,p.y);}
 if(z==3)c*=.7+.6*fract(sin(floor(atan(p.x,p.z)*26.))*43.7);
 diffuseColor.rgb*=c;}`)
  }
  m.customProgramCacheKey = () => 'persona'; return m
}
function shadow() { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = (s) => { s.vertexShader = POSE + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,nD=normal;person(transformed,nD);') }; m.customProgramCacheKey = () => 'personaS'; return m }

const SKIN = [0xe0ac8a, 0xd49b78, 0xc68863, 0xeab99a, 0xa86f4c, 0x7a4a30, 0x55331f, 0xdba583].map(hex), HAIR = [0x17110d, 0x2a1b12, 0x3b2616, 0x5a3a1e, 0x8a6236, 0xb08a50, 0x0c0b0b, 0x6b2f1a].map(hex)
const TOP = [0xe4e2dc, 0x1a1c20, 0x22314f, 0x7a1f22, 0x3d5a45, 0xc9b48a, 0x8c97a3, 0x52718f, 0xb5562f, 0xd3a53a, 0x5b4569, 0x2d6e6a, 0xc88a8f, 0x34363b].map(hex), LOW = [0x20283a, 0x2f3f5c, 0x4b5f7d, 0x17181b, 0x4a463f, 0x8c7d63, 0x6b7482].map(hex)
const CAP = [90, 160, 260], NEAR = 24, MID = 62, FAR = 190, wrap = (a) => a - 6.283185 * Math.round(a / 6.283185)

// Gestiona a todas las personas: solo se dibujan las cercanas y se apartan cuando un coche se les viene encima.
export function people(scene, H) {
  const mat = material(), dep = shadow(), list = [], r = rng(515), sets = [0, 1].map((f) => [12, 6, 4].map((n, l) => {
    const g = body(f === 1, n), m = new T.InstancedMesh(g, mat, CAP[l]); m.customDepthMaterial = dep; m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = true; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.at = ['iA', 'iB', 'c0', 'c1', 'c2', 'c3'].map((k, i) => { const a = new T.InstancedBufferAttribute(new Float32Array(CAP[l] * (i < 2 ? 4 : 3)), i < 2 ? 4 : 3); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a }); scene.add(m); return m
  }))
  const pick = (a) => a[Math.floor(r() * a.length)]
  const add = (o) => {
    const p = { x: 0, z: 0, y: 0, yaw: 0, ox: 0, oz: 0, ph: r() * 6.28, amp: 0, sit: 0, pose: 0, up: 0, look: 0, react: 0, fem: r() < 0.5 ? 1 : 0, h: 0.95 + r() * 0.1, skin: pick(SKIN), hair: pick(HAIR), top: pick(TOP), low: pick(LOW), bag: r() < 0.45 ? 1 : 0, run: 0, ...o }
    const longS = r() < 0.55, st = p.style ?? [0, 0, 0, 2, 2, 3, 3, 0, 2, 1][Math.floor(r() * 10)]; p.st = (longS || st === 2 ? 1 : 0) + (!p.vest && r() < 0.28 ? 2 : 0) + st * 4; if (p.vest) { p.top = hex(0xd9e021); p.st = 1 + 16; p.bag = 0; p.low = hex(0x1d2433) } if (p.fem) p.h *= 0.945
    list.push(p); return p
  }
  let t = 0
  const tick = (dt, cam, car) => {
    dt = Math.min(dt, 0.05); t += dt; const cnt = [[0, 0, 0], [0, 0, 0]], c = car?.p, v = car?.v, sp = v ? Math.hypot(v[0], v[2]) : 0, vx = sp > 0.5 ? v[0] / sp : 0, vz = sp > 0.5 ? v[2] / sp : 0
    for (const p of list) {
      if (p.only !== undefined && p.only !== api.mode) continue
      // andar por el recorrido aunque no se vea; es barato y así nunca aparecen parados
      if (p.path) {
        const w = p.path, calm = p.run > 0 ? 0 : 1; p.u += p.dir * p.v * dt * calm; if (p.u > w.L - 0.5) { p.u = w.L - 0.5; p.dir = -1 } else if (p.u < 0.5) { p.u = 0.5; p.dir = 1 }
        const k = Math.min(w.n - 2, Math.floor(p.u / w.d)), f = p.u / w.d - k, a = k * 3, q = w.q, dx = q[a + 3] - q[a], dz = q[a + 5] - q[a + 2], l = Math.hypot(dx, dz) || 1
        p.x = q[a] + dx * f - (dz / l) * p.lat; p.z = q[a + 2] + dz * f + (dx / l) * p.lat; p.y = q[a + 1] + (q[a + 4] - q[a + 1]) * f
        p.goal = Math.atan2(dx * p.dir, dz * p.dir); p.ph += (p.v * dt * 4.1) / p.h
      } else p.ph += dt * (1.4 + p.h)
      const X = p.x + p.ox, Z = p.z + p.oz, ex = X - cam.x, ez = Z - cam.z, d2 = ex * ex + ez * ez; if (d2 > FAR * FAR) { p.ox = p.oz = p.run = 0; continue }
      let amp = p.path ? 0.36 + p.v * 0.1 : 0, yaw = p.goal ?? p.yaw, look = 0, up = p.pose === 1 && p.keep ? 1 : 0
      if (c) {
        const rx = X - c[0], rz = Z - c[2], dc = Math.hypot(rx, rz), along = rx * vx + rz * vz, side = rx * -vz + rz * vx, seen = dc < 55 && sp > 2
        if (seen) look = Math.max(-1.15, Math.min(1.15, wrap(Math.atan2(-rx, -rz) - p.face)))
        if (seen && dc < 34 && p.pose && p.pose !== 3) up = 1
        // si la trayectoria del coche pasa por su sitio, sale corriendo hacia el lado libre
        const danger = sp > 1.5 && along > -2.6 && along < 3 + sp * 1.15 && Math.abs(side) < 2.3
        if (danger) p.run = 0.7
        if (p.run > 0 && dc < 45) { const s = side >= 0 ? 1 : -1, V = Math.abs(side) < 3.4 ? 5.6 : 0; if (V) { p.ox += -vz * s * V * dt; p.oz += vx * s * V * dt; amp = 0.95; yaw = Math.atan2(-vz * s, vx * s); p.ph += dt * 11; up = 0; if (p.sit) p.rise = 1 } }
        // nunca llega a haber atropello: el cuerpo queda siempre fuera de la carrocería
        if (dc < 3) { const m = 1.55; if (Math.abs(along) < 2.7 && Math.abs(side) < m) { const s = side >= 0 ? 1 : -1, e = m - Math.abs(side), nx = sp > 0.5 ? -vz * s : rx / (dc || 1), nz = sp > 0.5 ? vx * s : rz / (dc || 1); p.ox += nx * e; p.oz += nz * e } }
      }
      p.run = Math.max(0, p.run - dt); const away = Math.hypot(p.ox, p.oz)
      if (!p.run && away > 0.02) { const g = Math.min(away, 1.15 * dt); if (!c || Math.hypot(p.x - c[0], p.z - c[2]) > 4 || sp > 3) { p.ox -= (p.ox / away) * g; p.oz -= (p.oz / away) * g; if (!p.path) { amp = 0.42; yaw = Math.atan2(-p.ox, -p.oz); p.ph += dt * 4 } } } else if (away <= 0.02) p.rise = 0
      const e = 1 - Math.exp(-dt * 7); p.amp += (amp - p.amp) * e; p.face += wrap(yaw - p.face) * e; p.look += (look - p.look) * e * 0.8; p.up += (up - p.up) * e * 0.7; const sit = p.sit && !p.rise ? 1 : 0; p.sitN = (p.sitN ?? sit) + (sit - (p.sitN ?? sit)) * e
      const l = d2 < NEAR * NEAR ? 0 : d2 < MID * MID ? 1 : 2, m = sets[p.fem][l], i = cnt[p.fem][l]; if (i >= CAP[l]) continue; cnt[p.fem][l]++
      const y = away > 0.3 ? Math.max(p.y - 0.12, H(X, Z) + (p.y - H(p.x, p.z))) : p.y, s = p.h, cs = Math.cos(p.face) * s, sn = Math.sin(p.face) * s, M = m.instanceMatrix.array, o = i * 16
      M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = p.x + p.ox; M[o + 13] = y; M[o + 14] = p.z + p.oz; M[o + 15] = 1
      const A = m.at; A[0].setXYZW(i, p.ph % 628.3185, p.amp, p.sitN, p.pose); A[1].setXYZW(i, p.look, p.up, p.bag, p.st); A[2].setXYZ(i, ...p.skin); A[3].setXYZ(i, ...p.top); A[4].setXYZ(i, ...p.low); A[5].setXYZ(i, ...p.hair)
    }
    sets.forEach((q, f) => q.forEach((m, l) => { m.count = cnt[f][l]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; for (const a of m.at) a.needsUpdate = true }))
  }
  const api = { mode: 0, add: (o) => { const p = add(o); p.face = p.yaw; return p }, tick, list, sets, r }
  return api
}
