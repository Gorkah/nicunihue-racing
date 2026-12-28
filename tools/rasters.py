"""Une y reproyecta las descargas a la rejilla local. Uso: rasters.py <raw> <salida.npz>"""
import sys, os, numpy as np, tifffile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
from scipy.ndimage import map_coordinates, gaussian_filter
raw, out = sys.argv[1:3]
def asc(p):
    b = open(p, 'rb').read(); b = b[b.index(b'ncols'):]; h = {}
    pos = 0
    while True:
        e = b.index(b'\n', pos); t = b[pos:e].split()
        if not t[0][:1].isalpha(): break
        h[t[0].decode().lower()] = float(t[1]); pos = e+1
    end = b.find(b'\n--', pos); b = b[pos:end if end > 0 else None]
    n, m = int(h['ncols']), int(h['nrows'])
    a = np.array(b.split(), np.float32)[:n*m].reshape(m, n)
    return a, h['xllcorner'], h['yllcorner'], h.get('cellsize', h.get('dx')), h.get('cellsize', h.get('dy'))
def sample(a, x0, y0, dx, dy, lon, lat, order=1):
    m = a.shape[0]
    return map_coordinates(a, [(m-0.5)-(lat-y0)/dy, (lon-x0)/dx-0.5], order=order, mode='nearest')
nx, nz = (X1-X0)//2+1, (Z1-Z0)//2+1
xs, zs = X0+2*np.arange(nx), Z0+2*np.arange(nz)
H = np.zeros((nz, nx), np.float32)
for i in range(4):
    for j in range(4):
        a, x0, y0, dx, dy = asc(f'{raw}/dtm_{i}_{j}.asc')
        a = gaussian_filter(a, 0.7)
        ia = slice(i*(nx-1)//4, (i+1)*(nx-1)//4+1); jb = slice(j*(nz-1)//4, (j+1)*(nz-1)//4+1)
        X, Z = np.meshgrid(xs[ia], zs[jb]); lo, la = lonlat(X, Z)
        H[jb, ia] = sample(a, x0, y0, dx, dy, lo, la)
a, x0, y0, dx, dy = asc(f'{raw}/dtm_far.asc'); a[a < -50] = 0
fx = FX0+240*np.arange((FX1-FX0)//240+1); fz = FZ0+240*np.arange((FZ1-FZ0)//240+1)
lo, la = lonlat(*np.meshgrid(fx, fz)); F = sample(a, x0, y0, dx, dy, lo, la)
X, Z = np.meshgrid(xs, zs); E, Y = utm31(*lonlat(X, Z)); R = {}
for k in 'ev':
    q = np.zeros_like(H)
    for i in range(2):
        for j in range(2):
            t = tifffile.TiffFile(f'{raw}/{k}_{i}_{j}.tif'); g = t.pages[0].tags; b = t.asarray().astype(np.float32); b[(b < 0) | (b > 45)] = 0
            sx, sy = g['ModelPixelScaleTag'].value[:2]; e0, n0 = g['ModelTiepointTag'].value[3:5]
            c, r = (E-e0)/sx-0.5, (n0-Y)/sy-0.5; ok = (c >= -.5) & (r >= -.5) & (c < b.shape[1]-.5) & (r < b.shape[0]-.5)
            q[ok] = map_coordinates(b, [r[ok], c[ok]], order=1, mode='nearest')
    R[k] = q
np.savez(out, H=H, F=F, veg=R['v'], bld=R['e'])
print(H.shape, H.min(), H.max(), F.shape, F.min(), F.max(), R['v'].max(), (R['v'] > 4).mean(), R['e'].max())
