import { Color, Data3DTexture, DataTexture, DoubleSide, LinearFilter, MathUtils, Matrix4, Mesh, RedFormat, RepeatWrapping, RGFormat, ShaderMaterial, Sphere, UniformsGroup, Vector2, Vector3, Vector4 } from 'three'
import { LANTERN } from './anatomy.js'
import { BONES, cave, caveRing, chimneys, current, EDGE, floor, gems, inShip, MACHINE, NAME_Z, random, SHIP, ship, START, SURFACE, TEMPLE, templeLamps, VOLCANO } from './world.js'

export const PALETTE = {
  purple: ['#4A1C74', '#8E3FA8', '#C07AD6'],
  yellow: ['#DB8412', '#FFC21A', '#FFE873'],
  sand: ['#A08C82', '#DCC9AC', '#F3EAD3'],
  rock: ['#1F3F5C', '#3E6E7C', '#7FB5A0'],
  coral: ['#A93240', '#F2603F', '#FF9A73'],
  peach: ['#E0805F', '#FFC3A1', '#FFE6D3'],
  anemone: ['#C9627F', '#F59BB0', '#FFD3DA'],
  foam: ['#A8C9BE', '#E4F4EA', '#FFFFFF'],
  wine: ['#4F1838', '#93304F', '#CF5C6B'],
  moss: ['#1F5648', '#3F8F62', '#8CC67E'],
  lagoon: ['#136478', '#2FA9B0', '#8FE0CF'],
  kelp: ['#2C4A2C', '#7B8E36', '#D8CC68'],
  shell: ['#5A3428', '#A5653F', '#DDA273'],
  skin: ['#2A6463', '#6DB09E', '#CFE9D2'],
  whale: ['#16324F', '#2F5B7A', '#6E9DB0'],
  wood: ['#3B2733', '#80573F', '#C4925F'],
  jelly: ['#7FA8C9', '#CFE6F2', '#FFFFFF'],
  lime: ['#4C8A3C', '#97CC5E', '#DDF3A2'],
  ruby: ['#6E1733', '#C8324A', '#F77E6E'],
  azure: ['#123C8C', '#2F74D0', '#8DBBF0'],
  stone: ['#46586B', '#7D92A3', '#C3D0D6'],
  ink: ['#10192B', '#22304A', '#48597A'],
  iron: ['#171E28', '#3B4652', '#8E9BA4'],
  flesh: ['#33272A', '#AD7A5A', '#F2CDA2'],
  beard: ['#263B49', '#7E98A0', '#E6EEE8'],
  bronze: ['#3A2410', '#A06A22', '#FFD987'],
  murex: ['#1E0B33', '#6A2470', '#C98AC4'],
  mauve: ['#4B2B66', '#A56CB4', '#EBC4E4'],
  mint: ['#2FA57C', '#7DF0BF', '#EFFFF6'],
  hide: ['#0B0C10', '#2F2725', '#7C6455'],
  bars: ['#050609', '#17171C', '#3E3638'],
  lips: ['#1C0F12', '#54302F', '#9A6A5C'],
  gullet: ['#24060F', '#75202F', '#C86A68'],
  belly: ['#24060F', '#81232F', '#DB7A70'],
  horn: ['#3C282B', '#8E6B5F', '#DDBDA2'],
  slate: ['#26304F', '#616E8C', '#CDC3B6'],
  dusk: ['#141F4C', '#2F5288', '#7FA9C6'],
  turf: ['#17474A', '#3F8462', '#A3C77C'],
  rosy: ['#64304F', '#B26784', '#F0BDBD'],
  rust: ['#74332C', '#C76A44', '#F4B587'],
  jade: ['#17595C', '#4FB59C', '#C4F3DA'],
  plankton: '#B9F5D0',
}

export const tones = (name) => ({ value: PALETTE[name].map((c) => new Color(c)) })
export const WAKES = 5
// Half width, half height and depth of the picture the shadows are read from.
export const SHADE = { x: EDGE.rx, y: EDGE.rz, deep: 340 }
// Half the width of the picture of what swims around the lens, and its depth.
export const PASSING = { wide: 26, deep: 120 }

// Random values on a 64-step lattice that repeats; the shaders blend between them.
function lattice() {
  const rand = random(11), N = 64
  const map = new Data3DTexture(Uint8Array.from({ length: N ** 3 }, () => rand() * 256), N, N, N)
  map.format = RedFormat
  map.minFilter = map.magFilter = LinearFilter
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping
  map.needsUpdate = true
  return map
}

// Cells packed like polyps, scales or pebbles. Red: how far a point is from the middle of its cell. Green: a number of the cell's own.
function honeycomb() {
  const C = 8, K = 4, N = C * K, rand = random(37), near = new Float32Array(N ** 3).fill(1), out = new Uint8Array(N ** 3 * 2).fill(255)
  for (let c = 0; c < N; c += K) for (let b = 0; b < N; b += K) for (let a = 0; a < N; a += K) {
    const x = a + (0.15 + rand() * 0.7) * K, y = b + (0.15 + rand() * 0.7) * K, z = c + (0.15 + rand() * 0.7) * K, own = rand() * 255
    for (let k = Math.ceil(z - K); k < z + K; k++) for (let j = Math.ceil(y - K); j < y + K; j++) {
      const row = ((k & (N - 1)) * N + (j & (N - 1))) * N, yz = (j - y) * (j - y) + (k - z) * (k - z)
      for (let i = Math.ceil(x - K); i < x + K; i++) {
        const at = row + (i & (N - 1)), d = ((i - x) * (i - x) + yz) / (K * K)
        if (d < near[at]) { near[at] = d; out[at * 2] = Math.sqrt(d) * 255; out[at * 2 + 1] = own }
      }
    }
  }
  const map = new Data3DTexture(out, N, N, N)
  map.format = RGFormat
  map.minFilter = map.magFilter = LinearFilter
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping
  map.needsUpdate = true
  return map
}
// What only reaches a little way, and which columns of the bay it reaches, 4 by 4 units each. x: the cave, y: a lamp or a fire,
// z: a jellyfish, w: the fish. Most points of a picture have none of them near, and one look tells.
const COLUMN = 4, WEST = -128, NORTH = -96, ACROSS = 64, DOWN = 96
const nearby = new DataTexture(new Uint8Array(ACROSS * DOWN * 4), ACROSS, DOWN)
nearby.needsUpdate = true
function mark(channel, x, z, reach) {
  for (let j = Math.max(0, Math.floor((z - reach - NORTH) / COLUMN)); j < DOWN && j * COLUMN + NORTH < z + reach; j++) {
    for (let i = Math.max(0, Math.floor((x - reach - WEST) / COLUMN)); i < ACROSS && i * COLUMN + WEST < x + reach; i++) {
      const west = i * COLUMN + WEST, north = j * COLUMN + NORTH
      if (Math.hypot(Math.max(west - x, x - west - COLUMN, 0), Math.max(north - z, z - north - COLUMN, 0)) < reach) nearby.image.data[(j * ACROSS + i) * 4 + channel] = 255
    }
  }
}
// The jellyfish and the fish move: their columns are marked anew once one of them is a unit away from where it was. Call it before each picture.
const marked = Array.from({ length: 5 }, () => new Vector2(1e6, 1e6))
export function lookAround() {
  const { uJelly, uFish } = shared, { data } = nearby.image
  let still = true
  marked.forEach((was, i) => {
    const { x, z, w = 1 } = uJelly.value[i] ?? uFish.value, at = w > 0 ? x : 1e6
    if (Math.abs(at - was.x) + Math.abs(z - was.y) > 1) { was.set(at, z); still = false }
  })
  if (still) return
  for (let i = 0; i < data.length; i += 4) data[i + 2] = data[i + 3] = 0
  marked.forEach((at, i) => (i < 4 ? mark(2, at.x, at.y, 10.5) : mark(3, at.x, at.y, 10.2)))
  nearby.needsUpdate = true
}
// For the few that ask for them: `uniforms: celled`, and CELLS in the head.
export const celled = { uCells: { value: honeycomb() } }
export const CELLS = 'uniform highp sampler3D uCells; vec2 cells(vec3 x) { return textureLod(uCells, x / 8.0, 0.0).rg; }\n'

