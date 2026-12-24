// Three things nobody is told about: a pearl, a statue and two characters written in coral. No counter, no prize.
import { Color, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, SphereGeometry } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, shared, tones } from './gouache.js'
import { thin } from './reef.js'
import { ball, build, part, sweep, V, withGrow } from './shapes.js'
import { colliders, floor, random, SECRETS } from './world.js'

const { clamp, smoothstep } = MathUtils
const rand = random(59)
const range = (a, b) => a + rand() * (b - a)
const onFloor = ([x, z], up = 0) => V(x, floor(x, z) + up, z)

// One scalloped half. The front of every face looks into the shell. side: 1 the bowl, -1 the lid.
function half(side) {
  const pos = [], grow = [], index = [], A = 72, R = 9
  for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
    const u = r / R, t = (a / A) * Math.PI * 2, back = Math.cos(t) < 0 ? 1 + 0.1 * Math.cos(t) : 1
    const y = 0.85 * side * (u * u - 1) + 0.17 * u ** 4 * Math.cos(t * 9) * smoothstep(Math.cos(t), -0.9, -0.2)
    pos.push(Math.sin(t) * u * 2.3 * back, y, Math.cos(t) * u * 1.8 + 1.8)
    grow.push(u)
    if (r < R && a < A) {
      const q = r * (A + 1) + a, w = q + A + 1
      index.push(...(side > 0 ? [q, w, q + 1, q + 1, w, w + 1] : [q, q + 1, w, q + 1, w + 1, w]))
    }
  }
  return build(pos, grow, index)
}
function createOyster() {
  const group = new Group()
  const shell = gouache({
    uniforms: { uShell: tones('stone'), uMoss: tones('moss'), uInner: tones('foam') },
    head: 'uniform vec3 uShell[3], uMoss[3], uInner[3];',
    paint: /* glsl */ `
      if (gl_FrontFacing) {
        // Mother of pearl: colour that turns with the eye.
        float turn = dot(N, normalize(cameraPosition - vWorld)) * 5.0 + noise(vObj * 1.6) * 3.0;
        col = threeTones(uInner, light + 0.2) * (0.86 + 0.14 * cos(turn + vec3(0.0, 2.1, 4.2)));
        glow = uPlankton * 0.10 * (1.0 - vGrow * 0.6);
      } else {
        float ring = fract(vGrow * 6.0 + noise(vObj * 2.0) * 0.5);
        light += (ring - 0.5) * 0.22 + web * 0.2;
        col = mix(threeTones(uShell, light), threeTones(uMoss, light), edge(0.62, noise(vWorld * 1.7)));
        glow = colonies(vWorld * 1.4) * 0.4;
      }
    `,
  })
  const bowl = new Mesh(half(1), shell), lid = new Mesh(half(-1), shell)
  const pearl = new Mesh(ball(0.98, 0, 0, 0, 1, 1, 1, 40), gouache({
    uniforms: { uTone: tones('foam') }, head: 'uniform vec3 uTone[3];',
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld);
      col = threeTones(uTone, light + 0.1) * (0.88 + 0.12 * cos(dot(N, eye) * 6.0 + vec3(0.0, 2.1, 4.2)));
      col = mix(col, vec3(1.0), edge(0.95, dot(N, normalize(eye + uSun))));
      glow = mix(uPlankton, vec3(1.0, 0.86, 0.9), 0.4 + 0.4 * N.y) * (0.34 + 0.08 * sin(uTime * 1.3));
    `,
  }))
  lid.userData.noShade = true
  pearl.position.set(0, 0.25, 1.95)
  group.add(bowl, lid, pearl)
  group.scale.setScalar(1.25)
  group.position.copy(onFloor(SECRETS.pearl, 0.7))
  // Opens toward the ship.
  group.rotation.set(0, -Math.PI / 2, 0.06)
  group.updateMatrixWorld()
  const heart = group.localToWorld(V(0, 0.2, 1.9))
  colliders.push({ c: heart, r: 1.7, small: true })
  let open = 0.3
  return {
    group,
    update(dt, swim) {
      const wanted = 1 - smoothstep(swim.pos.distanceTo(heart), 8, 17)
      open += (0.34 + 0.75 * wanted + 0.03 * Math.sin(shared.uTime.value * 0.7) - open) * (1 - Math.exp(-1.4 * dt))
      lid.rotation.x = -open
    },
  }
}

// Old white stone, cracked and overgrown. The temple of the deep is cut from the same.
export const marble = () => gouache({
  uniforms: { uTone: tones('foam'), uMoss: tones('moss'), uShade2: tones('stone') },
  head: 'uniform vec3 uTone[3], uMoss[3], uShade2[3];',
  paint: /* glsl */ `
    light += (noise(vWorld * vec3(2.0, 5.0, 2.0)) - 0.5) * 0.16 + web * 0.25;
    col = mix(threeTones(uShade2, light + 0.1), threeTones(uTone, light), 0.62);
    // Moss on what looks up, cracks everywhere else.
    col = mix(col, threeTones(uMoss, light - 0.05), edge(0.8, N.y * 0.62 + noise(vWorld * 1.1) * 0.55));
    float crack = abs(noise(vWorld * 1.3 + 9.0) - 0.5) + noise(vWorld * 5.0) * 0.03;
    col = mix(col * 0.55, col, edge(0.022, crack));
    glow = alive(uPlankton * 0.4, vWorld) * (1.0 - edge(0.012, crack));
  `,
})
// The head of a giant with its crown of shells, sculpted by pushing the points of a ball in and out.
export function giant() {
  const bump = (x, y, X, Y, w, h) => Math.exp(-(((x - X) / w) ** 2) - ((y - Y) / h) ** 2)
  const g = mergeVertices(withGrow(new SphereGeometry(1, 150, 110), () => 0), 1e-4), p = g.attributes.position, d = V()
  for (let i = 0; i < p.count; i++) {
    const { x, y, z } = d.fromBufferAttribute(p, i), s = Math.abs(x), front = smoothstep(z, 0.15, 0.5)
    // Where the face ends and the combed hair begins.
    const hair = Math.max(smoothstep(y + 0.35 * s * s, 0.55, 0.62), 1 - smoothstep(z + 0.25 * y, 0.1, 0.2))
    let k = 0
    k += 0.24 * Math.exp(-((x / (0.07 + 0.05 * smoothstep(-y, -0.1, 0.12))) ** 2)) * smoothstep(-y, -0.3, 0.1) * (1 - smoothstep(-y, 0.12, 0.17))
    k -= 0.1 * bump(s, y, 0.29, 0.12, 0.17, 0.1)
    k += 0.075 * bump(s, y, 0.3, 0.09, 0.12, 0.065) - 0.03 * bump(s, y, 0.3, 0.055, 0.13, 0.014)
    k += 0.055 * bump(s, y, 0.29, 0.255 - 0.25 * (s - 0.25) ** 2, 0.22, 0.045)
    k += 0.05 * bump(s, y, 0.42, -0.14, 0.16, 0.16)
    k += 0.065 * bump(s, y, 0.05, -0.31, 0.12, 0.035) + 0.07 * bump(x, y, 0, -0.4, 0.12, 0.04) - 0.035 * bump(x, y, 0, -0.355, 0.2, 0.012)
    k += 0.1 * bump(x, y, 0, -0.62, 0.17, 0.12)
    k = k * front * (1 - hair) + hair * (0.1 + 0.022 * Math.sin(Math.atan2(x, y + 0.2) * 26 + z * 7))
    const jaw = 1 - 0.3 * smoothstep(-y, 0.05, 0.9)
    p.setXYZ(i, x * 0.8 * jaw * (1 + k), y * 1.12 * (1 + k * 0.4), z * 0.94 * (1 + k))
  }
  g.computeVertexNormals()
  // A crown of shells.
  const crown = Array.from({ length: 13 }, (_, i) => {
    const a = -1.5 + i * 0.25, tall = 0.24 - 0.012 * Math.abs(i - 6)
    return ball(1, 0, 0, 0, 0.115, tall, 0.06, 12).rotateX(-0.25).translate(0, 0.62 + tall * 0.6, 0.86).rotateY(a)
  })
  return { face: g, crown: mergeGeometries(crown), neck: sweep([V(0, -0.7, -0.15), V(0, -1.8, -0.2)], () => 0.5, 20) }
}
// A statue of him from long ago, sunk in the sand, with a hand that still reaches up.
function createStatue() {
  const head = mergeGeometries(Object.values(giant()).map((k) => part(0, k)))
  const finger = (x, long, lean, z = 0) => sweep([V(x, 0.75, z), V(x * 1.25, 0.75 + long * 0.5, z + 0.1), V(x * 1.3 + lean, 0.75 + long * 0.8, z + 0.3), V(x * 1.3 + lean, 0.75 + long, z + 0.62), V(x * 1.3 + lean, 0.78 + long, z + 0.68)], (t) => 0.18 * (t > 0.9 ? 0.55 : 1 - 0.22 * t), 10)
  const hand = mergeGeometries([
    ball(0.62, 0, 0.35, 0, 1, 1.05, 0.42), sweep([V(0, 0.2, 0), V(0, -0.7, -0.1), V(0, -2.4, -0.3)], (t) => 0.42 + 0.08 * t, 14),
    finger(-0.44, 0.95, -0.03), finger(-0.15, 1.2, 0), finger(0.14, 1.12, 0), finger(0.42, 0.85, 0.05),
    sweep([V(-0.45, 0.1, 0.1), V(-0.85, 0.45, 0.3), V(-0.95, 0.8, 0.45), V(-0.95, 0.9, 0.48)], (t) => 0.2 * (t > 0.9 ? 0.55 : 1 - 0.2 * t), 10),
  ].map((k) => part(0, k)))
  const group = new Group(), material = marble(), face = new Mesh(head, material), reach = new Mesh(hand, material)
  // Looks back at whoever starts to swim, sunk to the lips and leaning.
  face.position.copy(onFloor(SECRETS.statue, 0.35))
  face.rotation.set(-0.28, 2.3, 0.3, 'YXZ')
  face.scale.setScalar(3)
  reach.position.copy(onFloor([SECRETS.statue[0] + 5.2, SECRETS.statue[1] + 3.2], 0.5))
  reach.rotation.set(0.12, 2.5, -0.22, 'YXZ')
  reach.scale.setScalar(1.5)
  group.add(face, reach)
  colliders.push({ c: face.position.clone().add(V(0, 0.4, 0)), r: 3, small: true }, { c: reach.position.clone().add(V(0, 0.8, 0)), r: 0.9, small: true })
  return group
}

// 奥山, "deep mountain", on a square of ten by ten. y grows upward.
const STROKES = [
  [
    [[5.3, 10.2], [4.7, 9.3]], [[1.5, 4.4], [1.5, 9.1], [8.5, 9.1], [8.5, 4.4]],
    [[3.2, 8.2], [3.7, 7.5]], [[6.8, 8.2], [6.3, 7.5]], [[2.7, 6.6], [7.3, 6.6]], [[5, 8.3], [5, 4.5]], [[4.3, 6], [3, 4.9]], [[5.7, 6], [7, 4.9]],
    [[0.3, 3.3], [9.7, 3.3]], [[4.9, 3.3], [4.3, 1.8], [3, 0.7], [0.9, -0.2]], [[5.2, 3.3], [6, 1.8], [7.3, 0.7], [9.2, -0.2]],
  ],
  [[[5, 9.4], [5, 0.9]], [[1.1, 6], [1.1, 0.9], [8.9, 0.9], [8.9, 6]]],
]
export const writing = () => STROKES.flatMap((strokes, i) => strokes.flatMap((line) => line.slice(1).flatMap((b, k) => {
  const a = line[k], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.36))
  // Read by someone swimming toward +z, so the right of the page is toward -x.
  return Array.from({ length: n + 1 }, (_, j) => [
    SECRETS.okuyama[0] + 12.6 - i * 13.4 - (a[0] + ((b[0] - a[0]) * j) / n) * 1.18,
    SECRETS.okuyama[1] - 5.9 + (a[1] + ((b[1] - a[1]) * j) / n) * 1.18,
  ])
})))
function createWriting() {
  const knobs = mergeGeometries([[0, 0, 0.3], [0.24, 0.1, 0.2], [-0.2, 0.17, 0.22], [0.02, -0.25, 0.21]].map(([x, z, r]) =>
    withGrow(ball(r, x, r * 0.6, z, 1, 1.25, 1, 9), (_, y) => clamp(y / (r * 1.8), 0, 1))))
  const at = writing()
  const mesh = new InstancedMesh(knobs, gouache({
    uniforms: { uBody: tones('coral'), uTip: tones('peach'), uLit: { value: new Color('#5FF0D0') } },
    head: 'uniform vec3 uBody[3], uTip[3], uLit;',
    paint: /* glsl */ `
      light += (vSeed - 0.5) * 0.12 + 0.08;
      float tip = edge(0.62, vGrow + (noise(vWorld * 5.0) - 0.5) * 0.2);
      col = mix(threeTones(uBody, light), threeTones(uTip, light), tip);
      glow = uLit * tip * (0.5 + 0.4 * NIGHT) * (0.75 + 0.25 * sin(uTime * 0.7 + vWorld.x * 0.3));
    `,
  }), at.length)
  const m = new Matrix4(), q = new Quaternion(), UP = V(0, 1, 0)
  at.forEach((spot, i) => {
    const s = range(0.95, 1.25)
    mesh.setMatrixAt(i, m.compose(onFloor(spot, -0.05), q.setFromAxisAngle(UP, rand() * 6.28), V(s, s, s)))
  })
  mesh.frustumCulled = false
  mesh.name = 'okuyama'
  thin(mesh, 0.8, 110, null, false)
  return mesh
}

export function createSecrets() {
  const group = new Group(), oyster = createOyster()
  group.add(oyster.group, createStatue(), createWriting())
  return { group, update: oyster.update }
}
