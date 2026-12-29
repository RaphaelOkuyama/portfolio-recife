// Shape of the sea floor, what is solid, and where the current runs. No rendering here.
import { LIST } from './anatomy.js'
import { t as say } from './lang.js'
import { CatmullRomCurve3, Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'

const { smoothstep, lerp } = MathUtils

export const SURFACE = 14
export const START = new Vector3(0, -3.5, 0)
// How far apart places are. Rocks, the ship and the cave keep their size, so more of it is more open water.
export const WIDE = 1.3
export const SHIP = new Vector3(10 * WIDE, 0, 120 * WIDE)
export const NAME_Z = 165 * WIDE
export const EDGE = { z: 75 * WIDE, rx: 64 * WIDE, rz: 118 * WIDE }
const CAVE = { x: -34 * WIDE, z: 84 * WIDE, dx: -0.76, dz: 0.65, length: 26, radius: 6.5 }

export function random(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

export const pathX = (z) => 9 * WIDE * Math.sin((z / WIDE) * 0.045)
// 0 at the heart of the bay, 1 on its rim.
export const edge = (x, z) => Math.hypot(x / EDGE.rx, (z - EDGE.z) / EDGE.rz)

const caveDistance = (x, z) => {
  const t = MathUtils.clamp((x - CAVE.x) * CAVE.dx + (z - CAVE.z) * CAVE.dz, -4, CAVE.length + 4)
  return Math.hypot(x - CAVE.x - CAVE.dx * t, z - CAVE.z - CAVE.dz * t)
}

const depth = (z) => -9 - 25 * smoothstep(z, 45 * WIDE, 150 * WIDE)
const CAVE_FLOOR = depth(CAVE.z) - 1
SHIP.y = depth(SHIP.z)

const currentLine = [[22, 36], [34, 56], [32, 76], [21, 94]].map(([x, z]) => [x * WIDE, z * WIDE]).concat([[SHIP.x + 2, SHIP.z - 9]])
const nearCurrent = (x, z) => Math.min(...currentLine.map(([a, b]) => Math.hypot(x - a, z - b)))

export const mounds = (() => {
  const rand = random(11)
  const list = []
  for (let tries = 0; list.length < 34 && tries < 9000; tries++) {
    const z = (-14 + rand() * 118) * WIDE
    const side = rand() < 0.5 ? -1 : 1
    const r = 4 + rand() * 5.5
    const x = pathX(z) + side * (r + 4.5 + rand() ** 1.4 * 34 * WIDE)
    const clear = edge(x, z) < 0.86 && caveDistance(x, z) > r + 11 && nearCurrent(x, z) > r + 6 &&
      Math.hypot(x - SHIP.x, z - SHIP.z) > r + 20 && Math.hypot(x, z) > r + 5 &&
      list.every((m) => Math.hypot(x - m.x, z - m.z) > (r + m.r) * 1.3)
    if (clear) list.push({ x, z, r, h: 1.6 + rand() * r * 0.55 })
  }
  return list
})()

// Rocks near the rim and by the entrance: x, z, radius, height. A list of its own, so nobody's home among the others moves.
export const outer = [
  [-18, -30, 5.5, 3], [30, -20, 5.5, 3.2], [-54, 26, 5.5, 3], [-62, 42, 6, 3.6], [-66, 64, 6.5, 4], [-69, 86, 6.5, 3.4],
  [-34, 150, 6, 3.4], [-58, 154, 6, 3], [66, 92, 6.5, 3.8], [64, 118, 6.5, 3.4], [46, 132, 6, 3.6], [66, 140, 5.5, 3],
].map(([x, z, r, h]) => ({ x, z, r, h }))
// The rocks that reach each square of the floor: animals ask for the floor hundreds of times per frame.
const CELL = 8, NONE = [], squares = new Map(), square = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)
for (const m of [...mounds, ...outer]) {
  const reach = m.r * 1.6 + CELL
  for (let x = m.x - reach; x <= m.x + reach; x += CELL) for (let z = m.z - reach; z <= m.z + reach; z += CELL) {
    const key = square(x, z)
    squares.set(key, [...(squares.get(key) ?? NONE), m])
  }
}
const hills = (x, z) => squares.get(square(x, z)) ?? NONE

export function rockiness(x, z) {
  let k = 0
  for (const m of hills(x, z)) {
    const dx = x - m.x, dz = z - m.z, d = (dx * dx + dz * dz) / (m.r * m.r)
    if (d < 2.56) k = Math.max(k, Math.exp(-d * d))
  }
  return Math.max(k, smoothstep(edge(x, z), 0.95, 1.1))
}

// The thickest of the coral garden, where they spawn, see spawning.js.
export const GARDEN = { x: -5, z: 36 }
// The volcano that sleeps behind the entrance, at the end of the bay where nothing else was built: its middle, how wide its foot and its mouth are, how high it is and how deep its foot lies. What
// happens when it wakes up is in volcano.js.
export const VOLCANO = { x: 0, z: -22, wide: 12, rim: 2.4, high: 13, foot: 0 }

// The floor without the volcano that stands on it.
export function bottom(x, z) {
  let y = depth(z) + Math.sin(x * 0.07) * 1.1 + Math.cos(z * 0.06 + x * 0.03) * 1.2 + Math.sin(x * 0.21 + z * 0.17) * 0.3
  for (const m of hills(x, z)) {
    const dx = x - m.x, dz = z - m.z, d = (dx * dx + dz * dz) / (m.r * m.r)
    if (d < 2.56) y += m.h * Math.exp(-d * d) * (1 + 0.18 * Math.sin(x * 0.9) * Math.cos(z * 1.1))
  }
  const out = edge(x, z)
  y += 16 * smoothstep(out, 0.86, 1.15)
  // Behind the rim the bottom falls away, in folds: whoever leaves the reef hangs over the deep, and that is where the two giants come from.
  if (out > 1.05) y -= 118 * smoothstep(out + 0.02 * Math.sin(x * 0.4 + z * 0.55), 1.07, 1.14)
  y = lerp(SHIP.y, y, smoothstep(Math.hypot(x - SHIP.x, z - SHIP.z), 14, 26))
  return lerp(CAVE_FLOOR, y, smoothstep(caveDistance(x, z), 9, 18))
}
// On the lowest ground around it, so that nothing of its foot hangs in the air.
VOLCANO.foot = Math.min(...Array.from({ length: 24 }, (_, i) => bottom(VOLCANO.x + Math.sin(i / 24 * Math.PI * 2) * VOLCANO.wide, VOLCANO.z + Math.cos(i / 24 * Math.PI * 2) * VOLCANO.wide))) - 0.2
export function floor(x, z) {
  const y = bottom(x, z), { wide, rim } = VOLCANO, d = Math.hypot(x - VOLCANO.x, z - VOLCANO.z)
  // As high as its ridges, not its gullies.
  return d < wide ? Math.max(y, VOLCANO.foot + VOLCANO.high * Math.min(1, (wide - d) / (wide - rim)) ** (1 / 0.52) + 0.7 * Math.min(1, (wide - d) / 2)) : y
}

// Which way is up for something that lies on the ground there and reaches r to every side.
export const steep = (x, z, r, out = new Vector3()) => out.set(floor(x - r, z) - floor(x + r, z), 2 * r, floor(x, z - r) - floor(x, z + r)).normalize()

export const cave = {
  ...CAVE,
  mouth: new Vector3(CAVE.x, CAVE_FLOOR + 2, CAVE.z),
  end: new Vector3(CAVE.x + CAVE.dx * CAVE.length, CAVE_FLOOR + 2, CAVE.z + CAVE.dz * CAVE.length),
}
// How deep inside the cave a point is, 0 to 1. The shader has the same formula.
const axis = cave.end.clone().sub(cave.mouth)
const probe = new Vector3()
export function caveDark(p) {
  const t = probe.copy(p).sub(cave.mouth).dot(axis) / axis.lengthSq()
  const d = probe.copy(cave.mouth).addScaledVector(axis, MathUtils.clamp(t, 0, 1)).distanceTo(p)
  return smoothstep(t, 0, 0.35) * (1 - smoothstep(d, 8, 9))
}
// Point on a ring around the cave axis.
export const caveRing = (along, radius, angle, out = new Vector3()) => out.set(
  CAVE.x + CAVE.dx * along - CAVE.dz * Math.cos(angle) * radius,
  cave.mouth.y + Math.sin(angle) * radius,
  CAVE.z + CAVE.dz * along + CAVE.dx * Math.cos(angle) * radius,
)
// Crystals that light it: how far in, the angle around its axis, which of their colours and, off the wall, how far from the axis.
// At the end a machine stands under a crack.
export const gems = [[3.2, -0.12, 0], [6.8, 2.95, 1], [9.8, 0.05, 2], [12.8, 3.2, 0], [14.6, 1.0, 3], [17.2, 3.05, 1], [20.4, -0.2, 3], [24.6, -1.8, 0, 0.7]]
export const MACHINE = caveRing(21, 2.6, 0).setY(cave.mouth.y - 0.6)

export const colliders = []
for (let along = 1; along <= CAVE.length; along += 2.8) {
  for (let i = 0; i <= 9; i++) {
    colliders.push({ c: caveRing(along, CAVE.radius + 2.6, -0.35 + (i / 9) * (Math.PI + 0.7)), r: 2.8 })
  }
}
for (const [r, n] of [[0, 1], [4.2, 7]]) {
  for (let i = 0; i < n; i++) colliders.push({ c: caveRing(CAVE.length + 2.6, r, (i / 6) * Math.PI), r: 2.9 })
}

// The ship, in its own frame: +z runs from the broken mouth to the stern, y = 0 is the sand inside.
export const ship = {
  frame: new Matrix4().compose(SHIP, new Quaternion().setFromEuler(new Euler(0, -0.243, 0.06, 'YXZ')), new Vector3(1, 1, 1)),
  // The bow broke off and leans on the sand, its ram turned to whoever comes down the path. In its own frame +z runs from the break to the stem.
  bow: new Matrix4().compose(new Vector3(SHIP.x - 17.5, floor(SHIP.x - 17.5, SHIP.z - 4) + 0.2, SHIP.z - 4), new Quaternion().setFromEuler(new Euler(...LIST, 'YXZ')), new Vector3(1, 1, 1)),
  mouth: -9, stern: 15,
  walls: [-1, 7],
  doors: [[1.2, 2.7, 2.4], [-1.2, 2.7, 2.4]], // x, y, radius
  window: [0, 5.4, 2.3],
  hatches: [[-2, -5], [1.8, 3]], // x, z
  hatch: 1.9,
  finds: [[-1.6, 7.6, 1.6], [-2.6, 10.6, 11.4]], // small discoveries on the decks
  height: (z) => (z > 7 ? 9.4 : 6.4),
  half: (y, z) => 5.8 * (1 - 0.22 * smoothstep(z, 8, 15)) * (0.74 + 0.26 * Math.sin(MathUtils.clamp((y + 1.5) / 6, 0, 1) * 1.9)),
}
const unship = ship.frame.clone().invert()
export const inShip = (x, y, z, out = new Vector3()) => out.set(x, y, z).applyMatrix4(ship.frame)
// 0 outside, 1 well inside the hull.
export function indoors(p) {
  const { x, y, z } = probe.copy(p).applyMatrix4(unship)
  if (z > ship.stern || y > ship.height(z) || Math.abs(x) > ship.half(y, z)) return 0
  return smoothstep(z, ship.mouth - 1, ship.mouth + 3)
}
{
  // Walls are sheets of overlapping balls, small enough to slide along.
  const R = 0.8, STEP = 1.05
  const ball = (x, y, z) => colliders.push({ c: inShip(x, y, z), r: R, small: true, ship: true })
  const hole = (x, y, [a, b, r]) => Math.hypot(x - a, y - b) < r + R * 0.6
  const across = (z, y, open) => {
    const w = ship.half(y, z)
    for (let x = -w; x <= w; x += STEP) if (!hole(x, y, open)) ball(x, y, z)
  }
  for (let z = ship.mouth + 0.5; z <= ship.stern; z += STEP) {
    for (let y = 0; y <= ship.height(z); y += STEP) for (const s of [-1, 1]) ball(s * ship.half(y, z), y, z)
    const y = ship.height(z), w = ship.half(y, z)
    for (let x = -w; x <= w; x += STEP) {
      if (!ship.hatches.some(([a, b]) => Math.max(Math.abs(x - a), Math.abs(z - b)) < ship.hatch + R * 0.6)) ball(x, y, z)
    }
  }
  ship.walls.forEach((z, i) => { for (let y = 0; y <= ship.height(z + 0.1); y += STEP) across(z, y, ship.doors[i]) })
  for (let y = 0; y <= ship.height(15); y += STEP) across(ship.stern, y, ship.window)
}

export const current = new CatmullRomCurve3(currentLine.map(([x, z]) => new Vector3(x, floor(x, z) + 5.5, z)))
const REACH = 5.5
const line = current.getSpacedPoints(90)

// Writes the direction of the current at p and returns its strength, 0 to 1.
export function flow(p, out) {
  let best = Infinity, at = 0
  for (let i = 0; i < line.length; i++) {
    const d = line[i].distanceToSquared(p)
    if (d < best) { best = d; at = i }
  }
  const d = Math.sqrt(best)
  if (d > REACH) return 0
  const a = Math.min(at, line.length - 2)
  out.copy(line[a + 1]).sub(line[a]).normalize()
  // A light pull to the middle keeps the ride inside the stream.
  out.addScaledVector(probe.copy(line[at]).sub(p), 0.15).normalize()
  return smoothstep(REACH - d, 0, 2.5) * (1 - smoothstep(at, line.length - 9, line.length - 1))
}

export function boundary(p, out) {
  const e = edge(p.x, p.z)
  out.set(-p.x / EDGE.rx, 0, -(p.z - EDGE.z) / EDGE.rz).normalize()
  return Math.max(0, e - LIMIT - 0.05) * 60
}
// Past this, or below everything there is in the bay, someone comes to bring the visitor back, see escape.js.
// The push above only catches what leaps over it.
export const LIMIT = 1.25, ABYSS = -42

// What lies in the deep, past the ship. A temple, the bones of a whale, and warm water, which comes out of chimneys (x, z, height, width)
// in two places, five to each. So it does around the foot of the volcano, on the side one arrives from.
export const TEMPLE = [39, 199], BONES = [-14, 170]
// The temple looks at the way down. Two lamps stand before its steps and two by the throne, in its own frame; y = 0 is the sand.
export const templeFrame = new Matrix4().makeRotationY(Math.atan2(-1, 0.05)).setPosition(TEMPLE[0], Math.max(...[-7, 0, 7].flatMap((x) => [-5, 0, 5].map((z) => floor(TEMPLE[0] + x, TEMPLE[1] + z)))) + 0.25, TEMPLE[1])
export const LAMPS = [[-6.6, 9.8, 1.25], [6.6, 9.8, 1.25], [-3.3, -1.1, 0.95], [3.3, -1.1, 0.95]] // x, z, size
export const templeLamps = [[-6.6, 3, 9.8], [6.6, 3, 9.8], [0, 4, -0.6]].map((p) => new Vector3(...p).applyMatrix4(templeFrame))
export const warm = (() => {
  const rand = random(83)
  return [[-54, 168], null, [-42, 205]].flatMap((spot) => Array.from({ length: 5 }, (_, i) => {
    const a = i * 2.4, d = i ? 1.6 + rand() * 1.8 : 0, h = (i ? 1.8 : 5) + rand() * 2, r = 0.55 + rand() * 0.35
    if (!spot) { const a = i * 0.55 + 0.47, d = VOLCANO.wide + 1.2; return { x: VOLCANO.x + Math.cos(a) * d, z: VOLCANO.z + Math.sin(a) * d, h: 0, r: 0 } }
    return { x: spot[0] + Math.cos(a) * d, z: spot[1] + Math.sin(a) * d, h, r }
  }))
})()
export const chimneys = warm.filter(({ h }) => h)

// The octopus lives on top of the mound closest to the turtle's route.
export const DEN = (() => {
  const m = mounds.reduce((a, b) => (Math.hypot(b.x + 15 * WIDE, b.z - 54 * WIDE) < Math.hypot(a.x + 15 * WIDE, a.z - 54 * WIDE) ? b : a))
  return new Vector3(m.x, floor(m.x, m.z), m.z)
})()
// Where the morays live, each in a rock with a hole: at the foot of a mound, as near as the ground is level enough not to fill the hole.
// yaw: which way it opens.
export const BURROWS = []
for (let i = 14, rocks = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 5); BURROWS.length < 12; i++) {
  const k = rocks[(i * 5 + 2) % rocks.length], dx = Math.cos(i * 2.4), dz = Math.sin(i * 2.4)
  for (let d = k.r * 0.95; d < k.r * 1.6; d += 0.25) {
    const x = k.x + dx * d, z = k.z + dz * d, y = floor(x, z)
    if (floor(x - dx * 1.2, z - dz * 1.2) - y > 0.5 || Math.abs(floor(x - dz, z + dx) - floor(x + dz, z - dx)) > 0.55 || Math.abs(x - pathX(z)) < 4) continue
    BURROWS.push({ at: new Vector3(x, y, z), yaw: Math.atan2(dx, dz) })
    break
  }
}

