// Draws only what is in sight, and what is far away in a lighter shape.
import { Box3, BufferAttribute, BufferGeometry, Float32BufferAttribute, Frustum, InstancedMesh, MathUtils, Matrix4, Quaternion, Sphere, Vector3 } from 'three'
import { skylight } from './cave.js'
import { shared } from './gouache.js'
import { build } from './shapes.js'
import { cave, caveDark } from './world.js'

// The same piece with far fewer triangles: points that share a small cube become one.
export function coarse(g, cell) {
  const p = g.attributes.position, grow = g.attributes.aGrow, mark = g.attributes.aMark, ids = new Map(), sum = [], index = []
  const at = Array.from({ length: p.count }, (_, i) => {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = (Math.round(x / cell) * 1024 + Math.round(y / cell)) * 1024 + Math.round(z / cell)
    if (!ids.has(key)) { ids.set(key, sum.length); sum.push([0, 0, 0, 0, 0, 0, 0]) }
    const s = sum[ids.get(key)]
    s[0] += x; s[1] += y; s[2] += z; s[3] += grow.getX(i); s[4]++
    if (mark) { s[5] += mark.getX(i); s[6] += mark.getY(i) }
    return ids.get(key)
  })
  for (let i = 0; i < (g.groups[0] ?? g.index).count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at[g.index.getX(i + k)])
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  const light = build(sum.flatMap((s) => [s[0] / s[4], s[1] / s[4], s[2] / s[4]]), sum.map((s) => s[3] / s[4]), index)
  return mark ? light.setAttribute('aMark', new Float32BufferAttribute(sum.flatMap((s) => [s[5] / s[4], s[6] / s[4]]), 2)) : light
}

// Another shape of the same points.
export const share = (g, index) => { const light = new BufferGeometry(); Object.assign(light.attributes, g.attributes); return light.setIndex(index) }
// Of a sweep whose points begin at this one, these of its rings and every other side, beginning with the second.
export const halved = (at, sides, rings) => rings.slice(1).flatMap((ring, k) => Array.from({ length: sides / 2 }, (_, j) => {
  const a = at + rings[k] * sides + j * 2 + 1, b = at + rings[k] * sides + ((j * 2 + 3) % sides), up = (ring - rings[k]) * sides
  return [a, b, a + up, b, b + up, a + up]
}).flat())
// Blades from afar: no fold down the middle, and bent only at these of their rings. end: where the blades end and something else begins.
export function flat(g, rings, kept, end = g.attributes.position.count) {
  const index = []
  for (let at = 0; at < end; at += rings * 3) for (let i = 1; i < kept.length; i++) {
    const a = at + kept[i - 1] * 3, b = at + kept[i] * 3
    index.push(a, a + 2, b, a + 2, b + 2, b)
  }
  return share(g, index)
}

