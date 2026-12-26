import { BufferGeometry, Color, CubicInterpolant, Float32BufferAttribute, MathUtils, Mesh, PerspectiveCamera, QuadraticBezierCurve3, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, shared, SOFT, tones } from './gouache.js'
import { t } from './lang.js'
import { sweep, V } from './shapes.js'
import { START } from './world.js'

const { lerp, smoothstep, clamp } = MathUtils
const SNOUT = 1
const LENGTH = 1.95
const PART = { body: 0, fin: 1, eye: 2, paddle: 3, gill: 4, leg: 5 }

// The fish a visitor can be. They swim alike and share one shader, so a change costs nothing.
// colors: what the pattern of each one mixes (see paint).
// body: at each of the STEPS, half height, half width, centre height.
// ridges: side of the body, from, to, height at both ends, spines, sweep.  tail: spread, length, fork, root.
// eye: height, position, size.  arm: height and position.  leg: position.  gill: position, height, radius.
// ribbons: width at the root, then the three points of its curve.
// long, steps: for a body unlike the others, its length and where along it the rings of body stand.
const STEPS = [0, 0.03, 0.1, 0.22, 0.38, 0.55, 0.72, 0.87, 1]
export const KINDS = {
  grama: {
    name: t('Grama-brasileiro', 'Brazilian gramma'), colors: ['purple', 'yellow'],
    body: [[0, 0, -0.05], [0.1, 0.07, -0.045], [0.205, 0.135, -0.025], [0.315, 0.19, 0], [0.375, 0.205, 0], [0.35, 0.18, 0], [0.265, 0.125, 0.01], [0.17, 0.065, 0.02], [0.15, 0.03, 0.02]],
    ridges: [[1, 0.42, -0.78, 0.13, 0.27, 12, 0.34], [-1, -0.08, -0.78, 0.1, 0.24, 8, 0.34]],
    tail: [0.62, 0.5, 0.2, 0.14], eye: [0.065, 0.69, 0.088], arm: [-0.08, 0.4], leg: 0.34, gill: [0.68, -0.02, 0.25],
  },
  patela: {
    name: t('Cirurgião-patela', 'Blue tang'), colors: ['azure', 'yellow', 'bars'],
    body: [[0, 0, -0.12], [0.085, 0.06, -0.11], [0.22, 0.115, -0.06], [0.39, 0.16, -0.01], [0.5, 0.18, 0], [0.48, 0.165, 0], [0.34, 0.115, 0.01], [0.15, 0.05, 0.02], [0.095, 0.03, 0.02]],
    ridges: [[1, 0.4, -0.72, 0.09, 0.17, 14, 0.14], [-1, 0.02, -0.72, 0.08, 0.16, 11, 0.14]],
    tail: [0.5, 0.44, 0.1, 0.085], eye: [0.14, 0.68, 0.08], arm: [-0.1, 0.42], leg: 0.36, gill: [0.7, 0, 0.27],
  },
  idolo: {
    name: t('Ídolo-mouro', 'Moorish idol'), colors: ['foam', 'yellow', 'bars'],
    body: [[0, 0, -0.04], [0.065, 0.05, -0.035], [0.11, 0.075, -0.02], [0.33, 0.115, 0.03], [0.59, 0.15, 0.02], [0.61, 0.15, 0], [0.42, 0.11, 0], [0.19, 0.055, 0.01], [0.1, 0.03, 0.01]],
    ridges: [[1, 0.4, -0.72, 0.05, 0.62, 13, 0.16], [-1, 0.1, -0.72, 0.05, 0.62, 10, 0.16]],
    tail: [0.62, 0.3, 0.2, 0.085], eye: [0.25, 0.37, 0.07], arm: [-0.02, 0.12], leg: 0.2, gill: [0.52, -0.06, 0.2],
    ribbons: [[0.2, [0, 0.64, -0.12], [0, 1.16, -0.3], [0, 0.62, -1.8]]],
  },
  chama: {
    name: t('Peixe-anjo-chama', 'Flame angelfish'), colors: ['coral', 'yellow', 'azure'],
    body: [[0, 0, -0.06], [0.09, 0.065, -0.055], [0.23, 0.13, -0.025], [0.39, 0.18, 0], [0.49, 0.2, 0], [0.48, 0.18, 0], [0.36, 0.125, 0.01], [0.19, 0.06, 0.02], [0.13, 0.035, 0.02]],
    ridges: [[1, 0.42, -0.74, 0.1, 0.34, 14, 0.3], [-1, 0.02, -0.74, 0.1, 0.36, 9, 0.3]],
    tail: [0.52, 0.5, -0.06, 0.12], eye: [0.12, 0.69, 0.1], arm: [-0.08, 0.4], leg: 0.36, gill: [0.69, 0, 0.26],
  },
  lineatus: {
    name: t('Acanthurus lineatus', 'Lined surgeonfish'), colors: ['yellow', 'azure', 'purple'],
    body: [[0, 0, -0.07], [0.09, 0.06, -0.06], [0.22, 0.115, -0.02], [0.37, 0.16, 0.005], [0.44, 0.175, 0.01], [0.41, 0.16, 0.005], [0.28, 0.105, 0.005], [0.12, 0.045, 0.01], [0.075, 0.028, 0.01]],
    ridges: [[1, 0.42, -0.72, 0.08, 0.15, 14, 0.14], [-1, 0.02, -0.72, 0.07, 0.14, 11, 0.14]],
    tail: [0.86, 0.22, 0.6, 0.06], eye: [0.16, 0.7, 0.078], arm: [-0.07, 0.42], leg: 0.36, gill: [0.7, 0, 0.26],
  },
  koi: {
    name: t('Carpa koi', 'Koi'), colors: ['foam', 'ruby'],
    body: [[0, 0, -0.07], [0.11, 0.085, -0.06], [0.198, 0.155, -0.012], [0.275, 0.21, 0.02], [0.3, 0.225, 0.01], [0.285, 0.21, 0.005], [0.21, 0.145, 0.01], [0.125, 0.07, 0.02], [0.1, 0.035, 0.02]],
    ridges: [[1, 0.14, -0.62, 0.18, 0.09, 12, 0.22], [-1, -0.48, -0.74, 0.14, 0.2, 6, 0.25]],
    tail: [0.6, 0.3, 0.34, 0.1], eye: [0.02, 0.8, 0.055], arm: [-0.13, 0.5], leg: 0.02, gill: [0.7, -0.03, 0.2],
    ribbons: [1, -1].map((s) => [0.05, [s * 0.05, -0.1, 0.93], [s * 0.1, -0.18, 0.97], [s * 0.12, -0.28, 0.88]]),
  },
  // Not a fish: a salamander, longer than the others and with steps of its own, a blunt snout first. The rest of it is in salamander().
  axolote: {
    name: t('Axolote', 'Axolotl'), colors: ['anemone', 'ruby', 'mauve'], long: 2.58,
    steps: [0, 0.005, 0.0194, 0.0504, 0.093, 0.1395, 0.2, 0.2558, 0.3178, 0.4341, 0.562, 0.6667, 0.7946, 0.9109, 1],
    body: [[0, 0, -0.04], [0.05, 0.108, -0.038], [0.095, 0.19, -0.033], [0.142, 0.272, -0.02], [0.176, 0.328, -0.006], [0.19, 0.344, 0.004], [0.176, 0.285, 0.008], [0.156, 0.22, 0.004], [0.17, 0.22, -0.002], [0.198, 0.25, -0.012],
      [0.176, 0.19, -0.002], [0.142, 0.106, 0.008], [0.092, 0.052, 0.016], [0.048, 0.024, 0.02], [0.006, 0.005, 0.02]],
    eye: [0.082, 0.71, 0.07], gill: [9, 9, 0],
  },
}

