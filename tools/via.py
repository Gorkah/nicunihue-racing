"""Lo que acompaña una ruta sin ser calle: tren, andenes, puentes por encima y bocas de túnel.
Trazado de OpenStreetMap y cotas del relieve; lo dibuja src/world/tren.js."""
import numpy as np
from scipy.ndimage import gaussian_filter1d as g1, median_filter
from scipy.spatial import cKDTree
def tunel(g): return g.get('tunnel') in ('yes', 'building_passage') or g.get('covered') == 'yes'
def dens(p, st):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.linspace(0, d[-1], max(2, int(d[-1]/st)+1)); return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
def pla(l): return np.round(np.concatenate([np.ravel(a) for a in l]), 2).tolist()
def vies(W, way, smp, tr):
    """Vías principales encadenadas desde la boca del túnel, y apartaderos."""
    R = {i: (n, g) for i, (n, g) in W.items() if g.get('railway') == 'rail'}; prop = lambda i: tr.query(way(i))[0].min() < 260
    llarg = {i for i, (n, g) in R.items() if tunel(g) and np.hypot(*np.diff(way(i), axis=0).T).sum() > 60}; main = [i for i, (n, g) in R.items() if g.get('usage') == 'main' and i not in llarg]; out = []
    for t in sorted(llarg):
        for nus in (R[t][0][0], R[t][0][-1]):
            l, fets, k = [], set(), nus
            while True:
                seg = next((i for i in main if i not in fets and k in (R[i][0][0], R[i][0][-1])), None)
                if seg is None: break
                fets.add(seg); p = way(seg); n = R[seg][0]
                if n[0] != k: p = p[::-1]
                k = n[-1] if n[0] == k else n[0]; l.append(p if not l else p[1:])
            if l and tr.query(np.vstack(l))[0].min() < 60: out.append(np.vstack(l))
    lat = [way(i) for i, (n, g) in R.items() if g.get('service') in ('siding', 'crossover') and prop(i)]
    def cota(p, m, s): z = smp(*p.T); z[:7] = z[7]; return g1(median_filter(z, m, mode='nearest'), s, mode='nearest')   # sin el talud de la boca del túnel
    P = [dens(p, 2) for p in out]; Y = [cota(p, 21, 9) for p in P]
    if P:   # los apartaderos, a la cota de la vía de al lado
        T = cKDTree(np.vstack(P)); H = np.concatenate(Y); L = [dens(p, 2) for p in lat]; return P, Y, L, [H[T.query(p)[1]] for p in L]
    return [], [], [], []
def andanes(W, way, P, Y):
    """Cada andén en rebanadas de 4 m perpendiculares a la vía: borde, borde y cota del carril."""
    from shapely.geometry import Polygon, LineString
    if not P: return []
    V = np.vstack(P); T = np.vstack([np.gradient(p, axis=0) for p in P]); T /= np.hypot(*T.T)[:, None]; H = np.concatenate(Y); K = cKDTree(V); out = []
    for i, (n, g) in W.items():
        if g.get('railway') != 'platform' or n[0] != n[-1]: continue
        q = way(i); m = q.mean(0); d, k = K.query(m)
        if d > 40: continue
        pol = Polygon(q).buffer(0); l = []
        # se recorre la vía más próxima, no una recta: el andén de les Planes es curvo
        a = 0
        for p, y in zip(P, Y):
            if a <= k < a+len(p): break
            a += len(p)
        for c in range(0, len(p), 2):
            tt = T[a+c]; nn = np.array([-tt[1], tt[0]]); s = LineString([p[c]-nn*30, p[c]+nn*30]).intersection(pol)
            if s.is_empty: continue
            s = max(s.geoms, key=lambda e: e.length) if hasattr(s, 'geoms') else s
            if s.length < 1.2: continue
            e = np.array(s.coords); l.append([*e[0], *e[-1], y[c]])
        if len(l) > 4: out.append(dict(nom=g.get('name', ''), t=np.round(l, 2).tolist()))
    return out
def ponts(W, way, smp, tr, c, y, w, P, Y, AMPLE, tall, main=()):
    """Puentes que pasan sobre la vía o sobre la carretera: cota de un extremo al otro, con el gálibo que haga falta en medio.
    Si el relieve no recoge la rampa de subida de una calle, se añade siguiendo esa calle al 12 %."""
    V = cKDTree(np.vstack(P)) if P else None; HV = np.concatenate(Y) if P else None; out = []
    for i, (n, g) in W.items():
        k = g.get('highway')
        if not k or i in main or g.get('bridge') in (None, 'no'): continue
        p = way(i)
        if len(p) < 2: continue
        q = dens(p, 2); d, s = tr.query(q); L = np.hypot(*np.diff(q, axis=0).T); u = np.r_[0, np.cumsum(L)]; dv, kv = V.query(q) if V else (np.full(len(q), 1e9), None)
        sobre = d < 2.5; via = dv < 2.5; peu = k in ('footway', 'pedestrian', 'path')
        if d.min() > 60 or not (sobre.any() or via.any()): continue
        a, b = smp(*q[[0, -1]].T); h = a+(b-a)*u/u[-1]
        for j in np.where(sobre)[0]: h = np.maximum(h, y[s[j]]+5.1-.12*np.maximum(0, np.abs(u-u[j])-5))
        for j in np.where(via)[0]: h = np.maximum(h, HV[kv[j]]+5.9-.12*np.maximum(0, np.abs(u-u[j])-4))
        wd = {'footway': 2.4, 'pedestrian': 3}.get(k, float(g.get('width', AMPLE.get(k, 2.6)))); r = np.c_[q, h, smp(*q.T)]; puja = 0
        for e in (0, 1):
            if peu or r[-e, 2]-r[-e, 3] < 1: continue
            nus = n[-e]; m = next((j for j, (o, f) in W.items() if j != i and nus in (o[0], o[-1]) and f.get('highway') in AMPLE and f.get('bridge') in (None, 'no')), None)
            if m is None: continue
            t = dens(way(m) if W[m][0][0] == nus else way(m)[::-1], 2)[1:]; v = 2*np.arange(1, len(t)+1); ht = r[-e, 2]-.12*v; z = smp(*t.T); m = int(np.argmax(ht < z+.05)) if (ht < z+.05).any() else len(t)-1
            t = np.c_[t, np.maximum(ht, z), z][:m+1]; tall.append(t[:, :2]); r = np.r_[t[::-1], r] if e == 0 else np.r_[r, t]; puja = m*2
        out.append(dict(k='peu' if peu else 'carrer', w=round(wd+.6, 1), p=np.round(r, 2).tolist()))
        print('  puente', i, g.get('name', k), 'L', round(u[-1]), 'cota', h.min().round(1), h.max().round(1), 'extremos', round(float(a), 1), round(float(b), 1), 'sobre la carretera' if sobre.any() else 'sobre la vía', f'rampa de {puja} m' if puja else '')
    return out
