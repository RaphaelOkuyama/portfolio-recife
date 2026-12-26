// What the walls of the cabins tell of the project on each table: the paper the heart writes on, a chart of the way from the Sun to Neptune, and the
// drawings the flat came from. All in the frame of the ship, where the visitor looks toward +z: what is on the right has less x.
import { CatmullRomCurve3, CircleGeometry, CylinderGeometry, Float32BufferAttribute, FrontSide, Mesh, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GILT, gouache, SOFT, tones } from './gouache.js'
import { beat, HOURS } from './relics.js'
import { ball, build, indexed, V } from './shapes.js'
import { ship } from './world.js'

const { PI, sin, cos } = Math
const PAPER = 0, INK = 1, BRASS = 2, CHART = 3, PLANET = 4, SUN = 5, SHEET = 6, CHALK = 7, HOUR = 8
// grow and more: what the paint has to know of each point, one number for all of them or a list.
function made(kind, g, grow = 0, more = 0) {
  const n = indexed(g).deleteAttribute('uv').attributes.position.count
  for (const [name, v] of Object.entries({ aPart: kind, aGrow: grow, aMore: more })) g.setAttribute(name, new Float32BufferAttribute(Array.isArray(v) ? v : new Float32Array(n).fill(v), 1))
  return g
}
const nail = (x, y, z, r = 0.05) => made(BRASS, ball(r, x, y, z, 1, 1, 0.7, 10))

// ——— The paper. It leaves its roll beside the heart, crosses the wall over the door and curls up at the other end. s: how far along it, v: how far
// from its middle, in metres.
const WIDE = 0.42, BEATS = 12, FROM = 0.04, TO = 0.9
const line = new CatmullRomCurve3([
  [-4.75, 1.5, -1.26], [-4.75, 2.5, -1.3], [-4.45, 3.75, -1.34], [-3.55, 4.9, -1.4], [-2.1, 5.55, -1.34], [-0.3, 5.86, -1.42],
  [1.6, 5.86, -1.34], [3.3, 5.42, -1.42], [4.45, 4.5, -1.34], [4.9, 3.3, -1.4], [4.9, 2.3, -1.34],
].map((p) => V(...p))).getSpacedPoints(110)
for (let i = 1; i < 30; i++) { const a = i * 0.36, r = 0.34 - i * 0.008; line.push(V(4.9, 2.3 - sin(a) * r, -1.68 + cos(a) * r)) }
const far = line.reduce((all, p, i) => [...all, i ? all.at(-1) + p.distanceTo(line[i - 1]) : 0], []), LONG = far.at(-1)
function on(s, v, lift = 0) {
  const at = Math.min(Math.max(s, 0), 1) * LONG, i = Math.max(1, far.findIndex((d) => d >= at)), a = line[i - 1], b = line[i], way = b.clone().sub(a).normalize()
  // Across it: the way it goes, a quarter turn to the outside. Where it curls it keeps the last one.
  const out = i > 110 ? V(1, 0, 0) : V(-way.y, way.x, 0).normalize()
  return a.clone().lerp(b, (at - far[i - 1]) / (far[i] - far[i - 1])).addScaledVector(out, v).addScaledVector(out.cross(way), lift)
}
function paper() {
  const N = 150, pos = [], grow = [], more = [], front = [], back = []
  // One face with the squares and a blank one behind it.
  for (const side of [1, -1]) for (let i = 0; i <= N; i++) for (const v of [-WIDE, 0, WIDE]) {
    pos.push(...on(i / N, v)); grow.push(side > 0 ? i / N : i / N + 2); more.push(v)
  }
  const half = (N + 1) * 3
  for (let i = 0; i < N; i++) for (const j of [0, 1]) {
    const a = i * 3 + j, b = a + 3
    front.push(a, a + 1, b, a + 1, b + 1, b); back.push(a + half, b + half, a + 1 + half, a + 1 + half, b + half, b + 1 + half)
  }
  return made(PAPER, build(pos, grow, [...front, ...back]), grow, more)
}
function trace() {
  const N = BEATS * 44, pos = [], grow = [], index = [], high = (s) => beat((((s - FROM) / (TO - FROM)) * BEATS) % 1) * 0.62 - 0.13, step = (TO - FROM) / N
  for (let i = 0; i <= N; i++) {
    const s = FROM + i * step, up = (high(s + step * 0.5) - high(s - step * 0.5)) / (step * LONG), k = 0.021 / Math.hypot(1, up)
    for (const side of [-1, 1]) { pos.push(...on(s - (side * up * k) / LONG, high(s) + side * k, 0.012)); grow.push(s) }
    if (i) { const q = i * 2; index.push(q - 2, q - 1, q, q - 1, q + 1, q) }
  }
  return made(INK, build(pos, grow, index), grow)
}

