// Hoja con la foto que saldría en varios sitios y rumbos (solo desarrollo): prueba([[x, z, rumbo], …]) en coordenadas locales
export async function prueba(l, cols = 4) {
  document.getElementById('full')?.remove(); const d = window.dbg, { G, W } = d, S = document.createElement('canvas'), x = S.getContext('2d'), w = 1600 / cols, h = (w * 340) / 480, filas = Math.ceil(l.length / cols); S.id = 'full'; S.width = 1600; S.height = filas * h; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100%;height:100%;object-fit:contain;background:#000'
  G.fotos = []; let i = 0; for (const [a, b, r] of l) {
    const X = a - 2208, Z = b - 2336, g = { n: [0, 1, 0] }; W.ground(X, Z, g, 0, W.terrain.floor(X, Z, 5, W.terrain.height(X, Z) + 1) + 0.6); G.c.reset(X, g.h, Z, r, g.n); d.run(0.3); const n = G.fotos.length; d.retrata(`${a},${b},${r}`); const e = G.fotos[n].querySelector('canvas'); x.drawImage(e, (i % cols) * w, Math.floor(i / cols) * h, w - 3, h - 3); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.strokeText(`${a},${b},${r}`, (i % cols) * w + 8, Math.floor(i / cols) * h + 24); x.fillText(`${a},${b},${r}`, (i % cols) * w + 8, Math.floor(i / cols) * h + 24); i++; await new Promise((q) => setTimeout(q))
  } document.body.append(S)
}
