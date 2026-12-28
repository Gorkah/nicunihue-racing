import * as T from '../../lib/three.module.js'

// Una sola textura para las tres ondas. El sprite siempre mira a la cámara.
export function odor(root) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.lineCap = 'round'
  for (const x of [62, 128, 194]) {
    const y = x === 128 ? 210 : 232
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + 54, y - 66, x - 55, y - 106, x, y - 178)
    ctx.strokeStyle = '#294218'
    ctx.lineWidth = 24
    ctx.stroke()
    ctx.strokeStyle = '#bcf553'
    ctx.lineWidth = 14
    ctx.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mist = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, toneMapped: false }))
  root.add(mist)
  return (menu, visible, speed) => {
    mist.visible = visible
    if (!visible) return
    const t = (performance.now() / 2100) % 1
    const wind = Math.min(1, speed / 25)
    mist.material.opacity = 0.94 * Math.min(1, t * 7, (1 - t) * 4)
    mist.material.rotation = Math.sin(t * Math.PI * 2) * 0.12
    mist.scale.setScalar((menu ? 0.59 : 0.42) + t * 0.12)
    mist.position.set(menu ? 0 : 0.62, (menu ? 1.53 : 0.83) + t * 0.46, menu ? 1.68 : 2.53 + wind * t * 0.55)
  }
}