// ——— The chart. The way winds out from the Sun and meets each planet on its orbit.
const CX = 3.42, CY = 3.5, CZ = 6.9, FIRST = 0.46, STEP = 0.18, LAST = FIRST + 7 * STEP, BEGIN = 0.27, TURN = 5.6, OFF = 0.9
const turnAt = (r) => OFF + TURN * (r - BEGIN)
const SIZE = [0.055, 0.075, 0.08, 0.065, 0.135, 0.11, 0.09, 0.088]
const chart = () => [
  made(CHART, new CircleGeometry(2, 72).rotateY(PI).translate(CX, CY, CZ)),
  made(BRASS, new TorusGeometry(2.02, 0.075, 8, 72).translate(CX, CY, CZ)),
  made(SUN, ball(0.2, CX, CY, CZ, 1, 1, 0.6, 20)),
  ...SIZE.map((size, i) => { const r = FIRST + i * STEP, a = turnAt(r); return made(PLANET, ball(size, CX - cos(a) * r, CY + sin(a) * r, CZ, 1, 1, 0.8, 14), i) }),
  (() => { const r = FIRST + 5 * STEP, a = turnAt(r); return made(BRASS, new TorusGeometry(0.17, 0.014, 4, 30).rotateX(1.15).rotateZ(0.35).translate(CX - cos(a) * r, CY + sin(a) * r, CZ - 0.03)) })(),
  ...[0, 1, 2, 3].map((i) => nail(CX + cos((i + 0.5) * PI / 2) * 2.02, CY + sin((i + 0.5) * PI / 2) * 2.02, CZ - 0.08, 0.07)),
]

