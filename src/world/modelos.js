// Versiones ligeras de los coches del juego, para el tráfico y la quedada (assets/cars/transit.bin, de tools/simplifica.mjs). Se leen una sola vez.
import * as T from '../../lib/three.module.js'
let p
export const modelos = () => (p ??= lee('assets/cars/transit.bin'))
async function lee(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], cars = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n
  for (const c of cars) c.g = c.g.map(([nv, ni]) => {
    const d = new DataView(b, o), p = new Float32Array(nv * 3), q = new Float32Array(nv * 3), k = new Float32Array(nv * 3), u = new Float32Array(nv * 2), g = new T.BufferGeometry()
    for (let i = 0; i < nv; i++) { const e = i * 14; for (let j = 0; j < 3; j++) { p[i * 3 + j] = d.getInt16(e + j * 2, true) / 10000; q[i * 3 + j] = d.getInt8(e + 6 + j) / 127; k[i * 3 + j] = (d.getUint8(e + 9 + j) / 255) ** 2 } u[i * 2] = d.getUint8(e + 12) / 255; u[i * 2 + 1] = d.getUint8(e + 13) / 255 }
    o += Math.ceil((nv * 14) / 4) * 4; g.setIndex(new T.BufferAttribute(new Uint16Array(b, o, ni), 1)); o += Math.ceil((ni * 2) / 4) * 4
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('color', new T.BufferAttribute(k, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g
  })
  return cars
}
