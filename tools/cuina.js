// Coches del tráfico: toma los modelos del juego (con la carrocería mallada en basto), deja solo los triángulos que se ven desde fuera
// y los guarda en un fichero compacto. Se ejecuta en el navegador contra un servidor que sirva las mallas bastas y acepte POST /save.
import * as T from '../lib/three.module.js'
import { createCar } from '../src/cars/car.js'
import { CARS, PATROL } from '../src/cars/specs.js'
const KIND = { paint: 0, rest: 1, brake: 2 }
export async function cuina(ids = ['i20', 'a3', 'focus', 'tesla', 'espace', 'spm']) {
  const R = new T.WebGLRenderer({ antialias: false }), N = 1400, rt = new T.WebGLRenderTarget(N, N, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), out = [], info = []
  for (const id of ids) {
    const spec = id === 'spm' ? PATROL : CARS.find((c) => c.id === id), m = await createCar(spec), beacon = new Set(m.lights.beacon || []), brake = new Set(m.lights.brake), paint = new Set([m.paint].flat()); m.root.updateMatrixWorld(true)
    const wheel = new Set(); m.wheels.forEach((w, i) => w.g.traverse((o) => wheel.add(o))); const w0 = new Set(); m.wheels[1].g.traverse((o) => w0.add(o)); const parts = [], v = new T.Vector3(), nm = new T.Matrix3(), inv = new T.Matrix4().copy(m.wheels[1].g.matrixWorld).invert()
    m.root.traverse((o) => {
      if (!o.isMesh || (wheel.has(o) && !w0.has(o))) return; const q = [].concat(o.material)[0]; if (beacon.has(q) || q.side === T.BackSide || (q.transparent && q.opacity < 0.3)) return; // el forro interior de la chapa coincide con ella y la taparía
      const isP = paint.has(q) || paint.has(o); if (q.map && (q.transparent || q.alphaTest || id === 'spm')) return
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, M = w0.has(o) ? inv.clone().multiply(o.matrixWorld) : o.matrixWorld, p = g.attributes.position, n = g.attributes.normal, c = isP ? [1, 1, 1] : [q.color.r, q.color.g, q.color.b]; nm.getNormalMatrix(M)
      // los pilotos dejan ver su cristal rojo; los faros, el blanco
      if (q.emissive && q.emissive.getHex() && !brake.has(q)) { c[0] = Math.max(c[0], 0.75); c[1] = Math.max(c[1], 0.77); c[2] = Math.max(c[2], 0.8) }
      const kind = w0.has(o) ? 3 : isP ? KIND.paint : brake.has(q) ? KIND.brake : KIND.rest, rough = q.transparent ? 0.05 : q.roughness, tint = kind === 2 ? [0.42, 0.012, 0.014] : q.transparent ? c.map((x) => Math.min(x, 0.7) * 0.7 + 0.004) : c
      const flip = M.determinant() < 0; for (let i = 0; i < p.count; i += 3) { const t = { kind, c: tint, r: rough, m: q.metalness, v: [] }; for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { v.fromBufferAttribute(p, i + k).applyMatrix4(M); const a = [v.x, v.y, v.z]; v.fromBufferAttribute(n, i + k).applyMatrix3(nm).normalize(); t.v.push([...a, v.x, v.y, v.z]) } if (id === 'spm' && t.v.every((a) => a[1] > 1.572 && Math.abs(a[0]) < 0.42 && a[2] > -0.1 && a[2] < 0.5) && kind !== 0) continue; parts.push(t) }
    })
    // qué triángulos se ven: se pinta cada uno de un color desde muchos puntos y se apuntan los que salen
    const see = (list, R0) => {
      const pos = new Float32Array(list.length * 9), col = new Float32Array(list.length * 9); list.forEach((t, i) => t.v.forEach((a, k) => { pos.set(a.slice(0, 3), i * 9 + k * 3); const q = i + 1; col.set([(q & 255) / 255, ((q >> 8) & 255) / 255, ((q >> 16) & 255) / 255], i * 9 + k * 3) }))
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('id', new T.BufferAttribute(col, 3)); const mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'attribute vec3 id;varying vec3 c;void main(){c=id;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' }), me = new T.Mesh(g, mat); me.frustumCulled = false
      const sc = new T.Scene(); sc.add(me); const ok = new Uint8Array(list.length + 1), px = new Uint8Array(N * N * 4), cam = new T.OrthographicCamera(-R0, R0, R0, -R0, 0.1, 40)
      for (const el of [2, 14, 32, 58, 88]) for (let a = 0; a < 360; a += el > 80 ? 360 : el > 50 ? 60 : 24) { const e = el * 0.01745, t = a * 0.01745; cam.position.set(Math.sin(t) * Math.cos(e) * 15, 0.7 + Math.sin(e) * 15, Math.cos(t) * Math.cos(e) * 15); cam.lookAt(0, list === W ? 0 : 0.7, 0); if (list === W) cam.position.y -= 0.7; cam.updateMatrixWorld(); R.setRenderTarget(rt); R.setClearColor(0, 1); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, px); for (let i = 0; i < px.length; i += 4) ok[px[i] | (px[i + 1] << 8) | (px[i + 2] << 16)] = 1 }
      R.setRenderTarget(null); g.dispose(); return list.filter((_, i) => ok[i + 1])
    }
    const B = parts.filter((t) => t.kind < 3), W = parts.filter((t) => t.kind === 3), body = see(B, 2.75), wh = see(W, 0.48), car = { id, dim: spec.dim, wb: spec.wheelbase, track: spec.track, r: spec.tyre.r, g: [] }
    for (const l of [0, 1, 2, 3].map((k) => (k === 3 ? wh : body.filter((t) => t.kind === k)))) {
      const map = new Map(), V = [], I = []; for (const t of l) for (const a of t.v) { const b = [...a.slice(0, 3).map((x) => Math.round(x * 10000)), ...a.slice(3).map((x) => Math.round(x * 127)), ...t.c.map((x) => Math.round(Math.sqrt(Math.min(1, x)) * 255)), Math.round(t.r * 255), Math.round(t.m * 255)], k = b.join(); let j = map.get(k); if (j === undefined) { j = V.length; map.set(k, j); V.push(b) } I.push(j) }
      car.g.push([V.length, I.length]); const buf = new ArrayBuffer(Math.ceil((V.length * 14) / 4) * 4 + I.length * 4), d = new DataView(buf); V.forEach((b, i) => { const o = i * 14; for (let k = 0; k < 3; k++) d.setInt16(o + k * 2, b[k], true); for (let k = 0; k < 3; k++) d.setInt8(o + 6 + k, b[3 + k]); for (let k = 0; k < 5; k++) d.setUint8(o + 9 + k, b[6 + k]) }); I.forEach((j, i) => d.setUint32(Math.ceil((V.length * 14) / 4) * 4 + i * 4, j, true)); out.push(buf)
    }
    info.push([id, parts.length, body.length, wh.length]); car.v = 1; out.cars = [...(out.cars || []), car]
  }
  const head = new TextEncoder().encode(JSON.stringify(out.cars)), pad = (4 - ((head.length + 4) % 4)) % 4, blob = new Blob([new Uint32Array([head.length + pad]), head, new Uint8Array(pad).fill(32), ...out]); R.dispose()
  return { info, size: blob.size, ok: (await fetch('/save', { method: 'POST', body: blob })).status }
}
