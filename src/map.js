// The painted chart: a porthole that follows the fish, and the whole reef on a sheet with a numbered key.
import { arches, BONES, caveRing, chimneys, current, EDGE, edge, floor, gems, mounds, NAME_Z, outer, random, SHIP, TEMPLE, tour, VOLCANO, WIDE } from './world.js'

const K = 4.4 // pixels per unit on the painting
const W = Math.ceil(EDGE.rx * 2 + 8), H = Math.ceil(EDGE.rz * 2 + 8), FAR = EDGE.z + EDGE.rz + 4
// The way ahead points up, and up means the fish's left is the map's left.
const at = (x, z, k) => [(W / 2 - x) * k, (FAR - z) * k]
// The water is cut out of paper, sheet under sheet: how deep each one reaches, and its colour.
const SHEETS = [[-6.8, 238, 233, 203], [-8.8, 200, 228, 199], [-11.2, 150, 211, 190], [-15, 98, 185, 176], [-20, 57, 151, 156], [-26, 35, 119, 134], [-31, 25, 92, 117], [-999, 18, 71, 101]]
const HUES = { project: '#D9503A', about: '#136478', skills: '#136478', contact: '#7A4A30' }
const INK = 'rgb(11 42 69 / .3)', BONE = '#F1EAD6'

