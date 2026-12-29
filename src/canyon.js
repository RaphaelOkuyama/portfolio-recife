// The canyon one dives into on the page with every project, see descent.js: two cliffs, a ledge on them for each project, the sand at the
// bottom, and what grows on all of it. It stands past the rim of the bay, where the picture of the shadows still reaches.
import { Box3, BufferGeometry, FrontSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Sphere, Vector3 } from 'three'
import { CORALS } from './corals.js'
import { afar, coarse, FAR, plant, SMALL } from './crowds.js'
import { gouache, SOFT, tones } from './gouache.js'
import { stone, weathered } from './ground.js'
import { build, V } from './shapes.js'
import { KINDS, UP } from './species.js'
import { random } from './world.js'

const { lerp, smoothstep } = MathUtils
// Where the lens hangs, how far in front of it the projects are, how far to each side, and the height of the crest and of the sand.
export const HERE = V(-74, 0, -22), AWAY = 6.2, ASIDE = 2.6
// One stop of the lens for each part of the page: how deep it is there, and what stands beside the words. side: -1 left, 1 right. size: how
// large it is shown. up: how high over its ledge the lens stops. rise: how much higher than that its own middle is put, because it was not
// made around it. low: how far down from there it is worth seeing. nod: how far it leans toward the lens.
export const STOPS = [
  { part: '.banner', deep: 9.4 },
  { part: '#imacardios', deep: 2.2, side: 1, size: 0.82, up: 1.75, low: 1.2 },
  { part: '#dungeon', deep: -4, side: -1, size: 0.5, up: 0.75, low: 0.85 },
  { part: '#predictiq', deep: -10.2, side: 1, size: 0.62, up: 1.2, rise: 0.05, low: 0.8 },
  { part: '#aether', deep: -16.4, side: -1, size: 0.85, up: 1.5, rise: 0.3, low: 0.85 },
  { part: '#apartamento', deep: -22.6, side: 1, size: 0.95, up: 1.5, rise: 0.8, low: 0.9, nod: 0.5 },
  { part: '#habilidades', deep: -28.6, side: 1 },
  { part: '#sobre', deep: -33.4, side: -1 },
  { part: '#contatos', deep: -39.9, side: 1 },
]
for (const s of STOPS) s.spot = V(HERE.x + (s.side ?? 0) * ASIDE, s.deep + (s.rise ?? 0), HERE.z - AWAY)
// Where the lens may hang to see them: in the middle, or right before one of them where the window is narrow.
const LENSES = [0, -ASIDE, ASIDE]
const CREST = 7.6, SAND = -42.4, FROM = 3, TO = -46

// Half the width of the canyon this far behind (-) or before the lens. It opens with the distance, so there is always blue to look into.
const wide = (z) => 4.5 + 0.3 * Math.max(0, -z - 7) + 0.25 * Math.max(0, z + 2)
const lump = (x, y, z) => Math.sin(x * 0.55 + 1.3 * Math.sin(z * 0.31)) * Math.cos(y * 0.47 + 0.9 * Math.sin(x * 0.4)) * 0.62 + Math.sin(z * 0.93 + x * 0.7 + y * 0.6 + 2 * Math.sin(y * 0.23)) * 0.3
  + Math.sin(x * 2.3 + z * 1.7) * Math.sin(y * 1.9 - z * 1.3 + x) * 0.13

