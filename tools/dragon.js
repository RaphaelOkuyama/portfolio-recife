// The dragon the koi turns into. It looks toward +z; its neck begins at z = 0 and its body, which src/dragon.js weaves, runs back from there.
// Kinds: 0 scaled skin, 1 pale skin, 2 horn and claws, 3 hair, 4 eyes, 5 the inside of the mouth, 6 teeth, 7 lips and nose, 8 fins, 9 whiskers,
// 10 the beard, which hangs from the jaw.
// aGrow: how much the lower jaw takes a point along when it opens; along horns, hair, whiskers and fins how far from the root it is.
import { HINGE, STARE } from '../src/anatomy.js'
import { abs, add, bake, blade, clamp, cos, cross, distanceTo, egg, eyeball, fin, fresh, join, lerp, max, mesh, pair, PI, pipe, range, reseed, rope, sin, skin, smooth, soft, sqrt, through, unit, weave } from './clay.js'

const ABOVE = { lamp: [0, 1, 0.15], whole: [2, 3, 8, 9, 10] }
const hangs = (x, y, z) => soft(z, HINGE[1] - 0.12, HINGE[1] + 0.5)
const jaw = { grow: hangs }

// A lock of hair. It leaves its root to the side of out, lies down in the wind, along back, swings on its way, and its tip flicks up.
function lock(m, from, out, long, wide, { back = [0, 0, -1], rise = 0.6, sinks = 0.5, swing = 0.3, turn = 0, flick = 0.7, kind = 3, steps = 13, thick = 0.34 } = {}) {
  const N = 10, O = unit(out), S = unit(cross(back, O)), pts = [from]
  for (let i = 1; i <= N; i++) {
    const t = i / N, up = lerp(rise, -sinks, soft(t, 0, 0.55)) + flick * soft(t, 0.5, 1)
    pts.push(add(pts[i - 1], unit(add(add(back, O, up), S, swing * sin(turn + t * 5.4))), long / N))
  }
  blade(m, smooth(pts), (u) => wide * (0.5 + 0.5 * soft(u, 0, 0.3)) * (1 - u) ** 0.8 + 0.002, (u) => wide * thick * (1 - u) ** 0.7 + 0.002, kind, O, steps)
}
// A tooth or a claw, bent toward its tip.
const cone = (m, from, way, long, wide, bow, kind, grow = () => 0, sides = 8, steps = 5) => {
  const path = smooth([from, add(add(from, way, long * 0.5), bow, 0.28), add(add(from, way, long), bow, 1)])
  skin(m, steps, sides, pipe(path, (u) => wide * (1 - clamp(u) ** 1.7) + 0.003, 1, [0.31, 0.17, 0.4]), kind, path, { grow: () => grow(...from) })
}

