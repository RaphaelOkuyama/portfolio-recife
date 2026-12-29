import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BoxGeometry, FrontSide, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { createSwim, stepSwim, SPEED } from './swim.js'
import { createFish, KINDS } from './fish.js'
import { createHunt } from './hunt.js'
import { BONES, bottom, BURROWS, cave, caveDark, caveRing, current, edge, EDGE, floor, mounds, NAME_Z, outer, pathX, inShip, random, rockiness, SECRETS, SHIP, SURFACE, tour, VOLCANO, world } from './world.js'
import { applyDaylight, callStorm, skyAt, weather } from './daylight.js'
import { gouache, shapeFirst, shared } from './gouache.js'
import { CORALS } from './corals.js'
import { createReef } from './reef.js'
import { coarse, cullPlants, known, view } from './crowds.js'
import { fold } from './fold.js'
import { cover, drawn, FOOT, SAND } from './bed.js'
import { createGovernor, LEVELS } from './quality.js'
import { createAnimals } from './animals.js'
import { createFauna } from './fauna.js'
import { createWreck } from './wreck.js'
import { about, contacts, finds, projects } from './content.js'
import { createSecrets, writing } from './secrets.js'
import { createDeep } from './deep.js'
import { createLures } from './lures.js'
import { SHOWS } from './shows.js'
import { ASIDE, createCanyon, HERE, STOPS } from './canyon.js'
import { createEscape, refuge } from './escape.js'
import { roomy } from './passage.js'
import { pieces } from './sculpt.js'
import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const sculpt = Object.fromEntries(['sculpt', 'angler'].flatMap((name) => [...pieces(new Uint8Array(gunzipSync(readFileSync(`src/${name}.bin`))))]))
import { muffle } from './sound.js'

const open = { floor: () => -1000, ceiling: 1000, boundary: () => 0, flow: () => 0, colliders: [] }
const still = { dir: new Vector3(), speed: SPEED.cruise }
const ahead = (speed) => ({ dir: new Vector3(0, 0, 1), speed })
const run = (s, input, seconds, world = open, fps = 60) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) stepSwim(s, input, 1 / fps, world)
  return s
}
const fish = () => createSwim(new Vector3())
const lens = (s) => new Vector3(s.pos.x - Math.sin(s.yaw) * 6, s.pos.y + 1.5, s.pos.z - Math.cos(s.yaw) * 6)

test('slow, cruise and fast reach their speeds', () => {
  for (const v of Object.values(SPEED)) {
    assert.ok(Math.abs(run(fish(), ahead(v), 6).vel.length() - v) < 0.05)
  }
})

test('releasing the keys glides, then stops', () => {
  const s = run(fish(), ahead(SPEED.cruise), 4)
  const z = s.pos.z
  run(s, still, 1)
  assert.ok(s.vel.length() > 2.5 && s.vel.length() < 4.5)
  run(s, still, 9)
  assert.ok(s.vel.length() < 0.05)
  assert.ok(s.pos.z - z > 6)
})

test('turning left leans left, then levels out', () => {
  const s = run(fish(), ahead(SPEED.cruise), 3)
  const left = { dir: new Vector3(1, 0, 0), speed: SPEED.cruise }
  run(s, left, 0.3)
  assert.ok(s.roll < -0.2)
  run(s, left, 3)
  assert.ok(Math.abs(s.roll) < 0.02 && s.vel.x > 6)
})

test('feels the same at 30 and 144 fps', () => {
  const a = run(fish(), ahead(SPEED.fast), 3, open, 30)
  const b = run(fish(), ahead(SPEED.fast), 3, open, 144)
  assert.ok(a.pos.distanceTo(b.pos) < 0.3)
})

test('never passes through floor, ceiling or rocks', () => {
  const rock = { c: new Vector3(0, 0, 10), r: 3 }
  const world = { ...open, floor: () => -5, ceiling: 5, colliders: [rock] }
  for (const y of [-1, 0, 1]) {
    const s = fish()
    const input = { dir: new Vector3(0, y, y ? 0 : 1), speed: SPEED.fast }
    for (let i = 0; i < 600; i++) {
      stepSwim(s, input, 1 / 60, world)
      assert.ok(s.pos.y > -5 && s.pos.y < 5.3)
      assert.ok(s.pos.distanceTo(rock.c) > 3.2)
    }
  }
})

test('the current carries a resting fish to the ship', () => {
  const s = createSwim(current.getPointAt(0.05))
  run(s, still, 25, world)
  assert.ok(Math.hypot(s.pos.x - SHIP.x, s.pos.z - SHIP.z) < 20)
})

test('the current can be escaped sideways', () => {
  const s = createSwim(current.getPointAt(0.4))
  run(s, { dir: new Vector3(-1, 0, 0), speed: SPEED.cruise }, 2.5, world)
  assert.equal(world.flow(s.pos, new Vector3()), 0)
})

test('the fish can swim into the cave and is stopped at its end', () => {
  const dir = cave.end.clone().sub(cave.mouth).normalize()
  const s = createSwim(cave.mouth.clone().addScaledVector(dir, -8))
  run(s, { dir, speed: SPEED.fast }, 10, world)
  assert.ok(caveDark(s.pos) > 0.9)
  assert.ok(s.pos.distanceTo(cave.mouth) < cave.length + 1)
})

test('the path stays open from the start to the ship, inside the bounds', () => {
  for (let z = 0; z < SHIP.z; z += 2) {
    assert.ok(floor(pathX(z), z) < SURFACE - 12)
    assert.equal(world.boundary(new Vector3(pathX(z), 0, z), new Vector3()), 0)
  }
})

test('the floor counts every rock that reaches a point', () => {
  for (const m of [...mounds, ...outer]) for (let a = 0; a < 6.28; a += 0.5) for (const k of [0, 0.7, 1.5]) {
    const x = m.x + Math.cos(a) * m.r * k, z = m.z + Math.sin(a) * m.r * k
    const all = Math.max(...[...mounds, ...outer].map((o) => { const d = ((x - o.x) ** 2 + (z - o.z) ** 2) / o.r ** 2; return d < 2.56 ? Math.exp(-d * d) : 0 }))
    assert.ok(rockiness(x, z) >= all - 1e-9, `${x} ${z}`)
  }
})

test('daylight blends without jumps, midnight included', () => {
  for (let h = 0; h < 24; h += 0.1) {
    const a = skyAt(h), b = skyAt((h + 0.1) % 24)
    assert.ok(Math.abs(a.sun - b.sun) < 0.15)
    a.water.forEach((c, i) => assert.ok(Math.abs(c.g - b.water[i].g) < 0.1))
  }
  assert.ok(skyAt(12).sun > skyAt(23).sun)
})

