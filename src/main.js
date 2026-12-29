import { Euler, Line3, MathUtils, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { angleDiff, createSwim, ease, heading, SPEED, stepSwim } from './swim.js'
import { createFish, KINDS } from './fish.js'
import { createReef } from './reef.js'
import { cullPlants, lighten } from './crowds.js'
import { tend } from './ground.js'
import { createRelief } from './bed.js'
import { createSea } from './sea.js'
import { createAnimals } from './animals.js'
import { createFauna } from './fauna.js'
import { lookAround, shared } from './gouache.js'
import { applyDaylight, callStorm, weather } from './daylight.js'
import { createWreck } from './wreck.js'
import { createSecrets } from './secrets.js'
import { createDeep } from './deep.js'
import { createEscape } from './escape.js'
import { createHunt } from './hunt.js'
import { createLures } from './lures.js'
import { createShows } from './shows.js'
import { roomy } from './passage.js'
import { createArrival } from './arrival.js'
import { loadSculpt } from './sculpt.js'
import { t } from './lang.js'
import { progress } from './loader.js'
import { createMap } from './map.js'
import { createSound } from './sound.js'
import { createPhoto } from './photo.js'
import { createBloom, createPassing, createShade, createVeil, createWeb, paintsFine } from './light.js'
import { createGovernor, createWatch, LEVELS } from './quality.js'
import { createTouch, touching } from './touch.js'
import { onPanel, openAbout, openAll, openContact, openEnd, openFind, openFishes, openLost, openMap, openProject, openSecret, openSkills, panelOpen, visit } from './panels.js'
import { caveDark, edge, indoors, START, SURFACE, world } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const calm = matchMedia('(prefers-reduced-motion: reduce)')

await progress(0.3)
const canvas = document.querySelector('#sea')
const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' })
// What is near is painted first, so what it hides costs nothing. A crowd is as near as its nearest one, see cullPlants.
const depth = ({ object, z }) => object.userData.near ?? z
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || depth(a) - depth(b) || a.id - b.id)
// Reading a shader's log makes the browser wait for its compiler.
renderer.debug.checkShaderErrors = import.meta.env.DEV
const scene = new Scene()
const camera = new PerspectiveCamera(55, 1, 0.1, 600)
const touch = matchMedia('(pointer: coarse)').matches, weak = touch || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4
// Asked for this early, the driver builds the shaders of the first screen while the processor below still shapes the reef.
const shade = createShade(renderer, scene, weak ? 1024 : 2048)
const bloom = createBloom(renderer, !weak)
const web = createWeb(renderer)
const veil = createVeil(renderer)
const relief = createRelief(renderer)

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
const sea = createSea(true), afloat = renderer.compileAsync(sea.group, camera, scene)
const speech = document.querySelector('.speech')
let hush = 0
await progress(0.4)
const quiet = () => speech.classList.remove('on')
const say = (text, stay) => {
  speech.textContent = text
  speech.classList.add('on')
  // Beside the card with the keys if that is open, and there it stays: nobody reads a line that moves.
  speech.classList.toggle('aside', !card.classList.contains('gone'))
  clearTimeout(hush)
  if (!stay) hush = setTimeout(quiet, 6500)
}
const animals = createAnimals(say)
await progress(0.5)
const wreck = createWreck()
const secrets = createSecrets()
const deep = createDeep()
const lures = createLures(sea)
await progress(0.6)
const reef = createReef()
await progress(0.75)
const fauna = createFauna(reef)
scene.add(reef, wreck.group, secrets.group, deep, lures.group, animals.group, fauna.group, sea.group, fish.mesh)
const landmarks = [wreck.group, secrets.group, deep, lures.group]
// What stands or swims by itself is drawn only as far, and as finely, as the water shows it.
const alone = [...landmarks, animals.group]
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
// Whether the reef can be drawn without a wait, whether at least the sand and the fish can, and for how many seconds a dive has been hanging
// over the water because of it.
let awake = false, firm = false, whole = false, held = 0, beat = 0
// The pointer stays in sight until the visitor is the fish.
function arrive() {
  stage = 'swimming'
  if (!panelOpen()) grabMouse()
}
function startDive() {
  if (stage !== 'above') return
  document.body.classList.add('under')
  canvas.focus()
  stage = calm.matches ? 'waiting' : 'diving'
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
// Keys and places already found wait for the next visit. A private window may refuse to keep them, and that is fine.
const SAVE = 'recife'
function keep() {
  try { localStorage.setItem(SAVE, JSON.stringify({ seen: [...seen], keys: wreck.keys.map((k) => k.found), fish: fish.kind, parted, hinted })) } catch {}
}
// Whether the farewell has been given, and the seconds into it, or null while there is none.
let parted = false, farewell = null
// Whether the visitor knows that there are great moments to be found, and for how many seconds nobody has said a thing.
let hinted = false, silent = 0
try {
  const old = JSON.parse(localStorage.getItem(SAVE))
  for (const { id } of wreck.places) if (old.seen.includes(id)) seen.add(id)
  wreck.keys.forEach((k, i) => { if (old.keys[i] === true) Object.assign(k, { found: true }).mesh.visible = false })
  if (Object.hasOwn(KINDS, old.fish)) become(old.fish)
  parted = old.parted === true
  hinted = old.hinted === true
} catch { /* The first visit, or nothing that can be read. */ }
countKeys()
let near = null
let singing = false
const waits = (place) => place?.kind === 'secret' && wreck.missing() > 0
// The lens turns to the place for a moment before its card opens. A second press skips it.
const framing = { place: null, time: 0, much: 0 }
const FRAMING = 0.6
function openNear() {
  if (!near || stage !== 'swimming' || panelOpen() || photo.on() || busy() || waits(near)) return
  if (near === BACK) return shows.call('ride')
  seen.add(near.id)
  keep()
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
  if (!parted && farewell === null && stage === 'swimming' && !unseen().length) {
    farewell = 0
    if (!calm.matches && !roomy(swim.pos)) say(t('Era o último lugar do mapa. Saia para o mar aberto: tem gente esperando você.', 'That was the last place on the map. Swim out to the open sea: someone is waiting for you.'))
  }
  offerShore()
})
// The graphics card may drop the scene, and often gives it back at once. If not, the visitor is told, but finishes reading first.
let adrift = false
const offerShore = () => { if (adrift && !panelOpen()) openLost() }
canvas.addEventListener('webglcontextlost', () => { adrift = true; setTimeout(offerShore, 1500) })
canvas.addEventListener('webglcontextrestored', () => {
  adrift = false
  stale = true
  // Pictures drawn once by the card itself are the only ones that do not come back alone.
  relief()
  web()
  arrival.reveal()
  wake()
  shade(casters)
  document.querySelector('dialog.lost')?.close()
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
  frame() { cullPlants(camera, quality.reach, alone); draw() },
  onLeave() { canvas.focus() },
})
const photoButton = document.querySelector('#photo')
const atEase = () => stage === 'swimming' && !framing.place && !panelOpen() && !photo.on() && !busy()
function takePhoto() {
  if (!atEase()) return
  keys.clear()
  stick.rest()
  document.exitPointerLock?.()
  unfold(false)
  visit('/foto')
  photo.enter(rig)
}
photoButton.addEventListener('click', takePhoto)
function become(kind) {
  const { name } = KINDS[kind]
  fish.wear(kind)
  canvas.ariaLabel = t(`Água aberta com o personagem que você controla: ${name}`, `Open water with the character you control: ${name}`)
}
function chooseFish() {
  if (!atEase()) return
  unfold(false)
  const portraits = fish.portraits(renderer, veil)
  // They were painted over the sea.
  stale = true
  openFishes(portraits.map(([kind, picture]) => [KINDS[kind].name, picture, kind === fish.kind, () => {
    become(kind)
    keep()
    if (hunting()) say(t('Que fome! Siga as bolhas até um cardume e encoste o focinho nos peixes.', 'So hungry! Follow the bubbles to a school and touch the fish with your snout.'))
    else if (kind === 'koi') say(t('Dizem que a carpa que vence as águas vira dragão. Nade rápido para cima e salte.', 'They say the koi that beats the water becomes a dragon. Swim up fast and leap.'))
  }]))
}
document.querySelector('#fish').addEventListener('click', chooseFish)
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || panelOpen() || photo.on()) return
  if (e.code === 'KeyF') takePhoto()
  if (e.code === 'KeyP') chooseFish()
  if (e.code === 'KeyE') openNear()
  if (e.code === 'KeyM') toggleSound()
  if (e.code === 'KeyV') openAll()
  if (e.code === 'KeyC') openChart()
})

