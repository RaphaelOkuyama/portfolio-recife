// Every other animal of the reef. One shader paints and moves them all, so a new species costs one draw call
// and nothing per frame on the processor. aPart: 0 body, 1 fins, 2 legs or arms, 3 eye, 4 second colour, 5 ink.
import { CatmullRomCurve3, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, QuadraticBezierCurve3, Quaternion, SphereGeometry, TorusGeometry, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FISHY, gouache, shared, tones } from './gouache.js'
import { ball, both, build, leaf, part, sweep, V, withGrow } from './shapes.js'
import { angleDiff } from './swim.js'
import { thin } from './reef.js'
import { DEN, floor, mounds, pathX, random, STATION, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp } = MathUtils
const UP = V(0, 1, 0), SIDE = V(1, 0, 0)
const rand = random(97)
const range = (a, b) => a + rand() * (b - a)

const smooth = (points, n = 16) => new CatmullRomCurve3(points).getPoints(n)

// Shapes. Fish look toward +z and are one unit long.
const fin = (points) => part(1, leaf(points.flat(), points.map((_, i) => (i ? 1 : 0)), points.slice(2).flatMap((_, i) => [0, i + 1, i + 2])))
// Only the part of the ball that shows, so its outline can be rounder for the same price.
const eyes = (x, y, z, r = 0.035) => both((s) => part(3, withGrow(new SphereGeometry(r, 14, 4, 0, Math.PI * 2, 0, 2).rotateZ(-s * Math.PI / 2).scale(0.6, 1, 1).translate(s * x, y, z), () => 0)))
// A trunk drawn ring by ring from nose to tail: where along it, its middle, half its width, how far up and how far down.
function trunk(rings, sides = 18, steps = 30) {
  const wide = new CatmullRomCurve3(rings.map(([z, y, w]) => V(w, y, z))), tall = new CatmullRomCurve3(rings.map(([, , , up, low]) => V(up, low, 0))), pos = [], index = []
  for (let i = 0; i <= steps; i++) {
    const at = wide.getPoint(i / steps), { x: up, y: low } = tall.getPoint(i / steps)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, k = Math.cos(a), q = i * sides + j, w = i * sides + ((j + 1) % sides)
      pos.push(Math.sin(a) * Math.max(0.002, at.x), at.y + k * Math.max(0.002, k > 0 ? up : low), at.z)
      if (i < steps) index.push(q, w, q + sides, w, w + sides, q + sides)
    }
  }
  return part(0, build(pos, new Float32Array(pos.length / 3), index))
}
// A fin along the back or the belly, from one place to another: high says how far each of its rays reaches, leaning toward the tail.
function crest(from, to, base, high, n) {
  const pos = [], index = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, z = lerp(from, to, u), h = high(u, i), q = i * 2
    pos.push(0, base(z), z, 0, base(z) + h, z - Math.abs(h) * (0.2 + 0.5 * u))
    if (i < n) index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
  }
  return part(1, leaf(pos, pos.slice(0, n * 2 + 2).map((_, i) => i % 2), index))
}
// The tail fin: how far it spreads, and how much longer its corners are than its middle. Below 0 it ends round.
const fan = (spread, fork) => {
  const wide = Math.asin(Math.min(0.9, spread / (0.26 + Math.max(0, fork))))
  return fin([[0, 0, -0.31], ...Array.from({ length: 17 }, (_, i) => { const k = i / 8 - 1, r = 0.26 + fork * Math.abs(k) ** 2.2; return [0, Math.sin(k * wide) * r, -0.32 - Math.cos(k * wide) * r] })])
}
// tall and wide shape the trunk; nose moves its thickest point; brow swells the forehead; tail and fork shape the tail fin.
function fish({ tall = 0.2, wide = 0.42, nose = 0.4, brow = 0, tail = 0.2, top = 0.14, low = 0.1, side = 0.16, fork = 0.1, eye = 0.045 }) {
  const girth = (t) => Math.max(0.012, tall * (t < nose ? Math.sin((t / nose) * Math.PI / 2) ** 0.7 : lerp(0.2, 1, Math.cos(((t - nose) / (1 - nose)) * Math.PI / 2) ** 0.9)))
  const at = (z) => girth((0.5 - z) / 0.86), back = (z) => at(z) * 0.85, half = at(0.17) * wide
  return mergeGeometries([
    trunk([0, 0.02, 0.06, 0.11, 0.17, 0.23, 0.3, 0.42, 0.57, 0.72, 0.87, 1].map((t) => { const g = girth(t); return [0.5 - t * 0.86, 0, g * wide, g * (1 + brow * Math.exp(-(((t - 0.16) / 0.1) ** 2))), g * 0.97] }), 14, brow ? 33 : 22),
    fan(tail, fork),
    // Spines in front, one after another, then a soft round lobe.
    crest(0.2, -0.28, back, (u, i) => top * (u < 0.55 ? 0.72 * Math.min(1, 0.25 + u * 5) * (i % 2 ? 1 : 0.74) : 0.55 + 0.6 * Math.sin(((u - 0.5) / 0.5) * Math.PI) ** 0.8), 20),
    crest(0.0, -0.29, (z) => -back(z), (u) => -low * (0.35 + 0.8 * Math.sin(Math.min(1, u * 1.05 + 0.1) * Math.PI)), 9),
    ...both((s) => fin([[s * 0.02, -at(0.12) * 0.8, 0.14], [s * 0.04, -at(0.08) * 0.9, 0.06], [s * 0.055, -at(0.02) - low * 0.75, -0.03], [s * 0.04, -at(0.08) - low * 0.6, 0.02], [s * 0.025, -at(0.12) - low * 0.2, 0.09]])),
    ...(side ? both((s) => fin([[s * half * 0.93, -0.03, 0.17], ...Array.from({ length: 8 }, (_, i) => { const k = i / 3.5 - 1, a = 0.15 - k * 0.85, r = side * (1.15 - 0.3 * k * k); return [s * (half * 0.95 + Math.cos(a) * r * 0.5), -0.03 + Math.sin(a) * r, 0.17 - Math.cos(a) * r * 0.9] })])) : []),
    ...eyes(girth(0.17) * wide * 0.92, at(0.36) * 0.25, 0.36, eye),
  ])
}
// Barracuda: a long body, two small fins far apart on the back, and a lower jaw that reaches past the upper one.
const barracuda = () => {
  const hump = (u) => Math.sin(Math.min(1, 0.2 + u) * Math.PI) ** 0.7
  return mergeGeometries([
    trunk([[0.5, -0.016, 0.003, 0.003, 0.004], [0.48, -0.012, 0.011, 0.012, 0.012], [0.4, -0.004, 0.025, 0.03, 0.028], [0.27, 0, 0.041, 0.052, 0.052], [0.06, 0, 0.049, 0.066, 0.068], [-0.15, 0, 0.041, 0.054, 0.056], [-0.29, 0, 0.022, 0.03, 0.03], [-0.38, 0, 0.012, 0.024, 0.024]], 14, 22),
    fan(0.15, 0.09),
    crest(0.11, -0.01, () => 0.058, (u, i) => 0.075 * hump(u) * (i % 2 ? 1 : 0.8), 6), crest(-0.15, -0.26, (z) => 0.046 + (z + 0.15) * 0.14, (u) => 0.085 * hump(u), 6), crest(-0.15, -0.26, (z) => -0.046 - (z + 0.15) * 0.14, (u) => -0.08 * hump(u), 6),
    ...both((s) => fin([[s * 0.042, -0.02, 0.22], [s * 0.075, 0.005, 0.12], [s * 0.085, -0.03, 0.1], [s * 0.06, -0.055, 0.15]])), ...both((s) => fin([[s * 0.02, -0.055, 0.1], [s * 0.045, -0.105, 0.02], [s * 0.02, -0.06, 0.02]])),
    ...eyes(0.03, 0.012, 0.365, 0.019),
  ])
}
// Lionfish: a fan of long rays on the back and at the sides.
const lion = () => {
  const ray = (x, y, z, dx, dy, dz) => part(1, sweep([V(x, y, z), V(x + dx * 0.5, y + dy * 0.6, z + dz * 0.3), V(x + dx, y + dy, z + dz)], (t) => 0.016 - 0.011 * t, 4))
  return mergeGeometries([
    fish({ tall: 0.17, wide: 0.6, tail: 0.17, top: 0.05, low: 0.14, side: 0.3 }),
    ...Array.from({ length: 11 }, (_, i) => ray(0, 0.12, 0.24 - i * 0.04, 0, 0.36 - Math.abs(i - 4) * 0.022, -0.08 - i * 0.012)),
    ...both((s) => Array.from({ length: 9 }, (_, i) => ray(s * 0.08, -0.03, 0.18, s * (0.42 - i * 0.022), 0.24 - i * 0.055, -0.04 - i * 0.045))).flat(),
  ])
}
// Puffer: a ball with a beak in front, a thin tail behind, and round fins that do all the rowing.
const puffer = () => mergeGeometries([
  trunk([[0.475, 0.012, 0.012, 0.008, 0.008], [0.462, 0.012, 0.05, 0.034, 0.034], [0.43, 0.01, 0.078, 0.066, 0.066], [0.36, 0.004, 0.17, 0.165, 0.17], [0.24, 0, 0.25, 0.25, 0.265], [0.08, 0, 0.285, 0.285, 0.305], [-0.08, 0, 0.25, 0.25, 0.265], [-0.22, 0.01, 0.155, 0.155, 0.155], [-0.33, 0.016, 0.075, 0.08, 0.076], [-0.42, 0.02, 0.03, 0.055, 0.055]], 18, 26),
  fan(0.12, -0.06),
  crest(-0.2, -0.33, (z) => 0.1 + (z + 0.2) * 0.4, (u) => 0.13 * Math.sin((0.2 + u * 0.75) * Math.PI) ** 0.7, 6), crest(-0.2, -0.33, (z) => -0.08 - (z + 0.2) * 0.4, (u) => -0.12 * Math.sin((0.2 + u * 0.75) * Math.PI) ** 0.7, 6),
  ...both((s) => fin([[s * 0.255, -0.03, 0.18], ...Array.from({ length: 9 }, (_, i) => { const a = 1.15 - i * 0.29; return [s * (0.27 + Math.cos(a) * 0.13), -0.03 + Math.sin(a) * 0.17, 0.17 - Math.cos(a) * 0.17] })])),
  ...Array.from({ length: 60 }, (_, i) => {
    const y = 1 - (i + 0.5) / 30, a = i * 2.4, k = Math.sqrt(1 - y * y), d = V(Math.cos(a) * k * 0.95, y * 0.95, Math.sin(a) * k * 1.1)
    return part(4, sweep([d.clone().multiplyScalar(0.28), d.clone().multiplyScalar(0.36)].map((p) => p.add(V(0, 0, 0.08))), (t) => 0.018 * (1.05 - t), 3))
  }),
  ...eyes(0.22, 0.12, 0.27, 0.06),
])
// Sunfish: all head, two blades for oars, and a scalloped frill where others have a tail.
const sunfish = () => mergeGeometries([
  trunk([[0.5, 0.03, 0.006, 0.01, 0.01], [0.485, 0.03, 0.03, 0.045, 0.045], [0.45, 0.03, 0.05, 0.1, 0.1], [0.38, 0.03, 0.082, 0.215, 0.215], [0.26, 0.015, 0.112, 0.335, 0.335], [0.1, 0, 0.128, 0.415, 0.415], [-0.06, 0, 0.114, 0.42, 0.42], [-0.2, 0, 0.076, 0.385, 0.385], [-0.31, 0, 0.034, 0.335, 0.335], [-0.36, 0, 0.012, 0.31, 0.31]], 24, 26),
  ...[1, -1].map((s) => blade([[0, s * 0.33, -0.08], [0, s * 0.62, -0.13], [0, s * 0.92, -0.36], [0, s * 0.58, -0.35], [0, s * 0.27, -0.34]], SIDE, 0.022)),
  fin([[0, 0, -0.3], ...Array.from({ length: 29 }, (_, i) => { const k = i / 14 - 1; return [0, -k * 0.34, -0.36 - 0.1 * Math.sqrt(1 - k * k * 0.92) - 0.022 * Math.abs(Math.cos(k * 11))] })]),
  ...both((s) => fin([[s * 0.118, -0.01, 0.1], ...Array.from({ length: 8 }, (_, i) => { const a = 1.3 - i * 0.33; return [s * (0.13 + 0.05 * Math.cos(a)), -0.01 + Math.sin(a) * 0.085, 0.09 - Math.cos(a) * 0.15] })])), ...eyes(0.092, 0.085, 0.33, 0.032),
])
const flying = () => mergeGeometries([
  fish({ tall: 0.09, wide: 0.8, tail: 0.17, top: 0.05, low: 0.03, side: 0, eye: 0.03 }),
  ...both((s) => fin([[s * 0.06, 0.02, 0.2], [s * 0.4, 0.07, 0.16], [s * 0.62, 0.06, 0], [s * 0.36, 0.03, -0.06], [s * 0.1, 0.02, 0]])),
])
// The big ones. A fin with a round front edge and a thin back one: root in front, bend of the front edge, tip, bend of the back edge, root behind. out: the way it is thick.
function blade(points, out, thick = 0.011) {
  const [a, b, tip, c, d] = points.map((p) => V(...p)), lead = new QuadraticBezierCurve3(a, b, tip), trail = new QuadraticBezierCurve3(d, c, tip), U = 4, N = 6
  const turned = d.clone().sub(a).cross(tip.clone().sub(a)).dot(out)
  return part(1, mergeGeometries([1, -1].map((s) => {
    const pos = [], grow = [], index = []
    for (let i = 0; i <= N; i++) for (let j = 0; j <= U; j++) {
      const v = i / N, u = j / U, q = i * (U + 1) + j, w = q + U + 1
      pos.push(...lead.getPoint(v).lerp(trail.getPoint(v), u).addScaledVector(out, s * thick * Math.sin(Math.PI * u ** 0.6) * (1 - v * v)).toArray())
      grow.push(v)
      if (i < N && j < U) index.push(...(turned * s > 0 ? [q, q + 1, w, w, q + 1, w + 1] : [q, w, q + 1, w, w + 1, q + 1]))
    }
    return build(pos, grow, index)
  })))
}
// Pectorals, back fin, the small second one, the two under the belly, the one before the tail, and the tail with its long upper half.
const sharkFins = ({ w, up, low, long = 0.2 }) => [
  ...both((s) => blade([[s * w * 0.8, -0.03, 0.22], [s * (w + long * 0.62), -0.05, 0.19], [s * (w + long), -0.1, 0.02], [s * (w + long * 0.35), -0.055, 0.08], [s * w * 0.75, -0.035, 0.1]], UP, 0.014)),
  blade([[0, up * 0.85, 0.12], [0, up + 0.07, 0.07], [0, up + 0.135, -0.055], [0, up + 0.035, -0.02], [0, up * 0.85, -0.05]], SIDE),
  blade([[0, 0.045, -0.225], [0, 0.075, -0.25], [0, 0.088, -0.31], [0, 0.055, -0.285], [0, 0.036, -0.3]], SIDE, 0.006),
  ...both((s) => blade([[s * 0.028, -low * 0.62, -0.12], [s * 0.06, -low * 0.9, -0.14], [s * 0.075, -low - 0.03, -0.21], [s * 0.045, -low * 0.8, -0.19], [s * 0.02, -low * 0.5, -0.2]], UP, 0.005)),
  blade([[0, -0.022, -0.25], [0, -0.055, -0.275], [0, -0.07, -0.33], [0, -0.035, -0.305], [0, -0.016, -0.32]], SIDE, 0.005),
  blade([[0, 0.012, -0.37], [0, 0.09, -0.44], [0, 0.205, -0.6], [0, 0.055, -0.5], [0, 0.012, -0.46]], SIDE, 0.008),
  blade([[0, 0.03, -0.38], [0, -0.05, -0.41], [0, -0.105, -0.5], [0, -0.01, -0.46], [0, 0.035, -0.47]], SIDE, 0.008),
]
const TAPER = [[-0.16, 0.008, 0.06, 0.062, 0.05], [-0.28, 0.012, 0.036, 0.04, 0.034], [-0.37, 0.018, 0.021, 0.025, 0.022], [-0.43, 0.024, 0.011, 0.018, 0.016], [-0.46, 0.028, 0.002, 0.004, 0.004]]
const shark = () => mergeGeometries([
  trunk([[0.5, 0, 0.002, 0.002, 0.002], [0.49, 0.001, 0.024, 0.015, 0.011], [0.455, 0.005, 0.047, 0.03, 0.022], [0.4, 0.01, 0.064, 0.047, 0.036], [0.31, 0.012, 0.077, 0.066, 0.052], [0.2, 0.012, 0.088, 0.084, 0.066], [0.08, 0.01, 0.091, 0.094, 0.072], [-0.04, 0.008, 0.083, 0.086, 0.066], ...TAPER]),
  ...sharkFins({ w: 0.088, up: 0.1, low: 0.055 }), ...eyes(0.0625, 0.016, 0.4, 0.0115),
])
// Its head is a wing from eye to eye, bent back at the ends and wavy in front.
const hammerhead = () => {
  const wing = trunk([1, 0.97, 0.85, 0.5, 0, -0.5, -0.85, -0.97, -1].map((k) => { const r = Math.max(0.002, 1 - k ** 8) ** 0.5; return [k * 0.172, 0.004, 0.046 * r, 0.019 * r, 0.019 * r] }), 12, 20).rotateY(Math.PI / 2), p = wing.attributes.position
  for (let i = 0; i < p.count; i++) { const k = p.getX(i) / 0.172; p.setZ(i, p.getZ(i) + 0.455 - 0.045 * k * k + 0.006 * Math.cos(k * 9.4)) }
  return mergeGeometries([
    trunk([[0.475, 0, 0.03, 0.006, 0.006], [0.46, 0.001, 0.05, 0.018, 0.015], [0.42, 0.004, 0.05, 0.028, 0.024], [0.36, 0.009, 0.053, 0.044, 0.038], [0.28, 0.012, 0.068, 0.064, 0.052], [0.18, 0.012, 0.082, 0.084, 0.066], [0.06, 0.01, 0.086, 0.094, 0.072], [-0.05, 0.008, 0.079, 0.084, 0.064], ...TAPER]),
    wing, ...sharkFins({ w: 0.082, up: 0.105, low: 0.055, long: 0.17 }), ...eyes(0.17, 0.003, 0.415, 0.0125),
  ])
}
// The biggest fish there is: a flat head as wide as its shoulders, with the mouth right at the front.
const whaleShark = () => mergeGeometries([
  trunk([[0.506, 0, 0.05, 0.004, 0.004], [0.498, 0, 0.092, 0.02, 0.018], [0.465, 0.003, 0.113, 0.042, 0.036], [0.39, 0.008, 0.126, 0.064, 0.056], [0.26, 0.01, 0.133, 0.092, 0.08], [0.1, 0.01, 0.128, 0.112, 0.09], [-0.05, 0.01, 0.106, 0.1, 0.08], [-0.18, 0.012, 0.074, 0.072, 0.058], [-0.29, 0.016, 0.044, 0.045, 0.036], [-0.38, 0.02, 0.022, 0.028, 0.022], [-0.43, 0.024, 0.011, 0.018, 0.016], [-0.46, 0.028, 0.002, 0.004, 0.004]], 24, 34),
  ...sharkFins({ w: 0.122, up: 0.108, low: 0.075 }), ...eyes(0.112, -0.004, 0.445, 0.0075),
])
const dolphin = () => mergeGeometries([
  trunk([[0.52, -0.028, 0.004, 0.004, 0.004], [0.508, -0.028, 0.015, 0.012, 0.011], [0.47, -0.026, 0.022, 0.017, 0.016], [0.435, -0.021, 0.03, 0.026, 0.021], [0.412, -0.011, 0.046, 0.047, 0.034], [0.365, -0.002, 0.06, 0.063, 0.048], [0.27, 0.002, 0.074, 0.077, 0.064], [0.13, 0.004, 0.088, 0.09, 0.08], [0, 0.004, 0.085, 0.09, 0.081], [-0.14, 0.004, 0.065, 0.071, 0.066], [-0.26, 0.006, 0.04, 0.049, 0.046], [-0.36, 0.008, 0.02, 0.031, 0.028], [-0.43, 0.008, 0.012, 0.016, 0.014], [-0.47, 0.008, 0.002, 0.003, 0.003]], 18, 34),
  blade([[0, 0.078, 0.04], [0, 0.16, 0.0], [0, 0.182, -0.115], [0, 0.115, -0.075], [0, 0.072, -0.1]], SIDE, 0.012),
  ...both((s) => blade([[0, 0.008, -0.4], [s * 0.1, 0.01, -0.41], [s * 0.18, 0.012, -0.53], [s * 0.075, 0.009, -0.465], [0, 0.008, -0.485]], UP, 0.01)),
  ...both((s) => blade([[s * 0.062, -0.045, 0.215], [s * 0.14, -0.085, 0.19], [s * 0.185, -0.135, 0.05], [s * 0.12, -0.09, 0.09], [s * 0.056, -0.055, 0.12]], UP, 0.011)), ...eyes(0.0555, -0.006, 0.38, 0.0095),
])
const stingray = () => {
  const pos = [], index = [], N = 20
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 2 - 1, a = Math.abs(x), front = 0.42 - 0.42 * a ** 1.2, back = -0.4 + 0.36 * a
    for (let j = 0; j < 8; j++) {
      const b = (j / 8) * 6.2832
      pos.push(x * 0.6, Math.sin(b) * (0.09 * (1 - a) ** 0.8 + 0.004), lerp(back, front, Math.cos(b) * 0.5 + 0.5))
      if (i < N) { const p = i * 8 + j, w = i * 8 + ((j + 1) % 8); index.push(p, p + 8, w, w, p + 8, w + 8) }
    }
  }
  return mergeGeometries([part(0, build(pos, new Float32Array(pos.length / 3), index)), part(4, sweep([V(0, 0.02, -0.34), V(0, 0.02, -0.8), V(0, 0, -1.3)], (t) => 0.022 - 0.018 * t, 5)), ...eyes(0.09, 0.07, 0.24, 0.022)])
}
// Squid, mantle first: a collar round the neck, wide soft fins, eight curled arms and two long ones with a paddle at the end.
const squid = () => mergeGeometries([
  trunk([[0.21, 0, 0.1, 0.1, 0.1], [0.19, 0, 0.122, 0.12, 0.12], [0.08, 0, 0.132, 0.13, 0.13], [-0.08, 0, 0.124, 0.122, 0.122], [-0.23, 0, 0.093, 0.092, 0.092], [-0.36, 0, 0.052, 0.052, 0.052], [-0.44, 0, 0.018, 0.018, 0.018], [-0.47, 0, 0.002, 0.002, 0.002]], 14, 15),
  trunk([[0.4, 0, 0.044, 0.04, 0.04], [0.34, 0, 0.072, 0.06, 0.06], [0.27, 0, 0.096, 0.074, 0.074], [0.21, 0, 0.082, 0.072, 0.072], [0.15, 0, 0.06, 0.06, 0.06]], 12, 6), ...eyes(0.084, 0.012, 0.27, 0.036),
  ...both((s) => blade([[s * 0.012, 0, -0.455], [s * 0.2, 0, -0.44], [s * 0.255, 0, -0.27], [s * 0.2, 0, -0.14], [s * 0.1, 0, -0.1]], UP, 0.007)),
  ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 6.283, x = Math.cos(a), y = Math.sin(a), k = 1 + 0.2 * Math.sin(i * 2.6); return part(2, sweep([V(x * 0.03, y * 0.03, 0.37), V(x * 0.062, y * 0.06, 0.45), V(x * 0.075 * k, y * 0.074 * k, 0.54), V(x * 0.06 * k, y * 0.06, 0.62 * k), V(x * 0.09 * k, y * 0.085, 0.67 * k)], (t) => 0.021 - 0.017 * t, 5)) }),
  ...both((s) => part(2, sweep([V(s * 0.03, -0.02, 0.38), V(s * 0.05, -0.035, 0.6), V(s * 0.035, -0.03, 0.8), V(s * 0.05, -0.025, 0.9), V(s * 0.06, -0.02, 0.97)], (t) => (t < 0.6 ? 0.009 : 0.009 + 0.017 * Math.sin((t - 0.5) * 5.6)), 5))),
  part(5, ball(0.4, 0, 0, 0.5, 1, 0.8, 1, 10)),
]).rotateY(Math.PI)
// Seahorse: a crown, a snout like a trumpet, a belly in rings, a fan on the back and a tail that curls round whatever it holds.
const seahorse = () => {
  const spine = [[0.645, 0.13], [0.685, 0.065], [0.655, -0.01], [0.56, -0.035], [0.45, -0.005], [0.32, 0.045], [0.18, 0.035], [0.05, -0.025], [-0.06, -0.035], [-0.125, 0.02], [-0.11, 0.09], [-0.045, 0.1], [-0.02, 0.05], [-0.055, 0.035]]
  const spike = (y, z, dy, dz, r = 0.016) => part(4, sweep([V(0, y, z), V(0, y + dy, z + dz)], (t) => r * (1.05 - t), 5))
  return mergeGeometries([
    part(0, sweep(smooth(spine.map(([y, z]) => V(0, y, z)), 38), (t) => (t < 0.16 ? 0.05 - 0.014 * (t / 0.16) ** 2 : t < 0.56 ? 0.036 + 0.075 * Math.sin(((t - 0.16) / 0.4) * Math.PI) ** 1.2 : 0.036 * (1.1 - (t - 0.56) / 0.44)), 10)),
    part(4, sweep([V(0, 0.655, 0.12), V(0, 0.63, 0.2), V(0, 0.61, 0.27), V(0, 0.606, 0.285)], (t) => [0.036, 0.021, 0.026, 0.016][Math.round(t * 3)], 8)),
    ...[[0.725, 0.075, 0.075, 0.012], [0.725, 0.045, 0.085, -0.02], [0.71, 0.015, 0.07, -0.045]].map((k) => spike(...k)), ...[[0.63, -0.045], [0.55, -0.07], [0.46, -0.068]].map(([y, z]) => spike(y, z, 0.012, -0.045, 0.014)),
    fin([[0, 0.31, -0.045], ...Array.from({ length: 8 }, (_, i) => { const a = 1.25 - i * 0.33; return [0, 0.33 + Math.sin(a) * 0.12, -0.05 - Math.cos(a) * 0.13] })]),
    ...both((s) => fin([[s * 0.036, 0.6, 0.02], [s * 0.05, 0.63, -0.035], [s * 0.055, 0.6, -0.055], [s * 0.05, 0.565, -0.03]])), ...eyes(0.041, 0.672, 0.105, 0.021),
  ])
}
// Small things of the floor.
// Sea slug: a cloak with a ruffled hem, two horns to smell with, and gills that open like a flower on its back.
const slug = () => {
  const N = 48, hem = [], grow = [], index = []
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), k = 1 + 0.05 * Math.sin(a * 12)
    hem.push(x * 0.115, 0.1, z * 0.37, x * 0.215 * k, 0.045 + 0.026 * Math.sin(a * 12 + 1), z * 0.475 * k)
    grow.push(0, 1)
    if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  return mergeGeometries([
    trunk([[0.44, 0.07, 0.004, 0.004, 0.004], [0.42, 0.07, 0.05, 0.03, 0.05], [0.34, 0.07, 0.105, 0.085, 0.07], [0.15, 0.07, 0.135, 0.12, 0.07], [-0.1, 0.07, 0.13, 0.115, 0.07], [-0.3, 0.07, 0.085, 0.07, 0.065], [-0.46, 0.06, 0.03, 0.025, 0.04], [-0.54, 0.045, 0.003, 0.003, 0.003]], 12, 14),
    part(4, leaf(hem, grow, index)),
    ...both((s) => part(4, sweep([V(s * 0.05, 0.13, 0.31), V(s * 0.062, 0.2, 0.335), V(s * 0.072, 0.265, 0.35), V(s * 0.078, 0.31, 0.352)], (t) => [0.014, 0.022, 0.026, 0.004][Math.round(t * 3)], 6))),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283, c = Math.cos(a), s = Math.sin(a), at = (r, y, w) => [c * r - s * w, y, -0.24 + s * r + c * w]; return part(4, leaf([at(0.012, 0.16, 0), at(0.05, 0.24, 0.022), at(0.05, 0.24, -0.022), at(0.105, 0.29, 0.018), at(0.105, 0.29, -0.018), at(0.14, 0.285, 0)].flat(), [0, 0.5, 0.5, 0.8, 0.8, 1], [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4])) }),
  ])
}
// Sea cucumber: round at both ends, with a ring of feelers that sweep the sand into its mouth.
const cucumber = () => mergeGeometries([
  trunk([[0.5, 0.1, 0.004, 0.004, 0.004], [0.49, 0.1, 0.045, 0.04, 0.04], [0.45, 0.105, 0.085, 0.075, 0.07], [0.36, 0.11, 0.118, 0.11, 0.09], [0.15, 0.115, 0.136, 0.128, 0.1], [-0.1, 0.115, 0.134, 0.126, 0.1], [-0.34, 0.11, 0.115, 0.108, 0.09], [-0.46, 0.105, 0.075, 0.07, 0.065], [-0.5, 0.1, 0.035, 0.03, 0.03], [-0.505, 0.1, 0.004, 0.004, 0.004]], 12, 18),
  ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, c = Math.cos(a), s = Math.sin(a); return part(4, sweep([V(c * 0.025, 0.1 + s * 0.02, 0.48), V(c * 0.06, 0.1 + s * 0.05, 0.55), V(c * 0.1, 0.08 + s * 0.06, 0.575)], (t) => 0.011 + 0.008 * t, 4)) }),
  ...Array.from({ length: 30 }, (_, i) => { const z = 0.41 - (i % 10) * 0.09 - (i % 3) * 0.02, a = (Math.floor(i / 10) - 1) * 0.85 + (i % 2) * 0.3 - 0.15, k = Math.sqrt(1 - (z / 0.53) ** 4); return part(4, sweep([0.92, 1.1, 1.35].map((r) => V(Math.sin(a) * 0.13 * k * r, 0.112 + Math.cos(a) * 0.125 * k * r, z)), (t) => 0.026 * (1.04 - t), 5)) }),
])
// The arm, the palm, and two fingers that do not quite meet.
export const claw = (s, x, y, z, r) => [
  part(1, sweep([V(s * x * 0.35, y, z * 0.35), V(s * x * 1.15, y + r * 0.6, z * 0.6), V(s * x, y + r * 0.3, z - r * 0.9)], (t) => r * (0.3 + 0.16 * t), 6)), part(1, ball(r, s * x, y + r * 0.3, z, 0.82, 0.6, 1.3, 9)),
  ...[1, -1].map((k) => part(1, sweep([V(s * x + k * r * 0.34, y + r * 0.3, z + r * 0.75), V(s * x + k * r * 0.72, y + r * 0.34, z + r * 1.55), V(s * x + k * r * 0.14, y + r * 0.3, z + r * 2.4)], (t) => r * 0.44 * (1.06 - t), 6))),
]
const legs = (zs, wide, y) => zs.flatMap((z) => both((s) => part(2, sweep([V(s * 0.05, y, z), V(s * wide * 0.65, y + 0.06, z * 1.2), V(s * wide, 0, z * 1.4)], (t) => 0.018 - 0.01 * t, 4))))
// The shell it borrowed winds round its own axis, each turn smaller than the one before.
const hermit = () => mergeGeometries([
  part(4, sweep(Array.from({ length: 34 }, (_, i) => { const k = i / 33, a = -0.6 + k * 14.5, r = 0.115 * (1 - k) ** 1.15; return V(Math.sin(a) * r * 0.9, 0.2 + k * 0.16 + Math.cos(a) * r, -0.03 - k * 0.3) }), (t) => 0.004 + 0.135 * (1 - t) ** 1.15, 9)),
  part(0, ball(0.09, 0, 0.12, 0.16, 1, 0.8, 1.2, 9)), ...both((s) => claw(s, 0.13, 0.08, 0.32, s > 0 ? 0.075 : 0.05)).flat(), ...legs([0.1, 0.18], 0.27, 0.1), ...both((s) => part(3, ball(0.024, s * 0.045, 0.24, 0.26, 1, 1, 1, 6))),
])
// Lobster: a shield, six plates that slide over each other, a fan for a tail, one claw to crush and one to cut.
const lobster = () => mergeGeometries([
  trunk([[0.37, 0.165, 0.003, 0.004, 0.004], [0.33, 0.158, 0.018, 0.016, 0.014], [0.27, 0.142, 0.052, 0.045, 0.04], [0.18, 0.135, 0.078, 0.07, 0.06], [0.07, 0.13, 0.086, 0.078, 0.065], [-0.01, 0.128, 0.076, 0.066, 0.056], [-0.03, 0.126, 0.05, 0.04, 0.036]], 14, 12),
  trunk(Array.from({ length: 13 }, (_, i) => { const k = i / 12, r = (0.074 - 0.03 * k) * (i % 2 ? 0.84 : 1); return [-0.01 - k * 0.4 + (i % 2 ? 0 : 0.012), 0.124 - 0.062 * k * k, r, r * 0.86, r * 0.7] }), 12, 12),
  ...[-0.95, -0.48, 0, 0.48, 0.95].map((a) => fin([[Math.sin(a) * 0.02, 0.06, -0.39], ...Array.from({ length: 6 }, (_, i) => { const b = a + (i / 5 - 0.5) * 0.52, r = 0.115 + 0.032 * Math.sin((i / 5) * Math.PI); return [Math.sin(b) * r, 0.052 - 0.02 * Math.abs(Math.sin(a)), -0.39 - Math.cos(b) * r] })])),
  ...claw(1, 0.19, 0.09, 0.47, 0.088), ...claw(-1, 0.18, 0.09, 0.48, 0.07), ...legs([0.17, 0.1, 0.03, -0.04], 0.27, 0.1),
  ...both((s) => part(4, sweep(smooth([V(s * 0.03, 0.16, 0.31), V(s * 0.1, 0.26, 0.45), V(s * 0.24, 0.33, 0.6), V(s * 0.46, 0.3, 0.72)], 7), (t) => 0.011 - 0.009 * t, 4))), ...both((s) => part(4, sweep([V(s * 0.015, 0.165, 0.33), V(s * 0.04, 0.21, 0.45), V(s * 0.075, 0.2, 0.54)], (t) => 0.007 - 0.005 * t, 3))),
  ...both((s) => part(0, sweep([V(s * 0.03, 0.17, 0.27), V(s * 0.05, 0.192, 0.3)], () => 0.012, 5))), ...both((s) => part(3, ball(0.021, s * 0.053, 0.198, 0.307, 1, 1, 1, 8))),
])
// Moray: a thick neck out of its hole, one long fin from the nape on, and a mouth full of teeth that never quite closes.
const moray = () => {
  const nape = [[0.32, 0.225], [0.2, 0.235], [0.06, 0.215], [-0.08, 0.155], [-0.22, 0.06], [-0.36, -0.03], [-0.5, -0.15]]
  const along = (z) => { const i = Math.max(1, nape.findIndex(([a]) => a <= z)), [a, y0] = nape[i - 1], [b, y1] = nape[i]; return lerp(y0, y1, (a - z) / (a - b)) - 0.012 }
  return mergeGeometries([
    trunk([[0.5, 0.158, 0.004, 0.005, 0.005], [0.49, 0.158, 0.025, 0.02, 0.012], [0.45, 0.16, 0.036, 0.03, 0.017], [0.38, 0.162, 0.048, 0.046, 0.026], [0.3, 0.155, 0.062, 0.072, 0.06], [0.2, 0.145, 0.074, 0.09, 0.09], [0.08, 0.125, 0.079, 0.094, 0.1], [-0.06, 0.07, 0.079, 0.098, 0.106], [-0.2, -0.02, 0.079, 0.108, 0.11], [-0.35, -0.13, 0.076, 0.115, 0.115], [-0.5, -0.26, 0.07, 0.11, 0.11]], 14, 24),
    trunk([[0.468, 0.086, 0.004, 0.004, 0.004], [0.458, 0.088, 0.021, 0.008, 0.012], [0.41, 0.098, 0.033, 0.01, 0.02], [0.33, 0.114, 0.045, 0.014, 0.034], [0.24, 0.125, 0.056, 0.03, 0.055]], 12, 10),
    crest(0.32, -0.49, along, (u) => 0.06 * Math.sin(Math.min(1, u * 4 + 0.12) * Math.PI / 2), 14),
    ...both((s) => [0.475, 0.445, 0.41, 0.375, 0.34].flatMap((z, i) => [[0.148, -0.034, 0], [0.104, 0.028, -0.012]].map(([y, h, back]) => part(4, sweep([V(s * (0.017 + i * 0.0055), y, z + back), V(s * (0.016 + i * 0.0055), y + h, z + back - 0.004)], (t) => 0.0055 * (1.05 - t), 3))))).flat(),
    ...eyes(0.034, 0.183, 0.425, 0.013),
  ])
}
// Garden eels: a bed of them sways over the sand and sinks when the visitor comes.
const eel = () => part(0, sweep(smooth([V(0, -0.1, 0), V(0, 0.3, 0.02), V(0, 0.6, 0), V(0, 0.79, 0.02), V(0, 0.875, 0.08), V(0, 0.885, 0.17), V(0, 0.87, 0.225)], 13), (t) => (t > 0.99 ? 0.004 : t > 0.9 ? 0.026 : 0.034 + 0.005 * Math.sin(t * 7)), 8))
// Shrimp: a shield with a thorn between the eyes, plates over a bent back, a fan, and feelers longer than itself. plain: from afar.
export const shrimp = (plain) => mergeGeometries([
  trunk([[0.47, 0.375, 0.003, 0.004, 0.004], [0.4, 0.358, 0.012, 0.014, 0.012], [0.35, 0.34, 0.036, 0.034, 0.036], [0.26, 0.326, 0.066, 0.066, 0.07], [0.12, 0.326, 0.078, 0.084, 0.082], [0, 0.34, 0.074, 0.084, 0.078], [-0.03, 0.345, 0.05, 0.06, 0.055]], plain ? 5 : 10, plain ? 4 : 10),
  trunk(Array.from({ length: 13 }, (_, i) => { const k = i / 12, r = (0.08 - 0.048 * k) * (i % 2 && !plain ? 0.84 : 1); return [-k * 0.42 + (i % 2 ? 0 : 0.012), 0.345 + 0.05 * Math.sin(k * 3.1) - 0.2 * k ** 2.4, r, r * 1.08, r * 0.95] }), plain ? 5 : 10, plain ? 4 : 12),
  ...(plain ? [0] : [-0.8, -0.4, 0, 0.4, 0.8]).map((a) => fin([[Math.sin(a) * 0.015, 0.155, -0.4], ...Array.from({ length: plain ? 3 : 6 }, (_, i) => { const u = i / (plain ? 2 : 5), b = a + (u - 0.5) * (plain ? 1.9 : 0.42), r = 0.13 + 0.03 * Math.sin(u * Math.PI); return [Math.sin(b) * r, 0.155 - Math.cos(b) * r * 0.5, -0.4 - Math.cos(b) * r * 0.85] })])),
  ...both((s) => part(4, sweep(smooth([V(s * 0.025, 0.37, 0.4), V(s * 0.09, 0.5, 0.56), V(s * 0.26, 0.6, 0.72), V(s * 0.54, 0.56, 0.8)], plain ? 2 : 8), (t) => 0.011 - 0.007 * t, 3))), ...legs(plain ? [0.2, 0.04] : [0.22, 0.14, 0.06, -0.02], 0.22, 0.27),
  ...(plain ? [] : [
    ...both((s) => part(4, sweep(smooth([V(s * 0.02, 0.36, 0.42), V(s * 0.05, 0.41, 0.6), V(s * 0.15, 0.37, 0.82), V(s * 0.3, 0.26, 0.96)], 6), (t) => 0.009 - 0.006 * t, 3))),
    ...both((s) => part(2, sweep([V(s * 0.05, 0.27, 0.3), V(s * 0.15, 0.25, 0.45), V(s * 0.12, 0.21, 0.6), V(s * 0.09, 0.2, 0.68)], (t) => (t > 0.5 && t < 0.9 ? 0.026 : 0.014 - 0.01 * t), 5))),
    // The little oars under the plates.
    ...both((s) => [[-0.06, 0.29], [-0.14, 0.29], [-0.22, 0.265], [-0.3, 0.21]].map(([z, y]) => fin([[s * 0.045, y, z + 0.025], [s * 0.078, y - 0.1, z], [s * 0.052, y - 0.13, z - 0.035], [s * 0.03, y - 0.02, z - 0.04]]))).flat(),
  ]),
  ...both((s) => part(3, ball(0.026, s * 0.06, 0.385, 0.35, 1, 1, 1, plain ? 4 : 8))),
])
// Its coat: scarlet with a white line down the back and pale flanks, or ringed with red. own: the dice of each one.
export const COAT = /* glsl */ `
  vec3 coat(vec3 red, vec3 pale, vec3 q, vec3 N, float kind, float grow, float own) {
    vec3 skin = mix(red, pale, 0.6);
    if (kind == 4.0) return pale;
    if (kind == 1.0) return mix(red, pale, edge(0.75, grow));
    if (kind == 2.0) return own < 0.5 ? skin : mix(pale, red, edge(0.22, abs(fract(q.y * 7.0) - 0.5)));
    if (own < 0.5) return mix(pale, mix(red, skin, edge(0.05, abs(q.x) + 0.1 * step(N.y, -0.15))), edge(0.012, abs(q.x)));
    return mix(pale, red, edge(0.23, abs(fract(q.z * 4.6 + 0.35) - 0.5)));
  }`
