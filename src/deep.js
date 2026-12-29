// The deep past the ship: a drowned temple, warm chimneys and the bones of a whale. Nothing here is explained. The volcano behind the
// entrance is made here too.
import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Sphere } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { carving, halves } from './carvings.js'
import { gouache, shapeFirst, SIGHT, SOFT, tones } from './gouache.js'
import { ball, block, both, build, curve, grid, indexed, lathe, part, piece, sweep, V, withGrow } from './shapes.js'
import { BONES, bottom, chimneys, colliders, floor, LAMPS, random, templeFrame as frame, VOLCANO } from './world.js'

const { lerp, smoothstep } = MathUtils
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
  const parts = [], base = frame.elements[13]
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
  const [low, high] = [-0.8, 0.8].map((k) => fallen(-7.9 + Math.cos(0.7) * k, 6 - Math.sin(0.7) * k, 0)[1])
  for (const [up, thick, deep] of [[0.02, 0.22, 1.85], [0.19, 0.12, 2.05]]) put(hewn(block(1.594, thick, deep)), -7.9, (low + high) / 2 + up, 6, 0.7, Math.atan2(high - low, 1.6) + 0.1)

  // Lamps: a pearl that shines by itself, in a bowl of gold on a stand of marble. What they light is worked out in gouache.js.
  for (const [x, z, k] of LAMPS) {
    const y = z > 8 ? fallen(x, z, 0)[1] - 0.2 : 1
    for (const [g, kind] of [
      [lathe([[0.55, 0], [0.55, 0.16], [0.44, 0.22], [0.4, 0.32], [0.26, 0.46], [0.21, 1.3], [0.24, 1.42], [0.36, 1.5], [0.4, 1.6], [0.4, 1.7], [0, 1.72]], 14), 9],
      [lathe([[0.16, 1.68], [0.24, 1.76], [0.6, 1.92], [0.86, 2.22], [0.95, 2.26], [0.95, 2.34], [0.84, 2.34], [0.6, 2.06], [0, 1.94]], 20), 3],
      [ball(0.52, 0, 2.42, 0, 1, 1, 1, 16), 5],
    ]) put(hewn(g, kind === 5 ? () => 2 : null, kind).scale(k, k, k), x, y, z)
    for (let up = 0.4; up < 2.6; up += 0.7) hold(x, y + up * k, z, 0.55 * k)
  }

  // The throne on two steps, its blocks here and its carvings in halves; beside it a trident of stone, as tall as the columns.
  const K = 1.3, Z = -3.2, seat = (w, h, d, x, y, z) => put(hewn(block(w, h, d, 0, 0, 0, 0.03).scale(K, K, K)), x * K, 2 + y * K, Z + z * K)
  parts.push(masonry(5.2, 0.5, 4.6, 0, 1.25, Z), masonry(4, 0.5, 3.4, 0, 1.75, Z))
  seat(1.84, 0.84, 1.92, 0, 0.42, -0.24)
  for (const s of [1, -1]) seat(0.32, 0.76, 1.58, s * 1.05, 0.38, -0.41)
  put(hewn(staff().scale(0.62, 0.62, 0.62)), -2.3, 5.1, Z + 0.4, 0, 0.05)
  for (const [x, y, z, r] of [[0, 1.7, 0, 2], [0, 3.6, -0.6, 1.5], [0, 5.4, -0.9, 1.3], [-2.4, 3.4, 0.4, 0.5], [-2.45, 5, 0.4, 0.5], [-2.5, 6.6, 0.4, 0.6], [-2.6, 8.6, 0.4, 0.9]]) hold(x, y, Z + z, r)

  const mesh = shapeFirst(new Mesh(mergeGeometries(parts), carving())), throne = halves('throne', 0, 2, Z)
  mesh.name = 'temple'
  mesh.userData.folds = true
  for (const half of throne) half.scale.multiplyScalar(K)
  const group = new Group().add(mesh, ...halves('pediment', 0, TOP, 6.65), ...throne)
  group.applyMatrix4(frame)
  return group
}

