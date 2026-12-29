"""Encadena las vías reales de OSM que forman una carretera y deja su guía para road.py.
Uso: ruta.py <geo dir> <nombre>   (escribe <geo dir>/ruta_<nombre>.json)"""
import sys, os, json, pickle, heapq, collections, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
# puntos de paso (metros locales, x este / z sur); entre ellos manda el camino más corto por la red de carreteras.
# girs: curvas muy cerradas donde el eje de OSM hace un pico; ahí manda un arco de radio fijo
# carrers: calles con muros y setos de jardín a los lados; sense: sin marcas viales
# ancho: anchura de calzada medida en la ortofoto por tramos [desde el metro, anchura]; urbà: tramos con casas y aceras, sin quitamiedos supuestos
RUTES = {
    'horta': dict(ref='BV-1415', punts=[(418, -2824), (-1652, -5212)], retalla=(150, 0), ancho=[[0, 6.4], [2450, 6.4], [2550, 7]], urba=[[4400, 1e9]], carrers=[], sense=[], girs=[]),
    # BV-1418 desde la Rabassada, subida al temple por la carretera del parque, horquillas del Camí de Vallvidrera y BV-1462 hasta les Planes
    'tibidabo': dict(ref='BV-1418', punts=[(-1464, -955), (-1813, -600), (-1754, -174), (-1915, 105), (-2627, 567), (-4660, -1110)], retalla=(22, 0),
        ancho=[[0, 7.4], [1290, 7.4], [1370, 6.2], [1800, 6.2], [1900, 6], [2540, 6], [2640, 7.2], [3430, 7.2], [3520, 5.6], [4460, 5.6], [4540, 6.8], [6370, 6.8], [6520, 7.4], [7570, 7.4], [7720, 8]], urba=[[1300, 2140], [3270, 4600]], carrers=[[1330, 1775], [1990, 2330], [3500, 4470]], sense=[[1320, 2330], [3500, 4480]],
        # horquillas y esquinas muy cerradas: centro del giro, radio, sentido (1 derecha, -1 izquierda) y puntos de la calle antes y después
        girs=[[-1620.6, -304.3, 15.5, 1, [-1606.5, -325], [-1632, -324]], [-1698, -620.8, 12, -1, [-1688, -635.2], [-1709.8, -606]],
              [-1736.6, -140.3, 6.9, 1, [-1741.2, -151.1], [-1746.4, -138.9]], [-1753.4, -134.6, 7.1, -1, [-1746.2, -138.7], [-1744.9, -120.9]], [-1698.6, -123.6, 7, 1, [-1711.4, -121.9], [-1707, -111.4]],
              [-2607.7, 541.2, 7.1, 1, [-2592, 538], [-2619.5, 530]], [-2564.5, 406.4, 7.2, -1, [-2583.3, 418.3], [-2580, 406.2]],
              [-2665.5, 471.5, 8, 1, [-2654.8, 459.5], [-2690.1, 464]], [-2945.6, 565.5, 7.5, 1, [-2938.2, 549.7], [-2950.8, 549]]]),
}
VIA = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'tertiary_link', 'secondary_link', 'living_street'}
def cadena(N, W, punts, pref=('BV-', 'BP-')):
    g = collections.defaultdict(dict); XY = {}
    for i, (n, t) in W.items():
        if t.get('highway') not in VIA: continue
        n = [k for k in n if k in N]
        for k in n: XY.setdefault(k, np.array(local(N[k][1], N[k][0]), float))
        for a, b in zip(n, n[1:]):
            d = np.hypot(*(XY[a]-XY[b]))*(1 if t.get('ref', '').startswith(pref) or 'Vallvidrera' in t.get('name', '') else 2.5)*(3 if t.get('name', '').startswith('Carrer de la Colònia') else 1)
            g[a][b] = (d, i); g[b].setdefault(a, (d*(1.3 if t.get('oneway') == 'yes' else 1), i))
    ks = [k for k in XY if g.get(k)]; B = np.array([XY[k] for k in ks]); nodes, ways = [], []
    fites = [ks[int(np.hypot(*(B-p).T).argmin())] for p in punts]
    for a, b in zip(fites, fites[1:]):
        far, prev, q = {a: 0}, {}, [(0, a)]
        while q:
            d, k = heapq.heappop(q)
            if k == b: break
            if d > far[k]: continue
            for m, (l, w) in g[k].items():
                if d+l < far.get(m, 1e18): far[m] = d+l; prev[m] = (k, w); heapq.heappush(q, (d+l, m))
        out, ws = [b], []
        while out[-1] != a: k, w = prev[out[-1]]; out.append(k); ws.append(w)
        nodes += out[::-1][1 if nodes else 0:]; ways += ws[::-1]
    # quita idas y vueltas por la misma calle al enlazar los puntos de paso
    i = 1
    while i < len(nodes)-1:
        if nodes[i-1] == nodes[i+1]: del nodes[i:i+2]; del ways[i-1:i+1]; i = max(1, i-1)
        else: i += 1
    return np.array([XY[k] for k in nodes]), ways
def arcs(P, girs):
    # entre los puntos a y b la guía pasa por el arco y sus dos tangentes
    lliure = []
    for x, z, r, sg, a, b in girs:
        c = np.array([x, z]); i, j = (int(np.hypot(*(P-q).T).argmin()) for q in (a, b)); T = []
        for q, ve in ((np.array(a), 1), (np.array(b), -1)):
            v = q-c; g = np.arctan2(v[1], v[0])+sg*ve*np.arccos(r/np.hypot(*v)); T.append(g)
        t = (T[1]-T[0])*sg % (2*np.pi); A = T[0]+sg*np.linspace(0, t, max(4, int(t*r/1.5)))
        i -= int((P[i]-a)@(P[i]-P[i-1]) > 0); j += int((P[j]-b)@(P[j+1]-P[j]) < 0)
        P = np.vstack([P[:i+1], [a], c+r*np.c_[np.cos(A), np.sin(A)], [b], P[j:]]); lliure.append([x, z, r+5.5]); print('  giro', x, z, 'R', r, f'{np.degrees(t):.0f}°')
    return P, lliure
if __name__ == '__main__':
    geo, nom = sys.argv[1:3]; R = RUTES[nom]; N, W = pickle.load(open(geo+'/osm.pkl', 'rb')); P, ways = cadena(N, W, R['punts'])
    P, lliure = arcs(P, R['girs'])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; a, b = R['retalla'][0], d[-1]-R['retalla'][1]
    s = np.r_[a, d[(d > a) & (d < b)], b]; P = np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]
    json.dump(dict(nom=nom, ref=R['ref'], guia=np.round(P, 2).tolist(), vies=sorted(set(ways)), ancho=R['ancho'], urba=R['urba'], carrers=R['carrers'], sense=R['sense'], lliure=lliure), open(f'{geo}/ruta_{nom}.json', 'w'))
    print(nom, round(b-a), 'm', len(P), 'nodos', len(set(ways)), 'vías')
