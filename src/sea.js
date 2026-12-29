// Water itself: backdrop, surface, floating life, bubbles, the light trail and the current.
import {
  BackSide, BufferAttribute, BufferGeometry, CustomBlending, Data3DTexture, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, RepeatWrapping, ShaderMaterial, SphereGeometry, SrcAlphaFactor, Vector3, ZeroFactor,
} from 'three'
import { block, common, shared, tones, WAKES, wired } from './gouache.js'
import { cave, caveRing, current, floor, mounds, random, rockiness, SURFACE, warm, WIDE } from './world.js'

const rand = random(5)
const OUT = '\n#include <colorspace_fragment>\n'
const loose = (object) => Object.assign(object, { frustumCulled: false })
// Blends as usual but leaves alpha alone, where the bloom looks for what glows.
export const DULL = {
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
}
const VIEW = 'gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));'

// Open water with two ranges of far reefs, cut out in flat colour, that slide a little as the visitor swims.
const distant = /* glsl */ `
  vec3 distantWater(vec3 dir) {
    vec3 c = behind();
    // Below them there is only water, the same the deep ground fades into: whoever hangs over it must not see where it ends.
    float feet = smoothstep(-0.5, -0.1, dir.y) * (1.0 - uMurk), wide = 2.0 * fwidth(dir.y);
    // None of them is taller than this.
    if (feet <= 0.0 || dir.y > 0.27 - (cameraPosition.y + 6.0) * 0.004) return c;
    vec2 way = normalize(dir.xz);
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      vec3 at = vec3(way * (3.2 + k * 2.2) + cameraPosition.xz * (0.004 + k * 0.005), k * 9.0 + 2.0);
      float top = noise(at) * 0.20 + noise(at * 3.1) * 0.07 + noise(at * 9.0) * 0.02 - 0.05 - k * 0.055 - (cameraPosition.y + 6.0) * 0.004;
      c = mix(c, mix(uWater[1], uWater[0], 0.35 + 0.3 * k), edge(0.0, top - dir.y, wide) * (0.26 + 0.14 * k) * feet);
    }
    return c;
  }`

// What lies behind everything, and the surface, are painted one way for a lens under the water and another way for one above it. Both in one
// shader cost the card as much as if it always worked out the two.
const backdrop = (above) => {
  const m = loose(new Mesh(new SphereGeometry(400, 32, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false, ...wired,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }',
    fragmentShader: `${common} ${above ? '' : distant} varying vec3 vDir; void main() {
      vec3 dir = normalize(vDir);
      vec3 c = ${above ? 'skyColor' : 'distantWater'}(dir);
      gl_FragColor = vec4(c * (1.0 + paper()), 1.0 - 0.5 * uMask); ${OUT} }`,
  })))
  // After everything solid, so hidden water is never painted.
  m.renderOrder = 2
  return m
}

// Heights thrown for the corners of a grid, four neighbours to a spot, and the same grid a moment later in the next layer.
const SWELL = [128, 16]
function swell() {
  const [N, LAYERS] = SWELL, dice = random(23), high = Uint8Array.from({ length: N * N * LAYERS }, () => dice() * 256), out = new Uint8Array(high.length * 4)
  for (let l = 0; l < LAYERS; l++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const at = (x, y) => high[(l * N + (y % N)) * N + (x % N)]
    out.set([at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)], ((l * N + j) * N + i) * 4)
  }
  const map = new Data3DTexture(out, N, N, LAYERS)
  map.minFilter = map.magFilter = LinearFilter
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping
  map.needsUpdate = true
  return map
}
const waves = /* glsl */ `
  uniform highp sampler3D uSwell;
  // Noise with its exact slope, so waves get real facets. One look brings the four corners around x, blended between two moments.
  vec3 relief(vec2 x, float time) {
    vec2 i = floor(x), f = x - i, u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
    float l = floor(time), r = time - l;
    vec4 h = textureLod(uSwell, vec3((i + 0.5) / ${SWELL[0]}.0, (l + r * r * (3.0 - 2.0 * r) + 0.5) / ${SWELL[1]}.0), 0.0);
    vec2 on = mix(h.xy, h.zw, u.y);
    return vec3(mix(on.x, on.y, u.x), du * vec2(on.y - on.x, mix(h.z - h.x, h.w - h.y, u.x)));
  }
  // Height and slope of the first few of three trains of waves; the small ones fade before they turn into noise.
  vec3 waves(vec2 q, float d, int trains) {
    vec3 sum = vec3(0.0);
    vec4 train[3] = vec4[3](vec4(0.10, 0.24, 1.5, 0.3), vec4(0.34, 0.75, 0.46, 0.6), vec4(1.2, 2.5, 0.13 * exp(-d * 0.035), 1.1));
    mat2 turn = mat2(1.0);
    for (int i = 0; i < trains; i++) {
      vec4 w = train[i];
      vec2 p = turn * q;
      vec3 n = relief(p * w.xy + float(i) * 31.0, uTime * w.w);
      sum += w.z * (1.0 + 0.7 * uStorm) * vec3(n.x - 0.5, (n.yz * w.xy) * turn);
      turn = mat2(0.88, 0.47, -0.47, 0.88) * turn;
    }
    return sum;
  }`