// One pipe of a black smoker: crust in lumps and folds, ledges where hot water pooled, and a mouth one can look into. Its aGrow goes to 1 at
// the rim and to 2 down inside.
function pipe(foot, lean, h, r) {
  const SIDES = 16, up = Math.round(h * 5 + 6), pos = [], grow = [], index = [], a1 = range(0, 6), a2 = range(0, 6)
  const ledges = Array.from({ length: Math.floor(h / 1.3) }, () => [range(0.3, 0.86) * h, range(0, 6.28), range(0.4, 0.9)])
  const rim = [[1.06, 0.06, 1.05], [0.8, 0.02, 1.2], [0.62, -0.25, 1.6], [0.45, -0.7, 2]]
  for (let i = 0; i <= up + rim.length; i++) for (let j = 0; j <= SIDES; j++) {
    const [thin, over, deep] = rim[i - up - 1] ?? [1, 0, i / up], t = Math.min(1, i / up), a = (j / SIDES) * Math.PI * 2, y = t * h + over
    let wide = r * lerp(1.75, 0.6, t ** 0.55) * (1 + 0.11 * Math.sin(a * 3 + a1 + t * 3) + 0.07 * Math.sin(a * 7 + a2 - t * 9) + 0.1 * Math.sin(y * 2.7 + a1 + Math.sin(a + a2)))
    // Flat below and sloping above.
    for (const [at, way, big] of ledges) { const d = y - at; wide += r * big * 0.55 * (d < 0 ? Math.max(0, 1 + d * 5) : Math.exp(-d * 3.4)) * Math.max(0, 0.35 + 0.65 * Math.cos(a - way)) }
    pos.push(foot.x + lean.x * t * t + Math.sin(a) * wide * thin, foot.y + y, foot.z + lean.z * t * t + Math.cos(a) * wide * thin)
    grow.push(deep)
    if (i && j) { const b = i * (SIDES + 1) + j; index.push(b, b - 1, b - SIDES - 2, b, b - SIDES - 2, b - SIDES - 1) }
  }
  return build(pos, grow, index)
}
// What comes out of them: puffs that swell, drift and thin out on the way up.
const PUFFS = 8
function smoke(mouths) {
  const mesh = new InstancedMesh(ball(1, 0, 0, 0, 1, 1, 1, 14), gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    fixed: { uTone: tones('ink'), uPale: tones('stone') },
    vertexHead: 'varying float vLife;',
    move: /* glsl */ `
      float which = float(gl_InstanceID), life = fract(uTime * 0.075 + which / ${PUFFS.toFixed(1)} + floor(which / ${PUFFS.toFixed(1)}) * 0.37);
      vLife = life;
      p *= (0.7 + 2.9 * pow(life, 0.8)) * (1.0 + 0.14 * sin(position.y * 5.0 + which) * sin(position.x * 4.0 - which));
      p += vec3(sin(life * 6.0 + which * 0.4 - uTime * 0.2) * life * 1.3 + life * life * 3.5, life * 13.0 - 0.6, cos(life * 5.0 + which) * life);`,
    head: `varying float vLife; ${SOFT}`,
    paint: /* glsl */ `
      ${SIGHT}
      vec3 eye = cameraPosition - vWorld;
      float far = length(eye), fine = noise(vWorld * 9.0 - vec3(0.0, uTime * 0.9, 0.0));
      float billow = noise(vObj * 2.1 + vec3(0.0, -uTime * 0.2, vSeed * 9.0)) * 0.5 + noise(vWorld * 3.2 - vec3(0.0, uTime * 0.5, 0.0)) * 0.3 + fine * 0.2;
      // Torn at the edges, and more and more of it is gone the higher it gets. In front of the lens there is none.
      if (dot(N, eye / far) < 0.14 + 0.62 * vLife + (billow - 0.5) * 1.7 + smoothstep(5.0, 2.5, far)) discard;
      light += (billow - 0.5) * 1.3 + 0.05;
      // It takes the colour of the water as it thins out.
      col = mix(mix(soft3(uTone, light), soft3(uPale, light), 0.18 + 0.4 * vLife), behind(), smoothstep(0.15, 1.0, vLife) * 0.75);
      glow = vec3(1.0, 0.42, 0.12) * smoothstep(0.2, 0.0, vLife) * 0.6 * (1.2 - light);
    `,
  }), mouths.length * PUFFS), m = new Matrix4()
  for (let i = 0; i < mesh.count; i++) { const { x, y, z, r } = mouths[Math.floor(i / PUFFS)]; mesh.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z)) }
  // The shader carries them away from where they start.
  mesh.boundingSphere = new Sphere(V(mouths[0].x, mouths[0].y, mouths[0].z), 9)
  mesh.name = 'smoke'
  return mesh
}
// Smooth noise for shapes.
const rough = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }, ease = (f) => f * f * (3 - 2 * f)
function smooth(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k)
  const n = (a, b, c) => rough(i + a, j + b, k + c)
  return lerp(lerp(lerp(n(0, 0, 0), n(1, 0, 0), u), lerp(n(0, 1, 0), n(1, 1, 0), u), v), lerp(lerp(n(0, 0, 1), n(1, 0, 1), u), lerp(n(0, 1, 1), n(1, 1, 1), u), v), w)
}
const fbm = (x, y, z) => smooth(x, y, z) * 0.55 + smooth(x * 2.1, y * 2.1, z * 2.1) * 0.28 + smooth(x * 4.3, y * 4.3, z * 4.3) * 0.17
// The volcano: gullies down its sides, thick lobes of old lava around its foot, a torn rim, lowest on the side one arrives from, and the
// throat inside. aGrow: 0 at the foot, 1 at the rim, up to 2 down the throat. aShade: 0 along the bottom of a gully, 1 and -1 on the ridges
// beside it. aMore: how much lava that gully carries once it wakes up, see volcano.js. feet: where the gullies end, and how much they bring.
const ARRIVE = 0.1, GULLIES = 18
// The ground under it as a plane: how high over its foot in the middle, and how fast it climbs along x and along z.
const LIE = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), y = (bottom(VOLCANO.x + x * VOLCANO.wide, VOLCANO.z + z * VOLCANO.wide) - VOLCANO.foot) / 24
  return [y, (2 * y * x) / VOLCANO.wide, (2 * y * z) / VOLCANO.wide]
}).reduce((sum, v) => sum.map((s, k) => s + v[k]))
function cone() {
  const SIDES = 144, UP = 56, DOWN = 7, { wide: W, rim: RIM, high: H } = VOLCANO, shade = [], more = [], feet = []
  const swell = (a, t) => fbm(Math.sin(a) * 1.5 + 4, Math.cos(a) * 1.5 + 9, t * 1.1), across = (a, t, much) => a * GULLIES / 2 + much * 7 + t * 1.5, which = (at) => (Math.round(at / Math.PI) % GULLIES + GULLIES) % GULLIES
  const main = which(across(ARRIVE, 0.8, swell(ARRIVE, 0.8)))
  const mount = grid(UP + DOWN, SIDES, (u, v) => {
    const i = Math.round(u * (UP + DOWN)), a = v * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), t = Math.min(1, i / UP), inside = Math.max(0, i - UP) / DOWN
    const much = swell(a, t), at = across(a, t, much), id = which(at), side = Math.sin(at), deep = (1 - Math.abs(side)) ** 1.5, notch = Math.exp(-((Math.atan2(Math.sin(a - ARRIVE), Math.cos(a - ARRIVE)) / 0.42) ** 2))
    let r = lerp(W, RIM, t ** 0.52) * (1 + (much - 0.5) * 0.5 * (1 - t * 0.7)) - deep * 1.7 * (1 - t) * smoothstep(t, 0, 0.12)
    let y = H * t + (fbm(x * 2.6 + 1, z * 2.6 + 3, 7) - 0.45) * 2.6 * t ** 5 - notch * 1.5 * t ** 9 + (fbm(x * 9, z * 9, t * 12) - 0.5) * 0.75
    // The lobes end round and thick, not in a thin edge.
    if (i < 3) { r += [0.1, 0.2, 0][i]; y += [-0.9, 0.15, 0.3][i] } else y += 0.45 * (1 - smoothstep(t, 0.04, 0.3))
    if (inside) { r = RIM * (1 - inside * 0.94); y -= inside * 2.3 }
    shade.push(inside ? 0 : side)
    more.push(id === main ? 1 : rough(id, 3, 1) * 0.9)
    // The first ring over the sand.
    if (!feet[id] && Math.abs(side) < 0.25 && y > bottom(VOLCANO.x + x * r, VOLCANO.z + z * r) - VOLCANO.foot) feet[id] = [x * r, y, z * r, more.at(-1)]
    return V(x * r, y, z * r)
  }, true, (u) => { const i = Math.round(u * (UP + DOWN)); return i > UP ? 1 + (i - UP) / DOWN : i / UP })
  // Boulders that rolled down lie around its foot, half in the sand.
  const all = [mount, ...Array.from({ length: 18 }, (_, i) => {
    const a = i * 2.4 + rough(i, 1, 2) * 0.9, d = W * (0.93 + 0.27 * rough(i, 5, 2)), r = 0.35 + 1.1 * rough(i, 9, 4) ** 2, x = Math.sin(a) * d, z = Math.cos(a) * d, y = bottom(VOLCANO.x + x, VOLCANO.z + z) - VOLCANO.foot
    const g = ball(r, 0, 0, 0, 1, 0.8, 1, 9), p = g.attributes.position
    for (let k = 0; k < p.count; k++) { const s = 0.62 + 0.8 * fbm(p.getX(k) / r * 0.9 + i * 7, p.getY(k) / r * 0.9 + 3, p.getZ(k) / r * 0.9); p.setXYZ(k, p.getX(k) * s + x, p.getY(k) * s + y + r * 0.12, p.getZ(k) * s + z) }
    g.computeVertexNormals()
    if (r > 0.6) solid(V(VOLCANO.x + x, VOLCANO.foot + y + r * 0.12, VOLCANO.z + z), r * 0.8)
    g.attributes.aGrow.array.fill(0.1)
    shade.push(...Array(p.count).fill(0.8))
    more.push(...Array(p.count).fill(0))
    return g
  })]
  const whole = mergeGeometries(all)
  whole.setAttribute('aShade', new Float32BufferAttribute(shade, 1)).setAttribute('aMore', new Float32BufferAttribute(more, 1))
  whole.userData.feet = feet.filter(Boolean)
  return whole
}
// Black crust, rust and sulphur that ran down from the rim, and the white mats of what lives on it.
export const CRUST = {
  side: FrontSide, defines: { CARVED: '' },
  fixed: { uTone: tones('hide'), uCold: tones('ink'), uRust: tones('shell'), uSulphur: tones('yellow'), uPale: tones('sand') },
  vertexHead: 'attribute float aShade, aMore; varying float vShade, vMore;', move: 'vShade = aShade; vMore = aMore;', head: `varying float vShade, vMore; ${SOFT}`,
  paint: /* glsl */ `
    vec2 outward = normalize(vObj.xz);
    // px: how much of the rock one pixel covers. A line thinner than that would break into dots.
    float px = length(fwidth(vObj)), high = min(vGrow, 1.0), inside = smoothstep(1.0, 1.15, vGrow), low = 1.0 - abs(vShade);
    float broad = noise(vObj * 0.42), mid = noise(vObj * 1.9), fine = noise(vObj * 6.0), run = noise(vec3(outward * 7.0 + (broad - 0.5), high * 1.6)) * 0.55 + noise(vec3(outward * 19.0 + (mid - 0.5) * 0.8, high * 3.4)) * 0.45;
    // Light on the ridges, shade in the gullies, and layers of old lava one over the other.
    float layer = fract(high * 9.0 + (broad - 0.5) * 2.4 + (mid - 0.5) * 0.7), lip = smoothstep(0.80, 0.97, layer) * smoothstep(1.0, 0.975, layer);
    light += (mid - 0.5) * 0.36 + (fine - 0.5) * 0.3 + (run - 0.5) * 0.5 + 0.13 - 0.5 * low * low * (1.0 - high * 0.5) + lip * 0.26;
    col = mix(soft3(uCold, light + 0.04), soft3(uTone, light + 0.1), 0.25 + 0.65 * smoothstep(0.32, 0.62, broad * 0.7 + run * 0.3));
    // What ran down from the rim: rust in long tongues, sulphur over it, and the mats on every ledge.
    float rusty = run * 0.72 + mid * 0.14 + high * 0.34 - low * 0.05;
    col = mix(col, soft3(uRust, light), (0.5 * edge(0.60, rusty) + 0.5 * smoothstep(0.50, 0.72, rusty)) * 0.85);
    col = mix(col, soft3(uSulphur, light * 0.75) * vec3(1.0, 0.80, 0.55), (0.5 * edge(0.80, rusty + (mid - 0.5) * 0.3) + 0.5 * smoothstep(0.74, 0.9, rusty)) * 0.8);
    col = mix(col, soft3(uPale, light + 0.1), edge(0.7, pow(high, 6.0) * 0.4 + (mid + fine - 1.0) * 0.55 + max(N.y, 0.0) * 0.32));
    col *= 1.0 - 0.3 * smoothstep(0.0, 0.02, layer) * smoothstep(0.09, 0.02, layer);
    // The sand lies on its foot, deepest in the gullies.
    float sandy = 0.56 - 0.5 * (vObj.y - ${LIE[0].toFixed(3)} - dot(vObj.xz, vec2(${LIE[1].toFixed(4)}, ${LIE[2].toFixed(4)}))) + (mid - 0.5) * 1.1 + (fine - 0.5) * 0.4 + low * 0.45;
    col = mix(col, soft3(uPale, light * 0.7 + 0.2) * 0.72, 0.6 * edge(0.5, sandy) + 0.4 * smoothstep(0.1, 0.9, sandy));
    float thin = max(0.03, px * 1.6), crack = high > 0.55 ? smoothstep(thin, 0.0, abs(noise(vObj * vec3(1.3, 0.5, 1.3) + 4.0) + (mid - 0.5) * 0.12 - 0.5)) * 0.03 / thin * smoothstep(0.55, 0.98, high) : 0.0, beat = 0.75 + 0.25 * sin(uTime * 1.3 + vWorld.x);
    col *= 1.0 - 0.75 * max(inside, crack);
    glow = mix(vec3(1.0, 0.3, 0.06), vec3(1.0, 0.72, 0.3), max(smoothstep(1.2, 1.9, vGrow), crack * 0.4)) * max(inside, crack * 0.8) * beat + vec3(1.0, 0.36, 0.1) * 0.22 * smoothstep(0.9, 1.02, vGrow) * beat;
  `,
}
function vents() {
  const material = gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    fixed: { uTone: tones('hide'), uRust: tones('shell'), uSulphur: tones('yellow'), uPale: tones('sand') },
    head: SOFT,
    paint: /* glsl */ `
      float broad = noise(vWorld * vec3(1.5, 0.8, 1.5)), mid = noise(vWorld * 3.6), fine = noise(vWorld * 11.0), inside = smoothstep(1.02, 1.3, vGrow), high = min(vGrow, 1.0);
      light += (mid - 0.5) * 0.55 + (fine - 0.5) * 0.4 + 0.04;
      // Black crust, then rust, then sulphur where it is warm, then the white mats of what lives on it, on every ledge and around the mouth.
      col = soft3(uTone, light + 0.12);
      col = mix(col, soft3(uRust, light), smoothstep(0.44, 0.62, broad * 0.75 + mid * 0.25 + high * 0.1) * 0.85);
      col = mix(col, soft3(uSulphur, light * 0.8) * vec3(1.0, 0.82, 0.55), smoothstep(0.58, 0.72, noise(vWorld * 2.2 + 7.0) * 0.55 + mid * 0.25 + high * high * 0.2) * 0.75);
      col = mix(col, soft3(uPale, light + 0.12), smoothstep(0.62, 0.78, high * high * 0.5 + max(N.y, 0.0) * 0.34 + (mid + fine - 1.0) * 0.45));
      // Heat shows in the mouth, and through cracks that run up to it.
      float crack = smoothstep(0.03, 0.0, abs(noise(vWorld * vec3(4.2, 0.55, 4.2) + 4.0) + (mid - 0.5) * 0.12 - 0.5)) * smoothstep(0.35, 0.95, high) * smoothstep(0.4, 0.6, broad), beat = 0.75 + 0.25 * sin(uTime * 1.3 + vWorld.x);
      col *= 1.0 - 0.75 * max(inside, crack);
      glow = mix(vec3(1.0, 0.3, 0.06), vec3(1.0, 0.72, 0.3), max(smoothstep(1.5, 1.95, vGrow), crack * 0.4)) * max(inside, crack * 0.8) * beat + vec3(1.0, 0.36, 0.1) * 0.22 * smoothstep(0.85, 1.05, vGrow) * beat;
    `,
  }), all = new Group()
  const mount = Object.assign(new Mesh(cone(), gouache(CRUST)), { name: 'volcano', userData: { folds: 0.3 } })
  mount.position.set(VOLCANO.x, VOLCANO.foot, VOLCANO.z)
  const over = VOLCANO.foot + VOLCANO.high - 1
  all.add(mount, Object.assign(smoke([[0.3, -0.2, 0.75], [-0.7, 0.7, 0.6]].map(([x, z, r]) => ({ x: VOLCANO.x + x, y: over, z: VOLCANO.z + z, r }))), { name: 'volcano smoke' }))
  // Five to a cluster: a tall one with spires on its sides, and four low ones around it.
  for (let c = 0; c < chimneys.length; c += 5) {
    const parts = [], mouths = []
    chimneys.slice(c, c + 5).forEach(({ x, z, h, r }, i) => {
      const foot = V(x, floor(x, z) - 0.4, z), lean = V(range(-0.4, 0.4), 0, range(-0.4, 0.4)), tall = h + 0.4
      for (let k = 0.4; k < h; k += 0.9) solid(V(x + lean.x * (k / h), foot.y + 0.4 + k, z + lean.z * (k / h)), lerp(r * 1.5, r * 0.8, k / h))
      parts.push(pipe(foot, lean, tall, r))
      if (i < 3) mouths.push({ x: x + lean.x, y: foot.y + tall, z: z + lean.z, r: r * 0.6 })
      for (let k = 0; k < (i ? 1 : 4); k++) {
        const at = tall * (i ? 0.35 : 0.22 + k * 0.16), a = i * 2 + k * 2.2, out = r * lerp(1.75, 0.6, (at / tall) ** 0.55) * 0.95
        parts.push(pipe(foot.clone().add(V(Math.sin(a) * out + lean.x * (at / tall) ** 2, at, Math.cos(a) * out + lean.z * (at / tall) ** 2)), V(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12), range(0.7, 1.3), r * range(0.24, 0.36)))
      }
    })
    all.add(Object.assign(new Mesh(mergeGeometries(parts), material), { name: 'vents' }), smoke(mouths))
  }
  return all
}

