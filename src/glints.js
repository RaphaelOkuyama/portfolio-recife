// What the great moments are painted with, see shows.js: strokes, glows and sparks, which add their light to what is behind them, and
// clouds, which cover it. The graphics card alone moves them, from the time and from a few dice of their own.
import {
  AddEquation, BufferGeometry, CustomBlending, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, ShaderMaterial, SrcAlphaFactor, Vector4, ZeroFactor,
} from 'three'
import { block, common, SOFT, wired } from './gouache.js'
import { DULL } from './sea.js'
import { random, SURFACE } from './world.js'

// Alpha stays as it is, because there the bloom looks for what glows.
export const ADDS = {
  transparent: true, depthWrite: false, side: DoubleSide,
  blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
}
const OUT = '\n#include <colorspace_fragment>\n', PLACE = 'gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));'
const RIGHT = 'vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])', UP = 'vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])'
const look = (uniforms, vertexShader, fragmentShader, blend = ADDS) => new ShaderMaterial({ ...ADDS, ...blend, ...wired, uniforms: { ...wired.uniforms, ...uniforms }, vertexShader: `${block} ${vertexShader}`, fragmentShader: fragmentShader.replace('OUT', OUT) })
const loose = (mesh, order) => Object.assign(mesh, { frustumCulled: false, renderOrder: order })
// Four numbers from 0 to 1 for each of them, the same at every visit.
export function dealt(n, seed) {
  const dice = random(seed)
  return Float32Array.from({ length: n * 4 }, dice)
}
const many = (shape, n, seed) => {
  const g = new InstancedBufferGeometry().copy(shape)
  g.instanceCount = n
  return g.setAttribute('aSeed', new InstancedBufferAttribute(dealt(n, seed), 4))
}

// Strokes along lines, turned to the lens. path: GLSL that sets, for the part of the line at u (0 to 1), its place p, the way it runs there,
// how wide it is and its light, from aSeed and the uniforms. It fades at both ends, and near the lens, where a stroke would be a beam.
// covers: it hides what is behind it, like paint, instead of adding its light.
export const strokes = (n, steps, { seed = 1, uniforms, head = '', path, order = 20, covers = false }) => loose(new Mesh(many(new PlaneGeometry(1, 2, steps, 1), n, seed), look(uniforms, /* glsl */ `
  attribute vec4 aSeed; varying vec3 vLight; varying vec2 vAt; ${head}
  void main() {
    float u = uv.x, wide = 0.1; vec3 p = vec3(0.0), way = vec3(0.0, 1.0, 0.0), light = vec3(0.0);
    ${path}
    p += normalize(cross(way, cameraPosition - p) + vec3(1e-5)) * wide * 0.5 * position.y;
    float far = distance(p, cameraPosition);
    vLight = light * smoothstep(0.8, 4.0, far) * exp(-far * 0.012);
    vAt = vec2(u, position.y);
    ${PLACE}
    // Whatever is out goes behind the lens, where it costs nothing.
    if (dot(light, light) < 1e-5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  }`, covers
  ? 'varying vec3 vLight; varying vec2 vAt; void main() { gl_FragColor = vec4(vLight * (1.15 - 0.5 * abs(vAt.y)), smoothstep(1.0, 0.55, abs(vAt.y)) * smoothstep(0.0, 0.5, vAt.x) * smoothstep(1.0, 0.96, vAt.x)); OUT }'
  : 'varying vec3 vLight; varying vec2 vAt; void main() { gl_FragColor = vec4(vLight * pow(1.0 - abs(vAt.y), 1.5) * smoothstep(0.0, 0.35, vAt.x) * smoothstep(1.0, 0.6, vAt.x), 0.0); OUT }', covers ? DULL : ADDS)), order)

