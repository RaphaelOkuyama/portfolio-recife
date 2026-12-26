// The finer fish of the reef, the squid, the eagle ray and the hermit crab: their shapes, their scales and what each one wears.
// aPart: 0 body, 1 fins, 2 legs or arms, 3 eye, 4 second colour, 5 ink. On a fin its fraction carries the number of the ray: 1.00 for
// the first, 1.02 for the next; tails start at 0.60.
import { CatmullRomCurve3, CubicInterpolant, Float32BufferAttribute, MathUtils, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CELLS, WASHES } from './gouache.js'
import { ball, both, build, curve, line, part, sweep, V, withGrow } from './shapes.js'

const { clamp, lerp, smoothstep } = MathUtils

const thinner = (a, b, k = 1) => (t) => lerp(a, b, t ** k)
const mirrored = (s, points) => points.map(([x, y, z]) => [s * x, y, z])
// A stalk, leg or feeler through a few points. bends: how many steps its curve gets.
const tube = (id, points, radius, sides = 5, bends = 0) => part(id, sweep(bends ? curve(points, bends) : points.map((p) => V(...p)), radius, sides))
// Only the part of the ball that shows. aGrow runs from the middle of the pupil (0) to the rim of the eye (1).
const eyes = (x, y, z, r) => both((s) => part(3, withGrow(new SphereGeometry(r, 16, 5, 0, Math.PI * 2, 0, 2).rotateZ(-s * Math.PI / 2).scale(0.55, 1, 1).translate(s * x, y, z), (_, b, c) => Math.min(1, Math.hypot(b - y, c - z) / r))))

// A body from the snout back. rows: z, top, bottom, half width. aGrow: 1 along the back, 0 along the belly.
// at(z) gives a row back, so fins and eyes know where the skin is.
function trunk(rows, { rings = 20, sides = 14, crowd = 1.5 } = {}) {
  const from = rows[0][0], to = rows.at(-1)[0], pos = [], grow = [], index = []
  const way = new CubicInterpolant(rows.map((r) => -r[0]), rows.flatMap((r) => r.slice(1)), 3, new Float32Array(3))
  const at = (z) => [...way.evaluate(clamp(-z, -from, -to))]
  for (let i = 0; i <= rings; i++) {
    // Closer together at the snout, where the outline turns fastest.
    const z = lerp(from, to, (i / rings) ** crowd), [top, low, wide] = at(z)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, q = i * sides + j, w = i * sides + ((j + 1) % sides)
      pos.push(Math.sin(a) * wide, (top + low) / 2 + Math.cos(a) * (top - low) / 2, z)
      grow.push(0.5 + 0.5 * Math.cos(a))
      if (i < rings) index.push(q, w, q + sides, w, w + sides, q + sides)
    }
  }
  // Point on the skin at z, k of the way up (1) or down (-1) from the middle.
  const skin = (z, k) => { const [top, low, wide] = at(z); return [wide * Math.sqrt(1 - k * k), (top + low) / 2 + k * (top - low) / 2, z] }
  return { at, skin, shape: part(0, build(pos, grow, index)) }
}
// A fin: a sheet drawn by fn(u, v), u from its first ray to its last, v from the root to the edge, where the skin is cut back between the rays.
function sail(rays, fn, { layers = 2, notch = 0.07, first = 1 } = {}) {
  const U = rays * 2, pos = [], grow = [], ids = [], index = []
  for (let i = 0; i <= U; i++) for (let j = 0; j <= layers; j++) {
    const q = i * (layers + 1) + j
    pos.push(...fn(i / U, (j / layers) * (i % 2 ? 1 - notch : 1)))
    grow.push(j / layers)
    ids.push(first + (0.02 * rays * i) / U)
    if (i < U && j < layers) index.push(q, q + 1, q + layers + 1, q + 1, q + layers + 2, q + layers + 1)
  }
  return build(pos, grow, index).setAttribute('aPart', new Float32BufferAttribute(ids, 1))
}
// A fin between two curves, each given by a few points: its root and its edge.
function web(root, edge, rays, how) {
  const [a, b] = [root, edge].map((points) => new CatmullRomCurve3(points.map((p) => V(...p)))), p = V(), q = V()
  return sail(rays, (u, v) => { a.getPoint(u, p); return p.lerp(b.getPoint(u, q), v).toArray() }, { notch: 0, ...how })
}

