// The floor of the bay as the graphics card reads it. One picture of the whole bay says how high the ground is and what covers it;
// one small tile that repeats holds the relief. Together they lift the ground near the lens, paint it and sow the turf.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, RGBAFormat, Vector3, WebGLRenderTarget } from 'three'
import { painter, pass } from './light.js'
import { bottom, EDGE, rockiness, VOLCANO } from './world.js'

const { clamp, smoothstep } = MathUtils

// The sheet of sand, with one grid point per unit.
export const SAND = { x: 114, z0: -82, z1: 274 }
const W = SAND.x * 2 + 1, H = SAND.z1 - SAND.z0 + 1
export const TURF = 2, FOOT = 3
// How far the fine sheet reaches around the lens.
export const NEAR = 10

// Height, rock, turf and the shade at the foot of things, for every grid point.
export const cover = new Float32Array(W * H * 4)
export const bed = {
  uBed: { value: Object.assign(new DataTexture(new Uint16Array(cover.length), W, H, RGBAFormat, HalfFloatType), { minFilter: LinearFilter, magFilter: LinearFilter }) },
  uRelief: { value: null },
  uFine: { value: new Vector3() }, // middle of the fine sheet around the lens, and 1 while it is there
}

export function survey() {
  for (let i = 0; i < W * H; i++) {
    const x = i % W - SAND.x, z = Math.floor(i / W) + SAND.z0, rock = rockiness(x, z)
    // Turf likes the skirts of the rocks, in drifts, and needs the sun.
    const skirt = smoothstep(rock, 0.05, 0.18) * (1 - smoothstep(rock, 0.3, 0.5)) * (0.5 + 0.5 * Math.sin(x * 0.35 + 2 * Math.sin(z * 0.21))) * (1 - smoothstep(z, 130, 165))
    // It runs on under the volcano, which has a shape of its own, see deep.js, and throws its shade on the sand around it.
    cover[i * 4] = bottom(x, z)
    cover[i * 4 + 1] = rock
    cover[i * 4 + TURF] = skirt * 0.8
    cover[i * 4 + FOOT] = 0.55 * (1 - smoothstep(Math.hypot(x - VOLCANO.x, z - VOLCANO.z), VOLCANO.wide - 1, VOLCANO.wide + 3))
  }
}
// How high the ground is drawn: the sheet lies straight between the points of its grid, so on a crest or a brink it is lower than floor() says.
export function drawn(x, z) {
  const i = clamp(Math.floor(x) + SAND.x, 0, W - 2), j = clamp(Math.floor(z) - SAND.z0, 0, H - 2), u = x + SAND.x - i, v = z - SAND.z0 - j
  const at = (a, b) => cover[((j + b) * W + i + a) * 4], a = at(0, 1), b = at(1, 0), c = u + v < 1 ? at(0, 0) : at(1, 1)
  return u + v < 1 ? c + (b - c) * u + (a - c) * v : c + (a - c) * (1 - u) + (b - c) * (1 - v)
}
// Raises one of the covers around a spot, as much as much(x, y, z) says.
export function stamp(kind, at, reach, much) {
  for (let z = Math.max(SAND.z0, Math.ceil(at.z - reach)); z <= Math.min(SAND.z1, at.z + reach); z++) for (let x = Math.max(-SAND.x, Math.ceil(at.x - reach)); x <= Math.min(SAND.x, at.x + reach); x++) {
    const i = ((z - SAND.z0) * W + x + SAND.x) * 4
    cover[i + kind] = Math.max(cover[i + kind], much(x, cover[i], z))
  }
}
export function publish() {
  const { value } = bed.uBed
  value.image.data.set(cover.map(DataUtils.toHalfFloat))
  value.needsUpdate = true
}

