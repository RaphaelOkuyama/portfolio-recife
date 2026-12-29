// Those who live in numbers: the schools, the little residents of each coral, the crabs, the shrimps and the curious ones.
import { Euler, InstancedMesh, MathUtils, Matrix4, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BED, bed, WALK } from './bed.js'
import { afar, thin, wear } from './crowds.js'
import { claw, COAT, shrimp } from './fauna.js'
import { FISHY, gouache, night, PART, PART_IN, shared, tones } from './gouache.js'
import { ground } from './passage.js'
import { ball, both, build, leaf, part, sweep, V } from './shapes.js'
import { angleDiff, ease } from './swim.js'
import { colliders, DEN, floor, mounds, outer, random, SURFACE } from './world.js'

const { clamp, lerp } = MathUtils
// The dice of the animals.
export const rand = random(71)
export const range = (a, b) => a + rand() * (b - a)

// School: every fish holds a place around a moving centre and steers away from the visitor.
// plain: for the crowds that are only seen from afar.
const smallFish = (plain = false) => {
  const zs = plain ? [0.5, 0.36, 0.1, -0.2, -0.42] : [0.5, 0.48, 0.43, 0.35, 0.24, 0.1, -0.06, -0.22, -0.34, -0.42]
  const girth = (z) => { const t = (0.5 - z) / 0.92; return t < 0.36 ? 0.01 + 0.17 * Math.sin((t / 0.72) * Math.PI) ** 0.75 : 0.18 * lerp(0.24, 1, Math.cos(((t - 0.36) / 1.28) * Math.PI)) }
  // A fin along the back or the belly: where each ray stands, how far it reaches and how far it leans toward the tail.
  const sail = (...rays) => leaf(rays.flatMap(([z, h, lean]) => { const y = Math.sign(h) * girth(z) * 0.9; return [0, y, z, 0, y + h, z - lean] }),
    rays.flatMap(() => [0.6, 1]), rays.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))
  return mergeGeometries([
    sweep(zs.map((z) => V(0, 0, z)), (t) => girth(zs[Math.round(t * (zs.length - 1))]), plain ? 8 : 10, 0, 0.3).scale(0.42, 1, 1),
    ...(plain ? [
      leaf([0, 0.03, -0.38, 0, 0.24, -0.72, 0, 0, -0.56, 0, -0.24, -0.72, 0, -0.03, -0.38], [0.8, 1, 1, 1, 0.8], [0, 1, 2, 0, 2, 4, 2, 3, 4]),
      leaf([0, 0.17, 0.2, 0, 0.3, -0.08, 0, 0.13, -0.24], [0.8, 1, 1], [0, 1, 2]),
    ] : [
      leaf([0, 0, -0.36, 0, 0.04, -0.41, 0, 0.17, -0.55, 0, 0.27, -0.76, 0, 0.12, -0.63, 0, 0, -0.57, 0, -0.12, -0.63, 0, -0.27, -0.76, 0, -0.17, -0.55, 0, -0.04, -0.41],
        [0.6, 0.7, 0.9, 1, 1, 1, 1, 1, 0.9, 0.7], [...Array(8)].flatMap((_, i) => [0, i + 1, i + 2])),
      sail([0.24, 0.05, 0.05], [0.14, 0.12, 0.09], [0.03, 0.11, 0.1], [-0.09, 0.12, 0.13], [-0.2, 0.1, 0.13], [-0.28, 0.03, 0.08]),
      sail([0.02, -0.03, 0.03], [-0.07, -0.11, 0.1], [-0.18, -0.1, 0.13], [-0.28, -0.03, 0.08]),
      ...both((s) => leaf([s * 0.07, -0.03, 0.2, s * 0.13, 0.05, 0.1, s * 0.17, 0, 0.04, s * 0.15, -0.07, 0.04, s * 0.1, -0.1, 0.1], [0.6, 1, 1, 1, 1], [0, 1, 2, 0, 2, 3, 0, 3, 4])),
    ]),
  ])
}