// The line of the closed mouth: how far out, how high at a place along the snout. It dips behind the fangs and turns up at the front. The jaw hangs
// open a little here, by AJAR, and closes on that line.
const AJAR = 0.13, MOUTH = [[0.86, -0.27, 0.6], [1.04, -0.19, 0.57], [1.34, -0.09, 0.5], [1.66, -0.09, 0.42], [1.98, -0.15, 0.37], [2.24, -0.1, 0.355], [2.5, 0.05, 0.36], [2.74, 0.17, 0.3], [2.92, 0.23, 0.18], [3.0, 0.25, 0]]
const upper = through(MOUTH.map(([z, y]) => [z, y])), wideAt = through(MOUTH.map(([z, , x]) => [z, x])), lower = (z) => upper(z) - 0.03 - AJAR * (z - HINGE[1])
// Either lip, from the corner of the mouth to the front. The lower jaw ends a little before the upper one.
const lip = (s, up, lift = 0, out = 0, n = 9, ahead = out) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, z = lerp(1.0, 3.0, t ** 0.9), w = wideAt(z); const front = ahead * soft(t, 0.6, 1); return up ? [s * (w + out * soft(w, 0, 0.2)), upper(z) + lift, z + front] : [s * max(0, w - 0.05 * soft(t, 0.1, 0.6) + out * soft(w, 0, 0.2)), lower(z) + lift, 1.0 + (z - 1.0) * 0.9 + front] })
// The eye looks along GAZE; OUTWARD runs to its outer corner. A place on it: how far that way and how far up, as angles.
const GAZE = unit([0.74, 0, 0.68]), OUTWARD = unit([0.68, 0, -0.74]), LIDS = 1.2
const onEye = (s, a, e, r) => { const c = cos(e), p = add(add(add([0, 0, 0], GAZE, c * cos(a) * r), OUTWARD, c * sin(a) * r), [0, 1, 0], sin(e) * r); return [s * (STARE[0] + p[0]), STARE[1] + p[1], STARE[2] + p[2]] }
// The lids slant, and the upper one is pressed down at the nose: that is what a glare is. src/dragon.js paints along the same lines.
const gap = (a) => max(0, cos((a / LIDS) * PI / 2)) ** 0.75, lidAt = (a, up) => 0.2 * a + gap(a) * (up ? 0.44 + 0.2 * sin(a) : -0.6)
// A pointed plate, keeled along the middle: from its round front end back to its tip.
function plate(m, from, way, up, long, wide, high, lift = 0.1, kind = 2) {
  const T = unit(way), S = unit(cross(up, T)), N = cross(T, S)
  weave(m, 9, 6, (u, v) => {
    const x = v * 2 - 1, w = u < 0.34 ? sqrt(max(0, (u / 0.34) * (2 - u / 0.34))) : ((1 - u) / 0.66) ** 0.75
    return add(add(add(from, T, long * u), S, wide * w * x), N, high * w * (1 - abs(x) ** 1.3) + lift * long * u * u - 0.02)
  }, kind, { grow: (u) => 0.25 + 0.6 * u })
}

