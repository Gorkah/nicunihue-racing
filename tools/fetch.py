"""Descarga datos abiertos del IGN/CNIG (CC BY 4.0 scne.es). Uso: fetch.py <carpeta>"""
import sys, os, subprocess, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
out = sys.argv[1]; os.makedirs(out, exist_ok=True); jobs = []
MDT = 'https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
MDS = 'https://wcs-mds.idee.es/mds?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
ORT = 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:4326&FORMAT=image/jpeg'
def grid(a, b, n): return np.linspace(a, b, n+1)
gx, gz = grid(X0, X1, 4), grid(Z0, Z1, 4)
for i in range(4):
    for j in range(4):
        (w, e), (n, s) = lonlat(gx[[i, i+1]]+np.array([-8, 8]), 0)[0], lonlat(0, gz[[j, j+1]]+np.array([-8, 8]))[1]
        jobs.append((f'dtm_{i}_{j}.asc', f'{MDT}&COVERAGEID=Elevacion4258_2&FORMAT=application/asc&SUBSET=long({w:.6f},{e:.6f})&SUBSET=lat({s:.6f},{n:.6f})'))
(w, e), n, s = lonlat(np.array([X0, X1]), 0)[0], lonlat(0, Z0)[1], lonlat(0, Z1)[1]
E, Y = utm31([w, e, w, e], [n, n, s, s]); box = [E.min()-20, E.max()+20, Y.min()-20, Y.max()+20]
U = '&SUBSETTINGCRS=http://www.opengis.net/def/crs/EPSG/0/25831'
for k in ('v', 'e'):
    xs, ys = grid(box[0], box[1], 2), grid(box[2], box[3], 2)
    for i in range(2):
        for j in range(2):
            jobs.append((f'{k}_{i}_{j}.tif', f'{MDS}&COVERAGEID=mdsn_{k}025&FORMAT=image/tiff&SUBSET=x({xs[i]:.1f},{xs[i+1]:.1f})&SUBSET=y({ys[j]:.1f},{ys[j+1]:.1f}){U}'))
gx, gz = grid(X0, X1, 3), grid(Z0, Z1, 3)
for i in range(3):
    for j in range(3):
        w, e = lonlat(gx[[i, i+1]], 0)[0]; n, s = lonlat(0, gz[[j, j+1]])[1]
        # cada hoja en 4 cuartos: el servidor corta algunas peticiones grandes
        for q in range(4):
            a, b = q % 2, q//2; W, S = w+(e-w)*a/2, n+(s-n)*(b+1)/2
            jobs.append((f'orto_{i}_{j}_{q}.jpg', f'{ORT}&BBOX={S:.8f},{W:.8f},{S+(n-s)/2:.8f},{W+(e-w)/2:.8f}&WIDTH={round(gx[1]-gx[0])}&HEIGHT={round(gz[1]-gz[0])}'))
w, e = lonlat(np.array([FX0, FX1]), 0)[0]; n, s = lonlat(0, np.array([FZ0, FZ1]))[1]
jobs.append(('orto_far.jpg', f'{ORT}&BBOX={s:.8f},{w:.8f},{n:.8f},{e:.8f}&WIDTH=3072&HEIGHT=3072'))
jobs.append(('dtm_far.asc', f'{MDT}&COVERAGEID=Elevacion4258_200&FORMAT=application/asc&SUBSET=long({w-.01:.5f},{e+.01:.5f})&SUBSET=lat({s-.01:.5f},{n+.01:.5f})'))
def get(j):
    p = os.path.join(out, j[0])
    if os.path.exists(p): return j[0], 'ok (cache)'
    for t in range(3):
        try:
            b = subprocess.run(['curl', '-sfL', '-m', '90', j[1]], capture_output=True, check=True).stdout
            if len(b) > 3000: open(p, 'wb').write(b); return j[0], len(b)
            err = b[:300]
        except Exception as x: err = x
    return j[0], 'ERROR', err
with cf.ThreadPoolExecutor(3) as ex:
    for r in ex.map(get, jobs): print(*r, flush=True)
