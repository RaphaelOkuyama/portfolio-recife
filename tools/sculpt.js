// Sculpts Poseidon and the giant anglerfish and writes src/sculpt.bin. Run with `npm run sculpt` after changing a shape.
// Each body is a list of soft solids that melt into each other; the surface is found on a grid and then pulled onto the exact shape.
import { writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { gzipSync } from 'node:zlib'
import { SIZE, STREAMS } from '../src/sculpt.js'

const { min, max, abs, hypot, sin, cos, sqrt, PI, round, floor, atan2 } = Math
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t
const soft = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
let seed = 7
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const range = (a, b) => a + rand() * (b - a)

// kind: which material the skin belongs to. cut: carves instead of adding. grow: -1, or a function of the point.
const egg = ([x, y, z], [a, b, c], k = 0.15, kind = 0, more = {}) => {
  const turn = more.turn ?? 0, cs = cos(turn), sn = sin(turn)
  return { k, kind, at: [x, y, z], reach: max(a, b, c), ...more, d(px, py, pz) {
    const qx = px - x, qy = py - y, qz = pz - z
    // turn: around the axis that points at the viewer.
    const X = qx * cs + qy * sn, Y = qy * cs - qx * sn
    const m = hypot(X / a, Y / b, qz / c), n = hypot(X / a / a, Y / b / b, qz / c / c)
    return n < 1e-9 ? -min(a, b, c) : m * (m - 1) / n
  } }
}
// A thick line. Hair has grooves along it: strands of them, twisting a little.
const rope = (pts, radius, k = 0.15, kind = 0, { strands = 0, deep = 0.12, ...more } = {}) => {
  const n = pts.length - 1, r = typeof radius === 'number' ? () => radius : radius
  const mid = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / (n + 1))
  const seg = pts.slice(1).map((b, i) => { const a = pts[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return [a, d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2] })
  const turn = rand() * 6
  return { k, kind, at: mid, reach: max(...pts.map((p, i) => hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + r(i / n))), ...more, d(px, py, pz) {
    let best = 1e9, T = 0, S = 0
    for (let i = 0; i < n; i++) {
      const [a, d, l] = seg[i], x = px - a[0], y = py - a[1], z = pz - a[2], t = clamp((x * d[0] + y * d[1] + z * d[2]) / l)
      const v = hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - r((i + t) / n)
      if (v < best) { best = v; T = (i + t) / n; S = i }
    }
    if (strands && best < 0.12) {
      const [a, d, l] = seg[S], L = sqrt(l), x = px - a[0], y = py - a[1], z = pz - a[2]
      // Two axes across the lock.
      const u = [d[2] / L, 0, -d[0] / L], m = hypot(u[0], u[2]) || 1; u[0] /= m; u[2] /= m
      const w = [(d[1] * u[2]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (-d[1] * u[0]) / L]
      const angle = atan2(x * u[0] + z * u[2], x * w[0] + y * w[1] + z * w[2])
      best += r(T) * deep * (0.5 + 0.5 * cos(angle * strands + T * 5 + turn)) * soft(T, 0, 0.15)
    }
    return best
  } }
}
const pair = (make) => [make(1), make(-1)].flat()

// Drops the bubbles closed inside the flesh, which nobody can see.
function shell(m) {
  const up = Int32Array.from({ length: m.shade.length }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < m.index.length; i += 3) for (const k of [1, 2]) up[top(m.index[i + k])] = top(m.index[i])
  const seen = new Set(), to = new Int32Array(up.length).fill(-1), out = { pos: [], normal: [], shade: [], grow: [], kind: [], index: [] }
  m.shade.forEach((v, i) => { if (v > 0.6) seen.add(top(i)) })
  for (const i of m.index) {
    if (!seen.has(top(i))) continue
    if (to[i] < 0) {
      to[i] = out.shade.length
      for (const key of ['pos', 'normal']) out[key].push(m[key][i * 3], m[key][i * 3 + 1], m[key][i * 3 + 2])
      for (const key of ['shade', 'grow', 'kind']) out[key].push(m[key][i])
    }
    out.index.push(to[i])
  }
  return out
}

function mesh(solids, step, { sway = () => 0, detail = 1 } = {}) {
  const lo = [0, 1, 2].map((i) => min(...solids.filter((s) => !s.cut).map((s) => s.at[i] - s.reach)) - step * 3)
  const hi = [0, 1, 2].map((i) => max(...solids.filter((s) => !s.cut).map((s) => s.at[i] + s.reach)) + step * 3)
  const B = 8, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step / B) * B), [nx, ny, nz] = n.map((v) => v + 1)
  const field = new Float32Array(nx * ny * nz).fill(9), nears = new Map()
  const value = (list, x, y, z) => {
    let d = 9
    for (const s of list) {
      // Too far to matter: the melt only reaches k.
      if (hypot(x - s.at[0], y - s.at[1], z - s.at[2]) - s.reach > (s.cut ? s.k - d : d + s.k)) continue
      const v = s.d(x, y, z); d = s.cut ? -melt(-d, v, s.k) : melt(d, v, s.k)
    }
    return d
  }
  const blockOf = (x, y, z) => [x, y, z].map((v, i) => clamp(floor((v - lo[i]) / step / B), 0, n[i] / B - 1)).join()
  const half = (B * step * sqrt(3)) / 2
  for (let bx = 0; bx < n[0] / B; bx++) for (let by = 0; by < n[1] / B; by++) for (let bz = 0; bz < n[2] / B; bz++) {
    const c = [bx, by, bz].map((b, i) => lo[i] + (b + 0.5) * B * step)
    const list = solids.filter((s) => hypot(c[0] - s.at[0], c[1] - s.at[1], c[2] - s.at[2]) < s.reach + half + s.k + 0.25)
    if (!list.some((s) => !s.cut)) continue
    nears.set([bx, by, bz].join(), list)
    for (let i = 0; i <= B; i++) for (let j = 0; j <= B; j++) for (let k = 0; k <= B; k++) {
      const X = bx * B + i, Y = by * B + j, Z = bz * B + k
      field[(X * ny + Y) * nz + Z] = value(list, lo[0] + X * step, lo[1] + Y * step, lo[2] + Z * step)
    }
  }
  const at = (x, y, z) => value(nears.get(blockOf(x, y, z)) ?? [], x, y, z)
  const slope = (x, y, z, e) => {
    const g = [at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)], l = hypot(...g) || 1
    return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)]
  }
  // One point in each cell the surface crosses, then one square per crossed edge.
  const ids = new Int32Array(field.length).fill(-1), out = { pos: [], normal: [], shade: [], grow: [], kind: [], index: [] }
  const F = (x, y, z) => field[(x * ny + y) * nz + z]
  for (let x = 0; x < nx - 1; x++) for (let y = 0; y < ny - 1; y++) for (let z = 0; z < nz - 1; z++) {
    let sx = 0, sy = 0, sz = 0, c = 0, inside = 0
    const v = []
    for (let i = 0; i < 8; i++) { v[i] = F(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2)); inside += v[i] < 0 }
    if (!inside || inside === 8) continue
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b) && v[i] < 0 !== v[i | b] < 0) {
      const t = v[i] / (v[i] - v[i | b])
      sx += (i & 1) + (b === 1 ? t : 0); sy += ((i >> 1) & 1) + (b === 2 ? t : 0); sz += (i >> 2) + (b === 4 ? t : 0); c++
    }
    const p = [lo[0] + (x + sx / c) * step, lo[1] + (y + sy / c) * step, lo[2] + (z + sz / c) * step]
    for (let k = 0; k < 2; k++) {
      const g = slope(...p, step * 0.3), d = clamp(at(...p) / max(0.4, g[3]), -step * 0.5, step * 0.5)
      for (let i = 0; i < 3; i++) p[i] -= g[i] * d
    }
    const N = slope(...p, step * 0.8 * detail)
    // Folds are darker: how much of the way out along the normal is taken by other flesh.
    let shut = 0, full = 0
    for (const h of [0.08, 0.2, 0.42, 0.8]) { const far = h * (detail === 1 ? 1 : detail), w = 1 / h; shut += w * clamp((far - at(p[0] + N[0] * far, p[1] + N[1] * far, p[2] + N[2] * far)) / far); full += w }
    const near = nears.get(blockOf(...p))
    let win = null, best = 1e9
    for (const s of near) { if (s.cut && !s.paints) continue; const d = abs(s.d(...p)) ; if (d < best) { best = d; win = s } }
    ids[(x * ny + y) * nz + z] = out.pos.length / 3
    out.pos.push(...p); out.normal.push(N[0], N[1], N[2]); out.shade.push(1 - shut / full)
    out.kind.push(win.kind); out.grow.push(clamp(win.grow ? win.grow(...p) : sway(...p)))
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) >= 0) out.index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d])) }
  const I = (x, y, z) => ids[(x * ny + y) * nz + z]
  for (let x = 1; x < nx - 1; x++) for (let y = 1; y < ny - 1; y++) for (let z = 1; z < nz - 1; z++) {
    const s = F(x, y, z) < 0
    if (s !== F(x + 1, y, z) < 0) quad(I(x, y - 1, z - 1), I(x, y, z - 1), I(x, y, z), I(x, y - 1, z), !s)
    if (s !== F(x, y + 1, z) < 0) quad(I(x - 1, y, z - 1), I(x - 1, y, z), I(x, y, z), I(x, y, z - 1), !s)
    if (s !== F(x, y, z + 1) < 0) quad(I(x - 1, y - 1, z), I(x, y - 1, z), I(x, y, z), I(x - 1, y, z), !s)
  }
  return shell(out)
}

