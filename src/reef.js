import {
  Box3, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Frustum, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry,
  MathUtils, Matrix4, Mesh, PlaneGeometry, Quaternion, Sphere, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { build, lathe, sweep, V, withGrow } from './shapes.js'
import { gouache, tones } from './gouache.js'
import { arches, BONES, cave, caveDark, caveRing, chimneys, colliders, current, DEN, edge, EDGE, floor, inShip, mounds, NAME_Z, pathX, random, rockiness, SECRETS, SHIP, ship, STATION, TEMPLE, WIDE } from './world.js'

const { lerp, smoothstep } = MathUtils
const rand = random(29)
const range = (a, b) => a + rand() * (b - a)
const UP = new Vector3(0, 1, 0)
// A second dice for what was planted later, so the reef people know keeps its layout.
const late = random(61)
const among = (a, b) => a + late() * (b - a)

export function lumpy(geometry, amount) {
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  const g = mergeVertices(geometry, 1e-3)
  const p = g.attributes.position
  const shift = rand() * 50
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = Math.sin(x * 1.1 + shift) * Math.cos(y * 1.4 + shift) + 0.5 * Math.sin(z * 2.1 + x + shift)
    p.setXYZ(i, x + k * amount, y + k * amount * 0.7, z - k * amount)
  }
  g.computeVertexNormals()
  return withGrow(g, () => 0)
}

function staghorn() {
  const parts = []
  const DEPTH = 4
  const grow = (from, dir, length, radius, level) => {
    const bend = new Vector3(range(-1, 1), range(0, 0.8), range(-1, 1)).multiplyScalar(length * 0.16)
    const to = from.clone().addScaledVector(dir, length)
    const mid = from.clone().lerp(to, 0.5).add(bend)
    const last = level === DEPTH
    const end = to.clone().addScaledVector(dir, radius * 0.7)
    // One bent branch with a round tip, not a stack of prisms.
    const line = new CatmullRomCurve3([from, mid, to]).getPoints(5)
    parts.push(sweep([...line, to.clone().lerp(end, 0.6), end], (t) => radius * (t > 0.99 ? 0.08 : t > 0.8 ? 0.55 : lerp(1.05, 0.78, t) + 0.05 * Math.sin(t * 19 + level)), level < 3 ? 8 : 6, (level - 1) / DEPTH, level / DEPTH))
    if (last) return
    const n = level === 1 ? 4 : rand() < 0.45 ? 3 : 2
    const spin = rand() * 6.28
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * 6.28
      const next = dir.clone().multiplyScalar(0.75).add(new Vector3(Math.cos(a), 0.45, Math.sin(a)).multiplyScalar(0.72)).normalize()
      grow(to, next, length * range(0.68, 0.88), radius * 0.72, level + 1)
    }
  }
  grow(new Vector3(0, -0.2, 0), UP.clone(), 0.6, 0.17, 1)
  return mergeGeometries(parts)
}
const brain = () => {
  const g = lumpy(new IcosahedronGeometry(1, 9), 0.05)
  return withGrow(g.scale(1, 0.72, 1), (x, y) => y)
}
function sponges() {
  const parts = []
  for (let i = 0; i < 6; i++) {
    const h = range(0.8, 2.3), r = range(0.2, 0.32)
    const g = new LatheGeometry([[r * 0.6, -0.2], [r * 0.85, h * 0.4], [r, h * 0.85], [r * 1.15, h], [r * 0.9, h + 0.05], [r * 0.7, h * 0.9], [r * 0.5, h * 0.4], [0, h * 0.35]].map(([x, y]) => new Vector2(x, y)), 12)
    const a = (i / 6) * 6.28, d = i ? 0.42 : 0
    g.rotateZ(-Math.cos(a) * d * 0.5).rotateX(Math.sin(a) * d * 0.5).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
    parts.push(withGrow(g, (x, y) => Math.max(0, y / (h + 0.05))))
  }
  return mergeGeometries(parts)
}
function plate(low, wide, turn) {
  const g = lathe([[0.32, -0.3], [0.2, 0.4], [0.3, 0.8], [1.1, 1.05], [1.75, 1.18], [1.8, 1.25], [1.7, 1.28], [0.9, 1.2], [0, 1.16]], 40)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x) + turn
    const k = (1 + 0.1 * Math.sin(a * 5) * r * 0.6 + 0.05 * Math.sin(a * 13) * r * 0.6) * wide
    p.setXYZ(i, x * k, p.getY(i) * lerp(1, wide, 0.4) + Math.sin(a * 3) * r * r * 0.03 + low, z * k)
  }
  g.computeVertexNormals()
  return withGrow(g, (x, y, z) => Math.min(1, Math.hypot(x, z) / (1.8 * wide)))
}
// Two storeys, the upper one off centre.
const table = () => mergeGeometries([plate(0, 1, 0), plate(0.62, 0.56, 2).translate(0.5, 0, -0.35)])
function anemone() {
  const parts = [lathe([[0.62, -0.25], [0.5, 0.1], [0.58, 0.3], [0.45, 0.36], [0, 0.34]], 18)]
  parts[0] = withGrow(parts[0], () => 0)
  for (let i = 0; i < 52; i++) {
    const k = Math.sqrt((i + 0.5) / 52), a = i * 2.39996
    const out = new Vector3(Math.cos(a), 0, Math.sin(a))
    const h = range(0.75, 1.1) * lerp(1.1, 0.8, k)
    const path = [0, 0.25, 0.5, 0.75, 0.94, 1].map((t) =>
      out.clone().multiplyScalar(0.5 * k + t * t * k * 0.62).setY(0.3 + h * (t - 0.32 * k * t * t)))
    parts.push(sweep(path, (t) => (t > 0.99 ? 0.01 : 0.055 + 0.028 * smoothstep(t, 0.6, 0.95)), 5))
  }
  return mergeGeometries(parts)
}
function ribbon(height, width, segments, wave) {
  const pos = [], grow = [], index = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const w = width * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * (1 + 0.22 * Math.sin(i * 2.1))
    const x = Math.sin(t * 5) * wave
    // A raised midrib gives the blade a lit side and a shaded side.
    pos.push(x - w, t * height, 0, x, t * height, w * 0.45, x + w, t * height, 0)
    grow.push(t, t, t)
    if (i < segments) {
      const a = i * 3
      for (const j of [0, 1]) index.push(a + j, a + j + 1, a + j + 3, a + j + 1, a + j + 4, a + j + 3)
    }
  }
  return build(pos, grow, index)
}
const clump = (n, spread, make) => mergeGeometries(Array.from({ length: n }, (_, i) =>
  make(i).rotateY(rand() * 6.28).translate(range(-spread, spread), -0.1, range(-spread, spread))))