// A fish looks toward +z and is one unit long. Its outline in a few numbers. tall: half its height. wide: its width against that.
// nose: where along it is thickest. stalk: what is left at the tail. dip: how low the snout sits. deep: the belly against the back.
// blunt: 0.4 a wall for a forehead, 0.9 a wedge. hump: a bump above the eyes.
const form = ({ tall = 0.2, wide = 0.42, nose = 0.4, stalk = 0.22, dip = 0.03, deep = 1, blunt = 0.62, hump = 0 }) => [0, 0.012, 0.045, 0.1, 0.17, 0.26, 0.38, 0.52, 0.68, 0.84, 1].map((t) => {
  const rise = t < nose ? Math.sin((t / nose) * 1.5708) : Math.max(0, Math.cos(((t - nose) / (1 - nose)) * 1.5708))
  const h = Math.max(0.003, tall * (t < nose ? rise ** blunt : lerp(stalk, 1, rise ** 0.95))), y = -dip * Math.max(0, 1 - t / nose) ** 2
  return [0.5 - t * 0.86, y + h + hump * Math.exp(-(((t - 0.2) / 0.09) ** 2)), y - h * deep, Math.max(0.002, tall * wide * (t < nose ? rise ** (blunt * 1.15) : lerp(0.12, 1, rise ** 1.15)))]
})
const round = (u) => Math.sin(Math.PI * (0.14 + 0.78 * u)) ** 0.6
// tail: how far it spreads; fork: how deep it is cut, below 0 it is round; long: its length. top and low: height of the fins on back and
// belly; back and under: from where to where; crest and hem: their outline; spiny: how deep the back fin is cut between its rays.
// side and belly: the paired fins. more(body): what only this species has.
function fish({ tail = 0.2, fork = 0.1, long = 0.24, top = 0.13, back = [0.2, -0.28], crest = round, spiny = 0.08, low = 0.1, under = [-0.03, -0.28], hem = round, lean = 0.1, side = 0.16, belly = 0.09, eye = 0.04, eyeAt = [0.35, 0.3], rings, sides, more, ...outline }) {
  const body = trunk(form(outline), { rings, sides }), { at, skin } = body, [t0, t1] = at(-0.35), [ex, ey, ez] = skin(...eyeAt)
  return mergeGeometries([
    body.shape, ...eyes(ex * 0.93, ey, ez, eye),
    sail(14, (u, v) => { const k = 1 - 2 * u; return [0, lerp(lerp(t0, t1, u) * 0.9, k * tail, v ** 0.85), -0.34 - v * (long - fork * (1 - Math.abs(k) ** 1.6))] }, { layers: 3, first: 0.6 }),
    sail(14, (u, v) => { const z = lerp(...back, u); return [0, at(z)[0] - 0.012 + v * (top * crest(u) + 0.012), z - v * lean * (0.4 + u)] }, { notch: spiny }),
    sail(9, (u, v) => { const z = lerp(...under, u); return [0, at(z)[1] + 0.012 - v * (low * hem(u) + 0.012), z - v * lean * (0.5 + u)] }),
    ...(side ? both((s) => sail(8, (u, v) => {
      const a = lerp(0.72, -0.8, u), r = side * v * (1 - 0.32 * (2 * u - 1) ** 2), [x, y] = skin(0.14, lerp(0.02, -0.36, u))
      return [s * (x + 0.004 + r * 0.6), y + Math.sin(a) * r, 0.14 - Math.cos(a) * r * 0.85]
    }, { notch: 0.1 })) : []),
    ...(belly ? both((s) => sail(4, (u, v) => { const [x, y] = skin(0.12, -0.82); return [s * (x + v * belly * 0.35), y + 0.01 - v * belly * (1 - 0.5 * u), 0.12 - u * 0.05 - v * belly * 0.9] })) : []),
    ...(more ? more(body) : []),
  ])
}