const cleaner = () => shrimp().scale(0.52, 0.52, 0.52)

// fins: how much the side fins row; animals that steer with them keep them still.
// flat: what does the pushing. 0 tail sideways, 1 tail up and down, 2 wings, 3 tall fins sculling together, 4 a jet.
// How each one lives. ways: 0 circles over its home, 1 stays and watches, 2 creeps, 3 leaps from the surface, 4 crosses in a group.
const material = ({ colors: [a, b, c], skin = 0, way = 0, beat = 6, bend = 0.1, shy = 2, flat = 0, sink = 0, fins = 0.25 }) => gouache({
  uniforms: { uA: tones(a), uB: tones(b), uC: tones(c ?? 'foam'), uSkin: { value: skin }, uLife: { value: new Vector4(way, beat, bend, shy) }, uFlat: { value: flat }, uFins: { value: fins }, uSink: { value: sink } },
  vertexHead: 'attribute float aPart; attribute vec4 aPath; varying float vRaw; uniform vec4 uLife; uniform float uFlat, uFins, uSink;',
  move: /* glsl */ `
    vRaw = aPart;
    vec3 home = (modelMatrix * instanceMatrix[3]).xyz;
    float size = length(instanceMatrix[0].xyz), own = aPath.w * 6.2832;
    // At night those with a sink go down to their coral and barely stir. Position, not rate, so nobody jumps.
    float sleep = uSink > 0.0 ? smoothstep(0.7, 1.0, uGlow) : 0.0;
    float back = max(0.0, 0.45 - p.z), beat = uTime * uLife.y + own * 3.0;
    if (uLife.x < 0.5 || uLife.x > 2.5) {
      // The wave has to run from the head (+z) to the tail, or the animal seems to swim backward.
      // Whoever leaps glides with everything still while in the air.
      float work = uLife.x == 3.0 ? 1.0 - smoothstep(0.45, 0.5, fract(uTime * 0.09 + aPath.w)) : 1.0;
      if (uFlat < 0.5) p.x += sin(beat + p.z * 5.0) * uLife.z * back * back * (1.0 - 0.6 * sleep) * work;
      else if (uFlat < 1.5) p.y += sin(beat + p.z * 3.2) * uLife.z * back * back;
      else if (uFlat < 2.5) p.y += sin(uTime * uLife.y + own - abs(p.x) * 4.0) * uLife.z * p.x * p.x * 3.0;
      else if (uFlat < 3.5) p.x += sin(beat + p.z * 3.0) * uLife.z * max(0.0, abs(p.y) - 0.25);
      else {
        // The mantle snaps shut and pushes; the arms close behind it and drift open again.
        float jet = pow(sin(beat) * 0.5 + 0.5, 4.0), arms = smoothstep(-0.25, -0.6, p.z);
        p.xy *= mix(1.0 - 0.24 * jet, 1.5 - 0.7 * jet, arms);
        p.z += 0.16 * sin(beat - 1.2);
        if (aPart == 1.0) p.y += sin(uTime * 7.0 + p.z * 14.0) * abs(position.x) * 0.35;
      }
      if (aPart == 1.0 && abs(position.x) > 0.05 && uFlat < 3.5) {
        float row = uTime * max(uLife.y * 0.7, 2.6) + own;
        p.y += sin(row) * abs(position.x) * uFins * work;
        p.z += cos(row) * abs(position.x) * uFins * 0.5 * work;
      }
    }
    if (aPart == 2.0) p.y += max(0.0, sin(uTime * 9.0 + position.z * 40.0 + sign(position.x))) * 0.03;
    vec3 shift = vec3(0.0);
    if (uLife.x < 0.5) {
      float turn = uTime * aPath.y / max(aPath.x, 0.4) + own, way = sign(aPath.y);
      vec3 at = vec3(cos(turn), 0.0, sin(turn)) * aPath.x * (1.0 - 0.6 * sleep) + vec3(0.0, sin(uTime * 0.6 + own) * aPath.z * (1.0 - 0.8 * sleep) - uSink * sleep, 0.0);
      vec3 off = home + at - uFish;
      float near = length(off) + 0.001;
      at += off / near * uLife.w * (1.0 - smoothstep(uLife.w * 0.4, uLife.w * 1.9, near));
      vec2 h = vec2(-sin(turn), cos(turn)) * way;
      p = vec3(p.x * h.y + p.z * h.x, p.y, p.z * h.y - p.x * h.x);
      n = vec3(n.x * h.y + n.z * h.x, n.y, n.z * h.y - n.x * h.x);
      shift = at;
    } else if (uLife.x < 1.5) {
      // Peeks out, and draws back from whoever comes close.
      float near = 1.0 - smoothstep(uLife.w * 0.5, uLife.w * 1.4, distance(home, uFish));
      p.x += sin(uTime * uLife.y + own + p.y * 3.0) * uLife.z * (abs(p.y) + max(0.0, p.z));
      p += normalize(vec3(0.0, -aPath.y, -aPath.x) - 0.0001) * near * aPath.z;
      p.z += sin(uTime * 0.7 + own) * 0.06 * aPath.x;
    } else if (uLife.x < 2.5) {
      p.y += sin(uTime * uLife.y + position.z * 9.0 + own) * uLife.z * 0.3 * position.y;
      p.z += sin(uTime * 0.13 * aPath.y + own) * aPath.x;
    } else if (uLife.x < 3.5) {
      // Runs under the surface, takes off, glides and falls back, over and over.
      float k = fract(uTime * 0.09 + aPath.w), air = max(0.0, sin((k - 0.45) * 5.7) * step(0.45, k));
      float slope = k > 0.45 ? cos((k - 0.45) * 5.7) * 0.5 : 0.0;
      p.yz = vec2(p.y + p.z * slope, p.z - p.y * slope);
      shift = vec3(0.0, air * 2.6 - 0.9, (k - 0.5) * aPath.x) ;
      p *= smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.94, 1.0, k));
    } else p += vec3(sin(uTime * 0.5 + own) * 0.12, sin(uTime * 0.8 + own) * 0.12, sin(uTime * 0.4 + own * 2.0) * 0.2);
    // Squid leave a cloud of ink between them and the visitor.
    if (aPart == 5.0) {
      float scare = 1.0 - smoothstep(1.2, 4.0, distance(home + shift, uFish));
      p = mix(vec3(0.0), p * (1.0 + 0.2 * sin(position * 30.0 + uTime * 2.0).x), smoothstep(0.3, 0.9, scare));
    }
    if (uLife.x == 0.0) p += shift / size;
    else if (uLife.x == 3.0) p += shift / size;
  `,
  head: `${FISHY} ${COAT} varying float vRaw; uniform vec3 uA[3], uB[3], uC[3]; uniform int uSkin;`,
  paint: /* glsl */ `
    float kind = floor(vRaw + 0.5);
    if (kind == 5.0 && noise(vWorld * 2.2 + uTime * 0.3) < 0.42) discard;
    light += 0.1 + web * 0.18;
    vec3 a = threeTones(uA, light), b = threeTones(uB, light), c = threeTones(uC, light), q = vObj;
    col = kind == 1.0 || kind == 4.0 ? b : a;
    if (uSkin == 1) { // clown: three white bands with dark lines, the middle one bent forward; fins with a dark edge
      float band = min(min(abs(q.z - 0.235 + q.y * q.y * 2.0), abs(q.z + 0.02 - 0.055 * max(0.0, 1.0 - abs(q.y + 0.01) * 11.0))), abs(q.z + 0.29) + 0.012);
      vec3 ink = b * 0.28;
      col = kind == 1.0 ? mix(mix(a, ink, edge(0.7, vGrow)), c, edge(0.93, vGrow)) : mix(ink, a, edge(0.066, band));
      if (kind == 0.0) col = mix(c, col, edge(0.05, band));
    } else if (uSkin == 14) { // butterfly: white in front, yellow behind, thin slanted lines, a mask over the eye
      float brush = (noise(q * 26.0) - 0.5) * 0.05, slant = abs(fract((q.z * 0.8 + abs(q.y - 0.02) * 0.9) * 15.0) - 0.5);
      vec3 rear = mix(a, c, edge(-0.02, brush - q.z - 0.05 + q.y * 0.5));
      col = mix(mix(b, rear, 0.35), rear, edge(0.09, slant + step(0.22, q.z) + step(q.z, -0.3)));
      col = mix(b, col, edge(0.03, abs(q.z - 0.36 + (q.y - 0.05) * 0.25)));
      col = mix(b, col, edge(0.075, length(vec2(q.z + 0.13, q.y - 0.17))));
      if (kind == 1.0) col = mix(mix(c, b, edge(0.72, vGrow)), a, edge(0.88, vGrow));
    } else if (uSkin == 15) { // emperor angelfish: golden lines on blue, a dark mask with bright rims, a golden tail
      float line = abs(fract((q.y + q.z * 0.3 + 0.012 * sin(q.z * 22.0)) * 15.0) - 0.5), mask = abs(q.z - 0.345 + q.y * 0.35), collar = abs(q.z - 0.17 + q.y * q.y * 1.4);
      col = mix(b, a, edge(0.17, line));
      col = mix(col, mix(a, uA[2], 0.55), edge(0.17, q.z + q.y * q.y * 1.4));
      col = mix(c, mix(uA[2], col, edge(0.058, mask)), edge(0.046, mask));
      col = mix(c, mix(uA[2], col, edge(0.05, collar)), edge(0.038, collar));
      if (kind == 1.0) col = q.z < -0.36 ? b : mix(q.y > 0.0 ? mix(b, a, edge(0.2, abs(fract(vGrow * 3.0) - 0.5))) : c, uA[2], edge(0.9, vGrow));
    } else if (uSkin == 16) { // barracuda: silver, barred along the back, a long jaw
      float brush = (noise(q * 30.0) - 0.5) * 0.02, bar = abs(fract(q.z * 19.0 - q.y * 4.0) - 0.5), jaw = abs(q.y + 0.02 - (0.5 - q.z) * 0.11);
      col = mix(c, mix(a, b, 0.25), edge(-0.012, q.y + brush));
      col = mix(col, b, edge(0.036, q.y + brush) * 0.8);
      col = mix(b, col, clamp(edge(0.2, bar + brush * 4.0) + 1.0 - step(0.004, q.y) + step(0.24, q.z), 0.0, 1.0));
      if (kind == 1.0) col = mix(mix(a, b, 0.35), b, edge(0.62, vGrow));
      col *= 1.0 - 0.6 * (1.0 - edge(0.005, jaw)) * step(0.375, q.z) * (1.0 - step(0.5, kind));
    } else if (uSkin == 17) { // puffer: a sandy back with dark freckles, a white belly, pale spines, a beak
      float brush = noise(q * 8.0) - 0.5, ray = abs(fract(atan(q.y + 0.03, 0.18 - q.z) * 4.0) - 0.5);
      col = mix(c, mix(uA[0] * (0.35 + 0.35 * light), mix(a, b, 0.25), edge(0.43, noise(q * 19.0))), edge(-0.03, q.y + brush * 0.13));
      if (kind == 1.0) col = mix(b * 0.72, b, edge(0.13, ray));
      if (kind == 4.0) col = mix(c, b, edge(0.02, q.y) * 0.5);
      float bite = length(vec2(q.x, (q.y - 0.012) * 1.35));
      col = mix(col, mix(b * 0.8, c, edge(0.0, 0.047 - bite)) * (0.3 + 0.7 * edge(0.005, abs(q.y - 0.012 + q.x * q.x * 5.0))), step(0.42, q.z) * (1.0 - edge(0.062, bite)));
    } else if (uSkin == 18) { // sunfish: slate above, silver below, mottled where they meet
      float brush = noise(q * vec3(4.0, 5.0, 5.0)) - 0.5, fine = noise(q * 17.0), low = q.y + brush * 0.6 + 0.04, lip = length(vec2(q.y - 0.03, q.x));
      vec3 back = mix(a, b, 0.5);
      col = mix(c, mix(back, mix(a, c, 0.5), edge(0.6, fine) * (1.0 - edge(0.2, low))), edge(-0.05, low));
      col = mix(col, mix(col, back, 0.6), edge(0.63, fine) * (1.0 - edge(-0.05, low)));
      col = mix(col, mix(vec3(0.02, 0.02, 0.05), mix(c, col, edge(0.05, lip)), edge(0.021, lip)), step(0.42, q.z));
      if (kind == 1.0) col = mix(back, b, edge(0.5, vGrow + brush * 0.3));
    } else if (uSkin == 19) { // squid: colour runs along the body in waves, and the freckles open where it passes
      float wave = sin(q.z * 7.0 - uTime * 1.6 + vSeed * 30.0) * 0.5 + 0.5, blur = noise(q * 7.0) - 0.5;
      col = mix(mix(a, vec3(1.0, 0.93, 0.9) * (0.6 + 0.4 * light), 0.55), a, edge(-0.045, q.y + blur * 0.06));
      col = mix(col, b, edge(0.62, wave + blur * 0.7) * 0.8);
      col = mix(c, col, edge(0.26 + 0.12 * wave, noise(q * vec3(36.0, 36.0, 28.0))));
      if (kind == 1.0) col = mix(col, c, edge(0.86, vGrow));
    } else if (uSkin == 20) { // moray: dark patches that fit together like a giraffe's, wine inside the mouth
      vec2 g = vec2(q.z + q.y * 0.5, atan(q.x, q.y - 0.12) * 0.1) * 15.0 + (vec2(noise(q * 13.0), noise(q * 13.0 + 7.0)) - 0.5) * 1.1;
      g.x += 0.5 * mod(floor(g.y), 2.0);
      vec2 f = abs(fract(g) - 0.5);
      col = mix(a, b, edge(0.36, max(f.x, f.y)));
      if (kind == 1.0) col = mix(col, b, edge(0.7, vGrow));
      col = mix(col, vec3(0.5, 0.1, 0.17) * (0.5 + 0.6 * light), step(0.29, q.z) * step(abs(q.y - 0.13), 0.03) * edge(0.3, q.y > 0.13 ? -N.y : N.y));
      if (kind == 4.0) col = c;
    } else if (uSkin == 21) { // lobster: deep blue freckled with cream, coral at the joints, the feelers and the tips of the claws
      col = mix(c, a, edge(0.27, noise(q * 34.0)));
      if (kind == 0.0 && q.z < 0.0) col = mix(b, col, edge(0.1, fract((-q.z - 0.004) * 15.0)));
      if (kind == 1.0) col = mix(b, col, smoothstep(0.02, 0.05, min(abs(abs(q.x) - 0.13) + step(0.4, q.z), 0.62 - q.z)));
      if (kind == 2.0 || kind == 4.0) col = mix(a, b, edge(kind == 4.0 ? 0.0 : 0.24, abs(q.x)));
    } else if (uSkin == 22) { // seahorse: rings of plate, each with a pale rim, freckles on the cheeks
      float ring = abs(fract(vGrow * 30.0) - 0.5);
      col = mix(mix(a, c, 0.3), a, edge(-0.02, 0.075 - q.z + q.y * 0.02));
      if (kind == 0.0) col = mix(col, mix(col, c, 0.6), 1.0 - edge(0.13, ring));
      if (kind == 0.0) col = mix(b, col, max(edge(0.42, noise(q * 26.0)), 1.0 - edge(0.17, ring)));
      if (kind == 1.0) col = mix(a, b, 1.0 - edge(0.15, abs(fract(vGrow * 4.0) - 0.5)));
    } else if (uSkin == 23) { // hermit crab: a cream shell with a brown ribbon wound round it, a coral crab with pale knuckles
      if (kind == 4.0) col = mix(mix(uA[1], uA[2], 0.5) * (0.5 + 0.5 * light), c, edge(0.13, abs(noise(vec3(vGrow * 9.0, q.yz * 5.0)) - 0.42 + 0.05 * sin(vGrow * 90.0))));
      else col = mix(c, b, edge(0.3, noise(q * 30.0)));
    } else if (uSkin == 24) { // garden eel: orange and white, with a big dark eye
      float eye = length(vec3(abs(q.x) - 0.028, q.y - 0.893, q.z - 0.165));
      col = mix(a, b, edge(0.24, abs(fract(q.y * 7.0 + q.z * 5.0 + noise(q * 9.0) * 0.4) - 0.5)));
      col = mix(vec3(0.02, 0.01, 0.04), mix(a, col, edge(0.03, eye)), edge(0.019, eye));
    } else if (uSkin == 25) { // sea slug: four dresses, each with its lines along the back and its own hem
      float own = fract(vSeed * 17.0), tone = 0.42 + 0.58 * clamp(floor(light * 3.0 + 0.4) / 3.0, 0.0, 1.0), line = abs(fract(abs(q.x + (noise(q * 9.0 + vSeed * 7.0) - 0.5) * 0.08) * 13.0) - 0.5);
      vec3 cloth = own < 0.3 ? vec3(0.97, 0.96, 1.0) : own < 0.55 ? vec3(0.15, 0.36, 0.86) : own < 0.8 ? vec3(0.56, 0.26, 0.68) : vec3(1.0, 0.78, 0.22);
      vec3 trim = own < 0.3 ? uB[1] : own < 0.55 ? vec3(1.0, 0.82, 0.2) : own < 0.8 ? vec3(1.0, 0.62, 0.3) : vec3(0.2, 0.13, 0.34);
      col = mix(trim, cloth, kind == 4.0 ? 1.0 - edge(0.62, vGrow) : edge(0.13, line)) * tone;
    } else if (uSkin == 2) { // blue tang: a dark sweep on the side, a bright tail
      float sweep1 = length((q.yz - vec2(0.03, -0.02)) * vec2(1.7, 0.8));
      if (kind == 0.0) col = mix(c, a, edge(0.03, abs(sweep1 - 0.17) - 0.035));
      if (kind == 1.0) col = q.z < -0.36 ? b : a;
    } else if (uSkin == 3) { // cleaner shrimps
      col = coat(a, b, q * 1.92, N, kind, vGrow, fract(vSeed * 17.0));
    } else if (uSkin == 4) { // lionfish: many stripes
      col = mix(b, a, edge(0.5, fract((kind == 1.0 ? vGrow * 1.2 : q.z * 1.6) * 5.0 + noise(q * 9.0) * 0.6)));
    } else if (uSkin == 5) { // mandarin: winding ribbons
      float maze = abs(noise(q * 13.0 + vSeed * 7.0) - 0.5);
      col = mix(b, col, edge(0.075, maze));
      if (kind == 1.0 || kind == 4.0) col = mix(b, c, edge(0.6, vGrow));
    } else if (uSkin == 6) { // parrot: scales with a rosy rim
      vec2 g = vec2(q.z * 15.0, q.y * 13.0); g.x += 0.5 * mod(floor(g.y), 2.0);
      if (kind == 0.0) col = mix(a, b, edge(0.42, length(fract(g) - 0.5)) * step(q.z, 0.3));
    } else if (uSkin == 7) { // spots over a pale belly
      float spot = length(fract(q.xz * 11.0 + 0.3 * floor(q.zx * 11.0)) - 0.5);
      col = mix(c, col, max(edge(0.26, spot), 1.0 - step(0.0, q.y)));
      col = mix(c, col, edge(-0.03, q.y + 0.02 * sin(q.z * 20.0)));
    } else if (uSkin == 8) { // countershaded: dark back, pale belly, dark tips
      col = mix(c, a, edge(-0.02, q.y + (noise(q * 9.0) - 0.5) * 0.02));
      if (kind == 1.0) col = mix(a, b, edge(0.8, vGrow));
      if (kind == 0.0) col = mix(a * 0.6, col, edge(0.008, min(abs(fract(q.z * 34.0) - 0.5) * 0.03 + 0.002, 1.0) + step(0.03, abs(q.z - 0.27)) + step(0.03, abs(q.y))));
    } else if (uSkin > 10 && uSkin < 14) { // the big ones: a dark back, a pale belly, a line for the mouth, slits for the gills
      float brush = (noise(q * vec3(16.0, 16.0, 11.0)) - 0.5) * 0.024, y = q.y + brush, round1 = atan(abs(q.x), q.y + 0.02), lip, slit;
      c = threeTones(uC, light + 0.22);
      if (uSkin == 13) { // dolphin: the back dips under the fin, a warm patch before it, a grey one behind
        float cape = 0.032 - 0.062 * exp(-pow((q.z + 0.01) * 9.0, 2.0)) + 0.03 * smoothstep(0.3, 0.42, q.z);
        col = mix(c, q.z > 0.02 ? mix(c, vec3(1.0, 0.72, 0.38) * (0.55 + 0.45 * light), 0.62) : a, edge(-0.036, y));
        col = mix(col, b, max(edge(cape, y), edge(0.43, q.z) * edge(-0.03, q.y)));
        lip = abs(q.y + 0.031 - 1.6 * max(0.0, 0.41 - q.z) * max(0.0, 0.41 - q.z) * 9.0) + step(q.z, 0.375);
        slit = 1.0;
        if (kind == 1.0) col = b;
      } else {
        // A wedge of the belly runs forward along the flank.
        float belly = -0.012 + 0.032 * smoothstep(0.1, -0.12, q.z) * smoothstep(-0.34, -0.2, q.z);
        vec3 back = mix(a, a * vec3(0.66, 0.74, 0.86), edge(0.042, y));
        if (uSkin == 12) { // whale shark: rows of dots between pale bars, small ones on the head
          vec2 g = vec2(q.z * mix(17.0, 30.0, smoothstep(0.28, 0.36, q.z)), round1 * 3.6);
          float dot1 = length((fract(g) - 0.5) * vec2(0.9, 1.0)), bar = min(fract(g.x), 1.0 - fract(g.x));
          back = mix(back, c, max(1.0 - edge(0.2, dot1), (1.0 - edge(0.045, bar + 0.03 * noise(q * 60.0))) * step(q.z, 0.3)) * (kind == 0.0 ? 1.0 : 0.0));
          if (kind == 1.0) back = mix(a, c, 1.0 - edge(0.2, length(fract(q.zy * 24.0) - 0.5)));
        }
        col = mix(c, back, edge(belly, y));
        lip = uSkin == 12 ? abs(q.y) + step(q.z, 0.462) : abs(q.y + 0.014 + (0.46 - q.z) * 0.16) + step(q.z, 0.385) + step(0.478, q.z);
        float row = (q.z - 0.228 + q.y * q.y * 6.0) * 58.0;
        slit = abs(fract(row) - 0.5) * 0.02 + step(row, 0.0) + step(5.0, row) + step(0.036, abs(q.y + 0.002));
        if (kind == 1.0) {
          col = uSkin == 12 ? back : mix(a, a * vec3(0.66, 0.74, 0.86), 0.5);
          if (uSkin == 11) col = mix(mix(col, c, edge(0.56, vGrow + brush * 2.0)), b, edge(0.66, vGrow + brush * 2.0));
          // The side fins are white below.
          col = mix(col, c, edge(0.3, -N.y));
        }
      }
      if (kind == 0.0) col *= 1.0 - 0.62 * max(1.0 - edge(0.0022, lip), 1.0 - edge(0.0024, slit));
    } else if (uSkin == 10) { // freckles
      col = mix(col, kind == 0.0 ? b : a, edge(0.66, noise(q * 17.0)));
    }
    // Those that swim with the tail are the ones with scales and a snout to put a mouth on.
    ${flat || way || [8, 11, 12, 13, 16, 17].includes(skin) ? '' : 'vec3 said = mouth(col, q); if (kind == 0.0) col = said; if (kind < 1.5) col = fishy(col, q, N, kind, vWorld);'}
    if (kind == 3.0) {
      vec3 eye = normalize(cameraPosition - vWorld);
      float into = dot(N, eye);
      col = mix(vec3(1.0, 0.98, 0.92), uB[2] * 0.8, edge(0.36, into));
      col = mix(col, vec3(0.012, 0.006, 0.035), edge(0.62, into));
      col = mix(col, vec3(1.0), edge(0.93, dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))));
    }
    if (kind == 5.0) col = vec3(0.03, 0.02, 0.08);
    // At night: a row of lights along the flank, the edges of the fins and every ornament. The hunters and the dolphins stay dark.
    else if (uGlow > 0.7 && uSkin != 8 && uSkin != 16 && (uSkin < 11 || uSkin > 13) && kind != 3.0) {
      float dots = 1.0 - edge(0.3, length(vec2(fract(q.z * 13.0) - 0.5, (q.y + 0.03) * 13.0)));
      float where = kind == 0.0 ? dots : kind == 1.0 ? edge(0.8, vGrow) * 0.5 : kind == 4.0 && uSkin != 23 ? 0.6 : 0.0;
      glow = alive(mix(uPlankton, b, 0.45), vWorld) * where;
    }
  `,
})

