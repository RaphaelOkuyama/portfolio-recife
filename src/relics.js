// What turns over the tables of the three cabins, one thing for each project: a jewelled heart for the heart clinics, a machine of planets for
// the trip from the Sun to Neptune, and the flat as a model that lives a whole day every half minute. They look toward -z.
import { BoxGeometry, CatmullRomCurve3, CircleGeometry, ExtrudeGeometry, FrontSide, MathUtils, Mesh, Path, Quaternion, Shape, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GILT, gouache, PART, PART_IN, SOFT, tones } from './gouache.js'
import { ball, block, build, lathe, part, piece, sweep, V } from './shapes.js'

const { lerp } = MathUtils
const { PI, sin, cos } = Math
const curve = (points, n) => new CatmullRomCurve3(points.map((p) => V(...p))).getPoints(n)
const floats = (name, list) => `const float ${name}[${list.length}] = float[${list.length}](${list.map((v) => v.toFixed(4))});`
const relic = (parts, paint) => new Mesh(mergeGeometries(parts), gouache({ side: FrontSide, defines: { CARVED: '' }, ...paint }))
const LOOK = 'vec3 eye = normalize(cameraPosition - vWorld); float facing = max(0.0, dot(N, eye)), gleam = max(0.0, dot(N, normalize(uSun + eye)));'