// The reef of the visitor: made once, in the order of main.js. A second one would throw other dice and stand among the corals of the first.
const wreck = createWreck(), secrets = createSecrets(), deep = createDeep(), lures = createLures({ bubble() {} }), reef = createReef()
const follow = (s, points, seconds = 20) => {
  for (const p of points) {
    const input = { dir: new Vector3(), speed: SPEED.slow }
    let t = 0
    for (; t < seconds * 60 && s.pos.distanceTo(p) > 1.2; t++) {
      input.dir.copy(p).sub(s.pos).normalize()
      stepSwim(s, input, 1 / 60, world)
    }
    assert.ok(s.pos.distanceTo(p) <= 1.2, `stuck at ${s.pos.toArray()} going to ${p.toArray()}`)
  }
}

test('the ship can be crossed from the mouth, cabin by cabin, and left by the stern or a hatch', () => {
  const s = createSwim(inShip(0, 3, -13))
  const reach = (id) => assert.equal(wreck.near(s.pos)?.id, id)
  follow(s, [inShip(0, 2.8, -6)])
  reach('imacardios')
  follow(s, [inShip(1.2, 2.7, -2.4), inShip(1.2, 2.7, 1.5)])
  reach('aether')
  follow(s, [inShip(-1.2, 2.7, 5.6), inShip(-1.2, 2.7, 9)])
  reach('apartamento')
  follow(s, [inShip(0, 5.4, 12.8), inShip(0, 5.4, 18)])
  const up = createSwim(inShip(-2, 3, -5))
  follow(up, [inShip(-2, 9, -5)])
  const wall = createSwim(inShip(0, 3, -4))
  run(wall, { dir: new Vector3(1, 0, 0), speed: SPEED.fast }, 4, world)
  assert.ok(wall.pos.distanceTo(inShip(0, 3, -4)) < 8, 'the hull must hold')
})

test('what hangs and stands in the cave leaves the way open to its machine', () => {
  follow(createSwim(caveRing(-6, 0, 0)), [caveRing(6, 0, 0), caveRing(12, 0, 0), caveRing(17.5, 1, 0)])
})

test('every place has its text, is within reach, and the three keys can be taken', () => {
  const texts = new Set([...projects, ...about, ...contacts, ...finds].map((c) => c.id).concat('secret', 'habilidades'))
  assert.deepEqual(new Set(wreck.places.map((p) => p.id)), texts)
  for (const p of wreck.places) {
    const free = Array.from({ length: 200 }, (_, i) => new Vector3().setFromSphericalCoords(p.r * 0.9, Math.acos(1 - (i + 0.5) / 100), i * 2.4).add(p.pos))
      .some((q) => q.y > floor(q.x, q.z) + 1 && wreck.near(q)?.id === p.id && world.colliders.every(({ c, r }) => c.distanceTo(q) > r + 0.55))
    assert.ok(free, p.id)
  }
  let taken = 0
  for (const k of wreck.keys) {
    const s = createSwim(k.pos.clone().add(new Vector3(0, 0.1, 0)))
    run(s, still, 0.5, world)
    wreck.update(1 / 60, s, () => taken++)
  }
  assert.equal(taken, 3)
  assert.equal(wreck.missing(), 0)
})

test('the turtle route is clear of rock and its lines come in order', () => {
  const solid = world.colliders.filter((c) => !c.small || c.ship)
  for (const p of tour.line) {
    assert.ok(p.y > floor(p.x, p.z) + 1.5, `floor at ${p.toArray()}`)
    for (const { c, r } of solid) assert.ok(p.distanceTo(c) > r + 1.1, `rock at ${p.toArray()}`)
  }
  tour.says.forEach((s, i) => assert.ok(!i || s.along > tour.says[i - 1].along))
})

test('fauna: everyone lives above the sand, under the surface and inside the bay', () => {
  const m = new Matrix4(), at = new Vector3(), fauna = createFauna(reef)
  for (const mesh of fauna.group.children) {
    if (!mesh.isMesh || mesh === fauna.dolphins.mesh || mesh === fauna.whaleshark.mesh) continue
    const path = mesh.geometry.attributes.aPath.array
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      at.setFromMatrixPosition(m)
      assert.ok(at.y >= floor(at.x, at.z) - 0.01 && at.y <= SURFACE, `${mesh.name} at ${at.toArray()}`)
      assert.ok(edge(at.x, at.z) < 1, `${mesh.name} out of the bay`)
      if (path[i * 4 + 1] && path[i * 4] > 2) for (let a = 0; a < 6.3; a += 0.4) {
        assert.ok(at.y > floor(at.x + Math.cos(a) * path[i * 4], at.z + Math.sin(a) * path[i * 4]) + 0.5, `${mesh.name} swims into the ground`)
      }
    }
  }
  const s = createSwim(new Vector3(0, -3, 40))
  fauna.dolphins.pass()
  let close = 0
  for (let i = 0; i < 60 * 60; i++) { fauna.update(1 / 60, s); close += fauna.dolphins.mesh.visible && fauna.dolphins.mesh.position.distanceTo(s.pos) < 12 }
  assert.ok(close > 60 * 4 && !fauna.dolphins.mesh.visible, `company for ${close / 60} s`)
})

test('fauna: every moray looks out of the hole of its own rock, with nothing before it', () => {
  const moray = createFauna(reef).group.children.find((o) => o.name === 'moray'), m = new Matrix4(), ray = new Raycaster()
  assert.equal(moray.count, BURROWS.length)
  reef.updateMatrixWorld()
  for (let i = 0; i < moray.count; i++) {
    moray.getMatrixAt(i, m)
    const from = new Vector3(0, -0.03, -0.2).applyMatrix4(m)
    // The rock is within reach on every side but the front.
    const met = (x, y, z, far) => { ray.set(from, new Vector3(x, y, z).transformDirection(m)); ray.far = far; return ray.intersectObject(reef)[0]?.object.name }
    for (const side of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]]) assert.equal(met(...side, 1.2), 'burrow', `moray ${i} toward ${side}`)
    assert.equal(met(0, 0, 1, 2.5), undefined, `something before moray ${i}`)
  }
})

test('fauna: the dolphins jump whenever the fish does, then go back under', () => {
  const m = new Matrix4(), fauna = createFauna(reef), { mesh } = fauna.dolphins
  const s = createSwim(new Vector3(0, SURFACE + 0.1, 40)), top = [0, 0, 0, 0], splashes = [0, 0, 0, 0]
  s.leap = 2
  s.vel.set(0, 9, 5)
  for (let i = 0; i < 60 * 4; i++) {
    if (i === 90) { s.leap = 0; s.pos.y = 11; s.vel.set(0, 0, 0) }
    fauna.update(1 / 60, s, (k) => splashes[k]++)
    for (let k = 0; k < 4; k++) { mesh.getMatrixAt(k, m); top[k] = Math.max(top[k], mesh.position.y + m.elements[13]) }
  }
  assert.ok(Math.min(...top) > SURFACE + 3, `heights ${top}`)
  assert.deepEqual(splashes, [2, 2, 2, 2])
  for (let k = 0; k < 4; k++) { mesh.getMatrixAt(k, m); assert.ok(mesh.position.y + m.elements[13] < SURFACE - 0.5) }
})

