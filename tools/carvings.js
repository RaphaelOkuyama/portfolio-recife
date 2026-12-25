// Carved by hands long gone: the ram at the bow of the ship, the gold on its stern, the gable of the temple and its throne. Everything looks
// toward +z.
// Kinds: 0 white paint, 1 horn, 2 ink, 3 gold, 4 pearl, 5 the lamp, 6 iron, 7 eyes, 8 golden scales, 9 marble, 10 marble scales; 11, masonry, is for deep.js. On horn, iron, eyes and scales aGrow says
// how far along (or out from the middle) a point is and aMore how far around; on the rest aMore is how open it is to the lamp.
import { LANTERN, LIST, prow, RAM, RINGS, seat } from '../src/anatomy.js'
import { abs, add, bake, bare, bead, clamp, cos, cross, distanceTo, dot, egg, exp, fin, floor, fresh, heading, hypot, join, lerp, max, mesh, min, mix, only, pair, PI, pipe, reseed, rope, round, sin, skin, smooth, soft, sqrt, sub, through, turned, unit, uphill, weave } from './clay.js'

const WHITE = 0, HORN = 1, INK = 2, GOLD = 3, PEARL = 4, LAMP = 5, IRON = 6, EYE = 7, GILT = 8, STONE = 9, SCALES = 10
const WHOLE = [HORN, IRON, EYE, GILT, SCALES], plain = { grow: () => 0 }

// A solid modelled in a space of its own, where it belongs.
const put = (S) => (s) => ({ ...s, at: S.out(s.at), reach: s.reach * S.k, k: s.k * S.k, d: (x, y, z) => s.d(...S.into([x, y, z])) * S.k })
// A tube whose flat side is carried along its path, so it never flips. first: where that side starts, flat: how thick it is for its width.
const ribbon = (path, wide, flat, first, twist = 0) => {
  const M = 40, across = []
  for (let i = 0; i <= M; i++) { const T = heading(path, i / M), was = i ? across[i - 1] : first; across.push(unit(add(was, T, -dot(was, T)))) }
  return (u, v) => {
    const t = clamp(u), x = t * M, i = min(M - 1, floor(x)), T = heading(path, t), A = unit(mix(across[i], across[i + 1], x - i)), C = cross(A, T), w = twist * t, a = v * 2 * PI, h = wide(t)
    const B = add(A.map((c) => c * cos(w)), C, sin(w)), N = add(C.map((c) => c * cos(w)), A, -sin(w))
    return add(add(path(t), B, cos(a) * h), N, sin(a) * h * flat)
  }
}
// A leaf along a path, its back to up(t): lobes that lean toward the tip, a rib to each of them and a groove down the middle. With one
// lobe it is a plain leaf, pointed at both ends. both: it is also seen from behind.
function leaf(out, path, up, wide, kind, { lobes = 4, cup = 0.3, steps = lobes > 1 ? lobes * 4 : 6, sides = 6, both = false } = {}) {
  const at = (side) => (u, v) => {
    const t = clamp(u), s = side * (1 - 2 * clamp(v)), a = abs(s), T = heading(path, t), B = unit(cross(T, up(t))), N = cross(B, T), x = t * lobes, f = x - min(lobes - 1, floor(x))
    const full = wide * (lobes > 1 ? (0.55 + 0.45 * soft(t, 0, 0.22)) * sqrt(max(0, 1 - t ** 2.2)) : sin(PI * t ** 0.8) ** 0.8)
    const w = full * (lobes > 1 ? 0.42 + 0.58 * (f < 0.7 ? sin((f / 0.7) * PI / 2) : cos(((f - 0.7) / 0.3) * PI / 2)) : 1)
    const high = w * cup * (1 - a * a) - full * 0.2 * exp(-((s / 0.16) ** 2)) + (lobes > 1 ? full * 0.14 * cos(2 * PI * (f - 0.6)) * a : 0)
    return add(add(add(path(t), B, s * w), T, a * w * (lobes > 1 ? 0.7 : 0.1)), N, high)
  }
  for (const side of both ? [1, -1] : [1]) weave(out, steps, sides, at(side), kind, plain)
}
// A scallop in a seat of its own: the hinge at 0, one unit tall, bulging toward +z. closed: it has a back, as thin as a real one. half: only the side of +x.
function scallop(out, { out: put }, kind, { ribs = 9, wide = 1.32, deep = 0.3, closed = false, half = false, U = ribs * 4, V = 8 } = {}) {
  const at = (side) => (u, t) => {
    const a = lerp(half ? 0 : -wide, wide, side > 0 ? clamp(u) : 1 - clamp(u)), k = clamp(t), rib = cos((a / wide) * PI * ribs), r = max(0.08, cos(a * 0.96)) ** 0.5 * (0.06 + 0.94 * k) * (1 + 0.035 * rib * k)
    const z = deep * (4 * (0.1 + 0.82 * k) * (0.9 - 0.82 * k)) ** 0.7 * (1 - 0.35 * (a / wide) ** 2) + 0.03 * rib * soft(k, 0.05, 0.5) + 0.12 * soft(k, 0.86, 1)
    return put([sin(a) * r, cos(a) * r, side > 0 ? z : z - 0.09 * (1 - k ** 8)])
  }
  weave(out, U, V, at(1), kind, plain)
  if (closed) weave(out, U, V, at(-1), kind, plain)
}
// A round band around a point, and a wire along a path.
const band = (out, at, axis, r, w, kind, U = 20) => weave(out, U, 5, turned(at, axis, [[r - w, 0], [r, -w], [r + w, 0], [r, w], [r - w, 0]]), kind, plain)
const wire = (out, path, r, kind, U, V = 5, look = [0, 0, 1]) => weave(out, U, V, pipe(path, r, 1, look), kind, plain)
// A line that rolls up around a centre in the plane that looks at us, from angle a over so many radians.
const volute = ([x, y, z], r, a, over, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, R = r * (1 - 0.86 * t); return [x + cos(a + over * t) * R, y + sin(a + over * t) * R, z + 0.08 * t] })
// A piece set down in a seat, and the same piece as a mirror at that depth shows it.
const moved = (m, { at, k, out }) => { for (let i = 0; i < m.pos.length; i += 3) { const p = out(m.pos.slice(i, i + 3)), N = sub(out(m.normal.slice(i, i + 3)), at); for (let a = 0; a < 3; a++) { m.pos[i + a] = p[a]; m.normal[i + a] = N[a] / k } } return m }
const mirrored = (m, z) => ({ ...m, pos: m.pos.map((v, i) => (i % 3 === 2 ? 2 * z - v : v)), normal: m.normal.map((v, i) => (i % 3 === 2 ? -v : v)), index: m.index.map((_, i) => m.index[i - (i % 3) + [0, 2, 1][i % 3]]) })
// Moves a point out of a heap of solids, or down onto it, until it stands this high over their surface.
const onto = (far, p, lift) => { for (let i = 0; i < 4; i++) p = add(p, uphill(far, p), lift - far(...p)); return p }

