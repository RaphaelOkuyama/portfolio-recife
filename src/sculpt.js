// The animals people meet from close by, in animals.bin, and the octopus, in octopus.bin, which the page with every project also shows, what is
// carved in wood and stone, in carvings.bin, Poseidon, in sculpt.bin, the giant anglerfish, in angler.bin, which 404.html also shows, and the
// dragon, in dragon.bin. All sculpted by tools/sculpt.js.
import { BufferAttribute, BufferGeometry } from 'three'

// Stands in until a sculpture arrives. It already has positions and normals, or three.js would build the same shader once for it and again
// for the sculpture, while the visitor watches.
export const BLANK = new BufferGeometry()
  .setAttribute('position', new BufferAttribute(new Float32Array(0), 3))
  .setAttribute('normal', new BufferAttribute(new Int8Array(0), 3, true))

export const STREAMS = ['index', 'pos', 'normal', 'shade', 'grow', 'more', 'kind']
export const SIZE = { index: Int32Array, pos: Uint16Array, normal: Int8Array, shade: Uint8Array, grow: Uint8Array, more: Uint8Array, kind: Uint8Array }

// The file holds, piece by piece, one stream per attribute; the bytes of each number are kept apart because that packs smaller.
export function* pieces(bytes) {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  let at = 4 + size
  for (const [name, { lo, span, count, index }] of Object.entries(JSON.parse(new TextDecoder().decode(bytes.subarray(4, at))))) {
    const read = {}
    for (const key of STREAMS) {
      const n = key === 'index' ? index : key === 'pos' || key === 'normal' ? count * 3 : count, wide = SIZE[key].BYTES_PER_ELEMENT, out = new Uint8Array(n * wide)
      for (let w = 0; w < wide; w++) for (let i = 0; i < n; i++) out[i * wide + w] = bytes[at++]
      read[key] = new SIZE[key](out.buffer)
    }
    const pos = new Float32Array(count * 3), normal = new Int8Array(count * 3)
    // Both are differences between neighbours; the array of normals wraps around by itself.
    for (let k = 0; k < 3; k++) for (let i = 0, v = 0, n = 0; i < count; i++) {
      v = (v + read.pos[k * count + i]) & 65535
      pos[i * 3 + k] = lo[k] + (v / 65535) * span
      normal[i * 3 + k] = n += read.normal[k * count + i]
    }
    // How far each corner is behind the newest point; 0 is one more point.
    const order = new Uint32Array(index)
    for (let i = 0, next = 0; i < index; i++) { order[i] = next - read.index[i]; if (!read.index[i]) next++ }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('normal', new BufferAttribute(normal, 3, true))
    g.setAttribute('aShade', new BufferAttribute(read.shade, 1, true))
    g.setAttribute('aGrow', new BufferAttribute(read.grow, 1, true))
    g.setAttribute('aMore', new BufferAttribute(read.more, 1, true))
    // As bytes, the card would have to build the vertex shader again when it first draws the piece.
    g.setAttribute('aPart', new BufferAttribute(Float32Array.from(read.kind), 1))
    g.setIndex(new BufferAttribute(order, 1))
    yield [name, g]
  }
}

// The same shape with far fewer corners, for the young ones, who are seen small: all the corners in one small box become one, except where
// the skin faces the other way or another part begins. Eyes stay round.
export function coarse(g, box) {
  const { position, normal, aPart } = g.attributes, seen = new Map(), kept = [], index = []
  const to = Array.from({ length: position.count }, (_, i) => {
    const part = aPart.getX(i), wide = part === 4 ? box / 3 : box, key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v / wide)) + `,${part},${normal.getY(i) > 0}`
    if (!seen.has(key)) seen.set(key, kept.push(i) - 1)
    return seen.get(key)
  })
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => to[g.index.getX(k)])
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  const out = new BufferGeometry().setIndex(index)
  for (const [name, { array, itemSize, normalized }] of Object.entries(g.attributes)) {
    const picked = new array.constructor(kept.length * itemSize)
    kept.forEach((i, k) => picked.set(array.subarray(i * itemSize, (i + 1) * itemSize), k * itemSize))
    out.setAttribute(name, new BufferAttribute(picked, itemSize, normalized))
  }
  return out
}

const FILES = { animals: new URL('./animals.bin', import.meta.url), octopus: new URL('./octopus.bin', import.meta.url), carvings: new URL('./carvings.bin', import.meta.url), sculpt: new URL('./sculpt.bin', import.meta.url), angler: new URL('./angler.bin', import.meta.url), dragon: new URL('./dragon.bin', import.meta.url) }
export async function loadSculpt(name) {
  const file = await fetch(FILES[name], { priority: 'low' })
  const bytes = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), sculpt = {}
  for (const [piece, geometry] of pieces(bytes)) {
    sculpt[piece] = geometry
    // The visitor is already looking: one piece per frame.
    await new Promise((next) => setTimeout(next, 30))
  }
  return sculpt
}