// A ball of its own, so the rim of the lids cuts it cleanly.
function eyeball(out, [x, y, z], r, N = 18) {
  const first = out.shade.length
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const a = (i / N) * PI, b = (j / N) * 2 * PI, n = [sin(a) * cos(b), cos(a), sin(a) * sin(b)]
    out.pos.push(x + n[0] * r, y + n[1] * r, z + n[2] * r); out.normal.push(...n); out.shade.push(1); out.grow.push(0); out.kind.push(3)
    if (i < N && j < N) { const q = first + i * (N + 1) + j; out.index.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2) }
  }
}

// ——— Poseidon. One unit is a little less than half a head; the eyes are at y = 0 and he looks toward +z.
// Kinds: 0 skin, 1 hair, 2 crown, 3 eyes, 5 the arm that carries the trident, 6 its hand, 7 cloth, 8 the bronze on that arm.
function head() {
  const eye = (s) => [s * 0.3, 0, 0.63]
  const skin = [
    egg([0, 0.36, -0.12], [0.76, 0.8, 0.96], 0.1), egg([0, -0.3, 0.2], [0.6, 0.86, 0.63], 0.25),
    ...pair((s) => rope([[s * 0.6, -0.42, 0], [s * 0.44, -0.86, 0.36], [0, -1.02, 0.66]], 0.17, 0.2)),
    egg([0, -1, 0.72], [0.2, 0.15, 0.15], 0.15),
    // Brows that meet low over the nose, and the bone at the temples.
    ...pair((s) => rope([[s * 0.07, 0.17, 0.85], [s * 0.3, 0.27, 0.83], [s * 0.5, 0.2, 0.62]], (t) => 0.095 - 0.035 * t, 0.16)),
    ...pair((s) => egg([s * 0.45, -0.24, 0.56], [0.2, 0.13, 0.17], 0.16)),
    ...pair((s) => egg([s * 0.31, -0.01, 0.9], [0.2, 0.12, 0.18], 0.12, 0, { cut: true })),
    // Lids: a skin around the eyeball with a slit in it.
    ...pair((s) => egg(eye(s), [0.205, 0.195, 0.2], 0.04)),
    ...pair((s) => egg([s * 0.3, -0.015, 0.84], [0.165, 0.066, 0.24], 0.02, 0, { cut: true, turn: s * 0.06 })),
    ...pair((s) => rope([[s * 0.13, 0.03, 0.8], [s * 0.3, 0.105, 0.83], [s * 0.48, 0.03, 0.72]], 0.024, 0.03)),
    // Nose, straight from the forehead as the Greeks carved it.
    rope([[0, 0.24, 0.84], [0, 0, 0.93], [0, -0.3, 1.03]], (t) => 0.07 + 0.028 * t, 0.1), egg([0, -0.35, 1.03], [0.088, 0.075, 0.09], 0.07),
    ...pair((s) => egg([s * 0.115, -0.38, 0.95], [0.075, 0.07, 0.1], 0.05)), ...pair((s) => egg([s * 0.06, -0.45, 1], [0.035, 0.035, 0.05], 0.03, 0, { cut: true })),
    // Folds beside the nose, lines on the forehead.
    ...pair((s) => rope([[s * 0.19, -0.36, 0.92], [s * 0.34, -0.52, 0.8]], 0.022, 0.08, 0, { cut: true })),
    ...[0.42, 0.54].map((y) => rope([[-0.34, y - 0.02, 0.78], [-0.12, y + 0.02, 0.86], [0.12, y + 0.02, 0.86], [0.34, y - 0.02, 0.78]], 0.012, 0.06, 0, { cut: true })),
    ...pair((s) => rope([[s * 0.045, 0.2, 0.96], [s * 0.06, 0.34, 0.9]], 0.014, 0.05, 0, { cut: true })),
    // Mouth.
    egg([0, -0.62, 0.86], [0.24, 0.05, 0.1], 0.06), egg([0, -0.74, 0.87], [0.19, 0.06, 0.1], 0.05), rope([[-0.22, -0.69, 0.84], [0, -0.675, 0.98], [0.22, -0.69, 0.84]], 0.02, 0.03, 0, { cut: true }),
    ...pair((s) => egg([s * 0.77, -0.12, -0.08], [0.07, 0.2, 0.13], 0.05)),
    // Neck.
    rope([[0, -0.6, -0.2], [0, -1.3, -0.26], [0, -2, -0.3]], (t) => 0.56 + 0.16 * t, 0.2),
    ...pair((s) => rope([[s * 0.55, -0.55, -0.2], [s * 0.38, -1.2, 0.06], [s * 0.13, -1.86, 0.24]], 0.12, 0.1)),
  ]
  const hair = []
  const lock = (from, way, long, thick, { drop = 0, curl = 0.1, turns = 6 } = {}) => {
    const l = hypot(...way), phase = rand() * 6, d = way.map((v) => v / l)
    const side = [d[2], 0, -d[0]], m = hypot(...side) || 1
    hair.push(rope(Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, wave = curl * t ** 0.7 * sin(phase + t * turns), roll = curl * t ** 0.7 * cos(phase + t * turns)
      return [from[0] + d[0] * long * t + (side[0] / m) * wave, from[1] + d[1] * long * t - drop * t * t + roll * 0.5, from[2] + d[2] * long * t + (side[2] / m) * wave + roll * 0.6 * abs(d[1])]
    }), (t) => thick * (0.75 + 0.6 * sin(min(1, t * 1.6) * PI * 0.5)) * (1 - t ** 3.2) + 0.012, 0.035, 1, { strands: 3, deep: 0.2 }))
  }
  // Beard: a full mass, then rows of locks over it, the lower row first so the upper one lies on top.
  hair.push(egg([0, -1.16, 0.42], [0.62, 0.62, 0.42], 0.12, 1), egg([0, -1.7, 0.45], [0.42, 0.72, 0.3], 0.14, 1))
  for (const [row, many] of [[2, 9], [1, 13], [0, 15]]) for (let i = 0; i < many; i++) {
    const a = lerp(-1, 1, i / (many - 1)), s = sin(a * 1.5), c = cos(a * 1.5), side = abs(a)
    const y = [-0.92 + 0.62 * side ** 1.6, -1.12 + 0.34 * side, -1.42][row]
    lock([s * (0.68 - 0.1 * row), y + range(-0.03, 0.03), c * (0.72 - 0.06 * row) + 0.08 - 0.12 * side], [s * 0.16 - s * 0.1 * row, -1, c * 0.16], [0.95, 1.1, 1.25][row] * (1.12 - 0.5 * side) + range(0, 0.18), 0.1, { curl: 0.1, turns: 7 })
  }
  for (const s of [-0.1, 0.02, 0.12]) lock([s, -0.84, 0.88], [s, -1, 0.1], 0.5, 0.055, { curl: 0.05 })
  // Moustache, parted under the nose.
  for (const s of [1, -1]) for (const [y, long, drop] of [[-0.53, 0.62, 0.3], [-0.57, 0.5, 0.36], [-0.5, 0.74, 0.22]]) {
    const at = [[0.04, y, 0.98], [0.17, y - 0.03, 0.98], [0.32, y - drop * 0.42, 0.88], [0.46, y - drop * 1.1, 0.72], [0.44 + long * 0.16, y - drop * 1.75, 0.64], [0.5 + long * 0.14, y - drop * 2.2, 0.68]].map(([x, h, z]) => [x * s, h, z])
    hair.push(rope(at, (t) => 0.085 * (0.8 + 0.5 * sin(t * PI)) * (1 - t ** 3) + 0.014, 0.03, 1, { strands: 3, deep: 0.2 }))
  }
  // Eyebrows.
  for (const s of [1, -1]) hair.push(rope([[s * 0.1, 0.2, 0.95], [s * 0.3, 0.32, 0.92], [s * 0.54, 0.25, 0.7]], (t) => 0.04 * (1 - 0.6 * t), 0.05, 1))
  // Hair swept up from the brow and falling behind the ears to the shoulders, lifted by the water.
  hair.push(egg([0, 0.52, -0.24], [0.83, 0.74, 0.94], 0.06, 1), egg([0, -0.5, -0.6], [0.7, 0.95, 0.42], 0.15, 1))
  for (let i = 0; i < 17; i++) {
    const a = lerp(-1.5, 1.5, i / 16), s = sin(a), c = cos(a)
    lock([s * 0.68, 0.74 - 0.3 * abs(s) ** 3, c * 0.7 - 0.02], [s * 0.75, 0.5, c * 0.12 - 0.42], 0.6, 0.1, { drop: 0.3, curl: 0.07, turns: 5 })
  }
  for (const row of [2, 1, 0]) for (let i = 0; i < 13; i++) {
    const a = lerp(-2.6, 2.6, i / 12), s = sin(a), c = cos(a), w = [0.3, 0.55, 0.72][row]
    lock([s * w, [1.2, 1.08, 0.88][row], c * w * 1.1 - 0.3], [s * 0.7, 0.05 - row * 0.12, c * 0.4 - 0.5], 0.6, 0.1, { drop: 0.16, curl: 0.06, turns: 5 })
  }
  for (const row of [0, 1, 2]) for (let i = 0; i < 17; i++) {
    const a = lerp(1.36 + row * 0.06, 2 * PI - 1.36 - row * 0.06, i / 16), s = sin(a), c = cos(a), front = soft(c, -0.4, 0.3)
    lock([s * 0.78, 0.45 - row * 0.42, c * 0.82 - 0.18], [s * range(0.35, 0.75), -0.85 + row * 0.1, c * 0.4 - 0.3 - front * 0.35], [1.5, 1.6, 1.5][row] + range(-0.2, 0.35), range(0.1, 0.13), { drop: -0.25, curl: 0.15, turns: 8 })
  }
  // Crown: a band with tall points and a pearl between them.
  const crown = [], R = (a) => [sin(a) * 0.86, 0.66 + 0.1 * cos(a), cos(a) * 0.93 - 0.18]
  crown.push(rope(Array.from({ length: 33 }, (_, i) => R(i / 32 * 2 * PI)), 0.05, 0.02, 2), rope(Array.from({ length: 33 }, (_, i) => { const p = R(i / 32 * 2 * PI); return [p[0] * 1.02, p[1] + 0.12, p[2] * 1.02] }), 0.035, 0.02, 2))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * PI, [x, y, z] = R(a), tall = i % 2 ? 0.26 : 0.62 - 0.14 * (1 - cos(a)) / 2
    crown.push(rope([[x, y, z], [x * 1.1, y + tall * 0.55, z * 1.08], [x * 1.13, y + tall, z * 1.1]], (t) => (i % 2 ? 0.05 : 0.075 * (1 - t) + 0.012), 0.03, 2))
    if (i % 2) crown.push(egg([x * 1.13, y + tall, z * 1.1], [0.075, 0.075, 0.075], 0.02, 2))
  }
  const core = egg([0, -0.4, 0], [0.8, 1.5, 0.9])
  const out = mesh([...skin, ...hair, ...crown], 0.048, { sway: (x, y, z) => (z > 0 && y > 0.4 ? 0 : clamp(core.d(x, y, z) / 1.5) * 0.9) })
  for (const s of [1, -1]) eyeball(out, eye(s), 0.183)
  return out
}