// ——— The bow of the Going Merry, the first ship of the pirates in One Piece, by Eiichiro Oda: a homage. x across, y up, z from where the
// bow broke to the stem. A white ram on a long neck that parts into two arms around a cannon; white boards run back from there.
// The planks of the bow by how far around it a point is, 0 at the stem and 1 where it broke on the side of +x, and by its height.
const hull = (t, y) => { const a = abs(t) * PI / 2, z = 8 * cos(a); return [Math.sign(t) * prow(y, z), y, z * (1 + clamp((y + 1) / 7) / 16)] }
const off = (t, y) => unit(cross(sub(hull(t + 0.01, y), hull(t - 0.01, y)), sub(hull(t, y + 0.05), hull(t, y - 0.05))))
const planks = { k: 0.01, kind: WHITE, at: [0, 2.5, 4], reach: 8, d(x, y, z) { const Z = max(0, z) / (1 + clamp((y + 1) / 7) / 16); return max(Z > 7.97 ? hypot(x, Z - 7.97) : (abs(x) - prow(y, Z)) * 0.62, y - 6) } }
// A board nailed to it along a line of [how far around, height]. Only what shows; grow is 1 on its edges, where paint goes first.
function board(out, line, wide, thick, U) {
  const on = (u) => hull(...line(clamp(u))), full = (x) => Math.sign(x) * sqrt(abs(x)), turn = (v) => lerp(-0.3, PI + 0.3, v)
  weave(out, U, 8, (u, v) => {
    const N = off(...line(clamp(u))), B = unit(cross(heading(on, clamp(u)), N))
    return add(add(on(u), B, full(cos(turn(v))) * wide(clamp(u))), N, thick * (0.3 + full(sin(turn(v)))))
  }, WHITE, { grow: (u, v) => abs(cos(turn(v))) })
}
// Which way is down for something that hangs on a bow that lies like this.
const DOWN = [-cos(LIST[0]) * sin(LIST[2]), -cos(LIST[0]) * cos(LIST[2]), sin(LIST[0])], UP = DOWN.map((v) => -v)

