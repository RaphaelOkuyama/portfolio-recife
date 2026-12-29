// With seahorses it is the father who carries the young. When their time comes he bows and stretches, again and again, until the pouch opens
// and they shoot out by the dozen, each a finished seahorse no longer than a finger. The oldest pair of the reef holds on to the red sea
// fan; she stands before him all along, and once it is over the two bow to each other, as these animals do every morning.
import { BufferGeometry, CatmullRomCurve3, Group, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Matrix4, Mesh, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dealt, glows, sparks, track } from './glints.js'
import { gouache, shared, tones } from './gouache.js'
import { t as say } from './lang.js'
import { ball, both, build, line, part, sweep, V } from './shapes.js'
import { angleDiff } from './swim.js'
import { floor, random } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const TALL = 2.1, YAW = 0.6, FAN = V(21.5, floor(21.5, 28.1), 28.1) // how tall they are, which way the lens looks, the sea fan they hold on to
const RIGHT = V(-Math.cos(YAW), 0, Math.sin(YAW)), BACK = V(-Math.sin(YAW), 0, -Math.cos(YAW))
// Seconds at which he pushes, and how many come out each time.
const PUSH = [[6.4, 9], [8.3, 18], [9.8, 30], [11, 42], [12, 54], [12.9, 62], [13.7, 85]], MANY = PUSH.reduce((n, [, k]) => n + k, 0), OVER = 52
const glsl = (n) => n.toFixed(3), vec = (v) => `vec3(${v.toArray().map(glsl)})`