// Draws only the plants in sight. Far ones use a lighter shape and shrink into the fog instead of popping.
const plants = []
// Every piece of the floor and of the cave, with the ball around it.
export const ground = []
const frustum = new Frustum(), sight = new Matrix4(), one = new Matrix4(), ball = new Sphere(), box = new Box3()
// The six faces of what the lens sees as plain numbers, x, y, z and constant of each, because they are asked about thousands of times a frame.
const faces = new Float64Array(24)
// Where the lighter shape takes over, sooner for small things, and where the haze hides the sand.
export const FAR = 32, SMALL = 20
const HAZE = 170, LOST = 130
// Where what has a folded shape puts it on, on a screen of 1080 lines. There the two lie less than half a point apart, in the mean.
const FOLDED = 14, HALF = 0.0005
let folds = FOLDED
const TURN = 0.06 // how far the lens may turn before the list is made again
const was = { at: new Vector3(Infinity), turn: new Quaternion(), zoom: 0, detail: 0 }
// From deep inside the cave the reef only shows through its mouth and the crack in its ceiling. way, half: where each opens, seen from the lens.
const HOLES = [[cave.mouth, cave.radius + 2.5], [skylight, 3]].map(([at, r]) => ({ at, r, way: new Vector3(), half: 0 }))
let buried = false
function walled(x, y, z, r) {
  if (!buried) return false
  const a = x - cave.mouth.x, b = z - cave.mouth.z, along = a * cave.dx + b * cave.dz, l = was.at
  if (along > -r - 3 && along < cave.length + r + 3 && Math.hypot(a * cave.dz - b * cave.dx, y - cave.mouth.y) < cave.radius + r) return false
  const d = Math.hypot(x - l.x, y - l.y, z - l.z), wide = Math.asin(Math.min(1, r / d))
  return !HOLES.some(({ way, half }) => Math.acos(MathUtils.clamp(((x - l.x) * way.x + (y - l.y) * way.y + (z - l.z) * way.z) / d, -1, 1)) < half + wide)
}
// For what moves: where the lens is and whether it sees this ball. Each mover is called again whenever the lens has moved. walls: those of the cave.
export const view = {
  at: was.at, movers: [], walls: null,
  sees(x, y, z, r) {
    for (let k = 0; k < 24; k += 4) if (faces[k] * x + faces[k + 1] * y + faces[k + 2] * z + faces[k + 3] <= -r - 1) return false
    return !walled(x, y, z, r)
  },
}
// landmarks: groups of single things far apart, which drown in the haze as the sand does.
export function cullPlants(camera, detail, landmarks = []) {
  camera.updateMatrixWorld()
  // The list has some room around the view, so it holds until the lens has moved or turned through it.
  const zoom = camera.projectionMatrix.elements[5]
  folds = FOLDED * detail * shared.uScale.value / 1080
  if (camera.position.distanceTo(was.at) < 0.8 && camera.quaternion.angleTo(was.turn) < TURN - 0.005 && Math.abs(zoom - was.zoom) < 0.01 && was.detail === detail) return
  was.at.copy(camera.position)
  was.turn.copy(camera.quaternion)
  Object.assign(was, { zoom, detail })
  buried = caveDark(was.at) > 0.2
  // Its walls come first there, so what they hide costs nothing.
  if (view.walls) view.walls.renderOrder = buried ? -2 : 0
  for (const h of HOLES) { h.half = Math.asin(Math.min(1, h.r / h.way.copy(h.at).sub(was.at).length())); h.way.normalize() }
  frustum.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  frustum.planes.forEach(({ normal, constant }, i) => faces.set([normal.x, normal.y, normal.z, constant], i * 4))
  const { x, y, z } = camera.position
  // Beyond the haze the sand has the colour of the water.
  for (const { mesh, ball: b } of ground) mesh.visible = b.distanceToPoint(camera.position) < HAZE && !walled(b.center.x, b.center.y, b.center.z, b.radius)
  // By layer, because some of them are shown and hidden for reasons of their own.
  for (const group of landmarks) group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return
    const { shapes, lost = LOST } = o.userData, whole = shapes?.[0] ?? o.geometry
    if (!whole.boundingBox) whole.computeBoundingBox()
    const d = box.copy(whole.boundingBox).applyMatrix4(o.matrixWorld).distanceToPoint(camera.position), { center: c, radius } = box.getBoundingSphere(ball)
    o.layers.set(d < lost && !walled(c.x, c.y, c.z, radius) ? 0 : 31)
    wear(o, d)
  })
  for (const { mesh, far, all, balls, near: swap = folds, reach, light, kept } of plants) {
    // On the weakest devices every other blade only stands near the lens.
    const whole = reach * detail, odd = light && detail < 0.7 ? whole * 0.4 : whole
    const crowd = (mesh) => ({ mesh, out: mesh.instanceMatrix.array, path: kept && mesh.geometry.attributes.aPath, n: 0, d: whole }), near = crowd(mesh), distant = far && crowd(far)
    search: for (let i = 0; i < balls.length / 4; i++) {
      const end = i % 2 ? odd : whole
      const bx = balls[i * 4], by = balls[i * 4 + 1], bz = balls[i * 4 + 2], r = balls[i * 4 + 3]
      if (!r) continue
      const dx = bx - x, dy = by - y, dz = bz - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d >= end) continue
      const room = -r - 0.9 - d * TURN
      for (let k = 0; k < 24; k += 4) if (faces[k] * bx + faces[k + 1] * by + faces[k + 2] * bz + faces[k + 3] < room) continue search
      if (walled(bx, by, bz, r)) continue
      const to = distant && d > swap ? distant : near, out = to.out, a = i * 16, b = to.n++ * 16, grown = Math.min(1, (end - d) / (end * 0.2))
      if (d < to.d) to.d = d
      for (let k = 0; k < 12; k++) out[b + k] = all[a + k] * grown
      for (let k = 12; k < 16; k++) out[b + k] = all[a + k]
      if (kept) for (let k = 0; k < 4; k++) to.path.array[b / 4 + k] = kept[i * 4 + k]
    }
    for (const to of [near, distant]) {
      if (!to) continue
      to.mesh.count = to.n
      to.mesh.visible = to.n > 0
      to.mesh.userData.near = to.d
      to.mesh.instanceMatrix.clearUpdateRanges()
      to.mesh.instanceMatrix.addUpdateRange(0, to.n * 16)
      to.mesh.instanceMatrix.needsUpdate = true
      if (kept) to.path.needsUpdate = true
    }
  }
  for (const look of view.movers) look()
}
export function plant(mesh, whole, rest) {
  const all = mesh.instanceMatrix.array.slice()
  // Nothing here moves, so where each one is gets worked out once.
  const balls = new Float32Array(all.length / 4)
  for (let i = 0; i < all.length; i += 16) {
    ball.copy(whole).applyMatrix4(one.fromArray(all, i))
    // Room for the sway and for leaning away from the fish.
    ball.center.toArray(balls, i / 4)
    balls[i / 4 + 3] = ball.radius && ball.radius + 1.9
  }
  plants.push({ mesh, all, balls, ...rest })
}