function body() {
  const arm = [[-2.35, -2.2, -0.12], [-4.55, -4.4, 0.35], [-4.4, -2.75, 2.35]], held = (x) => soft(-x, 2.1, 4.1)
  const solids = [
    // A neck like a column, and the muscle that slopes from it to the shoulders.
    rope([[0, -1.1, -0.28], [0, -2.1, -0.35]], (t) => 0.72 + 0.12 * t, 0.3),
    ...pair((s) => rope([[s * 0.46, -1.05, 0.1], [s * 0.16, -1.95, 0.42]], 0.15, 0.14)),
    ...pair((s) => rope([[s * 0.3, -1, -0.45], [s * 1.1, -1.66, -0.46], [s * 2.2, -2, -0.3]], (t) => 0.62 - 0.1 * t, 0.4)),
    ...pair((s) => rope([[s * 0.2, -2.02, 0.5], [s * 1, -1.92, 0.5], [s * 2, -1.86, 0.12]], 0.1, 0.24)),
    egg([0, -3.2, -0.2], [2.15, 2, 1.28], 0.35), egg([0, -5.1, -0.14], [1.68, 1.8, 1.02], 0.45),
    // A full chest, broad back, and a belly of flesh, with no rib showing.
    ...pair((s) => [egg([s * 1.02, -2.8, 0.66], [1.16, 0.84, 0.62], 0.13, 0, { turn: s * 0.14 }), egg([s * 1.85, -2.5, 0.35], [0.68, 0.6, 0.52], 0.32)]),
    ...pair((s) => egg([s * 1.85, -3.7, -0.35], [0.68, 1.65, 0.9], 0.4)),
    ...pair((s) => [[-4.15, 0.3], [-4.72, 0.3], [-5.3, 0.32], [-6, 0.46]].map(([y, h]) => egg([s * 0.42, y, 0.66], [0.47, h + 0.04, 0.3], 0.18))),
    ...pair((s) => egg([s * 1.28, -5.1, 0.1], [0.55, 1.2, 0.68], 0.4)), egg([0, -5.02, 1], [0.07, 0.09, 0.1], 0.08, 0, { cut: true }),
    ...pair((s) => egg([s * 1.12, -3.12, 1.2], [0.06, 0.06, 0.04], 0.06)),
    ...pair((s) => [[0.42, 0.12], [0, 0], [-0.42, 0.08]].map(([z, y]) => egg([s * 2.5, -2.35 - y, -0.1 + z], [0.8, 1.02, 0.58], 0.2, s < 0 ? 5 : 0, s < 0 ? { grow: held } : {}))),
  ]
  const limb = (points, kind, more) => {
    const [a, b, c] = points, mix = (p, q, t, dx = 0, dy = 0, dz = 0) => [lerp(p[0], q[0], t) + dx, lerp(p[1], q[1], t) + dy, lerp(p[2], q[2], t) + dz]
    solids.push(
      rope([a, mix(a, b, 0.5), b], (t) => 0.74 - 0.14 * t, 0.25, kind, more), rope([mix(a, b, 0.22, 0, 0, 0.24), mix(a, b, 0.55, 0, 0.08, 0.42), mix(a, b, 0.88, 0, 0, 0.18)], (t) => 0.28 + 0.34 * sin(t * PI), 0.14, kind, more),
      rope([mix(a, b, 0.15, 0, 0, -0.28), mix(a, b, 0.5, 0, -0.08, -0.4), mix(a, b, 0.9, 0, 0, -0.16)], (t) => 0.26 + 0.34 * sin(t * PI), 0.14, kind, more),
      rope([b, mix(b, c, 0.3), c], (t) => 0.6 + 0.14 * sin(t * PI) - 0.22 * t, 0.2, kind, more), rope([mix(b, c, 0, 0.2, 0.18, 0), mix(b, c, 0.35, 0.24, 0.06, 0), mix(b, c, 0.85)], (t) => 0.38 - 0.13 * t, 0.18, kind, more),
      rope([mix(b, c, 0, -0.2, 0, 0), mix(b, c, 0.4, -0.22, 0, 0), mix(b, c, 0.9)], (t) => 0.37 - 0.12 * t, 0.18, kind, more))
    // A bronze guard on the forearm, with raised rims.
    const metal = kind ? 8 : 2
    solids.push(rope([mix(b, c, 0.36), mix(b, c, 0.86)], (t) => 0.75 - 0.17 * t, 0.03, metal, more))
    for (const t of [0.36, 0.44, 0.78, 0.86]) solids.push(rope([mix(b, c, t - 0.01), mix(b, c, t + 0.01)], 0.83 - 0.34 * (t - 0.36), 0.03, metal, more))
  }
  limb(arm, 5, { grow: held })
  // The fist around the staff, which stands at HAND.
  const [hx, hy, hz] = [arm[2][0], arm[2][1] + 0.1, arm[2][2] + 0.5], one = { grow: () => 1 }, F = 1.3
  const at = (x, y, z) => [hx + x * F, hy + y * F, hz + z * F]
  solids.push(egg(at(0.02, 0, -0.26), [0.33 * F, 0.44 * F, 0.22 * F], 0.12, 6, one))
  for (let i = 0; i < 4; i++) {
    const y = 0.33 - i * 0.22, w = 0.33 - 0.03 * abs(i - 1.3)
    solids.push(rope([at(0.26, y, -0.24), at(w, y + 0.01, 0.02), at(0.14, y, 0.27), at(-0.1, y - 0.01, 0.25), at(-0.2, y - 0.02, 0.1)], (t) => (0.115 - 0.02 * t) * F, 0.025, 6, one), egg(at(w, y, 0.02), [0.125 * F, 0.11 * F, 0.125 * F], 0.04, 6, one))
  }
  solids.push(rope([at(-0.24, 0.02, -0.3), at(-0.32, 0.2, -0.02), at(-0.2, 0.36, 0.24), at(0.02, 0.38, 0.32)], (t) => (0.14 - 0.035 * t) * F, 0.05, 6, one))
  // The other arm hangs away from the body, the hand half open.
  limb([[2.35, -2.2, -0.12], [3.75, -4.95, -0.05], [4.05, -7.1, 1.1]], 0, {})
  solids.push(egg([4.1, -7.5, 1.32], [0.27, 0.55, 0.42], 0.14))
  for (let i = 0; i < 4; i++) solids.push(rope([[4.12, -7.85, 1.02 + i * 0.22], [4.17, -8.4 - 0.08 * sin(i), 1.1 + i * 0.23], [3.96, -8.78 - 0.1 * sin(i), 1.2 + i * 0.22]], (t) => 0.14 - 0.03 * t, 0.03))
  solids.push(rope([[3.9, -7.4, 1.58], [3.7, -7.78, 1.92], [3.58, -8.16, 2]], (t) => 0.16 - 0.04 * t, 0.06))
  // Shoulder guards: scallop shells, ribbed from the hinge to a scalloped rim, over two plates.
  for (const s of [1, -1]) {
    const kind = s < 0 ? 8 : 2, more = s < 0 ? { grow: (x) => held(x) * 0.8 } : {}
    const cup = egg([s * 2.62, -2.05, -0.08], [1.18, 0.98, 1.22], 0.02, kind, more), plain = cup.d
    cup.reach = 1.4
    cup.d = (x, y, z) => {
      const X = (x - s * 1.7) * s, a = atan2(z + 0.08, X + 0.25), far = hypot(X, z + 0.08), rib = cos(a * 13)
      return max(plain(x, y, z) - 0.07 * rib * soft(far, 0.1, 1), -(y + 2.42 - 0.09 * rib)) * 0.8
    }
    solids.push(cup, egg([s * 1.72, -1.55, -0.05], [0.24, 0.22, 0.34], 0.05, kind, more))
    for (const [k, y] of [[0, -2.62], [1, -2.98]]) solids.push(rope([-1.35, -0.8, 0, 0.8, 1.35].map((a) => [s * (2.52 + 0.98 * cos(a) - k * 0.02), y - 0.12 * cos(a), -0.08 + 1.12 * sin(a)]), 0.15, 0.02, kind, more))
  }
  // A cloak pinned under both shells, gathered across the back and falling into the dark.
  const flow = { grow: (x, y) => soft(-y, 2.5, 10) }
  for (let i = -9; i <= 9; i++) {
    const u = i / 9, w = range(-0.12, 0.12)
    solids.push(rope([[u * 2.3, -1.72 - 0.3 * abs(u), -0.95 + 0.15 * u * u], [u * 4.5 + w, -3.1 - 0.3 * abs(u), -1.7], [u * 6 - w, -5.6, -2.1 + 0.25 * sin(i * 2)], [u * 6.6 + w, -8.2, -2.4], [u * 7, -10.6, -2.7 + 0.3 * sin(i * 2)]], (t) => 0.22 + 0.22 * t, 0.34, 7, flow))
  }
  for (const s of [1, -1]) {
    for (const k of [0, 1, 2]) solids.push(rope([[s * (0.55 + k * 0.2), -1.42 - k * 0.1, -0.85], [s * (1.15 + k * 0.12), -1.35 - k * 0.12, -0.2], [s * (1.5 + k * 0.06), -1.75 - k * 0.12, 0.55], [s * 1.62, -2.2 - k * 0.06, 0.98]], 0.17, 0.07, 7))
    solids.push(egg([s * 1.64, -2.3, 1.14], [0.36, 0.36, 0.16], 0.02, 2), egg([s * 1.64, -2.3, 1.28], [0.17, 0.17, 0.12], 0.02, 2))
  }
  // A chain of pearls and a trident plate between the pins.
  for (let i = 0; i <= 18; i++) { const u = i / 9 - 1; if (abs(u) > 0.13) solids.push(egg([u * 1.4, -2.95 + 0.62 * u * u, 1.33 - 0.17 * u * u], [0.095, 0.095, 0.095], 0.02, 2)) }
  solids.push(egg([0, -3, 1.3], [0.3, 0.34, 0.12], 0.02, 2), egg([0, -3, 1.4], [0.15, 0.18, 0.1], 0.02, 2))
  // Cloth low on the hips under a wide bronze belt.
  const belt = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 2 * PI; return [sin(a) * 1.7, -6.35, cos(a) * 1.2 - 0.1] })
  solids.push(rope(belt, 0.2, 0.05, 2), rope(belt.map(([x, y, z]) => [x * 1.03, y - 0.36, z * 1.04]), 0.2, 0.05, 2), egg([0, -6.5, 1.3], [0.55, 0.5, 0.2], 0.03, 2))
  solids.push({ k: 0.12, kind: 7, at: [0, -8.6, -0.1], reach: 3.6, d(x, y, z) {
    const t = clamp((-6.4 - y) / 4.2), a = atan2(x, z), r = 1.68 + t * 0.6, fold = 0.14 * (0.3 + t) * (sin(a * 9 + 1.6 * sin(y * 0.9)) + 0.6 * sin(a * 17 + y * 1.7))
    return max(hypot(x, (z + 0.1) * 1.3) - r - fold, y + 6.4, -10.6 - y) * 0.75
  } })
  return mesh(solids, 0.12, { detail: 0.8 })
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
    // The rod grows out of the back of the head, bends over it and hangs the light before the teeth.
    rope([[0, 4.6, -6], [0, 6, -5.2], [0, 6.55, -3], [0, 6.4, -0.6], [0, 5.8, 1.8], [0, 4.8, 3.6], [0, 3.7, 4.5]], (t) => 0.3 - 0.2 * t, 0.1, 7, { grow: (x, y, z) => clamp((z + 6) / 10.5) }),
    egg(LIGHT, [0.42, 0.52, 0.42], 0.12, 2, { grow: () => 1 }),
    ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.256, w = [sin(a), cos(a)]; return rope([[w[0] * 0.3, 2.9, 4.8 + w[1] * 0.3], [w[0] * 0.75, 2.1, 4.8 + w[1] * 0.75], [w[0] * 0.9, 1.3 - 0.3 * (i % 2), 4.8 + w[1] * 0.8]], (t) => 0.08 - 0.05 * t, 0.05, 7, { grow: () => 1 }) }),
  ]
  // Warts and ragged skin.
  for (let i = 0; i < 90; i++) {
    const z = range(-16, -2.4), a = range(0, full), [top, low, wide] = along(z), r = range(0.1, 0.3)
    solids.push(egg([sin(a) * wide * 0.99, (top + low) / 2 + cos(a) * (top - low) * 0.495, z], [r, r, r], 0.16))
  }
  for (let i = 0; i < 9; i++) { const a = lerp(-0.9, 0.9, i / 8), p = rim(PI + a, 0.4); solids.push(rope([p, [p[0] * 1.08, p[1] - 0.35, p[2] - 0.4], [p[0] * 1.15, max(-4.85, p[1] - 0.9), p[2] - 1]], (t) => 0.13 * (1 - t) + 0.025, 0.12)) }
  const out = mesh(solids, 0.17, { detail: 0.8 })
  for (const s of [1, -1]) eyeball(out, [s * 2.62, 3.15, -2.45], 0.42)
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