// Rings around the lens, closer together near it, so few points are enough to lift the swell.
function rings() {
  const RINGS = 36, SPOKES = 64, position = [], index = []
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SPOKES; j++) {
    const r = i * 1.5 + 640 * (i / RINGS) ** 6, a = (j / SPOKES) * Math.PI * 2, at = i * SPOKES + j, on = i * SPOKES + (j + 1) % SPOKES
    position.push(Math.cos(a) * r, 0, Math.sin(a) * r)
    if (i < RINGS) index.push(at, at + SPOKES, on, on, at + SPOKES, on + SPOKES)
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index)
}
const surface = (above, shape, uSwell) => Object.assign(loose(new Mesh(shape, new ShaderMaterial({
  side: DoubleSide, ...wired, uniforms: { ...wired.uniforms, uSwell },
  // The widest waves really rise. They lie flat at the lens, so the surface never cuts through it.
  vertexShader: `${block} ${waves} varying vec3 vWorld; void main() {
    float d = length(position.xz);
    // From below the haze hides it past here, and the backdrop paints the same water for much less.
    ${above ? '' : 'd = min(d, 140.0);'}
    vec3 p = vec3(cameraPosition.x, ${SURFACE.toFixed(1)}, cameraPosition.z) + (d > 0.0 ? normalize(position) * d : position);
    p.y += waves(p.xz, d, 1).x * smoothstep(4.0, 16.0, d) * smoothstep(150.0, 50.0, d);
    vWorld = p; ${VIEW} }`,
  fragmentShader: `${common} ${above ? '' : distant} ${waves} varying vec3 vWorld;
  void main() {
    vec3 ray = vWorld - cameraPosition;
    float d = length(ray);
    vec3 dir = ray / d, c;
    vec2 q = vWorld.xz;
    vec3 wave = waves(q, d, 3);
    float alight = 0.0;
    // Rain: small rings that open and vanish.
    float rain = 0.0;
    if (uStorm > 0.0) {
      vec2 cell = floor(q * 0.9), at = fract(q * 0.9) - 0.5;
      float drop = fract(uTime * 1.1 + hash(vec3(cell, 4.0)));
      rain = (1.0 - abs(length(at) - drop * 0.42) * 16.0) * (1.0 - drop) * uStorm * exp(-d * 0.04) + apart();
    }
    ${above ? `
      // Ripples too small for the waves break up what the swell would leave smooth. Looked up as slopes, they need no facets.
      vec2 ripple = vec2(noise(vec3(q * vec2(2.2, 4.6), uTime * 1.1)), noise(vec3(q * vec2(3.0, 3.8) + 40.0, uTime * 0.9))) - 0.5;
      vec2 slope = wave.yz + ripple * 0.3 * exp(-d * 0.035);
      vec3 N = normalize(vec3(-slope.x, 1.0 + d * 0.006, -slope.y));
      vec3 back = reflect(dir, N);
      back.y = abs(back.y);
      // Flat strokes of colour: hollows, slopes, lit slopes.
      float lit = 0.5 - (slope.y * 0.9 + slope.x * 0.35) * 1.5 + wave.x * 0.28, clear = 1.0 - 0.8 * uStorm;
      c = mix(mix(uWater[0], uWater[1], 0.25), mix(uWater[0], uWater[1], 0.7), edge(0.36, lit));
      c = mix(c, uWater[1], edge(0.52, lit));
      c = mix(c, mix(uWater[1], uWater[2], 0.6), edge(0.70, lit));
      // Whoever flies high sees through it, straight down: pale over what stands near the surface, dark over the deep.
      float high = max(0.0, cameraPosition.y - SURFACE - 4.0);
      if (high > 0.0) {
        vec3 on = (uShadeAt * vec4(vWorld + vec3(slope.x, 0.0, slope.y) * 2.5, 1.0)).xyz;
        if (max(abs(on.x - 0.5), abs(on.y - 0.5)) < 0.5) {
          vec4 rough = textureLod(uBlocks, on.xy, 0.0) * vec4(0.99611, 0.00389105, 0.99611, 0.00389105);
          float shoal = smoothstep(47.0, 17.0, (rough.x + rough.y - on.z) * 339.0 + (ripple.x + ripple.y) * 5.0);
          vec3 seen = mix(mix(uWater[0], uWater[1], 0.35), uWater[1], edge(0.22, shoal));
          seen = mix(mix(seen, mix(uWater[1], uWater[2], 0.75), edge(0.46, shoal)), uWater[2] * vec3(1.08, 1.12, 1.02), edge(0.70, shoal));
          c = mix(c, seen, 0.78 * smoothstep(0.0, 9.0, high) * smoothstep(0.10, 0.55, -dir.y));
        }
      }
      float graze = pow(1.0 - max(0.0, dot(-dir, N)), 3.0);
      c = mix(c, mix(uSky[0], uSky[1], smoothstep(0.0, 0.6, back.y)), wash(graze, 5.0) * 0.6);
      // The sun shines through the thin tops of the waves between it and the lens.
      c = mix(c, uWater[2] * vec3(0.85, 1.12, 1.04), edge(0.42, wave.x * 0.8 + slope.y * 0.7) * 0.8 * clear * max(0.0, dot(dir, SUN_AT)));
      // Foam gathers on the crests and trails behind them as lace.
      float crest = wave.x + (noise(vec3(q * vec2(2.2, 5.0), uTime * 0.8)) - 0.5) * 0.5;
      float lace = 1.0 - abs(noise(vec3(q * vec2(0.9, 1.6) + wave.yz * 0.8, uTime * 0.2)) - 0.5) * 9.0;
      float foam = max(edge(0.74 - 0.18 * uStorm, crest), edge(0.62, lace * smoothstep(0.05, 0.5, crest)));
      c = mix(c, vec3(0.93, 1.0, 0.97), foam * 0.85 * exp(-d * 0.02));
      alight = max(edge(0.58, crest), foam) * exp(-d * 0.025);
      // The sun breaks into flecks on the slopes that face it, each with a rim of lit water: small ones by the lens, where one would grow into a sheet.
      float off = -distance(back + vec3(ripple.x, 0.0, ripple.y) * 0.7 * exp(-d * 0.05), SUN_AT), size = mix(0.10, 0.17, smoothstep(5.0, 40.0, d));
      c = mix(c, uWater[2] * 1.35, edge(-size * 1.5, off) * 0.7 * clear);
      c = mix(c, vec3(1.0, 0.97, 0.9), edge(-size, off) * 0.95 * clear);
      c = mix(skyColor(normalize(vec3(dir.x, 0.0, dir.z))), c, exp(-pow(d * 0.007 / (1.0 + 0.035 * high), 1.4)));
    ` : `
      // From below the sky fits in a round window overhead; around it the surface mirrors the deep.
      float look = dir.y + dot(wave.yz, dir.xz) * 0.55 + wave.x * 0.10;
      vec3 sky = mix(uWater[2], vec3(1.0, 0.98, 0.9), 0.25 + 0.45 * uSunny) * (1.0 - 0.35 * uStorm) + uFlash * 0.5;
      c = mix(behind(), uWater[2], 0.35 * edge(0.18, look) + 0.45 * edge(0.42, look));
      c = mix(c, sky, 0.55 * edge(0.60, look) + 0.45 * edge(0.72, look));
      // Folds of the waves draw thin bright lines.
      float fold = 1.0 - abs(wave.x * 1.3 + wave.y * 0.6) * 9.0;
      c = mix(c, sky, edge(0.35, fold) * 0.4 * uSunny * exp(-d * 0.03));
      alight = edge(0.35, fold) * 0.5 * exp(-d * 0.04);
      // While the lure is the only lamp the distance is dark already: dimmed twice, it drew a line along the horizon.
      c = mix(distantWater(dir), c * (1.0 - 0.95 * uMurk) + (uMurk > 0.0 ? halo(dir, d) + apart() : vec3(0.0)), exp(-pow(d * 0.02, 1.5)));
    `}
    c = mix(c, uWater[2] * 1.25, 0.6 * edge(0.3, rain) * (1.0 - uMurk));
    // Rings and foam where the fish came through, or something larger, which leaves lace behind.
    float age = uSplash.z / sqrt(uSplash.w), ring = 0.0;
    if (age < 2.4) {
      float away = distance(vWorld.xz, uSplash.xy) / uSplash.w + (noise(vec3(vWorld.xz * 1.6 / uSplash.w, uTime)) - 0.5) * 0.7;
      ring = max(1.0 - abs(away - age * 3.4) * 1.6, 1.0 - abs(away - age * 1.9) * 2.4);
      ring = max(ring, 1.0 - away / (1.5 - age * 0.6));
      if (uSplash.w > 1.0) ring = min(ring, 0.75) - 1.5 * abs(noise(vec3(vWorld.xz * 0.55 + wave.yz * 0.5, uTime * 0.25)) - 0.5) - 1.1 * abs(noise(vec3(vWorld.xz * 1.7, uTime * 0.4)) - 0.5) - 0.12 * away + 0.12;
      ring = edge(0.35, ring) * exp(-age * 1.1);
      c = mix(c, vec3(0.93, 1.0, 0.97), ring);
    }
    // At night the breaking crests, and whatever the fish touches, shine on their own.
    alight = uGlow > 0.7 ? max(max(alight * 0.55, ring), stirred(vWorld)) * NIGHT * (1.0 - uMurk) : 0.0;
    gl_FragColor = vec4((c + SEA_FIRE * alight) * (1.0 + paper()), signal(alight * 0.8, vWorld)); ${OUT} }`,
}))), { renderOrder: 1.5 })

