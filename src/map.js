// The painted chart: a porthole that follows the fish, and the whole reef on a sheet with a numbered key.
import { cave, current, EDGE, floor, mounds, NAME_Z, outer, SHIP, tour, WIDE } from './world.js'

const K = 3.4 // pixels per unit on the painting
const W = Math.ceil(EDGE.rx * 2 + 8), H = Math.ceil(EDGE.rz * 2 + 8), FAR = EDGE.z + EDGE.rz + 4
// The way ahead points up, and up means the fish's left is the map's left.
const at = (x, z, k) => [(W / 2 - x) * k, (FAR - z) * k]
const DEPTHS = [[-8.5, 158, 216, 196], [-12, 96, 188, 176], [-17, 47, 146, 152], [-24, 26, 104, 128], [-99, 17, 72, 102]]
const DEEP = `rgb(${DEPTHS[4].slice(1)})`
const HUES = { project: '#D9503A', about: '#136478', skills: '#136478', contact: '#7A4A30' }

function paint() {
  const flat = Object.assign(document.createElement('canvas'), { width: W, height: H }), f = flat.getContext('2d')
  const image = f.createImageData(W, H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = W / 2 - i, z = FAR - j, y = floor(x, z)
    const [, r, g, b] = DEPTHS.find(([d]) => y > d + Math.sin(x * 0.4) * 0.5 + Math.cos(z * 0.5) * 0.5) ?? DEPTHS[4]
    image.data.set([r, g, b, 255], (j * W + i) * 4)
  }
  f.putImageData(image, 0, 0)
  const sheet = Object.assign(document.createElement('canvas'), { width: W * K, height: H * K }), c = sheet.getContext('2d')
  c.imageSmoothingQuality = 'high'
  c.drawImage(flat, 0, 0, sheet.width, sheet.height)
  const blob = (x, z, r, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(...at(x, z, K), r * K, r * K * 0.86, 0.3, 0, 7); c.fill() }
  // The rocky rim that closes the bay, and the deep behind it.
  const [mx, mz] = at(0, EDGE.z, K)
  for (const [grow, color] of [[0.95, '#3F8F62'], [1, DEEP]]) {
    c.fillStyle = color
    c.beginPath()
    c.rect(0, 0, sheet.width, sheet.height)
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2, k = grow + 0.018 * Math.sin(a * 9) + 0.012 * Math.sin(a * 23 + 2)
      c[i ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * EDGE.rx * k * K, mz + Math.sin(a) * EDGE.rz * k * K)
    }
    c.fill('evenodd')
  }
  // Lit from the upper left, with coral on the shaded side, like the rocks of the reef.
  for (const m of [...mounds, ...outer]) {
    blob(m.x, m.z, m.r * 0.98, '#3F8F62')
    blob(m.x + m.r * 0.2, m.z + m.r * 0.22, m.r * 0.55, '#8CC67E')
    for (let i = 0; i < 5; i++) blob(m.x + Math.sin(i * 2.4 + m.x) * m.r * 0.62, m.z + Math.cos(i * 2.4 + m.x) * m.r * 0.62, m.r * 0.13, ['#F2603F', '#F59BB0', '#FFC3A1'][i % 3])
  }
  const line = (points, color, width, dash = []) => {
    Object.assign(c, { strokeStyle: color, lineWidth: width * K, lineCap: 'round', lineJoin: 'round' })
    c.setLineDash(dash.map((d) => d * K))
    c.beginPath()
    points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z, K)))
    c.stroke()
    c.setLineDash([])
  }
  const stream = current.getPoints(40)
  line(stream, 'rgb(228 244 234 / .3)', 7)
  line(stream, 'rgb(255 255 255 / .75)', 0.8, [5, 5])
  line([cave.mouth, cave.end], '#1F3F5C', 17)
  line([cave.mouth, cave.end], '#0B2A45', 9)
  line(tour.line, '#FFFFFF', 1, [0.1, 3])
  c.save()
  c.translate(...at(SHIP.x, SHIP.z + 3, K))
  c.rotate(0.24)
  c.scale(K, K)
  const hull = new Path2D('M0-16C6-10 7-2 6 12L3 9 0 13-3 9-6 12C-7-2-6-10 0-16Z')
  Object.assign(c, { fillStyle: '#80573F', strokeStyle: '#3B2733', lineWidth: 1.6 })
  c.fill(hull)
  c.stroke(hull)
  c.lineWidth = 0.9
  c.stroke(new Path2D('M-6-3H6M-6 4H6M0-13V9'))
  c.restore()
  Object.assign(c, { font: `400 ${11 * K}px 'Bagel Fat One'`, textAlign: 'center', textBaseline: 'middle', fillStyle: '#E4F4EA' })
  c.fillText('OKUYAMA', ...at(0, NAME_Z + 9, K))
  return sheet
}