// ——— The heart. It beats, and the trace around it draws every beat.
const MUSCLE = 0, GOLD = 1, ARTERY = 2, VEIN = 3, TRACE = 4, BRASS = 6
// A chamber along a bent line. wall(t, b): a point on it, b turning from the front toward the left of the heart, so that vessels can lie on it.
function chamber(points, size, flat) {
  const line = new CatmullRomCurve3(points.map((p) => V(...p))), radius = (t) => size * sin(PI * t ** 0.72) ** 0.72
  const frame = (t) => { const way = line.getTangent(t), u = V(1, 0.13, 0.21).cross(way).normalize(); return [u, way.cross(u)] }
  const at = (t, a, out = 0) => { const [u, v] = frame(t), r = radius(t) + out, off = u.multiplyScalar(cos(a) * r).addScaledVector(v, sin(a) * r); off.z *= flat; return line.getPoint(t).add(off) }
  const wall = (t, b, out = 0.006) => { const [u, v] = frame(t), dir = V(-sin(b), 0, -cos(b)); return at(t, Math.atan2(v.dot(dir), u.dot(dir)), out) }
  const U = 18, S = 26, pos = [], index = []
  for (let i = 0; i <= U; i++) for (let j = 0; j < S; j++) {
    pos.push(...at((1 - cos((i / U) * PI)) / 2, (j / S) * 2 * PI))
    if (i < U) { const q = i * S + j, w = i * S + ((j + 1) % S); index.push(q, w, q + S, w, w + S, q + S) }
  }
  return { wall, skin: part(MUSCLE, build(pos, new Float32Array(pos.length / 3), index)) }
}
// A vessel that ends in a collar of gold.
function vessel(kind, points, r0, r1, sides = 12) {
  const line = curve(points, 12), end = line.at(-1), way = end.clone().sub(line.at(-2)).normalize()
  return [
    part(kind, sweep(line, (t) => lerp(r0, r1, t), sides, 0, 1, 3)),
    piece(GOLD, new TorusGeometry(r1 + 0.004, 0.022, 5, sides + 2).applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 0, 1), way)).translate(end.x, end.y, end.z)),
  ]
}
// One beat on the paper: a small wave, the spike, a slow wave. The spike comes a quarter into it, when the heart closes.
const beat = (x) => [[0.09, 0.032, 0.11], [0.212, 0.014, -0.1], [0.25, 0.018, 0.62], [0.288, 0.014, -0.2], [0.5, 0.055, 0.17]].reduce((y, [at, wide, high]) => y + high * Math.exp(-(((x - at) / wide) ** 2)), 0)
export function createHeart() {
  const left = chamber([[0.08, 0.62, 0.06], [0, 0.2, 0.05], [-0.16, -0.35, 0], [-0.36, -1.02, -0.1]], 0.56, 0.92)
  const right = chamber([[0.3, 0.62, -0.1], [0.28, 0.2, -0.2], [0.12, -0.3, -0.26], [-0.2, -0.8, -0.22]], 0.47, 0.85)
  const branch = (from, [t0, b0], [t1, b1], r, wave = 0.05) => part(GOLD, sweep(Array.from({ length: 15 }, (_, i) => { const k = i / 14; return from.wall(lerp(t0, t1, k), lerp(b0, b1, k) + sin(k * 11) * wave) }), (k) => lerp(r, r * 0.35, k), 6, 0, 1, 2))
  const ring = Array.from({ length: 199 }, (_, i) => { const s = i / 198, a = s * 2 * PI; return V(cos(a) * 1.3, beat((s * 3) % 1) * 0.72 - 0.06, sin(a) * 1.3) })
  return relic([
    left.skin, right.skin,
    ...[[0.4, 0.58, 0.42, 0.06, 0.85, 1.05, 1, 18], [0.2, 0.42, 0.66, -0.3, 1.2, 0.8, 0.9, 12], [0.42, -0.2, 0.5, 0.34, 1.15, 0.85, 0.8, 16], [0.17, -0.5, 0.5, -0.1, 0.9, 1.2, 1.1, 10]].map((b) => part(MUSCLE, ball(...b))),
    ...vessel(ARTERY, [[0.04, 0.45, 0], [0.1, 0.92, -0.02], [0.02, 1.24, 0.04], [-0.24, 1.3, 0.2], [-0.43, 1.02, 0.4], [-0.45, 0.62, 0.52]], 0.21, 0.15, 16),
    ...[[0.08, 0.02, 0.1], [-0.09, 0.09, 0], [-0.24, 0.18, -0.1]].flatMap(([x, z, lean]) => vessel(ARTERY, [[x, 1.22, z], [x + lean * 0.4, 1.5, z], [x + lean, 1.74, z]], 0.08, 0.062, 9)),
    ...vessel(VEIN, [[0.16, 0.4, -0.34], [0.04, 0.76, -0.38], [-0.14, 0.98, -0.26], [-0.4, 1.05, -0.08], [-0.76, 1.04, 0.02]], 0.2, 0.12, 14),
    ...vessel(VEIN, [[0, 0.84, -0.2], [0.22, 0.98, 0.16], [0.52, 1.0, 0.3], [0.82, 0.98, 0.34]], 0.13, 0.11),
    ...vessel(VEIN, [[0.55, 0.4, 0.06], [0.54, 0.9, 0.06], [0.52, 1.4, 0.03]], 0.17, 0.14),
    ...vessel(VEIN, [[0.52, 0.3, 0.16], [0.5, -0.1, 0.26], [0.47, -0.42, 0.3]], 0.16, 0.13),
    ...[0.12, -0.12].flatMap((y) => vessel(ARTERY, [[-0.4, 0.55 + y, 0.42], [-0.66, 0.58 + y, 0.5], [-0.86, 0.6 + y * 1.3, 0.54]], 0.09, 0.075, 9)),
    branch(left, [0.14, 0.52], [0.97, 0.2], 0.036, 0.04), branch(left, [0.3, 0.45], [0.62, 1.45], 0.024), branch(left, [0.47, 0.4], [0.8, 1.3], 0.02), branch(left, [0.16, 0.6], [0.2, 2.9], 0.032), branch(left, [0.19, 1.9], [0.75, 2.2], 0.022),
    branch(right, [0.14, -0.3], [0.2, -1.6], 0.034), branch(right, [0.2, -1.5], [0.9, -0.9], 0.03), branch(right, [0.36, -1.15], [0.6, -0.2], 0.02), branch(right, [0.55, -1.0], [0.78, 0.1], 0.018),
    part(TRACE, sweep(ring, () => 0.024, 4)),
    piece(BRASS, new TorusGeometry(1.44, 0.042, 7, 56).rotateX(PI / 2).translate(0, -0.06, 0)),
    ...[0, 1, 2].map((i) => { const a = (i / 3) * 2 * PI + 0.5, on = (r, y) => [cos(a) * r, y, sin(a) * r]; return part(BRASS, sweep(curve([on(1.44, -0.06), on(1.36, -0.55), on(0.92, -1.05), on(0.4, -1.27), on(0.02, -1.3)], 14), (t) => 0.03 + 0.02 * t, 7)) }),
    part(BRASS, lathe([[0, -1.62], [0.03, -1.58], [0.05, -1.5], [0.11, -1.42], [0.13, -1.34], [0.09, -1.26], [0.05, -1.22], [0, -1.21]], 14)),
  ], {
    vertexHead: PART.vertexHead,
    move: `${PART.move}
      if (aPart < 3.5) {
        // The chambers close, and a moment later the vessels swell.
        float shut = pow(max(0.0, sin(uTime * 5.0)), 6.0), after = pow(max(0.0, sin(uTime * 5.0 - 0.9)), 6.0), low = 1.0 - smoothstep(0.15, 0.7, p.y);
        vec3 middle = vec3(-0.05, 0.45, 0.0);
        p = mix(p, middle + (p - middle) * vec3(0.9, 0.93, 0.9), shut * low);
        p += n * 0.025 * after * (1.0 - low);
      }`,
    fixed: { uRuby: tones('ruby'), uWarm: tones('coral'), uCream: tones('peach'), uCool: tones('azure'), uGold: tones('bronze') },
    head: `${PART_IN} ${SOFT} ${GILT}`,
    paint: /* glsl */ `
      ${LOOK}
      float shut = pow(max(0.0, sin(uTime * 5.0)), 6.0);
      if (vPart == ${GOLD}.0 || vPart == ${BRASS}.0) {
        col = gilt(uGold, N, eye, light + 0.12, 1.0, 0.0, 0.0);
        glow = col * 0.1;
      } else if (vPart == ${TRACE}.0) {
        // The pen goes round once every three beats, and what it wrote fades behind it.
        float ink = exp(-3.5 * fract(uTime * 5.0 / ${(6 * PI).toFixed(4)} - vGrow));
        col = mix(vec3(0.05, 0.26, 0.24), vec3(0.62, 1.0, 0.86), ink);
        glow = vec3(0.35, 1.0, 0.78) * (0.12 + 0.95 * ink);
      } else {
        // Fibres wind around it from the base to the tip.
        float a = vObj.y * 1.7;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vObj.xz;
        float fibre = noise(vec3(q.x * 13.0, vObj.y * 2.6, q.y * 13.0)), broad = noise(vObj * 2.7 + 3.0);
        light += (fibre - 0.5) * 0.34 + 0.07;
        if (vPart == ${MUSCLE}.0) {
          col = mix(soft3(uRuby, light), soft3(uWarm, light), smoothstep(0.35, 0.75, broad + N.y * 0.15));
          // Pale where the vessels enter.
          col = mix(col, soft3(uCream, light), edge(0.71, broad * 0.45 + fibre * 0.16 + smoothstep(-0.1, 0.5, vObj.y) * 0.32) * 0.85);
        } else if (vPart == ${ARTERY}.0) col = soft3(uWarm, light);
        else col = soft3(uCool, light);
        // Enamel: a bright rim, a wet highlight.
        col = mix(col, vPart == ${VEIN}.0 ? uCool[2] : uCream[1], pow(1.0 - facing, 3.0) * 0.45);
        col += vec3(1.0, 0.95, 0.88) * (pow(gleam, 22.0) * 0.28 + pow(gleam, 110.0) * 0.6) * (0.4 + 0.6 * uSunny);
        glow = col * (0.1 + 0.24 * shut);
      }
    `,
  })
}