// Shared by reference: updating one value updates every material.
export const shared = {
  uTime: { value: 0 },
  uNoise: { value: lattice() },
  uSun: { value: new Vector3(0.45, 0.85, 0.3).normalize() },
  uWater: tones('lagoon'),
  uSky: { value: [new Color(), new Color()] },
  uTint: { value: new Color() },
  uSunny: { value: 1 },
  uGlow: { value: 1 },
  uScale: { value: 1 },
  uSway: { value: 1 },
  uFish: { value: START.clone() },
  uWake: { value: Array.from({ length: WAKES }, () => new Vector4()) },
  uStirred: { value: 9 }, // how far around the fish its wakes reach
  uRay: { value: new Vector4(0, 999, 0, 0) }, // position of the ray and its heading
  uRayTurn: { value: new Vector2(1, 0) }, // cosine and sine of that heading
  uWeb: { value: null }, // the web of light under the waves, painted once per frame, see light.js
  uVeil: { value: null }, // the open water behind each spot of the picture, painted once per frame, see light.js
  uTooth: { value: null }, // the tooth of the paper, painted when the size of the picture changes, see light.js
  uPixel: { value: new Vector2(1, 1) }, // one over the size of the picture, in points
  uInCave: { value: 0 }, // caveDark of the lens
  uShade: { value: null }, // the reef's depth seen from the sun, see light.js
  uBlocks: { value: null }, // the same in blocks: the nearest and the farthest depth around each
  uShadeAt: { value: new Matrix4() },
  uRich: { value: 0 }, // 1 on the best level of quality, for what only a strong graphics card can do
  uPassing: { value: null }, // there, the depth of whatever swims around the lens, seen from the sun
  uPassingAt: { value: new Matrix4() },
  uNearby: { value: nearby }, // what is near enough to matter in each column of the bay
  uSplash: { value: new Vector4(0, 0, 99, 1) }, // where something last crossed the surface (x, z), how long ago, and its size: 1 for the fish
  uTide: { value: new Vector2() }, // push of the swell right now, the same for plants, specks and animals
  uCarried: { value: new Vector2() }, // how far the swell has carried loose things
  uJelly: { value: Array.from({ length: 4 }, () => new Vector4(0, 999, 0, 0)) }, // nearest jellyfish and how much they light
  uBeam: { value: new Vector3(0, -1, 0) }, // where the shafts of light fall; uSun stays still because the shadows are baked from it
  uStorm: { value: 0 },
  uFlash: { value: 0 },
  uMurk: { value: 0 }, // 1 while the only light in the sea is the one the anglerfish carries
  uLure: { value: new Vector4(0, 999, 0, 0) }, // where that light is and how strong
  uBlaze: { value: new Vector4() }, // instead of the lure, a light that fills the deep: its colour, and w how far it reaches, see shows.js
  uHaze: { value: new Vector3() }, // the colour of the water that light shines through
  uGloom: { value: new Vector3() }, // and what is left of the colours where it does not reach
  uBirth: { value: new Vector4() }, // the night the corals spawn: a wave of light that runs over them, where it began and how far it is
  uMask: { value: 0 }, // 1 while alpha carries the glow for the bloom and the distance for the light in the water, see signal()
  uPlankton: { value: new Color(PALETTE.plankton) },

}

// All of it except the pictures travels in one block, sent once per picture instead of once per material.
const { uNoise, uWeb, uVeil, uTooth, uShade, uBlocks, uPassing, uNearby, uSun: _sun, uPlankton: _plankton, ...rest } = shared
const kind = (v) => (typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector4 ? 'vec4' : v.isMatrix4 ? 'mat4' : 'vec3')
const SMALL = ['float', 'vec2', 'vec3', 'vec4', 'mat4']
// Numbers first: three.js packs a number after a vec3 differently from the GPU.
const packed = Object.entries(rest).sort(([, a], [, b]) => Array.isArray(a.value) - Array.isArray(b.value) || SMALL.indexOf(kind([a.value].flat()[0])) - SMALL.indexOf(kind([b.value].flat()[0])))
const seaBlock = new UniformsGroup().setName('Sea')
for (const [, uniform] of packed) seaBlock.add(uniform)
export const block = `layout(std140) uniform Sea {\n${packed.map(([name, { value }]) => `highp ${kind([value].flat()[0])} ${name}${Array.isArray(value) ? `[${value.length}]` : ''};`).join('\n')}\n};`
// What every material that uses the block needs.
export const wired = { uniforms: { uNoise, uWeb, uVeil, uTooth, uShade, uBlocks, uPassing, uNearby }, uniformsGroups: [seaBlock] }

// The finish of a fish seen up close: dark back and pale belly, scales, gill cover, rays in the fins and a cold sheen
// where the body turns away. q: the point on a fish one unit long that looks toward +z. fin: 1 on the fins.
export const FISHY = /* glsl */ `
  vec3 fishy(vec3 c, vec3 q, vec3 N, float fin, vec3 world) {
    vec3 eye = cameraPosition - world;
    float d = length(eye), near = smoothstep(26.0, 9.0, d);
    c *= mix(1.1, 0.84, smoothstep(-0.12, 0.2, q.y) * (1.0 - fin));
    if (near <= 0.0) return c;
    vec2 g = vec2(q.z * 24.0, q.y * 24.0);
    g.x += 0.5 * mod(floor(g.y), 2.0);
    float scale = edge(0.40, length((fract(g) - vec2(0.62, 0.5)) * vec2(0.8, 1.0))) * step(q.z, 0.2);
    float gill = 1.0 - edge(0.009, abs(length((q.zy - vec2(0.36, 0.0)) * vec2(1.0, 0.8)) - 0.17) + step(0.24, q.z));
    // Rays fan out from the root of the tail and of the side fins, and stand side by side along the back.
    float ray = q.z < -0.3 ? atan(q.y, -0.2 - q.z) * 5.5 : abs(q.x) > 0.056 ? atan(q.y + 0.03, 0.18 - q.z) * 5.5 : (q.z + abs(q.y) * 0.45) * 22.0;
    ray = 1.0 - edge(0.13, abs(fract(ray) - 0.5));
    c *= 1.0 - near * mix(max(scale * 0.13, gill * 0.3), ray * 0.24, fin);
    float turned = 1.0 - abs(dot(N, eye / d));
    return c + near * (1.0 - fin) * edge(0.5, turned + N.y * 0.25) * (0.05 + 0.05 * cos(vec3(3.0, 0.6, 0.0) + q.z * 7.0));
  }
  // A small mouth on the snout, and an eye painted on the skin of those too small to have one of their own.
  vec3 mouth(vec3 c, vec3 q) {
    float s = 0.5 - q.z, line = edge(0.0045, abs(q.y + 0.008 + s * 0.75 - s * s * 9.0));
    return c * (1.0 - 0.65 * (1.0 - line) * step(s, 0.06));
  }
  vec3 eyed(vec3 c, vec3 q) {
    float d = length(q.zy - vec2(0.33, 0.045));
    c = mix(vec3(0.012, 0.006, 0.035), mix(vec3(1.0, 0.98, 0.92), c, edge(0.052, d)), edge(0.036, d));
    return mix(vec3(1.0), c, edge(0.012, length(q.zy - vec2(0.343, 0.06))));
  }
`

