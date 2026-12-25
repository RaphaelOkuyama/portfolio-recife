// Twelve corals, each with a shape and a pattern of its own. They share one shader, so the graphics card builds it once.
import { Color, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, MathUtils, RedFormat, RepeatWrapping } from 'three'
import { build, V } from './shapes.js'
import { gouache, tones } from './gouache.js'
import { random } from './world.js'

const { lerp, smoothstep, clamp } = MathUtils
const TAU = Math.PI * 2
// A dice of their own, so nothing that grew before them moves. Each colony starts it again, so a colony made twice comes out the same.
let dice
const some = (a, b) => a + dice() * (b - a)

// A colony is a handful of sheets: a grid of points from fn(u, v, column, row) -> [x, y, z, how far from the root (aGrow), and the
// two numbers the paint reads (aMark)]. shut: the grid closes on itself along u. Its second tool makes one loose triangle with two faces.
// Every shape takes light: the same colony for whoever sees it from a distance, where a triangle smaller than a pixel only costs time.
function colony(make) {
  const pos = [], grow = [], mark = [], index = [], poles = []
  dice = random(97)
  const point = ([x, y, z, g, a, b]) => {
    pos.push(x, y, z)
    grow.push(g)
    mark.push(a, b)
  }
  const same = (a, b) => Math.abs(pos[a * 3] - pos[b * 3]) + Math.abs(pos[a * 3 + 1] - pos[b * 3 + 1]) + Math.abs(pos[a * 3 + 2] - pos[b * 3 + 2]) < 1e-6
  make((nu, nv, shut, fn) => {
    const first = pos.length / 3, wide = shut ? nu : nu + 1
    for (let j = 0; j <= nv; j++) for (let i = 0; i < wide; i++) point(fn(i / nu, j / nv, i, j))
    for (let j = 0; j <= nv; j++) {
      // A ring that closes on one point needs one triangle per column instead of two.
      const row = first + j * wide, above = same(row, row + 1), below = j < nv && same(row + wide, row + wide + 1)
      if (above) poles.push([row, wide])
      for (let i = 0; i < nu && j < nv; i++) {
        const p = row + i, q = row + (i + 1) % wide
        if (!above) index.push(p, q, p + wide)
        if (!below) index.push(q, q + wide, p + wide)
      }
    }
  }, (a, b, c) => [a, b, c, c, b, a].forEach((p) => {
    index.push(pos.length / 3)
    point(p)
  }))
  const g = build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2)), n = g.attributes.normal.array, sum = V(0, 0, 0)
  // Where a sheet closes on one point, all its columns look the same way.
  for (const [at, wide] of poles) {
    sum.set(0, 0, 0)
    for (let i = at * 3; i < (at + wide) * 3; i += 3) { sum.x += n[i]; sum.y += n[i + 1]; sum.z += n[i + 2] }
    sum.normalize()
    for (let i = 0; i < wide; i++) sum.toArray(n, (at + i) * 3)
  }
  return g
}

// 0 to 1 and back once around, so a pattern closes without a seam. The number of sides has to be even, or one of them gets a single value.
const round = (u) => 1 - Math.abs(u * 2 - 1)
// The k-th of n directions spread evenly over a dome that opens this far from the top, in radians.
function dome(k, n, open) {
  const a = k * 2.39996, y = 1 - ((k + 0.5) / n) * (1 - Math.cos(open)), r = Math.sqrt(1 - y * y)
  return V(Math.cos(a) * r, y, Math.sin(a) * r)
}
// Two directions square to this one and to each other.
function square(way) {
  const a = V(0.31, 0.11, 0.94).cross(way).normalize()
  return [a, way.clone().cross(a)]
}
// A tube through these points, one radius for each. note(k, u, ring) -> [aGrow, ...aMark].
function limb(sheet, points, radii, sides, note) {
  const n = points.length - 1
  let last
  const rings = points.map((p, j) => {
    const way = points[Math.min(j + 1, n)].clone().sub(points[Math.max(j - 1, 0)]).normalize()
    // Where the tube turns back into itself, as over a lip, its rings go on turning the same way.
    if (last?.dot(way) < 0) way.negate()
    last = way
    return [p, ...square(way)]
  })
  sheet(sides, n, true, (u, k, i, j) => {
    const [p, a, b] = rings[j], c = Math.cos(u * TAU) * radii[j], s = Math.sin(u * TAU) * radii[j]
    return [p.x + a.x * c + b.x * s, p.y + a.y * c + b.y * s, p.z + a.z * c + b.z * s, ...note(k, u, j)]
  })
}
// A drop that points along way: it goes round as far as open, in radians, and is long times taller than wide. Its rings run from
// the tip down, so they turn the other way: every face has to look outward.
function drop(sheet, at, way, r, columns, rows, open, long, note) {
  const [a, b] = square(way)
  sheet(columns, rows, true, (u, v) => {
    const tilt = v * open, c = Math.cos(u * TAU) * Math.sin(tilt) * r, s = -Math.sin(u * TAU) * Math.sin(tilt) * r, up = Math.cos(tilt) * r * long
    return [at.x + a.x * c + b.x * s + way.x * up, at.y + a.y * c + b.y * s + way.y * up, at.z + a.z * c + b.z * s + way.z * up, ...note(v, u)]
  })
}
// A disc seen from its centre outward: how far and how high each ring is, then how the rim strays from a circle.
const disc = (sheet, columns, far, high, stray, note) => sheet(columns, far.length - 1, true, (u, k, i, j) => {
  const a = u * TAU, [out, up] = stray(a, far[j], i)
  return [Math.cos(a) * far[j] * out, high[j] + up, Math.sin(a) * far[j] * out, ...note(k, u, j)]
})