// ——— The planets, carried around a lamp by arms of brass. Kinds 10 to 17 are the planets, 20 to 27 their arms, 32 the Moon, 35 the rings of
// Saturn; 40 to 42 are gears.
const LAMP = 7, ENAMEL = 8, METAL = 9
// No planet touches another when it overtakes it, and nor do the rings of Saturn.
const ORBITS = [0.42, 0.555, 0.72, 0.875, 1.105, 1.5, 1.83, 2.02], SIZES = [0.05, 0.075, 0.08, 0.062, 0.16, 0.13, 0.095, 0.09], RINGS = [0.16, 0.225]
const SPEEDS = [1.5, 1.05, 0.8, 0.62, 0.36, 0.25, 0.17, 0.12], START = [0, 2.2, 4.1, 1.1, 5.3, 3.2, 0.6, 2.7]
const TURNS = [0.5, -0.75, -1.5], HUB = 0.565
function gear(kind, teeth, r, high, x = 0) {
  const shape = new Shape(), step = (2 * PI) / teeth
  for (let k = 0; k < teeth; k++) [[0, r - 0.045], [0.28, r - 0.04], [0.38, r], [0.62, r], [0.72, r - 0.04]].forEach(([at, d], i) => shape[k || i ? 'lineTo' : 'moveTo'](cos((k + at) * step) * d, sin((k + at) * step) * d))
  const holes = r > 0.2 ? 5 : 0
  for (let k = 0; k < holes; k++) shape.holes.push(new Path().absarc(cos((k / holes) * 2 * PI) * r * 0.55, sin((k / holes) * 2 * PI) * r * 0.55, r * 0.2, 0, 2 * PI, true))
  return piece(kind, new ExtrudeGeometry(shape, { depth: 0.036, bevelEnabled: false, curveSegments: 5 }).rotateX(PI / 2).translate(x, high, 0))
}
export function createPlanets() {
  const arms = ORBITS.flatMap((r, i) => {
    const y = -0.24 - i * 0.05
    return [
      part(20 + i, lathe([[0.058, y - 0.021], [0.092, y - 0.021], [0.098, y], [0.092, y + 0.021], [0.058, y + 0.021]], 16)),
      part(20 + i, sweep(curve([[0.08, y, 0], [r * 0.6, y, 0], [r - 0.07, y, 0], [r - 0.012, y + 0.04, 0], [r, y + 0.12, 0], [r, -SIZES[i] * 0.9, 0]], 14), () => 0.0125, 5)),
      part(10 + i, ball(SIZES[i], r, 0, 0, 1, 1, 1, [12, 14, 14, 12, 20, 18, 16, 16][i])),
    ]
  })
  const saturn = ORBITS[5], tilt = (g) => g.rotateX(0.42).rotateZ(-0.12).translate(saturn, 0, 0)
  return relic([
    ...arms,
    part(32, ball(0.022, ORBITS[2] + 0.06, 0.1, 0, 1, 1, 1, 9)),
    piece(35, tilt(lathe([[RINGS[0], 0], [0.19, 0.005], [RINGS[1], 0], [0.19, -0.005], [RINGS[0], 0]], 48))),
    part(LAMP, ball(0.26, 0, 0, 0, 1, 1, 1, 22)),
    part(METAL, lathe([[0, -0.1], [0.036, -0.1], [0.036, -0.21], [0.05, -0.22], [0.05, -0.84], [0.085, -0.87], [0.1, -0.9], [0.17, -0.925], [0.17, -0.95]].reverse(), 18)),
    part(METAL, lathe([[0, -1.07], [0.86, -1.07], [0.93, -1.05], [0.955, -1.01], [0.93, -0.965], [0.885, -0.95], [0.86, -0.965], [0.86, -0.99]], 48)),
    piece(ENAMEL, new CircleGeometry(0.87, 48).rotateX(-PI / 2).translate(0, -0.985, 0)),
    ...[0, 1, 2].map((i) => part(METAL, ball(0.085, cos(i * 2.0944) * 0.72, -1.12, sin(i * 2.0944) * 0.72, 1, 0.75, 1, 12))),
    gear(40, 32, 0.42, -0.7), gear(41, 22, 0.29, -0.76), gear(42, 11, 0.15, -0.7, HUB),
    part(METAL, lathe([[0.05, -0.98], [0.03, -0.94], [0.022, -0.9], [0.022, -0.68], [0.035, -0.67], [0.035, -0.65], [0, -0.64]], 10).translate(HUB, 0, 0)),
  ], {
    vertexHead: `${PART.vertexHead} varying vec3 vLamp; ${floats('SPEED', SPEEDS)} ${floats('START', START)} ${floats('TURN', TURNS)}`,
    // vLamp: the way to the lamp, which lights one side of each planet.
    move: `${PART.move}
      if (aPart > 9.5) {
        int i = int(mod(aPart, 10.0) + 0.5);
        float a = aPart > 39.5 ? uTime * TURN[i] : START[i] + uTime * SPEED[i], hub = aPart > 41.5 ? ${HUB} : 0.0;
        mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
        p.xz = turn * (p.xz - vec2(hub, 0.0)) + vec2(hub, 0.0);
        n.xz = turn * n.xz;
      }
      vLamp = mat3(modelMatrix) * -p;`,
    fixed: { uGold: tones('bronze'), uInk: tones('ink'), uSun3: tones('yellow') },
    head: `${PART_IN} ${SOFT} ${GILT} varying vec3 vLamp; ${floats('ORBIT', ORBITS)} ${floats('SIZE', SIZES)}`,
    paint: /* glsl */ `
      ${LOOK}
      if (vPart == ${LAMP}.0) {
        float boil = noise(vObj * 11.0 + vec3(0.0, uTime * 0.35, 0.0)) * 0.6 + noise(vObj * 27.0 - vec3(uTime * 0.3, 0.0, 0.0)) * 0.4;
        col = mix(uSun3[0], uSun3[2], smoothstep(0.3, 0.68, boil + facing * 0.12));
        glow = col * (0.55 + 0.35 * boil);
      } else if (vPart > 9.5 && vPart < 19.5 || vPart == 32.0 || vPart == 35.0) {
        int i = vPart == 32.0 ? 2 : vPart == 35.0 ? 5 : int(vPart) - 10;
        vec3 q = (vObj - vec3(ORBIT[i], 0.0, 0.0)) / SIZE[i];
        // Each one turns on itself too.
        float a = uTime * (i < 4 ? 0.5 : 0.9);
        q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz;
        float grain = noise(q * 2.4 + float(i) * 7.0), fine = noise(q * 6.0 + float(i) * 3.0), high = abs(q.y);
        vec3 skin;
        if (vPart == 32.0) skin = vec3(0.72, 0.74, 0.76);
        else if (vPart == 35.0) {
          float r = length(vObj - vec3(ORBIT[5], 0.0, 0.0));
          skin = mix(vec3(0.86, 0.68, 0.42), vec3(1.0, 0.92, 0.72), smoothstep(0.4, 0.6, fract(r * 40.0))) * (1.0 - 0.75 * (1.0 - edge(0.004, abs(r - 0.2))));
        } else if (i == 0) skin = mix(vec3(0.30, 0.25, 0.24), vec3(0.66, 0.58, 0.52), edge(0.46, fine));
        else if (i == 1) skin = mix(vec3(0.85, 0.55, 0.25), vec3(1.0, 0.86, 0.58), smoothstep(0.35, 0.65, noise(vec3(q.x, q.y * 3.5 + grain, q.z) * 1.6)));
        else if (i == 2) {
          skin = mix(vec3(0.03, 0.24, 0.62), vec3(0.16, 0.55, 0.25), edge(0.54, grain));
          skin = mix(skin, vec3(1.0), max(edge(0.6, noise(q * vec3(3.0, 5.0, 3.0) + uTime * 0.05)), edge(0.86, high + fine * 0.1)));
        } else if (i == 3) skin = mix(mix(vec3(0.5, 0.13, 0.05), vec3(0.86, 0.36, 0.15), edge(0.45, grain * 0.7 + fine * 0.3)), vec3(1.0), edge(0.92, high + fine * 0.08));
        else if (i == 4) {
          float band = noise(vec3(0.0, q.y * 4.2 + (fine - 0.5) * 0.35, 0.0)), spot = length((q - vec3(0.62, -0.36, 0.7)) * vec3(1.0, 1.9, 1.0));
          skin = mix(vec3(0.62, 0.30, 0.15), vec3(1.0, 0.88, 0.70), smoothstep(0.36, 0.62, band));
          skin = mix(vec3(0.76, 0.18, 0.08), skin, edge(0.3, spot));
        } else if (i == 5) skin = mix(vec3(0.74, 0.55, 0.30), vec3(1.0, 0.89, 0.62), smoothstep(0.3, 0.7, noise(vec3(1.0, q.y * 5.0, 1.0))));
        else if (i == 6) skin = mix(vec3(0.36, 0.76, 0.78), vec3(0.74, 0.96, 0.93), smoothstep(-0.9, 0.9, q.y + (grain - 0.5) * 0.5));
        else skin = mix(vec3(0.05, 0.16, 0.60), vec3(0.22, 0.48, 0.96), smoothstep(0.35, 0.6, noise(vec3(q.x * 0.7, q.y * 4.0, q.z * 0.7) + 5.0)));
        // Day on the side of the lamp, and a thin line of air around it.
        float day = vPart == 35.0 ? 0.85 : smoothstep(-0.25, 0.6, dot(N, normalize(vLamp)));
        col = skin * (0.16 + 0.24 * light + 0.75 * day) + skin * pow(1.0 - facing, 3.0) * 0.35;
        glow = skin * day * 0.2;
      } else if (vPart == ${ENAMEL}.0) {
        // Night in blue enamel: a circle for each orbit, twelve hours, and stars.
        float r = length(vObj.xz) / 0.87, a = atan(vObj.x, vObj.z) / 0.5236, lamp = 1.0 / (1.0 + 5.0 * r * r);
        col = mix(vec3(0.012, 0.03, 0.12), vec3(0.03, 0.10, 0.30), 0.4 * light + 0.6 * lamp);
        float line = min(abs(fract(r * 8.0) - 0.5) / 8.0, abs(fract(a) - 0.5) * r * 0.45), ring = step(r, 0.96) * step(0.2, r);
        vec2 cell = vObj.xz * 13.0;
        float star = 1.0 - edge(0.02 + 0.1 * hash(vec3(floor(cell), 1.0)) * step(0.55, hash(vec3(floor(cell), 4.0))), length(fract(cell) - 0.5));
        col = mix(col, uGold[2], max((1.0 - edge(0.0035, line)) * ring * 0.8, star));
        glow = vec3(1.0, 0.8, 0.45) * (star * 0.45 + 0.05 * lamp);
      } else {
        // The lamp shines on the brass from the middle.
        float warm = max(0.0, dot(N, normalize(vLamp)) * 0.7 + 0.3) / (1.0 + 2.2 * dot(vLamp, vLamp));
        col = gilt(uGold, N, eye, light + 0.1 + warm * 0.3, 1.0, 0.0, 0.0);
        glow = uGold[2] * warm * 0.35 + col * 0.06;
      }
    `,
  })
}

