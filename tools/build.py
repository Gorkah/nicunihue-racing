"""Genera data/ para el juego. Uso: build.py <geo dir> <data dir>"""
import sys, os, json, pickle, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, uniform_filter, gaussian_filter1d as g1, binary_closing, binary_opening
from PIL import Image, ImageDraw, ImageFilter
geo, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(7)
D = np.load(geo+'/r.npz'); H, F, V, B = D['H'], D['F'], D['veg'], D['bld']; R = np.load(geo+'/road.npz'); c, y, w, bank, curv = (R[k] for k in ('c', 'y', 'w', 'bank', 'curv'))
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
        if dist[s].min() < 46: tiles.append((i, j, np.round(Ht[s]*50).astype(np.uint16)))
with open(out+'/near.bin', 'wb') as f:
    np.array([len(tiles)], np.int32).tofile(f)
    for i, j, a in tiles: np.array([i, j], np.uint16).tofile(f); a.tofile(f)
np.round((F+20)*50).astype(np.uint16).tofile(out+'/far.bin')
# --- carretera
side = np.zeros((n, 2), np.uint8); e = np.zeros((n, 2, 3), np.float32)
for q, sg in enumerate((-1, 1)):
    for a, extra in enumerate((1.2, 3.2, 7.0)):
        p = c+nn*(sg*(w/2+extra))[:, None]; e[:, q, a] = smp(H, *p.T)-y
    drop = g1(-e[:, q, 2], 3); side[:, q] = (drop > 1.5)
junction = np.zeros((n, 2), bool); osmrail = np.zeros((n, 2), bool); roads = []
KIND = dict(residential=5.5, unclassified=5.5, tertiary=7, secondary=7, service=3.6, living_street=5, tertiary_link=4.5, secondary_link=4.5, track=2.8, trunk=10, trunk_link=5, pedestrian=4)
main = {i for i, (_, g) in W.items() if 'BP-1417' in g.get('ref', '')}
def sidx(p):
    d, i = tr.query(p); T = p-c[i]; return d, i, (np.einsum('ij,ij->i', T, nn[i]) > 0).astype(int)
for i, (_, g) in W.items():
    p = way(i)
    if len(p) < 2 or i in main: continue
    k = g.get('highway')
    if k in KIND:
        q = dens(p, 4); d, s, sd = sidx(q)
        if d.min() > 260: continue
        try: wd = float(g.get('width', KIND[k]))
        except ValueError: wd = KIND[k]
        m = (d < 16) & (d > 4)
        for a, b in zip(s[m], sd[m]): junction[max(0, a-3):a+4, b] = True
        if k != 'track' or d.min() < 60: roads.append([k == 'track', round(wd, 1), np.round(q[d < 300], 1).ravel().tolist()])
    if g.get('barrier') == 'guard_rail':
        d, s, sd = sidx(dens(p, 1)); m = d < 9; osmrail[s[m], sd[m]] = True
rail = side.astype(bool)
for q in range(2):
    r = binary_opening(binary_closing(rail[:, q], np.ones(13)), np.ones(9)) | binary_closing(osmrail[:, q], np.ones(5))
    urban = np.arange(n)*2 < 640; r[urban] &= osmrail[urban, q]; rail[:, q] = r & ~junction[:, q]
rail[:4] = rail[-4:] = False
flags = rail[:, 0]*1 | rail[:, 1]*2 | junction[:, 0]*4 | junction[:, 1]*8
np.c_[c, y, w, bank, curv, flags, e.reshape(n, 6)].astype(np.float32).tofile(out+'/road.bin')
print('road', n, L, 'rail', rail.mean(0), 'junction', junction.mean(0), 'near tiles', len(tiles))
# --- edificios
bl = []; bmask = np.zeros(H.shape, bool)
for i, (_, g) in W.items():
    if 'building' not in g: continue
    p = way(i)
    if len(p) < 4 or not np.allclose(p[0], p[-1]): continue
    p = p[:-1]; a = np.roll(p, -1, 0); area = (p[:, 0]*a[:, 1]-a[:, 0]*p[:, 1]).sum()/2; m = p.mean(0)
    d = tr.query(p)[0].min()
    if abs(area) < 14 or d > 900 or d < 4.2: continue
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
            q = dens(p, 3); d = tr.query(q)[0]
            if (d > 4.3).all():
                try: hh = float(g.get('height', dict(wall=1.8, retaining_wall=2.4, fence=1.7, hedge=1.6)[k]))
                except ValueError: hh = 1.8
                walls.append([k[0], hh, np.round(q, 1).ravel().tolist()])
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
json.dump(dict(buildings=bl, walls=walls, objects=obj, roads=roads), open(out+'/world.json', 'w'), separators=(',', ':'))
# --- ortofoto 1 m en 4 hojas + horizonte
im = Image.fromarray(np.asarray(O)).resize((5312, 6080), Image.LANCZOS)
for j in range(2):
    for i in range(2): im.crop((i*2656, j*3040, (i+1)*2656, (j+1)*3040)).save(f'{out}/orto_{i}{j}.webp', quality=70, method=4)
Image.open(geo+'/raw/orto_far.jpg').resize((2048, 2048), Image.LANCZOS).save(out+'/orto_far.webp', quality=74)
for f in sorted(os.listdir(out)): print(f, os.path.getsize(out+'/'+f)//1024, 'KB')
