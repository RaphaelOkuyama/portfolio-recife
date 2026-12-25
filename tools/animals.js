// The animals of the reef that people see from close by. Where the eyes and the seams are comes from src/anatomy.js. Each one looks toward +z and is lit from straight above, because it is
// always the right way up. aGrow carries how far along a limb a point is, so the shader can move it: 0 on whatever stays still.
import { EYES, LIFT, OUTLINE, PEARL, SCUTES } from '../src/anatomy.js'
import { abs, add, atan2, bake, bare, clamp, cos, cross, distanceTo, dot, egg, fin, floor, fresh, heading, hypot, join, lerp, max, mesh, min, mix, only, pair, PI, pipe, point, range, reseed, rope, round, sin, skin, smooth, soft, sqrt, sub, through, turned, unit, uphill, weave } from './clay.js'

const ABOVE = { lamp: [0, 1, 0], whole: [5] }

// The distance to a surface that is only known as f = 0, close to it.
const formed = (f, at, reach, k, kind, more = {}) => ({ k, kind, at, reach, ...more, d(x, y, z) {
  const e = 0.012, v = f(x, y, z), slope = hypot(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)) / (2 * e)
  return clamp(v / max(slope, 0.25), -0.5, 9)
} })
// A flipper: a flat limb along a path, thick at the front edge and thin behind. grow: how far along it a point is.
const paddle = (path, wide, flat, k, kind, grow) => {
  const bone = rope(path, wide, k, kind)
  return { ...formed((x, y, z) => bone.d(x, y * flat, z), bone.at, bone.reach, k, kind), grow }
}
// Low cones with a crater, wherever something hard has not moved for years. aMore is 1 down in the crater.
function barnacle(out, at, axis, r, grow = 0) {
  weave(out, 8, 5, turned(at, axis, [[r, -r * 0.3], [r * 0.86, r * 0.4], [r * 0.5, r * 0.85], [r * 0.4, r * 0.82], [r * 0.24, r * 0.45], [0.001, r * 0.4]]), 5, { grow: () => grow })
}