const fan = () => {
  const g = new PlaneGeometry(2.6, 2.4, 10, 10).translate(0, 1.15, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.6) * 0.16 * p.getY(i))
  g.computeVertexNormals()
  return withGrow(g, (x, y) => MathUtils.clamp(y / 2.3, 0, 1))
}

// Red algae: flat fronds that keep forking.
function bush() {
  const pos = [], grow = [], index = []
  const blade = (x, y, z, a, turn, size, level) => {
    const tx = x + Math.sin(a) * Math.cos(turn) * size, ty = y + Math.cos(a) * size, tz = z + Math.sin(a) * Math.sin(turn) * size
    const w = 0.1 - level * 0.014, i = pos.length / 3, sx = Math.cos(turn) * w, sz = Math.sin(turn) * w
    pos.push(x - sx, y, z - sz, x + sx, y, z + sz, tx - sx, ty, tz - sz, tx + sx, ty, tz + sz)
    grow.push(level / 4, level / 4, (level + 1) / 4, (level + 1) / 4)
    index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    if (level < 3) for (const s of [-1, 1]) blade(tx, ty, tz, a * 0.7 + s * range(0.3, 0.55), turn + range(-0.3, 0.3), size * range(0.7, 0.9), level + 1)
  }
  for (let i = 0; i < 7; i++) blade(range(-0.2, 0.2), -0.1, range(-0.2, 0.2), range(-0.5, 0.5), rand() * 6.28, range(0.34, 0.5), 0)
  return build(pos, grow, index)
}
// Ruffled leaves around a centre: sea lettuce when soft, cabbage coral when stiff.
const ruffle = (n, tall, open, waves) => () => mergeGeometries(Array.from({ length: n }, (_, i) => {
  const pos = [], grow = [], index = [], A = 24, R = 6, turn = i * 2.4, lean = open * (0.4 + (i / n) * 0.9), wide = range(0.8, 1.2)
  for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
    const t = r / R, k = (a / A - 0.5) * 2
    const x = k * wide * t * (1 - 0.25 * k * k * t), out = t * lean + 0.1 + Math.sin((a / A) * 9 * waves + i) * 0.15 * t * t
    pos.push(x * Math.cos(turn) - out * Math.sin(turn), tall * t * (1 - 0.28 * k * k) - 0.08, x * Math.sin(turn) + out * Math.cos(turn))
    grow.push(t)
    if (r < R && a < A) { const q = r * (A + 1) + a, w = q + A + 1; index.push(q, w, q + 1, q + 1, w, w + 1) }
  }
  return build(pos, grow, index)
}))
function whips() {
  return mergeGeometries(Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4, h = range(1.6, 3.2), d = range(0.35, 0.9)
    const path = [0, 0.3, 0.6, 0.85, 1].map((t) => new Vector3(Math.cos(a) * d * t ** 1.6, h * t - 0.15, Math.sin(a) * d * t ** 1.6))
    return sweep(path, (t) => 0.055 * (1 - 0.45 * t), 5)
  }))
}
// Feather worms: a tube with a two-storey crown that ducks when the fish comes near.
const worms = () => mergeGeometries(Array.from({ length: 5 }, (_, i) => {
  const a = i * 2.4, d = i ? range(0.25, 0.5) : 0, h = range(0.35, 0.7), r = range(0.2, 0.3)
  const crown = [[0.045, -0.2], [0.05, h], [r, h + 0.2], [r * 0.25, h + 0.17], [r * 0.7, h + 0.38], [0.02, h + 0.34], [0, h + 0.5]]
  const g = new LatheGeometry(crown.map(([x, y]) => new Vector2(x, y)), 12)
  return withGrow(g, (x, y) => (y > h + 0.05 ? 1 : 0)).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
}))
// Low crust of polyps that spreads over the rock.
const crust = () => mergeGeometries(Array.from({ length: 11 }, (_, i) => {
  const a = i * 2.4, d = 0.24 * Math.sqrt(i), r = range(0.14, 0.24)
  return withGrow(new SphereGeometry(r, 12, 6, 0, 6.2832, 0, 1.75).translate(Math.cos(a) * d, 0.02, Math.sin(a) * d), (x, y) => y / r)
}))
function starfish() {
  const pos = [0, 0.16, 0], grow = [0], index = []
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 6.2832, far = [1, 0.62, 0.36, 0.62][i % 4]
    pos.push(Math.cos(a) * far * 0.5, 0.1, Math.sin(a) * far * 0.5, Math.cos(a) * far * 0.6, -0.02, Math.sin(a) * far * 0.6)
    grow.push(0.5, 1)
    const q = 1 + i * 2, w = 1 + ((i + 1) % 20) * 2
    index.push(0, w, q, q, w, q + 1, w, w + 1, q + 1)
  }
  return build(pos, grow, index)
}
const urchin = () => mergeGeometries([
  withGrow(mergeVertices(new IcosahedronGeometry(0.24, 2).translate(0, 0.16, 0)), () => 0),
  ...Array.from({ length: 46 }, (_, i) => {
    const y = 1 - (i / 46) * 1.25, a = i * 2.4, k = Math.sqrt(1 - y * y), dir = new Vector3(Math.cos(a) * k, y, Math.sin(a) * k)
    return sweep([dir.clone().multiplyScalar(0.2), dir.clone().multiplyScalar(range(0.5, 0.72))].map((p) => p.setY(p.y + 0.16)), (t) => 0.026 * (1.1 - t), 3)
  }),
])

