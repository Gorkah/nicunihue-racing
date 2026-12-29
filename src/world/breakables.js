import * as T from '../../lib/three.module.js'

// Guardamos intervalos de triángulos, sin añadir llamadas de dibujo hasta el golpe.
export function markPart(source, first, prop) {
  const end = source.isMesh ? source.geometry.index.count : source.i.length
  if (end > first) (source.breakParts ??= []).push({ first, end, prop })
}

export function loosePost(obs, x, y, z, height, radius, loss = 0.025) {
  const prop = { x, y, z, height, pieces: [], contacts: [] }
  prop.add = (x,z,r) => prop.contacts.push(obs.circle(x,z,r,y+height,{
    kind:'pole', brk:loss, bot:y,
    launch(v, side) {
      for (const c of prop.contacts) c.gone = true
      const speed = Math.hypot(v[0], v[2]) || 1
      const dir = new T.Vector3(v[0],0,v[2]).normalize()
      const axis = new T.Vector3(dir.z,0,-dir.x)
      const velocity = dir.multiplyScalar(Math.min(24,speed * 0.62))
      velocity.addScaledVector(axis, (side < 0 ? 1 : -1) * Math.min(5,speed * 0.19))
      velocity.y = Math.min(9,2 + speed * 0.18)
      obs.flights.push({prop, velocity, axis, spin:Math.min(11, (4 + speed * 0.25) / Math.sqrt(height)), age:0})
    }
  }))
  prop.add(x,z,radius)
  return prop
}

// Después de dividir el escenario en celdas, una señal puede ocupar varias mallas.
export function bindParts(scene) {
  scene.traverse(m => {
    for (const part of m.breakParts || []) part.prop.pieces.push({m, first:part.first, end:part.end})
    delete m.breakParts
  })
}

function writeIndices(piece, hide) {
  const index = piece.m.geometry.index
  if (hide) index.array.fill(0,piece.first,piece.end)
  else index.array.set(piece.indices,piece.first)
  index.addUpdateRange(piece.first,piece.end-piece.first)
  index.needsUpdate = true
}

function detach(f, scene) {
  const {x,y,z,height,pieces} = f.prop
  const body = f.body = new T.Group()
  body.position.set(x,y+height/2,z)
  for (const piece of pieces) {
    const {m,first,end} = piece, src = m.geometry, g = new T.BufferGeometry()
    const ids = piece.indices = src.index.array.slice(first,end)
    for (const [name,a] of Object.entries(src.attributes)) {
      const values = new Float32Array(ids.length * a.itemSize)
      ids.forEach((id,i) => {
        for(let j=0;j<a.itemSize;j++) values[i*a.itemSize+j] = a.array[id*a.itemSize+j]
      })
      g.setAttribute(name,new T.BufferAttribute(values,a.itemSize))
    }
    m.updateWorldMatrix(true,false)
    g.applyMatrix4(m.matrixWorld).translate(-body.position.x,-body.position.y,-body.position.z)
    const mesh = new T.Mesh(g,m.material)
    mesh.castShadow = mesh.receiveShadow = true
    body.add(mesh)
    writeIndices(piece,true)
  }
  scene.add(body)
}

function remove(f) {
  f.body.removeFromParent()
  for (const mesh of f.body.children) mesh.geometry.dispose()
  f.body = null
}

export function updateFlights(obs, scene, terrain, dt) {
  for (const f of obs.flights) {
    if (!f.body && f.age) continue
    if (!f.body) detach(f,scene)
    f.age += dt
    if (f.age > 5) { remove(f); continue }
    const p = f.body.position, v = f.velocity
    v.y -= 9.81 * dt
    p.addScaledVector(v,dt)
    f.body.rotateOnWorldAxis(f.axis,f.spin*dt)
    const floor = terrain.height(p.x,p.z) + 0.08 + Math.abs(1-2*(f.body.quaternion.x**2+f.body.quaternion.z**2))*f.prop.height/2
    if (p.y < floor && v.y < 0) {
      p.y = floor
      v.y *= -0.32
      v.x *= 0.69
      v.z *= 0.69
      f.spin *= 0.6
    }
    if (f.age > 4) f.body.scale.setScalar(5-f.age)
  }
}

export function restorePosts(obs) {
  for (const f of obs.flights) {
    if (f.body) remove(f)
    for (const c of f.prop.contacts) c.gone = false
    for (const piece of f.prop.pieces) if (piece.indices) {
      writeIndices(piece,false)
      delete piece.indices
    }
  }
  obs.flights.length = 0
}
