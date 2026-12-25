// The deep past the ship: a drowned temple, warm chimneys and the bones of a whale. Nothing here is explained.
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { carving, halves } from './carvings.js'
import { gouache, tones } from './gouache.js'
import { ball, block, both, build, indexed, lathe, part, piece, sweep, V, withGrow } from './shapes.js'
import { BONES, chimneys, colliders, floor, random, TEMPLE } from './world.js'

const { lerp } = MathUtils
const rand = random(71)
const range = (a, b) => a + rand() * (b - a)
const solid = (c, r) => colliders.push({ c, r, small: true })

// Three barbed blades on a lyre of metal, with a stone at its heart. The one he carries has the same shape.
// RING: where its engraved ring begins and ends.
export const RING = [4.1, 4.4]
export function trident() {
  // Half the outline of a blade, bottom to top, and how thick the ridge is there: flat sides that meet in edges.
  const HALF = [[0.08, 0, 0.09], [0.13, 0.52, 0.11], [0.42, 0.2, 0.11], [0.33, 0.72, 0.11], [0.19, 1.3, 0.062], [0, 2, 0]]
  // From its edge to the ridge, how far out and how thick: a bevel, a step down and the leaf inside.
  const DEEP = [[1, 0], [0.62, 0.8], [0.54, 0.5], [0, 1]]
  const blade = (x, y, k) => {
    const pos = []
    for (const s of [1, -1]) for (const f of [1, -1]) for (let i = 0; i < HALF.length - 1; i++) for (let l = 0; l < DEEP.length - 1; l++) {
      const at = (p, [out, thick]) => [x + s * p[0] * out * k, y + lerp(Math.max(p[1], p === HALF[2] ? 0.56 : 0), p[1], out) * k, f * p[2] * thick * k]
      const four = [at(HALF[i], DEEP[l]), at(HALF[i + 1], DEEP[l]), at(HALF[i + 1], DEEP[l + 1]), at(HALF[i], DEEP[l + 1])]
      for (const j of s * f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...four[j])
    }
    return build(pos, Array(pos.length / 3).fill(0), null)
  }
  const line = (points, n, radius, sides) => sweep(new CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0))).getPoints(n), radius, sides)
  const arm = [[0.5, 4.52], [1.02, 4.72], [1.3, 5.2], [1.26, 5.7], [1.15, 6.1], [1.15, 6.4]]
  const gold = [
    lathe([[0, -6.35], [0.13, -6.2], [0.24, -5.85], [0.24, -5.7], [0.15, -5.55], [0.15, -2.1], [0.22, -2.04], [0.22, -1.94], [0.15, -1.88], [0.15, -0.72], [0.22, -0.66], [0.22, -0.56], [0.15, -0.5], [0.15, 1.6], [0.22, 1.66], [0.22, 1.76], [0.15, 1.82],
      [0.15, 3.6], [0.22, 3.65], [0.22, 3.74], [0.16, 3.8], [0.18, 3.88], [0.29, 3.98], [0.37, 4.02], [0.37, 4.07], [0.34, 4.1], [0.34, 4.4], [0.37, 4.43], [0.37, 4.48], [0.29, 4.52], [0.2, 4.6], [0.26, 4.68], [0.26, 4.76], [0.17, 4.84], [0.14, 5.5], [0.12, 6.7]], 18),
    line([...arm.map(([x, y]) => [-x, y]).reverse(), [0, 4.46], ...arm], 48, (t) => 0.1 + 0.07 * Math.sin(t * Math.PI) ** 2, 10),
    // Scrolls that close the lyre.
    ...both((s) => line([[s * 0.2, 4.99], ...Array.from({ length: 13 }, (_, i) => { const a = -2.2 + i * 0.62, r = 0.34 * (1 - i / 15); return [s * (0.62 + Math.cos(a) * r), 5.12 + Math.sin(a) * r] })], 39, (t) => 0.065 * (1 - 0.5 * t), 7)), ...both((s) => ball(0.085, s * 0.62, 5.11, 0, 1, 1, 1, 10)),
    blade(-1.15, 6.1, 0.88), blade(0, 6.35, 1.02), blade(1.15, 6.1, 0.88),
  ]
  // Eight waves run round it; they meet at the back.
  const ring = part(4, withGrow(new CylinderGeometry(0.35, 0.35, RING[1] - RING[0], 28, 1, true).translate(0, (RING[0] + RING[1]) / 2, 0), (x, y, z) => (Math.atan2(x, z) / Math.PI + 1) / 6))
  return mergeGeometries([...gold.map((g) => part(2, g)), ring, part(6, ball(0.25, 0, 5.12, 0, 1, 1.25, 0.95, 16))].map(indexed))
}

