import { Color, Data3DTexture, DoubleSide, LinearFilter, MathUtils, Matrix4, RedFormat, RepeatWrapping, ShaderMaterial, UniformsGroup, Vector2, Vector3, Vector4 } from 'three'
import { cave, current, EDGE, inShip, random, START, SURFACE } from './world.js'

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
  flesh: ['#33272A', '#AD7A5A', '#F2CDA2'],
  beard: ['#263B49', '#7E98A0', '#E6EEE8'],
  bronze: ['#3A2410', '#A06A22', '#FFD987'],
  linen: ['#0B2340', '#1F6585', '#8CD2CE'],
  hide: ['#0B0C10', '#2F2725', '#7C6455'],
  bars: ['#050609', '#17171C', '#3E3638'],
  lips: ['#1C0F12', '#54302F', '#9A6A5C'],
  gullet: ['#24060F', '#75202F', '#C86A68'],
  plankton: '#B9F5D0',
}

export const tones = (name) => ({ value: PALETTE[name].map((c) => new Color(c)) })
export const WAKES = 5
// Half width, half height and depth of the picture the shadows are read from.
export const SHADE = { x: EDGE.rx, y: EDGE.rz, deep: 340 }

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
  uRay: { value: new Vector4(0, 999, 0, 0) }, // position of the ray and its heading
  uWeb: { value: null }, // the web of light under the waves, painted once per frame, see light.js
  uShade: { value: null }, // the reef's depth seen from the sun, see light.js
  uShadeAt: { value: new Matrix4() },
  uSplash: { value: new Vector3(0, 0, 99) }, // where the fish last crossed the surface (x, z) and how long ago
  uTide: { value: new Vector2() }, // push of the swell right now, the same for plants, specks and animals
  uCarried: { value: new Vector2() }, // how far the swell has carried loose things
  uJelly: { value: Array.from({ length: 4 }, () => new Vector4(0, 999, 0, 0)) }, // nearest jellyfish and how much they light
  uBeam: { value: new Vector3(0, -1, 0) }, // where the painted rays fall; uSun stays still because the shadows are baked from it
  uStorm: { value: 0 },
  uFlash: { value: 0 },
  uMurk: { value: 0 }, // 1 while the only light in the sea is the one the anglerfish carries
  uLure: { value: new Vector4(0, 999, 0, 0) }, // where that light is and how strong
  uMask: { value: 0 }, // 1 while alpha carries the glow for the bloom
  uPlankton: { value: new Color(PALETTE.plankton) },
}

// All of it except the pictures travels in one block, sent once per picture instead of once per material.
const { uNoise, uWeb, uShade, uSun: _sun, uPlankton: _plankton, ...rest } = shared
const kind = (v) => (typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector4 ? 'vec4' : v.isMatrix4 ? 'mat4' : 'vec3')
const SMALL = ['float', 'vec2', 'vec3', 'vec4', 'mat4']
// Numbers first: three.js packs a number after a vec3 differently from the GPU.
const packed = Object.entries(rest).sort(([, a], [, b]) => Array.isArray(a.value) - Array.isArray(b.value) || SMALL.indexOf(kind([a.value].flat()[0])) - SMALL.indexOf(kind([b.value].flat()[0])))
const seaBlock = new UniformsGroup().setName('Sea')
for (const [, uniform] of packed) seaBlock.add(uniform)
export const block = `layout(std140) uniform Sea {\n${packed.map(([name, { value }]) => `highp ${kind([value].flat()[0])} ${name}${Array.isArray(value) ? `[${value.length}]` : ''};`).join('\n')}\n};`
// What every material that uses the block needs.
export const wired = { uniforms: { uNoise, uWeb, uShade }, uniformsGroups: [seaBlock] }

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
    float ray = q.z < -0.3 ? atan(q.y, -0.2 - q.z) * 5.5 : (q.z + abs(q.y) * 0.45) * 22.0;
    ray = 1.0 - edge(0.13, abs(fract(ray) - 0.5));
    c *= 1.0 - near * mix(max(scale * 0.13, gill * 0.3), ray * 0.24, fin);
    float turned = 1.0 - abs(dot(N, eye / d));
    return c + near * (1.0 - fin) * edge(0.5, turned + N.y * 0.25) * (0.05 + 0.05 * cos(vec3(3.0, 0.6, 0.0) + q.z * 7.0));
  }
