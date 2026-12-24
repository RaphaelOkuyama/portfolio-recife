import {
  CatmullRomCurve3,
  Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3, Euler,
  Float32BufferAttribute,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { FISHY, gouache, night, shared, tones } from './gouache.js'
import { ball, both, build, lathe, part, sweep, V, withGrow } from './shapes.js'
import { t } from './lang.js'
import { thin } from './reef.js'
import { angleDiff } from './swim.js'
import { cave, DEN, floor, mounds, outer, pathX, random, SHIP, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const rand = random(71)
const range = (a, b) => a + rand() * (b - a)
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

const bent = (points, n) => new CatmullRomCurve3(points).getPoints(n)

const PARTS = 'attribute float aPart; varying float vRaw;'
// Interpolation leaves the value slightly off, so round it before comparing.
const PART = 'varying float vRaw;\n#define vPart floor(vRaw + 0.5)\n'
const EYE = /* glsl */ `
  vec3 eyeball(vec3 white, float r, vec2 e) {
    vec3 c = mix(vec3(0.012, 0.006, 0.035), white, edge(0.62, r));
    return mix(vec3(1.0), c, edge(0.2, length(e - vec2(0.22, 0.3))));
  }
`

// What the turtle tells once its tour is over, whenever they meet again.
const TALES = [
  t('Cada risco no meu casco é uma volta neste recife.', 'Each scratch on my shell is a lap around this reef.'),
  t('O maior ganhei numa tempestade, perto do navio.', 'I got the biggest one in a storm, near the ship.'),
  t('O mais novo é de hoje, o dia em que conheci Aka.', 'The newest is from today, the day I met Aka.'),
  t('O navio guarda tesouros pequenos. Olhe no convés e na areia em volta.', 'The ship keeps small treasures. Look on the deck and in the sand around it.'),
  t('De noite este recife acende sozinho. Volte para ver.', 'At night this reef lights itself up. Come back to see it.'),
  t('A leste do navio mora uma ostra maior do que eu.', 'East of the ship lives an oyster bigger than me.'),
]

// A high dome with a keel and a flared rim over a rounder, shallower belly.
function carapace() {
  const g = ball(1, 0, 0, 0, 1.22, 1, 1.6, 44)
  g.deleteAttribute('normal')
  const shell = mergeVertices(g), p = shell.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), flare = 1 + 0.09 * Math.exp(-((y / 0.16) ** 2))
    p.setXYZ(i, x * flare, y > 0 ? y ** 1.12 * 1.08 + 0.07 * y * Math.exp(-((x / 0.2) ** 2)) : y * 0.5, z * flare)
  }
  shell.computeVertexNormals()
  return shell
}
// Turtle: swims ahead along the route, waits for the visitor and says a line at each stop. Then it travels on its own.
function createTurtle(say) {
  const geometry = mergeGeometries([
    part(0, carapace()),
    // Shoulders, hips and neck, so the limbs come out of a body.
    part(1, ball(0.5, 0, -0.12, 1.02, 1.75, 0.72, 1, 20)), part(1, ball(0.42, 0, -0.14, -1.1, 1.6, 0.7, 1, 18)),
    part(1, sweep([V(0, -0.06, 1.1), V(0, 0.06, 1.65), V(0, 0.16, 2.05)], (t) => lerp(0.44, 0.27, t), 16)),
    part(1, ball(0.37, 0, 0.17, 2.18, 0.86, 0.84, 1.3)),
    part(1, sweep([V(0, -0.05, -1.4), V(0, -0.08, -1.75), V(0, -0.1, -2)], (t) => lerp(0.16, 0.01, t), 8)),
    ...both((s) => part(2, sweep(bent([V(0.75, 0, 0.9), V(1.4, 0, 1.1), V(2, 0, 0.75), V(2.4, 0, 0.1), V(2.6, 0, -0.45)].map((p) => p.setX(p.x * s)), 14),
      (t) => 0.5 * Math.sin(Math.PI * (0.22 + t * 0.74)), 16).scale(1, 0.5, 1))),
    ...both((s) => part(3, sweep(bent([V(0.6, 0, -1.05), V(1.05, 0, -1.55), V(1.3, 0, -2.1)].map((p) => p.setX(p.x * s)), 10),
      (t) => 0.32 * Math.sin(Math.PI * (0.25 + t * 0.7)), 14).scale(1, 0.5, 1))),
    ...both((s) => part(4, ball(0.085, s * 0.285, 0.26, 2.36, 0.6, 1, 1, 12))),
  ])
  const uBeat = { value: 0 }
  const mesh = new Mesh(geometry, gouache({
    uniforms: { uBeat, uShell: tones('shell'), uSkin: tones('skin') },
    vertexHead: `${PARTS} uniform float uBeat;`,
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 2.0) {
        float reach = max(0.0, abs(p.x) - 0.85);
        p.y += reach * sin(uBeat - reach * 0.7) * 0.55;
        p.z += reach * cos(uBeat) * 0.28;
      }
      if (aPart == 3.0) p.y += (abs(p.x) - 0.5) * sin(uBeat + 1.2) * 0.22;
    `,
    head: `${PART} uniform vec3 uShell[3], uSkin[3]; ${EYE}
      float stroke(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }`,
    paint: /* glsl */ `
      light += (noise(vObj * vec3(3.0, 9.0, 3.0)) - 0.5) * 0.14 + web * 0.18;
      vec3 skin = threeTones(uSkin, light);
      if (vPart == 0.0) {
        // Scutes: hexagons over the dome, a plain rim, a pale belly.
        vec2 q = vObj.xz * 1.32, s = vec2(1.0, 1.732);
        vec2 a = mod(q, s) - s * 0.5, b = mod(q - s * 0.5, s) - s * 0.5;
        vec2 h = abs(dot(a, a) < dot(b, b) ? a : b);
        float hex = max(dot(h, vec2(0.5, 0.866)), h.x);
        col = threeTones(uShell, light - 0.12 * edge(0.25, hex) + 0.08);
        // Each scute has its own tone and rays that run out from its middle.
        vec2 own = dot(a, a) < dot(b, b) ? a : b, id = q - own;
        float fan = noise(vec3(atan(own.x, own.y) * 2.6 + id.x * 9.0, id.y * 7.0, 2.0));
        col *= 0.94 + 0.16 * hash(vec3(floor(id * 4.0 + 0.5), 1.0));
        col = mix(col, uShell[2], edge(0.6, fan) * smoothstep(0.46, 0.16, hex) * 0.55);
        col = mix(col, uShell[0] * 0.6, edge(0.452, hex));
        glow = alive(uPlankton * 0.55, vWorld) * edge(0.452, hex);
        // Marks of its journeys.
        float mark = min(min(stroke(vObj.xz, vec2(0.25, 0.55), vec2(0.72, 0.15)), stroke(vObj.xz, vec2(0.4, 0.7), vec2(0.85, 0.32))),
          min(stroke(vObj.xz, vec2(-0.5, -0.5), vec2(-0.2, -0.85)), abs(length(vObj.xz - vec2(-0.45, 0.45)) - 0.15)));
        col = mix(uSkin[2], col, edge(0.026, mark + (noise(vObj * 14.0) - 0.5) * 0.03));
        float rim = length(vObj.xz / vec2(1.25, 1.6));
        col = mix(col, threeTones(uShell, light - 0.15), edge(0.93, rim));
        col = mix(skin, col, edge(-0.12, vObj.y));
      } else if (vPart == 4.0) {
        vec2 e = (vObj.zy - vec2(2.36, 0.26)) / 0.085;
        col = eyeball(vec3(0.9, 0.95, 0.85), length(e), e);
      } else {
        // Freckled skin.
        vec3 g = vObj * 5.5;
        float spot = length(fract(g.xz + 0.37 * floor(g.zx)) - 0.5) - 0.3 * hash(floor(vec3(g.x, 1.0, g.z)));
        col = mix(uSkin[0], skin, edge(0.0, spot));
        // Dark plates along the front of the flippers, a pale underside.
        col = mix(threeTones(uSkin, light * 1.5 + 0.12) * vec3(1.0, 0.98, 0.93), col, edge(-0.05, N.y + 0.25));
      }
    `,
  }))
  mesh.rotation.order = 'YXZ'
  mesh.name = 'turtle'
  let along = 8, speed = 0, yaw = 0, pitch = 0, next = 0, way = -1, tale = 0, quiet = 12
  const ahead = V(), to = V()
  tour.curve.getPointAt(along / tour.length, mesh.position)
  return {
    mesh,
    done: () => next === tour.says.length,
    update(dt, swim) {
      const { along: at, off } = tour.nearest(swim.pos, along)
      // Stay about ten units ahead. Far from the route, wait where it is.
      const goal = off > 24 ? along : clamp(at + 10.5, 6, tour.length - 1)
      const gap = goal - along, free = next === tour.says.length
      if (along < 8) way = 1
      if (along > tour.length - 4) way = -1
      const met = to.copy(swim.pos).distanceTo(mesh.position) < 9
      // On its own it cruises from end to end, and slows down for company.
      speed = lerp(speed, free ? way * (met ? 1.3 : 2.6 - night()) : clamp(gap * 1.2, -9, 9.5), ease(2, dt))
      quiet -= dt * free
      if (free && met && quiet < 0) { say(TALES[tale++ % TALES.length]); quiet = 16 }
      along = clamp(along + speed * dt, 0, tour.length)
      tour.curve.getPointAt(along / tour.length, mesh.position)
      mesh.position.y += Math.sin(shared.uTime.value * 0.8) * 0.16
      if (Math.abs(speed) > 1) tour.curve.getTangentAt(along / tour.length, ahead).multiplyScalar(Math.sign(speed))
      else ahead.copy(swim.pos).sub(mesh.position).normalize()
      const turn = angleDiff(Math.atan2(ahead.x, ahead.z), yaw)
      yaw += turn * ease(1.8, dt)
      pitch = lerp(pitch, Math.asin(clamp(ahead.y, -0.6, 0.6)), ease(2, dt))
      mesh.rotation.set(-pitch, yaw, clamp(-turn * 0.4, -0.4, 0.4))
      uBeat.value += dt * (1.5 + Math.abs(speed) * 0.42)
      const line = tour.says[next]
      if (line && along >= line.along - 2 && to.copy(swim.pos).distanceTo(mesh.position) < 17) {
        say(line.text)
        next++
      }
    },
  }
}

// School: every fish holds a place around a moving centre and steers away from the visitor.
// plain: for the crowds that are only seen from afar.
const smallFish = (plain = false) => {
  const pts = (plain ? [0.5, 0.36, 0.1, -0.2, -0.42] : [0.5, 0.46, 0.38, 0.26, 0.12, -0.03, -0.18, -0.31, -0.42]).map((z) => V(0, 0, z))
  return mergeGeometries([
    sweep(pts, (t) => 0.02 + 0.165 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)) ** 0.8, plain ? 8 : 12, 0, 0.3).scale(0.42, 1, 1),
    build([0, 0.03, -0.38, 0, 0.24, -0.72, 0, 0, -0.56, 0, -0.24, -0.72, 0, -0.03, -0.38], [0.8, 1, 1, 1, 0.8], [0, 1, 2, 0, 2, 4, 2, 3, 4]),
    build([0, 0.17, 0.2, 0, 0.32, -0.08, 0, 0.13, -0.24], [0.8, 1, 1], [0, 1, 2]),
  ])
}

// Little residents that circle over their own coral head and dart away from the visitor. They live in the shader.
function createResidents(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uA: tones('coral'), uB: tones('lagoon'), uC: tones('foam') },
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
      p = vec3(p.x * way.z + p.z * way.x, p.y, p.z * way.z - p.x * way.x) + at / size;
      n = vec3(n.x * way.z + n.z * way.x, n.y, n.z * way.z - n.x * way.x);
    `,
    head: `${FISHY} uniform vec3 uA[3], uB[3], uC[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      float kind = fract(vSeed * 11.0);
      vec3 base = kind < 0.45 ? threeTones(uA, light) : threeTones(uB, light);
      // Two pale bands on some, a pale tail on the others.
      float band = kind < 0.45 ? 1.0 - edge(0.05, min(abs(vObj.z - 0.2), abs(vObj.z + 0.12))) : edge(0.6, vGrow);
      col = fishy(mix(base, threeTones(uC, light), band), vObj, N, step(0.5, vGrow), vWorld);
      glow = alive(kind < 0.45 ? vec3(0.95, 0.45, 0.4) : uPlankton, vWorld) * band * 0.6;
      col = mix(vec3(0.012, 0.006, 0.035), col, edge(0.035, length(vObj.zy - vec2(0.33, 0.045))));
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
  thin(mesh, 5, 75)
  return mesh
}

// Crabs at the foot of the rocks and shrimps between the corals. Both live in the shader and answer to the visitor.
function crab() {
  return mergeGeometries([
    part(0, ball(0.3, 0, 0.24, 0, 1.3, 0.6, 0.9, 12)),
    ...both((s) => part(3, ball(0.055, s * 0.12, 0.5, 0.2, 1, 1, 1, 6))),
    ...both((s) => part(0, sweep([V(s * 0.12, 0.34, 0.18), V(s * 0.12, 0.48, 0.2)], () => 0.02, 4))),
    ...both((s) => part(1, sweep([V(s * 0.3, 0.24, 0.12), V(s * 0.52, 0.28, 0.3), V(s * 0.46, 0.3, 0.44)], () => 0.05, 5))),
    ...both((s) => part(1, ball(0.13, s * 0.4, 0.32, 0.55, 0.8, 0.7, 1.3, 8))),
    ...[-0.18, -0.02, 0.13].flatMap((z) => both((s) => part(2, sweep([V(s * 0.3, 0.22, z), V(s * 0.58, 0.34, z * 1.8), V(s * 0.74, 0, z * 2.2)], (t) => 0.045 - 0.03 * t, 4)))),
  ])
}
function shrimp() {
  return mergeGeometries([
    part(0, sweep([V(0, 0.3, 0.5), V(0, 0.32, 0.36), V(0, 0.36, 0.12), V(0, 0.34, -0.16), V(0, 0.2, -0.36), V(0, 0.08, -0.4)], (t) => 0.02 + 0.1 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)), 7)),
    part(0, build([0, 0.1, -0.36, 0.16, 0.04, -0.6, -0.16, 0.04, -0.6], [1, 1, 1], [0, 1, 2])),
    ...both((s) => part(3, ball(0.035, s * 0.07, 0.38, 0.42, 1, 1, 1, 6))),
    ...both((s) => part(1, sweep([V(s * 0.03, 0.34, 0.5), V(s * 0.2, 0.62, 0.7), V(s * 0.45, 0.6, 1.1)], (t) => 0.014 - 0.008 * t, 3))),
    ...[0.3, 0.16, 0.02, -0.12].flatMap((z) => both((s) => part(2, sweep([V(s * 0.04, 0.26, z), V(s * 0.12, 0.12, z + 0.04), V(s * 0.1, 0, z)], () => 0.014, 3)))),
  ])
}
const CREEP = /* glsl */ `
  vRaw = aPart;
  float own = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3) * 60.0;
  float close = 1.0 - smoothstep(1.6, 4.5, distance((modelMatrix * instanceMatrix[3]).xyz, uFish));
`
function createCritters(geometry, count, { move, paint, size, ring, tone }) {
  const mesh = new InstancedMesh(geometry, gouache({
    uniforms: { uBody: tones(tone), uPale: tones('foam') },
    vertexHead: PARTS, move: CREEP + move,
    head: `${PART} uniform vec3 uBody[3], uPale[3];`,
    paint: `light += 0.08 + web * 0.2; col = threeTones(uBody, light); ${paint} if (vPart == 3.0) col = vec3(0.012, 0.006, 0.035);`,
  }), count)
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
  thin(mesh, 2, 45)
  return mesh
}
const crabs = () => createCritters(crab(), 90, {
  tone: 'coral', size: [0.5, 0.95], ring: [0.9, 1.3],
  // Sidesteps in short runs; raises the claws when watched from close.
  move: /* glsl */ `
    float run = uTime * 0.5 + own, step1 = floor(run) + smoothstep(0.55, 1.0, fract(run));
    float walks = smoothstep(0.55, 0.65, fract(run)) * (1.0 - smoothstep(0.9, 1.0, fract(run)));
    if (aPart == 2.0) p.y += max(0.0, sin(uTime * 16.0 + position.z * 30.0 + sign(position.x))) * 0.1 * walks * aGrow;
    if (aPart == 1.0) p += vec3(0.0, 0.38, -0.12) * close * smoothstep(0.1, 0.5, position.z) * (1.0 + 0.15 * sin(uTime * 9.0));
    p.x += sin(step1 * 2.4) * 0.6;
  `,
  paint: 'col = mix(col, threeTones(uPale, light), max(1.0 - edge(0.15, vObj.y), vPart == 0.0 ? edge(0.7, noise(vObj * 13.0)) : 0.0) * step(vPart, 1.0));',
})
const shrimps = () => createCritters(shrimp(), 130, {
  tone: 'ruby', size: [0.6, 1.1], ring: [0.15, 0.95],
  // Flicks backward out of reach.
  move: /* glsl */ `
    if (aPart == 1.0) p.xy += vec2(sin(uTime * 2.0 + own), cos(uTime * 2.7 + own)) * 0.12 * aGrow;
    if (aPart == 2.0) p.z += sin(uTime * 7.0 + own + position.z * 20.0) * 0.03;
    p.y += abs(sin(uTime * 1.3 + own)) * 0.05 + close * 0.35;
    p.z -= close * 1.1;
  `,
  paint: 'if (vPart < 1.0) col = mix(threeTones(uPale, light), col, edge(0.09, abs(vObj.y - 0.42) + abs(vObj.x) * 0.4)); else if (vPart < 3.0) col = threeTones(uPale, light);',
})

// Loners that go from coral to coral, nose down, and come to look at a visitor who holds still.
function createCurious(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones('peach'), uBand: tones('wine') },
    move: 'p.x += sin(uTime * 7.0 + float(gl_InstanceID) * 2.0 + p.z * 5.0) * 0.08 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uBand[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBand, light), threeTones(uBody, light), edge(0.05, min(abs(vObj.z - 0.33), abs(vObj.z + 0.08))) * (1.0 - edge(0.9, vGrow)));
      col = fishy(col, vObj, N, step(0.5, vGrow), vWorld);
      float eye = length(vObj.zy - vec2(0.33, 0.045));
      col = mix(vec3(0.012, 0.006, 0.035), mix(vec3(1.0), col, edge(0.055, eye)), edge(0.034, eye));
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

// A school of hundreds crossing at the edge of sight. The shape ripples in the shader; only the whole moves here.
function createShoal(count) {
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
  }), count)
  const m = new Matrix4()
  for (let i = 0; i < count; i++) {
    // Thick in the middle, thin at both ends.
    const z = (rand() + rand() - 1) * 26, w = 5.5 * (1 - (z / 27) ** 2) ** 0.6, a = rand() * 6.28, r = Math.sqrt(rand()) * w, s = range(0.9, 1.5)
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

function createSchool({ count, body, tip, route, spread, size, side }) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones(body), uTip: tones(tip) },
    move: 'p.x += sin(uTime * 13.0 + float(gl_InstanceID) * 1.7 + p.z * 5.0) * 0.09 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uTip[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBody, light), threeTones(uTip, light), max(edge(0.6, vGrow), 1.0 - edge(0.035, abs(vObj.y - 0.02))));
      col = fishy(col, vObj, N, step(0.5, vGrow), vWorld);
      float eye = length(vObj.zy - vec2(0.33, 0.045));
      col = mix(vec3(0.012, 0.006, 0.035), col, edge(0.035, eye));
      col = mix(vec3(1.0), col, edge(0.016, length(vObj.zy - vec2(0.34, 0.055))));
      glow = alive(uTip[1], vWorld) * (1.0 - edge(0.035, abs(vObj.y - 0.02))) * step(vObj.z, 0.25) * 0.7;
    `,
  }), count)
  mesh.frustumCulled = false
  const center = V(...route(0))
  const fish = Array.from({ length: count }, () => {
    const a = rand() * 6.28, r = Math.cbrt(rand()), y = range(-1, 1)
    const slot = V(Math.cos(a) * r * spread, y * spread * 0.42, Math.sin(a) * r * spread * 1.5)
    return { slot, pos: center.clone().add(slot), vel: V(0, 0, 1), size: size * range(0.75, 1.25), drift: rand() * 6.28 }
  })
  let clock = 0, follow = 0, rest = 6, turn = 0
  const tide = shared.uTide.value
  const goal = V(), sight = V(), want = V(), away = V(), old = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), scale = V()
  return {
    mesh, fish, center,
    update(dt, swim, eye) {
      // At night the school closes up, slows down and sleeps low over the corals.
      const sleep = night()
      clock += dt * (1 - 0.55 * sleep)
      rest -= dt
      sight.copy(eye).sub(swim.pos)
      const long = sight.lengthSq()
      if (follow > 0) follow -= dt
      // Now and then a school that meets the visitor tags along for a while.
      else if (rest < 0 && center.distanceTo(swim.pos) < 17) { follow = 30; rest = 45 }
      if (follow > 0) {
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
      fish.forEach((f, i) => {
        if (i >= mesh.count) return
        // Those in front turn first and the turn travels back through the school.
        f.turn = (f.turn ?? turn) + angleDiff(turn, f.turn ?? turn) * ease(2.2 + f.slot.z / spread, dt)
        const c = Math.cos(f.turn), s = Math.sin(f.turn)
        const w = clock * 0.5 + f.drift
        const tight = 1 - 0.3 * sleep
        const x = f.slot.x * tight + Math.sin(w) * 0.6, y = f.slot.y * tight + Math.sin(w * 1.3) * 0.4, z = f.slot.z * tight + Math.cos(w * 0.8) * 0.7
        want.set(center.x + x * c + z * s + tide.x, center.y + y, center.z - x * s + z * c + tide.y).sub(f.pos)
        const d = want.length()
        want.multiplyScalar((Math.min(d * 1.5, 9) + 0.2) / (d + 0.01))
        away.copy(f.pos).sub(swim.pos)
        const near = away.length()
        const scare = near < 4 ? (1 - near / 4) * 30 : 0
        want.addScaledVector(away, scare / (near + 0.01))
        // Keep out of the line between the lens and the visitor.
        away.addScaledVector(sight, -clamp(away.dot(sight) / long, 0, 1.3))
        const off = away.length()
        if (off < 3.4) want.addScaledVector(away, ((1 - off / 3.4) * 26) / (off + 0.01))
        f.vel.lerp(want, ease(scare ? 9 : 3, dt))
        f.pos.addScaledVector(f.vel, dt)
        f.pos.y = clamp(f.pos.y, floor(f.pos.x, f.pos.z) + 0.6, SURFACE - 0.6)
        const flat = Math.hypot(f.vel.x, f.vel.z)
        f.yaw = (f.yaw ?? turn) + angleDiff(flat > 0.4 ? Math.atan2(f.vel.x, f.vel.z) : turn, f.yaw ?? turn) * ease(7, dt)
        q.setFromEuler(e.set(-Math.atan2(f.vel.y, flat + 1.5), f.yaw, 0))
        mesh.setMatrixAt(i, m.compose(f.pos, q, scale.setScalar(f.size)))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// Octopus: hides in moss tones, then changes colour and lifts a pearl when the visitor comes close.
function createOctopus() {
  const face = Math.atan2(pathX(DEN.z) - DEN.x, 0.001)
  const R = V(Math.cos(face), 0, -Math.sin(face)), F = V(Math.sin(face), 0, Math.cos(face))
  // Local (right, up, forward) to den space, following the rock underneath.
  const at = (x, y, z) => V(R.x * x + F.x * z, y, R.z * x + F.z * z)
  const ground = (p) => floor(DEN.x + p.x, DEN.z + p.z) - DEN.y
  const N = 18
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * Math.PI * 2, side = Math.sin(a) > 0 ? 1 : -1
    const long = range(2.3, 3), curl = range(0.7, 1.3) * side
    const radius = (t) => 0.23 * (1 - t) ** 0.85 + 0.018
    const rest = [], raised = []
    for (let k = 0; k <= N; k++) {
      const t = k / N
      const b = a + curl * t * t * 1.5
      const d = 0.3 + long * t * (1 - 0.3 * t)
      const p = at(Math.sin(b) * d, 0, Math.cos(b) * d)
      p.y = lerp(0.5, ground(p) + radius(t) + 0.1 + Math.max(0, Math.sin(t * 7 + i)) * 0.12, smoothstep(t, 0, 0.3))
      rest.push(p)
      raised.push(i === 0 ? at(0.3 + t * 1.15 + Math.sin(t * Math.PI) * 0.35, 0.45 + t * 0.95 - Math.sin(t * Math.PI) * 0.2, 0.3 + t * 0.95) : p)
    }
    const g = sweep(rest, radius, 9)
    const lifted = sweep(raised, radius, 9).attributes.position.array
    g.setAttribute('aLift', new Float32BufferAttribute(lifted.map((v, k) => v - g.attributes.position.array[k]), 3))
    return part(10 + i, g)
  })
  const still = (g) => g.setAttribute('aLift', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
  const eyeAt = (s) => at(s * 0.44, 1.12, 0.4)
  const placed = (g, p) => g.rotateY(face).translate(p.x, p.y, p.z)
  const geometry = mergeGeometries([
    still(part(0, placed(ball(0.85, 0, 0, 0, 0.9, 1.05, 1.15, 30).rotateX(-0.55), at(0, 1.55, -0.5)))),
    still(part(1, placed(ball(0.6, 0, 0, 0, 1, 0.95, 1), at(0, 0.72, 0.1)))),
    ...both((s) => still(part(1, placed(ball(0.25, 0, 0, 0), eyeAt(s))))),
    ...both((s) => still(part(2, placed(ball(0.19, 0, 0, 0), eyeAt(s).add(at(s * 0.09, 0.03, 0.1)))))),
    ...arms,
  ])
  const COATS = ['coral', 'lagoon', 'wine', 'peach', 'anemone'].map((n) => tones(n).value)
  const HIDE = tones('moss').value
  const u = { uFrom: { value: HIDE }, uTo: { value: HIDE }, uWave: { value: 2 }, uLift: { value: 0 }, uFace: { value: F } }
  const mesh = new Mesh(geometry, gouache({
    uniforms: u,
    vertexHead: `${PARTS} attribute vec3 aLift; uniform float uLift;`,
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 0.0) p += n * 0.05 * sin(uTime * 1.6);
      if (aPart > 9.0) {
        p += aLift * uLift;
        float w = aGrow * aGrow;
        p.x += sin(uTime * 1.1 + aPart * 2.0 + aGrow * 5.0) * w * 0.16;
        p.y += max(0.0, sin(uTime * 0.8 + aPart * 1.3 + aGrow * 6.0)) * w * 0.22;
        p.z += cos(uTime * 0.9 + aPart * 3.0 + aGrow * 4.0) * w * 0.16;
      }
    `,
    head: PART + 'uniform vec3 uFrom[3], uTo[3], uFace; uniform float uWave;',
    paint: /* glsl */ `
      light += (noise(vObj * 4.0) - 0.5) * 0.18 + 0.05 + web * 0.12;
      if (vPart == 2.0) {
        // Sleepy eye with a bar for a pupil.
        float bar = length(vec2(N.y * 2.6 - 0.1, dot(N, normalize(cross(vec3(0.0, 1.0, 0.0), uFace)))));
        float front = dot(N, uFace);
        col = mix(vec3(0.012, 0.006, 0.035), vec3(1.0, 0.86, 0.62), max(edge(0.62, bar), 1.0 - step(0.0, front)));
        col = mix(col, vec3(1.0), edge(0.93, dot(N, normalize(uFace + vec3(0.0, 0.75, 0.0)))));
      } else {
        // Colour cells open one by one as the wave travels out from the head.
        vec3 g = vObj * 5.0;
        float cell = length(fract(g) - 0.5);
        float reach = uWave * 4.2 - distance(vObj, vec3(0.0, 1.2, 0.0));
        float on = edge(cell, reach * 1.1 + (hash(floor(g)) - 0.5) * 0.5);
        col = mix(threeTones(uFrom, light), threeTones(uTo, light), on);
        float freckle = edge(0.62, noise(vObj * 7.0));
        col = mix(col, mix(uFrom[2], uTo[2], on), freckle * 0.55);
        glow = alive(vec3(0.2, 0.65, 1.0), vWorld) * freckle * 0.6;
      }
    `,
  }))
  mesh.position.copy(DEN)
  mesh.name = 'octopus'
  const pearl = new Mesh(ball(0.27, 0, 0, 0), gouache({
    uniforms: { uTone: tones('foam') }, head: 'uniform vec3 uTone[3];',
    paint: 'col = threeTones(uTone, light); glow = uPlankton * (0.12 + 0.12 * sin(uTime * 2.0));',
  }))
  pearl.position.copy(at(1.47, 1.62, 1.27)).add(DEN)
  let coat = -1, clock = 0, awake = false
  return {
    mesh, pearl,
    update(dt, swim) {
      const d = swim.pos.distanceTo(DEN)
      clock += dt
      u.uWave.value += dt * 0.75
      const wake = d < (awake ? 12 : 9)
      if (wake !== awake || (awake && clock > 4.5)) {
        awake = wake
        clock = 0
        u.uFrom.value = u.uTo.value
        u.uTo.value = awake ? COATS[(coat = (coat + 1) % COATS.length)] : HIDE
        u.uWave.value = 0
      }
      u.uLift.value += (awake - u.uLift.value) * ease(2.2, dt)
      pearl.scale.setScalar(Math.max(0.001, smoothstep(u.uLift.value, 0.55, 0.98)))
    },
  }
}

// Jellyfish: touching one bounces the visitor gently back.
function createJellies(count) {
  const ring = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 6.283, long = range(1.8, 3.4)
    return part(1, sweep([0, 0.25, 0.5, 0.75, 1].map((t) => V(Math.cos(a) * (0.92 - t * 0.25), 0.05 - t * long, Math.sin(a) * (0.92 - t * 0.25))), (t) => lerp(0.028, 0.008, t), 4))
  })
  const inner = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * 6.283
    return part(2, sweep([0, 0.33, 0.66, 1].map((t) => V(Math.cos(a) * 0.2 * (1 + Math.sin(t * 5)), 0.6 - t * 2, Math.sin(a) * 0.2 * (1 + Math.sin(t * 5)))), (t) => 0.15 * (1 - t) + 0.03 + 0.04 * Math.sin(t * 14), 6))
  })
  const bell = part(0, withGrow(lathe([...bent([V(0, 1, 0), V(0.32, 0.96, 0), V(0.62, 0.82, 0), V(0.86, 0.56, 0), V(0.99, 0.22, 0), V(1, 0.02, 0)], 12).map((p) => [Math.max(0, p.x), p.y]), [0.93, 0.03], [0.84, 0.3], [0.6, 0.62], [0, 0.78]], 32), () => 0))
  const geometry = mergeGeometries([bell, ...ring, ...inner])
  const hit = new InstancedBufferAttribute(new Float32Array(count), 1)
  geometry.setAttribute('aHit', hit)
  const mesh = new InstancedMesh(geometry, gouache({
    uniforms: { uBody: tones('jelly'), uInk: tones('anemone') },
    vertexHead: `${PARTS} attribute float aHit;`,
    move: /* glsl */ `
      vRaw = aPart;
      float id = float(gl_InstanceID);
      float beat = uTime * 1.7 + id * 2.1;
      float squeeze = pow(sin(beat) * 0.5 + 0.5, 2.0);
      float open = aPart == 0.0 ? 1.0 - clamp(p.y, 0.0, 1.0) : 1.0;
      p.xz *= 1.0 - 0.24 * squeeze * open + 0.35 * aHit;
      if (aPart == 0.0) p.y *= 1.0 + 0.14 * squeeze - 0.45 * aHit;
      else {
        p.x += sin(beat * 0.8 - aGrow * 4.5 + position.z * 2.0) * aGrow * 0.34;
        p.z += cos(beat * 0.7 - aGrow * 4.0 + position.x * 2.0) * aGrow * 0.34;
        p.y += squeeze * aGrow * 0.3;
      }
    `,
    head: PART + 'uniform vec3 uBody[3], uInk[3];',
    paint: /* glsl */ `
      light += 0.1 + (noise(vObj * 3.0) - 0.5) * 0.14;
      col = threeTones(uBody, light);
      vec3 ink = threeTones(uInk, light);
      if (vPart == 0.0) {
        float a = atan(vObj.x, vObj.z), r = length(vObj.xz);
        float petal = abs(fract(a / 6.28318 * 8.0) - 0.5) * 2.0;
        col = mix(ink, col, edge(0.16 + 0.5 * smoothstep(0.35, 1.0, r), petal + 0.14));
        col = mix(col, ink, 1.0 - edge(0.09, vObj.y));
      } else if (vPart == 2.0) col = ink;
      float dark = max(uGlow * uGlow, smoothstep(-10.0, -26.0, vWorld.y));
      glow = mix(col, uPlankton, 0.35) * 0.34 * dark;
    `,
  }), count)
  mesh.frustumCulled = false
  mesh.name = 'jellies'
  const list = []
  for (let tries = 0; list.length < count - 7 && tries < 3000; tries++) {
    const z = range(46, 142) * WIDE, x = pathX(z) + range(-26, 24) * WIDE
    const home = V(x, floor(x, z) + range(5.5, 13), z)
    // Never over the turtle's route, so nobody is pushed while following it.
    if (Math.hypot(x - SHIP.x, z - SHIP.z) < 21 || home.y > 6 || tour.nearest(home).off < 5.5 || list.some((j) => j.home.distanceTo(home) < 6)) continue
    list.push({ home, pos: home.clone(), size: range(0.8, 1.7), drift: rand() * 6.28, shove: V(), hit: 0 })
  }
  // A few more stand on both sides of the way down, like lamps.
  for (let i = 0, side = 1; i < tour.line.length && list.length < count; i += 9) {
    const p = tour.line[i], b = tour.line[Math.min(i + 1, tour.line.length - 1)]
    if (p.z < 78 * WIDE) continue
    const out = V(b.z - p.z, 0, p.x - b.x).setLength(6.5 * side).add(p)
    out.y = Math.max(p.y + 2.5, floor(out.x, out.z) + 4.5)
    if (Math.hypot(out.x - SHIP.x, out.z - SHIP.z) < 21 || out.distanceTo(cave.mouth) < 9 || tour.nearest(out).off < 5 || list.some((j) => j.home.distanceTo(out) < 5)) continue
    list.push({ home: out, pos: out.clone(), size: range(0.8, 1.2), drift: rand() * 6.28, shove: V(), hit: 0 })
    side = -side
  }
  mesh.count = list.length
  const lamps = [...list], tide = shared.uTide.value
  const away = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), scale = V()
  let clock = 0
  return {
    mesh, list,
    update(dt, swim, touched) {
      clock += dt
      list.forEach((j, i) => {
        const w = clock * 0.24 + j.drift
        j.shove.multiplyScalar(Math.exp(-0.9 * dt))
        j.hit *= Math.exp(-4.5 * dt)
        j.pos.set(Math.sin(w) * 1.6, Math.sin(w * 1.9) * 1.1, Math.cos(w * 0.8) * 1.6).add(j.home).add(j.shove)
        j.pos.x += tide.x * 1.6
        j.pos.z += tide.y * 1.6
        away.copy(swim.pos).sub(j.pos)
        const d = away.length(), r = j.size * 1.15 + 0.5
        if (d < r && d > 0) {
          away.divideScalar(d)
          const into = swim.vel.dot(away)
          // Replace the speed toward the bell with a soft push out of it.
          if (into < 5) swim.vel.addScaledVector(away, 5 - Math.max(into, -12))
          swim.vel.clampLength(0, 9)
          j.shove.addScaledVector(away, -0.6)
          if (j.hit < 0.3) touched?.(j.pos)
          j.hit = 1
        }
        hit.setX(i, j.hit)
        q.setFromEuler(e.set(Math.sin(w * 1.3) * 0.22, w, Math.cos(w) * 0.22))
        mesh.setMatrixAt(i, m.compose(j.pos, q, scale.setScalar(j.size)))
      })
      lamps.sort((a, b) => a.pos.distanceToSquared(swim.pos) - b.pos.distanceToSquared(swim.pos))
      const night = shared.uGlow.value ** 2
      shared.uJelly.value.forEach((v, i) => {
        const { pos } = lamps[i]
        // Out by the distance where another could take its place, so none pops.
        v.set(pos.x, pos.y - 0.5, pos.z, Math.max(night, smoothstep(-pos.y, 10, 22)) * (1 - smoothstep(pos.distanceTo(swim.pos), 16, Math.max(17, Math.min(34, lamps[4].pos.distanceTo(swim.pos))))))
      })
      hit.needsUpdate = mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// Ray: glides over the visitor from time to time; its shadow is drawn by the shared shader.
function createRay() {
  const SPAN = 4.2, NU = 44, NV = 16
  const pos = [], index = []
  for (let i = 0; i <= NU; i++) {
    const k = (i / NU) * 2 - 1, a = Math.abs(k)
    const front = 1.7 - 2.1 * a ** 1.5, back = -1.5 + 0.85 * a ** 0.8 - 0.25 * a * a
    const thick = 0.44 * (1 - a) ** 0.8 + 0.015
    for (let j = 0; j < NV; j++) {
      const b = (j / NV) * Math.PI * 2
      pos.push(k * SPAN, Math.sin(b) * thick * (0.75 + 0.25 * Math.cos(b)), lerp(back, front, Math.cos(b) * 0.5 + 0.5))
      if (i < NU) {
        const p = i * NV + j, w = i * NV + ((j + 1) % NV)
        index.push(p, p + NV, w, w, p + NV, w + NV)
      }
    }
  }
  const geometry = mergeGeometries([
    part(0, build(pos, new Float32Array(pos.length / 3), index)),
    part(1, sweep([V(0, 0.05, -1.3), V(0, 0.05, -2.8), V(0, 0, -4.4), V(0, 0, -6)], (t) => lerp(0.1, 0.012, t), 6)),
    ...both((s) => part(1, sweep([V(s * 0.6, 0, 1.35), V(s * 0.66, -0.05, 1.9), V(s * 0.48, -0.16, 2.35)], (t) => lerp(0.17, 0.05, t), 7))),
  ])
  const uBeat = { value: 0 }
  const mesh = new Mesh(geometry, gouache({
    uniforms: { uBeat, uTop: tones('whale'), uBelly: tones('foam') },
    vertexHead: `${PARTS} uniform float uBeat;`,
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 0.0) {
        float a = abs(p.x) / 4.2, s = sin(uBeat - a * 1.5);
        p.y += s * a * a * 1.75;
        p.x *= 1.0 - 0.10 * abs(s) * a;
        n = normalize(vec3(n.x - sign(p.x) * 0.83 * a * s * n.y, n.y, n.z));
      } else p.y += sin(uBeat + p.z * 0.6) * 0.05 * min(0.0, p.z + 1.3);
    `,
    head: PART + 'uniform vec3 uTop[3], uBelly[3];',
    paint: /* glsl */ `
      light += (noise(vObj * vec3(1.5, 4.0, 2.5)) - 0.5) * 0.16 + web * 0.15;
      vec2 q = vec2(abs(vObj.x), vObj.z);
      vec3 top = threeTones(uTop, light);
      // Pale shoulder marks above, gill slits below.
      float mark = length((q - vec2(1.25, 0.35)) * vec2(0.8, 1.7)) + (noise(vObj * 3.0) - 0.5) * 0.3;
      top = mix(threeTones(uBelly, light), top, edge(0.62, mark));
      vec3 under = threeTones(uBelly, light + 0.22);
      float slit = max(abs(fract(q.y * 4.2) - 0.5) * 0.5 - 0.06, max(abs(q.x - 0.72 + q.y * 0.12) - 0.24, abs(q.y - 0.2) - 0.6));
      under = mix(uTop[1], under, edge(0.0, slit));
      under = mix(under, top, edge(3.1, q.x + 0.4 * noise(vObj * 2.0)));
      col = vPart == 1.0 ? threeTones(uTop, light) : mix(under, top, edge(0.0, vObj.y));
      glow = alive(vec3(0.35, 0.75, 1.0), vWorld) * (1.0 - edge(0.2, length(fract(q * 2.2) - 0.5))) * step(0.6, hash(vec3(floor(q * 2.2), 2.0))) * 0.7;
    `,
  }))
  mesh.rotation.order = 'YXZ'
  mesh.frustumCulled = false
  mesh.name = 'ray'
  mesh.visible = false
  const SPEED = 6.5, HALF = 62
  let wait = 14, travelled = 0
  const from = V(), dir = V()
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.1
        dir.set(Math.sin(a), 0, Math.cos(a))
        from.copy(swim.pos).addScaledVector(dir, -HALF)
        from.y = Math.min(swim.pos.y + 6.5, SURFACE - 3)
        mesh.position.copy(from)
        mesh.rotation.y = a
        mesh.visible = true
        travelled = 0
      }
      travelled += SPEED * dt
      uBeat.value += dt * 1.5
      mesh.position.x = from.x + dir.x * travelled
      mesh.position.z = from.z + dir.z * travelled
      // Rise over whatever is ahead.
      let top = -Infinity
      for (let k = 0; k <= 12; k += 4) top = Math.max(top, floor(mesh.position.x + dir.x * k, mesh.position.z + dir.z * k))
      const y = Math.min(Math.max(from.y, top + 4), SURFACE - 2)
      const climb = (y - mesh.position.y) * ease(0.7, dt)
      mesh.position.y += climb
      mesh.rotation.x = dt ? clamp(-climb / dt / SPEED, -0.4, 0.4) : 0
      mesh.rotation.z = Math.sin(shared.uTime.value * 0.4) * 0.12
      shared.uRay.value.set(mesh.position.x, mesh.position.y, mesh.position.z, mesh.rotation.y)
      if (travelled > HALF * 2) {
        mesh.visible = false
        wait = 35 + Math.random() * 25
        shared.uRay.value.set(0, 999, 0, 0)
      }
    },
  }
}

