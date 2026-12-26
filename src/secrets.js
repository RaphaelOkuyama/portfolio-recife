// Three things nobody is told about: a pearl, a statue and two characters written in coral. No counter, no prize.
import { BufferGeometry, Color, Float32BufferAttribute, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Object3D, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, MARBLE, shared, SOFT, tones } from './gouache.js'
import { afar, thin } from './crowds.js'
import { ball, build, part, sweep, V } from './shapes.js'
import { colliders, floor, random, SECRETS, steep } from './world.js'

const { smoothstep } = MathUtils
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
  const bowl = new Mesh(half(1), shell), lining = new Mesh(half(1), shell), lid = new Mesh(half(-1), shell)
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
  group.add(bowl, lid, pearl, lining)
  group.scale.setScalar(1.25)
  group.position.copy(onFloor(SECRETS.pearl, 0.7))
  // Opens toward the ship.
  group.quaternion.setFromUnitVectors(V(0, 1, 0), steep(...SECRETS.pearl, 2))
  group.rotateY(-Math.PI / 2)
  group.updateMatrixWorld()
  // The bowl goes into the sand, which would show inside: a second bottom lies on top of it.
  const { position } = lining.geometry.attributes, p = V(0, 0, 0)
  for (let i = 0; i < position.count; i++) {
    lining.localToWorld(p.fromBufferAttribute(position, i))
    p.y = Math.max(p.y, floor(p.x, p.z) + 0.06)
    position.setXYZ(i, ...lining.worldToLocal(p))
  }
  lining.geometry.computeVertexNormals()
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

