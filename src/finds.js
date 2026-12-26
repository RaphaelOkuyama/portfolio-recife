// What there is to find: the bottles with the letters, the keys, and one treasure for each project. One paint for all of them.
import { CircleGeometry, CylinderGeometry, ExtrudeGeometry, FrontSide, LatheGeometry, MathUtils, Mesh, Path, Quaternion, Shape, TorusGeometry, Vector2 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GILT, gouache, PART, PART_IN, SOFT, tones } from './gouache.js'
import { ball, both, cog, curve, lathe, leaf, part, piece, sweep, V } from './shapes.js'
import { random } from './world.js'

const { lerp } = MathUtils
const { PI, sin, cos } = Math
const GLASS = 0, CORK = 1, WAX = 2, ROPE = 3, CRUST = 4, STAR = 5, GOLD = 6, LIGHT = 7, IRON = 8, DIAL = 9, SKY = 10, NEEDLE = 11, PAPER = 12, WOOD = 13, GEM = 14, PLATE = 15, KEY = 16, GEAR = 20, COG = 21, RING = 22, INNER = 23

// ——— The bottle. Its glass is one closed surface: the letter inside and the lights around it are found by the paint, along the line of sight.
// How far out the glass is at each height.
const BODY = curve([[0, -0.71, 0], [0.3, -0.745, 0], [0.42, -0.69, 0], [0.475, -0.54, 0], [0.485, -0.3, 0], [0.46, -0.06, 0], [0.4, 0.13, 0], [0.3, 0.3, 0], [0.21, 0.43, 0], [0.17, 0.56, 0], [0.155, 0.7, 0], [0.152, 0.82, 0]], 22).map((p) => [Math.max(0, p.x), p.y])
const wide = (y) => { const i = BODY.findIndex(([, h], k) => k > 5 && h >= y), [a, b] = [BODY[i - 1], BODY[i]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])) }
const on = (a, y, out = 0) => V(cos(a) * (wide(y) + out), y, sin(a) * (wide(y) + out))
// Sets something that grows along y on the glass.
const seat = (g, a, y) => {
  const out = on(a, y + 0.02).sub(on(a, y - 0.02)).normalize().cross(V(-sin(a), 0, cos(a))), at = on(a, y)
  return g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), out)).translate(at.x, at.y, at.z)
}
function bottle() {
  const turns = Array.from({ length: 48 }, (_, i) => on(i * 0.5, lerp(0.49, 0.68, i / 47), 0.02))
  return [
    part(GLASS, lathe(BODY, 26)),
    part(WAX, lathe([[0.158, 0.77], [0.21, 0.8], [0.226, 0.855], [0.21, 0.92], [0.15, 0.95], [0.126, 0.955]], 20)),
    ...[[0.4, 0.17], [1.9, 0.09], [3.1, 0.2], [4.9, 0.12]].map(([a, long]) => part(WAX, sweep([on(a, 0.81, 0.03), on(a, 0.77, 0.022), on(a, 0.81 - long * 0.7, 0.012), on(a, 0.81 - long, 0.01)], (t) => 0.026 + 0.012 * t, 6, 0, 1, 2))),
    part(CORK, lathe([[0.122, 0.93], [0.132, 1.1], [0.114, 1.135], [0, 1.14]], 16)),
    part(ROPE, sweep(turns, () => 0.021, 5)),
    // One end hangs down with the seal, the other is loose.
    part(ROPE, sweep([0.5, 0.4, 0.3, 0.2, 0.13].map((y) => on(0, y, 0.02)), () => 0.014, 5)), part(ROPE, sweep([on(0.3, 0.5, 0.03), on(0.42, 0.42, 0.06), on(0.4, 0.34, 0.07), on(0.52, 0.27, 0.05)], (t) => 0.017 + 0.008 * t, 5, 0, 1, 1)),
    part(WAX, seat(lathe([[0.1, -0.01], [0.118, 0.012], [0.1, 0.034], [0.082, 0.024], [0, 0.024]], 16), 0, 0.05)),
    ...[[2.1, -0.5, 0.075], [2.42, -0.42, 0.055], [2.16, -0.34, 0.045], [3.9, -0.56, 0.06], [4.12, -0.46, 0.045]].map(([a, y, r]) => part(CRUST, seat(lathe([[r, -0.01], [r * 0.8, r * 0.6], [r * 0.52, r * 1.15], [r * 0.4, r * 1.15], [r * 0.3, r * 0.6], [0, r * 0.5]], 9), a, y))),
    ...[0, 1, 2, 3, 4].map((k) => { const way = PI / 2 + (k / 5) * 2 * PI; return part(STAR, sweep([0, 0.07, 0.13, 0.19].map((s) => on(4.85 + (s * cos(way)) / 0.48, -0.24 + s * sin(way), 0.014)), (t) => lerp(0.052, 0.022, t), 7, 0, 1, 2)) }),
  ]
}

