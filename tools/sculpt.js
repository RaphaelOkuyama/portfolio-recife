// Sculpts Poseidon, the giant anglerfish, the dragon, the animals of the reef and the carvings. Run with `npm run sculpt` after changing a
// shape: it writes src/octopus.bin and src/animals.bin, which arrive first, src/carvings.bin, src/sculpt.bin, src/angler.bin and
// src/dragon.bin, or with `npm run sculpt dragon` only that one.
import { writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import * as animals from './animals.js'
import * as carvings from './carvings.js'
import * as dragon from './dragon.js'
import { abs, add, bake, bare, bead, blade, clamp, cos, cross, distanceTo, dot, egg, eyeball, floor, fresh, heading, hypot, join, lerp, max, mesh, min, mix, only, pack, pair, PI, pipe, point, rand, range, reseed, rope, round, sin, skin, smooth, soft, sqrt, sub, turned, unit, uphill, weave } from './clay.js'

// ——— Poseidon. One unit is a little less than half a head; the eyes are at y = 0 and he looks toward +z.
// Every material is a surface of its own, so where two meet the edge is as sharp as the screen.
// Kinds: 0 skin, 1 hair, 2 gold, 3 eyes, 4 engraved gold, 5 pearl, 6 gem, 7 cloth.
// Plus 16 on what moves with the arm that carries the trident, 32 on what that hand holds, 48 on the cloak.
const ARM = 16, CLOAK = 48
// The lamp hangs before his right shoulder, and he always faces whoever sees him.
const LIGHTS = { lamp: unit([-0.55, 0.75, 0.62]), whole: [1, 4, 7], ahead: 7 }
// His head bows this much to whoever he looks at, around the base of the neck. The same as in src/escape.js.
const BOW = 0.25, NECK = [0, -1.3, -0.3]
const bow = ([x, y, z], a = BOW) => { const Y = y - NECK[1], Z = z - NECK[2]; return [x, NECK[1] + Y * cos(a) - Z * sin(a), NECK[2] + Y * sin(a) + Z * cos(a)] }
const bowed = (s, a = BOW) => ({ ...s, at: bow(s.at, a), d: (x, y, z) => s.d(...bow([x, y, z], -a)) })
const spot = (p, [x, y, z], r) => Math.exp(-((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / (r * r))

const EYE = 0.183, eyeAt = (s) => [s * 0.3, 0, 0.63]
// The slit between the lids, t from the corner by the nose to the outer one.
const lidLine = (t) => lerp(-0.024, 0.01, t), lidUp = (t) => lidLine(t) + 0.049 * (4 * t * (1 - t)) ** 0.6 * (1.2 - 0.4 * t), lidLow = (t) => lidLine(t) - 0.05 * (4 * t * (1 - t)) ** 0.8 * (0.8 + 0.4 * t)
const lidAt = (s, t, y, r) => { const x = lerp(-0.158, 0.156, t); return [s * (0.3 + x), y, 0.63 + sqrt(max(0.0001, r * r - x * x - y * y))] }
const T8 = [0.02, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.98]
function face() {
  return [
    egg([0, 0.38, -0.14], [0.75, 0.78, 0.94], 0.1), egg([0, -0.32, 0.2], [0.575, 0.8, 0.6], 0.25),
    ...pair((s) => rope([[s * 0.62, -0.4, -0.02], [s * 0.55, -0.72, 0.14], [s * 0.26, -0.98, 0.56], [0, -1.03, 0.66]], 0.15, 0.2)),
    egg([0, -0.98, 0.7], [0.19, 0.15, 0.15], 0.15),
    // The forehead, two soft swellings over the bone of the brows.
    ...pair((s) => egg([s * 0.24, 0.48, 0.63], [0.24, 0.2, 0.14], 0.25)),
    ...pair((s) => rope([[s * 0.075, 0.115, 0.885], [s * 0.28, 0.175, 0.875], [s * 0.47, 0.145, 0.725], [s * 0.6, 0.035, 0.48]], (t) => 0.09 - 0.03 * t, 0.14)),
    // Cheekbones that run back to the ears, with flesh under them.
    ...pair((s) => rope([[s * 0.4, -0.25, 0.68], [s * 0.54, -0.2, 0.5], [s * 0.7, -0.1, 0.12]], (t) => 0.115 - 0.04 * t, 0.24)),
    ...pair((s) => egg([s * 0.34, -0.5, 0.62], [0.23, 0.26, 0.18], 0.22)), egg([0, -0.62, 0.74], [0.3, 0.24, 0.2], 0.2),
    // Sockets.
    ...pair((s) => egg([s * 0.3, 0.02, 0.95], [0.2, 0.105, 0.2], 0.1, 0, { cut: true })), ...pair((s) => egg([s * 0.15, 0.03, 0.92], [0.07, 0.07, 0.09], 0.09, 0, { cut: true })),
    // Lids: a skin around the eyeball, a slit, a thicker rim and the crease above.
    ...pair((s) => egg(eyeAt(s), [0.206, 0.2, 0.203], 0.05)),
    ...pair((s) => ({ k: 0.012, kind: 0, cut: true, at: [s * 0.3, 0, 0.8], reach: 0.3, d(x, y, z) {
      const u = (s * x - 0.142) / 0.314, t = clamp(u), off = abs(u - t) * 0.314
      return max(off > 0 ? hypot(off, y - lidLine(t)) : max(y - lidUp(t), lidLow(t) - y), 0.69 - z)
    } })),
    ...pair((s) => rope(T8.map((t) => lidAt(s, t, lidUp(t) + 0.012, 0.208)), 0.0155, 0.014)), ...pair((s) => rope(T8.map((t) => lidAt(s, t, lidLow(t) - 0.01, 0.206)), 0.012, 0.016)),
    ...pair((s) => rope(T8.map((t) => lidAt(s, t, lidUp(t) + 0.055 + 0.012 * t, 0.206)), 0.011, 0.03, 0, { cut: true })), ...pair((s) => rope([0.1, 0.3, 0.5, 0.7].map((t) => lidAt(s, t, lidLow(t) - 0.07, 0.206)), 0.003, 0.05, 0, { cut: true })),
    // Nose, straight from the forehead as the Greeks carved it.
    rope([[0, 0.24, 0.86], [0, 0.04, 0.93], [0, -0.18, 1.015], [0, -0.32, 1.07]], (t) => 0.058 + 0.016 * t, 0.09), egg([0, -0.24, 0.92], [0.12, 0.2, 0.12], 0.09),
    egg([0, -0.335, 1.075], [0.078, 0.07, 0.075], 0.06), ...pair((s) => egg([s * 0.105, -0.36, 0.955], [0.058, 0.052, 0.09], 0.05)),
    ...pair((s) => rope([[s * 0.13, -0.29, 0.985], [s * 0.178, -0.345, 0.93], [s * 0.165, -0.41, 0.91]], 0.009, 0.03, 0, { cut: true })),
    egg([0, -0.41, 1.02], [0.03, 0.03, 0.05], 0.03), ...pair((s) => egg([s * 0.055, -0.425, 1.005], [0.034, 0.026, 0.05], 0.02, 0, { cut: true })),
    // Folds beside the nose, two lines on the forehead, two more between the brows.
    ...pair((s) => rope([[s * 0.19, -0.35, 0.93], [s * 0.29, -0.46, 0.89], [s * 0.34, -0.56, 0.86]], (t) => 0.026 * sin(t * PI) - 0.016, 0.1, 0, { cut: true })),
    ...[0.42, 0.53].map((y) => rope([[-0.3, y - 0.02, 0.79], [-0.12, y + 0.015, 0.85], [0.12, y + 0.015, 0.85], [0.3, y - 0.02, 0.79]], (t) => 0.026 * sin(t * PI) - 0.02, 0.06, 0, { cut: true })),
    ...pair((s) => rope([[s * 0.046, 0.11, 0.975], [s * 0.052, 0.21, 0.945], [s * 0.074, 0.34, 0.88]], (t) => 0.021 * sin(PI * t ** 0.6) - 0.015, 0.05, 0, { cut: true })),
    // Mouth, closed.
    rope([[-0.2, -0.655, 0.83], [-0.07, -0.615, 0.93], [0, -0.628, 0.94], [0.07, -0.615, 0.93], [0.2, -0.655, 0.83]], (t) => 0.036 + 0.014 * sin(t * PI), 0.04),
    rope([[-0.17, -0.7, 0.83], [0, -0.735, 0.925], [0.17, -0.7, 0.83]], (t) => 0.034 + 0.03 * sin(t * PI), 0.04), rope([[-0.23, -0.662, 0.81], [-0.08, -0.668, 0.95], [0, -0.678, 0.965], [0.08, -0.668, 0.95], [0.23, -0.662, 0.81]], 0.009, 0.016, 0, { cut: true }),
    // Ears.
    ...pair((s) => egg([s * 0.755, -0.08, -0.08], [0.045, 0.17, 0.1], 0.05)), ...pair((s) => rope([[s * 0.755, -0.24, -0.02], [s * 0.79, -0.1, -0.17], [s * 0.81, 0.07, -0.16], [s * 0.79, 0.12, -0.05], [s * 0.76, 0.04, 0.02]], 0.03, 0.03)),
    // Neck.
    rope([[0, -0.6, -0.2], [0, -1.3, -0.28], [0, -2.1, -0.4]], (t) => 0.56 + 0.18 * t, 0.2),
    ...pair((s) => rope([[s * 0.55, -0.55, -0.2], [s * 0.38, -1.2, 0.06], [s * 0.13, -1.86, 0.24]], 0.12, 0.1)),
  ]
}
// Where the blood shows through.
const warm = (x, y, z) => { const p = [abs(x), y, z]; return 0.9 * spot(p, [0, -0.36, 1.04], 0.2) + 0.7 * spot(p, [0.5, -0.24, 0.66], 0.26) + 0.8 * spot(p, [0.79, -0.05, -0.08], 0.22) + spot(p, [0, -0.68, 0.93], 0.17) + 0.5 * spot(p, [0.3, 0, 0.82], 0.17) }

// Hair and beard, lock by lock: each one a path that starts in the flesh, swells, waves in the water and rolls up at the tip.
const outward = (p) => unit([p[0], max(0, p[1] - 0.3), p[2] + 0.12])
function mane(flesh, chest) {
  reseed(11)
  const locks = [], solids = [], skin = distanceTo(flesh, 0.04), all = distanceTo([...flesh, ...chest.map((s) => bowed(s, -BOW))], 0.05)
  const lock = (through, thick, { ready = false, wave = 0.07, turns = 1.5, phase = rand() * 6.28, flat = 0.62, hook = 0, side = 1, gap = 0.015, free = 1, steps = 20, sides = 6, taper = 2.4, solid = true } = {}) => {
    const plan = smooth(through), pts = ready ? through : [], n = 13
    if (!ready) for (let i = 0; i <= n; i++) {
      const t = i / n, T = heading(plan, t), B = unit(cross(T, outward(plan(t)))), N = cross(B, T), a = phase + t * turns * 2 * PI, much = wave * soft(t, 0, 0.5)
      let p = add(add(plan(t), B, much * sin(a)), N, much * 0.5 * cos(a))
      if (i) for (let k = 0; k < 2; k++) { const d = all(...p) - gap - thick * flat * 0.55 * min(1, t * 4); if (d < 0) p = add(p, uphill(all, p), -d) }
      pts.push(p)
    }
    if (hook) {
      const b = pts.at(-1), T = unit(sub(b, pts.at(-2))), S = unit(cross(T, outward(b))).map((v) => v * side), r = thick * 1.45
      for (let k = 1; k <= 7; k++) { const a = (k / 7) * hook, s = r * (1 - 0.075 * k); pts.push(add(add(b, S, r - cos(a) * s), T, sin(a) * s)) }
    }
    const path = smooth(pts), wide = (t) => thick * min(1, 0.14 + t * 3.6) * (1 - t ** taper) + 0.004
    // The flat side starts looking outward and is then carried along, so it never flips.
    const M = 40, across = [], twist = (rand() - 0.5) * 1.6
    for (let i = 0; i <= M; i++) {
      const T = heading(path, i / M), was = i ? across[i - 1] : cross(T, outward(path(0)))
      across.push(unit(add(was, T, -dot(was, T))))
    }
    // Rings stand closer together where it bends.
    const bend = [0]
    for (let i = 1; i <= M; i++) bend.push(bend[i - 1] + 0.08 + Math.acos(clamp(dot(heading(path, i / M), heading(path, (i - 1) / M)))))
    const along = (u) => { const b = clamp(u) * bend[M]; let i = 1; while (i < M && bend[i] < b) i++; return (i - 1 + (b - bend[i - 1]) / (bend[i] - bend[i - 1])) / M }
    locks.push({ steps, sides, grow: (u) => free * along(u), f: (u, v) => {
      const t = along(u), T = heading(path, t), x = t * M, i = min(M - 1, floor(x)), A = unit(mix(across[i], across[i + 1], x - i)), C = cross(A, T), w = twist * t, a = v * 2 * PI, h = wide(t)
      const B = add(A.map((c) => c * cos(w)), C, sin(w)), N = add(C.map((c) => c * cos(w)), A, -sin(w))
      return add(add(path(t), B, cos(a) * h), N, sin(a) * h * flat)
    } })
    if (solid) solids.push(rope(Array.from({ length: 14 }, (_, i) => path(i / 13)), (t) => wide(t) * 0.8, 0.02, 1))
  }
  // Combed back from under the crown, over the dome of the head, to a whorl behind.
  const dome = (way, lift) => { const d = unit(way); return [0.82 * d[0] * lift, 0.42 + 0.94 * d[1] * lift, -0.2 + 0.92 * d[2] * lift] }
  for (const [many, rise] of [[31, 0.28], [25, 0.62], [15, 0.95]]) for (let i = 0; i < many; i++) {
    const a = lerp(-1.45, 1.45, i / (many - 1)) + range(-0.03, 0.03), from = [sin(a) * cos(rise), sin(rise), cos(a) * cos(rise)]
    lock([0, 0.25, 0.5, 0.75, 1].map((t) => dome(mix(from, [sin(a) * 0.12, 0.85, -0.6], t), 0.88 + 0.15 * sin(PI * min(1, 0.1 + 0.9 * t)))), range(0.06, 0.095), { wave: 0.035, turns: 1.4, phase: a * 3 + range(-0.5, 0.5), flat: 0.5, free: 0.05, steps: 12, sides: 5, taper: 4 })
  }
  // The mane follows a current: down past the ears, then out into the water in waves that neighbours share, and up at the tips.
  const stream = (a, y, long, thick, { end, phase, roll, curl, ...more }) => {
    const out = unit([sin(a), 0, cos(a) * 0.6]), round = [out[2], 0, -out[0]], n = 40, pts = [[sin(a) * 0.79, y, cos(a) * 0.87 - 0.2]]
    for (let i = 1; i <= n; i++) {
      const t = i / n, s = t * long, beat = s * 5 + phase, much = soft(s, 0.15, 1), turn = lerp(-1.35, end, soft(s, 0.7, 2.2)) + 0.55 * much * sin(beat) * (1 - soft(t, 0.75, 1)) + roll * soft(t, 0.5, 0.9) + curl * clamp((t - 0.76) / 0.24) ** 1.4
      let p = add(pts.at(-1), add(add(out.map((v) => v * cos(turn)), [0, 1, 0], sin(turn)), round, 0.3 * much * sin(beat + 1.7)), long / n)
      const d = all(...p) - thick * 0.5
      if (d < 0) p = add(p, uphill(all, p), -d)
      pts.push(p)
    }
    // Rounds off the corners left by whatever it was pushed out of.
    for (let k = 0; k < 3; k++) for (let i = 2; i < n; i++) pts[i] = mix(pts[i], mix(pts[i - 1], pts[i + 1], 0.5), 0.6)
    lock(pts, thick, { ready: true, ...more })
  }
  // The lowest row first: root, length, how steeply it falls, and how many each side, closer together where they are seen.
  for (const [row, many, y, long, end, first] of [[0, 9, 0.12, 2.1, -1.0, 1.62], [1, 12, 0.44, 2.75, -0.62, 1.42], [2, 13, 0.64, 3.2, -0.28, 1.3], [3, 5, 0.67, 2.75, -1.1, 1.0]]) for (const s of [1, -1]) for (let i = 0; i < many; i++) {
    const k = i / (many - 1), a = row < 3 ? first + (PI - first) * k ** 1.5 : first + 0.44 * k, l = long * range(0.88, 1.12), phase = row * 1.3 + 2.2 * k * k + (s > 0 ? 0.8 : 0) + range(-0.3, 0.3)
    const up = rand() < 0.75 ? 1 : -1, more = { end: end + range(-0.3, 0.3), roll: range(0.4, 1) * up, curl: range(2.8, 4.8) * up, free: 0.85, steps: 25, sides: 5, taper: 5 }
    stream(s * a, y, l, range(0.095, 0.13), { phase, ...more })
    if (i % 3 === 1) stream(s * a, y, l * range(0.8, 1), 0.055, { phase: phase + range(0.3, 0.7), ...more, solid: false })
  }
  // Beard: rows of locks, the lowest and longest first, each lying over the last. It bows forward, clear of the chest.
  const onSkin = (a, y) => { let r = 0.2; for (let i = 0; i < 40; i++) { const d = skin(sin(a) * r, y, 0.05 + cos(a) * r); if (d > -0.004) break; r += max(0.008, -d * 0.7) } return [sin(a) * r, y, 0.05 + cos(a) * r] }
  const top = (a) => -0.87 + 0.553 * abs(a) ** 1.36, jaw = (a) => -1.06 + 0.24 * abs(a) ** 1.5
  for (const [row, many, wide, long, thick] of [[3, 9, 0.8, 1.62, 0.125], [2, 13, 1.15, 1.36, 0.12], [1, 17, 1.42, 1.06, 0.105], [0, 19, 1.46, 0.74, 0.085]]) for (let i = 0; i < many; i++) {
    const a = lerp(-wide, wide, i / (many - 1)) + range(-0.03, 0.03), side = abs(a) / 1.46, s = sin(a), c = cos(a), sign = a < 0 ? -1 : 1
    const root = onSkin(a, lerp(top(a), jaw(a), row / 3)), l = long * (1 - 0.42 * side ** 1.4) * range(0.9, 1.12), pinch = 1 - 0.22 * row * (1 - side * 0.5)
    const at = (t, x = 0) => [root[0] * lerp(1.06, pinch, t) + x, root[1] - l * t, root[2] + 0.1 * c + (0.2 + 0.42 * t) * l * c * t]
    lock([root, add(at(0.18), [s * 0.06, 0, c * 0.05]), at(0.5, sign * 0.05), at(0.82, -sign * 0.03), at(1, sign * 0.1)], thick * range(0.9, 1.1), { wave: 0.055 + 0.02 * row, turns: 1.2 + 0.25 * row, hook: range(2.4, 4), side: sign * (rand() < 0.8 ? 1 : -1), free: 0.22 + 0.16 * row, gap: 0.01 })
  }
  for (const x of [-0.11, -0.055, 0, 0.055, 0.11]) lock([[x, -0.8, 0.86], [x * 1.1, -0.88, 0.95], [x * 0.9, -1.05, 0.99], [x * 0.7 + 0.03, -1.24, 1.08]], 0.045, { wave: 0.02, free: 0.1, steps: 9, hook: 1.4, gap: 0 })
  // Moustache, parted under the nose and swept out over the beard.
  for (const s of [1, -1]) for (let i = 5; i >= 0; i--) {
    const k = i / 5
    lock([[s * (0.015 + 0.03 * i), -0.485 - 0.014 * i, 1.0 - 0.012 * i], [s * (0.14 + 0.03 * k), -0.53 - 0.05 * k, 1.03 - 0.02 * k], [s * (0.31 + 0.02 * k), -0.64 - 0.1 * k, 0.99], [s * (0.47 + 0.03 * k), -0.86 - 0.14 * k, 0.93], [s * (0.68 - 0.1 * k), -1.08 - 0.22 * k, 0.95 + 0.06 * k]], lerp(0.07, 0.062, k), { wave: 0.018, turns: 1, flat: 0.75, hook: 3.2 - 1.2 * k, side: s, free: 0.16, gap: 0, taper: 3 })
  }
  // Eyebrows: a few long hairs each, combed outward.
  for (const s of [1, -1]) for (const [lift, thick, from, to] of [[-0.03, 0.026, 0, 0.8], [0.002, 0.034, 0, 0.94], [0.032, 0.028, 0.04, 0.9], [0.012, 0.03, 0.3, 1.06], [0.04, 0.02, 0.36, 1]]) {
    const line = smooth([[0.075, 0.09, 0.99], [0.22, 0.17, 0.992], [0.4, 0.2, 0.88], [0.56, 0.11, 0.675], [0.645, 0.05, 0.52]])
    lock(Array.from({ length: 8 }, (_, i) => { const t = i / 7, p = line(lerp(from, to, t)); return [s * p[0], p[1] + lift * (1 - 0.3 * t) + 0.012 * sin(t * 9 + lift * 80), p[2] + 0.014] }), thick, { ready: true, free: 0, steps: 12, sides: 5, flat: 0.8, taper: 3, solid: false })
  }
  return { locks, solids }
}

// The crown: a band with a wave engraved on it, tridents and pearls that stand on it, and a stone from the sea in the middle.
const RIM = (a, off = 0, up = 0) => [sin(a) * (0.885 + off), 0.65 + 0.1 * cos(a) + up, cos(a) * (0.955 + off) - 0.18]
const BAND = [[0, -0.125], [0.045, -0.12], [0.06, -0.095], [0.035, -0.07], [0.022, -0.04], [0.022, 0], [0.022, 0.04], [0.035, 0.07], [0.06, 0.095], [0.045, 0.12], [0, 0.125], [-0.03, 0.09], [-0.03, -0.09], [0, -0.125]]
// A stone in its setting.
function gem(out, at, axis, r, more = 0) {
  weave(out, 14, 5, turned(at, axis, [[r * 1.45, -0.03], [r * 1.5, 0.01], [r * 1.3, r * 0.33], [r * 1.05, r * 0.24]]), 2 + more)
  weave(out, 12, 5, turned(at, axis, [[r * 1.08, 0], [r * 1.02, r * 0.25], [r * 0.7, r * 0.55], [0.001, r * 0.68]]), 6 + more)
}
function crown(out) {
  const line = smooth(BAND.map(([o, h]) => [o, h, 0])), solids = []
  weave(out, 84, 20, (u, v) => { const [o, h] = line(v); return RIM(u * 2 * PI, o, h) }, 4, { more: (u, v) => (line(v)[1] + 0.125) / 0.25 })
  solids.push(rope(Array.from({ length: 33 }, (_, i) => RIM((i / 32) * 2 * PI)), 0.075, 0.02, 2))
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * PI, front = 0.5 + 0.5 * cos(a), out2 = [sin(a), 0, cos(a)], side = [cos(a), 0, -sin(a)], base = RIM(a, 0.01, 0.1), up = (h, w = 0, o = 0) => add(add(add(base, [0, 1, 0], h), side, w), out2, o)
    if (i % 2) {
      weave(out, 5, 6, pipe(smooth([base, up(0.13, 0, 0.02), up(0.2, 0, 0.03)]), (t) => 0.042 - 0.012 * t), 2)
      bead(out, up(0.265, 0, 0.035), 0.075, 5, 12, 8)
      solids.push(egg(up(0.24, 0, 0.03), [0.07, 0.1, 0.07], 0.02, 2))
    } else {
      const h = 0.44 + 0.3 * front ** 2, w = 0.15 + 0.03 * front
      blade(out, smooth([base, up(h * 0.3, 0, 0.02), up(h * 0.65, 0, 0.05), up(h, 0, 0.09)]), (t) => 0.034 + 0.05 * sin(PI * clamp((t - 0.25) / 0.75) ** 0.75) * (1 - t * 0.35) - 0.03 * soft(t, 0.75, 1), (t) => 0.036 * (1 - t) + 0.005, 2, out2)
      for (const s of [1, -1]) blade(out, smooth([up(0.03, 0, 0.01), up(h * 0.16, s * w * 0.75, 0.02), up(h * 0.36, s * w, 0.04), up(h * 0.62, s * w * 0.78, 0.07)]), (t) => 0.026 + 0.02 * sin(PI * t) - 0.024 * soft(t, 0.6, 1), (t) => 0.026 * (1 - t) + 0.004, 2, out2, 9)
      solids.push(rope([base, up(h * 0.9, 0, 0.07)], (t) => 0.06 - 0.03 * t, 0.02, 2), rope([up(h * 0.16, w * 0.75, 0.02), up(0.03, 0, 0), up(h * 0.16, -w * 0.75, 0.02)], 0.03, 0.02, 2))
    }
    gem(out, RIM(a, 0.03 + (i ? 0 : 0.012), i ? 0 : 0.012), out2, i ? 0.036 : 0.085)
  }
  return solids
}

function head() {
  const chest = [...bulk(), ...guards()], flesh = face(), { locks, solids } = mane(flesh, chest), out = fresh()
  // A cap under the locks and a full mass inside the beard, so no skin shows between them.
  const cap = [egg([0, 0.5, -0.27], [0.8, 0.73, 0.94], 0.06, 1), egg([0, -0.4, -0.55], [0.7, 0.95, 0.42], 0.15, 1), egg([0, -1.12, 0.5], [0.52, 0.42, 0.4], 0.12, 1), egg([0, -1.6, 0.86], [0.34, 0.6, 0.26], 0.14, 1)]
  const covered = distanceTo([...cap, ...solids], 0.03), carve = (step, test) => { const m = mesh(flesh, step, { sway: warm }); join(out, bare(only(m, (...t) => t.some((i) => test(...point(m, i)))), covered, 0.05)) }
  // The features on a grid twice as fine; the two overlap by a hair, on the same surface.
  const feature = (x, y, z, slack = 0) => abs(x) < 0.6 - slack && y > -0.86 + slack && y < 0.66 - slack && z > 0.46 + slack
  carve(0.021, (x, y, z) => feature(x, y, z))
  carve(0.046, (x, y, z) => !feature(x, y, z, 0.05))
  for (const s of [1, -1]) weave(out, 24, 14, turned(eyeAt(s), [0, 0, 1], Array.from({ length: 9 }, (_, i) => [sin((i / 8) * PI) * EYE, -cos((i / 8) * PI) * EYE])), 3)
  join(out, bare(mesh(cap, 0.07), distanceTo(flesh, 0.04), 0.03))
  for (const { f, steps, sides, grow } of locks) weave(out, steps, sides, f, 1, { grow })
  const metal = crown(out)
  bake(out, distanceTo([...flesh, ...cap, ...solids, ...metal, ...chest.map((s) => bowed(s, -BOW))], 0.045, 0.6), 0.045, 1.8, LIGHTS)
  return out
}

// ——— His body. The right arm carries the trident, the left hand tells whoever came to turn back.
const STAFF = [-4.4, -2.65, 2.85] // the same as HAND in src/escape.js
const RIGHT = [[-2.35, -2.2, -0.12], [-4.55, -4.4, 0.35], [-4.45, -2.85, 2.3]], LEFT = [[2.35, -2.2, -0.12], [3.95, -4.5, 0.2], [4.75, -2.75, 1.6]]
// Shoulder, elbow, wrist, and the directions across them: the biceps stands on the side the arm bends to.
function limb([a, b, c]) {
  const s = a[0] < 0 ? -1 : 1, way = unit(sub(b, a)), next = unit(sub(c, b)), fold = unit(add(next, way, -dot(next, way))), out = unit(add(way, next, -dot(way, next))), wide = cross(way, fold).map((v) => v * s)
  return { on: (t, u = 0, w = 0) => add(add(mix(a, b, t), fold, u), wide, w), past: (t, u = 0, w = 0) => add(add(mix(b, c, t), out, u), wide, w), next, out, wide }
}
function bulk() {
  const swell = (r0, r1) => (t) => r0 + r1 * sin(PI * t)
  const arm = (joints, kind) => {
    const { on, past } = limb(joints)
    return [
      ...[[0.42, 0.12], [0, 0], [-0.42, 0.08]].map(([z, y]) => egg([joints[0][0] * 1.06, -2.35 - y, -0.1 + z], [0.78, 1.02, 0.56], 0.16, kind)),
      rope([on(0), on(0.5), on(1)], (t) => 0.6 - 0.12 * t, 0.25, kind),
      // Biceps, the three heads behind it, and the muscle between them.
      rope([on(0.14, 0.16, 0.04), on(0.52, 0.36, 0.06), on(0.93, 0.2, 0.02)], swell(0.2, 0.32), 0.1, kind),
      rope([on(0.1, -0.2, 0.2), on(0.45, -0.36, 0.22), on(0.9, -0.2, 0.06)], swell(0.22, 0.27), 0.1, kind), rope([on(0.16, -0.08, -0.26), on(0.42, -0.2, -0.36), on(0.74, -0.2, -0.2)], swell(0.2, 0.22), 0.1, kind),
      rope([on(0.5, 0.02, -0.3), on(0.96, 0.06, -0.22)], 0.2, 0.14, kind), egg(on(1.02, -0.32), [0.24, 0.24, 0.24], 0.2, kind),
      // Forearm: thick by the elbow, cords by the wrist.
      rope([past(0), past(0.35), past(1)], (t) => 0.5 - 0.2 * t, 0.2, kind), rope([on(0.78, 0.12, -0.34), past(0.08, -0.1, -0.34), past(0.5, -0.06, -0.2)], (t) => 0.26 - 0.08 * t, 0.12, kind),
      rope([past(0, -0.05, 0.26), past(0.3, -0.06, 0.26), past(0.85, 0, 0.08)], (t) => 0.33 - 0.14 * t, 0.12, kind), rope([past(0.02, 0.2, -0.1), past(0.35, 0.2, -0.12), past(0.88, 0.06, 0)], (t) => 0.33 - 0.14 * t, 0.12, kind),
    ]
  }
  return [
    // A neck like a column, the muscle that slopes from it to the shoulders, and the collarbones.
    rope([[0, -1.1, -0.28], [0, -2.1, -0.35]], (t) => 0.7 + 0.12 * t, 0.3), ...pair((s) => rope([[s * 0.46, -1.05, 0.1], [s * 0.14, -1.98, 0.5]], 0.15, 0.12)),
    ...pair((s) => rope([[s * 0.3, -1, -0.45], [s * 1.1, -1.66, -0.46], [s * 2.2, -2, -0.3]], (t) => 0.62 - 0.1 * t, 0.4)),
    ...pair((s) => rope([[s * 0.16, -2.06, 0.62], [s * 0.85, -1.93, 0.68], [s * 1.6, -1.84, 0.4], [s * 2.3, -1.82, 0.05]], 0.09, 0.16)),
    egg([0, -3.2, -0.2], [2.1, 2, 1.25], 0.35), egg([0, -5.1, -0.14], [1.6, 1.8, 1], 0.45),
    // A full chest: a plate each side with a heavy lower edge that climbs to the armpit.
    ...pair((s) => [egg([s * 1, -2.85, 0.7], [1.12, 0.8, 0.56], 0.12, 0, { turn: s * 0.14 }), rope([[s * 0.3, -3.36, 1.02], [s * 0.95, -3.46, 1.08], [s * 1.6, -3.22, 0.88], [s * 2.05, -2.8, 0.55]], (t) => 0.2 - 0.04 * t, 0.24), rope([[s * 1.3, -2.7, 0.84], [s * 2, -2.6, 0.6], [s * 2.4, -2.7, 0.3]], 0.36, 0.25)]),
    rope([[0, -2.3, 1.02], [0, -3.4, 1.16]], 0.03, 0.16, 0, { cut: true }), ...pair((s) => egg([s * 1.14, -3.18, 1.24], [0.06, 0.06, 0.04], 0.06)),
    ...pair((s) => egg([s * 1.85, -3.7, -0.35], [0.66, 1.6, 0.9], 0.4)),
    // Fingers of muscle over the ribs, four rows on the belly, the flanks and the line that runs down from them.
    ...pair((s) => [0, 1, 2, 3].map((i) => rope([[s * (1.3 - i * 0.03), -4.08 - i * 0.36, 0.74 - i * 0.03], [s * (1.68 - i * 0.04), -3.9 - i * 0.36, 0.46], [s * (1.96 - i * 0.06), -3.66 - i * 0.36, 0]], 0.1, 0.24))),
    ...pair((s) => [[-3.98, 0.25, 0.42], [-4.52, 0.27, 0.43], [-5.08, 0.28, 0.42], [-5.95, 0.66, 0.4]].map(([y, h, w]) => egg([s * 0.42, y, 0.66], [w, h, 0.25], 0.17))), rope([[0, -3.7, 1.02], [0, -5.7, 0.96]], 0.02, 0.14, 0, { cut: true }), egg([0, -6.5, -0.1], [1.58, 0.95, 1.05], 0.4),
    ...pair((s) => egg([s * 1.22, -5.15, 0.12], [0.5, 1.2, 0.68], 0.35)), ...pair((s) => rope([[s * 0.62, -6.4, 0.86], [s * 1.12, -5.95, 0.8], [s * 1.52, -5.6, 0.4]], 0.1, 0.26)), egg([0, -5.1, 1], [0.06, 0.08, 0.1], 0.08, 0, { cut: true }),
    ...arm(LEFT, 0), ...arm(RIGHT, ARM),
  ]
}

// Where the blood shows through on the hands: fingertips and knuckles.
const TIPS = [], flushed = (x, y, z) => 0.8 * max(...TIPS.map((t) => spot([x, y, z], t, 0.17)))
// The fist around the staff: each finger leaves its knuckle, goes round the front and comes back to the palm, the thumb over them.
function fist() {
  const round = (a, r, y) => [STAFF[0] - cos(a) * r * 0.92, STAFF[1] + 0.05 + y * 0.95, STAFF[2] + sin(a) * r * 0.92], solids = []
  for (let i = 0; i < 4; i++) {
    const y = 0.37 - i * 0.243, r = [0.13, 0.136, 0.13, 0.116][i], big = [0, 0.03, 0.01, -0.03][i], joints = [round(0.05, 0.47 + big, y), round(1.28, 0.43 + big, y + 0.01), round(2.4, 0.37, y - 0.01), round(3.4, 0.31, y - 0.03)]
    solids.push(rope([[RIGHT[2][0] - 0.02, RIGHT[2][1] + 0.12 + y * 0.45, RIGHT[2][2] + 0.02], joints[0]], (t) => 0.19 - 0.03 * t, 0.1, ARM), egg(joints[0], [r * 1.12, r, r * 1.12], 0.05, ARM))
    TIPS.push(joints[0], joints[1])
    for (let k = 0; k < 3; k++) solids.push(rope([joints[k], joints[k + 1]], (t) => r * (1 - 0.06 * (k + t)), 0.05, ARM))
  }
  solids.push(rope([[RIGHT[2][0] + 0.12, RIGHT[2][1] + 0.18, RIGHT[2][2]], round(4.1, 0.5, 0.2), round(3.3, 0.5, 0.33)], (t) => 0.2 - 0.04 * t, 0.1, ARM), rope([round(3.3, 0.5, 0.33), round(2.75, 0.53, 0.33), round(2.2, 0.52, 0.27)], (t) => 0.152 - 0.02 * t, 0.04, ARM))
  solids.push(rope([mix(...RIGHT.slice(1), 0.8), RIGHT[2]], 0.32, 0.12, ARM))
  return solids
}
// The open hand: palm to whoever sees him, fingers a little bent and apart.
function palm() {
  const W = LEFT[2], F = unit([0.16, 0.95, 0.24]), front = [-0.12, 0, 1], C = unit(add(front, F, -dot(front, F))), T = cross(C, F)
  const at = (t, c, f) => add(add(add(W, T, t), C, c), F, f), solids = [], way = (t, c, f) => add(add(T.map((v) => v * t), C, c), F, f)
  const knuckles = [[0.35, 0.02, 0.92], [0.115, 0, 0.98], [-0.115, 0, 0.94], [-0.325, 0.03, 0.82]]
  for (const [i, k] of knuckles.entries()) solids.push(rope([at(k[0] * 0.55, 0, 0.04), at(...k)], (t) => 0.2 - 0.035 * t, 0.09))
  // The mounts of the thumb and of the little finger, and the hollow between them.
  solids.push(egg(at(0.26, 0.11, 0.36), [0.2, 0.3, 0.17], 0.12), egg(at(-0.27, 0.09, 0.38), [0.15, 0.34, 0.14], 0.12), rope([at(0.4, 0.1, 0.84), at(-0.32, 0.12, 0.76)], 0.085, 0.1), egg(at(0, 0.32, 0.5), [0.16, 0.26, 0.14], 0.16, 0, { cut: true }))
  const finger = (from, long, r, spread, curls) => {
    let p = from, bend = 0
    long.forEach((l, k) => {
      bend += curls[k]
      const q = add(p, way(sin(spread) * cos(bend), sin(bend), cos(spread) * cos(bend)), l)
      solids.push(rope([p, mix(p, q, 0.5), q], (t) => r * (1 - 0.1 * (k + t)) * (1 + 0.08 * sin(t * PI)), 0.03)); p = q
    })
    TIPS.push(p)
  }
  finger(at(...knuckles[0]), [0.47, 0.31, 0.22], 0.13, 0.17, [0.2, 0.22, 0.16]); finger(at(...knuckles[1]), [0.53, 0.36, 0.23], 0.135, 0.03, [0.26, 0.28, 0.2])
  finger(at(...knuckles[2]), [0.49, 0.33, 0.23], 0.128, -0.12, [0.34, 0.34, 0.24]); finger(at(...knuckles[3]), [0.38, 0.24, 0.19], 0.112, -0.32, [0.36, 0.36, 0.24])
  solids.push(rope([at(0.2, 0.04, 0.12), at(0.5, 0.12, 0.42)], (t) => 0.2 - 0.035 * t, 0.1), rope([at(0.5, 0.12, 0.42), at(0.71, 0.18, 0.72)], (t) => 0.158 - 0.02 * t, 0.05), rope([at(0.71, 0.18, 0.72), at(0.8, 0.22, 1.02)], (t) => 0.14 - 0.03 * t, 0.03))
  TIPS.push(at(0.8, 0.22, 1.02))
  solids.push(rope([mix(...LEFT.slice(1), 0.8), W], 0.32, 0.12))
  return solids
}

// Shoulder guards: scallop shells whose ribs open from a hinge beside the neck to a scalloped rim.
const SHELL = { at: [2.52, -2.24, -0.08], r: [1.3, 1.16, 1.34], ribs: 13, wide: 1.8 }
const guards = () => pair((s) => egg([s * SHELL.at[0], SHELL.at[1], SHELL.at[2]], SHELL.r, 0.02, 2))
function armour(out, skin) {
  for (const s of [1, -1]) {
    const more = s < 0 ? ARM : 0, H = [-s * 0.8, 0.6, 0], O = [s * 0.6, 0.8, 0], full = (a) => 2.62 - 1.32 * abs(a / SHELL.wide) ** 1.7
    const shell = (a, t, lift = 0) => {
      const rib = cos((a / SHELL.wide) * PI * SHELL.ribs), turn = 0.16 + (full(a) + 0.05 * rib - 0.16) * t, c = cos(turn), n = sin(turn), k = 1 + 0.05 * rib * soft(t, 0.03, 0.5) + 0.07 * t ** 5 + lift
      const d = [H[0] * c + O[0] * cos(a) * n, H[1] * c + O[1] * cos(a) * n, sin(a) * n]
      return [s * SHELL.at[0] + d[0] * SHELL.r[0] * k, SHELL.at[1] + d[1] * SHELL.r[1] * k, SHELL.at[2] + d[2] * SHELL.r[2] * k]
    }
    const across = (u) => lerp(-SHELL.wide, SHELL.wide, clamp(u))
    weave(out, SHELL.ribs * 6, 14, (u, v) => shell(across(u), clamp(v)), 2 + more)
    weave(out, SHELL.ribs * 6, 5, pipe((t) => shell(across(t), 1), 0.05), 2 + more)
    // Three plates below it that slide over each other as the arm moves.
    const joints = s < 0 ? RIGHT : LEFT, way = unit(sub(joints[1], joints[0])), aside = unit(add([s, 0.25, 0], way, -(s * way[0] + 0.25 * way[1]))), Z = cross(way, aside)
    for (const [i, from] of [1.32, 1.02, 0.72].entries()) {
      const plate = (u, v) => { const a = lerp(-2.3, 2.3, clamp(u)), l = from + (0.46 + 0.035 * cos(a * 9)) * v * (1 - 0.8 * abs(a / 2.3) ** 4), r = (0.9 + 0.02 * i) * (1 + 0.08 * v * v); return add(add(add(joints[0], way, l), aside, cos(a) * r), Z, sin(a) * r) }
      weave(out, 40, 5, (u, v) => plate(u, clamp(v)), 4 + more, { more: (u, v) => v }); weave(out, 40, 5, pipe((t) => plate(t, 1), 0.035), 2 + more)
    }
    // A guard on the forearm, flared at both ends, a wave engraved round each and a stone on top.
    const { past, next, out: up, wide } = limb(joints), cuff = smooth([[0.5, 0.27, 0], [0.66, 0.235, 0], [0.71, 0.255, 0], [0.66, 0.29, 0], [0.62, 0.31, 0], [0.605, 0.4, 0], [0.63, 0.42, 0], [0.6, 0.44, 0], [0.54, 0.56, 0], [0.485, 0.7, 0], [0.5, 0.72, 0], [0.455, 0.74, 0], [0.44, 0.83, 0], [0.49, 0.855, 0], [0.5, 0.88, 0], [0.45, 0.905, 0], [0.3, 0.9, 0]])
    const ring = (u, r, t) => past(t, cos(u * 2 * PI) * r, sin(u * 2 * PI) * r)
    weave(out, 40, 32, (u, v) => ring(u, ...cuff(v)), 2 + more)
    for (const [t0, r0, t1, r1] of [[0.315, 0.63, 0.395, 0.618], [0.748, 0.468, 0.822, 0.454]]) weave(out, 48, 1, (u, v) => ring(u, lerp(r0, r1, v), lerp(t0, t1, v)), 4 + more)
    // On the side that faces whoever looks.
    const side = (t) => { const seen = unit(add(add(up.map((v) => v * up[2]), wide, wide[2]), next, 0)); return add(past(t), seen, 0.525) }, look = unit(sub(side(0.58), past(0.58)))
    gem(out, add(side(0.58), look, 0.01), look, 0.13, more)
  }
  // The pins of the cloak, and between them pearls that lie on the chest, with a drop in the middle.
  const lay = (p, lift) => { for (let i = 0; i < 5; i++) p = add(p, uphill(skin, p), lift - skin(...p)); return p }
  for (const s of [1, -1]) {
    const at = lay([s * 1.6, -2.32, 1.2], 0.16), axis = unit(add(uphill(skin, at), [0, 0, 1]))
    weave(out, 28, 9, turned(at, axis, [[0.34, -0.12], [0.39, -0.06], [0.37, 0], [0.29, 0.02], [0.28, 0.06], [0.22, 0.06], [0.18, 0.1], [0.15, 0.08]]), 2)
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, X = unit(cross(axis, [0, 1, 0])); bead(out, add(add(at, X, cos(a) * 0.35), cross(X, axis), sin(a) * 0.35), 0.042, 2, 7, 5) }
    bead(out, add(at, axis, 0.1), 0.15, 5, 16, 10)
  }
  const chain = (t, sag) => [lerp(-1.36, 1.36, t), -2.55 - sag * (1 - (2 * t - 1) ** 2), 1.2]
  for (let i = 1; i < 24; i++) { const t = i / 24; if (abs(t - 0.5) > 0.05) bead(out, lay(chain(t, 1.08), 0.07), 0.062 + 0.03 * (1 - abs(2 * t - 1)), 5) }
  const drop = lay([0, -3.72, 1.3], 0.1)
  weave(out, 24, 7, turned(drop, [0, 0.12, 1], [[0.22, -0.06], [0.27, 0], [0.24, 0.05], [0.17, 0.04], [0.15, 0.08], [0.12, 0.07]]), 2)
  gem(out, add(drop, [0, 0.01, 0.07]), [0, 0.12, 1], 0.12)
  bead(out, add(drop, [0, -0.36, 0.02]), 0.085, 5)
}

// The cloak: pinned at both shoulders, gathered behind the neck, blown wide by the current, with a woven edge of gold.
const EDGES = [[[-2.2, -1.72, -0.75], [-3.5, -2.7, -1.5], [-5.1, -4.4, -1.9], [-5.5, -6.6, -2.1], [-6.9, -8.8, -2.2], [-7.4, -11, -2.6]], [[2.2, -1.72, -0.75], [3.9, -2.5, -1.5], [6, -3.7, -1.9], [6.7, -5.7, -2], [7.6, -7.8, -2.2], [9, -10.2, -2.5]]].map(smooth)
function cloak(u, v) {
  const s = u * 2 - 1, side = EDGES[s < 0 ? 0 : 1](v), mid = [0.2 * v, -1.3 - 9.7 * v, -1.05 - 1.3 * v], w = abs(s) ** 0.9, p = mix(mid, side, w)
  // Folds that open downward and roll over themselves.
  const a = s * 21 + 1.3 * sin(s * 5 + v * 3) + 0.9 * v, deep = 0.1 + 0.42 * soft(v, 0, 0.6) * (0.75 + 0.25 * sin(s * 9 + 1))
  return [p[0] + deep * 0.55 * sin(a + 0.9), p[1] - 0.25 * (1 - s * s) * v, p[2] + deep * (sin(a) + 0.2 * sin(a * 2.6 + 1.4 * v)) - 0.3 * (1 - s * s) * soft(v, 0, 0.3)]
}
function clothes(out) {
  weave(out, 190, 26, (u, v) => cloak(clamp(u), clamp(v)), 7 + CLOAK)
  for (const [from, to] of [[0, 0.02], [1, 0.98]]) weave(out, 60, 3, (u, v) => add(cloak(lerp(from, to, clamp(v)), clamp(u)), [0, 0, 0.03]), 4 + CLOAK, { more: (u, v) => 0.2 + 0.6 * v })
  // What is gathered over the collarbones, from behind the neck to the pins.
  const swags = pair((s) => {
    const path = smooth([[s * 0.62, -1.46, -1], [s * 1.2, -1.34, -0.35], [s * 1.52, -1.62, 0.4], [s * 1.6, -2.1, 0.98]]), wide = (u) => 0.42 - 0.2 * u
    weave(out, 22, 60, pipe(path, (u, v) => wide(clamp(u)) * (1 + 0.11 * cos(v * 2 * PI * 12) * sin(v * 2 * PI) ** 2), 0.42, [0, 1, 0.2]), 7)
    return [rope([path(0), path(0.33), path(0.66), path(1)], (t) => wide(t) * 0.5, 0.05, 7)]
  })
  // A wide belt, and cloth low on the hips.
  const hip = (a, r) => [sin(a) * 1.68 * r, 0, cos(a) * 1.18 * r - 0.1], belt = smooth([[0.98, -6.95, 0], [1.05, -6.93, 0], [1.07, -6.86, 0], [1.02, -6.8, 0], [1.01, -6.55, 0], [1.02, -6.28, 0], [1.07, -6.22, 0], [1.05, -6.15, 0], [0.98, -6.13, 0]])
  weave(out, 56, 14, (u, v) => { const [r, y] = belt(v), p = hip(u * 2 * PI, r); return [p[0], y, p[2]] }, 2)
  weave(out, 72, 1, (u, v) => { const p = hip(u * 2 * PI, 1.025); return [p[0], lerp(-6.74, -6.34, v), p[2]] }, 4)
  weave(out, 30, 9, turned([0, -6.54, 1.12], [0, 0, 1], [[0.46, -0.1], [0.52, 0], [0.48, 0.06], [0.36, 0.06], [0.33, 0.12], [0.26, 0.12], [0.2, 0.16]]), 2)
  gem(out, [0, -6.54, 1.24], [0, 0, 1], 0.2)
  weave(out, 96, 12, (u, v) => { const a = u * 2 * PI, t = clamp(v), p = hip(a, 0.98 + t * 0.34 + (0.02 + 0.1 * t) * (sin(a * 11 + 1.6 * sin(t * 4)) + 0.4 * sin(a * 23 + t * 5))); return [p[0], -6.8 - 3.8 * t, p[2]] }, 7)
  return swags
}

function body() {
  const flesh = bulk(), hands = [...fist(), ...palm()], out = fresh(), bent = (m) => only(m, (a, b, c) => [a, b, c].some((i) => m.normal[i * 3 + 2] > -0.5))
  const guarded = pair((s) => { const { past } = limb(s < 0 ? RIGHT : LEFT); return rope([past(0.52), past(0.64)], (t) => 0.56 - 0.05 * t) })
  // Nobody ever sees his back.
  join(out, bent(bare(mesh(flesh, 0.075, { detail: 0.6, sway: (x, y, z) => spot([abs(x), y, z], [1.14, -3.18, 1.27], 0.13) }), distanceTo([...guarded, egg([0, -8.3, -0.1], [2.4, 1.7, 2])], 0.08), 0.06)))
  join(out, bare(mesh(hands, 0.038, { sway: flushed }), distanceTo(guarded, 0.08), 0.06))
  armour(out, distanceTo(flesh, 0.06))
  const swags = clothes(out), worn = [...guards(), ...swags, ...guarded, rope([[-1.5, -6.54, 0.3], [0, -6.54, 0.75], [1.5, -6.54, 0.3]], 0.45, 0.1)], top = face(), { solids } = mane(top, [...flesh, ...guards()])
  bake(out, distanceTo([...flesh, ...hands, ...worn, ...[...top, ...solids, egg([0, -1.3, 0.7], [0.5, 0.9, 0.4], 0.1, 1)].map((s) => bowed(s))], 0.08, 1), 0.08, 3, LIGHTS)
  return out
}

// ——— The anglerfish, mouth wide open. The lips are near z = 0 and the tail runs to z = -27.
// Kinds: 0 skin, 1 fins, 2 the light, 3 eyes, 4 lips, 5 teeth, 6 the inside of the mouth, 7 the rod.
// Fins and the rod carry in grow how far along they are; teeth carry in shade the height of the jaw they stand on.
const PROFILE = [ // z, top, bottom, half width
  [1, 3, -3.7, 2.7], [0, 3.6, -4, 3.15], [-2, 4.3, -4.4, 3.65], [-4.5, 4.8, -4.6, 3.95], [-8, 4.6, -4.4, 3.75], [-11.5, 3.5, -3.5, 2.85], [-15, 2.1, -2.2, 1.6], [-18.5, 1.25, -1.3, 0.8], [-21.5, 1.05, -1.05, 0.45], [-22.5, 1, -1, 0.3],
]
const along = (z) => {
  let i = 0
  while (i < PROFILE.length - 2 && z < PROFILE[i + 1][0]) i++
  const a = PROFILE[i], b = PROFILE[i + 1], prev = PROFILE[max(0, i - 1)], next = PROFILE[min(PROFILE.length - 1, i + 2)], t = clamp((z - a[0]) / (b[0] - a[0]))
  return [1, 2, 3].map((k) => { const m0 = (b[k] - prev[k]) / (b[0] - prev[0] || 1) * (b[0] - a[0]), m1 = (next[k] - a[k]) / (next[0] - a[0] || 1) * (b[0] - a[0]), t2 = t * t, t3 = t2 * t; return a[k] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m1 * (t3 - t2) })
}
const rim = (a, grow = 0) => { const s = sin(a), c = cos(a); return [s * (2.85 + grow), c * (3.35 + grow) - 0.25, -0.25 + (c < 0 ? 1.5 * c * c : 0.2 * c) - 1.3 * s * s * soft(abs(s), 0.3, 1)] }
const LIGHT = [0, 3.3, 4.8] // the same as in src/escape.js
function angler() {
  const tube = (shape, z0, z1, k, kind, more) => ({ k, kind, at: [0, 0, (z0 + z1) / 2], reach: hypot((z0 - z1) / 2, 6), ...more, d(x, y, z) {
    const [top, low, wide] = shape(clamp(z, z1, z0)), h = (top - low) / 2, Y = y - (top + low) / 2
    const m = hypot(x / wide, Y / h), n = hypot(x / wide / wide, Y / h / h)
    return max(n < 1e-6 ? -min(wide, h) : m * (m - 1) / n, z - z0, z1 - z) * 0.85
  } })
  const full = 2 * PI, solids = [
    tube(along, 0.1, -23, 0.3, 0),
    // Hollow cheeks between hard ridges, and a small torn gill far back.
    ...pair((s) => egg([s * 3.2, -0.7, -3.8], [0.8, 2.3, 1.5], 0.5)), ...pair((s) => egg([s * 3.95, 0.9, -5.6], [0.5, 1.1, 1.5], 0.6, 0, { cut: true })),
    ...pair((s) => rope([[s * 1.5, 3.6, -1.1], [s * 2.35, 3.6, -2.5], [s * 2.85, 3.15, -4.6], [s * 3.1, 2.3, -7.4]], (t) => 0.4 - 0.2 * t, 0.6)),
    ...pair((s) => rope([[s * 3.05, 0.4, -1.8], [s * 3.8, -0.6, -4], [s * 3.95, -0.6, -7], [s * 3.4, 0, -9.5]], (t) => 0.4 - 0.2 * t, 0.3)),
    ...pair((s) => egg([s * 3.05, -1.9, -9.6], [0.55, 0.9, 0.4], 0.15, 0, { cut: true })),
    ...pair((s) => rope([[s * 1.3, 3.45, -0.3], [s * 2.6, 2.4, -1.1], [s * 3.4, 0.2, -2], [s * 3.3, -1.2, -2.1]], (t) => 0.34 + 0.26 * t, 0.14)),
    // Sunken little eyes under the ridge, horns behind them.
    ...pair((s) => egg([s * 2.75, 3.2, -2.5], [0.62, 0.6, 0.62], 0.2, 0, { cut: true })), ...pair((s) => egg([s * 0.9, 3.95, -0.8], [0.16, 0.14, 0.2], 0.1, 0, { cut: true })),
    ...pair((s) => rope([[s * 1.9, 4, -3.6], [s * 2.2, 4.9, -4.2], [s * 2.3, 5.4, -5]], (t) => 0.4 * (1 - t) + 0.03, 0.25)),
    ...pair((s) => rope([[s * 1.6, 4.1, -6.4], [s * 1.8, 4.9, -7.1], [s * 1.8, 5.2, -7.8]], (t) => 0.32 * (1 - t) + 0.03, 0.25)),
    rope(Array.from({ length: 41 }, (_, i) => rim((i / 40) * full, 0.1)), (t) => 0.4 + 0.16 * (0.5 - 0.5 * cos(t * full)) - 0.08 * abs(sin(t * full)), 0.25, 4),
    // The mouth itself, narrowing to the throat, with a tongue and gill arches.
    { ...tube((z) => { const t = clamp(-z / 11); return [lerp(3, 0.5, t ** 1.7), lerp(-3.45, -0.9, t ** 1.7), lerp(2.75, 0.7, t ** 1.5)] }, 3, -11, 0.12, 6), cut: true, paints: true },
    egg([0, -3.1, -2.6], [1.2, 0.6, 2.3], 0.2, 6),
    ...pair((s) => [-4.4, -5.6, -6.8].map((z, i) => rope([[s * 1.9, 1.8 - i * 0.2, z], [s * (2.3 - i * 0.2), 0, z + 0.3], [s * 1.6, -2.3 + i * 0.25, z]], 0.17, 0.1, 6))),
  ]
  // Warts. Here and at the fins the dice go on from where they were when the first one was sculpted, or it would be another fish.
  reseed(263789375)
  for (let i = 0; i < 90; i++) {
    const z = range(-16, -2.4), a = range(0, full), [top, low, wide] = along(z), r = range(0.1, 0.3)
    solids.push(egg([sin(a) * wide * 0.99, (top + low) / 2 + cos(a) * (top - low) * 0.495, z], [r, r, r], 0.16))
  }
  const out = mesh(solids, 0.17, { detail: 0.8 })
  for (const s of [1, -1]) eyeball(out, [s * 2.62, 3.15, -2.45], 0.42)
  // The rod grows out of the back of the head, bends over it and hangs the light before the teeth. All of it is woven, as are the shreds of
  // skin under the chin: the grid of the flesh would tear what is this thin.
  const thread = (points, radius, U, V, grow, kind = 7) => { const path = smooth(points); skin(out, U, V, pipe(path, radius), kind, path, { grow: (u) => grow(path(u)) }) }
  thread([[0, 4.6, -6], [0, 6, -5.2], [0, 6.55, -3], [0, 6.4, -0.6], [0, 5.8, 1.8], [0, 4.8, 3.6], [0, 3.7, 4.5]], (u) => 0.3 - 0.2 * u, 36, 8, ([, , z]) => clamp((z + 6) / 10.5))
  skin(out, 18, 12, turned(LIGHT, [0, 1, 0], Array.from({ length: 9 }, (_, i) => [0.42 * sin((i / 8) * PI), -0.52 * cos((i / 8) * PI)])), 2, () => LIGHT, { grow: () => 1 })
  for (let i = 0; i < 5; i++) { const x = sin(i * 1.256), z = cos(i * 1.256); thread([[x * 0.3, 2.9, 4.8 + z * 0.3], [x * 0.75, 2.1, 4.8 + z * 0.75], [x * 0.9, 1.3 - 0.3 * (i % 2), 4.8 + z * 0.8]], (u) => 0.08 - 0.06 * u, 8, 5, () => 1) }
  for (let i = 0; i < 9; i++) { const a = lerp(-0.9, 0.9, i / 8), p = rim(PI + a, 0.4); thread([p, [p[0] * 1.08, p[1] - 0.35, p[2] - 0.4], [p[0] * 1.15, max(-4.85, p[1] - 0.9), p[2] - 1]], (u) => 0.13 * (1 - u) + 0.015, 6, 5, () => 0, 0) }
  // Fins are sheets with rays, drawn on both sides.
  const sheet = (rays, base, tip, ridge = 0.05, kind = 1, V = 8) => {
    const per = 4, U = (rays - 1) * per, first = out.pos.length / 3, P = []
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
      const u = i / U, v = j / V, a = base(u), b = tip(u, (i % per) / per)
      P.push([0, 1, 2].map((k) => lerp(a[k], b[k], v) + (b[k + 3] ?? 0) * v * (1 - v)))
    }
    const W = V + 1
    P.forEach((p, q) => {
      const i = floor(q / W), j = q % W, A = P[min(U, i + 1) * W + j], B = P[max(0, i - 1) * W + j], C = P[i * W + min(V, j + 1)], D = P[i * W + max(0, j - 1)]
      const a = [0, 1, 2].map((k) => A[k] - B[k]), b = [0, 1, 2].map((k) => C[k] - D[k]), al = hypot(...a) || 1, lean = [0.9, 0, -0.9, 0][(i + 1) % per] * (ridge * 14)
      let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = hypot(...N) || 1
      N = N.map((v, k) => v / l + (a[k] / al) * lean); const m = hypot(...N) || 1
      out.pos.push(...p); out.normal.push(...N.map((v) => v / m)); out.kind.push(kind); out.grow.push(j / V); out.shade.push(i % per ? 0.62 + 0.3 * (j / V) : 1)
    })
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = first + i * W + j; out.index.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) }
  }
  const back = (z) => [0, along(z)[0] - 0.12, z], under = (z) => [0, along(z)[1] + 0.12, z], notch = (f) => 1 - 0.3 * sin(f * PI)
  // Torn fins: long bare rays, the skin between them cut deep and never twice the same.
  reseed(581072333)
  const torn = Array.from({ length: 40 }, () => range(0.35, 0.65)), rag = (f, u) => 1 - torn[floor(u * 39)] * sin(f * PI)
  sheet(8, (u) => back(lerp(-12.5, -17.5, u)), (u, f) => { const z = lerp(-12.5, -17.5, u), h = 2.9 * (0.7 + 0.3 * sin(u * PI)) * rag(f, u); return [0, along(z)[0] + h * 0.85, z - h * 0.75] })
  sheet(6, (u) => under(lerp(-14.5, -18, u)), (u, f) => { const z = lerp(-14.5, -18, u), h = 2.4 * rag(f, u); return [0, along(z)[1] - h * 0.85, z - h * 0.8] })
  sheet(9, (u) => [0, lerp(1, -1, u), -22.2], (u, f) => { const a = lerp(0.8, -0.8, u), l = 5 * rag(f, u); return [0, sin(a) * l * 0.95, -22 - cos(a) * l] })
  for (const s of [1, -1]) sheet(9, (u) => [s * 3.45, lerp(-0.9, -2.4, u), lerp(-8.9, -8.6, u)], (u, f) => { const a = lerp(0.8, -0.9, u), l = 3 * rag(f, u); return [s * (3.45 + l * cos(a) * 0.35), -1.6 + l * sin(a) * 0.95, -8.8 - l * 0.85, s * 0.5, 0, 0.5] })
  // Needles of glass, long and short, no two alike; the longest reach past the other jaw when it shuts.
  const needle = (p, way, long, wide, bow) => {
    const first = out.pos.length / 3, l = hypot(...way), d = way.map((v) => v / l), u = [d[1], -d[0], 0], m = hypot(...u) || 1, w = [-(d[2] * u[1]) / m, (d[2] * u[0]) / m, (d[0] * u[1] - d[1] * u[0]) / m], R = 4, S = 6
    for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) {
      const t = j / R, a = (i / S) * full, n = [0, 1, 2].map((k) => (u[k] / m) * cos(a) + w[k] * sin(a)), thick = wide * (1 - t ** 1.5) + 0.008
      out.pos.push(...p.map((v, k) => v + d[k] * long * t + n[k] * thick + (k === 2 ? bow * t * t : 0))); out.normal.push(...n); out.kind.push(5); out.grow.push(t); out.shade.push(clamp((p[1] + 4.2) / 8.4))
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = first + j * S + i, b = first + j * S + (i + 1) % S; out.index.push(a, b, a + S, b, b + S, a + S) }
  }
  for (const [many, inset, long, back2] of [[44, -0.1, 1.5, 0.15], [40, -0.3, 0.8, 0.6]]) for (let i = 0; i < many; i++) {
    const a = ((i + range(0.15, 0.85)) / many) * full, p = rim(a, inset), up = cos(a)
    if (abs(up) < 0.3) continue
    const size = long * (0.55 + 1.15 * rand() ** 1.6) * (0.55 + 0.45 * abs(up)) * (up < 0 ? 1.12 : 1)
    needle([p[0], p[1], p[2] - back2], [-p[0] * 0.18 + range(-0.3, 0.3), -Math.sign(up) * 3, range(-0.5, 0.3)], size, 0.07 + size * 0.05, -size * 0.22)
  }
  return out
}

// The octopus also lives in the page with every project, which has no use for the others.
const { octopus, ...herd } = animals
const files = { octopus: { octopus }, animals: herd, carvings: { ...carvings }, sculpt: { head, body }, angler: { angler }, dragon: { ...dragon } }
if (!isMainThread) parentPort.postMessage(files[workerData[0]][workerData[1]]())
else for (const [file, chosen] of Object.entries(files)) {
  if (process.argv[2] && process.argv[2] !== file) continue
  // Each one on a processor of its own.
  const made = await Promise.all(Object.keys(chosen).map((name) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: [file, name] }).once('message', (m) => done([name, m])).once('error', fail))))
  // Nobody comes as close to the rest as to the face of Poseidon and to the mouth of the anglerfish.
  const bytes = pack(Object.fromEntries(made), file === 'sculpt' || file === 'angler' ? 65535 : 8191)
  writeFileSync(new URL(`../src/${file}.bin`, import.meta.url), bytes)
  console.log(`src/${file}.bin`, Math.round(bytes.length / 1024), 'KB')
}
