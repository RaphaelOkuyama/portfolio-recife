import { Euler, MathUtils, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { angleDiff, createSwim, heading, SPEED, stepSwim } from './swim.js'
import { createFish } from './fish.js'
import { createReef, cullPlants } from './reef.js'
import { createSea } from './sea.js'
import { createAnimals } from './animals.js'
import { createFauna } from './fauna.js'
import { shared } from './gouache.js'
import { applyDaylight, callStorm, weather } from './daylight.js'
import { createWreck } from './wreck.js'
import { createSecrets } from './secrets.js'
import { createDeep } from './deep.js'
import { createEscape } from './escape.js'
import { loadSculpt } from './sculpt.js'
import { t } from './lang.js'
import { progress } from './loader.js'
import { createMap } from './map.js'
import { createSound } from './sound.js'
import { createPhoto } from './photo.js'
import { createBloom, createShade, createWeb } from './light.js'
import { createGovernor, LEVELS } from './quality.js'
import { createTouch, touching } from './touch.js'
import { onPanel, openAbout, openAll, openContact, openFind, openMap, openProject, openSecret, openSkills, panelOpen, visit } from './panels.js'
import { caveDark, indoors, START, SURFACE, world } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)
const calm = matchMedia('(prefers-reduced-motion: reduce)')

await progress(0.3)
const canvas = document.querySelector('#sea')
const renderer = new WebGLRenderer({ canvas, antialias: true })
// Reading a shader's log makes the browser wait for its compiler.
renderer.debug.checkShaderErrors = import.meta.env.DEV
const scene = new Scene()
const camera = new PerspectiveCamera(55, 1, 0.1, 600)

// ?hora=21.5 previews another time of day.
const query = new URLSearchParams(location.search)
const forced = parseFloat(query.get('hora'))
let chosen = forced >= 0 && forced < 24 ? forced : null
const hourNow = () => chosen ?? new Date().getHours() + new Date().getMinutes() / 60
const readClock = () => applyDaylight(hourNow())
readClock()
setInterval(readClock, 60000)
// ?tempestade starts the rare storm right away.
if (query.has('tempestade')) callStorm()

const swim = createSwim(START)
const fish = createFish()
const sea = createSea()
const speech = document.querySelector('.speech')
let hush = 0
await progress(0.4)
const animals = createAnimals((text) => {
  speech.textContent = text
  speech.classList.add('on')
  clearTimeout(hush)
  hush = setTimeout(() => speech.classList.remove('on'), 6500)
})
await progress(0.5)
const wreck = createWreck()
const secrets = createSecrets()
const deep = createDeep()
await progress(0.6)
const reef = createReef()
await progress(0.75)
const fauna = createFauna(reef)
scene.add(reef, wreck.group, secrets.group, deep, animals.group, fauna.group, sea.group, fish.mesh)
const solid = world.colliders.filter((c) => !c.small)

// Controls
const keys = new Set()
const stick = createTouch(keys)
const look = { yaw: 0.35, pitch: -0.1, idle: 9 }
const card = document.querySelector('.card')
const foam = document.querySelector('.foam')
const lookHint = document.querySelector('#look')
let swum = 0
card.querySelector('.got-it').addEventListener('click', () => { swum = Infinity; canvas.focus() })

// 'above' the water, 'diving' through the surface, then 'swimming'.
let stage = 'above'
let dive = 0
// The pointer stays in sight until the visitor is the fish.
function arrive() {
  stage = 'swimming'
  if (!panelOpen()) grabMouse()
}
function startDive() {
  if (stage !== 'above') return
  document.body.classList.add('under')
  canvas.focus()
  if (calm.matches) {
    foam.animate({ opacity: [0, 1, 1, 0] }, { duration: 1400, easing: 'ease-in-out' })
    stage = 'waiting'
    setTimeout(arrive, 700)
  } else stage = 'diving'
}
document.querySelector('.intro button').addEventListener('click', () => {
  startDive()
})