// ——— The temple. It wears the paint of the carvings, where marble is kind 9, masonry 11 and gold 3.
// open: how much light reaches each point, 1 in the open and 0 deep in a fold.
function hewn(g, open = null, kind = 9) {
  const p = piece(kind, g).attributes.position, lit = new Float32Array(p.count).fill(1)
  g.setAttribute('aMore', new Float32BufferAttribute(lit, 1))
  if (open) for (let i = 0; i < p.count; i++) lit[i] = open(p.getX(i), p.getY(i), p.getZ(i), i)
  return g.setAttribute('aShade', new Float32BufferAttribute(lit, 1))
}
// Worked out once, copied every time after that.
const again = (make) => { let g = null; return () => (g ??= make()).clone() }
// A body of blocks whose joints are painted: aGrow measures it along the rows and aMore across them.
function masonry(w, h, d, x, y, z) {
  const g = hewn(new BoxGeometry(w, h, d).translate(x, y, z), null, 11), { position: p, normal: n, aGrow, aMore } = g.attributes
  for (let i = 0; i < p.count; i++) {
    aGrow.setX(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i))
    aMore.setX(i, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i))
  }
  return g
}
// A beam that broke off at its far end, toward -z. No two of its edges are quite straight.
function stump(w, h, d) {
  const g = new BoxGeometry(w, h, d, 4, 3, 2), p = g.attributes.position, any = (...at) => Math.abs(Math.sin(at.reduce((sum, v, i) => sum + Math.round(v * 50) * [12.9, 78.2, 37.7][i], 1)) * 43758.5) % 1
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], k = any(...at)
    p.setXYZ(i, at[0] - Math.sign(at[0]) * 0.03 * k, at[1] - Math.sign(at[1]) * 0.03 * k, at[2] + (at[2] < -d / 2 + 0.01 ? 0.08 + 0.4 * any(at[0], at[1]) : 0))
  }
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return hewn(flat)
}
// One drum of a column with twenty flutes, standing on y = 0. Each flute has corners of its own, so the edges between them stay sharp.
// neck: here the flutes close in arches. torn: how rough its top broke off. A whole top has the hole of the peg that held the next drum.
function drum(h, r0, r1, neck = false, torn = 0) {
  const F = 20, S = 4, D = 0.075 * r0, pos = [], open = [], index = [], twist = rand() * 6, at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]
  const rough = (a) => torn * (Math.cos(a - twist) * 0.5 + Math.sin(a * 3 + twist) * 0.3 + Math.sin(a * 7 - twist) * 0.2)
  // Height, how far in and how closed the flutes are.
  const rings = [[0, 0.02, 0], [0.03, 0, 0], ...(neck ? [[h - 0.46, 0, 0], [h - 0.34, 0, 0.55], [h - 0.26, 0, 0.85], [h - 0.21, 0, 1]] : []), [h - 0.03, 0, +neck], [h, 0.02, +neck]]
  for (let f = 0; f < F; f++) {
    const from = pos.length / 3
    rings.forEach(([y, inset, shut], k) => {
      for (let j = 0; j <= S; j++) {
        const u = (j / S) * 2 - 1, a = ((f + j / S) / F) * Math.PI * 2, deep = Math.max(0, 1 - u * u - shut * shut)
        pos.push(...at(a, lerp(r0, r1, y / h) - inset - D * deep, y + (k > rings.length - 3 ? rough(a) : 0)))
        open.push(1 - 0.5 * deep)
        if (k && j) { const q = from + k * (S + 1) + j; index.push(q - S - 2, q - 1, q - S - 1, q - S - 1, q - 1, q) }
      }
    })
  }
  const side = hewn(build(pos, open, index), (x, y, z, i) => open[i])
  if (neck) return side
  const N = F * 2, turn = (i, n) => (i / n) * Math.PI * 2, chips = [], heart = [0, h + (torn ? torn * 0.3 : -0.25), 0]
  const rim = Array.from({ length: N }, (_, i) => at(turn(i, N), r1 - 0.02 - (i % 2) * D, h + rough(turn(i, N)))), mid = Array.from({ length: F / 2 }, (_, i) => at(turn(i, F / 2), torn ? r1 * 0.55 : 0.17, h + rough(turn(i, F / 2)) * 0.4 + range(-0.5, 0.5) * torn * 0.6))
  for (let m = 0; m < F / 2; m++) {
    const next = mid[(m + 1) % mid.length]
    chips.push(heart, next, mid[m], mid[m], next, rim[(m * 4 + 2) % N])
    for (let i = m * 4 - 2; i < m * 4 + 2; i++) chips.push(mid[m], rim[(i + 1 + N) % N], rim[(i + N) % N])
  }
  return mergeGeometries([side, hewn(build(chips.flat(), chips.map(() => 0), null), (x, y, z) => (!torn && Math.hypot(x, z) < 0.18 ? 0.1 : 1))])
}
// The three upright bars of a Doric frieze, on a wall that looks toward +z, with the drops that hang under them.
function glyph() {
  const X = [-0.33, -0.28, -0.165, -0.11, -0.055, 0.055, 0.11, 0.165, 0.28, 0.33], Z = [0, 0.1, 0.1, 0.02, 0.1, 0.1, 0.02, 0.1, 0.1, 0], pos = [], index = []
  for (let i = 0; i < 9; i++) {
    pos.push(X[i], 0, Z[i], X[i + 1], 0, Z[i + 1], X[i + 1], 0.66, Z[i + 1], X[i], 0.66, Z[i])
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  return mergeGeometries([
    hewn(build(pos, Array(36).fill(0), index), (x, y, z) => Math.min(1, 0.3 + 7 * z) * (y > 0 ? 0.75 : 1)), hewn(block(0.72, 0.1, 0.17, 0, 0.7, 0.055)), hewn(block(0.68, 0.06, 0.08, 0, -0.13, 0.04)),
    ...Array.from({ length: 6 }, (_, i) => hewn(new CylinderGeometry(0.022, 0.038, 0.08, 6, 1, true).translate(-0.275 + i * 0.11, -0.2, 0.04))),
  ])
}
const ECHINUS = [[0.5, -0.02], [0.53, 0], [0.53, 0.03], [0.505, 0.045], [0.55, 0.06], [0.55, 0.09], [0.525, 0.105], [0.575, 0.12], [0.575, 0.15], [0.6, 0.17], [0.7, 0.24], [0.8, 0.32], [0.85, 0.38], [0.86, 0.42], [0.83, 0.45]]
function temple() {
  const parts = [], frame = new Matrix4(), base = Math.max(...[-7, 0, 7].flatMap((x) => [-5, 0, 5].map((z) => floor(TEMPLE[0] + x, TEMPLE[1] + z)))) + 0.25
  // Its front looks at the way down.
  frame.makeRotationY(Math.atan2(-1, 0.05)).setPosition(TEMPLE[0], base, TEMPLE[1])
  const put = (g, x, y, z, turn = 0, tip = 0) => parts.push(g.rotateZ(tip).rotateY(turn).translate(x, y, z))
  const hold = (x, y, z, r) => solid(V(x, y, z).applyMatrix4(frame), r)
  for (const [i, [w, d]] of [[13.4, 17.4], [12.2, 16.2], [11, 15]].entries()) parts.push(masonry(w, i ? 0.5 : 2.5, d, 0, i ? i * 0.5 - 0.25 : -1.25, 0))
  for (let x = -5; x <= 5; x += 2.5) for (let z = -7; z <= 7; z += 2.33) hold(x, -0.6, z, 1.7)

  // H: a whole shaft, four drums that no longer stand quite one over the other. They swell a little on their way up.
  const H = 5.9, h = H / 4, wide = (y) => 0.62 - 0.11 * (y / H) + 0.025 * Math.sin((y / H) * Math.PI)
  const drums = [0, 1, 2, 3].map((i) => again(() => drum(h, wide(i * h), wide(i * h + h), i === 3)))
  const capital = again(() => hewn(lathe(ECHINUS, 32), (x, y) => (y > 0.4 ? 0.6 : 1))), slab = again(() => hewn(block(1.74, 0.28, 1.74, 0, 0, 0, 0.03))), bars = again(glyph)
  const column = (x, z, tall) => {
    drums.forEach((whole, i) => {
      const y = i * h, left = tall - y
      if (left > 0.01) put(left > h - 0.01 ? whole() : drum(left, wide(y), wide(tall), false, 0.32), x + range(-0.02, 0.02), 1 + y, z + range(-0.02, 0.02), range(-0.06, 0.06))
    })
    if (tall === H) { put(capital(), x, 1 + H, z); put(slab(), x, 1.57 + H, z) }
    for (let y = 1.4; y < tall + 1.4; y += 1) hold(x, y, z, 0.75)
  }
  // The front still stands, the sides have come down to different heights.
  for (const x of [-4.6, -1.65, 1.65, 4.6]) column(x, 6.2, H)
  both((s) => [3, -0.2, -3.4, -6.4].forEach((z, i) => column(s * 4.6, z, s > 0 ? [H, 4.1, 1.2, 2.5][i] : [H, 1.3, 3.7, 0.9][i])))

  // Over them a beam, a band, a frieze and a cornice, each a little shorter than the one below where they broke.
  for (const [x, w] of [[-3.47, 3.62], [0, 3.32], [3.47, 3.62]]) put(hewn(block(w, 0.7, 1.2, 0, 0, 0, 0.03)), x, 7.96, 6.2)
  put(hewn(block(10.7, 0.1, 1.32)), 0, 8.35, 6.2)
  put(hewn(block(10.56, 0.75, 1.2), (x, y) => (y > 0 ? 0.6 : 0.9)), 0, 8.775, 6.2)
  for (const x of [-4.95, -3.3, -1.65, 0, 1.65, 3.3, 4.95]) put(bars(), x, 8.4, 6.8)
  for (let k = -5; k <= 6; k++) put(hewn(new BoxGeometry(0.62, 0.06, 0.36), () => 0.6), k * 0.825, 9.12, 7.03)
  for (let k = -2; k <= 3; k++) put(hewn(block(1.665, 0.25, 1.9)), k * 1.671, 9.275, 6.3)
  put(stump(1.9, 0.25, 1.5), -4.93, 9.275, 6.3, Math.PI / 2)
  for (const s of [1, -1]) {
    put(stump(1.2, 0.7, 3.7), s * 4.68, 7.96, 3.75)
    put(stump(1.32, 0.1, 3.5), s * 4.68, 8.35, 3.85)
    put(stump(1.2, 0.75, 3.4), s * 4.68, 8.775, 3.9)
    put(stump(1.9, 0.25, 1.7), s * 4.9, 9.275, 4.5)
    for (const z of [6.47, 4.735, 3]) put(bars(), s * 5.28, 8.4, z, (s * Math.PI) / 2)
    for (let z = 2.4; z < 6; z += 1.2) hold(s * 4.7, 8.4, z, 0.95)
  }
  for (let x = -4.8; x < 5; x += 1.2) hold(x, 8.4, 6.3, 0.95)

  // The gable: a wall for the horses, darker along its edges, under two slopes of blocks. One corner lies in the sand.
  const TOP = 9.4, HIGH = 2.2, HALF = 5.6, lean = Math.atan(HIGH / HALF), wall = [], [A, B, C, a, b, c] = [[-HALF, 0], [HALF, 0], [0, HIGH], [-4.47, 0.12], [4.47, 0.12], [0, 1.88]].map((p) => (z) => [...p, z])
  for (const [p, q, r] of [[A, B, b], [A, b, a], [B, C, c], [B, c, b], [C, A, a], [C, a, c], [a, b, c]]) wall.push(p(0), q(0), r(0))
  wall.push(B(-1), A(-1), C(-1), C(0), B(0), B(-1), C(0), B(-1), C(-1), A(0), C(0), C(-1), A(0), C(-1), A(-1))
  put(hewn(build(wall.flat(), wall.map(() => 0), null), (x, y, z) => (z < 0 || (y > 0 && HIGH * (1 - Math.abs(x) / HALF) - y > 0.2) ? 1 : 0.5)), 0, TOP, 6.65)
  const slope = (s, i, slip = 0) => {
    for (const [up, thick, deep] of [[0.11, 0.22, 1.85], [0.28, 0.12, 2.05]]) {
      const far = (i + 0.5) * 1.6 + slip
      put(hewn(block(1.594, thick, deep)), s * (far * Math.cos(lean) + up * Math.sin(lean)), TOP + HIGH - far * Math.sin(lean) + up * Math.cos(lean), 6.45, 0, -s * (lean + slip * 0.6))
    }
  }
  for (let i = 0; i < 4; i++) slope(1, i)
  slope(-1, 0); slope(-1, 1); slope(-1, 2, 0.1)
  put(hewn(block(0.8, 0.4, 1.1)), 0, TOP + HIGH + 0.22, 6.6)
  for (const [x, y] of [[-3.6, 0.6], [-2.4, 0.6], [-1.2, 0.8], [0, 0.8], [1.2, 0.8], [2.4, 0.6], [3.6, 0.6], [-0.8, 1.7], [0.8, 1.7]]) hold(x, TOP + y, 6.3, 0.95)
  // Between the horses, a small trident of gold; what of it is below their floor is gone.
  const staff = again(trident), small = staff().scale(0.24, 0.24, 0.24), p = small.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, p.getY(i)))
  put(hewn(small, null, 3), 0, TOP + 0.02, 6.87)

  // What fell, half in the sand: drums, a capital and the corner of the gable.
  const fallen = (x, z, up = 0.3) => { const at = V(x, 0, z).applyMatrix4(frame); return [x, floor(at.x, at.z) - base + up, z] }
  for (const [x, z, turn, h] of [[8.2, 3, 0.5, 3], [8.6, -3.4, 1.4, 2.4], [-8.4, 0.5, 2.2, 3.2], [-3, 10.6, 0.9, 2.6], [4.6, 11.2, 2.6, 1.9]]) {
    const at = fallen(x, z)
    put(drum(h, 0.62, 0.58), ...at, turn, Math.PI / 2)
    hold(x - Math.cos(turn) * h / 2, at[1], z + Math.sin(turn) * h / 2, 1)
  }
  put(capital(), ...fallen(8, 6.6, 0.75), 0.4, 2.5)
  for (const [up, thick, deep] of [[0.2, 0.22, 1.85], [0.37, 0.12, 2.05]]) put(hewn(block(1.594, thick, deep)), ...fallen(-7.9, 6, up), 0.7, 0.35)

  // The throne on two steps, its blocks here and its carvings in halves; beside it a trident of stone, as tall as the columns.
  const K = 1.3, Z = -3.2, seat = (w, h, d, x, y, z) => put(hewn(block(w, h, d, 0, 0, 0, 0.03).scale(K, K, K)), x * K, 2 + y * K, Z + z * K)
  parts.push(masonry(5.2, 0.5, 4.6, 0, 1.25, Z), masonry(4, 0.5, 3.4, 0, 1.75, Z))
  seat(1.84, 0.84, 1.92, 0, 0.42, -0.24)
  for (const s of [1, -1]) seat(0.32, 0.76, 1.58, s * 1.05, 0.38, -0.41)
  put(hewn(staff().scale(0.62, 0.62, 0.62)), -2.3, 5.1, Z + 0.4, 0, 0.05)
  for (const [x, y, z, r] of [[0, 1.7, 0, 2], [0, 3.6, -0.6, 1.5], [0, 5.4, -0.9, 1.3], [-2.4, 3.4, 0.4, 0.5], [-2.45, 5, 0.4, 0.5], [-2.5, 6.6, 0.4, 0.6], [-2.6, 8.6, 0.4, 0.9]]) hold(x, y, Z + z, r)

  const mesh = new Mesh(mergeGeometries(parts), carving()), throne = halves('throne', 0, 2, Z)
  mesh.name = 'temple'
  Object.assign(mesh.userData, { swap: 45, line: 3 })
  for (const half of throne) half.scale.multiplyScalar(K)
  const group = new Group().add(mesh, ...halves('pediment', 0, TOP, 6.65), ...throne)
  group.applyMatrix4(frame)
  return group
}