// A tube of rings, each a ridge with knots at its corners, along a line of points [y, z] seen from the side. thick: its radius from end to end.
function ringed(spine, thick, sides = 24) {
  const path = new CatmullRomCurve3(spine.map(([y, z]) => V(0, y, z))), FINE = 1600, points = path.getSpacedPoints(FINE), long = path.getLength(), pos = [], grow = [], raw = [], index = []
  let beat = 0, next = 0, rows = 0
  for (let i = 0; i <= FINE; i++) {
    const u = i / FINE, r = thick(u)
    beat += long / FINE / (r * 0.6 + 0.009)
    if (beat < next && i < FINE) continue
    // Five steps from one ridge to the next.
    const ridge = [1, 0.4, 0, 0, 0.4][Math.round(next * 5) % 5], p = points[i], way = points[Math.min(FINE, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize()
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, knot = (0.5 + 0.5 * Math.cos(6 * a)) ** 2, wide = r * (1 + 0.03 * knot + ridge * (0.05 + 0.19 * knot)), out = Math.sin(a) * wide * 1.06
      pos.push(Math.cos(a) * wide * 0.82, p.y + way.z * out, p.z - way.y * out)
      grow.push(next / 64)
      raw.push(0.45 * knot * ridge)
      if (rows) { const q = (rows - 1) * sides + j, w = (rows - 1) * sides + ((j + 1) % sides); index.push(q, w, q + sides, w, w + sides, q + sides) }
    }
    rows++
    next += 0.2
  }
  const g = part(0, build(pos, grow, index))
  g.attributes.aPart.array.set(raw)
  return g
}
// A fin of rays from a root line, out(u): where it ends. Its part tells how far along the root each point is.
function fan(root, out, steps, rows = 4) {
  const pos = [], grow = [], raw = [], index = []
  for (let i = 0; i <= steps; i++) for (let j = 0; j <= rows; j++) {
    const u = i / steps, v = j / rows
    pos.push(...root(u).lerp(out(u), v).toArray())
    grow.push(v)
    raw.push(5 + 0.45 * u)
    if (i < steps && j < rows) { const q = i * (rows + 1) + j; index.push(q, q + 1, q + rows + 1, q + 1, q + rows + 2, q + rows + 1) }
  }
  const g = part(5, build(pos, grow, index))
  g.attributes.aPart.array.set(raw)
  return g
}
const BELLY = V(0, 0.302, 0.07), DOOR = V(0, 0.425, 0.135) // the middle of the pouch, and where it opens
function horse() {
  const curl = Array.from({ length: 19 }, (_, i) => { const a = i * 0.48, r = lerp(0.074, 0.024, i / 18); return [0.045 - Math.sin(a) * r, 0.064 - Math.cos(a) * r] })
  const spine = [[0.905, 0.012], [0.862, -0.042], [0.785, -0.072], [0.69, -0.062], [0.585, -0.014], [0.48, 0.022], [0.38, 0.018], [0.285, -0.01], [0.2, -0.032], [0.12, -0.03], ...curl]
  const back = (y) => lerp(-0.052, -0.044, (y - 0.33) / 0.2)
  const snout = [[-0.036, 0.905, 0.016], [-0.02, 0.908, 0.043], [0.015, 0.908, 0.06], [0.05, 0.902, 0.056], [0.085, 0.89, 0.042], [0.115, 0.877, 0.028], [0.15, 0.864, 0.021], [0.19, 0.852, 0.019], [0.222, 0.844, 0.024], [0.238, 0.841, 0.027], [0.247, 0.839, 0.018], [0.243, 0.84, 0.006]]
  const head = sweep(snout.map(([z, y]) => V(0, y, z)), (u) => snout[Math.round(u * 11)][2], 18).scale(0.8, 1, 1)
  return mergeGeometries([
    ringed(spine, line(0.04, 0.043, 0.063, 0.086, 0.079, 0.05, 0.036, 0.029, 0.022, 0.015, 0.006)), part(1, head),
    // The crown, and thorns on the brow and the cheeks.
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.sin(a), z = Math.cos(a); return part(3, sweep([V(x * 0.008, 0.945, -0.012 + z * 0.01), V(x * 0.02, 0.985, -0.02 + z * 0.022), V(x * 0.042, 1.02, -0.03 + z * 0.044)], (u) => 0.017 * (1.08 - u) ** 0.8, 7)) }),
    part(3, sweep([V(0, 0.935, 0.066), V(0, 0.972, 0.082)], (u) => 0.012 * (1.05 - u), 6)), ...both((s) => part(3, sweep([V(s * 0.044, 0.872, 0.02), V(s * 0.066, 0.862, 0.016)], (u) => 0.01 * (1.05 - u), 6))),
    ...both((s) => part(1, ball(0.0315, s * 0.037, 0.916, 0.05, 0.9, 1, 1, 18))), ...both((s) => part(2, ball(0.0255, s * 0.0465, 0.917, 0.051, 0.9, 1, 1, 22))),
    part(4, ball(1, 0, 0, 0, 0.066, 0.13, 0.073, 30).rotateX(0.2).translate(...BELLY.toArray())),
    fan((u) => { const y = lerp(0.52, 0.335, u); return V(0, y, back(y)) }, (u) => { const a = lerp(1.05, -0.55, u); return V(0, 0.425 + Math.sin(a) * 0.15, -0.05 - Math.cos(a) * 0.15) }, 22),
    ...both((s) => fan((u) => V(s * 0.046, lerp(0.895, 0.85, u), 0), (u) => { const a = lerp(1.1, -0.9, u); return V(s * (0.05 + 0.035 * Math.cos(a)), 0.872 + Math.sin(a) * 0.055, -0.004 - 0.05 * Math.cos(a)) }, 10, 3)),
  ])
}