// Small drawings, about one unit high and standing on 0, 0. Each step is a path and the width of its line; without one it is filled.
const CORALS = [
  [['M0 0V-1M0-.2-.5-.75M-.3-.5-.72-.5M0-.35.46-.88M.2-.6.66-.56', 0.27], ['M0-1v.01M-.5-.75v.01M-.72-.5v.01M.46-.88v.01M.66-.56v.01', 0.17]],
  [['M0 0C-.1-.35-.95-.3-.9-.8-.85-1.2-.3-1.05 0-1.2.35-1.05.85-1.15.9-.75.95-.3.1-.35 0 0Z'], ['M0-.2-.58-.8M0-.2-.2-.98M0-.2.24-.96M0-.2.6-.74', 0.08]],
  [['M-.42 0V-.6M0 0V-1M.44 0V-.74', 0.38], ['M-.42-.63v.01M0-1.03v.01M.44-.77v.01', 0.2]],
  [['M-.85 0C-.95-.95.95-.95.85 0Z'], ['M-.55-.18C-.45-.6-.1-.2.02-.48S.42-.3.55-.2', 0.1]],
  [['M-.12 0-.08-.5H.08L.12 0ZM-1-.56C-.6-.28.6-.28 1-.56.6-.8-.6-.8-1-.56Z'], ['M-.66-.58C-.4-.68.4-.68.66-.58', 0.09]],
]
const TONES = [['#D9503A', '#FFC9AE'], ['#EE8FA6', '#FFE6E8'], ['#EF9A66', '#FFE6C9'], ['#1D8C88', '#A9E6D2'], ['#A99BD0', '#E9E4F8'], ['#A23A52', '#F3ABB2'], ['#7FB352', '#E3F1B4']]
const WEED = [['M-.32 0C-.55-.45-.15-.7-.42-1.15M0 0C.2-.55-.18-.85.05-1.5M.32 0C.15-.45.5-.62.36-1.05', 0.15]]
const RIPPLE = [['M-1 0C-.6-.28-.4.28 0 0S.6-.28 1 0M-.55.34C-.3.14-.1.5.2.3S.6.2.8.34', 0.1]]
const DOT = [['M0 0v.01', 1]], CRYSTAL = [['M0-1 .5-.3.32.6H-.32L-.5-.3Z'], ['M0-.8-.2-.2-.12.4', 0.16]]
const HULL = [['M0-1.6C.6-1 .7-.2.6 1.2L.3.9 0 1.3-.3.9-.6 1.2C-.7-.2-.6-1 0-1.6Z']]
const DECK = [['M0-1.42C.5-.9.58-.2.5 1L.3.76 0 1.12-.3.76-.5 1C-.58-.2-.5-.9 0-1.42Z']]
const PLANKS = [['M-.52-.55H.52M-.6-.1H.6M-.61.35H.61M-.58.75H.58M-.28-1.02V.86M.28-1.02V.86', 0.05]]
const RIG = [['M.05-1.2-.08 1M-.62-.3.6-.52', 0.13]]
const SAIL = [['M-.6-.28C-.2-.46.2-.56.58-.5.5-.2.62.02.5.3.32.1.18.24.02.12-.16.3-.3.14-.5.32-.44.1-.62-.06-.6-.28Z']]
const ARCH = [['M-.86.36C-.98-1 .98-1 .86.36', 0.6], ['M-.98.1C-1-1.14.62-1.2.88-.5', 0.2]]
const RUIN = [['M-1-.52 0-1.02 1-.52ZM-.94-.44H.94V-.3H-.94ZM-.86-.24H-.6V.42H-.86ZM-.38-.24H-.12V.42H-.38ZM.12-.24H.38V.42H.12ZM.6-.24H.86V.1L.6.24ZM-1 .48H1V.66H-1Z']]
const VENT = [['M-.62.4-.36-.5H-.08L.12.4ZM.1.4.24-.12H.46L.62.4Z'], ['M-.3-.5H-.14M.3-.12H.4', 0.12]]
const SMOKE = [['M-.22-.62C-.5-.95.1-1.15-.16-1.6M.35-.24C.1-.6.62-.8.4-1.2', 0.14]]
const PEAK = [['M-1.05.5C-.62.3-.42-.12-.3-.6L-.12-.48.08-.62.3-.54C.42-.1.62.3 1.05.5Z'], ['M-.3-.6-.12-.48.08-.62.3-.54M-.1-.46C-.02-.24-.22-.1-.16.16M.14-.54C.12-.2.36-.02.32.34', 0.13], ['M0-.72C-.3-1 .26-1.22-.02-1.72', 0.2]]
const RIBS = [['M-1.1.12C-.4-.16.4-.16 1 .02M-.62 0C-.8.3-.66.5-.54.56M-.32-.06C-.48.35-.34.6-.22.68M0-.08C-.12.36 0 .64.12.7M.32-.06C.22.3.32.52.44.58', 0.1], ['M.95-.12C1.3-.2 1.75-.05 1.95.12 1.6.24 1.15.26.95.14Z']]
const ROSE = [['M-.7 0A.7.7 0 0 1 .7 0A.7.7 0 0 1-.7 0', 0.05], ['M.5-.5 .2 0 .5.5 0 .2-.5.5-.2 0-.5-.5 0-.2Z'], ['M0-1 .17-.17 1 0 .17.17 0 1-.17.17-1 0-.17-.17Z'], ['M0-1 .17-.17 0 0ZM1 0 .17.17 0 0ZM0 1-.17.17 0 0ZM-1 0-.17-.17 0 0Z']]
// Who lives past the rim. Old charts drew them there too.
const LURKER = [
  ['M.12-.76C.3-1.32.98-1.36 1.3-.94', 0.06], ['M.98-.34C.8-.72.35-.88-.1-.78-.5-.7-.8-.44-1.02-.12L-1.5-.5C-1.38-.16-1.38.16-1.5.5L-1.02.12C-.78.55-.3.86.25.82.72.78 1.1.62 1.2.3L.28.16Z'],
  ['M.98-.34 1.2.3.28.16Z'], ['M.97-.33.95.02.83-.22.76.1.66-.1.57.14.46.02ZM1.17.3 1.14 0 1 .27.92.04.83.25.74.12.64.22Z'],
  ['M.42-.46v.01', 0.17], ['M1.31-.86v.01', 0.24], ['M-.76.04v.01M-.48.14v.01M-.18.2v.01M.12.24v.01', 0.07],
]
const TRIDENT = [['M0 1.3V-.7M-.42-.86V-.4C-.42-.02.42-.02.42-.4V-.86M-.16.5H.16', 0.13], ['M0-1.25.17-.8H-.17ZM-.42-1.2-.27-.82H-.57ZM.42-1.2.57-.82H.27Z']]
const paths = new Map(), path = (d) => paths.get(d) ?? paths.set(d, new Path2D(d)).get(d)

