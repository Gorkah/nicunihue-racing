import { lobby, readRoom, roomURL } from './game/online.js?v=5'
import { Carrera } from './game/carrera.js'
import { crearMenu, FICHA, GARAJE } from './game/menu.js'
import { puesto } from './game/puestos.js'
import { restorePosts, updateFlights } from './world/breakables.js'
import * as T from '../lib/three.module.js'
import { createWorld } from './world/world.js'
import { arch } from './world/scenery.js'
import { odor } from './fx/odor.js'
import { Post } from './fx/post.js'
import { LiveEnv } from './fx/reflect.js'
import { Noche } from './fx/noche.js'
import { DE_DIA } from './world/util.js'
import { GHOSTS } from './game/rivals.js?v=5'
import { CARS } from './cars/specs.js'
import { createCar, pose as poseCar, shade } from './cars/car.js'
import { ESCAPE_METRES, ESCAPE_SECONDS } from './game/patrol.js'
import { Squad } from './game/squad.js'
import { Traffic } from './game/traffic.js?v=dedo2'
import { rearView, sideMats } from './cars/cabin.js'
import { Car, STEP } from './phys/car.js'
import { CarAudio } from './audio/audio.js'
import { Radio } from './audio/radio.js'
import { Rueda } from './game/rueda.js'
import { Particles, Skids, Leaves, Drops } from './game/fx.js'
import { Input, bindTouch, tap } from './game/input.js?v=dedo2'
import { Ayuda } from './game/ayuda.js'
import { paceNotes, say, CoDriver } from './game/notes.js'
import { dailyMode, dailyTime, invited } from './game/daily.js?v=dedo2'
import { Hud, fmt } from './game/hud.js?v=3'
import { Loro } from './game/loro.js'
import { PODERES, Poderes } from './game/poderes.js'
import { MEDALLAS, Mision, medalla, punto, salida } from './game/misiones.js'
import { Cine, prepara, despide, recoge } from './game/cine.js'
import { Segueix, FRASES_POLI, prepara as preparaFocus } from './game/segueix.js'
import { Huida, prepara as preparaHuida, despide as despidePoli, recoge as recogePoli } from './game/huida.js'
import { ACTOS, CAPITULOS, abierto, acto, dialogos, reglas } from './game/historia.js'
import { GENTE, cara, frase, habla, parrilla } from './game/personajes.js'
import { Charla, FIG, despide as despideCharla, recoge as recogeCharla } from './game/charla.js'
import { Recogida, averia } from './game/recoge.js'
import { Encargo } from './game/encargo.js'
import { VEUS } from './game/veus.js'
const $ = (i) => document.getElementById(i), V = (...a) => new T.Vector3(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('palms2.' + k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem('palms2.' + k, JSON.stringify(v)) } catch { } } }
// nombre, metro de salida, metro de meta (negativo: desde el final), longitud del recorrido, mapa y vallado. El orden no se toca: las marcas guardadas y el reto diario van por número
const STAGES = [['La Rabassada', 40, -70, 11386, '', 0], ['Subida al collado', 40, 5650, 11386, '', 0], ['Collado a Sant Cugat', 5650, -70, 11386, '', 0], ['Curvas de la Rabassada', 2500, 5400, 11386, '', 0],
  ['Circuit UAB', 2, -2, 4576, 'uab', 0], ['Font del Carme', 2, -2, 1866, 'uab', 1], ['Vila Universitària', 2, -2, 966, 'uab', 2], ['Volta de Bellaterra', 2, -2, 1698, 'uab', 3], ['Gran Volta UAB', 2, -2, 4486, 'uab', 4], ['Exploración libre', 2, -2, 0, 'uab', -1],
  ['Túnel de la Cívica', 2, -2, 2948, 'uab', 5], ['Anella Nord', 2, -2, 3354, 'uab', 6], ['Doble Cívica', 2, -2, 3836, 'uab', 7], ['Volta d’Humanitats', 2, -2, 1194, 'uab', 8], ['Pujada al Pere Calders', 10, -22, 1720, 'uab', 9], ['Carme, Vila i Eix', 2, -2, 3208, 'uab', 10], ['La Integral', 2, -2, 5272, 'uab', 11],
  ['Horta a Cerdanyola', 40, -70, 5630, 'horta', 0], ['Valldaura a Cerdanyola', 1130, -70, 5630, 'horta', 0],
  ['Tibidabo a les Planes', 40, -70, 8128, 'tibidabo', 0], ['Pujada al temple', 40, 1790, 8128, 'tibidabo', 0], ['Del temple a Vallvidrera', 1815, 4470, 8128, 'tibidabo', 0], ['Vallvidrera a les Planes', 3330, -70, 8128, 'tibidabo', 0]]
const mapOf = (i) => STAGES[i]?.[4] ?? ''
// lo que cambia de un mapa a otro: rótulos, sentidos, prefijo de las marcas, color de los hitos y carpeta de datos (la clave)
const MAPS = {
  '': { name: 'La Rabassada', road: 'BP-1417', from: 'Barcelona – Sant Cugat', dirs: ['A Sant Cugat', 'A Barcelona'], key: '' },
  horta: { name: 'Carretera d’Horta', road: 'BV-1415', from: 'Horta – Cerdanyola', dirs: ['A Cerdanyola', 'A Horta'], key: 'horta.', arc: 'HORTA' },
  tibidabo: { name: 'Tibidabo i Vallvidrera', road: 'BV-1418', from: 'Tibidabo – Vallvidrera – les Planes', dirs: ['A les Planes', 'Al Tibidabo'], key: 'tibidabo.', arc: 'TIBIDABO' },
  uab: { name: 'Campus de la UAB', road: 'UAB', from: 'Campus de Bellaterra', dirs: ['Horario', 'Antihorario'], key: 'uab2.' }
}
// una subida no tiene sentido horario, y los que se cruzan por encima de sí mismos, tampoco
const SENSE = { 9: ['Campus UAB', 'Stradivarius HQ'], 12: ['Normal', 'Inverso'], 14: ['Subida', 'Bajada'], 16: ['Normal', 'Inverso'] }
// Los tramos locales se añaden al final para conservar los índices del reto diario.
const albaStages = [
  ['Circuit · Avinguda de la Ciència',2266], ['Circuit · Stradivarius',1512], ['Circuit · Sener i ALBA',1610],
  ['Sprint · Pont de la UAB',1300,'Al Sincrotró','Al campus'],
  ['Sprint · Creu Casas',1206,'A la BP-1413','A Stradivarius'],
  ['Sprint · BP-1413',1854,'Al Castell','A Sant Cugat'],
  ['Gran Circuit · UAB + Alba',9068]
]
albaStages.forEach(([name,length,to,from], i) => {
  SENSE[STAGES.length] = to ? [to,from] : ['Normal','Inverso']
  STAGES.push([name,to?22:2,to?-22:-2,length,'uab',12+i])
})
const sense = (i) => SENSE[i] || MAPS[mapOf(i)].dirs
const daily = await dailyMode(STAGES, CARS, (i, d) => sense(i)[d > 0 ? 0 : 1])
const room = !daily && new URLSearchParams(location.search).has('online') ? readRoom(location.hash, STAGES, CARS) : null
let online
const asked = new URLSearchParams(location.search).get('map') || '', map = room ? mapOf(room.setup.stage) : daily ? mapOf(daily.setup?.stage) : Object.hasOwn(MAPS, asked) ? asked : '', campus = map === 'uab'
const CAMS = ['chase', 'in', 'hood', 'far']
const canvas = $('view'), renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping
const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, 0.1, 21000), post = new Post(renderer), input = new Input(), audio = new CarAudio(), co = new CoDriver()
// pantalla táctil en la mano: ahí se empieza con los mandos fáciles y, si es un móvil, con gráficos ligeros
const coarse = matchMedia('(pointer: coarse)').matches, phone = coarse && Math.min(screen.width, screen.height) < 600
const opt = { car: 'abarth', stage: 3, dir: 1, modo: 'carrera', nivel: 1, assist: 1, gearbox: 1, wet: 0, hora: 1, gfx: phone ? 0 : 1, vol: 0.8, radio: 'stradi', volRadio: 0.8, codriver: true, cam: 'chase', lc: true, traffic: 1, poder: 1, spm: 1, ult: 4, mando: 0, giro: 0, cap: 0, ...store.get('opt', {}), ...daily?.setup, ...room?.setup }; if (!CARS.some((c) => c.id === opt.car)) opt.car = 'abarth'
// El reglamento del reto no sustituye los ajustes del garaje.
function saveOptions() {
  if (!daily && !room) return store.set('opt', opt)
  const { cam, vol, radio, volRadio, codriver, gfx, mando, giro } = opt
  store.set('opt', { ...store.get('opt', {}), cam, vol, radio, volRadio, codriver, gfx, mando, giro })
}
const radio = new Radio(audio, opt, { guarda: () => saveOptions(), avisa: (t) => hud?.msg(t, 1.6), despierta: () => G && audio.start(G.spec).catch(console.warn), rotulo, locuta: (t) => { if (campus && opt.codriver && state === 'race' && !G.mision && !window.speechSynthesis?.speaking) co.locuta(t) } }), rueda = new Rueda(radio)
// Qué suena: unos segundos al cambiar de emisora o de canción
let rotT; function rotulo(q) { const el = $('sintonia'); clearTimeout(rotT); if (!q) return el.classList.remove('on'); el.children[0].textContent = q.f ? `${q.n} ${q.f}` : q.n; el.children[1].textContent = q.t; el.children[2].textContent = q.a; el.classList.add('on'); rotT = setTimeout(() => el.classList.remove('on'), 5200) }
const freeIndex = 9, isFree = () => opt.stage === freeIndex
if (!STAGES[opt.stage] || mapOf(opt.stage) !== map) opt.stage = STAGES.findIndex((s) => s[4] === map)
if (opt.modo === 'mision') opt.modo = 'libre' // las misiones sueltas de antes ahora son capítulos de la historia
if (opt.modo === 'historia' && !daily && !room) { if (campus) opt.stage = reglas(CAPITULOS[opt.cap] || CAPITULOS[0]).stage; else { Object.assign(opt, { ...opt.antes, stage: opt.stage }); delete opt.antes; opt.modo = 'carrera' } } else if (isFree() ? !['libre', 'online'].includes(opt.modo) : opt.modo === 'libre') opt.modo = isFree() ? 'libre' : 'carrera'
// carrera contra los tres rivales: sin tráfico; los superpoderes y la SPM se eligen, igual que en las salas
const hist = () => (!daily && !room && campus && opt.modo === 'historia' ? CAPITULOS[opt.cap] || CAPITULOS[0] : null)
const corre = () => !daily && !room && !isFree() && (opt.modo === 'carrera' || !!hist()?.duelo)
const poder = () => (!daily && (room || corre()) && +opt.poder ? PODERES[opt.car] : undefined)
// el encargo del capítulo, si lo tiene: sobre el campus abierto, con crono
const mision = () => hist()?.m || null
const patrullan = () => (corre() || room || mision() ? !!+opt.spm : true)
document.title = 'Nicunihue Racing — ' + MAPS[map].name
// recorrido vallado del campus que toca: 0 el circuito, 1… los demás
const fenced = () => (isFree() ? W.streets.free : STAGES[opt.stage][5])
let leaves, env, envDirty = 2, W, sun, hemi, parts, skids, drops, hud, G = null, spm = null, traffic = null, state = 'load', scaleQ = 1, acc = 0, archs = []
const cache = new Map()
// el coche de alguien, para la parrilla o para la calle; se carga una vez y sirve para todo
const modelo = (id) => { if (!cache.has(id)) cache.set(id, createCar(CARS.find((c) => c.id === id)).then((m) => (env.attach(m.root), m)).catch((e) => { cache.delete(id); throw e })); return cache.get(id) }
// quién corre contigo: los del capítulo o tres al azar. En el móvil, en carrera suelta, con coches como el tuyo para no bajar tanto
let rivales = null, dicho = 0
const elenco = async (nuevos) => { const h = hist(), l = h?.duelo || (nuevos || !rivales || rivales.some((q) => GENTE[q.id].coche === opt.car) ? parrilla(opt.car) : rivales.map((q) => q.id)); rivales = await Promise.all(l.map(async (id) => { const c = GENTE[id].coche, spec = CARS.find((q) => q.id === c); if (phone && !h) return { id }; try { return { id, m: await modelo(c), spec } } catch (e) { console.warn('Rival sin su coche:', e); return { id } } })) }
// alguien habla mientras conduces: como mucho una frase cada pocos segundos
function dice(id, que, texto) { const n = performance.now(); if (!texto && n < dicho) return; const t = texto || frase(id, que); if (!t) return; const v = VEUS[t]; dicho = n + (texto ? 3800 : 5200); habla(id, t, Math.max(1.7 + t.length * 0.045, (v?.[1] || 0) + 0.4)); v ? audio.voz(v[0]) : audio.calla?.() }
// las frases con voz de quien sale ahora: se piden al empezar
function voces() { const h = hist(), l = (rivales && corre() ? rivales : []).flatMap((q) => Object.values(GENTE[q.id].f).flat()); if (h) l.push(...dialogos(h).map((q) => q[1])); audio.frases?.(l.filter((t) => VEUS[t]).map((t) => VEUS[t][0])) }
function size() { const q = [0.8, 1, 1.35][opt.gfx], w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, cap = Math.sqrt([1.2e6, 2.2e6, 4.2e6][opt.gfx] / (w * h)), r = clamp(Math.min(Math.min(devicePixelRatio, 2) * 0.75 * q, cap) * scaleQ, 0.5, 2); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * r), Math.round(h * r), false); cam.aspect = w / h; cam.updateProjectionMatrix(); post.size(Math.round(w * r), Math.round(h * r), opt.gfx ? 4 : 2); parts && (parts.mat.uniforms.h.value = (h * r) / (2 * Math.tan((cam.fov * Math.PI) / 360))); const s = [2048, 4096, 4096][opt.gfx]; if (sun && sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null } }
// Luz del cielo: `atardecer` lleva el sol al oeste-suroeste, bajo y cálido, como se pone de verdad en Collserola (x al este, z al sur)
const LUZ = {
  dia: { sol: [0xfff0d8, 3.4], cielo: [0xcfe0ff, 0x8a7a5c, 1.45], env: 0.9, haze: [0.62, 0.71, 0.82], zen: [0.105, 0.235, 0.52], gain: 1.3, fog: [0.744, 0.852, 0.984], den: 0.00017 },
  gris: { sol: [0xfff0d8, 0.9], cielo: [0xcfe0ff, 0x8a7a5c, 1.7], env: 0.8, haze: [0.55, 0.59, 0.63], zen: [0.34, 0.39, 0.45], gain: 0.95, fog: [0.5225, 0.5605, 0.5985], den: 0.00052 },
  tarde: { sol: [[1, 0.58, 0.27], 8.5], cielo: [[0.9, 0.66, 0.56], [0.42, 0.29, 0.2], 1.35], env: 2, haze: [1.08, 0.61, 0.34], zen: [0.1, 0.15, 0.36], gain: 1.25, fog: [1.05, 0.63, 0.4], den: 0.0003, expo: 1.05 },
  noche: { sol: [[0.56, 0.69, 1], 0.95], cielo: [[0.46, 0.56, 0.9], [0.34, 0.35, 0.42], 0.55], env: 0.9, haze: [0.026, 0.033, 0.058], zen: [0.005, 0.0085, 0.022], gain: 1, fog: [0.024, 0.030, 0.052], den: 0.00022, expo: 1.7, amb: [0.145, 0.183, 0.285], luna: [0.05, 0.062, 0.095] }
}
const OCASO = new T.Vector3().setFromSphericalCoords(1, (76 * Math.PI) / 180, Math.atan2(Math.sin((240 * Math.PI) / 180), -Math.cos((240 * Math.PI) / 180))), tinta = (c, v) => (Array.isArray(v) ? c.setRGB(...v) : c.set(v))
const LUNA = new T.Vector3().setFromSphericalCoords(1, (52 * Math.PI) / 180, Math.atan2(Math.sin((205 * Math.PI) / 180), -Math.cos((205 * Math.PI) / 180))), nocturno = () => +opt.hora === 2
let mediodia = null, claro = null, noche = null; const cupula = {}
// el cielo de la foto es de mediodía y enfriaba el asfalto: al atardecer la luz ambiente sale de la propia cúpula, sin el disco del sol y con suelo oscuro (si no, los túneles brillan)
function ambiente() {
  claro ??= scene.environment; if (!opt.hora) return claro; if (cupula[opt.hora]) return cupula[opt.hora].texture
  const s = new T.Scene(), g = new T.PMREMGenerator(renderer), d = W.sky.uniforms.disk; d.value = 0; s.add(new T.Mesh(new T.SphereGeometry(1, 48, 24), W.sky)); const q = new T.Mesh(new T.CircleGeometry(9, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: nocturno() ? new T.Color(0.012, 0.013, 0.018) : new T.Color(0.13, 0.095, 0.075) })); q.position.y = -0.25; s.add(q); const c = (cupula[opt.hora] = g.fromScene(s, 0, 0.1, 10)); d.value = 1; g.dispose(); return c.texture
}
function weather() {
  const w = opt.wet, L = LUZ[nocturno() ? 'noche' : opt.hora ? 'tarde' : w ? 'gris' : 'dia'], u = W.sky.uniforms; W.tex.wet.value = w; W.grip = w ? 0.72 : 1
  mediodia ??= W.sunDir.clone(); W.sunDir.copy(nocturno() ? LUNA : opt.hora ? OCASO : mediodia); noche ??= new Noche(scene, W); noche.on = nocturno(); parts.mat.uniforms.luz.value = nocturno() ? 0.09 : 1; for (const m of DE_DIA) m.color.copy(m.userData.c ??= m.color.clone()).multiplyScalar(nocturno() ? 0.05 : 1)
  tinta(sun.color, L.sol[0]); sun.intensity = L.sol[1]; tinta(hemi.color, L.cielo[0]); tinta(hemi.groundColor, L.cielo[1]); hemi.intensity = L.cielo[2] * (state === 'menu' ? 1.9 : 1); scene.environmentIntensity = L.env
  u.haze.value.setRGB(...L.haze); u.zen.value.setRGB(...L.zen); u.gain.value = L.gain; scene.fog.color.setRGB(...L.fog); scene.fog.density = L.den; scene.environment = ambiente()
}
async function setCar(id) {
  const spec = CARS.find((c) => c.id === id); opt.car = id; saveOptions(); let m = cache.get(id); if (!m) { $('cname').textContent = 'Cargando…'; m = createCar(spec); cache.set(id, m) } m = await m; if (opt.car !== id) return
  if (G) { G.m.cabin && (G.m.cabin.steer.rotation.z = 0); scene.remove(G.m.root) } const c = new Car(spec, W); c.repair(); dent(c); G = { ...(G || {}), spec, m, c, dirt: 0, shield: null, whirl: 0, fire: 0 }; m.def.update(c.lattice); m.def.u.dirt.value = 0; scene.add(m.root); env.attach(m.root); place(); envDirty = 2; paintUI(); if (audio.ctx) audio.start(spec).catch(console.warn)
}
const stage = () => { const [n, a, b] = STAGES[opt.stage], B = b < 0 ? W.way.L + b : b; return opt.dir > 0 ? { n, a, b: B } : { n, a: B, b: a } }
function pose(s, dir) {
  // en el garaje, el coche se enseña siempre en Stradi: el paso de las máquinas es demasiado estrecho para la cámara
  if (mision()) { const m = mision(); if (!garaje && m.de[0] === 'tom') averia(W); if (!garaje) for (const p of [m.de[0], ...(m.pasos || [])]) punto(W, p); return salida(W, garaje ? { de: ['stradi'], a: 'bar' } : { ...m, a: m.pasos?.[0] || m.a }, 0) }
  if (isFree() && dir < 0) {
    const x=-2208+150, z=-2336+1190, g={n:[0,1,0]}
    W.ground(x,z,g,0)
    return {x,y:g.h,z,yaw:Math.atan2(-.139,-1),n:g.n}
  }
  const lane = dir * Math.max(0, W.way.at(s, 0, {}).hw * 0.45), p = W.way.at(s, lane, {}), yaw = Math.atan2(-p.tx * dir, -p.tz * dir), g = { n: [0, 1, 0] }; W.ground(p.x, p.z, g, 0, p.y + 0.6); return { x: p.x, y: g.h, z: p.z, yaw, n: [...g.n] } }
