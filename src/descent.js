// The page with every project is a dive: scrolling it goes down between two cliffs, from the reef under the bright surface to the sand where
// only jellyfish give light. Beside each project floats its piece of the reef, and Aka swims along. The words are there from the start; the
// sea comes in behind them once it is ready, and where it cannot come the page stays as it was, see dive.css.
import { Group, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector4, WebGLRenderer } from 'three'
import { createArrival } from './arrival.js'
import { ASIDE, AWAY, createCanyon, HERE, STOPS, swell } from './canyon.js'
import { chest } from './chest.js'
import { createCompressor } from './compressor.js'
import { cullPlants } from './crowds.js'
import { applyDaylight, nightfall, veilSun } from './daylight.js'
import { createFish } from './fish.js'
import { common, lookAround, shared, wired } from './gouache.js'
import { createJellies } from './jellies.js'
import { createBloom, createShade, createVeil, createWeb } from './light.js'
import { createOctopus } from './octopus.js'
import { createGovernor, createWatch } from './quality.js'
import { createFlat, createHeart, createPlanets } from './relics.js'
import { createSchool } from './schools.js'
import { loadSculpt } from './sculpt.js'
import { createSea } from './sea.js'
import { V } from './shapes.js'
import { createSwim, ease, heading, SPEED, stepSwim } from './swim.js'

const { clamp, degToRad, lerp, radToDeg, smoothstep } = MathUtils
const canvas = document.createElement('canvas')
canvas.setAttribute('aria-hidden', 'true')
document.body.prepend(canvas)
// Drawn without a graphics card this would only stutter.
const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
if (!context) {
  document.body.classList.remove('dive')
  canvas.remove()
  throw Error('no graphics card for the scene of this page')
}
const renderer = new WebGLRenderer({ canvas, context })
renderer.debug.checkShaderErrors = import.meta.env.DEV
const touch = matchMedia('(pointer: coarse)').matches, weak = touch || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4
// Whoever reads and scrolls meanwhile must not wait for all of this at once. A timer would hold each piece for 4 ms.
const { port1, port2 } = new MessageChannel(), breathe = () => new Promise((go) => { port1.onmessage = go; port2.postMessage(0) })
const scene = new Scene(), camera = new PerspectiveCamera(45, 1, 0.1, 600)
applyDaylight(12)
// The sun stands ahead, so its shafts fall toward the lens.
shared.uBeam.value.set(0.22, -0.82, 0.42).normalize()
const shade = createShade(renderer, scene, 1024), bloom = createBloom(renderer, false), web = createWeb(renderer), veil = createVeil(renderer)
await breathe()

const [, clinics, dungeon, gas, space, home] = STOPS
// The contacts are in the chests of the reef, so one lies at the bottom.
const hoard = chest(1.25), lies = V(HERE.x + 2.5, 0, HERE.z - AWAY - 1.3)
hoard.mesh.position.copy(lies).setY(swell(lies.x, lies.z) - 0.1)
hoard.mesh.rotation.set(0.05, Math.PI + 0.42, 0.06)
const canyon = await createCanyon([{ at: hoard.mesh.position.clone().setY(STOPS.at(-1).deep), r: 1.5, low: 2.3 }], breathe)
scene.add(canyon.all, hoard.mesh)
shade([canyon.all])
await breathe()

const pieces = new Group(), octopus = createOctopus({ den: dungeon.spot.clone().setY(dungeon.deep - dungeon.up), face: 0.45, ground: () => 0, near: 4.2, size: dungeon.size })
loadSculpt('octopus').then((made) => octopus.arm(made.octopus)).catch(console.warn)
await breathe()
clinics.mesh = createHeart()
space.mesh = createPlanets()
home.mesh = createFlat()
await breathe()
const machine = createCompressor()
gas.mesh = machine.mesh
for (const { mesh, spot, size, nod = 0 } of [clinics, gas, space, home]) {
  mesh.position.copy(spot)
  mesh.scale.setScalar(size)
  mesh.rotation.x = nod
  mesh.frustumCulled = false
  pieces.add(mesh)
}
pieces.add(octopus.mesh, octopus.pearl)
await breathe()