export function head() {
  reseed(88)
  const out = fresh()
  const flesh = [
    rope([[0, 0, -0.7], [0, 0, 0], [0, 0.12, 0.6]], (t) => 0.5 + 0.05 * sin(t * PI), 0.22),
    // A skull with a forehead, the muscles that shut the jaw, and cheekbones that run from under the eyes to them.
    egg([0, 0.44, 0.74], [0.5, 0.46, 0.72], 0.2), egg([0, 0.7, 1.24], [0.3, 0.24, 0.34], 0.14), ...pair((s) => egg([s * 0.4, -0.04, 0.68], [0.25, 0.4, 0.38], 0.14)), ...pair((s) => rope([[s * 0.36, 0.34, 1.84], [s * 0.53, 0.32, 1.54], [s * 0.66, 0.32, 1.18], [s * 0.64, 0.2, 0.84]], (t) => 0.055 + 0.035 * sin(t * PI), 0.06)),
    // Round the eyes the flesh lies close.
    ...pair((s) => egg([s * (STARE[0] - 0.05), STARE[1], STARE[2] - 0.045], [0.3, 0.29, 0.3], 0.08)),
    // Brows like the edge of a roof: pressed down at the bridge of the nose, high behind, and out into a point.
    ...pair((s) => rope([[s * 0.1, 0.6, 1.98], [s * 0.22, 0.71, 1.74], [s * 0.44, 0.91, 1.48], [s * 0.64, 1.07, 1.16], [s * 0.8, 1.16, 0.8], [s * 1.0, 1.4, 0.34]], (t) => 0.025 + 0.11 * sin(PI * clamp(t * 0.98) ** 0.8), 0.05)),
    // The snout: hollow between the eyes and the nose, with an edge on each side, flesh over the fangs, and folds that the snarl draws across it.
    egg([0, 0.28, 1.96], [0.32, 0.22, 1.0], 0.12), rope([[0, 0.8, 1.3], [0, 0.62, 1.68], [0, 0.55, 2.06], [0, 0.58, 2.4], [0, 0.64, 2.66]], (t) => 0.16 - 0.03 * t, 0.1), ...pair((s) => rope([[s * 0.26, 0.52, 1.86], [s * 0.28, 0.46, 2.2], [s * 0.32, 0.47, 2.56]], 0.06, 0.06)),
    ...pair((s) => rope(lip(s, true, 0.085, -0.04, 9, -0.08), (t) => 0.075 + 0.03 * sin(t * PI), 0.05)), egg([0, 0.4, 2.76], [0.26, 0.2, 0.19], 0.07), ...pair((s) => rope([[s * 0.4, 0.06, 1.0], [s * 0.36, 0.14, 1.4], [s * 0.28, 0.15, 1.8], [s * 0.26, 0.2, 2.3]], 0.14, 0.06)),
    ...pair((s) => [[2.44, 0.05], [2.22, 0.045], [2.0, 0.04]].map(([z, r]) => rope([[0, 0.72 - (2.44 - z) * 0.12, z + 0.05], [s * 0.18, 0.67 - (2.44 - z) * 0.1, z], [s * 0.34, 0.5, z - 0.08], [s * 0.38, 0.34, z - 0.2]], (t) => r * (1 - 0.6 * t), 0.035))),
    // The nose, all of gold: high and broad, with nostrils that open ahead and to the sides.
    egg([0, 0.6, 2.76], [0.16, 0.17, 0.25], 0.06, 7), ...pair((s) => egg([s * 0.2, 0.555, 2.76], [0.15, 0.15, 0.2], 0.05, 7)), ...pair((s) => rope([[s * 0.13, 0.5, 3.0], [s * 0.22, 0.525, 2.97], [s * 0.33, 0.61, 2.88]], (t) => 0.034 + 0.024 * sin(t * PI), 0.02, 5, { cut: true, paints: true })), egg([0, 0.58, 3.03], [0.02, 0.13, 0.06], 0.05, 7, { cut: true }),
    ...pair((s) => rope([[s * 0.05, 0.44, 2.95], [s * 0.18, 0.43, 2.95], [s * 0.3, 0.48, 2.88], [s * 0.36, 0.58, 2.77], [s * 0.33, 0.68, 2.68], [s * 0.25, 0.72, 2.66], [s * 0.2, 0.7, 2.74]], (t) => 0.052 - 0.012 * t, 0.025, 7)),
    // Lower jaw, throat and chin.
    ...pair((s) => rope([[s * 0.44, -0.22, 0.66], [s * 0.4, -0.45, 1.14], [s * 0.3, -0.55, 1.76], [s * 0.15, -0.5, 2.36]], (t) => 0.16 - 0.06 * t, 0.12, 0, jaw)), egg([0, -0.56, 1.66], [0.27, 0.09, 0.84], 0.12, 1, jaw), egg([0, -0.36, 2.44], [0.15, 0.2, 0.2], 0.07, 0, jaw), egg([0, -0.52, 2.42], [0.09, 0.1, 0.12], 0.07, 0, jaw), ...pair((s) => rope(lip(s, false, -0.062, -0.045, 9, -0.12), 0.068, 0.05, 0, jaw)),
    // The mouth: a slit that follows the lips, with room for the tongue in the middle. Its floor goes with the jaw.
    { k: 0.03, kind: 5, cut: true, paints: true, at: [0, -0.1, 2], reach: 1.6, grow: (x, y, z) => (y < (upper(z) + lower(z)) / 2 ? hangs(x, y, z) : 0), d: (x, y, z) => { const q = clamp(z, 0.86, 3.0), middle = (upper(q) + lower(q)) / 2, half = (upper(q) - lower(q)) / 2 - 0.012 + 0.09 * soft(0.3 - abs(x), 0, 0.2) * soft(z, 0.9, 1.3); return max(abs(y - middle) - half, 0.95 - 0.5 * soft(0.36 - abs(x), 0, 0.2) - z) } },
    { ...rope([[0, -0.24, 0.9], [0, -0.3, 1.4], [0, -0.38, 1.86], [0, -0.32, 2.2], [0, -0.14, 2.46], [0, -0.06, 2.6]], (t) => 0.13 - 0.1 * t ** 2, 0.04, 5), ...jaw },
    // Sockets.
    ...pair((s) => egg([s * STARE[0], STARE[1], STARE[2]], [STARE[3] + 0.01, STARE[3] + 0.01, STARE[3] + 0.01], 0.02, 0, { cut: true })),
  ]
  const far = distanceTo(flesh, 0.05, 0.6), skinAt = (x, z) => { let y = 1.7; while (y > 0 && far(x, y, z) > 0.012) y -= 0.01; return y }
  join(out, mesh(flesh, 0.05, { detail: 0.5 }))
  const tube = (path, r, kind, { steps = 16, sides = 7, grow = () => 0 } = {}) => { const line = smooth(path); skin(out, steps, sides, pipe(line, (u) => (r.call ? r(u) : r) * (0.25 + 0.75 * soft(u, 0, 0.12) * soft(1 - u, 0, 0.12)), 1, [0.17, 0.23, 0.9]), kind, line, { grow: (u) => grow(...line(u)) }) }
  // Horns: a beam from its root to its tip, ringed at the root.
  const horn = (points, r, U, from = 0, sides = 9) => { const path = smooth(points); skin(out, U, sides, pipe(path, (u) => r * (1 - 0.8 * u) * (1 + (from ? 0 : 0.1 * sin(u * 70) * (1 - u) ** 3)) * (u > 0.97 ? 0.3 : 1), 1, [0.2, 0.1, 1]), 2, path, { grow: (u) => lerp(from, 1, u) }) }
  for (const s of [1, -1]) {
    // The eye, its lids, and the edges of the lids.
    const eye = fresh(); eyeball(eye, [s * STARE[0], STARE[1], STARE[2]], STARE[3], 20); eye.more = eye.shade.map(() => 0); eye.kind.fill(4); join(out, eye)
    for (const up of [true, false]) {
      skin(out, 14, 4, (u, v) => { const a = lerp(-1.5, 1.5, u); return onEye(s, a, lidAt(clamp(a, -LIDS, LIDS), up) + (up ? 1 : -1) * v * 0.8, STARE[3] + 0.012) }, 0, () => [s * STARE[0], STARE[1], STARE[2]])
      tube(Array.from({ length: 11 }, (_, i) => { const a = lerp(-LIDS, LIDS, i / 10); return onEye(s, a, lidAt(a, up), STARE[3] + 0.014) }), up ? 0.034 : 0.022, 0, { steps: 20, sides: 6 })
    }
    // Lips drawn in gold, and the wings of the nose: a scroll round each nostril, and another that runs out along the snout.
    tube(lip(s, true, -0.004, 0.02, 12, -0.035), (u) => 0.03 + 0.014 * u, 7, { steps: 30, sides: 6 })
    tube(lip(s, false, -0.004, 0.018, 12, -0.085), (u) => 0.026 + 0.01 * u, 7, { steps: 30, sides: 6, grow: hangs })
    tube([[s * 0.35, 0.5, 2.82], [s * 0.41, 0.41, 2.64], [s * 0.43, 0.37, 2.4], [s * 0.41, 0.4, 2.14], [s * 0.38, 0.5, 1.98], [s * 0.35, 0.56, 2.06], [s * 0.37, 0.52, 2.16]], (u) => 0.056 - 0.03 * u, 7, { steps: 24 })
  }
  // Plates of gold down the middle, from behind the nose up to the crown, each on the skin where it is.
  for (let i = 0; i < 7; i++) { const z = 2.42 - i * 0.24, long = 0.32 + 0.045 * i, y = skinAt(0, z); plate(out, [0, y, z], [0, skinAt(0, z - long * 0.8) - y + 0.03, -long * 0.8], [0, 1, 0], long, 0.085 + 0.014 * i, 0.05 + 0.007 * i, 0.16) }
  for (const s of [1, -1]) {
    // Spines that sweep back from behind the cheeks, longest in the middle.
    for (const [a, long] of [[0.42, 0.7], [0.06, 0.95], [-0.32, 1.02], [-0.72, 0.86], [-1.1, 0.62]]) { const c = cos(a), q = sin(a), from = [s * (0.42 + 0.2 * c), 0.02 + 0.44 * q, 0.62 + 0.12 * abs(q)]; horn([from, add(from, [s * 0.5 * c, 0.42 * q, -0.55], long * 0.4), add(from, [s * 0.62 * c, 0.62 * q, -0.86], long * 0.75), add(from, [s * 0.6 * c, 0.6 * q + 0.12, -1.2], long)], 0.062, 10, 0.12, 6) }
  }
  // Antlers, as long as the head: a beam that sweeps back and up again, and three branches.
  for (const s of [1, -1]) {
    horn([[s * 0.28, 0.76, 0.64], [s * 0.42, 1.18, 0.3], [s * 0.64, 1.52, -0.34], [s * 0.86, 1.72, -1.1], [s * 1.12, 2.04, -1.84], [s * 1.22, 2.52, -2.38]], 0.15, 36)
    horn([[s * 0.46, 1.26, 0.16], [s * 0.6, 1.58, 0.36], [s * 0.66, 1.94, 0.34], [s * 0.6, 2.22, 0.16]], 0.085, 14, 0.25)
    horn([[s * 0.72, 1.62, -0.6], [s * 0.82, 2.0, -0.58], [s * 0.88, 2.38, -0.8], [s * 0.84, 2.68, -1.14]], 0.08, 14, 0.4)
    horn([[s * 0.98, 1.86, -1.44], [s * 1.3, 1.92, -1.7], [s * 1.58, 2.1, -2.06]], 0.062, 10, 0.6)
    // Ears, long and laid back.
    const ear = fin(smooth([[s * 0.56, 0.7, 0.42], [s * 1.0, 0.9, 0.16], [s * 1.5, 1.02, -0.46]]), smooth([[s * 0.52, 0.42, 0.22], [s * 0.94, 0.5, -0.14], [s * 1.5, 1.02, -0.46]]), (u) => 0.07 * (1 - u), () => unit([s * 0.3, 0.4, 0.8]))
    skin(out, 11, 10, ear, 0, (u) => [s * lerp(0.56, 1.4, u), lerp(0.52, 0.97, u), lerp(0.18, -0.44, u)], { grow: () => 0 })
  }
  // Teeth: the fangs stand outside the lower lip, the others hide behind it.
  for (const s of [1, -1]) {
    for (const [z, long, wide, back, x = 0] of [[2.5, 0.6, 0.078, -0.2, 0.02], [2.72, 0.2, 0.046, -0.05], [2.86, 0.17, 0.042, -0.03], [2.95, 0.14, 0.036, -0.02], [2.32, 0.2, 0.044, -0.05], [2.16, 0.18, 0.042, -0.05], [1.98, 0.38, 0.058, -0.12, 0.012], [1.8, 0.2, 0.042, -0.05], [1.64, 0.19, 0.04, -0.05], [1.48, 0.19, 0.04, -0.05], [1.32, 0.2, 0.042, -0.06], [1.17, 0.17, 0.038, -0.05]]) cone(out, [s * max(0.045, wideAt(z) - 0.045 + x), upper(z) + 0.05, z], unit([s * 0.1, -1, 0.08]), long, wide, [0, 0, back], 6)
    for (const [z, long, wide, back] of [[2.52, 0.5, 0.066, -0.14], [2.64, 0.15, 0.036, -0.02], [2.34, 0.16, 0.038, -0.04], [2.18, 0.16, 0.036, -0.04], [2.02, 0.15, 0.036, -0.04], [1.86, 0.26, 0.046, -0.07], [1.7, 0.16, 0.036, -0.04], [1.54, 0.16, 0.036, -0.04], [1.38, 0.18, 0.04, -0.05], [1.22, 0.16, 0.036, -0.05]]) { const q = 1.0 + (z - 1.0) / 0.9; cone(out, [s * max(0.045, wideAt(q) - 0.11), lower(q) - 0.05, z], unit([s * 0.1, 1, 0.04]), long, wide, [0, 0, back], 6, hangs) }
  }
  // The mane in four rows round the back of the head: the first stands round the face like rays, the last streams along the neck.
  for (const [many, z, r, most, long, wide, rise, sinks] of [[29, 0.46, 0.56, 2.66, 1.85, 0.115, 4.6, -0.5], [23, 0.14, 0.52, 2.55, 2.5, 0.125, 2.3, 0.05], [19, -0.28, 0.48, 2.3, 3.0, 0.13, 1.2, 0.3], [11, -0.74, 0.47, 1.4, 3.6, 0.14, 0.9, 0.3]]) for (let i = 0; i < many; i++) {
    const a = lerp(-most, most, i / (many - 1)) + range(-0.05, 0.05), top = max(0, cos(a)), O = [sin(a), cos(a), 0]
    lock(out, [O[0] * r, (z > 0.1 ? 0.18 : 0.03) + O[1] * r, z - 0.24 * top], O, long * range(0.78, 1.14) * (abs(a) > 1.9 ? 0.7 : 1) * (1 + 0.16 * top), wide * range(0.8, 1.2), { rise: rise * range(0.8, 1.2), sinks, swing: range(0.2, 0.42) * (i % 2 ? 1 : -1), turn: range(-0.5, 0.5), flick: range(0.3, 0.7), steps: z > 0.1 ? 10 : 11 })
  }
  for (const s of [1, -1]) {
    // Brows of flame, longer and longer toward the back, and flames along the jaw.
    for (let i = 0; i < 7; i++) { const t = i / 6; lock(out, [s * lerp(0.3, 0.86, t), lerp(0.86, 1.22, t), lerp(1.62, 0.6, t)], [s * lerp(0.4, 0.8, t), 1, 0], lerp(0.55, 1.3, t), lerp(0.075, 0.11, t), { back: unit([s * 0.4, 0.4, -1]), rise: lerp(1.3, 0.7, t), sinks: 0, swing: 0.24 * s, flick: 0.6, steps: 9 }) }
    for (let i = 0; i < 6; i++) { const t = i / 5; lock(out, [s * lerp(0.5, 0.24, t), lerp(-0.4, -0.63, t), lerp(0.84, 1.96, t)], [s * 0.5, -1, 0], lerp(1.05, 0.6, t), 0.085, { rise: 0.8, sinks: 0.1, swing: 0.3 * s, turn: i, flick: 0.4, steps: 9, kind: 10 }) }
    // Fins behind the cheeks, as fish have, with rays that end in points.
    const root = smooth([[s * 0.5, 0.52, 0.36], [s * 0.6, 0.22, 0.34], [s * 0.6, -0.1, 0.32], [s * 0.5, -0.42, 0.4]]), RAYS = 5
    weave(out, RAYS * 6, 6, (u, v) => {
      const long = (1.02 + 0.46 * sin(u * PI)) * (1 - 0.46 * abs(sin(u * RAYS * PI)) ** 0.7), a = lerp(0.8, -0.8, u)
      return add(root(u), unit([s * 0.95, sin(a) * 1.1, -0.9]), v * long).map((c, k) => c + (k === 0 ? s * 0.14 * sin(v * PI) : k === 2 ? 0.03 * cos(u * RAYS * 2 * PI) * v : 0))
    }, 8, { grow: (u, v) => v, more: (u) => 0.5 + 0.5 * cos(u * RAYS * 2 * PI) })
  }
  for (const [x, z, long] of [[0, 2.62, 1.75], [0.06, 2.58, 1.5], [-0.06, 2.58, 1.5], [0.12, 2.52, 1.3], [-0.12, 2.52, 1.3], [0.1, 2.38, 1.05], [-0.1, 2.38, 1.05], [0.05, 2.24, 0.85], [-0.05, 2.24, 0.85]]) lock(out, [x, z > 2.5 ? -0.46 : -0.58, z], [x * 4, -0.5, 0.6], long, 0.09, { back: unit([x * 1.6, -0.8, -0.7]), rise: 0.6, sinks: 0.35, swing: 0.34 * (x < 0 ? 1 : -1), flick: 0.8, kind: 10 })
  // Whiskers, twice as long as the head, from behind the wings of the nose.
  for (const s of [1, -1]) {
    const path = smooth([[s * 0.36, 0.38, 2.56], [s * 0.6, 0.27, 2.78], [s * 0.94, 0.12, 2.86], [s * 1.28, -0.02, 2.62], [s * 1.58, -0.08, 2.1], [s * 1.84, -0.02, 1.3], [s * 2.04, 0.2, 0.3], [s * 2.2, 0.5, -0.8], [s * 2.34, 0.72, -1.95], [s * 2.46, 0.86, -3.1], [s * 2.5, 1.3, -4.2]])
    skin(out, 48, 5, pipe(path, (u) => 0.038 * (1 - u) ** 0.7 + 0.008, 1, [0.1, 1, 0.1]), 9, path, { grow: (u) => u })
  }
  bake(out, far, 0.05, 1.3, ABOVE)
  return out
}

