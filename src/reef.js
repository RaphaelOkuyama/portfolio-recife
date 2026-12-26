import {
  Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, FrontSide, Frustum, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry,
  MathUtils, Matrix4, Mesh, PlaneGeometry, QuadraticBezierCurve3, Quaternion, Sphere, SplineCurve, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { BED, bed, cover, FOOT, publish, SAND, stamp, survey, TURF } from './bed.js'
import { createCave, lip as caveLip, skylight } from './cave.js'
import { CORALS } from './corals.js'
import { build, lathe, sweep, V, withGrow } from './shapes.js'
import { gouache, SOFT, tones } from './gouache.js'
import { ledges } from './name.js'
import { arches, BONES, BURROWS, cave, caveDark, chimneys, colliders, current, DEN, edge, EDGE, floor, inShip, mounds, NAME_Z, NOTES, pathX, random, rockiness, SECRETS, SHIP, ship, STATION, TEMPLE, WIDE } from './world.js'

const { lerp, smoothstep } = MathUtils
const rand = random(29)
const range = (a, b) => a + rand() * (b - a)
const UP = new Vector3(0, 1, 0)
// A second dice, so one more shape does not change where everything else stands.
const late = random(61)
const among = (a, b) => a + late() * (b - a)

export function lumpy(geometry, amount) {
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  const g = mergeVertices(geometry, 1e-3)
  const p = g.attributes.position
  const shift = rand() * 50
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = Math.sin(x * 1.1 + shift) * Math.cos(y * 1.4 + shift) + 0.5 * Math.sin(z * 2.1 + x + shift)
    p.setXYZ(i, x + k * amount, y + k * amount * 0.7, z - k * amount)
  }
  g.computeVertexNormals()
  return withGrow(g, () => 0)
}

function staghorn() {
  const parts = []
  const DEPTH = 4
  const grow = (from, dir, length, radius, level) => {
    const bend = new Vector3(range(-1, 1), range(0, 0.8), range(-1, 1)).multiplyScalar(length * 0.16)
    const to = from.clone().addScaledVector(dir, length)
    const mid = from.clone().lerp(to, 0.5).add(bend)
    const last = level === DEPTH
    // One bent branch with a round tip, not a stack of prisms.
    parts.push(sweep(new CatmullRomCurve3([from, mid, to]).getPoints(5), (t) => radius * (lerp(1.05, 0.78, t) + 0.05 * Math.sin(t * 19 + level)), level < 3 ? 8 : 6, (level - 1) / DEPTH, level / DEPTH, last ? 3 : 2))
    if (last) return
    const n = level === 1 ? 4 : rand() < 0.45 ? 3 : 2
    const spin = rand() * 6.28
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * 6.28
      const next = dir.clone().multiplyScalar(0.75).add(new Vector3(Math.cos(a), 0.45, Math.sin(a)).multiplyScalar(0.72)).normalize()
      grow(to, next, length * range(0.68, 0.88), radius * 0.72, level + 1)
    }
  }
  grow(new Vector3(0, -0.2, 0), UP.clone(), 0.6, 0.17, 1)
  return mergeGeometries(parts)
}
const brain = () => {
  const g = lumpy(new IcosahedronGeometry(1, 9), 0.05)
  return withGrow(g.scale(1, 0.72, 1), (x, y) => y)
}
function sponges() {
  const parts = []
  for (let i = 0; i < 6; i++) {
    const h = range(0.8, 2.3), r = range(0.2, 0.32)
    const g = new LatheGeometry([[r * 0.6, -0.2], [r * 0.85, h * 0.4], [r, h * 0.85], [r * 1.14, h - 0.02], [r * 1.12, h + 0.05], [r * 0.98, h + 0.08], [r * 0.84, h + 0.03], [r * 0.7, h * 0.9], [r * 0.5, h * 0.4], [0, h * 0.35]].map(([x, y]) => new Vector2(x, y)), 18)
    const a = (i / 6) * 6.28, d = i ? 0.42 : 0
    g.rotateZ(-Math.cos(a) * d * 0.5).rotateX(Math.sin(a) * d * 0.5).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
    parts.push(withGrow(g, (x, y) => Math.max(0, y / (h + 0.08))))
  }
  return mergeGeometries(parts)
}
// Table coral: a short trunk opens into a shelf, scalloped where its branches end, with little fingers all over the top.
// fingers: how many; without them it is the lighter one, for afar. aMark: where on its shelf a point is, in parts of the radius.
function shelf(low, wide, turn, fingers) {
  const LOBES = 13, SIDES = 5, A = LOBES * (fingers ? (wide < 1 ? 3 : 4) : 2), pos = [], grow = [], mark = [], index = []
  const reach = (a) => 1.78 * wide * (1 + 0.07 * Math.sin(a * 3 + turn) + 0.05 * Math.sin(a * 5 + turn * 2)) * (1 - 0.1 * (1 - Math.abs(Math.sin(a * LOBES * 0.5)) ** 0.5))
  // From the middle of the top over the rim and back underneath to the foot: part of the radius, and height.
  const top = [[0, 1.1], [0.3, 1.1], [0.62, 1.15], [0.88, 1.24], [0.975, 1.275]], under = [[1, 1.24], [0.93, 1.16], [0.55, 1.0], [0.2, 0.72], [0.12, 0.35], [0.2, -0.3]]
  const rings = fingers ? [...top, ...under] : [top[0], top[2], top[4], under[0], under[2], under[3], under[5]]
  const point = (a, f, y) => { const r = reach(a) * f; return [Math.cos(a) * r, y * lerp(1, wide, 0.4) + Math.sin(a * 3 + turn) * f * f * 0.1 + low, Math.sin(a) * r] }
  rings.forEach(([f, y], i) => {
    for (let j = 0; j < A; j++) {
      const a = (j / A) * Math.PI * 2, q = i * A + j, w = i * A + ((j + 1) % A)
      pos.push(...point(a, f, y)); grow.push(f); mark.push(Math.cos(a) * f, Math.sin(a) * f)
      if (i < rings.length - 1) index.push(q, w, q + A, w, w + A, q + A)
    }
  })
  for (let i = 0; i < fingers; i++) {
    const f = 0.94 * Math.sqrt((i + 0.5) / fingers), a = i * 2.39996, k = top.findIndex(([t]) => t > f), [f0, y0] = top[k - 1], [f1, y1] = top[k]
    const [x, y, z] = point(a, f, lerp(y0, y1, (f - f0) / (f1 - f0))), r = 0.068 * wide ** 0.4, h = (0.09 + 0.025 * Math.sin(i * 7)) * wide ** 0.4, at = pos.length / 3
    for (let j = 0; j < SIDES; j++) {
      const b = a + (j / SIDES) * Math.PI * 2, foot = at + j * 2, next = at + ((j + 1) % SIDES) * 2, end = at + SIDES * 2
      pos.push(x + Math.cos(b) * r, y - 0.03, z + Math.sin(b) * r, x + Math.cos(b) * r * 0.72, y + h * 0.7, z + Math.sin(b) * r * 0.72); grow.push(f * 0.9, 0.94)
      index.push(next + 1, foot + 1, end, foot, foot + 1, next + 1, foot, next + 1, next)
    }
    pos.push(x, y + h, z); grow.push(1)
    for (let j = 0; j <= SIDES * 2; j++) mark.push(Math.cos(a) * f, Math.sin(a) * f)
  }
  return build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}
// Two storeys, the upper one off centre.
const table = (near = true) => mergeGeometries([shelf(0, 1, 0, near ? 84 : 0), shelf(0.62, 0.56, 2, near ? 28 : 0).translate(0.5, 0, -0.35)])
// Bubble anemone: every arm swells into a bulb below its tip.
function anemone() {
  const parts = [withGrow(lathe([[0.62, -0.25], [0.5, 0.1], [0.58, 0.3], [0.45, 0.36], [0, 0.34]], 18), () => 0)], along = [0, 0.28, 0.54, 0.72, 0.84, 0.94], wide = [0.062, 0.056, 0.05, 0.058, 0.08, 0.07]
  for (let i = 0; i < 52; i++) {
    const k = Math.sqrt((i + 0.5) / 52), a = i * 2.39996
    const out = new Vector3(Math.cos(a), 0, Math.sin(a))
    const h = range(0.75, 1.1) * lerp(1.1, 0.8, k)
    const path = along.map((t) =>
      out.clone().multiplyScalar(0.5 * k + t * t * k * 0.62).add(V(-out.z, 0, out.x).multiplyScalar(0.07 * t * Math.sin(t * 4 + i * 1.7))).setY(0.3 + h * (t - 0.32 * k * t * t)))
    parts.push(sweep(path, (t) => wide[Math.round(t * 5)], 8, 0, 1, 2))
  }
  return mergeGeometries(parts)
}
function ribbon(height, width, segments, wave) {
  const pos = [], grow = [], index = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const w = width * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * (1 + 0.22 * Math.sin(i * 2.1))
    const x = Math.sin(t * 5) * wave
    // A raised midrib gives the blade a lit side and a shaded side.
    pos.push(x - w, t * height, 0, x, t * height, w * 0.45, x + w, t * height, 0)
    grow.push(t, t, t)
    if (i < segments) {
      const a = i * 3
      for (const j of [0, 1]) index.push(a + j, a + j + 1, a + j + 3, a + j + 1, a + j + 4, a + j + 3)
    }
  }
  return build(pos, grow, index)
}
// Giant kelp: stems that climb to the light, and along them leaves with a ruffled edge, each held up by a float full of gas.
// Every leaf and every third of a stem has nine rings, so flat can thin them out. aMark: how far along its leaf a point is and how far
// across, from -1 to 1; 2 is a float.
function kelp() {
  const pos = [], grow = [], mark = [], index = [], floats = []
  const strip = (ring) => {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      const at = pos.length / 3, { p, t, along } = ring(i / 8, j - 1)
      pos.push(p.x, p.y, p.z); grow.push(t); mark.push(along, j - 1)
      if (i && j) index.push(at - 4, at - 3, at - 1, at - 3, at, at - 1)
    }
  }
  for (let s = 0; s < 5; s++) {
    const high = range(5, 8.5), turn = rand() * 6.28, x = range(-0.7, 0.7), z = range(-0.7, 0.7)
    const stem = (t) => V(x + Math.sin(t * 6 + turn) * 0.5 * t, t * high - 0.1, z + Math.cos(t * 5 + turn) * 0.5 * t)
    for (let k = 0; k < 3; k++) strip((q, side) => {
      const t = (k + q) / 3, a = turn + side * 2.1, r = 0.05 - 0.025 * t
      return { p: stem(t).add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), t, along: 0 }
    })
    for (let k = 0; k < 14; k++) {
      const t = 0.09 + k * 0.07, a = turn + k * 2.4, way = V(Math.cos(a), 0, Math.sin(a)), across = V(-way.z, 0, way.x), foot = stem(t)
      // Small ones low down, where they would only be in the way of others.
      const long = (0.7 + 0.95 * smoothstep(foot.y, 2, 4.2)) * (1 - 0.3 * smoothstep(t, 0.85, 1))
      strip((q, side) => {
        const wide = long * 0.18 * Math.sin(Math.PI * (0.1 + q * 0.88)), ruffle = side ? Math.sin(q * 11 + side * 1.3 + k) * 0.32 : -0.3
        return { p: foot.clone().addScaledVector(way, 0.13 + long * q * 0.85).addScaledVector(across, side * wide).add(V(0, long * (1.05 * q - 0.85 * q * q) + ruffle * wide, 0)), t, along: q }
      })
      // A pear that ends in the leaf it carries.
      floats.push(sweep([0, 0.07, 0.14, 0.23].map((d) => foot.clone().addScaledVector(way, d).add(V(0, d * d, 0))), (q) => [0.016, 0.062, 0.056, 0.012][Math.round(q * 3)], 6, t, t))
    }
  }
  const g = mergeGeometries([build(pos, grow, index), ...floats])
  while (mark.length < g.attributes.position.count * 2) mark.push(0, 2)
  return g.setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}
const clump = (n, spread, make) => mergeGeometries(Array.from({ length: n }, (_, i) =>
  make(i).rotateY(rand() * 6.28).translate(range(-spread, spread), -0.1, range(-spread, spread))))
// Sea fan: a sheet that opens from its foot and bends like a sail. The paint cuts its branches out. aMark: the angle, and how far from the foot.
const fan = () => {
  const pos = [], grow = [], mark = [], index = [], W = 14, H = 6
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
    const a = (i / W - 0.5) * 2.5, r = 0.03 + (j / H) * (2.4 - 0.78 * Math.abs(a)), x = Math.sin(a) * r, y = Math.cos(a) * r - 0.08, q = grow.length
    pos.push(x, y, Math.sin(x * 1.6) * 0.16 * y)
    grow.push(MathUtils.clamp(y / 2.3, 0, 1))
    mark.push(a, r)
    if (i < W && j < H) index.push(q, q + W + 1, q + 1, q + 1, q + W + 1, q + W + 2)
  }
  return build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}

