// What the sculptures are made with. Flesh is a list of soft solids that melt into each other; its surface is found on a grid and
// then pulled onto the exact shape. Hair, metal, cloth and fins are sheets woven from formulas, each one a surface of its own.
import { gzipSync } from 'node:zlib'
import { SIZE, STREAMS } from '../src/sculpt.js'

export const { min, max, abs, sin, cos, sqrt, PI, round, floor, atan2, exp } = Math
// Math.hypot guards against overflow and is ten times slower.
export const hypot = (x, y, z = 0) => sqrt(x * x + y * y + z * z)
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t
export const soft = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
let seed = 7
export const reseed = (n) => { seed = n }
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
export const range = (a, b) => a + rand() * (b - a)

// kind: which material the skin belongs to. cut: carves instead of adding. grow: -1, or a function of the point.
export const egg = ([x, y, z], [a, b, c], k = 0.15, kind = 0, more = {}) => {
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
export const rope = (pts, radius, k = 0.15, kind = 0, { strands = 0, deep = 0.12, ...more } = {}) => {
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
export const pair = (make) => [make(1), make(-1)].flat()

// Drops the bubbles closed inside the flesh, which nobody can see.
function shell(m) {
  const up = Int32Array.from({ length: m.shade.length }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < m.index.length; i += 3) for (const k of [1, 2]) up[top(m.index[i + k])] = top(m.index[i])
  const seen = new Set()
  m.shade.forEach((v, i) => { if (v > 0.6) seen.add(top(i)) })
  return only(m, (a) => seen.has(top(a)))
}

// The melted distance to a list of solids.
function value(list, x, y, z) {
  let d = 9
  for (const s of list) {
    // Too far to matter: the melt only reaches k.
    if (hypot(x - s.at[0], y - s.at[1], z - s.at[2]) - s.reach > (s.cut ? s.k - d : d + s.k)) continue
    const v = s.d(x, y, z); d = s.cut ? -melt(-d, v, s.k) : melt(d, v, s.k)
  }
  return d
}
// within: whether anything is wanted this close to a point, so the rest of a fine grid is not worked out.
export function mesh(solids, step, { sway = () => 0, detail = 1, within = () => true } = {}) {
  const lo = [0, 1, 2].map((i) => min(...solids.filter((s) => !s.cut).map((s) => s.at[i] - s.reach)) - step * 3)
  const hi = [0, 1, 2].map((i) => max(...solids.filter((s) => !s.cut).map((s) => s.at[i] + s.reach)) + step * 3)
  const B = 8, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step / B) * B), [nx, ny, nz] = n.map((v) => v + 1)
  const field = new Float32Array(nx * ny * nz).fill(9), nears = new Map()
  const blockOf = (x, y, z) => [x, y, z].map((v, i) => clamp(floor((v - lo[i]) / step / B), 0, n[i] / B - 1)).join()
  const half = (B * step * sqrt(3)) / 2
  for (let bx = 0; bx < n[0] / B; bx++) for (let by = 0; by < n[1] / B; by++) for (let bz = 0; bz < n[2] / B; bz++) {
    const c = [bx, by, bz].map((b, i) => lo[i] + (b + 0.5) * B * step)
    const list = solids.filter((s) => hypot(c[0] - s.at[0], c[1] - s.at[1], c[2] - s.at[2]) < s.reach + half + s.k + 0.25)
    if (!list.some((s) => !s.cut) || !within(c, half)) continue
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
  const ids = new Int32Array(field.length).fill(-1), out = fresh()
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
    // On the border of what is worked out: not wanted either.
    if (!near) continue
    let win = null, best = 1e9
    for (const s of near) { if (s.cut && !s.paints) continue; const d = abs(s.d(...p)) ; if (d < best) { best = d; win = s } }
    ids[(x * ny + y) * nz + z] = out.pos.length / 3
    out.pos.push(...p); out.normal.push(N[0], N[1], N[2]); out.shade.push(1 - shut / full)
    out.kind.push(win.kind); out.more.push(0); out.grow.push(clamp(win.grow ? win.grow(...p) : sway(...p)))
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
export function eyeball(out, [x, y, z], r, N = 18) {
  const first = out.shade.length
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const a = (i / N) * PI, b = (j / N) * 2 * PI, n = [sin(a) * cos(b), cos(a), sin(a) * sin(b)]
    out.pos.push(x + n[0] * r, y + n[1] * r, z + n[2] * r); out.normal.push(...n); out.shade.push(1); out.grow.push(0); out.kind.push(3)
    if (i < N && j < N) { const q = first + i * (N + 1) + j; out.index.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2) }
  }
}