// Places to open
const prompt = document.querySelector('.prompt')
const promptText = prompt.querySelector('span')
const promptKey = prompt.querySelector('kbd')
const keyCount = document.querySelector('#keys')
const chart = createMap(document.querySelector('#map'), wreck.places)
const sound = createSound()
const openChart = () => { if (stage === 'swimming') openMap(chart.whole(swim, seen)) }
document.querySelector('.map').addEventListener('click', openChart)
const seen = new Set()
let near = null
let singing = false
const waits = (place) => place?.kind === 'secret' && wreck.missing() > 0
// The lens turns to the place for a moment before its card opens. A second press skips it.
const framing = { place: null, time: 0, much: 0 }
const FRAMING = 0.6
function openNear() {
  if (!near || stage !== 'swimming' || panelOpen() || photo.on() || escape.holds() || waits(near)) return
  seen.add(near.id)
  if (near.kind === 'project') {
    if (framing.place || calm.matches) return showFramed(near.id)
    Object.assign(framing, { place: near, time: 0 })
  }
  else if (near.kind === 'about') openAbout(near.id)
  else if (near.kind === 'skills') openSkills()
  else if (near.kind === 'contact') openContact(near.id)
  else if (near.kind === 'find') openFind(near.id, seen)
  else {
    // Look up, so the water shows the hour changing.
    look.pitch = 0.3
    openSecret((hour) => { chosen = hour; readClock() }, Math.floor(hourNow() * 2) / 2)
  }
}
function showFramed(id) {
  framing.place = null
  openProject(id)
}
prompt.addEventListener('click', openNear)
let relock = false
onPanel(() => {
  keys.clear()
  stick.rest()
  relock = !!document.pointerLockElement
  document.exitPointerLock?.()
}, () => {
  if (relock) grabMouse()
  canvas.focus()
})
const soundButton = document.querySelector('#sound')
function toggleSound() {
  const on = sound.toggle()
  soundButton.textContent = on ? t('Som ligado', 'Sound on') : t('Som desligado', 'Sound off')
  soundButton.setAttribute('aria-pressed', on)
}
soundButton.addEventListener('click', toggleSound)
// On phones only the projects stay in sight; the rest folds away.
const tools = document.querySelector('.tools'), more = tools.querySelector('.more')
function unfold(open) {
  tools.classList.toggle('open', open)
  more.setAttribute('aria-expanded', open)
}
more.addEventListener('click', () => unfold(!tools.classList.contains('open')))
canvas.addEventListener('pointerdown', () => unfold(false))
const photo = createPhoto({
  canvas, camera, swim, world, solid,
  frame() { cullPlants(camera, quality.reach); draw() },
  onLeave() { canvas.focus() },
})
const photoButton = document.querySelector('#photo')
function takePhoto() {
  if (stage !== 'swimming' || framing.place || panelOpen() || photo.on() || escape.holds()) return
  keys.clear()
  stick.rest()
  document.exitPointerLock?.()
  unfold(false)
  visit('/foto')
  photo.enter(rig)
}
photoButton.addEventListener('click', takePhoto)
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || panelOpen() || photo.on()) return
  if (e.code === 'KeyF') takePhoto()
  if (e.code === 'KeyE') openNear()
  if (e.code === 'KeyM') toggleSound()
  if (e.code === 'KeyV') openAll()
  if (e.code === 'KeyC') openChart()
})

function showNear() {
  near = stage === 'swimming' && !escape.holds() ? wreck.near(swim.pos) : null
  const left = wreck.missing()
  prompt.classList.toggle('on', !!near)
  if (!near) return
  const text = waits(near) ? t(`Baú trancado: ${left === 1 ? 'falta 1 chave' : `faltam ${left} chaves`}`, `Chest locked: ${left} ${left === 1 ? 'key' : 'keys'} missing`) : near.label
  if (promptText.textContent !== text) promptText.textContent = text
  promptKey.hidden = waits(near)
}
function foundKey(pos) {
  for (let i = 0; i < 5; i++) sea.bubble(pos)
  const left = wreck.missing()
  keyCount.textContent = left ? t(`Chaves: ${3 - left} de 3`, `Keys: ${3 - left} of 3`) : t('As 3 chaves! Procure atrás do nome.', 'All 3 keys! Look behind the name.')
}

const spout = (i, p) => { sea.spout(i, p); sound.splash(0.7) }