export const clown = () => fish({ tall: 0.165, wide: 0.55, nose: 0.4, blunt: 0.5, stalk: 0.42, dip: 0.01, tail: 0.125, fork: -0.05, long: 0.19, top: 0.085, back: [0.2, -0.3], crest: line(0.6, 0.95, 0.7, 1.15, 0.6), low: 0.085, side: 0.15, belly: 0.11 })
// Lionfish: long feathers on the back and at the sides, with skin only at their feet.
export const lion = () => fish({
  tall: 0.15, wide: 0.64, nose: 0.36, blunt: 0.6, stalk: 0.3, tail: 0.16, fork: -0.06, long: 0.24, top: 0.36, back: [0.25, -0.14], crest: line(0.5, 0.95, 1, 0.9, 0.6, 0.3), spiny: 0.66, lean: 0.22, low: 0.14, under: [-0.08, -0.28], side: 0, belly: 0.2, eye: 0.034, eyeAt: [0.34, 0.5],
  more: ({ at, skin }) => [
    sail(7, (u, v) => { const z = lerp(-0.15, -0.31, u); return [0, at(z)[0] - 0.01 + v * 0.15 * line(0.5, 1, 0.7)(u), z - v * 0.1] }),
    ...both((s) => sail(11, (u, v) => { const a = lerp(1.2, -1.1, u), r = 0.47 * v * (0.68 + 0.32 * Math.sin(u * 3.1)), [x, y] = skin(0.16, lerp(0.35, -0.5, u)); return [s * (x + Math.cos(a) * r * 0.85), y + Math.sin(a) * r, 0.16 - r * (0.35 + 0.35 * u)] }, { layers: 3, notch: 0.46 })),
    ...both((s) => tube(1, [[s * 0.05, 0.09, 0.36], [s * 0.07, 0.18, 0.39], [s * 0.11, 0.23, 0.36]], thinner(0.013, 0.003), 4)),
    ...both((s) => tube(1, [[s * 0.02, -0.05, 0.47], [s * 0.05, -0.12, 0.5], [s * 0.05, -0.16, 0.47]], thinner(0.011, 0.003), 4)),
  ],
})
export const mandarin = () => fish({
  tall: 0.125, wide: 0.95, nose: 0.28, blunt: 0.5, stalk: 0.4, dip: 0.01, tail: 0.13, fork: -0.07, long: 0.22, top: 0.23, back: [0.15, 0], crest: line(1, 0.8, 0.5, 0.35), spiny: 0.16, lean: 0.2, low: 0.08, under: [-0.06, -0.29], side: 0.21, belly: 0.17, eye: 0.042, eyeAt: [0.36, 0.72],
  more: ({ at }) => [sail(8, (u, v) => { const z = lerp(-0.03, -0.28, u); return [0, at(z)[0] - 0.01 + v * 0.13 * line(0.6, 1, 0.8)(u), z - v * 0.05] })],
})
const lips = (y, z, r, wide) => [part(4, ball(r, 0, y, z, wide, 0.6, 0.9, 10)), part(4, ball(r * 0.9, 0, y - r * 0.8, z - r * 0.35, wide, 0.55, 0.9, 10))]
export const parrot = () => fish({ tall: 0.19, wide: 0.52, nose: 0.36, blunt: 0.46, stalk: 0.38, dip: 0.02, tail: 0.17, fork: 0.05, long: 0.21, top: 0.065, back: [0.22, -0.3], crest: line(0.7, 1, 1, 0.7), low: 0.06, eye: 0.03, eyeAt: [0.35, 0.42], more: () => lips(-0.005, 0.478, 0.034, 1.1) })
export const napoleon = () => fish({ tall: 0.235, wide: 0.46, nose: 0.42, blunt: 0.5, hump: 0.05, stalk: 0.42, dip: 0.05, tail: 0.17, fork: -0.04, long: 0.2, top: 0.075, back: [0.16, -0.31], crest: line(0.4, 0.7, 0.9, 1.2, 0.8), low: 0.075, hem: line(0.5, 0.9, 1.2, 0.7), eye: 0.022, eyeAt: [0.33, 0.36], rings: 24, sides: 18, more: () => lips(-0.035, 0.482, 0.042, 1.1) })
export const barracuda = () => fish({
  tall: 0.062, wide: 0.78, nose: 0.42, blunt: 0.66, stalk: 0.5, dip: 0.004, tail: 0.115, fork: 0.1, long: 0.17, top: 0.06, back: [0.06, -0.03], crest: line(1, 0.7, 0.3), spiny: 0.2, low: 0.06, under: [-0.16, -0.27], hem: line(1, 0.6, 0.3), lean: 0.2, side: 0.075, belly: 0.05, eye: 0.021, eyeAt: [0.33, 0.35], rings: 24,
  // The lower jaw reaches past the upper one.
  more: ({ at }) => [sail(8, (u, v) => { const z = lerp(-0.15, -0.27, u); return [0, at(z)[0] - 0.01 + v * 0.065 * line(1, 0.6, 0.3)(u), z - v * 0.05] }), tube(0, [[0, -0.022, 0.38], [0, -0.022, 0.47], [0, -0.014, 0.535]], thinner(0.021, 0.004, 2), 7)],
})
export const puffer = () => fish({
  tall: 0.255, wide: 1, nose: 0.42, blunt: 0.56, stalk: 0.2, dip: 0, deep: 1.05, tail: 0.11, fork: -0.03, long: 0.17, top: 0.1, back: [-0.12, -0.24], low: 0.08, under: [-0.13, -0.24], side: 0.15, belly: 0, eye: 0.056, eyeAt: [0.3, 0.42], rings: 18, sides: 16,
  more: ({ skin }) => [...lips(-0.004, 0.49, 0.036, 1.2), ...Array.from({ length: 64 }, (_, i) => {
    const z = 0.31 - (i / 63) * 0.5, k = Math.cos(i * 2.4), s = Math.sin(i * 2.4) < 0 ? -1 : 1, [x, y] = skin(z, k * 0.98), out = V(s * x, y, (z - 0.05) * 0.4).normalize()
    return tube(4, [[s * x * 0.96, y * 0.96, z], [s * x + out.x * 0.075, y + out.y * 0.075, z + out.z * 0.075 - 0.03]], thinner(0.017, 0.001), 4)
  })],
})
// Sunfish: all head, two blades for oars and a scalloped rudder in place of a tail.
export function sunfish() {
  const { shape, skin } = trunk([[0.47, 0, -0.03, 0.004], [0.455, 0.035, -0.06, 0.03], [0.4, 0.13, -0.15, 0.07], [0.28, 0.28, -0.285, 0.115], [0.1, 0.375, -0.375, 0.13], [-0.1, 0.37, -0.37, 0.1], [-0.24, 0.31, -0.31, 0.055], [-0.33, 0.26, -0.26, 0.012]], { rings: 18, sides: 20, crowd: 1.25 })
  return mergeGeometries([
    shape, ...eyes(...skin(0.33, 0.22), 0.034), part(4, ball(0.03, 0, -0.012, 0.462, 1, 1.1, 0.8, 10)),
    ...both((s) => web([[0, s * 0.33, -0.05], [0, s * 0.33, -0.15], [0, s * 0.28, -0.27]], [[0, s * 0.84, -0.3], [0, s * 0.83, -0.34], [0, s * 0.62, -0.335], [0, s * 0.36, -0.31]], 9, { layers: 4, notch: 0.02 })),
    sail(9, (u, v) => { const k = 1 - 2 * u; return [0, k * (0.265 + 0.03 * v), -0.315 - v * (0.1 + 0.06 * Math.cos(k * 1.5))] }, { notch: 0.24 }),
    ...both((s) => sail(7, (u, v) => { const a = lerp(1.5, -1.1, u), r = 0.14 * v, [x, y] = skin(0.1, 0); return [s * (x + r * 0.45), y + Math.sin(a) * r, 0.1 - Math.cos(a) * r] })),
  ])
}
// Lives in the cave.
export const glimmer = () => fish({ tall: 0.19, wide: 0.5, nose: 0.34, tail: 0.17, fork: 0.1, top: 0.1, low: 0.08, eye: 0.058, eyeAt: [0.34, 0.22] })
// Eagle ray: a head of its own in front of the wings and a whip behind.
export function eagle() {
  const pos = [], grow = [], index = [], N = 28, K = 10
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 2 - 1, a = Math.abs(x), front = 0.30 - 0.44 * a ** 1.5, back = -0.33 + 0.17 * a ** 0.8 + 0.03 * Math.sin(a * 3.14)
    for (let j = 0; j < K; j++) {
      const b = (j / K) * 6.2832, p = i * K + j, w = i * K + ((j + 1) % K)
      pos.push(x * 0.66, Math.sin(b) * (0.07 * (1 - a) ** 1.3 + 0.004), lerp(back, front, 0.5 + 0.5 * Math.cos(b)))
      grow.push(0.5 + 0.5 * Math.sin(b))
      if (i < N) index.push(p, p + K, w, w, p + K, w + K)
    }
  }
  const { shape, skin } = trunk([[0.52, 0, -0.03, 0.006], [0.5, 0.022, -0.045, 0.034], [0.44, 0.066, -0.062, 0.072], [0.34, 0.098, -0.07, 0.094], [0.16, 0.105, -0.074, 0.105], [-0.08, 0.07, -0.062, 0.08], [-0.34, 0.014, -0.016, 0.014]], { rings: 16, crowd: 1.2 })
  return mergeGeometries([
    part(0, build(pos, grow, index)), shape, ...eyes(...skin(0.4, 0.22), 0.024),
    tube(4, [[0, 0.01, -0.3], [0, 0.015, -0.7], [0, 0, -1.4]], thinner(0.014, 0.003), 5),
    web([[0, 0.02, -0.33], [0, 0.015, -0.37], [0, 0.012, -0.4]], [[0, 0.07, -0.41], [0, 0.05, -0.42], [0, 0.02, -0.43]], 3, { layers: 1 }),
    ...both((s) => web(mirrored(s, [[0.02, 0, -0.26], [0.05, 0, -0.28], [0.09, 0, -0.26]]), mirrored(s, [[0.02, 0, -0.42], [0.07, 0, -0.41], [0.12, 0, -0.33]]), 4, { layers: 1 })),
  ])
}
// Reef squid: swims with the tip of its mantle ahead and the arms trailing.
export const squid = () => mergeGeometries([
  trunk([[0.5, 0.002, -0.002, 0.003], [0.47, 0.026, -0.026, 0.03], [0.36, 0.068, -0.068, 0.078], [0.2, 0.1, -0.098, 0.11], [0.02, 0.107, -0.105, 0.115], [-0.12, 0.1, -0.098, 0.106], [-0.15, 0.08, -0.08, 0.085], [-0.16, 0.05, -0.05, 0.055]], { rings: 18, sides: 16, crowd: 1.1 }).shape,
  trunk([[-0.12, 0.05, -0.05, 0.055], [-0.18, 0.062, -0.06, 0.074], [-0.27, 0.064, -0.062, 0.084], [-0.34, 0.042, -0.042, 0.054], [-0.38, 0.012, -0.012, 0.02]], { rings: 8, crowd: 1 }).shape,
  ...eyes(0.072, 0.012, -0.26, 0.04),
  // One long fin along each side that never stops rippling.
  ...both((s) => sail(18, (u, v) => { const z = lerp(0.46, -0.1, u); return [s * (0.035 + 0.06 * Math.sin(u * 2.2) + v * 0.115 * line(0.25, 0.9, 1, 0.75, 0.3)(u)), 0.01, z - v * 0.03] }, { notch: 0 })),
  ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 6.283, x = Math.cos(a), y = Math.sin(a), l = 0.66 + 0.07 * Math.cos(i * 2.4); return tube(2, [[x * 0.034, y * 0.03, -0.34], [x * 0.062, y * 0.055, -0.46], [x * 0.055, y * 0.05, -0.58], [x * 0.03, y * 0.04, -l]], thinner(0.021, 0.004), 5, 6) }),
  ...both((s) => tube(2, [[s * 0.02, -0.01, -0.35], [s * 0.05, -0.03, -0.6], [s * 0.035, -0.02, -0.78], [s * 0.05, 0, -0.9]], (t) => 0.009 + 0.013 * Math.exp(-(((t - 0.88) / 0.1) ** 2)), 5, 8)),
  part(5, ball(0.4, 0, 0, -0.5, 1, 0.8, 1, 10)),
])