// Pieces of one shape that are painted apart: each vertex carries the number of its own, vPart in the paint. See piece in shapes.js.
export const PART = { vertexHead: 'attribute float aPart; varying float vRaw;', move: 'vRaw = aPart;' }
export const PART_IN = 'varying float vRaw;\n#define vPart floor(vRaw + 0.5)\n'
// Three tones without edges, for what is looked at from close by.
export const SOFT = 'vec3 soft3(vec3 t[3], float l) { return mix(mix(t[0] * 0.55, t[1], smoothstep(0.08, 0.55, l)), t[2], smoothstep(0.5, 1.0, l)); }'
// The same three with a crisp edge halfway, like a brush that ran out of water.
export const WASHES = 'vec3 washes(vec3 t[3], float l) { return mix(mix(t[0], t[1], 0.5 * edge(0.42, l) + 0.5 * smoothstep(0.10, 0.66, l)), t[2], 0.5 * edge(0.80, l) + 0.5 * smoothstep(0.52, 1.06, l)); }\n'
// Old white stone, veined and overgrown. damp: 1 where moss likes to begin, in joints and corners. Its w is 1 inside a crack, where tiny
// things live. Wants SOFT before it.
export const MARBLE = /* glsl */ `
  vec4 marble(vec3 pale[3], vec3 dark[3], vec3 moss[3], vec3 N, float light, float damp) {
    float fine = noise(vWorld * 5.0), broad = noise(vWorld * 1.1);
    light += (noise(vWorld * vec3(2.0, 5.0, 2.0)) - 0.5) * 0.14;
    // Veins run one way through the whole quarry, bent here and there, and fade in and out.
    vec3 q = vec3(dot(vWorld, vec3(0.72, 0.52, 0.46)), dot(vWorld, vec3(-0.6, 0.8, 0.04)) * 0.24, dot(vWorld, vec3(-0.35, -0.3, 0.89)) * 0.24) * 1.3;
    float vein = abs(noise(q + vec3(broad * 1.5, 0.0, 9.0)) - 0.5) + fine * 0.025 + 0.09 * smoothstep(0.45, 0.62, broad);
    vec3 c = mix(soft3(dark, light + 0.14), soft3(pale, light + 0.04), 0.7) * (0.9 + 0.1 * smoothstep(0.02, 0.2, vein));
    c = mix(c * 0.6, c, edge(0.026, vein));
    // Moss on what looks up: first a green breath, then cushions.
    float green = N.y * 0.5 + broad * 0.34 + fine * 0.2 + damp * 0.12;
    c = mix(c, c * vec3(0.62, 0.86, 0.6), smoothstep(0.62, 0.8, green) * 0.7);
    c = mix(c, soft3(moss, light * 0.75 + (green - 0.8) * 1.6 + (fine - 0.5) * 0.3), edge(0.81, green + (noise(vWorld * 17.0) - 0.5) * 0.09));
    return vec4(c, 1.0 - edge(0.016, vein));
  }
`
// Gold leaf over red clay: bright water above, dark below, bent by every curve. relief lifts or sinks a spot, worn shows the clay.
export const GILT = /* glsl */ `
  vec3 gilt(vec3 gold[3], vec3 N, vec3 eye, float light, float deep, float relief, float worn) {
    float mirror = (smoothstep(-0.6, 0.95, reflect(-eye, N).y) * 0.55 + 0.4 * light + (noise(vObj * vec3(17.0, 9.0, 17.0)) - 0.5) * 0.12) * deep + relief, gleam = max(0.0, dot(N, normalize(uSun + eye)));
    vec3 c = mix(mix(gold[0], gold[1], smoothstep(0.1, 0.4, mirror)), gold[2], smoothstep(0.42, 0.85, mirror));
    c = mix(c, vec3(0.30, 0.07, 0.045) * (0.5 + 0.7 * light), worn);
    return c + vec3(1.0, 0.92, 0.72) * (pow(gleam, 20.0) * 0.3 + pow(gleam, 80.0) * 0.6) * deep * (1.0 - worn) * (0.35 + 0.65 * uSunny);
  }
`
export const SIGHT = /* glsl */ `
    // Whatever stands between the lens and the fish dissolves.
    vec3 sight = uFish - cameraPosition;
    float along = clamp(dot(vWorld - cameraPosition, sight) / dot(sight, sight), 0.0, 1.0);
    float clear = distance(vWorld, cameraPosition + sight * along) + (noise(vWorld * 4.0) - 0.5) * 0.7;
    if (along < 0.86 && clear < 1.5) discard;
`

// 0 from dawn to dusk, 1 at night. The shaders have the same formula.
export const night = () => MathUtils.smoothstep(shared.uGlow.value, 0.7, 1)

// The crystals of the cave: every one in `gems` picks one of these.
export const GEMS = ['#6FF0E0', '#FF86AE', '#86BEFF', '#FFAE74'].map((c) => new Color(c))
// The two directions across the sunbeam that falls on the machine: along the crack in the ceiling, which follows the cave, and across it.
const LANE = new Vector3(cave.dx, 0, cave.dz).addScaledVector(shared.uSun.value, -new Vector3(cave.dx, 0, cave.dz).dot(shared.uSun.value)).normalize()
export const lane = [LANE, shared.uSun.value.clone().cross(LANE)]

