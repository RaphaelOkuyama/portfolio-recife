// The night the corals spawn. A few nights a year, under a full moon, all of them let go at once of thousands of pink pearls, each a cluster of
// eggs, and these rise like snow that falls upward. They swell on the tips of the corals, let go in a wave of light that runs outward from the
// visitor, part around whoever swims through them, and gather under the moon in a slow spiral.
import { AddEquation, BufferGeometry, ConstantAlphaFactor, CustomBlending, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, ShaderMaterial } from 'three'
import { standing } from './crowds.js'
import { nightfall } from './daylight.js'
import { ADDS, dealt, strokes } from './glints.js'
import { block, common, shared, wired } from './gouache.js'
import { t as say } from './lang.js'
import { V } from './shapes.js'
import { floor, GARDEN, random, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
// Seconds from the moment it begins: night falls, the wave runs out, the day comes back.
const FALL = 4.5, RISE = [0.3, 5.7], LET_GO = 9.5, DAWN = 51, OVER = 56
const PACE = 2.4, REACH = 25, MANY = 9000, YAW = 0.35 // metres the wave runs in a second, how far, how many pearls, where the visitor looks
const HOME = V(GARDEN.x, floor(GARDEN.x, GARDEN.z), GARDEN.z), MOON = V(HOME.x + Math.sin(YAW) * 15, SURFACE - 0.9, HOME.z + Math.cos(YAW) * 15) // under the lowest of the waves, or they would cut it to pieces
const KINDS = ['staghorn', 'brain', 'table', 'bush', 'lettuce', 'cabbage', 'cloud', 'pillars', 'sun', 'torch', 'folds', 'bubbles', 'carnation', 'mushroom', 'hammer', 'button', 'chalice', 'zoas', 'firework', 'lace']

// Where they sit, and when each lets go: on the upper side of the corals, more on the large ones and on those near the visitor.
function nests() {
  const dice = random(417), colonies = [], at = V(), up = V()
  let total = 0
  for (const name of KINDS) {
    const { shape, all } = standing(name), { position, normal } = shape.attributes
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox, tips = []
    for (let i = 0; i < position.count; i++) if (position.getY(i) > lerp(min.y, max.y, 0.5) && Math.abs(normal.getY(i)) > 0.2) tips.push(i)
    for (let i = 0; i < all.length; i += 16) {
      const far = Math.hypot(all[i + 12] - HOME.x, all[i + 14] - HOME.z)
      if (far > REACH) continue
      const place = new Matrix4().fromArray(all, i), wide = (max.x - min.x) * Math.hypot(all[i], all[i + 1], all[i + 2])
      total += (0.3 + wide ** 1.5) * (1.15 - far / REACH)
      colonies.push({ position, normal, tips, place, upto: total, when: LET_GO + far / PACE + dice() * 2.2 })
    }
  }
  const spots = new Float32Array(MANY * 3), free = new Float32Array(MANY)
  for (let i = 0; i < MANY; i++) {
    const pick = dice() * total, { position, normal, tips, place, when } = colonies.find((c) => c.upto >= pick), k = tips[Math.floor(dice() * tips.length)]
    up.fromBufferAttribute(normal, k).transformDirection(place)
    at.fromBufferAttribute(position, k).applyMatrix4(place).addScaledVector(up, up.y < 0 ? -0.05 : 0.05).toArray(spots, i * 3)
    // A colony lets go of most of them at once and of the rest little by little.
    free[i] = when + dice() ** 3 * 9
  }
  return { spots, free }
}

const pearlLook = (uniforms) => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  // What they leave in alpha is how much they glow for the bloom.
  blendSrcAlpha: ConstantAlphaFactor, blendDstAlpha: OneMinusSrcAlphaFactor, blendAlpha: 0.6,
  ...wired, uniforms: { ...wired.uniforms, ...uniforms },
  vertexShader: /* glsl */ `${block}
    attribute vec4 aSeed; attribute float aFree; uniform float uAge, uFade; uniform vec3 uMoonAt;
    varying float vClear, vBig, vTone, vTurn;
    void main() {
      vec3 p = position;
      float t = max(0.0, uAge - aFree), top = uMoonAt.y - 0.1 - 0.6 * aSeed.y * aSeed.y;
      // It trembles before it lets go, then the water takes it up, slowly at first.
      p.xz += sin(uTime * vec2(23.0, 19.0) + aSeed.xy * 40.0) * 0.014 * smoothstep(aFree - 1.4, aFree, uAge) * step(uAge, aFree);
      float rise = mix(0.8, 1.45, aSeed.z) * (t - (1.0 - exp(-1.3 * t)) / 1.3), left = top - p.y - rise;
      p.y = min(top, p.y + rise);
      float loose = smoothstep(0.0, 5.0, t), high = smoothstep(0.0, 18.0, rise);
      p.xz += (vec2(sin(uTime * 0.5 + aSeed.x * 40.0 + p.y * 0.45), cos(uTime * 0.43 + aSeed.y * 40.0 + p.y * 0.4)) * 0.5 + uTide * 0.8) * loose;
      // All of them drift toward the moon and turn around it.
      vec2 off = (p.xz - uMoonAt.xz) * (1.0 - 0.45 * high);
      float turn = 0.75 * high;
      off = vec2(off.x * cos(turn) - off.y * sin(turn), off.x * sin(turn) + off.y * cos(turn));
      // Under the surface they lie down in a spiral of three arms.
      float ring = 0.7 + 8.3 * pow(aSeed.x, 0.75), arm = floor(aSeed.w * 3.0) * 2.0944 + log(ring) * 2.1 + (fract(aSeed.w * 3.0) - 0.5) * 1.1 + uTime * 0.13;
      off = mix(off, vec2(cos(arm), sin(arm)) * ring, smoothstep(6.0, -1.5, left));
      p.xz = uMoonAt.xz + off;
      p.y += 0.07 * sin(uTime * 1.1 + p.x * 0.9 + p.z * 0.7) * step(left, 0.0);
      // They part around the visitor, and around the manta that glides through them.
      vec3 from = p - uFish; float near = length(from);
      p += from / near * 1.4 * (1.0 - smoothstep(0.4, 2.6, near)) * min(1.0, t * 3.0);
      from = p - uRay.xyz; near = length(from * vec3(1.0, 2.0, 1.0));
      p += from / (near + 0.01) * 2.2 * (1.0 - smoothstep(1.0, 5.0, near));
      float r = mix(0.042, 0.078, aSeed.z * aSeed.z) * smoothstep(0.0, 1.0, (uAge - 3.0 - 3.0 * aSeed.x) / 2.5) * (1.0 + 0.18 * exp(-t * 3.0) * step(0.0001, t) * sin(t * 22.0)), far = distance(p, cameraPosition);
      gl_Position = projectionMatrix * (viewMatrix * vec4(p, 1.0));
      // The glow around it takes the outer half of the point.
      float size = uScale * r * 3.6 / gl_Position.w;
      vClear = uFade * exp(-pow(far * 0.021, 1.7)) * smoothstep(0.5, 1.8, far) * min(1.0, size * size / 12.0);
      vBig = smoothstep(26.0, 60.0, size); vTone = aSeed.y; vTurn = aSeed.x * 6.283 + uTime * (aSeed.w - 0.5) * loose;
      gl_PointSize = clamp(size, 2.5, 150.0);
      if (vClear < 0.004 || r <= 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `${common}
    varying float vClear, vBig, vTone, vTurn;
    void main() {
      vec2 q = (gl_PointCoord * 2.0 - 1.0) * vec2(1.0, -1.0);
      float d = length(q);
      if (d > 1.0) discard;
      float ball = smoothstep(0.55, 0.47, d), light = 0.5 + 0.5 * dot(vec3(q, sqrt(max(0.0, 0.27 - d * d))) * 1.92, vec3(0.28, 0.80, 0.53));
      // Up close each is a berry of small round eggs.
      if (vBig > 0.0) {
        vec2 h = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * q * (1.0 + 0.7 * d * d) * 3.7, s = vec2(1.0, 1.7320508), a = mod(h, s) - 0.5 * s, b = mod(h - 0.5 * s, s) - 0.5 * s;
        float egg = length(dot(a, a) < dot(b, b) ? a : b);
        light += (0.26 - 0.62 * egg) * vBig;
      }
      vec3 deep = mix(vec3(0.42, 0.03, 0.20), vec3(0.48, 0.07, 0.10), vTone), pink = mix(vec3(0.95, 0.17, 0.40), vec3(1.0, 0.30, 0.27), vTone);
      vec3 c = mix(mix(deep, pink, smoothstep(0.16, 0.58, light)), vec3(1.0, 0.66, 0.70), smoothstep(0.76, 1.1, light));
      float halo = 0.22 * exp(-d * d * 4.5) * smoothstep(1.0, 0.5, d);
      gl_FragColor = vec4((c * ball + pink * halo * (1.0 - ball)) * vClear, ball * vClear);
      #include <colorspace_fragment>
    }`,
})

// The moon as the waves break it, seen from below: a disc with a torn edge, and shards that dance around it.
const HALO = 17
const moonLook = (uniforms) => new ShaderMaterial({
  ...ADDS, ...wired, uniforms: { ...wired.uniforms, ...uniforms },
  vertexShader: `varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `${common}
    uniform float uMoonUp; varying vec2 vAt;
    void main() {
      float far = length(vAt);
      if (far > ${HALO.toFixed(1)}) discard;
      vec2 torn = vec2(noise(vec3(vAt * 0.8, uTime * 0.5)), noise(vec3(vAt * 0.8 + 30.0, uTime * 0.5))) - 0.5;
      float d = length(vAt + torn * (1.2 + 0.7 * far)), shard = noise(vec3(vAt * vec2(1.5, 1.1) + torn * 2.0, uTime * 0.7));
      float disc = 1.0 - edge(2.5, d), broken = edge(0.60 + 0.035 * d, shard) * smoothstep(9.0, 3.0, d);
      vec3 c = vec3(1.0, 0.93, 0.76) * disc * 0.95 + vec3(0.62, 0.72, 0.80) * broken * (1.0 - disc) * 0.6 + vec3(0.11, 0.18, 0.31) * (exp(-far * far * 0.03) + 0.35 * exp(-far * far * 0.008)) * smoothstep(${HALO.toFixed(1)}, 9.0, far);
      gl_FragColor = vec4(c * uMoonUp, 0.0);
      #include <colorspace_fragment>
    }`,
})

