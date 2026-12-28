"""Grito «¡Pólvora!» del Demonio de Tasmania a partir de una nota de voz.

python tools/grito.py nota.opus assets/audio/polvora.mp3 1.535 2.63
Recorta, quita el ruido de fondo, reconstruye los agudos que se come el teléfono (corta en 3,4 kHz), da cuerpo, comprime y añade una sala corta.
"""
import subprocess, sys
import numpy as np
from scipy import signal as sg

SR = 48000
src, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
x = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
band = lambda v, lo, hi, n=4: sg.sosfiltfilt(sg.butter(n, [lo, hi], 'band', fs=SR, output='sos'), v)
low = lambda v, f, n=4: sg.sosfiltfilt(sg.butter(n, f, 'low', fs=SR, output='sos'), v)
high = lambda v, f, n=4: sg.sosfiltfilt(sg.butter(n, f, 'high', fs=SR, output='sos'), v)
rms = lambda v: np.sqrt(np.mean(v ** 2)) + 1e-9

# ruido: el perfil sale del silencio de justo antes del grito
N, H = 2048, 512
_, _, Z = sg.stft(x, SR, nperseg=N, noverlap=N - H)
a, b = int((t0 - 0.55) * SR / H), int((t0 - 0.08) * SR / H)
ruido = np.sqrt((np.abs(Z[:, a:b]) ** 2).mean(1, keepdims=True))
g = np.clip(1 - 1.8 * ruido / (np.abs(Z) + 1e-9), 0.06, 1)
g = sg.convolve2d(g, np.ones((3, 3)) / 9, mode='same', boundary='symm')
x = sg.istft(Z * g, SR, nperseg=N, noverlap=N - H)[1]
x = low(x[int(t0 * SR):int(t1 * SR)], 3500, 6)
n = len(x)

# agudos nuevos: armónicos de la propia voz, con su misma envolvente
base = band(x, 1500, 3400)
env = low(np.abs(sg.hilbert(base)), 60, 2).clip(1e-5)
arm = np.abs(base / env) * env + 0.5 * np.tanh(3 * base / env) * env
aire = np.random.default_rng(3).normal(size=n) * env
br = band(arm, 3300, 6500) + 0.25 * band(aire, 3300, 6500)
al = band(arm, 6500, 11000) + 0.4 * band(aire, 6500, 11000)
ref = rms(band(x, 2300, 3300))
y = x + br * 0.62 * ref / rms(br) + al * 0.26 * ref / rms(al)

# tono: fuera retumbe, cuerpo en 200 Hz, menos caja en 500 y presencia en 2,8 kHz
y = high(y, 85, 2)
y += 0.35 * band(y, 140, 320, 2) - 0.18 * band(y, 430, 700, 2) + 0.4 * band(y, 2200, 4200, 2)

# compresión: iguala el final con el principio, y saturación suave
e = low(np.abs(y), 18, 2).clip(1e-4); e /= e.max()
y *= np.maximum(e, 0.05) ** -0.45
y = np.tanh(1.7 * y / np.percentile(np.abs(y), 99))

# entradas y salidas sin chasquidos
f = int(0.004 * SR); y[:f] *= np.linspace(0, 1, f); q = int(0.09 * SR); y[-q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2

# sala corta en estéreo, con la voz centrada
R = np.random.default_rng(5); m = int(0.55 * SR); t = np.arange(m) / SR
L = [np.pad(y, (0, m)) + 0.16 * (lambda w: w / rms(w) * rms(y))(np.pad(sg.fftconvolve(y, band(R.normal(size=m), 250, 5200, 2) * np.exp(-t * 11) * (t > 0.012)), (0, 1))[:n + m]) for _ in range(2)]
o = np.stack(L, 1); z = int(0.12 * SR); o[-z:] *= np.linspace(1, 0, z)[:, None]; o *= 0.94 / np.abs(o).max()
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-ar', '44100', '-b:a', '160k', out], input=o.astype('<f4').tobytes(), check=True)
print(f'{out}: {len(o) / SR:.2f} s, voz {n / SR:.2f} s, rms voz {20 * np.log10(rms(o[:n])):.1f} dB')
