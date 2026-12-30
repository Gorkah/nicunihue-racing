import * as T from '../../lib/three.module.js'
// Partículas (humo, polvo, chispas, llamaradas) y marcas de neumático
export class Particles {
  constructor(scene, n = 700) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2); this.life = new Float32Array(n); this.max = new Float32Array(n); this.g = new Float32Array(n); this.base = new Float32Array(n); this.k = new Uint8Array(n); this.grow = new Float32Array(n)
    const g = (this.geo = new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('col', new T.BufferAttribute(this.c, 4)); g.setAttribute('sz', new T.BufferAttribute(this.s, 2))
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, luz: { value: 1 } }, vertexShader: 'attribute vec4 col;attribute vec2 sz;varying vec4 vC;varying float vK;uniform float h;void main(){vC=col;vK=sz.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(900.,sz.x*h/max(.3,-p.z));}', fragmentShader: 'uniform float luz;varying vec4 vC;varying float vK;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 u=gl_PointCoord*2.-1.;float d=length(u);if(d>1.)discard;float a=vK>90.?smoothstep(1.,.1,d):smoothstep(1.,.15,d)*(.35+.9*n(u*2.1+vK*7.))*(.6+.5*n(u*5.+vK*3.));gl_FragColor=vec4(vC.rgb*(vK>90.?1.:luz*(.8+.3*(-u.y*.5+.5))),vC.a*a);}' })
    const m = new T.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m)
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, grow, life, grav = 0, spark = 0) { const i = (this.i = (this.i + 1) % this.n); this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([r, g, b, a], i * 4); this.base[i] = a; this.s[i * 2] = size; this.s[i * 2 + 1] = spark ? 99 : Math.random() * 9; this.grow[i] = grow; this.life[i] = this.max[i] = life; this.g[i] = grav; this.k[i] = spark }
  update(dt, ground) { for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const j = i * 3, t = Math.max(0, this.life[i] / this.max[i]), d = Math.exp(-dt * (this.k[i] ? 0.4 : 1.7)); this.v[j] *= d; this.v[j + 1] = this.v[j + 1] * d - this.g[i] * dt; this.v[j + 2] *= d; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.s[i * 2] += this.grow[i] * dt; this.c[i * 4 + 3] = this.life[i] <= 0 ? 0 : this.base[i] * (this.k[i] ? t : Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 9)); if (this.k[i] && this.g[i] && this.p[j + 1] < ground) { this.v[j + 1] = Math.abs(this.v[j + 1]) * 0.4; this.p[j + 1] = ground } } for (const a of ['position', 'col', 'sz']) this.geo.attributes[a].needsUpdate = true }
}
export class Skids {
  constructor(scene, n = 2600) { this.n = n; this.i = 0; this.last = [null, null, null, null]; const g = (this.g = new T.BufferGeometry()); this.p = new Float32Array(n * 12); this.a = new Float32Array(n * 8); const ix = []; for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('al', new T.BufferAttribute(this.a, 2)); g.setIndex(ix)
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, vertexShader: 'attribute vec2 al;varying vec2 v;void main(){v=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float e=smoothstep(1.,.72,abs(v.y));gl_FragColor=vec4(v.x<0.?vec3(.10,.078,.052):vec3(.012),abs(v.x)*e);}' })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m) }
  mark(w, x, y, z, rx, rz, width, al) { // une cada huella con la anterior
    const L = this.last[w]; if (Math.abs(al) < 0.03) { this.last[w] = null; return } const h = width / 2, a = [x - rx * h, y + 0.012, z - rz * h, x + rx * h, y + 0.012, z + rz * h]; if (L) { if (Math.hypot(x - L.x, z - L.z) < 0.16) return; if (Math.hypot(x - L.x, z - L.z) < 3) { const i = this.i; this.p.set([...L.a, ...a], i * 12); this.a.set([L.al, -1, L.al, 1, al, -1, al, 1], i * 8); this.i = (i + 1) % this.n; const P = this.g.attributes.position, A = this.g.attributes.al; P.addUpdateRange(i * 12, 12); A.addUpdateRange(i * 8, 8); P.needsUpdate = A.needsUpdate = true } } this.last[w] = { x, z, a, al } }
  clear() { this.a.fill(0); this.g.attributes.al.clearUpdateRanges(); this.g.attributes.al.needsUpdate = true; this.last = [null, null, null, null] }
}