// An arm that ends in two curved fingers.
const pincer = (s, [x, y, z], [ex, ey, ez], r) => [
  tube(1, [[s * x, y, z], [s * (ex * 1.12 + 0.02), ey + 0.02, lerp(z, ez, 0.45)], [s * ex, ey, ez]], line(r * 0.42, r * 0.5, r * 0.36), 6, 6),
  part(1, ball(r, s * ex, ey, ez + r * 1.1, 0.72, 0.58, 1.35, 10)),
  tube(1, [[s * (ex + r * 0.25), ey, ez + r * 1.9], [s * (ex + r * 0.5), ey, ez + r * 2.9], [s * (ex + r * 0.05), ey, ez + r * 3.8]], thinner(r * 0.42, r * 0.07), 6, 5),
  tube(1, [[s * (ex - r * 0.35), ey, ez + r * 1.7], [s * (ex - r * 0.55), ey, ez + r * 2.6], [s * (ex - r * 0.1), ey, ez + r * 3.5]], thinner(r * 0.3, r * 0.06), 6, 5),
]
// A snail shell: one tube that winds up to a point, each turn resting on the one before. Its mouth has a rolled lip and closes further in.
// aGrow: 0 at the tip, 1 at the lip, above 1 inside. The fraction of aPart runs around the tube.
function shell(size, up, mouth) {
  const pos = [], grow = [], ids = [], index = [], K = 12, TURNS = 3.4, N = 46, e = V(), f = V()
  const rows = [...Array.from({ length: N + 1 }, (_, i) => [i / N, 1, i / N]), [1.004, 1.10, 1.03], [1.014, 1.11, 1.06], [1.02, 1.0, 1.09], [1.01, 0.87, 1.14], [0.98, 0.78, 1.3], [0.95, 0.5, 1.45], [0.94, 0, 1.5]]
  rows.forEach(([t, fat, g], i) => {
    const turn = (t - 1) * TURNS * 6.2832, k = size * 2 ** ((t - 1) * TURNS)
    // e points from the axis to the middle of the tube.
    e.copy(mouth).cross(up).applyAxisAngle(up, turn)
    for (let j = 0; j < K; j++) {
      const a = Math.PI + (j / K) * 6.2832, r = 0.52 * k * fat
      f.copy(e).multiplyScalar(0.5 * k + Math.cos(a) * r).addScaledVector(up, 1.22 * (size - k) + Math.sin(a) * r * 1.12)
      pos.push(f.x, f.y, f.z)
      grow.push(g)
      ids.push(4 + (0.4 * j) / K)
      if (i < rows.length - 1) { const p = i * K + j, w = i * K + ((j + 1) % K); index.push(p, w, p + K, w, w + K, p + K) }
    }
  })
  return build(pos, grow, index).setAttribute('aPart', new Float32BufferAttribute(ids, 1))
}
export function hermit() {
  const up = V(0.42, -0.06, -0.9).normalize(), mouth = V(0, -0.95, 0.3), size = 0.235
  mouth.addScaledVector(up, -mouth.dot(up)).normalize()
  const hole = mouth.clone().cross(up).multiplyScalar(size / 2)
  return mergeGeometries([
    shell(size, up, mouth).translate(-hole.x, 0.15 - hole.y, -hole.z),
    // The crab fills the mouth of its shell.
    tube(0, [[0, 0.2, -0.085], [0, 0.17, -0.045], [0, 0.13, 0.05], [0, 0.118, 0.13], [0, 0.125, 0.2], [0, 0.125, 0.235]], line(0.03, 0.098, 0.104, 0.086, 0.05, 0.006), 14, 14),
    // Eyes on stalks, and feelers.
    ...both((s) => [tube(0, [[s * 0.0252, 0.14, 0.18], [s * 0.036, 0.215, 0.2]], () => 0.00855, 5), part(3, ball(0.019, s * 0.036, 0.215, 0.2, 1, 1.1, 1, 8))]).flat(),
    ...both((s) => tube(1, mirrored(s, [[0.02, 0.14, 0.21], [0.08, 0.25, 0.3], [0.17, 0.27, 0.42], [0.25, 0.22, 0.52]]), thinner(0.008, 0.002), 4, 8)),
    ...pincer(1, [0.045, 0.1, 0.15], [0.13, 0.075, 0.22], 0.058), ...pincer(-1, [0.045, 0.1, 0.15], [0.115, 0.07, 0.22], 0.04),
    ...[0.09, 0.15].flatMap((z) => both((s) => tube(2, [[s * 0.05, 0.1, z], [s * 0.145, 0.15, z * 1.15], [s * 0.226, 0.075, z * 1.32], [s * 0.29, 0, z * 1.45]], line(0.019, 0.02, 0.0133, 0.0038), 5, 5))),
  ])
}

