// The koi that turns into a dragon. The legend says that the carp that swims up the waterfall becomes one: here a column of water rises out of the
// sea, the koi climbs it round and round and leaps off its top. Lightning strikes it, gold covers it scale by scale, and out of the gold grows a
// dragon that winds round the column and breaks its shell. It goes on a flight of its own, or wherever the visitor looks. Back in the sea all of
// it runs the other way, until a koi swims out of the gold. While the lens is over the sea nothing under it is drawn, and that pays for all there
// is to see up there.
import { CatmullRomCurve3, DoubleSide, Float32BufferAttribute, BufferGeometry, Group, MathUtils, Mesh, PlaneGeometry, Points, Quaternion, ShaderMaterial, Vector4 } from 'three'
import { createAloft, own } from './aloft.js'
import { HINGE, STARE } from './anatomy.js'
import { KINDS, LENGTH, STEPS } from './fish.js'
import { ADDS, dealt, drops, FOAM, glows, puffs, sparks, strokes, track, WET } from './glints.js'
import { gather } from './daylight.js'
import { block, common, gouache, PART_IN, shared, SOFT, wired } from './gouache.js'
import { t as say } from './lang.js'
import { coarse, loadSculpt } from './sculpt.js'
import { grid, part, V } from './shapes.js'
import { angleDiff, ease, heading } from './swim.js'
import { EDGE, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils, { PI, sin, cos, abs, max, min } = Math
const glsl = (v) => v.toFixed(4)

// ——— Its shape. It lies straight along z, the head from 0 on and the tail at -LONG, and the graphics card bends it along the way it has flown:
// a point every STEP metres, from the head back.
const LONG = 29, STEP = 0.8, RIBS = 41, AROUND = 20
// A slender neck, a deep chest, a waist, haunches, and a long tail.
const girth = track([[0, 0.5], [1.6, 0.48], [4, 0.66], [6.6, 0.84], [9.5, 0.75], [12.5, 0.66], [16, 0.76], [19.5, 0.58], [24, 0.32], [LONG, 0.13]])
// How many scales there are from the head to here, each as long as it is wide.
const rows = (() => { const list = [0]; for (let i = 1; i <= 100; i++) list.push(list[i - 1] + (LONG / 100) / ((2 * PI * girth((i - 0.5) * LONG / 100)[0]) / AROUND)); return (d) => { const k = clamp(d / LONG, 0, 1) * 100, i = min(99, Math.floor(k)); return lerp(list[i], list[i + 1], k - i) } })()
// A flame of the crest: at u from its root to its tip. It rises, lies back in the wind, and its tip flicks up.
const flame = (tall, lean) => grid(8, 6, (u, v) => {
  const a = v * PI * 2, w = tall * 0.135 * (0.7 + 0.3 * smoothstep(u, 0, 0.25)) * (1 - u) ** 0.8 + 0.004, y = tall * (1.02 * u - 0.84 * u * u + 0.52 * u ** 4), back = tall * (0.42 * u + 1.2 * u * u)
  return V(lean * tall * u * (1.3 - u) + sin(a) * w * 0.3, y + cos(a) * w * 0.8, -back + cos(a) * w * 0.7)
})
// A fin like those the koi had, long and loose: thin skin between rays, and a point at the end of each. root: where a ray begins; way: where it
// streams; long: how far; bow: how it hangs; pleat: which way its folds stand.
const veil = (rays, root, way, long, bow, pleat) => part(8, grid(rays * 4, 8, (u, v) => {
  const l = long(u) * (1 - 0.46 * abs(sin(u * rays * PI)) ** 0.7 * v ** 1.6)
  return root(u).addScaledVector(way(u).normalize(), l * v).add(bow(u, v)).addScaledVector(pleat, 0.09 * cos(u * rays * 2 * PI) * v * (1.4 - v))
}, false, (u, v) => v))
// Every piece in one shape. What each corner carries besides: aGrow, aPart and aShade as the sculptor left them, and in aLie where along the body
// it hangs, which leg it is of, 1 to 4, 5 for the fins, or 0, and which scale it lies on.
function whole({ head, leg, tail }, box) {
  const pieces = [], thin = (g) => (box ? coarse(g, box) : g)
  const add = (g, tell, flip = false) => pieces.push([g, tell, flip])
  const cylinder = (x, y, z) => [-z / 0.17 - (y > -0.16 ? 2.6 : 0) * max(0, z - 0.9) ** 2, Math.atan2(x, y - 0.25) / (2 * PI) * AROUND]
  // The antlers do not bend with the neck.
  add(thin(head), (p, i, n, kind) => [kind === 2 ? 0 : min(p.z, 0), 0, ...cylinder(p.x, p.y, p.z)])
  // The legs, each in its place along the body: the fore ones reach ahead, the hind ones trail, a little smaller.
  const hip = thin(leg)
  for (const [i, z, size, reach] of [[0, -5.6, 1.16, -0.42], [1, -16, 1.04, 0.3]]) for (const s of [1, -1]) {
    const r = girth(-z)[0], c = cos(reach), q = sin(reach)
    add(hip, (p, _, n, kind, normal) => {
      const on = [(-p.y * 0.8 + abs(p.z) * 0.4) / 0.15, Math.atan2(p.z, p.x - 0.4) * 2.5]
      normal.set(normal.x, normal.y * c - normal.z * q, normal.z * c + normal.y * q)
      p.set(s * (p.x * size + r * 0.62), (p.y * c - p.z * q) * size - r * 0.42, (p.z * c + p.y * q) * size + z)
      return [z, 1 + i * 2 + (s > 0 ? 0 : 1), ...on]
    }, s < 0)
    const long = i ? 2 : 3.7, up = i ? 0.1 : 0.45
    add(veil(i ? 5 : 8, (u) => V(s * r * 0.86, r * lerp(up, -0.2, u), z - lerp(0.4, 1.35, u)), (u) => V(s * lerp(1.05, 0.2, u), lerp(up + 0.5, -0.5, u), -lerp(0.8, 1.3, u)), (u) => long * smoothstep(u, -0.3, 0.16) * lerp(1.05, 0.4, u ** 0.8),
      (u, v) => V(s * (0.4 * sin(v * PI) - 0.5 * v * v), (0.45 * sin(v * PI) - 0.95 * v * v) * (1 - u * 0.7), 0), V(-0.35 * s, 1, 0.2)), (p) => [p.z, 5, 0, 0])
  }
  // The end of the tail: the two halves of its fin, forked, and flames between them.
  add(tail, (p) => { p.z -= LONG - 0.5; return [p.z, 0, 0, 0] })
  for (const s of [1, -1]) add(veil(8, (u) => V(0, s * lerp(0.16, 0.02, u), lerp(-LONG + 1.5, -LONG + 0.1, u)), (u) => V(0.05 * s, s * lerp(0.95, 0.1, u ** 0.8), -1), (u) => (s > 0 ? 4.6 : 3.9) * smoothstep(u, -0.34, 0.2) * lerp(1.05, 0.34, u ** 0.9), (u, v) => V(0.3 * sin(v * 4 + u * 3) * v, s * (0.75 * sin(v * PI) - 0.6 * v * v) * (1 - u), 0), V(1, 0, 0)), (p) => [p.z, 0, 0, 0])
  const body = grid(box ? 84 : 128, box ? 20 : 30, (u, v) => {
    const z = lerp(0.1, -LONG, u), a = (v - 0.5) * 2 * PI, r = girth(-z)[0], c = cos(a)
    return V(sin(a) * r * 0.92, c * r * (c > 0 ? 1.08 : 0.92) + 0.07 * r * max(0, c) ** 12, z)
  }, false, () => 0)
  add(body, (p, i, n) => { const v = (i % n) / (n - 1); return [min(p.z, 0), 0, rows(-p.z), (v - 0.5) * AROUND, abs(v - 0.5) > 0.345 ? 1 : 0] })
  body.across = (box ? 20 : 30) + 1
  // The crest: flames that lean to one side and to the other, tall where the mane ends and over the shoulders.
  for (let z = -0.7, i = 0; z > -LONG + 1; i++) {
    const r = girth(-z)[0], tall = (0.36 + 0.92 * r) * [1.05, 0.72, 1.18, 0.84, 0.96, 0.66][i % 6] * lerp(1.3, 1, smoothstep(-z, 1, 6)), root = z
    add(flame(tall, i % 2 ? 0.11 : -0.11), (p) => { p.y += r * 1.02; p.z += root; return [root, 0, 0, 0, 3] })
    z -= 0.16 + 0.17 * r
  }
  const count = pieces.reduce((all, [g]) => all + g.attributes.position.count, 0), pos = new Float32Array(count * 3), normal = new Float32Array(count * 3), lie = new Float32Array(count * 4), grow = new Float32Array(count), kind = new Float32Array(count), shade = new Float32Array(count).fill(1), index = [], p = V(), way = V()
  let at = 0
  for (const [g, tell, flip] of pieces) {
    const { position, normal: n, aGrow, aPart, aShade, aMore } = g.attributes, across = g.across
    for (let i = 0; i < position.count; i++) {
      const k = at + i, mine = aPart?.getX(i) ?? 0, [seat, limb, u, v, own = mine] = tell(p.fromBufferAttribute(position, i), i, across, mine, way.fromBufferAttribute(n, i))
      p.toArray(pos, k * 3)
      normal.set([way.x * (flip ? -1 : 1), way.y, way.z], k * 3)
      lie.set([seat, limb, u, v], k * 4)
      grow[k] = aGrow.getX(i)
      kind[k] = own
      // The rays of the fins are what the sculptor kept in aMore; those made here count four columns to a ray.
      if (own === 8) shade[k] = 0.4 + 0.6 * (aMore ? aMore.getX(i) : [1, 0.4, 0, 0.4][Math.floor(i / 9) % 4])
      else if (aShade) shade[k] = aShade.getX(i)
    }
    for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => at + g.index.getX(i + j)); index.push(a, ...(flip ? [c, b] : [b, c])) }
    at += position.count
  }
  const out = new BufferGeometry().setIndex(index)
  for (const [name, array, size] of [['position', pos, 3], ['normal', normal, 3], ['aLie', lie, 4], ['aGrow', grow, 1], ['aPart', kind, 1], ['aShade', shade, 1]]) out.setAttribute(name, new Float32BufferAttribute(array, size))
  return out
}

// What it was: the koi, three and a half times as large, in slices that are thinnest at the snout: half its height, half its width, and where its middle is. The skin
// of the dragon lies on it until it grows. FOLD: how much shorter the koi is behind its shoulders.
const GREW = 3.4, NOSE = 3.24, FOLD = 0.107, SLICES = 12
const KOI = (() => { const { body } = KINDS.koi, at = track(body.map((row, i) => [STEPS[i], ...row])); return Array.from({ length: SLICES + 1 }, (_, i) => at((i / SLICES) ** 2).map((v, k) => v * GREW * [1.06, 1.24, 1][k])) })()