const rocks = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 5)
const rock = () => rocks[Math.floor(rand() * rocks.length)]
const level = (yaw) => new Quaternion().setFromAxisAngle(UP, yaw)
// Homes: position, turn and path (radius, speed, rise, own).
const overRock = (lift, wide, speed, many = 1) => {
  let k, turn = 0, a = 0
  return (i) => {
    if (i % many === 0) { k = rock(); a = rand() * 6.28 }
    turn = (rand() < 0.5 && many === 1 ? -1 : 1) * speed * range(0.85, 1.15)
    const x = k.x + Math.cos(a) * k.r * 0.5 + (many > 1 ? range(-0.7, 0.7) : 0), z = k.z + Math.sin(a) * k.r * 0.5 + (many > 1 ? range(-0.7, 0.7) : 0)
    return clearing(x, z, range(...wide), range(...lift), turn, many > 1 ? 0.25 : 0.5, many > 1 ? (i % many) / many * 0.35 : rand())
  }
}
// High enough for the whole circle and for the small one of the night.
function clearing(x, z, r, lift, speed, rise, own) {
  let top = -Infinity
  for (let i = 0; i < 24; i++) for (const k of [0, 0.4, 0.8, 1.1]) top = Math.max(top, floor(x + Math.cos(i * 0.262) * r * k, z + Math.sin(i * 0.262) * r * k))
  return { pos: V(x, Math.min(top + lift, SURFACE - 2), z), path: [r, speed, rise, own] }
}
const patrol = (list, lift, speed) => (i) => { const [x, z, r] = list[i % list.length]; return clearing(x * WIDE, z * WIDE, r * WIDE, lift, speed * (i % 2 ? -1 : 1), 0.7, rand()) }
const onFloor = (ring, path = [0, 0, 0, 0], lean = 1) => () => {
  let x, z
  do { const k = rock(), a = rand() * 6.28, d = k.r * range(...ring); x = k.x + Math.cos(a) * d; z = k.z + Math.sin(a) * d } while (Math.hypot(x - DEN.x, z - DEN.z) < 5.4 || Math.hypot(x, z) < 6)
  const up = V(floor(x - 0.4, z) - floor(x + 0.4, z), 0.8, floor(x, z - 0.4) - floor(x, z + 0.4)).normalize().lerp(UP, 1 - lean).normalize()
  return { pos: V(x, floor(x, z), z), turn: new Quaternion().setFromUnitVectors(UP, up).multiply(level(rand() * 6.28)), path: [...path.slice(0, 3), rand()] }
}
// Looks out from the foot of a rock.
const den = (i) => {
  const k = rocks[(i * 5 + 2) % rocks.length], a = i * 2.4, x = k.x + Math.cos(a) * k.r * 0.95, z = k.z + Math.sin(a) * k.r * 0.95
  return { pos: V(x, floor(x, z) + 0.12, z), turn: level(Math.atan2(Math.cos(a), Math.sin(a))), path: [1, 0.2, 0.55, rand()] }
}
const bed = (many) => { let c; return (i) => {
  if (i % many === 0) do { const z = range(20, 100) * WIDE; c = [pathX(z) + (rand() < 0.5 ? -1 : 1) * range(5, 14), z] } while (mounds.some((k) => Math.hypot(k.x - c[0], k.z - c[1]) < k.r + 3))
  const x = c[0] + range(-1.8, 1.8), z = c[1] + range(-1.8, 1.8)
  return { pos: V(x, floor(x, z), z), turn: level(range(-0.4, 0.4)), path: [0, 1, 1, rand()] }
} }