// Drops thrown up when the fish breaks the surface. The arc is worked out in the shader.
function spray(at) {
  const N = 170, g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(Array.from({ length: N * 3 }, rand), 3))
  return loose(new Points(g, new ShaderMaterial({
    ...DULL, ...wired,
    vertexShader: `${block} void main() {
      float a = position.x * 6.283, t = uSplash.z, out1 = 0.6 + position.y * 2.6;
      vec3 p = vec3(uSplash.x, ${SURFACE.toFixed(1)}, uSplash.y) + vec3(cos(a), 0.0, sin(a)) * (0.25 + out1 * t);
      p.y += (3.0 + 6.5 * position.z * (1.2 - position.y * 0.6)) * t - 6.0 * t * t;
      ${VIEW}
      gl_PointSize = p.y > ${SURFACE.toFixed(1)} && t < 2.0 ? min(60.0, uScale * (0.05 + 0.13 * position.y * position.z) / gl_Position.w) : 0.0;
    }`,
    fragmentShader: `${block} void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
      gl_FragColor = vec4(mix(uWater[2], vec3(0.96, 1.0, 0.98), step(r, 0.72)), 0.95); ${OUT} }`,
  })))
}

const SPECKS = 2200
function plankton() {
  // The best level has twice as many, from dice of their own, so nothing else changes its place because of them.
  const g = new BufferGeometry(), more = random(97)
  g.setAttribute('position', new Float32BufferAttribute(Array.from({ length: SPECKS * 6 }, (_, i) => (i < SPECKS * 3 ? rand : more)() * 40), 3))
  return loose(new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, ...wired,
    vertexShader: `${block} varying float vA; varying float vBright;
      void main() {
        // Specks live in a box that wraps around the camera, so they never run out.
        vec3 p = position + vec3(sin(uTime * 0.3 + position.y), uTime * 0.12, cos(uTime * 0.25 + position.x));
        p.xz += uCarried;
        p = mod(p - cameraPosition, 40.0) - 20.0 + cameraPosition;
        // The fish pushes them aside, and at night whatever it stirs lights up.
        float stir = 0.0;
        for (int i = 0; i < ${WAKES}; i++) {
          vec3 off = p - uWake[i].xyz;
          float k = uWake[i].w * smoothstep(2.6, 0.3, length(off));
          p += normalize(off + 0.001) * k * 0.45;
          stir = max(stir, k);
        }
        float d = distance(p, cameraPosition), kind = fract(position.x * 7.3);
        float deep = smoothstep(-8.0, -26.0, p.y);
        float close = 1.0 - smoothstep(1.0, 6.0, distance(p, uFish));
        vBright = clamp(max(deep, uGlow * uGlow) * 0.9 + (close * 0.6 + stir) * uGlow, 0.0, 1.0);
        float beat = 0.55 + 0.45 * sin(uTime * (0.6 + kind * 1.6) + position.z * 4.0);
        // Few plain specks in daylight, a crowd of lit ones in the dark.
        float shown = step(kind, 0.3 + 0.7 * vBright);
        vA = smoothstep(20.0, 9.0, d) * smoothstep(0.8, 3.0, d) * shown * mix(0.5, beat, vBright) * step(p.y, ${SURFACE.toFixed(1)});
        ${VIEW}
        gl_PointSize = uScale * (0.03 + 0.05 * fract(position.z * 3.1)) * (1.0 + 2.2 * vBright) / gl_Position.w;
      }`,
    fragmentShader: `${common} varying float vA; varying float vBright; void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float core = smoothstep(1.0, 0.7, r * (1.0 + 1.3 * vBright));
      gl_FragColor = vec4(uPlankton, vA * max(core, 0.28 * vBright * (1.0 - r))); if (r > 1.0) discard; ${OUT} }`,
  })))
}

