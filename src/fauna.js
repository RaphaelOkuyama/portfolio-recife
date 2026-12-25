// Every other animal of the reef. One shader paints and moves them all, so a new species costs one draw call
// and nothing per frame on the processor. aPart: 0 body, 1 fins, 2 legs or arms, 3 eye, 4 second colour, 5 ink.
import { CatmullRomCurve3, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FISHY, gouache, shared, tones } from './gouache.js'
import { ball, both, build, lathe, leaf, part, sweep, V, withGrow } from './shapes.js'
import { angleDiff } from './swim.js'
import { thin } from './reef.js'
import { DEN, floor, mounds, pathX, random, STATION, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp } = MathUtils
const rand = random(97)
const range = (a, b) => a + rand() * (b - a)

const smooth = (points, n = 16) => new CatmullRomCurve3(points).getPoints(n)

// Shapes. Fish look toward +z and are one unit long.
const fin = (points) => part(1, leaf(points.flat(), points.map((_, i) => (i ? 1 : 0)), points.slice(2).flatMap((_, i) => [0, i + 1, i + 2])))
const eyes = (x, y, z, r = 0.035) => both((s) => part(3, ball(r, s * x, y, z, 0.6, 1, 1, 8)))
// The same fin with its outline drawn as one curve.
const curved = (points, n = 14) => fin([points[0], ...smooth(points.slice(1).map((p) => V(...p)), n).map((p) => p.toArray())])
// tall and wide shape the trunk; nose moves its thickest point; tail is the spread of the tail fin.
function fish({ tall = 0.2, wide = 0.42, nose = 0.4, tail = 0.2, top = 0.14, low = 0.1, side = 0.16, fork = 0.1, eye = 0.045 }) {
  const N = 20, path = Array.from({ length: N }, (_, i) => V(0, 0, 0.5 - (i / (N - 1)) * 0.86))
  const girth = (t) => Math.max(0.012, tall * (t < nose ? Math.sin((t / nose) * Math.PI / 2) ** 0.7 : lerp(0.2, 1, Math.cos(((t - nose) / (1 - nose)) * Math.PI / 2) ** 0.9)))
  const at = (z) => girth((0.5 - z) / 0.86)
  return mergeGeometries([
    part(0, sweep(path, girth, 16, 0, 0.3).scale(wide, 1, 1)),
    curved([[0, 0, -0.3], [0, tail, -0.6], [0, tail * 0.4, -0.6 + fork], [0, -tail * 0.4, -0.6 + fork], [0, -tail, -0.6]]),
    curved([[0, at(-0.05) * 0.7, -0.05], [0, at(0.2) * 0.9, 0.2], [0, at(0.08) + top, 0.02], [0, at(-0.1) + top * 0.9, -0.14], [0, at(-0.26), -0.27]]),
    curved([[0, -at(-0.1) * 0.7, -0.1], [0, -at(0.05) * 0.9, 0.05], [0, -at(-0.08) - low, -0.12], [0, -at(-0.24), -0.26]]),
    ...both((s) => curved([[s * tall * wide * 0.9, -0.02, 0.16], [s * (tall * wide + side * 0.7), 0.03, 0.06], [s * (tall * wide + side), -0.05, -0.02], [s * (tall * wide + side * 0.4), -0.09, 0.02]])),
    ...eyes(girth(0.17) * wide * 0.92, at(0.36) * 0.25, 0.36, eye),
  ])
}
// Lionfish: a fan of long rays on the back and at the sides.
const lion = () => {
  const ray = (x, y, z, dx, dy, dz) => part(1, sweep([V(x, y, z), V(x + dx * 0.5, y + dy * 0.6, z + dz * 0.3), V(x + dx, y + dy, z + dz)], (t) => 0.016 - 0.011 * t, 4))
  return mergeGeometries([
    fish({ tall: 0.17, wide: 0.6, tail: 0.17, top: 0.05, low: 0.14, side: 0.3 }),
    ...Array.from({ length: 11 }, (_, i) => ray(0, 0.12, 0.24 - i * 0.04, 0, 0.36 - Math.abs(i - 4) * 0.022, -0.08 - i * 0.012)),
    ...both((s) => Array.from({ length: 9 }, (_, i) => ray(s * 0.08, -0.03, 0.18, s * (0.42 - i * 0.022), 0.24 - i * 0.055, -0.04 - i * 0.045))).flat(),
  ])
}
const puffer = () => mergeGeometries([
  part(0, ball(0.3, 0, 0, 0.08, 0.95, 0.95, 1.1, 16)), part(0, sweep([V(0, 0, -0.18), V(0, 0, -0.42)], (t) => 0.13 - 0.08 * t, 8)),
  fin([[0, 0, -0.38], [0, 0.11, -0.58], [0, 0, -0.6], [0, -0.11, -0.58]]),
  ...both((s) => fin([[s * 0.27, 0, 0.12], [s * 0.45, 0.1, 0.02], [s * 0.47, -0.04, 0], [s * 0.36, -0.1, 0.06]])),
  ...Array.from({ length: 60 }, (_, i) => {
    const y = 1 - (i + 0.5) / 30, a = i * 2.4, k = Math.sqrt(1 - y * y), d = V(Math.cos(a) * k * 0.95, y * 0.95, Math.sin(a) * k * 1.1)
    return part(4, sweep([d.clone().multiplyScalar(0.28), d.clone().multiplyScalar(0.36)].map((p) => p.add(V(0, 0, 0.08))), (t) => 0.018 * (1.05 - t), 3))
  }),
  ...eyes(0.22, 0.12, 0.27, 0.06),
])
const sunfish = () => mergeGeometries([
  part(0, ball(0.42, 0, 0, 0, 0.3, 1, 1.05, 20)),
  ...[1, -1].map((s) => fin([[0, s * 0.3, -0.12], [0, s * 0.34, -0.28], [0, s * 0.86, -0.34], [0, s * 0.84, -0.24]])),
  fin([[0, 0, -0.32], [0, 0.32, -0.36], [0, 0.16, -0.5], [0, -0.16, -0.5], [0, -0.32, -0.36]]),
  ...both((s) => fin([[s * 0.12, 0, 0.08], [s * 0.2, 0.09, -0.04], [s * 0.2, -0.02, -0.08]])), ...eyes(0.105, 0.08, 0.28, 0.035),
])
const flying = () => mergeGeometries([
  fish({ tall: 0.09, wide: 0.8, tail: 0.17, top: 0.05, low: 0.03, side: 0, eye: 0.03 }),
  ...both((s) => fin([[s * 0.06, 0.02, 0.2], [s * 0.4, 0.07, 0.16], [s * 0.62, 0.06, 0], [s * 0.36, 0.03, -0.06], [s * 0.1, 0.02, 0]])),
])
// Sharks. head: 'point', 'hammer' or 'wide'.
const shark = (head) => {
  const big = head === 'wide' ? 0.135 : 0.1
  const path = Array.from({ length: 13 }, (_, i) => V(0, 0, 0.5 - (i / 12) * 0.9))
  const trunk = part(0, sweep(path, (t) => Math.max(0.014, big * Math.sin(Math.PI * Math.min(1, (t + (head === 'wide' ? 0.22 : 0.1)) * 0.88)) ** 0.8), 14, 0, 0.3).scale(1.1, 0.92, 1))
  return mergeGeometries([
    trunk,
    fin([[0, 0, -0.35], [0, 0.2, -0.56], [0, 0.17, -0.58], [0, 0.03, -0.44], [0, -0.1, -0.5]]),
    fin([[0, big * 0.7, 0.08], [0, big + 0.13, -0.05], [0, big + 0.11, -0.08], [0, big * 0.8, -0.06]]),
    fin([[0, 0.04, -0.24], [0, 0.085, -0.31], [0, 0.03, -0.31]]),
    ...both((s) => fin([[s * big * 0.8, -0.03, 0.2], [s * (big + 0.18), -0.09, 0.03], [s * (big + 0.16), -0.09, 0], [s * big * 0.8, -0.04, 0.07]])),
    ...(head === 'hammer' ? [part(0, ball(0.16, 0, 0, 0.47, 1.05, 0.2, 0.32, 14)), ...eyes(0.165, 0, 0.47, 0.018)] : eyes(big * (head === 'wide' ? 0.95 : 0.7), 0.01, 0.38, 0.014)),
  ])
}
const dolphin = () => mergeGeometries([
  part(0, sweep(Array.from({ length: 13 }, (_, i) => V(0, 0, 0.42 - (i / 12) * 0.84)), (t) => 0.018 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12)) ** 0.9, 14, 0, 0.3)),
  part(0, sweep([V(0, -0.025, 0.38), V(0, -0.032, 0.46), V(0, -0.032, 0.52)], (t) => 0.034 - 0.014 * t, 8, 0, 0)),
  fin([[0, 0.08, 0.05], [0, 0.18, -0.07], [0, 0.16, -0.09], [0, 0.08, -0.08]]),
  ...both((s) => fin([[0, 0, -0.38], [s * 0.17, 0, -0.5], [s * 0.14, 0, -0.52], [0, 0, -0.45]])),
  ...both((s) => fin([[s * 0.07, -0.05, 0.2], [s * 0.2, -0.12, 0.08], [s * 0.17, -0.12, 0.05], [s * 0.07, -0.06, 0.1]])), ...eyes(0.066, 0, 0.33, 0.012),
])
const stingray = () => {
  const pos = [], index = [], N = 20
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 2 - 1, a = Math.abs(x), front = 0.42 - 0.42 * a ** 1.2, back = -0.4 + 0.36 * a
    for (let j = 0; j < 8; j++) {
      const b = (j / 8) * 6.2832
      pos.push(x * 0.6, Math.sin(b) * (0.09 * (1 - a) ** 0.8 + 0.004), lerp(back, front, Math.cos(b) * 0.5 + 0.5))
      if (i < N) { const p = i * 8 + j, w = i * 8 + ((j + 1) % 8); index.push(p, p + 8, w, w, p + 8, w + 8) }
    }
  }
  return mergeGeometries([part(0, build(pos, new Float32Array(pos.length / 3), index)), part(4, sweep([V(0, 0.02, -0.34), V(0, 0.02, -0.8), V(0, 0, -1.3)], (t) => 0.022 - 0.018 * t, 5)), ...eyes(0.09, 0.07, 0.24, 0.022)])
}
const squid = () => mergeGeometries([
  part(0, lathe([[0, -0.45], [0.07, -0.34], [0.13, -0.1], [0.12, 0.14], [0.08, 0.2], [0, 0.2]], 14).rotateX(Math.PI / 2)),
  part(0, ball(0.09, 0, 0, 0.24, 1, 0.9, 1, 10)), ...eyes(0.09, 0.02, 0.24, 0.032),
  ...both((s) => fin([[s * 0.05, 0, -0.42], [s * 0.2, 0, -0.32], [s * 0.18, 0, -0.18], [s * 0.1, 0, -0.14]])),
  ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283, x = Math.cos(a), y = Math.sin(a); return part(2, sweep([V(x * 0.05, y * 0.05, 0.3), V(x * 0.08, y * 0.08, 0.46), V(x * 0.05, y * 0.05, 0.64)], (t) => 0.02 - 0.015 * t, 5)) }),
  part(5, ball(0.4, 0, 0, 0.5, 1, 0.8, 1, 10)),
]).rotateY(Math.PI)
const seahorse = () => {
  const spine = [[0.62, 0.2], [0.68, 0.06], [0.6, -0.03], [0.46, -0.02], [0.3, 0.06], [0.14, 0.04], [0.02, -0.05], [-0.06, -0.02], [-0.06, 0.07], [0, 0.08], [0.01, 0.03]]
  return mergeGeometries([
    part(0, sweep(smooth(spine.map(([y, z]) => V(0, y, z)), 26), (t) => (t < 0.12 ? 0.05 : t < 0.5 ? 0.05 + 0.06 * Math.sin(((t - 0.12) / 0.38) * Math.PI) : 0.055 * (1.1 - t)), 9)),
    part(0, sweep([V(0, 0.66, 0.1), V(0, 0.62, 0.22), V(0, 0.6, 0.29)], (t) => 0.045 - 0.018 * Math.sin(t * 3), 7)),
    ...Array.from({ length: 5 }, (_, i) => part(4, sweep([V(0, 0.7 - i * 0.02, 0.06 - i * 0.03), V(0, 0.8 - i * 0.05, 0.05 - i * 0.05)], (t) => 0.018 * (1.05 - t), 4))),
    fin([[0, 0.34, -0.02], [0, 0.44, -0.12], [0, 0.34, -0.15], [0, 0.26, -0.08]]), ...eyes(0.045, 0.66, 0.12, 0.022),
  ])
}
// Small things of the floor.
const slug = () => mergeGeometries([
  part(0, ball(0.2, 0, 0.09, 0, 0.75, 0.5, 2.2, 14)),
  ...both((s) => part(4, leaf([...Array(9)].flatMap((_, i) => { const z = 0.36 - i * 0.09, w = Math.sin(((i + 1) / 10) * 3.14); return [s * 0.1 * w, 0.12, z, s * (0.13 + 0.12 * w), 0.05 + (i % 2) * 0.07, z] }), [...Array(18)].map((_, i) => i % 2), [...Array(8)].flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])))),
  ...both((s) => part(4, sweep([V(s * 0.06, 0.14, 0.3), V(s * 0.09, 0.3, 0.36)], (t) => 0.022 + 0.012 * t, 5))),
  ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.283; return part(4, sweep([V(0, 0.16, -0.26), V(Math.cos(a) * 0.08, 0.28, -0.26 + Math.sin(a) * 0.08), V(Math.cos(a) * 0.14, 0.34, -0.26 + Math.sin(a) * 0.14)], (t) => 0.02 - 0.012 * t, 4)) }),
])
const cucumber = () => mergeGeometries([
  part(0, sweep(smooth([V(0, 0.1, 0.5), V(0.02, 0.13, 0.3), V(0.05, 0.13, 0), V(0, 0.13, -0.3), V(-0.04, 0.1, -0.5)]), (t) => 0.02 + 0.12 * Math.sin(Math.PI * (0.06 + t * 0.88)) ** 0.5, 11)),
  ...Array.from({ length: 26 }, (_, i) => { const z = 0.42 - (i % 13) * 0.07, a = (i > 12 ? 0.6 : -0.6) + (i % 2) * 0.35; return part(4, sweep([V(Math.sin(a) * 0.11, 0.13 + Math.cos(a) * 0.11, z), V(Math.sin(a) * 0.18, 0.13 + Math.cos(a) * 0.18, z)], (t) => 0.025 * (1.05 - t), 4)) }),
])
const claw = (s, x, y, z, r) => [part(1, sweep([V(s * x * 0.4, y, z * 0.4), V(s * x, y + 0.03, z * 0.8)], () => r * 0.45, 5)), part(1, ball(r, s * x, y + 0.03, z, 0.75, 0.6, 1.4, 8))]
const legs = (zs, wide, y) => zs.flatMap((z) => both((s) => part(2, sweep([V(s * 0.05, y, z), V(s * wide * 0.65, y + 0.06, z * 1.2), V(s * wide, 0, z * 1.4)], (t) => 0.018 - 0.01 * t, 4))))
const hermit = () => mergeGeometries([
  part(4, sweep(smooth([V(0, 0.17, 0.02), V(0.02, 0.23, -0.12), V(0.1, 0.23, -0.22), V(0.16, 0.17, -0.27), V(0.14, 0.12, -0.28)], 14), (t) => 0.155 * (1.04 - t) ** 0.8, 14)),
  part(0, ball(0.09, 0, 0.12, 0.18, 1, 0.8, 1.2, 9)), ...both((s) => claw(s, 0.13, 0.08, 0.32, s > 0 ? 0.075 : 0.05)).flat(), ...legs([0.1, 0.18], 0.27, 0.1), ...both((s) => part(3, ball(0.024, s * 0.045, 0.24, 0.26, 1, 1, 1, 6))),
])
const lobster = () => mergeGeometries([
  part(0, sweep([V(0, 0.12, 0.3), V(0, 0.13, 0.12), V(0, 0.13, 0), V(0, 0.11, -0.2), V(0, 0.07, -0.4)], (t) => 0.03 + 0.075 * Math.sin(Math.PI * (0.12 + t * 0.7)), 9)),
  ...[-0.3, 0, 0.3].map((a) => part(1, ball(0.07, Math.sin(a) * 0.1, 0.06, -0.47, 0.7, 0.2, 1.2, 7))), ...both((s) => claw(s, 0.2, 0.09, 0.5, 0.085)).flat(), ...legs([0.14, 0.05, -0.04], 0.26, 0.11),
  ...both((s) => part(2, sweep([V(s * 0.03, 0.16, 0.3), V(s * 0.14, 0.3, 0.55), V(s * 0.3, 0.26, 0.85)], (t) => 0.009 - 0.005 * t, 4))), ...both((s) => part(3, ball(0.02, s * 0.045, 0.18, 0.29, 1, 1, 1, 6))),
])
const moray = () => mergeGeometries([
  part(0, sweep(smooth([V(0, -0.25, -0.5), V(0, 0, -0.25), V(0, 0.12, 0), V(0, 0.15, 0.25), V(0, 0.15, 0.42), V(0, 0.15, 0.5)], 20), (t) => (t > 0.98 ? 0.03 : 0.075 + 0.02 * Math.sin(t * 6)), 11)),
  part(4, sweep([V(0, 0.12, 0.2), V(0, 0.085, 0.36), V(0, 0.065, 0.47)], (t) => 0.055 - 0.015 * t, 8)), ...eyes(0.06, 0.19, 0.4, 0.018),
])
// Garden eels: a bed of them sways over the sand and sinks when the visitor comes.
const eel = () => part(0, sweep([V(0, -0.1, 0), V(0, 0.3, 0.02), V(0, 0.6, 0), V(0, 0.82, 0.04), V(0, 0.9, 0.14)], (t) => 0.036 * (1.12 - t * 0.35), 7))
const cleaner = () => mergeGeometries([
  part(0, sweep([V(0, 0.16, 0.24), V(0, 0.18, 0.08), V(0, 0.17, -0.1), V(0, 0.06, -0.24)], (t) => 0.02 + 0.045 * Math.sin(Math.PI * (0.1 + t * 0.8)), 7)), part(1, ball(0.06, 0, 0.04, -0.3, 1, 0.25, 1, 6)),
  ...both((s) => part(4, sweep([V(s * 0.02, 0.18, 0.24), V(s * 0.16, 0.36, 0.36), V(s * 0.34, 0.34, 0.6)], (t) => 0.009 - 0.004 * t, 4))), ...legs([0.12, 0.04, -0.04], 0.12, 0.13), ...both((s) => part(3, ball(0.02, s * 0.035, 0.2, 0.21, 1, 1, 1, 6))),
])