// Sun coral (Tubastraea): orange cups on one foot, most of them with their golden crown out.
// The rings of a cup, from the foot to the lip and over the disc to the mouth: where, radius open, radius shut, mark.
const CUP = [[0, 0.13, 0.13, 0], [0.4, 0.098, 0.1, 0.33], [0.8, 0.118, 0.13, 0.67], [1, 0.155, 0.115, 1], [0.985, 0.12, 0.06, 1.2], [0.94, 0, 0, 1.4]]
const sun = (light) => colony((sheet, triangle) => {
  const cup = CUP.filter((_, i) => !light || (i !== 1 && i !== 4))
  for (let k = 0; k < 15; k++) {
    const shut = k % 5 === 3, way = dome(k, 15, 1.4), tall = some(0.5, 0.8), at = (t) => way.clone().multiplyScalar(0.16 + tall * t).add(V(0, t * t * 0.14 + 0.02, 0)), r = some(0.85, 1.15)
    limb(sheet, cup.map(([t]) => at(t)), cup.map((c) => c[shut ? 2 : 1] * r), light ? 6 : 10, (t, u, j) => [0.6 * Math.min(1, cup[j][3] * 0.96), round(u), cup[j][3]])
    if (shut) continue
    const lip = at(1), axis = at(1).sub(at(0.8)).normalize(), [a, b] = square(axis)
    for (let i = 0; i < 20; i++) {
      const inner = i % 3 === 0, turn = (i / 20) * TAU, out = a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn)), long = (inner ? 0.17 : 0.27) * r * some(0.85, 1.15)
      const point = (t) => lip.clone().addScaledVector(out, 0.1 * r + long * t * (inner ? 0.5 : 1)).addScaledVector(axis, long * (inner ? t : 0.75 * t - 0.8 * t * t))
      if (light) {
        const side = out.clone().cross(axis).multiplyScalar(0.044), root = point(0)
        triangle([...root.clone().add(side).toArray(), 0.6, 0, 2], [...root.sub(side).toArray(), 0.6, 0, 2], [...point(1).toArray(), 1, 0, 3])
      } else limb(sheet, [0, 0.5, 1].map(point), [0.028, 0.024, 0.005], 3, (t) => [0.6 + 0.4 * t, 0, 2 + t])
    }
  }
})

// Torch coral (Euphyllia glabrescens): long arms that stream in the water, each with a light at its end.
const torch = (light) => colony((sheet) => {
  const rings = light ? [0, 0.55, 0.92] : [0, 0.18, 0.38, 0.58, 0.77, 0.92]
  for (let h = 0; h < 5; h++) {
    const a = h * 1.2566, head = h ? V(Math.cos(a) * 0.34, some(0.2, 0.34), Math.sin(a) * 0.34) : V(0, 0.45, 0)
    limb(sheet, [V(head.x * 0.4, -0.15, head.z * 0.4), head.clone().setY(head.y - 0.06), head.clone().setY(head.y + 0.05)], [0.13, 0.17, 0], light ? 6 : 8, (t, u) => [0, round(u), t])
    for (let k = 0; k < 16; k++) {
      const way = dome(k, 16, 1.3).applyAxisAngle(V(0, 1, 0), h), long = some(0.8, 1.2), curl = some(-0.22, 0.22), rise = some(0.3, 0.55)
      const at = (t) => head.clone().addScaledVector(way, long * (0.08 + t * (1 - 0.3 * t))).add(V(curl * t * t + head.x * 0.45 * t, rise * t * t * (1.15 - way.y), -curl * Math.sin(t * 2.6) * 0.6 + head.z * 0.45 * t))
      limb(sheet, rings.map(at), rings.map((t) => 0.05 - 0.02 * t), light ? 3 : 5, (t, u, j) => [0.1 + rings[j], 0, 2 + rings[j]])
      // The lamp moves as one, so it stays round.
      const along = at(0.98).sub(at(0.9)).normalize()
      drop(sheet, at(0.92).addScaledVector(along, 0.045), along, light ? 0.08 : 0.07, light ? 4 : 10, light ? 2 : 4, Math.PI, 1.15, (v) => [1, 0, 3.2 + 0.8 * (1 - v)])
    }
  }
})

// Open brain (Trachyphyllia geoffroyi): one piece of flesh folded around a long mouth.
const folds = () => colony((sheet) => disc(sheet, 84, [0, 0.16, 0.36, 0.58, 0.77, 0.91, 1, 0.96, 0.8], [0.13, 0.17, 0.29, 0.42, 0.48, 0.42, 0.26, 0.08, -0.1], (a, far) => {
  const fold = Math.sin(a * 10 + 2 * Math.sin(a * 3)), much = smoothstep(far, 0.25, 0.9), lobes = 1 + 0.16 * Math.cos(a * 2) - 0.09 * Math.cos(a * 3 + 1)
  return [lobes * (1 + 0.075 * fold * much), 0.1 * fold * much]
}, (k) => [k, 0, k]))

