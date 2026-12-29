// The ground of the bay: its rocks, the sand and the turf.
import {
  Box3, BufferGeometry, Color, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, MathUtils, Mesh, PlaneGeometry, Sphere,
  SplineCurve, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { bed, BED, cover, FOOT, NEAR, SAND, stamp, survey, TURF } from './bed.js'
import { flat, ground, view } from './crowds.js'
import { gouache, SOFT, tones } from './gouache.js'
import { withGrow } from './shapes.js'
import { clump, late, lumpy, range, ribbon } from './species.js'
import { colliders, floor, random } from './world.js'

const { clamp, smoothstep } = MathUtils
// Layers of old sea floor, bent a little: the same lines in the shape of a rock and in its paint.
const strata = (x, y, z) => y * 0.9 + Math.sin(x * 0.31 + z * 0.23) * 0.7 + Math.sin(z * 0.53 - x * 0.17) * 0.35
// Rock and what grows on it, the same for mounds, arches and boulders. The cave has its own, see cave.js.
const GROWTH = { uRock: tones('rock'), uMoss: tones('moss'), uPink: tones('anemone'), uRuby: tones('wine'), uOrange: tones('coral'), uGold: tones('yellow') }
const CRAG = /* glsl */ `${SOFT}
  float strata(vec3 at) { return at.y * 0.9 + sin(at.x * 0.31 + at.z * 0.23) * 0.7 + sin(at.z * 0.53 - at.x * 0.17) * 0.35; }
  // Each of the two turned its own way, or the grain would run in rows.
  float grit(vec3 at) {
    vec3 q = vec3(at.x * 2.1 + at.z * 0.9, at.y * 4.8 + (at.x - at.z) * 0.7, at.z * 2.1 - at.x * 0.9);
    return noise(q) * 0.55 + noise(vec3(q.x * 2.4 - q.y * 1.7, q.y * 1.9 + q.x * 2.1, q.z * 3.7 + q.x)) * 0.45 - 0.5;
  }
  // Little cups that sit on rock, one to a cell: how far a point is from the middle of its own, and that one's dice.
  vec2 cups(vec3 at) {
    vec3 c = floor(at), j = vec3(hash(c), hash(c + 17.0), hash(c + 31.0));
    return vec2(length(at - c - 0.32 - 0.36 * j) / (0.17 + 0.14 * j.x), j.y);
  }
  // Spreads a crust where v is above 0, pale along the rim where it grows. soft: how wide its edge is.
  vec3 crust(vec3 c, vec3 t[3], float v, float light, float soft) {
    return mix(c, mix(soft3(t, light), t[2], 0.5 * (1.0 - smoothstep(0.02, 0.07, v))), smoothstep(0.0, soft, v));
  }
  // green: how much of it turf may cover. Its w is 1 on the cups that shine in the dark.
  vec4 crag(vec3 N, float light, float web, float green) {
    // Edges get as narrow as the lens is near, or they would be a blur right below it.
    float d = distance(cameraPosition, vWorld), near = smoothstep(28.0, 9.0, d), close = smoothstep(11.0, 5.0, d), soft = min(0.025, 0.0022 * d + 0.002), shade = smoothstep(0.55, 0.25, light);
    float torn = 0.0, bump = 0.0, dab = 0.0, bed = strata(vWorld), wide = noise(vWorld * 0.42 + 20.0);
    if (near > 0.0) { torn = grit(vWorld); bump = (torn - grit(vWorld + uSun * 0.07)) * 0.9 * near; torn *= near; }
    // From close by, flecks where the grain catches the light and pits between them.
    if (close > 0.0) {
      vec3 q = vec3(vWorld.x * 12.0 + vWorld.y * 9.0, vWorld.y * 12.0 - vWorld.z * 9.0, vWorld.z * 12.0 - vWorld.x * 9.0);
      float grain = noise(q) * 0.55 + noise(q.yzx * 2.3) * 0.45 - 0.5;
      torn += grain * 0.45 * close;
      dab = (smoothstep(0.06, 0.1, grain) * 0.14 - smoothstep(-0.07, -0.11, grain) * 0.17) * close;
    }
    // Where two layers meet: a dark groove, and the lip of the lower one, which catches the light.
    float rung = fract(bed + torn * 0.12), joint = 1.0 - smoothstep(0.0, 0.11, min(rung, 1.0 - rung)), lip = smoothstep(0.62, 0.86, rung) * (1.0 - joint);
    // Each layer has its own tone, and bumps are lighter where they look at the sun.
    light += (hash(vec3(floor(bed + torn * 0.12), 2.0, 5.0)) - 0.5) * 0.22 + torn * 0.16 + bump - joint * 0.3 + lip * 0.14 + web * 0.3 + 0.2 * max(0.0, -N.y);
    vec3 c = soft3(uRock, light);
    c = mix(c, soft3(uMoss, light - 0.05) * (0.86 + 0.4 * wide), smoothstep(0.0, soft * 2.0, N.y * 0.5 + noise(vWorld * 0.7) * 0.55 + torn * 0.25 - 0.62) * green);
    // Pink and red in the open, orange where the sun does not reach.
    c = crust(c, uPink, wide - 0.74 + torn * 0.3, light, soft);
    c = crust(c, uRuby, 0.24 - wide + torn * 0.3, light, soft);
    c = crust(c, uOrange, shade * 0.3 + noise(vWorld * 1.1 + 40.0) - 0.97 + torn * 0.3, light + 0.08, soft);
    c *= 1.0 + dab;
    if (near <= 0.0) return vec4(c, 0.0);
    vec2 cup = cups(vWorld * 2.1);
    float on = (1.0 - smoothstep(0.85, 1.0, cup.x)) * step(0.4, cup.y) * smoothstep(0.5, 0.56, noise(vWorld * 0.55 + 50.0)) * near, mouth = smoothstep(0.55, 0.3, cup.x);
    vec3 body = mix(soft3(uPink, light + 0.25), soft3(uGold, light + 0.3), shade);
    return vec4(mix(c, mix(body, body * 0.45, mouth), on), on * shade * (1.0 - 0.6 * mouth));
  }`
export const stone = () => gouache({
  side: FrontSide,
  head: CRAG,
  fixed: GROWTH,
  paint: /* glsl */ `
    vec4 made = crag(N, light, web, 1.0);
    // Only the holes of the morays have an inside.
    col = made.rgb * (1.0 - 0.97 * vGrow);
    if (uGlow > 0.7) glow = (colonies(vWorld) * NIGHT * 0.5 + alive(uGold[1], vWorld) * made.w) * (1.0 - vGrow) + apart();
  `,
})
// Weathers a smooth rock that already stands in its place: each layer sticks out its own way, with a groove between one and the next.
export function weathered(mesh, deep) {
  const { position, normal } = mesh.geometry.attributes, p = new Vector3(), n = new Vector3()
  mesh.updateMatrixWorld()
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld), bed = strata(x, y, z), layer = Math.floor(bed)
    const out = (Math.abs(Math.sin(layer * 12.9898) * 43758.5453) % 1) * 0.9 - 0.45 - smoothstep(Math.abs(bed - layer - 0.5), 0.3, 0.5)
    p.fromBufferAttribute(position, i).addScaledVector(n.fromBufferAttribute(normal, i), out * deep)
    position.setXYZ(i, p.x, p.y, p.z)
  }
  mesh.geometry.computeVertexNormals()
}
// Half a ring of rock, thicker at its feet.
export function arch(R) {
  const g = new TorusGeometry(R, 1.5, 28, R * 9, Math.PI), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.35 * Math.cos(a) ** 6, x = Math.cos(a) * R, y = Math.sin(a) * R
    p.setXYZ(i, x + (p.getX(i) - x) * k, y + (p.getY(i) - y) * k, p.getZ(i) * k)
  }
  return lumpy(g, 0.35)
}
// A rock with a hole, out of which a moray looks along +z. aGrow: how deep in the hole a point lies. own: no two are alike.
export function burrow(own) {
  // Turned round its axis: from the back over the crown and the rim, then down to the end of the hole.
  const outline = new SplineCurve([[0, -2.4], [0.9, -2.2], [1.3, -1.6], [1.36, -0.9], [1.18, -0.3], [0.88, 0.05], [0.62, 0.1], [0.46, -0.04], [0.42, -0.28], [0.38, -0.5], [0.22, -0.62], [0, -0.65]].map(([r, z]) => new Vector2(r, z)))
  const g = mergeVertices(new LatheGeometry(outline.getPoints(30), 30).deleteAttribute('uv').deleteAttribute('normal').rotateX(Math.PI / 2)), p = g.attributes.position
  withGrow(g, (x, y, z) => (Math.hypot(x, y) < 0.5 && z > -1 ? smoothstep(-z, 0, 0.45) : 0))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), out = smoothstep(Math.hypot(x, y), 0.4, 1.1)
    const k = 1 + (Math.sin(x * 2.1 + own) * Math.cos(y * 2.4 + own * 1.7) + 0.5 * Math.sin(z * 2.9 + x + own * 2.3)) * (0.05 + 0.15 * out)
    p.setXYZ(i, x * k * (1 + 0.22 * out), y * k, z)
  }
  g.computeVertexNormals()
  return g
}