// fins: how much the side fins row; animals that steer with them keep them still.
// flat: what does the pushing. 0 tail sideways, 1 tail up and down, 2 wings, 3 tall fins sculling together, 4 a jet.
// How each one lives. ways: 0 circles over its home, 1 stays and watches, 2 creeps, 3 leaps from the surface, 4 crosses in a group.
const material = ({ colors: [a, b, c], skin = 0, way = 0, beat = 6, bend = 0.1, shy = 2, flat = 0, sink = 0, fins = 0.25 }) => gouache({
  uniforms: { uA: tones(a), uB: tones(b), uC: tones(c ?? 'foam'), uSkin: { value: skin }, uLife: { value: new Vector4(way, beat, bend, shy) }, uFlat: { value: flat }, uFins: { value: fins }, uSink: { value: sink } },
  vertexHead: 'attribute float aPart; attribute vec4 aPath; varying float vRaw; uniform vec4 uLife; uniform float uFlat, uFins, uSink;',
  move: /* glsl */ `
    vRaw = aPart;
    vec3 home = (modelMatrix * instanceMatrix[3]).xyz;
    float size = length(instanceMatrix[0].xyz), own = aPath.w * 6.2832;
    // At night those with a sink go down to their coral and barely stir. Position, not rate, so nobody jumps.
    float sleep = uSink > 0.0 ? smoothstep(0.7, 1.0, uGlow) : 0.0;
    float back = max(0.0, 0.45 - p.z), beat = uTime * uLife.y + own * 3.0;
    if (uLife.x < 0.5 || uLife.x > 2.5) {
      // The wave has to run from the head (+z) to the tail, or the animal seems to swim backward.
      // Whoever leaps glides with everything still while in the air.
      float work = uLife.x == 3.0 ? 1.0 - smoothstep(0.45, 0.5, fract(uTime * 0.09 + aPath.w)) : 1.0;
      if (uFlat < 0.5) p.x += sin(beat + p.z * 5.0) * uLife.z * back * back * (1.0 - 0.6 * sleep) * work;
      else if (uFlat < 1.5) p.y += sin(beat + p.z * 3.2) * uLife.z * back * back;
      else if (uFlat < 2.5) p.y += sin(uTime * uLife.y + own - abs(p.x) * 4.0) * uLife.z * p.x * p.x * 3.0;
      else if (uFlat < 3.5) p.x += sin(beat + p.z * 3.0) * uLife.z * max(0.0, abs(p.y) - 0.25);
      else {
        // The mantle snaps shut and pushes; the arms close behind it and drift open again.
        float jet = pow(sin(beat) * 0.5 + 0.5, 4.0), arms = smoothstep(-0.25, -0.6, p.z);
        p.xy *= mix(1.0 - 0.24 * jet, 1.5 - 0.7 * jet, arms);
        p.z += 0.16 * sin(beat - 1.2);
        if (aPart == 1.0) p.y += sin(uTime * 7.0 + p.z * 14.0) * abs(position.x) * 0.35;
      }
      if (aPart == 1.0 && abs(position.x) > 0.05 && uFlat < 3.5) {
        float row = uTime * max(uLife.y * 0.7, 2.6) + own;
        p.y += sin(row) * abs(position.x) * uFins * work;
        p.z += cos(row) * abs(position.x) * uFins * 0.5 * work;
      }
    }
    if (aPart == 2.0) p.y += max(0.0, sin(uTime * 9.0 + position.z * 40.0 + sign(position.x))) * 0.03;
    vec3 shift = vec3(0.0);
    if (uLife.x < 0.5) {
      float turn = uTime * aPath.y / max(aPath.x, 0.4) + own, way = sign(aPath.y);
      vec3 at = vec3(cos(turn), 0.0, sin(turn)) * aPath.x * (1.0 - 0.6 * sleep) + vec3(0.0, sin(uTime * 0.6 + own) * aPath.z * (1.0 - 0.8 * sleep) - uSink * sleep, 0.0);
      vec3 off = home + at - uFish;
      float near = length(off) + 0.001;
      at += off / near * uLife.w * (1.0 - smoothstep(uLife.w * 0.4, uLife.w * 1.9, near));
      vec2 h = vec2(-sin(turn), cos(turn)) * way;
      p = vec3(p.x * h.y + p.z * h.x, p.y, p.z * h.y - p.x * h.x);
      n = vec3(n.x * h.y + n.z * h.x, n.y, n.z * h.y - n.x * h.x);
      shift = at;
    } else if (uLife.x < 1.5) {
      // Peeks out, and draws back from whoever comes close.
      float near = 1.0 - smoothstep(uLife.w * 0.5, uLife.w * 1.4, distance(home, uFish));
      p.x += sin(uTime * uLife.y + own + p.y * 3.0) * uLife.z * (abs(p.y) + max(0.0, p.z));
      p += normalize(vec3(0.0, -aPath.y, -aPath.x) - 0.0001) * near * aPath.z;
      p.z += sin(uTime * 0.7 + own) * 0.06 * aPath.x;
    } else if (uLife.x < 2.5) {
      p.y += sin(uTime * uLife.y + position.z * 9.0 + own) * uLife.z * 0.3 * position.y;
      p.z += sin(uTime * 0.13 * aPath.y + own) * aPath.x;
    } else if (uLife.x < 3.5) {
      // Runs under the surface, takes off, glides and falls back, over and over.
      float k = fract(uTime * 0.09 + aPath.w), air = max(0.0, sin((k - 0.45) * 5.7) * step(0.45, k));
      float slope = k > 0.45 ? cos((k - 0.45) * 5.7) * 0.5 : 0.0;
      p.yz = vec2(p.y + p.z * slope, p.z - p.y * slope);
      shift = vec3(0.0, air * 2.6 - 0.9, (k - 0.5) * aPath.x) ;
      p *= smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.94, 1.0, k));
    } else p += vec3(sin(uTime * 0.5 + own) * 0.12, sin(uTime * 0.8 + own) * 0.12, sin(uTime * 0.4 + own * 2.0) * 0.2);
    // Squid leave a cloud of ink between them and the visitor.
    if (aPart == 5.0) {
      float scare = 1.0 - smoothstep(1.2, 4.0, distance(home + shift, uFish));
      p = mix(vec3(0.0), p * (1.0 + 0.2 * sin(position * 30.0 + uTime * 2.0).x), smoothstep(0.3, 0.9, scare));
    }
    if (uLife.x == 0.0) p += shift / size;
    else if (uLife.x == 3.0) p += shift / size;
  `,
  head: `${FISHY} varying float vRaw; uniform vec3 uA[3], uB[3], uC[3]; uniform int uSkin;`,
  paint: /* glsl */ `
    float kind = floor(vRaw + 0.5);
    if (kind == 5.0 && noise(vWorld * 2.2 + uTime * 0.3) < 0.42) discard;
    light += 0.1 + web * 0.18;
    vec3 a = threeTones(uA, light), b = threeTones(uB, light), c = threeTones(uC, light), q = vObj;
    col = kind == 1.0 || kind == 4.0 ? b : a;
    if (uSkin == 1) { // clown: three white bands with dark lines
      float band = min(min(abs(q.z - 0.24), abs(q.z + 0.02)), abs(q.z + 0.29));
      col = kind == 1.0 ? mix(a, b, edge(0.75, vGrow)) : mix(b, a, edge(0.075, band));
      if (kind == 0.0) col = mix(c, col, edge(0.052, band));
    } else if (uSkin == 2) { // blue tang: a dark sweep on the side, a bright tail
      float sweep1 = length((q.yz - vec2(0.03, -0.02)) * vec2(1.7, 0.8));
      if (kind == 0.0) col = mix(c, a, edge(0.03, abs(sweep1 - 0.17) - 0.035));
      if (kind == 1.0) col = q.z < -0.36 ? b : a;
    } else if (uSkin == 3) { // butterfly and angel: upright bands, one through the eye
      float band = min(abs(q.z - 0.36), min(abs(q.z - 0.1), abs(q.z + 0.16)));
      col = mix(b, a, edge(0.035, band));
      if (kind == 1.0) col = mix(a, c, edge(0.7, vGrow));
    } else if (uSkin == 4) { // lionfish: many stripes
      col = mix(b, a, edge(0.5, fract((kind == 1.0 ? vGrow * 1.2 : q.z * 1.6) * 5.0 + noise(q * 9.0) * 0.6)));
    } else if (uSkin == 5) { // mandarin and slugs: winding ribbons
      float maze = abs(noise(q * 13.0 + vSeed * 7.0) - 0.5);
      col = mix(b, col, edge(0.075, maze));
      if (kind == 1.0 || kind == 4.0) col = mix(b, c, edge(0.6, vGrow));
    } else if (uSkin == 6) { // parrot: scales with a rosy rim
      vec2 g = vec2(q.z * 15.0, q.y * 13.0); g.x += 0.5 * mod(floor(g.y), 2.0);
      if (kind == 0.0) col = mix(a, b, edge(0.42, length(fract(g) - 0.5)) * step(q.z, 0.3));
    } else if (uSkin == 7) { // spots over a pale belly
      float spot = length(fract(q.xz * 11.0 + 0.3 * floor(q.zx * 11.0)) - 0.5);
      col = mix(c, col, max(edge(0.26, spot), 1.0 - step(0.0, q.y)));
      col = mix(c, col, edge(-0.03, q.y + 0.02 * sin(q.z * 20.0)));
    } else if (uSkin == 8) { // countershaded: dark back, pale belly, dark tips
      col = mix(c, a, edge(-0.02, q.y + (noise(q * 9.0) - 0.5) * 0.02));
      if (kind == 1.0) col = mix(a, b, edge(0.8, vGrow));
      if (kind == 0.0) col = mix(a * 0.6, col, edge(0.008, min(abs(fract(q.z * 34.0) - 0.5) * 0.03 + 0.002, 1.0) + step(0.03, abs(q.z - 0.27)) + step(0.03, abs(q.y))));
    } else if (uSkin == 9) { // rings along the body
      col = mix(b, a, edge(0.5, fract((q.y + q.z) * 9.0)));
    } else if (uSkin == 10) { // freckles
      col = mix(col, kind == 0.0 ? b : a, edge(0.66, noise(q * 17.0)));
    }
    // Those that swim with the tail are the ones with scales.
    ${flat || way || skin === 8 ? '' : 'if (kind < 1.5) col = fishy(col, q, N, kind, vWorld);'}
    if (kind == 3.0) {
      vec3 eye = normalize(cameraPosition - vWorld);
      float into = dot(N, eye);
      col = mix(vec3(1.0, 0.98, 0.92), uB[2] * 0.8, edge(0.36, into));
      col = mix(col, vec3(0.012, 0.006, 0.035), edge(0.62, into));
      col = mix(col, vec3(1.0), edge(0.93, dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))));
    }
    if (kind == 5.0) col = vec3(0.03, 0.02, 0.08);
    // At night: a row of lights along the flank, the edges of the fins and every ornament. Sharks and dolphins stay dark.
    else if (uGlow > 0.7 && uSkin != 8 && kind != 3.0) {
      float dots = 1.0 - edge(0.3, length(vec2(fract(q.z * 13.0) - 0.5, (q.y + 0.03) * 13.0)));
      float where = kind == 0.0 ? dots : kind == 1.0 ? edge(0.8, vGrow) * 0.5 : kind == 4.0 ? 0.6 : 0.0;
      glow = alive(mix(uPlankton, b, 0.45), vWorld) * where;
    }
  `,
})

