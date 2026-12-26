// The cave: a tube of rock with a crack over the machine, what dripped from its ceiling, crystals, and the threads of glowworms.
import { DoubleSide, FrontSide, MathUtils, Mesh, OneFactor, ShaderMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { celled, CELLS, common, GEMS, gouache, lane, shared, tones, WASHES, wired } from './gouache.js'
import { DULL } from './sea.js'
import { build, indexed, part, sweep, V } from './shapes.js'
import { cave, caveRing, colliders, floor, gems, MACHINE, random } from './world.js'

const { lerp } = MathUtils
const rand = random(101)
const range = (a, b) => a + rand() * (b - a)
const L = cave.length, R = cave.radius, SUN = shared.uSun.value, AXIS = V(cave.dx, 0, cave.dz), SIDE = V(-cave.dz, 0, cave.dx)
// A point by how far in it is, how far to the right of the middle and how high above it. The sand lies 2 below.
const inside = (along, side, up) => V(cave.x, cave.mouth.y + up, cave.z).addScaledVector(AXIS, along).addScaledVector(SIDE, side)
// The walls are not round: they swell and sink by this much.
const swell = (p) => (Math.sin(p.x * 0.7) * Math.cos(p.y * 0.9 + p.z * 0.3) + 0.5 * Math.sin(p.z * 1.3 + p.y)) * 0.6 + 0.16 * Math.sin(p.x * 2.3 + p.y * 1.9) * Math.cos(p.z * 2.1 - p.y)
const onWall = (along, turn, lift = 0) => { const p = caveRing(along, R, turn); return caveRing(along, R + swell(p) - lift, turn, p) }

// Its rock: slate in the shade and warm stone in the light, laid down in beds and eaten into pits, with turf where the light falls,
// rosy crusts and a few patches of rust. bare: 1 where no sun reaches.
const ROCKY = /* glsl */ `vec3 rocky(vec3 at, vec3 N, float light, float web, float bare) {
  float d = distance(cameraPosition, at), near = smoothstep(38.0, 12.0, d), broad = noise(at * 0.40 + 20.0);
  vec3 q = at * vec3(1.1, 1.8, 1.1) + broad * 2.0, r = at * vec3(3.9, 6.2, 3.9);
  // Relief: the same lumps looked up again a step closer to the sun. Where they rise toward it, the near side is in the shade.
  float mid = noise(q), fine = 0.5, dent = 0.5, tuft = 0.36;
  if (d < 90.0) light += (mid - noise(q + uSun * 0.45)) * 1.15 * smoothstep(90.0, 45.0, d);
  if (near > 0.0) {
    fine = mix(0.5, noise(r), near);
    dent = mix(0.5, noise(r + uSun * 0.45), near);
    if (bare < 1.0) tuft = mix(0.36, cells(at * vec3(5.2, 6.4, 5.2) + mid).x, smoothstep(22.0, 7.0, d));
    light += (smoothstep(0.12, 0.34, fine) - smoothstep(0.12, 0.34, dent)) * 0.30 + (fine - dent) * 0.42 - smoothstep(0.42, 0.64, tuft) * 0.10;
  }
  float bed = abs(fract(at.y * 0.5 + broad * 1.7 + at.x * 0.05) - 0.5), pit = 1.0 - smoothstep(0.13, 0.27, fine), brush = (mid - 0.5) * 0.55 + (fine - 0.5) * 0.45;
  light += (mid - 0.5) * 0.12 + web * 0.36 - pit * 0.16 - (1.0 - smoothstep(0.015, 0.07, bed)) * 0.14;
  vec3 c = washes(uRock, light) * mix(vec3(1.10, 0.98, 0.90), vec3(0.88, 1.0, 1.10), smoothstep(0.3, 0.7, broad));
  c = mix(c, washes(uRosy, light), smoothstep(0.64, 0.74, broad + brush * 0.6) * (0.9 - 0.5 * bare));
  c = mix(c, washes(uRust, light), smoothstep(0.24, 0.15, broad - brush * 0.5) * 0.9);
  // Turf has a nap: tufts that catch the light, bluer where it lies low.
  float turf = smoothstep(0.52, 0.66, N.y * 0.44 + (1.0 - broad) * 0.34 + brush * 1.1) * (1.0 - bare) * (1.0 - pit);
  if (bare == 1.0) return c;
  return mix(c, washes(uTurf, light - 0.10 + (fine - 0.5) * 0.5 + (0.36 - tuft) * 0.85) * mix(vec3(0.82, 0.98, 1.16), vec3(1.12, 1.03, 0.86), mid), turf);
}`
const stone = () => gouache({
  side: FrontSide,
  uniforms: celled,
  head: WASHES + CELLS + ROCKY,
  fixed: { uRock: tones('slate'), uTurf: tones('turf'), uRosy: tones('rosy'), uRust: tones('rust'), uLime: tones('sand') },
  paint: /* glsl */ `
    float inside = caveDark(vWorld);
    col = rocky(vWorld, N, light, web, inside);
    // What dripped for ages is smooth and pale, in rings and runs, with a drop at its end.
    if (vGrow > 0.0) {
      float run = noise(vec3(vWorld.x * 6.0, vWorld.y * 0.5, vWorld.z * 6.0)), ring = noise(vec3(vWorld.x, vWorld.y * 7.0, vWorld.z));
      vec3 drip = washes(uLime, light + (run - 0.5) * 0.55 + (ring - 0.5) * 0.45);
      col = mix(col, mix(drip, col * 1.3, 0.45 * step(0.62, ring)), smoothstep(0.02, 0.22, vGrow + (run - 0.5) * 0.2));
      col += 0.35 * smoothstep(0.90, 0.98, dot(N, normalize(normalize(cameraPosition - vWorld) + vec3(0.0, 0.7, 0.0)))) * uGemTone[0];
      glow = uPlankton * smoothstep(0.93, 0.99, vGrow) * 0.7;
    } else glow = colonies(vWorld * 1.3) * max(inside * 0.55, NIGHT * 0.5);
  `,
})

// The crack, in the frame of the sunbeam: u runs along it from -1 to 1, v across it. It winds, and closes at both ends.
const crack = (u, v) => [u * 1.95, v * (0.62 * (1 - u * u) ** 0.7 + 0.03) + 0.22 * Math.sin(u * 3)]
// Follows the sun from the machine up to the given distance from the axis of the cave.
function upTo(radius, a, b) {
  const p = V(0, 0, 0)
  let low = 0, high = 16
  for (let i = 0; i < 24; i++) {
    const s = (low + high) / 2
    p.copy(MACHINE).addScaledVector(lane[0], a).addScaledVector(lane[1], b).addScaledVector(SUN, s)
    const side = (p.x - cave.x) * SIDE.x + (p.z - cave.z) * SIDE.z, up = p.y - cave.mouth.y
    if (Math.hypot(side, up) < radius + swell(p)) low = s
    else high = s
  }
  return p
}

// Halfway up the crack.
export const skylight = upTo(R + 1.8, 0, 0)

// Its mouth in profile, from the outer wall around the rim to the inner one: how far in, and how far from the axis.
const RIM = [[-0.5, R + 3.6], [-1.6, R + 2.4], [-1.2, R + 0.9], [0, R], [1, R]]
const onShell = (along, r, a, p = V(0, 0, 0)) => { const k = swell(caveRing(along, r, a, p)); return caveRing(along + k * 0.4, r && r + k, a, p) }
// Outer wall, rim and inner wall, closed at the far end, without what lies buried in the sand. A few squares are left out of both walls
// and joined by the sides of the crack.
function shell() {
  const N = 28, SIDES = 56, wall = [[L + 7, 0], [L + 6.5, 4]]
  for (let i = 0; i <= N; i++) wall.push([lerp(L + 4, -0.5, i / N), R + 3.6 + (i === 0 ? -1.2 : 0)])
  wall.push(RIM[1], RIM[2])
  for (let i = 0; i <= N; i++) wall.push([lerp(0, L, i / N), R])
  wall.push([L + 1.5, R * 0.6], [L + 1.8, 0])
  const pos = [], index = [], buried = [], p = new Vector3(), OUT = 10, IN = 5 + N + 19, holes = [[OUT, 16], [IN, 15]]
  wall.forEach(([along, r], i) => {
    for (let j = 0; j < SIDES; j++) {
      onShell(along, r, (j / SIDES) * Math.PI * 2, p)
      pos.push(p.x, p.y, p.z)
      buried.push(p.y < floor(p.x, p.z) - 0.7)
    }
  })
  for (let i = 0; i < wall.length - 1; i++) for (let j = 0; j < SIDES; j++) {
    const q = i * SIDES + j, w = i * SIDES + ((j + 1) % SIDES)
    if ([q, w, q + SIDES, w + SIDES].every((k) => buried[k]) || holes.some(([row, from]) => i >= row && i < row + 4 && j >= from && j < from + 2)) continue
    index.push(q, w, q + SIDES, w, w + SIDES, q + SIDES)
  }
  // Around the opening, the same way for both walls. The outer one is numbered from the far end.
  const loop = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1]]
  const rings = [0, 1, 2, 3].map((k) => loop.map(([m, n], i) => {
    const [a, b] = crack(m / 2 - 1, n - 1), t = k / 3
    const at = upTo(R, a, b).lerp(upTo(R + 3.6, a, b), t).addScaledVector(lane[1], k % 3 ? 0.12 * Math.sin(i * 2.6 + k * 2) : 0)
    const id = k === 0 ? (IN + m) * SIDES + 15 + n : k === 3 ? (OUT + 4 - m) * SIDES + 16 + n : pos.length / 3
    at.toArray(pos, id * 3)
    return id
  }))
  for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) {
    const j = (i + 1) % 12, a = rings[k], b = rings[k + 1]
    index.push(a[i], b[i], a[j], a[j], b[i], b[j])
  }
  return build(pos, new Float32Array(pos.length / 3), index)
}

