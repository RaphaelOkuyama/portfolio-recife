// The great moments of the reef. Each has a module of its own that nobody waits for: it is fetched when the visitor comes near what wakes it,
// and joins once its shaders are built, see arrival.js. Until then, and once it is over, it costs nothing: no shape in the scene, no work in
// the pictures.
import { MathUtils } from 'three'
import { veilSun } from './daylight.js'
import { shared } from './gouache.js'
import { t } from './lang.js'
import { angleDiff } from './swim.js'
import { floor, VOLCANO } from './world.js'

const { clamp } = MathUtils
const from = (p, x, y, z) => Math.hypot(p.x - x, p.y - y, p.z - z)
const toCrater = ({ swim }) => from(swim.pos, VOLCANO.x, VOLCANO.foot + VOLCANO.high, VOLCANO.z), toFan = ({ swim }) => from(swim.pos, 21.5, floor(21.5, 28.1) + 2, 28.1)
// Each begins in a way of its own, at any hour and as often as one likes. near: where it is fetched, and where the visitor hears what to do
// (tells), once in a visit. woken: what begins it, still being the seconds the visitor has kept still. The ride waits for the key instead,
// see openNear in main.js. away: it begins somewhere else, so the water goes dark before it.
export const SHOWS = [
  { id: 'dragon', near: ({ fish }) => fish.kind === 'koi', woken: ({ swim }) => swim.leap === 2, load: () => import('./dragon.js') },
  { id: 'volcano', near: (bay) => toCrater(bay) < 18, woken: (bay) => toCrater(bay) < 6, tells: t('Este vulcão está dormindo. Espie dentro da cratera.', 'This volcano is asleep. Take a look inside the crater.'), load: () => import('./volcano.js') },
  { id: 'duel', near: ({ swim, lures }) => lures.PIT.distanceTo(swim.pos) < 24, woken: ({ swim, lures }) => lures.armed(swim.pos), away: true, tells: t('Tem tentáculos saindo da areia. Encoste neles, se tiver coragem.', 'Tentacles are sticking out of the sand. Touch them, if you dare.'), load: () => import('./duel.js') },
  { id: 'ride', near: ({ swim, animals: { whale: { mesh } } }) => mesh.visible && mesh.position.distanceTo(swim.pos) < 45, tells: t('A baleia está passando. Chegue perto dela para subir.', 'The whale is passing by. Come close to climb on.'), load: () => import('./ride.js') },
  { id: 'birth', near: (bay) => toFan(bay) < 15, woken: (bay, still) => toFan(bay) < 8.5 && still > 1.2, tells: t('Alguém se esconde atrás do leque vermelho. Chegue perto e fique parado.', 'Someone is hiding behind the red sea fan. Come close and hold still.'), load: () => import('./birth.js') },
  { id: 'spawning', near: ({ swim, lures }) => lures.home.distanceTo(swim.pos) < 16, woken: ({ swim, lures }) => lures.pearled(swim.pos), tells: t('Este coral segura uma pérola enorme. Encoste nela.', 'This coral is holding a huge pearl. Touch it.'), load: () => import('./spawning.js') },
]

