// Gives everything that grows or lies in the bay its place.
import { Box3, FrontSide, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { drawn, publish, stamp, TURF } from './bed.js'
import { createCave, lip as caveLip } from './cave.js'
import { CORALS } from './corals.js'
import { afar, coarse, FAR, ground, plant, SMALL, view } from './crowds.js'
import { arch, burrow, darkenFeet, lawn, sand, stone, weathered } from './ground.js'
import { ledges, row } from './name.js'
import { among, KINDS, late, lumpy, rand, range, UP } from './species.js'
import {
  arches, BONES, BURROWS, cave, caveDark, chimneys, colliders, current, DEN, edge, EDGE, floor, inShip, mounds, NAME_Z, NOTES, pathX, random, rockiness, SECRETS,
  SHIP, ship, STATION, TEMPLE, VOLCANO, WIDE,
} from './world.js'

const { lerp, smoothstep } = MathUtils
const onSand = (tries) => {
  for (let i = 0; i < tries; i++) {
    const z = range(-16, 108) * WIDE
    const x = pathX(z) + (rand() < 0.5 ? -1 : 1) * range(3, 40 * WIDE)
    if (rockiness(x, z) < 0.2 && isFree(x, z)) return [x, z]
  }
  return null
}
const isFree = (x, z) => {
  if (Math.hypot(x, z + 3) < 11) return false
  const p = new Vector3(x, floor(x, z) + 1, z)
  return caveDark(p) === 0 && p.distanceTo(cave.mouth) > 11 && Math.hypot(x - SHIP.x, z - SHIP.z) > 18
}
const onRock = () => {
  const m = mounds[Math.floor(rand() * mounds.length)]
  const a = rand() * 6.28, d = Math.sqrt(rand()) * m.r * 0.98
  return [m.x + Math.cos(a) * d, m.z + Math.sin(a) * d]
}

// A free spot on the planks for something this wide, away from the hatches, the wheel and the rail.
function onDeck(out, room) {
  for (;;) {
    const z = range(-8, 14), y = ship.height(z), x = range(-1, 1) * (ship.half(y, z) - room)
    if (Math.abs(z - 7) > room + 0.3 && Math.hypot(x, z - 10) > room + 0.9 && ship.hatches.every(([a, b]) => Math.hypot(x - a, z - b) > room + 2.2) && ship.finds.every(([a, , b]) => Math.hypot(x - a, z - b) > room + 1)) return inShip(x, y, z, out)
  }
}

// The octopus keeps its doorstep clear, and nothing hides the statue, the pearl or the cleaning station.
const kept = (x, z) => Math.hypot(x - DEN.x, z - DEN.z) > 5.4 && Math.hypot(x - STATION.x, z - STATION.z) > 2.4 &&
  [[SECRETS.statue, 10], [SECRETS.pearl, 6]].every(([[a, b], r]) => Math.hypot(x - a, z - b) > r)

// The twelve corals of corals.js grow in beds of six, a tall one at the heart. Two beds hold all of them, and the first two lie where
// every visitor passes. Others follow the path, sit on the side of each rock that looks at it, and one of each grows on the wreck.
const BEDS = [['carnation', 'sun', 'bubbles', 'torch', 'folds', 'mushroom'], ['lace', 'hammer', 'chalice', 'firework', 'zoas', 'button']]
// These stand on turf.
const LAWN = ['grass', 'kelp', 'lettuce']
// What a shape covers seen from above, as discs [x, half its height, z, radius]: one around it all, or three in a row for what is flat.
function covers(g) {
  const p = g.attributes.position, { min, max } = new Box3().setFromBufferAttribute(p), c = min.clone().add(max).divideScalar(2), wide = max.x - c.x, deep = max.z - c.z
  if (deep < wide * 0.6) return [-0.62, 0, 0.62].map((k) => [c.x + k * wide, c.y, c.z, Math.hypot(wide * 0.38, deep)])
  let r = 0
  // Kelp sways far above its neighbours: only its foot counts.
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 3.3) r = Math.max(r, Math.hypot(p.getX(i) - c.x, p.getZ(i) - c.z))
  return [[c.x, c.y, c.z, r]]
}
// What of a shape must stand in the ground: of its lowest points, the outermost in each of eight directions.
function foot(g) {
  const p = g.attributes.position, low = Math.min(0, new Box3().setFromBufferAttribute(p).min.y + 0.05), ends = [], far = []
  for (let i = 0; i < p.count; i++) if (p.getY(i) < low) {
    const x = p.getX(i), z = p.getZ(i), k = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 8, r = Math.hypot(x, z)
    if (!(far[k] >= r)) { far[k] = r; ends[k] = new Vector3().fromBufferAttribute(p, i) }
  }
  return ends.filter(Boolean)
}
// Ground already given away, by square, so a new plant only looks at its neighbours.
function claims() {
  const SIDE = 2.5, squares = new Map(), low = (v) => Math.floor(v / SIDE)
  // The same ground in cells of half a unit, 1 where it is covered. Most places that are taken show it here at once.
  const SPAN = 640, covered = new Uint8Array(SPAN * SPAN), cell = (x, z) => (Math.floor(x * 2) + SPAN / 2) * SPAN + Math.floor(z * 2) + 100
  const clear = (key, x, z, r) => {
    const near = squares.get(key)
    if (near) for (const d of near) if ((x - d[0]) ** 2 + (z - d[1]) ** 2 < (r + d[2]) ** 2) return false
    return true
  }
  return {
    free([x, z, r]) {
      if (covered[cell(x, z)]) return false
      for (let i = low(x - r); i <= low(x + r); i++) for (let j = low(z - r); j <= low(z + r); j++) if (!clear(i * 1000 + j, x, z, r)) return false
      return true
    },
    take(d) {
      const [x, z, r] = d
      for (let i = Math.floor((x - r) * 2) / 2 + 0.25; i <= x + r; i += 0.5) for (let j = Math.floor((z - r) * 2) / 2 + 0.25; j <= z + r; j += 0.5) if (Math.hypot(i - x, j - z) < r) covered[cell(i, j)] = 1
      for (let i = low(x - r); i <= low(x + r); i++) for (let j = low(z - r); j <= low(z + r); j++) {
        const key = i * 1000 + j
        if (squares.has(key)) squares.get(key).push(d)
        else squares.set(key, [d])
      }
    },
  }
}
let garden = []
// What grows around the mouth of the cave, and how many. Few of the heavy ones: all of them are near the lens at once.
const MOUTH = Object.entries({ lace: 5, fan: 6, torch: 5, hammer: 3, sun: 5, anemone: 1, firework: 5, cloud: 6, carnation: 12, whips: 6, sponges: 8, folds: 12, zoas: 12, button: 12, mushroom: 13, crust: 30 })
function scatter(group) {
  const at = new Vector3(), q = new Quaternion(), tilt = new Quaternion(), normal = new Vector3(), slope = new Vector3(), m = new Matrix4(), scale = new Vector3(), spot = new Vector3(), aboard = ship.frame.clone().invert()
  const kinds = { ...KINDS, ...CORALS }, shapes = {}, prints = {}, body = {}, feet = {}, planted = {}, spots = []
  for (const [name, kind] of Object.entries(kinds)) {
    shapes[name] = kind.make(); prints[name] = covers(shapes[name]); feet[name] = foot(shapes[name]); planted[name] = []
    const { min, max } = new Box3().setFromBufferAttribute(shapes[name].attributes.position)
    body[name] = { tall: max.y - min.y, wide: prints[name][0][3] }
  }
  // Blades of grass may lean on their neighbours.
  prints.grass[0][3] *= 0.5
  // First everyone says where it would like to grow. may: which other places would do.
  const wishes = [], ask = (name, x, z, s, may, turn, more) => wishes.push({ name, x, z, s, may, turn, ...more })
  const open = (x, z) => isFree(x, z) && kept(x, z) && Math.abs(x - pathX(z)) > 2.6 && edge(x, z) < 1.05
  const hearts = []
  for (let z = 12, side = -1; z < 148; z += 5.5, side = -side) hearts.push([pathX(z) + side * range(4.6, 7), z])
  for (const k of mounds) {
    const a = Math.atan2(range(-0.8, 0.8), Math.sign(pathX(k.z) - k.x))
    hearts.push([k.x + Math.cos(a) * k.r * 0.72, k.z + Math.sin(a) * k.r * 0.72])
  }
  hearts.forEach(([hx, hz], k) => BEDS[k % 2].forEach((name, i) => {
    const a = i * 1.2566 + k + range(-0.3, 0.3), d = i ? 2.3 : 0
    ask(name, hx + Math.cos(a) * d, hz + Math.sin(a) * d, range(...CORALS[name].size), open, rand() * 6.28, { first: true })
  }))
  for (const name of BEDS.flat()) ask(name, 0, 0, range(...CORALS[name].size) * 0.85, null, rand() * 6.28, { first: true })
  for (const [name, kind] of Object.entries(KINDS)) {
    let patch = null
    for (let i = 0; i < kind.n; i++) {
      let place
      if (name === 'grass') {
        // Meadows: a new patch now and then, blades around it.
        if (i % 45 === 0 || !patch) patch = onSand(60) ?? [0, 20]
        const r = 3.6 * Math.sqrt(rand()), a = rand() * 6.28
        place = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else if (name === 'kelp') {
        if (i % 6 === 0 || !patch) patch = onSand(60) ?? [20, 20]
        place = [patch[0] + range(-3, 3), patch[1] + range(-3, 3)]
        if (Math.abs(place[0] - pathX(place[1])) < 4) place[0] += 6
      } else if (kind.patch) {
        // Drifts of one species, as colonies grow.
        const [many, wide] = kind.patch
        if (i % many === 0 || !patch) patch = !kind.sandy && rand() < 0.8 ? onRock() : onSand(30) ?? onRock()
        const r = wide * Math.sqrt(rand()), a = rand() * 6.28
        place = [patch[0] + Math.cos(a) * r, patch[1] + Math.sin(a) * r]
      } else place = rand() < 0.86 ? onRock() : onSand(30) ?? onRock()
      if (name !== 'grass' && name !== 'rubble') spots.push(...place)
      ask(name, ...place, range(...kind.size), open, rand() * 6.28)
    }
    // The wreck is a reef of its own: two in five on its deck, the rest around the hull and by the name.
    for (let i = 0; i < (kind.ship ?? 0); i++) {
      const s = range(...kind.size) * 0.85, side = rand() < 0.5 ? -1 : 1, turn = rand() * 6.28
      if (i % 5 < 2) ask(name, 0, 0, s, null, turn)
      else if (i % 5 === 4) ask(name, side * range(23, 30), NAME_Z + range(-11, 7), s, (x) => Math.abs(x) > 22.5, turn)
      else {
        inShip(side * range(7.4, 12), 0, range(-5, 17), at)
        ask(name, at.x, at.z, s, (x, z) => Math.abs(spot.set(x, SHIP.y, z).applyMatrix4(aboard).x) > 7 && ship.finds.length && Math.hypot(x - SHIP.x, z - SHIP.z) < 22, turn)
      }
    }
  }
  // The name is overgrown: on the shoulders of its letters, in their hollows and at their feet, never so tall that it hides the word.
  // What grows before a letter keeps clear of its face, or its tips would come out of the marble.
  const SMALL_ONES = ['cloud', 'anemone', 'crust', 'staghorn', 'sponges', 'lantern', 'brain', 'whips', 'bush', 'worms']
  for (let i = 0; i < 150; i++) {
    const name = SMALL_ONES[i % SMALL_ONES.length], s = among(0.32, 0.72), p = ledges[Math.floor(late() * ledges.length)]
    if (i % 3) ask(name, 0, 0, s, null, late() * 6.28, { on: p })
    else ask(name, p.x + among(-1, 1), p.z + among(-2.6, 2.6), s * 0.8, (x, z) => Math.abs(z - p.z) > 1.3 && Math.abs(z - p.z) < 3 && Math.abs(row(x) - z - 1.55) > 0.6, late() * 6.28)
  }

  // Of a dozen places, the one farthest from anything already growing.
  const barest = (free) => {
    let best, room = -1
    for (let n = 0; n < 12;) {
      const x = among(-0.9, 0.9) * EDGE.rx, z = EDGE.z + among(-0.9, 0.9) * EDGE.rz
      if (edge(x, z) > 0.9 || !free(x, z)) continue
      n++
      let near = Infinity
      for (let i = 0; i < spots.length; i += 2) {
        const dx = spots[i] - x, dz = spots[i + 1] - z, d = dx * dx + dz * dz
        // Already closer than the best place so far: no need to look further.
        if (d < near && (near = d) <= room) break
      }
      if (near > room) { room = near; best = [x, z] }
    }
    return best
  }
  const shallow = (x, z) => z < 172 && open(x, z)
  // The name, the chests, the writing, the temple and the bones stay in plain sight.
  const abyss = (x, z) => z > 158 && isFree(x, z) && kept(x, z) && edge(x, z) < 1 && !(Math.abs(x) < 26 && z > 194 && z < 230) && !(Math.abs(x - SECRETS.okuyama[0]) < 17 && Math.abs(z - SECRETS.okuyama[1]) < 10) &&
    Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) > 11 && !(Math.abs(x - BONES[0]) < 11 && Math.abs(z - BONES[1]) < 4.5)
  const lip = (x, z) => edge(x, z) < 1.06 && edge(x, z) > 0.88 && z < 205
  const along = () => { const a = among(0, 6.28), k = among(0.93, 1.05); return [Math.cos(a) * EDGE.rx * k, EDGE.z + Math.sin(a) * EDGE.rz * k] }
  for (const [zone, free] of [['rim', shallow], ['deep', abyss], ['brink', lip]]) for (const [name, kind] of Object.entries(KINDS)) {
    const [many, wide] = name === 'grass' ? [28, 3.4] : name === 'kelp' ? [6, 3] : kind.patch ?? [2, 2.4]
    let patch
    for (let i = 0; i < (kind[zone] ?? 0); i++) {
      if (i % many === 0) {
        const c = kind.warm && chimneys[Math.floor(late() * chimneys.length)]
        patch = c ? [c.x, c.z] : zone === 'brink' ? along() : barest(free)
      }
      const a = late() * 6.28, r = wide * Math.sqrt(late()), x = patch[0] + Math.cos(a) * r, z = patch[1] + Math.sin(a) * r
      ask(name, x, z, among(...kind.size), free, late() * 6.28)
      if (name !== 'grass' && name !== 'rubble') spots.push(x, z)
    }
  }

  // Then each one gets ground of its own, so none stands on another: the twelve and the big ones choose first, and whoever finds its
  // place taken moves to the nearest that is free, or grows smaller, or not at all. Grass fills what is left.
  const { free, take } = claims(), AIR = 0.05
  for (const { c, r, small } of colliders) if (!small && Math.abs(c.y - floor(c.x, c.z)) < r + 1) take([c.x, c.z, r * 0.85])
  // The broken bow lies among them.
  for (let z = 0; z < 8.5; z += 1.2) { at.set(0, 1, z).applyMatrix4(ship.bow); take([at.x, at.z, 4.6 * Math.sqrt(1 - (z / 9.5) ** 2)]) }
  // So do the bones of the whale.
  for (let x = -10; x < 13; x += 2) take([BONES[0] + x, BONES[1], 4])
  // And nothing grows on the volcano.
  take([VOLCANO.x, VOLCANO.z, VOLCANO.wide])
  // Nothing hides a bottle with a message, nor stands before a moray.
  for (const [, x, z] of NOTES) take([x, z, 1.3])
  for (const { at: { x, z }, yaw } of BURROWS) take([x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8, 0.9])
  garden = []
  const size = ({ name, s, first }) => (first ? 1000 : name === 'grass' ? -1000 : 0) + prints[name][0][3] * s
  // Seen from above once it leans with the ground: its middle moves, and its height shows a little.
  const discs = (name, s, lean) => prints[name].map(([x, y, z, r]) => { at.set(x, y, z).applyMatrix4(m); return [at.x, at.z, r * s + y * s * lean + AIR] })
  const around = Array.from({ length: 110 }, (_, k) => [Math.cos(k * 2.4) * Math.sqrt(k), Math.sin(k * 2.4) * Math.sqrt(k)])
  const settle = ({ name, x, z, may, turn, on }, s) => {
    const step = Math.max(0.4, prints[name][0][3] * s * 0.55), wide = [x, z, prints[name].length > 1 ? 0.3 : prints[name][0][3] * s * 0.9]
    for (let k = 0; k < (name === 'grass' ? 24 : 110); k++) {
      if (may) {
        // A rough look first, because the slope of the ground takes longer to find out.
        wide[0] = x + around[k][0] * step; wide[1] = z + around[k][1] * step
        if (!free(wide) || !may(wide[0], wide[1])) continue
        spot.set(wide[0], 0, wide[1])
        normal.set(floor(spot.x - 0.5, spot.z) - floor(spot.x + 0.5, spot.z), 1, floor(spot.x, spot.z - 0.5) - floor(spot.x, spot.z + 0.5)).normalize().lerp(UP, name === 'kelp' ? 1 : 0.45).normalize()
        spot.y = floor(spot.x, spot.z) - 0.06
      } else { on ? spot.copy(on) : onDeck(spot, prints[name][0][3] * s); normal.copy(UP) }
      m.compose(spot, q.setFromAxisAngle(UP, turn).premultiply(tilt.setFromUnitVectors(UP, normal)), scale.setScalar(s))
      const ground = discs(name, s, Math.hypot(normal.x, normal.z))
      if (ground.every(free)) return ground
      if (on) return null
    }
    return null
  }
  // How far the foot of the last one hangs over the ground, or, if it is less than nothing, how deep it stands.
  const hangs = (name) => Math.max(...feet[name].map((p) => at.copy(p).applyMatrix4(m).y - drawn(at.x, at.z)))
  for (const wish of wishes.sort((a, b) => size(b) - size(a))) {
    const { name, first, may, turn } = wish, kind = kinds[name], least = kind.size[0] * 0.75
    let { s } = wish, ground = settle(wish, s)
    while (!ground && s > least) ground = settle(wish, s = Math.max(least, s * 0.72))
    if (!ground) continue
    if (name !== 'grass') ground.forEach(take)
    // On a slope one side of a wide plant would hang in the air and the other lie in the ground: it leans all the way instead. Then each
    // goes as deep as it still has to, for near the lens the relief of the ground dips a little, see groundAt() in bed.js. What is flat
    // goes no deeper than that, or it would be gone.
    if (may) {
      const { tall, wide } = body[name], deep = Math.min(0.08, tall * s * 0.2)
      if (tall < wide * 1.2) {
        const { x, z } = spot, r = Math.max(0.5, wide * s * 0.7)
        slope.set(drawn(x - r, z) - drawn(x + r, z), 2 * r, drawn(x, z - r) - drawn(x, z + r)).normalize()
        m.compose(spot, q.setFromAxisAngle(UP, turn).premultiply(tilt.setFromUnitVectors(UP, slope)), scale)
      }
      const more = hangs(name) + deep
      // Over the brink there is no ground to stand in.
      if (more > 0.7) continue
      if (more > 0 || tall < wide * 0.9) m.setPosition(spot.setY(spot.y - more))
    }
    planted[name].push(m.clone())
    if (first) garden.push({ at: spot.clone(), s })
    if (LAWN.includes(name)) stamp(TURF, spot, 2.6, (a, _, b) => 1 - smoothstep(Math.hypot(a - spot.x, b - spot.z), 0.4, 2.6))
    if (kind.solid && may) colliders.push({ c: spot.clone().setY(spot.y + kind.solid[0] * s), r: kind.solid[1] * s, small: true })
  }
  // The mouth of the cave wears a garden of its own, up its sides and over the top. With a dice of its own, so nothing else moves.
  const own = random(73), ring = [], front = new Vector3(-cave.dx, 0, -cave.dz)
  for (const [name, many] of MOUTH) for (let i = 0; i < many; i++) {
    const s = lerp(...kinds[name].size, own()) * 0.75, r = prints[name][0][3] * s
    for (let tries = 0; tries < 40; tries++) {
      const fan = name === 'fan' || name === 'lace', { at: root, up, out } = caveLip(own() * (fan ? 0.2 : 0.95), lerp(0.12, 3.02, own()))
      if (ring.some((o) => o.root.distanceTo(root) < (o.r + r) * 0.6)) continue
      ring.push({ root, r })
      q.setFromUnitVectors(UP, up).multiply(tilt.setFromAxisAngle(UP, own() * 6.28))
      // Fans crown the rock and show their face to whoever arrives.
      if (fan) { up.lerp(out, 0.6).normalize(); at.crossVectors(up, front).normalize(); q.setFromRotationMatrix(m.makeBasis(at, up, spot.crossVectors(at, up))) }
      planted[name].push(m.compose(root, q, scale.setScalar(s)).clone())
      break
    }
  }
  for (const [name, kind] of Object.entries(kinds)) {
    const mesh = Object.assign(new InstancedMesh(shapes[name], kind.paint(), planted[name].length), { name, frustumCulled: false })
    planted[name].forEach((place, i) => mesh.setMatrixAt(i, place))
    if (!kind.leafy) mesh.material.side = FrontSide
    mesh.geometry.computeBoundingSphere()
    let far = null
    if (kind.far) {
      far = afar(mesh, kind.far.call ? kind.far(mesh.geometry) : coarse(mesh.geometry, kind.far))
      group.add(far)
    }
    plant(mesh, mesh.geometry.boundingSphere, { far, near: kind.near ?? (kind.light ? SMALL : FAR), reach: kind.reach ?? (kind.light ? 90 : 120), light: kind.light })
    group.add(mesh)
  }
}

