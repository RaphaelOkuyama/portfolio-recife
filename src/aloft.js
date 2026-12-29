// What stands over the sea while the dragon flies, see dragon.js: heaps of cloud, a mountain with snow on it far away, a gate in the water,
// cranes, petals in the wind, and the rainbow that a column of water leaves when it breaks.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, PlaneGeometry, Points, Quaternion, ShaderMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ADDS, dealt } from './glints.js'
import { block, common, wired } from './gouache.js'
import { ball, grid, part, V } from './shapes.js'
import { random, SURFACE } from './world.js'

const { lerp, smoothstep } = MathUtils, { PI, sin, cos, abs, max } = Math
export const own = (...hex) => ({ value: hex.map((c) => new Color(c)) })
const glsl = (v) => v.toFixed(4)

// Paint for what is far away in the air: it fades into the sky behind it, sooner when the lens is low. move may change the point p and the normal
// n, both in the world. paint gets N, dir, d and light, which comes from above and from the low sun, and sets col and glow.
const AIRED = /* glsl */ `
  vec3 aired(vec3 c, vec3 dir, float d) {
    float far = d * 0.0040 / (1.0 + 0.010 * max(0.0, cameraPosition.y - SURFACE));
    return mix(skyColor(normalize(vec3(dir.x, max(dir.y, 0.0), dir.z))), c, exp(-far * sqrt(far)));
  }`
const air = ({ uniforms = {}, head = '', move = '', paint, side = FrontSide }) => new ShaderMaterial({
  side, ...wired, uniforms: { ...wired.uniforms, ...uniforms },
  vertexShader: /* glsl */ `${block} attribute float aGrow, aPart; varying vec3 vObj, vWorld, vNormalW; varying float vGrow, vRaw, vDie; ${head}
    void main() {
      vec3 p = position, n = normal; vObj = position; vGrow = aGrow; vRaw = aPart; vDie = 0.0;
      #ifdef USE_INSTANCING
        vDie = fract(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.417);
        p = (instanceMatrix * vec4(p, 1.0)).xyz; n = mat3(instanceMatrix) * n;
      #endif
      p = (modelMatrix * vec4(p, 1.0)).xyz; n = mat3(modelMatrix) * n;
      ${move}
      vWorld = p; vNormalW = n; gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
    }`,
  fragmentShader: /* glsl */ `${common} ${AIRED} varying vec3 vObj, vWorld, vNormalW; varying float vGrow, vRaw, vDie; ${head.replace(/attribute[^;]*;/g, '')}
    void main() {
      vec3 N = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0), dir = vWorld - cameraPosition, col, glow = vec3(0.0);
      float d = length(dir), light = 0.5 + 0.5 * (0.62 * dot(N, uSun) + 0.38 * dot(N, SUN_AT)), kind = floor(vRaw + 0.5);
      dir /= d;
      ${paint}
      gl_FragColor = vec4((aired(col, dir, d) + glow) * (1.0 + paper()), signal(max(glow.r, max(glow.g, glow.b)), vWorld));
      #include <colorspace_fragment>
    }`,
})