// One cliff. side: -1 left, 1 right. ledges: the height of the top of each, how far it reaches, and its middle and half its length along the
// cliff. From the reef on top over the crest and down, a row of points for each level, and on every ledge a few more to walk out on it.
function cliff(side, ledges) {
  const rows = [], COLUMNS = 92
  for (let i = 0; i <= 12; i++) { const out = 15 * (1 - i / 12) ** 1.8; rows.push({ out: out + 1, y: CREST + 0.7 * Math.sin(i * 0.7) * (1 - i / 12) - 0.5 * Math.exp(-out * 1.6) }) }
  for (let y = CREST - 0.7; y > SAND - 2; y -= 0.34) {
    const ledge = ledges.find((l) => y < l.top + 0.35 && y > l.top - 0.35)
    if (!ledge) rows.push({ y })
    else if (!ledge.done) for (let t = 0; t <= 1; t += 1 / 7) rows.push({ y, ledge: Object.assign(ledge, { done: true }), t })
  }
  const pos = [], index = []
  // Its edge is round.
  rows.forEach(({ y: high, out = Math.max(0, 1 - (CREST - high) / 2.6) ** 2, ledge: on, t }, i) => {
    for (let j = 0; j <= COLUMNS; j++) {
      const z = FROM + (TO - FROM) * (j / COLUMNS) ** 1.55
      let y = high, reach = -out
      for (const l of ledges) {
        const g = Math.max(0, 1 - ((z - l.z) / l.long) ** 2) ** 2, under = l.top - 0.35 - high
        // Flat on top with a rounded lip, and below it slopes back into the rock.
        if (l === on) { y = lerp(l.top + 0.35 - 0.7 * t, l.top + 0.1 * (1 - t) - 0.3 * smoothstep(t, 0.75, 1) ** 2, Math.min(1, g * 4)); reach += l.reach * g * t }
        else if (under > 0) reach += l.reach * g * (1.03 - smoothstep(under, 0, 2.7))
      }
      pos.push(HERE.x + side * (wide(z) - reach), y, HERE.z + z)
      if (i && j) { const a = i * (COLUMNS + 1) + j, b = a - COLUMNS - 1; index.push(...(side < 0 ? [a, b, b - 1, a, b - 1, a - 1] : [a, b - 1, b, a, a - 1, b - 1])) }
    }
  })
  const g = build(pos, new Float32Array(pos.length / 3), index), mesh = new Mesh(g), { position: p, normal: n } = g.attributes
  // Bumps all over, but only small ones where things stand.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = lump(x, y, z) * (1 - 0.8 * smoothstep(n.getY(i), 0.3, 0.8))
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k)
  }
  g.computeVertexNormals()
  weathered(mesh, 0.17)
  return { g, across: COLUMNS + 1, down: rows.length }
}

// Splits it by height, sharing the points, so only what is in sight is drawn.
function slabs({ g, across, down }, look) {
  const list = [], TALL = 17, order = g.index.array, line = (across - 1) * 6, p = V()
  for (let row = 0; row < down - 1; row += TALL) {
    const slab = new BufferGeometry(), index = order.slice(row * line, (row + TALL) * line), box = new Box3()
    Object.assign(slab.attributes, g.attributes)
    slab.setIndex([...index])
    for (const i of index) box.expandByPoint(p.fromBufferAttribute(g.attributes.position, i))
    slab.boundingSphere = box.getBoundingSphere(new Sphere())
    list.push(Object.assign(new Mesh(slab, look), { name: 'cliff' }))
  }
  return list
}

export const swell = (x, z) => SAND + 0.35 * Math.sin(x * 0.4 + z * 0.23) + 0.25 * Math.sin(z * 0.61 - x * 0.27) + 0.16 * Math.sin(x * 0.9 + 1.7 * Math.sin(z * 0.5))
function bottom() {
  const N = 70, pos = [], index = []
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const k = (i / N) * 2 - 1, x = HERE.x + 26 * k * Math.abs(k) ** 0.4, z = HERE.z + FROM + (TO - FROM) * (j / N) ** 1.6
    pos.push(x, swell(x, z), z)
    if (i && j) { const a = i * (N + 1) + j, b = a - N - 1; index.push(a, b, b - 1, a, b - 1, a - 1) }
  }
  return Object.assign(new Mesh(build(pos, new Float32Array(pos.length / 3), index), gouache({
    side: FrontSide, head: SOFT, fixed: { uTone: tones('sand') },
    paint: /* glsl */ `
      float ripple = sin(vWorld.z * 7.0 + 2.6 * noise(vWorld * vec3(0.7, 0.0, 0.5)) + vWorld.x * 1.1), grain = noise(vWorld * 21.0);
      light = light * 0.62 + ripple * 0.1 + (grain - 0.5) * 0.16 + web * 0.3;
      col = soft3(uTone, light) * (0.92 + 0.12 * noise(vWorld * 1.3));
      glow = sparks(vWorld * 1.9, vWorld) + (uGlow > 0.7 ? colonies(vWorld * 0.9) * NIGHT * 0.5 : vec3(0.0));
    `,
  })), { name: 'bottom' })
}