const solid = (c, r) => colliders.push({ c, r, small: true })
const underCrack = (along, side) => Math.abs(along - 19.8) < 2.9 && side > -3.2 && side < 0.2
const byMachine = (along, side) => along > 18.4 && along < 23.8 && side > -0.6
// Limestone: a cone that hangs or stands, ringed by every pause in the dripping. aGrow: 0 where it leaves the rock, 1 at the drop.
const spike = (foot, tip, r) => {
  const own = rand() * 6.28, bow = range(-0.1, 0.1) * r
  return sweep(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return foot.clone().lerp(tip, t).add(V(Math.sin(t * 5 + own) * bow, 0, Math.cos(t * 4 + own) * bow)) }),
    (t) => r * ((t < 0.05 ? 1.6 : (1 - t) ** 0.8 * (1 + 0.13 * Math.sin(t * 24 + own))) + 0.035), 8)
}
function limestone() {
  const parts = []
  for (let i = 0; i < 26; i++) {
    // Each big one has small ones around it.
    const along = range(1.2, L - 0.6), a = range(0.62, Math.PI - 0.62), side = Math.cos(a) * R
    if (underCrack(along, side)) continue
    for (let k = 0; k < 4; k++) {
      const at = Math.min(L, along + (k ? range(-0.9, 0.9) : 0)), foot = onWall(at, a + (k ? range(-0.12, 0.12) : 0), -0.25), room = foot.y - cave.mouth.y - 2.5
      const long = Math.min(room, k ? range(0.4, 1.2) : range(1.3, 2.9))
      if (long < 0.3) continue
      parts.push(spike(foot, foot.clone().add(V(0, -long - 0.25, 0)), k ? range(0.10, 0.2) : range(0.26, 0.42)))
      if (long > 1.3) for (const t of [0.4, 0.75]) solid(foot.clone().add(V(0, -long * t, 0)), 0.32)
    }
  }
  for (let i = 0; i < 30; i++) {
    const along = range(1.5, L), side = (i % 2 ? 1 : -1) * range(4.1, 5.9), tall = range(0.45, 1.9) * (Math.abs(side) - 2.6) / 3.3
    if (byMachine(along, side)) continue
    const foot = inside(along, side, -2.3)
    parts.push(spike(foot, foot.clone().add(V(0, tall + 0.3, 0)), 0.16 + tall * 0.17))
    if (tall > 0.7) solid(foot.clone().add(V(0, 0.3 + tall * 0.5, 0)), 0.42)
  }
  // Where one from above met one from below, a pillar.
  for (const [along, side, r] of [[5, -5, 0.6], [10.9, 4.95, 0.66], [15.6, -4.9, 0.7], [24.4, 4.7, 0.6]]) {
    const foot = inside(along, side, -2.4), top = inside(along, side * 0.97, Math.sqrt(R * R - side * side) + 1.7), own = rand() * 6.28
    for (const [from, to] of [[foot, top], [top, foot]]) parts.push(sweep(Array.from({ length: 9 }, (_, i) => from.clone().lerp(to, i / 15)),
      (t) => r * (0.42 + 0.9 * Math.abs(1 - t * 16 / 15) ** 2.2 + 0.05 * Math.sin(t * 21 + own)), 11, 0.5, 0.5))
    for (let t = 0.1; t < 1; t += 0.16) solid(foot.clone().lerp(top, t), r * 0.75)
  }
  return parts
}