// Snout to tail base: position, then half height, half width, centre height.
const sections = ({ body, steps = STEPS, long = LENGTH }) => {
  const profile = new CubicInterpolant(steps, body.flat(), 3, new Float32Array(3))
  return (z) => {
    const [h, w, y] = profile.evaluate(clamp((SNOUT - z) / long, 0, 1))
    return { h, w, y }
  }
}

// A grid surface from fn(u, v) -> [x, y, z].
function surface(part, nu, nv, fn, first = 0) {
  const pos = [], info = [], index = []
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      pos.push(...fn(i / nu, j / nv))
      info.push(part, first + i / nu, j / nv)
      if (i < nu && j < nv) {
        const a = i * (nv + 1) + j, b = a + nv + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('aInfo', new Float32BufferAttribute(info, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function body(section, long = LENGTH) {
  const g = surface(PART.body, 64, 36, (u, v) => {
    const z = SNOUT - long * u ** 1.5
    const { h, w, y } = section(z)
    const a = v * Math.PI * 2
    return [Math.sin(a) * w, y + Math.cos(a) * h, z]
  })
  // The first and last columns meet along the back: share their normals.
  const n = g.attributes.normal
  for (let i = 0; i <= 64; i++) {
    const a = i * 37, b = a + 36
    const y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(y, z) || 1
    n.setXYZ(a, 0, y / l, z / l)
    n.setXYZ(b, 0, y / l, z / l)
  }
  // How far along and around it each point is, counted in girths: as many rows of scales at the tail as in the middle, each in its shape.
  const p = g.attributes.position, info = g.attributes.aInfo, far = (a, b) => Math.hypot(p.getX(a) - p.getX(b), p.getY(a) - p.getY(b))
  for (let i = 0, along = 0; i <= 64; i++) {
    const first = i * 37, arc = [0]
    for (let j = 1; j <= 36; j++) arc.push(arc[j - 1] + far(first + j, first + j - 1))
    if (i) along += (p.getZ(first - 37) - p.getZ(first)) / Math.max(0.3, arc[36])
    for (let j = 0; j <= 36; j++) info.setXYZ(first + j, PART.body, along, i ? arc[j] / arc[36] : j / 36)
  }
  return g
}

const scallop = (u, n) => 1 - 0.09 * Math.abs(Math.cos(u * n * Math.PI))

// Dorsal and anal fins: grow and sweep back toward the tail.
const ridgeFin = (section, up, from, to, low, high, spines, sweep) =>
  surface(PART.fin, 48, 6, (u, v) => {
    const z = lerp(from, to, u)
    const { h, y } = section(z)
    const tall = lerp(low, high, u ** 1.4) * smoothstep(u, -0.05, 0.16) * (1 - 0.55 * smoothstep(u, 0.86, 1)) * scallop(u, spines)
    return [0, y + up * (h - 0.025 + v * tall), z - v * (0.08 + sweep * u * u)]
  })

// It counts from 2, so the paint can tell the tail from the other fins, and its rays stay the same.
const tailFin = (spread, long, fork, root) =>
  surface(PART.fin, 40, 10, (u, v) => {
    const k = u * 2 - 1
    const angle = k * spread
    const length = (long + fork * Math.abs(k) ** 2.2) * (1 - 0.12 * smoothstep(Math.abs(k), 0.93, 1)) * scallop(u, 9)
    return [0, 0.02 + k * root + Math.sin(angle) * length * v, -0.92 - Math.cos(angle) * length * v]
  }, 2)

// A strip that thins out along a curve: the pennant of the idol, the whiskers of the koi. It counts from 4.
const ribbon = (wide, a, b, c) =>
  surface(PART.fin, 24, 1, (u, v) => {
    const at = (k) => lerp(lerp(a[k], b[k], u), lerp(b[k], c[k], u), u), slope = (k) => lerp(b[k] - a[k], c[k] - b[k], u)
    const half = ((v - 0.5) * wide * (1 - u) ** 1.4) / Math.hypot(slope(1), slope(2))
    return [at(0), at(1) - half * slope(2), at(2) + half * slope(1)]
  }, 4)

const pectoral = (s, x, y, z) =>
  surface(PART.paddle, 18, 6, (u, v) => {
    const k = u * 2 - 1
    const reach = 0.42 * v * (1 - 0.3 * k * k) * scallop(u, 6)
    const back = Math.cos(k * 0.75) * reach
    return [s * (x + back * 0.55), y + k * 0.05 + Math.sin(k * 0.75) * reach - back * 0.12, z - back * 0.85]
  })

const pelvic = (s, y, z) =>
  surface(PART.paddle, 8, 8, (u, v) => {
    const width = 0.13 * (1 - v) ** 0.8
    return [s * (0.06 + v * 0.13), y - v * 0.22 - u * width * 0.3, z - u * width - v * 0.52]
  })

function eye(s, x, y, z, r) {
  const g = new SphereGeometry(r, 20, 14).scale(0.75, 1, 1)
  const p = g.attributes.position
  const info = []
  for (let i = 0; i < p.count; i++) info.push(PART.eye, p.getZ(i) / r, p.getY(i) / r)
  g.setAttribute('aInfo', new Float32BufferAttribute(info, 3))
  g.deleteAttribute('uv')
  return g.translate(s * x, y, z)
}

// A round limb along a curve. Its v goes from the first number to the second.
function limb(part, u, [a, b, c], from, to, radius, sides, steps) {
  const g = sweep(new QuadraticBezierCurve3(a, b, c).getPoints(steps), radius, sides, from, to)
  g.setAttribute('aInfo', new Float32BufferAttribute([...g.attributes.aGrow.array].flatMap((v) => [part, u, v]), 3))
  return g.deleteAttribute('aGrow')
}

// Everything an axolotl has besides its body: a veil from the neck around the tail, four legs and six feathers for gills.
function salamander(section) {
  const veil = (up, from, tall, low) => surface(PART.fin, 56, 5, (u, v) => {
    const z = lerp(from, -1.84, u), { h, y } = section(z), arch = Math.sin(Math.PI * clamp((u - low) / (1 - low), 0, 1) ** 1.15)
    return [0, y + up * (h * 0.85 - 0.008 + v * (0.05 * smoothstep(u, 0, 0.12) * (1 - u) + tall * arch)), z - v * 0.16 * u * (1 - u ** 6)]
  }, 2)
  // Its phase makes the legs of a pair, and the front and the back, take turns.
  const leg = (s, phase, hip, knee, foot, toes, turn) => {
    const at = ([x, y, z]) => V(s * x, y, z), end = at(foot)
    return [limb(PART.leg, phase, [at(hip), at(knee), end], 0, 0.75, (k) => lerp(0.085, 0.034, k) * Math.sqrt(Math.min(1, 0.02 + 3.4 * k)), 12, 14), ...Array.from({ length: toes }, (_, k) => {
      const a = turn + (k / (toes - 1) - 0.5) * 1.9, way = V(s * Math.cos(a), -0.28, Math.sin(a))
      return limb(PART.leg, phase, [end.clone().addScaledVector(way, -0.02), end.clone().addScaledVector(way, 0.07), end.clone().addScaledVector(way, 0.125).add(V(0, -0.012, 0))], 0.75, 1, (k) => lerp(0.022, 0.004, k * k), 5, 4)
    })]
  }
  // A stalk with two rows of threads that lean toward its end and a little backward, so they show from behind as from the side.
  const gill = (s, root, way, long) => {
    const a = V(s * root[0], root[1], root[2]), d = V(s * way[0], way[1], way[2]).normalize(), c = a.clone().addScaledVector(d, long)
    const stem = new QuadraticBezierCurve3(a, a.clone().addScaledVector(d, long * 0.5).add(V(0, 0.07, 0.05)), c), pos = [], info = [], index = []
    for (let i = 0; i < 22; i++) for (const side of [1, -1]) {
      const k = 0.12 + 0.88 * (i + (side > 0 ? 0 : 0.5)) / 22, p = stem.getPoint(k), along = stem.getTangent(k), out = along.clone().cross(V(0, 0, 1)).normalize().multiplyScalar(side)
      const reach = 0.2 * Math.sin(Math.PI * (0.12 + 0.81 * k)) ** 0.75, lean = out.multiplyScalar(1 - 0.8 * k ** 5).addScaledVector(along, 0.62).add(V(0, 0, -0.38)).normalize(), first = pos.length / 3
      for (const [far, wide] of [[0, -0.013], [0, 0.013], [0.55, -0.012], [0.55, 0.012], [1, 0]]) {
        pos.push(...p.clone().addScaledVector(lean, reach * far).addScaledVector(along, wide + 0.05 * far * far).toArray())
        info.push(PART.gill, far, k)
      }
      index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2, first + 2, first + 3, first + 4)
    }
    const threads = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('aInfo', new Float32BufferAttribute(info, 3)).setIndex(index)
    threads.computeVertexNormals()
    return [limb(PART.gill, -1, [a, stem.v1, c], 0, 1, (k) => lerp(0.044, 0.007, k), 7, 7), threads]
  }
  return [
    veil(1, 0.2, 0.2, 0.26), veil(-1, -0.62, 0.17, 0),
    ...[1, -1].flatMap((s) => [
      ...leg(s, s, [0.07, -0.05, 0.22], [0.38, -0.09, 0.06], [0.41, -0.27, 0.2], 4, 0.5),
      ...leg(s, -s, [0.04, -0.05, -0.46], [0.36, -0.05, -0.42], [0.34, -0.26, -0.56], 5, -0.45),
      ...gill(s, [0.17, 0.1, 0.38], [0.52, 0.8, -0.32], 0.6), ...gill(s, [0.185, 0.045, 0.36], [0.88, 0.34, -0.34], 0.64), ...gill(s, [0.18, -0.02, 0.33], [0.94, -0.14, -0.36], 0.54),
    ]),
  ]
}

export function shape(kind) {
  const section = sections(kind)
  // How far from the middle the skin is.
  const skin = (y, z) => { const s = section(z); return s.w * Math.sqrt(1 - ((y - s.y) / s.h) ** 2) }
  const fins = () => {
    const under = section(kind.leg)
    return [
      ...kind.ridges.map((ridge) => ridgeFin(section, ...ridge)),
      tailFin(...kind.tail),
      ...(kind.ribbons ?? []).map((r) => ribbon(...r)),
      ...[1, -1].map((s) => pectoral(s, skin(...kind.arm) - 0.0137, ...kind.arm)),
      ...[1, -1].map((s) => pelvic(s, under.y - under.h + 0.0467, kind.leg)),
    ]
  }
  const [y, z, r] = kind.eye
  return mergeGeometries([
    body(section, kind.long),
    ...(kind.long ? salamander(section) : fins()),
    ...[1, -1].map((s) => eye(s, skin(y, z) - r * 0.528, y, z, r)),
  ])
}

export function createFish() {
  const shapes = {}
  const motion = {
    uPhase: { value: 0 }, uAmp: { value: 0 }, uBend: { value: 0 }, uPaddle: { value: 1 },
  }
  const look = { uKind: { value: 0 }, uOne: { value: null }, uTwo: { value: null }, uThree: { value: null }, uGill: { value: null }, uEye: { value: null }, uSnout: { value: 0 } }
  const material = gouache({
    defines: { FISH: '' },
    uniforms: { ...motion, ...look },
    vertexHead: 'varying vec3 vBack;',
    move: 'vBack = -modelMatrix[2].xyz;',
    head: /* glsl */ `
      varying vec3 vInfo, vBack; // vBack: toward its tail
      uniform vec3 uOne[3], uTwo[3], uThree[3], uGill, uEye;
      uniform float uSnout;
      uniform int uKind;
      const vec3 INK = vec3(0.012, 0.006, 0.035);
      ${SOFT}
      // Scales lie over each other like tiles, the one nearer the head on top. q: along the body and around it, in rows.
      // xy: where on its scale this point is, from the root to the edge and across, z: a number of its own, w: the shadow of the one above.
      vec4 tile(vec2 q, float rows) {
        float column = floor(q.x), shadow = 0.0;
        for (float i = 2.0; i > -0.5; i--) {
          float k = column - i, row = q.y * 0.5 + 0.5 * mod(k, 2.0);
          vec2 d = vec2((q.x - k) / 2.2, (fract(row) - 0.5) * 2.0);
          float past = dot(d, d) - 1.0;
          if (past < 0.0 || i < 0.5) return vec4(d, hash(vec3(k, mod(floor(row), rows * 0.5), 3.0)), shadow);
          shadow = max(shadow, 1.0 - past * 3.0);
        }
        return vec4(0.0);
      }
    `,
    paint: /* glsl */ `
      float part = floor(vInfo.x + 0.5);
      vec3 o = vObj, eye = normalize(cameraPosition - vWorld);
      bool fin = part == 1.0 || part == 3.0, strip = part == 1.0 && vInfo.y > 3.5, tail = part == 1.0 && vInfo.y > 1.5 && !strip;
      // 0 in the middle of the tail, 1 at both tips.
      float tip = abs(vInfo.y * 2.0 - 5.0);

      // The scales, how much of them shows here, and how far this point is from the edge of the gill cover.
      float rows = uKind == 0 ? 44.0 : uKind == 3 ? 52.0 : uKind == 5 ? 24.0 : 68.0;
      vec2 q = vInfo.yz * rows * vec2(1.18, 1.0);
      float px = max(fwidth(q.x), fwidth(q.y)), plate = length((o.zy - uGill.xy) * vec2(1.0, 0.9)) - uGill.z;
      bool skin = part == 0.0 && uKind != 6;
      vec4 scale = tile(q, rows);
      float scaly = skin ? (1.0 - smoothstep(0.3, 1.0, px)) * smoothstep(uGill.x - 0.12, uGill.x - 0.22, o.z) * smoothstep(0.0, 0.05, plate) : 0.0;
      vec3 back = normalize(vBack), across = cross(back, N), M = normalize(N + (back * (scale.x - 0.55) + across * scale.y * 0.6) * 0.55 * scaly);

      // Fins are flat, so light them by height as well as by direction, and by the waves that run through them.
      if (fin) light = mix(light, 0.62 + 0.3 * (vInfo.z - 0.5), 0.75) + vInfo.z * 0.1 * cos(o.z * 8.0 + uTime * 4.0) - 0.16 * smoothstep(0.25, 0.0, vInfo.z);
      // Dry-brush streaks along the body, and the web of light on its back. Sand throws light on the belly.
      light += (noise(vec3(o.x * 9.0, o.y * 26.0, o.z * 5.0)) - 0.5) * 0.13;
      if (!fin) {
        light = max(light - 0.03 + o.y * 0.16 + 0.16 * smoothstep(-0.45, -0.9, o.z), 0.31 - 0.12 * N.y) + web * 0.16;
        // On white only shadows show.
        float white = skin && uKind == 5 ? 1.0 : 0.0;
        light += scaly * (dot(M - N, uSun) * 0.7 - 0.2 * scale.w + (scale.z - 0.5) * 0.12) * (1.0 + 0.5 * white) - 0.2 * white;
      }
      if (skin) {
        // The gill cover catches the light along its edge and throws a shadow behind it. The brow swells around the eye.
        float flap = smoothstep(uGill.x - 0.08, uGill.x - 0.16, o.z), brow = length(o.zy - uEye.yx) / uEye.z;
        light += flap * (0.16 * smoothstep(-0.06, -0.008, plate) * step(plate, 0.0) - 0.34 * smoothstep(0.075, 0.0, plate) * step(0.0, plate));
        light += 0.14 * smoothstep(1.55, 1.2, brow) - 0.5 * smoothstep(1.16, 0.8, brow);
      }

      // How much of the first colour covers the second and how much of the third covers both, then strokes of the deep tone
      // of each, then ink.
      float isOne = 1.0, isThree = 0.0, stroke = 0.0, ink = 0.0;
      vec2 cell = o.zy * 17.0;
      cell.x += 0.5 * mod(floor(cell.y), 2.0);
      // The first colour breaks into dots over the second, one to a scale as on the real fish, where this crosses 0.
      float turn = 1.0;
      if (uKind == 0) turn = (o.z + 0.12 - o.y * 0.35) / 0.42;
      if (uKind == 2) turn = (o.z + 0.24) / 0.2;
      if (uKind == 3) turn = (length((o.zy - vec2(-0.08, -0.02)) / vec2(0.75, 0.42)) - 0.78) / 0.4;
      float size = 0.78 * smoothstep(-0.75, 0.75, turn) + (noise(o * 14.0) - 0.5) * 0.12;
      if (part == 0.0) isOne = 1.0 - smoothstep(size - 0.05 - 0.4 * px, size + 0.05 + 0.4 * px, length(vec2(scale.x * 1.87 - 1.05, scale.y)) * 0.62);
      else isOne = 1.0 - edge(size, length(fract(cell) - 0.5));
      if (abs(turn) > 0.8) isOne = step(0.0, turn);
      if (uKind == 0) {
        if (part == 3.0) isOne = step(o.y, -0.3) * (1.0 - edge(0.55, vInfo.z));
        // Dark spot on the front of the dorsal fin, the mark of the species.
        if (part == 1.0 && o.y > 0.0) ink = 1.0 - edge(0.062, length((o.zy - vec2(0.24, 0.44)) * vec2(1.0, 1.3)));
      } else if (uKind == 1) {
        // Blue tang: the black palette of a painter, with its hole, a brush stroke up to the eye, and a yellow wedge for a tail.
        vec2 brow = o.zy - vec2(0.15, 0.36), way = vec2(0.5, -0.19);
        float palette = 1.0 - edge(1.0, length((o.zy - vec2(min(o.z, -0.2), 0.25)) / vec2(0.47, 0.3)));
        palette = max(palette, 1.0 - edge(0.055, length(brow - way * clamp(dot(brow, way) / dot(way, way), 0.0, 1.0))));
        isOne = edge(0.0, abs(o.y - 0.02) + (o.z + 0.78) * 0.55);
        isThree = palette * edge(1.0, length((o.zy - vec2(-0.16, 0.2)) / vec2(0.3, 0.1))) * isOne;
        if (tail) { isOne = 0.0; isThree = edge(mix(0.45, 0.88, vInfo.z), tip); }
        else if (part == 1.0) isThree = edge(0.74, vInfo.z);
        else if (part == 3.0) { isOne = 1.0 - edge(0.45, vInfo.z); isThree = 0.0; }
      } else if (uKind == 2) {
        // Moorish idol: two black bands from fin to fin over white and yellow, and an orange saddle on the snout.
        float brow = 0.6 - 0.9 * pow(max(o.y - 0.12, 0.0), 2.0);
        isThree = max(edge(-0.03, o.z) * (1.0 - edge(brow, o.z)), 1.0 - edge(0.14, abs(o.z + 0.64 - 0.14 * o.y * o.y)));
        isThree = max(isThree, edge(0.87, o.z));
        float saddle = 1.0 - edge(0.095, length((o.zy - vec2(0.75, 0.085)) * vec2(1.2, 0.8)));
        isOne = min(isOne, 1.0 - saddle);
        light = mix(light, 0.3, saddle);
        if (tail) { isOne = 1.0; isThree = 1.0 - edge(0.82, vInfo.z); }
        else if (strip) { isOne = 1.0; isThree = 0.0; }
        else if (part == 3.0) { isOne = 1.0; isThree = step(o.y, -0.3); }
      } else if (uKind == 3) {
        // Flame angelfish: red that burns to yellow in the middle, black bars, and blue at the end of the long fins.
        light -= 0.2;
        float bar = abs(fract((o.z + 0.68) / 0.195) - 0.5) * 0.195 + (noise(o * 9.0) - 0.5) * 0.02;
        ink = (1.0 - edge(0.045 - 0.045 * pow(abs(o.y - 0.06) / 0.38, 3.0), bar)) * step(-0.68, o.z) * step(o.z, 0.1);
        ink = max(ink, 1.0 - edge(1.0, length((o.zy - vec2(0.21, 0.13)) / vec2(0.075, 0.15))));
        ink = max(ink, 1.0 - edge(1.0, length((o.zy - vec2(-0.8, 0.02)) / vec2(0.04, 0.1))));
        if (fin) ink = 0.0;
        if (tail) isOne = 1.0 - edge(0.25, vInfo.z);
        else if (part == 1.0) {
          isOne = 1.0;
          isThree = edge(0.72, vInfo.y) * edge(0.15, vInfo.z);
          ink = isThree * (1.0 - edge(0.36, abs(fract(vInfo.y * 22.0) - 0.5) * 2.0));
        } else if (part == 3.0) isOne = step(o.y, -0.3);
      } else if (uKind == 4) {
        // Lined surgeonfish: blue lines edged in black along a yellow flank, a lilac belly, and dark fins with a blue rim.
        float row = o.y + 0.12 * o.z * o.z + 0.7 * pow(max(o.z - 0.45, 0.0), 2.0);
        float line = abs(fract(row * 8.5) - 0.5), belly = 1.0 - edge(-0.14, row);
        isOne = edge(0.15, line) * (1.0 - belly);
        isThree = 0.5 * belly;
        ink = (edge(0.15, line) - edge(0.27, line)) * (1.0 - belly);
        light += 0.4 * belly;
        if (part == 1.0) {
          float rim = tail ? max(edge(0.9, tip), 1.0 - edge(0.07, abs(vInfo.z - 0.6))) : edge(0.84, vInfo.z);
          isOne = isThree = 0.0;
          light = mix(light, 0.9, rim);
          ink = 0.85 * (1.0 - rim);
        } else if (part == 3.0) { isOne = 1.0; isThree = ink = 0.0; }
      } else if (uKind == 6) {
        // Axolotl: pink skin that lets the light through at its edges, freckles, rosy cheeks, and gills like red feathers.
        float rim = 1.0 - max(0.0, dot(N, normalize(cameraPosition - vWorld)));
        if (part == 4.0) {
          float far = max(vInfo.y, 0.0), stalk = step(vInfo.y, -0.5);
          light = mix(0.4 + 0.42 * far + 0.22 * fract(vInfo.z * 57.0), light + 0.1 - 0.3 * vInfo.z, stalk);
          isOne = stalk * smoothstep(0.95, 0.15, vInfo.z);
        } else if (tail) {
          light = 0.55 + 0.4 * vInfo.z;
          isThree = 0.75 * smoothstep(0.2, 1.0, vInfo.z);
        } else if (part != 2.0) {
          light += 0.1 * rim - 0.06;
          float freckle = edge(0.74, noise(o * 34.0)) * step(0.04, o.y) * step(part, 0.5);
          isOne = 1.0 - 0.34 * freckle;
          // The root of each leg takes the tone of the flank it comes out of.
          if (part == 5.0) light -= 0.24 * smoothstep(0.4, 0.05, vInfo.z);
          else {
            // A pale belly, and the folds between the ribs.
            light += 0.2 * smoothstep(-0.02, -0.16, o.y);
            stroke = 0.2 * (1.0 - edge(0.09, abs(fract(o.z * 8.5 - o.y * 1.6) - 0.5))) * smoothstep(0.16, 0.05, o.z) * smoothstep(-0.62, -0.5, o.z) * smoothstep(0.13, 0.05, abs(o.y));
          }
          vec2 cheek = (o.zy - vec2(0.6, -0.01)) * vec2(1.0, 1.35);
          if (part == 0.0) isOne = min(isOne, 1.0 - 0.5 * (1.0 - smoothstep(0.03, 0.13, length(cheek))) * step(0.15, abs(o.x)));
        }
      } else if (part == 0.0) {
        // Koi: white all over, with the red sun of Japan on its head, far enough back for the lens behind it to see.
        if (o.y > 0.0) isOne = edge(0.165, length(o.xz - vec2(0.0, 0.53)));
        light = mix(0.6, light + 0.1, isOne);
      }
      if (fin && !strip) {
        // Each ray of a fin forks on its way out, but the first of the back are spines. The skin between them lets the light through.
        float ray = abs(fract(vInfo.y * (part == 3.0 ? 9.0 : 22.0)) - 0.5), fork = 0.24 * smoothstep(0.35, 1.0, vInfo.z);
        if (part == 1.0 && !tail && uKind != 6) fork *= smoothstep(0.3, 0.6, vInfo.y);
        ray = 1.0 - edge(0.07, abs(ray - fork));
        stroke = ray * (uKind == 6 ? 0.2 : 0.5) * (1.0 - 0.4 * vInfo.z);
        light += (1.0 - ray) * vInfo.z * (0.12 + 0.3 * max(0.0, -dot(N, uSun)) * uSunny);
      }
      col = mix(mix(soft3(uTwo, light), soft3(uOne, light), isOne), soft3(uThree, uKind < 3 ? light - 0.35 : light), isThree);
      col = mix(col, mix(mix(uTwo[0], uOne[0], isOne), uThree[0], isThree), stroke);
      if (part == 0.0) {
        // Stripe from snout through the eye, gill cover and mouth.
        if (uKind == 0) {
          float stripe = abs(o.y - 0.065 + (0.69 - o.z) * 0.32) - 0.017;
          float onFace = step(0.44, o.z) * smoothstep(0.045, 0.075, abs(o.x));
          col = mix(col, uOne[0] * 0.45, (1.0 - edge(0.0, stripe)) * onFace);
        }
        if (uKind == 6) {
          // A smile from cheek to cheek, and two nostrils.
          float back = 1.0 - o.z, smile = abs(o.y - uSnout + 0.03 - 0.5 * back * back) - 0.007 * smoothstep(0.65, 0.8, o.z);
          col = mix(col, uOne[0] * 0.5, (1.0 - edge(0.0, smile)) * step(0.65, o.z));
          col = mix(col, uOne[0] * 0.5, (1.0 - edge(0.013, length(vec2(abs(o.x) - 0.055, o.y - uSnout - 0.03)))) * step(0.9, o.z));
        } else {
          // Two lips, and the line between them that ends softly.
          float mouth = o.y - uSnout + 0.035 - (o.z - 0.9) * 0.35, on = smoothstep(0.84, 0.89, o.z);
          col *= 1.0 + on * (0.22 * smoothstep(0.02, 0.0, abs(abs(mouth) - 0.026)) - 0.3 * smoothstep(0.03, 0.0, abs(mouth + 0.065)));
          ink = max(ink, (1.0 - edge(0.0, abs(mouth) - 0.006)) * on);
        }
      } else if (part == 2.0) {
        // The axolotl looks a little ahead, so its eyes show from the front too.
        vec2 e = uKind == 6 ? vInfo.yz - vec2(0.3, 0.06) : vInfo.yz;
        float r = length(e);
        if (uKind == 6) {
          col = mix(uOne[2], uOne[1], edge(0.86, r));
          col = mix(INK, col, edge(0.78, r));
        } else {
          // An iris of amber with fine threads, a gold line around the pupil and a dark rim, all under glass that mirrors the water above.
          float thread = noise(vec3(atan(e.y, e.x) * 7.0, r * 5.0, 4.0)) - 0.5;
          vec3 iris = mix(vec3(0.42, 0.13, 0.03), vec3(1.0, 0.62, 0.16), smoothstep(-0.5, 0.6, e.y * 0.55 - (r - 0.6) * 1.6 + thread * 0.9));
          iris = mix(iris, vec3(1.0, 0.88, 0.52), smoothstep(0.05, 0.0, abs(r - 0.5)) * 0.9);
          col = mix(iris, INK, smoothstep(0.66, 0.8, r));
          col = mix(col, soft3(uOne, light), smoothstep(0.86, 0.94, r));
          col = mix(INK, col, edge(0.47, r));
          col += waterColor(vec3(0.0, 0.9, 0.0)) * 0.2 * smoothstep(0.15, 0.8, reflect(-eye, N).y) * step(r, 0.88);
        }
        col = mix(vec3(1.0), col, edge(0.16, length(e - vec2(0.24, 0.27))));
        col = mix(vec3(1.0), col, edge(0.07, length(e + vec2(0.2, 0.22))) * 0.6 + 0.4);
        ink = 0.0;
      }
      col = mix(col, INK, ink);
      if (skin) {
        // Wet: every scale is turned a little its own way, so they glint one after the other, and what turns away takes a cold sheen.
        vec3 S = normalize(M + (back * (scale.z - 0.5) + across * (fract(scale.z * 7.0) - 0.5)) * 0.4 * scaly), up = normalize(uSun + eye);
        float away = 1.0 - max(0.0, dot(N, eye)), lit = 0.35 + 0.65 * uSunny;
        col *= 1.0 + 0.1 * (scaly * 0.6 + away) * cos(vec3(0.0, 2.1, 4.2) + scale.z * 4.0 * scaly + o.z * 5.0 + away * 5.0);
        col += lit * (pow(max(0.0, dot(S, up)), 26.0) * 0.42 * mix(1.0, 0.6, float(uKind == 5)) + pow(max(0.0, dot(N, up)), 90.0) * 0.3);
        col += mix(uWater[2], vec3(0.8), 0.4) * pow(away, 3.0) * (0.24 + 0.24 * N.y) * lit;
      }
    `,
  })
  const mesh = new Mesh(new BufferGeometry(), material)
  mesh.rotation.order = 'YXZ'
  mesh.frustumCulled = false // the shader moves vertices outside the static bounds

  const fish = {
    mesh,
    kind: 'grama',
    wear(kind) {
      const { colors: [one, two, three = two], gill, eye, body, long = LENGTH } = KINDS[kind]
      fish.kind = kind
      // How far behind the middle its light trail starts, clear of the tail.
      fish.stern = long - 0.7
      mesh.geometry = shapes[kind] ??= shape(KINDS[kind])
      look.uKind.value = Object.keys(KINDS).indexOf(kind)
      look.uOne.value = tones(one).value
      look.uTwo.value = tones(two).value
      look.uThree.value = tones(three).value
      look.uGill.value = gill
      look.uEye.value = eye
      look.uSnout.value = body[0][2]
    },
    // Every fish in profile, painted on the canvas of the sea by the shader that is already there. The next frame covers them.
    portraits(renderer, veil) {
      const canvas = renderer.domElement, k = renderer.getPixelRatio(), width = Math.min(360, canvas.width), height = Math.round(width / 1.5)
      const lens = new PerspectiveCamera(18.5, width / height, 0.1, 20), worn = fish.kind, clear = renderer.getClearColor(new Color())
      mesh.visible = true // right after the dive it may still be waiting for its turn, see main.js
      mesh.position.copy(START)
      mesh.rotation.set(0, 2.75, 0)
      lens.position.set(START.x + 6.4, START.y + 0.5, START.z + 0.2)
      lens.lookAt(START.x, START.y, START.z + 0.2)
      veil(lens, width, height)
      renderer.setClearColor(shared.uWater.value[1])
      renderer.setViewport(0, 0, width / k, height / k)
      const all = Object.keys(KINDS).map((kind) => {
        fish.wear(kind)
        mesh.position.z = START.z - (KINDS[kind].long ? 0.12 : 0) // the long one keeps to the middle
        renderer.render(mesh, lens)
        const picture = Object.assign(document.createElement('canvas'), { width, height })
        picture.getContext('2d').drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height)
        return [kind, picture]
      })
      fish.wear(worn)
      renderer.setViewport(0, 0, canvas.width / k, canvas.height / k)
      renderer.setClearColor(clear)
      return all
    },
    update(swim) {
      mesh.position.copy(swim.pos)
      mesh.rotation.set(-swim.pitch, swim.yaw, swim.roll)
      motion.uPhase.value = swim.phase
      motion.uAmp.value = 0.05 + 0.17 * swim.effort
      motion.uBend.value = swim.yawVel * 0.055
      // Paddles work when slow and fold back when fast.
      motion.uPaddle.value = lerp(1, 0.2, Math.min(1, swim.vel.length() / 7))
    },
  }
  fish.wear('grama')
  return fish
}