export function ram() {
  reseed(21)
  const out = fresh(), R = RAM
  // The head, one unit from its middle to its top: round and heavy in front, a hint of a nose, cheeks over the ends of the smile.
  const skull = [
    egg([0, 0.02, -0.06], [0.97, 0.94, 1.14], 0.1, WHITE), egg([0, -0.2, 0.42], [0.85, 0.7, 0.8], 0.4, WHITE), egg([0, 0.1, 1.1], [0.2, 0.12, 0.1], 0.22, WHITE),
    ...pair((s) => egg([s * 0.58, -0.12, 0.84], [0.16, 0.14, 0.13], 0.2, WHITE)),
  ]
  const face = distanceTo(skull, 0.03, 0.5), ahead = (x, y, lift = 0) => { let z = 1.7; for (let i = 0; i < 60; i++) z -= face(x, y, z) - lift; return [x, y, z] }
  const path = smooth([[0, 5.15, 7.85], [0, 6.1, 8.02], [0, 7.0, 8.25], [0, 7.75, 8.8], [0, 8.3, 9.55]]), stout = (t) => 0.45 + 0.28 * (1 - t) ** 3
  const neck = rope(Array.from({ length: 16 }, (_, i) => path(i / 15)), stout, 0.16, WHITE)
  // The arms: down beside the cannon and up again along the planks.
  const arm = (s) => smooth([[0.07, 6.0], [0.15, 5.6], [0.215, 4.95], [0.245, 4.2], [0.26, 3.45], [0.31, 2.8], [0.4, 2.5], [0.5, 2.75], [0.585, 3.45], [0.65, 4.4], [0.7, 5.4]].map(([t, y]) => [s * t, y]).map(([t, y]) => [t, y, 0]))
  const arms = pair((s) => rope(Array.from({ length: 8 }, (_, i) => { const [t, y] = arm(s)(i * 0.06); return add(hull(t, y), off(t, y), 0.06 - 0.008 * i) }), (t) => 0.38 - 0.28 * t, 0.3, WHITE))
  const flesh = [...skull.map(put(R)), neck, ...arms, egg([0, 5.5, 7.95], [0.55, 0.42, 0.44], 0.35, WHITE)], body = distanceTo(flesh, 0.05, 0.6)
  join(out, bare(mesh(flesh, 0.1), distanceTo([planks], 0.04), 0.16))
  for (const s of [1, -1]) board(out, arm(s), (u) => 0.3 + 0.05 * (1 - u), 0.13, 44)

  // Eyes like plates, a nose like a Y, a smile from cheek to cheek.
  const ink = (points, r) => wire(out, (t) => R.out(smooth(points.map(([x, y]) => ahead(x, y, -0.004)))(t)), (u) => r * R.k * (0.4 + 0.33 * sin(PI * clamp(u))), INK, points.length * 3, 5)
  for (const s of [1, -1]) {
    const E = ahead(s * 0.6, 0.35), N = uphill(face, E), A = unit(cross([0, 1, 0], N)), C = cross(N, A)
    skin(out, 28, 7, (u, v) => { const a = u * 2 * PI, r = clamp(v); return R.out(onto(face, add(add(E, A, cos(a) * r * 0.225), C, sin(a) * r * 0.29), 0.008 + 0.045 * (1 - r * r))) }, EYE, () => R.at, { grow: (u, v) => clamp(v), more: (u) => clamp(u) })
    ink([[0, 0.06], [s * 0.07, 0.115], [s * 0.15, 0.2]], 0.03)
    ink([[s * 0.6, 0.0], [s * 0.675, -0.06], [s * 0.69, -0.16]], 0.026)
  }
  ink([[0, 0.07], [0, -0.1], [0, -0.3]], 0.03)
  ink(Array.from({ length: 15 }, (_, i) => { const x = (i / 7 - 1) * 0.66; return [x, -0.32 + 0.25 * (abs(x) / 0.66) ** 2.4] }), 0.036)
  // Horns: up from the back of the head, over and around, each turn farther out than the last.
  const horn = (s) => (t) => { const a = lerp(-0.95, 8, t), r = lerp(0.6, 0.08, t ** 0.85); return R.out([s * lerp(0.42, 1.06, soft(t, 0, 1)), 0.9 + sin(a) * r, -0.92 + cos(a) * r]) }, girth = (t) => (0.29 * (1 - clamp(t)) ** 0.55 + 0.035) * R.k
  for (const s of [1, -1]) weave(out, RINGS * 8, 13, pipe(horn(s), (u) => girth(u) * (0.9 + 0.12 * sqrt(abs(sin(clamp(u) * RINGS * PI)))), 1, [1, 0, 0]), HORN)

  // She was mended after she ran into a whale: a plate of iron around the neck. The lantern hangs from its hook.
  const around = pipe((u) => path(lerp(0.36, 0.55, clamp(u))), 0.5, 1, [1, 0, 0])
  weave(out, 7, 28, (u, v) => onto(body, around(u, v), 0.045 - 0.03 * abs(clamp(u) * 2 - 1) ** 8), IRON)
  const hook = add(LANTERN, UP, 0.98)
  wire(out, smooth([[0, hook[1] + 0.02, 8.6], [0, hook[1] + 0.06, 9.1], [0, hook[1], hook[2] + 0.06], [0, hook[1] - 0.09, hook[2] + 0.02]]), 0.035, IRON, 12, 6)
  for (const [h, look] of [[0.88, [1, 0, 0.2]], [0.72, [0, 0.2, 1]], [0.56, [1, 0, -0.1]]]) band(out, add(LANTERN, UP, h), look, 0.075, 0.018, IRON, 10)
  const on = (h) => add(LANTERN, UP, h), A = unit(cross(UP, [0, 0, 1])), C = cross(A, UP)
  weave(out, 18, 6, turned(LANTERN, UP, [[0.001, -0.31], [0.05, -0.3], [0.11, -0.265], [0.17, -0.24], [0.175, -0.21], [0.13, -0.195]]), GOLD, plain); weave(out, 16, 6, turned(LANTERN, UP, [[0.115, -0.2], [0.14, -0.12], [0.148, 0], [0.135, 0.1], [0.11, 0.16]]), LAMP, plain)
  weave(out, 18, 9, turned(LANTERN, UP, [[0.12, 0.14], [0.185, 0.14], [0.19, 0.165], [0.15, 0.2], [0.075, 0.25], [0.05, 0.29], [0.065, 0.32], [0.04, 0.35], [0.001, 0.36]]), GOLD, plain)
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; wire(out, smooth([[-0.21, 0.142], [-0.1, 0.158], [0.02, 0.16], [0.15, 0.135]].map(([h, r]) => add(add(on(h), A, sin(a) * r), C, cos(a) * r))), 0.011, GOLD, 5, 4) }
  band(out, on(0.41), unit([0.4, 0.1, 1]), 0.06, 0.012, GOLD, 16)

  // Along the top of the planks a white board that rolls up at its end, over it a rail on small posts, under the cannon a sill and the stem.
  for (const s of [1, -1]) {
    const far = (z) => Math.acos(clamp(z / 8)) / (PI / 2), roll = volute([2.6, 4.62, 0], 0.98, PI / 2, 7.9, 15).map(([z, y]) => [far(z), y])
    const line = smooth([[0.1, 5.66], [0.15, 5.66], [0.2, 5.66], [0.3, 5.66], [0.4, 5.66], [0.5, 5.66], [0.6, 5.65], ...roll].map(([t, y]) => [s * t, y, 0]))
    board(out, line, through([[0, 0.34], [0.42, 0.34], [0.6, 0.27], [0.8, 0.2], [1, 0.12]]), 0.15, 76)
    bead(out, add(hull(s * far(2.6), 4.62), off(s * far(2.6), 4.62), 0.12), 0.2, WHITE, 12, 7)
    const edge = (t) => add(hull(s * t, 6), off(s * t, 6), -0.12), high = (t) => add(edge(t), [0, 1, 0], 0.98), end = high(0.79), T = unit(sub(high(0.8), high(0.78)))
    // One stretch of it is gone on one side.
    for (const [a, b] of s > 0 ? [[0.08, 0.4], [0.56, 0.79]] : [[0.08, 0.79]]) {
      const curl = b > 0.7 ? Array.from({ length: 9 }, (_, i) => { const g = i / 8, r = 0.34 * (1 - 0.72 * g); return add(add(add(end, [0, 1, 0], 0.34), T, sin(g * 6.6) * r), [0, 1, 0], -cos(g * 6.6) * r) }).slice(1) : [], n = round((b - a) * 24)
      weave(out, n * 2 + curl.length * 3, 7, pipe(smooth([...Array.from({ length: n + 1 }, (_, i) => high(lerp(a, b, i / n))), ...curl]), 0.15, 0.55, [0, 1, 0]), WHITE, plain)
    }
    for (let i = 0, d = 0, was = edge(0.11); i <= 340; i++) {
      const t = lerp(0.11, 0.78, i / 340), p = edge(t), step = sub(p, was); d += sqrt(dot(step, step)); was = p
      if (d < 0.66 && i) continue
      d = 0
      if (s > 0 && t > 0.4 && t < 0.56) continue
      weave(out, 7, 6, turned(p, [0, 1, 0], [[0.1, 0], [0.1, 0.1], [0.055, 0.2], [0.09, 0.45], [0.055, 0.7], [0.1, 0.84], [0.1, 0.95]]), WHITE, plain)
    }
  }
  board(out, (u) => [lerp(-0.27, 0.27, u), 2.98, 0], () => 0.17, 0.12, 20)
  weave(out, 16, 8, pipe(smooth([[0, 2.9, 8.36], [0, 1.6, 8.05], [0, 0.2, 7.4], [0, -1.05, 6.6]]), 0.27, 0.6, [1, 0, 0]), WHITE, plain)
  // Nothing to see down the barrel.
  weave(out, 20, 4, turned([0, 4.15, 9.88], [0, 0, 1], [[0.26, 0.24], [0.25, 0.1], [0.24, 0.01], [0.12, 0], [0.001, 0]]), INK, plain)
  const cannon = rope([[0, 4.15, 7], [0, 4.15, 9.7]], 0.4, 0.02), rolled = pair((s) => rope(Array.from({ length: 20 }, (_, i) => horn(s)(i / 19)), girth, 0.03))
  bake(out, distanceTo([...flesh, ...rolled, planks, cannon], 0.06, 0.8), 0.07, 2.4, { lamp: (p) => unit(sub(LANTERN, p)), whole: WHOLE })
  return out
}