test('animals: the turtle leads, the school opens, jellyfish push without trapping', () => {
  const said = []
  const animals = createAnimals((text) => { if (tour.says.some((s) => s.text === text)) said.push(text) })
  const s = createSwim(new Vector3(0, -3.5, 0))
  const input = { dir: new Vector3(), speed: SPEED.cruise }
  // Follow the turtle all the way.
  for (let i = 0; i < 60 * 240; i++) {
    input.dir.copy(animals.turtle.position).sub(s.pos)
    if (input.dir.length() < 5) input.dir.set(0, 0, 0)
    input.dir.normalize()
    stepSwim(s, input, 1 / 60, world)
    animals.update(1 / 60, s, lens(s))
  }
  assert.equal(said.length, tour.says.length, `${said.length} lines, fish at ${s.pos.toArray()}, turtle at ${animals.turtle.position.toArray()}`)

  const school = animals.schools[0]
  s.pos.copy(school.center)
  s.vel.set(0, 0, 0)
  for (let i = 0; i < 60; i++) animals.update(1 / 60, s, lens(s))
  const drawn = ({ fish, mesh }) => fish.slice(0, mesh.count), near = drawn(school).filter((f) => f.pos.distanceTo(s.pos) < 1.5).length
  assert.ok(near < school.mesh.count * 0.05, `${near} fish did not move away`)

  // The farewell, beside an arch and even at the far end of the map: the sea carries the visitor up, both schools close a ring there with next
  // to nobody in the middle and nobody in the rock, and the whale is on its way. As many fish as the best level has find room there, too.
  for (const [x, z, share] of [[9, 25, 1], [9, NAME_Z - 17, 1], [9, 25, LEVELS[0].fish]]) {
    animals.crowd(share)
    s.pos.set(x, floor(x, z) + 2, z)
    s.vel.set(0, 0, 0)
    assert.ok(roomy(s.pos))
    // By chance she may be passing by already, some way off, and then she just goes on.
    animals.whale.free()
    animals.gather(s, lens(s), s.yaw)
    for (let i = 0; i < 60 * 8; i++) { stepSwim(s, still, 1 / 60, world); animals.update(1 / 60, s, lens(s)) }
    const shoal = animals.schools.flatMap((k) => drawn(k).map((f) => f.pos)), round = shoal.map((p) => Math.hypot(p.x - s.pos.x, p.z - s.pos.z)).sort((a, b) => a - b)
    assert.ok(round[10] > 2 && round.at(-1) < 10, `from ${round[10]} to ${round.at(-1)}`)
    for (const p of [s.pos, ...shoal]) assert.ok(p.y > floor(p.x, p.z) + 3 && world.colliders.every(({ c, r }) => c.distanceTo(p) > r + 1), `in the rock at ${p.toArray()}`)
    assert.ok(animals.whale.mesh.visible && animals.whale.mesh.position.distanceTo(s.pos) < 45)
    animals.gather()
  }
  for (const walled of [inShip(0, 3, -4), cave.mouth, cave.end]) assert.ok(!roomy(walled))

  const j = animals.jellies[0]
  s.pos.copy(j.pos).add(new Vector3(0.5, 0, 0))
  s.vel.set(-6, 0, 0)
  animals.update(1 / 60, s, lens(s))
  assert.ok(s.vel.x > 0 && s.vel.length() < SPEED.fast)
})

test('quality steps down only as far as a slow device needs, and up as far as a strong one can', () => {
  // cost: ms of the card for one picture on each level. The screen shows 60 per second at most. told: whether the browser says that cost.
  const settle = (cost, { start = 0, best, told = false, cap = 60, full = 2.07, early, time = 90 } = {}) => {
    let level, clock = 0
    const tick = createGovernor(start, (_, n) => { level = n }, best, ({ points, over = 1 }) => Math.min(points, full * over))
    while (clock < time) { const ms = cost(level, clock), dt = Math.max(1 / cap, ms / 1000); tick(dt, told ? ms : null, early); clock += dt }
    return level
  }
  const small = [84, 47, 25, 20, 14, 10, 7.3], times = (k) => (n) => small[n] * k, LAST = LEVELS.length - 1
  assert.equal(small.length, LEVELS.length)
  for (const told of [false, true]) {
    assert.equal(settle(times(0.08), { told }), 0)
    // Told, it keeps 60 pictures per second. Not told, it lets 50 pass.
    assert.equal(settle(times(1), { told }), told ? 4 : 3)
    assert.equal(settle(times(5), { told }), LAST)
    // A passing slowdown gives the quality back.
    assert.equal(settle((n, t) => (t < 9 ? small[n] : 5), { told }), 0)
    // A battery saver holds every level at 30 pictures per second, so quality is not to blame.
    assert.equal(settle(() => 8, { start: 2, cap: 30, told }), 2)
    // From a careful start up to the best that is allowed, and back if that is too much.
    assert.equal(settle(times(0.08), { start: 2, told }), 2)
    assert.equal(settle(times(0.08), { start: 4, best: 0, told }), 0)
    assert.equal(settle(times(1), { start: 6, best: 0, told }), told ? 4 : 3)
  }
  // Told what the card takes, it leaves a fair one some air, and before the dive two seconds are enough for a strong one.
  assert.equal(settle(times(0.18), { start: 2, best: 0, told: true }), 1)
  assert.equal(settle(times(0.08), { start: 2, best: 0, told: true, early: true, time: 2.2 }), 0)
})

test('a fast climb leaps out of the water and falls back in, a cruise does not', () => {
  const climb = (speed, dir) => {
    const s = createSwim(new Vector3(0, 0, 0))
    let top = -Infinity, wet = 0
    for (let i = 0; i < 60 * 12; i++) {
      stepSwim(s, { dir, speed }, 1 / 60, world)
      top = Math.max(top, s.pos.y)
      if (top > SURFACE + 1 && !s.leap) wet++
      assert.ok(Number.isFinite(s.pos.y))
    }
    return { top, wet }
  }
  const steep = new Vector3(0, 0.93, 0.37).normalize()
  const jump = climb(SPEED.fast, steep)
  assert.ok(jump.top > SURFACE + 3 && jump.top < SURFACE + 9, `reached ${jump.top}`)
  assert.ok(jump.wet > 30, 'must swim again after the fall')
  assert.ok(climb(SPEED.cruise, new Vector3(0, 1, 0)).top < SURFACE)
})