// One leg, from its shoulder at the origin, for the side where x is positive: the elbow back, the forearm ahead, and an open hand of four claws and
// a thumb.
export function leg() {
  reseed(31)
  const out = fresh(), elbow = [0.5, -0.66, -0.74], wrist = [0.78, -1.3, 0.06], palm = [0.82, -1.42, 0.34]
  const toes = [[-0.78, 0.4, 0.36], [-0.27, 0.5, 0.42], [0.24, 0.5, 0.42], [0.76, 0.4, 0.36]].map(([a, one, two]) => {
    const way = unit([sin(a), -0.12, cos(a)]), knuckle = add(add(palm, way, 0.12 + one * 0.62), [0, 1, 0], 0.1), tip = add(add(knuckle, way, two * 0.75), [0, -1, 0], 0.17)
    return { way, line: [add(palm, way, 0.05), knuckle, tip], tip }
  })
  const back = unit([-0.35, -0.4, -0.8]), thumb = { way: back, line: [palm, add(palm, back, 0.24), add(add(palm, back, 0.44), [0, -1, 0], 0.09)] }
  thumb.tip = thumb.line[2]
  const flesh = [
    // Shoulder, upper arm, and a forearm with its muscle near the elbow.
    egg([0, 0, 0.02], [0.36, 0.52, 0.66], 0.2), rope([[0.05, -0.05, 0.04], [0.32, -0.32, -0.36], elbow], (t) => 0.34 - 0.17 * t, 0.18), egg(elbow, [0.15, 0.17, 0.17], 0.08),
    rope([elbow, [0.64, -0.98, -0.34], wrist], (t) => 0.16 + 0.07 * sin(clamp(t * 1.5) * PI) - 0.045 * t, 0.09), egg(palm, [0.21, 0.11, 0.21], 0.09),
    ...[...toes, thumb].map(({ line }) => rope(line, (t) => 0.078 + 0.022 * cos(t * 12) - 0.018 * t, 0.05)),
  ]
  join(out, mesh(flesh, 0.05, { detail: 0.5 }))
  for (const { way, tip } of [...toes, thumb]) cone(out, tip, unit(add(way, [0, -1, 0], 0.3)), 0.46, 0.078, [0, -0.24, 0], 2)
  // Flames at the elbow and at the shoulder.
  for (let i = 0; i < 6; i++) lock(out, add(elbow, [0.02, -0.12 + i * 0.07, -0.06]), [1, 0.5 * (i - 2.5) * 0.4, 0], range(1.0, 1.7), 0.12, { back: unit([0.2, 0.5 - i * 0.05, -1]), rise: 0.2, sinks: 0.2, swing: range(-0.4, 0.4), flick: 0.3, steps: 10 })
  for (let i = 0; i < 4; i++) lock(out, [0.3, 0.26 - i * 0.18, -0.28 - i * 0.04], [1, 0.3 - i * 0.2, 0], range(0.9, 1.3), 0.13, { rise: 0.45, sinks: 0.2, swing: range(-0.35, 0.35), flick: 0.4, steps: 10 })
  bake(out, distanceTo(flesh, 0.05, 0.5), 0.05, 1, ABOVE)
  return out
}

// The end of the tail, between the two halves of its fin: long flames around z = 0, where the body is thin.
export function tail() {
  reseed(12)
  const out = fresh()
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, O = [sin(a), cos(a), 0], t = i / 12
    lock(out, [O[0] * 0.1, O[1] * 0.1, 0.9 - t * 0.9], O, range(1.5, 2.1) + t * 1.0, 0.17, { rise: 0.75 - 0.5 * t, sinks: 0.2, swing: range(0.2, 0.4) * (i % 2 ? 1 : -1), turn: range(0, 1), flick: range(0.2, 0.5) })
  }
  return out
}