// A dolphin as people drew them who had never seen one: a bulging brow, a beak that curls, a tail like a leaf. It swims toward -x, its tail
// in the air. round: it is seen from both sides.
function swimmer(round = false) {
  const out = fresh(), side = fresh(), ahead = () => [0, 0, 1], MID = 0.25, other = ([x, y, z]) => [x, y, 2 * MID - z]
  const back = smooth([[2.42, 3.3, 0.2], [2.85, 3.06, 0.24], [3.4, 2.98, 0.26], [3.95, 3.2, 0.24], [4.25, 3.72, 0.2], [4.14, 4.28, 0.16], [3.8, 4.62, 0.14]]), girth = through([[0, 0.3], [0.15, 0.35], [0.35, 0.31], [0.55, 0.23], [0.75, 0.14], [0.9, 0.085], [1, 0.07]])
  weave(out, 36, 14, ribbon(back, girth, 0.95, [0, 1, 0]), GILT)
  const ridge = [[2.62, 3.5, 0.42], [2.44, 3.6, 0.48], [2.26, 3.52, 0.5], [2.24, 3.42, 0.5]], eye = [2.4, 3.42, 0.52]
  const brow = [
    egg([2.42, 3.42, 0.24], [0.32, 0.3, 0.3], 0.12, GOLD), egg([2.5, 3.2, 0.3], [0.32, 0.25, 0.27], 0.1, GOLD), rope([[2.22, 3.36, 0.32], [1.98, 3.3, 0.36], [1.8, 3.36, 0.36], [1.74, 3.46, 0.36]], (t) => 0.13 - 0.07 * t, 0.08, GOLD), rope([[2.3, 3.12, 0.3], [2.08, 3.06, 0.34], [1.93, 2.98, 0.34], [1.85, 2.88, 0.32]], (t) => 0.1 - 0.05 * t, 0.06, GOLD),
    egg([1.98, 3.18, 0.4], [0.3, 0.045, 0.3], 0.03, GOLD, { cut: true }), ...(round ? [ridge, ridge.map(other)] : [ridge]).map((line) => rope(line, (t) => 0.06 - 0.02 * t, 0.03, GOLD)), ...(round ? [eye, other(eye)] : [eye]).map((at) => egg(at, [0.1, 0.095, 0.1], 0.04, GOLD, { cut: true })),
  ]
  join(out, mesh(brow, 0.042, { detail: 0.5 }))
  bead(side, [2.4, 3.42, 0.47], 0.075, PEARL, 12, 8)
  // A ruff of leaves behind the head, a crest along the back, one long fin.
  for (let i = 0; i < 5; i++) { const a = lerp(1.35, -1.75, i / 4), c = [2.66, 3.26, 0.36], to = (r, z) => add(c, [cos(a) * r * 0.75 + 0.06, sin(a) * r, z]); leaf(side, smooth([to(0.05, 0), to(0.26, 0.17), to(0.44, 0.13), to(0.58, 0.02)]), ahead, 0.13, GOLD, { lobes: 3 }) }
  const spine = (t, high) => { const T = heading(back, t), r = girth(t); return add(back(t), unit([T[1], -T[0], 0]), r * 0.85 + high) }
  const low = (u) => spine(lerp(0.24, 0.86, u), 0), top = (u) => spine(min(1, lerp(0.24, 0.86, u) + 0.05), 0.05 + 0.24 * sin(PI * clamp(u) ** 0.7) * (0.7 + 0.3 * abs(sin(clamp(u) * PI * 7))))
  skin(out, 36, 6, fin(low, top, () => 0.035, ahead), GOLD, (u) => mix(low(u), top(u), 0.4))
  leaf(side, smooth([[2.95, 3.2, 0.5], [3.12, 2.95, 0.6], [3.4, 2.74, 0.52], [3.7, 2.76, 0.42]]), ahead, 0.19, GOLD, { lobes: 4 })
  for (const [x, y, w] of [[-0.72, 0.06, 0.2], [-0.4, 0.34, 0.22], [0.12, 0.4, 0.17]]) leaf(side, smooth([[3.84, 4.54, 0.16], [3.84 + x * 0.45, 4.54 + y * 0.85, 0.26], [3.84 + x, 4.54 + y, 0.14]]), ahead, w, GOLD, { lobes: 4 })
  if (round) join(out, mirrored(side, MID))
  join(out, side)
  return { m: out, solids: [...brow, rope(Array.from({ length: 16 }, (_, i) => back(i / 15)), girth, 0.03, GILT)] }
}

