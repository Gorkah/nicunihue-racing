// Modo loro (Golf «1 of 1»): un guacamayo de energía abraza el coche y aparta a todo lo que se mueve antes de que llegue a tocarlo.
import * as T from '../../lib/three.module.js'
const { min, max, abs, sign, hypot, sin, cos, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
const C = { rojo: [0.75, 0.02, 0.02], ama: [0.95, 0.5, 0.02], verde: [0.03, 0.42, 0.06], azul: [0.015, 0.12, 0.7], cel: [0.03, 0.42, 0.75], negro: [0.012, 0.012, 0.014], blanco: [0.85, 0.83, 0.76] }

// Une piezas con color por vértice
class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = [] }
  add(g, col, m) { g = g.index ? g : g; if (m) g.applyMatrix4(m); g.computeVertexNormals(); const k = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let j = 0; j < P.count; j++) { this.p.push(P.getX(j), P.getY(j), P.getZ(j)); this.n.push(N.getX(j), N.getY(j), N.getZ(j)); this.c.push(...(typeof col === 'function' ? col(P.getX(j), P.getY(j), P.getZ(j), j) : col)) } if (g.index) for (const q of g.index.array) this.i.push(q + k); else for (let j = 0; j < P.count; j++) this.i.push(j + k) }
  fin(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); const m = new T.Mesh(g, mat); m.renderOrder = 6; return m }
}
// Una pluma: hoja curva de a hasta b, con el ancho y los colores de la base y de la punta
function pluma(M, a, b, w, up, c0, c1, comba = 0.12) {
  const A = new T.Vector3(...a), D = new T.Vector3(...b).sub(A), l = D.length(), U = new T.Vector3(...up).normalize(), S = new T.Vector3().crossVectors(D, U).normalize(), p = [], ix = [], n = 7, tt = []
  for (let k = 0; k <= n; k++) { const t = k / n, h = w * (0.35 + 0.65 * sin(min(1, t * 1.7) * PI / 2)) * Math.sqrt(max(0, 1 - Math.pow(t, 5))) / 2, q = A.clone().addScaledVector(D, t).addScaledVector(U, comba * l * sin(t * PI)); for (const [s, z] of [[-1, -0.12], [0, 0], [1, -0.12]]) { const v = q.clone().addScaledVector(S, h * s).addScaledVector(U, z * h); p.push(v.x, v.y, v.z); tt.push(t) } if (k) { const o = k * 3; for (const s of [0, 1]) ix.push(o - 3 + s, o + s, o - 2 + s, o - 2 + s, o + s, o + 1 + s) } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); M.add(g, (x, y, z, j) => c0.map((v, i) => v + (c1[i] - v) * clamp(tt[j] * 1.6 - 0.45, 0, 1)))
}
const mat4 = (x, y, z, sx, sy = sx, sz = sx, rx = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0)), new T.Vector3(sx, sy, sz))

