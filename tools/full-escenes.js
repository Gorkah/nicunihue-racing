// Hoja con un fotograma por frase de las escenas de los capítulos (solo desarrollo): full([11, 12]) en la página abierta
export async function full(l, { parada } = {}) {
  document.getElementById('full')?.remove(); const d = window.dbg, cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0]
  const S = document.createElement('canvas'), x = S.getContext('2d'), txt = []; S.id = 'full'; S.width = 1500; S.height = 1540; S.style.cssText = 'position:fixed;inset:0;z-index:99999;width:100%;height:100%;object-fit:contain;background:#000'; x.fillRect(0, 0, 1500, 1540); let n = 0
  const cierra = () => document.querySelectorAll('dialog[open]').forEach((e) => e.close())
  const foto = (t) => { const i = n % 3, j = Math.floor(n / 3); if (j > 2) return; x.drawImage(cv, 0, 0, cv.width, cv.height, i * 500, j * 513, 495, Math.min(490, (500 * cv.height) / cv.width)); x.fillStyle = '#fff'; x.font = 'bold 17px sans-serif'; x.fillText(t.slice(0, 58), i * 500 + 6, j * 513 + 508); x.fillStyle = '#000'; n++; txt.push(t) }
  for (const i of l) {
    cierra(); if (d.state !== 'menu') d.toMenu(); if (d.opt.modo !== 'historia') document.querySelector('[data-modo=historia]').click(); d.menu.capitulo(i); await new Promise((r) => setTimeout(r, 900)); await d.start(!parada); let last = ''
    if (parada) { await parada(i, d, foto); continue }
    for (let k = 0; k < 200 && d.state !== 'race' && d.G.cine; k++) { cierra(); d.run(0.4); const e = document.getElementById('cineT').textContent; if (e && e !== last) { d.run(0.8); last = e; foto(i + 1 + ' ' + e) } if (k % 4 === 0) await new Promise((r) => setTimeout(r)) }
  }
  cierra(); document.body.append(S); return txt
}