// ——— The stern, the half on the side of +x; the other one mirrors it. z = 0 is the planks, y the height in the space of the ship.
export function stern() {
  reseed(33)
  const out = fresh(), ahead = () => [0, 0, 1], solids = []
  // Laurel around the great window, two leaves at a time, open where the round windows are.
  const ring = (a, r, z) => [sin(a) * r, 5.4 - cos(a) * r, z]
  for (let i = 0; i < 16; i++) {
    const a = 0.1 + i * 0.187
    if (abs(a + 0.1 - 1.75) < 0.47) continue
    for (const k of [-1, 1]) leaf(out, smooth([ring(a, 2.74, 0.08), ring(a + 0.12, 2.74 + k * 0.1, 0.16), ring(a + 0.3, 2.74 + k * 0.22, 0.13)]), ahead, 0.15, GOLD, { lobes: 1, cup: 0.45 })
    bead(out, ring(a + 0.24, 2.74, 0.17), 0.055, i % 2 ? GOLD : PEARL, 8, 5)
  }
  const { m: dolphin, solids: body } = swimmer()
  join(out, dolphin)
  // A wave under its chin.
  weave(out, 28, 6, pipe(smooth([[2.9, 2.74, 0.1], [2.4, 2.76, 0.12], ...volute([1.75, 2.92, 0.12], 0.24, -1.2, -7.5)]), (t) => 0.065 * (1 - 0.6 * clamp(t)), 1, [0, 0, 1]), GOLD, plain)

  // The crest: a shell with a pearl, and scrolls that run from it to the lanterns. Seen from the deck too.
  scallop(out, seat([0, 9.86, 0.16], 1.42, -0.06), GOLD, { ribs: 11, wide: 1.3, deep: 0.26, closed: true, half: true, U: 24, V: 11 })
  bead(out, [0, 10.12, 0.5], 0.2, PEARL, 18, 12)
  const scroll = (points, thick) => { const path = smooth(points); weave(out, 46, 7, pipe(path, (t) => thick * (1 - 0.55 * clamp(t)), 1, [0, 0, 1]), GOLD, plain); solids.push(rope(Array.from({ length: 24 }, (_, i) => path(i / 23)), thick * 0.7, 0.02, GOLD)) }
  scroll([[0.3, 9.74, 0.16], [1, 9.72, 0.16], ...volute([1.72, 10.24, 0.16], 0.52, -1.75, 8.6, 20)], 0.1)
  scroll([[1.5, 9.76, 0.14], [2.2, 9.86, 0.14], [2.62, 10.24, 0.14], ...volute([3.06, 10.08, 0.14], 0.4, 1.9, -8.2, 20)], 0.085)
  scroll([[2.9, 9.7, 0.12], [3.5, 9.74, 0.12], ...volute([3.98, 9.98, 0.12], 0.24, -1.7, 7, 14)], 0.06)
  bead(out, [1.72, 10.24, 0.22], 0.12, GOLD, 10, 7); bead(out, [3.06, 10.08, 0.2], 0.095, GOLD, 10, 7)
  for (const [points, w] of [[[[1.05, 9.78], [0.98, 10.3], [1.2, 10.9]], 0.2], [[[1.6, 10.72], [2, 10.98], [2.5, 10.9]], 0.19], [[[2.3, 9.92], [2.34, 10.4], [2.6, 10.78]], 0.17], [[[3.35, 10.32], [3.62, 10.5], [4, 10.42]], 0.15]]) leaf(out, smooth(points.map(([x, y]) => [x, y, 0.2])), ahead, w, GOLD, { lobes: 4, both: true })
  const wall = { k: 0.01, kind: GOLD, at: [2.4, 6, -5], reach: 9, d: (x, y, z) => (y < 9.5 ? z : hypot(y - 9.5, max(z, 0))) }
  bake(out, distanceTo([...body, ...solids, egg([0, 10.4, 0.2], [0.8, 0.6, 0.2], 0.05, GOLD), wall], 0.05, 0.6), 0.05, 1.6, { lamp: [0, 0.94, 0.34], whole: WHOLE })
  return out
}