function createBubbles() {
  const MAX = 420
  const pos = new Float32Array(MAX * 3).fill(-999), push = new Float32Array(MAX * 3), size = new Float32Array(MAX), speed = new Float32Array(MAX)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('aSize', new BufferAttribute(size, 1))
  const mesh = loose(new Points(g, new ShaderMaterial({
    ...DULL, ...wired,
    vertexShader: `${block} attribute float aSize; varying float vFar;
      void main() { vec3 p = position + vec3(sin(uTime * 2.0 + aSize * 90.0), 0.0, cos(uTime * 1.7 + aSize * 70.0)) * 0.12;
        ${VIEW} vFar = exp(-pow(gl_Position.w * 0.022, 1.5)); gl_PointSize = min(160.0, uScale * aSize / gl_Position.w); }`,
    fragmentShader: `${block} varying float vFar; void main() {
      vec2 q = (gl_PointCoord - 0.5) * 2.0; float r = length(q); if (r > 0.98) discard;
      float rim = smoothstep(0.66, 0.74, r), shine = smoothstep(0.24, 0.18, length(q - vec2(-0.34, -0.36)));
      gl_FragColor = vec4(mix(uWater[2], vec3(0.93, 1.0, 0.97), max(rim, shine)), (0.16 + 0.7 * max(rim * smoothstep(-0.9, 0.5, -q.x - q.y + 0.6), shine)) * vFar * (1.0 - 0.75 * uMurk)); ${OUT} }`,
  })))
  let next = 0
  // way: where they are blown before they rise.
  const emit = (p, n, spread, big = 0.22, way = null) => {
    for (let i = 0; i < n; i++) {
      const k = next++ % MAX, blown = way ? 3 + Math.random() * 8 : 0
      for (let j = 0; j < 3; j++) {
        pos[k * 3 + j] = p.getComponent(j) + (Math.random() - 0.5) * spread
        push[k * 3 + j] = way ? (way.getComponent(j) + (Math.random() - 0.5) * 0.8) * blown : 0
      }
      size[k] = 0.05 + Math.random() ** 2 * big
      speed[k] = 1.2 + size[k] * 7
    }
  }
  // Air escapes between the rocks and from the cave, each spot at its own rhythm.
  const spots = [...[[7, 14], [-14, 31], [17, 52], [-9, 74], [3, 100]].map(([x, z]) => [x * WIDE, z * WIDE]), ...mounds.map((m) => [m.x + m.r * 0.7, m.z - m.r * 0.6])]
  const vents = [...spots.map(([x, z]) => new Vector3(x, floor(x, z), z)), ...[1, 9, 19].map((k) => caveRing(k, 2.5, k)), cave.mouth.clone(), ...warm.map(({ x, z, h }) => new Vector3(x, floor(x, z) + h, z))]
  let clock = 0
  const update = (dt, eye) => {
    clock += dt
    if (clock > 0.16) {
      clock = 0
      vents.forEach((v, i) => {
        if (v.distanceTo(eye) < 45 && Math.sin(shared.uTime.value * 0.7 + i * 2.4) > 0.35 && Math.random() < 0.6) emit(v, 1, 0.6, 0.26)
      })
    }
    const slows = Math.exp(-2.2 * dt)
    for (let i = 0; i < MAX; i++) {
      if (pos[i * 3 + 1] < -900) continue
      for (let j = i * 3; j < i * 3 + 3; j++) pos[j] += (push[j] *= slows) * dt
      pos[i * 3 + 1] += speed[i] * dt
      pos[i * 3] += shared.uTide.value.x * dt * 0.8
      pos[i * 3 + 2] += shared.uTide.value.y * dt * 0.8
      if (pos[i * 3 + 1] > SURFACE - 0.1) pos[i * 3 + 1] = -999
    }
    g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = true
  }
  return { mesh, emit, update }
}

