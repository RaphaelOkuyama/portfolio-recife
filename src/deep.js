// The deep past the ship: a drowned temple, warm chimneys and the bones of a whale. Nothing here is explained.
import { BoxGeometry, CylinderGeometry, Group, MathUtils, Matrix4, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, tones } from './gouache.js'
import { marble } from './secrets.js'
import { ball, both, build, part, sweep, V, withGrow } from './shapes.js'
import { BONES, chimneys, colliders, floor, random, TEMPLE } from './world.js'

const { lerp } = MathUtils
const rand = random(71)
const range = (a, b) => a + rand() * (b - a)
const solid = (c, r) => colliders.push({ c, r, small: true })

const box = (w, h, d, x = 0, y = 0, z = 0) => withGrow(new BoxGeometry(w, h, d).translate(x, y, z), () => 0)
// A fluted drum standing on y = 0.
function drum(h, r0, r1) {
  const g = new CylinderGeometry(r1, r0, h, 40, 1).translate(0, h / 2, 0), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.07 * Math.abs(Math.sin(a * 10))
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
  }
  g.computeVertexNormals()
  return withGrow(g, () => 0)
}
// Three prongs with barbs. The one he carries has the same shape.
export const trident = () => mergeGeometries([
  sweep([V(0, -6, 0), V(0, 0, 0), V(0, 4.4, 0)], () => 0.16, 10), ball(0.3, 0, 4.4, 0, 1, 0.8, 1, 12),
  sweep([V(-1.15, 7.2, 0), V(-1.15, 5.6, 0), V(-0.8, 4.75, 0), V(0, 4.5, 0), V(0.8, 4.75, 0), V(1.15, 5.6, 0), V(1.15, 7.2, 0)], () => 0.13, 8),
  sweep([V(0, 4.4, 0), V(0, 7.9, 0)], () => 0.13, 8),
  ...[[-1.15, 7.1], [0, 7.8], [1.15, 7.1]].map(([x, y]) => sweep([V(x, y - 0.35, 0), V(x, y, 0), V(x, y + 1.1, 0)], (t) => (t < 0.1 ? 0.05 : 0.34 * (1.02 - t)), 4)),
])

