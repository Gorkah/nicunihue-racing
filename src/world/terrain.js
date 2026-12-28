import * as T from '../../lib/three.module.js'
import { X0, Z0, X1, Z1 } from './road.js'
import { noise, NOISE } from './util.js'
const F0 = -16384, FS = 240, FN = 129
export class Terrain {
  constructor(gb, nb, fb, road) {
    this.road = road; const h = new Int32Array(gb, 0, 2); this.nx = h[0]; this.nz = h[1]; const N = this.nx * this.nz
    this.g = new Uint16Array(gb, 8, N); this.can = new Uint8Array(gb, 8 + N * 2, N); this.far = new Uint16Array(fb)
    this.tw = Math.floor((X1 - X0) / 64); this.th = Math.floor((Z1 - Z0) / 64); this.tiles = new Array(this.tw * this.th)
    const dv = new DataView(nb), n = dv.getInt32(0, true); let o = 4
    for (let k = 0; k < n; k++) { const i = dv.getUint16(o, true), j = dv.getUint16(o + 2, true); this.tiles[i + j * this.tw] = new Uint16Array(nb.slice(o + 4, o + 4 + 33 * 33 * 2)); o += 4 + 33 * 33 * 2 }
    this.pr = [0, 1, 2, 3, 4, 5].map(() => ({}))
  }
  // relieve sin carretera
  raw(x, z) {
    const a = (x - X0) / 64, b = (z - Z0) / 64, i = Math.floor(a), j = Math.floor(b)
    if (i < 0 || j < 0 || i >= this.tw || j >= this.th) return this.farH(x, z)
    const t = this.tiles[i + j * this.tw]; let u, v, w, g, k
    if (t) { g = t; w = 33; u = (a - i) * 32; v = (b - j) * 32; k = 0 } else { g = this.g; w = this.nx; u = (x - X0) / 8; v = (z - Z0) / 8 }
    const p = Math.min(w - 2, Math.floor(u)), q = Math.floor(v); u -= p; v -= q; k = p + q * w
    if (!t && k + w + 1 >= g.length) return g[k] / 50
    return ((g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + w] * (1 - u) + g[k + w + 1] * u) * v) / 50
  }
  farH(x, z) { let u = Math.max(0, Math.min(FN - 1.001, (x - F0) / FS)), v = Math.max(0, Math.min(FN - 1.001, (z - F0) / FS)); const i = u | 0, j = v | 0, k = i + j * FN, f = this.far; u -= i; v -= j; return ((f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + FN] * (1 - u) + f[k + FN + 1] * u) * v) / 50 - 20 }
  height(x, z, slot = 5) {
    const r = this.road.project(x, z, this.pr[slot])
    const ring = this.road.ringAt(x,z)
    r.ring = !!ring
    if (ring) return ring.y
    if (r.d > 40) return this.raw(x, z)
    const hw = this.road.lerp(this.road.w, r.i, r.f) / 2, a = Math.abs(r.u)
    return a < hw + 3.2 ? this.road.height(r.i, r.f, r.u) : this.raw(x, z)
  }
  ground(x, z, g, slot) {
    const h = this.height(x, z, slot), r = this.pr[slot], e = 0.35, hx = this.height(x + e, z, 5), hz = this.height(x, z + e, 5)
    let nx = (h - hx) / e, nz = (h - hz) / e; const l = 1 / Math.hypot(nx, 1, nz); g.h = h; g.n[0] = nx * l; g.n[1] = l; g.n[2] = nz * l
    if (r.ring) g.surf = 0
    else if (r.d > 7 && this.paved?.(x, z)) g.surf = 0
    else if (r.d < 40) { const hw = this.road.lerp(this.road.w, r.i, r.f) / 2, a = Math.abs(r.u); g.surf = a < hw + 0.15 ? 0 : a < hw + 1.3 ? 1 : 2 } else g.surf = 2
    // textura fina del firme para suspensión y sonido
    const rg = [0.0011, 0.006, 0.02][g.surf]
    g.bump = rg * (Math.sin(x * 5.1 + z * 2.3) + Math.sin(z * 7.7 - x * 3.1) * 0.7 + Math.sin(x * 1.3 + z * 1.9) * 1.6)
    return g
  }
  build(scene, tex) {
    this.mat = material(tex, false); this.farMat = material(tex, true); const { nx, nz, tw } = this
    const mk = (p, idx, mat, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m }
    const G = (i, j) => (this.g[i + j * nx] / 50 + this.can[i + j * nx] / 6)
    for (let cj = 0; cj < nz - 1; cj += 64) for (let ci = 0; ci < nx - 1; ci += 64) {
      const w = Math.min(64, nx - 1 - ci), h = Math.min(64, nz - 1 - cj), p = [], idx = []
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) p.push(X0 + (ci + i) * 8, G(ci + i, cj + j), Z0 + (cj + j) * 8)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (this.tiles[Math.floor((ci + i) / 8) + Math.floor((cj + j) / 8) * tw]) continue; const a = i + j * (w + 1); idx.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2) }
      if (idx.length) mk(p, idx, this.mat)
    }
    this.nearMeshes = []
    for (let j = 0; j < this.th; j++) for (let i = 0; i < tw; i++) {
      const t = this.tiles[i + j * tw]; if (!t) continue
      const p = [], idx = [], nb = (a, b) => a < 0 || b < 0 || a >= tw || b >= this.th || !this.tiles[a + b * tw]
      const L = nb(i - 1, j), R = nb(i + 1, j), U = nb(i, j - 1), D = nb(i, j + 1)
      for (let b = 0; b < 33; b++) for (let a = 0; a < 33; a++) {
        let y = t[a + b * 33] / 50; const gi = i * 8, gj = j * 8 // cose el borde con la malla gruesa
        if ((a === 0 && L) || (a === 32 && R)) { const f = b / 4, k = Math.min(7, f | 0), I = gi + a / 4; y = G(I, gj + k) * (1 - f + k) + G(I, gj + k + 1) * (f - k) } else if ((b === 0 && U) || (b === 32 && D)) { const f = a / 4, k = Math.min(7, f | 0), J = gj + b / 4; y = G(gi + k, J) * (1 - f + k) + G(gi + k + 1, J) * (f - k) }
        p.push(X0 + i * 64 + a * 2, y, Z0 + j * 64 + b * 2)
      }
      for (let b = 0; b < 32; b++) for (let a = 0; a < 32; a++) { const k = a + b * 33; idx.push(k, k + 33, k + 1, k + 1, k + 33, k + 34) }
      this.nearMeshes.push(mk(p, idx, this.mat))
    }
    // horizonte
    const p = [], idx = []; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = F0 + i * FS, z = F0 + j * FS, inn = x > X0 - 10 && x < X1 + 10 && z > Z0 - 10 && z < Z1 + 10; p.push(x, Math.max(-1, this.far[i + j * FN] / 50 - 20) - (inn ? 60 : 4), z) }
    for (let j = 0; j < FN - 1; j++) for (let i = 0; i < FN - 1; i++) { const x = F0 + i * FS, z = F0 + j * FS; if (x > X0 + 250 && x < X1 - 500 && z > Z0 + 250 && z < Z1 - 500) continue; const k = i + j * FN; idx.push(k, k + FN, k + 1, k + 1, k + FN, k + FN + 1) }
    mk(p, idx, this.farMat)
  }
}
// Suelos del campus: el mapa de OSM separa asfalto (R), losa (G) y césped (B); el resto toma el tono seco o de pinar de la ortofoto
const SOLS = `uniform sampler2D sM,aS;uniform vec4 sB;
${NOISE}vec3 campus(vec2 p,float up,vec3 sharp,vec3 soft,vec3 wild,vec3 grd,float d){
 vec2 q=(p-sB.xy)/sB.zw;vec3 k=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?vec3(0.):texture2D(sM,vec2(q.x,1.-q.y)).rgb;
 float px=fwidth(p.x)+fwidth(p.y),e=.05+min(.4,px*.35),jag=(vn(p*2.3)-.5)*.10;k=smoothstep(vec3(.5-e),vec3(.5+e),k+vec3(jag*.4,jag*.5,jag*2.));k*=smoothstep(.86,.93,up);
 float lum=dot(soft,vec3(.33)),pine=1.-smoothstep(.045,.105,lum),fine=vn(p*9.)*.5+vn(p*23.)*.5,big=vn(p*.11)*.6+vn(p*.37)*.4,blade=mix(.55+.9*vn(p*vec2(41.,17.))*(.5+vn(p.yx*vec2(37.,13.)+7.)),1.,smoothstep(.02,.12,px));
 vec3 straw=mix(min(soft,vec3(.36))*vec3(.74,.71,.58),vec3(.160,.146,.066),.6)*(.60+.5*big)*blade*mix(vec3(1.),grd,.25);
 vec3 litter=vec3(.105,.075,.046)*(.7+.6*big)*mix(vec3(1.),grd,.75);
 float gv=smoothstep(.0,.05,soft.g-max(soft.r,soft.b)*.93)*.8;gv=max(gv,.55*smoothstep(.42,.66,vn(p*.09+11.)*.7+vn(p*.9)*.3));straw=mix(straw,vec3(.085,.115,.036)*(.6+.8*big)*blade,gv*(1.-pine));
 vec3 c=mix(straw,litter,pine);c=mix(c,vec3(.160,.122,.078)*(.7+.5*big)*mix(vec3(1.),grd,.6),smoothstep(.58,.78,vn(p*.21+3.))*.55);
 float wet=smoothstep(.02,.07,soft.g-soft.r*.9);vec3 lawn=mix(vec3(.165,.15,.066),vec3(.066,.105,.028),clamp(.38+wet*.6+.35*(big-.5),0.,1.))*(.7+.6*big)*blade;
 c=mix(c,lawn,k.b*(1.-pine*.7));
 float ag=textureLod(aS,vec2(.5),12.).g;vec3 tar=vec3(.135,.133,.130)*mix(1.,texture2D(aS,p*.4).g/ag,.5)*(.78+.42*big)*(.93+.14*fine);float cr=abs(vn(p*.8+2.*vn(p*.5))-.5);tar*=1.-.3*(1.-smoothstep(0.,.012+px*.3,cr))*smoothstep(.5,.7,vn(p*.06));
 vec2 s=p/.4,g=abs(fract(s)-.5),id=floor(s);float j=smoothstep(.5-.018-px*1.3,.5-.006,max(g.x,g.y))*(1.-smoothstep(.05,.3,px));
 vec3 slab=vec3(.36,.335,.29)*(.9+.2*hh(id))*(.8+.4*big)*(.92+.16*fine);slab=mix(slab,vec3(.10,.09,.075),j*.75);slab*=1.-.25*smoothstep(.62,.8,vn(p*.7));
 // borde de tierra y hojas arrastradas sobre lo pavimentado
 float dirt=smoothstep(.55,.85,vn(p*.45)*.6+vn(p*2.1)*.4)*.4;tar=mix(tar,litter*1.3,dirt*.6);slab=mix(slab,litter*1.5,dirt*.5);
 c=mix(c,slab,k.g);c=mix(c,tar,k.r);hardK=max(k.r,k.g);
 return mix(c,wild,rockK*(1.-hardK));}
`
// Ortofoto real + detalle de cerca + roca en los taludes
export function material(tex, far, ribbon) {
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.55 }), sols = !far && tex.sols
  if (ribbon) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1 }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { o0: { value: tex.orto[0] }, o1: { value: tex.orto[1] }, o2: { value: tex.orto[2] }, o3: { value: tex.orto[3] }, oF: { value: tex.far }, dG: { value: tex.floor }, dR: { value: tex.rock }, nG: { value: tex.floorN }, nR: { value: tex.rockN } })
    if (sols) noise(s)
    if (sols) Object.assign(s.uniforms, { sM: { value: sols.map }, sB: { value: new T.Vector4(...sols.box) }, aS: { value: tex.asphalt } })
    s.vertexShader = 'varying vec3 wP;varying vec3 wN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz;wN=normal;')
    s.fragmentShader = `varying vec3 wP;varying vec3 wN;uniform sampler2D o0,o1,o2,o3,oF,dG,dR,nG,nR;float rockK,nearK,hardK=0.;
${sols ? SOLS : ''}vec3 orto(vec2 p,float b){vec2 g=(p-vec2(${X0}.,${Z0}.))/vec2(${X1 - X0}.,${Z1 - Z0}.);vec2 dx=dFdx(g)*b,dy=dFdy(g)*b;vec2 q=g*2.;vec2 c=floor(q);vec2 f=clamp(q-c,.0006,.9994);f.y=1.-f.y;dx*=2.;dy*=2.;
 if(g.x<0.||g.y<0.||g.x>1.||g.y>1.)return texture2D(oF,vec2((p.x+16384.)/30720.,1.-(p.y+16384.)/30720.)).rgb;
 if(c.y<.5)return c.x<.5?textureGrad(o0,f,dx,dy).rgb:textureGrad(o1,f,dx,dy).rgb;return c.x<.5?textureGrad(o2,f,dx,dy).rgb:textureGrad(o3,f,dx,dy).rgb;}
` + s.fragmentShader.replace('#include <map_fragment>', far ? `{vec3 c=texture2D(oF,vec2((wP.x+16384.)/30720.,1.-(wP.z+16384.)/30720.)).rgb;${tex.sols ? 'float l=dot(c,vec3(.33));diffuseColor.rgb=mix(min(c,vec3(.30)),vec3(min(l,.26))*vec3(.92,1.,.78),.55)*.62;' : 'diffuseColor.rgb=min(c,vec3(.6))*.72;'}}` : `
{float d=length(cameraPosition-wP);nearK=1.-smoothstep(20.,${ribbon ? '200.' : '130.'},d);vec3 N=normalize(wN);rockK=smoothstep(.80,.62,N.y+.10*texture2D(dG,wP.xz*.05).g);
vec3 sharp=orto(wP.xz,1.);vec3 soft=vec3(0.);for(int i=0;i<4;i++){float a=float(i)*1.57+.6;soft+=orto(wP.xz+vec2(cos(a),sin(a))*3.5,6.);}soft*=.25;vec3 soft0=soft;
float l=dot(soft,vec3(.33));soft=mix(soft,vec3(l)*vec3(1.2,1.0,.74),.5);soft=min(soft*.72+.01,vec3(.185,.155,.112));
vec3 g1=texture2D(dG,wP.xz*.31).rgb,g2=texture2D(dG,wP.zx*.043+.37).rgb;vec3 av=textureLod(dG,vec2(.5),12.).rgb;vec3 grd=min(g1/av,vec3(3.))*mix(vec3(1.),g2/av,.5);grd=mix(vec3(dot(grd,vec3(.3,.6,.1))),grd,.3);
vec3 near=soft*mix(vec3(1.),grd,.62);
vec2 uvR=abs(N.x)>abs(N.z)?wP.zy:wP.xy;float ra=textureLod(dR,vec2(.5),12.).g;vec3 rk=texture2D(dR,uvR*.19).rgb/ra*mix(.5,1.,texture2D(dR,uvR*.037).g/ra);near=mix(near,rk*vec3(.20,.155,.108),rockK);
${sols ? 'if(nearK>0.)near=campus(wP.xz,N.y,sharp,soft0,near,grd,d);' : ''}
${sols ? 'sharp=mix(min(sharp,vec3(.34)),min(sharp,vec3(.34))*vec3(.84,.92,.72),smoothstep(.0,.06,sharp.r-sharp.b))*.74;' : 'sharp=min(sharp,vec3(.45))*.74;'}diffuseColor.rgb=mix(sharp,near,${ribbon ? 'max(.75,nearK)' : 'nearK'});}`)
      .replace('#include <normal_fragment_maps>', far ? '' : `if(nearK>.02){vec3 N=normalize(wN);vec2 uvR=abs(N.x)>abs(N.z)?wP.zy:wP.xy;vec3 a=texture2D(nG,wP.xz*.31).xyz*2.-1.,b=texture2D(nR,uvR*.19).xyz*2.-1.;vec3 p=abs(N.x)>abs(N.z)?vec3(0.,b.y,b.x):vec3(b.xy,0.);vec3 w=normalize(N+mix(vec3(a.x,0.,-a.y)*.75,p*1.1,rockK)*nearK*(1.-hardK));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`)
  }
  m.customProgramCacheKey = () => 'terr' + far + ribbon + !!sols + !!tex.sols
  return m
}