// Paint. kin: tones that some colonies of the species wear instead, and how many. thin: how much sun shines through.
// tip: tone the piece blends to as it grows. lit: colour it gives off at night, and where on the piece. deep: glows by day too, down where the sun does not reach.
export const painted = (body, tip, { lit, kin = [body, 0], thin = 0, where = 'tip', flex = 0, extra = '', tipAt = 0.55, vertexHead = '', move = '', deep = false }) => gouache({
  flex, vertexHead, move,
  fixed: { uBody: tones(body), uKin: tones(kin[0]), uTip: tones(tip), uLit: { value: new Color(lit) } },
  paint: /* glsl */ `
    // Plants dissolve before they can cover the lens.
    if (distance(cameraPosition, vWorld) < 1.4 + 2.2 * noise(vWorld * 3.0)) discard;
    light += (vSeed - 0.5) * 0.12 + web * 0.4 + (vGrow - 0.4) * 0.16;
    light += (noise(vWorld * vec3(3.0, 7.0, 3.0)) - 0.5) * 0.16;
    float near = smoothstep(24.0, 9.0, distance(cameraPosition, vWorld));
    // Cups of the polyps, or veins on what is soft.
    if (near > 0.0) {
      float cup = noise(vObj * 21.0 + vSeed * 9.0);
      light += near * (0.17 * edge(0.64, cup) - 0.10 * (1.0 - edge(0.26, cup)));
    }
    float tip = edge(${tipAt.toFixed(2)}, vGrow + (noise(vWorld * 5.0) - 0.5) * 0.22);
    // Less light reaches down between the branches.
    light -= 0.2 * (1.0 - smoothstep(0.0, 0.45, vGrow));
    ${thin ? `light += ${thin.toFixed(2)} * uSunny * max(0.0, dot(normalize(vWorld - cameraPosition), uSun) + 0.35) * vGrow;` : ''}
    ${extra}
    vec3 base = ${kin[1] ? `fract(vSeed * 13.7) < ${kin[1].toFixed(2)} ? threeTones(uKin, light) : ` : ''}threeTones(uBody, light);
    // No two colonies mix the paint quite the same.
    base *= 1.0 + (fract(vSeed * 29.3) - 0.5) * vec3(0.16, 0.10, -0.12);
    // Cool and deep at the foot, warm toward the light; and each corner of the bay leans to a hue of its own.
    base *= mix(vec3(0.80, 0.82, 1.04), vec3(1.10, 1.04, 0.95), smoothstep(0.0, 0.8, vGrow));
    base *= 1.0 + sin(vWorld.x * 0.09 + 2.0 * sin(vWorld.z * 0.05)) * vec3(0.10, -0.03, -0.08);
    col = mix(base, threeTones(uTip, light), tip);
    glow = ${deep ? 'uLit * (0.6 + 0.4 * sin(uTime * 0.8 + vSeed * 40.0 + vGrow * 3.0)) * smoothstep(-20.0, -29.0, vWorld.y)' : 'alive(uLit, vWorld)'} * max(${where}, 0.09);
    ${body === 'moss' ? '' : 'glow = max(glow, sparks(vObj * 6.0, vWorld));'}
  `,
})

// Soft coral: a pale trunk whose branches end in clouds of polyps.
function cloud() {
  const parts = [], puff = (at, r) => parts.push(withGrow(mergeVertices(new IcosahedronGeometry(r, 1).translate(at.x, at.y, at.z).deleteAttribute('normal').deleteAttribute('uv')), () => 1))
  parts.push(sweep([V(0, -0.2, 0), V(0.04, 0.5, 0), V(0, 1.1, 0.03)], (t) => 0.17 - t * 0.09, 7, 0, 0.4))
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 0.45 + i * 0.085, d = 0.62 - i * 0.045
    const tip = V(Math.cos(a) * d, y + 0.34, Math.sin(a) * d)
    parts.push(sweep([V(0, y, 0), V(tip.x * 0.6, y + 0.1, tip.z * 0.6), tip], (t) => 0.06 - t * 0.025, 4, 0.2, 0.6))
    for (let k = 0; k < 3; k++) puff(tip.clone().add(V(range(-0.14, 0.14), range(-0.06, 0.14), range(-0.14, 0.14))), range(0.11, 0.18))
  }
  puff(V(0, 1.3, 0), 0.22)
  for (const g of parts) g.computeVertexNormals()
  return mergeGeometries(parts)
}
// Pillar coral: blunt fingers of uneven height.
const pillars = () => mergeGeometries(Array.from({ length: 8 }, (_, i) => {
  const a = i * 2.4, d = 0.23 * Math.sqrt(i), h = range(1.1, 2.1) * (1 - d * 0.6), r = range(0.15, 0.21)
  const foot = V(Math.cos(a) * d, -0.2, Math.sin(a) * d), top = V(Math.cos(a) * d * 1.7, h, Math.sin(a) * d * 1.7)
  return sweep([0, 0.25, 0.5, 0.75, 0.9, 0.97, 1].map((t) => foot.clone().lerp(top, t)), (t) => r * (t > 0.99 ? 0.05 : t > 0.96 ? 0.62 : t > 0.85 ? 0.95 : 0.85 + 0.15 * Math.sin(t * 14 + i)), 8)
}))
// Pebbles and broken coral, so the sand is never empty.
const rubble = () => mergeGeometries(Array.from({ length: 7 }, (_, i) => {
  const a = i * 2.4, d = 0.3 * Math.sqrt(i) * range(0.8, 1.5), r = range(0.06, 0.17)
  return withGrow(mergeVertices(new IcosahedronGeometry(r, 1).deleteAttribute('normal').deleteAttribute('uv')).scale(range(0.9, 1.5), range(0.7, 1), 1).rotateY(a), (x, y) => 0.4 + y / r * 0.3)
    .translate(Math.cos(a) * d, r * 0.75, Math.sin(a) * d)
}).map((g) => (g.computeVertexNormals(), g)))

// The deep past the ship. Lantern coral: thin stalks that carry lights.
const lantern = () => mergeGeometries(Array.from({ length: 6 }, (_, i) => {
  const a = i * 2.4, h = among(1.3, 3), d = among(0.3, 0.8), at = (t) => V(Math.cos(a) * d * t ** 1.5, h * t - 0.15, Math.sin(a) * d * t ** 1.5)
  return mergeGeometries([
    sweep([0, 0.35, 0.7, 1].map(at), (t) => 0.045 - t * 0.015, 5, 0, 0.5),
    ...[0.5, 0.68, 0.85, 1].map((t, k) => { const p = at(t), r = 0.07 + 0.05 * t, s = k % 2 ? 0.1 : -0.1; return withGrow(new SphereGeometry(r, 7, 5).scale(1, 1.35, 1).translate(p.x + (t < 1 ? s : 0), p.y, p.z + (t < 1 ? s * 0.6 : 0)), () => 1) }),
  ])
}))
// Giant tube worms, white tubes with a red plume, crowded around the warm chimneys.
const tubes = () => mergeGeometries(Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.4, d = 0.17 * Math.sqrt(i), h = among(1, 2.4) * (1 - d * 0.5), x = Math.cos(a) * d, z = Math.sin(a) * d
  return mergeGeometries([
    sweep([V(x, -0.2, z), V(x * 1.5, h * 0.55, z * 1.5), V(x * 1.9, h, z * 1.9)], (t) => 0.075 + t * 0.025, 7, 0, 0.6),
    sweep([V(x * 1.9, h, z * 1.9), V(x * 2.1, h + 0.16, z * 2.1), V(x * 2.4, h + 0.4, z * 2.4), V(x * 2.5, h + 0.5, z * 2.5)], (t) => (t > 0.9 ? 0.02 : 0.07 + 0.07 * Math.sin(t * 3.4)), 7, 0.8, 1),
  ])
}))
// Glass sponge: a vase of lace.
const glass = () => mergeGeometries(Array.from({ length: 3 }, (_, i) => {
  const a = i * 2.1, h = among(1, 2.1), r = among(0.22, 0.34), d = i ? 0.45 : 0
  return withGrow(lathe([[r * 0.3, -0.2], [r * 0.5, h * 0.2], [r, h * 0.6], [r * 0.9, h * 0.85], [r * 1.25, h]], 16), (x, y) => Math.max(0, y / h)).rotateZ(-Math.cos(a) * d * 0.5).rotateX(Math.sin(a) * d * 0.5).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
}))