// What grows where: down to which depth, on what looks up and on what hangs on the walls. The first ones of a list come more often.
const GROWS = [
  [2.5, ['sun', 'torch', 'folds', 'hammer', 'staghorn', 'table', 'carnation', 'firework', 'chalice', 'bubbles', 'zoas'], ['fan', 'lace', 'carnation', 'whips', 'chalice']],
  [-12.5, ['carnation', 'torch', 'sun', 'lace', 'firework', 'bubbles', 'hammer', 'whips', 'folds', 'zoas'], ['lace', 'fan', 'whips', 'carnation', 'sun']],
  [-25, ['torch', 'carnation', 'lantern', 'whips', 'lace', 'bubbles', 'chalice'], ['lace', 'fan', 'whips', 'carnation']],
  [-60, ['lantern', 'torch', 'firework', 'lantern', 'bubbles', 'carnation'], ['lace', 'lantern', 'carnation']],
]
// shown: what has to stay in sight, as its middle, how far it reaches around that and how far down.
async function garden(cliffs, sand, shown, breathe) {
  const dice = random(41), kinds = { ...KINDS, ...CORALS }, names = [...new Set(GROWS.flatMap(([, up, out]) => [...up, ...out]))], planted = Object.fromEntries(names.map((n) => [n, []]))
  const shapes = {}, size = {}
  for (const n of names) {
    const { min, max } = new Box3().setFromBufferAttribute((shapes[n] = kinds[n].make()).attributes.position)
    size[n] = { r: Math.max(max.x - min.x, max.z - min.z) / 2, tall: max.y }
    await breathe()
  }
  const at = V(), n = V(), up = V(), front = V(0, 0, 1), side = V(), q = new Quaternion(), turn = new Quaternion(), m = new Matrix4(), scale = V(), taken = []
  // How tall something this wide may be at this point without hiding any of it.
  const room = (wide) => Math.min(...shown.flatMap(({ at: { x, y, z }, r, low }) => {
    const f = (at.z - HERE.z) / (z - HERE.z)
    if (f > 1.25 || Math.abs(at.y - y) > 4) return []
    const near = LENSES.some((l) => Math.abs(at.x - HERE.x - lerp(l, x - HERE.x, f)) < r * Math.min(1, f) + wide)
    return near ? [lerp(0.4, -low, Math.min(1, f)) + y - at.y] : []
  }))
  const sow = (g, floor) => {
    const { position: p, normal } = g.attributes, order = [...Array(p.count).keys()]
    for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(dice() * (i + 1)); [order[i], order[k]] = [order[k], order[i]] }
    for (const i of order) {
      at.fromBufferAttribute(p, i)
      n.fromBufferAttribute(normal, i)
      const z = at.z - HERE.z, lies = n.y > 0.72
      // Neither behind the lens nor lost in the haze, nor where the rock hangs over.
      if (z > -2.6 || z < -26 || n.y < -0.25 || (!floor && at.y < SAND + 0.4)) continue
      // Thick on the ledges and on the crest, loose on the walls and on the sand.
      const much = floor ? 0.16 : lies ? 0.75 : 0.1
      if (dice() > much * (z < -16 ? 0.55 : 1)) continue
      const [, ups, outs] = GROWS.find(([deep]) => at.y > deep), list = lies ? ups : outs, name = list[Math.floor(dice() ** 1.35 * list.length)], kind = kinds[name]
      // Smaller right before the lens, where they would fill the window.
      let s = lerp(...kind.size, dice()) * (lies ? 0.62 : 0.72) * (z > -4.6 ? 0.7 : 1)
      // What hangs on a wall reaches out instead of up, so there it is all or nothing.
      const most = room(lies ? size[name].r * s : size[name].tall * s)
      if (most < Infinity) { s = lies ? Math.min(s, most / size[name].tall) : 0; if (s < 0.24) continue }
      const r = size[name].r * s
      if (taken.some((o) => o.at.distanceToSquared(at) < ((o.r + r) * (lies ? 0.72 : 1.1)) ** 2)) continue
      taken.push({ at: at.clone(), r })
      if (kind.leafy && name !== 'chalice') {
        // Fans show their face to the lens.
        up.copy(lies ? UP : n).lerp(UP, 0.4).normalize()
        side.crossVectors(up, front).normalize().applyAxisAngle(up, (dice() - 0.5) * 0.9)
        q.setFromRotationMatrix(m.makeBasis(side, up, scale.crossVectors(side, up)))
      } else q.setFromUnitVectors(UP, up.copy(n).lerp(UP, lies ? 0.6 : 0.25).normalize()).multiply(turn.setFromAxisAngle(UP, dice() * 6.28))
      planted[name].push(m.compose(at.addScaledVector(n, -0.07), q, scale.setScalar(s)).clone())
    }
  }
  for (const { g } of cliffs) { sow(g, false); await breathe() }
  sow(sand, true)
  const plants = []
  for (const name of names) {
    if (!planted[name].length) continue
    const kind = kinds[name], mesh = Object.assign(new InstancedMesh(shapes[name], kind.paint(), planted[name].length), { name, frustumCulled: false })
    planted[name].forEach((place, i) => mesh.setMatrixAt(i, place))
    if (!kind.leafy) mesh.material.side = FrontSide
    mesh.geometry.computeBoundingSphere()
    const far = kind.far ? afar(mesh, kind.far.call ? kind.far(mesh.geometry) : coarse(mesh.geometry, kind.far)) : null
    plant(mesh, mesh.geometry.boundingSphere, { far, near: Math.min(kind.near ?? (kind.light ? SMALL : FAR), 9), reach: 60, light: false })
    plants.push(mesh, ...(far ? [far] : []))
    await breathe()
  }
  return plants
}