// A six-sided crystal that stands on `at` along `way`, with a point that is never quite in the middle.
// aPart: its tone, plus how far across a face, up to 0.8. aGrow: 0 at the root, 1 at the point.
function shard(tone, at, way, long, r) {
  const u = V(0.31, 0.87, 0.4).cross(way).normalize(), v = way.clone().cross(u), turn = rand() * 6.28, high = long * range(0.7, 0.86), pos = [], grow = [], ids = []
  const corner = (i, y, k) => { const a = turn + i * 1.0472; return at.clone().addScaledVector(way, y).addScaledVector(u, Math.cos(a) * r * k).addScaledVector(v, Math.sin(a) * r * k) }
  const tip = at.clone().addScaledVector(way, long).addScaledVector(u, range(-0.35, 0.35) * r).addScaledVector(v, range(-0.35, 0.35) * r)
  const cut = Array.from({ length: 6 }, () => high * range(0.93, 1.07))
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, a = corner(i, -0.4, 0.8), b = corner(j, -0.4, 0.8), c = corner(i, cut[i], 1), d = corner(j, cut[j], 1)
    for (const [p, g, across] of [[a, 0, 0], [b, 0, 0.8], [c, 0.8, 0], [b, 0, 0.8], [d, 0.8, 0.8], [c, 0.8, 0], [c, 0.8, 0], [d, 0.8, 0.8], [tip, 1, 0.4]]) { pos.push(p.x, p.y, p.z); grow.push(g); ids.push(tone + across) }
  }
  const g = indexed(build(pos, grow, null))
  return part(0, g).setAttribute('aPart', new g.attributes.position.constructor(ids, 1))
}
function crystals() {
  const parts = [], a = V(0, 0, 0), b = V(0, 0, 0)
  // They lean away from each other, the tallest in the middle.
  const cluster = (at, up, tone, many, size) => {
    a.set(0.3, 0.2, 0.93).cross(up).normalize()
    b.copy(up).cross(a)
    for (let i = 0; i < many; i++) {
      const t = i * 2.39996, d = Math.sqrt(i / many), out = a.clone().multiplyScalar(Math.cos(t) * d).addScaledVector(b, Math.sin(t) * d), long = size * (1 - 0.5 * d) * range(0.85, 1.15)
      parts.push(shard(i % 5 === 4 ? (tone + 2) % 4 : tone, at.clone().addScaledVector(out, size * 0.36), up.clone().addScaledVector(out, 0.75).normalize(), long, 0.05 + long * range(0.085, 0.125)))
    }
  }
  const inward = (p, along) => p.clone().sub(inside(along, 0, 0)).normalize().negate()
  for (const [along, turn, tone, loose] of gems) {
    if (loose) continue
    const at = onWall(along, turn, -0.3), up = inward(at, along).lerp(V(0, 1, 0), turn < 0.5 || turn > 2.7 ? 0.35 : 0).normalize()
    cluster(at, up, tone, 13, 2.5)
    solid(at.clone().addScaledVector(up, 1.1), 0.8)
  }
  for (let i = 0; i < 20; i++) {
    const along = range(1.5, L - 1), turn = i % 3 ? (i % 2 ? range(-0.28, 0.5) : Math.PI - range(-0.28, 0.5)) : range(0.6, 2.5), side = Math.cos(turn) * R
    if (underCrack(along, side)) continue
    const at = onWall(along, turn, -0.25)
    cluster(at, inward(at, along), Math.floor(rand() * 4), 6, range(0.9, 1.4))
  }
  // At the far end they open like a peacock's tail behind the machine, under a crown that hangs from the wall.
  for (let i = 0; i < 34; i++) {
    const row = i % 3, lean = lerp(-1.45, 1.45, (i + 0.5) / 34) + range(-0.05, 0.05), long = (4.6 - 1.5 * Math.abs(lean)) * [1, 0.72, 0.46][row] * range(0.88, 1.1)
    const way = AXIS.clone().multiplyScalar(-0.10 - 0.24 * row).addScaledVector(SIDE, Math.sin(lean)).add(V(0, Math.cos(lean), 0)).normalize()
    parts.push(shard([0, 2, 1][row], inside(L + 0.9 - row * 0.35, -0.7 + Math.sin(lean) * 0.7, -2), way, long, 0.1 + long * range(0.075, 0.1)))
  }
  for (const [turn, tone] of [[0.45, 2], [1.15, 1], [2.0, 2], [2.7, 3]]) cluster(inside(L + 0.7, Math.cos(turn) * 5, Math.sin(turn) * 5), AXIS.clone().multiplyScalar(-0.7).addScaledVector(SIDE, -Math.cos(turn)).add(V(0, -Math.sin(turn), 0)).normalize(), tone, 9, 1.7)
  return parts
}
// Sticky threads with a bead of light every so often, hung in curtains. aPart 9.
function threads() {
  const parts = []
  for (let c = 0; c < 17; c++) {
    const along = range(2.5, L - 1.5), turn = range(0.85, Math.PI - 0.85)
    if (underCrack(along, Math.cos(turn) * R)) continue
    for (let i = 0; i < 9; i++) {
      const top = onWall(Math.min(L, along + range(-1.1, 1.1)), turn + range(-0.16, 0.16), -0.1), long = Math.min(top.y - cave.mouth.y - 1, range(0.7, 2.7))
      parts.push(part(9, sweep(Array.from({ length: 15 }, (_, k) => top.clone().add(V(0, -long * (k / 14), 0))), (t) => (Math.round(t * 14) % 2 ? 0.034 - 0.012 * t : 0.005), 3)))
    }
  }
  return parts
}
const garden = () => Object.assign(new Mesh(mergeGeometries([...crystals(), ...threads()]), gouache({
  side: FrontSide,
  fixed: { uGems: { value: GEMS } },
  vertexHead: 'attribute float aPart; varying float vRaw;',
  // The threads hang still, and part in front of whoever swims through them.
  move: /* glsl */ `
    vRaw = aPart;
    if (aPart > 8.5) {
      vec3 off = p - uFish;
      float loose = aGrow * aGrow, near = length(off);
      p.xz += (vec2(sin(uTime * 0.7 + p.x * 1.7), cos(uTime * 0.6 + p.z * 1.7)) * 0.07 * uSway + off.xz / (near + 0.01) * 0.9 * (1.0 - smoothstep(0.2, 2.6, near))) * loose;
    }
  `,
  head: 'varying float vRaw;',
  paint: /* glsl */ `
    if (vRaw > 8.5) {
      float bead = smoothstep(0.30, 0.12, abs(fract(vGrow * 7.0) - 0.5));
      col = uPlankton * 0.35;
      glow = uPlankton * mix(0.16, 1.0, bead) * (0.60 + 0.40 * sin(uTime * 0.8 - dot(vWorld, vec3(0.9, 0.5, 0.7)) + floor(vGrow * 7.0)));
    } else {
      float kind = floor(vRaw + 0.01), rim = smoothstep(0.80, 0.98, abs((vRaw - kind) * 2.5 - 1.0));
      vec3 eye = normalize(cameraPosition - vWorld), tone = uGems[int(kind)];
      // No two faces take the light alike. Behind them, veils and flaws at two depths.
      float face = 0.5 + 0.5 * sin(dot(N, vec3(12.9, 7.2, 5.1))), side = 1.0 - abs(dot(N, eye));
      float veil = noise((vWorld - eye * 0.55) * 1.9), flaw = smoothstep(0.05, 0.0, abs(noise((vWorld - eye * 0.25) * 3.7 + 7.0) - 0.5));
      col = mix(tone * tone * 0.45, tone, 0.12 + 0.42 * face + 0.30 * side);
      col = mix(col, vec3(1.0), 0.30 * rim + 0.18 * flaw);
      float root = 1.0 - vGrow;
      glow = tone * (0.07 + 0.42 * root * root + 0.24 * smoothstep(0.45, 0.75, veil) + 0.18 * flaw + 0.26 * rim + 0.16 * face * side) * (0.85 + 0.15 * sin(uTime * 0.6 + vWorld.x));
      // A glint that jumps from face to face as the visitor swims by.
      glow += mix(tone, vec3(1.0), 0.7) * 0.8 * smoothstep(0.965, 1.0, sin(dot(N, eye) * 23.0 + face * 40.0)) * smoothstep(0.2, 0.7, vGrow);
    }
  `,
})), { name: 'crystals', userData: { noShade: true } })

