// The sperm whale against the giant squid, in the open water between the ship and the temple. Every click of the whale lights the sea for a
// moment and shows it nearer. It knocks the squid over, circles it, gets a line around its own head and drags the squid along; it drives it into
// the ground and puts it out with the loudest click there is. The squid comes back to life before the eyes of the visitor, and the second round
// goes up in a whirl that takes the visitor along, and out of the water. One cold light stands behind them, wherever the visitor looks from.
import { CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Matrix4, Mesh, NearestFilter, RGBAFormat, Vector2, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { drops, FOAM, glows, puffs, sparks, strokes, track, wakes, wall } from './glints.js'
import { gouache, night as dim, PART, PART_IN, shapeFirst, shared, SOFT, tones } from './gouache.js'
import { t as say } from './lang.js'
import { ball, grid, part, V } from './shapes.js'
import { angleDiff } from './swim.js'
import { colliders, floor, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils, { sin, cos, PI } = Math
const ARENA = V(2, -17, 186)
// When it happens, in seconds: the blow, the line on its head, all arms around it, the ground, the loudest click, the squid awake, all arms around
// it again, the whirl, the lens out of the water, the whale out of it, back into it, the lens too, the end.
const RAM = 8, LINE = 11, GRIP = 13.7, GROUND = 17, CLICK = 20.6, AWAKE = 25, AGAIN = 32.8, WHIRL = 33.8, LEAVE = 37.2, OUT = 37.6, BACK = 40.6, CUT = 41.9, OVER = 55
// Over the water the lens looks this way, toward the sun or the moon, and the whale goes over it from the left to the right.
const VIEW = V(-0.387, 0, 0.922)
const own = (...c) => ({ value: c.map((x) => new Color(x)) })
const HIDE = { uTone: own('#2B3A4A', '#8799A8', '#EAF2F2'), uPale: own('#7C8C9C', '#D3DFE3', '#FBFFFF'), uFlesh: own('#5A2C3C', '#C27A88', '#F4C8C0'), uIvory: own('#A49A84', '#EFE8D2', '#FFFFFF') }
const RED = { uTone: own('#3A0516', '#B81B34', '#FF8A5C'), uPale: own('#8C3440', '#F2A288', '#FFEBD6'), uGhost: own('#7F8F96', '#E4ECE8', '#FFFFFF') }
const WATER = { CARVED: '', SEEN: 'mix(cameraPosition, vWorld, 0.42)' }
// The light behind them, with a softer one from above on the side of the lens, or they would be shadows; and the edge the first one draws.
const EDGE = /* glsl */ `
  float lit(vec3 N, vec3 at) { return dot(N, normalize(uLure.xyz - at)); }
  float lamps(vec3 N, vec3 at) { return 0.42 * (lit(N, at) * 0.5 + 0.5) + 0.62 * (dot(N, normalize(normalize(cameraPosition - at) * 0.6 + vec3(0.0, 0.9, 0.0))) * 0.5 + 0.5); }
  vec3 rim(vec3 N, vec3 at) { vec3 eye = normalize(cameraPosition - at); return vec3(0.42, 0.86, 1.0) * uMurk * min(1.6, uLure.w) * pow(1.0 - max(0.0, dot(N, eye)), 2.6) * smoothstep(-0.25, 0.7, lit(N, at)); }
`

// ——— The sperm whale. It looks along z, 15.6 long. Half its width, how far its back and its belly are from the middle line, and how high
// that line runs, from the nose to the tail.
const GIRTH = [[7.7, 0.02, 0.02, 0.02, 0.45], [7.62, 0.5, 0.6, 0.45, 0.45], [7.35, 0.88, 1.08, 0.72, 0.42], [6.7, 1.12, 1.38, 0.86, 0.4], [5.5, 1.24, 1.5, 0.92, 0.38], [4, 1.32, 1.52, 1, 0.32], [2.8, 1.38, 1.5, 1.3, 0.25], [1.4, 1.5, 1.48, 1.62, 0.15], [-0.3, 1.5, 1.42, 1.66, 0.05], [-2.3, 1.22, 1.22, 1.34, 0.02], [-4.2, 0.8, 0.92, 0.92, 0.02], [-5.8, 0.46, 0.62, 0.58, 0.02], [-7, 0.26, 0.36, 0.32, 0.02], [-7.9, 0.16, 0.1, 0.1, 0.02]]
const girth = track(GIRTH.map(([z, ...r]) => [-z, ...r]))
// A point of its skin: how far along, which way round, 0 is up, and how far off it.
let ring = [], ringAt = NaN
function skin(z, a, off = 0) {
  if (z !== ringAt) ring = girth(-(ringAt = z))
  const [w, up, low, y] = ring, n = 2 / (2.05 + 1.9 * smoothstep(z, 1.6, 5)), k = cos(a), q = sin(a), bump = 0.34 * Math.exp(-(((z + 2.9) / 0.55) ** 2)) + (z < -3.4 && z > -6.6 ? 0.1 * Math.max(0, sin(z * 7.5)) : 0)
  const p = V(Math.sign(q) * Math.abs(q) ** n * (w + off), y + Math.sign(k) * Math.abs(k) ** n * ((k > 0 ? up + bump * Math.max(0, k) ** 6 : low) + off), z)
  p.z += 0.2 * p.y * smoothstep(z, 5.4, 7.4)
  return p
}
// Its lower jaw turns on a hinge. Shut, it lies in a trough under the head, a little shorter than the brow, with every tooth inside.
const HINGE = V(0, -0.72, 2.45), JAW = 4.3, jawAt = (s) => V(0, HINGE.y + 0.36 * s * s, HINGE.z + JAW * s), jawWide = (s) => 0.44 + 0.7 * (1 - s) ** 2.6, jawTall = (s) => 0.27 + 0.3 * (1 - s) ** 1.6, jawEnd = (s) => Math.sqrt(Math.max(0, 1 - s ** 12)) * (0.86 + 0.14 * smoothstep(s, 0, 0.12))
const TEETH = 12, toothAt = (i) => 0.24 + (0.71 * i) / (TEETH - 1)
// The body with that trough, from -1 to 1 around it, 0 below. The columns up to LIP lie in the mouth, and the last of them is its lip.
const LIP = 6 / 32, trough = (z) => smoothstep(z, 2.6, 3.2) * (1 - smoothstep(z, 6.76, 6.98)), lipAt = (z) => jawWide(clamp((z - HINGE.z) / JAW, 0, 1)) + 0.08
// How far around the skin its lip is from the lowest point, and that point of the lip.
const lipTurn = (z) => Math.asin(Math.min(1, lipAt(z) / skin(z, PI / 2).x) ** ((2.05 + 1.9 * smoothstep(z, 1.6, 5)) / 2)), lips = (z) => skin(z, PI + lipTurn(z))
function hull(z, t) {
  const side = Math.sign(t), q = Math.abs(t) / LIP, deep = trough(z), wide = lipAt(z), edge = lerp(LIP * PI, lipTurn(z), smoothstep(z, 1.2, 2.6) * (1 - smoothstep(z, 7, 7.4)))
  const p = skin(z, PI + side * (q < 1 ? q * edge : lerp(edge, PI, (q - 1) / (1 / LIP - 1)))), lip = 0.06 * deep * Math.exp(-(((q - 1.05) / 0.16) ** 2))
  if (q < 1 && deep > 0) p.lerp(skin(z, PI + edge).setX(side * wide * sin(q * PI / 2)).add(V(0, 0.55 * cos(q * PI / 2) ** 0.7, 0)), deep)
  p.y -= lip
  return p
}
const EYE = skin(2.3, -PI / 2 - 0.2, -0.02).add(V(-0.07, 0, 0))
// Parts: 0 body, 1 fins, 2 jaw, 3 tongue and cheeks, 4 teeth, 5 lids, 6 eyes, 7 the rings that suckers leave, 8 throat.
function whaleShape() {
  const plank = ({ base, span, back, up, long, wide, thick, curl = 0 }) => grid(20, 16, (u, v) => {
    const a = v * PI * 2, c = wide(u), h = thick * (1 - u * 0.75)
    return base.clone().addScaledVector(span, u * long).addScaledVector(up, curl * u * u + sin(a) * h * (0.4 + 0.6 * Math.abs(sin(a)))).addScaledVector(back, u * u * long * 0.42 + c * (0.5 - 0.5 * cos(a)))
  })
  // Half of its rows are in the head, where the mouth is.
  const along = (u) => (u < 0.47 ? lerp(7.7, 2.4, u / 0.47) : lerp(2.4, -7.9, (u - 0.47) / 0.53))
  const all = [part(0, grid(150, 64, (u, v) => hull(along(u), v * 2 - 1), true, (u, v) => trough(along(u)) * Math.max(0, 1 - (Math.abs(v * 2 - 1) / LIP) ** 3)))]
  for (const s of [-1, 1]) {
    all.push(part(1, plank({ base: V(s * 0.05, 0.02, -7), span: V(s, 0.05, 0), back: V(0, 0, -1), up: V(0, 1, 0), long: 3.3, wide: (u) => lerp(1.75, 0.08, u ** 0.75), thick: 0.16, curl: 0.42 })))
    all.push(part(1, plank({ base: V(s * 1.2, -1.05, 1.9), span: V(s * 0.72, -0.62, -0.32).normalize(), back: V(0, -0.1, -1).normalize(), up: V(s * 0.6, 0.8, 0).normalize(), long: 1.9, wide: (u) => 0.95 * Math.sqrt(Math.max(0, 1 - (u * 0.98) ** 3)), thick: 0.13, curl: -0.2 })))
    const lid = skin(2.3, s * (PI / 2 + 0.2), -0.05)
    all.push(part(5, ball(1, lid.x, lid.y, lid.z, 0.12, 0.2, 0.32, 20)), part(6, ball(0.13, s * -EYE.x, EYE.y, EYE.z, 1, 1, 1, 20)))
  }
  // Round below. Above, its lips stand higher than the floor of the mouth between them.
  all.push(part(2, grid(60, 28, (u, v) => {
    const s = 1 - (1 - u) ** 1.5, a = v * PI * 2, x = sin(a), y = cos(a) < 0 ? cos(a) : 0.45 * Math.sqrt(1 - x ** 6) - 0.4 * (1 - smoothstep(Math.abs(x), 0.4, 0.8))
    return jawAt(s).add(V(x * jawWide(s) * jawEnd(s), y * jawTall(s) * jawEnd(s), 0))
  }, true, (u, v) => 0.5 + 0.5 * cos(v * PI * 2))))
  all.push(part(3, grid(16, 12, (u, v) => { const s = 0.04 + 0.6 * u, a = v * PI * 2, k = sin(PI * Math.min(1, 0.25 + 0.75 * u)) ** 0.6; return jawAt(s).add(V(sin(a) * 0.5 * k * jawWide(s), (0.04 + 0.13 * cos(a)) * k, 0)) }, true, () => 1)))
  // The skin between the two jaws in the corners of the mouth lies folded until it opens. So does that of the throat.
  for (const s of [-1, 1]) all.push(part(3, grid(8, 10, (u, v) => {
    const z = 2.5 + v * 0.95, k = (z - HINGE.z) / JAW, fold = sin(PI * u)
    return lips(z).setX(s * (lipAt(z) - 0.03)).add(V(0, 0.08, 0)).lerp(jawAt(k).add(V(s * 0.86 * jawWide(k) * jawEnd(k), 0.3 * jawTall(k), 0)), u).add(V(-0.12 * s * fold, 0, -0.25 * v * fold))
  }, false, (u) => u)))
  all.push(part(8, grid(16, 14, (u, v) => {
    const z = lerp(1.1, HINGE.z + 0.34 * JAW, u), s = Math.max(0, z - HINGE.z) / JAW, x = v * 2 - 1
    return V(x * lerp(1.15, jawWide(0.34), u), lerp(skin(z, PI).y, jawAt(s).y - jawTall(s), smoothstep(z, 2.2, 3)) + 0.03 + 0.5 * x * x, z)
  }, false, (u) => u)))
  for (let i = 0; i < TEETH; i++) for (const s of [-1, 1]) {
    const k = toothAt(i), root = jawAt(k).add(V(s * jawWide(k) * jawEnd(k) * 0.78, jawTall(k) * jawEnd(k) * 0.34, 0)), way = V(s * 0.08, 1, -0.06).normalize(), side = V(1, 0, 0), third = V().crossVectors(way, side), big = 0.75 + 0.3 * sin(PI * (i + 1) / (TEETH + 1))
    all.push(part(4, grid(7, 10, (u, v) => { const a = v * PI * 2, h = sin(u * PI / 2), r = 0.086 * big * cos(u * PI / 2) ** 0.75; return root.clone().addScaledVector(way, h * 0.25 * big).add(V(0, 0, -0.05 * u * u)).addScaledVector(side, cos(a) * r).addScaledVector(third, sin(a) * r) })))
  }
  return mergeGeometries([...all, ...marks()])
}
// Where an arm lies on the head, from 0 to 1 along it: how far along the whale and which way round.
const lies = (k, v) => { const [z0, a0, round1, z1] = HOLDS[k]; return [lerp(z0, z1, v) + sin(v * 7 + +k) * 0.2, a0 + round1 * v] }
// The rings that its suckers leave there, in two rows.
function marks() {
  const rings = []
  for (const k in HOLDS) for (let v = 0.03, last = V(); v < 0.9; v += 0.02) {
    const [z, a] = lies(k, v), at = skin(z, a, 0.015), on = skin(...lies(k, v + 0.01), 0.015).sub(at).normalize(), r = 0.07 + 0.1 * (1 - v)
    // One beside the other, also where the skin turns.
    if (last.distanceTo(at) < 2.3 * r) continue
    last = at
    const out = skin(z, a + 0.05).sub(skin(z, a)).cross(skin(z + 0.05, a).sub(skin(z, a))), over = V().crossVectors(out, on).normalize()
    // None below, where the lips are.
    if (cos(a) > -0.3) for (const s of [-1, 1]) rings.push(part(7, grid(1, 12, (u, w) => at.clone().addScaledVector(over, r * (s * 1.25 + cos(w * PI * 2) * (0.66 + 0.34 * u))).addScaledVector(on, r * sin(w * PI * 2) * (0.66 + 0.34 * u)))))
  }
  return rings
}
// uJaw: how far it is open. uArch: how far the tail is lifted and swung to a side. uStroke: the beat of the tail and how strong it is.
// uFlow: how far the water has run along it, and how fast. uMarks: how brightly the rings on its head glow.
const LIFT = '0.017 * uStroke.y', whaleLook = (u) => gouache({
  side: DoubleSide, defines: WATER, uniforms: u, fixed: { ...HIDE, uAt: { value: EYE } }, vertexHead: `${PART.vertexHead} uniform float uJaw, uMarks; uniform vec2 uArch, uStroke;`,
  move: /* glsl */ `${PART.move}
    // The jaw, its teeth and the tongue turn, and the skin that hangs on them comes along as far as it can.
    float open = aPart == 2.0 || aPart == 4.0 ? 1.0 : aPart == 3.0 ? aGrow : aPart == 8.0 ? aGrow * aGrow : 0.0;
    if (open > 0.0) {
      vec2 q = aPart == 8.0 ? vec2(-0.31, 1.46) : p.yz - vec2(${HINGE.y.toFixed(2)}, ${HINGE.z.toFixed(2)}), r = vec2(cos(uJaw), sin(uJaw));
      p.yz += open * (vec2(q.x * r.x - q.y * r.y, q.x * r.y + q.y * r.x) - q); n.yz = mix(n.yz, vec2(n.y * r.x - n.z * r.y, n.y * r.y + n.z * r.x), open);
    }
    // Nobody has marked it yet.
    if (aPart == 7.0 && uMarks < 0.01) p = vec3(0.0);
    float s = max(0.0, 1.8 - p.z), way = uStroke.x - s * 0.32;
    p.xy += vec2(uArch.y, uArch.x + ${LIFT} * sin(way)) * s * s;
    n.z += 2.0 * s * (uArch.y * n.x + (uArch.x + ${LIFT} * sin(way)) * n.y) - 0.32 * s * s * ${LIFT} * cos(way) * n.y;`,
  head: `${PART_IN} uniform vec2 uFlow; uniform float uMarks, uJaw; ${SOFT}${EDGE}`,
  paint: /* glsl */ `
    float broad = noise(vObj * 0.7 + 3.0) - 0.5, fine = noise(vObj * 3.3) - 0.5, shine = 0.5, grazed = 1.0 - abs(dot(N, normalize(cameraPosition - vWorld)));
    // Folded like a dried plum behind the head, smooth on the brow. Read twice, a step apart, the folds stand out.
    float old = smoothstep(4.8, 2.6, vObj.z) * (vPart == 1.0 ? 0.4 : 1.0); vec3 crease = vec3(vObj.x * 2.8, vObj.y * 9.0, vObj.z * 2.0) + broad * 2.0;
    float fold = noise(crease), raised = fold - noise(crease + vec3(0.0, 0.45, 0.0));
    light = mix(light - 0.24, lamps(N, vWorld), 0.85 * uMurk) + raised * 0.55 * old + fine * 0.07 + broad * 0.1;
    col = mix(threeTones(uTone, light), soft3(uTone, light), 0.7);
    col = mix(col, uTone[0], smoothstep(0.36, 0.2, fold) * old * 0.3);
    if (vPart == 0.0 || vPart == 8.0) {
      // Dipped in silver below, with white lips.
      float brush = broad * 1.2 + fine * 0.4, under = smoothstep(-0.25, -0.62, vObj.y + broad * 0.3) * smoothstep(2.3, 3.0, vObj.z), roof = vPart == 0.0 ? vGrow : 0.0;
      col = mix(col, soft3(uPale, light + 0.26), max(under * 0.9, 0.85 * smoothstep(-0.15, -0.75, vObj.y + brush) * smoothstep(-6.8, -4.0, vObj.z)));
      if (roof > 0.0) {
        // The roof of its mouth, with a hollow for every tooth, and dark toward the throat.
        float s = (vObj.z - ${HINGE.z.toFixed(2)}) / ${JAW.toFixed(1)}, i = clamp(floor((s - ${toothAt(0).toFixed(3)}) / ${(toothAt(1) - toothAt(0)).toFixed(4)} + 0.5), 0.0, ${(TEETH - 1).toFixed(1)});
        vec2 pit = vec2(abs(vObj.x) - 0.8 * (0.44 + 0.7 * pow(max(0.0, 1.0 - s), 2.6)), (s - ${toothAt(0).toFixed(3)} - i * ${(toothAt(1) - toothAt(0)).toFixed(4)}) * ${JAW.toFixed(1)});
        vec3 meat = soft3(uFlesh, light + 0.2) * (1.0 - 0.5 * smoothstep(0.11, 0.05, length(pit))) * mix(0.3, 1.0, smoothstep(2.7, 4.6, vObj.z)) * mix(0.45, 1.0, smoothstep(0.0, 0.5, uJaw));
        col = mix(col, meat, smoothstep(0.1, 0.6, roof));
      }
      // Long scratches from other whales, and its one nostril, on the left of the brow.
      float scratch = abs(noise(vec3(vObj.y * 1.3 + vObj.x * 0.6, vObj.z * 0.35, 3.0)) - 0.5);
      col = mix(col, soft3(uPale, light), smoothstep(0.012, 0.003, scratch) * step(0.5, noise(vObj * 0.6 + 4.0)) * 0.65);
      col = mix(col, uTone[0] * 0.5, smoothstep(0.06, 0.02, abs(length((vObj.xz - vec2(0.4, 6.75)) * vec2(1.7, 1.0)) - 0.24)) * step(1.0, vObj.y) * step(vObj.x, 0.46));
      shine = 1.15;
    } else if (vPart == 1.0) shine = 0.7;
    else if (vPart == 2.0) {
      col = mix(col, soft3(uPale, light + 0.26), 0.9 * smoothstep(2.3, 3.0, vObj.z + broad));
      col = mix(col, soft3(uFlesh, light + 0.2) * mix(0.45, 1.0, smoothstep(2.6, 4.0, vObj.z)), smoothstep(0.74, 0.84, vGrow + fine * 0.05));
    } else if (vPart == 3.0) col = mix(soft3(uFlesh, light + 0.1), soft3(uPale, light), 0.25) * mix(0.5, 1.0, smoothstep(2.5, 3.8, vObj.z));
    else if (vPart == 5.0) col *= 0.8;
    // Where the water runs along it, what lives in there lights up.
    float flow = noise(vec3(vObj.xy * 9.0, vObj.z * 0.9 + uFlow.x));
    glow = rim(N, vWorld) * shine + smoothstep(SURFACE, SURFACE + 1.5, vWorld.y) * NIGHT * pow(grazed, 4.0) * vec3(0.34, 0.44, 0.58) + vec3(0.05, 0.85, 0.78) * smoothstep(0.66, 0.84, flow) * uFlow.y * (0.04 + grazed * grazed) * uMurk * 0.6;
    // The inside of its mouth is warm, wherever there is light.
    glow += vec3(0.25, 0.07, 0.085) * uMurk * (0.35 + 0.65 * light) * smoothstep(2.6, 4.4, vObj.z) * (vPart == 0.0 ? smoothstep(0.1, 0.6, vGrow) * smoothstep(0.0, 0.4, uJaw) : vPart == 2.0 ? smoothstep(0.74, 0.84, vGrow) : vPart == 3.0 ? 1.0 : 0.0);
    if (vPart == 4.0) { col = mix(soft3(uFlesh, light + 0.25), soft3(uIvory, light + 0.2 + vGrow * 0.3), smoothstep(0.06, 0.24, vGrow)); glow = vec3(0.30, 0.28, 0.22) * smoothstep(0.0, 0.5, vGrow) * (0.4 + 0.6 * light) * uMurk; }
    if (vPart == 6.0) {
      vec3 e = normalize(vec3(-abs(vObj.x), vObj.yz) - uAt); float r = acos(clamp(dot(e, normalize(vec3(-0.93, 0.12, 0.34))), -1.0, 1.0));
      col = mix(vec3(0.01), vec3(0.55, 0.30, 0.12), smoothstep(0.36, 0.44, r)); col = mix(col, vec3(0.75, 0.78, 0.8), smoothstep(0.8, 0.9, r));
      glow = vec3(0.9, 1.0, 1.0) * smoothstep(0.93, 0.97, dot(e, normalize(vec3(-0.85, 0.5, 0.2)))) + vec3(0.34, 0.16, 0.05) * smoothstep(0.36, 0.44, r) * smoothstep(0.8, 0.7, r);
    }
    if (vPart == 7.0) { col = soft3(uPale, light + 0.15); glow = vec3(0.10, 0.95, 0.90) * uMarks * uMurk * (0.65 + 0.35 * sin(uTime * 2.0 + vObj.z * 3.0)); }
  `,
})

// ——— The giant squid. Its mantle points up along y, its eyes look along z and against it, its arms hang down.
// The mantle from inside its collar, over the lip, to the tip, and the head from there to the arms: how wide and how high.
const MANTLE = track([[0, 0.42, 1.1], [0.07, 0.66, 0.5], [0.11, 0.78, 0.26], [0.15, 0.89, 0.36], [0.32, 1.06, 1.5], [0.55, 0.98, 3.1], [0.76, 0.66, 4.6], [0.92, 0.26, 5.7], [1, 0.02, 6.15]])
const BROW = track([[0, 0.5, 0.95], [0.25, 0.58, 0.45], [0.5, 0.62, 0.1], [0.78, 0.54, -0.3], [1, 0.6, -0.66]])
const round = (y, a, r, lift = 0) => { const u = clamp((y - 0.35) / 5.6, 0, 1.04); return V(0.55 * u * u + sin(a) * r, y + lift, -0.2 * sin(u * 3) + cos(a) * r) }
const girthAt = (y) => { let u = 0.16; while (u < 1 && MANTLE(u)[1] < y) u += 0.01; return MANTLE(u)[0] }
// Parts: 0 mantle, head and siphon, 1 fins, 2 eyes.
const squidShape = () => mergeGeometries([
  part(0, grid(72, 40, (u, v) => { const [r, y] = MANTLE(u), a = v * PI * 2; return round(y, a, Math.max(0.01, r), 0.1 * cos(a * 2) * Math.exp(-(((u - 0.11) / 0.04) ** 2))) })),
  part(0, grid(20, 40, (u, v) => { const [r, y] = BROW(u), a = v * PI * 2; return round(y, a, r + 0.13 * Math.exp(-(((y - 0.12) / 0.34) ** 2)) * cos(a) ** 6) })),
  part(0, grid(8, 14, (u, v) => { const a = v * PI * 2, r = 0.25 - 0.09 * u + 0.05 * u ** 6; return V(-0.42 - 0.42 * u + sin(a) * r * 0.9, 0.42 - 0.82 * u - sin(a) * r * 0.45, cos(a) * r) })),
  ...[-1, 1].map((s) => part(1, grid(40, 12, (u, v) => { const y = 2.6 + u * 3.5; return round(y, 0, 0).add(V(s * (girthAt(y) * 0.6 + v * 2.3 * Math.max(0, sin(PI * u ** 0.7)) ** 0.8), v * v * 0.55, 0)) }, false, (u, v) => v))),
  ...[-1, 1].map((s) => part(2, ball(0.44, -0.06, 0.12, s * 0.42, 1, 1, 1, 32))),
])
// Its skin wants to know: ALONG, how far a point is from the eyes; THIN, how much light comes through; lamp, where its own lights are, and
// cell, which of them.
const SQUID = 'uniform float uMood, uBlood;', squidSkin = /* glsl */ `
  vec3 toLens = normalize(cameraPosition - vWorld); float grazed = 1.0 - abs(dot(N, toLens)), broad = noise(vObj * 1.1 + 5.0) - 0.5, fine = noise(vObj * 5.0) - 0.5;
  // Its colour is alive: it drains out of the squid and comes back from the eyes outward, and the lamps go with it.
  float red = 1.0 - smoothstep(uBlood - 1.4, uBlood, ALONG + fine);
  light = mix(light, lamps(N, vWorld), 0.8 * uMurk) + broad * 0.3 + fine * 0.16;
  vec3 hide = mix(threeTones(uTone, light), soft3(uTone, light), 0.6);
  // It blushes in waves, spot by spot, and when it fights, in bands that race over it.
  vec3 g = vObj * 5.5, id = floor(g); float spot = length(fract(g) - 0.5 - (vec3(hash(id), hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.4);
  float wave = smoothstep(0.35, 0.75, noise(vec3(vObj.xz * 0.8, vObj.y * 0.8 - uTime * 0.35) + 3.0)), band = smoothstep(0.5, 0.95, sin(ALONG * 1.9 - uTime * 10.0)) * uMood;
  hide = mix(hide, soft3(uPale, light + 0.04), max(wave * 0.3, band * 0.45));
  hide = mix(hide, uTone[0], smoothstep(0.34, 0.2, spot) * step(0.35, hash(id + 5.0)) * 0.55);
  col = mix(soft3(uGhost, light + 0.06 - 0.22 * wave) * (1.0 - 0.3 * smoothstep(0.34, 0.2, spot)), hide, red);
  // Mother-of-pearl where one looks along it.
  vec3 pearl = 0.5 + 0.5 * cos(6.283 * (grazed * 1.2 + broad * 0.7 + vec3(0.0, 0.33, 0.62)));
  col += pearl * vec3(0.17, 0.11, 0.20) * smoothstep(0.15, 0.85, grazed);
  // The light behind them shines through it, as through a lantern. In the air that is the moon, or a little of the sun.
  float air = smoothstep(SURFACE, SURFACE + 1.5, vWorld.y) * (0.2 + 0.8 * NIGHT), through = pow(max(0.0, -dot(toLens, normalize(uLure.xyz - vWorld))), 3.0) * uMurk * min(1.5, uLure.w) + air * 0.55 * pow(max(0.0, -dot(toLens, SUN_AT)), 3.0), run = mix(sin(ALONG * 1.5 - uTime * 2.0), sin(ALONG * 1.5 - uTime * 7.0), uMood) * 0.5 + 0.5;
  glow = rim(N, vWorld) * vec3(1.0, 0.72, 0.8) * 0.5 + air * pow(grazed, 4.0) * vec3(0.42, 0.36, 0.46) + mix(vec3(0.35, 0.6, 0.8), vec3(1.0, 0.17, 0.09), red) * through * (0.08 + 0.5 * THIN + 0.3 * grazed * grazed)
    + mix(vec3(0.08, 0.85, 1.0), vec3(0.45, 0.62, 1.0), hash(cell)) * lamp * red * uMurk * (0.3 + 1.9 * pow(run, 5.0))
    // Out of colour, all of it is mother-of-pearl, and shines a little.
    + (pearl + 0.35) * vec3(0.17, 0.18, 0.19) * (1.0 - red) * uMurk * (0.2 + 0.8 * smoothstep(0.05, 0.9, grazed));
`
const squidLook = (u) => gouache({
  side: DoubleSide, defines: WATER, uniforms: u, fixed: RED, vertexHead: `${PART.vertexHead} uniform float uPulse;`,
  // It breathes water in and out, and its fins ripple.
  move: `${PART.move}
    if (aPart < 1.5) { float up = smoothstep(0.4, 2.0, p.y); p.xz *= 1.0 + up * (0.05 - 0.24 * uPulse); p.y += up * 0.5 * uPulse; }
    if (aPart == 1.0) p.z += aGrow * (0.14 + 0.44 * aGrow) * sin(p.y * 2.1 - uTime * 5.0 + sign(p.x));`,
  head: `${PART_IN} uniform float uPupil, uLid; uniform vec3 uGaze; ${SQUID}${SOFT}${EDGE}
    #define ALONG abs(vObj.y)
    #define THIN (vPart == 1.0 ? 1.0 : 0.12)`,
  paint: /* glsl */ `
    float high = clamp((vObj.y - 0.35) / 5.6, 0.0, 1.0), turn = atan(vObj.x - 0.55 * high * high, vObj.z + 0.2 * sin(3.0 * high)) * 1.9099, rows = vObj.y * 2.6 + 0.5 * mod(floor(turn), 2.0); vec3 cell = vec3(floor(turn), floor(rows), 3.0);
    // Its lamps lie over it like stars, large and small.
    vec3 lot = vec3(hash(cell), hash(cell + 7.0), hash(cell + 13.0)); float star = 0.05 + 0.12 * lot.z * lot.z;
    float lamp = vPart == 0.0 ? smoothstep(star, star * 0.3, length((vec2(fract(turn), fract(rows)) - 0.2 - 0.6 * lot.xy) * vec2(1.3, 1.0))) * step(0.3, fract(lot.z * 7.0)) * smoothstep(0.4, 0.6, vObj.y) : 0.0;
    ${squidSkin}
    // Dark inside the collar.
    if (vPart == 0.0) col *= mix(0.2, 1.0, smoothstep(0.06, 0.12, vGrow));
    if (vPart == 1.0) {
      col = mix(col, soft3(uPale, light + 0.1), (0.2 + 0.45 * smoothstep(0.3, 0.46, abs(fract(vObj.y * 2.4 + vGrow * 0.5) - 0.5))) * red);
      glow += mix(vec3(0.4, 0.7, 0.9), vec3(1.0, 0.42, 0.28), red) * smoothstep(0.82, 0.97, vGrow) * 0.35 * uMurk;
    }
    if (vPart == 2.0) {
      // The largest eye there is.
      vec3 e = normalize(vec3(vObj.xy, abs(vObj.z)) - vec3(-0.06, 0.12, 0.42)); float r = acos(clamp(dot(e, uGaze), -1.0, 1.0));
      float rays = noise(normalize(e - uGaze * dot(e, uGaze) + 1e-4) * 6.0 + 2.0) - 0.5, open = smoothstep(uPupil - 0.02, uPupil + 0.03, r);
      vec3 iris = mix(vec3(1.0, 0.84, 0.42), vec3(0.80, 0.20, 0.03), smoothstep(uPupil, 0.86, r) + rays * 0.8);
      col = mix(vec3(0.004, 0.008, 0.03), iris, open); col = mix(col, vec3(0.10, 0.02, 0.05), smoothstep(0.80, 0.90, r)); col = mix(col, vec3(0.92, 0.70, 0.64), smoothstep(0.98, 1.04, r));
      col *= 1.0 - 0.45 * smoothstep(0.15, 0.8, e.y);
      // Its lids, which close from above and below.
      col = mix(col, vec3(0.05, 0.02, 0.03), smoothstep(0.7, 1.0, uLid));
      float lid = max(smoothstep(-0.04, 0.02, abs(e.y) - mix(0.98, 0.04, uLid) * sqrt(max(0.0, 1.0 - e.x * e.x))), smoothstep(1.16, 1.22, acos(clamp(e.z, -1.0, 1.0))));
      col = mix(col, mix(soft3(uGhost, light), soft3(uTone, light + 0.1), red), lid);
      glow = (iris * vec3(1.0, 0.55, 0.3) * open * smoothstep(0.84, 0.74, r) * 0.5 * red + vec3(1.0) * smoothstep(0.955, 0.975, dot(e, normalize(vec3(0.42, 0.42, 1.0)))) + vec3(0.5, 0.7, 0.8) * smoothstep(0.984, 0.992, dot(e, normalize(vec3(-0.34, -0.3, 1.0))))) * (1.0 - lid);
    }
  `,
})

// Ten arms, the last two long ones with a club at the end. Each hangs from KNOTS points in a small picture that the shaders read: a row of
// places, and below it a row that says where the suckers look.
const ARMS = 10, KNOTS = 24
const thick = (k, u) => (k < 8 ? (0.24 + (k % 3) * 0.015) * (1 - u) ** 0.72 + 0.02 : 0.085 + 0.21 * Math.max(0, sin(PI * clamp((u - 0.84) / 0.16, 0, 1))) ** 0.75), flat = (k, u) => (k < 8 ? 1 : lerp(1, 0.42, smoothstep(u, 0.84, 0.88)))
const BEND = /* glsl */ `
  uniform highp sampler2D uArms;
  vec3 knot(int i, int row) { return texelFetch(uArms, ivec2(clamp(i, 0, ${KNOTS - 1}), row), 0).xyz; }
  vec3 onArm, along, inward, beside1;
  void bend(float arm, float u) {
    float s = clamp(u, 0.0, 1.0) * ${KNOTS - 1}.0; int i = min(int(s), ${KNOTS - 2}), row = int(arm + 0.5) * 2; float f = s - float(i);
    vec3 a = knot(i - 1, row), b = knot(i, row), c = knot(i + 1, row), d = knot(i + 2, row), k2 = 2.0 * a - 5.0 * b + 4.0 * c - d, k3 = 3.0 * b - a - 3.0 * c + d;
    onArm = 0.5 * (2.0 * b + (c - a) * f + k2 * f * f + k3 * f * f * f);
    along = normalize((c - a) + 2.0 * k2 * f + 3.0 * k3 * f * f + vec3(1e-5));
    inward = mix(knot(i, row + 1), knot(i + 1, row + 1), f); inward = normalize(inward - along * dot(inward, along) + vec3(1e-5)); beside1 = cross(along, inward);
  }
`
// Between the first eight a skin is stretched, which opens with them like an umbrella: aMix is how far from one arm to the next, below 0 on the arms.
function armShape(k) {
  const U = 84, N = 12, g = grid(U, N, (u, v) => { const a = v * PI * 2, r = thick(k, u); return V(sin(a) * r, u * 6.4 + k * 20, cos(a) * r * flat(k, u)) })
  return known(g, k, () => -1)
}
const webShape = (k) => known(grid(9, 8, (u, v) => V((v - 0.5) * u, u * 1.9 + k * 20, 0), false, (u, v) => u * (0.33 - 0.13 * sin(PI * v))), k, (i) => (i % 9) / 8)
function known(g, k, mix) {
  const n = g.attributes.position.count
  g.setAttribute('aArm', new Float32BufferAttribute(new Float32Array(n).fill(k), 1))
  return g.setAttribute('aMix', new Float32BufferAttribute(Float32Array.from({ length: n }, (_, i) => mix(i)), 1))
}
const armLook = (u) => gouache({
  side: DoubleSide, defines: WATER, uniforms: u, fixed: RED, vertexHead: `attribute float aArm, aMix; varying float vWeb; ${BEND}`,
  move: /* glsl */ `bend(aArm, aGrow); p = onArm + inward * position.z + beside1 * position.x; n = inward * normal.z + beside1 * normal.x + along * normal.y; vWeb = aMix;
    if (aMix >= 0.0) {
      vec3 first = onArm, in1 = inward; bend(mod(aArm + 1.0, 8.0), aGrow); n = normalize(in1 + inward + vec3(1e-4));
      p = mix(first, onArm, aMix) + n * sin(aMix * 3.1416) * (0.5 * aGrow + 0.05 * sin(uTime * 7.0 + aGrow * 24.0 + aArm));
    }`,
  head: `varying float vWeb; ${SQUID}${SOFT}${EDGE}
    #define ALONG (vGrow * 6.4 + 0.4)
    #define THIN (vWeb < 0.0 ? 0.35 * vGrow : 1.0)`,
  paint: /* glsl */ `
    float r0 = max(length(vObj.xz), 1e-3), rows = vGrow * 20.0; vec3 cell = vec3(floor(rows), floor(vObj.y / 20.0), sign(vObj.x));
    float lamp = vWeb < 0.0 && vObj.z < 0.0 ? smoothstep(1.0, 0.2, length(vec2((abs(vObj.x / r0) - 0.6) * 5.0, (fract(rows) - 0.5) * 8.0))) * smoothstep(1.0, 0.9, vGrow) : 0.0;
    ${squidSkin}
    if (vWeb >= 0.0) col *= 0.7;`,
})
// Suckers in two rows, with a ring of teeth and light inside.
function cupShape() {
  const list = []
  for (let k = 0; k < ARMS; k++) {
    let u = k < 8 ? 0.06 : 0.85
    while (u < 0.985) {
      const r = thick(k, u), cup = r * (k < 8 ? 0.4 : 0.34)
      for (const s of [-1, 1]) list.push([k, u, s * r, cup])
      u += Math.max(0.006, cup * 2.25 / (k < 8 ? 6.8 : 9.5))
    }
  }
  // The largest first: with less power only the ends go without.
  list.sort((a, b) => b[3] - a[3])
  const g = new InstancedBufferGeometry().copy(grid(6, 9, (u, v) => { const a = v * PI * 2, [r, y] = [[0, 0.02], [0.5, 0.06], [0.72, 0.4], [0.88, 0.5], [1, 0.42], [1.02, 0.1], [0.75, -0.3]][Math.round(u * 6)]; return V(cos(a) * r, y, sin(a) * r) }))
  g.instanceCount = list.length
  return g.setAttribute('aCup', new InstancedBufferAttribute(new Float32Array(list.flat()), 4))
}
const cupLook = (u) => gouache({
  side: DoubleSide, defines: WATER, uniforms: u, fixed: { uTone: own('#7A3A44', '#F1C3A6', '#FFF6E2') }, vertexHead: `attribute vec4 aCup; uniform float uBlood; varying float vOwn, vRed; ${BEND}`,
  move: /* glsl */ `bend(aCup.x, aCup.y); vOwn = fract(aCup.y * 57.31 + aCup.x * 0.37 + step(0.0, aCup.z) * 0.41); vRed = 1.0 - smoothstep(uBlood - 1.4, uBlood, aCup.y * 6.4 + 0.4);
    float R = abs(aCup.z), s = sign(aCup.z), flat1 = aCup.x > 7.5 ? 0.42 : 1.0;
    vec3 up = normalize(inward + beside1 * s * 0.35), other = cross(along, up);
    p = onArm + (inward * 0.825 * flat1 + beside1 * s * 0.565) * R * 0.98 + (other * position.x + up * position.y * 0.9 + along * position.z) * aCup.w; n = other * normal.x + up * normal.y + along * normal.z;`,
  head: `varying float vOwn, vRed; ${SOFT}${EDGE}`, paint: /* glsl */ `
    float r = length(vObj.xz); light += 0.12;
    col = mix(vec3(0.20, 0.03, 0.08), soft3(uTone, light), smoothstep(0.55, 0.72, r));
    glow = vec3(0.14, 0.95, 1.0) * uMurk * smoothstep(0.25, 0.5, r) * smoothstep(0.74, 0.62, r) * (0.35 + 0.65 * step(0.45, vOwn)) * vRed + rim(N, vWorld) * 0.25;`,
})
// Where the arms hold the head: root, where they land on it (z, way round), how far they go around and where they end.
const HOLDS = { 2: [7, -0.35, -2.1, 5], 1: [6.6, 0.5, -2.5, 3.5], 7: [6.4, -2.35, 1.75, 2.9], 3: [7.1, 0.25, 0.9, 1.4], 5: [6.7, 2.2, 1.7, 4.6] }
// The others lash about: the places they pass, toward what their ends roll up, how wide and how far round. All in the frame of the whale.
const LASHES = { 0: [[V(-1.7, 0.5, 9.6), V(-2.5, 1.9, 9.3), V(-2.4, 3.1, 8.5)], V(-0.3, 0, -1), 0.85, 1.45], 4: [[V(-1.6, -1.6, 10.4), V(-2.3, -2.7, 9.7), V(-2.2, -3.6, 8.6)], V(-0.5, 0.3, 1), 0.7, 1.4], 6: [[V(-0.25, -1.15, 8.2), V(), V(), V(), V()], V(-0.4, 0.2, 1), 0.6, 1.2], 9: [[V(-2.3, -1.5, 11.3), V(-4.4, -2.4, 10.4), V(-5.2, -1.5, 8.3), V(-4.8, 0.5, 6.9), V(-4.3, 1.7, 6), V(-4.2, 2.6, 5)], null, 0, 0] }
// What the whale does: where its nose goes, how far it rolls and how wide its jaw opens, [second, x, y, z, roll, jaw]. First around the arena...
const HUNT = track([
  [2.4, -4.6, 13, -50.5, 0, 0.08], [4.5, -3, 9, -29.4, 0.1, 0.1], [6.3, -1.2, 2.8, -10, -0.1, 0.3], [7.4, -0.1, 0, 2.6, 0, 0.9], [RAM, 0, -0.6, 8.3, 0, 0.5],
  // Around the squid, and over the visitor.
  [8.9, 5.9, -2, 16.1, -0.5, 0.12], [9.5, 0.9, 2.5, 19, -0.6, 0.1], [10.1, -4.9, 7, 16.1, -0.5, 0.1], [10.7, -7.2, 8.9, 9, -0.3, 0.15], [11.3, -4.9, 7, 1.9, 0, 0.35],
  // With the squid on the line.
  [11.9, 0.5, 2.5, -1, 0.3, 0.2], [12.5, 5.9, -1.2, 2.2, 0.2, 0.15], [13.1, 8.2, -1.6, 9, 0, 0.3], [GRIP, 6.4, 0.4, 15.5, 0, 0.75],
  // Up like a corkscrew, over, and down to the ground, with the squid before its brow.
  [14.2, 4.6, 5.4, 17, 2, 0.4], [14.7, 3.8, 10, 15.6, 4.4, 0.8], [15.15, 4.4, 12.5, 12, 6.28, 0.3], [15.55, 5.4, 11.2, 9, 6.28, 0.6], [16, 6.2, 5.5, 7.8, 6.28, 0.4], [16.5, 6.6, -3, 7.4, 6.28, 0.6], [GROUND, 6.6, -12, 7.5, 6.28, 0.9],
  // Along the ground, and up again, face to face with the visitor.
  [17.35, 6.6, -12.2, 7, 6.28, 0.5], [18, 7.4, -11.4, 2, 6.28, 0.7], [18.7, 7, -7.6, -3.6, 6.28, 0.3], [19.4, 5.6, -3.2, -5, 6.28, 0.5], [20.05, 3.8, -0.4, -1.8, 6.28, 0.8], [CLICK, 2.6, 0.4, 2, 6.28, 0.6],
  [21.3, 1.2, 1.5, 3.2, 6.28, 0.1], [22.1, -0.5, 7.5, 1.5, 6.28, 0.08], [23, -4, 12.5, -4.5, 6.28, 0.08], [24.4, -8, 15, -18, 6.28, 0.08], [26, -10, 16, -36, 6.28, 0.08],
])
// ...then around the visitor, where 29.2 is the height of the surface...
const RISE = track([
  [29.4, 47, 5, 0.5, 0, 0.1], [31.6, 22.5, 1.6, 1.6, 0, 0.5], [32.4, 12.8, -0.6, 2, 0, 1], [AGAIN, 8.3, -1.4, 2, 0, 0.9], [33.5, -1, 1.6, 0.6, 0.2, 0.5],
  // Once around, higher and higher, and over the sun.
  [34, -7.6, 3.6, -0.8, 0.6, 0.4], [34.5, -12, 5.4, -5.4, 1.2, 0.7], [35, -9.6, 7.4, -11.6, 2.6, 0.3], [35.5, -1.6, 9.8, -13.6, 4.4, 0.7], [36, 6.8, 12.8, -10.6, 5.8, 0.4], [36.5, 11.2, 16.6, -3.8, 6.28, 0.6], [37, 10.4, 21, 3.4, 6.28, 0.4], [37.35, 7.8, 25.4, 7.7, 6.28, 0.6],
  [OUT, 4.3, 29.2, 10.5, 6.28, 0.8], [38.35, 0.6, 39, 8.9, 6.6, 0.6], [39.1, -3.1, 42.2, 7.4, 7.2, 0.8], [39.85, -6.8, 39, 5.9, 8, 0.6], [BACK, -10.5, 29.2, 4.3, 8.6, 0.4], [41.2, -13, 20, 3.4, 8.9, 0.2], [CUT, -14.5, 11, 3, 9.2, 0.1],
])
// ...and at last around the place where they come down: away into the dark, and back, slowly, past the visitor.
const LAST = track([
  [CUT, -9, -5, 2.5, 0, 0.15], [42.8, -12.5, -11, 0.5, 0, 0.1], [43.9, -19, -13.6, -3, 0, 0.1], [45, -25, -11, -2.4, 0, 0.08], [46, -23.5, -7, 1.6, 0, 0.08], [47.2, -17, -3.8, 3.9, -0.1, 0.08], [48.6, -8.6, -1.6, 4.6, -0.2, 0.08], [50, -0.2, -0.6, 5.2, -0.15, 0.08], [51.6, 9.4, 0.4, 4.6, 0, 0.08], [53.2, 19, 2.4, 1.6, 0, 0.08], [OVER, 30, 5.4, -3, 0, 0.08],
])
// The same for the squid: the place of its eyes, where its mantle points, and how far it has tumbled. Around the arena, and around the visitor.
const PREY = track([
  [0, 0.6, 0.4, 8.6, 0.12, 1, 0.1, 0], [3.6, 0.4, 0.6, 8.8, 0.1, 1, 0.15, 0], [5.4, 0.2, -0.2, 9.8, 0.3, 0.6, 0.75, 0], [RAM, -0.2, -0.5, 11.1, 0.5, 0.34, 0.8, 0],
  [8.4, -0.6, 2.6, 13.2, 0.3, 0.4, 0.8, -3.5], [9.2, -0.4, 4.8, 11.4, 0.2, 0.6, 0.5, -9.2], [10, 0.4, 3.4, 9.6, 0.1, 0.9, 0.2, -12.57], [LINE, 0.6, 2.8, 9.2, 0.1, 0.9, 0.2, -12.57], [CLICK, 0.6, 2.8, 9.2, 0.1, 0.9, 0.2, -12.57],
])
const LOOSE = track([
  [CLICK, 6.8, -1.6, -2, 0.2, 0.9, 0.3, 0], [21.3, 6.4, -1.8, 2.2, 0.1, 0.3, 0.9, 4.4], [22.4, 6.2, -1.6, 3.2, 0.1, -0.3, 0.9, 6.28], [AWAKE, 6.2, -4.2, 1.6, 0.1, -0.1, 1, 6.28], [26.5, 6.2, -3.1, 2, 0.1, 0.75, 0.65, 6.28], [31, 6.2, -2.7, 2.2, 0.12, 0.85, 0.5, 6.28], [32.4, 6.4, -2.2, 2.4, -0.6, 0.6, 0.3, 6.28], [AGAIN, 6.2, -1.8, 2.3, -0.7, 0.5, 0.2, 6.28],
  [CUT, 6.2, -1.8, 2.3, -0.7, 0.5, 0.2, 6.28],
])
// Let go, it shoots past the visitor, down into the dark.
const SINKS = track([[CUT, -8, -2.5, 3, 0.4, -0.8, 0.1, 0], [42.5, -5.5, -5.2, 3.5, 0.5, -0.8, 0.1, 0], [43.3, -1.5, -10, 3.8, 0.5, -0.8, 0, 0], [44.3, 4, -17, 3, 0.6, -0.75, -0.2, 0], [46, 12, -28, -1, 0.7, -0.6, -0.3, 0], [OVER, 24, -36, -8, 0.8, -0.3, -0.5, 0]])
// Whoever watches goes up with them, and has a leap of their own.
const TAKEN = track([
  [WHIRL, 0, -5.4, 0], [34.5, 1.4, -3.8, 1.2], [35, 1.2, -0.8, 1.6], [35.5, -0.4, 2.8, 1.4], [36, -0.8, 5.8, 0.2], [36.5, 0.2, 8.8, 0.2], [LEAVE, 0.4, 14.6, 0.3],
  [38.1, 1.6, 27.5, 0.6], [38.45, 1.1, 32, 0.45], [39.05, 0.2, 34.4, 0.1], [39.65, -0.7, 32, -0.3], [40, -1.2, 28, -0.5], [CUT, -1.5, 24.2, -0.6],
])
// On the line, drawn along behind the whale, and then before its brow: all of it as the whale sees it.
const RIDE = track([[LINE, 0, -8, 10], [11.5, -6, -2.5, 5], [12.1, -4.8, 3.5, -1], [12.9, -2.2, 5.2, 0.5], [13.35, -0.8, 5.2, 7.4], [13.8, -0.35, -0.3, 10.5], [OVER, -0.35, -0.5, 10.4]])
// How its free arms stand: how wide they open, how much their ends curl, how far and how fast they wave.
const POSE = track([
  [0, 0.5, 2.6, 0.32, 1], [3.6, 0.5, 2.4, 0.3, 1.2], [5.4, 0.95, 1.6, 0.3, 2.2], [7.6, 0.8, 0.8, 0.3, 3], [8.2, 0.5, 0.4, 0.8, 5], [9.4, 0.8, 1.2, 0.5, 4], [10, 1.7, -0.5, 0.14, 3], [10.9, 1.55, -0.3, 0.14, 3], [11.4, 0.2, 0.2, 0.2, 5], [13.2, 0.5, 0.5, 0.4, 4], [13.9, 0.95, 4, 0.75, 2.6],
  [20.5, 0.95, 4, 0.75, 2.6], [20.9, 1.5, 0.3, 0.3, 3], [22, 1.9, 0.6, 0.2, 0.5], [24.8, 1.5, 1.2, 0.2, 0.5], [26.4, 0.6, 2.8, 0.34, 1], [30.6, 0.55, 2.6, 0.3, 1.2], [31.9, 1.4, 0, 0.2, 3], [33, 0.95, 4, 0.75, 3], [BACK, 0.95, 4, 0.75, 3], [41.2, 0.16, 0.3, 0.24, 6], [OVER, 0.16, 0.4, 0.24, 4],
])
// How bright the light behind them is, how far back the lens stands, and whom it follows: 0 the squid, 1 the whale.
const SCENE = track([
  [0, 0.35, 0.9, 0], [3.1, 0.35, 0.9, 0], [3.8, 0.35, 0.7, 0.8], [6, 0.35, 0.6, 0.75], [7.5, 0.35, 0.7, 0.35], [RAM, 1.15, 0.8, 0.3], [10, 1.15, 0.8, 0.4], [LINE, 1.15, 0.8, 0.45], [12.2, 1.15, 0.8, 0.6], [GRIP, 1.15, 0.8, 0.5], [GROUND, 1.4, 0.5, 0.4], [18.5, 1.4, 0.4, 0.5], [CLICK, 1.1, 0.4, 0.4],
  [21.6, 0.5, 0.1, 0], [AWAKE, 0.5, 0.1, 0], [27, 0.9, 0.1, 0], [29.3, 0.5, 0.1, 0], [30.5, 0.45, 0.2, 0.4], [32.6, 0.45, 0.4, 0.5], [33.3, 1.15, 0.5, 0.9], [34, 1.2, 0.35, 1], [36, 1.5, 0.3, 1], [CUT, 1.5, 0.3, 1], [45, 1.2, 0.1, 1], [48, 1, 0, 1], [OVER, 1, 0, 1],
])
// Its clicks, and how much time slows down when they meet.
const PINGS = [3.3, 4.6, 5.6, 6.35, 6.95, 7.4, 29.7, 30.6, 31.3, 31.85, 32.3, 46.6, 46.95, 47.3, 48, 48.35], SLOW = [[RAM, 0.78], [GROUND, 0.7], [CLICK, 0.75], [AGAIN, 0.8]]
const COLD = 'vec3(0.275, 0.768, 1.0)', AQUA = 'vec3(0.038, 0.887, 0.745)'

export default async function createDuel({ camera, swim, look, rig, sea, sound, say: tell, quality, calm, escape }) {
  const group = new Group(), foam = document.querySelector('.foam'), pause = () => new Promise((r) => setTimeout(r))
  const arms = new DataTexture(new Float32Array(KNOTS * ARMS * 2 * 4), KNOTS, ARMS * 2, RGBAFormat, FloatType)
  arms.minFilter = arms.magFilter = NearestFilter
  // Where something has happened, and how many seconds ago.
  const STIRS = 32, event = () => ({ value: new Vector4(0, -999, 0, 99) })
  const u = {
    uJaw: { value: 0 }, uArch: { value: new Vector2() }, uStroke: { value: new Vector2() }, uFlow: { value: new Vector2() }, uMarks: { value: 0 },
    uPulse: { value: 0 }, uMood: { value: 0 }, uBlood: { value: 9 }, uLid: { value: 0 }, uPupil: { value: 0.42 }, uGaze: { value: V(0, 0, 1) }, uArms: { value: arms },
    uFocus: { value: V() }, uStir: { value: Array.from({ length: STIRS }, () => new Vector4(0, -999, 0, 0)) }, uHit: event(), uForce: { value: 0 }, uPing: event(), uAhead: { value: V(0, 0, 1) }, uPlume: event(),
    uInkAt: event(), uInkWay: { value: V() }, uSand: { value: 0 }, uInk: tones('ink'), uDust: tones('sand'),
    uAxis: { value: new Vector4() }, uArc: { value: Array.from({ length: 16 }, () => V()) }, uFlown: { value: 0 },
  }
  const loose = (mesh) => { mesh.frustumCulled = false; group.add(mesh); return mesh }
  const whale = shapeFirst(loose(new Mesh(whaleShape(), whaleLook(u))))
  await pause()
  const squid = shapeFirst(loose(new Mesh(squidShape(), squidLook(u))))
  shapeFirst(loose(new Mesh(mergeGeometries([...Array.from({ length: ARMS }, (_, k) => armShape(k)), ...Array.from({ length: 8 }, (_, k) => webShape(k))]), armLook(u))))
  await pause()
  const cups = loose(new Mesh(cupShape(), cupLook(u))), CUPS = cups.geometry.instanceCount
  await pause()

  const HEAD = `uniform vec3 uFocus, uAhead, uInkWay; uniform vec4 uAxis, uStir[${STIRS}], uHit, uPing, uPlume, uInkAt; uniform float uForce, uSand; const vec3 COLD = ${COLD}, AQUA = ${AQUA};`
  // Shafts of the light behind them. In the whirl they hang all around, and are wrung. uAxis: where it turns, and how much of it there is.
  const shafts = strokes(26, 6, { seed: 21, uniforms: u, head: HEAD, path: /* glsl */ `
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); float x = aSeed.x * 34.0 - 17.0, lean = (x - 1.5) * 0.35;
    p = uLure.xyz - vec3(0.0, 6.5, 0.0) + right * (x * (0.55 + 0.25 * min(1.0, u * 2.5)) + lean * 2.9 * max(0.0, u - 0.3)) + vec3(0.0, 15.0 - 27.0 * u, 0.0) + cross(right, vec3(0.0, 1.0, 0.0)) * (aSeed.y * 9.0 - 4.0);
    way = right * (lean * 2.9 * step(0.3, u) + x * 0.6) - vec3(0.0, 27.0, 0.0); wide = 0.8 + 2.6 * aSeed.z;
    light = COLD * (0.03 + 0.08 * aSeed.w) * uMurk * uLure.w * (0.75 + 0.25 * sin(uTime * (0.4 + aSeed.w) + aSeed.x * 40.0)) * abs(1.0 - 2.0 * uAxis.w);
    if (uAxis.w > 0.5) {
      float a = aSeed.x * 6.283 + uTime * 0.9 - u * 1.9, far = 9.0 + 13.0 * aSeed.y; vec3 off = vec3(cos(a), 0.0, sin(a)) * far;
      p = vec3(uAxis.x, ${(SURFACE - 0.5).toFixed(1)} - 36.0 * u, uAxis.z) + off; way = vec3(off.z * 1.9, -36.0, -off.x * 1.9); wide = 0.7 + 1.9 * aSeed.z;
    }` })
  // What lives in the water lights up where it is stirred.
  const motes = sparks(2100, { seed: 22, uniforms: u, head: HEAD, path: /* glsl */ `
    int kind = gl_VertexID % 5;
    if (kind < 2) {
      // Some of it clings to whatever has just gone by.
      vec4 near = uStir[gl_VertexID / 5 % ${STIRS}]; vec3 way = normalize(aSeed.xyz - 0.5 + vec3(1e-3)); float k = near.w;
      p = near.xyz + way * (0.15 + 1.5 * aSeed.w * aSeed.w) * (1.6 - 0.8 * k) + vec3(0.0, 0.5, 0.0) * (1.0 - k); r = 0.018 + 0.045 * fract(aSeed.w * 7.0) * k;
      light = (aSeed.x < 0.6 ? AQUA : COLD) * k * (0.5 + 1.1 * fract(aSeed.y * 5.0)) * uMurk;
    } else if (kind != 3 && uAxis.w > 0.01) {
      // Air goes up in it, round and round.
      float rise = fract(aSeed.w * 3.7 + uTime * (0.10 + 0.12 * aSeed.z)), a = aSeed.x * 6.283 + uTime * (2.6 - 1.4 * aSeed.y), far = 3.5 + 11.0 * aSeed.y * aSeed.y;
      p = vec3(uAxis.x + cos(a) * far, mix(uAxis.y - 16.0, ${(SURFACE - 0.4).toFixed(1)}, rise), uAxis.z + sin(a) * far); r = 0.03 + 0.10 * aSeed.z * aSeed.w; hollow = step(0.3, aSeed.x);
      light = vec3(0.5, 0.85, 1.0) * 0.8 * uAxis.w * smoothstep(0.0, 0.15, rise);
    } else if (kind != 3 && uPlume.w < 7.0) {
      // Whatever falls through the surface takes the air down with it.
      float age = uPlume.w - aSeed.w * 0.8, fall = 1.0 - exp(-max(0.0, age) * 1.6); vec2 off = (aSeed.xy - 0.5) * (1.5 + 8.0 * fall * aSeed.z);
      p = uPlume.xyz + vec3(off.x, 0.22 * age * age - fall * (2.0 + 17.0 * aSeed.z * aSeed.z), off.y) + 0.25 * sin(uTime * 2.0 + aSeed.wxy * 40.0); p.y = min(p.y, uPlume.y);
      r = 0.06 + 0.16 * fract(aSeed.w * 7.0); hollow = step(0.35, aSeed.x); light = vec3(0.5, 0.85, 1.0) * step(0.0, age) * smoothstep(7.0, 3.0, age);
    } else if (kind == 3 && uSand < 0.5 && uInkAt.w < 9.0) {
      // The ink of the squid is full of light.
      float age = uInkAt.w - aSeed.w * 0.7, open = 1.0 - exp(-max(0.0, age) * 1.2), turn = aSeed.x * 6.283 + 2.2 * open * aSeed.y;
      p = uInkAt.xyz + uInkWay * aSeed.w + vec3(cos(turn), (aSeed.z - 0.5) * 1.3, sin(turn)) * (0.4 + 6.0 * aSeed.y * open); r = 0.03 + 0.07 * aSeed.z * aSeed.w;
      light = mix(AQUA, vec3(0.62, 0.3, 1.0), aSeed.z) * 1.6 * step(0.0, age) * smoothstep(9.0, 3.0, age) * (0.6 + 0.4 * sin(uTime * 3.0 + aSeed.y * 50.0)) * uMurk;
    } else {
      vec3 box = vec3(36.0, 26.0, 36.0); p = mod(aSeed.xyz * box - uFocus, box) - box * 0.5 + uFocus;
      float stir = 0.0; vec3 push = vec3(0.0);
      for (int i = 0; i < ${STIRS}; i++) { vec3 d = p - uStir[i].xyz; float k = uStir[i].w * exp(-dot(d, d) * 0.35); stir += k; push += d * k; }
      p += push * 0.35 + 0.12 * sin(vec3(1.0, 1.3, 0.8) * uTime + aSeed.wxy * 40.0); stir = min(1.6, stir);
      vec3 off = abs(p - uFocus) / box * 2.0; float whole = smoothstep(1.0, 0.8, max(off.x, max(off.y, off.z)));
      r = 0.014 + 0.034 * aSeed.w * aSeed.w + 0.02 * min(1.0, stir); light = (aSeed.x < 0.5 ? AQUA : COLD) * max(0.0, 0.16 + 0.22 * sin(uTime * (0.6 + aSeed.y) + aSeed.z * 40.0) + 1.7 * stir) * whole * uMurk;
    }` })
  // Threads of it behind the flukes.
  const threads = wakes(2, { seed: 23, long: 24, wide: 0.8, light: `(aSeed.x < 0.5 ? ${AQUA} : ${COLD}) * 0.6 * uMurk` })
  // The blow: a wall of water that runs outward, and a flash.
  const blow = glows(4, { seed: 24, uniforms: u, head: HEAD, path: /* glsl */ `
    float i = float(gl_InstanceID), age = uHit.w - i * 0.07; p = uHit.xyz;
    if (gl_InstanceID < 3) { hollow = 2.0; r = 1.0 + (17.0 - i * 5.0) * min(1.3, 0.4 + 0.7 * uForce) * (1.0 - exp(-age * 2.0)); light = COLD * 0.55 * uForce * exp(-age * 2.6) * step(0.0, age) * smoothstep(1.5, 1.0, age); }
    else { r = 8.0; light = COLD * 0.14 * uForce * exp(-uHit.w * 5.0); }` })
  // Rings that run ahead of the whale with each click.
  const clicks = strokes(7, 40, { seed: 25, uniforms: u, head: HEAD, path: /* glsl */ `
    float age = uPing.w - float(gl_InstanceID) * 0.07, a = u * 6.6, R = 0.5 + age * 6.5; vec3 axis = uAhead, side = normalize(cross(axis, vec3(0.013, 1.0, 0.021))), over = cross(side, axis);
    p = uPing.xyz + uAhead * (0.6 + age * 24.0) + (side * cos(a) + over * sin(a)) * R; way = over * cos(a) - side * sin(a); wide = 0.05 + 0.2 * age; light = COLD * 0.7 * exp(-age * 2.2) * smoothstep(0.0, 0.06, age) * uMurk;` })
  // Clouds: the ink billows out in a few arms, thick in the middle and thin at their ends, which curl; the sand runs outward and along the furrow;
  // and over the water it is mist, where uInkWay says how wide it begins, how high it goes and how large it is.
  const ink = puffs(46, { seed: 26, uniforms: u, head: 'uniform vec4 uInkAt; uniform vec3 uInkWay, uInk[3], uDust[3]; uniform float uSand;', path: /* glsl */ `
    float age = uInkAt.w - aSeed.w * 0.9, open = 1.0 - exp(-max(0.0, age) * 1.1), far = aSeed.y * aSeed.y, arm = floor(aSeed.x * 5.0) * 2.4 + 1.2 * far * open;
    if (uSand > 1.5) {
      float s = uInkAt.w - aSeed.y * 0.9;
      p = uInkAt.xyz + vec3(cos(arm), 0.0, sin(arm)) * (uInkWay.x + (1.0 + 4.0 * aSeed.z) * s) + vec3(0.0, 0.4 + (3.0 + uInkWay.y * aSeed.w) * s - 4.2 * s * s, 0.0);
      r = uInkWay.z * (0.6 + min(max(s, 0.0), 1.6)); p.y = max(p.y, uInkAt.y + 0.8 * r); torn = 0.2 + 0.26 * max(0.0, s); thick = smoothstep(0.0, 0.2, s) * smoothstep(2.4, 0.9, s) * 0.75 * step(aSeed.w, 0.7);
    } else if (uSand > 0.5) {
      float late = max(0.0, aSeed.w - 0.55); age = uInkAt.w - late * 3.0; open = 1.0 - exp(-max(0.0, age) * 1.5); arm = aSeed.x * 6.283;
      p = uInkAt.xyz + uInkWay * late * 2.2 + vec3(cos(arm), 0.0, sin(arm)) * open * (1.0 + 8.0 * aSeed.y) * (late > 0.0 ? 0.35 : 1.0) + vec3(0.0, (0.3 + 5.5 * aSeed.z * aSeed.z * (1.0 - 0.6 * aSeed.y)) * open, 0.0);
      r = 0.8 + 3.0 * open * (0.6 + 0.6 * aSeed.z); torn = 0.16 + 0.10 * age; thick = 0.7 * smoothstep(0.0, 0.15, age) * smoothstep(4.0, 1.2, age) * step(aSeed.x, 0.8);
    } else {
      vec3 way = normalize(mix(aSeed.zxw - 0.5, vec3(sin(arm), 0.7 * cos(arm * 1.7), cos(arm)), 0.75));
      p = uInkAt.xyz + uInkWay * aSeed.w * 0.9 * (1.0 - 0.3 * open) + way * open * (0.6 + 5.6 * far) + vec3(0.0, 0.12 * age, 0.0);
      r = (0.5 + 2.9 * open) * mix(1.05, 0.6, far) * (0.7 + 0.5 * aSeed.z); torn = 0.06 + 0.3 * far + 0.055 * max(0.0, age); thick = smoothstep(0.0, 0.25, age) * smoothstep(3.0, 1.2, age);
    }`,
    paint: `col = uSand > 1.5 ? mix(mix(mix(uWater[1], uWater[2], 0.75), ${FOAM}, 0.35), ${FOAM}, 0.55 * edge(0.24, light) + 0.45 * edge(0.46, light)) : uSand > 0.5 ? soft3(uDust, light * 0.8) * vec3(0.13, 0.27, 0.46) + vec3(0.03, 0.12, 0.19) * uMurk * uLure.w * smoothstep(0.3, 0.9, light) : soft3(uInk, light * 0.6) * 0.42 + vec3(0.05, 0.13, 0.24) * uMurk * uLure.w * smoothstep(0.35, 0.95, light);` })
  // The water they bring up with them runs off along their way, bursts where they come out, and more where they fall. uArc: where the nose of the
  // whale is, four times a second.
  const rain = drops(1700, { seed: 27, uniforms: u, head: 'uniform vec3 uArc[16]; uniform float uFlown;', path: /* glsl */ `
    float since, w = aSeed.x * 6.283;
    if (gl_VertexID < 850) {
      float k = aSeed.x * 13.0; int i = int(k); vec3 a = uArc[i], go = uArc[i + 1] - a; since = k * 0.25 + 1.1 * aSeed.z;
      p = a + go * fract(k) + normalize(aSeed.yzw - 0.5) * 2.0; v = go * 4.0 * mix(0.1, 0.6, aSeed.y) + (aSeed.wzy - 0.5) * vec3(3.0, 1.0, 3.0); r = 0.035 + 0.14 * pow(aSeed.w, 3.0);
    } else {
      bool falls = gl_VertexID > 1100; vec3 at = uArc[falls ? 12 : 0]; vec2 way = vec2(cos(w), sin(w)); since = falls ? 3.0 + 0.4 * aSeed.y : 0.5 * aSeed.y - 0.1;
      p = vec3(at.x + way.x * 2.4, SURFACE + 0.02, at.z + way.y * 2.4); way *= 1.0 + (falls ? 9.0 : 5.0) * aSeed.z;
      v = vec3(way.x, (falls ? 6.0 : 4.0) + (falls ? 12.0 : 8.0) * aSeed.w * (1.25 - aSeed.z), way.y); r = 0.05 + (falls ? 0.24 : 0.16) * aSeed.w * aSeed.w * (1.0 - 0.5 * aSeed.z);
    }
    t = uFlown - since;` })
  const sheet = wall({ long: 2.6, wide: 2.4, up: 9, out: 3 })
  group.add(shafts, motes, threads.mesh, blow, clicks, ink, rain, sheet.mesh)

  // The two of them.
  const W = new Matrix4(), S = new Matrix4(), M = new Matrix4(), ACROSS = V(1, 0, 0), HOOKS = [skin(6.6, -0.5, 0.1), skin(5.7, -1.15, 0.1)]
  const nose = V(), mid = V(), tail = V(), ahead = V(0, 0, 1), back = V(0, 1, 0), wing = V(), was = V(), vel = V(), aim = V(), from = V(), last = V()
  const head = V(), up = V(0, 1, 0), face = V(0, 0, 1), side = V(), pose = V(), p = V(), q = V(), sun = V(), eye = V(), inner = V(), gaze = V()
  const wraps = Object.keys(HOLDS).map((k) => {
    const r = thick(+k, 0.4), n = KNOTS - 5
    return [+k, Array.from({ length: n }, (_, j) => { const v = j / (n - 1); return skin(...lies(k, v), r * (1 - v * 0.75) + 3 * Math.max(0, v - 0.86) ** 1.4) })]
  })
  const lashes = Object.fromEntries(Object.entries(LASHES).map(([k, [points, ...rest]]) => [k, [points, new CatmullRomCurve3([V(), ...points.map((p) => p.clone())]), ...rest]]))
  // The long arm over its back.
  const over = new CatmullRomCurve3([V(-0.2, 0.2, 10), V(-0.9, 2.4, 9.4), V(-1.2, 3.6, 6.6), V(-1.3, 3, 3.6), skin(1.4, -0.55, 0.14), skin(0.4, -0.75, 0.12), skin(-0.6, -0.95, 0.12)]).getPoints(KNOTS - 1)
  const off = Array.from({ length: ARMS * KNOTS }, () => ({ was: V(), at: V(), v: V() }))
  let t = 0, beat = 0, stirAt = 0, stir = 0, fresh = true, left = false, act = 0, speed = 0, yaw = 0, flash = 0, quake = 0, clock = 0
  const balls = Array.from({ length: 4 }, (_, i) => ({ c: V(0, -999, 0), r: [1.7, 1.8, 1.3, 1][i], small: true, moving: true }))
  colliders.push(...balls)
  // The tail bends, on the processor as in the shader.
  const bent = (p) => { const s = Math.max(0, 1.8 - p.z); p.y += (u.uArch.value.x + 0.017 * u.uStroke.value.y * sin(u.uStroke.value.x - s * 0.32)) * s * s; p.x += u.uArch.value.y * s * s; return p }
  const follow = (at, lead, long) => at.sub(lead).setLength(long).add(lead)
  // Around the arena, around the visitor, where heights are counted so that the surface is always where the whale goes through it, and as it is.
  const place = (out, x, y, z, act) => (act === 0 ? out.set(x, y, z).add(ARENA) : out.set(aim.x + x, act === 2 ? aim.y + y : y > 29.2 ? SURFACE + y - 29.2 : aim.y + (y > 0 ? y * (SURFACE - aim.y) / 29.2 : y), aim.z + z))
  // The nose leads and the rest of it follows, like the cars of a train.
  function whaleAt(t, dt) {
    const next = t < 28 ? 0 : t < CUT ? 1 : 2, [x, y, z, roll, jaw] = [HUNT, RISE, LAST][next](t)
    was.copy(nose)
    place(nose, x, y, z, next)
    if (fresh || act !== next) {
      act = next
      p.set(...[[0, 1.5, -7], [7, 1.5, 0], [1, 7.5, 0.5]][act])
      tail.copy(mid.copy(nose).add(p)).add(p)
      back.set(0, 1, 0)
      was.copy(nose)
      speed = 10
    }
    follow(mid, nose, 7.7)
    follow(tail, mid, 7.9)
    vel.subVectors(nose, was).divideScalar(Math.max(dt, 1e-3))
    speed = lerp(speed, vel.length(), 1 - Math.exp(-4 * dt))
    ahead.subVectors(nose, mid).normalize()
    back.addScaledVector(ahead, -back.dot(ahead)).normalize()
    wing.crossVectors(back, ahead)
    // It rights itself, but takes its time.
    const lean = clamp(Math.atan2(wing.y, back.y), -1, 1) * Math.min(1, 1.8 * dt) * (1 - ahead.y * ahead.y)
    back.multiplyScalar(cos(lean)).addScaledVector(wing, sin(lean)).normalize()
    p.copy(back).multiplyScalar(cos(roll)).addScaledVector(wing.crossVectors(back, ahead), sin(roll))
    W.makeBasis(q.crossVectors(p, ahead), p, ahead).setPosition(mid)
    whale.position.copy(mid)
    whale.quaternion.setFromRotationMatrix(W)
    // The tail bends out of the line, but not too far.
    q.copy(tail).applyMatrix4(M.copy(W).invert())
    const { x: arch, y: swing } = u.uArch.value.set(q.y, q.x).divideScalar(94).clampLength(0, 0.045)
    tail.set(swing * 94, arch * 94, -7.9).applyMatrix4(W)
    u.uJaw.value = Math.max(0, jaw - 0.08) * 0.8
    u.uStroke.value.set(beat += (2 + 0.3 * speed) * dt, clamp(speed / 9, 0.35, 1.25))
    u.uFlow.value.set((u.uFlow.value.x + speed * dt * 0.55) % 256, smoothstep(speed, 2, 9))
  }
  function squidAt(t, dt) {
    const [x, y, z, mx, my, mz, spin] = (t < CLICK ? PREY : t < CUT ? LOOSE : SINKS)(t)
    place(head, x, y, z, t < CLICK ? 0 : t < CUT ? 1 : 2)
    pose.set(mx, my, mz).normalize()
    // Once it has caught itself it turns with the whale, arms first: that is where its tumble comes to rest.
    const wary = smoothstep(t, 9, 10.1) * (1 - smoothstep(t, LINE, LINE + 0.3))
    if (wary > 0) p.subVectors(head, nose).normalize()
    pose.applyAxisAngle(ACROSS, wary > 0 ? lerp(spin, Math.atan2(q.crossVectors(pose, p).dot(ACROSS), pose.dot(p)) - PI * 4, wary) : spin)
    if (wary > 0) pose.lerp(p, wary).normalize()
    const again = smoothstep(t, AGAIN - 0.15, AGAIN + 0.2) * (1 - smoothstep(t, BACK, BACK + 0.6)), held = Math.max(smoothstep(t, LINE, LINE + 0.6) * (1 - smoothstep(t, CLICK, CLICK + 0.35)), again)
    if (held > 0) {
      const [a, b, c] = RIDE(t), tight = Math.max(smoothstep(t, 13.35, 13.8), again)
      head.lerp(p.set(a + tight * 0.4 * sin(t * 1.7), b + tight * 0.35 * sin(t * 2.3), c + tight * 0.4 * sin(t * 1.1)).applyMatrix4(W), held)
      // On the line it hangs from it. Before the brow it sits upright, and is shaken. In the air it streams back.
      p.copy(head).sub(q.copy(HOOKS[0]).applyMatrix4(W)).normalize().lerp(q.set(0.2 + 0.25 * sin(t * 1.3), 0.8 + 0.15 * sin(t * 0.9 + 1), 0.5 - 0.95 * smoothstep(t, OUT - 0.8, OUT + 0.2)).normalize().transformDirection(W), tight)
      pose.lerp(p, held).normalize()
    }
    if (fresh) { squid.position.copy(head); up.copy(pose) }
    squid.position.lerp(head, 1 - Math.exp(-16 * dt))
    const whirls = (t > RAM && t < 10) || (t > CLICK && t < 22.4)
    up.lerp(pose, 1 - Math.exp((whirls ? -26 : -6) * dt)).normalize()
    // One eye is always on the visitor.
    p.copy(camera.position).sub(squid.position)
    p.addScaledVector(up, -p.dot(up)).normalize()
    if (fresh) face.copy(p)
    face.lerp(p, 1 - Math.exp(-2.5 * dt)).addScaledVector(up, -face.dot(up)).normalize()
    S.makeBasis(side.crossVectors(up, face), up, face).setPosition(squid.position)
    squid.quaternion.setFromRotationMatrix(S)
    u.uGaze.value.copy(camera.position).applyMatrix4(M.copy(S).invert()).sub(p.set(-0.06, 0.12, 0.42)).normalize()
    if (u.uGaze.value.z < 0.75) u.uGaze.value.setZ(0.75).normalize()
    return held
  }
  // The points every arm hangs from. Whatever holds nothing opens like a flower, waves and curls, and all of it comes late, the ends most.
  function reach(t, dt) {
    const [open, curl, waves, speed] = POSE(t), data = arms.image.data
    clock += speed * dt
    const holds = (k) => Math.max(smoothstep(t, GRIP - 0.15 + k * 0.05, GRIP + 0.4 + k * 0.06) * (1 - smoothstep(t, CLICK, CLICK + 0.3 + k * 0.03)), smoothstep(t, AGAIN - 0.1 + k * 0.03, AGAIN + 0.35 + k * 0.05) * (1 - smoothstep(t, BACK, BACK + 0.4 + k * 0.04)))
    const rope = smoothstep(t, LINE - 0.15, LINE + 0.1) * (1 - smoothstep(t, GRIP - 0.2, GRIP + 0.2))
    const set = (k, j, at, look, hold) => {
      const n = off[k * KNOTS + j], v = j / (KNOTS - 1), i = (k * 2 * KNOTS + j) * 4, loose1 = v * v * (hold ? 0.25 : 0.62), hard = lerp(300, 46, v)
      if (fresh) { n.was.copy(at); n.at.setScalar(0); n.v.setScalar(0) }
      n.at.addScaledVector(p.copy(n.was).sub(at), loose1)
      n.v.addScaledVector(n.at, -hard * dt).multiplyScalar(Math.exp(-1.1 * Math.sqrt(hard) * dt))
      n.at.addScaledVector(n.v, dt).clampLength(0, 2.6)
      n.was.copy(at)
      p.copy(at).add(n.at)
      data[i] = p.x; data[i + 1] = p.y; data[i + 2] = p.z
      const w = i + KNOTS * 4
      data[w] = look.x; data[w + 1] = look.y; data[w + 2] = look.z
    }
    const at = V(), to = V(), look = V(), line = V(), root = V(), along = V()
    for (let k = 0; k < ARMS; k++) {
      const long = k > 7, az = long ? (k === 8 ? 1.3 : -1.1) : (k / 8) * PI * 2, step1 = (long ? 9.6 : 6.4) / (KNOTS - 1), wrap = wraps.find(([n]) => n === k), lash = lashes[k], hold = holds(k)
      const wide = open * (long ? 0.6 : 1), ends = curl * (long ? 0.45 : 1) * (0.8 + 0.4 * sin(clock * 0.31 + k * 2.4))
      at.set(sin(az) * 0.36, -0.32, cos(az) * 0.36)
      if (lash && hold > 0) {
        const [points, curve] = lash
        root.copy(at).applyMatrix4(S)
        curve.points[0].copy(root).applyMatrix4(M.copy(W).invert())
        points.forEach((p, i) => curve.points[i + 1].copy(p).add(q.set(sin(clock * 0.7 + i + k), sin(clock * 0.9 + i * 1.3 + k * 2), sin(clock * 0.5 + i * 0.7)).multiplyScalar(0.12 + 0.1 * i)))
        if (k === 6) {
          // This one is between the teeth.
          const a = u.uJaw.value, y = 0.57, z = 3.42, [, , near, held, past, low] = curve.points
          held.set(0, HINGE.y + y * cos(a) - z * sin(a), HINGE.z + y * sin(a) + z * cos(a))
          near.copy(held).add(q.set(0.02, 0.1, 0.9)); past.copy(held).add(q.set(-0.7, -0.35, -0.35)); low.copy(held).add(q.set(-1.25, -1.2 + 0.3 * sin(clock), -0.1))
        }
      }
      for (let j = 0; j < KNOTS; j++) {
        const v = j / (KNOTS - 1), th = wide * (0.3 + 0.8 * v) + ends * v ** 2.6 + waves * v * sin(clock - v * 5 + k * 1.7), ph = az + 0.5 * v * sin(clock * 0.45 + k * 2.1)
        look.set(-cos(th) * sin(ph), -sin(th), -cos(th) * cos(ph)).transformDirection(S)
        to.copy(at).applyMatrix4(S)
        if (j === 0) root.copy(to)
        if (long && rope > 0) {
          // The two long arms, shot at the head of the whale and stuck there.
          const slack = sin(v * PI)
          line.copy(root).lerp(q.copy(HOOKS[k - 8]).applyMatrix4(W), v).addScaledVector(up, slack * 0.4 * sin(clock * 1.7 + v * 9 + k))
          line.y -= slack * 0.3
          to.lerp(line, rope)
          look.lerp(inner.set(0, 0.3, 6).applyMatrix4(W).sub(line).normalize(), rope)
        }
        if (hold > 0) {
          if (wrap) {
            const [, points] = wrap, from = KNOTS - points.length
            if (j < from) {
              // From the squid to the brow, leaving the one and reaching the other without a corner.
              const s = j / from, h = s * s * (3 - 2 * s)
              q.copy(points[0]).applyMatrix4(W)
              line.copy(root).lerp(q, h).addScaledVector(up, -3.8 * s * (1 - s) ** 2).addScaledVector(q.copy(points[1]).sub(points[0]).normalize().transformDirection(W), -4.4 * s * s * (1 - s))
            } else line.copy(points[j - from]).applyMatrix4(W)
            inner.set(0, 0.35, wrap[1][Math.max(0, j - from)].z).applyMatrix4(W).sub(line).normalize()
          } else if (k === 8) {
            line.copy(bent(q.copy(over[j]))).applyMatrix4(W).lerp(root, (1 - v) ** 6)
            inner.set(0, 0.2, over[j].z).applyMatrix4(W).sub(line).normalize()
          } else {
            const [, curve, toward, wide1, turns] = lash, from = turns ? 13 : KNOTS - 1
            curve.getPoint(Math.min(1, j / from), line)
            if (j > from) {
              // The end rolls up, and opens again.
              const s = (j - from) / (KNOTS - 1 - from), a = s * turns * (0.85 + 0.25 * sin(clock * 0.6 + k)) * PI * 2, r = wide1 * (1 - s) ** 0.8
              curve.getPoint(0.96, along)
              along.subVectors(line, along).normalize()
              q.copy(toward).addScaledVector(along, -toward.dot(along)).normalize()
              line.addScaledVector(q, wide1 - cos(a) * r).addScaledVector(along, sin(a) * r)
            }
            line.applyMatrix4(W)
            inner.copy(face)
          }
          to.lerp(line, hold)
          look.lerp(inner, hold)
        }
        set(k, j, to, look, (long && rope > 0.5) || (hold > 0.5 && !!wrap))
        at.x += sin(th) * sin(ph) * step1; at.y -= cos(th) * step1; at.z += sin(th) * cos(ph) * step1
      }
    }
    arms.needsUpdate = true
  }
  const tip = (k, out) => { const i = (k * 2 * KNOTS + KNOTS - 1) * 4, d = arms.image.data; return out.set(d[i], d[i + 1], d[i + 2]) }
  const fluke = (s, out) => bent(out.set(s * 3.1, 0.3, -8.6)).applyMatrix4(W)
  function hit(force, at, rings = 0) {
    u.uHit.value.set(at.x, at.y, at.z, rings)
    u.uForce.value = flash = force
    sound.thud(force)
    if (force > 0.5) sound.erupt(0.6 * force)
    for (let i = 0; i < 3 * force; i++) sea.burst(p.copy(at).addScaledVector(ahead, i - 1))
    const near = p.copy(swim.pos).sub(at).length()
    if (!calm()) swim.vel.addScaledVector(p.normalize(), 5 * force * Math.exp(-near / 16))
  }
  function spill(at, way, sand) {
    u.uInkAt.value.set(at.x, at.y, at.z, 0)
    u.uInkWay.value.copy(way)
    u.uSand.value = sand
  }
  // The picture goes white for a blink where the lens crosses the surface.
  const blink = () => { if (!document.hidden) foam.animate({ opacity: [0, 1, 0] }, { duration: 700, easing: 'ease-out' }) }
  const above = () => t >= LEAVE && t < CUT, carries = () => t >= WHIRL && t < CUT
  // The whirl takes the visitor up. Near the surface it lets go, and they fly.
  function carry(dt) {
    if (!calm()) yaw += 5 * dt
    last.copy(swim.pos)
    place(p, ...TAKEN(t), 1)
    swim.pos.copy(p.lerp(from, 1 - smoothstep(t, WHIRL, WHIRL + 1.2)))
    if (dt > 0) swim.vel.subVectors(swim.pos, last).divideScalar(dt).clampLength(0, 4)
    const flies = smoothstep(t, 38.1, 39.95)
    Object.assign(swim, t < LEAVE ? { yaw, pitch: 1.1 * smoothstep(t, WHIRL, WHIRL + 0.8) } : { yaw: Math.atan2(-VIEW.z, VIEW.x), pitch: 1.2 - (calm() ? 2.4 : 2.4 + PI * 2) * flies }, { roll: 0, effort: 0.25 })
    swim.phase += dt * 6
    if (t < LEAVE && look.idle > 0.8) {
      const x = gaze.x - camera.position.x, z = gaze.z - camera.position.z, soft = 1 - Math.exp(-2.4 * dt)
      look.yaw += angleDiff(Math.atan2(x, z), look.yaw) * soft
      look.pitch += (clamp(Math.atan2(gaze.y - camera.position.y, Math.hypot(x, z)), -0.9, 0.9) - look.pitch) * soft
    }
  }
  // Under water again, and free.
  function dive() {
    look.yaw = rig.yaw = Math.atan2(nose.x - swim.pos.x, nose.z - swim.pos.z)
    look.pitch = rig.pitch = -0.2
    look.idle = 1
    rig.focus.copy(swim.pos)
    rig.air = rig.roll = 0
    Object.assign(swim, { yaw: look.yaw, pitch: -0.5, roll: 0, yawVel: 0, pitchVel: 0, rollVel: 0, leap: 0 })
    swim.vel.set(0, -5, 0)
    u.uPlume.value.set(aim.x - 9, SURFACE, aim.z + 3, 0.9)
    u.uInkAt.value.w = 99
    sea.burst(swim.pos)
    sound.deep(5)
  }

  return {
    group,
    get gaze() { return t < 53 ? gaze : null },
    // The visitor stands at the edge of the picture, and on a narrow screen the lens draws back.
    get frame() { return t < 52 ? 1 : 0 },
    get grand() { return SCENE(t)[1] + (camera.aspect < 1 ? 0.8 : 0) },
    get quake() { return quake },
    // Nobody else is there, unless the visitor swims away from the fight or is swallowed.
    get alone() { return !left },
    get pace() { return calm() ? 1 : SLOW.reduce((least, [at, much]) => Math.min(least, 1 - much * smoothstep(t, at - 0.06, at + 0.01) * (1 - smoothstep(t, at + 0.1, at + 0.32))), 1 - 0.58 * smoothstep(t, OUT + 0.4, OUT + 0.9) * (1 - smoothstep(t, BACK - 0.7, BACK - 0.2))) },
    holds: carries,
    spot: () => ({ at: V(-3.6, -20.6, 192), yaw: 1.7, pitch: 0.16 }),
    begin() {
      t = beat = stirAt = flash = 0
      fresh = true
      left = false
      for (const v of u.uStir.value) v.set(0, -999, 0, 0)
      for (const { value } of [u.uHit, u.uPing, u.uPlume, u.uInkAt]) value.w = 99
      threads.clear()
      sound.deep(5)
      tell(say('Silêncio. Tem alguém ali no escuro.', 'Quiet. Someone is there in the dark.'))
    },
    end() { for (const b of balls) b.c.y = -999; quake = 0; sea.trail.visible = true },
    update(dt) {
      dt = Math.min(dt, 1 / 24)
      const before = t, now = (second) => before < second && t >= second, [lamp, , watch] = SCENE(t += dt)
      // From the loudest click on, everything turns around the visitor. That place stands still from the second round on, until they come down.
      if (t < 28 || t >= CUT) {
        if (t < 28) aim.copy(swim.pos).sub(ARENA).clampLength(0, 26).add(ARENA).setY(clamp(swim.pos.y + 5.4, floor(swim.pos.x, swim.pos.z) + 7, SURFACE - 5))
        else aim.lerp(p.copy(swim.pos).setY(clamp(swim.pos.y, floor(swim.pos.x, swim.pos.z) + 9, SURFACE - 5)), now(CUT) ? 1 : 1 - Math.exp(-0.8 * dt))
      }
      if (now(WHIRL)) { from.copy(swim.pos); yaw = swim.yaw }
      if (carries()) carry(dt)
      if (now(CUT)) fresh = true
      whaleAt(t, dt)
      const held = squidAt(t, dt)
      reach(t, dt)
      fresh = false
      whale.visible = t > 2.4 && (t < 26 || t > 29.4)

      for (const v of [u.uHit, u.uPing, u.uPlume, u.uInkAt]) v.value.w += dt
      flash *= Math.exp(-3.4 * dt)
      if (PINGS.some(now)) { u.uPing.value.set(nose.x, nose.y, nose.z, 0); u.uAhead.value.copy(ahead); sound.click() }
      if (now(3.3)) tell(say('Estalos! Um cachalote está caçando.', 'Clicks! A sperm whale is hunting.'))
      if (now(RAM)) hit(1, nose)
      if (now(LINE)) { sound.bite(); tell(say('Ela laçou a cabeça dele!', 'It has a line on its head!')) }
      if (now(GRIP)) hit(0.35, nose)
      if (now(GROUND)) { hit(0.9, squid.position, 99); spill(q.copy(squid.position).setY(floor(squid.position.x, squid.position.z) + 0.4), p.set(0.5, 0, -12), 1) }
      if (now(CLICK)) { u.uPing.value.set(nose.x, nose.y, nose.z, 0); u.uAhead.value.copy(ahead); sound.click(); hit(1.3, nose) }
      if (now(CLICK + 0.7)) tell(say('O estalo mais alto do mar. Ela apagou.', 'The loudest click in the sea. The squid went out.'))
      if (now(AWAKE + 0.5)) tell(say('Não se mexa. Ela está olhando para você.', 'Do not move. It is looking at you.'))
      if (now(AGAIN - 0.45)) { spill(q.copy(squid.position).addScaledVector(ACROSS, 1.5), p.set(3, 1, 0), 0); sound.gulp() }
      if (now(AGAIN)) hit(1, nose)
      if (now(WHIRL + 0.3)) { sound.deep(4); tell(say('O redemoinho está puxando você!', 'The whirl is pulling you up!')) }
      if (now(LEAVE - 0.35) || now(CUT - 0.35)) blink()
      if (now(LEAVE)) u.uArc.value.forEach((v, i) => place(v, ...RISE(OUT + i / 4).slice(0, 3), 1))
      if (now(OUT - 0.1)) { sea.splash(p.copy(nose).setY(SURFACE), 3); sound.splash(4); sound.thud(1.2); spill(p, q.set(1.6, 5, 1.1), 2) }
      if (now(BACK)) { sea.splash(p.copy(nose).setY(SURFACE), 5); sound.splash(5); sound.thud(1.5); sound.erupt(0.55); flash = 1.2; spill(p, q.set(2.6, 9, 1.7), 2) }
      if (now(CUT)) dive()
      if (now(47)) tell(say('Empate. Ele leva na testa as marcas dela.', 'A draw. It carries the marks of the squid on its brow.'))
      // It passes over the visitor, and the water it throws aside rolls them over.
      const by = swim.pos.distanceTo(whale.position)
      if (t > AGAIN && t < 35 && by < 11 && !calm()) swim.vel.addScaledVector(p.set(-1, -0.35, 0), (11 - by) * 1.6 * dt)

      // The squid: furious, out, and itself again.
      const out = smoothstep(t, CLICK, CLICK + 0.9) * (1 - smoothstep(t, AWAKE + 0.2, AWAKE + 2.8)), flees = t > BACK || (t > RAM && t < LINE), wink = (at) => Math.exp(-(((t - at) / 0.09) ** 2))
      u.uBlood.value = 9 * (1 - out)
      u.uMood.value = Math.max(0.5 * smoothstep(t, 3.4, 4.4), smoothstep(t, RAM, RAM + 0.4)) * (1 - smoothstep(t, CLICK, CLICK + 0.3)) + smoothstep(t, 29.8, 31) * (1 - 0.6 * smoothstep(t, BACK + 1, BACK + 3))
      u.uLid.value = clamp(smoothstep(t, CLICK + 0.4, CLICK + 1.6) * (1 - smoothstep(t, AWAKE - 0.1, AWAKE + 0.4)) + wink(1.9) + wink(27.4) + wink(27.8), 0, 1)
      u.uPupil.value = lerp(0.44, 0.27, smoothstep(t, AWAKE + 0.4, AWAKE + 1.4)) + 0.2 * smoothstep(t, 28.6, 30)
      u.uPulse.value = Math.max(0, sin(t * (flees ? 7 : held ? 4 : 1.5))) ** 3 * (flees ? 1 : 0.55) * (1 - out)
      u.uMarks.value = t < 28 ? smoothstep(t, CLICK, CLICK + 0.6) : 0.3 + 1.1 * smoothstep(t, BACK, BACK + 1)

      // Where to look: a little ahead of whoever is fast.
      gaze.copy(squid.position).lerp(p.copy(nose).lerp(mid, 0.5).addScaledVector(vel, t < WHIRL ? 0.25 : 0), watch)
      gaze.y = Math.min(gaze.y, SURFACE - 1)
      // The night, and the light behind them as the visitor sees them. Before the blow only the clicks make light; later it is the moon.
      const night = above() ? 0 : 0.97 * smoothstep(t, 0.2, 2.6) * (1 - smoothstep(t, 50, OVER - 0.5)), moon = t < CUT ? smoothstep(t, WHIRL, WHIRL + 1.4) : 0, jump = t < 0.2 || now(CUT), hunts = t < RAM || (t > 29.4 && t < AGAIN)
      const centre = t < LINE || (t > CLICK && t < AGAIN) ? squid.position : nose, focus = u.uFocus.value
      focus.lerp(centre, jump ? 1 : 1 - Math.exp(-3 * dt))
      eye.copy(focus).sub(camera.position).setY(0).normalize()
      p.copy(focus).addScaledVector(eye, 12).setY(focus.y + 7).lerp(q.set(aim.x + 2, SURFACE + 12, aim.z + 8), moon)
      u.uAxis.value.set(aim.x, aim.y, aim.z, moon)
      sun.lerp(p, jump ? 1 : 1 - Math.exp(-2.2 * dt))
      shared.uMurk.value = Math.max(shared.uMurk.value, night)
      shared.uBlaze.value.set(0.6, 1.15, 1.3, 12 + 8 * moon)
      shared.uHaze.value.set(0.25, 0.74, 1.24)
      shared.uGloom.value.set(0.5, 0.54, 0.68).multiplyScalar(1 + 0.8 * dim())
      shared.uLure.value.set(sun.x, sun.y, sun.z, lamp + (calm() ? 0.3 : 0.9) * hunts * Math.exp(-4.5 * u.uPing.value.w) + (calm() ? 0.3 : 0.6) * flash)
      quake = flash * 1.2 * Math.exp(-by / 40) + (t > AGAIN && t < 35 ? 0.8 * Math.exp(-by / 9) : 0)

      // What they stir.
      stirAt += dt
      for (const v of u.uStir.value) v.w *= Math.exp(-1.5 * dt)
      if (stirAt > 0.04) {
        stirAt = 0
        const hide = () => bent(p.copy(skin(lerp(-6.5, 7, Math.random()), Math.random() * PI * 2, 0.3))).applyMatrix4(W), k = [() => fluke(1, p), hide, () => tip(0, p), () => fluke(-1, p), () => tip(4, p), hide, () => tip(9, p), () => tip(6, p)][stir % 8]()
        if (whale.visible || ![0, 1, 3, 5].includes(stir % 8)) u.uStir.value[stir % STIRS].set(k.x, k.y, k.z, 1)
        stir++
      }
      threads.update(dt, (k, out) => { fluke(k ? 1 : -1, p); out.set(p.x, p.y, p.z, 0) }, (pace) => (pace > 19 ? 0 : smoothstep(pace, 1.5, 6)))
      if (held > 0.5 && !above() && Math.random() < dt * 14) sea.bubble(p.set(-0.5, -1, 5).applyMatrix4(W), 3)

      for (const [i, z] of [[0, 5], [1, 0.4], [2, -3.6]]) balls[i].c.set(0, 0, z).applyMatrix4(W)
      balls[3].c.copy(squid.position).addScaledVector(up, 2.4)
      if (!whale.visible || (t > AGAIN && t < CUT)) for (const b of balls.slice(0, 3)) b.c.y = -999
      const share = clamp(0.25 + 0.5 * quality().specks, 0.4, 1)
      // Nothing under the surface shows while the lens is over it.
      for (const m of [shafts, motes, threads.mesh, blow, clicks]) m.visible = !above()
      sea.trail.visible = !carries()
      rain.visible = above()
      u.uFlown.value = t - OUT
      const falls = t > BACK - 0.1, high = t - (falls ? BACK : OUT) + 0.1
      sheet.mesh.visible = above() && high > 0 && high < 3
      sheet.uAge.value = high
      sheet.uOval.value.set(...(falls ? [5, 3.6, 15, 6.5] : [2.6, 2.4, 9, 3]))
      sheet.mesh.position.copy(u.uArc.value[falls ? 12 : 0]).setY(SURFACE)
      motes.geometry.setDrawRange(0, Math.round(2100 * share))
      shafts.geometry.instanceCount = Math.round(26 * share)
      cups.geometry.instanceCount = Math.round(CUPS * (0.35 + 0.65 * share))
      left ||= escape.holds() || t < WHIRL && Math.hypot(swim.pos.x - ARENA.x, swim.pos.z - ARENA.z) > 70
      return t < OVER
    },
    lens(camera) {
      if (!above()) return
      // Low over the water. A narrow picture needs more room.
      const far = 12 + 20 * (clamp(1.35 / camera.aspect, 1, 1.9) - 1)
      camera.position.copy(aim).addScaledVector(VIEW, -far - 1.5 * smoothstep(t, LEAVE, BACK)).setY(SURFACE + 1.7 + 0.12 * sin(t * 2.1))
      camera.lookAt(p.copy(aim).addScaledVector(VIEW, 8).setY(SURFACE + 5.6))
    },
  }
}