// ——— The flat: cut at the height of a table, on the plan it was read from. Everything stands on y = FLAT.
const PLAN = 0, WALL = 1, BOARDS = 2, TILES = 3, CLOTH = 4, LINEN = 6, WOOD = 7, DARK = 8, GREEN = 9, LIGHT = 10, RUG = 11, PANE = 12, STEEL = 13
const FLAT = -1.2, X = 1.08, Z = 0.73, HIGH = 0.34, SILL = 0.1
// Openings to the light: on which side, and from where to where.
const WINDOWS = [['z', -0.88, -0.12], ['z', 0.46, 0.88], ['x', -0.34, 0.3]]
export function createFlat() {
  const box = (kind, w, h, d, x, y, z) => piece(kind, new BoxGeometry(w, h, d).translate(x, FLAT + y + h / 2, z)), soft = (kind, w, h, d, x, y, z, cut = 0.018) => piece(kind, block(w, h, d, x, FLAT + y + h / 2, z, cut))
  // A wall along x or z, from one end to the other.
  const along = (x0, x1, z, h = HIGH) => box(WALL, x1 - x0, h, 0.05, (x0 + x1) / 2, 0, z), across = (z0, z1, x, h = HIGH) => box(WALL, 0.05, h, z1 - z0, x, 0, (z0 + z1) / 2)
  const pane = ([side, a, b]) => (side === 'z' ? box(PANE, b - a, HIGH - SILL - 0.02, 0.012, (a + b) / 2, SILL, -Z) : box(PANE, 0.012, HIGH - SILL - 0.02, b - a, -X, SILL, (a + b) / 2))
  const leaves = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 0.05 + (i % 3) * 0.02; return sweep([V(0, 0, 0), V(cos(a) * r * 0.6, 0.1, sin(a) * r * 0.6), V(cos(a) * r * 1.7, 0.13 + (i % 4) * 0.025, sin(a) * r * 1.7)], (t) => 0.004 + 0.03 * sin(PI * Math.min(1, t * 0.9 + 0.06)), 5, 0, 1, 1).scale(1, 1, 1) })
  return relic([
    soft(WOOD, 2.72, 0.09, 2.02, 0, -0.17, 0, 0.025), soft(PLAN, 2.58, 0.035, 1.88, 0, -0.085, 0, 0.008),
    box(BOARDS, 1.34, 0.05, Z * 2, -X + 0.67, -0.05, 0), box(BOARDS, X * 2 - 1.34, 0.05, 0.9, X - 0.41, -0.05, -Z + 0.45), box(TILES, X * 2 - 1.34, 0.05, Z * 2 - 0.9, X - 0.41, -0.05, Z - 0.28),
    // Outside: low under the windows, full beside them.
    along(-X - 0.025, X + 0.025, -Z, SILL), along(-X - 0.025, -0.88, -Z), along(-0.12, 0.46, -Z), along(0.88, X + 0.025, -Z),
    across(-Z, Z, -X, SILL), across(-Z, -0.34, -X), across(0.3, Z, -X), along(-X - 0.025, X + 0.025, Z), across(-Z, Z, X),
    // Inside: the bedroom, the bathroom and their doors.
    across(-Z, -0.12, 0.26), across(0.12, 0.3, 0.26), across(0.52, Z, 0.26), along(0.26, X, 0.17),
    ...WINDOWS.map(pane),
    // Bed.
    soft(WOOD, 0.46, 0.07, 0.6, 0.79, 0, -0.38), soft(LINEN, 0.43, 0.07, 0.57, 0.79, 0.06, -0.38, 0.025), soft(CLOTH, 0.45, 0.075, 0.36, 0.79, 0.065, -0.49, 0.03), ...[0.69, 0.89].map((x) => soft(LINEN, 0.15, 0.05, 0.1, x, 0.13, -0.17, 0.022)),
    box(WOOD, 0.46, 0.2, 0.03, 0.79, 0, -0.07), soft(WOOD, 0.13, 0.13, 0.13, 0.48, 0, -0.14), part(LIGHT, ball(0.042, 0.48, FLAT + 0.2, -0.14, 1, 1, 1, 10)), box(WOOD, 0.3, 0.3, 0.14, 0.45, 0, 0.08),
    // Living room: sofa, table, screen, rug, lamp, plant.
    soft(CLOTH, 0.26, 0.1, 0.72, -0.86, 0.02, 0.0, 0.03), soft(CLOTH, 0.08, 0.2, 0.72, -0.98, 0.02, 0.0, 0.03), ...[-0.39, 0.39].map((z) => soft(CLOTH, 0.27, 0.15, 0.08, -0.86, 0.02, z, 0.03)), ...[-0.16, 0.18].map((z) => soft(RUG, 0.06, 0.12, 0.14, -0.9, 0.12, z, 0.025)),
    box(RUG, 0.62, 0.008, 0.8, -0.44, 0.001, 0.0), soft(WOOD, 0.24, 0.025, 0.36, -0.46, 0.075, 0.0), ...[[-0.55, -0.14], [-0.37, -0.14], [-0.55, 0.14], [-0.37, 0.14]].map(([x, z]) => box(DARK, 0.016, 0.075, 0.016, x, 0, z)),
    box(WOOD, 0.1, 0.08, 0.5, 0.17, 0, -0.42), box(DARK, 0.018, 0.2, 0.4, 0.2, 0.09, -0.42),
    part(DARK, lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0.008, 0.018], [0.008, 0.29], [0, 0.29]], 8).translate(-0.93, FLAT, -0.55)), part(LIGHT, lathe([[0.055, 0.28], [0.07, 0.28], [0.045, 0.37], [0, 0.375]], 12).translate(-0.93, FLAT, -0.55)),
    part(LINEN, lathe([[0, 0], [0.05, 0], [0.066, 0.09], [0.055, 0.09], [0.05, 0.075], [0, 0.075]], 12).translate(0.12, FLAT, 0.02)), ...leaves.map((g) => part(GREEN, g.translate(0.12, FLAT + 0.07, 0.02))),
    // Kitchen along the back wall, with a table for two.
    soft(LINEN, 0.84, 0.17, 0.2, -0.44, 0, 0.6), box(DARK, 0.84, 0.015, 0.21, -0.44, 0.17, 0.6), box(STEEL, 0.14, 0.006, 0.12, -0.62, 0.186, 0.6), box(DARK, 0.15, 0.004, 0.14, -0.28, 0.186, 0.6), ...[[-0.315, 0.565], [-0.245, 0.565], [-0.315, 0.635], [-0.245, 0.635]].map(([x, z]) => piece(RUG, new TorusGeometry(0.02, 0.005, 5, 12).rotateX(PI / 2).translate(x, FLAT + 0.192, z))), soft(STEEL, 0.17, 0.32, 0.19, -0.95, 0, 0.6),
    part(WOOD, lathe([[0, 0.14], [0.14, 0.14], [0.145, 0.15], [0.14, 0.162], [0, 0.162]], 20).translate(-0.05, FLAT, 0.3)), box(DARK, 0.02, 0.14, 0.02, -0.05, 0, 0.3), ...[[-0.24, 0.3], [0.1, 0.42]].map(([x, z]) => part(RUG, lathe([[0, 0], [0.045, 0], [0.03, 0.05], [0.05, 0.1], [0, 0.105]], 10).translate(x, FLAT, z))),
    // Bathroom.
    soft(LINEN, 0.3, 0.02, 0.36, 0.9, 0, 0.5, 0.008), box(PANE, 0.012, 0.3, 0.36, 0.745, 0, 0.5), soft(LINEN, 0.1, 0.09, 0.13, 0.6, 0, 0.62, 0.03), soft(LINEN, 0.12, 0.14, 0.05, 0.6, 0.02, 0.68, 0.015), soft(LINEN, 0.16, 0.04, 0.11, 0.46, 0.13, 0.25, 0.015),
  ], {
    vertexHead: PART.vertexHead,
    move: PART.move,
    fixed: { uChalk: tones('foam'), uFloor: tones('flesh'), uWood: tones('wood'), uLagoon: tones('lagoon'), uCoral: tones('coral'), uInk: tones('ink'), uLeaf: tones('lime'), uSteel: tones('stone'), uAzure: tones('azure') },
    head: `${PART_IN} ${SOFT}
      // Does the sun reach this point through the window? a, b: from where to where it is open, along the wall.
      float through(float gone, float side, float high, vec2 open) {
        return gone > 0.0 && high > ${(FLAT + SILL).toFixed(3)} && high < ${(FLAT + HIGH + 0.2).toFixed(3)} ? smoothstep(open.x - 0.01, open.x + 0.01, side) * (1.0 - smoothstep(open.y - 0.01, open.y + 0.01, side)) : 0.0;
      }`,
    paint: /* glsl */ `
      ${LOOK}
      // Four hours of the day, as in the project: morning from the side, noon, a low red sun, and night with the lamps on.
      float hour = fract(uTime / 32.0) * 4.0, part = smoothstep(0.75, 1.0, fract(hour));
      int now = int(hour), next = (now + 1) % 4;
      const vec3 FROM[4] = vec3[4](vec3(-0.85, 0.42, -0.22), vec3(-0.28, 0.85, -0.6), vec3(0.5, 0.34, -0.8), vec3(0.6, 0.12, -0.8));
      const vec3 TINT[4] = vec3[4](vec3(1.0, 0.80, 0.56), vec3(1.0, 0.96, 0.88), vec3(1.0, 0.46, 0.20), vec3(0.10, 0.16, 0.34));
      vec3 from = normalize(mix(FROM[now], FROM[next], part)), tint = mix(TINT[now], TINT[next], part);
      float evening = mix(float(now == 3), float(next == 3), part), t1 = (${(-Z).toFixed(3)} - vObj.z) / from.z, t2 = (${(-X).toFixed(3)} - vObj.x) / from.x;
      vec3 a = vObj + from * t1, b = vObj + from * t2;
      bool inside = abs(vObj.x) < ${(X - 0.02).toFixed(3)} && abs(vObj.z) < ${(Z - 0.02).toFixed(3)};
      float sun = inside ? max(max(through(t1, a.x, a.y, vec2(-0.88, -0.12)) * step(vObj.x, 0.26), through(t1, a.x, a.y, vec2(0.46, 0.88)) * step(0.26, vObj.x)), from.x < 0.0 ? through(t2, b.z, b.y, vec2(-0.34, 0.30)) * step(vObj.x, 0.26) : 0.0) : 0.0;
      // The two lamps.
      vec3 l1 = vec3(-0.93, ${(FLAT + 0.3).toFixed(3)}, -0.55) - vObj, l2 = vec3(0.48, ${(FLAT + 0.22).toFixed(3)}, -0.14) - vObj;
      float lamps = inside ? step(vObj.x, 0.26) / (1.0 + 9.0 * dot(l1, l1)) + step(0.26, vObj.x) / (1.0 + 14.0 * dot(l2, l2)) : 0.0;
      light += 0.1;
      if (vPart == ${PLAN}.0) {
        // The plan in white on blue, with its measures.
        vec2 q = vObj.xz, far = abs(q) - vec2(${X}, ${Z});
        float grid = min(abs(fract(q.x * 8.0) - 0.5), abs(fract(q.y * 8.0) - 0.5)) / 8.0, out1 = max(far.x, far.y), measure = min(abs(out1 - 0.1), max(abs(fract((far.x > far.y ? q.y : q.x) * 4.0) - 0.5) * 0.25, abs(out1 - 0.1) - 0.022));
        col = mix(uAzure[0] * 0.8, uAzure[1], light * 0.7);
        col = mix(col, uAzure[2], (1.0 - edge(0.003, grid)) * 0.35);
        col = mix(col, vec3(1.0), (1.0 - edge(0.004, measure)) * step(0.5, N.y));
      } else if (vPart == ${WALL}.0) {
        col = soft3(uChalk, light);
        // Cut through: the section is painted red, as in a drawing.
        col = mix(col, uCoral[1], step(0.9, N.y) * step(${(FLAT + 0.2).toFixed(3)}, vObj.y));
      } else if (vPart == ${BOARDS}.0) {
        vec2 q = vec2(vObj.x * 1.6 + floor(vObj.z * 16.0) * 0.37, vObj.z * 16.0);
        col = soft3(uFloor, light + (hash(vec3(floor(q), 2.0)) - 0.5) * 0.24 + (noise(vec3(vObj.x * 5.0, 1.0, vObj.z * 70.0)) - 0.5) * 0.2) * mix(0.6, 1.0, edge(0.06, min(fract(q.y), 1.0 - fract(q.y))));
      } else if (vPart == ${TILES}.0) {
        vec2 q = vObj.xz * 11.0;
        col = soft3(uChalk, light - 0.16 * mod(floor(q.x) + floor(q.y), 2.0)) * mix(0.7, 1.0, edge(0.06, min(min(fract(q.x), 1.0 - fract(q.x)), min(fract(q.y), 1.0 - fract(q.y)))));
      } else if (vPart == ${CLOTH}.0) col = soft3(uLagoon, light + (noise(vObj * 60.0) - 0.5) * 0.22);
      else if (vPart == ${LINEN}.0) col = soft3(uChalk, light + (noise(vObj * 14.0) - 0.5) * 0.12);
      else if (vPart == ${WOOD}.0) col = soft3(uWood, light + (noise(vObj * vec3(6.0, 50.0, 40.0)) - 0.5) * 0.3);
      else if (vPart == ${DARK}.0) col = soft3(uInk, light) + 0.25 * pow(gleam, 24.0);
      else if (vPart == ${GREEN}.0) col = soft3(uLeaf, light);
      else if (vPart == ${RUG}.0) col = mix(soft3(uCoral, light), uChalk[1], edge(0.72, sin(vObj.z * 52.0) * 0.5 + 0.5) * step(vObj.y, ${(FLAT + 0.02).toFixed(3)}));
      else if (vPart == ${STEEL}.0) col = soft3(uSteel, light) + 0.35 * pow(gleam, 18.0);
      else if (vPart == ${PANE}.0) { col = mix(vec3(0.55, 0.80, 0.86), tint, 0.5) * (0.5 + 0.5 * light) + 0.5 * pow(gleam, 30.0); glow = tint * 0.3; }
      if (vPart == ${LIGHT}.0) {
        col = mix(uChalk[1], vec3(1.0, 0.86, 0.56), evening);
        glow = vec3(1.0, 0.70, 0.32) * (0.12 + 0.95 * evening);
      } else if (vPart != ${PANE}.0) {
        vec3 base = col;
        if (inside) col = base * (mix(vec3(0.66), tint, 0.32) * (1.0 - 0.6 * evening) + tint * sun * 0.75 * (1.0 - evening));
        glow = base * (0.07 + tint * sun * 0.34 * (1.0 - evening) + vec3(1.0, 0.62, 0.26) * lamps * evening * 1.1);
      }
    `,
  })
}