const swim = createSwim(V(HERE.x + 2.2, STOPS[0].deep - 0.4, HERE.z - AWAY)), fish = createFish(), sea = createSea()
swim.yaw = -1.2
await breathe()
// They hang where the last words are, and a few on the way there.
const jellies = createJellies(16, [
  [-1.6, -24.2, -19, 1], [1.8, -21.8, -23, 0.9],
  [2.9, -27.7, -7.6, 0.8], [3.9, -30.8, -10.5, 0.75], [0.6, -29.4, -14, 1],
  [-2.8, -32.6, -7.4, 0.75], [-1, -35.4, -10.5, 0.8], [-4, -33.6, -14, 1], [1.4, -33, -19, 1.1],
  [3.6, -38.4, -8.6, 0.8], [0.6, -39.2, -11.5, 0.8], [4, -37.4, -13.5, 0.9], [1.2, -36.6, -15, 0.8], [-2, -38.2, -15, 1], [5.2, -39.4, -18, 1.1], [-4.6, -39.6, -19, 1],
].map(([x, y, z, size]) => [HERE.x + x, y, HERE.z + z, size]))
const loop = (x, y, z, r, turn, rise) => (t) => [HERE.x + x + Math.cos(t * turn) * r, y + Math.sin(t * turn * 1.7) * rise, HERE.z + z + Math.sin(t * turn) * r * 0.7]
const schools = [
  createSchool({ count: 60, body: 'coral', tip: 'yellow', spread: 1.9, size: 0.42, side: 4, route: loop(1.5, 7.5, -13, 5, 0.16, 1.4) }),
  createSchool({ count: 70, body: 'jelly', tip: 'lagoon', spread: 2.6, size: 0.55, side: -4, route: loop(0, -9, -16, 5.5, -0.13, 5) }),
]
scene.add(pieces, sea.group, fish.mesh, ...jellies.meshes, ...schools.map((s) => s.mesh))

// Made to be seen from behind, with the lens that follows. From the side it is a beam.
sea.trail.visible = false