export default async function createSpawning({ camera, swim, sea, sound, say: tell, animals, lures: { pearl, home, uBright }, quality, calm, clear }) {
  const u = { uAge: { value: 0 }, uFade: { value: 1 }, uMoonAt: { value: MOON }, uMoonUp: { value: 0 } }, { spots, free } = nests()
  const shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(spots, 3))
  shape.setAttribute('aFree', new Float32BufferAttribute(free, 1))
  shape.setAttribute('aSeed', new Float32BufferAttribute(dealt(MANY, 418), 4))
  const pearls = Object.assign(new Points(shape, pearlLook(u)), { frustumCulled: false, renderOrder: 23, name: 'pearls' })
  const moon = Object.assign(new Mesh(new PlaneGeometry(HALO * 2, HALO * 2).rotateX(Math.PI / 2), moonLook(u)), { frustumCulled: false, renderOrder: 18 })
  moon.position.copy(MOON)
  // Its light stands in the water.
  const shafts = strokes(16, 6, {
    seed: 420, uniforms: u, head: 'uniform float uMoonUp; uniform vec3 uMoonAt;', order: 17, path: /* glsl */ `
      vec2 out2 = (aSeed.xy - 0.5) * 2.0;
      vec3 above = uMoonAt + vec3(out2.x, 0.0, out2.y) * 3.0, below = uMoonAt + vec3(out2.x * 17.0 - 3.0, -25.0, out2.y * 15.0 - 5.0);
      p = mix(above, below, u); way = below - above; wide = mix(0.4, 2.6, u) * (0.6 + aSeed.z);
      light = vec3(0.26, 0.42, 0.70) * 0.13 * uMoonUp * (0.55 + 0.45 * sin(uTime * (0.25 + 0.3 * aSeed.w) + aSeed.z * 40.0)) * mix(0.35, 1.0, smoothstep(0.0, 0.4, u));`,
  })
  const group = new Group().add(pearls, moon, shafts), gaze = V(), aim = V()
  const ahead = (far, high) => aim.set(HOME.x + Math.sin(YAW) * far, HOME.y + high, HOME.z + Math.cos(YAW) * far)
  // led: whether the water carries the visitor, from the pearl they touched to where the moon is seen best.
  let t = 0, told = 0, note = 0, puff = 0, led = false
  const spot = () => ({ at: V(HOME.x, HOME.y + 4, HOME.z), yaw: YAW, pitch: 0.02 })
  return {
    group, spot,
    get gaze() { return t < DAWN ? gaze : null },
    get grand() { return (camera.aspect < 1 ? 1 : 0.35) * smoothstep(t, 12, 18) },
    get frame() { return t > 31 && t < DAWN ? 1 : 0 },
    begin() {
      t = told = note = puff = 0
      led = true
      gaze.copy(home)
      // The manta comes from ahead, through the thick of them.
      animals.ray.expect(16.5, YAW + Math.PI)
      tell(say('A pérola se soltou e está subindo.', 'The pearl has let go and is rising.'))
    },
    end() { nightfall(0); shared.uBirth.value.w = 0 },
    update(dt, free, hand) {
      t += dt
      led &&= t < 6.5 && !hand.ahead && !hand.strafe
      if (led && t > 0.4) swim.vel.lerp(aim.copy(spot().at).sub(swim.pos).multiplyScalar(0.9), 1 - Math.exp(-3 * dt))
      const fade = 1 - smoothstep(t, DAWN - 1, DAWN + 3)
      nightfall(smoothstep(t, 0, FALL) * (1 - smoothstep(t, DAWN, OVER)))
      u.uAge.value = t
      u.uFade.value = fade
      // The pearl that was touched goes first, in a wide turn, and where it comes to the surface the moon opens.
      const up = smoothstep(t, ...RISE), wide = 1.6 * Math.sin(Math.PI * up)
      pearl.visible = t < RISE[1] + 0.9
      if (pearl.visible) {
        pearl.position.lerpVectors(home, MOON, up).add(aim.set(Math.sin(up * 9) * wide, 0, Math.cos(up * 9) * wide))
        pearl.scale.setScalar((1 + 0.9 * up) * (1 - smoothstep(t, RISE[1], RISE[1] + 0.9)) + 0.01)
        uBright.value = 1 + 4 * up
        if ((puff -= dt) < 0) { puff = 0.09; sea.bubble(pearl.position, 1) }
      }
      u.uMoonUp.value = smoothstep(t, RISE[1] - 0.6, LET_GO) * fade
      const wave = (t - LET_GO) * PACE
      shared.uBirth.value.set(HOME.x, HOME.y, HOME.z, wave > 0 && wave < REACH + 25 ? wave : 0)
      if (told === 0 && t > RISE[1]) { told = 1; sound.chime(523); tell(say('Lua cheia. Os corais esperam por esta noite o ano inteiro.', 'Full moon. The corals wait all year for this night.')) }
      if (told === 1 && t > LET_GO + 0.4) { told = 2; sound.deep(2); tell(say('Agora! Todos ao mesmo tempo.', 'Now! All of them at once.')) }
      if (told === 2 && t > 47) { told = 3; tell(say('Cada pérola leva um coral. Em alguns anos, tudo isto vira recife.', 'Each pearl carries a coral. In a few years, all of this will be reef.')) }
      // Glassy notes of five tones, thick while the wave runs, thinner as the last ones rise.
      if (t > LET_GO && t < 40 && (note -= dt) < 0) {
        note = lerp(0.12, 0.7, smoothstep(t, 14, 34)) * (0.5 + Math.random())
        sound.chime(523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.floor(Math.random() * 8)] / 12))
      }
      // The lens follows them up: the corals, the snow, the manta, the moon.
      const { mesh } = animals.ray, seen = t > 19 && t < 31 && mesh.visible && mesh.position.distanceTo(swim.pos) < 34 && (mesh.position.x - swim.pos.x) * Math.sin(YAW) + (mesh.position.z - swim.pos.z) * Math.cos(YAW) > 3
      if (pearl.visible) aim.copy(pearl.position)
      else if (seen) aim.copy(mesh.position)
      else if (t < 31) ahead(9, lerp(6, 10, smoothstep(t, LET_GO, 20)))
      // Of the spiral the near side fills more of the picture.
      else aim.copy(MOON).lerp(HOME, 0.12).setY(SURFACE)
      gaze.lerp(aim, 1 - Math.exp(-(pearl.visible ? 4 : seen ? 2.2 : 0.7) * dt))
      // Whoever holds still is carried up with them.
      if (!calm() && t > 27 && t < DAWN && swim.pos.y < 1 && swim.vel.y < 1.5 && Math.hypot(swim.vel.x, swim.vel.z) < 1.5) swim.vel.y += 6 * dt
      shape.setDrawRange(0, Math.round(MANY * clamp(0.2 + 0.6 * quality().specks, 0.4, 1)))
      clear(MOON, dt)
      return t < OVER
    },
  }
}