// Hojas secas: caen de los árboles, descansan en el suelo y saltan al paso del coche
export class Leaves {
  constructor(scene, n = 130) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, -0.35, 0.12, -0.5, 0.5, 0.1, -0.42, 1, 0, 0, 0.5, 0.1, 0.42, -0.35, 0.12, 0.5], 3)); g.setIndex([0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3]); g.computeVertexNormals()
    this.n = n; this.m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide }), n); this.m.frustumCulled = false; const c = new T.Color(), P = [0x8a6a35, 0x9c7b3a, 0x6e5228, 0xa8883f, 0x7a7a38]; for (let i = 0; i < n; i++) this.m.setColorAt(i, c.setHex(P[i % 5])); scene.add(this.m); this.L = Array.from({ length: n }, (_, i) => ({ x: 1e6, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, r: i * 1.7, w: 0, s: 0.022 + (i % 7) * 0.004 })); this.t = 0; this.M = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.k = new T.Vector3()
  }
  update(dt, c, ter, sp) {
    this.t += dt; const o = c.origin(), fx = sp > 3 ? c.v[0] / sp : -c.R[2], fz = sp > 3 ? c.v[2] / sp : -c.R[8]; let born = 0
    for (let i = 0; i < this.n; i++) {
      const l = this.L[i], dx = l.x - o[0], dz = l.z - o[2], al = dx * fx + dz * fz, la = -dx * fz + dz * fx
      if (al < -22 || al > 62 || Math.abs(la) > 30) { if (born++ > 5) continue; const a = 4 + Math.random() * 50, b = (Math.random() - 0.5) * 17; l.x = o[0] + fx * a - fz * b; l.z = o[2] + fz * a + fx * b; if (ter.roof(l.x, l.z, o[1] + 0.5) < 1e8) { l.x = 1e6; continue } l.g = ter.floor(l.x, l.z, 4, o[1] + 1) + 0.012; const air = Math.random() < 0.3; l.y = l.g + (air ? 1 + Math.random() * 5 : 0); l.vx = l.vz = l.vy = 0; l.fly = air }
      if (sp > 7 && Math.abs(la) < 1.7 && al < 1.5 && al > -4.5 && l.y < l.g + 1.2 && Math.random() < dt * 14) { const k = Math.min(1.5, sp / 18); l.vx += c.v[0] * 0.4 * Math.random() + (Math.random() - 0.5) * 3 * k; l.vz += c.v[2] * 0.4 * Math.random() + (Math.random() - 0.5) * 3 * k; l.vy = (1 + Math.random() * 2.6) * k; l.fly = true }
      if (l.fly) { const d = Math.exp(-dt * 1.5); l.vx = l.vx * d + Math.sin(this.t * 2 + l.r) * dt * 1.3; l.vz = l.vz * d + Math.cos(this.t * 1.6 + l.r * 2) * dt * 1.3; l.vy += (-0.85 - l.vy) * Math.min(1, dt * 1.9); l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.w += dt * (3 + Math.abs(l.vy) * 3 + Math.hypot(l.vx, l.vz)); if (l.y < l.g) { l.g = ter.floor(l.x, l.z, 4, l.y + 0.5) + 0.012; if (l.y <= l.g) { l.y = l.g; l.fly = false } } }
      const f = l.fly ? 1 : 0.12; this.q.setFromEuler(this.e.set(Math.sin(l.w + l.r) * 1.3 * f, l.r + l.w * 0.4, Math.cos(l.w * 0.8 + l.r) * 1.3 * f)); this.m.setMatrixAt(i, this.M.compose(this.p.set(l.x, l.y, l.z), this.q, this.k.setScalar(l.s)))
    } this.m.instanceMatrix.needsUpdate = true
  }
}

