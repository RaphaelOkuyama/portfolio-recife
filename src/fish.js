import { BufferGeometry, CubicInterpolant, Float32BufferAttribute, MathUtils, Mesh, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, tones } from './gouache.js'

const { lerp, smoothstep, clamp } = MathUtils
const SNOUT = 1
const LENGTH = 1.95
const PART = { body: 0, fin: 1, eye: 2, paddle: 3 }

// Snout to tail base: position, then half height, half width, centre height.
const profile = new CubicInterpolant(
  [0, 0.03, 0.1, 0.22, 0.38, 0.55, 0.72, 0.87, 1],
  [
    0, 0, -0.05,
    0.1, 0.07, -0.045,
    0.205, 0.135, -0.025,
    0.315, 0.19, 0,
    0.375, 0.205, 0,
    0.35, 0.18, 0,
    0.265, 0.125, 0.01,
    0.17, 0.065, 0.02,
    0.15, 0.03, 0.02,
  ],
  3, new Float32Array(3),
)
const section = (z) => {
  const [h, w, y] = profile.evaluate(clamp((SNOUT - z) / LENGTH, 0, 1))
  return { h, w, y }
}

// A grid surface from fn(u, v) -> [x, y, z].
function surface(part, nu, nv, fn) {
  const pos = [], info = [], index = []
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      pos.push(...fn(i / nu, j / nv))
      info.push(part, i / nu, j / nv)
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

function body() {
  const g = surface(PART.body, 64, 36, (u, v) => {
    const z = SNOUT - LENGTH * u ** 1.5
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
  return g
}

const scallop = (u, n) => 1 - 0.09 * Math.abs(Math.cos(u * n * Math.PI))

// Dorsal and anal fins: grow and sweep back toward the tail.
const ridgeFin = (up, from, to, low, high, spines) =>
  surface(PART.fin, 48, 6, (u, v) => {
    const z = lerp(from, to, u)
    const { h, y } = section(z)
    const tall = lerp(low, high, u ** 1.4) * smoothstep(u, -0.05, 0.16) * (1 - 0.55 * smoothstep(u, 0.86, 1)) * scallop(u, spines)
    return [0, y + up * (h - 0.025 + v * tall), z - v * (0.08 + 0.34 * u * u)]
  })

const tailFin = () =>
  surface(PART.fin, 40, 10, (u, v) => {
    const k = u * 2 - 1
    const angle = k * 0.62
    const length = (0.5 + 0.2 * Math.abs(k) ** 2.2) * (1 - 0.12 * smoothstep(Math.abs(k), 0.93, 1)) * scallop(u, 9)
    return [0, 0.02 + k * 0.14 + Math.sin(angle) * length * v, -0.92 - Math.cos(angle) * length * v]
  })

const pectoral = (s) =>
  surface(PART.paddle, 18, 6, (u, v) => {
    const k = u * 2 - 1
    const reach = 0.42 * v * (1 - 0.3 * k * k) * scallop(u, 6)
    const back = Math.cos(k * 0.75) * reach
    return [s * (0.185 + back * 0.55), -0.08 + k * 0.05 + Math.sin(k * 0.75) * reach - back * 0.12, 0.4 - back * 0.85]
  })

const pelvic = (s) =>
  surface(PART.paddle, 8, 8, (u, v) => {
    const width = 0.13 * (1 - v) ** 0.8
    return [s * (0.06 + v * 0.13), -0.32 - v * 0.22 - u * width * 0.3, 0.34 - u * width - v * 0.52]
  })

function eye(s) {
  const g = new SphereGeometry(0.088, 20, 14).scale(0.75, 1, 1)
  const p = g.attributes.position
  const info = []
  for (let i = 0; i < p.count; i++) info.push(PART.eye, p.getZ(i) / 0.088, p.getY(i) / 0.088)
  g.setAttribute('aInfo', new Float32BufferAttribute(info, 3))
  g.deleteAttribute('uv')
  return g.translate(s * 0.115, 0.065, 0.69)
}

export function createFish() {
  const geometry = mergeGeometries([
    body(),
    ridgeFin(1, 0.42, -0.78, 0.13, 0.27, 12),
    ridgeFin(-1, -0.08, -0.78, 0.1, 0.24, 8),
    tailFin(),
    pectoral(1), pectoral(-1),
    pelvic(1), pelvic(-1),
    eye(1), eye(-1),
  ])
  const motion = {
    uPhase: { value: 0 }, uAmp: { value: 0 }, uBend: { value: 0 }, uPaddle: { value: 1 },
  }
  const material = gouache({
    defines: { FISH: '' },
    uniforms: { ...motion, uPurple: tones('purple'), uYellow: tones('yellow') },
    head: /* glsl */ `
      varying vec3 vInfo;
      uniform vec3 uPurple[3], uYellow[3];
      const vec3 INK = vec3(0.012, 0.006, 0.035);
    `,
    paint: /* glsl */ `
      float part = floor(vInfo.x + 0.5);
      vec3 o = vObj;
      bool fin = part == 1.0 || part == 3.0;

      // Fins are flat, so light them by height as well as by direction.
      if (fin) light = mix(light, 0.62 + 0.3 * (vInfo.z - 0.5), 0.75);
      // Dry-brush streaks along the body break the edge between tones.
      light += (noise(vec3(o.x * 9.0, o.y * 26.0, o.z * 5.0)) - 0.5) * 0.13 + (fin ? 0.0 : 0.13 + o.y * 0.12 + 0.3 * smoothstep(-0.45, -0.9, o.z));

      vec3 purple = threeTones(uPurple, light);
      vec3 yellow = threeTones(uYellow, light);

      // Purple breaks into dots over the yellow, like the scales of the real fish.
      float back = (o.z + 0.12 - o.y * 0.35) / 0.42;
      vec2 cell = o.zy * 17.0;
      cell.x += 0.5 * mod(floor(cell.y), 2.0);
      float dot_ = length(fract(cell) - 0.5);
      float size = 0.78 * smoothstep(-0.75, 0.75, back) + (noise(o * 14.0) - 0.5) * 0.12;
      float isPurple = back > 0.8 ? 1.0 : 1.0 - edge(size, dot_);
      if (back < -0.8) isPurple = 0.0;
      if (part == 3.0) isPurple = step(o.y, -0.3) * (1.0 - edge(0.55, vInfo.z));
      col = mix(yellow, purple, isPurple);

      if (fin) {
        float rays = part == 3.0 ? 7.0 : 22.0;
        float ray = abs(fract(vInfo.y * rays) - 0.5) * 2.0;
        vec3 deep = mix(uYellow[0], uPurple[0], isPurple);
        col = mix(col, deep, (1.0 - edge(0.22, ray)) * 0.55);
        // Dark spot on the front of the dorsal fin, the mark of the species.
        if (part == 1.0 && o.y > 0.0) {
          float spot = length((o.zy - vec2(0.24, 0.44)) * vec2(1.0, 1.3));
          col = mix(INK, col, edge(0.062, spot));
        }
      } else if (part == 0.0) {
        // Stripe from snout through the eye, gill cover and mouth.
        float stripe = abs(o.y - 0.065 + (0.69 - o.z) * 0.32) - 0.017;
        float onFace = step(0.44, o.z) * smoothstep(0.045, 0.075, abs(o.x));
        col = mix(col, uPurple[0] * 0.45, (1.0 - edge(0.0, stripe)) * onFace);
        float gill = abs(length((o.zy - vec2(0.68, -0.02)) * vec2(1.0, 0.9)) - 0.25) - 0.008;
        col = mix(col, uPurple[0], (1.0 - edge(0.0, gill)) * step(o.z, 0.55));
        float mouth = abs(o.y + 0.085 - (o.z - 0.9) * 0.35) - 0.007;
        col = mix(col, INK, (1.0 - edge(0.0, mouth)) * step(0.86, o.z));
      } else {
        vec2 e = vInfo.yz;
        float r = length(e);
        col = mix(vec3(1.0, 0.86, 0.5), uPurple[0], edge(0.86, r));
        col = mix(INK, col, edge(0.6, r));
        col = mix(vec3(1.0), col, edge(0.2, length(e - vec2(0.24, 0.3))));
      }
    `,
  })
  const mesh = new Mesh(geometry, material)
  mesh.rotation.order = 'YXZ'
  mesh.frustumCulled = false // the shader moves vertices outside the static bounds

  return {
    mesh,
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
}
