// The chests of the contacts and the locked one: boards held by riveted iron, and what is inside.
import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, FrontSide, Mesh, OctahedronGeometry, Quaternion, Shape, SphereGeometry, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, PART, PART_IN, tones } from './gouache.js'
import { block, both, lathe, piece, V } from './shapes.js'
import { random } from './world.js'

const rand = random(77)
const range = (a, b) => a + rand() * (b - a)
// Width, depth, height of the body and of the lid. The front looks toward -z.
const W = 1.7, D = 1.1, H = 0.75, UP = 0.44
const WOOD = 0, IRON = 1, GOLD = 2, PEARL = 3, RUBY = 4, AZURE = 5, HEAP = 6, LINING = 7

const material = () => gouache({
  side: FrontSide, ...PART,
  fixed: { uWood: tones('wood'), uIron: tones('iron'), uRust: tones('shell'), uGold: tones('bronze'), uPearl: tones('foam'), uRuby: tones('ruby'), uAzure: tones('azure'), uMoss: tones('moss'), uVelvet: tones('wine') },
  head: PART_IN,
  paint: /* glsl */ `
    vec3 eye = normalize(cameraPosition - vWorld);
    float shine = edge(0.92, dot(N, normalize(uSun + eye))), old = noise(vObj * 5.0 + vSeed * 20.0);
    if (vPart == ${WOOD}.0) {
      float grain = noise(vec3(vObj.x * 1.8, vObj.y * 15.0, vObj.z * 15.0) + vSeed * 9.0), row = vObj.y * 4.4;
      light += (grain - 0.5) * 0.36 + (old - 0.5) * 0.2 + 0.05;
      col = threeTones(uWood, light);
      // Gaps between the boards of the body; the ones of the lid are cut apart.
      col *= mix(1.0, 0.45, (1.0 - edge(0.035, abs(fract(row) - 0.5))) * step(abs(N.y), 0.5) * step(0.12, vObj.y));
      col = mix(col, threeTones(uMoss, light), edge(0.74, old * 0.7 + N.y * 0.14 - vObj.y * 0.12 + 0.12));
    } else if (vPart == ${IRON}.0) {
      light += (noise(vObj * 13.0) - 0.5) * 0.34 + 0.16;
      col = mix(threeTones(uIron, light), threeTones(uRust, light - 0.08), edge(0.62, old));
      col = mix(col, vec3(0.80, 0.86, 0.88), shine * 0.7);
    } else if (vPart == ${GOLD}.0 || vPart == ${HEAP}.0) {
      if (vPart == ${HEAP}.0) {
        // Between the coins that are really there, the rims of more of them.
        vec2 q = vObj.xz * 8.5 + noise(vObj * 9.0) * 0.8, id = floor(q);
        float ring = length(fract(q) - 0.5 + (hash(vec3(id, 1.0)) - 0.5) * 0.2);
        light += 0.22 * (1.0 - edge(0.09, abs(ring - 0.38))) - 0.3 * edge(0.46, ring) + (hash(vec3(id, 2.0)) - 0.5) * 0.3;
      }
      col = threeTones(uGold, light + 0.14);
      col = mix(col, vec3(1.0, 0.95, 0.76), shine);
      // Glints that wander over the hoard.
      float glint = edge(0.80, noise(vObj * 16.0 + vec3(0.0, uTime * 0.35, 0.0)));
      glow = col * 0.26 + vec3(1.0, 0.82, 0.42) * glint * 0.34;
    } else if (vPart == ${PEARL}.0) {
      float turned = 1.0 - abs(dot(N, eye));
      col = threeTones(uPearl, light + 0.05) * (0.86 + 0.14 * cos(vec3(0.3, 2.2, 4.0) + turned * 4.5 + light * 2.0));
      col = mix(col, vec3(1.0), shine);
      glow = col * 0.16;
    } else if (vPart == ${LINING}.0) {
      // The hoard lights the lid from below.
      col = threeTones(uVelvet, light + (old - 0.5) * 0.3);
      glow = vec3(1.0, 0.62, 0.26) * 0.12;
    } else {
      col = vPart == ${RUBY}.0 ? threeTones(uRuby, light + 0.1) : threeTones(uAzure, light + 0.1);
      col = mix(col, vec3(1.0), shine * 0.85);
      glow = col * (0.30 + 0.12 * sin(uTime * 1.7 + vObj.x * 9.0));
    }
  `,
})