const rocks = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 5)
const rock = () => rocks[Math.floor(rand() * rocks.length)]
const UP = V(0, 1, 0)
const level = (yaw) => new Quaternion().setFromAxisAngle(UP, yaw)
// Homes: position, turn and path (radius, speed, rise, own).
const overRock = (lift, wide, speed, many = 1) => {
  let k, turn = 0, a = 0
  return (i) => {
    if (i % many === 0) { k = rock(); a = rand() * 6.28 }
    turn = (rand() < 0.5 && many === 1 ? -1 : 1) * speed * range(0.85, 1.15)
    const x = k.x + Math.cos(a) * k.r * 0.5 + (many > 1 ? range(-0.7, 0.7) : 0), z = k.z + Math.sin(a) * k.r * 0.5 + (many > 1 ? range(-0.7, 0.7) : 0)
    return clearing(x, z, range(...wide), range(...lift), turn, many > 1 ? 0.25 : 0.5, many > 1 ? (i % many) / many * 0.35 : rand())
  }
}
// High enough for the whole circle and for the small one of the night.
function clearing(x, z, r, lift, speed, rise, own) {
  let top = -Infinity
  for (let i = 0; i < 24; i++) for (const k of [0, 0.4, 0.8, 1.1]) top = Math.max(top, floor(x + Math.cos(i * 0.262) * r * k, z + Math.sin(i * 0.262) * r * k))
  return { pos: V(x, Math.min(top + lift, SURFACE - 2), z), path: [r, speed, rise, own] }
}
const patrol = (list, lift, speed) => (i) => { const [x, z, r] = list[i % list.length]; return clearing(x * WIDE, z * WIDE, r * WIDE, lift, speed * (i % 2 ? -1 : 1), 0.7, rand()) }
const onFloor = (ring, path = [0, 0, 0, 0], lean = 1) => () => {
  let x, z
  do { const k = rock(), a = rand() * 6.28, d = k.r * range(...ring); x = k.x + Math.cos(a) * d; z = k.z + Math.sin(a) * d } while (Math.hypot(x - DEN.x, z - DEN.z) < 5.4 || Math.hypot(x, z) < 6)
  const up = V(floor(x - 0.4, z) - floor(x + 0.4, z), 0.8, floor(x, z - 0.4) - floor(x, z + 0.4)).normalize().lerp(UP, 1 - lean).normalize()
  return { pos: V(x, floor(x, z), z), turn: new Quaternion().setFromUnitVectors(UP, up).multiply(level(rand() * 6.28)), path: [...path.slice(0, 3), rand()] }
}
// Looks out from the foot of a rock.
const den = (i) => {
  const k = rocks[(i * 5 + 2) % rocks.length], a = i * 2.4, x = k.x + Math.cos(a) * k.r * 0.95, z = k.z + Math.sin(a) * k.r * 0.95
  return { pos: V(x, floor(x, z) + 0.12, z), turn: level(Math.atan2(Math.cos(a), Math.sin(a))), path: [1, 0.2, 0.55, rand()] }
}
const bed = (many) => { let c; return (i) => {
  if (i % many === 0) do { const z = range(20, 100) * WIDE; c = [pathX(z) + (rand() < 0.5 ? -1 : 1) * range(5, 14), z] } while (mounds.some((k) => Math.hypot(k.x - c[0], k.z - c[1]) < k.r + 3))
  const x = c[0] + range(-1.8, 1.8), z = c[1] + range(-1.8, 1.8)
  return { pos: V(x, floor(x, z), z), turn: level(range(-0.4, 0.4)), path: [0, 1, 1, rand()] }
} }

