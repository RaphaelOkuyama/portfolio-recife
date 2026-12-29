// The volcano wakes up. It stands behind the entrance and smokes the whole time, see deep.js. Its cracks light up from the rim down, it
// bursts and throws rocks that fall around the visitor with a tail of bubbles, lava runs down its gullies to the sand, and the fish of the
// deep flee from it. Then it goes out, and sleeps on.
import { FrontSide, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector2, Vector4 } from 'three'
import { CRUST } from './deep.js'
import { dealt, glows, puffs, sparks, strokes } from './glints.js'
import { block, common, gouache, shared, SOFT, tones, wired } from './gouache.js'
import { t as say } from './lang.js'
import { ball, V } from './shapes.js'
import { angleDiff } from './swim.js'
import { bottom, colliders, floor, random, SURFACE, VOLCANO } from './world.js'

const { clamp, smoothstep } = MathUtils, { sin, cos, PI } = Math
// Seconds from the first tremor: while it wakes up, each burst, while it goes out and while it cools.
const BREATH = [1.2, 4.6], WAKE = [0.5, 4.8], BURSTS = [5.4, 10.8, 15.4, 20.8, 25.6], OUT = [29, 34], COOL = [30, 39.5], OVER = 41
const ROCKS = 26, PULL = 3 // how many rocks fly at once, and half of what pulls them down
const WAVE = 55 // how fast a burst runs through the water, in metres a second
const { high: H, wide: W, rim: RIM } = VOLCANO

// Its paint once it is awake. uAwake: how far down its cracks glow. uFlow: how far down the lava has run. uHeat: how hot it is, and the
// rocks with it. uScar: how black the way it took still is.
const awake = (u) => gouache({
  ...CRUST, uniforms: u, defines: { ...CRUST.defines, SEEN: 'mix(cameraPosition, vWorld, 1.0 - 0.55 * uAwake)' },
  head: `${CRUST.head} uniform float uAwake, uFlow, uHeat, uScar;`,
  paint: /* glsl */ `${CRUST.paint}
    float line = max(0.05, px * 1.3), woken = smoothstep(0.0, 0.14, high - 1.02 + 1.16 * uAwake), vein = smoothstep(line, 0.0, abs(noise(vObj * vec3(0.8, 0.5, 0.8) + 5.0) + (fine - 0.5) * 0.12 - 0.5)) * 0.05 / line * woken * (0.3 + 0.7 * high) * (1.0 - 0.45 * uFlow);
    // The lava keeps to the gullies: wide and hot above, narrow below, where plates of crust ride down on it.
    float ahead = high - mix(1.05, 0.62 * (1.0 - vMore) - 0.04, uFlow) + (mid - 0.5) * 0.04, ran = smoothstep(0.0, 0.04, ahead);
    float wide = mix(0.3, 0.85, high * high) * (0.25 + 0.75 * vMore), bank = abs(vShade) + (mid - 0.5) * 0.34 + (fine - 0.5) * 0.16, lava = smoothstep(wide, wide * 0.65, bank) * ran;
    float plate = noise(vec3(vObj.x, vObj.y * 0.6 + uTime * 0.6, vObj.z) * 1.9) + (fine - 0.5) * 0.24, over = edge(0.54, plate) * (1.0 - 0.75 * high) * smoothstep(0.02, 0.14, ahead);
    float heat = max(max(lava * (1.0 - 0.88 * over), vein), inside) * uHeat, warm = heat * (0.42 + 0.62 * high) + (0.5 - plate) * 0.4 * heat;
    col = mix(col, vec3(0.028, 0.012, 0.012), max(smoothstep(wide * 1.6, wide, bank) * ran * uScar, heat) * 0.9);
    vec3 fire = mix(mix(vec3(0.80, 0.07, 0.01), vec3(1.0, 0.27, 0.025), smoothstep(0.22, 0.42, warm)), vec3(1.0, 0.70, 0.22), 0.5 * edge(0.62, warm) + 0.5 * smoothstep(0.5, 0.95, warm)) * smoothstep(0.02, 0.3, heat) * 1.3;
    glow = max(glow, fire + vec3(1.0, 0.2, 0.03) * smoothstep(wide + 0.5, wide, bank) * ran * 0.16 * uHeat);
  `,
})