// What never changes is written into the shader, so it is not sent again with every draw.
const vec3 = (v) => `vec3(${(v.isColor ? [v.r, v.g, v.b] : [v.x, v.y, v.z]).map((n) => n.toFixed(5)).join()})`
// Where the sun finds a way down to the deep, and half how wide: the name, the temple and the bones.
const pools = [[0, NAME_Z, 27, 11], [...TEMPLE, 15, 15], [...BONES, 16, 9]]
const constant = (name, v) => (Array.isArray(v) ? `const vec3 ${name}[${v.length}] = vec3[${v.length}](${v.map(vec3).join()});` : `const vec3 ${name} = ${vec3(v)};`)
// The lanterns of the ship, and the ball around everything they reach.
const lamps = [inShip(-2.2, 4.6, -5), inShip(2.2, 4.6, 3), inShip(0, 6.4, 10.6), new Vector3(...LANTERN).applyMatrix4(ship.bow)], berth = new Sphere().setFromPoints(lamps)
// What burns in the deep: the chimneys, the mouth of the volcano, then the lamps of the temple.
const fires = [...[0, 5].map((i) => new Vector3(chimneys[i].x, floor(chimneys[i].x, chimneys[i].z) + 4, chimneys[i].z)), new Vector3(VOLCANO.x, VOLCANO.foot + VOLCANO.high + 0.5, VOLCANO.z), ...templeLamps]
for (let k = 0; k <= 1; k += 1 / 32) mark(0, MathUtils.lerp(cave.mouth.x, cave.end.x, k), MathUtils.lerp(cave.mouth.z, cave.end.z, k), 10)
for (const { x, z } of lamps) mark(1, x, z, 10)
for (const { x, z } of fires) mark(1, x, z, 12)