// ——— The key: three loops around a pearl.
const key = () => {
  const bit = new Shape([[0.03, -0.28], [0.36, -0.28], [0.36, -0.38], [0.27, -0.38], [0.27, -0.43], [0.36, -0.43], [0.36, -0.55], [0.25, -0.55], [0.25, -0.6], [0.33, -0.6], [0.33, -0.66], [0.03, -0.66]].reverse().map(([x, y]) => new Vector2(x, y)))
  bit.holes.push(new Path().absarc(0.16, -0.47, 0.055, 0, 2 * PI, true))
  const loops = [0, 1, 2].map((i) => PI / 2 + (i * 2 * PI) / 3)
  return [
    ...loops.map((a) => piece(KEY, new TorusGeometry(0.15, 0.04, 7, 18).translate(cos(a) * 0.2, 0.62 + sin(a) * 0.2, 0))),
    ...loops.map((a) => part(LIGHT, ball(0.05, cos(a) * 0.41, 0.62 + sin(a) * 0.41, 0, 1, 1, 1, 9))),
    piece(KEY, new TorusGeometry(0.37, 0.028, 6, 32).translate(0, 0.62, 0)),
    part(LIGHT, ball(0.115, 0, 0.62, 0, 1, 1, 1, 14)),
    part(KEY, lathe([[0, -0.78], [0.05, -0.77], [0.075, -0.73], [0.05, -0.69], [0.052, -0.2], [0.085, -0.17], [0.085, -0.13], [0.052, -0.1], [0.056, 0.06], [0.12, 0.09], [0.13, 0.13], [0.09, 0.16], [0.11, 0.2], [0.07, 0.24], [0, 0.27]], 14)),
    piece(KEY, new ExtrudeGeometry(bit, { depth: 0.05, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.025)),
  ]
}

// ——— The treasures.
const heart = (k) => new Shape().moveTo(0, -k).bezierCurveTo(k * 0.5, k * -0.5, k * 1.25, 0, k * 1.1, k * 0.55).bezierCurveTo(k, k * 1.05, k * 0.25, k * 1.15, 0, k * 0.5)
  .bezierCurveTo(k * -0.25, k * 1.15, -k, k * 1.05, k * -1.1, k * 0.55).bezierCurveTo(k * -1.25, 0, k * -0.5, k * -0.5, 0, -k)
const slab = (shape, depth, cut, steps) => new ExtrudeGeometry(shape, { depth, bevelSize: cut, bevelThickness: cut, bevelSegments: steps, curveSegments: 10 }).translate(0, 0, -depth / 2)
// The vault of IMACARDIOS: a heart that locks.
const lock = () => [
  piece(IRON, slab(heart(0.47), 0.2, 0.05, 3)), piece(PLATE, slab(heart(0.36), 0.3, 0.014, 1)),
  part(IRON, sweep(curve([[-0.25, 0.3, 0], [-0.26, 0.52, 0], [-0.19, 0.74, 0], [0, 0.83, 0], [0.19, 0.74, 0], [0.26, 0.52, 0], [0.25, 0.3, 0]], 22), () => 0.055, 9)),
  ...both((s) => piece(GOLD, new TorusGeometry(0.095, 0.02, 6, 20).translate(0, -0.08, s * 0.165))),
  ...both((s) => part(LIGHT, ball(0.052, 0, -0.055, s * 0.163, 1, 1, 0.3, 12))), ...both((s) => piece(LIGHT, new CylinderGeometry(0.02, 0.04, 0.1, 8).scale(1, 1, 0.4).translate(0, -0.11, s * 0.163))),
  ...heart(0.42).getSpacedPoints(14).slice(1).flatMap((p) => both((s) => part(GOLD, ball(0.021, p.x, p.y, s * 0.148, 1, 1, 1, 6)))),
]
// The compass of AETHER. Its needle keeps pointing along the trail, however the case turns.
const TILT = 0.75, LID = 0.78
const compass = () => {
  const lid = (g) => g.translate(0, 0, -0.5).rotateX(LID).translate(0, 0.1, -0.5)
  return [
    part(GOLD, lathe([[0, -0.12], [0.36, -0.12], [0.45, -0.08], [0.5, -0.01], [0.5, 0.06], [0.475, 0.092], [0.435, 0.09], [0.425, 0.04]], 36)),
    piece(DIAL, new CircleGeometry(0.43, 36).rotateX(-PI / 2).translate(0, 0.042, 0)),
    part(GOLD, ball(0.035, 0, 0.085, 0, 1, 1, 1, 8)),
    lid(part(GOLD, lathe([[0, -0.05], [0.4, -0.04], [0.48, -0.01], [0.5, 0.03], [0.48, 0.05], [0.44, 0.045], [0.43, 0.01]], 36))), lid(piece(SKY, new CircleGeometry(0.435, 36).rotateX(-PI / 2).translate(0, 0.012, 0))),
    piece(GOLD, new CylinderGeometry(0.032, 0.032, 0.26, 9).rotateZ(PI / 2).translate(0, 0.085, -0.5)), piece(GOLD, new TorusGeometry(0.085, 0.02, 6, 18).rotateX(PI / 2).translate(0, 0, 0.58)),
  ].map((g) => g.rotateX(TILT)).concat(part(NEEDLE, sweep([V(0, 0.08, -0.34), V(0, 0.08, 0), V(0, 0.08, 0.34)], (t) => 0.004 + 0.042 * sin(PI * t), 4)))
}
// The stubborn gear of PredictIQ, and the small one that has to follow it.
const TEETH = [12, 7], ASIDE = -0.62, REACH = 0.79
const gears = () => [
  piece(GEAR, cog(TEETH[0], 0.56, 0.44, 0.13, 5, 0.014).translate(0, 0, -0.065)), piece(COG, cog(TEETH[1], 0.352, 0.23, 0.1, 0, 0.012).translate(0, 0, -0.05)),
  ...both((s) => part(GEAR, lathe([[0.2, 0], [0.2, 0.03], [0.17, 0.05], [0.13, 0.05], [0.12, 0.02]], 18).rotateX(s * PI / 2).translate(0, 0, s * 0.075))),
  ...[0, 1, 2, 3, 4].flatMap((k) => both((s) => piece(GEAR, new CylinderGeometry(0.026, 0.026, 0.05, 6).rotateX(PI / 2).translate(cos(k * 1.2566 + 0.63) * 0.33, sin(k * 1.2566 + 0.63) * 0.33, s * 0.08)))),
  part(LIGHT, ball(0.125, 0, 0, 0, 1, 1, 1, 14)), part(GOLD, ball(0.09, cos(ASIDE) * REACH, sin(ASIDE) * REACH, 0, 1, 1, 0.95, 12)),
]
// The scroll of Dungeon.exe: eight lines, one for each language that runs in it.
const scroll = () => {
  const pos = [], index = [], U = 6, S = 14, rand = random(77), torn = Array.from({ length: S + 1 }, () => [rand() * 0.03, rand() * 0.03])
  for (let i = 0; i <= S; i++) for (let j = 0; j <= U; j++) {
    const y = lerp(0.62, -0.62, i / S), x = lerp(-0.4 + torn[i][0], 0.4 - torn[i][1], j / U)
    pos.push(x, y, 0.045 * sin(y * 5) + 0.03 * cos(x * 4) + 0.07)
    if (i < S && j < U) { const a = i * (U + 1) + j; index.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2) }
  }
  const across = (kind, r, long, y, n = 14) => piece(kind, new CylinderGeometry(r, r, long, n).rotateZ(PI / 2).translate(0, y, 0))
  return [
    part(PAPER, leaf(pos, pos.filter((_, i) => i % 3 === 1), index)),
    ...both((s) => across(PAPER, 0.105, 0.8, s * 0.66, 16)), ...both((s) => across(WOOD, 0.045, 1.06, s * 0.66, 9)),
    ...both((s) => both((k) => part(GOLD, lathe([[0, -0.05], [0.075, -0.045], [0.08, -0.01], [0.045, 0.01], [0.065, 0.05], [0.06, 0.09], [0.02, 0.12], [0.028, 0.145], [0, 0.17]], 12).rotateZ(-k * PI / 2).translate(k * 0.5, s * 0.66, 0)))).flat(),
    part(ROPE, sweep([V(0.16, -0.58, 0.11), V(0.17, -0.72, 0.15), V(0.2, -0.86, 0.13)], () => 0.016, 5)), part(WAX, lathe([[0, -0.02], [0.08, -0.018], [0.095, 0], [0.08, 0.02], [0.065, 0.012], [0, 0.012]], 14).rotateX(PI / 2).translate(0.2, -0.92, 0.13)),
  ]
}
// The stone of light of the apartment: eight panes, one for each version of its light.
const PANES = [[0, -0.52], [0.3, -0.14], [0.36, 0.02], [0.27, 0.26], [0, 0.5]]
const stone = () => {
  const gem = new LatheGeometry(PANES.map(([x, y]) => new Vector2(x, y)), 8).toNonIndexed()
  gem.computeVertexNormals()
  return [
    piece(GEM, gem),
    piece(RING, new TorusGeometry(0.66, 0.03, 7, 44)), piece(INNER, new TorusGeometry(0.57, 0.022, 6, 40)),
    ...both((s) => part(GOLD, lathe([[0.1, 0], [0.055, 0.07], [0.03, 0.12], [0.05, 0.15], [0, 0.18]], 10).rotateX(s > 0 ? 0 : PI).translate(0, s * 0.4, 0))),
  ]
}

