// Draws only what is in sight, and what is far away in a lighter shape.
import { Box3, BufferAttribute, BufferGeometry, Float32BufferAttribute, Frustum, InstancedMesh, MathUtils, Matrix4, Quaternion, Sphere, Vector3 } from 'three'
import { skylight } from './cave.js'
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

// The same for one heavy thing. Points that look another way or are painted apart stay apart, so nothing thin turns black and no paint
// runs into the next. line: the kind of paint of lines so thin that they would break; they stay as they are.
export function sparse(g, cell, line = -1) {
  const { position: p, normal: n, aPart: part } = g.attributes, N = p.count, cubes = new Map(), corners = new Map(), light = new BufferGeometry()
  // Which cube each point lies in, which of the new points it becomes, and in which cube those are.
  const cube = new Uint32Array(N), at = new Uint32Array(N), home = []
  for (let i = 0; i < N; i++) {
    const kind = part ? part.getX(i) : 0, key = kind === line ? 2 ** 30 + i : (Math.round(p.getX(i) / cell) * 1024 + Math.round(p.getY(i) / cell)) * 1024 + Math.round(p.getZ(i) / cell)
    let c = cubes.get(key)
    if (c === undefined) cubes.set(key, c = cubes.size)
    const look = (c * 8 + (n.getX(i) > 0) + 2 * (n.getY(i) > 0) + 4 * (n.getZ(i) > 0)) * 16 + kind
    let corner = corners.get(look)
    if (corner === undefined) { corners.set(look, corner = home.length); home.push(c) }
    cube[i] = c
    at[i] = corner
  }
  for (const [name, { array, itemSize: size, normalized }] of Object.entries(g.attributes)) {
    // All points of a cube meet in its middle, or the shape would come apart.
    const to = name === 'position' ? cube : at, count = to === cube ? cubes.size : home.length, sum = new Float32Array(count * size), many = new Uint32Array(count)
    for (let i = 0; i < N; i++) { many[to[i]]++; for (let k = 0; k < size; k++) sum[to[i] * size + k] += array[i * size + k] }
    const out = new array.constructor(home.length * size)
    for (let i = 0; i < home.length; i++) { const from = to === cube ? home[i] : i; for (let k = 0; k < size; k++) out[i * size + k] = sum[from * size + k] / many[from] }
    light.setAttribute(name, new BufferAttribute(out, size, normalized))
  }
  const old = g.index.array, index = []
  for (let i = 0; i < old.length; i += 3) {
    const a = at[old[i]], b = at[old[i + 1]], c = at[old[i + 2]]
    if (home[a] !== home[b] && home[b] !== home[c] && home[c] !== home[a]) index.push(a, b, c)
  }
  return light.setIndex(index)
}
// userData.swap: how far away the lighter shape takes over. Its cubes are two pixels wide there.
const lighter = new Map()
export function lighten(o) {
  const g = o.geometry
  if (!lighter.has(g)) lighter.set(g, sparse(g, (o.userData.swap * 0.0025) / o.matrixWorld.getMaxScaleOnAxis(), o.userData.line))
  o.userData.shapes = [g, lighter.get(g)]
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
// Where the lighter shape takes over, sooner for small things, and where the haze hides the sand.
export const FAR = 32, SMALL = 20
const HAZE = 170, LOST = 130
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
  sees: (x, y, z, r) => frustum.planes.every(({ normal: f, constant }) => f.x * x + f.y * y + f.z * z + constant > -r - 1) && !walled(x, y, z, r),
}
// landmarks: groups of single things far apart, which drown in the haze as the sand does.
export function cullPlants(camera, detail, landmarks = []) {
  camera.updateMatrixWorld()
  // The list has some room around the view, so it holds until the lens moves a little.
  const zoom = camera.projectionMatrix.elements[5]
  if (camera.position.distanceTo(was.at) < 0.4 && camera.quaternion.angleTo(was.turn) < 0.015 && Math.abs(zoom - was.zoom) < 0.01 && was.detail === detail) return
  was.at.copy(camera.position)
  was.turn.copy(camera.quaternion)
  Object.assign(was, { zoom, detail })
  buried = caveDark(was.at) > 0.2
  // Its walls come first there, so what they hide costs nothing.
  if (view.walls) view.walls.renderOrder = buried ? -2 : 0
  for (const h of HOLES) { h.half = Math.asin(Math.min(1, h.r / h.way.copy(h.at).sub(was.at).length())); h.way.normalize() }
  frustum.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const { x, y, z } = camera.position, faces = frustum.planes
  // Beyond the haze the sand has the colour of the water.
  for (const { mesh, ball: b } of ground) mesh.visible = b.distanceToPoint(camera.position) < HAZE && !walled(b.center.x, b.center.y, b.center.z, b.radius)
  // By layer, because some of them are shown and hidden for reasons of their own.
  for (const group of landmarks) group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return
    const { shapes, swap, lost = LOST } = o.userData, whole = shapes?.[0] ?? o.geometry
    if (!whole.boundingBox) whole.computeBoundingBox()
    const d = box.copy(whole.boundingBox).applyMatrix4(o.matrixWorld).distanceToPoint(camera.position), { center: c, radius } = box.getBoundingSphere(ball)
    o.layers.set(d < lost && !walled(c.x, c.y, c.z, radius) ? 0 : 31)
    if (shapes) o.geometry = shapes[d > swap * detail ? 1 : 0]
  })
  for (const { mesh, far, all, balls, near: swap, reach, light, extra, kept } of plants) {
    // Weak devices draw every other blade.
    const step = light && detail < 0.7 ? 2 : 1, end = reach * detail
    const near = { mesh, out: mesh.instanceMatrix.array, n: 0, d: end }, distant = far && { mesh: far, out: far.instanceMatrix.array, n: 0, d: end }
    search: for (let i = 0; i < balls.length / 4; i += step) {
      const bx = balls[i * 4], by = balls[i * 4 + 1], bz = balls[i * 4 + 2], r = balls[i * 4 + 3]
      if (!r) continue
      const d = Math.sqrt((bx - x) ** 2 + (by - y) ** 2 + (bz - z) ** 2), grown = Math.min(1, (end - d) / (end * 0.2))
      if (grown <= 0) continue
      for (const { normal: f, constant } of faces) if (f.x * bx + f.y * by + f.z * bz + constant < -r - 0.5 - d * 0.03) continue search
      if (walled(bx, by, bz, r)) continue
      const to = distant && d > swap ? distant : near, a = i * 16, b = to.n++ * 16
      if (d < to.d) to.d = d
      for (let k = 0; k < 16; k++) to.out[b + k] = all[a + k] * (k < 12 ? grown : 1)
      if (extra) for (let k = 0; k < 4; k++) extra.array[b / 4 + k] = kept[i * 4 + k]
    }
    if (extra) extra.needsUpdate = true
    for (const to of [near, distant]) {
      if (!to) continue
      to.mesh.count = to.n
      to.mesh.visible = to.n > 0
      to.mesh.userData.near = to.d
      to.mesh.instanceMatrix.clearUpdateRanges()
      to.mesh.instanceMatrix.addUpdateRange(0, to.n * 16)
      to.mesh.instanceMatrix.needsUpdate = true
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

// extra: a per-instance attribute of four numbers that has to move along with its instance. more: a lighter crowd and where it takes over.
export const thin = (mesh, radius, reach, extra = null, light = true, more) =>
  plant(mesh, new Sphere(new Vector3(), radius), { reach, light, extra, kept: extra?.array.slice(), ...more })
// The same crowd in a lighter shape, drawn after the near ones, so what they hide is never painted.
export const afar = (mesh, shape) => Object.assign(new InstancedMesh(shape, mesh.material, mesh.instanceMatrix.count), { count: 0, frustumCulled: false, renderOrder: 0.5, name: `${mesh.name}, far` })
