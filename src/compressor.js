// The machine of PredictIQ: the air compressor of a metro train, still turning at the end of the cave, and the box that listens to it.
// It looks toward +z. Its tank lies along x; the deck over it carries the motor, the pump and the two towers that dry the air in turns.
import { CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, FrontSide, Mesh, PlaneGeometry, Shape, SphereGeometry, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GILT, gouache, PART, PART_IN, SOFT, tones } from './gouache.js'
import { block, both, lathe, piece, sweep, V } from './shapes.js'
import { random } from './world.js'

const ENAMEL = 0, IRON = 1, BRASS = 2, STEEL = 3, DIAL = 4, WIRE = 5, SCREEN = 6, RUBBER = 7, WHEEL = 8, BELT = 9, LIGHT = 10, GLASS = 11, CREAM = 12, SHELL = 13
const { PI, sin, cos } = Math
// Middle of the crank, of the motor, of the big dial and of the screen; how big the wheels, the dial and the screen are.
const CRANK = [0.34, 0.42], MOTOR = [-0.95, 0.38], DIALS = [[-0.12, -0.7, 0.36], [0.56, -0.62, 0.17], [0.98, -0.62, 0.17]], FACE = [-1.03, -0.6, 0.29, 0.17], BIG = 0.46, SMALL = 0.17, TURN = 1.6
const vec = (...v) => `vec${v.length}(${v.map((x) => x.toFixed(4))})`