// Scales, rays, wet skin and eyes.
const FINISH = /* glsl */ `
  varying float vRaw;
  const vec3 INK = vec3(0.012, 0.006, 0.035);
  // Scales that overlap like roof tiles. x: 0 where one comes out from under the others, 1 at its free edge. y: its own number.
  vec2 tiled(vec2 g) {
    float row = floor(g.x) - 1.0, across = g.y + 0.5 * mod(row, 2.0), l = length(vec2((g.x - row) * 0.5, fract(across) * 2.0 - 1.0));
    if (l > 1.0) { row += 1.0; across = g.y + 0.5 * mod(row, 2.0); l = length(vec2((g.x - row) * 0.5, fract(across) * 2.0 - 1.0)); }
    return vec2(l, hash(vec3(row, floor(across), 7.0)));
  }
  // Fins are skin stretched between rays, and the sun shines through them.
  float rayed(vec3 N, float light) {
    float ray = (vRaw - 1.0) * 50.0, fine = 1.0 - smoothstep(0.2, 0.7, fwidth(ray));
    return mix(light, 0.62, 0.6) + 0.30 * max(0.0, -dot(N, uSun)) * uSunny + (smoothstep(0.5, 0.9, abs(fract(ray) - 0.5) * 2.0) - 0.35) * 0.36 * fine;
  }
  // Light on a body: its scales, the gill cover and the mouth. rows: how fine the scales are.
  float scaly(vec3 q, float light, float rows) {
    float up = vGrow * 2.0 - 1.0, cover = length((q.zy - vec2(0.36, 0.0)) * vec2(1.0, 0.8)) - 0.165;
    vec2 g = vec2(-q.z, q.y * 0.9) * rows;
    float fine = 1.0 - smoothstep(0.2, 0.6, fwidth(g.x) + fwidth(g.y));
    if (fine > 0.0) { vec2 s = tiled(g); light += ((s.x - 0.6) * 0.34 + (s.y - 0.5) * 0.10) * fine * smoothstep(-0.004, 0.03, cover); }
    light -= 0.24 * step(0.0, cover) * smoothstep(0.05, 0.0, cover) * smoothstep(0.36, 0.30, q.z) * (1.0 - smoothstep(0.55, 0.95, abs(up)));
    return light - 0.45 * (1.0 - smoothstep(0.05, 0.12, abs(up + 0.12 + (0.5 - q.z) * 3.0))) * smoothstep(0.43, 0.455, q.z);
  }
  // Wet skin: deeper along the back, a hue that turns with the angle and a glint where the sun lands. Fins let the water through.
  vec3 wet(vec3 c, vec3 q, vec3 N, vec3 world) {
    if (vRaw > 0.5) return vRaw < 1.5 ? mix(c, uWater[1], 0.20 * vGrow) : c;
    vec3 eye = normalize(cameraPosition - world);
    c *= mix(1.08, 0.84, smoothstep(0.35, 0.95, vGrow));
    c += edge(0.5, 1.0 - abs(dot(N, eye)) + N.y * 0.25) * (0.05 + 0.05 * cos(vec3(3.0, 0.6, 0.0) + q.z * 7.0));
    return c + 0.20 * uSunny * smoothstep(0.90, 0.985, dot(N, normalize(uSun + eye)));
  }
  // An eye: pupil, iris, a dark rim and the light it catches.
  vec3 gaze(vec3 iris, vec3 N, vec3 world) {
    vec3 c = mix(INK, iris * mix(1.2, 0.8, smoothstep(0.55, 0.9, vGrow)), edge(0.56, vGrow));
    c = mix(c, INK, 0.8 * edge(0.88, vGrow));
    return mix(c, vec3(1.0), edge(0.93, dot(N, normalize(normalize(cameraPosition - world) + vec3(0.0, 0.9, 0.0)))));
  }
`
// What each species wears. m: along the body and how far up its side; ray and vGrow: which ray of a fin and how far out;
// median: a fin of the middle line; a, b, c: its three colours in the light of this point. lit: what shines at night.
const SKINS = {
  // Three white bands with dark edges.
  clown: `
    float bow = q.z + (fin ? 0.0 : 0.05 * up * up), band = min(min(abs(bow - 0.235) - 0.036, abs(bow + 0.035) - 0.048), abs(bow + 0.315) - 0.02);
    col = a;
    if (body || (median && q.z > -0.33)) col = mix(c, mix(b * 0.45, a, edge(0.015, band)), edge(0.0, band));
    if (fin) col = mix(col, b * 0.45, edge(0.84, vGrow));`,
  // Broad bars with a thin one between them, on every feather too.
  lion: `
    float bar = fract(fin ? vGrow * 5.5 + floor(ray + 0.5) * 0.23 : q.z * 8.0 + 0.5 * up * up + noise(q * 8.0) * 0.8);
    col = mix(b, mix(a, b, edge(0.36, bar) * (1.0 - edge(0.93, bar))), edge(0.04, abs(bar - 0.18)));`,
  // Winding ribbons.
  mandarin: `
    float maze = fin ? abs(fract(vGrow * 2.6 + 0.2) - 0.5) : abs(fract(noise(q * vec3(7.0, 8.0, 7.0) + vSeed * 7.0) * 3.2 + noise(q * 19.0) * 0.35) - 0.5);
    col = mix(b, mix(uA[0] * 0.5, a, edge(0.28, maze)), edge(0.17, maze));
    col = fin ? mix(col, c, edge(0.92, vGrow)) : mix(c, col, edge(0.035, maze));`,
  // Every scale has a rosy rim.
  parrot: `
    vec2 tile = tiled(vec2(-q.z, q.y * 0.9) * uRows);
    col = mix(a, b, max(smoothstep(0.62, 0.92, tile.x) * smoothstep(0.30, 0.20, q.z) * 0.9, 0.8 * smoothstep(-0.2, -0.8, up)));
    col = mix(b, col, edge(0.045, min(abs(up - 0.42 - (q.z - 0.35) * 2.4), abs(up - 0.42 + (q.z - 0.35) * 3.0)) + step(q.z, 0.25)));
    if (fin) col = mix(mix(b, a, edge(0.52, vGrow)), c, edge(0.90, vGrow));
    if (kind == 4.0) col = c;`,
  // A dash on every scale and a maze over the head.
  napoleon: `
    float maze = abs(noise(q * vec3(17.0, 24.0, 17.0) + 3.0) - 0.5), face = smoothstep(0.13, 0.20, q.z);
    col = mix(mix(a, b, 0.8), a, max(smoothstep(0.30, 0.75, tiled(vec2(-q.z, q.y * 0.9) * uRows).x), face));
    col = mix(col, mix(b, c, 0.25), 0.8 * face * (1.0 - edge(0.045, maze)));
    col = mix(uB[0] * 0.5, col, edge(0.03, min(abs(up - 0.44), abs(up - 0.27)) + 0.08 * smoothstep(0.05, 0.075, abs(q.z - 0.24))));
    if (fin) col = mix(mix(a, b, edge(0.25, abs(fract(vGrow * 3.0) - 0.5))), c, edge(0.93, vGrow) * 0.7);
    if (kind == 4.0) col = mix(a, c, 0.5);`,
  puffer: `
    vec2 cell = cells(q * 8.5 + vSeed * 4.0);
    cell.x += (noise(q * 40.0) - 0.5) * 0.12;
    col = mix(c, mix(uA[0] * 0.8, a, edge(0.19 + 0.12 * cell.y, cell.x)), smoothstep(-0.45, 0.0, up + (cell.x - 0.3) * 0.6));
    if (fin) col = mix(b, a, 0.3);
    if (kind == 4.0) col = mix(a, b, smoothstep(0.0, 0.7, vGrow));`,
  // Silver, barred along the back. The hunters stay dark at night.
  barracuda: `
    col = mix(c, a, smoothstep(0.0, 0.5, up));
    col = mix(col, b, 0.75 * (1.0 - edge(0.17, abs(fract((q.z + 0.012 * up) * 17.0) - 0.5))) * smoothstep(-0.1, 0.3, up) * step(q.z, 0.22));
    if (fin) col = mix(mix(a, b, 0.4), uB[0], smoothstep(0.35, 1.0, vGrow) * (tail ? 1.0 : 0.6));
    lit = 0.0;`,
  sunfish: `
    float cloud = noise(q * 7.0 + vSeed * 5.0) * 0.6 + noise(q * 17.0) * 0.4;
    col = mix(mix(b, a, smoothstep(-0.7, 0.1, up + cloud - 0.5)), c, smoothstep(0.3, 1.0, up + (cloud - 0.5) * 0.8));
    col = mix(col, b, 0.55 * edge(0.60, cloud));
    if (fin) col = mix(mix(a, c, 0.5 + 0.5 * smoothstep(0.0, 0.5, vGrow)), b, 0.6 * edge(0.94, vGrow));
    if (kind == 4.0) col = b;`,
  // Carries a lamp under each eye, which it opens and shuts as it likes.
  glimmer: `
    col = mix(a, b, 0.5 * smoothstep(0.1, -0.8, up) + (fin ? 0.4 : 0.0));
    float blink = 0.12 + 0.88 * smoothstep(-0.6, -0.2, sin(uTime * 1.1 + vSeed * 60.0));
    if (body) glow = vec3(0.50, 1.0, 0.88) * (blink * (1.0 - edge(1.0, length((m - vec2(0.285, -0.30)) / vec2(0.075, 0.24)))) + 0.35 * (1.0 - edge(0.26, length(vec2(fract(q.z * 15.0) - 0.5, (up - 0.12) * 3.4)))) * step(q.z, 0.16));`,
  // Pale dots over dark wings, white below, with the gill slits.
  eagle: `
    vec2 cell = cells(vec3(q.x, 0.0, q.z) * 13.0 + 3.0);
    col = mix(c, a, edge(0.27 + 0.10 * cell.y, cell.x));
    vec2 under = vec2(abs(q.x), q.z);
    vec3 belly = c * (1.0 - 0.5 * step(abs(under.y - 0.16), 0.075) * step(abs(under.x - 0.07), 0.022) * (1.0 - smoothstep(0.1, 0.2, abs(fract(under.y * 33.0) - 0.5))));
    col = mix(belly, col, edge(-0.05, up));
    if (fin || kind == 4.0) col = b;`,
  // Sacs of pigment that open and close in waves over a clear skin.
  squid: `
    vec2 cell = cells(q * 17.0), small = cells(q * 34.0 + 5.0);
    float open = 0.5 + 0.5 * sin(uTime * 1.7 - q.z * 9.0 + vSeed * 20.0 + cell.y * 3.0);
    col = mix(c, a, (body ? smoothstep(-0.6, 0.8, up) : 0.4) * 0.8);
    col = mix(col, b, max((1.0 - edge(0.12 + 0.24 * open, cell.x)) * 0.85, (1.0 - edge(0.14, small.x)) * 0.4) * (fin ? 1.0 - vGrow : 1.0));
    col += (0.06 + 0.06 * cos(vec3(4.0, 1.4, 0.2) + q.z * 11.0 + uTime * 0.6)) * (1.0 - open);
    lit = (1.0 - edge(0.12, cell.x)) * open;`,
  // The shell: flames across the turns, cords along them, mother of pearl at the lip and the dark further in.
  hermit: `
    if (kind == 4.0) {
      float around = (vRaw - 4.0) * 2.5, flame = abs(fract(vGrow * 21.0 + 0.7 * around + 0.5 * noise(q * 16.0)) - 0.5);
      light += (abs(fract(around * 11.0) - 0.5) - 0.25) * 0.40 - 0.40 * smoothstep(0.74, 0.92, around) - 0.25 * smoothstep(0.14, 0.02, around);
      col = mix(washes(uB, light), washes(uC, light), edge(0.20, flame));
      col = mix(col, washes(uC, light + 0.2) * (0.92 + 0.10 * cos(vec3(0.0, 2.0, 4.0) + q.y * 60.0)), smoothstep(1.0, 1.03, vGrow));
      col = mix(col, uB[0] * 0.30, smoothstep(1.10, 1.30, vGrow));
      lit = 0.7 * (1.0 - edge(0.16, flame));
    } else col = mix(a, c, 0.75 * (1.0 - edge(0.16, abs(fract(vGrow * 2.6 + 0.1) - 0.5))) * step(0.5, kind));`,
}
const WORN = Object.keys(SKINS)
// Half of them to a shader: all in one hold the compiler too long, one to each take three times as long together.
const HALF = Math.ceil(WORN.length / 2)
// The paint of a species. uSkin picks it among those of its shader. Wants uA, uB and uC, its three colours, and uRows: how fine
// its scales are, 0 for smooth skin, below 0 when only the fins have rays.
export function dress(skin) {
  const own = WORN.indexOf(skin), first = own < HALF ? 0 : HALF
  return {
    own,
    head: `${WASHES} ${CELLS} ${FINISH} uniform vec3 uA[3], uB[3], uC[3]; uniform int uSkin; uniform float uRows;`,
    paint: /* glsl */ `
      float kind = floor(vRaw + 0.5), up = vGrow * 2.0 - 1.0, ray = (vRaw - (vRaw < 0.95 ? 0.6 : 1.0)) * 50.0, lit = -1.0;
      if (kind == 5.0 && noise(vWorld * 2.2 + uTime * 0.3) < 0.42) discard;
      vec3 q = vObj;
      vec2 m = vec2(q.z, up);
      bool body = kind == 0.0, fin = kind == 1.0, median = abs(q.x) < 0.014, tail = vRaw < 0.95;
      light += 0.08 + web * 0.34 + (vSeed - 0.5) * 0.08;
      if (fin && uRows != 0.0) light = rayed(N, light);
      else if (body && uRows > 0.0) light = scaly(q, light, uRows);
      vec3 a = washes(uA, light), b = washes(uB, light), c = washes(uC, light);
      col = b;
      ${WORN.slice(first, first + HALF).map((name, i) => `${i ? 'else ' : ''}if (uSkin == ${first + i}) {${SKINS[name]}
      }`).join(' ')}
      // No two of a kind have quite the same colour.
      col = wet(col * (1.0 + (fract(vSeed * 29.3) - 0.5) * vec3(0.12, 0.06, -0.10)), q, N, vWorld);
      if (kind == 3.0) col = gaze(mix(uB[2], vec3(0.95, 0.80, 0.60), 0.5), N, vWorld);
      else if (kind == 5.0) col = vec3(0.03, 0.02, 0.08);
      // At night: a row of lights along the flank, the edges of the fins and every ornament.
      else if (uGlow > 0.7) {
        if (lit < 0.0) lit = body ? 1.0 - edge(0.3, length(vec2(fract(q.z * 13.0) - 0.5, (q.y + 0.03) * 13.0))) : fin ? edge(0.8, vGrow) * 0.5 : kind == 4.0 ? 0.6 : 0.0;
        glow = max(glow, alive(mix(uPlankton, b, 0.45), vWorld) * lit);
      }
    `,
  }
}
