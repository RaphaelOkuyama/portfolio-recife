// The living scene of 404.html: the dark water past the edge of the map. Aka cannot resist the light and swims after the pointer, the
// giant anglerfish turns after Aka and snaps at it, and swallows whoever goes back to the reef. Until this is ready, and wherever it
// fails, the still pictures of the same moment stay, see lost.css.
import { MathUtils, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { applyDaylight } from './daylight.js'
import { createFish } from './fish.js'
import { lookAround, shared } from './gouache.js'
import { createGulper } from './gulper.js'
import { createBloom, createVeil } from './light.js'
import { STEP } from './passage.js'
import { createGovernor, createWatch } from './quality.js'
import { loadSculpt } from './sculpt.js'
import { createSea } from './sea.js'
import { V } from './shapes.js'
import { angleDiff, createSwim, ease, heading, SPEED, stepSwim } from './swim.js'

const { clamp, lerp, smoothstep } = MathUtils
const shapes = loadSculpt('angler')
const still = document.querySelector('.lure'), canvas = document.createElement('canvas')
canvas.setAttribute('aria-hidden', 'true')
still.after(canvas)
// Drawn without a graphics card this would only stutter, and the pictures do better.
const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
if (!context) throw Error('no graphics card for the scene of this page')
const renderer = new WebGLRenderer({ canvas, context })
renderer.debug.checkShaderErrors = import.meta.env.DEV
const touch = matchMedia('(pointer: coarse)').matches, weak = touch || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4
const scene = new Scene(), camera = new PerspectiveCamera(), bloom = createBloom(renderer, false), veil = createVeil(renderer)
applyDaylight(12)
shared.uMurk.value = 1
// The light of the surface does not get here.
shared.uSunny.value = 0
shared.uGlow.value = 0.8

// The lens is here, far from everything else in the sea, and looks toward -z.
const HERE = V(-100, -12, -70)
// For a window that is wide and for one that is tall. shape, at: the proportions of the still picture and which part of it stays in sight,
// as in lost.css. head, yaw: where the mouth of the giant is, seen from the lens, and where it points. aka: where Aka looks at the light,
// dares: how much closer it comes now and then, flees: how far it backs away from what scares it. reach: how near the mouth is too near.
const POSES = {
  wide: { shape: 16 / 9, at: [0.48, 0.25], fov: 45, head: V(3.85, 0, -15.2), yaw: -1.31, aka: V(-3.2, 1.9, -13.7), dares: V(1.9, -0.6, 0), flees: V(-1.9, 0.3, 1.6), reach: 6.3 },
  tall: { shape: 9 / 17, at: [0.5, 0], fov: 60, head: V(2.8, 2.6, -17.5), yaw: -1.1, aka: V(-2.1, 3.6, -15), dares: V(1.1, -1, -0.9), flees: V(0.4, -0.5, 4), reach: 4.6 },
}
let quality, pose
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas
  if (!w || !h) return
  const dpr = bloom.resize(quality), was = pose
  pose = w / h <= 0.8 ? POSES.tall : POSES.wide
  const { shape, at: [x, y], fov } = pose, wide = Math.max(w, h * shape), high = wide / shape
  camera.fov = fov
  // What `background-size: cover` does to the picture.
  camera.setViewOffset(wide, high, (wide - w) * x, (high - h) * y, w, h)
  shared.uScale.value = (high * dpr * Math.tan(MathUtils.degToRad(27.5))) / Math.tan(MathUtils.degToRad(fov / 2))
  if (pose !== was) swim.pos.copy(pose.aka).add(HERE)
}

const swim = createSwim(HERE), fish = createFish(), sea = createSea(), giant = createGulper(await shapes)
swim.yaw = 1.45
sea.top.visible = false
giant.mesh.frustumCulled = false
scene.add(sea.group, fish.mesh, giant.mesh)
const govern = createGovernor(weak ? 4 : 2, (next) => { quality = next; sea.tend(next); resize() }, touch ? 4 : 2, bloom.painted), watch = createWatch(renderer)
addEventListener('resize', resize)