// A bone along a curve, rounded at both ends. thick(t): half its width there, first along flat and then across it.
function bone(points, flat, thick, n = 10, sides = 7) {
  const line = curve(points, n), pos = [], grow = [], index = [], T = V(), A = V(), B = V()
  for (let i = 0; i <= n; i++) {
    const t = i / n, end = Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 12)), [a, b] = thick(t)
    T.copy(line[Math.min(n, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize()
    A.copy(flat).addScaledVector(T, -flat.dot(T)).normalize()
    B.crossVectors(T, A)
    for (let j = 0; j <= sides; j++) {
      const q = (j / sides) * Math.PI * 2, x = Math.cos(q) * a * end, y = Math.sin(q) * b * end, k = i * (sides + 1) + j, below = k - sides - 1
      pos.push(line[i].x + A.x * x + B.x * y, line[i].y + A.y * x + B.y * y, line[i].z + A.z * x + B.z * y)
      grow.push(Math.abs(t * 2 - 1))
      if (i && j) index.push(below - 1, below, k - 1, below, k, k - 1)
    }
  }
  return build(pos, grow, index)
}
// The bones of a whale on its belly along x, the skull toward the way of the visitor. Where ribs are gone one can swim under its back.
function bones() {
  const parts = [], sand = (x, z = 0) => floor(BONES[0] + x, BONES[1] + z), X = V(1, 0, 0), Z = V(0, 0, 1)
  // Its back, from the end of the tail to the neck: along x, over the sand, and to the side.
  const back = curve([[-10.8, 0.1, 1.1], [-8.6, 0.36, 0.35], [-6.2, 0.95, -0.15], [-3.8, 2.05, -0.15], [-1.4, 3.05, 0], [1.2, 3.45, 0.08], [3.2, 3.15, 0.04], [4.6, 2.2, 0], [5.35, 1.3, 0]], 33).map((p) => p.setY(p.y + sand(p.x, p.z)))
  back.forEach((p, i) => {
    const t = i / 33, size = 0.13 + 0.27 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.06)) ** 0.8, sides = t < 0.3 ? 8 : 12
    // Each reaches to the next one, or the whole back would hang in pieces.
    const ahead = back[Math.min(33, i + 1)].clone().sub(back[Math.max(0, i - 1)]), long = ahead.length() / (i % 33 ? 2 : 1)
    ahead.normalize()
    // A spool, a blade on its back that leans toward the tail, a wing to each side, and a small fork under the tail.
    const one = [
      lathe([[0, -0.5], [0.85, -0.5], [1, -0.4], [0.76, -0.12], [0.76, 0.12], [1, 0.4], [0.85, 0.5], [0, 0.5]].map(([r, h]) => [r * size, h * long]), sides).rotateZ(-Math.PI / 2),
      bone([[0, size * 0.5, 0], [-size * 0.35, size * 1.7, 0], [-size * 0.95, size * (2 + 1.5 * Math.sin(Math.PI * t)), 0]], X, (k) => [size * (0.42 - 0.1 * k), size * (0.16 - 0.05 * k)], 5, 6),
      ...both((s) => bone([[0, 0, s * size * 0.6], [-size * 0.15, size * 0.12, s * size * 1.7], [-size * 0.3, -size * 0.05, s * size * (1.9 + t)]], X, (k) => [size * (0.4 - 0.12 * k), size * 0.12], 5, 6)),
      ...(t < 0.4 && t > 0.08 ? [bone([[0, -size * 0.8, 0], [-size * 0.3, -size * 1.9, 0]], X, () => [size * 0.22, size * 0.1], 4, 5)] : []),
    ]
    for (const g of one) parts.push(g.rotateZ(Math.asin(ahead.y)).rotateY(-Math.atan2(ahead.z, ahead.x)).translate(p.x, p.y, p.z))
    if (i % 2 === 0) solid(V(BONES[0] + p.x, p.y, BONES[1] + p.z), Math.max(0.45, size * 1.6))
  })
  // The ribs hang from the back and end in the sand. Two pairs are gone, some are broken, and one lies next to them.
  for (let i = 0; i < 12; i++) for (const s of [1, -1]) {
    if (i === 5 || i === 6 || i * s === -9) continue
    const p = back[17 + i], wide = 0.72 + 0.28 * Math.sin(((i + 2) / 14) * Math.PI), down = p.y - sand(p.x, s * 2.2 * wide), broken = i * s === 8 || i * s === -2
    const path = [[0, -0.06, 0.24], [-0.05, 0.12, 0.8], [-0.2, -0.32, 1.7], [-0.45, -down * 0.45, 2.3], [-0.75, -down * 0.78, 2.22], [-1, -down * 1.06, 1.85]].slice(0, broken ? 4 : 6)
    for (const [x, y, z] of path.slice(2, 5)) solid(V(BONES[0] + p.x + x, p.y + y, BONES[1] + p.z + s * z * wide), 0.2)
    parts.push(bone(path.map(([x, y, z]) => [p.x + x, p.y + y, p.z + s * z * wide]), X, (t) => [0.13 + 0.05 * Math.sin(t * 3.2) - 0.03 * t, 0.075 - 0.02 * t], broken ? 9 : 13, 7))
  }
  parts.push(bone([[-0.4, sand(-0.4, 3) + 0.05, 3.1], [0.7, sand(0.7, 3.4) + 0.16, 3.5], [2, sand(2, 3.2) + 0.12, 3.2], [2.8, sand(2.8, 2.7) + 0.04, 2.7]], Z, () => [0.14, 0.07], 11, 7))
  // What is left of a flipper.
  for (const [k, [x, z]] of [[1.9, 2.9], [2.6, 3.05], [3.2, 2.85], [3.05, 3.4], [2.5, 3.6]].entries()) parts.push(bone([[x + 1, sand(x + 1, z) + 0.06, z], [x + 1 + (k ? 0.45 : 0.6), sand(x + 1.5, z) + 0.07, z + (k - 2) * 0.09]], Z, (t) => [(k ? 0.06 : 0.13) * (1 + Math.abs(t - 0.5)), 0.06], 6, 6))
  const geometry = mergeGeometries(parts), material = gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    fixed: { uTone: tones('foam'), uOld: tones('sand'), uMoss: tones('moss'), uRust: tones('horn') },
    vertexHead: 'attribute float aShade; varying float vShade;',
    move: 'vShade = aShade;',
    head: `varying float vShade; ${SOFT}`,
    paint: /* glsl */ `
      ${SIGHT}
      float fine = noise(vWorld * 15.0), mid = noise(vWorld * 4.3), broad = noise(vWorld * 1.3), hollow = 1.0 - vShade;
      light = light * mix(0.35, 0.95, vShade) - 0.02 + (fine - 0.5) * 0.08 + (mid - 0.5) * 0.18 + web * 0.2;
      // Ivory in the light, brown in the hollows and at the ends, where the bone is all pores.
      col = mix(soft3(uOld, light + 0.08), soft3(uTone, light), smoothstep(0.35, 0.8, light + (broad - 0.5) * 0.5));
      float ends = smoothstep(0.55, 1.0, vGrow + (mid - 0.5) * 0.7);
      col = mix(col, soft3(uRust, light + 0.1), min(0.8, hollow * 0.75 + 0.3 * ends + 0.35 * smoothstep(0.5, 0.75, broad * 0.6 + mid * 0.4)));
      col *= 1.0 - 0.35 * ends * smoothstep(0.42, 0.26, fine);
      // The long seams of the skull.
      float seam = noise(vWorld * vec3(0.9, 5.5, 5.5));
      col *= 1.0 - 0.4 * step(${(BONES[0] + 5.8).toFixed(1)}, vWorld.x) * (1.0 - smoothstep(0.0, 0.035, abs(seam - 0.5))) * smoothstep(0.4, 0.6, mid);
      float green = N.y * 0.3 + broad * 0.5 + mid * 0.25 + (fine - 0.5) * 0.3;
      col = mix(col, soft3(uMoss, light * 0.7 + (green - 0.75) * 0.9), smoothstep(0.76, 0.84, green) * 0.85);
      glow = col * 0.08 + max(colonies(vWorld * 1.6) * 0.5, sparks(vWorld * 3.0, vWorld));
      // What feeds on them shines at night: a film over the bone, thicker at its ends and in its hollows.
      glow += alive(vec3(0.05, 0.62, 0.52), vWorld) * (0.10 + 0.55 * smoothstep(0.42, 0.68, broad * 0.45 + mid * 0.55 + 0.16 * ends + 0.14 * hollow)) * (0.55 + 0.45 * fine);
    `,
  })
  geometry.setAttribute('aShade', new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(1), 1))
  const skull = halves('skull', 5.5, sand(8.4) - 0.12, 0)
  for (const half of skull) { half.material = material; half.rotation.y = Math.PI / 2 }
  for (const [x, y, r] of [[6, 1, 1.3], [7.4, 1, 1.35], [8.8, 0.6, 1.2], [10.2, 0.4, 0.9], [11.4, 0.25, 0.5]]) solid(V(BONES[0] + x, sand(x) + y, BONES[1]), r)
  const rest = Object.assign(new Mesh(geometry, material), { name: 'bones', userData: { folds: true } }), group = new Group().add(rest, ...skull)
  group.position.set(BONES[0], 0, BONES[1])
  return group
}

export const createDeep = () => new Group().add(temple(), vents(), bones())