// n: how many, over the first rocks and the sand between them. ship: more on the wreck.
// rim: more wherever the bay is emptiest, its outer rocks included. deep: the same past the ship.
const KINDS = {
  staghorn: { far: 0.2, make: staghorn, n: 125, size: [0.9, 1.9], paint: () => painted('coral', 'peach', { lit: '#4FF0C4', kin: ['azure', 0.22], tipAt: 0.86 }), solid: [1.1, 0.75] },
  brain: { far: 0.3, make: brain, n: 48, size: [0.6, 1.7], solid: [0.1, 0.9], paint: () => painted('moss', 'moss', { lit: '#4DFF9A', where: '1.0 - edge(0.055, maze)',
    extra: 'float maze = abs(noise(vObj * 6.5 + vSeed * 9.0) - 0.5); light -= 0.34 * (1.0 - edge(0.055, maze));',
  }) },
  sponges: { far: 0.24, make: sponges, n: 64, ship: 5, size: [0.7, 1.5], paint: () => painted('peach', 'foam', { lit: '#FF8FB0', kin: ['anemone', 0.4], extra: 'light -= 0.16 * (1.0 - edge(0.1, abs(fract(atan(vNormalW.x, vNormalW.z) * 2.6) - 0.5)));', tipAt: 0.93 }), solid: [1, 0.6] },
  table: { far: 0.3, make: table, n: 44, size: [0.8, 1.7], paint: () => painted('lagoon', 'foam', { lit: '#55B8FF', kin: ['peach', 0.4], tipAt: 0.95, extra: /* glsl */ `
    // Growth rings and the cups of the polyps.
    float turn = length(vObj.xz) + (noise(vObj * 2.4 + vSeed * 9.0) - 0.5) * 0.35;
    light -= 0.2 * (1.0 - edge(0.09, abs(fract(turn * 3.4) - 0.5)));
    light += 0.16 * edge(0.62, noise(vObj * 13.0)) - 0.04;` }) },
  anemone: { far: 0.2, make: anemone, n: 70, ship: 5, size: [0.8, 1.6], paint: () => painted('anemone', 'foam', { lit: '#6BFFD0', kin: ['lagoon', 0.35], tipAt: 0.92, flex: 0.45 }) },
  fan: { make: fan, n: 74, ship: 6, size: [0.8, 1.7], paint: () => painted('wine', 'coral', { lit: '#FF6F86', kin: ['ruby', 0.45], thin: 0.4, where: 'max(tip, (1.0 - edge(0.07, veins)) * 0.5)', tipAt: 0.95, flex: 0.3, extra: /* glsl */ `
    vec2 q = vObj.xy;
    float r = length(q * vec2(1.0, 0.95)), a = atan(q.x, q.y + 0.12);
    float rim = 1.95 + 0.3 * noise(vec3(a * 3.5, vSeed * 40.0, 0.0)) - abs(a) * 0.45;
    float wobble = (noise(vec3(q * 3.0, vSeed * 9.0)) - 0.5) * 0.9;
    float veins = abs(fract(a * 4.5 * (r > 0.9 ? 2.0 : 1.0) + wobble) - 0.5);
    float mesh = abs(fract(r * 6.0 + wobble * 2.0) - 0.5);
    if (r > rim || (veins > 0.17 && mesh > 0.12)) discard;
    tip = edge(rim - 0.14, r);` }) },
  kelp: { make: () => clump(5, 0.7, () => ribbon(range(5, 8.5), 0.26, 22, 0.35)), n: 108, size: [0.7, 1.3], paint: () => painted('moss', 'moss', { lit: '#46D890', kin: ['lime', 0.25], thin: 0.45, where: 'smoothstep(0.55, 0.95, fract(vGrow * 5.0 - uTime * 0.16 + vSeed)) * (0.35 + 0.65 * edge(0.55, N.y * 0.5 + 0.5))', flex: 1.5 }) },
  grass: { make: () => clump(9, 0.5, () => ribbon(range(0.6, 1.4), 0.05, 5, 0.08)), n: 1500, light: true, size: [0.8, 1.6], paint: () => painted('moss', 'moss', { lit: '#5FE8A0', kin: ['lime', 0.3], thin: 0.35, where: 'edge(0.8, vGrow) * 0.6', flex: 0.35 }) },
  bush: { make: bush, n: 230, patch: [7, 2.2], ship: 16, light: true, size: [0.8, 1.7], paint: () => painted('ruby', 'coral', { lit: '#FF6A78', thin: 0.4, where: 'tip * 0.6', flex: 0.5, tipAt: 0.8 }) },
  lettuce: { far: 0.22, make: ruffle(6, 0.75, 0.55, 2.3), n: 190, patch: [6, 1.8], ship: 16, light: true, size: [0.6, 1.3], paint: () => painted('lime', 'lime', { lit: '#8CFF9A', thin: 0.35, where: 'edge(0.9, vGrow)', flex: 0.3 }) },
  cabbage: { far: 0.24, make: ruffle(9, 0.8, 1.1, 1.4), n: 70, patch: [3, 2.6], ship: 4, size: [0.9, 1.9], solid: [0.4, 0.7], paint: () => painted('peach', 'foam', { lit: '#5AC8FF', kin: ['lagoon', 0.45], thin: 0.25, tipAt: 0.9 }) },
  whips: { far: 0.2, make: whips, n: 84, patch: [4, 2.4], ship: 7, size: [0.7, 1.3], paint: () => painted('coral', 'peach', { lit: '#FF9A6B', kin: ['ruby', 0.4], flex: 0.55, tipAt: 0.93 }) },
  worms: { far: 0.17, make: worms, n: 120, patch: [5, 1.5], ship: 6, light: true, size: [0.8, 1.5], paint: () => painted('ruby', 'foam', { lit: '#7FE8FF',
    move: 'p.y -= aGrow * 0.42 * (1.0 - smoothstep(1.8, 3.6, distance(instanceMatrix[3].xyz, uFish))); p.xz = mix(p.xz, p.xz * 0.75, 1.0 - smoothstep(1.8, 3.6, distance(instanceMatrix[3].xyz, uFish)));',
    extra: 'tip *= step(0.5, fract(vObj.y * 9.0)) * step(0.5, vGrow);',
  }) },
  crust: { far: 0.14, make: crust, n: 260, patch: [6, 2], ship: 14, light: true, size: [0.8, 2.1], paint: () => painted('anemone', 'foam', { lit: '#FF86B4', where: 'edge(0.86, vGrow)',
    // Each patch keeps one of three colours.
    extra: 'float hue = fract(vSeed * 7.0); light += 0.06; tip = hue < 0.33 ? 1.0 : edge(0.93, vGrow);',
  }) },
  starfish: { make: starfish, n: 46, patch: [2, 4], ship: 4, size: [0.8, 1.5], paint: () => painted('coral', 'peach', { lit: '#5FB4FF', extra: 'tip = 1.0 - edge(0.07, abs(length(fract(vObj.xz * 5.0) - 0.5) - 0.02) * 0.6 + vGrow * 0.05);' }) },
  urchin: { far: 0.16, make: urchin, n: 60, patch: [3, 1.6], ship: 4, size: [0.7, 1.4], paint: () => painted('wine', 'coral', { lit: '#4F8BFF', tipAt: 0.97 }) },
  // New species go last: the ones above keep their places.
  cloud: { far: 0.22, make: cloud, n: 110, patch: [3, 2.2], ship: 8, size: [0.7, 1.35], paint: () => painted('anemone', 'ruby', { lit: '#FF7FC0', flex: 0.35, tipAt: 2, extra: 'light += (noise(vObj * 16.0) - 0.62) * 0.75 * step(0.7, vGrow);', kin: ['peach', 0.45] }) },
  pillars: { far: 0.24, make: pillars, n: 60, patch: [2, 3], size: [0.8, 1.7], solid: [0.8, 0.6], paint: () => painted('lagoon', 'foam', { lit: '#5FE0FF', kin: ['lime', 0.45], tipAt: 0.93, extra: 'light += 0.2 * edge(0.6, noise(vObj * 12.0)) - 0.06;' }) },
  rubble: { make: rubble, n: 420, patch: [5, 4.5], sandy: true, light: true, size: [0.7, 1.7], paint: () => painted('sand', 'foam', { lit: '#3C6F8C', kin: ['anemone', 0.3], tipAt: 2 }) },
  lantern: { far: 0.17, make: lantern, n: 0, deep: 120, patch: [4, 2.4], size: [0.8, 1.6], paint: () => painted('whale', 'jelly', { lit: '#58E6FF', kin: ['wine', 0.3], deep: true, flex: 0.3, tipAt: 0.8 }) },
  tubes: { far: 0.16, make: tubes, n: 0, deep: 64, patch: [5, 2.6], warm: true, size: [0.7, 1.35], paint: () => painted('foam', 'ruby', { lit: '#FF3B52', deep: true, flex: 0.12, tipAt: 0.7, where: 'tip * 0.55' }) },
  glass: { make: glass, n: 0, deep: 64, patch: [3, 2.2], size: [0.8, 1.7], paint: () => painted('jelly', 'foam', { lit: '#8FD8FF', deep: true, tipAt: 0.94, where: 'max(tip, 0.16)', extra: `
    vec2 lace = fract(vec2(atan(vNormalW.x, vNormalW.z) * 3.5 + vObj.y * 4.0, atan(vNormalW.x, vNormalW.z) * 3.5 - vObj.y * 4.0)) - 0.5;
    if (max(abs(lace.x), abs(lace.y)) < 0.3 && vGrow < 0.93) discard;` }) },
}
// The same species again where the bay was bare.
for (const [name, rim, deep = 0] of [['staghorn', 46], ['brain', 18], ['sponges', 22, 14], ['table', 16], ['anemone', 20], ['fan', 24, 26], ['kelp', 42], ['grass', 420], ['bush', 80, 24], ['lettuce', 60], ['cabbage', 24],
  ['whips', 26, 30], ['worms', 30], ['crust', 80, 50], ['starfish', 12, 8], ['urchin', 16, 8], ['cloud', 34, 22], ['pillars', 20], ['rubble', 110, 130]]) Object.assign(KINDS[name], { rim, deep })