test('a school that meets the visitor keeps up with a cruise', () => {
  const animals = createAnimals(() => {})
  const school = animals.schools[0], s = createSwim(school.center.clone())
  for (let i = 0; i < 60 * 8; i++) animals.update(1 / 60, s, lens(s))
  for (let i = 0; i < 60 * 12; i++) {
    stepSwim(s, { dir: new Vector3(Math.sin(i / 300), 0, Math.cos(i / 300)), speed: SPEED.cruise }, 1 / 60, world)
    animals.update(1 / 60, s, lens(s))
  }
  const eye = lens(s)
  const blocking = school.fish.filter((f) => f.pos.distanceTo(eye.clone().lerp(s.pos, 0.5)) < 2).length
  assert.ok(blocking < 4, `${blocking} fish in front of the lens`)
  assert.ok(school.center.distanceTo(s.pos) < 16, `school is ${school.center.distanceTo(s.pos)} away`)
})

test('the shark pup bites only when it may, burps once it is full and gives everyone back', (t) => {
  t.mock.method(Math, 'random', random(5))
  const animals = createAnimals(() => {}), s = createSwim(animals.schools[0].center.clone()), belly = { value: 0 }, jaw = { value: 0 }, told = { bite: 0, burp: 0 }, dir = new Vector3()
  let waits = 0
  const hunt = createHunt(animals.schools, { belly, jaw, gulp: { value: 1 } }, { bite: () => told.bite++, ready: () => ++waits > 60, churn() {}, breath() {}, burp: () => told.burp++ })
  const swimOn = (seconds, shark, free, done = () => false, rests = false) => {
    for (let i = 0; i < seconds * 60 && !done(); i++) {
      const all = animals.schools.flatMap((k) => k.fish.slice(0, k.mesh.count)).filter((f) => !f.eaten)
      dir.copy(all.reduce((a, b) => (a.pos.distanceTo(s.pos) < b.pos.distanceTo(s.pos) ? a : b)).pos).sub(s.pos).multiplyScalar(rests ? 0 : 1).normalize()
      stepSwim(s, { dir, speed: SPEED.fast }, 1 / 60, world)
      hunt.update(1 / 60, s, shark, free)
      animals.update(1 / 60, s, lens(s))
    }
  }
  const back = (why) => {
    assert.equal(hunt.eaten.length, 0, why)
    // It waits high above, in nobody's way home.
    s.pos.y = 12
    swimOn(12, false, true, undefined, true)
    assert.ok(Math.abs(belly.value) < 0.01 && jaw.value < 0.01, `${why}: belly at ${belly.value}, mouth at ${jaw.value}`)
    for (const { fish, mesh, center } of animals.schools) for (const f of fish.slice(0, mesh.count)) assert.ok(!f.eaten && f.shown === 1 && f.pos.distanceTo(center) < 13, `${why}: a fish ${f.pos.distanceTo(center)} away, ${f.shown} of it left`)
  }
  swimOn(10, false, true)
  swimOn(5, true, false)
  assert.equal(told.bite, 0, 'bit as another fish, or behind a panel')

  swimOn(150, true, true, () => hunt.burping())
  assert.deepEqual([told.bite, told.burp, hunt.eaten.length, waits], [20, 0, 20, 61])
  // Everyone comes out little by little, and nobody does while a panel is open.
  swimOn(1.4, true, true)
  assert.ok(told.burp === 1 && jaw.value > 0.3 && hunt.eaten.length < 20)
  const left = hunt.eaten.length
  swimOn(5, true, false)
  assert.ok(hunt.burping() && hunt.eaten.length === left)
  swimOn(1, true, true)
  assert.ok(hunt.eaten.length > 0 && hunt.eaten.length < left)
  swimOn(5, true, true, () => !hunt.burping())
  assert.deepEqual(told, { bite: 20, burp: 1 })
  back('after the burp')

  // Whoever becomes another fish lets them out.
  swimOn(150, true, true, () => told.bite === 25)
  assert.ok(hunt.eaten.length === 5 && hunt.eaten.every((f) => f.shown < 1))
  swimOn(1 / 60, false, true)
  assert.ok(told.burp === 2 && jaw.value === 0)
  back('after the change')

  // Where fewer are drawn, fewer fit, and only those that show are eaten.
  animals.crowd(0.35)
  swimOn(150, true, true, () => told.burp === 3 && !hunt.burping())
  assert.deepEqual(told, { bite: 25 + 12, burp: 3 })
})

test('the storm comes, strikes and gives the light back', () => {
  applyDaylight(12)
  const sun = shared.uSunny.value
  callStorm()
  let bolts = 0, dimmest = 1
  for (let i = 0; i < 60 * 80; i++) {
    bolts += weather(1 / 60, false)
    dimmest = Math.min(dimmest, shared.uSunny.value)
  }
  assert.ok(bolts >= 2 && bolts <= 6 && dimmest < sun * 0.3)
  assert.ok(Math.abs(shared.uSunny.value - sun) < 1e-6 && shared.uFlash.value < 0.01)
})

test('every body wave runs from the head to the tail', async () => {
  const code = ['animals', 'fauna', 'escape', 'gulper'].map((f) => readFileSync(`src/${f}.js`, 'utf8')).join('\n')
  // Heads are at +z, so sin(time + z) travels toward the tail and sin(time - z) swims backward.
  const waves = code.match(/sin\([^()]*(uTime|beat)[^()]*[+-] p\.z \* [\d.]+\)/g)
  assert.ok(waves.length >= 7, `${waves.length} waves`)
  for (const w of waves) assert.ok(w.includes('+ p.z'), w)
})

test('every fish to choose from is whole, has eyes that show and clears the sand', () => {
  const { mesh, wear } = createFish()
  for (const [kind, { name }] of Object.entries(KINDS)) {
    wear(kind)
    const { position, aInfo } = mesh.geometry.attributes, eyes = []
    assert.ok(name && position.array.every(Number.isFinite) && aInfo.array.every(Number.isFinite), `${kind} has a broken point`)
    // Its scales: rings one after the other toward the tail, and each ring once around the body.
    for (let i = 37; i < 65 * 37; i++) assert.ok(aInfo.getY(i) > aInfo.getY(i - 37) && (i % 37 ? aInfo.getZ(i) > aInfo.getZ(i - 1) : aInfo.getZ(i) === 0 && aInfo.getZ(i + 36) === 1), `scales of ${kind} at ${i}`)
    for (let i = 0; i < position.count; i++) if (aInfo.getX(i) === 2) eyes.push(new Vector3().fromBufferAttribute(position, i))
    const face = new Vector3().fromArray([0, 1, 2].map((k) => eyes.reduce((sum, p) => sum + [Math.abs(p.x), p.y, p.z][k], 0) / eyes.length))
    // The skin right where the eye is: a wide head bulges farther a little below it.
    let skin = 0, away = 0.04
    for (let i = 0; i < position.count; i++) {
      const d = Math.hypot(position.getY(i) - face.y, position.getZ(i) - face.z)
      if (aInfo.getX(i) === 0 && d < away) [skin, away] = [Math.abs(position.getX(i)), d]
    }
    assert.ok(Math.max(...eyes.map((p) => Math.abs(p.x))) > skin + 0.005 && face.x < skin, `the eyes of ${kind} are not on its face`)
    // The water holds a resting fish 1.3 units over the sand, and the lens is 5.4 units behind it.
    mesh.geometry.computeBoundingBox()
    const { min, max } = mesh.geometry.boundingBox
    assert.ok(min.y > -1 && max.z - min.z < 3, `${kind} reaches ${min.y.toFixed(2)} and is ${(max.z - min.z).toFixed(2)} long`)
  }
})