// White like the koi, with its red patches, and every scale set in gold.
const COLORS = {
  uPearl: own('#5F8A9C', '#CFE0DC', '#FFFFFF'), uGold: own('#6E3309', '#D8921C', '#FFE58C'), uRed: own('#7E1020', '#D02A1C', '#FF7E55'), uPale: own('#B98A5A', '#F6E3B8', '#FFFDF0'), uBone: own('#55290C', '#C9943A', '#FFEFBE'),
  uMane: own('#6E0A1E', '#E2321F', '#FFB23A'), uLip: own('#5E2408', '#C27A1C', '#FFDC84'), uMaw: own('#3A0614', '#A21A36', '#F0687A'),
}
const HEAD = /* glsl */ `uniform vec3 uPearl[3], uGold[3], uRed[3], uPale[3], uBone[3], uMane[3], uLip[3], uMaw[3]; uniform float uShed, uCover, uHot, uAwake; uniform vec2 uLook;
  varying float vShade, vBack, vLimb, vAxis; varying vec2 vScale; varying vec3 vFlesh; ${PART_IN} ${SOFT}
  // The scale that covers a spot: how near its free edge, from 0 to 1, and a die of its own. Each lies over the next one toward the tail.
  vec2 scaled(vec2 q) {
    float row = floor(q.x * 2.0);
    for (float k = -1.0; k < 2.0; k++) {
      float r = row + k, y = q.y + 0.5 * mod(r, 2.0), e = length(vec2(q.x - r * 0.5, (fract(y) - 0.5) * 1.12)) / 0.64;
      if (e < 1.0) return vec2(e, hash(vec3(r, floor(y), 3.0)));
    }
    return vec2(1.0, 0.0);
  }
  // A stroke of a brush that is pressed down and lifted again: how much of it lies on a spot at t along it, 0 to 1, and off to its side.
  float brush(float t, float off, float wide) { return t < 0.0 || t > 1.0 ? 0.0 : edge(0.0, wide * pow(sin(3.14159 * pow(t, 0.7)), 0.7) - abs(off)); }`
const PAINT = /* glsl */ `
  vec3 eye = normalize(cameraPosition - vWorld);
  float k = vPart, away = 1.0 - max(0.0, dot(N, eye)), toSun = max(0.0, dot(-eye, SUN_AT)), rough = noise(vObj * 2.6) * 0.6 + noise(vObj * 8.0) * 0.4 - 0.5, fine = 0.0; vec2 s = vec2(0.0, 0.5);
  // Under an open sky the shaded side is never dark.
  light = clamp((0.24 + 0.70 * light) * mix(0.34, 1.0, vShade) + 0.12 * dot(N, SUN_AT) * uSunny + rough * 0.10, 0.0, 1.0);
  float gleam = pow(max(0.0, dot(N, normalize(SUN_AT + vec3(0.0, 0.5, 0.0) + eye))), 26.0) * (0.25 + 0.75 * uSunny);
  if (k < 0.5) {
    fine = smoothstep(0.40, 0.14, max(fwidth(vScale.y), 0.6 * fwidth(vScale.x))) * smoothstep(2.6, 2.3, (vObj.z + 0.35 * step(vObj.y, -0.1)) * step(vLimb, 0.5)); s = scaled(vScale);
    // Shell with the red patches of the koi, which keep to the back, and a red sun on the brow.
    float back = vLimb > 0.5 ? 0.0 : cos(vScale.y * ${glsl(2 * PI / AROUND)}), patches = noise(vec3(vObj.x * 0.5, vObj.y * 0.4, vObj.z * 0.33) + 4.0) + 0.16 * back - 0.8 * smoothstep(1.8, 0.4, vBack) * step(vLimb, 0.5) + 0.05 * (s.y - 0.5) * fine;
    float l = light * 1.2 - 0.30 + ((s.y - 0.5) * 0.12 + 0.30 * (smoothstep(0.25, 0.80, s.x) - 0.5)) * fine;
    col = mix(soft3(uPearl, l), soft3(uRed, l + 0.04), edge(0.70, patches));
    // Mother of pearl: its colours turn with the way it is looked at.
    col *= 1.0 + 0.09 * cos(vec3(0.0, 2.1, 4.2) + s.y * 4.0 * fine + away * 6.0 + vBack * 0.5);
    col = mix(col, soft3(uGold, light * 0.9 + gleam), 0.95 * fine * edge(0.79, s.x) + 0.16 * (1.0 - fine) * step(vObj.z, 0.2));
    col += vec3(1.0, 0.93, 0.76) * gleam * (0.25 + 0.8 * step(0.62, s.y) * fine * smoothstep(0.4, 0.7, s.x));
    glow += vec3(1.0, 0.62, 0.20) * NIGHT * (0.02 + 0.42 * fine * edge(0.80, s.x) * (0.3 + 0.7 * s.y));
    if (vObj.z > 0.0 && vLimb < 0.5) {
      // It wears the red patch of the koi like a mask, down to under the eyes, with strokes that run out of it like flames. The lids are lined with
      // black, and the black with gold.
      vec3 o = vec3(abs(vObj.x), vObj.yz), e = o - vec3(${STARE.slice(0, 3).map(glsl)}); float ball = length(e), wet = rough * 0.04, t1 = (1.0 - o.z) / 0.95, t2 = (1.25 - o.z) / 1.05;
      float mask = max(edge(0.0, o.y - 0.36 - 0.18 * smoothstep(1.8, 2.6, o.z) - 0.55 * smoothstep(0.45, 0.0, o.z) + wet + (0.10 * (s.y - 0.5) + 0.07 * (s.x - 0.5)) * fine), max(brush(t1, o.y - 0.42 - 0.16 * t1 * t1 + wet, 0.10), brush(t2, o.y - 0.26 + 0.30 * t2 * t2 + wet, 0.07)));
      col = mix(col, mix(soft3(uRed, l + 0.04), soft3(uGold, light * 0.9 + gleam), 0.95 * fine * edge(0.79, s.x)), mask);
      float a = atan(dot(e, vec3(0.6766, 0.0, -0.7363)), dot(e, vec3(0.7363, 0.0, 0.6766))), up = asin(e.y / ball) - 0.2 * a, gap = pow(max(0.0, cos(a * ${glsl(PI / 2 / 1.2)})), 0.75), past = max(0.0, a - 1.05);
      // How far it is from the edge of the nearer lid, as an angle; behind the outer corner the line goes on alone.
      float line = min(up > 0.0 ? abs(up - gap * (0.44 + 0.2 * sin(a))) - 0.09 - 0.05 * a : abs(up + gap * 0.6) - 0.06, abs(up - 0.5 * past * past) + 0.11 * past - 0.12 + 9.0 * step(a, 1.0)), close = step(ball, 0.44) * step(-1.5, a);
      col = mix(col, soft3(uGold, light + 0.15 + gleam), edge(-0.075, -line) * close);
      col = mix(col, vec3(0.055, 0.012, 0.03) + gleam * 0.2, edge(0.0, -line) * close);
    }
    if (vFlesh.x > 0.02) {
      // Plates across the belly, edged in gold.
      float plate = fract(vBack * 1.9), l = light + 0.20 * (plate - 0.5), near = smoothstep(0.3, 0.1, fwidth(vBack * 1.9));
      col = mix(col, mix(soft3(uPale, l + 0.12), soft3(uGold, light), 0.85 * edge(0.86, plate) * near), edge(0.5, vFlesh.x));
    }
    if (vFlesh.z > 0.02) col = mix(col, soft3(uLip, light + rough * 0.4 + 0.10 * edge(0.55, noise(vObj * 11.0))) + vec3(1.0, 0.9, 0.75) * gleam * 0.5, edge(0.5, vFlesh.z + rough * 0.3));
    if (vFlesh.y > 0.02) { float maw = edge(0.5, vFlesh.y); col = mix(col, soft3(uMaw, light * 0.9 + gleam * 0.5) + vec3(1.0, 0.9, 0.85) * gleam * 0.35, maw); glow *= 1.0 - maw; }
  } else if (k < 2.5) {
    // Horn: dark at the root, ringed, and polished toward the tips.
    float ring = noise(vec3(vObj.xy * 3.0, vObj.z * 9.0));
    col = soft3(uBone, light + (ring - 0.5) * 0.3 + 0.34 * (vGrow - 0.45)) + vec3(1.0, 0.9, 0.7) * gleam * 0.6;
  } else if (k < 3.5 || (k > 9.5 && k < 10.5)) {
    // Hair like fire: dark at the root, then red, orange, and yellow at the tips, in strands.
    float strand = noise(vec3(vObj.x * 13.0, vObj.y * 13.0, vObj.z * 2.0)) - 0.5, t = vGrow + strand * 0.26, l = light + strand * 0.34;
    col = mix(uMane[0], uMane[1], smoothstep(0.12, 0.60, l * 0.75 + 0.40 * t));
    col = mix(col, vec3(0.94, 0.42, 0.10), 0.85 * edge(0.62, t * 0.8 + 0.30 * l));
    col = mix(col, uMane[2], 0.9 * edge(0.86, t * 0.84 + 0.26 * l));
    col += uMane[2] * toSun * uSunny * 0.4 * smoothstep(0.3, 1.0, t);
    glow += uMane[1] * NIGHT * 0.16 * t;
  } else if (k < 4.5) {
    // Golden eyes with a slit, under the brow.
    vec3 q = normalize(vec3(abs(vObj.x), vObj.yz) - vec3(${STARE.slice(0, 3).map(glsl)})), g = normalize(vec3(0.74 + uLook.x * sign(vObj.x), -0.02 + uLook.y, 0.68)), r = normalize(cross(vec3(0.0, 1.0, 0.0), g)), u = cross(g, r);
    float a = dot(q, r), b = dot(q, u), off = dot(q, g) > 0.0 ? length(vec2(a, b)) : 1.0, rays = noise(vec3(atan(b, a) * 7.0, off * 2.0, 2.0)) - 0.5;
    vec3 iris = mix(vec3(1.0, 0.84, 0.20), vec3(0.96, 0.42, 0.03), smoothstep(0.12, 0.56, off + 0.24 * rays)) * mix(1.0, 0.5, smoothstep(0.0, 0.5, b));
    iris = mix(iris, vec3(0.34, 0.05, 0.02), smoothstep(0.50, 0.70, off));
    col = mix(vec3(0.17, 0.035, 0.045) * (0.6 + 0.6 * light), iris, edge(-0.74, -off));
    col = mix(col, vec3(0.03, 0.0, 0.01), edge(-0.105, -(abs(a) + 0.16 * b * b)) * edge(-0.58, -off));
    col += vec3(1.0) * edge(-0.12, -length(vec2(a + 0.20, b - 0.20))) + vec3(1.0, 0.8, 0.5) * 0.5 * edge(-0.05, -length(vec2(a - 0.22, b + 0.24)));
    glow += iris * edge(-0.60, -off) * edge(0.105, abs(a) + 0.16 * b * b) * (0.14 * uAwake + 0.5 * NIGHT);
  } else if (k < 6.5) col = soft3(uPale, light + 0.34) + gleam * 0.4;
  else if (k < 8.5) {
    // Thin skin between rays, where the light comes through: red at the root, gold along the edge.
    float ray = smoothstep(0.35, 0.95, vShade), t = vGrow;
    col = mix(uRed[0], mix(uMane[1], uMane[2], smoothstep(0.30, 1.05, t)), 0.35 + 0.45 * light + 0.20 * ray);
    col = mix(col, mix(uMane[2], uGold[2], 0.6), 0.75 * max(edge(0.90, t + 0.05 * ray), 0.55 * ray * smoothstep(0.1, 0.6, t))) + uMane[2] * toSun * uSunny * 0.5 * (1.0 - 0.5 * ray);
    glow += uMane[1] * NIGHT * 0.12 * t;
  } else col = mix(soft3(uMane, light * 0.7 + 0.1), soft3(uGold, light + 0.2), smoothstep(0.1, 0.55, vGrow));
  // The low sun draws its outline.
  col += vec3(1.0, 0.74, 0.40) * uSunny * edge(0.60, away + rough * 0.24) * (0.10 + 0.55 * toSun * toSun);
  glow += vec3(1.0, 0.62, 0.22) * NIGHT * 0.20 * away * away;
  if (uShed < 50.0) {
    // While it changes it is of gold, scale by scale, behind uShed, where the gold has not broken off yet.
    float torn = 0.9 * (s.y - 0.5) * fine + 0.5 * rough;
    float gilt = edge(0.0, vBack - uShed + torn), front = exp(-pow((vBack - uShed + torn) * 1.5, 2.0)), rim = exp(-abs(vAxis - uCover - torn * 0.5) * 3.0);
    vec3 R = reflect(-eye, normalize(N + (0.55 * vec3(s.y - 0.5, fract(s.y * 7.0) - 0.5, fract(s.y * 13.0) - 0.5) + vec3(0.0, 0.5 * (s.x - 0.5), 0.0)) * fine));
    float m = 0.48 + 0.46 * R.y + 0.26 * rough + 0.26 * dot(R, SUN_AT) - 0.34 * fine * edge(0.82, s.x) - 0.35 * (1.0 - vShade) + (k > 7.5 && k < 8.5 ? 0.24 : 0.0);
    vec3 metal = mix(mix(uGold[0], uGold[1], smoothstep(0.16, 0.50, m)), uGold[2], smoothstep(0.62, 0.86, m)) + vec3(1.0, 0.95, 0.8) * smoothstep(0.88, 1.05, m) * 0.6;
    col = mix(col, metal * (1.0 + 0.2 * uHot), gilt);
    glow = mix(glow, vec3(1.0, 0.56, 0.16) * (0.04 + 0.26 * away * away + 0.16 * uHot), gilt) + vec3(1.0, 0.76, 0.36) * (1.3 * front + 1.6 * rim);
  }`