const turn = (a, plane) => `{ float c = cos(${a}), s = sin(${a}); mat2 m = mat2(c, s, -s, c); p.${plane} = m * p.${plane}; n.${plane} = m * n.${plane}; }`
const material = gouache({
  side: FrontSide,
  defines: { CARVED: '' },
  // vEye: where the lens is, as the thing sees it.
  vertexHead: `${PART.vertexHead} varying vec3 vEye, vLocal;`,
  move: `${PART.move}
    vLocal = n;
    vEye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix) / dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
    if (aPart == ${NEEDLE}.0) {
      float a = 3.1416 + atan(modelMatrix[0].z, modelMatrix[0].x) + 0.1 * sin(uTime * 3.1) * sin(uTime * 0.6);
      ${turn('-a', 'xz')} ${turn(TILT.toFixed(3), 'yz')}
    } else if (aPart > 19.5) {
      // The gear holds still, leans back, and only then gives in, one tooth at a time.
      float k = fract(uTime * 0.55), a = (floor(uTime * 0.55) + smoothstep(0.62, 0.8, k) - 0.16 * smoothstep(0.2, 0.55, k) * (1.0 - smoothstep(0.62, 0.7, k))) * ${((2 * PI) / TEETH[0]).toFixed(5)};
      if (aPart < 20.5) ${turn('a', 'xy')}
      else if (aPart < 21.5) {
        a = ${(ASIDE + PI + (ASIDE * TEETH[0]) / TEETH[1] - PI / TEETH[1]).toFixed(5)} - a * ${(TEETH[0] / TEETH[1]).toFixed(5)};
        ${turn('a', 'xy')}
        p.xy += vec2(${(cos(ASIDE) * REACH).toFixed(4)}, ${(sin(ASIDE) * REACH).toFixed(4)});
      } else if (aPart < 22.5) ${turn('uTime * 0.45', 'yz')}
      else { ${turn('uTime * 0.7', 'yz')} ${turn('0.9', 'xy')} }
    }`,
  fixed: {
    uGold: tones('bronze'), uPaper: tones('flesh'), uChalk: tones('foam'), uInk: tones('ink'), uRuby: tones('ruby'), uCoral: tones('coral'), uIron: tones('iron'), uMoss: tones('moss'), uSkin: tones('skin'), uWood: tones('wood'),
    uTongue: { value: ['coral', 'yellow', 'lime', 'mint', 'lagoon', 'azure', 'purple', 'anemone'].map((name) => tones(name).value[1]) },
    uHour: { value: ['anemone', 'yellow', 'peach', 'coral', 'purple', 'azure', 'lagoon', 'mint'].map((name) => tones(name).value[1]) },
  },
  head: /* glsl */ `${PART_IN} ${SOFT} ${GILT}
    varying vec3 vEye, vLocal;
    // The letter, rolled up and tied with a ribbon. w: 1 where the line of sight meets it.
    vec4 letter(vec3 o, vec3 d) {
      o.x -= o.y * 0.16 + 0.03; d.x -= d.y * 0.16;
      float a = dot(d.xz, d.xz) + 1e-4, b = dot(o.xz, d.xz), h = b * b - a * (dot(o.xz, o.xz) - 0.031), side = clamp(h / fwidth(h), 0.0, 1.0);
      if (h < 0.0) return vec4(0.0);
      vec3 q = o + d * (-b - sqrt(h)) / a;
      if (q.y > 0.2 && d.y < 0.0) {
        q = o + d * (0.2 - o.y) / d.y;
        float r = length(q.xz);
        return vec4(mix(uPaper[1] * 0.6, uChalk[1], smoothstep(0.1, 0.5, fract(r * 24.0 - atan(q.z, q.x) / 6.2832))), 1.0 - smoothstep(0.174, 0.179, r));
      }
      float turn = atan(q.z, q.x), round = max(0.0, dot(normalize(q.xz), -normalize(d.xz))), row = q.y * 19.0;
      vec3 c = mix(soft3(uPaper, 0.4 + 0.6 * round), uChalk[1], 0.35 * round);
      float ink = edge(0.5, noise(vec3(turn * 9.0, floor(row) * 3.0, 3.0))) * step(0.3, fract(row)) * step(fract(row), 0.62) * step(0.1, abs(q.y + 0.2));
      c = mix(c, uInk[1], ink * 0.6);
      return vec4(mix(soft3(uCoral, 0.25 + 0.6 * round), c, edge(0.045, abs(q.y + 0.2))), side * smoothstep(-0.645, -0.635, q.y) * step(q.y, 0.21));
    }
    // Tiny lights that live in the bottle.
    float lights(vec3 o, vec3 d) {
      float s = 0.0;
      for (int i = 0; i < 7; i++) {
        float k = float(i);
        vec3 off = cross(d, vec3(sin(uTime * (0.3 + 0.05 * k) + k * 2.1) * 0.32, -0.26 + 0.34 * sin(uTime * 0.23 + k * 1.7), cos(uTime * (0.26 + 0.04 * k) + k * 3.3) * 0.32) - o);
        s += exp(-dot(off, off) * 2400.0) * (0.6 + 0.4 * sin(uTime * 3.0 + k * 5.0));
      }
      return s;
    }
    // One of four rays of a star: 1 on its light half, -1 on its dark half.
    float ray(float a, float r, float far) {
      float off = (fract(a / 1.5708 + 0.5) - 0.5) * 1.5708, u = r * cos(off), v = r * sin(off);
      return (1.0 - smoothstep(-0.004, 0.004, abs(v) - min((far - u) * 0.24, u))) * sign(v);
    }`,
  paint: /* glsl */ `
    vec3 eye = normalize(cameraPosition - vWorld);
    float facing = max(0.0, dot(N, eye)), gleam = max(0.0, dot(N, normalize(uSun + eye))), lit = 0.4 + 0.6 * uSunny;
    light += 0.06;
    if (vPart == ${GLASS}.0) {
      vec3 into = refract(normalize(vObj - vEye), normalize(vLocal), 0.87), past = refract(-eye, N, 0.8);
      // The sea behind it, upside down as in every bottle, and greener where the glass is thicker.
      col = waterColor(normalize(vec3(past.x, 0.15 - past.y, past.z))) * mix(vec3(0.92, 1.16, 1.02), vec3(0.10, 0.42, 0.34), pow(1.0 - facing, 1.5));
      vec4 paper = letter(vObj, into);
      col = mix(col, paper.rgb * (0.35 + 0.6 * light) * vec3(0.90, 1.0, 0.93), paper.a);
      // Bubbles that were caught when it was blown.
      vec3 q = vObj * 13.0, id = floor(q);
      col += 0.14 * (1.0 - edge(0.13, length(fract(q) - 0.5))) * step(0.86, hash(id));
      // Sand and moss below, where it once lay.
      col = mix(col, soft3(uMoss, light), edge(0.62, noise(vObj * 5.0) * 0.55 - vObj.y * 0.62 - 0.02));
      col += uWater[2] * pow(1.0 - facing, 4.0) * 0.45 + vec3(0.95, 1.0, 0.97) * (pow(gleam, 70.0) * 0.85 + pow(gleam, 9.0) * 0.13) * lit;
      glow = uPlankton * lights(vObj, into) * (0.35 + 0.85 * NIGHT) + paper.rgb * paper.a * (0.10 + 0.34 * NIGHT) + col * 0.08 + uPlankton * pow(1.0 - facing, 3.0) * 0.3 * NIGHT;
    } else if (vPart == ${GOLD}.0 || vPart == ${KEY}.0 || vPart == ${PLATE}.0 || vPart > 21.5) {
      float cut = 0.0;
      if (vPart == ${PLATE}.0) {
        // A heartbeat, engraved.
        float x = vObj.x + 0.12, wave = 0.09 + 0.15 * exp(-x * x * 1600.0) - 0.06 * exp(-(x - 0.045) * (x - 0.045) * 1800.0) + 0.03 * exp(-(x - 0.2) * (x - 0.2) * 300.0);
        cut = (1.0 - smoothstep(0.006, 0.013, abs(vObj.y - wave) / (1.0 + 9.0 * step(abs(x - 0.01), 0.055)))) * step(0.9, abs(vLocal.z)) * step(abs(vObj.x), 0.3);
      }
      col = gilt(uGold, N, eye, light + 0.1, 1.0, -0.4 * cut, 0.0);
      glow = vPart == ${KEY}.0 ? col * (0.32 + 0.12 * sin(uTime * 2.2)) : col * 0.12;
    } else if (vPart == ${LIGHT}.0) {
      col = uPlankton;
      glow = uPlankton * (0.55 + 0.25 * sin(uTime * 2.2 + vObj.x * 3.0));
    } else if (vPart == ${GEAR}.0 || vPart == ${COG}.0) {
      // Bronze that has gone green, but not where the teeth rub.
      float r = length(vObj.xy), rust = noise(vObj * 6.0) * 0.7 + noise(vObj * 15.0) * 0.3 + (vPart == ${GEAR}.0 ? smoothstep(0.5, 0.36, r) : smoothstep(0.3, 0.2, r)) * 0.14;
      col = mix(gilt(uGold, N, eye, light, 0.9, -0.1, 0.0), soft3(uSkin, light + (noise(vObj * 30.0) - 0.5) * 0.2), edge(0.58, rust));
      glow = col * 0.1;
    } else if (vPart == ${DIAL}.0) {
      vec2 q = vec2(vObj.x, dot(vObj.yz, vec2(${(-sin(TILT)).toFixed(4)}, ${cos(TILT).toFixed(4)})));
      float r = length(q), a = atan(q.x, -q.y), small = ray(a + 0.7854, r, 0.2), big = ray(a, r, 0.31);
      col = mix(soft3(uPaper, light + 0.1), uChalk[1], 0.5);
      if (small != 0.0) col = mix(col, small > 0.0 ? uGold[1] : uInk[1], abs(small));
      if (big != 0.0) col = mix(col, big > 0.0 ? uCoral[1] : uInk[1], abs(big));
      col = mix(col, uInk[1], (1.0 - smoothstep(0.003, 0.007, abs(fract(a / 0.19635 + 0.5) - 0.5) * 0.19635 * r)) * step(0.34, r) * step(r, 0.375));
      col = mix(col, uInk[0], edge(0.385, r)) * (0.75 + 0.35 * light);
      glow = col * 0.16;
    } else if (vPart == ${SKY}.0) {
      // The night of the southern half of the world, with its cross.
      vec2 h = vec2(dot(vObj.yz, vec2(${cos(TILT).toFixed(4)}, ${sin(TILT).toFixed(4)})) - 0.1, dot(vObj.yz, vec2(${(-sin(TILT)).toFixed(4)}, ${cos(TILT).toFixed(4)})) + 0.5);
      vec2 q = vec2(vObj.x, dot(h, vec2(${(-sin(LID)).toFixed(4)}, ${cos(LID).toFixed(4)})) + 0.5), cell = q * 15.0;
      const vec3 CROSS[5] = vec3[5](vec3(0.0, -0.21, 0.026), vec3(0.03, 0.2, 0.032), vec3(-0.15, 0.02, 0.028), vec3(0.14, -0.05, 0.02), vec3(0.07, 0.06, 0.012));
      float star = (1.0 - edge(0.05 + 0.13 * hash(vec3(floor(cell), 2.0)), length(fract(cell) - 0.5))) * step(0.68, hash(vec3(floor(cell), 1.0))) * 0.6;
      for (int i = 0; i < 5; i++) { vec2 d = abs(q - CROSS[i].xy); star = max(star, 1.0 - smoothstep(0.55, 1.0, (sqrt(d.x) + sqrt(d.y)) * (sqrt(d.x) + sqrt(d.y)) / (CROSS[i].z * 2.4))); }
      float line = min(abs(q.x - (q.y + 0.21) * 0.073), abs(q.y + 0.05 + (q.x - 0.14) * 0.24)) + step(0.2, abs(q.y)) + step(0.15, abs(q.x));
      col = mix(vec3(0.015, 0.04, 0.16), vec3(0.05, 0.14, 0.36), light + (noise(vec3(q * 7.0, 2.0)) - 0.5) * 0.6);
      col = mix(col, uGold[2], max(star, 0.4 * (1.0 - smoothstep(0.002, 0.006, line))));
      glow = vec3(1.0, 0.86, 0.55) * star * (0.45 + 0.35 * sin(uTime * 2.0 + q.x * 40.0) * step(star, 0.62)) + col * 0.1;
    } else if (vPart == ${NEEDLE}.0) {
      col = mix(soft3(uCoral, light + 0.15), uChalk[2], step(0.5, vGrow));
      glow = col * 0.3;
    } else if (vPart == ${PAPER}.0) {
      vec2 q = vec2(vLocal.z < 0.0 ? -vObj.x : vObj.x, vObj.y);
      float fibre = noise(vec3(q * vec2(9.0, 26.0), 1.0)), row = floor((0.5 - q.y) / 0.125), y = fract((0.5 - q.y) / 0.125) * 7.0 - 1.0;
      col = mix(soft3(uPaper, light + 0.12 + (fibre - 0.5) * 0.2), uChalk[1], 0.18);
      // Old paper is darker along its edges.
      col *= mix(1.0, 0.72, smoothstep(0.31, 0.42, abs(q.x) + (fibre - 0.5) * 0.08));
      if (row > -0.5 && row < 7.5 && abs(vObj.y) < 0.52) {
        // Indented like code. Each language lights up when its turn comes.
        float x = (q.x + 0.31 - floor(hash(vec3(row, 3.0, 1.0)) * 3.0) * 0.07 * step(0.5, row) * step(row, 6.5)) / 0.052, sign1 = floor(x), far = 5.0 + floor(5.0 * hash(vec3(row, 5.0, 2.0)));
        vec2 at = vec2(floor(fract(x) * 4.0), floor(y));
        float ink = step(0.42, hash(vec3(at + sign1 * vec2(7.0, 3.0), row + 20.0))) * step(at.x, 2.5) * step(-0.5, at.y) * step(at.y, 4.5);
        ink = mix(ink, 0.4, smoothstep(0.3, 0.9, fwidth(q.y) / 0.0179)) * step(0.0, x) * step(sign1, far) * step(0.14, hash(vec3(sign1, row, 8.0)));
        float turn = fract(uTime * 0.1 - row / 8.0), on = smoothstep(0.0, 0.03, turn) * (1.0 - smoothstep(0.14, 0.5, turn));
        vec3 tongue = uTongue[int(row)];
        col = mix(col, tongue * (0.42 + 0.5 * on), ink * 0.92);
        glow = tongue * ink * (0.12 + 0.75 * on);
      }
      glow += col * 0.14;
    } else if (vPart == ${GEM}.0) {
      // Eight panes held by lead. The light goes round them, hour after hour.
      float a = atan(vObj.x, vObj.z) / 0.7854 + 8.0, f = fract(a), seam = min(f, 1.0 - f) * 0.7854 * length(vObj.xz);
      ${PANES.slice(1, -1).map(([, y]) => `seam = min(seam, abs(vObj.y - ${y.toFixed(3)}));`).join(' ')}
      vec3 pane = uHour[int(mod(floor(a), 8.0))];
      float fire = noise(reflect(-eye, N) * 3.0 + floor(a)) * 0.7 + facing * 0.35, wave = pow(max(0.0, cos((a - uTime * 0.7) * 0.7854)), 4.0), lead = 1.0 - edge(0.012, seam);
      pane *= pane * 0.5 + 0.62;
      col = mix(mix(pane * 0.35, mix(pane, vec3(1.0), 0.16), fire), uIron[1], lead) + pow(gleam, 40.0) * 0.6 * lit;
      glow = pane * (0.28 + 0.5 * wave) * (0.5 + 0.7 * fire) * (1.0 - lead);
    } else if (vPart == ${WAX}.0) {
      col = soft3(uRuby, light + (noise(vObj * 16.0) - 0.5) * 0.12) + vec3(1.0, 0.9, 0.86) * (pow(gleam, 16.0) * 0.28 + pow(gleam, 80.0) * 0.4) * lit;
      glow = col * 0.14;
    } else {
      vec3 at = vObj * 30.0;
      if (vPart == ${CORK}.0) col = soft3(uPaper, light - 0.14 - 0.35 * edge(0.62, noise(vObj * vec3(26.0, 14.0, 26.0))));
      else if (vPart == ${ROPE}.0) col = soft3(uPaper, light - 0.08 + 0.2 * sin(vGrow * 240.0 + dot(vLocal, vec3(3.0, 5.0, 3.0))));
      else if (vPart == ${CRUST}.0) col = soft3(uChalk, light - 0.12 + (noise(vObj * vec3(34.0, 12.0, 34.0)) - 0.5) * 0.4);
      else if (vPart == ${STAR}.0) col = mix(soft3(uCoral, light), uChalk[1], (1.0 - edge(0.2, length(fract(at) - 0.5))) * step(0.35, hash(floor(at))));
      else if (vPart == ${WOOD}.0) col = soft3(uWood, light + (noise(vObj * vec3(5.0, 40.0, 40.0)) - 0.5) * 0.35);
      else col = mix(soft3(uIron, light), soft3(uWood, light), edge(0.62, noise(vObj * 7.0) * 0.75 + noise(vObj * 21.0) * 0.25)) + vec3(0.8, 0.95, 1.0) * pow(gleam, 24.0) * 0.4 * lit;
      glow = col * 0.1;
    }
  `,
})
// The same shape serves every bottle and every key.
const shapes = new Map()
const find = (make, more) => {
  if (!shapes.has(make)) shapes.set(make, mergeGeometries(make()))
  return Object.assign(new Mesh(shapes.get(make), material), { userData: { ...more } })
}
export const createBottle = () => find(bottle, { folds: true })
export const createKey = () => find(key, { noShade: true })
export const FINDS = { cadeado: () => find(lock), bussola: () => find(compass), engrenagem: () => find(gears), pergaminho: () => find(scroll), vitral: () => find(stone) }