// Little residents that circle over their own coral head and dart away from the visitor. They live in the shader.
export function createResidents(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uA: tones('coral'), uB: tones('lagoon'), uC: tones('foam'), uD: tones('yellow') },
    move: /* glsl */ `
      vec3 home = instanceMatrix[3].xyz;
      float sleep = smoothstep(0.7, 1.0, uGlow);
      float own = fract(home.x * 5.31 + home.z * 3.17), size = length(instanceMatrix[0].xyz);
      float turn = uTime * (0.35 + own * 0.5) * (own > 0.5 ? 1.0 : -1.0) + own * 60.0, wide = (0.8 + 1.7 * fract(own * 13.0)) * (1.0 - 0.6 * sleep);
      vec3 at = vec3(cos(turn), 0.0, sin(turn)) * wide + vec3(0.0, sin(uTime * (0.7 + own) + own * 40.0) * 0.45 - 0.8 * sleep, 0.0);
      vec3 off = home + at - uFish;
      float near = length(off);
      at.xz += uTide * 0.5;
      at += off / near * 2.2 * (1.0 - smoothstep(0.8, 3.6, near));
      vec3 way = vec3(-sin(turn), 0.0, cos(turn)) * (own > 0.5 ? 1.0 : -1.0);
      p.x += sin(uTime * 15.0 + own * 90.0 + p.z * 5.0) * 0.1 * (0.6 - p.z);
      // None swims through the lens.
      p *= smoothstep(0.5, 1.8, distance(home + at, cameraPosition));
      p = vec3(p.x * way.z + p.z * way.x, p.y, p.z * way.z - p.x * way.x) + at / size;
      n = vec3(n.x * way.z + n.z * way.x, n.y, n.z * way.z - n.x * way.x);
    `,
    head: `${FISHY} uniform vec3 uA[3], uB[3], uC[3], uD[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      float kind = fract(vSeed * 11.0), fin = step(0.5, vGrow), tip = edge(0.66, vGrow);
      float belly = (1.0 - edge(-0.04, vObj.y + 0.014 * sin(vObj.z * 26.0))) * (1.0 - fin);
      // Some are coral, rosy below, with golden fins; the others blue-green, pale below and at the fins.
      if (kind < 0.45) col = mix(mix(threeTones(uA, light), threeTones(uC, light) * vec3(1.0, 0.8, 0.76), belly * 0.7), threeTones(uD, light), tip);
      else col = mix(threeTones(uB, light), threeTones(uC, light), max(tip, belly));
      col = eyed(mouth(fishy(col, vObj, N, fin, vWorld), vObj), vObj);
      glow = alive(kind < 0.45 ? vec3(0.95, 0.45, 0.4) : uPlankton, vWorld) * tip * 0.6;
    `,
  }), count)
  const m = new Matrix4(), spots = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 3)
  for (let i = 0; i < count; i++) {
    // The last ones live on the outer rocks.
    const k = i < 300 ? spots[Math.floor(i / 12) % spots.length] : outer[i % outer.length]
    const x = k.x + range(-0.5, 0.5) * k.r, z = k.z + range(-0.5, 0.5) * k.r, s = range(0.4, 0.75)
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, floor(x, z) + range(1.4, 3.2), z))
  }
  mesh.frustumCulled = false
  mesh.name = 'residents'
  const far = afar(mesh, smallFish(true))
  thin(mesh, 5, 75, true, { far, near: 18 })
  return [mesh, far]
}