const onSand = (tries) => {
  for (let i = 0; i < tries; i++) {
    const z = range(-16, 108) * WIDE
    const x = pathX(z) + (rand() < 0.5 ? -1 : 1) * range(3, 40 * WIDE)
    if (rockiness(x, z) < 0.2 && isFree(x, z)) return [x, z]
  }
  return null
}
const isFree = (x, z) => {
  if (Math.hypot(x, z + 3) < 11) return false
  const p = new Vector3(x, floor(x, z) + 1, z)
  return caveDark(p) === 0 && p.distanceTo(cave.mouth) > 11 && Math.hypot(x - SHIP.x, z - SHIP.z) > 18
}
const onRock = () => {
  const m = mounds[Math.floor(rand() * mounds.length)]
  const a = rand() * 6.28, d = Math.sqrt(rand()) * m.r * 0.98
  return [m.x + Math.cos(a) * d, m.z + Math.sin(a) * d]
}

// The same piece with far fewer triangles: points that share a small cube become one.
export function coarse(g, cell) {
  const p = g.attributes.position, grow = g.attributes.aGrow, ids = new Map(), sum = [], index = []
  const at = Array.from({ length: p.count }, (_, i) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v / cell)).join()
    if (!ids.has(key)) { ids.set(key, sum.length); sum.push([0, 0, 0, 0, 0]) }
    const s = sum[ids.get(key)]
    ;[p.getX(i), p.getY(i), p.getZ(i), grow.getX(i), 1].forEach((v, k) => { s[k] += v })
    return ids.get(key)
  })
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[g.index.getX(i + k)])
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  return build(sum.flatMap((s) => [s[0] / s[4], s[1] / s[4], s[2] / s[4]]), sum.map((s) => s[3] / s[4]), index)
}