const material = (belt) => gouache({
  side: FrontSide,
  defines: { CARVED: '' },
  vertexHead: PART.vertexHead,
  move: `${PART.move}
    if (aPart == ${WHEEL}.0) {
      float a = uTime * ${TURN.toFixed(2)};
      mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
      vec2 hub = p.x < ${((CRANK[0] + MOTOR[0]) / 2).toFixed(3)} ? ${vec(...MOTOR)} : ${vec(...CRANK)};
      if (hub.x < 0.0) turn = mat2(cos(a * ${(BIG / SMALL).toFixed(3)}), sin(a * ${(BIG / SMALL).toFixed(3)}), -sin(a * ${(BIG / SMALL).toFixed(3)}), cos(a * ${(BIG / SMALL).toFixed(3)}));
      p.xy = hub + turn * (p.xy - hub);
      n.xy = turn * n.xy;
    }`,
  fixed: { uTeal: tones('lagoon'), uIron: tones('iron'), uCopper: tones('shell'), uGold: tones('bronze'), uSteel: tones('stone'), uCream: tones('foam'), uRed: tones('coral'), uMoss: tones('moss'), uInk: tones('ink') },
  head: `${PART_IN} ${SOFT} ${GILT}
    float bar(vec2 q, vec2 from, vec2 to) { vec2 d = to - from; return length(q - from - d * clamp(dot(q - from, d) / dot(d, d), 0.0, 1.0)); }
    // The number of the train, sprayed through a stencil: 042.
    float number(vec2 q) {
      vec2 a = vec2(0.0, 0.5), b = vec2(0.0, -0.5), l = vec2(-0.27, 0.0), r = vec2(0.27, 0.0);
      float zero = abs(length(vec2(q.x + 1.0, max(abs(q.y) - 0.23, 0.0))) - 0.27);
      float four = min(min(bar(q, a + r * 0.3, l + vec2(0.0, -0.15)), bar(q, l + vec2(0.0, -0.15), r + vec2(0.06, -0.15))), bar(q, r * 0.45 + vec2(0.0, 0.12), b + r * 0.45));
      vec2 p = q - vec2(1.0, 0.0);
      float two = min(p.y > 0.12 || p.x < -0.1 && p.y > 0.0 ? abs(length(p - vec2(0.0, 0.23)) - 0.27) : 9.0, min(bar(p, vec2(0.21, 0.07), b + l), bar(p, b + l, b + r)));
      return (1.0 - edge(0.075, min(zero, min(four, two)))) * edge(0.022, abs(q.x + 1.0)) * edge(0.022, abs(p.x));
    }`,
  paint: /* glsl */ `
    int kind = int(vPart);
    vec3 eye = normalize(cameraPosition - vWorld);
    float gleam = max(0.0, dot(N, normalize(uSun + eye))), old = noise(vObj * 4.0) * 0.5 + noise(vObj * 15.0) * 0.5, rust = edge(0.68, old);
    light += 0.12 * max(0.0, dot(N, eye));
    // The signal that runs from each sensor to the box: mint while all is well.
    vec3 sign = vec3(0.30, 1.0, 0.72);
    if (kind == ${ENAMEL} || kind == ${CREAM}) {
      vec3 coat = kind == ${CREAM} ? soft3(uCream, light) * 0.92 : soft3(uTeal, light + 0.05);
      vec2 q = vec2(vObj.x - 0.54, atan(vObj.y + 0.72, vObj.z) * 0.62 + 0.21) / 0.17;
      if (kind == ${ENAMEL} && vObj.z > 0.3 && abs(q.x) < 1.6 && abs(q.y) < 0.8) coat = mix(coat, soft3(uCream, light), number(q) * 0.9 * step(old, 0.62));
      col = mix(coat, coat * 1.25 + 0.03, edge(0.64, old)) + 0.22 * pow(gleam, 26.0);
      col = mix(col, soft3(uCopper, light - 0.05), rust);
    } else if (kind == ${IRON}) {
      col = soft3(uIron, light + 0.14 + (noise(vObj * 31.0) + noise(vObj * 13.0) - 1.0) * 0.05) + 0.2 * pow(gleam, 20.0);
      col = mix(col, soft3(uCopper, light - 0.1), rust * 0.8);
    } else if (kind == ${BRASS}) col = vObj.y > 0.9 || vObj.x > 1.0 ? gilt(uCopper, N, eye, light + 0.12, 1.0, 0.0, 0.0) : gilt(uGold, N, eye, light + 0.12, 1.0, 0.0, 0.0);
    else if (kind == ${STEEL}) col = gilt(uSteel, N, eye, light, 0.92, 0.0, rust * 0.8);
    else if (kind == ${WHEEL}) {
      float r = length(vObj.xy - (vObj.x < ${((CRANK[0] + MOTOR[0]) / 2).toFixed(3)} ? ${vec(...MOTOR)} : ${vec(...CRANK)}));
      col = r > ${(BIG - 0.045).toFixed(3)} || vObj.x < ${((CRANK[0] + MOTOR[0]) / 2).toFixed(3)} ? gilt(uSteel, N, eye, light, 0.95, 0.0, 0.0) : mix(soft3(uRed, light + 0.05) + 0.2 * pow(gleam, 26.0), soft3(uIron, light), rust);
    } else if (kind == ${DIAL}) {
      vec3 at = vObj.x < 0.3 ? ${vec(...DIALS[0])} : vObj.x < 0.77 ? ${vec(...DIALS[1])} : ${vec(...DIALS[2])};
      vec2 q = (vObj.xy - at.xy) / at.z;
      float r = length(q), a = atan(q.x, q.y), turn = a / 2.3, step1 = abs(fract(turn * 5.0) - 0.5);
      float tick = edge(0.45, step1) * step(0.62, r) + edge(0.47, abs(fract(turn * 25.0) - 0.5)) * step(0.74, r);
      col = soft3(uCream, light + 0.2);
      col = mix(col, turn > 0.62 ? uRed[1] : turn > 0.3 ? vec3(0.95, 0.62, 0.12) : uTeal[1], edge(0.84, r) * (1.0 - edge(0.93, r)) * step(abs(turn), 1.0));
      col = mix(col, uInk[0], min(1.0, tick) * step(abs(turn), 1.02) * (1.0 - edge(0.84, r)));
      glow = col * 0.3;
    } else if (kind == ${SCREEN}) {
      // Pressure that builds up and drops, over and over. Now and then something is off, and it is seen before it breaks.
      vec2 q = (vObj.xy - ${vec(FACE[0], FACE[1])}) / ${vec(FACE[2], FACE[3])};
      float x = q.x * 1.3 + uTime * 0.32, cycle = fract(x), off = smoothstep(0.25, 0.75, sin(x * 0.55 + 1.0) * 1.6 - 0.75);
      float v = -0.42 + 0.85 * mix(smoothstep(0.0, 0.7, cycle), 0.0, smoothstep(0.7, 0.86, cycle)) * (1.0 - 0.35 * off) + off * 0.32 * (noise(vec3(x * 14.0, 1.0, 1.0)) - 0.5);
      float line = 1.0 - smoothstep(0.03, 0.10, abs(q.y - v)), net = max(edge(0.47, abs(fract(q.x * 4.0) - 0.5)), edge(0.46, abs(fract(q.y * 2.5) - 0.5)));
      vec3 tone = mix(sign, vec3(1.0, 0.34, 0.24), off);
      col = vec3(0.004, 0.03, 0.045);
      glow = tone * (line * 1.1 + net * 0.05 + 0.03 + 0.10 * off * step(q.y, v)) + tone * 0.9 * (1.0 - edge(0.09, length((q - vec2(0.9, v)) * vec2(1.7, 1.0)))) * step(0.8, q.x);
    } else if (kind == ${WIRE}) {
      col = soft3(uInk, light + 0.1);
      glow = sign * 0.9 * pow(max(0.0, cos(6.2832 * (vGrow * 1.5 - uTime * 0.45))), 60.0);
    } else if (kind == ${LIGHT}) {
      // One after the other; the two towers, past 1, take turns.
      float on = vGrow > 1.0 ? smoothstep(0.42, 0.5, abs(fract(uTime / 9.0 + (vGrow > 1.5 ? 0.5 : 0.0)) - 0.5) + 0.21) : pow(max(0.0, cos(6.2832 * (vGrow - uTime * 0.3))), 14.0);
      col = sign * 0.5;
      glow = sign * (0.12 + 1.1 * on);
    } else if (kind == ${BELT}) {
      float notch = edge(0.36, abs(fract(vGrow * 44.0 - uTime * ${((TURN * BIG * 44) / belt).toFixed(4)}) - 0.5));
      col = soft3(uInk, light + 0.05 + notch * 0.35);
    } else if (kind == ${GLASS}) {
      col = vec3(0.95, 0.55, 0.12) * (0.4 + 0.6 * light) + pow(gleam, 40.0);
      glow = vec3(0.9, 0.45, 0.08) * 0.25;
    } else col = kind == ${SHELL} ? soft3(uCream, light) : soft3(uInk, light - 0.05);
    if (kind != ${SCREEN} && kind != ${LIGHT} && kind != ${DIAL}) {
      col = mix(col, threeTones(uMoss, light), edge(0.78, noise(vObj * 1.7 + 3.0) * 0.62 + N.y * 0.24 - 0.06 * vObj.y));
      glow += col * 0.13;
    }
  `,
})