// Crabs at the foot of the rocks and shrimps between the corals. Both live in the shader and answer to the visitor.
// A crab has a wide shield with teeth along the front of its edge, one pincer larger than the other, and four pairs of jointed legs. plain: from afar.
function crab(plain) {
  const sides = plain ? 10 : 40, pos = [], index = []
  const rings = plain ? [[0.02, 0.37], [0.7, 0.34], [1, 0.24], [0.02, 0.13]] : [[0.02, 0.376], [0.34, 0.374], [0.64, 0.35], [0.87, 0.302], [1, 0.24], [0.9, 0.19], [0.5, 0.14], [0.02, 0.13]]
  rings.forEach(([k, y], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, f = Math.cos(a), s = Math.sin(a), q = i * sides + j, w = i * sides + ((j + 1) % sides)
      const r = k * (k === 1 && j % 2 && f > -0.3 && f < 0.93 ? 1.1 : 1)
      pos.push(s * r * (0.4 + 0.07 * f), y, f * r * 0.27)
      if (i < rings.length - 1) index.push(q, w, q + sides, w, w + sides, q + sides)
    }
  })
  return mergeGeometries([
    part(0, build(pos, new Float32Array(pos.length / 3), index)),
    ...both((s) => part(3, ball(0.042, s * 0.11, 0.46, 0.25, 1, 1, 1, plain ? 4 : 9))), ...both((s) => part(0, sweep([V(s * 0.09, 0.33, 0.19), V(s * 0.11, 0.45, 0.25)], () => 0.02, plain ? 3 : 6))),
    ...both((s) => (plain ? [part(1, sweep([V(s * 0.28, 0.24, 0.14), V(s * 0.5, 0.31, 0.32), V(s * 0.44, 0.31, 0.5)], () => 0.05, 3)), part(1, ball(0.13, s * 0.37, 0.31, 0.62, 0.8, 0.6, 1.6, 6))] : claw(s, 0.52, 0.27, 0.45, s > 0 ? 0.135 : 0.105).map((g) => g.rotateY(-s * 0.32)))).flat(),
    ...[-0.21, -0.09, 0.03, 0.14].flatMap((z) => both((s) => part(2, sweep([V(s * 0.27, 0.2, z), V(s * 0.43, 0.33, z * 1.6), V(s * 0.6, 0.37, z * 2.1), V(s * 0.72, 0.18, z * 2.5), V(s * 0.79, 0, z * 2.7)], (t) => [0.038, 0.05, 0.034, 0.036, 0.005][t * 4], plain ? 3 : 6)))),
  ])
}
const CREEP = /* glsl */ `
  vRaw = aPart;
  float own = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3) * 60.0;
  float close = 1.0 - smoothstep(1.6, 4.5, distance((modelMatrix * instanceMatrix[3]).xyz, uFish));
  vec2 to = vec2(0.0);
`
function createCritters(name, [geometry, plain], count, { move, paint, size, ring, tone, head = '' }) {
  const mesh = Object.assign(new InstancedMesh(geometry, gouache({
    uniforms: { ...bed, uBody: tones(tone), uPale: tones('foam') },
    vertexHead: PART.vertexHead + BED + WALK, move: `${CREEP} ${move} p.xz += to; p = walk(p, to);`,
    head: `${PART_IN} uniform vec3 uBody[3], uPale[3]; ${head}`,
    paint: `light += 0.08 + web * 0.2; col = threeTones(uBody, light); ${paint} if (vPart == 3.0) col = mix(vec3(0.012, 0.006, 0.035), vec3(0.9), step(0.92, dot(N, vec3(0.28, 0.86, 0.42))));`,
  }), count), { name })
  const m = new Matrix4(), q = new Quaternion(), up = V(), UP = V(0, 1, 0)
  for (let i = 0; i < count; i++) {
    let k, x, z
    do {
      k = mounds[Math.floor(rand() * mounds.length)]
      const a = rand() * 6.28, d = k.r * range(...ring)
      x = k.x + Math.cos(a) * d
      z = k.z + Math.sin(a) * d
    } while (Math.hypot(x - DEN.x, z - DEN.z) < 5.4)
    up.set(floor(x - 0.4, z) - floor(x + 0.4, z), 0.8, floor(x, z - 0.4) - floor(x, z + 0.4)).normalize()
    q.setFromUnitVectors(UP, up).multiply(new Quaternion().setFromAxisAngle(UP, rand() * 6.28))
    const s = range(...size)
    mesh.setMatrixAt(i, m.compose(V(x, floor(x, z), z), q, V(s, s, s)))
  }
  mesh.frustumCulled = false
  const far = plain && afar(mesh, plain)
  thin(mesh, 2, 45, true, far && { far, near: 9 })
  return far ? [mesh, far] : [mesh]
}
export const crabs = () => createCritters('crabs', [crab(), crab(true)], 90, {
  tone: 'coral', size: [0.5, 0.95], ring: [0.9, 1.3],
  // Sidesteps in short runs; raises the claws when watched from close.
  move: /* glsl */ `
    float run = uTime * 0.5 + own, step1 = floor(run) + smoothstep(0.55, 1.0, fract(run));
    float walks = smoothstep(0.55, 0.65, fract(run)) * (1.0 - smoothstep(0.9, 1.0, fract(run)));
    if (aPart == 2.0) p.y += max(0.0, sin(uTime * 16.0 + position.z * 30.0 + sign(position.x))) * 0.1 * walks * aGrow;
    if (aPart == 1.0) p += vec3(0.0, 0.38, -0.12) * close * smoothstep(0.1, 0.5, position.z) * (1.0 + 0.15 * sin(uTime * 9.0));
    to.x = sin(step1 * 2.4) * 0.6;
  `,
  // One in three is blue. Grooves across the shield, a freckled edge, pale belly, knuckles and tips of the pincers.
  paint: /* glsl */ `
    if (fract(vSeed * 17.0) < 0.34) col = col.bgr;
    vec3 pale = threeTones(uPale, light);
    if (vPart == 0.0) {
      float groove = min(abs(abs(vObj.x) - 0.08 - 1.6 * vObj.z * vObj.z) + step(0.16, abs(vObj.z)), abs(vObj.z + 0.03 - vObj.x * vObj.x * 0.9) + step(0.27, abs(vObj.x)));
      col = mix(col * 0.66, col, edge(0.006, groove));
      col = mix(col, pale, max(edge(0.72 - 0.16 * smoothstep(0.35, 0.26, vObj.y), noise(vObj * 24.0)), 1.0 - edge(0.2, vObj.y)));
    }
    if (vPart == 1.0) col = mix(col, pale, max(edge(0.7, vObj.z), edge(0.68, noise(vObj * 24.0))));
    if (vPart == 2.0) col = mix(pale, col, edge(0.1, abs(fract(vGrow * 2.0 + 0.5) - 0.5)));
  `,
})
export const shrimps = () => createCritters('shrimps', [shrimp(), shrimp(true)], 130, {
  tone: 'ruby', size: [0.6, 1.1], ring: [0.15, 0.95],
  // Flicks backward out of reach.
  move: /* glsl */ `
    if (aPart == 4.0) p.xy += vec2(sin(uTime * 2.0 + own), cos(uTime * 2.7 + own)) * 0.12 * aGrow;
    if (aPart == 2.0 || (aPart == 1.0 && position.z > -0.38)) p.z += sin(uTime * 7.0 + own + position.z * 20.0) * 0.03 * step(position.y, 0.24);
    p.y += abs(sin(uTime * 1.3 + own)) * 0.05 + close * 0.35;
    to.y = -close * 1.1;
  `,
  head: COAT, paint: 'col = coat(col, threeTones(uPale, light), vObj, N, vPart, vGrow, fract(vSeed * 17.0));',
})

