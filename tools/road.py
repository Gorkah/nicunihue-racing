"""Eje, anchura, cota y peralte de la BP-1417. Uso: road.py <geo dir> <guia.json> [imagen de control]"""
import sys, os, json, pickle, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d as g1, map_coordinates
geo, guide = sys.argv[1:3]
N, W = pickle.load(open(geo+'/osm.pkl', 'rb'))
def res(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.linspace(0, d[-1], int(d[-1]/step)+1)
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
def normals(p):
    t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]; return t, np.c_[-t[:, 1], t[:, 0]]  # derecha segun avance (x este, z sur)
P, one = [], []
for i, (n, t) in W.items():
    if 'BP-1417' in t.get('ref', '') or t.get('name') == 'Avinguda de Gràcia':
        q = res(np.array([local(N[k][1], N[k][0]) for k in n if k in N]), 1.0); P.append(q); one += [t.get('oneway') == 'yes']*len(q)
P = np.vstack(P); tr = cKDTree(P)
r = np.array(json.load(open(guide)), float)[:, [0, 2]]; r = r[np.r_[True, np.hypot(*np.diff(r, axis=0).T) > .01]]
c = res(r, 3.0); width = np.full(len(c), 7.0)
for it in range(4):
    t, nn = normals(c); new = np.zeros(len(c)); w = np.full(len(c), 7.0)
    for k in range(len(c)):
        d = P[tr.query_ball_point(c[k], 16 if it == 0 else 10)]-c[k]
        d = d[np.abs(d@t[k]) < 1.2]
        if not len(d): new[k] = np.nan; continue
        o = np.sort(d@nn[k]); j = np.where(np.diff(o) > 1.5)[0]; g = np.split(o, j+1); m = np.array([x.mean() for x in g])
        near = m[np.argsort(np.abs(m))[:2]]
        if len(near) == 2 and abs(near[0]-near[1]) <= 7.5: new[k] = near.mean(); w[k] = max(7.0, abs(near[0]-near[1])+3.6)
        elif len(near) == 2: new[k] = near.max()-2.2; w[k] = 7.4
        else: new[k] = near[0]
    ok = ~np.isnan(new); new = np.interp(np.arange(len(c)), np.where(ok)[0], new[ok])
    c = c+nn*new[:, None]; sm = [3, 1.6, 1.2, 1.1][it]
    c = np.c_[g1(c[:, 0], sm, mode='nearest'), g1(c[:, 1], sm, mode='nearest')]; L0 = len(c)
    c2 = res(c, 3.0 if it < 3 else 2.0); w = np.interp(np.linspace(0, 1, len(c2)), np.linspace(0, 1, L0), g1(w, 5)); c = c2
L = np.hypot(*np.diff(c, axis=0).T).sum()
D = np.load(geo+'/r.npz'); H = D['H']
def h(x, z): return map_coordinates(H, [(np.asarray(z)-Z0)/2, (np.asarray(x)-X0)/2], order=1, mode='nearest')
t, nn = normals(c)
off = np.array([-2.5, -1.2, 0, 1.2, 2.5]); hh = np.array([h(c[:, 0]+nn[:, 0]*o, c[:, 1]+nn[:, 1]*o) for o in off])
med = np.median(hh, axis=0)
from scipy.ndimage import median_filter
y = g1(median_filter(med, 7), 4)
bank = np.clip(g1((hh*off[:, None]).sum(0)/(off**2).sum(), 6), -.075, .075)   # pendiente hacia la derecha
ang = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); curv = g1(np.gradient(ang)/2.0, 2)
np.savez(geo+'/road.npz', c=c, y=y, w=w, bank=bank, curv=curv)
print('L', L, 'n', len(c), 'y', y.min(), y.max(), 'grade max', np.abs(np.gradient(y)/2).max(), 'Rmin', 1/np.abs(curv).max(), 'bank', np.percentile(np.abs(bank), [50, 90]), 'w', w.min(), w.max())
if len(sys.argv) > 3:
    from PIL import Image, ImageDraw
    O = np.load(geo+'/orto.npy', mmap_mode='r'); S = Image.new('RGB', (1800, 1500)); 
    for q, s in enumerate(np.linspace(60, L-60, 12)):
        k = int(s/2); cx, cz = c[k]; px, pz = int((cx-X0)*2), int((cz-Z0)*2); R = 75
        px = np.clip(px, R, O.shape[1]-R); pz = np.clip(pz, R, O.shape[0]-R)
        im = Image.fromarray(np.array(O[pz-R:pz+R, px-R:px+R])).resize((450, 450), 3); d = ImageDraw.Draw(im)
        for sgn in (-1, 1, 0):
            e = c+nn*(sgn*w/2)[:, None]; a = [(((X-X0)*2-px+R)*3, ((Z-Z0)*2-pz+R)*3) for X, Z in e[max(0, k-60):k+60]]; d.line(a, fill=(255, 60, 60) if sgn else (255, 255, 0))
        d.text((5, 5), f'{int(s)} m', fill='white'); S.paste(im, (q % 4*450, q//4*500))
    S.save(sys.argv[3])