const rod = (id, r, h, [x, y, z], axis = 'y', n = 20, r2 = r) => { const g = new CylinderGeometry(r2, r, h, n); if (axis === 'x') g.rotateZ(-PI / 2); if (axis === 'z') g.rotateX(PI / 2); return piece(id, g.translate(x, y, z)) }
const ring = (id, r, thick, [x, y, z], axis = 'y', n = 30) => { const g = new TorusGeometry(r, thick, 6, n); if (axis === 'x') g.rotateY(PI / 2); if (axis === 'y') g.rotateX(PI / 2); return piece(id, g.translate(x, y, z)) }
const bolt = (x, y, z, axis) => rod(STEEL, 0.026, 0.035, [x, y, z], axis, 6)
// Sets the number a part carries: which sensor it is, or how far along the belt.
const carry = (g, v) => { g.attributes.aGrow.array.fill(v); return g }

// A pipe through some points, with a flange and its bolts at each end.
function pipe(points, r, id = BRASS, flanges = true) {
  const line = new CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal'), n = points.length * 5, parts = [piece(id, sweep(line.getPoints(n), () => r, 10))]
  if (flanges) for (const t of [0, 1]) {
    const way = line.getTangent(t), at = line.getPoint(t), look = V(0, 0, 0).add(way), disc = [new CylinderGeometry(r * 2, r * 2, r * 0.7, 18), ...[0, 1, 2, 3].map((i) => new CylinderGeometry(r * 0.32, r * 0.32, r * 1.3, 6).translate(cos(i * PI / 2) * r * 1.5, 0, sin(i * PI / 2) * r * 1.5))]
    // Cylinders stand along y: turn them to lie along the pipe.
    for (const g of disc) parts.push(piece(id, g.rotateX(PI / 2).lookAt(look).translate(at.x, at.y, at.z)))
  }
  return parts
}
// One cylinder of the pump with its fins and its head, leaning to a side.
function cylinder(s, wide) {
  const parts = [rod(STEEL, wide * 0.8, 0.62, [0, 0.5, 0])]
  for (let i = 0; i < 9; i++) parts.push(rod(STEEL, wide * 1.45, 0.02, [0, 0.33 + i * 0.05, 0], 'y', 26))
  parts.push(piece(ENAMEL, block(wide * 2.1, 0.13, wide * 2.1, 0, 0.84, 0, 0.03)))
  for (let i = -2; i <= 2; i++) parts.push(piece(ENAMEL, block(wide * 1.7, 0.07, 0.03, 0, 0.93, i * wide * 0.36, 0.008)))
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(bolt(x * wide * 0.86, 0.92, z * wide * 0.86))
  return parts.map((g) => g.rotateZ(-s * 0.7).translate(CRANK[0], CRANK[1], -0.12))
}
// The far end of a thing on a cylinder, up its axis and to its side, in the space of the machine.
const over = (s, up, side = 0) => [CRANK[0] + s * sin(0.7) * up + cos(0.7) * side, CRANK[1] + cos(0.7) * up - s * sin(0.7) * side, -0.12]