function place() { restorePosts(W.obs); endShot(); finCine(true); if (mision()) prepara(); if (mision()?.de[0] === 'tom') averia(W); else if (mision()) punto(W, mision().de[0]); if (mision()?.sigue) { preparaHuida(); preparaFocus(mision().sigue).catch(() => {}); audio.frases?.([...Object.keys(FRASES_POLI), 'focus'].map((f) => 'poli-' + f)) } G.mision?.dispose(); G.mision = !mision() ? null : mision().recoge ? new Recogida(scene, W, mision(), 0, { modelo: modelo('espace'), parts, G, dice: (t) => dice('tom', '', t), suena: () => { audio.boom?.(); camI.sh = 0.2 } }) : mision().sigue ? new Segueix(scene, W, mision(), 0, { env, G, dice: polikeo, toca: () => hud.msg('Cuidado: le has dado al bus', 1.8, 'mal') }) : mision().pasos ? new Encargo(scene, W, mision(), { modelo, dice: (q, t) => dice(q, '', t), avisa: (t, mal) => hud.msg(t, 1.8, mal ? 'mal' : ''), suena: () => { audio.chime(); input.rumble(0.4, 160) }, foto: (n) => (G.retrato = n) }) : new Mision(scene, W, mision(), 0); if (traffic) traffic.mas = G.mision?.c || null; hud.destino(null); $('pursuit').hidden = true; if (campus) W.mode(fenced()); const s = stage(), p = pose(s.a, opt.dir), c = G.c; traffic?.reset(campus ? fenced() : 0, opt.dir, !corre() && !!+opt.traffic, s.a); c.reset(p.x, p.y, p.z, p.yaw, p.n); c.repair(); dent(c); c.frozen = true; c.revving = false; G.fault = false; hud.alarm(false); bufada(mode() && !!opt[mode().opt], true); c.assist = +opt.assist; c.auto = !!+opt.gearbox; G.m.def.update(c.lattice); skids.clear(); drops.bill.clear(); drops.coil.clear(); G.offTrack = 0; G.prevS = s.a; for (const a of archs) scene.remove(a); const title = STAGES[opt.stage][0].toUpperCase(); archs = campus && !W.way.open ? (isFree() ? [] : [arch(W.way, 0, opt.stage === 4 ? title + ' · META' : title, '#007750')]) : [arch(W.way, s.a + 8 * opt.dir, 'SALIDA · ' + (campus ? title : MAPS[map].arc ?? MAPS[map].name.toUpperCase()), campus ? '#007750' : '#d3261c'), arch(W.way, s.b, 'META · ' + (campus ? title : MAPS[map].arc ?? MAPS[map].name.toUpperCase()), '#14181b')]; for (const a of archs) scene.add(a); W.obs.m.forEach((q) => q.circles.forEach((o) => (o.gone = false))); if (patrullan()) spm?.reset(opt.dir, isFree()); else spm?.units.forEach((u) => u.off()) }
// ---------- menú ----------
const power = (s) => s.hp || Math.round(Math.max(...s.torque.map(([r, t]) => (r * t) / 7023.5)))
function paintUI() { const s = G.spec, [cien, top, mu] = FICHA[s.id]; $('cname').textContent = s.name; $('cblurb').textContent = s.blurb; $('cspec').innerHTML = [['De 0 a 100', cien.toFixed(1).replace('.', ',') + ' s', (11 - cien) / 6.5], ['Velocidad punta', top + ' km/h', (top - 120) / 160], ['Agarre', mu.toFixed(2).replace('.', ',') + ' g', (mu - 0.9) / 0.22]].map(([a, b, v]) => `<div><dt>${a}</dt><dd>${b}</dd><i style="--v:${clamp(v, 0.08, 1).toFixed(2)}"></i></div>`).join(''); for (const b of $('cars').children) b.setAttribute('aria-checked', b.dataset.id === s.id); menu?.pinta() }
// Modos especiales: el A3 bufa y la Battle Bus sale con launch control a una rueda... a dos
const MODES = { a3: { opt: 'bufa', name: 'Modo bufada', msg: '¡Bufando!' }, espace: { opt: 'lc', name: 'Launch control', msg: 'Launch control: para, pisa freno y gas' }, leon: { opt: 'taz', name: 'Demonio de Tasmania', msg: '¡El demonio anda suelto!' }, golf: { opt: 'loro', name: 'Modo loro', msg: '¡Escudo de loro!' } }
const mode = () => daily || room || corre() ? undefined : MODES[G.spec.id]
function bufada(on, quiet) { const c = G.c, m = mode(); on = !!on && !!m; c.bufaOn = on && m.opt === 'bufa'; c.lcOn = on && m.opt === 'lc'; c.tazOn = on && m.opt === 'taz'; c.loroOn = on && m.opt === 'loro'; G.modeOn = on; for (const i of ['bufa', 'bufm']) $(i).setAttribute('aria-pressed', on); if (on && !quiet) { if (c.bufaOn) { c.puff = 1; G.burst = 0.55; camI.sh = Math.max(camI.sh, 0.05) } hud.msg(m.msg); if (c.tazOn && state !== 'count') polvora(); if (c.loroOn) { audio.shot('loro', 0.7); G.shield && (G.shield.flap = 1) } } if (on) G.bufaUsed = true }
// El grito del Demonio: «¡Pólvora!», remolino, llamarada y, cuando acaba, entra el hard techno
function polvora() { const n = performance.now(); G.cry = n; G.preview = n + 9000; G.whirl = 1.3; G.fire = 0.9; G.fk = 1.6; camI.sh = Math.max(camI.sh, 0.12); input.rumble(1, 600); audio.shot('polvora', 1.8); hud.msg('¡¡¡PÓLVORA!!!', 2.4) }
// El Focus ya viene con el lado izquierdo abollado de fábrica
function dent(c) {
  c.d0 = 0; if (!c.spec.dent) return; const L = c.lattice, [w, , l] = c.spec.dim; for (const [z, y, r, d] of c.spec.dent) for (const a of L.surface) { const x = L.rest[a * 3], Y = L.rest[a * 3 + 1], Z = L.rest[a * 3 + 2]; if (x > -w * 0.45) continue; const k = Math.exp(-(((Z - z * l) / r) ** 2) - ((Y - y) / 0.34) ** 2); L.d[a * 3] += d * k; L.d[a * 3 + 1] -= d * k * 0.18 } for (const b of L.beams) b[2] = L.len(b[0], b[1]); L.version++; L.dirty = false; c.d0 = c.damage
}
const breakIn = () => 400 + Math.random() * 600
function lore(prog) {
  // solo el aviso: el coche sigue corriendo igual
  if (G.spec.id === 'giulietta' && !G.fault && prog > G.breakAt) { G.fault = true; hud.alarm(true); audio.chime(); co.speak('Avería de motor. Otra vez.', true) }
}
let menu = null
const key = (car = opt.car, b = !!MODES[car] && (state === 'menu' ? opt[MODES[car].opt] : G?.bufaUsed)) => `${MAPS[map].key}t.${car}.${opt.stage}.${opt.dir}.${opt.wet}${+opt.traffic ? '.t' : ''}${b ? '.b' : ''}`
// la mejor marca del tramo con cualquier coche y modo, en las mismas condiciones
const record = () => CARS.flatMap((c) => [false, true].map((b) => ({ c, t: store.get(key(c.id, b))?.t }))).filter((q) => q.t > 0).sort((x, y) => x.t - y.t)[0]
// Cambia de circuito; los de otro mapa se cargan aparte
function elegir(i) {
  opt.stage = i; saveOptions()
  if (mapOf(i) !== map) { const url = new URL(location.href), to = mapOf(i); to ? url.searchParams.set('map', to) : url.searchParams.delete('map'); return location.assign(url) }
  place(); menu.pinta()
}
function cambia(k) { saveOptions(); if (k === 'wet' || k === 'hora') { weather(); envDirty = 2 } if (state === 'menu') place() }
// hay capítulos que se juegan con un coche concreto; al pasar a otro vuelve el tuyo
function suyo(c) { let id = opt.mio || opt.car; if (c?.sin === id) id = 'abarth'; if (c?.coche) { opt.mio = id; id = c.coche } else delete opt.mio; if (id !== opt.car) return setCar(id); saveOptions() }
function menuUI(tramos) {
  menu = crearMenu({ STAGES, mapOf, sense, libre: freeIndex, opt, store, MODES, W, tramos, elegir, cambia, suyo, capitulo: (c) => { saveOptions(); weather(); envDirty = 2; elegir(opt.stage); suyo(c) }, marca: () => store.get(key()), record })
  $('cars').replaceChildren(...Object.entries(GARAJE).map(([id, [name, color]]) => { const b = document.createElement('button'); b.dataset.id = id; b.setAttribute('role', 'radio'); b.innerHTML = `<i style="background:${color}"></i><span><b>${name}</b><small>${power(CARS.find((q) => q.id === id))} CV</small></span>`; b.onclick = () => { audio.resume(); setCar(id) }; return b }))
  for (const k of ['assist', 'gearbox', 'gfx']) { $(k).value = opt[k]; $(k).onchange = () => { opt[k] = +$(k).value; saveOptions(); if (k === 'gfx') size(); else if (state === 'menu') place() } }
  for (const e of document.querySelectorAll('[data-o]')) { const k = e.dataset.o; e.value = opt[k]; e.onchange = () => { opt[k] = +e.value; saveOptions(); pads() } }
  $('dailyTag').textContent = invited() ? '3 salidas' : 'Con invitación'
  $('start').onclick = () => (opt.modo === 'online' ? location.assign(roomURL('new', opt)) : start())
  $('bufm').onclick = () => { const k = mode()?.opt; if (!k) return; opt[k] = !opt[k]; saveOptions(); audio.start(G.spec).catch(console.warn).finally(() => bufada(opt[k])); menu.pinta() }; tap($('pz'), () => { act('pause'); $('pz').blur() }); tap($('bufa'), () => { act('bufa'); $('bufa').blur() }); const r = $('rev'); r.onpointerdown = () => { G.revOn = 1; audio.start(G.spec).catch(console.warn) }; r.onpointerup = r.onpointercancel = r.onpointerleave = () => (G.revOn = 0); r.onkeydown = (e) => { if (e.code === 'Space' && !e.repeat) { audio.start(G.spec).catch(console.warn); G.revOn = 1 } }; r.onkeyup = () => (G.revOn = 0); $('seat').onclick = () => { G.seat = !G.seat; $('seat').textContent = G.seat ? 'Ver exterior' : 'Ver interior' }
  $('codriver').checked = opt.codriver; $('codriver').onchange = () => { co.on = opt.codriver = $('codriver').checked; saveOptions() }; $('vol').value = opt.vol; $('vol').oninput = () => { audio.vol = opt.vol = +$('vol').value; saveOptions() }; co.on = opt.codriver; audio.vol = opt.vol
  for (const id of ['radioA', 'radioP']) radio.mandos($(id)); $('volR').value = opt.volRadio; $('volR').oninput = () => { opt.volRadio = +$('volR').value; radio.previa = performance.now() + 4000; saveOptions() }
  for (const d of document.querySelectorAll('[data-d]')) d.onclick = () => { const a = d.dataset.d; if (room && a === 'menu') return $('leaveRoom').click(); if (room && (a === 'again' || a === 'next')) return; if (daily && a === 'menu' && !daily.sure()) return; $('pause').close(); $('end').close(); if (daily && a !== 'go') { audio.mute(false); toMenu(); daily.end(G,opt,false); return } if (a === 'go') resume(); if (a === 'again') start(false); if (a === 'next') { if (hist()) menu.capitulo(opt.cap + 1); else elegir(menu.siguiente()); start() } if (a === 'menu') toMenu(); if (a === 'fix') { G.c.repair(); dent(G.c); if (G.fault) { G.fault = false; hud.alarm(false); G.breakAt = Math.abs(G.prevS - G.stage.a) + breakIn() } G.m.def.update(G.c.lattice); G.pen += 20; hud.msg('Reparado +20 s'); resume() } }
  $('pause').addEventListener('cancel', (e) => { e.preventDefault(); $('pause').close(); resume() }); $('end').addEventListener('cancel', (e) => e.preventDefault())
}
function toMenu() { garaje = true; habla(); audio.calla?.();  G.pod?.dispose(); G.pod = null; if (online?.solo) { online.dispose(); online = null } $('positions').hidden = !room; clearTouch(); state = 'menu'; document.body.className = 'menu'; $('menu').hidden = !!daily; $('hud').hidden = true; pads(); awake?.release().catch(() => {}); awake = null; co.stop(); weather(); place(); menu?.pinta(); G.seat = false; $('seat').textContent = 'Ver interior' }
let cargando = false, garaje = true
// en Stradi, quien habla y no está en pista enseña su coche al lado del tuyo; se va al acabar la escena
const visitas = new Map()
async function visita(h) {
  const l = [...new Set(h.charla.map((q) => q[0]))].filter((id) => !FIG.has(id) && GENTE[id].coche !== G.spec.id && id !== 'tom').slice(0, 2)
  for (const [k, id] of l.entries()) try { const M = await modelo(GENTE[id].coche); if (!M.root.parent) visitas.set(id, { M, lado: k ? -1 : 1, spec: CARS.find((c) => c.id === GENTE[id].coche) }) } catch (e) { console.warn('Sin el coche de ' + id + ':', e) }
}
function coloca() {
  const c = G.c, R = c.R, yaw = Math.atan2(R[2], R[8]), n = { n: [0, 1, 0] }
  for (const v of visitas.values()) { const d = v.lado * 5.2, x = c.p[0] + R[0] * d - R[2] * 1.5, z = c.p[2] + R[6] * d - R[8] * 1.5; W.ground(x, z, n, 0, c.p[1] + 1); v.p = [x, n.h, z]; v.yaw = yaw; v.dim = v.spec.dim; v.M.root.position.set(x, n.h + 0.012, z); v.M.root.rotation.set(0, yaw, 0); v.M.root.visible = true; scene.add(v.M.root); v.M.root.updateMatrixWorld(true) }
}
function despeja() { for (const v of visitas.values()) v.M.root.removeFromParent(); visitas.clear() }
async function start(escena = true) {
  if (cargando) return; if (opt.car !== G.spec.id) { cargando = true; try { await setCar(opt.car) } finally { cargando = false } } if (corre()) { cargando = true; audio.start(G.spec).catch((e) => console.warn('Sin sonido:', e)); const t = $('startT').textContent; $('startT').textContent = 'Cargando…'; await elenco(escena); $('startT').textContent = t; cargando = false } despeja(); { const h = hist(); if (escena !== false && h?.m?.de[0] === 'stradi' && h.charla?.length) { cargando = true; await visita(h); cargando = false } } habla(); dicho = 0; { const n = $('end').querySelector('[data-d=next]'); n.hidden = false; $('end').querySelector('[data-d=again]').after(n) } $('ef').hidden = true
  if (online?.solo) { online.dispose(); online = null }
  audio.start(G.spec).catch((e) => console.warn('Sin sonido:', e)); voces(); $('menu').hidden = true; $('hud').hidden = false; settle(); document.activeElement?.blur(); garaje = false; place(); const s = stage(); G.free = campus && isFree(); G.km = 0; G.notes = G.free ? [] : paceNotes(W.way, s.a, s.b, opt.dir); G.ni = 0; G.spoken = -1; G.t = 0; G.pen = 0; G.cd = 4.2; G.cdn = 9; G.splits = []; G.sp = [0.25, 0.5, 0.75].map((f) => s.a + (s.b - s.a) * f); G.stage = s; G.best = daily || room ? null : store.get(key()); daily?.begin(G); G.wrong = 0; G.top = 0; if (G.mision) { G.zone = ''; s.n = hist().t; G.best = null } G.medio = !hist()?.medio; G.largo = G.mision?.falta || 0; G.lanza = 7; G.fotos = []; G.retrato = null; $('fotos').replaceChildren(); $('fotos').hidden = $('polaroid').hidden = true; G.breakAt = breakIn(); G.bufaUsed = G.modeOn; G.pod?.dispose(); G.pod = poder() ? new Poderes(G.spec, G.m, parts, drops) : null; $('bufa').hidden = !mode() && !G.pod; $('bufa').className = G.pod ? 'poder' : ''; $('bufa').firstElementChild.textContent = (poder() || mode())?.name || ''; G.dirt = 0; G.m.def.u.dirt.value = 0; hud.reset(s, opt.dir); state = 'count'; weather(); G.aid = null; G.still = 0; document.body.className = G.free ? 'race free' : 'race'; if (corre()) { online = new Carrera(scene, G, W, hud, { nivel: opt.nivel, wet: opt.wet, dir: opt.dir, cien: FICHA[G.spec.id][0] * (G.spec.id === 'golfito' ? 1.4 : 1), poder: poder(), spm: patrullan() ? spm : null, gente: rivales, ritmo: hist()?.ritmo, dice }); $('positions').hidden = false; document.body.classList.add('corre') } presenta(); if (G.free && !G.mision) { state = 'race'; G.c.frozen = G.c.revving = false; hud.msg(opt.dir < 0 ? 'Parc de l’Alba' : 'Explora el campus a tu aire', 2); if (G.c.tazOn) polvora() } camI.snap = true; setCam(opt.cam); pads(); $('pads').classList.add('tip')
  const h = hist(); if (G.mision?.sigue && h.charla) G.mision.adelanta()
  if (h && escena !== false && h.charla?.length) {
    document.body.classList.remove('in'); coloca(); G.cine = new Charla({ scene, W, c: G.c, mision: G.mision, frases: h.charla, otros: () => [{ c: G.c }, ...(online?.bots || [])].map((b) => ({ p: b.c.p, yaw: Math.atan2(b.c.R[2], b.c.R[8]) })).concat([...visitas.values()]), fin: () => { audio.calla(); despeja(); finCine() }, aviso: (i) => { if (!i) G.mision?.revienta?.(); const v = VEUS[h.charla[i][1]]; v ? audio.voz(v[0]) : audio.calla() }, de: (id) => { if (visitas.has(id)) return visitas.get(id); const e = G.mision?.encargo ? G.mision.coche(id) : id === 'tom' && G.mision?.coche; if (e) return e; if (G.mision?.sigue === true && id === G.mision.m.sigue) return { p: [G.mision.x, G.mision.y, G.mision.z], yaw: Math.atan2(-G.mision.F.x, -G.mision.F.z), dim: G.mision.spec.dim }; const b = online?.bots?.find((q) => q.id === id); return b ? { p: b.c.p, yaw: Math.atan2(b.c.R[2], b.c.R[8]), dim: b.dim } : null } })
  } else if (corre() && !h && escena !== false && rivales.length) setTimeout(() => state === 'count' && dice(rivales[(Math.random() * rivales.length) | 0].id, 'salida'), 700)
  if (G.mision && escena !== false && !G.cine) { camI.mode = 'chase'; document.body.classList.remove('in'); G.cine = G.mision.sigue ? new Huida({ scene, W, mision: G.mision, c: G.c, dice: (f) => audio.shot('poli-' + f, 1.5), suena: () => audio.shot('poli-focus', 0.9), fin: () => finCine() }) : new Cine({ scene, W, mision: G.mision, c: G.c, guion: h.escena, voz: (t) => VEUS[t] && audio.voz(VEUS[t][0]), fin: () => { audio.calla(); finCine() } }) } else if (G.mision?.sigue && !h.charla) G.mision.adelanta()
}
// Polikeo te habla por el camino
function polikeo(f) { audio.shot('poli-' + f, 1.5); hud.msg(FRASES_POLI[f], 2.4) }
// La escena de Pico: la cuenta atrás espera a que acabe o a que se salte
function finCine(fuera) { const k = G?.cine; if (fuera) { recoge(); recogePoli(); recogeCharla() } if (!k) return; G.cine = null; k.acaba(); co.stop(); setCam(opt.cam); camI.snap = true; if (!fuera) document.activeElement?.blur() }
// Durante la cuenta atrás: dónde corres, qué hay que hacer y, las primeras veces, con qué teclas
const teclas = () => [['↑', 'Acelerar'], ['↓', 'Frenar / atrás'], ['← →', 'Girar'], ['Espacio', 'Freno de mano'], ...(+opt.gearbox ? [] : [['Q E', 'Bajar y subir marcha']]), ...(mode() || G.pod ? [['F', (G.pod?.q || mode()).name]] : []), ['C', 'Cambiar de cámara'], ['B', 'Mirar atrás'], ['M', 'Radio (mantén para elegir)'], ['N', 'Otra canción'], ['R', G.free ? 'Volver a la calle' : 'Volver a la pista'], ['P', 'Pausa']]
const pintaTeclas = (el, l) => (el.innerHTML = l.map(([k, t]) => `<li><span>${k.split(' ').map((q) => `<kbd>${q}</kbd>`).join('')}</span>${t}</li>`).join(''))
function presenta() {
  const veces = store.get('sabe', 0); G.meta = G.best ? 'A batir ' + fmt(G.best.t) : ''; hud.modo(online?.solo || room ? 'carrera' : G.free && !G.mision ? 'libre' : 'crono', G.meta)
  $('salida').hidden = G.free && !G.mision; if ($('salida').hidden) return
  $('salT').textContent = hist() ? hist().t : STAGES[opt.stage][0]; $('salO').textContent = hist() ? `${hist().d} ${hist().o || 'Para el coche dentro del círculo.'}` : online?.solo ? 'Sales el último de cuatro. Llega primero a la meta.' + (G.pod ? ' ' + G.pod.q.d : '') : room ? 'Llega primero a la meta.' : daily ? 'Cuenta tu mejor tiempo. Sin salirte ni recolocarte.' : G.best ? `Tu mejor tiempo es ${fmt(G.best.t)}. Bájalo.` : 'Llega a la meta y marca tu primer tiempo.'
  const tt = teclas(); pintaTeclas($('teclas'), G.pod ? [...tt.slice(0, 3), tt.find((q) => q[0] === 'F')] : tt.slice(0, 4)); $('teclas').hidden = veces >= 4; store.set('sabe', veces + 1)
}
function pause() { if (state !== 'race' && state !== 'count') return; rueda.cierra(); radio.previa = 0; radio.update(false, false); clearTouch(); G.back = state; state = 'pause'; audio.mute(true); co.stop(); const L = Math.abs(G.stage.b - G.stage.a); $('pinfo').textContent = G.mision ? `${G.stage.n} · ${fmt(G.t + G.pen)} · ${G.mision.sigue && !G.mision.cursa ? GENTE[G.mision.m.sigue].n + ', a' : 'faltan'} ${metros(G.mision.falta)}` : G.free ? `${G.stage.n} · ${(G.km / 1000).toFixed(1).replace('.', ',')} km recorridos` : `${G.stage.n} · ${fmt(G.t + G.pen)} · km ${(clamp((G.prevS - G.stage.a) * opt.dir, 0, L) / 1000).toFixed(1).replace('.', ',')}`; pintaTeclas($('teclasP'), teclas()); $('pause').querySelector('[data-d=again]').textContent = online?.solo ? 'Repetir la carrera' : 'Empezar de nuevo'; $('pause').showModal() }
function resume() { audio.start(G.spec).catch(console.warn); state = G.back || 'race'; audio.mute(false); last = performance.now(); document.activeElement?.blur() }
// Fin de un intento del reto: el coche frena solo mientras se manda el tiempo y luego sale la clasificación
function over() { clearTouch(); state = 'end'; daily.end(G, opt, true, 1600); setTimeout(() => state === 'end' && toMenu(), 1600) }
function finish() {
  const t = G.t + G.pen, res = online?.solo ? online.finish(t) : null; if (!res) online?.finish()
  if (daily) { co.speak('Meta.', true); hud.msg(dailyTime(Math.round(G.t * 1000))); return over() }
  clearTouch(); state = 'end'; const b = room || res ? null : store.get(key()), rec = !room && !res && (!b || t < b.t); if (rec) store.set(key(), { t, sp: G.splits })
  const ds = (a, b) => `${a < b ? '−' : '+'}${Math.abs(a - b).toFixed(1).replace('.', ',')} s`, pen = G.pen ? ` Incluye ${G.pen} s de penalización.` : '', nivel = opt.nivel
  if (res && hist()) { hud.msg(res.pos === 1 ? '¡Has ganado!' : `Has quedado ${puesto(res.pos)}`, 1.6); co.speak('Meta.', true); const h = hist(), pasa = res.pos <= h.pasa; return cierra(pasa ? res.pos - 1 : -1, puesto(res.pos), `${pasa ? 'Capítulo superado.' : h.pasa === 1 ? 'Aquí solo vale ganar.' : 'Hay que quedar entre los dos primeros.'} Tu tiempo: ${fmt(t)}.${pen}`, [['Velocidad media', Math.round((Math.abs(G.stage.b - G.stage.a) / t) * 3.6) + ' km/h'], ['Velocidad punta', Math.round(G.top) + ' km/h'], ['Daños', Math.round(G.c.damage * 100) + ' %'], ...(patrullan() && spm?.kills ? [['Patrullas derribadas', spm.kills]] : [])], true, pasa) }
  if (res) { const k = 'p.' + opt.stage, p = store.get(k, {}); p[nivel] = Math.min(p[nivel] ?? 9, res.pos); store.set(k, p); hud.msg(res.pos === 1 ? '¡Has ganado!' : `Has quedado ${puesto(res.pos)}`, 1.6); co.speak(res.pos === 1 ? '¡Primero! Has ganado.' : 'Meta.', true) } else { hud.msg(rec && b ? '¡Mejor tiempo!' : '¡Meta!', 1.6); co.speak('Meta. Buen trabajo.', true) }
  if (res) { const g = res.pos === 1 ? res.rows[1] : res.rows[0]; citas([[g.id, frase(g.id, res.pos === 1 ? 'pierde' : 'gana')]]) }
  $('ep').hidden = !res; $('ep').textContent = res ? puesto(res.pos) : ''; $('ep').className = res?.pos === 1 ? 'gana' : ''; $('results').hidden = !res && !room
  $('et').textContent = res ? (res.pos === 1 ? '¡Has ganado!' : res.pos < 4 ? 'Subes al podio' : 'Has llegado el último') : room ? 'Meta' : fmt(t)
  $('er').textContent = (res || room ? `Tu tiempo: ${fmt(t)}.` : !b ? 'Primer tiempo en este circuito. Ya tienes algo que batir.' : rec ? `Nuevo mejor tiempo: ${ds(t, b.t)}.` : `A ${ds(t, b.t)} de tu mejor tiempo, ${fmt(b.t)}.`) + pen
  const L = Math.abs(G.stage.b - G.stage.a); $('es').innerHTML = [...(res ? [] : G.splits.map((x, i) => [`Parcial ${i + 1}`, fmt(x) + (b?.sp?.[i] ? ` <i class="${x < b.sp[i] ? 'good' : 'bad'}">${ds(x, b.sp[i])}</i>` : '')])), ['Velocidad media', Math.round((L / t) * 3.6) + ' km/h'], ['Velocidad punta', Math.round(G.top) + ' km/h'], ['Daños', Math.round(G.c.damage * 100) + ' %'], ...(patrullan() && spm?.kills ? [['Patrullas derribadas', spm.kills]] : [])].map(([a, q]) => `<div><dt>${a}</dt><dd>${q}</dd></div>`).join('')
  const [again, next] = ['again', 'next'].map((a) => $('end').querySelector(`[data-d=${a}]`)); again.firstElementChild.textContent = res ? 'Repetir la carrera' : 'Intentarlo otra vez'; next.textContent = 'Siguiente: ' + menu.nombre(menu.siguiente())
  setTimeout(() => state === 'end' && $('end').showModal(), 1700) }