test('the wall behind the rim holds the fish instead of lifting it, and the way back is over the top', () => {
  for (let a = 0; a < 6.28; a += 0.3) {
    const at = (k) => [Math.cos(a) * EDGE.rx * k, EDGE.z + Math.sin(a) * EDGE.rz * k], [x, z] = at(1.2), top = floor(...at(1.06))
    const s = createSwim(new Vector3(x, top - 14, z)), home = new Vector3(-Math.cos(a) * EDGE.rx, 0, -Math.sin(a) * EDGE.rz).normalize()
    run(s, { dir: home, speed: SPEED.fast }, 5, world)
    assert.ok(Math.abs(s.pos.y - top + 14) < 3 && edge(s.pos.x, s.pos.z) > 1.05, `thrown to ${s.pos.toArray()} at ${a}`)
    s.pos.set(x, SURFACE - 3, z)
    s.vel.set(0, 0, 0)
    run(s, { dir: home, speed: SPEED.fast }, 6, world)
    assert.ok(edge(s.pos.x, s.pos.z) < 1, `shut out at ${s.pos.toArray()}`)
  }
})

test('whoever leaves the bay is brought back to open water, from any side and more than once', () => {
  const big = world.colliders.filter((c) => !c.small)
  const none = () => {}, dusk = { style: {} }, went = new Set()
  for (const calm of [false, true]) for (let a = 0; a < 6.28; a += 0.21) {
    const s = createSwim(new Vector3(Math.cos(a) * EDGE.rx * 0.93, 0, EDGE.z + Math.sin(a) * EDGE.rz * 0.93)), look = { yaw: 0, pitch: 0 }
    s.pos.y = Math.min(SURFACE - 2, floor(s.pos.x, s.pos.z) + 5)
    const escape = createEscape({ swim: s, look, rig: { focus: new Vector3() }, sea: { bubble: none, burst: none }, sound: { deep: none, lure: none, gulp: none, blow: none, splash: none }, dusk, calm: () => calm })
    escape.arm(sculpt)
    for (let time = 0; time < 2; time++) {
      const out = new Vector3(Math.cos(a) * EDGE.rx, 0, Math.sin(a) * EDGE.rz).normalize(), input = { dir: out, speed: SPEED.fast }
      let left = 0, held = 0
      while (!escape.holds() && left++ < 60 * 20) { escape.update(1 / 60, true); if (!escape.holds()) stepSwim(s, input, 1 / 60, world) }
      assert.ok(escape.holds(), `no one came at ${a}`)
      assert.ok(edge(s.pos.x, s.pos.z) > 1.2, `someone came before the open water at ${a}`)
      while (escape.holds() && held++ < 60 * 12) {
        escape.update(1 / 60, false)
        assert.ok(s.pos.y > floor(s.pos.x, s.pos.z), `carried through the rim at ${s.pos.toArray()}`)
      }
      went.add(escape.god.mesh.visible + ' ' + escape.gulper.mesh.visible)
      assert.ok(held < 60 * 11, `held for ${held / 60} s`)
      assert.ok(edge(s.pos.x, s.pos.z) < 0.86, `left at ${s.pos.toArray()}`)
      assert.ok(s.pos.y > floor(s.pos.x, s.pos.z) + 0.5 && s.pos.y < SURFACE - 1, `at ${s.pos.toArray()}`)
      for (const { c, r } of big) assert.ok(s.pos.distanceTo(c) > r + 0.5, `inside a rock at ${a}`)
    }
    const at = refuge(s.pos)
    assert.ok(Number.isFinite(at.x + at.y + at.z) && dusk.style.opacity <= 1)
  }
  assert.equal(went.size, 2)
})

// Half height up, down and half width of the anglerfish at every rib behind the mouth.
const GIRTH = [[4.6, -4.6, 3.8], [5, -4.7, 4], [4.7, -4.5, 3.7], [3.4, -3.4, 2.8], [2.2, -2.3, 1.6], [1.4, -1.4, 0.9], [1.1, -1.1, 0.5]]
test('neither the anglerfish nor Poseidon ever enters the ground, a rock or anything solid', () => {
  const none = () => {}, still = world.colliders.filter((c) => !c.moving), p = new Vector3(), side = new Vector3(), met = { fish: 0, god: 0 }
  const touch = (q, who, a) => {
    const hit = q.y <= floor(q.x, q.z) ? 'the ground' : still.find(({ c, r }) => q.distanceToSquared(c) < r * r)
    if (hit) assert.fail(`${who} inside ${JSON.stringify(hit)} at ${q.toArray()}, exit ${a}`)
  }
  for (let a = 0; a < 6.28; a += 0.13) {
    // Every other one leaves by diving along the wall.
    const deep = Math.round(a / 0.13) % 2, k = deep ? 1.17 : 1.255
    const s = createSwim(new Vector3(Math.cos(a) * EDGE.rx * k, deep ? -42.5 : 12 - (a * 29) % 54, EDGE.z + Math.sin(a) * EDGE.rz * k)), look = { yaw: 0, pitch: 0 }
    const escape = createEscape({ swim: s, look, rig: { focus: new Vector3() }, sea: { bubble: none, burst: none }, sound: { deep: none, lure: none, gulp: none, blow: none, splash: none }, dusk: { style: {} }, calm: () => false, wide: () => (Math.round(a / 0.13) % 3 ? 1 : 0.36) })
    escape.arm(sculpt)
    const { holds, update, gulper, god, flesh } = escape
    update(0.05, true)
    assert.ok(holds())
    let shows = 0, was = false
    for (let frame = 0; frame < 24 * 20; frame++) {
      update(0.05, false)
      if (gulper.mesh.visible && !was && ++shows === 2) assert.ok(gulper.uSpine.value[0].distanceTo(s.pos) < 3, `not spat from the mouth at ${a}`)
      was = gulper.mesh.visible
      if (gulper.mesh.visible) {
        met.fish++
        const ribs = gulper.uSpine.value
        GIRTH.forEach(([up, down, wide], i) => {
          side.copy(ribs[i]).sub(ribs[i + 2]).normalize()
          side.set(side.z, 0, -side.x).normalize()
          for (const [x, y] of [[0, up], [0, down], [wide, 0], [-wide, 0], [wide * 0.7, up * 0.7], [-wide * 0.7, up * 0.7], [wide * 0.7, down * 0.7], [-wide * 0.7, down * 0.7]]) touch(p.copy(ribs[i + 1]).addScaledVector(side, x).setY(ribs[i + 1].y + y), 'anglerfish', a)
          assert.ok(ribs[i + 1].y + up < SURFACE, 'its back leaves the water')
        })
        assert.ok(flesh.every(({ c }) => c.y > -100))
      }
      if (god.mesh.visible && frame % 4 === 0) {
        met.god++
        god.mesh.updateMatrixWorld()
        for (const m of god.mesh.children) for (let i = 0, at = m.geometry.attributes.position; i < at.count; i += 211) touch(p.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld), 'Poseidon', a)
      }
    }
    assert.ok(!holds() && !gulper.mesh.visible && !god.mesh.visible && flesh.every(({ c }) => c.y < -100))
  }
  assert.ok(met.fish > 500 && met.god > 50, JSON.stringify(met))
})