// Ash that climbs from the mouth and spreads into a crown, lit from below. Each puff was born while the mountain was at work, or it is not
// there. uBolt: where lightning begins, and how bright it is.
const PUFFS = 84, CLIMB = 0.085
function createAsh(u) {
  const mesh = new InstancedMesh(new SphereGeometry(1, 18, 13), new ShaderMaterial({
    ...wired, uniforms: { ...wired.uniforms, ...u }, side: FrontSide,
    vertexShader: /* glsl */ `${block}
      attribute vec4 aSeed; uniform vec3 uVent; uniform vec2 uLives; varying vec3 vWorld, vLocal, vN; varying vec2 vLife;
      void main() {
        float k = fract(uTime * ${CLIMB} + aSeed.z), born = uTime - k / ${CLIMB}, a = aSeed.x * 6.283 + k * 2.4, crown = smoothstep(0.3, 1.0, k), off = sqrt(aSeed.y) * (0.6 + 2.4 * k + 11.0 * crown);
        vec3 at = uVent + vec3(cos(a) * off, 0.8 + 16.5 * (1.0 - pow(1.0 - k, 2.4)) + (aSeed.w - 0.7) * 3.5 * crown, sin(a) * off) + vec3(7.2, 0.0, -3.0) * k * k;
        float r = (1.0 + aSeed.w * 0.7 + 2.9 * k) * smoothstep(0.0, 0.05, k) * smoothstep(1.0, 0.8, k) * step(uLives.x, born) * step(born, uLives.y);
        // The surface holds it down.
        at.y = min(at.y, ${SURFACE.toFixed(1)} - 0.8 * r);
        vec3 p = position * (1.0 + 0.16 * sin(position.y * 5.0 + aSeed.x * 40.0) * sin(position.x * 4.0 - aSeed.y * 30.0) + 0.12 * sin(position.z * 9.0 + aSeed.w * 50.0));
        vLife = vec2(0.08 + k * 0.5, exp(-distance(at, uVent) * 0.10)); vN = position; vLocal = p * r + aSeed.xyz * 60.0; vWorld = at + p * r;
        gl_Position = r <= 0.001 ? vec4(0.0, 0.0, -2.0, 1.0) : projectionMatrix * (viewMatrix * vec4(vWorld, 1.0));
      }`,
    fragmentShader: /* glsl */ `${common} ${SOFT}
      uniform vec3 uAsh[3]; uniform vec4 uBolt; varying vec3 vWorld, vLocal, vN; varying vec2 vLife;
      void main() {
        vec3 N = normalize(vN), eye = normalize(cameraPosition - vWorld);
        float billow = noise(vLocal * 0.8) * 0.45 + noise(vLocal * 2.2) * 0.33 + noise(vLocal * 5.9) * 0.22;
        if (dot(N, eye) < 0.14 + 0.55 * vLife.x + (billow - 0.5) * 1.8) discard;
        // What faces the fire burns, the rest is dark: only so the crown gets a shape.
        float light = dot(N, uSun) * 0.5 + 0.5 + (billow - 0.5) * 1.6, faces = dot(N, normalize(uLure.xyz - vWorld)) + (billow - 0.5) * 2.2, under = 0.45 * edge(0.42, faces) + 0.55 * smoothstep(-0.1, 1.1, faces);
        vec3 hot = mix(vec3(0.85, 0.13, 0.03), vec3(1.0, 0.42, 0.10), under) * under * vLife.y * 1.9 * min(1.4, uLure.w), off = vWorld - uBolt.xyz;
        hot += vec3(0.42, 0.36, 0.95) * uBolt.w * exp(-dot(off, off) * 0.022) * (0.25 + billow);
        gl_FragColor = vec4(fogged(soft3(uAsh, light) * vec3(0.62, 0.48, 0.70) + hot, mix(cameraPosition, vWorld, 0.55), 0.0) * (1.0 + paper()), signal(vLife.y * under * 0.8, vWorld));
        #include <colorspace_fragment>
      }`,
  }), PUFFS)
  mesh.geometry.setAttribute('aSeed', new InstancedBufferAttribute(dealt(PUFFS, 41), 4))
  return Object.assign(mesh, { frustumCulled: false })
}

// Rocks still glowing inside.
const rockLook = (u) => gouache({
  side: FrontSide, defines: { CARVED: '', SEEN: 'mix(cameraPosition, vWorld, 0.4)' }, uniforms: u, fixed: { uTone: tones('hide') }, head: `uniform float uHeat; ${SOFT}`,
  move: 'float own = float(gl_InstanceID) * 1.7; p *= 0.86 + 0.34 * sin(position.x * 3.1 + own) * sin(position.y * 2.7 + own * 0.6) + 0.16 * sin(position.z * 7.0 + own * 1.9);',
  paint: `float grain = noise(vObj * 2.2 + vSeed * 40.0), crack = smoothstep(0.11, 0.0, abs(grain - 0.5));
    col = soft3(uTone, light + (grain - 0.5) * 0.6);
    glow = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.72, 0.22), crack * crack) * (crack * 1.3 + 0.22) * uHeat;`,
})