// Written as: shape, how many, size, homes, look. radius and reach decide when it is skipped.
const SPECIES = {
  clown: { make: () => fish({ tall: 0.17, wide: 0.55, tail: 0.13, top: 0.07, low: 0.07, fork: 0.03 }), n: 30, size: [0.55, 0.8], look: { sink: 0.35, colors: ['coral', 'wine', 'foam'], skin: 1, beat: 13, shy: 1.2 } },
  tang: { make: () => fish({ tall: 0.24, wide: 0.34, tail: 0.19, top: 0.07, low: 0.06 }), n: 36, size: [0.8, 1.1], home: overRock([2.4, 3.4], [3, 5], 1.7, 9), look: { sink: 1.4, colors: ['azure', 'peach', 'whale'], skin: 2, beat: 10, shy: 2.6 } },
  butterfly: { make: () => fish({ tall: 0.29, wide: 0.24, nose: 0.55, tail: 0.13, top: 0.1, low: 0.1, fork: 0.02 }), n: 26, size: [0.7, 1], home: overRock([1.3, 2.4], [0.8, 2], 0.7, 2), look: { sink: 0.5, colors: ['foam', 'whale', 'peach'], skin: 3, beat: 7 } },
  angel: { make: () => fish({ tall: 0.3, wide: 0.26, tail: 0.17, top: 0.26, low: 0.24, fork: 0.02 }), n: 14, size: [1.2, 1.7], home: overRock([1.8, 3], [2, 3.6], 0.9), look: { sink: 0.8, colors: ['lagoon', 'whale', 'lime'], skin: 3, beat: 5 } },
  lionfish: { make: lion, n: 9, size: [1.3, 1.8], home: overRock([1, 1.8], [0.8, 1.8], 0.28), look: { colors: ['foam', 'wine'], skin: 4, beat: 2, bend: 0.04, fins: 0.4, shy: 1.4 } },
  mandarin: { make: () => fish({ tall: 0.14, wide: 0.8, nose: 0.3, tail: 0.13, top: 0.18, low: 0.05, side: 0.2, fork: 0.03 }), n: 22, size: [0.4, 0.55], home: overRock([0.7, 1], [0.4, 0.9], 0.3), look: { sink: 0.3, colors: ['azure', 'coral', 'lagoon'], skin: 5, beat: 6, shy: 1 } },
  parrot: { make: () => fish({ tall: 0.2, wide: 0.55, nose: 0.3, tail: 0.17, top: 0.06, low: 0.05, fork: 0.03 }), n: 14, size: [1.5, 2.1], home: overRock([1.6, 2.6], [2.4, 4.4], 1.3), look: { sink: 0.7, colors: ['lagoon', 'anemone'], skin: 6, beat: 7, shy: 2.6 } },
  puffer: { make: puffer, n: 10, size: [0.8, 1.2], home: overRock([1.2, 2], [0.8, 2], 0.4), look: { sink: 0.4, colors: ['shell', 'peach', 'foam'], skin: 7, beat: 8, bend: 0.03, fins: 0.7, shy: 1.5 } },
  sunfish: { make: sunfish, n: 2, size: [4.6, 5.4], home: patrol([[34, 26, 10], [-40, 108, 8]], 9, 0.8), reach: 130, look: { colors: ['jelly', 'whale'], skin: 10, beat: 2, flat: 3, bend: 0.4, shy: 4 } },
  flying: { make: flying, n: 14, size: [0.9, 1.3], home: () => { const z = range(6, 150) * WIDE; return { pos: V(pathX(z) + range(-24, 24), SURFACE, z), path: [range(16, 26), 0, 0, rand()] } }, radius: 15, reach: 130, look: { colors: ['whale', 'jelly', 'foam'], skin: 8, way: 3, beat: 20, bend: 0.12, fins: 0 } },
  napoleon: { make: () => fish({ tall: 0.26, wide: 0.5, nose: 0.34, tail: 0.18, top: 0.05, low: 0.05, fork: 0.03, eye: 0.03 }), n: 3, size: [3.2, 4], home: patrol([[-14, 34, 9], [20, 66, 9], [-18, 78, 8]], 2.6, 1), reach: 120, look: { sink: 0.9, colors: ['lagoon', 'moss'], skin: 6, beat: 3, shy: 3.4 } },
  barracuda: { make: () => fish({ tall: 0.07, wide: 0.7, nose: 0.36, tail: 0.13, top: 0.06, low: 0.05, side: 0.08, eye: 0.022 }), n: 8, size: [2.2, 2.8], home: overRock([4.6, 6], [5, 8], 0.8, 4), look: { colors: ['jelly', 'whale', 'foam'], skin: 8, beat: 4, bend: 0.06, shy: 3 } },
  blacktip: { make: () => shark('point'), n: 4, size: [5, 6.2], home: patrol([[4, 48, 24], [-6, 84, 20], [18, 30, 17], [-20, 52, 16]], 3.4, 2.4), reach: 130, look: { colors: ['stone', 'ink', 'foam'], skin: 8, beat: 3.4, bend: 0.16, fins: 0, shy: 5 } },
  hammerhead: { make: () => shark('hammer'), n: 3, size: [6.4, 7.6], home: patrol([[34, 96, 15], [-32, 118, 14], [30, 128, 16]], 7, 2.2), reach: 140, look: { colors: ['stone', 'whale', 'foam'], skin: 8, beat: 2.8, bend: 0.16, fins: 0, shy: 5 } },
  eagle: { make: stingray, n: 5, size: [2.8, 3.6], home: patrol([[8, 20, 12], [-24, 60, 10], [20, 82, 12], [-10, 104, 11], [0, 134, 14]], 1.6, 1.7), reach: 120, look: { colors: ['whale', 'whale', 'foam'], skin: 7, flat: 2, beat: 2.4, bend: 0.32, shy: 3 } },
  squid: { make: squid, n: 14, size: [0.9, 1.3], home: overRock([3.6, 5], [2.4, 4], 1.1, 7), look: { colors: ['anemone', 'peach', 'ruby'], skin: 10, beat: 4, flat: 4, shy: 3.4 } },
  seahorse: { make: seahorse, n: 24, size: [0.7, 1], home: onFloor([0.6, 1.2], [0, 0, 0], 0.2), look: { colors: ['peach', 'coral'], skin: 9, way: 1, beat: 1.4, bend: 0.05, shy: 1.4 } },
  slugs: { make: slug, n: 46, size: [0.5, 0.95], home: onFloor([0.2, 1.1], [0.3, 1, 0]), look: { colors: ['jelly', 'coral', 'foam'], skin: 5, way: 2, beat: 2, bend: 0.5 } },
  cucumber: { make: cucumber, n: 22, size: [0.9, 1.5], home: onFloor([1.1, 1.7], [0.4, 0.6, 0]), look: { colors: ['wine', 'coral'], skin: 10, way: 2, beat: 1.2, bend: 0.5 } },
  hermit: { make: hermit, n: 34, size: [0.8, 1.3], home: onFloor([1.1, 1.8], [1.2, 1.6, 0]), look: { colors: ['coral', 'peach'], skin: 9, way: 2, beat: 5, bend: 0.12 } },
  lobster: { make: lobster, n: 14, size: [1.2, 1.7], home: den, look: { colors: ['ruby', 'coral'], skin: 10, way: 1, beat: 1.2, bend: 0.03, shy: 2.6 } },
  moray: { make: moray, n: 12, size: [1.7, 2.4], home: (i) => { const d = den(i + 14); d.pos.y += 0.35; return d }, look: { colors: ['moss', 'peach'], skin: 10, way: 1, beat: 1.5, bend: 0.12, shy: 2.6 } },
  eels: { make: eel, n: 90, size: [0.8, 1.3], home: bed(18), look: { colors: ['foam', 'shell'], skin: 9, way: 1, beat: 1.8, bend: 0.16, shy: 4 } },
  cleaners: { make: cleaner, n: 40, size: [0.6, 0.9], home: onFloor([0.1, 0.8], [0.15, 2, 0]), look: { colors: ['ruby', 'foam'], skin: 3, way: 2, beat: 6, bend: 0.3 } },
}