// Bubble coral (Plerogyra sinuosa): a bunch of pearl grapes.
const bubbles = (light) => colony((sheet) => {
  for (let k = 0; k < 40; k++) {
    const way = dome(k, 40, 1.75), lobes = 0.56 + 0.1 * Math.sin(way.x * 5 + 1) * Math.cos(way.z * 4), at = way.clone().multiply(V(lobes * 1.15, lobes * 0.85, lobes)).add(V(0, 0.18, 0))
    drop(sheet, at, way, some(0.135, 0.195), light ? 6 : 8, light ? 3 : 5, 2.35, 1.35, (v, u) => [1 - v * 0.8, round(u), v])
  }
})

// Carnation coral (Dendronephthya): a tree of clear flesh whose boughs end in tufts of polyps.
const carnation = (light) => colony((sheet) => {
  const tufts = []
  limb(sheet, [V(0, -0.2, 0), V(0.03, 0.12, 0), V(-0.02, 0.45, 0.02), V(0.03, 0.8, 0), V(0, 1.12, 0.02), V(0, 1.3, 0)], [0.23, 0.17, 0.18, 0.13, 0.1, 0.03], light ? 6 : 10, (t, u) => [t * 0.7, round(u), t])
  for (let k = 0; k < 11; k++) {
    const a = k * 2.39996, y = 0.28 + k * 0.085, long = 0.66 - k * 0.034, end = V(Math.cos(a) * long, y + 0.3, Math.sin(a) * long)
    limb(sheet, [V(0, y, 0), V(end.x * 0.4, y + 0.05, end.z * 0.4), V(end.x * 0.8, y + 0.16, end.z * 0.8), end], [0.09, 0.075, 0.055, 0.03], light ? 4 : 6, (t, u) => [0.3 + t * 0.5, round(u), t])
    // A loose ball of tufts at the end of the bough, then a few along it.
    for (let i = 0; i < 9; i++) tufts.push([i < 6 ? end.clone().addScaledVector(dome(i, 6, 2.2), 0.13) : end.clone().multiply(V(0.95 - i * 0.05, 1, 0.95 - i * 0.05)).add(V(some(-0.1, 0.1), some(-0.02, 0.1) - (i - 5) * 0.03, some(-0.1, 0.1))), some(0.066, 0.096)])
  }
  for (let i = 0; i < 10; i++) tufts.push([dome(i, 10, 2.2).multiply(V(0.15, 0.2, 0.15)).add(V(0, 1.32, 0)), some(0.07, 0.096)])
  // Half as many, each a little bigger, look the same from afar.
  tufts.forEach(([at, size], k) => {
    if (light && k % 2) return
    const r = light ? size * 1.5 : size
    drop(sheet, at, V(some(-0.3, 0.3), 1, some(-0.3, 0.3)).normalize(), r * 1.12, light ? 5 : 7, light ? 2 : 3, 2.5, 1, () => [0.9, 0, 2.5])
  })
})

// Plate coral (Fungia): a single polyp, ribbed from its mouth to the rim, that lies loose on the sand.
const mushroom = () => colony((sheet) => disc(sheet, 72, [0, 0.12, 0.34, 0.6, 0.82, 0.97, 0.9], [0.2, 0.27, 0.28, 0.22, 0.13, 0.02, -0.06], (a, far, i) => [
  (1 + 0.09 * Math.cos(a * 2) + 0.025 * Math.sin(a * 5)) * (1 + (i % 2) * 0.03 * far), 0.03 * Math.sin(a * 3) * far + (i % 2) * 0.028 * smoothstep(far, 0.1, 0.5),
], (k) => [0.2 + 0.8 * k, 0, k]))

// Hammer coral (Euphyllia ancora): short arms that end in crescents, crowded over every branch.
const hammer = (light) => colony((sheet) => {
  // Near, both ends are round.
  const bend = light ? [-1, -0.33, 0.33, 1] : [-1.13, -1.05, -0.72, -0.25, 0.25, 0.72, 1.05, 1.13]
  for (let h = 0; h < 4; h++) {
    const a = h * 2.1 + 0.4, head = h ? V(Math.cos(a) * 0.52, some(0.2, 0.34), Math.sin(a) * 0.52) : V(0, 0.42, 0)
    limb(sheet, [V(head.x * 0.5, -0.15, head.z * 0.5), head.clone().setY(head.y - 0.02), head.clone().setY(head.y + 0.16)], [0.14, 0.24, 0.04], light ? 6 : 8, (t, u) => [0, round(u), t])
    for (let k = 0; k < 18; k++) {
      const way = dome(k, 18, 1.6), long = some(0.36, 0.46), root = head.clone().addScaledVector(way, 0.14), end = head.clone().addScaledVector(way, long).add(V(0, 0.04, 0))
      const [x, z] = square(way), turn = some(0, TAU), r = some(0.085, 0.115)
      limb(sheet, [root, end], [0.05, 0.04], light ? 3 : 5, (t) => [0.2 + 0.6 * t, 0, t])
      limb(sheet, bend.map((s) => {
        const b = turn + s * 1.75
        return end.clone().addScaledVector(x, (Math.cos(b) - Math.cos(turn) * 0.8) * r).addScaledVector(z, (Math.sin(b) - Math.sin(turn) * 0.8) * r).addScaledVector(way, 0.02 - 0.035 * s * s)
      }), bend.map((s) => (light ? 0.052 - 0.024 * s ** 4 : Math.abs(s) > 1.1 ? 0 : 0.054 - 0.016 * s ** 4)), light ? 3 : 6, (t) => [1, round(t), 2])
    }
  }
})