const BACK = { kind: 'whale', label: t('Subir na baleia', 'Climb on the whale') }
function showNear() {
  near = stage === 'swimming' && !busy() ? wreck.near(swim.pos) ?? (!shows.now && animals.whale.beside(swim.pos) ? BACK : null) : null
  const left = wreck.missing()
  prompt.classList.toggle('on', !!near)
  if (!near) return
  const text = waits(near) ? t(`Baú trancado: ${left === 1 ? 'falta 1 chave' : `faltam ${left} chaves`}`, `Chest locked: ${left} ${left === 1 ? 'key' : 'keys'} missing`) : near.label
  if (promptText.textContent !== text) promptText.textContent = text
  promptKey.hidden = waits(near)
}
function foundKey(pos) {
  for (let i = 0; i < 5; i++) sea.bubble(pos)
  countKeys()
  keep()
}
function countKeys() {
  const left = wreck.missing()
  if (left < 3) keyCount.textContent = left ? t(`Chaves: ${3 - left} de 3`, `Keys: ${3 - left} of 3`) : t('As 3 chaves! Procure atrás do nome.', 'All 3 keys! Look behind the name.')
}

const spout = (i, p) => { sea.spout(i, p); sound.splash(0.7) }

const hunting = () => fish.kind === 'tubarao'
let fed = false // whether it has already filled its belly once
const hunt = createHunt(animals.schools, fish, {
  bite(mouth) { sea.bubble(mouth, 6); sound.bite() },
  ready: () => (rig.turn = beside()) || calm.matches,
  churn: sound.churn,
  breath: sea.blow,
  burp(mouth, long) {
    fed = true
    if (!long) sea.burst(mouth)
    sound.burp(long ?? 1)
    if (farewell === null) say(t('Buuuuurp! Todo mundo de volta para a água, são e salvo.', 'Buuuuurp! Everyone back into the water, safe and sound.'))
  },
})