function populate(name, { make, n, size, home, look, radius, reach = 60 }) {
  const mesh = new InstancedMesh(make(), material(look), n), path = new Float32Array(n * 4), m = new Matrix4(), q = new Quaternion()
  for (let i = 0; i < n; i++) {
    const h = home(i), s = range(...size)
    path.set(h.path, i * 4)
    mesh.setMatrixAt(i, m.compose(h.pos, h.turn ?? q.identity(), V(s, s, s)))
  }
  const extra = new InstancedBufferAttribute(path, 4)
  mesh.geometry.setAttribute('aPath', extra)
  mesh.name = name
  mesh.frustumCulled = false
  const widest = look.way ? 0 : Math.max(...Array.from({ length: n }, (_, i) => path[i * 4]))
  // Only the plentiful ones are halved on weak devices.
  if (reach) thin(mesh, (radius ?? widest + 1.5) / size[0] + 1, reach, extra, n > 20)
  return mesh
}

// Big swimmers that come by. With stay, they keep the visitor company for that many seconds before moving on.
// With delays, each one jumps out of the water that long after the visitor does.
const JUMP = 9, FALL = 12, AIRTIME = (2 * JUMP) / FALL
function passing(mesh, { first, again, speed, side, lift, stay, delays }) {
  const pos = mesh.position, goal = new Vector3(), m = new Matrix4(), tilt = new Matrix4(), at = new Vector3()
  const rest = Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return m.clone() })
  let wait = first, clock = 0, yaw = 0, hand = 1, air = null
  function jump(dt, spout) {
    air += dt
    if (air >= 0) mesh.visible = true
    delays.forEach((delay, i) => {
      const u = air - delay, climb = JUMP - FALL * u
      const w = MathUtils.smoothstep(u, -0.35, 0) * (1 - MathUtils.smoothstep(u, AIRTIME, AIRTIME + 0.4))
      m.multiplyMatrices(rest[i], tilt.makeRotationX(-Math.atan2(climb, 7) * w))
      m.elements[13] = lerp(rest[i].elements[13], SURFACE + JUMP * u - (FALL / 2) * u * u - pos.y, w)
      mesh.setMatrixAt(i, m)
      if ([0, AIRTIME].some((t) => u >= t && u - dt < t)) spout?.(i, at.setFromMatrixPosition(m).applyAxisAngle(UP, yaw).add(pos))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (air > Math.max(...delays) + AIRTIME + 0.4) air = null
  }
  mesh.visible = false
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim, spout) {
      if (delays && air === null && swim.leap === 2 && swim.vel.y > 0) {
        // From afar they come up beside the visitor, unseen until the camera has left the water too.
        if (!mesh.visible || pos.distanceTo(swim.pos) > 25) {
          yaw = swim.yaw
          hand = Math.random() < 0.5 ? 1 : -1
          mesh.visible = false
          pos.set(swim.pos.x + Math.sin(yaw) * 11 + Math.cos(yaw) * 2 * hand, SURFACE - 3, swim.pos.z + Math.cos(yaw) * 11 - Math.sin(yaw) * 2 * hand)
        }
        clock = 0
        air = -0.25
      }
      if (!mesh.visible && air === null) {
        if ((wait -= dt) > 0) return
        yaw = swim.yaw
        hand = Math.random() < 0.5 ? 1 : -1
        clock = 0
        mesh.visible = true
        pos.set(swim.pos.x - Math.sin(yaw) * 58 + Math.cos(yaw) * side * hand, swim.pos.y + lift, swim.pos.z - Math.cos(yaw) * 58 - Math.sin(yaw) * side * hand)
      }
      clock += dt
      if (stay && clock < stay) {
        const f = Math.sin(swim.yaw), g = Math.cos(swim.yaw)
        const lead = air === null ? 5 : 11, out = (air === null ? side : 2) * hand
        goal.set(swim.pos.x + f * lead + g * out, Math.min(swim.pos.y + lift, SURFACE - 2.5), swim.pos.z + g * lead - f * out).sub(pos)
        const far = goal.length()
        pos.addScaledVector(goal, Math.min(speed * dt, far * (1 - Math.exp(-1.6 * dt))) / (far + 0.001))
        yaw += angleDiff(far > 9 ? Math.atan2(goal.x, goal.z) : swim.yaw, yaw) * (1 - Math.exp(-2.5 * dt))
      } else {
        pos.x += Math.sin(yaw) * speed * dt
        pos.z += Math.cos(yaw) * speed * dt
      }
      // Over whatever is ahead, never through the surface.
      let top = -Infinity
      for (const k of [0, 6, 12]) top = Math.max(top, floor(pos.x + Math.sin(yaw) * k, pos.z + Math.cos(yaw) * k))
      const y = clamp(stay && clock < stay ? pos.y : swim.pos.y + lift, top + 4, SURFACE - 2.5)
      pos.y = lerp(pos.y, y, 1 - Math.exp(-0.9 * dt))
      mesh.rotation.y = yaw
      if (air !== null) jump(dt, spout)
      if (clock > (stay || 4) && pos.distanceTo(swim.pos) > 75) { mesh.visible = false; wait = again * (0.8 + Math.random() * 0.5) }
    },
  }
}