// ——— The drawings, on two blue sheets under the great window: the plan, and what the sun does in a room at four hours of the day.
// LEFT: where each one begins, seen from inside. u runs to the right and v up, in metres.
const LEFT = [3.76, -1.76], LOW = 0.8, W = 2, H = 2.7, WALL = 14.83
// The lower corners of a sheet have come loose a little, with all that is drawn there.
const put = (sheet, u, v, z = 0.02) => [LEFT[sheet] - u, LOW + v, WALL - z - Math.max(0, Math.abs(u / W - 0.5) * 2 - (v / H) * 2.4 - 0.35) ** 2 * 0.55]
// A line of chalk through these points. from, to: when it is drawn, 0 to 1.
function chalk(sheet, points, [from, to], wide = 0.011) {
  const pos = [], grow = [], index = [], n = points.length - 1
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i], points[i + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), du = ((b[0] - a[0]) / long) * wide, dv = ((b[1] - a[1]) / long) * wide, q = i * 4
    // A little past both ends, so corners close.
    for (const [p, end, side] of [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]]) { pos.push(...put(sheet, p[0] + end * du - side * dv, p[1] + end * dv + side * du)); grow.push(from + ((to - from) * (i + (end > 0))) / n) }
    index.push(q, q + 1, q + 2, q, q + 2, q + 3)
  }
  return made(CHALK, build(pos, grow, index), grow)
}
const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]]
const arc = (u, v, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [u + cos(a) * r, v + sin(a) * r] })
// The four hours along the way of the sun, and the room below: its left wall with the window, and its floor.
const ROOM = { left: 0.3, right: 1.72, floor: 0.4, sill: 0.62, top: 1.02, high: 1.18 }
const SKY = [1, 1.62, 0.7], WHEN = [2.72, 1.97, 1.17, 0.42]
function drawings() {
  // The plan of the flat, stood on end: x and z as they are in relics.js.
  const K = 0.98, at = (x, z) => [1.04 + z * K, 1.36 + x * K], plan = []
  const wall = (x0, z0, x1, z1) => plan.push([[at(x0, z0), at(x1, z1)], 0.027]), fine = (points, wide = 0.009) => plan.push([points, wide]), thing = (x, z, w, d) => fine(rect(...at(x - w / 2, z - d / 2), ...at(x + w / 2, z + d / 2)))
  wall(-1.08, -0.73, -0.88, -0.73); wall(-0.12, -0.73, 0.46, -0.73); wall(0.88, -0.73, 1.08, -0.73); wall(1.08, -0.73, 1.08, 0.73); wall(1.08, 0.73, -1.08, 0.73); wall(-1.08, 0.73, -1.08, 0.3); wall(-1.08, -0.34, -1.08, -0.73)
  wall(0.26, -0.73, 0.26, -0.12); wall(0.26, 0.12, 0.26, 0.3); wall(0.26, 0.52, 0.26, 0.73); wall(0.26, 0.17, 1.08, 0.17)
  for (const k of [-0.02, 0.02]) for (const [x0, z0, x1, z1] of [[-0.88, -0.73 + k, -0.12, -0.73 + k], [0.46, -0.73 + k, 0.88, -0.73 + k], [-1.08 + k, -0.34, -1.08 + k, 0.3]]) fine([at(x0, z0), at(x1, z1)], 0.006)
  // Doors and the quarter circle each one sweeps.
  for (const [x, z, r] of [[0.26, -0.12, 0.24], [0.26, 0.3, 0.22]]) { fine([at(x, z), at(x + r, z)]); fine(arc(...at(x, z), r * K, 0, PI / 2), 0.006) }
  // Bed, sofa, tables, kitchen and bathroom.
  thing(0.79, -0.38, 0.46, 0.6); thing(0.69, -0.17, 0.15, 0.1); thing(0.89, -0.17, 0.15, 0.1); thing(-0.89, 0, 0.3, 0.8); thing(-0.46, 0, 0.24, 0.36); thing(0.17, -0.42, 0.08, 0.5)
  thing(-0.44, 0.6, 0.84, 0.2); thing(-0.95, 0.6, 0.17, 0.19); thing(-0.62, 0.6, 0.14, 0.12); fine(arc(...at(-0.05, 0.3), 0.14 * K, 0, 2 * PI, 18)); thing(0.9, 0.5, 0.3, 0.36); fine(arc(...at(0.6, 0.62), 0.06 * K, 0, 2 * PI, 12)); thing(0.46, 0.25, 0.16, 0.11)
  // Measures along two sides.
  for (const [a, b, marks] of [[at(-1.08, -0.86), at(1.08, -0.86), [-1.08, -0.88, -0.12, 0.26, 0.46, 0.88, 1.08].map((x) => at(x, -0.86))], [at(-1.2, -0.73), at(-1.2, 0.73), [-0.73, -0.34, 0.3, 0.73].map((z) => at(-1.2, z))]]) {
    fine([a, b], 0.005)
    for (const [u, v] of marks) fine([[u - 0.03, v - 0.03], [u + 0.03, v + 0.03]], 0.007)
  }
  const { left: l, right: r, floor: f, sill, top, high } = ROOM, [su, sv, sr] = SKY
  const study = [
    [[[l, high], [l, top]], 0.024], [[[l, sill], [l, f]], 0.024], [[[l - 0.14, f], [r + 0.12, f]], 0.024], [[[r, f], [r, high]], 0.024], [[[l - 0.012, sill], [l - 0.012, top]], 0.006], [[[l + 0.012, sill], [l + 0.012, top]], 0.006],
    // A sofa and a lamp to stand in the light.
    [[[0.95, f], [0.95, 0.56], [1.02, 0.56], [1.02, 0.5], [1.38, 0.5], [1.38, 0.56], [1.45, 0.56], [1.45, f]], 0.009], [[[1.6, f], [1.6, 0.78]], 0.008], [[[1.52, 0.78], [1.68, 0.78], [1.65, 0.9], [1.55, 0.9], [1.52, 0.78]], 0.009],
    [[[0.14, sv], [1.86, sv]], 0.009], [arc(su, sv, sr, PI, 0, 40), 0.006], ...WHEN.map((a) => [arc(su + cos(a) * sr, sv + sin(a) * sr, 0.125, 0, 2 * PI, 22), 0.008]),
  ]
  // One line after the other, each for as long as it is, with a moment to lift the chalk.
  const drawn = (sheet, lines) => {
    const long = lines.map(([p]) => p.reduce((sum, q, i) => sum + (i && Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])), 0.12)), all = long.reduce((a, b) => a + b)
    let gone = 0
    return lines.map(([p, wide], i) => chalk(sheet, p, [gone / all, (gone += long[i]) / all], wide))
  }
  const sheet = (n) => {
    const pos = [], grow = [], more = [], index = [], N = 16
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const u = i / N, v = j / N
      pos.push(...put(n, u * W, v * H, 0)); grow.push(u); more.push(v + n * 2)
      if (i && j) { const q = i * (N + 1) + j; index.push(q - N - 2, q - 1, q, q - N - 2, q, q - N - 1) }
    }
    return made(SHEET, build(pos, grow, index), grow, more)
  }
  return [
    sheet(0), sheet(1), ...drawn(0, plan), ...drawn(1, study), ...[0, 1].flatMap((n) => [[0.07, H - 0.07], [W - 0.07, H - 0.07]].map(([u, v]) => nail(...put(n, u, v)))),
    ...WHEN.map((a, i) => made(HOUR, new CircleGeometry(0.105, 22).rotateY(PI).translate(...put(1, su + cos(a) * sr, sv + sin(a) * sr, 0.015)), i)),
  ]
}