// Bubbles that run ahead, toward the turtle, or toward what is still unseen once its tour is over.
const guide = { lost: 0, at: 0, step: new Vector3(), from: new Vector3() }
function leadOn(dt) {
  const { turtle, tourDone } = animals
  let to = turtle.position
  if (tourDone()) {
    const left = wreck.places.filter((p) => p.onMap && !seen.has(p.id))
    if (!left.length) return
    to = left.reduce((a, b) => (a.pos.distanceTo(swim.pos) < b.pos.distanceTo(swim.pos) ? a : b)).pos
  }
  const far = to.distanceTo(swim.pos)
  guide.lost = far > 19 ? guide.lost + dt : 0
  if (guide.lost < 2.5) return
  const before = guide.at
  guide.at += dt * 13
  if (before < 3) guide.from.copy(swim.pos)
  if (Math.floor(before / 1.1) !== Math.floor(guide.at / 1.1) && guide.at > 2.5) {
    guide.step.copy(to).sub(guide.from).setLength(guide.at).add(guide.from)
    guide.step.y = Math.max(guide.step.y, world.floor(guide.step.x, guide.step.z) + 1.2)
    sea.bubble(guide.step)
  }
  if (guide.at > Math.min(24, far)) guide.at = 0
}

const SWIM_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight']
addEventListener('keydown', (e) => {
  if (!SWIM_KEYS.includes(e.code) || panelOpen() || photo.on() || (e.code === 'Space' && e.target.matches('button')) || e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
document.addEventListener('visibilitychange', () => sound.hush(document.hidden))

function grabMouse() {
  // Browsers refuse the lock for a moment after Esc; dragging still works then.
  if (!document.pointerLockElement && !touching()) canvas.requestPointerLock()?.catch?.(() => { lookHint.textContent = t('arraste para olhar', 'drag to look') })
}
canvas.addEventListener('click', () => {
  if (photo.on()) return
  if (document.pointerLockElement && near) return openNear()
  if (stage === 'swimming') grabMouse()
  else startDive()
})
let drag = null
canvas.addEventListener('pointerdown', (e) => {
  if (document.pointerLockElement || drag || photo.on()) return
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
canvas.addEventListener('lostpointercapture', (e) => { if (drag?.id === e.pointerId) drag = null })
canvas.addEventListener('pointermove', (e) => {
  const locked = !!document.pointerLockElement
  if (!locked && drag?.id !== e.pointerId) return
  // Safari reports no movement for fingers, so drags measure their own.
  const dx = locked ? e.movementX : e.clientX - drag.x, dy = locked ? e.movementY : e.clientY - drag.y
  if (!locked) { drag.x = e.clientX; drag.y = e.clientY }
  if (stage !== 'swimming') return
  const swipe = e.pointerType === 'touch' ? 2.2 : 1
  look.yaw -= dx * 0.0026 * swipe
  look.pitch = clamp(look.pitch - dy * 0.0022 * swipe, -1.2, 1.2)
  look.idle = 0
})
document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('locked', !!document.pointerLockElement)
})

function resize() {
  const dpr = Math.min(devicePixelRatio, quality.dpr), { clientWidth: w, clientHeight: h } = canvas
  if (!w || !h) return
  renderer.setPixelRatio(dpr)
  renderer.setSize(w, h, false)
  if (quality.halo) bloom.resize()
  camera.aspect = w / h
  // Upright phones need a taller view to keep some reef on both sides.
  baseFov = clamp(MathUtils.radToDeg(2 * Math.atan(0.42 / camera.aspect)), 55, 76)
  camera.fov = baseFov
  camera.updateProjectionMatrix()
  shared.uScale.value = (h * dpr * Math.tan(MathUtils.degToRad(27.5))) / Math.tan(MathUtils.degToRad(baseFov / 2))
  stale = true
}
const bloom = createBloom(renderer)
const web = createWeb(renderer)
const draw = () => { web(); quality.halo ? bloom.render(scene, camera) : renderer.render(scene, camera) }
let baseFov = 55
let stale = true
let quality, level
// ?qualidade=0 (best) to 3 (lightest) holds one level.
const asked = LEVELS[query.get('qualidade')] && Number(query.get('qualidade'))
const weak = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4
const govern = createGovernor(asked ?? (weak ? 1 : 0), (next, n) => {
  quality = next
  level = n
  animals.crowd(next.fish)
  sea.crowd(next.specks)
  resize()
})
addEventListener('resize', resize)

// Camera rig
const rig = { yaw: look.yaw, pitch: look.pitch, distance: 5.4, focus: swim.pos.clone(), roll: 0, air: 0 }
const escape = createEscape({
  swim, look, rig, sea, sound, dusk: document.querySelector('.dusk'), calm: () => calm.matches,
  hide: [sea.group, reef, wreck.group, secrets.group, deep, animals.group, fauna.group],
})
scene.add(escape.group)
const view = new Vector3()
const input = { dir: new Vector3(), speed: SPEED.cruise }
const away = new Vector3()
const forward = new Vector3()

function update(dt) {
  shared.uTime.value += dt
  shared.uSway.value = calm.matches ? 0.35 : 1
  const below = stage === 'swimming'
  const free = below && !panelOpen() && !framing.place && !escape.holds()
  const ahead = free ? keys.has('KeyW') - keys.has('KeyS') + stick.y : 0
  const strafe = free ? keys.has('KeyD') - keys.has('KeyA') + stick.x : 0

  heading(look.yaw, look.pitch, view)
  input.dir.set(-Math.cos(look.yaw) * strafe, 0, Math.sin(look.yaw) * strafe).addScaledVector(view, ahead).normalize()
  input.speed = keys.has('Space') ? SPEED.fast
    : keys.has('ShiftLeft') || keys.has('ShiftRight') ? SPEED.slow : SPEED.cruise
  // Half a push on the stick is half the speed.
  if (stick.x || stick.y) input.speed *= Math.max(0.35, Math.hypot(stick.x, stick.y))
  input.twirl = !calm.matches
  const flew = swim.leap === 2
  escape.update(dt, free)
  if (!escape.holds()) stepSwim(swim, input, dt, world)
  if (flew !== (swim.leap === 2)) {
    sea.splash(swim.pos)
    sea.burst(away.copy(swim.pos).setY(SURFACE - 1))
    sound.splash()
  }
  animals.update(below ? dt : 0, swim, camera.position)
  fauna.update(below ? dt : 0, swim, spout)
  if (animals.whale.mesh.visible !== singing) { singing = !singing; if (singing) sound.song() }
  if (below && weather(dt, calm.matches)) sound.thunder()
  wreck.update(dt, swim, foundKey)
  secrets.update(dt, swim)
  if (free) leadOn(dt)
  showNear()
  chart(swim, seen)
  sound.update(dt, swim.vel.length(), swim.pos.y)
  fish.update(swim)
  sea.update(dt, swim, heading(swim.yaw, swim.pitch, forward), camera.position)
  if (!calm.matches) fish.mesh.position.y += Math.sin(shared.uTime.value * 1.3) * 0.05

  // With the mouse at rest, the camera swings behind the turn, so A and D steer on their own.
  look.idle += dt
  if (strafe && look.idle > 0.5) look.yaw += clamp(angleDiff(swim.yaw, look.yaw), -1, 1) * 0.9 * Math.min(1, Math.abs(strafe)) * dt

  const v = swim.vel.length()
  const rush = clamp((v - SPEED.cruise) / (SPEED.fast - SPEED.cruise), 0, 1)
  const snug = Math.max(caveDark(swim.pos), indoors(swim.pos))
  rig.yaw += (look.yaw - rig.yaw) * ease(18, dt)
  rig.pitch += (look.pitch - rig.pitch) * ease(18, dt)
  rig.focus.lerp(swim.pos, ease(8, dt))
  rig.distance = lerp(rig.distance, lerp(5.2 + Math.min(1, v / SPEED.cruise) * 0.8, 3.8, snug), ease(2.5, dt))
  rig.roll = lerp(rig.roll, calm.matches || swim.leap === 2 || escape.holds() ? 0 : swim.roll * 0.12, ease(5, dt))

  heading(rig.yaw, rig.pitch, view)
  camera.position.copy(rig.focus).addScaledVector(view, -rig.distance)
  camera.position.y += lerp(1.5, 0.8, snug)
  for (const { c, r } of solid) {
    away.copy(camera.position).sub(c)
    if (away.length() < r + 0.5) camera.position.copy(c).addScaledVector(away.normalize(), r + 0.5)
  }
  camera.position.y = clamp(camera.position.y, world.floor(camera.position.x, camera.position.z) + 0.6, SURFACE - 0.4)
  view.copy(rig.focus)
  view.y += 0.45
  // During a leap the camera comes up too, low over the water, and sees the whole arc.
  rig.air = lerp(rig.air, swim.leap === 2 ? 1 : 0, ease(swim.leap === 2 ? 9 : 6, dt))
  if (rig.air > 0.02) {
    away.set(rig.focus.x - Math.sin(rig.yaw) * 8.5, SURFACE + 1.5, rig.focus.z - Math.cos(rig.yaw) * 8.5)
    camera.position.lerp(away, rig.air)
    // Never half in, half out: the lens would cut the surface open.
    if (Math.abs(camera.position.y - SURFACE) < 0.35) camera.position.y = SURFACE + (camera.position.y > SURFACE ? 0.35 : -0.35)
  }
  camera.lookAt(view)
  camera.rotateZ(rig.roll)
  if (framing.place && (framing.time += dt) > FRAMING) showFramed(framing.place.id)
  if (framing.place) framing.pos = framing.place.pos
  framing.much = clamp(framing.much + (framing.place || (framing.much > 0.99 && panelOpen()) ? dt : -dt) / (FRAMING * 0.8), 0, 1)
  if (framing.much > 0) {
    // Closer along the line of sight, so no wall comes between the lens and the place.
    const k = smoothstep(framing.much, 0, 1), d = camera.position.distanceTo(framing.pos)
    camera.position.lerp(framing.pos, k * Math.max(0, 1 - 5.5 / d))
    camera.lookAt(view.lerp(framing.pos, k))
  }
  if (!below) plunge(dt)
  const fov = calm.matches ? baseFov : baseFov + rush * 11
  if (Math.abs(fov - camera.fov) > 0.01) {
    camera.fov = lerp(camera.fov, fov, ease(3, dt))
    camera.updateProjectionMatrix()
  }

  cullPlants(camera, quality.reach)

  if (ahead || strafe) swum += dt
  card.classList.toggle('gone', stage !== 'swimming' || swum > 4)
}

// Overrides the camera until the dive ends, landing exactly on the swimming camera.
const PLUNGE = 3.4
const shore = new Vector3(0, SURFACE + 2.1, -17)
const horizon = new Quaternion().setFromEuler(new Euler(0.16, Math.PI, 0))
const under = new Vector3()
function plunge(dt) {
  if (stage === 'diving') dive = Math.min(1, dive + dt / PLUNGE)
  const t = dive * dive * (3 - 2 * dive)
  const wasAbove = under.y > SURFACE
  under.copy(shore)
  if (!calm.matches) under.y += Math.sin(shared.uTime.value * 0.9) * 0.18 * (1 - t)
  under.lerp(camera.position, t)
  // A small hop before going down, as divers do.
  under.y += Math.sin(Math.min(1, dive / 0.45) * Math.PI) * 1.4
  if (wasAbove && under.y <= SURFACE && dive > 0) {
    sea.burst(away.copy(under).addScaledVector(view.copy(swim.pos).sub(under).normalize(), 4))
    foam.animate({ opacity: [0, 0.95, 0] }, { duration: 700, easing: 'ease-out' })
  }
  camera.position.copy(under)
  camera.quaternion.slerp(horizon, 1 - smoothstep(dive, 0.12, 0.8))
  if (dive === 1) arrive()
}

await progress(0.85)
const shade = createShade(renderer, scene, weak ? 1024 : 2048)
shade([reef, wreck.group, secrets.group, deep])

// Includes the ray and the whale, still hidden, so their first visit does not stutter.
await renderer.compileAsync(scene, camera)
update(0)
draw()
await progress(1)

// The big sculptures weigh more than all the rest and nobody meets them in the first seconds, so they come after the reef is up.
loadSculpt().then(async (sculpt) => {
  const face = secrets.arm(sculpt)
  // Drawn before its shader is ready, it would hold the frame.
  face.visible = false
  escape.arm(sculpt)
  await renderer.compileAsync(scene, camera)
  face.visible = true
  shade([face])
}).catch(console.warn)

let last = performance.now()
renderer.setAnimationLoop((now) => {
  const dt = (now - last) / 1000
  last = now
  // Nothing moves in photo mode, so it only draws when the lens does.
  if (photo.on()) {
    if (stale) { stale = false; photo.aim() }
    return
  }
  // Behind a panel the scene is a blur, so weaker devices hold the last picture and save battery.
  const still = panelOpen() && level > 0 && !document.querySelector('dialog.secret')
  if (still && !stale) return
  stale = false
  update(clamp(dt, 0, 0.05))
  if (!panelOpen() && asked === undefined) govern(dt)
  draw()
})

if (import.meta.env.DEV) window.__recife = { scene, animals, fauna, wreck, secrets, seen, escape, startDive, callStorm, shared, camera, stage: () => stage, swim, look, rig, keys, stick, renderer, level: () => level, update, render: draw }