// Draws only the plants in sight. Far ones use a lighter shape and shrink into the fog instead of popping.
const plants = [], ground = []
const frustum = new Frustum(), sight = new Matrix4(), one = new Matrix4(), ball = new Sphere()
const FAR = 32, HAZE = 170
const was = { at: new Vector3(Infinity), turn: new Quaternion(), zoom: 0, detail: 0 }
export function cullPlants(camera, detail) {
  camera.updateMatrixWorld()
  // The list has some room around the view, so it holds until the lens moves a little.
  const zoom = camera.projectionMatrix.elements[5]
  if (camera.position.distanceTo(was.at) < 0.4 && camera.quaternion.angleTo(was.turn) < 0.015 && Math.abs(zoom - was.zoom) < 0.01 && was.detail === detail) return
  was.at.copy(camera.position)
  was.turn.copy(camera.quaternion)
  Object.assign(was, { zoom, detail })
  frustum.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const { x, y, z } = camera.position, faces = frustum.planes
  // Beyond the haze the sand has the colour of the water.
  for (const { mesh, ball: b } of ground) mesh.visible = b.distanceToPoint(camera.position) < HAZE
  for (const { mesh, far, all, balls, reach, light, extra, kept } of plants) {
    // Weak devices draw every other blade.
    const step = light && detail < 0.7 ? 2 : 1, end = reach * detail
    const near = { mesh, out: mesh.instanceMatrix.array, n: 0 }, distant = far && { mesh: far, out: far.instanceMatrix.array, n: 0 }
    search: for (let i = 0; i < balls.length / 4; i += step) {
      const bx = balls[i * 4], by = balls[i * 4 + 1], bz = balls[i * 4 + 2], r = balls[i * 4 + 3]
      if (!r) continue
      const d = Math.sqrt((bx - x) ** 2 + (by - y) ** 2 + (bz - z) ** 2), grown = Math.min(1, (end - d) / (end * 0.2))
      if (grown <= 0) continue
      for (const { normal: f, constant } of faces) if (f.x * bx + f.y * by + f.z * bz + constant < -r - 0.5 - d * 0.03) continue search
      const to = distant && d > FAR ? distant : near, a = i * 16, b = to.n++ * 16
      for (let k = 0; k < 16; k++) to.out[b + k] = all[a + k] * (k < 12 ? grown : 1)
      if (extra) for (let k = 0; k < 4; k++) extra.array[b / 4 + k] = kept[i * 4 + k]
    }
    if (extra) extra.needsUpdate = true
    for (const to of [near, distant]) {
      if (!to) continue
      to.mesh.count = to.n
      to.mesh.visible = to.n > 0
      to.mesh.instanceMatrix.clearUpdateRanges()
      to.mesh.instanceMatrix.addUpdateRange(0, to.n * 16)
      to.mesh.instanceMatrix.needsUpdate = true
    }
  }
}
function plant(mesh, whole, rest) {
  const all = mesh.instanceMatrix.array.slice()
  // Nothing here moves, so where each one is gets worked out once.
  const balls = new Float32Array(all.length / 4)
  for (let i = 0; i < all.length; i += 16) {
    ball.copy(whole).applyMatrix4(one.fromArray(all, i))
    // Room for the sway and for leaning away from the fish.
    ball.center.toArray(balls, i / 4)
    balls[i / 4 + 3] = ball.radius && ball.radius + 1.9
  }
  plants.push({ mesh, all, balls, ...rest })
}

// A free spot on the planks, away from the hatches and the wheel.
function onDeck(out) {
  for (;;) {
    const z = range(-8, 14), y = ship.height(z), x = range(-1, 1) * (ship.half(y, z) - 0.6)
    if (Math.abs(z - 7) > 1 && Math.hypot(x, z - 10) > 1.6 && ship.hatches.every(([a, b]) => Math.hypot(x - a, z - b) > 3.1) && ship.finds.every(([a, , b]) => Math.hypot(x - a, z - b) > 1.7)) return inShip(x, y, z, out)
  }
}
// extra: a per-instance attribute of four numbers that has to move along with its instance.
export const thin = (mesh, radius, reach, extra = null, light = true) =>
  plant(mesh, new Sphere(new Vector3(), radius), { reach, light, extra, kept: extra?.array.slice() })

function scatter(group) {
  const at = new Vector3(), q = new Quaternion(), tilt = new Quaternion(), normal = new Vector3(), m = new Matrix4(), scale = new Vector3()
  // Big corals keep clear of each other, so each one reads on its own.
  const taken = []
  const crowded = (x, z, r) => taken.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)
  // The octopus keeps its doorstep clear, and nothing hides the statue, the pearl or the cleaning station.
  const kept = (x, z) => Math.hypot(x - DEN.x, z - DEN.z) > 5.4 && Math.hypot(x - STATION.x, z - STATION.z) > 2.4 &&
    [[SECRETS.statue, 10], [SECRETS.pearl, 6]].every(([[a, b], r]) => Math.hypot(x - a, z - b) > r)
  const lay = (mesh, i, x, z, s, upright, turn) => {
    normal.set(floor(x - 0.5, z) - floor(x + 0.5, z), 1, floor(x, z - 0.5) - floor(x, z + 0.5)).normalize()
    tilt.setFromUnitVectors(UP, normal.lerp(UP, upright ? 1 : 0.45).normalize())
    q.setFromAxisAngle(UP, turn).premultiply(tilt)
    mesh.setMatrixAt(i, m.compose(at.set(x, floor(x, z) - 0.06, z), q, scale.setScalar(s)))
  }
  const meshes = {}, spots = []
  for (const [name, kind] of Object.entries(KINDS)) {
    const wrecked = kind.ship ?? 0
    const mesh = meshes[name] = new InstancedMesh(kind.make(), kind.paint(), kind.n + wrecked + (kind.rim ?? 0) + (kind.deep ?? 0))
    mesh.name = name
    let patch = null
    for (let i = 0; i < kind.n; i++) {
      let spot, s = range(...kind.size)
      if (name === 'grass') {
        // Meadows: a new patch now and then, blades around it.
        if (i % 45 === 0 || !patch) patch = onSand(60) ?? [0, 20]
        const r = 3.6 * Math.sqrt(rand()), a = rand() * 6.28
        spot = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else if (name === 'kelp') {
        if (i % 6 === 0 || !patch) patch = onSand(60) ?? [20, 20]
        spot = [patch[0] + range(-3, 3), patch[1] + range(-3, 3)]
        if (Math.abs(spot[0] - pathX(spot[1])) < 4) spot[0] += 6
      } else if (kind.patch) {
        // Drifts of one species, as colonies grow.
        const [many, wide] = kind.patch
        if (i % many === 0 || !patch) patch = !kind.sandy && rand() < 0.8 ? onRock() : onSand(30) ?? onRock()
        const r = wide * Math.sqrt(rand()), a = rand() * 6.28
        spot = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else spot = rand() < 0.86 ? onRock() : onSand(30) ?? onRock()
      if (!kind.light && !kind.patch && name !== 'kelp') {
        for (let k = 0; k < 14 && crowded(...spot, s); k++) spot = rand() < 0.7 ? onRock() : onSand(30) ?? onRock()
        if (crowded(...spot, s * 0.7)) s = 0
        else taken.push({ x: spot[0], z: spot[1], r: s })
      }
      const [x, z] = spot
      s *= kept(x, z)
      lay(mesh, i, x, z, s, name === 'kelp', rand() * 6.28)
      if (s && name !== 'grass' && name !== 'rubble') spots.push([x, z])
      if (kind.solid && s) colliders.push({ c: new Vector3(x, floor(x, z) + kind.solid[0] * s, z), r: kind.solid[1] * s, small: true })
    }
    // The wreck is a reef of its own: two in five on its deck, the rest around the hull and by the name.
    for (let i = 0; i < wrecked; i++) {
      const s = range(...kind.size) * 0.85
      q.setFromAxisAngle(UP, rand() * 6.28)
      if (i % 5 < 2) onDeck(at)
      else {
        const side = rand() < 0.5 ? -1 : 1
        if (i % 5 === 4) at.set(side * range(23, 30), 0, NAME_Z + range(-11, 7))
        else inShip(side * range(7.4, 12), 0, range(-5, 17), at)
        at.y = floor(at.x, at.z) - 0.06
      }
      mesh.setMatrixAt(kind.n + i, m.compose(at, q, scale.setScalar(s)))
    }
  }
  // Of a dozen places, the one farthest from anything already growing.
  const barest = (free) => {
    let best, room = -1
    for (let n = 0; n < 12;) {
      const x = among(-0.9, 0.9) * EDGE.rx, z = EDGE.z + among(-0.9, 0.9) * EDGE.rz
      if (edge(x, z) > 0.9 || !free(x, z)) continue
      n++
      let near = Infinity
      for (const [a, b] of spots) {
        const dx = a - x, dz = b - z, d = dx * dx + dz * dz
        // Already closer than the best place so far: no need to look further.
        if (d < near && (near = d) <= room) break
      }
      if (near > room) { room = near; best = [x, z] }
    }
    return best
  }
  const shallow = (x, z) => z < 172 && isFree(x, z) && kept(x, z)
  // The name, the chests, the writing, the temple and the bones stay in plain sight.
  const abyss = (x, z) => z > 158 && isFree(x, z) && kept(x, z) && !(Math.abs(x) < 26 && z > 194 && z < 230) && !(Math.abs(x - SECRETS.okuyama[0]) < 17 && Math.abs(z - SECRETS.okuyama[1]) < 10) &&
    Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) > 11 && !(Math.abs(x - BONES[0]) < 11 && Math.abs(z - BONES[1]) < 4.5)
  for (const [zone, free] of [['rim', shallow], ['deep', abyss]]) for (const [name, kind] of Object.entries(KINDS)) {
    const [many, wide] = name === 'grass' ? [28, 3.4] : name === 'kelp' ? [6, 3] : kind.patch ?? [2, 2.4]
    let start = kind.n + (kind.ship ?? 0) + (zone === 'deep' ? kind.rim ?? 0 : 0), patch
    for (let i = 0; i < (kind[zone] ?? 0); i++) {
      if (i % many === 0) {
        const c = kind.warm && chimneys[Math.floor(late() * chimneys.length)]
        patch = c ? [c.x, c.z] : barest(free)
      }
      const a = late() * 6.28, r = wide * Math.sqrt(late()), x = patch[0] + Math.cos(a) * r, z = patch[1] + Math.sin(a) * r
      let s = among(...kind.size)
      if (!free(x, z) || (kind.solid && crowded(x, z, s * 0.8))) s = 0
      lay(meshes[name], start + i, x, z, s, name === 'kelp', late() * 6.28)
      if (!s) continue
      if (name !== 'grass' && name !== 'rubble') spots.push([x, z])
      if (!kind.solid) continue
      taken.push({ x, z, r: s })
      colliders.push({ c: new Vector3(x, floor(x, z) + kind.solid[0] * s, z), r: kind.solid[1] * s, small: true })
    }
  }
  for (const [name, kind] of Object.entries(KINDS)) {
    const mesh = meshes[name]
    mesh.frustumCulled = false
    mesh.geometry.computeBoundingSphere()
    let far = null
    if (kind.far) {
      far = new InstancedMesh(coarse(mesh.geometry, kind.far), mesh.material, mesh.count)
      Object.assign(far, { count: 0, frustumCulled: false, name: `${name}, far` })
      group.add(far)
    }
    plant(mesh, mesh.geometry.boundingSphere, { far, reach: kind.light ? 90 : 120, light: kind.light })
    group.add(mesh)
  }
}