// Sand stirred up by a fish that skims the bottom.
function createDust() {
  const MAX = 130, LIFE = 2.6
  const g = new BufferGeometry()
  const at = new BufferAttribute(new Float32Array(MAX * 3).fill(-999), 3), born = new BufferAttribute(new Float32Array(MAX).fill(-99), 1)
  g.setAttribute('position', at)
  g.setAttribute('aBorn', born)
  const mesh = loose(new Points(g, new ShaderMaterial({
    ...DULL, ...wired, uniforms: { ...wired.uniforms, uSand: tones('sand') },
    vertexShader: `${block} attribute float aBorn; varying float vAge, vOwn; varying vec3 vWorld;
      void main() {
        float t = uTime - aBorn; vAge = t / ${LIFE.toFixed(1)}; vOwn = fract(aBorn * 7.13 + position.x);
        vec3 p = position + vec3(uTide.x, 0.0, uTide.y) * t * 0.35;
        p.y += (1.0 - exp(-t * 1.6)) * (0.35 + vOwn * 0.7);
        vWorld = p; ${VIEW}
        gl_PointSize = vAge < 1.0 ? min(260.0, uScale * (0.35 + vOwn * 0.35 + vAge * 0.9) / gl_Position.w) : 0.0;
      }`,
    fragmentShader: `${common} uniform vec3 uSand[3]; varying float vAge, vOwn; varying vec3 vWorld; void main() {
      vec2 q = (gl_PointCoord - 0.5) * 2.0;
      float puff = 1.0 - length(q) - (noise(vec3(q * 2.2, vOwn * 40.0)) - 0.3) * 0.9 - vAge * 0.3;
      float a = edge(0.05, puff) * (1.0 - vAge) * 0.75 * smoothstep(0.8, 3.0, distance(vWorld, cameraPosition));
      vec3 c = mix(uSand[1], uSand[2], edge(0.35, puff - q.y * 0.3));
      float cavern = caveDark(vWorld);
      hidden = shadowed(vWorld);
      gl_FragColor = vec4(fogged(shade(c, vWorld, cavern), vWorld, cavern), a); ${OUT} }`,
  })))
  let next = 0, owed = 0
  return {
    mesh,
    update(dt, { pos, vel }) {
      const low = floor(pos.x, pos.z), speed = vel.length()
      if (pos.y - low > 2.3 || speed < 2 || rockiness(pos.x, pos.z) > 0.45) return
      for (owed += dt * speed * 3.2; owed > 1; owed--) {
        const k = next++ % MAX, x = pos.x + (Math.random() - 0.5) * 1.3, z = pos.z + (Math.random() - 0.5) * 1.3
        at.setXYZ(k, x, floor(x, z) + 0.12, z)
        born.setX(k, shared.uTime.value)
        at.needsUpdate = born.needsUpdate = true
      }
    },
  }
}