export class Loro {
  constructor(spec) {
    const [w, h, l] = spec.dim; this.spec = spec; this.g = new T.Group(); this.g.visible = false; this.k = 0; this.t = 0; this.flap = 0; this.n = 0; this.ev = []
    const m = (this.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide, transparent: true, opacity: 0.9, emissive: 0xffffff, emissiveIntensity: 0.22 })); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor*2.;') }
    // cabeza, delante del capó
    const H = new Molde(), z = -l / 2 - 0.32, y = 0.98, ball = () => new T.SphereGeometry(1, 28, 20)
    H.add(ball(), (px, py, pz) => (py > y + 0.16 ? C.rojo : pz < z - 0.05 && py < y + 0.1 ? C.blanco : C.rojo), mat4(0, y, z, 0.36, 0.37, 0.4))
    const pico = (r, len, giro, col, dy) => { const g = new T.CylinderGeometry(1, 0.05, 1, 18, 9), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getY(i), R = r * (1 - t) ** 0.6 + 0.012, a = t * giro, x = P.getX(i) / max(1e-3, hypot(P.getX(i), P.getZ(i))) || 0, q = P.getZ(i) / max(1e-3, hypot(P.getX(i), P.getZ(i))) || 0, k = len / giro; P.setXYZ(i, x * R * 0.8, dy - k * (1 - cos(a)) + q * R * cos(a), z - 0.33 - k * sin(a) + q * R * sin(a)) } H.add(g, col) }
    pico(0.17, 0.42, 2.0, C.blanco, y + 0.05); pico(0.11, 0.17, 1.2, C.negro, y - 0.13)
    for (const s of [-1, 1]) { H.add(ball(), C.negro, mat4(s * 0.285, y + 0.1, z - 0.19, 0.075)); H.add(ball(), [2.2, 1.5, 0.1], mat4(s * 0.3, y + 0.1, z - 0.21, 0.062)); H.add(ball(), C.negro, mat4(s * 0.325, y + 0.1, z - 0.24, 0.04)) }
    for (let i = -2; i <= 2; i++) pluma(H, [i * 0.05, y + 0.3, z + 0.05], [i * 0.13, y + 0.56 - abs(i) * 0.05, z + 0.42], 0.13, [0, 0.5, -1], C.rojo, C.ama)
    this.head = H.fin(m); this.g.add(this.head)
    // alas: abiertas a los lados, con plumas rojas, amarillas y azules como las de un guacamayo
    this.wings = [-1, 1].map((s) => {
      const M = new Molde(), N = 13; for (let i = 0; i < N; i++) { const u = i / (N - 1), a = 0.25 + u * 1.15, r = 0.3 + u * 0.62, x0 = s * r * 0.75, y0 = u * 0.42, z0 = -0.35 + u * 0.2, L = 1.25 + 0.7 * sin(u * PI * 0.75); pluma(M, [x0, y0, z0], [x0 + s * L * (0.12 + 0.36 * u), y0 + 0.1 + u * 0.5 - 0.35 * (1 - u), z0 + L * (1.02 - 0.42 * u)], 0.34, [-s * 0.55, 0.85, 0], C.azul, C.cel, 0.07) ; if (i < N - 1) pluma(M, [x0, y0 + 0.03, z0 - 0.02], [x0 + s * L * 0.22 * u + s * 0.05, y0 + 0.12 + u * 0.28 - 0.14 * (1 - u), z0 + L * 0.6], 0.28, [-s * 0.55, 0.85, 0], i % 2 ? C.verde : C.ama, C.ama, 0.1); if (i < N - 1) pluma(M, [x0 * 0.95, y0 + 0.07, z0 - 0.08], [x0 + s * 0.12 * u, y0 + 0.13 + u * 0.12, z0 + L * 0.31], 0.25, [-s * 0.55, 0.85, 0], C.rojo, C.rojo, 0.12); void a }
      const q = M.fin(m); q.position.set(s * (w / 2 + 0.16), 0.62, -0.5); q.rotation.order = 'YXZ'; this.g.add(q); return q
    })
    const Q = new Molde(); for (let i = -3; i <= 3; i++) pluma(Q, [i * 0.09, 0.62, l / 2 + 0.12], [i * 0.2, 0.5 - abs(i) * 0.03, l / 2 + 1.25 - abs(i) * 0.16], 0.22, [0, 1, 0.2], C.rojo, abs(i) > 1 ? C.azul : C.cel, 0.06); this.tail = Q.fin(m); this.g.add(this.tail)
    // campo de fuerza: una cúpula con escamas de pluma que solo se nota en el borde y donde golpean
    const sg = new T.SphereGeometry(1, 72, 40), sm = (this.sm = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 }, t: { value: 0 }, hit: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, 9)) }, dentro: { value: 0 } },
      vertexShader: 'varying vec3 P,N,E;void main(){P=position;vec4 w=modelMatrix*vec4(position,1.);N=normalize(mat3(modelMatrix)*(position/vec3(1.35,1.25,2.9)));E=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 P,N,E;uniform float k,t,dentro;uniform vec4 hit[4];
        void main(){if(P.y<-.22)discard;float f=1.-abs(dot(normalize(N),normalize(E)));float z=P.z*.5+.5,a=atan(P.x,P.y+.0001);
        float R=z*19.-t*.55,row=floor(R),v=fract(R);float U=a*7.+mod(row,2.)*.5,u=fract(U)-.5;float d=length(vec2(u*1.15,v*.95-.05));float e=smoothstep(.36,.5,d)*smoothstep(.74,.52,d)+.35*smoothstep(.05,.0,abs(u))*step(d,.5);
        vec3 c=mix(vec3(1.,.05,.03),vec3(1.,.62,.03),smoothstep(.12,.34,z));c=mix(c,vec3(.08,.95,.16),smoothstep(.34,.52,z));c=mix(c,vec3(.03,.4,1.),smoothstep(.62,.86,z));
        float g=0.;for(int i=0;i<4;i++){float A=acos(clamp(dot(normalize(P),hit[i].xyz),-1.,1.)),T=hit[i].w;g+=(smoothstep(.28,.0,abs(A-T*3.4))+.7*smoothstep(.75,.0,A)*exp(-T*7.))*exp(-T*3.6);}
        float al=(.035+.42*pow(f,2.6)+e*(.06+.42*pow(f,1.6)))*(1.-.6*dentro)*(gl_FrontFacing?1.:.3)+g*(.35+.65*e);al*=k*smoothstep(-.22,-.02,P.y);gl_FragColor=vec4(c*(1.25+g*2.6),min(al,.92));}`
    })); this.shell = new T.Mesh(sg, sm); this.shell.scale.set(w / 2 + 0.72, h + 0.42, l / 2 + 0.95); this.shell.position.y = 0.3; this.shell.renderOrder = 7; this.g.add(this.shell); this.hi = 0
    this.g.traverse((o) => { o.castShadow = o.receiveShadow = false; o.frustumCulled = false })
  }
  // Aparta tráfico y patrullas. Se llama antes de la física: el coche no llega a notar el golpe
  repel(c, traffic, spm, dt) {
    if (this.k < 0.5) return; const o = c.origin(), n = hypot(c.R[2], c.R[8]) || 1, fx = -c.R[2] / n, fz = -c.R[8] / n, [w, h, l] = this.spec.dim, va = c.v[0] * fx + c.v[2] * fz, vu = c.v[2] * fx - c.v[0] * fz, B = w / 2 + 1.15 + min(1, abs(vu) * 0.06)
    // punto de una caja más cercano al coche, medido en la elipse del escudo
    const mira = (x, z, yx, yz, L, W, vx, vz) => { const X = o[0] - x, Z = o[2] - z, a = clamp(X * yx + Z * yz, -L, L), u = clamp(Z * yx - X * yz, -W, W), px = x + yx * a - yz * u - o[0], pz = z + yz * a + yx * u - o[2], A = px * fx + pz * fz, U = pz * fx - px * fz, near = va - (vx * fx + vz * fz), G = l / 2 + 1.05 + (A * near > 0 ? min(2.6, abs(near) * 0.055) : 0); if ((A / G) ** 2 + (U / B) ** 2 > 1) return null; const cx = x - o[0], cz = z - o[2], s = cz * fx - cx * fz, ca = cx * fx + cz * fz; return { A, U, px: px + o[0], pz: pz + o[2], s: abs(s) < 0.12 ? (this.alt = -(this.alt || 1)) : sign(s), ca, near } }
    // hacia fuera y hacia delante: lo que está en medio sale por el lado en el que ya estaba
    const sale = (q, mass) => { const f = clamp(q.ca / (l * 0.5), -1, 1), lat = q.s * (6.5 + min(9, abs(va) * 0.24)) * mass * (1 - 0.35 * max(0, -f)), lon = f > 0 ? max(va, 0) * 0.82 + 3.5 * mass : min(va, 40) * 0.55 - 5 * mass * -f; return [fx * lon - fz * lat, fz * lon + fx * lat] }
    if (traffic) for (const q of traffic.list) {
      if (!q.on) continue; q.rep = max(0, (q.rep || 0) - dt); if (q.rep > 0 || abs(q.x - o[0]) + abs(q.z - o[2]) > 24 || (q.hop || 0) > h) continue; const b = q.box, r = mira(q.x, q.z, b.fx, b.fz, b.L, b.W, q.vx, q.vz); if (!r) continue
      const m = q.bus ? 0.72 : 1, [vx, vz] = sale(r, m), k = 0.5 + min(1, abs(r.near) / 22); q.launch(vx, vz, r.s * (q.bus ? 0.9 : 2.2 + 1.6 * Math.random()) * k, (q.bus ? 1.5 : 3.4 + 1.6 * Math.random()) * k, q.bus || k < 0.95 ? 0 : -r.s); q.rep = 0.45; this.zas(c, r, q.bus ? 'bus' : 'coche', o)
    }
    if (spm) for (const p of spm.units) {
      if (p.state === 'off' || p.dist > 14) continue; p.rep = max(0, (p.rep || 0) - dt); if (p.rep > 0) continue; const q = p.c, u = q.origin(), g = hypot(q.R[2], q.R[8]) || 1, r = mira(u[0], u[2], -q.R[2] / g, -q.R[8] / g, q.spec.dim[2] / 2, q.spec.dim[0] / 2, q.v[0], q.v[2]); if (!r) continue
      p.by = c; const [vx, vz] = sale(r, 0.95), dv = hypot(vx - q.v[0], vz - q.v[2]); p.expel(vx, vz, r.s * (1.4 + Math.random()), 2.6, { x: r.px, y: o[1] + 0.6, z: r.pz }, dv); p.rep = 0.6; this.zas(c, r, 'spm', o)
    }
  }
  zas(c, r, kind, o) { const p = c.inv(r.px - o[0], 0.5, r.pz - o[2]), s = this.shell.scale, v = new T.Vector3(p[0] / s.x, 0.12, p[2] / s.z).normalize(), H = this.sm.uniforms.hit.value[this.hi = (this.hi + 1) % 4]; H.set(v.x, v.y, v.z, 0); this.flap = 1; this.n++; this.ev.push({ kind, x: r.px, y: o[1] + 0.7, z: r.pz, s: r.s, v: abs(r.near) }) }
  // on: modo puesto. dentro: cámara en el interior o en el capó
  update(dt, on, dentro) {
    this.k += ((on ? 1 : 0) - this.k) * min(1, dt * (on ? 5 : 8)); const k = this.k; this.g.visible = k > 0.02; if (!this.g.visible) return; this.t += dt; this.flap = max(0, this.flap - dt * 1.5); const u = this.sm.uniforms; u.k.value = k; u.t.value = this.t; u.dentro.value = dentro ? 1 : 0; for (const h of u.hit.value) h.w = min(9, h.w + dt)
    this.head.visible = !dentro; const e = k * (1 + 0.35 * sin(k * PI)); this.head.scale.setScalar(max(0.01, e)); this.head.position.y = sin(this.t * 2.3) * 0.025; this.head.rotation.z = sin(this.t * 1.1) * 0.05; this.tail.scale.setScalar(max(0.01, e)); this.mat.opacity = 0.88 * min(1, k * 1.4)
    const beat = 0.09 * sin(this.t * 3) + this.flap * sin(this.flap * 19) * 0.55; this.wings.forEach((q, i) => { const s = i ? 1 : -1; q.scale.setScalar(max(0.01, e)); q.rotation.z = s * (0.05 + beat); q.rotation.y = -s * this.flap * 0.25 })
  }
}