test('each great moment waits where one can swim to, and away from the places to open', () => {
  const s = createSwim(new Vector3(0, 0, 0)), bay = { swim: s, lures, fish: { kind: 'aka' }, animals: { whale: { mesh: { visible: false } } } }, by = Object.fromEntries(SHOWS.map((show) => [show.id, show]))
  for (const [id, from, ...way] of [
    ['volcano', [0, -3.5, 0], [0, 5, -18]],
    ['spawning', [0, -3.5, 0], [2, -4, 20], [0.5, -7.6, 35.6]],
    ['birth', [0, -3.5, 0], [12, -4, 12], [18, -5, 22]],
    ['duel', [-2, -24, 165], [-6.5, -31, 189.6]],
  ]) {
    s.pos.set(...from)
    s.vel.setScalar(0)
    assert.ok(!by[id].near(bay), `${id} is told about too early`)
    follow(s, way.map((p) => new Vector3(...p)))
    assert.ok(by[id].near(bay) && by[id].woken(bay, 2), `${id} does not wake at ${s.pos.toArray().map((v) => v.toFixed(1))}`)
  }
  for (const { id, pos } of wreck.places) {
    s.pos.copy(pos)
    for (const show of SHOWS) if (show.woken && show.id !== 'dragon') assert.ok(!show.woken(bay, 9), `${show.id} at ${id}`)
  }
  // The arms are gone while the giants fight, and come back.
  s.pos.set(-6.5, -31, 189.6)
  const run = (seconds, now) => { for (let i = 0; i < seconds * 60; i++) lures.update(1 / 60, now, s); return lures.armed(s.pos) }
  assert.ok(run(1) && !run(1, 'duel') && !run(10) && run(20))
})
test('secrets: off the route, inside the bay, and the characters lie clear on open sand', () => {
  for (const [name, [x, z]] of Object.entries(SECRETS)) {
    const at = new Vector3(x, floor(x, z) + 2, z)
    assert.ok(tour.nearest(at).off > 9, `${name} is on the route`)
    assert.ok(Math.hypot(x / EDGE.rx, (z - EDGE.z) / EDGE.rz) < 0.9, `${name} is out of the bay`)
  }
  const heights = writing().map(([x, z]) => floor(x, z))
  assert.ok(Math.max(...heights) - Math.min(...heights) < 2.5)
  // The oyster opens for whoever comes near.
  applyDaylight(12)
  const lid = secrets.group.children[0].children[1], s = createSwim(new Vector3(0, 0, 0))
  const settle = () => { for (let i = 0; i < 60 * 5; i++) secrets.update(1 / 60, s); return lid.rotation.x }
  const shut = settle()
  s.pos.set(SECRETS.pearl[0] - 5, -28, SECRETS.pearl[1])
  assert.ok(settle() < shut - 0.5, 'the oyster stays shut')
  // The statue goes without what the sand hides, and only without that.
  const statue = secrets.arm(sculpt), { index } = statue.children[0].geometry, whole = sculpt.head, kept = new Set(index.array), p = new Vector3()
  assert.ok(index.count < whole.index.count * 0.6)
  for (const i of new Set(whole.index.array)) assert.ok(kept.has(i) || p.fromBufferAttribute(whole.attributes.position, i).applyMatrix4(statue.matrixWorld).y < floor(p.x, p.z))
})

test('sound gets duller with depth, never silent', () => {
  assert.ok(muffle(SURFACE) > 14000 && muffle(-34) < 500 && muffle(-60) > 300)
  assert.ok(muffle(0) > muffle(-15) && muffle(-15) > muffle(-30))
})

test('every project card has a drawing and a recording that exists', () => {
  for (const p of projects) {
    assert.ok(p.flow.length >= 3 && p.flow.flat().every(([name, text]) => name && text), p.id)
    for (const film of [p.demo, p.demo.replace('.mp4', '-av1.mp4')]) assert.ok(existsSync(`public${film}`), film)
  }
})

test('the page with every project arrives with its words written, in both languages', async () => {
  const { execFileSync } = await import('node:child_process')
  for (const lang of ['pt-BR', 'en']) {
    const page = execFileSync(process.execPath, ['tools/page.js', lang], { encoding: 'utf8' })
    for (const p of projects) assert.ok(page.includes(`id="${p.id}"`) && p.links.every(([, url]) => page.includes(`href="${url}"`)), `${p.id}, ${lang}`)
    for (const [path] of page.matchAll(/\/work\/[\w-]+\.\w+/g)) assert.ok(existsSync(`public${path}`), path)
    assert.ok(page.includes(lang === 'en' ? 'Skills' : 'Habilidades') && !/undefined|\[object/.test(page), lang)
  }
})

test('the picture of the floor agrees with the ground and knows what stands on it', () => {
  const read = (x, z) => cover.subarray(((z - SAND.z0) * (SAND.x * 2 + 1) + x + SAND.x) * 4).subarray(0, 4)
  for (const m of [...mounds, ...outer]) {
    const x = Math.round(m.x), z = Math.round(m.z), [height, rock] = read(x, z)
    assert.ok(Math.abs(height - floor(x, z)) < 1e-3 && Math.abs(rock - rockiness(x, z)) < 1e-3 && rock > 0.5, `rock at ${x}, ${z}`)
  }
  const standing = world.colliders.filter(({ c, r }) => r >= 1 && Math.abs(c.y - floor(c.x, c.z)) < r * 0.5)
  assert.ok(standing.length > 20 && standing.every(({ c }) => read(Math.round(c.x), Math.round(c.z))[FOOT] > 0.5), 'something stands on lit ground')
})

test('no coral stands on another', () => {
  // Seen from above, each one marks the squares of 15 cm that its own points cover. One square between two neighbours is only their border.
  const m = new Matrix4(), p = new Vector3(), covered = new Map(), shared = new Map()
  let id = 0
  for (const mesh of reef.children) {
    if (!mesh.isInstancedMesh || mesh.name.endsWith('far') || mesh.name === 'grass') continue
    const at = mesh.geometry.attributes.position, step = Math.ceil(at.count / 400)
    for (let i = 0; i < mesh.count; i++, id++) {
      mesh.getMatrixAt(i, m)
      // Around the mouth of the cave they grow on a wall, one above the other.
      if (p.setFromMatrixPosition(m).distanceTo(cave.mouth) < 11) continue
      const mine = new Set()
      for (let k = 0; k < at.count; k += step) {
        // Kelp sways far above its neighbours: only its foot counts.
        if (p.fromBufferAttribute(at, k).y > 3.3) continue
        p.applyMatrix4(m)
        mine.add(Math.floor(p.x / 0.15) * 10000 + Math.floor(p.z / 0.15))
      }
      for (const square of mine) {
        const other = covered.get(square), pair = other && `${other} and ${mesh.name} ${id}`
        if (pair) shared.set(pair, (shared.get(pair) ?? 0) + 1)
        covered.set(square, `${mesh.name} ${id}`)
      }
    }
  }
  assert.ok(id > 2500, `only ${id} plants`)
  let high = 0
  for (const mesh of reef.children) if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m)
    p.setFromMatrixPosition(m)
    if (Math.abs(p.z - NAME_Z) < 2 && Math.abs(p.x) < 21 && p.y > floor(p.x, p.z) + 1) high++
  }
  assert.ok(high > 5, `only ${high} corals on the letters`)
  assert.deepEqual([...shared].filter(([, n]) => n > 1), [])
})