function hint(dt) {
  hinted ||= !!shows.now
  if (hinted) return
  silent = speech.classList.contains('on') || !card.classList.contains('gone') ? 0 : silent + dt
  if (silent < 14) return
  hinted = true
  keep()
  say(t('Este mar guarda surpresas. A primeira fica atrás da entrada do recife: espie dentro do vulcão.', 'This sea keeps surprises. The first is behind the entrance of the reef: take a look inside the volcano.'))
}

const unseen = () => wreck.places.filter((p) => p.onMap && !seen.has(p.id))
// Once every place on the map has been read, the animals gather round the visitor and the whale comes by. Then a way to talk opens. Only once.
const FAREWELL = 12
function part(dt) {
  if (farewell === null) return
  const plain = calm.matches
  if (!farewell && !plain) {
    if (!roomy(swim.pos) || shows.empty) return
    say(t('Você viu o recife inteiro. Olhe em volta: todo mundo veio agradecer.', 'You have seen the whole reef. Look around: everyone came to thank you.'))
    animals.gather(swim, camera.position, look.yaw)
    fauna.dolphins.pass()
  }
  farewell += dt
  if (farewell < (plain ? 1 : FAREWELL)) return
  farewell = null
  parted = true
  keep()
  animals.gather()
  openEnd()
}