// uBow: how far they bow, at the waist and with the head alone. uFull: how full the pouch is.
const horseLook = (colors, uBow, uFull, uAglow) => gouache({
  uniforms: { uA: tones(colors[0]), uB: tones(colors[1]), uC: tones(colors[2]), uBow, uFull, uAglow },
  vertexHead: /* glsl */ `attribute float aPart; varying float vRaw; uniform vec3 uBow; uniform float uFull;
    void bow(inout vec3 p, inout vec3 n, vec2 at, float a) { float s = sin(a), c = cos(a); p.yz = at + mat2(c, s, -s, c) * (p.yz - at); n.yz = mat2(c, s, -s, c) * n.yz; }`,
  move: /* glsl */ `
    vRaw = aPart;
    float kind = floor(aPart), own = fract(aPart) / 0.45;
    if (kind == 4.0) p = ${vec(BELLY)} + (p - ${vec(BELLY)}) * mix(vec3(0.72, 0.86, 0.42), vec3(1.0), uFull) * (1.0 + 0.03 * uFull * sin(uTime * 5.0 + p.y * 30.0));
    if (kind == 5.0) { float row = sin(uTime * 26.0 - own * 8.0) * aGrow; if (abs(position.x) > 0.02) p.z += row * 0.014; else p.x += row * 0.02; }
    // They breathe, and the head nods with it.
    bow(p, n, vec2(0.80, -0.06), (uBow.y + 0.03 * sin(uTime * 1.3 + uBow.z)) * smoothstep(0.74, 0.88, position.y));
    bow(p, n, vec2(0.22, -0.02), uBow.x * smoothstep(0.16, 0.6, position.y));`,
  head: 'varying float vRaw; uniform vec3 uA[3], uB[3], uC[3]; uniform float uAglow;',
  paint: /* glsl */ `
    float kind = floor(vRaw), own = fract(vRaw) / 0.45, wild = noise(vObj * 34.0) - 0.5;
    vec3 eye = normalize(cameraPosition - vWorld), q = vObj;
    light += 0.06 + web * 0.12 + (noise(q * vec3(16.0, 7.0, 16.0)) - 0.5) * 0.16;
    vec3 a = threeTones(uA, light), b = threeTones(uB, light), c = threeTones(uC, light);
    col = a;
    if (kind == 0.0) {
      float ring = fract(vGrow * 64.0 + 0.5) - 0.5;
      // Darker saddles over the back, every few rings, and thin pale lines that run along the body.
      float saddle = edge(0.5, 0.5 + 0.5 * sin(vGrow * 64.0 * 1.0472 + 0.9) + wild * 0.5);
      col = mix(a, b, saddle * 0.85);
      float thread = abs(fract(atan(q.x, q.z + 0.03) * 5.0 + noise(vec3(q.x * 9.0, vGrow * 40.0, 2.0)) * 1.4) - 0.5);
      col = mix(c, col, max(edge(0.055, thread), edge(0.10, abs(ring))));
      col = mix(col, uA[0] * 0.62, (1.0 - edge(0.035, 0.5 - abs(ring))) * 0.7);
      col = mix(col, c * 1.05, edge(0.34, own));
      glow = alive(uC[2] * 0.5, vWorld) * edge(0.34, own);
    } else if (kind == 1.0) {
      // Freckles on the cheeks, lines that run from the eye, a pale snout in bands.
      vec2 e = vec2(q.z - 0.051, q.y - 0.917); float far = length(e), ray = abs(fract(atan(e.y, e.x) * 2.55) - 0.5);
      col = mix(b, a, edge(0.075, far + wild * 0.02));
      col = mix(c, col, max(edge(0.13 + far, ray), edge(0.085, far)));
      float dots = length(fract(q.zy * 62.0 + vec2(0.0, 0.5 * floor(q.z * 62.0))) - 0.5);
      col = mix(uB[0], col, max(edge(0.2, dots), 1.0 - step(far, 0.12) * step(0.06, far)));
      if (q.z > 0.1) col = mix(c, col, edge(0.16, abs(fract(q.z * 34.0) - 0.5) + wild * 0.1));
      col = mix(uB[0] * 0.5, col, edge(0.004, 0.2465 - q.z));
    } else if (kind == 2.0) {
      vec3 look = normalize(vec3(sign(q.x) * 1.0, -0.06, 0.34)), d = normalize(q - vec3(sign(q.x) * 0.0465, 0.917, 0.051));
      float r = length(d - look), turn = atan(d.y, d.z);
      col = mix(vec3(0.012, 0.008, 0.025), mix(uC[1], uB[1], edge(0.5, noise(vec3(turn * 5.0, r * 3.0, 1.0)))), edge(0.52, r));
      col = mix(col, uA[0] * 0.5, edge(0.98, r)) * (0.65 + 0.45 * light);
      col = mix(col, vec3(1.0), edge(0.945, dot(N, normalize(uSun + eye * 0.7))));
    } else if (kind == 3.0) col = mix(b, c, edge(0.45, vGrow + wild * 0.3));
    else if (kind == 4.0) {
      // Skin stretched thin: smooth and pale, and the light of what is inside comes through.
      vec3 cell = q * 46.0; float spot = length(fract(cell) - 0.5 - (hash(floor(cell)) - 0.5) * 0.4);
      col = mix(c, a, 0.18 + 0.3 * edge(0.55, noise(q * 26.0)));
      col = mix(mix(a, b, 0.5), col, edge(0.2, spot));
      float slit = abs(q.x) + max(0.0, 0.012 - (q.y - 0.395)) * 2.0;
      col = mix(uB[0] * 0.55, col, edge(0.006 + 0.012 * uAglow, slit));
      glow = vec3(1.0, 0.55, 0.18) * uAglow * (0.25 + 0.75 * pow(max(0.0, dot(N, eye)), 2.0)) * 0.8;
    } else if (kind == 5.0) {
      float ray = abs(fract(own * 15.0) - 0.5);
      col = mix(mix(a, c, 0.45), b, edge(0.3, ray) * 0.7);
      col = mix(col, c * 1.1, edge(0.86, vGrow));
    }
    // Light from below never reaches the folds.
    col *= mix(vec3(0.62, 0.56, 0.72), vec3(1.0), smoothstep(-0.75, 0.1, N.y));`,
})