function wheels() {
  const parts = [], rim = (hub, r, n, z) => {
    const [x, y] = hub, wide = r > 0.3 ? 0.05 : 0.04
    // A groove for the belt.
    parts.push(piece(WHEEL, lathe([[r - 0.07, -wide], [r + 0.012, -wide], [r + 0.012, -wide * 0.7], [r - 0.015, -wide * 0.6], [r - 0.015, wide * 0.6], [r + 0.012, wide * 0.7], [r + 0.012, wide], [r - 0.07, wide], [r - 0.07, -wide]], n).rotateX(PI / 2).translate(x, y, z)))
    parts.push(rod(WHEEL, 0.07, 0.13, [x, y, z], 'z', 16), rod(WHEEL, 0.035, 0.2, [x, y, z + 0.02], 'z', 6))
    const spokes = r > 0.3 ? 5 : 3
    // Curved spokes, as if they had to give a little.
    for (let i = 0; i < spokes; i++) { const a = (i / spokes) * 2 * PI, to = (k, lean) => V(x + cos(a + lean) * k, y + sin(a + lean) * k, z); parts.push(piece(WHEEL, sweep(new CatmullRomCurve3([to(0.05, 0), to(r * 0.35, 0.22), to(r * 0.65, 0.2), to(r - 0.05, 0)]).getPoints(9), (t) => (r > 0.3 ? 0.032 : 0.022) + 0.012 * Math.abs(t - 0.5), 7))) }
  }
  rim(CRANK, BIG, 44, 0.42); rim(MOTOR, SMALL, 24, 0.42)
  // The belt: straight between the two wheels, bent around each.
  const d = [CRANK[0] - MOTOR[0], CRANK[1] - MOTOR[1]], far = Math.hypot(...d), tilt = Math.atan2(d[1], d[0]), open = Math.acos((BIG - SMALL) / far), loop = []
  // Seen from the front, against the clock from the top of the big wheel.
  for (let i = 0; i <= 28; i++) { const a = tilt - PI + open + 2 * (PI - open) * (i / 28); loop.push([CRANK[0] + cos(a) * BIG, CRANK[1] + sin(a) * BIG, cos(a), sin(a)]) }
  for (let i = 0; i <= 14; i++) { const a = tilt + PI - open + 2 * open * (i / 14); loop.push([MOTOR[0] + cos(a) * SMALL, MOTOR[1] + sin(a) * SMALL, cos(a), sin(a)]) }
  loop.push(loop[0])
  const along = [0]
  for (let i = 1; i < loop.length; i++) along.push(along[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]))
  const strap = lathe([[1, -0.028], [1.02, -0.028], [1.02, 0.028], [1, 0.028], [1, -0.028]], loop.length - 1), p = strap.attributes.position, grow = strap.attributes.aGrow, long = along.at(-1)
  // The ring of the lathe, laid along the loop.
  for (let i = 0; i < p.count; i++) {
    const turn = Math.atan2(p.getX(i), p.getZ(i)), k = Math.round(((turn < -1e-6 ? turn + 2 * PI : turn) / (2 * PI)) * (loop.length - 1)) % (loop.length - 1), out = Math.hypot(p.getX(i), p.getZ(i)) - 1, [x, y, nx, ny] = loop[k]
    p.setXYZ(i, x + nx * out, y + ny * out, 0.42 + p.getY(i)); grow.setX(i, along[k] / long)
  }
  strap.computeVertexNormals()
  const { array } = grow
  strap.setAttribute('aPart', grow.clone()); strap.attributes.aPart.array.fill(BELT); strap.deleteAttribute('uv')
  array.set(array)
  return { parts: [...parts, strap], long }
}