// Cleaning station: a big grouper hangs over its rock with the mouth open while shrimps and two wrasses go over it.
function createStation() {
  const L = 4.8, N = 18, W = 0.62
  const girth = (t) => (t < 0.42 ? lerp(0.088, 0.185, Math.sin((t / 0.42) * Math.PI / 2)) : lerp(0.045, 0.185, Math.max(0, Math.cos(((t - 0.42) / 0.58) * Math.PI / 2)) ** 0.9))
  const at = (z) => girth((0.5 - z) / 0.86)
  const body = mergeGeometries([
    part(0, sweep(Array.from({ length: N }, (_, i) => V(0, 0, 0.5 - (i / (N - 1)) * 0.86)), girth, 22, 0, 0.3).scale(W, 1, 1)),
    // Lips, and the throat behind them.
    part(4, withGrow(new TorusGeometry(0.088, 0.02, 8, 24), () => 0).scale(W, 1, 1).translate(0, 0, 0.5)),
    part(6, sweep([V(0, 0, 0.5), V(0, 0, 0.36), V(0, 0, 0.24)], (t) => 0.086 - 0.07 * t, 16).scale(W, 1, 1)),
    ...both((s) => part(2, ball(0.115, s * 0.075, -0.005, 0.2, 0.32, 1.05, 0.8, 16))),
    fin([[0, 0, -0.32], [0, 0.15, -0.44], [0, 0.17, -0.55], [0, 0.06, -0.58], [0, -0.06, -0.58], [0, -0.17, -0.55], [0, -0.15, -0.44]]),
    // Spiny back fin, one spike after another.
    part(1, leaf([...Array(17)].flatMap((_, i) => { const z = 0.2 - i * 0.026; return [0, at(z) * 0.9, z, 0, at(z) + (i % 2 ? 0.05 : 0.105) * (1 - i * 0.012), z - 0.02] }), [...Array(34)].map((_, i) => i % 2), [...Array(16)].flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))),
    fin([[0, -at(-0.12) * 0.8, -0.1], [0, -at(-0.14) - 0.1, -0.18], [0, -at(-0.2) - 0.09, -0.25], [0, -at(-0.24), -0.27]]),
    ...both((s) => fin([[s * 0.105, -0.05, 0.1], [s * 0.2, 0.04, 0], [s * 0.27, 0, -0.06], [s * 0.26, -0.08, -0.08], [s * 0.18, -0.12, -0.03]])),
    ...both((s) => fin([[s * 0.05, -0.16, 0.12], [s * 0.09, -0.27, 0.03], [s * 0.05, -0.25, 0]])),
    ...both((s) => part(3, ball(0.027, s * 0.098, 0.075, 0.355, 0.6, 1, 1, 14))),
  ]).scale(L, L, L)
  const uOpen = { value: 1 }
  const mesh = new Mesh(body, gouache({
    uniforms: { uOpen, uBody: tones('ruby'), uFin: tones('coral'), uDot: tones('azure') },
    vertexHead: 'attribute float aPart; varying float vRaw; uniform float uOpen;',
    move: /* glsl */ `
      vRaw = aPart;
      float k = smoothstep(1.3, 2.4, p.z), back = max(0.0, 0.3 - p.z);
      p.y *= mix(1.0, mix(0.3, 1.0, uOpen), k);
      p.x += sin(uTime * 1.6 + p.z * 1.2) * back * back * 0.035;
      // Gills and side fins keep it in place.
      if (aPart == 2.0) p.x += sign(p.x) * (0.05 + 0.05 * sin(uTime * 2.2)) * smoothstep(1.4, 0.5, p.z);
      if (aPart == 1.0 && abs(position.x) > 0.3) p.z += sin(uTime * 2.6 + position.y * 2.0) * (abs(position.x) - 0.4) * 0.45;
    `,
    head: 'varying float vRaw; uniform vec3 uBody[3], uFin[3], uDot[3];',
    paint: /* glsl */ `
      float kind = floor(vRaw + 0.5);
      light += 0.1 + web * 0.2 + (noise(vObj * vec3(2.0, 5.0, 2.0)) - 0.5) * 0.14;
      vec3 q = vObj * 3.1 + (noise(vObj * 1.7) - 0.5) * 0.9;
      float row = floor(q.y), dot1 = length(vec2(fract(q.z + 0.5 * mod(row, 2.0)) - 0.5, fract(q.y) - 0.5));
      float on = 1.0 - edge(0.17 + 0.07 * hash(vec3(floor(q.z + 0.5 * mod(row, 2.0)), row, 3.0)), dot1);
      col = threeTones(uBody, light);
      col = mix(col, threeTones(uFin, light + 0.15), max(edge(0.3, -vObj.y), kind == 1.0 ? 0.7 : 0.0));
      col = mix(col, uDot[2], on);
      glow = alive(vec3(0.25, 0.6, 1.0), vWorld) * on * 0.8;
      if (kind == 4.0) col = threeTones(uFin, light + 0.1);
      if (kind == 6.0) { col = mix(uBody[0] * 0.55, uFin[1] * 0.7, smoothstep(1.6, 2.4, vObj.z)); glow = vec3(0.0); }
      if (kind == 3.0) {
        vec3 eye = normalize(cameraPosition - vWorld);
        col = mix(uFin[2], vec3(0.012, 0.006, 0.035), edge(0.6, dot(N, eye)));
        col = mix(col, vec3(1.0), edge(0.94, dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))));
      }
    `,
  }))
  mesh.name = 'grouper'
  // Side on to the route, so whoever follows the turtle sees the whole scene.
  const base = V(STATION.x, floor(STATION.x, STATION.z) + 2.05, STATION.z), q = tour.line.reduce((a, b) => (a.distanceToSquared(base) < b.distanceToSquared(base) ? a : b))
  mesh.rotation.set(-0.16, Math.atan2(q.x - base.x, q.z - base.z) + Math.PI / 2, 0, 'YXZ')
  mesh.position.copy(base)
  // Shrimps stand on the skin: where along the body, how far around it, which way they walk.
  const places = [[0.42, 0.5, 2.8], [0.3, -0.35, 0.4], [0.16, 0.75, 1.9], [0.02, 0.2, 3.3], [-0.12, -0.6, 0.2], [0.24, 1.35, 2.4], [0.1, -1.3, 0.9], [0.46, -0.9, 3.4]]
  const helpers = populate('helpers', {
    make: cleaner, n: places.length, size: [0.62, 0.8], reach: 0, look: { ...SPECIES.cleaners.look, bend: 0.4 },
    home: (i) => {
      const [z, a, yaw] = places[i], r = at(z), out = V(Math.sin(a), Math.cos(a) * W, 0).normalize()
      return { pos: V(Math.sin(a) * r * W, Math.cos(a) * r, z).multiplyScalar(L), turn: new Quaternion().setFromUnitVectors(UP, out).multiply(level(yaw)), path: [0.12, 2.5, 0, rand()] }
    },
  })
  const wrasses = populate('wrasses', {
    make: () => fish({ tall: 0.075, wide: 0.7, tail: 0.1, top: 0.04, low: 0.03, side: 0.08, fork: 0.03 }), n: 3, size: [0.6, 0.75], reach: 0,
    home: (i) => ({ pos: base.clone().add(V(0, 0.3 + i * 0.25, 0)), path: [1.5 + i * 0.35, i % 2 ? -0.7 : 0.8, 0.45, i / 3] }),
    look: { colors: ['azure', 'ink', 'foam'], skin: 8, beat: 11, shy: 1.2 },
  })
  mesh.add(helpers)
  const group = new Group().add(mesh, wrasses)
  return {
    group,
    update(dt, swim) {
      const away = swim.pos.distanceTo(base)
      group.visible = away < 75
      // Shuts its mouth when someone gets too close, and opens again once they back off.
      uOpen.value += ((away < 3.6 ? 0 : 1) - uOpen.value) * (1 - Math.exp(-2.5 * dt))
      mesh.position.y = base.y + Math.sin(shared.uTime.value * 0.55) * 0.12
      mesh.rotation.z = Math.sin(shared.uTime.value * 0.4) * 0.05
    },
  }
}