// Loners that go from coral to coral, nose down, and come to look at a visitor who holds still.
export function createCurious(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones('peach'), uBand: tones('wine') },
    move: 'p.x += sin(uTime * 7.0 + float(gl_InstanceID) * 2.0 + p.z * 5.0) * 0.08 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uBand[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBand, light), threeTones(uBody, light), edge(0.05, min(abs(vObj.z - 0.33), abs(vObj.z + 0.08))) * (1.0 - edge(0.9, vGrow)));
      col = eyed(mouth(fishy(col, vObj, N, step(0.5, vGrow), vWorld), vObj), vObj);
    `,
  }), count)
  mesh.frustumCulled = false
  mesh.name = 'curious'
  const spots = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 3)
  const pick = (f) => {
    if (!f.rock || Math.random() < 0.25) f.rock = spots[Math.floor(Math.random() * spots.length)]
    const a = Math.random() * 6.28, d = f.rock.r * Math.random() * 0.8, x = f.rock.x + Math.cos(a) * d, z = f.rock.z + Math.sin(a) * d
    f.spot.set(x, floor(x, z) + 1.3, z)
    f.stay = 4 + Math.random() * 5
  }
  const list = Array.from({ length: count }, () => {
    const f = { pos: V(), vel: V(), spot: V(), yaw: 0, pitch: 0, look: 8, size: range(1.3, 1.9) }
    pick(f)
    f.pos.copy(f.spot)
    return f
  })
  const want = V(), to = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), scale = V()
  return {
    mesh, list,
    update(dt, swim) {
      list.forEach((f, i) => {
        to.copy(swim.pos).sub(f.pos)
        const near = to.length(), rushed = swim.vel.length() > 5
        f.look = Math.min(8, f.look + dt * 0.3)
        const drawn = near < 8 && !rushed && f.look > 0 && f.shy !== true
        if (drawn) f.look -= dt * 1.3
        f.shy = f.look <= 0 || (f.shy && f.look < 5)
        if (drawn) want.copy(to).multiplyScalar(clamp(near - 2.6, -1, 1) / (near + 0.01) * 1.6)
        else {
          want.copy(f.spot).sub(f.pos)
          const d = want.length()
          if (d < 0.7 && (f.stay -= dt) < 0) pick(f)
          want.multiplyScalar(Math.min(d, 1.8) / (d + 0.01))
        }
        if (near < 3 && rushed) want.addScaledVector(to, -7 / (near + 0.01))
        f.vel.lerp(want, ease(2, dt))
        f.pos.addScaledVector(f.vel, dt)
        f.pos.y = Math.max(f.pos.y, floor(f.pos.x, f.pos.z) + 0.9)
        const v = Math.hypot(f.vel.x, f.vel.z), resting = !drawn && v < 0.4
        const face = drawn ? Math.atan2(to.x, to.z) : v > 0.3 ? Math.atan2(f.vel.x, f.vel.z) : f.yaw
        f.yaw += angleDiff(face, f.yaw) * ease(3, dt)
        const nod = drawn ? -Math.asin(clamp(to.y / (near + 0.01), -0.7, 0.7)) : resting ? 0.6 + Math.sin(shared.uTime.value * 2 + i) * 0.15 : 0
        f.pitch = lerp(f.pitch, nod, ease(3, dt))
        q.setFromEuler(e.set(f.pitch, f.yaw, 0))
        mesh.setMatrixAt(i, m.compose(f.pos, q, scale.setScalar(f.size)))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// How many times the fish of the next one the best level has. Those come from dice of their own, so nobody else moves because of them.
export const MOST = 1.6
const more = random(83)
// A school of hundreds crossing at the edge of sight. The shape ripples in the shader; only the whole moves here.
export function createShoal(count) {
  const mesh = new InstancedMesh(smallFish(true), gouache({
    uniforms: { uBody: tones('whale'), uTip: tones('jelly') },
    move: /* glsl */ `
      vec3 slot = instanceMatrix[3].xyz;
      p.x += sin(uTime * 9.0 + slot.x * 7.0 + p.z * 5.0) * 0.09 * (0.6 - p.z);
      float size = instanceMatrix[0].x, k = uTime * 0.55 + slot.z * 0.13;
      p += vec3(cos(k * 0.7) * 2.2, sin(k) * 2.4 + sin(uTime * 0.9 + slot.x) * 0.5, 0.0) / size;
    `,
    head: 'uniform vec3 uBody[3], uTip[3];',
    // Bellies flash as the wave passes.
    paint: 'light += 0.1; col = mix(threeTones(uBody, light), threeTones(uTip, light), max(edge(0.0, -vObj.y), edge(0.8, sin(uTime * 1.1 + vWorld.x * 0.12 + vWorld.z * 0.12)))); glow = alive(uPlankton * 0.5, vWorld) * edge(0.8, sin(uTime * 1.1 + vWorld.x * 0.12 + vWorld.z * 0.12));',
  }), Math.round(count * MOST))
  const m = new Matrix4()
  for (let i = 0; i < mesh.count; i++) {
    // Thick in the middle, thin at both ends.
    const dice = i < count ? rand : more
    const z = (dice() + dice() - 1) * 26, w = 5.5 * (1 - (z / 27) ** 2) ** 0.6, a = dice() * 6.28, r = Math.sqrt(dice()) * w, s = 0.9 + dice() * 0.6
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(Math.cos(a) * r, Math.sin(a) * r * 0.6, z))
  }
  mesh.frustumCulled = false
  mesh.name = 'shoal'
  mesh.visible = false
  const dir = V()
  let wait = 28, travelled = 0
  return {
    mesh, count,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        const a = swim.yaw + (Math.random() - 0.5) * 0.4, s = Math.random() < 0.5 ? 1 : -1
        dir.set(Math.cos(a) * s, 0, -Math.sin(a) * s)
        mesh.position.set(swim.pos.x + Math.sin(a) * 36, clamp(swim.pos.y + 8, -4, SURFACE - 8), swim.pos.z + Math.cos(a) * 36).addScaledVector(dir, -78)
        mesh.rotation.y = Math.atan2(dir.x, dir.z)
        mesh.visible = true
        travelled = 0
      }
      travelled += dt * 5.5
      mesh.position.addScaledVector(dir, dt * 5.5)
      if (travelled > 156) { mesh.visible = false; wait = 90 + Math.random() * 60 }
    },
  }
}

export function createSchool({ count, body, tip, route, spread, size, side }) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones(body), uTip: tones(tip) },
    move: 'p.x += sin(uTime * 13.0 + float(gl_InstanceID) * 1.7 + p.z * 5.0) * 0.09 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uTip[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBody, light), threeTones(uTip, light), max(edge(0.6, vGrow), 1.0 - edge(0.035, abs(vObj.y - 0.02))));
      col = eyed(mouth(fishy(col, vObj, N, step(0.5, vGrow), vWorld), vObj), vObj);
      glow = alive(uTip[1], vWorld) * (1.0 - edge(0.035, abs(vObj.y - 0.02))) * step(vObj.z, 0.25) * 0.45;
    `,
  }), Math.round(count * MOST))
  mesh.count = count
  mesh.frustumCulled = false
  mesh.userData.folds = size * 1.25
  const center = V(...route(0))
  const fish = Array.from({ length: Math.round(count * MOST) }, (_, i) => {
    const dice = i < count ? rand : more, a = dice() * 6.28, r = Math.cbrt(dice()), y = dice() * 2 - 1
    const slot = V(Math.cos(a) * r * spread, y * spread * 0.42, Math.sin(a) * r * spread * 1.5)
    return { slot, pos: center.clone().add(slot), vel: V(0, 0, 1), size: size * (0.75 + dice() * 0.5), shown: 1, drift: dice() * 6.28 }
  })
  let clock = 0, follow = 0, rest = 6, turn = 0, ring = null
  const tide = shared.uTide.value
  const goal = V(), sight = V(), want = V(), away = V(), old = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), scale = V()
  return {
    mesh, fish, center,
    // How many there are to be seen. Whoever joins grows in its own place in the school.
    crowd(n) {
      for (const f of fish.slice(mesh.count, n)) if (!f.eaten) { f.pos.copy(center).add(f.slot); f.shown = 0 }
      mesh.count = n
    },
    // They swim round this point instead, wherever it goes, until gather() lets them go. Those too far away to be seen come in from behind the lens.
    gather(at, eye) {
      ring = at
      if (!ring || center.distanceTo(at) < 70) return
      away.copy(eye).sub(at).setY(0).setLength(40).add(at).sub(center)
      for (const f of fish) f.pos.add(away)
    },
    update(dt, swim, eye) {
      // At night the school closes up, slows down and sleeps low over the corals.
      const sleep = night()
      clock += dt * (1 - 0.55 * sleep)
      rest -= dt
      sight.copy(eye).sub(swim.pos)
      const long = sight.lengthSq()
      if (swim.hunts) follow = 0
      else if (follow > 0) follow -= dt
      // Now and then a school that meets the visitor tags along for a while.
      else if (rest < 0 && center.distanceTo(swim.pos) < 17) { follow = 30; rest = 45 }
      if (ring) center.copy(goal.copy(ring))
      else if (follow > 0) {
        // Alongside and a little ahead, each school on its own side, so the way stays in sight.
        const a = Math.cos(swim.yaw), b = Math.sin(swim.yaw)
        goal.set(swim.pos.x + b * 5 + a * side, swim.pos.y + 0.6, swim.pos.z + a * 5 - b * side)
      }
      else { goal.set(...route(clock)); goal.y -= 2.2 * sleep }
      goal.y = Math.max(goal.y, floor(goal.x, goal.z) + 3)
      old.copy(center)
      want.copy(goal).sub(center)
      const far = want.length()
      center.addScaledVector(want, far > 0 ? Math.min(1, (ease(1.2, dt) * Math.min(far, 7)) / far) : 0)
      away.copy(center).sub(old)
      if (away.lengthSq() > 1e-7) turn += angleDiff(Math.atan2(away.x, away.z), turn) * ease(1.5, dt)
      wear(mesh, center.distanceTo(eye) - spread * 1.5)
      // Nobody catches them, except the shark pup at speed: they flee from it a little slower than it comes, see hunt.js. When it burps, they
      // make room for those who come out.
      const speed = swim.vel.length(), [reach, fear] = swim.hunts > 0 ? [4.5, Math.max(30 - 8 * speed, 0.8 * speed * swim.hunts)] : swim.hunts ? [9, 45] : [4, 30]
      fish.forEach((f, i) => {
        if (i >= mesh.count) return
        // Those in front turn first and the turn travels back through the school.
        f.turn = (f.turn ?? turn) + angleDiff(turn, f.turn ?? turn) * ease(2.2 + f.slot.z / spread, dt)
        const c = Math.cos(f.turn), s = Math.sin(f.turn)
        const w = clock * 0.5 + f.drift
        const tight = 1 - 0.3 * sleep
        const x = f.slot.x * tight + Math.sin(w) * 0.6, y = f.slot.y * tight + Math.sin(w * 1.3) * 0.4, z = f.slot.z * tight + Math.cos(w * 0.8) * 0.7
        want.set(center.x + x * c + z * s + tide.x, center.y + y, center.z - x * s + z * c + tide.y)
        if (ring) {
          // Each school at its own distance and its own way round.
          const a = f.drift + (clock * 7) / side, r = 2 + Math.abs(side) * 0.6 + x * 0.35
          want.set(goal.x + Math.sin(a) * r, goal.y + 1 + y * 2.2, goal.z + Math.cos(a) * r)
          // On the way there, over the rocks.
          want.y = Math.max(want.y, Math.min(SURFACE - 1, ground(f.pos.x, f.pos.z) + 1.5))
        }
        want.sub(f.pos)
        // Those that come from afar climb first.
        if (ring) { const far = Math.max(1, Math.hypot(want.x, want.z) / 11); want.x /= far; want.z /= far }
        const d = want.length()
        want.multiplyScalar((Math.min(d * 1.5, ring ? 16 : 9) + 0.2) / (d + 0.01))
        away.copy(f.pos).sub(swim.pos)
        const near = away.length()
        const scare = near < reach ? (1 - near / reach) * fear : 0
        want.addScaledVector(away, scare / (near + 0.01))
        // Keep out of the line between the lens and the visitor, but not out of reach of the pup, at its end.
        const k = clamp(away.dot(sight) / long, 0, 1.3)
        away.addScaledVector(sight, -k)
        const off = away.length()
        if (off < 3.4) want.addScaledVector(away, ((1 - off / 3.4) * (swim.hunts > 0 ? Math.min(1, k * 3) : 1) * 26) / (off + 0.01))
        // Into the mouth of the pup, see hunt.js. Out of it dizzy: it tumbles until the water stops it, and sways there before it swims home.
        // shown: how much of it is to be seen.
        const sway = f.dizzy > 0 ? Math.min(1, f.dizzy) : 0
        if (f.eaten) f.vel.copy(f.eaten).sub(f.pos).multiplyScalar(25)
        else if (sway) {
          f.dizzy -= dt
          f.vel.multiplyScalar(Math.exp(-1.7 * dt))
          for (const { c, r } of colliders) if (away.copy(f.pos).sub(c).length() < r + 0.4) f.vel.addScaledVector(away.normalize(), 30 * dt)
        } else f.vel.lerp(want, ease(scare ? 9 : 3, dt))
        f.shown = clamp(f.shown + (f.eaten ? -8 : 4) * dt, 0, 1)
        f.pos.addScaledVector(f.vel, dt)
        f.pos.y = clamp(f.pos.y, floor(f.pos.x, f.pos.z) + 0.6, SURFACE - 0.6)
        const flat = Math.hypot(f.vel.x, f.vel.z)
        f.yaw = (f.yaw ?? turn) + angleDiff(flat > 0.4 ? Math.atan2(f.vel.x, f.vel.z) : turn, f.yaw ?? turn) * ease(7, dt)
        if (f.roll) f.roll = sway || Math.abs(f.roll) > 0.01 ? f.roll * Math.exp(-2 * dt) + Math.cos(clock * 5 + f.drift) * 2 * sway * dt : 0
        q.setFromEuler(e.set(-Math.atan2(f.vel.y, flat + 1.5), f.yaw + sway * Math.sin(clock * 3 + f.drift), f.roll || 0))
        mesh.setMatrixAt(i, m.compose(f.pos, q, scale.setScalar(f.size * f.shown)))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