// Written as: shape, how many, size, homes, look. radius and reach decide when it is skipped.
const SPECIES = {
  clown: { make: () => fish({ tall: 0.17, wide: 0.55, tail: 0.15, top: 0.085, low: 0.09, side: 0.19, fork: -0.05 }), n: 30, size: [0.55, 0.8], look: { sink: 0.35, colors: ['coral', 'wine', 'foam'], skin: 1, beat: 13, shy: 1.2 } },
  tang: { make: () => fish({ tall: 0.24, wide: 0.34, tail: 0.19, top: 0.07, low: 0.06 }), n: 36, size: [0.8, 1.1], home: overRock([2.4, 3.4], [3, 5], 1.7, 9), look: { sink: 1.4, colors: ['azure', 'yellow', 'ink'], skin: 2, beat: 10, shy: 2.6 } },
  butterfly: { make: () => fish({ tall: 0.29, wide: 0.24, nose: 0.55, tail: 0.13, top: 0.1, low: 0.1, fork: -0.02 }), n: 26, size: [0.7, 1], home: overRock([1.3, 2.4], [0.8, 2], 0.7, 2), look: { sink: 0.5, colors: ['foam', 'ink', 'yellow'], skin: 14, beat: 7 } },
  angel: { make: () => fish({ tall: 0.29, wide: 0.3, tail: 0.16, top: 0.13, low: 0.12, fork: -0.05 }), n: 14, size: [1.2, 1.7], home: overRock([1.8, 3], [2, 3.6], 0.9), look: { sink: 0.8, colors: ['azure', 'yellow', 'ink'], skin: 15, beat: 5 } },
  lionfish: { make: lion, n: 9, size: [1.3, 1.8], home: overRock([1, 1.8], [0.8, 1.8], 0.28), look: { colors: ['foam', 'wine'], skin: 4, beat: 2, bend: 0.04, fins: 0.4, shy: 1.4 } },
  mandarin: { make: () => fish({ tall: 0.14, wide: 0.8, nose: 0.3, tail: 0.13, top: 0.18, low: 0.05, side: 0.2, fork: 0.03 }), n: 22, size: [0.4, 0.55], home: overRock([0.7, 1], [0.4, 0.9], 0.3), look: { sink: 0.3, colors: ['azure', 'coral', 'lagoon'], skin: 5, beat: 6, shy: 1 } },
  parrot: { make: () => fish({ tall: 0.2, wide: 0.55, nose: 0.3, tail: 0.17, top: 0.06, low: 0.05, fork: 0.03 }), n: 14, size: [1.5, 2.1], home: overRock([1.6, 2.6], [2.4, 4.4], 1.3), look: { sink: 0.7, colors: ['lagoon', 'anemone'], skin: 6, beat: 7, shy: 2.6 } },
  puffer: { make: puffer, n: 10, size: [0.8, 1.2], home: overRock([1.2, 2], [0.8, 2], 0.4), look: { sink: 0.4, colors: ['shell', 'peach', 'foam'], skin: 17, beat: 8, bend: 0.03, fins: 0.7, shy: 1.5 } },
  sunfish: { make: sunfish, n: 2, size: [4.6, 5.4], home: patrol([[34, 26, 10], [-40, 108, 8]], 9, 0.8), reach: 130, look: { colors: ['jelly', 'whale'], skin: 18, beat: 2, flat: 3, bend: 0.4, shy: 4 } },
  flying: { make: flying, n: 14, size: [0.9, 1.3], home: () => { const z = range(6, 150) * WIDE; return { pos: V(pathX(z) + range(-24, 24), SURFACE, z), path: [range(16, 26), 0, 0, rand()] } }, radius: 15, reach: 130, look: { colors: ['whale', 'jelly', 'foam'], skin: 8, way: 3, beat: 20, bend: 0.12, fins: 0 } },
  napoleon: { make: () => fish({ tall: 0.25, wide: 0.5, nose: 0.34, brow: 0.32, tail: 0.18, top: 0.07, low: 0.07, fork: -0.03, eye: 0.03 }), n: 3, size: [3.2, 4], home: patrol([[-14, 34, 9], [20, 66, 9], [-18, 78, 8]], 2.6, 1), reach: 120, look: { sink: 0.9, colors: ['lagoon', 'moss'], skin: 6, beat: 3, shy: 3.4 } },
  barracuda: { make: barracuda, n: 8, size: [2.4, 3.1], home: overRock([4.6, 6], [5, 8], 0.8, 4), look: { colors: ['jelly', 'whale', 'foam'], skin: 16, beat: 4, bend: 0.06, shy: 3 } },
  blacktip: { make: shark, n: 4, size: [5, 6.2], home: patrol([[4, 48, 24], [-6, 84, 20], [18, 30, 17], [-20, 52, 16]], 3.4, 2.4), reach: 130, look: { colors: ['stone', 'ink', 'foam'], skin: 11, beat: 3.4, bend: 0.16, fins: 0, shy: 5 } },
  hammerhead: { make: hammerhead, n: 3, size: [6.4, 7.6], home: patrol([[34, 96, 15], [-32, 118, 14], [30, 128, 16]], 7, 2.2), reach: 140, look: { colors: ['stone', 'whale', 'foam'], skin: 11, beat: 2.8, bend: 0.16, fins: 0, shy: 5 } },
  eagle: { make: stingray, n: 5, size: [2.8, 3.6], home: patrol([[8, 20, 12], [-24, 60, 10], [20, 82, 12], [-10, 104, 11], [0, 134, 14]], 1.6, 1.7), reach: 120, look: { colors: ['whale', 'whale', 'foam'], skin: 7, flat: 2, beat: 2.4, bend: 0.32, shy: 3 } },
  squid: { make: squid, n: 14, size: [0.9, 1.3], home: overRock([3.6, 5], [2.4, 4], 1.1, 7), look: { colors: ['anemone', 'peach', 'ruby'], skin: 19, beat: 4, flat: 4, shy: 3.4 } },
  seahorse: { make: seahorse, n: 24, size: [0.7, 1], home: onFloor([0.6, 1.2], [0, 0, 0], 0.2), look: { colors: ['yellow', 'coral', 'foam'], skin: 22, way: 1, beat: 1.4, bend: 0.05, shy: 1.4 } },
  slugs: { make: slug, n: 46, size: [0.5, 0.95], home: onFloor([0.2, 1.1], [0.3, 1, 0]), look: { colors: ['jelly', 'coral', 'foam'], skin: 25, way: 2, beat: 2, bend: 0.5 } },
  cucumber: { make: cucumber, n: 22, size: [0.9, 1.5], home: onFloor([1.1, 1.7], [0.4, 0.6, 0]), look: { colors: ['wine', 'coral'], skin: 10, way: 2, beat: 1.2, bend: 0.5 } },
  hermit: { make: hermit, n: 34, size: [0.8, 1.3], home: onFloor([1.1, 1.8], [1.2, 1.6, 0]), look: { colors: ['shell', 'coral', 'foam'], skin: 23, way: 2, beat: 5, bend: 0.12 } },
  lobster: { make: lobster, n: 14, size: [1.2, 1.7], home: den, look: { colors: ['whale', 'coral', 'foam'], skin: 21, way: 1, beat: 1.2, bend: 0.03, shy: 2.6 } },
  moray: { make: moray, n: 12, size: [1.7, 2.4], home: (i) => { const d = den(i + 14); d.pos.y += 0.35; return d }, look: { colors: ['shell', 'lime', 'foam'], skin: 20, way: 1, beat: 1.5, bend: 0.12, shy: 2.6 } },
  eels: { make: eel, n: 90, size: [0.8, 1.3], home: bed(18), look: { colors: ['foam', 'peach'], skin: 24, way: 1, beat: 1.8, bend: 0.16, shy: 4 } },
  cleaners: { make: cleaner, n: 40, size: [0.6, 0.9], home: onFloor([0.1, 0.8], [0.15, 2, 0]), look: { colors: ['ruby', 'foam'], skin: 3, way: 2, beat: 6, bend: 0.3 } },
}