const MOVE = /* glsl */ `
  // What the flesh is made of blends from corner to corner; all else is a piece of its own.
  vFlesh = vec3(aPart == 1.0, aPart == 5.0, aPart == 7.0); vRaw = dot(vFlesh, vec3(1.0)) > 0.0 ? 0.0 : aPart; vShade = aShade; vScale = aLie.zw; vLimb = aLie.y;
  float hang = aLie.x, limb = aLie.y, soft = aGrow * aGrow; vBack = limb > 0.0 ? -hang : -p.z;
  vAxis = p.z > 0.0 ? p.z : p.z > ${glsl(-LONG)} ? p.z * ${glsl(FOLD)} : p.z + ${glsl(LONG * (1 - FOLD))};
  bool hair = aPart == 3.0 || aPart == 10.0, free = aPart == 2.0 || aPart == 3.0 || aPart == 8.0 || aPart == 9.0, fin = aPart == 8.0;
  if (limb == 0.0 && !free && p.z > 0.0) {
    // The lower jaw, with all that stands and hangs on it.
    float a = uOpen * (aPart == 10.0 ? 1.0 : aGrow), c = cos(a), s = sin(a); vec2 q = p.yz - vec2(${HINGE.map(glsl)});
    p.yz = vec2(q.x * c - q.y * s, q.y * c + q.x * s) + vec2(${HINGE.map(glsl)});
    n.yz = vec2(n.y * c - n.z * s, n.z * c + n.y * s);
  }
  if (hair) {
    // Waves run through it from the root to the tip.
    float w = uTime * 6.0 + p.z * 1.7;
    p += vec3(sin(w + p.y * 1.3), 0.8 * cos(w * 0.9 + p.x * 1.9), 0.0) * soft * (limb > 0.0 ? 0.10 : 0.17);
    p.y -= soft * 0.12 * uRush; p.z -= soft * 0.22 * uRush;
  } else if (aPart == 9.0) p += vec3(sin(uTime * 3.1 - aGrow * 7.0), cos(uTime * 2.4 - aGrow * 6.0 + sign(p.x)), 0.0) * vec3(0.50, 0.62, 0.0) * aGrow;
  else if (fin) {
    float w = uTime * 5.0 + p.z * 1.5 + p.y * 0.8;
    p += (limb > 0.0 ? vec3(0.10 * sign(p.x) * sin(w), 0.30 * sin(w - 0.6), 0.0) : p.z < -9.0 ? vec3(0.42 * sin(w), 0.0, 0.0) : vec3(sign(p.x) * 0.10 * sin(uTime * 7.0 + p.y * 5.0), 0.0, 0.0)) * soft;
  }
  if (limb > 0.0 && limb < 4.5) {
    // Legs that row through the air, one after the other, and lie back when it is fast.
    float a = 0.24 * sin(uStride + limb * 1.9) + 0.40 * uRush - 0.1, c = cos(a), s = sin(a), y = p.y + 0.3; float z = p.z - hang;
    p.y = y * c - z * s - 0.3; p.z = hang + y * s + z * c; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
  }
  if (uGrow < 50.0) {
    // From the head back it grows out of the koi: the skin leaves it first, then what is under the skin springs out. Ahead of uCover the shell lies
    // inside the koi, unseen; to leave points out of the picture instead would cost half of what the dragon costs, all the time.
    float bare = smoothstep(uCover - 0.3, uCover + 0.3, vAxis);
    if (limb > 0.0) { float g = grown(-hang + 1.0, limb > 4.5 ? 6.0 : 4.0); vec3 hip = vec3(0.0, -0.2, hang); p = hip + (p - hip) * g; }
    else if (aPart == 2.0) { vec3 root = vec3(sign(p.x) * 0.24, 0.6, 0.6); p = root + (p - root) * grown(3.0, 7.0); }
    else if (aPart == 9.0) { vec3 root = vec3(sign(p.x) * 0.2, 0.3, 2.4); p = root + (p - root) * grown(2.0, 9.0); }
    else if (aPart == 10.0) { vec3 root = vec3(0.0, -0.2, 2.2); p = root + (p - root) * grown(2.0, 6.0); }
    else if (hair || (fin && hang > -9.0)) { float g = grown(vBack + 1.5, 5.0); p.xy *= g; p.z = mix(min(hang, 0.0), p.z, hang < 0.0 && vBack < 4.0 ? 1.0 : g); }
    else if (aPart == 4.0 || aPart == 6.0) p.xy *= mix(0.5, 1.0, smoothstep(vBack - 0.5, vBack + 7.0, uGrow));
    else if (fin) { float g = mix(0.62, 1.0, smoothstep(${glsl(LONG - 4)}, ${glsl(LONG + 6)}, uGrow)) * (1.0 - bare); p.xy *= g; hang = p.z = ${glsl(1.4 - LONG)} + (p.z - ${glsl(1.4 - LONG)}) * g; }
    else if (hang > ${glsl(-LONG)}) {
      float m = smoothstep(vBack - 0.5, vBack + 7.0, uGrow), at = sqrt(clamp((${glsl(NOSE)} - vAxis) / ${glsl(LENGTH * GREW)}, 0.0, 0.9999)) * ${glsl(SLICES)}; int i = int(at);
      vec3 A = KOI[i], B = KOI[i + 1], on = mix(A, B, at - float(i));
      vec2 way = normalize(p.xy - vec2(1e-4, 0.25 * smoothstep(0.0, 1.0, p.z)));
      p.xy = mix(way * on.yx * (1.0 - 0.35 * bare) + vec2(0.0, on.z), p.xy, m);
      n = normalize(mix(normalize(vec3(way / max(on.yx, vec2(0.05)) * 0.8, dot(B.xy - A.xy, vec2(0.5)) * ${glsl(SLICES * SLICES / (LENGTH * GREW))} / (2.0 * at + 0.6))), n, m));
      vScale.x *= mix(vBack > 0.0 ? ${glsl(FOLD * 0.55)} : 0.6, 1.0, m);
    }
  }
  // The neck turns the head.
  float bent = (aPart == 2.0 ? 1.0 : smoothstep(-3.2, 0.4, p.z)) * step(limb, 0.5), aim = uTurn.x * bent, nod = uTurn.y * bent;
  vec3 h = p - vec3(0.0, 0.0, -1.5);
  h = vec3(h.x, h.y * cos(nod) + h.z * sin(nod), h.z * cos(nod) - h.y * sin(nod)); n = vec3(n.x, n.y * cos(nod) + n.z * sin(nod), n.z * cos(nod) - n.y * sin(nod));
  p = vec3(h.x * cos(aim) + h.z * sin(aim), h.y, h.z * cos(aim) - h.x * sin(aim)) + vec3(0.0, 0.0, -1.5); n = vec3(n.x * cos(aim) + n.z * sin(aim), n.y, n.z * cos(aim) - n.x * sin(aim));
  float f = clamp(-hang / ${glsl(STEP)}, 0.0, ${glsl(RIBS - 1.001)}); int i = int(f), j = i + 1; f -= float(i);
  vec4 A = uSpine[i], B = uSpine[j];
  vec3 T = normalize(mix(uSpine[max(i - 1, 0)].xyz - B.xyz, A.xyz - uSpine[min(i + 2, ${RIBS - 1})].xyz, f)), S = normalize(cross(vec3(0.0, 1.0, 0.0), T)), U = cross(T, S), side = S;
  float bank = mix(A.w, B.w, f); S = S * cos(bank) + U * sin(bank); U = U * cos(bank) - side * sin(bank);
  // What reaches past the last rib stays straight.
  p = mix(A.xyz, B.xyz, f) + (S * p.x + U * p.y + T * (p.z - max(hang, ${glsl(-(RIBS - 1.001) * STEP)}))) * uSize;
  n = S * n.x + U * n.y + T * n.z;`
// How far something is out that starts when the growth reaches at, w metres of it long. It shoots past its size and settles.
const SPRINGS = /* glsl */ `const vec3 KOI[${SLICES + 1}] = vec3[](${KOI.map((v) => `vec3(${v.map(glsl)})`)});
  float grown(float at, float w) { float x = clamp((uGrow - at) / w, 0.0, 1.0) - 1.0; return 1.0 + x * x * (2.7 * x + 1.7); }`

