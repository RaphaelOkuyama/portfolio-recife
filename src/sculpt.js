// Poseidon and the giant anglerfish, sculpted by tools/sculpt.js and kept in sculpt.bin.
import { BufferAttribute, BufferGeometry } from 'three'

export const STREAMS = ['index', 'pos', 'normal', 'shade', 'grow', 'kind']
export const SIZE = { index: Int32Array, pos: Uint16Array, normal: Int8Array, shade: Uint8Array, grow: Uint8Array, kind: Uint8Array }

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
    for (let k = 0; k < 3; k++) for (let i = 0, v = 0; i < count; i++) {
      v = (v + read.pos[k * count + i]) & 65535
      pos[i * 3 + k] = lo[k] + (v / 65535) * span
      normal[i * 3 + k] = read.normal[k * count + i]
    }
    const order = new Uint32Array(index)
    for (let i = 0, v = 0; i < index; i++) order[i] = v += read.index[i]
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('normal', new BufferAttribute(normal, 3, true))
    g.setAttribute('aShade', new BufferAttribute(read.shade, 1, true))
    g.setAttribute('aGrow', new BufferAttribute(read.grow, 1, true))
    g.setAttribute('aPart', new BufferAttribute(read.kind, 1))
    g.setIndex(new BufferAttribute(order, 1))
    yield [name, g]
  }
}

export async function loadSculpt() {
  const file = await fetch(new URL('./sculpt.bin', import.meta.url), { priority: 'low' })
  const bytes = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), sculpt = {}
  for (const [name, geometry] of pieces(bytes)) {
    sculpt[name] = geometry
    // The visitor is already looking: one piece per frame.
    await new Promise((next) => setTimeout(next, 30))
  }
  return sculpt
}