// lo que dicen al acabar, con su retrato
function citas(l) { const v = VEUS[l?.[0]?.[1]]; if (v) setTimeout(() => state === 'end' && audio.voz(v[0]), 2000); $('ef').hidden = !l?.length; $('ef').replaceChildren(...(l || []).map(([id, t]) => { const p = document.createElement('p'); p.innerHTML = cara(id) + '<span><b></b><i></i></span>'; p.querySelector('b').textContent = GENTE[id].n; p.querySelector('i').textContent = t; return p })) }
// Final de un capítulo de la historia. v: medalla (3 si se supera sin ella, −1 si no se supera)
function cierra(v, titulo, texto, datos, carrera, pasa = v >= 0) {
  const c = hist(), h = store.get('hist', {}), ult = opt.cap === CAPITULOS.length - 1; clearTouch(); state = 'end'; if (pasa) { h[c.id] = Math.min(h[c.id] ?? 9, v); store.set('hist', h); audio.chime(); input.rumble(0.5, 200) }
  $('ep').hidden = v < 0 || v > 2; $('ep').className = 'med m' + v; $('ep').textContent = MEDALLAS[v] || ''; $('results').hidden = !carrera; $('et').textContent = titulo; $('er').textContent = texto + (pasa && c.pista ? ' ' + c.pista : '') + (pasa && ult ? ' Fin de la historia.' : pasa && acto(CAPITULOS[opt.cap + 1]) > acto(c) ? ` Empieza el acto ${acto(c) + 2}: ${ACTOS[acto(c) + 1].t}.` : ''); citas(pasa ? c.fin : c.mal)
  if (G.retrato) retrata(G.retrato) // la última foto se hace al terminar
  $('fotos').replaceChildren(...(pasa ? G.fotos || [] : [])); $('fotos').hidden = !pasa || !G.fotos?.length; $('polaroid').hidden = true
  $('es').innerHTML = datos.map(([a, q]) => `<div><dt>${a}</dt><dd>${q}</dd></div>`).join('')
  const [again, next] = ['again', 'next'].map((a) => $('end').querySelector(`[data-d=${a}]`)); again.firstElementChild.textContent = pasa ? 'Repetir el capítulo' : 'Intentarlo otra vez'; next.hidden = ult || !abierto(opt.cap + 1, h); next.textContent = ult ? '' : 'Siguiente: ' + CAPITULOS[opt.cap + 1].t; if (pasa && !next.hidden) again.before(next)
  setTimeout(() => state === 'end' && $('end').showModal(), 1900)
}
function superado() {
  const q = G.mision, { m } = q, t = G.t + G.pen, sigue = m.sigue && !q.cursa, k = sigue ? q.nota : m.recoge ? q.golpes : q.encargo ? q.nota(t) : t, v = medalla(m, k), porGolpes = m.recoge || !!q.porGolpes, gol = q.golpes
  const sig = v > 0 || v < 0 ? v < 0 ? 2 : v - 1 : -1, meta = sig < 0 ? '' : ` ${MEDALLAS[sig]} ` + (sigue ? `desde el ${100 - m.m[sig]} %.` : porGolpes ? (m.m[sig] ? `con ${m.m[sig]} ${m.m[sig] > 1 ? 'golpes' : 'golpe'} o menos.` : 'sin un golpe.') : m.bateria ? `si gastas menos del ${m.m[sig]} % de la batería.` : `por debajo de ${fmt(m.m[sig])}.`)
  if (m.sigue === 'pico') { q.calla = 0; q.ya = {}; q.di('marxat') } hud.msg(q.s.hecho || (q.final || q.s).hecho, 1.8)
  cierra(v < 0 ? 3 : v, sigue ? `${100 - k} %` : porGolpes ? (gol ? `${gol} ${gol > 1 ? 'golpes' : 'golpe'}` : 'Sin un golpe') : m.bateria ? `Te queda un ${q.carga.toFixed(1).replace('.', ',')} %` : fmt(t), 'Capítulo superado.' + meta, [...(sigue ? [[q.comboi ? 'Junto al bus' : 'A buena distancia', 100 - k + ' %']] : []), ['Tiempo', fmt(t)], ...(q.cursa ? [['Ventaja', metros(Math.max(0, q.tras))]] : []), ...(m.aguante && !porGolpes ? [['Golpes', gol]] : []), ['Recorrido', metros(G.km)], ['Velocidad punta', Math.round(G.top) + ' km/h'], ['Daños', Math.round(G.c.damage * 100) + ' %'], ...(patrullan() && spm?.kills ? [['Patrullas derribadas', spm.kills]] : [])])
}
// Lo que pasa a mitad de un capítulo: alguien te habla y, si toca, sale la SPM
function capitulo(dt) {
  const h = hist(), q = G.mision; if (!h || !q || state !== 'race') return; if (spm) q.perseguido = spm.units.some((u) => u.state === 'chase' && u.dist < 90); if (!G.medio && (q.avance !== undefined ? q.avance > 0.5 : q.falta < G.largo * 0.5)) { G.medio = true; dice(h.medio[0], '', h.medio[1]) }
  if (h.derribos && spm) { const k = Math.min(spm.kills, h.derribos); q.extra = k < h.derribos ? 'falta una patrulla' : 'camino libre'; if (k < h.derribos && (G.lanza -= dt) < 0) { spm.lanza(); G.lanza = 6 } }
  if (h.vigila && spm && !(q.m.cebo && q.cebo >= q.m.cebo) && (G.lanza -= dt) < 0) { spm.lanza(); G.lanza = h.vigila }
}
const listo = () => { const h = hist(); if (!(h?.derribos > (spm?.kills || 0)) || !spm) return true; if (hud.mt < 0.3) hud.msg('Antes, derriba una patrulla', 1.6, 'mal'); return false }
const metros = (m) => (m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km')
// El encargo se ha estropeado: por golpes, por batería o porque te han visto o se te ha escapado
function fallada() {
  const q = G.mision, { m } = q, que = q.quien, n = m.sigue && GENTE[m.sigue].n; q.quien = null; input.rumble(0.7, 250); if (que === 'perdido') { q.calla = 0; q.ya = {}; q.di('perdut') }
  const [titulo, texto] = { bajado: ['Tom se ha bajado', 'Tres golpes son demasiados para un pasajero. Llévalo más suave.'], roto: [m.carga === 'Tu coche' ? 'No llegas' : `${m.carga} no ha llegado`, `${m.aguante} golpes son demasiados. Frena antes de las curvas y deja sitio a los demás.`], seco: ['Sin batería', 'El Tesla se ha quedado parado. Acelera con suavidad, no corras y levanta el pie antes de frenar.'], visto: ['Te ha visto', `Te has pegado demasiado y ${n} se ha dado cuenta. Déjale más de 15 metros.`], perdido: ['Lo has perdido', `${n} se ha escapado y no sabemos a dónde iba. No dejes que se aleje más de 170 metros.`],
    oido: ['Os han oído', 'La Cápsula se ha oído en todo el campus. Usa poco gas, deja que suban las marchas y no la apures.'], tocado: ['Tom se ha parado', 'Tres golpes son demasiados para el Battle Bus. Déjale unos metros.'], solo: ['El bus se ha quedado solo', 'La SPM lo ha parado. No te separes de Tom más de 40 metros.'], llegado: [`${n} ha llegado antes`, `Te faltaban ${metros(q.falta)}. Prueba otro camino o apura más las frenadas.`] }[que]
  if (que !== 'perdido') hud.msg(que === 'visto' ? `¡${n} te ha visto!` : titulo, 2.2, 'mal')
  cierra(-1, titulo, texto, [...(m.sigue && !q.cursa ? [[q.comboi ? 'Junto al bus' : 'A buena distancia', 100 - q.nota + ' %']] : []), ['Tiempo', fmt(G.t)], ['Recorrido', metros(G.km)], ['Velocidad punta', Math.round(G.top) + ' km/h'], ['Daños', Math.round(G.c.damage * 100) + ' %']])
}
// en exploración se vuelve a la calle más próxima, mirando hacia donde se iba
function nearby() { const c = G.c, q = W.streets.nearest(c.p[0], c.p[2]), g = { n: [0, 1, 0] }, h = Math.atan2(c.R[2], c.R[8]), yaw = Math.cos(q.yaw - h) < 0 ? q.yaw + Math.PI : q.yaw, x = q.x + Math.cos(yaw) * 1.7, z = q.z - Math.sin(yaw) * 1.7; W.ground(x, z, g, 0, c.p[1] + 1); return { x, y: g.h, z, yaw, n: [...g.n] } }
function recover(pen = 5, why = 'te has salido del recorrido') {
  if (daily) { G.sectors.fail(why); hud.msg('Vuelta anulada', 1.6); return over() }
  const q = W.way.project(G.c.p[0], G.c.p[2], {}), s = clamp(W.way.branches ? G.prevS : q.d < 60 ? q.s : G.prevS, 12, W.way.L - 12), p = G.free ? nearby() : pose(s, opt.dir), g = (traffic?.clear(p.x, p.z), G.c.lattice), h = G.c.health; G.c.reset(p.x, p.y + 0.05, p.z, p.yaw, p.n); G.c.lattice = g; G.c.health = h; for (const w of G.c.wheels) if (w.broken) { w.broken = false; w.toe *= 0.4 } if (h.engine < 0.35) h.engine = 0.35; if (state === 'race' && (!G.free || G.mision)) { G.pen += pen; hud.msg(`Recolocado +${pen} s`) } camI.snap = true; G.prevS = s; skids.last = [null, null, null, null] }
// ---------- cámara ----------
const camI = { p: V(), l: V(), snap: true, mode: 'chase', yaw: 0, h: V(), look: 0, sh: 0 }
function setCam(m) { camI.mode = opt.cam = m; camI.snap = true; saveOptions(); document.body.classList.toggle('in', m === 'in') }
const drag = { on: false, a: 0, y: 0, t: 0 }; canvas.addEventListener('pointerdown', (e) => { if (state !== 'menu') return; drag.on = true; drag.x = e.clientX; drag.z = e.clientY; canvas.setPointerCapture(e.pointerId) }); canvas.addEventListener('pointermove', (e) => { if (!drag.on) return; drag.a -= (e.clientX - drag.x) * 0.008; drag.y = clamp(drag.y + (e.clientY - drag.z) * 0.008, -0.9, 2.6); drag.x = e.clientX; drag.z = e.clientY; drag.t = performance.now() }); canvas.addEventListener('pointerup', () => { drag.on = false; drag.t = performance.now() }); canvas.addEventListener('pointercancel', () => (drag.on = false))
const q0 = new T.Quaternion(), tmp = V(), tmp2 = V()
function camera(dt) {
  const c = G.c, R = G.m.root, sp = Math.hypot(...c.v), Y = c.p[1], gy = (x, z) => W.terrain.floor(x, z, 5, Y + 1), roof = (x, z) => W.terrain.roof(x, z, Y + 0.6) - 0.3; let fov = 58, near = 0.2
  if (state === 'menu') {
    if (G.seat) { const e = G.m.cabin.eye; tmp.set(...e).applyMatrix4(R.matrixWorld); tmp2.set(e[0] + 0.14 + Math.sin(performance.now() / 4200) * 0.35, e[1] - 0.24, e[2] - 1).applyMatrix4(R.matrixWorld); cam.position.copy(tmp); cam.lookAt(tmp2); fov = 72; near = 0.04 }
    else { const now = performance.now(); if (!drag.on && now - drag.t > 4000) drag.a += (0 - drag.a) * Math.min(1, dt * 0.8); if ((G.spec.fire || G.spec.pilot) && G.revOn) G.zaga = now + 2600; G.zk = (G.zk || 0) + ((now < (G.zaga || 0) ? 1.72 : 0) - (G.zk || 0)) * Math.min(1, dt * 4.5) // al dar gas, la cámara va a ver el fuego
      const L = G.spec.dim[2], tall = innerHeight > innerWidth, a = c.yaw0 + Math.PI + (tall ? 0.5 + G.zk * 0.13 : 0.72) + Math.sin(now / 9000) * (tall ? 0.28 : 0.42) * (1 - G.zk / 2) + G.zk + drag.a, /* en vertical, más de frente: la cámara va más lejos y de lado se metía entre el público */
        d = Math.max(5.4, Math.min(L, 4.3) * 1.42) * (1 + 0.42 * (G.shield?.k || 0)) * clamp((1.26 * innerHeight) / innerWidth, 1.05, 1.6); const o = c.origin(); tmp.set(o[0] + Math.sin(a) * d, o[1] + 1.35 + drag.y, o[2] + Math.cos(a) * d); tmp.y = Math.max(tmp.y, gy(tmp.x, tmp.z) + 0.5); cam.position.copy(tmp); const wide = innerWidth > innerHeight; cam.lookAt(o[0], o[1] + (wide ? (innerHeight > 560 ? -0.36 : 0) - G.zk * 0.2 : -1.95), o[2]); if (wide) cam.rotateY(-0.13 - G.zk * 0.07 + 0.09 * (G.shield?.k || 0)); fov = 42 * Math.max(1, (L / 4.3) ** 0.9) }
  } else if (camI.mode === 'in' || camI.mode === 'hood') {
    const e = camI.mode === 'in' ? G.m.cabin.eye : [0, G.spec.dim[1] * 0.8, -0.78], g = c.gforce, k = Math.min(1, dt * 7); camI.h.x += (clamp(-g[0] * 0.032, -0.06, 0.06) - camI.h.x) * k; camI.h.y += (clamp((g[1] - 1) * -0.022, -0.035, 0.035) - camI.h.y) * k; camI.h.z += (clamp(-g[2] * 0.034, -0.05, 0.075) - camI.h.z) * k
    const back = input.k.KeyB ? Math.PI : 0, want = sp > 3 ? clamp(-c.delta * 0.75 - c.wl[1] * 0.10, -0.42, 0.42) : 0; camI.look += (want - camI.look) * Math.min(1, dt * 4.5); const y = camI.look + back; tmp.set(e[0] + (camI.mode === 'in' ? camI.h.x : 0), e[1] + (camI.mode === 'in' ? camI.h.y : 0), e[2] + (camI.mode === 'in' ? camI.h.z : 0) - (back && camI.mode === 'hood' ? 1.2 : 0)); if (camI.sh > 0.001) { tmp.x += (Math.random() - 0.5) * camI.sh * 0.3; tmp.y += (Math.random() - 0.5) * camI.sh * 0.3 } cam.position.copy(tmp).applyMatrix4(R.matrixWorld); q0.setFromEuler(new T.Euler(camI.mode === 'in' ? -0.085 : -0.03, y, 0, 'YXZ')); cam.quaternion.copy(R.quaternion).multiply(q0); fov = camI.mode === 'in' ? 68 : 66; near = camI.mode === 'in' ? 0.05 : 0.12
  } else {
    const far = camI.mode === 'far', o = c.origin(), fx = -c.R[2], fz = -c.R[8], vy = sp > 5 ? Math.atan2(-c.v[0], -c.v[2]) : null, by = Math.atan2(-fx, -fz); let y = by; if (vy !== null && c.speed > 0) { const d = Math.atan2(Math.sin(vy - by), Math.cos(vy - by)); y = by + clamp(d, -0.75, 0.75) * 0.62 } if (input.k.KeyB) y += Math.PI; if (camI.snap) camI.yaw = y; camI.yaw += Math.atan2(Math.sin(y - camI.yaw), Math.cos(y - camI.yaw)) * Math.min(1, dt * (input.k.KeyB ? 30 : 5.2 + sp * 0.06))
    const big = Math.max(0, G.spec.dim[2] - 4.35) + Math.max(0, G.spec.dim[1] - 1.5) * 2, d = (far ? 7.4 : 5.0) + big + sp * 0.012, h = (far ? 2.4 : 1.55) + Math.max(0, G.spec.dim[1] - 1.5) * 1.5; if (camI.snap) camI.a = 0; camI.a = (camI.a || 0) + (clamp(c.gforce[2] * -0.55, -0.5, 0.5) - (camI.a || 0)) * Math.min(1, dt * 3.5); const ux = Math.sin(camI.yaw), uz = Math.cos(camI.yaw)
    // con la patrulla pegada detrás la cámara se levanta por encima de su techo
    let up = 0; if (spm?.near && spm.dist < 24) { const q = spm.c.origin(), ax = q[0] - o[0], az = q[2] - o[2], t = ax * ux + az * uz, k = Math.abs(ax * uz - az * ux); up = t > 0 ? clamp((d + 7 - t) / 3.5, 0, 1) * clamp((3.4 - k) / 1.4, 0, 1) : 0 }
    // y con un coche del tráfico, sólo si está a punto de comerse la cámara (un autobús no se puede ver por encima: ese se oculta en traffic.js)
    if (traffic) for (const q of traffic.list) { if (!q.on || q.bus || Math.abs((q.y ?? o[1]) - o[1]) > 2.6) continue; const ax = q.x - o[0], az = q.z - o[2], t = ax * ux + az * uz; if (t > 0 && t < d + 4.5) up = Math.max(up, clamp((d + 4.5 - t) / 2, 0, 1) * clamp((2.2 - Math.abs(ax * uz - az * ux)) / 0.8, 0, 1)) } camI.up = camI.snap ? up : (camI.up || 0) + (up - (camI.up || 0)) * Math.min(1, dt * (up > (camI.up || 0) ? 3.5 : 1.6)); let D = d + camI.a + 1.5 * (c.bufa || 0) + 1.3 * c.taz + 0.7 * (G.shield?.k || 0) + camI.up * (far ? 1.4 : 3.3) + 1.1 * (c.kick || 0); for (const q of W.obstacles(o[0] + ux * D * 0.7, o[2] + uz * D * 0.7).circles) { if (q.gone || q.brk) continue; const ax = q.x - o[0], az = q.z - o[2], t = ax * ux + az * uz; if (t > 2 && t < D + 0.8 && Math.abs(ax * uz - az * ux) < q.r + 0.4) D = Math.max(2.6, Math.min(D, t - q.r - 0.4)) }
    if (camI.snap) camI.d = D; camI.d += (D - camI.d) * Math.min(1, dt * (D < camI.d ? 14 : 2.5)); D = camI.d; tmp.set(o[0] + Math.sin(camI.yaw) * D, 0, o[2] + Math.cos(camI.yaw) * D); const gr = gy(tmp.x, tmp.z), top = roof(tmp.x, tmp.z), yy = Math.min(top, Math.max(o[1] + h + camI.up * (far ? 1.7 : 2.4), gr + 0.7)); camI.cy = camI.snap ? yy : lerp(camI.cy, yy, Math.min(1, dt * 9)); tmp.y = Math.min(top, Math.max(camI.cy, gr + 0.4))
    if (camI.sh > 0.001) { tmp.x += (Math.random() - 0.5) * camI.sh; tmp.y += (Math.random() - 0.5) * camI.sh } cam.position.copy(tmp); cam.lookAt(o[0] - Math.sin(camI.yaw) * 1.6, o[1] + (far ? 0.9 : 0.96), o[2] - Math.cos(camI.yaw) * 1.6); fov = 56 + clamp(sp * 0.22, 0, 13) + (7 * (c.bufa || 0) + 11 * c.taz) * c.throttle + 8 * (c.kick || 0); if (c.kick > 0.5) camI.sh = Math.max(camI.sh, 0.016 * c.kick); if (c.taz > 0.1 && sp > 5) camI.sh = Math.max(camI.sh, 0.01 * c.taz * c.throttle); if (c.bufa > 0.1) camI.sh = Math.max(camI.sh, 0.012 * c.bufa * c.throttle)
  }
  // balanceo con el apoyo y vibración que crece con la velocidad
  if (state !== 'menu' && (camI.mode === 'chase' || camI.mode === 'far')) { const k = Math.min(1, dt * 3), n = performance.now() / 1000, a = sp * sp * 0.0000011; camI.rl = (camI.rl || 0) + (clamp(c.gforce[0] * 0.022, -0.035, 0.035) - (camI.rl || 0)) * k; cam.rotateZ(-camI.rl + Math.sin(n * 13.1) * a); cam.rotateX(Math.sin(n * 17.3 + 1) * a * 0.8 + Math.sin(n * 1.7) * 0.0012); cam.rotateY(Math.sin(n * 1.1) * 0.0014) }
  camI.sh *= Math.exp(-dt * 7); camI.snap = false; if (innerWidth < innerHeight) fov = Math.min(88, fov * 1.25); if (Math.abs(cam.fov - fov) > 0.05 || cam.near !== near) { cam.fov = state === 'menu' || cam.near !== near ? fov : lerp(cam.fov, fov, Math.min(1, dt * 5)); cam.near = near; cam.updateProjectionMatrix() } cam.updateMatrixWorld()
}
// ---------- mallas y efectos ----------
function sync(dt) {
  const c = G.c, m = G.m, R = m.root; poseCar(c, m); shade(m, state === 'menu' ? !!G.seat : camI.mode === 'in'); if (state === 'menu') c.yaw0 = Math.atan2(c.R[2], c.R[8])
  if (G.spec.id === 'tesla') {
    const menu = state === 'menu'
    m.odor ??= odor(R)
    m.odor(menu, menu ? !G.seat : ['chase', 'far'].includes(camI.mode), Math.hypot(...c.v))
  }
  m.tick?.(dt, c)
  m.cabin.steer.rotation.z = -c.delta * (G.spec.steerRatio * 0.62); const L = m.lights, bk = (c.gear < 0 ? input.gas : input.brake) > 0.05 || (state === 'count' || state === 'menu') ? 1 : 0; L.L.brake.value = bk; for (const q of L.brake) q.emissiveIntensity = (q.userData.b0 ??= q.emissiveIntensity) + (nocturno() ? 0.7 : 0) + bk * (q.userData.brake || 2); const on = opt.wet || opt.hora || W.shade || (state !== 'menu' && W.terrain.roof(c.p[0], c.p[2], c.p[1] + 1) < 1e8) ? 1 : 0; for (const q of L.head) q.emissiveIntensity = on ? 6 : 0; R.updateMatrixWorld(true); void dt
}
let emit = 0
// La Cápsula: lengua de fuego de hasta metro y medio, con chispas y el escape al rojo
function blaze(fl, dt, go, tail) {
  const c = G.c, J = () => Math.random() - 0.5, rev = c.rpm / G.spec.limit, Z = c.taz; fl *= 1 + 0.5 * Z
  if (fl > 0.45) { G.fire = Math.max(G.fire || 0, 0.07 + fl * 0.17); G.fk = Math.min(1.7, fl); if (state === 'race') { camI.sh = Math.max(camI.sh, 0.03 * fl); if (fl > 1.2) input.rumble(0.4, 90) }
    tail((p, x, z) => { for (let i = 0; i < 5 + fl * 9; i++) parts.add(p.x, p.y, p.z, c.v[0] + x * (3 + Math.random() * 7) + J() * 2.4, 0.3 + Math.random() * 1.9, c.v[2] + z * (3 + Math.random() * 7) + J() * 2.4, 6, 2.6 + Math.random(), 0.5, 1, 0.02, 0, 0.25 + Math.random() * 0.45, 9.8, 1); parts.add(p.x + x * 0.5, p.y + 0.1, p.z + z * 0.5, c.v[0] * 0.8 + x * 2, 0.7, c.v[2] * 0.8 + z * 2, 0.12, 0.11, 0.11, 0.22, 0.3, 2.4, 1.1) }) }
  G.fire = Math.max(0, (G.fire || 0) - dt); const full = c.throttle > 0.8 && rev > 0.7 ? (rev - 0.7) * 2.2 : 0, k = Math.max(G.fire > 0 ? Math.min(1, G.fire * 9) * (G.fk || 1) : 0, Z > 0.2 && c.throttle > 0.15 ? Z * (0.85 + 0.75 * c.throttle + 0.25 * Math.random()) : 0) // con el Demonio, soplete fijo mientras haya gas
  if (go && (k || full)) tail((p, x, z) => { const len = k ? 0.95 * k : 0.34 * full + 0.1, n = k ? 13 + Math.round(7 * Z) : 4
    for (let i = 0; i < n; i++) { const q = (i + Math.random()) / n, d = q * len, w = k ? (0.15 + 0.2 * Math.sin(Math.min(1, q * 1.25) * Math.PI)) * (0.75 + 0.35 * k) : 0.13 * (1 - q * 0.6), hot = q < 0.14, a = k ? 0.5 * (1 - q * 0.45) : 0.4
      const col = !k ? [0.5, 1.1, 4.2] : hot ? [3.6, 2.7, 1.9] : q < 0.5 ? [4.2, 1.55, 0.16] : [3.8, 0.62, 0.05]
      parts.add(p.x + x * d + J() * 0.05 * (1 + q * 3), p.y + q * q * 0.14 + J() * 0.05 * (1 + q * 3), p.z + z * d + J() * 0.05 * (1 + q * 3), c.v[0] + x * (2 + 4 * q), 0.25 + q * 0.9, c.v[2] + z * (2 + 4 * q), ...col, a, w, 0.8, 0.05 + Math.random() * 0.07, 0, 1) }
    if (k) parts.add(p.x + x * 0.5, p.y - 0.1, p.z + z * 0.5, c.v[0], 0, c.v[2], 1.6, 0.6, 0.1, 0.1 * k, 1.7, 0, 0.06, 0, 1) })
  G.hot = (G.hot || 0) + ((c.throttle * rev * 1.2 + (k ? 1.6 : 0)) - (G.hot || 0)) * Math.min(1, dt * (k ? 9 : 1.1)); if (G.m.glow) G.m.glow.emissiveIntensity = 0.15 + G.hot * 3.2
}
function effects(dt) {
  const c = G.c, sp = Math.hypot(...c.v), rx = c.R[0], rz = c.R[6], wet = opt.wet; emit += dt; const go = emit > 0.016; if (go) emit = 0
  c.wheels.forEach((w, i) => {
    if (!w.hit || state === 'menu') { skids.mark(i, 0, 0, 0, 0, 0, 0, 0); return } const loose = w.surf > 0, sl = w.slip, al = loose ? clamp(sp * 0.03, 0, 0.42) * -1 : clamp((w.sig - 0.95) * 0.42, 0, 0.72) * clamp(sl / 2.5, 0, 1) * (wet ? 0.25 : 1); skids.mark(i, w.cx, w.cy, w.cz, rx, rz, G.spec.tyre.w * 0.85, al)
    if (!go) return; const J = () => Math.random() - 0.5
    if (loose && sp > 3 && Math.random() < 0.25 + sp * 0.03 + sl * 0.1) parts.add(w.cx + J() * 0.2, w.cy + 0.08, w.cz + J() * 0.2, c.v[0] * 0.28 + J() * 1.4, 0.5 + Math.random() * 1.1, c.v[2] * 0.28 + J() * 1.4, 0.50, 0.42, 0.31, wet ? 0.1 : 0.2, 0.35, 1.9, 1.5 + Math.random())
    else if (!loose && !wet && w.sig > 1.25 && sl > 3 && Math.random() < sl * 0.09) parts.add(w.cx, w.cy + 0.08, w.cz, c.v[0] * 0.2 + J(), 0.45 + Math.random() * 0.5, c.v[2] * 0.2 + J(), 0.72, 0.73, 0.75, clamp(sl * 0.016, 0.03, 0.2), 0.3, 1.7, 1.5 + Math.random())
    else if (wet && sp > 8 && !loose && Math.random() < 0.6) parts.add(w.cx, w.cy + 0.1, w.cz, c.v[0] * 0.35 + J(), 0.7 + Math.random(), c.v[2] * 0.35 + J(), 0.75, 0.79, 0.83, 0.055, 0.3, 2.0, 0.8)
    if (loose) G.dirt = Math.min(0.85, G.dirt + sp * 0.00005)
  }); G.m.def.u.dirt.value = G.dirt
  if (go && c.scrape > 0.12) for (let i = 0; i < 1 + c.scrape * 6; i++) parts.add(c.hx, c.hy, c.hz, c.v[0] * (0.3 + Math.random() * 0.6) + (Math.random() - 0.5) * 4, Math.random() * 3.4, c.v[2] * (0.3 + Math.random() * 0.6) + (Math.random() - 0.5) * 4, 5, 2.4 + Math.random(), 0.6, 1, 0.022, 0, 0.35 + Math.random() * 0.4, 9.8, 1)
  const J = () => Math.random() - 0.5, tail = (f) => { for (const e of G.m.exhaust) { tmp.set(e[0], e[1], e[2] + 0.1).applyMatrix4(G.m.root.matrixWorld); f(tmp, c.R[2], c.R[8]) } }
  // llamarada sincronizada con cada petardeo que suena
  const fl = audio.flame || (!audio.ready && c.pop > 0.45 && Math.random() < 0.5 ? 1 : 0); audio.flame = 0; if (G.spec.fire) blaze(fl, dt, go, tail); else if (G.spec.pilot) c.flare = Math.max(c.flare || 0, fl); else if (fl > 0.75 && G.spec.sound.pops > 0.4) tail((p, bx, bz) => { if (Math.random() < 0.25) return; for (let i = 0; i < 5; i++) { const d = i * 0.05 * fl; parts.add(p.x + bx * d, p.y, p.z + bz * d, c.v[0] + bx * 2.5, 0.1, c.v[2] + bz * 2.5, i < 2 ? 3.4 : 4.4, i < 2 ? 2.6 : 1.5, i < 2 ? 3.2 : 0.35, 0.8, (0.09 + Math.random() * 0.1) * fl * (1 - i * 0.12), 1.3, 0.05 + Math.random() * 0.06, 0, 1) } parts.add(p.x, p.y, p.z, c.v[0] * 0.8 + bx, 0.4, c.v[2] * 0.8 + bz, 0.4, 0.4, 0.42, 0.10, 0.16, 1.5, 0.7) })
  if (G.whirl > 0) { G.whirl -= dt; const o = c.origin(), n = 1.3 - G.whirl; for (let i = 0; i < 9; i++) { const a = n * 15 + i * 0.7 + Math.random() * 0.3, h = Math.random() * 2.1, r = 1.7 + h * 0.75, s = 9; parts.add(o[0] + Math.cos(a) * r, o[1] + 0.1 + h, o[2] + Math.sin(a) * r, c.v[0] - Math.sin(a) * s, 1.4, c.v[2] + Math.cos(a) * s, 0.34, 0.22, 0.12, 0.3, 0.3, 1.1, 0.5) } }
  // modo bufada: humo negro a chorro
  if (G.burst > 0) G.burst -= dt; if (go && c.bufa > 0.05 && (!G.pod || G.pod.q.t === 'humo')) { const k = c.bufa * (0.35 + 0.65 * c.throttle) + (G.burst > 0 ? 0.9 : 0); tail((p, bx, bz) => { for (let i = 0; i < 4; i++) if (Math.random() < k) { const g = 0.03 + Math.random() ** 2 * 0.16, v = 1.5 + Math.random() * 3, q = Math.random() * dt, w = 0.86 + Math.random() * 0.14; parts.add(p.x + J() * 0.08 - c.v[0] * q, p.y, p.z + J() * 0.08 - c.v[2] * q, c.v[0] * w + bx * v * 0.6 + J() * 1.7, c.v[1] + 0.9 + Math.random() * 2.1, c.v[2] * w + bz * v * 0.6 + J() * 1.7, g, g, g * 1.08, 0.34 + 0.24 * k, 0.26, 3.2 + Math.random() * 2, 1.2 + Math.random() * 1.3) } }) }
  if (go && c.health.coolant < 0.75 && Math.random() < (1 - c.health.coolant) * 0.8) { tmp.set((Math.random() - 0.5) * 0.7, 0.9, -G.spec.dim[2] * 0.36).applyMatrix4(G.m.root.matrixWorld); const d = c.health.engine < 0.6 ? 0.22 : 0.85; parts.add(tmp.x, tmp.y, tmp.z, c.v[0] * 0.6, 1.3, c.v[2] * 0.6, d, d, d, 0.17, 0.3, 1.4, 1.6) }
  for (const h of c.impacts) { if (h[4] !== 'ground' || h[0] > 5) G.mision?.golpe?.(h[0]); (c.hits ||= []).push(h); camI.sh = Math.max(camI.sh, clamp(h[0] * 0.022, 0, 0.32)); input.rumble(h[0] / 12, 140); const n = clamp(h[0] * 2.4, 3, 30); for (let i = 0; i < n; i++) { const J = () => Math.random() - 0.5; if (h[4] !== 'tree') parts.add(h[1], h[2] + 0.2, h[3], c.v[0] * 0.4 + J() * 7, 1 + Math.random() * 4, c.v[2] * 0.4 + J() * 7, 5, 2.6, 0.7, 1, 0.022, 0, 0.3 + Math.random() * 0.5, 9.8, 1); if (i % 3 === 0) parts.add(h[1] + J() * 0.4, h[2] + 0.2, h[3] + J() * 0.4, c.v[0] * 0.25 + J() * 3, 0.8 + Math.random() * 1.5, c.v[2] * 0.25 + J() * 3, 0.42, 0.38, 0.32, 0.24, 0.35, 1.6, 1.4) } } c.impacts.length = 0
  if (c.thump) { if (c.thump > 1.4) (c.hits ||= []).push([c.thump * 1.6, 0, 0, 0, 'ground']); camI.sh = Math.max(camI.sh, c.thump * 0.02); c.thump0 = c.thump; c.thump = 0 }
  if (go && G.m.exhaust.length && (state === 'menu' || sp < 6) && Math.random() < 0.3) { const e = G.m.exhaust[(Math.random() * G.m.exhaust.length) | 0]; tmp.set(e[0], e[1], e[2] + 0.06).applyMatrix4(G.m.root.matrixWorld); const k = c.R[2], j = c.R[8]; parts.add(tmp.x, tmp.y, tmp.z, c.v[0] + k * 0.9, 0.15, c.v[2] + j * 0.9, 0.8, 0.81, 0.83, 0.035 + 0.05 * c.throttle, 0.07, 0.6, 0.9) }
  if (state === 'race' && G.spec.drops && !G.pod && sp > 2.5) { // billetes por el portón, muelles por debajo
    const b = G.spec.drops === 'bill'; G.dq = (G.dq || 0) + dt * (b ? 5 + sp * 0.35 + 9 * c.throttle * c.boost : 1.4 + sp * 0.1) + (c.thump0 || 0) * (b ? 3 : 1.6); c.thump0 = 0
    while (G.dq > 1) { G.dq--; tmp.set(J() * G.spec.dim[0] * (b ? 0.7 : 0.8), b ? 0.45 + Math.random() * 0.55 : 0.24, G.spec.dim[2] * (b ? 0.49 : 0.2 + Math.random() * 0.25)).applyMatrix4(G.m.root.matrixWorld); const k = b ? 0.93 : 0.84; drops[b ? 'bill' : 'coil'].add(tmp, [c.v[0] * k + J() * 3, b ? 1.6 + Math.random() * 3.4 : 1.6 + Math.random() * 2.6, c.v[2] * k + J() * 2.4]) }
  }
  drops.bill.update(dt, W.terrain, c); const bg = drops.coil.update(dt, W.terrain, c); if (bg > 0.12) audio.one?.('spring', bg)
  spm?.effects(parts, dt); parts.update(dt, c.origin()[1]); leaves.update(dt, c, W.terrain, state === 'menu' ? 0 : sp)
}
// ---------- carrera ----------
const pr = {}
function race(dt) {
  const c = G.c, s = G.stage, d = opt.dir; W.way.project(c.p[0], c.p[2], pr, W.way.branches && !G.free ? Math.round(G.prevS / 2) : -1, c.p[1]); if (G.free && (!G.mision || state !== 'count')) return roam(dt)
  if (campus && !W.way.open && Math.abs(G.prevS - s.b) < 12 && Math.abs(pr.s - s.a) < 12) pr.s = s.b
  const prog = (pr.s - s.a) * d, L = Math.abs(s.b - s.a)
  if (state === 'count' && !G.cine) { G.cd = online ? Math.max(0,-online.elapsed()) : G.cd-dt; const n = Math.ceil(G.cd); if (n !== G.cdn && n <= 3 && n >= 0) { G.cdn = n; if (n > 0) { hud.count(String(n)); co.speak(['', 'uno', 'dos', 'tres'][n]) } else { hud.count('¡Ya!', 1); c.tazOn ? polvora() : co.speak('¡Ya!', true); c.frozen = c.revving = false; state = 'race'; $('salida').hidden = true } } c.revving = true }
  if (c.lcEv) { if (c.lcEv === 'arm') hud.msg(input.touch.auto ? 'Launch control listo' : state === 'count' ? 'Launch control: aguanta el gas' : 'Launch control: suelta el freno'); else { hud.msg('¡Caballito!'); camI.sh = Math.max(camI.sh, 0.04); input.rumble(0.8, 500) } c.lcEv = null }
  if (state !== 'race' || G.mision) return; G.t = online ? online.elapsed() : G.t+dt; if (campus) {
    // Impide que dar marcha atrás por la línea o cortar la horquilla cuente como vuelta.
    if (pr.d > 16 || Math.abs(pr.s - G.prevS) > 24) {
      pr.s = G.prevS
      G.offTrack += dt
      if (G.offTrack > 0.8) { G.offTrack = 0; recover() }
      return
    }
    G.offTrack = 0
  } else if (W.way.branches || daily) {
    // Atajar monte abajo de un ramal a otro no cuenta: se vuelve al punto por el que se salió.
    if (Math.abs(pr.s - G.prevS) > (daily ? 24 : 40) || (daily && pr.d > 16)) { pr.s = G.prevS; if ((G.offTrack += dt) > 0.8) { G.offTrack = 0; recover() } return }
    G.offTrack = 0
  }
  if (daily) { G.sectors.pass(prog, pr.d, G.t); if (!G.sectors.clean) return recover() }
  if (pr.d < 40) G.prevS = pr.s; G.top = Math.max(G.top, c.speed * 3.6)
  if (input.touch.auto && G.t > 3 && Math.abs(c.speed) < 0.7) { if ((G.still += dt) > 2.2) { G.still = 0; hud.msg(rig() === 0 && G.cap < 3 ? 'Gira para adelantar' : 'Mantén Freno para dar marcha atrás', 2.4) } } else G.still = 0
  lore(prog); const sp = Math.max(9, c.speed); while (G.ni < G.notes.length && (G.notes[G.ni].e - pr.s) * d < -2) G.ni++; for (let j = Math.max(G.ni, G.spoken + 1); j < Math.min(G.notes.length, G.ni + 3); j++) { const q = G.notes[j], dist = (q.s - pr.s) * d; if (dist < 28 + sp * 3.1 && dist > -5) { co.speak(say(q)); G.spoken = j } }
  G.sp.forEach((x, i) => { if (G.splits.length === i && (pr.s - x) * d > 0) { const t = G.t + G.pen; G.splits.push(t); hud.split(t, G.best?.sp?.[i]) } }); if (prog >= L && pr.d < 14) return finish()
  const wv = (c.v[0] * pr.tx + c.v[2] * pr.tz) * d; G.wrong = wv < -4 && c.gear > 0 ? G.wrong + dt : 0; if (G.wrong > 1.6) hud.msg('Vas al revés: da la vuelta', 0.4, 'mal'); if (pr.d > 45 || c.p[1] < W.terrain.height(c.p[0], c.p[2]) - 3) { if ((G.out = (G.out || 0) + dt) > 1) { recover(); G.out = 0 } } else G.out = 0
  if (c.R[4] < 0.25 && Math.hypot(...c.v) < 1.2) { if ((G.flip = (G.flip || 0) + dt) > 1.6) { hud.msg(`${redo()} para volver a la carretera`); G.flip = 0 } } else G.flip = 0
}
// Exploración: sin crono, sin copiloto y sin penalizaciones
function roam(dt) {
  const c = G.c, v = Math.hypot(c.v[0], c.v[2]); if (state === 'race') G.t += dt; G.km += v * dt; G.top = Math.max(G.top, c.speed * 3.6); G.prevS = pr.s; lore(G.km)
  if ((G.look = (G.look || 0) - dt) < 0) { G.look = 0.4; const q = W.streets.nearest(c.p[0], c.p[2]); G.zone = W.streets.place(c.p[0], c.p[2]) || (q.d > 25 ? 'Campo a través' : 'Campus de Bellaterra'); const lejos = G.mision ? 320 : 150; if (q.d > lejos) hud.msg('Aquí se acaba el campus', 1); if (q.d > lejos + 80) recover() }
  if (c.p[1] < W.terrain.height(c.p[0], c.p[2]) - 3) recover()
  if (c.R[4] < 0.25 && Math.hypot(...c.v) < 1.2) { if ((G.flip = (G.flip || 0) + dt) > 1.6) { hud.msg(`${redo()} para volver a la calle`); G.flip = 0 } } else G.flip = 0
}
// Las patrullas del campus: avisos, voz y sonido
const any = (l) => l[(Math.random() * l.length) | 0]
const SPM = {
  go: [['¡La SPM te persigue!', 'Ojo, tenemos detrás a la SPM.']],
  ahead: [['¡La SPM te corta el paso!', 'Se nos cruza la SPM.'], ['¡SPM delante!', 'Tenemos a la SPM delante. ¡Apártala!']],
  more: [['¡Otra patrulla!', 'Viene otra patrulla.'], ['¡Refuerzos de la SPM!', 'Han pedido refuerzos.']],
  control: [['Control de la SPM', 'Ojo, control de la SPM.']],
  hit: [['Patrulla derribada', '¡La patrulla ha quedado fuera!'], ['Patrulla derribada', '¡Fuera! Una menos.'], ['Patrulla derribada', '¡Buen golpe!']],
  crash: [['La SPM se ha estrellado', 'Se han estrellado.']],
  lost: [['Has despistado a la SPM', 'Los hemos despistado.']]
}
let shot = null
const SHOT_TIME = 1.8
let shotAt = -99
function startShot(u) {
  const c = u.c, wheel = u.rim?.q; shotAt = performance.now() / 1000
  // Preferir el lado de la rueda, salvo si el arcén tapa el plano.
  const [x,y,z] = c.origin(), preferred = wheel?.sd || 1
  const clear = side => {
    const px = x + c.R[0] * side * 5, pz = z + c.R[6] * side * 5
    return W.terrain.height(px, pz) < y + 1.2 && !W.obstacles(px, pz).circles.some(q =>
      !q.gone && !q.brk && q.top > y + 1 && Math.hypot(q.x - px, q.z - pz) < q.r + 1)
  }
  const side = clear(preferred) || !clear(-preferred) ? preferred : -preferred
  shot = { u, time: 0, acc: 0, side, front: wheel?.f ? -1 : 1, yaw: Math.atan2(c.R[2], c.R[8]) }
  document.body.classList.add('cinematic')
  $('takedown').hidden = false; $('down').textContent = spm.kills > 1 ? 'DERRIBADA × ' + spm.kills : 'FUERA DE SERVICIO'
  hud.msg('')
}
function endShot() {
  if (!shot) return
  shot = null; camI.snap = true; camI.sh = 0
  document.body.classList.remove('cinematic')
  $('takedown').hidden = true
}
tap($('skip'), () => endShot()); tap($('cineS'), () => finCine())
function shotCamera() {
  const [x,y,z] = shot.u.c.origin(), { side, front, yaw, time } = shot
  const t = time / SHOT_TIME, a = yaw + side * (Math.PI / 2 - front * (0.32 + t * 0.55))
  const r = (5.3 + t * 1.1) * Math.max(1, 1.35 / cam.aspect)
  cam.position.set(x + Math.sin(a) * r, y + 1.18 + t * 1.05, z + Math.cos(a) * r)
  cam.position.y = Math.min(W.terrain.roof(cam.position.x, cam.position.z, y + 0.6) - 0.3, Math.max(cam.position.y, W.terrain.floor(cam.position.x, cam.position.z, 5, y + 1) + 0.65))
  cam.lookAt(x, y + 0.82, z); cam.rotateZ(side * (0.04 - 0.06 * t))
  cam.fov = 42; cam.near = 0.12; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
}
// El cronómetro y el jugador quedan en el instante del golpe. Solo avanza el siniestro.
function playShot(dt) {
  shot.time += dt
  if (shot.time >= SHOT_TIME) { endShot(); camera(0); render(0); return }
  const slow = dt * (0.18 + 0.28 * (shot.time / SHOT_TIME) ** 2)
  shot.acc += slow
  while (shot.acc >= STEP) { shot.u.c.step(STEP); shot.acc -= STEP }
  shot.u.update(slow, G.c, true); shot.u.sync(cam.position)
  shot.u.effects(parts, slow); parts.update(slow, shot.u.c.origin()[1])
  shotCamera(); render(slow)
}
const rows = [...$('pursuit').querySelectorAll('.unit')].map((e) => ({ e, gap: e.querySelector('span'), bar: e.querySelector('i') }))
const marcha = () => (online ? online.elapsed() > 0 && state !== 'menu' : state === 'race')
function chase(dt) {
  if (!spm || !patrullan()) return
  spm.update(dt, G.c, marcha()); spm.sync(cam.position)
  const l = state === 'race' ? spm.chasing : []
  hud.foes = (spm.blancos ? spm.units.filter((u) => u.state === 'chase') : l).map((u) => u.c.p); $('pursuit').hidden = !l.length
  rows.forEach((r, i) => { const u = l[i]; r.e.hidden = !u; if (!u) return; r.gap.textContent = u.gap < -7 ? 'Delante' : u.gap < 0 ? 'Al lado' : Math.floor(u.gap) + ' m'; r.bar.style.transform = `scaleX(${u.integrity / 100})`; r.bar.style.background = u.integrity < 35 ? 'var(--red)' : '' })
  if (l.length) { const far = Math.max(...l.map((u) => u.escape)); $('escape').textContent = far > 0 ? 'Escapando · ' + (ESCAPE_SECONDS - far).toFixed(1).replace('.', ',') + ' s' : spm.kills ? `Derribadas: ${spm.kills}` : `Derríbala o sácale ${ESCAPE_METRES} m` }
  for (const { e, u, b, by } of spm.ev) {
    if (e === 'go' && b?.bot && (u.mia ?? 999) < 170) dice(b.id, 'spm')
    if (spm.blancos && e === 'hit' && by) { if (by.me) G.pod?.en.suma(0.5); else if (by.en) by.en.suma(0.5) }
    if (state !== 'race') continue
    // lo que les pasa a los demás se cuenta en una línea, sin voz y solo si se ve
    if (spm.blancos && !(e === 'hit' ? by?.me : e === 'control' || b?.me)) { const q = e === 'hit' ? by : b; if (q && (u.mia ?? 999) < 130 && e !== 'lost' && hud.mt < 0.6) hud.msg(e === 'go' ? `La SPM va a por ${q.name}` : e === 'hit' ? `${q.name} ha derribado una patrulla` : 'La SPM se ha estrellado', 1.5); continue }
    // la toma lenta, solo de vez en cuando: si no, corta el ritmo
    const [text, voice] = any(SPM[e === 'go' ? (l.length > 1 ? 'more' : u.ahead < -4 ? 'ahead' : 'go') : e])
    if ((e === 'hit' || e === 'crash') && (u.mia ?? u.dist) < 40 && !shot && !room && performance.now() / 1000 - shotAt > 25) startShot(u)
    else hud.msg(e === 'hit' && spm.streak > 1 ? `¡${spm.streak} patrullas seguidas!` : text, 2.2)
    co.speak(voice)
    if (e === 'crash' || (e === 'hit' && (u.mia ?? u.dist) > 4.6)) (G.c.hits ||= []).push([Math.max(1.5, 9 - (u.mia ?? u.dist) * 0.12), 0, 0, 0, 'car'])
  }
  spm.ev.length = 0
  const u = spm.lead; tmp.set(...u.c.p).sub(cam.position); audio.foe(state === 'race' && u.live > 0 && u.state !== 'off', tmp.length(), clamp(tmp.normalize().dot(tmp2.set(1, 0, 0).applyQuaternion(cam.quaternion)), -1, 1) * 0.7, u.c.rpm, u.c.throttle, l.some((q) => q.horn > 0), camI.mode === 'in')
}
// Escudo del loro: se crea la primera vez que se usa
function shield(dt, c) {
  if (!G.m.loro) { if (!c.loroOn) return; G.m.loro = new Loro(G.spec); G.m.root.add(G.m.loro.g) } const s = (G.shield = G.m.loro); c.shell = s.k; if (state === 'race') s.repel(c, traffic, spm?.remoto || !patrullan() ? null : spm, dt)
  s.update(dt, c.loroOn, state === 'menu' ? G.seat : camI.mode === 'in' || camI.mode === 'hood')
  for (const e of s.ev) {
    const J = () => Math.random() - 0.5, P = [[0.8, 0.03, 0.02], [0.95, 0.55, 0.03], [0.05, 0.6, 0.1], [0.03, 0.25, 0.9]]; for (let i = 0; i < 34; i++) { const q = P[i % 4]; parts.add(e.x + J() * 1.2, e.y + J() * 0.9, e.z + J() * 1.2, c.v[0] * 0.75 + J() * 9, 1.5 + Math.random() * 4.5, c.v[2] * 0.75 + J() * 9, ...q, 0.95, 0.05 + Math.random() * 0.06, 0, 0.9 + Math.random() * 0.9, 3.2) }
    camI.sh = Math.max(camI.sh, 0.05); input.rumble(0.5, 120); audio.one('chapa', 0.8); const n = performance.now(); if (n - (G.squawk || 0) > 700) { G.squawk = n; audio.shot('loro', 0.75, 0.92 + Math.random() * 0.2) }
    hud.msg(e.kind === 'bus' ? '¡Autobús fuera!' : e.kind === 'spm' ? '¡La SPM, a volar!' : '¡Fuera de aquí!', 1.1)
  } s.ev.length = 0
  if (traffic) for (const q of traffic.list) if (q.land) { q.land = false; if (q.dist > 90) continue; const J = () => Math.random() - 0.5; for (let i = 0; i < 16; i++) parts.add(q.x + J() * 2.4, q.box.bot + 0.55, q.z + J() * 2.4, q.vx * 0.4 + J() * 4, 0.6 + Math.random(), q.vz * 0.4 + J() * 4, 0.55, 0.53, 0.5, 0.2, 0.4, 2.2, 0.9); audio.one('chapa', Math.min(1, 9 / Math.max(6, q.dist))) }
}
// Superpoderes en carrera y en salas: barra, avisos y lo que te hacen los demás
function usaPoder() {
  const p = G.pod, c = G.c; if (state !== 'race') return; if (p.on) return
  if (!p.usa(c)) return hud.msg(`Cargando · ${Math.floor(p.en.k * 100)} %`, 0.8)
  hud.msg(p.q.msg, 1.6); camI.sh = Math.max(camI.sh, 0.06); input.rumble(0.7, 260); if (p.q.t === 'demonio') polvora(); if (p.q.t === 'loro') { audio.shot('loro', 0.7); G.shield && (G.shield.flap = 1) } if (p.q.t === 'humo') { c.puff = 1; G.burst = 0.55 }
}
function poderes(dt) {
  const p = G.pod; if (!p || !online?.me) return; const b = $('bufa'); p.update(dt, online.me, online.others, online.host && spm && patrullan() ? spm : null, online.ritmo(online.me), state === 'race' && marcha())
  if (state !== 'race' && p.on) { p.en.on = 0; p.pon(G.c) }
  b.style.setProperty('--k', p.en.k.toFixed(3)); b.classList.toggle('lista', p.en.k >= 1 && !p.on); b.classList.toggle('puesto', p.on); b.setAttribute('aria-pressed', p.on)
  for (const { e, a, b: q, s, q: r } of p.ev) {
    if (state !== 'race') continue
    if (e === 'lista') hud.msg(`${p.q.name}: ${input.touch.active ? 'toca el botón' : 'pulsa F'}`, 1.8)
    else if (e === 'suelta') { if (hud.mt < 0.6) hud.msg(`${r.name}: ${(r.poder || p.q).name}`, 1.2) }
    else if (q.me) { camI.sh = Math.max(camI.sh, 0.1); input.rumble(0.8, 220); if (e === 'pisa') audio.one?.('spring', 1); else if (e === 'aparta') audio.one('chapa', 0.8); hud.msg(e === 'pisa' ? `¡Un muelle de ${a.name}!` : e === 'coge' ? `¡Billetes de ${a.name}! Te frenas a cogerlos` : `¡El loro de ${a.name} te aparta!`, 1.6, 'mal') }
    else if (a?.me) { if (e === 'aparta') { const o = q.c.origin(), k = G.c.origin(); G.shield?.zas(G.c, { px: (o[0] + k[0]) / 2, pz: (o[2] + k[2]) / 2, s, near: 12 }, 'rival', k) } hud.msg(e === 'pisa' ? `¡${q.name} ha pisado un muelle!` : e === 'coge' ? `${q.name} se para a coger billetes` : `¡${q.name}, fuera!`, 1.5) }
  } p.ev.length = 0
}
let last = performance.now(), fpsA = 16, slow = 0, parada = 0
function frame(now) { requestAnimationFrame(frame); tick(now) }
function tick(now) {
  const raw = Math.max(0, now - last) / 1000; last = now; const dt = Math.min(raw, 0.05) * (rueda.on && G?.free && !G.mision && !room ? 0.3 : 1); if (!G || state === 'load') return; if (state === 'pause') {
    if (!online?.solo && online) { // en una sala la carrera sigue: el anfitrión continúa moviendo las patrullas
      online.me.fuera = true; if (spm && patrullan()) { if (online.host) for (parada = Math.min(parada + dt, 0.06); parada >= STEP; parada -= STEP) spm.step(STEP, G.c, drops.coil.L); spm.update(dt, G.c, marcha()); spm.ev.length = 0 } online.update(dt)
    }
    return input.update(dt)
  }
  if (room && online?.me) online.me.fuera = false
  guide(G.c); input.update(dt)
  if (shot) return playShot(Math.min(raw, 0.1))
  const c = G.c, I = c.input; if (state === 'menu') { c.frozen = true; c.revving = true; I.gas = G.revOn ? 1 : 0; I.brake = 1; I.steer = 0 } else if (state === 'end') { if (G.mision) c.frozen = true; I.gas = 0; I.brake = 0.75; I.steer = input.steer; I.hand = 0 } else { I.gas = input.gas; I.brake = input.brake; I.steer = input.steer; I.hand = input.hand; I.analog = input.analog; if (G.pod?.sin > 0) I.gas *= 0.35 }
  if (G.spec.id === 'golf') shield(dt, c)
  acc = Math.min(acc + dt, 0.06); while (acc >= STEP) { c.step(STEP); spm?.step(STEP, c, drops.coil.L); traffic?.step(STEP); acc -= STEP } if (!Number.isFinite(c.p[0] + c.v[0] + c.q[0])) { console.error('Estado físico no válido'); if (daily && G.sectors) G.sectors.fail('el coche ha dado un salto imposible'); c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.lattice.reset(); const p = pose(G.prevS, opt.dir); c.reset(p.x, p.y, p.z, p.yaw, p.n); c.repair() }
  sync(dt); if (!(G.cine && online?.solo)) online?.update(dt); if (traffic) { traffic.update(dt, c, spm, cam.position, G.spec.drops === 'bill' ? drops.bill.L : null); for (const b of traffic.ev) if (state === 'race' && b.escort) hud.msg('¡Nueva escolta!', 1.5); else if (state === 'race' && b.dist < 110) { hud.msg('¡Sale un autobús!', 1.6); co.speak('Ojo, sale un autobús.') } traffic.ev.length = 0 } if (state !== 'menu') race(dt); chase(dt); poderes(dt); effects(dt); if (shot) shotCamera(); else if (G.cine) G.cine.camara(cam, dt); else camera(dt); if (!G.cine && G.mision && state !== 'menu') (hist()?.escena ? despide : G.mision.sigue && !hist().charla ? despidePoli : despideCharla)(dt, c); render(dt)
  const o = c.origin(), dist = cam.position.distanceTo(tmp.set(...o)), pan = clamp(tmp.sub(cam.position).normalize().dot(tmp2.set(1, 0, 0).applyQuaternion(cam.quaternion)), -1, 1) * 0.5; audio.update(c, state === 'menu' ? (G.seat ? 'in' : 'out') : camI.mode === 'in' ? 'in' : camI.mode === 'hood' ? 'hood' : 'out', dist, pan, 1)
  audio.music(c.tazOn && (state === 'race' || state === 'end' || (state === 'menu' && (G.revOn || now < (G.preview || 0)))), c.throttle, state === 'menu' ? G.seat : camI.mode === 'in', G.cry && now - G.cry < 1500 ? Math.max(0, 1.1 - (now - G.cry) / 1000) : 0)
  rueda.update((state === 'race' || state === 'count') && !G.cine && !shot, input.padObj); radio.update((state === 'race' || state === 'end' || (state === 'count' && !G.cine)) && !document.querySelector('dialog[open]:not(#end)'), state === 'menu' ? G.seat : camI.mode === 'in', audio.duck ? 1 : window.speechSynthesis?.speaking ? 0.45 : 0)
  capitulo(dt); if (G.mision && G.mision.update(dt, c, cam, state === 'race', traffic?.list) && listo()) superado(); if (G.mision?.quien && state === 'race') fallada(); if (G.mision && state !== 'menu') hud.destino(G.mision, state === 'race' ? c : null)
  if (state !== 'menu') hud.update(c, G, pr, opt, dt)
  const inC = state === 'menu' ? G.seat : camI.mode === 'in' || dist < 8; if (inC) G.m.cabin.update(tele(c))
  fpsA += (raw * 1000 - fpsA) * 0.04; if (document.visibilityState === 'visible' && fpsA > 18.6 && raw < 0.2) { if ((slow += raw) > 2 && scaleQ > 0.6) { scaleQ *= 0.9; slow = 0; fpsA = 16; if (easy < 6 && upWait < 240) upWait *= 2; easy = 0; size() } } else { slow = 0; if (scaleQ < 1 && fpsA < 17.2 && (easy += raw) > upWait) { scaleQ = Math.min(1, scaleQ * 1.1); easy = 0; size() } } // si al recuperar nitidez vuelve a ir justo, tarda más en reintentarlo
}
const tl = {}
function tele(c) { tl.rpm = c.rpm; tl.kmh = Math.abs(c.speed * 3.6); tl.gear = c.gear; tl.boost = c.boost; tl.gx = c.gforce[0]; tl.coolant = c.health.coolant; tl.engine = G.fault ? 0.3 : c.health.engine; tl.absOn = c.wheels.some((w) => w.absOn); tl.flat = c.wheels.some((w) => w.flat); tl.hand = input.hand; tl.lc = c.lcOn; tl.dist = pr.s || 0; const i = clamp(Math.round((pr.s ?? stage().a) / 2), 0, W.way.n - 1), pts = []; for (let k = i - 90; k < i + 90; k += 3) if (k >= 0 && k < W.way.n) pts.push([W.way.x[k], W.way.z[k]]); tl.map = { x: c.p[0], z: c.p[2], yaw: Math.atan2(c.R[2], c.R[8]), pts }; return tl }
const back = new T.PerspectiveCamera(17, 640 / 176, 0.3, 6000); let mir = 0
function mirror() { // retrovisor interior, a mitad de cadencia
  const seat = state === 'menu' ? G.seat : camI.mode === 'in'; for (const m of sideMats) { m.emissiveIntensity = seat ? 0.92 : 0; m.color.setScalar(seat ? 0.01 : 0.55) }
  if (!seat || (opt.gfx < 2 && ++mir % 2)) return
  back.position.set(0, G.spec.dim[1] * 0.82, G.spec.dim[2] / 2 + 0.05).applyMatrix4(G.m.root.matrixWorld); back.quaternion.copy(G.m.root.quaternion).multiply(qb); back.updateMatrixWorld()
  const a = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; G.m.root.visible = false; renderer.setRenderTarget(rearView); renderer.clear(); renderer.render(scene, back); renderer.setRenderTarget(null); G.m.root.visible = true; renderer.shadowMap.autoUpdate = a
}
const qb = new T.Quaternion().setFromEuler(new T.Euler(-0.03, Math.PI, 0, 'YXZ'))
let vt = 0, easy = 0, upWait = 15
// La foto del cartel: la cámara se pone delante del coche, dibuja un fotograma y se queda con una copia
function retrata(n) {
  const c = G.c, p = cam.position.clone(), q = cam.quaternion.clone(), f = cam.fov, near = cam.near, dim = G.spec.dim, o = c.origin(), a = Charla.prototype.angulo.call({ W }, { p: c.p, yaw: Math.atan2(c.R[2], c.R[8]), dim }, G.fotos.length, [0.62, -0.62, 0.8, -0.8, 1, -1, 0.4, -0.4, 0.2]), r = Math.max(5.4, dim[2] * 1.45); G.retrato = null
  cam.position.set(o[0] + Math.sin(a) * r, o[1] + 0.95, o[2] + Math.cos(a) * r); cam.position.y = Math.max(cam.position.y, W.terrain.floor(cam.position.x, cam.position.z, 5, o[1] + 1) + 0.5); cam.lookAt(o[0], o[1] + dim[1] * 0.42, o[2]); cam.fov = 40 / Math.min(1, cam.aspect / 1.4); cam.near = 0.2; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const g = G.mision?.g; if (g) g.visible = false; for (let i = 0; i < 4; i++) render(0.016, true) // varios fotogramas: los reflejos guardan memoria del anterior
  const e = Object.assign(document.createElement('canvas'), { width: 480, height: 340 }), w = canvas.width, h = canvas.height, k = Math.min(w / 480, h / 340); e.getContext('2d').drawImage(canvas, (w - 480 * k) / 2, (h - 340 * k) / 2, 480 * k, 340 * k, 0, 0, 480, 340); if (g) g.visible = true
  cam.position.copy(p); cam.quaternion.copy(q); cam.fov = f; cam.near = near; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); render(0.001, true)
  const fig = document.createElement('figure'), pie = document.createElement('figcaption'); pie.textContent = n; fig.append(e, pie); G.fotos.push(fig); const P = $('polaroid'), b = document.createElement('figure'), k2 = Object.assign(document.createElement('canvas'), { width: 480, height: 340 }); k2.getContext('2d').drawImage(e, 0, 0); b.append(k2, pie.cloneNode(true)); P.replaceChildren(b); P.hidden = false; P.classList.remove('on'); void P.offsetWidth; P.classList.add('on'); clearTimeout(G.fuera); G.fuera = setTimeout(() => (P.hidden = true), 3400); audio.clic?.()
}
function render(dt, quieto) {
  if (G.retrato && !quieto) retrata(G.retrato)
  const o = (shot ? shot.u.c : G.c).origin(), f = tmp.set(0, 0, -1).applyQuaternion(cam.quaternion); const cx = o[0] + f.x * 52, cz = o[2] + f.z * 52, S = 190 / sun.shadow.mapSize.x; sun.target.position.set(cx, o[1], cz); lm.lookAt(W.sunDir, zero, up); lmi.copy(lm).invert(); const p = sun.target.position.applyMatrix4(lmi); p.x = Math.round(p.x / S) * S; p.y = Math.round(p.y / S) * S; p.applyMatrix4(lm); sun.position.copy(p).addScaledVector(W.sunDir, 220); sun.target.updateMatrixWorld()
  updateFlights(W.obs,scene,W.terrain,dt)
  W.sky.uniforms.time.value += dt; vt += dt; W.tick?.(dt, cam.position, state === 'menu' ? null : G.c); W.cull(cam.position); W.veg.skip = state === 'menu' ? o : null; W.veg.update(cam.position, vt, W.road.project(cam.position.x, cam.position.z, pv).s, V(0, 0, -1).applyQuaternion(cam.quaternion), camI.mode === 'in' || state === 'menu'); if (rain) rain.update(dt)
  if (shot) G.m.root.visible = false
  else { mirror(); live() }
  const menu = state === 'menu' && !G.seat; post.fx.ao = opt.gfx ? 1 : 0; post.render(scene, cam, dt, quieto || shot || state === 'menu' ? 0 : opt.gfx ? 0.55 : 0, { sun: W.sunDir, wet: opt.wet, soft: opt.hora ? 0.3 : 1, noche: nocturno() ? focos(o) : null, amb: LUZ.noche.amb, sunC: nocturno() ? LUZ.noche.luna : null, dentro: !shot && (G.seat || (camI.mode === 'in' && state !== 'menu' && !G.cine)), haze: scene.fog.color, dof: menu && opt.gfx ? 1 : 0, fd: cam.position.distanceTo(tmp.set(...o)) + G.spec.dim[2] * 0.42, expo: (nocturno() ? LUZ.noche.expo : opt.hora ? LUZ.tarde.expo : 1) + (!shot && camI.mode === 'in' && state !== 'menu' ? 0.16 : 0), car: G.m.root.matrixWorld, box: [G.spec.dim[0] / 2 + 0.16, G.spec.dim[1] + 0.12, G.spec.dim[2] / 2 + 0.02] })
  if (shot) G.m.root.visible = true
}
// Todo lo que alumbra de noche en este momento
const FUEGO = [1, 0.45, 0.13], AMBAR = [1, 0.42, 0.06], fv = V(), rv = V()
function focos(o) {
  const n = noche, own = (shot ? shot.u.c : G.c), eje = (R) => [[-R[2], -R[5], -R[8]], [R[0], R[3], R[6]]]; n.empieza(cam)
  if (state === 'menu' || G.cine) { // un foco cálido junto a la cámara y otro frío al otro lado: el coche y quien habla se ven bien
    rv.set(1, 0, 0).applyQuaternion(cam.quaternion); const D = G.cine ? 1.2 : 2.2; n.luz(cam.position.x + rv.x * D, cam.position.y + 1.3, cam.position.z + rv.z * D, [1, 0.88, 0.72], 16, G.cine ? 0.5 : 0.75, null, 0, -500); n.luz(o[0] * 2 - cam.position.x - rv.x * 3, o[1] + 3.2, o[2] * 2 - cam.position.z - rv.z * 3, [0.6, 0.74, 1], 13, 0.7, null, 0, -450)
  }
  { const c = own, [f, r] = eje(c.R); n.coche(o, f, r, c.spec.dim, { freno: (c.gear < 0 ? c.input.gas : c.input.brake) > 0.05 && state !== 'menu', propio: !shot })
    if (!shot) { const q = G.fire || 0, l = c.spec.dim[2] / 2; if (q > 0.03) n.luz(o[0] - f[0] * (l + 0.8), o[1] + 0.5, o[2] - f[2] * (l + 0.8), FUEGO, 11, Math.min(1.6, q * 1.7) * (0.8 + Math.random() * 0.4), null, 0, -200) } }
  if (shot) { const c = G.c, [f, r] = eje(c.R); n.coche(c.origin(), f, r, c.spec.dim) }
  if (traffic) for (const c of traffic.list) if (c.on && c.g.visible) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), p = c.g.position; n.coche([p.x, p.y, p.z], [-s, 0, -k], [k, 0, -s], c.spec.dim, { freno: c.stopOn, alto: c.bus ? 0.78 : 0.66 }) }
  if (spm && patrullan()) for (const u of spm.units) { if (u.state === 'off' || !u.m.root.visible || (shot && u.c === own)) continue; const c = u.c, p = c.origin(), [f, r] = eje(c.R), L = u.m.lights; if (u.state !== 'wreck' && L.head[0]?.emissiveIntensity > 1) n.coche(p, f, r, c.spec.dim, { freno: c.input.brake > 0.05 }); L.beacon.forEach((q, i) => { if (q.emissiveIntensity < 2) return; const e = i ? 0.45 : -0.45, y = c.spec.dim[1] + 0.12, x = p[0] + r[0] * e + c.R[1] * y, z = p[2] + r[2] * e + c.R[7] * y; n.luz(x, p[1] + y + 0.3, z, AMBAR, 28, 1.3, null, 0, 5); n.punto(x, p[1] + y, z, AMBAR, 3, 2) }) }
  for (const g of GHOSTS) if (g.visible) { fv.set(0, 0, -1).applyQuaternion(g.quaternion); rv.set(1, 0, 0).applyQuaternion(g.quaternion); n.coche(g.position.toArray(), fv.toArray(), rv.toArray(), g.userData.dim || G.spec.dim) }
  n.acaba(); return n
}
// Reflejos en vivo
function live() {
  const o = G.c.origin(); if (envDirty) { envDirty--; env.all(W, G.m.root, o) } else if (camI.mode === 'in' || G.seat || !opt.gfx ? ++evn % 2 : 1) env.face(W, G.m.root, o)
}
const lm = new T.Matrix4(), lmi = new T.Matrix4(), zero = V(), up = V(0, 1, 0), pv = {}; let rain = null, evn = 1
function makeRain() { const n = 2600, a = new Float32Array(n * 6), b = new Float32Array(n * 2), g = new T.BufferGeometry(); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); a.set([x, y, z, x, y, z], i * 6); b[i * 2 + 1] = 1 } g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(b, 1)); const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: V() }, t: { value: 0 }, v: { value: V() } }, vertexShader: 'attribute float e;uniform vec3 c,v;uniform float t;varying float a;void main(){vec3 s=vec3(26.,14.,26.);vec3 p=position*s;p.y-=t*11.;p.x+=t*1.5;p=mod(p-c,s)-s*.5+c;p-=(vec3(1.5,-11.,0.)-v)*e*.016;a=1.-e*.8;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.72,.77,.82,.30*a);}' })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); return { m, update(dt) { m.visible = !!opt.wet && camI.mode !== 'in' && W.terrain.roof(cam.position.x, cam.position.z, cam.position.y) > 1e8; const u = m.material.uniforms; u.t.value += dt; u.c.value.copy(cam.position); u.v.value.set(...G.c.v) } } }
// ---------- mandos ----------
input.on.key = (k, e) => { if (state === 'menu' && k === 'Enter' && e.target === document.body && !daily && !document.querySelector('dialog[open]')) return $('start').click(); if (G?.cine && state === 'count' && (k === 'Enter' || k === 'Space')) return finCine(); if (state === 'race' || state === 'count') { if (k === 'KeyC') act('cam'); if (k === 'KeyM') act('radio+'); if (k === 'KeyN') act('tema'); if (k.startsWith('Digit')) rueda.numero(k.slice(5)); if (k === 'KeyF') act('bufa'); if (k === 'KeyE' || k === 'ShiftLeft') act('up'); if (k === 'KeyQ' || k === 'ControlLeft') act('down'); if (k === 'KeyR') act('reset'); if (k === 'KeyP' || k === 'Escape') act('pause') } else if (state === 'pause' && k === 'KeyP') act('pause') }
input.on.up = (k) => { if (k === 'KeyM') rueda.sube() }
const act = (input.on.act = (a) => { if (a === 'pause') return state === 'pause' ? ($('pause').close(), resume()) : pause(); if (state !== 'race' && state !== 'count') return; if (shot) { if (a === 'cam') endShot(); return } if (G.cine) { if (a === 'cam') finCine(); return } if (a === 'cam') setCam(CAMS[(CAMS.indexOf(camI.mode) + 1) % 4]); if (a === 'bufa') G.pod ? usaPoder() : mode() && bufada(!G.modeOn); if (a === 'radio') rueda.on ? rueda.cierra() : rueda.abre(true); if (a === 'radio+') rueda.baja(); if (a === 'tema') radio.otra(); if (a === 'up') G.c.shift(G.c.gear + 1); if (a === 'down') G.c.shift(G.c.gear - 1); if (a === 'reset' && state === 'race') { if (!daily) return recover(); const n = performance.now(); if (n - (G.sure || -1e4) < 2500) return recover(5, 'te has recolocado'); G.sure = n; hud.msg('Recolocarte anula la vuelta: pulsa otra vez', 2.5) } })
const clearTouch = bindTouch(input.touch, act)
// Mandos en pantalla mientras se conduzca con los dedos: 0 fácil (gas y frenadas solos), 1 gas automático, 2 gas y freno. Explorando, siempre pedales
const rig = () => (G?.free ? 2 : opt.mando), redo = () => (input.touch.active ? 'Toca Recolocar' : 'Pulsa R')
function pads() { const on = !!input.touch.active, p = $('pads'); document.documentElement.classList.toggle('t', on); p.hidden = !on || state === 'menu' || state === 'load'; Object.assign(p.dataset, { m: rig(), g: opt.giro, c: +opt.gearbox }); $('gearbox').options[1].text = on ? 'Manual (− / +)' : 'Manual (Q / E)'; clearTouch() }
input.touch.active = coarse; input.on.hands = pads; pads()
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') input.hands(true) }, true)
// Lo que ponen los mandos táctiles: los fáciles aceleran y frenan antes de las curvas y detrás de otros coches, y todos acompañan la carretera
let guideN = 0
function guide(c) {
  const t = input.touch, m = rig(), I = c.input; I.lead = 0; t.auto = null; if (!t.active || G.free || (state !== 'race' && state !== 'count')) return
  if (state === 'count') { if (m < 2) t.auto = { gas: c.lcOn || G.cd < 1.2 ? 1 : 0, brake: 0 }; return }
  const d = opt.dir, v = Math.max(0, c.speed), A = (G.aid ??= new Ayuda(W.way, d, G.spec.tyre.mu * (W.grip || 1))); if (!(pr.s >= 0)) return
  const fx = -c.R[2], fz = -c.R[8], tx = pr.tx * d, tz = pr.tz * d; A.border(pr.s, pr.u * d, c.v[2] * tx - c.v[0] * tz)
  if (m === 1) t.auto = { gas: 1, brake: 0 }
  if (!m) { if (guideN++ % 4 === 0) G.cap = traffic ? traffic.ahead(W.way, pr.s, d, pr.u, v) : 1e9; t.auto = A.pedals(pr.s, v, 1 + 0.6 * c.taz, Math.abs(t.steer || input.arrow) > 0.25 ? Math.max(G.cap, 3.5) : G.cap) } // girando avanza despacio, para salir a adelantar
  if (!+opt.assist) return // sin ayudas, el volante es sólo del dedo
  I.lead = A.lead(pr.s, v, G.spec.wheelbase, Math.atan2(fx * tz - fz * tx, fx * tx + fz * tz))
}
// En el móvil: sin barras del navegador, sin que se apague la pantalla y sin que el gesto de «atrás» saque de la carrera
let awake = null
function settle() {
  if (!input.touch.active) return
  if (/Android/.test(navigator.userAgent) && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {})
  navigator.wakeLock?.request('screen').then((l) => { awake?.release().catch(() => {}); awake = l }).catch(() => {})
  if (!history.state?.pista) history.pushState({ pista: 1 }, '')
}
addEventListener('popstate', () => { if (state !== 'race' && state !== 'count') return; pause(); history.pushState({ pista: 1 }, '') })
// La barra de Safari cambia el área de dibujo aunque no se gire el teléfono.
if ('ResizeObserver' in window) new ResizeObserver(size).observe(canvas)
else addEventListener('resize', size)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); last = performance.now() })
// ---------- arranque ----------
async function boot() {
  $('loadt').textContent = 'Cargando ' + MAPS[map].name + '…'
  const pg = (p) => { $('loadb').style.width = p * 100 + '%' }; scene.fog = new T.FogExp2(0xffffff, 0.0002); W = await createWorld(scene, renderer, (p) => pg(p * 0.86), map, { ...MAPS[map], ends: STAGES.filter((s) => s[4] === map).flatMap((s) => [[s[1], -1], [s[2] < 0 ? s[3] + s[2] : s[2], 1]]).filter((e, i, l) => l.findIndex((q) => Math.abs(q[0] - e[0]) < 60) === i) }); $('loadt').textContent = 'Preparando el coche…'
  env = new LiveEnv(renderer, scene); sun = new T.DirectionalLight(0xfff0d8, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 560 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0003; hemi = new T.HemisphereLight(0xcfe0ff, 0x8a7a5c, 1.45); scene.add(sun, sun.target, hemi); parts = new Particles(scene, 1500); skids = new Skids(scene); leaves = new Leaves(scene); drops = { bill: new Drops(scene, true, 150), coil: new Drops(scene, false, 42) }; hud = new Hud(W); rain = makeRain(); size(); weather(); menuUI(await (await fetch('data/tramos.json')).json()); if (!daily && !room) traffic = await Traffic.create(scene, W).catch((e) => (console.warn('Sin tráfico:', e), null)); if (campus && !daily && (!room || +opt.spm)) spm = await Squad.create(scene, W).catch((e) => (console.warn('Sin patrulla:', e), null)); if (room && spm) spm.remoto = room.id !== 'new'; await setCar(opt.car); pg(0.95); toMenu(); G.c.yaw0 = 0; sync(0); camera(0); await renderer.compileAsync(scene, cam).catch(() => { }); render(0.016); pg(1); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 500)
  if (coarse && !daily) {
    const cars = $('cars')
    const selected = cars.querySelector('[aria-checked=true]')
    if (selected) cars.scrollLeft = selected.offsetLeft - (cars.clientWidth - selected.offsetWidth) / 2
  }
  if (room) room.info = menu.texto()
  if (room) online = lobby(room, scene, G, W, hud, start, () => audio.resume(), text => hud.msg(text, 5), spm)
  daily?.bind(start)
  if (location.hostname === 'localhost') window.dbg = { post, retrata, get menu() { return menu }, radio, weather, get noche() { return noche }, LUZ, run(s, f) { let t = last; for (let i = 0; i < s * 60; i++) { if (state === 'pause') { $('pause').close(); resume() } if (f?.(i) === false) return i; tick((t += 1000 / 60)) } last = performance.now(); return -1 }, get W() { return W }, get spm() { return spm }, get online() { return online }, act: (a) => act(a), get traffic() { return traffic }, get env() { return env }, bench(n = 60) { const g = renderer.getContext(), b = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { render(0.016); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b) } return +((performance.now() - t0) / n).toFixed(2) }, get G() { return G }, cam, scene, renderer, input, opt, start, recover, setCar, setCam, toMenu, audio, camI, get state() { return state }, get fps() { return 1000 / fpsA }, get scaleQ() { return scaleQ }, parts, drops, skids, paso(dt) { last = 0; tick(dt * 1000) }, bufada, polvora, place, startShot, set state(v) { state = v } }
}
if (!daily?.blocked) boot().then(() => { try { sessionStorage.removeItem('palms2.carga') } catch { } requestAnimationFrame(frame) }).catch((e) => { console.error(e); window.falla(e) })