// Red algae: flat fronds that keep forking, each blade leaving the way the one before it was going. Five rings to a blade, so flat can
// thin them out. aMark: how far along its blade a point is and how far across.
function bush() {
  const pos = [], grow = [], mark = [], index = []
  const blade = (foot, from, a, turn, size, level) => {
    const last = level === 3, w = 0.1 - level * 0.014, out = V(-Math.sin(turn), 0, Math.cos(turn)), long = size + (last ? w * 1.5 : 0)
    const way = V(Math.sin(a) * Math.cos(turn), Math.cos(a), Math.sin(a) * Math.sin(turn)), bend = new QuadraticBezierCurve3(foot, foot.clone().addScaledVector(from, size * 0.4), foot.clone().addScaledVector(way, long))
    ;(last ? [0, 0.4, 0.75, 0.93, 1] : [0, 0.25, 0.5, 0.75, 1]).forEach((q, i) => {
      const p = bend.getPoint(q), side = bend.getTangent(q).cross(out).multiplyScalar(w * (last ? [1, 0.95, 1, 0.72, 0.2] : [1, 0.82, 0.76, 0.86, 1.12])[i])
      for (const k of [-1, 0, 1]) {
        const at = pos.length / 3, { x, y, z } = p.clone().addScaledVector(side, k).addScaledVector(out, k ? 0 : w * 0.3)
        pos.push(x, y, z); grow.push((level + q) / 4); mark.push(q, k)
        if (i && k > -1) index.push(at - 4, at - 3, at - 1, at - 3, at, at - 1)
      }
    })
    if (!last) for (const s of [-1, 1]) blade(bend.v2, bend.getTangent(1), a * 0.7 + s * range(0.3, 0.55), turn + range(-0.3, 0.3), size * range(0.7, 0.9), level + 1)
  }
  for (let i = 0; i < 7; i++) blade(V(range(-0.2, 0.2), -0.1, range(-0.2, 0.2)), UP, range(-0.5, 0.5), rand() * 6.28, range(0.34, 0.5), 0)
  return build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}
// Ruffled leaves around a centre, the inner ones rolled like scrolls: sea lettuce when soft, cabbage coral when stiff.
// aMark: how far across its leaf a point is and how far up, in units of length.
const ruffle = (n, tall, open, waves) => () => mergeGeometries(Array.from({ length: n }, (_, i) => {
  const pos = [], grow = [], mark = [], index = [], A = 32, turn = i * 2.4, lean = open * (0.4 + (i / n) * 0.9), wide = range(0.8, 1.2)
  // The last ring is the lip: it rolls outward, so the edge has a thickness.
  const rings = [0, 0.3, 0.55, 0.77, 0.92, 1, 0.985]
  rings.forEach((t, r) => {
    for (let a = 0; a <= A; a++) {
      const k = (a / A - 0.5) * 2, long = t * Math.sqrt(1 - 0.75 * k * k), across = k * wide * Math.max(t, 0.3), way = turn + across / (0.35 + lean * long)
      const out = 0.1 + lean * long ** 0.85 + Math.sin(k * 4.5 * waves + i) * 0.15 * t * t + Math.sin(k * 7 * waves + i * 3) * 0.06 * t ** 4 + (r > 5 ? 0.04 : 0)
      pos.push(Math.cos(way) * out, tall * long ** 1.3 - 0.08, Math.sin(way) * out)
      grow.push(r > 5 ? 1 : t); mark.push(across, long * Math.hypot(lean, tall))
      if (r < rings.length - 1 && a < A) { const q = r * (A + 1) + a, w = q + A + 1; index.push(q, q + 1, w, q + 1, w + 1, w) }
    }
  })
  return build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}))
// Open polyps, each a cup with three sides out of which the shader cuts eight arms. list: the foot of each one, the way it looks and its
// aGrow. aMark: where on its polyp a point is, 0 on everything else.
function polyps(list, reach, wide) {
  const pos = [], grow = [], mark = [], index = []
  for (const [foot, way, t] of list) {
    const side = V(way.z + 0.01, 0, -way.x).normalize(), up = way.clone().cross(side).normalize(), q = grow.length
    pos.push(...foot.clone().addScaledVector(way, reach * 0.25).toArray()); mark.push(0, 0)
    for (let j = 1; j < 4; j++) {
      const c = Math.cos(j * 2.0944), s = Math.sin(j * 2.0944)
      pos.push(...foot.clone().addScaledVector(way, reach).addScaledVector(side, c * wide).addScaledVector(up, s * wide).toArray()); mark.push(c, s)
    }
    grow.push(t, t, t, t); index.push(q, q + 1, q + 2, q, q + 2, q + 3, q, q + 3, q + 1)
  }
  // Seen from behind as well, so what carries them can stay a shape drawn from the front alone.
  return build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2)).setIndex([...index, ...[...index].reverse()])
}
const bare = (g) => g.setAttribute('aMark', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
// A body with its polyps. The first group is the body, all that coarse keeps.
const flowered = (parts, ...open) => mergeGeometries([mergeGeometries(parts.map(bare)), polyps(...open)], true)
// Sea whips: rods that wind a little on their way up, with polyps all around them.
function whips() {
  const open = []
  const rods = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4, h = range(1.6, 3.2), d = range(0.35, 0.9)
    const at = (t) => V(Math.cos(a) * d * t ** 1.6 + Math.sin(t * 6 + i) * 0.07 * t, h * t - 0.15, Math.sin(a) * d * t ** 1.6 + Math.cos(t * 5 + i * 2) * 0.07 * t)
    for (let k = 0; k < h * 16; k++) { const t = 0.1 + (0.9 * k) / (h * 16); open.push([at(t), V(Math.cos(k * 2.4), 0.3, Math.sin(k * 2.4)), t * 0.9]) }
    return sweep(Array.from({ length: 9 }, (_, k) => at(k / 8)), (t) => 0.05 * (1 - 0.35 * t), 6, 0, 1, 2)
  })
  return flowered(rods, open, 0.1, 0.085)
}
// Christmas tree worms: out of each tube two little trees of feathers wound in a spiral, which duck when the fish comes near.
// aMark: how many turns up its tree a point is, and how far out.
const RINGS = 33
function worms() {
  const pos = [], grow = [], mark = [], index = [], tubes = []
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = i ? range(0.25, 0.5) : 0, h = range(0.35, 0.7), r = range(0.2, 0.3), x = Math.cos(a) * d, z = Math.sin(a) * d
    tubes.push(withGrow(lathe([[0.05, -0.2], [0.055, h * 0.7], [0.08, h], [0.05, h + 0.02], [0, h - 0.02]], 8), () => 0).translate(x, 0, z))
    for (const s of [-1, 1]) for (let j = 0; j < RINGS; j++) for (const k of [0.08, 0.6, 1]) {
      const t = j / (RINGS - 1), way = s * t * 19 + a, wide = r * 0.85 * (1 - t) ** 0.75 + 0.012, high = t * r * 2.4, at = pos.length / 3
      pos.push(x + s * 0.36 * high * Math.cos(a + 1) + Math.cos(way) * wide * k, h + 0.02 + high + k * k * wide * 0.45, z + s * 0.36 * high * Math.sin(a + 1) + Math.sin(way) * wide * k)
      grow.push(0.7 + 0.3 * k); mark.push(t * 3, k)
      if (j && k > 0.5) index.push(at - 4, at - 3, at - 1, at - 3, at, at - 1)
    }
  }
  const g = mergeGeometries([build(pos, grow, index), ...tubes])
  while (mark.length < g.attributes.position.count * 2) mark.push(0, 0)
  return g.setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}
// Low crust of polyps that spreads over the rock: short stalks that open into a disc with a raised brim.
// aMark: where on its disc a point is, in parts of the radius.
const crust = () => mergeGeometries(Array.from({ length: 11 }, (_, i) => {
  const a = i * 2.4, d = 0.24 * Math.sqrt(i), r = range(0.14, 0.24)
  const g = lathe([[0.72, -0.5], [0.76, 0.3], [0.97, 0.62], [1.02, 0.76], [0.9, 0.84], [0.5, 0.72], [0, 0.66]].map(([x, y]) => [x * r, y * r]), 14), p = g.attributes.position
  g.setAttribute('aMark', new Float32BufferAttribute(Array.from({ length: p.count * 2 }, (_, j) => (j % 2 ? p.getZ(j >> 1) : p.getX(j >> 1)) / r), 2))
  return withGrow(g.rotateZ(-0.35 * Math.cos(a) * d).rotateX(0.35 * Math.sin(a) * d).translate(Math.cos(a) * d, 0.02, Math.sin(a) * d), (x, y) => MathUtils.clamp(y / r, 0, 1))
}))
// Starfish: five plump arms, each bent its own way. aMark: how far along its arm a point is, and how far from the ridge.
function starfish() {
  const mark = [], arms = Array.from({ length: 5 }, (_, i) => {
    const bend = (x) => 0.32 * Math.sin(i * 2.4 + 1) * x * x
    const g = sweep([-0.04, 0.1, 0.2, 0.3, 0.4, 0.49, 0.56].map((x) => V(x, 0.07 + (i % 2) * 0.4 * x ** 3, bend(x))), (t) => 0.16 - 0.1 * t, 12, 0.5, 1, 3), p = g.attributes.position
    for (let v = 0; v < p.count; v++) mark.push(p.getX(v), p.getZ(v) - bend(p.getX(v)))
    return g.scale(1, 0.62, 1).rotateY((i / 5) * Math.PI * 2)
  })
  return mergeGeometries(arms).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
}
const urchin = () => mergeGeometries([
  withGrow(mergeVertices(new IcosahedronGeometry(0.24, 2).translate(0, 0.16, 0)), () => 0),
  ...Array.from({ length: 46 }, (_, i) => {
    const y = 1 - (i / 46) * 1.25, a = i * 2.4, k = Math.sqrt(1 - y * y), dir = new Vector3(Math.cos(a) * k, y, Math.sin(a) * k)
    return sweep([dir.clone().multiplyScalar(0.2), dir.clone().multiplyScalar(range(0.5, 0.72))].map((p) => p.setY(p.y + 0.16)), (t) => 0.026 * (1.1 - t), 3)
  }),
  // Short ones between them.
  ...Array.from({ length: 60 }, (_, i) => {
    const y = 0.97 - (i / 60) * 1.3, a = i * 2.4 + 1.2, k = Math.sqrt(1 - y * y), at = (r) => V(Math.cos(a) * k * r, y * r + 0.16, Math.sin(a) * k * r)
    return sweep([at(0.2), at(0.36 + 0.05 * Math.sin(i * 1.7))], (t) => 0.015 * (1.1 - t), 3)
  }),
])

// Cuts eight arms out of each cup that polyps made.
const OPEN = 'float open = length(vMark); if (open > 0.1 && open > 0.28 + 0.22 * abs(cos(atan(vMark.y, vMark.x) * 4.0))) discard;'
// Paint. kin: tones that some colonies of the species wear instead, and how many. thin: how much sun shines through.
// tone: how the three tones meet, 'soft3' for flesh. tip: tone the piece blends to as it grows. lit: colour it gives off at night, and where on the piece. deep: glows by day too, down where the sun does not reach.
// Small cups all over a stony surface, as painted wants them: a raised ring around a pit.
const CUPS = /* glsl */ `
  float cups(vec3 at) {
    vec3 c = floor(at), j = vec3(hash(c), hash(c + 17.0), hash(c + 31.0));
    float r = length(at - c - 0.35 - 0.3 * j);
    return mix(smoothstep(0.07, 0.2, r), 0.45, smoothstep(0.26, 0.34, r));
  }`
export const painted = (body, tip, { lit, kin = [body, 0], thin = 0, where = 'tip', flex = 0, extra = '', tipAt = 0.55, cups = 'noise(vObj * 21.0 + vSeed * 9.0)', vertexHead = '', head = '', move = '', deep = false, tone = 'threeTones' }) => gouache({
  flex, vertexHead, head, move, defines: { DODGES: '' },
  fixed: { uBody: tones(body), uKin: tones(kin[0]), uTip: tones(tip), uLit: { value: new Color(lit) } },
  paint: /* glsl */ `
    light += (vSeed - 0.5) * 0.12 + web * 0.4 + (vGrow - 0.4) * 0.16;
    light += (noise(vWorld * vec3(3.0, 7.0, 3.0)) - 0.5) * 0.16;
    float near = smoothstep(24.0, 9.0, distance(cameraPosition, vWorld));
    // Cups of the polyps, or veins on what is soft.
    if (near > 0.0) {
      // Past the palest tone more light would only hide them.
      light = mix(light, min(light, 0.9), near);
      float cup = ${cups};
      light += near * (0.17 * edge(0.64, cup) - 0.16 * (1.0 - edge(0.26, cup)));
    }
    float tip = edge(${tipAt.toFixed(2)}, vGrow + (noise(vWorld * 5.0) - 0.5) * 0.22);
    // Less light reaches down between the branches.
    light -= 0.2 * (1.0 - smoothstep(0.0, 0.45, vGrow));
    ${thin ? `light += ${thin.toFixed(2)} * uSunny * max(0.0, dot(normalize(vWorld - cameraPosition), uSun) + 0.35) * vGrow;` : ''}
    ${extra}
    vec3 base = ${kin[1] ? `fract(vSeed * 13.7) < ${kin[1].toFixed(2)} ? ${tone}(uKin, light) : ` : ''}${tone}(uBody, light);
    // No two colonies mix the paint quite the same.
    base *= 1.0 + (fract(vSeed * 29.3) - 0.5) * vec3(0.16, 0.10, -0.12);
    // Cool and deep at the foot, warm toward the light; and each corner of the bay leans to a hue of its own.
    base *= mix(vec3(0.80, 0.82, 1.04), vec3(1.10, 1.04, 0.95), smoothstep(0.0, 0.8, vGrow));
    base *= 1.0 + sin(vWorld.x * 0.09 + 2.0 * sin(vWorld.z * 0.05)) * vec3(0.10, -0.03, -0.08);
    col = mix(base, ${tone}(uTip, light), tip);
    glow = ${deep ? 'uLit * (0.6 + 0.4 * sin(uTime * 0.8 + vSeed * 40.0 + vGrow * 3.0)) * smoothstep(-20.0, -29.0, vWorld.y)' : 'alive(uLit, vWorld)'} * max(${where}, 0.09);
    ${body === 'moss' ? '' : 'glow = max(glow, sparks(vObj * 6.0, vWorld));'}
  `,
})