// Ribbon of light painted behind the tail.
function createTrail() {
  const N = 56
  const past = [], vert = new Float32Array(N * 6), info = new Float32Array(N * 4), index = []
  for (let i = 0; i < N; i++) {
    info.set([i / (N - 1), 0, i / (N - 1), 1], i * 4)
    if (i < N - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(vert, 3))
  g.setAttribute('uv', new BufferAttribute(info, 2))
  // How much each point is seen from the side: 0 when the ribbon runs straight at the lens.
  const aside = new BufferAttribute(new Float32Array(N * 2), 1)
  g.setAttribute('aSide', aside)
  g.setIndex(index)
  const uSpeed = { value: 0 }
  const mesh = loose(new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, ...wired, uniforms: { ...wired.uniforms, uSpeed },
    vertexShader: `attribute float aSide; varying float vSide; varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vSide = aSide; vec3 p = position; vWorld = p; ${VIEW} }`,
    fragmentShader: `${common} uniform float uSpeed; varying float vSide; varying vec2 vUv; varying vec3 vWorld; void main() {
      if (vWorld.y > ${SURFACE.toFixed(1)}) discard;
      float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
      // Dry brush: solid at the tail, splitting into separate hairs as the paint runs out.
      float hair = noise(vec3(vUv.y * 13.0 + sin(vUv.x * 9.0) * 0.7, vUv.x * 4.0, 2.0));
      float body = edge(0.18 + vUv.x * 0.62, across * 0.35 + hair * 0.65) * smoothstep(0.0, 0.3, across);
      float dark = max(max(smoothstep(-6.0, -24.0, vWorld.y), uGlow), caveDark(vWorld));
      float a = body * 0.75 * (1.0 - vUv.x) * smoothstep(0.0, 0.05, vUv.x) * uSpeed * (0.35 + 0.65 * dark);
      // Seen lengthwise, as from the lens that follows, it would be a beam that hides the reef.
      a *= mix(0.3, 1.0, vSide);
      gl_FragColor = vec4(mix(uPlankton, vec3(1.0), 0.25 * across), clamp(a * 0.9, 0.0, 0.85)); ${OUT} }`,
  })))
  const along = new Vector3(), across = new Vector3(), look = new Vector3()
  const update = (tail, speed, eye) => {
    if (!past.length) for (let i = 0; i < N; i++) past.push(tail.clone())
    // The head follows the tail; a new sample is kept every 0.16 units.
    // Carried somewhere else at once: no streak across the sea.
    if (past[0].distanceToSquared(tail) > 25) for (const v of past) v.copy(tail)
    past[0].copy(tail)
    if (past[1].distanceToSquared(tail) > 0.0256) past.unshift(past.pop().copy(tail))
    uSpeed.value += (Math.min(1, speed / 6) - uSpeed.value) * 0.08
    for (let i = 0; i < N; i++) {
      along.copy(past[Math.max(0, i - 1)]).sub(past[Math.min(N - 1, i + 1)])
      across.crossVectors(along, look.copy(eye).sub(past[i]))
      const side = across.length() / Math.max(1e-6, along.length() * look.length())
      aside.setX(i * 2, side)
      aside.setX(i * 2 + 1, side)
      if (across.lengthSq() > 1e-9) across.normalize().multiplyScalar(0.26 * (1 - (i / N) * 0.6))
      look.copy(past[i]).add(across).toArray(vert, i * 6)
      look.copy(past[i]).sub(across).toArray(vert, i * 6 + 3)
    }
    g.attributes.position.needsUpdate = aside.needsUpdate = true
  }
  return { mesh, update }
}

