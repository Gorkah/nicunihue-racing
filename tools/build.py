"""Genera los datos de un mapa. Uso: build.py <geo dir> <data dir> [ruta]
Sin ruta: La Rabassada completa (data/). Con ruta (ruta.py y road.py antes): data/<ruta>/, que comparte ortofoto y horizonte con data/."""
import sys, os, json, pickle, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
from via import tunel, vies, andanes, ponts, boques, forat, tanca
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, uniform_filter, gaussian_filter1d as g1, median_filter, binary_closing, binary_opening
from PIL import Image, ImageDraw, ImageFilter
geo, out = sys.argv[1:3]; ruta = json.load(open(f'{geo}/ruta_{sys.argv[3]}.json')) if len(sys.argv) > 3 else None; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(7)
D = np.load(geo+'/r.npz'); H, F, V, B = D['H'], D['F'], D['veg'], D['bld']; R = np.load(geo+(f'/road_{ruta["nom"]}.npz' if ruta else '/road.npz')); c, y, w, bank, curv = (R[k] for k in ('c', 'y', 'w', 'bank', 'curv'))
N, W = pickle.load(open(geo+'/osm.pkl', 'rb')); O = np.load(geo+'/orto.npy', mmap_mode='r'); n = len(c); L = 2.0*(n-1)
xs, zs = X0+2*np.arange(H.shape[1]), Z0+2*np.arange(H.shape[0]); tr = cKDTree(c)
def smp(A, x, z, o=1): return map_coordinates(A, [(np.asarray(z)-Z0)/2, (np.asarray(x)-X0)/2], order=o, mode='nearest')
t = np.gradient(c, axis=0); t /= np.hypot(*t.T)[:, None]; nn = np.c_[-t[:, 1], t[:, 0]]
def way(k): return np.array([local(N[i][1], N[i][0]) for i in W[k][0] if i in N])
def dens(p, st):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.linspace(0, d[-1], max(2, int(d[-1]/st)+1)); return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
# distancia al eje en la rejilla de 2 m
X, Z = np.meshgrid(xs, zs); dist, near = tr.query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=170, workers=-1)
dist = dist.reshape(H.shape); near = near.reshape(H.shape); hw = np.append(w/2, 0)[near]
KIND = dict(residential=5.5, unclassified=5.5, tertiary=7, secondary=7, service=3.6, living_street=5, tertiary_link=4.5, secondary_link=4.5, track=2.8, trunk=10, trunk_link=5, pedestrian=4)
main = set(ruta['vies']) if ruta else {i for i, (_, g) in W.items() if 'BP-1417' in g.get('ref', '')}
def ample(g):
    if g['highway'] in ('trunk', 'motorway') and ruta and str(g.get('lanes', '')).isdigit(): return round(int(g['lanes'])*3.6+3, 1)   # carriles y arcenes
    try: return float(g.get('width', KIND[g['highway']]))
    except ValueError: return KIND[g['highway']]
tren = None; PV = YV = PL = YL = boq = []; tall = []; fina = np.zeros(H.shape, bool)   # `fina`: donde hace falta relieve de 2 m aunque quede lejos del eje
if ruta:   # tren, puentes y autovía junto a la carretera: van con la cota del terreno sin tallar
    KIND.update(motorway=10.2, motorway_link=5); cot = lambda x, z: smp(H, np.atleast_1d(x), np.atleast_1d(z)); PV, YV, PL, YL = vies(W, way, cot, tr)
    tren = dict(vies=[np.round(np.c_[p, h][::2], 2).ravel().tolist() for p, h in zip(PV, YV)], apart=[np.round(np.c_[p, h][::2], 2).ravel().tolist() for p, h in zip(PL, YL)],
        andanes=andanes(W, way, PV, YV), ponts=ponts(W, way, cot, tr, c, y, w, PV, YV, KIND, tall, main), boques=boques(W, way, cot, tr)); boq = tren['boques']; print('tren', [len(v) for v in tren.values()])