`

// 0 from dawn to dusk, 1 at night. The shaders have the same formula.
export const night = () => MathUtils.smoothstep(shared.uGlow.value, 0.7, 1)

// What never changes is written into the shader, so it is not sent again with every draw.
const vec3 = (v) => `vec3(${(v.isColor ? [v.r, v.g, v.b] : [v.x, v.y, v.z]).map((n) => n.toFixed(5)).join()})`
const constant = (name, v) => (Array.isArray(v) ? `const vec3 ${name}[${v.length}] = vec3[${v.length}](${v.map(vec3).join()});` : `const vec3 ${name} = ${vec3(v)};`)

export const common = /* glsl */ `
  #define SURFACE ${SURFACE.toFixed(1)}
  #define SUN_AT normalize(vec3(-0.42, 0.2, 1.0))
  ${block}
  uniform sampler2DShadow uShade;
  uniform sampler2D uWeb;
  uniform highp sampler3D uNoise;
  ${constant('uSun', shared.uSun.value)}
  ${constant('uPlankton', shared.uPlankton.value)}
  ${constant('uMouth', cave.mouth)}
  ${constant('uEnd', cave.end)}
  ${constant('uLamp', [inShip(-2.2, 4.6, -5), inShip(2.2, 4.6, 3), inShip(0, 6.4, 10.6)])}

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  // Looked up instead of computed: it runs a dozen times per pixel.
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    return texture(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r;
  }
  // Paper tooth: fixed to the screen, like paint on one sheet.
  float paper() {
    vec2 p = gl_FragCoord.xy;
    return (noise(vec3(p * 0.45, 1.0)) + noise(vec3(p * 0.16, 7.0)) - 1.0) * 0.05;
  }
  float edge(float at, float v) {
    float w = fwidth(v) + 0.006;
    return smoothstep(at - w, at + w, v);
  }
  // Broad washes with soft edges instead of a clean gradient.
  float wash(float h, float steps) {
    float s = h * steps;
    return (floor(s) + smoothstep(0.25, 0.75, fract(s))) / steps;
  }
  // The haze the lure lights around itself, for whatever lies this far behind it.
  vec3 halo(vec3 dir, float far) {
    vec3 v = uLure.xyz - cameraPosition;
    float t = dot(v, dir), off = max(0.0, dot(v, v) - t * t);
    return vec3(0.1, 0.62, 0.56) * uMurk * uLure.w * step(0.0, t) * smoothstep(t - 1.0, t + 0.5, far) * (0.6 * exp(-off * 0.6) + 0.1 * exp(-off * 0.07)) * mix(0.2, 1.0, smoothstep(12.0, 26.0, t));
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
    return mix(vec3(1.0), vec3(0.012, 0.022, 0.034) + vec3(0.6, 1.1, 1.0) * uLure.w * exp(-d * d / 70.0), uMurk);
  }
  float caveDark(vec3 p) {
    vec3 axis = uEnd - uMouth;
    float t = dot(p - uMouth, axis) / dot(axis, axis);
    float d = distance(p, uMouth + axis * clamp(t, 0.0, 1.0));
    return smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(8.0, 9.0, d));
  }
  // Tiny organisms that light up one by one as the visitor comes close.
  vec3 sparks(vec3 q, vec3 world) {
    vec3 id = floor(q);
    float late = hash(id + 5.0) * 0.6, near = 1.0 - smoothstep(1.5, 7.5, distance(world, uFish));
    float dot1 = 1.0 - edge(0.12 + 0.12 * hash(id + 8.0), length(fract(q) - 0.5));
    return uPlankton * dot1 * step(0.5, hash(id + 2.0)) * smoothstep(late, late + 0.25, near)
      * (0.75 + 0.25 * sin(uTime * 2.4 + late * 50.0)) * mix(0.5, 1.0, uGlow);
  }
  #define NIGHT smoothstep(0.7, 1.0, uGlow)
  // Light that living things give off at night. It swells and fades in slow waves over the reef.
  vec3 alive(vec3 c, vec3 world) {
    return c * NIGHT * (1.0 - 0.7 * uMurk) * (0.72 + 0.28 * sin(uTime * 0.7 + world.x * 0.31 + world.z * 0.23));
  }
  // Glowing colonies on bare rock.
  vec3 colonies(vec3 world) {
    vec3 g = world * 1.7, id = floor(g);
    float pick = hash(id + 3.0);
    float spot = length(fract(g) - 0.5) - 0.13 - 0.12 * hash(id + 9.0);
    return uPlankton * (1.0 - edge(0.0, spot)) * step(0.72, pick) * (0.6 + 0.4 * sin(uTime * 0.8 + pick * 60.0));
  }
  // How much of the sun the reef hides from this point. Soft by averaging a small disc.
  float shadeBias = 0.55;
  float shaded(vec3 world) {
    vec3 q = (uShadeAt * vec4(world, 1.0)).xyz;
    if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
    q.z -= shadeBias / ${(SHADE.deep - 1).toFixed(1)};
    vec2 r = vec2(0.4 / ${(SHADE.x * 2).toFixed(1)}, 0.4 / ${(SHADE.y * 2).toFixed(1)});
    float lit = texture(uShade, q);
    // In the haze one look is enough.
    if (distance(world, cameraPosition) > 60.0) return smoothstep(0.1, 0.9, 1.0 - lit + (noise(world * 2.6) - 0.5) * 0.25);
    lit += texture(uShade, q + vec3(r.x, r.y * 0.4, 0.0)) + texture(uShade, q + vec3(-r.x * 0.4, r.y, 0.0))
      + texture(uShade, q - vec3(r.x, r.y * 0.4, 0.0)) + texture(uShade, q - vec3(-r.x * 0.4, r.y, 0.0));
    return smoothstep(0.1, 0.9, 1.0 - lit / 5.0 + (noise(world * 2.6) - 0.5) * 0.25);
  }
  // Depth, night and the cave take the light away; the fish carries a little of it.
  vec3 shade(vec3 c, vec3 world) {
    float dark = caveDark(world);
    vec3 dim = c * uTint;
    // Shadow of the ray, thrown along the sun direction.
    vec2 q = world.xz - uRay.xz + uSun.xz / uSun.y * (uRay.y - world.y);
    q = vec2(q.x * cos(uRay.w) - q.y * sin(uRay.w), q.x * sin(uRay.w) + q.y * cos(uRay.w));
    float kite = abs(q.x) / 4.6 + abs(q.y + abs(q.x) * 0.25) / 2.3;
    dim *= mix(vec3(1.0), vec3(0.50, 0.56, 0.72), (1.0 - edge(1.0, kite)) * step(world.y, uRay.y - 1.5) * (0.35 + 0.65 * uSunny));
    dim *= mix(vec3(1.0), vec3(0.58, 0.63, 0.80), shaded(world) * (0.3 + 0.7 * uSunny) * mix(1.0, 0.6, smoothstep(-8.0, -30.0, world.y)));
    dim = mix(dim, dim * vec3(0.30, 0.46, 0.62), smoothstep(-9.0, -32.0, world.y));
    dim = mix(dim, uWater[0] * 0.35 + c * vec3(0.03, 0.05, 0.08), dark);
    // Warm lanterns inside the ship.
    float near = min(distance(world, uLamp[0]), min(distance(world, uLamp[1]), distance(world, uLamp[2])));
    // Each light is only worked out where it can reach.
    if (near < 9.9) dim = mix(dim, c * vec3(1.0, 0.84, 0.62), (1.0 - smoothstep(1.5, 9.0, near + (noise(world * 1.2) - 0.5) * 1.6)) * 0.9);
    // Jellyfish light the way in the deep and at night.
    if (uJelly[0].w + uJelly[1].w + uJelly[2].w + uJelly[3].w > 0.0) {
      vec4 far = vec4(distance(world, uJelly[0].xyz), distance(world, uJelly[1].xyz), distance(world, uJelly[2].xyz), distance(world, uJelly[3].xyz));
      if (min(min(far.x, far.y), min(far.z, far.w)) < 9.5) {
        vec4 pale = vec4(uJelly[0].w, uJelly[1].w, uJelly[2].w, uJelly[3].w) * (1.0 - smoothstep(1.0, 8.5, far + (noise(world * 1.1) - 0.5) * 1.8));
        dim = mix(dim, c * vec3(0.72, 0.92, 0.98), max(max(pale.x, pale.y), max(pale.z, pale.w)) * 0.6);
      }
    }
    float reach = distance(world, uFish);
    if (reach > 9.2) return dim;
    float lamp = 1.0 - smoothstep(1.5, 8.5, reach + (noise(world * 1.5) - 0.5) * 1.2);
    return mix(dim, c * vec3(0.86, 0.97, 0.93), lamp * mix(0.8 * uGlow * (1.0 - 0.6 * uSunny), 0.75, dark));
  }
  vec3 fogged(vec3 c, vec3 world) {
    vec3 ray = world - cameraPosition;
    float d = length(ray);
    vec3 far = mix(waterColor(ray / d), uWater[0] * 0.3, caveDark(world) * max(caveDark(cameraPosition), 1.0 - smoothstep(15.0, 45.0, d)));
    return mix(far, c + halo(ray / d, d), exp(-pow(d * 0.019, 1.5)));
  }
  vec3 threeTones(vec3 t[3], float light) {
    return mix(mix(t[0], t[1], edge(0.42, light)), t[2], edge(0.80, light));
  }