function motor() {
  const [x, y] = MOTOR, star = new Shape(), N = 26
  for (let i = 0; i < N * 4; i++) { const a = ((i + (i % 4 < 2 ? 0.25 : -0.25) * (i % 2 ? -1 : 1)) / (N * 4)) * 2 * PI, r = i % 4 < 2 ? 0.355 : 0.305; star[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r) }
  const parts = [
    piece(IRON, new ExtrudeGeometry(star, { depth: 0.56, bevelEnabled: false }).translate(x, y, -0.46)),
    piece(IRON, lathe([[0, 0.12], [0.07, 0.12], [0.09, 0.07], [0.24, 0.045], [0.33, 0], [0.33, -0.04], [0, -0.04]].reverse(), 30).rotateX(PI / 2).translate(x, y, 0.13)),
    // The cowl of the fan, open behind.
    piece(ENAMEL, lathe([[0.2, -0.16], [0.3, -0.15], [0.345, -0.1], [0.35, 0.04], [0.34, 0.04]], 30).rotateX(PI / 2).translate(x, y, -0.5)), rod(STEEL, 0.03, 0.3, [x, y, 0.32], 'z', 12), rod(IRON, 0.2, 0.02, [x, y, -0.62], 'z', 24),
    piece(IRON, block(0.6, 0.09, 0.44, x, 0.03, -0.2, 0.02)), ...both((s) => piece(IRON, block(0.12, 0.24, 0.4, x + s * 0.2, 0.13, -0.2, 0.02))),
    // Where the cables come in.
    piece(ENAMEL, block(0.28, 0.17, 0.26, x, y + 0.42, -0.2, 0.025)), piece(ENAMEL, block(0.31, 0.03, 0.29, x, y + 0.51, -0.2, 0.01)), rod(BRASS, 0.04, 0.09, [x + 0.17, y + 0.42, -0.2], 'x', 8),
  ]
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(bolt(x + a * 0.26, 0.09, -0.2 + b * 0.17), bolt(x + a * 0.12, y + 0.53, -0.2 + b * 0.11))
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; parts.push(bolt(x + cos(a) * 0.28, y + sin(a) * 0.28, 0.17, 'z')) }
  return parts
}

function dial([x, y, r], z) {
  const face = piece(DIAL, new CircleGeometry(r * 0.96, 40).translate(x, y, z + 0.05))
  return [rod(IRON, r * 1.02, 0.12, [x, y, z - 0.02], 'z', 36), face, ring(BRASS, r, r * 0.09 + 0.008, [x, y, z + 0.05], 'z', 44), rod(IRON, r * 0.1, 0.05, [x, y, z + 0.075], 'z', 14)]
}