// Splits the floor in squares that share its vertices, so what is behind the camera is skipped.
function tiles(g, material) {
  const group = new Group(), at = g.attributes.position, squares = new Map(), p = new Vector3()
  const order = g.index.array, xyz = at.array
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i], key = Math.floor(xyz[a * 3] / 38) * 1000 + Math.floor(xyz[a * 3 + 2] / 40)
    let square = squares.get(key)
    if (!square) squares.set(key, square = [])
    square.push(a, order[i + 1], order[i + 2])
  }
  for (const index of squares.values()) {
    const part = new BufferGeometry()
    Object.assign(part.attributes, g.attributes)
    part.setIndex(index)
    const box = new Box3()
    for (const i of index) box.expandByPoint(p.fromBufferAttribute(at, i))
    part.boundingSphere = box.getBoundingSphere(new Sphere())
    const mesh = Object.assign(new Mesh(part, material), { userData: { noShade: true }, renderOrder: 1 })
    ground.push({ mesh, ball: part.boundingSphere })
    group.add(mesh)
  }
  return group
}

// Ambient occlusion worked out once per grid point, from everything solid standing on the floor. garden: the plants that do.
export function darkenFeet(garden) {
  for (const { c, r } of [...colliders, ...garden.map(({ at, s }) => ({ c: at, r: s * 0.6 }))]) stamp(FOOT, c, r + 1.7, (x, y, z) => 1 - smoothstep(Math.hypot(x - c.x, y - c.y, z - c.z), r * 0.7, r + 1.7))
}