// Scolymia (Homophyllia australis): one fat round polyp, painted like a target.
const button = () => colony((sheet) => disc(sheet, 56, [0, 0.12, 0.3, 0.48, 0.66, 0.82, 0.95, 1, 0.9], [0.09, 0.12, 0.16, 0.26, 0.35, 0.36, 0.26, 0.09, -0.08], (a, far, i) => [
  1 + 0.035 * Math.sin(a * 3) + 0.02 * Math.sin(a * 7 + 1), (i % 2) * 0.022 * smoothstep(far, 0.2, 0.6) + 0.02 * Math.sin(a * 4) * far,
], (k) => [k, 0, k]))

// Rainbow chalice (Echinophyllia): thin plates that lean over each other, sown with raised eyes.
const chalice = (light) => colony((sheet) => {
  // How far out the rings of a plate lie, and how far out and how high those of an eye.
  const plate = light ? [0, 0.5, 0.88, 1] : [0, 0.25, 0.5, 0.72, 0.88, 0.97, 1], eye = light ? [[0, 0.6], [1.15, 0]] : [[0, 0.3], [0.45, 0.75], [0.8, 0.6], [1.25, -0.1]]
  for (let p = 0; p < 4; p++) {
    const turn = p * 1.9, wide = 0.82 - p * 0.14, lean = p ? 0.38 : 0.12, foot = V(Math.cos(turn) * 0.36 * (p > 0), 0.14 + p * 0.22, Math.sin(turn) * 0.36 * (p > 0))
    const axis = V(-Math.sin(turn), 0, Math.cos(turn)), wave = some(0, 6)
    // Where a spot of the plate is, from its angle and how far out it lies.
    const spot = (a, far) => V(
      Math.cos(a) * far * (1 + 0.1 * Math.sin(a * 3 + wave) * far), 0.2 * far * far + 0.075 * Math.sin(a * 5 + wave) * far * far + 0.03 * Math.sin(a * 11) * far ** 4, Math.sin(a) * far * (1 + 0.08 * Math.cos(a * 4 + wave) * far),
    ).multiplyScalar(wide).applyAxisAngle(axis, -lean).add(foot)
    sheet(light ? 18 : 36, plate.length - 1, true, (u, v, i, j) => [...spot(u * TAU, plate[j]).toArray(), 0.2 + v * 0.8, round(u) + p * 0.37, v])
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996 + p, far = i ? 0.2 + 0.6 * Math.sqrt(i / 9) : 0, r = (0.075 - 0.02 * far) * some(0.85, 1.15), at = spot(a, far), up = spot(a + 0.2, far + 0.05).sub(at).cross(spot(a - 0.2, far + 0.05).sub(at)).normalize(), [x, z] = square(up)
      sheet(light ? 5 : 8, eye.length - 1, true, (u, v, _, j) => {
        const out = eye[j][0] * r, high = eye[j][1] * r, c = Math.cos(u * TAU) * out, s = Math.sin(u * TAU) * out
        return [at.x + x.x * c + z.x * s + up.x * high, at.y + x.y * c + z.y * s + up.y * high, at.z + x.z * c + z.z * s + up.z * high, 0.7, i + p * 9, 2 + v]
      })
    }
    limb(sheet, [V(foot.x * 0.4, -0.2, foot.z * 0.4), foot], [0.2, 0.1], light ? 4 : 7, () => [0, 0, 0])
  }
})

// Zoanthus: a crowd of small buttons with a fringe, one coloured ring inside the other.
const zoas = (light) => colony((sheet) => {
  sheet(light ? 9 : 14, 3, true, (u, v) => [Math.cos(u * TAU) * Math.sin(v * 1.9) * 0.78, Math.cos(v * 1.9) * 0.32 + 0.02, Math.sin(u * TAU) * Math.sin(v * 1.9) * 0.78, 0.1, 0, -1])
  // From the mouth to the fringe; near, also back under it to the stalk.
  const rings = light ? [0, 2, 3] : [0, 1, 2, 3, 4]
  for (let k = 0; k < 42; k++) {
    const way = dome(k, 42, 1.45), at = way.clone().multiply(V(0.82, 0.36, 0.82)), up = way.clone().multiply(V(1, 1.9, 1)).add(V(some(-0.2, 0.2), 0, some(-0.2, 0.2))).normalize(), [x, z] = square(up), r = some(0.116, 0.15) * (light ? 1.12 : 1), tall = some(0.05, 0.13)
    sheet(light ? 8 : 20, rings.length - 1, true, (u, v, i, n) => {
      const j = rings[n], tip = light ? 0.5 : i % 2, out = [0, 0.5, 1, 1.1 + 0.4 * tip, 0.45][j] * r, high = tall + [-0.02, 0.01, 0.02, 0.01 + 0.035 * tip, -0.15][j], c = Math.cos(u * TAU) * out, s = -Math.sin(u * TAU) * out
      return [at.x + x.x * c + z.x * s + up.x * high, at.y + x.y * c + z.y * s + up.y * high, at.z + x.z * c + z.z * s + up.z * high, [0.5, 0.67, 0.83, 1, 0.1][j], k, [0, 0.5, 1, 2, 2][j]]
    })
  }
})