# calles y pistas laterales: rasante suave y llanas de lado a lado, que si no el terreno asoma a través del asfalto
q = []; vies_ = []
for i, (nus, g) in W.items():
    if g.get('highway') not in KIND or i in main or g.get('tunnel') == 'yes' or g.get('bridge') == 'yes': continue
    p = way(i)
    if len(p) < 2 or tr.query(p)[0].min() > 200: continue
    u = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; o = [k for k in nus if k in N]; p = dens(p, 2); u *= (len(p)-1)*2/max(u[-1], 1e-6)
    vies_.append([i, g, p, g1(median_filter(smp(H, *p.T), 5, mode='nearest'), 2.5, mode='nearest'), dict(zip(o, u))])
# donde se juntan dos calles, las dos a la misma cota; el ajuste se reparte en 24 m a cada lado
creu = {}
for _, _, p, h, nus in vies_:
    for k, u in nus.items(): creu.setdefault(k, []).append(np.interp(u, 2*np.arange(len(h)), h))
for v in vies_:
    i, g, p, h, nus = v; x = 2*np.arange(len(h)); a = sorted((u, np.mean(creu[k])-np.interp(u, x, h)) for k, u in nus.items() if len(creu[k]) > 1)
    if a:
        xs_, ds_ = [a[0][0]-24], [0.]
        for (u, e), sig in zip(a, a[1:]+[(1e9, 0)]):
            xs_.append(u); ds_.append(e)
            if sig[0]-u > 48: xs_ += [u+24]+([sig[0]-24] if sig[0] < 1e8 else []); ds_ += [0.]+([0.] if sig[0] < 1e8 else [])
        h = h+np.interp(x, xs_, ds_)
    d, k = tr.query(p); a = np.where(d < w[k]/2+2)[0]
    v = np.abs(np.arange(len(p))[:, None]-np.arange(len(p)))*2*.2   # 20 % de pendiente como mucho, saliendo siempre de la cota de la carretera
    fora = np.ones(len(p), bool)
    for bx, bz, b, by in boq:   # la autovía entra llana en su túnel; la boca la abre `forat`
        nu = np.array([bx-7*np.sin(b), bz-7*np.cos(b)]); dn = np.hypot(*(p-nu).T)
        if dn[[0, -1]].min() < 1: h = np.where(dn < 15, np.minimum(h, by), h); fora = dn > 11
    h = ((h+v).min(1)+(h-v).max(1))/2
    if len(a): h = np.clip(h, (y[k[a]]-v[:, a]).max(1), (y[k[a]]+v[:, a]).min(1))
    q.append(np.c_[p, h, np.full(len(p), ample(g)/2)][fora])
q += [np.c_[p, h, np.full(len(p), 2.6)] for p, h in zip(PV+PL, YV+YL)]   # plataforma del tren
q = np.vstack(q); M = np.isfinite(dist); H = H.copy(); ampla = q[:, 3] > 4.5; forats = np.zeros(H.shape, bool)
# la autovía después, para que una calle pegada no le levante el arcén; y por último el firme de las calles estrechas, para que ella no se lo coma
nucli = np.zeros(int(M.sum()), bool)
for q, vora, cau in ((q[~ampla], 3, 2.4), (q[ampla], 3, 2.4), (q[~ampla], 1.7, 1.2)):
    if not len(q): continue
    d, k = cKDTree(q[:, :2]).query(np.c_[X[M], Z[M]], distance_upper_bound=12, workers=-1); m = np.isfinite(d); f = np.zeros(len(d)); hs = f.copy()
    if vora < 2:
        for bx, bz, a, by in boq: forats |= forat(H, X, Z, bx, bz, a, by, 9.9, 7.8, 7)
        if len(PV) > 1: a = PV[0][1]-PV[0][0]; forats |= forat(H, X, Z, *((PV[0][0]+PV[1][0])/2), np.arctan2(*a), YV[0][0], 6.8, 11.6, 12)
    f[m] = np.clip((q[k[m], 3]+vora-d[m])/cau, 0, 1); f[nucli] = 0; hs[m] = q[k[m], 2]; H[M] = H[M]*(1-f)+hs*f
    if q[0, 3] > 4.5: fina[M] = (f > 0) & bool(ruta); nucli[m] = d[m] < q[k[m], 3]+2.6   # el talud lo tapa un muro (tren.js)