// Half the width of the fine sheet, and what is allowed to show it. Wider or finer costs more than it shows: tiny triangles are
// the slowest thing there is to smooth.
const sheet = { mesh: null, allowed: true }
export function sand() {
  survey()
  const g = new PlaneGeometry(SAND.x * 2, SAND.z1 - SAND.z0, SAND.x * 2, SAND.z1 - SAND.z0).rotateX(-Math.PI / 2).translate(0, 0, (SAND.z0 + SAND.z1) / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, cover[i * 4])
  g.computeVertexNormals()
  g.deleteAttribute('uv')
  const look = (move) => gouache({
    side: FrontSide, defines: { BIAS: '0.08' },
    uniforms: bed, vertexHead: `${BED} varying vec2 vTile;`, move: `${move} vTile = tileAt(p);`, head: `${BED} varying vec2 vTile; ${CRAG}`,
    fixed: { uTone: tones('sand'), ...GROWTH },
    paint: /* glsl */ `
      float far = distance(cameraPosition, vWorld), near = smoothstep(60.0, 10.0, far), close = smoothstep(26.0, 6.0, far);
      vec4 lies = bedAt(vWorld.xz);
      vec2 q = vTile, qx = dFdx(q), qy = dFdy(q);
      // The side of a ripple or a stone that looks at the sun is lighter: how much lower it lies one small step toward the sun.
      vec4 relief = textureGrad(uRelief, q, qx, qy), sunny = vec4(0.0);
      if (close > 0.0) sunny = (relief - textureGrad(uRelief, q + vec2(0.0104, 0.0069), qx, qy)) * close;
      // A finer copy of the same relief breaks the washes up right below the lens.
      if (far < 13.0) relief += (textureGrad(uRelief, q * 5.3 + 0.37, qx * 5.3, qy * 5.3) - vec4(0.7, 0.85, 0.5, 0.5)) * vec4(0.2, 0.3, 0.0, 0.42) * smoothstep(13.0, 4.0, far);
      float dune = light * 0.58 + 0.07 + sin(q.y * 18.0 + q.x * 6.0) * 0.15 * near + (relief.a - 0.5) * 0.14 + web * 0.32 * near + sunny.r * 0.25;
      // The hollows are only a little darker than the crests, with fine ripples up close.
      col = mix(threeTones(uTone, max(dune, 0.5)), uTone[0], (1.0 - smoothstep(0.26, 0.50, dune)) * 0.42);
      col *= 1.0 - 0.15 * edge(0.72, 1.0 - relief.r) * close;
      col = mix(col, uTone[2], 0.4 * edge(0.86, relief.r) * close);
      // The web of light stays visible even where the sand is already pale.
      col = mix(col, uTone[2] * 1.12, (0.1 + 0.5 * web) * near);
      // Water splits the light: a warm rim on one side of each thread, a cold one on the other.
      col += clamp((focus - focus.g) * 0.3, -0.25, 0.25) * near * uSunny * smoothstep(-24.0, -8.0, vWorld.y);
      // Splatting: the bed says how much of each cover lies here, and where two of them meet the one that stands taller wins.
      // Pebbles gather at the feet of the rocks, turf grows between them, and sand settles in the cracks.
      float stones = edge(0.42, relief.b * smoothstep(0.02, 0.2, lies.g + lies.a * 0.2)) * close, pebble = light * 0.8 + sunny.b * 0.5, leaf = light * 0.72 + (relief.a - 0.5) * 0.7 + web * 0.25;
      float turf = edge(0.55, lies.b + (relief.a - 0.5) * 0.8 - (relief.r - 0.5) * 0.15) * (1.0 - stones), fine = fwidth(pebble), blade = fwidth(leaf);
      if (stones > 0.0) col = mix(col, threeTones(uTone, pebble, fine) * vec3(0.84, 0.84, 0.92), stones) + apart();
      if (turf > 0.0) col = mix(col, threeTones(uMoss, leaf, blade), turf) + apart();
      float bare = step(0.5, lies.g), stony = edge(0.38, lies.g + (relief.g - 0.5) * 0.35 - (relief.r - 0.5) * 0.08);
      vec4 rock = vec4(0.0);
      if (stony > 0.0) rock = crag(N, light + (relief.g - 0.5) * 0.34 + sunny.g * 0.8, web, 1.0);
      glow = sparks(vWorld * 1.9, vWorld) * bare;
      if (uGlow > 0.7) {
        glow = max(glow, colonies(vWorld * mix(0.8, 1.0, bare)) * NIGHT * mix(0.35, 0.6, bare));
        // Sand full of tiny lights that only shine when something swims over them.
        glow += SEA_FIRE * NIGHT * stirred(vWorld) * (0.3 + 1.6 * edge(0.55, texture(uRelief, q * 4.0).b));
      }
      col = mix(col, rock.rgb, stony);
      if (uGlow > 0.7) glow += alive(uGold[1], vWorld) * rock.w * stony + apart();
      // Less light reaches the sand around the foot of things.
      col *= mix(vec3(1.0), vec3(0.56, 0.58, 0.74), smoothstep(0.05, 1.0, lies.a + (relief.a - 0.5) * 0.2));
      float gap = max(0.0, uFish.y - vWorld.y);
      float d = distance(uFish.xz, vWorld.xz) + (relief.a - 0.5) * 0.25;
      col = mix(col, col * vec3(0.5, 0.5, 0.62), (1.0 - edge(0.65 + gap * 0.05, d)) * exp(-gap * 0.13) * 0.8);
    `,
  })
  // Displacement mapping: around the lens a finer sheet is lifted point by point by the relief, see groundAt() in bed.js.
  const close = new PlaneGeometry(NEAR * 2, NEAR * 2, NEAR * 8, NEAR * 8).rotateX(-Math.PI / 2)
  close.deleteAttribute('uv')
  sheet.mesh = Object.assign(new Mesh(close, look(/* glsl */ `
    p.xz += uFine.xy;
    p.y = groundAt(p.xz);
    vec2 k = vec2(1.0, 0.0);
    n = normalize(vec3(bedAt(p.xz - k.xy).r - bedAt(p.xz + k.xy).r, 2.0, bedAt(p.xz - k.yx).r - bedAt(p.xz + k.yx).r));
  `)), { frustumCulled: false, renderOrder: 0.9, userData: { noShade: true } })
  // The fine sheet follows in whole steps, so its points never slide over the ground. From high up nobody sees the relief.
  view.movers.push(() => {
    const { x, y, z } = view.at
    bed.uFine.value.set(Math.round(x), Math.round(z), sheet.allowed && y - floor(x, z) < NEAR ? 1 : 0)
    sheet.mesh.visible = bed.uFine.value.z > 0
  })
  // The wide sheet dips out of the way under the fine one.
  const group = tiles(g, look(`if (max(abs(p.x - uFine.x), abs(p.z - uFine.y)) < ${NEAR - 0.5} * uFine.z) p.y -= 1.0;`))
  return group.add(sheet.mesh)
}