// The temple of the deep is cut from the same stone.
// carved: the geometry knows how dark its folds are.
const marble = (carved = false) => gouache({
  side: FrontSide,
  vertexHead: carved ? 'attribute float aShade; varying float vShade;' : '',
  move: carved ? 'vShade = aShade;' : '',
  uniforms: { uTone: tones('foam'), uMoss: tones('moss'), uShade2: tones('stone') },
  head: `uniform vec3 uTone[3], uMoss[3], uShade2[3]; ${carved ? 'varying float vShade;' : ''} ${SOFT} ${MARBLE}`,
  paint: /* glsl */ `
    ${carved ? 'light = light * mix(0.35, 1.0, vShade) - 0.05;' : ''}
    vec4 rock = marble(uTone, uShade2, uMoss, N, light + web * 0.25, ${carved ? '1.0 - vShade' : '0.0'});
    col = rock.rgb;
    glow = alive(uPlankton * 0.4, vWorld) * rock.w;
  `,
})
// A statue of him from long ago, sunk in the sand, with a hand that still reaches up.
// Its face comes later than the rest, see arm in createSecrets.
function createStatue() {
  // The last ring closes to a point, or one could look into the finger.
  const slim = (r) => (t) => r * (t === 1 ? 0 : t > 0.7 ? 0.55 : 1 - 0.22 * t)
  const finger = (x, long, lean, z = 0) => sweep([V(x, 0.75, z), V(x * 1.25, 0.75 + long * 0.5, z + 0.1), V(x * 1.3 + lean, 0.75 + long * 0.8, z + 0.3), V(x * 1.3 + lean, 0.75 + long, z + 0.62), V(x * 1.3 + lean, 0.78 + long, z + 0.68), V(x * 1.3 + lean, 0.79 + long, z + 0.72)], slim(0.18), 10)
  const hand = mergeGeometries([
    ball(0.62, 0, 0.35, 0, 1, 1.05, 0.42), sweep([V(0, 0.2, 0), V(0, -0.7, -0.1), V(0, -2.4, -0.3)], (t) => 0.42 + 0.08 * t, 14),
    finger(-0.44, 0.95, -0.03), finger(-0.15, 1.2, 0), finger(0.14, 1.12, 0), finger(0.42, 0.85, 0.05),
    sweep([V(-0.45, 0.1, 0.1), V(-0.85, 0.45, 0.3), V(-0.95, 0.8, 0.45), V(-0.95, 0.9, 0.48), V(-0.95, 0.94, 0.49)], slim(0.2), 10),
  ].map((k) => part(0, k)))
  const group = new Group(), material = marble(), face = new Object3D(), reach = new Mesh(hand, material)
  // Looks back at whoever starts to swim, sunk to the lips and leaning.
  face.position.copy(onFloor(SECRETS.statue, 0.35))
  face.rotation.set(-0.28, 2.3, 0.3, 'YXZ')
  face.scale.setScalar(3)
  reach.position.copy(onFloor([SECRETS.statue[0] + 5.2, SECRETS.statue[1] + 3.2], 0.5))
  reach.rotation.set(0.12, 2.5, -0.22, 'YXZ')
  reach.scale.setScalar(1.5)
  group.add(face, reach)
  colliders.push({ c: face.position.clone().add(V(0, 0.4, 0)), r: 3, small: true }, { c: reach.position.clone().add(V(0, 0.8, 0)), r: 0.9, small: true })
  return { group, face }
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
// Corals with blossoms like those of a cherry tree: five notched petals around a golden heart, on a short stem. aGrow: 0 to 0.3 on the
// stem, up to 1 along a petal, 2 on the heart. aMark: the middle of its own blossom, so the petals can fold up around it.
// Gives the shape and a lighter one of the same points: petals of three triangles, half a stem and a flat heart.
function blossoms() {
  const pos = [], grow = [], mark = [], index = [], less = [], light = new BufferGeometry()
  for (const [x, z, high, r, turn] of [[-0.05, -0.02, 0.5, 0.41, 0], [0.3, 0.2, 0.33, 0.33, 1], [-0.12, 0.34, 0.27, 0.3, 2]]) {
    const put = (a, d, y, g) => { pos.push(x + Math.cos(a) * d, y, z + Math.sin(a) * d); grow.push(g); mark.push(x, z); return pos.length / 3 - 1 }
    for (let i = 0; i <= 5; i++) {
      const a = (i / 5) * Math.PI * 2, low = put(a, 0.055, -0.1, 0), top = put(a, 0.04, high, 0.3)
      if (i) index.push(low - 2, top - 2, low, top - 2, top, low)
      if (i === 1 || i === 3) less.push(low - 2, top - 2, low, top - 2, top, low)
    }
    for (let k = 0; k < 5; k++) {
      const a = turn + k * 1.2566, y = high + 0.02
      const root = put(a, r * 0.08, y, 0.35), left = put(a - 0.56, r * 0.6, y + r * 0.2, 0.7), mid = put(a, r * 0.58, y + r * 0.08, 0.62), right = put(a + 0.56, r * 0.6, y + r * 0.2, 0.7)
      const one = put(a - 0.3, r, y + r * 0.24, 1), notch = put(a, r * 0.86, y + r * 0.17, 0.92), other = put(a + 0.3, r, y + r * 0.24, 1)
      index.push(root, mid, left, root, right, mid, left, notch, one, left, mid, notch, mid, other, notch, mid, right, other)
      less.push(root, one, left, root, other, one, root, right, other)
    }
    const peak = put(0, 0, high + r * 0.34, 2)
    for (let i = 0; i <= 6; i++) { const at = put((i / 6) * Math.PI * 2, r * 0.17, high + r * 0.12, 2); if (i) index.push(peak, at, at - 1) }
    less.push(peak + 1, peak + 5, peak + 3)
  }
  const g = build(pos, grow, index).setAttribute('aMark', new Float32BufferAttribute(mark, 2))
  Object.assign(light.attributes, g.attributes)
  return [g, light.setIndex(less)]
}
function createWriting() {
  const at = writing(), [whole, light] = blossoms()
  const mesh = new InstancedMesh(whole, gouache({
    fixed: { uBody: tones('anemone'), uTip: tones('foam'), uStem: tones('wine'), uHeart: tones('yellow'), uLit: { value: new Color('#FF9CC8') } },
    head: `varying vec2 vFrom; ${SOFT}`,
    vertexHead: 'attribute vec2 aMark; varying vec2 vFrom;',
    // Half shut from afar, wide open around whoever swims over them. Petals turn about the root they share.
    move: /* glsl */ `
      vec2 from = vFrom = p.xz - aMark;
      float reach = max(0.001, length(from)), shut = 0.75 * smoothstep(5.0, 13.0, distance(instanceMatrix[3].xyz, uFish) + 1.5 * sin(instanceMatrix[3].x * 5.0)) + 0.07 * sin(uTime * 1.1 + instanceMatrix[3].x * 2.0);
      from /= reach;
      p.y += reach * sin(shut);
      p.xz = aMark + from * reach * cos(shut);
      float along = dot(n.xz, from);
      n = vec3(n.xz + from * (along * cos(shut) - n.y * sin(shut) - along), along * sin(shut) + n.y * cos(shut)).xzy;`,
    paint: /* glsl */ `
      float heart = step(1.5, vGrow), petal = step(0.34, vGrow) - heart;
      float near = smoothstep(16.0, 6.0, distance(cameraPosition, vWorld)) * petal, kin = fract(vSeed * 7.0), gold = 0.0;
      light += (vSeed - 0.5) * 0.12 + 0.02 + 0.2 * (vGrow - 0.6) * petal;
      // Six veins to a petal, and around the heart ten threads that end in a grain of gold.
      if (near > 0.0) {
        float turn = atan(vFrom.y, vFrom.x), vein = abs(fract(turn * 4.7746) - 0.5), thread = abs(fract(turn * 1.5915) - 0.5);
        light -= 0.09 * near * (1.0 - smoothstep(0.06, 0.2, vein));
        gold = near * (1.0 - smoothstep(0.03, 0.08, mix(max(0.0, thread - 0.05), thread, step(vGrow, 0.5)))) * step(vGrow, 0.545);
      }
      // Deep rose at the root of a petal, almost white along its edge.
      col = mix(soft3(uBody, light), soft3(uTip, light), smoothstep(0.55 + 0.2 * kin, 1.05, vGrow) * 0.9);
      col = mix(col, soft3(uStem, light + 0.15), 0.75 * (1.0 - smoothstep(0.38, 0.62, vGrow)));
      col = mix(soft3(uStem, light), col, petal);
      col = mix(col, soft3(uHeart, light + 0.25), max(heart, gold));
      glow = (uLit * petal * vGrow * vGrow * 0.6 + uHeart[1] * max(heart, gold) * 0.8) * (0.46 + 0.46 * NIGHT) * (0.75 + 0.25 * sin(uTime * 0.7 + vWorld.x * 0.3));
    `,
  }), at.length)
  const m = new Matrix4(), q = new Quaternion(), UP = V(0, 1, 0)
  at.forEach((spot, i) => {
    const s = range(0.95, 1.25)
    mesh.setMatrixAt(i, m.compose(onFloor(spot, -0.05), q.setFromAxisAngle(UP, rand() * 6.28), V(s, s, s)))
  })
  mesh.frustumCulled = false
  mesh.name = 'okuyama'
  const far = afar(mesh, light)
  thin(mesh, 0.8, 110, false, { far, near: 16 })
  return [mesh, far]
}

// What stands out of the sand of a shape already in its place. The statue is sunk to its lips: more than half of it would be drawn for nobody.
function unburied(g, place) {
  const { position } = g.attributes, under = new Uint8Array(position.count), p = V(0, 0, 0), index = []
  place.updateWorldMatrix(true, false)
  for (let i = 0; i < under.length; i++) under[i] = p.fromBufferAttribute(position, i).applyMatrix4(place.matrixWorld).y < floor(p.x, p.z) - 0.25
  for (let i = 0, all = g.index.array; i < all.length; i += 3) if (!under[all[i]] || !under[all[i + 1]] || !under[all[i + 2]]) index.push(all[i], all[i + 1], all[i + 2])
  const out = new BufferGeometry()
  Object.assign(out.attributes, g.attributes)
  return out.setIndex(index)
}

// arm: brings the shapes of sculpt.bin. Without them the face of the statue is missing and the rest works.
export function createSecrets() {
  const group = new Group(), oyster = createOyster(), writing = createWriting(), statue = createStatue()
  group.add(oyster.group, ...writing, statue.group)
  return { group, update: oyster.update, arm: (sculpt) => statue.face.add(new Mesh(unburied(sculpt.head, statue.face), marble(true))) }
}