// Brush strokes that run with the current.
function createStream() {
  const N = 90, STOPS = 600
  const g = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1, 8, 1))
  g.instanceCount = N
  const at = new InstancedBufferAttribute(new Float32Array(N * 4), 4), dir = new InstancedBufferAttribute(new Float32Array(N * 3), 3)
  g.setAttribute('aAt', at)
  g.setAttribute('aDir', dir)
  const length = current.getLength()
  // Where the current is and which way it runs, looked up between two stops instead of worked out for every stroke in every frame.
  const line = current.getSpacedPoints(STOPS), ways = line.map((_, i) => current.getTangentAt(i / STOPS))
  const strokes = Array.from({ length: N }, () => ({ t: rand(), a: rand() * 6.28, r: 0.6 + Math.sqrt(rand()) * 3.6, v: 5 + rand() * 4 }))
  const mesh = loose(new Mesh(g, new ShaderMaterial({
    ...DULL, side: DoubleSide, ...wired,
    vertexShader: `attribute vec4 aAt; attribute vec3 aDir; varying vec2 vUv; varying float vA; varying vec3 vWorld;
      void main() { vUv = uv; vA = aAt.w;
        vec3 side = normalize(cross(aDir, cameraPosition - aAt.xyz));
        vec3 p = aAt.xyz + aDir * (uv.x - 0.5) * 4.2 + side * ((uv.y - 0.5) * 0.13 + sin(uv.x * 5.0 + aAt.x) * 0.10);
        vWorld = p; ${VIEW} }`,
    fragmentShader: `${common} varying vec2 vUv; varying float vA; varying vec3 vWorld; void main() {
      float taper = sin(vUv.x * 3.14159);
      float a = smoothstep(0.0, 0.35, taper - abs(vUv.y * 2.0 - 1.0)) * vA * 0.75;
      a *= exp(-pow(distance(vWorld, cameraPosition) * 0.02, 1.5)) * smoothstep(1.0, 4.0, distance(vWorld, cameraPosition));
      gl_FragColor = vec4(mix(uPlankton, vec3(1.0), 0.35), a); ${OUT} }`,
  })))
  const p = new Vector3(), t = new Vector3(), u = new Vector3(), v = new Vector3()
  const update = (dt) => {
    strokes.forEach((s, i) => {
      s.t = (s.t + (s.v * dt) / length) % 1
      const stop = Math.floor(s.t * STOPS), past = s.t * STOPS - stop
      p.lerpVectors(line[stop], line[stop + 1], past)
      t.lerpVectors(ways[stop], ways[stop + 1], past)
      u.set(-t.z, 0, t.x).normalize()
      v.crossVectors(t, u)
      const a = s.a + s.t * 2
      p.addScaledVector(u, Math.cos(a) * s.r).addScaledVector(v, Math.sin(a) * s.r)
      at.setXYZW(i, p.x, p.y, p.z, Math.min(1, s.t * 8, (1 - s.t) * 8))
      dir.setXYZ(i, t.x, t.y, t.z)
    })
    at.needsUpdate = dir.needsUpdate = true
  }
  return { mesh, update }
}