// ——— The column of water: strands wound round each other that open at the top like a flower. When it breaks it flies apart as rain.
const column = (u) => Object.assign(new Mesh(new PlaneGeometry(1, 1, 132, 72), new ShaderMaterial({
  side: DoubleSide, ...wired, uniforms: { ...wired.uniforms, ...u },
  vertexShader: /* glsl */ `${block} uniform vec3 uAt; uniform float uHigh, uBurst; varying vec4 vAt; varying vec3 vWorld, vOut;
    void main() {
      float v = uv.y, y = v * uHigh, phi = uv.x * 6.28319, t = max(0.0, uBurst), lobe = 0.5 + 0.5 * sin(phi * 5.0 + v * 9.0) * sin(phi * 3.0 - v * 13.0 + 1.0);
      float top = smoothstep(uHigh - min(4.6, uHigh * 0.5), uHigh, y), finger = 0.5 + 0.5 * sin(phi * 9.0 + 1.5 * sin(phi * 2.0 + uTime * 1.3) - uTime * 2.3), tall = 0.5 + 0.5 * sin(phi * 2.0 + 1.0 + uTime * 0.9) * sin(phi * 5.0 - uTime * 1.7), tip = smoothstep(0.86, 1.0, v), wind = 3.0 * (phi - y * 0.42 + uTime * 4.4);
      float r = 1.24 + 2.2 * exp(-y * 0.85) * smoothstep(0.5, 6.0, uHigh) + 0.26 * cos(wind) + 0.10 * sin(phi * 7.0 - y * 1.6 + uTime * 11.0), lean = -0.78 * sin(wind) / r;
      // Fingers of foam that bend over at their tips.
      r += top * top * (0.3 + 0.9 * finger * (0.7 + 0.5 * tall)) + 0.7 * tip * finger + t * (2.0 + 6.0 * lobe) * (0.3 + 0.7 * v);
      y += top * top * (1.5 * finger * (0.4 + 0.6 * tall) - 1.0) - 1.5 * tip * tip * finger + t * (3.4 * v * lobe) - 4.9 * t * t;
      vec3 on = vec3(cos(phi), 0.0, sin(phi)), p = uAt + on * r + vec3(sin(y * 0.34 - uTime * 1.6), 0.0, cos(y * 0.27 - uTime * 1.2)) * 0.34 * smoothstep(0.0, 6.0, y); p.y += max(y, -0.8);
      vOut = normalize(on - vec3(-on.z, 0.0, on.x) * lean + vec3(0.0, -0.5 * top, 0.0)); vAt = vec4(uv.x, y, top, max(finger, 0.5 + 0.5 * cos(wind) - top)); vWorld = p; gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
    }`,
  fragmentShader: /* glsl */ `${common} ${WET} uniform float uHigh, uBurst; varying vec4 vAt; varying vec3 vWorld, vOut;
    void main() {
      float a = vAt.x * 6.28319, t = max(0.0, uBurst), y = vAt.y; vec2 on = vec2(cos(a - y * 0.42), sin(a - y * 0.42));
      // Streaks that wind upward, looked up on a cylinder, so there is no seam.
      float run = uTime * 7.0, streak = noise(vec3(on * 1.5, y * 0.36 - run * 0.36)), fine = noise(vec3(on * 4.2, y * 0.8 - run * 0.8)), grain = noise(vec3(on * 10.0, y * 2.6 - run * 2.6));
      // Torn between the fingers at the top, and everywhere when it breaks.
      if (streak * 0.2 + fine * 0.4 + grain * 0.4 < vAt.z * vAt.z * vAt.z * (0.98 - 0.50 * vAt.w) || fine * 0.4 + grain * 0.6 < 0.86 * smoothstep(0.0, 1.1, t)) discard;
      vec3 ray = vWorld - cameraPosition, N = normalize(vOut) * (gl_FrontFacing ? 1.0 : -1.0); float d = length(ray);
      float form = dot(N, vec3(0.62, 0.45, -0.64)), light = 0.40 + 0.34 * form + (streak - 0.5) * 0.8 + (fine - 0.5) * 0.4;
      float white = max(edge(0.66, fine * 0.55 + streak * 0.30 + grain * 0.16 + 0.16 * vAt.w + 0.22 * vAt.z + 0.2 * t), edge(0.0, 0.9 + grain * 2.4 - (vWorld.y - SURFACE)));
      vec3 c = wet(light, white, ray / d);
      c *= mix(vec3(1.0), mix(vec3(0.70, 0.86, 0.90), vec3(1.0), edge(0.46, 0.5 + 0.4 * form + (fine - 0.5) * 0.9)), white);
      float alight = fire(white);
      gl_FragColor = vec4((c + SEA_FIRE * alight) * (1.0 + paper()), signal(alight * 0.8, vWorld));
      #include <colorspace_fragment>
    }`,
})), { frustumCulled: false })

// ——— What it does, in seconds: the koi breaks the surface, leaps off the column, is struck by lightning, is all of gold, grows, breaks out of the
// gold, roars, and leaves the column.
const LEAVE = 2.2, TOP = 5.9, STRUCK = 6.35, GOLD = 7.6, GROWS = 7.9, SHEDS = 10.4, ROAR = 11.5, LAUNCH = 13.5, FLIES = LAUNCH + 3.2
// How far the growth is, in metres behind the neck: everything before it has grown. Then how far the gold has broken off.
const GROWTH = track([[GROWS - 0.1, -4], [GROWS + 0.22, 3], [GROWS + 1.1, 13], [GROWS + 2.3, 34], [GROWS + 2.6, 38]]), BREAKS = 1.5
// Which way the lens looks at the column: toward the low sun. RIGHT: to the right of that picture.
const YAW = -0.4, SUNWARD = V(sin(YAW), 0, cos(YAW)), RIGHT = V(-cos(YAW), 0, sin(YAW))
const HOME = V(6, SURFACE - 17, 50)
// A place [to the right, high, toward the sun] from where the column stands.
const local = ([a, h, b], at, out) => out.set(at.x, SURFACE + h, at.z).addScaledVector(RIGHT, a).addScaledVector(SUNWARD, b)
// Where its middle is on the way up, and the neck of the dragon after that: how far round, how high, how far from the column. It leaps across
// the picture, hangs in the air, and goes on once round behind the column, to end on the left, heading for the lens.
const climb = track([
  [LEAVE - 0.3, -19.4, -2, 1.6], [LEAVE + 0.5, -16.4, 2.2, 2.6], [3.5, -12.2, 6.4, 2.9], [4.7, -6.9, 11.2, 3], [TOP - 0.4, -3.6, 14, 3.1], [TOP, -2.5, 15.6, 3.4], [STRUCK, -1.98, 17.1, 3.9], [GOLD, -1.64, 18, 4.3], [GROWS, -1.52, 18.1, 4.3],
  [GROWS + 0.9, -0.5, 17.9, 4.2], [GROWS + 1.8, 1.7, 17.3, 3.9], [GROWS + 2.6, 3, 17, 3.5], [ROAR, 3.2, 17.1, 3.4], [LAUNCH, 3.3, 17.1, 3.4],
])
const helix = (s, at, out) => { const [phi, h, r] = climb(s); return local([cos(phi) * r, h, sin(phi) * r], at, out) }

// Its own flight: over the lens, round, back past where the column stood, low over the water, through the gate, up through the clouds, and home.
const ROUTE = [
  [-3.4, 17.1, 0.6], [-4.6, 17.4, -7], [-5.6, 13.6, -18], [-6, 9.8, -29], [-3.4, 5.4, -43], [6, 3, -57], [23, 2.8, -67], [41, 5, -62], [50, 9, -46], [46, 10, -26], [33, 6.5, -8], [21, 3.2, 8], [11, 1.9, 26], [4, 1.7, 46], [1, 2.2, 68], [0, 5, 92], [0, 7.6, 110], [0, 10, 126],
  [-1, 21, 146], [-3, 35, 164], [-4, 47, 182], [-2, 55, 204], [6, 59, 228], [22, 59, 249], [44, 56, 256], [65, 51, 241], [73, 44, 215], [67, 37, 187], [53, 31, 158], [37, 27, 130], [23, 24, 102], [13, 21, 76], [7, 13, 55], [4, 0, 40], [2, -14, 28],
].map((p) => V(...p))
const route = new CatmullRomCurve3(ROUTE), HOW = route.getLength(), along = Array.from({ length: Math.ceil(HOW) + 1 }, (_, i) => route.getPointAt(min(1, i / HOW)))
const GATE = 301, DOWN = HOW - 150 // metres along it: the gate, and the way down
const PACE = track([[0, 4], [8, 12], [40, 16], [110, 17], [180, 22], [270, 27], [GATE + 10, 27], [370, 20], [430, 14], [520, 15], [600, 19], [HOW - 50, 25], [HOW, 30]])
// Where the lens is around the head while nobody steers: how far round, 0 is behind it, how high, how far; and what it looks at, ahead of it and above.
const SHOTS = track([
  [40, 1.25, 3.4, 15, 0, 0], [75, 0.8, 3.8, 15, 1, 0], [110, 1.1, 2.2, 14, -4, 0.2], [150, 1.6, 1.8, 12.5, -4, 0], [185, 2.5, 0.6, 10.5, -3, 0.4], [225, 2.2, 0.5, 9.5, -3, 0.4], [272, 0.35, 2.4, 13, 7, 1.2], [290, 0, 3.4, 13.5, 10, 1.4], [312, 0, 3, 13, 9, 2],
  // It climbs, and the mountain comes in sight; then it turns back before it, while the lens stays on both.
  [345, 1.05, 0.2, 15.5, 0, 1], [385, 0.35, 3.4, 16, 4, 0.5], [430, -0.1, 3.6, 16, 7, 0], [455, 0.55, 3, 17, 4, 0], [480, 1.35, 2.2, 17, 0, 0.3], [505, 2, 1.6, 16, -3, 0.4], [532, 2.3, 1.2, 14, -4, 0.5], [578, 1.2, 3, 15, 0, 0], [622, 0.2, 4.6, 15, 8, -2], [HOW - 40, 0, 4.4, 13, 8, -1], [HOW, 0, 5, 12, 8, -1],
])
const LINES = [[LEAVE + 1.1, say('Suba a cachoeira...', 'Climb the waterfall...')], [GROWS + 0.2, say('A carpa que vence a cachoeira vira dragão.', 'The carp that climbs the waterfall becomes a dragon.')]]
const HINT = say('Olhe para onde quer voar. Mergulhe para voltar a ser carpa.', 'Look where you want to fly. Dive to be a koi again.')
const RANGE = 240, CEILING = 78, LONGEST = 240

// ——— Back in the sea, in seconds since its head went in: the foam hides that the lens goes in too, gold runs from the tail to the head, the dragon
// shrinks into it, the gold bursts, the koi is as large as before, and the visitor has it back.
const UNDER = 0.32, GILDS = 1.25, SHRINKS = 2.4, BURSTS = 4, HERE = 6.4
// Where it swims meanwhile, [to the right, high, toward the sun] from HOME at the surface, down and once round in front of the lens; how far along
// it is; and where the lens is, what it looks at, and how much it looks at the head instead.
const LOOP = new CatmullRomCurve3([[-20, 17, -5], [-9.5, 2.5, -2.5], [-3.5, -4.4, 1.5], [2.5, -7.6, 4], [7.4, -8.3, 2.4], [8.4, -7.4, -2], [5, -6.5, -5], [0, -6.2, -5.4], [-3.8, -6.3, -2.6], [-3.6, -6.5, 1.4], [-1.4, -6.6, 5], [0, -6.6, 9], [0.4, -6.6, 13]].map((p) => V(...p)))
const ROUND = LOOP.getLength(), BEGINS = 22, SWUM = track([[UNDER, BEGINS], [1.5, BEGINS + 20], [2.6, BEGINS + 34], [BURSTS, BEGINS + 45], [HERE, ROUND - 0.5]])
const BELOW = track([[UNDER, -1, -6.4, -14.5, -3, -3, 1, 0.5], [1.4, 0, -6, -17, 0.5, -6.4, 0, 0.35], [2.4, 2, -5.4, -18.5, 0.6, -6.6, 0, 0.35], [3.3, 5.5, -5.4, -13.5, 0, -6.6, 0, 0.6], [BURSTS, 8, -5.8, -4.5, -2, -6.5, 2, 1], [BURSTS + 1, 7.4, -5.9, 2, -1, -6.5, 6, 1], [HERE, 2, -5.4, 6, 0, -6.6, 12, 1]])

const a = V(), b = V(), turned = new Quaternion(), FLAKES = 1100