function temple() {
  const parts = [], frame = new Matrix4(), base = Math.max(...[-7, 0, 7].flatMap((x) => [-5, 0, 5].map((z) => floor(TEMPLE[0] + x, TEMPLE[1] + z)))) + 0.25
  // Its front looks at the way down.
  frame.makeRotationY(Math.atan2(-1, 0.05)).setPosition(TEMPLE[0], base, TEMPLE[1])
  const put = (g, x, y, z, turn = 0, tip = 0) => parts.push(g.rotateZ(tip).rotateY(turn).translate(x, y, z))
  const hold = (x, y, z, r) => solid(V(x, y, z).applyMatrix4(frame), r)
  for (const [i, [w, d]] of [[13.4, 17.4], [12.2, 16.2], [11, 15]].entries()) put(box(w, i ? 0.5 : 2.4, d), 0, i ? i * 0.5 - 0.25 : -1.2, 0)
  for (let x = -5; x <= 5; x += 2.5) for (let z = -7; z <= 7; z += 2.33) hold(x, -0.6, z, 1.7)
  const H = 6.4
  const column = (x, z, tall) => {
    put(box(1.5, 0.35, 1.5), x, 1.1, z)
    put(drum(tall, 0.62, tall < H ? 0.56 : 0.5), x, 1.2, z, rand())
    if (tall === H) { put(withGrow(new CylinderGeometry(0.85, 0.5, 0.45, 20), () => 0), x, 1.2 + H + 0.2, z); put(box(1.7, 0.35, 1.7), x, 1.2 + H + 0.6, z) }
    for (let y = 1.4; y < tall + 1.4; y += 1) hold(x, y, z, 0.75)
  }
  // The front still stands, the sides have come down to different heights.
  for (const x of [-4.4, -1.5, 1.5, 4.4]) column(x, 6.2, H)
  both((s) => [3, -0.2, -3.4, -6.4].forEach((z, i) => column(s * 4.4, z, s > 0 ? [H, 4.6, 1.3, 2.4][i] : [H, 1.6, 3.4, 0.9][i])))
  put(box(10.8, 0.9, 1.5), 0, 8.6, 6.2)
  for (const s of [-1, 1]) put(box(1.4, 0.8, 4.8), s * 4.4, 8.5, 4.2)
  // The gable, with one corner gone.
  put(build([-5.6, 0, 0.7, 5.6, 0, 0.7, 0.9, 2.3, 0.7, -0.6, 2.25, 0.7, -5.6, 0, -0.7, 5.6, 0, -0.7, 0.9, 2.3, -0.7, -0.6, 2.25, -0.7], Array(8).fill(0), [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 3, 2, 6, 3, 6, 7, 1, 5, 6, 1, 6, 2, 0, 3, 7, 0, 7, 4]).toNonIndexed(), 0, 9.05, 6.2)
  parts.at(-1).computeVertexNormals()
  // Fallen drums, half in the sand.
  for (const [x, z, turn, h] of [[8.2, 3, 0.5, 3], [8.6, -3.4, 1.4, 2.4], [-8.4, 0.5, 2.2, 3.2], [-3, 10.6, 0.9, 2.6], [4.6, 11.2, 2.6, 1.9]]) {
    const at = V(x, 0, z).applyMatrix4(frame), y = floor(at.x, at.z) - base + 0.3
    put(drum(h, 0.62, 0.58), x, y, z, turn, Math.PI / 2)
    hold(x - Math.cos(turn) * h / 2, y, z + Math.sin(turn) * h / 2, 1)
  }
  // On the altar, a trident of stone.
  put(box(2.6, 1.1, 2.2), 0, 1.5, -2)
  put(trident().scale(0.62, 0.62, 0.62), 0, 5, -2, 0, 0.09)
  hold(0, 1.6, -2, 1.5)
  hold(0, 4, -2, 0.7)
  const mesh = new Mesh(mergeGeometries(parts.map((g) => part(0, g.index ? g.toNonIndexed() : g))), marble())
  mesh.applyMatrix4(frame)
  mesh.name = 'temple'
  return mesh
}

function vents() {
  const parts = chimneys.map(({ x, z, h, r }) => {
    const y = floor(x, z), lean = V(range(-0.4, 0.4), 0, range(-0.4, 0.4)), N = 14, knobs = rand() * 9
    for (let k = 0.4; k < h; k += 0.9) solid(V(x + lean.x * (k / h), y + k, z + lean.z * (k / h)), lerp(r * 1.5, r * 0.8, k / h))
    return sweep(Array.from({ length: N + 1 }, (_, i) => V(x + lean.x * (i / N), y - 0.4 + (h + 0.4) * Math.min(1, i / (N - 1)) - (i === N ? 0.5 : 0), z + lean.z * (i / N))),
      (t) => (t === 1 ? 0.12 : lerp(r * 1.7, r * 0.62, t ** 0.6) * (1 + 0.2 * Math.sin(t * 21 + knobs))), 13)
  })
  const mesh = new Mesh(mergeGeometries(parts), gouache({
    fixed: { uTone: tones('ink'), uRust: tones('shell'), uPale: tones('peach') },
    paint: /* glsl */ `
      float grit = noise(vWorld * vec3(2.4, 1.1, 2.4)), fine = noise(vWorld * 6.0);
      light += (fine - 0.5) * 0.4;
      col = mix(threeTones(uTone, light + 0.12), threeTones(uRust, light), edge(0.55, grit * 0.7 + fine * 0.3 + vGrow * 0.16));
      col = mix(col, threeTones(uPale, light), edge(0.74, vGrow + (fine - 0.5) * 0.4));
      // Heat shows at the mouth and through the cracks.
      float crack = 1.0 - edge(0.03, abs(noise(vWorld * 1.7 + 4.0) - 0.5));
      float hot = max(edge(0.92, vGrow), crack * smoothstep(0.25, 0.9, vGrow) * 0.7);
      glow = vec3(1.0, 0.42, 0.12) * hot * (0.55 + 0.2 * sin(uTime * 1.3 + vWorld.x));
    `,
  }))
  mesh.name = 'vents'
  return mesh
}