test('what grows on the ground has its foot in it and its head out of it', () => {
  const m = new Matrix4(), p = new Vector3()
  let id = 0
  for (const mesh of reef.children) {
    if (!mesh.isInstancedMesh || mesh.name.endsWith('far')) continue
    const at = mesh.geometry.attributes.position, step = Math.ceil(at.count / 200), foot = [], body = []
    mesh.geometry.computeBoundingBox()
    for (let k = 0; k < at.count; k++) {
      if (at.getY(k) < mesh.geometry.boundingBox.min.y + 0.03) foot.push(k)
      if (k % step === 0) body.push(k)
    }
    const above = (k) => { p.fromBufferAttribute(at, k).applyMatrix4(m); return p.y - drawn(p.x, p.z) }
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      // Others grow on the ship, on the letters and around the mouth of the cave.
      if (p.setFromMatrixPosition(m).distanceTo(cave.mouth) < 11 || p.y > floor(p.x, p.z) + 0.8) continue
      id++
      const hangs = Math.max(...foot.map(above)), rises = Math.max(...body.map(above))
      assert.ok(hangs < 0.12, `${mesh.name} ${i} hangs ${hangs.toFixed(2)} over the ground`)
      assert.ok(rises > 0.02, `${mesh.name} ${i} is ${(-rises).toFixed(2)} under the ground`)
    }
  }
  assert.ok(id > 2500, `only ${id} plants`)
})

test('distant corals keep their size with far fewer triangles', () => {
  for (const [name, cell] of [['staghorn', 0.2], ['anemone', 0.2], ['pillars', 0.24]]) {
    const g = reef.getObjectByName(name).geometry, light = coarse(g, cell)
    light.computeBoundingSphere()
    assert.ok(light.index.count > 90 && light.index.count < g.index.count * 0.6, `${name}: ${light.index.count} of ${g.index.count}`)
    assert.ok(Math.abs(light.boundingSphere.radius - g.boundingSphere.radius) < cell, name)
  }
})

test('what is heavy has a lighter shape from afar, of the same size and with every paint apart', () => {
  const g = deep.getObjectByName('temple').geometry, light = g.clone().setIndex([...fold({ index: g.index.array, reads: known(g), limit: 0.0084 })])
  const paints = ({ index, attributes: { aPart } }) => {
    const found = {}
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => aPart.getX(index.getX(i + k)))
      assert.ok(a === b && b === c, 'two paints in one triangle')
      found[a] = (found[a] ?? 0) + 1
    }
    return found
  }
  const all = paints(g), few = paints(light)
  assert.deepEqual(Object.keys(few), Object.keys(all))
  assert.ok(light.index.count < g.index.count * 0.5, `${light.index.count} of ${g.index.count}`)
  const ends = ({ index, attributes: { position } }) => new Box3().setFromPoints([...index.array].map((i) => new Vector3().fromBufferAttribute(position, i)))
  for (const end of ['min', 'max']) assert.ok(ends(light)[end].distanceTo(ends(g)[end]) < 0.05, end)
})

test('every sculpture that arrives is whole and has its place, and the octopus lies on its rock', () => {
  const arrive = (file) => Object.fromEntries(pieces(new Uint8Array(gunzipSync(readFileSync(`src/${file}.bin`))))), waiting = new Set()
  for (const group of [wreck.group, deep]) group.traverse((o) => waiting.add(o.name))
  const carvings = arrive('carvings'), herd = { ...arrive('octopus'), ...arrive('animals') }
  for (const [name, { index, attributes }] of Object.entries({ ...sculpt, ...carvings, ...herd })) assert.ok(index.count > 0 && index.array.every((i) => i < attributes.position.count), name)
  for (const name of ['ram', 'stern', 'pediment', 'throne', 'skull']) assert.ok(carvings[name] && waiting.has(name), name)
  const animals = createAnimals()
  animals.arm(herd)
  const den = animals.group.getObjectByName('octopus'), at = new Vector3(), { position, aPart } = den.geometry.attributes
  den.updateMatrixWorld()
  let low = Infinity
  for (let i = 0; i < position.count; i++) if (aPart.getX(i) === 0) { at.fromBufferAttribute(position, i).applyMatrix4(den.matrixWorld); low = Math.min(low, at.y - floor(at.x, at.z)) }
  assert.ok(low > -0.45 && low < 0.25, `the octopus is ${low.toFixed(2)} from the ground`)
})

test('the twelve corals grow from the start of the path to the ship, clear of what there is to read', () => {
  const { places } = wreck, m = new Matrix4()
  for (const [name, { size }] of Object.entries(CORALS)) {
    const mesh = reef.getObjectByName(name), light = reef.getObjectByName(`${name}, far`).geometry
    const spots = Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return [new Vector3().setFromMatrixPosition(m), m.getMaxScaleOnAxis()] })
    assert.ok(spots.length >= 20 && spots.some(([p]) => p.z < 24) && spots.some(([p]) => p.y > floor(p.x, p.z) + 1.5), `${name}: ${spots.length}, too few, none at the start or none on the ship`)
    for (const [p, s] of spots) {
      assert.ok(edge(p.x, p.z) < 1 && s < size[1] + 1e-6, `${name} stands outside the bay`)
      for (const { id, pos } of places) assert.ok(pos.distanceTo(p) > s + 0.5, `${name} covers ${id}`)
    }
    light.computeBoundingSphere()
    assert.ok(light.index.count < mesh.geometry.index.count * 0.6 && Math.abs(light.boundingSphere.radius - mesh.geometry.boundingSphere.radius) < 0.1, `${name} changes size with distance`)
  }
})