// ——— Points, curves and sheets. What the solids above cannot give: locks of hair, metal and cloth with clean edges.
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const unit = (a) => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
// A smooth line through points, from t = 0 to 1.
export const smooth = (points) => {
  const n = points.length - 1
  return (t) => {
    const f = clamp(t) * n, i = min(n - 1, floor(f)), u = f - i, a = points[max(0, i - 1)], b = points[i], c = points[i + 1], d = points[min(n, i + 2)]
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))
  }
}
export const heading = (path, t) => unit(sub(path(min(1, t + 0.01)), path(max(0, t - 0.01))))

// A smooth line through [x, value] points in order of x.
export const through = (pts) => (x) => {
  let i = 0
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++
  const at = (k) => pts[clamp(k, 0, pts.length - 1)], lean = (k) => (at(k + 1)[1] - at(k - 1)[1]) / (at(k + 1)[0] - at(k - 1)[0])
  const [a, b] = [at(i), at(i + 1)], h = b[0] - a[0], t = clamp((x - a[0]) / h), u = 1 - t
  return a[1] * (1 + 2 * t) * u * u + b[1] * (3 - 2 * t) * t * t + h * (lean(i) * t * u * u - lean(i + 1) * t * t * u)
}
export const fresh = () => ({ pos: [], normal: [], shade: [], grow: [], more: [], kind: [], index: [] })
export const point = (m, i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]
// The triangles that pass the test, with the points they use.
export function only(m, test) {
  const to = new Int32Array(m.shade.length).fill(-1), out = fresh()
  for (let t = 0; t < m.index.length; t += 3) {
    if (!test(m.index[t], m.index[t + 1], m.index[t + 2])) continue
    for (const i of m.index.slice(t, t + 3)) {
      if (to[i] < 0) {
        to[i] = out.shade.length
        for (const key of ['pos', 'normal']) out[key].push(m[key][i * 3], m[key][i * 3 + 1], m[key][i * 3 + 2])
        for (const key of ['shade', 'grow', 'more', 'kind']) out[key].push(m[key][i])
      }
      out.index.push(to[i])
    }
  }
  return out
}
export function join(out, m) {
  const first = out.shade.length
  for (const key of ['pos', 'normal', 'shade', 'grow', 'more', 'kind']) for (const v of m[key]) out[key].push(v)
  for (const i of m.index) out.index.push(first + i)
}
// Leaves out what lies this deep inside something else, where nobody can see it.
export const bare = (m, cover, deep) => { const sunk = m.shade.map((_, i) => cover(...point(m, i)) < -deep); return only(m, (a, b, c) => !(sunk[a] && sunk[b] && sunk[c])) }