// ——— The gable of the temple, the half on the side of +x; the other one mirrors it. x from its middle, y from its floor, z out of its wall.
// A horse with the tail of a fish rears up at the trident that stands there.
export function pediment() {
  reseed(41)
  const out = fresh(), HEAD = seat([1.02, 1.33, 0.27], 1.05, 0, 0.35, 0.1)
  const nape = smooth([[1.03, 1.32, 0.24], [1.27, 1.25, 0.22], [1.47, 1.0, 0.22], [1.6, 0.72, 0.22], [1.78, 0.52, 0.2]]), thick = (t) => 0.13 + 0.17 * soft(t, 0, 0.8)
  const head = [
    egg([0, 0, 0], [0.17, 0.155, 0.125], 0.06, STONE), rope([[-0.05, -0.03, 0], [-0.2, -0.1, 0], [-0.36, -0.19, 0]], (t) => 0.125 - 0.045 * t, 0.06, STONE), egg([-0.38, -0.2, 0], [0.085, 0.075, 0.075], 0.04, STONE), egg([-0.02, -0.12, 0], [0.13, 0.09, 0.085], 0.05, STONE),
    ...pair((s) => rope([[0.04, 0.12, s * 0.05], [0.05, 0.23, s * 0.07], [0.01, 0.31, s * 0.06]], (t) => 0.05 * (1 - t) + 0.008, 0.03, STONE)), rope([[-0.17, 0.05, 0.1], [-0.1, 0.09, 0.115], [-0.02, 0.07, 0.12]], 0.018, 0.02, STONE),
    egg([-0.1, 0.035, 0.125], [0.05, 0.035, 0.03], 0.015, STONE, { cut: true }), egg([-0.42, -0.17, 0.06], [0.024, 0.018, 0.03], 0.01, STONE, { cut: true }), rope([[-0.47, -0.235, 0.07], [-0.36, -0.215, 0.085], [-0.26, -0.18, 0.09]], 0.012, 0.01, STONE, { cut: true }),
  ].map(put(HEAD))
  const leg = (points) => rope(Array.from({ length: 13 }, (_, i) => smooth(points)(i / 12)), through([[0, 0.13], [0.3, 0.095], [0.5, 0.075], [0.75, 0.05], [0.92, 0.045], [1, 0.065]]), 0.06, STONE)
  const flesh = [
    ...head, rope(Array.from({ length: 12 }, (_, i) => nape(i / 11)), thick, 0.07, STONE), egg([1.6, 0.68, 0.22], [0.27, 0.31, 0.24], 0.12, STONE), rope([[1.7, 0.56, 0.2], [2.05, 0.43, 0.2], [2.35, 0.42, 0.2]], (t) => 0.27 - 0.06 * t, 0.1, STONE),
    leg([[1.52, 0.76, 0.32], [1.24, 0.9, 0.38], [1.0, 0.86, 0.38], [0.88, 0.62, 0.37], [0.76, 0.46, 0.36]]), leg([[1.52, 0.56, 0.22], [1.26, 0.52, 0.22], [1.02, 0.54, 0.24], [0.9, 0.32, 0.24], [0.76, 0.17, 0.23]]),
  ]
  // The mane, lock by lock, and what a horse of the sea has over its hooves.
  for (let i = 0; i < 8; i++) {
    const t = i / 8.5, p = nape(t), T = heading(nape, t), N = unit([-T[1], T[0], 0]), r = thick(t), l = 0.3 - 0.012 * i, at = (k, down) => add(add(add(p, N, r * 0.7 + l * k), T, l * down), [0, 0, 1], 0.03 + 0.05 * sin(i * 2.4))
    flesh.push(rope([at(0, 0), at(0.42, 0.12), at(0.7, 0.5), at(0.72, 0.95), at(0.95, 1.2)], (t) => 0.07 * (1 - t) ** 0.7 + 0.01, 0.025, STONE, { strands: 4, deep: 0.2 }))
  }
  for (const [x, y, z] of [[0.9, 0.64, 0.4], [0.91, 0.33, 0.27]]) for (const a of [0.3, -0.25, -0.8]) flesh.push(rope([[x, y, z], [x + cos(a) * 0.12, y + sin(a) * 0.12, z + 0.02], [x + cos(a) * 0.2, y + 0.03 + sin(a) * 0.2, z]], (t) => 0.035 * (1 - t) + 0.006, 0.02, STONE))
  const wall = { k: 0.01, kind: STONE, at: [2.4, 0.5, -3], reach: 6, d: (x, y, z) => z }
  join(out, bare(mesh(flesh, 0.036, { detail: 0.4 }), distanceTo([wall], 0.1), 0.05))
  bead(out, HEAD.out([-0.1, 0.035, 0.105]), 0.034, STONE, 8, 5)

  // The tail: over, around once and out to the corner, a crest along the outside of it all.
  const tail = smooth([[2.15, 0.43, 0.2], [2.5, 0.47, 0.18], [2.88, 0.57, 0.14], [3.17, 0.36, 0.13], [2.93, 0.15, 0.17], [2.68, 0.35, 0.28], [2.92, 0.56, 0.36], [3.32, 0.4, 0.34], [3.7, 0.17, 0.24], [4.1, 0.13, 0.18], [4.42, 0.17, 0.16]])
  const girth = through([[0, 0.23], [0.12, 0.2], [0.3, 0.155], [0.5, 0.135], [0.7, 0.115], [0.85, 0.08], [1, 0.04]])
  weave(out, 78, 12, ribbon(tail, girth, 0.95, [0, 0, 1]), SCALES)
  const crest = (t, high) => { const T = heading(tail, t); return add(tail(t), unit([-T[1], T[0], 0]), girth(t) * 0.85 + high) }
  const low = (u) => crest(lerp(0.06, 0.9, u), 0), top = (u) => crest(min(1, lerp(0.06, 0.9, u) + 0.012), 0.03 + 0.11 * sin(PI * clamp(u) ** 0.8) * (0.6 + 0.4 * abs(sin(clamp(u) * PI * 13))))
  skin(out, 78, 6, fin(low, top, () => 0.02, () => [0, 0, 1]), STONE, (u) => mix(low(u), top(u), 0.4))
  for (const [x, y, w] of [[0.5, -0.05, 0.1], [0.1, 0.24, 0.09]]) leaf(out, smooth([[4.38, 0.16, 0.18], [4.38 + x * 0.5, 0.17 + y * 0.8, 0.24], [4.38 + x, 0.16 + y, 0.16]]), () => [0, 0, 1], w, STONE, { lobes: 4 })

  // Between the grooved blocks under it: a shell, a star, a shell. One more shell stands on its peak.
  for (const x of [0.825, 4.14]) scallop(out, seat([x, -0.93, 0.15], 0.6, -0.04), STONE, { ribs: 7, wide: 1.25, deep: 0.3, U: 21, V: 6 })
  const star = [egg([2.475, -0.63, 0.17], [0.11, 0.11, 0.08], 0.06, STONE), ...Array.from({ length: 5 }, (_, i) => { const a = 0.35 + i * 0.4 * PI, to = (r, z) => [2.475 + sin(a) * r, -0.63 + cos(a) * r, z]; return rope([to(0.04, 0.17), to(0.19, 0.19), to(0.33, 0.16)], (t) => 0.085 - 0.055 * t, 0.05, STONE) })]
  join(out, bare(mesh(star, 0.036), distanceTo([{ ...wall, d: (x, y, z) => z - 0.15 }], 0.05), 0.03))
  scallop(out, seat([0, 2.4, 0.1], 0.95, -0.05), STONE, { ribs: 9, wide: 1.3, deep: 0.26, closed: true, half: true, U: 20, V: 8 })
  const round1 = [rope(Array.from({ length: 40 }, (_, i) => tail(i / 39)), girth, 0.02), { ...wall, d: (x, y, z) => max(abs(y + 0.125) - 0.125, z - 0.6) }, { ...wall, d: (x, y, z) => max((2.2 * (1 - x / 5.6) - y) * 0.93, z - 0.7) }, { ...wall, d: (x, y, z) => (y < 0 ? z - 0.15 : z) }]
  bake(out, distanceTo([...flesh, ...star, ...round1], 0.04, 0.6), 0.04, 1.4, { lamp: [0, 0.6, 0.8], whole: WHOLE })
  return out
}