// Bubbles that run ahead, toward the turtle, or toward what is still unseen once its tour is over. The shark pup follows its hunger first.
const guide = { lost: 0, at: 0, step: new Vector3(), from: new Vector3() }
function leadOn(dt) {
  const { turtle, tourDone, schools } = animals
  const goals = hunting() && !fed ? schools.map((s) => s.center) : tourDone() ? unseen().map((p) => p.pos) : [turtle.position]
  if (!goals.length) return
  const to = goals.reduce((a, b) => (a.distanceTo(swim.pos) < b.distanceTo(swim.pos) ? a : b))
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

const SWIM_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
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
  const { clientWidth: w, clientHeight: h } = canvas
  if (!w || !h) return
  const dpr = bloom.resize(quality)
  camera.aspect = w / h
  // Upright phones need a taller view to keep some reef on both sides.
  baseFov = clamp(MathUtils.radToDeg(2 * Math.atan(0.42 / camera.aspect)), 55, 76)
  camera.fov = baseFov
  camera.updateProjectionMatrix()
  shared.uScale.value = (h * dpr * Math.tan(MathUtils.degToRad(27.5))) / Math.tan(MathUtils.degToRad(baseFov / 2))
  stale = true
}
relief()
web()
// The web of light comes last, for the next picture: see the shadows in light.js about a card that was at rest.
const passing = createPassing(renderer, () => [fish.mesh, ...[animals.group, fauna.group].flatMap((g) => (g.visible ? g.children : []))].filter((o) => o.name !== 'jellies'))
const draw = () => {
  lookAround()
  sea.look(camera.position.y > SURFACE)
  if (quality.rich) passing(camera)
  veil(camera, bloom.size.x, bloom.size.y)
  bloom.render(scene, camera)
  // Without sun nobody looks at it.
  if (shared.uSunny.value > 0) web()
}
let baseFov = 55
let stale = true
let quality, level
// ?qualidade=0 (richest) to 6 (lightest) holds one level.
const asked = LEVELS[query.get('qualidade')] && Number(query.get('qualidade'))
// Few cores say nothing about the graphics card, so a computer may still climb from there to the best picture. A phone keeps its battery.
const govern = createGovernor(asked ?? (weak ? 4 : 2), (next, n) => {
  quality = next
  level = n
  animals.crowd(next.fish)
  sea.tend(next)
  tend(next)
  resize()
}, touch ? 4 : paintsFine(renderer) ? 0 : 2, bloom.painted), watch = createWatch(renderer)
// Over the first screen each picture comes after one of the place where the visitor will come down, which nobody sees: by the time of the
// dive the governor knows what this computer can do. took: the ms of the last picture from under the water that the browser told of.
let scouting = false, took = null
addEventListener('resize', resize)
// On phones the sheet also changes size with no such event: just after turning, or while the address bar comes and goes.
new ResizeObserver(resize).observe(canvas)