// ——— Clouds. Round heaps on a flat foot, in flat tones, with torn edges.
function heap(seed) {
  const dice = random(seed), all = []
  for (let i = 0; i < 24; i++) {
    // Big ones in the middle, a crowd of small ones around and on top.
    const a = i * 2.4 + dice(), far = (i / 23) ** 0.75, r = lerp(4.2, 1.35, far) * (0.8 + 0.4 * dice())
    all.push(ball(r, cos(a) * far * 10, r * 0.4 + (1 - far) * 2.4 * dice() + (i % 3 ? 0 : 1.5 * (1 - far)), sin(a) * far * 5, 1, 0.94, 1, 12))
  }
  const g = mergeGeometries(all), { position: p, normal: n } = g.attributes, at = V(), out = V()
  g.deleteAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i)
    out.fromBufferAttribute(n, i)
    // Smaller heads of cauliflower on the big ones.
    at.addScaledVector(out, 0.55 * sin(at.x * 1.5 + seed) * sin(at.y * 1.7 + 1) * sin(at.z * 1.6 + 2) + 0.24 * sin(at.x * 4.7) * sin(at.y * 5.2) * sin(at.z * 4.9))
    if (at.y < 0) { out.y -= 1.2 * smoothstep(-at.y, 0, 1.4); at.y *= 0.16; n.setXYZ(i, ...out.normalize().toArray()) }
    p.setXYZ(i, ...at.toArray())
    g.attributes.aGrow.setX(i, smoothstep(at.y, -0.4, 7))
  }
  return part(0, g)
}
const CLOUD = /* glsl */ `
  float room = d - 9.0 - 5.0 * vDie, away = 1.0 - max(0.0, dot(N, -dir)), rag = noise(vWorld * 0.55) * 0.5 + noise(vWorld * 1.5) * 0.32 + noise(vWorld * 4.1) * 0.18;
  // Nobody flies into a wall, and an edge is a torn one.
  if (rag > 1.10 - 0.66 * smoothstep(0.66, 1.0, away) || rag > 0.25 + room * 0.09) discard;
  float toSun = max(0.0, dot(dir, SUN_AT)), l = 0.5 + 0.42 * N.y + 0.16 * dot(N, SUN_AT) + (rag - 0.5) * 0.44 + (noise(vWorld * 0.2) - 0.5) * 0.3;
  vec3 white = mix(uSky[0] * 1.3, mix(uSky[0], vec3(1.0, 0.99, 0.965), 0.82), smoothstep(0.1, 0.9, uSunny)), dusky = mix(white * 0.88, uSky[1], 0.44);
  col = mix(dusky, mix(dusky, white, 0.6), edge(0.40, l));
  col = mix(col, white * 1.03, 0.6 * edge(0.62, l) + 0.4 * smoothstep(0.45, 0.95, l));
  // The sun behind lines it with light, and its foot melts into the air.
  col += (vec3(1.0, 0.84, 0.58) * uSunny + vec3(0.05, 0.07, 0.13)) * smoothstep(0.55, 0.95, away) * (0.06 + 0.5 * toSun * toSun);
  col = mix(skyColor(dir), col, smoothstep(-0.02, 0.34, vGrow + (rag - 0.5) * 0.30));`

