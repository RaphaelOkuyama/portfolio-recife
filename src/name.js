// The name at the bottom of the sea: letters of marble with a frame around a face carved in waves, broken once and mended with gold.
import { Euler, Float32BufferAttribute, FrontSide, Matrix4, Mesh, Quaternion, ShapePath, ShapeUtils, Vector2 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, SIGHT, tones } from './gouache.js'
import { build, V } from './shapes.js'
import { colliders, floor, NAME_Z, random } from './world.js'
import letters from './letters.json' with { type: 'json' }

const rand = random(101)
const range = (a, b) => a + rand() * (b - a)

// Outline of one glyph, from the font of the titles.
function glyph(d) {
  const path = new ShapePath()
  let x = 0, y = 0
  for (const [, op, args] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = (args.match(/-?\d+/g) ?? []).map(Number)
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }[op]
    for (let i = 0; i < n.length; i += size) {
      const a = n.slice(i, i + size)
      if (op === 'H') [x] = a
      else if (op === 'V') [y] = a
      else [x, y] = a.slice(-2)
      if (op === 'M' && !i) path.moveTo(x, y)
      else if (op === 'Q') path.quadraticCurveTo(...a)
      else if (op === 'C') path.bezierCurveTo(...a)
      else path.lineTo(x, y)
    }
  }
  return path.toShapes()
}
const inside = (p, ring) => ring.reduce((odd, a, i) => {
  const b = ring[(i + 1) % ring.length]
  return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !odd : odd
}, false)
// The same closed line with its points this far apart, and at each one the way into the stone. Holes run the other way round.
function even(ring, hole, step) {
  if (ShapeUtils.area(ring) < 0 !== hole) ring.reverse()
  const n = ring.length, at = [0]
  for (let i = 0; i < n; i++) at.push(at[i] + ring[i].distanceTo(ring[(i + 1) % n]))
  const many = Math.round(at[n] / step)
  let i = 0
  const line = Array.from({ length: many }, (_, k) => {
    const s = (k / many) * at[n]
    while (at[i + 1] <= s) i++
    return ring[i].clone().lerp(ring[(i + 1) % n], (s - at[i]) / (at[i + 1] - at[i]))
  })
  return line.map((p, k) => { const d = line[(k + 1) % many].clone().sub(line[(k + many - 1) % many]).normalize(); return { p, way: new Vector2(-d.y, d.x) } })
}

// Half of the frame, from the middle of the side to the face: how far in from the outline, how far out from the middle, and how much
// light reaches it, plus two on the face. Each list ends in a hard edge.
const MOULDING = [
  [[-0.09, 0, 0.6], [-0.09, 0.26, 0.6], [-0.2, 0.36, 1]], [[-0.2, 0.36, 1], [-0.2, 0.8, 1]],
  [[-0.2, 0.8, 1], [-0.17, 0.94, 1], [-0.11, 1.02, 1], [-0.03, 1.05, 1]], [[-0.03, 1.05, 1], [0.09, 1.05, 1]],
  [[0.09, 1.05, 0.9], [0.12, 0.97, 0.5], [0.19, 0.91, 0.3]], [[0.19, 0.91, 2.3], [0.38, 0.94, 3]],
]
// rings: the outline and its holes. Along the edges, bites of the years: everything past a slanted plane is gone.
function carve(rings) {
  const pos = [], shade = [], index = []
  for (const side of [1, -1]) {
    const bites = rings.map((ring) => {
      const out = new Float32Array(ring.length)
      for (let k = ring.length / 13; k > 0; k--) {
        const at = Math.floor(rand() * ring.length), wide = range(1.2, 4.5), deep = range(0.4, 1.25)
        for (let i = -4; i <= 4; i++) { const j = (at + i + ring.length) % ring.length; out[j] = Math.max(out[j], (1 - Math.abs(i) / wide) * deep) }
      }
      return out
    })
    let face
    for (const strip of MOULDING) {
      face = []
      rings.forEach((ring, k) => strip.forEach(([inset, out, open], r) => {
        const first = pos.length / 3
        ring.forEach(({ p, way }, i) => {
          const past = Math.max(0, (out - 0.6) * 0.5 - (inset + 0.2) * 0.866) * bites[k][i], deep = inset + past * 0.866
          pos.push(p.x + way.x * deep, p.y + way.y * deep, side * (out - past * 0.5))
          shade.push(open)
          if (!r) return
          const n = ring.length, a = first - n + i, b = first - n + ((i + 1) % n)
          index.push(...(side > 0 ? [a, b, b + n, a, b + n, a + n] : [a, b + n, b, a, a + n, b + n]))
        })
        if (r === strip.length - 1) face.push(first)
      }))
    }
    // The last line of the frame closes over the face.
    const flat = rings.map((ring, k) => ring.map((_, i) => new Vector2(pos[(face[k] + i) * 3], pos[(face[k] + i) * 3 + 1])))
    const ids = rings.flatMap((ring, k) => ring.map((_, i) => face[k] + i))
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat[0], flat.slice(1))) index.push(...(side > 0 ? [ids[a], ids[b], ids[c]] : [ids[a], ids[c], ids[b]]))
  }
  return build(pos, pos.filter((_, i) => i % 3 === 1), index).setAttribute('aShade', new Float32BufferAttribute(shade, 1))
}