// Camera rig
const rig = { yaw: look.yaw, pitch: look.pitch, distance: 5.4, focus: swim.pos.clone(), roll: 0, air: 0, room: 1, awe: 0, frame: 0, aside: 0, turn: 0 }
const escape = createEscape({
  swim, look, rig, sea, sound, dusk: document.querySelector('.dusk'), calm: () => calm.matches,
  hide: [sea.group, reef, wreck.group, secrets.group, deep, animals.group, fauna.group],
  wide: () => Math.tan(MathUtils.degToRad(baseFov / 2)) * camera.aspect,
})
scene.add(escape.group)
const shows = createShows({
  scene, camera, swim, look, rig, sea, sound, say, speaks: () => speech.classList.contains('on'), animals, lures, reef, fish, escape, dusk: document.querySelector('.dusk'),
  arrival: () => arrival, quality: () => quality, calm: () => calm.matches, hide: [reef, wreck.group, secrets.group, deep, animals.group, fauna.group], creatures: [animals.group, fauna.group],
})
// Whether somebody else moves the visitor right now.
const busy = () => escape.holds() || shows.holds()
const view = new Vector3()
const input = { dir: new Vector3(), speed: SPEED.cruise }
const away = new Vector3()
const forward = new Vector3()
// The lens on its way from a point over the fish (0) to its place (1), and whether the ground would hide the fish from there.
const lens = new Vector3()
const slide = (much) => lens.copy(rig.focus).setY(rig.focus.y + 3).lerp(camera.position, much)
function hidden(much) {
  slide(much)
  for (let u = 0.2; u < 1.1; u += 0.2) {
    away.lerpVectors(rig.focus, lens, u)
    if (world.floor(away.x, away.z) > away.y - 0.4) return true
  }
  return false
}
// While the pup burps the lens stands beside it, a little ahead, to see who comes out. This is the turn that takes it there, the shorter way
// round if nothing is between it and them, or 0 where the reef leaves no such place.
const sight = new Line3(), AHEAD = 1.2, aloof = () => (camera.aspect < 1 ? 6.4 : 4.3)
function beside() {
  if (calm.matches || caveDark(swim.pos) || indoors(swim.pos)) return 0
  heading(swim.yaw, 0, forward)
  const open = (turn) => {
    heading(rig.yaw + turn, 0, view)
    lens.copy(swim.pos).addScaledVector(swim.vel, 0.3).addScaledVector(forward, AHEAD)
    sight.start.copy(lens).addScaledVector(view, -aloof()).setY(lens.y + 0.4)
    return [-AHEAD, 3].every((on) => {
      sight.end.copy(lens).addScaledVector(forward, on)
      return world.colliders.every(({ c, r }) => sight.closestPointToPoint(c, true, away).distanceTo(c) > r + 0.5)
        && [0, 0.3, 0.6, 1].every((u) => world.floor(sight.at(u, away).x, away.z) < away.y - 0.6)
    })
  }
  for (const wide of [2.1, 1.8, 2.4, 1.5]) {
    const turn = [wide, -wide].map((turn) => angleDiff(swim.yaw + turn, rig.yaw)).sort((a, b) => Math.abs(a) - Math.abs(b)).find(open)
    if (turn) return turn
  }
  return 0
}