function populate(name, { make, n, size, home, look, radius, reach = 60 }) {
  const mesh = new InstancedMesh(make(), material(look), n), path = new Float32Array(n * 4), m = new Matrix4(), q = new Quaternion()
  for (let i = 0; i < n; i++) {
    const h = home(i), s = range(...size)
    path.set(h.path, i * 4)
    mesh.setMatrixAt(i, m.compose(h.pos, h.turn ?? q.identity(), V(s, s, s)))
  }
  const extra = new InstancedBufferAttribute(path, 4)
  mesh.geometry.setAttribute('aPath', extra)
  mesh.name = name
  mesh.frustumCulled = false
  const widest = look.way ? 0 : Math.max(...Array.from({ length: n }, (_, i) => path[i * 4]))
  // Only the plentiful ones are halved on weak devices.
  if (reach) thin(mesh, (radius ?? widest + 1.5) / size[0] + 1, reach, extra, n > 20)
  return mesh
}

// Big swimmers that come by. With stay, they keep the visitor company for that many seconds before moving on.
// With delays, each one jumps out of the water that long after the visitor does.
const JUMP = 9, FALL = 12, AIRTIME = (2 * JUMP) / FALL
function passing(mesh, { first, again, speed, side, lift, stay, delays }) {
  const pos = mesh.position, goal = new Vector3(), m = new Matrix4(), tilt = new Matrix4(), at = new Vector3()
  const rest = Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return m.clone() })
  let wait = first, clock = 0, yaw = 0, hand = 1, air = null
  function jump(dt, spout) {
    air += dt
    if (air >= 0) mesh.visible = true
    delays.forEach((delay, i) => {
      const u = air - delay, climb = JUMP - FALL * u
      const w = MathUtils.smoothstep(u, -0.35, 0) * (1 - MathUtils.smoothstep(u, AIRTIME, AIRTIME + 0.4))
      m.multiplyMatrices(rest[i], tilt.makeRotationX(-Math.atan2(climb, 7) * w))
      m.elements[13] = lerp(rest[i].elements[13], SURFACE + JUMP * u - (FALL / 2) * u * u - pos.y, w)
      mesh.setMatrixAt(i, m)
      if ([0, AIRTIME].some((t) => u >= t && u - dt < t)) spout?.(i, at.setFromMatrixPosition(m).applyAxisAngle(UP, yaw).add(pos))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (air > Math.max(...delays) + AIRTIME + 0.4) air = null
  }
  mesh.visible = false
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim, spout) {
      if (delays && air === null && swim.leap === 2 && swim.vel.y > 0) {
        // From afar they come up beside the visitor, unseen until the camera has left the water too.
        if (!mesh.visible || pos.distanceTo(swim.pos) > 25) {
          yaw = swim.yaw
          hand = Math.random() < 0.5 ? 1 : -1
          mesh.visible = false
          pos.set(swim.pos.x + Math.sin(yaw) * 11 + Math.cos(yaw) * 2 * hand, SURFACE - 3, swim.pos.z + Math.cos(yaw) * 11 - Math.sin(yaw) * 2 * hand)
        }
        clock = 0
        air = -0.25
      }
      if (!mesh.visible && air === null) {
        if ((wait -= dt) > 0) return
        yaw = swim.yaw
        hand = Math.random() < 0.5 ? 1 : -1
        clock = 0
        mesh.visible = true
        pos.set(swim.pos.x - Math.sin(yaw) * 58 + Math.cos(yaw) * side * hand, swim.pos.y + lift, swim.pos.z - Math.cos(yaw) * 58 - Math.sin(yaw) * side * hand)
      }
      clock += dt
      if (stay && clock < stay) {
        const f = Math.sin(swim.yaw), g = Math.cos(swim.yaw)
        const lead = air === null ? 5 : 11, out = (air === null ? side : 2) * hand
        goal.set(swim.pos.x + f * lead + g * out, Math.min(swim.pos.y + lift, SURFACE - 2.5), swim.pos.z + g * lead - f * out).sub(pos)
        const far = goal.length()
        pos.addScaledVector(goal, Math.min(speed * dt, far * (1 - Math.exp(-1.6 * dt))) / (far + 0.001))
        yaw += angleDiff(far > 9 ? Math.atan2(goal.x, goal.z) : swim.yaw, yaw) * (1 - Math.exp(-2.5 * dt))
      } else {
        pos.x += Math.sin(yaw) * speed * dt
        pos.z += Math.cos(yaw) * speed * dt
      }
      // Over whatever is ahead, never through the surface.
      let top = -Infinity
      for (const k of [0, 6, 12]) top = Math.max(top, floor(pos.x + Math.sin(yaw) * k, pos.z + Math.cos(yaw) * k))
      const y = clamp(stay && clock < stay ? pos.y : swim.pos.y + lift, top + 4, SURFACE - 2.5)
      pos.y = lerp(pos.y, y, 1 - Math.exp(-0.9 * dt))
      mesh.rotation.y = yaw
      if (air !== null) jump(dt, spout)
      if (clock > (stay || 4) && pos.distanceTo(swim.pos) > 75) { mesh.visible = false; wait = again * (0.8 + Math.random() * 0.5) }
    },
  }
}