def boques(W, way, smp, tr):
    """Bocas de los túneles de autovía cerca de la ruta: punto, rumbo hacia fuera y cota. El relieve pone la fachada 7 m por delante del nodo: por encima pasa una calle."""
    out = []; G = [(i, n, g) for i, (n, g) in W.items() if g.get('highway') in ('trunk', 'motorway')]
    for i, n, g in G:
        if not tunel(g): continue
        p = way(i)
        for nus, q in ((n[0], p), (n[-1], p[::-1])):
            fora = next((way(j) if m[0] == nus else way(j)[::-1] for j, m, h in G if not tunel(h) and nus in (m[0], m[-1])), None)
            if fora is None or tr.query(q[0])[0] > 90: continue
            t = fora[1]-fora[0]; t /= np.hypot(*t); out.append([*np.round(q[0]+t*7, 2).tolist(), round(float(np.arctan2(t[0], t[1])), 4), round(float(smp(*(q[0]+t*15))[0]), 2)])
    return out
def forat(H, X, Z, x, z, yaw, y, a, dins, fora):
    """Rebaja el relieve en la boca de un túnel: `a` a cada lado del eje, `dins` metros hacia dentro y `fora` hacia fuera."""
    s = (X-x)*np.sin(yaw)+(Z-z)*np.cos(yaw); o = (X-x)*np.cos(yaw)-(Z-z)*np.sin(yaw); m = (np.abs(o) < a) & (s > -dins) & (s < fora); H[m] = np.minimum(H[m], y); return m
def tanca(tren, P, tr, nn, w, roads, apart=()):
    """Valla de la vía por el lado de la carretera: a 2,9 m del carril exterior, por fuera de los apartaderos y por detrás del andén."""
    if not P: return []
    A = [np.array(a['t']) for a in tren['andanes']]; K = [cKDTree((a[:, :2]+a[:, 2:4])/2) for a in A]; out = []
    B = np.vstack([np.c_[np.array(b['p'])[:, :2], np.full(len(b['p']), b['w']/2+.7)] for b in tren['ponts']]) if tren['ponts'] else None; KB = cKDTree(B[:, :2]) if B is not None else None
    C = np.vstack([np.c_[dens(np.array(r[2]).reshape(-1, 2), 2), np.full(len(dens(np.array(r[2]).reshape(-1, 2), 2)), r[1]/2+.5)] for r in roads if len(r[2]) > 3]); KC = cKDTree(C[:, :2])
    AP = cKDTree(np.vstack(apart)) if len(apart) else None
    def lliure(q, M, T): d, k = T.query(q, k=8); return bool((d > M[k, 2]).all())
    for p in P:
        t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; d, s = tr.query(p); l = []
        altra = next((q for q in P if q is not p), None); da = cKDTree(altra).query(p)[0] if altra is not None else None; T2 = cKDTree(altra) if altra is not None else None
        for i in range(0, len(p), 2):
            c = p[i]; sg = 0
            if d[i] < 60:
                v = tr.data[s[i]]-c; sg = 1 if v@n[i] > 0 else -1
                if altra is not None and (altra[T2.query(c)[1]]-c)@n[i]*sg > 0: sg = 0   # la otra vía queda en medio: la valla es suya
            if not sg:
                l and out.append(l); l = []; continue
            o = 2.9
            for a, k in zip(A, K):
                dd, j = k.query(c, k=2)
                for m in j:
                    for e in (a[m, :2], a[m, 2:4]):
                        if abs((e-c)@t[i]) < 2.6: o = max(o, float((e-c)@n[i])*sg+.4)
            if AP is not None:
                for j in AP.query_ball_point(c, 11):
                    e = AP.data[j]-c
                    if abs(e@t[i]) < 5: o = max(o, float(e@n[i])*sg+2.5)
            while o > 2.1:
                q = c+n[i]*sg*o; e, k = tr.query(q)
                if e > w[k]/2+1.25: break
                o -= .1
            if o > 2.1 and (KB is None or lliure(q, B, KB)) and lliure(q, C, KC): l.append(q)
            else: l and out.append(l); l = []
        l and out.append(l)
    def parts(l): return np.vstack([l[0]]+[np.linspace(a, b, int(np.ceil(np.hypot(*(b-a))/5))+1)[1:] for a, b in zip(l, l[1:])])   # al rodear un andén, tramos de 5 m
    return [['f', 1.9, np.round(parts(l), 2).ravel().tolist()] for l in out if len(l) > 2]