function update(dt) {
  dt *= shows.pace()
  shared.uTime.value += dt
  shared.uSway.value = calm.matches ? 0.35 : 1
  const below = stage === 'swimming'
  // A dragon carries the visitor, and still goes where they want.
  const flies = below && !panelOpen() && shows.flies(), free = below && !panelOpen() && !framing.place && !busy(), steers = (free || flies) && !hunt.burping()
  const ahead = steers ? keys.has('KeyW') - keys.has('KeyS') + stick.y : 0
  const strafe = steers ? keys.has('KeyD') - keys.has('KeyA') + stick.x : 0
  // The arrows turn the view, for whoever swims without a mouse.
  const turn = free || flies ? keys.has('ArrowLeft') - keys.has('ArrowRight') : 0, tilt = free || flies ? keys.has('ArrowUp') - keys.has('ArrowDown') : 0
  if (turn || tilt) {
    look.yaw += turn * 1.9 * dt
    look.pitch = clamp(look.pitch + tilt * 1.3 * dt, -1.2, 1.2)
    look.idle = 0
  }

  heading(look.yaw, look.pitch, view)
  input.dir.set(-Math.cos(look.yaw) * strafe, 0, Math.sin(look.yaw) * strafe).addScaledVector(view, ahead).normalize()
  input.speed = keys.has('Space') ? SPEED.fast
    : keys.has('ShiftLeft') || keys.has('ShiftRight') ? SPEED.slow : SPEED.cruise
  // Half a push on the stick is half the speed.
  if (stick.x || stick.y) input.speed *= Math.max(0.35, Math.hypot(stick.x, stick.y))
  input.twirl = !calm.matches
  const flew = swim.leap === 2
  escape.update(dt, free)
  if (below) shows.update(dt, free, { ahead, strafe, fast: keys.has('Space') })
  if (!busy()) stepSwim(swim, input, dt, world)
  if (flew !== (swim.leap === 2)) breach(swim.pos)
  greet(dt)
  // It keeps its mouth shut once the last place has been read, and lets everyone out for the farewell.
  hunt.update(dt, swim, hunting() && !farewell, free && farewell === null && !shows.empty)
  if (!shows.empty) {
    animals.update(below ? dt : 0, swim, camera.position)
    fauna.update(below ? dt : 0, swim, spout)
  }
  if (animals.whale.mesh.visible !== singing) { singing = !singing; if (singing) sound.song() }
  if (below && weather(dt, calm.matches)) sound.thunder()
  wreck.update(dt, swim, foundKey)
  secrets.update(dt, swim)
  lures.update(dt, shows.id, swim)
  if (free) { leadOn(dt); part(dt); hint(dt) }
  showNear()
  chart(swim, seen)
  sound.update(dt, swim.vel.length(), swim.pos.y)
  fish.update(hello.leap === 2 && under.y > SURFACE ? hello : swim)
  sea.update(dt, swim, heading(swim.yaw, swim.pitch, forward), camera.position, fish.stern)
  if (!calm.matches) fish.mesh.position.y += Math.sin(shared.uTime.value * 1.3) * 0.05

  // With the mouse at rest, the camera swings behind the turn, so A and D steer on their own.
  look.idle += dt
  if (strafe && !flies && look.idle > 0.5) look.yaw += clamp(angleDiff(swim.yaw, look.yaw), -1, 1) * 0.9 * Math.min(1, Math.abs(strafe)) * dt

  const v = swim.vel.length()
  const rush = clamp((v - SPEED.cruise) / (SPEED.fast - SPEED.cruise), 0, 1)
  const snug = Math.max(caveDark(swim.pos), indoors(swim.pos))
  rig.yaw += (look.yaw - rig.yaw) * ease(18, dt)
  rig.pitch += (look.pitch - rig.pitch) * ease(18, dt)
  rig.aside = clamp(rig.aside + (hunt.burping() && rig.turn ? dt : -dt) / 1.1, 0, 1)
  const round = smoothstep(rig.aside, 0, 1)
  // Before a great moment the visitor swims at the lower left of the picture, or at the right, and leaves the rest to what there is to see.
  rig.frame = lerp(rig.frame, calm.matches ? 0 : shows.frame(), ease(1.2, dt))
  const over = 2.2 * rig.frame * Math.min(1, camera.aspect / 1.7)
  away.copy(swim.pos).addScaledVector(forward, AHEAD * round)
  away.set(away.x - Math.cos(rig.yaw) * over, away.y + 0.5 * Math.abs(over), away.z + Math.sin(rig.yaw) * over)
  rig.focus.lerp(away, ease(8, dt))
  rig.distance = lerp(rig.distance, lerp(lerp(5.2 + Math.min(1, v / SPEED.cruise) * 0.8, 3.8, snug), aloof(), round), ease(2.5, dt))
  // For the farewell the lens draws back, to take everyone in.
  rig.awe = lerp(rig.awe, calm.matches ? 0 : farewell ? 1 : shows.grand(), ease(1, dt))
  rig.roll = lerp(rig.roll, calm.matches || swim.leap === 2 || busy() ? 0 : swim.roll * 0.12, ease(5, dt))

  heading(rig.yaw + round * rig.turn, rig.pitch * (1 - round), view)
  camera.position.copy(rig.focus).addScaledVector(view, -rig.distance - 4 * rig.awe)
  camera.position.y += lerp(lerp(1.5, 0.8, snug), 0.4, round)
  for (const { c, r } of solid) {
    away.copy(camera.position).sub(c)
    if (away.length() < r + 0.5) camera.position.copy(c).addScaledVector(away.normalize(), r + 0.5)
  }
  // Where the reef falls away, the wall may come between the lens and the fish: the lens slides toward a point over the fish.
  let room = 1
  if (Math.max(edge(swim.pos.x, swim.pos.z), edge(camera.position.x, camera.position.z)) > 1.05 && hidden(1)) {
    room = 0.02
    for (let step = 0.49; step > 0.02; step /= 2) if (!hidden(room + step)) room += step
  }
  rig.room = Math.min(room, lerp(rig.room, room, ease(3, dt)))
  camera.position.copy(slide(rig.room))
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
  shows.lens(camera, dt)
  const quake = shows.quake()
  if (quake > 0.01) {
    const t = shared.uTime.value
    camera.position.x += Math.sin(t * 47) * Math.sin(t * 13) * 0.16 * quake
    camera.position.y += Math.sin(t * 53 + 1) * Math.sin(t * 11) * 0.16 * quake
    camera.rotateZ(Math.sin(t * 41 + 2) * Math.sin(t * 9) * 0.014 * quake)
  }
  if (!below && !scouting) plunge(dt)
  const fov = calm.matches ? baseFov : baseFov + rush * 11
  if (Math.abs(fov - camera.fov) > 0.01) {
    camera.fov = lerp(camera.fov, fov, ease(3, dt))
    camera.updateProjectionMatrix()
  }

  cullPlants(camera, quality.reach, alone)

  if (ahead || strafe) swum += dt
  card.classList.toggle('gone', stage !== 'swimming' || swum > 4)
}