// ——— The throne of the temple, the half on the side of +x. y from the step it stands on, z = 0 in the middle of its seat, whose blocks are
// built in deep.js. A shell to lean on, a dolphin under each hand and a pearl over it all.
export function throne() {
  reseed(52)
  const out = fresh(), BACK = seat([0, 0.68, -1.06], 2.42, -0.13), ribs = 11, wide = 1.35
  scallop(out, BACK, STONE, { ribs, wide, deep: 0.24, closed: true, half: true, U: 44, V: 14 })
  // Gold where the shell ends, and beads that grow toward its middle.
  const rim = (u, k) => { const a = clamp(u) * wide, r = cos(a * 0.96) ** 0.5 * (0.06 + 0.94 * k) * (1 + 0.035 * cos((a / wide) * PI * ribs) * k); return BACK.out([sin(a) * r, cos(a) * r, 0.06 + 0.16 * k]) }
  weave(out, 66, 6, pipe((u) => rim(lerp(-0.02, 0.97, u), 1), 0.042, 1, [0, 0, 1]), GOLD, plain)
  for (let i = 0; i <= 5; i++) bead(out, add(rim((i * 2) / ribs, 0.8), [0, 0, 1], 0.12), 0.05 - 0.004 * i, PEARL, 8, 5)
  // The pearl in a cup of leaves.
  const TOP = rim(0, 1)
  bead(out, add(TOP, [0, 1, 0], 0.27), 0.22, PEARL, 22, 14)
  weave(out, 20, 6, turned(add(TOP, [0, 1, 0], -0.06), [0, 1, 0], [[0.05, -0.05], [0.12, 0], [0.09, 0.05], [0.15, 0.1], [0.2, 0.17], [0.17, 0.18]]), GOLD, plain)
  for (const [a, l] of [[0, 0.3], [1.05, 0.28], [2.1, 0.28]]) { const w = [sin(a), 0, cos(a)]; leaf(out, smooth([add(TOP, w, 0.1), add(add(TOP, w, 0.24), [0, 1, 0], 0.1), add(add(TOP, w, 0.27), [0, 1, 0], l)]), () => w, 0.1, GOLD, { lobes: 1, both: true }) }
  const ARM = seat([0.92, -0.9, 2.12], 0.62, 0, PI / 2), { m, solids } = swimmer(true)
  join(out, moved(m, ARM))
  // Waves that run along the front of the seat.
  const line = []
  for (const x of [0.16, 0.5, 0.84]) { const curl = smooth([[x - 0.17, 0.4, 0.735], [x - 0.08, 0.41, 0.74], ...volute([x + 0.02, 0.55, 0.74], 0.14, -1.4, 6.6, 12)]); weave(out, 30, 5, pipe(curl, (t) => 0.026 * (1 - 0.5 * clamp(t)), 1, [0, 0, 1]), GOLD, plain); line.push(rope(Array.from({ length: 14 }, (_, i) => curl(i / 13)), 0.02, 0.01)) }
  weave(out, 4, 6, pipe((u) => [lerp(-0.01, 0.9, u), 0.33, 0.735], 0.022, 1, [0, 0, 1]), GOLD, plain)
  const box = (a, b, c, w, h, d) => ({ k: 0.02, kind: STONE, at: [a, b, c], reach: hypot(w, h, d), d: (x, y, z) => max(abs(x - a) - w, abs(y - b) - h, abs(z - c) - d) })
  const shell = { k: 0.03, kind: STONE, at: BACK.out([0, 0.5, 0]), reach: 1.7, d(x, y, z) { const p = BACK.into([x, y, z]); return max(hypot(p[0], p[1] - 0.5) - 0.56, abs(p[2] - 0.05) - 0.06) * BACK.k } }
  bake(out, distanceTo([...solids.map(put(ARM)), ...line, shell, egg(add(TOP, [0, 1, 0], 0.27), [0.22, 0.22, 0.22], 0.01), box(0, 0.42, -0.24, 0.92, 0.42, 0.96), box(1.05, 0.38, -0.41, 0.16, 0.38, 0.79), box(0, -0.2, 0, 3, 0.2, 3)], 0.05, 0.7), 0.05, 1.8, { lamp: [0, 0.8, 0.6], whole: WHOLE })
  return out
}