const NAILS = [0.15, 0.33, 0.5, 0.67]
export function createMurals() {
  const rod = (r, long) => new CylinderGeometry(r, r, long, 22).rotateZ(PI / 2).translate(-4.75, 1.5, -1.56)
  const mesh = new Mesh(mergeGeometries([
    paper(), trace(), made(PAPER, rod(0.3, WIDE * 2), 5), made(BRASS, rod(0.07, WIDE * 2 + 0.3)), ...[-1, 1].map((s) => nail(-4.75 + s * (WIDE + 0.17), 1.5, -1.56, 0.1)),
    ...NAILS.map((s) => nail(...on(s, WIDE - 0.05, 0.02))), ...chart(), ...drawings(),
  ]), gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    vertexHead: 'attribute float aPart, aMore; varying float vRaw, vMore; varying vec3 vSunny;',
    // The paper moves with the water, less where it is nailed; what is written on it goes along.
    move: /* glsl */ `
      vRaw = aPart; vMore = aMore; vSunny = mat3(modelMatrix) * (vec3(${CX}, ${CY}, ${CZ}) - p);
      float s = aGrow > 1.5 ? aGrow - 2.0 : aGrow;
      if (aPart < 1.5 && s <= 1.0) p.z -= 0.05 * (1.0 + sin(s * 46.0 - uTime * 1.3)) * smoothstep(0.0, 0.07, min(s, ${NAILS.reduce((all, s) => `min(${all}, abs(s - ${s}))`, '1.0')})) * uSway;`,
    fixed: { uCream: tones('peach'), uRuby: tones('ruby'), uCoral: tones('coral'), uGold: tones('bronze'), uAzure: tones('azure'), uSun3: tones('yellow') },
    head: /* glsl */ `varying float vRaw, vMore; varying vec3 vSunny; ${SOFT} ${GILT}
      const vec3 SKIN[8] = vec3[8](vec3(0.52, 0.44, 0.40), vec3(0.96, 0.72, 0.38), vec3(0.10, 0.44, 0.66), vec3(0.78, 0.28, 0.12), vec3(0.86, 0.62, 0.42), vec3(0.93, 0.76, 0.46), vec3(0.50, 0.85, 0.86), vec3(0.12, 0.30, 0.82));
      // px: a pixel, in metres on the wall. Measured once, since what repeats jumps where it starts over.
      float px;
      float dab(float size, float far) { return 1.0 - smoothstep(size - px, size + px, far); }
      ${HOURS}`,
    paint: /* glsl */ `
      int kind = int(vRaw + 0.5);
      vec3 eye = normalize(cameraPosition - vWorld);
      float facing = max(0.0, dot(N, eye));
      px = length(fwidth(vObj)) * 0.7;
      light = light * 0.7 + 0.3;
      if (kind < 2) {
        // The pen runs with the heart on the table, a beat each time it closes, and what it wrote cools behind it.
        float pen = uTime * 5.0 / ${(2 * PI * BEATS).toFixed(4)} * ${((TO - FROM)).toFixed(3)};
        if (kind == 1) {
          float ink = exp(-9.0 * fract((pen - (vGrow - ${FROM})) / ${(TO - FROM).toFixed(3)}));
          col = mix(uRuby[0], uCoral[1], 0.25 + 0.75 * ink);
          glow = vec3(1.0, 0.34, 0.22) * ink * 1.1;
        } else {
          col = soft3(uCream, light + (noise(vObj * 9.0) - 0.5) * 0.08);
          if (vGrow <= 1.0) {
            vec2 q = vec2(vGrow * ${LONG.toFixed(3)}, vMore), a = abs(fract(q * 10.0) - 0.5) / 10.0, b = abs(fract(q * 2.0) - 0.5) / 2.0;
            col = mix(col, uCoral[1], max(dab(0.004, 0.05 - max(a.x, a.y)) * 0.3, dab(0.009, 0.25 - max(b.x, b.y)) * 0.5));
            // On its margin one mark for each of the 53 clinics, stamped as the pen goes by.
            float n = (vGrow - ${FROM}) / ${(TO - FROM).toFixed(3)} * 53.0;
            if (n > 0.0 && n < 53.0) {
              float mark = dab(0.036, length(vec2((fract(n) - 0.5) * ${(((TO - FROM) * LONG) / 53).toFixed(4)}, vMore - 0.33))), fresh = exp(-9.0 * fract(pen / ${(TO - FROM).toFixed(3)} - (floor(n) + 0.5) / 53.0));
              col = mix(col, mix(uRuby[1], uCoral[2], fresh), mark);
              glow = vec3(1.0, 0.45, 0.3) * mark * fresh;
            }
          }
        }
      } else if (kind == ${BRASS}) {
        col = gilt(uGold, N, eye, light + 0.1, 1.0, 0.0, 0.0);
        glow = col * 0.08;
      } else if (kind == ${CHART}) {
        vec2 q = vec2(${CX} - vObj.x, vObj.y - ${CY});
        float r = length(q), a = atan(q.y, q.x), trip = fract(uTime / 24.0) * 1.2, at = sqrt(mix(${(BEGIN ** 2).toFixed(4)}, ${(LAST ** 2).toFixed(4)}, min(trip, 1.0))), left = 1.0 - smoothstep(1.08, 1.2, trip);
        col = mix(vec3(0.010, 0.026, 0.11), vec3(0.03, 0.11, 0.32), 0.3 * light + 0.7 / (1.0 + 2.6 * r * r));
        // Stars, orbits and a rim with its degrees.
        vec2 cell = q * 6.5;
        float own = hash(vec3(floor(cell), 1.0)), star = dab(0.005 + 0.014 * own * own, length(fract(cell) - 0.5 - (vec2(own, hash(vec3(floor(cell), 2.0))) - 0.5) * 0.6) / 6.5);
        float orbit = abs(fract((r - ${FIRST}) / ${STEP} + 0.5) - 0.5) * ${STEP}, rings = dab(0.006, orbit) * step(${(FIRST - 0.05).toFixed(3)}, r) * step(r, ${(LAST + 0.05).toFixed(3)});
        float tick = (0.5 - abs(fract(a * ${(72 / (2 * PI)).toFixed(4)}) - 0.5)) * r * ${((2 * PI) / 72).toFixed(5)}, rim = max(dab(0.007, abs(r - 1.82)), dab(0.007, tick) * step(1.82, r));
        col = mix(col, uGold[2], max(max(star * step(r, 1.8), rings * 0.5), rim * 0.8));
        glow = vec3(1.0, 0.85, 0.55) * star * 0.3 * step(r, 1.8);
        // The way: dashes on a line that winds out, lit as far as the traveller has come.
        float off = mod(a - ${OFF} - ${TURN} * (r - ${BEGIN}) + ${PI.toFixed(5)}, ${(2 * PI).toFixed(5)}) - ${PI.toFixed(5)}, d = abs(off) * r / sqrt(1.0 + ${(TURN * TURN).toFixed(3)} * r * r);
        // on: where the line itself is at this turn, so that each dash ends straight across it.
        float on = r + off / ${TURN}, way = dab(0.019, d) * step(${BEGIN}, on) * step(on, ${LAST.toFixed(3)}) * dab(0.045, abs(fract(on * on * ${(TURN / 2 / 0.15).toFixed(3)}) - 0.5) * 0.15), lit = step(on, at) * left;
        col = mix(col, vec3(1.0, 0.94, 0.80), way * (0.35 + 0.65 * lit));
        glow += vec3(1.0, 0.74, 0.36) * way * lit * (0.3 + 0.7 * exp(-5.0 * (at - on)));
        float turn = ${OFF} + ${TURN} * (at - ${BEGIN}), near = distance(q, at * vec2(cos(turn), sin(turn)));
        glow += vec3(1.0, 0.93, 0.78) * left * dab(0.045, near) + vec3(1.0, 0.66, 0.3) * left * exp(-near * near * 90.0) * 0.6;
      } else if (kind == ${PLANET}) {
        int i = int(vGrow + 0.5);
        float r = ${FIRST} + ${STEP} * vGrow, trip = fract(uTime / 24.0) * 1.2, at = sqrt(mix(${(BEGIN ** 2).toFixed(4)}, ${(LAST ** 2).toFixed(4)}, min(trip, 1.0)));
        // Day on the side of the Sun, bands on the two giants, and more light once the traveller has been there.
        vec3 skin = SKIN[i] * (i == 4 || i == 5 ? 0.8 + 0.4 * smoothstep(0.35, 0.65, noise(vec3(1.0, vObj.y * 26.0, 3.0))) : 0.75 + 0.5 * noise(vObj * 16.0));
        float day = smoothstep(-0.5, 0.7, dot(N, normalize(vSunny))), been = smoothstep(r - 0.03, r + 0.02, at) * (1.0 - smoothstep(1.08, 1.2, trip));
        col = skin * (0.35 + 0.5 * light + 0.5 * day) + skin * pow(1.0 - facing, 3.0) * 0.3;
        glow = skin * (0.12 + 0.55 * been) * (0.4 + 0.6 * day);
      } else if (kind == ${SUN}) {
        float boil = noise(vObj * 9.0 + vec3(0.0, uTime * 0.35, 0.0)) * 0.6 + noise(vObj * 21.0 - vec3(uTime * 0.3, 0.0, 0.0)) * 0.4;
        col = mix(uSun3[0], uSun3[2], smoothstep(0.3, 0.68, boil + facing * 0.12));
        glow = col * (0.5 + 0.35 * boil);
      } else {
        // The same clock as the flat on the table, see relics.js.
        float hour = hourNow(), part = smoothstep(0.75, 1.0, fract(hour));
        int now = int(hour), next = (now + 1) % 4;
        vec3 tint = mix(TINT[now], TINT[next], part);
        float evening = mix(float(now == 3), float(next == 3), part);
        if (kind == ${CHALK}) {
          // A faint pencil line first, then the white one goes over it, again and again.
          float drawn = step(vGrow, fract(uTime / 30.0) * 1.9), fresh = drawn * exp(-26.0 * abs(fract(uTime / 30.0) * 1.9 - vGrow));
          col = mix(uAzure[2] * 0.62, vec3(0.93, 0.98, 1.0), drawn);
          glow = col * (0.05 + 0.13 * drawn) + vec3(0.7, 0.9, 1.0) * fresh * 0.6;
        } else if (kind == ${HOUR}) {
          int i = int(vGrow + 0.5);
          float on = float(i == now) * (1.0 - part) + float(i == next) * part;
          col = i == 3 ? vec3(0.80, 0.87, 0.98) : TINT[i];
          // The moon is a crescent.
          vec2 q = vec2(${(LEFT[1] - SKY[0] - Math.cos(WHEN[3]) * SKY[2]).toFixed(4)} - vObj.x, vObj.y - ${(LOW + SKY[1] + Math.sin(WHEN[3]) * SKY[2]).toFixed(4)});
          float dark = i == 3 ? dab(0.088, length(q - vec2(0.045, 0.028))) : 0.0;
          col = mix(col * (0.45 + 0.55 * on), uAzure[0], dark);
          glow = col * on * 0.75 * (1.0 - dark);
        } else {
          vec2 q = vec2(vGrow * ${W.toFixed(1)}, (vMore > 1.5 ? vMore - 2.0 : vMore) * ${H.toFixed(2)}), far = min(q, vec2(${W.toFixed(1)}, ${H.toFixed(2)}) - q), a = abs(fract(q * 10.0) - 0.5) / 10.0, b = abs(fract(q * 2.0) - 0.5) / 2.0;
          col = mix(uAzure[0] * 0.8, uAzure[1], light * 0.62 + (noise(vObj * 2.4) - 0.5) * 0.3);
          col = mix(col, uAzure[2], max(dab(0.003, 0.05 - max(a.x, a.y)) * 0.16, dab(0.004, 0.25 - max(b.x, b.y)) * 0.3));
          col = mix(col, vec3(0.93, 0.98, 1.0), dab(0.007, abs(min(far.x, far.y) - 0.07)));
          if (vMore > 1.5 && q.x > ${ROOM.left} && q.x < ${ROOM.right} && q.y > ${ROOM.floor} && q.y < ${ROOM.high}) {
            // Where the sun of this hour falls through the window, and the lamp at night.
            const vec2 FALL[4] = vec2[4](vec2(0.90, 0.42), vec2(0.42, 0.90), vec2(0.96, 0.22), vec2(0.96, 0.22));
            vec2 fall = mix(FALL[now], FALL[next], part);
            float at = q.y + (q.x - ${ROOM.left}) * fall.y / fall.x, sun = dab(${((ROOM.top - ROOM.sill) / 2).toFixed(3)}, abs(at - ${((ROOM.top + ROOM.sill) / 2).toFixed(3)})) * (1.0 - evening), lamp = evening * exp(-dot(q - vec2(1.6, 0.8), q - vec2(1.6, 0.8)) * 5.0);
            col = mix(col, tint, sun * 0.75);
            glow = tint * sun * 0.28 + vec3(1.0, 0.62, 0.26) * lamp * 0.3 * (1.0 - smoothstep(${(ROOM.high - 0.3).toFixed(2)}, ${ROOM.high}, q.y));
          }
          glow += col * 0.05;
        }
      }
    `,
  }))
  mesh.applyMatrix4(ship.frame)
  // It hides wood, so it comes first; and nobody sees it from far outside the hull.
  mesh.renderOrder = -1
  mesh.name = 'murals'
  Object.assign(mesh.userData, { lost: 45, noShade: true })
  return mesh
}
