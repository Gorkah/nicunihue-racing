import { roundabouts } from './roundabouts.js'
import { campusBuildings } from './campusBuildings.js'
import { buildCampus } from './campus.js'
import { campusDetail, overhead } from './campusDetail.js'
import { campusLife } from './campusLife.js'
import { Streets } from './streets.js'
import * as T from '../../lib/three.module.js'
import { RGBELoader } from '../../lib/RGBELoader.js'
import { Road, X0, Z0 } from './road.js'
import { Terrain } from './terrain.js'
import { Vegetation } from './vegetation.js'
import { Obstacles, buildRoad, buildRails, buildWalls, buildBuildings, buildObjects, buildLandmarks } from './scenery.js'
import { V } from './util.js'
import { skyDome } from './sky.js'
const bin = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer() }
export async function createWorld(scene, renderer, progress, campus = false) {
  let done = 0; const tick = (p) => p.then((v) => (progress(++done / 26), v)), tl = new T.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const tex = (u, srgb = true, rep = true) => tick(tl.loadAsync(u)).then((t) => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t })
  const A = 'assets/', D = campus ? 'data/uab/' : 'data/', [rb, gb, nb, fb, tb, W, o0, o1, o2, o3, far, floor, floorN, rock, rockN, asphalt, asphaltN, g0, g1, g2, hdr] = await Promise.all([...['road.bin', 'terrain.bin', 'near.bin', 'far.bin', 'trees.bin'].map((f) => tick(bin(D + f))), tick(fetch(D + 'world.json').then((r) => r.json())), ...['00', '10', '01', '11'].map((k) => tex(`${D}orto_${k}.webp`, true, false)), tex(D + 'orto_far.webp', true, false), tex(A + 'forest_floorDiffuse.jpg'), tex(A + 'forest_floornor_gl.jpg', false), tex(A + 'rock_face_03Diffuse.jpg'), tex(A + 'rock_face_03nor_gl.jpg', false), tex(A + 'asphalt_02Diffuse.jpg'), tex(A + 'asphalt_02nor_gl.jpg', false), tex(A + 'grass_medium_01.webp', true, false), tex(A + 'shrub_04.webp', true, false), tex(A + 'shrub_02.webp', true, false), tick(new RGBELoader().loadAsync(A + 'sky.hdr'))])
  const [det, vida, car, carb] = campus ? await Promise.all([...['detall', 'vida', 'carrers'].map((f) => fetch(`${D}${f}.json`).then((r) => r.json())), bin(D + 'carrers.bin')]) : [], sols = campus && (await tl.loadAsync(D + 'sols.webp'))
  const t = { orto: [o0, o1, o2, o3], far, floor, floorN, rock, rockN, asphalt, asphaltN, wet: { value: 0 } }
  hdr.mapping = T.EquirectangularReflectionMapping; scene.background = hdr; scene.backgroundRotation.y = scene.environmentRotation.y = 0; scene.environment = hdr
  // posición real del sol dentro del cielo HDR
  const d = hdr.image.data, w = hdr.image.width, h = hdr.image.height; let best = 0, bi = 0; for (let i = 0; i < w * h * 0.5; i++) { const v = d[i * 4]; if (v > best) { best = v; bi = i } }
  const u = ((bi % w) + 0.5) / w, vv = (Math.floor(bi / w) + 0.5) / h, th = vv * Math.PI, sunDir = V(Math.sin(th) * Math.cos((u - 0.5) * 2 * Math.PI), Math.cos(th), Math.sin(th) * Math.sin((u - 0.5) * 2 * Math.PI))
  const sky = skyDome(scene, sunDir)
  const road = new Road(rb, campus), terrain = new Terrain(gb, nb, fb, road), obs = new Obstacles(), step = () => new Promise((r) => setTimeout(r))
  let detail, streets, shut
  if (campus) {
    road.junctions = W.junctions; road.streets = car.net
    shut = roundabouts(scene, road, obs, t, car.stubs)
  }
  if (campus) {
    sols.anisotropy = aniso; sols.colorSpace = T.NoColorSpace; t.sols = { map: sols, box: det.sols }
    // el mismo mapa dice a la física qué zonas fuera de la calzada están pavimentadas
    const w = sols.image.width >> 1, h = sols.image.height >> 1, c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); c.drawImage(sols.image, 0, 0, w, h); const px = c.getImageData(0, 0, w, h).data, hard = new Uint8Array(w * h), [bx, bz, bw, bh] = det.sols; for (let i = 0; i < w * h; i++) hard[i] = px[i * 4] > 128 || px[i * 4 + 1] > 128
    terrain.paved = (x, z) => { const i = Math.floor(((x - bx) / bw) * w), j = Math.floor(((z - bz) / bh) * h); return i >= 0 && j >= 0 && i < w && j < h && hard[i + j * w] === 1 }
    W.objects = W.objects.filter((o) => o[0] !== 'lamp' || !overhead(det, road, o[3]))
  }
  terrain.build(scene, t); progress(0.84); await step(); if (campus) { streets = new Streets(scene, car, carb, terrain, t, obs, road); streets.own(0, shut, scene) } buildRoad(scene, road, terrain, t, W.roads); progress(0.88); await step(); buildRails(scene, road, obs, t); buildWalls(scene, W.walls, terrain, obs, t); (campus ? campusBuildings : buildBuildings)(scene, W.buildings, terrain, obs, road); progress(0.92); await step(); const { lamps } = buildObjects(scene, W, road, terrain, obs); if (campus) { buildCampus(scene, road, W, obs, terrain); detail = campusDetail(scene, det, road, terrain, obs); vida.cross = W.objects.filter((o) => o[0] === 'cross').map((o) => o[3]); const life = campusLife(scene, det, vida, road, terrain, obs, streets), train = detail.tick; detail = { life, tick: (dt, cam, car) => { train(dt, cam); life.tick(dt, cam, car) } } } else buildLandmarks(scene, terrain)
  const veg = new Vegetation(tb, terrain, scene, renderer, [g0, g1, g2]); progress(0.98)
  for (let i = 0; i < veg.n; i++) { const k = Math.floor(veg.k[i] / 3); if (k === 2 && veg.h[i] < 3.4) continue; if (veg.d[i] < 34) obs.circle(veg.x[i], veg.z[i], 0.09 + veg.h[i] * 0.013, veg.y[i] + veg.h[i], { kind: 'tree', soft: k === 2 ? 0.25 : 1.3 }) }
  const seen = new Set(), stops = W.objects.filter((q) => q[0] === 'bus' && q[5] && !seen.has(q[5]) && seen.add(q[5])).map((q) => ({ s: q[3], n: q[5], dir: campus ? 1 : q[4] }))
  // Recorte por distancia: el detalle pequeño lejano no se ve pero costaba más de la mitad de los triángulos; los reflejos solo usan lo cercano
  const parts = scene.children.flatMap((m) => (m.userData.parts ? m.children : m)).filter((m) => m.isMesh && !m.isInstancedMesh && !m.geometry.isInstancedBufferGeometry && m.frustumCulled).map((m) => { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); m.updateMatrixWorld(); const b = m.geometry.boundingSphere; return { m, c: b.center.clone().applyMatrix4(m.matrixWorld), r: b.radius } }).filter((q) => q.r < 400), last = V(1e9, 0, 0), dim = []
  const cull = (p) => { if (last.distanceToSquared(p) < 400) return; last.copy(p); dim.length = 0; for (const q of parts) { const d = q.c.distanceTo(p) - q.r; q.m.visible = d < (q.r < 60 ? 850 : 1500); if (q.m.visible && d > 260) dim.push(q.m) } }
  return { tick: detail?.tick, life: detail?.life, cull, dim, sky, stops, road, terrain, veg, obs, tex: t, sunDir, lamps, scene, streets, way: road, mode(k) { if (streets) { this.way = streets.set(k); detail.life.people.mode = k } return this.way }, ground: (x, z, g, s) => terrain.ground(x, z, g, s), obstacles: (x, z) => obs.near(x, z), grip: 1 }
}