// The sun that falls through the crack: a hollow shaft, brightest where one looks through most of it.
function sunbeam() {
  const pos = [], index = [], A = 26, T = 8
  for (let k = 0; k <= T; k++) for (let i = 0; i <= A; i++) {
    const t = (i / A) * 6.28318, down = k / T, [, mid] = crack(Math.cos(t) * 0.96, 0), a = Math.cos(t) * lerp(1.8, 2.2, down), b = Math.sin(t) * lerp(0.5, 0.95, down) + mid
    const p = V(0, 0, 0).copy(MACHINE).addScaledVector(lane[0], a).addScaledVector(lane[1], b)
    p.addScaledVector(SUN, lerp(7.6, (cave.mouth.y - 2.1 - p.y) / SUN.y, down))
    pos.push(p.x, p.y, p.z)
    if (k < T && i < A) { const q = k * (A + 1) + i; index.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1) }
  }
  const mesh = new Mesh(build(pos, Array.from({ length: pos.length / 3 }, (_, i) => Math.floor(i / (A + 1)) / T), index), new ShaderMaterial({
    ...DULL, blendDst: OneFactor, side: DoubleSide, ...wired, uniforms: { ...wired.uniforms, ...celled },
    vertexShader: 'attribute float aGrow; varying float vDown; varying vec3 vWorld; varying vec3 vN; void main() { vDown = aGrow; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${common} ${CELLS} varying float vDown; varying vec3 vWorld; varying vec3 vN; void main() {
      vec3 v = vWorld - uMachine, eye = cameraPosition - vWorld;
      float far = length(eye), a = dot(v, uLane[0]), b = dot(v, uLane[1]);
      // Finer shafts inside it open and close with the waves above.
      float brush = noise(vec3(a * 1.7, b * 1.7, uTime * 0.16)) * 0.55 + noise(vec3(a * 5.5, b * 5.5, uTime * 0.26 + 9.0)) * 0.45;
      float body = pow(abs(dot(normalize(vN), eye / far)), 1.6) * smoothstep(0.28, 0.68, brush) * mix(1.0, 0.30, vDown) * smoothstep(1.0, 0.86, vDown);
      vec2 mote = cells(vWorld * 1.6 + vec3(0.0, uTime * 0.05, 0.0));
      body += (1.0 - smoothstep(0.03, 0.07, mote.x)) * step(0.5, mote.y) * 0.5;
      gl_FragColor = vec4(mix(vec3(0.35, 0.55, 0.95), mix(uWater[2], vec3(1.0, 0.96, 0.82), 0.6), uSunny), body * (0.16 + 0.30 * uSunny) * smoothstep(0.6, 3.0, far) * clearness(vWorld).g * (1.0 - uMurk));
      #include <colorspace_fragment>
    }`,
  }))
  return Object.assign(mesh, { name: 'sunbeam', userData: { noShade: true } })
}

// A spot on the lip of the mouth, the way out of the rock there and the way from the middle of the opening. t: 0 on its outer wall, 1 just inside.
export function lip(t, turn) {
  const k = Math.min(3, Math.floor(t * 4)), spot = (a) => onShell(...RIM[k], a).lerp(onShell(...RIM[k + 1], a), t * 4 - k)
  const at = spot(turn), along = onShell(...RIM[k + 1], turn).sub(onShell(...RIM[k], turn)), up = spot(turn + 0.05).sub(spot(turn - 0.05)).cross(along).normalize()
  return { at: at.addScaledVector(up, -0.06), up, out: caveRing(0, 1, turn).sub(cave.mouth) }
}
export const createCave = () => [Object.assign(new Mesh(mergeGeometries([shell(), ...limestone()]), stone()), { name: 'cave' }), garden(), sunbeam()]