// Small strokes over rock and moss, for whoever swims close.
const DABS = /* glsl */ `float dabs(vec3 at) {
  float near = smoothstep(30.0, 10.0, distance(cameraPosition, at));
  if (near <= 0.0) return 0.0;
  float dab = noise(at * vec3(3.8, 5.6, 3.8));
  return near * (0.20 * edge(0.60, dab) - 0.06 - 0.10 * (1.0 - edge(0.2, dab)));
}`
const stone = () => gouache({
  head: DABS,
  fixed: { uTone: tones('rock'), uMoss: tones('moss') },
  paint: /* glsl */ `
    float inside = caveDark(vWorld);
    light += (noise(vWorld * vec3(1.2, 3.5, 1.2)) - 0.5) * 0.28 + web * 0.3 + dabs(vWorld);
    float moss = edge(0.6, N.y * 0.75 + noise(vWorld * 0.9) * 0.4) * (1.0 - inside);
    col = mix(threeTones(uTone, light), threeTones(uMoss, light - 0.1) * (0.9 + 0.35 * noise(vWorld * 0.6 + 3.0)), moss);
    glow = colonies(vWorld) * max(inside * 0.8, NIGHT * 0.5);
  `,
})

// Splits the floor in squares that share its vertices, so what is behind the camera is skipped.
function tiles(g, material) {
  const group = new Group(), at = g.attributes.position, squares = new Map(), p = new Vector3()
  const order = g.index.array, xyz = at.array
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i], key = Math.floor(xyz[a * 3] / 38) * 1000 + Math.floor(xyz[a * 3 + 2] / 40)
    let square = squares.get(key)
    if (!square) squares.set(key, square = [])
    square.push(a, order[i + 1], order[i + 2])
  }
  for (const index of squares.values()) {
    const part = new BufferGeometry()
    Object.assign(part.attributes, g.attributes)
    part.setIndex(index)
    const box = new Box3()
    for (const i of index) box.expandByPoint(p.fromBufferAttribute(at, i))
    part.boundingSphere = box.getBoundingSphere(new Sphere())
    const mesh = Object.assign(new Mesh(part, material), { userData: { noShade: true }, renderOrder: 1 })
    ground.push({ mesh, ball: part.boundingSphere })
    group.add(mesh)
  }
  return group
}

// The sheet of sand, with one grid point per unit.
const SAND = { x: 114, z0: -82, z1: 274 }

// Ambient occlusion worked out once per grid point, from everything solid standing on the floor.
function darkenFeet({ position, aFoot }) {
  const p = new Vector3(), W = SAND.x * 2 + 1, REACH = 1.7
  for (const { c, r } of colliders) {
    const end = r + REACH
    for (let z = Math.ceil(c.z - end); z <= c.z + end; z++) for (let x = Math.ceil(c.x - end); x <= c.x + end; x++) {
      if (x < -SAND.x || x > SAND.x || z < SAND.z0 || z > SAND.z1) continue
      const i = (z - SAND.z0) * W + x + SAND.x
      const near = 1 - smoothstep(p.fromBufferAttribute(position, i).distanceTo(c), r * 0.7, end)
      if (near > aFoot.getX(i)) aFoot.setX(i, near)
    }
  }
}