export const HASH = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
`

export const common = /* glsl */ `
  #define SURFACE ${SURFACE.toFixed(1)}
  #define SUN_AT normalize(vec3(-0.42, 0.2, 1.0))
  ${block}
  uniform sampler2DShadow uShade, uPassing;
  uniform sampler2D uWeb, uVeil, uTooth, uBlocks, uNearby;
  uniform highp sampler3D uNoise;
  ${constant('uSun', shared.uSun.value)}
  ${constant('uPlankton', shared.uPlankton.value)}
  ${constant('uMouth', cave.mouth)}
  ${constant('uEnd', cave.end)}
  ${constant('uGem', gems.map(([along, turn, , far = cave.radius - 1.1]) => caveRing(along, far, turn)))}
  ${constant('uGemTone', gems.map(([, , tone]) => GEMS[tone]))}
  ${constant('uMachine', MACHINE)}
  ${constant('uLane', lane)}
  ${constant('uLamp', lamps)}
  ${constant('uBerth', berth.center)}
  ${constant('uPool', pools.map(([x, z]) => new Vector3(x, floor(x, z), z)))}
  ${constant('uPoolWide', pools.map(([, , x, z]) => new Vector3(1 / x, 0, 1 / z)))}
  ${constant('uFire', fires)}

  ${HASH}
  // Looked up instead of computed: it runs a dozen times per pixel.
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r;
  }
  // Paper tooth: fixed to the screen, like paint on one sheet. With the bloom it goes on at the end, once per pixel.
  float paper() {
    if (uMask > 0.5) return 0.0;
    return texelFetch(uTooth, ivec2(gl_FragCoord.xy), 0).r * 0.1 - 0.05;
  }
  // Always 0, which the compiler cannot know. Direct3D works out both sides of a branch in which nothing is looked up, however rare it
  // is, and throws one away. With this in it the branch is a real one.
  float apart() { return min(textureLod(uNoise, vec3(0.5), 0.0).r, 0.0); }
  // What can be near this point: x the cave, y a lamp or a fire, z a jellyfish, w the fish. Whoever does not ask has to look at them all.
  vec4 beside = vec4(1.0);
  vec4 besides(vec3 world) { return textureLod(uNearby, (world.xz - vec2(${WEST}.0, ${NORTH}.0)) / vec2(${ACROSS * COLUMN}.0, ${DOWN * COLUMN}.0), 0.0); }
  // wide: how much v changes from one point of the picture to the next. In a branch that some points take and others do not, fwidth
  // would undo the branch, so there it comes from outside.
  float edge(float at, float v, float wide) {
    float t = clamp((v - at) / (2.0 * wide + 0.012) + 0.5, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }
  float edge(float at, float v) { return edge(at, v, fwidth(v)); }
  // Broad washes with soft edges instead of a clean gradient.
  float wash(float h, float steps) {
    float s = h * steps;
    return (floor(s) + smoothstep(0.25, 0.75, fract(s))) / steps;
  }
  // The haze the lure lights around itself, for whatever lies this far behind it.
  vec3 halo(vec3 dir, float far) {
    vec3 v = uLure.xyz - cameraPosition;
    float t = dot(v, dir), off = max(0.0, dot(v, v) - t * t);
    if (uBlaze.w > 0.0) return uHaze * uMurk * uLure.w * smoothstep(-6.0, 5.0, t) * smoothstep(t - 6.0, t + 5.0, far) * (0.3 * exp(-off * 0.034) + 0.17 * exp(-off * 0.0065)) + apart();
    return vec3(0.1, 0.62, 0.56) * uMurk * uLure.w * smoothstep(0.0, 3.0, t) * smoothstep(t - 1.0, t + 0.5, far) * (0.6 * exp(-off * 0.6) + 0.1 * exp(-off * 0.07)) * mix(0.2, 1.0, smoothstep(12.0, 26.0, t));
  }
  vec3 waterColor(vec3 dir) {
    float h = wash(dir.y + (noise(dir * 5.0) - 0.5) * 0.12, 7.0);
    vec3 c = mix(uWater[1], uWater[2], smoothstep(-0.05, 0.75, h));
    c = mix(c, uWater[0], smoothstep(0.0, 0.75, -h));
    // The water brightens toward where the light comes from.
    float toSun = max(0.0, dot(dir, -uBeam));
    c = mix(c, uWater[2] * 1.12, wash(toSun * toSun * toSun, 6.0) * 0.55 * uSunny);
    c += uFlash * vec3(0.30, 0.36, 0.42) * smoothstep(-0.2, 0.9, h);
    return mix(c, uWater[0], 0.72 * smoothstep(-4.0, -30.0, cameraPosition.y)) * (1.0 - 0.97 * uMurk) + halo(dir, 1e4);
  }
  // The same for the way the lens looks through this spot, already painted.
  vec3 behind() { return textureLod(uVeil, gl_FragCoord.xy * uPixel, 0.0).rgb; }
  vec3 skyColor(vec3 dir) {
    float h = wash(dir.y + (noise(dir * vec3(3.0, 9.0, 3.0)) - 0.5) * 0.16, 9.0);
    vec3 c = mix(uSky[0], uSky[1], smoothstep(0.0, 0.6, h));
    // Clouds in two flat layers, thinner as they climb.
    vec2 q = dir.xz / (dir.y + 0.22);
    float puff = noise(vec3(q * vec2(0.9, 1.6), uTime * 0.012)) * 0.6 + noise(vec3(q * vec2(2.4, 4.2), 5.0 + uTime * 0.02)) * 0.28 + noise(vec3(q * 9.0, 9.0)) * 0.12;
    float high = smoothstep(0.0, 0.05, dir.y) * (1.0 - smoothstep(0.25, 0.6, dir.y)) * (1.0 - 0.6 * uStorm);
    c = mix(c, mix(uSky[0], vec3(1.0, 0.98, 0.94), 0.65 * uSunny - 0.1), edge(0.53, puff) * high * 0.55);
    c = mix(c, mix(uSky[0], vec3(1.0, 0.98, 0.94), uSunny), edge(0.62, puff) * high * 0.42);
    float disc = distance(dir, SUN_AT) + (noise(dir * 30.0) - 0.5) * 0.008;
    return mix(mix(c, vec3(1.0, 0.96, 0.86), 0.92), c, edge(0.085, disc));
  }
  // What is left of a colour in the murk: only what the lure reaches.
  vec3 murk(vec3 world) {
    float d = distance(world, uLure.xyz);
    if (uBlaze.w > 0.0) return mix(vec3(1.0), uGloom + uBlaze.rgb * uLure.w * exp(-d / uBlaze.w), uMurk);
    return mix(vec3(1.0), vec3(0.012, 0.022, 0.034) + vec3(0.6, 1.1, 1.0) * uLure.w * exp(-d * d / 70.0), uMurk);
  }
  // The same for a surface: what faces that light gets more of it.
  vec3 murk(vec3 world, vec3 N) {
    vec3 v = uLure.xyz - world;
    float d = length(v);
    if (uBlaze.w > 0.0) return mix(vec3(1.0), uGloom * (0.85 + 0.15 * N.y) + uBlaze.rgb * uLure.w * exp(-d / uBlaze.w) * (0.35 + 1.15 * max(0.0, dot(N, v) / d)), uMurk);
    return murk(world);
  }
  float caveDark(vec3 p) {
    vec3 axis = uEnd - uMouth, off = p - uMouth - 0.5 * axis;
    if (dot(off, off) > ${((cave.mouth.distanceTo(cave.end) / 2 + 9) ** 2).toFixed(1)}) return 0.0;
    float t = dot(p - uMouth, axis) / dot(axis, axis);
    float d = distance(p, uMouth + axis * clamp(t, 0.0, 1.0));
    return smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(8.0, 9.0, d)) + apart();
  }
  // Tiny organisms that light up one by one as the visitor comes close.
  vec3 sparkling(vec3 q, vec3 across, vec3 down, vec3 world) {
    if (beside.w <= 0.0) return vec3(0.0);
    float near = 1.0 - smoothstep(1.5, 7.5, distance(world, uFish));
    if (near <= 0.0) return vec3(0.0);
    vec3 id = floor(q), off = q - id - 0.5;
    float late = hash(id + 5.0) * 0.6, far = length(off) + 0.0001;
    float dot1 = 1.0 - edge(0.12 + 0.12 * hash(id + 8.0), far, (abs(dot(off, across)) + abs(dot(off, down))) / far);
    return uPlankton * dot1 * step(0.5, hash(id + 2.0)) * smoothstep(late, late + 0.25, near)
      * (0.75 + 0.25 * sin(uTime * 2.4 + late * 50.0)) * mix(0.5, 1.0, uGlow) + apart();
  }
  #define sparks(q, world) sparkling(q, dFdx(q), dFdy(q), world)
  #define NIGHT smoothstep(0.7, 1.0, uGlow)
  // The blue of tiny things that shine when the water is stirred.
  #define SEA_FIRE vec3(0.08, 0.62, 0.72)
  // How much the fish has just stirred the water here: 1 right behind it, gone after a second.
  float stirred(vec3 world) {
    float s = 0.0;
    if (distance(world, uFish) > uStirred) return s;
    for (int i = 0; i < ${WAKES}; i++) s = max(s, uWake[i].w * smoothstep(2.8, 0.4, distance(world, uWake[i].xyz)));
    return min(s, 1.0);
  }
  // Light that living things give off at night. It swells and fades in slow waves over the reef, and flares where the fish goes by.
  vec3 alive(vec3 c, vec3 world) {
    if (uGlow < 0.7) return vec3(0.0);
    float lit = 0.72 + 0.28 * sin(uTime * 0.7 + world.x * 0.31 + world.z * 0.23) + 0.8 * stirred(world);
    if (uBirth.w > 0.0) lit += 0.8 * exp(-pow((distance(world, uBirth.xyz) - uBirth.w) * 0.5, 2.0));
    return c * NIGHT * (1.0 - 0.7 * uMurk) * lit;
  }
  // Glowing colonies on bare rock.
  vec3 colonies(vec3 world) {
    vec3 g = world * 1.7, id = floor(g);
    float pick = hash(id + 3.0);
    float spot = length(fract(g) - 0.5) - 0.13 - 0.12 * hash(id + 9.0);
    return uPlankton * (1.0 - edge(0.0, spot)) * step(0.72, pick) * (0.6 + 0.4 * sin(uTime * 0.8 + pick * 60.0));
  }
  // The same for whatever swims by. Its shadow gets softer the farther it falls.
  float crossed(vec3 world) {
    vec3 q = (uPassingAt * vec4(world, 1.0)).xyz;
    float rim = max(abs(q.x - 0.5), abs(q.y - 0.5)), lit = 0.0;
    if (rim > 0.5) return 0.0;
    q.z -= ${(0.4 / PASSING.deep).toFixed(6)};
    for (int i = 0; i < 9; i++) lit += textureLod(uPassing, q + vec3(cos(float(i) * 2.4), sin(float(i) * 2.4), 0.0) * sqrt(float(i)) * ${(0.075 / PASSING.wide).toFixed(6)}, 0.0);
    return smoothstep(0.05, 0.95, 1.0 - lit / 9.0) * smoothstep(0.5, 0.42, rim);
  }
  // How far in front of a point something has to stand to throw a shadow on it.
  #ifndef BIAS
    #define BIAS 0.55
  #endif
  // How much of the sun the reef hides from this point. Soft by averaging a small disc.
  float shaded(vec3 world) {
    vec3 q = (uShadeAt * vec4(world, 1.0)).xyz;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
    q.z -= BIAS / ${(SHADE.deep - 1).toFixed(1)};
    // Nearer the sun than anything around it, or behind all of that: most points are, and only the rest has to look closer.
    vec4 rough = textureLod(uBlocks, q.xy, 0.0) * vec4(0.99611, 0.00389105, 0.99611, 0.00389105);
    if (q.z < rough.x + rough.y) return 0.0;
    if (q.z > rough.z + rough.w) return 1.0;
    vec2 r = vec2(0.4 / ${(SHADE.x * 2).toFixed(1)}, 0.4 / ${(SHADE.y * 2).toFixed(1)});
    float lit = textureLod(uShade, q, 0.0);
    // In the haze one look is enough, and it is thicker in the deep.
    if (distance(world, cameraPosition) < (world.y < -20.0 ? 26.0 : 60.0)) lit = (lit
      + textureLod(uShade, q + vec3(r.x, r.y * 0.4, 0.0), 0.0) + textureLod(uShade, q + vec3(-r.x * 0.4, r.y, 0.0), 0.0)
      + textureLod(uShade, q - vec3(r.x, r.y * 0.4, 0.0), 0.0) + textureLod(uShade, q - vec3(-r.x * 0.4, r.y, 0.0), 0.0)) / 5.0;
    // Only the edge of a shadow is brushed on unevenly.
    if (lit < 0.01 || lit > 0.99) return step(lit, 0.5);
    return smoothstep(0.1, 0.9, 1.0 - lit + (noise(world * 2.6) - 0.5) * 0.25);
  }
  // Past the ship, and not inside it: the lights below reach nothing else.
  bool inDeep(vec3 world) { vec2 off = world.xz - vec2(${SHIP.x.toFixed(1)}, ${SHIP.z.toFixed(1)}); return world.y < -14.0 && world.z > 150.0 && dot(off, off) > 310.0; }
  // How near a point is to the middle of one of the shafts that reach the deep: 0 there, 1 at their edge, which the waves above move.
  float shaftAt(vec3 world) {
    float far = 9.0;
    for (int i = 0; i < ${pools.length}; i++) {
      vec2 off = (world.xz - uPool[i].xz - uBeam.xz / uBeam.y * (world.y - uPool[i].y)) * uPoolWide[i].xz;
      far = min(far, dot(off, off));
    }
    return far;
  }
  float pooled(float far, float waves) { return smoothstep(1.0, 0.45, far + (waves - 0.5) * 0.8); }
  float pool = 0.0;
  // hidden: how much of the sun does not get here. focus: how many times the light of calm water the waves throw here, by colour.
  // dance: how much brighter that makes this point, at this depth and on this side of things.
  float hidden = 0.0, dance = 0.0;
  vec3 focus = vec3(1.0);
  float shadowed(vec3 world) {
    float much = shaded(world);
    if (uRich > 0.0) much = max(much, crossed(world));
    return much;
  }
  // Depth, night and the cave take the light away; the fish carries a little of it. dark: caveDark of this point.
  vec3 shade(vec3 c, vec3 world, float dark) {
    vec3 dim = c * uTint;
    // Shadow of the ray, thrown along the sun direction. Most of the time it is not around.
    if (uRay.y < 900.0) {
      vec2 q = world.xz - uRay.xz + uSun.xz / uSun.y * (uRay.y - world.y);
      q = vec2(q.x * uRayTurn.x - q.y * uRayTurn.y, q.x * uRayTurn.y + q.y * uRayTurn.x);
      float kite = 1.0 - edge(1.0, abs(q.x) / 4.6 + abs(q.y + abs(q.x) * 0.25) / 2.3 + apart());
      dim *= mix(vec3(1.0), vec3(0.50, 0.56, 0.72), kite * step(world.y, uRay.y - 1.5) * (0.35 + 0.65 * uSunny));
    }
    // Whatever lies deep in the cave gets none of the light outside.
    if (dark < 1.0) {
      dim *= mix(vec3(1.0 + 0.2 * dance), vec3(0.58, 0.63, 0.80), hidden * (0.3 + 0.7 * uSunny) * mix(1.0, 0.6, smoothstep(-8.0, -30.0, world.y)));
      dim *= mix(vec3(1.0), mix(vec3(0.22, 0.38, 0.56), vec3(0.86, 0.96, 0.90), pool), smoothstep(-9.0, -32.0, world.y));
    }
    if (dark > 0.0) {
      dim = mix(dim, uWater[0] * 0.35 + c * vec3(0.03, 0.05, 0.08), dark);
      // Crystals light the cave, each in its own colour, and the sun falls through the crack on the machine.
      float soft = (noise(world * 1.3) - 0.5) * 1.8;
      vec3 lit = vec3(0.0);
      for (int i = 0; i < ${gems.length}; i++) {
        vec3 off = world - uGem[i];
        float k = max(0.0, 1.0 - dot(off, off) * (0.018 + 0.009 * soft));
        k *= k;
        lit += uGemTone[i] * k * k;
      }
      dim += c * lit * (0.66 + 0.14 * sin(uTime * 0.6 + world.x * 0.4)) * dark;
      vec3 v = world - uMachine;
      float beam = 1.0 - smoothstep(0.55, 1.05, length(vec2(dot(v, uLane[0]) / 2.1, dot(v, uLane[1]) / 1.15)) + soft * 0.12);
      dim = mix(dim, c * mix(vec3(0.42, 0.60, 0.92), vec3(1.02, 0.98, 0.88), uSunny), beam * dark * (0.35 + 0.60 * uSunny));
    }
    // Each light is only worked out where it can reach: warm lanterns inside the ship, and at night the one on the bow.
    if (beside.y > 0.0) {
      vec3 berth = world - uBerth;
      if (dot(berth, berth) < ${((berth.radius + 9.9) ** 2).toFixed(1)}) {
        float near = min(min(distance(world, uLamp[0]), distance(world, uLamp[1])), min(distance(world, uLamp[2]), distance(world, uLamp[3]) + 9.9 * (1.0 - NIGHT)));
        if (near < 9.9) dim = mix(dim, c * vec3(1.0, 0.84, 0.62), (1.0 - smoothstep(1.5, 9.0, near + (noise(world * 1.2) - 0.5) * 1.6)) * 0.9);
      }
      if (abs(world.x) > 17.0 && inDeep(world)) {
        float heat = 999.0;
        for (int i = 0; i < 6; i++) { vec3 v = world - uFire[i]; heat = min(heat, dot(v, v)); }
        if (heat < 141.0) dim = mix(dim, c * vec3(1.0, 0.66, 0.36), (1.0 - smoothstep(1.0, 11.0, sqrt(heat) + (noise(world * 0.9) - 0.5) * 1.8)) * mix(0.4, 0.8, NIGHT) * (0.92 + 0.08 * sin(uTime * 1.3 + world.x * 0.1)));
      }
    }
    // Jellyfish light the way in the deep and at night.
    if (beside.z > 0.0) {
      vec4 far = vec4(distance(world, uJelly[0].xyz), distance(world, uJelly[1].xyz), distance(world, uJelly[2].xyz), distance(world, uJelly[3].xyz));
      if (min(min(far.x, far.y), min(far.z, far.w)) < 9.5) {
        vec4 pale = vec4(uJelly[0].w, uJelly[1].w, uJelly[2].w, uJelly[3].w) * (1.0 - smoothstep(1.0, 8.5, far + (noise(world * 1.1) - 0.5) * 1.8));
        dim = mix(dim, c * vec3(0.72, 0.92, 0.98), max(max(pale.x, pale.y), max(pale.z, pale.w)) * 0.6);
      }
    }
    if (beside.w <= 0.0) return dim;
    float reach = distance(world, uFish);
    if (reach > 9.2) return dim;
    float lamp = 1.0 - smoothstep(1.5, 8.5, reach + (noise(world * 1.5) - 0.5) * 1.2);
    return mix(dim, c * vec3(0.86, 0.97, 0.93), lamp * mix(0.8 * uGlow * (1.0 - 0.6 * uSunny), 0.75, dark));
  }
  // What the water between here and the lens lets through. Red goes first, and the deep is thicker than the shallows.
  vec3 clearness(vec3 world) {
    float d = distance(world, cameraPosition) * mix(0.0172, 0.0208, smoothstep(-8.0, -32.0, 0.5 * (world.y + cameraPosition.y)));
    // Air hides less than water does.
    if (cameraPosition.y > SURFACE) d *= 0.4;
    return exp(-d * sqrt(d) * vec3(1.32, 1.0, 0.88));
  }
  vec3 fogged(vec3 c, vec3 world, float dark) {
    vec3 far = behind(), ray = world - cameraPosition;
    float d = length(ray);
    if (dark > 0.0) far = mix(far, uWater[0] * 0.3, dark * max(uInCave, 1.0 - smoothstep(15.0, 45.0, d))) + apart();
    if (uMurk > 0.0) c += halo(ray / d, d) + apart();
    return mix(far, c, clearness(world));
  }
  // What the passes at the end ask about this spot, in the only channel left: above one half how much it glows, below it how far
  // it is. Reading the real depth of a smoothed picture costs more than all the light in the water.
  float signal(float glow, vec3 world) {
    if (uMask < 0.5) return 1.0;
    return glow > 0.01 ? 0.5 + 0.5 * min(glow, 1.0) : 0.25 + 0.25 * sqrt(min(distance(world, cameraPosition) / 64.0, 1.0));
  }
  // Two edges at once, at 0.42 and 0.80. wide: as for edge().
  vec3 threeTones(vec3 t[3], float light, float wide) {
    vec2 k = clamp((light - vec2(0.42, 0.80)) / (2.0 * wide + 0.012) + 0.5, 0.0, 1.0);
    k *= k * (3.0 - 2.0 * k);
    return mix(mix(t[0], t[1], k.x), t[2], k.y);
  }
  vec3 threeTones(vec3 t[3], float light) { return threeTones(t, light, fwidth(light)); }