function vents() {
  const parts = chimneys.map(({ x, z, h, r }) => {
    const y = floor(x, z), lean = V(range(-0.4, 0.4), 0, range(-0.4, 0.4)), N = 14, knobs = rand() * 9
    for (let k = 0.4; k < h; k += 0.9) solid(V(x + lean.x * (k / h), y + k, z + lean.z * (k / h)), lerp(r * 1.5, r * 0.8, k / h))
    return sweep(Array.from({ length: N + 1 }, (_, i) => V(x + lean.x * (i / N), y - 0.4 + (h + 0.4) * Math.min(1, i / (N - 1)) - (i === N ? 0.5 : 0), z + lean.z * (i / N))),
      (t) => (t === 1 ? 0.12 : lerp(r * 1.7, r * 0.62, t ** 0.6) * (1 + 0.2 * Math.sin(t * 21 + knobs))), 13)
  })
  const mesh = new Mesh(mergeGeometries(parts), gouache({
    fixed: { uTone: tones('ink'), uRust: tones('shell'), uPale: tones('peach') },
    paint: /* glsl */ `
      float grit = noise(vWorld * vec3(2.4, 1.1, 2.4)), fine = noise(vWorld * 6.0);
      light += (fine - 0.5) * 0.4;
      col = mix(threeTones(uTone, light + 0.12), threeTones(uRust, light), edge(0.55, grit * 0.7 + fine * 0.3 + vGrow * 0.16));
      col = mix(col, threeTones(uPale, light), edge(0.74, vGrow + (fine - 0.5) * 0.4));
      // Heat shows at the mouth and through the cracks.
      float crack = 1.0 - edge(0.03, abs(noise(vWorld * 1.7 + 4.0) - 0.5));
      float hot = max(edge(0.92, vGrow), crack * smoothstep(0.25, 0.9, vGrow) * 0.7);
      glow = vec3(1.0, 0.42, 0.12) * hot * (0.55 + 0.2 * sin(uTime * 1.3 + vWorld.x));
    `,
  }))
  mesh.name = 'vents'
  return mesh
}