const chosen = { head, body, angler }
if (!isMainThread) parentPort.postMessage(chosen[workerData]())
else {
  const pieces = {}, blobs = []
  // Each one on a processor of its own.
  const made = await Promise.all(Object.keys(chosen).map((name) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: name }).once('message', (m) => done([name, m])).once('error', fail))))
  for (const [name, m] of made) {
    const count = m.pos.length / 3
    const lo = [0, 1, 2].map((k) => m.pos.reduce((a, v, i) => (i % 3 === k ? min(a, v) : a), 1e9)), span = max(...[0, 1, 2].map((k) => m.pos.reduce((a, v, i) => (i % 3 === k ? max(a, v) : a), -1e9) - lo[k]))
    // Differences between neighbours squeeze far better than the values themselves.
    const pos = new Uint16Array(count * 3), index = new Int32Array(m.index.length)
    for (let k = 0; k < 3; k++) for (let i = 0, last = 0; i < count; i++) { const v = round(((m.pos[i * 3 + k] - lo[k]) / span) * 65535); pos[k * count + i] = v - last; last = v }
    for (let i = 0, last = 0; i < index.length; i++) { index[i] = m.index[i] - last; last = m.index[i] }
    const small = { normal: Int8Array.from({ length: count * 3 }, (_, i) => round(m.normal[(i % count) * 3 + floor(i / count)] * 127)), shade: Uint8Array.from(m.shade, (v) => round(clamp(v) * 255)), grow: Uint8Array.from(m.grow, (v) => round(v * 255)), kind: Uint8Array.from(m.kind) }
    const all = { index, pos, ...small }
    pieces[name] = { lo, span, count, index: index.length }
    for (const key of STREAMS) { const b = Buffer.from(all[key].buffer), wide = SIZE[key].BYTES_PER_ELEMENT; blobs.push(Buffer.concat(Array.from({ length: wide }, (_, w) => b.filter((_, i) => i % wide === w)))) }
    console.log(name, count, 'points', index.length / 3, 'triangles')
  }
  const headJson = Buffer.from(JSON.stringify(pieces)), size = Buffer.alloc(4)
  size.writeUInt32LE(headJson.length)
  const file = gzipSync(Buffer.concat([size, headJson, ...blobs]), { level: 9 })
  writeFileSync(new URL('../src/sculpt.bin', import.meta.url), file)
  console.log('src/sculpt.bin', Math.round(file.length / 1024), 'KB')
}