// The word stands in a shallow bow: how far down the bay each of its letters is.
export const row = (x) => NAME_Z - (x / 20) ** 2 * 3.5
const WORD = 'OKUYAMA', GAP = 0.75, K = (40 - GAP * (WORD.length - 1)) / [...WORD].reduce((sum, c) => sum + letters[c].w, 0)
let pen = -20
const stones = [...WORD].map((c) => {
  const w = letters[c].w * K
  // Seen by someone swimming toward +z, the word runs toward -x.
  const x = -pen - w / 2, z = row(x)
  pen += w + GAP
  // Rests on the highest sand under the letter, so no slope swallows it.
  const top = Math.max(...[-0.45, 0, 0.45].map((k) => floor(x + k * w, z)))
  const place = new Matrix4().compose(
    V(x, top - range(0.1, 0.3), z),
    new Quaternion().setFromEuler(new Euler(range(-0.1, -0.02), Math.PI + x * 0.008, range(-0.045, 0.045), 'YXZ')),
    V(1, 1, 1),
  ).multiply(new Matrix4().makeTranslation(-w / 2, 0, 0.75))
  const parts = glyph(letters[c].d).map((s) => {
    const { shape, holes } = s.extractPoints(7)
    return [shape, ...holes].map((ring, k) => even(ring.slice(0, -1).map((p) => p.multiplyScalar(K)), k > 0, 0.2))
  })
  return { w, place, parts }
})
// Where something can grow on them: what looks up and is wide enough. Corals ask for these places, see reef.js.
export const ledges = stones.flatMap(({ place, parts }) => parts.flat().flatMap((ring) => ring.filter(({ p, way }) => way.y < -0.8 && p.y > 0.7)
  .map(({ p, way }) => V(p.x - way.x * 0.12, p.y - way.y * 0.12, range(-0.55, 0.55)).applyMatrix4(place))))