test('shapes drawn from the front alone have no piece turned inside out', () => {
  const closed = reef.children.filter((o) => o.isMesh && o.material.side === FrontSide && !o.name.endsWith('far'))
  assert.ok(closed.length > 20)
  for (const { name, geometry: { index: { array: index }, attributes: { position } } } of closed) {
    // Points joined by triangles make a piece. What it wraps, seen from its middle, is below zero when its faces look inward.
    const up = Array.from({ length: position.count }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
    for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[root(index[i])] = root(index[i + k])
    const pieces = {}, at = (i) => new Vector3().fromBufferAttribute(position, i)
    for (const i of index) (pieces[root(i)] ??= []).push(at(i))
    for (const corners of Object.values(pieces)) {
      const middle = corners.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(corners.length)
      let wrapped = 0
      for (let i = 0; i < corners.length; i += 3) { const [a, b, c] = corners.slice(i, i + 3).map((p) => p.clone().sub(middle)); wrapped += a.dot(b.cross(c)) }
      assert.ok(wrapped > -1e-6, `a piece of ${name} is inside out`)
    }
  }
})

test('one can swim under the back of the whale, and nothing grows through its bones', () => {
  const m = new Matrix4(), at = new Vector3()
  for (let x = -3; x <= 3; x += 0.5) {
    at.set(BONES[0] + x, floor(BONES[0] + x, BONES[1]) + 1.3, BONES[1])
    for (const { c, r } of world.colliders) assert.ok(at.distanceTo(c) > r + 0.55, `bone at ${x}`)
  }
  reef.traverse((o) => {
    for (let i = 0; o.isInstancedMesh && i < o.count; i++) {
      o.getMatrixAt(i, m)
      at.setFromMatrixPosition(m)
      assert.ok(Math.abs(at.x - BONES[0] - 1) > 11 || Math.abs(at.z - BONES[1]) > 2.5, `${o.name} at ${at.toArray()}`)
    }
  })
})

test('the volcano holds whoever swims against it, and nothing grows on it', () => {
  const { x, z, wide } = VOLCANO, mount = deep.getObjectByName('volcano'), { position } = mount.geometry.attributes, m = new Matrix4(), at = new Vector3()
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i).add(mount.position)
    // The boulders around its foot are round.
    if (at.y > floor(at.x, at.z) + 1) assert.ok(world.colliders.some(({ c, r }) => at.distanceTo(c) < r + 0.55), `rock at ${at.toArray()}`)
  }
  for (let a = 0; a < 6.3; a += 0.1) for (const [r, step] of [[wide + 0.01, 0], [wide - 0.05, 0.6]]) {
    const near = [x + Math.sin(a) * r, z + Math.cos(a) * r]
    assert.ok(Math.abs(floor(...near) - bottom(...near)) <= step, `a step at its foot, ${near}`)
  }
  reef.traverse((o) => {
    for (let i = 0; o.isInstancedMesh && i < o.count; i++) {
      o.getMatrixAt(i, m)
      at.setFromMatrixPosition(m)
      assert.ok(Math.hypot(at.x - x, at.z - z) > wide - 1, `${o.name} at ${at.toArray()}`)
    }
  })
})

// Last, because from here on the reef only holds what this lens sees.
test('animals: only the jellyfish the lens sees are drawn, and the far ones with their lighter shape', () => {
  const animals = createAnimals(() => {}), j = animals.jellies[0], s = createSwim(new Vector3(0, -3.5, 0))
  animals.update(1 / 60, s, lens(s))
  const camera = new PerspectiveCamera(55, 16 / 9, 0.1, 400), drawn = () => { const n = []; animals.group.traverse((o) => { if (o.name === 'jellies') n.push(o.visible ? o.count : 0) }); return n }
  camera.position.copy(j.pos).add(new Vector3(0, 0, -6))
  camera.lookAt(j.pos)
  cullPlants(camera, 1)
  const [close, far] = drawn()
  assert.ok(close > 0 && close + far < animals.jellies.length, `${close} close and ${far} far of ${animals.jellies.length}`)
  camera.lookAt(camera.position.x, 500, camera.position.z + 1)
  cullPlants(camera, 1)
  assert.equal(drawn()[1], 0)
})

test('from inside the cave only what shows through its mouth is drawn', () => {
  const camera = new PerspectiveCamera(55, 1.6, 0.1, 600), sees = (...at) => { const { x, y, z } = caveRing(...at); return view.sees(x, y, z, 1) }
  const from = (along) => { camera.position.copy(caveRing(along, 0, 0)); camera.lookAt(caveRing(along - 50, 0, 0)); cullPlants(camera, 1) }
  from(18)
  assert.ok(sees(-20, 0, 0) && !sees(-20, 26, 0))
  // The same view from open water has no wall in it.
  from(-4)
  assert.ok(sees(-42, 0, 0) && sees(-42, 26, 0))
})

test('on the page with every project each one has its piece between the cliffs, with nothing before it', async () => {
  const shown = STOPS.filter((s) => s.size), { all } = await createCanyon([], () => {}), ray = new Raycaster()
  assert.deepEqual(shown.map((s) => s.part), projects.map((p) => `#${p.id}`))
  all.updateMatrixWorld()
  for (const { part, deep, side, spot } of shown) for (const x of [0, side * ASIDE]) {
    // From the middle of the canyon on a wide window, from right before the piece on a phone.
    const from = new Vector3(HERE.x + x, deep + 0.3, HERE.z), way = spot.clone().sub(from)
    ray.set(from, way.clone().normalize())
    ray.far = way.length() - 0.5
    assert.deepEqual(ray.intersectObject(all).map((hit) => hit.object.name), [], `${part} from ${x}`)
  }
})

test('a shape that goes before its paint never stands there alone, and waits for the plants close by', () => {
  const mesh = shapeFirst(new Mesh(new BoxGeometry(), gouache({ paint: '' }))), [under] = mesh.children
  // While the paint is still being built. The arrival wakes each look by itself.
  mesh.material.visible = false
  under.material.visible = true
  assert.equal(under.material.visible, false)
  mesh.material.visible = true
  assert.equal(under.material.visible, true)
  // Out of sight, and in a lighter shape.
  mesh.layers.set(31)
  mesh.geometry = new BoxGeometry(2)
  assert.deepEqual([under.layers.mask, under.geometry.uuid], [mesh.layers.mask, mesh.geometry.uuid])
  assert.ok(0 < under.renderOrder && under.renderOrder < mesh.renderOrder)
})