// Soft coral: a pale trunk whose branches end in clouds of polyps.
function cloud() {
  const parts = [], open = []
  const puff = (at, r) => {
    parts.push(withGrow(mergeVertices(new IcosahedronGeometry(r, 1).translate(at.x, at.y, at.z).deleteAttribute('normal').deleteAttribute('uv')), () => 1))
    for (let k = 0; k < 15; k++) {
      const y = 1 - (k + 0.5) / 8.5, s = Math.sqrt(1 - y * y), way = V(Math.cos(k * 2.4 + r * 90) * s, y, Math.sin(k * 2.4 + r * 90) * s)
      open.push([at.clone().addScaledVector(way, r * 0.92), way, 1])
    }
  }
  parts.push(sweep([V(0, -0.2, 0), V(0.03, 0.15, 0), V(0.04, 0.5, 0), V(0.02, 0.8, 0.02), V(0, 1.1, 0.03)], (t) => 0.17 - t * 0.09, 9, 0, 0.4))
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 0.45 + i * 0.085, d = 0.62 - i * 0.045
    const tip = V(Math.cos(a) * d, y + 0.34, Math.sin(a) * d)
    parts.push(sweep([V(0, y, 0), V(tip.x * 0.6, y + 0.1, tip.z * 0.6), tip], (t) => 0.06 - t * 0.025, 4, 0.2, 0.6))
    for (let k = 0; k < 3; k++) puff(tip.clone().add(V(range(-0.14, 0.14), range(-0.06, 0.14), range(-0.14, 0.14))), range(0.11, 0.18))
  }
  puff(V(0, 1.3, 0), 0.22)
  for (const g of parts) g.computeVertexNormals()
  return flowered(parts, open, 0.055, 0.12)
}
// Pillar coral: blunt fingers of uneven height.
const pillars = () => mergeGeometries(Array.from({ length: 8 }, (_, i) => {
  const a = i * 2.4, d = 0.23 * Math.sqrt(i), h = range(1.1, 2.1) * (1 - d * 0.6), r = range(0.15, 0.21)
  const foot = V(Math.cos(a) * d, -0.2, Math.sin(a) * d), top = V(Math.cos(a) * d * 1.7, h, Math.sin(a) * d * 1.7)
  return sweep([0, 0.25, 0.5, 0.75, 0.92].map((t) => foot.clone().lerp(top, t)), (t) => r * (0.87 + 0.13 * Math.sin(t * 14 + i)), 10, 0, 1, 3)
}))
// Pebbles and broken coral, so the sand is never empty.
const rubble = () => mergeGeometries(Array.from({ length: 7 }, (_, i) => {
  const a = i * 2.4, d = 0.3 * Math.sqrt(i) * range(0.8, 1.5), r = range(0.06, 0.17)
  return withGrow(mergeVertices(new IcosahedronGeometry(r, 1).deleteAttribute('normal').deleteAttribute('uv')).scale(range(0.9, 1.5), range(0.7, 1), 1).rotateY(a), (x, y) => 0.4 + y / r * 0.3)
    .translate(Math.cos(a) * d, r * 0.75, Math.sin(a) * d)
}).map((g) => (g.computeVertexNormals(), g)))

// The deep past the ship. Lantern coral: thin stalks that carry lights.
// The stems bow under ribbed bells that hang from them on threads. How high and how wide the rings of a bell are, from the top down.
// aMark: 1 at the top of a bell to 2 at its lip, and 0 on its ribs to 1 between them.
const BELL = [[0.95, 0], [0.86, 0.34], [0.52, 0.74], [0.05, 0.86], [-0.45, 0.8], [-0.85, 1], [-0.98, 0.92], [-1, 0]]
const lantern = () => mergeGeometries(Array.from({ length: 6 }, (_, i) => {
  const a = i * 2.4, h = among(1.3, 3), d = among(0.3, 0.8), at = (t) => V(Math.cos(a) * d * 1.25 * t ** 1.5, h * (t - 0.22 * t ** 5) - 0.15, Math.sin(a) * d * 1.25 * t ** 1.5)
  return mergeGeometries([
    bare(sweep([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), (t) => 0.05 - t * 0.03, 6, 0, 0.5)),
    ...[0.4, 0.55, 0.7, 0.85, 1].flatMap((t, k) => {
      // All of it sways with the spot of the stem it hangs from.
      const from = at(t), r = 0.15 - 0.055 * t, s = k % 2 ? 0.09 : -0.09, to = from.clone().add(V(-Math.sin(a) * s, -0.06 - r * 0.95, Math.cos(a) * s))
      const bell = sweep(BELL.map(([y]) => V(to.x, to.y + y * r, to.z)), (n) => BELL[Math.round(n * 7)][1] * r, 10, t / 2, t / 2)
      bell.setAttribute('aMark', new Float32BufferAttribute(BELL.flatMap((_, n) => Array.from({ length: 10 }, (_, j) => [1 + n / 7, j % 2])).flat(), 2))
      return [bell, bare(sweep([from, to.clone().add(V(0, r * 0.9, 0))], () => 0.012, 4, t / 2, t / 2))]
    }),
  ])
}))
// Giant tube worms, white tubes with a red plume that draws back when someone comes near, crowded around the warm chimneys.
// aMark: the middle of the tube each point belongs to.
const tubes = () => mergeGeometries(Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.4, d = 0.17 * Math.sqrt(i), h = among(1, 2.4) * (1 - d * 0.5), x = Math.cos(a) * d, z = Math.sin(a) * d
  const top = V(x * 1.9, h, z * 1.9), way = V(x * 0.9, 1, z * 0.9).normalize(), pos = [], grow = [], look = []
  // Three feathers around one stalk.
  for (let k = 0; k < 48; k++) {
    const side = V(Math.cos(i + (k % 3) * 2.1), 0, Math.sin(i + (k % 3) * 2.1)).cross(way).normalize().multiplyScalar(k % 2 ? 1 : -1)
    const t = Math.floor(k / 6) / 8, reach = 0.25 * Math.sin(Math.PI * (0.18 + t * 0.78)), root = top.clone().addScaledVector(way, t * 0.52 - 0.04)
    const out = side.clone().addScaledVector(way, 0.5).normalize().toArray()
    pos.push(...root.toArray(), ...root.clone().addScaledVector(way, 0.1).toArray(), ...root.clone().addScaledVector(side, reach).addScaledVector(way, 0.05 + reach * 0.8).toArray())
    grow.push(0.8, 0.8, 1)
    look.push(...out, ...out, ...out)
  }
  const plume = build(pos, grow, grow.map((_, k) => k)).setAttribute('normal', new Float32BufferAttribute(look, 3))
  const g = mergeGeometries([sweep([V(x, -0.2, z), V(x * 1.3, h * 0.35, z * 1.3), V(x * 1.6, h * 0.7, z * 1.6), top.clone().addScaledVector(way, -0.07), top], (t) => 0.07 + t * 0.02 + (t === 1 ? 0.035 : 0), 7, 0, 0.6), plume])
  return g.setAttribute('aMark', new Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [top.x, top.z]).flat(), 2))
}))
// Glass sponge: a vase of lace.
const glass = () => mergeGeometries(Array.from({ length: 3 }, (_, i) => {
  const a = i * 2.1, h = among(1, 2.1), r = among(0.22, 0.34), d = i ? 0.45 : 0
  return withGrow(lathe([[r * 0.3, -0.2], [r * 0.5, h * 0.2], [r, h * 0.6], [r * 0.9, h * 0.85], [r * 1.25, h]], 16), (x, y) => Math.max(0, y / h)).rotateZ(-Math.cos(a) * d * 0.5).rotateX(Math.sin(a) * d * 0.5).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
}))