// Paints a few thousandths of a second at a time: the sea is moving on the screen meanwhile, and its frames cannot wait.
async function paint() {
  let since = performance.now()
  const rest = async () => { if (performance.now() - since > 4) { await new Promise(requestAnimationFrame); since = performance.now() } }
  const w = Math.round(W * K), h = Math.round(H * K), rand = random(7), range = (a, b) => a + rand() * (b - a)
  const sheet = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = sheet.getContext('2d')
  Object.assign(c, { lineCap: 'round', lineJoin: 'round' })

  const G = W + 2, deep = new Float32Array(G * (H + 2)), level = new Uint8Array(w * h)
  for (let j = 0; j < H + 2; j++, await rest()) for (let i = 0; i < G; i++) {
    const x = W / 2 - i, z = FAR - j
    deep[j * G + i] = floor(x, z) - Math.sin(x * 0.4) * 0.4 - Math.cos(z * 0.5) * 0.4
  }
  // The grain of the paper, in the direction of the brush, and the web of light over the shallows. One tile of each.
  const T = 256, grain = new Float32Array(T * T), web = new Float32Array(T * T), turn = (Math.PI * 2) / T
  for (let j = 0; j < T; j++, await rest()) for (let i = 0, wet = 0; i < T; i++) {
    wet = wet * 0.72 + (rand() - 0.5) * 0.045
    grain[j * T + i] = wet + (rand() - 0.5) * 0.02
    const u = i * turn, v = j * turn, a = 5 * u + 1.7 * Math.sin(3 * v + 1) + Math.sin(2 * u + 4 * v), b = 6 * v + 1.6 * Math.sin(3 * u) + Math.sin(5 * v - 3 * u)
    web[j * T + i] = Math.max(0, 1 - Math.abs(Math.sin(a) + Math.sin(b)) * 5)
  }
  // It goes to the canvas in strips: row by row would be a thousand trips.
  const STRIP = 14, image = c.createImageData(w, STRIP), px = image.data
  for (let j = 0; j < h; j++, await rest()) {
    const v = j / K, r = Math.floor(v), f = v - r
    for (let i = 0, to = (j % STRIP) * w * 4; i < w; i++) {
      const u = i / K, q = Math.floor(u), g = u - q, o = r * G + q
      const y = (deep[o] * (1 - g) + deep[o + 1] * g) * (1 - f) + (deep[o + G] * (1 - g) + deep[o + G + 1] * g) * f
      let k = 0
      while (y < SHEETS[k][0]) k++
      const p = j * w + i, tile = (j % T) * T + (i % T), [, red, green, blue] = SHEETS[k]
      level[p] = k
      // A sheet throws its shadow on the one below, down and to the right, and its edge toward the light shines.
      let light = level[p - 3 - 4 * w] < k ? 0.8 : level[p - 6 - 8 * w] < k ? 0.9 : level[p - 2 - 2 * w] > k ? 1.09 : 1
      light += grain[tile] + (k < 4 ? web[tile] * (0.13 - 0.03 * k) : 0)
      px[to++] = red * light; px[to++] = green * light; px[to++] = blue * light; px[to++] = 255
    }
    if (j % STRIP === STRIP - 1 || j === h - 1) c.putImageData(image, 0, j - (j % STRIP))
  }

  // Draws at a place of the painting, `size` units big.
  const put = (steps, u, v, size, colors, angle = 0) => {
    c.save()
    c.translate(u, v)
    c.rotate(angle)
    c.scale(size * K, size * K)
    steps.forEach(([d, wide], i) => {
      c.fillStyle = c.strokeStyle = [colors].flat()[i] ?? [colors].flat()[0]
      c.lineWidth = wide ?? 0
      c[wide ? 'stroke' : 'fill'](path(d))
    })
    c.restore()
  }
  const place = (steps, x, z, size, colors, angle) => put(steps, ...at(x, z, K), size, colors, angle)
  // The same, with its shadow on the ground.
  const stand = (steps, x, z, size, colors, angle = 0) => { place(steps, x - size * 0.1, z - size * 0.12, size, INK, angle); place(steps, x, z, size, colors, angle) }
  const coral = (u, v, size, kinds = CORALS.length) => put(CORALS[Math.floor(rand() * kinds)], u, v, size, TONES[Math.floor(rand() * TONES.length)], range(-0.15, 0.15))
  const line = (points, color, width, dash = [], shift = 0) => {
    Object.assign(c, { strokeStyle: color, lineWidth: width * K, lineDashOffset: shift * K })
    c.setLineDash(dash.map((d) => d * K))
    c.beginPath()
    points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z, K)))
    c.stroke()
    c.setLineDash([])
  }

  // Ripples on the sand, waves over the deep, and weeds in between.
  for (let i = 0; i < 420; i++, await rest()) {
    const x = range(-EDGE.rx, EDGE.rx), z = EDGE.z + range(-EDGE.rz, EDGE.rz), [u, v] = at(x, z, K), k = level[Math.round(v) * w + Math.round(u)]
    if (edge(x, z) > 0.88) continue
    if (i % 4 === 0 && k < 5) put(WEED, u, v, range(1.6, 2.6), k < 3 ? '#4C9F68' : '#1F6F66', range(-0.2, 0.2))
    else put(RIPPLE, u, v, range(1.6, 3.4), k < 3 ? 'rgb(122 104 62 / .26)' : 'rgb(228 244 234 / .16)')
  }

  const stream = current.getPoints(60)
  line(stream, 'rgb(228 244 234 / .24)', 8)
  for (const [side, long, gap] of [[-2.7, 12, 7], [-1.3, 7, 9], [0.2, 16, 6], [1.6, 8, 8], [2.8, 11, 9]]) {
    line(stream.map((p, i) => {
      const a = stream[Math.max(0, i - 1)], b = stream[Math.min(60, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z)
      return { x: p.x + (b.z - a.z) / d * side, z: p.z - (b.x - a.x) / d * side }
    }), 'rgb(255 255 255 / .72)', 0.55, [long, gap], side * 9)
  }

  // Rocks of uneven outline: a shadow, the side, and steps that take the light. Those of one list melt into one another.
  const rocks = (list, ...steps) => {
    const n = 11, outlines = list.map(() => {
      const rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = range(0.84, 1.06); return [Math.cos(a) * r, Math.sin(a) * r * 0.9] })
      const outline = new Path2D(), half = (i) => [0, 1].map((k) => (rim[i % n][k] + rim[(i + 1) % n][k]) / 2)
      outline.moveTo(...half(n - 1))
      rim.forEach((p, i) => outline.quadraticCurveTo(...p, ...half(i)))
      return outline
    })
    for (const [dx, dy, size, color] of steps) list.forEach(({ x, z, r }, i) => {
      const [u, v] = at(x, z, K), R = r * K
      c.save()
      c.translate(u + dx * R, v + dy * R)
      c.scale(size * R, size * R)
      c.fillStyle = color
      c.fill(outlines[i])
      c.restore()
    })
  }
  // Their corals go from the farthest to the nearest.
  for (const m of [...mounds, ...outer].sort((a, b) => b.z - a.z)) {
    await rest()
    rocks([m], [0.17, 0.21, 1.03, INK], [0, 0, 1, '#2F6B57'], [-0.04, -0.09, 0.88, '#57986F'], [-0.1, -0.2, 0.58, '#94C687'])
    const [u, v] = at(m.x, m.z, K), R = m.r * K
    const spots = Array.from({ length: Math.round(3 + m.r * 0.8) }, () => { const a = rand() * 7, d = R * 0.8 * Math.sqrt(rand()); return [u + Math.cos(a) * d, v + Math.sin(a) * d * 0.85 + K] })
    for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) coral(x, y, range(2.2, 3.5))
  }
  for (const [x, z] of arches) stand(ARCH, x, z, 4, ['#4A4F6E', '#94C687'])

  // The cave: a ridge of rock, cut open to show its crystals.
  const along = (n, from, to, r) => Array.from({ length: n }, (_, i) => { const p = caveRing(from + ((to - from) * i) / (n - 1), range(-0.8, 0.8), 0); return { x: p.x, z: p.z, r: r * range(0.88, 1.12) } })
  rocks(along(6, 1, 26, 9.4), [0.2, 0.25, 1, INK], [0, 0, 1, '#33415F'], [-0.06, -0.11, 0.86, '#56628A'], [-0.16, -0.3, 0.55, '#7C88B0'])
  rocks(along(9, -3, 24, 4.6), [-0.06, -0.1, 1.12, '#24304C'], [0, 0, 1, '#0B1E36'])
  for (const [far, turn, tone, loose] of gems) {
    const p = caveRing(far, loose ? 0 : 3, turn)
    place(CRYSTAL, p.x, p.z, 2, [['#5FD9EE', '#F08FC4', '#8FB8FF', '#7DEBC0'][tone], '#FFFFFF'])
  }

  // The way the turtle goes.
  for (const p of tour.line.filter((_, i) => i % 4 === 0)) for (const [size, color] of [[1.6, INK], [1.1, '#FFFFFF']]) place(DOT, p.x, p.z, size, color)

  const ship = (steps, color, dx = 0, dz = 0) => place(steps, SHIP.x + dx, SHIP.z + 3 + dz, 14.5, color, 0.24)
  ship(HULL, INK, -2, -2.4)
  ship(HULL, '#6B4632')
  ship(DECK, '#A87850')
  ship(PLANKS, 'rgb(59 39 51 / .55)')
  ship(RIG, '#3B2733')
  ship(SAIL, INK, -0.8, -1)
  ship(SAIL, BONE)

  stand(RUIN, ...TEMPLE, 6.4, BONE)
  stand(RIBS, BONES[0], BONES[1], 6.4, BONE)
  stand(PEAK, VOLCANO.x, VOLCANO.z, 9, ['#4A3540', '#FF8A4C', 'rgb(228 244 234 / .55)'])
  // They come in fives.
  for (const { x, z } of chimneys.filter((_, i) => i % 5 === 0)) {
    stand(VENT, x, z, 4.6, ['#3A3145', '#FF8A4C'])
    place(SMOKE, x, z, 4.6, 'rgb(228 244 234 / .55)')
  }

  // The rim that closes the bay goes down in steps too, with a garden on the lowest.
  const rimAt = (a, k, shift = 0) => {
    const r = k + 0.016 * Math.sin(a * 9) + 0.01 * Math.sin(a * 23 + 2) + 0.005 * Math.sin(a * 47)
    return at(-Math.cos(a) * EDGE.rx * r - shift * 0.8, EDGE.z - Math.sin(a) * EDGE.rz * r - shift, K)
  }
  for (const [grow, color, shift] of [[0.955, INK, 2.6], [0.955, '#8CC27F', 0], [0.972, '#4E9A6B', 0], [0.99, '#2F7458', 0], [1.02, '#1F5648', 0]]) {
    c.fillStyle = color
    c.beginPath()
    c.rect(0, 0, w, h)
    for (let i = 0; i <= 260; i++) c[i ? 'lineTo' : 'moveTo'](...rimAt((i / 260) * Math.PI * 2, grow, shift))
    c.fill('evenodd')
  }
  for (let i = 0; i < 90; i++, await rest()) {
    const [u, v] = rimAt(i * 0.0698 + range(-0.02, 0.02), range(0.965, 0.99))
    // All but the flat ones.
    if (i % 3) coral(u, v, range(2, 3), 4)
    else put(WEED, u, v, range(2, 3), '#7DBB6E')
  }
  // What lies past it is lost in broken lines.
  for (let k = 1.05; k < 1.5; k += 0.045) for (let i = 0; i < 46; i++) {
    const a = rand() * 7, long = range(0.01, 0.05)
    c.strokeStyle = 'rgb(74 143 104 / .3)'
    c.lineWidth = 0.35 * K
    c.beginPath()
    for (let s = 0; s <= 4; s++) c[s ? 'lineTo' : 'moveTo'](...rimAt(a + long * s, k))
    c.stroke()
  }
  put(LURKER, 17.5 * K, 21 * K, 10, ['#3E8A68', '#3E8A68', '#143F35', '#C9E6D2', '#143F35', '#FFF6D8', '#C9E6D2'])
  put(TRIDENT, w - 15 * K, 25 * K, 10, '#4E9A74', 0.22)
  put(ROSE, 19 * K, h - 22 * K, 12, ['#4E9A74', '#4E9A74', '#E4F4EA', '#8CC27F'])

  await document.fonts.load("400 40px 'Bagel Fat One'").catch(() => {})
  Object.assign(c, { font: `400 ${11 * K}px 'Bagel Fat One'`, textAlign: 'center', textBaseline: 'middle' })
  const [nx, ny] = at(0, NAME_Z + 9, K)
  for (let i = 9; i >= 0; i--) { c.fillStyle = i > 6 ? INK : i ? '#C24A3A' : '#FFF3E2'; c.fillText('OKUYAMA', nx + i, ny + i * 1.3) }
  return sheet
}