// Round glows turned to the lens. path sets p, its radius r, its light and hollow: 0 for a glow, 1 for a bubble, 2 for a ring that runs outward.
export const glows = (n, { seed = 2, uniforms, head = '', path, order = 21 }) => loose(new Mesh(many(new PlaneGeometry(2, 2), n, seed), look(uniforms, /* glsl */ `
  attribute vec4 aSeed; varying vec3 vLight; varying vec2 vAt; varying float vHollow; ${head}
  void main() {
    float r = 0.1, hollow = 0.0; vec3 p = vec3(0.0), light = vec3(0.0);
    ${path}
    vLight = light * exp(-distance(p, cameraPosition) * 0.012); vAt = position.xy; vHollow = hollow;
    p += (${RIGHT} * position.x + ${UP} * position.y) * r;
    ${PLACE}
    if (r <= 0.0 || dot(light, light) < 1e-5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  }`, /* glsl */ `varying vec3 vLight; varying vec2 vAt; varying float vHollow; void main() {
    float d = length(vAt);
    if (d > 1.0) discard;
    float soft = exp(-d * d * 5.0) * smoothstep(1.0, 0.6, d), rim = smoothstep(0.98, 0.9, d) * (0.10 + 0.9 * smoothstep(0.62, 0.95, d)) + smoothstep(0.3, 0.12, length(vAt - vec2(-0.36, 0.42)));
    if (vHollow > 1.5) rim = exp(-pow((d - 0.9) * 22.0, 2.0)) + 0.4 * exp(-pow((d - 0.82) * 8.0, 2.0));
    gl_FragColor = vec4(vLight * mix(soft, rim, min(1.0, vHollow)), 0.0); OUT }`)), order)

// Sparks: the same as the glows, but small and cheap, for hundreds or thousands of them. size: their radius.
export function sparks(n, { seed = 3, uniforms, head = '', path, order = 22 }) {
  const g = new BufferGeometry()
  // Three.js wants a position to count them by.
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute('aSeed', new Float32BufferAttribute(dealt(n, seed), 4))
  return loose(new Points(g, look(uniforms, /* glsl */ `
    attribute vec4 aSeed; varying vec3 vLight; varying float vHollow; ${head}
    void main() {
      float r = 0.03, hollow = 0.0; vec3 p = vec3(0.0), light = vec3(0.0);
      ${path}
      float far = distance(p, cameraPosition);
      vLight = light * smoothstep(0.3, 1.6, far) * exp(-far * 0.012); vHollow = hollow;
      ${PLACE}
      // Under two points wide it grows fainter instead of smaller, or it would flicker.
      float size = uScale * r * 2.0 / gl_Position.w;
      vLight *= min(1.0, size * size / 4.0);
      gl_PointSize = dot(light, light) < 1e-5 ? 0.0 : clamp(size, 2.0, 120.0);
      if (gl_PointSize == 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
    }`, /* glsl */ `varying vec3 vLight; varying float vHollow; void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);
      if (d > 1.0) discard;
      float soft = exp(-d * d * 4.0) * smoothstep(1.0, 0.6, d), rim = smoothstep(0.98, 0.86, d) * (0.10 + 0.9 * smoothstep(0.55, 0.92, d)) + smoothstep(0.34, 0.12, length(q - vec2(-0.36, -0.42)));
      gl_FragColor = vec4(vLight * mix(soft, rim, vHollow), 0.0); OUT }`)), order)
}

