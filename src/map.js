// Small map: the reef seen from above, with the way ahead pointing up.
import { cave, current, floor, mounds, SHIP, tour } from './world.js'

const W = 132, H = 236, S = 1
const at = (x, z) => [W / 2 - x * S, H - 20 - (z + 18) * S]

export function createMap(canvas, places) {
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.width = W * dpr
  canvas.height = H * dpr
  const c = canvas.getContext('2d')
  const base = document.createElement('canvas')
  base.width = canvas.width
  base.height = canvas.height
  const b = base.getContext('2d')
  const blob = (g, x, z, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(...at(x, z), r, 0, 7); g.fill() }
  const line = (g, points, color, width, dash = []) => {
    g.strokeStyle = color
    g.lineWidth = width
    g.lineCap = 'round'
    g.setLineDash(dash)
    g.beginPath()
    points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z)))
    g.stroke()
  }
  b.scale(dpr, dpr)
  b.beginPath()
  b.ellipse(...at(0, 75), 60, 112, 0, 0, 7)
  b.clip()
  for (let y = 0; y < H; y += 4) {
    const deep = Math.min(1, Math.max(0, (-floor(0, H - 20 - y - 18) - 8) / 26))
    b.fillStyle = `rgb(${[63 - 45 * deep, 184 - 110 * deep, 166 - 62 * deep].map(Math.round)})`
    b.fillRect(0, y, W, 4)
  }
  for (const m of mounds) blob(b, m.x, m.z, m.r * 0.95, '#3F8F62')
  line(b, [cave.mouth, cave.end], '#0B2A45', 12)
  line(b, current.getPoints(20), 'rgba(228,244,234,.45)', 5)
  line(b, tour.line, '#E4F4EA', 1.5, [1, 4])
  b.save()
  b.translate(...at(SHIP.x, SHIP.z + 3))
  b.rotate(0.24)
  b.fillStyle = '#5A3428'
  b.beginPath()
  b.ellipse(0, 0, 6, 13, 0, 0, 7)
  b.fill()
  b.restore()
  b.font = "400 13px 'Bagel Fat One'"
  b.textAlign = 'center'
  b.fillStyle = '#E4F4EA'
  b.fillText('OKUYAMA', ...at(0, 163))
  return (swim, seen) => {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.drawImage(base, 0, 0)
    c.scale(dpr, dpr)
    for (const p of places) {
      if (!p.onMap) continue
      blob(c, p.pos.x, p.pos.z, 4.2, '#0B2A45')
      blob(c, p.pos.x, p.pos.z, 2.8, seen.has(p.id) ? '#8CC67E' : '#FFFFFF')
    }
    c.save()
    c.translate(...at(swim.pos.x, swim.pos.z))
    c.rotate(-swim.yaw)
    c.fillStyle = '#FFC21A'
    c.strokeStyle = '#0B2A45'
    c.lineWidth = 1.5
    c.setLineDash([])
    c.beginPath()
    c.moveTo(0, -8)
    c.lineTo(5.5, 6)
    c.lineTo(0, 3)
    c.lineTo(-5.5, 6)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
  }
}