function breach(pos) {
  sea.splash(pos)
  sea.burst(away.copy(pos).setY(SURFACE - 1))
  sound.splash()
}
// Over the first screen the fish leaps now and then, to the right of the words, or in the middle where the screen is narrow. Once the lens
// goes under, it is where the visitor will find it.
const hello = createSwim(START), UP = 8.8, RISE = UP / 12 // how fast it leaves the water and, with the gravity of swim.js, the seconds to the top
let hop = 0.6
function greet(dt) {
  if (hello.leap === 2) {
    stepSwim(hello, input, dt, world)
    if (hello.leap !== 2) breach(hello.pos)
  } else if (stage === 'above' && firm && !calm.matches && !panelOpen() && (hop -= dt) < 0) {
    hop = 9
    const far = camera.aspect < 1 ? 12 : 9, wide = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect * far, half = Math.min(3.4, wide - 1.2)
    hello.pos.set(shore.x + half - Math.max(0, wide - half - 1) * 0.62, SURFACE, shore.z + far)
    hello.vel.set(-half / RISE, UP, 0)
    Object.assign(hello, { leap: 2, yaw: -Math.PI / 2, pitch: 1.1, roll: 0, twist: Math.PI / RISE })
    breach(hello.pos)
  }
}

// Overrides the camera until the dive ends, landing exactly on the swimming camera.
const PLUNGE = 3.4
// Until the reef is awake the lens hangs at the top of its hop, this far into the dive. After a while it goes down with whoever came.
const HANG = 0.225, BREATH = t('Respire fundo. O recife está acordando.', 'Take a deep breath. The reef is waking up.')
let pace = 1
const shore = new Vector3(0, SURFACE + 2.1, -17)
const horizon = new Quaternion().setFromEuler(new Euler(0.16, Math.PI, 0))
const under = new Vector3()
function plunge(dt) {
  if (stage !== 'above' && !awake) {
    // By the clock, not by the pictures: they may be few.
    if (held < 0.6 && held + beat >= 0.6) say(BREATH, true)
    if ((held += beat) > arrival.patience && firm) wake()
  }
  if (stage === 'waiting' && awake) {
    stage = 'sinking'
    foam.animate({ opacity: [0, 1, 1, 0] }, { duration: 1400, easing: 'ease-in-out' })
    setTimeout(arrive, 700)
  }
  if (stage === 'diving') {
    pace = awake ? lerp(pace, 1, ease(4, dt)) : Math.min(1, (HANG - dive) / 0.12)
    dive = Math.min(1, dive + (dt * pace) / PLUNGE)
  }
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
const casters = [reef, ...landmarks]
shade(casters)

// What is under the water joins once it is ready, see arrival.js: first what the visitor dives into, then what is far from there.
const remote = (o) => /^(cave|crystals|sunbeam|glass|lantern|tubes)/.test(o.name)
const entrance = [fish.mesh, reef.getObjectByName('turf'), ...reef.children.filter((o) => !remote(o)), animals.group, fauna.group], beyond = [...reef.children.filter(remote), ...landmarks]
// Where the picture stands still for each shader: none while Aka leaps or the lens goes down, half of the time until all that is near has
// come, and then one now and then.
const arrival = createArrival(renderer, scene, camera, () => {
  if (hello.leap === 2 || (stage === 'above' && firm && hop < 0.4) || (stage === 'diving' && awake)) return Infinity
  return stage !== 'swimming' ? 0 : whole ? 4 : 1
})
arrival.hide([...entrance, ...beyond])
function wake() {
  if (awake) return
  awake = true
  if (held > 0.6) quiet()
}
await afloat
update(0)
draw()
await progress(1)

// The sculptures weigh more than all the rest, so they come after the first screen: the animals, soon met, then the carvings and only
// then the big ones, which nobody sees in the first seconds.
const herd = Promise.all([loadSculpt('octopus'), loadSculpt('animals')]).then((made) => animals.arm(Object.assign(...made))).catch(console.warn)
// An empty mesh with its name waits for each carving.
const hung = []
const carved = herd.then(() => loadSculpt('carvings')).then((made) => scene.traverse((o) => { if (o.isMesh && made[o.name]) { o.geometry = made[o.name]; hung.push(o) } })).catch(console.warn)
const last = carved.then(async () => ({ ...await loadSculpt('sculpt'), ...await loadSculpt('angler') }))
arrival.call([fish.mesh, reef.getObjectByName('sand')]).then(() => { firm = true })
arrival.call(entrance, herd).then(() => { whole = true; wake() }).then(() => arrival.call(beyond, carved)).then(async () => {
  const sculpt = await last, face = secrets.arm(sculpt), late = [face, escape.group]
  escape.arm(sculpt)
  arrival.hide(late)
  await arrival.call(late)
  shade([face, ...hung])
  lighten([...alone, fauna.group]).catch(console.warn)
}).catch(console.warn).finally(arrival.reveal)

let then = performance.now()
renderer.setAnimationLoop((now) => {
  const dt = (now - then) / 1000, waited = arrival.waited()
  then = now
  beat = dt
  if (arrival.step()) stale = true
  // Nothing moves in photo mode, so it only draws when the lens does.
  if (photo.on()) {
    if (stale) { stale = false; photo.aim() }
    return
  }
  // Behind a panel the scene is a blur, so weaker devices hold the last picture and save battery.
  const still = panelOpen() && level > 2 && !document.querySelector('dialog.secret')
  if (still && !stale) return
  stale = false
  const early = stage === 'above', judge = asked === undefined && awake && !waited && !panelOpen() && (early ? !govern.sure() : stage === 'swimming')
  if (judge && early) {
    scouting = true
    update(0)
    took = watch(draw)
    scouting = false
  }
  update(clamp(dt, 0, 0.05))
  if (judge) govern(dt, took, early)
  if (early) draw()
  else took = watch(draw)
})

if (import.meta.env.DEV) window.__recife = { scene, fish, animals, fauna, wreck, secrets, seen, escape, shows, startDive, callStorm, shared, camera, stage: () => stage, swim, look, rig, keys, stick, renderer, level: () => level, update, render: draw }
