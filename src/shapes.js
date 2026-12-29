import { BoxGeometry, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, Path, QuadraticBezierCurve3, Shape, SphereGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const { lerp, smoothstep } = MathUtils

// Geometry helpers. Every piece carries aGrow: 0 at the root, 1 at the tip.
export function build(pos, grow, index) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('aGrow', new Float32BufferAttribute(grow, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// A closed skin over rings of points, or an open sheet. at(u, v) gives the points, grow(u, v) what the shaders know them by.
export function grid(U, N, at, closed = true, grow = (u) => u) {
  const pos = [], grown = [], index = [], M = closed ? N : N + 1
  for (let i = 0; i <= U; i++) for (let j = 0; j < M; j++) {
    pos.push(...at(i / U, j / N).toArray())
    grown.push(grow(i / U, j / N))
    if (i < U && (closed || j < N)) { const q = i * M + j, w = i * M + ((j + 1) % M); index.push(q, w, q + M, w, w + M, q + M) }
  }
  return build(pos, grown, index)
}
// A thin sheet with a face of its own on each side, for animals that only draw what looks at the lens.
export const leaf = (pos, grow, index) => mergeGeometries([build(pos, grow, index), build(pos, grow, [...index].reverse())])
// Pieces can only be merged when all of them have an index or none has. With one, the card works out each shared corner once.
export const indexed = (g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]))
export function withGrow(g, fn) {
  g.deleteAttribute('uv')
  const p = g.attributes.position
  g.setAttribute('aGrow', new Float32BufferAttribute(
    Array.from({ length: p.count }, (_, i) => fn(p.getX(i), p.getY(i), p.getZ(i))), 1))
  return g
}
// dome: how many rings close its end over half a ball. Without them the end stays as open as the last ring.
export function sweep(points, radius, sides, g0 = 0, g1 = 1, dome = 0) {
  const pos = [], grow = [], index = []
  const t = new Vector3(), u = new Vector3(), v = new Vector3()
  const last = points.length - 1, rings = points.map((p, i) => [p, radius(i / last), (i / last) * (dome ? 0.9 : 1)]), n = last + dome
  for (let k = 1; k <= dome; k++) {
    const a = (k / dome) * Math.PI / 2, [end, r] = rings[last]
    rings.push([end.clone().addScaledVector(t.copy(end).sub(points[last - 1]).normalize(), Math.sin(a) * r), Math.cos(a) * r, 0.9 + (k / dome) * 0.1])
  }
  rings.forEach(([p, r, k], i) => {
    t.copy(rings[Math.min(i + 1, n)][0]).sub(rings[Math.max(i - 1, 0)][0]).normalize()
    u.set(1, 0.13, 0.21).cross(t).normalize()
    v.copy(t).cross(u)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      pos.push(p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r)
      grow.push(lerp(g0, g1, k))
      if (i < n) {
        const q = i * sides + j, w = i * sides + ((j + 1) % sides)
        index.push(q, w, q + sides, w, w + sides, q + sides)
      }
    }
  })
  return build(pos, grow, index)
}
export const lathe = (points, segments = 14) =>
  withGrow(mergeVertices(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments)), (x, y) => y)

export const V = (x, y, z) => new Vector3(x, y, z)
export const curve = (points, n) => new CatmullRomCurve3(points.map((p) => V(...p))).getPoints(n)
// A line through heights that are evenly spaced from 0 to 1.
export const line = (...h) => (u) => { const k = u * (h.length - 1), i = Math.min(h.length - 2, Math.floor(k)); return lerp(h[i], h[i + 1], smoothstep(k - i, 0, 1)) }
// A wheel with teeth, flat in x and y, with a tooth at angle 0. holes: how many openings between its spokes.
export function cog(teeth, out, root, depth, holes = 0, cut = 0) {
  const shape = new Shape(), at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r], full = Math.PI * 2
  for (let k = 0; k < teeth; k++) [[-0.3, root], [-0.15, out], [0.15, out], [0.3, root]].forEach(([a, r], i) => shape[k || i ? 'lineTo' : 'moveTo'](...at(((k + a) / teeth) * full, r)))
  for (let k = 0; k < holes; k++) shape.holes.push(new Path().absarc(...at((k / holes) * full, root * 0.6), root * 0.22, 0, full, true))
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: cut > 0, bevelSize: cut, bevelThickness: cut, bevelSegments: 1, curveSegments: 5 })
}
// A fin with a round front edge and a thin back one: root in front, bend of the front edge, tip, bend of the back edge, root behind. out: the way it is thick.
// U, N: how many steps across it and toward its tip.
export function blade(points, out, thick = 0.011, U = 4, N = 6) {
  const [a, b, tip, c, d] = points.map((p) => V(...p)), lead = new QuadraticBezierCurve3(a, b, tip), trail = new QuadraticBezierCurve3(d, c, tip)
  const turned = d.clone().sub(a).cross(tip.clone().sub(a)).dot(out)
  return part(1, mergeGeometries([1, -1].map((s) => {
    const pos = [], grow = [], index = []
    for (let i = 0; i <= N; i++) for (let j = 0; j <= U; j++) {
      const v = i / N, u = j / U, q = i * (U + 1) + j, w = q + U + 1
      pos.push(...lead.getPoint(v).lerp(trail.getPoint(v), u).addScaledVector(out, s * thick * Math.sin(Math.PI * u ** 0.6) * (1 - v * v)).toArray())
      grow.push(v)
      if (i < N && j < U) index.push(...(turned * s > 0 ? [q, q + 1, w, w, q + 1, w + 1] : [q, w, q + 1, w, w + 1, q + 1]))
    }
    return build(pos, grow, index)
  })))
}
// Marks every vertex with the body part it belongs to.
export function part(id, g) {
  g.setAttribute('aPart', new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1))
  return g
}
// The same for a shape three.js made, ready to be merged with others. Only cloth, part 5 of the ship, moves with the water.
export function piece(id, g) {
  indexed(g)
  if (id !== 5 || !g.attributes.aGrow) withGrow(g, () => 0)
  g.deleteAttribute('uv')
  return part(id, g)
}
// A box with its edges cut, so they catch the light.
export function block(w, h, d, x = 0, y = 0, z = 0, cut = 0.02) {
  const g = new BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, half = [w / 2, h / 2, d / 2]
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], far = at.map((v, k) => Math.abs(v) > half[k] - 1e-6), many = far.filter(Boolean).length
    p.setXYZ(i, ...at.map((v, k) => Math.sign(v) * (half[k] - cut * (far[k] ? [0, 0, 0.3, 0.42][many] : 1))))
    g.attributes.normal.setXYZ(i, ...at.map((v, k) => (far[k] ? Math.sign(v) / Math.sqrt(many) : 0)))
  }
  return g.translate(x, y, z)
}
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, detail = 20) =>
  withGrow(new SphereGeometry(r, detail, Math.round(detail * 0.7)).scale(sx, sy, sz).translate(x, y, z), () => 0)
export const both = (make) => [make(1), make(-1)]