// Whale: a rare shape crossing far away in the haze.
function createWhale() {
  const spine = Array.from({ length: 27 }, (_, i) => V(0, 0, 12 - i))
  const girth = (t) => 2.9 * Math.sin(Math.PI * clamp(t * 0.86 + 0.07, 0, 1)) ** 0.75 * (1 - 0.72 * smoothstep(t, 0.45, 1)) * smoothstep(t, -0.04, 0.12)
  const flat = (g, k) => g.scale(1, k, 1)
  const geometry = mergeGeometries([
    part(0, sweep(spine, girth, 22).scale(0.94, 1, 1)),
    ...both((s) => part(1, flat(sweep([V(s * 0.1, 0, -12.8), V(s * 1.6, 0, -13.6), V(s * 3.2, 0, -15), V(s * 4, 0, -16)], (t) => lerp(1.15, 0.08, t), 10), 0.16))),
    ...both((s) => part(2, flat(sweep([V(s * 2, 0, 5), V(s * 4, 0, 3.6), V(s * 5.8, 0, 1.2), V(s * 6.6, 0, -0.8)], (t) => 0.95 * Math.sin(Math.PI * (0.2 + t * 0.76)), 10), 0.2).translate(0, -1.3, 0))),
    part(0, sweep([V(0, 2, -3.2), V(0, 2.9, -4.3), V(0, 3.1, -5)], (t) => lerp(0.7, 0.05, t), 8).scale(0.4, 1, 1)),
    ...both((s) => part(3, ball(0.17, s * 1.93, -0.35, 7.6))),
  ])
  const uBeat = { value: 0 }
  const mesh = new Mesh(geometry, gouache({
    uniforms: { uBeat, uTop: tones('whale'), uBelly: tones('foam') },
    vertexHead: `${PARTS} uniform float uBeat;`,
    move: /* glsl */ `
      vRaw = aPart;
      float s = max(0.0, 5.0 - p.z);
      p.y += sin(uBeat - s * 0.13) * s * s * 0.0068;
      if (aPart == 2.0) p.y += (abs(p.x) - 2.0) * (sin(uBeat * 0.5) * 0.2 - 0.25);
    `,
    head: PART + 'uniform vec3 uTop[3], uBelly[3];',
    paint: /* glsl */ `
      light += (noise(vObj * vec3(0.7, 1.4, 0.5)) - 0.5) * 0.16 + web * 0.1;
      col = threeTones(uTop, light);
      if (vPart == 0.0) {
        float line = -0.75 - 0.10 * max(0.0, 4.0 - vObj.z) + (noise(vObj * 0.9) - 0.5) * 0.7;
        float groove = abs(fract(atan(vObj.x, -vObj.y) * 5.0) - 0.5);
        vec3 belly = threeTones(uBelly, light + 0.12);
        belly = mix(uTop[1], belly, max(edge(0.1, groove), step(vObj.z, -1.0)));
        col = mix(belly, col, edge(line, vObj.y));
        float mouth = abs(vObj.y + 0.55 - (vObj.z - 7.0) * 0.1) - 0.05;
        col = mix(uTop[0] * 0.5, col, max(edge(0.0, mouth), step(vObj.z, 7.2)));
        // A sky of its own on the back.
        vec3 g = vObj * 1.6;
        glow = alive(uPlankton, vWorld) * (1.0 - edge(0.17, length(fract(g) - 0.5))) * step(0.62, hash(floor(g))) * edge(line + 0.4, vObj.y) * 0.8;
      } else if (vPart == 3.0) col = vec3(0.012, 0.006, 0.035);
    `,
  }))
  mesh.frustumCulled = false
  mesh.name = 'whale'
  mesh.visible = false
  const from = V(), dir = V()
  let wait = 50 + Math.random() * 40, travelled = 0
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        // Cross in front of where the visitor is heading, at the edge of sight.
        const a = swim.yaw + (Math.random() - 0.5) * 0.5, s = Math.random() < 0.5 ? 1 : -1
        dir.set(Math.cos(a) * s, 0, -Math.sin(a) * s)
        from.set(swim.pos.x + Math.sin(a) * 50, clamp(swim.pos.y + 9, 1, SURFACE - 6), swim.pos.z + Math.cos(a) * 50).addScaledVector(dir, -75)
        mesh.rotation.y = Math.atan2(dir.x, dir.z)
        mesh.visible = true
        travelled = 0
      }
      travelled += dt * 4.2
      uBeat.value += dt * 0.9
      mesh.position.copy(from).addScaledVector(dir, travelled)
      if (travelled > 150) {
        mesh.visible = false
        wait = 180 + Math.random() * 120
      }
    },
  }
}