export default async function createVolcano({ scene, camera, swim, look, sea, sound, say: tell, animals, quality, calm, clear }) {
  const group = new Group(), dice = random(31), range = (a, b) => a + dice() * (b - a)
  const base = V(VOLCANO.x, VOLCANO.foot, VOLCANO.z), mouth = V(base.x, base.y + H - 0.4, base.z)
  const mount = scene.getObjectByName('volcano'), asleep = mount.material, { feet } = (mount.userData.shapes?.[0] ?? mount.geometry).userData
  const none = () => new Vector4(0, 0, 0, -99), DUSTS = 54
  const u = {
    uVent: { value: mouth }, uAwake: { value: 0 }, uFlow: { value: 0 }, uHeat: { value: 0 }, uScar: { value: 0 }, uPower: { value: 0 }, uAsh: tones('ink'), uSand: tones('sand'),
    // uBurst: seconds since the last burst. uBlow: how hard it was.
    uLives: { value: new Vector2(-99, -99) }, uDust: { value: 0 }, uBurst: { value: 99 }, uBlow: { value: 0 }, uBolt: { value: new Vector4() },
    // Of each rock, how fast it left the mouth and when, and how long it flies and how big it is.
    uShot: { value: Array.from({ length: ROCKS }, none) }, uFall: { value: Array.from({ length: ROCKS }, () => new Vector4(1, 0, 0, 0)) },
    uFeet: { value: feet.map(([x, y, z, much]) => new Vector4(base.x + x, base.y + y, base.z + z, much)) },
    // How high the ground is at its foot, and 30 m away from it, all around.
    uGround: { value: Array.from({ length: DUSTS }, (_, i) => new Vector2(...[W, 30].map((d) => bottom(base.x + cos(i / DUSTS * PI * 2) * d, base.z + sin(i / DUSTS * PI * 2) * d)))) },
  }
  // Only here so that its shaders are built with the rest: the mountain itself wears it, see begin().
  const paint = Object.assign(new Mesh(mount.geometry, awake(u)), { visible: false }), ash = createAsh(u)
  const rocks = Object.assign(new InstancedMesh(ball(1, 0, 0, 0, 1, 1, 1, 14), rockLook(u), ROCKS), { frustumCulled: false })
  const FLIGHT = `uniform vec4 uShot[${ROCKS}], uFall[${ROCKS}]; uniform vec3 uVent; uniform float uPower, uBurst, uBlow, uHeat;
    vec3 flight(int i, float t) { return uVent + uShot[i].xyz * t - vec3(0.0, ${PULL.toFixed(1)} * t * t, 0.0); }
    const vec3 HOT = vec3(0.98, 0.81, 0.35), FIRE = vec3(1.0, 0.25, 0.023), RED = vec3(1.0, 0.042, 0.006), AIR = vec3(1.0, 0.58, 0.35);`
  // What the mountain throws: threads of fire that fall in arcs, each with a bright head.
  const EMBER = /* glsl */ `${FLIGHT}
    vec3 speed; float old, on;
    vec3 ember(vec4 dice, float back) {
      float clock = uTime / 2.9 + dice.w, turn = floor(clock), age = fract(clock) * 2.9, a = dice.x * 6.283 + turn * 2.4, off = abs(dice.y + dice.z - 1.0) * 7.0, at = max(0.0, age - back);
      vec3 v = vec3(cos(a) * off, 5.6 + 8.2 * fract(dice.z * 7.3 + turn * 0.37), sin(a) * off) * (0.75 + 0.35 * uPower);
      old = age / 2.9; on = (0.9 + 0.6 * dice.z) * step(fract(dice.x * 13.7 + turn * 0.61), uPower * 0.85) * smoothstep(1.0, 0.8, old); speed = v - vec3(0.0, 5.0 * at, 0.0);
      return uVent + v * at - vec3(0.0, 2.5 * at * at, 0.0);
    }`
  const arcs = strokes(420, 8, { seed: 7, uniforms: u, head: EMBER, path: /* glsl */ `
    p = ember(aSeed, (0.2 + 0.36 * aSeed.y) * (1.0 - u)); way = speed;
    wide = (0.09 + 0.2 * aSeed.y) * (1.0 - old * 0.4); light = (old < 0.22 ? HOT : old < 0.6 ? FIRE : RED) * on;` })
  const heads = sparks(420, { seed: 7, uniforms: u, head: EMBER, path: 'p = ember(aSeed, 0.0); r = 0.13 + 0.24 * aSeed.y; light = (old < 0.4 ? FIRE : RED) * on * 0.6;' })
  const jet = strokes(80, 9, { seed: 8, uniforms: u, head: FLIGHT, path: /* glsl */ `
    float a = aSeed.x * 6.283, r = aSeed.y * 1.15, lean = 0.5 + aSeed.z * 1.1, tall = (3.4 + 7.4 * aSeed.w) * (1.0 - r * 0.3) * (0.35 + 0.75 * uPower), beat = 0.55 + 0.45 * sin(u * 9.0 - uTime * (14.0 + aSeed.w * 9.0) + a * 3.0);
    p = uVent + vec3(cos(a) * r * (1.0 + u * lean), -0.7 + u * tall, sin(a) * r * (1.0 + u * lean)); way = vec3(cos(a) * r * lean, tall, sin(a) * r * lean);
    wide = 0.2 + 0.55 * aSeed.z; light = (r < 0.55 ? HOT : FIRE) * (0.3 + 0.4 * aSeed.w) * beat * min(1.2, uPower);` })
  // The burst itself, on its way through the water.
  const blow = glows(1, { seed: 9, uniforms: u, head: FLIGHT, path: `p = uVent; hollow = 2.0; r = 2.0 + ${WAVE.toFixed(1)} * uBurst; light = AIR * uBlow * exp(-uBurst * 2.6);` })
  // The light around the mouth and around each rock.
  const suns = glows(ROCKS + 3, { seed: 10, uniforms: u, head: FLIGHT, path: /* glsl */ `
    int i = gl_InstanceID - 3;
    float flick = 0.9 + 0.1 * sin(uTime * 23.0) * sin(uTime * 7.1);
    if (i < 0) {
      float flash = exp(-uBurst * 5.0);
      p = uVent + vec3(0.0, i == -3 ? 1.4 : 0.9, 0.0); r = i == -3 ? 11.0 : i == -2 ? 3.6 + flash * 6.0 : 1.7;
      light = (i == -3 ? FIRE * 0.30 : i == -2 ? HOT * 0.34 : vec3(1.0, 0.92, 0.7)) * (min(1.3, uPower) * flick + flash * uBlow * (i == -3 ? 1.5 : 2.4) + 0.2 * uHeat);
    } else {
      float age = uTime - uShot[i].w, fell = max(0.0, age - uFall[i].x);
      p = flight(i, min(age, uFall[i].x)); r = uFall[i].y * 4.2; light = age > 0.0 ? FIRE * 0.36 * exp(-fell * 1.1) * flick * uHeat : vec3(0.0);
    }` })
  // Behind each rock, fire that thins out, along the way it came.
  const tails = strokes(ROCKS, 10, { seed: 11, uniforms: u, head: FLIGHT, path: /* glsl */ `
    int i = gl_InstanceID;
    float age = uTime - uShot[i].w, till = uFall[i].x, at = min(age, till) - (1.0 - u) * 0.62;
    p = flight(i, max(0.0, at)); way = uShot[i].xyz - vec3(0.0, ${(PULL * 2).toFixed(1)} * at, 0.0);
    wide = uFall[i].y * 1.9 * (0.35 + 0.65 * u); light = age > 0.05 ? FIRE * 0.55 * exp(-max(0.0, age - till) * 7.0) : vec3(0.0);` })
  const EACH = 13
  const air = sparks(ROCKS * EACH, { seed: 12, uniforms: u, head: FLIGHT, path: /* glsl */ `
    int i = gl_VertexID / ${EACH};
    float age = uTime - uShot[i].w, till = uFall[i].x, left = (float(gl_VertexID % ${EACH}) + aSeed.x) / ${EACH}.0 * till, old = age - left;
    p = flight(i, left) + (aSeed.yzw - 0.5) * (0.25 + min(old, 2.5) * 0.5) + vec3(sin(uTime * 2.0 + aSeed.x * 30.0) * 0.12, old * (0.7 + aSeed.y), 0.0);
    r = 0.03 + 0.07 * aSeed.w * aSeed.w; hollow = 1.0; light = old > 0.0 && p.y < ${SURFACE.toFixed(1)} ? AIR * (0.45 + 0.45 * aSeed.z) * smoothstep(3.6, 1.8, old) : vec3(0.0);` })
  // Embers in the water around the lens.
  const embers = sparks(520, { seed: 13, uniforms: u, head: FLIGHT, path: /* glsl */ `
    p = mod((aSeed.xyz + vec3(0.02 * sin(uTime * 0.4 + aSeed.w * 6.0), uTime * (0.012 + 0.02 * aSeed.w), 0.02 * cos(uTime * 0.33 + aSeed.w * 9.0))) * 26.0 - cameraPosition, 26.0) - 13.0 + cameraPosition;
    r = 0.014 + 0.045 * aSeed.w * aSeed.w; light = (aSeed.w < 0.4 ? RED : aSeed.x < 0.6 ? FIRE : HOT) * (0.8 + 0.8 * sin(uTime * (2.0 + 5.0 * aSeed.y) + aSeed.x * 40.0)) * clamp(uPower * 1.6, 0.0, 1.0) * smoothstep(60.0, 24.0, distance(p, uVent)) * smoothstep(13.0, 8.0, distance(p, cameraPosition));` })
  // Sand that trickles down its foot while it trembles, and that a burst drives over the ground.
  const dust = puffs(DUSTS, { seed: 15, uniforms: u, head: `uniform vec3 uVent, uSand[3]; uniform float uDust, uBurst, uBlow; uniform vec2 uGround[${DUSTS}];`, path: /* glsl */ `
    float k = fract(uTime * (0.16 + 0.07 * aSeed.w) + aSeed.z), a = (float(gl_InstanceID) + (aSeed.x - 0.5) * 0.8) * ${(PI * 2 / DUSTS).toFixed(5)}, ran = 1.0 - exp(-uBurst * 1.1);
    bool driven = uBlow > 0.0;
    float off = driven ? ${(W * 0.9).toFixed(1)} + 34.0 * ran * (0.86 + 0.28 * aSeed.y) : ${(W * 0.94).toFixed(1)} + 1.6 * aSeed.y + 3.0 * k;
    r = driven ? 1.4 + 3.4 * ran + 1.2 * aSeed.w : (1.0 + 1.3 * aSeed.w) * (0.5 + 0.9 * k);
    vec2 ground = uGround[gl_InstanceID];
    p = vec3(uVent.x + cos(a) * off, mix(ground.x, ground.y, (off - ${W.toFixed(1)}) / ${(30 - W).toFixed(1)}) + r * 0.75 + (driven ? 0.0 : 1.6 * k), uVent.z + sin(a) * off);
    torn = driven ? 0.16 + 0.6 * ran : 0.14 + 0.7 * k; thick = driven ? 0.85 * uBlow * exp(-uBurst * 1.25) * smoothstep(0.0, 0.1, uBurst) : uDust * smoothstep(0.0, 0.12, k) * 0.8;`,
    paint: 'col = soft3(uSand, light * 0.8 + 0.1) * mix(vec3(0.52, 0.66, 0.72), murk(vWorld, vec3(0.0, 1.0, 0.0)) * 0.9, uMurk);' })
  // Where the lava comes down to the sand, the water boils.
  const fizz = sparks(feet.length * 20, { seed: 16, uniforms: u, head: `${FLIGHT} uniform vec4 uFeet[${feet.length}]; uniform float uFlow;`, path: /* glsl */ `
    vec4 foot = uFeet[gl_VertexID % ${feet.length}];
    float old = fract(uTime * (0.22 + 0.16 * aSeed.w) + aSeed.z);
    p = foot.xyz + vec3(aSeed.x - 0.5, 0.0, aSeed.y - 0.5) * (1.6 + 2.2 * old) + vec3(sin(uTime * 2.0 + aSeed.x * 30.0) * 0.12, 0.1 + old * (3.0 + 5.0 * aSeed.y), 0.0);
    r = 0.04 + 0.13 * aSeed.w * aSeed.w; hollow = 1.0; light = AIR * (0.5 + 0.5 * aSeed.x) * smoothstep(0.25, 0.5, foot.w) * smoothstep(0.9, 1.0, uFlow + 0.35 * foot.w - 0.3) * uHeat * smoothstep(1.0, 0.6, old);` })
  // Lightning in the ash: a wide glow, the bolt in it, and what branches off.
  const bolts = strokes(7, 18, { seed: 17, uniforms: u, head: /* glsl */ `uniform vec4 uBolt; uniform vec3 uVent;
    vec3 jag(float k) { return fract(sin(vec3(k * 12.99, k * 78.23, k * 37.72) + uBolt.x * 9.0 + uBolt.z) * 43758.5453) - 0.5; }
    vec3 bolt(float u) { return mix(uBolt.xyz, uVent, u) + jag(floor(u * 18.0 + 0.5)) * 3.0 * sin(u * 3.1416); }`, path: /* glsl */ `
    int i = gl_InstanceID;
    if (i < 2) { p = bolt(u); way = uVent - uBolt.xyz; wide = i == 0 ? 2.6 : 0.34; light = (i == 0 ? vec3(0.16, 0.10, 0.5) : vec3(1.3, 1.25, 1.9)) * uBolt.w; }
    else { vec3 to = normalize(jag(float(i) * 3.7) + vec3(0.0, 0.1, 0.0)); p = bolt(float(i - 1) / 18.0 * 2.0) + (to * 9.0 + jag(floor(u * 18.0 + 0.5) + float(i) * 31.0) * 2.0) * u; way = to; wide = 0.24 * (1.0 - 0.7 * u); light = vec3(0.8, 0.72, 1.6) * uBolt.w * (1.0 - u); }` })
  group.add(paint, ash, dust, rocks, arcs, heads, jet, blow, suns, tails, air, embers, fizz, bolts)

  // Everyone out of there: fish of the schools, that swim away past the visitor.
  const FLEE = 180, flock = animals.schools.slice(0, 2).map(({ mesh }) => Object.assign(new InstancedMesh(mesh.userData.shapes?.[0] ?? mesh.geometry, mesh.material, FLEE / 2), { frustumCulled: false, visible: false }))
  const runners = Array.from({ length: FLEE }, () => ({ pos: V(), way: V(), wait: 0, size: 0, drift: 0 }))

  const shots = Array.from({ length: ROCKS }, () => ({ v: V(), from: -99, till: 0, spin: V(), r: 0, landed: true })), m = new Matrix4(), q = new Quaternion(), p = V(), one = V(0, 0, 1), s = V()
  // Nobody swims into its mouth while it is at work.
  const lid = { c: V(0, -999, 0), r: RIM + 1.4, small: true, moving: true }
  colliders.push(lid)
  // late: seconds since the last burst went by the visitor. strike: since the last lightning, and pause until the next.
  // blown: whether the visitor woke it by looking in.
  let t = 0, next = 0, seven = 0, quake = 0, late = -1, strike = 99, pause = 0, blown = false
  // Where a rock comes down: the ground, or the mountain itself.
  function throwRock(hard) {
    const i = shots.findIndex((k) => k.landed && shared.uTime.value - k.from > k.till + 2.5)
    if (i < 0) return
    const k = shots[i], a = range(0, PI * 2), far = range(2.6, 6.8), now = shared.uTime.value
    // One in three comes down near the visitor, but not on them.
    k.v.set(cos(a) * far, range(7, 11.5) * (hard ? 1.12 : 1), sin(a) * far)
    if (dice() < 0.36) {
      p.copy(swim.pos).sub(mouth).setY(0)
      const time = (k.v.y + Math.sqrt(k.v.y ** 2 + 4 * PULL * H)) / (2 * PULL), off = range(3.5, 8) * (dice() < 0.5 ? -1 : 1)
      p.set(p.x + (p.z / (p.length() + 1)) * off, 0, p.z - (p.x / (p.length() + 1)) * off).clampLength(0, 34)
      k.v.x = p.x / time
      k.v.z = p.z / time
    }
    const at = (time) => p.copy(mouth).addScaledVector(k.v, time).setY(mouth.y + k.v.y * time - PULL * time * time)
    k.till = 0.4
    // On the mountain floor() lies as high as the ridges.
    while (k.till < 9 && at(k.till).y > floor(p.x, p.z) + (Math.hypot(p.x - base.x, p.z - base.z) < W - 2 ? -0.6 : 0.1)) k.till += 0.04
    k.from = now
    k.r = range(0.2, 0.52)
    k.spin.set(range(-1, 1), range(-1, 1), range(-1, 1)).normalize()
    k.landed = false
    u.uShot.value[i].set(k.v.x, k.v.y, k.v.z, now)
    u.uFall.value[i].set(k.till, k.r, 0, 0)
  }
  // Most of them pass right around the visitor.
  function scatter() {
    const to = p.copy(swim.pos).sub(mouth).setY(0).normalize().clone(), side = V(to.z, 0, -to.x)
    runners.forEach((f, i) => {
      const a = range(0, PI * 2), r = range(2.6, 9), wide = i % 4 ? 1 : 3
      f.pos.copy(base).addScaledVector(to, W + range(0.5, 6)).addScaledVector(side, range(-12, 12))
      f.pos.y = floor(f.pos.x, f.pos.z) + range(1, 9)
      f.way.copy(swim.pos).addScaledVector(side, cos(a) * r * wide).setY(swim.pos.y + Math.abs(sin(a)) * r * 0.8 - 0.6).sub(f.pos).normalize().multiplyScalar(range(7, 11))
      f.wait = range(0, 3)
      f.size = range(0.55, 1.05) * (i < FLEE / 2 ? 0.95 : 0.8)
      f.drift = range(0, 6)
    })
  }
  const spot = () => ({ at: V(3, floor(3, 4) + 5, 4), yaw: camera.aspect < 1 ? -2.94 : -2.74, pitch: 0.27 })
  return {
    group, spot,
    get quake() { return quake },
    // The mountain has the right of the picture, the visitor the left.
    get frame() { return t < OUT[1] ? 0.4 : 0 },
    get grand() { return t < OUT[1] ? 0.4 : 0 },
    // Whoever looks elsewhere turns to it.
    get gaze() { return !blown && t < 9 && Math.abs(angleDiff(Math.atan2(mouth.x - swim.pos.x, mouth.z - swim.pos.z), look.yaw)) > 0.5 ? mouth : null },
    begin() {
      // Not before: they wear the paint of the schools, which must not wait for the shaders of the rest.
      group.add(...flock)
      mount.material = paint.material
      t = seven = next = u.uBlow.value = u.uFlow.value = u.uPower.value = 0
      late = -1
      strike = u.uBurst.value = 99
      for (const k of shots) Object.assign(k, { from: -99, till: 0, landed: true })
      for (const v of u.uShot.value) v.w = -99
      u.uLives.value.set(-99, -99)
      lid.c.copy(mouth)
      lid.r = 0
      blown = swim.pos.distanceTo(mouth) < 12
      tell(say('O vulcão está acordando. Segure firme!', 'The volcano is waking up. Hold on!'))
      sound.deep(7)
      scatter()
    },
    end() { mount.material = asleep; lid.c.y = -999; quake = 0 },
    // As a burst goes by, the plants bend with it and swing back.
    lens() {
      if (late < 0 || late > 4 || calm()) return
      const much = 5 * u.uBlow.value * Math.exp(-1.5 * late) * cos(3.2 * late)
      p.copy(swim.pos).sub(mouth).setY(0).normalize()
      shared.uTide.value.x += p.x * much
      shared.uTide.value.y += p.z * much
    },
    update(dt) {
      t += dt
      const now = shared.uTime.value, share = clamp(0.25 + 0.5 * quality().specks, 0.4, 1), gentle = calm(), wakes = smoothstep(t, ...WAKE), trembles = smoothstep(t, 0.3, 1.8) * (1 - smoothstep(t, 5, 6.5))
      const far = swim.pos.distanceTo(mouth), before = late
      // It closes behind whoever is still inside.
      lid.r = Math.min(RIM + 1.4, Math.max(lid.r, far - 0.6))
      // Its first breath blows whoever looked in to where the whole of it can be seen, and the lens turns around on the way.
      if (blown && t > BREATH[0]) {
        const { at, yaw, pitch } = spot(), left = p.copy(at).sub(swim.pos).length(), soft = 1 - Math.exp(-2.6 * dt)
        if (t - dt <= BREATH[0]) { sea.burst(mouth); sound.thud(1.2) }
        swim.vel.lerp(p.multiplyScalar(Math.min(1.5, 17 / left)), 1 - Math.exp(-6 * dt))
        look.yaw += angleDiff(yaw, look.yaw) * soft
        look.pitch += (pitch - look.pitch) * soft
        blown = t < BREATH[1]
      }
      if (BURSTS[seven] < t) {
        const first = !seven++
        u.uBurst.value = 0
        u.uBlow.value = first ? 1 : 0.55
        if (first) { u.uLives.value.x = now; tell(say('Entrou em erupção! Cuidado com as pedras.', 'It is erupting! Watch out for the rocks.')) }
        for (let i = 0; i < (first ? 13 : 8); i++) throwRock(true)
        sea.burst(p.copy(mouth).setY(mouth.y + 1))
      } else u.uBurst.value += dt
      // The visitor sees it first. Then the water hits them.
      late = seven ? u.uBurst.value - far / WAVE : -1
      if (before < 0 && late >= 0) {
        if (!gentle) swim.vel.addScaledVector(p.copy(swim.pos).sub(mouth).normalize(), (seven > 1 ? 0.8 : 3.6) * Math.exp(-far / 45))
        sound.erupt(u.uBlow.value > 0.9 ? 1 : 0.7)
      }
      const works = smoothstep(t, BURSTS[0], BURSTS[0] + 0.12) * (1 - smoothstep(t, ...OUT)), burst = gentle ? 0.3 * Math.exp(-u.uBurst.value) : 1.1 * Math.exp(-u.uBurst.value * 1.6)
      const power = works * (0.72 + 0.2 * sin(t * 1.9) * sin(t * 0.7 + 1) + burst), cools = smoothstep(t, ...COOL)
      u.uPower.value = power
      u.uAwake.value = wakes * (1 - cools)
      // It holds its breath before the first burst.
      u.uHeat.value = wakes * (1 - 0.65 * smoothstep(t, 4.5, 5) * (1 - smoothstep(t, BURSTS[0], BURSTS[0] + 0.1))) * (1 - cools)
      u.uFlow.value = smoothstep(t, BURSTS[0], 18) ** 0.7
      u.uScar.value = 1 - smoothstep(t, 33, OVER - 0.3)
      if (seven && t < OUT[0]) u.uLives.value.y = now
      if (works > 0.4 && (next -= dt) < 0) { next = range(0.35, 0.9); throwRock() }
      quake = (trembles * 0.5 + works * 0.16 + (late < 0 ? 0 : 1.5 * u.uBlow.value * works * Math.exp(-1.8 * late))) * Math.exp(-far / 60)

      // Lightning in the ash: it flickers twice and is gone.
      if ((strike += dt) > pause && works > 0.5 && t > BURSTS[0] + 1.5 && !gentle) {
        strike = 0
        pause = range(1.3, 3.2)
        const a = range(0, PI * 2)
        u.uBolt.value.set(mouth.x + cos(a) * 7, Math.min(mouth.y + range(11, 16), SURFACE - 1), mouth.z + sin(a) * 7, 1)
        sound.click()
        sound.thud(0.5)
      }
      const bright = u.uBolt.value.w = strike < 0.05 ? 1 : strike < 0.1 ? 0.15 : strike < 0.16 ? 0.8 : 0.8 * Math.exp((0.16 - strike) * 14)

      // The night of the deep, and the only light in it.
      shared.uMurk.value = Math.max(shared.uMurk.value, 0.84 * smoothstep(t, 0.4, 4.5) * (1 - smoothstep(t, ...COOL)))
      shared.uBlaze.value.set(3.4, 0.85, 0.2, 25)
      shared.uHaze.value.set(1, 0.25, 0.05)
      shared.uGloom.value.set(0.3 + 0.3 * bright, 0.25 + 0.27 * bright, 0.38 + 0.6 * bright)
      const flick = 0.94 + 0.06 * sin(now * 19) * sin(now * 6.3)
      shared.uLure.value.set(mouth.x, mouth.y + 1.4, mouth.z, (0.16 + 1.2 * power * flick + 0.25 * (1 - works)) * u.uHeat.value)

      shots.forEach((k, i) => {
        const age = now - k.from, at = Math.min(age, k.till), sunk = Math.max(0, age - k.till)
        p.copy(mouth).addScaledVector(k.v, at).setY(mouth.y + k.v.y * at - PULL * at * at)
        if (!k.landed && age > k.till) {
          k.landed = true
          if (p.y > floor(p.x, p.z) - 1 && p.y < SURFACE) {
            sea.bubble(p, 7)
            const near = p.distanceTo(swim.pos)
            if (near < 22) sound.thud(1 - near / 22)
            if (near < 7 && !gentle) swim.vel.addScaledVector(s.copy(swim.pos).sub(p).normalize(), 5 * (1 - near / 7))
          }
        }
        // On the ground it cools, and sinks into the sand.
        rocks.setMatrixAt(i, m.compose(p.setY(p.y - sunk * 0.35), q.setFromAxisAngle(k.spin, at * 3.4 + i), s.setScalar(k.r * (1 - smoothstep(sunk, 1.6, 2.4)))))
      })
      rocks.instanceMatrix.needsUpdate = true

      const run = t - 0.9
      flock.forEach((mesh) => { mesh.visible = run > 0 && run < 9 })
      if (run > 0 && run < 9) {
        runners.forEach((f, i) => {
          const on = run > f.wait, mesh = flock[i < FLEE / 2 ? 0 : 1], fright = 1 + 0.7 * Math.exp(-u.uBurst.value * 1.5) * (seven > 0)
          if (on) {
            f.pos.addScaledVector(f.way, dt * fright)
            f.pos.y = clamp(f.pos.y, floor(f.pos.x, f.pos.z) + 0.8, SURFACE - 1)
            // Around the visitor, not through them.
            p.copy(f.pos).sub(swim.pos)
            const near = p.length()
            if (near < 3) f.pos.addScaledVector(p.divideScalar(near + 0.01), (3 - near) * 5 * dt)
          }
          s.copy(f.way).normalize()
          s.x += sin(run * 9 + f.drift) * 0.16
          s.z += cos(run * 8 + f.drift) * 0.16
          const size = on ? f.size * smoothstep(run - f.wait, 0, 0.4) * (1 - smoothstep(run, 7, 9)) : 0
          mesh.setMatrixAt(i % (FLEE / 2), m.compose(f.pos, q.setFromUnitVectors(one, s.normalize()), p.setScalar(size)))
        })
        for (const mesh of flock) mesh.instanceMatrix.needsUpdate = true
      }

      for (const [mesh, all] of [[arcs, 420], [jet, 80]]) mesh.geometry.instanceCount = Math.round(all * share)
      embers.geometry.setDrawRange(0, Math.round(520 * share))
      heads.geometry.setDrawRange(0, Math.round(420 * share))
      ash.count = Math.round(PUFFS * share)
      // What there is nothing of is not even asked for.
      for (const mesh of [arcs, heads, jet, embers, tails, air, rocks]) mesh.visible = seven > 0
      ash.visible = seven > 0
      fizz.visible = u.uFlow.value > 0.6 && u.uHeat.value > 0
      bolts.visible = bright > 0.01
      blow.visible = u.uBurst.value < 1.6
      dust.visible = seven ? u.uBurst.value < 3.5 : trembles > 0
      if (t < COOL[1]) clear(mouth, dt)
      return t < OVER
    },
  }
}