export function createFauna(reef) {
  const group = new Group(), at = new Vector3(), m = new Matrix4(), homes = []
  const anemones = reef.getObjectByName('anemone')
  for (let i = 0; i < anemones.count; i++) {
    anemones.getMatrixAt(i, m)
    const s = m.getMaxScaleOnAxis()
    if (s > 0.1) homes.push([at.setFromMatrixPosition(m).clone(), s])
  }
  // Clownfish never leave their anemone: two or three to each.
  SPECIES.clown.home = (i) => {
    const [pos, s] = homes[Math.floor(i / 2.5) % homes.length]
    return { pos: pos.clone().add(V(0, s * range(1.1, 1.5), 0)), path: [s * range(0.45, 0.9), range(0.5, 0.9) * (i % 2 ? 1 : -1), 0.15, rand()] }
  }
  for (const [name, kind] of Object.entries(SPECIES)) group.add(populate(name, kind))
  const inGroup = (slots) => (i) => ({ pos: V(...slots[i]), path: [0, 0, 0, i * 0.23] })
  const dolphins = passing(populate('dolphins', {
    make: dolphin, n: 4, size: [3.6, 4.4], reach: 0, home: inGroup([[0, 0, 0], [2.6, 0.7, -3], [-2.2, -0.5, -4.4], [0.8, 1.4, -7]]),
    look: { colors: ['stone', 'whale', 'foam'], skin: 8, way: 4, flat: 1, beat: 11, bend: 0.15, fins: 0 },
  }), { first: 45, again: 110, speed: 15, side: 6, lift: 1.6, stay: 14, delays: [0.1, 0.35, 0.2, 0.5] })
  const whaleshark = passing(populate('whaleshark', {
    make: () => shark('wide'), n: 1, size: [15, 15], reach: 0, home: inGroup([[0, 0, 0]]),
    look: { colors: ['whale', 'whale', 'foam'], skin: 7, way: 4, beat: 2.8, bend: 0.12, fins: 0 },
  }), { first: 95, again: 200, speed: 9, side: 15, lift: 6, stay: 0 })
  const station = createStation()
  group.add(dolphins.mesh, whaleshark.mesh, station.group)
  return { group, dolphins, whaleshark, update(dt, swim, spout) { dolphins.update(dt, swim, spout); whaleshark.update(dt, swim); station.update(dt, swim) } }
}
