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
  fine(x, z) { const i = Math.floor((x - X0) / 64), j = Math.floor((z - Z0) / 64); return i >= 0 && i < this.tw && j >= 0 && !!this.tiles[i + j * this.tw] }
  // vacía la boca de un túnel en el relieve fino: `a` a cada lado del eje, `dins` metros hacia dentro y `fora` hacia fuera
  open(x, z, yaw, y, a, dins, fora) {
    const S = Math.sin(yaw), C = Math.cos(yaw), Y = Math.round(y * 50), R = a + dins + fora
    this.tiles.forEach((t, n) => {
      const i = X0 + (n % this.tw) * 64, j = Z0 + Math.floor(n / this.tw) * 64; if (x + R < i || x - R > i + 64 || z + R < j || z - R > j + 64) return
      for (let k = 0; k < t.length; k++) { const dx = i + (k % 33) * 2 - x, dz = j + Math.floor(k / 33) * 2 - z, s = dx * S + dz * C; if (Math.abs(dx * C - dz * S) < a && s > -dins && s < fora && t[k] > Y) t[k] = Y }
    })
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
  // suelo que tiene debajo algo que está a la altura `y`
  floor(x, z, slot, y) { const D = this.levels?.at(x, z, y + 0.7); return D ? this.levels.height(D, x, z) : this.height(x, z, slot) }
  roof(x, z, y) { return this.levels ? this.levels.roof(x, z, y) : 1e9 }
  // con `y` (altura de quien pregunta) se distingue si está sobre un tablero o debajo
  ground(x, z, g, slot, y) {
    const D = y !== undefined && this.levels?.at(x, z, y + 0.7)
    if (D) { this.levels.surface(D, x, z, g); g.surf = 0; g.bump = 0.0013 * (Math.sin(x * 5.1 + z * 2.3) + Math.sin(z * 7.7 - x * 3.1) * 0.7); return g }
    const h = this.height(x, z, slot), r = this.pr[slot], e = 0.35, hx = this.height(x + e, z, 5), hz = this.height(x, z + e, 5)
    let nx = (h - hx) / e, nz = (h - hz) / e; const l = 1 / Math.hypot(nx, 1, nz); g.h = h; g.n[0] = nx * l; g.n[1] = l; g.n[2] = nz * l
    if (r.ring) g.surf = 0
    else { const a = r.d < 40 ? Math.abs(r.u) - this.road.lerp(this.road.w, r.i, r.f) / 2 : 9; g.surf = a < 0.15 || ((r.d > 7 || this.road.side) && this.paved?.(x, z)) ? 0 : a < 1.3 ? 1 : 2 }
    if (g.surf && this.tourJoin?.(x,z)) g.surf = 0
    // textura fina del firme para suspensión y sonido
    const rg = [0.0011, 0.006, 0.02][g.surf]
    g.bump = rg * (Math.sin(x * 5.1 + z * 2.3) + Math.sin(z * 7.7 - x * 3.1) * 0.7 + Math.sin(x * 1.3 + z * 1.9) * 1.6)
    // peldaños de la Vila (el relieve va un poco más hondo para no asomar entre ellos): la rueda sube por la rampa media y nota cada escalón
    const q = this.steps; if (q && x > q[0] && x < q[1] && z > q[2] && z < q[3]) g.h += q[5] * Math.min(1, (x - q[0]) / 2, (q[1] - x) / 2), g.bump += 0.02 * Math.sin(((x - q[0]) / q[4]) * 6.283)
    return g
  }
  // La malla mide 2 m y un corte de roca sube en menos: sus triángulos asoman en pico por delante del talud que dibuja la carretera.
  // Devuelve cuánto hay que bajar cada vértice para que queden detrás. Solo cambia el dibujo; la física sigue con el relieve original.
  shave() {
    const R = this.road, o = {}, W = this.tw * 32 + 1, v = new Map(), tri = [], bad = [], P = [[1, 1, 8], [1, 8, 1], [8, 1, 1], [1, 4.5, 4.5], [4.5, 1, 4.5], [4.5, 4.5, 1], [0, 5, 5], [5, 0, 5], [5, 5, 0], [3.4, 3.3, 3.3]].map((q) => q.map((n) => n / 10))
    // cota de la franja en un punto, o infinito fuera de ella
    const top = (x, z) => { R.project(x, z, o); const r = Math.abs(o.u) - R.lerp(R.w, o.i, o.f) / 2; return r < 0 || r > 3.2 || o.s < 1 || o.s > R.L - 1 || R.ringAt(x, z, 1) ? 1e9 : R.height(o.i, o.f, o.u) - 0.03 }
    this.tiles.forEach((t, n) => { const i = (n % this.tw) * 32, j = Math.floor(n / this.tw) * 32; for (let b = 0; b < 33; b++) for (let a = 0; a < 33; a++) { const x = X0 + (i + a) * 2, z = Z0 + (j + b) * 2; if (R.project(x, z, o).d > 11) continue; const y = t[a + b * 33] / 50; v.set(i + a + (j + b) * W, [x, Math.min(y, top(x, z)), z, y]) } })
    for (const [k, a] of v) { const b = v.get(k + 1), c = v.get(k + W), d = v.get(k + W + 1); if (b && c) tri.push([a, c, b]); if (b && c && d) tri.push([b, c, d]) }
    const mix = (t, w, k) => t[0][k] * w[0] + t[1][k] * w[1] + t[2][k] * w[2]
    for (const t of tri) for (const w of P) { const h = top(mix(t, w, 0), mix(t, w, 2)); if (mix(t, w, 1) > h) bad.push([t, w, h, w[0] ** 2 + w[1] ** 2 + w[2] ** 2]) }
    // como los vértices solo bajan, lo que ya estaba detrás no vuelve a asomar: basta repasar los puntos malos
    for (let n = 0; n < 12; n++) for (const [t, w, h, q] of bad) { const e = mix(t, w, 1) - h; if (e > 0.004) for (let k = 0; k < 3; k++) t[k][1] -= (e / q) * w[k] }
    const dy = new Map(); for (const [k, a] of v) if (a[3] - a[1] > 0.005) dy.set(k, a[3] - a[1]); return dy
  }
  // La tierra no asoma por el asfalto de una calle: baja lo justo los vértices dibujados que quedan por encima de sus tiras, que llegan
  // como filas de puntos a lo ancho. Como en shave(), la física no cambia. Más de 0,8 m es la copa del bosque lejano, no tierra: se deja
  under(strips) {
    const W = this.tw * 32 + 1, y = new Map(), bad = [], H = 0.035
    const get = (i, j) => { const k = i + j * W; let v = y.get(k); if (v) return v; const q = this.at.get(Math.min(this.tw - 1, i >> 5) + (j >> 5) * this.tw); if (!q) return null; const a = i & 31, b = j & 31; y.set(k, (v = { i, j, y: q.p[(q.o + a + b * 33) * 3 + 1], h: 0, fix: (a === 0 && q.L) || (b === 0 && q.U) })); v.h = v.y; return v }
    for (const rows of strips) for (let n = 1; n < rows.length; n++) {
      const A = rows[n - 1], B = rows[n], l = Math.ceil(Math.hypot(B[0][0] - A[0][0], B[0][2] - A[0][2]) / 0.7) || 1
      for (let j = 1; j < A.length; j++) { const a = A[j - 1], b = A[j], c = B[j - 1], d = B[j], m = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.7) || 1
        for (let e = 0; e <= l; e++) for (let f = 0; f <= m; f++) {
          const u = f / m, v = e / l, w = u + v < 1, P = (k) => w ? a[k] * (1 - u - v) + b[k] * u + c[k] * v : c[k] * (1 - u) + b[k] * (1 - v) + d[k] * (u + v - 1), gx = (P(0) - X0) / 2, gz = (P(2) - Z0) / 2, i = Math.floor(gx), q = Math.floor(gz), s = gx - i, t = gz - q
          const p = s + t < 1 ? get(i, q) : get(i + 1, q + 1), r = get(i + 1, q), o = get(i, q + 1); if (!p || !r || !o) continue; const k = s + t < 1 ? [1 - s - t, s, t] : [s + t - 1, 1 - t, 1 - s], top = P(1) - H, up = p.y * k[0] + r.y * k[1] + o.y * k[2] - top; if (up > 0 && up < 0.8) bad.push([[p, r, o], k, top])
        }
        for (const [p, q, r] of [[a, b, c], [c, b, d]]) { // y los picos: los vértices de la malla que caen dentro del asfalto
          const D = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]), lo = (k, o) => Math.ceil((Math.min(p[k], q[k], r[k]) - o) / 2), hi = (k, o) => (Math.max(p[k], q[k], r[k]) - o) / 2; if (Math.abs(D) < 1e-3) continue
          for (let i = lo(0, X0); i <= hi(0, X0); i++) for (let j = lo(2, Z0); j <= hi(2, Z0); j++) { const x = X0 + i * 2 - r[0], z = Z0 + j * 2 - r[2], u = ((q[2] - r[2]) * x + (r[0] - q[0]) * z) / D, v = ((r[2] - p[2]) * x + (p[0] - r[0]) * z) / D; if (u < 0 || v < 0 || u + v > 1) continue; const t = get(i, j), top = p[1] * u + q[1] * v + r[1] * (1 - u - v) - H; if (t && t.y > top && t.y - top < 0.8) bad.push([[t, t, t], [1, 0, 0], top]) }
        } }
    }
    for (let n = 0; n < 40; n++) for (const [t, k, top] of bad) { const e = t[0].y * k[0] + t[1].y * k[1] + t[2].y * k[2] - top; if (e < 0.003) continue; let q = 0; for (let i = 0; i < 3; i++) if (!t[i].fix) q += k[i] ** 2; if (q > 0.1) for (let i = 0; i < 3; i++) if (!t[i].fix) t[i].y = Math.max(t[i].h - 0.8, t[i].y - (e / q) * k[i]) }
    let moved = 0; for (const v of y.values()) if (v.h - v.y > 0.002) { moved++; for (const a of v.i & 31 ? [0] : [0, 1]) for (const b of v.j & 31 ? [0] : [0, 1]) { const q = this.at.get((v.i >> 5) - a + ((v.j >> 5) - b) * this.tw); if (q) q.p[(q.o + (v.i & 31) + a * 32 + ((v.j & 31) + b * 32) * 33) * 3 + 1] = v.y } }
    return [bad.length, moved]
  }
  build(scene, tex) {
    this.mat = material(tex, false); this.farMat = material(tex, true); const { nx, nz, tw } = this
    const mk = (p, idx, mat, c) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.whole = true; scene.add(m); return m }
    const G = (i, j) => (this.g[i + j * nx] / 50 + this.can[i + j * nx] / 6)
    for (let cj = 0; cj < nz - 1; cj += 64) for (let ci = 0; ci < nx - 1; ci += 64) {
      const w = Math.min(64, nx - 1 - ci), h = Math.min(64, nz - 1 - cj), p = [], idx = []
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) p.push(X0 + (ci + i) * 8, G(ci + i, cj + j), Z0 + (cj + j) * 8)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (this.tiles[Math.floor((ci + i) / 8) + Math.floor((cj + j) / 8) * tw]) continue; const a = i + j * (w + 1); idx.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2) }
      if (idx.length) mk(p, idx, this.mat)
    }
    const blocks = new Map(), at = (this.at = new Map()) // losetas de detalle unidas de cuatro en cuatro: una llamada de dibujo por bloque de 128 m
    const low = tex.sols ? new Map() : this.shave(), lw = tw * 32 + 1
    for (let j = 0; j < this.th; j++) for (let i = 0; i < tw; i++) {
      const t = this.tiles[i + j * tw]; if (!t) continue
      const id = (i >> 1) + (j >> 1) * tw; blocks.has(id) || blocks.set(id, [[], []]); const [p, idx] = blocks.get(id), o = p.length / 3, nb = (a, b) => a < 0 || b < 0 || a >= tw || b >= this.th || !this.tiles[a + b * tw]
      const L = nb(i - 1, j), R = nb(i + 1, j), U = nb(i, j - 1), D = nb(i, j + 1); at.set(i + j * tw, { id, o, L, R, U, D })
      for (let b = 0; b < 33; b++) for (let a = 0; a < 33; a++) {
        let y = t[a + b * 33] / 50 - (low.get(i * 32 + a + (j * 32 + b) * lw) || 0); const gi = i * 8, gj = j * 8 // cose el borde con la malla gruesa
        if ((a === 0 && L) || (a === 32 && R)) { const f = b / 4, k = Math.min(7, f | 0), I = gi + a / 4; y = G(I, gj + k) * (1 - f + k) + G(I, gj + k + 1) * (f - k) } else if ((b === 0 && U) || (b === 32 && D)) { const f = a / 4, k = Math.min(7, f | 0), J = gj + b / 4; y = G(gi + k, J) * (1 - f + k) + G(gi + k + 1, J) * (f - k) }
        p.push(X0 + i * 64 + a * 2, y, Z0 + j * 64 + b * 2)
      }
      for (let b = 0; b < 32; b++) for (let a = 0; a < 32; a++) { const k = o + a + b * 33; idx.push(k, k + 33, k + 1, k + 1, k + 33, k + 34) }
    }
    for (const [id, [p, idx]] of blocks) { const g = mk(p, idx, this.mat).geometry.attributes.position.array; for (const q of at.values()) if (q.id === id) q.p = g }
    // horizonte
    const p = [], idx = []; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = F0 + i * FS, z = F0 + j * FS, inn = x > X0 - 10 && x < X1 + 10 && z > Z0 - 10 && z < Z1 + 10; p.push(x, Math.max(-1, this.far[i + j * FN] / 50 - 20) - (inn ? 60 : 4), z) }
    for (let j = 0; j < FN - 1; j++) for (let i = 0; i < FN - 1; i++) { const x = F0 + i * FS, z = F0 + j * FS; if (x > X0 + 250 && x < X1 - 500 && z > Z0 + 250 && z < Z1 - 500) continue; const k = i + j * FN; idx.push(k, k + FN, k + 1, k + 1, k + FN, k + FN + 1) }
    mk(p, idx, this.farMat)
  }
}
// Suelos del campus: el mapa de OSM separa asfalto (R), losa (G) y césped (B); el resto toma el tono seco o de pinar de la ortofoto
// Parc de l'Alba (`parkK`): rastrojo dorado con sus hileras y, donde la máscara lleva R y B a la vez, tierra removida
const SOLS = `uniform sampler2D sM,aS,landMap;uniform vec4 sB,region;float parkK=0.;
${NOISE}vec3 campus(vec2 p,float up,vec3 sharp,vec3 soft,vec3 wild,vec3 grd,float d){
 vec2 q=(p-sB.xy)/sB.zw;vec3 k=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?vec3(0.):texture2D(sM,vec2(q.x,1.-q.y)).rgb;
 vec2 uvLand=(p-region.xy)/region.zw;
 if(parkK>0.) k=texture2D(landMap,vec2(uvLand.x,1.-uvLand.y)).rgb;
 float px=fwidth(p.x)+fwidth(p.y),e=.05+min(.4,px*.35),jag=(vn(p*2.3)-.5)*.10;k=smoothstep(vec3(.5-e),vec3(.5+e),k+vec3(jag*.4,jag*.5,jag*2.));k*=smoothstep(.86,.93,up);float earth=min(k.r,k.b)*parkK;k.rb-=earth;
 float lum=dot(soft,vec3(.33)),pine=1.-smoothstep(.045,.105,lum),fine=vn(p*9.)*.5+vn(p*23.)*.5,big=vn(p*.11)*.6+vn(p*.37)*.4,blade=mix(.55+.9*vn(p*vec2(41.,17.))*(.5+vn(p.yx*vec2(37.,13.)+7.)),1.,smoothstep(.02,.12,px));
 vec3 straw=mix(min(soft,vec3(.36))*vec3(.74,.71,.58),vec3(.160,.146,.066),.6)*(.60+.5*big)*blade*mix(vec3(1.),grd,.25);
 vec3 litter=vec3(.105,.075,.046)*(.7+.6*big)*mix(vec3(1.),grd,.75);
 float gv=smoothstep(.0,.05,soft.g-max(soft.r,soft.b)*.93)*.8;gv=max(gv,.55*smoothstep(.42,.66,vn(p*.09+11.)*.7+vn(p*.9)*.3));straw=mix(straw,vec3(.085,.115,.036)*(.6+.8*big)*blade,gv*(1.-pine));
 if(parkK>0.){float top=max(soft.r,.05),dry=smoothstep(.26,.44,lum)*smoothstep(.0,.05,soft.r-soft.b);float row=.5+.5*sin((p.x*.52+p.y*.85)*5.2+vn(p*.3)*3.);vec3 st=soft*min(1.,.40/top)*vec3(.80,.70,.52)*(.62+.42*big)*mix(.80+.30*row*(.6+.6*fine),1.,smoothstep(.05,.35,px))*mix(.72+.5*vn(p*vec2(53.,23.)),1.,smoothstep(.02,.12,px));straw=mix(straw,st,dry*parkK);gv*=1.-dry*.8;pine*=1.-dry;}
 vec3 c=mix(straw,litter,pine);c=mix(c,vec3(.160,.122,.078)*(.7+.5*big)*mix(vec3(1.),grd,.6),smoothstep(.58,.78,vn(p*.21+3.))*.55);
 float wet=smoothstep(.02,.07,soft.g-soft.r*.9);vec3 lawn=mix(vec3(.165,.15,.066),vec3(.066,.105,.028),clamp(.38+wet*.6+.35*(big-.5),0.,1.))*(.7+.6*big)*blade;
 c=mix(c,lawn,k.b*(1.-pine*.7));
 float ag=textureLod(aS,vec2(.5),12.).g;vec3 tar=vec3(.135,.133,.130)*mix(1.,texture2D(aS,p*.4).g/ag,.5)*(.78+.42*big)*(.93+.14*fine);float cr=abs(vn(p*.8+2.*vn(p*.5))-.5);tar*=1.-.3*(1.-smoothstep(0.,.012+px*.3,cr))*smoothstep(.5,.7,vn(p*.06));
 vec2 s=p/.4,g=abs(fract(s)-.5),id=floor(s);float j=smoothstep(.5-.018-px*1.3,.5-.006,max(g.x,g.y))*(1.-smoothstep(.05,.3,px));
 vec3 slab=vec3(.36,.335,.29)*(.9+.2*hh(id))*(.8+.4*big)*(.92+.16*fine);slab=mix(slab,vec3(.10,.09,.075),j*.75);slab*=1.-.25*smoothstep(.62,.8,vn(p*.7));
 // borde de tierra y hojas arrastradas sobre lo pavimentado
 float dirt=smoothstep(.55,.85,vn(p*.45)*.6+vn(p*2.1)*.4)*.4;tar=mix(tar,litter*1.3,dirt*.6);slab=mix(slab,litter*1.5,dirt*.5);
 vec3 mud=mix(vec3(.33,.225,.13),vec3(.22,.15,.09),big)*(.75+.5*fine)*mix(1.,.8+.4*vn(p*vec2(3.1,.6)),.7)*mix(vec3(1.),grd,.35);c=mix(c,mud,earth);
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
    if (sols) Object.assign(s.uniforms, { landMap:{value:sols.land}, region:{value:new T.Vector4(...sols.region)}, sM: { value: sols.map }, sB: { value: new T.Vector4(...sols.box) }, aS: { value: tex.asphalt } })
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
${sols ? '{vec2 q=(wP.xz-region.xy)/region.zw;vec2 e=min(q,1.-q)*region.zw;parkK=smoothstep(0.,60.,min(e.x,e.y));}if(nearK>0.)near=campus(wP.xz,N.y,sharp,soft0,near,grd,d);' : ''}
${sols ? 'vec3 raw=sharp;sharp=mix(min(sharp,vec3(.34)),min(sharp,vec3(.34))*vec3(.84,.92,.72),smoothstep(.0,.06,sharp.r-sharp.b))*.74;raw*=min(1.,.40/max(.01,max(raw.r,max(raw.g,raw.b))));raw=mix(vec3(dot(raw,vec3(.33))),raw,.88)*vec3(.78,.76,.70);sharp=mix(sharp,raw,max(parkK,smoothstep(region.y-10.,region.y+110.,wP.z)));' : 'sharp=min(sharp,vec3(.45))*.74;'}diffuseColor.rgb=mix(sharp,near,${ribbon ? 'max(.75,nearK)' : 'nearK'});}`)
      .replace('#include <normal_fragment_maps>', far ? '' : `if(nearK>.02){vec3 N=normalize(wN);vec2 uvR=abs(N.x)>abs(N.z)?wP.zy:wP.xy;vec3 a=texture2D(nG,wP.xz*.31).xyz*2.-1.,b=texture2D(nR,uvR*.19).xyz*2.-1.;vec3 p=abs(N.x)>abs(N.z)?vec3(0.,b.y,b.x):vec3(b.xy,0.);vec3 w=normalize(N+mix(vec3(a.x,0.,-a.y)*.75,p*1.1,rockK)*nearK*(1.-hardK));normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`)
  }
  m.customProgramCacheKey = () => 'terr' + far + ribbon + !!sols + !!tex.sols
  return m
}