// Cleaning station: a big grouper hangs over its rock with the mouth open while shrimps and two wrasses go over it.
function createStation() {
  const L = 4.8, N = 18, W = 0.62
  const girth = (t) => (t < 0.42 ? lerp(0.088, 0.185, Math.sin((t / 0.42) * Math.PI / 2)) : lerp(0.045, 0.185, Math.max(0, Math.cos(((t - 0.42) / 0.58) * Math.PI / 2)) ** 0.9))
  const at = (z) => girth((0.5 - z) / 0.86)
  const body = mergeGeometries([
    part(0, sweep(Array.from({ length: N }, (_, i) => V(0, 0, 0.5 - (i / (N - 1)) * 0.86)), girth, 22, 0, 0.3).scale(W, 1, 1)),
    // Lips, and the throat behind them.
    part(4, withGrow(new TorusGeometry(0.088, 0.02, 8, 24), () => 0).scale(W, 1, 1).translate(0, 0, 0.5)),
    part(6, sweep([V(0, 0, 0.5), V(0, 0, 0.36), V(0, 0, 0.24)], (t) => 0.086 - 0.07 * t, 16).scale(W, 1, 1)),
    ...both((s) => part(2, ball(0.115, s * 0.075, -0.005, 0.2, 0.32, 1.05, 0.8, 16))),
    fin([[0, 0, -0.32], [0, 0.15, -0.44], [0, 0.17, -0.55], [0, 0.06, -0.58], [0, -0.06, -0.58], [0, -0.17, -0.55], [0, -0.15, -0.44]]),
    // Spiny back fin, one spike after another.
    part(1, leaf([...Array(17)].flatMap((_, i) => { const z = 0.2 - i * 0.026; return [0, at(z) * 0.9, z, 0, at(z) + (i % 2 ? 0.05 : 0.105) * (1 - i * 0.012), z - 0.02] }), [...Array(34)].map((_, i) => i % 2), [...Array(16)].flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))),
    fin([[0, -at(-0.12) * 0.8, -0.1], [0, -at(-0.14) - 0.1, -0.18], [0, -at(-0.2) - 0.09, -0.25], [0, -at(-0.24), -0.27]]),
    ...both((s) => fin([[s * 0.105, -0.05, 0.1], [s * 0.2, 0.04, 0], [s * 0.27, 0, -0.06], [s * 0.26, -0.08, -0.08], [s * 0.18, -0.12, -0.03]])),
    ...both((s) => fin([[s * 0.05, -0.16, 0.12], [s * 0.09, -0.27, 0.03], [s * 0.05, -0.25, 0]])),
    ...both((s) => part(3, ball(0.027, s * 0.098, 0.075, 0.355, 0.6, 1, 1, 14))),
  ]).scale(L, L, L)
  const uOpen = { value: 1 }
  const mesh = new Mesh(body, gouache({
    uniforms: { uOpen, uBody: tones('ruby'), uFin: tones('coral'), uDot: tones('azure') },
    vertexHead: 'attribute float aPart; varying float vRaw; uniform float uOpen;',
    move: /* glsl */ `
      vRaw = aPart;
      float k = smoothstep(1.3, 2.4, p.z), back = max(0.0, 0.3 - p.z);
      p.y *= mix(1.0, mix(0.3, 1.0, uOpen), k);
      p.x += sin(uTime * 1.6 + p.z * 1.2) * back * back * 0.035;
      // Gills and side fins keep it in place.
      if (aPart == 2.0) p.x += sign(p.x) * (0.05 + 0.05 * sin(uTime * 2.2)) * smoothstep(1.4, 0.5, p.z);
      if (aPart == 1.0 && abs(position.x) > 0.3) p.z += sin(uTime * 2.6 + position.y * 2.0) * (abs(position.x) - 0.4) * 0.45;
    `,
    head: 'varying float vRaw; uniform vec3 uBody[3], uFin[3], uDot[3];',
    paint: /* glsl */ `
      float kind = floor(vRaw + 0.5);
      light += 0.1 + web * 0.2 + (noise(vObj * vec3(2.0, 5.0, 2.0)) - 0.5) * 0.14;
      vec3 q = vObj * 3.1 + (noise(vObj * 1.7) - 0.5) * 0.9;
      float row = floor(q.y), dot1 = length(vec2(fract(q.z + 0.5 * mod(row, 2.0)) - 0.5, fract(q.y) - 0.5));
      float on = 1.0 - edge(0.17 + 0.07 * hash(vec3(floor(q.z + 0.5 * mod(row, 2.0)), row, 3.0)), dot1);
      col = threeTones(uBody, light);
      col = mix(col, threeTones(uFin, light + 0.15), max(edge(0.3, -vObj.y), kind == 1.0 ? 0.7 : 0.0));
      col = mix(col, uDot[2], on);
      glow = alive(vec3(0.25, 0.6, 1.0), vWorld) * on * 0.8;
      if (kind == 4.0) col = threeTones(uFin, light + 0.1);
      if (kind == 6.0) { col = mix(uBody[0] * 0.55, uFin[1] * 0.7, smoothstep(1.6, 2.4, vObj.z)); glow = vec3(0.0); }
      if (kind == 3.0) {
        vec3 eye = normalize(cameraPosition - vWorld);
        col = mix(uFin[2], vec3(0.012, 0.006, 0.035), edge(0.6, dot(N, eye)));
        col = mix(col, vec3(1.0), edge(0.94, dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))));
      }
    `,
  }))
  mesh.name = 'grouper'
  // Side on to the route, so whoever follows the turtle sees the whole scene.
  const base = V(STATION.x, floor(STATION.x, STATION.z) + 2.05, STATION.z), q = tour.line.reduce((a, b) => (a.distanceToSquared(base) < b.distanceToSquared(base) ? a : b))
  mesh.rotation.set(-0.16, Math.atan2(q.x - base.x, q.z - base.z) + Math.PI / 2, 0, 'YXZ')
  mesh.position.copy(base)
  // Shrimps stand on the skin: where along the body, how far around it, which way they walk.
  const places = [[0.42, 0.5, 2.8], [0.3, -0.35, 0.4], [0.16, 0.75, 1.9], [0.02, 0.2, 3.3], [-0.12, -0.6, 0.2], [0.24, 1.35, 2.4], [0.1, -1.3, 0.9], [0.46, -0.9, 3.4]]
  const helpers = populate('helpers', {
    make: cleaner, n: places.length, size: [0.62, 0.8], reach: 0, look: { ...SPECIES.cleaners.look, bend: 0.4 },
    home: (i) => {
      const [z, a, yaw] = places[i], r = at(z), out = V(Math.sin(a), Math.cos(a) * W, 0).normalize()
      return { pos: V(Math.sin(a) * r * W, Math.cos(a) * r, z).multiplyScalar(L), turn: new Quaternion().setFromUnitVectors(UP, out).multiply(level(yaw)), path: [0.12, 2.5, 0, rand()] }
    },
  })
  const wrasses = populate('wrasses', {
    make: () => fish({ tall: 0.075, wide: 0.7, tail: 0.1, top: 0.04, low: 0.03, side: 0.08, fork: 0.03 }), n: 3, size: [0.6, 0.75], reach: 0,
    home: (i) => ({ pos: base.clone().add(V(0, 0.3 + i * 0.25, 0)), path: [1.5 + i * 0.35, i % 2 ? -0.7 : 0.8, 0.45, i / 3] }),
    look: { colors: ['azure', 'ink', 'foam'], skin: 8, beat: 11, shy: 1.2 },
  })
  mesh.add(helpers)
  const group = new Group().add(mesh, wrasses)
  return {
    group,
    update(dt, swim) {
      const away = swim.pos.distanceTo(base)
      group.visible = away < 75
      // Shuts its mouth when someone gets too close, and opens again once they back off.
      uOpen.value += ((away < 3.6 ? 0 : 1) - uOpen.value) * (1 - Math.exp(-2.5 * dt))
      mesh.position.y = base.y + Math.sin(shared.uTime.value * 0.55) * 0.12
      mesh.rotation.z = Math.sin(shared.uTime.value * 0.4) * 0.05
    },
  }
}