function disc(c, x, y, r, color, text = '') {
  Object.assign(c, { fillStyle: color, strokeStyle: '#FFFFFF', lineWidth: r * 0.26 })
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
  c.stroke()
  if (!text) return
  Object.assign(c, { font: `700 ${r * 1.25}px 'Atkinson Hyperlegible'`, textAlign: 'center', textBaseline: 'middle', fillStyle: '#FFFFFF' })
  c.fillText(text, x, y + r * 0.06)
}
function arrow(c, x, y, size, yaw) {
  c.save()
  c.translate(x, y)
  c.rotate(-yaw)
  c.scale(size, size)
  Object.assign(c, { fillStyle: '#FFC21A', strokeStyle: '#0B2A45', lineWidth: 0.24, lineJoin: 'round' })
  const shape = new Path2D('M0-1.1L.8.9 0 .45-.8.9Z')
  c.stroke(shape)
  c.fill(shape)
  c.restore()
}
const DONE = '#2F7A4F'
const hue = (p, seen) => (seen.has(p.id) ? DONE : HUES[p.kind])

export function createMap(canvas, all) {
  const places = all.filter((p) => p.onMap), sheet = paint(), c = canvas.getContext('2d')
  // Room for a radius of 46 units around the fish.
  const VIEW = 46 * WIDE
  const small = (swim, seen) => {
    const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))
    if (!size) return
    if (canvas.width !== size) canvas.width = canvas.height = size
    const k = size / (VIEW * 2), [x, y] = at(swim.pos.x, swim.pos.z, k), half = size / 2
    c.fillStyle = DEEP
    c.fillRect(0, 0, size, size)
    c.drawImage(sheet, half - x, half - y, W * k, H * k)
    const r = size * 0.043
    for (const p of places) {
      let [px, py] = at(p.pos.x, p.pos.z, k).map((v, i) => v - (i ? y : x))
      const far = Math.hypot(px, py), rim = half - r * 1.6
      // Out of view: a smaller dot on the rim says which way.
      if (far > rim) { if (seen.has(p.id)) continue; px *= rim / far; py *= rim / far }
      disc(c, half + px, half + py, far > rim ? r * 0.6 : r, hue(p, seen))
    }
    arrow(c, half, half, size * 0.075, swim.yaw)
  }
  // The whole reef for the panel; the numbers match the list beside it.
  small.whole = (swim, seen) => {
    const k = 4.4, big = Object.assign(document.createElement('canvas'), { width: W * k, height: H * k }), b = big.getContext('2d')
    b.drawImage(sheet, 0, 0, big.width, big.height)
    const r = 5.2 * k, dots = places.map((p) => at(p.pos.x, p.pos.z, k))
    // Cabins and chests sit close together, so their marks step aside.
    for (let n = 0; n < 60; n++) dots.forEach((p, i) => dots.slice(i + 1).forEach((q) => {
      const dx = q[0] - p[0] || 0.1, dy = q[1] - p[1], d = Math.hypot(dx, dy), push = (r * 2.3 - d) / 2 / d
      if (push > 0) { p[0] -= dx * push; p[1] -= dy * push; q[0] += dx * push; q[1] += dy * push }
    }))
    dots.forEach(([x, y], i) => disc(b, x, y, r, hue(places[i], seen), String(i + 1)))
    // Whoever is out over the deep stays on the edge of the sheet.
    const [x, y] = at(swim.pos.x, swim.pos.z, k), rim = 8 * k
    arrow(b, Math.min(Math.max(x, rim), big.width - rim), Math.min(Math.max(y, rim), big.height - rim), rim, swim.yaw)
    return { big, list: places.map((p, i) => ({ id: p.id, n: i + 1, at: dots[i], color: hue(p, seen), seen: seen.has(p.id) })) }
  }
  return small
}