// ——— The gate, for whoever comes in from the sea.
const WOOD = { uWood: own('#6E1B12', '#CF3A22', '#FF8354'), uRoof: own('#14161F', '#2F3648', '#7F8CA3'), uStraw: own('#6B4A1E', '#C79A4C', '#F6DE9C'), uGold: own('#5E3410', '#D0922C', '#FFE9A0') }
function gate() {
  const all = [], pillar = (x, z, r, tall, lean = 0) => all.push(part(0, grid(10, 18, (u, v) => { const y = lerp(-3, tall, u), a = v * PI * 2, w = r * (1.06 - 0.14 * u) * (1 + 0.10 * Math.exp(-((y - 0.6) ** 2))); return V(x - Math.sign(x) * lean * max(0, y) + sin(a) * w, y, z + cos(a) * w) })))
  // A beam from side to side: how high its middle is, how much its ends rise, and how it is cut.
  const beam = (kind, half, y, rise, tall, deep, z = 0, cut = 0) => all.push(part(kind, grid(24, 4, (u, v) => {
    const x = (u * 2 - 1), k = Math.floor(v * 4 + 0.01) % 4, up = k === 1 || k === 2 ? 1 : 0, back = k > 1 ? 1 : -1
    return V(x * (half + cut * up), y + rise * abs(x) ** 2.6 + up * tall, z + back * deep * (1 + 0.22 * up * (kind === 1 ? 1 : 0)) / 2)
  })))
  for (const s of [-1, 1]) {
    pillar(s * 9, 0, 1.0, 19.6, 0.035)
    for (const z of [-5.2, 5.2]) { pillar(s * 9, z, 0.55, 9); all.push(part(1, ball(0.72, s * 9, 9.1, z, 1, 0.5, 1, 12))) }
    for (const y of [3.6, 7.6]) all.push(part(0, grid(2, 4, (u, v) => V(s * 9 + (v === 0 || v === 0.75 ? -0.28 : 0.28), y + (v < 0.5 ? 0 : 0.7), lerp(-6.4, 6.4, u)))))
  }
  beam(0, 12.2, 15.2, 0, 1.1, 0.8)
  beam(0, 13.4, 19.3, 1.0, 1.0, 1.5, 0, 0.35)
  beam(0, 14.4, 20.3, 1.25, 0.8, 1.9, 0, 0.5)
  beam(1, 15.2, 21.1, 1.4, 0.55, 2.7, 0, 0.2)
  all.push(part(4, grid(4, 4, (u, v) => V((v === 0 || v === 0.75 ? -1 : 1) * 1.15, lerp(16.3, 19.3, u), 0) .setZ(v < 0.5 ? -0.5 : 0.5))))
  // A rope of straw as thick as a man, and paper that hangs from it in zigzags.
  const sag = (x) => 14.6 - 2.5 * (1 - (x / 8.4) ** 2)
  all.push(part(2, grid(90, 10, (u, v) => { const x = lerp(-8.4, 8.4, u), a = v * PI * 2, r = (0.16 + 0.42 * (1 - (x / 8.4) ** 2)) * (1 + 0.16 * sin(a * 2 + x * 5)); return V(x, sag(x) + cos(a) * r, sin(a) * r) })))
  for (const x of [-5.6, -2, 2, 5.6]) for (let k = 0; k < 4; k++) all.push(part(3, grid(1, 1, (u, v) => V(x + (k % 2 ? 0.34 : -0.1) + (v - 0.5) * 0.85 + u * (k % 2 ? -0.24 : 0.24), sag(x) - 0.4 - (k + u) * 0.62, 0.03 * k), false, (u) => (k + u) / 4)))
  const g = mergeGeometries(all)
  return g
}
const GATE = /* glsl */ `
  float grain = noise(vObj * vec3(1.6, 0.35, 1.6)) * 0.6 + noise(vObj * vec3(6.0, 1.1, 6.0)) * 0.4, high = vWorld.y - SURFACE;
  float l = light + (grain - 0.5) * 0.34;
  if (kind < 0.5) col = threeTones(uWood, l);
  else if (kind < 1.5) col = threeTones(uRoof, l);
  else if (kind < 2.5) col = threeTones(uStraw, l + 0.25 * sin(vObj.x * 5.0 + atan(vObj.z, vObj.y) * 2.0));
  else if (kind < 3.5) col = mix(vec3(0.80, 0.84, 0.90), vec3(1.0, 0.99, 0.95), edge(0.5, l));
  else col = threeTones(uGold, l);
  // The sea has eaten at its feet: black and wet where the waves reach, green above, white water around.
  if (kind < 0.5) {
    col = mix(col, vec3(0.10, 0.22, 0.17) * (0.6 + 0.8 * l), edge(0.0, 2.3 + (grain - 0.5) * 2.6 - high) * 0.85);
    col = mix(col, vec3(0.93, 1.0, 0.98) * mix(0.5, 1.0, uSunny), edge(0.0, 0.55 + 0.35 * sin(uTime * 1.4 + vObj.x) + (grain - 0.5) * 1.6 - high));
  }
  float away = 1.0 - max(0.0, dot(N, -dir)), toSun = max(0.0, dot(dir, SUN_AT));
  col = mix(col, col * uTint * 1.05, 0.7) * mix(0.55, 1.0, smoothstep(0.1, 0.8, uSunny));
  col += vec3(1.0, 0.70, 0.36) * uSunny * edge(0.66, away + (grain - 0.5) * 0.3) * (0.08 + 0.5 * toSun);`

// ——— Cranes, white with black at the ends of their wings and red on the head.
function crane() {
  const body = grid(18, 8, (u, v) => {
    const z = lerp(1.25, -0.75, u), a = v * PI * 2, r = u < 0.4 ? lerp(0.02, 0.05, smoothstep(u, 0, 0.12)) + 0.05 * smoothstep(u, 0.3, 0.4) : 0.15 * Math.sqrt(max(0.004, 1 - ((u - 0.62) / 0.4) ** 2))
    return V(sin(a) * r, cos(a) * r * 1.1 + 0.05 * sin(u * 5), z)
  }), legs = [1, -1].map((s) => grid(4, 4, (u, v) => { const a = v * PI * 2; return V(s * 0.04 + sin(a) * 0.014, -0.03 + cos(a) * 0.014, lerp(-0.6, -1.35, u)) }))
  const wings = [1, -1].map((s) => grid(12, 5, (u, v) => {
    const deep = lerp(0.46, 0.34, u) * Math.sqrt(max(0.02, 1 - (u * 0.99) ** 5)), notch = u > 0.6 ? 0.10 * abs(sin(u * 31)) * v : 0
    return V(s * (0.10 + u * 1.25), 0.06 + 0.05 * sin(v * PI), 0.22 - 0.30 * u * u + 0.12 * sin(u * PI) - v * (deep - notch))
  }, false, (u) => u))
  return mergeGeometries([part(0, body), ...legs.map((l) => part(2, l)), ...wings.map((w) => part(1, w))])
}