// The young: all head, and already wearing the colors of the one or of the other.
function small() {
  const spine = [[0.79, 0.32], [0.84, 0.19], [0.9, 0.06], [0.87, -0.06], [0.75, -0.09], [0.6, -0.03], [0.46, 0.03], [0.32, 0], [0.2, -0.045], [0.1, -0.03], [0.04, 0.05], [0.09, 0.13], [0.16, 0.1], [0.13, 0.05]], thick = [0.034, 0.036, 0.115, 0.085, 0.06, 0.082, 0.088, 0.06, 0.044, 0.036, 0.03, 0.024, 0.017, 0.008]
  return mergeGeometries([
    part(0, sweep(spine.map(([y, z]) => V(0, y, z)), (u) => thick[Math.round(u * 13)], 6).scale(0.8, 1, 1)), part(3, sweep([V(0, 0.97, 0.03), V(0, 1.12, -0.03)], (u) => 0.05 * (1.05 - u), 4)),
    ...both((s) => part(2, ball(0.042, s * 0.078, 0.915, 0.085, 0.7, 1, 1, 6))), part(5, build([0, 0.62, -0.1, 0, 0.6, -0.27, 0, 0.42, -0.25, 0, 0.4, -0.05], [0, 1, 1, 0], [0, 1, 2, 0, 2, 3])),
  ])
}
const smallLook = (uniforms) => gouache({
  uniforms: { ...uniforms, uA: tones('yellow'), uB: tones('rust'), uC: tones('foam'), uD: tones('rosy') },
  vertexHead: /* glsl */ `attribute float aPart, aBorn; attribute vec4 aSeed; varying vec3 vKind; uniform float uAge; uniform vec3 uDoor, uOut, uHeart;
    vec3 placeAt(float t) {
      // Shot out and stopped by the water, then each finds its place in a slow spiral that rises toward the light and opens.
      vec3 way = normalize(uOut + (aSeed.xyz - 0.5) * vec3(1.5, 0.9, 1.5)), shot = uDoor + way * (0.8 + 2.1 * aSeed.w) * (1.0 - exp(-2.6 * t)) + vec3(0.0, 0.10 * t, 0.0);
      // Two ribbons of them wind around the pair, wider toward the top.
      float late = max(0.0, uAge - 26.0), up = aSeed.z, ring = 1.6 + 1.6 * up + (aSeed.x - 0.5) * 0.5 + 0.14 * late, turn = floor(aSeed.y * 2.0) * 3.14159 + up * 7.4 + (fract(aSeed.y * 2.0) - 0.5) * 0.4 - uAge * 0.42;
      vec3 at = uHeart + vec3(cos(turn) * ring, 4.4 * up - 0.9 + (aSeed.w - 0.5) * 0.35 + 0.02 * late * late, sin(turn) * ring);
      return mix(shot, at, smoothstep(1.0, 6.0 + 2.0 * up, t)) + 0.07 * sin(uTime * vec3(1.1, 1.7, 0.9) + aSeed.wxy * 40.0) * smoothstep(0.5, 3.0, t);
    }`,
  move: /* glsl */ `
    float t = uAge - aBorn, kind = floor(aPart + 0.5), size = mix(0.22, 0.34, aSeed.w) * smoothstep(-0.1, 0.7, t) * (1.0 - smoothstep(30.0 + 10.0 * aSeed.w, 36.0 + 10.0 * aSeed.w, uAge));
    vKind = vec3(kind, aSeed.x, aSeed.w);
    if (t < 0.0 || size <= 0.001) p = vec3(0.0, -999.0, 0.0);
    else {
      vec3 at = placeAt(t), go = placeAt(t + 0.12) - at;
      // They make way for the visitor, and for the lens.
      vec3 off = at - uFish; float near = length(off) + 0.001;
      at += off / near * 1.1 * (1.0 - smoothstep(0.5, 2.0, near));
      off = at - cameraPosition; near = length(off) + 0.001;
      at += off / near * 0.9 * (1.0 - smoothstep(0.4, 1.7, near));
      if (kind == 5.0) p.x += sin(uTime * 30.0 + aSeed.y * 40.0) * aGrow * 0.05;
      // The tail beats while it swims, and is rolled up while it tumbles.
      float low = smoothstep(0.5, 0.0, position.y);
      p.z += sin(uTime * 5.0 + aSeed.x * 40.0) * 0.07 * low;
      p.y -= 0.5;
      float roll = (aSeed.w - 0.5) * 26.0 * exp(-1.5 * t) + 0.25 * sin(uTime * 1.9 + aSeed.z * 40.0) + 0.35, s = sin(roll), c = cos(roll);
      p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz;
      vec2 h = normalize(go.xz + vec2(1e-4, 0.0));
      p.xz = vec2(p.x * h.y + p.z * h.x, p.z * h.y - p.x * h.x); n.xz = vec2(n.x * h.y + n.z * h.x, n.z * h.y - n.x * h.x);
      p = at + p * size;
    }`,
  head: 'varying vec3 vKind; uniform vec3 uA[3], uB[3], uC[3], uD[3];',
  paint: /* glsl */ `
    float kind = floor(vKind.x + 0.5);
    light += 0.14;
    vec3 a = vKind.y < 0.55 ? threeTones(uA, light) : threeTones(uD, light + 0.1), b = vKind.y < 0.55 ? threeTones(uB, light) : threeTones(uC, light);
    col = kind == 0.0 ? mix(b, a, edge(0.2, abs(fract(vGrow * 15.0) - 0.5))) : kind == 5.0 ? mix(a, b, 0.5 * edge(0.25, abs(fract(vObj.y * 22.0) - 0.5))) : b;
    if (kind == 2.0) col = mix(vec3(0.02, 0.012, 0.04), vec3(1.0), edge(0.9, dot(N, normalize(uSun + normalize(cameraPosition - vWorld)))));
    // They are as thin as glass, and the sun shines through them.
    float rim = 1.0 - abs(dot(N, normalize(cameraPosition - vWorld)));
    if (kind != 2.0) { col = mix(col, uC[2], 0.35 * rim * rim); glow = alive(mix(uA[2], uD[2], step(0.55, vKind.y)) * 0.6, vWorld) * rim; }`,
})