// flies: whether the lens ever leaves the water.
export function createSea(flies = false) {
  const group = new Group()
  const bubbles = createBubbles(), trail = createTrail(), dust = createDust(), stream = createStream()
  const shape = rings(), uSwell = { value: swell() }, sides = (flies ? [false, true] : [false]).map((above) => [backdrop(above), surface(above, shape, uSwell)])
  const specks = plankton(), [[, top]] = sides
  group.add(...sides.flat(), stream.mesh, specks, dust.mesh, bubbles.mesh, trail.mesh, spray())
  // One more splash for each dolphin.
  const spouts = Array.from({ length: 4 }, () => ({ value: new Vector3(0, 0, 99) }))
  group.add(...spouts.map(spray))
  const tail = new Vector3()
  let clock = 0, slot = 0, puff = 0
  return {
    group, top, trail: trail.mesh,
    // Call it before each picture.
    look(above) { sides.forEach((both, i) => both.forEach((m) => { m.visible = !!i === above })) },
    tend({ specks: share }) { specks.geometry.setDrawRange(0, Math.round(SPECKS * share)) },
    splash(p, size = 1) { shared.uSplash.value.set(p.x, p.z, 0, size) },
    spout(i, p) { spouts[i].value.set(p.x, p.z, 0) },
    burst: (p) => bubbles.emit(p, 150, 5, 0.5),
    bubble: (p, n = 3) => bubbles.emit(p, n, 0.5, 0.3),
    blow: (p, way, n) => bubbles.emit(p, Math.floor(n + Math.random()), 0.3, 0.42, way),
    update(dt, swim, forward, eye, stern) {
      const speed = swim.vel.length()
      // One swell for the whole sea, so plants, specks, bubbles and animals lean together.
      const t = shared.uTime.value, way = 0.7 + 0.6 * Math.sin(t * 0.05)
      const push = (0.25 + 0.6 * Math.sin(t * 0.7) + 0.35 * Math.sin(t * 0.31)) * (1 + 0.8 * shared.uStorm.value) * shared.uSway.value
      shared.uTide.value.set(Math.cos(way) * push, Math.sin(way) * push)
      shared.uCarried.value.addScaledVector(shared.uTide.value, dt)
      dust.update(dt, swim)
      shared.uFish.value.copy(swim.pos)
      shared.uSplash.value.z += dt
      for (const s of spouts) s.value.z += dt
      tail.copy(swim.pos).addScaledVector(forward, -stern)
      trail.update(tail, speed, eye)
      stream.update(dt)
      bubbles.update(dt, eye)
      if (speed > 9 && swim.leap !== 2 && (puff += dt) > 0.05) { puff = 0; bubbles.emit(tail, 1, 0.5, 0.1) }

      const wakes = shared.uWake.value
      for (const w of wakes) w.w *= Math.exp(-2.6 * dt)
      if ((clock += dt) > 0.16) { clock = 0; slot = (slot + 1) % WAKES }
      wakes[slot].set(swim.pos.x, swim.pos.y, swim.pos.z, 0.5 + Math.min(0.8, speed / 9))
      let far = 0
      for (const w of wakes) if (w.w > 0.001) far = Math.max(far, swim.pos.distanceTo(w))
      shared.uStirred.value = far + 2.8
    },
  }
}