// What a card hides is not worth painting: plain water right before the lens takes its place, and nothing behind it reaches the paper.
const sheet = new PlaneGeometry(1, 1).translate(0.5, 0.5, 0), covers = [...document.querySelectorAll('.project, #habilidades, #sobre')].map((card) => {
  const uBox = { value: new Vector4() }, mesh = new Mesh(sheet, new ShaderMaterial({
    ...wired, uniforms: { ...wired.uniforms, uBox },
    vertexShader: 'uniform vec4 uBox; void main() { gl_Position = vec4(mix(uBox.xy, uBox.zw, position.xy), -1.0, 1.0); }',
    fragmentShader: `${common} void main() { gl_FragColor = vec4(behind(), 0.49);\n#include <colorspace_fragment>\n}`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  scene.add(mesh)
  return { card, mesh, box: uBox.value }
})
let scrolled = scrollY
function cover() {
  const { clientWidth: w, clientHeight: h } = canvas
  // The page scrolls a picture or two ahead of the canvas, and the corners of a card are round.
  const spare = 30 + 3 * Math.abs(scrollY - scrolled)
  scrolled = scrollY
  for (const { card, mesh, box } of covers) {
    const { left, right, top, bottom } = card.getBoundingClientRect()
    mesh.visible = bottom - spare > 0 && top + spare < h && bottom - top > 2 * spare
    box.set(((left + spare) / w) * 2 - 1, 1 - ((bottom - spare) / h) * 2, ((right - spare) / w) * 2 - 1, 1 - ((top + spare) / h) * 2)
  }
}

// high: how much sea there is from the top to the bottom of the window, as far away as the pieces. narrow: they float over the words, not beside.
let quality, high = 1, narrow = false, fitted = [], dpr = 1
const govern = createGovernor(weak ? 4 : 2, (next) => { quality = next; sea.tend(next); resize() }, touch ? 4 : 2, bloom.painted), watch = createWatch(renderer)
// Where the page has to be for the lens to be at each stop, and how far aside the lens moves so that the piece shows between the words.
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas
  if (!w || !h) return
  // A drawing that opens makes the page longer, but not the picture larger.
  const fits = [w, h, devicePixelRatio, quality]
  if (fits.some((v, i) => v !== fitted[i])) { fitted = fits; dpr = bloom.resize(quality) }
  let room = w
  for (const s of STOPS) {
    const box = document.querySelector(s.part).getBoundingClientRect(), left = box.left, right = w - box.right, free = Math.max(left, right)
    // Beside the words, or in the open water above them where the window is narrow.
    const beside = free > w * 0.25
    s.free = beside ? { x: left > right ? left / 2 : w - right / 2, wide: free } : { x: w / 2, wide: w }
    s.at = scrollY + (beside ? box.top + box.height / 2 : box.top - parseFloat(getComputedStyle(document.querySelector(s.part)).marginTop) / 2) - h / 2
    if (s.size) room = Math.min(room, s.free.wide)
  }
  STOPS[0].at = 0
  STOPS.at(-1).at = Math.max(document.documentElement.scrollHeight - h, STOPS.at(-2).at + 1)
  // Enough for the widest of them to fit.
  high = clamp((2.9 * h) / room, 5.1, 7.6)
  narrow = room === w
  camera.fov = radToDeg(2 * Math.atan(high / 2 / AWAY))
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  shared.uScale.value = (h * dpr * Math.tan(degToRad(27.5))) / Math.tan(degToRad(camera.fov / 2))
  for (const s of STOPS) s.lens = s.side ? s.side * ASIDE - ((s.free.x / w) * 2 - 1) * (high / 2) * camera.aspect : 0
}
addEventListener('resize', resize)
// The page grows and shrinks as its pictures come and its drawings open.
new ResizeObserver(resize).observe(document.querySelector('.everything'))

const pointer = { x: 0, y: 0, rest: Infinity }, look = { x: 0, y: 0 }
for (const kind of ['pointermove', 'pointerdown']) addEventListener(kind, (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, rest: e.target.closest?.('.project, .everything > section > *, header, nav, p') ? Infinity : 0 }))
const goal = V(), away = V(), forward = V(), p = V()
const water = { floor: () => -41.6, ceiling: 13, boundary: () => 0, flow: () => 0, colliders: [clinics, gas, space, home].map(({ spot, size }) => ({ c: spot, r: 1.1 * size })) }
const input = { dir: V(), speed: 0 }
// lens: where it is, across and in depth. fall: how fast it goes down.
const lens = V(0, STOPS[0].deep, 0)
let fall = 0, trail = 0, fresh = true

// What part of the way between two stops the page has gone. It lingers at each of them, and goes faster in between.
function along() {
  let i = 0
  while (i < STOPS.length - 2 && scrollY > STOPS[i + 1].at) i++
  const a = STOPS[i], b = STOPS[i + 1], t = clamp((scrollY - a.at) / Math.max(1, b.at - a.at), 0, 1)
  return [a, b, lerp(t, t * t * (3 - 2 * t), 0.75)]
}

function update(dt) {
  shared.uTime.value += dt
  const t = shared.uTime.value, [a, b, k] = along(), deep = lerp(a.deep, b.deep, k), was = lens.y
  pointer.rest += dt
  const led = pointer.rest < 4, soft = fresh ? 1 : ease(5, dt)
  lens.y += (deep - lens.y) * soft
  lens.x += (lerp(a.lens, b.lens, k) - lens.x) * soft
  fall += ((dt ? (lens.y - was) / dt : 0) - fall) * ease(6, dt)
  if (fresh) { swim.pos.set(HERE.x + lens.x + 1.8, lens.y - 0.3, HERE.z - AWAY); fresh = false; fall = 0 }
  nightfall(smoothstep(-lens.y, 13, 34))
  veilSun(1 - smoothstep(-lens.y, 11, 25))

  // The lens leans a little after the pointer, and looks up at the surface and then ahead.
  look.x += ((pointer.x / innerWidth || 0.5) * 2 - 1 - look.x) * ease(1.4, dt)
  look.y += (1 - (pointer.y / innerHeight || 0.5) * 2 - look.y) * ease(1.4, dt)
  camera.position.set(HERE.x + lens.x + 0.3 * look.x + 0.06 * Math.sin(t * 0.31), lens.y + 0.3 + 0.2 * look.y + 0.05 * Math.sin(t * 0.47), HERE.z)
  camera.rotation.set(lerp(-0.05, 0.06, smoothstep(lens.y, 3, 9)) - 0.03 * look.y + clamp(fall * 0.012, -0.12, 0.12), 0.045 * look.x, 0, 'YXZ')
  camera.updateMatrixWorld()

  // Aka goes round the piece, ahead of the lens while it moves, or after the pointer where there is only water under it.
  if (led) {
    p.set((pointer.x / innerWidth) * 2 - 1, 1 - (pointer.y / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position)
    goal.copy(camera.position).addScaledVector(p, (0.6 - AWAY) / p.z)
  } else {
    // Longer than it is deep, so it is mostly seen from the side. Under the surface it stays clear of the name.
    const turn = t * 0.5, on = smoothstep(k, 0.15, 0.85), top = a.side ? 0 : 1 - on, side = (s) => s.side ? s.side * ASIDE : narrow ? 0 : high * camera.aspect * 0.29
    goal.set(HERE.x + lerp(side(a), side(b), on) + (narrow ? 1.5 : 1.9) * Math.cos(turn), lens.y + 0.1 - (narrow ? 1.9 : 0.5) * top + 0.55 * Math.sin(turn * 0.7) + clamp(fall * 0.35, -1.5, 1.5), HERE.z - AWAY - 0.4 - 1.4 * top + 1.6 * Math.sin(turn))
  }
  const far = away.copy(goal).sub(swim.pos).length()
  if (far > 0.35) { input.dir.copy(away).divideScalar(far); input.speed = Math.min(SPEED.fast, 0.5 + far * 1.7) }
  else { input.dir.set(0, 0, 0); input.speed = 0 }
  stepSwim(swim, input, dt * 1.3, water)
  // The page may jump: nobody waits for Aka to swim forty metres.
  if (Math.abs(swim.pos.y - lens.y) > 9) swim.pos.set(goal.x, lens.y + Math.sign(swim.pos.y - lens.y) * 5, goal.z)

  // A few bubbles rise past whoever goes down.
  if ((trail += dt * Math.min(9, Math.abs(fall))) > 1.4) { trail = 0; sea.bubble(p.set(camera.position.x + (Math.random() - 0.5) * high * camera.aspect, lens.y - high * 0.6, HERE.z - 3 - Math.random() * 6), 2) }

  for (const s of [clinics, gas, space, home]) if ((s.mesh.visible = Math.abs(s.deep - lens.y) < 8)) {
    s.mesh.rotation.y = s === gas ? 0.5 * Math.sin(t * 0.35) : t * 0.3
    if (s !== gas) s.mesh.position.y = s.spot.y + 0.07 * Math.sin(t * 0.8)
  }
  machine.needle.rotation.z = -0.9 + Math.sin(t * 0.9) * 0.5 + Math.sin(t * 7) * 0.05
  octopus.mesh.visible = octopus.pearl.visible = Math.abs(dungeon.deep - lens.y) < 8
  octopus.update(dt, swim)
  // It opens for whoever gets there.
  hoard.open += ((lens.y < -38 ? 1 : 0) - hoard.open) * ease(2, dt)
  hoard.lid.rotation.x = hoard.open * 1.75
  hoard.inside.visible = hoard.open > 0.01

  cover()
  cullPlants(camera, quality.reach)
  fish.update(swim)
  sea.top.visible = lens.y > -16
  sea.update(dt, swim, heading(swim.yaw, swim.pitch, forward), camera.position, fish.stern)
  jellies.update(dt, swim)
  for (const s of schools) if ((s.mesh.visible = Math.abs(s.center.y - lens.y) < 22)) s.update(dt, swim, camera.position)
}
const draw = () => {
  lookAround()
  if (lens.y > -26) web()
  veil(camera, bloom.size.x, bloom.size.y)
  bloom.render(scene, camera)
}

// First what the lens sees at once, then the rest, each as soon as the card is ready for it.
const arrival = createArrival(renderer, scene, camera, () => 1), first = [sea.group, ...canyon.rock, fish.mesh, ...canyon.plants], rest = [schools[0].mesh, pieces, schools[1].mesh, ...jellies.meshes, canyon.sand, hoard.mesh]
arrival.hide([...first, ...rest])
update(0)
let then = performance.now(), late = 0, alive = false
const still = () => { renderer.setAnimationLoop(null); document.body.classList.remove('alive') }
arrival.call(first).then(() => { alive = true; document.body.classList.add('alive'); return arrival.call(rest) }).catch(console.warn).finally(arrival.reveal)
renderer.setAnimationLoop((now) => {
  const dt = (now - then) / 1000, waited = arrival.waited()
  then = now
  arrival.step()
  update(clamp(dt, 0, 0.05))
  // Where even the lightest picture stutters, the page does better without.
  late = alive && !waited && dt > 0.1 && !document.hidden ? late + 1 : 0
  if (late > 25) return still()
  const took = watch(draw)
  if (alive && !waited) govern(dt, took)
})
canvas.addEventListener('webglcontextlost', still)

if (import.meta.env.DEV) window.__descent = { renderer, shared, camera, scene, swim, sea, STOPS, lens, update, draw, pieces, canyon, octopus, jellies, schools, covers, resize, quality: () => quality, level: (next) => { quality = next; sea.tend(next); resize() } }