// ——— The skull of the whale in the deep, the half on the side of +x with one of its jaws. y from the sand, z from the neck to the snout.
export function skull() {
  reseed(64)
  const out = fresh(), snout = through([[1.5, 1.24], [2.2, 1.14], [3.4, 0.96], [4.8, 0.64], [6.1, 0.3]]), wide = through([[1.5, 1.06], [2.1, 1.02], [3, 0.8], [4.4, 0.48], [5.6, 0.22], [6.1, 0.1]]), thick = through([[1.5, 0.26], [2.4, 0.2], [4.4, 0.13], [6.1, 0.07]])
  const solids = [
    // The brain case, the shield behind it that leans forward to a crest, and the two knobs that sat on the neck.
    egg([0, 1.0, 0.78], [0.98, 0.7, 0.86], 0.25), egg([0, 1.36, 1.05], [0.62, 0.42, 0.72], 0.25), egg([0, 1.62, 1.5], [0.4, 0.16, 0.26], 0.16),
    ...pair((s) => [
      egg([s * 0.2, 0.8, -0.06], [0.2, 0.25, 0.17], 0.07),
      // The wing that held the jaw, the bridge under the eye, and the roof over it.
      rope([[s * 0.7, 0.95, 0.7], [s * 1.2, 0.8, 0.82], [s * 1.5, 0.6, 1.1]], (t) => 0.32 - 0.08 * t, 0.2), rope([[s * 1.5, 0.6, 1.05], [s * 1.56, 0.6, 1.45], [s * 1.4, 0.74, 1.86]], (t) => 0.16 - 0.06 * t, 0.1),
      egg([s * 0.95, 1.12, 1.84], [0.62, 0.13, 0.34], 0.14), rope([[s * 1.3, 1.08, 1.62], [s * 1.52, 0.98, 1.86], [s * 1.36, 1.0, 2.12]], 0.09, 0.08),
      // The long bones on both sides of the snout, over its plate.
      rope([[s * 0.2, 1.5, 1.78], [s * 0.27, 1.36, 2.5], [s * 0.19, 1.1, 3.8], [s * 0.115, 0.74, 5], [s * 0.06, 0.36, 6.12]], (t) => 0.14 - 0.075 * t, 0.05),
      // The jaw, bowed outward, with the hook its muscle held on to.
      rope(Array.from({ length: 15 }, (_, i) => smooth([[s * 1.46, 0.44, 1.05], [s * 1.8, 0.33, 2.2], [s * 1.78, 0.27, 3.5], [s * 1.25, 0.22, 5.1], [s * 0.34, 0.2, 6.5]])(i / 14)), through([[0, 0.2], [0.07, 0.27], [0.2, 0.2], [0.55, 0.185], [0.9, 0.13], [1, 0.1]]), 0.03),
      rope([[s * 1.68, 0.45, 1.72], [s * 1.7, 0.72, 1.95]], (t) => 0.14 - 0.08 * t, 0.12),
      egg([s * 1.32, 0.82, 1.62], [0.26, 0.17, 0.25], 0.07, WHITE, { cut: true }), egg([s * 0.6, 1.36, 2.35], [0.05, 0.12, 0.1], 0.03, WHITE, { cut: true }), egg([s * 0.5, 1.25, 2.95], [0.04, 0.1, 0.09], 0.03, WHITE, { cut: true }), egg([s * 0.38, 1.08, 3.6], [0.035, 0.1, 0.08], 0.03, WHITE, { cut: true }),
    ]),
    { k: 0.12, kind: WHITE, at: [0, 0.75, 3.8], reach: 2.6, d(x, y, z) {
      const c = clamp(z, 1.5, 6.1), w = wide(c), h = thick(c), X = x / w, Y = (y - snout(c) + 0.1 * X * X) / h, m = hypot(X, Y), n = hypot(X / w, Y / h)
      return max(n < 1e-9 ? -h : (m * (m - 1)) / n, abs(z - 3.8) - 2.3)
    } },
    // The nostrils on top, the groove from there to the tip, and the hole for the spine.
    egg([0, 1.62, 2.12], [0.15, 0.4, 0.4], 0.08, WHITE, { cut: true }), rope([[0, 1.46, 2.3], [0, 1.24, 3.2], [0, 0.98, 4.2], [0, 0.62, 5.4]], (t) => 0.11 - 0.05 * t, 0.05, WHITE, { cut: true }), egg([0, 0.98, -0.12], [0.13, 0.13, 0.3], 0.04, WHITE, { cut: true }),
  ]
  const whole = mesh(solids, 0.09, { detail: 0.5 }), side = (i) => whole.pos[i * 3] > -0.004
  join(out, only(whole, (a, b, c) => side(a) || side(b) || side(c)))
  bake(out, distanceTo([...solids, { k: 0.01, kind: WHITE, at: [0, -1, 3], reach: 5, d: (x, y) => y - 0.12 }], 0.06, 0.8), 0.06, 1.8, { lamp: [0, 1, 0], whole: WHOLE })
  return out
}