export function createFauna(reef) {
  const group = new Group(), at = new Vector3(), m = new Matrix4(), homes = []
  const anemones = reef.getObjectByName('anemone')
  for (let i = 0; i < anemones.count; i++) {
    anemones.getMatrixAt(i, m)
    const s = m.getMaxScaleOnAxis()
    if (s > 0.1) homes.push([at.setFromMatrixPosition(m).clone(), s])
  }
  // Clownfish never leave their anemone: two or three to each.
  SPECIES.clown.home = (i) => {
    const [pos, s] = homes[Math.floor(i / 2.5) % homes.length]
    return { pos: pos.clone().add(V(0, s * range(1.1, 1.5), 0)), path: [s * range(0.45, 0.9), range(0.5, 0.9) * (i % 2 ? 1 : -1), 0.15, rand()] }
  }
  for (const [name, kind] of Object.entries(SPECIES)) group.add(populate(name, kind))
  const inGroup = (slots) => (i) => ({ pos: V(...slots[i]), path: [0, 0, 0, i * 0.23] })
  const dolphins = passing(populate('dolphins', {
    make: dolphin, n: 4, size: [3.6, 4.4], reach: 0, home: inGroup([[0, 0, 0], [2.6, 0.7, -3], [-2.2, -0.5, -4.4], [0.8, 1.4, -7]]),
    look: { colors: ['stone', 'whale', 'foam'], skin: 13, way: 4, flat: 1, beat: 11, bend: 0.15, fins: 0 },
  }), { first: 45, again: 110, speed: 15, side: 6, lift: 1.6, stay: 14, delays: [0.1, 0.35, 0.2, 0.5] })
  const whaleshark = passing(populate('whaleshark', {
    make: whaleShark, n: 1, size: [15, 15], reach: 0, home: inGroup([[0, 0, 0]]),
    look: { colors: ['whale', 'whale', 'foam'], skin: 12, way: 4, beat: 2.8, bend: 0.12, fins: 0 },
  }), { first: 95, again: 200, speed: 9, side: 15, lift: 6, stay: 0 })
  const station = createStation()
  group.add(dolphins.mesh, whaleshark.mesh, station.group)
  return { group, dolphins, whaleshark, update(dt, swim, spout) { dolphins.update(dt, swim, spout); whaleshark.update(dt, swim); station.update(dt, swim) } }
}