// bay: what of the reef they need, see main.js.
export function createShows(bay) {
  const { scene, camera, swim, look, rig, say, speaks, arrival, dusk, escape, calm, animals, creatures } = bay
  // asked: those that are on their way. ready: those that are here.
  const asked = new Map(), ready = new Map(), told = new Set()
  // now: the one that runs, and id its name. called: the one that waits for the water to go dark. rest: seconds until another may begin.
  let now = null, id = null, called = null, dark = 0, shown = 0, rest = 0, still = 0
  function prepare({ id, load }) {
    if (!asked.has(id)) {
      const show = load().then(async ({ default: create }) => {
        const made = await create({ ...bay, clear })
        made.group.visible = false
        scene.add(made.group)
        arrival().hide([made.group])
        await arrival().call([made.group])
        ready.set(id, made)
        return made
      })
      // Without a connection it can be asked for again.
      show.catch((e) => { console.warn(e); asked.delete(id) })
      asked.set(id, show)
    }
    return asked.get(id)
  }
  // A show may want the sea for itself (alone). empty: whether everybody else has left it.
  let empty = false
  function vacate() {
    empty = !empty
    for (const group of creatures) group.visible = !empty
  }
  function begin(show, name) {
    if (now) stop()
    now = show
    id = name
    show.group.visible = true
    show.begin()
  }
  function call(id) {
    if (called) return
    const mine = called = { id, show: null }
    prepare(SHOWS.find((s) => s.id === id)).then((show) => { mine.show = show }, () => {
      called = null
      say(t('O mar não respondeu. Tente de novo.', 'The sea did not answer. Try again.'))
    })
  }
  function stop() {
    now.end()
    now.group.visible = false
    now = id = null
    shared.uBlaze.value.w = shared.uLure.value.w = 0
    veilSun(1)
    rest = 15
  }
  // The water drives the jellyfish aside: nobody hangs between the visitor and what there is to see.
  function clear(at, dt) {
    const x = at.x - swim.pos.x, z = at.z - swim.pos.z, far = Math.hypot(x, z) || 1
    for (const j of animals.jellies) {
      const a = j.home.x - swim.pos.x, b = j.home.z - swim.pos.z, along = (a * x + b * z) / far, off = (a * z - b * x) / far
      if (along < -8 || along > far + 16 || Math.abs(off) > 15) continue
      const way = (off < 0 ? -1 : 1) * (17 - Math.abs(off)) * 0.9 * dt / far
      j.shove.x += z * way
      j.shove.z -= x * way
    }
  }
  // Somewhere else at once, looking at it.
  function take({ at, yaw, pitch = 0 }) {
    swim.pos.copy(at)
    swim.vel.setScalar(0)
    Object.assign(swim, { yaw, pitch: 0, roll: 0, yawVel: 0, pitchVel: 0, rollVel: 0, leap: 0 })
    look.yaw = rig.yaw = yaw
    look.pitch = rig.pitch = pitch
    look.idle = rig.roll = rig.air = 0
    rig.focus.copy(at)
  }
  return {
    get now() { return now },
    // The name of the one that runs, or is about to.
    get id() { return called?.id ?? id },
    get empty() { return empty },
    // Whether the visitor is not the one who swims.
    holds: () => !!called || !!now?.holds?.(),
    // Whether the visitor steers even so.
    flies: () => !called && !!now?.flies?.(),
    // How much farther away the lens should stand, and how far to the edge of the picture the visitor.
    grand: () => now?.grand ?? 0,
    frame: () => now?.frame ?? 0,
    // How fast time runs.
    pace: () => now?.pace ?? 1,
    // How hard the ground shakes under the lens.
    quake: () => (calm() ? 0 : now?.quake ?? 0),
    call,
    // Call it after escape.update, which has the last word about the light. hand: where the visitor pushes, see main.js.
    update(dt, free, hand) {
      if (called) swim.vel.multiplyScalar(Math.exp(-3 * dt))
      // Whoever leaves the sea or comes back does so in the dark too, and nobody sees it.
      if (called || !!now?.alone !== empty) {
        dark = Math.min(1, dark + dt / 0.5)
        if (dark === 1) {
          if (called?.show) {
            take(called.show.spot())
            begin(called.show, called.id)
            called = null
          }
          if (!!now?.alone !== empty) vacate()
        }
      } else dark = Math.max(0, dark - dt / 1.1)
      if (dark !== shown) dusk.style.opacity = shown = dark
      if (now && !now.update(dt, free, hand)) stop()
      // The night a show brings has no sun in it.
      if (now) veilSun(1 - Math.min(1, shared.uMurk.value / 0.8))
      // The lens turns toward what happens, unless the visitor looks elsewhere.
      const gaze = now?.gaze
      if (gaze && free && look.idle > 0.8) {
        const x = gaze.x - camera.position.x, y = gaze.y - camera.position.y, z = gaze.z - camera.position.z, soft = 1 - Math.exp(-2.4 * dt)
        look.yaw += angleDiff(Math.atan2(x, z), look.yaw) * soft
        look.pitch += (clamp(Math.atan2(y, Math.hypot(x, z)), -0.9, 0.9) - look.pitch) * soft
      }
      // Whatever swallows the visitor brings a night of its own, and the others are back.
      if (escape.holds()) {
        shared.uBlaze.value.w = 0
        if (empty) vacate()
      }
      rest -= dt
      still = swim.vel.length() < 1.2 ? still + dt : 0
      if (now || called || !free || rest > 0) return
      for (const s of SHOWS) {
        if (!s.near(bay)) continue
        // Without a connection it is asked for again a little later.
        if (!asked.has(s.id)) prepare(s).catch(() => { rest = 60 })
        if (s.tells && !told.has(s.id) && !speaks()) { told.add(s.id); say(s.tells) }
        // Whoever asks for less motion is not thrown about either: for them, all of it begins after the dark.
        if (ready.has(s.id) && s.woken?.(bay, still)) return calm() || s.away ? call(s.id) : begin(ready.get(s.id), s.id)
      }
    },
    // After the lens is in its place: a show that has its own puts it there.
    lens(camera, dt) { now?.lens?.(camera, dt) },
  }
}