export function createAnimals(say, touched) {
  const group = new Group()
  const turtle = createTurtle(say), octopus = createOctopus(), jelly = createJellies(25), ray = createRay(), whale = createWhale()
  const curious = createCurious(7), shoal = createShoal(700)
  const loop = (cx, cz, rx, rz, speed, lift) => (t) => {
    const a = t * speed, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz
    return [x, floor(x, z) + lift + Math.sin(a * 3) * 1.5, z]
  }
  const schools = [
    createSchool({ count: 150, body: 'jelly', tip: 'lagoon', spread: 3.4, size: 0.85, side: 7, route: loop(2 * WIDE, 34 * WIDE, 15 * WIDE, 20 * WIDE, 0.1, 5.5) }),
    createSchool({ count: 60, body: 'coral', tip: 'foam', spread: 2.3, size: 0.62, side: -5.5, route: loop(-8 * WIDE, 66 * WIDE, 14 * WIDE, 14 * WIDE, -0.115, 4.5) }),
  ]
  group.add(turtle.mesh, octopus.mesh, octopus.pearl, jelly.mesh, ray.mesh, whale.mesh, createResidents(385), crabs(), shrimps(), curious.mesh, shoal.mesh, ...schools.map((s) => s.mesh))
  return {
    group, schools, ray, whale, shoal, curious: curious.list, turtle: turtle.mesh, tourDone: turtle.done, jellies: jelly.list,
    crowd(share) {
      for (const s of schools) s.mesh.count = Math.round(s.fish.length * share)
      shoal.mesh.count = Math.round(shoal.count * share)
    },
    update(dt, swim, eye) {
      turtle.update(dt, swim)
      octopus.update(dt, swim)
      jelly.update(dt, swim, touched)
      ray.update(dt, swim)
      whale.update(dt, swim)
      shoal.update(dt, swim)
      curious.update(dt, swim)
      for (const s of schools) s.update(dt, swim, eye)
    },
  }
}
