import * as T from '../../lib/three.module.js'
// Reflejos en vivo: cubo de entorno alrededor del coche, una cara por fotograma. También sirve de luz indirecta local
export class LiveEnv {
  constructor(r, scene) { this.r = r; this.scene = scene; this.rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: false }); this.cube = new T.CubeCamera(0.3, 4000, this.rt); this.cube.coordinateSystem = r.coordinateSystem; this.cube.updateCoordinateSystem(); this.pm = new T.PMREMGenerator(r); this.i = 0; this.out = null; this.mats = new Set(); this.far = new T.Vector3(1e6, 0, 1e6) }
  attach(root) { root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m.isMeshStandardMaterial && !m.userData.noEnv && m.roughness < 0.5) { this.mats.add(m); if (this.out && m.envMap !== this.out.texture) { m.envMap = this.out.texture; m.needsUpdate = true } } }) }
  face(W, root, p) {
    const r = this.r, { veg, sky } = W, L = [...veg.lod, ...veg.tuft].filter((m) => m.visible), a = r.shadowMap.autoUpdate, lc = veg.cam.value.clone(); this.cube.position.set(p[0], p[1] + 0.55, p[2]); this.cube.updateMatrixWorld(true)
    // árboles en versión ligera y sin disco solar: el brillo del sol ya lo pone la luz directa
    for (const m of L) m.visible = false; for (const m of W.dim) m.visible = false; veg.cam.value.copy(this.far); root.visible = false; sky.uniforms.disk.value = 0; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt, this.i); r.clear(); r.render(this.scene, this.cube.children[this.i]); r.setRenderTarget(null)
    for (const m of L) m.visible = true; for (const m of W.dim) m.visible = true; veg.cam.value.copy(lc); root.visible = true; sky.uniforms.disk.value = 1; r.shadowMap.autoUpdate = a
    if (++this.i === 6) { this.i = 0; this.bake() }
  }
  bake() { const first = !this.out; this.out = this.pm.fromCubemap(this.rt.texture, this.out); if (first) for (const m of this.mats) { m.envMap = this.out.texture; m.needsUpdate = true } }
  all(W, root, p) { this.i = 0; for (let k = 0; k < 6; k++) this.face(W, root, p) }
}