// ——— The turtle that guides the visitor.
// Kinds: 0 shell and, under its rim, the belly, 1 skin, 3 beak, 4 eyes, 5 barnacles, 6 algae.
// Where the rim of the shell is, by angle from the front.
const rimAt = (a) => {
  let i = 0
  while (i < OUTLINE.length - 2 && a > OUTLINE[i + 1][0]) i++
  const t = soft(a, OUTLINE[i][0], OUTLINE[i + 1][0])
  return lerp(OUTLINE[i][1], OUTLINE[i + 1][1], lerp(t, clamp((a - OUTLINE[i][0]) / (OUTLINE[i + 1][0] - OUTLINE[i][0])), 0.6))
}
// How far a point seen from above is from the groove around its scute.
function groove(x, z) {
  const X = abs(x), near = SCUTES.map(([a, b]) => (X - a) ** 2 + (z - b) ** 2), first = near.indexOf(min(...near))
  let least = 9
  SCUTES.forEach(([a, b], i) => { if (i !== first) least = min(least, (near[i] - near[first]) / (2 * hypot(a - SCUTES[first][0], b - SCUTES[first][1]))) })
  return least
}
const EYE = 0.108
const eyeAt = ([x, y, z], s) => [x * s, y, z]
export function turtle() {
  reseed(5)
  const front = (s) => [[0.62, -0.06, 0.88], [1.15, 0, 1.22], [1.78, 0.02, 1.12], [2.3, 0, 0.55], [2.66, -0.02, -0.28]].map(([x, y, z]) => [x * s, y, z])
  const hind = (s) => [[0.5, -0.1, -1.05], [0.88, -0.1, -1.5], [1.2, -0.12, -2.05]].map(([x, y, z]) => [x * s, y, z])
  const far = (x) => clamp((abs(x) - 0.85) / 1.85), back = (x) => clamp((abs(x) - 0.6) / 0.75)
  const shell = formed((x, y, z) => {
    const r = hypot(x, z), m = r / rimAt(atan2(abs(x), z))
    if (m > 1) return 3 * (m - 1) + abs(y)
    // A dome with a keel that ends in a thin brim. Each scute swells a little, and the ones along the brim are a ring of their own.
    const keel = 0.06 * Math.exp(-((x / 0.13) ** 2)) * (1 - m), side = abs(m - 0.84) * 1.4, swell = 0.075 * (soft(min(m < 0.84 ? groove(x, z) : 9, side), 0, 0.17) - 1) * (1 - m ** 8)
    const top = y - (0.84 * (1 - m * m) ** 1.2 + 0.08 * sqrt(1 - m ** 6) + keel + swell), low = -y - 0.4 * (1 - m ** 3) ** 0.6, h = max(0.05 - abs(top - low), 0)
    return max(top, low) + h * h * 5
  }, [0, 0.1, -0.1], 1.9, 0.05, 0)
  // The beak, hooked over the lower jaw, is a surface of its own, as the shell is: where two materials meet the edge stays sharp.
  const beak = [
    egg([0, 0.09, 2.56], [0.165, 0.14, 0.2], 0.06, 3), rope([[0, 0.2, 2.5], [0, 0.165, 2.68], [0, 0.07, 2.775], [0, -0.05, 2.79]], (t) => 0.062 - 0.036 * t, 0.09, 3), egg([0, -0.085, 2.45], [0.148, 0.075, 0.245], 0.04, 3),
    ...pair((s) => rope([[s * 0.24, 0.022, 2.34], [s * 0.18, -0.004, 2.52], [s * 0.1, -0.022, 2.66], [0, -0.05, 2.74]], 0.014, 0.02, 3, { cut: true })), ...pair((s) => egg([s * 0.05, 0.165, 2.745], [0.022, 0.026, 0.03], 0.02, 3, { cut: true })),
  ]
  const flesh = [
    // Shoulders, hips, neck, tail.
    ...pair((s) => egg([s * 0.62, -0.08, 0.92], [0.5, 0.26, 0.5], 0.2, 1)), ...pair((s) => egg([s * 0.48, -0.12, -1.02], [0.42, 0.22, 0.46], 0.2, 1)),
    rope([[0, -0.04, 0.9], [0, 0.03, 1.5], [0, 0.12, 2]], (t) => lerp(0.42, 0.285, t) + 0.013 * sin(t * 44), 0.12, 1), rope([[0, -0.12, -1.35], [0, -0.13, -1.8], [0, -0.16, -2.08]], (t) => 0.15 * (1 - t) + 0.015, 0.1, 1),
    // Head: a skull that narrows to the beak, full cheeks, a flat crown.
    egg([0, 0.2, 2.16], [0.3, 0.285, 0.42], 0.1, 1), egg([0, 0.14, 2.45], [0.215, 0.215, 0.3], 0.12, 1), ...pair((s) => egg([s * 0.15, 0.06, 2.12], [0.17, 0.2, 0.32], 0.12, 1)),
    // Heavy lids around eyes that look sideways.
    ...pair((s) => egg(eyeAt(EYES.turtle, s), [0.132, 0.137, 0.148], 0.05, 1)), ...pair((s) => egg([s * 0.37, 0.262, 2.385], [0.13, 0.072, 0.1], 0.012, 1, { cut: true })),
    // Brows that rise toward the front, for a kind old face.
    ...pair((s) => rope([[s * 0.3, 0.25, 2.205], [s * 0.34, 0.328, 2.28], [s * 0.334, 0.374, 2.39], [s * 0.285, 0.372, 2.5]], 0.025, 0.035, 1)),
    // Flippers. The front ones have a thick edge that leads and a claw on it.
    ...pair((s) => paddle(front(s), (t) => 0.34 + 0.05 * sin(t * PI) - 0.31 * t ** 3, 2.7, 0.14, 1, far)), ...pair((s) => ({ ...rope(front(s).map(([x, y, z], i) => [x + s * [0.02, 0.06, 0.18, 0.2, 0.03][i], y, z + [0.22, 0.26, 0.17, 0.06, -0.02][i]]), (t) => 0.105 - 0.075 * t, 0.12, 1), grow: far })),
    ...pair((s) => ({ ...rope([[s * 1.95, 0.02, 1.2], [s * 2.02, 0.01, 1.36]], (t) => 0.05 * (1 - t) + 0.008, 0.05, 3), grow: far })),
    ...pair((s) => paddle(hind(s), (t) => 0.22 + 0.13 * sin(t * PI * 0.9), 3, 0.12, 1, back)),
  ]
  const out = fresh(), whole = distanceTo([shell, ...flesh, ...beak], 0.05, 0.6), crust = distanceTo([shell], 0.05), meat = distanceTo(flesh, 0.04)
  // wanted: how far inside the region a point is that this grid is for. Two grids overlap by a hair, on the same surface.
  const carve = (solids, step, cover, wanted = () => 1) => { const m = mesh(solids, step, { within: (p, half) => wanted(p) > -half }); join(out, bare(only(m, (...t) => t.some((i) => wanted(point(m, i)) > -0.03)), cover, step)) }
  carve([shell], 0.074, meat)
  const head = ([, , z]) => z - 2, tips = ([x, , z]) => max(abs(x) - 2.05, -z - 1.85)
  carve(flesh, 0.04, crust, head)
  carve(flesh, 0.05, crust, tips)
  carve(flesh, 0.074, crust, (p) => -max(head(p), tips(p)))
  carve(beak, 0.027, meat)
  for (const s of [1, -1]) weave(out, 14, 9, turned(eyeAt(EYES.turtle, s), [s, 0.1, 0.3], Array.from({ length: 9 }, (_, i) => [sin((i / 8) * PI) * EYE, -cos((i / 8) * PI) * EYE])), 4, { grow: () => 0 })
  // Passengers: barnacles in small groups, and algae that trail behind.
  const onShell = (x, z) => { let p = [x, 1.1, z]; for (let i = 0; i < 12; i++) p = add(p, [0, -1, 0], whole(...p) * 0.7); return p }
  for (const [x, z, n] of [[-0.62, -0.95, 5], [0.95, -0.2, 4], [0.18, 1.12, 2], [-0.98, 0.42, 3]]) for (let i = 0; i < n; i++) {
    const a = i * 2.4, at = onShell(x + cos(a) * 0.1 * sqrt(i), z + sin(a) * 0.1 * sqrt(i))
    barnacle(out, at, uphill(whole, at), range(0.055, 0.095))
  }
  for (const [x, z] of [[0.3, -1.35], [-0.15, -1.5], [0.62, -1.12], [-0.4, -1.3], [0.05, -1.05], [-0.85, -0.7]]) for (let i = 0; i < 5; i++) {
    const at = onShell(x + range(-0.09, 0.09), z + range(-0.09, 0.09)), long = range(0.3, 0.52), lean = range(-0.3, 0.3)
    const path = smooth([at, add(at, [lean * long * 0.4, long * 0.5, -long * 0.25]), add(at, [lean * long, long * 0.7, -long * 0.85])])
    weave(out, 4, 1, (u, v) => add(path(clamp(u)), [(v - 0.5) * 0.085 * (1.1 - clamp(u) ** 2), 0, 0]), 6)
  }
  bake(out, whole, 0.05, 1.6, ABOVE)
  return out
}

