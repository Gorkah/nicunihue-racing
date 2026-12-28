"""Marco local compartido: x=este, z=sur, metros, origen 41.42N 2.14E (WGS84)."""
import numpy as np
LAT0, LON0 = 41.42, 2.14
f = np.radians(LAT0)
MLAT = 111132.95 - 559.85*np.cos(2*f) + 1.175*np.cos(4*f)
MLON = 111412.88*np.cos(f) - 93.5*np.cos(3*f)
X0, X1, Z0, Z1 = -4864, 448, -5376, 704      # corredor (multiplos de 64)
FX0, FX1, FZ0, FZ1 = -16384, 14336, -16384, 14336   # horizonte
def lonlat(x, z): return LON0 + np.asarray(x)/MLON, LAT0 - np.asarray(z)/MLAT
def local(lon, lat): return (np.asarray(lon)-LON0)*MLON, (LAT0-np.asarray(lat))*MLAT
def utm31(lon, lat):
    a, e2, k0 = 6378137.0, 0.00669438002290, 0.9996
    p = np.radians(lat); l = np.radians(np.asarray(lon)-3.0); ep = e2/(1-e2)
    N = a/np.sqrt(1-e2*np.sin(p)**2); T = np.tan(p)**2; C = ep*np.cos(p)**2; A = l*np.cos(p)
    M = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)
        +(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-(35*e2**3/3072)*np.sin(6*p))
    E = k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T**2+72*C-58*ep)*A**5/120)+500000
    Y = k0*(M+N*np.tan(p)*(A**2/2+(5-T+9*C+4*C**2)*A**4/24+(61-58*T+T**2+600*C-330*ep)*A**6/720))
    return E, Y