// Clouds of dust, ink or foam: torn, painted light above and dark below, turned to the lens. path sets p, the radius r, torn (0 whole, 1 nearly
// gone) and thick (0 to 1). paint sets col from light and billow. soft: how gradually it ends.
export const puffs = (n, { seed = 4, uniforms, head = '', path, paint, order = 19, soft = 0.4 }) => loose(new Mesh(many(new PlaneGeometry(2, 2), n, seed), new ShaderMaterial({
  ...ADDS, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, ...wired, uniforms: { ...wired.uniforms, ...uniforms },
  vertexShader: /* glsl */ `${block}
    attribute vec4 aSeed; varying vec3 vWorld; varying vec2 vAt, vTurned; varying vec4 vPuff; ${head}
    void main() {
      float r = 1.0, torn = 0.2, thick = 1.0; vec3 p = vec3(0.0);
      ${path}
      // Its paint never reaches the rim, and the less so the more it is torn, see a below. What stays empty is left out.
      float turned = aSeed.x * 40.0; vec2 at = position.xy * max(0.0, 1.0 - torn / 3.1);
      vAt = at; vTurned = mat2(cos(turned), sin(turned), -sin(turned), cos(turned)) * at;
      p += (${RIGHT} * at.x + ${UP} * at.y) * r;
      // Nobody flies through a wall of it.
      vPuff = vec4(torn, thick * smoothstep(0.5 * r, 1.6 * r + 1.0, distance(p, cameraPosition)), aSeed.y * 40.0 + aSeed.z * 9.0, aSeed.w); vWorld = p;
      ${PLACE}
      if (vPuff.y < 0.004 || r <= 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `${common} ${SOFT}
    varying vec3 vWorld; varying vec2 vAt, vTurned; varying vec4 vPuff; ${head}
    void main() {
      float whole = 1.0 - length(vAt);
      if (whole * 3.1 < vPuff.x) discard;
      float billow = noise(vec3(vTurned * 1.7, vPuff.z)) * 0.5 + noise(vec3(vTurned * 3.9, vPuff.z + 9.0)) * 0.32 + noise(vec3(vTurned * 8.6, vPuff.z + 20.0)) * 0.18;
      float a = smoothstep(vPuff.x, vPuff.x + ${soft.toFixed(2)}, whole * (0.3 + 2.8 * billow)) * vPuff.y, light = 0.5 + 0.34 * vAt.y + (billow - 0.5) * 1.5;
      if (a < 0.01) discard;
      vec3 col = vec3(0.5);
      ${paint}
      gl_FragColor = vec4(fogged(col, mix(cameraPosition, vWorld, 0.7), 0.0), a);
      #include <colorspace_fragment>
    }`,
})), order)

// Flat paint for water in the air: glassy where it is thick and the light comes through, white where it breaks. It burns blue at night.
export const WET = /* glsl */ `
  vec3 wet(float light, float white, vec3 dir) {
    float through = max(0.0, dot(dir, SUN_AT)) * uSunny;
    vec3 c = mix(mix(uWater[1], uWater[2], 0.12), mix(uWater[1], uWater[2], 0.6), edge(0.34, light));
    c = mix(c, uWater[2] * vec3(0.92, 1.12, 1.05), edge(0.58, light + 0.24 * through));
    return mix(c, mix(uWater[2], vec3(0.96, 1.0, 0.98), 0.92) * (1.0 - 0.62 * NIGHT), white);
  }
  float fire(float white) { return uGlow > 0.7 ? (0.10 + 0.34 * white) * NIGHT : 0.0; }`
export const FOAM = 'mix(vec3(0.95, 1.0, 0.98), vec3(0.34, 0.52, 0.66), NIGHT)'

// Drops thrown through the air, drawn out along their way, as a picture shows them. path sets where each is thrown from, p, how fast, v, its
// radius r, and t, the seconds since then, below 0 while it waits. from: a point for each of them, which the path finds in position.
export function drops(n, { seed = 6, uniforms, head = '', path, pull = 9.8, from = new Float32Array(n * 3) }) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(from, 3))
  g.setAttribute('aSeed', new Float32BufferAttribute(dealt(n, seed), 4))
  return loose(new Points(g, new ShaderMaterial({
    ...DULL, ...wired, uniforms: { ...wired.uniforms, ...uniforms },
    vertexShader: /* glsl */ `${block} attribute vec4 aSeed; varying vec3 vWorld; varying vec4 vWay; ${head}
      void main() {
        vec3 p = vec3(0.0), v = vec3(0.0); float r = 0.1, t = -1.0;
        ${path}
        p += v * t - vec3(0.0, ${(pull / 2).toFixed(4)} * t * t, 0.0);
        vWorld = p;
        ${PLACE}
        v.y -= ${pull.toFixed(4)} * t;
        vec4 soon = projectionMatrix * (viewMatrix * vec4(p + v * 0.02, 1.0));
        vec2 way = (soon.xy / soon.w - gl_Position.xy / gl_Position.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
        float pace = length(way) / 0.02 * gl_Position.w / projectionMatrix[1][1], drawn = 1.0 + 0.14 * pace;
        vWay = vec4(normalize(way + vec2(0.0, -1e-6)), drawn, aSeed.z);
        gl_PointSize = t < 0.0 || p.y < SURFACE ? 0.0 : clamp(uScale * r * 2.0 * drawn * smoothstep(0.0, 0.12, t) / gl_Position.w, 1.5, 120.0);
        if (gl_PointSize == 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      }`.replaceAll('SURFACE', SURFACE.toFixed(1)),
    fragmentShader: /* glsl */ `${common} ${WET} varying vec3 vWorld; varying vec4 vWay;
      void main() {
        vec2 q = vec2(gl_PointCoord.x * 2.0 - 1.0, 1.0 - gl_PointCoord.y * 2.0);
        q = vec2(dot(q, vWay.xy), dot(q, vec2(-vWay.y, vWay.x)) * vWay.z);
        // Narrower behind, like anything that falls through air.
        if (dot(q, q) > 1.0 || abs(q.y) > 0.62 + 0.38 * q.x) discard;
        float under = (q.x * vWay.y + q.y * vWay.x) * 0.8, white = edge(-0.42, under + 0.25 * (vWay.w - 0.5));
        gl_FragColor = vec4(wet(0.62 + under * 0.4, white, normalize(vWorld - cameraPosition)) + SEA_FIRE * fire(white), 0.95);
        #include <colorspace_fragment>
      }`,
  })), 4)
}

// The wall of water round something that comes out of the sea or falls into it: a sheet thrown up from an oval on the surface. It leans outward,
// tears from the top, and falls back. long, wide: half the oval. up, out: how fast it rises and spreads, in metres a second.
export function wall({ at, yaw = 0, long, wide, up, out }) {
  const uAge = { value: 99 }, uOval = { value: new Vector4(long, wide, up, out) }
  const mesh = Object.assign(new Mesh(new PlaneGeometry(1, 1, 260, 16), new ShaderMaterial({
    side: DoubleSide, ...wired, uniforms: { ...wired.uniforms, uAge, uOval },
    vertexShader: /* glsl */ `${block} uniform float uAge; uniform vec4 uOval; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        float phi = uv.x * 6.28319, v = uv.y, since = (1.0 - v) * 0.6, t = max(0.0, uAge - since);
        // Jets of all sizes along the rim.
        float jet = 0.80 + 0.14 * sin(phi * 5.0 + 1.3) * sin(phi * 3.0 + 0.4) + 0.10 * sin(phi * 13.0 + 2.0) + 0.09 * sin(phi * 27.0) * sin(phi * 4.0 + 1.0);
        vec2 rim = vec2(cos(phi) * uOval.y, sin(phi) * uOval.x), way = normalize(vec2(cos(phi) / uOval.y, sin(phi) / uOval.x));
        rim += way * t * uOval.w * (0.65 + 0.35 * v) * (0.85 + 0.3 * jet);
        float y = uOval.z * jet * (0.45 + 0.55 * v) * t - 4.9 * t * t;
        vec3 p = (modelMatrix * vec4(rim.x, max(y, -0.9), rim.y, 1.0)).xyz;
        vAt = uv; vWorld = p; gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
      }`,
    fragmentShader: /* glsl */ `${common} ${WET} uniform float uAge; uniform vec4 uOval; varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vec2 q = vec2(vAt.x * uOval.x * 2.0, vAt.y);
        float run = uAge * 1.3, streak = noise(vec3(q.x * 1.5, q.y * 2.0 - run, 3.0)), fine = noise(vec3(q.x * 4.6, q.y * 5.5 - run * 2.0, 8.0)), grain = noise(vec3(q.x * 12.0, q.y * 15.0 - run * 3.0, 15.0));
        float rough = streak * 0.45 + fine * 0.33 + grain * 0.22;
        // It thins out as it grows, first at the top, where it breaks into lace. A low one is gone sooner.
        float old = uAge * 17.0 / uOval.z;
        if (rough < smoothstep(0.35, 1.0, vAt.y) * (0.34 + 0.12 * old) + 0.42 * max(0.0, old - 1.1)) discard;
        vec3 ray = vWorld - cameraPosition; float d = length(ray), light = 0.30 + 0.32 * vAt.y + (streak - 0.5) * 1.0 + (fine - 0.5) * 0.45;
        float white = max(edge(0.50, vAt.y * 0.62 + (fine - 0.5) * 0.9 + (grain - 0.5) * 0.7 + 0.10 * uAge), edge(0.72, fine * 0.62 + grain * 0.5));
        vec3 c = wet(light, white, ray / d);
        c = mix(c, ${FOAM}, edge(0.2, 0.3 - vWorld.y + SURFACE + grain * 0.6));
        float alight = fire(white);
        gl_FragColor = vec4((c + SEA_FIRE * alight) * (1.0 + paper()), signal(alight * 0.8, vWorld));
        #include <colorspace_fragment>
      }`,
  })), { frustumCulled: false, visible: false })
  if (at) mesh.position.copy(at)
  mesh.rotation.y = yaw
  return { mesh, uAge, uOval }
}

// Threads that hang in the water behind what moves fast, nine behind each point. light: GLSL for their colour, from aSeed.
export function wakes(points, { seed = 5, long = 16, wide = 1, light }) {
  const list = Array.from({ length: points * long }, () => new Vector4(0, -999, 0, 0))
  const mesh = strokes(points * 9, (long - 1) * 3, { seed, uniforms: { uTrail: { value: list } }, head: `uniform vec4 uTrail[${points * long}];`, path: /* glsl */ `
    int t = gl_InstanceID % ${points} * ${long}, i = min(int((1.0 - u) * ${long - 1}.0 + 0.01), ${long - 2}); float f = (1.0 - u) * ${long - 1}.0 - float(i);
    vec4 a = uTrail[t + max(0, i - 1)], b = uTrail[t + i], c = uTrail[t + i + 1], d = uTrail[t + min(i + 2, ${long - 1})];
    // Round from place to place, and never toward one that is not there yet.
    if (c.y < -900.0) c = b;
    if (d.y < -900.0) d = c;
    vec3 m = (c.xyz - a.xyz) * 0.5, n = (d.xyz - b.xyz) * 0.5, over = c.xyz - b.xyz, s = 3.0 * over - 2.0 * m - n, r = m + n - 2.0 * over;
    p = b.xyz + f * (m + f * (s + f * r)) + (aSeed.xyz - 0.5) * (0.5 + 1.1 * (1.0 - u)) * ${(1.5 * wide).toFixed(2)}; way = vec3(0.0, 1e-3, 0.0) - m - f * (2.0 * s + 3.0 * f * r);
    wide = (0.04 + 0.065 * aSeed.w) * ${wide.toFixed(2)}; light = ${light} * (0.25 + 0.55 * aSeed.y) * mix(b.w, c.w, f);` })
  let wait = 0
  return {
    mesh,
    clear() { for (const v of list) v.set(0, -999, 0, 0) },
    // at(k, out): where the point k is now. much(pace): how bright a thread it leaves at this many metres a second.
    update(dt, at, much) {
      if ((wait += dt) < 0.05) return
      for (let k = 0; k < points; k++) {
        const from = k * long, last = list[from + 1]
        for (let i = long - 1; i > 0; i--) list[from + i].copy(list[from + i - 1])
        at(k, list[from])
        list[from].w = last.y < -900 ? 0 : much(Math.hypot(list[from].x - last.x, list[from].y - last.y, list[from].z - last.z) / wait)
      }
      wait = 0
    },
  }
}

// A value for every second from a few of them, [second, ...numbers], without corners: how the great moments steer what moves in them.
export const track = (keys) => (t) => {
  let i = 0
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++
  const [a, b, c, d] = [Math.max(0, i - 1), i, i + 1, Math.min(keys.length - 1, i + 2)].map((k) => keys[k]), long = c[0] - b[0], u = Math.min(1, Math.max(0, (t - b[0]) / long)), v = u * u * (3 - 2 * u)
  return b.slice(1).map((from, k) => {
    const to = c[k + 1], into = (to - a[k + 1]) / (c[0] - a[0]), out = (d[k + 1] - from) / (d[0] - b[0])
    return from + (to - from) * v + long * u * (1 - u) * ((1 - u) * into - u * out)
  })
}
