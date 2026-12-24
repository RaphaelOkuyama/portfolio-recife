import { BufferGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, SphereGeometry, Vector2, Vector3 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const { lerp } = MathUtils

// Geometry helpers. Every piece carries aGrow: 0 at the root, 1 at the tip.
export function build(pos, grow, index) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('aGrow', new Float32BufferAttribute(grow, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export function withGrow(g, fn) {
  g.deleteAttribute('uv')
  const p = g.attributes.position
  g.setAttribute('aGrow', new Float32BufferAttribute(
    Array.from({ length: p.count }, (_, i) => fn(p.getX(i), p.getY(i), p.getZ(i))), 1))
  return g
}
export function sweep(points, radius, sides, g0 = 0, g1 = 1) {
  const pos = [], grow = [], index = []
  const t = new Vector3(), u = new Vector3(), v = new Vector3()
  const n = points.length - 1
  points.forEach((p, i) => {
    t.copy(points[Math.min(i + 1, n)]).sub(points[Math.max(i - 1, 0)]).normalize()
    u.set(1, 0.13, 0.21).cross(t).normalize()
    v.copy(t).cross(u)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, r = radius(i / n)
      pos.push(p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r)
      grow.push(lerp(g0, g1, i / n))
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
// Marks every vertex with the body part it belongs to.
export function part(id, g) {
  g.setAttribute('aPart', new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1))
  return g
}
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, detail = 20) =>
  withGrow(new SphereGeometry(r, detail, Math.round(detail * 0.7)).scale(sx, sy, sz).translate(x, y, z), () => 0)
export const both = (make) => [make(1), make(-1)]