const stud = (x, y, z, turn) => piece(IRON, new SphereGeometry(0.03, 6, 2, 0, 6.2832, 0, 1.5708).rotateX(turn).translate(x, y, z))
// Nobody sees what a coin lies on.
const coin = () => lathe([[0.09, -0.011], [0.09, 0.012], [0.076, 0.013], [0.07, 0.006], [0, 0.007]], 13)
// Lays a thing that stands on y = 0 along a slope, a little askew.
const lay = (g, at, lean, askew) => g.rotateY(rand() * 6.28).applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), lean.add(V(range(-askew, askew), 0, range(-askew, askew))).normalize())).translate(at.x, at.y, at.z)

function body() {
  const parts = [
    piece(WOOD, block(W - 0.02, 0.08, D - 0.02, 0, 0.1, 0)),
    ...both((s) => piece(WOOD, block(W, H - 0.06, 0.09, 0, H / 2 + 0.03, s * (D / 2 - 0.045)))), ...both((s) => piece(WOOD, block(0.09, H - 0.06, D - 0.16, s * (W / 2 - 0.045), H / 2 + 0.03, 0))),
    piece(IRON, block(W + 0.09, 0.1, D + 0.09, 0, 0.11, 0, 0.03)),
    ...both((s) => piece(IRON, block(W + 0.06, 0.09, 0.05, 0, H - 0.045, s * (D / 2 + 0.005), 0.015))), ...both((s) => piece(IRON, block(0.05, 0.09, D + 0.06, s * (W / 2 + 0.005), H - 0.045, 0, 0.015))),
  ]
  for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) {
    parts.push(piece(IRON, block(0.15, H - 0.12, 0.04, x, H / 2 + 0.02, s * (D / 2 + 0.004), 0.014)))
    for (const y of [0.26, 0.42, 0.58]) parts.push(stud(x, y, s * (D / 2 + 0.022), s * 1.5708))
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * (W / 2 - 0.05), z = b * (D / 2 - 0.05)
    parts.push(piece(IRON, block(0.15, H - 0.12, 0.15, x, H / 2 + 0.02, z, 0.02)), piece(IRON, new SphereGeometry(0.105, 12, 8).scale(1, 0.72, 1).translate(x, 0.05, z)))
    for (const y of [0.26, 0.42, 0.58]) parts.push(stud(x, y, z + b * 0.074, b * 1.5708), piece(IRON, new SphereGeometry(0.03, 6, 2, 0, 6.2832, 0, 1.5708).rotateZ(-a * 1.5708).translate(x + a * 0.074, y, z)))
  }
  // A ring to carry it by on each side.
  for (const s of [-1, 1]) parts.push(piece(GOLD, new TorusGeometry(0.13, 0.026, 7, 20).rotateY(1.5708).rotateZ(s * 0.22).translate(s * (W / 2 + 0.065), 0.4, 0)), piece(IRON, block(0.07, 0.1, 0.17, s * (W / 2 + 0.025), 0.53, 0, 0.02)))
  // The lock: a shield of gold with its keyhole.
  const shield = new Shape().moveTo(0, -0.27).bezierCurveTo(-0.13, -0.19, -0.19, -0.08, -0.18, 0.1).bezierCurveTo(-0.12, 0.09, -0.07, 0.13, 0, 0.19).bezierCurveTo(0.07, 0.13, 0.12, 0.09, 0.18, 0.1).bezierCurveTo(0.19, -0.08, 0.13, -0.19, 0, -0.27)
  const front = -D / 2 - 0.03
  parts.push(
    piece(GOLD, new ExtrudeGeometry(shield, { depth: 0.025, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 6 }).rotateY(Math.PI).translate(0, H - 0.23, front)),
    piece(GOLD, new TorusGeometry(0.062, 0.014, 6, 18).translate(0, H - 0.23, front - 0.044)),
    piece(IRON, new SphereGeometry(0.034, 10, 6).scale(1, 1, 0.4).translate(0, H - 0.215, front - 0.044)), piece(IRON, block(0.026, 0.075, 0.02, 0, H - 0.26, front - 0.046, 0.006)),
  )
  return parts
}
// A heap of coins with a crown, a cup, stones and pearls, and then what is seen of it from outside: what hangs over the edge or fell out.
function hoard() {
  const high = (x, z) => 0.5 + 0.27 * Math.sqrt(Math.max(0, 1 - (x / 0.82) ** 2 - (z / 0.52) ** 2)), slope = (x, z) => V(high(x - 0.05, z) - high(x + 0.05, z), 0.1, high(x, z - 0.05) - high(x, z + 0.05))
  const spilt = [], parts = [piece(HEAP, new SphereGeometry(1, 22, 8, 0, 6.2832, 0, 1.5708).scale(0.8, 0.27, 0.5).translate(0, 0.5, 0))]
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / 44) * 0.92, x = Math.cos(a) * r * 0.74, z = Math.sin(a) * r * 0.44
    parts.push(piece(GOLD, lay(coin(), V(x, high(x, z) + 0.012, z), slope(x, z), 0.07)))
  }
  const pearl = (r, x, y, z) => piece(PEARL, new SphereGeometry(r, r > 0.03 ? 12 : 8, r > 0.03 ? 8 : 5).translate(x, y, z))
  for (const [x, z, r] of [[0.1, -0.3, 0.07], [0.27, -0.33, 0.052], [-0.12, -0.12, 0.06], [0.62, -0.1, 0.055], [-0.63, -0.2, 0.06], [0.14, 0.2, 0.065]]) parts.push(pearl(r, x, high(x, z) + r * 0.7, z))
  for (const [kind, x, z, r] of [[RUBY, 0.0, -0.27, 0.085], [AZURE, 0.44, -0.27, 0.075], [RUBY, 0.66, 0.12, 0.07], [AZURE, -0.6, 0.12, 0.08]]) parts.push(piece(kind, lay(new OctahedronGeometry(r).scale(1, 0.8, 1), V(x, high(x, z) + r * 0.6, z), slope(x, z), 0.05)))
  // A string of pearls hangs over the edge.
  const string = new CatmullRomCurve3([[-0.46, 0.7, -0.26], [-0.46, H + 0.025, -0.46], [-0.45, H + 0.01, -0.615], [-0.41, 0.54, -0.63], [-0.29, 0.38, -0.63], [-0.17, 0.54, -0.63], [-0.12, H + 0.01, -0.615], [-0.1, H + 0.025, -0.46], [-0.1, 0.7, -0.26]].map((p) => V(...p)))
  for (const p of string.getSpacedPoints(29)) spilt.push(pearl(0.03, p.x, p.y, p.z))
  const crown = [piece(GOLD, lathe([[0.18, 0], [0.205, -0.01], [0.215, 0.02], [0.2, 0.03], [0.205, 0.075], [0.22, 0.085], [0.21, 0.1], [0.185, 0.1], [0.18, 0]], 24))]
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.2
    crown.push(piece(GOLD, lathe([[0.034, 0], [0.018, 0.07], [0.008, 0.12], [0, 0.125]], 5).translate(x, 0.09, z)), piece(PEARL, new SphereGeometry(0.021, 8, 6).translate(x, 0.225, z)), piece(i % 2 ? RUBY : AZURE, new OctahedronGeometry(0.026).translate(x * 1.03, 0.053, z * 1.03)))
  }
  parts.push(...crown.map((g) => g.rotateX(-0.42).rotateZ(0.2).translate(-0.36, 0.75, 0.06)))
  parts.push(piece(GOLD, lathe([[0, 0], [0.1, 0], [0.105, 0.015], [0.035, 0.04], [0.022, 0.12], [0.04, 0.14], [0.022, 0.16], [0.07, 0.2], [0.11, 0.28], [0.12, 0.37], [0.105, 0.37], [0.09, 0.28], [0.04, 0.22], [0, 0.215]], 18).rotateZ(-0.75).rotateY(0.5).translate(0.3, 0.68, 0.05)))
  for (const [x, z] of [[0.35, -0.98], [0.52, -0.82], [0.2, -0.8], [0.7, -1.02], [-0.62, -0.86], [0.46, -1.2], [-0.75, -1.05]]) spilt.push(piece(GOLD, lay(coin(), V(x, 0.075, z), V(0, 1, 0), 0.4)))
  return [parts, [...spilt, pearl(0.06, 0.05, 0.1, -1.02)]]
}