`

const vertexShader = (head, move) => /* glsl */ `
  ${block}
  varying vec3 vObj;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vSeed;
  #ifdef FISH
    attribute vec3 aInfo; // part, u, v (v: 0 at the fin base, 1 at its edge)
    varying vec3 vInfo;
    uniform float uPhase, uAmp, uBend, uPaddle;
  #else
    attribute float aGrow; // 0 at the root, 1 at the tip
    varying float vGrow;
    uniform float uFlex;
    ${constant('uStream', current.points)}
    // Pull of the ocean current on whatever grows near it.
    vec2 streamAt(vec2 at) {
      vec2 pull = vec2(0.0);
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
    mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
      place = modelMatrix * instanceMatrix;
    #endif
    vSeed = fract(place[3].x * 0.731 + place[3].z * 0.417);
    vec4 w = place * vec4(p, 1.0);
    vNormalW = mat3(place) * n;
    #ifndef FISH
      vGrow = aGrow;
      if (uFlex > 0.0) {
        float lift = aGrow * aGrow * uFlex;
        float beat = uTime * 0.9 + w.x * 0.22 + w.z * 0.17;
        w.x += (sin(beat) + 0.4 * sin(beat * 2.3 + aGrow * 3.0)) * lift * 0.45 * uSway;
        w.z += cos(beat * 0.8 + aGrow * 2.0) * lift * 0.35 * uSway;
        w.xz += (uTide * 0.6 + streamAt(place[3].xz) * (1.1 + 0.3 * sin(uTime * 2.6 - w.z * 0.5))) * lift;
        // Wakes: where the fish was during the last second, fading out.
        vec3 push = vec3(0.0);
        // Mostly one direction per plant, so it leans over instead of swelling.
        vec3 stem = mix(w.xyz, vec3(place[3].x, w.y, place[3].z), 0.75);
        for (int i = 0; i < ${WAKES}; i++) {
          vec3 d = stem - uWake[i].xyz;
          float r = length(d) + 0.001;
          push += d / r * uWake[i].w * (1.0 - smoothstep(0.0, 2.6, r));
        }
        push *= min(1.0, 1.0 / (length(push) + 0.001));
        w.xyz += (push - vec3(0.0, 0.35 * length(push), 0.0)) * aGrow * min(1.1, 0.35 + uFlex);
      }
    #endif
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

// paint: GLSL that receives N and light, must set vec3 col, and may set vec3 glow.
// fixed: colours that never change and are not shared with another material, by name.
// move: GLSL that may change the local position p and normal n; vertexHead declares what it needs.
export const gouache = ({ paint, uniforms = {}, fixed = {}, defines = {}, head = '', vertexHead = '', move = '', flex = 0 }) =>
  new ShaderMaterial({
    side: DoubleSide,
    defines,
    ...wired,
    uniforms: { ...wired.uniforms, uFlex: { value: flex }, ...uniforms },
    vertexShader: vertexShader(vertexHead, move),
    fragmentShader: /* glsl */ `
      ${common}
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
        float web = edge(0.62, texture(uWeb, beam / 9.0).r) * uSunny
          * smoothstep(-24.0, -8.0, vWorld.y) * smoothstep(0.0, 0.5, N.y) * (1.0 - caveDark(vWorld));
        vec3 col, glow = vec3(0.0);
        ${paint}
        #ifdef FISH
          // The visitor must always read, however dark the water.
          col = mix(shade(col, vWorld), col, 0.7) * mix(murk(vWorld), vec3(1.0), 0.3);
        #else
          // A stroke of light along the upper contours, where the water behind shines through.
          float contour = 1.0 - abs(dot(N, normalize(cameraPosition - vWorld)));
          col = mix(col, col * 1.12 + uWater[2] * 0.16, edge(0.62, contour * (0.62 + 0.38 * N.y)) * 0.75 * (0.3 + 0.7 * uSunny));
          col = shade(col, vWorld) * murk(vWorld);
        #endif
        gl_FragColor = vec4(fogged(col + glow, vWorld) * (1.0 + paper()), 1.0);
        if (uMask > 0.5) gl_FragColor.a = min(1.0, max(glow.r, max(glow.g, glow.b)) * 1.5) * exp(-pow(distance(vWorld, cameraPosition) * 0.019, 1.5));
        #include <colorspace_fragment>
      }
    `,
  })