// Fireworks clove polyps (Clavularia): stars of eight feathers on thin stalks.
const firework = (light) => colony((sheet) => {
  const rings = light ? [0, 2, 3] : [0, 1, 2, 3]
  for (let k = 0; k < 16; k++) {
    const way = dome(k, 16, 1.1), root = way.clone().multiply(V(0.72, 0.16, 0.72)), up = way.clone().add(V(0, 0.5, 0)).normalize(), tall = some(0.28, 0.55), heart = root.clone().addScaledVector(up, tall), [x, z] = square(up), long = some(0.27, 0.36)
    limb(sheet, rings.map((j) => root.clone().addScaledVector(up, [-0.12, tall * 0.7, tall, tall + 0.04][j])), rings.map((j) => [0.035, 0.028, 0.055, 0][j]), light ? 3 : 6, (t, u, n) => [0.2 * rings[n], 0, [0, 0.6, 2, 2][rings[n]]])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + k, out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), side = up.clone().cross(out), droop = some(0.05, 0.3)
      // Teeth along both sides of a folded leaf. From afar, a flat leaf as wide as the teeth on average.
      sheet(light ? 1 : 2, light ? 4 : 8, false, (u, t, n, j) => {
        const tooth = light ? 0 : j % 2, across = (u - 0.5) * 2 * (0.022 + 0.055 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85))) * (light ? 0.7 : 0.34 + 0.66 * tooth)
        const along = 0.03 + long * t + Math.abs(u - 0.5) * 0.05 * tooth, high = 0.02 + long * (0.55 * t - (0.45 + droop) * t * t) + (!light && n === 1 ? 0.012 : 0)
        return [heart.x + out.x * along + side.x * across + up.x * high, heart.y + out.y * along + side.y * across + up.y * high, heart.z + out.z * along + side.z * across + up.z * high, 0.6 + 0.4 * t, light ? 0.26 : Math.abs(u - 0.5) * 2, 2 + t]
      })
    }
  }
})