// The lid hangs from its back edge: seven boards over an arch, between two ends.
function lid() {
  const at = (a, k) => V(0, Math.sin(a) * UP * k, -D / 2 + Math.cos(a) * (D / 2) * k), N = 7, parts = []
  const arch = (x, wide, k0, k1) => {
    const n = 14, line = (k) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * Math.PI, k)), shape = new Shape()
    line(k1).forEach((p, i) => shape[i ? 'lineTo' : 'moveTo'](-p.z, p.y))
    if (k0) line(k0).reverse().forEach((p) => shape.lineTo(-p.z, p.y))
    return new ExtrudeGeometry(shape, { depth: wide - 0.02, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 1 }).rotateY(1.5708).translate(x - wide / 2 + 0.01, 0, 0)
  }
  for (let i = 0; i < N; i++) {
    const a = at((i / N) * Math.PI, 0.94), b = at(((i + 1) / N) * Math.PI, 0.94), way = b.clone().sub(a), long = way.length()
    const tip = Math.atan2(way.z, way.y), mid = a.add(b).divideScalar(2)
    parts.push(piece(WOOD, block(W - 0.05, long + 0.012, 0.075, 0, 0, 0, 0.022).rotateX(tip).translate(0, mid.y, mid.z)))
    for (const x of [-W / 2 + 0.055, -0.5, 0.5, W / 2 - 0.055]) {
      const p = at(((i + 0.5) / N) * Math.PI, 1.055)
      parts.push(piece(IRON, new SphereGeometry(0.03, 6, 2, 0, 6.2832, 0, 1.5708).applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), p.clone().sub(at(0, 0)).multiply(V(1, D / 2 / UP, 1)).normalize())).translate(x, p.y, p.z)))
    }
  }
  for (const s of [-1, 1]) parts.push(piece(WOOD, arch(s * (W / 2 - 0.045), 0.07, 0, 0.93)), piece(IRON, arch(s * (W / 2 - 0.045), 0.15, 0.95, 1.06)), piece(IRON, arch(s * 0.5, 0.15, 0.95, 1.06)))
  parts.push(
    ...[0, -D].map((z) => piece(IRON, block(W + 0.06, 0.08, 0.05, 0, 0.042, z + (z ? -0.005 : 0.005), 0.015))), ...both((s) => piece(IRON, block(0.05, 0.08, D + 0.06, s * (W / 2 + 0.005), 0.042, -D / 2, 0.015))),
    // The tongue that drops over the lock.
    piece(GOLD, block(0.17, 0.2, 0.035, 0, 0.0, -D - 0.045, 0.014)), piece(GOLD, new SphereGeometry(0.05, 12, 8).scale(1, 1, 0.6).translate(0, 0.045, -D - 0.065)),
  )
  // What the hoard shines on, seen from inside.
  const inner = new CylinderGeometry(1, 1, W - 0.16, 14, 1, true, 0, Math.PI).rotateZ(1.5708).scale(1, UP * 0.79, D * 0.4).translate(0, 0, -D / 2)
  inner.index.array.reverse()
  inner.attributes.normal.array.forEach((v, i, all) => { all[i] = -v })
  return [...parts, piece(LINING, inner)]
}

let shapes = null, paint = null
export function chest(size) {
  // All of them are cast from one mould.
  if (!shapes) {
    const [inside, spilt] = hoard()
    shapes = [[...body(), ...spilt], lid(), inside].map((parts) => mergeGeometries(parts))
  }
  paint ??= material()
  const [base, cover, inside] = shapes.map((g) => Object.assign(new Mesh(g, paint), { userData: { folds: true } }))
  cover.position.set(0, H, D / 2)
  // Nobody sees it through the lid.
  inside.visible = false
  base.add(cover, inside)
  base.scale.setScalar(size)
  return { mesh: base, lid: cover, inside, open: 0 }
}