function build() {
  const rand = random(19), T = -0.72, R = 0.62, { parts: turning, long } = wheels(), parts = [...turning, ...motor(), ...cylinder(-1, 0.175), ...cylinder(1, 0.155)]
  // The tank, its welds, the frame it stands on.
  parts.push(piece(ENAMEL, lathe([[0, -1.62], [0.2, -1.6], [0.42, -1.53], [0.56, -1.43], [0.615, -1.32], [R, -1.27], [R, 0], [R, 1.27], [0.615, 1.32], [0.56, 1.43], [0.42, 1.53], [0.2, 1.6], [0, 1.62]], 44).rotateZ(-PI / 2).translate(0, T, 0)))
  for (const s of [-1, 1]) {
    parts.push(ring(ENAMEL, R + 0.002, 0.016, [s * 1.28, T, 0], 'x', 44), piece(IRON, block(3.3, 0.13, 0.15, 0, -1.43, s * 0.44, 0.02)), piece(IRON, block(0.13, 0.12, 0.9, s * 1.5, -1.43, 0, 0.02)), piece(IRON, block(0.13, 0.12, 0.9, s * 0.4, -1.43, 0, 0.02)))
    const saddle = new Shape().moveTo(-0.52, -0.65).lineTo(0.52, -0.65).lineTo(0.6, -0.2)
    for (let i = 0; i <= 12; i++) { const a = -0.33 - (i / 12) * (PI - 0.66); saddle.lineTo(cos(a) * (R + 0.01), sin(a) * (R + 0.01)) }
    parts.push(piece(IRON, new ExtrudeGeometry(saddle.lineTo(-0.6, -0.2), { depth: 0.1, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.05).rotateY(PI / 2).translate(s * 0.88, T, 0)))
    for (const x of [-1.5, -0.88, 0.88, 1.5]) parts.push(rod(RUBBER, 0.08, 0.06, [x, -1.51, s * 0.44], 'y', 12), bolt(x, -1.355, s * 0.44))
  }
  // The deck, with a lip, on its brackets.
  parts.push(piece(IRON, block(3, 0.06, 0.84, 0.1, -0.03, -0.14, 0.015)), ...both((s) => piece(IRON, block(0.14, 0.2, 0.7, 0.1 + s * 1.15, -0.14, -0.14, 0.02))))
  // The pump: its crankcase, the glass that shows the oil and the lid it is filled through.
  const [cx, cy] = CRANK
  parts.push(rod(IRON, 0.3, 0.5, [cx, cy, -0.12], 'z', 30), piece(IRON, block(0.66, 0.4, 0.48, cx, 0.2, -0.12, 0.03)), rod(STEEL, 0.045, 0.3, [cx, cy, 0.26], 'z', 14), ring(BRASS, 0.075, 0.018, [cx + 0.41, 0.2, 0.13], 'z', 20))
  parts.push(rod(GLASS, 0.07, 0.03, [cx + 0.41, 0.2, 0.125], 'z', 20), piece(IRON, block(0.24, 0.24, 0.2, cx + 0.4, 0.2, 0.01, 0.03)), rod(BRASS, 0.045, 0.09, [cx + 0.44, 0.36, 0.01], 'y', 8))
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 2 * PI; parts.push(bolt(cx + cos(a) * 0.25, cy + sin(a) * 0.25, 0.14, 'z')) }
  // What it breathes through.
  const [ax, ay, az] = over(-1, 0.84, -0.2)
  parts.push(...[rod(CREAM, 0.16, 0.12, [0, 0, 0], 'y', 28), rod(STEEL, 0.17, 0.025, [0, 0.07, 0], 'y', 28), rod(STEEL, 0.17, 0.025, [0, -0.07, 0], 'y', 28), rod(BRASS, 0.05, 0.2, [0, -0.1, 0], 'y', 10)].map((g) => g.rotateZ(PI / 2 + 0.7).translate(ax - 0.12, ay - 0.1, az)))
  // From one cylinder to the other, with fins to cool the air on its way.
  const [lx, ly] = over(-1, 0.95, 0.03), [rx, ry] = over(1, 0.95, -0.03)
  parts.push(...pipe([[lx, ly, -0.12], [lx - 0.04, ly + 0.2, -0.12], [lx + 0.16, ly + 0.36, -0.12], [cx, ly + 0.4, -0.12], [rx - 0.16, ry + 0.36, -0.12], [rx + 0.04, ry + 0.2, -0.12], [rx, ry, -0.12]], 0.045))
  for (let i = -4; i <= 4; i++) parts.push(rod(STEEL, 0.1, 0.014, [cx + i * 0.06, ly + 0.4 - i * i * 0.0022, -0.12], 'x', 18))
  // Two towers take turns: one dries the air while the other gives its water back.
  const TX = 1.34, [px, py] = over(1, 0.84, 0.17)
  for (const s of [-1, 1]) {
    const z = -0.14 + s * 0.23
    parts.push(piece(CREAM, lathe([[0, 0], [0.14, 0], [0.16, 0.03], [0.16, 1.02], [0.14, 1.1], [0.08, 1.15], [0, 1.16]], 24).translate(TX, 0.02, z)), ...[0.12, 0.98].map((y) => ring(STEEL, 0.162, 0.018, [TX, y, z], 'y', 26)))
    parts.push(...pipe([[TX, 1.17, z], [TX, 1.32, z], [TX, 1.36, z - s * 0.1], [TX, 1.36, -0.14]], 0.035), carry(rod(LIGHT, 0.045, 0.03, [TX + 0.02, 0.62, z + 0.165], 'z', 14), s > 0 ? 1.2 : 1.8), ring(STEEL, 0.05, 0.014, [TX + 0.02, 0.62, z + 0.163], 'z', 16))
  }
  parts.push(...pipe([[px, py, -0.12], [px + 0.1, py - 0.02, -0.13], [px + 0.14, py + 0.16, -0.14], [TX - 0.08, 1.36, -0.14], [TX, 1.36, -0.14]], 0.045), piece(BRASS, new SphereGeometry(0.065, 14, 10).translate(TX, 1.36, -0.14)))
  parts.push(...pipe([[TX, 0.02, 0.09], [TX + 0.02, -0.12, 0.16], [TX + 0.02, -0.3, 0.2], [TX - 0.02, -0.42, 0.24]], 0.04))
  // Dials, a valve that lets go when it is too much, a tap to let the water out.
  parts.push(...dial(DIALS[0], 0.72), ...dial(DIALS[1], 0.66), ...dial(DIALS[2], 0.66))
  for (const [i, lean] of [[1, 0.7], [2, -0.5]]) { const [x, y, r] = DIALS[i]; parts.push(piece(IRON, block(0.03, r * 0.72, 0.012, 0, r * 0.26, 0, 0.004).rotateZ(-lean).translate(x, y, 0.735)), ...pipe([[x, y + r * 0.8, 0.62], [x, y + r + 0.08, 0.6], [x, y + r + 0.14, 0.44], [x, y + r + 0.06, 0.34]], 0.022, BRASS, false)) }
  parts.push(piece(BRASS, lathe([[0, 0], [0.05, 0], [0.05, 0.05], [0.032, 0.07], [0.032, 0.13], [0.055, 0.15], [0.055, 0.22], [0.02, 0.27], [0, 0.28]], 14).translate(-1.2, -0.21, 0.36)), ring(BRASS, 0.04, 0.01, [-1.2, 0.11, 0.36], 'x', 14))
  parts.push(rod(BRASS, 0.04, 0.12, [0.3, -1.3, 0.22]), rod(BRASS, 0.055, 0.07, [0.3, -1.33, 0.27], 'z', 10), piece(ENAMEL, block(0.16, 0.025, 0.03, 0.36, -1.27, 0.31, 0.008)))
  // The box that listens, its screen and its mast.
  const [bx, by, bw, bh] = FACE
  parts.push(piece(IRON, block(bw * 2 + 0.12, bh * 2 + 0.2, 0.15, bx, by - 0.03, 0.72, 0.03)), piece(RUBBER, block(bw * 2 + 0.05, bh * 2 + 0.05, 0.02, bx, by, 0.8, 0.006)), piece(SCREEN, new PlaneGeometry(bw * 2, bh * 2).translate(bx, by, 0.815)), piece(IRON, block(0.3, 0.1, 0.4, bx, by - 0.05, 0.5, 0.02)))
  for (let i = 0; i < 3; i++) parts.push(carry(rod(LIGHT, 0.016, 0.02, [bx - 0.22 + i * 0.07, by - bh - 0.07, 0.8], 'z', 10), 0.1 + i * 0.3))
  parts.push(rod(STEEL, 0.012, 0.3, [bx - bw + 0.02, by + bh + 0.2, 0.7], 'y', 8), carry(piece(LIGHT, new SphereGeometry(0.028, 12, 8).translate(bx - bw + 0.02, by + bh + 0.36, 0.7)), 0.95))
  // Sensors, each with its light, and a cable from each to the box.
  const port = (i) => [bx + 0.02 + i * 0.075, by + bh + 0.07, 0.72]
  const runs = [
    [[-0.68, 0.62, 0.06], [[-0.63, 0.48, 0.2], [-0.62, 0.1, 0.33], [-0.72, -0.12, 0.45]]],
    [[cx + 0.42, 0.52, 0.06], [[cx + 0.62, 0.36, 0.17], [cx + 0.62, 0.02, 0.32], [0.55, -0.17, 0.42], [0, -0.19, 0.44], [-0.55, -0.22, 0.52]]],
    [[TX - 0.05, 0.4, 0.27], [[TX - 0.03, 0.18, 0.36], [TX - 0.12, -0.04, 0.38], [0.6, -0.2, 0.43], [0, -0.23, 0.46], [-0.5, -0.26, 0.56]]],
    [[px + 0.16, py + 0.2, -0.05], [[TX - 0.17, 0.85, 0.12], [TX - 0.2, 0.2, 0.31], [TX - 0.24, -0.08, 0.36], [0.6, -0.23, 0.44], [0, -0.27, 0.48], [-0.46, -0.3, 0.6]]],
  ]
  runs.forEach(([at, way], i) => {
    parts.push(rod(STEEL, 0.04, 0.09, at, 'y', 6), carry(piece(LIGHT, new SphereGeometry(0.032, 12, 8).translate(at[0], at[1] + 0.06, at[2])), i / 4))
    const [x, y, z] = port(i), line = new CatmullRomCurve3([at, ...way, [x + 0.02, y + 0.12, z - 0.02], [x, y, z]].map((p) => V(...p)), false, 'centripetal')
    parts.push(piece(WIRE, sweep(line.getSpacedPoints(34), () => 0.014, 5)), rod(BRASS, 0.024, 0.05, [x, y, z], 'y', 8))
  })
  // What has settled on it since.
  for (let i = 0; i < 16; i++) {
    const a = 1.9 + rand() * 1.5 * (i % 2 ? 1 : -1), x = (rand() - 0.5) * 2.5, k = 0.7 + rand() * 0.7
    parts.push(piece(SHELL, lathe([[0.052, 0], [0.034, 0.045], [0.026, 0.047], [0.016, 0.02], [0, 0.02]], 8).scale(k, k, k).translate(0, R - 0.004, 0).rotateX(-a * (i % 3 ? 1 : 0.5)).translate(x, T, 0)))
  }
  return { parts, long }
}

export function createCompressor() {
  const { parts, long } = build(), mesh = new Mesh(mergeGeometries(parts), material(long)), [x, y, r] = DIALS[0]
  const needle = new Mesh(mergeGeometries([piece(0, block(0.035, r * 0.9, 0.016, 0, r * 0.3, 0, 0.005)), piece(0, new SphereGeometry(0.035, 12, 8).scale(1, 1, 0.5))]), gouache({ side: FrontSide, ...PART, head: PART_IN, fixed: { uRed: tones('coral') }, paint: 'col = threeTones(uRed, light + 0.1); glow = col * 0.4;' }))
  needle.position.set(x, y, 0.815)
  mesh.add(needle)
  mesh.name = 'compressor'
  mesh.userData.folds = true
  return { mesh, needle }
}