export function createAloft({ specks }) {
  const group = new Group(), dice = random(808), u = { uBow: { value: 0 }, uWind: { value: 0 } }, m = new Matrix4(), q = new Quaternion(), up = V(0, 1, 0)
  // [right, high, toward the sun, size] from where the column stood.
  const SPOTS = [
    [-34, 27, 128, 1.7], [30, 30, 146, 2], [-16, 39, 196, 1.9], [24, 36, 214, 1.5], [-44, 34, 236, 2.6], [58, 32, 268, 2.8], [6, 33, 292, 2.3], [-88, 38, 190, 3], [104, 36, 196, 2.7], [92, 40, 108, 2.2], [-74, 30, 74, 2], [70, 44, 40, 1.7],
    [-52, 40, 6, 1.9], [56, 52, -104, 3.1], [-26, 34, -96, 2.4], [18, 44, -128, 2.8], [92, 34, -34, 2.4], [-104, 42, -60, 2.8], [-60, 36, 330, 3.4], [66, 34, 350, 3.6], [150, 40, 280, 3.8], [-150, 42, 270, 3.8],
  ]
  const clouds = [811, 812, 813].map((seed, k) => {
    const mine = SPOTS.filter((_, i) => i % 3 === k), mesh = Object.assign(new InstancedMesh(heap(seed), air({ paint: CLOUD }), mine.length), { frustumCulled: false })
    mine.forEach(([x, y, z, size], i) => mesh.setMatrixAt(i, m.compose(V(-x, y, z), q.setFromAxisAngle(up, dice() * 6.3), V(size * 1.15, size, size))))
    return mesh
  })
  const torii = new Mesh(gate(), air({ uniforms: WOOD, head: 'uniform vec3 uWood[3], uRoof[3], uStraw[3], uGold[3];', side: DoubleSide, paint: GATE, move: 'if (aPart == 3.0) p += vec3(0.12, 0.0, 0.5) * aGrow * aGrow * sin(uTime * 2.6 + position.x);' }))
  torii.position.set(0, 0, 120)
  // Everything that has its place is set in the directions of the picture: x to the left, z toward the sun.
  const placed = new Group().add(...clouds, torii)

  // The mountain: a sheet always as far away, with its foot on the horizon, cut out along its slopes. The backdrop of the sky is at 400 metres.
  const FAR = 372, fuji = Object.assign(new Mesh(new PlaneGeometry(620, 150), new ShaderMaterial({
    ...wired, vertexShader: `${block} varying vec2 vAt; varying vec3 vWorld; void main() { vAt = vec2(position.x, position.y + 75.0); vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * (viewMatrix * vec4(vWorld, 1.0)); }`,
    fragmentShader: /* glsl */ `${common} varying vec2 vAt; varying vec3 vWorld;
      void main() {
        float x = abs(vAt.x + 6.0 * sin(vAt.y * 0.03)), rough = noise(vec3(vAt * 0.09, 1.0)) * 0.6 + noise(vec3(vAt * 0.3, 4.0)) * 0.4;
        // Straight near the top, wide at the foot, and flat where it once blew its head off.
        float slope = 118.0 * exp(-max(0.0, x - 9.0) / 74.0) + 1.6 * sin(vAt.x * 0.7) * smoothstep(14.0, 4.0, x) + (rough - 0.5) * 3.0;
        if (vAt.y > min(slope, 117.0)) discard;
        vec3 dir = normalize(vWorld - cameraPosition), sky = skyColor(normalize(vec3(dir.x, max(dir.y, 0.012), dir.z)));
        float gully = noise(vec3(vAt.x * 0.16 + vAt.y * 0.05 * sign(vAt.x), vAt.y * 0.03, 7.0)), lit = 0.5 - 0.5 * sign(vAt.x) * smoothstep(0.0, 26.0, x) + (gully - 0.5) * 0.9;
        vec3 rock = mix(mix(uSky[1], vec3(0.16, 0.24, 0.42), 0.62), mix(uSky[0], vec3(0.32, 0.42, 0.60), 0.62), edge(0.55, lit)) * mix(0.55, 1.0, uSunny);
        vec3 snow = mix(mix(uSky[1], vec3(0.72, 0.80, 0.94), 0.6), mix(uSky[0], vec3(1.0, 0.99, 0.97), 0.78), edge(0.45, lit)) * mix(0.62, 1.0, uSunny);
        // Snow runs down the gullies in tongues.
        vec3 c = mix(rock, snow, edge(0.0, vAt.y - 78.0 + (abs(fract(vAt.x * 0.055 + gully * 1.4) - 0.5) - 0.25) * 62.0 + (rough - 0.5) * 16.0));
        // Its foot stands in the haze.
        gl_FragColor = vec4(mix(sky, c, 0.92 * smoothstep(6.0, 64.0, vAt.y)) * (1.0 + paper()), signal(0.0, vWorld));
        #include <colorspace_fragment>
      }`,
  })), { frustumCulled: false })

  // They fly in a wedge, each a little out of step with the next.
  const cranes = Object.assign(new InstancedMesh(crane(), air({ side: DoubleSide, uniforms: { uFlock: { value: V() }, uAlong: { value: V(0, 0, 1) } }, head: 'uniform vec3 uFlock, uAlong;', move: /* glsl */ `
      // Every matrix holds only the place in the wedge: the flock turns as one.
      float die = instanceMatrix[3].y, beat = uTime * 4.4 + die * 9.0; vec3 q3 = position, side = normalize(cross(vec3(0.0, 1.0, 0.0), uAlong));
      float span = abs(q3.x), stroke = sin(beat - span * 0.9) * 0.42 + 0.16;
      if (aPart == 1.0) { q3.y += span * stroke; q3.x *= 1.0 - 0.18 * abs(stroke) * span; n = normalize(vec3(-sign(q3.x) * stroke, 1.0, 0.1)); } else { q3.y -= 0.06 * sin(beat); n = normal; }
      q3 *= 2.1;
      vec3 seat = vec3(instanceMatrix[3].x + 0.5 * sin(uTime * 0.7 + die * 20.0), 1.4 * sin(uTime * 0.5 + die * 31.0) + die * 1.5, instanceMatrix[3].z + 0.7 * sin(uTime * 0.6 + die * 13.0));
      q3 += seat; p = uFlock + side * q3.x + vec3(0.0, q3.y, 0.0) + uAlong * q3.z; n = side * n.x + vec3(0.0, n.y, 0.0) + uAlong * n.z;`, paint: /* glsl */ `
      col = mix(mix(uSky[1], vec3(0.70, 0.78, 0.90), 0.6), vec3(1.0, 0.99, 0.96), edge(0.46, light)) * mix(0.6, 1.0, uSunny);
      if (kind > 1.5 || (kind > 0.5 && vGrow > 0.70 + 0.2 * step(0.0, vObj.z + 0.16)) || (kind < 0.5 && vObj.z > 0.55 && vObj.z < 1.02 && vObj.y < 0.06)) col *= vec3(0.13, 0.14, 0.18);
      if (kind < 0.5 && vObj.z > 1.02 && vObj.z < 1.14 && vObj.y > 0.03) col = vec3(0.86, 0.14, 0.12);
      col += vec3(1.0, 0.8, 0.5) * uSunny * 0.35 * max(0.0, dot(dir, SUN_AT)) * step(0.5, kind) * step(kind, 1.5);` }), 13), { frustumCulled: false })
  for (let i = 0; i < 13; i++) { const row = Math.ceil(i / 2), s = i % 2 ? 1 : -1; cranes.setMatrixAt(i, m.makeTranslation(s * row * 2.7 + dice() * 0.8, dice(), -row * 2.4 - dice())) }

  // Petals of a cherry tree nobody can see, in a box of air that goes with the lens.
  const PETALS = 420, petals = new BufferGeometry()
  petals.setAttribute('position', new Float32BufferAttribute(new Float32Array(PETALS * 3), 3))
  petals.setAttribute('aSeed', new Float32BufferAttribute(dealt(PETALS, 809), 4))
  const blossom = Object.assign(new Points(petals, new ShaderMaterial({
    ...wired, uniforms: { ...wired.uniforms, ...u },
    vertexShader: /* glsl */ `${block} attribute vec4 aSeed; uniform float uWind; varying vec3 vWorld; varying vec4 vTurn;
      void main() {
        vec3 wide = vec3(44.0, 26.0, 44.0), drift = vec3(1.7, -0.55, -2.2) * uTime + vec3(sin(uTime * 1.1 + aSeed.w * 40.0), 0.5 * sin(uTime * 1.7 + aSeed.x * 40.0), cos(uTime * 0.9 + aSeed.y * 40.0)) * 0.7;
        vec3 p = cameraPosition + (fract(aSeed.xyz + (drift - cameraPosition) / wide) - 0.5) * wide;
        float a = uTime * (1.4 + 2.4 * aSeed.w) + aSeed.x * 40.0, far = distance(p, cameraPosition);
        vTurn = vec4(cos(a * 0.7), sin(a * 0.7), 0.28 + 0.72 * abs(sin(a)), aSeed.y); vWorld = p;
        gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
        gl_PointSize = p.y < SURFACE + 0.3 || aSeed.w > uWind || far < 1.6 ? 0.0 : clamp(uScale * (0.10 + 0.07 * aSeed.z) / gl_Position.w, 2.0, 60.0) * smoothstep(21.0, 15.0, far);
        if (gl_PointSize < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`.replace('SURFACE', glsl(SURFACE)),
    fragmentShader: /* glsl */ `${common} varying vec3 vWorld; varying vec4 vTurn;
      void main() {
        vec2 at = gl_PointCoord * 2.0 - 1.0; at = vec2(dot(at, vTurn.xy), dot(at, vec2(-vTurn.y, vTurn.x)) / vTurn.z);
        // Round at the root, cut in at the tip.
        float r = length(at), tip = 0.86 - 0.34 * smoothstep(0.5, 0.0, abs(at.y)) * step(0.0, at.x);
        if (r > tip) discard;
        vec3 c = mix(vec3(0.98, 0.52, 0.66), vec3(1.0, 0.88, 0.92), smoothstep(-0.7, 0.5, at.x + (vTurn.w - 0.5) * 0.5) * vTurn.z);
        gl_FragColor = vec4(c * mix(0.42, 1.0, smoothstep(0.1, 0.9, uSunny)), signal(0.0, vWorld));
        #include <colorspace_fragment>
      }`,
  })), { frustumCulled: false })

  // Opposite the sun, as wide as a rainbow is.
  const bow = Object.assign(new Mesh(new PlaneGeometry(2, 2, 60, 1), new ShaderMaterial({
    ...ADDS, ...wired, uniforms: { ...wired.uniforms, ...u },
    vertexShader: /* glsl */ `${block} varying vec2 vAt; void main() {
      float a = position.x * 1.9, r = mix(0.80, 0.93, uv.y); vec3 on = -SUN_AT, side = normalize(cross(on, vec3(0.0, 1.0, 0.0))), high = cross(side, on);
      vec3 way = (on + (side * sin(a) + high * cos(a)) * r) * 330.0;
      // The drops that throw it back are nearer than the clouds, so none of them hides it.
      vAt = vec2(cameraPosition.y + way.y - SURFACE, uv.y); gl_Position = projectionMatrix * (viewMatrix * vec4(cameraPosition + way * 0.15, 1.0)); }`.replace('SUN_AT', 'normalize(vec3(-0.42, 0.2, 1.0))').replace('SURFACE', glsl(SURFACE)),
    fragmentShader: /* glsl */ `${common} uniform float uBow; varying vec2 vAt; void main() {
      float t = vAt.y; vec3 c = clamp(vec3(1.7 - abs(t - 0.80) * 5.0, 1.45 - abs(t - 0.52) * 5.0, 1.5 - abs(t - 0.24) * 5.0), 0.0, 1.0);
      gl_FragColor = vec4(c * uBow * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t) * smoothstep(-2.0, 50.0, vAt.x) * (0.20 * uSunny + 0.03), 0.0);
      #include <colorspace_fragment>
    }`,
  })), { frustumCulled: false, renderOrder: 18 })
  fuji.scale.setScalar(0.7)
  group.add(placed, fuji, cranes, blossom, bow)

  const way = V()
  return {
    group, gate: torii.position,
    // at: where the column stood. yaw: which way the sun is from there.
    place(at, yaw) { placed.position.set(at.x, SURFACE, at.z); placed.rotation.y = yaw },
    // flock: where the cranes are and which way they fly. bow, wind: how much there is of the rainbow and of petals, from 0 to 1.
    update(camera, { flock, along, bow: much, wind }) {
      fuji.position.set(camera.position.x + sin(-0.93) * FAR, camera.position.y + 48, camera.position.z + cos(-0.93) * FAR)
      fuji.rotation.y = -0.93 + PI
      cranes.visible = !!flock
      if (flock) { cranes.material.uniforms.uFlock.value.copy(flock); cranes.material.uniforms.uAlong.value.copy(way.copy(along).setY(0).normalize()) }
      u.uBow.value = much
      u.uWind.value = wind * Math.min(1, 0.4 + 0.6 * specks())
      bow.visible = much > 0.01
      blossom.visible = wind > 0
    },
  }
}