# terreno: se hunde bajo la franja de carretera; el juego dibuja encima calzada y arcenes
Ht = H.copy(); band = dist < hw+3.2; yy = np.append(y, 0)[near]
sink = np.clip((hw+3.2-dist)/1.6, 0, 1); Ht = np.where(band, np.minimum(H, yy)*sink+H*(1-sink)-0.55*sink, H)
# rejilla global 8 m con copa de los arboles fuera de la banda
G = Ht[::4, ::4]; can = uniform_filter(np.where(V > 2, V, 0), 5)[::4, ::4]*0.85; can = can*np.clip((dist[::4, ::4]-95)/45, 0, 1); can[np.isnan(can)] = 0
can = np.where(np.isfinite(dist[::4, ::4]), can, uniform_filter(np.where(V > 2, V, 0), 5)[::4, ::4]*0.85)
nz, nx = G.shape
with open(out+'/terrain.bin', 'wb') as f:
    np.array([nx, nz], np.int32).tofile(f); np.round(G*50).astype(np.uint16).tofile(f); np.round(np.clip(can, 0, 40)*6).astype(np.uint8).tofile(f)
tiles = []
for j in range((H.shape[0]-1)//32):
    for i in range((H.shape[1]-1)//32):
        s = (slice(j*32, j*32+33), slice(i*32, i*32+33))
        if dist[s].min() < 46 or fina[s].any(): tiles.append((i, j, np.round(Ht[s]*50).astype(np.uint16)))
with open(out+'/near.bin', 'wb') as f:
    np.array([len(tiles)], np.int32).tofile(f)
    for i, j, a in tiles: np.array([i, j], np.uint16).tofile(f); a.tofile(f)
if not ruta: np.round((F+20)*50).astype(np.uint16).tofile(out+'/far.bin')
# --- carretera
side = np.zeros((n, 2), np.uint8); e = np.zeros((n, 2, 3), np.float32)
for q, sg in enumerate((-1, 1)):
    for a, extra in enumerate((1.2, 3.2, 7.0)):
        p = c+nn*(sg*(w/2+extra))[:, None]; e[:, q, a] = smp(H, *p.T)-y
    drop = g1(-e[:, q, 2], 3); side[:, q] = (drop > 1.5)
junction = np.zeros((n, 2), bool); osmrail = np.zeros((n, 2), bool); roads = []
def sidx(p):
    d, i = tr.query(p); T = p-c[i]; return d, i, (np.einsum('ij,ij->i', T, nn[i]) > 0).astype(int)
for i, (_, g) in W.items():
    p = way(i)
    if len(p) < 2 or i in main: continue
    k = g.get('highway')
    if k in KIND and not tunel(g):   # lo que va en túnel no se dibuja encima del monte
        q = dens(p, 4); d, s, sd = sidx(q)
        if d.min() > 260: continue
        wd = ample(g)
        if ruta:   # carril contrario o calle pegada: fuera donde se solaparía con la calzada
            u = np.gradient(q, axis=0); u /= np.hypot(*u.T)[:, None]+1e-9; solapa = (np.abs((u*t[s]).sum(1)) > .88) & (d < w[s]/2+wd/2-.3)
            q, d, s, sd = q[~solapa], d[~solapa], s[~solapa], sd[~solapa]
            if len(q) < 2: continue
        m = (d < 16) & (d > 4)
        for a, b in zip(s[m], sd[m]): junction[max(0, a-3):a+4, b] = True
        if tall or ruta and tren['ponts']:   # el tablero del puente y su rampa sustituyen a la calle
            lliure = cKDTree(np.vstack(tall+[np.array(b['p'])[:, :2] for b in tren['ponts']])).query(q)[0] > 2.4; q, d = q[lliure], d[lliure]
            if len(q) < 2: continue
        if k != 'track' or d.min() < 60: roads.append([k == 'track', round(wd, 1), np.round(q[d < 300], 1).ravel().tolist()])
    if g.get('barrier') == 'guard_rail':
        d, s, sd = sidx(dens(p, 1)); m = d < 9; osmrail[s[m], sd[m]] = True
rail = side.astype(bool)
for q in range(2):
    r = binary_opening(binary_closing(rail[:, q], np.ones(13)), np.ones(9)) | binary_closing(osmrail[:, q], np.ones(5))
    urban = np.any([(np.arange(n)*2 >= a) & (np.arange(n)*2 < b) for a, b in ruta['urba']], axis=0) if ruta else np.arange(n)*2 < 640; r[urban] &= osmrail[urban, q]; rail[:, q] = r & ~junction[:, q]
rail[:4] = rail[-4:] = False
flags = rail[:, 0]*1 | rail[:, 1]*2 | junction[:, 0]*4 | junction[:, 1]*8
def dins(l): return np.any([(np.arange(n)*2 >= a) & (np.arange(n)*2 < b) for a, b in l], axis=0) if l else np.zeros(n, bool)
if ruta: flags = flags | dins(ruta['sense'])*16
np.c_[c, y, w, bank, curv, flags, e.reshape(n, 6)].astype(np.float32).tofile(out+'/road.bin')
print('road', n, L, 'rail', rail.mean(0), 'junction', junction.mean(0), 'near tiles', len(tiles))
# --- edificios
bl = []; bmask = np.zeros(H.shape, bool)
for i, (_, g) in W.items():
    if 'building' not in g or ruta and ('Sagrat Cor' in g.get('name', '') or g['building'] == 'water_tower' and 'Dosrius' in g.get('name', '')): continue   # templo y torre de aguas llevan modelo propio
    p = way(i)
    if len(p) < 4 or not np.allclose(p[0], p[-1]): continue
    p = p[:-1]; a = np.roll(p, -1, 0); area = (p[:, 0]*a[:, 1]-a[:, 0]*p[:, 1]).sum()/2; m = p.mean(0)
    d = tr.query(p)[0].min()
    if ruta: dd, k = tr.query(dens(np.r_[p, p[:1]], 1)); d = d if (dd > w[k]/2+.7).all() else 0
    if abs(area) < 14 or d > (700 if ruta else 900) or d < (3 if ruta else 4.2): continue
    im = Image.new('1', (90, 90)); o = np.array([(m[0]-X0)//2-45, (m[1]-Z0)//2-45]).astype(int)
    if o.min() < 0 or o[0]+90 >= H.shape[1] or o[1]+90 >= H.shape[0]: continue
    ImageDraw.Draw(im).polygon([tuple(q) for q in ((p-[X0, Z0])/2-o)], fill=1, outline=1); M = np.array(im); s = (slice(o[1], o[1]+90), slice(o[0], o[0]+90))
    if not M.any(): continue
    bmask[s] |= M; hb = B[s][M]; hb = float(np.percentile(hb, 75)) if len(hb) else 0
    try: lv = float(g.get('building:levels', 0))
    except ValueError: lv = 0
    if hb < 2.5: hb = lv*3.1 if lv else (3 if abs(area) < 40 else 6)
    px = ((p-[X0, Z0])*2).astype(int); cx = int((m[0]-X0)*2); cz = int((m[1]-Z0)*2); col = np.array(O[cz-3:cz+4, cx-3:cx+4]).reshape(-1, 3).mean(0) if 3 < cx < O.shape[1]-4 and 3 < cz < O.shape[0]-4 else np.array([150, 110, 90])
    if area < 0: p = p[::-1]
    bl.append([round(float(smp(H, *p.T).min()), 1), round(min(hb, 45), 1), int(col[0])*65536+int(col[1])*256+int(col[2]), np.round(p, 1).ravel().tolist()])
print('buildings', len(bl))
# --- muros y vallas
walls = []
for i, (_, g) in W.items():
    k = g.get('barrier')
    if k in ('wall', 'retaining_wall', 'fence', 'hedge'):
        p = way(i)
        if len(p) > 1 and tr.query(p)[0].min() < 90:
            q = dens(p, 3); d, s = tr.query(q); lib = d > w[s]/2+.95
            for q in ([q] if not ruta and (d > 4.3).all() else [a for a in np.split(q, np.where(np.diff(lib))[0]+1) if len(a) > 1 and tr.query(a)[0].min() > 3.7 and (tr.query(a)[0] > w[tr.query(a)[1]]/2+.95).all()] if ruta else []):
                try: hh = float(g.get('height', dict(wall=1.8, retaining_wall=2.4, fence=1.7, hedge=1.6)[k]))
                except ValueError: hh = 1.8
                walls.append([k[0], hh, np.round(q, 1).ravel().tolist()])
# --- calles del pueblo: muro de contención donde el terreno sube, pretil donde cae y muro o seto de jardín en llano
if ruta and ruta['carrers']:
    casa = cKDTree(np.vstack([dens(np.r_[p, p[:2]].reshape(-1, 2), 1.) for p in (np.array(b[3]) for b in bl)])); vias = [np.array(r[2]).reshape(-1, 2) for r in roads]; via = cKDTree(np.vstack(vias)); tram = dins(ruta['carrers']); r2 = np.random.default_rng(11)
    for q, sg in enumerate((-1, 1)):
        P = c+nn*(sg*(w/2+1.25))[:, None]; alta = e[:, q, 1]; dd, ii = tr.query(P)
        lib = tram & ~junction[:, q] & (np.abs(dd-(w/2+1.25)) < .5) & (casa.query(P)[0] > .9) & (via.query(P)[0] > 4.5)
        prop = casa.query(P)[0] < 34; i = 0
        while i < n:
            if not lib[i]: i += 1; continue
            m = int(r2.integers(6, 17)); j = i
            while j+1 < n and lib[j+1] and j-i < m: j += 1
            if j-i >= 2:
                s = slice(i, j+1); up, dn = np.median(alta[s]), np.percentile(alta[s], 20); t0 = r2.random()
                if up > .9: k = ['w', round(float(np.clip(up*.7+.5, 1.1, 2.4)), 1)]
                elif dn < -.9: k = ['w', .8]
                elif not prop[s].any(): k = None
                else: k = ['h', round(1.5+.7*t0, 1)] if t0 < .34 else ['p' if t0 < .72 else 'w', round(1.3+.6*t0, 1)]
                if k: walls.append(k+[np.round(P[s], 2).ravel().tolist()])
                i = j+3 if up < .9 and dn > -.9 else j   # los de contención y los pretiles siguen sin hueco; entre jardines queda la entrada
            else: i = j+1
    print('muros', len(walls))
if tren: walls += tanca(tren, PV, tr, nn, w, roads, PL); print('con la valla de la vía', len(walls))
# --- objetos puntuales
obj = []
for la, lo, g in N.values():
    if not g: continue
    x, z = local(lo, la); d, i = tr.query((x, z))
    if d > 40: continue
    sd = 1 if (np.array([x, z])-c[i])@nn[i] > 0 else -1; s = int(i)*2; k = None
    if g.get('highway') == 'street_lamp': k = 'lamp'
    elif g.get('highway') == 'milestone' and 'distance' in g: k = 'km'
    elif g.get('highway') == 'bus_stop': k = 'bus'
    elif g.get('traffic_sign') == 'maxspeed': k = 'max'
    elif g.get('highway') == 'traffic_signals': k = 'light'
    elif g.get('highway') == 'crossing': k = 'cross'
    elif g.get('power') == 'tower': k = 'pylon'
    elif g.get('amenity') in ('recycling', 'waste_disposal'): k = 'bin'
    elif g.get('information') == 'guidepost': k = 'post'
    if k: obj.append([k, round(float(x), 1), round(float(z), 1), s, sd, g.get('distance') or g.get('maxspeed') or g.get('name') or ''])
# --- arboles: maximos locales de la altura LiDAR
Vs = gaussian_filter(np.where(bmask, 0, V), 0.8); lim = np.isfinite(dist) & (dist < 150) & (dist > hw+1.5) & ~bmask
for r in roads:
    if r[0]: continue
    q = np.array(r[2]).reshape(-1, 2); a = ((q[:, 0]-X0)/2).astype(int); b = ((q[:, 1]-Z0)/2).astype(int); k = (a > 1) & (b > 1) & (a < H.shape[1]-2) & (b < H.shape[0]-2)
    for u in (-1, 0, 1):
        for v in (-1, 0, 1): lim[b[k]+v, a[k]+u] = False
if ruta:   # ni en las calzadas anchas, ni en las vías, ni en los andenes, ni bajo los puentes
    q = [np.c_[np.array(r[2]).reshape(-1, 2), np.full(len(r[2])//2, r[1]/2+1.2)] for r in roads if not r[0]]+[np.c_[p, np.full(len(p), 4.6)] for p in PV+PL]
    q += [np.c_[(a[:, :2]+a[:, 2:4])/2, np.hypot(*(a[:, :2]-a[:, 2:4]).T)/2+2] for a in (np.array(b['t']) for b in tren['andanes'])]+[np.c_[np.array(b['p'])[:, :2], np.full(len(b['p']), b['w']/2+2)] for b in tren['ponts']]
    q = np.vstack(q); d, k = cKDTree(q[:, :2]).query(np.c_[X[lim], Z[lim]], k=6, workers=-1); m = lim.copy(); m[lim] = (d > q[k, 2]).all(1); lim = m & ~maximum_filter(forats, 5)
cand = np.argwhere(lim & (Vs > 2.6)); hv = Vs[tuple(cand.T)]; order = np.argsort(-hv+rng.normal(0, 1.2, len(hv))); occ = np.zeros((H.shape[0]//2+2, H.shape[1]//2+2), bool); tree = []
Oc = O  # 0.5 m/px
cell = {}
for a in order:
    j, i = cand[a]; h = hv[a]; r = 1.25+0.115*h+max(0, dist[j, i]-40)*0.018
    x = X0+2*i+rng.uniform(-1, 1); z = Z0+2*j+rng.uniform(-1, 1); g = 4.5; ci, cj = int(x//g), int(z//g); bad = False
    for u in (-1, 0, 1):
        for v in (-1, 0, 1):
            for (px, pz, pr) in cell.get((ci+u, cj+v), ()):
                if (px-x)**2+(pz-z)**2 < (0.5*(pr+r)*1.35)**2: bad = True; break
            if bad: break
        if bad: break
    if bad: continue
    cell.setdefault((ci, cj), []).append((x, z, r)); tree.append((x, z, h, dist[j, i]))
T = np.array(tree); px = np.clip(((T[:, 0]-X0)*2).astype(int), 3, O.shape[1]-4); pz = np.clip(((T[:, 1]-Z0)*2).astype(int), 3, O.shape[0]-4)
col = np.array([np.asarray(O[b-2:b+3, a-2:a+3]).reshape(-1, 3).mean(0) for a, b in zip(px, pz)])
lum = col.mean(1); warm = (col[:, 0]-col[:, 2])/(lum+1); hh = T[:, 2]
pine = (hh > 8.5) & (rng.random(len(T)) < np.clip(0.35+(lum-62)/70+warm*0.4, .12, .85)); kind = np.where(pine, 0, np.where(hh < 4.6, 2, np.where(rng.random(len(T)) < .16, 3, 1)))
dt = np.dtype([('x', '<u2'), ('z', '<u2'), ('h', 'u1'), ('k', 'u1'), ('c', 'u1', 3), ('p', 'u1')]); A = np.zeros(len(T), dt)
A['x'] = np.round((T[:, 0]-X0)*10); A['z'] = np.round((T[:, 1]-Z0)*10); A['h'] = np.clip(np.round(hh*8), 0, 255); A['k'] = kind; A['c'] = col; A = A[np.argsort(tr.query(T[:, :2])[1])]; A.tofile(out+'/trees.bin')
print('trees', len(A), np.bincount(kind), 'near<25', (T[:, 3] < 25).sum())
json.dump(dict(buildings=bl, walls=walls, objects=obj, roads=roads, **(dict(tren=tren) if tren else {})), open(out+'/world.json', 'w'), separators=(',', ':'))
if ruta:
    for f in sorted(os.listdir(out)): print(f, os.path.getsize(out+'/'+f)//1024, 'KB')
    sys.exit()
# --- ortofoto 1 m en 4 hojas + horizonte
im = Image.fromarray(np.asarray(O)).resize((5312, 6080), Image.LANCZOS)
for j in range(2):
    for i in range(2): im.crop((i*2656, j*3040, (i+1)*2656, (j+1)*3040)).save(f'{out}/orto_{i}{j}.webp', quality=70, method=4)
Image.open(geo+'/raw/orto_far.jpg').resize((2048, 2048), Image.LANCZOS).save(out+'/orto_far.webp', quality=74)
for f in sorted(os.listdir(out)): print(f, os.path.getsize(out+'/'+f)//1024, 'KB')