// A sheet: f(u, v) gives its points, grow and more say what each one carries.
export function weave(out, U, V, f, kind, { grow = (u) => u, more = (u, v) => v } = {}) {
  const first = out.shade.length, e = 0.004
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = i / U, v = j / V
    let N
    // Where it closes to a point, a step back from it has a direction.
    for (const [a, b] of [[u, v], [u, lerp(v, 0.5, 0.08)], [lerp(u, 0.5, 0.08), v]]) { N = cross(sub(f(a + e, b), f(a - e, b)), sub(f(a, b + e), f(a, b - e))); if (dot(N, N) > 1e-14) break }
    out.pos.push(...f(u, v)); out.normal.push(...unit(N)); out.shade.push(1); out.grow.push(clamp(grow(u, v))); out.more.push(clamp(more(u, v))); out.kind.push(kind)
    if (i < U && j < V) { const q = first + i * (V + 1) + j, w = q + V + 1; out.index.push(q, w, q + 1, q + 1, w, w + 1) }
  }
}
// A fin: from its front edge to its back edge, thick near the front. u goes along it, v around it.
export const fin = (front, back, thick, normal) => (u, v) => {
  const q = v * 2 * PI, c = 0.5 - 0.5 * cos(q), a = front(u), b = back(u)
  return add(mix(a, b, c), normal(u), Math.sign(sin(q)) * thick(u) * sqrt(c) * (1 - c) * 2.6)
}
// A sheet whose front looks away from what is inside it.
export function skin(out, U, V, f, kind, inside, { grow = () => 0, more } = {}) {
  const u = 0.47, v = 0.27, e = 0.01, p = f(u, v), turn = dot(cross(sub(f(u + e, v), p), sub(f(u, v + e), p)), sub(p, inside(u))) < 0, w = (v) => (turn ? 1 - v : v)
  weave(out, U, V, (u, v) => f(u, w(v)), kind, { grow: (u, v) => grow(u, w(v)), more: more && ((u, v) => more(u, w(v))) })
}
// A tube along a path.
export const pipe = (path, radius, flat = 1, look = [0.13, 0.21, 1]) => (u, v) => {
  const T = heading(path, u), B = unit(cross(T, look)), a = v * 2 * PI, r = typeof radius === 'number' ? radius : radius(u, v)
  return add(add(path(u), B, cos(a) * r), cross(B, T), sin(a) * r * flat)
}
// Something round, turned on a lathe: [radius, height] from the bottom up along its axis.
export const turned = (at, axis, profile) => {
  const line = smooth(profile.map(([r, h]) => [r, h, 0])), Y = unit(axis), X = unit(cross(Y, abs(Y[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), Z = cross(X, Y)
  return (u, v) => { const [r, h] = line(v), a = u * 2 * PI; return add(add(add(at, Y, h), X, sin(a) * r), Z, cos(a) * r) }
}
export const bead = (out, at, r, kind, U = 10, V = 6) => weave(out, U, V, turned(at, [0, 1, 0], Array.from({ length: 9 }, (_, i) => [sin((i / 8) * PI) * r, -cos((i / 8) * PI) * r])), kind)
// A leaf of metal along a path: four flat sides that meet in edges.
export function blade(out, path, wide, thick, kind, look = [0, 0, 1], steps = 12) {
  const corner = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  for (let q = 0; q < 4; q++) weave(out, steps, 1, (u, v) => {
    const T = heading(path, u), B = unit(cross(T, look)), a = corner[q], b = corner[(q + 1) % 4]
    return add(add(path(u), B, wide(clamp(u)) * lerp(a[0], b[0], v)), cross(B, T), thick(clamp(u)) * lerp(a[1], b[1], v))
  }, kind)
}

// The distance to a heap of solids, no farther than most, worked out once for each corner of a grid.
export function distanceTo(solids, step, most = 0.3) {
  const full = solids.filter((s) => !s.cut), lo = [0, 1, 2].map((i) => min(...full.map((s) => s.at[i] - s.reach)) - 1), n = [0, 1, 2].map((i) => Math.ceil((max(...full.map((s) => s.at[i] + s.reach)) + 1 - lo[i]) / step) + 8)
  const known = new Float32Array(n[0] * n[1] * n[2]).fill(NaN), lists = new Map(), half = step * 7
  const corner = (i, j, k) => {
    const id = (i * n[1] + j) * n[2] + k
    if (known[id] !== known[id]) {
      const b = [i >> 3, j >> 3, k >> 3], name = b.join()
      if (!lists.has(name)) { const c = b.map((v, a) => lo[a] + (v * 8 + 4) * step); lists.set(name, solids.filter((s) => hypot(c[0] - s.at[0], c[1] - s.at[1], c[2] - s.at[2]) < s.reach + half + s.k + most)) }
      known[id] = min(most, value(lists.get(name), lo[0] + i * step, lo[1] + j * step, lo[2] + k * step))
    }
    return known[id]
  }
  return (x, y, z) => {
    const X = (x - lo[0]) / step, Y = (y - lo[1]) / step, Z = (z - lo[2]) / step, i = floor(X), j = floor(Y), k = floor(Z), a = X - i, b = Y - j, c = Z - k
    if (i < 0 || j < 0 || k < 0 || i > n[0] - 2 || j > n[1] - 2 || k > n[2] - 2) return most
    const line = (p, q) => corner(p, q, k) * (1 - c) + corner(p, q, k + 1) * c
    return (line(i, j) * (1 - b) + line(i, j + 1) * b) * (1 - a) + (line(i + 1, j) * (1 - b) + line(i + 1, j + 1) * b) * a
  }
}
export const uphill = (far, p, e = 0.03) => unit([far(p[0] + e, p[1], p[2]) - far(p[0] - e, p[1], p[2]), far(p[0], p[1] + e, p[2]) - far(p[0], p[1] - e, p[2]), far(p[0], p[1], p[2] + e) - far(p[0], p[1], p[2] - e)])

// How much light reaches each point: from all around (shade), and from one lamp (more), a direction or a function that gives it. Kinds
// that already use more for something else carry both in shade. ahead: the kind of a sheet that is always seen from the front.
const RAYS = Array.from({ length: 20 }, (_, i) => { const r = sqrt((i + 0.5) / 20), a = i * 2.39996; return [r * cos(a), r * sin(a), sqrt(1 - r * r)] })
export function bake(m, far, size, reach, { lamp, whole = [], ahead = -1 }) {
  const open = (p, way, wide) => { let least = 1; for (let s = size * 1.6; s < reach; s *= 1.6) least = min(least, clamp(0.5 + far(p[0] + way[0] * s, p[1] + way[1] * s, p[2] + way[2] * s) / (s * wide))); return least }
  for (let i = 0; i < m.shade.length; i++) {
    const p = point(m, i), kind = m.kind[i] % 16
    let N = [m.normal[i * 3], m.normal[i * 3 + 1], m.normal[i * 3 + 2]]
    // Sheets do not know which side is out: cloth is seen from the front, the rest from where there is room.
    if (kind === ahead ? N[2] < 0 : far(...add(p, N, size)) < far(...add(p, N, -size))) N = N.map((v) => -v)
    const X = unit(cross(N, abs(N[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), Y = cross(N, X), from = add(p, N, size * 0.6)
    let sum = 0
    for (const [x, y, z] of RAYS) sum += open(from, add(add(N.map((v) => v * z), X, x), Y, y), 0.7)
    const around = sum / RAYS.length, lit = open(from, lamp.call ? lamp(p) : lamp, 0.45)
    if (whole.includes(kind)) m.shade[i] = around * lerp(0.6, 1, lit)
    else { m.shade[i] = around; m.more[i] = lit }
  }
}

// The pieces of one file: { name: mesh }. src/sculpt.js reads it. steps: how finely places are kept along the longest side; coarser
// packs smaller, and 8191 is still less than a millimetre on something five units long. Such a piece also makes do with 64 tones of shade.
export function pack(made, steps = 65535) {
  const pieces = {}, blobs = []
  for (const [name, m] of Object.entries(made)) {
    // Points in the order the triangles first ask for them. Each corner says how far behind the newest point it is, mostly very little,
    // and 0 means one more point.
    const to = new Int32Array(m.shade.length).fill(-1), order = [], index = new Int32Array(m.index.length)
    let next = 0
    m.index.forEach((i, k) => { if (to[i] < 0) to[i] = order.push(i) - 1; index[k] = next - to[i]; if (to[i] === next) next++ })
    const count = order.length, tones = steps > 8191 ? 255 : 63
    const lo = [0, 1, 2].map((k) => m.pos.reduce((a, v, i) => (i % 3 === k ? min(a, v) : a), 1e9)), span = max(...[0, 1, 2].map((k) => m.pos.reduce((a, v, i) => (i % 3 === k ? max(a, v) : a), -1e9) - lo[k]))
    // Differences between neighbours squeeze far better than the values themselves.
    const pos = new Uint16Array(count * 3), normal = new Int8Array(count * 3)
    for (let k = 0; k < 3; k++) for (let i = 0, last = 0, was = 0; i < count; i++) {
      const v = round(round(((m.pos[order[i] * 3 + k] - lo[k]) / span) * steps) * (65535 / steps)), n = round(m.normal[order[i] * 3 + k] * 127)
      pos[k * count + i] = v - last; normal[k * count + i] = n - was; last = v; was = n
    }
    const small = { normal, shade: Uint8Array.from(order, (i) => round((round(clamp(m.shade[i]) * tones) * 255) / tones)), grow: Uint8Array.from(order, (i) => round(m.grow[i] * 255)), more: Uint8Array.from(order, (i) => round((m.more[i] ?? 0) * 255)), kind: Uint8Array.from(order, (i) => m.kind[i]) }
    const all = { index, pos, ...small }
    pieces[name] = { lo, span, count, index: index.length }
    for (const key of STREAMS) { const b = Buffer.from(all[key].buffer), wide = SIZE[key].BYTES_PER_ELEMENT; blobs.push(Buffer.concat(Array.from({ length: wide }, (_, w) => b.filter((_, i) => i % wide === w)))) }
    console.log(name, count, 'points', index.length / 3, 'triangles')
  }
  const head = Buffer.from(JSON.stringify(pieces)), size = Buffer.alloc(4)
  size.writeUInt32LE(head.length)
  return gzipSync(Buffer.concat([size, head, ...blobs]), { level: 9 })
}