// Where the pointer is, in the window and from -1 to 1, and for how long it has been at rest.
const pointer = { x: 0, y: 0, rest: Infinity }, look = { x: 0, y: 0 }
const words = document.querySelector('.intro')
for (const kind of ['pointermove', 'pointerdown']) addEventListener(kind, (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, rest: 0 }))
const goal = V(), away = V(), forward = V(), base = V(), aim = V(), toward = V(), mouth = V(), p = V()
// The spot under the pointer, as far away as Aka is. It stays off the words and in front of the giant.
function under() {
  const box = words.getBoundingClientRect(), y = pointer.x < box.right && pointer.y > box.top - 60 ? box.top - 60 : pointer.y
  p.set((pointer.x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position)
  goal.copy(camera.position).addScaledVector(p, (HERE.z + pose.aka.z - camera.position.z) / p.z)
  goal.addScaledVector(base, Math.max(0, 2.5 - p.copy(goal).sub(mouth).dot(base)))
}

// The light calls, goes out and calls again, every so many seconds.
const CALL = 6
const calls = (k) => smoothstep(k, 0.2, 0.32) * (1 - smoothstep(k, 0.78, 0.9)) * (1 - 0.3 * smoothstep(k, 0.5, 0.55) * (1 - smoothstep(k, 0.57, 0.62)))
// Solid, so Aka never swims into it.
const flesh = Array.from({ length: 5 }, () => ({ c: V(), r: 3.4 }))
const water = { floor: () => -1e3, ceiling: 1e3, boundary: () => 0, flow: () => 0, colliders: flesh }
const input = { dir: V(), speed: 0 }
// clock: goes on from where the light of the pictures is. bite: seconds since the giant last snapped. bold: for how long Aka has been within
// its reach. there: Aka is where it was going.
let clock = 0, bite = 9, bold = 0, there = true
// Whoever goes back to the reef gets there as whoever leaves the bay does, see escape.js: swallowed. It takes this many seconds, as in lost.css.
const SWALLOW = 0.95
let gone = null

function update(dt) {
  shared.uTime.value += dt
  clock += dt
  const t = shared.uTime.value, k = (clock / CALL) % 1, spine = giant.uSpine.value
  pointer.rest += dt
  const led = pointer.rest < 5

  // The lens leans a little after the pointer.
  look.x += ((led ? (pointer.x / innerWidth) * 2 - 1 : 0) - look.x) * ease(1.4, dt)
  look.y += ((led ? 1 - (pointer.y / innerHeight) * 2 : 0) - look.y) * ease(1.4, dt)
  camera.position.copy(HERE).add(p.set(0.9 * look.x + 0.12 * Math.sin(t * 0.31), 0.5 * look.y, 0))
  camera.lookAt(p.copy(HERE).setZ(HERE.z - 14))
  camera.updateMatrixWorld()

  // While someone keeps Aka there the light stays on.
  let near = swim.pos.distanceTo(mouth), lit = Math.max(calls(k), led ? 1 - smoothstep(Math.min(swim.pos.distanceTo(giant.bulb), near - 2), 3, 4.5) : 0)

  // The giant: heavy, slow, and always turned a little after Aka. When it snaps, it throws itself forward and draws back.
  bite += dt
  heading(pose.yaw, 0, base)
  toward.copy(swim.pos).sub(mouth)
  toward.setY(toward.y * 0.4).normalize()
  aim.lerp(toward.lerpVectors(base, toward, Math.min(1, 0.5 / Math.max(0.01, base.angleTo(toward)))).normalize(), ease(1.6, dt)).normalize()
  const lunge = smoothstep(bite, 0, 0.16) * (1 - smoothstep(bite, 0.5, 2.8))
  spine[4].copy(HERE).add(pose.head).addScaledVector(base, 2.3 * lunge - 4 * STEP).add(p.set(0.16 * Math.sin(t * 0.6), 0.24 * Math.sin(t * 0.83), 0.12 * Math.sin(t * 0.47)))
  for (let i = 3; i >= 0; i--) spine[i].copy(spine[i + 1]).addScaledVector(p.lerpVectors(base, aim, 1 - i / 4).normalize(), STEP)
  for (let i = 5; i < spine.length; i++) spine[i].copy(spine[i - 1]).addScaledVector(base, -STEP)
  if (gone !== null) {
    // Out goes the light, and when it comes back the mouth is right there.
    gone += dt
    const u = gone / SWALLOW, turn = smoothstep(u, 0, 0.42), rush = smoothstep(u, 0.42, 0.95) ** 1.4
    spine.forEach((v, i) => v.lerp(p.copy(camera.position).add(toward.set(0, -0.4, 15 * rush - 12.5 - i * STEP)), turn))
    lit = 1 - smoothstep(u, 0, 0.1) + 1.1 * smoothstep(u, 0.4, 0.46)
    near = u < 0.36 ? 9 : 0
    bite = 9
  }
  mouth.copy(spine[0])
  flesh.forEach(({ c }, i) => c.copy(spine[i]))
  giant.light(1.15 * lit)
  giant.uStare.value = 0.8 * (1 - lit)
  const wide = bite < 0.13 ? 1 : bite < 0.5 ? 0.18 : lerp(0.95, 0.42, smoothstep(near, 5, 9)) + 0.05 * Math.sin(t * 1.7)
  giant.uOpen.value += (wide - giant.uOpen.value) * ease(bite < 0.5 ? 26 : gone !== null ? 14 : 2.2, dt)

  if (gone !== null) {
    // It is pulled along, to be swallowed with whoever is looking.
    swim.vel.setScalar(0)
    swim.pos.lerp(p.copy(camera.position).add(toward.set(0, -1, -5)), ease(8, dt))
    swim.yaw += angleDiff(Math.PI, swim.yaw) * ease(9, dt)
    Object.assign(swim, { pitch: 0, roll: 0.3 * Math.sin(gone * 24), effort: 0.9, phase: swim.phase + 16 * dt })
  } else {
    // Aka: after the pointer, or on its own: closer to the light while it is on, every other time too close, and back when it goes out.
    if (led) under()
    else {
      const scared = Math.max(1 - lit, 1 - smoothstep(bite, 0.9, 1.8))
      goal.copy(HERE).add(pose.aka).add(p.set(0.5 * Math.sin(t * 0.53), 0.4 * Math.sin(t * 0.71), 0.5 * Math.sin(t * 0.43)))
      goal.addScaledVector(pose.dares, (Math.floor(clock / CALL) % 2) * smoothstep(k, 0.36, 0.5) * (1 - scared)).addScaledVector(pose.flees, scared)
    }
    const far = away.copy(goal).sub(swim.pos).length()
    // There, it hangs in the water and looks at the light, and a little at what is behind it. Without a turn it drifts to what is near.
    there = far < (there ? 1.8 : 0.9)
    if (there) {
      input.dir.lerpVectors(giant.bulb, mouth, 0.25).sub(swim.pos).normalize()
      input.dir.y *= 0.4
      input.speed = 0
      swim.vel.addScaledVector(away, 5 * dt)
    } else { input.dir.copy(away).divideScalar(far); input.speed = Math.min(SPEED.fast, 1 + far * 1.6) }
    if (swim.vel.length() > 0.4 + far * 2.6) swim.vel.multiplyScalar(Math.exp(-4 * dt))
    bold = near < pose.reach && bite > 3.4 ? bold + dt : 0
    if (bold > 1.1) { bite = bold = 0; sea.blow(mouth, aim, 14) }
    // The water it throws forward washes Aka away just in time.
    if (bite < 0.12) swim.vel.addScaledVector(p.copy(HERE).add(pose.aka).add(pose.flees).sub(swim.pos).normalize(), 90 * dt)
    // Something this small lives faster than what hunts it, most of all with somebody to follow.
    stepSwim(swim, input, dt * (led ? 2 : 1.3), water)
  }

  fish.update(swim)
  sea.update(dt, swim, heading(swim.yaw, swim.pitch, forward), camera.position, fish.stern)
  fish.mesh.position.y += Math.sin(t * 1.3) * 0.05
}
const draw = () => {
  lookAround()
  veil(camera, bloom.size.x, bloom.size.y)
  bloom.render(scene, camera)
}

mouth.copy(HERE).add(pose.head)
heading(pose.yaw, 0, aim)
giant.uOpen.value = 0.75
update(0)
await renderer.compileAsync(scene, camera)
draw()
clock = (still.getAnimations({ subtree: true })[0]?.currentTime ?? 0) / 1000
document.body.classList.add('alive')
let then = performance.now(), late = 0
const rest = () => { renderer.setAnimationLoop(null); document.body.classList.remove('alive') }
renderer.setAnimationLoop((now) => {
  const dt = (now - then) / 1000
  then = now
  // Where even the lightest picture stutters, the still ones do better.
  late = dt > 0.1 && !document.hidden ? late + 1 : 0
  if (late > 25) return rest()
  update(clamp(dt, 0, 0.1))
  govern(dt, watch(draw))
})
canvas.addEventListener('webglcontextlost', rest)

for (const home of document.querySelectorAll('[href="/"], [href="/en/"]')) home.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !document.body.classList.contains('alive')) return
  e.preventDefault()
  if (gone !== null) return
  gone = 0
  document.body.classList.add('swallowed')
  setTimeout(() => location.assign(home.href), SWALLOW * 1000)
})
// Whoever comes back finds the page as it was before that.
addEventListener('pageshow', () => { if (gone !== null) location.reload() })

if (import.meta.env.DEV) window.__adrift = { renderer, shared, camera, swim, giant, sea, pointer, update, draw, HERE, POSES, swallow: () => { gone = 0 }, at: (time) => { clock = time } }