function disc(c, x, y, r, color, text = '') {
  const round = (dx, dy, size, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x + r * dx, y + r * dy, r * size, 0, 7); c.fill() }
  round(0.2, 0.26, 1.13, INK)
  round(0, 0, 1.13, '#FFFFFF')
  round(0, 0, 0.87, color)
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
  const places = all.filter((p) => p.onMap), c = canvas.getContext('2d')
  let painting = null, sheet = null, near = null
  // Room for a radius of 46 units around the fish.
  const VIEW = 46 * WIDE
  const small = (swim, seen) => {
    // Begun with the first frame, not before it, so the site opens sooner.
    painting ??= paint().then((done) => { sheet = done })
    const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))
    if (!size || !sheet) return
    if (canvas.width !== size) canvas.width = canvas.height = size
    const k = size / (VIEW * 2), [x, y] = at(swim.pos.x, swim.pos.z, k), half = size / 2
    // A copy at the size of the porthole. Shrunk anew in every frame, the fine lines would flicker.
    if (near?.k !== k) {
      near = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k), k })
      const n = near.getContext('2d')
      n.imageSmoothingQuality = 'high'
      n.drawImage(sheet, 0, 0, near.width, near.height)
    }
    c.fillStyle = '#1F5648'
    c.fillRect(0, 0, size, size)
    c.drawImage(near, half - x, half - y)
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
    const k = K, big = Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) }), b = big.getContext('2d')
    if (sheet) b.drawImage(sheet, 0, 0)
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