export default async function createDragon({ camera, swim, look, rig, sea, sound, say: tell, fish, quality, calm, hide, creatures }) {
  const group = new Group(), foam = document.querySelector('.foam'), sculpt = await loadSculpt('dragon'), aloft = createAloft({ specks: () => quality().specks })
  const u = {
    uSpine: { value: Array.from({ length: RIBS }, () => new Vector4()) }, uSize: { value: 1 }, uGrow: { value: 99 }, uShed: { value: 99 }, uCover: { value: 99 }, uHot: { value: 0 }, uAwake: { value: 1 }, uOpen: { value: 0 }, uStride: { value: 0 }, uRush: { value: 0 }, uTurn: { value: V() }, uLook: { value: V() },
    uAt: { value: V() }, uHigh: { value: 0 }, uBurst: { value: -1 }, uNow: { value: 0 }, uSince: { value: -1 }, uHeart: { value: V() }, uFlare: { value: 0 }, uStruck: { value: -99 }, uRing: { value: Array.from({ length: 6 }, () => new Vector4(0, 0, 0, -99)) }, uWide: { value: [0, 0, 0, 0, 0, 0] }, uFlakes: { value: V(-99, 1, 1) }, uSkim: { value: Array.from({ length: 14 }, () => new Vector4(0, 0, -99, 0)) }, uKoi: { value: Array.from({ length: 24 }, () => V()) }, uTrail: { value: 0 },
  }
  const mesh = Object.assign(new Mesh(whole(sculpt, quality().points < 2 ? 0.1 : 0), gouache({
    uniforms: { ...u, ...COLORS }, defines: { CARVED: '', DODGES: '', SEEN: 'mix(cameraPosition, vWorld, 0.35)' }, head: HEAD, paint: PAINT, move: MOVE,
    vertexHead: `attribute float aPart, aShade; attribute vec4 aLie; varying float vRaw, vShade, vBack, vLimb, vAxis; varying vec2 vScale; varying vec3 vFlesh; uniform vec4 uSpine[${RIBS}]; uniform vec3 uTurn; uniform float uSize, uGrow, uCover, uOpen, uStride, uRush; ${SPRINGS}`,
  })), { frustumCulled: false })
  const water = column(u)
  const AT = 'uniform vec3 uAt; uniform float uHigh, uBurst, uNow;'
  // Spray that the column throws out while it stands, and the rain it becomes.
  const spray = drops(1500, { seed: 821, uniforms: u, head: AT, pull: 9, path: /* glsl */ `
    float w = aSeed.x * 6.28319, turn = 0.5 + 0.9 * aSeed.w, h = aSeed.y * aSeed.y; vec3 on = vec3(cos(w), 0.0, sin(w));
    t = uBurst > 0.0 ? -1.0 : fract(uNow / turn + aSeed.z) * turn; if (h * 17.0 > uHigh || uHigh < 0.6) t = -1.0;
    p = uAt + on * 1.7 + vec3(0.0, h * 16.0, 0.0); v = (on * (1.2 + 3.4 * aSeed.w) + vec3(-on.z, 0.0, on.x) * 2.4) + vec3(0.0, 2.5 + 4.0 * aSeed.w * (1.0 - h), 0.0); r = 0.035 + 0.11 * pow(aSeed.w, 3.0);` })
  const rain = drops(2400, { seed: 822, uniforms: u, head: AT, pull: 9.8, path: /* glsl */ `
    float w = aSeed.x * 6.28319; vec3 on = vec3(cos(w), 0.0, sin(w));
    t = uBurst - 0.25 * aSeed.w * (1.0 - aSeed.y); p = uAt + on * (0.4 + 1.2 * aSeed.z) + vec3(0.0, aSeed.y * 18.0, 0.0);
    v = on * (0.6 + 9.0 * aSeed.z * aSeed.z) + vec3(0.0, 1.0 + 8.0 * aSeed.w * aSeed.y, 0.0); r = 0.04 + 0.18 * pow(aSeed.w, 3.0);` })
  // What its wind and its belly tear off the sea when it flies low: a place, when, and how hard.
  const skim = drops(1300, { seed: 823, uniforms: u, head: 'uniform vec4 uSkim[14]; uniform float uNow;', pull: 9, path: /* glsl */ `
    vec4 on = uSkim[gl_VertexID % 14]; float w = aSeed.x * 6.28319;
    t = uNow - on.z - 0.12 * aSeed.y; if (on.w < 0.02 || aSeed.z > on.w + 0.15) t = -1.0;
    p = vec3(on.x + cos(w) * 0.7, SEA_Y, on.y + sin(w) * 0.7); v = vec3(cos(w) * (1.5 + 4.0 * aSeed.w), (2.0 + 5.5 * aSeed.y) * (0.5 + 0.5 * on.w), sin(w) * (1.5 + 4.0 * aSeed.w)); r = 0.035 + 0.12 * pow(aSeed.w, 2.5);`.replace('SEA_Y', glsl(SURFACE + 0.02)) })
  const mist = puffs(74, { seed: 824, uniforms: u, head: `${AT} uniform vec4 uSkim[14];`, order: 5, soft: 0.14, path: /* glsl */ `
    float w = aSeed.x * 6.28319, s;
    if (gl_InstanceID < 32) {
      // Round the foot of the column, and all over its place when it breaks.
      bool broke = uBurst > 0.0 && gl_InstanceID > 9; s = broke ? uBurst - aSeed.y * 0.5 : fract(uNow * 0.55 + aSeed.y) * 1.8;
      p = uAt + vec3(cos(w), 0.0, sin(w)) * (broke ? 1.0 + 4.6 * s * aSeed.z : 2.0 + 1.9 * s) + vec3(0.0, broke ? aSeed.w * 14.0 * exp(-s * 0.9) + 0.6 : 0.2 + 1.0 * s, 0.0); r = broke ? 1.4 + 2.3 * min(s, 2.0) : 0.7 + 0.8 * s;
      torn = 0.10 + 0.20 * max(0.0, s); thick = broke ? smoothstep(0.0, 0.25, s) * smoothstep(3.4, 1.2, s) * 0.85 : smoothstep(0.0, 0.3, s) * smoothstep(1.8, 0.9, s) * smoothstep(0.5, 3.0, uHigh) * (uBurst > 0.0 ? 0.0 : 0.9);
    } else {
      vec4 on = uSkim[gl_InstanceID % 14]; s = uNow - on.z; p = vec3(on.x + cos(w) * (0.6 + 1.6 * s), SEA_Y + 0.2 + 1.1 * s * aSeed.z, on.y + sin(w) * (0.6 + 1.6 * s)); r = 0.5 + 1.2 * min(s, 1.5);
      torn = 0.12 + 0.3 * s; thick = 0.8 * on.w * smoothstep(0.0, 0.15, s) * smoothstep(1.7, 0.6, s);
    }`.replace('SEA_Y', glsl(SURFACE)),
  paint: `col = mix(mix(mix(uWater[1], uWater[2], 0.75), ${FOAM}, 0.35), ${FOAM}, 0.55 * edge(0.24, light) + 0.45 * edge(0.46, light));` })
  // The way the koi has climbed, drawn in gold, and dust of it round the body, that stays behind.
  const ribbon = strokes(16, 60, { seed: 825, covers: true, uniforms: u, head: 'uniform vec3 uKoi[24]; uniform float uTrail;', path: /* glsl */ `
    float k = (1.0 - u) * 22.0; int i = int(k); vec3 A = uKoi[i], B = uKoi[i + 1]; p = mix(A, B, k - float(i)); way = A - B + vec3(1e-4);
    p += 0.30 * vec3(sin(k * 0.9 + aSeed.x * 20.0 + uTime * 5.0), cos(k * 1.1 + aSeed.y * 20.0 + uTime * 6.0), sin(k * 0.8 + aSeed.z * 20.0)) * (1.25 - u);
    wide = mix(0.02, 0.085, aSeed.w * u) * uTrail; light = mix(vec3(0.86, 0.22, 0.06), mix(vec3(1.0, 0.62, 0.10), vec3(1.0, 0.90, 0.50), aSeed.y), smoothstep(0.1, 0.8, u + 0.3 * (aSeed.z - 0.5)));` })
  const dust = sparks(620, { seed: 826, uniforms: u, head: `uniform vec4 uSpine[${RIBS}]; uniform float uSize, uTrail;`, path: /* glsl */ `
    float k = aSeed.x * ${glsl(RIBS - 2)}; int i = int(k); vec3 A = uSpine[i].xyz, B = uSpine[i + 1].xyz; float turn = fract(uTime * (0.25 + 0.3 * aSeed.w) + aSeed.z);
    p = mix(A, B, k - float(i)) + (fract(aSeed.yzw * 7.0) - 0.5) * (1.6 + 3.0 * turn) + vec3(0.0, -0.8 * turn, 0.0);
    r = 0.03 + 0.05 * aSeed.y; light = vec3(1.0, 0.70, 0.26) * (0.4 + 0.6 * sin(uTime * 9.0 + aSeed.y * 60.0)) * smoothstep(0.0, 0.2, turn) * smoothstep(1.0, 0.5, turn) * uSize * (0.55 + 0.6 * uTrail) * (0.45 + 0.55 * smoothstep(0.7, 1.0, uGlow));` })
  // The light round it while the gold is hot, and rings of it that run outward.
  const flash = glows(8, { seed: 827, uniforms: u, head: 'uniform vec4 uRing[6]; uniform float uWide[6], uNow, uHot, uFlare; uniform vec3 uHeart;', path: /* glsl */ `
    if (gl_InstanceID == 7) { p = uHeart + normalize(cameraPosition - uHeart) * 3.4; r = 4.4 + 1.6 * uFlare; light = vec3(0.36, 0.24, 0.10) * uFlare; }
    else if (gl_InstanceID == 6) { p = uHeart; r = 7.0; light = vec3(0.20, 0.09, 0.018) * uHot; }
    else { vec4 on = uRing[gl_InstanceID]; float t = max(0.0, uNow - on.w), wide = uWide[gl_InstanceID]; p = on.xyz; r = 0.3 + wide * (1.0 - exp(-2.4 * t)); hollow = 2.0; light = vec3(0.40, 0.22, 0.07) * exp(-2.8 * t) * smoothstep(0.0, 0.22, t) * smoothstep(1.5, 1.2, t) * step(0.01, wide); }` })
  const rays = strokes(40, 6, { seed: 828, uniforms: u, head: 'uniform vec3 uHeart; uniform float uSince;', path: /* glsl */ `
    float w = aSeed.x * 6.28319, h = aSeed.y * 2.0 - 1.0, q = sqrt(1.0 - h * h); way = vec3(cos(w) * q, h, sin(w) * q);
    p = uHeart + way * (1.0 + 11.0 * (1.0 - exp(-2.0 * uSince)) * (0.3 + 0.7 * aSeed.z) + u * (1.5 + 4.5 * aSeed.w)); wide = 0.04 + 0.13 * aSeed.z; light = vec3(1.0, 0.60, 0.18) * step(0.0, uSince) * exp(-2.4 * uSince);` })
  // Lightning: one stroke from the clouds into the koi, and branches off it.
  const bolt = strokes(10, 100, { seed: 830, uniforms: u, head: `uniform vec3 uHeart; uniform float uNow, uStruck;
    float die(float n) { return fract(sin(n * 12.9898) * 43758.5453) - 0.5; }
    vec3 bend(float k, float b) { return vec3(die(k + b * 31.0), 0.4 * die(k + b * 47.0), die(k + b * 71.0)); }
    vec3 spine(float k) { float a = k / 8.0, c = floor(a), near = smoothstep(50.0, 42.0, k); return uHeart + vec3(-9.0, 46.0, 20.0) * (1.0 - k / 50.0) + (mix(bend(c, 1.0), bend(c + 1.0, 1.0), a - c) * 9.0 + bend(k, 2.0) * 1.5) * near; }`, path: /* glsl */ `
    float t = uNow - uStruck, b = float(gl_InstanceID), n = b < 1.0 ? 50.0 : 14.0, k = u * n, i = min(floor(k), n - 1.0); vec3 A, B;
    if (b < 1.0) { A = spine(i); B = spine(i + 1.0); wide = 0.34; }
    else { float at = floor(22.0 + 25.0 * aSeed.x); vec3 off = normalize(vec3(aSeed.y - 0.5, -0.35, aSeed.z - 0.5)) * (4.0 + 6.0 * aSeed.w); A = spine(at) + off * i / n + bend(i, b + 3.0) * 0.9 * min(1.0, i); B = spine(at) + off * (i + 1.0) / n + bend(i + 1.0, b + 3.0) * 0.9; wide = 0.13; }
    p = mix(A, B, k - i); way = B - A + vec3(1e-4);
    light = vec3(0.72, 0.84, 1.0) * (b < 1.0 ? 7.0 : 3.0) * step(0.0, t) * exp(-4.5 * t) * (0.6 + 0.4 * cos(t * 50.0));` })
  // The gold that breaks off: scales that turn in the air and flash whenever they face the light. uFlakes: when the first one flies, how long until
  // the last one, and how much of a hurry they are in, less under water.
  const flakes = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(FLAKES * 3), 3)).setAttribute('aSeed', new Float32BufferAttribute(dealt(FLAKES, 831), 4))
  const shell = Object.assign(new Points(flakes, new ShaderMaterial({
    ...wired, uniforms: { ...wired.uniforms, ...u },
    vertexShader: /* glsl */ `${block} attribute vec4 aSeed; uniform vec4 uSpine[${RIBS}]; uniform vec3 uFlakes; uniform float uNow; varying vec3 vWorld; varying vec4 vTurn;
      void main() {
        // Some come off the head, before the first rib.
        float k = aSeed.x * 40.0 - 4.0, w = aSeed.y * 6.28319, t = uNow - uFlakes.x - uFlakes.y * (aSeed.x + 0.08 * aSeed.w); int i = int(max(k, 0.0));
        vec3 A = uSpine[i].xyz, B = uSpine[i + 1].xyz, T = normalize(A - B + vec3(1e-5)), S = normalize(cross(vec3(0.0, 1.0, 0.0), T)), U = cross(T, S), away = S * sin(w) + U * cos(w);
        float go = (1.0 - exp(-1.8 * t)) * uFlakes.z, a = t * (5.0 + 8.0 * aSeed.w) + aSeed.z * 40.0;
        vec3 p = mix(A, B, max(k, 0.0) - float(i)) + T * max(-k, 0.0) * 0.72 + away * (0.8 + (0.8 + 4.2 * aSeed.z * aSeed.z) * go) - T * 1.6 * go;
        p += vec3(sin(t * 3.1 + aSeed.x * 60.0), 0.0, cos(t * 2.7 + aSeed.w * 60.0)) * 0.25 * t + vec3(0.0, (0.9 * t - 1.25 * t * t) * uFlakes.z, 0.0);
        vTurn = vec4(cos(a * 0.6), sin(a * 0.6), 0.22 + 0.78 * abs(sin(a)), aSeed.w); vWorld = p;
        gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
        gl_PointSize = t < 0.0 || (uFlakes.z < 0.9 && aSeed.w > 0.45) ? 0.0 : clamp(uScale * (0.13 + 0.17 * aSeed.w * aSeed.w) / gl_Position.w, 2.0, 90.0) * smoothstep(2.6 + aSeed.w, 1.2, t);
        if (gl_PointSize < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `${common} varying vec3 vWorld; varying vec4 vTurn;
      void main() {
        vec2 at = gl_PointCoord * 2.0 - 1.0; at = vec2(dot(at, vTurn.xy), dot(at, vec2(-vTurn.y, vTurn.x)) / vTurn.z);
        // Round at one end, a point at the other.
        float r = length(at), rim = 0.92 - 0.42 * smoothstep(0.7, 0.0, abs(at.y)) * step(0.0, -at.x) * smoothstep(0.0, -1.0, at.x);
        if (r > rim) discard;
        float shine = smoothstep(0.55, 1.0, vTurn.z);
        vec3 c = mix(vec3(0.62, 0.30, 0.05), vec3(1.0, 0.78, 0.28), smoothstep(0.2, 0.8, vTurn.z + 0.25 * at.x)) + vec3(1.0, 0.86, 0.5) * shine * 0.35;
        gl_FragColor = vec4(mix(c, c * 0.6, step(rim - 0.16, r)), signal(0.25 + 0.75 * shine, vWorld));
        #include <colorspace_fragment>
      }`,
  })), { frustumCulled: false })
  // Air that rushes by when it is fast.
  const wind = strokes(46, 5, { seed: 829, uniforms: u, head: 'uniform vec3 uHeart, uTurn; uniform float uRush;', path: /* glsl */ `
    vec3 box = vec3(34.0, 20.0, 34.0), at = aSeed.xyz * box; p = cameraPosition + (fract((at - cameraPosition) / box) - 0.5) * box; way = uHeart; p += way * (u - 0.5) * (2.0 + 5.0 * aSeed.w); wide = 0.03 + 0.03 * aSeed.w; light = vec3(0.9, 0.97, 1.0) * 0.11 * max(0.0, uRush - 0.55) * step(SEA_Y, p.y);`.replace('SEA_Y', glsl(SURFACE + 0.4)) })
  // Where the air streams, uHeart is the way it flies.
  wind.material.uniforms.uHeart = { value: V() }
  const windward = wind.material.uniforms.uHeart.value
  group.add(mesh, water, spray, rain, skim, mist, ribbon, dust, flash, rays, wind, aloft.group, bolt, shell)

  // The way flown: a point every GAP metres, the newest first, and how far the head is from it.
  const GAP = 0.25, past = Array.from({ length: 150 }, () => V()), pos = V(), was = V(), way = V(), eye = V(), aim = V(), lens = V(), sight = V(), home = V(), gate = V(), stem = V(), wing = V(), gliding = V(0, 0, 1)
  let s = 0, told = 0, on = 0, reached = 0, carry = 0, yaw = 0, pitch = 0, turn = 0, tilt = 0, bank = 0, speed = 0, flown = 0, free = false, idle = 0, nudge = 0, shown = 0, worn = null, above = false, over = false, aired = 0, slot = 0, lookYaw = 0, lookPitch = 0, camYaw = 0, camPitch = 0, held = 0, steered = 0, hop = null, birds = false, dive = -1, struck = 0
  function lay(p) {
    // Every place it passes is kept, however few pictures there are.
    for (let far = p.distanceTo(past[0]); far >= GAP; far = p.distanceTo(past[0])) {
      const last = past.pop()
      last.copy(past[0]).lerp(p, GAP / far)
      past.unshift(last)
    }
    carry = p.distanceTo(past[0])
  }
  function behind(d, out) {
    if (d < carry) return out.lerpVectors(pos, past[0], d / carry)
    const k = min(past.length - 1.001, (d - carry) / GAP), i = Math.floor(k)
    return out.lerpVectors(past[i], past[i + 1], k - i)
  }
  // The body along that way, with a wave that runs toward the tail. While it is still a koi it is short, and as stiff as one.
  function bend() {
    const size = u.uSize.value, grown = u.uGrow.value, stiff = 1 - smoothstep(grown, -1, 9), wave = dive < 0 ? smoothstep(s, LAUNCH - 0.5, LAUNCH + 2.5) : smoothstep(grown, 20, 38) * 0.6
    let d = 0
    heading(yaw, pitch, stem)
    u.uSpine.value.forEach((rib, i) => {
      behind(d, a)
      behind(d + 0.5, b).sub(a)
      const flat = Math.hypot(b.x, b.z) || 1, k = 0.46 * (flown * 0.9 - d), much = wave * (0.10 + 1.75 * smoothstep(d, 0, 10) + 0.5 * smoothstep(d, 12, 26))
      const out = much * sin(k), lift = much * 0.55 * sin(k * 0.83 + 1.1)
      rib.set(a.x + (b.z / flat) * out, max(a.y + lift, above && s > FLIES ? SURFACE + 0.5 : -99), a.z - (b.x / flat) * out, bank * smoothstep(9, 0, d) + 0.22 * wave * cos(k) * smoothstep(d, 1, 8))
      if (stiff > 0) { a.copy(pos).addScaledVector(stem, -d); rib.set(lerp(rib.x, a.x, stiff), lerp(rib.y, a.y, stiff), lerp(rib.z, a.z, stiff), rib.w) }
      d += STEP * size * (i * STEP > LONG ? 1 : lerp(FOLD, 1, smoothstep(grown, i * STEP - 0.5, i * STEP + 7)))
    })
  }
  const blink = () => { if (!document.hidden) foam.animate({ opacity: [0, 1, 0] }, { duration: 700, easing: 'ease-out' }) }
  const upstairs = (yes) => { above = yes; for (const part of hide) part.visible = !yes; aloft.group.visible = yes }
  // A ring of light from here, as wide as it says, and the light and the heat of the gold.
  const ring = (at, wide) => { struck = (struck + 1) % 6; u.uRing.value[struck].set(at.x, at.y, at.z, s); u.uWide.value[struck] = wide }
  const heat = (much, flare = 0) => { u.uHot.value = much; u.uFlare.value = calm() ? flare * 0.4 : flare; u.uHeart.value.copy(pos) }
  const roar = (loud) => { sound.erupt(0.5 * loud); sound.blow(); held = 1.5 }
  // What it steers by while nobody else does: a point of its way that is always a little ahead.
  function follow() {
    while (on < along.length - 1 && local(along[Math.floor(on)].toArray(), home, a).distanceTo(pos) < 9 + speed * 0.12) on++
    return [Math.atan2(a.x - pos.x, a.z - pos.z), Math.atan2(a.y - pos.y, Math.hypot(a.x - pos.x, a.z - pos.z))]
  }
  // Where the lens is before it leaves the column: how far from it, how far round, how high, how high it looks, and how much it looks at the koi or
  // at the head instead.
  const frame = track([
    [LEAVE, 13, -0.3, 1.8, 3.2, 0.3], [3.5, 13, -0.18, 5, 7.6, 0.55], [4.7, 12.6, -0.05, 10, 12, 0.7], [TOP, 12.8, 0.04, 15.2, 15.6, 0.9], [STRUCK, 12, 0.1, 17.4, 17, 1], [GOLD, 11.4, 0.16, 18.4, 18, 1], [GROWS + 0.25, 11.8, 0.14, 18.4, 18, 1],
    [GROWS + 1.1, 13, -0.12, 19.2, 16.8, 0.5], [GROWS + 2.1, 13.4, -0.34, 18.8, 16.8, 0.55], [SHEDS + 0.4, 11.6, -0.64, 17.6, 17.1, 0.9], [ROAR - 0.1, 10.4, -0.78, 16.8, 17.3, 0.97], [ROAR + 0.75, 10.6, -0.74, 16.6, 17.3, 0.97], [LAUNCH, 13, -0.09, 12.4, 15.6, 0.5],
  ])
  return {
    group,
    // The visitor cannot leave until it is over, but steers: see main.js.
    holds: () => true,
    flies: () => s > FLIES && !over,
    get quake() { return s > LEAVE && s < TOP ? 0.12 : between(STRUCK, 0.35) || between(GROWS, 0.5) || held > 0.5 && s < LAUNCH ? 0.5 : 0 },
    // Time runs slower while it hangs in the air, and a little while it grows.
    get pace() { return calm() ? 1 : 1 - 0.42 * smoothstep(s, TOP - 0.5, TOP + 0.1) * (1 - smoothstep(s, GROWS - 0.1, GROWS + 0.3)) - 0.16 * smoothstep(s, GROWS, GROWS + 0.4) * (1 - smoothstep(s, SHEDS, ROAR)) },
    spot: () => ({ at: HOME, yaw: YAW, pitch: 0.75 }),
    begin() {
      // In the middle of a leap of its own, the column comes up under the koi.
      const leaps = swim.leap === 2
      s = leaps ? LEAVE - 0.3 : 0
      hop = leaps ? swim.pos.clone() : null
      home.set(leaps ? swim.pos.x : HOME.x, 0, leaps ? swim.pos.z : HOME.z)
      told = on = reached = carry = turn = tilt = bank = speed = flown = idle = nudge = shown = aired = steered = held = 0
      free = above = over = birds = false
      dive = -1
      worn = fish.kind
      if (worn !== 'koi') fish.wear('koi')
      yaw = YAW + PI
      pitch = 0
      pos.copy(swim.pos)
      for (const p of past) p.copy(pos)
      for (const p of u.uKoi.value) p.copy(pos)
      for (const p of u.uSkim.value) p.set(0, 0, -99, 0)
      u.uAt.value.set(home.x, SURFACE, home.z)
      for (const p of u.uRing.value) p.w = -99
      u.uHigh.value = u.uTrail.value = u.uHot.value = u.uFlare.value = 0
      u.uBurst.value = u.uSince.value = -1
      u.uStruck.value = u.uFlakes.value.x = -99
      u.uSize.value = 1
      u.uGrow.value = -4
      u.uShed.value = -9
      u.uCover.value = -9
      u.uTurn.value.set(0, 0, 0)
      aloft.place(home, YAW)
      aloft.group.visible = mesh.visible = false
      local([0, 0, 120], home, gate)
    },
    end() {
      gather(0)
      if (above) upstairs(false)
      for (const part of creatures) part.visible = true
      fish.mesh.visible = true
      fish.mesh.scale.setScalar(1)
      if (worn !== 'koi') fish.wear(worn)
      swim.leap = 0
      swim.roll = 0
    },
    // hand: which way the visitor pushes, ahead and to the side, and whether they want to be fast.
    update(dt, _, hand) {
      const before = s
      s += dt
      u.uNow.value = s
      held = max(0, held - dt)
      if (told < LINES.length && s > LINES[told][0]) tell(LINES[told++][1])
      if (dive >= UNDER || over && (dive += dt) >= UNDER) return below(dt, before)
      // Dark clouds come up with it, and its roar tears them open.
      gather(0.92 * smoothstep(s, LEAVE - 0.8, LEAVE + 2.2) * (1 - smoothstep(s, ROAR + 0.2, ROAR + 4)))
      u.uTrail.value = smoothstep(s, 0.3, 1.5) * (1 - smoothstep(s, GROWS, GROWS + 0.8))

      // ——— Up the column, off its top, and round it as a dragon.
      if (s < LAUNCH) {
        const hangs = smoothstep(s, TOP - 0.3, STRUCK)
        was.copy(swim.pos)
        if (s < LEAVE) {
          // It rushes up out of the deep, faster and faster.
          const k = s / LEAVE, w = s * 5
          if (hop) swim.pos.addScaledVector(swim.vel, dt)
          else { helix(LEAVE, home, b); swim.pos.set(home.x + (b.x - home.x) * k + 1.1 * sin(w) * (1 - k), lerp(HOME.y, b.y, k * k * 0.6 + k * 0.4), home.z + (b.z - home.z) * k + 1.1 * cos(w) * (1 - k)); if ((s * 30 | 0) !== (before * 30 | 0)) sea.bubble(swim.pos, 4) }
        } else helix(s, home, swim.pos)
        way.copy(swim.pos).sub(was)
        const pace = dt > 0 ? way.length() / dt : 0
        if (pace > 0.5) { swim.yaw += angleDiff(Math.atan2(way.x, way.z), swim.yaw) * ease(14, dt); swim.pitch += (Math.atan2(way.y, Math.hypot(way.x, way.z)) - swim.pitch) * ease(12, dt); swim.vel.copy(way).divideScalar(dt).clampLength(0, 16) }
        swim.roll = s > LEAVE ? -0.7 * (1 - hangs) : 0
        swim.effort = 1 - hangs
        swim.phase += dt * lerp(22, 4, hangs)
        // Bigger with each turn, or nobody would see it from down there.
        fish.mesh.scale.setScalar(lerp(1, GREW, smoothstep(s, LEAVE - 0.2, TOP - 1)))
        pos.copy(swim.pos)
        lay(pos)
        yaw = swim.yaw
        pitch = swim.pitch
        for (let i = 0; i < 24; i++) behind(i * 0.62, u.uKoi.value[i])
      }
      if (before < LEAVE && s >= LEAVE) {
        upstairs(true)
        blink()
        sea.splash(u.uAt.value, 2.4)
        sound.splash(4)
        sound.deep(4)
        lens.set(0, -999, 0)
      }
      u.uHigh.value = max(u.uHigh.value, s > LEAVE - 0.2 ? min(15.4, swim.pos.y - SURFACE + 1.8) : 0)
      if (above && s < TOP && (s * 3 | 0) !== (before * 3 | 0)) sound.chime(392 * 1.122 ** ((s - LEAVE) * 3 | 0))

      // ——— Lightning strikes it, and gold covers it scale by scale, from the tail to the snout.
      if (before < STRUCK && s >= STRUCK) {
        mesh.visible = true
        u.uStruck.value = s
        heat(1)
        if (!calm()) shared.uFlash.value = 1
        ring(pos, 7)
        sound.thunder()
        sound.thud(1)
      }
      if (s >= STRUCK && s < SHEDS) {
        u.uCover.value = lerp(-8.4, 4.2, (s - STRUCK) / (GOLD - STRUCK))
        if (s < GOLD && (s * 8 | 0) !== (before * 8 | 0)) sound.chime(440 * 1.0595 ** (2 * ((s - STRUCK) * 8 | 0)))
        // One heartbeat, and it grows.
        const beat = smoothstep(s, GOLD - 0.05, GOLD + 0.1) * (1 - smoothstep(s, GOLD + 0.1, GROWS + 0.05))
        u.uSize.value = 1 + 0.07 * beat - 0.08 * smoothstep(s, GOLD + 0.1, GROWS - 0.04) * (1 - smoothstep(s, GROWS, GROWS + 0.4))
        heat((0.30 + 0.9 * smoothstep(s, GOLD, GROWS)) * (1 - 0.86 * smoothstep(s, GROWS + 0.2, SHEDS)), smoothstep(s, GROWS - 0.2, GROWS) * Math.exp(-7 * max(0, s - GROWS)))
        u.uGrow.value = GROWTH(s)[0]
      }
      if (before < GOLD && s >= GOLD) { u.uCover.value = 99 }
      if (before < GROWS && s >= GROWS) {
        fish.mesh.visible = false
        ring(pos, 16)
        if (!calm()) shared.uFlash.value = 0.6
        sound.erupt(0.35)
        for (const f of [523, 659, 784, 1047]) sound.chime(f)
      }
      if (s >= GROWS) u.uSince.value = s - GROWS
      // Each pair of legs breaks out with a thud.
      if (s >= GROWS && s < SHEDS) for (const seat of [5.6, 16]) if (GROWTH(before)[0] < seat + 2 && u.uGrow.value >= seat + 2) { sound.thud(0.6); sound.chime(1319) }
      // ——— Then the gold breaks off, from the snout back.
      if (before < SHEDS && s >= SHEDS) { u.uGrow.value = 99; u.uFlakes.value.set(s, BREAKS, 1); sound.chime(1568); sound.chime(2093) }
      if (s >= SHEDS) { const k = (s - SHEDS) / BREAKS; u.uShed.value = k < 1.05 ? lerp(-4, 35, k) : 99; u.uHot.value = 0.14 * max(0, 1 - k) }
      if (before < ROAR && s >= ROAR) { roar(1); ring(pos, 14) }
      if (before < LAUNCH && s >= LAUNCH) { u.uBurst.value = 0; sound.splash(5); sound.thud(1); sea.splash(u.uAt.value, 4); speed = 3 }
      if (s >= LAUNCH) u.uBurst.value = s - LAUNCH

      // ——— It flies.
      if (s >= LAUNCH) {
        aired += dt
        // Whoever moves the mouse a little is only looking on; whoever really pushes takes over.
        const dYaw = angleDiff(look.yaw, lookYaw), dPitch = look.pitch - lookPitch, pushes = abs(hand.ahead) + abs(hand.strafe) > 0.1
        nudge = nudge * Math.exp(-1.5 * dt) + abs(dYaw) + abs(dPitch)
        idle = pushes || abs(dYaw) + abs(dPitch) > 1e-4 ? 0 : idle + dt
        if (!free && s > FLIES && (pushes || nudge > 0.16)) { free = true; look.yaw = camYaw; look.pitch = clamp(camPitch, -0.6, 0.6) }
        if (free && (idle > 18 || aired > LONGEST)) {
          // Nobody there anymore: it goes home, from wherever it is.
          free = false
          on = DOWN
        }
        const want = free ? [look.yaw, look.pitch] : follow()
        if (free) {
          look.yaw -= hand.strafe * 1.15 * dt
          const off = Math.hypot(pos.x - home.x - SUNWARD.x * 60, pos.z - home.z - SUNWARD.z * 60)
          // Out there is only more sea: it bears round.
          if (off > RANGE) { const back = Math.atan2(home.x + SUNWARD.x * 60 - pos.x, home.z + SUNWARD.z * 60 - pos.z); look.yaw += clamp(angleDiff(back, look.yaw), -1, 1) * smoothstep(off, RANGE, RANGE + 60) * 0.9 * dt }
          if (pos.y > SURFACE + CEILING - 12) want[1] = min(want[1], lerp(1, -0.1, smoothstep(pos.y - SURFACE, CEILING - 12, CEILING)))
        }
        // It rides on its own wind over the water, unless it is told to dive.
        const low = pos.y - SURFACE - 1.7, dives = free ? want[1] < -0.36 : on > along.length - 60
        if (!dives) want[1] = max(want[1], -0.9 * clamp(low / 9, 0, 1) - (low < 0 ? low * 0.5 : 0))
        const pace = free ? (hand.fast ? 30 : 16) + 8 * max(0, hand.ahead) - 7 * max(0, -hand.ahead) : PACE(on)[0]
        speed += (pace - speed) * ease(1.1, dt)
        turn += (clamp(angleDiff(want[0], yaw) * 2.4, -1.35, 1.35) - turn) * ease(5, dt)
        tilt += (clamp((clamp(want[1], -1.2, 1.1) - pitch) * 2.4, -1.1, 1.1) - tilt) * ease(5, dt)
        yaw += turn * dt
        pitch += tilt * dt
        bank += (clamp(turn * 0.62, -0.8, 0.8) * (calm() ? 0.4 : 1) - bank) * ease(4, dt)
        heading(yaw, pitch, way)
        pos.addScaledVector(way, speed * dt)
        flown += speed * dt
        lay(pos)
        if (low < 2.2 && (s * 9 | 0) !== (before * 9 | 0)) { behind(4 + 5 * (slot % 3) / 3, a); u.uSkim.value[slot = (slot + 1) % 14].set(a.x, a.z, s, clamp(1.1 - low / 2.2, 0, 1)) }
        if (!free && before < s && on > GATE - 24 && shown < 1) { shown = 1; roar(0.8) }
        if (told === LINES.length && s > FLIES + 0.6) { told++; tell(HINT) }
        lookYaw = look.yaw
        lookPitch = look.pitch
        // Into the water it goes, and the lens after it.
        if (pos.y < SURFACE - 0.6 && !over) {
          over = true
          dive = 0
          blink()
          sea.splash(a.copy(pos).setY(SURFACE), 3.4)
          sound.splash(5)
          sound.deep(3)
        }
      }
      if (s >= STRUCK) {
        const rush = clamp((speed - 9) / 17, 0, 1), roars = smoothstep(held, 0, 0.35) * smoothstep(1.5, 1.2, held)
        u.uRush.value += (rush - u.uRush.value) * ease(2, dt)
        u.uStride.value += dt * (2 + 2.2 * (1 - rush))
        u.uOpen.value += ((roars > 0.01 ? 0.46 + 0.03 * sin(s * 40) : -0.10 + 0.035 * sin(s * 1.7)) - u.uOpen.value) * ease(9, dt)
        // At the top it looks down at whoever is there.
        const stares = smoothstep(s, SHEDS - 0.4, ROAR - 0.3) * (1 - smoothstep(s, LAUNCH - 0.2, LAUNCH + 1))
        u.uTurn.value.set(stares * -0.1 + clamp(turn * 0.35, -0.5, 0.5), stares * -0.22 + clamp(tilt * 0.3, -0.35, 0.35), 0)
        bend()
        if (s >= LAUNCH) {
          swim.pos.copy(pos)
          swim.vel.copy(way).multiplyScalar(min(speed, 13))
          Object.assign(swim, { yaw, pitch, roll: 0 })
        }
      }
      windward.copy(way)
      // From the shots of its own flight to the lens of whoever steers, and back.
      steered += ((free ? 1 : 0) - steered) * ease(1.8, dt)
      const share = clamp(0.25 + 0.5 * quality().specks, 0.4, 1)
      rain.geometry.setDrawRange(0, Math.round(2400 * share))
      skim.geometry.setDrawRange(0, Math.round(1300 * share))
      dust.geometry.setDrawRange(0, Math.round(620 * share))
      parts()
      water.visible = s > LEAVE - 0.3 && u.uBurst.value < 2.2
      spray.visible = water.visible && u.uBurst.value < 0
      rain.visible = u.uBurst.value >= 0 && u.uBurst.value < 4
      ribbon.visible = u.uTrail.value > 0.01
      wind.visible = u.uRush.value > 0.55 && !calm()
      return true
    },
    lens(_, dt) {
      if (above) {
        const narrow = clamp(1.35 / camera.aspect, 1, 1.9)
        if (s < LAUNCH) {
          const [far, round, high, aimed, near] = frame(s), out = 4 + (far - 4) * narrow
          local([out * sin(round), high, -out * cos(round)], home, eye)
          eye.y += 0.1 * sin(s * 2.1)
          local([0, aimed, 0], home, aim).lerp(pos, near)
          // The face is ahead of the neck.
          if (s > GROWS + 1.5) aim.addScaledVector(heading(yaw, pitch, a), 1.2 * near)
          lens.copy(eye)
          sight.copy(aim)
        } else {
          const t = s - LAUNCH, joins = smoothstep(t, 1.9, 4.4)
          // It passes over the lens, which sinks to the water, turns after it and catches up.
          camYaw += angleDiff(free ? look.yaw : yaw, camYaw) * ease(free ? 7 : 3, dt)
          camPitch += ((free ? look.pitch : pitch * 0.7) - camPitch) * ease(free ? 7 : 3, dt)
          // Its way is counted in whole points, so the lens would go by jerks.
          reached += (on - reached) * ease(6, dt)
          const [round, high, far, ahead, lift] = SHOTS(reached), tour = 1 - steered, y = camYaw + PI + round * tour
          const back = lerp(12.5, far, tour) * narrow, up = lerp(4.3, high, tour)
          heading(camYaw, camPitch, way)
          eye.copy(pos).addScaledVector(a.set(sin(y) * cos(camPitch), -sin(camPitch) * cos(round * tour), cos(y) * cos(camPitch)), back).addScaledVector(b.set(0, 1, 0), up)
          aim.copy(pos).addScaledVector(way, lerp(9, ahead, tour)).addScaledVector(b, lerp(0.8, lift, tour))
          if (joins < 1) {
            local([lerp(-1.17, 1.5, smoothstep(t, 0, 1.2)), lerp(12.4, 2.2, smoothstep(t, 0, 1.5)), lerp(-13, -25, smoothstep(t, 0, 1.6))], home, was)
            eye.lerpVectors(was, eye, joins)
            aim.lerpVectors(a.copy(pos), aim, joins)
          }
          // Never into the body: every rib that is too near pushes the lens away.
          for (const rib of u.uSpine.value) { a.set(rib.x, rib.y, rib.z); const near = b.copy(eye).sub(a).length(); if (near < 4.6) eye.addScaledVector(b, (4.6 - near) / near * joins) }
          eye.y = max(eye.y, SURFACE + 0.9)
          lens.lerp(eye, joins < 1 ? 1 : ease(9, dt))
          sight.lerp(aim, ease(joins < 1 ? 12 : 10, dt))
        }
        camera.position.copy(lens)
        camera.lookAt(sight)
        if (s > LAUNCH && !calm()) camera.rotateZ(-bank * 0.22 * smoothstep(s, FLIES, FLIES + 2))
        u.uLook.value.set(0, 0, 0)
      } else if (dive >= UNDER) {
        // Under water it watches from the side, and at the end it glides to its place behind the koi.
        const [x, y, z, tx, ty, tz, near] = BELOW(dive), narrow = clamp(1.35 / camera.aspect, 1, 1.5), back = smoothstep(dive, BURSTS + 0.5, HERE)
        turned.copy(camera.quaternion)
        eye.copy(camera.position)
        local([x, y, z * narrow], HOME, lens)
        local([tx, ty, tz], HOME, sight).lerp(pos, near)
        camera.position.copy(lens)
        camera.lookAt(sight)
        camera.position.lerp(eye, back)
        camera.quaternion.slerp(turned, back)
        return
      }
      aloft.update(camera, { flock: s > FLIES ? flock(dt) : null, along: gliding, bow: s > LAUNCH ? smoothstep(s, LAUNCH + 0.8, LAUNCH + 3) * (1 - smoothstep(s, LAUNCH + 15, LAUNCH + 24)) : 0, wind: smoothstep(s, ROAR, ROAR + 1.2) })
    },
  }
  function between(from, long) { return s > from && s < from + long }
  // What shows its own light only for a while.
  function parts() {
    const since = u.uSince.value
    dust.visible = mesh.visible
    flash.visible = s >= STRUCK && (u.uHot.value > 0.01 || s - u.uRing.value[struck].w < 3)
    rays.visible = since >= 0 && since < 3
    bolt.visible = s - u.uStruck.value < 1
    shell.visible = s - u.uFlakes.value.x < u.uFlakes.value.y + 4
  }
  // ——— Back in the sea. The same way back: the gold runs over it from the tail to the head, it shrinks into the koi it was, and the gold bursts.
  function below(dt, before) {
    const was = dive
    dive += dt
    if (above) {
      upstairs(false)
      // The others stay away until there is a koi again: a dragon scares them, and the sea has time for it.
      for (const part of creatures) part.visible = false
      gather(0)
      for (let i = 0; i < past.length; i++) local(LOOP.getPointAt(max(0, BEGINS - i * GAP) / ROUND).toArray(), HOME, past[i])
      u.uShed.value = 34
      u.uTurn.value.set(0, 0, 0)
      bank = turn = tilt = 0
      sea.burst(past[0])
      sound.deep(4)
    }
    local(LOOP.getPointAt(min(1, SWUM(dive)[0] / ROUND)).toArray(), HOME, pos)
    way.copy(pos).sub(past[0])
    lay(pos)
    const pace = min(17, swim.pos.distanceTo(pos) / max(dt, 1e-3)), far = way.copy(pos).sub(behind(0.6, b)).length()
    if (far > 0.1) { yaw = Math.atan2(way.x, way.z); pitch = Math.asin(clamp(way.y / far, -1, 1)) }
    way.divideScalar(far || 1)
    flown += pace * dt
    // Air streams off the long body.
    if (dive < 3 && (dive * 24 | 0) !== (was * 24 | 0)) sea.bubble(behind((dive * 24 | 0) * 5.3 % 26, a), 5)
    u.uShed.value = lerp(34, -5, clamp((dive - GILDS) / (SHRINKS - GILDS), 0, 1))
    u.uGrow.value = dive < SHRINKS ? 99 : 38 - 42 * clamp((dive - SHRINKS) / (BURSTS - 0.05 - SHRINKS), 0, 1) ** 1.35
    heat(0.25 * smoothstep(dive, GILDS, SHRINKS) + 0.85 * smoothstep(dive, BURSTS - 0.7, BURSTS), smoothstep(dive, BURSTS - 0.2, BURSTS) * Math.exp(-7 * max(0, dive - BURSTS)))
    if (dive < SHRINKS && dive > GILDS && (dive * 8 | 0) !== (was * 8 | 0)) sound.chime(1568 * 0.944 ** (2 * ((dive - GILDS) * 8 | 0)))
    if (dive >= BURSTS) {
      const k = dive - BURSTS
      if (was < BURSTS) {
        for (const part of creatures) part.visible = true
        fish.mesh.visible = true
        u.uFlakes.value.set(s, 0.7, 0.55)
        if (!calm()) shared.uFlash.value = 0.5
        ring(pos, 12)
        ring(pos, 6)
        sea.burst(pos)
        sound.thud(0.8)
        for (const f of [1047, 784, 659, 523]) sound.chime(f)
      }
      u.uSince.value = k
      u.uCover.value = lerp(4.2, -8.4, k / 0.75)
      mesh.visible = k < 0.75
      u.uHot.value = 1.1 * max(0, 1 - k / 0.75)
      fish.mesh.scale.setScalar(lerp(GREW, 1, smoothstep(k, 1.1, 2.1)))
      // Whoever was another fish before is that one again when the last bubbles have gone up.
      if (was < HERE - 0.12 && dive >= HERE - 0.12) sea.burst(pos)
      look.yaw = rig.yaw = yaw
      look.pitch = rig.pitch = lerp(-0.12, pitch, 0.5)
      look.idle = 1
    }
    u.uOpen.value += (-0.1 - u.uOpen.value) * ease(6, dt)
    u.uRush.value += (0.35 - u.uRush.value) * ease(2, dt)
    u.uStride.value += dt * 4
    bend()
    swim.pos.copy(pos)
    swim.vel.copy(way).multiplyScalar(min(pace, 9))
    Object.assign(swim, { yaw, pitch, roll: 0, yawVel: 0, pitchVel: 0, rollVel: 0, leap: 0, effort: 0.5 })
    swim.phase += dt * 11
    rig.air = rig.roll = 0
    parts()
    water.visible = spray.visible = rain.visible = ribbon.visible = wind.visible = false
    return dive < HERE
  }
  // Cranes join whoever flies among the clouds, keep to the left of the dragon, and go their own way when it goes down.
  function flock(dt) {
    const joins = pos.y - SURFACE > 33 && !over
    if (!birds && !joins) return null
    const left = a.set(cos(yaw), 0, -sin(yaw))
    if (!birds) { birds = true; wing.copy(pos).addScaledVector(left, 44).addScaledVector(way, 6).y += 4; gliding.copy(way).multiplyScalar(speed) }
    if (joins) {
      b.copy(pos).addScaledVector(left, 19 + 2 * sin(s * 0.5)).addScaledVector(way, 27 + 3 * sin(s * 0.37)).y += 2.5 + sin(s * 0.6)
      b.sub(wing).multiplyScalar(0.75).clampLength(0, 14).addScaledVector(way, speed)
    } else b.copy(gliding).setLength(13).y = 3
    gliding.lerp(b, ease(1.3, dt))
    wing.addScaledVector(gliding, dt)
    if (!joins && wing.distanceTo(pos) > 190) birds = false
    return birds ? wing : null
  }
}