export function createReef() {
  const group = new Group()
  const rock = stone()
  const floorTiles = sand(), grotto = createCave()
  view.walls = grotto[0]
  floorTiles.name = 'sand'
  group.add(floorTiles, ...grotto)
  for (const mesh of grotto) { mesh.geometry.computeBoundingSphere(); ground.push({ mesh, ball: mesh.geometry.boundingSphere }) }
  for (const [x, z, R, turn] of [[...arches[0], 6, 0.2], [...arches[1], 8, -0.3], [...arches[2], 6, 1]]) {
    const m = new Mesh(arch(R), rock)
    m.position.set(x, floor(x, z) - 0.8, z)
    m.rotation.y = turn
    weathered(m, 0.3)
    group.add(m)
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI
      colliders.push({ c: m.localToWorld(new Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)), r: 1.6 + 0.45 * Math.cos(a) ** 6 })
    }
  }
  for (let i = 0; i < 16; i++) {
    const spot = onSand(80)
    const r = range(0.8, 2.4)
    if (!spot || Math.abs(spot[0] - pathX(spot[1])) < r + 3 || current.getPoint(0.5).distanceTo(new Vector3(spot[0], 0, spot[1])) < 4) continue
    const m = new Mesh(lumpy(new IcosahedronGeometry(r, 9), r * 0.13), rock)
    m.position.set(spot[0], floor(...spot) + r * 0.25, spot[1])
    weathered(m, r * 0.12)
    group.add(m)
    colliders.push({ c: m.position, r })
  }
  BURROWS.forEach(({ at, yaw }, i) => {
    const m = new Mesh(burrow(i * 1.9), rock)
    m.rotation.set(-0.26, yaw, 0, 'YXZ')
    m.position.copy(at).y += 0.8
    m.name = 'burrow'
    weathered(m, 0.1)
    group.add(m)
    colliders.push({ c: m.localToWorld(new Vector3(0, 0, -1.05)), r: 1.4 })
  })
  scatter(group)
  darkenFeet(garden)
  publish()
  return group.add(lawn())
}