// Billetes (i30 N) y muelles (Abarth) que va soltando el coche: vuelan, caen, botan y se quedan un rato en la carretera
function note() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); [['#e58a2e', '#fbe3c2', '50'], ['#3f9a63', '#d8f0dc', '100']].forEach(([a, b, n], k) => { const Y = k * 128; const g = x.createLinearGradient(0, Y, 512, Y); g.addColorStop(0, b); g.addColorStop(0.5, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, Y, 512, 128); x.strokeStyle = a; x.lineWidth = 6; x.strokeRect(9, Y + 9, 494, 110); x.lineWidth = 1.5; x.globalAlpha = 0.6; for (let i = 0; i < 13; i++) { x.beginPath(); x.ellipse(256, Y + 64, 18 + i * 9, 50 - i * 2, i * 0.25, 0, 7); x.stroke() } x.globalAlpha = 1; x.fillStyle = '#fffdf4'; x.beginPath(); x.arc(256, Y + 64, 34, 0, 7); x.fill(); x.fillStyle = '#1c2a24'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 900 52px Arial'; x.fillText('N', 254, Y + 67); x.font = '900 50px Arial'; x.fillText(n, 82, Y + 42); x.fillText(n, 430, Y + 90) })
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t
}
export class Drops {
  constructor(scene, bill, n) {
    let g, m; this.bill = bill; this.n = n
    if (bill) { g = new T.PlaneGeometry(0.27, 0.142, 6, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 22) * 0.012); g.computeVertexNormals(); const row = new Float32Array(n); for (let i = 0; i < n; i++) row[i] = i % 2; g.setAttribute('row', new T.InstancedBufferAttribute(row, 1)); m = new T.MeshLambertMaterial({ map: note(), side: T.DoubleSide }); m.onBeforeCompile = (s) => { s.vertexShader = 'attribute float row;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2(uv.x,(uv.y+row)*.5);') } }
    else { const pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90, w = a * Math.PI * 2 * 5; pts.push(new T.Vector3(Math.cos(w) * 0.06, (a - 0.5) * 0.21, Math.sin(w) * 0.06)) } g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 110, 0.0085, 6); m = new T.MeshStandardMaterial({ color: 0xc3121a, roughness: 0.32, metalness: 0.35 }) }
    this.m = new T.InstancedMesh(g, m, n); this.m.frustumCulled = false; this.m.castShadow = true; this.m.count = 0; scene.add(this.m); this.L = []; this.i = 0; this.M = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.k = new T.Vector3()
  }
  add(p, v) { const l = { x: p.x, y: p.y, z: p.z, vx: v[0], vy: v[1], vz: v[2], a: Math.random() * 6.3, b: Math.random() * 6.3, wa: (Math.random() - 0.5) * 16, wb: 5 + Math.random() * 10, t: 0, rest: false, sq: 0, g: -1e9 }; this.L[this.i] = l; this.i = (this.i + 1) % this.n; return l }
  clear() { this.L.length = 0; this.i = 0; this.m.count = 0 }
  update(dt, ter, c) { // devuelve la fuerza del bote más sonoro
    let boing = 0; if (!this.L.length) return 0; const o = c.origin(), sp = Math.hypot(...c.v)
    for (let i = 0; i < this.L.length; i++) {
      const l = this.L[i]; l.t += dt; const s = Math.min(1, l.t * 9) * Math.max(0, Math.min(1, (this.bill ? 14 : 18) - l.t))
      if (s > 0 && !l.rest) {
        if (this.bill) { const d = Math.exp(-dt * 1.25); l.vx = l.vx * d + Math.sin(l.t * 5 + l.b) * dt * 5; l.vz = l.vz * d + Math.cos(l.t * 4.3 + l.a) * dt * 5; l.vy += (-1.25 + Math.sin(l.t * 7 + l.a) * 0.7 - l.vy) * Math.min(1, dt * 2.6) } else l.vy -= 9.81 * dt
        l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.a += l.wa * dt; l.b += l.wb * dt; if (l.y < l.g + 0.6 || l.g < -1e8) l.g = ter.floor(l.x, l.z, 4, l.y + 0.3) + (this.bill ? 0.014 : 0.055)
        if (l.y < l.g && l.vy < 0) { l.y = l.g; if (this.bill) { l.rest = true; l.b = Math.round(l.b / Math.PI) * Math.PI; l.wa = 0 } else { const v = -l.vy; if (v > 0.7) { l.vy = v * (0.62 + Math.random() * 0.16); l.vx = l.vx * 0.72 + (Math.random() - 0.5) * v * 0.5; l.vz = l.vz * 0.72 + (Math.random() - 0.5) * v * 0.5; l.wb = (Math.random() - 0.5) * 22; l.sq = Math.min(0.75, v * 0.2); const D = Math.hypot(l.x - o[0], l.z - o[2]); boing = Math.max(boing, Math.min(1, v / 4) / (1 + D * 0.12)) } else { l.rest = true; l.b = Math.PI / 2; l.y -= 0.004 } } }
      } else if (this.bill && l.rest && sp > 6 && Math.abs(l.x - o[0]) < 3 && Math.abs(l.z - o[2]) < 3 && Math.random() < dt * 9) { l.rest = false; l.vx = c.v[0] * 0.35 + (Math.random() - 0.5) * 3; l.vz = c.v[2] * 0.35 + (Math.random() - 0.5) * 3; l.vy = 1.5 + Math.random() * 2; l.wa = (Math.random() - 0.5) * 14 }
      l.sq *= Math.exp(-dt * 6); const y = 1 - l.sq * Math.cos(l.t * 60), r = 1 + l.sq * 0.25; this.q.setFromEuler(this.e.set(this.bill && l.rest ? 0.04 : l.b, l.a, this.bill && !l.rest ? Math.sin(l.b * 0.7) : 0)); this.m.setMatrixAt(i, this.M.compose(this.p.set(l.x, l.y, l.z), this.q, this.k.set(r * s, y * s, r * s)))
    } this.m.count = this.L.length; this.m.instanceMatrix.needsUpdate = true; return boing
  }
}