// All of one kind: their full shape and where each of them stands.
export const standing = (name) => {
  const { mesh, all } = plants.find((p) => p.mesh.name === name)
  return { shape: mesh.userData.shapes?.[0] ?? mesh.geometry, all }
}

// more: a lighter crowd and where it takes over, or the size of the largest of them, for those whose shape will be folded.
export const thin = (mesh, radius, reach, light = true, more) =>
  plant(mesh, new Sphere(new Vector3(), radius), { reach, light, kept: mesh.geometry.attributes.aPath?.array.slice(), ...more })
// The same crowd in a lighter shape, drawn after the near ones, so what they hide is never painted.
export const afar = (mesh, shape) => Object.assign(new InstancedMesh(shape, mesh.material, mesh.instanceMatrix.count), { count: 0, frustumCulled: false, renderOrder: 0.5, name: `${mesh.name}, far` })

// What a fold must not change: the place of a point, and what its paint reads.
const WEIGH = { position: 1, normal: 0.03, aGrow: 0.5, aMore: 0.1, aPart: 1, aShade: 0.1 }, FULL = { Int8Array: 127, Uint8Array: 255 }
export const known = (g) => Object.entries(WEIGH).flatMap(([name, weight]) => {
  const { array, itemSize: size, normalized } = g.attributes[name] ?? {}
  return array ? [{ array, size, weight: normalized ? weight / FULL[array.constructor.name] : weight }] : []
})
let folder = null
const asked = []
function folded(g, size) {
  if (!folder) {
    folder = new Worker(new URL('./fold.js', import.meta.url), { type: 'module' })
    folder.onmessage = ({ data }) => asked.shift()(data)
  }
  folder.postMessage({ index: g.index.array, reads: known(g), limit: (FOLDED * HALF) / size })
  return new Promise((done) => asked.push(done)).then((index) => share(g, new BufferAttribute(index, 1)))
}
// Puts on the shape that will do from this far away.
export function wear(o, d) {
  const { shapes } = o.userData
  if (shapes) o.geometry = shapes[d > folds ? 1 : 0]
}
// Gives a lighter shape to every crowd that has a size and to whatever has userData.folds in these groups.
export async function lighten(groups) {
  for (const crowd of plants) if (crowd.size) {
    const { mesh, size } = crowd, far = afar(mesh, await folded(mesh.geometry, size))
    if (crowd.kept) far.geometry.setAttribute('aPath', mesh.geometry.attributes.aPath.clone())
    mesh.parent.add(far)
    crowd.far = far
    was.detail = 0
  }
  // All that share a shape change at once.
  const users = new Map()
  for (const group of groups) group.traverse((o) => { if (o.userData.folds && o.geometry.index) users.set(o.geometry, [...(users.get(o.geometry) ?? []), o]) })
  for (const [g, all] of users) {
    const light = await folded(g, Math.max(...all.map((o) => (o.userData.folds === true ? o.matrixWorld.getMaxScaleOnAxis() : o.userData.folds))))
    for (const o of all) o.userData.shapes = [g, light]
  }
}