// Hidden things, away from the route. x and z of each.
export const SECRETS = { pearl: [52, 158], statue: [-26, 18], okuyama: [-27, 189] }

// Route of the turtle, with what it says on the way.
const denSide = new Vector3(pathX(DEN.z) - DEN.x, 0, 0).setLength(8)
const wide = (x, z, text) => [x * WIDE, z * WIDE, text]
export const arches = [[pathX(26 * WIDE), 26 * WIDE], [pathX(62 * WIDE) - 1, 62 * WIDE], [-24 * WIDE, 44 * WIDE]]
// Bottles with a message: what each one opens, x and z.
export const NOTES = [['agora', pathX(15 * WIDE) - 3.6, 15 * WIDE], ['antes', pathX(41 * WIDE) + 3.6, 41 * WIDE], ['fora', pathX(76 * WIDE) + 4, 76 * WIDE], ['busca', -7 * WIDE, 136 * WIDE], ['habilidades', -39 * WIDE, 60 * WIDE]]
const stops = [
  [3, 9, say('Vem comigo, Aka. Eu mostro o recife.', 'Come with me, Aka. I will show you the reef.')],
  arches[0],
  wide(11, 37),
  wide(18, 45, say('Esta correnteza leva direto ao navio. Eu prefiro o caminho bonito.', 'This current goes straight to the ship. I prefer the scenic route.')),
  wide(8, 52),
  arches[1],
  wide(0, 73, say('As garrafas contam a história de quem fez este recife.', 'The bottles tell the story of who made this reef.')),
  wide(-7, 67),
  [DEN.x + denSide.x, DEN.z, say('O polvo guarda um projeto. Chegue perto.', 'The octopus keeps a project. Get close.')],
  wide(-16, 49),
  arches[2],
  wide(-32, 39, say('A chave sob o arco é uma de três. Juntas, abrem um baú escondido.', 'The key under the arch is one of three. Together they open a hidden chest.')),
  wide(-38, 48),
  wide(-36, 60, say('Nesta garrafa está tudo o que Raphael sabe usar.', 'This bottle holds everything Raphael knows how to use.')),
  [cave.mouth.x - cave.dx * 9, cave.mouth.z - cave.dz * 9, say('Nesta gruta está o trabalho mais difícil.', 'The hardest work is in this cave.')],
  wide(-10, 92),
  [SHIP.x - 4, SHIP.z - 18, say('Aqui fica o navio. Cada cabine é um projeto.', 'Here is the ship. Each cabin is a project.')],
  [SHIP.x + 13, SHIP.z - 17],
  [SHIP.x + 21, SHIP.z - 2, say('Há tesouros pequenos no convés e na areia em volta.', 'There are small treasures on the deck and in the sand around it.')],
  [SHIP.x + 15, SHIP.z + 15],
  [SHIP.x - 2, SHIP.z + 21],
  [0, NAME_Z - 18, say('Fim do passeio. Os contatos ficam nos baús.', 'End of the tour. The contacts are in the chests.')],
]
export const tour = (() => {
  const rough = new CatmullRomCurve3(stops.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal')
  const n = 195, fine = 500
  const points = rough.getSpacedPoints(n)
  for (const p of points) {
    let top = -Infinity
    for (let a = 0; a < 8; a++) top = Math.max(top, floor(p.x + Math.cos(a) * 1.8, p.z + Math.sin(a) * 1.8))
    // Lower under the arches.
    p.y = top + lerp(1.7, 2.9, smoothstep(Math.min(...arches.map(([x, z]) => Math.hypot(p.x - x, p.z - z))), 3, 8))
  }
  const curve = new CatmullRomCurve3(points.filter((_, i) => i % 3 === 0))
  const length = curve.getLength()
  const line = curve.getSpacedPoints(fine)
  // Distance along the route of the point closest to p, and how far away that is.
  // The route bends back near itself, so points far from "around" along it count as farther.
  const nearest = (p, around) => {
    let at = 0, best = Infinity
    line.forEach((q, i) => {
      const d = q.distanceTo(p) + (around === undefined ? 0 : Math.abs((i / fine) * length - around) * 0.15)
      if (d < best) { best = d; at = i }
    })
    return { along: (at / fine) * length, off: line[at].distanceTo(p) }
  }
  const says = stops.filter((s) => s[2]).map(([x, z, text]) => ({ text, along: nearest(new Vector3(x, floor(x, z) + 3, z)).along }))
  return { curve, length, line, nearest, says }
})()

// The rock beside the route where a big fish has itself cleaned.
export const STATION = mounds.reduce((a, b) => (Math.hypot(b.x + 3, b.z - 71) < Math.hypot(a.x + 3, a.z - 71) ? b : a))

export const world = { floor, ceiling: SURFACE - 1, surface: SURFACE, boundary, colliders, flow }