// Turf sown by the graphics card: a box of tufts that wraps around the lens, always in the same spots, and each one looks at
// the bed to see how tall it grows where it stands. Only those that grow at all and are in sight are sent there.
const TUFTS = 2600, MOST = TUFTS * 2, BOX = 34, more = random(89)
let turf = null, tufts = TUFTS
export function lawn() {
  const g = new InstancedBufferGeometry(), blades = flat(clump(4, 0.17, () => ribbon(range(0.2, 0.42), 0.03, 2, 0.05)), 3, [0, 1, 2])
  Object.assign(g.attributes, blades.attributes)
  g.setIndex(blades.index)
  // Spread evenly, then a dice for the turn and one for how much turf it asks for. Those of the best level have dice of their own.
  g.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: MOST * 4 }, (_, i) => (i % 4 === 0 ? (i / 4) * 0.7548776662 : i % 4 === 1 ? Math.floor(i / 4) * 0.569840291 : i < TUFTS * 4 ? late() : more()) % 1), 4))
  turf = new Mesh(g, gouache({
    flex: 0.3, defines: { SOWN: '', DODGES: '' }, uniforms: bed,
    fixed: { uBody: tones('moss'), uTip: tones('lime'), uLit: { value: new Color('#5FE8A0') } },
    vertexHead: /* glsl */ `attribute vec4 aSeed; ${BED}
      mat4 sown() {
        vec2 at = (fract(aSeed.xy - cameraPosition.xz / ${BOX}.0 + 0.5) - 0.5) * ${BOX}.0 + cameraPosition.xz;
        vec4 lies = bedAt(at);
        float tall = smoothstep(aSeed.w * 0.8, aSeed.w * 0.8 + 0.3, lies.b) * smoothstep(${BOX / 2}.0, 9.0, distance(vec3(at.x, lies.r, at.y), cameraPosition)) * (0.7 + 0.7 * fract(aSeed.z * 7.0));
        float c = cos(aSeed.z * 6.28318) * tall, s = sin(aSeed.z * 6.28318) * tall;
        return mat4(c, 0.0, s, 0.0, 0.0, tall, 0.0, 0.0, -s, 0.0, c, 0.0, at.x, lies.r, at.y, 1.0);
      }`,
    paint: /* glsl */ `
      light += (vSeed - 0.5) * 0.24 + web * 0.35 + (vGrow - 0.5) * 0.35;
      col = mix(threeTones(uBody, light), threeTones(uTip, light), edge(0.6, vGrow * 0.7 + vSeed * 0.5));
      glow = alive(uLit, vWorld) * smoothstep(0.5, 1.0, vGrow) * 0.5;
    `,
  }))
  const own = g.attributes.aSeed, seeds = own.array.slice(), wide = SAND.x * 2 + 1
  view.movers.push(() => {
    const { x, y, z } = view.at, east = x / BOX - 0.5, north = z / BOX - 0.5, reach = (BOX / 2 + 2) ** 2
    let n = 0
    for (let i = 0; i < tufts * 4; i += 4) {
      const u = seeds[i] - east, v = seeds[i + 1] - north, a = (u - Math.floor(u) - 0.5) * BOX + x, b = (v - Math.floor(v) - 0.5) * BOX + z
      const c = ((clamp(Math.floor(b), SAND.z0, SAND.z1 - 1) - SAND.z0) * wide + clamp(Math.floor(a), -SAND.x, SAND.x - 1) + SAND.x) * 4, d = c + wide * 4
      if (Math.max(cover[c + TURF], cover[c + 4 + TURF], cover[d + TURF], cover[d + 4 + TURF]) <= seeds[i + 3] * 0.8) continue
      if ((a - x) ** 2 + (cover[c] - y) ** 2 + (b - z) ** 2 > reach || !view.sees(a, cover[c], b, 2)) continue
      for (let k = 0; k < 4; k++) own.array[n * 4 + k] = seeds[i + k]
      n++
    }
    g.instanceCount = n
    turf.visible = n > 0
    own.needsUpdate = true
  })
  return Object.assign(turf, { frustumCulled: false, name: 'turf', userData: { noShade: true } })
}
// How much of the ground each level of quality gets.
export function tend({ fine, specks }) {
  sheet.allowed = !!fine
  tufts = Math.round(TUFTS * specks)
}