function sand() {
  const g = new PlaneGeometry(SAND.x * 2, SAND.z1 - SAND.z0, SAND.x * 2, SAND.z1 - SAND.z0).rotateX(-Math.PI / 2).translate(0, 0, (SAND.z0 + SAND.z1) / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, floor(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  g.setAttribute('aFoot', new Float32BufferAttribute(new Float32Array(p.count), 1))
  return tiles(withGrow(g, (x, y, z) => rockiness(x, z)), gouache({
    fixed: { uTone: tones('sand'), uRock: tones('rock'), uMoss: tones('moss'), uPink: tones('anemone'), uRuby: tones('wine') },
    vertexHead: 'attribute float aFoot; varying float vFoot;',
    move: 'vFoot = aFoot;',
    head: `${DABS} varying float vFoot;`,
    paint: /* glsl */ `
      float wind = noise(vec3(vWorld.xz * 0.12, 3.0)) * 6.0;
      float near = smoothstep(60.0, 10.0, distance(cameraPosition, vWorld));
      float grain = (noise(vec3(vWorld.xz * vec2(1.2, 4.0), 0.0)) - 0.5) * 0.12;
      float dune = light * 0.58 + sin(vWorld.z * 1.5 + vWorld.x * 0.5 + wind) * 0.15 * near + grain + web * 0.32 * near;
      // The hollows are only a little darker than the crests, with fine ripples up close.
      col = mix(threeTones(uTone, max(dune, 0.5)), uTone[0], (1.0 - smoothstep(0.26, 0.50, dune)) * 0.42);
      float close = smoothstep(26.0, 6.0, distance(cameraPosition, vWorld));
      float ripple = sin(vWorld.z * 5.2 + vWorld.x * 1.4 + wind * 2.2 + noise(vWorld * 0.8) * 3.0);
      col *= 1.0 - 0.15 * edge(0.62, ripple) * close;
      col = mix(col, uTone[2], 0.4 * edge(0.86, -ripple) * close);
      // The web of light stays visible even where the sand is already pale.
      col = mix(col, uTone[2] * 1.12, web * 0.6 * near);
      // Water splits the light: a warm rim on one side of the web, a cold one on the other.
      float split = (texture(uWeb, (beam + 0.16) / 9.0).r - texture(uWeb, (beam - 0.16) / 9.0).r) * near * uSunny * smoothstep(-24.0, -8.0, vWorld.y);
      col += clamp(split, -0.6, 0.6) * vec3(0.16, 0.03, -0.14);
      float rough = (noise(vWorld * vec3(1.0, 2.5, 1.0)) - 0.5) * 0.3;
      if (vGrow > 0.1) rough += dabs(vWorld);
      vec3 rock = threeTones(uRock, light + rough + web * 0.3);
      rock = mix(rock, threeTones(uMoss, light + rough - 0.12) * (0.88 + 0.4 * noise(vWorld * 0.6 + 3.0)), edge(0.62, noise(vWorld * 0.55) * 0.7 + N.y * 0.35));
      // Pink and red crusts, so no rock is a single green.
      float wide = noise(vWorld * 0.42 + 20.0) * 0.72, fine = noise(vWorld * 2.1) * 0.28;
      rock = mix(rock, threeTones(uPink, light + rough), edge(0.72, wide + fine));
      rock = mix(rock, threeTones(uRuby, light + rough), edge(0.74, 0.72 - wide + fine));
      glow = sparks(vWorld * 1.9, vWorld) * step(0.5, vGrow);
      if (uGlow > 0.7) glow = max(glow, colonies(vWorld * mix(0.8, 1.0, step(0.5, vGrow))) * NIGHT * mix(0.35, 0.6, step(0.5, vGrow)));
      col = mix(col, rock, edge(0.38, vGrow + (noise(vWorld * 1.3) - 0.5) * 0.35));
      // Less light reaches the sand around the foot of things.
      col *= mix(vec3(1.0), vec3(0.56, 0.58, 0.74), smoothstep(0.05, 1.0, vFoot + (noise(vWorld * 2.2) - 0.5) * 0.2));
      shadeBias = 0.08;
      float gap = max(0.0, uFish.y - vWorld.y);
      float d = distance(uFish.xz, vWorld.xz) + (noise(vWorld * 3.0) - 0.5) * 0.25;
      col = mix(col, col * vec3(0.5, 0.5, 0.62), (1.0 - edge(0.65 + gap * 0.05, d)) * exp(-gap * 0.13) * 0.8);
    `,
  }))
}

// A thick tube: outer wall, rim, inner wall, closed at the far end.
function caveRock() {
  const L = cave.length, R = cave.radius
  const wall = [[L + 7, 0], [L + 6.5, 4]]
  for (let i = 0; i <= 14; i++) wall.push([lerp(L + 4, -0.5, i / 14), R + 3.6 + (i === 0 ? -1.2 : 0)])
  wall.push([-1.6, R + 2.4], [-1.2, R + 0.9])
  for (let i = 0; i <= 14; i++) wall.push([lerp(0, L, i / 14), R])
  wall.push([L + 1.5, R * 0.6], [L + 1.8, 0])
  const pos = [], index = [], p = new Vector3(), SIDES = 40
  wall.forEach(([along, r], i) => {
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2
      caveRing(along, r, a, p)
      const k = (Math.sin(p.x * 0.7) * Math.cos(p.y * 0.9 + p.z * 0.3) + 0.5 * Math.sin(p.z * 1.3 + p.y)) * 0.6
      caveRing(along + k * 0.4, r && r + k, a, p)
      pos.push(p.x, p.y, p.z)
      if (i < wall.length - 1) {
        const q = i * SIDES + j, w = i * SIDES + ((j + 1) % SIDES)
        index.push(q, q + SIDES, w, w, q + SIDES, w + SIDES)
      }
    }
  })
  return build(pos, pos.slice(0, pos.length / 3).fill(0), index)
}

export function createReef() {
  const group = new Group()
  const rock = stone()
  const floorTiles = sand()
  group.add(floorTiles, new Mesh(caveRock(), rock))
  for (const [x, z, R, turn] of [[...arches[0], 6, 0.2], [...arches[1], 8, -0.3], [...arches[2], 6, 1]]) {
    const m = new Mesh(lumpy(new TorusGeometry(R, 1.5, 20, 48, Math.PI), 0.35), rock)
    m.position.set(x, floor(x, z) - 0.8, z)
    m.rotation.y = turn
    m.updateMatrixWorld()
    group.add(m)
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI
      colliders.push({ c: m.localToWorld(new Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)), r: 1.6 })
    }
  }
  for (let i = 0; i < 16; i++) {
    const spot = onSand(80)
    const r = range(0.8, 2.4)
    if (!spot || Math.abs(spot[0] - pathX(spot[1])) < r + 3 || current.getPoint(0.5).distanceTo(new Vector3(spot[0], 0, spot[1])) < 4) continue
    const m = new Mesh(lumpy(new IcosahedronGeometry(r, 6), r * 0.13), rock)
    m.position.set(spot[0], floor(...spot) + r * 0.25, spot[1])
    group.add(m)
    colliders.push({ c: m.position, r })
  }
  scatter(group)
  darkenFeet(floorTiles.children[0].geometry.attributes)
  return group
}
