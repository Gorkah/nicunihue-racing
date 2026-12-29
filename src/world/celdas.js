// Reparto de la geometría fija en celdas. Lo que abarca todo el mapa se trocea, para que la cámara, la sombra y los reflejos
// solo procesen lo próximo; lo que comparte material se funde en una malla por celda, para no gastar una llamada por letrero.
import * as T from '../../lib/three.module.js'

const v = new T.Vector3(), nm = new T.Matrix3()
const fixed = (m) => m.isMesh && !m.isInstancedMesh && m.geometry.index && !m.geometry.isInstancedBufferGeometry && !Array.isArray(m.material) && m.frustumCulled && !m.children.length && !m.userData.whole
const traits = (m) => [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, Object.keys(m.geometry.attributes).sort()].join()

export function tidy(parent, size = 320, small = 5000) {
  const sets = new Map(); for (const m of parent.children) if (fixed(m)) { const k = traits(m); sets.has(k) ? sets.get(k).push(m) : sets.set(k, [m]) }
  for (const list of sets.values()) {
    let total = 0, reach = 0; for (const m of list) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); reach = Math.max(reach, m.geometry.boundingSphere.radius); total += m.geometry.index.count / 3 }
    if (list.length < 2 && (total < small || reach < size * 0.6)) continue
    const one = total < small / 4, names = Object.keys(list[0].geometry.attributes), cells = new Map() // muy poca cosa: una sola malla para todo el mapa
    for (const m of list) {
      if (m.matrixAutoUpdate) m.updateMatrix(); const g = m.geometry, I = g.index.array, P = g.attributes.position, M = m.matrix, N = P.count, X = new Float32Array(N), Z = new Float32Array(N); nm.getNormalMatrix(M)
      for (let i = 0; i < N; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); X[i] = v.x; Z[i] = v.z }
      const seen = new Map(), ranges = m.breakParts || []
      let cursor = 0
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i], b = I[i + 1], c = I[i + 2], id = one ? 0 : Math.floor((X[a] + X[b] + X[c]) / 3 / size) * 4096 + Math.floor((Z[a] + Z[b] + Z[c]) / 3 / size)
        let q = cells.get(id); if (!q) cells.set(id, (q = { at: names.map(() => []), i: [], n: 0 })); let map = seen.get(id); if (!map) seen.set(id, (map = new Int32Array(N).fill(-1)))
        while (cursor < ranges.length && i >= ranges[cursor].end) cursor++
        const range = ranges[cursor]
        if (range && i >= range.first) {
          const parts = q.parts ??= [], last = parts.at(-1)
          if (last && last.prop === range.prop && last.end === q.i.length) last.end += 3
          else parts.push({first:q.i.length, end:q.i.length+3, prop:range.prop})
        }
        for (const k of [a, b, c]) {
          if (map[k] < 0) { map[k] = q.n++; names.forEach((name, j) => { const A = g.attributes[name], s = A.itemSize; if (name === 'position') { v.fromBufferAttribute(A, k).applyMatrix4(M); q.at[j].push(v.x, v.y, v.z) } else if (name === 'normal') { v.fromBufferAttribute(A, k).applyMatrix3(nm).normalize(); q.at[j].push(v.x, v.y, v.z) } else for (let e = 0; e < s; e++) q.at[j].push(A.array[k * s + e]) }) }
          q.i.push(map[k])
        }
      }
    }
    const [m0] = list, sizes = names.map((n) => m0.geometry.attributes[n].itemSize)
    for (const q of cells.values()) { const g = new T.BufferGeometry(); names.forEach((n, j) => g.setAttribute(n, new T.Float32BufferAttribute(q.at[j], sizes[j]))); g.setIndex(q.i); const m = new T.Mesh(g, m0.material); m.castShadow = m0.castShadow; m.receiveShadow = m0.receiveShadow; m.renderOrder = m0.renderOrder; m.matrixAutoUpdate = false; m.userData.size = reach; if (q.parts) m.breakParts = q.parts; parent.add(m) }
    for (const m of list) { parent.remove(m); m.geometry.dispose() }
  }
}