// Lies on its belly along x, head toward the way of the visitor.
function bones() {
  const L = 19, parts = [], y0 = (x) => floor(BONES[0] + x, BONES[1])
  const spine = (t) => { const x = lerp(-L / 2, L / 2 - 5, t); return V(x, y0(x) + 0.5 + 2.3 * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.72), Math.sin(t * 4) * 0.35) }
  for (let i = 0; i < 30; i++) {
    const t = i / 29, p = spine(t), r = lerp(0.14, 0.34, Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI * 0.7))
    parts.push(ball(r, p.x, p.y, p.z, 0.8, 1, 1, 9), sweep([p, V(p.x - r, p.y + r * 2.6, p.z)], (k) => r * 0.42 * (1.1 - k), 5))
  }
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    // A few ribs are broken or gone.
    if ((i * 7 + (s > 0 ? 3 : 0)) % 13 === 5) continue
    const t = 0.42 + i * 0.053, p = spine(t), w = 1.9 * Math.sin((i + 2.5) / 14 * Math.PI) ** 0.6, cut = (i * 5 + s) % 7 === 3 ? 0.6 : 1
    const path = [0, 0.25, 0.5, 0.75, 1].map((k) => { const a = k * cut * 2.5; return V(p.x - 0.7 * k * cut, Math.max(p.y - (1 - Math.cos(a)) * 1.35, y0(p.x) - 0.35), p.z + s * Math.sin(a * 0.86) * w) })
    parts.push(sweep(path, (k) => 0.15 * (1.1 - 0.6 * k), 6))
  }
  const h = L / 2 - 4.6, y = y0(h + 2) + 0.1
  parts.push(ball(1.25, h + 0.3, y + 1.35, 0, 0.95, 0.85, 1.15, 16))
  for (const s of [-1, 1]) {
    parts.push(sweep([V(h + 0.6, y + 1.7, s * 0.9), V(h + 2.6, y + 1.75, s * 0.75), V(h + 4.6, y + 1.1, s * 0.3), V(h + 5.8, y + 0.4, s * 0.05)], (t) => 0.36 - 0.24 * t, 8))
    parts.push(sweep([V(h, y + 0.4, s * 1.35), V(h + 1.8, y + 0.25, s * 1.9), V(h + 4, y + 0.2, s * 1.35), V(h + 5.7, y + 0.15, s * 0.35)], (t) => 0.27 - 0.14 * t, 8))
  }
  for (let x = -L / 2; x < L / 2; x += 1.3) solid(V(BONES[0] + x, y0(x) + 1.6, BONES[1]), 1.2)
  const mesh = new Mesh(mergeGeometries(parts), gouache({
    fixed: { uTone: tones('foam'), uOld: tones('sand'), uMoss: tones('moss') },
    paint: /* glsl */ `
      light += (noise(vWorld * vec3(3.0, 5.0, 3.0)) - 0.5) * 0.22 + 0.06;
      col = mix(threeTones(uTone, light), threeTones(uOld, light), 0.45);
      col = mix(col, threeTones(uMoss, light), edge(0.76, N.y * 0.35 + noise(vWorld * 1.6) * 0.75));
      glow = col * 0.1 + max(colonies(vWorld * 1.6) * 0.5, sparks(vWorld * 3.0, vWorld));
    `,
  }))
  mesh.position.set(BONES[0], 0, BONES[1])
  mesh.name = 'bones'
  return mesh
}

export const createDeep = () => new Group().add(temple(), vents(), bones())