// Lies on its belly along x, head toward the way of the visitor.
function bones() {
  const L = 19, parts = [], y0 = (x) => floor(BONES[0] + x, BONES[1])
  const spine = (t) => { const x = lerp(-L / 2, L / 2 - 5, t); return V(x, y0(x) + 0.5 + 2.3 * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.72), Math.sin(t * 4) * 0.35) }
  for (let i = 0; i < 30; i++) {
    const t = i / 29, p = spine(t), r = lerp(0.14, 0.34, Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI * 0.7))
    parts.push(ball(r, p.x, p.y, p.z, 0.8, 1, 1, 9), sweep([p, V(p.x - r, p.y + r * 2.6, p.z)], (k) => r * 0.42 * (1.1 - k), 5))
  }
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    // A few ribs are broken or gone.
    if ((i * 7 + (s > 0 ? 3 : 0)) % 13 === 5) continue
    const t = 0.42 + i * 0.053, p = spine(t), w = 1.9 * Math.sin((i + 2.5) / 14 * Math.PI) ** 0.6, cut = (i * 5 + s) % 7 === 3 ? 0.6 : 1
    const path = [0, 0.25, 0.5, 0.75, 1].map((k) => { const a = k * cut * 2.5; return V(p.x - 0.7 * k * cut, Math.max(p.y - (1 - Math.cos(a)) * 1.35, y0(p.x) - 0.35), p.z + s * Math.sin(a * 0.86) * w) })
    parts.push(sweep(path, (k) => 0.15 * (1.1 - 0.6 * k), 6))
  }
  const h = L / 2 - 4.6, y = y0(h + 2) + 0.1
  parts.push(ball(1.25, h + 0.3, y + 1.35, 0, 0.95, 0.85, 1.15, 16))
  for (const s of [-1, 1]) {
    parts.push(sweep([V(h + 0.6, y + 1.7, s * 0.9), V(h + 2.6, y + 1.75, s * 0.75), V(h + 4.6, y + 1.1, s * 0.3), V(h + 5.8, y + 0.4, s * 0.05)], (t) => 0.36 - 0.24 * t, 8))
    parts.push(sweep([V(h, y + 0.4, s * 1.35), V(h + 1.8, y + 0.25, s * 1.9), V(h + 4, y + 0.2, s * 1.35), V(h + 5.7, y + 0.15, s * 0.35)], (t) => 0.27 - 0.14 * t, 8))
  }
  for (let x = -L / 2; x < L / 2; x += 1.3) solid(V(BONES[0] + x, y0(x) + 1.6, BONES[1]), 1.2)
  const mesh = new Mesh(mergeGeometries(parts), gouache({
    fixed: { uTone: tones('foam'), uOld: tones('sand'), uMoss: tones('moss') },
    paint: /* glsl */ `
      light += (noise(vWorld * vec3(3.0, 5.0, 3.0)) - 0.5) * 0.22 + 0.06;
      col = mix(threeTones(uTone, light), threeTones(uOld, light), 0.45);
      col = mix(col, threeTones(uMoss, light), edge(0.76, N.y * 0.35 + noise(vWorld * 1.6) * 0.75));
      glow = col * 0.1 + max(colonies(vWorld * 1.6) * 0.5, sparks(vWorld * 3.0, vWorld));
    `,
  }))
  mesh.position.set(BONES[0], 0, BONES[1])
  mesh.name = 'bones'
  return mesh
}

export const createDeep = () => new Group().add(temple(), vents(), bones())