// n: how many, over the first rocks and the sand between them. ship: more on the wreck.
// leafy: thin sheets and open tubes, seen from both sides. All others are closed.
// rim: more wherever the bay is emptiest, its outer rocks included. deep: the same past the ship. brink: along the edge of the wall, where the reef ends.
const KINDS = {
  staghorn: { far: 0.2, make: staghorn, n: 125, size: [0.9, 1.9], paint: () => painted('coral', 'peach', { lit: '#4FF0C4', kin: ['azure', 0.22], tipAt: 0.9, head: CUPS, cups: 'cups(vObj * 16.0)' }), solid: [1.1, 0.75] },
  brain: { far: 0.3, make: brain, n: 48, size: [0.6, 1.7], solid: [0.1, 0.9], paint: () => painted('moss', 'moss', { lit: '#4DFF9A', kin: ['kelp', 0.35], cups: '0.45', where: '1.0 - edge(0.2, maze)',
    // Valleys and ridges of one width that wander all over it: a surface that fills space in waves, cut by this one.
    extra: `vec3 q = vObj * 31.0 + noise(vObj * 2.2 + vSeed * 9.0) * 8.0;
      float maze = 0.5 + 0.36 * dot(sin(q), cos(q.yzx));
      light = min(light, 0.95) - 0.38 * (1.0 - edge(0.36, maze));`,
  }) },
  sponges: { far: 0.24, make: sponges, n: 64, ship: 5, size: [0.7, 1.5], paint: () => painted('peach', 'foam', { lit: '#FF8FB0', kin: ['anemone', 0.4], head: CUPS, cups: 'min(0.45, cups(vObj * vec3(8.0, 5.5, 8.0)))',
    extra: 'light -= 0.16 * (1.0 - edge(0.1, abs(fract(atan(vNormalW.x, vNormalW.z) * 2.6) - 0.5))); tip = edge(0.955, vGrow);' }), solid: [1, 0.6] },
  table: { far: () => table(false), make: () => table(), n: 44, size: [0.8, 1.7], paint: () => painted('lagoon', 'foam', { lit: '#55B8FF', kin: ['peach', 0.4], where: 'tip * 0.8',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;', extra: /* glsl */ `
    // Branches that leave the middle and fork, rings of growth across them, and a pale edge where it still grows.
    float out1 = length(vMark), rough = noise(vObj * 5.0 + vSeed * 9.0) - 0.5, way = atan(vMark.y, vMark.x) * 2.06901 + rough * 0.35;
    float gap = abs(fract(way * (out1 > 0.72 ? 4.0 : out1 > 0.36 ? 2.0 : 1.0)) - 0.5), ring = abs(fract(out1 * 4.2 + rough * 0.3) - 0.5);
    light += 0.36 * edge(0.19, gap) - 0.58 - 0.2 * (1.0 - edge(0.1, ring)) + 0.3 * smoothstep(0.86, 0.95, vGrow);
    tip = max(edge(0.945, out1 + rough * 0.05), edge(0.97, vGrow));` }) },
  anemone: { far: (g) => share(g, [...g.index.array.slice(0, -52 * 336), ...Array.from({ length: 52 }, (_, i) => halved(g.attributes.position.count - (52 - i) * 64, 8, [0, 2, 5, 7])).flat()]), near: 16, make: anemone, n: 70, ship: 5, size: [0.8, 1.6], paint: () => painted('anemone', 'foam', { lit: '#6BFFD0', kin: ['lagoon', 0.35], tipAt: 2, flex: 0.45, cups: '0.45', head: SOFT, tone: 'soft3',
    // Clear flesh: light gathers along the edges and in the bulb, with a pale ring below the tip.
    extra: `float rim = 1.0 - max(0.0, dot(N, normalize(cameraPosition - vWorld))), arm = smoothstep(0.02, 0.1, vGrow);
      light += arm * (0.35 * rim * rim - 0.1 + 0.16 * smoothstep(0.55, 0.8, vGrow));
      tip = arm * max(0.8 * (1.0 - smoothstep(0.012, 0.035, abs(vGrow - 0.79))), 0.4 * smoothstep(0.86, 1.0, vGrow) + 0.3 * rim * smoothstep(0.4, 0.8, vGrow));` }) },
  fan: { leafy: true, make: fan, n: 74, ship: 6, size: [0.8, 1.7], paint: () => painted('wine', 'coral', { lit: '#FF6F86', kin: ['ruby', 0.45], thin: 0.4, where: 'max(tip, core * 0.5)', cups: '0.45', flex: 0.3,
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;', extra: /* glsl */ `
    float r = vMark.y, px = fwidth(r), level = log2(max(r, 0.25) * 4.0), many = 3.3 * exp2(floor(level));
    // Each time a branch is twice as far out it forks: one line in the middle of a cell parts into two, which are the middles of the next.
    float cell = many * (vMark.x + (noise(vec3(vObj.xy * 1.7, vSeed * 9.0)) - 0.5) * 0.2 * smoothstep(0.1, 0.7, r)), u = fract(cell) - 0.5, fork = 0.25 * smoothstep(0.0, 0.7, fract(level));
    float off = abs(abs(u) - fork) * r / many, own = hash(vec3(floor(cell), sign(u), 3.0 + floor(level)));
    float wide = mix(0.034, 0.012, smoothstep(0.1, 1.3, r)) * (1.0 + 0.3 * near * sin(r * 80.0 + own * 6.0));
    // Bars from branch to branch, every gap at heights of its own.
    float gap = abs(u) < fork ? floor(cell) : floor(cell + 0.5) + 0.5, bar = abs(fract(r * 7.0 + hash(vec3(gap, 7.0, floor(level)))) - 0.5) / 7.0;
    float rim = (2.4 - 0.78 * abs(vMark.x)) * (0.78 + 0.2 * noise(vec3(vMark.x * 2.2, vSeed * 40.0, 0.0))) - 0.18 * own;
    // Never thinner than a point on the screen, or it would flicker from afar.
    if (r > rim || (off > max(wide, px * 0.6) && (bar > max(0.009, px * 0.45) || r > rim - 0.14))) discard;
    float core = 1.0 - min(1.0, off / wide);
    light += 0.2 * core - 0.06;
    tip = smoothstep(rim - 0.3, rim - 0.05, r);` }) },
  kelp: { leafy: true, far: (g) => flat(g, 9, [0, 4, 8], g.attributes.aMark.array.indexOf(2) >> 1), make: kelp, n: 108, size: [0.7, 1.3], paint: () => painted('kelp', 'lime', {
    lit: '#46D890', kin: ['moss', 0.3], thin: 0.45, flex: 1.5, cups: '0.45', vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', head: 'varying vec2 vMark;',
    // The leaves flutter, the ends more than the roots.
    move: 'vMark = aMark; p.y += aMark.x * aMark.x * 0.2 * sin(uTime * 1.4 - aMark.x * 2.2 + position.y * 2.3 + instanceMatrix[3].x);',
    // Wrinkles across the leaf, a pale rib along it, and floats the light shines through.
    extra: `
      float leaf = step(0.001, vMark.x) * step(vMark.y, 1.5), far = abs(vMark.y);
      light += leaf * (near * 0.09 * sin(vMark.x * 34.0 - far * 5.0) * smoothstep(0.1, 0.5, far) + 0.1 * (vMark.x - 0.4));
      tip = max(step(1.5, vMark.y), leaf * max(0.7 * smoothstep(0.7, 1.0, far), 0.5 * (1.0 - smoothstep(0.05, 0.14, far))));`,
    where: 'max(step(1.5, vMark.y) * 1.3, 0.7 * smoothstep(0.55, 0.95, fract(vGrow * 5.0 - uTime * 0.16 + vSeed)))',
  }) },
  grass: { leafy: true, far: (g) => flat(g, 6, [0, 3, 5]), make: () => clump(9, 0.5, () => ribbon(range(0.6, 1.4), 0.05, 5, 0.08)), n: 1500, light: true, size: [0.8, 1.6], paint: () => painted('moss', 'moss', { lit: '#5FE8A0', kin: ['lime', 0.3], thin: 0.35, where: 'edge(0.8, vGrow) * 0.6', flex: 0.35 }) },
  bush: { leafy: true, far: (g) => flat(g, 5, [0, 4]), make: bush, n: 230, patch: [7, 2.2], ship: 16, light: true, size: [0.8, 1.7], paint: () => painted('ruby', 'coral', { lit: '#FF6A78', thin: 0.4, where: 'tip * 0.6', flex: 0.5, tipAt: 0.8, cups: '0.45',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;',
    // A pale hem around every blade and a dark line along it.
    extra: 'light -= near * 0.2 * (1.0 - edge(0.12, abs(vMark.y))); tip = max(tip, near * 0.6 * edge(0.74, abs(vMark.y)));' }) },
  lettuce: { leafy: true, far: 0.22, make: ruffle(6, 0.75, 0.55, 2.3), n: 190, patch: [6, 1.8], ship: 16, light: true, size: [0.6, 1.3], paint: () => painted('lime', 'foam', { lit: '#8CFF9A', thin: 0.25, where: 'edge(0.9, vGrow)', flex: 0.3, cups: '0.45',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;',
    // Wrinkles that spread from the foot, and a thin edge full of light.
    extra: 'light += near * 0.17 * vGrow * sin(vMark.x / max(vGrow, 0.2) * 24.0 + noise(vObj * 4.0) * 4.0) + 0.45 * (vGrow - 0.85); tip = 0.6 * edge(0.965, vGrow);' }) },
  cabbage: { leafy: true, far: 0.24, make: ruffle(9, 0.8, 1.2, 1.4), n: 70, patch: [3, 2.6], ship: 4, size: [0.9, 1.9], solid: [0.4, 0.7], paint: () => painted('peach', 'foam', { lit: '#5AC8FF', kin: ['lagoon', 0.45], thin: 0.25,
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: /* glsl */ `varying vec2 vMark;
    // Polyps in rows, only on the inner side of a leaf: a raised ring around a pit.
    float polyps(vec2 at) {
      at.x += 0.5 * mod(floor(at.y), 2.0);
      float r = length(fract(at) - 0.5);
      return mix(smoothstep(0.08, 0.24, r), 0.45, smoothstep(0.3, 0.38, r));
    }`, cups: 'gl_FrontFacing ? polyps(vMark * 9.0) : 0.45',
    // Bands of growth, and a pale edge where it still grows.
    extra: `float rough = noise(vObj * 5.0 + vSeed * 9.0) - 0.5, band = abs(fract(vGrow * 4.4 + rough * 0.5) - 0.5);
      light -= 0.16 * (1.0 - edge(0.09, band)) + (gl_FrontFacing ? 0.13 : 0.2);
      tip = edge(0.968, vGrow + rough * 0.03);` }) },
  whips: { far: 0.2, make: whips, n: 84, patch: [4, 2.4], ship: 7, size: [0.7, 1.3], paint: () => painted('coral', 'peach', { lit: '#FF9A6B', kin: ['ruby', 0.4], flex: 0.55, tipAt: 0.93, cups: '0.45',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;', extra: `${OPEN} tip = max(max(tip, edge(0.12, open)), (1.0 - near) * 0.3);` }) },
  worms: { leafy: true, far: (g) => flat(g, RINGS, [0, 3, 6, 9, 12, 15, 18, 21, 24, 28, 32], RINGS * 30), make: worms, n: 120, patch: [5, 1.5], ship: 6, light: true, size: [0.8, 1.5], paint: () => painted('ruby', 'foam', { lit: '#7FE8FF', kin: ['azure', 0.5], thin: 0.3, cups: '0.45',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', head: 'varying vec2 vMark;',
    move: `vMark = aMark; float shy = 1.0 - smoothstep(1.8, 3.6, distance(instanceMatrix[3].xyz, uFish));
      p.y -= step(0.5, aGrow) * 0.42 * shy; p.xz *= 1.0 - 0.25 * shy;`,
    // Each tree is a comb of feathers, pale at its edge and along its stem.
    extra: `float comb = abs(fract(vMark.x * 24.0) - 0.5), plume = step(0.5, vGrow);
      if (near > 0.0 && vMark.y > 0.84 && comb > 0.3) discard;
      light += plume * (0.2 * vMark.y - near * 0.34 * (1.0 - edge(0.16, comb)));
      tip = mix(0.6, max(edge(0.8, vMark.y), 1.0 - edge(0.14, vMark.y)), plume);`, where: 'step(0.5, vGrow) * tip',
  }) },
  crust: { far: 0.14, make: crust, n: 260, patch: [6, 2], ship: 14, light: true, size: [0.8, 2.1], paint: () => painted('anemone', 'foam', { lit: '#FF86B4', kin: ['lime', 0.3], cups: '0.45', where: 'fringe',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;',
    // Folds that run to the mouth in the middle, and a pale fringe of short arms around the disc.
    extra: `float out1 = length(vMark), way = atan(vMark.y, vMark.x) * 0.159155, disc = step(0.6, vGrow);
      float fringe = disc * edge(0.7, out1) * (1.0 - 0.8 * edge(0.32, abs(fract(way * 14.0) - 0.5)));
      light += 0.06 - disc * (0.2 * edge(0.3, abs(fract(way * 9.0) - 0.5)) * (1.0 - edge(0.7, out1)) + 0.5 * (1.0 - edge(0.14, out1)));
      tip = fringe;`,
  }) },
  starfish: { far: 0.11, make: starfish, n: 46, patch: [2, 4], ship: 4, size: [0.8, 1.5], paint: () => painted('coral', 'peach', { lit: '#5FB4FF', kin: ['azure', 0.35], cups: '0.45',
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;',
    // Knobs along the ridge, smaller ones on both sides, and a hem of plates.
    extra: `float slim = 1.0 - vMark.x, off = abs(vMark.y);
      float ridge = length(vec2(fract(vMark.x * 14.0) - 0.5, off * 14.0)) / 14.0, side = length(vec2(fract(vMark.x * 18.0) - 0.5, (off - 0.085 * slim) * 18.0)) / 18.0;
      tip = max(1.0 - edge(0.024 * slim + 0.004, ridge), 1.0 - edge(0.015 * slim + 0.003, side));
      tip = max(tip, (1.0 - edge(0.3, N.y)) * edge(0.14, abs(fract(vMark.x * 24.0) - 0.5)));`,
  }) },
  urchin: { far: 0.16, make: urchin, n: 60, patch: [3, 1.6], ship: 4, size: [0.7, 1.4], paint: () => painted('wine', 'coral', { lit: '#4F8BFF', kin: ['whale', 0.4], cups: '0.45',
    // Half of them wear bands on their spines. On the shell, five double rows of dots.
    extra: `float row = abs(abs(fract(atan(vObj.x, vObj.z) * 0.79577) - 0.5) - 0.13);
      tip = vGrow < 0.01 ? (1.0 - edge(0.035, row)) * edge(0.2, abs(fract(vObj.y * 17.0) - 0.5)) : max(step(0.97, vGrow), step(0.5, fract(vSeed * 7.0)) * (1.0 - edge(0.18, abs(fract(vGrow * 3.6) - 0.5))));` }) },
  // New species go last: the ones above keep their places.
  cloud: { far: 0.22, make: cloud, n: 110, patch: [3, 2.2], ship: 8, size: [0.7, 1.35], paint: () => painted('anemone', 'foam', { lit: '#FF7FC0', flex: 0.35, tipAt: 2, kin: ['peach', 0.45],
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;',
    // Needles of lime shine through the skin of the trunk.
    cups: 'vGrow < 0.65 ? 0.45 + 0.3 * step(0.68, noise(vObj * vec3(44.0, 9.0, 44.0))) : 0.45',
    extra: `${OPEN} tip = edge(0.13, open); light -= near * 0.24 * step(0.7, vGrow) * (1.0 - tip); tip = max(tip, (1.0 - near) * 0.35 * step(0.7, vGrow));` }) },
  pillars: { far: 0.24, make: pillars, n: 60, patch: [2, 3], size: [0.8, 1.7], solid: [0.8, 0.6], paint: () => painted('lagoon', 'foam', { lit: '#5FE0FF', kin: ['lime', 0.45], tipAt: 0.97, head: CUPS, cups: 'cups(vObj * 10.0)' }) },
  rubble: { far: 0.09, make: rubble, n: 420, patch: [5, 4.5], sandy: true, light: true, size: [0.7, 1.7], paint: () => painted('sand', 'foam', { lit: '#3C6F8C', kin: ['anemone', 0.3], tipAt: 2 }) },
  lantern: { far: (g) => share(g, Array.from({ length: 6 }, (_, i) => [halved(i * 476, 6, [0, 2, 5]), ...[0, 1, 2, 3, 4].map((k) => halved(i * 476 + 36 + k * 88, 10, [0, 2, 5, 7]))]).flat(2)), near: 18, make: lantern, n: 0, deep: 120, patch: [4, 2.4], size: [0.8, 1.6], paint: () => painted('whale', 'jelly', { lit: '#58E6FF', kin: ['wine', 0.3], deep: true, flex: 0.3, tipAt: 2,
    vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', head: 'varying vec2 vMark;', cups: '0.45', where: 'tip * lamp',
    // The light sits low in the bell and shines between the ribs.
    extra: 'tip = step(0.9, vMark.x); float between = smoothstep(0.1, 0.55, vMark.y), lamp = mix(0.12, 0.25 + 0.6 * smoothstep(1.1, 1.8, vMark.x), between); light = mix(light, 0.3 + 0.45 * between, tip);' }) },
  tubes: { leafy: true, far: 0.16, make: tubes, n: 0, deep: 64, patch: [5, 2.6], warm: true, size: [0.7, 1.35], paint: () => painted('foam', 'ruby', { lit: '#FF3B52', deep: true, flex: 0.12, tipAt: 0.7, cups: '0.45', where: 'tip * (0.15 + 2.2 * max(0.0, vGrow - 0.8))',
    vertexHead: 'attribute vec2 aMark;',
    move: `float shy = step(0.7, aGrow) * (1.0 - smoothstep(1.7, 3.4, distance(instanceMatrix[3].xyz, uFish)));
      p.xz = mix(p.xz, aMark, shy * 0.75) + (1.0 - shy) * max(0.0, aGrow - 0.8) * 0.3 * vec2(sin(uTime * 1.3 + p.x * 9.0), cos(uTime * 1.1 + p.z * 9.0));
      p.y -= shy * 0.42;`,
    // Rings where the tube grew, and barbs that pale toward their ends.
    extra: 'light -= 0.14 * (1.0 - edge(0.1, abs(fract(vObj.y * 5.0 + noise(vObj * 6.0) * 0.6) - 0.5))) * step(vGrow, 0.65); light += 1.1 * max(0.0, vGrow - 0.8) - 0.1 * step(0.7, vGrow);' }) },
  glass: { leafy: true, make: glass, n: 0, deep: 64, patch: [3, 2.2], size: [0.8, 1.7], paint: () => painted('jelly', 'foam', { lit: '#8FD8FF', deep: true, tipAt: 0.94, where: 'max(tip, 0.16)', extra: `
    vec2 lace = fract(vec2(atan(vNormalW.x, vNormalW.z) * 3.5 + vObj.y * 4.0, atan(vNormalW.x, vNormalW.z) * 3.5 - vObj.y * 4.0)) - 0.5;
    if (max(abs(lace.x), abs(lace.y)) < 0.3 && vGrow < 0.93) discard;` }) },
}
// The same species again where the bay was bare.
for (const [name, rim, deep = 0, brink = 0] of [['staghorn', 46, 0, 24], ['brain', 18], ['sponges', 22, 14, 24], ['table', 16], ['anemone', 20], ['fan', 24, 26, 64], ['kelp', 42], ['grass', 420], ['bush', 80, 24, 42], ['lettuce', 60], ['cabbage', 24],
  ['whips', 26, 30, 36], ['worms', 30], ['crust', 80, 50, 42], ['starfish', 12, 8], ['urchin', 16, 8], ['cloud', 34, 22, 45], ['pillars', 20], ['rubble', 110, 130]]) Object.assign(KINDS[name], { rim, deep, brink })

const onSand = (tries) => {
  for (let i = 0; i < tries; i++) {
    const z = range(-16, 108) * WIDE
    const x = pathX(z) + (rand() < 0.5 ? -1 : 1) * range(3, 40 * WIDE)
    if (rockiness(x, z) < 0.2 && isFree(x, z)) return [x, z]
  }
  return null
}
const isFree = (x, z) => {
  if (Math.hypot(x, z + 3) < 11) return false
  const p = new Vector3(x, floor(x, z) + 1, z)
  return caveDark(p) === 0 && p.distanceTo(cave.mouth) > 11 && Math.hypot(x - SHIP.x, z - SHIP.z) > 18
}
const onRock = () => {
  const m = mounds[Math.floor(rand() * mounds.length)]
  const a = rand() * 6.28, d = Math.sqrt(rand()) * m.r * 0.98
  return [m.x + Math.cos(a) * d, m.z + Math.sin(a) * d]
}

// The same piece with far fewer triangles: points that share a small cube become one.
export function coarse(g, cell) {
  const p = g.attributes.position, grow = g.attributes.aGrow, mark = g.attributes.aMark, ids = new Map(), sum = [], index = []
  const at = Array.from({ length: p.count }, (_, i) => {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = (Math.round(x / cell) * 1024 + Math.round(y / cell)) * 1024 + Math.round(z / cell)
    if (!ids.has(key)) { ids.set(key, sum.length); sum.push([0, 0, 0, 0, 0, 0, 0]) }
    const s = sum[ids.get(key)]
    s[0] += x; s[1] += y; s[2] += z; s[3] += grow.getX(i); s[4]++
    if (mark) { s[5] += mark.getX(i); s[6] += mark.getY(i) }
    return ids.get(key)
  })
  for (let i = 0; i < (g.groups[0] ?? g.index).count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[g.index.getX(i + k)])
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  const light = build(sum.flatMap((s) => [s[0] / s[4], s[1] / s[4], s[2] / s[4]]), sum.map((s) => s[3] / s[4]), index)
  return mark ? light.setAttribute('aMark', new Float32BufferAttribute(sum.flatMap((s) => [s[5] / s[4], s[6] / s[4]]), 2)) : light
}

// The same for one heavy thing. Points that look another way or are painted apart stay apart, so nothing thin turns black and no paint
// runs into the next. line: the kind of paint of lines so thin that they would break; they stay as they are.
export function sparse(g, cell, line = -1) {
  const { position: p, normal: n, aPart: part } = g.attributes, N = p.count, cubes = new Map(), corners = new Map(), light = new BufferGeometry()
  // Which cube each point lies in, which of the new points it becomes, and in which cube those are.
  const cube = new Uint32Array(N), at = new Uint32Array(N), home = []
  for (let i = 0; i < N; i++) {
    const kind = part ? part.getX(i) : 0, key = kind === line ? 2 ** 30 + i : (Math.round(p.getX(i) / cell) * 1024 + Math.round(p.getY(i) / cell)) * 1024 + Math.round(p.getZ(i) / cell)
    let c = cubes.get(key)
    if (c === undefined) cubes.set(key, c = cubes.size)
    const look = (c * 8 + (n.getX(i) > 0) + 2 * (n.getY(i) > 0) + 4 * (n.getZ(i) > 0)) * 16 + kind
    let corner = corners.get(look)
    if (corner === undefined) { corners.set(look, corner = home.length); home.push(c) }
    cube[i] = c
    at[i] = corner
  }
  for (const [name, { array, itemSize: size, normalized }] of Object.entries(g.attributes)) {
    // All points of a cube meet in its middle, or the shape would come apart.
    const to = name === 'position' ? cube : at, count = to === cube ? cubes.size : home.length, sum = new Float32Array(count * size), many = new Uint32Array(count)
    for (let i = 0; i < N; i++) { many[to[i]]++; for (let k = 0; k < size; k++) sum[to[i] * size + k] += array[i * size + k] }
    const out = new array.constructor(home.length * size)
    for (let i = 0; i < home.length; i++) { const from = to === cube ? home[i] : i; for (let k = 0; k < size; k++) out[i * size + k] = sum[from * size + k] / many[from] }
    light.setAttribute(name, new BufferAttribute(out, size, normalized))
  }
  const old = g.index.array, index = []
  for (let i = 0; i < old.length; i += 3) {
    const a = at[old[i]], b = at[old[i + 1]], c = at[old[i + 2]]
    if (home[a] !== home[b] && home[b] !== home[c] && home[c] !== home[a]) index.push(a, b, c)
  }
  return light.setIndex(index)
}
// userData.swap: how far away the lighter shape takes over. Its cubes are two pixels wide there.
const lighter = new Map()
export function lighten(o) {
  const g = o.geometry
  if (!lighter.has(g)) lighter.set(g, sparse(g, (o.userData.swap * 0.0025) / o.matrixWorld.getMaxScaleOnAxis(), o.userData.line))
  o.userData.shapes = [g, lighter.get(g)]
}

// Another shape of the same points.
const share = (g, index) => { const light = new BufferGeometry(); Object.assign(light.attributes, g.attributes); return light.setIndex(index) }
// Of a sweep whose points begin at this one, these of its rings and every other side, beginning with the second.
const halved = (at, sides, rings) => rings.slice(1).flatMap((ring, k) => Array.from({ length: sides / 2 }, (_, j) => {
  const a = at + rings[k] * sides + j * 2 + 1, b = at + rings[k] * sides + ((j * 2 + 3) % sides), up = (ring - rings[k]) * sides
  return [a, b, a + up, b, b + up, a + up]
}).flat())
// Blades from afar: no fold down the middle, and bent only at these of their rings. end: where the blades end and something else begins.
function flat(g, rings, kept, end = g.attributes.position.count) {
  const index = []
  for (let at = 0; at < end; at += rings * 3) for (let i = 1; i < kept.length; i++) {
    const a = at + kept[i - 1] * 3, b = at + kept[i] * 3
    index.push(a, a + 2, b, a + 2, b + 2, b)
  }
  return share(g, index)
}

// Draws only the plants in sight. Far ones use a lighter shape and shrink into the fog instead of popping.
const plants = [], ground = []
const frustum = new Frustum(), sight = new Matrix4(), one = new Matrix4(), ball = new Sphere(), box = new Box3()
// Where the lighter shape takes over, sooner for small things, and where the haze hides the sand.
const FAR = 32, SMALL = 20, HAZE = 170, LOST = 130
const was = { at: new Vector3(Infinity), turn: new Quaternion(), zoom: 0, detail: 0 }
// From deep inside the cave the reef only shows through its mouth and the crack in its ceiling. way, half: where each opens, seen from the lens.
const HOLES = [[cave.mouth, cave.radius + 2.5], [skylight, 3]].map(([at, r]) => ({ at, r, way: new Vector3(), half: 0 }))
let buried = false, walls = null
function walled(x, y, z, r) {
  if (!buried) return false
  const a = x - cave.mouth.x, b = z - cave.mouth.z, along = a * cave.dx + b * cave.dz, l = was.at
  if (along > -r - 3 && along < cave.length + r + 3 && Math.hypot(a * cave.dz - b * cave.dx, y - cave.mouth.y) < cave.radius + r) return false
  const d = Math.hypot(x - l.x, y - l.y, z - l.z), wide = Math.asin(Math.min(1, r / d))
  return !HOLES.some(({ way, half }) => Math.acos(MathUtils.clamp(((x - l.x) * way.x + (y - l.y) * way.y + (z - l.z) * way.z) / d, -1, 1)) < half + wide)
}
// For what moves: where the lens is and whether it sees this ball. Each mover is called again whenever the lens has moved.
export const view = {
  at: was.at, movers: [],
  sees: (x, y, z, r) => frustum.planes.every(({ normal: f, constant }) => f.x * x + f.y * y + f.z * z + constant > -r - 1) && !walled(x, y, z, r),
}
// landmarks: groups of single things far apart, which drown in the haze as the sand does.
export function cullPlants(camera, detail, landmarks = []) {
  camera.updateMatrixWorld()
  // The list has some room around the view, so it holds until the lens moves a little.
  const zoom = camera.projectionMatrix.elements[5]
  if (camera.position.distanceTo(was.at) < 0.4 && camera.quaternion.angleTo(was.turn) < 0.015 && Math.abs(zoom - was.zoom) < 0.01 && was.detail === detail) return
  was.at.copy(camera.position)
  was.turn.copy(camera.quaternion)
  Object.assign(was, { zoom, detail })
  buried = caveDark(was.at) > 0.2
  // Its walls come first there, so what they hide costs nothing.
  if (walls) walls.renderOrder = buried ? -2 : 0
  for (const h of HOLES) { h.half = Math.asin(Math.min(1, h.r / h.way.copy(h.at).sub(was.at).length())); h.way.normalize() }
  frustum.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const { x, y, z } = camera.position, faces = frustum.planes
  // The fine sheet follows in whole steps, so its points never slide over the ground. From high up nobody sees the relief.
  bed.uFine.value.set(Math.round(x), Math.round(z), sheet.allowed && y - floor(x, z) < NEAR ? 1 : 0)
  sheet.mesh.visible = bed.uFine.value.z > 0
  // Beyond the haze the sand has the colour of the water.
  for (const { mesh, ball: b } of ground) mesh.visible = b.distanceToPoint(camera.position) < HAZE && !walled(b.center.x, b.center.y, b.center.z, b.radius)
  // By layer, because some of them are shown and hidden for reasons of their own.
  for (const group of landmarks) group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return
    const { shapes, swap } = o.userData, whole = shapes?.[0] ?? o.geometry
    if (!whole.boundingBox) whole.computeBoundingBox()
    const d = box.copy(whole.boundingBox).applyMatrix4(o.matrixWorld).distanceToPoint(camera.position), { center: c, radius } = box.getBoundingSphere(ball)
    o.layers.set(d < LOST && !walled(c.x, c.y, c.z, radius) ? 0 : 31)
    if (shapes) o.geometry = shapes[d > swap * detail ? 1 : 0]
  })
  for (const { mesh, far, all, balls, near: swap, reach, light, extra, kept } of plants) {
    // Weak devices draw every other blade.
    const step = light && detail < 0.7 ? 2 : 1, end = reach * detail
    const near = { mesh, out: mesh.instanceMatrix.array, n: 0, d: end }, distant = far && { mesh: far, out: far.instanceMatrix.array, n: 0, d: end }
    search: for (let i = 0; i < balls.length / 4; i += step) {
      const bx = balls[i * 4], by = balls[i * 4 + 1], bz = balls[i * 4 + 2], r = balls[i * 4 + 3]
      if (!r) continue
      const d = Math.sqrt((bx - x) ** 2 + (by - y) ** 2 + (bz - z) ** 2), grown = Math.min(1, (end - d) / (end * 0.2))
      if (grown <= 0) continue
      for (const { normal: f, constant } of faces) if (f.x * bx + f.y * by + f.z * bz + constant < -r - 0.5 - d * 0.03) continue search
      if (walled(bx, by, bz, r)) continue
      const to = distant && d > swap ? distant : near, a = i * 16, b = to.n++ * 16
      if (d < to.d) to.d = d
      for (let k = 0; k < 16; k++) to.out[b + k] = all[a + k] * (k < 12 ? grown : 1)
      if (extra) for (let k = 0; k < 4; k++) extra.array[b / 4 + k] = kept[i * 4 + k]
    }
    if (extra) extra.needsUpdate = true
    for (const to of [near, distant]) {
      if (!to) continue
      to.mesh.count = to.n
      to.mesh.visible = to.n > 0
      to.mesh.userData.near = to.d
      to.mesh.instanceMatrix.clearUpdateRanges()
      to.mesh.instanceMatrix.addUpdateRange(0, to.n * 16)
      to.mesh.instanceMatrix.needsUpdate = true
    }
  }
  for (const look of view.movers) look()
}
function plant(mesh, whole, rest) {
  const all = mesh.instanceMatrix.array.slice()
  // Nothing here moves, so where each one is gets worked out once.
  const balls = new Float32Array(all.length / 4)
  for (let i = 0; i < all.length; i += 16) {
    ball.copy(whole).applyMatrix4(one.fromArray(all, i))
    // Room for the sway and for leaning away from the fish.
    ball.center.toArray(balls, i / 4)
    balls[i / 4 + 3] = ball.radius && ball.radius + 1.9
  }
  plants.push({ mesh, all, balls, ...rest })
}

// A free spot on the planks for something this wide, away from the hatches, the wheel and the rail.
function onDeck(out, room) {
  for (;;) {
    const z = range(-8, 14), y = ship.height(z), x = range(-1, 1) * (ship.half(y, z) - room)
    if (Math.abs(z - 7) > room + 0.3 && Math.hypot(x, z - 10) > room + 0.9 && ship.hatches.every(([a, b]) => Math.hypot(x - a, z - b) > room + 2.2) && ship.finds.every(([a, , b]) => Math.hypot(x - a, z - b) > room + 1)) return inShip(x, y, z, out)
  }
}
// extra: a per-instance attribute of four numbers that has to move along with its instance. more: a lighter crowd and where it takes over.
export const thin = (mesh, radius, reach, extra = null, light = true, more) =>
  plant(mesh, new Sphere(new Vector3(), radius), { reach, light, extra, kept: extra?.array.slice(), ...more })
// The same crowd in a lighter shape, drawn after the near ones, so what they hide is never painted.
export const afar = (mesh, shape) => Object.assign(new InstancedMesh(shape, mesh.material, mesh.instanceMatrix.count), { count: 0, frustumCulled: false, renderOrder: 0.5, name: `${mesh.name}, far` })

// The octopus keeps its doorstep clear, and nothing hides the statue, the pearl or the cleaning station.
const kept = (x, z) => Math.hypot(x - DEN.x, z - DEN.z) > 5.4 && Math.hypot(x - STATION.x, z - STATION.z) > 2.4 &&
  [[SECRETS.statue, 10], [SECRETS.pearl, 6]].every(([[a, b], r]) => Math.hypot(x - a, z - b) > r)

// The twelve corals of corals.js grow in beds of six, a tall one at the heart. Two beds hold all of them, and the first two lie where
// every visitor passes. Others follow the path, sit on the side of each rock that looks at it, and one of each grows on the wreck.
const BEDS = [['carnation', 'sun', 'bubbles', 'torch', 'folds', 'mushroom'], ['lace', 'hammer', 'chalice', 'firework', 'zoas', 'button']]
// These stand on turf.
const LAWN = ['grass', 'kelp', 'lettuce']
// What a shape covers seen from above, as discs [x, half its height, z, radius]: one around it all, or three in a row for what is flat.
function covers(g) {
  const p = g.attributes.position, { min, max } = new Box3().setFromBufferAttribute(p), c = min.clone().add(max).divideScalar(2), wide = max.x - c.x, deep = max.z - c.z
  if (deep < wide * 0.6) return [-0.62, 0, 0.62].map((k) => [c.x + k * wide, c.y, c.z, Math.hypot(wide * 0.38, deep)])
  let r = 0
  // Kelp sways far above its neighbours: only its foot counts.
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 3.3) r = Math.max(r, Math.hypot(p.getX(i) - c.x, p.getZ(i) - c.z))
  return [[c.x, c.y, c.z, r]]
}
// Ground already given away, by square, so a new plant only looks at its neighbours.
function claims() {
  const SIDE = 2.5, squares = new Map(), low = (v) => Math.floor(v / SIDE)
  // The same ground in cells of half a unit, 1 where it is covered. Most places that are taken show it here at once.
  const SPAN = 640, covered = new Uint8Array(SPAN * SPAN), cell = (x, z) => (Math.floor(x * 2) + SPAN / 2) * SPAN + Math.floor(z * 2) + 100
  const clear = (key, x, z, r) => {
    const near = squares.get(key)
    if (near) for (const d of near) if ((x - d[0]) ** 2 + (z - d[1]) ** 2 < (r + d[2]) ** 2) return false
    return true
  }
  return {
    free([x, z, r]) {
      if (covered[cell(x, z)]) return false
      for (let i = low(x - r); i <= low(x + r); i++) for (let j = low(z - r); j <= low(z + r); j++) if (!clear(i * 1000 + j, x, z, r)) return false
      return true
    },
    take(d) {
      const [x, z, r] = d
      for (let i = Math.floor((x - r) * 2) / 2 + 0.25; i <= x + r; i += 0.5) for (let j = Math.floor((z - r) * 2) / 2 + 0.25; j <= z + r; j += 0.5) if (Math.hypot(i - x, j - z) < r) covered[cell(i, j)] = 1
      for (let i = low(x - r); i <= low(x + r); i++) for (let j = low(z - r); j <= low(z + r); j++) {
        const key = i * 1000 + j
        if (squares.has(key)) squares.get(key).push(d)
        else squares.set(key, [d])
      }
    },
  }
}
let garden = []
// What grows around the mouth of the cave, and how many. Few of the heavy ones: all of them are near the lens at once.
const MOUTH = Object.entries({ lace: 5, fan: 6, torch: 5, hammer: 3, sun: 5, anemone: 1, firework: 5, cloud: 6, carnation: 12, whips: 6, sponges: 8, folds: 12, zoas: 12, button: 12, mushroom: 13, crust: 30 })
function scatter(group) {
  const at = new Vector3(), q = new Quaternion(), tilt = new Quaternion(), normal = new Vector3(), m = new Matrix4(), scale = new Vector3(), spot = new Vector3(), aboard = ship.frame.clone().invert()
  const kinds = { ...KINDS, ...CORALS }, shapes = {}, prints = {}, planted = {}, spots = []
  for (const [name, kind] of Object.entries(kinds)) { shapes[name] = kind.make(); prints[name] = covers(shapes[name]); planted[name] = [] }
  // Blades of grass may lean on their neighbours.
  prints.grass[0][3] *= 0.5
  // First everyone says where it would like to grow. may: which other places would do.
  const wishes = [], ask = (name, x, z, s, may, turn, more) => wishes.push({ name, x, z, s, may, turn, ...more })
  const open = (x, z) => isFree(x, z) && kept(x, z) && Math.abs(x - pathX(z)) > 2.6 && edge(x, z) < 1.05
  const hearts = []
  for (let z = 12, side = -1; z < 148; z += 5.5, side = -side) hearts.push([pathX(z) + side * range(4.6, 7), z])
  for (const k of mounds) {
    const a = Math.atan2(range(-0.8, 0.8), Math.sign(pathX(k.z) - k.x))
    hearts.push([k.x + Math.cos(a) * k.r * 0.72, k.z + Math.sin(a) * k.r * 0.72])
  }
  hearts.forEach(([hx, hz], k) => BEDS[k % 2].forEach((name, i) => {
    const a = i * 1.2566 + k + range(-0.3, 0.3), d = i ? 2.3 : 0
    ask(name, hx + Math.cos(a) * d, hz + Math.sin(a) * d, range(...CORALS[name].size), open, rand() * 6.28, { first: true })
  }))
  for (const name of BEDS.flat()) ask(name, 0, 0, range(...CORALS[name].size) * 0.85, null, rand() * 6.28, { first: true })
  for (const [name, kind] of Object.entries(KINDS)) {
    let patch = null
    for (let i = 0; i < kind.n; i++) {
      let place
      if (name === 'grass') {
        // Meadows: a new patch now and then, blades around it.
        if (i % 45 === 0 || !patch) patch = onSand(60) ?? [0, 20]
        const r = 3.6 * Math.sqrt(rand()), a = rand() * 6.28
        place = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else if (name === 'kelp') {
        if (i % 6 === 0 || !patch) patch = onSand(60) ?? [20, 20]
        place = [patch[0] + range(-3, 3), patch[1] + range(-3, 3)]
        if (Math.abs(place[0] - pathX(place[1])) < 4) place[0] += 6
      } else if (kind.patch) {
        // Drifts of one species, as colonies grow.
        const [many, wide] = kind.patch
        if (i % many === 0 || !patch) patch = !kind.sandy && rand() < 0.8 ? onRock() : onSand(30) ?? onRock()
        const r = wide * Math.sqrt(rand()), a = rand() * 6.28
        place = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else place = rand() < 0.86 ? onRock() : onSand(30) ?? onRock()
      if (name !== 'grass' && name !== 'rubble') spots.push(...place)
      ask(name, ...place, range(...kind.size), open, rand() * 6.28)
    }
    // The wreck is a reef of its own: two in five on its deck, the rest around the hull and by the name.
    for (let i = 0; i < (kind.ship ?? 0); i++) {
      const s = range(...kind.size) * 0.85, side = rand() < 0.5 ? -1 : 1, turn = rand() * 6.28
      if (i % 5 < 2) ask(name, 0, 0, s, null, turn)
      else if (i % 5 === 4) ask(name, side * range(23, 30), NAME_Z + range(-11, 7), s, (x) => Math.abs(x) > 22.5, turn)
      else {
        inShip(side * range(7.4, 12), 0, range(-5, 17), at)
        ask(name, at.x, at.z, s, (x, z) => Math.abs(spot.set(x, SHIP.y, z).applyMatrix4(aboard).x) > 7 && ship.finds.length && Math.hypot(x - SHIP.x, z - SHIP.z) < 22, turn)
      }
    }
  }
  // The name is overgrown: on the shoulders of its letters, in their hollows and at their feet, never so tall that it hides the word.
  const SMALL_ONES = ['cloud', 'anemone', 'crust', 'staghorn', 'sponges', 'lantern', 'brain', 'whips', 'bush', 'worms']
  for (let i = 0; i < 150; i++) {
    const name = SMALL_ONES[i % SMALL_ONES.length], s = among(0.32, 0.72), p = ledges[Math.floor(late() * ledges.length)]
    if (i % 3) ask(name, 0, 0, s, null, late() * 6.28, { on: p })
    else ask(name, p.x + among(-1, 1), p.z + among(-2.6, 2.6), s * 0.8, (x, z) => Math.abs(z - p.z) > 1.3 && Math.abs(z - p.z) < 3, late() * 6.28)
  }

  // Of a dozen places, the one farthest from anything already growing.
  const barest = (free) => {
    let best, room = -1
    for (let n = 0; n < 12;) {
      const x = among(-0.9, 0.9) * EDGE.rx, z = EDGE.z + among(-0.9, 0.9) * EDGE.rz
      if (edge(x, z) > 0.9 || !free(x, z)) continue
      n++
      let near = Infinity
      for (let i = 0; i < spots.length; i += 2) {
        const dx = spots[i] - x, dz = spots[i + 1] - z, d = dx * dx + dz * dz
        // Already closer than the best place so far: no need to look further.
        if (d < near && (near = d) <= room) break
      }
      if (near > room) { room = near; best = [x, z] }
    }
    return best
  }
  const shallow = (x, z) => z < 172 && open(x, z)
  // The name, the chests, the writing, the temple and the bones stay in plain sight.
  const abyss = (x, z) => z > 158 && isFree(x, z) && kept(x, z) && edge(x, z) < 1 && !(Math.abs(x) < 26 && z > 194 && z < 230) && !(Math.abs(x - SECRETS.okuyama[0]) < 17 && Math.abs(z - SECRETS.okuyama[1]) < 10) &&
    Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) > 11 && !(Math.abs(x - BONES[0]) < 11 && Math.abs(z - BONES[1]) < 4.5)
  const lip = (x, z) => edge(x, z) < 1.06 && edge(x, z) > 0.88 && z < 205
  const along = () => { const a = among(0, 6.28), k = among(0.93, 1.05); return [Math.cos(a) * EDGE.rx * k, EDGE.z + Math.sin(a) * EDGE.rz * k] }
  for (const [zone, free] of [['rim', shallow], ['deep', abyss], ['brink', lip]]) for (const [name, kind] of Object.entries(KINDS)) {
    const [many, wide] = name === 'grass' ? [28, 3.4] : name === 'kelp' ? [6, 3] : kind.patch ?? [2, 2.4]
    let patch
    for (let i = 0; i < (kind[zone] ?? 0); i++) {
      if (i % many === 0) {
        const c = kind.warm && chimneys[Math.floor(late() * chimneys.length)]
        patch = c ? [c.x, c.z] : zone === 'brink' ? along() : barest(free)
      }
      const a = late() * 6.28, r = wide * Math.sqrt(late()), x = patch[0] + Math.cos(a) * r, z = patch[1] + Math.sin(a) * r
      ask(name, x, z, among(...kind.size), free, late() * 6.28)
      if (name !== 'grass' && name !== 'rubble') spots.push(x, z)
    }
  }

  // Then each one gets ground of its own, so none stands on another: the twelve and the big ones choose first, and whoever finds its
  // place taken moves to the nearest that is free, or grows smaller, or not at all. Grass fills what is left.
  const { free, take } = claims(), AIR = 0.05
  for (const { c, r, small } of colliders) if (!small && Math.abs(c.y - floor(c.x, c.z)) < r + 1) take([c.x, c.z, r * 0.85])
  // The broken bow lies among them.
  for (let z = 0; z < 8.5; z += 1.2) { at.set(0, 1, z).applyMatrix4(ship.bow); take([at.x, at.z, 4.6 * Math.sqrt(1 - (z / 9.5) ** 2)]) }
  // So do the bones of the whale.
  for (let x = -10; x < 13; x += 2) take([BONES[0] + x, BONES[1], 4])
  // Nothing hides a bottle with a message, nor stands before a moray.
  for (const [, x, z] of NOTES) take([x, z, 1.3])
  for (const { at: { x, z }, yaw } of BURROWS) take([x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8, 0.9])
  garden = []
  const size = ({ name, s, first }) => (first ? 1000 : name === 'grass' ? -1000 : 0) + prints[name][0][3] * s
  // Seen from above once it leans with the ground: its middle moves, and its height shows a little.
  const discs = (name, s, lean) => prints[name].map(([x, y, z, r]) => { at.set(x, y, z).applyMatrix4(m); return [at.x, at.z, r * s + y * s * lean + AIR] })
  const around = Array.from({ length: 110 }, (_, k) => [Math.cos(k * 2.4) * Math.sqrt(k), Math.sin(k * 2.4) * Math.sqrt(k)])
  const settle = ({ name, x, z, may, turn, on }, s) => {
    const step = Math.max(0.4, prints[name][0][3] * s * 0.55), wide = [x, z, prints[name].length > 1 ? 0.3 : prints[name][0][3] * s * 0.9]
    for (let k = 0; k < (name === 'grass' ? 24 : 110); k++) {
      if (may) {
        // A rough look first, because the slope of the ground takes longer to find out.
        wide[0] = x + around[k][0] * step; wide[1] = z + around[k][1] * step
        if (!free(wide) || !may(wide[0], wide[1])) continue
        spot.set(wide[0], 0, wide[1])
        normal.set(floor(spot.x - 0.5, spot.z) - floor(spot.x + 0.5, spot.z), 1, floor(spot.x, spot.z - 0.5) - floor(spot.x, spot.z + 0.5)).normalize().lerp(UP, name === 'kelp' ? 1 : 0.45).normalize()
        spot.y = floor(spot.x, spot.z) - 0.06
      } else { on ? spot.copy(on) : onDeck(spot, prints[name][0][3] * s); normal.copy(UP) }
      m.compose(spot, q.setFromAxisAngle(UP, turn).premultiply(tilt.setFromUnitVectors(UP, normal)), scale.setScalar(s))
      const ground = discs(name, s, Math.hypot(normal.x, normal.z))
      if (ground.every(free)) return ground
      if (on) return null
    }
    return null
  }
  for (const wish of wishes.sort((a, b) => size(b) - size(a))) {
    const { name, first, may } = wish, kind = kinds[name], least = kind.size[0] * 0.75
    let { s } = wish, ground = settle(wish, s)
    while (!ground && s > least) ground = settle(wish, s = Math.max(least, s * 0.72))
    if (!ground) continue
    if (name !== 'grass') ground.forEach(take)
    planted[name].push(m.clone())
    if (first) garden.push({ at: spot.clone(), s })
    if (LAWN.includes(name)) stamp(TURF, spot, 2.6, (a, _, b) => 1 - smoothstep(Math.hypot(a - spot.x, b - spot.z), 0.4, 2.6))
    if (kind.solid && may) colliders.push({ c: spot.clone().setY(spot.y + kind.solid[0] * s), r: kind.solid[1] * s, small: true })
  }
  // The mouth of the cave wears a garden of its own, up its sides and over the top. With a dice of its own, so nothing else moves.
  const own = random(73), ring = [], front = new Vector3(-cave.dx, 0, -cave.dz)
  for (const [name, many] of MOUTH) for (let i = 0; i < many; i++) {
    const s = lerp(...kinds[name].size, own()) * 0.75, r = prints[name][0][3] * s
    for (let tries = 0; tries < 40; tries++) {
      const fan = name === 'fan' || name === 'lace', { at: root, up, out } = caveLip(own() * (fan ? 0.2 : 0.95), lerp(0.12, 3.02, own()))
      if (ring.some((o) => o.root.distanceTo(root) < (o.r + r) * 0.6)) continue
      ring.push({ root, r })
      q.setFromUnitVectors(UP, up).multiply(tilt.setFromAxisAngle(UP, own() * 6.28))
      // Fans crown the rock and show their face to whoever arrives.
      if (fan) { up.lerp(out, 0.6).normalize(); at.crossVectors(up, front).normalize(); q.setFromRotationMatrix(m.makeBasis(at, up, spot.crossVectors(at, up))) }
      planted[name].push(m.compose(root, q, scale.setScalar(s)).clone())
      break
    }
  }
  for (const [name, kind] of Object.entries(kinds)) {
    const mesh = Object.assign(new InstancedMesh(shapes[name], kind.paint(), planted[name].length), { name, frustumCulled: false })
    planted[name].forEach((place, i) => mesh.setMatrixAt(i, place))
    if (!kind.leafy) mesh.material.side = FrontSide
    mesh.geometry.computeBoundingSphere()
    let far = null
    if (kind.far) {
      far = afar(mesh, kind.far.call ? kind.far(mesh.geometry) : coarse(mesh.geometry, kind.far))
      group.add(far)
    }
    plant(mesh, mesh.geometry.boundingSphere, { far, near: kind.near ?? (kind.light ? SMALL : FAR), reach: kind.reach ?? (kind.light ? 90 : 120), light: kind.light })
    group.add(mesh)
  }
}

// Layers of old sea floor, bent a little: the same lines in the shape of a rock and in its paint.
const strata = (x, y, z) => y * 0.9 + Math.sin(x * 0.31 + z * 0.23) * 0.7 + Math.sin(z * 0.53 - x * 0.17) * 0.35
// Rock and what grows on it, the same for mounds, arches and boulders. The cave has its own, see cave.js.
const GROWTH = { uRock: tones('rock'), uMoss: tones('moss'), uPink: tones('anemone'), uRuby: tones('wine'), uOrange: tones('coral'), uGold: tones('yellow') }
const CRAG = /* glsl */ `${SOFT}
  float strata(vec3 at) { return at.y * 0.9 + sin(at.x * 0.31 + at.z * 0.23) * 0.7 + sin(at.z * 0.53 - at.x * 0.17) * 0.35; }
  float grit(vec3 at) { return noise(at * vec3(2.3, 5.2, 2.3)) * 0.55 + noise(at * vec3(8.3, 13.1, 8.3)) * 0.45 - 0.5; }
  // Little cups that sit on rock, one to a cell: how far a point is from the middle of its own, and that one's dice.
  vec2 cups(vec3 at) {
    vec3 c = floor(at), j = vec3(hash(c), hash(c + 17.0), hash(c + 31.0));
    return vec2(length(at - c - 0.32 - 0.36 * j) / (0.17 + 0.14 * j.x), j.y);
  }
  // Spreads a crust where v is above 0, pale along the rim where it grows. soft: how wide its edge is.
  vec3 crust(vec3 c, vec3 t[3], float v, float light, float soft) {
    return mix(c, mix(soft3(t, light), t[2], 0.5 * (1.0 - smoothstep(0.02, 0.07, v))), smoothstep(0.0, soft, v));
  }
  // green: how much of it turf may cover. Its w is 1 on the cups that shine in the dark.
  vec4 crag(vec3 N, float light, float web, float green) {
    // Edges get as narrow as the lens is near, or they would be a blur right below it.
    float d = distance(cameraPosition, vWorld), near = smoothstep(28.0, 9.0, d), close = smoothstep(11.0, 5.0, d), soft = min(0.025, 0.0022 * d + 0.002), shade = smoothstep(0.55, 0.25, light);
    float torn = 0.0, bump = 0.0, dab = 0.0, bed = strata(vWorld), wide = noise(vWorld * 0.42 + 20.0);
    if (near > 0.0) { torn = grit(vWorld); bump = (torn - grit(vWorld + uSun * 0.07)) * 0.9 * near; torn *= near; }
    // From close by, flecks where the grain catches the light and pits between them.
    if (close > 0.0) {
      float grain = noise(vWorld * 15.0) * 0.55 + noise(vWorld * 34.0) * 0.45 - 0.5;
      torn += grain * 0.45 * close;
      dab = (smoothstep(0.06, 0.1, grain) * 0.14 - smoothstep(-0.07, -0.11, grain) * 0.17) * close;
    }
    // Where two layers meet: a dark groove, and the lip of the lower one, which catches the light.
    float rung = fract(bed + torn * 0.12), joint = 1.0 - smoothstep(0.0, 0.11, min(rung, 1.0 - rung)), lip = smoothstep(0.62, 0.86, rung) * (1.0 - joint);
    // Each layer has its own tone, and bumps are lighter where they look at the sun.
    light += (hash(vec3(floor(bed + torn * 0.12), 2.0, 5.0)) - 0.5) * 0.22 + torn * 0.16 + bump - joint * 0.3 + lip * 0.14 + web * 0.3 + 0.2 * max(0.0, -N.y);
    vec3 c = soft3(uRock, light);
    c = mix(c, soft3(uMoss, light - 0.05) * (0.86 + 0.4 * wide), smoothstep(0.0, soft * 2.0, N.y * 0.5 + noise(vWorld * 0.7) * 0.55 + torn * 0.25 - 0.62) * green);
    // Pink and red in the open, orange where the sun does not reach.
    c = crust(c, uPink, wide - 0.74 + torn * 0.3, light, soft);
    c = crust(c, uRuby, 0.24 - wide + torn * 0.3, light, soft);
    c = crust(c, uOrange, shade * 0.3 + noise(vWorld * 1.1 + 40.0) - 0.97 + torn * 0.3, light + 0.08, soft);
    c *= 1.0 + dab;
    if (near <= 0.0) return vec4(c, 0.0);
    vec2 cup = cups(vWorld * 2.1);
    float on = (1.0 - smoothstep(0.85, 1.0, cup.x)) * step(0.4, cup.y) * smoothstep(0.5, 0.56, noise(vWorld * 0.55 + 50.0)) * near, mouth = smoothstep(0.55, 0.3, cup.x);
    vec3 body = mix(soft3(uPink, light + 0.25), soft3(uGold, light + 0.3), shade);
    return vec4(mix(c, mix(body, body * 0.45, mouth), on), on * shade * (1.0 - 0.6 * mouth));
  }`
const stone = () => gouache({
  side: FrontSide,
  head: CRAG,
  fixed: GROWTH,
  paint: /* glsl */ `
    vec4 made = crag(N, light, web, 1.0);
    // Only the holes of the morays have an inside.
    col = made.rgb * (1.0 - 0.97 * vGrow);
    glow = (colonies(vWorld) * NIGHT * 0.5 + alive(uGold[1], vWorld) * made.w) * (1.0 - vGrow);
  `,
})
// Weathers a smooth rock that already stands in its place: each layer sticks out its own way, with a groove between one and the next.
function weathered(mesh, deep) {
  const { position, normal } = mesh.geometry.attributes, p = new Vector3(), n = new Vector3()
  mesh.updateMatrixWorld()
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld), bed = strata(x, y, z), layer = Math.floor(bed)
    const out = (Math.abs(Math.sin(layer * 12.9898) * 43758.5453) % 1) * 0.9 - 0.45 - smoothstep(Math.abs(bed - layer - 0.5), 0.3, 0.5)
    p.fromBufferAttribute(position, i).addScaledVector(n.fromBufferAttribute(normal, i), out * deep)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  mesh.geometry.computeVertexNormals()
}
// Half a ring of rock, thicker at its feet.
function arch(R) {
  const g = new TorusGeometry(R, 1.5, 28, R * 9, Math.PI), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.35 * Math.cos(a) ** 6, x = Math.cos(a) * R, y = Math.sin(a) * R
    p.setXYZ(i, x + (p.getX(i) - x) * k, y + (p.getY(i) - y) * k, p.getZ(i) * k)
  }
  return lumpy(g, 0.35)
}
// A rock with a hole, out of which a moray looks along +z. aGrow: how deep in the hole a point lies. own: no two are alike.
function burrow(own) {
  // Turned round its axis: from the back over the crown and the rim, then down to the end of the hole.
  const outline = new SplineCurve([[0, -2.4], [0.9, -2.2], [1.3, -1.6], [1.36, -0.9], [1.18, -0.3], [0.88, 0.05], [0.62, 0.1], [0.46, -0.04], [0.42, -0.28], [0.38, -0.5], [0.22, -0.62], [0, -0.65]].map(([r, z]) => new Vector2(r, z)))
  const g = mergeVertices(new LatheGeometry(outline.getPoints(30), 30).deleteAttribute('uv').deleteAttribute('normal').rotateX(Math.PI / 2)), p = g.attributes.position
  withGrow(g, (x, y, z) => (Math.hypot(x, y) < 0.5 && z > -1 ? smoothstep(-z, 0, 0.45) : 0))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), out = smoothstep(Math.hypot(x, y), 0.4, 1.1)
    const k = 1 + (Math.sin(x * 2.1 + own) * Math.cos(y * 2.4 + own * 1.7) + 0.5 * Math.sin(z * 2.9 + x + own * 2.3)) * (0.05 + 0.15 * out)
    p.setXYZ(i, x * k * (1 + 0.22 * out), y * k, z)
  }
  g.computeVertexNormals()
  return g
}

// Splits the floor in squares that share its vertices, so what is behind the camera is skipped.
function tiles(g, material) {
  const group = new Group(), at = g.attributes.position, squares = new Map(), p = new Vector3()
  const order = g.index.array, xyz = at.array
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i], key = Math.floor(xyz[a * 3] / 38) * 1000 + Math.floor(xyz[a * 3 + 2] / 40)
    let square = squares.get(key)
    if (!square) squares.set(key, square = [])
    square.push(a, order[i + 1], order[i + 2])
  }
  for (const index of squares.values()) {
    const part = new BufferGeometry()
    Object.assign(part.attributes, g.attributes)
    part.setIndex(index)
    const box = new Box3()
    for (const i of index) box.expandByPoint(p.fromBufferAttribute(at, i))
    part.boundingSphere = box.getBoundingSphere(new Sphere())
    const mesh = Object.assign(new Mesh(part, material), { userData: { noShade: true }, renderOrder: 1 })
    ground.push({ mesh, ball: part.boundingSphere })
    group.add(mesh)
  }
  return group
}

// Ambient occlusion worked out once per grid point, from everything solid standing on the floor.
function darkenFeet() {
  for (const { c, r } of [...colliders, ...garden.map(({ at, s }) => ({ c: at, r: s * 0.6 }))]) stamp(FOOT, c, r + 1.7, (x, y, z) => 1 - smoothstep(Math.hypot(x - c.x, y - c.y, z - c.z), r * 0.7, r + 1.7))
}

// Half the width of the fine sheet, and what is allowed to show it. Wider or finer costs more than it shows: tiny triangles are
// the slowest thing there is to smooth.
const NEAR = 10, sheet = { mesh: null, allowed: true }
function sand() {
  survey()
  const g = new PlaneGeometry(SAND.x * 2, SAND.z1 - SAND.z0, SAND.x * 2, SAND.z1 - SAND.z0).rotateX(-Math.PI / 2).translate(0, 0, (SAND.z0 + SAND.z1) / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, cover[i * 4])
  g.computeVertexNormals()
  g.deleteAttribute('uv')
  const look = (move) => gouache({
    side: FrontSide,
    uniforms: bed, vertexHead: `${BED} varying vec2 vTile;`, move: `${move} vTile = tileAt(p);`, head: `${BED} varying vec2 vTile; ${CRAG}`,
    fixed: { uTone: tones('sand'), ...GROWTH },
    paint: /* glsl */ `
      float far = distance(cameraPosition, vWorld), near = smoothstep(60.0, 10.0, far), close = smoothstep(26.0, 6.0, far);
      vec4 lies = bedAt(vWorld.xz);
      vec2 q = vTile;
      // The side of a ripple or a stone that looks at the sun is lighter: how much lower it lies one small step toward the sun.
      vec4 relief = texture(uRelief, q), sunny = (relief - texture(uRelief, q + vec2(0.0104, 0.0069))) * close;
      // A finer copy of the same relief breaks the washes up right below the lens.
      relief += (texture(uRelief, q * 5.3 + 0.37) - vec4(0.7, 0.85, 0.5, 0.5)) * vec4(0.2, 0.3, 0.0, 0.42) * smoothstep(13.0, 4.0, far);
      float dune = light * 0.58 + sin(q.y * 18.0 + q.x * 6.0) * 0.15 * near + (relief.a - 0.5) * 0.14 + web * 0.32 * near + sunny.r * 0.25;
      // The hollows are only a little darker than the crests, with fine ripples up close.
      col = mix(threeTones(uTone, max(dune, 0.5)), uTone[0], (1.0 - smoothstep(0.26, 0.50, dune)) * 0.42);
      col *= 1.0 - 0.15 * edge(0.72, 1.0 - relief.r) * close;
      col = mix(col, uTone[2], 0.4 * edge(0.86, relief.r) * close);
      // The web of light stays visible even where the sand is already pale.
      col = mix(col, uTone[2] * 1.12, web * 0.6 * near);
      // Water splits the light: a warm rim on one side of the web, a cold one on the other.
      float split = (texture(uWeb, (beam + 0.16) / 9.0).r - texture(uWeb, (beam - 0.16) / 9.0).r) * near * uSunny * smoothstep(-24.0, -8.0, vWorld.y);
      col += clamp(split, -0.6, 0.6) * vec3(0.16, 0.03, -0.14);
      // Splatting: the bed says how much of each cover lies here, and where two of them meet the one that stands taller wins.
      // Pebbles gather at the feet of the rocks, turf grows between them, and sand settles in the cracks.
      float stones = edge(0.42, relief.b * smoothstep(0.02, 0.2, lies.g + lies.a * 0.2)) * close;
      col = mix(col, threeTones(uTone, light * 0.8 + sunny.b * 0.5) * vec3(0.84, 0.84, 0.92), stones);
      vec3 lawn = threeTones(uMoss, light * 0.72 + (relief.a - 0.5) * 0.7 + web * 0.25);
      col = mix(col, lawn, edge(0.55, lies.b + (relief.a - 0.5) * 0.8 - (relief.r - 0.5) * 0.15) * (1.0 - stones));
      float bare = step(0.5, lies.g), stony = edge(0.38, lies.g + (relief.g - 0.5) * 0.35 - (relief.r - 0.5) * 0.08);
      vec4 rock = vec4(0.0);
      if (stony > 0.0) rock = crag(N, light + (relief.g - 0.5) * 0.34 + sunny.g * 0.8, web, 1.0);
      glow = sparks(vWorld * 1.9, vWorld) * bare;
      if (uGlow > 0.7) {
        glow = max(glow, colonies(vWorld * mix(0.8, 1.0, bare)) * NIGHT * mix(0.35, 0.6, bare));
        // Sand full of tiny lights that only shine when something swims over them.
        glow += SEA_FIRE * NIGHT * stirred(vWorld) * (0.3 + 1.6 * edge(0.55, texture(uRelief, q * 4.0).b));
      }
      col = mix(col, rock.rgb, stony);
      glow += alive(uGold[1], vWorld) * rock.w * stony;
      // Less light reaches the sand around the foot of things.
      col *= mix(vec3(1.0), vec3(0.56, 0.58, 0.74), smoothstep(0.05, 1.0, lies.a + (relief.a - 0.5) * 0.2));
      shadeBias = 0.08;
      float gap = max(0.0, uFish.y - vWorld.y);
      float d = distance(uFish.xz, vWorld.xz) + (relief.a - 0.5) * 0.25;
      col = mix(col, col * vec3(0.5, 0.5, 0.62), (1.0 - edge(0.65 + gap * 0.05, d)) * exp(-gap * 0.13) * 0.8);
    `,
  })
  // Displacement mapping: around the lens a finer sheet is lifted point by point by the relief, and flat again where it ends.
  const close = new PlaneGeometry(NEAR * 2, NEAR * 2, NEAR * 8, NEAR * 8).rotateX(-Math.PI / 2)
  close.deleteAttribute('uv')
  sheet.mesh = Object.assign(new Mesh(close, look(/* glsl */ `
    p.xz += uFine.xy;
    vec4 lies = bedAt(p.xz);
    p.y = lies.r;
    vec4 relief = textureLod(uRelief, tileAt(p), 2.5);
    p.y += mix((relief.r - 0.7) * 0.14, (relief.g - 0.85) * 0.7, smoothstep(0.3, 0.46, lies.g)) * smoothstep(${NEAR - 1.5}, 5.0, distance(p, cameraPosition));
    vec2 k = vec2(1.0, 0.0);
    n = normalize(vec3(bedAt(p.xz - k.xy).r - bedAt(p.xz + k.xy).r, 2.0, bedAt(p.xz - k.yx).r - bedAt(p.xz + k.yx).r));
  `)), { frustumCulled: false, renderOrder: 0.9, userData: { noShade: true } })
  // The wide sheet dips out of the way under the fine one.
  const group = tiles(g, look(`if (max(abs(p.x - uFine.x), abs(p.z - uFine.y)) < ${NEAR - 0.5} * uFine.z) p.y -= 1.0;`))
  return group.add(sheet.mesh)
}

// Turf sown by the graphics card: a box of tufts that wraps around the lens, always in the same spots, and each one looks at
// the bed to see whether anything grows where it stands. Nothing has to be placed, sorted or sent.
const TUFTS = 2600, BOX = 34
let turf = null
function lawn() {
  const g = new InstancedBufferGeometry(), blades = flat(clump(4, 0.17, () => ribbon(range(0.2, 0.42), 0.03, 2, 0.05)), 3, [0, 1, 2])
  Object.assign(g.attributes, blades.attributes)
  g.setIndex(blades.index)
  // Spread evenly, then a dice for the turn and one for how much turf it asks for.
  g.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: TUFTS * 4 }, (_, i) => (i % 4 === 0 ? (i / 4) * 0.7548776662 : i % 4 === 1 ? Math.floor(i / 4) * 0.569840291 : late()) % 1), 4))
  turf = new Mesh(g, gouache({
    flex: 0.3, defines: { SOWN: '', DODGES: '' }, uniforms: bed,
    fixed: { uBody: tones('moss'), uTip: tones('lime'), uLit: { value: new Color('#5FE8A0') } },
    vertexHead: /* glsl */ `attribute vec4 aSeed; ${BED}
      mat4 sown() {
        vec2 at = (fract(aSeed.xy - cameraPosition.xz / ${BOX}.0 + 0.5) - 0.5) * ${BOX}.0 + cameraPosition.xz;
        vec4 lies = bedAt(at);
        float tall = smoothstep(aSeed.w * 0.8, aSeed.w * 0.8 + 0.3, lies.b) * smoothstep(${BOX / 2}.0, 9.0, distance(vec3(at.x, lies.r, at.y), cameraPosition)) * (0.7 + 0.7 * fract(aSeed.z * 7.0));
        float c = cos(aSeed.z * 6.28318) * tall, s = sin(aSeed.z * 6.28318) * tall;
        return mat4(c, 0.0, s, 0.0, 0.0, tall, 0.0, 0.0, -s, 0.0, c, 0.0, at.x, lies.r, at.y, 1.0);
      }`,
    paint: /* glsl */ `
      light += (vSeed - 0.5) * 0.24 + web * 0.35 + (vGrow - 0.5) * 0.35;
      col = mix(threeTones(uBody, light), threeTones(uTip, light), edge(0.6, vGrow * 0.7 + vSeed * 0.5));
      glow = alive(uLit, vWorld) * smoothstep(0.5, 1.0, vGrow) * 0.5;
    `,
  }))
  return Object.assign(turf, { frustumCulled: false, name: 'turf', userData: { noShade: true } })
}
// How much of the ground each level of quality gets.
export function tend({ halo, specks }) {
  sheet.allowed = !!halo
  turf.geometry.instanceCount = Math.round(TUFTS * specks)
}

export function createReef() {
  const group = new Group()
  const rock = stone()
  const floorTiles = sand(), grotto = createCave()
  walls = grotto[0]
  group.add(floorTiles, ...grotto)
  for (const mesh of grotto) { mesh.geometry.computeBoundingSphere(); ground.push({ mesh, ball: mesh.geometry.boundingSphere }) }
  for (const [x, z, R, turn] of [[...arches[0], 6, 0.2], [...arches[1], 8, -0.3], [...arches[2], 6, 1]]) {
    const m = new Mesh(arch(R), rock)
    m.position.set(x, floor(x, z) - 0.8, z)
    m.rotation.y = turn
    weathered(m, 0.3)
    group.add(m)
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI
      colliders.push({ c: m.localToWorld(new Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)), r: 1.6 + 0.45 * Math.cos(a) ** 6 })
    }
  }
  for (let i = 0; i < 16; i++) {
    const spot = onSand(80)
    const r = range(0.8, 2.4)
    if (!spot || Math.abs(spot[0] - pathX(spot[1])) < r + 3 || current.getPoint(0.5).distanceTo(new Vector3(spot[0], 0, spot[1])) < 4) continue
    const m = new Mesh(lumpy(new IcosahedronGeometry(r, 9), r * 0.13), rock)
    m.position.set(spot[0], floor(...spot) + r * 0.25, spot[1])
    weathered(m, r * 0.12)
    group.add(m)
    colliders.push({ c: m.position, r })
  }
  BURROWS.forEach(({ at, yaw }, i) => {
    const m = new Mesh(burrow(i * 1.9), rock)
    m.rotation.set(-0.26, yaw, 0, 'YXZ')
    m.position.copy(at).y += 0.8
    m.name = 'burrow'
    weathered(m, 0.1)
    group.add(m)
    colliders.push({ c: m.localToWorld(new Vector3(0, 0, -1.05)), r: 1.4 })
  })
  scatter(group)
  darkenFeet()
  publish()
  return group.add(lawn())
}
