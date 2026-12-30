import { buildAlba, prepareAlba } from './alba.js'
import { bindParts } from './breakables.js'
import { roundabouts } from './roundabouts.js'
import { campusBuildings } from './campusBuildings.js'
import { buildCampus } from './campus.js'
import { campusDetail, overhead } from './campusDetail.js'
import { campusLife } from './campusLife.js'
import { Streets } from './streets.js'
import { Levels } from './nivells.js'
import { civica } from './civica.js'
import { biblioteca } from './biblioteca.js'
import { vila } from './vila.js'
import { quedada, enSolar } from './quedada.js'
import * as T from '../../lib/three.module.js'
import { RGBELoader } from '../../lib/RGBELoader.js'
import { Road, X0, Z0 } from './road.js'
import { Terrain } from './terrain.js'
import { Vegetation } from './vegetation.js'
import { Obstacles, buildRoad, buildRails, buildWalls, buildBuildings, buildObjects } from './scenery.js'
import { tibidabo } from './tibidabo.js'
import { audience } from './public.js'
import { V } from './util.js'
import { tidy } from './celdas.js'
import { sideStreets } from './laterales.js'
import { line } from './tren.js'
import { skyDome } from './sky.js'
const bin = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer() }
// ¿se puede mover un árbol de un punto a otro sin plantarlo en un camino ni meterlo en una casa?
function gap(street, obs) {
  const side = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax), o = {}
  return (x0, z0, x, z) => street(x, z, o).in < -0.6 && !obs.near(x, z).segs.some((q) => q.kind === 'wall' && q.top - q.bot > 3 && side(q.ax, q.az, q.bx, q.bz, x0, z0) * side(q.ax, q.az, q.bx, q.bz, x, z) < 0 && side(x0, z0, x, z, q.ax, q.az) * side(x0, z0, x, z, q.bx, q.bz) < 0)
}
// `map`: carpeta de datos ('' es La Rabassada). Las carreteras de Collserola comparten ortofoto y horizonte
export async function createWorld(scene, renderer, progress, map = '', info = {}) {
  const campus = map === 'uab', extra = !!map && !campus
  let done = 0; const tick = (p) => p.then((v) => (progress(++done / 26), v)), tl = new T.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const tex = (u, srgb = true, rep = true) => tick(tl.loadAsync(u)).then((t) => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t })
  const A = 'assets/', D = map ? `data/${map}/` : 'data/', S = campus ? D : 'data/', [rb, gb, nb, fb, tb, W, o0, o1, o2, o3, far, floor, floorN, rock, rockN, asphalt, asphaltN, g0, g1, g2, hdr] = await Promise.all([...[D + 'road.bin', D + 'terrain.bin', D + 'near.bin', S + 'far.bin', D + 'trees.bin'].map((f) => tick(bin(f))), tick(fetch(D + 'world.json').then((r) => r.json())), ...['00', '10', '01', '11'].map((k) => tex(`${S}orto_${k}.webp`, true, false)), tex(S + 'orto_far.webp', true, false), tex(A + 'forest_floorDiffuse.webp'), tex(A + 'forest_floornor_gl.jpg', false), tex(A + 'rock_face_03Diffuse.webp'), tex(A + 'rock_face_03nor_gl.webp', false), tex(A + 'asphalt_02Diffuse.webp'), tex(A + 'asphalt_02nor_gl.jpg', false), tex(A + 'grass_medium_01.webp', true, false), tex(A + 'shrub_04.webp', true, false), tex(A + 'shrub_02.webp', true, false), tick(new RGBELoader().loadAsync(A + 'sky.hdr'))])
  const [det, vida, car, niv, carb, alba, patch, detailMap, surface, land, races] = campus ? await Promise.all([...['detall', 'vida', 'carrers', 'nivells'].map((f) => fetch(`${D}${f}.json`).then((r) => r.json())), bin(D + 'carrers.bin'), fetch(D+'alba.json').then(r=>r.json()), bin(D+'alba.bin'),fetch(D+'alba-detall.json').then(r=>r.json()),bin(D+'alba-firme.bin'),tl.loadAsync(D+'alba-sols.webp'),fetch(D+'alba-routes.json').then(r=>r.json())]) : [], sols = campus && (await tl.loadAsync(D + 'sols.webp'))
  const t = { orto: [o0, o1, o2, o3], far, floor, floorN, rock, rockN, asphalt, asphaltN, wet: { value: 0 } }
  hdr.mapping = T.EquirectangularReflectionMapping; scene.background = hdr; scene.backgroundRotation.y = scene.environmentRotation.y = 0; scene.environment = hdr
  // posición real del sol dentro del cielo HDR
  const d = hdr.image.data, w = hdr.image.width, h = hdr.image.height; let best = 0, bi = 0; for (let i = 0; i < w * h * 0.5; i++) { const v = d[i * 4]; if (v > best) { best = v; bi = i } }
  const u = ((bi % w) + 0.5) / w, vv = (Math.floor(bi / w) + 0.5) / h, th = vv * Math.PI, sunDir = V(Math.sin(th) * Math.cos((u - 0.5) * 2 * Math.PI), Math.cos(th), Math.sin(th) * Math.sin((u - 0.5) * 2 * Math.PI))
  const sky = skyDome(scene, sunDir)
  const road = new Road(rb, campus || extra, extra), terrain = new Terrain(gb, nb, fb, road), obs = new Obstacles(), step = () => new Promise((r) => setTimeout(r))
  let detail, streets, shut, sitios
  if (campus) {
    prepareAlba(terrain,car,W,patch,races)
    road.junctions = W.junctions; road.streets = car.net; terrain.levels = new Levels(niv, W.buildings)
    shut = roundabouts(scene, road, obs, t, car.stubs)
  }
  if (campus) {
    sols.anisotropy = aniso; sols.colorSpace = T.NoColorSpace; t.sols = { map: sols, box: det.sols, land, region: [-2512,-1456,1060,1252] }
    // el mismo mapa dice a la física qué zonas fuera de la calzada están pavimentadas
    const w = sols.image.width >> 1, h = sols.image.height >> 1, c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); c.drawImage(sols.image, 0, 0, w, h); const px = c.getImageData(0, 0, w, h).data, hard = new Uint8Array(w * h), [bx, bz, bw, bh] = det.sols; for (let i = 0; i < w * h; i++) hard[i] = px[i * 4] > 128 || px[i * 4 + 1] > 128
    terrain.paved = (x, z) => { const i = Math.floor(((x - bx) / bw) * w), j = Math.floor(((z - bz) / bh) * h); return i >= 0 && j >= 0 && i < w && j < h && hard[i + j * w] === 1 }
    W.objects = W.objects.filter((o) => o[0] !== 'lamp' || !overhead(det, road, o[3]))
  }
  if (!campus) { // nada se planta en las calles laterales, y ahí las ruedas pisan asfalto
    const rail = (W.tren?.vies || []).map((a) => ['via', 5, a.filter((_, i) => i % 3 < 2)]), street = (road.side = sideStreets(W.roads.concat(rail))), o = {}; road.busy = (x, z) => street(x, z, o).in > -0.3; terrain.paved = (x, z) => street(x, z, o).in > 0 && !o.dirt
  }
  if (campus) { const [a, b] = det.rail; terrain.open((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[3] - a[0], a[4] - a[1]), a[2] - 0.6, 6.9, 6.6, 3) }
  terrain.build(scene, t); const upper = campus ? terrain.levels.over(terrain) : terrain; progress(0.84); await step(); if (campus) { streets = new Streets(scene, car, carb, terrain, t, obs, road); streets.own(0, shut, scene); road.busy = (x, z) => streets.on(x, z) } buildRoad(scene, road, terrain, t, W.roads); progress(0.88); await step(); buildRails(scene, road, obs, t); buildWalls(scene, W.walls, terrain, obs, t, road); terrain.levels?.build(scene, terrain, road, obs); (campus ? campusBuildings : buildBuildings)(scene, W.buildings, terrain, obs, road); progress(0.92); await step(); const { lamps } = buildObjects(scene, W, road, terrain, obs, info.road); if (campus) { buildCampus(scene, road, W, obs, upper); detail = campusDetail(scene, det, road, upper, obs); vida.cross = W.objects.filter((o) => o[0] === 'cross').map((o) => o[3]); const life = campusLife(scene, det, vida, road, upper, obs, streets), train = detail.tick; detail = { life, tick: (dt, cam, car) => { train(dt, cam); life.tick(dt, cam, car) } } } else { const cima = tibidabo(scene, terrain, t, obs, road), tren = W.tren && line(scene, W, terrain, obs, road); detail = { waiting: tren?.waiting, tick: (dt, cam) => { cima.tick(dt, cam); tren?.tick(dt, cam) } } }
  let trees = tb; if (campus) { detailMap.trees = detailMap.trees.filter((q) => !enSolar(q[0], q[1], 3.5)); const park = buildAlba(scene,terrain,t,obs,car,alba,tb,detailMap,surface,streets,detail.life.people), before = detail.tick; trees = park.trees; detail.tick = (dt, cam, c) => { before(dt, cam, c); park.tick(dt, cam, c); sitios.stradi.tick(cam) }; civica(scene, niv, terrain, obs, detail.life.people, streets); sitios = { maquina: biblioteca(scene, niv, terrain, obs, detail.life.people), bar: vila(scene, niv, terrain, obs, detail.life.people, [g2, g1]), stradi: quedada(scene, terrain, t, obs, detail.life.people) } }
  const veg = new Vegetation(trees, terrain, scene, renderer, [g0, g1, g2], campus ? null : gap(road.side, obs)); if (campus) veg.trim(streets.routes); progress(0.98)
  for (let i = 0; i < veg.n; i++) { const k = Math.floor(veg.k[i] / 3); if (!veg.h[i] || (k === 2 && veg.h[i] < 3.4)) continue; if (veg.d[i] < 34) obs.circle(veg.x[i], veg.z[i], 0.09 + veg.h[i] * 0.013, veg.y[i] + veg.h[i], { kind: 'tree', soft: k === 2 ? 0.25 : 1.3 }) }
  if (!campus) { const crowd = audience(scene, road, terrain, obs, info.ends, detail.waiting), cima = detail.tick; detail.tick = (dt, cam, car) => { cima(dt, cam); crowd.tick(dt, cam, car) } }
  const seen = new Set(), stops = W.objects.filter((q) => q[0] === 'bus' && q[5] && !seen.has(q[5]) && seen.add(q[5])).map((q) => ({ s: q[3], n: q[5], dir: campus ? 1 : q[4] }))
  // Recorte por distancia: cada objeto se deja de dibujar cuando ocuparía tres o cuatro píxeles; los reflejos solo usan lo cercano
  for (const g of [scene, ...scene.children.filter((q) => q.userData.parts)]) tidy(g)
  bindParts(scene)
  const parts = scene.children.flatMap((m) => (m.userData.parts ? m.children : m)).filter((m) => m.isMesh && !m.isInstancedMesh && !m.geometry.isInstancedBufferGeometry && m.frustumCulled).map((m) => { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); m.updateMatrixWorld(); const b = m.geometry.boundingSphere, size = m.userData.size ?? b.radius; return { m, c: b.center.clone().applyMatrix4(m.matrixWorld), r: b.radius, far: m.userData.far ?? (size < 60 ? Math.max(240, Math.min(850, size * 420)) : 1500) } }).filter((q) => q.r < 400), last = V(1e9, 0, 0), dim = []
  const cull = (p) => { if (last.distanceToSquared(p) < 400) return; last.copy(p); dim.length = 0; for (const q of parts) { const d = q.c.distanceTo(p) - q.r; q.m.visible = d < q.far; if (q.m.visible && d > 260) dim.push(q.m) } }
  return { sitios, map, info, tick: detail?.tick, life: detail?.life, cull, dim, sky, stops, road, terrain, veg, obs, tex: t, sunDir, lamps, scene, streets, way: road, mode(k) { if (streets) { this.way = streets.set(k); terrain.tourActive = k; detail.life.people.mode = k } return this.way }, ground: (x, z, g, s, y) => terrain.ground(x, z, g, s, y), obstacles: (x, z) => obs.near(x, z), grip: 1 }
}