// more: what else has to stay in sight, see garden(). breathe: lets the page answer between two pieces of work.
export async function createCanyon(more, breathe) {
  const look = stone(), cliffs = [], shown = STOPS.filter((s) => s.size)
  for (const side of [-1, 1]) {
    const own = shown.filter((s) => s.side === side).map(({ deep, up }) => ({ top: deep - up, reach: 3.1, z: -AWAY - 0.2, long: 5.4 })).sort((a, b) => b.top - a.top)
    // Halfway from one to the next a smaller one, farther back.
    const between = own.slice(1).map((l, i) => ({ top: (l.top + own[i].top) / 2 + 0.7, reach: 1.5, z: -11.5, long: 5 }))
    cliffs.push(cliff(side, [...own, ...between].sort((a, b) => b.top - a.top)))
    await breathe()
  }
  const sand = bottom(), rock = cliffs.flatMap((c) => slabs(c, look))
  const plants = await garden(cliffs, sand.geometry, [...shown.map(({ spot, deep, low }) => ({ at: V(spot.x, deep, spot.z), r: 1.35, low })), ...more], breathe)
  // After all that stands before them, so no point of them is painted in vain.
  for (const mesh of [sand, ...rock]) mesh.renderOrder = 1
  return { rock, sand, plants, all: new Group().add(...rock, sand, ...plants) }
}