export default function createBirth({ camera, swim, look, rig, sound, say: tell, animals, quality, calm, clear }) {
  const group = new Group(), shape = horse(), uFull = { value: 1 }, uAglow = { value: 0 }, none = { value: 0 }
  // He is gold, she is rose. Both hold on to the crest of the fan and look at each other.
  const pair = [['yellow', 'rust', 'foam', -0.72, uFull, uAglow], ['rosy', 'mauve', 'peach', 0.72, none, none]].map(([a, b, c, side, full, aglow], i) => {
    const uBow = { value: V(0, 0, i * 2.2) }, mesh = new Mesh(shape, horseLook([a, b, c], uBow, full, aglow)), at = FAN.clone().addScaledVector(RIGHT, side + 0.1).addScaledVector(BACK, 0.45).setY(FAN.y + (i ? 2.3 : 2.05))
    mesh.scale.setScalar(TALL * (i ? 0.94 : 1))
    mesh.rotation.order = 'YXZ'
    mesh.name = 'horse'
    group.add(mesh)
    return { mesh, uBow: uBow.value, at, yaw: Math.atan2(RIGHT.x * -Math.sign(side), RIGHT.z * -Math.sign(side)) }
  })
  const [he, she] = pair, M = new Matrix4().compose(he.at, new Quaternion().setFromAxisAngle(V(0, 1, 0), he.yaw), V(TALL, TALL, TALL))
  const HEART = he.at.clone().add(she.at).multiplyScalar(0.5).addScaledVector(BACK, 0.9).add(V(0, 0.9, 0)) // what the spiral of the young turns around
  const u = { uAge: { value: 0 }, uDoor: { value: DOOR.clone().applyMatrix4(M) }, uOut: { value: RIGHT.clone().multiplyScalar(0.35).addScaledVector(BACK, 0.75).add(V(0, 1.05, 0)).normalize() }, uHeart: { value: HEART } }

  const born = [], dice = random(731)
  for (const [when, n] of PUSH) for (let i = 0; i < n; i++) born.push(when + 0.42 * dice() ** 1.5)
  const many = new InstancedBufferGeometry().copy(small())
  many.instanceCount = MANY
  many.setAttribute('aSeed', new InstancedBufferAttribute(dealt(MANY, 732), 4)).setAttribute('aBorn', new InstancedBufferAttribute(Float32Array.from(born), 1))
  const young = Object.assign(new Mesh(many, smallLook(u)), { frustumCulled: false, name: 'young' })
  const HEAD = 'uniform float uAge; uniform vec3 uDoor, uOut;', times = `const float PUSH[${PUSH.length}] = float[${PUSH.length}](${PUSH.map(([t]) => glsl(t))});`
  // Gold dust comes out with them.
  const dust = sparks(700, { seed: 733, uniforms: u, head: HEAD + times, path: /* glsl */ `
    float t = uAge - PUSH[gl_VertexID % ${PUSH.length}] - 0.25 * aSeed.x; vec3 way = normalize(uOut + (aSeed.xyz - 0.5) * 1.7);
    p = uDoor + way * (0.3 + 2.4 * aSeed.w) * (1.0 - exp(-2.2 * t)) + vec3(0.0, 0.12 * t, 0.0) + 0.1 * sin(uTime * vec3(0.9, 1.3, 1.1) + aSeed.xyz * 40.0) * smoothstep(0.0, 2.0, t);
    r = 0.008 + 0.022 * aSeed.y * aSeed.y; light = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.92, 0.7), aSeed.z) * step(0.0, t) * exp(-0.42 * t) * (0.6 + 0.6 * sin(uTime * (3.0 + 5.0 * aSeed.x) + aSeed.y * 40.0));` })
  const flash = glows(PUSH.length, { seed: 734, uniforms: u, head: HEAD + times, path: /* glsl */ `
    float t = uAge - PUSH[gl_InstanceID]; p = uDoor + uOut * 0.25; r = 0.5 + 1.1 * (1.0 - exp(-3.0 * max(0.0, t))); light = vec3(1.0, 0.5, 0.2) * 0.24 * step(0.0, t) * exp(-3.2 * t);` })
  group.add(young, dust, flash)

  // Where the visitor waits, and how the lens goes: how far away, how far to the right and up, then what it looks at, to the right and up.
  const MID = he.at.clone().add(she.at).multiplyScalar(0.5), SEAT = MID.clone().addScaledVector(RIGHT, -2.7).addScaledVector(BACK, 0.7).add(V(0, 0.7, 0)), HELD = 14.5, LEAVE = 40
  const SHOT = track([[0, 5.6, -1.6, 1.5, 0, 1.05], [5, 3.7, 0.3, 1, -0.1, 1.0], [9, 3.5, 0.5, 1.1, -0.05, 1.1], [12.5, 4.3, 0, 1.2, 0, 1.4], [16, 6.2, -0.3, 1.2, -0.1, 1.8], [21, 7, 0.4, 1.2, -0.1, 1.9], [28.5, 4.4, 0.7, 1.4, -0.05, 1.35], [33, 4.4, 0.3, 1.5, -0.05, 1.4], [LEAVE, 8.5, -0.4, 1.3, 0, 2.6]])
  const gaze = V(), aim = V(), shot = V(), eye = new Matrix4(), turn = new Quaternion(), up = V(0, 1, 0)
  // hold: how much of the lens is still theirs. It lets go as soon as the visitor swims off or looks elsewhere.
  let t = 0, asked = false, held = false, hold = 0, told = 0, done = 0, push = 0, effort = 0
  return {
    group,
    get gaze() { return !held && t < 34 && swim.pos.distanceTo(MID) < 13 ? gaze : null },
    holds: () => held && t < HELD,
    spot() { asked = true; return { at: SEAT, yaw: YAW, pitch: 0.05 } },
    begin() {
      t = told = done = push = effort = 0
      held = true
      // Whoever held still is still on their way to the best seat, and so is the lens.
      hold = asked ? 1 : 0
      gaze.copy(MID).add(V(0, 1.6, 0))
      if (!asked) tell(say('Silêncio. O casal mais antigo do recife espera filhotes.', 'Hush. The oldest pair of the reef is expecting.'))
    },
    end() { asked = held = false },
    lens(camera) {
      if (!held) return
      const [far, side, high, right, top] = SHOT(t), away = far * clamp(1.3 / camera.aspect, 1, 1.75)
      shot.copy(MID).addScaledVector(BACK, away).addScaledVector(RIGHT, side - (camera.aspect < 1 ? 0.5 : 0))
      shot.y += high
      aim.copy(MID).addScaledVector(RIGHT, right).y += top
      const w = smoothstep(hold, 0, 1)
      camera.position.lerp(shot, w)
      camera.quaternion.slerp(turn.setFromRotationMatrix(eye.lookAt(shot, aim, up)), w)
    },
    update(dt) {
      const near = swim.pos.distanceTo(MID)
      t += dt
      u.uAge.value = t
      const time = shared.uTime.value
      if (held && told === 0 && t > (asked ? 0.8 : 5.6)) { told = 1; tell(say('Entre os cavalos-marinhos, é o pai quem carrega os filhotes.', 'Among seahorses, it is the father who carries the young.')) }
      if (told < 2 && t > 14.4) { told = 2; tell(say('Trezentos de uma vez!', 'Three hundred at once!')) }
      if (told === 2 && t > 25) { told = 3; tell(say('Os dois dançam assim todas as manhãs, a vida inteira.', 'The two of them dance like this every morning, all their lives.')) }
      if (done < PUSH.length && t > PUSH[done][0]) {
        push = 1
        sound.chime(392 * 2 ** ([0, 2, 4, 7, 9, 12, 16][done] / 12))
        done++
      }
      // Before each push he bends back, then folds over the pouch.
      const next = done < PUSH.length ? PUSH[done][0] - t : 9
      push *= Math.exp(-2.6 * dt)
      effort = lerp(effort, smoothstep(t, 2.5, 5.5) * (done < PUSH.length ? 1 : 0), 1 - Math.exp(-2 * dt))
      const arch = -0.34 * smoothstep(1.1 - next, 0, 0.9) * (next < 1.1), fold = 0.42 * smoothstep(push, 0.05, 0.7)
      uFull.value = lerp(uFull.value, 1 - (0.95 * done) / PUSH.length, 1 - Math.exp(-3 * dt))
      uAglow.value = lerp(uAglow.value, effort * (0.25 + 0.2 * Math.sin(time * 3)) + 0.55 * push, 1 - Math.exp(-8 * dt))
      // Once it is over they lean toward each other, brow to brow.
      const dance = smoothstep(t, 19, 24), nod = 0.16 * Math.sin(time * 0.9) * dance
      he.uBow.x = lerp(he.uBow.x, arch + fold + 0.05 * Math.sin(time * 0.8) + dance * 0.16 + nod, 1 - Math.exp(-7 * dt))
      he.uBow.y = lerp(he.uBow.y, effort * (0.12 + 0.3 * push) + dance * 0.22, 1 - Math.exp(-5 * dt))
      she.uBow.x = lerp(she.uBow.x, 0.06 + 0.06 * Math.sin(time * 0.7 + 1) + 0.12 * push + dance * 0.16 - nod, 1 - Math.exp(-4 * dt))
      she.uBow.y = lerp(she.uBow.y, 0.1 + 0.1 * Math.sin(time * 0.5) + dance * 0.2, 1 - Math.exp(-3 * dt))
      for (const [i, { mesh, at, yaw }] of pair.entries()) {
        // Whoever swims by sees them climb up from behind the fan.
        mesh.position.copy(at)
        if (!asked) { const rise = 1 - smoothstep(t, 0, 3.2); mesh.position.addScaledVector(BACK, -1.5 * rise).y -= 2.9 * rise }
        mesh.rotation.set(0.035 * Math.sin(time * 0.9 + i), yaw + 0.12 * Math.sin(time * 0.43 + i * 2), 0.05 * Math.sin(time * 0.7 + i * 1.7) + shared.uTide.value.x * 0.05)
      }
      many.instanceCount = Math.round(MANY * clamp(0.4 + 0.4 * quality().specks, 0.55, 1))
      dust.geometry.setDrawRange(0, Math.round(700 * clamp(0.5 * quality().specks, 0.3, 1)))
      clear(MID, dt)
      gaze.lerp(aim.copy(MID).add(V(0, t < 15 ? 1.2 : 2.2, 0)), 1 - Math.exp(-1.5 * dt))
      if (held) {
        if (t > HELD && (hold < 1 || t > LEAVE || swim.vel.length() > 0.8 || look.idle < 0.2)) held = (hold -= dt / 1.8) > 0
        if (t < HELD) {
          const k = asked ? 1 : 1 - Math.exp(-2.6 * dt)
          hold = Math.min(1, hold + dt / 2.2)
          swim.pos.lerp(shot.copy(SEAT).setY(SEAT.y + 0.12 * Math.sin(time * 1.4)), k)
          swim.vel.setScalar(0)
          swim.yaw += angleDiff(YAW - 0.5, swim.yaw) * k
          swim.pitch += (0.1 - swim.pitch) * k
          swim.roll -= swim.roll * k
          look.yaw = rig.yaw += angleDiff(YAW, rig.yaw) * k
          look.pitch = rig.pitch += (0.05 - rig.pitch) * k
          look.idle = 1
          rig.focus.copy(swim.pos)
        }
      }
      // They stay for as long as somebody watches.
      return near < 32 ? t < 240 : asked && t < OVER
    },
  }
}