// ——— The whale, a humpback. s: how far from the snout, 0 at z = 12 and 26.6 inside the flukes.
// Kinds: 0 back, 1 throat, with the height of its pleats in aMore, 2 flukes, 3 flippers, 4 eyes, 5 barnacles, 6 knobs.
const hill = (x, wide) => Math.exp(-((x / wide) ** 2))
// The side view of the back, of its widest line and of the belly behind the throat, and half the width.
const BACK = through([[0, 0.1], [1, 0.36], [3, 0.88], [5, 1.3], [6.4, 1.62], [8, 1.92], [11, 2.28], [14, 2.32], [16, 2.12], [19, 1.42], [22, 0.86], [25, 0.55], [26.6, 0.34]])
const WIDEST = through([[0, 0], [3, 0.08], [6, -0.25], [9, -0.45], [14, -0.1], [20, 0.1], [26.6, 0.06]])
const BELLY = through([[0, -0.2], [2, -0.5], [5, -1.4], [8, -2.2], [11, -2.5], [14, -2.18], [17, -1.45], [20, -0.82], [23, -0.46], [26.6, -0.22]])
const WIDE = through([[0, 0.5], [0.8, 0.72], [2, 1.05], [4, 1.52], [6, 1.98], [8, 2.38], [11, 2.62], [14, 2.36], [17, 1.68], [20, 0.98], [23, 0.46], [26.6, 0.2]])
// Where the lower lip ends, and behind the corner of the mouth the pleats. Below it the line under the throat.
const LIP = through([[-0.6, 0.0], [0, 0.08], [2, 0.14], [4, 0.06], [5.6, -0.2], [6.8, -0.85], [7.7, -1.2], [9, -1.15], [11, -1.35], [13, -1.78], [15.6, -1.86]])
const THROAT = through([[-0.6, -0.42], [1, -1.16], [2.5, -1.7], [5, -2.26], [8, -2.72], [11, -2.78], [13, -2.5], [15.6, -1.86]])
const JUT = through([[-0.6, 0.4], [0, 0.46], [1, 0.3], [2, 0.18], [5, 0.17], [7, 0.1], [7.8, 0.0], [9, -0.05], [15.6, -0.05]])
const snub = (s, round) => sqrt(max(0, 1 - (1 - min(max(s, 0) / round, 1)) ** 2))
const blunt = (s) => 2.5 - 0.5 * soft(s, 4, 9)
// The hull at an angle from the top, + on the side of +x.
function hull(s, a) {
  const n = blunt(s), up = BACK(s), mid = WIDEST(s), k = snub(s - 0.5, 1.5) * snub(26.7 - s, 0.5), c = cos(a), S = sin(a)
  // A keel along the snout that ends in the guard of the blowholes, a hump, and knuckles behind the fin.
  const ridge = 0.1 * hill(a, 0.1) * soft(s, 0.5, 1.5) * soft(s, 6, 5) + 0.24 * hill(s - 5.75, 0.34) * hill(a, 0.3) - 0.1 * hill(s - 6.45, 0.4) * hill(a, 0.2) + 0.3 * hill(s - 15.6, 1.5) * hill(a, 0.35)
    + 0.13 * [18.3, 19.3, 20.3, 21.2, 22.1].reduce((m, v) => m + hill(s - v, 0.3), 0) * hill(a, 0.35)
  const y = c > 0 ? (up - mid) * c ** (2 / n) + ridge : -(mid - BELLY(s)) * (-c) ** (2 / n)
  return [WIDE(s) * k * Math.sign(S) * abs(S) ** (2 / n), mid + y * k, 12 - s]
}
// The angle at which the hull comes down to a height, and how wide it is there.
const angleAt = (s, y) => { const mid = WIDEST(s), low = clamp((mid - y) / (mid - BELLY(s))), n = blunt(s); return y > mid ? PI / 2 : PI / 2 + Math.asin(low ** (n / 2)) }
const PLEATS = 24
// The throat from lip to lip, b from -1 to 1 across it; past them the lip rolls in.
function throat(s, b) {
  const y = LIP(s), k = snub(s + 0.6, 1.3), a = clamp(b, -1, 1) * PI / 2, S = sin(a), c = max(0, cos(a)), low = y - THROAT(s)
  const rim = s > 15.5 ? 0 : abs(hull(max(s, 0.001), angleAt(max(s, 0.001), y))[0]) + JUT(s)
  const pleat = pleats(s, b) * 0.1, roll = max(0, abs(b) - 1) * 9
  return [Math.sign(S) * (max(0.001, rim) * k * abs(S) ** 0.86 - pleat * abs(S) - 0.11 * (1 - cos(roll))), y - low * k * c ** 0.86 + pleat * c + 0.1 * sin(roll), 12 - s]
}
// 0 on the ridges, 1 in the folds.
const pleats = (s, b) => (abs(b) > 1 ? 0 : (1 - abs(sin(((b + 1) / 2) * PLEATS * PI)) ** 0.7) * soft(s, -0.2, 1.2) * soft(s, 15.3, 12.5) * soft(abs(b), lerp(0.84, 1.1, soft(s, 5, 8)), lerp(0.74, 0.96, soft(s, 5, 8))))
export function whale() {
  reseed(9)
  const out = fresh(), axis = (s) => [0, WIDEST(s), 12 - s]
  const S = (u) => 0.5 + 26.2 * u ** 1.35
  // The hull only goes down to where the throat hides it.
  skin(out, 84, 44, (u, v) => { const s = S(clamp(u)), edge = s > 15.4 ? PI : angleAt(s, max(BELLY(s), LIP(s) - 0.32)); return hull(s, lerp(-edge, edge, v)) }, 0, (u) => axis(S(u)))
  // Four points to each pleat and four more for each lip.
  const T = (u) => -0.6 + 16.2 * clamp(u) ** 1.5, across = (v) => { const c = v * (PLEATS * 4 + 8) - 4; return c < 0 ? -1 + c * 0.09 : c > PLEATS * 4 ? 1 + (c - PLEATS * 4) * 0.09 : (c / (PLEATS * 4)) * 2 - 1 }
  skin(out, 46, PLEATS * 4 + 8, (u, v) => throat(T(u), across(v)), 1, (u) => axis(T(u)), { more: (u, v) => 1 - pleats(T(u), across(v)) })
  // The fin on its back, small and hooked.
  const crest = (s) => hull(s, 0)[1]
  skin(out, 9, 12, fin((u) => { const s = 14.9 + 2.3 * u ** 0.8; return [0, crest(s) - 0.12 + 0.95 * u ** 1.2, 12 - s] }, (u) => { const s = 17.6 - 0.28 * u; return [0, crest(s) - 0.12 + 0.75 * u ** 1.6, 12 - s] }, (u) => 0.2 * (1 - u) + 0.03, () => [1, 0, 0]), 0, (u) => [0, crest(16.5), 12 - 16.8])
  const limbs = []
  for (const s of [1, -1]) {
    // Flukes: an S for an edge, torn a little by the years, with a notch in the middle.
    const lead = smooth([[0, 0.1, -12.7], [s * 0.75, 0.1, -13.25], [s * 1.9, 0.12, -14.0], [s * 3.3, 0.2, -15.1], [s * 4.7, 0.34, -16.9]]), trail = smooth([[0, 0.08, -14.85], [s * 0.7, 0.09, -15.6], [s * 1.9, 0.12, -15.85], [s * 3.3, 0.2, -16.25], [s * 4.72, 0.34, -17.0]])
    const bite = Array.from({ length: 12 }, () => range(0.02, 0.13)), torn = (u) => { const f = u * 11.99, i = floor(f); return bite[i] * sin((f - i) * PI) * soft(u, 0, 0.1) }
    skin(out, 36, 12, fin(lead, (u) => add(trail(u), [0, 0, torn(clamp(u))]), (u) => 0.3 * (1 - u) ** 0.8 + 0.03, () => [0, 1, 0]), 2, (u) => mix(lead(u), trail(u), 0.4))
    // Flippers as long as a third of the body, with a knob over each joint of the hand.
    const bone = smooth([[s * 1.7, -1.35, 4.1], [s * 3.5, -2.0, 3.7], [s * 5.4, -2.65, 2.3], [s * 7.2, -3.0, 0.2], [s * 8.3, -3.05, -1.9]]), wide = through([[0, 1.0], [0.15, 1.25], [0.35, 1.75], [0.6, 1.45], [0.85, 0.85], [1, 0.12]])
    const knobs = Array.from({ length: 10 }, (_, i) => 0.17 + i * 0.086), swell = (u) => knobs.reduce((m, k) => m + hill(u - k, 0.02), 0)
    const frame = (u) => { const t = unit(sub(bone(min(1, u + 0.02)), bone(max(0, u - 0.02)))), c = unit(cross([0.2 * s, 1, 0.12], t)); return [c[2] > 0 ? c.map((n) => -n) : c, t] }
    const front = (u) => { const [c] = frame(u); return add(bone(clamp(u)), c, -wide(clamp(u)) * 0.38 - swell(u) * 0.17) }, rear = (u) => { const [c] = frame(u); return add(bone(clamp(u)), c, wide(clamp(u)) * (0.62 + 0.05 * sin(u * 47 + s))) }
    const top = (u) => { const [c, t] = frame(u), n = unit(cross(c, t)); return n[1] < 0 ? n.map((k) => -k) : n }
    skin(out, 60, 12, fin(front, rear, (u) => 0.27 * wide(clamp(u)) ** 0.6 * (1 + 0.35 * swell(u)), top), 3, bone, { grow: (u) => u })
    limbs.push(...[0.1, 0.35, 0.6, 0.85].map((u) => egg(bone(u), [0.9, 0.24, 0.9], 0.3)))
    for (const [k, n] of [[3, 3], [5, 2], [7, 3], [9, 2]]) for (let i = 0; i < n; i++) barnacle(out, add(front(knobs[k]), top(knobs[k]), i * 0.13 - 0.1), unit(add(sub(front(knobs[k]), bone(knobs[k])), top(knobs[k]), i * 0.7 - 0.4)), range(0.08, 0.14), knobs[k])
  }
  const body = formed((x, y, z) => { const s = clamp(12 - z, 0.01, 26.6), a = atan2(abs(x), y - WIDEST(s)), p = hull(s, a), q = s < 15.5 && y < LIP(s) ? throat(s, clamp(atan2(abs(x), LIP(s) - y) / (PI / 2), 0, 1)) : p
    return max(hypot(x, y - WIDEST(s)) - max(hypot(p[0], p[1] - WIDEST(s)), q === p ? 0 : hypot(q[0], q[1] - WIDEST(s))), abs(z + 1.3) - 13.3) }, [0, 0, -1.3], 13.8, 0.3, 0)
  // Eyes low on the side, over the corner of the mouth, in folds of skin.
  const [ex, ey, ez] = EYES.whale
  const lids = pair((s) => [
    egg([s * (ex - 0.2), ey, ez], [0.34, 0.42, 0.62], 0.15), rope([[s * (ex - 0.06), ey - 0.02, ez + 0.42], [s * (ex + 0.06), ey + 0.2, ez + 0.16], [s * (ex + 0.05), ey + 0.2, ez - 0.2], [s * (ex - 0.08), ey - 0.02, ez - 0.46]], 0.06, 0.08),
    rope([[s * (ex - 0.08), ey - 0.06, ez + 0.4], [s * (ex + 0.03), ey - 0.21, ez + 0.1], [s * (ex + 0.02), ey - 0.2, ez - 0.2], [s * (ex - 0.1), ey - 0.06, ez - 0.44]], 0.055, 0.08), rope([[s * (ex - 0.1), ey + 0.26, ez + 0.44], [s * (ex + 0.02), ey + 0.42, ez + 0.06], [s * (ex - 0.06), ey + 0.36, ez - 0.44]], 0.05, 0.08),
    egg([s * (ex + 0.2), ey, ez - 0.01], [0.26, 0.125, 0.25], 0.03, 0, { cut: true }),
  ])
  const crust = distanceTo([body], 0.12, 0.4)
  join(out, bare(mesh(lids, 0.075), crust, 0.05))
  for (const s of [1, -1]) skin(out, 12, 8, turned([s * ex, ey, ez], [s, 0, 0], Array.from({ length: 9 }, (_, i) => [sin((i / 8) * PI) * 0.2, -cos((i / 8) * PI) * 0.2])), 4, () => [s * ex, ey, ez])
  // Knobs: one down the middle of the snout, rows along its edge and on the chin, each with a hair nobody sees.
  const knob = (f, s, a, r) => { const p = f(s, a), e = 0.03, n = unit(cross(sub(f(s + e, a), f(s - e, a)), sub(f(s, a + e), f(s, a - e)))), way = dot(n, sub(p, axis(s))) < 0 ? n.map((k) => -k) : n; weave(out, 7, 3, turned(p, way, [[r, -r * 0.4], [r * 0.85, r * 0.3], [r * 0.45, r * 0.6], [0.001, r * 0.68]]), 6, { grow: () => 0 }); return [p, way] }
  for (const s of [1.1, 2, 2.9, 3.8, 4.7]) knob(hull, s, 0, 0.13)
  for (const side of [1, -1]) {
    for (let i = 0; i < 7; i++) knob(hull, 0.75 + i * 0.78, side * 1.2, range(0.1, 0.15))
    for (let i = 0; i < 4; i++) knob(hull, 1.8 + i * 0.95, side * 0.72, range(0.09, 0.13))
    for (let i = 0; i < 6; i++) knob(throat, 0.35 + i * 0.7, side * 0.9, range(0.1, 0.15))
  }
  // Barnacles gather on the chin.
  for (let i = 0; i < 13; i++) { const r = 0.16 * sqrt(i), a = i * 2.4, b = (sin(a) * r) / 1.1, s = 0.55 + cos(a) * r, p = throat(s - 0.2, b), e = 0.03, n = unit(cross(sub(throat(s + e, b), throat(s - e, b)), sub(throat(s, b + e), throat(s, b - e)))); barnacle(out, p, n[1] > 0 ? n.map((k) => -k) : n, range(0.1, 0.19)) }
  bake(out, distanceTo([body, ...limbs, ...lids], 0.25, 3), 0.2, 7, { ...ABOVE, whole: [1, 5] })
  return out
}

