// A ride on the whale. She comes up from behind and takes the visitor on her back, glides over the reef, dives toward the deep, climbs faster
// and faster, leaps whole out of the sea, and falls on her side toward the lens. Her way is always the same: under water a line through a few
// points, in the air the arc of whatever is thrown, which the graphics card works out once more for the water that streams off her.
import { Euler, Group, MathUtils, Quaternion } from 'three'
import { drops, FOAM, puffs, sparks, track, wakes, wall } from './glints.js'
import { shared } from './gouache.js'
import { t as say } from './lang.js'
import { V } from './shapes.js'
import { angleDiff } from './swim.js'
import { floor, random, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const glsl = (v) => v.toFixed(4), vec = (v) => `vec3(${v.toArray().map(glsl)})`
// Seconds from the moment it begins: the visitor sits on her back, the lens leaves the water, her nose breaks the surface, then her middle, she
// hits the water, the wall of it swallows the lens, she is gone.
const BOARD = 4.3, LEAVE = 20.9, NOSE = 21.86, OUT = 22.57, AIR = 3.26, FALL = OUT + AIR, CUT = 27.25, OVER = 54
const COMES = track([
  [0, -20, 0.5, -7.2], [1.5, -20, 0.5, 3], [3, -20, 0.6, 12], [5, -20, 0.9, 24], [7, -20, 2.6, 36], [9, -20.4, 3.6, 48], [11, -20, 3.4, 60], [13, -18.5, 2.4, 73],
  [15, -15, -0.6, 88], [16.5, -10, -4.4, 102], [18, -4.6, -8.8, 116.5], [19.3, 1.4, -12, 128], [20.4, 8, -11.5, 136.2], [21.2, 13.6, -5.6, 139.6], [21.8, 18.4, 1.9, 141.6], [OUT, 24.25, SURFACE, 144.05],
])
const LEAVES = track([
  [FALL, 48.5, SURFACE, 154.25], [FALL + 1, 51, 8.5, 155.4], [FALL + 2.5, 55, 6, 155.6], [FALL + 4.5, 60.5, 6.6, 151.5], [FALL + 6.5, 61.5, 7.8, 143], [FALL + 8.5, 57, 8.3, 136.2], [FALL + 10.5, 46.5, 7.8, 134],
  [FALL + 12.5, 35, 6, 136], [FALL + 15, 21, 3, 140], [FALL + 18, 4, 0.5, 146], [FALL + 28, -52, 2, 138],
])
const START = V(24.25, SURFACE, 144.05), PUSH = V(24.25 / AIR, 16, 10.2 / AIR), PULL = (2 * PUSH.y) / AIR, YAW = Math.atan2(PUSH.x, PUSH.z)
const BED = START.clone().addScaledVector(PUSH, AIR).setY(SURFACE), ROLL = 2, FLAT = 0.16 // where she falls, how far she turns over, how much her nose points up by then
// Where the lens stands to see her against the sun: this way it looks, and this is the middle of her arc.
const VIEW = V(Math.sin(-0.4), 0, Math.cos(-0.4)), MIDDLE = START.clone().lerp(BED, 0.5)
// Around whoever rides, in her directions: how far aside, over her and behind, and where it looks, ahead and over her.
const CHASE = track([
  [3.4, 0, 2, 6.5, 6, 0.4], [6, 1, 5.2, 13, 6, -0.8], [8.4, 7, 4.6, 13.5, 5, -1], [11, -13, 2, 9, 1, -0.6], [13.6, -15, 0.8, 5, 1, -0.6],
  [16.2, -3, 6, 15.5, 9, -1.5], [18.4, -4, 5.4, 16.5, 9, 0], [20, -8, 2.6, 15.5, 8, 1.6], [LEAVE, -9, 0.6, 14.5, 8, 2],
])
// How hard she beats and how fast, how far her back bends up, how high she holds her fins, how far they wave.
const POSE = track([
  [0, 1, 1.3, 0, 0, 1], [13, 1, 1.3, 0, 0, 1], [16, 1.5, 2.2, -0.35, -0.6, 0.5], [18.5, 1.9, 4.2, 0.1, -0.9, 0.2], [21.5, 2, 5.4, 0.2, -0.8, 0.1], [OUT + 0.7, 0.5, 2, 0.9, 1.8, 0.15], [FALL, 0.3, 1.6, 0.5, 1.4, 0.3], [FALL + 3, 0.9, 1.4, -0.1, 0, 1], [OVER, 1, 1.3, 0, 0, 1],
])
const LINES = [
  [0.3, say('Olhe para baixo. Ela veio buscar você.', 'Look down. She has come to fetch you.')], [6, say('Segure firme!', 'Hold on tight!')], [16.6, say('Respire fundo...', 'Take a deep breath...')], [FALL + 7.4, say('Ela vai lembrar de você.', 'She will remember you.')],
]

const a = V(), b = V(), e = new Euler(0, 0, 0, 'YXZ')
function place(s, out) {
  if (s < OUT || s > FALL) return out.fromArray((s < OUT ? COMES : LEAVES)(s))
  const f = s - OUT
  return out.copy(START).addScaledVector(PUSH, f).setY(SURFACE + PUSH.y * f - (PULL / 2) * f * f)
}
// Which way she heads and how steeply: a body this long lies along the last second and the next.
function along(s) {
  place(s - 0.5, a)
  place(s + 0.5, b).sub(a)
  return [Math.atan2(b.x, b.z), Math.atan2(b.y, Math.hypot(b.x, b.z))]
}
const STEEP = along(OUT)[1], tumble = (yaw, pitch, roll, out) => out.setFromEuler(e.set(-pitch, yaw, roll))
const FALLEN = tumble(YAW, FLAT, ROLL, new Quaternion())
function lie(s, out) {
  const f = (s - OUT) / AIR
  if (f > 0 && f < 1) return tumble(YAW, lerp(STEEP, FLAT, smoothstep(f, 0.22, 1)), ROLL * smoothstep(f, 0.08, 0.95), out)
  const [yaw, pitch] = along(s), bank = clamp(-1.1 * angleDiff(along(s + 0.7)[0], along(s - 0.7)[0]), -0.6, 0.6)
  // On her way past the visitor she leans over, to see them better.
  tumble(yaw, pitch, f < 0 ? bank * (1 - smoothstep(s, OUT - 1.4, OUT)) : bank * 0.5 + 0.4 * smoothstep(s, FALL + 5, FALL + 7.5) * (1 - smoothstep(s, FALL + 10, FALL + 12)), out)
  return s > FALL ? out.slerp(FALLEN, 1 - smoothstep(s - FALL, 0.9, 5)) : out
}

// The same arc for the graphics card. fly: her middle, turned: a point of her body, both this many seconds after her middle left the water.
const ARC = /* glsl */ `
  vec3 fly(float t) { return ${vec(START)} + ${vec(PUSH)} * t - vec3(0.0, t > 0.0 ? ${glsl(PULL / 2)} * t * t : 0.0, 0.0); }
  vec3 turned(vec3 v, float t) {
    float f = t / ${glsl(AIR)}, r = ${glsl(ROLL)} * smoothstep(0.08, 0.95, f), x = -mix(${glsl(STEEP)}, ${glsl(FLAT)}, smoothstep(0.22, 1.0, f)), y = ${glsl(YAW)};
    v = vec3(v.x * cos(r) - v.y * sin(r), v.x * sin(r) + v.y * cos(r), v.z);
    v = vec3(v.x, v.y * cos(x) - v.z * sin(x), v.y * sin(x) + v.z * cos(x));
    return vec3(v.x * cos(y) + v.z * sin(y), v.y, v.z * cos(y) - v.x * sin(y));
  }`
// Water that streams off her while she flies, that bursts out round her as she comes, and that the fall throws up.
const VEIL = 2400, BURST = 900, SPLASH = 2300
function shower(u, body) {
  const n = VEIL + BURST + SPLASH, dice = random(612), from = new Float32Array(n * 3), { position } = body.geometry.attributes
  for (let i = 0; i < VEIL; i++) a.fromBufferAttribute(position, Math.floor(dice() * position.count)).toArray(from, i * 3)
  return drops(n, { seed: 613, uniforms: u, from, pull: PULL, head: `uniform float uFlown; ${ARC}`, path: /* glsl */ `
        float since;
        if (gl_VertexID < ${VEIL}) {
          // It leaves the skin some time after that part of her has come out, slower than she is, and falls behind.
          since = -position.z * ${glsl(Math.sin(STEEP) / PUSH.y)} * (position.z < 0.0 ? 1.25 : 1.0) + 2.3 * aSeed.x * aSeed.x;
          p = fly(since) + turned(position, since); v = (fly(since + 0.03) + turned(position, since + 0.03) - p) / 0.03 * mix(0.15, 0.8, aSeed.y) + (aSeed.yzw - 0.5) * vec3(3.0, 1.0, 3.0);
          r = 0.035 + 0.15 * pow(aSeed.w, 3.0);
        } else if (gl_VertexID < ${VEIL + BURST}) {
          float w = aSeed.x * 6.28319;
          since = ${glsl(NOSE - OUT)} + 1.7 * aSeed.y * aSeed.y;
          v = vec3(cos(w), 0.0, sin(w)); p = ${vec(START)} + v * 2.2; v = v * (1.0 + 6.0 * aSeed.z) + vec3(0.0, 4.0 + 8.0 * aSeed.w * (1.2 - aSeed.z), 0.0);
          r = 0.05 + 0.16 * aSeed.z * aSeed.w;
        } else {
          float w = aSeed.x * 6.28319; vec2 rim = vec2(cos(w) * 2.6, sin(w) * 12.5), way = normalize(vec2(cos(w) / 2.6, sin(w) / 12.5));
          since = ${glsl(AIR)} + 0.45 * aSeed.y;
          rim += way * 2.0 * aSeed.z; way *= 2.0 + 11.0 * aSeed.z;
          p = ${vec(BED)} + vec3(rim.x * ${glsl(Math.cos(YAW))} + rim.y * ${glsl(Math.sin(YAW))}, 0.0, rim.y * ${glsl(Math.cos(YAW))} - rim.x * ${glsl(Math.sin(YAW))});
          v = vec3(way.x * ${glsl(Math.cos(YAW))} + way.y * ${glsl(Math.sin(YAW))}, 6.0 + 12.0 * aSeed.w * (1.25 - aSeed.z), way.y * ${glsl(Math.cos(YAW))} - way.x * ${glsl(Math.sin(YAW))});
          r = 0.05 + 0.26 * pow(aSeed.w, 2.0) * (1.0 - 0.5 * aSeed.z);
        }
        t = uFlown - since;` })
}

export default async function createRide({ camera, swim, look, rig, sea, sound, say: tell, animals, quality, calm }) {
  const { whale } = animals, { mesh, uBeat, uPose } = whale, group = new Group(), foam = document.querySelector('.foam')
  const u = { uFlown: { value: -99 }, uClimb: { value: Array.from({ length: 24 }, (_, i) => place(lerp(16.4, 22.3, i / 23), V())) }, uNow: { value: 0 } }
  const crown = wall({ at: BED, yaw: YAW, long: 12.5, wide: 2.6, up: 17, out: 8.4 }), collar = wall({ at: START, yaw: YAW, long: 2.7, wide: 2.4, up: 8.6, out: 3.1 })
  const rain = shower(u, mesh)
  // Mist round her as she comes out, off the wall, and clouds of air under water where she fell.
  const mist = puffs(70, { seed: 614, uniforms: u, head: 'uniform float uFlown;', order: 5, soft: 0.12, path: /* glsl */ `
    float w = aSeed.x * 6.28319, t;
    if (gl_InstanceID < 26) {
      t = uFlown - ${glsl(NOSE - OUT)} - aSeed.y * 1.6;
      p = ${vec(START)} + vec3(cos(w), 0.0, sin(w)) * (1.6 + 2.6 * t * aSeed.z) + vec3(0.0, 0.3 + (3.0 + 5.0 * aSeed.w) * t - 3.6 * t * t, 0.0); r = 0.8 + 1.7 * min(t, 1.6);
    } else {
      t = uFlown - ${glsl(AIR)} - aSeed.y * 0.5; vec2 rim = vec2(cos(w) * (2.4 + 7.4 * t * (0.4 + aSeed.z)), sin(w) * (12.5 + 2.5 * t));
      p = ${vec(BED)} + vec3(rim.x * ${glsl(Math.cos(YAW))} + rim.y * ${glsl(Math.sin(YAW))}, 0.4 + (5.0 + 8.0 * aSeed.w) * t - 4.2 * t * t, rim.y * ${glsl(Math.cos(YAW))} - rim.x * ${glsl(Math.sin(YAW))}); r = 1.2 + 3.0 * min(t, 1.8);
    }
    torn = 0.12 + 0.2 * max(0.0, t); thick = step(0.0, t) * smoothstep(0.0, 0.2, t) * smoothstep(2.6, 1.2, t) * 0.92;`,
  paint: `col = mix(mix(mix(uWater[1], uWater[2], 0.75), ${FOAM}, 0.35), ${FOAM}, 0.55 * edge(0.24, light) + 0.45 * edge(0.46, light));` })
  const froth = puffs(64, { seed: 615, uniforms: u, head: 'uniform float uFlown;', order: 19, soft: 0.16, path: /* glsl */ `
    float t = uFlown - ${glsl(AIR)}, along = (aSeed.x - 0.5) * 25.0, off = (aSeed.y - 0.5) * 9.0, deep = 1.0 + 8.5 * aSeed.z * aSeed.z;
    p = ${vec(BED)} + vec3(off * ${glsl(Math.cos(YAW))} + along * ${glsl(Math.sin(YAW))}, -0.6 - deep * (1.0 - exp(-2.4 * t)) + 0.55 * t, along * ${glsl(Math.cos(YAW))} - off * ${glsl(Math.sin(YAW))});
    p.y = min(p.y, ${glsl(SURFACE - 0.7)}); r = (1.3 + 2.2 * aSeed.w) * (0.6 + 0.4 * min(t, 2.5)); torn = 0.05 + 0.13 * max(0.0, t - 0.5); thick = step(0.0, t) * smoothstep(7.5, 2.0, t + 2.0 * aSeed.w);`,
  paint: `col = mix(mix(uWater[1], uWater[2], 0.7), 0.95 * ${FOAM}, 0.5 * edge(0.28, light) + 0.5 * edge(0.55, light));` })
  const air = sparks(1700, { seed: 616, uniforms: u, head: 'uniform float uFlown;', path: /* glsl */ `
    float t = uFlown - ${glsl(AIR)}, along = (aSeed.x - 0.5) * 26.0, off = (aSeed.y - 0.5) * 11.0, deep = 0.5 + 11.0 * aSeed.z;
    r = 0.035 + 0.16 * pow(aSeed.w, 3.0); hollow = 1.0;
    p = ${vec(BED)} + vec3(off * ${glsl(Math.cos(YAW))} + along * ${glsl(Math.sin(YAW))}, -0.4 - deep * (1.0 - exp(-2.6 * t)) + (0.7 + 9.0 * r) * max(0.0, t - 0.4), along * ${glsl(Math.cos(YAW))} - off * ${glsl(Math.sin(YAW))});
    p.xz += 0.14 * sin(uTime * vec2(2.3, 1.9) + aSeed.xy * 40.0);
    light = mix(uWater[2], vec3(0.9, 1.0, 0.97), 0.5) * 0.75 * step(0.0, t) * step(p.y, ${glsl(SURFACE - 0.3)}) * smoothstep(9.0, 5.0, t);` })
  // Air streams off her as she climbs.
  const climb = sparks(1000, { seed: 617, uniforms: u, head: 'uniform vec3 uClimb[24]; uniform float uNow;', path: /* glsl */ `
    float k = aSeed.x * 23.0, i = floor(k), t = uNow - mix(16.4, 22.3, aSeed.x), w = aSeed.y * 6.28319; vec3 on = mix(uClimb[int(i)], uClimb[min(23, int(i) + 1)], k - i), way = normalize(uClimb[min(23, int(i) + 1)] - uClimb[int(i)] + vec3(1e-4)), side = normalize(cross(way, vec3(0.3, 0.2, 1.0)));
    p = on - way * (4.0 + 9.0 * aSeed.w) + (side * cos(w) + cross(way, side) * sin(w)) * (2.4 + 1.6 * aSeed.z + 0.5 * t) + vec3(0.0, 0.9 * t, 0.0);
    r = 0.03 + 0.12 * pow(aSeed.z, 3.0); hollow = 1.0; light = mix(uWater[2], vec3(0.9, 1.0, 0.97), 0.6) * 0.7 * smoothstep(0.5, 0.8, t) * smoothstep(4.0, 1.5, t) * step(p.y, ${glsl(SURFACE - 0.3)});` })
  const threads = wakes(4, { seed: 618, light: 'mix(uWater[2], vec3(1.0), 0.4) * 0.28' })
  group.add(crown.mesh, collar.mesh, rain, mist, froth, air, climb, threads.mesh)

  // Over her blowholes and before the fin of her back.
  const SEAT = V(0, 2.72, 2.2), HOME = V(-20, 3.9, 22), DIP = V(50.5, SURFACE, 144)
  // The ends of her flukes and of her fins, moved the way her shader moves them.
  const TIPS = [V(4.7, 0.3, -17), V(-4.7, 0.3, -17), V(8.5, -3.2, -1.5), V(-8.5, -3.2, -1.5)]
  function tip(i, out) {
    const { x: hard, y: bend, z: high, w: wave } = uPose.value, beat = uBeat.value, { z } = TIPS[i], from = 5 - z
    a.copy(TIPS[i]).y += Math.sin(beat - from * 0.13) * from * from * 0.0068 * hard + bend * z * z * 0.01 + (i > 1 ? 0.89 * (Math.sin(beat / 2) * 1.5 * wave + high) : 0)
    out.copy(a.applyMatrix4(mesh.matrixWorld))
  }
  const eye = V(), aim = V(), was = V(), seat = V(), gaze = V(), ahead = V(), right = V(), up = V(), from = V(), shot = new Quaternion()
  const LOOSE = OUT + 0.5, DOWN = 26.5 // she throws the visitor off, and they come down
  let s = 0, told = 0, done = 0, base = 0, quake = 0, leaving = false, k = 0
  const steps = [
    [NOSE - 0.16, () => { sea.splash(START, 3.2); sound.splash(4); sound.thud(1.3); sound.deep(3); quake = 0.7 }],
    [FALL, () => { sea.splash(BED, 6.5); sound.thud(1.5); sound.splash(5); sound.erupt(0.55); quake = 1.6 }],
  ]
  // The picture goes white for a blink where the lens crosses the surface.
  const blink = (at) => { if (!leaving && s > at - 0.35 && !document.hidden) { leaving = true; foam.animate({ opacity: [0, 1, 0] }, { duration: 700, easing: 'ease-out' }) } }
  return {
    group,
    get gaze() { return s > CUT && s < FALL + 12.5 ? gaze : null },
    get quake() { return quake },
    get frame() { return s > CUT && s < FALL + 11 ? 1 : 0 },
    get grand() { return s > CUT && s < FALL + 11 ? 0.5 : 0 },
    // Time runs slower while she hangs in the air.
    get pace() { return calm() ? 1 : 1 - 0.62 * smoothstep(s, OUT + 0.05, OUT + 0.6) * (1 - smoothstep(s, FALL - 1, FALL)) - 0.3 * smoothstep(s, FALL - 0.6, FALL) * (1 - smoothstep(s, CUT - 0.1, CUT)) },
    holds: () => s < CUT,
    spot: () => ({ at: HOME, yaw: 0, pitch: -0.3 }),
    begin() {
      s = told = done = quake = k = 0
      base = look.yaw
      leaving = false
      threads.clear()
      whale.hold()
      place(0, mesh.position)
      lie(0, mesh.quaternion)
      whale.calf.join(1, 9.5)
    },
    end() {
      whale.free()
      shared.uSplash.value.w = 1
    },
    update(dt) {
      const past = s
      s += dt
      quake *= Math.exp(-1.7 * dt)
      if (s > 17 && s < LEAVE) quake = Math.max(quake, 0.3 * smoothstep(s, 17, 20))
      if (told < LINES.length && s > LINES[told][0]) tell(LINES[told++][1])
      // The calf cannot keep up with her, and waits where she comes down.
      if (s > LEAVE && past <= LEAVE) whale.calf.mesh.visible = false
      if (done < steps.length && s > steps[done][0]) steps[done++][1]()

      place(s, mesh.position)
      lie(s, mesh.quaternion)
      mesh.updateMatrixWorld()
      const [hard, fast, bend, high, wave] = POSE(s)
      uBeat.value += dt * fast
      uPose.value.set(hard, bend, high, wave)
      mesh.visible = true
      u.uFlown.value = s - OUT
      u.uNow.value = s
      crown.uAge.value = s - FALL
      collar.uAge.value = s - NOSE
      crown.mesh.visible = s > FALL && s < FALL + 3
      collar.mesh.visible = s > NOSE && s < NOSE + 2
      rain.visible = mist.visible = s > NOSE && s < CUT + 1
      froth.visible = air.visible = s > FALL
      climb.visible = s > 16.4 && s < LEAVE + 0.5
      threads.update(dt, tip, (pace) => (s > LEAVE && s < CUT ? 0 : 0.8 * smoothstep(pace, 3, 9)))
      // Nobody hangs in her way, or in front of the lens.
      if (s < LEAVE) for (const soon of [0, 0.7, 1.4]) {
        place(s + soon, aim)
        eye.copy(camera.position).sub(mesh.position).add(aim)
        for (const j of animals.jellies) for (const [at, wide] of [[aim, 12], [eye, 9]]) {
          const off = a.copy(j.home).add(j.shove).sub(at), room = wide - off.length()
          if (room > 0) j.shove.addScaledVector(off.setY(off.y * 0.4).normalize(), room * Math.min(1, 4 * dt))
        }
      }
      const share = clamp(0.25 + 0.5 * quality().specks, 0.4, 1)
      rain.geometry.setDrawRange(0, VEIL + BURST + Math.round(SPLASH * share))
      air.geometry.setDrawRange(0, Math.round(1700 * share))
      climb.geometry.setDrawRange(0, Math.round(1000 * share))
      gaze.set(0, 0, 4.7).applyMatrix4(mesh.matrixWorld)
      if (s >= CUT) {
        // Under water again, beside her, and free.
        if (past < CUT) {
          whale.calf.join(1)
          look.yaw = rig.yaw = Math.atan2(gaze.x - swim.pos.x, gaze.z - swim.pos.z)
          look.pitch = rig.pitch = -0.05
          look.idle = 1
          rig.focus.copy(swim.pos)
          rig.air = rig.roll = 0
          Object.assign(swim, { yaw: look.yaw, pitch: -0.5, roll: 0, yawVel: 0, pitchVel: 0, rollVel: 0, leap: 0 })
          swim.vel.set(0, -2.5, 0)
          sea.burst(swim.pos)
          sound.deep(4)
        }
        return s < OVER
      }

      // Whoever rides: afloat until her back comes up under them, then on it, then thrown into the air, head over heels.
      was.copy(swim.pos)
      seat.copy(SEAT).applyMatrix4(mesh.matrixWorld)
      if (s < LOOSE) {
        const sits = smoothstep(s, BOARD - 0.15, BOARD + 0.7)
        swim.pos.copy(HOME)
        swim.pos.y += 0.15 * Math.sin(s * 1.6)
        swim.pos.lerp(seat, sits)
        e.setFromQuaternion(mesh.quaternion)
        Object.assign(swim, { yaw: e.y * sits, pitch: -e.x * sits, roll: e.z * sits })
        from.copy(swim.pos)
      } else {
        const t = s - LOOSE, whole = DOWN - LOOSE, v = clamp(t / whole, 0, 1)
        swim.pos.lerpVectors(from, DIP, v)
        swim.pos.y += (PULL / 2) * t * Math.max(0, whole - t)
        // Under the surface the water stops them.
        if (t > whole) swim.pos.y = SURFACE - 5 * (1 - Math.exp(-2.2 * (t - whole)))
        Object.assign(swim, { pitch: STEEP - (calm() ? 2.2 : 2.2 + Math.PI * 4) * smoothstep(v, 0, 1), roll: 0 })
      }
      if (dt > 0) swim.vel.copy(swim.pos).sub(was).divideScalar(dt).clampLength(0, 20)
      swim.effort = 0.25
      swim.phase += dt * 6

      // They may look around. Left alone, the lens comes back.
      e.setFromQuaternion(mesh.quaternion)
      let turn = angleDiff(look.yaw, base), tilt = look.pitch
      if (s > BOARD && look.idle > 1) { turn *= Math.exp(-1.6 * dt); tilt *= Math.exp(-1.6 * dt) }
      base = lerp(0, along(s)[0], smoothstep(s, BOARD, BOARD + 1))
      look.yaw = base + turn
      look.pitch = tilt
      blink(s < LEAVE ? LEAVE : CUT)
      if (past < LEAVE && s >= LEAVE) leaving = false
      return true
    },
    lens(camera) {
      if (s < 3.4 || s >= CUT) return
      if (s < LEAVE) {
        k = smoothstep(s, 3.4, 5.6)
        const [side, over, back, far, lift] = CHASE(s), [yaw, pitch] = along(s), y = yaw + angleDiff(look.yaw, base), p = clamp(pitch * 0.75 + look.pitch * smoothstep(s, 4, 6), -1.2, 1.2)
        ahead.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p))
        right.set(Math.cos(y), 0, -Math.sin(y))
        up.crossVectors(ahead, right)
        eye.copy(seat).addScaledVector(ahead, -back).addScaledVector(right, side).addScaledVector(up, over)
        eye.y = clamp(eye.y, floor(eye.x, eye.z) + 5.5, SURFACE - 0.8)
        aim.copy(seat).addScaledVector(ahead, far).addScaledVector(up, lift)
      } else {
        // Beside her arc, low over the water, nearer as she falls. A narrow picture needs more room.
        k = 1
        const near = smoothstep(s, OUT + 0.9, FALL), far = lerp(lerp(18.5, 24, smoothstep(s, NOSE, OUT + 0.9)), 16, near) * clamp(1.35 / camera.aspect, 1, 1.9)
        eye.copy(MIDDLE).addScaledVector(VIEW, -far).addScaledVector(PUSH, 0.7 * near)
        eye.y = SURFACE + 1.8 + 0.12 * Math.sin(s * 2.1)
        aim.copy(START).lerp(mesh.position, smoothstep(s, NOSE, OUT + 0.4))
        const high = lerp(3.2, Math.max(1, (aim.y - SURFACE) * 0.72), smoothstep(s, NOSE, OUT + 0.7))
        aim.sub(MIDDLE).multiplyScalar(lerp(0.5, 0.72, near)).add(MIDDLE).setY(SURFACE + high)
      }
      shot.copy(camera.quaternion)
      camera.position.lerp(eye, k)
      camera.lookAt(aim)
      camera.quaternion.slerp(shot, 1 - k)
    },
  }
}