export function createName() {
  const geometries = stones.flatMap(({ w, place, parts }) => parts.map((rings) => {
    const [shape, ...holes] = rings.map((ring) => ring.map(({ p }) => p))
    for (let x = 0.4; x < w; x += 1.1) for (let y = 0.4; y < 9; y += 1.1) {
      const p = { x, y }
      if (inside(p, shape) && !holes.some((h) => inside(p, h))) colliders.push({ c: V(x, y, 0).applyMatrix4(place), r: 1, small: true })
    }
    return carve(rings).applyMatrix4(place)
  }))
  const mesh = new Mesh(mergeGeometries(geometries), gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    vertexHead: 'attribute float aShade; varying float vShade;',
    move: 'vShade = aShade;',
    fixed: { uTone: tones('foam'), uMoss: tones('moss'), uSand: tones('sand'), uCrust: tones('mauve'), uGold: tones('bronze') },
    head: 'varying float vShade;',
    paint: /* glsl */ `
      ${SIGHT}
      float panel = step(1.5, vShade), open = vShade - 2.0 * panel, near = smoothstep(46.0, 20.0, distance(cameraPosition, vWorld));
      float up = N.y, face = step(N.z, -0.6);
      if (panel * near > 0.0) {
        // The old Japanese pattern of the sea: rows of round waves, each one before the row above it.
        vec2 q = vWorld.xy / 0.36, way;
        float r = 2.0, over = 1.0;
        for (int i = 0; i < 3 && r > 1.0; i++) {
          float row = ceil((q.y - 1.0) * 2.0) + float(i);
          way = vec2(fract((q.x - mod(row, 2.0)) * 0.5 + 0.5) * 2.0 - 1.0, q.y - row * 0.5);
          r = length(way);
          if (r > 1.0) over = min(over, r - 1.0);
        }
        float band = fract(r * 3.0);
        N = normalize(N - vec3(way / max(r, 0.05), 0.0) * cos(band * 3.1416) * 0.62 * near);
        open *= mix(1.0, smoothstep(0.0, 0.2, min(band, 1.0 - band)) * 0.4 + 0.6, near) * mix(1.0, smoothstep(-0.1, 0.3, over), near * 0.6);
      }
      light = (dot(N, uSun) * 0.5 + 0.5) * mix(0.45, 1.0, open) + (noise(vWorld * vec3(1.4, 3.0, 1.4)) - 0.5) * 0.16 + 0.16;
      col = threeTones(uTone, light);
      // Veins in the stone.
      float vein = abs(noise(vWorld * 0.55 + noise(vWorld * 1.7) * 0.9) - 0.5);
      col *= mix(vec3(0.74, 0.84, 0.90), vec3(1.0), smoothstep(0.0, 0.05, vein));
      // Pink crusts on the shoulders.
      col = mix(col, threeTones(uCrust, light), edge(0.7, noise(vWorld * 1.3 + 7.0) * 0.72 + up * 0.26));
      float grown = vGrow + (noise(vWorld * 0.8) - 0.5) * 3.2;
      // Clean letters above, moss creeping up from the sand. The face stays pale so the word reads.
      col = mix(threeTones(uMoss, light), col, edge(mix(2.4, 0.5, face), grown));
      // Broken long ago, and mended with gold.
      vec3 s = vec3(0.46, 0.46, 0.2), q = vWorld * s + 3.0;
      float seam = noise(q) - 0.5, gold = 0.0;
      if (abs(seam) < 0.12) {
        // How far the seam is, not how close the noise comes to it: where that is almost flat the gold would spill.
        vec3 slope = (vec3(noise(q + vec3(0.12, 0.0, 0.0)), noise(q + vec3(0.0, 0.12, 0.0)), noise(q + vec3(0.0, 0.0, 0.12))) - 0.5 - seam) / 0.12 * s;
        float off = abs(seam) / max(length(slope), 0.03) + (noise(vWorld * 4.0) - 0.5) * 0.03;
        gold = 1.0 - edge(0.045, off);
        col = mix(mix(col * 0.72, col, edge(0.085, off)), threeTones(uGold, light + 0.25), gold);
      }
      col = mix(threeTones(uSand, light), col, edge(-0.7, grown));
      glow = col * mix(0.05, 0.36 - 0.1 * panel, face) * smoothstep(-12.0, -28.0, vWorld.y) + vec3(1.0, 0.62, 0.22) * gold * (0.12 + 0.75 * NIGHT)
        // At night the gold is warm, and the stone around it lets that through.
        + vec3(1.0, 0.46, 0.14) * exp(-abs(seam) * 15.0) * (0.75 + 0.25 * sin(uTime * 0.6 + vWorld.x * 0.35)) * 0.42 * NIGHT * smoothstep(-0.7, 1.0, grown);
    `,
  }))
  mesh.name = 'name'
  return mesh
}