// ——— The octopus, at home on a flat floor at y = 0; src/animals.js lays it over the rock.
// Kinds: 0 body and arms, 2 the arm that holds up a pearl, 3 suckers, 4 eyes, 5 the suckers of that arm. aGrow: how far along an arm.
export function octopus() {
  reseed(11)
  const out = fresh(), thick = (t) => 0.235 * (1 - t) ** 0.85 + 0.016 * sqrt(1 - t)
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * 2 * PI, side = sin(a) > 0 ? 1 : -1, points = []
    if (!i) {
      // Out, up, and around the pearl like the setting of a ring.
      const ring = Array.from({ length: 9 }, (_, k) => { const q = -2.2 - k * 0.62, r = 0.34 - k * 0.006; return [PEARL[0] + cos(q) * r, PEARL[2] + sin(q) * r] })
      const line = smooth([[0.12, 0.28], [0.3, 0.62], [0.62, 0.86], [0.95, 0.93], ...ring].map(([x, z]) => [x, 0, z]))
      return (t) => { const p = line(t); return [p[0], lerp(0.46, thick(t) + 0.02, soft(t, 0, 0.3)) + LIFT * soft(t, 0.05, 0.6), p[2]] }
    }
    const long = range(2.6, 3.2), bend = range(0.1, 0.32) * side, coil = range(3.6, 6) * side, rise = i % 3 === 1 ? 0.3 : 0.04
    let x = sin(a) * 0.3, z = cos(a) * 0.3, way = a
    for (let k = 0; k <= 28; k++) {
      const t = k / 28
      points.push([x, lerp(0.46, thick(t) + 0.012 + max(0, sin(t * 7 + i)) * 0.1, soft(t, 0, 0.3)) + rise * soft(t, 0.7, 1), z])
      x += (sin(way) * long) / 28; z += (cos(way) * long) / 28; way += ((bend + coil * t ** 4) * long) / 28
    }
    return smooth(points)
  })
  // The arms come out of one body, with skin between them.
  const T5 = [0, 0.1, 0.2, 0.3, 0.42], along = (x, z) => clamp((hypot(x, z) - 0.3) / 2.6)
  const stub = (path, kind) => ({ ...rope(T5.map(path), (t) => thick(t * 0.42) * (1.06 - 0.5 * t), 0.2, kind), grow: (x, y, z) => along(x, z) })
  const web = (i) => { const a = (i / 8) * 2 * PI; return egg([sin(a) * 0.62, 0.2, cos(a) * 0.62], [0.34, 0.17, 0.34], 0.22) }
  const [ex, ey, ez] = EYES.octopus
  const flesh = [
    rope([[0, 1.12, -0.05], [0, 1.45, -0.42], [0, 1.66, -0.86], [0, 1.72, -1.02]], (t) => 0.47 + 0.27 * sin(clamp(t * 1.15) * PI * 0.72) - 0.13 * t ** 3, 0.22), egg([0, 0.98, 0.1], [0.45, 0.44, 0.42], 0.2), egg([0, 0.5, 0.05], [0.62, 0.4, 0.6], 0.25),
    ...arms.map((path, i) => stub(path, i ? 0 : 2)), ...Array.from({ length: 8 }, (_, i) => web(i)),
    // Eyes on two hills, heavy lids, and the funnel it swims with.
    ...pair((s) => egg([s * (ex - 0.03), ey, ez - 0.05], [0.24, 0.245, 0.25], 0.12)),
    ...pair((s) => rope([[s * (ex + 0.17), ey + 0.02, ez + 0.03], [s * (ex + 0.09), ey + 0.17, ez + 0.1], [s * (ex - 0.07), ey + 0.17, ez + 0.13], [s * (ex - 0.17), ey + 0.03, ez + 0.12]], 0.05, 0.05)),
    ...pair((s) => egg([s * (ex + 0.06), ey + 0.005, ez + 0.2], [0.17, 0.122, 0.17], 0.02, 0, { cut: true })),
    rope([[0.36, 0.86, -0.08], [0.52, 0.78, 0.12], [0.56, 0.8, 0.26]], (t) => 0.13 - 0.02 * t, 0.08),
  ]
  const face = ([x, y, z]) => 0.42 - min(hypot(x - ex, y - ey, z - ez), hypot(x + ex, y - ey, z - ez), hypot(x - 0.55, y - 0.8, z - 0.25) + 0.12)
  for (const [step, wanted] of [[0.05, face], [0.088, (p) => -face(p)]]) { const m = mesh(flesh, step, { within: (p, half) => wanted(p) > -half }); join(out, only(m, (...t) => t.some((i) => wanted(point(m, i)) > -0.03))) }
  const body = distanceTo(flesh, 0.05)
  for (const [i, path] of arms.entries()) {
    const arm = fresh()
    skin(arm, 46, 9, pipe(path, (u) => thick(clamp(u)), 1, [0.05, 1, 0.08]), i ? 0 : 2, path, { grow: (u) => u })
    join(out, bare(arm, body, 0.02))
    // Two rows of suckers along the side that looks away from the body, or from below for who looks at the pearl.
    for (let t = 0.2, k = 0; t < 0.86; k++) {
      const r = thick(t), T = heading(path, t), S = unit(cross(T, [0, 1, 0])), away = dot(S, path(t)) < 0 ? -1 : 1, q = (i ? 0.95 : 0.6) + (k % 2 ? 0.44 : -0.44)
      const dir = unit(add(add([0, -cos(q), 0], S, away * sin(q)), T, -dot([0, -cos(q), 0], T))), at = add(path(t), dir, r * 0.93), size = r * 0.42
      weave(out, i && path(1)[2] < 0 ? 6 : 10, 3, turned(at, dir, [[size, -size * 0.35], [size * 1.04, size * 0.32], [size * 0.55, size * 0.34], [0.001, 0]]), i ? 3 : 5, { grow: () => t })
      t += (r * 0.62) / (i ? 2.9 : 3.6)
    }
  }
  // The mouth of the funnel.
  weave(out, 12, 5, turned([0.565, 0.8, 0.26], [0.12, 0.02, 1], [[0.112, -0.05], [0.118, 0.08], [0.142, 0.17], [0.112, 0.185], [0.075, 0.1], [0.001, 0.05]]), 3, { grow: () => 0 })
  for (const s of [1, -1]) skin(out, 14, 9, turned([s * ex, ey, ez], [s * 0.5, 0.1, 1], Array.from({ length: 9 }, (_, i) => [sin((i / 8) * PI) * 0.17, -cos((i / 8) * PI) * 0.17])), 4, () => [s * ex, ey, ez])
  const floorBelow = { k: 0.01, kind: 0, at: [0, 0, 0], reach: 5, d: (x, y) => y }
  bake(out, distanceTo([...flesh, ...arms.map((path) => rope(Array.from({ length: 24 }, (_, k) => path(k / 23)), thick)), floorBelow], 0.06, 0.6), 0.05, 1.6, { ...ABOVE, whole: [3, 5] })
  return out
}