`

// From where to where the current runs, in x and in z. Hardly anything grows near it.
const stretch = ['x', 'z'].map((k) => current.points.map((p) => p[k]))
const vertexShader = (head, move) => /* glsl */ `
  ${block}
  varying vec3 vObj;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vSeed;
  #ifdef FISH
    attribute vec3 aInfo; // part, u, v (v: 0 at the fin base, 1 at its edge)
    varying vec3 vInfo;
    uniform float uPhase, uAmp, uBend, uPaddle, uJaw;
  #else
    attribute float aGrow; // 0 at the root, 1 at the tip
    varying float vGrow;
    uniform float uFlex;
    ${constant('uStream', current.points)}
    // Pull of the ocean current on whatever grows near it.
    vec2 streamAt(vec2 at) {
      vec2 pull = vec2(0.0), off = abs(at - vec2(${stretch.map((v) => ((Math.min(...v) + Math.max(...v)) / 2).toFixed(1)).join()}));
      if (off.x > ${((Math.max(...stretch[0]) - Math.min(...stretch[0])) / 2 + 11).toFixed(1)} || off.y > ${((Math.max(...stretch[1]) - Math.min(...stretch[1])) / 2 + 11).toFixed(1)}) return pull;
      for (int i = 0; i < ${current.points.length - 1}; i++) {
        vec2 a = uStream[i].xz, ab = uStream[i + 1].xz - a;
        float k = 1.0 - smoothstep(4.0, 11.0, distance(at, a + ab * clamp(dot(at - a, ab) / dot(ab, ab), 0.0, 1.0)));
        if (k > length(pull)) pull = normalize(ab) * k;
      }
      return pull;
    }
  #endif
  ${head}
  void main() {
    vec3 p = position, n = normal;
    vObj = position;
    #ifdef FISH
      vInfo = aInfo;
      if (aInfo.x == 1.0) p.x += aInfo.z * sin(p.z * 8.0 + uTime * 4.0) * 0.035;
      if (aInfo.x == 3.0) {
        float flap = sin(uTime * 5.0 + aInfo.y * 1.4) * uPaddle * aInfo.z;
        p.x += sign(p.x) * flap * 0.13;
        p.z += flap * 0.09;
      }
      if (aInfo.x > 3.5 && aInfo.x < 5.5) {
        // Gills and legs of the axolotl: spread when slow, laid along the body when fast. y: -1 to 1, the turn of each leg.
        float fold = 1.0 - uPaddle, root = aInfo.z, side = sign(p.x);
        if (aInfo.x > 4.5) {
          float stride = uTime * 3.2 + aInfo.y * 1.571;
          p.x -= side * root * 0.2 * fold;
          p.y += root * (0.12 * fold + 0.05 * cos(stride) * uPaddle);
          p.z += root * (0.13 * sin(stride) * uPaddle - 0.36 * fold);
        } else {
          // They shiver, and now and then all of them flick forward, as when it breathes.
          float flick = pow(max(0.0, sin(uTime * 0.8)), 30.0), wave = sin(uTime * 2.3 + p.y * 4.0 - root * 2.4) * root * root;
          p.x -= side * root * (0.42 * fold - 0.03 * wave);
          p.y += 0.035 * wave - root * 0.08 * fold;
          p.z += 0.03 * wave + root * (0.16 * flick - 0.5 * fold);
        }
      }
      if (aInfo.x > 5.5) {
        // The fins of the shark: the soft tips come after the stroke, and the pair at its sides opens as it slows down.
        float tip = aInfo.z * aInfo.z, late = tip * uAmp * cos(uPhase - 2.6 * (0.75 - p.z));
        if (abs(p.x) < 0.045) p.x += 0.5 * late;
        else {
          p.y += 0.3 * late * sign(p.x) + tip * (0.1 * uPaddle - 0.06);
          p.z -= tip * 0.22 * (1.0 - uPaddle);
          p.x *= 1.0 - tip * 0.14 * (1.0 - uPaddle);
        }
      }
      // Its jaw hangs from a hinge under the eye. The lip above and the snout stay, and what is inside shows between them.
      if (uJaw > 0.0 && aInfo.x == 0.0) {
        float back = 0.8 - p.z, deep = min(0.6 * back * back - 0.058 - p.y, back), drop = uJaw * smoothstep(0.02, 0.09, deep) * clamp((0.36 - back) / 0.3, 0.0, 1.0);
        p.y -= 0.17 * drop;
        p.z -= 0.05 * drop;
      }
      // Bend the whole body along a travelling wave that grows toward the tail.
      float s = max(0.0, 0.75 - p.z);
      float k = 2.6;
      float env = uAmp * (0.12 + s * s * 0.55);
      float wave = uPhase - k * s;
      float x = env * sin(wave) + uBend * s * s;
      float slope = uAmp * 1.1 * s * sin(wave) - env * k * cos(wave) + 2.0 * uBend * s;
      vec2 t = normalize(vec2(slope, 1.0));
      float a = p.x;
      p = vec3(x + a * t.y, p.y, p.z + a * t.x);
      n = vec3(n.x * t.y - n.z * t.x, n.y, n.x * t.x + n.z * t.y);
    #endif
    ${move}
    // The point goes through one matrix after the other: multiplying the matrices first is twice the work.
    vec3 seat = vec3(0.0);
    #ifdef SOWN
      mat4 place = sown();
    #elif defined(USE_INSTANCING)
      mat4 place = instanceMatrix;
    #endif
    #if defined(SOWN) || defined(USE_INSTANCING)
      seat = place[3].xyz;
      p = mat3(place) * p + seat;
      n = mat3(place) * n;
    #endif
    mat3 frame = mat3(modelMatrix);
    seat = frame * seat + modelMatrix[3].xyz;
    vSeed = fract(seat.x * 0.731 + seat.z * 0.417);
    vec4 w = vec4(frame * p + modelMatrix[3].xyz, 1.0);
    vNormalW = frame * n;
    #ifndef FISH
      vGrow = aGrow;
      if (uFlex > 0.0) {
        float lift = aGrow * aGrow * uFlex;
        float beat = uTime * 0.9 + w.x * 0.22 + w.z * 0.17;
        w.x += (sin(beat) + 0.4 * sin(beat * 2.3 + aGrow * 3.0)) * lift * 0.45 * uSway;
        w.z += cos(beat * 0.8 + aGrow * 2.0) * lift * 0.35 * uSway;
        w.xz += (uTide * 0.6 + streamAt(seat.xz) * (1.1 + 0.3 * sin(uTime * 2.6 - w.z * 0.5))) * lift;
        // Mostly one direction per plant, so it leans over instead of swelling.
        vec3 stem = mix(w.xyz, vec3(seat.x, w.y, seat.z), 0.75);
        if (distance(stem, uFish) < uStirred) {
          // Wakes: where the fish was during the last second, fading out.
          vec3 push = vec3(0.0);
          for (int i = 0; i < ${WAKES}; i++) {
            vec3 d = stem - uWake[i].xyz;
            float r = length(d) + 0.001;
            push += d / r * uWake[i].w * (1.0 - smoothstep(0.0, 2.6, r));
          }
          push *= min(1.0, 1.0 / (length(push) + 0.001));
          w.xyz += (push - vec3(0.0, 0.35 * length(push), 0.0)) * aGrow * min(1.1, 0.35 + uFlex);
        }
      }
    #endif
    vWorld = w.xyz;
    gl_Position = projectionMatrix * (viewMatrix * w);
    #ifdef DODGES
      // Dissolves before it can cover the lens, by falling behind the near plane. A discard in the paint looks the same,
      // but then the card has to paint whatever is hidden too, and that was a quarter of the whole picture.
      float room = distance(w.xyz, cameraPosition) - 2.5 - 1.1 * sin(dot(w.xyz, vec3(5.0, 7.0, 6.0)));
      if (room < 0.0) gl_Position.z = room * 6.0 - gl_Position.w;
    #endif
  }