// Giant sea fan (Annella): sheets of living lace over boughs that fork again and again, as tall as the visitor is long.
const lace = (light) => colony((sheet) => {
  const steps = light ? [0, 0.5, 1] : [0, 0.35, 0.7, 1]
  for (const [turn, size, x, z, low, forks] of [[0, 1, 0, 0, 0, 4], [0.5, 0.66, 0.42, 0.16, 0.1, 3], [-0.42, 0.55, -0.46, 0.14, 0.05, 3]]) {
    const c = Math.cos(turn), s = Math.sin(turn)
    // Where a spot of the fan is, from its angle and how far from the foot it lies.
    const leaf = (a, far) => {
      const out = Math.sin(a) * far, y = Math.cos(a * 0.94) * far * 1.08, bend = 0.16 * Math.sin(out * 2.2 + turn * 5) + 0.12 * out * out
      return V(x + (out * c + bend * s) * size, low + y * size, z + (bend * c - out * s) * size)
    }
    sheet(light ? 8 : 12, light ? 5 : 9, false, (u, v) => [...leaf((u - 0.5) * 3.1, v * 1.55).toArray(), v, (u - 0.5) * 2, 4 + v * 1.55])
    const bough = (a, from, way, long, thick, left) => {
      // None reaches past the net.
      const end = a + way, to = Math.min(1.14, from + long)
      // From afar only the two lowest forks show.
      if (!light || left > forks - 3) limb(sheet, steps.map((t) => leaf(a + way * t * (1.6 - 0.6 * t) + 0.02 * Math.sin(t * 9 + a * 20), lerp(from, to, t))), steps.map((t) => (1 - 0.3 * t) * thick * size), light ? 3 : 4, (t) => [0.15 + 0.5 * lerp(from, to, t), 0, 2])
      if (left && to < 1.1) for (const k of [-1, 1]) bough(end, to, (k * some(0.16, 0.34)) / (0.55 + to), long * some(0.72, 1.0), thick * 0.66, left - 1)
    }
    for (const a of [-0.95, -0.32, 0.3, 0.92]) bough(a * 0.35, 0.02, a * 0.65, some(0.3, 0.4), 0.045, forks - 1)
  }
  limb(sheet, [V(0, -0.3, 0), V(0, -0.02, 0.01), V(0, 0.12, 0.02)], [0.13, 0.075, 0.05], light ? 4 : 7, () => [0, 0, 1])
})
// The threads of the lace: how far each spot of a tile is from the nearest border between cells of all shapes.
function threads() {
  const N = 128, CELLS = 8, side = N / CELLS, rand = random(97), spots = Float32Array.from({ length: CELLS * CELLS * 2 }, () => 0.12 + 0.76 * rand()), map = new Uint8Array(N * N)
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) / side, y = Math.floor(i / N) / side, cx = Math.floor(x), cy = Math.floor(y)
    let one = 9, two = 9
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const at = (((cy + j + CELLS) % CELLS) * CELLS + ((cx + k + CELLS) % CELLS)) * 2, dx = cx + k + spots[at] - x, dy = cy + j + spots[at + 1] - y, d = dx * dx + dy * dy
      if (d < one) { two = one; one = d } else if (d < two) two = d
    }
    map[i] = Math.min(255, (Math.sqrt(two) - Math.sqrt(one)) * 255)
  }
  return Object.assign(new DataTexture(map, N, N, RedFormat), { wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
}

// Paint. Each pattern reads vMark as its shape wrote it. body and tip are its two colours; kin replaces the first in some colonies.
const paint = /* glsl */ `
  vec3 eye = normalize(cameraPosition - vWorld);
  float facing = max(0.0, dot(N, eye)), rim = 1.0 - facing, off = distance(cameraPosition, vWorld), near = smoothstep(24.0, 9.0, off);
  float u = vMark.x, v = vMark.y, grain = noise(vObj * 7.0 + vSeed * 9.0) - 0.5, pick = fract(vSeed * 13.7), lamp = 0.1;
  vec3 body[3] = uBody;
  if (pick < 0.42) body = uKin;
  light += web * 0.38 + grain * 0.12 + (vSeed - 0.5) * 0.08;
  #ifdef LACE
    // A net between boughs. Holes smaller than a few points on the screen would only flicker, so with distance a net twice as wide takes
    // over, again and again. It is the only coral with holes, so it has the shader to itself: a card that may have to drop a point
    // cannot skip what lies behind it.
    float r = v - 4.0, bough = step(v, 3.0), hem = 1.12 + 0.34 * noise(vec3(u * 3.6, vSeed * 20.0, 0.0)) + 0.09 * noise(vec3(u * 17.0, vSeed * 20.0, 5.0));
    if (bough < 0.5) {
      if (r > hem) discard;
      vec2 q = vec2(u * 3.6 + vSeed, (r + 0.06 * sin(u * 9.0)) * 1.4), qx = dFdx(q), qy = dFdy(q);
      float step1 = max(0.0, log2(off / 7.0)), big = exp2(-floor(step1));
      float thread = mix(textureGrad(uThreads, q * big, qx * big, qy * big).r, textureGrad(uThreads, q * big * 0.5, qx * big * 0.5, qy * big * 0.5).r, smoothstep(0.35, 1.0, fract(step1)));
      if (thread > 0.21) discard;
      light = mix(light, 0.5 + 0.2 * r + web * 0.3, 0.6) + 0.4 * uSunny * max(0.0, dot(-eye, uSun) + 0.3) * r;
    }
    float tip = smoothstep(hem - 0.3, hem, r) * (1.0 - bough);
    col = mix(silk(body, light - 0.06), mix(silk(uTip, light + 0.1), body[2], 0.4), max(0.8 * bough, 0.8 * tip));
    lamp = 0.25 + 0.75 * tip;
  #else
  if (uWho == 0) {
    // Ribbed cups with an orange heart; the crown is clear flesh, brightest at its edges.
    float crown = step(1.7, v), heart = step(1.0, v) * (1.0 - crown);
    light += crown > 0.5 ? 0.2 : 0.16 * v - 0.2 - 0.1 * near * edge(0.3, abs(fract(u * 7.0) - 0.5)) * step(v, 0.92);
    col = crown > 0.5 ? mix(uTip[0], silk(uTip, light + 0.25 * (v - 2.4)), smoothstep(2.0, 2.4, v)) + uTip[1] * 0.2 * rim : wet(body, light);
    col = mix(col, mix(uTip[0] * 1.15, body[0], smoothstep(1.12, 1.34, v)), heart);
    lamp = crown;
  } else if (uWho == 1) {
    // Clear arms, so the light comes through their edges, and a lamp at the end of each.
    float far = clamp((v - 2.0) / 0.9, 0.0, 1.0), end = smoothstep(2.96, 3.1, v);
    col = silk(body, light + 0.32 * far - 0.12) * mix(0.6, 1.05, far) + body[2] * 0.22 * rim * far;
    col = mix(col, silk(uTip, light * 1.1 - 0.12) + uTip[2] * 0.3 * rim * rim + 0.3 * edge(0.97, dot(N, normalize(uSun + eye))), end);
    lamp = end * (0.18 + 0.6 * rim) + 0.1 * far;
  } else if (uWho == 2) {
    // Fine ribs from the mouth to the hem, a bright heart and a pale hem.
    float a = atan(vObj.z, vObj.x), rib = abs(fract(a * 14.0 + grain * 0.5) - 0.5), heart = 1.0 - smoothstep(0.1, 0.3, v + grain * 0.12), hem = smoothstep(0.55, 0.72, v) * (1.0 - smoothstep(0.8, 0.95, v));
    light += 0.1 - 0.2 * near * (1.0 - edge(0.2, rib)) * smoothstep(0.08, 0.3, v) - 0.34 * smoothstep(0.82, 1.0, v);
    float streak = smoothstep(0.52, 0.64, noise(vec3(cos(a), sin(a), vSeed * 5.0) * 5.5) + heart * 0.5 - hem * 0.14);
    col = mix(wet(body, light), wet(uTip, light + 0.05), streak);
    col = mix(col, body[2], 0.4 * hem);
    col = mix(col, body[0] * 0.7, 1.0 - edge(1.0, length(vObj.xz / vec2(0.2, 0.035))));
    lamp = max(streak, 0.35 * hem);
  } else if (uWho == 3) {
    // Pearl skin over clear water: one sees into it from the front, and it turns white toward the edge. Faint lines run from the tip.
    float line = 1.0 - edge(0.07, abs(fract(u * 4.0) - 0.5));
    col = silk(body, light + 0.12 - 0.5 * smoothstep(0.4, 1.0, v));
    col = mix(col * mix(vec3(0.72, 0.9, 0.9), vec3(1.0), rim), uTip[2], clamp(0.7 * rim * rim + 0.3 * line * near * (1.0 - v), 0.0, 1.0) * smoothstep(1.0, 0.45, v));
    col += vec3(0.55) * edge(0.985, dot(N, normalize(uSun + eye)));
    lamp = 0.3 * (1.0 - v) + 0.4 * rim * rim;
  } else if (uWho == 4) {
    if (v > 1.5) {
      // Every tuft is a crowd of polyps: pale buds on a deep ground.
      float bud = mix(0.45, smoothstep(0.4, 0.62, noise(vObj * 30.0)), near);
      col = silk(body, light + 0.36 * bud - 0.18);
      col = mix(col, mix(body[2], uTip[2], 0.6), 0.85 * bud);
      lamp = 0.3 + 0.7 * bud;
    } else {
      // White needles inside the clear flesh of the trunk.
      float needle = edge(0.72, noise(vec3(u * 40.0, v * 15.0 + u * 9.0, vSeed * 30.0)));
      col = silk(uTip, light + 0.08) + uTip[1] * 0.25 * rim;
      col = mix(col, mix(body[1], uTip[0], 0.5), 0.35 * smoothstep(0.2, 1.0, v));
      col = mix(col, vec3(1.0, 0.98, 0.96), 0.75 * needle * near);
    }
  } else if (uWho == 5) {
    // Ribs that split in two on the way out, and a slit for a mouth.
    float a = atan(vObj.z, vObj.x) / 6.28318, r = length(vObj.xz), out2 = step(0.52, r);
    float rib = abs(fract(a * mix(36.0, 72.0, out2) + 0.25 - 0.25 * out2) - 0.5) * 2.0, keep = near * smoothstep(0.08, 0.2, r);
    light += 0.08 - 0.12 * r;
    col = mix(silk(body, light - 0.22 * keep), mix(body[2], silk(uTip, light + 0.15), 0.6), keep * edge(0.45, rib) * 0.75);
    col = mix(col, uTip[1], 0.4 * smoothstep(0.8, 1.02, r));
    col = mix(col, body[0] * 0.55, 1.0 - edge(1.0, length(vObj.xz / vec2(0.2, 0.05))));
    lamp = 0.2 + 0.5 * keep * edge(0.45, rib);
  } else if (uWho == 6) {
    // The crescents are pale along their outer edge and clear in the middle.
    float claw = smoothstep(1.4, 2.0, v);
    col = mix(silk(body, light - 0.1) * mix(0.55, 1.0, vGrow), silk(uTip, light + 0.16), claw);
    col = mix(col, mix(body[1], uTip[0], 0.6), 0.55 * claw * facing * facing);
    col += uTip[2] * 0.25 * claw * rim;
    lamp = claw * (0.35 + 0.65 * rim);
  } else if (uWho == 7) {
    // Wedges of two colours under beads of flesh, a bright ring, a star at the mouth and a rim of a third colour.
    float a = atan(vObj.z, vObj.x), r = length(vObj.xz), rib = abs(fract(a * 6.3662) - 0.5), bead = noise(vec3(a * 15.0, r * 24.0, vSeed));
    float wedge = edge(0.5, noise(vec3(cos(a), sin(a), vSeed * 7.0) * 4.6 + 3.0) + 0.06 * sin(r * 9.0) + grain * 0.1);
    float ring = 1.0 - smoothstep(0.05, 0.13, abs(r - 0.34 - 0.03 * sin(a * 9.0))), hem = edge(0.9, r + 0.03 * sin(a * 20.0) + grain * 0.06);
    light += 0.06 + near * (0.34 * (bead - 0.5) - 0.16 * (1.0 - edge(0.13, rib)) * smoothstep(0.12, 0.3, r)) + 0.22 * ring;
    col = mix(wet(body, light), wet(uTip, light), wedge);
    col = mix(col, pick < 0.42 ? wet(uBody, light - 0.1) : wet(uKin, light - 0.1), hem);
    col = mix(col, uTip[2], 0.85 * (1.0 - edge(0.1, r + 0.025 * sin(a * 8.0))));
    lamp = max(0.7 * wedge * (1.0 - hem), ring * 0.8);
  } else if (uWho == 8) {
    // From blue to violet, rose, orange and gold on the way to the hem, with eyes that shine in green.
    float at = v - 2.0, way = v * 0.95 + 0.22 * sin(u * 5.0 + vSeed * 6.3) + grain * 0.3, bump = near * (noise(vObj * 26.0) - 0.5);
    col = mix(wet(uBody, light + bump * 0.4), wet(uKin, light + bump * 0.4 + 0.12), smoothstep(0.12, 0.55, way));
    col = mix(col, wet(uTip, light + bump * 0.4), smoothstep(0.62, 1.1, way));
    lamp = smoothstep(0.93, 0.99, v);
    col = mix(col, uTip[2], 0.8 * lamp);
    if (v > 1.5) {
      lamp = 1.0 - smoothstep(0.5, 0.72, at);
      col = mix(silk(uBody, light), mix(uLit * uLit * (0.35 + 0.8 * light), vec3(1.0), 0.25 * step(0.8, light)), lamp);
      col = mix(col, uKin[0], 1.0 - smoothstep(0.1, 0.2, at));
    }
  } else if (uWho == 9) {
    // Mouth, heart, disc and fringe, one ring inside the other. A colony wears the three colours in one of three orders.
    float own = fract(u * 0.618) - 0.5, ring = v + own * 0.12;
    vec3 disc[3] = uBody, heart[3] = uKin, skirt[3] = uTip;
    if (pick < 0.33) { disc = uKin; heart = uTip; skirt = uBody; } else if (pick < 0.62) { disc = uTip; heart = uBody; skirt = uKin; }
    light += 0.12 + 0.1 * own;
    col = mix(wet(heart, light + 0.12), wet(disc, light), smoothstep(0.44, 0.5, ring));
    col = mix(col, disc[2], 0.6 * (1.0 - smoothstep(0.05, 0.12, abs(v - 0.88))));
    col = mix(col, wet(skirt, light + 0.15), smoothstep(1.02, 1.1, v));
    col = mix(col, vec3(1.0, 0.94, 0.66), 1.0 - smoothstep(0.1, 0.16, v));
    col = mix(col, mix(disc[0], skirt[0], 0.5) * 0.75, step(v, -0.01));
    lamp = step(0.0, v) * max(smoothstep(1.0, 1.4, v), 0.7 - 0.6 * v);
  } else if (uWho == 10) {
    // Feathers: a pale rib, a dark web, and a heart that shines.
    float t = clamp(v - 2.0, 0.0, 1.0), feather = smoothstep(1.6, 2.0, v), rib = 1.0 - smoothstep(0.12, 0.34, u);
    light = mix(light, 0.62 + 0.3 * (light - 0.5), 0.5 * feather) + 0.08;
    col = mix(silk(body, light - 0.2), wet(body, light + 0.15 * t - 0.22 * u), feather);
    float heart = feather * (1.0 - smoothstep(0.08, 0.36, t));
    col = mix(col, silk(uTip, light + 0.2), max(heart, 0.65 * rib * feather * (1.0 - 0.5 * t)));
    col = mix(col, vec3(1.0, 0.9, 0.5), 0.7 * feather * (1.0 - smoothstep(0.0, 0.1, t)));
    col = mix(col, body[2], 0.6 * feather * smoothstep(0.7, 1.0, t));
    lamp = max(heart, feather * rib * 0.6);
  }
  #endif
  // Cool and deep at the foot, warm toward the light; no two colonies mix the paint quite the same.
  col *= mix(vec3(0.74, 0.8, 1.04), vec3(1.08, 1.03, 0.97), smoothstep(0.0, 0.7, vGrow)) * (1.0 + (fract(vSeed * 29.3) - 0.5) * vec3(0.14, 0.08, -0.12));
  // Corals turn the blue of the deep into colours of their own, so they never go as grey as the rock around them.
  glow = uLit * lamp * 0.07 * uSunny * smoothstep(0.0, -20.0, vWorld.y) + alive(uLit, vWorld) * max(lamp, 0.08);
`
const HEAD = /* glsl */ `
  varying vec2 vMark;
  uniform int uWho;
  uniform vec3 uBody[3], uTip[3], uKin[3], uLit;
  #ifdef LACE
    uniform sampler2D uThreads;
  #endif
  // A rounder shade for clear flesh, and the same under the flat strokes of the reef for what is not.
  vec3 silk(vec3 t[3], float l) { return mix(mix(t[0], t[1], smoothstep(0.08, 0.55, l)), t[2], smoothstep(0.6, 1.05, l)); }
  vec3 wet(vec3 t[3], float l) { return mix(threeTones(t, l), silk(t, l), 0.65); }
`
const painted = (who, [body, tip, kin], lit, flex, net) => () => gouache({
  flex, paint, head: HEAD, vertexHead: 'attribute vec2 aMark; varying vec2 vMark;', move: 'vMark = aMark;', defines: net ? { DODGES: '', LACE: '' } : { DODGES: '' },
  uniforms: { uWho: { value: who }, uBody: tones(body), uTip: tones(tip), uKin: tones(kin), uLit: { value: new Color(lit) }, ...(net && { uThreads: { value: threads() } }) },
})

// far: how coarse the shape is from a distance, for those that need no lighter one of their own. solid: height and radius of what nobody
// swims through, for the stony ones.
export const CORALS = Object.fromEntries([
  ['sun', sun, ['coral', 'yellow', 'ruby'], '#FFB03A', { flex: 0.05, size: [0.8, 1.3], solid: [0.45, 0.75] }],
  ['torch', torch, ['mauve', 'mint', 'bronze'], '#8CFFC4', { flex: 0.5, size: [0.8, 1.25] }],
  ['folds', folds, ['ruby', 'lime', 'bronze'], '#7DFF8E', { flex: 0.03, far: 0.2, size: [0.7, 1.15] }],
  ['bubbles', bubbles, ['skin', 'foam', 'jelly'], '#A9FFE6', { flex: 0.06, size: [0.8, 1.4], solid: [0.35, 0.75] }],
  ['carnation', carnation, ['ruby', 'anemone', 'coral'], '#FF5C8A', { flex: 0.25, size: [0.9, 1.6] }],
  ['mushroom', mushroom, ['murex', 'peach', 'coral'], '#C58BFF', { flex: 0, far: 0.2, size: [0.45, 0.85] }],
  ['hammer', hammer, ['lagoon', 'lime', 'mauve'], '#B6FF5E', { flex: 0.14, size: [0.8, 1.3], solid: [0.4, 0.75] }],
  ['button', button, ['ruby', 'lime', 'azure'], '#6BFF7A', { flex: 0, far: 0.2, size: [0.5, 0.9] }],
  ['chalice', chalice, ['azure', 'yellow', 'ruby'], '#7DFFB4', { flex: 0, size: [0.8, 1.4], solid: [0.4, 0.75], leafy: true }],
  ['zoas', zoas, ['azure', 'lime', 'coral'], '#7CFF6B', { flex: 0.05, size: [0.7, 1.2] }],
  ['firework', firework, ['lagoon', 'foam', 'mauve'], '#8CFFD9', { flex: 0.16, size: [0.8, 1.3], leafy: true }],
  ['lace', lace, ['ruby', 'coral', 'peach'], '#FF6F5E', { flex: 0.22, size: [1.2, 2], leafy: true }],
].map(([name, make, colours, lit, { flex, ...rest }], who) => [name, { make, far: () => make(true), paint: painted(who, colours, lit, flex, make === lace), light: true, near: 12, reach: 60, ...rest }]))