export const BED = /* glsl */ `
  uniform sampler2D uBed, uRelief;
  uniform vec3 uFine;
  vec4 bedAt(vec2 at) { return texture(uBed, (at + vec2(${SAND.x}.5, ${-SAND.z0}.5)) / vec2(${W}.0, ${H}.0)); }
  // Where on the tile a spot of the ground lies. For the points of a sheet: between them it is as good as straight.
  vec2 tileAt(vec3 p) {
    vec2 at = p.xz, o = (at - vec2(0.0, ${EDGE.z.toFixed(1)})) / vec2(${EDGE.rx.toFixed(1)}, ${EDGE.rz.toFixed(1)});
    float out1 = length(o);
    // The wall behind the rim is rolled out flat from its top, so nothing painted on it stretches.
    if (out1 > 1.04) at += normalize(o / vec2(${EDGE.rx.toFixed(1)}, ${EDGE.rz.toFixed(1)})) * smoothstep(1.04, 1.09, out1) * (4.0 - 25.0 * smoothstep(58.5, 195.0, p.z) - p.y);
    // Bent a little, so that nobody sees it repeat.
    return at / 12.0 + 0.11 * vec2(sin(at.y * 0.19 + 2.0 * sin(at.x * 0.07)), sin(at.x * 0.23 + 3.0 * sin(at.y * 0.05)));
  }
  // How high the ground is drawn. On the fine sheet the relief lifts it point by point, and it is flat again where that sheet ends. Never
  // far from what floor() says, or whatever stands there would hang in the air once the lens comes near.
  float groundAt(vec2 at) {
    vec4 lies = bedAt(at);
    vec3 p = vec3(at.x, lies.r, at.y);
    float lifted = uFine.z * smoothstep(${NEAR - 1.5}, 5.0, distance(p, cameraPosition));
    if (lifted > 0.0) {
      vec4 relief = textureLod(uRelief, tileAt(p), 2.5);
      p.y += mix((relief.r - 0.7) * 0.14, (relief.g - 0.6) * 0.2, smoothstep(0.3, 0.46, lies.g)) * lifted;
    }
    return p.y;
  }
`
// For animals that walk. One that has gone as far as to from its home stands on the ground there and leans with it, and not with the
// slope of its home: how much higher the ground is under its feet, in front, behind and on both sides.
export const WALK = /* glsl */ `
  float higher(vec2 at) { vec3 under = (instanceMatrix * vec4(at.x, 0.0, at.y, 1.0)).xyz; return groundAt(under.xz) - under.y; }
  vec3 walk(vec3 p, vec2 to) {
    vec2 r = vec2(0.35, 0.0);
    vec4 d = vec4(higher(to + r), higher(to - r), higher(to + r.yx), higher(to - r.yx));
    float rise = dot(d, vec4(0.25)) + dot(vec2(d.x - d.y, d.z - d.w), p.xz - to) / 0.7;
    return p + vec3(instanceMatrix[0].y, instanceMatrix[1].y, instanceMatrix[2].y) * rise / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
  }
`

// Paints the tile: height of the ripples, of the rock, of the pebbles, and loose grain. Returns the function that does it, for
// when the graphics card forgets its pictures.
export function createRelief(renderer) {
  const target = new WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const tile = pass({}, /* glsl */ `
    float dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // Soft noise of n squares across that meets itself at the edges of the tile.
    float soft(float n, float own) {
      vec2 p = vUv * n, i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(dice(i + own), dice(mod(i + vec2(1.0, 0.0), n) + own), f.x), mix(dice(mod(i + vec2(0.0, 1.0), n) + own), dice(mod(i + 1.0, n) + own), f.x), f.y);
    }
    float rough(float n, float own) { return (soft(n, own) * 8.0 + soft(n * 2.0, own) * 4.0 + soft(n * 4.0, own) * 2.0 + soft(n * 8.0, own)) / 15.0; }
    // How far the two nearest points of a loose grid of n squares are, and the dice of the nearest.
    vec3 cells(float n, float own) {
      vec2 p = vUv * n, i = floor(p);
      vec3 near = vec3(9.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = i + vec2(x, y), id = mod(c, n) + own;
        float d = distance(p, c + 0.15 + 0.7 * vec2(dice(id), dice(id + 7.0)));
        if (d < near.x) near = vec3(d, near.x, dice(id + 13.0)); else near.y = min(near.y, d);
      }
      return near;
    }
    void main() {
      // Two trains of ripples that take turns, so crests fork as they do on real sand.
      float bend = rough(4.0, 1.0) * 9.0, turns = smoothstep(0.4, 0.6, soft(3.0, 40.0));
      float ripple = 0.5 + 0.5 * mix(sin(6.28318 * (vUv.y * 11.0 + vUv.x * 3.0) + bend), sin(6.28318 * (vUv.y * 12.0 + vUv.x * 2.0) + bend), turns);
      // Blocks with cracks between them, worn by the water.
      vec3 block = cells(8.0, 90.0), stone = cells(34.0, 200.0);
      float rock = (0.75 - block.x * 0.6 + 0.3 * (rough(8.0, 130.0) - 0.5)) * (0.55 + 0.45 * smoothstep(0.0, 0.16, block.y - block.x));
      float pebble = max(0.0, 1.0 - stone.x / (0.18 + 0.3 * stone.z));
      gl_FragColor = vec4(ripple * 0.85 + 0.15 * soft(64.0, 20.0), clamp(rock * 1.2, 0.0, 1.0), sqrt(pebble), clamp((rough(16.0, 60.0) - 0.5) * 1.9 + 0.5, 0.0, 1.0)); }`)
  const draw = painter(renderer, target, tile)
  bed.uRelief.value = target.texture
  return () => { draw(tile, target); renderer.setRenderTarget(null) }
}