`

// paint: GLSL that receives N and light, must set vec3 col, and may set vec3 glow.
// fixed: colours that never change and are not shared with another material, by name.
// defines: CARVED leaves out the stroke along the contours, SEEN clears the water. HOLLOW leaves only the shape, see the ship in wreck.js.
// move: GLSL that may change the local position p and normal n; vertexHead declares what it needs.
// side: closed shapes take FrontSide, so the card drops the half of them that looks away before it costs anything.
export const gouache = ({ paint, uniforms = {}, fixed = {}, defines = {}, head = '', vertexHead = '', move = '', flex = 0, side = DoubleSide }) =>
  new ShaderMaterial({
    side,
    defines,
    ...wired,
    uniforms: { ...wired.uniforms, uFlex: { value: flex }, ...uniforms },
    vertexShader: vertexShader(vertexHead, move),
    fragmentShader: /* glsl */ `
      ${common}
      // Where the haze takes a point to be. A material that defines it nearer is seen through clearer water.
      #ifndef SEEN
        #define SEEN vWorld
      #endif
      varying vec3 vObj;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vSeed;
      #ifndef FISH
        varying float vGrow;
      #endif
      ${Object.entries(fixed).map(([name, { value }]) => constant(name, value)).join('\n')}
      ${head}
      void main() {
        vec3 N = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
        float light = dot(N, uSun) * 0.5 + 0.5;
        // Slide along the sun direction so the web wraps around shapes.
        vec2 beam = vWorld.xz - uSun.xz / uSun.y * vWorld.y;
        if (inDeep(vWorld)) {
          float far = shaftAt(vWorld);
          if (far < 1.4) pool = pooled(far, noise(vec3(vWorld.xz * 0.22, uTime * 0.16)));
        }
        beside = besides(vWorld);
        float cavern = 0.0, web = 0.0;
        if (beside.x > 0.0) cavern = caveDark(vWorld);
        if (cavern < 1.0) hidden = shadowed(vWorld);
        // The web of light ends where a shadow begins.
        if (uSunny > 0.0) {
          focus = mix(texture(uWeb, beam / 9.0).rgb * 5.0, vec3(1.0), hidden);
          dance = uSunny * max(smoothstep(-24.0, -8.0, vWorld.y), pool) * smoothstep(0.0, 0.5, N.y) * (1.0 - cavern);
          web = smoothstep(0.9, 2.4, focus.g) * dance;
          dance *= min(focus.g, 3.0) - 1.0;
        }
        vec3 col, glow = vec3(0.0);
        ${paint}
        #ifdef HOLLOW
          gl_FragColor = vec4(0.0);
        #else
        #ifdef FISH
          // The visitor must always read, however dark the water.
          col = mix(shade(col, vWorld, cavern), col, 0.7);
          if (uMurk > 0.0) col *= mix(murk(vWorld, N), vec3(1.0), 0.3) + apart();
        #else
          #ifndef CARVED
            // A stroke of light along the upper contours, where the water behind shines through.
            float contour = 1.0 - abs(dot(N, normalize(cameraPosition - vWorld)));
            col = mix(col, col * 1.12 + uWater[2] * 0.16, edge(0.62, contour * (0.62 + 0.38 * N.y)) * 0.75 * (0.3 + 0.7 * uSunny));
          #endif
          col = shade(col, vWorld, cavern);
          if (uMurk > 0.0) col *= murk(vWorld, N) + apart();
        #endif
        gl_FragColor = vec4(fogged(col + glow, SEEN, cavern) * (1.0 + paper()), signal(max(glow.r, max(glow.g, glow.b)) * 1.5 * clearness(vWorld).g, vWorld));
        #include <colorspace_fragment>
        #endif
      }
    `,
  })

// The shape of a mesh alone, without colour, drawn before its paint: whatever it hides, its own far side included, is then never painted.
// A little behind itself, so that it never hides its own paint. It pays for what is large in the picture and folded over itself. Both come
// after the plants close by: an integrated Radeon that has rested puts some of the first points of a picture in the wrong place, and where
// shape and paint do not agree the hole is black.
export function shapeFirst(mesh) {
  const { side, uniforms, uniformsGroups, vertexShader, fragmentShader, defines } = mesh.material
  const shape = new ShaderMaterial({ side, uniforms, uniformsGroups, vertexShader, fragmentShader, defines: { ...defines, HOLLOW: '' }, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  // Never without its paint, or it would stand there as a hole: not while that one is still being built, nor where it is out of sight.
  Object.defineProperty(shape, 'visible', { get: () => mesh.material.visible, set() {} })
  const under = Object.assign(new Mesh(mesh.geometry, shape), { renderOrder: 0.3, frustumCulled: mesh.frustumCulled, layers: mesh.layers, userData: { noShade: true } })
  mesh.renderOrder = 0.4
  // Always the same shape, whichever the mesh wears.
  Object.defineProperty(under, 'geometry', { get: () => mesh.geometry, set() {} })
  mesh.add(under)
  return mesh
}
